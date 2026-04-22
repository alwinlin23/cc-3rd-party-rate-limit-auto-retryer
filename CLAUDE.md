# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目简介

CC Plugin：自动检测并恢复外部模型 API 限流错误。通过本地 HTTP 代理 + 可配置的限流检测与重试策略实现，对 CC 完全透明。

## 常用命令

```bash
# 启动代理（通常由 CC SessionStart hook 自动启动）
node proxy/index.js

# 运行测试
node test/unit.test.js       # pattern-matcher + retry-strategies (19 tests)
node test/recorder.test.js   # recorder (12 tests)
node test/console.test.js    # console API (8 tests)

# 查看控制台
open http://localhost:37891
```

## 架构概览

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

## 模块结构

| 模块 | 职责 |
|------|------|
| `proxy/index.js` | HTTP 代理入口，启动服务，CORS 处理，优雅关闭 |
| `proxy/forward.js` | 核心转发逻辑，限流检测 → 重试循环（最多 max_retries 次）|
| `proxy/pattern-matcher.js` | 限流关键词匹配（substring / regex 两种模式）|
| `proxy/retry-strategies.js` | 重试等待时间计算（exponential / fixed / linear / retry-after / fibonacci）|
| `proxy/config.js` | 配置加载，合并环境变量与 default.json |
| `recorder/index.js` | 限流事件持久化到 JSON 文件 |
| `console/server.js` | 控制台 Web 页面 + API 端点 |
| `test/*.test.js` | 单元测试 |

## 配置

环境变量优先级高于配置文件：

| 环境变量 | 说明 |
|----------|------|
| `CC_RATE_RETRY_TARGET_URL` | 真实模型代理地址（必填）|
| `CC_RATE_RETRY_CONSOLE_PORT` | 控制台端口 |
| `CC_RATE_RETRY_HISTORY_FILE` | 历史记录文件路径 |
| `CC_RATE_RETRY_CONFIG` | 自定义配置文件路径 |
| `ANTHROPIC_BASE_URL` | CC 的 API 地址，应指向 localhost:37890 |

配置文件 `config/default.json` 控制代理端口、重试策略、关键词模式等。

## 编码规范

- CommonJS 模块（require / module.exports）
- Node.js 原生 http 模块，零依赖
- 遵循项目中已有的命名风格和模式
