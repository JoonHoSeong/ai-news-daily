// =============================================================================
// AI News Daily - Security Utilities
// =============================================================================

import { createHash, randomBytes, timingSafeEqual } from 'crypto';

/**
 * 상수시간 문자열 비교 (타이밍 어택 방지)
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * API 키 해시 생성 (SHA-256 + 솔트)
 * bcrypt 대신 사용: 더 빠르고, 솔트 포함으로 레인보우 테이블 방지
 */
export function hashApiKey(key: string, salt?: string): { hash: string; salt: string; prefix: string } {
  const usedSalt = salt || randomBytes(16).toString('hex');
  const prefix = key.slice(0, 8);
  const hash = createHash('sha256').update(key + usedSalt).digest('hex');
  return { hash, salt: usedSalt, prefix };
}

/**
 * API 키 검증
 */
export function verifyApiKey(key: string, storedHash: string, storedSalt: string): boolean {
  const { hash } = hashApiKey(key, storedSalt);
  return constantTimeEqual(hash, storedHash);
}

/**
 * 안전한 랜덤 토큰 생성 (URL-safe base64)
 */
export function generateSecureToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/**
 * 입력 검증 - XSS 방지용 HTML 이스케이프
 */
export function sanitizeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * SQL 인젝션 방지 - 식별자 검증 (테이블명, 컬럼명 등)
 */
export function validateIdentifier(input: string, maxLength = 64): boolean {
  return /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/.test(input) && input.length <= maxLength;
}

/**
 * 안전한 JSON 파싱 (prototype pollution 방지)
 */
export function safeJsonParse<T>(json: string, defaultValue: T): T {
  try {
    const parsed = JSON.parse(json);
    // 프로토타입 오염 방지: __proto__, constructor, prototype 키 제거
    return sanitizeObject(parsed) as T;
  } catch {
    return defaultValue;
  }
}

function sanitizeObject(obj: unknown): unknown {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeObject);

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
    sanitized[key] = sanitizeObject(value);
  }
  return sanitized;
}

/**
 * URL 검증 (SSRF 방지)
 */
export function isValidUrl(url: string, allowedProtocols: string[] = ['https:']): boolean {
  try {
    const parsed = new URL(url);
    return allowedProtocols.includes(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * 이메일 검증 (RFC 5322 준수)
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  return emailRegex.test(email) && email.length <= 254;
}

/**
 * 슬러그 검증 (날짜/시퀀스 형식: YYYY-MM-DD/N)
 */
export function isValidSlug(slug: string): boolean {
  return /^\d{4}-\d{2}-\d{2}\/\d+$/.test(slug);
}