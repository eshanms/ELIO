import { describe, expect, it } from 'vitest';
import {
  AIProviderError,
  DemoAIProvider,
  GeminiAIProvider,
  createAIProvider,
  detectMixedLanguageStyle,
  getContentAvailabilityNotice,
  sanitizeAiExplainInput,
  sanitizeAiSummarizeInput,
} from '../ai/provider.ts';
import { AI_SUPPORTED_LANGUAGES, normalizeAiLanguage } from '../../utils/aiLanguages.ts';

describe('AI Learning Assistant — Validation, Explain, Summarize & Error Handling', () => {
  it('validates explain and summarize inputs and strips unsafe resource URLs', () => {
    expect(sanitizeAiExplainInput({})).toBeNull();
    expect(sanitizeAiExplainInput({ topic: '   ' })).toBeNull();

    const validExplain = sanitizeAiExplainInput({
      topic: '  Quantum   computing  ',
      level: 'Intermediate',
      question: 'Why are qubits fragile?',
      resource: {
        title: 'Quantum Error Correction',
        url: 'javascript:alert(1)',
        contentAvailability: 'abstract',
        content: 'Qubits experience decoherence due to environmental noise.',
      },
    });
    expect(validExplain).not.toBeNull();
    expect(validExplain?.topic).toBe('Quantum computing');
    expect(validExplain?.level).toBe('Intermediate');
    expect(validExplain?.resource?.url).toBeUndefined();

    expect(sanitizeAiSummarizeInput({})).toBeNull();
    expect(sanitizeAiSummarizeInput({ resource: { title: '' } })).toBeNull();

    const validSummary = sanitizeAiSummarizeInput({
      action: 'takeaways',
      resource: {
        title: 'Perovskite Solar Overview',
        url: 'https://news.mit.edu/perovskite',
        contentAvailability: 'excerpt',
        content: 'Encapsulation extends stability past 2,000 hours.',
      },
    });
    expect(validSummary?.action).toBe('takeaways');
    expect(validSummary?.resource.url).toBe('https://news.mit.edu/perovskite');
  });

  it('supports Beginner, Intermediate, and Advanced explanations and follow-ups in Demo Mode without keys', async () => {
    const provider = createAIProvider('gemini', false);
    expect(provider.name).toBe('demo');
    expect(provider.getStatus()).toMatchObject({
      provider: 'demo',
      configured: true,
      mode: 'demo',
    });

    const beginner = await provider.explainTopic({
      topic: 'Spaced repetition',
      level: 'Beginner',
    });
    expect(beginner.aiGenerated).toBe(true);
    expect(beginner.mode).toBe('demo');
    expect(beginner.level).toBe('Beginner');
    expect(beginner.label).toContain('Demo Mode');
    expect(beginner.analogy).toBeDefined();
    expect(beginner.keyPoints.length).toBeGreaterThanOrEqual(3);

    const advanced = await provider.explainTopic({
      topic: 'Spaced repetition',
      level: 'Advanced',
      question: 'How do decay curves inform scheduling?',
    });
    expect(advanced.level).toBe('Advanced');
    expect(advanced.headline).toContain('Follow-Up');
    expect(advanced.explanation).toContain('How do decay curves inform scheduling?');
  });

  it('summarizes supplied excerpts and transparently indicates abstract/metadata-only boundaries', async () => {
    const demo = new DemoAIProvider();

    const abstractSummary = await demo.summarizeResource({
      action: 'summarize',
      question: 'Does this improve coastal forecasting?',
      resource: {
        title: 'Transformers for Coastal Flood Forecasting',
        source: 'OpenAlex',
        kind: 'research',
        content:
          'Attention architectures improve 72-hour coastal surge forecasting across tide gauges. Error dropped by 18% compared with baseline autoregressive models.',
        contentAvailability: 'abstract',
      },
    });
    expect(abstractSummary.aiGenerated).toBe(true);
    expect(abstractSummary.contentAvailability).toBe('abstract');
    expect(abstractSummary.contentNotice).toContain('abstract');
    expect(abstractSummary.contentNotice).toContain('full paper text was not retrieved');
    expect(abstractSummary.summary).toContain('Attention architectures improve 72-hour');
    expect(abstractSummary.keyTakeaways.length).toBeGreaterThan(0);
    expect(abstractSummary.answer).toContain('Attention architectures');

    const metadataOnly = await demo.summarizeResource({
      action: 'takeaways',
      question: 'What was the sample size?',
      resource: {
        title: 'Closed-Access Study on Sleep Architecture',
        source: 'Crossref',
        kind: 'research',
        contentAvailability: 'metadata_only',
      },
    });
    expect(metadataOnly.contentAvailability).toBe('metadata_only');
    expect(metadataOnly.summary).toContain('Only title and source metadata are currently available');
    expect(metadataOnly.answer).toContain('only title/source metadata is available');
    expect(getContentAvailabilityNotice('description', 'YouTube')).toContain(
      'no transcript or full body text'
    );
  });

  it('parses live Gemini JSON explanations and summaries without leaking API keys', async () => {
    const secret = 'test-gemini-secret-abc';
    const provider = new GeminiAIProvider({
      apiKey: secret,
      generator: {
        generateJson: async ({ prompt }) => {
          if (prompt.includes('Action: Summarize resource')) {
            return JSON.stringify({
              summary: 'Solar tandem encapsulation prevented moisture degradation over 2,000 hours.',
              keyTakeaways: ['Tandem design retained stability', 'Moisture barrier was decisive'],
              answer: 'Only the publisher excerpt was available; full experimental parameters are in the paper.',
              suggestedFollowUps: ['What causes moisture degradation?'],
            });
          }
          return JSON.stringify({
            headline: 'Understanding Neural Networks',
            explanation: 'Neural networks adjust connection weights iteratively using training examples.',
            keyPoints: ['Weighted connections', 'Iterative training'],
            analogy: 'Like tuning dials on a sound mixer until the mix is clear.',
            suggestedFollowUps: ['What is backpropagation?'],
          });
        },
      },
    });

    expect(provider.getStatus()).toMatchObject({
      provider: 'gemini',
      configured: true,
      mode: 'live',
    });

    const explain = await provider.explainTopic({
      topic: 'Neural networks',
      level: 'Beginner',
    });
    expect(explain.mode).toBe('live');
    expect(explain.label).toContain('Gemini');
    expect(explain.explanation).toContain('connection weights');
    expect(JSON.stringify(explain)).not.toContain(secret);

    const summary = await provider.summarizeResource({
      action: 'summarize',
      resource: {
        title: 'Perovskite Tandems',
        source: 'MIT News',
        content: 'Encapsulation blocked moisture ingress for 2,000 hours.',
        contentAvailability: 'excerpt',
      },
    });
    expect(summary.mode).toBe('live');
    expect(summary.keyTakeaways).toHaveLength(2);
    expect(summary.contentNotice).toContain('publisher excerpt');
    expect(JSON.stringify(summary)).not.toContain(secret);
  });

  it('maps Gemini rate limits, invalid responses, and timeouts to structured AIProviderError without leaking secrets', async () => {
    const secret = 'secret-gemini-key-xyz';

    const rateLimited = new GeminiAIProvider({
      apiKey: secret,
      generator: {
        generateJson: async () => {
          throw new Error(`429 RESOURCE_EXHAUSTED with key ${secret}`);
        },
      },
    });
    await expect(
      rateLimited.explainTopic({ topic: 'Physics', level: 'Beginner' })
    ).rejects.toMatchObject({
      statusCode: 429,
      reason: 'rate_limited',
    });

    const invalidJson = new GeminiAIProvider({
      apiKey: secret,
      generator: {
        generateJson: async () => 'not json {',
      },
    });
    await expect(
      invalidJson.summarizeResource({
        resource: { title: 'Test', contentAvailability: 'metadata_only' },
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      reason: 'invalid_response',
    });

    const timedOut = new GeminiAIProvider({
      apiKey: secret,
      timeoutMs: 15,
      generator: {
        generateJson: async () =>
          new Promise((resolve) => setTimeout(() => resolve('{}'), 100)),
      },
    });
    await expect(
      timedOut.explainTopic({ topic: 'Astronomy', level: 'Beginner' })
    ).rejects.toBeInstanceOf(AIProviderError);
  });

  it('validates supported AI languages, defaults omitted input to English, and detects mixed-language queries', async () => {
    expect(AI_SUPPORTED_LANGUAGES).toHaveLength(10);
    expect(normalizeAiLanguage(undefined)).toBe('English');
    expect(normalizeAiLanguage('')).toBe('English');
    expect(normalizeAiLanguage('malayalam')).toBe('Malayalam');
    expect(normalizeAiLanguage('ml-IN')).toBe('Malayalam');
    expect(normalizeAiLanguage('हिन्दी')).toBe('Hindi');
    expect(normalizeAiLanguage('ar')).toBe('Arabic');
    expect(normalizeAiLanguage('Klingon')).toBeNull();
    expect(normalizeAiLanguage(42)).toBeNull();

    expect(sanitizeAiExplainInput({ topic: 'Physics', language: 'Klingon' })).toBeNull();
    expect(
      sanitizeAiSummarizeInput({
        resource: { title: 'Test', contentAvailability: 'metadata_only' },
        language: 'Klingon',
      })
    ).toBeNull();

    expect(detectMixedLanguageStyle('enthanu quantum computing?')).toBe('malayalam-english');
    expect(detectMixedLanguageStyle('machine learning kya hai samjhao')).toBe('hindi-english');
    expect(detectMixedLanguageStyle('how does photosynthesis work?')).toBeNull();

    const demo = new DemoAIProvider();
    const mlExplain = await demo.explainTopic({
      topic: 'Quantum computing',
      level: 'Beginner',
      language: 'Malayalam',
      question: 'enthanu qubit?',
    });
    expect(mlExplain.language).toBe('Malayalam');
    expect(mlExplain.languageCode).toBe('ml-IN');
    expect(mlExplain.label).toContain('Malayalam');
    expect(mlExplain.explanation).toContain('മലയാളം');
    expect(mlExplain.explanation).toContain('Malayalam-English');

    const hiSummary = await demo.summarizeResource({
      action: 'summarize',
      language: 'Hindi',
      question: 'iska matlab kya hai?',
      resource: {
        title: 'Solar Perovskite Cells',
        source: 'MIT News',
        content: 'Encapsulation improved durability past 2,000 hours.',
        contentAvailability: 'excerpt',
      },
    });
    expect(hiSummary.language).toBe('Hindi');
    expect(hiSummary.languageCode).toBe('hi-IN');
    expect(hiSummary.summary).toContain('हिन्दी');
    expect(hiSummary.answer).toContain('Hindi-English');
  });

  it('instructs GeminiAIProvider prompts and response schemas with the selected language', async () => {
    const capturedCalls: Array<{
      systemInstruction: string;
      prompt: string;
      schema: Record<string, unknown>;
    }> = [];

    const provider = new GeminiAIProvider({
      apiKey: 'mock-gemini-key',
      generator: {
        generateJson: async (params) => {
          capturedCalls.push(params);
          if (params.prompt.includes('Action: Summarize resource')) {
            return JSON.stringify({
              summary: 'Resumen breve en Español sobre Perovskite Tandems.',
              keyTakeaways: ['Mejor estabilidad'],
              answer: 'El encapsulamiento protegió la celda.',
              suggestedFollowUps: ['¿Cómo funciona el encapsulamiento?'],
            });
          }
          return JSON.stringify({
            headline: 'Quantum Computing (ക്വാണ്ടം കമ്പ്യൂട്ടിംഗ്)',
            explanation: 'ക്വാണ്ടം കമ്പ്യൂട്ടിംഗ് qubits ഉപയോഗിച്ച് പ്രവർത്തിക്കുന്നു.',
            keyPoints: ['Qubits superposition ഉപയോഗിക്കുന്നു'],
            analogy: 'ഒരു നാണയം കറങ്ങുന്നത് പോലെ.',
            suggestedFollowUps: ['entanglement എന്താണ്?'],
          });
        },
      },
    });

    const explainRes = await provider.explainTopic({
      topic: 'Quantum Computing',
      level: 'Beginner',
      language: 'Malayalam',
      question: 'enthanu qubit?',
    });

    expect(explainRes.language).toBe('Malayalam');
    expect(explainRes.languageCode).toBe('ml-IN');
    expect(explainRes.label).toBe('AI-Generated Explanation (Malayalam · Gemini)');
    expect(capturedCalls[0].systemInstruction).toContain('Malayalam (മലയാളം)');
    expect(capturedCalls[0].systemInstruction).toContain('Malayalam-English');
    expect(capturedCalls[0].prompt).toContain('Target Response Language: Malayalam (മലയാളം, ml-IN)');
    expect(
      JSON.stringify(capturedCalls[0].schema)
    ).toContain('written in Malayalam');

    const summaryRes = await provider.summarizeResource({
      action: 'summarize',
      language: 'Spanish',
      resource: {
        title: 'Perovskite Tandems',
        source: 'MIT News',
        content: 'Encapsulation blocked moisture ingress.',
        contentAvailability: 'excerpt',
      },
    });

    expect(summaryRes.language).toBe('Spanish');
    expect(summaryRes.languageCode).toBe('es-ES');
    expect(capturedCalls[1].systemInstruction).toContain('Spanish (Español)');
    expect(capturedCalls[1].prompt).toContain('Target Response Language: Spanish (Español, es-ES)');
  });

  it('implements automatic model failover chain, retries, and non-retryable error handling', async () => {
    let callIndex = 0;
    const providerWithFailover = new GeminiAIProvider({
      apiKey: 'test-key',
      model: 'gemini-3.8-flash',
      fallbackModels: ['gemini-3.5-flash', 'gemini-3.5-flash-lite'],
      generator: {
        generateJson: async () => {
          callIndex++;
          if (callIndex === 1) {
            throw new Error('503 Service Unavailable');
          }
          if (callIndex === 2) {
            throw new Error('429 Rate Limited');
          }
          return JSON.stringify({
            headline: 'Failover Success',
            explanation: 'Successfully recovered on final fallback model.',
            keyPoints: ['Recovered'],
            suggestedFollowUps: ['What next?'],
          });
        },
      },
    });

    const res = await providerWithFailover.explainTopic({
      topic: 'Failover Test',
      level: 'Beginner',
    });
    expect(res.fallbackUsed).toBe(true);
    expect(res.attemptCount).toBe(3);
    expect(res.model).toBe('gemini-3.5-flash-lite');
    expect(res.explanation).toContain('Successfully recovered');

    const providerUnauthorized = new GeminiAIProvider({
      apiKey: 'bad-key',
      model: 'gemini-3.8-flash',
      fallbackModels: ['gemini-3.5-flash'],
      generator: {
        generateJson: async () => {
          throw new AIProviderError('auth', '401 Unauthorized', 401);
        },
      },
    });

    await expect(
      providerUnauthorized.explainTopic({ topic: 'Auth Test', level: 'Beginner' })
    ).rejects.toMatchObject({
      statusCode: 401,
      reason: 'auth',
    });

    const verifyRes = await providerWithFailover.verifyConnection();
    expect(verifyRes.connected).toBe(true);
    expect(verifyRes.model).toBe('gemini-3.8-flash');
  });
});
