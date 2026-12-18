// =============================================================================
// AI News Daily - Raw Item Repository
// =============================================================================

import { PrismaClient, SourcePlatform, RawItemStatus } from '@prisma/client';

const prisma = new PrismaClient();

export interface RawItemInput {
  sourcePlatform: SourcePlatform;
  sourceId: string;
  url: string;
  authorName?: string;
  title?: string;
  content: string;
  summaryHint?: string;
  publishedAt: Date;
  engagement?: {
    likes?: number;
    retweets?: number;
    views?: number;
    comments?: number;
  };
  language?: string;
  rawData?: unknown;
}

export class RawItemRepository {
  /**
   * 원본 아이템 upsert (중복 자동 처리)
   * @returns isNew: 새로 생성됐으면 true, 기존 항목이면 false
   */
  async upsert(input: RawItemInput): Promise<{ isNew: boolean; id: string }> {
    const existing = await prisma.rawItem.findUnique({
      where: {
        sourcePlatform_sourceId: {
          sourcePlatform: input.sourcePlatform,
          sourceId: input.sourceId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return { isNew: false, id: existing.id };
    }

    const created = await prisma.rawItem.create({
      data: {
        sourcePlatform: input.sourcePlatform,
        sourceId: input.sourceId,
        url: input.url,
        authorName: input.authorName,
        title: input.title,
        content: input.content.slice(0, 20000), // 본문 길이 제한
        summaryHint: input.summaryHint,
        publishedAt: input.publishedAt,
        engagementLikes: input.engagement?.likes || 0,
        engagementRetweets: input.engagement?.retweets || 0,
        engagementViews: input.engagement?.views || 0,
        engagementComments: input.engagement?.comments || 0,
        language: input.language || 'en',
        rawData: input.rawData as object | undefined,
      },
      select: { id: true },
    });

    return { isNew: true, id: created.id };
  }

  /**
   * 미처리 아이템 조회 (processor용)
   */
  async findUnprocessed(limit = 100): Promise<Array<{
    id: string;
    sourcePlatform: SourcePlatform;
    sourceId: string;
    url: string;
    authorName: string | null;
    title: string | null;
    content: string;
    summaryHint: string | null;
    publishedAt: Date;
    engagementLikes: number;
    engagementRetweets: number;
    engagementViews: number;
    engagementComments: number;
    language: string;
    rawData: unknown;
  }>> {
    return prisma.rawItem.findMany({
      where: { status: RawItemStatus.PENDING },
      orderBy: [{ engagementLikes: 'desc' }, { publishedAt: 'desc' }],
      take: limit,
    });
  }

  /**
   * 처리 완료 표시
   */
  async markProcessed(ids: string[]): Promise<void> {
    await prisma.rawItem.updateMany({
      where: { id: { in: ids } },
      data: {
        status: RawItemStatus.PROCESSED,
        processedAt: new Date(),
      },
    });
  }

  /**
   * 처리 실패 표시
   */
  async markFailed(ids: string[]): Promise<void> {
    await prisma.rawItem.updateMany({
      where: { id: { in: ids } },
      data: { status: RawItemStatus.FAILED },
    });
  }
}

/**
 * HTML 태그 제거 + 텍스트 정리
 */
export function extractText(html: string, maxLength = 8000): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * 원문 URL에서 본문 크롤링 (보안: https만, 타임아웃 10초, 크기 제한)
 */
export async function fetchArticleContent(url: string): Promise<string | null> {
  // 보안: HTTPS만 허용
  if (!url.startsWith('https://')) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ai-news-daily/1.0; +https://ailetter.ai.kr)',
        'Accept': 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
    });

    clearTimeout(timeout);

    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('html') && !contentType.includes('text')) return null;

    const html = await response.text();
    const text = extractText(html);

    // 너무 짧은 페이지는 의미 없음
    if (text.length < 200) return null;

    return text;
  } catch {
    return null;
  }
}