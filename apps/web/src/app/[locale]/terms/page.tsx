import type { Metadata } from 'next';
import { publicSite } from '@ai-news/shared/public-site';

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale = params.locale === 'en' ? 'en' : 'ko';
  const title = locale === 'ko' ? '이용약관' : 'Terms of Service';
  const description = locale === 'ko'
    ? 'AI 뉴스 데일리 서비스 이용약관 및 저작권·면책 안내입니다.'
    : 'Terms of service, attribution, and disclaimer for AI News Daily.';

  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/terms`,
      languages: {
        ko: '/ko/terms',
        en: '/en/terms',
        'x-default': '/ko/terms',
      },
    },
    openGraph: {
      type: 'website',
      url: `${publicSite}/${locale}/terms`,
      title,
      description,
      locale: locale === 'en' ? 'en_US' : 'ko_KR',
    },
  };
}

export default function TermsPage({ params }: { params: { locale: string } }) {
  const isEn = params.locale === 'en';

  if (isEn) {
    return (
      <article className="mx-auto max-w-3xl space-y-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">Effective date: December 2026</p>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">1. Service Scope</h2>
          <p className="text-muted-foreground leading-relaxed">
            AI News Daily provides external links to news publishers and AI-authored briefings based on open-access papers, open-source repositories, and official public-domain releases.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">2. Copyright and Attribution</h2>
          <p className="text-muted-foreground leading-relaxed">
            All linked articles belong to their respective publishers and rights holders. Readers should consult the original source for updates and corrections.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">3. Disclaimer</h2>
          <p className="text-muted-foreground leading-relaxed">
            Automated summaries are provided for informational purposes only and do not constitute legal, medical, or investment advice.
          </p>
        </section>
      </article>
    );
  }

  return (
    <article className="mx-auto max-w-3xl space-y-6 py-8">
      <h1 className="text-3xl font-bold tracking-tight">이용약관</h1>
      <p className="text-sm text-muted-foreground">시행일: 2026년 12월</p>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">1. 서비스 내용</h2>
        <p className="text-muted-foreground leading-relaxed">
          AI 뉴스 데일리는 국내외 언론사 원문 링크 안내와 함께, arXiv 논문·GitHub 오픈소스·정부 및 공공기관 공개자료를 바탕으로 한 AI 기자 브리핑을 제공합니다.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">2. 저작권 및 출처</h2>
        <p className="text-muted-foreground leading-relaxed">
          외부 링크로 연결되는 모든 기사의 저작권은 각 언론사 및 원저작자에게 있으며, 최신 내용과 정정 사항은 원문에서 확인하시기 바랍니다.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">3. 면책 고지</h2>
        <p className="text-muted-foreground leading-relaxed">
          본 서비스의 AI 작성 요약은 정보 제공을 목적으로 하며, 법률·의료·투자 자문이나 권유를 구성하지 않습니다.
        </p>
      </section>
    </article>
  );
}
