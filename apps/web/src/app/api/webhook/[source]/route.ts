// =============================================================================
// AI News Daily - Webhook Handlers
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getEnv } from '@ai-news/shared/config';
import { hmacVerify } from '@ai-news/shared/utils/encryption';
import { auditLog } from '@ai-news/shared/services/audit';

export async function POST(
  request: NextRequest,
  { params }: { params: { source: string } }
) {
  const source = params.source;
  const env = getEnv();

  try {
    const body = await request.text();
    const signature = request.headers.get('x-signature') || request.headers.get('x-hub-signature-256');

    // 소스별 검증
    switch (source) {
      case 'x':
        if (!verifyXWebhook(body, signature)) {
          return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
        }
        break;
      case 'youtube':
        if (!verifyYouTubeWebhook(request)) {
          return NextResponse.json({ error: 'Invalid challenge' }, { status: 401 });
        }
        break;
      case 'rss':
        // RSS 웹훅은 보통 인증 없음 (신뢰할 수 있는 소스만 등록)
        break;
      default:
        return NextResponse.json({ error: 'Unknown source' }, { status: 400 });
    }

    // 감사 로그
    await auditLog({
      actor: 'webhook',
      action: 'receive',
      resource: 'Webhook',
      resourceId: source,
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });

    // 큐에 수집 작업 추가 (BullMQ)
    // await collectionQueue.add('process-webhook', { source, body });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(`[Webhook:${source}] Error:`, error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// X 웹훅 검증 (Account Activity API)
function verifyXWebhook(body: string, signature: string | null): boolean {
  const env = getEnv();
  if (!signature || !env.X_API_SECRET) return false;
  return hmacVerify(body, signature.replace('sha256=', ''), env.X_API_SECRET);
}

// YouTube PubSubHubbub 검증
function verifyYouTubeWebhook(request: NextRequest): boolean {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get('hub.mode');
  const challenge = searchParams.get('hub.challenge');
  const verifyToken = searchParams.get('hub.verify_token');

  // 구독 확인 요청인 경우 챌린지 반환
  if (mode === 'subscribe' && challenge) {
    return true; // GET 요청에서 챌린지 반환 처리 필요
  }

  // 알림인 경우 verify_token 확인
  const env = getEnv();
  return verifyToken === env.YOUTUBE_API_KEY; // 실제로는 별도 verify token 사용
}

// GET for YouTube subscription verification
export async function GET(request: NextRequest, { params }: { params: { source: string } }) {
  if (params.source !== 'youtube') {
    return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get('hub.mode');
  const challenge = searchParams.get('hub.challenge');
  const verifyToken = searchParams.get('hub.verify_token');

  const env = getEnv();

  if (mode === 'subscribe' && challenge && verifyToken === env.YOUTUBE_API_KEY) {
    return new NextResponse(challenge, {
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  return NextResponse.json({ error: 'Invalid verification' }, { status: 403 });
}