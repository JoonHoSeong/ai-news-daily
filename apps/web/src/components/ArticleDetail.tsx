// =============================================================================
// AI News Daily - Article Detail Component
// =============================================================================

'use client';

import { desks, topicKeys, countryTerms } from '@ai-news/shared/news';
import { useState, useEffect } from 'react';
import { ArticleSummary, Perspective, PERSPECTIVE_LABELS } from '@ai-news/shared/types';
import { formatTimeAgo, formatNumber } from '@/lib/utils';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Heart, Share2, MessageSquare, Eye, ExternalLink, ChevronLeft, ChevronRight, Mail, Twitter, Linkedin, Bot, Scale } from 'lucide-react';

interface ArticleDetailProps {
  article: ArticleSummary;
  perspectives?: ArticleSummary[]; // 같은 스토리의 모든 관점 (다중 관점 보도)
  sameDayArticles: ArticleSummary[];
  previousArticle?: ArticleSummary;
  nextArticle?: ArticleSummary;
  locale: 'ko' | 'en';
}

function formatArticleSummary(html: string): string {
  const cleaned = html.replace(/\s*\[\d+\]/g, '').trim();
  if (!cleaned) return '';
  const pCount = (cleaned.match(/<p[\s>]/gi) || []).length;
  if (pCount >= 2) return cleaned;

  // Unwrap a single outer <p>...</p> if present
  const unwrapped = cleaned.replace(/^<p[^>]*>([\s\S]*)<\/p>$/i, '$1').trim();
  // Split into sentences only outside open <strong>...</strong> tags
  const parts = unwrapped.split(/(?<=[.!?])\s+/);
  const sentences: string[] = [];
  let buffer = '';
  let strongDepth = 0;
  for (const part of parts) {
    buffer = buffer ? `${buffer} ${part}` : part;
    strongDepth += (part.match(/<strong\b/gi) || []).length;
    strongDepth -= (part.match(/<\/strong>/gi) || []).length;
    if (strongDepth <= 0) {
      sentences.push(buffer.trim());
      buffer = '';
      strongDepth = 0;
    }
  }
  if (buffer.trim()) sentences.push(buffer.trim());
  if (sentences.length <= 2) return `<p>${unwrapped}</p>`;

  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    paragraphs.push(`<p>${sentences.slice(i, i + 2).join(' ')}</p>`);
  }
  return paragraphs.join('');
}

export function ArticleDetail({ article: initialArticle, perspectives = [], sameDayArticles, previousArticle, nextArticle, locale }: ArticleDetailProps) {
  // 다중 관점 상태: 현재 선택된 관점의 기사 (기본은 전달받은 기사)
  const [activeArticle, setActiveArticle] = useState<ArticleSummary>(initialArticle);

  // 관점 탭 표시 여부: 같은 스토리에 2개 이상의 관점이 있을 때만
  const hasMultiplePerspectives = perspectives.length > 1;

  // 렌더링에서는 항상 activeArticle 사용 (하위 JSX는 article 참조 유지)
  const article = activeArticle;
  const displayTitle = locale === 'en' ? (article.titleEn || article.titleKo) : article.titleKo;
  const secondaryTitle = locale === 'en' ? (article.titleEn ? article.titleKo : undefined) : article.titleEn;
  const displaySummary = locale === 'en' ? (article.summaryEn || article.summaryKo) : article.summaryKo;

  // 공유 URL: SSR에서는 window가 없으므로 클라이언트 마운트 후 계산
  const [shareUrl, setShareUrl] = useState('');
  useEffect(() => {
    setShareUrl(window.location.href);
  }, []);

  const assigned = article.tags.filter(t => t.startsWith('분야/'));
  const sections = desks.flatMap(d => d.topics.filter(t =>
    topicKeys(t).some(key => assigned.includes(key)) ||
    (!assigned.length && t.categories.includes(article.category)) ||
    Object.entries(countryTerms).some(([id, terms]) => t.id === id && terms.some(term => article.titleKo.includes(term)))
  ).map(t => ({ desk: d.id, topic: t })));
  const timeAgo = formatTimeAgo(article.publishedAt, locale);

  const engagementParts = [
    article.engagementLikes && <><Heart className="h-4 w-4" aria-hidden="true" /> {formatNumber(article.engagementLikes)}</>,
    article.engagementRetweets && <><Share2 className="h-4 w-4" aria-hidden="true" /> {formatNumber(article.engagementRetweets)}</>,
    article.engagementViews && <><Eye className="h-4 w-4" aria-hidden="true" /> {formatNumber(article.engagementViews)}</>,
    article.engagementComments && <><MessageSquare className="h-4 w-4" aria-hidden="true" /> {formatNumber(article.engagementComments)}</>,
  ].filter(Boolean);

  const sourceText = article.primarySourceAuthor
    ? `@${article.primarySourceAuthor} · ${engagementParts.join(' · ')}`
    : engagementParts.join(' · ');

  const t = {
    ko: {
      share: '공유',
      copyLink: '링크 복사',
      copied: '복사됨!',
      source: '출처',
      relatedReading: '함께 읽을 글',
      sameDay: '같은 날 다른 소식',
      prevArticle: '이전 소식',
      nextArticle: '다음 소식',
      disclaimer: '* 이 페이지의 요약과 발행은 자동화 에이전트가 수행합니다. 사실 확인은 원문 링크에서 해주세요.',
      subscribeEmail: '이메일로 받아보기',
      subscribeDesc: '매일 아침 AI 소식, 새 AI 인사이트, 매달 1일 월간 주요 뉴스 브리핑을 보내 드려요.',
    },
    en: {
      share: 'Share',
      copyLink: 'Copy Link',
      copied: 'Copied!',
      source: 'Sources',
      relatedReading: 'Related Reading',
      sameDay: 'Other Stories Today',
      prevArticle: 'Previous',
      nextArticle: 'Next',
      disclaimer: '* Summaries and publishing on this page are done by an automated agent. Verify facts at original links.',
      subscribeEmail: 'Get by Email',
      subscribeDesc: 'Daily AI news, new AI Insights, and monthly briefings on the 1st.',
    },
  }[locale];

  return (
    <article className="max-w-3xl mx-auto space-y-8">
      {/* 다중 관점 탭 (차별화 핵심 기능): 사실만 / 진보 시각 / 보수 시각 */}
      {hasMultiplePerspectives && (
        <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3" role="tablist" aria-label="보도 관점 선택">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Scale className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{locale === 'ko' ? '같은 사건, 여러 시각' : 'One Story, Multiple Perspectives'}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {perspectives.map(p => {
              const label = PERSPECTIVE_LABELS[p.perspective];
              const isActive = p.id === activeArticle.id;
              return (
                <button
                  key={p.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveArticle(p)}
                  className={cn(
                    'px-4 py-2 text-sm font-medium rounded-lg transition-all',
                    isActive
                      ? p.perspective === 'PROGRESSIVE'
                        ? 'bg-red-600 text-white shadow-md'
                        : p.perspective === 'CONSERVATIVE'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-gray-700 text-white shadow-md dark:bg-gray-200 dark:text-gray-900'
                      : 'bg-background border border-border text-muted-foreground hover:border-foreground/30'
                  )}
                  title={label.description[locale]}
                >
                  {label[locale]}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {PERSPECTIVE_LABELS[activeArticle.perspective].description[locale]}
            {' · '}
            {locale === 'ko'
              ? '사실은 동일하며, 강조점과 해석 프레임만 다릅니다.'
              : 'Same facts, different emphasis and framing.'}
          </p>
        </div>
      )}

      <nav className="flex flex-wrap gap-2" aria-label={locale === 'ko' ? '관련 분야' : 'Related sections'}>
        {sections.map(({ desk, topic }) => (
          <Link key={topic.id} prefetch={false} href={`/${locale}?desk=${desk}&topic=${topic.id}`}
            className="inline-block rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary hover:underline">
            {topic[locale]}
          </Link>
        ))}
      </nav>

      {/* Title */}
      <header className="space-y-4">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight">
          {displayTitle}
        </h1>
        {secondaryTitle && (
          <p className="text-lg text-muted-foreground/80">{secondaryTitle}</p>
        )}

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <time dateTime={article.publishedAt.toISOString()}>{timeAgo}</time>
          {sourceText && <span>{sourceText}</span>}
          {article.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {article.tags.filter(tag => !tag.startsWith('분야/')).slice(0, 5).map(tag => (
                <span key={tag} className="px-2 py-0.5 text-xs bg-muted rounded text-muted-foreground">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Featured Image */}
      {article.ogImageUrl && (
        <div className="relative aspect-video rounded-xl overflow-hidden bg-muted">
          <Image
            src={article.ogImageUrl}
            alt={displayTitle}
            fill
            className="object-cover"
            priority
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 90vw, 800px"
          />
        </div>
      )}

      {/* Summary/Content */}
      <div className="prose prose-lg prose-primary dark:prose-invert max-w-none space-y-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: formatArticleSummary(displaySummary) }} />

      {/* Sources */}
      {article.sources && article.sources.length > 0 && (
        <section className="space-y-3" aria-labelledby="sources-heading">
          <h2 id="sources-heading" className="text-lg font-semibold flex items-center gap-2">
            <ExternalLink className="h-5 w-5" aria-hidden="true" />
            {t.source} ({article.sources.length})
          </h2>
          <ul className="space-y-2">
            {article.sources.map((source, i) => (
              <li key={i} className="flex items-start gap-3 text-sm">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex-1"
                >
                  {source.title || source.url}
                </a>
                <span className="text-muted-foreground/70">
                  @{source.author} · {source.engagement?.likes ? formatNumber(source.engagement.likes) + '♥' : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Reactions */}
      {article.reactions && article.reactions.length > 0 && (
        <section className="space-y-3" aria-labelledby="reactions-heading">
          <h2 id="reactions-heading" className="text-lg font-semibold flex items-center gap-2">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
            {locale === 'ko' ? '댓글 반응' : 'Reactions'} ({article.reactions.length})
          </h2>
          <ul className="space-y-3">
            {article.reactions.map((reaction, i) => (
              <li key={i} className="p-4 bg-muted/50 rounded-lg border border-border/50">
                <p className="text-muted-foreground/90 italic">"{reaction.text}"</p>
                <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                  <span>@{reaction.authorHandle}</span>
                  <span><Heart className="h-3 w-3 inline" aria-hidden="true" /> {formatNumber(reaction.likes)}</span>
                  {reaction.sourceUrl && (
                    <a href={reaction.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                      <ExternalLink className="h-3 w-3 inline" aria-hidden="true" /> {locale === 'ko' ? '원문 보기' : 'View Original'}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Related Reading */}
      {article.relatedArticles && article.relatedArticles.length > 0 && (
        <section className="space-y-3" aria-labelledby="related-heading">
          <h2 id="related-heading" className="text-lg font-semibold">{t.relatedReading}</h2>
          <ul className="space-y-2">
            {article.relatedArticles.map((related, i) => (
              <li key={i}>
                <a
                  href={related.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg border border-border/50 hover:bg-muted transition-colors"
                >
                  <ExternalLink className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <span className="font-medium">{related.title}</span>
                  <span className="text-xs text-muted-foreground/70">{related.source} · {related.type}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Same Day Articles */}
      {sameDayArticles.length > 0 && (
        <section className="space-y-3" aria-labelledby="same-day-heading">
          <h2 id="same-day-heading" className="text-lg font-semibold">{t.sameDay}</h2>
          <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-4">
            {sameDayArticles.map(other => (
              <Link
                key={other.slug}
                href={`/${locale}/d/${other.slug}`}
                className="flex-shrink-0 w-64 bg-card rounded-xl border border-border p-4 hover:shadow-card-hover transition-shadow"
              >
                <h3 className="font-semibold line-clamp-2 group-hover:text-primary transition-colors mb-2">
                  {locale === 'en' ? (other.titleEn || other.titleKo) : other.titleKo}
                </h3>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {(locale === 'en' ? (other.summaryEn || other.summaryKo) : other.summaryKo)?.replace(/<[^>]+>/g, '').replace(/\s*\[\d+\]/g, '')}
                </p>
                <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <time dateTime={other.publishedAt.toISOString()}>{formatTimeAgo(other.publishedAt, locale)}</time>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Navigation */}
      {(previousArticle || nextArticle) && (
        <nav className="flex items-center justify-between pt-8 border-t border-border/50" aria-label="Article navigation">
          {previousArticle && (
            <Link
              href={`/${locale}/d/${previousArticle.slug}`}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t.prevArticle}</span>
            </Link>
          )}
          {nextArticle && (
            <Link
              href={`/${locale}/d/${nextArticle.slug}`}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>{t.nextArticle}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </nav>
      )}

      {/* Share Buttons */}
      <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-border/50">
        <span className="text-sm font-medium text-muted-foreground">{t.share}</span>
        <button
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-muted hover:bg-muted/80 transition-colors"
          onClick={async () => {
            await navigator.clipboard.writeText(shareUrl || window.location.href);
            alert(t.copied);
          }}
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          <span>{t.copyLink}</span>
        </button>
        <a
          href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(displayTitle)}&url=${encodeURIComponent(shareUrl)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-muted hover:bg-muted/80 transition-colors"
          aria-label="Share on X"
        >
          <Twitter className="h-4 w-4" aria-hidden="true" />
        </a>
        <a
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-muted hover:bg-muted/80 transition-colors"
          aria-label="Share on LinkedIn"
        >
          <Linkedin className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      {/* Disclaimer */}
      <p className="text-sm text-muted-foreground text-center border-t pt-6">{t.disclaimer}</p>

      {/* Email Subscribe CTA */}
      <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="text-center">
          <Mail className="h-10 w-10 text-primary mx-auto mb-2" aria-hidden="true" />
          <h3 className="text-lg font-semibold">{t.subscribeEmail}</h3>
          <p className="text-sm text-muted-foreground">{t.subscribeDesc}</p>
        </div>
        <form action={`/${locale}/api/subscribe`} method="POST" className="max-w-md mx-auto">
          <input type="hidden" name="frequency" value="DAILY" />
          <input type="hidden" name="locale" value={locale} />
          <div className="flex gap-2">
            <input
              type="email"
              name="email"
              placeholder={locale === 'ko' ? '이메일 주소' : 'Email address'}
              required
              className="flex-1 px-4 py-3 rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button type="submit" className="px-6 py-3 bg-primary text-primary-foreground font-medium rounded-lg hover:bg-primary/90 transition-colors">
              {locale === 'ko' ? '구독하기' : 'Subscribe'}
            </button>
          </div>
        </form>
      </section>
    </article>
  );
}