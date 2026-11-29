import { describe, expect, it, vi } from 'vitest';
import { researchToAudioBriefing } from '../../utils/audioAdapter.ts';
import {
  formatPaperAuthors,
  getMetadataAvailabilityLabel,
  researchPaperToLearningResource,
} from '../../utils/researchAdapter.ts';
import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';
import {
  deduplicateAndMergePapers,
  normalizeCrossrefWork,
  normalizeDoi,
  normalizeOpenAlexWork,
  reconstructOpenAlexAbstract,
  sanitizeAcademicUrl,
  stripJatsXml,
} from '../research/normalizer.ts';
import { ResearchService } from '../research/researchService.ts';
import type { ResearchFetchLike } from '../research/types.ts';

const MOCK_OPENALEX_SEARCH = {
  meta: { count: 42 },
  results: [
    {
      id: 'https://openalex.org/W2741809807',
      doi: 'https://doi.org/10.1038/s41586-020-2649-2',
      title: 'Attention Mechanisms in Climate Modeling',
      publication_year: 2024,
      publication_date: '2024-05-14',
      type: 'article',
      cited_by_count: 118,
      open_access: {
        is_oa: true,
        oa_url: 'https://arxiv.org/pdf/2405.00001',
      },
      best_oa_location: {
        pdf_url: 'https://arxiv.org/pdf/2405.00001',
      },
      primary_location: {
        landing_page_url: 'https://www.nature.com/articles/s41586-020-2649-2',
        source: {
          display_name: 'Nature Climate Science',
          host_organization_name: 'Springer Nature',
        },
      },
      authorships: [
        { author: { display_name: 'Asha Menon' } },
        { author: { display_name: 'David Chen' } },
      ],
      abstract_inverted_index: {
        Deep: [0],
        neural: [1],
        networks: [2],
        improve: [3],
        seasonal: [4],
        rainfall: [5],
        'forecasts.': [6],
      },
      topics: [{ display_name: 'Climate modeling' }, { display_name: 'Machine learning' }],
    },
    {
      id: 'https://openalex.org/W999000111',
      title: 'Minimal Record Without DOI Or Authors',
      primary_location: {
        landing_page_url: 'javascript:alert(1)',
      },
      open_access: { is_oa: false },
    },
  ],
};

const MOCK_CROSSREF_SEARCH = {
  message: {
    'total-results': 15,
    items: [
      {
        DOI: '10.1038/S41586-020-2649-2',
        title: ['Attention Mechanisms in Climate Modeling'],
        author: [{ given: 'Asha', family: 'Menon' }, { given: 'David', family: 'Chen' }],
        'published-print': { 'date-parts': [[2024, 5, 14]] },
        'container-title': ['Nature Climate Science'],
        publisher: 'Springer Nature',
        abstract:
          '<jats:title>Abstract</jats:title><jats:p>Deep neural networks improve seasonal rainfall forecasts across tropical basins.</jats:p>',
        URL: 'https://doi.org/10.1038/s41586-020-2649-2',
        type: 'journal-article',
        subject: ['Atmospheric Science'],
        'is-referenced-by-count': 125,
      },
      {
        DOI: '10.1126/science.sleep.2025',
        title: ['Sleep Architecture and Memory Consolidation'],
        author: [{ given: 'Elena', family: 'Rostova' }],
        issued: { 'date-parts': [[2025]] },
        'container-title': ['Science Advances'],
        publisher: 'AAAS',
        URL: 'https://www.science.org/doi/10.1126/science.sleep.2025',
        type: 'journal-article',
      },
    ],
  },
};

describe('Research Normalizer & Voice Query Helpers', () => {
  it('extracts clean research topics from natural voice commands', () => {
    expect(extractVoiceSearchTopic('Find research papers about artificial intelligence.')).toBe(
      'artificial intelligence'
    );
    expect(extractVoiceSearchTopic('Research climate change.')).toBe('climate change');
    expect(extractVoiceSearchTopic('Show me studies about sleep.')).toBe('sleep');
    expect(extractVoiceSearchTopic('Find papers on machine learning.')).toBe('machine learning');
    expect(extractVoiceSearchTopic('research')).toBe('research');
  });

  it('normalizes DOIs and blocks unsafe or private URLs', () => {
    expect(normalizeDoi('https://doi.org/10.1038/S41586-020-2649-2.')).toBe(
      '10.1038/s41586-020-2649-2'
    );
    expect(normalizeDoi('doi:10.1126/SCIENCE.123')).toBe('10.1126/science.123');
    expect(normalizeDoi('not-a-doi')).toBeUndefined();

    expect(sanitizeAcademicUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeAcademicUrl('http://127.0.0.1:8080/internal')).toBeUndefined();
    expect(sanitizeAcademicUrl('http://169.254.169.254/latest/meta-data')).toBeUndefined();
    expect(sanitizeAcademicUrl('https://arxiv.org/pdf/2405.00001')).toBe(
      'https://arxiv.org/pdf/2405.00001'
    );
  });

  it('reconstructs OpenAlex inverted-index abstracts and strips Crossref JATS XML', () => {
    expect(
      reconstructOpenAlexAbstract({
        Spaced: [0],
        retrieval: [1],
        helps: [2],
        'learning.': [3],
      })
    ).toBe('Spaced retrieval helps learning.');
    expect(reconstructOpenAlexAbstract(null)).toBeUndefined();
    expect(reconstructOpenAlexAbstract({})).toBeUndefined();

    expect(
      stripJatsXml('<jats:title>Abstract</jats:title><jats:p>Clean &amp; clear study.</jats:p>')
    ).toBe('Clean & clear study.');
  });

  it('handles missing authors, dates, abstracts, and unsafe URLs without fabricating data', () => {
    const minimalOa = normalizeOpenAlexWork(MOCK_OPENALEX_SEARCH.results[1]);
    expect(minimalOa).not.toBeNull();
    expect(minimalOa?.authors).toEqual([]);
    expect(minimalOa?.publicationYear).toBeUndefined();
    expect(minimalOa?.abstract).toBeUndefined();
    expect(minimalOa?.url).toBe('https://openalex.org/W999000111');
    expect(minimalOa?.metadataAvailability).toBe('metadata_only');
    expect(formatPaperAuthors(minimalOa!.authors)).toBe('Authors unavailable');

    const crNoAbstract = normalizeCrossrefWork(MOCK_CROSSREF_SEARCH.message.items[1]);
    expect(crNoAbstract?.abstract).toBeUndefined();
    expect(crNoAbstract?.publicationYear).toBe(2025);
    expect(crNoAbstract?.openAccess).toBe(false);
    expect(crNoAbstract?.metadataAvailability).toBe('metadata_only');
  });

  it('deduplicates and merges matching papers across OpenAlex and Crossref by DOI', () => {
    const oaPaper = normalizeOpenAlexWork(MOCK_OPENALEX_SEARCH.results[0])!;
    const crPaper = normalizeCrossrefWork(MOCK_CROSSREF_SEARCH.message.items[0])!;

    const merged = deduplicateAndMergePapers([oaPaper, crPaper]);
    expect(merged).toHaveLength(1);
    expect(merged[0].providers).toEqual(['openalex', 'crossref']);
    expect(merged[0].providerLabel).toBe('OpenAlex · Crossref');
    expect(merged[0].openAccess).toBe(true);
    expect(merged[0].openAccessUrl).toBe('https://arxiv.org/pdf/2405.00001');
    expect(merged[0].citationCount).toBe(125);
    expect(merged[0].metadataAvailability).toBe('full_text');
    expect(merged[0].abstract).toContain('tropical basins');
  });
});

describe('ResearchService (mocked OpenAlex + Crossref)', () => {
  it('handles empty search queries without making network calls', async () => {
    const spy = vi.fn<ResearchFetchLike>();
    const service = new ResearchService({ fetchFn: spy });
    const res = await service.searchPapers('   ');
    expect(res.mode).toBe('live');
    expect(res.items).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('combines OpenAlex, Crossref and Semantic Scholar results with deduplication and TTL caching', async () => {
    let now = Date.parse('2026-11-29T10:00:00Z');
    const spy = vi.fn<ResearchFetchLike>(async (url) => {
      if (url.includes('api.openalex.org')) {
        return { ok: true, status: 200, json: async () => MOCK_OPENALEX_SEARCH };
      }
      if (url.includes('api.semanticscholar.org')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            total: 1,
            data: [
              {
                paperId: '6453f6adaf0b8d5b8535a28c3cc95fa815616b77',
                title: 'Attention Mechanisms in Climate Modeling',
                abstract: 'Deep neural networks improve seasonal rainfall forecasts.',
                year: 2024,
                venue: 'Nature Climate Science',
                citationCount: 135,
                isOpenAccess: true,
                openAccessPdf: { url: 'https://arxiv.org/pdf/2405.00001' },
                externalIds: { DOI: '10.1038/s41586-020-2649-2' },
                authors: [{ name: 'Asha Menon' }],
              },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => MOCK_CROSSREF_SEARCH };
    });

    const service = new ResearchService({
      fetchFn: spy,
      nowFn: () => now,
      cacheTtlMs: 60_000,
    });

    const first = await service.searchPapers('Find research papers about climate modeling.', {
      limit: 10,
      page: 1,
    });

    expect(first.mode).toBe('live');
    expect(first.normalizedQuery).toBe('climate modeling');
    expect(first.providersUsed).toEqual(['openalex', 'crossref', 'semanticscholar']);
    expect(first.failedProviders).toEqual([]);
    expect(first.items.length).toBeGreaterThanOrEqual(3);
    expect(first.cached).toBe(false);
    expect(spy).toHaveBeenCalledTimes(3);

    now += 15_000;
    const second = await service.searchPapers('climate modeling', { limit: 10, page: 1 });
    expect(second.cached).toBe(true);
    expect(spy).toHaveBeenCalledTimes(3);

    now += 60_000;
    const third = await service.searchPapers('climate modeling', { limit: 10, page: 1 });
    expect(third.cached).toBe(false);
    expect(spy).toHaveBeenCalledTimes(6);
  });

  it('returns partial results when OpenAlex and Semantic Scholar fail while Crossref succeeds', async () => {
    const fetchMock: ResearchFetchLike = async (url) => {
      if (url.includes('api.openalex.org') || url.includes('api.semanticscholar.org')) {
        return { ok: false, status: 429, json: async () => ({ error: 'rate limit' }) };
      }
      return { ok: true, status: 200, json: async () => MOCK_CROSSREF_SEARCH };
    };

    const service = new ResearchService({ fetchFn: fetchMock });
    const res = await service.searchPapers('sleep');

    expect(res.mode).toBe('partial');
    expect(res.providersUsed).toEqual(['crossref']);
    expect(res.failedProviders).toHaveLength(2);
    expect(res.items).toHaveLength(2);
  });

  it('handles provider timeouts and total outages gracefully', async () => {
    const timeoutService = new ResearchService({
      timeoutMs: 20,
      fetchFn: (_url, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    });

    const res = await timeoutService.searchPapers('quantum computing');
    expect(res.mode).toBe('unavailable');
    expect(res.items).toEqual([]);
    expect(res.failedProviders).toHaveLength(3);
    expect(res.failedProviders[0].reason.toLowerCase()).toContain('timed out');
  });

  it('resolves paper details by DOI and returns not_found for unknown identifiers', async () => {
    const fetchMock: ResearchFetchLike = async (url) => {
      if (url.includes('api.openalex.org/works/')) {
        return { ok: true, status: 200, json: async () => MOCK_OPENALEX_SEARCH.results[0] };
      }
      if (url.includes('api.crossref.org/works/')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ message: MOCK_CROSSREF_SEARCH.message.items[0] }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const service = new ResearchService({ fetchFn: fetchMock });
    const found = await service.getPaperById('10.1038/s41586-020-2649-2');
    expect(found.mode).toBe('live');
    expect(found.paper?.title).toBe('Attention Mechanisms in Climate Modeling');
    expect(found.paper?.providers).toEqual(['openalex', 'crossref']);

    const missing = await service.getPaperById('invalid-unknown-id');
    expect(missing.mode).toBe('not_found');
    expect(missing.paper).toBeNull();
  });

  it('adapts academic papers transparently for ELIO Library and real TTS Listen playback', () => {
    const paperWithAbstract = normalizeOpenAlexWork(MOCK_OPENALEX_SEARCH.results[0])!;
    const paperMetadataOnly = normalizeCrossrefWork(MOCK_CROSSREF_SEARCH.message.items[1])!;

    const ttsAbstract = researchToAudioBriefing(paperWithAbstract);
    expect(ttsAbstract.spokenTextKind).toBe('Reading paper abstract');
    expect(ttsAbstract.transcriptPreview).toContain('Deep neural networks improve seasonal rainfall');
    expect(ttsAbstract.sourceUrl).toBe('https://arxiv.org/pdf/2405.00001');

    const ttsMetadata = researchToAudioBriefing(paperMetadataOnly);
    expect(ttsMetadata.spokenTextKind).toBe('Reading available paper metadata');
    expect(ttsMetadata.transcriptPreview).toContain('Elena Rostova');
    expect(ttsMetadata.transcriptPreview).toContain('Science Advances');

    const libResource = researchPaperToLearningResource(paperWithAbstract);
    expect(libResource.type).toBe('Research');
    expect(libResource.isDemo).toBe(false);
    expect(libResource.researchMeta?.doi).toBe('10.1038/s41586-020-2649-2');
    expect(getMetadataAvailabilityLabel(paperWithAbstract.metadataAvailability)).toBe(
      'Full-text link available'
    );
    expect(getMetadataAvailabilityLabel(paperMetadataOnly.metadataAvailability)).toBe(
      'Metadata only'
    );
  });
});
