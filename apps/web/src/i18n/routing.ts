// =============================================================================
// AI News Daily - i18n Routing Configuration
// =============================================================================

import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  // 지원하는 로케일
  locales: ['ko', 'en'],

  // 기본 로케일
  defaultLocale: 'ko',

  // 로케일 프리픽스 모드
  localePrefix: 'always',

  // 경로별 로케일 설정 (필요시)
  pathnames: {
    '/': '/',
    '/breaking': '/breaking',
    '/insights': '/insights',
    '/subscribe': '/subscribe',
    '/d/[date]/[sequence]': '/d/[date]/[sequence]',
    '/feed.xml': '/feed.xml',
  },
});