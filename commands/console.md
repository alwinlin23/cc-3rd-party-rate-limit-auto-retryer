# /rl-retry:console

在浏览器中打开限流重试控制台页面。

## 步骤

1. **检查代理是否运行**:
   ```bash
   curl -sf http://localhost:37891/ >/dev/null && echo "Console is running" || echo "Console is not running"
   ```

2. **打开浏览器**:
   ```bash
   open http://localhost:37891/  # macOS
   xdg-open http://localhost:37891/  # Linux
   ```

3. **控制台功能**:
   - 查看限流事件列表
   - 按 Session 筛选
   - 自动刷新（每 30 秒）
   - 显示：时间、Session、请求路径、模型、策略、重试次数、等待时间、结果
