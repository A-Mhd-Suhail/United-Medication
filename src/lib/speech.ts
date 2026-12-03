/* Real speech input and output for the voice booking assistant.
 *
 * - Recognition uses the browser's SpeechRecognition with an EXPLICIT language
 *   (ta-IN, te-IN or en-IN). It never silently falls back to another language.
 * - The audio level shown in the UI is measured from the live microphone
 *   (Web Audio analyser). When the mic is off the level is exactly 0.
 * - Speech output uses speechSynthesis and only speaks when a voice for the
 *   requested language is installed; otherwise it reports that honestly.
 *
 * Privacy note: in Chrome and Edge, SpeechRecognition streams audio to the
 * browser vendor's speech service. The UI says so.
 */

export type VoiceLang = 'en' | 'ta' | 'te';
export const BCP47: Record<VoiceLang, string> = { en: 'en-IN', ta: 'ta-IN', te: 'te-IN' };

export type ListenError = 'unsupported' | 'denied' | 'no-mic' | 'no-speech' | 'network' | 'language' | 'other';

type SRResult = { isFinal: boolean; 0: { transcript: string } };
type SREvent = { resultIndex: number; results: ArrayLike<SRResult> };
type SRInstance = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: SREvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onstart: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type SRCtor = new () => SRInstance;

function ctor(): SRCtor | null {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as SRCtor | null;
}

export const recognitionSupported = (): boolean => !!ctor() && !!navigator.mediaDevices?.getUserMedia;
export const synthesisSupported = (): boolean => 'speechSynthesis' in window;

export interface ListenOptions {
  lang: VoiceLang;
  /** Keep listening across pauses (long answers such as the appointment reason). */
  continuous: boolean;
  onInterim: (text: string) => void;
  /** Called with the committed transcript each time the engine finalises a phrase. */
  onFinal: (text: string) => void;
  onLevel: (level: number) => void;
  onError: (kind: ListenError) => void;
  onEnd: () => void;
}

/** One listening session. Create, start(), and stop() — a session cannot be reused. */
export class Listener {
  private rec: SRInstance | null = null;
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private raf = 0;
  private stopped = false;
  private heard = false;
  private failed = false;

  constructor(private o: ListenOptions) {}

  async start(): Promise<void> {
    const Rec = ctor();
    if (!Rec || !navigator.mediaDevices?.getUserMedia) { this.fail('unsupported'); return; }

    // Ask for the microphone first so permission problems are reported precisely.
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      const name = (e as DOMException)?.name;
      this.fail(name === 'NotFoundError' || name === 'OverconstrainedError' ? 'no-mic' : 'denied');
      return;
    }
    if (this.stopped) { this.release(); return; }
    this.startMeter();

    const rec = new Rec();
    rec.lang = BCP47[this.o.lang];
    rec.continuous = this.o.continuous;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0].transcript;
        if (r.isFinal) { this.heard = true; this.o.onFinal(text.trim()); } else interim += text;
      }
      this.o.onInterim(interim.trim());
    };
    rec.onerror = (e) => {
      const err = e.error;
      if (err === 'no-speech') this.fail('no-speech');
      else if (err === 'not-allowed' || err === 'service-not-allowed') this.fail('denied');
      else if (err === 'network') this.fail('network');
      else if (err === 'language-not-supported') this.fail('language');
      else if (err === 'audio-capture') this.fail('no-mic');
      else if (err !== 'aborted') this.fail('other');
    };
    rec.onend = () => {
      if (!this.failed && !this.heard && !this.stopped) this.fail('no-speech');
      this.release();
      this.o.onEnd();
    };
    this.rec = rec;
    try { rec.start(); } catch { this.fail('other'); }
  }

  stop() {
    this.stopped = true;
    try { this.rec?.stop(); } catch { /* already stopped */ }
    if (!this.rec) { this.release(); this.o.onEnd(); }
  }

  abort() {
    this.stopped = true;
    this.o.onInterim = () => {}; this.o.onFinal = () => {};
    try { this.rec?.abort(); } catch { /* ignore */ }
    this.release();
  }

  private fail(kind: ListenError) {
    if (this.failed) return;
    this.failed = true;
    this.o.onError(kind);
  }

  private startMeter() {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      const src = this.ctx.createMediaStreamSource(this.stream!);
      const an = this.ctx.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      const buf = new Uint8Array(an.fftSize);
      const tick = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
        this.o.onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
        this.raf = requestAnimationFrame(tick);
      };
      tick();
    } catch { /* the meter is cosmetic; recognition still works */ }
  }

  private release() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.o.onLevel(0);
  }
}

/* ---------------- Speech output ---------------- */

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!synthesisSupported()) return Promise.resolve([]);
  if (voicesReady) return voicesReady;
  voicesReady = new Promise((resolve) => {
    const have = speechSynthesis.getVoices();
    if (have.length) { resolve(have); return; }
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
  return voicesReady;
}

/** The installed voice for a language, or null. Never returns a voice for another language. */
export async function voiceFor(lang: VoiceLang): Promise<SpeechSynthesisVoice | null> {
  const voices = await loadVoices();
  const tag = BCP47[lang].toLowerCase();
  return voices.find((v) => v.lang.toLowerCase().replace('_', '-') === tag)
    || voices.find((v) => v.lang.toLowerCase().startsWith(lang)) || null;
}

export type SpeakResult = 'spoken' | 'no-voice' | 'unsupported' | 'cancelled';

export async function speak(text: string, lang: VoiceLang, handlers: { onStart?: () => void; onEnd?: () => void } = {}): Promise<SpeakResult> {
  if (!synthesisSupported()) return 'unsupported';
  const voice = await voiceFor(lang);
  if (!voice) return 'no-voice';
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.95; u.pitch = 1;
    let settled = false;
    const finish = (r: SpeakResult) => { if (settled) return; settled = true; handlers.onEnd?.(); resolve(r); };
    u.onstart = () => handlers.onStart?.();
    u.onend = () => finish('spoken');
    u.onerror = (e) => finish(e.error === 'canceled' || e.error === 'interrupted' ? 'cancelled' : 'spoken');
    speechSynthesis.speak(u);
  });
}

export function cancelSpeech() {
  if (synthesisSupported()) speechSynthesis.cancel();
}
