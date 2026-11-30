import crypto from 'crypto';
import type {
  AcademicResearchPaper,
  MetadataAvailability,
  ResearchProvider,
} from '../../types/elio.ts';
import { decodeHtmlEntities } from '../rss/parser.ts';

const DOI_REGEX = /^10\.\d{4,9}\/[^\s<>"]+$/;
const OPENALEX_ID_REGEX = /^W\d+$/i;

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

export function sanitizeAcademicUrl(raw: unknown): string | undefined {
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

export function normalizeDoi(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  let cleaned = raw.trim();
  if (!cleaned) return undefined;

  cleaned = cleaned
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .replace(/[.,;)\]]+$/, '')
    .trim()
    .toLowerCase();

  if (!DOI_REGEX.test(cleaned)) {
    return undefined;
  }
  return cleaned;
}

export function extractOpenAlexShortId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().replace(/^https?:\/\/openalex\.org\//i, '').toUpperCase();
  if (OPENALEX_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return undefined;
}

const SEMANTIC_SCHOLAR_ID_REGEX = /^[a-f0-9]{16,64}$/i;

export function extractSemanticScholarId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().replace(/^paper-s2-/i, '');
  if (SEMANTIC_SCHOLAR_ID_REGEX.test(cleaned)) {
    return cleaned.toLowerCase();
  }
  return undefined;
}

export function createStablePaperId(
  provider: ResearchProvider,
  doi?: string,
  externalId?: string,
  title?: string
): string {
  if (doi) {
    const hash = crypto.createHash('sha256').update(`doi:${doi}`).digest('hex').slice(0, 16);
    return `paper-doi-${hash}`;
  }
  if (provider === 'openalex' && externalId) {
    const shortId = extractOpenAlexShortId(externalId);
    if (shortId) return `paper-oa-${shortId.toLowerCase()}`;
  }
  if (provider === 'semanticscholar' && externalId) {
    const s2Id = extractSemanticScholarId(externalId);
    if (s2Id) return `paper-s2-${s2Id}`;
  }
  const prefix = provider === 'openalex' ? 'oa' : provider === 'semanticscholar' ? 's2' : 'cr';
  const key = `${provider}:${externalId ?? title ?? 'unknown'}`.toLowerCase();
  const hash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
  return `paper-${prefix}-${hash}`;
}

export function stripJatsXml(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const withoutDangerous = trimmed
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<jats:title>\s*abstract\s*<\/jats:title>/gi, ' ');

  const withoutTags = withoutDangerous.replace(/<[^>]+>/g, ' ');
  let decoded = decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
  decoded = decoded.replace(/^abstract[:.\s-]+/i, '').trim();

  return decoded || undefined;
}

export function reconstructOpenAlexAbstract(invertedIndex: unknown): string | undefined {
  if (!invertedIndex || typeof invertedIndex !== 'object' || Array.isArray(invertedIndex)) {
    return undefined;
  }

  const entries = Object.entries(invertedIndex as Record<string, unknown>);
  if (entries.length === 0) return undefined;

  const MAX_INDEX = 12_000;
  let maxPos = -1;
  const positionedWords: Array<[number, string]> = [];

  for (const [word, positions] of entries) {
    if (typeof word !== 'string' || !Array.isArray(positions)) continue;
    const cleanWord = word.trim();
    if (!cleanWord) continue;
    for (const pos of positions) {
      if (typeof pos === 'number' && Number.isInteger(pos) && pos >= 0 && pos < MAX_INDEX) {
        positionedWords.push([pos, cleanWord]);
        if (pos > maxPos) maxPos = pos;
      }
    }
  }

  if (maxPos < 0 || positionedWords.length === 0) {
    return undefined;
  }

  const tokens = new Array<string>(maxPos + 1).fill('');
  for (const [pos, word] of positionedWords) {
    tokens[pos] = word;
  }

  const text = tokens.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return text || undefined;
}

export function computeMetadataAvailability(paper: {
  openAccess: boolean;
  openAccessUrl?: string;
  abstract?: string;
}): MetadataAvailability {
  if (paper.openAccess && paper.openAccessUrl) {
    return 'full_text';
  }
  if (paper.abstract) {
    return 'abstract';
  }
  return 'metadata_only';
}

export function formatProviderLabel(providers: ResearchProvider[]): string {
  const labels = providers.map((p) => {
    if (p === 'openalex') return 'OpenAlex';
    if (p === 'semanticscholar') return 'Semantic Scholar';
    return 'Crossref';
  });
  return Array.from(new Set(labels)).join(' · ');
}

function formatDateParts(dateObj: unknown): { year?: number; publishedDate?: string } {
  if (!dateObj || typeof dateObj !== 'object') return {};
  const parts = (dateObj as { 'date-parts'?: unknown })['date-parts'];
  if (!Array.isArray(parts) || !Array.isArray(parts[0]) || parts[0].length === 0) {
    return {};
  }
  const [y, m, d] = parts[0] as unknown[];
  const year = typeof y === 'number' && Number.isInteger(y) && y >= 1500 && y <= 2100 ? y : undefined;
  if (!year) return {};

  if (typeof m === 'number' && m >= 1 && m <= 12) {
    if (typeof d === 'number' && d >= 1 && d <= 31) {
      return {
        year,
        publishedDate: `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      };
    }
    return {
      year,
      publishedDate: `${year}-${String(m).padStart(2, '0')}`,
    };
  }
  return { year, publishedDate: String(year) };
}

function isVerifiedOpenLicense(licenseList: unknown): boolean {
  if (!Array.isArray(licenseList)) return false;
  for (const entry of licenseList) {
    if (!entry || typeof entry !== 'object') continue;
    const rawUrl = (entry as { URL?: unknown }).URL;
    if (typeof rawUrl === 'string' && /creativecommons\.org\/licenses\//i.test(rawUrl)) {
      return true;
    }
  }
  return false;
}

export function normalizeCrossrefWork(raw: unknown): AcademicResearchPaper | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  const titles = Array.isArray(item.title) ? item.title : [];
  const rawTitle =
    typeof titles[0] === 'string'
      ? decodeHtmlEntities(titles[0].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
      : '';
  if (!rawTitle) return null;

  const doi = normalizeDoi(item.DOI);
  const url =
    sanitizeAcademicUrl(item.URL) ??
    (doi ? `https://doi.org/${doi}` : undefined);

  const rawAuthors = Array.isArray(item.author) ? item.author : [];
  const authors: string[] = [];
  for (const authorObj of rawAuthors) {
    if (!authorObj || typeof authorObj !== 'object') continue;
    const rec = authorObj as Record<string, unknown>;
    const given = typeof rec.given === 'string' ? rec.given.trim() : '';
    const family = typeof rec.family === 'string' ? rec.family.trim() : '';
    const name = typeof rec.name === 'string' ? rec.name.trim() : '';
    const full = given && family ? `${given} ${family}` : family || given || name;
    if (full) authors.push(full);
  }

  const dateInfo =
    formatDateParts(item['published-print']) ||
    {};
  const fallbackOnline = formatDateParts(item['published-online']);
  const fallbackPublished = formatDateParts(item['published']);
  const fallbackIssued = formatDateParts(item['issued']);

  const publicationYear =
    dateInfo.year ??
    fallbackOnline.year ??
    fallbackPublished.year ??
    fallbackIssued.year;
  const publishedDate =
    dateInfo.publishedDate ??
    fallbackOnline.publishedDate ??
    fallbackPublished.publishedDate ??
    fallbackIssued.publishedDate;

  const containerTitles = Array.isArray(item['container-title']) ? item['container-title'] : [];
  const journal =
    typeof containerTitles[0] === 'string' && containerTitles[0].trim()
      ? decodeHtmlEntities(containerTitles[0].trim())
      : undefined;

  const publisher =
    typeof item.publisher === 'string' && item.publisher.trim()
      ? decodeHtmlEntities(item.publisher.trim())
      : undefined;

  const abstract = stripJatsXml(item.abstract);

  const rawCitationCount = item['is-referenced-by-count'];
  const citationCount =
    typeof rawCitationCount === 'number' && Number.isFinite(rawCitationCount) && rawCitationCount >= 0
      ? Math.floor(rawCitationCount)
      : undefined;

  const workType =
    typeof item.type === 'string' && item.type.trim()
      ? item.type.trim().replace(/-/g, ' ')
      : undefined;

  const subjects = Array.isArray(item.subject)
    ? item.subject
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 6)
    : [];

  // Crossref only gives verified OA link if an open Creative Commons license is present alongside a valid link
  let openAccess = false;
  let openAccessUrl: string | undefined;
  if (isVerifiedOpenLicense(item.license) && Array.isArray(item.link)) {
    for (const linkEntry of item.link) {
      if (!linkEntry || typeof linkEntry !== 'object') continue;
      const rec = linkEntry as Record<string, unknown>;
      const intended =
        typeof rec['intended-application'] === 'string'
          ? rec['intended-application'].toLowerCase()
          : '';
      if (intended === 'text-mining' || intended === 'similarity-checking' || intended === 'unspecified' || !intended) {
        const candidate = sanitizeAcademicUrl(rec.URL);
        if (candidate) {
          openAccess = true;
          openAccessUrl = candidate;
          break;
        }
      }
    }
  }

  const paper: AcademicResearchPaper = {
    id: createStablePaperId('crossref', doi, undefined, rawTitle),
    title: rawTitle,
    authors,
    ...(publicationYear ? { publicationYear } : {}),
    ...(publishedDate ? { publishedDate } : {}),
    ...(journal ? { journal } : {}),
    ...(publisher ? { publisher } : {}),
    ...(abstract ? { abstract } : {}),
    ...(doi ? { doi } : {}),
    ...(url ? { url } : {}),
    provider: 'crossref',
    providers: ['crossref'],
    providerLabel: formatProviderLabel(['crossref']),
    openAccess,
    ...(openAccess && openAccessUrl ? { openAccessUrl } : {}),
    ...(typeof citationCount === 'number' ? { citationCount } : {}),
    ...(workType ? { workType } : {}),
    topics: subjects,
    metadataAvailability: computeMetadataAvailability({ openAccess, openAccessUrl, abstract }),
  };

  return paper;
}

export function normalizeOpenAlexWork(raw: unknown): AcademicResearchPaper | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  const rawTitle =
    typeof item.title === 'string'
      ? item.title
      : typeof item.display_name === 'string'
        ? item.display_name
        : '';
  const title = decodeHtmlEntities(rawTitle.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  if (!title) return null;

  const openAlexId = typeof item.id === 'string' ? item.id.trim() : undefined;
  const doi = normalizeDoi(item.doi);

  const primaryLoc =
    item.primary_location && typeof item.primary_location === 'object'
      ? (item.primary_location as Record<string, unknown>)
      : undefined;
  const sourceObj =
    primaryLoc?.source && typeof primaryLoc.source === 'object'
      ? (primaryLoc.source as Record<string, unknown>)
      : undefined;

  const landingPageUrl = sanitizeAcademicUrl(primaryLoc?.landing_page_url);
  const openAlexWorkUrl = sanitizeAcademicUrl(openAlexId);
  const url =
    landingPageUrl ??
    (doi ? `https://doi.org/${doi}` : undefined) ??
    openAlexWorkUrl;

  const authors: string[] = [];
  if (Array.isArray(item.authorships)) {
    for (const authEntry of item.authorships) {
      if (!authEntry || typeof authEntry !== 'object') continue;
      const authorRec = (authEntry as Record<string, unknown>).author;
      if (authorRec && typeof authorRec === 'object') {
        const name = (authorRec as Record<string, unknown>).display_name;
        if (typeof name === 'string' && name.trim()) {
          authors.push(name.trim());
        }
      }
    }
  }

  const publicationYear =
    typeof item.publication_year === 'number' &&
    Number.isInteger(item.publication_year) &&
    item.publication_year >= 1500 &&
    item.publication_year <= 2100
      ? item.publication_year
      : undefined;

  const publishedDate =
    typeof item.publication_date === 'string' && item.publication_date.trim()
      ? item.publication_date.trim()
      : publicationYear
        ? String(publicationYear)
        : undefined;

  const journal =
    typeof sourceObj?.display_name === 'string' && sourceObj.display_name.trim()
      ? sourceObj.display_name.trim()
      : undefined;

  const publisher =
    typeof sourceObj?.host_organization_name === 'string' && sourceObj.host_organization_name.trim()
      ? sourceObj.host_organization_name.trim()
      : undefined;

  const abstract = reconstructOpenAlexAbstract(item.abstract_inverted_index);

  const oaObj =
    item.open_access && typeof item.open_access === 'object'
      ? (item.open_access as Record<string, unknown>)
      : undefined;
  const bestOaLoc =
    item.best_oa_location && typeof item.best_oa_location === 'object'
      ? (item.best_oa_location as Record<string, unknown>)
      : undefined;

  const openAccessUrl =
    sanitizeAcademicUrl(bestOaLoc?.pdf_url) ??
    sanitizeAcademicUrl(oaObj?.oa_url) ??
    sanitizeAcademicUrl(bestOaLoc?.landing_page_url);
  const openAccess = Boolean(oaObj?.is_oa && openAccessUrl) || Boolean(oaObj?.is_oa);

  const citationCount =
    typeof item.cited_by_count === 'number' &&
    Number.isFinite(item.cited_by_count) &&
    item.cited_by_count >= 0
      ? Math.floor(item.cited_by_count)
      : undefined;

  const workType =
    typeof item.type === 'string' && item.type.trim()
      ? item.type.trim().replace(/-/g, ' ')
      : undefined;

  const topicNames: string[] = [];
  const seenTopics = new Set<string>();
  const addTopicList = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const name = (entry as Record<string, unknown>).display_name;
      if (typeof name === 'string' && name.trim()) {
        const clean = name.trim();
        const key = clean.toLowerCase();
        if (!seenTopics.has(key)) {
          seenTopics.add(key);
          topicNames.push(clean);
        }
      }
    }
  };
  addTopicList(item.topics);
  addTopicList(item.concepts);

  const paper: AcademicResearchPaper = {
    id: createStablePaperId('openalex', doi, openAlexId, title),
    title,
    authors,
    ...(publicationYear ? { publicationYear } : {}),
    ...(publishedDate ? { publishedDate } : {}),
    ...(journal ? { journal } : {}),
    ...(publisher ? { publisher } : {}),
    ...(abstract ? { abstract } : {}),
    ...(doi ? { doi } : {}),
    ...(url ? { url } : {}),
    provider: 'openalex',
    providers: ['openalex'],
    providerLabel: formatProviderLabel(['openalex']),
    openAccess,
    ...(openAccess && openAccessUrl ? { openAccessUrl } : {}),
    ...(typeof citationCount === 'number' ? { citationCount } : {}),
    ...(workType ? { workType } : {}),
    topics: topicNames.slice(0, 6),
    metadataAvailability: computeMetadataAvailability({ openAccess, openAccessUrl, abstract }),
  };

  return paper;
}

export function normalizeSemanticScholarPaper(raw: unknown): AcademicResearchPaper | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  const rawTitle = typeof item.title === 'string' ? item.title : '';
  const title = decodeHtmlEntities(rawTitle.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  if (!title) return null;

  const paperId = typeof item.paperId === 'string' ? item.paperId.trim() : undefined;
  const externalIds =
    item.externalIds && typeof item.externalIds === 'object'
      ? (item.externalIds as Record<string, unknown>)
      : undefined;
  const doi = normalizeDoi(externalIds?.DOI ?? item.doi);

  const rawUrl = sanitizeAcademicUrl(item.url);
  const url =
    rawUrl ??
    (doi ? `https://doi.org/${doi}` : undefined) ??
    (paperId ? `https://www.semanticscholar.org/paper/${encodeURIComponent(paperId)}` : undefined);

  const authors: string[] = [];
  if (Array.isArray(item.authors)) {
    for (const authEntry of item.authors) {
      if (!authEntry || typeof authEntry !== 'object') continue;
      const name = (authEntry as Record<string, unknown>).name;
      if (typeof name === 'string' && name.trim()) {
        authors.push(name.trim());
      }
    }
  }

  const publicationYear =
    typeof item.year === 'number' &&
    Number.isInteger(item.year) &&
    item.year >= 1500 &&
    item.year <= 2100
      ? item.year
      : undefined;

  const publishedDate =
    typeof item.publicationDate === 'string' && item.publicationDate.trim()
      ? item.publicationDate.trim()
      : publicationYear
        ? String(publicationYear)
        : undefined;

  const venue =
    typeof item.venue === 'string' && item.venue.trim()
      ? decodeHtmlEntities(item.venue.trim())
      : undefined;

  const abstract =
    typeof item.abstract === 'string' && item.abstract.trim()
      ? decodeHtmlEntities(item.abstract.trim()).replace(/\s+/g, ' ')
      : undefined;

  const oaPdfObj =
    item.openAccessPdf && typeof item.openAccessPdf === 'object'
      ? (item.openAccessPdf as Record<string, unknown>)
      : undefined;
  const openAccessPdfUrl = sanitizeAcademicUrl(oaPdfObj?.url);
  // Strictly mark openAccess true only when Semantic Scholar confirms OA AND supplies a valid PDF URL
  const openAccess = Boolean(item.isOpenAccess && openAccessPdfUrl);

  const citationCount =
    typeof item.citationCount === 'number' &&
    Number.isFinite(item.citationCount) &&
    item.citationCount >= 0
      ? Math.floor(item.citationCount)
      : undefined;

  const pubTypes = Array.isArray(item.publicationTypes)
    ? item.publicationTypes.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];
  const workType = pubTypes[0] ? pubTypes[0].replace(/([a-z])([A-Z])/g, '$1 $2').trim() : undefined;

  const topics = Array.isArray(item.fieldsOfStudy)
    ? item.fieldsOfStudy
        .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
        .map((f) => f.trim())
        .slice(0, 6)
    : [];

  return {
    id: createStablePaperId('semanticscholar', doi, paperId, title),
    title,
    authors,
    ...(publicationYear ? { publicationYear } : {}),
    ...(publishedDate ? { publishedDate } : {}),
    ...(venue ? { journal: venue } : {}),
    ...(abstract ? { abstract } : {}),
    ...(doi ? { doi } : {}),
    ...(url ? { url } : {}),
    provider: 'semanticscholar',
    providers: ['semanticscholar'],
    providerLabel: formatProviderLabel(['semanticscholar']),
    openAccess,
    ...(openAccess && openAccessPdfUrl ? { openAccessUrl: openAccessPdfUrl } : {}),
    ...(typeof citationCount === 'number' ? { citationCount } : {}),
    ...(workType ? { workType } : {}),
    topics,
    metadataAvailability: computeMetadataAvailability({
      openAccess,
      openAccessUrl: openAccessPdfUrl,
      abstract,
    }),
  };
}

function normalizeTitleForDedup(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mergeResearchPapers(
  primary: AcademicResearchPaper,
  secondary: AcademicResearchPaper
): AcademicResearchPaper {
  const providers = Array.from(new Set([...primary.providers, ...secondary.providers]));
  const abstract =
    primary.abstract && secondary.abstract
      ? primary.abstract.length >= secondary.abstract.length
        ? primary.abstract
        : secondary.abstract
      : primary.abstract ?? secondary.abstract;

  const openAccess = primary.openAccess || secondary.openAccess;
  const openAccessUrl = openAccess
    ? primary.openAccessUrl ?? secondary.openAccessUrl
    : undefined;

  const citationCount =
    typeof primary.citationCount === 'number' && typeof secondary.citationCount === 'number'
      ? Math.max(primary.citationCount, secondary.citationCount)
      : primary.citationCount ?? secondary.citationCount;

  const seenTopics = new Set<string>();
  const topics: string[] = [];
  for (const t of [...primary.topics, ...secondary.topics]) {
    const key = t.toLowerCase();
    if (!seenTopics.has(key)) {
      seenTopics.add(key);
      topics.push(t);
    }
  }

  const doi = primary.doi ?? secondary.doi;
  const merged: AcademicResearchPaper = {
    id: doi
      ? createStablePaperId(primary.provider, doi, undefined, primary.title)
      : primary.id,
    title: primary.title || secondary.title,
    authors: primary.authors.length >= secondary.authors.length ? primary.authors : secondary.authors,
    ...(primary.publicationYear ?? secondary.publicationYear
      ? { publicationYear: primary.publicationYear ?? secondary.publicationYear }
      : {}),
    ...(primary.publishedDate ?? secondary.publishedDate
      ? { publishedDate: primary.publishedDate ?? secondary.publishedDate }
      : {}),
    ...(primary.journal ?? secondary.journal
      ? { journal: primary.journal ?? secondary.journal }
      : {}),
    ...(primary.publisher ?? secondary.publisher
      ? { publisher: primary.publisher ?? secondary.publisher }
      : {}),
    ...(abstract ? { abstract } : {}),
    ...(doi ? { doi } : {}),
    ...(primary.url ?? secondary.url ? { url: primary.url ?? secondary.url } : {}),
    provider: primary.provider,
    providers,
    providerLabel: formatProviderLabel(providers),
    openAccess,
    ...(openAccess && openAccessUrl ? { openAccessUrl } : {}),
    ...(typeof citationCount === 'number' ? { citationCount } : {}),
    ...(primary.workType ?? secondary.workType
      ? { workType: primary.workType ?? secondary.workType }
      : {}),
    topics: topics.slice(0, 8),
    metadataAvailability: computeMetadataAvailability({ openAccess, openAccessUrl, abstract }),
  };

  return merged;
}

export function deduplicateAndMergePapers(
  papers: AcademicResearchPaper[]
): AcademicResearchPaper[] {
  const byDoi = new Map<string, number>();
  const byTitleYear = new Map<string, number>();
  const result: AcademicResearchPaper[] = [];

  for (const paper of papers) {
    const doiKey = paper.doi ? `doi:${paper.doi}` : null;
    const titleKey = `title:${normalizeTitleForDedup(paper.title)}::${paper.publicationYear ?? 'na'}`;

    let existingIdx: number | undefined;
    if (doiKey && byDoi.has(doiKey)) {
      existingIdx = byDoi.get(doiKey);
    } else if (byTitleYear.has(titleKey)) {
      existingIdx = byTitleYear.get(titleKey);
    }

    if (typeof existingIdx === 'number') {
      const merged = mergeResearchPapers(result[existingIdx], paper);
      result[existingIdx] = merged;
      if (merged.doi) {
        byDoi.set(`doi:${merged.doi}`, existingIdx);
      }
      byTitleYear.set(titleKey, existingIdx);
    } else {
      const idx = result.length;
      result.push(paper);
      if (doiKey) byDoi.set(doiKey, idx);
      byTitleYear.set(titleKey, idx);
    }
  }

  return result;
}
