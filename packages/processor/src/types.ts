// =============================================================================
// AI News Daily - Processor Types
// =============================================================================

import { SourcePlatform, EngagementMetrics, Category, Perspective } from '@ai-news/shared/types';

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
  articleIds?: string[];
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
  // 정치적 쟁점 감지 (중립 요약 시 함께 판단)
  politicalAngle?: boolean;
  controversyPoints?: string[];
}

export interface PerspectiveSummaryInput {
  cluster: Cluster;
  perspective: Perspective;
  neutralSummary: SummaryResult; // 중립 요약의 사실 기반 컨텍스트
}