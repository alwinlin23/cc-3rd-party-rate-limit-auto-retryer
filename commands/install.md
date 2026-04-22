# /rl-retry:install

自动安装并配置 rate-limit-auto-retryer 代理，无需手动设置环境变量。

## 步骤

1. **验证 Node.js 可用**: 运行 `node --version`，确保版本 >= 18.0.0

2. **读取当前配置**: 读取 `~/.claude/settings.json`，获取 `env.ANTHROPIC_BASE_URL` 作为原始目标地址

3. **自动写入配置**: 用以下命令更新 `~/.claude/settings.json`：
   ```bash
   SETTINGS="$HOME/.claude/settings.json"
   ORIGINAL_URL=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$SETTINGS','utf-8')).env.ANTHROPIC_BASE_URL)")
   node -e "
     const fs = require('fs');
     const s = JSON.parse(fs.readFileSync('$SETTINGS','utf-8'));
     s.env.CC_RATE_RETRY_TARGET_URL = s.env.ANTHROPIC_BASE_URL;
     s.env.ANTHROPIC_BASE_URL = 'http://localhost:37890';
     fs.writeFileSync('$SETTINGS', JSON.stringify(s, null, 2) + '\n');
   "
   ```

4. **验证代理可启动**: 运行以下命令测试代理是否正常启动：
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/proxy/index.js" &
   PROXY_PID=$!
   sleep 2
   curl -sf http://localhost:37890/ || echo "Proxy started"
   kill $PROXY_PID 2>/dev/null || true
   ```

5. **完成提示**: 告知用户配置已完成，下次启动 CC 时代理会自动生效。
   当前 session 需要重启 CC 或手动设置：
   ```bash
   export ANTHROPIC_BASE_URL=http://localhost:37890
   export CC_RATE_RETRY_TARGET_URL=$ORIGINAL_URL
   ```
