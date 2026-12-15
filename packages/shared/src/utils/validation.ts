// =============================================================================
// AI News Daily - Validation Schemas
// =============================================================================

import { z } from 'zod';
import { Category, SourcePlatform, ArticleStatus, SubscriptionFrequency, SubscriptionStatus } from '../types';

/** 공통 검증 스키마 */
export const schemas = {
  email: z.string().email().max(254).toLowerCase(),
  slug: z.string().regex(/^\d{4}-\d{2}-\d{2}\/\d+$/),
  url: z.string().url().max(2048).refine(url => url.startsWith('https://'), 'URL must use HTTPS'),
  locale: z.enum(['ko', 'en']),
  category: z.enum(['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER', 'BREAKING', 'INSIGHTS']),
  sourcePlatform: z.enum(['X', 'THREADS', 'YOUTUBE', 'WEB', 'RSS', 'WEBHOOK']),
  articleStatus: z.enum(['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED', 'FAILED']),
  subscriptionFrequency: z.enum(['DAILY', 'WEEKLY', 'BREAKING', 'MONTHLY']),
  subscriptionStatus: z.enum(['PENDING', 'CONFIRMED', 'UNSUBSCRIBED', 'BOUNCED']),
  pagination: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
  dateRange: z.object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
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

/** 쿼리 파라미터 검증용 (문자열로 들어옴) */
export function createQueryValidator<T extends z.ZodTypeAny>(schema: T) {
  return (data: Record<string, string | string[] | undefined>): z.infer<T> => {
    // 배열 파라미터 처리 (예: tags=tag1&tags=tag2)
    const normalized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value)) {
        normalized[key] = value;
      } else if (value !== undefined) {
        // 불리언, 숫자 변환 시도
        if (value === 'true') normalized[key] = true;
        else if (value === 'false') normalized[key] = false;
        else if (/^\d+$/.test(value)) normalized[key] = parseInt(value, 10);
        else if (/^\d*\.\d+$/.test(value)) normalized[key] = parseFloat(value);
        else normalized[key] = value;
      }
    }
    const result = schema.safeParse(normalized);
    if (!result.success) {
      throw new ValidationError(result.error.flatten().fieldErrors);
    }
    return result.data;
  };
}

export class ValidationError extends Error {
  public readonly fieldErrors: Record<string, string[]>;

  constructor(fieldErrors: Record<string, string[] | undefined>) {
    super('Validation failed');
    this.name = 'ValidationError';
    // Convert undefined to empty array
    this.fieldErrors = Object.fromEntries(
      Object.entries(fieldErrors).map(([key, value]) => [key, value || []])
    );
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      fieldErrors: this.fieldErrors,
    };
  }
}

/** Article 관련 스키마 */
export const articleSchemas = {
  create: z.object({
    titleKo: z.string().min(1).max(200),
    titleEn: z.string().max(200).optional(),
    summaryKo: z.string().min(1).max(5000),
    summaryEn: z.string().max(5000).optional(),
    category: schemas.category,
    tags: z.array(z.string().max(50)).max(10).default([]),
    primarySourceUrl: schemas.url,
    primarySourcePlatform: schemas.sourcePlatform,
    primarySourceAuthor: z.string().max(100).optional(),
    primarySourceAuthorUrl: schemas.url.optional(),
    engagement: z.object({
      likes: z.number().int().nonnegative(),
      retweets: z.number().int().nonnegative(),
      views: z.number().int().nonnegative().optional(),
      comments: z.number().int().nonnegative(),
    }),
    sources: z.array(z.object({
      url: schemas.url,
      platform: schemas.sourcePlatform,
      author: z.string().max(100).optional(),
      authorUrl: schemas.url.optional(),
      title: z.string().max(200).optional(),
      publishedAt: z.coerce.date().optional(),
      engagement: z.object({
        likes: z.number().int().nonnegative(),
        retweets: z.number().int().nonnegative(),
        views: z.number().int().nonnegative().optional(),
        comments: z.number().int().nonnegative(),
      }),
      language: z.string().max(10).default('ko'),
      rawData: z.unknown().optional(),
    })).min(1),
    reactions: z.array(z.object({
      author: z.string().max(100),
      authorHandle: z.string().max(50).optional(),
      authorUrl: schemas.url.optional(),
      text: z.string().max(1000),
      likes: z.number().int().nonnegative(),
      publishedAt: z.coerce.date().optional(),
      sourceUrl: schemas.url.optional(),
    })).optional(),
    relatedArticles: z.array(z.object({
      title: z.string().max(200),
      url: schemas.url,
      source: z.string().max(100).optional(),
      type: z.enum(['official', 'demo', 'docs', 'analysis']).optional(),
    })).optional(),
  }),

  update: z.object({
    titleKo: z.string().min(1).max(200).optional(),
    titleEn: z.string().max(200).optional(),
    summaryKo: z.string().min(1).max(5000).optional(),
    summaryEn: z.string().max(5000).optional(),
    category: schemas.category.optional(),
    tags: z.array(z.string().max(50)).max(10).optional(),
    status: schemas.articleStatus.optional(),
    factCheckRequired: z.boolean().optional(),
    humanReviewed: z.boolean().optional(),
    reviewedBy: z.string().max(100).optional(),
    seoTitleKo: z.string().max(100).optional(),
    seoDescriptionKo: z.string().max(160).optional(),
    ogImageUrl: schemas.url.optional(),
  }),

  query: z.object({
    category: schemas.category.optional(),
    status: schemas.articleStatus.optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    locale: schemas.locale.default('ko'),
    ...schemas.pagination.shape,
  }),
};

/** Subscriber 관련 스키마 */
export const subscriberSchemas = {
  subscribe: z.object({
    email: schemas.email,
    locale: schemas.locale.default('ko'),
    frequency: schemas.subscriptionFrequency.default('DAILY'),
    categories: z.array(schemas.category).default([]),
  }),

  update: z.object({
    locale: schemas.locale.optional(),
    frequency: schemas.subscriptionFrequency.optional(),
    categories: z.array(schemas.category).optional(),
    status: schemas.subscriptionStatus.optional(),
  }),

  unsubscribe: z.object({
    email: schemas.email,
    token: z.string().min(32).max(64), // 보안 토큰
  }),
};

/** Webhook 검증 스키마 */
export const webhookSchemas = {
  x: z.object({
    // X Account Activity API 웹훅 구조
    for_user_id: z.string(),
    tweet_create_events: z.array(z.unknown()).optional(),
    direct_message_events: z.array(z.unknown()).optional(),
  }),

  youtube: z.object({
    // YouTube PubSubHubbub 웹훅
    'hub.mode': z.enum(['subscribe', 'unsubscribe', 'denied']),
    'hub.topic': z.string().url(),
    'hub.challenge': z.string().optional(),
    'hub.lease_seconds': z.string().optional(),
  }),

  rss: z.object({
    // RSS 웹훅 (일반적인 POST)
    url: z.string().url(),
    title: z.string().optional(),
    items: z.array(z.unknown()).optional(),
  }),
};

/** 검증 헬퍼 */
export function validateOrThrow<T>(schema: z.ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ValidationError(result.error.flatten().fieldErrors);
  }
  return result.data;
}

export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}