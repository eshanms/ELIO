import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ElioProvider } from '../../context/ElioContext.tsx';
import { ThemeProvider } from '../../context/ThemeContext.tsx';
import type {
  AcademicResearchPaper,
  EducationalVideo,
  KnowledgeExploreResponse,
  KnowledgeSearchItem,
  KnowledgeTopicOverview,
  LearningResource,
  NewsStory,
} from '../../types/elio.ts';
import { ExplorePage } from '../../pages/ExplorePage.tsx';
import { LandingPage } from '../../pages/LandingPage.tsx';
import { ListenPage } from '../../pages/ListenPage.tsx';
import { NewsPage } from '../../pages/NewsPage.tsx';
import {
  aiExplainToAudioBriefing,
  aiSummaryToAudioBriefing,
  newsToAudioBriefing,
  resourceToAudioBriefing,
  videoToAudioBriefing,
} from '../../utils/audioAdapter.ts';
import {
  researchPaperToAiContext,
  videoToAiContext,
} from '../../utils/aiContextAdapter.ts';
import { AiAssistantModal } from '../AiAssistantModal.tsx';
import { DetailReaderModal } from '../DetailReaderModal.tsx';
import { EmptyState } from '../EmptyState.tsx';
import { KnowledgeTopicCard } from '../KnowledgeTopicCard.tsx';
import { KnowledgeTopicModal, topicToAudioBriefing } from '../KnowledgeTopicModal.tsx';
import { KnowledgeTreeVisual } from '../KnowledgeTreeVisual.tsx';
import { LoadingState } from '../LoadingState.tsx';
import { MobileBottomNavigation } from '../MobileBottomNavigation.tsx';
import { NewsCard } from '../NewsCard.tsx';
import { ResearchPaperCard } from '../ResearchPaperCard.tsx';
import { ResearchPaperModal } from '../ResearchPaperModal.tsx';
import { ResourceCard } from '../ResourceCard.tsx';
import { VideoDetailModal } from '../VideoDetailModal.tsx';
import { VideoResourceCard } from '../VideoResourceCard.tsx';
import { VoiceMode } from '../VoiceMode.tsx';

describe('UI Components — Loading, Empty, Live RSS, Demo & Wikipedia Knowledge', () => {
  it('renders accessible LoadingState skeleton cards', () => {
    const html = renderToStaticMarkup(<LoadingState count={3} label="Searching live RSS feeds" />);
    expect(html).toContain('role="status"');
    expect(html).toContain('Searching live RSS feeds');
  });

  it('renders EmptyState with title, description, and action button', () => {
    const html = renderToStaticMarkup(
      <EmptyState
        title="No matching live articles found"
        description="Try broadening your keywords."
        actionLabel="Reset filters"
        onAction={() => undefined}
      />
    );
    expect(html).toContain('No matching live articles found');
    expect(html).toContain('Try broadening your keywords.');
    expect(html).toContain('Reset filters');
  });

  it('renders ResourceCard for a live RSS item without fabricating missing metadata', () => {
    const liveResource: LearningResource = {
      id: 'rss-test-1',
      title: 'Sodium-Ion Grid Storage Advances',
      description: 'New cathode chemistry cuts manufacturing cost.',
      summary: 'New cathode chemistry cuts manufacturing cost.',
      keyTakeaways: [],
      source: 'MIT News',
      sourceId: 'mit-news',
      author: '',
      type: 'Research',
      topic: 'Energy',
      publishedLabel: 'Nov 28, 2026',
      publishedAt: '2026-11-28T10:00:00.000Z',
      url: 'https://news.mit.edu/sodium-ion',
      isDemo: false,
      isLive: true,
      visualMotif: 'wave',
    };

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <ResourceCard resource={liveResource} />
        </ElioProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Sodium-Ion Grid Storage Advances');
    expect(html).toContain('Live RSS');
    expect(html).toContain('MIT News');
    expect(html).toContain('Nov 28, 2026');
    expect(html).toContain('https://news.mit.edu/sodium-ion');
    expect(html).not.toContain('Demo sample');
  });

  it('distinguishes Live news from Sample story in NewsCard', () => {
    const liveStory: NewsStory = {
      id: 'rss-news-1',
      headline: 'Deep-Sea Observatories Begin Continuous Telemetry',
      description: 'Fiber cables now stream ocean temperature metrics.',
      briefingText: 'Fiber cables now stream ocean temperature metrics.',
      source: 'Nature Briefing',
      publishedDate: 'Nov 28, 2026',
      category: 'Science',
      url: 'https://nature.com/deep-sea',
      isSample: false,
      isLive: true,
    };

    const sampleStory: NewsStory = {
      id: 'sample-1',
      headline: 'Sample story: Grid Architecture',
      description: 'Sample reference story.',
      briefingText: 'Sample reference story.',
      source: 'ELIO Editorial Desk',
      publishedDate: 'Sample Archive',
      category: 'Environment',
      isSample: true,
      isLive: false,
    };

    const liveHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <NewsCard story={liveStory} />
        </ElioProvider>
      </MemoryRouter>
    );
    const sampleHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <NewsCard story={sampleStory} />
        </ElioProvider>
      </MemoryRouter>
    );

    expect(liveHtml).toContain('Live news');
    expect(liveHtml).toContain('Nature Briefing');
    expect(liveHtml).toContain('https://nature.com/deep-sea');

    expect(sampleHtml).toContain('Sample story');
    expect(sampleHtml).toContain('ELIO Editorial Desk');
  });

  it('renders KnowledgeTopicCard clearly as a Wikipedia Knowledge Topic without missing thumbnail failure', () => {
    const item: KnowledgeSearchItem = {
      id: 'wiki-42',
      pageId: 42,
      title: 'Black hole',
      description: 'Region of spacetime where gravity is strong',
      summary: 'A black hole is a region of spacetime where gravity is so strong nothing can escape.',
      url: 'https://en.wikipedia.org/wiki/Black_hole',
      source: 'Wikipedia',
      isLive: true,
    };

    const html = renderToStaticMarkup(
      <KnowledgeTopicCard item={item} onExplore={() => undefined} />
    );

    expect(html).toContain('Knowledge Topic');
    expect(html).toContain('Wikipedia');
    expect(html).toContain('Black hole');
    expect(html).toContain('Explore topic');
    expect(html).not.toContain('<img');
  });

  it('renders KnowledgeTopicModal with breadcrumbs, summary, related concepts, and Listen adapter', () => {
    const topic: KnowledgeTopicOverview = {
      id: 'wiki-1164',
      pageId: 1164,
      title: 'Neural network',
      description: 'Model inspired by biological brains',
      summary: 'Artificial neural networks learn patterns from examples.',
      availability: 'available',
      url: 'https://en.wikipedia.org/wiki/Neural_network',
      source: 'Wikipedia',
      language: 'en',
      isLive: true,
    };

    const data: KnowledgeExploreResponse = {
      mode: 'live',
      topic,
      related: [
        {
          title: 'Deep learning',
          description: 'Subset of machine learning based on neural networks',
          url: 'https://en.wikipedia.org/wiki/Deep_learning',
        },
      ],
      cached: false,
      fetchedAt: '2026-11-29T10:00:00Z',
    };

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <KnowledgeTopicModal
            isOpen
            trail={['Artificial intelligence', 'Neural network']}
            activeTitle="Neural network"
            isLoading={false}
            error={null}
            data={data}
            onClose={() => undefined}
            onSelectTopic={() => undefined}
            onNavigateTrail={() => undefined}
            onRetry={() => undefined}
            onSearchResources={() => undefined}
          />
        </ElioProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Artificial intelligence');
    expect(html).toContain('Neural network');
    expect(html).toContain('Read more on Wikipedia');
    expect(html).toContain('Open in Listen');
    expect(html).toContain('Deep learning');

    const briefing = topicToAudioBriefing(topic);
    expect(briefing.title).toBe('Neural network');
    expect(briefing.transcriptPreview).toBe(topic.summary);
    expect(briefing.isDemo).toBe(false);
    expect(briefing.sourceUrl).toBe(topic.url);
    expect(briefing.spokenTextKind).toBe('Wikipedia Summary');
  });

  it('renders ListenPage cleanly with unsupported fallback when speechSynthesis is absent', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <ListenPage />
        </ElioProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Listen &amp; Learn');
    expect(html).toContain('Native speech synthesis is unavailable in this browser');
    expect(html).toContain('Audio Learning Briefings');
    expect(html).toContain('Listening History');
    expect(html).toContain('Stop');
    expect(html).not.toContain('Simulated');
  });

  it('renders ListenPage speech controls, speed selector, language selector, and voice selector when Web Speech API is present', () => {
    const originalWindow = (globalThis as { window?: unknown }).window;

    class StubUtterance {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice: unknown = null;
      onstart = null;
      onend = null;
      onerror = null;
      onpause = null;
      onresume = null;
      onboundary = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    (globalThis as { window?: unknown }).window = {
      speechSynthesis: {
        speaking: false,
        pending: false,
        paused: false,
        getVoices: () => [
          {
            voiceURI: 'voice-en',
            name: 'Aria Natural',
            lang: 'en-US',
            default: true,
            localService: true,
          },
        ],
        speak: () => undefined,
        pause: () => undefined,
        resume: () => undefined,
        cancel: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
      SpeechSynthesisUtterance: StubUtterance,
    };

    try {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <ElioProvider>
            <ListenPage />
          </ElioProvider>
        </MemoryRouter>
      );

      expect(html).not.toContain('Native speech synthesis is unavailable in this browser');
      expect(html).toContain('Playback speed');
      expect(html).toContain('aria-label="Speech language"');
      expect(html).toContain('aria-label="Speech voice"');
      expect(html).toContain('Aria Natural (en-US)');
      expect(html).toContain('1.5x');
      expect(html).toContain('Play');
      expect(html).toContain('Stop');
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });

  it('maps resource and news items to AudioBriefing transparently without fabricating missing text', () => {
    const resource: LearningResource = {
      id: 'rss-audio-1',
      title: 'Grid Storage Breakthrough',
      description: 'Short publisher description.',
      summary: '',
      keyTakeaways: [],
      source: 'MIT News',
      author: '',
      type: 'Article',
      topic: 'Energy',
      publishedLabel: 'Nov 29, 2026',
      isDemo: false,
      isLive: true,
      visualMotif: 'wave',
      url: 'https://news.mit.edu/grid',
    };

    const resBriefing = resourceToAudioBriefing(resource);
    expect(resBriefing.transcriptPreview).toBe('Short publisher description.');
    expect(resBriefing.spokenTextKind).toBe('Available Description');
    expect(resBriefing.sourceName).toBe('MIT News');

    const emptyTopic: KnowledgeTopicOverview = {
      id: 'wiki-empty',
      pageId: 99,
      title: 'Empty Topic',
      description: '',
      summary: '',
      availability: 'available',
      url: 'https://en.wikipedia.org/wiki/Empty_Topic',
      source: 'Wikipedia',
      language: 'en',
      isLive: true,
    };
    const emptyBriefing = topicToAudioBriefing(emptyTopic);
    expect(emptyBriefing.transcriptPreview).toBe('');
    expect(emptyBriefing.spokenTextKind).toBe('No Readable Summary');

    const newsStory: NewsStory = {
      id: 'news-audio-1',
      headline: 'Ocean Robotics Trial',
      description: 'Brief summary.',
      briefingText: 'Autonomous floats mapped deep currents in the Indian Ocean.',
      source: 'Nature Briefing',
      publishedDate: 'Nov 29, 2026',
      category: 'Science',
      isSample: false,
      isLive: true,
      url: 'https://nature.com/ocean',
    };
    const newsBriefing = newsToAudioBriefing(newsStory);
    expect(newsBriefing.title).toBe('Ocean Robotics Trial');
    expect(newsBriefing.transcriptPreview).toBe(newsStory.briefingText);
    expect(newsBriefing.spokenTextKind).toBe('Available News Excerpt');

    // Verify DetailReaderModal mounts cleanly with no active reader
    const closedModalHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <DetailReaderModal />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(closedModalHtml).toBe('');
  });

  it('renders ResearchPaperCard and ResearchPaperModal with honest metadata availability and Listen/Save controls', () => {
    const oaPaper: AcademicResearchPaper = {
      id: 'paper-doi-1',
      title: 'Transformer Models for Coastal Flood Forecasting',
      authors: ['Ananya Rao', 'Marco Bellini', 'Lin Wei', 'Samir Kulkarni'],
      publicationYear: 2025,
      publishedDate: '2025-03-10',
      journal: 'Hydrology Research',
      publisher: 'IWA Publishing',
      abstract: 'Attention architectures improve 72-hour coastal surge forecasting.',
      doi: '10.2166/nh.2025.012',
      url: 'https://doi.org/10.2166/nh.2025.012',
      provider: 'openalex',
      providers: ['openalex', 'crossref'],
      providerLabel: 'OpenAlex · Crossref',
      openAccess: true,
      openAccessUrl: 'https://repository.example.org/coastal-flood.pdf',
      citationCount: 34,
      workType: 'article',
      topics: ['Hydrology', 'Deep learning'],
      metadataAvailability: 'full_text',
    };

    const metadataOnlyPaper: AcademicResearchPaper = {
      id: 'paper-cr-2',
      title: 'Longitudinal Cohort Study on Urban Heat Islands',
      authors: [],
      publicationYear: 2023,
      journal: 'Urban Climate',
      doi: '10.1016/j.uclim.2023.10001',
      url: 'https://doi.org/10.1016/j.uclim.2023.10001',
      provider: 'crossref',
      providers: ['crossref'],
      providerLabel: 'Crossref',
      openAccess: false,
      topics: [],
      metadataAvailability: 'metadata_only',
    };

    const cardHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <ResearchPaperCard paper={oaPaper} onOpenDetails={() => undefined} />
        </ElioProvider>
      </MemoryRouter>
    );

    expect(cardHtml).toContain('Academic Research');
    expect(cardHtml).toContain('Transformer Models for Coastal Flood Forecasting');
    expect(cardHtml).toContain('Ananya Rao, Marco Bellini, Lin Wei et al.');
    expect(cardHtml).toContain('Open access');
    expect(cardHtml).toContain('DOI: 10.2166/nh.2025.012');
    expect(cardHtml).toContain('Listen');

    const modalFullHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <ResearchPaperModal paper={oaPaper} onClose={() => undefined} />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(modalFullHtml).toContain('Full-text link available');
    expect(modalFullHtml).toContain('Open Access Full Text');
    expect(modalFullHtml).toContain('Listen to Abstract');
    expect(modalFullHtml).toContain('34 citations');
    expect(modalFullHtml).toContain('Hydrology · Deep learning');

    const modalMetaOnlyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <ResearchPaperModal paper={metadataOnlyPaper} onClose={() => undefined} />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(modalMetaOnlyHtml).toContain('Metadata only');
    expect(modalMetaOnlyHtml).toContain('Authors not listed in scholarly metadata');
    expect(modalMetaOnlyHtml).toContain('Listen to Metadata');
    expect(modalMetaOnlyHtml).not.toContain('Open Access Full Text');
  });

  it('renders ExplorePage with separated Academic Research section alongside Wikipedia and RSS feeds', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/explore']}>
        <ElioProvider>
          <ExplorePage />
        </ElioProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Knowledge Discovery · Wikipedia');
    expect(html).toContain('Academic Research');
    expect(html).toContain('Research Artificial intelligence');
    expect(html).toContain('Educational Videos');
    expect(html).toContain('Quantum Computing');
    expect(html).toContain('Articles, Research &amp; News Feeds');
    expect(html).toContain('Demo Learning Archive (Sample Dataset)');
  });

  it('renders VideoResourceCard, VideoDetailModal (embeddable vs restricted), and videoToAudioBriefing transparently', () => {
    const embeddableVideo: EducationalVideo = {
      id: 'yt-vid12345678',
      videoId: 'vid12345678',
      title: 'Linear Algebra Essence: Vectors and Span',
      description: 'Visual geometric intuition behind linear combinations and span.',
      thumbnail: 'https://i.ytimg.com/vi/vid12345678/hqdefault.jpg',
      channelTitle: '3Blue1Brown',
      publishedAt: '2024-08-12T00:00:00Z',
      duration: '14:22',
      durationSeconds: 862,
      videoUrl: 'https://www.youtube.com/watch?v=vid12345678',
      embedUrl: 'https://www.youtube-nocookie.com/embed/vid12345678',
      embeddable: true,
      source: 'youtube',
      sourceLabel: 'YouTube',
      resourceType: 'Explainer',
      topic: 'Mathematics',
      isLive: true,
      isDemo: false,
    };

    const restrictedVideo: EducationalVideo = {
      id: 'yt-res98765432',
      videoId: 'res98765432',
      title: 'CERN Quantum Lecture',
      description: '',
      channelTitle: 'CERN Lectures',
      videoUrl: 'https://www.youtube.com/watch?v=res98765432',
      embeddable: false,
      source: 'youtube',
      sourceLabel: 'YouTube',
      resourceType: 'Lecture',
      isLive: true,
      isDemo: false,
    };

    const cardHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <VideoResourceCard video={embeddableVideo} onOpenDetails={() => undefined} />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(cardHtml).toContain('Linear Algebra Essence: Vectors and Span');
    expect(cardHtml).toContain('3Blue1Brown');
    expect(cardHtml).toContain('14:22');
    expect(cardHtml).toContain('Add Linear Algebra Essence: Vectors and Span to Listen queue');

    const embedModalHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <VideoDetailModal video={embeddableVideo} onClose={() => undefined} />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(embedModalHtml).toContain('<iframe');
    expect(embedModalHtml).toContain('https://www.youtube-nocookie.com/embed/vid12345678');
    expect(embedModalHtml).toContain('Transcript Unavailable');
    expect(embedModalHtml).toContain('Add to Listen Queue');

    const restrictedModalHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <VideoDetailModal video={restrictedVideo} onClose={() => undefined} />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(restrictedModalHtml).not.toContain('<iframe');
    expect(restrictedModalHtml).toContain('Watch on YouTube');
    expect(restrictedModalHtml).toContain('Embedded playback is restricted for this video');

    const briefing = videoToAudioBriefing(embeddableVideo);
    expect(briefing.title).toBe('Linear Algebra Essence: Vectors and Span');
    expect(briefing.spokenTextKind).toBe('Reading video title & description');
    expect(briefing.transcriptPreview).toContain('3Blue1Brown');
    expect(briefing.transcriptPreview).toContain('Visual geometric intuition');
  });

  it('renders contextual AI learning actions inside modals and renders AiAssistantModal with levels & TTS adapters', () => {
    const paper: AcademicResearchPaper = {
      id: 'paper-ai-1',
      title: 'Attention Mechanisms in Climate Models',
      authors: ['S. Iyer'],
      publicationYear: 2025,
      journal: 'Climate Informatics',
      abstract: 'Self-attention improves seasonal precipitation prediction.',
      provider: 'openalex',
      providers: ['openalex'],
      providerLabel: 'OpenAlex',
      openAccess: false,
      topics: ['Climate modeling'],
      metadataAvailability: 'abstract',
    };

    const paperModalHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <ResearchPaperModal paper={paper} onClose={() => undefined} />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(paperModalHtml).toContain('AI Learning Assistant');
    expect(paperModalHtml).toContain('Explain this');
    expect(paperModalHtml).toContain('Summarize this');
    expect(paperModalHtml).toContain('Key takeaways');
    expect(paperModalHtml).toContain('Ask a question');

    const aiModalHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <AiAssistantModal
            targetOverride={{
              topic: 'Climate modeling',
              action: 'explain',
              level: 'Beginner',
              resource: researchPaperToAiContext(paper),
            }}
            onCloseOverride={() => undefined}
          />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(aiModalHtml).toContain('AI Learning Assistant');
    expect(aiModalHtml).toContain('Attention Mechanisms in Climate Models');
    expect(aiModalHtml).toContain('aria-label="Response language"');
    expect(aiModalHtml).toContain('English');
    expect(aiModalHtml).toContain('Malayalam (മലയാളം)');
    expect(aiModalHtml).toContain('Hindi (हिन्दी)');
    expect(aiModalHtml).toContain('Tamil (தமிழ்)');
    expect(aiModalHtml).toContain('Telugu (తెలుగు)');
    expect(aiModalHtml).toContain('Kannada (ಕನ್ನಡ)');
    expect(aiModalHtml).toContain('Bengali (বাংলা)');
    expect(aiModalHtml).toContain('Spanish (Español)');
    expect(aiModalHtml).toContain('French (Français)');
    expect(aiModalHtml).toContain('Arabic (العربية)');
    expect(aiModalHtml).toContain('Beginner');
    expect(aiModalHtml).toContain('Intermediate');
    expect(aiModalHtml).toContain('Advanced');
    expect(aiModalHtml).toContain('Summarize');
    expect(aiModalHtml).toContain('Ask a follow-up question');

    const emptyAiHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ElioProvider>
          <AiAssistantModal
            targetOverride={{ topic: '', action: 'explain', level: 'Beginner' }}
            onCloseOverride={() => undefined}
          />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(emptyAiHtml).toContain('What would you like to understand?');

    const videoCtx = videoToAiContext({
      id: 'yt-12345678901',
      videoId: '12345678901',
      title: 'Intro to Transformers',
      description: 'Visual explanation of attention.',
      channelTitle: 'DeepEdu',
      videoUrl: 'https://www.youtube.com/watch?v=12345678901',
      embeddable: true,
      source: 'youtube',
      sourceLabel: 'YouTube',
      resourceType: 'Explainer',
      isLive: true,
    });
    expect(videoCtx.contentAvailability).toBe('description');

    const explainAudio = aiExplainToAudioBriefing({
      mode: 'demo',
      provider: 'demo',
      aiGenerated: true,
      label: 'AI-Generated Explanation · Demo Mode',
      topic: 'Transformers',
      level: 'Beginner',
      language: 'Malayalam',
      languageCode: 'ml-IN',
      headline: 'Transformers (Beginner Guide)',
      explanation: 'Transformers compare relationships across tokens.',
      keyPoints: ['Attention connects distant words.'],
      suggestedFollowUps: [],
      generatedAt: '2026-11-29T00:00:00Z',
    });
    expect(explainAudio.transcriptPreview).toContain('Transformers compare relationships');
    expect(explainAudio.spokenTextKind).toBe('AI-Generated Beginner Explanation (Malayalam · Demo Mode)');
    expect(explainAudio.subtitle).toContain('Malayalam');

    const summaryAudio = aiSummaryToAudioBriefing({
      mode: 'live',
      provider: 'gemini',
      aiGenerated: true,
      label: 'AI-Generated Summary · Gemini',
      title: 'Attention Mechanisms',
      language: 'English',
      languageCode: 'en-US',
      summary: 'Self-attention improves forecasting.',
      keyTakeaways: ['Captures long-range signals.'],
      contentAvailability: 'abstract',
      contentNotice: 'Based only on the scholarly abstract.',
      suggestedFollowUps: [],
      generatedAt: '2026-11-29T00:00:00Z',
    });
    expect(summaryAudio.transcriptPreview).toContain('Captures long-range signals.');
    expect(summaryAudio.spokenTextKind).toBe('AI-Generated Summary (English)');
  });

  it('renders VoiceMode with ambient orb, voice controls, multilingual presets, and honest speech fallback', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/voice?topic=Quantum+Optics']}>
        <ElioProvider>
          <VoiceMode initialTopic="Quantum Optics" />
        </ElioProvider>
      </MemoryRouter>
    );

    expect(html).toContain('aria-label="ELIO Voice Mode"');
    expect(html).toContain('Quantum Optics');
    expect(html).toContain('Ready to talk');
    expect(html).toContain('aria-label="Start talking to ELIO"');
    expect(html).toContain('aria-label="Voice conversation language"');
    expect(html).toContain('English');
    expect(html).toContain('Malayalam (മലയാളം)');
    expect(html).toContain('Hindi (हिन्दी)');
    expect(html).toContain('Malayalam-English');
    expect(html).toContain('Hindi-English');
    expect(html).toContain('aria-label="Pause conversation"');
    expect(html).toContain('aria-label="Stop current voice output"');
    expect(html).toContain('aria-label="Bookmark current voice insight"');
    expect(html).toContain('aria-label="Toggle hands-free continuous listening"');
    expect(html).toContain('Microphone speech recognition is unavailable in this browser');
    expect(html).toContain('placeholder="Ask ELIO or dictate with Wispr Flow..."');
  });

  it('renders upgraded voice-first LandingPage with Tree of Knowledge, Talk to ELIO CTA, and Explore Knowledge CTA', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/landing']}>
        <ThemeProvider>
          <ElioProvider>
            <LandingPage />
          </ElioProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Knowledge, at the speed of conversation.');
    expect(html).toContain(
      'Explore ideas, discover research, understand the world and learn naturally — simply by talking to ELIO.'
    );
    expect(html).toContain('Talk to ELIO');
    expect(html).toContain('href="/voice"');
    expect(html).toContain('Explore Knowledge');
    expect(html).toContain('href="/explore"');
    expect(html).toContain('Tree of Knowledge');
    expect(html).toContain('Ask Naturally. ELIO Routes Across Every Source.');
    expect(html).toContain('One Voice for Everything');
    expect(html).toContain('Conversational Learning');
    expect(html).toContain('Hands-Free Experience');
    expect(html).toContain('Grounded Sources &amp; Server-Side Credentials by Design');
    expect(html).toContain('Ready to explore the Tree of Knowledge?');
  });

  it('renders MobileBottomNavigation with Home | Explore | central Voice | News | Library tabs', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/']}>
        <ElioProvider>
          <MobileBottomNavigation />
        </ElioProvider>
      </MemoryRouter>
    );

    expect(html).toContain('aria-label="Mobile bottom navigation"');
    expect(html).toContain('Home');
    expect(html).toContain('Explore');
    expect(html).toContain('aria-label="Talk to ELIO Voice Mode"');
    expect(html).toContain('href="/voice"');
    expect(html).toContain('News');
    expect(html).toContain('Library');
  });

  it('renders KnowledgeTreeVisual SVG fallback and NewsPage URL query hydration cleanly', () => {
    const treeHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ThemeProvider>
          <KnowledgeTreeVisual />
        </ThemeProvider>
      </MemoryRouter>
    );
    expect(treeHtml).toContain('Tree of Knowledge');
    expect(treeHtml).toContain('Conversations');
    expect(treeHtml).toContain('Research');
    expect(treeHtml).toContain('Books');

    const newsHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/news?q=fusion+energy']}>
        <ElioProvider>
          <NewsPage />
        </ElioProvider>
      </MemoryRouter>
    );
    expect(newsHtml).toContain('Editorial News Desk');
    expect(newsHtml).toContain('value="fusion energy"');
  });
});

