/* Understanding what a patient said, in English, Tamil or Telugu.
 * Pure functions: dates, times, appointment types, yes/no, and fuzzy name matching
 * that works across scripts (spoken Tamil/Telugu → Latin hospital and doctor names). */

import type { VoiceLang } from './speech';

/* ---------------- dates (India Standard Time) ---------------- */

export const IST = 'Asia/Kolkata';

/** Today's date in India as YYYY-MM-DD, independent of the device time zone. */
export const istToday = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: IST }).format(new Date());

/** Minutes since midnight in India right now. */
export function istMinutes(): number {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: IST, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  return Number(p.find((x) => x.type === 'hour')!.value) % 24 * 60 + Number(p.find((x) => x.type === 'minute')!.value);
}

const utc = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (s: string, n: number): string => new Date(utc(s) + n * 86400000).toISOString().slice(0, 10);
export const weekdayOf = (s: string): number => new Date(utc(s)).getUTCDay();
const pad = (n: number) => String(n).padStart(2, '0');

/** Tamil and Telugu digits to ASCII. */
export function asciiDigits(s: string): string {
  return s.replace(/[௦-௯]/g, (c) => String(c.charCodeAt(0) - 0x0BE6)).replace(/[౦-౯]/g, (c) => String(c.charCodeAt(0) - 0x0C66));
}

const norm = (s: string) => asciiDigits(s.normalize('NFC').toLowerCase()).replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
const has = (s: string, words: string[]) => words.some((w) => s.includes(w));

const WEEKDAYS: string[][] = [
  /* Sun */ ['sunday', 'ஞாயிறு', 'ஞாயிற்று', 'ఆదివారం', 'ఆదివార'],
  /* Mon */ ['monday', 'திங்கள்', 'திங்கட்', 'సోమవారం', 'సోమవార'],
  /* Tue */ ['tuesday', 'செவ்வாய்', 'మంగళవారం', 'మంగళవార'],
  /* Wed */ ['wednesday', 'புதன்', 'బుధవారం', 'బుధవార'],
  /* Thu */ ['thursday', 'வியாழன்', 'வியாழ', 'గురువారం', 'గురువార'],
  /* Fri */ ['friday', 'வெள்ளி', 'శుక్రవారం', 'శుక్రవార'],
  /* Sat */ ['saturday', 'சனி', 'శనివారం', 'శనివార'],
];
const MONTHS: string[][] = [
  ['january', 'jan', 'ஜனவரி', 'జనవరి'], ['february', 'feb', 'பிப்ரவரி', 'ఫిబ్రవరి'], ['march', 'mar', 'மார்ச்', 'మార్చి'],
  ['april', 'apr', 'ஏப்ரல்', 'ఏప్రిల్'], ['may', 'மே', 'మే'], ['june', 'jun', 'ஜூன்', 'జూన్'],
  ['july', 'jul', 'ஜூலை', 'జూలై'], ['august', 'aug', 'ஆகஸ்ட்', 'ఆగస్టు'], ['september', 'sep', 'sept', 'செப்டம்பர்', 'సెప్టెంబర్'],
  ['october', 'oct', 'அக்டோபர்', 'అక్టోబర్'], ['november', 'nov', 'நவம்பர்', 'నవంబర్'], ['december', 'dec', 'டிசம்பர்', 'డిసెంబర్'],
];
const DAY_AFTER = ['day after tomorrow', 'நாளை மறுநாள்', 'நாளைமறுநாள்', 'நாளை மறு நாள்', 'ఎల్లుండి'];
const TOMORROW = ['tomorrow', 'நாளை', 'రేపు'];
const TODAY = ['today', 'இன்று', 'இன்னைக்கு', 'ఈ రోజు', 'ఈరోజు', 'నేడు', 'ఇవాళ'];
const NEXT = ['next', 'அடுத்த', 'వచ్చే', 'వచ్చేవారం'];
const DAYS_WORD = ['days', 'day', 'நாட்கள்', 'நாட்களில்', 'நாளில்', 'రోజుల్లో', 'రోజులలో', 'రోజులు'];

/**
 * Natural date → YYYY-MM-DD, or null when no date is recognised.
 * `today` is injectable for tests. Past dates are returned as-is so the caller can explain them.
 */
export function parseSpokenDate(input: string, today: string = istToday()): string | null {
  const s = norm(input);
  if (!s) return null;

  const iso = s.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) return `${iso[1]}-${pad(+iso[2])}-${pad(+iso[3])}`;
  const dmy = s.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2}|\d{2})\b/);
  if (dmy) { const y = dmy[3].length === 2 ? 2000 + +dmy[3] : +dmy[3]; return `${y}-${pad(+dmy[2])}-${pad(+dmy[1])}`; }

  if (has(s, DAY_AFTER)) return addDays(today, 2);
  if (has(s, TOMORROW)) return addDays(today, 1);
  if (has(s, TODAY)) return today;

  const inN = s.match(/(\d{1,3})\s*(?:-)?\s*(days?|நாட்க\S*|நாளில்|రోజు\S*)/);
  if (inN && has(s, DAYS_WORD)) return addDays(today, +inN[1]);

  for (let m = 0; m < 12; m++) {
    const name = MONTHS[m].find((w) => s.includes(w));
    if (!name) continue;
    const dayNum = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\b/);
    if (!dayNum) continue;
    let y = +today.slice(0, 4);
    let d = `${y}-${pad(m + 1)}-${pad(+dayNum[1])}`;
    if (d < today) { y += 1; d = `${y}-${pad(m + 1)}-${pad(+dayNum[1])}`; }
    return d;
  }

  for (let w = 0; w < 7; w++) {
    if (!has(s, WEEKDAYS[w])) continue;
    const cur = weekdayOf(today);
    let diff = (w - cur + 7) % 7;
    const wantsNext = has(s, NEXT);
    if (diff === 0 && wantsNext) diff = 7;
    return addDays(today, diff);
  }
  return null;
}

/* ---------------- time of day ---------------- */

const NUM_WORDS: Record<number, string[]> = {
  1: ['one', 'ஒன்று', 'ஒரு', 'ఒకటి', 'ఒక'], 2: ['two', 'இரண்டு', 'రెండు'], 3: ['three', 'மூன்று', 'మూడు'], 4: ['four', 'நான்கு', 'నాలుగు'],
  5: ['five', 'ஐந்து', 'ఐదు'], 6: ['six', 'ஆறு', 'ఆరు'], 7: ['seven', 'ஏழு', 'ఏడు'], 8: ['eight', 'எட்டு', 'ఎనిమిది'],
  9: ['nine', 'ஒன்பது', 'తొమ్మిది'], 10: ['ten', 'பத்து', 'పది'], 11: ['eleven', 'பதினொன்று', 'పదకొండు'], 12: ['twelve', 'பன்னிரண்டு', 'పన్నెండు'],
};
const AM_WORDS = ['am', 'a.m', 'morning', 'காலை', 'முற்பகல்', 'ఉదయం', 'పొద్దున'];
const PM_WORDS = ['pm', 'p.m', 'afternoon', 'evening', 'noon', 'மதியம்', 'பிற்பகல்', 'மாலை', 'மத்தியானம்', 'మధ్యాహ్నం', 'సాయంత్రం'];

/** The hour (1-12) and optional meridiem found in a phrase, or null. */
export function parseSpokenTime(input: string): { hour: number; mer: 'AM' | 'PM' | null } | null {
  const s = norm(input).replace(/(\d)(am|pm)/g, '$1 $2');
  let hour: number | null = null;
  const digit = s.match(/\b(\d{1,2})(?::(\d{2}))?\b/);
  if (digit && +digit[1] >= 1 && +digit[1] <= 12 && (!digit[2] || digit[2] === '00')) hour = +digit[1];
  if (hour === null) {
    for (const n of [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]) if (NUM_WORDS[n].some((w) => new RegExp(`(^|\\s)${w}(\\s|$|[^\\p{L}])`, 'u').test(s) || (w.length > 3 && s.includes(w)))) { hour = n; break; }
  }
  if (hour === null) return null;
  const mer = has(s, PM_WORDS.filter((w) => w !== 'am')) ? 'PM' : AM_WORDS.some((w) => w.length > 2 ? s.includes(w) : new RegExp(`\\b${w}\\b`).test(s)) ? 'AM' : null;
  return { hour, mer };
}

/** Match a spoken time to a clinic slot label such as "10:00 AM" among the offered ones. */
export function matchSlot(input: string, slots: string[]): string | null {
  const t = parseSpokenTime(input);
  if (!t) return null;
  const label = (h: number, m: 'AM' | 'PM') => `${pad(h)}:00 ${m}`;
  const candidates: string[] = t.mer ? [label(t.hour, t.mer)] : t.hour === 12 ? [label(12, 'PM')] : t.hour >= 9 ? [label(t.hour, 'AM')] : [label(t.hour, 'PM')];
  return candidates.find((c) => slots.includes(c)) ?? null;
}

/* ---------------- yes / no / commands ---------------- */

const YES = ['yes', 'yeah', 'confirm', 'ok', 'okay', 'sure', 'correct', 'ஆம்', 'சரி', 'உறுதி', 'ஓகே', 'అవును', 'సరే', 'నిర్ధారించు', 'ఓకే', 'సరి'];
const NO = ['no', 'not', 'cancel', 'change', 'wrong', 'இல்லை', 'வேண்டாம்', 'மாற்று', 'కాదు', 'వద్దు', 'లేదు', 'మార్చు'];
const BACK = ['back', 'previous', 'go back', 'பின்', 'பின்னால்', 'திரும்பு', 'వెనక్కి', 'వెనుకకు', 'తిరిగి'];
const STOP = ['stop', 'cancel booking', 'exit', 'quit', 'ரத்து', 'நிறுத்து', 'రద్దు', 'ఆపు'];

export function parseCommand(input: string): 'yes' | 'no' | 'back' | 'stop' | null {
  const s = norm(input);
  const word = (w: string) => w.length > 3 || /[^\x00-\x7f]/.test(w) ? s.includes(w) : new RegExp(`\\b${w}\\b`).test(s);
  if (STOP.some(word)) return 'stop';
  if (BACK.some(word)) return 'back';
  if (NO.some(word)) return 'no';
  if (YES.some(word)) return 'yes';
  return null;
}

/* ---------------- appointment type ---------------- */

export type ApptTypeKey = 'new' | 'followup' | 'checkup';
const TYPE_WORDS: Record<ApptTypeKey, string[]> = {
  new: ['new', 'first', 'consult', 'புதிய', 'ஆலோசனை', 'முதல்', 'కొత్త', 'సంప్రదింపు', 'మొదటి'],
  followup: ['follow', 'review', 'again', 'பின்தொடர்', 'தொடர்', 'மறு', 'ఫాలో', 'తదుపరి', 'మళ్ళీ'],
  checkup: ['general', 'check', 'routine', 'பொது', 'பரிசோதனை', 'செக்', 'సాధారణ', 'చెక్', 'పరీక్ష'],
};
export function parseApptType(input: string): ApptTypeKey | null {
  const s = norm(input);
  // "new consultation" must not be read as general check-up just because of "check"; order is deliberate.
  for (const k of ['followup', 'checkup', 'new'] as ApptTypeKey[]) if (TYPE_WORDS[k].some((w) => s.includes(w))) return k;
  return null;
}

/* ---------------- cross-script name matching ---------------- */

/* Coarse consonant classes: Tamil/Telugu letters and Latin letters fold to the same
 * symbols, so "அப்போலோ" and "Apollo" both reduce to "pl". Vowels are ignored. */
const TAMIL: Record<string, string> = {
  க: 'k', ங: 'n', ச: 's', ஞ: 'n', ட: 't', ண: 'n', த: 't', ந: 'n', ப: 'p', ம: 'm', ய: 'y', ர: 'r', ல: 'l', வ: 'v',
  ழ: 'l', ள: 'l', ற: 'r', ன: 'n', ஜ: 's', ஷ: 's', ஸ: 's', ஹ: 'h',
};
const TELUGU: Record<string, string> = {
  క: 'k', ఖ: 'k', గ: 'k', ఘ: 'k', ఙ: 'n', చ: 's', ఛ: 's', జ: 's', ఝ: 's', ఞ: 'n', ట: 't', ఠ: 't', డ: 't', ఢ: 't', ణ: 'n',
  త: 't', థ: 't', ద: 't', ధ: 't', న: 'n', ప: 'p', ఫ: 'p', బ: 'p', భ: 'p', మ: 'm', య: 'y', ర: 'r', ఱ: 'r', ల: 'l', ళ: 'l',
  వ: 'v', శ: 's', ష: 's', స: 's', హ: 'h',
};
const LATIN: Record<string, string> = {
  b: 'p', p: 'p', f: 'p', d: 't', t: 't', g: 'k', k: 'k', c: 'k', q: 'k', x: 'k', j: 's', s: 's', z: 's', m: 'm', n: 'n', l: 'l',
  r: 'r', v: 'v', w: 'v', y: 'y', h: 'h',
};
const NOISE = ['hospital', 'clinic', 'medical', 'centre', 'center', 'doctor', 'dr', 'மருத்துவமனை', 'மருத்துவர்', 'டாக்டர்', 'ஆஸ்பத்திரி', 'ఆసుపత్రి', 'ఆసుపత్రిలో', 'డాక్టర్', 'వైద్యుడు'];

export function skeleton(input: string): string {
  let s = input.normalize('NFC').toLowerCase();
  for (const w of NOISE) s = s.split(w).join(' ');
  s = s.replace(/ph/g, 'p').replace(/ch|sh/g, 's').replace(/th/g, 't').replace(/ck/g, 'k');
  let out = '';
  for (const ch of s) {
    const m = TAMIL[ch] || TELUGU[ch] || LATIN[ch];
    if (m && out[out.length - 1] !== m) out += m;
  }
  return out;
}

function lev(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
const sim = (a: string, b: string) => (!a || !b ? 0 : 1 - lev(a, b) / Math.max(a.length, b.length));

/** 0..1 similarity between what was said or typed and a hospital/doctor name. */
export function nameScore(query: string, name: string): number {
  const q = query.normalize('NFC').toLowerCase().trim();
  const n = name.normalize('NFC').toLowerCase();
  if (!q) return 0;
  if (n.includes(q) && q.length >= 2) return 1;
  const qs = skeleton(q);
  const ns = skeleton(n);
  if (qs.length < 2) return n.startsWith(q) ? 0.9 : 0;
  // Very short skeletons match everything; only trust an exact consonant match.
  if (qs.length === 2) { return ns === qs ? 0.85 : ns.split(/\s+/).some((tk) => skeleton(tk) === qs) ? 0.8 : 0; }
  let best = sim(qs, ns);
  if (ns.includes(qs) && qs.length >= 3) best = Math.max(best, 0.9);
  for (const tok of n.split(/\s+/)) {
    const ts = skeleton(tok);
    if (ts.length >= 2) best = Math.max(best, sim(qs, ts) * 0.95);
  }
  return best;
}

export function rankNames<T>(query: string, items: T[], nameOf: (t: T) => string, min = 0.55): { item: T; score: number }[] {
  return items.map((item) => ({ item, score: nameScore(query, nameOf(item)) }))
    .filter((r) => r.score >= min).sort((a, b) => b.score - a.score);
}

export const VOICE_LANGS: VoiceLang[] = ['en', 'ta', 'te'];
