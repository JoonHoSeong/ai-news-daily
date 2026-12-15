# AI News Daily (ailetter.ai.kr) - Reverse Engineering Architecture Document

## Overview

**AI News Daily** (AI 뉴스 데일리) is a Korean AI news aggregation and summarization platform that automatically collects, summarizes, and publishes AI-related news from social media (X/Twitter, Threads, YouTube) using an automated agent pipeline.

**Tagline**: "뉴스가 되기 전에, 타임라인에서 먼저" (On the timeline, before it's news)

**Key Philosophy**: 
- Automated agent handles summarization and publishing
- Human fact-checking via original source links
- Multi-channel distribution (Web, RSS, Email, Slack, Discord, Chrome New Tab)

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         AI NEWS DAILY ARCHITECTURE                          │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐     ┌──────────────────┐     ┌────────────────────────────┐
│   SOURCES    │────▶│  COLLECTION      │────▶│  PROCESSING PIPELINE       │
│              │     │  LAYER           │     │                            │
│  • X/Twitter │     │                  │     │  • Deduplication           │
│  • Threads   │     │  • Scheduled     │     │  • Relevance Scoring       │
│  • YouTube   │     │    Cron Jobs     │     │  • Categorization          │
│  • RSS Feeds │     │  • API Polling   │     │  • Language Detection      │
│  • Webhooks  │     │  • Webhook Recv  │     │  • Content Extraction      │
└──────────────┘     └──────────────────┘     └───────────┬────────────────┘
                                                          │
                                                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         LLM SUMMARIZATION ENGINE                            │
│  • Article Summarization (Korean)                                           │
│  • Structured Output: Title, Summary, Category, Tags, Source Links         │
│  • Multi-source Synthesis (combining multiple X posts on same topic)       │
│  • Fact Extraction (metrics, dates, names, numbers)                        │
│  • Sentiment/Reaction Analysis (from comments)                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                                          │
                                                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          CONTENT STORAGE & INDEXING                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │
│  │  PostgreSQL │  │   Redis     │  │  Elasticsearch│  │  Object Storage │   │
│  │  (Primary)  │  │  (Cache)    │  │  (Search)     │  │  (Images/Media) │   │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                                          │
                        ┌─────────────────────────────────┼─────────────────────────────────┐
                        ▼                                 ▼                                 ▼
              ┌───────────────────┐             ┌───────────────────┐             ┌───────────────────┐
              │   WEB FRONTEND    │             │  DISTRIBUTION     │             │   ADMIN/ANALYTICS │
              │   (Next.js/React) │             │  CHANNELS         │             │   DASHBOARD       │
              └───────────────────┘             └───────────────────┘             └───────────────────┘
                        │                                 │                                 │
        ┌───────────────┼───────────────┐     ┌───────────┼───────────┐     ┌───────────┼───────────┐
        ▼               ▼               ▼     ▼           ▼           ▼     ▼           ▼           ▼
   ┌─────────┐   ┌──────────┐   ┌──────────┐ ┌─────┐ ┌────────┐ ┌──────┐ ┌──────┐ ┌────────┐ ┌────────┐
   │Home/Daily│  │ Article  │   │ Category │ │ RSS │ │ Email  │ │Slack │ │Discord│ │Chrome  │ │Analytics│
   │  View    │   │  Detail  │   │   Tabs   │ │Feed │ │Digest  │ │ Bot  │ │ Bot   │ │New Tab │ │ Dashboard│
   └─────────┘   └──────────┘   └──────────┘ └─────┘ └────────┘ └──────┘ └──────┘ └────────┘ └────────┘
```

---

## Data Models

### Article (Core Entity)

```typescript
interface Article {
  // Identity
  id: string;                    // UUID or slug: "2026-12-15-1"
  slug: string;                  // URL-friendly: "2026-12-15/1"
  date: string;                  // ISO date: "2026-12-15"
  sequence: number;              // Order within date: 1, 2, 3...
  
  // Content
  title: string;                 // Korean title
  titleEn?: string;              // English title (for /en locale)
  summary: string;               // Main summary (HTML/markdown)
  detailedContent?: string;      // Full article content (for detail page)
  
  // Categorization
  category: Category;            // Enum: TODAY | YOUTUBE | FEATURES | MARKETS | OTHER
  tags: string[];                // ["OpenAI", "Skydive", "Mac", "Computer Use"]
  sourceType: SourceType;        // X | THREADS | YOUTUBE | WEB | RSS
  
  // Source Attribution
  sources: Source[];             // Original links with metadata
  primarySource: Source;         // Main source URL
  
  // Engagement Metrics (from source platform)
  metrics: EngagementMetrics;
  
  // Reactions/Comments (curated from X)
  reactions: Reaction[];
  
  // Related Content
  relatedArticles: RelatedArticle[];  // "함께 읽을 글"
  sameDayArticles: ArticleSummary[];  // "같은 날 다른 소식"
  
  // SEO & Publishing
  seoTitle: string;
  seoDescription: string;
  ogImage?: string;
  publishedAt: Date;
  updatedAt: Date;
  
  // Automation Metadata
  generatedBy: string;           // Agent version/model
  promptVersion: string;
  factCheckRequired: boolean;    // Always true per disclaimer
  humanReviewed: boolean;
}

interface Source {
  url: string;
  platform: 'X' | 'Threads' | 'YouTube' | 'Web' | 'RSS';
  author: string;                // @handle or channel name
  authorUrl: string;
  title: string;
  publishedAt: Date;
  engagement: {
    likes: number;
    retweets: number;
    replies: number;
    views?: number;
  };
  language: 'ko' | 'en' | 'other';
}

interface EngagementMetrics {
  likes: number;
  retweets: number;
  views?: number;
  comments: number;
  sentimentScore?: number;       // -1 to 1
}

interface Reaction {
  author: string;
  authorHandle: string;
  authorUrl: string;
  text: string;
  likes: number;
  publishedAt: Date;
  url: string;
}

interface RelatedArticle {
  title: string;
  url: string;
  source: string;                // "OpenAI", "YouTube", etc.
  type: 'official' | 'demo' | 'docs' | 'analysis';
}
```

### Category Configuration

```typescript
enum Category {
  TODAY = 'today',                    // "오늘 소식" - Main curated stories
  YOUTUBE = 'youtube',                // "유튜브에서 화제" - Trending YouTube videos
  FEATURES = 'features',              // "특집" - Deep-dive features
  MARKETS = 'markets',                // "경제와 AI" - AI & Markets/Investment
  OTHER = 'other',                    // "그 밖의 AI 뉴스" - Other AI news
  BREAKING = 'breaking',              // "실시간 업데이트" - Live updates
  INSIGHTS = 'insights',              // "AI 인사이트" - Long-form analysis
}

const CATEGORY_CONFIG: Record<Category, CategoryConfig> = {
  today: {
    label: { ko: '오늘 소식', en: "Today's stories" },
    description: { ko: '지난 하루 X에서 읽을 만한 소식', en: 'Stories worth reading from X in the past day' },
    maxItems: 8,
    sourcePlatforms: ['X', 'Threads'],
    updateFrequency: 'daily',
    sortBy: 'engagement',
  },
  youtube: {
    label: { ko: '유튜브에서 화제', en: 'Trending on YouTube' },
    description: { ko: '유튜브에서 조회 수와 댓글이 빠르게 붙은 AI 영상', en: 'AI videos gaining rapid views and comments on YouTube' },
    maxItems: 5,
    sourcePlatforms: ['YouTube'],
    updateFrequency: 'daily',
    sortBy: 'velocity',
  },
  features: {
    label: { ko: '특집', en: 'Features' },
    description: { ko: '심층 분석과 특집 기사', en: 'Deep-dive analysis and feature articles' },
    maxItems: 3,
    sourcePlatforms: ['X', 'Web', 'YouTube'],
    updateFrequency: 'weekly',
    sortBy: 'editorial',
  },
  markets: {
    label: { ko: '경제와 AI', en: 'AI & Markets' },
    description: { ko: '투자 권유가 아닙니다. 투자 판단과 책임은 본인에게 있습니다.', en: 'Not investment advice.' },
    maxItems: 5,
    sourcePlatforms: ['X', 'Web', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
    disclaimer: true,
  },
  other: {
    label: { ko: '그 밖의 AI 뉴스', en: 'Other AI news' },
    description: { ko: 'X·Threads·유튜브 밖의 뉴스에서 최근 24시간 안에 나온 기사', en: 'Articles from outside X/Threads/YouTube in the past 24 hours' },
    maxItems: 10,
    sourcePlatforms: ['Web', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'recency',
  },
  breaking: {
    label: { ko: '실시간 업데이트', en: 'Live Updates' },
    description: { ko: '판과 판 사이에 들어온 AI 소식을 들어온 순서대로 쌓아 둡니다.', en: 'AI news arriving between editions, stacked in arrival order' },
    maxItems: 100,
    sourcePlatforms: ['X', 'Threads', 'Webhooks'],
    updateFrequency: 'realtime',
    sortBy: 'chronological',
    pagination: true,
  },
  insights: {
    label: { ko: 'AI 인사이트', en: 'AI Insights' },
    description: { ko: '새로 실린 인사이트 글을 놓치지 않게', en: 'Don\'t miss newly published insight articles' },
    maxItems: 10,
    sourcePlatforms: ['Web', 'RSS', 'Editorial'],
    updateFrequency: 'weekly',
    sortBy: 'editorial',
  },
};
```

---

## URL Structure & Routing

```
ailetter.ai.kr/
├── /ko                          # Korean homepage (default)
├── /en                          # English homepage
├── /ko/d/:date/:sequence        # Article detail: /ko/d/2026-12-15/1
├── /en/d/:date/:sequence        # English article detail
├── /ko/breaking                 # Live updates (pagination: ?page=2)
├── /en/breaking
├── /ko/insights                 # AI Insights section
├── /en/insights
├── /ko/feed.xml                 # RSS 2.0 feed (Korean)
├── /en/feed.xml                 # RSS 2.0 feed (English)
├── /ko/category/:category       # Category archive (optional)
├── /api/subscribe               # Email subscription endpoint
├── /api/webhook/:source         # Incoming webhooks (X, YouTube, etc.)
├── /api/admin/*                 # Admin endpoints (protected)
└── /health                      # Health check
```

### Article URL Pattern
- **Format**: `/ko/d/YYYY-MM-DD/N` where N is 1-based sequence within the day
- **Example**: `/ko/d/2026-12-15/1` → First article on Dec 15, 2026
- **GUID in RSS**: `YYYY-MM-DD-N-{title-slug}`

---

## Automated Publishing Pipeline

### 1. Collection Phase (Every 15-30 minutes)

```yaml
# Collection Schedule
collection:
  x_twitter:
    method: "API v2 + Webhooks"
    frequency: "15min"
    queries:
      - "AI OR artificial intelligence OR LLM OR GPT OR Claude OR Gemini"
      - "from:OpenAI OR from:AnthropicAI OR from:GoogleDeepMind OR from:xai"
      - "lang:ko OR lang:en"
    filters:
      - min_likes: 100
      - min_retweets: 10
      - exclude_replies: true
      - exclude_retweets: false
      
  youtube:
    method: "YouTube Data API v3"
    frequency: "30min"
    channels: 
      - "UC_x5XG1OV2P6uZZ5FSM9Ttw"  # OpenAI
      - "UC2D6eRvCeMtcF5OGHf1-trw"  # Anthropic
      - "UC0ZTPkdxlAKf-V33tqXwi3Q"  # Google DeepMind
    filters:
      - min_views: 10000
      - published_after: "24h"
      
  rss_feeds:
    method: "RSS Polling"
    frequency: "1h"
    sources:
      - "https://openai.com/blog/rss.xml"
      - "https://anthropic.com/news/rss"
      - "https://deepmind.google/discover/blog/rss"
      - "https://blog.google/technology/ai/rss"
```

### 2. Processing Phase

```python
# Pseudocode for processing pipeline
class ArticleProcessor:
    def process_batch(self, raw_items: List[RawItem]) -> List[Article]:
        # 1. Deduplication
        unique_items = self.deduplicate(raw_items)
        
        # 2. Relevance Scoring
        scored = self.score_relevance(unique_items)
        
        # 3. Categorization
        categorized = self.categorize(scored)
        
        # 4. Clustering (group related posts)
        clusters = self.cluster_related(categorized)
        
        # 5. LLM Summarization per cluster
        articles = []
        for cluster in clusters:
            article = self.llm_summarize(cluster)
            articles.append(article)
            
        # 6. Fact Extraction & Enrichment
        enriched = self.enrich_with_facts(articles)
        
        # 7. Reaction Collection (for X sources)
        with_reactions = self.collect_reactions(enriched)
        
        # 8. Related Content Linking
        final = self.link_related_content(with_reactions)
        
        return final
```

### 3. LLM Prompting Strategy

```yaml
# Summarization Prompt Template (Korean)
system_prompt: |
  당신은 AI 뉴스 큐레이터입니다. 수집된 소스 자료를 바탕으로 한국어 독자를 위한 
  간결하고 정확한 뉴스 요약을 작성하세요.
  
  규칙:
  1. 제목: 핵심 내용을 한 줄로, 클릭베이트 없이
  2. 요약: 3-5문장, 사실 위주, 수치/날짜/이름 명시
  3. 출처: 모든 주장에 원문 링크 병기
  4. 카테고리: 오늘소식/유튜브/특집/경제/기타 중 하나
  5. 태그: 핵심 키워드 3-5개
  6. 편향 금지: 특정 기업/인물 찬양/비방 금지

user_prompt_template: |
  다음 소스 자료들을 종합해 하나의 뉴스 기사로 요약하세요.
  
  소스 자료:
  {sources}
  
  출력 형식 (JSON):
  {
    "title": "한국어 제목",
    "summary": "요약 문단 (HTML 허용)",
    "category": "today|youtube|features|markets|other",
    "tags": ["태그1", "태그2"],
    "keyFacts": [
      {"fact": "핵심 사실", "sourceIndex": 0}
    ],
    "reactions": [
      {"author": "@handle", "text": "반응 요약", "likes": 1000}
    ]
  }
```

### 4. Publishing Phase

```yaml
# Publishing Schedule
publishing:
  daily_edition:
    time: "07:00 KST"  # Morning edition
    timezone: "Asia/Seoul"
    steps:
      - generate_homepage
      - generate_rss_feed
      - send_email_digest
      - post_to_slack
      - post_to_discord
      - update_chrome_new_tab
      - invalidate_cdn_cache
      
  breaking_news:
    trigger: "high_engagement_threshold"
    threshold: 
      likes: 5000
      or_retweets: 1000
    steps:
      - create_breaking_entry
      - push_to_breaking_feed
      - notify_slack_breaking_channel
      
  weekly_insights:
    day: "monday"
    time: "09:00 KST"
    steps:
      - curate_insights
      - generate_insights_page
      - send_insights_email
```

---

## Frontend Architecture (Next.js 14+ App Router)

### Page Structure

```
app/
├── (main)/
│   ├── layout.tsx              # Root layout with providers
│   ├── page.tsx                # Homepage (/ko, /en)
│   ├── d/
│   │   └── [date]/
│   │       └── [sequence]/
│   │           └── page.tsx    # Article detail
│   ├── breaking/
│   │   └── page.tsx            # Live updates with pagination
│   ├── insights/
│   │   └── page.tsx            # AI Insights
│   ├── feed.xml/
│   │   └── route.ts            # RSS feed generation
│   └── components/
│       ├── Header.tsx
│       ├── CategoryTabs.tsx
│       ├── ArticleCard.tsx
│       ├── ArticleDetail.tsx
│       ├── EmailSubscribe.tsx
│       ├── Footer.tsx
│       ├── ThemeToggle.tsx
│       └── ShareButtons.tsx
├── api/
│   ├── subscribe/
│   │   └── route.ts            # Email subscription
│   ├── webhook/
│   │   └── [source]/
│   │       └── route.ts        # Source webhooks
│   └── admin/
│       └── [...]
└── lib/
    ├── articles.ts             # Article data fetching
    ├── categories.ts           # Category config
    ├── rss.ts                  # RSS generation
    ├── email.ts                # Email templates
    └── utils.ts
```

### Key Components

```tsx
// CategoryTabs.tsx - Main navigation
interface CategoryTabProps {
  activeCategory: Category;
  onChange: (cat: Category) => void;
  locale: 'ko' | 'en';
}

// ArticleCard.tsx - Used in all list views
interface ArticleCardProps {
  article: ArticleSummary;
  variant: 'default' | 'featured' | 'compact' | 'youtube' | 'market';
  showCategory?: boolean;
  showReactions?: boolean;
}

// ArticleDetail.tsx - Full article page
interface ArticleDetailProps {
  article: Article;
  sameDayArticles: ArticleSummary[];
  previousArticle?: ArticleSummary;
  nextArticle?: ArticleSummary;
}
```

### State Management

```typescript
// SWR/React Query for data fetching
const useArticles = (category: Category, date?: string) => {
  return useSWR(`/api/articles?category=${category}&date=${date}`, fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60000, // 1 min
  });
};

const useArticleDetail = (date: string, sequence: number) => {
  return useSWR(`/api/articles/${date}/${sequence}`, fetcher, {
    revalidateOnFocus: false,
  });
};
```

---

## Distribution Channels

### 1. RSS Feed (`/ko/feed.xml`)

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>AI 뉴스 데일리 — 뉴스가 되기 전에, 타임라인에서 먼저</title>
    <link>https://ailetter.ai.kr/ko</link>
    <atom:link href="https://ailetter.ai.kr/ko/feed.xml" rel="self" type="application/rss+xml"/>
    <description>AI를 쓰는 사람이 알아야 할 소식을 X·Threads·유튜브에서 골라 소식 하나씩 전합니다. 매일 올라옵니다. 요약과 발행은 자동화 에이전트가 맡습니다.</description>
    <language>ko</language>
    <lastBuildDate>Mon, 14 Dec 2026 22:47:12 GMT</lastBuildDate>
    <item>
      <title>말이 끝나기도 전에 맥을 조종하는 오픈AI '스카이다이브' 출시...</title>
      <link>https://ailetter.ai.kr/ko/d/2026-12-15/1</link>
      <guid isPermaLink="false">2026-12-15-1-말이 끝나기도 전에...</guid>
      <pubDate>Mon, 14 Dec 2026 22:47:12 GMT</pubDate>
      <description><p>HTML content...</p></description>
    </item>
  </channel>
</rss>
```

### 2. Email Newsletter

```yaml
# Email Types
email_types:
  daily_digest:
    schedule: "07:00 KST daily"
    template: "daily-digest.mjml"
    sections:
      - header: "오늘의 AI 소식"
      - today_stories: 8 items
      - youtube_trending: 3 items
      - markets: 4 items (with disclaimer)
      - footer: "구독 관리 / 광고 문의"
      
  weekly_insights:
    schedule: "Monday 09:00 KST"
    template: "weekly-insights.mjml"
    
  breaking_alert:
    trigger: "high_impact_story"
    template: "breaking-alert.mjml"

# Email Service: SendGrid / Resend / AWS SES
```

### 3. Slack Bot

```yaml
slack_bot:
  channels:
    - "#ai-news-daily"          # Main feed
    - "#ai-breaking"            # Breaking news only
    - "#ai-markets"             # Markets category
  message_format:
    blocks:
      - header: "📰 AI 뉴스 데일리"
      - section: "Title + Summary"
      - context: "Source @handle · ♥ 44K · 5시간 전"
      - actions: 
          - button: "전체 읽기" (url)
          - button: "공유하기"
  slash_commands:
    - "/ai-news today"          # Today's edition
    - "/ai-news search <query>" # Search articles
```

### 4. Discord Bot

```yaml
discord_bot:
  channels:
    - "ai-news-daily"           # Main feed
    - "ai-breaking"             # Breaking
    - "ai-markets"              # Markets
  embed_format:
    title: "Article Title"
    description: "Summary (truncated)"
    url: "https://ailetter.ai.kr/ko/d/2026-12-15/1"
    color: 0x5865F2
    fields:
      - name: "출처"
        value: "@OpenAI · ♥ 44,304"
      - name: "카테고리"
        value: "오늘 소식"
    footer: "AI 뉴스 데일리 · 자동화 에이전트 발행"
```

### 5. Chrome New Tab Extension

```yaml
chrome_extension:
  manifest_version: 3
  name: "AI News Daily - New Tab"
  description: "매일 새로운 AI 소식을 새 탭에서 만나보세요"
  permissions: ["storage", "alarms"]
  background:
    service_worker: "background.js"
  chrome_url_overrides:
    newtab: "newtab.html"
  update_frequency: "30min"
  content:
    - hero_article: "Today's top story"
    - quick_links: 5 recent articles
    - subscribe_cta: "Email/Slack/Discord"
```

---

## Infrastructure & Deployment

### Technology Stack

```yaml
# Recommended Stack
frontend:
  framework: "Next.js 14+ (App Router)"
  language: "TypeScript"
  styling: "Tailwind CSS"
  state: "SWR / TanStack Query"
  i18n: "next-intl"
  deployment: "Vercel"

backend:
  runtime: "Node.js 20+ / Bun"
  framework: "Hono / Fastify / Next.js API Routes"
  database: "PostgreSQL (Supabase / Neon / RDS)"
  cache: "Redis (Upstash / Redis Cloud)"
  search: "Elasticsearch / Meilisearch / Typesense"
  queue: "BullMQ / Upstash Queue"
  object_storage: "Cloudflare R2 / AWS S3"

ml_pipeline:
  llm: "OpenAI GPT-4o / Claude 3.5 Sonnet / Local (vLLM/Ollama)"
  embedding: "text-embedding-3-large / BGE-M3"
  orchestration: "LangGraph / Temporal / Custom"
  monitoring: "Langfuse / LangSmith"

infrastructure:
  hosting: "Vercel (Frontend) + Railway/Render/Fly.io (Backend)"
  cdn: "Cloudflare / Vercel Edge"
  dns: "Cloudflare"
  monitoring: "Sentry + Vercel Analytics + Custom"
  ci_cd: "GitHub Actions"
```

### Database Schema (PostgreSQL)

```sql
-- Articles table
CREATE TABLE articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(255) UNIQUE NOT NULL,        -- '2026-12-15/1'
    date DATE NOT NULL,
    sequence INTEGER NOT NULL,
    title_ko TEXT NOT NULL,
    title_en TEXT,
    summary_ko TEXT NOT NULL,
    summary_en TEXT,
    content_ko TEXT,                          -- Full content for detail page
    content_en TEXT,
    category VARCHAR(50) NOT NULL,            -- today, youtube, features, markets, other, breaking, insights
    tags TEXT[] DEFAULT '{}',
    source_type VARCHAR(50) NOT NULL,         -- x, threads, youtube, web, rss
    primary_source_url TEXT NOT NULL,
    primary_source_platform VARCHAR(50),
    primary_source_author VARCHAR(255),
    primary_source_author_url TEXT,
    engagement_likes INTEGER DEFAULT 0,
    engagement_retweets INTEGER DEFAULT 0,
    engagement_views INTEGER DEFAULT 0,
    engagement_comments INTEGER DEFAULT 0,
    sentiment_score DECIMAL(3,2),             -- -1.00 to 1.00
    seo_title_ko VARCHAR(255),
    seo_description_ko TEXT,
    og_image_url TEXT,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    generated_by VARCHAR(100),                -- Agent version
    prompt_version VARCHAR(50),
    fact_check_required BOOLEAN DEFAULT TRUE,
    human_reviewed BOOLEAN DEFAULT FALSE,
    UNIQUE(date, sequence)
);

-- Sources (many-to-many with articles)
CREATE TABLE article_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID REFERENCES articles(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    platform VARCHAR(50) NOT NULL,
    author VARCHAR(255),
    author_url TEXT,
    title TEXT,
    published_at TIMESTAMPTZ,
    engagement_likes INTEGER DEFAULT 0,
    engagement_retweets INTEGER DEFAULT 0,
    engagement_replies INTEGER DEFAULT 0,
    engagement_views INTEGER DEFAULT 0,
    language VARCHAR(10) DEFAULT 'ko',
    sort_order INTEGER DEFAULT 0
);

-- Reactions (curated comments from X)
CREATE TABLE article_reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID REFERENCES articles(id) ON DELETE CASCADE,
    author VARCHAR(255) NOT NULL,
    author_handle VARCHAR(255),
    author_url TEXT,
    text TEXT NOT NULL,
    likes INTEGER DEFAULT 0,
    published_at TIMESTAMPTZ,
    source_url TEXT,
    sort_order INTEGER DEFAULT 0
);

-- Related articles
CREATE TABLE related_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID REFERENCES articles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    source VARCHAR(255),
    type VARCHAR(50),                         -- official, demo, docs, analysis
    sort_order INTEGER DEFAULT 0
);

-- Email subscribers
CREATE TABLE subscribers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    locale VARCHAR(10) DEFAULT 'ko',
    frequency VARCHAR(20) DEFAULT 'daily',    -- daily, weekly, breaking
    categories TEXT[] DEFAULT '{}',           -- Subscribed categories
    confirmed_at TIMESTAMPTZ,
    unsubscribed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'
);

-- Indexes
CREATE INDEX idx_articles_date_category ON articles(date DESC, category);
CREATE INDEX idx_articles_published ON articles(published_at DESC);
CREATE INDEX idx_articles_category ON articles(category);
CREATE INDEX idx_article_sources_article ON article_sources(article_id);
CREATE INDEX idx_article_reactions_article ON article_reactions(article_id);
```

### Background Jobs (BullMQ/Upstash Queue)

```typescript
// Job Definitions
const jobs = {
  // Collection Jobs
  'collect:x': {
    schedule: '*/15 * * * *',      // Every 15 min
    processor: 'collectXPosts',
    concurrency: 1,
  },
  'collect:youtube': {
    schedule: '*/30 * * * *',      // Every 30 min
    processor: 'collectYouTubeVideos',
    concurrency: 1,
  },
  'collect:rss': {
    schedule: '0 * * * *',         // Hourly
    processor: 'collectRSSFeeds',
    concurrency: 2,
  },
  
  // Processing Jobs
  'process:batch': {
    schedule: '*/20 * * * *',      // Every 20 min
    processor: 'processCollectedItems',
    concurrency: 1,
  },
  'summarize:cluster': {
    queue: 'llm',
    processor: 'summarizeCluster',
    concurrency: 3,                // Parallel LLM calls
  },
  
  // Publishing Jobs
  'publish:daily': {
    schedule: '0 7 * * *',         // 07:00 KST daily
    processor: 'publishDailyEdition',
    concurrency: 1,
  },
  'publish:breaking': {
    processor: 'publishBreakingNews',
    concurrency: 2,
  },
  'publish:rss': {
    processor: 'generateRSSFeed',
    concurrency: 1,
  },
  
  // Distribution Jobs
  'distribute:email': {
    processor: 'sendEmailDigest',
    concurrency: 5,
  },
  'distribute:slack': {
    processor: 'postToSlack',
    concurrency: 3,
  },
  'distribute:discord': {
    processor: 'postToDiscord',
    concurrency: 3,
  },
  'distribute:chrome': {
    processor: 'updateChromeNewTab',
    concurrency: 1,
  },
};
```

---

## Monitoring & Observability

### Key Metrics

```yaml
metrics:
  collection:
    - posts_collected_per_source_per_hour
    - api_latency_p95
    - api_error_rate
    - duplicate_rate
    
  processing:
    - items_processed_per_batch
    - llm_latency_p95
    - llm_token_usage
    - summarization_quality_score (human eval)
    - categorization_accuracy
    
  publishing:
    - articles_published_per_day
    - time_from_collection_to_publish
    - rss_feed_freshness
    - email_delivery_rate
    - email_open_rate
    - email_click_rate
    
  engagement:
    - page_views_per_article
    - unique_visitors_daily
    - avg_time_on_page
    - subscription_conversion_rate
    - slack/discord_click_through_rate
    - chrome_extension_active_users
    
  system:
    - api_response_time_p95
    - error_rate_by_endpoint
    - database_query_latency
    - cache_hit_rate
    - queue_depth
    - job_failure_rate
```

### Alerting Rules

```yaml
alerts:
  - name: "Collection Pipeline Stalled"
    condition: "posts_collected_last_hour < 10"
    severity: "warning"
    
  - name: "LLM Summarization Failures"
    condition: "llm_error_rate > 5%"
    severity: "critical"
    
  - name: "Daily Edition Not Published"
    condition: "daily_edition_published_at > 08:00 KST"
    severity: "critical"
    
  - name: "Email Delivery Failure"
    condition: "email_bounce_rate > 5%"
    severity: "warning"
    
  - name: "High Queue Depth"
    condition: "queue_depth > 1000 for 10min"
    severity: "warning"
```

---

## Security Considerations

```yaml
security:
  api_keys:
    - Store in secret manager (Vercel Env / AWS Secrets Manager / 1Password)
    - Rotate quarterly
    - Use least-privilege scopes
    
  rate_limiting:
    - Public API: 100 req/min per IP
    - Webhook endpoints: Verify signatures
    - LLM API: Budget limits per day
    
  data_privacy:
    - No PII in collected data (only public posts)
    - Email subscribers: GDPR compliant (consent, unsubscribe, deletion)
    - Analytics: No cookies, use privacy-friendly (Plausible/Umami)
    
  content_safety:
    - LLM output validation (no hallucination, no PII)
    - Automated fact-check flags
    - Human review queue for sensitive topics
    - DMCA takedown process
```

---

## Development Roadmap

### Phase 1: Core MVP (Weeks 1-4)
- [ ] Next.js frontend with category tabs
- [ ] Article detail pages with SSR/ISR
- [ ] PostgreSQL + Prisma schema
- [ ] Basic collection from X API
- [ ] LLM summarization pipeline
- [ ] Daily publishing cron
- [ ] RSS feed generation
- [ ] Vercel deployment

### Phase 2: Distribution (Weeks 5-8)
- [ ] Email newsletter (Resend/SendGrid)
- [ ] Slack bot with Block Kit
- [ ] Discord bot with embeds
- [ ] Chrome New Tab extension
- [ ] Subscription management UI
- [ ] Analytics dashboard

### Phase 3: Intelligence (Weeks 9-12)
- [ ] Breaking news detection
- [ ] YouTube collection + summarization
- [ ] AI Insights section (long-form)
- [ ] Search functionality (Meilisearch)
- [ ] Personalization (user preferences)
- [ ] Multi-language (EN/KO/JA)

### Phase 4: Scale & Polish (Weeks 13-16)
- [ ] Performance optimization (ISR, caching)
- [ ] Advanced categorization (ML-based)
- [ ] Trend detection & alerts
- [ ] Admin dashboard for curation
- [ ] A/B testing for headlines
- [ ] Monetization (sponsorships, ads)

---

## Appendix: Key Observations from Reverse Engineering

### Unique Features Discovered

1. **Multi-tab Category System**: 5 distinct content categories with different source strategies
2. **Live Breaking Feed**: Separate `/breaking` page with pagination for real-time updates
3. **Reaction Curation**: Hand-picked X comments/reactions embedded in articles
4. **"Same Day Other Stories"**: Horizontal scroll of other articles from same date
5. **"Related Reading"**: Curated external links (official docs, demos, analyses)
6. **Disclaimer Banner**: "Summaries and publishing by automated agent. Verify facts at original links."
7. **Market Data Integration**: Stock tickers, % changes, 30-day trends for market news
8. **Multi-platform Sharing**: KakaoTalk, X, LinkedIn native share buttons
9. **Email Tiers**: Daily, Weekly Insights, Monthly Briefing options
10. **Chrome New Tab**: Dedicated extension for distribution

### Technical Patterns

1. **URL Structure**: Date-based hierarchical (`/d/YYYY-MM-DD/N`) for SEO and archiving
2. **RSS GUIDs**: Non-permalink GUIDs with date+sequence+title for stability
3. **ISR/SSG Hybrid**: Static generation for past dates, ISR for today
4. **Component Variants**: ArticleCard has 5+ variants for different contexts
5. **No Client-side Auth**: All public content, subscription via email only
6. **Automation-First**: Explicit about AI-generated content, human-in-the-loop for review

### Content Strategy

1. **Source Diversity**: X, Threads, YouTube, RSS, Web - not dependent on single platform
2. **Korean-First**: Primary language Korean, English as secondary
3. **Categorization by Intent**: Not just topic, but reader intent (daily catch-up, deep-dive, markets, entertainment)
4. **Velocity-based for YouTube**: Trending = views/comments velocity, not just totals
5. **Editorial for Features/Markets**: Human-curated or higher-threshold automation
6. **Fact Density**: Every claim backed by source link, metrics included

---

*Document generated from reverse engineering of https://ailetter.ai.kr/ko*
*Last updated: 2026-12-15*