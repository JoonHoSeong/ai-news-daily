import Link from 'next/link';
import { notFound } from 'next/navigation';
import { desks, topics } from '@ai-news/shared/news';
import { livePage } from '@/lib/live';
import { LiveRefresh } from './LiveRefresh';

export type NewsProps = {
  params: { locale: 'ko' | 'en' };
  searchParams: { desk?: string; topic?: string; page?: string };
};

export function selection({ params: { locale }, searchParams }: NewsProps) {
  const desk = desks.find(d => d.id === searchParams.desk);
  const topic = desk?.topics.find(t => t.id === searchParams.topic);
  if ((searchParams.desk && !desk) || (searchParams.topic && !topic)) notFound();
  const title = topic?.[locale] ?? desk?.[locale] ?? (locale === 'ko' ? '실시간 뉴스' : 'Live news');
  return { topic, desk, title };
}

export async function LiveNews(props: NewsProps & { breaking?: boolean }) {
  const { params: { locale }, searchParams } = props;
  const ko = locale === 'ko';
  const { topic, desk, title } = selection(props);
  const page = Number(searchParams.page || 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000) notFound();
  const { items, total, pages } = await livePage(topic ? [topic.id] : desk?.topics.map(t => t.id) ?? [], page, 50);
  const url = (n: number) => ({
    pathname: '/' + locale + (props.breaking ? '/breaking' : ''),
    query: { ...(desk && { desk: desk.id }), ...(topic && { topic: topic.id }), page: n },
  });
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' });
  return (
    <section>
      {page === 1 && <LiveRefresh />}
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-foreground pb-3">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        <span className="text-sm text-muted-foreground">{ko ? '최근 24시간' : 'Last 24 hours'} · {total.toLocaleString(locale)} {ko ? '건' : 'links'}</span>
      </header>
      <p className="border-b py-3 text-xs text-muted-foreground">
        {ko ? '한국 시간 기준입니다. 제목을 누르면 Google 뉴스를 거쳐 언론사 원문이 새 창에서 열립니다.' : 'Times in Seoul. Headlines open the publisher’s site via Google News in a new tab.'}
      </p>
      {!items.length && <p className="py-12 text-center">{ko ? '이 분야에 새 링크가 없습니다.' : 'No new links in this section.'}</p>}
      <ol className="divide-y">
        {items.map(item => (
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
      <nav aria-label={ko ? '페이지 이동' : 'Pagination'} className="flex justify-center gap-6 border-t py-8">
        {page > 1 && <Link prefetch={false} href={url(page - 1)}>{ko ? '이전' : 'Previous'}</Link>}
        <span>{page} / {Math.max(1, pages)}</span>
        {page < pages && <Link prefetch={false} href={url(page + 1)}>{ko ? '다음' : 'Next'}</Link>}
      </nav>
    </section>
  );
}
