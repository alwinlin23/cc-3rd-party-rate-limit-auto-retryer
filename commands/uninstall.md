# /rl-retry:uninstall

自动卸载 rate-limit-auto-retryer 代理，恢复原始配置。

## 步骤

1. **停止代理进程**: 运行 `bin/stop-proxy` 或通过 hook 自动停止

2. **自动恢复配置**: 读取 `~/.claude/settings.json`，将 `CC_RATE_RETRY_TARGET_URL` 的值恢复为 `ANTHROPIC_BASE_URL`，并删除 `CC_RATE_RETRY_TARGET_URL`：
   ```bash
   SETTINGS="$HOME/.claude/settings.json"
   node -e "
     const fs = require('fs');
     const s = JSON.parse(fs.readFileSync('$SETTINGS','utf-8'));
     if (s.env.CC_RATE_RETRY_TARGET_URL) {
       s.env.ANTHROPIC_BASE_URL = s.env.CC_RATE_RETRY_TARGET_URL;
       delete s.env.CC_RATE_RETRY_TARGET_URL;
       fs.writeFileSync('$SETTINGS', JSON.stringify(s, null, 2) + '\n');
       console.log('Configuration restored. ANTHROPIC_BASE_URL =', s.env.ANTHROPIC_BASE_URL);
     } else {
       console.log('No rate-retry config found, nothing to restore.');
     }
   "
   ```

3. **清理历史数据**（可选）: 如需完全清理，删除限流历史记录：
   ```bash
   rm -rf ~/.claude/cc-rate-limit-retry/
   ```

4. **验证清理完成**:
   ```bash
   curl -s http://localhost:37890/  # 应返回 connection refused
   curl -s http://localhost:37891/  # 应返回 connection refused
   ```
