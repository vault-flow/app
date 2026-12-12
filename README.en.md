# Vault Flow

[简体中文](README.md) | English

A timer-driven automation platform with a pluggable provider architecture for social media content collection.

<p align="center"><img src="screenshot/screenshot_index.png" width="100%"></p>
<p align="center"><img src="screenshot/screenshot_detail.png" width="100%"></p>
<p align="center"><img src="screenshot/screenshot_providers.png" width="100%"></p>

---

## What is Vault Flow

Vault Flow is a self-hosted automation platform. It periodically executes provider-defined tasks — downloading favorited or bookmarked content from social media platforms and organizing them locally.

The core program handles task scheduling, execution orchestration, progress tracking, download management, and web UI. All platform-specific logic lives in independent provider packages, keeping the core clean and extensible.

---

## Quick Start (Desktop Client)

**Recommended: download-and-run the Windows desktop client** — no Node.js or other runtime required.

1. Open [Releases](https://github.com/vault-flow/app/releases) and download the latest `VaultFlow-win-<version>.zip`
2. Unzip anywhere and run `Vault Flow.exe`
3. On first run, confirm the download directory in the wizard (prefilled with the system Downloads folder) and follow the prompt to download the browser component
4. Install a provider (Douyin, X, Instagram, Bluesky, …) from the UI and create a task

The app lives in the system tray (closing the window keeps tasks running) and keeps its data next to the executable (`data/`, `providers/`; the download directory is chosen on first run). The backend listens on a random `127.0.0.1` port — only the app window can reach it.

macOS builds are planned. See [Releases](https://github.com/vault-flow/app/releases) and the in-app About page for demos and usage notes.

---

## How it works

1. Install a provider (e.g. Douyin, X, Instagram) from the Providers page
2. Create a task — select a provider, fill in credentials, set an interval
3. The scheduler automatically runs the task at the configured interval
4. The provider collects items, reports progress, and describes the files to download
5. The core executes the downloads (concurrency queue, retries, streamed to disk) and organizes the files locally per the path template, keeping the download history

---

## Features

- **Desktop app** — Electron shell (Windows x64 portable zip), embedded server, system tray, random local port with token-gated access
- **Provider system** — independent packages for each platform, install/update/remove via Web UI
- **Task scheduling** — cron-like interval execution with manual trigger support
- **Real-time progress** — SSE push for task status, download progress, and logs
- **File preview** — inline image/video preview with keyboard navigation
- **Download management** — concurrency queue, status tracking, automatic retry, file size recording
- **Log viewer** — filtered by level (info/warn/error), real-time updates
- **Multi-language** — Chinese (Simplified/Traditional) and English

---

## Provider System

Providers are independent npm packages implementing the `VaultProvider` interface from `@vault-flow/provider-api`.

Each provider package contains:

- `manifest.json` — name, icon, version URL, config schema
- `dist/index.js` — compiled provider implementation

Built-in providers (Douyin, X, Instagram, Bluesky) can be installed from the Web UI with one click. Custom providers can be developed and installed manually.

Providers never launch their own browsers: the core owns a single Playwright
browser and hands each provider an isolated, persistent `BrowserContext`
(cookies are kept across runs to maintain login state).

See [`vault-flow/provider-api`](https://github.com/vault-flow/provider-api) for the full API reference.

---

## Security

- All data is stored locally — nothing is uploaded to external servers
- Credentials and configurations are stored in plaintext in the local DuckDB database and provider storage files
- The core program does not inspect or interpret provider-stored credentials
- **Providers are third-party code — review and confirm their safety before use**

---

## Advanced: Build Yourself / Docker (for technical users)

For everyday use, prefer the desktop client above. The notes below are for users who need to build from source, do secondary development, or deploy in containers.

### Local development

Requires Node.js 22.12+ and [pnpm](https://pnpm.io) (`corepack enable`, or `npm i -g pnpm`).

```bash
pnpm install
pnpm dev        # starts both server (:3000) and web UI (:5000)
```

Open `http://localhost:5000`.

### Package the desktop app yourself

```bash
pnpm install
pnpm package:desktop
# → desktop/release/VaultFlow-win-<version>.zip
```

### Build & run locally (non-desktop)

```bash
pnpm install
pnpm build
pnpm start:server
```

Open `http://localhost:5000`. On first launch a web wizard asks for the **data**, **providers** and **downloads** directories (stored in `~/.vault-flow/config.json`).

### Docker

```bash
docker compose build
docker compose up -d
```

Open `http://localhost:5000`. Set `WEB_PORT` to change the port:

```bash
WEB_PORT=8080 docker compose up -d
```

The Docker image bakes the three paths in (`/app/data`, `/app/downloads`, `/app/providers`), so a container boots straight into the app with no wizard; compose only handles the volume mounts. To change the paths, override the environment variables and keep the volume mounts in sync. Playwright Chromium is preinstalled at build time — no outbound network needed at runtime.

---

## Environment Variables (advanced)

| Variable | Description | Default |
|----------|-------------|---------|
| `SERVER_HOST` | API server bind address | 127.0.0.1 |
| `SERVER_PORT` | API server port | 3000 |
| `WEB_HOST` | Web UI bind address | 0.0.0.0 |
| `WEB_PORT` | Web UI port (also used as server port when `SERVE_STATIC=true`) | 5000 |
| `SERVE_STATIC` | Serve web UI from server (production/Docker mode) | false |
| `DOWNLOAD_DIR` | Where downloaded files are saved | Docker image default `/app/downloads`; else first-run wizard / config file |
| `DATA_DIR` | Data directory (database, provider storage, browser state) | Docker image default `/app/data`; else first-run wizard / config file |
| `PROVIDER_DIR` | Where providers are installed | Docker image default `/app/providers`; else first-run wizard / config file |
| `VAULT_FLOW_CONFIG` | Path-setup config file location | `~/.vault-flow/config.json` |
| `MAX_RUNNING_TASKS` | Concurrent task limit | 2 |
| `MAX_CONCURRENT_DOWNLOADS` | Concurrent file download limit | 5 |

---

## Architecture (advanced)

```
vault-flow/
├── server/        Express backend
│   ├── api/       REST endpoints
│   ├── browser/   Provider registry, task runner & Playwright BrowserContext manager
│   ├── scheduler/ Interval-based task scheduler
│   └── db/        DuckDB (core / downloads / logs)
├── web/           Vue 3 + Vite frontend
├── desktop/       Electron shell (window/tray/embedded server/packaging)
└── docker-compose.yml
```

The server manages tasks, scheduling, and provider lifecycle. Providers are loaded dynamically at startup from `PROVIDER_DIR`. The web UI communicates via REST API and Server-Sent Events.

---

## Requirements

- **Desktop client**: Windows x64 (no runtime preinstalled)
- **Building from source**: Node.js 22.12+ and pnpm 12+; Playwright Chromium (run `npx playwright install chromium --no-shell` once for development; Docker build and the desktop app handle this automatically)
- Docker (optional, for containerized deployment)

---

## License

MIT

---

## Sponsor

If you find this project helpful, consider buying me a coffee:

<a href="https://ko-fi.com/tanmusong" target="_blank"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" height="40"></a>

<a href="https://www.afdian.com/a/tanmusong" target="_blank"><img src="https://pic1.afdiancdn.com/static/img/welcome/button-sponsorme.png" height="40"></a>
