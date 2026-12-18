// =============================================================================
// AI News Daily - Configuration
// =============================================================================

import { z } from 'zod';

// 빈 문자열을 undefined로 변환 (선택 항목의 "" 입력 허용)
const emptyToUndefined = z.preprocess(
  val => (val === '' ? undefined : val),
  z.string().optional()
);

const optionalUrl = z.preprocess(
  val => (val === '' ? undefined : val),
  z.string().url().optional()
);

export const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url(),

  // Redis (워커 전용 — 웹앱은 미사용, 프로덕션에서는 Upstash 등 주입)
  REDIS_URL: emptyToUndefined,

  // LLM (OpenAI 호환 API - OpenAI, LiteLLM Gateway, Ollama 등)
  OPENAI_API_KEY: z.string().min(1),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  // LiteLLM Gateway / 로컬 모델용 base URL (미설정 시 api.openai.com)
  OPENAI_BASE_URL: z.string().url().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default('claude-3-5-haiku-20241022'),

  // X/Twitter API
  X_API_KEY: z.string().optional(),
  X_API_SECRET: z.string().optional(),
  X_ACCESS_TOKEN: z.string().optional(),
  X_ACCESS_SECRET: z.string().optional(),
  X_BEARER_TOKEN: z.string().optional(),

  // YouTube API
  YOUTUBE_API_KEY: z.string().optional(),

  // Email (Resend)
  RESEND_API_KEY: emptyToUndefined,
  EMAIL_FROM: z.string().email().default('noreply@ailetter.ai.kr'),

  // Slack
  SLACK_BOT_TOKEN: z.string().optional(),
  SLACK_SIGNING_SECRET: z.string().optional(),
  SLACK_CHANNEL_DAILY: z.string().optional(),
  SLACK_CHANNEL_BREAKING: z.string().optional(),

  // Discord
  DISCORD_BOT_TOKEN: z.string().optional(),
  DISCORD_CHANNEL_DAILY: z.string().optional(),
  DISCORD_CHANNEL_BREAKING: z.string().optional(),

  // Chrome Extension
  CHROME_EXTENSION_ID: z.string().optional(),

  // App
  APP_URL: z.string().url().default('https://ailetter.ai.kr'),
  APP_NAME: z.string().default('AI News Daily'),
  DEFAULT_LOCALE: z.enum(['ko', 'en']).default('ko'),
  TIMEZONE: z.string().default('Asia/Seoul'),

  // Security
  JWT_SECRET: z.string().min(32),
  ENCRYPTION_KEY: z.string().length(32),
  API_KEY_PREFIX: z.string().default('and_'),

  // Monitoring
  SENTRY_DSN: optionalUrl,
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // Feature Flags
  ENABLE_BREAKING: z.coerce.boolean().default(true),
  ENABLE_INSIGHTS: z.coerce.boolean().default(false),
  ENABLE_CHROME_EXT: z.coerce.boolean().default(false),

  // Meilisearch (Optional)
  MEILI_HOST: optionalUrl,
  MEILI_MASTER_KEY: emptyToUndefined,
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    console.error('❌ Invalid environment variables:');
    for (const [field, messages] of Object.entries(errors)) {
      console.error(`  ${field}: ${messages.join(', ')}`);
    }
    throw new Error('Invalid environment configuration. Check .env file.');
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}