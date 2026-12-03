/* Tamil/Telugu → English for the doctor-facing appointment reason.
 *
 * Privacy rule: patient health text is never sent to an external translation API.
 * Translation therefore uses the browser's ON-DEVICE Translator API when it exists
 * (Chrome 138+ downloads a small language model once, then translates locally).
 * When it is not available the caller must ask the patient to confirm or type the
 * English version — nothing is guessed or invented here. */

import type { VoiceLang } from './speech';

export type TranslateMethod = 'none' | 'on-device' | 'unavailable';
export interface TranslateResult { text: string; method: TranslateMethod; reason?: string }

type TranslatorApi = {
  availability: (o: { sourceLanguage: string; targetLanguage: string }) => Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  create: (o: { sourceLanguage: string; targetLanguage: string }) => Promise<{ translate: (s: string) => Promise<string>; destroy?: () => void }>;
};

const api = (): TranslatorApi | null => ((self as unknown as { Translator?: TranslatorApi }).Translator) ?? null;

export async function onDeviceTranslationAvailable(lang: VoiceLang): Promise<boolean> {
  if (lang === 'en') return true;
  const T = api();
  if (!T) return false;
  try { return (await T.availability({ sourceLanguage: lang, targetLanguage: 'en' })) !== 'unavailable'; } catch { return false; }
}

const timeout = <T,>(p: Promise<T>, ms = 20000): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

export async function toEnglish(text: string, lang: VoiceLang): Promise<TranslateResult> {
  const clean = text.trim();
  if (!clean) return { text: '', method: 'none' };
  if (lang === 'en') return { text: clean, method: 'none' };
  const T = api();
  if (!T) return { text: '', method: 'unavailable', reason: 'no-api' };
  try {
    const avail = await timeout(T.availability({ sourceLanguage: lang, targetLanguage: 'en' }));
    if (avail === 'unavailable') return { text: '', method: 'unavailable', reason: 'pair' };
    // The first use downloads a small language model once, so allow a long wait; typing the English version never has to wait for it.
    const tr = await timeout(T.create({ sourceLanguage: lang, targetLanguage: 'en' }), avail === 'available' ? 20000 : 180000);
    const out = (await timeout(tr.translate(clean))).trim();
    tr.destroy?.();
    return out ? { text: out, method: 'on-device' } : { text: '', method: 'unavailable', reason: 'empty' };
  } catch {
    return { text: '', method: 'unavailable', reason: 'error' };
  }
}
