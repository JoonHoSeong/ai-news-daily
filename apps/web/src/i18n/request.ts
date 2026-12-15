// =============================================================================
// AI News Daily - i18n Request Helpers
// =============================================================================

import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  // 요청된 로케일 검증 (routing.locales에 없는 경우 기본값 사용)
  const locale = await requestLocale;
  const validLocale = routing.locales.includes(locale as any) ? locale : routing.defaultLocale;

  return {
    locale: validLocale,
    messages: (await import(`../messages/${validLocale}.json`)).default,
  };
});