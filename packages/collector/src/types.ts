// =============================================================================
// AI News Daily - Collector Types
// =============================================================================

import { SourcePlatform, EngagementMetrics } from '@ai-news/shared/types';

export interface RawItem {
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

export interface CollectionResult {
  itemsFound: number;
  itemsNew: number;
  itemsDuplicate: number;
  itemsError: number;
  latencyMs: number;
  error?: string;
}

export interface XTweet {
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

export interface YouTubeVideo {
  id: string;
  snippet: {
    channelId: string;
    channelTitle: string;
    title: string;
    description: string;
    publishedAt: string;
    thumbnails: Record<string, { url: string; width: number; height: number }>;
    defaultLanguage?: string;
  };
  statistics: {
    viewCount: string;
    likeCount?: string;
    commentCount?: string;
  };
}

export interface RSSItem {
  guid?: string;
  title?: string;
  link?: string;
  pubDate?: string;
  isoDate?: string;
  content?: string;
  contentSnippet?: string;
  categories?: string[];
}