import type {
  AcademicResearchPaper,
  LearningResource,
  MetadataAvailability,
} from '../types/elio.ts';

export function formatPaperAuthors(authors: string[], maxVisible = 3): string {
  if (!authors || authors.length === 0) return 'Authors unavailable';
  if (authors.length <= maxVisible) return authors.join(', ');
  return `${authors.slice(0, maxVisible).join(', ')} et al.`;
}

export function getMetadataAvailabilityLabel(
  availability: MetadataAvailability
): string {
  switch (availability) {
    case 'full_text':
      return 'Full-text link available';
    case 'abstract':
      return 'Abstract available';
    default:
      return 'Metadata only';
  }
}

export function researchPaperToLearningResource(
  paper: AcademicResearchPaper
): LearningResource {
  const authorText =
    paper.authors.length > 0 ? formatPaperAuthors(paper.authors, 3) : '';
  const summaryText =
    paper.abstract ||
    [
      paper.journal ? `Published in ${paper.journal}` : null,
      paper.publicationYear ? `(${paper.publicationYear})` : null,
      paper.doi ? `DOI: ${paper.doi}` : null,
    ]
      .filter(Boolean)
      .join(' ') ||
    'Bibliographic metadata record.';

  return {
    id: paper.id,
    title: paper.title,
    description:
      paper.abstract ??
      'Abstract unavailable from metadata provider. View full details or source link.',
    summary: summaryText,
    keyTakeaways: [],
    source: paper.journal ?? paper.publisher ?? paper.providerLabel,
    sourceId: paper.provider,
    author: authorText,
    type: 'Research',
    topic: paper.topics[0] ?? 'Academic Research',
    publishedLabel: paper.publishedDate ?? (paper.publicationYear ? String(paper.publicationYear) : ''),
    publishedAt: paper.publishedDate,
    url: paper.openAccessUrl ?? paper.url,
    isDemo: false,
    isLive: true,
    visualMotif: 'prism',
    researchMeta: paper,
  };
}
