import type { BookAvailability, BookResource } from '../../types/elio.ts';
import { decodeHtmlEntities, sanitizeHttpUrl } from '../rss/parser.ts';

const VOLUME_ID_REGEX = /^[A-Za-z0-9_-]{4,48}$/;

export function validateBookVolumeId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;
  if (cleaned.startsWith('book-')) {
    cleaned = cleaned.slice('book-'.length);
  }
  if (!VOLUME_ID_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function sanitizeBookUrl(raw: unknown, forceHttps = false): string | undefined {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return undefined;
  if (forceHttps && safe.startsWith('http://')) {
    try {
      const parsed = new URL(safe);
      if (
        parsed.hostname.endsWith('google.com') ||
        parsed.hostname.endsWith('googleusercontent.com') ||
        parsed.hostname.endsWith('ggpht.com')
      ) {
        parsed.protocol = 'https:';
        return parsed.toString();
      }
    } catch {
      return safe;
    }
  }
  return safe;
}

function cleanBookText(raw: unknown, maxLength: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const stripped = raw.replace(/<[^>]+>/g, ' ');
  const decoded = decodeHtmlEntities(stripped).replace(/\s+/g, ' ').trim();
  if (!decoded) return undefined;
  return decoded.slice(0, maxLength);
}

export function computeBookAvailability(accessInfo: Record<string, unknown> | undefined): {
  availability: BookAvailability;
  availabilityLabel: string;
  isEbook: boolean;
  publicDomain: boolean;
  webReaderLink?: string;
} {
  const viewability =
    typeof accessInfo?.viewability === 'string' ? accessInfo.viewability.toUpperCase() : 'NO_PAGES';
  const accessViewStatus =
    typeof accessInfo?.accessViewStatus === 'string'
      ? accessInfo.accessViewStatus.toUpperCase()
      : '';
  const publicDomain = Boolean(accessInfo?.publicDomain);
  const epubObj =
    accessInfo?.epub && typeof accessInfo.epub === 'object'
      ? (accessInfo.epub as Record<string, unknown>)
      : undefined;
  const pdfObj =
    accessInfo?.pdf && typeof accessInfo.pdf === 'object'
      ? (accessInfo.pdf as Record<string, unknown>)
      : undefined;
  const isEbook = Boolean(epubObj?.isAvailable || pdfObj?.isAvailable || accessInfo?.isEbook);
  const webReaderLink = sanitizeBookUrl(accessInfo?.webReaderLink, true);

  if (viewability === 'ALL_PAGES' || accessViewStatus === 'FULL_PUBLIC_DOMAIN' || publicDomain) {
    return {
      availability: 'free_ebook',
      availabilityLabel: publicDomain ? 'Public domain · Full view' : 'Full view available',
      isEbook,
      publicDomain,
      webReaderLink,
    };
  }

  if (viewability === 'PARTIAL' || accessViewStatus === 'SAMPLE') {
    return {
      availability: 'partial_preview',
      availabilityLabel: 'Partial preview on Google Books',
      isEbook,
      publicDomain: false,
      webReaderLink,
    };
  }

  if (viewability === 'SNIPPET') {
    return {
      availability: 'snippet',
      availabilityLabel: 'Snippet view only',
      isEbook,
      publicDomain: false,
      webReaderLink,
    };
  }

  return {
    availability: 'metadata_only',
    availabilityLabel: 'Metadata only (no preview)',
    isEbook,
    publicDomain: false,
    webReaderLink,
  };
}

export function normalizeGoogleBookVolume(raw: unknown): BookResource | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const volumeId = validateBookVolumeId(item.id);
  if (!volumeId) return null;

  const volumeInfo =
    item.volumeInfo && typeof item.volumeInfo === 'object'
      ? (item.volumeInfo as Record<string, unknown>)
      : undefined;
  if (!volumeInfo) return null;

  const title = cleanBookText(volumeInfo.title, 240);
  if (!title) return null;

  const subtitle = cleanBookText(volumeInfo.subtitle, 220);
  const authors = Array.isArray(volumeInfo.authors)
    ? volumeInfo.authors
        .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
        .map((a) => decodeHtmlEntities(a.trim()).slice(0, 120))
        .slice(0, 12)
    : [];

  const publisher = cleanBookText(volumeInfo.publisher, 180);
  const publishedDate =
    typeof volumeInfo.publishedDate === 'string' && volumeInfo.publishedDate.trim()
      ? volumeInfo.publishedDate.trim().slice(0, 32)
      : undefined;
  const description = cleanBookText(volumeInfo.description, 2600);

  const imageLinks =
    volumeInfo.imageLinks && typeof volumeInfo.imageLinks === 'object'
      ? (volumeInfo.imageLinks as Record<string, unknown>)
      : undefined;
  const thumbnail =
    sanitizeBookUrl(imageLinks?.thumbnail, true) ??
    sanitizeBookUrl(imageLinks?.smallThumbnail, true) ??
    sanitizeBookUrl(imageLinks?.medium, true) ??
    sanitizeBookUrl(imageLinks?.small, true);

  let isbn10: string | undefined;
  let isbn13: string | undefined;
  if (Array.isArray(volumeInfo.industryIdentifiers)) {
    for (const ident of volumeInfo.industryIdentifiers) {
      if (!ident || typeof ident !== 'object') continue;
      const rec = ident as Record<string, unknown>;
      const type = typeof rec.type === 'string' ? rec.type.toUpperCase() : '';
      const value = typeof rec.identifier === 'string' ? rec.identifier.trim().slice(0, 32) : '';
      if (!value) continue;
      if (type === 'ISBN_13' && !isbn13) isbn13 = value;
      if (type === 'ISBN_10' && !isbn10) isbn10 = value;
    }
  }

  const pageCount =
    typeof volumeInfo.pageCount === 'number' &&
    Number.isInteger(volumeInfo.pageCount) &&
    volumeInfo.pageCount > 0
      ? volumeInfo.pageCount
      : undefined;

  const categories = Array.isArray(volumeInfo.categories)
    ? volumeInfo.categories
        .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        .map((c) => decodeHtmlEntities(c.trim()).slice(0, 100))
        .slice(0, 6)
    : [];

  const language =
    typeof volumeInfo.language === 'string' && volumeInfo.language.trim()
      ? volumeInfo.language.trim().slice(0, 16)
      : undefined;

  const previewLink = sanitizeBookUrl(volumeInfo.previewLink, true);
  const infoLink = sanitizeBookUrl(volumeInfo.infoLink, true);

  const accessInfo =
    item.accessInfo && typeof item.accessInfo === 'object'
      ? (item.accessInfo as Record<string, unknown>)
      : undefined;
  const saleInfo =
    item.saleInfo && typeof item.saleInfo === 'object'
      ? (item.saleInfo as Record<string, unknown>)
      : undefined;

  const availabilityInfo = computeBookAvailability({
    ...accessInfo,
    isEbook: Boolean(saleInfo?.isEbook),
  });

  return {
    id: `book-${volumeId}`,
    volumeId,
    title,
    ...(subtitle ? { subtitle } : {}),
    authors,
    ...(publisher ? { publisher } : {}),
    ...(publishedDate ? { publishedDate } : {}),
    ...(description ? { description } : {}),
    ...(thumbnail ? { thumbnail } : {}),
    ...(isbn10 ? { isbn10 } : {}),
    ...(isbn13 ? { isbn13 } : {}),
    ...(pageCount ? { pageCount } : {}),
    categories,
    ...(language ? { language } : {}),
    ...(previewLink ? { previewLink } : {}),
    ...(infoLink ? { infoLink } : {}),
    ...(availabilityInfo.webReaderLink ? { webReaderLink: availabilityInfo.webReaderLink } : {}),
    availability: availabilityInfo.availability,
    availabilityLabel: availabilityInfo.availabilityLabel,
    isEbook: availabilityInfo.isEbook,
    publicDomain: availabilityInfo.publicDomain,
    source: 'Google Books',
    isLive: true,
  };
}
