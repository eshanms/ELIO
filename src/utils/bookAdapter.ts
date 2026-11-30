import type { BookResource, LearningResource } from '../types/elio.ts';

export function formatBookAuthors(authors: string[], maxCount = 2): string {
  if (authors.length === 0) return 'Author metadata unavailable';
  if (authors.length <= maxCount) return authors.join(', ');
  return `${authors.slice(0, maxCount).join(', ')} +${authors.length - maxCount}`;
}

export function bookToLearningResource(book: BookResource): LearningResource {
  const authorText = formatBookAuthors(book.authors, 3);
  const takeaways: string[] = [
    `Availability: ${book.availabilityLabel}`,
    book.publisher ? `Publisher: ${book.publisher}` : '',
    book.isbn13 ? `ISBN-13: ${book.isbn13}` : book.isbn10 ? `ISBN-10: ${book.isbn10}` : '',
    book.pageCount ? `Length: ${book.pageCount} pages` : '',
  ].filter(Boolean);

  return {
    id: book.id,
    title: book.title,
    description:
      book.description ??
      `${book.subtitle ? `${book.subtitle}. ` : ''}${book.availabilityLabel}${
        book.publisher ? ` · ${book.publisher}` : ''
      }.`,
    summary:
      book.description ??
      `Google Books metadata record for "${book.title}". ${book.availabilityLabel}. Open the preview or Google Books page for full publisher details.`,
    keyTakeaways: takeaways,
    source: 'Google Books',
    author: authorText,
    type: 'Book',
    topic: book.categories[0] ?? 'Books',
    durationLabel: book.pageCount ? `${book.pageCount} pages` : undefined,
    publishedLabel: book.publishedDate ?? '',
    publishedAt: book.publishedDate,
    url: book.previewLink ?? book.infoLink,
    imageUrl: book.thumbnail,
    isDemo: false,
    isLive: true,
    visualMotif: 'arch',
    bookMeta: book,
  };
}
