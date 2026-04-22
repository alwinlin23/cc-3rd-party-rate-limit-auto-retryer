const http = require('http');
const path = require('path');
const fs = require('fs');
const { getHistory } = require('../recorder');

function startConsole(config) {
  const consolePort = config.console_port || 37891;

  const server = http.createServer((req, res) => {
    if (req.url === '/api/history' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(getHistory(config)));
      return;
    }
    if (req.url === '/' || req.url === '/index.html') {
      const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(html);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[rate-limit-retry] Console port ${consolePort} is already in use`);
    } else {
      console.error('[rate-limit-retry] Console server error:', err.message);
    }
  });

  server.listen(consolePort, () => {
    console.log(`[rate-limit-retry] Console available at http://localhost:${consolePort}`);
  });

  return server;
}

module.exports = { startConsole };
