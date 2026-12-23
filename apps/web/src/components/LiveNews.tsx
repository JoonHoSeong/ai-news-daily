import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { desks, topics } from '@ai-news/shared/news';
import { publicSite } from '@ai-news/shared/public-site';
import { getRecentArticles } from '@/lib/articles';
import { livePage } from '@/lib/live';
import { ArticleCard } from './ArticleCard';
import { LiveRefresh } from './LiveRefresh';

export type NewsProps = {
  params: { locale: 'ko' | 'en' };
  searchParams: { desk?: string; topic?: string; page?: string; tab?: string };
};

export function selection({ params: { locale }, searchParams }: NewsProps) {
  const desk = desks.find(d => d.id === searchParams.desk);
  const topic = desk?.topics.find(t => t.id === searchParams.topic);
  if ((searchParams.desk && !desk) || (searchParams.topic && !topic)) notFound();
  if (searchParams.tab && searchParams.tab !== 'press' && searchParams.tab !== 'ai') notFound();
  const tab: 'press' | 'ai' = searchParams.tab === 'ai' ? 'ai' : 'press';
  const title = topic?.[locale] ?? desk?.[locale] ?? (locale === 'ko' ? '실시간 뉴스' : 'Live news');
  return { topic, desk, tab, title };
}

function buildCanonicalQuery(deskId?: string, topicId?: string, tab?: 'press' | 'ai'): string {
  const sp = new URLSearchParams();
  if (deskId) sp.set('desk', deskId);
  if (topicId) sp.set('topic', topicId);
  if (tab === 'ai') sp.set('tab', 'ai');
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export function buildNewsMetadata(props: NewsProps, options?: { breaking?: boolean }): Metadata {
  const locale = props.params.locale === 'en' ? 'en' : 'ko';
  const isEn = locale === 'en';
  const { topic, desk, tab, title } = selection(props);
  const page = Number(props.searchParams.page || 1);
  const siteName = isEn ? 'AI News Daily' : 'AI 뉴스 데일리';

  const qs = buildCanonicalQuery(desk?.id, topic?.id, tab);
  const koPath = `/ko${qs}`;
  const enPath = `/en${qs}`;
  const canonicalPath = isEn ? enPath : koPath;

  const isDefaultHome = !desk && !topic && tab === 'press' && !options?.breaking;
  const pageTitle = isDefaultHome
    ? (isEn ? 'AI News Daily — Multi-Perspective News' : 'AI 뉴스 데일리 — 분야별 종합 뉴스')
    : tab === 'ai' && !desk && !topic
      ? (isEn ? `AI Reporter Briefings | ${siteName}` : `AI 기자 작성 기사 | ${siteName}`)
      : `${title}${tab === 'ai' ? (isEn ? ' — AI Reporter' : ' — AI 기자') : ''} | ${siteName}`;

  const description = tab === 'ai'
    ? (isEn
      ? 'Multi-perspective articles written by our AI reporter from open-access papers, repositories, and official government releases.'
      : 'arXiv 논문·GitHub 오픈소스·공공 공개자료를 바탕으로 AI 기자가 작성한 다중 관점 브리핑을 제공합니다.')
    : (isEn
      ? `${title} — Daily news links and AI-authored multi-perspective briefings on politics, policy, economy, society, world, and tech.`
      : `${title} — 국내외 정치·정책, 경제, 사회, 국제, 생활·문화, 스포츠, IT·과학 분야별 실시간 뉴스와 AI 기자 리포트를 전합니다.`);

  return {
    title: { absolute: pageTitle },
    description,
    alternates: {
      canonical: canonicalPath,
      languages: {
        ko: koPath,
        en: enPath,
        'x-default': koPath,
      },
    },
    openGraph: {
      type: 'website',
      url: `${publicSite}${canonicalPath}`,
      title: pageTitle,
      description,
      locale: isEn ? 'en_US' : 'ko_KR',
      siteName,
    },
    // 페이지네이션 2페이지 이상은 중복 색인 방지, 내부 링크 탐색(follow)은 허용
    ...(Number.isInteger(page) && page > 1 ? { robots: { index: false, follow: true } } : {}),
  };
}

export async function LiveNews(props: NewsProps & { breaking?: boolean }) {
  const { params: { locale }, searchParams } = props;
  const ko = locale === 'ko';
  const { topic, desk, tab, title } = selection(props);
  const page = Number(searchParams.page || 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000) notFound();

  const topicIds = topic ? [topic.id] : desk?.topics.map(t => t.id) ?? [];
  const selectedTopics = topic ? [topic] : desk?.topics;

  const [pressData, aiData] = await Promise.all([
    livePage(topicIds, tab === 'press' ? page : 1, tab === 'press' ? 50 : 1),
    getRecentArticles(locale, tab === 'ai' ? page : 1, tab === 'ai' ? 20 : 10, undefined, selectedTopics),
  ]);

  const basePath = '/' + locale + (props.breaking ? '/breaking' : '');
  const makeUrl = (targetTab: 'press' | 'ai', n: number) => ({
    pathname: basePath,
    query: {
      ...(desk && { desk: desk.id }),
      ...(topic && { topic: topic.id }),
      ...(targetTab === 'ai' && { tab: 'ai' }),
      ...(n > 1 && { page: n }),
    },
  });

  const activeTotal = tab === 'ai' ? aiData.total : pressData.total;
  const activePages = tab === 'ai' ? aiData.totalPages : pressData.pages;
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' });

  return (
    <section>
      {tab === 'press' && page === 1 && <LiveRefresh />}
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-foreground pb-3">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        <span className="text-sm text-muted-foreground">
          {tab === 'ai' ? (ko ? 'AI 기자 작성' : 'AI Reporter') : (ko ? '최근 24시간' : 'Last 24 hours')} · {activeTotal.toLocaleString(locale)} {ko ? '건' : (tab === 'ai' ? 'articles' : 'links')}
        </span>
      </header>

      <nav aria-label={ko ? '콘텐츠 구분' : 'Content source'} className="flex gap-2 border-b py-3">
        <Link
          prefetch={false}
          href={makeUrl('press', 1)}
          aria-current={tab === 'press' ? 'page' : undefined}
          className={
            tab === 'press'
              ? 'rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground'
              : 'rounded-full bg-muted px-4 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground'
          }
        >
          {ko ? '언론사 모아보기' : 'Press Links'} ({pressData.total.toLocaleString(locale)})
        </Link>
        <Link
          prefetch={false}
          href={makeUrl('ai', 1)}
          aria-current={tab === 'ai' ? 'page' : undefined}
          className={
            tab === 'ai'
              ? 'rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground'
              : 'rounded-full bg-muted px-4 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground'
          }
        >
          {ko ? 'AI 기자 작성' : 'AI Reporter'} ({aiData.total.toLocaleString(locale)})
        </Link>
      </nav>

      {tab === 'press' ? (
        <>
          {page === 1 && aiData.articles.length > 0 && (
            <section aria-labelledby="ai-briefings-heading" className="border-b py-5">
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <h2 id="ai-briefings-heading" className="text-base font-bold">
                  {ko ? 'AI 기자 주요 리포트' : 'AI Reporter Briefings'}
                </h2>
                <Link
                  prefetch={false}
                  href={makeUrl('ai', 1)}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  {ko ? `전체 ${aiData.total.toLocaleString(locale)}건 보기 →` : `View all ${aiData.total.toLocaleString(locale)} →`}
                </Link>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {aiData.articles.slice(0, 6).map(article => {
                  const headline = ko ? article.titleKo : (article.titleEn || article.titleKo);
                  const excerpt = (ko ? article.summaryKo : (article.summaryEn || article.summaryKo))
                    ?.replace(/<[^>]+>/g, '')
                    .replace(/\s*\[\d+\]/g, '')
                    .trim();
                  return (
                    <li key={article.id} className="rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40">
                      <Link prefetch={false} href={`/${locale}/d/${article.slug}`} className="group block space-y-1.5">
                        <h3 className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-primary group-hover:underline">
                          {headline}
                        </h3>
                        {excerpt && (
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {excerpt}
                          </p>
                        )}
                        <time dateTime={article.publishedAt.toISOString()} className="block text-[11px] tabular-nums text-muted-foreground">
                          {time.format(article.publishedAt)}
                        </time>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <p className="border-b py-3 text-xs text-muted-foreground">
            {ko ? '한국 시간 기준입니다. 제목을 누르면 Google 뉴스를 거쳐 언론사 원문이 새 창에서 열립니다.' : 'Times in Seoul. Headlines open the publisher’s site via Google News in a new tab.'}
          </p>
          {!pressData.items.length && <p className="py-12 text-center">{ko ? '이 분야에 새 링크가 없습니다.' : 'No new links in this section.'}</p>}
          <ol className="divide-y">
            {pressData.items.map(item => (
              <li key={item.id}>
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="group grid grid-cols-[3rem_1fr] items-baseline gap-x-3 py-4 md:grid-cols-[4rem_8rem_1fr_10rem]">
                  <time dateTime={item.date} className="text-sm tabular-nums text-muted-foreground">{time.format(new Date(item.date))}</time>
                  <span className="text-sm font-semibold text-primary">{(topic ?? topics.find(t => t.id === item.topic))?.[locale]}</span>
                  <span className="col-start-2 mt-1 font-medium group-hover:underline md:col-start-auto md:mt-0">{item.title}</span>
                  <span className="col-start-2 text-sm text-muted-foreground md:col-start-auto md:text-right">{item.source}</span>
                  {item.summary && <span className="col-start-2 text-sm md:col-start-3">{item.summary}</span>}
                </a>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <p className="border-b py-3 text-xs text-muted-foreground">
            {ko
              ? 'arXiv 논문·GitHub 오픈소스·공공 공개자료 등 활용 가능한 원천을 바탕으로 AI 기자가 작성한 기사입니다.'
              : 'Articles written by our AI reporter from open-access and public-domain sources such as arXiv, GitHub, and public releases.'}
          </p>
          {!aiData.articles.length ? (
            <div className="py-12 text-center space-y-3">
              <p>{ko ? '이 분야에 AI 기자가 작성한 기사가 아직 없습니다.' : 'No AI reporter articles in this section yet.'}</p>
              <Link prefetch={false} href={`/${locale}?tab=ai`} className="inline-block text-sm font-semibold text-primary hover:underline">
                {ko ? '전체 AI 기자 기사 보기' : 'View all AI reporter articles'}
              </Link>
            </div>
          ) : (
            <div className="space-y-4 py-4">
              {aiData.articles.map(article => (
                <ArticleCard key={article.id} article={article} locale={locale} variant="default" />
              ))}
            </div>
          )}
        </>
      )}

      <nav aria-label={ko ? '페이지 이동' : 'Pagination'} className="flex justify-center gap-6 border-t py-8">
        {page > 1 && <Link prefetch={false} href={makeUrl(tab, page - 1)}>{ko ? '이전' : 'Previous'}</Link>}
        <span>{page} / {Math.max(1, activePages)}</span>
        {page < activePages && <Link prefetch={false} href={makeUrl(tab, page + 1)}>{ko ? '다음' : 'Next'}</Link>}
      </nav>
    </section>
  );
}
