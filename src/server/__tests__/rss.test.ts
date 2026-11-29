import { describe, expect, it, vi } from 'vitest';
import {
  normalizeUrlForDedup,
  parseRssOrAtomFeed,
  sanitizeHttpUrl,
  stripHtmlToExcerpt,
} from '../rss/parser.ts';
import { RssDiscoveryService, type FetchLike } from '../rss/service.ts';
import type { CuratedRssSource } from '../rss/sources.ts';

const MOCK_RSS_2 = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>MIT News</title>
    <item>
      <title>Grid-Scale Sodium Batteries Enter Pilot Trials</title>
      <link>https://news.mit.edu/2026/sodium-batteries?utm_source=rss&amp;utm_medium=feed#top</link>
      <description><![CDATA[<p>Engineers tested a <strong>low-cost sodium electrolyte</strong> for stationary storage.</p><script>alert(1)</script>]]></description>
      <dc:creator>David Chandler</dc:creator>
      <pubDate>Sat, 28 Nov 2026 10:00:00 GMT</pubDate>
      <category>Energy</category>
      <media:thumbnail url="https://news.mit.edu/sites/default/files/sodium.jpg" />
    </item>
    <item>
      <title>Unsafe Link Should Be Skipped</title>
      <link>javascript:alert(1)</link>
      <description>Should not appear</description>
    </item>
  </channel>
</rss>`;

const MOCK_ATOM = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>The Conversation</title>
  <entry>
    <title>How Coral Reefs Adapt to Thermal Shifts</title>
    <link rel="alternate" href="https://theconversation.com/coral-reefs-adapt-123/" />
    <summary>&lt;p&gt;Marine biologists tracked symbiont recovery across Pacific atolls.&lt;/p&gt;</summary>
    <author><name>Dr. Maya Patel</name></author>
    <published>2026-11-27T08:00:00Z</published>
  </entry>
  <entry>
    <title>Minimal Entry Without Optional Metadata</title>
    <link rel="alternate" href="https://theconversation.com/minimal-entry" />
  </entry>
</feed>`;

const MOCK_GOOGLE_NEWS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>"quantum sensors" - Google News</title>
    <item>
      <title>Quantum Sensors Map Underground Aquifers - Nature Briefing</title>
      <link>https://news.google.com/rss/articles/CBMi123</link>
      <pubDate>Sat, 28 Nov 2026 12:00:00 GMT</pubDate>
      <source url="https://www.nature.com">Nature Briefing</source>
      <description>&lt;a href="https://example.com"&gt;Quantum Sensors Map Underground Aquifers&lt;/a&gt; Nature Briefing</description>
    </item>
    <item>
      <title>Grid-Scale Sodium Batteries Enter Pilot Trials - MIT News</title>
      <link>https://news.mit.edu/2026/sodium-batteries/</link>
      <pubDate>Sat, 28 Nov 2026 10:00:00 GMT</pubDate>
      <source url="https://news.mit.edu">MIT News</source>
    </item>
  </channel>
</rss>`;

const TEST_SOURCES: CuratedRssSource[] = [
  {
    id: 'mit-news',
    name: 'MIT News',
    url: 'https://feeds.example.test/mit.rss',
    domain: 'news.mit.edu',
    defaultCategory: 'Technology',
    defaultType: 'Research',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'the-conversation',
    name: 'The Conversation',
    url: 'https://feeds.example.test/conversation.atom',
    domain: 'theconversation.com',
    defaultCategory: 'Environment',
    defaultType: 'Article',
    kind: 'curated-rss',
    enabled: true,
  },
];

describe('RSS Parser & Normalization', () => {
  it('parses RSS 2.0 items, strips HTML/scripts safely, and rejects non-http links', () => {
    const items = parseRssOrAtomFeed(MOCK_RSS_2, {
      sourceId: 'mit-news',
      sourceName: 'MIT News',
      defaultCategory: 'Technology',
      defaultType: 'Research',
    });

    expect(items).toHaveLength(1);
    expect(items[0].title).toBe('Grid-Scale Sodium Batteries Enter Pilot Trials');
    expect(items[0].description).toBe(
      'Engineers tested a low-cost sodium electrolyte for stationary storage.'
    );
    expect(items[0].description).not.toContain('alert(1)');
    expect(items[0].author).toBe('David Chandler');
    expect(items[0].imageUrl).toBe('https://news.mit.edu/sites/default/files/sodium.jpg');
    expect(items[0].publishedAt).toBe('2026-11-28T10:00:00.000Z');
    expect(items[0].normalizedUrl).toBe('https://news.mit.edu/2026/sodium-batteries');
  });

  it('parses Atom feeds and preserves empty optional metadata without fabricating values', () => {
    const items = parseRssOrAtomFeed(MOCK_ATOM, {
      sourceId: 'the-conversation',
      sourceName: 'The Conversation',
      defaultCategory: 'Environment',
      defaultType: 'Article',
    });

    expect(items).toHaveLength(2);
    expect(items[0].author).toBe('Dr. Maya Patel');
    expect(items[0].description).toContain('Marine biologists tracked symbiont recovery');

    // Minimal entry must not invent fake date, author, image, or description
    expect(items[1].title).toBe('Minimal Entry Without Optional Metadata');
    expect(items[1].author).toBe('');
    expect(items[1].publishedAt).toBeUndefined();
    expect(items[1].publishedLabel).toBe('');
    expect(items[1].imageUrl).toBeUndefined();
    expect(items[1].description).toBe('');
  });

  it('extracts publisher from Google News RSS and strips publisher suffix from headline', () => {
    const items = parseRssOrAtomFeed(MOCK_GOOGLE_NEWS, {
      sourceId: 'google-news-rss',
      sourceName: 'Google News',
      defaultCategory: 'Science',
      defaultType: 'News',
      isGoogleNews: true,
      topicOverride: 'quantum sensors',
    });

    expect(items).toHaveLength(2);
    expect(items[0].publisher).toBe('Nature Briefing');
    expect(items[0].title).toBe('Quantum Sensors Map Underground Aquifers');
    expect(items[0].topic).toBe('quantum sensors');
  });

  it('throws clear errors on invalid XML or non-XML HTML pages', () => {
    expect(() =>
      parseRssOrAtomFeed('<html><body>Not a feed</body></html>', {
        sourceId: 'bad',
        sourceName: 'Bad Feed',
        defaultCategory: 'World',
        defaultType: 'Article',
      })
    ).toThrow();

    expect(() =>
      parseRssOrAtomFeed('', {
        sourceId: 'empty',
        sourceName: 'Empty Feed',
        defaultCategory: 'World',
        defaultType: 'Article',
      })
    ).toThrow();
  });

  it('normalizes URLs and validates http/https URLs strictly', () => {
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeHttpUrl('ftp://example.com/file')).toBeUndefined();
    expect(sanitizeHttpUrl('https://example.com/article')).toBe('https://example.com/article');

    expect(
      normalizeUrlForDedup('HTTPS://Example.com/post/?utm_source=x&fbclid=y#sec')
    ).toBe('https://example.com/post');

    expect(stripHtmlToExcerpt('<p>Hello &amp; <b>world</b></p>')).toBe('Hello & world');
  });
});

describe('RssDiscoveryService (mocked network)', () => {
  it('deduplicates identical URLs across feeds, keeping richer metadata', async () => {
    const fetchMock: FetchLike = async (url) => {
      if (url.includes('mit.rss')) {
        return { ok: true, status: 200, text: async () => MOCK_RSS_2 };
      }
      if (url.includes('conversation.atom')) {
        return { ok: true, status: 200, text: async () => MOCK_ATOM };
      }
      return { ok: true, status: 200, text: async () => MOCK_GOOGLE_NEWS };
    };

    const service = new RssDiscoveryService({
      fetchFn: fetchMock,
      sources: TEST_SOURCES,
      nowFn: () => Date.parse('2026-11-29T00:00:00Z'),
    });

    const result = await service.discoverResources({ limit: 20 });
    expect(result.mode).toBe('live');

    // Sodium batteries appeared in both MIT RSS (with description/image/author) and Google News (minimal)
    const sodiumMatches = result.items.filter((i) =>
      i.title.includes('Grid-Scale Sodium Batteries')
    );
    expect(sodiumMatches).toHaveLength(1);
    expect(sodiumMatches[0].imageUrl).toBe('https://news.mit.edu/sites/default/files/sodium.jpg');
    expect(sodiumMatches[0].author).toBe('David Chandler');
    expect(sodiumMatches[0].isDemo).toBe(false);
    expect(sodiumMatches[0].isLive).toBe(true);
  });

  it('filters by topic query, source, and date window accurately', async () => {
    const fetchMock: FetchLike = async (url) => {
      if (url.includes('mit.rss')) return { ok: true, status: 200, text: async () => MOCK_RSS_2 };
      if (url.includes('conversation.atom')) {
        return { ok: true, status: 200, text: async () => MOCK_ATOM };
      }
      return { ok: true, status: 200, text: async () => MOCK_GOOGLE_NEWS };
    };

    const service = new RssDiscoveryService({
      fetchFn: fetchMock,
      sources: TEST_SOURCES,
      nowFn: () => Date.parse('2026-11-29T00:00:00Z'),
    });

    const qRes = await service.discoverResources({ q: 'coral' });
    expect(qRes.items.every((i) => i.title.toLowerCase().includes('coral'))).toBe(true);
    expect(qRes.items).toHaveLength(1);

    const srcRes = await service.discoverResources({ source: 'mit-news' });
    expect(srcRes.items).toHaveLength(1);
    expect(srcRes.items[0].sourceId).toBe('mit-news');

    // Past 24h from 2026-11-29T00:00Z excludes 2026-11-27T08:00Z and undated items
    const dateRes = await service.discoverResources({ date: '24h' });
    expect(dateRes.items.some((i) => i.title.includes('Minimal Entry'))).toBe(false);
    expect(dateRes.items.some((i) => i.title.includes('Coral Reefs'))).toBe(false);
    expect(dateRes.items.some((i) => i.title.includes('Sodium Batteries'))).toBe(true);
  });

  it('caches feed responses within TTL and refetches after TTL expires', async () => {
    let now = Date.parse('2026-11-29T00:00:00Z');
    const spy = vi.fn<FetchLike>(async (url) => {
      if (url.includes('mit.rss')) return { ok: true, status: 200, text: async () => MOCK_RSS_2 };
      return { ok: true, status: 200, text: async () => MOCK_ATOM };
    });

    const service = new RssDiscoveryService({
      fetchFn: spy,
      sources: [TEST_SOURCES[0]],
      nowFn: () => now,
      cacheTtlMs: 60_000,
    });

    const first = await service.discoverResources({ source: 'mit-news' });
    expect(first.cached).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);

    now += 30_000;
    const second = await service.discoverResources({ source: 'mit-news' });
    expect(second.cached).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);

    now += 35_000;
    const third = await service.discoverResources({ source: 'mit-news' });
    expect(third.cached).toBe(false);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('isolates failing or timing-out feeds without breaking healthy feeds or leaking errors', async () => {
    const fetchMock: FetchLike = async (url, init) => {
      if (url.includes('mit.rss')) {
        return { ok: false, status: 503, text: async () => 'Upstream stack trace: SecretToken' };
      }
      if (url.includes('news.google.com')) {
        return new Promise((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
        });
      }
      return { ok: true, status: 200, text: async () => MOCK_ATOM };
    };

    const service = new RssDiscoveryService({
      fetchFn: fetchMock,
      sources: TEST_SOURCES,
      timeoutMs: 25,
      nowFn: () => Date.parse('2026-11-29T00:00:00Z'),
    });

    const result = await service.discoverResources({});
    expect(result.mode).toBe('partial');
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.sourcesUsed).toEqual(['The Conversation']);
    expect(result.failedSources).toHaveLength(2);
    expect(JSON.stringify(result.failedSources)).not.toContain('SecretToken');
  });

  it('returns unavailable mode when every feed fails', async () => {
    const fetchMock: FetchLike = async () => ({
      ok: false,
      status: 500,
      text: async () => 'Internal error',
    });

    const service = new RssDiscoveryService({
      fetchFn: fetchMock,
      sources: TEST_SOURCES,
    });

    const newsResult = await service.discoverNews({ category: 'Science' });
    expect(newsResult.mode).toBe('unavailable');
    expect(newsResult.items).toEqual([]);
    expect(newsResult.failedSources.length).toBeGreaterThan(0);
  });
});
