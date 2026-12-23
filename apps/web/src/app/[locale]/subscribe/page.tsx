// /subscribe — 이메일 구독 전용 페이지
import { Metadata } from 'next';
import { publicSite } from '@ai-news/shared/public-site';
import { EmailSubscribe } from '@/components/EmailSubscribe';

export async function generateMetadata({ params }: { params: { locale: string } }): Promise<Metadata> {
  const locale = params.locale === 'en' ? 'en' : 'ko';
  const title = locale === 'ko' ? '구독' : 'Subscribe';
  const description = locale === 'ko'
    ? '매일 아침 AI 뉴스를 이메일로 받아보세요.'
    : 'Get daily AI news in your inbox every morning.';

  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/subscribe`,
      languages: {
        ko: '/ko/subscribe',
        en: '/en/subscribe',
        'x-default': '/ko/subscribe',
      },
    },
    openGraph: {
      type: 'website',
      url: `${publicSite}/${locale}/subscribe`,
      title,
      description,
      locale: locale === 'en' ? 'en_US' : 'ko_KR',
    },
  };
}

export default function SubscribePage({ params }: { params: { locale: string } }) {
  const locale = params.locale as 'ko' | 'en';
  const t = (ko: string, en: string) => (locale === 'ko' ? ko : en);

  return (
    <div className="max-w-2xl mx-auto py-12 space-y-8">
      <header className="space-y-3 text-center">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          {t('구독하기', 'Subscribe')}
        </h1>
        <p className="text-muted-foreground">
          {t(
            '매일 아침 엄선된 AI 뉴스를 이메일로 받아보세요. 스팸 없이, 언제든 해지 가능합니다.',
            'Get curated AI news in your inbox every morning. No spam, unsubscribe anytime.'
          )}
        </p>
      </header>
      <EmailSubscribe locale={locale} variant="card" />
      <p className="text-xs text-muted-foreground text-center">
        {t(
          '* 요약과 발행은 자동화 에이전트가 수행합니다.',
          '* Summaries and publishing are done by an automated agent.'
        )}
      </p>
    </div>
  );
}
