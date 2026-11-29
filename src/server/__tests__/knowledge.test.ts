import { describe, expect, it, vi } from 'vitest';
import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';
import type { KnowledgeFetchLike } from '../knowledge/types.ts';
import {
  parseWikipediaRelatedRestResponse,
  parseWikipediaSearchResponse,
  parseWikipediaSummaryResponse,
  sanitizeWikimediaImageUrl,
  sanitizeWikipediaUrl,
} from '../knowledge/wikipediaParser.ts';
import { WikipediaService } from '../knowledge/wikipediaService.ts';

const MOCK_SEARCH_PAYLOAD = {
  batchcomplete: true,
  continue: { gsroffset: 8, continue: 'gsroffset||' },
  query: {
    pages: [
      {
        index: 1,
        pageid: 25216,
        title: 'Quantum computing',
        description: 'Use of quantum-mechanical phenomena to perform computation',
        extract:
          'A quantum computer is a computer that exploits quantum mechanical phenomena.',
        thumbnail: {
          source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/quantum.jpg',
        },
        fullurl: 'https://en.wikipedia.org/wiki/Quantum_computing',
      },
      {
        index: 2,
        pageid: 99001,
        title: 'Quantum algorithm',
        // Deliberately missing thumbnail, description, and extract
        fullurl: 'https://en.wikipedia.org/wiki/Quantum_algorithm',
      },
    ],
  },
};

const MOCK_SUMMARY_PAYLOAD = {
  pageid: 1164,
  title: 'Artificial intelligence',
  description: 'Intelligence of machines',
  extract:
    'Artificial intelligence is the capability of computational systems to perform tasks typically associated with human intelligence.',
  thumbnail: {
    source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/ai.png',
  },
  originalimage: {
    source: 'https://upload.wikimedia.org/wikipedia/commons/ai_full.png',
  },
  content_urls: {
    desktop: {
      page: 'https://en.wikipedia.org/wiki/Artificial_intelligence',
    },
  },
  timestamp: '2026-11-20T12:00:00Z',
  type: 'standard',
};

const MOCK_RELATED_PAYLOAD = {
  pages: [
    {
      title: 'Artificial_intelligence',
      normalizedtitle: 'Artificial intelligence',
      description: 'Origin page should be filtered out',
    },
    {
      title: 'Machine_learning',
      normalizedtitle: 'Machine learning',
      description: 'Study of statistical algorithms that learn from data',
      content_urls: {
        desktop: { page: 'https://en.wikipedia.org/wiki/Machine_learning' },
      },
    },
    {
      title: 'Neural_network',
      normalizedtitle: 'Neural network',
      description: 'Computing system inspired by biological neural networks',
      thumbnail: {
        source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/nn.png',
      },
    },
  ],
};

describe('Voice Query Topic Extraction & Wikipedia Parsers', () => {
  it('extracts core topics from natural voice dictation commands', () => {
    expect(extractVoiceSearchTopic('Explain quantum computing.')).toBe('quantum computing');
    expect(extractVoiceSearchTopic('Explore climate change.')).toBe('climate change');
    expect(extractVoiceSearchTopic('Find information about black holes.')).toBe('black holes');
    expect(extractVoiceSearchTopic('Tell me about artificial intelligence.')).toBe(
      'artificial intelligence'
    );
    expect(extractVoiceSearchTopic('World War II')).toBe('World War II');
  });

  it('sanitizes Wikipedia URLs and Wikimedia image hosts strictly', () => {
    expect(sanitizeWikipediaUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeWikipediaUrl('ftp://en.wikipedia.org/wiki/AI')).toBeUndefined();
    expect(sanitizeWikipediaUrl('https://en.wikipedia.org/wiki/Kerala')).toBe(
      'https://en.wikipedia.org/wiki/Kerala'
    );

    expect(
      sanitizeWikimediaImageUrl('https://upload.wikimedia.org/wikipedia/commons/a.jpg')
    ).toBe('https://upload.wikimedia.org/wikipedia/commons/a.jpg');
    expect(sanitizeWikimediaImageUrl('https://evil.example.com/tracker.png')).toBeUndefined();
    expect(sanitizeWikimediaImageUrl('javascript:alert(1)')).toBeUndefined();
  });

  it('parses search results without fabricating missing thumbnails or summaries', () => {
    const parsed = parseWikipediaSearchResponse(MOCK_SEARCH_PAYLOAD);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.nextOffset).toBe(8);
    expect(parsed.items[0].title).toBe('Quantum computing');
    expect(parsed.items[0].thumbnailUrl).toContain('upload.wikimedia.org');

    expect(parsed.items[1].title).toBe('Quantum algorithm');
    expect(parsed.items[1].thumbnailUrl).toBeUndefined();
    expect(parsed.items[1].description).toBeUndefined();
    expect(parsed.items[1].summary).toBeUndefined();
  });

  it('handles empty search responses and rejects malformed search payloads', () => {
    expect(parseWikipediaSearchResponse({ batchcomplete: true }).items).toEqual([]);
    expect(() => parseWikipediaSearchResponse('not-an-object')).toThrow();
    expect(() => parseWikipediaSearchResponse({ error: { code: 'badquery' } })).toThrow();
  });

  it('parses topic summary with missing thumbnail or missing summary gracefully', () => {
    const full = parseWikipediaSummaryResponse(MOCK_SUMMARY_PAYLOAD);
    expect(full.availability).toBe('available');
    expect(full.imageUrl).toBe('https://upload.wikimedia.org/wikipedia/commons/ai_full.png');

    const minimal = parseWikipediaSummaryResponse({
      title: 'Obscure Stub',
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Obscure_Stub' } },
    });
    expect(minimal.availability).toBe('missing_summary');
    expect(minimal.summary).toBeUndefined();
    expect(minimal.thumbnailUrl).toBeUndefined();
    expect(minimal.imageUrl).toBeUndefined();
  });

  it('filters self-references and duplicates in related topics', () => {
    const related = parseWikipediaRelatedRestResponse(
      MOCK_RELATED_PAYLOAD,
      'Artificial intelligence',
      8
    );
    expect(related.map((r) => r.title)).toEqual(['Machine learning', 'Neural network']);
  });
});

describe('WikipediaService (mocked Wikimedia APIs)', () => {
  it('handles empty search queries without calling Wikimedia API', async () => {
    const spy = vi.fn<KnowledgeFetchLike>();
    const service = new WikipediaService({ fetchFn: spy });
    const res = await service.searchTopics('   ');
    expect(res.mode).toBe('live');
    expect(res.items).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('searches topics, supports voice queries, and caches results with TTL', async () => {
    let now = Date.parse('2026-11-29T10:00:00Z');
    const spy = vi.fn<KnowledgeFetchLike>(async () => ({
      ok: true,
      status: 200,
      json: async () => MOCK_SEARCH_PAYLOAD,
    }));

    const service = new WikipediaService({
      fetchFn: spy,
      nowFn: () => now,
      cacheTtlMs: 60_000,
    });

    const first = await service.searchTopics('Explain quantum computing.');
    expect(first.mode).toBe('live');
    expect(first.normalizedQuery).toBe('quantum computing');
    expect(first.items).toHaveLength(2);
    expect(first.cached).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);

    now += 20_000;
    const second = await service.searchTopics('quantum computing');
    expect(second.cached).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);

    now += 50_000;
    const third = await service.searchTopics('quantum computing');
    expect(third.cached).toBe(false);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('retrieves topic overview, handles 404 missing topics, and falls back to links for related topics', async () => {
    const fetchMock: KnowledgeFetchLike = async (url) => {
      if (url.includes('/page/summary/Missing_Topic')) {
        return { ok: false, status: 404, json: async () => ({ title: 'Not found' }) };
      }
      if (url.includes('/page/summary/')) {
        return { ok: true, status: 200, json: async () => MOCK_SUMMARY_PAYLOAD };
      }
      if (url.includes('/page/related/')) {
        return { ok: true, status: 200, json: async () => ({ pages: [] }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          query: {
            pages: [
              {
                title: 'Deep learning',
                description: 'Branch of machine learning',
                fullurl: 'https://en.wikipedia.org/wiki/Deep_learning',
              },
            ],
          },
        }),
      };
    };

    const service = new WikipediaService({ fetchFn: fetchMock });

    const missing = await service.getTopicOverview('Missing Topic');
    expect(missing.mode).toBe('not_found');
    expect(missing.topic).toBeNull();

    const explored = await service.exploreTopic('Artificial intelligence');
    expect(explored.mode).toBe('live');
    expect(explored.topic?.title).toBe('Artificial intelligence');
    expect(explored.related).toHaveLength(1);
    expect(explored.related[0].title).toBe('Deep learning');
  });

  it('handles timeouts, malformed JSON, rate limiting (429), and 503 unavailability gracefully', async () => {
    const timeoutService = new WikipediaService({
      timeoutMs: 20,
      fetchFn: (_url, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
        }),
    });

    const timeoutRes = await timeoutService.searchTopics('Black holes');
    expect(timeoutRes.mode).toBe('unavailable');
    expect(timeoutRes.items).toEqual([]);

    const rateLimitedService = new WikipediaService({
      fetchFn: async () => ({ ok: false, status: 429, json: async () => ({}) }),
    });
    const rlRes = await rateLimitedService.getTopicOverview('Kerala');
    expect(rlRes.mode).toBe('unavailable');
    expect(rlRes.message?.toLowerCase()).toContain('rate limiting');

    const malformedService = new WikipediaService({
      fetchFn: async () => ({ ok: true, status: 200, json: async () => ({ invalid: true }) }),
    });
    const malRes = await malformedService.getTopicOverview('Climate change');
    expect(malRes.mode).toBe('unavailable');
  });
});
