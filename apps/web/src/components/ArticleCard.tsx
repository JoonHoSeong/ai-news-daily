// =============================================================================
// AI News Daily - Article Card Component
// =============================================================================

'use client';

import { articleTopic } from '@ai-news/shared/news';
import { ArticleSummary, Category } from '@ai-news/shared/types';
import { CATEGORY_CONFIGS } from '@ai-news/shared/types';
import { formatTimeAgo, formatNumber } from '@/lib/utils';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { ExternalLink, Share2, MessageSquare, Heart, Eye, Scale } from 'lucide-react';

interface ArticleCardProps {
  article: ArticleSummary;
  variant?: 'default' | 'featured' | 'compact' | 'youtube' | 'market';
  showCategory?: boolean;
  locale: 'ko' | 'en';
}

export function ArticleCard({ article, variant = 'default', showCategory = true, locale }: ArticleCardProps) {
  const config = article.category ? CATEGORY_CONFIGS[article.category] : null;
  const timeAgo = formatTimeAgo(article.publishedAt, locale);
  const displayTitle = locale === 'en' ? (article.titleEn || article.titleKo) : article.titleKo;
  const displaySummary = (locale === 'en' ? (article.summaryEn || article.summaryKo) : article.summaryKo)
    ?.replace(/<[^>]+>/g, '')
    .replace(/\s*\[\d+\]/g, '');

  const engagementParts = [];
  if (article.engagementLikes) engagementParts.push(<><Heart className="h-3.5 w-3.5" aria-hidden="true" /> {formatNumber(article.engagementLikes)}</>);
  if (article.engagementRetweets) engagementParts.push(<><Share2 className="h-3.5 w-3.5" aria-hidden="true" /> {formatNumber(article.engagementRetweets)}</>);
  if (article.engagementViews) engagementParts.push(<><Eye className="h-3.5 w-3.5" aria-hidden="true" /> {formatNumber(article.engagementViews)}</>);

  const sourceText = article.primarySourceAuthor
    ? `@${article.primarySourceAuthor} · ${engagementParts.map((p, i) => (i > 0 ? ' · ' : '')).join('')}`
    : engagementParts.join(' · ');

  // YouTube Variant (세로형 카드: 썸네일 상단 16:9)
  if (variant === 'youtube') {
    return (
      <article className="group relative bg-card rounded-xl border border-border overflow-hidden transition-shadow hover:shadow-card-hover">
        <div className="relative aspect-video bg-muted">
          {article.ogImageUrl ? (
            <Image
              src={article.ogImageUrl}
              alt=""
              fill
              className="object-cover transition-transform group-hover:scale-105"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-3xl text-muted-foreground/40" aria-hidden="true">▶</span>
            </div>
          )}
          <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-2 py-1 rounded">
            {article.engagementViews ? formatNumber(article.engagementViews) : '0'} 조회
          </div>
        </div>
        <div className="p-4 space-y-2">
          {showCategory && config && (
            <span className="inline-block px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded-full">
              {articleTopic(article.tags)?.[locale] ?? config.label[locale]}
            </span>
          )}
          <h3 className="font-semibold line-clamp-2 group-hover:text-primary transition-colors">
            <a href={`/${locale}/d/${article.slug}`}>{displayTitle}</a>
          </h3>
          <p className="text-sm text-muted-foreground line-clamp-2">{displaySummary}</p>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <time dateTime={article.publishedAt.toISOString()}>{timeAgo}</time>
            {sourceText && <span className="truncate">{sourceText}</span>}
          </div>
        </div>
      </article>
    );
  }

  // Market Variant
  if (variant === 'market') {
    return (
      <article className="group p-4 bg-card rounded-xl border border-border transition-shadow hover:shadow-card-hover">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            {showCategory && config && (
              <span className="inline-block px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 rounded-full mb-2">
                {articleTopic(article.tags)?.[locale] ?? config.label[locale]}
              </span>
            )}
            <h3 className="font-semibold line-clamp-2 group-hover:text-primary transition-colors">
              <a href={`/${locale}/d/${article.slug}`}>{displayTitle}</a>
            </h3>
            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{displaySummary}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {article.tags.filter(tag => !tag.startsWith('분야/')).slice(0, 3).map(tag => (
                <span key={tag} className="px-2 py-0.5 bg-muted rounded">{tag}</span>
              ))}
            </div>
          </div>
          {article.ogImageUrl && (
            <Image src={article.ogImageUrl} alt="" width={120} height={90} className="rounded-lg object-cover flex-shrink-0" />
          )}
        </div>
        <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
          <time dateTime={article.publishedAt.toISOString()}>{timeAgo}</time>
          {sourceText && <span>{sourceText}</span>}
          {article.ticker && article.changePercent !== undefined && (
            <span className="font-mono text-primary">{article.ticker} {article.changePercent >= 0 ? '+' : ''}{article.changePercent}%</span>
          )}
        </div>
        {config?.disclaimer && (
          <p className="mt-3 text-xs text-muted-foreground/70">* {config.description[locale]}</p>
        )}
      </article>
    );
  }

  // Default Variant
  return (
    <article className="group p-4 bg-card rounded-xl border border-border transition-shadow hover:shadow-card-hover">
      {showCategory && config && (
        <span className="inline-block px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded-full mb-3">
          {articleTopic(article.tags)?.[locale] ?? config.label[locale]}
        </span>
      )}
      <h3 className="font-semibold text-lg line-clamp-2 group-hover:text-primary transition-colors mb-2">
        <a href={`/${locale}/d/${article.slug}`}>{displayTitle}</a>
      </h3>
      <p className="text-muted-foreground line-clamp-3 mb-3">{displaySummary}</p>

      {article.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {article.tags.filter(tag => !tag.startsWith('분야/')).slice(0, 4).map(tag => (
            <span key={tag} className="px-2 py-0.5 text-xs bg-muted rounded text-muted-foreground">
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <time dateTime={article.publishedAt.toISOString()}>{timeAgo}</time>
        {sourceText && <span>{sourceText}</span>}
      </div>

      {/* 다중 관점 배지: 같은 스토리에 진보/보수 기사가 있을 때 */}
      {(article.perspectiveCount ?? 0) > 1 && (
        <a
          href={`/${locale}/d/${article.slug}`}
          className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full bg-gradient-to-r from-red-500/10 via-gray-500/10 to-blue-500/10 border border-border text-muted-foreground hover:border-foreground/30 transition-colors"
        >
          <Scale className="h-3.5 w-3.5" aria-hidden="true" />
          {locale === 'ko' ? `관점 ${article.perspectiveCount}개 모두 보기` : `View all ${article.perspectiveCount} perspectives`}
        </a>
      )}

      {article.reactions && article.reactions.length > 0 && (
        <details className="mt-3 group/open:opacity-100 opacity-60 transition-opacity">
          <summary className="text-xs text-muted-foreground cursor-pointer flex items-center gap-1">
            <span>{locale === 'ko' ? '댓글 반응' : 'Reactions'} {article.reactions.length}개</span>
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </summary>
          <div className="mt-2 space-y-2 border-t pt-2">
            {article.reactions.slice(0, 3).map((r, i) => (
              <div key={i} className="text-sm text-muted-foreground/80 italic">
                &ldquo;{r.text.slice(0, 100)}&rdquo; &mdash; @{r.authorHandle} <Heart className="h-3 w-3 inline" aria-hidden="true" /> {r.likes}
              </div>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}