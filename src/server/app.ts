import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DEMO_AUDIO_BRIEFINGS,
  DEMO_NEWS,
  DEMO_RESOURCES,
  SEARCH_SUGGESTIONS,
  TRENDING_TOPICS,
} from '../data/demoData.ts';
import type {
  AcademicResearchPaper,
  ArchiveAccessStatus,
  ArchiveMediaType,
  ArchiveResource,
  BookAvailability,
  BookResource,
  EducationalVideo,
  HealthResponse,
  LearningResource,
  NewsStory,
  ResearchProvider,
  VideoResourceType,
} from '../types/elio.ts';
import {
  AIProviderError,
  sanitizeAiExplainInput,
  sanitizeAiSummarizeInput,
  sanitizeAiVoiceInput,
  type AIProvider,
} from './ai/provider.ts';
import { ArchiveService } from './archive/archiveService.ts';
import { GoogleBooksService } from './books/googleBooksService.ts';
import { sanitizeBookUrl, validateBookVolumeId } from './books/normalizer.ts';
import type { AppConfig } from './config.ts';
import {
  addVoiceBookmark,
  assignResourceToCollection,
  createCollection,
  deleteVoiceBookmark,
  getCollections,
  getLatestVoiceSession,
  getListeningHistory,
  getRecentViews,
  getSavedItemsMeta,
  getSavedResourceIds,
  getVoiceBookmarks,
  recordListeningProgress,
  recordRecentView,
  toggleSavedResource,
  upsertVoiceSession,
  type ElioDatabase,
  type SavedItemSnapshot,
} from './db.ts';
import {
  computeMetadataAvailability,
  formatProviderLabel,
  normalizeDoi,
  sanitizeAcademicUrl,
} from './research/normalizer.ts';
import { ResearchService } from './research/researchService.ts';
import { sanitizeHttpUrl } from './rss/parser.ts';
import { RssDiscoveryService } from './rss/service.ts';
import { listConfiguredSources } from './rss/sources.ts';
import { WikipediaService } from './knowledge/wikipediaService.ts';
import {
  buildYouTubeSearchUrl,
  sanitizeVideoUrl,
  validatePageToken,
  validateVideoId,
} from './videos/normalizer.ts';
import { VideoService } from './videos/videoService.ts';

interface ApiError extends Error {
  statusCode?: number;
}

function createHttpError(statusCode: number, message: string): ApiError {
  const err: ApiError = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function sanitizeSnapshot(raw: unknown): SavedItemSnapshot | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as { kind?: unknown; item?: unknown };
  if ((rec.kind !== 'resource' && rec.kind !== 'news') || !rec.item || typeof rec.item !== 'object') {
    return undefined;
  }

  const item = rec.item as Record<string, unknown>;
  const id = typeof item.id === 'string' ? item.id.trim().slice(0, 100) : '';
  const source = typeof item.source === 'string' ? item.source.trim().slice(0, 120) : '';
  if (!id || !source) return undefined;

  const safeUrl = sanitizeHttpUrl(item.url);
  const safeImageUrl = sanitizeHttpUrl(item.imageUrl);

  if (rec.kind === 'resource') {
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 240) : '';
    if (!title) return undefined;
    const rawResearch = item.researchMeta;
    let researchMeta: AcademicResearchPaper | undefined;
    if (rawResearch && typeof rawResearch === 'object') {
      const rm = rawResearch as Record<string, unknown>;
      const rmTitle = typeof rm.title === 'string' ? rm.title.trim().slice(0, 300) : title;
      const providers = Array.isArray(rm.providers)
        ? rm.providers.filter(
            (p): p is ResearchProvider =>
              p === 'openalex' || p === 'crossref' || p === 'semanticscholar'
          )
        : [];
      const primaryProvider: ResearchProvider =
        rm.provider === 'openalex' ||
        rm.provider === 'crossref' ||
        rm.provider === 'semanticscholar'
          ? rm.provider
          : providers[0] ?? 'openalex';
      const finalProviders: ResearchProvider[] =
        providers.length > 0 ? providers : [primaryProvider];

      const doi = normalizeDoi(rm.doi);
      const rmUrl = sanitizeAcademicUrl(rm.url);
      const oaUrl = sanitizeAcademicUrl(rm.openAccessUrl);
      const openAccess = Boolean(rm.openAccess);
      const abstract =
        typeof rm.abstract === 'string' && rm.abstract.trim()
          ? rm.abstract.trim().slice(0, 3000)
          : undefined;

      researchMeta = {
        id: typeof rm.id === 'string' && rm.id.trim() ? rm.id.trim().slice(0, 100) : id,
        title: rmTitle,
        authors: Array.isArray(rm.authors)
          ? rm.authors
              .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
              .slice(0, 25)
              .map((a) => a.trim().slice(0, 120))
          : [],
        ...(typeof rm.publicationYear === 'number' &&
        Number.isInteger(rm.publicationYear) &&
        rm.publicationYear >= 1500 &&
        rm.publicationYear <= 2100
          ? { publicationYear: rm.publicationYear }
          : {}),
        ...(typeof rm.publishedDate === 'string' && rm.publishedDate.trim()
          ? { publishedDate: rm.publishedDate.trim().slice(0, 32) }
          : {}),
        ...(typeof rm.journal === 'string' && rm.journal.trim()
          ? { journal: rm.journal.trim().slice(0, 200) }
          : {}),
        ...(typeof rm.publisher === 'string' && rm.publisher.trim()
          ? { publisher: rm.publisher.trim().slice(0, 200) }
          : {}),
        ...(abstract ? { abstract } : {}),
        ...(doi ? { doi } : {}),
        ...(rmUrl ? { url: rmUrl } : {}),
        provider: primaryProvider,
        providers: finalProviders,
        providerLabel: formatProviderLabel(finalProviders),
        openAccess,
        ...(openAccess && oaUrl ? { openAccessUrl: oaUrl } : {}),
        ...(typeof rm.citationCount === 'number' &&
        Number.isFinite(rm.citationCount) &&
        rm.citationCount >= 0
          ? { citationCount: Math.floor(rm.citationCount) }
          : {}),
        ...(typeof rm.workType === 'string' && rm.workType.trim()
          ? { workType: rm.workType.trim().slice(0, 60) }
          : {}),
        topics: Array.isArray(rm.topics)
          ? rm.topics
              .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
              .slice(0, 8)
              .map((t) => t.trim().slice(0, 80))
          : [],
        metadataAvailability: computeMetadataAvailability({
          openAccess,
          openAccessUrl: oaUrl,
          abstract,
        }),
      };
    }

    const rawVideo = item.videoMeta;
    let videoMeta: EducationalVideo | undefined;
    if (rawVideo && typeof rawVideo === 'object') {
      const vm = rawVideo as Record<string, unknown>;
      const vmTitle = typeof vm.title === 'string' && vm.title.trim() ? vm.title.trim().slice(0, 240) : title;
      const vmVideoUrl = sanitizeVideoUrl(vm.videoUrl) ?? safeUrl ?? buildYouTubeSearchUrl(vmTitle);
      const vmEmbedUrl = sanitizeVideoUrl(vm.embedUrl);
      const vmThumb = sanitizeVideoUrl(vm.thumbnail) ?? safeImageUrl;
      const vmEmbeddable = Boolean(vm.embeddable && vmEmbedUrl);
      const vmSource = vm.source === 'youtube' ? 'youtube' : 'curated';
      const vmType: VideoResourceType =
        vm.resourceType === 'Lecture' ||
        vm.resourceType === 'Tutorial' ||
        vm.resourceType === 'Course' ||
        vm.resourceType === 'Documentary' ||
        vm.resourceType === 'Explainer'
          ? vm.resourceType
          : 'Video';

      videoMeta = {
        id: typeof vm.id === 'string' && vm.id.trim() ? vm.id.trim().slice(0, 100) : id,
        videoId:
          typeof vm.videoId === 'string' && vm.videoId.trim() ? vm.videoId.trim().slice(0, 100) : id,
        title: vmTitle,
        description:
          typeof vm.description === 'string' ? vm.description.trim().slice(0, 2500) : '',
        ...(vmThumb ? { thumbnail: vmThumb } : {}),
        channelTitle:
          typeof vm.channelTitle === 'string' && vm.channelTitle.trim()
            ? vm.channelTitle.trim().slice(0, 180)
            : source,
        ...(typeof vm.channelId === 'string' && vm.channelId.trim()
          ? { channelId: vm.channelId.trim().slice(0, 80) }
          : {}),
        ...(typeof vm.publishedAt === 'string' && vm.publishedAt.trim()
          ? { publishedAt: vm.publishedAt.trim().slice(0, 40) }
          : {}),
        ...(typeof vm.duration === 'string' && vm.duration.trim()
          ? { duration: vm.duration.trim().slice(0, 24) }
          : {}),
        ...(typeof vm.durationSeconds === 'number' &&
        Number.isFinite(vm.durationSeconds) &&
        vm.durationSeconds >= 0
          ? { durationSeconds: Math.floor(vm.durationSeconds) }
          : {}),
        videoUrl: vmVideoUrl,
        ...(vmEmbeddable && vmEmbedUrl ? { embedUrl: vmEmbedUrl } : {}),
        embeddable: vmEmbeddable,
        source: vmSource,
        sourceLabel: vmSource === 'youtube' ? 'YouTube' : 'ELIO Curated Collection',
        resourceType: vmType,
        ...(typeof vm.topic === 'string' && vm.topic.trim()
          ? { topic: vm.topic.trim().slice(0, 100) }
          : {}),
        ...(typeof vm.relevance === 'string' && vm.relevance.trim()
          ? { relevance: vm.relevance.trim().slice(0, 160) }
          : {}),
        isLive: vmSource === 'youtube',
        isDemo: vmSource !== 'youtube',
      };
    }

    const rawBook = item.bookMeta;
    let bookMeta: BookResource | undefined;
    if (rawBook && typeof rawBook === 'object') {
      const bm = rawBook as Record<string, unknown>;
      const bmVolId = validateBookVolumeId(bm.volumeId ?? bm.id ?? id);
      if (bmVolId) {
        const bmTitle =
          typeof bm.title === 'string' && bm.title.trim() ? bm.title.trim().slice(0, 240) : title;
        const bmAvailability: BookAvailability =
          bm.availability === 'free_ebook' ||
          bm.availability === 'partial_preview' ||
          bm.availability === 'snippet' ||
          bm.availability === 'metadata_only'
            ? bm.availability
            : 'metadata_only';
        const bmThumb = sanitizeBookUrl(bm.thumbnail, true) ?? safeImageUrl;
        const bmPreview = sanitizeBookUrl(bm.previewLink, true);
        const bmInfo = sanitizeBookUrl(bm.infoLink, true);
        const bmWebReader = sanitizeBookUrl(bm.webReaderLink, true);

        bookMeta = {
          id: `book-${bmVolId}`,
          volumeId: bmVolId,
          title: bmTitle,
          ...(typeof bm.subtitle === 'string' && bm.subtitle.trim()
            ? { subtitle: bm.subtitle.trim().slice(0, 220) }
            : {}),
          authors: Array.isArray(bm.authors)
            ? bm.authors
                .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
                .slice(0, 12)
                .map((a) => a.trim().slice(0, 120))
            : [],
          ...(typeof bm.publisher === 'string' && bm.publisher.trim()
            ? { publisher: bm.publisher.trim().slice(0, 180) }
            : {}),
          ...(typeof bm.publishedDate === 'string' && bm.publishedDate.trim()
            ? { publishedDate: bm.publishedDate.trim().slice(0, 32) }
            : {}),
          ...(typeof bm.description === 'string' && bm.description.trim()
            ? { description: bm.description.trim().slice(0, 2600) }
            : {}),
          ...(bmThumb ? { thumbnail: bmThumb } : {}),
          ...(typeof bm.isbn10 === 'string' && bm.isbn10.trim()
            ? { isbn10: bm.isbn10.trim().slice(0, 32) }
            : {}),
          ...(typeof bm.isbn13 === 'string' && bm.isbn13.trim()
            ? { isbn13: bm.isbn13.trim().slice(0, 32) }
            : {}),
          ...(typeof bm.pageCount === 'number' &&
          Number.isInteger(bm.pageCount) &&
          bm.pageCount > 0
            ? { pageCount: bm.pageCount }
            : {}),
          categories: Array.isArray(bm.categories)
            ? bm.categories
                .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
                .slice(0, 6)
                .map((c) => c.trim().slice(0, 100))
            : [],
          ...(typeof bm.language === 'string' && bm.language.trim()
            ? { language: bm.language.trim().slice(0, 16) }
            : {}),
          ...(bmPreview ? { previewLink: bmPreview } : {}),
          ...(bmInfo ? { infoLink: bmInfo } : {}),
          ...(bmWebReader ? { webReaderLink: bmWebReader } : {}),
          availability: bmAvailability,
          availabilityLabel:
            typeof bm.availabilityLabel === 'string' && bm.availabilityLabel.trim()
              ? bm.availabilityLabel.trim().slice(0, 120)
              : 'Google Books metadata',
          isEbook: Boolean(bm.isEbook),
          publicDomain: Boolean(bm.publicDomain),
          source: 'Google Books',
          isLive: true,
        };
      }
    }

    const rawArchive = item.archiveMeta;
    let archiveMeta: ArchiveResource | undefined;
    if (rawArchive && typeof rawArchive === 'object') {
      const am = rawArchive as Record<string, unknown>;
      const amIdent =
        typeof am.identifier === 'string' && /^[A-Za-z0-9._-]{2,120}$/.test(am.identifier.trim())
          ? am.identifier.trim()
          : undefined;
      if (amIdent) {
        const amTitle =
          typeof am.title === 'string' && am.title.trim() ? am.title.trim().slice(0, 240) : title;
        const amMediaType: ArchiveMediaType =
          am.mediaType === 'texts' ||
          am.mediaType === 'audio' ||
          am.mediaType === 'movies' ||
          am.mediaType === 'education'
            ? am.mediaType
            : 'other';
        const amAccessStatus: ArchiveAccessStatus =
          am.accessStatus === 'open_access' ||
          am.accessStatus === 'restricted_or_borrow' ||
          am.accessStatus === 'check_item_page'
            ? am.accessStatus
            : 'check_item_page';
        const amItemUrl =
          sanitizeHttpUrl(am.itemUrl) ?? `https://archive.org/details/${encodeURIComponent(amIdent)}`;
        const amThumb = sanitizeHttpUrl(am.thumbnailUrl) ?? safeImageUrl;
        const amLicense = sanitizeHttpUrl(am.licenseUrl);

        archiveMeta = {
          id: `ia-${amIdent}`,
          identifier: amIdent,
          title: amTitle,
          creators: Array.isArray(am.creators)
            ? am.creators
                .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
                .slice(0, 6)
                .map((c) => c.trim().slice(0, 120))
            : [],
          ...(typeof am.description === 'string' && am.description.trim()
            ? { description: am.description.trim().slice(0, 2200) }
            : {}),
          ...(typeof am.year === 'string' && am.year.trim()
            ? { year: am.year.trim().slice(0, 24) }
            : {}),
          mediaType: amMediaType,
          mediaTypeLabel:
            typeof am.mediaTypeLabel === 'string' && am.mediaTypeLabel.trim()
              ? am.mediaTypeLabel.trim().slice(0, 60)
              : 'Archive Item',
          collectionLabels: Array.isArray(am.collectionLabels)
            ? am.collectionLabels
                .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
                .slice(0, 4)
                .map((c) => c.trim().slice(0, 80))
            : [],
          formats: Array.isArray(am.formats)
            ? am.formats
                .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
                .slice(0, 8)
                .map((f) => f.trim().slice(0, 48))
            : [],
          ...(amLicense ? { licenseUrl: amLicense } : {}),
          rightsNotice:
            typeof am.rightsNotice === 'string' && am.rightsNotice.trim()
              ? am.rightsNotice.trim().slice(0, 240)
              : 'Check Internet Archive item page for exact rights and licensing.',
          accessStatus: amAccessStatus,
          itemUrl: amItemUrl,
          ...(amThumb ? { thumbnailUrl: amThumb } : {}),
          source: 'Internet Archive',
          isLive: true,
        };
      }
    }

    const sanitized: LearningResource = {
      id,
      title,
      description:
        typeof item.description === 'string' ? item.description.trim().slice(0, 500) : '',
      summary: typeof item.summary === 'string' ? item.summary.trim().slice(0, 1800) : '',
      keyTakeaways: Array.isArray(item.keyTakeaways)
        ? item.keyTakeaways
            .filter((k): k is string => typeof k === 'string')
            .slice(0, 6)
            .map((k) => k.slice(0, 240))
        : [],
      source,
      sourceId: typeof item.sourceId === 'string' ? item.sourceId.slice(0, 60) : undefined,
      author: typeof item.author === 'string' ? item.author.trim().slice(0, 180) : '',
      type:
        item.type === 'Article' ||
        item.type === 'Book' ||
        item.type === 'Video' ||
        item.type === 'Podcast' ||
        item.type === 'Research' ||
        item.type === 'Course' ||
        item.type === 'News' ||
        item.type === 'Archive'
          ? item.type
          : 'Article',
      topic: typeof item.topic === 'string' ? item.topic.trim().slice(0, 80) : 'General',
      durationLabel:
        typeof item.durationLabel === 'string' ? item.durationLabel.trim().slice(0, 40) : undefined,
      publishedLabel:
        typeof item.publishedLabel === 'string' ? item.publishedLabel.trim().slice(0, 60) : '',
      publishedAt: typeof item.publishedAt === 'string' ? item.publishedAt.slice(0, 40) : undefined,
      url: safeUrl,
      imageUrl: safeImageUrl,
      isDemo: Boolean(item.isDemo),
      isLive: Boolean(item.isLive),
      visualMotif: researchMeta ? 'prism' : videoMeta ? 'orbit' : bookMeta || archiveMeta ? 'arch' : 'wave',
      ...(researchMeta ? { researchMeta } : {}),
      ...(videoMeta ? { videoMeta } : {}),
      ...(bookMeta ? { bookMeta } : {}),
      ...(archiveMeta ? { archiveMeta } : {}),
    };
    return { kind: 'resource', item: sanitized };
  }

  const headline = typeof item.headline === 'string' ? item.headline.trim().slice(0, 240) : '';
  if (!headline) return undefined;
  const sanitizedNews: NewsStory = {
    id,
    headline,
    description:
      typeof item.description === 'string' ? item.description.trim().slice(0, 500) : '',
    briefingText:
      typeof item.briefingText === 'string' ? item.briefingText.trim().slice(0, 800) : '',
    source,
    sourceId: typeof item.sourceId === 'string' ? item.sourceId.slice(0, 60) : undefined,
    author: typeof item.author === 'string' ? item.author.trim().slice(0, 120) : undefined,
    publishedDate:
      typeof item.publishedDate === 'string' ? item.publishedDate.trim().slice(0, 60) : '',
    publishedAt: typeof item.publishedAt === 'string' ? item.publishedAt.slice(0, 40) : undefined,
    category:
      item.category === 'Technology' ||
      item.category === 'Science' ||
      item.category === 'Education' ||
      item.category === 'India' ||
      item.category === 'World' ||
      item.category === 'Environment'
        ? item.category
        : 'World',
    topic: typeof item.topic === 'string' ? item.topic.trim().slice(0, 80) : undefined,
    url: safeUrl,
    imageUrl: safeImageUrl,
    isSample: Boolean(item.isSample),
    isLive: Boolean(item.isLive),
  };
  return { kind: 'news', item: sanitizedNews };
}

export function createApp(
  config: AppConfig,
  database: ElioDatabase,
  aiProvider: AIProvider,
  rssService: RssDiscoveryService = new RssDiscoveryService(),
  wikipediaService: WikipediaService = new WikipediaService(),
  researchService: ResearchService = new ResearchService({
    openAlexApiKey: config.openAlexApiKey,
    crossrefMailto: config.crossrefMailto,
    semanticScholarApiKey: config.semanticScholarApiKey,
  }),
  videoService: VideoService = new VideoService({
    youtubeApiKey: config.youtubeApiKey,
  }),
  bookService: GoogleBooksService = new GoogleBooksService({
    apiKey: config.googleBooksApiKey,
  }),
  archiveService: ArchiveService = new ArchiveService()
): express.Express {
  const app = express();

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (
          config.corsOrigins.includes(origin) ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:')
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Accept'],
    })
  );

  app.use(express.json({ limit: '100kb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api')) {
        const ms = Date.now() - start;
        console.info(`[ELIO API] ${req.method} ${req.path} -> ${res.statusCode} (${ms}ms)`);
      }
    });
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const aiStatus = aiProvider.getStatus();
    const dbOk = database.status === 'connected' && database.db !== null;

    const payload: HealthResponse = {
      status: dbOk ? 'ok' : 'degraded',
      service: 'elio-api',
      environment: config.nodeEnv,
      timestamp: new Date().toISOString(),
      database: {
        status: dbOk ? 'connected' : 'error',
        driver: 'sqlite',
        ...(dbOk ? {} : { message: database.errorMessage ?? 'Database unavailable' }),
      },
      ai: aiStatus,
      integrations: {
        rss: true,
        wikipedia: true,
        research: {
          openAlex: true,
          crossref: true,
          semanticScholar: true,
          semanticScholarKeyConfigured: Boolean(config.semanticScholarApiKey),
        },
        books: {
          enabled: true,
          apiKeyConfigured: Boolean(config.googleBooksApiKey),
        },
        archive: {
          enabled: true,
        },
        videos: {
          enabled: true,
          apiKeyConfigured: Boolean(config.youtubeApiKey),
        },
      },
      demoMode: aiStatus.mode === 'demo',
    };

    res.status(dbOk ? 200 : 503).json(payload);
  });

  app.get('/api/sources', (_req: Request, res: Response) => {
    const sources = listConfiguredSources();
    res.json({
      count: sources.length,
      items: sources,
    });
  });

  app.get('/api/discover', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
      const type = typeof req.query.type === 'string' ? req.query.type.trim().slice(0, 40) : 'All';
      const category =
        typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 40) : 'All';
      const source =
        typeof req.query.source === 'string' ? req.query.source.trim().slice(0, 80) : '';
      const date = typeof req.query.date === 'string' ? req.query.date.trim().slice(0, 16) : 'all';
      const rawLimit =
        typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 18;
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 40) : 18;

      const result = await rssService.discoverResources({
        q,
        type,
        category,
        source,
        date,
        limit,
      });

      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to fetch discovery feeds right now'));
    }
  });

  app.get('/api/news/live', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
      const category =
        typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 40) : 'All';
      const source =
        typeof req.query.source === 'string' ? req.query.source.trim().slice(0, 80) : '';
      const date = typeof req.query.date === 'string' ? req.query.date.trim().slice(0, 16) : 'all';
      const rawLimit =
        typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 18;
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 40) : 18;

      const result = await rssService.discoverNews({
        q,
        category,
        source,
        date,
        limit,
      });

      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to fetch news feeds right now'));
    }
  });

  app.get('/api/knowledge/search', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
      if (!q) {
        next(createHttpError(400, 'Search query parameter "q" is required'));
        return;
      }
      const rawLimit =
        typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 8;
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 20) : 8;
      const rawOffset =
        typeof req.query.offset === 'string' ? Number.parseInt(req.query.offset, 10) : 0;
      const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(rawOffset, 200) : 0;

      const result = await wikipediaService.searchTopics(q, { limit, offset });
      if (result.mode === 'unavailable') {
        res.status(503).json({
          ...result,
          error: {
            status: 503,
            message: result.message ?? 'Wikipedia search is temporarily unavailable',
          },
        });
        return;
      }
      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to search Wikipedia right now'));
    }
  });

  app.get('/api/knowledge/topic/:title', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const title =
        typeof req.params.title === 'string' ? req.params.title.trim().slice(0, 160) : '';
      if (!title) {
        next(createHttpError(400, 'A valid topic title is required'));
        return;
      }

      const result = await wikipediaService.getTopicOverview(title);
      if (result.mode === 'not_found') {
        res.status(404).json({
          ...result,
          error: {
            status: 404,
            message: result.message ?? 'Topic not found on Wikipedia',
          },
        });
        return;
      }
      if (result.mode === 'unavailable') {
        res.status(503).json({
          ...result,
          error: {
            status: 503,
            message: result.message ?? 'Wikipedia is temporarily unavailable',
          },
        });
        return;
      }
      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to load Wikipedia topic right now'));
    }
  });

  app.get('/api/knowledge/related/:title', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const title =
        typeof req.params.title === 'string' ? req.params.title.trim().slice(0, 160) : '';
      if (!title) {
        next(createHttpError(400, 'A valid topic title is required'));
        return;
      }
      const rawLimit =
        typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 8;
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 16) : 8;

      const result = await wikipediaService.getRelatedTopics(title, limit);
      if (result.mode === 'not_found') {
        res.status(404).json({
          ...result,
          error: {
            status: 404,
            message: result.message ?? 'Topic not found on Wikipedia',
          },
        });
        return;
      }
      if (result.mode === 'unavailable') {
        res.status(503).json({
          ...result,
          error: {
            status: 503,
            message: result.message ?? 'Wikipedia related topics are temporarily unavailable',
          },
        });
        return;
      }
      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to load related Wikipedia topics right now'));
    }
  });

  app.get('/api/knowledge/explore/:title', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const title =
        typeof req.params.title === 'string' ? req.params.title.trim().slice(0, 160) : '';
      if (!title) {
        next(createHttpError(400, 'A valid topic title is required'));
        return;
      }
      const rawLimit =
        typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 8;
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 16) : 8;

      const result = await wikipediaService.exploreTopic(title, limit);
      if (result.mode === 'not_found') {
        res.status(404).json({
          ...result,
          error: {
            status: 404,
            message: result.message ?? 'Topic not found on Wikipedia',
          },
        });
        return;
      }
      if (result.mode === 'unavailable') {
        res.status(503).json({
          ...result,
          error: {
            status: 503,
            message: result.message ?? 'Wikipedia is temporarily unavailable',
          },
        });
        return;
      }
      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to explore Wikipedia topic right now'));
    }
  });

  app.get('/api/research/search', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
      if (!q) {
        next(createHttpError(400, 'Research query parameter "q" is required'));
        return;
      }

      let limit = 10;
      if (typeof req.query.limit === 'string' && req.query.limit.trim() !== '') {
        const parsedLimit = Number.parseInt(req.query.limit, 10);
        if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 20) {
          next(createHttpError(400, 'Parameter "limit" must be an integer between 1 and 20'));
          return;
        }
        limit = parsedLimit;
      }

      let page = 1;
      if (typeof req.query.page === 'string' && req.query.page.trim() !== '') {
        const parsedPage = Number.parseInt(req.query.page, 10);
        if (!Number.isFinite(parsedPage) || parsedPage < 1 || parsedPage > 20) {
          next(createHttpError(400, 'Parameter "page" must be an integer between 1 and 20'));
          return;
        }
        page = parsedPage;
      }

      const result = await researchService.searchPapers(q, { limit, page });
      if (result.mode === 'unavailable') {
        res.status(503).json({
          ...result,
          error: {
            status: 503,
            message: result.message ?? 'Academic research providers are temporarily unavailable',
          },
        });
        return;
      }

      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to search academic research providers right now'));
    }
  });

  app.get('/api/research/paper/:id(*)', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawId = typeof req.params.id === 'string' ? req.params.id.trim().slice(0, 200) : '';
      if (!rawId) {
        next(createHttpError(400, 'A valid paper identifier or DOI is required'));
        return;
      }

      const result = await researchService.getPaperById(rawId);
      if (result.mode === 'not_found') {
        res.status(404).json({
          ...result,
          error: {
            status: 404,
            message: result.message ?? 'Scholarly paper not found',
          },
        });
        return;
      }
      if (result.mode === 'unavailable') {
        res.status(503).json({
          ...result,
          error: {
            status: 503,
            message: result.message ?? 'Academic providers are temporarily unavailable',
          },
        });
        return;
      }

      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to load paper details right now'));
    }
  });

  app.get('/api/videos/search', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
      if (!q) {
        next(createHttpError(400, 'Video search query parameter "q" is required'));
        return;
      }

      let limit = 12;
      if (typeof req.query.limit === 'string' && req.query.limit.trim() !== '') {
        const parsedLimit = Number.parseInt(req.query.limit, 10);
        if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 20) {
          next(createHttpError(400, 'Parameter "limit" must be an integer between 1 and 20'));
          return;
        }
        limit = parsedLimit;
      }

      const rawPageToken = req.query.pageToken;
      if (Array.isArray(rawPageToken)) {
        next(createHttpError(400, 'Invalid pagination token'));
        return;
      }
      const validatedToken = validatePageToken(rawPageToken);
      if (validatedToken === null) {
        next(createHttpError(400, 'Invalid pagination token format'));
        return;
      }

      const { statusCode, body } = await videoService.searchVideos(q, {
        limit,
        pageToken: validatedToken,
      });

      if (statusCode >= 400) {
        res.status(statusCode).json({
          ...body,
          error: {
            status: statusCode,
            message: body.message ?? 'Educational video search is temporarily unavailable',
          },
        });
        return;
      }

      res.json(body);
    } catch {
      next(createHttpError(502, 'Unable to search educational videos right now'));
    }
  });

  app.get('/api/videos/featured', async (req: Request, res: Response, next: NextFunction) => {
    try {
      let limit = 6;
      if (typeof req.query.limit === 'string' && req.query.limit.trim() !== '') {
        const parsedLimit = Number.parseInt(req.query.limit, 10);
        if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 12) {
          next(createHttpError(400, 'Parameter "limit" must be an integer between 1 and 12'));
          return;
        }
        limit = parsedLimit;
      }

      const result = await videoService.getFeaturedVideos(limit);
      res.json(result);
    } catch {
      next(createHttpError(502, 'Unable to load featured educational videos right now'));
    }
  });

  app.get('/api/videos/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawId = typeof req.params.id === 'string' ? req.params.id.trim().slice(0, 120) : '';
      const parsed = validateVideoId(rawId);
      if (!parsed) {
        next(createHttpError(400, 'A valid educational video ID is required'));
        return;
      }

      const { statusCode, body } = await videoService.getVideoDetails(parsed.id);
      if (statusCode >= 400) {
        res.status(statusCode).json({
          ...body,
          error: {
            status: statusCode,
            message: body.message ?? 'Video details could not be loaded',
          },
        });
        return;
      }

      res.json(body);
    } catch {
      next(createHttpError(502, 'Unable to load video details right now'));
    }
  });

  app.get('/api/books/search', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
      if (!q) {
        next(createHttpError(400, 'Book search query parameter "q" is required'));
        return;
      }

      let limit = 12;
      if (typeof req.query.limit === 'string' && req.query.limit.trim() !== '') {
        const parsedLimit = Number.parseInt(req.query.limit, 10);
        if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 20) {
          next(createHttpError(400, 'Parameter "limit" must be an integer between 1 and 20'));
          return;
        }
        limit = parsedLimit;
      }

      let page = 1;
      if (typeof req.query.page === 'string' && req.query.page.trim() !== '') {
        const parsedPage = Number.parseInt(req.query.page, 10);
        if (!Number.isFinite(parsedPage) || parsedPage < 1 || parsedPage > 20) {
          next(createHttpError(400, 'Parameter "page" must be an integer between 1 and 20'));
          return;
        }
        page = parsedPage;
      }

      const { statusCode, body } = await bookService.searchBooks(q, { limit, page });
      if (statusCode >= 400) {
        res.status(statusCode).json({
          ...body,
          error: {
            status: statusCode,
            message: body.message ?? 'Book discovery is temporarily unavailable',
          },
        });
        return;
      }

      res.json(body);
    } catch {
      next(createHttpError(502, 'Unable to search Google Books right now'));
    }
  });

  app.get('/api/books/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawId = typeof req.params.id === 'string' ? req.params.id.trim().slice(0, 120) : '';
      if (!validateBookVolumeId(rawId)) {
        next(createHttpError(400, 'A valid book volume ID is required'));
        return;
      }

      const { statusCode, body } = await bookService.getBookById(rawId);
      if (statusCode >= 400) {
        res.status(statusCode).json({
          ...body,
          error: {
            status: statusCode,
            message: body.message ?? 'Book details could not be loaded',
          },
        });
        return;
      }

      res.json(body);
    } catch {
      next(createHttpError(502, 'Unable to load book details right now'));
    }
  });

  app.get('/api/archive/search', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
      if (!q) {
        next(createHttpError(400, 'Archive search query parameter "q" is required'));
        return;
      }

      let limit = 9;
      if (typeof req.query.limit === 'string' && req.query.limit.trim() !== '') {
        const parsedLimit = Number.parseInt(req.query.limit, 10);
        if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 20) {
          next(createHttpError(400, 'Parameter "limit" must be an integer between 1 and 20'));
          return;
        }
        limit = parsedLimit;
      }

      let page = 1;
      if (typeof req.query.page === 'string' && req.query.page.trim() !== '') {
        const parsedPage = Number.parseInt(req.query.page, 10);
        if (!Number.isFinite(parsedPage) || parsedPage < 1 || parsedPage > 20) {
          next(createHttpError(400, 'Parameter "page" must be an integer between 1 and 20'));
          return;
        }
        page = parsedPage;
      }

      const rawMedia =
        typeof req.query.mediatype === 'string' ? req.query.mediatype.trim().toLowerCase() : 'all';
      if (
        rawMedia !== 'all' &&
        rawMedia !== 'texts' &&
        rawMedia !== 'audio' &&
        rawMedia !== 'movies' &&
        rawMedia !== 'education'
      ) {
        next(
          createHttpError(
            400,
            'Parameter "mediatype" must be one of all, texts, audio, movies, education'
          )
        );
        return;
      }

      const { statusCode, body } = await archiveService.searchItems(q, {
        limit,
        page,
        mediatype: rawMedia,
      });

      if (statusCode >= 400) {
        res.status(statusCode).json({
          ...body,
          error: {
            status: statusCode,
            message: body.message ?? 'Internet Archive search is temporarily unavailable',
          },
        });
        return;
      }

      res.json(body);
    } catch {
      next(createHttpError(502, 'Unable to search Internet Archive right now'));
    }
  });

  app.post('/api/ai/explain', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawLang = (req.body as { language?: unknown } | undefined)?.language;
      if (rawLang !== undefined && rawLang !== null && rawLang !== '' && !sanitizeAiExplainInput({ topic: 'check', language: rawLang })) {
        next(createHttpError(400, 'Unsupported AI response language requested'));
        return;
      }

      const sanitized = sanitizeAiExplainInput(req.body);
      if (!sanitized) {
        next(createHttpError(400, 'A non-empty "topic" string is required'));
        return;
      }

      const result = await aiProvider.explainTopic(sanitized);
      res.json(result);
    } catch (err) {
      if (err instanceof AIProviderError) {
        next(createHttpError(err.statusCode, err.message));
        return;
      }
      next(createHttpError(503, 'AI explanation is temporarily unavailable'));
    }
  });

  app.post('/api/ai/summarize', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawLang = (req.body as { language?: unknown } | undefined)?.language;
      if (rawLang !== undefined && rawLang !== null && rawLang !== '' && !sanitizeAiExplainInput({ topic: 'check', language: rawLang })) {
        next(createHttpError(400, 'Unsupported AI response language requested'));
        return;
      }

      const sanitized = sanitizeAiSummarizeInput(req.body);
      if (!sanitized) {
        next(createHttpError(400, 'A valid "resource" object with a non-empty "title" is required'));
        return;
      }

      const result = await aiProvider.summarizeResource(sanitized);
      res.json(result);
    } catch (err) {
      if (err instanceof AIProviderError) {
        next(createHttpError(err.statusCode, err.message));
        return;
      }
      next(createHttpError(503, 'AI summarization is temporarily unavailable'));
    }
  });

  app.post('/api/ai/voice', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawLang = (req.body as { language?: unknown } | undefined)?.language;
      if (
        rawLang !== undefined &&
        rawLang !== null &&
        rawLang !== '' &&
        !sanitizeAiVoiceInput({ utterance: 'check', language: rawLang })
      ) {
        next(createHttpError(400, 'Unsupported AI response language requested'));
        return;
      }

      const sanitized = sanitizeAiVoiceInput(req.body);
      if (!sanitized) {
        next(createHttpError(400, 'A non-empty "utterance" string is required'));
        return;
      }

      const result = await aiProvider.voiceConverse(sanitized);
      res.json(result);
    } catch (err) {
      if (err instanceof AIProviderError) {
        next(createHttpError(err.statusCode, err.message));
        return;
      }
      next(createHttpError(503, 'Voice assistant is temporarily unavailable'));
    }
  });

  app.get('/api/voice/session', (_req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const session = getLatestVoiceSession(database.db);
    const bookmarks = getVoiceBookmarks(database.db);
    res.json({ session, bookmarks });
  });

  app.post('/api/voice/session', (req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const body = req.body as Record<string, unknown>;
    const sessionId =
      typeof body.sessionId === 'string' && body.sessionId.trim()
        ? body.sessionId.trim().slice(0, 80)
        : 'voice-main';
    const topic =
      typeof body.topic === 'string' && body.topic.trim()
        ? body.topic.trim().slice(0, 200)
        : 'Curiosity Explorer';
    const language =
      typeof body.language === 'string' && body.language.trim()
        ? body.language.trim().slice(0, 40)
        : 'English';
    const style =
      typeof body.style === 'string' && body.style.trim() ? body.style.trim().slice(0, 30) : 'beginner';
    const mode =
      typeof body.mode === 'string' && body.mode.trim() ? body.mode.trim().slice(0, 30) : 'conversation';
    const lessonStep =
      typeof body.lessonStep === 'number' && Number.isFinite(body.lessonStep)
        ? Math.max(0, Math.floor(body.lessonStep))
        : 0;
    const summary =
      typeof body.summary === 'string' && body.summary.trim()
        ? body.summary.trim().slice(0, 400)
        : undefined;
    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (item): item is { id: string; role: 'user' | 'elio'; text: string; timestamp: string } =>
              Boolean(item) &&
              typeof item === 'object' &&
              ((item as { role?: unknown }).role === 'user' ||
                (item as { role?: unknown }).role === 'elio') &&
              typeof (item as { text?: unknown }).text === 'string'
          )
          .slice(-20)
      : [];

    const saved = upsertVoiceSession(database.db, database.dbPath, {
      sessionId,
      topic,
      language: language as NonNullable<ReturnType<typeof sanitizeAiVoiceInput>>['language'] & string as never,
      style: style as never,
      mode: mode as never,
      lessonStep,
      ...(summary ? { summary } : {}),
      history,
    });

    res.json({ session: saved });
  });

  app.post('/api/voice/bookmarks', (req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const body = req.body as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 180) : '';
    const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim().slice(0, 800) : '';
    const note =
      typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 240) : undefined;
    const language =
      typeof body.language === 'string' && body.language.trim()
        ? body.language.trim().slice(0, 40)
        : 'English';

    if (!topic || !excerpt) {
      next(createHttpError(400, 'Both "topic" and "excerpt" are required for voice bookmarks'));
      return;
    }

    const bookmarks = addVoiceBookmark(database.db, database.dbPath, {
      topic,
      excerpt,
      ...(note ? { note } : {}),
      language: language as never,
    });
    res.status(201).json({ bookmarks });
  });

  app.delete('/api/voice/bookmarks/:id', (req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      next(createHttpError(400, 'Bookmark id is required'));
      return;
    }
    const bookmarks = deleteVoiceBookmark(database.db, database.dbPath, id);
    res.json({ bookmarks });
  });

  app.get('/api/resources', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : 'All';
    const difficulty =
      typeof req.query.difficulty === 'string' ? req.query.difficulty.trim() : 'All';
    const topic = typeof req.query.topic === 'string' ? req.query.topic.trim().toLowerCase() : '';

    const filtered = DEMO_RESOURCES.filter((item) => {
      if (type !== 'All' && item.type.toLowerCase() !== type.toLowerCase()) {
        return false;
      }
      if (difficulty !== 'All' && item.difficulty?.toLowerCase() !== difficulty.toLowerCase()) {
        return false;
      }
      if (topic && !item.topic.toLowerCase().includes(topic)) {
        return false;
      }
      if (q) {
        const haystack =
          `${item.title} ${item.description} ${item.topic} ${item.source} ${item.author}`.toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });

    res.json({
      demoMode: true,
      count: filtered.length,
      items: filtered,
      suggestions: SEARCH_SUGGESTIONS,
      topics: TRENDING_TOPICS,
    });
  });

  app.get('/api/news', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const category =
      typeof req.query.category === 'string' ? req.query.category.trim() : 'All';

    const filtered = DEMO_NEWS.filter((story) => {
      if (category !== 'All' && story.category.toLowerCase() !== category.toLowerCase()) {
        return false;
      }
      if (q) {
        const haystack = `${story.headline} ${story.description} ${story.category}`.toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });

    res.json({
      demoMode: true,
      label: 'Sample Demo Stories',
      count: filtered.length,
      items: filtered,
    });
  });

  app.get('/api/topics', (_req: Request, res: Response) => {
    res.json({
      demoMode: true,
      items: TRENDING_TOPICS,
      suggestions: SEARCH_SUGGESTIONS,
    });
  });

  app.get('/api/library', (_req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const savedIds = getSavedResourceIds(database.db);
    const savedItemsMeta = getSavedItemsMeta(database.db);
    const collections = getCollections(database.db);
    const recentViews = getRecentViews(database.db);

    res.json({
      demoMode: true,
      savedIds,
      savedItemsMeta,
      collections,
      recentViews,
    });
  });

  app.post('/api/library/save', (req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }

    const body = req.body as {
      resourceId?: unknown;
      action?: unknown;
      itemSnapshot?: unknown;
    };
    const resourceId = typeof body.resourceId === 'string' ? body.resourceId.trim() : '';
    if (!resourceId || resourceId.length > 100) {
      next(createHttpError(400, 'A valid resourceId string is required'));
      return;
    }

    const existsInDemo =
      DEMO_RESOURCES.some((r) => r.id === resourceId) || DEMO_NEWS.some((n) => n.id === resourceId);
    const snapshot = sanitizeSnapshot(body.itemSnapshot);
    const alreadySaved = getSavedResourceIds(database.db).includes(resourceId);

    if (!existsInDemo && !snapshot && !alreadySaved) {
      next(createHttpError(404, 'Resource not found in demo dataset or snapshot'));
      return;
    }

    const action =
      body.action === 'save' || body.action === 'unsave' ? body.action : undefined;
    const result = toggleSavedResource(
      database.db,
      database.dbPath,
      resourceId,
      action,
      snapshot
    );
    res.json(result);
  });

  app.delete('/api/library/save/:resourceId', (req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const resourceId = typeof req.params.resourceId === 'string' ? req.params.resourceId.trim() : '';
    if (!resourceId) {
      next(createHttpError(400, 'resourceId parameter is required'));
      return;
    }
    const result = toggleSavedResource(database.db, database.dbPath, resourceId, 'unsave');
    res.json(result);
  });

  app.post('/api/library/collections', (req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const body = req.body as { name?: unknown; description?: unknown };
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';

    if (name.length < 2 || name.length > 60) {
      next(createHttpError(400, 'Collection name must be between 2 and 60 characters'));
      return;
    }
    if (description.length > 180) {
      next(createHttpError(400, 'Collection description must be 180 characters or fewer'));
      return;
    }

    const created = createCollection(
      database.db,
      database.dbPath,
      name,
      description || 'Personal curiosity collection'
    );
    res.status(201).json(created);
  });

  app.post(
    '/api/library/collections/:collectionId/items',
    (req: Request, res: Response, next: NextFunction) => {
      if (!database.db) {
        next(createHttpError(503, 'Database is unavailable'));
        return;
      }
      const collectionId =
        typeof req.params.collectionId === 'string' ? req.params.collectionId.trim() : '';
      const body = req.body as { resourceId?: unknown };
      const resourceId = typeof body.resourceId === 'string' ? body.resourceId.trim() : '';

      if (!collectionId || !resourceId) {
        next(createHttpError(400, 'collectionId and resourceId are required'));
        return;
      }

      const updated = assignResourceToCollection(
        database.db,
        database.dbPath,
        collectionId,
        resourceId
      );
      if (!updated) {
        next(createHttpError(404, 'Collection not found'));
        return;
      }
      res.json(updated);
    }
  );

  app.post('/api/library/recent', (req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const body = req.body as {
      itemId?: unknown;
      itemType?: unknown;
      title?: unknown;
      source?: unknown;
    };

    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
    const itemType =
      body.itemType === 'news' ? 'news' : body.itemType === 'resource' ? 'resource' : null;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const source = typeof body.source === 'string' ? body.source.trim() : '';

    if (!itemId || !itemType || !title || !source) {
      next(createHttpError(400, 'itemId, itemType, title, and source are required'));
      return;
    }

    const recentViews = recordRecentView(database.db, database.dbPath, {
      itemId: itemId.slice(0, 100),
      itemType,
      title: title.slice(0, 200),
      source: source.slice(0, 120),
    });

    res.json({ recentViews });
  });

  app.get('/api/listen', (_req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const history = getListeningHistory(database.db);
    res.json({
      demoMode: true,
      briefings: DEMO_AUDIO_BRIEFINGS,
      history,
    });
  });

  app.post('/api/listen/history', (req: Request, res: Response, next: NextFunction) => {
    if (!database.db) {
      next(createHttpError(503, 'Database is unavailable'));
      return;
    }
    const body = req.body as {
      audioId?: unknown;
      title?: unknown;
      kind?: unknown;
      playedSeconds?: unknown;
    };

    const audioId = typeof body.audioId === 'string' ? body.audioId.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const kind = typeof body.kind === 'string' ? body.kind.trim() : '';
    const playedSeconds = typeof body.playedSeconds === 'number' ? body.playedSeconds : 0;

    if (!audioId || !title || !kind || !Number.isFinite(playedSeconds) || playedSeconds < 0) {
      next(createHttpError(400, 'Valid audioId, title, kind, and playedSeconds are required'));
      return;
    }

    const history = recordListeningProgress(database.db, database.dbPath, {
      audioId: audioId.slice(0, 100),
      title: title.slice(0, 200),
      kind: kind.slice(0, 60),
      playedSeconds,
    });

    res.json({ history });
  });

  app.use('/api', (_req: Request, _res: Response, next: NextFunction) => {
    next(createHttpError(404, 'API endpoint not found'));
  });

  app.use((err: ApiError, _req: Request, res: Response, _next: NextFunction) => {
    const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
    const message = statusCode === 500 ? 'Internal server error' : err.message;
    if (statusCode >= 500) {
      console.error('[ELIO API Error]', err.message);
    }
    res.status(statusCode).json({
      error: {
        status: statusCode,
        message,
      },
    });
  });

  return app;
}
