// =============================================================================
// AI News Daily - i18n Routing Configuration
// =============================================================================

import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  // 지원하는 로케일
  locales: ['ko', 'en'],

  // 기본 로케일
  defaultLocale: 'ko',

  // 로케일 프리픽스 모드 (모든 URL에 /ko, /en 접두어)
  localePrefix: 'always',
});