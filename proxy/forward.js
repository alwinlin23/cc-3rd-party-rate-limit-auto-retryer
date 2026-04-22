const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { isRateLimitError } = require('./pattern-matcher');
const { getDelayMs, getRetryAfterMs } = require('./retry-strategies');
const { record } = require('../recorder');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function collectBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function makeRequest(req, bodyBuffer, targetUrl) {
  return new Promise((resolve, reject) => {
    const useHttps = targetUrl.startsWith('https://');
    const client = useHttps ? https : http;

    const options = {
      method: req.method,
      path: req.url,
      headers: { ...req.headers },
      rejectUnauthorized: false,
      timeout: 120000,
    };

    if (bodyBuffer && bodyBuffer.length > 0) {
      options.headers['content-length'] = bodyBuffer.length;
    }

    const proxyReq = client.request(targetUrl, options, (proxyRes) => {
      resolve(proxyRes);
    });

    proxyReq.on('error', reject);
    proxyReq.on('timeout', () => {
      proxyReq.destroy();
      reject(new Error('Proxy request timeout'));
    });

    if (bodyBuffer && bodyBuffer.length > 0) {
      proxyReq.write(bodyBuffer);
    }
    proxyReq.end();
  });
}

async function forwardRequest(req, res, config) {
  const { target_url } = config;

  // 收集请求 body
  let bodyBuffer;
  try {
    bodyBuffer = await collectBody(req);
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Failed to read request body: ' + err.message }));
    return;
  }

  const maxRetries = config.max_retries || 5;
  const strategy = config.retry_strategy || 'exponential';
  const baseDelay = config.base_delay_ms || 2000;
  const maxDelay = config.max_delay_ms || 30000;
  const jitter = config.jitter !== false;
  const patterns = config.patterns;
  const matchMode = config.match_mode || 'substring';

  // 用于 recorder 的记录
  const sessionId = req.headers['x-session-id'] || crypto.randomBytes(8).toString('hex');
  const requestPath = req.url;
  let requestModel = 'unknown';
  if (bodyBuffer && bodyBuffer.length > 0) {
    try {
      const body = JSON.parse(bodyBuffer.toString('utf-8'));
      if (body.model) requestModel = body.model;
    } catch (_) { /* ignore parse error */ }
  }

  const waitTimesMs = [];
  let retryAttempts = 0;
  let lastRetryAfterMs = null;
  let finalOutcome = 'unknown';
  let lastErrorBodyPreview = '';

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let proxyRes;
    try {
      proxyRes = await makeRequest(req, bodyBuffer, target_url);
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Proxy error: ' + err.message }));
      return;
    }

    // 非 400 直接转发
    if (proxyRes.statusCode !== 400) {
      finalOutcome = 'success';
      forwardResponse(res, proxyRes);
      recordIfRateLimited(config, {
        timestamp: new Date().toISOString(),
        session_id: sessionId,
        request_path: requestPath,
        request_model: requestModel,
        error_body_preview: lastErrorBodyPreview,
        retry_strategy: strategy,
        retry_attempts: retryAttempts,
        wait_times_ms: waitTimesMs,
        final_outcome: finalOutcome,
      });
      return;
    }

    // 400: 收集完整 body 后判断是否限流
    const responseChunks = [];
    for await (const chunk of proxyRes) {
      responseChunks.push(chunk);
    }
    const responseBody = Buffer.concat(responseChunks).toString('utf-8');

    const isRateLimit = isRateLimitError(responseBody, patterns, matchMode);

    if (!isRateLimit) {
      // 非限流 400，直接透传
      finalOutcome = 'fail';
      res.writeHead(400, proxyRes.headers);
      res.end(responseBody);
      recordIfRateLimited(config, {
        timestamp: new Date().toISOString(),
        session_id: sessionId,
        request_path: requestPath,
        request_model: requestModel,
        error_body_preview: lastErrorBodyPreview,
        retry_strategy: strategy,
        retry_attempts: retryAttempts,
        wait_times_ms: waitTimesMs,
        final_outcome: finalOutcome,
      });
      return;
    }

    // 限流检测到，记录 preview
    lastErrorBodyPreview = responseBody.slice(0, 200) + (responseBody.length > 200 ? '...' : '');

    if (attempt < maxRetries) {
      let delayMs;
      if (strategy === 'retry-after' && lastRetryAfterMs) {
        delayMs = lastRetryAfterMs;
      } else if (strategy === 'retry-after') {
        delayMs = getRetryAfterMs(proxyRes.headers, strategy, baseDelay, maxDelay, jitter);
        lastRetryAfterMs = delayMs;
      } else {
        delayMs = getDelayMs(attempt, strategy, baseDelay, maxDelay, jitter);
      }

      waitTimesMs.push(delayMs);
      retryAttempts++;

      console.log(
        `[rate-limit-retry] Rate limit detected, retrying in ${delayMs / 1000}s (attempt ${attempt + 1}/${maxRetries})...`
      );

      await sleep(delayMs);
      continue;
    } else {
      // 最后一次重试仍失败，返回原始错误
      finalOutcome = 'fail';
      console.log(
        `[rate-limit-retry] Retry failed after ${maxRetries} attempts`
      );
      res.writeHead(400, proxyRes.headers);
      res.end(responseBody);
      recordIfRateLimited(config, {
        timestamp: new Date().toISOString(),
        session_id: sessionId,
        request_path: requestPath,
        request_model: requestModel,
        error_body_preview: lastErrorBodyPreview,
        retry_strategy: strategy,
        retry_attempts: retryAttempts,
        wait_times_ms: waitTimesMs,
        final_outcome: finalOutcome,
      });
      return;
    }
  }
}

function recordIfRateLimited(config, event) {
  // 只要有重试或限流痕迹就记录
  if (event.retry_attempts > 0 || event.error_body_preview) {
    try {
      record(event, config);
    } catch (err) {
      console.error('[rate-limit-retry] Failed to record event:', err.message);
    }
  }
}

function forwardResponse(res, proxyRes) {
  res.writeHead(proxyRes.statusCode, proxyRes.headers);
  proxyRes.pipe(res, { end: true });
}

module.exports = { forwardRequest };
