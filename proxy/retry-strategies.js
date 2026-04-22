/**
 * 重试策略模块
 * 支持: fixed, exponential, linear, fibonacci, retry-after
 */

function fib(n) {
  if (n <= 1) return 1;
  let a = 1, b = 1;
  for (let i = 2; i <= n; i++) {
    [a, b] = [b, a + b];
  }
  return b;
}

function addJitter(ms) {
  return Math.round(ms * (0.75 + Math.random() * 0.5));
}

function getDelayMs(attempt, strategy, baseDelay, maxDelay, jitter) {
  let ms;
  switch (strategy) {
    case 'fixed':
      ms = baseDelay;
      break;
    case 'exponential':
      ms = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
      break;
    case 'linear':
      ms = baseDelay * (attempt + 1);
      break;
    case 'fibonacci':
      ms = baseDelay * fib(attempt);
      break;
    case 'retry-after':
      // retry-after 由调用方传入 header 值,此处 fallback 到 exponential
      ms = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
      break;
    default:
      ms = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
  }

  return jitter ? addJitter(ms) : ms;
}

/**
 * 尝试从响应头提取 Retry-After 值
 */
function getRetryAfterMs(headers, fallbackStrategy, baseDelay, maxDelay, jitter) {
  const retryAfter = headers['retry-after'];
  if (retryAfter) {
    const seconds = parseInt(retryAfter, 10);
    if (!isNaN(seconds) && seconds > 0) {
      const ms = Math.min(seconds * 1000, maxDelay);
      return jitter ? addJitter(ms) : ms;
    }
  }
  return getDelayMs(0, fallbackStrategy, baseDelay, maxDelay, jitter);
}

module.exports = { getDelayMs, getRetryAfterMs, addJitter };
