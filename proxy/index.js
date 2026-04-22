#!/usr/bin/env node
const http = require('http');
const config = require('./config');
const { forwardRequest } = require('./forward');
const { startConsole } = require('../console/server');

const server = http.createServer(async (req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    await forwardRequest(req, res, config);
  } catch (err) {
    console.error('[rate-limit-retry] Unexpected error:', err.message);
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Proxy error: ' + err.message }));
  }
});

server.listen(config.proxy_port, () => {
  console.log(`[rate-limit-retry] Proxy listening on http://localhost:${config.proxy_port}`);
  console.log(`[rate-limit-retry] Forwarding to: ${config.target_url}`);

  if (config.console_enabled !== false) {
    try {
      startConsole(config);
    } catch (err) {
      console.warn('[rate-limit-retry] Failed to start console:', err.message);
    }
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[rate-limit-retry] Shutting down...');
  server.close(() => process.exit(0));
});
process.on('SIGINT', () => {
  console.log('[rate-limit-retry] Shutting down...');
  server.close(() => process.exit(0));
});
