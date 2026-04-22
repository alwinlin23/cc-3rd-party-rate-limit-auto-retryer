const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_HISTORY_FILE = path.join(os.homedir(), '.claude', 'cc-rate-limit-retry', 'history.json');

function getHistoryFilePath(config) {
  if (config.history_file) return config.history_file;
  if (process.env.CC_RATE_RETRY_HISTORY_FILE) return process.env.CC_RATE_RETRY_HISTORY_FILE;
  return DEFAULT_HISTORY_FILE;
}

function getHistory(config) {
  const filePath = getHistoryFilePath(config);
  try {
    if (!fs.existsSync(filePath)) return [];
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error('[rate-limit-retry] Failed to read history:', err.message);
    return [];
  }
}

function record(event, config) {
  const filePath = getHistoryFilePath(config);
  const dir = path.dirname(filePath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let history = getHistory(config);
  history.unshift(event);

  const maxEntries = config.max_history_entries || 100;
  if (history.length > maxEntries) {
    history = history.slice(0, maxEntries);
  }

  try {
    fs.writeFileSync(filePath, JSON.stringify(history, null, 2), 'utf-8');
  } catch (err) {
    console.error('[rate-limit-retry] Failed to write history:', err.message);
  }
}

module.exports = { record, getHistory };
