import type { Category } from './types';

type Topic = { id: string; ko: string; en: string; categories: Category[] };
function topic(id: string, ko: string, en: string, ...categories: Category[]): Topic {
  return { id, ko, en, categories };
}

export const desks = [
  { id: 'politics', ko: '정치', en: 'Politics', topics: [
    topic('assembly', '국회·정당', 'Parliament'),
    topic('government', '대통령실·정부', 'Government'),
    topic('policy', '정책·규제', 'Public policy', 'POLICY'),
    topic('global-politics', '해외 정치', 'World politics'),
    topic('diplomacy', '외교·안보', 'Diplomacy'),
  ] },
  { id: 'economy', ko: '경제', en: 'Economy', topics: [
    topic('economy', '경제 일반', 'Economy'),
    topic('market', '금융·증권', 'Markets', 'FINTECH', 'MARKETS'),
    topic('housing', '부동산', 'Housing'),
    topic('industry', '기업·산업', 'Industry', 'BUSINESS', 'STARTUP', 'ENERGY'),
  ] },
  { id: 'society', ko: '사회', en: 'Society', topics: [
    topic('society', '사회 일반', 'Society'),
    topic('justice', '사건·법조', 'Justice'),
    topic('education', '교육·노동', 'Education & labor'),
    topic('local', '전국·지역', 'Local'),
  ] },
  { id: 'world', ko: '국제', en: 'World', topics: [
    topic('international', '국제 일반', 'World'),
    topic('us', '미국', 'United States'),
    topic('japan', '일본', 'Japan'),
    topic('china', '중국', 'China'),
    topic('americas', '미주', 'Americas'),
    topic('asia', '아시아', 'Asia'),
    topic('europe', '유럽', 'Europe'),
  ] },
  { id: 'life', ko: '생활·문화', en: 'Life', topics: [
    topic('culture', '문화·여행', 'Culture & travel'),
    topic('health', '건강·의료', 'Health', 'BIO_HEALTH'),
    topic('entertainment', '방송·연예', 'Entertainment', 'GAMING'),
  ] },
  { id: 'sports', ko: '스포츠', en: 'Sports', topics: [
    topic('sports', '스포츠 일반', 'Sports'),
    topic('baseball', '야구', 'Baseball'),
    topic('football', '축구', 'Football'),
  ] },
  { id: 'tech', ko: 'IT·과학', en: 'Tech & science', topics: [
    topic('ai', '인공지능', 'AI', 'AI_ML', 'ROBOTICS'),
    topic('it', 'IT·반도체', 'Technology', 'SEMICONDUCTOR', 'BIGTECH', 'DEVELOPER', 'GENERAL_TECH'),
    topic('security', '보안', 'Security', 'SECURITY'),
    topic('science', '과학·우주', 'Science', 'QUANTUM', 'SPACE', 'SCIENCE'),
  ] },
  { id: 'more', ko: '기획·영상', en: 'Features', topics: [
    topic('video', '영상', 'Video', 'YOUTUBE'),
    topic('features', '기획·분석', 'Analysis', 'FEATURES', 'INSIGHTS'),
    topic('general', '종합', 'General', 'TODAY', 'GENERAL', 'OTHER', 'BREAKING'),
  ] },
];

export const topics = desks.flatMap(d => d.topics);
// Keep the original policy tag readable after widening the menu to global coverage.
export const topicTag = (t: Topic) => '분야/' + t.ko;
export const topicKeys = (t: Topic) => t.id === 'policy' ? [topicTag(t), '분야/국내 정책'] : [topicTag(t)];
export const articleTopic = (tags: string[]) => topics.find(t => topicKeys(t).some(key => tags.includes(key)));

export function classifyNews(feed: string, title: string): string {
  if (feed === 'politics') {
    if (/체육회장|스포츠|축구협회/.test(title)) return 'sports';
    if (/법관|법원|검찰|재판/.test(title) && !/국회|여야|정당/.test(title)) return 'justice';
    if (/국회|여야|정당|민주당|국민의힘|선거|본회의|의원/.test(title)) return 'assembly';
    if (/북한|외교|안보|국방|한미|정상회담/.test(title)) return 'diplomacy';
    if (/정책|지원|시행|개정|대책|예산|복지|규제|법안|연금/.test(title)) return 'policy';
    return 'government';
  }
  if (feed === 'economy' && /교육|학교|고교생|학부모|노동|노조/.test(title)) return 'education';
  if (feed === 'economy' && /부동산|주택|아파트|전세|분양/.test(title)) return 'housing';
  if (feed === 'society') {
    if (/법원|검찰|재판|판결|사고|경찰|구속|화재/.test(title)) return 'justice';
    if (/교육|학교|대학|노동|노조|파업|고용/.test(title)) return 'education';
  }
  if (feed === 'international') {
    if (/미국|캐나다|브라질|트럼프|백악관|뉴욕|美|미 의회|미 상원|미 하원|미 대통령|미 정부|미 국방|\bUS\b|Trump|White House/i.test(title)) return 'americas';
    if (/중국|일본|인도|대만|베트남|도쿄|베이징/.test(title)) return 'asia';
    if (/유럽|영국|프랑스|독일|러시아|우크라이나|EU/.test(title)) return 'europe';
  }
  if (feed === 'sports') {
    if (/야구|KBO|MLB|투수|홈런/.test(title)) return 'baseball';
    if (/축구|월드컵|프리미어리그|K리그|FIFA/.test(title)) return 'football';
  }
  return feed;
}

export const countryTerms = {
  us: ['미국', '트럼프', '백악관', '미 의회', '미 상원', '미 하원', '미 정부', '미 국방', '미 대통령', '美'],
  japan: ['일본', '도쿄', '오사카', '일 총리', '일 정부', '日정부', '日총리', '자민당'],
  china: ['중국', '베이징', '상하이', '시진핑', '中정부', '중 정부', '중공중앙'],
};

export function newsTags(topicId: string | undefined, title: string, category: Category): string[] {
  const ids = new Set([topicId ?? topics.find(t => t.categories.includes(category))?.id]);
  for (const [country, terms] of Object.entries(countryTerms)) {
    if (terms.some(term => title.includes(term))) ids.add(country);
  }
  if (ids.has('us')) ids.add('americas');
  if (ids.has('japan') || ids.has('china')) ids.add('asia');
  if (category === 'BUSINESS' && topicId === 'japan') ids.add('economy');
  if (category === 'POLICY' && (topicId === 'us' || topicId === 'japan')) ids.add('global-politics');
  const region = classifyNews('international', title);
  if (region !== 'international') ids.add(region);
  const policy = /정책|규제|법안|입법|시행령|개정안|예산안|지원금|관세|행정명령|정부 대책|public policy|legislation|executive order|tariff|regulation/i.test(title);
  const politics = /대통령|의회|상원|하원|총리|총선|대선|공산당|자민당|내각|국무원|백악관|공화당|민주당|트럼프|트뤼도|푸틴|시진핑|election|senate|president|congress/i.test(title);
  if (/금리|증시|환율|주가|주식|증권/.test(title)) ids.add('market');
  if (/경제성장|경제 성장|국내총생산|물가상승|물가 상승|GDP/.test(title)) ids.add('economy');
  if (policy || (category === 'POLICY' && !topicId)) ids.add('policy');
  if (politics && (region !== 'international' || ['international', 'asia', 'americas', 'europe', 'us', 'japan', 'china'].includes(topicId ?? ''))) ids.add('global-politics');
  return topics.filter(t => ids.has(t.id)).map(topicTag);
}
