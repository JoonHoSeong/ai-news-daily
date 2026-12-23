// =============================================================================
// AI News Daily - Custom Middleware (Locale Detection)
// next-intl middleware 대신 직접 제어 (리다이렉트 루프 방지)
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';

const LOCALES = ['ko', 'en'];
const DEFAULT_LOCALE = 'ko';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. 루트(/)는 기본 로케일로 영구 리다이렉트 (301: 검색엔진 시그널 통합)
  if (pathname === '/') {
    return NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}`, request.url), 301);
  }

  // 2. 경로의 첫 세그먼트에서 로케일 추출
  const segments = pathname.split('/');
  const maybeLocale = segments[1];
  const locale = LOCALES.includes(maybeLocale) ? maybeLocale : DEFAULT_LOCALE;

  // 3. next-intl 서버 함수가 읽을 헤더 설정
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-next-intl-locale', locale);

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  // 로케일 접두어가 있는 경로 + API + 루트
  matcher: ['/', '/(ko|en)/:path*', '/api/:path*'],
};