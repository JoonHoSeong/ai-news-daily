# AI News Daily

> **Automated AI News Aggregation & Publishing Platform**  
> Benchmarked from [ailetter.ai.kr](https://ailetter.ai.kr/ko) — "On the timeline, before it's news"

[![CI/CD](https://github.com/your-org/ai-news-daily/actions/workflows/ci.yml/badge.svg)](https://github.com/your-org/ai-news-daily/actions/workflows/ci.yml)
[![Security](https://github.com/your-org/ai-news-daily/actions/workflows/security.yml/badge.svg)](https://github.com/your-org/ai-news-daily/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 🎯 Overview

AI News Daily is a **fully automated news pipeline** that:
- **Collects** AI news from X/Twitter, YouTube, RSS feeds, and webhooks
- **Processes** via deduplication → clustering → LLM summarization → categorization
- **Publishes** daily editions, breaking news, RSS feeds, and sitemaps
- **Distributes** via Email (Resend), Slack, Discord, and Chrome New Tab extension

## 🏗 Architecture

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  COLLECTOR  │───▶│  PROCESSOR  │───▶│  PUBLISHER  │───▶│ DISTRIBUTOR │
│  (Workers)  │    │ (Pipeline)  │    │ (Editions)  │    │ (Channels)  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
       │                  │                  │                  │
       ▼                  ▼                  ▼                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    SHARED INFRASTRUCTURE                            │
│  PostgreSQL + Redis + BullMQ + Meilisearch + Prometheus/Grafana    │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js 14)                        │
│  Home │ Category Tabs │ Article Detail │ Breaking │ Insights │ RSS │
└─────────────────────────────────────────────────────────────────────┘
```

## 🔐 Security-First Design

| Priority | Principle | Implementation |
|----------|-----------|----------------|
| **1st** | **Secrets Zero-Commit** | `.gitignore` blocks all `.env*`, `*.pem`, `*.key`, secret files |
| **1st** | **Least Privilege** | API keys scoped (`read`, `collect`, `process`, `publish`, `distribute`, `admin`) |
| **1st** | **Input Validation** | Zod schemas on all boundaries; constant-time comparison for secrets |
| **1st** | **Encryption at Rest** | AES-256-GCM for audit logs, sensitive configs |
| **1st** | **Audit Trail** | Immutable logs for all create/update/delete/publish actions |
| **2nd** | **Accessibility** | WCAG 2.1 AA: semantic HTML, keyboard nav, skip links, dark mode |
| **2nd** | **Performance** | ISR/SSG, virtualized lists, image optimization, font subsetting |
| **Base** | **Observability** | Structured logs, Prometheus metrics, Sentry, health checks |

## 🚀 Quick Start

### Prerequisites
- Node.js ≥ 20
- pnpm ≥ 9
- Docker & Docker Compose

### 1. Clone & Setup
```bash
git clone https://github.com/your-org/ai-news-daily.git
cd ai-news-daily

# One-command dev setup (starts DB, Redis, Meilisearch, Mailpit, runs migrations, seeds data)
./scripts/dev-setup.sh
```

### 2. Configure Environment
```bash
cp .env.example .env.local
# Edit .env.local with your API keys:
# - OPENAI_API_KEY (required)
# - X_API_KEY, X_BEARER_TOKEN (for X collection)
# - YOUTUBE_API_KEY (for YouTube collection)
# - RESEND_API_KEY (for email)
# - SLACK_BOT_TOKEN, DISCORD_BOT_TOKEN (for distribution)
```

### 3. Start Development
```bash
# Terminal 1: All services (Next.js, workers, queues)
pnpm dev

# Terminal 2 (optional): Run specific collector manually
pnpm --filter=collector run collect --source=x

# Open http://localhost:3000 (web) and http://localhost:8025 (Mailpit email preview)
```

## 📦 Monorepo Structure

```
ai-news-daily/
├── apps/
│   ├── web/                 # Next.js 14 (App Router) - Public frontend
│   └── admin/               # Next.js 14 - Admin dashboard (auth required)
├── packages/
│   ├── shared/              # Types, config, security, validation, monitoring
│   ├── collector/           # X, YouTube, RSS collectors + BullMQ queues
│   ├── processor/           # Dedupe → Cluster → LLM Summarize → Categorize → Enrich
│   ├── publisher/           # Daily edition, breaking, RSS, sitemap generators
│   └── distributor/         # Email, Slack, Discord, Chrome extension channels
├── prisma/
│   └── schema.prisma        # Complete DB schema (PostgreSQL)
├── docs/
│   ├── SPEC.md              # Full technical specification
│   ├── ARCHITECTURE.md      # Architecture diagrams & decisions
│   ├── API.md               # API reference
│   ├── DEPLOYMENT.md        # Production deployment guide
│   ├── SECURITY.md          # Security hardening guide
│   └── RUNBOOK.md           # Operations runbook
├── scripts/
│   ├── dev-setup.sh         # One-shot dev environment setup
│   └── seed.ts              # Development seed data
├── .github/workflows/       # CI/CD pipelines
├── docker-compose.yml       # Local stack (Postgres, Redis, Meilisearch, Mailpit)
├── turbo.json               # Turborepo config
└── pnpm-workspace.yaml      # pnpm workspace config
```

## 🛠 Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start all dev servers (Turborepo) |
| `pnpm build` | Build all packages & apps |
| `pnpm lint` | ESLint across monorepo |
| `pnpm typecheck` | TypeScript strict check |
| `pnpm test` | Unit + Integration tests |
| `pnpm test:e2e` | Playwright E2E tests |
| `pnpm db:studio` | Open Prisma Studio |
| `pnpm db:migrate deploy` | Apply migrations (prod) |
| `pnpm format` | Prettier format |
| `pnpm clean` | Clean build artifacts & node_modules |

## 🔄 Pipeline Schedule

| Job | Schedule | Description |
|-----|----------|-------------|
| `collect:x` | `*/15 * * * *` | X API search (AI keywords, official accounts) |
| `collect:youtube` | `*/30 * * * *` | YouTube channel videos (OpenAI, Anthropic, etc.) |
| `collect:rss` | `0 * * * *` | RSS feeds (OpenAI, Anthropic, DeepMind, Google, xAI, Meta) |
| `process:batch` | `*/20 * * * *` | Dedupe → Cluster → Summarize → Categorize |
| `publish:daily` | `0 7 * * *` (KST) | Daily edition + RSS + Sitemap + Cache purge |
| `publish:breaking` | Event-driven | High-engagement threshold trigger |
| `distribute:email` | After publish | Daily/Weekly/Breaking digests via Resend |
| `distribute:slack` | After publish | Block Kit messages to channels |
| `distribute:discord` | After publish | Embed messages to channels |

## 📊 Category System (from ailetter.ai.kr)

| Category | Label (KO/EN) | Max Items | Sources | Frequency | Sort |
|----------|---------------|-----------|---------|-----------|------|
| `TODAY` | 오늘 소식 / Today's Stories | 8 | X, Threads | Daily | Engagement |
| `YOUTUBE` | 유튜브에서 화제 / Trending on YouTube | 5 | YouTube | Daily | Velocity |
| `FEATURES` | 특집 / Features | 3 | X, Web, YouTube | Weekly | Editorial |
| `MARKETS` | 경제와 AI / AI & Markets | 5 | X, Web, RSS | Daily | Relevance |
| `OTHER` | 그 밖의 AI 뉴스 / Other AI News | 10 | Web, RSS | Daily | Recency |
| `BREAKING` | 실시간 업데이트 / Live Updates | 100 | X, Threads, Webhooks | Realtime | Chronological |
| `INSIGHTS` | AI 인사이트 / AI Insights | 10 | Web, RSS | Weekly | Editorial |

## 🌍 Deployment

### Production Stack
- **Frontend**: Vercel (Next.js 14, ISR, Edge)
- **Database**: Neon / Supabase / AWS RDS (PostgreSQL 16)
- **Cache/Queue**: Upstash Redis + BullMQ
- **Search**: Meilisearch Cloud
- **Email**: Resend
- **Monitoring**: Sentry + Vercel Analytics + Grafana Cloud
- **Secrets**: 1Password / AWS Secrets Manager / Vercel Env

### Deploy Commands
```bash
# Build & typecheck
pnpm build && pnpm typecheck

# Deploy to Vercel (auto on main push)
git push origin main

# Manual deploy
vercel --prod
```

## 🧪 Testing

```bash
# Unit tests (Vitest)
pnpm test:unit

# Integration tests (with test DB)
pnpm test:integration

# E2E tests (Playwright)
pnpm test:e2e

# Coverage report
pnpm test:coverage
```

## 📖 Documentation

- [Full Specification (SPEC.md)](docs/SPEC.md) - Complete technical spec
- [Architecture (ARCHITECTURE.md)](docs/ARCHITECTURE.md) - System design & diagrams
- [API Reference (API.md)](docs/API.md) - REST endpoints & webhooks
- [Deployment Guide (DEPLOYMENT.md)](docs/DEPLOYMENT.md) - Production setup
- [Security Guide (SECURITY.md)](docs/SECURITY.md) - Hardening & compliance
- [Runbook (RUNBOOK.md)](docs/RUNBOOK.md) - Operations procedures

## 🤝 Contributing

1. Fork & clone
2. Create feature branch: `git checkout -b feat/amazing-feature`
3. Make changes with tests
4. Run checks: `pnpm lint && pnpm typecheck && pnpm test`
5. Commit with conventional commits: `git commit -m "feat: add amazing feature"`
6. Push & open PR

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

- **ailetter.ai.kr** - Design inspiration & category system benchmark
- **OpenAI, Anthropic, Google, xAI, Meta, DeepSeek** - Source content providers
- **Vercel, Neon, Upstash, Resend, Meilisearch** - Infrastructure partners

---

**Built with ❤️ for AI practitioners who want news before it becomes news.**