import type {
  ArchiveAccessStatus,
  ArchiveMediaType,
  ArchiveResource,
} from '../../types/elio.ts';
import { decodeHtmlEntities, sanitizeHttpUrl } from '../rss/parser.ts';

const IDENTIFIER_REGEX = /^[A-Za-z0-9._-]{2,120}$/;

function toStringArray(value: unknown, maxItems = 8, maxLen = 120): string[] {
  if (typeof value === 'string') {
    const clean = decodeHtmlEntities(value.trim());
    return clean ? [clean.slice(0, maxLen)] : [];
  }
  if (Array.isArray(value)) {
    const result: string[] = [];
    for (const entry of value) {
      if (typeof entry === 'string' && entry.trim()) {
        result.push(decodeHtmlEntities(entry.trim()).slice(0, maxLen));
        if (result.length >= maxItems) break;
      }
    }
    return result;
  }
  return [];
}

function normalizeArchiveTitle(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const clean = decodeHtmlEntities(value.replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
    return clean ? clean.slice(0, 240) : undefined;
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    const clean = decodeHtmlEntities(value[0].replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
    return clean ? clean.slice(0, 240) : undefined;
  }
  return undefined;
}

function normalizeArchiveDescription(value: unknown): string | undefined {
  const raw =
    typeof value === 'string'
      ? value
      : Array.isArray(value)
        ? value.filter((v): v is string => typeof v === 'string').join(' ')
        : '';
  if (!raw.trim()) return undefined;
  const clean = decodeHtmlEntities(raw.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
  return clean ? clean.slice(0, 2200) : undefined;
}

function normalizeMediaType(raw: unknown): {
  mediaType: ArchiveMediaType;
  mediaTypeLabel: string;
} {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'texts') {
    return { mediaType: 'texts', mediaTypeLabel: 'Book / Text' };
  }
  if (val === 'audio' || val === 'etree') {
    return { mediaType: 'audio', mediaTypeLabel: 'Audio Recording' };
  }
  if (val === 'movies') {
    return { mediaType: 'movies', mediaTypeLabel: 'Educational Film / Video' };
  }
  if (val === 'education') {
    return { mediaType: 'education', mediaTypeLabel: 'Educational Material' };
  }
  return { mediaType: 'other', mediaTypeLabel: 'Archive Item' };
}

export function normalizeArchiveDoc(raw: unknown): ArchiveResource | null {
  if (!raw || typeof raw !== 'object') return null;
  const doc = raw as Record<string, unknown>;

  const identifier = typeof doc.identifier === 'string' ? doc.identifier.trim() : '';
  if (!identifier || !IDENTIFIER_REGEX.test(identifier)) {
    return null;
  }

  const title = normalizeArchiveTitle(doc.title);
  if (!title) return null;

  const creators = toStringArray(doc.creator, 6, 120);
  const description = normalizeArchiveDescription(doc.description);

  const rawYear = doc.year;
  const year =
    typeof rawYear === 'number' && Number.isInteger(rawYear)
      ? String(rawYear)
      : typeof rawYear === 'string' && rawYear.trim()
        ? rawYear.trim().slice(0, 24)
        : undefined;

  const { mediaType, mediaTypeLabel } = normalizeMediaType(doc.mediatype);
  const collectionLabels = toStringArray(doc.collection, 4, 80);
  const formats = Array.from(new Set(toStringArray(doc.format, 8, 48)));

  const licenseUrl = sanitizeHttpUrl(doc.licenseurl);
  const restrictedRaw = doc['access-restricted-item'];
  const isRestricted =
    restrictedRaw === true ||
    (typeof restrictedRaw === 'string' && restrictedRaw.trim().toLowerCase() === 'true');

  let accessStatus: ArchiveAccessStatus = 'check_item_page';
  let rightsNotice =
    'Check the original Internet Archive item page for exact rights, licensing, and download availability.';

  if (isRestricted) {
    accessStatus = 'restricted_or_borrow';
    rightsNotice =
      'Borrow / restricted-access item on Internet Archive. May require lending or library login; not necessarily public domain.';
  } else if (licenseUrl) {
    accessStatus = 'open_access';
    rightsNotice =
      'Open license linked on Internet Archive. Review the item’s license terms before redistribution.';
  }

  const encodedId = encodeURIComponent(identifier);
  return {
    id: `ia-${identifier}`,
    identifier,
    title,
    creators,
    ...(description ? { description } : {}),
    ...(year ? { year } : {}),
    mediaType,
    mediaTypeLabel,
    collectionLabels,
    formats,
    ...(licenseUrl ? { licenseUrl } : {}),
    rightsNotice,
    accessStatus,
    itemUrl: `https://archive.org/details/${encodedId}`,
    thumbnailUrl: `https://archive.org/services/img/${encodedId}`,
    source: 'Internet Archive',
    isLive: true,
  };
}
