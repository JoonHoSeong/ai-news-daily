// =============================================================================
// AI News Daily - Header Component
// =============================================================================

'use client';

import { useTheme } from './ThemeProvider';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { desks } from '@ai-news/shared/news';
import { Sun, Moon, Monitor, Mail, MessageSquare, Bot, Chrome } from 'lucide-react';

interface HeaderProps {
  locale: 'ko' | 'en';
}

const navLinks = [
  { href: '', label: { ko: '홈', en: 'Home' } },
  { href: '/breaking', label: { ko: '실시간', en: 'Live' } },
  { href: '?tab=ai', label: { ko: 'AI 기자', en: 'AI Reporter' } },
  { href: '/subscribe', label: { ko: '구독', en: 'Subscribe' } },
];

const distributionLinks = [
  { href: '/subscribe', label: { ko: '이메일 구독', en: 'Email' }, icon: Mail },
  { href: 'https://slack.com', label: { ko: '슬랙 봇', en: 'Slack' }, icon: MessageSquare, external: true },
  { href: 'https://discord.com', label: { ko: '디스코드', en: 'Discord' }, icon: Bot, external: true },
  { href: 'https://chrome.google.com', label: { ko: '크롬 새 탭', en: 'Chrome' }, icon: Chrome, external: true },
];

export function Header({ locale }: HeaderProps) {
  const [open, setOpen] = useState(false);
  const { theme, setTheme, resolvedTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/50 bg-background/80 backdrop-blur-sm" role="banner">
      <nav className="mx-auto max-w-7xl px-4" aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <Link href={`/${locale}`} className="flex items-center gap-2" aria-label="AI News Daily Home">
              <svg className="h-8 w-8 text-primary" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <rect width="32" height="32" rx="8" className="fill-primary"/>
                <path d="M8 12h16M8 16h12M8 20h8" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
              </svg>
              <span className="font-bold text-xl tracking-tight">AI News Daily</span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex md:items-center md:gap-6">
            {navLinks.map(link => (
              <Link
                key={link.href}
                href={`/${locale}${link.href}`}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label[locale]}
              </Link>
            ))}

            {/* Distribution Channels */}
            <div className="flex items-center gap-2 ml-4 border-l border-border pl-4">
              {distributionLinks.map(item => {
                const resolvedHref = item.external ? item.href : `/${locale}${item.href}`;
                return (
                  <a
                    key={item.label.ko}
                    href={resolvedHref}
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noopener noreferrer' : undefined}
                    className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={item.label[locale]}
                  >
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{item.label[locale]}</span>
                  </a>
                );
              })}
            </div>

            {/* Theme Toggle */}
            <button
              onClick={() => {
                const themes: ('light' | 'dark' | 'system')[] = ['light', 'dark', 'system'];
                const currentIndex = themes.indexOf(theme);
                setTheme(themes[(currentIndex + 1) % themes.length]);
              }}
              className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              aria-label={theme === 'system' ? (resolvedTheme === 'dark' ? '라이트 모드' : '다크 모드') : theme === 'dark' ? '시스템 모드' : '다크 모드'}
              title={theme === 'system' ? '시스템 테마' : theme === 'dark' ? '다크 모드' : '라이트 모드'}
            >
              {theme === 'system' && <Monitor className="h-5 w-5" aria-hidden="true" />}
              {theme === 'light' && <Sun className="h-5 w-5" aria-hidden="true" />}
              {theme === 'dark' && <Moon className="h-5 w-5" aria-hidden="true" />}
            </button>

            {/* Locale Toggle */}
            <Link
              href={locale === 'ko' ? '/en' : '/ko'}
              className="px-3 py-1.5 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {locale === 'ko' ? 'EN' : 'KO'}
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            aria-label="메뉴 열기"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      <div hidden={!open} onClick={() => setOpen(false)} className="md:hidden border-t border-border/50 bg-background/95 backdrop-blur-sm" role="navigation" aria-label="Mobile navigation">
        <div className="mx-auto max-w-7xl px-4 py-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {navLinks.map(link => (
              <Link
                key={link.href}
                href={`/${locale}${link.href}`}
                className="px-3 py-1.5 text-sm font-medium rounded-lg bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
              >
                {link.label[locale]}
              </Link>
            ))}
          </div>

          <div className="pt-4 border-t border-border/50">
            <p className="text-xs font-medium text-muted-foreground mb-2">{locale === 'ko' ? '구독 채널' : 'Subscribe'}</p>
            <div className="flex flex-wrap gap-2">
              {distributionLinks.map(item => {
                const resolvedHref = item.external ? item.href : `/${locale}${item.href}`;
                return (
                  <a
                    key={item.label.ko}
                    href={resolvedHref}
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noopener noreferrer' : undefined}
                    className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                  >
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label[locale]}</span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <Suspense><Sections locale={locale} /></Suspense>
    </header>
  );
}
function Sections({ locale }: HeaderProps) {
  const params = useSearchParams();
  const home = '/' + locale;
  const active = usePathname() === home;
  const isAiTab = params.get('tab') === 'ai';
  const desk = active && desks.find(d => d.id === params.get('desk'));
  const tabSuffix = isAiTab ? 'tab=ai' : '';
  const buildHref = (deskId?: string, topicId?: string) => {
    const query = [deskId ? 'desk=' + deskId : '', topicId ? 'topic=' + topicId : '', tabSuffix].filter(Boolean).join('&');
    return query ? home + '?' + query : home;
  };
  return (
    <nav className="mx-auto max-w-7xl px-4" aria-label={locale === 'ko' ? '분야별 뉴스' : 'Sections'}>
      <div className="flex flex-wrap gap-x-5 text-sm font-bold md:text-base">
        <Link className="border-b-2 border-transparent py-2 aria-[current=page]:border-primary" href={buildHref()}
          aria-current={active && !desk ? 'page' : undefined}>{locale === 'ko' ? '최신' : 'Latest'}</Link>
        {desks.map(d => (
          <Link key={d.id} href={buildHref(d.id)} prefetch={false}
            aria-current={desk === d ? 'page' : undefined}
            className="border-b-2 border-transparent py-2 hover:text-primary aria-[current=page]:border-primary aria-[current=page]:text-primary">
            {d[locale]}
          </Link>
        ))}
      </div>
      {desk && <div className="flex flex-wrap gap-x-5 border-t py-2 text-sm">
        {[{ id: '', ko: '전체', en: 'All' }, ...desk.topics].map(t => (
          <Link key={t.id} prefetch={false}
            href={buildHref(desk.id, t.id || undefined)}
            aria-current={(params.get('topic') || '') === t.id ? 'page' : undefined}
            className="py-1 text-muted-foreground hover:text-primary aria-[current=page]:font-bold aria-[current=page]:text-primary">
            {t[locale]}
          </Link>
        ))}
      </div>}
    </nav>
  );
}
