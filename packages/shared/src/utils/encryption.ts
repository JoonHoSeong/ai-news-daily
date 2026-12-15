// =============================================================================
// AI News Daily - Encryption Utilities (AES-256-GCM)
// =============================================================================

import { createCipheriv, createDecipheriv, randomBytes, scryptSync, createHash } from 'crypto';
import { getEnv } from '../config';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // GCM 권장 12바이트
const TAG_LENGTH = 16;
const SALT_LENGTH = 16;
const KEY_LENGTH = 32;
const ITERATIONS = 100000;

// 마스터 키에서 파생 키 생성 (PBKDF2)
function deriveKey(masterKey: string, salt: Buffer): Buffer {
  return scryptSync(masterKey, salt, KEY_LENGTH, { N: ITERATIONS });
}

/**
 * 암호화 (AES-256-GCM)
 * 반환 형식: salt:iv:ciphertext:tag (base64url 인코딩)
 */
export function encrypt(plaintext: string, masterKey?: string): string {
  const env = getEnv();
  const key = masterKey || env.ENCRYPTION_KEY;

  if (key.length !== 32 && key.length !== 64) {
    throw new Error('ENCRYPTION_KEY must be 32 bytes (hex) or 64 hex chars');
  }

  const masterKeyBuffer = key.length === 64 ? Buffer.from(key, 'hex') : Buffer.from(key, 'utf8');
  const salt = randomBytes(SALT_LENGTH);
  const derivedKey = deriveKey(masterKeyBuffer.toString('hex'), salt);
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, derivedKey, iv, { authTagLength: TAG_LENGTH });
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  // salt:iv:ciphertext:tag 조합
  return Buffer.concat([salt, iv, ciphertext, tag]).toString('base64url');
}

/**
 * 복호화 (AES-256-GCM)
 */
export function decrypt(ciphertextB64: string, masterKey?: string): string {
  const env = getEnv();
  const key = masterKey || env.ENCRYPTION_KEY;

  if (key.length !== 32 && key.length !== 64) {
    throw new Error('ENCRYPTION_KEY must be 32 bytes (hex) or 64 hex chars');
  }

  const masterKeyBuffer = key.length === 64 ? Buffer.from(key, 'hex') : Buffer.from(key, 'utf8');
  const data = Buffer.from(ciphertextB64, 'base64url');

  if (data.length < SALT_LENGTH + IV_LENGTH + TAG_LENGTH) {
    throw new Error('Invalid ciphertext: too short');
  }

  const salt = data.subarray(0, SALT_LENGTH);
  const iv = data.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const tag = data.subarray(data.length - TAG_LENGTH);
  const ciphertext = data.subarray(SALT_LENGTH + IV_LENGTH, data.length - TAG_LENGTH);

  const derivedKey = deriveKey(masterKeyBuffer.toString('hex'), salt);
  const decipher = createDecipheriv(ALGORITHM, derivedKey, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(tag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}

/**
 * 객체 암호화 (JSON 직렬화 후 암호화)
 */
export function encryptObject<T>(obj: T, masterKey?: string): string {
  return encrypt(JSON.stringify(obj), masterKey);
}

/**
 * 객체 복호화 (복호화 후 JSON 파싱)
 */
export function decryptObject<T>(ciphertextB64: string, masterKey?: string): T {
  const json = decrypt(ciphertextB64, masterKey);
  return JSON.parse(json) as T;
}

/**
 * 해시 생성 (비밀번호 등 단방향용 - Argon2id 권장하지만 Node.js 내장 사용)
 * 실제 운영환경에서는 @node-rs/argon2 사용 권장
 */
export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = randomBytes(SALT_LENGTH).toString('hex');
  const hash = createHash('sha256').update(password + salt).digest('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const computedHash = createHash('sha256').update(password + salt).digest('hex');
  return hash === computedHash;
}

/**
 * 결정론적 해시 (캐시 키, 중복 제거용)
 */
export function deterministicHash(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

/**
 * HMAC 서명 (웹훅 검증용)
 */
export function hmacSign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

export function hmacVerify(payload: string, signature: string, secret: string): boolean {
  const expected = hmacSign(payload, secret);
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

// crypto 모듈에서 createHmac, timingSafeEqual 가져오기
import { createHmac, timingSafeEqual } from 'crypto';