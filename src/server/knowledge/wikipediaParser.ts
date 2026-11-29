import { decodeHtmlEntities } from '../rss/parser.ts';
import type {
  KnowledgeSearchItem,
  KnowledgeTopicOverview,
  RelatedKnowledgeTopic,
} from './types.ts';

const ALLOWED_WIKIPEDIA_IMAGE_HOSTS = new Set([
  'upload.wikimedia.org',
  'commons.wikimedia.org',
  'en.wikipedia.org',
]);

export function sanitizeWikipediaUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function sanitizeWikimediaImageUrl(raw: unknown): string | undefined {
  const url = sanitizeWikipediaUrl(raw);
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (
      ALLOWED_WIKIPEDIA_IMAGE_HOSTS.has(host) ||
      host.endsWith('.wikimedia.org') ||
      host.endsWith('.wikipedia.org')
    ) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function buildWikipediaArticleUrl(title: string): string {
  const slug = title.trim().replace(/\s+/g, '_');
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(slug)}`;
}

export function normalizePlainText(raw: unknown, maxLength = 1200): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const withoutTags = raw.replace(/<[^>]+>/g, ' ');
  const cleaned = decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  if (cleaned.length <= maxLength) return cleaned;
  const sliced = cleaned.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLength * 0.65 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trim()}...`;
}

export function createTopicId(title: string, pageId?: number): string {
  if (typeof pageId === 'number' && Number.isFinite(pageId) && pageId > 0) {
    return `wiki-${pageId}`;
  }
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `wiki-${slug || 'topic'}`;
}

export interface ParsedSearchResult {
  items: KnowledgeSearchItem[];
  totalHits?: number;
  nextOffset?: number;
}

export function parseWikipediaSearchResponse(payload: unknown): ParsedSearchResult {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Malformed Wikipedia search response');
  }

  const root = payload as Record<string, unknown>;
  if ('error' in root && root['error']) {
    throw new Error('Wikipedia API returned an error payload');
  }

  const queryBlock = root['query'];
  if (!queryBlock) {
    // MediaWiki omits `query` when there are zero search hits (`{ batchcomplete: true }`)
    return { items: [] };
  }

  if (typeof queryBlock !== 'object' || Array.isArray(queryBlock)) {
    throw new Error('Malformed Wikipedia query block');
  }

  const queryRec = queryBlock as Record<string, unknown>;
  const rawPages = queryRec['pages'];
  if (!rawPages) {
    return { items: [] };
  }
  if (!Array.isArray(rawPages)) {
    throw new Error('Malformed Wikipedia pages list');
  }

  const sortedPages = [...rawPages].sort((a, b) => {
    const idxA =
      a && typeof a === 'object' && typeof (a as Record<string, unknown>)['index'] === 'number'
        ? ((a as Record<string, unknown>)['index'] as number)
        : Number.MAX_SAFE_INTEGER;
    const idxB =
      b && typeof b === 'object' && typeof (b as Record<string, unknown>)['index'] === 'number'
        ? ((b as Record<string, unknown>)['index'] as number)
        : Number.MAX_SAFE_INTEGER;
    return idxA - idxB;
  });

  const items: KnowledgeSearchItem[] = [];
  for (const page of sortedPages) {
    if (!page || typeof page !== 'object') continue;
    const rec = page as Record<string, unknown>;
    const title = normalizePlainText(rec['title'], 200);
    if (!title) continue;

    const pageId =
      typeof rec['pageid'] === 'number' && Number.isFinite(rec['pageid'])
        ? rec['pageid']
        : undefined;
    const description = normalizePlainText(rec['description'], 220);
    const summary = normalizePlainText(rec['extract'], 400);

    const thumbObj = rec['thumbnail'];
    const thumbnailUrl =
      thumbObj && typeof thumbObj === 'object'
        ? sanitizeWikimediaImageUrl((thumbObj as Record<string, unknown>)['source'])
        : undefined;

    const url =
      sanitizeWikipediaUrl(rec['fullurl'] ?? rec['canonicalurl']) ??
      buildWikipediaArticleUrl(title);

    items.push({
      id: createTopicId(title, pageId),
      ...(pageId ? { pageId } : {}),
      title,
      ...(description ? { description } : {}),
      ...(summary ? { summary } : {}),
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      url,
      source: 'Wikipedia',
      isLive: true,
    });
  }

  const searchInfo = queryRec['searchinfo'];
  const totalHits =
    searchInfo &&
    typeof searchInfo === 'object' &&
    typeof (searchInfo as Record<string, unknown>)['totalhits'] === 'number'
      ? ((searchInfo as Record<string, unknown>)['totalhits'] as number)
      : undefined;

  const continueBlock = root['continue'];
  const nextOffset =
    continueBlock &&
    typeof continueBlock === 'object' &&
    typeof (continueBlock as Record<string, unknown>)['gsroffset'] === 'number'
      ? ((continueBlock as Record<string, unknown>)['gsroffset'] as number)
      : undefined;

  return {
    items,
    ...(typeof totalHits === 'number' ? { totalHits } : {}),
    ...(typeof nextOffset === 'number' ? { nextOffset } : {}),
  };
}

export function parseWikipediaSummaryResponse(payload: unknown): KnowledgeTopicOverview {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Malformed Wikipedia summary response');
  }

  const rec = payload as Record<string, unknown>;
  const title = normalizePlainText(rec['title'], 200);
  if (!title) {
    throw new Error('Wikipedia summary missing title');
  }

  const pageId =
    typeof rec['pageid'] === 'number' && Number.isFinite(rec['pageid'])
      ? rec['pageid']
      : undefined;
  const description = normalizePlainText(rec['description'], 240);
  const summary = normalizePlainText(rec['extract'], 1600);

  const thumbObj = rec['thumbnail'];
  const thumbnailUrl =
    thumbObj && typeof thumbObj === 'object'
      ? sanitizeWikimediaImageUrl((thumbObj as Record<string, unknown>)['source'])
      : undefined;

  const originalObj = rec['originalimage'];
  const imageUrl =
    (originalObj && typeof originalObj === 'object'
      ? sanitizeWikimediaImageUrl((originalObj as Record<string, unknown>)['source'])
      : undefined) ?? thumbnailUrl;

  const contentUrls = rec['content_urls'];
  const desktopUrls =
    contentUrls && typeof contentUrls === 'object'
      ? (contentUrls as Record<string, unknown>)['desktop']
      : undefined;
  const rawPageUrl =
    desktopUrls && typeof desktopUrls === 'object'
      ? (desktopUrls as Record<string, unknown>)['page']
      : undefined;
  const url = sanitizeWikipediaUrl(rawPageUrl) ?? buildWikipediaArticleUrl(title);

  const lastModified =
    typeof rec['timestamp'] === 'string' && rec['timestamp'].trim()
      ? rec['timestamp'].trim()
      : undefined;
  const contentType =
    typeof rec['type'] === 'string' && rec['type'].trim() ? rec['type'].trim() : undefined;

  return {
    id: createTopicId(title, pageId),
    ...(pageId ? { pageId } : {}),
    title,
    ...(description ? { description } : {}),
    ...(summary ? { summary } : {}),
    availability: summary ? 'available' : 'missing_summary',
    ...(thumbnailUrl ? { thumbnailUrl } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    url,
    source: 'Wikipedia',
    language: 'en',
    ...(lastModified ? { lastModified } : {}),
    ...(contentType ? { contentType } : {}),
    isLive: true,
  };
}

export function parseWikipediaRelatedRestResponse(
  payload: unknown,
  originTitle: string,
  limit: number
): RelatedKnowledgeTopic[] {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Malformed Wikipedia related response');
  }
  const root = payload as Record<string, unknown>;
  const rawPages = root['pages'];
  if (!rawPages) {
    return [];
  }
  if (!Array.isArray(rawPages)) {
    throw new Error('Malformed Wikipedia related pages list');
  }

  const originLower = originTitle.trim().toLowerCase();
  const seen = new Set<string>();
  const results: RelatedKnowledgeTopic[] = [];

  for (const page of rawPages) {
    if (!page || typeof page !== 'object') continue;
    const rec = page as Record<string, unknown>;
    const title = normalizePlainText(rec['normalizedtitle'] ?? rec['title'], 180);
    if (!title) continue;
    const key = title.toLowerCase();
    if (key === originLower || seen.has(key)) continue;
    seen.add(key);

    const description =
      normalizePlainText(rec['description'], 160) ?? normalizePlainText(rec['extract'], 160);

    const thumbObj = rec['thumbnail'];
    const thumbnailUrl =
      thumbObj && typeof thumbObj === 'object'
        ? sanitizeWikimediaImageUrl((thumbObj as Record<string, unknown>)['source'])
        : undefined;

    const contentUrls = rec['content_urls'];
    const desktopUrls =
      contentUrls && typeof contentUrls === 'object'
        ? (contentUrls as Record<string, unknown>)['desktop']
        : undefined;
    const rawPageUrl =
      desktopUrls && typeof desktopUrls === 'object'
        ? (desktopUrls as Record<string, unknown>)['page']
        : undefined;
    const url = sanitizeWikipediaUrl(rawPageUrl) ?? buildWikipediaArticleUrl(title);

    results.push({
      title,
      ...(description ? { description } : {}),
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      url,
    });

    if (results.length >= limit) break;
  }

  return results;
}

export function parseWikipediaLinksFallbackResponse(
  payload: unknown,
  originTitle: string,
  limit: number
): RelatedKnowledgeTopic[] {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return [];
  }
  const root = payload as Record<string, unknown>;
  const queryBlock = root['query'];
  if (!queryBlock || typeof queryBlock !== 'object' || Array.isArray(queryBlock)) {
    return [];
  }
  const rawPages = (queryBlock as Record<string, unknown>)['pages'];
  if (!Array.isArray(rawPages)) {
    return [];
  }

  const sortedPages = [...rawPages].sort((a, b) => {
    const idxA =
      a && typeof a === 'object' && typeof (a as Record<string, unknown>)['index'] === 'number'
        ? ((a as Record<string, unknown>)['index'] as number)
        : Number.MAX_SAFE_INTEGER;
    const idxB =
      b && typeof b === 'object' && typeof (b as Record<string, unknown>)['index'] === 'number'
        ? ((b as Record<string, unknown>)['index'] as number)
        : Number.MAX_SAFE_INTEGER;
    return idxA - idxB;
  });

  const originLower = originTitle.trim().toLowerCase();
  const seen = new Set<string>();
  const results: RelatedKnowledgeTopic[] = [];

  for (const page of sortedPages) {
    if (!page || typeof page !== 'object') continue;
    const rec = page as Record<string, unknown>;
    const title = normalizePlainText(rec['title'], 180);
    if (!title) continue;
    const key = title.toLowerCase();
    if (key === originLower || seen.has(key)) continue;
    if (
      /^(List of|Portal:|Category:|Help:|Wikipedia:)/i.test(title) ||
      /^\d{1,2}\s+(January|February|March|April|May|June|July|August|September|October|November|December)$/i.test(
        title
      ) ||
      /^\d{4}$/.test(title)
    ) {
      continue;
    }
    seen.add(key);

    const description = normalizePlainText(rec['description'], 160);
    const thumbObj = rec['thumbnail'];
    const thumbnailUrl =
      thumbObj && typeof thumbObj === 'object'
        ? sanitizeWikimediaImageUrl((thumbObj as Record<string, unknown>)['source'])
        : undefined;
    const url =
      sanitizeWikipediaUrl(rec['fullurl']) ?? buildWikipediaArticleUrl(title);

    results.push({
      title,
      ...(description ? { description } : {}),
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      url,
    });

    if (results.length >= limit) break;
  }

  return results;
}
