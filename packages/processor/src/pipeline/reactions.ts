// =============================================================================
// AI News Daily - Reaction Collection Service
// =============================================================================

export class ReactionCollectionService {
  /**
   * X 기반 기사에 대해 반응(댓글/인용) 수집
   */
  async attachReactions(articles: any[]): Promise<void> {
    // TODO: Implement reaction collection from X API
    // For now, skip
    console.log(`[Reactions] Attaching reactions to ${articles.length} articles`);
  }

  /**
   * 반응 필터링 및 정렬
   */
  filterAndSortReactions(reactions: any[]): any[] {
    // 좋아요 순으로 정렬, 상위 5개만
    return reactions
      .sort((a, b) => b.likes - a.likes)
      .slice(0, 5);
  }
}