import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Compass,
  Globe2,
  GraduationCap,
  Headphones,
  History,
  Lock,
  Mic,
  Newspaper,
  Play,
  ShieldCheck,
  Sparkles,
  Square,
  Video,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ElioLogo } from '../components/ElioLogo.tsx';
import { KnowledgeTreeVisual } from '../components/KnowledgeTreeVisual.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { useElio } from '../context/ElioContext.tsx';

interface VoiceCommandPreview {
  id: string;
  spokenPrompt: string;
  intentCategory: string;
  actionSummary: string;
  spokenReply: string;
  routeTarget: string;
  routeLabel: string;
}

const VOICE_EXPLORATION_EXAMPLES: readonly VoiceCommandPreview[] = [
  {
    id: 'news',
    spokenPrompt: 'What is the latest news on fusion energy?',
    intentCategory: 'Live News Routing',
    actionSummary: 'Fetches live RSS & Google News stories and reads verified headlines aloud.',
    spokenReply:
      'I retrieved current live news reports on fusion energy from curated science and technology feeds. Say "Read the first result" or "Summarize the first result" to hear the details.',
    routeTarget: '/voice?topic=Fusion+energy',
    routeLabel: 'Try in Voice Mode',
  },
  {
    id: 'research',
    spokenPrompt: 'Find research on spaced repetition',
    intentCategory: 'Scholarly Discovery',
    actionSummary: 'Queries OpenAlex, Crossref, and Semantic Scholar, clearly distinguishing papers from news.',
    spokenReply:
      'Peer-reviewed research on spaced repetition includes memory consolidation studies in OpenAlex and Crossref alongside a Wikipedia overview. Would you like me to summarize the top abstract?',
    routeTarget: '/explore?q=Spaced+repetition&focus=research',
    routeLabel: 'Open Research View',
  },
  {
    id: 'multilingual',
    spokenPrompt: 'Spaced repetition enthanu? Explain in Malayalam-English.',
    intentCategory: 'Mixed-Language Voice',
    actionSummary: 'Switches smoothly across 10 languages plus Malayalam-English and Hindi-English.',
    spokenReply:
      'Spaced repetition means reviewing an idea right before you forget it—for example after 1 day, 3 days, and 1 week—so memory pathways strengthen naturally.',
    routeTarget: '/voice?topic=Spaced+repetition',
    routeLabel: 'Ask in Voice Mode',
  },
  {
    id: 'lesson',
    spokenPrompt: 'Teach me black holes step by step, then quiz me.',
    intentCategory: 'Guided Lesson & Quiz',
    actionSummary: 'Delivers a 4-part interactive audio lesson followed by an oral understanding check.',
    spokenReply:
      'Lesson step 1 of 4: Picture spacetime like a stretched fabric where a collapsed star creates a well so steep that even light cannot climb back out. Say "next part" whenever you are ready.',
    routeTarget: '/voice?topic=Black+holes',
    routeLabel: 'Start Guided Lesson',
  },
];

export function LandingPage() {
  const { speakText, stopAudio, isPlayingAudio, ttsState, voiceStatus } = useElio();
  const [selectedExampleId, setSelectedExampleId] = useState<string>(
    VOICE_EXPLORATION_EXAMPLES[0].id
  );

  const activeExample =
    VOICE_EXPLORATION_EXAMPLES.find((item) => item.id === selectedExampleId) ??
    VOICE_EXPLORATION_EXAMPLES[0];

  const handleToggleSampleSpeech = () => {
    if (isPlayingAudio) {
      stopAudio();
    } else {
      speakText(activeExample.spokenReply, 'en-US');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#141916] text-[#242822] dark:text-[#F1F3EF] flex flex-col transition-colors duration-200">
      {/* Top Bar Contract: 3 zones separated cleanly */}
      <header className="sticky top-0 z-40 bg-[#FAF8F3]/95 dark:bg-[#141916]/95 backdrop-blur-md border-b border-[#E5E3DA] dark:border-[#344239]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/landing"
            className="inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] rounded-lg shrink-0"
            aria-label="ELIO Landing Home"
          >
            <ElioLogo />
          </Link>

          <nav
            aria-label="Landing page navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#777970] dark:text-[#B0B9B1]"
          >
            <a
              href="#voice-exploration"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Voice Exploration
            </a>
            <a
              href="#one-voice"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Knowledge Sources
            </a>
            <a
              href="#conversational-learning"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Learning
            </a>
            <a
              href="#hands-free"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Hands-Free
            </a>
            <a
              href="#privacy-transparency"
              className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle compact />
            <Link
              to="/voice"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916] text-sm font-semibold hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2 shadow-xs whitespace-nowrap"
            >
              <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Talk to ELIO</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 1. HERO SECTION — Tree of Knowledge */}
        <section
          aria-labelledby="hero-heading"
          className="relative py-12 sm:py-20 lg:py-24 border-b border-[#E5E3DA] dark:border-[#344239]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                  ELIO · Voice-First AI Knowledge Companion
                </p>

                <h1
                  id="hero-heading"
                  className="font-serif text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight text-[#242822] dark:text-[#F1F3EF] leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  Knowledge, at the speed of conversation.
                </h1>

                <p className="text-base sm:text-lg text-[#777970] dark:text-[#B0B9B1] leading-relaxed max-w-xl">
                  Explore ideas, discover research, understand the world and learn naturally —
                  simply by talking to ELIO.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    to="/voice"
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916] text-sm font-semibold hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2 shadow-xs whitespace-nowrap"
                  >
                    <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Talk to ELIO</span>
                  </Link>
                  <Link
                    to="/explore"
                    className="min-h-[48px] px-5 py-3 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] text-sm font-medium hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Compass className="w-4 h-4 shrink-0 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                    <span>Explore Knowledge</span>
                  </Link>
                </div>

                <p className="pt-4 border-t border-[#E5E3DA]/80 dark:border-[#344239]/80 text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Live RSS News · OpenAlex &amp; Crossref Research · Wikipedia · Google Books ·
                  YouTube Lectures · Local SQLite Memory
                </p>
              </div>

              <div className="lg:col-span-6">
                <KnowledgeTreeVisual
                  voiceActive={voiceStatus === 'listening' || voiceStatus === 'speaking' || isPlayingAudio}
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. INTERACTIVE VOICE EXPLORATION */}
        <section
          id="voice-exploration"
          aria-labelledby="voice-exploration-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520]/50"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                Voice-Driven Knowledge Navigation
              </p>
              <h2
                id="voice-exploration-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
                style={{ textWrap: 'balance' }}
              >
                Ask Naturally. ELIO Routes Across Every Source.
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                Speak to search live news, pull peer-reviewed papers, find educational videos or
                books, summarize articles aloud, and move seamlessly between sections.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-2.5">
                {VOICE_EXPLORATION_EXAMPLES.map((item) => {
                  const selected = item.id === activeExample.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedExampleId(item.id)}
                      className={`w-full text-left p-4 rounded-xl border transition-colors ${
                        selected
                          ? 'bg-[#E5EEE7] dark:bg-[#26312A] border-[#547D68] dark:border-[#8EB79A]'
                          : 'bg-[#FAF8F3] dark:bg-[#1D2520] border-[#E5E3DA] dark:border-[#344239] hover:border-[#547D68]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                        {item.intentCategory}
                      </span>
                      <p className="mt-1 text-sm font-medium text-[#242822] dark:text-[#F1F3EF]">
                        &ldquo;{item.spokenPrompt}&rdquo;
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7 rounded-2xl bg-[#141916] text-[#F1F3EF] border border-[#344239] p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="space-y-1">
                    <span className="text-xs font-mono uppercase tracking-wider text-[#8EB79A]">
                      {activeExample.intentCategory}
                    </span>
                    <p className="text-xs text-[#B0B9B1]">{activeExample.actionSummary}</p>
                  </div>

                  {ttsState.supported && (
                    <button
                      type="button"
                      onClick={handleToggleSampleSpeech}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#A8C9B1] hover:bg-[#8EB79A] text-[#141916] text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                    >
                      {isPlayingAudio ? (
                        <>
                          <Square className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Stop Voice</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hear Cadence</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <p className="text-base sm:text-lg leading-relaxed text-[#F1F3EF]">
                  {activeExample.spokenReply}
                </p>

                <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
                  <span className="text-xs text-[#E9B965]">
                    Follow-ups supported: &ldquo;Read the first result&rdquo; · &ldquo;Explain in simple words&rdquo;
                  </span>
                  <Link
                    to={activeExample.routeTarget}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <span>{activeExample.routeLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. ONE VOICE FOR EVERYTHING */}
        <section
          id="one-voice"
          aria-labelledby="one-voice-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                One Voice for Everything
              </p>
              <h2
                id="one-voice-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                News, Research, Books, Videos &amp; Encyclopedia Discovery
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                Every branch of ELIO&apos;s knowledge ecosystem responds to direct voice queries
                and stays synchronized if you switch to visual browsing.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  icon: Newspaper,
                  title: 'Live Editorial News',
                  body: 'Search live RSS and Google News feeds by topic, listen to headlines aloud, or inspect full attribution in the News Desk.',
                  to: '/news',
                },
                {
                  icon: GraduationCap,
                  title: 'Academic Research',
                  body: 'Retrieve real scholarly works across OpenAlex, Crossref, and Semantic Scholar with DOIs and open-access links.',
                  to: '/explore?focus=research',
                },
                {
                  icon: BookOpen,
                  title: 'Books & Archives',
                  body: 'Explore Google Books editions alongside open historic media and texts from Internet Archive.',
                  to: '/explore?focus=books',
                },
                {
                  icon: Video,
                  title: 'Educational Videos',
                  body: 'Find university lectures and visual explainers on YouTube without leaving your learning session.',
                  to: '/explore?focus=videos',
                },
                {
                  icon: Globe2,
                  title: 'Wikipedia Concept Graphs',
                  body: 'Follow encyclopedia overviews and connected topics through multi-step concept exploration trails.',
                  to: '/explore?focus=knowledge',
                },
                {
                  icon: Mic,
                  title: 'Voice Navigation Control',
                  body: 'Say "Open News", "Go to my library", "Read the first result", or "Summarize this article" to navigate hands-free.',
                  to: '/voice',
                },
              ].map(({ icon: Icon, title, body, to }) => (
                <Link
                  key={title}
                  to={to}
                  className="group p-6 rounded-2xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                    <ArrowRight
                      className="w-4 h-4 text-[#777970] group-hover:text-[#23483C] dark:group-hover:text-[#A8C9B1] transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                    {title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                    {body}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 4. CONVERSATIONAL LEARNING */}
        <section
          id="conversational-learning"
          aria-labelledby="conversational-learning-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520]/50"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                Conversational Learning
              </p>
              <h2
                id="conversational-learning-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Multilingual Dialogue, Adaptive Depth &amp; Voice Quizzes
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                Move smoothly from plain-language intuition to advanced analysis, test your
                understanding aloud, and converse in ten supported languages.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Sparkles className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Adaptive Explanations
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Say &ldquo;Explain like I am 10&rdquo;, &ldquo;Give me a real-world example&rdquo;,
                  or &ldquo;Go deeper&rdquo; mid-conversation without restarting.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <Globe2 className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  10 Languages + Mixed Modes
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Supports English, Malayalam, Hindi, Tamil, Telugu, Kannada, Bengali, Spanish,
                  French, Arabic, plus natural Malayalam-English and Hindi-English phrasing.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-3">
                <History className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Guided Lessons &amp; Recall Checks
                </h3>
                <p className="text-xs sm:text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Walk through segmented 4-step lessons and answer oral quiz prompts with gentle
                  feedback stored in your local SQLite session history.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. HANDS-FREE EXPERIENCE */}
        <section
          id="hands-free"
          aria-labelledby="hands-free-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                Hands-Free Experience
              </p>
              <h2
                id="hands-free-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Built for Commutes, Walks &amp; Mobile Ergonomics
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                With a central thumb-reachable Voice button on mobile, natural voice interruption,
                pause/resume controls, and real browser SpeechSynthesis, ELIO works eyes-free
                across devices.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2">
                <Volume2 className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Natural Turn-Taking
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Say &ldquo;Pause&rdquo;, &ldquo;Continue&rdquo;, &ldquo;Stop reading&rdquo;,
                  &ldquo;Repeat&rdquo;, or &ldquo;Skip&rdquo; to steer spoken playback seamlessly.
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2">
                <Headphones className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Listen Queue &amp; Bookmarks
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Save spoken insights with &ldquo;Bookmark this&rdquo; or queue articles and
                  research abstracts in ELIO&apos;s Listen player at 0.75x–2x speed.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 6. PRIVACY & TRANSPARENCY */}
        <section
          id="privacy-transparency"
          aria-labelledby="privacy-heading"
          className="py-16 sm:py-20 border-b border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520]/50"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
                Privacy &amp; Transparency
              </p>
              <h2
                id="privacy-heading"
                className="font-serif text-2xl sm:text-4xl font-bold text-[#242822] dark:text-[#F1F3EF]"
              >
                Grounded Sources &amp; Server-Side Credentials by Design
              </h2>
              <p className="text-sm sm:text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                ELIO requires zero accounts or logins, keeps AI keys strictly server-side, and
                never fabricates missing headlines, abstracts, or citations when a feed is offline.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2.5">
                <Lock className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Zero Frontend Secrets
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Gemini API credentials stay strictly on the Express server, with built-in Demo Mode
                  when no key is configured.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2.5">
                <ShieldCheck className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Honest Attribution
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Clearly labels whether information came from live RSS news, peer-reviewed research
                  metadata, Wikipedia summaries, or book previews.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] space-y-2.5">
                <Bookmark className="w-5 h-5 text-[#23483C] dark:text-[#A8C9B1]" aria-hidden="true" />
                <h3 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Local SQLite Persistence
                </h3>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  Saved resources, custom collections, voice sessions, and audio bookmarks persist in
                  your local SQLite library database.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 7. FINAL CALL TO ACTION */}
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
              Ready to explore the Tree of Knowledge?
            </h2>
            <p className="text-base text-[#777970] dark:text-[#B0B9B1] max-w-xl mx-auto leading-relaxed">
              Start a voice conversation with ELIO or jump directly into live news, scholarly papers,
              books, and educational videos.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/voice"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916] text-sm font-semibold hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2 shadow-xs"
              >
                <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Talk to ELIO</span>
              </Link>
              <Link
                to="/explore"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-white dark:bg-[#26312A] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] text-sm font-medium hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors inline-flex items-center gap-2"
              >
                <Compass className="w-4 h-4 shrink-0 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span>Explore Knowledge</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-10 px-4 sm:px-6 lg:px-8 border-t border-[#E5E3DA] dark:border-[#344239] text-xs text-[#777970] dark:text-[#B0B9B1] bg-[#FAF8F3] dark:bg-[#141916]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <ElioLogo />
            <span aria-hidden="true" className="text-[#E5E3DA] dark:text-[#344239]">
              |
            </span>
            <span>Knowledge, at the speed of conversation.</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6">
            <Link to="/voice" className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors">
              Voice Mode
            </Link>
            <Link to="/explore" className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors">
              Explore
            </Link>
            <Link to="/news" className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors">
              News
            </Link>
            <Link to="/listen" className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors">
              Listen
            </Link>
            <Link to="/library" className="hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors">
              Library
            </Link>
          </div>

          <div className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">
            <span>© 2026 ELIO · Explore anything. Understand everything.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
