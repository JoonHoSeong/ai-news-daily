// =============================================================================
// AI News Daily - Rate Limiting Middleware
// =============================================================================

import { Redis } from 'ioredis';
import { getEnv } from '../config';

let redisClient: Redis | null = null;

function getRedis(): Redis {
  if (!redisClient) {
    const env = getEnv();
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 3) return null; // 재시도 중단
        return Math.min(times * 200, 2000);
      },
      lazyConnect: true,
    });

    redisClient.on('error', (err) => {
      console.error('[RateLimit] Redis connection error:', err.message);
    });
  }
  return redisClient;
}

/**
 * 슬라이딩 윈도우 레이트 리미터
 * @param key 식별자 (예: "ip:192.168.1.1", "api_key:abc123", "user:123")
 * @param limit 최대 요청 수
 * @param windowMs 시간 윈도우 (밀리초)
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetMs: number; retryAfterMs?: number }> {
  const redis = getRedis();
  const now = Date.now();
  const windowSec = Math.ceil(windowMs / 1000);
  const redisKey = `ratelimit:${key}`;

  try {
    // 파이프라인으로 원자적 연산
    const pipeline = redis.pipeline();

    // 1. 만료된 항목 제거
    pipeline.zremrangebyscore(redisKey, 0, now - windowMs);

    // 2. 현재 카운트 조회
    pipeline.zcard(redisKey);

    // 3. 새 요청 추가 (타임스탬프를 score로, 고유값을 member로)
    const member = `${now}-${Math.random().toString(36).slice(2)}`;
    pipeline.zadd(redisKey, now, member);

    // 4. TTL 설정 (윈도우 + 여유)
    pipeline.expire(redisKey, windowSec + 1);

    const results = await pipeline.exec();

    if (!results) {
      throw new Error('Redis pipeline returned null');
    }

    const currentCount = (results[1]?.[1] as number) || 0;
    const allowed = currentCount < limit;
    const remaining = Math.max(0, limit - currentCount);
    const resetMs = now + windowMs;

    // 헤더용 정보 반환
    return {
      allowed,
      remaining,
      resetMs,
      retryAfterMs: allowed ? undefined : windowMs,
    };
  } catch (error) {
    // Redis 장애 시 기본적으로 허용 (fail-open)하지만 로그 남김
    console.error('[RateLimit] Redis error, allowing request:', error);
    return {
      allowed: true,
      remaining: limit,
      resetMs: now + windowMs,
    };
  }
}

/**
 * Express/Next.js 미들웨어용 헬퍼
 */
export function createRateLimiter(
  options: {
    keyGenerator?: (req: Request) => string;
    limit?: number;
    windowMs?: number;
    message?: string;
    statusCode?: number;
  } = {}
) {
  const {
    keyGenerator = (req: Request) => {
      // IP 기반 (프록시 뒤라면 x-forwarded-for 확인)
      const forwarded = req.headers.get('x-forwarded-for');
      const ip = forwarded?.split(',')[0]?.trim() || 'unknown';
      return `ip:${ip}`;
    },
    limit = 100,
    windowMs = 60000, // 1분
    message = 'Too many requests',
    statusCode = 429,
  } = options;

  return async function rateLimitMiddleware(req: Request): Promise<Response | null> {
    const key = keyGenerator(req);
    const result = await rateLimit(key, limit, windowMs);

    const headers = new Headers();
    headers.set('X-RateLimit-Limit', String(limit));
    headers.set('X-RateLimit-Remaining', String(result.remaining));
    headers.set('X-RateLimit-Reset', String(Math.ceil(result.resetMs / 1000)));

    if (!result.allowed) {
      headers.set('Retry-After', String(Math.ceil((result.retryAfterMs || windowMs) / 1000)));
      return new Response(JSON.stringify({ error: message }), {
        status: statusCode,
        headers,
      });
    }

    return null; // 통과
  };
}

/**
 * API 키별 레이트 리미터 (더 엄격)
 */
export async function apiKeyRateLimit(apiKey: string, scopes: string[]): Promise<{ allowed: boolean; remaining: number; resetMs: number }> {
  // 스코프별 기본 제한
  const scopeLimits: Record<string, { limit: number; windowMs: number }> = {
    'collect': { limit: 60, windowMs: 60000 },      // 분당 60회
    'process': { limit: 10, windowMs: 60000 },      // 분당 10회
    'publish': { limit: 5, windowMs: 60000 },       // 분당 5회
    'distribute': { limit: 30, windowMs: 60000 },   // 분당 30회
    'admin': { limit: 100, windowMs: 60000 },       // 분당 100회
    'read': { limit: 200, windowMs: 60000 },        // 분당 200회
  };

  // 가장 엄격한 제한 적용
  let strictestLimit = { limit: 100, windowMs: 60000 };
  for (const scope of scopes) {
    const limit = scopeLimits[scope];
    if (limit && limit.limit < strictestLimit.limit) {
      strictestLimit = limit;
    }
  }

  return rateLimit(`apikey:${apiKey}`, strictestLimit.limit, strictestLimit.windowMs);
}

/**
 * Redis 연결 종료 (그레이스풀 셧다운용)
 */
export async function closeRateLimiter(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
}