# AI News Daily - API Reference

> **REST API & Webhooks for AI News Daily Platform**

## 📋 Overview

| Property | Value |
|----------|-------|
| Base URL | `https://api.yourdomain.com` (or `/api` on same domain) |
| Protocol | HTTPS only |
| Format | JSON (request/response) |
| Auth | API Key (Bearer) or Session Cookie |
| Rate Limit | 100 req/min (public), 1000 req/min (authenticated) |

## 🔐 Authentication

### API Key (Server-to-Server)
```http
Authorization: Bearer and_abc123...
X-API-Key: and_abc123...
```

### Scopes
| Scope | Description |
|-------|-------------|
| `read` | Read articles, categories, subscribers |
| `collect` | Trigger collection jobs |
| `process` | Trigger processing jobs |
| `publish` | Trigger publishing jobs |
| `distribute` | Trigger distribution jobs |
| `admin` | Full access (subscriber management, config) |

## 📚 Endpoints

### Articles

#### List Articles
```http
GET /api/articles
```

**Query Parameters**
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `category` | string | - | Filter by category (TODAY, YOUTUBE, FEATURES, MARKETS, OTHER, BREAKING, INSIGHTS) |
| `status` | string | PUBLISHED | Filter by status (DRAFT, PENDING_REVIEW, PUBLISHED, ARCHIVED, FAILED) |
| `date` | string | today | Filter by date (YYYY-MM-DD) |
| `locale` | string | ko | Response language (ko, en) |
| `page` | integer | 1 | Page number |
| `limit` | integer | 20 | Items per page (max 100) |

**Response**
```json
{
  "data": [
    {
      "id": "clx123...",
      "slug": "2026-12-15/1",
      "date": "2026-12-15",
      "sequence": 1,
      "titleKo": "오픈AI, 맥 화면 실시간으로 보며 말로 조작하는 '스카이다이브' 출시",
      "titleEn": "OpenAI Launches Skydive...",
      "summaryKo": "<p>오픈AI가...</p>",
      "summaryEn": "<p>OpenAI unveiled...</p>",
      "category": "TODAY",
      "tags": ["OpenAI", "Skydive", "Mac"],
      "sourceType": "X",
      "primarySourceUrl": "https://x.com/OpenAI/status/...",
      "engagementLikes": 44304,
      "engagementRetweets": 2855,
      "engagementViews": 2800000,
      "engagementComments": 1200,
      "sentimentScore": 0.72,
      "ogImageUrl": "https://pbs.twimg.com/media/...",
      "publishedAt": "2026-12-14T22:47:12Z",
      "sources": [...],
      "reactions": [...],
      "relatedArticles": [...]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

#### Get Article by Slug
```http
GET /api/articles/{date}/{sequence}
```

**Path Parameters**
| Param | Type | Description |
|-------|------|-------------|
| `date` | string | Date in YYYY-MM-DD format |
| `sequence` | integer | Article sequence within date |

**Response**: Same as list item (full article with sources, reactions, related)

#### Get Article by ID
```http
GET /api/articles/{id}
```

#### Get Categories
```http
GET /api/categories
```

**Response**
```json
{
  "data": [
    {
      "key": "TODAY",
      "label": { "ko": "오늘 소식", "en": "Today's Stories" },
      "description": { "ko": "...", "en": "..." },
      "maxItems": 8,
      "sourcePlatforms": ["X", "THREADS"],
      "updateFrequency": "daily",
      "sortBy": "engagement"
    }
  ]
}
```

### Subscriptions

#### Subscribe
```http
POST /api/subscribe
Content-Type: application/json
```

**Request Body**
```json
{
  "email": "user@example.com",
  "locale": "ko",
  "frequency": "DAILY",
  "categories": ["TODAY", "MARKETS"]
}
```

**Response**
```json
{
  "success": true,
  "message": "구독 신청이 완료되었습니다. 확인 이메일을 발송했습니다.",
  "subscriberId": "clx123..."
}
```

#### Confirm Subscription
```http
GET /api/subscribe/confirm?token=abc123&email=user@example.com
```

#### Unsubscribe
```http
POST /api/subscribe/unsubscribe
Content-Type: application/json
```

**Request Body**
```json
{
  "email": "user@example.com",
  "token": "unsubscribe_token_from_email"
}
```

#### Update Preferences
```http
PATCH /api/subscribers/{id}
Authorization: Bearer <api_key>
Content-Type: application/json
```

**Request Body**
```json
{
  "locale": "en",
  "frequency": "WEEKLY",
  "categories": ["FEATURES", "INSIGHTS"],
  "status": "CONFIRMED"
}
```

### Publishing

#### Trigger Daily Edition
```http
POST /api/publish/daily
Authorization: Bearer <api_key>
Content-Type: application/json
```

**Request Body**
```json
{
  "date": "2026-12-15"
}
```

#### Trigger Breaking News
```http
POST /api/publish/breaking
Authorization: Bearer <api_key>
Content-Type: application/json
```

**Request Body**
```json
{
  "articleId": "clx123...",
  "force": false
}
```

#### Trigger Weekly Insights
```http
POST /api/publish/weekly
Authorization: Bearer <api_key>
Content-Type: application/json
```

**Request Body**
```json
{
  "weekStart": "2026-12-09"
}
```

### Collection

#### Trigger Collection
```http
POST /api/collect
Authorization: Bearer <api_key>
Content-Type: application/json
```

**Request Body**
```json
{
  "source": "x",
  "date": "2026-12-15"
}
```

**Sources**: `x`, `youtube`, `rss`, `all`

### Processing

#### Trigger Processing
```http
POST /api/process
Authorization: Bearer <api_key>
Content-Type: application/json
```

**Request Body**
```json
{
  "date": "2026-12-15"
}
```

### Distribution

#### Trigger Email Distribution
```http
POST /api/distribute/email
Authorization: Bearer <api_key>
Content-Type: application/json
```

**Request Body**
```json
{
  "type": "daily",
  "date": "2026-12-15"
}
```

**Types**: `daily`, `weekly`, `breaking`, `monthly`

#### Trigger Slack Distribution
```http
POST /api/distribute/slack
Authorization: Bearer <api_key>
Content-Type: application/json
```

**Request Body**
```json
{
  "channel": "daily",
  "date": "2026-12-15"
}
```

**Channels**: `daily`, `breaking`, `markets`

### Admin

#### Get System Config
```http
GET /api/admin/config
Authorization: Bearer <api_key:admin>
```

#### Update System Config
```http
PATCH /api/admin/config
Authorization: Bearer <api_key:admin>
Content-Type: application/json
```

#### Get Job Runs
```http
GET /api/admin/jobs
Authorization: Bearer <api_key:admin>
```

**Query Parameters**: `jobName`, `status`, `from`, `to`, `page`, `limit`

#### Get Subscribers
```http
GET /api/admin/subscribers
Authorization: Bearer <api_key:admin>
```

**Query Parameters**: `status`, `frequency`, `locale`, `page`, `limit`

#### Get Metrics
```http
GET /api/admin/metrics
Authorization: Bearer <api_key:admin>
```

**Query Parameters**: `metric`, `from`, `to`, `interval`

## 🪝 Webhooks

### Incoming Webhooks

#### X/Twitter Account Activity
```http
POST /api/webhook/x
X-Signature: sha256=...
Content-Type: application/json
```

#### YouTube PubSubHubbub
```http
POST /api/webhook/youtube
Content-Type: application/json
```

**Verification (GET)**
```http
GET /api/webhook/youtube?hub.mode=subscribe&hub.challenge=abc123&hub.verify_token=xyz
```

#### RSS Feed Updates
```http
POST /api/webhook/rss
Content-Type: application/json
```

### Outgoing Webhooks (Configured per Subscriber)

#### Article Published
```http
POST {subscriber_webhook_url}
Content-Type: application/json
X-Signature: sha256=...
```

**Payload**
```json
{
  "event": "article.published",
  "timestamp": "2026-12-15T07:00:00Z",
  "data": {
    "id": "clx123...",
    "slug": "2026-12-15/1",
    "titleKo": "...",
    "titleEn": "...",
    "category": "TODAY",
    "url": "https://yourdomain.com/ko/d/2026-12-15/1"
  }
}
```

#### Breaking News
```json
{
  "event": "breaking.news",
  "timestamp": "2026-12-15T14:30:00Z",
  "data": { ... }
}
```

#### Daily Edition Published
```json
{
  "event": "edition.published",
  "timestamp": "2026-12-15T07:00:00Z",
  "data": {
    "date": "2026-12-15",
    "articleCount": 8,
    "url": "https://yourdomain.com/ko"
  }
}
```

## 📊 Error Responses

### Standard Error Format
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": {
      "fieldErrors": {
        "email": ["유효한 이메일 주소를 입력해주세요."]
      }
    }
  }
}
```

### Error Codes
| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Request validation failed |
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `RATE_LIMITED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Server error |
| `SERVICE_UNAVAILABLE` | 503 | Dependency unavailable |

### Rate Limit Headers
```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1702632000
Retry-After: 60
```

## 🔄 Pagination

### Request
```http
GET /api/articles?page=2&limit=50
```

### Response
```json
{
  "data": [...],
  "pagination": {
    "page": 2,
    "limit": 50,
    "total": 1250,
    "totalPages": 25,
    "hasNext": true,
    "hasPrev": true
  }
}
```

## 🌐 Locale Support

All endpoints accept `locale` parameter:
- `ko` (Korean) - Default
- `en` (English)

Response fields:
- `titleKo`, `summaryKo` - Always present
- `titleEn`, `summaryEn` - Present if translated

## 📝 OpenAPI/Swagger

Full OpenAPI 3.0 spec available at:
```
https://yourdomain.com/api/docs
https://yourdomain.com/api/openapi.json
```

---

*API Version: 1.0*
*Last Updated: 2024-12-15*
*Contact: api@yourdomain.com*