const fs = require('fs');
const path = require('path');

const DEFAULT_CONFIG_PATH = path.join(__dirname, '../config/default.json');

function loadConfig() {
  const defaults = JSON.parse(fs.readFileSync(DEFAULT_CONFIG_PATH, 'utf-8'));

  // 支持 CC_RATE_RETRY_CONFIG 环境变量覆盖配置文件路径
  const configPath = process.env.CC_RATE_RETRY_CONFIG;
  let userConfig = {};
  if (configPath) {
    userConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  }

  const config = { ...defaults, ...userConfig };

  // 支持 CC_RATE_RETRY_TARGET_URL 覆盖 target_url
  if (process.env.CC_RATE_RETRY_TARGET_URL) {
    config.target_url = process.env.CC_RATE_RETRY_TARGET_URL;
  }

  // 支持 CC_RATE_RETRY_HISTORY_FILE 覆盖 history_file
  if (process.env.CC_RATE_RETRY_HISTORY_FILE) {
    config.history_file = process.env.CC_RATE_RETRY_HISTORY_FILE;
  }

  // 支持 CC_RATE_RETRY_CONSOLE_PORT 覆盖 console_port
  if (process.env.CC_RATE_RETRY_CONSOLE_PORT) {
    config.console_port = parseInt(process.env.CC_RATE_RETRY_CONSOLE_PORT, 10);
  }

  // 验证必需字段
  if (!config.target_url) {
    console.error('[rate-limit-retry] Error: target_url is required. Set CC_RATE_RETRY_TARGET_URL env var or configure in config file.');
    process.exit(1);
  }
  if (!config.proxy_port || typeof config.proxy_port !== 'number' || config.proxy_port < 1 || config.proxy_port > 65535) {
    console.error('[rate-limit-retry] Error: proxy_port must be a valid port (1-65535).');
    process.exit(1);
  }
  if (!Array.isArray(config.patterns) || config.patterns.length === 0) {
    console.error('[rate-limit-retry] Error: patterns must be a non-empty array.');
    process.exit(1);
  }

  return config;
}

module.exports = loadConfig();
