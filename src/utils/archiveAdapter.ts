import type { ArchiveResource, LearningResource } from '../types/elio.ts';

export function formatArchiveCreators(creators: string[], maxCount = 2): string {
  if (creators.length === 0) return 'Creator not listed';
  if (creators.length <= maxCount) return creators.join(', ');
  return `${creators.slice(0, maxCount).join(', ')} +${creators.length - maxCount}`;
}

export function archiveToLearningResource(item: ArchiveResource): LearningResource {
  const takeaways: string[] = [
    `Format: ${item.mediaTypeLabel}`,
    item.formats.length > 0 ? `Available files: ${item.formats.slice(0, 4).join(', ')}` : '',
    item.rightsNotice,
  ].filter(Boolean);

  return {
    id: item.id,
    title: item.title,
    description: item.description ?? item.rightsNotice,
    summary:
      item.description ??
      `${item.mediaTypeLabel} hosted on Internet Archive. ${item.rightsNotice}`,
    keyTakeaways: takeaways,
    source: 'Internet Archive',
    author: formatArchiveCreators(item.creators, 3),
    type: 'Archive',
    topic: item.collectionLabels[0] ?? item.mediaTypeLabel,
    publishedLabel: item.year ?? '',
    publishedAt: item.year,
    url: item.itemUrl,
    imageUrl: item.thumbnailUrl,
    isDemo: false,
    isLive: true,
    visualMotif: 'arch',
    archiveMeta: item,
  };
}
