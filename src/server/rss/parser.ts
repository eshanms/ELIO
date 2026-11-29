import crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';
import type { LearningResource, NewsCategory, ResourceType } from '../../types/elio.ts';

export interface ParsedFeedItem {
  id: string;
  title: string;
  description: string;
  url: string;
  normalizedUrl: string;
  publisher: string;
  sourceId: string;
  author: string;
  imageUrl?: string;
  publishedAt?: string;
  publishedLabel: string;
  category: NewsCategory;
  type: ResourceType;
  topic: string;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
  processEntities: true,
  parseTagValue: false,
});

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'ocid',
]);

export function sanitizeHttpUrl(raw: unknown): string | undefined {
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

export function normalizeUrlForDedup(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.hash = '';
    parsed.protocol = parsed.protocol.toLowerCase();
    parsed.hostname = parsed.hostname.toLowerCase();
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }
    return parsed.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function createStableId(normalizedUrl: string): string {
  const hash = crypto.createHash('sha256').update(normalizedUrl).digest('hex').slice(0, 16);
  return `rss-${hash}`;
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    });
}

export function stripHtmlToExcerpt(rawHtml: string, maxLength = 240): string {
  const withoutScripts = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const withoutTags = withoutScripts.replace(/<[^>]+>/g, ' ');
  const decoded = decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
  if (!decoded) return '';
  if (decoded.length <= maxLength) return decoded;
  const sliced = decoded.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const cleanCut = lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cleanCut.trim()}...`;
}

function extractText(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (val && typeof val === 'object') {
    const record = val as Record<string, unknown>;
    if (typeof record['#text'] === 'string') return record['#text'].trim();
    if (typeof record['#cdata'] === 'string') return record['#cdata'].trim();
  }
  return '';
}

function toArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function extractAtomLink(linkField: unknown): string | undefined {
  for (const candidate of toArray(linkField)) {
    if (typeof candidate === 'string') {
      const url = sanitizeHttpUrl(candidate);
      if (url) return url;
    } else if (candidate && typeof candidate === 'object') {
      const rec = candidate as Record<string, unknown>;
      const rel = typeof rec['@_rel'] === 'string' ? rec['@_rel'].toLowerCase() : 'alternate';
      if (rel === 'alternate' || !rec['@_rel']) {
        const url = sanitizeHttpUrl(rec['@_href']);
        if (url) return url;
      }
    }
  }
  for (const candidate of toArray(linkField)) {
    if (candidate && typeof candidate === 'object') {
      const url = sanitizeHttpUrl((candidate as Record<string, unknown>)['@_href']);
      if (url) return url;
    }
  }
  return undefined;
}

function extractThumbnail(item: Record<string, unknown>, rawHtml: string): string | undefined {
  const mediaCandidates = [
    ...toArray(item['media:thumbnail']),
    ...toArray(item['media:content']),
    ...toArray(item['enclosure']),
  ];

  for (const media of mediaCandidates) {
    if (media && typeof media === 'object') {
      const rec = media as Record<string, unknown>;
      const typeAttr = typeof rec['@_type'] === 'string' ? rec['@_type'].toLowerCase() : '';
      const mediumAttr = typeof rec['@_medium'] === 'string' ? rec['@_medium'].toLowerCase() : '';
      const isImage =
        !typeAttr || typeAttr.startsWith('image/') || mediumAttr === 'image' || Boolean(item['media:thumbnail']);
      if (isImage) {
        const candidateUrl = sanitizeHttpUrl(rec['@_url'] ?? rec['@_href']);
        if (candidateUrl) return candidateUrl;
      }
    }
  }

  const mediaGroup = item['media:group'];
  if (mediaGroup && typeof mediaGroup === 'object') {
    const groupRec = mediaGroup as Record<string, unknown>;
    const nested = [
      ...toArray(groupRec['media:thumbnail']),
      ...toArray(groupRec['media:content']),
    ];
    for (const media of nested) {
      if (media && typeof media === 'object') {
        const candidateUrl = sanitizeHttpUrl((media as Record<string, unknown>)['@_url']);
        if (candidateUrl) return candidateUrl;
      }
    }
  }

  const imgMatch = rawHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && imgMatch[1]) {
    return sanitizeHttpUrl(decodeHtmlEntities(imgMatch[1]));
  }

  return undefined;
}

function parseIsoDate(rawDate: unknown): { iso?: string; label: string } {
  const text = extractText(rawDate);
  if (!text) return { label: '' };
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return { label: '' };
  }
  return {
    iso: parsed.toISOString(),
    label: parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }),
  };
}

function extractAuthor(item: Record<string, unknown>): string {
  const dcCreator = extractText(item['dc:creator']);
  if (dcCreator) return dcCreator;

  const rawAuthor = item['author'];
  if (typeof rawAuthor === 'string') return rawAuthor.trim();
  if (rawAuthor && typeof rawAuthor === 'object') {
    const rec = rawAuthor as Record<string, unknown>;
    const name = extractText(rec['name']) || extractText(rec);
    if (name) return name;
  }
  return '';
}

function extractTopic(item: Record<string, unknown>, fallbackCategory: string): string {
  const categories = toArray(item['category']);
  for (const cat of categories) {
    if (typeof cat === 'string' && cat.trim()) return cat.trim();
    if (cat && typeof cat === 'object') {
      const rec = cat as Record<string, unknown>;
      const label = extractText(rec) || (typeof rec['@_term'] === 'string' ? rec['@_term'].trim() : '');
      if (label) return label;
    }
  }
  return fallbackCategory;
}

export interface ParseFeedOptions {
  sourceId: string;
  sourceName: string;
  defaultCategory: NewsCategory;
  defaultType: ResourceType;
  isGoogleNews?: boolean;
  topicOverride?: string;
}

export function parseRssOrAtomFeed(xmlText: string, options: ParseFeedOptions): ParsedFeedItem[] {
  if (!xmlText || typeof xmlText !== 'string') {
    throw new Error('Empty feed payload');
  }

  const trimmed = xmlText.trim();
  if (!trimmed.startsWith('<')) {
    throw new Error('Feed payload is not XML');
  }

  const parsed = xmlParser.parse(trimmed) as Record<string, unknown>;
  const results: ParsedFeedItem[] = [];

  // RSS 2.0 / RDF
  const rss = parsed['rss'] as Record<string, unknown> | undefined;
  const channel = (rss?.['channel'] ?? parsed['channel']) as Record<string, unknown> | undefined;

  if (channel) {
    const channelTitle = extractText(channel['title']) || options.sourceName;
    const items = toArray(channel['item']) as Array<Record<string, unknown>>;

    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const rawUrl = sanitizeHttpUrl(extractText(item['link']) || extractText(item['guid']));
      if (!rawUrl) continue;

      let title = decodeHtmlEntities(extractText(item['title']));
      if (!title) continue;

      const sourceField = item['source'];
      let publisher = extractText(sourceField) || (options.isGoogleNews ? '' : channelTitle);
      if (!publisher) {
        publisher = options.sourceName;
      }

      if (options.isGoogleNews) {
        const suffix = ` - ${publisher}`;
        if (publisher !== options.sourceName && title.endsWith(suffix)) {
          title = title.slice(0, -suffix.length).trim();
        } else {
          const dashIdx = title.lastIndexOf(' - ');
          if (dashIdx > 12) {
            if (publisher === options.sourceName) {
              publisher = title.slice(dashIdx + 3).trim() || options.sourceName;
            }
            title = title.slice(0, dashIdx).trim();
          }
        }
      }

      const rawDesc =
        extractText(item['content:encoded']) ||
        extractText(item['description']) ||
        extractText(item['summary']);
      const description = stripHtmlToExcerpt(rawDesc);
      const normalizedUrl = normalizeUrlForDedup(rawUrl);
      const { iso, label } = parseIsoDate(item['pubDate'] ?? item['dc:date'] ?? item['published']);

      results.push({
        id: createStableId(normalizedUrl),
        title,
        description,
        url: rawUrl,
        normalizedUrl,
        publisher,
        sourceId: options.sourceId,
        author: extractAuthor(item),
        imageUrl: extractThumbnail(item, rawDesc),
        publishedAt: iso,
        publishedLabel: label,
        category: options.defaultCategory,
        type: options.defaultType,
        topic: options.topicOverride || extractTopic(item, options.defaultCategory),
      });
    }

    return results;
  }

  // Atom 1.0
  const atomFeed = parsed['feed'] as Record<string, unknown> | undefined;
  if (atomFeed) {
    const feedTitle = extractText(atomFeed['title']) || options.sourceName;
    const entries = toArray(atomFeed['entry']) as Array<Record<string, unknown>>;

    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') continue;
      const rawUrl = extractAtomLink(entry['link']);
      if (!rawUrl) continue;

      const title = decodeHtmlEntities(extractText(entry['title']));
      if (!title) continue;

      const rawDesc = extractText(entry['summary']) || extractText(entry['content']);
      const description = stripHtmlToExcerpt(rawDesc);
      const normalizedUrl = normalizeUrlForDedup(rawUrl);
      const { iso, label } = parseIsoDate(entry['published'] ?? entry['updated']);

      results.push({
        id: createStableId(normalizedUrl),
        title,
        description,
        url: rawUrl,
        normalizedUrl,
        publisher: feedTitle,
        sourceId: options.sourceId,
        author: extractAuthor(entry),
        imageUrl: extractThumbnail(entry, rawDesc),
        publishedAt: iso,
        publishedLabel: label,
        category: options.defaultCategory,
        type: options.defaultType,
        topic: options.topicOverride || extractTopic(entry, options.defaultCategory),
      });
    }

    return results;
  }

  throw new Error('Unsupported XML feed structure');
}

const MOTIFS: LearningResource['visualMotif'][] = [
  'wave',
  'orbit',
  'prism',
  'arch',
  'grid',
  'botanical',
];

export function pickVisualMotif(id: string): LearningResource['visualMotif'] {
  const charSum = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return MOTIFS[charSum % MOTIFS.length];
}
