import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  dbPath: string;
  aiProvider: string;
  hasGeminiKey: boolean;
  geminiApiKey?: string;
  geminiModel?: string;
  geminiFallbackModels?: string[];
  openAlexApiKey?: string;
  crossrefMailto?: string;
  semanticScholarApiKey?: string;
  googleBooksApiKey?: string;
  youtubeApiKey?: string;
  corsOrigins: string[];
}

export function loadConfig(): AppConfig {
  const rawPort = Number.parseInt(process.env.PORT ?? '3000', 10);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 3000;
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const dbPath = process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.resolve(process.cwd(), 'data', 'elio.db');

  const explicitProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || undefined;
  const hasGeminiKey = Boolean(geminiApiKey);
  const aiProvider = explicitProvider || (hasGeminiKey ? 'gemini' : 'demo');
  const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  const rawFallbacks = process.env.GEMINI_FALLBACK_MODELS?.trim() || 'gemini-3.5-flash,gemini-3.5-flash-lite';
  const primaryClean = geminiModel.replace(/^models\//i, '');
  const geminiFallbackModels = Array.from(
    new Set(
      rawFallbacks
        .split(',')
        .map((m) => m.trim().replace(/^models\//i, ''))
        .filter((m) => m.length > 0)
    )
  ).filter((m) => m !== primaryClean);

  const openAlexApiKey = process.env.OPENALEX_API_KEY?.trim() || undefined;
  const crossrefMailto = process.env.CROSSREF_MAILTO?.trim() || undefined;
  const semanticScholarApiKey = process.env.SEMANTIC_SCHOLAR_API_KEY?.trim() || undefined;
  const googleBooksApiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim() || undefined;
  const youtubeApiKey = process.env.YOUTUBE_API_KEY?.trim() || undefined;

  const originCandidates = [
    process.env.CORS_ORIGIN,
    process.env.APP_URL,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
  ]
    .filter((v): v is string => Boolean(v && v.trim().length > 0))
    .flatMap((v) => v.split(',').map((item) => item.trim()))
    .filter((v) => v.length > 0);

  return {
    port,
    nodeEnv,
    dbPath,
    aiProvider,
    hasGeminiKey,
    geminiApiKey,
    geminiModel: primaryClean,
    geminiFallbackModels,
    openAlexApiKey,
    crossrefMailto,
    semanticScholarApiKey,
    googleBooksApiKey,
    youtubeApiKey,
    corsOrigins: Array.from(new Set(originCandidates)),
  };
}
