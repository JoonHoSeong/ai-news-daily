# AI News Daily - Security Guide

> **Security-First Development & Operations**

## 🔐 Security Principles

| Priority | Principle | Implementation |
|----------|-----------|----------------|
| **1** | **Zero Secrets in Git** | `.gitignore` blocks all `.env*`, `*.pem`, `*.key`, `*.secrets*` |
| **2** | **Least Privilege** | API keys scoped (`read`, `collect`, `process`, `publish`, `distribute`, `admin`) |
| **3** | **Defense in Depth** | Input validation (Zod), rate limiting, encryption at rest, audit logging |
| **4** | **Secure by Default** | HTTPS only, CSP headers, secure cookies, CSRF protection |
| **5** | **Observability** | Structured logs, metrics, alerting, incident response |

## 🛡 Application Security

### Input Validation
- **All external inputs** validated via Zod schemas
- **API boundaries**: Request/response validation
- **Database**: Parameterized queries (Prisma)
- **Webhooks**: Signature verification (HMAC-SHA256)

```typescript
// Example: API validation
const data = validateOrThrow(subscribeSchema, request.body);
```

### Authentication & Authorization
- **API Keys**: Scoped, rate-limited, rotatable
- **JWT**: For admin sessions (short expiry, refresh tokens)
- **Webhooks**: HMAC verification per source

### Rate Limiting
| Endpoint | Limit | Window |
|----------|-------|--------|
| Public API | 100 req | 1 min |
| Webhook | 1000 req | 1 min |
| LLM Calls | 50 req | 1 min |
| Email Send | 10 req | 1 min |

### Encryption
| Data | Algorithm | Key Management |
|------|-----------|----------------|
| Audit logs (before/after) | AES-256-GCM | `ENCRYPTION_KEY` (32 bytes) |
| API key hashes | SHA-256 + Salt | Stored in DB |
| Passwords (admin) | Argon2id | Via `@node-rs/argon2` |
| TLS | TLS 1.3 | Cloudflare/Vercel managed |

### Security Headers (Next.js)
```javascript
// next.config.js
headers: [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Referrer-Policy', value: 'origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]
```

## 🔑 Secrets Management

### Development
```bash
# 1. Copy template
cp .env.example .env.local

# 2. Fill in values (NEVER commit .env.local)
# 3. Use 1Password CLI for team secrets
op inject -i .env.template -o .env.local
```

### Production (Vercel/Cloudflare)
| Secret | Location | Rotation |
|--------|----------|----------|
| `OPENAI_API_KEY` | Vercel Env | 90 days |
| `X_BEARER_TOKEN` | Vercel Env | 90 days |
| `RESEND_API_KEY` | Vercel Env | 90 days |
| `JWT_SECRET` | Vercel Env | 180 days |
| `ENCRYPTION_KEY` | Vercel Env | 365 days |
| Database URL | Neon Dashboard | On breach |

### Secret Scanning
- **Pre-commit**: `trufflehog` via Husky
- **CI**: `trufflehog` + `git-secrets` on every PR
- **Scheduled**: Weekly full-history scan

## 📊 Monitoring & Alerting

### Security Events to Alert
| Event | Severity | Action |
|-------|----------|--------|
| Invalid API key (5+ in 5min) | High | Block IP, notify |
| Webhook signature failure | High | Investigate source |
| Rate limit exceeded | Medium | Auto-block, log |
| Admin login from new IP | Medium | Notify admin |
| Database connection spike | High | Check for injection |
| LLM cost anomaly (>2x daily avg) | Medium | Alert finance |

### Audit Log Retention
| Log Type | Retention | Storage |
|----------|-----------|---------|
| Audit logs | 2 years | PostgreSQL (encrypted) |
| Access logs | 90 days | Cloudflare/Vercel |
| Error logs | 1 year | Sentry |
| Metrics | 13 months | Prometheus/Grafana |

## 🛠 Secure Development Practices

### Code Review Checklist
- [ ] No hardcoded secrets
- [ ] Input validation on all endpoints
- [ ] Output encoding (XSS prevention)
- [ ] SQL injection prevention (Prisma)
- [ ] Proper error handling (no stack traces to users)
- [ ] Rate limiting applied
- [ ] Audit logging for sensitive actions
- [ ] Dependencies scanned (`pnpm audit`)

### Dependency Management
```bash
# Weekly
pnpm audit --prod --audit-level=high

# Before release
pnpm audit --audit-level=critical
# Fix or document exceptions
```

### SAST/DAST
- **CodeQL**: On every PR (GitHub Actions)
- **Semgrep**: Security rules + secrets + OWASP Top 10
- **Trivy**: Container image scanning
- **Dependabot**: Weekly updates, auto-PR for patches

## 🚨 Incident Response

### Security Incident Classification
| Level | Criteria | Response Time | Escalation |
|-------|----------|---------------|------------|
| **SEV-1** | Active breach, data exfiltration | 15 min | CTO, Legal, PR |
| **SEV-2** | Vulnerability exploited, unauthorized access | 1 hour | Security Lead, Eng Lead |
| **SEV-3** | Suspicious activity, failed exploit | 4 hours | On-call Engineer |
| **SEV-4** | Policy violation, misconfiguration | 24 hours | Team |

### Response Playbook
1. **Detect** → Alert fires (Sentry/Grafana/PagerDuty)
2. **Triage** → Classify severity, assign owner
3. **Contain** → Block IP, revoke keys, disable feature
4. **Eradicate** → Patch vuln, rotate secrets, clean DB
5. **Recover** → Deploy fix, verify, monitor
6. **Postmortem** → Blameless, action items, docs update

### Key Contacts
| Role | Primary | Backup |
|------|---------|--------|
| Security Lead | | |
| Platform Owner | | |
| Database Admin | | |
| Legal Counsel | | |
| PR/Communications | | |

## 📋 Compliance

### Data Protection
- **GDPR**: Email consent (double opt-in), right to deletion, data portability
- **Minimal Collection**: Only email + preferences, no PII from sources
- **Retention**: Subscriber data deleted 30 days after unsubscribe

### Content Safety
- **Source Attribution**: All claims linked to original sources
- **Disclaimer**: "Automated agent, verify at source links" on every page
- **Copyright**: Fair use for summaries, no full-text reproduction
- **DMCA**: Takedown process documented

## 🔧 Security Tooling

```bash
# Install security tools
brew install trufflehog semgrep trivy

# Pre-commit (Husky)
npx husky add .husky/pre-commit "trufflehog --only-verified ."

# CI Integration
# .github/workflows/security.yml includes:
# - TruffleHog
# - CodeQL
# - Semgrep
# - Trivy
# - npm audit
# - License check
```

## 📚 Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/)
- [NIST Cybersecurity Framework](https://www.nist.gov/cyberframework)
- [Vercel Security](https://vercel.com/docs/security)
- [Cloudflare Security](https://www.cloudflare.com/security/)

---

*Last Updated: 2024-12-15*
*Classification: Internal - Security Documentation*
*Review: Quarterly or after security incident*