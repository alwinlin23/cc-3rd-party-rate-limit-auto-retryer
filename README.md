# rate-limit-auto-retryer

CC Plugin：自动检测并恢复外部模型 API 限流错误。

## 问题

在 Claude Code 中使用外部模型时，模型提供方返回 400 限流错误会导致 CC 会话中断，需要人工输入"请继续"才能恢复。

## 解决方案

本地 HTTP 代理 + 可配置的限流检测与重试策略。CC 无需任何修改，完全透明。

## 安装

```bash
# 在 CC 中运行安装命令（自动配置，无需手动设置环境变量）
/rl-retry:install
```

或者手动启动代理：
```bash
node proxy/index.js
```

## 配置

### 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `CC_RATE_RETRY_TARGET_URL` | 真实模型代理地址 | 必填 |
| `CC_RATE_RETRY_CONSOLE_PORT` | 控制台端口 | `37891` |
| `CC_RATE_RETRY_HISTORY_FILE` | 历史记录文件路径 | `~/.claude/cc-rate-limit-retry/history.json` |
| `CC_RATE_RETRY_CONFIG` | 自定义配置文件路径 | - |

### 配置文件 (`config/default.json`)

| 字段 | 说明 | 默认值 |
|------|------|--------|
| `proxy_port` | 代理监听端口 | `37890` |
| `retry_strategy` | 重试策略 | `exponential` |
| `max_retries` | 最大重试次数 | `5` |
| `base_delay_ms` | 基础等待时间 | `2000` |
| `max_delay_ms` | 最大等待时间 | `30000` |
| `jitter` | 是否启用随机抖动 | `true` |
| `patterns` | 限流文案关键词 | `["限流", "rate limit", "rate_limited", "throttl", "quota"]` |
| `match_mode` | 匹配模式 (substring/regex) | `substring` |
| `console_port` | 控制台端口 | `37891` |
| `console_enabled` | 是否启用控制台 | `true` |
| `max_history_entries` | 最大历史记录数 | `100` |

### 重试策略

| 策略 | 描述 |
|------|------|
| `exponential` | 指数退避 (2s, 4s, 8s, 16s...) |
| `fixed` | 固定间隔等待 |
| `linear` | 线性递增 (5s, 10s, 15s...) |
| `retry-after` | 优先用 Retry-After header，fallback 到 exponential |
| `fibonacci` | 斐波那契数列 (1s, 1s, 2s, 3s, 5s...) |

## 使用

### 手动启动代理

```bash
node proxy/index.js
```

### 查看限流控制台

```bash
open http://localhost:37891
```

### CC Commands

| 命令 | 功能 |
|------|------|
| `/rate-limit-auto-retryer:install` | 安装验证 |
| `/rate-limit-auto-retryer:uninstall` | 卸载恢复 |
| `/rate-limit-auto-retryer:console` | 打开控制台 |

## 架构

```
CC (ANTHROPIC_BASE_URL) → localhost:37890 (Proxy) → 真实模型代理
                              ↓
                         检测 400 + 限流文案
                              ↓
                         按策略等待并重试
                              ↓
                         Recorder 写入 history.json
                              ↓
                         Console 页面可视化展示
```

## 运行测试

```bash
node test/unit.test.js       # pattern-matcher + retry-strategies (19 tests)
node test/recorder.test.js   # recorder (12 tests)
node test/console.test.js    # console API (8 tests)
```

## 技术栈

- Node.js 原生 http 模块，零依赖
- CommonJS 模块
- JSON 文件持久化
