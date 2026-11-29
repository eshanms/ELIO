import {
  ArrowRight,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Compass,
  FileText,
  Globe2,
  Headphones,
  Library,
  Newspaper,
  Play,
  Search,
  Sparkles,
  Video,
  Volume2,
} from 'lucide-react';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ElioLogo } from '../components/ElioLogo.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';

export function LandingPage() {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#141916] text-[#242822] dark:text-[#F1F3EF] flex flex-col transition-colors duration-200">
      {/* 1. Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#FAF8F3]/90 dark:bg-[#141916]/90 backdrop-blur-md border-b border-[#E5E3DA] dark:border-[#344239]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Wordmark */}
          <Link
            to="/landing"
            className="inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] rounded-lg shrink-0"
            aria-label="ELIO Landing Home"
          >
            <ElioLogo />
          </Link>

          {/* Zone 2: 4–5 single-line clean text links */}
          <nav
            aria-label="Landing page navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#777970] dark:text-[#B0B9B1]"
          >
            <a
              href="#discover-knowledge"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Discover
            </a>
            <a
              href="#academic-research"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Research
            </a>
            <a
              href="#ai-learning"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              AI Assistant
            </a>
            <a
              href="#listen-learn"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Audio
            </a>
            <a
              href="#explore-categories"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Categories
            </a>
          </nav>

          {/* Zone 3: Theme Toggle + 1 Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle compact />
            <Link
              to="/explore"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916] text-sm font-semibold hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2 shadow-xs whitespace-nowrap"
            >
              <span>Start Exploring</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* HERO SECTION */}
        <section
          aria-labelledby="hero-heading"
          className="relative py-12 sm:py-20 lg:py-24 border-b border-[#E5E3DA] dark:border-[#344239]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                  <span>Voice-First Knowledge Discovery</span>
                  <span aria-hidden="true">·</span>
                  <span>Open Educational Web</span>
                </div>

                <h1
                  id="hero-heading"
                  className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#242822] dark:text-[#F1F3EF] leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  Explore anything.{' '}
                  <span className="italic font-normal text-[#23483C] dark:text-[#A8C9B1]">
                    Understand everything.
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-[#777970] dark:text-[#B0B9B1] leading-relaxed max-w-xl">
                  ELIO brings the world’s trusted knowledge into a single calm, voice-first learning
                  space. Discover curated publisher news, Wikipedia concepts, peer-reviewed research
                  papers, educational videos, and Google Books—powered by multi-level AI explanations
                  and real audible browser speech.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    to="/explore"
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916] text-sm font-semibold hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2 shadow-xs"
                  >
                    <span>Start Exploring</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                  <a
                    href="#discover-knowledge"
                    className="min-h-[48px] px-5 py-3 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] text-sm font-medium hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors inline-flex items-center gap-2"
                  >
                    <span>Discover ELIO</span>
                  </a>
                </div>

                {/* Subdued proof strip */}
                <div className="pt-6 border-t border-[#E5E3DA]/80 dark:border-[#344239]/80 flex flex-wrap items-center gap-y-2 gap-x-6 text-xs text-[#777970] dark:text-[#B0B9B1]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" />
                    <span>Real Browser SpeechSynthesis</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" />
                    <span>10 Language Translations</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" />
                    <span>Local SQLite Persistence</span>
                  </span>
                </div>
              </div>

              {/* Hero Image Container with zero-broken-image policy */}
              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden border border-[#E5E3DA] dark:border-[#344239] shadow-md bg-[#FAF8F3] dark:bg-[#1D2520] aspect-[16/10] sm:aspect-[16/9] lg:aspect-[4/3] flex items-center justify-center">
                  {!imageError && (
                    <img
                      src="/src/assets/images/landing_hero_editorial_1795967773226.jpg"
                      alt="Warm editorial illustration of knowledge discovery, archival books, soundwaves, and scientific charts"
                      className={`w-full h-full object-cover transition-opacity duration-300 ${
                        imageLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                      referrerPolicy="no-referrer"
                      onLoad={() => setImageLoaded(true)}
                      onError={() => setImageError(true)}
                    />
                  )}

                  {/* Styled fallback container */}
                  {(!imageLoaded || imageError) && (
                    <div className="absolute inset-0 bg-gradient-to-br from-[#E5EEE7] via-[#FAF8F3] to-[#E5E3DA] dark:from-[#1D2520] dark:via-[#141916] dark:to-[#26312A] p-6 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono tracking-wider uppercase text-[#547D68] dark:text-[#8EB79A]">
                          Archival Knowledge Core
                        </span>
                        <Compass className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                      </div>
                      <div className="space-y-2">
                        <p className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                          Curated Academic & Media Discovery
                        </p>
                        <p className="text-xs text-[#777970] dark:text-[#B0B9B1]">
                          Synthesizing Wikipedia, OpenAlex, Semantic Scholar, and Google Books with
                          real speech playback.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 1. DISCOVER KNOWLEDGE */}
        <section
          id="discover-knowledge"
          aria-labelledby="discover-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520]/50"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                01. Curated Discovery
              </span>
              <h2
                id="discover-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Discover Knowledge Across Verified Reputable Sources
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                Break out of algorithmic echo chambers. ELIO queries multi-stream RSS feeds from
                prestigious publishers like BBC News, MIT Technology Review, Ars Technica, and Nature,
                alongside structured Wikipedia concept graphs.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Newspaper className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Live Publisher Feeds
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Real-time reporting from trusted scientific and cultural desks, organized by topic
                  with transparent attribution and publisher source links.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Globe2 className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Wikipedia Topic Graphs
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Deep concept overviews with interactive related knowledge trails that help you
                  wander through connected ideas seamlessly.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Search className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Unified Multi-Index Search
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  One single search query simultaneously scans encyclopedias, scholarly preprints,
                  open books, video lectures, and archival audio recordings.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. RESEARCH WITHOUT LIMITS */}
        <section
          id="academic-research"
          aria-labelledby="research-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                02. Scholarly Ingestion
              </span>
              <h2
                id="research-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Research Without Limits: Papers, Books & Archives
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                Scholarly databases should not require a PhD to navigate. ELIO connects directly to
                the OpenAlex 250M+ paper graph, Crossref DOI registry, Semantic Scholar citations,
                Google Books, and Internet Archive.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="p-5 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2">
                <div className="text-xs font-mono uppercase text-[#547D68] dark:text-[#8EB79A]">
                  OpenAlex & Crossref
                </div>
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Peer-Reviewed Papers
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Search millions of open-access studies with reconstructed abstracts, authors, and
                  direct DOI resolution links.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2">
                <div className="text-xs font-mono uppercase text-[#547D68] dark:text-[#8EB79A]">
                  Semantic Scholar
                </div>
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Citation Graphs
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Inspect influential citations, paper fields, and publication venues to evaluate
                  evidence quality rapidly.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2">
                <div className="text-xs font-mono uppercase text-[#547D68] dark:text-[#8EB79A]">
                  Google Books API
                </div>
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Books & Monographs
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Discover foundational textbooks and literature with ISBN references, page counts,
                  and publisher metadata.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2">
                <div className="text-xs font-mono uppercase text-[#547D68] dark:text-[#8EB79A]">
                  Internet Archive
                </div>
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Historical Archives
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Explore open manuscripts, historic field audio recordings, and digitized media
                  collections preserved for public access.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. LEARN WITH AI */}
        <section
          id="ai-learning"
          aria-labelledby="ai-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520]/50"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                03. Conceptual Understanding
              </span>
              <h2
                id="ai-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Learn With AI: Multi-Level Clarity & 10 Languages
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                Stuck on complex terminology? The built-in AI Learning Assistant uses Gemini with
                automatic multi-model failover to provide beginner analogies, intermediate mechanics,
                or advanced scholarly depth.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Tailored Difficulty Levels
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Switch instantly between Beginner (everyday analogies), Intermediate (practical
                  mechanics), and Advanced (formal models & primary literature debates).
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] flex items-center justify-center">
                  <Globe2 className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  10 Native Languages
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Learn in English, Malayalam, Hindi, Tamil, Telugu, Kannada, Bengali, Spanish, French,
                  or Arabic with complete RTL support and technical terms retained in context.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Grounded Summarization
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Generate concise takeaways strictly grounded in provided paper abstracts or news
                  excerpts with honest source boundaries.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. LISTEN AND LEARN */}
        <section
          id="listen-learn"
          aria-labelledby="listen-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                04. Voice-First Delivery
              </span>
              <h2
                id="listen-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Listen and Learn: Real Audible Speech
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                ELIO does not fake audio playback with silent visual bars. Every article, briefing, and
                AI explanation connects directly to the real browser SpeechSynthesis engine with
                speed control and custom voice selection.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Volume2 className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Browser Speech Engine
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Real audible text-to-speech utilizing your device’s native voices without server-side
                  latency, network costs, or third-party tracking.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Headphones className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Queue & Continuous Play
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Queue articles, news briefings, and study notes into an continuous learning
                  playlist that advances automatically as you listen.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Play className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Speed & Voice Controls
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Fine-tune speech rate from 0.75× to 1.75× and filter native system voices by
                  accent and language preference.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. YOUR PERSONAL LIBRARY */}
        <section
          id="personal-library"
          aria-labelledby="library-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520]/50"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                05. Quiet Persistence
              </span>
              <h2
                id="library-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Your Personal Library: Saved & Organized
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                Save papers, news stories, books, videos, and articles to your private workspace.
                All bookmarks, custom collections, and recent reading history are persisted in SQLite.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Bookmark className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  One-Tap Bookmarking
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Save any discovery item instantly. Full resource snapshots are stored locally so
                  your bookmarks remain readable even if external feeds update.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Library className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Custom Collections
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Group cross-discipline resources into focused inquiry projects like “Ocean
                  Dynamics”, “Quantum Algorithms”, or “Clean Energy Storage”.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <BookOpen className="w-6 h-6 text-[#23483C] dark:text-[#A8C9B1]" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Integrated Reader View
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Distraction-free reading drawer with text size scaling, full-source links, and
                  one-click Listen integration.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 6. EXPLORE EVERYTHING */}
        <section
          id="explore-categories"
          aria-labelledby="categories-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                06. Resource Formats
              </span>
              <h2
                id="categories-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Explore Everything in One Cohesive Workspace
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                Whether you learn best through reading journal articles, watching university lectures,
                or listening to audio briefings, ELIO balances every medium evenly.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { icon: Newspaper, label: 'Publisher News', count: 'BBC, MIT, Nature' },
                { icon: Globe2, label: 'Encyclopedias', count: 'Wikipedia Graphs' },
                { icon: FileText, label: 'Academic Papers', count: 'OpenAlex & Crossref' },
                { icon: BookOpen, label: 'Books', count: 'Google Books' },
                { icon: Video, label: 'Lectures & Videos', count: 'Educational YouTube' },
                { icon: Headphones, label: 'Audio Briefings', count: 'SpeechSynthesis' },
              ].map(({ icon: Icon, label, count }) => (
                <div
                  key={label}
                  className="p-4 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-center space-y-2 hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
                >
                  <Icon className="w-5 h-5 mx-auto text-[#23483C] dark:text-[#A8C9B1]" />
                  <p className="text-xs font-semibold text-[#242822] dark:text-[#F1F3EF] leading-snug">
                    {label}
                  </p>
                  <p className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">{count}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FINAL CALL TO ACTION */}
        <section
          aria-labelledby="cta-heading"
          className="py-16 sm:py-24 bg-[#E5EEE7]/60 dark:bg-[#1D2520] border-b border-[#E5E3DA] dark:border-[#344239]"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
            <h2
              id="cta-heading"
              className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#242822] dark:text-[#F1F3EF] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Start exploring the world’s trusted knowledge today.
            </h2>
            <p className="text-base text-[#777970] dark:text-[#B0B9B1] max-w-xl mx-auto leading-relaxed">
              No mandatory accounts or API keys required. Dive into live news, scholarly research,
              and educational videos with real audible speech.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/explore"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916] text-sm font-semibold hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2 shadow-xs"
              >
                <span>Launch Explorer</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/listen"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-white dark:bg-[#26312A] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] text-sm font-medium hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors inline-flex items-center gap-2"
              >
                <Headphones className="w-4 h-4 shrink-0 text-[#547D68] dark:text-[#8EB79A]" />
                <span>Listen to Briefings</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET FOOTER */}
      <footer className="py-10 px-4 sm:px-6 lg:px-8 border-t border-[#E5E3DA] dark:border-[#344239] text-xs text-[#777970] dark:text-[#B0B9B1] bg-[#FAF8F3] dark:bg-[#141916]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <ElioLogo />
            <span aria-hidden="true" className="text-[#E5E3DA] dark:text-[#344239]">
              |
            </span>
            <span>Explore anything. Understand everything.</span>
          </div>

          <div className="flex items-center gap-6">
            <Link to="/" className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors">
              App Home
            </Link>
            <Link
              to="/explore"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors"
            >
              Explore
            </Link>
            <Link
              to="/listen"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors"
            >
              Listen
            </Link>
            <Link
              to="/library"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors"
            >
              Library
            </Link>
          </div>

          <div className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">
            <span>© 2026 ELIO · Voice-First Knowledge Discovery</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
