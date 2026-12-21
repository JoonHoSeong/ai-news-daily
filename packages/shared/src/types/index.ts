// =============================================================================
// AI News Daily - Shared Types
// =============================================================================

// Enums
export type Section =
  | 'AI_TECH'
  | 'BUSINESS'
  | 'POLICY'
  | 'SCIENCE'
  | 'CULTURE';

export type Category =
  | 'AI_ML'
  | 'SEMICONDUCTOR'
  | 'ROBOTICS'
  | 'BIGTECH'
  | 'STARTUP'
  | 'SECURITY'
  | 'DEVELOPER'
  | 'QUANTUM'
  | 'GENERAL_TECH'
  | 'BUSINESS'
  | 'FINTECH'
  | 'GAMING'
  | 'BIO_HEALTH'
  | 'POLICY'
  | 'SPACE'
  | 'ENERGY'
  | 'SCIENCE'
  | 'GENERAL'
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
    description: { ko: '유튜브에서 조회수 급상승 중인 뉴스 영상 (AI·정치·경제 전반)', en: 'News videos trending on YouTube — AI, politics, economy and more' },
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
    description: { ko: '뉴스 RSS에서 최근 24시간 안에 나온 기사', en: 'Articles from news RSS feeds in the past 24h' },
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

  // AI_TECH 섹션
  AI_ML: {
    label: { ko: 'AI/머신러닝', en: 'AI/ML' },
    description: { ko: 'AI 모델, 연구, 논문, 알고리즘', en: 'AI models, research, papers, algorithms' },
    maxItems: 8,
    sourcePlatforms: ['WEB', 'RSS', 'YOUTUBE'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  SEMICONDUCTOR: {
    label: { ko: '반도체/하드웨어', en: 'Semiconductor/Hardware' },
    description: { ko: 'GPU, 칩, 서버, 데이터센터', en: 'GPU, chips, servers, data centers' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  ROBOTICS: {
    label: { ko: '로봇/자율주행', en: 'Robotics/Autonomy' },
    description: { ko: '로봇, 자율주행, 드론', en: 'Robots, autonomous vehicles, drones' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS', 'YOUTUBE'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  BIGTECH: {
    label: { ko: '빅테크', en: 'Big Tech' },
    description: { ko: 'Google, Meta, OpenAI, Microsoft, Apple', en: 'Google, Meta, OpenAI, Microsoft, Apple' },
    maxItems: 8,
    sourcePlatforms: ['WEB', 'RSS', 'YOUTUBE'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  STARTUP: {
    label: { ko: '스타트업', en: 'Startups' },
    description: { ko: '투자, 펀딩, 유니콘, 신생 기업', en: 'Investment, funding, unicorns, new ventures' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  SECURITY: {
    label: { ko: '보안/프라이버시', en: 'Security/Privacy' },
    description: { ko: '해킹, 보안, 개인정보, 사이버 공격', en: 'Hacking, security, privacy, cyber attacks' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  DEVELOPER: {
    label: { ko: '개발자/오픈소스', en: 'Developer/Open Source' },
    description: { ko: '프로그래밍, 오픈소스, 도구, 프레임워크', en: 'Programming, open source, tools, frameworks' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS', 'YOUTUBE'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  QUANTUM: {
    label: { ko: '양자컴퓨팅', en: 'Quantum Computing' },
    description: { ko: '양자, 양자컴퓨터, 양자암호', en: 'Quantum, quantum computers, quantum crypto' },
    maxItems: 3,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'weekly',
    sortBy: 'relevance',
  },
  GENERAL_TECH: {
    label: { ko: '일반 기술', en: 'General Tech' },
    description: { ko: '기타 기술 소식', en: 'Other tech news' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'recency',
  },

  // BUSINESS 섹션
  BUSINESS: {
    label: { ko: '비즈니스/경제', en: 'Business/Economy' },
    description: { ko: '기업 실적, M&A, 시장 동향', en: 'Corporate earnings, M&A, market trends' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  FINTECH: {
    label: { ko: '핀테크/블록체인', en: 'Fintech/Blockchain' },
    description: { ko: '디지털 금융, 블록체인, 암호화폐', en: 'Digital finance, blockchain, crypto' },
    maxItems: 3,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  GAMING: {
    label: { ko: '게임/엔터', en: 'Gaming/Entertainment' },
    description: { ko: '게임, 메타버스, 엔터테인먼트', en: 'Gaming, metaverse, entertainment' },
    maxItems: 3,
    sourcePlatforms: ['WEB', 'RSS', 'YOUTUBE'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  BIO_HEALTH: {
    label: { ko: '바이오/헬스', en: 'Bio/Health' },
    description: { ko: '바이오테크, 헬스케어, 의료 AI', en: 'Biotech, healthcare, medical AI' },
    maxItems: 3,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'weekly',
    sortBy: 'relevance',
  },

  // POLICY 섹션
  POLICY: {
    label: { ko: '정치·정책', en: 'Politics & Policy' },
    description: { ko: 'AI 규제, 법안, 정부 정책', en: 'AI regulation, legislation, government policy' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'daily',
    sortBy: 'relevance',
  },
  SPACE: {
    label: { ko: '우주/항공', en: 'Space/Aviation' },
    description: { ko: '우주 탐사, 위성, 항공', en: 'Space exploration, satellites, aviation' },
    maxItems: 3,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'weekly',
    sortBy: 'relevance',
  },
  ENERGY: {
    label: { ko: '에너지/환경', en: 'Energy/Environment' },
    description: { ko: '배터리, 탄소중립, 재생에너지', en: 'Batteries, carbon neutrality, renewable energy' },
    maxItems: 3,
    sourcePlatforms: ['WEB', 'RSS'],
    updateFrequency: 'weekly',
    sortBy: 'relevance',
  },

  // SCIENCE 섹션
  SCIENCE: {
    label: { ko: '과학/연구', en: 'Science/Research' },
    description: { ko: '물리, 화학, 생물, 기초 과학', en: 'Physics, chemistry, biology, basic science' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS', 'YOUTUBE'],
    updateFrequency: 'weekly',
    sortBy: 'relevance',
  },

  // CULTURE 섹션
  GENERAL: {
    label: { ko: '일반/문화', en: 'General/Culture' },
    description: { ko: '기술 문화, 개발자 라이프', en: 'Tech culture, developer life' },
    maxItems: 5,
    sourcePlatforms: ['WEB', 'RSS', 'YOUTUBE'],
    updateFrequency: 'daily',
    sortBy: 'recency',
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

// =============================================================================
// Section (대분류) Configuration
// =============================================================================
export type SectionConfig = {
  label: { ko: string; en: string };
  description: { ko: string; en: string };
  categories: Category[];
  icon: string;
  color: string;
};

export const SECTION_CONFIGS: Record<Section, SectionConfig> = {
  AI_TECH: {
    label: { ko: 'AI/테크', en: 'AI/Tech' },
    description: { ko: '인공지능, 반도체, 로봇, 빅테크 소식', en: 'AI, semiconductors, robotics, big tech' },
    categories: ['AI_ML', 'SEMICONDUCTOR', 'ROBOTICS', 'BIGTECH', 'STARTUP', 'SECURITY', 'DEVELOPER', 'QUANTUM', 'GENERAL_TECH'],
    icon: 'cpu',
    color: 'blue',
  },
  BUSINESS: {
    label: { ko: '비즈니스', en: 'Business' },
    description: { ko: '투자, 핀테크, 게임, 바이오, 기업 소식', en: 'Investment, fintech, gaming, bio, corporate' },
    categories: ['BUSINESS', 'FINTECH', 'GAMING', 'BIO_HEALTH'],
    icon: 'briefcase',
    color: 'green',
  },
  POLICY: {
    label: { ko: '정책/사회', en: 'Policy/Society' },
    description: { ko: '규제, 법안, 우주, 에너지 정책', en: 'Regulation, legislation, space, energy policy' },
    categories: ['POLICY', 'SPACE', 'ENERGY'],
    icon: 'scale',
    color: 'purple',
  },
  SCIENCE: {
    label: { ko: '과학/연구', en: 'Science/Research' },
    description: { ko: '학술 연구, 기초 과학, 신기술', en: 'Academic research, basic science, emerging tech' },
    categories: ['SCIENCE', 'ROBOTICS', 'QUANTUM'],
    icon: 'flask-conical',
    color: 'orange',
  },
  CULTURE: {
    label: { ko: '문화/라이프', en: 'Culture/Life' },
    description: { ko: '일반 기술 문화, 개발자 라이프', en: 'General tech culture, developer life' },
    categories: ['GENERAL'],
    icon: 'palette',
    color: 'pink',
  },
};

/**
 * 카테고리 → 섹션 매핑
 */
export const CATEGORY_TO_SECTION: Record<Category, Section> = {
  AI_ML: 'AI_TECH',
  SEMICONDUCTOR: 'AI_TECH',
  ROBOTICS: 'AI_TECH',
  BIGTECH: 'AI_TECH',
  STARTUP: 'AI_TECH',
  SECURITY: 'AI_TECH',
  DEVELOPER: 'AI_TECH',
  QUANTUM: 'AI_TECH',
  GENERAL_TECH: 'AI_TECH',

  BUSINESS: 'BUSINESS',
  FINTECH: 'BUSINESS',
  GAMING: 'BUSINESS',
  BIO_HEALTH: 'BUSINESS',

  POLICY: 'POLICY',
  SPACE: 'POLICY',
  ENERGY: 'POLICY',

  SCIENCE: 'SCIENCE',

  GENERAL: 'CULTURE',

  // 레거시 카테고리는 AI_TECH 기본값
  TODAY: 'AI_TECH',
  YOUTUBE: 'AI_TECH',
  FEATURES: 'AI_TECH',
  MARKETS: 'BUSINESS',
  OTHER: 'AI_TECH',
  BREAKING: 'AI_TECH',
  INSIGHTS: 'AI_TECH',
};

export function getSectionConfig(section: Section): SectionConfig {
  return SECTION_CONFIGS[section];
}

export function getSectionLabel(section: Section, locale: 'ko' | 'en' = 'ko'): string {
  return SECTION_CONFIGS[section].label[locale];
}

export function getSectionFromCategory(category: Category): Section {
  return CATEGORY_TO_SECTION[category] || 'AI_TECH';
}

export function getCategoriesBySection(section: Section): Category[] {
  return SECTION_CONFIGS[section].categories;
}
