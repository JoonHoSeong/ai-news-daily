// =============================================================================
// AI News Daily - Collector Package
// =============================================================================

export { XCollector } from './collectors/x.collector';
export { YouTubeCollector } from './collectors/youtube.collector';
export { RSSCollector } from './collectors/rss.collector';
export { HackerNewsCollector } from './collectors/hackernews.collector';
export { GitHubTrendingCollector } from './collectors/github-trending.collector';
export { ArxivCollector } from './collectors/arxiv.collector';
export { NewspaperRSSCollector } from './collectors/newspaper-rss.collector';
export { PublicOfficialCollector } from './collectors/public-official.collector';
export { CollectionQueue } from './queues/collection.queue';
export type { CollectionResult, RawItem } from './types';