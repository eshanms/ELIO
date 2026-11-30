import { DEMO_RESOURCES } from '../../data/demoData.ts';
import type {
  EducationalVideo,
  LearningResource,
  VideoResourceType,
} from '../../types/elio.ts';
import { decodeHtmlEntities } from '../rss/parser.ts';

const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const PREFIXED_YT_ID_REGEX = /^yt-([a-zA-Z0-9_-]{11})$/;
const PAGE_TOKEN_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const CURATED_ID_REGEX = /^(?:curated-vid-[a-z0-9-]+|res-[a-z0-9-]+)$/;

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local')
  ) {
    return true;
  }
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
    return true;
  }
  const match172 = host.match(/^172\.(\d+)\./);
  if (match172) {
    const second = Number.parseInt(match172[1], 10);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function sanitizeVideoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    if (isPrivateOrLocalHostname(parsed.hostname)) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function validateVideoId(
  raw: unknown
):
  | { kind: 'youtube'; videoId: string; id: string }
  | { kind: 'curated'; videoId: string; id: string }
  | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 100) return null;

  const prefixedMatch = trimmed.match(PREFIXED_YT_ID_REGEX);
  if (prefixedMatch) {
    return {
      kind: 'youtube',
      videoId: prefixedMatch[1],
      id: `yt-${prefixedMatch[1]}`,
    };
  }

  if (YOUTUBE_VIDEO_ID_REGEX.test(trimmed)) {
    return {
      kind: 'youtube',
      videoId: trimmed,
      id: `yt-${trimmed}`,
    };
  }

  if (CURATED_ID_REGEX.test(trimmed)) {
    return {
      kind: 'curated',
      videoId: trimmed,
      id: trimmed,
    };
  }

  return null;
}

export function validatePageToken(raw: unknown): string | null | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!PAGE_TOKEN_REGEX.test(trimmed)) return null;
  return trimmed;
}

export function buildYouTubeSearchUrl(query: string): string {
  const clean = query.trim();
  if (!clean) {
    return 'https://www.youtube.com/';
  }
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(clean)}`;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;
}

export function parseIsoDuration(
  raw: unknown
): { duration?: string; durationSeconds?: number } {
  if (typeof raw !== 'string') return {};
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return {};

  const match = trimmed.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return {};

  const days = match[1] ? Number.parseInt(match[1], 10) : 0;
  const hours = (match[2] ? Number.parseInt(match[2], 10) : 0) + days * 24;
  const minutes = match[3] ? Number.parseInt(match[3], 10) : 0;
  const seconds = match[4] ? Number.parseInt(match[4], 10) : 0;

  if (hours === 0 && minutes === 0 && seconds === 0) {
    return {};
  }

  const totalSeconds = hours * 3600 + minutes * 60 + seconds;
  const duration =
    hours > 0
      ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${minutes}:${String(seconds).padStart(2, '0')}`;

  return { duration, durationSeconds: totalSeconds };
}

export function classifyVideoResourceType(
  title: string,
  description: string
): VideoResourceType {
  const haystack = `${title} ${description}`.toLowerCase();
  if (/\bcourse\b|\bsyllabus\b|\bfull course\b|\bbootcamp\b/.test(haystack)) {
    return 'Course';
  }
  if (/\blecture\b|\bseminar\b|\bcolloquium\b|\bmit\b|\bstanford\b|\bharvard\b/.test(haystack)) {
    return 'Lecture';
  }
  if (/\bdocumentary\b|\bdocuseries\b/.test(haystack)) {
    return 'Documentary';
  }
  if (/\btutorial\b|\bstep by step\b|\bbeginner\b|\bhow to\b|\bcrash course\b/.test(haystack)) {
    return 'Tutorial';
  }
  if (/\bexplained\b|\bexplainer\b|\bintroduction\b|\bintro to\b|\bvisually\b/.test(haystack)) {
    return 'Explainer';
  }
  return 'Video';
}

function selectBestThumbnail(thumbnails: unknown): string | undefined {
  if (!thumbnails || typeof thumbnails !== 'object') return undefined;
  const rec = thumbnails as Record<string, unknown>;
  for (const key of ['high', 'medium', 'standard', 'default', 'maxres']) {
    const entry = rec[key];
    if (entry && typeof entry === 'object') {
      const safe = sanitizeVideoUrl((entry as { url?: unknown }).url);
      if (safe) return safe;
    }
  }
  return undefined;
}

export interface RawYouTubeSearchItem {
  id?: { videoId?: unknown };
  snippet?: {
    title?: unknown;
    description?: unknown;
    channelTitle?: unknown;
    channelId?: unknown;
    publishedAt?: unknown;
    thumbnails?: unknown;
  };
}

export interface RawYouTubeVideoItem {
  id?: unknown;
  snippet?: {
    title?: unknown;
    description?: unknown;
    channelTitle?: unknown;
    channelId?: unknown;
    publishedAt?: unknown;
    thumbnails?: unknown;
  };
  contentDetails?: {
    duration?: unknown;
  };
  status?: {
    embeddable?: unknown;
    privacyStatus?: unknown;
  };
}

export function normalizeYouTubeItem(
  rawVideo: RawYouTubeVideoItem,
  options: { topic?: string; relevance?: string } = {}
): EducationalVideo | null {
  const rawId = typeof rawVideo.id === 'string' ? rawVideo.id.trim() : '';
  if (!YOUTUBE_VIDEO_ID_REGEX.test(rawId)) {
    return null;
  }

  const privacyStatus =
    typeof rawVideo.status?.privacyStatus === 'string'
      ? rawVideo.status.privacyStatus.toLowerCase()
      : 'public';
  if (privacyStatus === 'private') {
    return null;
  }

  const snippet = rawVideo.snippet;
  if (!snippet || typeof snippet !== 'object') return null;

  const rawTitle = typeof snippet.title === 'string' ? snippet.title : '';
  const title = decodeHtmlEntities(rawTitle).replace(/\s+/g, ' ').trim();
  if (!title || title === 'Deleted video' || title === 'Private video') {
    return null;
  }

  const rawDesc = typeof snippet.description === 'string' ? snippet.description : '';
  const description = decodeHtmlEntities(rawDesc).replace(/\s+/g, ' ').trim();
  const channelTitle =
    typeof snippet.channelTitle === 'string' && snippet.channelTitle.trim()
      ? decodeHtmlEntities(snippet.channelTitle.trim())
      : 'YouTube Channel';
  const channelId =
    typeof snippet.channelId === 'string' && snippet.channelId.trim()
      ? snippet.channelId.trim()
      : undefined;
  const publishedAt =
    typeof snippet.publishedAt === 'string' && snippet.publishedAt.trim()
      ? snippet.publishedAt.trim()
      : undefined;
  const thumbnail = selectBestThumbnail(snippet.thumbnails);
  const { duration, durationSeconds } = parseIsoDuration(rawVideo.contentDetails?.duration);

  const embeddable = rawVideo.status?.embeddable !== false;
  const videoUrl = buildYouTubeWatchUrl(rawId);
  const embedUrl = embeddable ? buildYouTubeEmbedUrl(rawId) : undefined;
  const resourceType = classifyVideoResourceType(title, description);

  return {
    id: `yt-${rawId}`,
    videoId: rawId,
    title,
    description,
    ...(thumbnail ? { thumbnail } : {}),
    channelTitle,
    ...(channelId ? { channelId } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    ...(duration ? { duration } : {}),
    ...(typeof durationSeconds === 'number' ? { durationSeconds } : {}),
    videoUrl,
    ...(embedUrl ? { embedUrl } : {}),
    embeddable,
    source: 'youtube',
    sourceLabel: 'YouTube',
    resourceType,
    ...(options.topic ? { topic: options.topic } : {}),
    ...(options.relevance ? { relevance: options.relevance } : {}),
    isLive: true,
    isDemo: false,
  };
}

export function normalizeYouTubeSearchOnlyItem(
  rawSearch: RawYouTubeSearchItem,
  options: { topic?: string; relevance?: string } = {}
): EducationalVideo | null {
  const rawId = typeof rawSearch.id?.videoId === 'string' ? rawSearch.id.videoId.trim() : '';
  if (!YOUTUBE_VIDEO_ID_REGEX.test(rawId) || !rawSearch.snippet) {
    return null;
  }
  return normalizeYouTubeItem(
    {
      id: rawId,
      snippet: rawSearch.snippet,
      status: { embeddable: true, privacyStatus: 'public' },
    },
    options
  );
}

export function deduplicateVideos(items: EducationalVideo[]): EducationalVideo[] {
  const seenIds = new Set<string>();
  const result: EducationalVideo[] = [];
  for (const item of items) {
    const key = item.videoId.toLowerCase();
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    result.push(item);
  }
  return result;
}

function resourceToCuratedVideo(resource: LearningResource): EducationalVideo {
  const resourceType: VideoResourceType =
    resource.type === 'Course'
      ? 'Course'
      : resource.type === 'Research'
        ? 'Lecture'
        : 'Video';

  return {
    id: `curated-vid-${resource.id}`,
    videoId: `curated-vid-${resource.id}`,
    title: resource.title,
    description: `${resource.description} ${resource.summary}`.trim(),
    channelTitle: resource.author ? `${resource.author} · ${resource.source}` : resource.source,
    videoUrl: buildYouTubeSearchUrl(resource.title),
    embeddable: false,
    source: 'curated',
    sourceLabel: 'ELIO Curated Collection',
    resourceType,
    topic: resource.topic,
    relevance: 'Curated learning resource known to ELIO (offline demo archive)',
    isLive: false,
    isDemo: true,
  };
}

export function getCuratedLearningVideos(query = ''): EducationalVideo[] {
  const preferred = DEMO_RESOURCES.filter(
    (r) => r.type === 'Video' || r.type === 'Course' || r.type === 'Podcast' || r.type === 'Research'
  ).map(resourceToCuratedVideo);

  const clean = query.trim().toLowerCase();
  if (!clean) {
    return preferred;
  }

  const terms = clean.split(/\s+/).filter((t) => t.length > 1);
  const scored = preferred
    .map((item) => {
      const haystack = `${item.title} ${item.description} ${item.topic ?? ''} ${item.channelTitle}`.toLowerCase();
      let score = 0;
      if (haystack.includes(clean)) score += 3;
      for (const term of terms) {
        if (haystack.includes(term)) score += 1;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);

  return scored.length > 0 ? scored : preferred.slice(0, 4);
}
