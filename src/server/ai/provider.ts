import { GoogleGenAI, Type } from '@google/genai';
import type {
  AiContentAvailability,
  AiExplainRequest,
  AiExplainResponse,
  AiLanguage,
  AiLearningLevel,
  AiResourceContext,
  AiSummarizeRequest,
  AiSummarizeResponse,
} from '../../types/elio.ts';
import {
  DEFAULT_AI_LANGUAGE,
  getAiLanguageConfig,
  normalizeAiLanguage,
} from '../../utils/aiLanguages.ts';
import { sanitizeHttpUrl } from '../rss/parser.ts';

export interface AIProviderStatus {
  provider: string;
  configured: boolean;
  mode: 'demo' | 'live';
  model?: string;
  statusMessage?: string;
}

export interface AIExplanationRequest {
  query: string;
  topic?: string;
}

export interface AIExplanationResponse {
  mode: 'demo' | 'live';
  provider: string;
  headline: string;
  explanation: string;
  suggestedFollowUps: string[];
  model?: string;
  fallbackUsed?: boolean;
  attemptCount?: number;
}

export class AIProviderError extends Error {
  readonly statusCode: number;
  readonly reason:
    | 'invalid_input'
    | 'auth'
    | 'rate_limited'
    | 'timeout'
    | 'invalid_response'
    | 'model_unavailable'
    | 'unavailable';

  constructor(
    reason: AIProviderError['reason'],
    message: string,
    statusCode = 503
  ) {
    super(message);
    this.reason = reason;
    this.statusCode = statusCode;
  }
}

export interface AIProvider {
  readonly name: string;
  getStatus(): AIProviderStatus;
  explain(input: AIExplanationRequest): Promise<AIExplanationResponse>;
  explainTopic(input: AiExplainRequest): Promise<AiExplainResponse>;
  summarizeResource(input: AiSummarizeRequest): Promise<AiSummarizeResponse>;
}

export const ACTIVE_GEMINI_FLASH_MODEL = 'gemini-2.5-flash';

const DEPRECATED_GEMINI_MODELS: ReadonlySet<string> = new Set([
  'gemini-4-hydrogen',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-1.5-flash-latest',
  'gemini-1.5-pro-latest',
  'gemini-1.0-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
  'gemini-2.0-flash-exp',
]);

export function resolveGeminiModel(requestedModel?: string): {
  model: string;
  fallbackApplied: boolean;
  reason?: string;
} {
  const clean = (requestedModel ?? '').trim().replace(/^models\//i, '');
  if (!clean) {
    return { model: ACTIVE_GEMINI_FLASH_MODEL, fallbackApplied: false };
  }
  const lower = clean.toLowerCase();
  if (DEPRECATED_GEMINI_MODELS.has(lower)) {
    return {
      model: ACTIVE_GEMINI_FLASH_MODEL,
      fallbackApplied: true,
      reason: `Configured model "${clean}" is deprecated; selected active Flash model "${ACTIVE_GEMINI_FLASH_MODEL}".`,
    };
  }
  if (!/^[a-z0-9][a-z0-9.-]{1,64}$/i.test(clean)) {
    return {
      model: ACTIVE_GEMINI_FLASH_MODEL,
      fallbackApplied: true,
      reason: `Configured model "${clean}" is invalid; selected active Flash model "${ACTIVE_GEMINI_FLASH_MODEL}".`,
    };
  }
  return { model: clean, fallbackApplied: false };
}

const VALID_LEVELS: ReadonlySet<AiLearningLevel> = new Set([
  'Beginner',
  'Intermediate',
  'Advanced',
]);

const VALID_AVAILABILITY: ReadonlySet<AiContentAvailability> = new Set([
  'full_text',
  'wikipedia_summary',
  'abstract',
  'excerpt',
  'description',
  'metadata_only',
]);

const VALID_KINDS: ReadonlySet<NonNullable<AiResourceContext['kind']>> = new Set([
  'article',
  'book',
  'wikipedia',
  'research',
  'news',
  'video',
  'course',
  'podcast',
  'archive',
  'topic',
]);

const DEMO_LANGUAGE_INTROS: Record<AiLanguage, string> = {
  English: '',
  Malayalam:
    'മലയാളം പഠന സഹായി (Demo Mode): ലളിതമായ വിശദീകരണത്തിനായി പ്രാഥമിക ആശയവും ഇംഗ്ലീഷ് സാങ്കേതിക പദങ്ങളും ചുവടെ ചേർക്കുന്നു.',
  Hindi:
    'हिन्दी अध्ययन सहायक (Demo Mode): मुख्य विचार और मूल तकनीकी शब्दों को सरल रूप में नीचे प्रस्तुत किया गया है।',
  Tamil:
    'தமிழ் கற்றல் உதவியாளர் (Demo Mode): முக்கிய கருத்தும் அடிப்படை கலைச்சொற்களும் கீழே எளிமையாக கொடுக்கப்பட்டுள்ளன.',
  Telugu:
    'తెలుగు అభ్యాస సహాయకుడు (Demo Mode): ప్రధాన అంశం మరియు సాంకేతిక పదాలు క్రింద స్పష్టంగా ఇవ్వబడ్డాయి.',
  Kannada:
    'ಕನ್ನಡ ಕಲಿಕಾ ಸಹಾಯಕ (Demo Mode): ಮುಖ್ಯ ಪರಿಕಲ್ಪನೆ ಮತ್ತು ಮೂಲ ತಾಂತ್ರಿಕ ಪದಗಳನ್ನು ಕೆಳಗೆ ನೀಡಲಾಗಿದೆ.',
  Bengali:
    'বাংলা শিক্ষা সহায়ক (Demo Mode): মূল ধারণা এবং প্রয়োজনীয় পরিভাষা নিচে সহজভাবে তুলে ধরা হয়েছে।',
  Spanish:
    'Asistente de aprendizaje en Español (Demo Mode): A continuación se presenta la idea principal conservando los términos clave de la fuente.',
  French:
    'Assistant d’apprentissage en Français (Demo Mode) : Voici l’idée essentielle tout en conservant les termes techniques clés de la source.',
  Arabic:
    'مساعد التعلم باللغة العربية (Demo Mode): فيما يلي الفكرة الأساسية مع الحفاظ على المصطلحات العلمية الأصلية.',
};

export function detectMixedLanguageStyle(text: string): 'malayalam-english' | 'hindi-english' | null {
  const lower = text.toLowerCase();
  if (
    /\b(enthanu|entha|engane|enthinu|manasilakkan|parayamo|kurich|cheyyunnath)\b/.test(lower)
  ) {
    return 'malayalam-english';
  }
  if (
    /\b(kya hai|kaise|samjhao|batao|iska matlab|kyon|kaam karta|ke baare)\b/.test(lower)
  ) {
    return 'hindi-english';
  }
  return null;
}

export function getContentAvailabilityNotice(
  availability: AiContentAvailability,
  source?: string,
  kind?: AiResourceContext['kind']
): string {
  const sourceSuffix = source ? ` (${source})` : '';
  switch (availability) {
    case 'full_text':
      return `Grounded in the supplied full text${sourceSuffix}.`;
    case 'wikipedia_summary':
      return `Based only on the Wikipedia introductory summary and metadata${sourceSuffix}; full encyclopedia sections were not fetched.`;
    case 'abstract':
      return `Based only on the scholarly abstract and bibliographic metadata${sourceSuffix}; full paper text was not retrieved.`;
    case 'excerpt':
      return `Based only on the available publisher excerpt and metadata${sourceSuffix}; full article text was not retrieved.`;
    case 'description':
      if (kind === 'book') {
        return `Based only on the book description and bibliographic metadata${sourceSuffix}; full book chapters were not retrieved.`;
      }
      if (kind === 'archive') {
        return `Based only on the Internet Archive item description and catalog metadata${sourceSuffix}; full archived document or media transcript was not retrieved.`;
      }
      return `Based only on the available description and metadata${sourceSuffix}; no transcript or full body text was available.`;
    case 'metadata_only':
    default:
      if (kind === 'book') {
        return `Only book catalog metadata (title, authors, ISBN, publisher) was available${sourceSuffix}; no description or full book text was supplied.`;
      }
      if (kind === 'archive') {
        return `Only Internet Archive catalog metadata (title, creator, formats, rights) was available${sourceSuffix}; no full text or transcript was supplied.`;
      }
      return `Only title and source metadata were available${sourceSuffix}; no abstract, transcript, or body text was supplied.`;
  }
}

export function sanitizeResourceContext(raw: unknown): AiResourceContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const title = typeof rec.title === 'string' ? rec.title.replace(/\s+/g, ' ').trim().slice(0, 240) : '';
  if (!title) return null;

  const availability: AiContentAvailability =
    typeof rec.contentAvailability === 'string' &&
    VALID_AVAILABILITY.has(rec.contentAvailability as AiContentAvailability)
      ? (rec.contentAvailability as AiContentAvailability)
      : rec.content && typeof rec.content === 'string' && rec.content.trim().length > 0
        ? 'excerpt'
        : 'metadata_only';

  const kind =
    typeof rec.kind === 'string' &&
    VALID_KINDS.has(rec.kind as NonNullable<AiResourceContext['kind']>)
      ? (rec.kind as AiResourceContext['kind'])
      : undefined;

  const content =
    typeof rec.content === 'string' && rec.content.trim().length > 0
      ? rec.content.replace(/\s+/g, ' ').trim().slice(0, 6000)
      : undefined;

  const keyTakeaways = Array.isArray(rec.keyTakeaways)
    ? rec.keyTakeaways
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .slice(0, 6)
        .map((item) => item.replace(/\s+/g, ' ').trim().slice(0, 240))
    : undefined;

  const safeUrl = sanitizeHttpUrl(rec.url);

  return {
    ...(typeof rec.id === 'string' && rec.id.trim() ? { id: rec.id.trim().slice(0, 100) } : {}),
    title,
    ...(typeof rec.source === 'string' && rec.source.trim()
      ? { source: rec.source.trim().slice(0, 120) }
      : {}),
    ...(kind ? { kind } : {}),
    ...(typeof rec.topic === 'string' && rec.topic.trim()
      ? { topic: rec.topic.trim().slice(0, 100) }
      : {}),
    ...(content ? { content } : {}),
    ...(keyTakeaways && keyTakeaways.length > 0 ? { keyTakeaways } : {}),
    ...(safeUrl ? { url: safeUrl } : {}),
    contentAvailability: availability,
  };
}

export function sanitizeAiExplainInput(raw: unknown): AiExplainRequest | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const topic =
    typeof rec.topic === 'string' ? rec.topic.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  if (!topic) return null;

  const language = normalizeAiLanguage(rec.language);
  if (!language) return null;

  const rawLevel = typeof rec.level === 'string' ? rec.level.trim() : 'Beginner';
  const level: AiLearningLevel = VALID_LEVELS.has(rawLevel as AiLearningLevel)
    ? (rawLevel as AiLearningLevel)
    : 'Beginner';

  const question =
    typeof rec.question === 'string' && rec.question.trim().length > 0
      ? rec.question.replace(/\s+/g, ' ').trim().slice(0, 400)
      : undefined;

  const resource = rec.resource ? sanitizeResourceContext(rec.resource) ?? undefined : undefined;

  return {
    topic,
    level,
    language,
    ...(question ? { question } : {}),
    ...(resource ? { resource } : {}),
  };
}

export function sanitizeAiSummarizeInput(raw: unknown): AiSummarizeRequest | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const resource = sanitizeResourceContext(rec.resource);
  if (!resource) return null;

  const language = normalizeAiLanguage(rec.language);
  if (!language) return null;

  const action = rec.action === 'takeaways' ? 'takeaways' : 'summarize';
  const question =
    typeof rec.question === 'string' && rec.question.trim().length > 0
      ? rec.question.replace(/\s+/g, ' ').trim().slice(0, 400)
      : undefined;

  return {
    action,
    language,
    ...(question ? { question } : {}),
    resource,
  };
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
}

function buildExtractiveSummary(resource: AiResourceContext): {
  summary: string;
  keyTakeaways: string[];
} {
  const cleanContent = resource.content?.trim() ?? '';
  const sentences = cleanContent ? splitSentences(cleanContent) : [];

  let summary: string;
  if (sentences.length > 0) {
    summary = sentences.slice(0, 2).join(' ');
  } else if (cleanContent.length > 0) {
    summary = cleanContent.slice(0, 360);
  } else {
    summary = `Only title and source metadata are currently available for "${resource.title}"${
      resource.source ? ` (${resource.source})` : ''
    }. No full text, abstract, or transcript was provided to summarize.`;
  }

  const takeaways: string[] = [];
  if (resource.keyTakeaways && resource.keyTakeaways.length > 0) {
    for (const item of resource.keyTakeaways.slice(0, 4)) {
      if (!takeaways.includes(item)) takeaways.push(item);
    }
  }

  for (const sentence of sentences.slice(0, 4)) {
    const clean = sentence.length > 180 ? `${sentence.slice(0, 177)}...` : sentence;
    if (!takeaways.includes(clean)) {
      takeaways.push(clean);
    }
    if (takeaways.length >= 4) break;
  }

  if (takeaways.length === 0) {
    takeaways.push(`Topic focus: ${resource.topic ?? resource.title}`);
    if (resource.source) {
      takeaways.push(`Attributed source: ${resource.source}`);
    }
    takeaways.push(getContentAvailabilityNotice(resource.contentAvailability, resource.source));
  }

  return { summary, keyTakeaways: takeaways.slice(0, 4) };
}

function getRichDemoExplanation(topic: string, level: AiLearningLevel, snippet?: string): {
  headline: string;
  explanation: string;
  analogy: string;
  keyPoints: string[];
} {
  const cleanTopic = topic.trim();
  const lower = cleanTopic.toLowerCase();

  if (lower.includes('spaced repetition')) {
    if (level === 'Beginner') {
      return {
        headline: `${cleanTopic} — Beginner Guide & Forgetting Curves`,
        explanation: `${snippet ? `Source context note: ${snippet}\n\n` : ''}Spaced repetition is an evidence-based cognitive learning technique where you review material at gradually increasing time intervals rather than cramming all at once. The human brain naturally follows a forgetting curve, dropping memory retention rapidly after initial learning. By actively testing your recall right when you are about to forget (such as intervals of 1 day, 3 days, 1 week, 2 weeks, and 1 month), you reset the forgetting curve and permanently reinforce neural pathways. This dramatically reduces total study time while maximizing long-term memory consolidation.`,
        analogy: 'Like watering a plant regularly rather than flooding it once and letting it dry out for months.',
        keyPoints: [
          'Spacing effect: reviewing right before forgetting permanently strengthens memory traces.',
          'Forgetting curve: retention decays exponentially unless periodically refreshed.',
          'Progressive intervals: expand study gaps from days to weeks as mastery grows.',
          'Active recall: test yourself with flashcards or questions rather than passive re-reading.',
        ],
      };
    } else if (level === 'Intermediate') {
      return {
        headline: `${cleanTopic} — Intermediate Mechanisms & Scheduling`,
        explanation: `${snippet ? `Source context note: ${snippet}\n\n` : ''}At an intermediate level, spaced repetition relies on algorithmic scheduling models (such as Leitner boxes or SuperMemo SM-2 algorithms) that compute optimal retention intervals based on user recall ratings (hard, good, easy). By calculating the stability and retrievability of memory traces mathematically, the system schedules reviews precisely when forgetting probability reaches an optimal threshold, balancing study load with memory strength.`,
        analogy: 'Like an adaptive cruise control system that dynamically adjusts braking and acceleration based on real-time traffic feedback.',
        keyPoints: [
          'Algorithmic scheduling: tracking ease factors and interval growth multipliers.',
          'Retrievability vs Stability: balancing immediate recall difficulty with long-term memory durability.',
          'Interleaving practice: combining spaced repetition with mixing related problem types.',
          'Cognitive load management: optimizing review counts to prevent burnout.',
        ],
      };
    } else {
      return {
        headline: `${cleanTopic} — Advanced Cognitive Science & Memory Models`,
        explanation: `${snippet ? `Source context note: ${snippet}\n\n` : ''}Advanced analysis of spaced repetition examines neuroplastic synaptic potentiation (LTP), hippocampal-cortical memory consolidation, and mathematical models of human memory decay (such as the ACT-R declarative memory equations). Researchers investigate how sleep stages, dopamine modulation during successful retrieval, and proactive/retroactive interference affect optimal spacing schedules across diverse domains.`,
        analogy: 'Comparable to optimizing distributed database replication protocols and caching TTLs to maximize durability under network latency constraints.',
        keyPoints: [
          'Neuroplastic consolidation: synaptic long-term potentiation during retrieval events.',
          'Mathematical decay models: ACT-R and custom power-law forgetting equations.',
          'Interference dynamics: mitigating retroactive inhibition during intensive study.',
          'Empirical validation: large-scale educational data analytics on flashcard retention.',
        ],
      };
    }
  }

  if (level === 'Beginner') {
    return {
      headline: `${cleanTopic} — Beginner Guide & Core Concepts`,
      explanation: `${snippet ? `Source context note: ${snippet}\n\n` : ''}At a beginner level, "${cleanTopic}" is best understood by examining its fundamental purpose, the core problem it solves, and how its key elements fit together in everyday contexts. By focusing on the big-picture architecture before diving into technical details, learners build a solid mental model that makes subsequent exploration intuitive and rewarding.`,
      analogy: `Think of ${cleanTopic} like exploring a new city: start by locating the major central squares and main avenues before navigating narrow side streets.`,
      keyPoints: [
        `Core purpose: understand what problem ${cleanTopic} solves before learning terminology.`,
        `Real-world anchor: connect concepts to introductory articles or educational videos in Explore.`,
        `Foundational principles: identify the top three governing rules or components.`,
        `Next steps: explore connected Wikipedia knowledge graphs for related topics.`,
      ],
    };
  } else if (level === 'Intermediate') {
    return {
      headline: `${cleanTopic} — Intermediate Mechanisms & Architecture`,
      explanation: `${snippet ? `Source context note: ${snippet}\n\n` : ''}At an intermediate level, "${cleanTopic}" involves analyzing the underlying mechanisms, structural components, cause-and-effect dynamics, and practical trade-offs. Understanding how inputs transform into outputs within defined operational constraints enables practitioners to apply the concept effectively across real-world scenarios.`,
      analogy: `Like moving from driving a vehicle to understanding how the engine management, transmission, and braking systems coordinate balance and efficiency.`,
      keyPoints: [
        `Mechanisms & components: trace cause-and-effect relationships inside ${cleanTopic}.`,
        `Trade-offs & constraints: evaluate where standard approaches excel versus where bottlenecks arise.`,
        `Cross-source synthesis: compare encyclopedia overviews with peer-reviewed research abstracts.`,
        `Practical application: test concepts against real-world case studies and tutorials.`,
      ],
    };
  } else {
    return {
      headline: `${cleanTopic} — Advanced Analysis & Literature`,
      explanation: `${snippet ? `Source context note: ${snippet}\n\n` : ''}At an advanced level, "${cleanTopic}" requires examining theoretical foundations, formal mathematical or logical assumptions, empirical measurement methodologies, edge-case failure modes, and open research questions currently debated in primary literature.`,
      analogy: `Comparable to transitioning from engineering manuals to primary academic research papers, where methodological rigor and boundary conditions determine validity.`,
      keyPoints: [
        `Theoretical foundations: evaluate formal assumptions and axiomatic frameworks.`,
        `Methodological rigor: inspect experimental design, sample validity, and statistical power.`,
        `Failure modes & edge cases: analyze boundary conditions where standard models break down.`,
        `Open research questions: examine recent preprints and scholarly papers in OpenAlex and Crossref.`,
      ],
    };
  }
}

export class DemoAIProvider implements AIProvider {
  readonly name = 'demo';
  private readonly statusMessage?: string;

  constructor(statusMessage?: string) {
    this.statusMessage = statusMessage;
  }

  getStatus(): AIProviderStatus {
    return {
      provider: this.name,
      configured: true,
      mode: 'demo',
      ...(this.statusMessage ? { statusMessage: this.statusMessage } : {}),
    };
  }

  async explain(input: AIExplanationRequest): Promise<AIExplanationResponse> {
    const cleanQuery = input.query.trim();
    const res = await this.explainTopic({
      topic: cleanQuery || 'Curiosity Explorer',
      level: 'Beginner',
      language: DEFAULT_AI_LANGUAGE,
    });
    return {
      mode: 'demo',
      provider: this.name,
      headline: res.headline,
      explanation: res.explanation,
      suggestedFollowUps: res.suggestedFollowUps,
    };
  }

  async explainTopic(input: AiExplainRequest): Promise<AiExplainResponse> {
    const topic = input.topic.trim();
    const level = input.level;
    const language = input.language ?? DEFAULT_AI_LANGUAGE;
    const langConfig = getAiLanguageConfig(language);
    const question = input.question?.trim();
    const resource = input.resource;
    const contentNotice = resource
      ? getContentAvailabilityNotice(resource.contentAvailability, resource.source, resource.kind)
      : undefined;

    const snippet = resource?.content ? splitSentences(resource.content).slice(0, 2).join(' ') : '';
    const mixedStyle = detectMixedLanguageStyle(`${topic} ${question ?? ''}`);

    const rich = getRichDemoExplanation(topic, level, snippet);
    const levelIntro = rich.explanation;
    let analogy = rich.analogy;
    const keyPoints = [...rich.keyPoints];

    const mixedNote = mixedStyle
      ? ` Recognized natural ${
          mixedStyle === 'malayalam-english' ? 'Malayalam-English' : 'Hindi-English'
        } phrasing in your question.`
      : '';

    const languageBanner =
      language === 'English'
        ? ''
        : `${DEMO_LANGUAGE_INTROS[language]} [Demo Mode: Full natural-language prose generation in ${language} (${langConfig.nativeName}) requires GEMINI_API_KEY + AI_PROVIDER=gemini; keeping original terminology and verified context below.] `;

    const questionBlock = question
      ? ` Follow-up focus ("${question}"):${mixedNote} In Demo Mode (without a live LLM key), ELIO structures your question using verified context only and avoids inventing unverified claims—configure GEMINI_API_KEY with AI_PROVIDER=gemini for dynamic ${language} answers.`
      : mixedNote;

    return {
      mode: 'demo',
      provider: this.name,
      aiGenerated: true,
      label:
        language === 'English'
          ? 'AI-Generated Explanation · Demo Mode (No API Key Required)'
          : `AI-Generated Explanation (${language} · Demo Mode)`,
      topic,
      level,
      language,
      languageCode: langConfig.bcp47,
      headline: question
        ? `${topic} — ${level} Follow-Up`
        : `${topic} (${level} Guide)`,
      explanation: `${languageBanner}${levelIntro}${questionBlock}`.trim(),
      keyPoints,
      analogy,
      ...(resource ? { contentAvailability: resource.contentAvailability } : {}),
      ...(contentNotice ? { contentNotice } : {}),
      suggestedFollowUps: [
        `Give a real-world example of ${topic}`,
        `What are common misconceptions about ${topic}?`,
        `How does ${topic} connect to related fields?`,
      ],
      generatedAt: new Date().toISOString(),
    };
  }

  async summarizeResource(input: AiSummarizeRequest): Promise<AiSummarizeResponse> {
    const { resource, question } = input;
    const language = input.language ?? DEFAULT_AI_LANGUAGE;
    const langConfig = getAiLanguageConfig(language);
    const { summary, keyTakeaways } = buildExtractiveSummary(resource);
    const contentNotice = getContentAvailabilityNotice(
      resource.contentAvailability,
      resource.source,
      resource.kind
    );

    const mixedStyle = question ? detectMixedLanguageStyle(question) : null;
    const languageBanner =
      language === 'English'
        ? ''
        : `${DEMO_LANGUAGE_INTROS[language]} [Demo Mode preserves verified source wording and technical titles; configure GEMINI_API_KEY + AI_PROVIDER=gemini for full ${language} translation.] `;

    let answer: string | undefined;
    if (question) {
      const mixedPrefix = mixedStyle
        ? `[Understood ${
            mixedStyle === 'malayalam-english' ? 'Malayalam-English' : 'Hindi-English'
          } query] `
        : '';
      if (resource.content && resource.content.trim().length > 0) {
        const terms = question
          .toLowerCase()
          .split(/\W+/)
          .filter((w) => w.length > 3);
        const matchingSentence = splitSentences(resource.content).find((sentence) =>
          terms.some((term) => sentence.toLowerCase().includes(term))
        );
        answer = matchingSentence
          ? `${mixedPrefix}From the available text: ${matchingSentence} (${contentNotice})`
          : `${mixedPrefix}The available excerpt does not directly answer "${question}" without accessing the full source. ${contentNotice}`;
      } else {
        answer = `${mixedPrefix}Cannot answer "${question}" from source text because only title/source metadata is available. Open the original source link to read the full content.`;
      }
    }

    return {
      mode: 'demo',
      provider: this.name,
      aiGenerated: true,
      label:
        language === 'English'
          ? 'AI-Generated Summary · Demo Mode (Grounded Extractive Preview)'
          : `AI-Generated Summary (${language} · Demo Mode)`,
      title: resource.title,
      language,
      languageCode: langConfig.bcp47,
      summary: `${languageBanner}${summary}`.trim(),
      keyTakeaways,
      ...(answer ? { answer } : {}),
      contentAvailability: resource.contentAvailability,
      contentNotice,
      suggestedFollowUps: [
        `Explain "${resource.title}" in simpler terms`,
        `What is the main takeaway from this source?`,
        `What additional context is missing from this excerpt?`,
      ],
      generatedAt: new Date().toISOString(),
    };
  }
}

export interface GeminiGeneratorLike {
  generateJson(params: {
    systemInstruction: string;
    prompt: string;
    schema: Record<string, unknown>;
  }): Promise<string | undefined>;
}

export interface GeminiProviderOptions {
  apiKey: string;
  model?: string;
  fallbackModels?: string[];
  timeoutMs?: number;
  totalBudgetMs?: number;
  generator?: GeminiGeneratorLike;
}

export class GeminiAIProvider implements AIProvider {
  readonly name = 'gemini';
  private readonly apiKey: string;
  private readonly models: string[];
  private readonly timeoutMs: number;
  private readonly totalBudgetMs: number;
  private readonly customGenerator?: GeminiGeneratorLike;

  constructor(options: GeminiProviderOptions) {
    const apiKey = options.apiKey?.trim();
    if (!apiKey) {
      throw new AIProviderError(
        'auth',
        'GEMINI_API_KEY is missing. Gemini is not configured.',
        503
      );
    }
    this.apiKey = apiKey;

    const primary = (options.model || 'gemini-3.8-flash').trim().replace(/^models\//i, '');
    const fallbacks = (options.fallbackModels || ['gemini-3.5-flash', 'gemini-3.5-flash-lite'])
      .map((m) => m.trim().replace(/^models\//i, ''))
      .filter((m) => m.length > 0);

    const chain: string[] = [primary];
    for (const f of fallbacks) {
      if (!chain.includes(f)) {
        chain.push(f);
      }
    }
    this.models = chain;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.totalBudgetMs = options.totalBudgetMs ?? 20000;
    this.customGenerator = options.generator;
  }

  getStatus(): AIProviderStatus {
    return {
      provider: this.name,
      configured: true,
      mode: 'live',
      model: this.models[0],
      statusMessage: `Live Gemini provider active (Primary: ${this.models[0]}, fallbacks: ${this.models.slice(1).join(', ')}).`,
    };
  }

  async verifyConnection(): Promise<{
    connected: boolean;
    model?: string;
    message: string;
    fallbackUsed?: boolean;
    attemptCount?: number;
  }> {
    try {
      const res = await this.explainTopic({
        topic: 'Health Check',
        level: 'Beginner',
        language: 'English',
      });
      return {
        connected: true,
        model: res.model,
        message: `Successfully connected to Gemini using model "${res.model}" (${res.fallbackUsed ? 'fallback used' : 'primary model'}, attempts: ${res.attemptCount}).`,
        fallbackUsed: res.fallbackUsed,
        attemptCount: res.attemptCount,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        connected: false,
        message: `Gemini connection verification failed: ${message}`,
      };
    }
  }

  private createGeneratorForModel(modelName: string): GeminiGeneratorLike {
    if (this.customGenerator) {
      return this.customGenerator;
    }
    const ai = new GoogleGenAI({
      apiKey: this.apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    return {
      generateJson: async ({ systemInstruction, prompt, schema }) => {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: schema,
          },
        });
        return response.text;
      },
    };
  }

  private classifyError(err: unknown): { retryableAcrossModels: boolean; error: AIProviderError } {
    if (err instanceof AIProviderError) {
      if (err.reason === 'auth' || err.statusCode === 401 || err.statusCode === 403) {
        return {
          retryableAcrossModels: false,
          error: new AIProviderError(
            'auth',
            'Gemini API rejected the configured server credentials (401/403). Please check your API key in server configuration.',
            err.statusCode === 403 ? 403 : 401
          ),
        };
      }
      if (err.reason === 'invalid_input' || err.statusCode === 400) {
        return {
          retryableAcrossModels: false,
          error: new AIProviderError(
            'invalid_input',
            err.message || 'Invalid AI request or malformed input (400).',
            400
          ),
        };
      }
      return { retryableAcrossModels: true, error: err };
    }

    const message = err instanceof Error ? err.message : String(err);
    const lower = message.toLowerCase();

    if (
      lower.includes('401') ||
      lower.includes('unauthorized') ||
      lower.includes('api_key_invalid') ||
      lower.includes('api key not valid')
    ) {
      return {
        retryableAcrossModels: false,
        error: new AIProviderError(
          'auth',
          'Gemini API rejected the configured server credentials (401). Please check your API key in server configuration.',
          401
        ),
      };
    }
    if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('forbidden')) {
      return {
        retryableAcrossModels: false,
        error: new AIProviderError(
          'auth',
          'Gemini API access denied (403). Please verify your permissions.',
          403
        ),
      };
    }
    if (lower.includes('400') || lower.includes('invalid_argument') || lower.includes('bad request')) {
      return {
        retryableAcrossModels: false,
        error: new AIProviderError(
          'invalid_input',
          'Invalid AI request parameters (400).',
          400
        ),
      };
    }
    if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
      return {
        retryableAcrossModels: true,
        error: new AIProviderError(
          'rate_limited',
          'Gemini API rate limit or quota reached (429). Trying fallback model.',
          429
        ),
      };
    }
    if (
      lower.includes('404') ||
      lower.includes('not_found') ||
      lower.includes('model') ||
      lower.includes('unavailable')
    ) {
      return {
        retryableAcrossModels: true,
        error: new AIProviderError(
          'model_unavailable',
          'Gemini model unavailable or not found (404). Trying next model in chain.',
          502
        ),
      };
    }
    if (lower.includes('timeout') || lower.includes('timed out')) {
      return {
        retryableAcrossModels: true,
        error: new AIProviderError(
          'timeout',
          'Gemini model request timed out. Trying fallback model.',
          504
        ),
      };
    }

    return {
      retryableAcrossModels: true,
      error: new AIProviderError(
        'unavailable',
        `Gemini service error: ${message}`,
        503
      ),
    };
  }

  private async runWithAttemptTimeout<T>(
    fn: () => Promise<T>,
    attemptTimeoutMs: number
  ): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        fn(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject(
              new AIProviderError(
                'timeout',
                'The AI assistant attempt timed out. Trying next model.',
                504
              )
            );
          }, attemptTimeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async executeWithModelChain<T>(
    operation: (model: string, gen: GeminiGeneratorLike) => Promise<T>
  ): Promise<{ result: T; model: string; fallbackUsed: boolean; attemptCount: number }> {
    const startTime = Date.now();
    let attemptCount = 0;
    let lastError: unknown;

    for (let i = 0; i < this.models.length; i++) {
      const model = this.models[i];
      attemptCount++;

      const elapsed = Date.now() - startTime;
      if (elapsed >= this.totalBudgetMs) {
        throw new AIProviderError(
          'timeout',
          'The AI request exceeded the total time budget across model fallbacks.',
          504
        );
      }

      const remainingBudget = Math.min(this.timeoutMs, this.totalBudgetMs - elapsed);
      if (remainingBudget <= 0) {
        throw new AIProviderError(
          'timeout',
          'The AI request timed out.',
          504
        );
      }

      try {
        const gen = this.createGeneratorForModel(model);
        const result = await this.runWithAttemptTimeout(
          () => operation(model, gen),
          remainingBudget
        );
        return {
          result,
          model,
          fallbackUsed: i > 0,
          attemptCount,
        };
      } catch (err) {
        lastError = err;
        const classified = this.classifyError(err);

        if (!classified.retryableAcrossModels) {
          throw classified.error;
        }

        if (i === this.models.length - 1) {
          throw classified.error;
        }

        const backoffMs = 250;
        if (Date.now() - startTime + backoffMs < this.totalBudgetMs) {
          await new Promise((res) => setTimeout(res, backoffMs));
        }
      }
    }

    if (lastError instanceof AIProviderError) {
      throw lastError;
    }
    throw new AIProviderError(
      'unavailable',
      'All Gemini fallback models failed to complete the request.',
      503
    );
  }

  async explain(input: AIExplanationRequest): Promise<AIExplanationResponse> {
    const cleanQuery = input.query.trim() || 'Curiosity Explorer';
    const result = await this.explainTopic({
      topic: cleanQuery,
      level: 'Beginner',
      language: DEFAULT_AI_LANGUAGE,
    });
    return {
      mode: 'live',
      provider: this.name,
      headline: result.headline,
      explanation: result.explanation,
      suggestedFollowUps: result.suggestedFollowUps,
      model: result.model,
      fallbackUsed: result.fallbackUsed,
      attemptCount: result.attemptCount,
    };
  }

  async explainTopic(input: AiExplainRequest): Promise<AiExplainResponse> {
    const language = input.language ?? DEFAULT_AI_LANGUAGE;
    const langConfig = getAiLanguageConfig(language);

    const levelGuidance =
      input.level === 'Beginner'
        ? 'Use clear, friendly, everyday language with minimal jargon and include a helpful analogy.'
        : input.level === 'Intermediate'
          ? 'Explain underlying mechanisms, trade-offs, and practical concepts with clear structure.'
          : 'Provide rigorous conceptual depth, edge cases, methodology, and open scholarly questions.';

    const languageGuidance =
      language === 'English'
        ? 'Write all fields in clear English.'
        : `Write all fields (headline, explanation, keyPoints, analogy, suggestedFollowUps) in natural ${language} (${langConfig.nativeName}). Keep original source titles and useful technical terms in parentheses when helpful while explaining concepts clearly in ${language}. Understand natural mixed-language questions (such as Malayalam-English or Hindi-English transliterated phrasing) seamlessly and reply in ${language}.`;

    const contentNotice = input.resource
      ? getContentAvailabilityNotice(
          input.resource.contentAvailability,
          input.resource.source,
          input.resource.kind
        )
      : undefined;

    const systemInstruction = [
      'You are ELIO AI Learning Assistant. Help curious learners understand topics clearly.',
      levelGuidance,
      languageGuidance,
      'Never invent source facts, statistics, citations, or claim to have read unavailable full text.',
      'If resource context is partial (e.g. abstract, description, or metadata only), respect that boundary.',
      'Keep explanations concise (2-4 short paragraphs) and suitable for reading aloud.',
    ].join(' ');

    const promptParts = [
      `Target Response Language: ${language} (${langConfig.nativeName}, ${langConfig.bcp47})`,
      `Topic: ${input.topic}`,
      `Difficulty Level: ${input.level}`,
      input.question ? `Follow-up Question: ${input.question}` : null,
      input.resource
        ? `Attached Resource: "${input.resource.title}" (${input.resource.source ?? 'Unknown source'}, availability: ${input.resource.contentAvailability})\nAvailable Content: ${input.resource.content ?? 'None beyond title/metadata'}`
        : null,
    ].filter(Boolean);

    const { result: rawText, model, fallbackUsed, attemptCount } = await this.executeWithModelChain(
      async (_modelName, gen) =>
        gen.generateJson({
          systemInstruction,
          prompt: promptParts.join('\n\n'),
          schema: {
            type: Type.OBJECT,
            properties: {
              headline: {
                type: Type.STRING,
                description: `Short clear headline written in ${language}.`,
              },
              explanation: {
                type: Type.STRING,
                description: `Clear educational explanation written in ${language}, keeping original technical terms where helpful.`,
              },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `Concise key concepts written in ${language}.`,
              },
              analogy: {
                type: Type.STRING,
                description: `Helpful everyday analogy written in ${language}.`,
              },
              suggestedFollowUps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `Natural follow-up learning questions written in ${language}.`,
              },
            },
            required: ['headline', 'explanation', 'keyPoints', 'suggestedFollowUps'],
          },
        })
    );

    let parsed: {
      headline?: unknown;
      explanation?: unknown;
      keyPoints?: unknown;
      analogy?: unknown;
      suggestedFollowUps?: unknown;
    };
    try {
      parsed = JSON.parse((rawText ?? '').trim());
    } catch {
      throw new AIProviderError(
        'invalid_response',
        'Received an unreadable response from the AI model.',
        502
      );
    }

    const explanation =
      typeof parsed.explanation === 'string' ? parsed.explanation.trim() : '';
    if (!explanation) {
      throw new AIProviderError(
        'invalid_response',
        'AI response did not include an explanation.',
        502
      );
    }

    const keyPoints = Array.isArray(parsed.keyPoints)
      ? parsed.keyPoints
          .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
          .slice(0, 5)
      : [];
    const suggestedFollowUps = Array.isArray(parsed.suggestedFollowUps)
      ? parsed.suggestedFollowUps
          .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
          .slice(0, 3)
      : [`Give an example of ${input.topic}`, `What should I explore next?`];

    const label =
      language === 'English'
        ? fallbackUsed
          ? `AI-Generated Explanation · ${model} (fallback model)`
          : `AI-Generated Explanation · Gemini`
        : fallbackUsed
          ? `AI-Generated Explanation (${language} · ${model} fallback)`
          : `AI-Generated Explanation (${language} · Gemini)`;

    return {
      mode: 'live',
      provider: this.name,
      aiGenerated: true,
      label,
      topic: input.topic,
      level: input.level,
      language,
      languageCode: langConfig.bcp47,
      headline:
        typeof parsed.headline === 'string' && parsed.headline.trim()
          ? parsed.headline.trim()
          : `${input.topic} (${input.level} Guide)`,
      explanation,
      keyPoints,
      ...(typeof parsed.analogy === 'string' && parsed.analogy.trim()
        ? { analogy: parsed.analogy.trim() }
        : {}),
      ...(input.resource ? { contentAvailability: input.resource.contentAvailability } : {}),
      ...(contentNotice ? { contentNotice } : {}),
      suggestedFollowUps,
      generatedAt: new Date().toISOString(),
      model,
      fallbackUsed,
      attemptCount,
    };
  }

  async summarizeResource(input: AiSummarizeRequest): Promise<AiSummarizeResponse> {
    const { resource, question, action } = input;
    const language = input.language ?? DEFAULT_AI_LANGUAGE;
    const langConfig = getAiLanguageConfig(language);
    const contentNotice = getContentAvailabilityNotice(
      resource.contentAvailability,
      resource.source,
      resource.kind
    );

    const languageGuidance =
      language === 'English'
        ? 'Write summary, keyTakeaways, answer, and suggestedFollowUps in clear English.'
        : `Write summary, keyTakeaways, answer (if asked), and suggestedFollowUps in natural ${language} (${langConfig.nativeName}). Keep original source titles and important technical terms in parentheses when helpful. Understand mixed-language follow-up questions (e.g., Malayalam-English or Hindi-English) seamlessly.`;

    const systemInstruction = [
      'You are ELIO AI Learning Assistant summarizing a specific learning resource.',
      languageGuidance,
      'Strictly base your summary, takeaways, and answer ONLY on the provided title, source, and content.',
      'NEVER invent facts, metrics, quotes, or pretend that full text was available when only an abstract, excerpt, description, or metadata was provided.',
      'If the user asks something outside the provided text, clearly state that the available excerpt does not include that detail.',
    ].join(' ');

    const prompt = [
      `Target Response Language: ${language} (${langConfig.nativeName}, ${langConfig.bcp47})`,
      `Action: ${action === 'takeaways' ? 'Extract key takeaways' : 'Summarize resource'}`,
      `Title: ${resource.title}`,
      resource.source ? `Source: ${resource.source}` : null,
      resource.kind ? `Type: ${resource.kind}` : null,
      `Content Availability: ${resource.contentAvailability}`,
      `Available Content: ${resource.content ?? 'None beyond title and source metadata.'}`,
      question ? `User Question: ${question}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const { result: rawText, model, fallbackUsed, attemptCount } = await this.executeWithModelChain(
      async (_modelName, gen) =>
        gen.generateJson({
          systemInstruction,
          prompt,
          schema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: `Concise grounded summary written in ${language}.`,
              },
              keyTakeaways: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `Key takeaways written in ${language}.`,
              },
              answer: {
                type: Type.STRING,
                description: `Direct answer to the user's question written in ${language}.`,
              },
              suggestedFollowUps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `Suggested follow-up questions written in ${language}.`,
              },
            },
            required: ['summary', 'keyTakeaways', 'suggestedFollowUps'],
          },
        })
    );

    let parsed: {
      summary?: unknown;
      keyTakeaways?: unknown;
      answer?: unknown;
      suggestedFollowUps?: unknown;
    };
    try {
      parsed = JSON.parse((rawText ?? '').trim());
    } catch {
      throw new AIProviderError(
        'invalid_response',
        'Received an unreadable summary from the AI model.',
        502
      );
    }

    const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
    if (!summary) {
      throw new AIProviderError('invalid_response', 'AI response did not include a summary.', 502);
    }

    const keyTakeaways = Array.isArray(parsed.keyTakeaways)
      ? parsed.keyTakeaways
          .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
          .slice(0, 5)
      : [];

    const suggestedFollowUps = Array.isArray(parsed.suggestedFollowUps)
      ? parsed.suggestedFollowUps
          .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
          .slice(0, 3)
      : [`Explain "${resource.title}" simply`];

    const label =
      language === 'English'
        ? fallbackUsed
          ? `AI-Generated Summary · ${model} (fallback model)`
          : `AI-Generated Summary · Gemini`
        : fallbackUsed
          ? `AI-Generated Summary (${language} · ${model} fallback)`
          : `AI-Generated Summary (${language} · Gemini)`;

    return {
      mode: 'live',
      provider: this.name,
      aiGenerated: true,
      label,
      title: resource.title,
      language,
      languageCode: langConfig.bcp47,
      summary,
      keyTakeaways,
      ...(typeof parsed.answer === 'string' && parsed.answer.trim()
        ? { answer: parsed.answer.trim() }
        : {}),
      contentAvailability: resource.contentAvailability,
      contentNotice,
      suggestedFollowUps,
      generatedAt: new Date().toISOString(),
      model,
      fallbackUsed,
      attemptCount,
    };
  }
}

export function createAIProvider(
  providerName: string,
  hasGeminiKey: boolean,
  geminiApiKey?: string,
  geminiModel?: string,
  geminiFallbackModels?: string[]
): AIProvider {
  const normalized = providerName.trim().toLowerCase();
  const key = geminiApiKey?.trim();
  if (normalized === 'gemini' && hasGeminiKey && key) {
    return new GeminiAIProvider({
      apiKey: key,
      model: geminiModel,
      fallbackModels: geminiFallbackModels,
    });
  }
  if (normalized === 'gemini' && (!hasGeminiKey || !key)) {
    return new DemoAIProvider(
      'AI_PROVIDER=gemini was requested, but Gemini API key is missing. Gemini is not configured.'
    );
  }
  return new DemoAIProvider(
    'Demo Mode active (configure AI_PROVIDER=gemini and Gemini API key for live Gemini answers with automatic model failover).'
  );
}
