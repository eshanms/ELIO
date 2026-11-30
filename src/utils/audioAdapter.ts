import type {
  AcademicResearchPaper,
  AiExplainResponse,
  AiSummarizeResponse,
  ArchiveResource,
  AudioBriefing,
  BookResource,
  EducationalVideo,
  KnowledgeTopicOverview,
  LearningResource,
  NewsStory,
} from '../types/elio.ts';

function estimateSeconds(text: string): { seconds: number; label: string } {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return { seconds: 0, label: 'No text' };
  const seconds = Math.max(15, Math.round((words / 145) * 60));
  const mins = Math.max(1, Math.round(seconds / 60));
  return { seconds, label: `~${mins} min read` };
}

export function topicToAudioBriefing(topic: KnowledgeTopicOverview): AudioBriefing {
  const hasSummary = Boolean(topic.summary && topic.summary.trim());
  const hasDescription = Boolean(topic.description && topic.description.trim());
  const spokenText = (topic.summary || topic.description || '').trim();
  const { seconds, label } = estimateSeconds(spokenText);

  return {
    id: `listen-${topic.id}`,
    title: topic.title,
    subtitle: topic.description ?? 'Wikipedia Knowledge Overview',
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: topic.title,
    kind: 'Audio Essay',
    transcriptPreview: spokenText,
    isDemo: false,
    sourceUrl: topic.url,
    sourceName: topic.source,
    spokenTextKind: hasSummary
      ? 'Wikipedia Summary'
      : hasDescription
        ? 'Short Description'
        : 'No Readable Summary',
  };
}

export function resourceToAudioBriefing(resource: LearningResource): AudioBriefing {
  if (resource.researchMeta) {
    return researchToAudioBriefing(resource.researchMeta);
  }
  if (resource.videoMeta) {
    return videoToAudioBriefing(resource.videoMeta);
  }
  if (resource.bookMeta) {
    return bookToAudioBriefing(resource.bookMeta);
  }
  if (resource.archiveMeta) {
    return archiveToAudioBriefing(resource.archiveMeta);
  }

  const hasSummary = Boolean(resource.summary && resource.summary.trim());
  const spokenText = (resource.summary || resource.description || '').trim();
  const { seconds, label } = estimateSeconds(spokenText);

  return {
    id: `listen-${resource.id}`,
    title: resource.title,
    subtitle: `${resource.source} · ${resource.topic}`,
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: resource.topic,
    kind: 'Audio Essay',
    transcriptPreview: spokenText,
    isDemo: resource.isDemo,
    sourceUrl: resource.url,
    sourceName: resource.source,
    spokenTextKind: resource.isDemo
      ? 'Demo Resource Summary'
      : hasSummary
        ? 'Available Publisher Excerpt'
        : 'Available Description',
  };
}

export function newsToAudioBriefing(story: NewsStory): AudioBriefing {
  const hasBriefing = Boolean(story.briefingText && story.briefingText.trim());
  const spokenText = (story.briefingText || story.description || '').trim();
  const { seconds, label } = estimateSeconds(spokenText);

  return {
    id: `listen-${story.id}`,
    title: story.headline,
    subtitle: `${story.source} · ${story.category}`,
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: story.category,
    kind: 'Daily Briefing',
    transcriptPreview: spokenText,
    isDemo: story.isSample,
    sourceUrl: story.url,
    sourceName: story.source,
    spokenTextKind: story.isSample
      ? 'Sample Story Summary'
      : hasBriefing
        ? 'Available News Excerpt'
        : 'Available Description',
  };
}

export function researchToAudioBriefing(paper: AcademicResearchPaper): AudioBriefing {
  const hasAbstract = Boolean(paper.abstract && paper.abstract.trim());
  const authorsText =
    paper.authors.length > 0
      ? paper.authors.slice(0, 3).join(', ') + (paper.authors.length > 3 ? ', et al.' : '')
      : null;

  const metadataFallbackParts = [
    paper.title,
    authorsText ? `By ${authorsText}.` : null,
    paper.journal
      ? `Published in ${paper.journal}${paper.publicationYear ? ` (${paper.publicationYear})` : ''}.`
      : paper.publicationYear
        ? `Published in ${paper.publicationYear}.`
        : null,
    paper.publisher ? `Publisher: ${paper.publisher}.` : null,
    paper.topics.length > 0 ? `Topics: ${paper.topics.slice(0, 4).join(', ')}.` : null,
    'Abstract text is not available from the scholarly metadata provider.',
  ].filter(Boolean);

  const spokenText = hasAbstract
    ? `${paper.title}. ${paper.abstract!.trim()}`
    : metadataFallbackParts.join(' ');
  const { seconds, label } = estimateSeconds(spokenText);

  return {
    id: `listen-${paper.id}`,
    title: paper.title,
    subtitle: [
      paper.journal ?? paper.publisher ?? paper.providerLabel,
      paper.publicationYear ? String(paper.publicationYear) : null,
      paper.providerLabel,
    ]
      .filter(Boolean)
      .join(' · '),
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: paper.topics[0] ?? 'Academic Research',
    kind: 'Audio Essay',
    transcriptPreview: spokenText,
    isDemo: false,
    sourceUrl: paper.openAccessUrl ?? paper.url,
    sourceName: paper.providerLabel,
    spokenTextKind: hasAbstract
      ? 'Reading paper abstract'
      : 'Reading available paper metadata',
  };
}

export function videoToAudioBriefing(video: EducationalVideo): AudioBriefing {
  const cleanDescription = video.description.trim();
  const hasDescription = cleanDescription.length > 0;

  const spokenParts = [
    video.title,
    video.channelTitle ? `Channel: ${video.channelTitle}.` : null,
    hasDescription
      ? cleanDescription
      : 'No video description or transcript is available from the provider.',
  ].filter(Boolean);

  const spokenText = spokenParts.join(' ');
  const { seconds, label } = estimateSeconds(spokenText);

  return {
    id: `listen-${video.id}`,
    title: video.title,
    subtitle: [
      video.channelTitle,
      video.resourceType,
      video.duration ?? null,
      video.sourceLabel,
    ]
      .filter(Boolean)
      .join(' · '),
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: video.topic ?? video.resourceType,
    kind: 'Audio Essay',
    transcriptPreview: spokenText,
    isDemo: Boolean(video.isDemo),
    sourceUrl: video.videoUrl,
    sourceName: video.sourceLabel,
    spokenTextKind: hasDescription
      ? 'Reading video title & description'
      : 'Reading video title & available metadata',
  };
}

export function bookToAudioBriefing(book: BookResource): AudioBriefing {
  const cleanDescription = book.description?.trim() ?? '';
  const hasDescription = cleanDescription.length > 0;
  const authorsText =
    book.authors.length > 0
      ? book.authors.slice(0, 3).join(', ') + (book.authors.length > 3 ? ', et al.' : '')
      : null;

  const spokenParts = [
    book.subtitle ? `${book.title}: ${book.subtitle}.` : `${book.title}.`,
    authorsText ? `By ${authorsText}.` : null,
    book.publisher
      ? `Published by ${book.publisher}${book.publishedDate ? ` (${book.publishedDate})` : ''}.`
      : book.publishedDate
        ? `Published ${book.publishedDate}.`
        : null,
    hasDescription
      ? cleanDescription
      : 'No publisher description was provided. Only book metadata is available here.',
    `Availability: ${book.availabilityLabel}. Full book chapters are not retrieved by ELIO.`,
  ].filter(Boolean);

  const spokenText = spokenParts.join(' ');
  const { seconds, label } = estimateSeconds(spokenText);

  return {
    id: `listen-${book.id}`,
    title: book.title,
    subtitle: [
      authorsText ?? 'Book metadata',
      book.publisher ?? 'Google Books',
      book.publishedDate ?? null,
    ]
      .filter(Boolean)
      .join(' · '),
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: book.categories[0] ?? 'Books',
    kind: 'Audio Essay',
    transcriptPreview: spokenText,
    isDemo: false,
    sourceUrl: book.previewLink ?? book.infoLink,
    sourceName: 'Google Books',
    spokenTextKind: hasDescription
      ? 'Reading book description & metadata'
      : 'Reading available book metadata',
  };
}

export function archiveToAudioBriefing(item: ArchiveResource): AudioBriefing {
  const cleanDescription = item.description?.trim() ?? '';
  const hasDescription = cleanDescription.length > 0;
  const creatorsText =
    item.creators.length > 0 ? item.creators.slice(0, 3).join(', ') : null;

  const spokenParts = [
    item.title,
    creatorsText ? `By ${creatorsText}.` : null,
    item.year ? `Year: ${item.year}.` : null,
    `Media type: ${item.mediaTypeLabel}.`,
    hasDescription
      ? cleanDescription
      : 'No full item description was provided in archive metadata.',
    item.rightsNotice,
  ].filter(Boolean);

  const spokenText = spokenParts.join(' ');
  const { seconds, label } = estimateSeconds(spokenText);

  return {
    id: `listen-${item.id}`,
    title: item.title,
    subtitle: [item.mediaTypeLabel, creatorsText, item.year, 'Internet Archive']
      .filter(Boolean)
      .join(' · '),
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: item.collectionLabels[0] ?? item.mediaTypeLabel,
    kind: 'Audio Essay',
    transcriptPreview: spokenText,
    isDemo: false,
    sourceUrl: item.itemUrl,
    sourceName: 'Internet Archive',
    spokenTextKind: hasDescription
      ? 'Reading Internet Archive description & metadata'
      : 'Reading available Internet Archive metadata',
  };
}

export function aiExplainToAudioBriefing(result: AiExplainResponse): AudioBriefing {
  const pointsText =
    result.keyPoints.length > 0 ? ` Key points: ${result.keyPoints.join(' ')}` : '';
  const analogyText = result.analogy ? ` Analogy: ${result.analogy}` : '';
  const spokenText = `${result.headline}. ${result.explanation}${analogyText}${pointsText}`.trim();
  const { seconds, label } = estimateSeconds(spokenText);
  const langLabel = result.language ?? 'English';
  const langTag = (result.languageCode ?? 'en').toLowerCase();

  return {
    id: `ai-explain-${result.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36)}-${result.level.toLowerCase()}-${langTag}`,
    title: result.headline,
    subtitle: `${result.level} Explanation · ${langLabel} · ${result.mode === 'live' ? 'Gemini AI' : 'Demo AI'}`,
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: result.topic,
    kind: 'Audio Essay',
    transcriptPreview: spokenText,
    isDemo: result.mode === 'demo',
    sourceName: result.mode === 'live' ? 'ELIO AI (Gemini)' : 'ELIO AI (Demo Mode)',
    spokenTextKind:
      result.mode === 'live'
        ? `AI-Generated ${result.level} Explanation (${langLabel})`
        : `AI-Generated ${result.level} Explanation (${langLabel} · Demo Mode)`,
  };
}

export function aiSummaryToAudioBriefing(result: AiSummarizeResponse): AudioBriefing {
  const takeawaysText =
    result.keyTakeaways.length > 0
      ? ` Key takeaways: ${result.keyTakeaways.join(' ')}`
      : '';
  const answerText = result.answer ? ` Answer: ${result.answer}` : '';
  const spokenText = `${result.title}. ${result.summary}${answerText}${takeawaysText}`.trim();
  const { seconds, label } = estimateSeconds(spokenText);
  const langLabel = result.language ?? 'English';
  const langTag = (result.languageCode ?? 'en').toLowerCase();

  return {
    id: `ai-summary-${result.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36)}-${langTag}`,
    title: `Summary: ${result.title}`,
    subtitle: `${langLabel} · ${result.mode === 'live' ? 'AI Summary · Gemini' : 'AI Summary · Demo Mode'}`,
    narrator: 'Browser Speech Synthesis',
    durationSeconds: seconds,
    durationLabel: label,
    topic: result.title,
    kind: 'Audio Essay',
    transcriptPreview: spokenText,
    isDemo: result.mode === 'demo',
    sourceName: result.mode === 'live' ? 'ELIO AI (Gemini)' : 'ELIO AI (Demo Mode)',
    spokenTextKind:
      result.mode === 'live'
        ? `AI-Generated Summary (${langLabel})`
        : `AI-Generated Summary (${langLabel} · Demo Mode)`,
  };
}
