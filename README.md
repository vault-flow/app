# Vault Flow

简体中文 | [English](README.en.md)

基于可插拔 Provider 架构的定时驱动社交媒体内容自动化平台。

<p align="center"><img src="screenshot/screenshot_index.png" width="100%"></p>
<p align="center"><img src="screenshot/screenshot_detail.png" width="100%"></p>
<p align="center"><img src="screenshot/screenshot_providers.png" width="100%"></p>

---

## 这是什么

Vault Flow 是一个自托管的自动化平台。它按配置的间隔周期性执行 Provider 定义的任务——从社交媒体平台下载收藏或书签内容，并在本地整理归档。

核心程序负责任务调度、执行编排、进度追踪、下载管理和 Web UI。所有平台相关的逻辑都在独立的 Provider 包中，保持核心程序的简洁和可扩展性。

---

## 快速开始（桌面客户端）

**推荐方式：下载即用的 Windows 桌面客户端**，无需安装 Node.js 或其他运行时。

1. 打开 [Releases](https://github.com/vault-flow/app/releases)，下载最新的 `VaultFlow-win-<版本>.zip`
2. 解压到任意目录，运行 `Vault Flow.exe`
3. 首次启动按向导确认下载目录（预填系统下载目录），并按提示下载浏览器组件
4. 在界面中安装数据源（抖音、X、Instagram、Bluesky 等）、创建任务即可

应用驻留系统托盘（关闭窗口不中断后台任务），数据保存在程序旁（`data/`、`providers/`，下载目录首次启动时选择），整个文件夹挪走即全部带走。后端监听随机 `127.0.0.1` 端口，仅应用窗口可访问。

macOS 版本在规划中。功能演示与使用说明见 [Releases](https://github.com/vault-flow/app/releases) 与应用内「关于」页。

---

## 工作流程

1. 在数据源页面安装 Provider（如抖音、X、Instagram）
2. 创建任务——选择 Provider、填写凭证、设置执行间隔
3. 调度器按配置的间隔自动执行任务
4. Provider 采集内容、上报进度，并描述要下载的文件
5. 核心程序执行下载（并发队列、自动重试、流式写盘），按模板整理到本地并记录下载历史

---

## 功能特性

- **桌面客户端**——Windows x64 绿色免安装 zip，内嵌服务、系统托盘、随机本地端口 + 令牌门禁
- **Provider 架构**——每个平台独立的包，通过 Web UI 安装/更新/删除
- **任务调度**——基于间隔的定时执行，支持手动触发
- **实时进度**——SSE 推送任务状态、下载进度和日志
- **文件预览**——图片/视频内联预览，支持键盘导航
- **下载管理**——并发队列、状态追踪、自动重试、文件大小记录
- **日志查看**——按级别筛选（info/warn/error），实时更新
- **多语言**——简体中文、繁体中文、英文

---

## Provider 架构

Provider 是独立的 npm 包，实现 `@vault-flow/provider-api` 的 `VaultProvider` 接口。

每个 Provider 包包含：

- `manifest.json`——名称、图标、版本地址、配置 Schema
- `dist/index.js`——编译后的 Provider 实现

内置 Provider（抖音、X、Instagram、Bluesky）可通过 Web UI 一键安装。也可手动开发和安装自定义 Provider。

Provider 不会自行启动浏览器：核心程序维护唯一一个 Playwright 浏览器，为每个
Provider 提供隔离且持久化的 `BrowserContext`（Cookie 跨运行保留以维持登录态）。

完整的 API 参考请查看 [`vault-flow/provider-api`](https://github.com/vault-flow/provider-api)。

---

## 安全说明

- 所有数据存储在本地——不会上传到外部服务器
- 凭证和配置以明文形式存储在本地 DuckDB 数据库和 Provider 存储文件中
- 核心程序不检查或解释 Provider 存储的凭证内容
- **Provider 是第三方代码，使用前请审查并确认其安全性**

---

## 扩展：自行构建 / Docker（面向技术用户）

日常使用请优先选择上方桌面客户端。以下内容适用于需要自行构建、二次开发或容器化部署的用户。

### 本地开发

需要 Node.js 22.12+ 与 [pnpm](https://pnpm.io)（`corepack enable` 或 `npm i -g pnpm`）。

```bash
pnpm install
pnpm dev        # 同时启动 server (:3000) 和 web UI (:5000)
```

打开 `http://localhost:5000`。

### 自行打包桌面端

```bash
pnpm install
pnpm package:desktop
# → desktop/release/VaultFlow-win-<version>.zip
```

### 本地编译运行（非桌面）

```bash
pnpm install
pnpm build
pnpm start:server
```

打开 `http://localhost:5000`。首次启动会进入 Web 向导，设置**数据**、**数据源**、**下载**三个目录（记入 `~/.vault-flow/config.json`）。

### Docker 部署

```bash
docker compose build
docker compose up -d
```

打开 `http://localhost:5000`。修改端口：

```bash
WEB_PORT=8080 docker compose up -d
```

Docker 镜像已内置三个路径（`/app/data`、`/app/downloads`、`/app/providers`），启动直接进主页，无向导；compose 只负责挂载。要改路径请设置同名环境变量并同步调整挂载。构建期预装 Playwright Chromium，运行不依赖外网。

---

## 环境变量（高级）

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `SERVER_HOST` | API 服务绑定地址 | 127.0.0.1 |
| `SERVER_PORT` | API 服务端口 | 3000 |
| `WEB_HOST` | Web UI 绑定地址 | 0.0.0.0 |
| `WEB_PORT` | Web UI 端口（`SERVE_STATIC=true` 时同时作为服务端口） | 5000 |
| `SERVE_STATIC` | 由服务端托管前端页面（生产/Docker 模式） | false |
| `DOWNLOAD_DIR` | 下载文件存储目录 | Docker 镜像内置 `/app/downloads`；其余首次启动向导 / 配置文件 |
| `DATA_DIR` | 数据目录（数据库、Provider 存储、浏览器状态） | Docker 镜像内置 `/app/data`；其余首次启动向导 / 配置文件 |
| `PROVIDER_DIR` | Provider 安装目录 | Docker 镜像内置 `/app/providers`；其余首次启动向导 / 配置文件 |
| `VAULT_FLOW_CONFIG` | 路径设置配置文件位置 | `~/.vault-flow/config.json` |
| `MAX_RUNNING_TASKS` | 最大并发任务数 | 2 |
| `MAX_CONCURRENT_DOWNLOADS` | 同时下载的文件数上限 | 5 |

---

## 架构（高级）

```
vault-flow/
├── server/        Express 后端
│   ├── api/       REST 接口
│   ├── browser/   Provider 注册、任务执行与 Playwright BrowserContext 管理
│   ├── scheduler/ 基于间隔的任务调度
│   └── db/        DuckDB（core / downloads / logs 三库）
├── web/           Vue 3 + Vite 前端
├── desktop/       Electron 壳（窗口/托盘/嵌入式服务/打包）
└── docker-compose.yml
```

服务端管理任务、调度和 Provider 生命周期。Provider 在启动时从 `PROVIDER_DIR` 动态加载。Web UI 通过 REST API 和 Server-Sent Events 通信。

---

## 环境要求

- **桌面客户端**：Windows x64（无需预装运行时）
- **自行构建**：Node.js 22.12+ 与 pnpm 12+；Playwright Chromium（开发环境执行一次 `npx playwright install chromium --no-shell`；Docker 构建期与桌面端首次运行时自动处理）
- Docker（可选，面向容器化部署）

---

## 许可证

MIT

---

## 赞助

如果觉得本项目有帮助，欢迎请我喝杯咖啡：

<a href="https://www.afdian.com/a/tanmusong" target="_blank"><img src="https://pic1.afdiancdn.com/static/img/welcome/button-sponsorme.png" height="40"></a>

<a href="https://ko-fi.com/tanmusong" target="_blank"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" height="40"></a>
