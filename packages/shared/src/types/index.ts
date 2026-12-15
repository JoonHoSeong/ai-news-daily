// =============================================================================
// AI News Daily - Shared Types
// =============================================================================

// Enums
export type Category =
  | 'TODAY'
  | 'YOUTUBE'
  | 'FEATURES'
  | 'MARKETS'
  | 'OTHER'
  | 'BREAKING'
  | 'INSIGHTS';

export type SourcePlatform = 'X' | 'THREADS' | 'YOUTUBE' | 'WEB' | 'RSS' | 'WEBHOOK';

// 관점: 같은 스토리를 여러 입장으로 보도 (차별화 핵심 기능)
export type Perspective = 'NEUTRAL' | 'PROGRESSIVE' | 'CONSERVATIVE';

export const PERSPECTIVE_LABELS: Record<Perspective, { ko: string; en: string; color: string; description: { ko: string; en: string } }> = {
  NEUTRAL: {
    ko: '사실만',
    en: 'Facts Only',
    color: 'gray',
    description: {
      ko: '편향 없이 사실만 전달하는 중립 기자',
      en: 'Neutral reporter delivering facts without bias',
    },
  },
  PROGRESSIVE: {
    ko: '진보 시각',
    en: 'Progressive View',
    color: 'red',
    description: {
      ko: '사회적 형평, 노동자 보호, 규제 필요성, 기업 책임에 초점',
      en: 'Focus on social equity, worker protection, regulation, corporate accountability',
    },
  },
  CONSERVATIVE: {
    ko: '보수 시각',
    en: 'Conservative View',
    color: 'blue',
    description: {
      ko: '시장 자유, 혁신 동력, 국가 경쟁력, 규제 최소화, 경제 성장에 초점',
      en: 'Focus on market freedom, innovation, national competitiveness, limited regulation',
    },
  },
};

export enum ArticleStatus {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
  FAILED = 'FAILED',
}

export type SubscriptionFrequency = 'DAILY' | 'WEEKLY' | 'BREAKING' | 'MONTHLY';

export type SubscriptionStatus = 'PENDING' | 'CONFIRMED' | 'UNSUBSCRIBED' | 'BOUNCED';

export type JobStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'RETRYING';

// Core Interfaces
export interface EngagementMetrics {
  likes: number;
  retweets: number;
  views?: number;
  comments: number;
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

export interface ArticleSummary {
  id: string;
  slug: string;
  date: Date;
  sequence: number;
  titleKo: string;
  titleEn?: string;
  summaryKo: string;
  summaryEn?: string;
  category: Category;
  tags: string[];
  sourceType: SourcePlatform;
  primarySourceUrl: string;
  primarySourcePlatform?: SourcePlatform;
  primarySourceAuthor?: string;
  primarySourceAuthorUrl?: string;
  engagementLikes: number;
  engagementRetweets: number;
  engagementViews: number;
  engagementComments: number;
  sentimentScore?: number;
  ogImageUrl?: string;
  status: ArticleStatus;
  publishedAt: Date;
  updatedAt: Date;
  ticker?: string;
  changePercent?: number;
  sources?: SourceInput[];
  reactions?: ReactionSummary[];
  relatedArticles?: RelatedArticleInput[];
  // 다중 관점 보도
  storyId?: string;
  perspective: Perspective;
  /** 같은 스토리의 관점 기사 수 (목록 표시용) */
  perspectiveCount?: number;
}

export interface ReactionSummary {
  author: string;
  authorHandle?: string;
  authorUrl?: string;
  text: string;
  likes: number;
  publishedAt?: Date;
  sourceUrl?: string;
}

export interface CategoryConfig {
  label: { ko: string; en: string };
  description: { ko: string; en: string };
  maxItems: number;
  sourcePlatforms: SourcePlatform[];
  updateFrequency: 'realtime' | 'hourly' | 'daily' | 'weekly';
  sortBy: 'engagement' | 'velocity' | 'recency' | 'editorial' | 'chronological' | 'relevance';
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

export function getCategoryConfig(category: Category): CategoryConfig {
  return CATEGORY_CONFIGS[category];
}

export function getCategoryLabel(category: Category, locale: 'ko' | 'en' = 'ko'): string {
  return CATEGORY_CONFIGS[category].label[locale];
}

export function getCategoryDescription(category: Category, locale: 'ko' | 'en' = 'ko'): string {
  return CATEGORY_CONFIGS[category].description[locale];
}