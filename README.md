# PixelAnalytics — Real-Time Web Analytics Dashboard

**A full-stack analytics platform with live event ingestion, conversion funnels, and a lightweight tracking pixel — built for portfolio showcase and production-style architecture.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Cloud_Run-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white)](https://analytics-monitoring-dashboard-507307610839.europe-west2.run.app/)
[![Repository](https://img.shields.io/badge/GitHub-Source_Code-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Vera93203/analytics-monitoring-dashboard)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)

**[View live application →](https://analytics-monitoring-dashboard-507307610839.europe-west2.run.app/)**

---

## Showcase preview

PixelAnalytics delivers a dark, production-grade UI for monitoring traffic, sessions, and conversions — with a built-in **Web Event Simulator** to demo real-time ingestion without external traffic.

![PixelAnalytics dashboard — overview metrics, traffic timeline, and live monitoring stream](docs/dashboard-preview.png)

*Overview tab: KPI cards, multi-series traffic chart, and SSE live feed with event simulator.*

---

## Project description

**PixelAnalytics** is a self-hosted web analytics stack that replaces heavyweight third-party scripts with a small first-party tracker and a unified Express + React dashboard.

| Capability | Highlights |
|------------|------------|
| **Real-time monitoring** | Server-Sent Events (SSE) push live visitor counts and event batches to the dashboard |
| **High-throughput ingestion** | Micro-batched collector (`POST /api/collect`) with `sendBeacon` support and `202 Accepted` responses |
| **Product analytics** | Overview KPIs, path reports, configurable funnels, and per-user session explorer |
| **Developer experience** | Copy-paste `tracker.js` snippet, global `pa.track()` API, SPA `history` hooks, UTM auto-capture |
| **Demo-ready** | 30 days of seeded traffic on first boot + in-app simulator for portfolio demos |

Deployed on **Google Cloud Run** (Europe West 2) for a public live demo. Data persists to JSON on disk; suitable for showcases, prototypes, and small single-instance deployments.

---

## Live demo

| Resource | Link |
|----------|------|
| **Production app** | [analytics-monitoring-dashboard-507307610839.europe-west2.run.app](https://analytics-monitoring-dashboard-507307610839.europe-west2.run.app/) |
| **Source code** | [github.com/Vera93203/analytics-monitoring-dashboard](https://github.com/Vera93203/analytics-monitoring-dashboard) |

**Try it in 30 seconds:** open the live app → use the right sidebar **Web Event Simulator** (`/landing`, `/pricing`, `/signup`, etc.) → watch the live feed and metrics update instantly.

---

## Features

- **Overview** — Pageviews, unique visitors, bounce rate, avg session duration (with period-over-period deltas)
- **Traffic timeline** — Hourly/daily Recharts area chart (pageviews, uniques, custom events)
- **Paths** — Top pages with views, uniques, time on page, exit rate
- **Funnels** — Multi-step conversion analysis with drop-off rates
- **User explorer** — Session timelines with event-level detail
- **Setup snippet** — One-line `tracker.js` integration + `pa.track()` SDK
- **Live ticker** — SSE stream, active visitor count, demo event simulator

---

## Tech stack

| Layer | Technologies |
|-------|----------------|
| Frontend | React 19, TypeScript, Tailwind CSS 4, Motion, Recharts, TanStack Table |
| Backend | Express 4, custom ingest queue, in-memory store + JSON persistence |
| Realtime | Server-Sent Events (SSE) |
| Tooling | Vite 6, esbuild, `tsx` |
| Hosting | Google Cloud Run |

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    T[tracker.js]
    D[Dashboard SPA]
  end

  subgraph Server["Express · Cloud Run"]
    C["POST /api/collect"]
    Q[Ingest queue]
    DB[(analytics_db.json)]
    API[REST analytics]
    SSE["GET /api/live"]
  end

  T --> C --> Q --> DB
  D --> API --> DB
  Q --> SSE --> D
```

---

## Quick start (local)

```bash
git clone https://github.com/Vera93203/analytics-monitoring-dashboard.git
cd analytics-monitoring-dashboard
npm install
npm run dev
```

Open **http://localhost:3000**

### Production build

```bash
npm run build
NODE_ENV=production npm start
```

---

## Add tracking to your site

```html
<script
  async
  defer
  data-site-id="my-app"
  data-endpoint="https://your-host.com/api/collect"
  src="https://your-host.com/tracker.js"
></script>
```

```javascript
pa.track("clicked_cta", { label: "signup" });
```

---

## API reference

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/tracker.js` | Browser tracker |
| `POST` | `/api/collect` | Ingest events |
| `GET` | `/api/live` | SSE live stream |
| `GET` | `/api/analytics/overview` | KPIs (`startDate`, `endDate`) |
| `GET` | `/api/analytics/timeline` | Time series |
| `GET` | `/api/analytics/pages` | Top paths |
| `POST` | `/api/analytics/funnels` | Funnel steps |
| `GET` | `/api/analytics/users` | User explorer |
| `POST` | `/api/simulator/trigger` | Demo events |

---

## Project structure

```
├── server.ts              # Express + API + Vite/static
├── src/
│   ├── App.tsx            # Dashboard shell
│   ├── components/        # Charts, tables, live ticker
│   └── server/            # db.ts, tracker.ts
├── docs/
│   └── dashboard-preview.png
└── data/                  # Runtime DB (gitignored)
```

---

## Author

**Vera** — [GitHub @Vera93203](https://github.com/Vera93203)

Built as a portfolio showcase: full-stack TypeScript, real-time data pipelines, and a polished analytics UX comparable to modern SaaS monitoring tools.

---

## License

MIT — see [LICENSE](LICENSE) if present; otherwise use at your discretion for learning and portfolio purposes.
