# AI News Daily - Deployment Guide

> **Production Deployment Checklist & Procedures**

## 🏗 Infrastructure Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      PRODUCTION ARCHITECTURE                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐     │
│  │   VERCEL     │    │   NEON       │    │   UPSTASH    │     │
│  │  (Frontend)  │◀──▶│  (PostgreSQL)│    │   (Redis)    │     │
│  └──────────────┘    └──────────────┘    └──────────────┘     │
│         │                   │                   │              │
│         ▼                   ▼                   ▼              │
│  ┌──────────────────────────────────────────────────────┐     │
│  │              CLOUDFLARE (DNS + WAF + CDN)            │     │
│  └──────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## 📋 Pre-Deployment Checklist

### 1. Environment Variables (Vercel Dashboard)

```bash
# Database
DATABASE_URL="postgresql://user:pass@host:5432/db?schema=public"

# Redis
REDIS_URL="redis://user:pass@host:6379"

# LLM
OPENAI_API_KEY="sk-..."
OPENAI_MODEL="gpt-4o-mini"

# X/Twitter
X_API_KEY="..."
X_API_SECRET="..."
X_ACCESS_TOKEN="..."
X_ACCESS_SECRET="..."
X_BEARER_TOKEN="..."

# YouTube
YOUTUBE_API_KEY="..."

# Email (Resend)
RESEND_API_KEY="re_..."
EMAIL_FROM="noreply@yourdomain.com"

# Slack
SLACK_BOT_TOKEN="xoxb-..."
SLACK_SIGNING_SECRET="..."
SLACK_CHANNEL_DAILY="C123..."
SLACK_CHANNEL_BREAKING="C124..."

# Discord
DISCORD_BOT_TOKEN="..."
DISCORD_CHANNEL_DAILY="123..."
DISCORD_CHANNEL_BREAKING="124..."

# App
APP_URL="https://yourdomain.com"
APP_NAME="AI News Daily"
DEFAULT_LOCALE="ko"
TIMEZONE="Asia/Seoul"

# Security
JWT_SECRET="32-byte-hex-string"
ENCRYPTION_KEY="32-byte-hex-string"
API_KEY_PREFIX="and_"

# Monitoring
SENTRY_DSN="https://...@sentry.io/..."
LOG_LEVEL="info"

# Feature Flags
ENABLE_BREAKING="true"
ENABLE_INSIGHTS="false"
ENABLE_CHROME_EXT="false"
```

### 2. Secrets Rotation (Before Deploy)

- [ ] Rotate all API keys if not rotated in 90 days
- [ ] Verify JWT_SECRET is 32+ bytes
- [ ] Verify ENCRYPTION_KEY is 32 bytes hex
- [ ] Check no secrets in git history (`git log --all --full-history -- "**/.env*"`)

### 3. Database Migration

```bash
# Local test
pnpm db:migrate deploy

# Production (run via Vercel CLI or CI)
vercel env pull .env.production
pnpm db:migrate deploy
```

### 4. Domain & DNS (Cloudflare)

| Record | Type | Value | Proxy |
|--------|------|-------|-------|
| @ | CNAME | cname.vercel-dns.com | Proxied |
| www | CNAME | cname.vercel-dns.com | Proxied |
| api | CNAME | cname.vercel-dns.com | Proxied |

### 5. SSL/TLS (Cloudflare)

- [ ] SSL/TLS Mode: **Full (Strict)**
- [ ] Always Use HTTPS: **On**
- [ ] Automatic HTTPS Rewrites: **On**
- [ ] Minimum TLS Version: **1.2**

## 🚀 Deployment Commands

### Vercel CLI (Manual)

```bash
# Install Vercel CLI
npm i -g vercel@latest

# Login
vercel login

# Link project
vercel link

# Deploy preview
vercel

# Deploy production
vercel --prod
```

### GitHub Actions (Automatic)

Push to `main` branch triggers:
1. ✅ Lint & TypeCheck
2. ✅ Unit Tests
3. ✅ Integration Tests
4. ✅ E2E Tests
5. ✅ Security Scan
6. 🚀 Build & Deploy to Vercel

## 🔧 Post-Deployment Verification

### Health Checks

```bash
# Frontend
curl -I https://yourdomain.com/ko
curl -I https://yourdomain.com/en

# RSS Feeds
curl -I https://yourdomain.com/ko/feed.xml
curl -I https://yourdomain.com/en/feed.xml

# API
curl -I https://yourdomain.com/api/health

# Sitemap
curl -I https://yourdomain.com/sitemap.xml
```

### Functional Tests

- [ ] Homepage loads in Korean & English
- [ ] Category tabs switch correctly
- [ ] Article detail pages render
- [ ] RSS feeds valid (validate at validator.w3.org)
- [ ] Email subscription works
- [ ] Dark/light mode toggle
- [ ] Language switcher works

### Monitoring Setup

1. **Vercel Analytics**: Enable in project settings
2. **Sentry**: Configure DSN, set up alerts
3. **Grafana Cloud**: Import dashboards for:
   - Queue depths
   - LLM costs
   - Email delivery rates
   - Error rates

## 📊 Scheduled Jobs (Production)

### Cron Jobs (Vercel Cron / GitHub Actions)

| Job | Schedule (KST) | Command |
|-----|----------------|---------|
| `collect:x` | `*/15 * * * *` | `pnpm --filter=collector run collect:x` |
| `collect:youtube` | `*/30 * * * *` | `pnpm --filter=collector run collect:youtube` |
| `collect:rss` | `0 * * * *` | `pnpm --filter=collector run collect:rss` |
| `process:batch` | `*/20 * * * *` | `pnpm --filter=processor run process` |
| `publish:daily` | `0 7 * * *` | `pnpm --filter=publisher run publish:daily` |
| `distribute:email` | After publish | `pnpm --filter=distributor run distribute:email` |

### Vercel Cron Config (`vercel.json`)

```json
{
  "crons": [
    { "path": "/api/cron/collect-x", "schedule": "*/15 * * * *" },
    { "path": "/api/cron/collect-youtube", "schedule": "*/30 * * * *" },
    { "path": "/api/cron/collect-rss", "schedule": "0 * * * *" },
    { "path": "/api/cron/process", "schedule": "*/20 * * * *" },
    { "path": "/api/cron/publish-daily", "schedule": "0 7 * * *" }
  ]
}
```

## 🔄 Rollback Procedure

```bash
# 1. List recent deployments
vercel list

# 2. Rollback to previous
vercel rollback [deployment-url]

# 3. Or promote previous deployment
vercel promote [previous-deployment-url]

# 4. Verify rollback
curl -I https://yourdomain.com/ko
```

## 🚨 Incident Response

### P0 - Service Down
1. Check Vercel status page
2. Check database connectivity
3. Check Redis connectivity
4. Check recent deployments
5. Rollback if recent deploy caused issue

### P1 - Publishing Failed
1. Check job logs in Vercel/GitHub Actions
2. Verify database write permissions
3. Check LLM API quota
4. Manual publish: `pnpm run publish:manual --date=2026-12-15`

### P2 - Collection Stalled
1. Check X API rate limits
2. Check YouTube API quota
3. Verify webhook endpoints responding
4. Manual collect: `pnpm run collect:manual --source=x`

## 📞 Emergency Contacts

| Role | Name | Contact |
|------|------|---------|
| Platform Owner | | |
| Database Admin | | |
| Security Lead | | |
| On-call Engineer | | |

---

*Last Updated: 2024-12-15*
*Next Review: Before production launch*