// =============================================================================
// AI News Daily - Clustering Service
// 제목/본문 키워드 기반 클러스터링 (의존성 없이 동작)
// =============================================================================

import { RawItem, Cluster } from '../types';

// 불용어 (한국어/영어 공통)
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been',
  'this', 'that', 'these', 'those', 'it', 'its', 'as', 'how', 'why',
  'what', 'when', 'where', 'who', 'will', 'can', 'could', 'would',
  'should', 'has', 'have', 'had', 'not', 'no', 'yes', 'all', 'any',
  'new', 'first', 'one', 'two', 'now', 'just', 'like', 'about',
  'into', 'over', 'after', 'before', 'out', 'up', 'down', 'than',
]);

export class ClusteringService {
  /**
   * 제목 키워드 기반 클러스터링
   * - 공유 키워드가 임계값 이상인 아이템들을 같은 클러스터로 묶음
   * - 단일 아이템도 독립 클러스터로 유지 (버리지 않음)
   */
  async groupRelated(items: RawItem[]): Promise<Cluster[]> {
    if (items.length === 0) return [];

    // 각 아이템의 키워드 추출
    const itemKeywords = items.map(item => ({
      item,
      keywords: this.extractTitleKeywords(item.title || item.content.slice(0, 200)),
    }));

    // Union-Find로 클러스터 구성
    const parent = new Map<number, number>();
    const find = (i: number): number => {
      if (!parent.has(i)) parent.set(i, i);
      if (parent.get(i) !== i) parent.set(i, find(parent.get(i)!));
      return parent.get(i)!;
    };
    const union = (a: number, b: number) => {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    };

    // pairwise 유사도 검사
    for (let i = 0; i < itemKeywords.length; i++) {
      for (let j = i + 1; j < itemKeywords.length; j++) {
        const similarity = this.jaccardSimilarity(itemKeywords[i].keywords, itemKeywords[j].keywords);
        if (similarity >= 0.3) {
          union(i, j);
        }
      }
    }

    // 그룹화
    const groups = new Map<number, typeof itemKeywords>();
    for (let i = 0; i < itemKeywords.length; i++) {
      const root = find(i);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root)!.push(itemKeywords[i]);
    }

    // 클러스터 생성
    const clusters: Cluster[] = [];
    for (const group of groups.values()) {
      const groupItems = group.map(g => g.item);
      const allKeywords = group.flatMap(g => Array.from(g.keywords));
      const topicCounts = new Map<string, number>();
      for (const kw of allKeywords) {
        topicCounts.set(kw, (topicCounts.get(kw) || 0) + 1);
      }

      clusters.push({
        items: groupItems,
        topic: this.dominantTopic(group),
        keywords: Array.from(topicCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([kw]) => kw),
      });
    }

    // 큰 클러스터 우선 (멀티소스 통합 기사가 가치 높음)
    return clusters.sort((a, b) => b.items.length - a.items.length);
  }

  private extractTitleKeywords(text: string): Set<string> {
    const words = text
      .toLowerCase()
      .replace(/[^\w\s가-힣.-]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3 && !STOP_WORDS.has(w));

    return new Set(words);
  }

  private jaccardSimilarity(a: Set<string>, b: Set<string>): number {
    if (a.size === 0 || b.size === 0) return 0;

    let intersection = 0;
    for (const word of a) {
      if (b.has(word)) intersection++;
    }

    const union = a.size + b.size - intersection;
    return union === 0 ? 0 : intersection / union;
  }

  private dominantTopic(group: Array<{ item: RawItem; keywords: Set<string> }>): string {
    // 가장 긴 제목을 토픽으로 사용
    const longest = group.reduce((max, g) =>
      (g.item.title || '').length > (max.item.title || '').length ? g : max
    );
    return longest.item.title || 'Untitled cluster';
  }
}