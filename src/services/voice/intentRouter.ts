import type {
  AiLanguage,
  VoiceExplanationStyle,
  VoiceModeIntent,
} from '../../types/elio.ts';
import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';

export type VoiceKnowledgeCategory =
  | 'knowledge'
  | 'news'
  | 'research'
  | 'resource_discovery'
  | 'video_search'
  | 'book_search'
  | 'summarize'
  | 'read_aloud'
  | 'navigation'
  | 'followup'
  | 'lesson_quiz'
  | 'control';

export type VoiceControlAction =
  | 'pause'
  | 'continue'
  | 'stop'
  | 'repeat'
  | 'skip'
  | 'back'
  | 'new_topic'
  | 'bookmark';

export type VoiceNavigationTarget =
  | '/'
  | '/explore'
  | '/news'
  | '/listen'
  | '/library'
  | '/landing';

export interface VoiceIntentContext {
  currentTopic?: string;
  hasResults?: boolean;
  resultCount?: number;
  hasSelectedResult?: boolean;
  activeMode?: VoiceModeIntent;
  activeStyle?: VoiceExplanationStyle;
  hasPendingQuiz?: boolean;
}

export interface VoiceRoutedIntent {
  category: VoiceKnowledgeCategory;
  query: string;
  controlAction?: VoiceControlAction;
  navigationTarget?: VoiceNavigationTarget;
  navigationLabel?: string;
  ordinalIndex?: number;
  referencesActiveItem?: boolean;
  style?: VoiceExplanationStyle;
  lessonRequested?: boolean;
  quizRequested?: boolean;
  requestedLanguage?: AiLanguage;
  requestedMixed?: 'malayalam-english' | 'hindi-english';
  confidence: 'explicit' | 'contextual' | 'heuristic';
}

const ORDINAL_MAP: Array<{ pattern: RegExp; index: number }> = [
  { pattern: /\b(first|1st|number one|result one|top result)\b/i, index: 0 },
  { pattern: /\b(second|2nd|number two|result two)\b/i, index: 1 },
  { pattern: /\b(third|3rd|number three|result three)\b/i, index: 2 },
  { pattern: /\b(fourth|4th|number four|result four)\b/i, index: 3 },
  { pattern: /\b(fifth|5th|number five|result five)\b/i, index: 4 },
  { pattern: /\b(last|final)\s+(?:one|result|article|paper|video|book)\b/i, index: -1 },
];

export function parseOrdinalSelection(utterance: string): number | undefined {
  for (const entry of ORDINAL_MAP) {
    if (entry.pattern.test(utterance)) {
      return entry.index;
    }
  }
  return undefined;
}

export function detectMixedLanguageCue(
  text: string
): 'malayalam-english' | 'hindi-english' | null {
  const lower = text.toLowerCase();
  if (
    /\b(enthanu|entha|parayamo|manasilayo|cheyyam|engane|malayalam[-\s]?english|manglish)\b/i.test(
      lower
    )
  ) {
    return 'malayalam-english';
  }
  if (
    /\b(kya hai|kaise|samjhao|samjha|batao|hinglish|hindi[-\s]?english|hindi mein)\b/i.test(lower)
  ) {
    return 'hindi-english';
  }
  return null;
}

export function parseLanguageDirective(utterance: string): {
  requestedLanguage?: AiLanguage;
  requestedMixed?: 'malayalam-english' | 'hindi-english';
} {
  const lower = utterance.toLowerCase();
  if (/\b(malayalam[-\s]+english|manglish)\b/i.test(lower)) {
    return { requestedLanguage: 'Malayalam', requestedMixed: 'malayalam-english' };
  }
  if (/\b(hindi[-\s]+english|hinglish)\b/i.test(lower)) {
    return { requestedLanguage: 'Hindi', requestedMixed: 'hindi-english' };
  }
  if (/\b(switch to|speak in|explain in|respond in|answer in|in)\s+malayalam\b/i.test(lower)) {
    return { requestedLanguage: 'Malayalam' };
  }
  if (/\b(switch to|speak in|explain in|respond in|answer in|in)\s+hindi\b/i.test(lower)) {
    return { requestedLanguage: 'Hindi' };
  }
  if (/\b(switch to|speak in|explain in|respond in|answer in|in)\s+english\b/i.test(lower)) {
    return { requestedLanguage: 'English' };
  }
  const mixed = detectMixedLanguageCue(utterance);
  return mixed ? { requestedMixed: mixed } : {};
}

export function parseControlCommand(utterance: string): VoiceControlAction | undefined {
  const clean = utterance.trim().toLowerCase().replace(/[.!?]+$/g, '');

  if (/^(?:please\s+)?(?:pause|hold on|wait a second|pause reading)$/.test(clean)) {
    return 'pause';
  }
  if (/^(?:please\s+)?(?:continue|resume|keep going|go on|unpause|resume reading)$/.test(clean)) {
    return 'continue';
  }
  if (/^(?:please\s+)?(?:stop|stop reading|stop talking|be quiet|cancel|mute reading)$/.test(clean)) {
    return 'stop';
  }
  if (/\b(?:repeat|say that again|repeat that|repeat the last part|one more time)\b/i.test(clean)) {
    return 'repeat';
  }
  if (/^(?:please\s+)?(?:skip|skip this|next|next result|next track|skip forward)$/.test(clean)) {
    return 'skip';
  }
  if (/^(?:please\s+)?(?:go back|back|previous screen|return)$/.test(clean)) {
    return 'back';
  }
  if (/\b(?:start a new topic|new topic|clear conversation|reset topic|change topic)\b/i.test(clean)) {
    return 'new_topic';
  }
  if (/\b(?:bookmark this|save this note|bookmark that|save this insight|save for later)\b/i.test(clean)) {
    return 'bookmark';
  }

  return undefined;
}

const NAVIGATION_ROUTES: Array<{
  target: VoiceNavigationTarget;
  label: string;
  sectionRegex: RegExp;
}> = [
  {
    target: '/library',
    label: 'My Library',
    sectionRegex: /\b(?:my\s+library|library|saved\s+items|saved\s+resources|bookmarks\s+page)\b/i,
  },
  {
    target: '/explore',
    label: 'Explore',
    sectionRegex: /\b(?:explore|discover\s+page|discovery\s+page)\b/i,
  },
  {
    target: '/news',
    label: 'News Desk',
    sectionRegex: /\b(?:news|news\s+desk|news\s+section|headlines\s+page)\b/i,
  },
  {
    target: '/listen',
    label: 'Listen',
    sectionRegex: /\b(?:listen|audio\s+player|listen\s+page)\b/i,
  },
  {
    target: '/',
    label: 'Home',
    sectionRegex: /\b(?:home|home\s+page|main\s+screen|dashboard)\b/i,
  },
  {
    target: '/landing',
    label: 'About ELIO',
    sectionRegex: /\b(?:landing|landing\s+page|about\s+elio|overview\s+page)\b/i,
  },
];

export function parseNavigationCommand(
  utterance: string
): { target: VoiceNavigationTarget; label: string } | null {
  const trimmed = utterance.trim();
  const lower = trimmed.toLowerCase().replace(/[.!?]+$/g, '');

  // Reject conversational / informational questions so ordinary phrases never navigate accidentally
  if (
    /^(?:what|why|how|when|who|where|explain|tell me about|teach me|summarize|research|describe|compare)\b/i.test(
      lower
    ) &&
    !/\b(?:take me to|go to|navigate to)\b/i.test(lower)
  ) {
    return null;
  }

  const navVerbMatch = lower.match(
    /^(?:please\s+|can you\s+|could you\s+)?(?:go to|take me to|navigate to|open|show me|show|switch to|head to|visit|view)\s+(.+)$/i
  );
  if (!navVerbMatch) {
    return null;
  }

  const destinationPhrase = navVerbMatch[1]
    .replace(/^(?:the|my)\s+/i, '')
    .replace(/\s+(?:section|page|tab|screen|view)$/i, '')
    .trim();

  // Do not treat "open the first result" / "open the video" / "open news on quantum computing" as route navigation
  if (
    /\b(?:first|second|third|fourth|last|this|that|result|article|video|book|paper|it|about|on|for)\b/i.test(
      destinationPhrase
    )
  ) {
    return null;
  }

  for (const route of NAVIGATION_ROUTES) {
    if (route.sectionRegex.test(destinationPhrase)) {
      return { target: route.target, label: route.label };
    }
  }

  return null;
}

export function cleanVoiceSearchQuery(utterance: string, fallbackTopic = ''): string {
  const cleaned = utterance
    .replace(/[?.!]+$/g, '')
    .replace(
      /^(?:please\s+|can you\s+|could you\s+|hey elio\s+|elio\s+)?(?:what(?:'s| is| are)\s+(?:the\s+)?(?:latest|recent|current|new|today's)\s+(?:news|headlines|updates|stories|breakthroughs|discoveries|research|developments|articles)\s+(?:on|about|in|for|regarding)\s+)/i,
      ''
    )
    .replace(
      /^(?:please\s+|can you\s+|could you\s+)?(?:search|find|look up|get|show me|fetch|discover|research|explore|give me)\s+(?:for\s+)?(?:the\s+)?(?:latest|recent|current|top|best|some|any)?\s*(?:news|headlines|articles|stories|scientific\s+papers|research\s+papers|studies|breakthroughs|discoveries|research|youtube\s+videos|videos|lectures|tutorials|books|textbooks|resources|results)\s+(?:on|about|in|for|explaining|covering|regarding)?\s*/i,
      ''
    )
    .replace(
      /^(?:research|explain|teach me about|teach me|what is|what are|tell me about|quiz me on|quiz me about|summarize)\s+/i,
      ''
    )
    .replace(/\b(?:the latest breakthroughs in|recent breakthroughs in|recent discoveries in|recent advances in|latest advances in)\b/gi, '')
    .replace(
      /\b(?:like i(?:'m| am)\s+(?:five|ten|10|5)|in simple words|in plain language|simply|step by step|in english|in malayalam|in hindi|in detail|for me)\b/gi,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();

  const extracted = extractVoiceSearchTopic(cleaned || utterance);
  const candidate = (cleaned.length >= 2 ? cleaned : extracted).trim();

  if (
    candidate.length >= 2 &&
    !/^(?:this|that|it|everything|so far|last part|next part|the first result|first result|second result|this article|this paper|this video|this book)$/i.test(
      candidate
    )
  ) {
    return candidate.slice(0, 140);
  }

  return fallbackTopic.trim();
}

export function detectExplanationStyle(
  utterance: string,
  defaultStyle: VoiceExplanationStyle = 'beginner'
): VoiceExplanationStyle {
  const lower = utterance.toLowerCase();
  if (
    /\b(simpler|simply|simple words|like i'?m (?:five|ten|10)|beginner|eli5|easy terms|plain english)\b/i.test(
      lower
    )
  ) {
    return 'beginner';
  }
  if (/\b(example|real[- ]world|analogy|for instance)\b/i.test(lower)) {
    return 'example';
  }
  if (/\b(go deeper|deeper|advanced|technical|detail|rigorous)\b/i.test(lower)) {
    return 'deep';
  }
  if (/\b(story|narrative|like a story)\b/i.test(lower)) {
    return 'story';
  }
  return defaultStyle;
}

export function classifyVoiceIntent(
  utterance: string,
  context: VoiceIntentContext = {}
): VoiceRoutedIntent {
  const clean = utterance.trim();
  const lower = clean.toLowerCase();
  const fallbackTopic = context.currentTopic && context.currentTopic !== 'Curiosity Explorer'
    ? context.currentTopic
    : '';

  const langDirective = parseLanguageDirective(clean);
  const style = detectExplanationStyle(clean, context.activeStyle ?? 'beginner');
  const ordinalIndex = parseOrdinalSelection(clean);
  const referencesActiveItem =
    ordinalIndex !== undefined ||
    /\b(?:this\s+(?:article|paper|video|book|story|result)|that\s+(?:article|paper|video|book|story|result)|the\s+(?:article|paper|video|book|story|result)|it)\b/i.test(
      lower
    );

  // 1. Explicit voice control commands ("Pause", "Continue", "Stop reading", "Repeat", "Skip", "Go back", "Start a new topic")
  const controlAction = parseControlCommand(clean);
  if (controlAction) {
    return {
      category: 'control',
      controlAction,
      query: fallbackTopic,
      style,
      ...langDirective,
      confidence: 'explicit',
    };
  }

  // 2. Explicit app section navigation ("Go to my library", "Open News", "Take me to Explore")
  const nav = parseNavigationCommand(clean);
  if (nav) {
    return {
      category: 'navigation',
      navigationTarget: nav.target,
      navigationLabel: nav.label,
      query: fallbackTopic,
      ...langDirective,
      confidence: 'explicit',
    };
  }

  // 3. Read aloud / Open ordinal result ("Read the first result", "Read it aloud", "Play the first video")
  const wantsReadOrPlay =
    /\b(?:read|listen to|play|open|speak)\b/i.test(lower) &&
    (ordinalIndex !== undefined ||
      /\b(?:aloud|out loud|this article|that article|this story|this result|the article|it)\b/i.test(
        lower
      ));
  if (wantsReadOrPlay && (context.hasResults || context.hasSelectedResult || ordinalIndex !== undefined)) {
    return {
      category: 'read_aloud',
      query: fallbackTopic,
      ordinalIndex,
      referencesActiveItem: true,
      style,
      ...langDirective,
      confidence: ordinalIndex !== undefined ? 'explicit' : 'contextual',
    };
  }

  // 4. Summarize article / result / session ("Summarize this article", "Summarize the second result", "Summarize everything so far")
  const wantsSummary = /\b(?:summarize|summary|sum up|key takeaways|takeaways|tldr|tl;dr|recap)\b/i.test(
    lower
  );
  if (wantsSummary) {
    const query = cleanVoiceSearchQuery(clean, fallbackTopic);
    return {
      category: 'summarize',
      query,
      ordinalIndex,
      referencesActiveItem:
        referencesActiveItem ||
        Boolean(context.hasSelectedResult && !/\b(?:everything|so far|conversation|session)\b/i.test(lower)),
      style,
      ...langDirective,
      confidence: referencesActiveItem ? 'explicit' : 'contextual',
    };
  }

  // 5. Guided lessons & quizzes ("Teach me X step by step", "Quiz me on X", "Next part", or answering pending quiz)
  const wantsQuiz = /\b(quiz me|test me|ask me a question|check my understanding)\b/i.test(lower);
  const wantsLesson =
    /\b(teach me|step[- ]by[- ]step|guided lesson|next step|next part|continue lesson)\b/i.test(
      lower
    );
  if (wantsQuiz || wantsLesson || (context.hasPendingQuiz && !/\b(explain|find|search|news|research|videos|books)\b/i.test(lower))) {
    return {
      category: 'lesson_quiz',
      query: cleanVoiceSearchQuery(clean, fallbackTopic) || 'Curiosity Explorer',
      lessonRequested: wantsLesson,
      quizRequested: wantsQuiz || Boolean(context.hasPendingQuiz),
      style: wantsQuiz ? 'quiz' : style,
      ...langDirective,
      confidence: 'explicit',
    };
  }

  // 6. YouTube Video Search
  const wantsVideo =
    /\b(?:youtube|video|videos|lecture|lectures|tutorial|tutorials|documentary|documentaries|watch)\b/i.test(
      lower
    ) &&
    !/\b(?:explain why videos|history of youtube)\b/i.test(lower);
  if (wantsVideo) {
    return {
      category: 'video_search',
      query: cleanVoiceSearchQuery(clean, fallbackTopic),
      ordinalIndex,
      style,
      ...langDirective,
      confidence: 'explicit',
    };
  }

  // 7. Google Books Search
  const wantsBooks =
    /\b(?:book|books|textbook|textbooks|monograph|ebooks|ebook|reading list)\b/i.test(lower) &&
    !/\b(?:bookmark)\b/i.test(lower);
  if (wantsBooks) {
    return {
      category: 'book_search',
      query: cleanVoiceSearchQuery(clean, fallbackTopic),
      ordinalIndex,
      style,
      ...langDirective,
      confidence: 'explicit',
    };
  }

  // 8. Latest News / Current Events
  const wantsNews =
    /\b(?:latest news|current news|recent news|news about|news on|headlines|current events|breaking news|what's happening|what happened recently|in the news)\b/i.test(
      lower
    ) ||
    (/\bnews\b/i.test(lower) && /\b(?:latest|recent|today|current|about|on)\b/i.test(lower));
  if (wantsNews) {
    return {
      category: 'news',
      query: cleanVoiceSearchQuery(clean, fallbackTopic),
      style,
      ...langDirective,
      confidence: 'explicit',
    };
  }

  // 9. Research / Scientific Discoveries
  const wantsResearch =
    /\b(?:research|scientific|science papers|academic|papers|studies|study|journal|journals|peer[- ]reviewed|breakthroughs|discoveries|findings|literature)\b/i.test(
      lower
    );
  if (wantsResearch) {
    return {
      category: 'research',
      query: cleanVoiceSearchQuery(clean, fallbackTopic),
      style,
      ...langDirective,
      confidence: 'explicit',
    };
  }

  // 10. General Resource / Web Discovery
  const wantsResourceDiscovery =
    /\b(?:find\s+(?:articles|resources|sources|materials|guides)|search\s+(?:the\s+web|for|articles|resources)|look up|discover\s+resources|show\s+resources)\b/i.test(
      lower
    );
  if (wantsResourceDiscovery) {
    return {
      category: 'resource_discovery',
      query: cleanVoiceSearchQuery(clean, fallbackTopic),
      style,
      ...langDirective,
      confidence: 'explicit',
    };
  }

  // 11. Contextual follow-up referencing selected article/result/topic
  const isContextualFollowUp =
    referencesActiveItem ||
    (Boolean(fallbackTopic) &&
      (/^(?:why|how|what about|compare|give me|explain that|tell me more|go deeper|make it simpler)/i.test(
        lower
      ) ||
        /\b(?:more simply|example|analogy|deeper|story|misconceptions|connect|mean)\b/i.test(
          lower
        )));

  if (isContextualFollowUp) {
    return {
      category: 'followup',
      query: fallbackTopic || cleanVoiceSearchQuery(clean, ''),
      ordinalIndex,
      referencesActiveItem,
      style,
      ...langDirective,
      confidence: 'contextual',
    };
  }

  // 12. General Knowledge / Explanation
  return {
    category: 'knowledge',
    query: cleanVoiceSearchQuery(clean, fallbackTopic) || clean,
    style,
    ...langDirective,
    confidence: 'heuristic',
  };
}
