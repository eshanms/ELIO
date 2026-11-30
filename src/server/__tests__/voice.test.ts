import fs from 'fs';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  AIProviderError,
  DemoAIProvider,
  GeminiAIProvider,
  analyzeVoiceUtterance,
  createAIProvider,
  sanitizeAiVoiceInput,
  type AIProvider,
} from '../ai/provider.ts';
import { createApp } from '../app.ts';
import type { AppConfig } from '../config.ts';
import { initializeDatabase, type ElioDatabase } from '../db.ts';
import {
  buildContinuePromptFromSession,
  formatSpeechRecognitionError,
  getVoiceStatusLabel,
  makeBookmarkFromTurn,
  resolveSelectionFromAiLanguage,
  resolveVoiceLanguageChoice,
} from '../../services/voice/voiceController.ts';
import {
  classifyVoiceIntent,
  parseControlCommand,
  parseNavigationCommand,
  parseOrdinalSelection,
} from '../../services/voice/intentRouter.ts';

describe('ELIO Voice Mode — Directives, Gemini Failover, API Routes, SQLite & Controller', () => {
  let elioDb: ElioDatabase;
  let app: ReturnType<typeof createApp>;

  const testConfig: AppConfig = {
    port: 3000,
    nodeEnv: 'test',
    dbPath: ':memory:',
    aiProvider: 'demo',
    hasGeminiKey: false,
    corsOrigins: ['http://localhost:3000'],
  };

  beforeAll(async () => {
    elioDb = await initializeDatabase(':memory:');
    const aiProvider = createAIProvider(testConfig.aiProvider, testConfig.hasGeminiKey);
    app = createApp(testConfig, elioDb, aiProvider);
  });

  afterAll(() => {
    elioDb.close();
  });

  it('sanitizes voice payloads and detects adaptive pedagogy, discovery, quiz, bookmark, and language switches', () => {
    expect(sanitizeAiVoiceInput({})).toBeNull();
    expect(sanitizeAiVoiceInput({ utterance: '   ' })).toBeNull();
    expect(sanitizeAiVoiceInput({ utterance: 'Explain entropy', language: 'Klingon' })).toBeNull();

    const valid = sanitizeAiVoiceInput({
      utterance: 'Explain entropy simply',
      language: 'Malayalam',
      mixedPreference: 'malayalam-english',
      style: 'beginner',
      history: [{ id: 't1', role: 'user', text: 'Hi', timestamp: '2026-11-30T00:00:00Z' }],
    });
    expect(valid?.language).toBe('Malayalam');
    expect(valid?.mixedPreference).toBe('malayalam-english');
    expect(valid?.history).toHaveLength(1);

    const simpler = analyzeVoiceUtterance('Explain quantum entanglement like I am 10');
    expect(simpler.style).toBe('beginner');
    expect(simpler.extractedTopic).toBe('quantum entanglement');

    const example = analyzeVoiceUtterance('Give me an example of spaced repetition');
    expect(example.style).toBe('example');

    const deep = analyzeVoiceUtterance('Go deeper into neural networks');
    expect(deep.style).toBe('deep');

    const lesson = analyzeVoiceUtterance('Teach me CRISPR step by step');
    expect(lesson.intent).toBe('lesson');
    expect(lesson.advanceLesson).toBe(true);

    const quiz = analyzeVoiceUtterance('Quiz me on photosynthesis');
    expect(quiz.intent).toBe('quiz');
    expect(quiz.extractedTopic).toBe('photosynthesis');

    const video = analyzeVoiceUtterance('Find videos about dark matter');
    expect(video.intent).toBe('discovery');
    expect(video.discoveryKind).toBe('video');

    const book = analyzeVoiceUtterance('Find books about orbital mechanics');
    expect(book.intent).toBe('discovery');
    expect(book.discoveryKind).toBe('book');

    const bookmark = analyzeVoiceUtterance('Bookmark this please');
    expect(bookmark.intent).toBe('bookmark');
    expect(bookmark.shouldBookmark).toBe(true);

    const langSwitch = analyzeVoiceUtterance('Switch to Malayalam-English please');
    expect(langSwitch.requestedLanguage).toBe('Malayalam');
    expect(langSwitch.requestedMixed).toBe('malayalam-english');
  });

  it('handles guided lessons, quizzes, repeat, recap, bookmarks, and mixed-language replies in DemoAIProvider', async () => {
    const demo = new DemoAIProvider();

    const step1 = await demo.voiceConverse({
      utterance: 'Teach me spaced repetition step by step',
      language: 'English',
      lessonStep: 0,
    });
    expect(step1.intent).toBe('lesson');
    expect(step1.lessonStep).toBe(1);
    expect(step1.lessonTotalSteps).toBe(4);
    expect(step1.spokenText).toContain('Lesson step 1 of 4');

    const quizPrompt = await demo.voiceConverse({
      utterance: 'Quiz me on spaced repetition',
      topic: 'Spaced repetition',
      language: 'English',
    });
    expect(quizPrompt.intent).toBe('quiz');
    expect(quizPrompt.quizQuestion).toBeTruthy();

    const quizAnswer = await demo.voiceConverse({
      utterance: 'Reviewing right before forgetting strengthens long term memory pathways',
      topic: 'Spaced repetition',
      mode: 'quiz',
      quizPendingQuestion: quizPrompt.quizQuestion,
      language: 'English',
    });
    expect(quizAnswer.quizAnswerFeedback).toBe('correct');

    const repeat = await demo.voiceConverse({
      utterance: 'Repeat the last part',
      topic: 'Spaced repetition',
      language: 'English',
      history: [
        { role: 'elio', text: 'Spaced intervals reinforce recall.' },
      ],
    });
    expect(repeat.spokenText).toContain('Spaced intervals reinforce recall.');

    const manglish = await demo.voiceConverse({
      utterance: 'Spaced repetition enthanu simply parayamo?',
      language: 'Malayalam',
      mixedPreference: 'malayalam-english',
    });
    expect(manglish.language).toBe('Malayalam');
    expect(manglish.detectedMixedStyle).toBe('malayalam-english');
    expect(manglish.spokenText).toContain('Malayalam-English');
  });

  it('supports GeminiAIProvider voiceConverse with automatic model failover and clean spoken output', async () => {
    let attempts = 0;
    const gemini = new GeminiAIProvider({
      apiKey: 'test-gemini-secret-xyz',
      model: 'gemini-3.8-flash',
      fallbackModels: ['gemini-3.5-flash', 'gemini-3.5-flash-lite'],
      generator: {
        generateJson: async () => {
          attempts++;
          if (attempts === 1) {
            throw new Error('429 Rate limited');
          }
          return JSON.stringify({
            spokenText:
              '**Spaced repetition** spaces out your reviews just before you forget, locking ideas into long-term memory.',
            topic: 'Spaced repetition',
            suggestedFollowUps: ['Give me an example', 'Quiz me on this', 'Go deeper'],
          });
        },
      },
    });

    const reply = await gemini.voiceConverse({
      utterance: 'Explain spaced repetition',
      language: 'English',
    });
    expect(attempts).toBe(2);
    expect(reply.mode).toBe('live');
    expect(reply.model).toBe('gemini-3.5-flash');
    expect(reply.fallbackUsed).toBe(true);
    expect(reply.attemptCount).toBe(2);
    expect(reply.spokenText).not.toContain('**');
    expect(JSON.stringify(reply)).not.toContain('test-gemini-secret-xyz');
  });

  it('serves POST /api/ai/voice, GET/POST /api/voice/session, and POST/DELETE /api/voice/bookmarks across SQLite reloads', async () => {
    const badVoice = await request(app).post('/api/ai/voice').send({ utterance: '' });
    expect(badVoice.status).toBe(400);

    const badLang = await request(app)
      .post('/api/ai/voice')
      .send({ utterance: 'Hello ELIO', language: 'Klingon' });
    expect(badLang.status).toBe(400);

    const voiceRes = await request(app)
      .post('/api/ai/voice')
      .send({
        utterance: 'Explain black holes simply',
        language: 'English',
      });
    expect(voiceRes.status).toBe(200);
    expect(voiceRes.body.spokenText).toContain('black holes');
    expect(voiceRes.body.language).toBe('English');

    // Failing provider propagates status code cleanly
    const errProvider: AIProvider = {
      name: 'gemini',
      getStatus: () => ({ provider: 'gemini', configured: true, mode: 'live' }),
      explain: async () => {
        throw new AIProviderError('rate_limited', 'Rate limit hit', 429);
      },
      explainTopic: async () => {
        throw new AIProviderError('rate_limited', 'Rate limit hit', 429);
      },
      summarizeResource: async () => {
        throw new AIProviderError('rate_limited', 'Rate limit hit', 429);
      },
      voiceConverse: async () => {
        throw new AIProviderError('rate_limited', 'Voice rate limit hit', 429);
      },
    };
    const errApp = createApp(testConfig, elioDb, errProvider);
    const errVoiceRes = await request(errApp)
      .post('/api/ai/voice')
      .send({ utterance: 'Hello' });
    expect(errVoiceRes.status).toBe(429);
    expect(errVoiceRes.body.error.message).toBe('Voice rate limit hit');

    // Test real SQLite disk persistence for voice sessions and bookmarks
    const tmpDbPath = path.resolve(process.cwd(), 'data', 'test-voice-persistence.db');
    if (fs.existsSync(tmpDbPath)) {
      fs.unlinkSync(tmpDbPath);
    }

    const db1 = await initializeDatabase(tmpDbPath);
    const app1 = createApp(testConfig, db1, createAIProvider('demo', false));

    const saveSession = await request(app1)
      .post('/api/voice/session')
      .send({
        sessionId: 'voice-main',
        topic: 'Spaced repetition',
        language: 'Malayalam',
        style: 'example',
        mode: 'lesson',
        lessonStep: 2,
        summary: 'Covered forgetting curves and scheduling.',
        history: [
          {
            id: 'turn-1',
            role: 'user',
            text: 'Teach me spaced repetition',
            timestamp: '2026-11-30T00:00:00Z',
          },
          {
            id: 'turn-2',
            role: 'elio',
            text: 'Spaced repetition reviews right before forgetting.',
            timestamp: '2026-11-30T00:00:05Z',
          },
        ],
      });
    expect(saveSession.status).toBe(200);
    expect(saveSession.body.session.topic).toBe('Spaced repetition');

    const badBookmark = await request(app1).post('/api/voice/bookmarks').send({ topic: '' });
    expect(badBookmark.status).toBe(400);

    const addBookmark = await request(app1).post('/api/voice/bookmarks').send({
      topic: 'Spaced repetition',
      excerpt: 'Review right before forgetting to reinforce neural pathways.',
      language: 'English',
    });
    expect(addBookmark.status).toBe(201);
    expect(addBookmark.body.bookmarks).toHaveLength(1);
    const bookmarkId = addBookmark.body.bookmarks[0].id as string;
    db1.close();

    // Reload from disk and verify session + bookmarks survive
    const db2 = await initializeDatabase(tmpDbPath);
    const app2 = createApp(testConfig, db2, createAIProvider('demo', false));
    const loaded = await request(app2).get('/api/voice/session');
    expect(loaded.status).toBe(200);
    expect(loaded.body.session.topic).toBe('Spaced repetition');
    expect(loaded.body.session.lessonStep).toBe(2);
    expect(loaded.body.session.history).toHaveLength(2);
    expect(loaded.body.bookmarks).toHaveLength(1);

    const delRes = await request(app2).delete(`/api/voice/bookmarks/${bookmarkId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.bookmarks).toHaveLength(0);
    db2.close();

    if (fs.existsSync(tmpDbPath)) {
      fs.unlinkSync(tmpDbPath);
    }
  });

  it('formats mic permission errors, language presets, status labels, resume prompts, and bookmarks in voiceController', () => {
    const manglishChoice = resolveVoiceLanguageChoice('Malayalam-English');
    expect(manglishChoice.aiLanguage).toBe('Malayalam');
    expect(manglishChoice.mixedPreference).toBe('malayalam-english');

    expect(resolveSelectionFromAiLanguage('Hindi', 'hindi-english')).toBe('Hindi-English');
    expect(resolveSelectionFromAiLanguage('Malayalam')).toBe('Malayalam');
    expect(resolveSelectionFromAiLanguage('English')).toBe('English');

    expect(formatSpeechRecognitionError('not-allowed')).toContain('Microphone permission was blocked');
    expect(formatSpeechRecognitionError('audio-capture')).toContain('No microphone was detected');
    expect(getVoiceStatusLabel('speaking')).toBe('ELIO speaking');
    expect(getVoiceStatusLabel('listening')).toBe('Listening...');

    const resumePrompt = buildContinuePromptFromSession({
      topic: 'Quantum optics',
      history: [],
      summary: 'Explored photons and wave-particle duality.',
    });
    expect(resumePrompt).toContain('Quantum optics');
    expect(resumePrompt).toContain('Explored photons');

    const bm = makeBookmarkFromTurn(
      'Quantum optics',
      { id: '1', role: 'elio', text: 'Photons exhibit wave interference.', timestamp: '2026-11-30T00:00:00Z' },
      'English'
    );
    expect(bm?.topic).toBe('Quantum optics');
    expect(bm?.excerpt).toContain('Photons exhibit wave interference');
    expect(makeBookmarkFromTurn('Test', undefined, 'English')).toBeNull();
  });

  it('classifies all 12 voice-driven intent categories, ordinal selections, controls, and accidental-navigation guards', () => {
    // Controls
    expect(parseControlCommand('Pause')).toBe('pause');
    expect(parseControlCommand('Continue')).toBe('continue');
    expect(parseControlCommand('Stop reading')).toBe('stop');
    expect(parseControlCommand('Repeat that')).toBe('repeat');
    expect(parseControlCommand('Skip')).toBe('skip');
    expect(parseControlCommand('Go back')).toBe('back');
    expect(parseControlCommand('Start a new topic')).toBe('new_topic');
    expect(classifyVoiceIntent('Stop reading').category).toBe('control');

    // Navigation & anti-accidental-navigation guards
    expect(parseNavigationCommand('Go to my library')?.target).toBe('/library');
    expect(parseNavigationCommand('Open News')?.target).toBe('/news');
    expect(parseNavigationCommand('Take me to Explore')?.target).toBe('/explore');
    expect(parseNavigationCommand('What is a public library?')).toBeNull();
    expect(parseNavigationCommand('Open the first result')).toBeNull();
    expect(parseNavigationCommand('Show news on quantum computing')).toBeNull();

    // News, Research, Discovery, Videos, Books
    const newsIntent = classifyVoiceIntent('What is the latest news on fusion energy?');
    expect(newsIntent.category).toBe('news');
    expect(newsIntent.query.toLowerCase()).toContain('fusion energy');

    const researchIntent = classifyVoiceIntent('Find scientific research on CRISPR');
    expect(researchIntent.category).toBe('research');
    expect(researchIntent.query.toLowerCase()).toContain('crispr');

    const discoveryIntent = classifyVoiceIntent('Find resources on machine learning');
    expect(discoveryIntent.category).toBe('resource_discovery');
    expect(discoveryIntent.query.toLowerCase()).toContain('machine learning');

    const videoIntent = classifyVoiceIntent('Find YouTube videos on neural networks');
    expect(videoIntent.category).toBe('video_search');
    expect(videoIntent.query.toLowerCase()).toContain('neural networks');

    const bookIntent = classifyVoiceIntent('Find books on astrophysics');
    expect(bookIntent.category).toBe('book_search');
    expect(bookIntent.query.toLowerCase()).toContain('astrophysics');

    // Ordinal & Active Item commands
    expect(parseOrdinalSelection('Read the first result')).toBe(0);
    expect(parseOrdinalSelection('Summarize the third result')).toBe(2);
    expect(parseOrdinalSelection('Open the last result')).toBe(-1);

    const readFirst = classifyVoiceIntent('Read the first result', {
      hasResults: true,
      resultCount: 3,
      currentTopic: 'Fusion energy',
    });
    expect(readFirst.category).toBe('read_aloud');
    expect(readFirst.ordinalIndex).toBe(0);

    const summarizeItem = classifyVoiceIntent('Summarize this article', {
      hasSelectedResult: true,
      currentTopic: 'Fusion energy',
    });
    expect(summarizeItem.category).toBe('summarize');
    expect(summarizeItem.referencesActiveItem).toBe(true);

    // Contextual Follow-up & Lesson/Quiz & Knowledge
    const followUp = classifyVoiceIntent('Explain this article in simple words', {
      hasSelectedResult: true,
      currentTopic: 'CRISPR',
    });
    expect(followUp.category).toBe('followup');
    expect(followUp.style).toBe('beginner');

    const lessonIntent = classifyVoiceIntent('Teach me spaced repetition step by step');
    expect(lessonIntent.category).toBe('lesson_quiz');
    expect(lessonIntent.lessonRequested).toBe(true);

    const knowledgeIntent = classifyVoiceIntent('Explain photosynthesis');
    expect(knowledgeIntent.category).toBe('knowledge');
    expect(knowledgeIntent.query.toLowerCase()).toContain('photosynthesis');
  });

  it('grounds voice responses in live news/research context and stays honest when search is unavailable', async () => {
    const newsGround = await request(app)
      .post('/api/ai/voice')
      .send({
        utterance: 'What is the latest news on ocean robotics?',
        intentCategory: 'news',
        searchContext: [
          {
            id: 'n1',
            kind: 'news',
            title: 'Autonomous Gliders Map Polar Currents',
            source: 'Nature Briefing',
            publishedLabel: 'Nov 29, 2026',
            summary: 'New battery gliders operated beneath Antarctic ice shelves.',
          },
        ],
      });
    expect(newsGround.status).toBe(200);
    expect(newsGround.body.routedCategory).toBe('news');
    expect(newsGround.body.spokenText).toContain('Autonomous Gliders Map Polar Currents');
    expect(newsGround.body.spokenText).toContain('Nature Briefing');

    const researchGround = await request(app)
      .post('/api/ai/voice')
      .send({
        utterance: 'Find research on sleep consolidation',
        intentCategory: 'research',
        searchContext: [
          {
            id: 'r1',
            kind: 'research',
            title: 'Slow-Wave Oscillations in Hippocampal Replay',
            source: 'OpenAlex',
            publishedLabel: '2025',
            summary: 'Slow oscillations synchronize cortical memory consolidation.',
          },
          {
            id: 'n2',
            kind: 'news',
            title: 'Sleep Lab Releases Open Dataset',
            source: 'ScienceDaily',
            publishedLabel: 'Nov 28, 2026',
          },
        ],
      });
    expect(researchGround.status).toBe(200);
    expect(researchGround.body.spokenText).toContain('Peer-reviewed research');
    expect(researchGround.body.spokenText).toContain('Slow-Wave Oscillations in Hippocampal Replay');
    expect(researchGround.body.spokenText).toContain('Related recent reporting');

    const unavailableGround = await request(app)
      .post('/api/ai/voice')
      .send({
        utterance: 'Latest news on quantum chips',
        intentCategory: 'news',
        searchUnavailableReason: 'Live RSS news feeds are currently unavailable.',
      });
    expect(unavailableGround.status).toBe(200);
    expect(unavailableGround.body.spokenText).toContain('Live RSS news feeds are currently unavailable');
    expect(unavailableGround.body.spokenText).toContain('cannot fabricate headlines');
  });
});

