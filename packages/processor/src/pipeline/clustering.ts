// =============================================================================
// AI News Daily - Clustering Service
// =============================================================================

import { RawItem, Cluster } from '../types';

export class ClusteringService {
  /**
   * 임베딩 기반 클러스터링
   * 관련 있는 항목들을 그룹화
   */
  async groupRelated(items: RawItem[]): Promise<Cluster[]> {
    // TODO: Implement actual embedding-based clustering
    // For now, return simple grouping by source platform
    const clusters: Cluster[] = [];
    const groups = new Map<string, RawItem[]>();

    for (const item of items) {
      const key = item.sourcePlatform;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(item);
    }

    for (const [platform, groupItems] of groups) {
      clusters.push({
        items: groupItems,
        topic: `${platform} cluster`,
        keywords: this.extractKeywords(groupItems),
      });
    }

    return clusters;
  }

  private extractKeywords(items: RawItem[]): string[] {
    // 간단한 키워드 추출 (실제로는 TF-IDF 또는 KeyBERT 사용)
    const allText = items.map(item => item.content).join(' ');
    const words = allText.toLowerCase().split(/\s+/);
    const wordCount = new Map<string, number>();

    for (const word of words) {
      if (word.length > 3) {
        wordCount.set(word, (wordCount.get(word) || 0) + 1);
      }
    }

    return Array.from(wordCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word]) => word);
  }
}