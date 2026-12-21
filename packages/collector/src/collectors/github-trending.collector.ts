// =============================================================================
// AI News Daily - GitHub Trending Collector
// 무료 공개 API (인증 불필요)
// 차별점: 개발자들이 실제로/star 받고 있는 AI 오픈소스 프로젝트 추적
//         → "뉴스가 되기 전에" 코드 레벨에서 트렌드 포착
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import { CollectionResult } from '../types';
import { RawItemRepository } from '../repositories/raw-item.repository';

const prisma = new PrismaClient();

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  stars: number;
  forks: number;
  language: string | null;
  topics: string[];
  created_at: string;
  pushed_at: string;
  open_issues: number;
}

export class GitHubTrendingCollector {
  private readonly MIN_STARS_TODAY = 100; // 오늘 스타 수 (trending 기준 아님, search 기반 근사치)
  private readonly MAX_REPOS_PER_QUERY = 30;
  private repo: RawItemRepository;

  constructor() {
    this.repo = new RawItemRepository();
  }

  // AI 관련 검색 쿼리 (GitHub search는 상대 날짜 미지원 → 절대 날짜 사용)
  // NOTE: this.queries()에서 동적으로 생성됨
  private buildSearchQueries(): string[] {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    return [
      `topic:llm pushed:>${yesterday}`,
      `topic:ai-agents pushed:>${yesterday}`,
      `topic:machine-learning pushed:>${yesterday} stars:>500`,
      `topic:generative-ai pushed:>${yesterday}`,
      `ai model in:name,description,readme pushed:>${yesterday} stars:>1000`,
    ];
  }

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    let itemsFound = 0;
    let itemsNew = 0;
    let itemsDuplicate = 0;
    let itemsError = 0;

    try {
      const seenRepos = new Set<string>();

      for (const query of this.buildSearchQueries()) {
        try {
          const repos = await this.searchRepositories(query);
          itemsFound += repos.length;

          for (const repo of repos) {
            if (seenRepos.has(repo.full_name)) continue;
            seenRepos.add(repo.full_name);

            // 신규거나 급상승 중인 리포지만
            if (!this.isNotable(repo)) continue;

            try {
              const saved = await this.saveRawItem(repo);
              if (saved.isNew) itemsNew++;
              else itemsDuplicate++;
            } catch (e) {
              itemsError++;
              console.error(`Failed to save repo ${repo.full_name}:`, e);
            }
          }

          // GitHub API rate limit 준수 (미인증: 분당 10회)
          await this.sleep(6500);
        } catch (queryError) {
          console.error(`[GitHub] Query failed "${query}":`, queryError);
          itemsError++;
        }
      }

      const latencyMs = Date.now() - startTime;
      await this.logCollection(itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs);

      return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
    } catch (error) {
      await this.logCollection(itemsFound, itemsNew, itemsDuplicate, itemsError, Date.now() - startTime, String(error));
      throw error;
    }
  }

  private async searchRepositories(query: string): Promise<GitHubRepo[]> {
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=${this.MAX_REPOS_PER_QUERY}`;

    const headers: Record<string, string> = {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'ai-news-daily/1.0',
    };

    // GITHUB_TOKEN이 있으면 rate limit 완화 (분당 30회)
    const token = process.env.GITHUB_TOKEN;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, { headers });

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`);
    }

    const data = await response.json();
    if (!data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items)) {
      throw new Error('Invalid GitHub search response');
    }
    return data.items;
  }

  private isNotable(repo: GitHubRepo): boolean {
    // 최근 7일 내 생성되었거나, 매우 높은 스타를 보유한 활성 리포지토리
    const createdAt = new Date(repo.created_at);
    const daysSinceCreation = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24);

    // 신규 리포지토리가 빠르게 성장 중이거나
    if (daysSinceCreation < 7 && repo.stars > 500) return true;
    // 또는 스타가 많고 활발히 업데이트 중
    if (repo.stars > 5000 && this.isRecentlyPushed(repo)) return true;

    return false;
  }

  private isRecentlyPushed(repo: GitHubRepo): boolean {
    const pushedAt = new Date(repo.pushed_at);
    const daysSincePush = (Date.now() - pushedAt.getTime()) / (1000 * 60 * 60 * 24);
    return daysSincePush < 3;
  }

  private async saveRawItem(repoData: GitHubRepo): Promise<{ isNew: boolean }> {
    return this.repo.upsert({
      sourcePlatform: SourcePlatform.WEB,
      sourceId: `github-${repoData.id}`,
      url: repoData.html_url,
      authorName: repoData.full_name.split('/')[0],
      title: `${repoData.full_name} ⭐${repoData.stars.toLocaleString()}`,
      content: `${repoData.full_name}\n\n${repoData.description || ''}\n\nTopics: ${(repoData.topics || []).join(', ')}\nStars: ${repoData.stars}, Forks: ${repoData.forks}, Language: ${repoData.language || 'N/A'}`,
      summaryHint: repoData.description?.slice(0, 300),
      publishedAt: new Date(repoData.pushed_at),
      engagement: {
        likes: repoData.stars,
        comments: repoData.open_issues,
      },
      language: 'en',
      rawData: { repoId: repoData.id, topics: repoData.topics },
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async logCollection(
    found: number,
    newItems: number,
    duplicate: number,
    error: number,
    latencyMs: number,
    errorMsg?: string
  ): Promise<void> {
    await prisma.collectionLog.create({
      data: {
        sourcePlatform: SourcePlatform.WEB, // GitHub는 WEB 플랫폼으로 분류
        sourceId: 'github-trending',
        itemsFound: found,
        itemsNew: newItems,
        itemsDuplicate: duplicate,
        itemsError: error,
        latencyMs,
        error: errorMsg,
      },
    });
  }
}