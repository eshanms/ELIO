import type { FeedSourceInfo, NewsCategory, ResourceType } from '../../types/elio.ts';

export interface CuratedRssSource {
  id: string;
  name: string;
  url: string;
  domain: string;
  defaultCategory: NewsCategory;
  defaultType: ResourceType;
  kind: 'curated-rss' | 'google-news';
  enabled: boolean;
}

export const CURATED_RSS_SOURCES: CuratedRssSource[] = [
  {
    id: 'mit-news',
    name: 'MIT News',
    url: 'https://news.mit.edu/rss/topic/science-technology-and-society',
    domain: 'news.mit.edu',
    defaultCategory: 'Technology',
    defaultType: 'Research',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'nasa-news',
    name: 'NASA Breaking News',
    url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss',
    domain: 'nasa.gov',
    defaultCategory: 'Science',
    defaultType: 'Article',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'ars-technica',
    name: 'Ars Technica',
    url: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
    domain: 'arstechnica.com',
    defaultCategory: 'Technology',
    defaultType: 'Article',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'nature-news',
    name: 'Nature Research',
    url: 'https://www.nature.com/nature.rss',
    domain: 'nature.com',
    defaultCategory: 'Science',
    defaultType: 'Research',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'carbon-brief',
    name: 'Carbon Brief',
    url: 'https://www.carbonbrief.org/feed/',
    domain: 'carbonbrief.org',
    defaultCategory: 'Environment',
    defaultType: 'Article',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'the-conversation',
    name: 'The Conversation',
    url: 'https://theconversation.com/global/articles.atom',
    domain: 'theconversation.com',
    defaultCategory: 'Education',
    defaultType: 'Article',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'bbc-world',
    name: 'BBC World News',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    domain: 'bbc.co.uk',
    defaultCategory: 'World',
    defaultType: 'News',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'the-hindu-science',
    name: 'The Hindu Science',
    url: 'https://www.thehindu.com/sci-tech/science/feeder/default.rss',
    domain: 'thehindu.com',
    defaultCategory: 'India',
    defaultType: 'News',
    kind: 'curated-rss',
    enabled: true,
  },
];

export function buildGoogleNewsSearchUrl(query: string): string {
  const encoded = encodeURIComponent(query.trim());
  return `https://news.google.com/rss/search?q=${encoded}&hl=en-US&gl=US&ceid=US:en`;
}

export function buildGoogleNewsCategoryUrl(category: NewsCategory | 'All'): string {
  if (category === 'All') {
    return 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en';
  }
  const queryMap: Record<NewsCategory, string> = {
    Technology: 'technology OR artificial intelligence OR computing',
    Science: 'science discovery OR physics OR biology OR space',
    Education: 'education OR university learning OR pedagogy',
    India: 'India technology OR India science OR India economy',
    World: 'world news OR international affairs',
    Environment: 'climate energy OR environment OR clean grid',
  };
  return buildGoogleNewsSearchUrl(queryMap[category]);
}

export function listConfiguredSources(): FeedSourceInfo[] {
  const curated: FeedSourceInfo[] = CURATED_RSS_SOURCES.map((src) => ({
    id: src.id,
    name: src.name,
    domain: src.domain,
    defaultCategory: src.defaultCategory,
    defaultType: src.defaultType,
    enabled: src.enabled,
    kind: src.kind,
  }));

  curated.push({
    id: 'google-news-rss',
    name: 'Google News RSS',
    domain: 'news.google.com',
    defaultCategory: 'World',
    defaultType: 'News',
    enabled: true,
    kind: 'google-news',
  });

  return curated;
}
