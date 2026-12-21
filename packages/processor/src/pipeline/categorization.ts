// =============================================================================
// AI News Daily - Categorization Service
// =============================================================================

import { Category, Section, getSectionFromCategory } from '@ai-news/shared/types';
import { Cluster, SummaryResult } from '../types';

export class CategorizationService {
  /**
   * LLM 요약 결과를 기반으로 카테고리 결정
   */
  async determineCategory(cluster: Cluster, summary: SummaryResult): Promise<Category> {
    // TODO: Implement more sophisticated categorization
    // For now, use the category from LLM summary or default to TODAY
    return (summary.category as Category) || 'TODAY';
  }

  /**
   * 카테고리에서 섹션(대분류) 결정
   */
  determineSection(category: Category): Section {
    return getSectionFromCategory(category);
  }

  /**
   * 키워드 기반 카테고리 힌트 추출
   */
  extractCategoryHints(keywords: string[]): Partial<Record<Category, number>> {
    const hints: Partial<Record<Category, number>> = {};

    const categoryKeywords: Partial<Record<Category, string[]>> = {
      TODAY: ['openai', 'anthropic', 'google', 'meta', 'xai', 'release', 'launch'],
      YOUTUBE: ['youtube', 'video', 'channel', 'subscriber', 'view'],
      FEATURES: ['analysis', 'deep dive', 'investigation', 'exclusive'],
      MARKETS: ['stock', 'investment', 'revenue', 'valuation', 'funding'],
      OTHER: ['regulation', 'policy', 'ethics', 'safety'],
      BREAKING: ['breaking', 'urgent', 'just in', 'developing'],
      INSIGHTS: ['insight', 'opinion', 'perspective', 'analysis'],
    };

    for (const [category, terms] of Object.entries(categoryKeywords)) {
      let score = 0;
      for (const keyword of keywords) {
        if (terms.some(term => keyword.toLowerCase().includes(term))) {
          score++;
        }
      }
      if (score > 0) {
        hints[category as Category] = score;
      }
    }

    return hints;
  }
}