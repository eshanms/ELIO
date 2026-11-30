import type { TtsVoiceInfo } from '../services/audio/ttsService.ts';
import type { AiLanguage } from '../types/elio.ts';

export interface AiLanguageOption {
  id: AiLanguage;
  label: string;
  nativeName: string;
  bcp47: string;
  shortCode: string;
  rtl?: boolean;
}

export const AI_SUPPORTED_LANGUAGES: readonly AiLanguageOption[] = [
  { id: 'English', label: 'English', nativeName: 'English', bcp47: 'en-US', shortCode: 'en' },
  { id: 'Malayalam', label: 'Malayalam', nativeName: 'മലയാളം', bcp47: 'ml-IN', shortCode: 'ml' },
  { id: 'Hindi', label: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', shortCode: 'hi' },
  { id: 'Tamil', label: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', shortCode: 'ta' },
  { id: 'Telugu', label: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN', shortCode: 'te' },
  { id: 'Kannada', label: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN', shortCode: 'kn' },
  { id: 'Bengali', label: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-IN', shortCode: 'bn' },
  { id: 'Spanish', label: 'Spanish', nativeName: 'Español', bcp47: 'es-ES', shortCode: 'es' },
  { id: 'French', label: 'French', nativeName: 'Français', bcp47: 'fr-FR', shortCode: 'fr' },
  { id: 'Arabic', label: 'Arabic', nativeName: 'العربية', bcp47: 'ar-SA', shortCode: 'ar', rtl: true },
] as const;

export const DEFAULT_AI_LANGUAGE: AiLanguage = 'English';

export function normalizeAiLanguage(raw: unknown): AiLanguage | null {
  if (raw === undefined || raw === null || raw === '') {
    return DEFAULT_AI_LANGUAGE;
  }
  if (typeof raw !== 'string') {
    return null;
  }
  const clean = raw.trim().toLowerCase();
  if (!clean) {
    return DEFAULT_AI_LANGUAGE;
  }
  const matched = AI_SUPPORTED_LANGUAGES.find(
    (entry) =>
      entry.id.toLowerCase() === clean ||
      entry.shortCode.toLowerCase() === clean ||
      entry.bcp47.toLowerCase() === clean ||
      entry.nativeName.toLowerCase() === clean
  );
  return matched ? matched.id : null;
}

export function getAiLanguageConfig(language: AiLanguage): AiLanguageOption {
  return (
    AI_SUPPORTED_LANGUAGES.find((entry) => entry.id === language) ?? AI_SUPPORTED_LANGUAGES[0]
  );
}

export function findMatchingTtsVoice(
  voices: readonly TtsVoiceInfo[],
  language: AiLanguage
): TtsVoiceInfo | null {
  if (!voices || voices.length === 0) return null;
  const config = getAiLanguageConfig(language);
  const bcpLower = config.bcp47.toLowerCase();
  const shortLower = config.shortCode.toLowerCase();

  return (
    voices.find((v) => v.lang.toLowerCase() === bcpLower && v.default) ??
    voices.find((v) => v.lang.toLowerCase() === bcpLower) ??
    voices.find((v) => {
      const base = v.lang.toLowerCase().split(/[-_]/)[0];
      return base === shortLower && v.default;
    }) ??
    voices.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === shortLower) ??
    null
  );
}
