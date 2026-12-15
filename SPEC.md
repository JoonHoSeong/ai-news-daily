# AI News Daily - Technical Specification & Implementation Plan

> **Security-First | Usability/Design-Second | Working Software as Baseline**
>
> Version: 1.0 | Status: Draft | Classification: Internal

---

## 1. 프로젝트 개요

### 1.1 목적
자동화 에이전트가 X/Twitter, YouTube, RSS 등에서 AI 관련 뉴스를 수집 → 클러스터링 → LLM 요약 → 다중 채널 발행하는 **완전 자동화 뉴스 파이프라인** 구축

### 1.2 핵심 원칙 (Priority Order)

| 우선순위 | 원칙 | 설명 |
|----------|------|------|
| **1순위** | **보안** | 시크릿 제로 커밋, 최소 권한, 입력 검증, 감사 로그, 암호화 |
| **2순위** | **사용성/디자인** | 접근성(WCAG 2.1 AA), 반응형, 다크모드, 다국어, 성능 |
| **기본** | **작동 보장** | 테스트 커버리지 ≥80%, CI/CD 자동화, 옵저버빌리티 |

### 1.3 벤치마크 대상
- **ailetter.ai.kr** (AI 뉴스 데일리) — 카테고리 탭, 실시간 속보, 이메일/슬랙/디코/크롬탭 배포, RSS, 자동화 에이전트 발행 명시

---

## 2. 아키텍처 설계

### 2.1 전체 시스템 구성도

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                         AI NEWS DAILY SYSTEM                                 │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │ SOURCES  │───▶│  COLLECTOR   │───▶│  PROCESSOR   │───▶│  PUBLISHER   │  │
│  │          │    │  (Workers)   │    │  (Pipeline)  │    │  (Editions)  │  │
│  └──────────┘    └──────┬───────┘    └──────┬───────┘    └──────┬───────┘  │
│                         │                   │                   │          │
│                         ▼                   ▼                   ▼          │
│                  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│                  │   QUEUES     │    │   STORAGE    │    │  DISTRIBUTOR │  │
│                  │  (BullMQ)    │    │  (PostgreSQL │    │  (Channels)  │  │
│                  │              │    │   + Redis)   │    │              │  │
│                  └──────────────┘    └──────────────┘    └──────┬───────┘  │
│                                                                    │          │
│                         ┌────────────────────────────────────────┼────────┐  │
│                         ▼                                        ▼        ▼  │
│                  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│                  │   EMAIL      │    │   SLACK      │    │  DISCORD     │  │
│                  │  (Resend)    │    │   (Bot)      │    │  (Bot)       │  │
│                  └──────────────┘    └──────────────┘    └──────────────┘  │
│                         ▲                                        ▲          │
│                         └────────────────────┬─────────────────┘          │
│                                              ▼                            │
│                                    ┌──────────────────┐                  │
│                                    │  CHROME EXT    │                  │
│                                    │  (New Tab)     │                  │
│                                    └──────────────────┘                  │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         FRONTEND (Next.js 14)                        │  │
│  │  Home │ Category Tabs │ Article Detail │ Breaking │ Insights │ RSS  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 모노레포 구조 (pnpm workspace)

```
ai-news-daily/
├── apps/
│   ├── web/                 # Next.js 14 (App Router) - 공개 프론트엔드
│   └── admin/               # Next.js 14 - 관리자 대시보드 (인증 필요)
├── packages/
│   ├── shared/              # 공통 타입, 유틸, 설정, Zod 스키마
│   ├── collector/           # 수집 워커 (X, YouTube, RSS, Webhook)
│   ├── processor/           # 처리 파이프라인 (중복제거, 클러스터링, LLM)
│   ├── publisher/           # 발행 엔진 (일일판, 속보, RSS, 사이트맵)
│   └── distributor/         # 배포 채널 (이메일, 슬랙, 디코, 크롬탭)
├── prisma/
│   └── schema.prisma        # 데이터베이스 스키마
├── docs/
│   ├── ARCHITECTURE.md      # 아키텍처 문서
│   ├── API.md               # API 명세
│   ├── DEPLOYMENT.md        # 배포 가이드
│   ├── SECURITY.md          # 보안 가이드
│   └── RUNBOOK.md           # 운영 런북
├── scripts/
│   ├── dev-setup.sh         # 개발 환경 초기화
│   ├── db-migrate.sh        # 마이그레이션 실행
│   └── seed.ts              # 시드 데이터
├── tests/
│   ├── unit/                # 단위 테스트 (Vitest)
│   ├── integration/         # 통합 테스트
│   └── e2e/                 # E2E 테스트 (Playwright)
├── .github/workflows/       # CI/CD 파이프라인
├── docker-compose.yml       # 로컬 개발 스택
├── turbo.json               # Turborepo 설정
├── pnpm-workspace.yaml      # pnpm 워크스페이스
└── package.json             # 루트 패키지
```

---

## 3. 데이터 모델 (Prisma Schema)

### 3.1 핵심 엔티티

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============================================================================
// ENUMS
// ============================================================================
enum Category {
  TODAY       // 오늘 소식
  YOUTUBE     // 유튜브에서 화제
  FEATURES    // 특집
  MARKETS     // 경제와 AI
  OTHER       // 그 밖의 AI 뉴스
  BREAKING    // 실시간 업데이트
  INSIGHTS    // AI 인사이트
}

enum SourcePlatform {
  X
  THREADS
  YOUTUBE
  WEB
  RSS
  WEBHOOK
}

enum ArticleStatus {
  DRAFT
  PENDING_REVIEW
  PUBLISHED
  ARCHIVED
  FAILED
}

enum SubscriptionFrequency {
  DAILY
  WEEKLY
  BREAKING
  MONTHLY
}

enum SubscriptionStatus {
  PENDING
  CONFIRMED
  UNSUBSCRIBED
  BOUNCED
}

enum JobStatus {
  PENDING
  RUNNING
  COMPLETED
  FAILED
  RETRYING
}

// ============================================================================
// CORE MODELS
// ============================================================================

model Article {
  id                String            @id @default(cuid())
  slug              String            @unique // "2026-12-15/1"
  date              DateTime          @db.Date
  sequence          Int
  titleKo           String            @db.Text
  titleEn           String?           @db.Text
  summaryKo         String            @db.Text
  summaryEn         String?           @db.Text
  contentKo         String?           @db.Text
  contentEn         String?           @db.Text
  category          Category
  tags              String[]          @default([])
  sourceType        SourcePlatform
  primarySourceUrl  String
  primarySourcePlatform SourcePlatform?
  primarySourceAuthor String?
  primarySourceAuthorUrl String?
  engagementLikes   Int               @default(0)
  engagementRetweets Int              @default(0)
  engagementViews   Int               @default(0)
  engagementComments Int              @default(0)
  sentimentScore    Decimal?          @db.Decimal(3, 2) // -1.00 to 1.00
  seoTitleKo        String?
  seoDescriptionKo  String?
  ogImageUrl        String?
  status            ArticleStatus     @default(DRAFT)
  publishedAt       DateTime?
  generatedBy       String?           // "agent-v1.2.0"
  promptVersion     String?           // "summarize-v3"
  factCheckRequired Boolean           @default(true)
  humanReviewed     Boolean           @default(false)
  reviewedBy        String?
  reviewedAt        DateTime?
  createdAt         DateTime          @default(now())
  updatedAt         DateTime          @updatedAt

  sources           ArticleSource[]
  reactions         ArticleReaction[]
  relatedArticles   RelatedArticle[]
  sameDayArticles   SameDayArticle[]  @relation("SameDayArticles")

  @@unique([date, sequence])
  @@index([date(sort: Desc), category])
  @@index([category, publishedAt(sort: Desc)])
  @@index([status, publishedAt(sort: Desc)])
  @@index([slug])
}

model ArticleSource {
  id                   String         @id @default(cuid())
  articleId            String
  article              Article        @relation(fields: [articleId], references: [id], onDelete: Cascade)
  url                  String
  platform             SourcePlatform
  author               String?
  authorUrl            String?
  title                String?
  publishedAt          DateTime?
  engagementLikes      Int            @default(0)
  engagementRetweets   Int            @default(0)
  engagementReplies    Int            @default(0)
  engagementViews      Int            @default(0)
  language             String         @default("ko")
  sortOrder            Int            @default(0)
  rawData              Json?          // 원본 API 응답 저장 (디버깅용)
  createdAt            DateTime       @default(now())

  @@index([articleId])
  @@index([platform])
}

model ArticleReaction {
  id            String      @id @default(cuid())
  articleId     String
  article       Article     @relation(fields: [articleId], references: [id], onDelete: Cascade)
  author        String
  authorHandle  String?
  authorUrl     String?
  text          String      @db.Text
  likes         Int         @default(0)
  publishedAt   DateTime?
  sourceUrl     String?
  sortOrder     Int         @default(0)
  createdAt     DateTime    @default(now())

  @@index([articleId])
}

model RelatedArticle {
  id          String   @id @default(cuid())
  articleId   String
  article     Article  @relation(fields: [articleId], references: [id], onDelete: Cascade)
  title       String
  url         String
  source      String?  // "OpenAI", "YouTube", "GitHub"
  type        String?  // "official", "demo", "docs", "analysis"
  sortOrder   Int      @default(0)
  createdAt   DateTime @default(now())

  @@index([articleId])
}

model SameDayArticle {
  id            String   @id @default(cuid())
  articleId     String
  article       Article  @relation("SameDayArticles", fields: [articleId], references: [id], onDelete: Cascade)
  targetSlug    String   // 같은 날 다른 기사의 slug
  sortOrder     Int      @default(0)
  createdAt     DateTime @default(now())

  @@index([articleId])
  @@unique([articleId, targetSlug])
}

// ============================================================================
// SUBSCRIPTION & DISTRIBUTION
// ============================================================================

model Subscriber {
  id              String                @id @default(cuid())
  email           String                @unique
  locale          String                @default("ko")
  frequency       SubscriptionFrequency @default(DAILY)
  categories      Category[]            @default([])
  status          SubscriptionStatus    @default(PENDING)
  confirmedAt     DateTime?
  unsubscribedAt  DateTime?
  bounceCount     Int                   @default(0)
  lastSentAt      DateTime?
  metadata        Json                  @default("{}")
  createdAt       DateTime              @default(now())
  updatedAt       DateTime              @updatedAt

  @@index([status, frequency])
  @@index([email])
}

model EmailLog {
  id            String      @id @default(cuid())
  subscriberId  String?
  subscriber    Subscriber? @relation(fields: [subscriberId], references: [id], onDelete: SetNull)
  email         String
  type          String      // "daily", "weekly", "breaking", "monthly"
  subject       String
  status        String      // "sent", "delivered", "opened", "clicked", "bounced", "complained"
  messageId     String?
  error         String?
  sentAt        DateTime    @default(now())
  deliveredAt   DateTime?
  openedAt      DateTime?
  clickedAt     DateTime?

  @@index([subscriberId])
  @@index([sentAt(sort: Desc)])
  @@index([status])
}

// ============================================================================
// JOBS & MONITORING
// ============================================================================

model JobRun {
  id          String      @id @default(cuid())
  jobName     String
  status      JobStatus   @default(PENDING)
  startedAt   DateTime?
  completedAt DateTime?
  durationMs  Int?
  input       Json?
  output      Json?
  error       String?
  retryCount  Int         @default(0)
  metadata    Json        @default("{}")
  createdAt   DateTime    @default(now())

  @@index([jobName, status])
  @@index([createdAt(sort: Desc)])
}

model CollectionLog {
  id              String      @id @default(cuid())
  sourcePlatform  SourcePlatform
  sourceId        String?     // API endpoint, channel ID 등
  itemsFound      Int         @default(0)
  itemsNew        Int         @default(0)
  itemsDuplicate  Int         @default(0)
  itemsError      Int         @default(0)
  latencyMs       Int?
  error           String?
  rawResponse     Json?       // 샘플만 저장 (크기 제한)
  createdAt       DateTime    @default(now())

  @@index([sourcePlatform, createdAt(sort: Desc)])
}

model ProcessingLog {
  id              String      @id @default(cuid())
  stage           String      // "dedupe", "cluster", "summarize", "categorize", "enrich"
  inputCount      Int
  outputCount     Int
  durationMs      Int
  llmTokensUsed   Int?
  llmCostUsd      Decimal?    @db.Decimal(10, 6)
  error           String?
  metadata        Json        @default("{}")
  createdAt       DateTime    @default(now())

  @@index([stage, createdAt(sort: Desc)])
}

model DistributionLog {
  id              String      @id @default(cuid())
  channel         String      // "email", "slack", "discord", "chrome", "rss"
  targetId        String?     // subscriberId, channelId 등
  articleId       String?
  status          String      // "sent", "delivered", "failed", "rate_limited"
  error           String?
  metadata        Json        @default("{}")
  createdAt       DateTime    @default(now())

  @@index([channel, status])
  @@index([articleId])
  @@index([createdAt(sort: Desc)])
}

// ============================================================================
// CONFIG & SETTINGS
// ============================================================================

model SystemConfig {
  key         String   @id
  value       Json
  description String?
  updatedAt   DateTime @updatedAt
  updatedBy   String?
}

// ============================================================================
// AUDIT & SECURITY
// ============================================================================

model AuditLog {
  id          String   @id @default(cuid())
  actor       String   // userId, "system", "agent"
  action      String   // "create", "update", "delete", "publish", "unpublish"
  resource    String   // "Article", "Subscriber", "Config"
  resourceId  String?
  before      Json?
  after       Json?
  ipAddress   String?
  userAgent   String?
  createdAt   DateTime @default(now())

  @@index([actor, createdAt(sort: Desc)])
  @@index([resource, resourceId])
  @@index([action])
}

model ApiKey {
  id          String   @id @default(cuid())
  name        String
  keyHash     String   // bcrypt 해시만 저장
  prefix      String   // "and_" 등 식별용 프리픽스
  scopes      String[] // 권한 범위
  rateLimit   Int      @default(1000) // 요청/분
  expiresAt   DateTime?
  lastUsedAt  DateTime?
  createdAt   DateTime @default(now())
  revokedAt   DateTime?

  @@index([prefix])
}
```

---

## 4. 패키지별 상세 설계

### 4.1 `packages/shared` - 공통 기반

```typescript
// packages/shared/src/types/index.ts
export interface ArticleInput {
  titleKo: string;
  titleEn?: string;
  summaryKo: string;
  summaryEn?: string;
  category: Category;
  tags: string[];
  primarySourceUrl: string;
  primarySourcePlatform: SourcePlatform;
  primarySourceAuthor?: string;
  primarySourceAuthorUrl?: string;
  engagement: EngagementMetrics;
  sources: SourceInput[];
  reactions?: ReactionInput[];
  relatedArticles?: RelatedArticleInput[];
}

export interface SourceInput {
  url: string;
  platform: SourcePlatform;
  author?: string;
  authorUrl?: string;
  title?: string;
  publishedAt?: Date;
  engagement: EngagementMetrics;
  language?: string;
  rawData?: unknown;
}

export interface EngagementMetrics {
  likes: number;
  retweets: number;
  views?: number;
  comments: number;
}

export interface ReactionInput {
  author: string;
  authorHandle?: string;
  authorUrl?: string;
  text: string;
  likes: number;
  publishedAt?: Date;
  sourceUrl?: string;
}

export interface RelatedArticleInput {
  title: string;
  url: string;
  source?: string;
  type?: 'official' | 'demo' | 'docs' | 'analysis';
}

export type Category =
  | 'TODAY'
  | 'YOUTUBE'
  | 'FEATURES'
  | 'MARKETS'
  | 'OTHER'
  | 'BREAKING'
  | 'INSIGHTS';

export type SourcePlatform = 'X' | 'THREADS' | 'YOUTUBE' | 'WEB' | 'RSS' | 'WEBHOOK';

export interface CategoryConfig {
  label: { ko: string; en: string };
  description: { ko: string; en: string };
  maxItems: number;
  sourcePlatforms: SourcePlatform[];
  updateFrequency: 'realtime' | 'hourly' | 'daily' | 'weekly';
  sortBy: 'engagement' | 'velocity' | 'recency' | 'editorial' | 'chronological';
  disclaimer?: boolean;
  pagination?: boolean;
}

export const CATEGORY_CONFIGS: Record<Category, CategoryConfig> = {
  TODAY: {
    label: { ko: '오늘 소식', en: "Today's Stories" },
    description: { ko: '지난 하루 X에서 읽을 만한 소식', en: 'Stories worth reading from X in the past day' },
    maxItems: 8,
    sourcePlatforms: ['X', 'THREADS'],
    updateFrequency: 'daily',
    sortBy: 'engagement',
  },
  YOUTUBE: {
    label: { ko: '유튜브에서 화제', en: 'Trending on YouTube' },
    description: { ko: '조회 수와 댓글이 빠르게 붙은 AI 영상', en: 'AI videos gaining rapid views and comments' },
    maxItems: 5,
    sourcePlatforms: ['YOUTUBE'],
    updateFrequency: 'daily',
    sortBy: 'velocity',
  },
  FEATURES: {
    label: { ko: '특집', en: 'Features' },
    description: { ko: '심층 분석과 특집 기사', en: 'Deep-dive analysis and feature articles' },
    maxItems: 3,
    sourcePlatforms: ['X', 'WEB', 'YOUTUBE'],
    updateFrequency: 'weekly',
    sortBy: 'editorial',
  },
  MARKETS: {
    label: { ko: '경제와 AI', en: 'AI & Markets' },
    description: { ko: '투자 권유가 아닙니다. 투자 판단과 책임은 본인에게 있습니다.', en: 'Not investment advice.' },
    maxItems: 5,
    sourcePlatforms: ['X', 'WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
    disclaimer: true,
  },
  OTHER: {
    label: { ko: '그 밖의 AI 뉴스', en: 'Other AI News' },
    description: { ko: 'X·Threads·유튜브 밖의 뉴스에서 최근 24시간 안에 나온 기사', en: 'Articles from outside X/Threads/YouTube in the past 24h' },
    maxItems: 10,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'recency',
  },
  BREAKING: {
    label: { ko: '실시간 업데이트', en: 'Live Updates' },
    description: { ko: '판과 판 사이에 들어온 AI 소식을 들어온 순서대로 쌓아 둡니다.', en: 'AI news arriving between editions, stacked in arrival order' },
    maxItems: 100,
    sourcePlatforms: ['X', 'THREADS', 'WEBHOOK'],
    updateFrequency: 'realtime',
    sortBy: 'chronological',
    pagination: true,
  },
  INSIGHTS: {
    label: { ko: 'AI 인사이트', en: 'AI Insights' },
    description: { ko: '새로 실린 인사이트 글을 놓치지 않게', en: "Don't miss newly published insight articles" },
    maxItems: 10,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'weekly',
    sortBy: 'editorial',
  },
};
```

```typescript
// packages/shared/src/utils/security.ts
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

/** 상수시간 문자열 비교 (타이밍 어택 방지) */
export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** API 키 해시 생성 (bcrypt 대신 SHA-256 + 솔트) */
export function hashApiKey(key: string, salt?: string): { hash: string; salt: string; prefix: string } {
  const usedSalt = salt || randomBytes(16).toString('hex');
  const prefix = key.slice(0, 8);
  const hash = createHash('sha256').update(key + usedSalt).digest('hex');
  return { hash, salt: usedSalt, prefix };
}

/** API 키 검증 */
export function verifyApiKey(key: string, storedHash: string, storedSalt: string): boolean {
  const { hash } = hashApiKey(key, storedSalt);
  return constantTimeEqual(hash, storedHash);
}

/** 안전한 랜덤 토큰 생성 */
export function generateSecureToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** 입력 검증 - XSS 방지 */
export function sanitizeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/** SQL 인젝션 방지 - 식별자 검증 */
export function validateIdentifier(input: string, maxLength = 64): boolean {
  return /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/.test(input) && input.length <= maxLength;
}
```

```typescript
// packages/shared/src/config/index.ts
import { z } from 'zod';

export const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url(),

  // Redis
  REDIS_URL: z.string().url(),

  // LLM
  OPENAI_API_KEY: z.string().min(1),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default('claude-3-5-haiku-20241022'),

  // X/Twitter API
  X_API_KEY: z.string().optional(),
  X_API_SECRET: z.string().optional(),
  X_ACCESS_TOKEN: z.string().optional(),
  X_ACCESS_SECRET: z.string().optional(),
  X_BEARER_TOKEN: z.string().optional(),

  // YouTube API
  YOUTUBE_API_KEY: z.string().optional(),

  // Email (Resend)
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().email().default('noreply@ailetter.ai.kr'),

  // Slack
  SLACK_BOT_TOKEN: z.string().optional(),
  SLACK_SIGNING_SECRET: z.string().optional(),
  SLACK_CHANNEL_DAILY: z.string().optional(),
  SLACK_CHANNEL_BREAKING: z.string().optional(),

  // Discord
  DISCORD_BOT_TOKEN: z.string().optional(),
  DISCORD_CHANNEL_DAILY: z.string().optional(),
  DISCORD_CHANNEL_BREAKING: z.string().optional(),

  // Chrome Extension
  CHROME_EXTENSION_ID: z.string().optional(),

  // App
  APP_URL: z.string().url().default('https://ailetter.ai.kr'),
  APP_NAME: z.string().default('AI News Daily'),
  DEFAULT_LOCALE: z.enum(['ko', 'en']).default('ko'),
  TIMEZONE: z.string().default('Asia/Seoul'),

  // Security
  JWT_SECRET: z.string().min(32),
  ENCRYPTION_KEY: z.string().length(32), // 32 bytes for AES-256
  API_KEY_PREFIX: z.string().default('and_'),

  // Monitoring
  SENTRY_DSN: z.string().url().optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // Feature Flags
  ENABLE_BREAKING: z.coerce.boolean().default(true),
  ENABLE_INSIGHTS: z.coerce.boolean().default(false),
  ENABLE_CHROME_EXT: z.coerce.boolean().default(false),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment configuration');
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
```

---

### 4.2 `packages/collector` - 수집 워커

```typescript
// packages/collector/src/collectors/x.collector.ts
import { XApiClient } from '../clients/x.api';
import { CollectionLogRepository } from '../repositories/collection.log';
import { RawItemRepository } from '../repositories/raw.item';
import { getEnv } from '@ai-news/shared/config';
import { SourcePlatform, EngagementMetrics } from '@ai-news/shared/types';
import { v4 as uuidv4 } from 'uuid';

interface XTweet {
  id: string;
  text: string;
  author_id: string;
  created_at: string;
  public_metrics: {
    like_count: number;
    retweet_count: number;
    reply_count: number;
    quote_count: number;
    impression_count?: number;
  };
  entities?: {
    urls?: Array<{ url: string; expanded_url: string }>;
    hashtags?: Array<{ tag: string }>;
  };
  referenced_tweets?: Array<{ type: string; id: string }>;
  lang?: string;
}

export class XCollector {
  private client: XApiClient;
  private logRepo: CollectionLogRepository;
  private rawRepo: RawItemRepository;
  private readonly MIN_LIKES = 100;
  private readonly MIN_RETWEETS = 10;
  private readonly MAX_AGE_HOURS = 48;

  constructor() {
    const env = getEnv();
    this.client = new XApiClient({
      bearerToken: env.X_BEARER_TOKEN!,
      apiKey: env.X_API_KEY!,
      apiSecret: env.X_API_SECRET!,
      accessToken: env.X_ACCESS_TOKEN!,
      accessSecret: env.X_ACCESS_SECRET!,
    });
    this.logRepo = new CollectionLogRepository();
    this.rawRepo = new RawItemRepository();
  }

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    let itemsFound = 0;
    let itemsNew = 0;
    let itemsDuplicate = 0;
    let itemsError = 0;

    try {
      // 1. 검색 쿼리 실행 (여러 쿼리 병렬)
      const queries = this.buildQueries();
      const allTweets: XTweet[] = [];

      for (const query of queries) {
        const tweets = await this.client.searchRecentTweets(query, {
          maxResults: 100,
          tweetFields: ['created_at', 'public_metrics', 'entities', 'referenced_tweets', 'lang', 'author_id'],
          expansions: ['author_id'],
        });
        allTweets.push(...tweets);
        itemsFound += tweets.length;
      }

      // 2. 필터링 및 중복 제거
      const filtered = this.filterTweets(allTweets);

      // 3. 원본 저장 (Raw Item)
      for (const tweet of filtered) {
        try {
          const saved = await this.rawRepo.upsert({
            sourcePlatform: SourcePlatform.X,
            sourceId: tweet.id,
            url: `https://x.com/${tweet.author_id}/status/${tweet.id}`,
            authorId: tweet.author_id,
            content: tweet.text,
            publishedAt: new Date(tweet.created_at),
            engagement: {
              likes: tweet.public_metrics.like_count,
              retweets: tweet.public_metrics.retweet_count,
              views: tweet.public_metrics.impression_count,
              comments: tweet.public_metrics.reply_count,
            },
            language: tweet.lang || 'ko',
            rawData: tweet,
          });

          if (saved.isNew) itemsNew++;
          else itemsDuplicate++;
        } catch (e) {
          itemsError++;
          console.error(`Failed to save tweet ${tweet.id}:`, e);
        }
      }

      const latencyMs = Date.now() - startTime;
      await this.logRepo.create({
        sourcePlatform: SourcePlatform.X,
        itemsFound,
        itemsNew,
        itemsDuplicate,
        itemsError,
        latencyMs,
      });

      return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
    } catch (error) {
      await this.logRepo.create({
        sourcePlatform: SourcePlatform.X,
        itemsFound,
        itemsNew,
        itemsDuplicate,
        itemsError,
        latencyMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  private buildQueries(): string[] {
    // 한국어 + 영어 AI 키워드 조합
    const aiKeywords = [
      'AI OR "artificial intelligence" OR LLM OR GPT OR Claude OR Gemini',
      '"large language model" OR "generative AI"',
      'OpenAI OR Anthropic OR "Google DeepMind" OR xAI OR Meta AI',
    ];

    const accountFilters = 'from:OpenAI OR from:AnthropicAI OR from:GoogleDeepMind OR from:xai OR from:MetaAI';

    const langFilter = 'lang:ko OR lang:en';

    return [
      `(${aiKeywords[0]}) ${accountFilters} ${langFilter} -is:reply`,
      `(${aiKeywords[1]}) ${langFilter} -is:reply min_faves:100 min_retweets:10`,
      `(${aiKeywords[2]}) ${langFilter} -is:reply`,
    ];
  }

  private filterTweets(tweets: XTweet[]): XTweet[] {
    const cutoff = new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000);
    const seen = new Set<string>();

    return tweets
      .filter(t => new Date(t.created_at) > cutoff)
      .filter(t => t.public_metrics.like_count >= this.MIN_LIKES)
      .filter(t => t.public_metrics.retweet_count >= this.MIN_RETWEETS)
      .filter(t => !t.referenced_tweets?.some(r => r.type === 'retweeted')) // 리트윗 제외
      .filter(t => {
        const key = `${t.author_id}:${t.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => b.public_metrics.like_count - a.public_metrics.like_count);
  }
}

interface CollectionResult {
  itemsFound: number;
  itemsNew: number;
  itemsDuplicate: number;
  itemsError: number;
  latencyMs: number;
}
```

```typescript
// packages/collector/src/collectors/youtube.collector.ts
import { YouTubeApiClient } from '../clients/youtube.api';
import { CollectionLogRepository } from '../repositories/collection.log';
import { RawItemRepository } from '../repositories/raw.item';
import { getEnv } from '@ai-news/shared/config';
import { SourcePlatform } from '@ai-news/shared/types';

const TARGET_CHANNELS = [
  'UC_x5XG1OV2P6uZZ5FSM9Ttw', // OpenAI
  'UC2D6eRvCeMtcF5OGHf1-trw', // Anthropic
  'UC0ZTPkdxlAKf-V33tqXwi3Q', // Google DeepMind
  'UCbfYPyITQ-7l4upoX8nvctg', // xAI
  'UC_Lvp8HeN5O9YltRgR7ZL5g', // Meta AI
];

export class YouTubeCollector {
  private client: YouTubeApiClient;
  private logRepo: CollectionLogRepository;
  private rawRepo: RawItemRepository;
  private readonly MIN_VIEWS = 10_000;
  private readonly MAX_AGE_HOURS = 72;

  constructor() {
    const env = getEnv();
    this.client = new YouTubeApiClient(env.YOUTUBE_API_KEY!);
    this.logRepo = new CollectionLogRepository();
    this.rawRepo = new RawItemRepository();
  }

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    let itemsFound = 0, itemsNew = 0, itemsDuplicate = 0, itemsError = 0;

    try {
      for (const channelId of TARGET_CHANNELS) {
        const videos = await this.client.getChannelVideos(channelId, {
          maxResults: 20,
          publishedAfter: new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000),
        });

        itemsFound += videos.length;

        for (const video of videos) {
          if (video.statistics.viewCount < this.MIN_VIEWS) continue;

          try {
            const saved = await this.rawRepo.upsert({
              sourcePlatform: SourcePlatform.YOUTUBE,
              sourceId: video.id,
              url: `https://youtube.com/watch?v=${video.id}`,
              authorId: video.snippet.channelId,
              authorName: video.snippet.channelTitle,
              title: video.snippet.title,
              content: video.snippet.description,
              publishedAt: new Date(video.snippet.publishedAt),
              engagement: {
                likes: video.statistics.likeCount || 0,
                retweets: 0,
                views: video.statistics.viewCount || 0,
                comments: video.statistics.commentCount || 0,
              },
              language: video.snippet.defaultLanguage || 'en',
              rawData: video,
            });

            if (saved.isNew) itemsNew++;
            else itemsDuplicate++;
          } catch (e) {
            itemsError++;
            console.error(`Failed to save video ${video.id}:`, e);
          }
        }
      }

      const latencyMs = Date.now() - startTime;
      await this.logRepo.create({ sourcePlatform: SourcePlatform.YOUTUBE, itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs });
      return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
    } catch (error) {
      await this.logRepo.create({ sourcePlatform: SourcePlatform.YOUTUBE, itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs: Date.now() - startTime, error: String(error) });
      throw error;
    }
  }
}
```

```typescript
// packages/collector/src/collectors/rss.collector.ts
import { RSSParser } from '../clients/rss.parser';
import { CollectionLogRepository } from '../repositories/collection.log';
import { RawItemRepository } from '../repositories/raw.item';
import { getEnv } from '@ai-news/shared/config';
import { SourcePlatform } from '@ai-news/shared/types';

const RSS_FEEDS = [
  { url: 'https://openai.com/blog/rss.xml', source: 'OpenAI' },
  { url: 'https://anthropic.com/news/rss', source: 'Anthropic' },
  { url: 'https://deepmind.google/discover/blog/rss', source: 'DeepMind' },
  { url: 'https://blog.google/technology/ai/rss', source: 'Google AI' },
  { url: 'https://x.ai/blog/rss', source: 'xAI' },
  { url: 'https://ai.meta.com/blog/rss/', source: 'Meta AI' },
];

export class RSSCollector {
  private parser: RSSParser;
  private logRepo: CollectionLogRepository;
  private rawRepo: RawItemRepository;
  private readonly MAX_AGE_HOURS = 168; // 1주일

  constructor() {
    this.parser = new RSSParser();
    this.logRepo = new CollectionLogRepository();
    this.rawRepo = new RawItemRepository();
  }

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    let itemsFound = 0, itemsNew = 0, itemsDuplicate = 0, itemsError = 0;

    try {
      for (const feed of RSS_FEEDS) {
        const items = await this.parser.parse(feed.url);
        itemsFound += items.length;

        for (const item of items) {
          const pubDate = new Date(item.pubDate || item.isoDate || Date.now());
          if (pubDate < new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000)) continue;

          try {
            const saved = await this.rawRepo.upsert({
              sourcePlatform: SourcePlatform.RSS,
              sourceId: item.guid || item.link,
              url: item.link,
              authorName: feed.source,
              title: item.title,
              content: item.contentSnippet || item.content,
              publishedAt: pubDate,
              engagement: { likes: 0, retweets: 0, views: 0, comments: 0 },
              language: 'en',
              rawData: item,
            });

            if (saved.isNew) itemsNew++;
            else itemsDuplicate++;
          } catch (e) {
            itemsError++;
          }
        }
      }

      const latencyMs = Date.now() - startTime;
      await this.logRepo.create({ sourcePlatform: SourcePlatform.RSS, itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs });
      return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
    } catch (error) {
      await this.logRepo.create({ sourcePlatform: SourcePlatform.RSS, itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs: Date.now() - startTime, error: String(error) });
      throw error;
    }
  }
}
```

---

### 4.3 `packages/processor` - 처리 파이프라인

```typescript
// packages/processor/src/pipeline/processor.pipeline.ts
import { RawItemRepository } from '../repositories/raw.item';
import { ArticleRepository } from '../repositories/article';
import { DeduplicationService } from './deduplication';
import { ClusteringService } from './clustering';
import { SummarizationService } from './summarization';
import { CategorizationService } from './categorization';
import { EnrichmentService } from './enrichment';
import { ReactionCollectionService } from './reactions';
import { RelatedContentService } from './related';
import { ProcessingLogRepository } from '../repositories/processing.log';
import { SourcePlatform, Category, ArticleInput } from '@ai-news/shared/types';
import { v4 as uuidv4 } from 'uuid';

export class ProcessingPipeline {
  private rawRepo: RawItemRepository;
  private articleRepo: ArticleRepository;
  private logRepo: ProcessingLogRepository;
  private dedupe: DeduplicationService;
  private cluster: ClusteringService;
  private summarize: SummarizationService;
  private categorize: CategorizationService;
  private enrich: EnrichmentService;
  private reactions: ReactionCollectionService;
  private related: RelatedContentService;

  constructor() {
    this.rawRepo = new RawItemRepository();
    this.articleRepo = new ArticleRepository();
    this.logRepo = new ProcessingLogRepository();
    this.dedupe = new DeduplicationService();
    this.cluster = new ClusteringService();
    this.summarize = new SummarizationService();
    this.categorize = new CategorizationService();
    this.enrich = new EnrichmentService();
    this.reactions = new ReactionCollectionService();
    this.related = new RelatedContentService();
  }

  async run(date?: Date): Promise<ProcessingResult> {
    const targetDate = date || new Date();
    const startTime = Date.now();

    try {
      // 1. 미처리 원본 아이템 조회
      const rawItems = await this.rawRepo.findUnprocessed(targetDate);
      console.log(`[Processor] Found ${rawItems.length} unprocessed items`);

      // 2. 중복 제거
      const stage1Start = Date.now();
      const uniqueItems = await this.dedupe.removeDuplicates(rawItems);
      await this.logRepo.create({
        stage: 'dedupe',
        inputCount: rawItems.length,
        outputCount: uniqueItems.length,
        durationMs: Date.now() - stage1Start,
      });
      console.log(`[Processor] After dedupe: ${uniqueItems.length} items`);

      // 3. 클러스터링 (관련 글 그룹화)
      const stage2Start = Date.now();
      const clusters = await this.cluster.groupRelated(uniqueItems);
      await this.logRepo.create({
        stage: 'cluster',
        inputCount: uniqueItems.length,
        outputCount: clusters.length,
        durationMs: Date.now() - stage2Start,
      });
      console.log(`[Processor] Created ${clusters.length} clusters`);

      // 4. 각 클러스터 → 기사 생성
      const articles: ArticleInput[] = [];
      for (const cluster of clusters) {
        const article = await this.processCluster(cluster, targetDate);
        if (article) articles.push(article);
      }

      // 5. 반응 수집 (X 기반 기사에 대해)
      const stage5Start = Date.now();
      await this.reactions.attachReactions(articles);
      await this.logRepo.create({
        stage: 'reactions',
        inputCount: articles.length,
        outputCount: articles.length,
        durationMs: Date.now() - stage5Start,
      });

      // 6. 관련 콘텐츠 링크
      const stage6Start = Date.now();
      await this.related.linkRelatedContent(articles);
      await this.logRepo.create({
        stage: 'related',
        inputCount: articles.length,
        outputCount: articles.length,
        durationMs: Date.now() - stage6Start,
      });

      // 7. DB 저장
      const saved = await this.articleRepo.createMany(articles);
      await this.rawRepo.markProcessed(rawItems.map(r => r.id));

      return {
        success: true,
        inputCount: rawItems.length,
        clustersCount: clusters.length,
        articlesCount: saved.length,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      console.error('[Processor] Pipeline failed:', error);
      return {
        success: false,
        inputCount: 0,
        clustersCount: 0,
        articlesCount: 0,
        durationMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async processCluster(cluster: Cluster, date: Date): Promise<ArticleInput | null> {
    const primary = cluster.items[0];
    const sources = cluster.items.map(item => ({
      url: item.url,
      platform: item.sourcePlatform,
      author: item.authorName || item.authorId,
      authorUrl: item.authorUrl,
      title: item.title,
      publishedAt: item.publishedAt,
      engagement: item.engagement,
      language: item.language,
      rawData: item.rawData,
    }));

    // LLM 요약
    const summary = await this.summarize.summarizeCluster(cluster);
    if (!summary) return null;

    // 카테고리 결정
    const category = await this.categorize.determineCategory(cluster, summary);

    // 팩트 추출 및 보강
    const enriched = await this.enrich.enrichArticle(summary, sources);

    // 슬러그 생성 (날짜 + 시퀀스)
    const sequence = await this.articleRepo.getNextSequence(date);
    const slug = `${date.toISOString().split('T')[0]}/${sequence}`;

    return {
      titleKo: enriched.titleKo,
      titleEn: enriched.titleEn,
      summaryKo: enriched.summaryKo,
      summaryEn: enriched.summaryEn,
      category,
      tags: enriched.tags,
      primarySourceUrl: primary.url,
      primarySourcePlatform: primary.sourcePlatform,
      primarySourceAuthor: primary.authorName,
      primarySourceAuthorUrl: primary.authorUrl,
      engagement: this.aggregateEngagement(sources),
      sources,
      reactions: [], // 나중에 채워짐
      relatedArticles: [], // 나중에 채워짐
    };
  }

  private aggregateEngagement(sources: ArticleInput['sources']): EngagementMetrics {
    return sources.reduce(
      (acc, s) => ({
        likes: acc.likes + s.engagement.likes,
        retweets: acc.retweets + s.engagement.retweets,
        views: (acc.views || 0) + (s.engagement.views || 0),
        comments: acc.comments + s.engagement.comments,
      }),
      { likes: 0, retweets: 0, views: 0, comments: 0 }
    );
  }
}

interface Cluster {
  items: RawItem[];
  topic: string;
  keywords: string[];
}

interface RawItem {
  id: string;
  sourcePlatform: SourcePlatform;
  sourceId: string;
  url: string;
  authorId?: string;
  authorName?: string;
  authorUrl?: string;
  title?: string;
  content: string;
  publishedAt: Date;
  engagement: EngagementMetrics;
  language: string;
  rawData?: unknown;
}

interface ProcessingResult {
  success: boolean;
  inputCount: number;
  clustersCount: number;
  articlesCount: number;
  durationMs: number;
  error?: string;
}
```

```typescript
// packages/processor/src/pipeline/summarization.ts
import { OpenAI } from 'openai';
import { getEnv } from '@ai-news/shared/config';
import { Cluster, RawItem } from './processor.pipeline';
import { sanitizeHtml } from '@ai-news/shared/utils/security';

interface SummaryResult {
  titleKo: string;
  titleEn?: string;
  summaryKo: string;
  summaryEn?: string;
  tags: string[];
  keyFacts: Array<{ fact: string; sourceIndex: number }>;
}

export class SummarizationService {
  private client: OpenAI;
  private model: string;
  private readonly MAX_TOKENS = 2000;
  private readonly TEMPERATURE = 0.3;

  constructor() {
    const env = getEnv();
    this.client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
    this.model = env.OPENAI_MODEL;
  }

  async summarizeCluster(cluster: Cluster): Promise<SummaryResult | null> {
    const sourcesText = cluster.items
      .map((item, i) => `[${i}] ${item.title || ''}\n${item.content}\n---`)
      .join('\n');

    const systemPrompt = this.buildSystemPrompt();
    const userPrompt = this.buildUserPrompt(sourcesText, cluster.topic, cluster.keywords);

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: this.TEMPERATURE,
        max_tokens: this.MAX_TOKENS,
        response_format: { type: 'json_object' },
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) return null;

      const parsed = JSON.parse(content);
      return this.validateAndSanitize(parsed);
    } catch (error) {
      console.error('[Summarization] Failed:', error);
      return null;
    }
  }

  private buildSystemPrompt(): string {
    return `당신은 한국어 AI 뉴스 큐레이터입니다. 수집된 소스 자료를 바탕으로 한국 독자를 위한 간결하고 정확한 뉴스 요약을 작성하세요.

규칙:
1. 제목: 핵심 내용을 한 줄로, 클릭베이트 없이, 60자 이내
2. 요약: 3-5문장, 사실 위주, 수치/날짜/이름/회사명 반드시 명시
3. 출처: 모든 주장에 원문 링크 인덱스([0], [1] 등) 병기
4. 카테고리: TODAY/YOUTUBE/FEATURES/MARKETS/OTHER/BREAKING/INSIGHTS 중 하나
5. 태그: 핵심 키워드 3-5개 (영문/한글 혼용 가능)
5. 편향 금지: 특정 기업/인물 찬양/비방 금지, 중립적 어조
6. 출력: JSON만 반환, 마크다운 금지

출력 형식:
{
  "titleKo": "한국어 제목",
  "titleEn": "English Title (optional)",
  "summaryKo": "한국어 요약 (HTML 허용: <p>, <strong>, <a>)",
  "summaryEn": "English summary (optional)",
  "category": "TODAY",
  "tags": ["태그1", "태그2", "태그3"],
  "keyFacts": [
    {"fact": "핵심 사실", "sourceIndex": 0}
  ]
}`;
  }

  private buildUserPrompt(sourcesText: string, topic: string, keywords: string[]): string {
    return `다음 소스 자료들을 종합해 하나의 뉴스 기사로 요약하세요.

주제: ${topic}
키워드: ${keywords.join(', ')}

소스 자료:
${sourcesText}`;
  }

  private validateAndSanitize(parsed: unknown): SummaryResult | null {
    if (!parsed || typeof parsed !== 'object') return null;
    const p = parsed as Record<string, unknown>;

    if (!p.titleKo || typeof p.titleKo !== 'string') return null;
    if (!p.summaryKo || typeof p.summaryKo !== 'string') return null;
    if (!Array.isArray(p.tags)) return null;

    return {
      titleKo: sanitizeHtml(p.titleKo.slice(0, 100)),
      titleEn: p.titleEn ? sanitizeHtml(String(p.titleEn).slice(0, 100)) : undefined,
      summaryKo: this.sanitizeSummary(p.summaryKo),
      summaryEn: p.summaryEn ? this.sanitizeSummary(String(p.summaryEn)) : undefined,
      tags: p.tags.slice(0, 5).map(t => sanitizeHtml(String(t))),
      keyFacts: Array.isArray(p.keyFacts)
        ? p.keyFacts
            .filter(f => f && typeof f.fact === 'string' && typeof f.sourceIndex === 'number')
            .map(f => ({ fact: sanitizeHtml(f.fact), sourceIndex: f.sourceIndex }))
        : [],
    };
  }

  private sanitizeSummary(html: string): string {
    // 허용된 태그만 통과: p, strong, em, a, br
    return html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      .replace(/on\w+="[^"]*"/gi, '')
      .replace(/on\w+='[^']*'/gi, '')
      .replace(/javascript:/gi, '');
  }
}
```

---

### 4.4 `packages/publisher` - 발행 엔진

```typescript
// packages/publisher/src/publisher.ts
import { ArticleRepository } from '../repositories/article';
import { RssGenerator } from './rss.generator';
import { SitemapGenerator } from './sitemap.generator';
import { HomepageGenerator } from './homepage.generator';
import { BreakingPublisher } from './breaking.publisher';
import { Article, Category, ArticleStatus } from '@ai-news/shared/types';
import { getEnv } from '@ai-news/shared/config';

export class Publisher {
  private articleRepo: ArticleRepository;
  private rssGen: RssGenerator;
  private sitemapGen: SitemapGenerator;
  private homepageGen: HomepageGenerator;
  private breakingPub: BreakingPublisher;

  constructor() {
    this.articleRepo = new ArticleRepository();
    this.rssGen = new RssGenerator();
    this.sitemapGen = new SitemapGenerator();
    this.homepageGen = new HomepageGenerator();
    this.breakingPub = new BreakingPublisher();
  }

  /** 일일판 발행 (매일 07:00 KST) */
  async publishDailyEdition(date: Date): Promise<PublishResult> {
    const startTime = Date.now();

    try {
      // 1. 오늘 기사 조회 (카테고리별 정렬)
      const articles = await this.articleRepo.findByDate(date);
      const categorized = this.categorizeForEdition(articles);

      // 2. 상태 변경: DRAFT → PUBLISHED
      await this.articleRepo.updateStatus(articles.map(a => a.id), ArticleStatus.PUBLISHED, date);

      // 3. 홈페이지 정적 생성 (ISR용)
      await this.homepageGen.generate(date, categorized);

      // 4. RSS 피드 생성
      await this.rssGen.generate(date, articles);

      // 5. 사이트맵 업데이트
      await this.sitemapGen.update(date, articles);

      // 6. 캐시 무효화 (Vercel/Cloudflare)
      await this.purgeCache(date);

      return {
        success: true,
        publishedCount: articles.length,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        publishedCount: 0,
        durationMs: Date.now() - startTime,
        error: String(error),
      };
    }
  }

  /** 속보 발행 (실시간 트리거) */
  async publishBreaking(article: Article): Promise<PublishResult> {
    return this.breakingPub.publish(article);
  }

  /** 주간 인사이트 발행 */
  async publishWeeklyInsights(weekStart: Date): Promise<PublishResult> {
    // 구현 예정
    return { success: true, publishedCount: 0, durationMs: 0 };
  }

  private categorizeForEdition(articles: Article[]): Record<Category, Article[]> {
    const cats = Object.values(Category) as Category[];
    const result: Record<Category, Article[]> = {} as any;

    for (const cat of cats) {
      result[cat] = articles
        .filter(a => a.category === cat)
        .sort((a, b) => (b.engagementLikes + b.engagementRetweets) - (a.engagementLikes + a.engagementRetweets))
        .slice(0, this.getCategoryLimit(cat));
    }

    return result;
  }

  private getCategoryLimit(cat: Category): number {
    const limits: Record<Category, number> = {
      TODAY: 8,
      YOUTUBE: 5,
      FEATURES: 3,
      MARKETS: 5,
      OTHER: 10,
      BREAKING: 100,
      INSIGHTS: 10,
    };
    return limits[cat];
  }

  private async purgeCache(date: Date): Promise<void> {
    const env = getEnv();
    // Vercel: POST /api/purge with secret
    // Cloudflare: API call to purge by tags
    console.log(`[Publisher] Cache purge for ${date.toISOString().split('T')[0]}`);
  }
}

interface PublishResult {
  success: boolean;
  publishedCount: number;
  durationMs: number;
  error?: string;
}
```

```typescript
// packages/publisher/src/rss.generator.ts
import { Article, Category } from '@ai-news/shared/types';
import { getEnv } from '@ai-news/shared/config';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

export class RssGenerator {
  private baseUrl: string;

  constructor() {
    const env = getEnv();
    this.baseUrl = env.APP_URL;
  }

  async generate(date: Date, articles: Article[]): Promise<void> {
    const dateStr = date.toISOString().split('T')[0];
    const localeArticles = articles.filter(a => a.status === 'PUBLISHED');

    for (const locale of ['ko', 'en'] as const) {
      const filtered = localeArticles.filter(a => locale === 'ko' || a.titleEn);
      const rss = this.buildRss(locale, dateStr, filtered);
      const outputDir = join(process.cwd(), 'public', locale, 'feed.xml');
      await mkdir(join(process.cwd(), 'public', locale), { recursive: true });
      await writeFile(outputDir, rss, 'utf-8');
    }
  }

  private buildRss(locale: 'ko' | 'en', dateStr: string, articles: Article[]): string {
    const title = locale === 'ko' ? 'AI 뉴스 데일리 — 뉴스가 되기 전에, 타임라인에서 먼저' : 'AI News Daily — On the timeline, before it\'s news';
    const description = locale === 'ko'
      ? 'AI를 쓰는 사람이 알아야 할 소식을 X·Threads·유튜브에서 골라 소식 하나씩 전합니다. 매일 올라옵니다. 요약과 발행은 자동화 에이전트가 맡습니다.'
      : 'Daily AI news curated from X, Threads, and YouTube. Summarized and published by an automated agent.';

    const items = articles
      .map(a => this.buildItem(locale, a))
      .join('\n');

    const lastBuildDate = new Date().toUTCString();

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${this.escapeXml(title)}</title>
    <link>${this.baseUrl}/${locale}</link>
    <atom:link href="${this.baseUrl}/${locale}/feed.xml" rel="self" type="application/rss+xml"/>
    <description>${this.escapeXml(description)}</description>
    <language>${locale === 'ko' ? 'ko' : 'en'}</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    ${items}
  </channel>
</rss>`;
  }

  private buildItem(locale: 'ko' | 'en', article: Article): string {
    const title = locale === 'ko' ? article.titleKo : (article.titleEn || article.titleKo);
    const summary = locale === 'ko' ? article.summaryKo : (article.summaryEn || article.summaryKo);
    const link = `${this.baseUrl}/${locale}/d/${article.slug}`;
    const guid = `${article.slug.replace('/', '-')}-${title.slice(0, 50)}`;
    const pubDate = article.publishedAt?.toUTCString() || new Date().toUTCString();

    return `
    <item>
      <title>${this.escapeXml(title)}</title>
      <link>${link}</link>
      <guid isPermaLink="false">${this.escapeXml(guid)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description><![CDATA[${summary}]]></description>
    </item>`;
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
```

---

### 4.5 `packages/distributor` - 배포 채널

```typescript
// packages/distributor/src/channels/email.distributor.ts
import { Resend } from 'resend';
import { SubscriberRepository } from '../repositories/subscriber';
import { ArticleRepository } from '../repositories/article';
import { EmailLogRepository } from '../repositories/email.log';
import { getEnv } from '@ai-news/shared/config';
import { Article, Category } from '@ai-news/shared/types';
import { render } from '@react-email/render';
import DailyEmail from '../templates/daily.email';
import WeeklyEmail from '../templates/weekly.email';

export class EmailDistributor {
  private resend: Resend;
  private subscriberRepo: SubscriberRepository;
  private articleRepo: ArticleRepository;
  private emailLogRepo: EmailLogRepository;

  constructor() {
    const env = getEnv();
    this.resend = new Resend(env.RESEND_API_KEY);
    this.subscriberRepo = new SubscriberRepository();
    this.articleRepo = new ArticleRepository();
    this.emailLogRepo = new EmailLogRepository();
  }

  async sendDailyDigest(date: Date): Promise<DistributionResult> {
    const subscribers = await this.subscriberRepo.findActiveByFrequency('DAILY');
    const articles = await this.articleRepo.findByDate(date);
    const categorized = this.categorize(articles);

    let sent = 0, failed = 0;

    for (const subscriber of subscribers) {
      try {
        const html = await render(DailyEmail({
          subscriber,
          date,
          articles: categorized,
          locale: subscriber.locale,
          unsubscribeUrl: `${getEnv().APP_URL}/${subscriber.locale}/unsubscribe?email=${encodeURIComponent(subscriber.email)}`,
        }));

        const { data, error } = await this.resend.emails.send({
          from: getEnv().EMAIL_FROM,
          to: subscriber.email,
          subject: this.buildSubject(subscriber.locale, date),
          html,
          tags: [{ name: 'type', value: 'daily' }],
        });

        await this.emailLogRepo.create({
          subscriberId: subscriber.id,
          email: subscriber.email,
          type: 'daily',
          subject: this.buildSubject(subscriber.locale, date),
          status: error ? 'failed' : 'sent',
          messageId: data?.id,
          error: error?.message,
        });

        if (error) failed++; else sent++;
      } catch (e) {
        await this.emailLogRepo.create({
          subscriberId: subscriber.id,
          email: subscriber.email,
          type: 'daily',
          subject: this.buildSubject(subscriber.locale, date),
          status: 'failed',
          error: String(e),
        });
        failed++;
      }
    }

    return { sent, failed, total: subscribers.length };
  }

  async sendWeeklyInsights(weekStart: Date): Promise<DistributionResult> {
    const subscribers = await this.subscriberRepo.findActiveByFrequency('WEEKLY');
    // 구현 예정
    return { sent: 0, failed: 0, total: subscribers.length };
  }

  async sendBreakingAlert(article: Article): Promise<DistributionResult> {
    const subscribers = await this.subscriberRepo.findActiveByFrequency('BREAKING');
    // 구현 예정
    return { sent: 0, failed: 0, total: subscribers.length };
  }

  private buildSubject(locale: string, date: Date): string {
    const dateStr = date.toLocaleDateString(locale === 'ko' ? 'ko-KR' : 'en-US', {
      month: 'long', day: 'numeric', weekday: 'short',
    });
    return locale === 'ko'
      ? `[AI 뉴스 데일리] ${dateStr} - 오늘의 AI 소식 ${articles.TODAY?.length || 0}개`
      : `[AI News Daily] ${dateStr} - Today's AI Stories ${articles.TODAY?.length || 0}`;
  }

  private categorize(articles: Article[]): Record<Category, Article[]> {
    // Publisher와 동일 로직
    const result: Record<Category, Article[]> = {} as any;
    for (const cat of Object.values(Category)) {
      result[cat] = articles.filter(a => a.category === cat);
    }
    return result;
  }
}

interface DistributionResult {
  sent: number;
  failed: number;
  total: number;
}
```

```typescript
// packages/distributor/src/channels/slack.distributor.ts
import { WebClient } from '@slack/web-api';
import { Article, Category } from '@ai-news/shared/types';
import { getEnv } from '@ai-news/shared/config';
import { DistributionLogRepository } from '../repositories/distribution.log';

export class SlackDistributor {
  private client: WebClient;
  private logRepo: DistributionLogRepository;
  private dailyChannel: string;
  private breakingChannel: string;

  constructor() {
    const env = getEnv();
    this.client = new WebClient(env.SLACK_BOT_TOKEN);
    this.dailyChannel = env.SLACK_CHANNEL_DAILY!;
    this.breakingChannel = env.SLACK_CHANNEL_BREAKING!;
    this.logRepo = new DistributionLogRepository();
  }

  async sendDailyEdition(date: Date, articles: Article[]): Promise<void> {
    const categorized = this.categorize(articles);

    // 헤더 블록
    const blocks = [
      {
        type: 'header',
        text: { type: 'plain_text', text: '📰 AI 뉴스 데일리', emoji: true },
      },
      {
        type: 'context',
        elements: [{ type: 'mrkdwn', text: date.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' }) }],
      },
      { type: 'divider' },
    ];

    // 카테고리별 섹션
    for (const [cat, items] of Object.entries(categorized)) {
      if (items.length === 0) continue;

      const config = CATEGORY_CONFIGS[cat as Category];
      blocks.push({
        type: 'section',
        text: { type: 'mrkdwn', text: `*${config.label.ko}* (${items.length}건)` },
      });

      for (const article of items.slice(0, 3)) { // 슬랙엔 상위 3개만
        blocks.push(this.buildArticleBlock(article));
      }

      blocks.push({ type: 'divider' });
    }

    // 푸터
    blocks.push({
      type: 'section',
      text: { type: 'mrkdwn', text: `<${getEnv().APP_URL}/ko|전체 보기> · *이 페이지의 요약과 발행은 자동화 에이전트가 수행합니다.*` },
    });

    await this.postMessage(this.dailyChannel, blocks, 'daily');
  }

  async sendBreaking(article: Article): Promise<void> {
    const blocks = [
      { type: 'header', text: { type: 'plain_text', text: '🚨 속보', emoji: true } },
      this.buildArticleBlock(article, true),
      { type: 'context', elements: [{ type: 'mrkdwn', text: '*이 페이지의 요약과 발행은 자동화 에이전트가 수행합니다.*' }] },
    ];

    await this.postMessage(this.breakingChannel, blocks, 'breaking');
  }

  private buildArticleBlock(article: Article, isBreaking = false): any {
    const engagement = [];
    if (article.engagementLikes) engagement.push(`♥ ${this.formatNumber(article.engagementLikes)}`);
    if (article.engagementRetweets) engagement.push(`↗ ${this.formatNumber(article.engagementRetweets)}`);
    if (article.engagementViews) engagement.push(`👁 ${this.formatNumber(article.engagementViews)}`);

    const sourceText = article.primarySourceAuthor
      ? `@${article.primarySourceAuthor} · ${engagement.join(' · ')}`
      : engagement.join(' · ');

    return {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*<${getEnv().APP_URL}/ko/d/${article.slug}|${article.titleKo}>*\n${article.summaryKo.replace(/<[^>]+>/g, '').slice(0, 200)}...\n_${sourceText}_`,
      },
      accessory: article.ogImageUrl ? {
        type: 'image',
        image_url: article.ogImageUrl,
        alt_text: article.titleKo,
      } : undefined,
    };
  }

  private async postMessage(channel: string, blocks: any[], type: 'daily' | 'breaking'): Promise<void> {
    try {
      const result = await this.client.chat.postMessage({
        channel,
        blocks,
        text: 'AI 뉴스 데일리 새 소식', // 폴백 텍스트
        unfurl_links: false,
        unfurl_media: false,
      });

      await this.logRepo.create({
        channel: 'slack',
        targetId: channel,
        status: 'sent',
        metadata: { ts: result.ts, type },
      });
    } catch (error) {
      await this.logRepo.create({
        channel: 'slack',
        targetId: channel,
        status: 'failed',
        error: String(error),
        metadata: { type },
      });
      throw error;
    }
  }

  private formatNumber(n: number): string {
    if (n >= 10000) return (n / 10000).toFixed(1) + '만';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
    return String(n);
  }

  private categorize(articles: Article[]): Record<Category, Article[]> {
    const result: Record<Category, Article[]> = {} as any;
    for (const cat of Object.values(Category)) {
      result[cat] = articles.filter(a => a.category === cat);
    }
    return result;
  }
}
```

---

### 4.6 `apps/web` - Next.js 14 프론트엔드

```typescript
// apps/web/app/[locale]/layout.tsx
import { Inter } from 'next/font/google';
import './globals.css';
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ThemeProvider } from '@/components/ThemeProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: {
    default: 'AI 뉴스 데일리 — 뉴스가 되기 전에, 타임라인에서 먼저',
    template: '%s | AI 뉴스 데일리',
  },
  description: 'AI를 쓰는 사람이 알아야 할 소식을 X·Threads·유튜브에서 골라 소식 하나씩 전합니다. 매일 올라옵니다.',
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: 'AI 뉴스 데일리',
  },
  robots: { index: true, follow: true },
  other: { 'theme-color': '#5865F2' },
};

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: { locale: string } }) {
  const t = await getTranslations('layout');
  const locale = params.locale as 'ko' | 'en';

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title="AI 뉴스 데일리 RSS" href={`/${locale}/feed.xml`} />
        <link rel="sitemap" href="/sitemap.xml" />
      </head>
      <body className={`${inter.variable} font-sans antialiased bg-background text-foreground dark:bg-gray-950 dark:text-gray-50`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <div className="flex min-h-screen flex-col">
            <Header locale={locale} />
            <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-8">{children}</main>
            <Footer locale={locale} />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
```

```tsx
// apps/web/app/[locale]/page.tsx - 홈페이지 (카테고리 탭)
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CategoryTabs } from '@/components/CategoryTabs';
import { ArticleList } from '@/components/ArticleList';
import { EmailSubscribe } from '@/components/EmailSubscribe';
import { getArticlesByCategory } from '@/lib/articles';
import { Category } from '@ai-news/shared/types';

export async function generateMetadata({ params }: { params: { locale: string } }): Promise<Metadata> {
  const t = await getTranslations(params.locale, 'home');
  return { title: t('title'), description: t('description') };
}

export default async function HomePage({ params }: { params: { locale: string } }) {
  const locale = params.locale as 'ko' | 'en';
  const t = await getTranslations(locale, 'home');

  // 카테고리별 기사 병렬 조회 (SWR 캐싱 활용)
  const categories: Category[] = ['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER'];
  const articlesByCategory = await Promise.all(
    categories.map(cat => getArticlesByCategory(cat, locale, new Date()))
  );

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="text-center space-y-4" aria-labelledby="hero-title">
        <h1 id="hero-title" className="text-4xl md:text-5xl font-bold tracking-tight bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
          {t('hero.title')}
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
          {t('hero.subtitle')}
        </p>
        <EmailSubscribe locale={locale} />
      </section>

      {/* Category Tabs */}
      <CategoryTabs
        locale={locale}
        categories={categories}
        defaultCategory="TODAY"
      />

      {/* Article Lists - 탭 패널 */}
      <div className="space-y-8" role="tabpanel">
        {categories.map((cat, i) => (
          <section
            key={cat}
            id={`panel-${cat.toLowerCase()}`}
            role="tabpanel"
            aria-labelledby={`tab-${cat.toLowerCase()}`}
            hidden={i !== 0}
            className="space-y-6"
          >
            <ArticleList
              articles={articlesByCategory[i]}
              category={cat}
              locale={locale}
              variant={cat === 'YOUTUBE' ? 'youtube' : cat === 'MARKETS' ? 'market' : 'default'}
            />
          </section>
        ))}

        {/* Disclaimer */}
        <p className="text-sm text-muted-foreground text-center border-t pt-6">
          * {t('disclaimer')}
        </p>
      </div>
    </div>
  );
}
```

```tsx
// apps/web/components/CategoryTabs.tsx
'use client';

import { useState } from 'react';
import { Category, CATEGORY_CONFIGS } from '@ai-news/shared/types';
import { getTranslations } from 'next-intl/client';
import { cn } from '@/lib/utils';

interface CategoryTabsProps {
  locale: 'ko' | 'en';
  categories: Category[];
  defaultCategory: Category;
  onChange?: (cat: Category) => void;
}

export function CategoryTabs({ locale, categories, defaultCategory, onChange }: CategoryTabsProps) {
  const [activeCategory, setActiveCategory] = useState<Category>(defaultCategory);
  const t = getTranslations(locale, 'categories');

  return (
    <nav aria-label="뉴스 카테고리" className="relative">
      <div className="flex overflow-x-auto scrollbar-hide gap-1 pb-2" role="tablist">
        {categories.map(cat => {
          const config = CATEGORY_CONFIGS[cat];
          const label = t(cat.toLowerCase() as keyof typeof t);
          const isActive = activeCategory === cat;

          return (
            <button
              key={cat}
              role="tab"
              id={`tab-${cat.toLowerCase()}`}
              aria-selected={isActive}
              aria-controls={`panel-${cat.toLowerCase()}`}
              onClick={() => {
                setActiveCategory(cat);
                onChange?.(cat);
              }}
              className={cn(
                'flex-shrink-0 px-4 py-2 text-sm font-medium rounded-full transition-all duration-200',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-md'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
              )}
            >
              {label}
              {config.maxItems && (
                <span className="ml-2 px-1.5 py-0.5 text-xs bg-primary/20 text-primary rounded-full">
                  {config.maxItems}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Indicator */}
      <div className="absolute bottom-0 left-0 h-0.5 bg-primary transition-all duration-300" style={{ width: 'calc(100% / ' + categories.length + ')' }} />
    </nav>
  );
}
```

```tsx
// apps/web/components/ArticleCard.tsx
'use client';

import { ArticleSummary, Category } from '@ai-news/shared/types';
import { CATEGORY_CONFIGS } from '@ai-news/shared/types';
import { formatDistanceToNow } from 'date-fns';
import { ko, enUS } from 'date-fns/locale';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface ArticleCardProps {
  article: ArticleSummary;
  variant?: 'default' | 'featured' | 'compact' | 'youtube' | 'market';
  showCategory?: boolean;
  locale: 'ko' | 'en';
}

export function ArticleCard({ article, variant = 'default', showCategory = true, locale }: ArticleCardProps) {
  const config = article.category ? CATEGORY_CONFIGS[article.category] : null;
  const timeAgo = formatDistanceToNow(new Date(article.publishedAt), {
    addSuffix: true,
    locale: locale === 'ko' ? ko : enUS,
  });

  const engagementParts = [];
  if (article.engagementLikes) engagementParts.push(`♥ ${article.engagementLikes.toLocaleString()}`);
  if (article.engagementRetweets) engagementParts.push(`↗ ${article.engagementRetweets.toLocaleString()}`);
  if (article.engagementViews) engagementParts.push(`👁 ${article.engagementViews.toLocaleString()}`);

  const sourceText = article.primarySourceAuthor
    ? `@${article.primarySourceAuthor} · ${engagementParts.join(' · ')}`
    : engagementParts.join(' · ');

  if (variant === 'youtube') {
    return (
      <article className="group relative flex gap-4 p-4 bg-card rounded-xl border border-border transition-shadow hover:shadow-lg">
        <div className="relative w-64 h-36 flex-shrink-0 rounded-lg overflow-hidden bg-muted">
          {article.ogImageUrl && (
            <Image src={article.ogImageUrl} alt="" fill className="object-cover transition-transform group-hover:scale-105" sizes="256px" />
          )}
          <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-2 py-1 rounded">
            {article.engagementViews?.toLocaleString()} 조회
          </div>
        </div>
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            {showCategory && config && (
              <span className="inline-block px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded-full mb-2">
                {config.label[locale]}
              </span>
            )}
            <h3 className="font-semibold text-lg line-clamp-2 group-hover:text-primary transition-colors">
              <a href={`/${locale}/d/${article.slug}`}>{article.titleKo}</a>
            </h3>
            <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{article.summaryKo?.replace(/<[^>]+>/g, '')}</p>
          </div>
          <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
            <time dateTime={article.publishedAt}>{timeAgo}</time>
            {sourceText && <span>{sourceText}</span>}
          </div>
        </div>
      </article>
    );
  }

  if (variant === 'market') {
    return (
      <article className="group p-4 bg-card rounded-xl border border-border transition-shadow hover:shadow-lg">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            {showCategory && config && (
              <span className="inline-block px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 rounded-full mb-2">
                {config.label[locale]}
              </span>
            )}
            <h3 className="font-semibold line-clamp-2 group-hover:text-primary transition-colors">
              <a href={`/${locale}/d/${article.slug}`}>{article.titleKo}</a>
            </h3>
            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{article.summaryKo?.replace(/<[^>]+>/g, '')}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {article.tags.slice(0, 3).map(tag => (
                <span key={tag} className="px-2 py-0.5 bg-muted rounded">{tag}</span>
              ))}
            </div>
          </div>
          {article.ogImageUrl && (
            <Image src={article.ogImageUrl} alt="" width={120} height={90} className="rounded-lg object-cover flex-shrink-0" />
          )}
        </div>
        <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
          <time dateTime={article.publishedAt}>{timeAgo}</time>
          {sourceText && <span>{sourceText}</span>}
          {article.ticker && (
            <span className="font-mono text-primary">{article.ticker} {article.changePercent >= 0 ? '+' : ''}{article.changePercent}%</span>
          )}
        </div>
        {config?.disclaimer && (
          <p className="mt-3 text-xs text-muted-foreground/70">* {config.description[locale]}</p>
        )}
      </article>
    );
  }

  // Default variant
  return (
    <article className="group p-4 bg-card rounded-xl border border-border transition-shadow hover:shadow-lg">
      {showCategory && config && (
        <span className="inline-block px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded-full mb-3">
          {config.label[locale]}
        </span>
      )}
      <h3 className="font-semibold text-lg line-clamp-2 group-hover:text-primary transition-colors mb-2">
        <a href={`/${locale}/d/${article.slug}`}>{article.titleKo}</a>
      </h3>
      <p className="text-muted-foreground line-clamp-3 mb-3">{article.summaryKo?.replace(/<[^>]+>/g, '')}</p>

      {article.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {article.tags.slice(0, 4).map(tag => (
            <span key={tag} className="px-2 py-0.5 text-xs bg-muted rounded text-muted-foreground">
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <time dateTime={article.publishedAt}>{timeAgo}</time>
        {sourceText && <span>{sourceText}</span>}
      </div>

      {article.reactions && article.reactions.length > 0 && (
        <details className="mt-3 group/open:opacity-100 opacity-60 transition-opacity">
          <summary className="text-xs text-muted-foreground cursor-pointer flex items-center gap-1">
            <span>댓글 반응 {article.reactions.length}개</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </summary>
          <div className="mt-2 space-y-2 border-t pt-2">
            {article.reactions.slice(0, 3).map((r, i) => (
              <div key={i} className="text-sm text-muted-foreground/80 italic">
                "{r.text.slice(0, 100)}..." — @{r.authorHandle} ♥ {r.likes}
              </div>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}
```

---

## 5. 보안 설계 (Security-First)

### 5.1 시크릿 관리

```yaml
# .github/workflows/security.yml
name: Security Checks

on: [push, pull_request]

jobs:
  secrets-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run TruffleHog
        uses: trufflesecurity/trufflehog@main
        with:
          path: ./
          base: main
          head: HEAD

  dependency-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - run: pnpm install --frozen-lockfile
      - run: pnpm audit --prod --audit-level=high

  codeql:
    runs-on: ubuntu-latest
    permissions:
      security-events: write
    steps:
      - uses: actions/checkout@v4
      - uses: github/codeql-action/init@v2
        with:
          languages: typescript, javascript
      - uses: github/codeql-action/analyze@v2
```

### 5.2 입력 검증 & 새니타이제이션

```typescript
// packages/shared/src/utils/validation.ts
import { z } from 'zod';

/** 공통 검증 스키마 */
export const schemas = {
  email: z.string().email().max(254).toLowerCase(),
  slug: z.string().regex(/^\d{4}-\d{2}-\d{2}\/\d+$/),
  url: z.string().url({ protocols: ['https'] }).max(2048),
  locale: z.enum(['ko', 'en']),
  category: z.enum(['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER', 'BREAKING', 'INSIGHTS']),
  pagination: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
};

/** API 요청 검증 미들웨어 팩토리 */
export function createValidator<T extends z.ZodTypeAny>(schema: T) {
  return (data: unknown): z.infer<T> => {
    const result = schema.safeParse(data);
    if (!result.success) {
      throw new ValidationError(result.error.flatten().fieldErrors);
    }
    return result.data;
  };
}

export class ValidationError extends Error {
  public readonly fieldErrors: Record<string, string[]>;

  constructor(fieldErrors: Record<string, string[]>) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.fieldErrors = fieldErrors;
  }
}
```

### 5.3 레이트 리미팅 & API 키

```typescript
// packages/shared/src/middleware/rate-limit.ts
import { Redis } from 'ioredis';
import { getEnv } from '../config';

const redis = new Redis(getEnv().REDIS_URL, { maxRetriesPerRequest: 3 });

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetMs: number }> {
  const now = Date.now();
  const windowSec = Math.ceil(windowMs / 1000);
  const redisKey = `ratelimit:${key}`;

  const pipeline = redis.pipeline();
  pipeline.zremrangebyscore(redisKey, 0, now - windowMs);
  pipeline.zcard(redisKey);
  pipeline.zadd(redisKey, now, `${now}-${Math.random()}`);
  pipeline.expire(redisKey, windowSec);
  const results = await pipeline.exec();

  const currentCount = (results?.[1]?.[1] as number) || 0;
  const allowed = currentCount < limit;
  const remaining = Math.max(0, limit - currentCount);
  const resetMs = now + windowMs;

  return { allowed, remaining, resetMs };
}

/** API 키 기반 인증 */
export async function authenticateApiKey(apiKey: string): Promise<{ scopes: string[]; rateLimit: number } | null> {
  // DB에서 해시 조회 후 검증 (packages/shared/utils/security.ts의 verifyApiKey 사용)
  // 구현 생략
  return null;
}
```

### 5.4 감사 로그 & 암호화

```typescript
// packages/shared/src/services/audit.service.ts
import { PrismaClient } from '@prisma/client';
import { encrypt, decrypt } from './encryption';

const prisma = new PrismaClient({ log: ['error', 'warn'] });

export async function auditLog(params: {
  actor: string;
  action: string;
  resource: string;
  resourceId?: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string;
  userAgent?: string;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actor: params.actor,
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId,
      before: params.before ? encrypt(JSON.stringify(params.before)) : null,
      after: params.after ? encrypt(JSON.stringify(params.after)) : null,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    },
  });
}

/** AES-256-GCM 암호화 (민감 데이터 저장용) */
const ENCRYPTION_KEY = Buffer.from(getEnv().ENCRYPTION_KEY, 'hex');
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

export function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, ciphertext, tag]).toString('base64');
}

export function decrypt(ciphertextB64: string): string {
  const data = Buffer.from(ciphertextB64, 'base64');
  const iv = data.subarray(0, IV_LENGTH);
  const tag = data.subarray(data.length - TAG_LENGTH);
  const ciphertext = data.subarray(IV_LENGTH, data.length - TAG_LENGTH);
  const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}
```

---

## 6. 사용성/디자인 시스템 (Usability & Design)

### 6.1 디자인 토큰 (Tailwind CSS)

```javascript
// apps/web/tailwind.config.ts
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/shared/src/**/*.{js,ts}',
  ],
  theme: {
    extend: {
      colors: {
        // Primary: AI Blue
        primary: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81',
          950: '#1E1B4B',
          DEFAULT: '#4F46E5',
          foreground: '#FFFFFF',
        },
        // Semantic colors
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: 'hsl(var(--card))',
        'card-foreground': 'hsl(var(--card-foreground))',
        muted: 'hsl(var(--muted))',
        'muted-foreground': 'hsl(var(--muted-foreground))',
        border: 'hsl(var(--border))',
        ring: 'hsl(var(--ring))',
        destructive: 'hsl(var(--destructive))',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
        korean: ['Pretendard', 'Noto Sans KR', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['4.5rem', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        'display-lg': ['3.75rem', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        'display-md': ['3rem', { lineHeight: '1.2', letterSpacing: '-0.01em' }],
        'display-sm': ['2.25rem', { lineHeight: '1.3' }],
        'headline-lg': ['1.5rem', { lineHeight: '1.4' }],
        'headline-md': ['1.25rem', { lineHeight: '1.4' }],
        'headline-sm': ['1.125rem', { lineHeight: '1.4' }],
        'body-lg': ['1.125rem', { lineHeight: '1.6' }],
        'body-md': ['1rem', { lineHeight: '1.6' }],
        'body-sm': ['0.875rem', { lineHeight: '1.5' }],
        'caption': ['0.75rem', { lineHeight: '1.5' }],
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'pulse-soft': 'pulseSoft 2s infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        slideDown: { '0%': { opacity: '0', transform: 'translateY(-10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        pulseSoft: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.7' } },
      },
    },
  },
  plugins: [],
};

export default config;
```

### 6.2 접근성 (WCAG 2.1 AA)

```tsx
// apps/web/components/ThemeProvider.tsx
'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: 'light' | 'dark';
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children, defaultTheme = 'system', attribute = 'class' }: {
  children: ReactNode;
  defaultTheme?: Theme;
  attribute?: 'class' | 'data-theme';
}) {
  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('theme') as Theme | null;
    if (stored) setTheme(stored);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;
    let resolved: 'light' | 'dark' = 'light';

    if (theme === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } else {
      resolved = theme;
    }

    setResolvedTheme(resolved);
    root.classList.remove('light', 'dark');
    root.classList.add(resolved);
    localStorage.setItem('theme', theme);
  }, [theme, mounted]);

  // 시스템 테마 변경 감지
  useEffect(() => {
    if (theme !== 'system') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      const resolved = e.matches ? 'dark' : 'light';
      setResolvedTheme(resolved);
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(resolved);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  if (!mounted) return <>{children}</>;

  return (
    <ThemeContext.Provider value={{ theme, setTheme, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
```

```tsx
// apps/web/components/SkipLink.tsx - 키보드 네비게이션
'use client';

export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 bg-primary text-primary-foreground px-4 py-2 rounded-md shadow-lg transition-all"
    >
      본문으로 건너뛰기
    </a>
  );
}
```

### 6.3 반응형 & 성능

```tsx
// apps/web/components/ArticleList.tsx - 가상화 리스트 (대용량 대비)
'use client';

import { ArticleCard } from './ArticleCard';
import { ArticleSummary, Category } from '@ai-news/shared/types';
import { FixedSizeList as List } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';

interface ArticleListProps {
  articles: ArticleSummary[];
  category: Category;
  locale: 'ko' | 'en';
  variant?: 'default' | 'youtube' | 'market';
}

export function ArticleList({ articles, category, locale, variant = 'default' }: ArticleListProps) {
  if (articles.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>이 카테고리에 표시할 기사가 없습니다.</p>
      </div>
    );
  }

  // 50개 이하면 일반 렌더링, 이상이면 가상화
  if (articles.length <= 50) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {articles.map((article, i) => (
          <ArticleCard key={article.slug} article={article} variant={variant} locale={locale} showCategory={false} />
        ))}
      </div>
    );
  }

  const Row = ({ index, style }: { index: number; style: React.CSSProperties }) => (
    <div style={style}>
      <ArticleCard article={articles[index]} variant={variant} locale={locale} showCategory={false} />
    </div>
  );

  return (
    <AutoSizer>
      {({ height, width }) => (
        <List
          height={height}
          itemCount={articles.length}
          itemSize={variant === 'youtube' ? 200 : 380}
          width={width}
          itemData={articles}
        >
          {Row}
        </List>
      )}
    </AutoSizer>
  );
}
```

---

## 7. CI/CD 파이프라인

```yaml
# .github/workflows/ci.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]
  workflow_dispatch:

env:
  TURBO_TOKEN: ${{ secrets.TURBO_TOKEN }}
  TURBO_TEAM: ${{ secrets.TURBO_TEAM }}
  NODE_VERSION: '20.x'
  PNPM_VERSION: '9.x'

jobs:
  # 1. 타입 체크 & 린트
  lint-and-typecheck:
    name: Lint & TypeCheck
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: ${{ env.PNPM_VERSION }}
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - run: pnpm run lint
      - run: pnpm run typecheck

  # 2. 단위 테스트
  unit-tests:
    name: Unit Tests
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: ai_news_test
        ports: [5432:5432]
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7-alpine
        ports: [6379:6379]
        options: --health-cmd "redis-cli ping" --health-interval 10s --health-timeout 5s --health-retries 5
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: ${{ env.PNPM_VERSION }}
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - run: pnpm db:generate
      - run: pnpm db:migrate deploy
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/ai_news_test
      - run: pnpm test:unit --coverage
      - uses: codecov/codecov-action@v3
        with:
          token: ${{ secrets.CODECOV_TOKEN }}

  # 3. 통합 테스트
  integration-tests:
    name: Integration Tests
    runs-on: ubuntu-latest
    needs: lint-and-typecheck
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: ai_news_test
        ports: [5432:5432]
      redis:
        image: redis:7-alpine
        ports: [6379:6379]
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - run: pnpm db:generate
      - run: pnpm db:migrate deploy
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/ai_news_test
      - run: pnpm test:integration

  # 4. E2E 테스트 (Playwright)
  e2e-tests:
    name: E2E Tests
    runs-on: ubuntu-latest
    needs: lint-and-typecheck
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm test:e2e
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: apps/web/playwright-report

  # 5. 보안 스캔
  security-scan:
    name: Security Scan
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run Trivy
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'fs'
          scan-ref: '.'
          format: 'sarif'
          output: 'trivy.sarif'
      - name: Upload Trivy
        uses: github/codeql-action/upload-sarif@v2
        with:
          sarif_file: trivy.sarif

  # 6. 빌드 & 배포 (main 브랜치만)
  build-and-deploy:
    name: Build & Deploy
    runs-on: ubuntu-latest
    needs: [lint-and-typecheck, unit-tests, integration-tests, e2e-tests, security-scan]
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    permissions:
      contents: read
      deployments: write
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - run: pnpm db:generate
      - run: pnpm build
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'
      - name: Notify Slack
        if: always()
        uses: 8398a7/action-slack@v3
        with:
          status: ${{ job.status }}
          channel: '#deployments'
          text: 'AI News Daily 배포 완료'
        env:
          SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}
```

---

## 8. 인프라 & 배포

### 8.1 Docker Compose (로컬 개발)

```yaml
# docker-compose.yml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: ai-news-postgres
    environment:
      POSTGRES_USER: ai_news
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-ai_news_dev}
      POSTGRES_DB: ai_news
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ai_news -d ai_news"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: ai-news-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  meilisearch:
    image: getmeili/meilisearch:v1.11
    container_name: ai-news-meili
    environment:
      MEILI_MASTER_KEY: ${MEILI_MASTER_KEY:-dev_master_key}
      MEILI_NO_ANALYTICS: 'true'
    ports:
      - "7700:7700"
    volumes:
      - meili_data:/meili_data
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:7700/health"]
      interval: 10s
      timeout: 5s
      retries: 5

  mailpit:
    image: axllent/mailpit:v1.15
    container_name: ai-news-mailpit
    ports:
      - "1025:1025"  # SMTP
      - "8025:8025"  # Web UI
    environment:
      MP_SMTP_AUTH_ACCEPT_ANY: 'true'
      MP_SMTP_AUTH_ALLOW_INSECURE: 'true'

volumes:
  postgres_data:
  redis_data:
  meili_data:
```

### 8.2 환경 변수 템플릿

```bash
# .env.example
# =============================================================================
# AI News Daily - Environment Variables Template
# Copy to .env.local and fill in actual values
# NEVER commit actual secrets to git!
# =============================================================================

# -----------------------------------------------------------------------------
# Database (Required)
# -----------------------------------------------------------------------------
DATABASE_URL="postgresql://ai_news:ai_news_dev@localhost:5432/ai_news?schema=public"

# -----------------------------------------------------------------------------
# Redis (Required)
# -----------------------------------------------------------------------------
REDIS_URL="redis://localhost:6379"

# -----------------------------------------------------------------------------
# LLM Providers (At least one required)
# -----------------------------------------------------------------------------
OPENAI_API_KEY="sk-..."
OPENAI_MODEL="gpt-4o-mini"
ANTHROPIC_API_KEY="sk-ant-..."
ANTHROPIC_MODEL="claude-3-5-haiku-20241022"

# -----------------------------------------------------------------------------
# X/Twitter API (Required for collection)
# -----------------------------------------------------------------------------
X_API_KEY="..."
X_API_SECRET="..."
X_ACCESS_TOKEN="..."
X_ACCESS_SECRET="..."
X_BEARER_TOKEN="..."

# -----------------------------------------------------------------------------
# YouTube API (Required for YouTube collection)
# -----------------------------------------------------------------------------
YOUTUBE_API_KEY="..."

# -----------------------------------------------------------------------------
# Email (Resend) - Required for distribution
# -----------------------------------------------------------------------------
RESEND_API_KEY="re_..."
EMAIL_FROM="noreply@yourdomain.com"

# -----------------------------------------------------------------------------
# Slack Bot - Required for Slack distribution
# -----------------------------------------------------------------------------
SLACK_BOT_TOKEN="xoxb-..."
SLACK_SIGNING_SECRET="..."
SLACK_CHANNEL_DAILY="C1234567890"
SLACK_CHANNEL_BREAKING="C1234567891"

# -----------------------------------------------------------------------------
# Discord Bot - Required for Discord distribution
# -----------------------------------------------------------------------------
DISCORD_BOT_TOKEN="..."
DISCORD_CHANNEL_DAILY="123456789012345678"
DISCORD_CHANNEL_BREAKING="123456789012345679"

# -----------------------------------------------------------------------------
# App Configuration
# -----------------------------------------------------------------------------
APP_URL="http://localhost:3000"
APP_NAME="AI News Daily"
DEFAULT_LOCALE="ko"
TIMEZONE="Asia/Seoul"

# -----------------------------------------------------------------------------
# Security (Generate with: openssl rand -hex 32)
# -----------------------------------------------------------------------------
JWT_SECRET="your-32-byte-hex-secret-here"
ENCRYPTION_KEY="your-32-byte-hex-key-here"
API_KEY_PREFIX="and_"

# -----------------------------------------------------------------------------
# Monitoring (Optional)
# -----------------------------------------------------------------------------
SENTRY_DSN="https://...@sentry.io/..."
LOG_LEVEL="debug"

# -----------------------------------------------------------------------------
# Feature Flags
# -----------------------------------------------------------------------------
ENABLE_BREAKING="true"
ENABLE_INSIGHTS="false"
ENABLE_CHROME_EXT="false"

# -----------------------------------------------------------------------------
# Meilisearch (Optional - for search)
# -----------------------------------------------------------------------------
MEILI_MASTER_KEY="dev_master_key"
MEILI_HOST="http://localhost:7700"
```

---

## 9. 테스트 전략

```typescript
// tests/unit/processor/summarization.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SummarizationService } from '@ai-news/processor/pipeline/summarization';

vi.mock('openai', () => ({
  OpenAI: vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{
            message: {
              content: JSON.stringify({
                titleKo: '테스트 제목',
                summaryKo: '<p>테스트 요약입니다.</p>',
                category: 'TODAY',
                tags: ['테스트', 'AI'],
                keyFacts: [{ fact: '핵심 사실', sourceIndex: 0 }],
              }),
            },
          }],
        }),
      },
    },
  })),
});

describe('SummarizationService', () => {
  let service: SummarizationService;

  beforeEach(() => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    vi.stubEnv('OPENAI_MODEL', 'gpt-4o-mini');
    service = new SummarizationService();
  });

  it('should summarize cluster and return valid result', async () => {
    const cluster = {
      items: [{
        id: '1',
        sourcePlatform: 'X',
        sourceId: '123',
        url: 'https://x.com/test/status/123',
        authorName: 'TestUser',
        content: 'Test content about AI',
        publishedAt: new Date(),
        engagement: { likes: 100, retweets: 10, comments: 5 },
        language: 'ko',
      }],
      topic: 'AI News',
      keywords: ['AI', 'News'],
    };

    const result = await service.summarizeCluster(cluster);

    expect(result).not.toBeNull();
    expect(result?.titleKo).toBe('테스트 제목');
    expect(result?.category).toBe('TODAY');
    expect(result?.tags).toContain('테스트');
  });

  it('should sanitize HTML in summary', async () => {
    // XSS 시도 포함된 응답 모킹
    // 검증 로직 테스트
  });
});
```

```typescript
// tests/e2e/homepage.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Homepage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ko');
  });

  test('should load and display category tabs', async ({ page }) => {
    await expect(page.locator('nav[aria-label="뉴스 카테고리"]')).toBeVisible();
    await expect(page.locator('button[role="tab"]:has-text("오늘 소식")')).toBeVisible();
    await expect(page.locator('button[role="tab"]:has-text("유튜브에서 화제")')).toBeVisible();
  });

  test('should switch category and show articles', async ({ page }) => {
    await page.click('button[role="tab"]:has-text("유튜브에서 화제")');
    await expect(page.locator('#panel-youtube')).not.toBeHidden();
  });

  test('should have accessible heading structure', async ({ page }) => {
    const h1 = page.locator('h1');
    await expect(h1).toHaveCount(1);
  });

  test('should support dark mode toggle', async ({ page }) => {
    await page.click('button[aria-label="테마 전환"]');
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('should be responsive', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.locator('nav[aria-label="뉴스 카테고리"]')).toBeVisible();
  });
});
```

---

## 10. 모니터링 & 운영

### 10.1 주요 메트릭

```typescript
// packages/shared/src/monitoring/metrics.ts
export const METRICS = {
  // Collection
  'collector.items_found': { type: 'counter', labels: ['source'] },
  'collector.items_new': { type: 'counter', labels: ['source'] },
  'collector.latency_ms': { type: 'histogram', labels: ['source'], buckets: [100, 500, 1000, 5000, 10000] },
  'collector.errors': { type: 'counter', labels: ['source', 'error_type'] },

  // Processing
  'processor.stage_duration_ms': { type: 'histogram', labels: ['stage'], buckets: [100, 500, 1000, 5000, 10000, 30000, 60000] },
  'processor.llm_tokens': { type: 'counter', labels: ['model', 'type'] }, // input/output
  'processor.llm_cost_usd': { type: 'counter', labels: ['model'] },
  'processor.articles_created': { type: 'counter' },

  // Publishing
  'publisher.edition_published': { type: 'counter', labels: ['edition_type'] },
  'publisher.cache_purge_duration_ms': { type: 'histogram' },

  // Distribution
  'distributor.emails_sent': { type: 'counter', labels: ['type', 'status'] },
  'distributor.slack_messages': { type: 'counter', labels: ['channel', 'status'] },
  'distributor.discord_messages': { type: 'counter', labels: ['channel', 'status'] },

  // Frontend
  'web.page_views': { type: 'counter', labels: ['page', 'locale'] },
  'web.article_views': { type: 'counter', labels: ['article_id', 'locale'] },
  'web.subscriptions': { type: 'counter', labels: ['frequency', 'locale'] },
  'web.errors': { type: 'counter', labels: ['page', 'error_type'] },
};
```

### 10.2 알림 규칙 (Prometheus AlertManager)

```yaml
# monitoring/alerts.yml
groups:
  - name: ai-news-alerts
    rules:
      # Collection
      - alert: CollectorStalled
        expr: rate(collector_items_found_total[1h]) < 10
        for: 30m
        labels:
          severity: warning
        annotations:
          summary: "Collector stalled for {{ $labels.source }}"
          description: "No new items collected in 30 minutes"

      - alert: CollectorHighErrorRate
        expr: rate(collector_errors_total[5m]) > 0.1
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High error rate in {{ $labels.source }} collector"

      # Processing
      - alert: LLMHighFailureRate
        expr: rate(processor_stage_errors_total{stage="summarize"}[10m]) > 0.2
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "LLM summarization failure rate > 20%"

      - alert: DailyEditionNotPublished
        expr: time() - publisher_last_edition_timestamp > 36000  # 10시간
        labels:
          severity: critical
        annotations:
          summary: "Daily edition not published by 08:00 KST"

      # Distribution
      - alert: EmailHighBounceRate
        expr: rate(distributor_emails_sent_total{status="bounced"}[1h]) / rate(distributor_emails_sent_total[1h]) > 0.05
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Email bounce rate > 5%"

      # System
      - alert: HighQueueDepth
        expr: queue_depth > 1000
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Job queue depth > 1000 for 10 minutes"

      - alert: DatabaseConnectionsHigh
        expr: pg_stat_activity_count / pg_settings_max_connections > 0.8
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Database connection pool > 80% utilized"
```

### 10.3 런북 (Runbook)

```markdown
# docs/RUNBOOK.md

## 일일 운영 체크리스트

### 아침 (07:30 KST)
- [ ] 일일판 발행 확인 (홈페이지, RSS, 사이트맵)
- [ ] 이메일 발송 로그 확인 (전송률 > 95%)
- [ ] 슬랙/디코 메시지 확인
- [ ] 크롬 확장 업데이트 확인

### 낮 (수시)
- [ ] 수집 파이프라인 상태 확인 (Grafana 대시보드)
- [ ] LLM 비용 모니터링 (일일 예산 초과 여부)
- [ ] 에러 로그 확인 (Sentry)

### 저녁 (18:00 KST)
- [ ] 속보 발행 여부 확인
- [ ] 구독자 증가/이탈 현황
- [ ] 주간 메트릭 리뷰

## 인시던트 대응

### P0 - 서비스 전체 중단
1. Vercel/Cloudflare 상태 확인
2. DB 연결 확인 (`pg_isready`)
3. Redis 연결 확인
4. 최근 배포 롤백 고려

### P1 - 발행 실패
1. `publisher` 작업 로그 확인
2. 기사 상태 확인 (DRAFT → PUBLISHED 전환 실패?)
3. 캐시 무효화 수동 실행
4. 필요시 수동 발행 스크립트 실행: `pnpm run publish:manual --date=2026-12-15`

### P2 - 수집 지연
1. X API 레이트 리밋 확인 (헤더: x-rate-limit-remaining)
2. YouTube API 할당량 확인
3. RSS 피드 접근 가능 여부 확인
4. 수동 수집 트리거: `pnpm run collect:manual --source=x`

## 유용한 명령어

```bash
# 데이터베이스 마이그레이션
pnpm db:migrate deploy

# 시드 데이터 투자
pnpm db:seed

# 수동 수집 실행
pnpm --filter=collector run collect --source=x --date=2026-12-15

# 수동 발행 실행
pnpm --filter=publisher run publish --date=2026-12-15

# 이메일 재발송
pnpm --filter=distributor run resend-email --type=daily --date=2026-12-15

# 큐 상태 확인
pnpm --filter=shared run queue:status

# 로그 조회
pnpm --filter=shared run logs --job=processor --since=1h
```
```

---

## 11. 구현 로드맵

### Phase 1: Foundation (Week 1-2) ✅ **시작점**
- [ ] Monorepo 설정 (pnpm + Turborepo)
- [ ] Prisma 스키마 적용 & 마이그레이션
- [ ] 공통 패키지 (`shared`) 구현: 타입, 설정, 보안 유틸, 검증
- [ ] Docker Compose 로컬 스택 실행
- [ ] CI/CD 파이프라인 기본 구성 (lint, typecheck, test)
- [ ] 환경 변수 관리 (.env.example, 1Password 연동)

### Phase 2: Collector (Week 2-3)
- [ ] X Collector 구현 (API v2, 검색 쿼리, 필터링)
- [ ] YouTube Collector 구현 (채널 비디오 수집)
- [ ] RSS Collector 구현 (피드 파싱)
- [ ] Raw Item 저장소 & 중복 제거
- [ ] Collection Log & 메트릭
- [ ] BullMQ 큐로 수집 작업 스케줄링

### Phase 3: Processor (Week 3-5) ⚠️ **핵심 복잡도**
- [ ] 중복 제거 서비스 (SimHash/MinHash)
- [ ] 클러스터링 서비스 (임베딩 기반 유사도)
- [ ] LLM 요약 서비스 (프롬프트 엔지니어링, JSON 파싱, 검증)
- [ ] 카테고리 분류 서비스
- [ ] 팩트 추출 & 보강 서비스
- [ ] 반응 수집 (X 댓글/인용 트윗)
- [ ] 관련 콘텐츠 링크 서비스
- [ ] Processing Pipeline 오케스트레이션

### Phase 4: Publisher (Week 5-6)
- [ ] Article Repository & 상태 관리
- [ ] 일일판 발행 엔진
- [ ] RSS 2.0 피드 생성 (ko/en)
- [ ] 사이트맵 생성
- [ ] 속보 발행 트리거
- [ ] 홈페이지 ISR 정적 생성
- [ ] 캐시 무효화 (Vercel/Cloudflare)

### Phase 5: Frontend (Week 6-8)
- [ ] Next.js 14 App Router 설정
- [ ] i18n (next-intl) - ko/en
- [ ] 디자인 시스템 (Tailwind + shadcn/ui)
- [ ] 테마 제공자 (라이트/다크/시스템)
- [ ] 홈페이지: 히어로, 카테고리 탭, 기사 리스트
- [ ] 기사 상세 페이지 (SSR/ISR)
- [ ] 속보 페이지 (페이지네이션)
- [ ] RSS 피드 페이지
- [ ] 이메일 구독 폼 (API 연동)
- [ ] 접근성 검증 (axe-core, WCAG 2.1 AA)
- [ ] 성능 최적화 (가상화, 이미지 최적화, 폰트 서브셋)

### Phase 6: Distributor (Week 8-9)
- [ ] 이메일 배포 (Resend + React Email 템플릿)
- [ ] 슬랙 봇 (Block Kit, 일일/속보 채널 분리)
- [ ] 디스코드 봇 (임베드, 웹훅)
- [ ] 크롬 신탭 익스텐션 (Manifest V3)
- [ ] 구독 관리 (확인/해지/빈도 설정)
- [ ] 발송 로그 & 메트릭

### Phase 7: Admin & Polish (Week 9-10)
- [ ] 관리자 대시보드 (인증, 기사 승인/편집, 구독자 관리)
- [ ] 검색 기능 (Meilisearch 연동)
- [ ] A/B 테스트 인프라 (헤드라인, 발송 시간)
- [ ] 종합 E2E 테스트
- [ ] 로드 테스트 (k6)
- [ ] 문서화 완료 (API, 배포, 런북)

### Phase 8: Production Launch (Week 10-11)
- [ ] 프로덕션 인프라 프로비저닝 (Vercel, Neon/PostgreSQL, Upstash/Redis)
- [ ] 시크릿 로테이션 및 주입
- [ ] 도메인 설정 (DNS, SSL, Cloudflare)
- [ ] 모니터링 대시보드 (Grafana) 및 알림 구성
- [ ] 카나리 배포 및 트래픽 전환
- [ ] 런북 기반 운영 시작

---

## 12. 위험 요소 및 완화 방안

| 위험 | 확률 | 영향 | 완화 방안 |
|------|------|------|-----------|
| X API 정책 변경/제한 | 높음 | 높음 | 다중 소스 전략, RSS/웹훅 백업, API 사용량 모니터링 |
| LLM 비용 초과 | 중간 | 높음 | 일일/월간 예산 하드 리밋, 캐싱, 배치 처리, 모델 다운그레이드 옵션 |
| 요약 품질 저하 (할루시네이션) | 중간 | 높음 | 프롬프트 버전 관리, 사람 리뷰 큐, 팩트 체크 플래그, 출력 검증 스키마 |
| 이메일 전달률 하락 | 낮음 | 중간 | SPF/DKIM/DMARC 설정, 구독 확인(double opt-in), 리스트 위생 관리 |
| 데이터베이스 성능 병목 | 낮음 | 높음 | 인덱스 최적화, 읽기 복제본, 쿼리 분석, 아카이빙 전략 |
| 법적 이슈 (저작권, 개인정보) | 낮음 | 매우높음 | 원문 링크만 저장, 요약은 변형적 이용, 삭제 요청 프로세스, 법률 자문 |

---

## 13. 부록

### A. 파일 구조 요약 (생성 대상)

```
ai-news-daily/
├── .github/workflows/ci.yml
├── .github/workflows/security.yml
├── .gitignore
├── docker-compose.yml
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
├── tsconfig.base.json
├── .env.example
├── prisma/schema.prisma
├── packages/
│   ├── shared/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── types/index.ts
│   │   │   ├── config/index.ts
│   │   │   ├── utils/{security,validation,encryption}.ts
│   │   │   ├── middleware/rate-limit.ts
│   │   │   ├── services/{audit,encryption}.ts
│   │   │   └── monitoring/metrics.ts
│   ├── collector/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── collectors/{x,youtube,rss}.collector.ts
│   │   │   ├── clients/{x.api,youtube.api,rss.parser}.ts
│   │   │   ├── repositories/{collection.log,raw.item}.ts
│   │   │   └── queues/collector.queue.ts
│   ├── processor/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── pipeline/{processor.pipeline,deduplication,clustering,summarization,categorization,enrichment,reactions,related}.ts
│   │   │   ├── repositories/{article,processing.log}.ts
│   │   │   └── queues/processor.queue.ts
│   ├── publisher/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── publisher.ts
│   │   │   ├── generators/{rss,sitemap,homepage}.generator.ts
│   │   │   ├── breaking.publisher.ts
│   │   │   └── repositories/article.repository.ts
│   └── distributor/
│       ├── package.json
│       ├── tsconfig.json
│       ├── src/
│       │   ├── index.ts
│       │   ├── channels/{email,slack,discord,chrome}.distributor.ts
│       │   ├── templates/{daily,weekly,breaking}.email.tsx
│       │   ├── repositories/{subscriber,email.log,distribution.log}.ts
│       │   └── queues/distributor.queue.ts
├── apps/
│   ├── web/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── next.config.js
│   │   ├── tailwind.config.ts
│   │   ├── src/
│   │   │   ├── app/[locale]/{layout,page,loading,error,not-found}.tsx
│   │   │   ├── app/[locale]/d/[date]/[sequence]/page.tsx
│   │   │   ├── app/[locale]/breaking/page.tsx
│   │   │   ├── app/[locale]/insights/page.tsx
│   │   │   ├── app/[locale]/feed.xml/route.ts
│   │   │   ├── app/api/subscribe/route.ts
│   │   │   ├── app/api/webhook/[source]/route.ts
│   │   │   ├── components/{Header,Footer,CategoryTabs,ArticleCard,ArticleList,EmailSubscribe,ThemeProvider,SkipLink}.tsx
│   │   │   ├── lib/{articles,utils}.ts
│   │   │   ├── styles/globals.css
│   │   │   └── messages/{ko,en}.json
│   │   ├── public/
│   │   └── tests/
│   └── admin/
│       └── (추후 구현)
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── scripts/
│   ├── dev-setup.sh
│   ├── db-migrate.sh
│   └── seed.ts
└── docs/
    ├── ARCHITECTURE.md
    ├── API.md
    ├── DEPLOYMENT.md
    ├── SECURITY.md
    └── RUNBOOK.md
```

### B. 핵심 명령어

```bash
# 개발 환경 시작
pnpm install
pnpm dev:setup          # Docker Compose + DB 마이그레이션 + 시드
pnpm dev                # 모든 앱/패키지 동시 실행 (Turborepo)

# 데이터베이스
pnpm db:generate        # Prisma Client 생성
pnpm db:migrate dev     # 마이그레이션 생성/적용
pnpm db:migrate deploy  # 프로덕션 마이그레이션 적용
pnpm db:seed            # 시드 데이터 투자
pnpm db:studio          # Prisma Studio 열기

# 테스트
pnpm test               # 모든 테스트 실행
pnpm test:unit          # 단위 테스트
pnpm test:integration   # 통합 테스트
pnpm test:e2e           # E2E 테스트
pnpm test:coverage      # 커버리지 리포트

# 빌드 & 배포
pnpm build              # 전체 빌드
pnpm build:web          # 웹만 빌드
pnpm lint               # ESLint
pnpm typecheck          # TypeScript 타입 체크
pnpm format             # Prettier 포맷팅

# 운영 스크립트
pnpm run collect:manual --source=x
pnpm run publish:manual --date=2026-12-15
pnpm run resend:email --type=daily --date=2026-12-15
```

---

> **문서 버전**: 1.0  
> **작성일**: 2026-12-15  
> **다음 리뷰**: Phase 1 완료 후  
> **승인자**: [대기 중]

---

이 SPEC.md를 기준으로 **Phase 1부터 순차적으로 구현**을 시작하시겠습니까? 첫 단계로 **Monorepo 설정 + Prisma 스키마 + 공통 패키지** 생성부터 진행하겠습니다.