import { ArrowRight, FolderPlus, Plus } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CategoryTabs } from '../components/CategoryTabs.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { LoadingState } from '../components/LoadingState.tsx';
import { NewsCard } from '../components/NewsCard.tsx';
import { ResourceCard } from '../components/ResourceCard.tsx';
import { useElio } from '../context/ElioContext.tsx';
import type { LearningResource, NewsStory } from '../types/elio.ts';

const LIBRARY_TABS = [
  'All Saved',
  'Articles',
  'Books',
  'Videos',
  'Research',
  'Archive',
  'Collections',
  'Recently Viewed',
] as const;

type LibraryTab = (typeof LIBRARY_TABS)[number];

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') as LibraryTab | null;

  const [activeTab, setActiveTab] = useState<LibraryTab>(
    initialTab && LIBRARY_TABS.includes(initialTab) ? initialTab : 'All Saved'
  );
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionDesc, setNewCollectionDesc] = useState('');

  const {
    savedIds,
    collections,
    recentViews,
    isLoadingLibrary,
    createCollection,
    openReader,
    resolveItemById,
  } = useElio();

  useEffect(() => {
    const tabParam = searchParams.get('tab') as LibraryTab | null;
    if (tabParam && LIBRARY_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const { savedResources, savedNews } = useMemo(() => {
    const resources: LearningResource[] = [];
    const news: NewsStory[] = [];
    for (const id of savedIds) {
      const resolved = resolveItemById(id);
      if (!resolved) continue;
      if (resolved.kind === 'resource') {
        resources.push(resolved.item);
      } else {
        news.push(resolved.item);
      }
    }
    return { savedResources: resources, savedNews: news };
  }, [savedIds, resolveItemById]);

  const handleTabChange = (tab: LibraryTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleCreateCollection = async (e: FormEvent) => {
    e.preventDefault();
    const created = await createCollection(newCollectionName, newCollectionDesc);
    if (created) {
      setNewCollectionName('');
      setNewCollectionDesc('');
    }
  };

  const filteredSavedResources = savedResources.filter((item) => {
    if (activeTab === 'Articles') return item.type === 'Article';
    if (activeTab === 'Books') return item.type === 'Book' || Boolean(item.bookMeta);
    if (activeTab === 'Videos') return item.type === 'Video' || Boolean(item.videoMeta);
    if (activeTab === 'Research') return item.type === 'Research' || Boolean(item.researchMeta);
    if (activeTab === 'Archive') return item.type === 'Archive' || Boolean(item.archiveMeta);
    return true;
  });

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#547D68] dark:text-[#8EB79A]">
              Personal Workspace · Persisted in SQLite
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
              My Library
            </h1>
          </div>
          <p className="text-xs text-[#777970] dark:text-[#B0B9B1] font-mono tabular-nums">
            {savedIds.length} saved · {collections.length} collections
          </p>
        </div>

        <CategoryTabs
          options={LIBRARY_TABS}
          active={activeTab}
          onChange={handleTabChange}
          ariaLabel="Library sections"
        />
      </section>

      {isLoadingLibrary ? (
        <LoadingState count={3} label="Loading saved library" />
      ) : activeTab === 'Collections' ? (
        <div className="space-y-8">
          <form
            onSubmit={handleCreateCollection}
            className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 space-y-4 max-w-2xl"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#23483C] dark:text-[#A8C9B1]">
              <FolderPlus className="w-4 h-4" aria-hidden="true" />
              <span>Create a Collection</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">Collection name</span>
                <input
                  type="text"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  placeholder="e.g., Voice Interfaces"
                  maxLength={60}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-sm text-[#242822] dark:text-[#F1F3EF] focus:outline-none focus:border-[#547D68] dark:focus:border-[#8EB79A]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">Short note (optional)</span>
                <input
                  type="text"
                  value={newCollectionDesc}
                  onChange={(e) => setNewCollectionDesc(e.target.value)}
                  placeholder="Brief focus for this group"
                  maxLength={180}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-sm text-[#242822] dark:text-[#F1F3EF] focus:outline-none focus:border-[#547D68] dark:focus:border-[#8EB79A]"
                />
              </label>
            </div>

            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create Collection</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {collections.map((col) => {
              const items = col.itemIds
                .map((id) => resolveItemById(id))
                .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

              return (
                <article
                  key={col.id}
                  className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                        {col.name}
                      </h2>
                      <span className="text-xs font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1]">
                        {items.length} items
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#777970] dark:text-[#B0B9B1]">{col.description}</p>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-[#777970] dark:text-[#B0B9B1] pt-2 border-t border-[#E5E3DA] dark:border-[#344239]">
                      Open any resource brief and select &ldquo;Add to {col.name}&rdquo; to
                      organize items here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E5E3DA] dark:divide-[#344239] pt-2 border-t border-[#E5E3DA] dark:border-[#344239]">
                      {items.map((resolved) => {
                        const label =
                          resolved.kind === 'resource'
                            ? resolved.item.title
                            : resolved.item.headline;
                        return (
                          <li key={resolved.item.id} className="py-2.5 first:pt-1 last:pb-0">
                            <button
                              type="button"
                              onClick={() => openReader(resolved)}
                              className="w-full text-left flex items-center justify-between gap-2 group min-h-[40px]"
                            >
                              <span className="text-sm font-medium text-[#242822] dark:text-[#F1F3EF] group-hover:text-[#23483C] dark:group-hover:text-[#A8C9B1] truncate">
                                {label}
                              </span>
                              <ArrowRight
                                className="w-4 h-4 text-[#777970] dark:text-[#B0B9B1] group-hover:text-[#23483C] dark:group-hover:text-[#A8C9B1] shrink-0"
                                aria-hidden="true"
                              />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      ) : activeTab === 'Recently Viewed' ? (
        recentViews.length === 0 ? (
          <EmptyState
            title="No recently viewed items yet"
            description="Open any live RSS article, news story, or demo brief to track your reading path."
          />
        ) : (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl divide-y divide-[#E5E3DA] dark:divide-[#344239]">
            {recentViews.map((entry) => {
              const target = resolveItemById(entry.itemId);
              const isLiveEntry = entry.itemId.startsWith('rss-');
              const isPaperEntry = entry.itemId.startsWith('paper-');
              const isBookEntry = entry.itemId.startsWith('book-');
              const isArchiveEntry = entry.itemId.startsWith('ia-');
              const isVideoEntry =
                entry.itemId.startsWith('yt-') || entry.itemId.startsWith('curated-vid-');
              return (
                <button
                  key={entry.itemId}
                  type="button"
                  disabled={!target}
                  onClick={() => target && openReader(target)}
                  className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-[#FAF8F3]/70 dark:hover:bg-[#26312A]/60 transition-colors min-h-[60px] disabled:opacity-70"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-[#547D68] dark:text-[#8EB79A] font-medium">
                      {isBookEntry
                        ? 'Book'
                        : isArchiveEntry
                          ? 'Internet Archive'
                          : isVideoEntry
                            ? entry.itemId.startsWith('yt-')
                              ? 'Educational Video'
                              : 'Curated Video'
                            : isPaperEntry
                              ? 'Academic Paper'
                              : isLiveEntry
                                ? entry.itemType === 'news'
                                  ? 'Live News'
                                  : 'Live RSS'
                                : entry.itemType === 'news'
                                  ? 'Sample Story'
                                  : 'Demo Resource'}{' '}
                      · {entry.source}
                    </p>
                    <p className="mt-1 font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF] truncate">
                      {entry.title}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#777970] dark:text-[#B0B9B1] shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-8">
          {filteredSavedResources.length === 0 &&
          (activeTab !== 'All Saved' || savedNews.length === 0) ? (
            <EmptyState
              title={`No saved ${activeTab === 'All Saved' ? 'items' : activeTab.toLowerCase()} yet`}
              description="Save live RSS articles, news stories, or research papers from Explore to build your personal knowledge library."
              actionLabel="Browse Explore"
              onAction={() => handleTabChange('All Saved')}
            />
          ) : (
            <>
              {filteredSavedResources.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {filteredSavedResources.map((resource) => (
                    <ResourceCard key={resource.id} resource={resource} />
                  ))}
                </div>
              )}

              {activeTab === 'All Saved' && savedNews.length > 0 && (
                <div className="space-y-4 pt-4 border-t border-[#E5E3DA] dark:border-[#344239]">
                  <h2 className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
                    Saved News Stories
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {savedNews.map((story) => (
                      <NewsCard key={story.id} story={story} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="pt-2">
            <Link
              to="/explore"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline"
            >
              <span>Discover more live &amp; sample resources</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
