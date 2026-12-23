import type { Metadata } from 'next';
import { publicSite } from '@ai-news/shared/public-site';

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale = params.locale === 'en' ? 'en' : 'ko';
  const title = locale === 'ko' ? '개인정보 처리방침' : 'Privacy Policy';
  const description = locale === 'ko'
    ? 'AI 뉴스 데일리의 개인정보 수집 및 이용에 관한 안내입니다.'
    : 'Privacy policy describing how AI News Daily handles subscriber and visitor data.';

  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/privacy`,
      languages: {
        ko: '/ko/privacy',
        en: '/en/privacy',
        'x-default': '/ko/privacy',
      },
    },
    openGraph: {
      type: 'website',
      url: `${publicSite}/${locale}/privacy`,
      title,
      description,
      locale: locale === 'en' ? 'en_US' : 'ko_KR',
    },
  };
}

export default function PrivacyPage({ params }: { params: { locale: string } }) {
  const isEn = params.locale === 'en';

  if (isEn) {
    return (
      <article className="mx-auto max-w-3xl space-y-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Effective date: December 2026</p>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">1. Information We Collect</h2>
          <p className="text-muted-foreground leading-relaxed">
            AI News Daily can be browsed without registration. If you choose to subscribe to our email newsletter, we collect only your email address, language preference, and delivery frequency settings.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">2. How We Use Information</h2>
          <p className="text-muted-foreground leading-relaxed">
            Collected email addresses are used strictly to send requested news briefings and are never sold or shared with third-party advertisers.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">3. Retention and Deletion</h2>
          <p className="text-muted-foreground leading-relaxed">
            You may unsubscribe at any time, after which your subscription record is promptly removed.
          </p>
        </section>
      </article>
    );
  }

  return (
    <article className="mx-auto max-w-3xl space-y-6 py-8">
      <h1 className="text-3xl font-bold tracking-tight">개인정보 처리방침</h1>
      <p className="text-sm text-muted-foreground">시행일: 2026년 12월</p>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">1. 수집하는 개인정보 항목</h2>
        <p className="text-muted-foreground leading-relaxed">
          AI 뉴스 데일리는 별도의 회원가입 없이 열람할 수 있습니다. 이메일 뉴스레터를 구독하시는 경우에 한해 이메일 주소, 선호 언어, 발송 주기 설정을 수집합니다.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">2. 개인정보의 이용 목적</h2>
        <p className="text-muted-foreground leading-relaxed">
          수집된 이메일 주소는 구독자가 요청한 뉴스 브리핑 발송 목적으로만 사용되며, 제3자에게 판매하거나 광고 목적으로 제공하지 않습니다.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">3. 보유 기간 및 파기</h2>
        <p className="text-muted-foreground leading-relaxed">
          구독자는 언제든지 구독을 해지할 수 있으며, 해지 요청 시 해당 이메일 정보는 지체 없이 파기됩니다.
        </p>
      </section>
    </article>
  );
}
