---
name: rate-limit-auto-retryer
description: 使用指南 - 自动检测并恢复外部模型 API 限流错误
---

# Rate Limit Auto Retryer 使用指南

## 功能

当 CC 通过 ANTHROPIC_BASE_URL 调用外部模型时，如果模型提供方返回 400 限流错误，本插件会自动等待并重试，无需人工介入。

## 架构

- **Proxy**: 本地 HTTP 代理 (端口 37890)，转发请求到真实模型代理
- **Recorder**: 限流事件记录器，写入 `~/.claude/cc-rate-limit-retry/history.json`
- **Console**: 可视化控制台 (端口 37891)，展示限流事件列表

## 配置

### 环境变量

| 变量 | 说明 | 示例 |
|------|------|------|
| `CC_RATE_RETRY_TARGET_URL` | 真实模型代理地址 | `https://idealab.alibaba-inc.com/api/code` |
| `CC_RATE_RETRY_CONSOLE_PORT` | 控制台端口 (默认 37891) | `37891` |
| `CC_RATE_RETRY_HISTORY_FILE` | 历史记录文件路径 | `~/.claude/cc-rate-limit-retry/history.json` |

### 配置文件

编辑 `config/default.json` 可修改：
- `retry_strategy`: 重试策略 (exponential/fixed/linear/retry-after/fibonacci)
- `max_retries`: 最大重试次数 (默认 5)
- `base_delay_ms`: 基础等待时间 (默认 2000ms)
- `max_delay_ms`: 最大等待时间 (默认 30000ms)
- `patterns`: 限流文案关键词数组
- `match_mode`: 匹配模式 (substring/regex)

## 使用

### 启动代理

代理在 CC SessionStart 时自动启动，也可手动运行：
```bash
node proxy/index.js
```

### 查看限流记录

打开浏览器访问 `http://localhost:37891`

### 查看原始数据

```bash
cat ~/.claude/cc-rate-limit-retry/history.json | jq .
```
