// =============================================================================
// AI News Daily - Processor Types
// =============================================================================

import { SourcePlatform, EngagementMetrics, Category } from '@ai-news/shared/types';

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

export interface Cluster {
  items: RawItem[];
  topic: string;
  keywords: string[];
}

export interface ProcessingResult {
  success: boolean;
  inputCount: number;
  clustersCount: number;
  articlesCount: number;
  durationMs: number;
  error?: string;
}

export interface SummaryResult {
  titleKo: string;
  titleEn?: string;
  summaryKo: string;
  summaryEn?: string;
  category: Category;
  tags: string[];
  keyFacts: Array<{ fact: string; sourceIndex: number }>;
}