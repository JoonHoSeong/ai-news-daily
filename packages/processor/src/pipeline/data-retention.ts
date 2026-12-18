// =============================================================================
// AI News Daily - Data Retention Service
//
// DB 용량 관리:
// 1. RawItem: 처리 완료 후 14일 뒤 삭제
// 2. Article: 게재 90일 후 ARCHIVED (웹에서 자동 내려감), 365일 후 완전 삭제
// 3. 로그(Collection/Processing/Distribution/Email/JobRun): 30일 후 삭제
// =============================================================================

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface RetentionConfig {
  rawItemDays: number;      // 처리된 RawItem 보존 기간
  archiveDays: number;      // 중립 기사 게재 기간 (이후 ARCHIVED)
  perspectiveDays: number;  // 진보/보수 관점 기사 게재 기간 (조기 아카이브)
  deleteDays: number;       // ARCHIVED 기사 완전 삭제 기간
  logDays: number;          // 로그 보존 기간
}

export const DEFAULT_RETENTION: RetentionConfig = {
  rawItemDays: 14,
  archiveDays: 45,
  perspectiveDays: 14,
  deleteDays: 180,
  logDays: 30,
};

export interface RetentionResult {
  rawItemsDeleted: number;
  articlesArchived: number;
  articlesDeleted: number;
  logsDeleted: number;
  durationMs: number;
}

export class DataRetentionService {
  private config: RetentionConfig;

  constructor(config: Partial<RetentionConfig> = {}) {
    this.config = { ...DEFAULT_RETENTION, ...config };
  }

  async runCleanup(): Promise<RetentionResult> {
    const startTime = Date.now();
    const cfg = this.config;

    // 1. 처리 완료된 RawItem 삭제 (기사화 소진된 원본)
    const rawCutoff = new Date(Date.now() - cfg.rawItemDays * 24 * 60 * 60 * 1000);
    const rawItemsDeleted = await prisma.rawItem.deleteMany({
      where: {
        status: { in: ['PROCESSED', 'FAILED'] as any },
        processedAt: { lt: rawCutoff },
      },
    });

    // 2. 게재 기간 지난 기사 → ARCHIVED (웹에서 자동 내려감)
    const archiveCutoff = new Date(Date.now() - cfg.archiveDays * 24 * 60 * 60 * 1000);
    const articlesArchived = await prisma.article.updateMany({
      where: {
        status: 'PUBLISHED',
        publishedAt: { lt: archiveCutoff },
      },
      data: { status: 'ARCHIVED' },
    });

    // 2-5. 진보/보수 관점 기사는 14일 후 조기 아카이브
    // (중립 기사와 사실이 동일하므로 저장량 1/3 절감 — 용량 최적화)
    const perspectiveCutoff = new Date(Date.now() - cfg.perspectiveDays * 24 * 60 * 60 * 1000);
    const perspectivesArchived = await prisma.article.updateMany({
      where: {
        status: 'PUBLISHED',
        perspective: { not: 'NEUTRAL' },
        publishedAt: { lt: perspectiveCutoff },
      },
      data: { status: 'ARCHIVED' },
    });

    // 3. 보존 기간 지난 ARCHIVED 기사 완전 삭제 (관련 데이터 cascade)
    const deleteCutoff = new Date(Date.now() - cfg.deleteDays * 24 * 60 * 60 * 1000);
    const articlesDeleted = await prisma.article.deleteMany({
      where: {
        status: 'ARCHIVED',
        updatedAt: { lt: deleteCutoff },
      },
    });

    // 4. 오래된 로그 삭제
    const logCutoff = new Date(Date.now() - cfg.logDays * 24 * 60 * 60 * 1000);
    const [collectionLogs, processingLogs, distributionLogs, emailLogs, jobRuns] = await Promise.all([
      prisma.collectionLog.deleteMany({ where: { createdAt: { lt: logCutoff } } }),
      prisma.processingLog.deleteMany({ where: { createdAt: { lt: logCutoff } } }),
      prisma.distributionLog.deleteMany({ where: { createdAt: { lt: logCutoff } } }),
      prisma.emailLog.deleteMany({ where: { sentAt: { lt: logCutoff } } }),
      prisma.jobRun.deleteMany({ where: { startedAt: { lt: logCutoff } } }),
    ]);
    const logsDeleted = collectionLogs.count + processingLogs.count + distributionLogs.count + emailLogs.count + jobRuns.count;

    return {
      rawItemsDeleted: rawItemsDeleted.count,
      articlesArchived: articlesArchived.count + perspectivesArchived.count,
      articlesDeleted: articlesDeleted.count,
      logsDeleted,
      durationMs: Date.now() - startTime,
    };
  }

  /** 현재 DB 상태 요약 (모니터링용) */
  async getStats(): Promise<{
    published: number;
    archived: number;
    rawItems: number;
    totalArticles: number;
  }> {
    const [published, archived, rawItems, totalArticles] = await Promise.all([
      prisma.article.count({ where: { status: 'PUBLISHED' } }),
      prisma.article.count({ where: { status: 'ARCHIVED' } }),
      prisma.rawItem.count(),
      prisma.article.count(),
    ]);
    return { published, archived, rawItems, totalArticles };
  }
}
