// =============================================================================
// AI News Daily - Deduplication Service
// =============================================================================

import { RawItem } from '../types';

export class DeduplicationService {
  /**
   * SimHash 기반 중복 제거
   * 텍스트의 해시를 생성하여 유사한 항목을 감지
   */
  async removeDuplicates(items: RawItem[]): Promise<RawItem[]> {
    const seen = new Map<string, RawItem>();
    const unique: RawItem[] = [];

    for (const item of items) {
      // SimHash 생성 (간단한 구현)
      const hash = this.generateSimHash(item.content);

      // 유사한 항목이 있는지 확인
      let isDuplicate = false;
      for (const [existingHash, existingItem] of seen) {
        if (this.calculateSimilarity(hash, existingHash) > 0.8) {
          isDuplicate = true;
          break;
        }
      }

      if (!isDuplicate) {
        seen.set(hash, item);
        unique.push(item);
      }
    }

    return unique;
  }

  private generateSimHash(text: string): string {
    // 간단한 SimHash 구현 (실제로는 더 정교한 알고리즘 필요)
    const words = text.toLowerCase().split(/\s+/);
    const hash = words.reduce((acc, word) => {
      const wordHash = this.simpleHash(word);
      return acc + wordHash;
    }, 0);
    return hash.toString(16);
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  private calculateSimilarity(hash1: string, hash2: string): number {
    // 해시 유사도 계산 (실제로는 Hamming distance 등 사용)
    if (hash1 === hash2) return 1;
    return 0; // 단순화를 위해 0으로 반환
  }
}