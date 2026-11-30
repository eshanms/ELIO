import type {
  AcademicResearchPaper,
  AiContentAvailability,
  AiResourceContext,
  ArchiveResource,
  BookResource,
  EducationalVideo,
  KnowledgeTopicOverview,
  LearningResource,
  NewsStory,
} from '../types/elio.ts';

export function resourceToAiContext(resource: LearningResource): AiResourceContext {
  if (resource.researchMeta) {
    return researchPaperToAiContext(resource.researchMeta);
  }
  if (resource.videoMeta) {
    return videoToAiContext(resource.videoMeta);
  }
  if (resource.bookMeta) {
    return bookToAiContext(resource.bookMeta);
  }
  if (resource.archiveMeta) {
    return archiveToAiContext(resource.archiveMeta);
  }

  const summary = resource.summary.trim();
  const description = resource.description.trim();
  const content = summary || description;

  let contentAvailability: AiContentAvailability = 'metadata_only';
  if (summary) {
    contentAvailability = resource.isDemo ? 'excerpt' : 'excerpt';
  } else if (description) {
    contentAvailability = 'description';
  }

  const kind: AiResourceContext['kind'] =
    resource.type === 'Course'
      ? 'course'
      : resource.type === 'Book'
        ? 'book'
        : resource.type === 'Archive'
          ? 'archive'
          : resource.type === 'Podcast'
            ? 'podcast'
            : resource.type === 'News'
              ? 'news'
              : resource.type === 'Research'
                ? 'research'
                : resource.type === 'Video'
                  ? 'video'
                  : 'article';

  return {
    id: resource.id,
    title: resource.title,
    source: resource.source,
    kind,
    topic: resource.topic,
    ...(content ? { content } : {}),
    ...(resource.keyTakeaways.length > 0 ? { keyTakeaways: resource.keyTakeaways } : {}),
    ...(resource.url ? { url: resource.url } : {}),
    contentAvailability,
  };
}

export function newsStoryToAiContext(story: NewsStory): AiResourceContext {
  const briefing = story.briefingText.trim();
  const description = story.description.trim();
  const content = briefing || description;

  return {
    id: story.id,
    title: story.headline,
    source: story.source,
    kind: 'news',
    topic: story.topic ?? story.category,
    ...(content ? { content } : {}),
    ...(story.url ? { url: story.url } : {}),
    contentAvailability: briefing ? 'excerpt' : description ? 'description' : 'metadata_only',
  };
}

export function knowledgeTopicToAiContext(topic: KnowledgeTopicOverview): AiResourceContext {
  const summary = topic.summary?.trim() ?? '';
  const description = topic.description?.trim() ?? '';
  const content = summary || description;

  return {
    id: topic.id,
    title: topic.title,
    source: topic.source,
    kind: 'wikipedia',
    topic: topic.title,
    ...(content ? { content } : {}),
    ...(topic.url ? { url: topic.url } : {}),
    contentAvailability: summary ? 'wikipedia_summary' : description ? 'description' : 'metadata_only',
  };
}

export function researchPaperToAiContext(paper: AcademicResearchPaper): AiResourceContext {
  const abstract = paper.abstract?.trim() ?? '';
  const metaParts = [
    paper.authors.length > 0 ? `Authors: ${paper.authors.slice(0, 5).join(', ')}` : null,
    paper.journal ? `Publication: ${paper.journal}` : null,
    paper.publicationYear ? `Year: ${paper.publicationYear}` : null,
    paper.topics.length > 0 ? `Topics: ${paper.topics.slice(0, 5).join(', ')}` : null,
  ].filter(Boolean);

  const content = abstract || metaParts.join('. ');

  return {
    id: paper.id,
    title: paper.title,
    source: paper.journal ?? paper.providerLabel,
    kind: 'research',
    topic: paper.topics[0] ?? paper.title,
    ...(content ? { content } : {}),
    ...(paper.openAccessUrl || paper.url ? { url: paper.openAccessUrl ?? paper.url } : {}),
    contentAvailability: abstract ? 'abstract' : 'metadata_only',
  };
}

export function videoToAiContext(video: EducationalVideo): AiResourceContext {
  const description = video.description.trim();
  const content = description
    ? `${description}${video.channelTitle ? ` (Channel: ${video.channelTitle})` : ''}`
    : '';

  return {
    id: video.id,
    title: video.title,
    source: video.channelTitle ? `${video.channelTitle} (${video.sourceLabel})` : video.sourceLabel,
    kind: 'video',
    topic: video.topic ?? video.title,
    ...(content ? { content } : {}),
    videoUrl: undefined,
    url: video.videoUrl,
    contentAvailability: description ? 'description' : 'metadata_only',
  } as AiResourceContext;
}

export function bookToAiContext(book: BookResource): AiResourceContext {
  const description = book.description?.trim() ?? '';
  const metaParts = [
    book.subtitle ? `Subtitle: ${book.subtitle}` : null,
    book.authors.length > 0 ? `Authors: ${book.authors.slice(0, 5).join(', ')}` : null,
    book.publisher ? `Publisher: ${book.publisher}` : null,
    book.publishedDate ? `Published: ${book.publishedDate}` : null,
    book.categories.length > 0 ? `Categories: ${book.categories.slice(0, 4).join(', ')}` : null,
    `Availability: ${book.availabilityLabel}`,
  ].filter(Boolean);

  const content = description
    ? `${description}${metaParts.length > 0 ? ` (${metaParts.join('. ')})` : ''}`
    : metaParts.join('. ');

  return {
    id: book.id,
    title: book.title,
    source: book.publisher ? `${book.publisher} (Google Books)` : 'Google Books',
    kind: 'book',
    topic: book.categories[0] ?? book.title,
    ...(content ? { content } : {}),
    ...(book.previewLink || book.infoLink ? { url: book.previewLink ?? book.infoLink } : {}),
    contentAvailability: description ? 'description' : 'metadata_only',
  };
}

export function archiveToAiContext(item: ArchiveResource): AiResourceContext {
  const description = item.description?.trim() ?? '';
  const metaParts = [
    item.creators.length > 0 ? `Creators: ${item.creators.slice(0, 4).join(', ')}` : null,
    item.year ? `Year: ${item.year}` : null,
    `Format: ${item.mediaTypeLabel}`,
    item.formats.length > 0 ? `Files: ${item.formats.slice(0, 4).join(', ')}` : null,
    `Access notice: ${item.rightsNotice}`,
  ].filter(Boolean);

  const content = description
    ? `${description}${metaParts.length > 0 ? ` (${metaParts.join('. ')})` : ''}`
    : metaParts.join('. ');

  return {
    id: item.id,
    title: item.title,
    source: 'Internet Archive',
    kind: 'archive',
    topic: item.collectionLabels[0] ?? item.title,
    ...(content ? { content } : {}),
    url: item.itemUrl,
    contentAvailability: description ? 'description' : 'metadata_only',
  };
}
