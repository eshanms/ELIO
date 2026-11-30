export type ResourceType =
  | 'Article'
  | 'Book'
  | 'Video'
  | 'Podcast'
  | 'Research'
  | 'Course'
  | 'News'
  | 'Archive';

export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type NewsCategory =
  | 'Technology'
  | 'Science'
  | 'Education'
  | 'India'
  | 'World'
  | 'Environment';

export interface LearningResource {
  id: string;
  title: string;
  description: string;
  summary: string;
  keyTakeaways: string[];
  source: string;
  sourceId?: string;
  author: string;
  type: ResourceType;
  difficulty?: DifficultyLevel;
  topic: string;
  durationLabel?: string;
  publishedLabel: string;
  publishedAt?: string;
  url?: string;
  imageUrl?: string;
  isDemo: boolean;
  isLive?: boolean;
  featured?: boolean;
  visualMotif: 'botanical' | 'orbit' | 'wave' | 'grid' | 'prism' | 'arch';
  researchMeta?: AcademicResearchPaper;
  videoMeta?: EducationalVideo;
  bookMeta?: BookResource;
  archiveMeta?: ArchiveResource;
}

export type VideoSource = 'youtube' | 'curated';

export type VideoResourceType =
  | 'Video'
  | 'Lecture'
  | 'Tutorial'
  | 'Course'
  | 'Documentary'
  | 'Explainer';

export interface EducationalVideo {
  id: string;
  videoId: string;
  title: string;
  description: string;
  thumbnail?: string;
  channelTitle: string;
  channelId?: string;
  publishedAt?: string;
  duration?: string;
  durationSeconds?: number;
  videoUrl: string;
  embedUrl?: string;
  embeddable: boolean;
  source: VideoSource;
  sourceLabel: string;
  resourceType: VideoResourceType;
  topic?: string;
  relevance?: string;
  isLive: boolean;
  isDemo?: boolean;
}

export interface VideoSearchResponse {
  mode: 'live' | 'curated_fallback' | 'unavailable';
  apiKeyConfigured: boolean;
  query: string;
  normalizedQuery: string;
  limit: number;
  count: number;
  nextPageToken?: string;
  prevPageToken?: string;
  totalResults?: number;
  items: EducationalVideo[];
  curatedFallbackItems?: EducationalVideo[];
  youtubeSearchUrl?: string;
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface VideoFeaturedResponse {
  mode: 'live' | 'curated';
  apiKeyConfigured: boolean;
  count: number;
  items: EducationalVideo[];
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface VideoDetailResponse {
  mode: 'live' | 'curated' | 'not_found' | 'unavailable';
  apiKeyConfigured: boolean;
  video: EducationalVideo | null;
  related: EducationalVideo[];
  transcriptAvailable: boolean;
  transcriptNotice: string;
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export type BookAvailability =
  | 'free_ebook'
  | 'partial_preview'
  | 'snippet'
  | 'metadata_only';

export interface BookResource {
  id: string;
  volumeId: string;
  title: string;
  subtitle?: string;
  authors: string[];
  publisher?: string;
  publishedDate?: string;
  description?: string;
  thumbnail?: string;
  isbn10?: string;
  isbn13?: string;
  pageCount?: number;
  categories: string[];
  language?: string;
  previewLink?: string;
  infoLink?: string;
  webReaderLink?: string;
  availability: BookAvailability;
  availabilityLabel: string;
  isEbook: boolean;
  publicDomain: boolean;
  source: 'Google Books';
  isLive: true;
}

export interface BookSearchResponse {
  mode: 'live' | 'unavailable';
  apiKeyConfigured: boolean;
  query: string;
  normalizedQuery: string;
  page: number;
  limit: number;
  count: number;
  totalItems?: number;
  hasMore: boolean;
  items: BookResource[];
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface BookDetailResponse {
  mode: 'live' | 'not_found' | 'unavailable';
  apiKeyConfigured: boolean;
  book: BookResource | null;
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export type ArchiveMediaType = 'texts' | 'audio' | 'movies' | 'education' | 'other';

export type ArchiveAccessStatus =
  | 'open_access'
  | 'restricted_or_borrow'
  | 'check_item_page';

export interface ArchiveResource {
  id: string;
  identifier: string;
  title: string;
  creators: string[];
  description?: string;
  year?: string;
  mediaType: ArchiveMediaType;
  mediaTypeLabel: string;
  collectionLabels: string[];
  formats: string[];
  licenseUrl?: string;
  rightsNotice: string;
  accessStatus: ArchiveAccessStatus;
  itemUrl: string;
  thumbnailUrl?: string;
  source: 'Internet Archive';
  isLive: true;
}

export interface ArchiveSearchResponse {
  mode: 'live' | 'unavailable';
  query: string;
  normalizedQuery: string;
  page: number;
  limit: number;
  count: number;
  totalFound?: number;
  hasMore: boolean;
  items: ArchiveResource[];
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export type ResearchProvider = 'crossref' | 'openalex' | 'semanticscholar';

export type MetadataAvailability = 'full_text' | 'abstract' | 'metadata_only';

export interface AcademicResearchPaper {
  id: string;
  title: string;
  authors: string[];
  publicationYear?: number;
  publishedDate?: string;
  journal?: string;
  publisher?: string;
  abstract?: string;
  doi?: string;
  url?: string;
  provider: ResearchProvider;
  providers: ResearchProvider[];
  providerLabel: string;
  openAccess: boolean;
  openAccessUrl?: string;
  citationCount?: number;
  workType?: string;
  topics: string[];
  metadataAvailability: MetadataAvailability;
}

export interface ResearchProviderIssue {
  provider: ResearchProvider;
  providerName: string;
  reason: string;
}

export interface ResearchSearchResponse {
  mode: 'live' | 'partial' | 'unavailable';
  query: string;
  normalizedQuery: string;
  page: number;
  limit: number;
  count: number;
  hasMore: boolean;
  items: AcademicResearchPaper[];
  providersUsed: ResearchProvider[];
  failedProviders: ResearchProviderIssue[];
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface ResearchPaperResponse {
  mode: 'live' | 'not_found' | 'unavailable';
  paper: AcademicResearchPaper | null;
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface NewsStory {
  id: string;
  headline: string;
  description: string;
  briefingText: string;
  source: string;
  sourceId?: string;
  author?: string;
  publishedDate: string;
  publishedAt?: string;
  category: NewsCategory;
  topic?: string;
  readTime?: string;
  url?: string;
  imageUrl?: string;
  isSample: boolean;
  isLive?: boolean;
  lead?: boolean;
}

export interface FeedSourceInfo {
  id: string;
  name: string;
  domain: string;
  defaultCategory: NewsCategory;
  defaultType: ResourceType;
  enabled: boolean;
  kind: 'curated-rss' | 'google-news';
}

export interface FeedIssue {
  sourceId: string;
  sourceName: string;
  reason: string;
}

export interface DiscoveryResponse {
  mode: 'live' | 'partial' | 'unavailable';
  count: number;
  items: LearningResource[];
  sourcesUsed: string[];
  failedSources: FeedIssue[];
  cached: boolean;
  fetchedAt: string;
}

export interface NewsDiscoveryResponse {
  mode: 'live' | 'partial' | 'unavailable';
  count: number;
  items: NewsStory[];
  sourcesUsed: string[];
  failedSources: FeedIssue[];
  cached: boolean;
  fetchedAt: string;
}

export interface TopicItem {
  id: string;
  name: string;
  subtitle: string;
  resourceCount: number;
  category: string;
}

export interface KnowledgeSearchItem {
  id: string;
  pageId?: number;
  title: string;
  description?: string;
  summary?: string;
  thumbnailUrl?: string;
  url: string;
  source: 'Wikipedia';
  isLive: true;
}

export interface KnowledgeSearchResponse {
  mode: 'live' | 'unavailable';
  query: string;
  normalizedQuery: string;
  count: number;
  totalHits?: number;
  nextOffset?: number;
  items: KnowledgeSearchItem[];
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface KnowledgeTopicOverview {
  id: string;
  pageId?: number;
  title: string;
  description?: string;
  summary?: string;
  availability: 'available' | 'missing_summary' | 'not_found';
  thumbnailUrl?: string;
  imageUrl?: string;
  url?: string;
  source: 'Wikipedia';
  language: 'en';
  lastModified?: string;
  contentType?: string;
  isLive: true;
}

export interface RelatedKnowledgeTopic {
  title: string;
  description?: string;
  thumbnailUrl?: string;
  url: string;
}

export interface KnowledgeTopicResponse {
  mode: 'live' | 'not_found' | 'unavailable';
  topic: KnowledgeTopicOverview | null;
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface KnowledgeRelatedResponse {
  mode: 'live' | 'not_found' | 'unavailable';
  title: string;
  count: number;
  items: RelatedKnowledgeTopic[];
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface KnowledgeExploreResponse {
  mode: 'live' | 'not_found' | 'unavailable';
  topic: KnowledgeTopicOverview | null;
  related: RelatedKnowledgeTopic[];
  cached: boolean;
  fetchedAt: string;
  message?: string;
}

export interface AudioBriefing {
  id: string;
  title: string;
  subtitle: string;
  narrator: string;
  durationSeconds: number;
  durationLabel: string;
  topic: string;
  kind: 'Daily Briefing' | 'Podcast' | 'Audio Essay';
  transcriptPreview: string;
  isDemo: boolean;
  sourceUrl?: string;
  sourceName?: string;
  spokenTextKind?: string;
}

export interface LibraryCollection {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  createdAt: string;
}

export interface RecentViewEntry {
  itemId: string;
  itemType: 'resource' | 'news';
  title: string;
  source: string;
  viewedAt: string;
}

export interface ListeningHistoryEntry {
  audioId: string;
  title: string;
  kind: string;
  playedSeconds: number;
  playedAt: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  environment: string;
  timestamp: string;
  database: {
    status: 'connected' | 'error';
    driver: 'sqlite';
    message?: string;
  };
  ai: {
    provider: string;
    configured: boolean;
    mode: 'demo' | 'live';
    model?: string;
    statusMessage?: string;
  };
  integrations?: {
    rss: boolean;
    wikipedia: boolean;
    research: {
      openAlex: boolean;
      crossref: boolean;
      semanticScholar: boolean;
      semanticScholarKeyConfigured: boolean;
    };
    books: {
      enabled: boolean;
      apiKeyConfigured: boolean;
    };
    archive: {
      enabled: boolean;
    };
    videos: {
      enabled: boolean;
      apiKeyConfigured: boolean;
    };
  };
  demoMode: boolean;
}

export type AiLearningLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type AiLanguage =
  | 'English'
  | 'Malayalam'
  | 'Hindi'
  | 'Tamil'
  | 'Telugu'
  | 'Kannada'
  | 'Bengali'
  | 'Spanish'
  | 'French'
  | 'Arabic';

export type AiAssistantAction = 'explain' | 'summarize' | 'takeaways' | 'ask';

export type AiContentAvailability =
  | 'full_text'
  | 'wikipedia_summary'
  | 'abstract'
  | 'excerpt'
  | 'description'
  | 'metadata_only';

export interface AiResourceContext {
  id?: string;
  title: string;
  source?: string;
  kind?:
    | 'article'
    | 'book'
    | 'wikipedia'
    | 'research'
    | 'news'
    | 'video'
    | 'course'
    | 'podcast'
    | 'archive'
    | 'topic';
  topic?: string;
  content?: string;
  keyTakeaways?: string[];
  url?: string;
  contentAvailability: AiContentAvailability;
}

export interface AiExplainRequest {
  topic: string;
  level: AiLearningLevel;
  language?: AiLanguage;
  question?: string;
  resource?: AiResourceContext;
}

export interface AiExplainResponse {
  mode: 'demo' | 'live';
  provider: string;
  aiGenerated: true;
  label: string;
  topic: string;
  level: AiLearningLevel;
  language: AiLanguage;
  languageCode: string;
  headline: string;
  explanation: string;
  keyPoints: string[];
  analogy?: string;
  contentAvailability?: AiContentAvailability;
  contentNotice?: string;
  suggestedFollowUps: string[];
  generatedAt: string;
  model?: string;
  fallbackUsed?: boolean;
  attemptCount?: number;
}

export interface AiSummarizeRequest {
  action?: 'summarize' | 'takeaways';
  language?: AiLanguage;
  question?: string;
  resource: AiResourceContext;
}

export interface AiSummarizeResponse {
  mode: 'demo' | 'live';
  provider: string;
  aiGenerated: true;
  label: string;
  title: string;
  language: AiLanguage;
  languageCode: string;
  summary: string;
  keyTakeaways: string[];
  answer?: string;
  contentAvailability: AiContentAvailability;
  contentNotice: string;
  suggestedFollowUps: string[];
  generatedAt: string;
  model?: string;
  fallbackUsed?: boolean;
  attemptCount?: number;
}

export type VoiceModeIntent =
  | 'conversation'
  | 'lesson'
  | 'quiz'
  | 'discovery'
  | 'bookmark'
  | 'summary'
  | 'control';

export type VoiceExplanationStyle =
  | 'beginner'
  | 'example'
  | 'deep'
  | 'story'
  | 'quiz'
  | 'concise';

export interface VoiceTurn {
  id: string;
  role: 'user' | 'elio';
  text: string;
  language?: AiLanguage;
  intent?: VoiceModeIntent;
  timestamp: string;
}

export interface VoiceAudioBookmark {
  id: string;
  topic: string;
  excerpt: string;
  note?: string;
  language: AiLanguage;
  createdAt: string;
}

export interface VoiceSessionSnapshot {
  sessionId: string;
  topic: string;
  language: AiLanguage;
  style: VoiceExplanationStyle;
  mode: VoiceModeIntent;
  lessonStep: number;
  summary?: string;
  history: VoiceTurn[];
  updatedAt: string;
}

export interface VoiceResourceRecommendation {
  id: string;
  title: string;
  kind: 'video' | 'book' | 'topic';
  source: string;
  subtitle?: string;
  url?: string;
  description?: string;
}

export type VoiceSearchResultKind =
  | 'news'
  | 'research'
  | 'video'
  | 'book'
  | 'topic'
  | 'article';

export interface VoiceSearchItem {
  id: string;
  kind: VoiceSearchResultKind;
  title: string;
  source: string;
  subtitle?: string;
  summary?: string;
  publishedLabel?: string;
  authors?: string[];
  url?: string;
  doi?: string;
  newsItem?: NewsStory;
  researchPaper?: AcademicResearchPaper;
  videoItem?: EducationalVideo;
  bookItem?: BookResource;
  knowledgeItem?: KnowledgeSearchItem;
  learningResource?: LearningResource;
}

export interface VoiceSearchContext {
  query: string;
  category:
    | 'news'
    | 'research'
    | 'resource_discovery'
    | 'video_search'
    | 'book_search'
    | 'knowledge';
  items: VoiceSearchItem[];
  unavailableReason?: string;
  fetchedAt: string;
}

export interface AiVoiceRequest {
  utterance: string;
  topic?: string;
  language?: AiLanguage;
  mixedPreference?: 'malayalam-english' | 'hindi-english';
  style?: VoiceExplanationStyle;
  mode?: VoiceModeIntent;
  lessonStep?: number;
  quizPendingQuestion?: string;
  history?: Array<{ role: 'user' | 'elio'; text: string }>;
  discoveredResources?: VoiceResourceRecommendation[];
  intentCategory?: string;
  searchContext?: VoiceSearchItem[];
  selectedItem?: VoiceSearchItem;
  searchUnavailableReason?: string;
}

export interface AiVoiceResponse {
  mode: 'demo' | 'live';
  provider: string;
  spokenText: string;
  transcriptText: string;
  topic: string;
  language: AiLanguage;
  languageCode: string;
  detectedMixedStyle?: 'malayalam-english' | 'hindi-english' | null;
  intent: VoiceModeIntent;
  routedCategory?: string;
  style: VoiceExplanationStyle;
  lessonStep?: number;
  lessonTotalSteps?: number;
  quizQuestion?: string;
  quizAnswerFeedback?: 'correct' | 'close' | 'review';
  shouldTriggerDiscovery?: 'video' | 'book' | 'all' | null;
  discoveryQuery?: string;
  shouldBookmark?: boolean;
  bookmarkExcerpt?: string;
  suggestedFollowUps: string[];
  generatedAt: string;
  model?: string;
  fallbackUsed?: boolean;
  attemptCount?: number;
}


