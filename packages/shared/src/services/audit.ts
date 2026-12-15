// =============================================================================
// AI News Daily - Audit Logging Service
// =============================================================================

import { PrismaClient } from '@prisma/client';
import { encrypt, decrypt } from '../utils/encryption';

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error', 'warn'],
});

export interface AuditLogParams {
  actor: string;              // userId, "system", "agent", "api_key:xxx"
  action: string;             // "create", "update", "delete", "publish", "unpause", "login", "logout"
  resource: string;           // "Article", "Subscriber", "Config", "JobRun"
  resourceId?: string;        // 리소스 ID
  before?: unknown;           // 변경 전 상태 (민감정보 암호화 저장)
  after?: unknown;            // 변경 후 상태
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

/**
 * 감사 로그 기록
 * 민감 데이터(before/after)는 암호화하여 저장
 */
export async function auditLog(params: AuditLogParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actor: params.actor,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId,
        before: params.before ? encrypt(JSON.stringify(params.before)) : undefined,
        after: params.after ? encrypt(JSON.stringify(params.after)) : undefined,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
    });
  } catch (error) {
    // 감사 로그 실패가 메인 로직을 막지 않도록
    console.error('[AuditLog] Failed to write:', error);
  }
}

/**
 * 감사 로그 조회 (복호화 포함)
 */
export async function getAuditLogs(filters: {
  actor?: string;
  action?: string;
  resource?: string;
  resourceId?: string;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
  decrypt?: boolean;
} = {}): Promise<Array<{
  id: string;
  actor: string;
  action: string;
  resource: string;
  resourceId: string | null;
  before: unknown | null;
  after: unknown | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}>> {
  const where: Record<string, unknown> = {};

  if (filters.actor) where.actor = filters.actor;
  if (filters.action) where.action = filters.action;
  if (filters.resource) where.resource = filters.resource;
  if (filters.resourceId) where.resourceId = filters.resourceId;
  if (filters.from || filters.to) {
    where.createdAt = {};
    if (filters.from) (where.createdAt as Record<string, Date>).gte = filters.from;
    if (filters.to) (where.createdAt as Record<string, Date>).lte = filters.to;
  }

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: filters.limit || 100,
    skip: filters.offset || 0,
  });

  if (!filters.decrypt) {
    return logs.map(log => ({
      ...log,
      before: log.before ? '[encrypted]' : null,
      after: log.after ? '[encrypted]' : null,
    }));
  }

  // 복호화 (권한 있는 관리자만 사용)
  return logs.map(log => ({
    ...log,
    before: log.before ? decryptObject(log.before as string) : null,
    after: log.after ? decryptObject(log.after as string) : null,
  }));
}

function decryptObject(encrypted: string): unknown {
  try {
    return JSON.parse(decrypt(encrypted));
  } catch {
    return '[decrypt failed]';
  }
}

/**
 * 기사 관련 감사 로그 헬퍼
 */
export const articleAudit = {
  created: (actor: string, articleId: string, data: unknown, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'create', resource: 'Article', resourceId: articleId, after: data, ipAddress: ip, userAgent: ua }),

  updated: (actor: string, articleId: string, before: unknown, after: unknown, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'update', resource: 'Article', resourceId: articleId, before, after, ipAddress: ip, userAgent: ua }),

  published: (actor: string, articleId: string, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'publish', resource: 'Article', resourceId: articleId, ipAddress: ip, userAgent: ua }),

  unpublished: (actor: string, articleId: string, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'unpublish', resource: 'Article', resourceId: articleId, ipAddress: ip, userAgent: ua }),

  deleted: (actor: string, articleId: string, before: unknown, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'delete', resource: 'Article', resourceId: articleId, before, ipAddress: ip, userAgent: ua }),
};

/**
 * 구독자 관련 감사 로그 헬퍼
 */
export const subscriberAudit = {
  subscribed: (actor: string, subscriberId: string, data: unknown, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'subscribe', resource: 'Subscriber', resourceId: subscriberId, after: data, ipAddress: ip, userAgent: ua }),

  updated: (actor: string, subscriberId: string, before: unknown, after: unknown, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'update', resource: 'Subscriber', resourceId: subscriberId, before, after, ipAddress: ip, userAgent: ua }),

  unsubscribed: (actor: string, subscriberId: string, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'unsubscribe', resource: 'Subscriber', resourceId: subscriberId, ipAddress: ip, userAgent: ua }),

  bounced: (actor: string, subscriberId: string, bounceCount: number, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'bounce', resource: 'Subscriber', resourceId: subscriberId, after: { bounceCount }, ipAddress: ip, userAgent: ua }),
};

/**
 * 설정 변경 감사 로그 헬퍼
 */
export const configAudit = {
  updated: (actor: string, key: string, before: unknown, after: unknown, ip?: string, ua?: string) =>
    auditLog({ actor, action: 'update', resource: 'Config', resourceId: key, before, after, ipAddress: ip, userAgent: ua }),
};

/**
 * 작업 실행 감사 로그 헬퍼
 */
export const jobAudit = {
  started: (actor: string, jobName: string, jobId: string, input: unknown) =>
    auditLog({ actor, action: 'start', resource: 'JobRun', resourceId: jobId, after: { jobName, input } }),

  completed: (actor: string, jobName: string, jobId: string, output: unknown, durationMs: number) =>
    auditLog({ actor, action: 'complete', resource: 'JobRun', resourceId: jobId, after: { jobName, output, durationMs } }),

  failed: (actor: string, jobName: string, jobId: string, error: string, retryCount: number) =>
    auditLog({ actor, action: 'fail', resource: 'JobRun', resourceId: jobId, after: { jobName, error, retryCount } }),
};