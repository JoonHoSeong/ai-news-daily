// =============================================================================
// AI News Daily - Footer Component
// =============================================================================

import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Mail, Twitter, Github, Rss, Scale, Heart, Bot, Chrome } from 'lucide-react';

interface FooterProps {
  locale: 'ko' | 'en';
}

const footerLinks = {
  ko: {
    product: [
      { href: '/ko', label: '홈' },
      { href: '/ko/breaking', label: '실시간 속보' },
      { href: '/ko/insights', label: 'AI 인사이트' },
      { href: '/ko/feed.xml', label: 'RSS 피드' },
    ],
    distribution: [
      { href: '/ko/subscribe', label: '이메일 구독', icon: Mail },
      { href: 'https://slack.com', label: '슬랙 봇', external: true, icon: Bot },
      { href: 'https://discord.com', label: '디스코드', external: true, icon: Bot },
      { href: 'https://chrome.google.com', label: '크롬 새 탭', external: true, icon: Chrome },
    ],
    legal: [
      { href: '/ko/privacy', label: '개인정보 처리방침' },
      { href: '/ko/terms', label: '이용약관' },
      { href: '/ko/advertise', label: '광고 문의' },
    ],
    social: [
      { href: 'https://twitter.com/ai_news_daily', label: 'X (Twitter)', icon: Twitter, external: true },
      { href: 'https://github.com/ai-news-daily', label: 'GitHub', icon: Github, external: true },
      { href: '/ko/feed.xml', label: 'RSS', icon: Rss },
    ],
  },
  en: {
    product: [
      { href: '/en', label: 'Home' },
      { href: '/en/breaking', label: 'Breaking News' },
      { href: '/en/insights', label: 'AI Insights' },
      { href: '/en/feed.xml', label: 'RSS Feed' },
    ],
    distribution: [
      { href: '/en/subscribe', label: 'Email Subscribe', icon: Mail },
      { href: 'https://slack.com', label: 'Slack Bot', external: true, icon: Bot },
      { href: 'https://discord.com', label: 'Discord', external: true, icon: Bot },
      { href: 'https://chrome.google.com', label: 'Chrome New Tab', external: true, icon: Chrome },
    ],
    legal: [
      { href: '/en/privacy', label: 'Privacy Policy' },
      { href: '/en/terms', label: 'Terms of Service' },
      { href: '/en/advertise', label: 'Advertise' },
    ],
    social: [
      { href: 'https://twitter.com/ai_news_daily', label: 'X (Twitter)', icon: Twitter, external: true },
      { href: 'https://github.com/ai-news-daily', label: 'GitHub', icon: Github, external: true },
      { href: '/en/feed.xml', label: 'RSS', icon: Rss },
    ],
  },
};

const disclaimer = {
  ko: '* 이 페이지의 요약과 발행은 자동화 에이전트가 수행합니다. 사실 확인은 각 소식의 원문 링크에서 해주세요.',
  en: '* Summaries and publishing on this page are done by an automated agent. Verify facts at each story\'s original links.',
};

export function Footer({ locale }: FooterProps) {
  const t = footerLinks[locale];
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border/50 bg-muted/30" role="contentinfo">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="lg:col-span-1 space-y-4">
            <Link href={`/${locale}`} className="flex items-center gap-2" aria-label="AI News Daily Home">
              <svg className="h-8 w-8 text-primary" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <rect width="32" height="32" rx="8" className="fill-primary"/>
                <path d="M8 12h16M8 16h12M8 20h8" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
              </svg>
              <span className="font-bold text-xl tracking-tight">AI News Daily</span>
            </Link>
            <p className="text-sm text-muted-foreground">
              {locale === 'ko'
                ? '뉴스가 되기 전에, 타임라인에서 먼저 만나는 AI 소식'
                : 'AI news on the timeline, before it becomes news'}
            </p>
            <p className="text-xs text-muted-foreground/70">
              {disclaimer[locale]}
            </p>
          </div>

          {/* Product Links */}
          <nav aria-label={locale === 'ko' ? '제품' : 'Product'}>
            <h3 className="font-semibold mb-4">{locale === 'ko' ? '제품' : 'Product'}</h3>
            <ul className="space-y-2">
              {t.product.map(link => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Distribution */}
          <nav aria-label={locale === 'ko' ? '구독 채널' : 'Distribution'}>
            <h3 className="font-semibold mb-4">{locale === 'ko' ? '구독 채널' : 'Distribution'}</h3>
            <ul className="space-y-2">
              {t.distribution.map(link => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target={link.external ? '_blank' : undefined}
                    rel={link.external ? 'noopener noreferrer' : undefined}
                    className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.icon && <link.icon className="h-4 w-4" aria-hidden="true" />}
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Legal & Social */}
          <div className="space-y-6">
            <nav aria-label={locale === 'ko' ? '법적 고지' : 'Legal'}>
              <h3 className="font-semibold mb-4">{locale === 'ko' ? '법적 고지' : 'Legal'}</h3>
              <ul className="space-y-2">
                {t.legal.map(link => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label={locale === 'ko' ? '소셜' : 'Social'}>
              <h3 className="font-semibold mb-4">{locale === 'ko' ? '소셜' : 'Social'}</h3>
              <ul className="flex gap-4">
                {t.social.map(link => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      target={link.external ? '_blank' : undefined}
                      rel={link.external ? 'noopener noreferrer' : undefined}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={link.label}
                    >
                      {link.icon && <link.icon className="h-5 w-5" aria-hidden="true" />}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-border/50 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            © {currentYear} AI News Daily. {locale === 'ko' ? '모든 권리 보유.' : 'All rights reserved.'}
          </p>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === 'ko' ? '자동화 에이전트 발행' : 'Published by automated agent'}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
              Made with care
            </span>
            <span className="flex items-center gap-1">
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === 'ko' ? '투자 권유 아님' : 'Not investment advice'}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}