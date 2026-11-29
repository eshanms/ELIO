import type { EducationalVideo, LearningResource } from '../types/elio.ts';

export function formatVideoDate(publishedAt?: string): string | undefined {
  if (!publishedAt) return undefined;
  const parsed = new Date(publishedAt);
  if (Number.isNaN(parsed.getTime())) {
    return publishedAt;
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function videoToLearningResource(video: EducationalVideo): LearningResource {
  const formattedDate = formatVideoDate(video.publishedAt);
  return {
    id: video.id,
    title: video.title,
    description:
      video.description ||
      `${video.resourceType} from ${video.channelTitle} (${video.sourceLabel}).`,
    summary:
      video.description ||
      `No detailed description was provided for this ${video.resourceType.toLowerCase()}.`,
    keyTakeaways: [],
    source: video.sourceLabel,
    sourceId: video.channelId,
    author: video.channelTitle,
    type: 'Video',
    topic: video.topic ?? video.resourceType,
    ...(video.duration ? { durationLabel: video.duration } : {}),
    publishedLabel: formattedDate ?? (video.isLive ? 'YouTube' : 'Curated Resource'),
    ...(video.publishedAt ? { publishedAt: video.publishedAt } : {}),
    url: video.videoUrl,
    ...(video.thumbnail ? { imageUrl: video.thumbnail } : {}),
    isDemo: Boolean(video.isDemo),
    isLive: video.isLive,
    visualMotif: 'orbit',
    videoMeta: video,
  };
}
