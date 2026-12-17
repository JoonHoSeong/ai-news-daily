// =============================================================================
// AI News Daily - i18n Request Helpers
// =============================================================================

import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing';

// 메시지를 정적으로 import (빌드 시 번들링)
import koMessages from '../messages/ko.json';
import enMessages from '../messages/en.json';

const messages = {
  ko: koMessages,
  en: enMessages,
} as const;

export default getRequestConfig(async ({ requestLocale }) => {
  // 요청된 로케일 검증 (routing.locales에 없는 경우 기본값 사용)
  const locale = await requestLocale;
  const validLocale = routing.locales.includes(locale as any) ? locale : routing.defaultLocale;

  return {
    locale: validLocale,
    messages: messages[validLocale as keyof typeof messages],
  };
});
