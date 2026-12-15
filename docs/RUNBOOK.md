# AI News Daily - Operations Runbook

> **Daily Operations, Incident Response, and Maintenance Procedures**

## 📅 Daily Operations Checklist

### Morning (07:30 KST) - Post Publishing
- [ ] **Daily Edition Published**
  - Homepage loads: `https://yourdomain.com/ko`
  - RSS valid: `https://yourdomain.com/ko/feed.xml`
  - Sitemap updated: `https://yourdomain.com/sitemap.xml`
  - Cache purged (check Vercel logs)

- [ ] **Email Delivery**
  - Check Resend dashboard: Delivery rate > 95%
  - Open rate > 20% (within 2 hours)
  - No bounce spikes (>5%)

- [ ] **Slack/Discord**
  - Messages posted to `#ai-news-daily` and `#ai-breaking`
  - Formatting correct (Block Kit / Embeds)
  - Links work

- [ ] **Chrome Extension**
  - New tab content updated
  - Version bumped if needed

### Mid-Day (12:00 KST)
- [ ] **Collection Health**
  - X collector: Items found > 50/hr
  - YouTube collector: Items found > 10/hr
  - RSS collector: Items found > 5/hr
  - No API errors in logs

- [ ] **Processing Pipeline**
  - Batch jobs completing < 5 min
  - LLM costs within daily budget
  - No failed jobs in queue

### Evening (18:00 KST)
- [ ] **Breaking News Check**
  - Any high-engagement stories auto-published?
  - Manual review needed for borderline cases

- [ ] **Metrics Review**
  - Daily active users
  - Article views distribution
  - Subscription growth/churn
  - LLM cost per article

## 🔧 Common Operational Tasks

### Manual Article Publish
```bash
# Publish specific date
pnpm --filter=publisher run publish:manual --date=2026-12-15

# Publish breaking news
pnpm --filter=publisher run publish:breaking --article-id=abc123
```

### Manual Collection Trigger
```bash
# X collection
pnpm --filter=collector run collect --source=x --date=2026-12-15

# YouTube collection
pnpm --filter=collector run collect --source=youtube

# RSS collection
pnpm --filter=collector run collect --source=rss
```

### Re-send Email
```bash
# Daily digest
pnpm --filter=distributor run resend:email --type=daily --date=2026-12-15

# Breaking alert
pnpm --filter=distributor run resend:email --type=breaking --article-id=abc123
```

### Queue Management
```bash
# Check queue status
pnpm --filter=shared run queue:status

# Retry failed jobs
pnpm --filter=shared run queue:retry --job=processor

# Clear stuck jobs
pnpm --filter=shared run queue:clean --older-than=1h
```

### Database Operations
```bash
# Backup (automated via Neon, but manual if needed)
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# Run migration
pnpm db:migrate deploy

# Seed data
pnpm db:seed
```

## 🚨 Incident Response Procedures

### P0 - Service Down (Homepage/API)
**Symptoms**: 5xx errors, timeout, homepage not loading

**Immediate Actions (0-15 min)**:
1. Check Vercel status: `status.vercel.com`
2. Check database: `pg_isready -h $DB_HOST`
3. Check Redis: `redis-cli -u $REDIS_URL ping`
4. Check recent deploy: `vercel list`
5. If recent deploy: `vercel rollback [deployment-url]`

**Investigation (15-60 min)**:
1. Check Vercel function logs
2. Check database connections (Neon dashboard)
3. Check Redis memory/CPU
4. Check for DDoS (Cloudflare analytics)

**Resolution**:
- Rollback if deploy-related
- Scale up if resource exhaustion
- Contact Vercel/Neon support if infrastructure issue

### P1 - Daily Edition Not Published by 08:00 KST
**Symptoms**: No new articles on homepage, RSS stale

**Immediate Actions**:
1. Check publisher job logs: `vercel logs --filter=publisher`
2. Check processor job logs
3. Check collector job logs
4. Verify articles exist in DB with `status=PUBLISHED`

**Manual Recovery**:
```bash
# Force publish
pnpm --filter=publisher run publish:manual --date=$(date +%Y-%m-%d)

# If articles missing, force process
pnpm --filter=processor run process --date=$(date +%Y-%m-%d)

# If raw items missing, force collect
pnpm --filter=collector run collect --source=x
pnpm --filter=collector run collect --source=youtube
pnpm --filter=collector run collect --source=rss
```

### P2 - Email Delivery Failure
**Symptoms**: Bounce rate > 5%, delivery rate < 90%

**Immediate Actions**:
1. Check Resend dashboard for errors
2. Verify domain authentication (SPF/DKIM/DMARC)
3. Check suppression list for false positives
4. Check sending reputation

**Recovery**:
```bash
# Re-send failed
pnpm --filter=distributor run resend:email --type=daily --date=2026-12-15

# Clean suppression list (Resend dashboard)
# Verify DNS records
dig TXT _dmarc.yourdomain.com
dig TXT yourdomain.com
```

### P2 - Collection Pipeline Stalled
**Symptoms**: No new items in 2+ hours

**X Collector**:
1. Check X API rate limit: `x-rate-limit-remaining` header
2. Verify Bearer token valid
3. Check search queries still returning results

**YouTube Collector**:
1. Check YouTube API quota (Google Cloud Console)
2. Verify channel IDs still active

**RSS Collector**:
1. Check feed URLs accessible
2. Verify no XML parsing errors

**Recovery**:
```bash
# Manual collect
pnpm --filter=collector run collect --source=x --date=$(date +%Y-%m-%d)
pnpm --filter=collector run collect --source=youtube
pnpm --filter=collector run collect --source=rss
```

## 📊 Monitoring Dashboards

### Key Dashboards (Grafana)
| Dashboard | URL | Key Metrics |
|-----------|-----|-------------|
| **System Overview** | /d/system | CPU, Memory, Disk, Network |
| **Pipeline Health** | /d/pipeline | Collector/Processor/Publisher success rates |
| **LLM Costs** | /d/llm-costs | Daily/Monthly spend, cost per article |
| **Email Delivery** | /d/email | Sent/Delivered/Bounced/Opened/Clicked |
| **Queue Depth** | /d/queues | Job counts, processing time, retries |

### Key Alerts (Prometheus/Alertmanager)
| Alert | Condition | Severity | Runbook |
|-------|-----------|----------|---------|
| `DailyEditionNotPublished` | `publisher_last_run > 08:00 KST` | Critical | This runbook P1 |
| `CollectorStalled` | `rate(items_found[1h]) < 10` | Warning | This runbook P2 |
| `EmailBounceRateHigh` | `bounce_rate > 5%` | Warning | This runbook P2 |
| `LLMCostAnomaly` | `daily_cost > 2x avg` | Warning | Check LLM usage |
| `QueueDepthHigh` | `queue_depth > 1000 for 10m` | Warning | Check workers |

## 🔄 Maintenance Windows

### Weekly (Monday 02:00 KST)
- [ ] Database vacuum/analyze (Neon auto)
- [ ] Dependency updates (Dependabot PRs)
- [ ] Security scan review
- [ ] Log cleanup (retention policy)
- [ ] Backup verification

### Monthly (1st 03:00 KST)
- [ ] Rotate API keys (X, YouTube, OpenAI, Resend)
- [ ] Review subscriber list (remove bounces > 3)
- [ ] Cost analysis (LLM, Vercel, Neon, Upstash)
- [ ] Capacity planning (DB size, Redis memory)
- [ ] Update runbook if procedures changed

### Quarterly
- [ ] Penetration test (external)
- [ ] Disaster recovery drill
- [ ] Update runbook with lessons learned
- [ ] Review and update alerts
- [ ] Team training on new procedures

## 📞 Escalation Contacts

| Severity | Primary | Secondary | Timeout |
|----------|---------|-----------|---------|
| **P0** | Platform Owner | CTO | 15 min |
| **P1** | On-call Engineer | Platform Owner | 30 min |
| **P2** | On-call Engineer | Team Lead | 2 hours |
| **P3** | Team Lead | Platform Owner | 24 hours |

### Communication Channels
- **Incident Channel**: `#incidents` (Slack)
- **War Room**: Google Meet link in incident description
- **Status Page**: `status.yourdomain.com` (if applicable)
- **Customer Comms**: Email via Resend, Social via Buffer

## 📝 Post-Incident Process

1. **Immediate** (within 1 hour):
   - Incident resolved, services stable
   - Timeline documented in `#incidents`

2. **Within 24 hours**:
   - Postmortem draft in Notion/GitHub
   - Root cause identified (5 Whys)
   - Action items assigned with owners/dates

3. **Within 1 week**:
   - Postmortem reviewed in team meeting
   - Action items tracked in Linear/Jira
   - Runbook updated if needed
   - Alerts tuned if false positives

## 🛠 Useful Commands Reference

```bash
# Vercel
vercel list                          # List deployments
vercel logs [url]                    # View function logs
vercel rollback [url]                # Rollback deployment
vercel promote [url]                 # Promote to production
vercel env pull .env.production      # Pull production env

# Database
psql $DATABASE_URL -c "SELECT * FROM articles WHERE status='PUBLISHED' ORDER BY published_at DESC LIMIT 10;"
psql $DATABASE_URL -c "SELECT count(*) FROM subscribers WHERE status='CONFIRMED';"

# Redis
redis-cli -u $REDIS_URL INFO memory
redis-cli -u $REDIS_URL KEYS "ratelimit:*"
redis-cli -u $REDIS_URL DEL "ratelimit:ip:1.2.3.4"

# Queues (BullMQ)
pnpm --filter=shared run queue:status
pnpm --filter=shared run queue:retry --job=processor --count=10
pnpm --filter=shared run queue:clean --older-than=1h

# LLM Costs
psql $DATABASE_URL -c "SELECT sum(llm_cost_usd) FROM processing_logs WHERE created_at > now() - interval '24 hours';"
```

---

*Runbook Version: 1.0*
*Last Updated: 2024-12-15*
*Next Review: 2025-01-15 or after major incident*
*Owner: Platform Team*