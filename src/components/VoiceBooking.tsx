import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle, ArrowLeft, Building2, Calendar, Check, Clock, Loader2, Mic, Pencil, Search, Stethoscope, Volume2, VolumeX, X,
} from 'lucide-react';
import { addDoc, collection, deleteDoc, doc, getDocs, query, runTransaction, where } from 'firebase/firestore';
import { db } from '../firebase';
import type { Appointment, MhdUser } from '../lib/types';
import { SLOT_TIMES, slotKey } from '../lib/format';
import { notify } from '../lib/fs';
import { doctorsAt, loadDirectory, type DocRow } from '../lib/directory';
import { Listener, cancelSpeech, recognitionSupported, speak, voiceFor, type ListenError, type VoiceLang } from '../lib/speech';
import { addDays, istMinutes, istToday, matchSlot, parseApptType, parseCommand, parseSpokenDate, rankNames, type ApptTypeKey } from '../lib/voiceParse';
import { LANG_LABEL, fmtDateLong, fmtSlot, tx, type TxKey } from '../lib/bookingText';
import { onDeviceTranslationAvailable, toEnglish, type TranslateMethod } from '../lib/translateEn';
import { curLang } from '../lib/i18n';

/* Voice-first appointment booking. Every step can be completed by speaking
 * (Tamil, Telugu or English), typing, or tapping. Data comes from the live
 * Firestore directory and the existing double-booking slot lock; a success
 * message appears only after the appointment document has really been created. */

type Step = 'hospital' | 'doctor' | 'when' | 'type' | 'reason' | 'review' | 'done';
const STEPS: Exclude<Step, 'done'>[] = ['hospital', 'doctor', 'when', 'type', 'reason', 'review'];
const STEP_LABEL: Record<Exclude<Step, 'done'>, TxKey> = { hospital: 's_hospital', doctor: 's_doctor', when: 's_when', type: 's_type', reason: 's_reason', review: 's_review' };
const PROMPT: Record<Exclude<Step, 'done'>, TxKey> = { hospital: 'q_hospital', doctor: 'q_doctor', when: 'q_when', type: 'q_type', reason: 'q_reason', review: 'q_review' };

/** Stored (doctor-facing, English) appointment type for each option. */
const TYPE_VALUE: Record<ApptTypeKey, string> = { new: 'New Consultation', followup: 'Follow-up Checkup', checkup: 'General Check-up' };
const TYPE_LABEL: Record<ApptTypeKey, TxKey> = { new: 't_new', followup: 't_followup', checkup: 't_checkup' };

type Msg = { role: 'a'; k: TxKey; p?: Record<string, string> } | { role: 'u'; text: string };
type SlotMap = Record<string, Set<string>>; // date -> taken times for the chosen doctor

const asLang = (l: string): VoiceLang => (l === 'ta' || l === 'te' ? l : 'en');

export default function VoiceBooking({ patient, onClose, onBooked }: { patient: MhdUser; onClose: () => void; onBooked?: () => void }) {
  const [lang, setLang] = useState<VoiceLang>(asLang(curLang()));
  const [step, setStep] = useState<Step>('hospital');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [hospitals, setHospitals] = useState<string[] | null>(null);
  const [doctors, setDoctors] = useState<DocRow[]>([]);
  const [loadErr, setLoadErr] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [hospital, setHospital] = useState('');
  const [doctor, setDoctor] = useState<DocRow | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [taken, setTaken] = useState<SlotMap | null>(null);
  const [slotErr, setSlotErr] = useState(false);
  const [apptType, setApptType] = useState<ApptTypeKey | null>(null);
  const [reasonOrig, setReasonOrig] = useState('');
  const [reasonEn, setReasonEn] = useState('');
  const [tState, setTState] = useState<'idle' | 'busy' | 'done' | 'unavailable'>('idle');
  const [tMethod, setTMethod] = useState<TranslateMethod>('none');
  const [translatedFrom, setTranslatedFrom] = useState('');
  const [deviceTranslate, setDeviceTranslate] = useState(false);
  const [q, setQ] = useState('');
  const [mic, setMic] = useState<'idle' | 'starting' | 'listening'>('idle');
  const [interim, setInterim] = useState('');
  const [heard, setHeard] = useState('');
  const [levels, setLevels] = useState<number[]>(() => Array(28).fill(0));
  const [speaking, setSpeaking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [notice, setNotice] = useState<{ k: TxKey; p?: Record<string, string> } | null>(null);
  const [noVoice, setNoVoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bookErr, setBookErr] = useState('');
  const [result, setResult] = useState<{ ref: string } | null>(null);

  const listener = useRef<Listener | null>(null);
  const submitting = useRef(false);
  const logEnd = useRef<HTMLDivElement>(null);
  const S = useRef({} as Record<string, unknown>);
  S.current = { lang, step, hospitals, doctors, hospital, doctor, date, time, taken, apptType, reasonOrig, reasonEn, voiceOn, handsFree };
  const L = (k: TxKey, p?: Record<string, string>) => tx(lang, k, p);

  /* ---------- assistant speech and messages ---------- */
  const say = useCallback((k: TxKey, p?: Record<string, string>, speakIt = true) => {
    setMsgs((m) => [...m, { role: 'a', k, p }]);
    const s = S.current as { lang: VoiceLang; voiceOn: boolean; handsFree: boolean; step: Step };
    if (!speakIt || !s.voiceOn) return;
    void speak(tx(s.lang, k, p), s.lang, { onStart: () => setSpeaking(true), onEnd: () => setSpeaking(false) }).then((r) => {
      if (r === 'no-voice') setNoVoice(true);
      else if (r === 'spoken' && (S.current as { handsFree: boolean }).handsFree) startListening();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ask = useCallback((next: Exclude<Step, 'done'>, p?: Record<string, string>) => {
    setStep(next); setQ(''); setHeard(''); setInterim(''); setNotice(null);
    say(next === 'when' && p?.d ? 'q_time' : PROMPT[next], p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [say]);

  /* ---------- listening ---------- */
  const stopListening = useCallback(() => { listener.current?.stop(); }, []);

  const handleFinalRef = useRef<(text: string) => void>(() => {});

  const startListening = useCallback(() => {
    if (listener.current) return;
    cancelSpeech(); setSpeaking(false);
    const s = S.current as { lang: VoiceLang; step: Step };
    setNotice(null); setInterim(''); setMic('starting');
    const l = new Listener({
      lang: s.lang,
      continuous: s.step === 'reason',
      onInterim: (t) => setInterim(t),
      onFinal: (t) => { if (t) handleFinalRef.current(t); },
      onLevel: (v) => setLevels((prev) => [...prev.slice(1), v]),
      onError: (kind: ListenError) => setNotice({ k: ({ denied: 'e_denied', 'no-mic': 'e_nomic', unsupported: 'e_unsupported', network: 'e_network', 'no-speech': 'e_nospeech', language: 'e_language', other: 'e_other' } as Record<ListenError, TxKey>)[kind] }),
      onEnd: () => { listener.current = null; setMic('idle'); setInterim(''); setLevels(Array(28).fill(0)); },
    });
    listener.current = l;
    void l.start().then(() => { if (listener.current === l) setMic('listening'); });
  }, []);

  const toggleMic = () => {
    if (mic !== 'idle') { stopListening(); return; }
    startListening();
  };

  /* ---------- data loading ---------- */
  useEffect(() => {
    let live = true;
    loadDirectory().then((d) => { if (live) { setHospitals(d.hospitals); setDoctors(d.doctors); } }).catch(() => { if (live) { setHospitals([]); setLoadErr(true); } });
    getDocs(query(collection(db, 'appointments'), where('patientId', '==', patient.id))).then((s) => {
      const rows = s.docs.map((d) => d.data() as Appointment).sort((a, b) => b.createdAt - a.createdAt);
      const seen: string[] = [];
      rows.forEach((a) => { if (a.hospital && !seen.includes(a.hospital) && seen.length < 3) seen.push(a.hospital); });
      if (live) setRecent(seen);
    }).catch(() => {});
    void onDeviceTranslationAvailable('ta').then((ok) => live && setDeviceTranslate(ok));
    return () => { live = false; };
  }, [patient.id]);

  // First question, once the directory is loaded.
  const started = useRef(false);
  useEffect(() => {
    if (hospitals === null || started.current) return;
    started.current = true;
    ask('hospital');
    void voiceFor(lang).then((v) => { if (!v) setNoVoice(true); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hospitals]);

  useEffect(() => { logEnd.current?.scrollIntoView({ block: 'nearest' }); }, [msgs, step]);
  useEffect(() => () => { listener.current?.abort(); cancelSpeech(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const close = () => { listener.current?.abort(); cancelSpeech(); onClose(); };

  const loadSlots = useCallback(async (d: DocRow) => {
    setTaken(null); setSlotErr(false);
    try {
      const snap = await getDocs(query(collection(db, 'slots'), where('doctorId', '==', d.id)));
      const m: SlotMap = {};
      snap.docs.forEach((x) => { const v = x.data() as { date?: string; time?: string }; const key = x.id; if (v.date) (m[v.date] ||= new Set()).add(key); });
      setTaken(m);
      return m;
    } catch { setSlotErr(true); return null; }
  }, []);

  /** Free times for a day. Slot ids are the lock keys, so availability is "key not present". */
  const freeTimes = useCallback((d: DocRow, day: string, m: SlotMap | null): string[] => {
    if (!m || !day) return [];
    const now = istToday();
    const nowMin = istMinutes();
    return SLOT_TIMES.filter((t) => {
      if (m[day]?.has(slotKey(d.id, day, t))) return false;
      if (day < now) return false;
      if (day === now) { const [, h, mi, ap] = t.match(/(\d+):(\d+)\s*(AM|PM)/)!; if ((Number(h) % 12 + (ap === 'PM' ? 12 : 0)) * 60 + Number(mi) <= nowMin) return false; }
      return true;
    });
  }, []);

  const nextFreeDays = (d: DocRow, from: string, m: SlotMap | null) => {
    const out: { date: string; slots: string[] }[] = [];
    for (let i = 0; i < 14 && out.length < 4; i++) { const day = addDays(from, i); const f = freeTimes(d, day, m); if (f.length) out.push({ date: day, slots: f }); }
    return out;
  };

  /* ---------- selections ---------- */
  const pickHospital = (h: string) => {
    const ds = doctorsAt(doctors, h);
    setHospital(h); setDoctor(null); setTime(''); setDate('');
    setMsgs((m) => [...m, { role: 'u', text: h }]);
    if (ds.length === 0) { setStep('hospital'); say('a_noDoctors', { h }); return; }
    ask('doctor');
  };

  const pickDoctor = (d: DocRow) => {
    setDoctor(d); setTime(''); setDate('');
    setMsgs((m) => [...m, { role: 'u', text: 'Dr. ' + (d.name || '') }]);
    void loadSlots(d);
    ask('when');
  };

  const chooseDate = (day: string, m: SlotMap | null = taken, d: DocRow | null = doctor) => {
    if (day < istToday()) { say('a_pastDate'); return; }
    setDate(day); setTime('');
    if (!d) return;
    const free = freeTimes(d, day, m);
    if (m && free.length === 0) {
      const alt = nextFreeDays(d, addDays(day, 1), m);
      say(alt.length ? 'a_noSlots' : 'a_noSlotsAny', { d: fmtDateLong(day, lang) });
    } else if (m) {
      setStep('when'); say('q_time', { d: fmtDateLong(day, lang) });
    }
  };

  const chooseTime = (t: string) => {
    setTime(t);
    setMsgs((m) => [...m, { role: 'u', text: `${fmtDateLong(date, lang)} · ${fmtSlot(t, lang)}` }]);
    ask('type');
  };

  const chooseType = (k: ApptTypeKey) => {
    setApptType(k);
    setMsgs((m) => [...m, { role: 'u', text: L(TYPE_LABEL[k]) }]);
    ask('reason');
  };

  const goReview = () => { ask('review'); };

  const backTo = (to: Exclude<Step, 'done'>) => { stopListening(); cancelSpeech(); setBookErr(''); ask(to, to === 'when' && date ? { d: fmtDateLong(date, lang) } : undefined); };
  const goBack = () => { const i = STEPS.indexOf(step as Exclude<Step, 'done'>); if (i > 0) backTo(STEPS[i - 1]); };

  /* ---------- understanding an utterance (voice or typed) ---------- */
  const handleFinal = (raw: string) => {
    const s = S.current as {
      lang: VoiceLang; step: Step; hospitals: string[] | null; doctors: DocRow[]; hospital: string; doctor: DocRow | null;
      date: string; taken: SlotMap | null; reasonOrig: string;
    };
    const text = raw.trim();
    if (!text) return;
    setHeard(text); setInterim('');
    if (s.step === 'reason') { setReasonOrig((r) => (r ? r + ' ' : '') + text); return; }
    setMsgs((m) => [...m, { role: 'u', text }]);
    const cmd = parseCommand(text);
    if (cmd === 'stop') { close(); return; }
    if (cmd === 'back' && s.step !== 'hospital') { goBack(); return; }

    if (s.step === 'hospital') {
      const list = s.hospitals || [];
      const ranked = rankNames(text, list, (h) => h, 0.55);
      setQ(text);
      if (ranked.length && ranked[0].score >= 0.8 && (ranked.length === 1 || ranked[0].score - ranked[1].score >= 0.12)) pickHospitalVia(ranked[0].item);
      else if (ranked.length) say('a_pickFromList');
      else say('a_noMatch', { x: text });
    } else if (s.step === 'doctor') {
      const list = doctorsAt(s.doctors, s.hospital);
      const ranked = rankNames(text, list, (d) => d.name || '', 0.55);
      setQ(text);
      if (ranked.length && ranked[0].score >= 0.8 && (ranked.length === 1 || ranked[0].score - ranked[1].score >= 0.12)) pickDoctorVia(ranked[0].item);
      else if (ranked.length) say('a_pickFromList');
      else say('a_noMatch', { x: text });
    } else if (s.step === 'when') {
      const day = parseSpokenDate(text);
      const useDate = day || s.date;
      if (day) { if (day < istToday()) { say('a_pastDate'); return; } setDate(day); }
      if (!useDate) { say('a_didntCatch'); return; }
      const d = s.doctor;
      if (!d || !s.taken) { say('w_slotsLoadFail' as TxKey, undefined, false); return; }
      const free = freeTimes(d, useDate, s.taken);
      if (free.length === 0) { chooseDate(useDate, s.taken, d); return; }
      const slot = matchSlot(text, free);
      if (slot) { setDate(useDate); setTime(slot); setMsgs((m) => [...m, { role: 'u', text: `${fmtDateLong(useDate, s.lang)} · ${fmtSlot(slot, s.lang)}` }]); ask('type'); }
      else if (matchSlot(text, SLOT_TIMES)) say('a_timeUnavailable', { d: fmtDateLong(useDate, s.lang) });
      else if (day) { setTime(''); say('q_time', { d: fmtDateLong(useDate, s.lang) }); }
      else say('a_didntCatch');
    } else if (s.step === 'type') {
      const k = parseApptType(text);
      if (k) chooseType(k); else say('a_didntCatch');
    } else if (s.step === 'review') {
      if (cmd === 'yes') void confirmBooking();
      else if (cmd === 'no') setStep('review');
      else say('a_didntCatch');
    }
  };
  handleFinalRef.current = handleFinal;
  // Voice picks go through refs so the Listener callback never closes over stale state.
  const pickHospitalVia = (h: string) => pickHospital(h);
  const pickDoctorVia = (d: DocRow) => pickDoctor(d);

  /* ---------- reason ---------- */
  const enTouched = useRef(false);      // the patient typed or edited the English version
  const tToken = useRef(0);             // lets a manual English entry cancel a slow translation
  const continueReason = async () => {
    stopListening();
    const original = reasonOrig.trim();
    if (!original && !reasonEn.trim()) return;
    if (lang === 'en') { setReasonEn(original); setTMethod('none'); goReview(); return; }
    const english = reasonEn.trim();
    const upToDate = translatedFrom === original;
    // The patient has an English version they typed, or one we translated and they have now seen: proceed.
    if (english && (enTouched.current || tState === 'unavailable' || (upToDate && tState === 'done'))) { tToken.current++; setTState((x) => (x === 'busy' ? 'idle' : x)); goReview(); return; }
    if (original && !english) {
      const my = ++tToken.current;
      setTState('busy');
      const r = await toEnglish(original, lang);
      if (my !== tToken.current) return;             // superseded by manual typing
      setTranslatedFrom(original);
      if (r.method === 'on-device') { setReasonEn(r.text); setTMethod('on-device'); setTState('done'); return; }
      setTMethod('unavailable'); setTState('unavailable'); setMsgs((m) => [...m, { role: 'a', k: 'a_needEnglish' }]);
      return;
    }
    if (english) goReview(); else setTState('unavailable');
  };

  /* ---------- booking ---------- */
  const confirmBooking = async () => {
    const s = S.current as { hospital: string; doctor: DocRow | null; date: string; time: string; apptType: ApptTypeKey | null; reasonOrig: string; reasonEn: string; lang: VoiceLang };
    if (submitting.current || !s.doctor || !s.apptType || !s.date || !s.time || !s.reasonEn.trim()) return;
    submitting.current = true; setBusy(true); setBookErr(''); stopListening(); cancelSpeech();
    say('a_booking', undefined, false);
    const d = s.doctor;
    const key = slotKey(d.id, s.date, s.time);
    const slotRef = doc(db, 'slots', key);
    let locked = false;
    try {
      await runTransaction(db, async (t) => {
        if ((await t.get(slotRef)).exists()) throw new Error('SLOT_TAKEN');
        t.set(slotRef, { doctorId: d.id, date: s.date, patientId: patient.id, createdAt: Date.now() });
      });
      locked = true;
      const edited = tMethod === 'on-device' && !enTouched.current && s.reasonEn.trim() === (reasonEnAtTranslate.current || '').trim();
      const ref = await addDoc(collection(db, 'appointments'), {
        patientId: patient.id, patientName: patient.name, healthId: patient.healthId || '',
        doctorId: d.id, doctorName: 'Dr. ' + (d.name || ''), hospital: s.hospital,
        date: s.date, time: s.time, type: TYPE_VALUE[s.apptType],
        reason: s.reasonEn.trim(),                                   // always English: this is what the doctor reads
        reasonOriginal: s.lang === 'en' ? '' : s.reasonOrig.trim(),   // the patient's own words
        reasonLang: s.lang,
        reasonTranslation: s.lang === 'en' ? 'original-english' : edited ? 'on-device' : 'patient-entered',
        bookedVia: 'voice-assistant',
        status: 'upcoming', confirmed: false, createdAt: Date.now(),
      });
      const bookingRef = 'UM-' + ref.id.slice(0, 6).toUpperCase();
      await addDoc(collection(db, 'timeline'), {
        patientId: patient.id, date: s.date, type: 'appointment', icon: '', title: 'Appointment booked',
        description: `Dr. ${d.name} · ${TYPE_VALUE[s.apptType]}`, createdAt: Date.now(),
      }).catch(() => {});
      await Promise.all([
        notify(d.id, 'New appointment request', `${patient.name} booked ${s.date} at ${s.time}. Reason: ${s.reasonEn.trim().slice(0, 120)}`, 'appointments'),
        notify('role:hospital', 'New hospital appointment', `${patient.name} booked Dr. ${d.name} for ${s.date} at ${s.time}`, 'appointments'),
      ]);
      setResult({ ref: bookingRef });
      setStep('done');
      say('success');
      onBooked?.();
    } catch (e) {
      if (locked) await deleteDoc(slotRef).catch(() => {});   // never leave a slot locked without an appointment
      const taken = (e as Error)?.message === 'SLOT_TAKEN';
      setBookErr(taken ? L('slotTaken') : L('failure', { e: (e as Error)?.message || '' }));
      if (taken && doctor) { await loadSlots(doctor); backTo('when'); }
      submitting.current = false;
    } finally { setBusy(false); }
  };
  const reasonEnAtTranslate = useRef('');
  useEffect(() => { if (tState === 'done') reasonEnAtTranslate.current = reasonEn; }, [tState]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- language switching ---------- */
  const changeLang = (l: VoiceLang) => {
    if (l === lang) return;
    listener.current?.abort(); listener.current = null; setMic('idle'); setLevels(Array(28).fill(0));
    cancelSpeech(); setSpeaking(false); setLang(l); setNotice(null); setNoVoice(false); setTState('idle'); setTranslatedFrom('');
    void voiceFor(l).then((v) => setNoVoice(!v));
  };
  // Re-ask the current question in the new language.
  const prevLang = useRef(lang);
  useEffect(() => {
    if (prevLang.current === lang) return;
    prevLang.current = lang;
    if (step !== 'done' && started.current) {
      const key = step === 'when' && date && doctor ? 'q_time' : PROMPT[step];
      setTimeout(() => say(key, step === 'when' && date ? { d: fmtDateLong(date, lang) } : undefined), 0);
    }
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- derived lists ---------- */
  const hospitalList = useMemo(() => {
    const all = hospitals || [];
    if (!q.trim()) return all;
    return rankNames(q, all, (h) => h, 0.45).map((r) => r.item);
  }, [hospitals, q]);
  const doctorList = useMemo(() => {
    const all = hospital ? doctorsAt(doctors, hospital) : [];
    if (!q.trim()) return all;
    return rankNames(q, all, (d) => d.name || '', 0.45).map((r) => r.item);
  }, [doctors, hospital, q]);
  const free = doctor && date ? freeTimes(doctor, date, taken) : [];
  const alt = doctor && date && taken && free.length === 0 ? nextFreeDays(doctor, addDays(date, 1), taken) : [];
  const stepIdx = Math.max(0, STEPS.indexOf(step as Exclude<Step, 'done'>));
  const micBlocked = !recognitionSupported();

  /* ---------- pieces of UI ---------- */
  const inputCls = 'w-full min-h-[44px] rounded-lg border border-ghost bg-white px-3.5 text-[15px] text-ink placeholder:text-faint';

  const submitTyped = (v: string) => { if (!v.trim()) return; handleFinal(v); };

  const searchBox = (placeholder: string, top: () => void) => (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted" aria-hidden />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); top(); } }}
        className={inputCls + ' !pl-10'} autoComplete="off" />
    </div>
  );

  const wave = (
    <div className="flex h-12 items-center justify-center gap-[3px]" role="img" aria-label={mic === 'listening' ? L('mic_listening') : L('mic_off')}>
      {levels.map((v, i) => (
        <span key={i} className={`w-[3px] rounded-full ${mic === 'listening' ? 'bg-champagne' : 'bg-white/20'}`} style={{ height: mic === 'listening' ? Math.max(3, Math.round(v * 44)) : 3 }} />
      ))}
    </div>
  );

  const micStatus = micBlocked ? L('e_unsupported') : mic === 'starting' ? L('mic_starting') : mic === 'listening' ? L('mic_listening') : speaking ? L('mic_speaking') : L('mic_idle');

  const listRow = 'flex w-full min-h-[52px] items-center gap-3 rounded-lg border border-line bg-white px-4 py-2.5 text-left hover:border-gold hover:bg-active';

  // Rendered on <body>: the portal's animated page wrapper is a stacking context that would trap the dialog under the header.
  return createPortal(
    <div data-no-i18n className="fixed inset-0 z-[95] flex items-end justify-center bg-black/60 backdrop-blur-[3px] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="vb-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="pop-in flex h-[100dvh] w-full max-w-[1040px] flex-col overflow-hidden bg-app shadow-2xl sm:h-[min(92dvh,780px)] sm:rounded-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-4 py-3 sm:px-6">
          <h2 id="vb-title" className="font-display min-w-0 flex-1 text-[20px] font-medium leading-tight text-heading sm:text-[26px]">{L('title')}</h2>
          <button onClick={close} aria-label={L('close')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-active hover:text-heading sm:order-3"><X className="h-5 w-5" /></button>
          <div role="radiogroup" aria-label={L('language')} className="grid w-full grid-cols-3 rounded-lg border border-line bg-app p-0.5 sm:order-2 sm:flex sm:w-auto">
            {(['en', 'ta', 'te'] as VoiceLang[]).map((l) => (
              <button key={l} role="radio" aria-checked={lang === l} onClick={() => changeLang(l)}
                className={`min-h-[40px] rounded-md px-3 text-[13px] font-semibold sm:min-h-[36px] ${lang === l ? 'bg-black text-champagne' : 'text-muted hover:text-heading'}`}>{LANG_LABEL[l]}</button>
            ))}
          </div>
        </div>

        {/* Progress */}
        {step !== 'done' && (
          <div className="border-b border-line bg-surface px-4 py-3 sm:px-6">
            <ol className="flex items-center gap-1.5" aria-label={L('stepOf', { n: String(stepIdx + 1), m: String(STEPS.length) })}>
              {STEPS.map((s, i) => (
                <li key={s} className="flex flex-1 flex-col gap-1.5" aria-current={i === stepIdx ? 'step' : undefined}>
                  <span className={`h-1 rounded-full ${i < stepIdx ? 'bg-gold' : i === stepIdx ? 'bg-heading' : 'bg-line'}`} />
                  <span className={`hidden truncate text-[11px] font-semibold sm:block ${i === stepIdx ? 'text-heading' : 'text-muted'}`}>{L(STEP_LABEL[s])}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-[12px] font-semibold text-muted sm:hidden">{L('stepOf', { n: String(stepIdx + 1), m: String(STEPS.length) })} · {L(STEP_LABEL[STEPS[stepIdx]])}</p>
          </div>
        )}

        <div className="grid min-h-0 flex-1 md:grid-cols-[300px_1fr]">
          {/* Voice panel */}
          <aside className="on-dark flex flex-col gap-3 bg-black px-4 py-3 text-white md:items-center md:justify-between md:gap-4 md:px-5 md:py-8">
            <div className="flex w-full flex-row items-center gap-4 md:flex-col md:gap-5">
              <button onClick={toggleMic} disabled={micBlocked} aria-pressed={mic !== 'idle'} aria-label={micStatus}
                className={`relative flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-full border-2 md:h-[104px] md:w-[104px] ${
                  mic === 'listening' ? 'border-champagne bg-champagne text-black' : 'border-gold/60 bg-white/5 text-champagne hover:bg-white/10'} disabled:opacity-40`}>
                {mic === 'starting' ? <Loader2 className="h-7 w-7 animate-spin" /> : <Mic className="h-7 w-7 md:h-10 md:w-10" strokeWidth={1.5} />}
                {mic === 'listening' && <span className="absolute inset-0 rounded-full ring-4 ring-champagne/30" aria-hidden />}
              </button>
              <div className="min-w-0 flex-1 text-left md:text-center">
                <p className="text-[14px] font-semibold leading-snug text-white" aria-live="polite">{micStatus}</p>
                <div className="mt-1 hidden md:block">{wave}</div>
              </div>
            </div>
            <div className="w-full md:hidden [&>div]:h-6">{wave}</div>

            <div className="min-h-[44px] w-full rounded-lg border border-white/10 bg-white/[0.04] p-2.5 md:min-h-[56px] md:p-3" aria-live="polite">
              <p className="eyebrow">{L('heard')}</p>
              <p className="mt-0.5 break-words text-[14px] leading-snug text-white/90">{interim || heard || <span className="text-white/35">—</span>}</p>
            </div>

            <div className="flex w-full flex-wrap items-center gap-x-4 text-[12.5px] text-white/70 md:block md:space-y-2">
              <button onClick={() => { setVoiceOn((v) => !v); cancelSpeech(); setSpeaking(false); }} className="flex min-h-[40px] items-center gap-2 rounded-md px-1 text-left hover:text-white">
                {voiceOn ? <Volume2 className="h-4 w-4 text-champagne" /> : <VolumeX className="h-4 w-4" />}{voiceOn ? L('voiceOn') : L('voiceOff')}
              </button>
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2 px-1">
                <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} className="h-4 w-4" />{L('handsFree')}
              </label>
              <p className="hidden px-1 text-[11.5px] leading-relaxed text-white/45 md:block">{L('privacy')}</p>
              <details className="w-full px-1 md:hidden"><summary className="min-h-[32px] cursor-pointer text-[11.5px] text-white/50">{L('privacyShort')}</summary><p className="pb-2 text-[11.5px] leading-relaxed text-white/50">{L('privacy')}</p></details>
            </div>
          </aside>

          {/* Conversation + step content */}
          <section className="flex min-h-0 flex-col">
            <div className="custom-scrollbar max-h-[34%] min-h-[96px] shrink-0 space-y-3 overflow-y-auto px-4 py-4 sm:px-6" aria-live="polite">
              {msgs.map((m, i) => m.role === 'a' ? (
                <div key={i} className="max-w-[88%]">
                  <p className="mb-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-gold-ink">{L('assistant_label')}</p>
                  <p className="rounded-lg rounded-tl-sm bg-white px-4 py-2.5 text-[15px] leading-snug text-ink shadow-xs ring-1 ring-line">{L(m.k, m.p)}</p>
                </div>
              ) : (
                <div key={i} className="ml-auto max-w-[88%] text-right">
                  <p className="mb-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">{L('heard_label')}</p>
                  <p className="inline-block rounded-lg rounded-tr-sm bg-black px-4 py-2.5 text-left text-[15px] leading-snug text-white">{m.text}</p>
                </div>
              ))}
              {hospitals === null && <p className="flex items-center gap-2 text-[14px] text-muted"><Loader2 className="h-4 w-4 animate-spin" />{L('h_loading')}</p>}
              <div ref={logEnd} />
            </div>

            {(notice || (noVoice && voiceOn)) && step !== 'done' && (
              <div role="alert" className="mx-4 mb-2 flex items-start gap-2 rounded-lg border border-warn-bd bg-warn-bg px-3.5 py-2.5 text-[13px] text-warn-d sm:mx-6">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span className="flex-1">{notice ? L(notice.k, notice.p) : L('e_novoice')}</span>
                {notice && !micBlocked && <button onClick={() => { setNotice(null); startListening(); }} className="shrink-0 font-bold underline">{L('retry')}</button>}
              </div>
            )}

            {/* Step panel */}
            <div className="min-h-0 flex-1 overflow-y-auto border-t border-line bg-surface px-4 py-4 sm:px-6">
              {loadErr && <p className="text-[14px] text-danger-d">{L('failure', { e: '' })}</p>}

              {step === 'hospital' && hospitals && (
                <div className="space-y-3">
                  {searchBox(L('h_search'), () => hospitalList[0] && pickHospital(hospitalList[0]))}
                  {!q.trim() && recent.length > 0 && (
                    <div><p className="eyebrow !text-muted mb-1.5">{L('h_recent')}</p>
                      <div className="flex flex-wrap gap-2">{recent.filter((h) => hospitals.includes(h)).map((h) => <button key={h} onClick={() => pickHospital(h)} className="min-h-[40px] rounded-full border border-gold/50 bg-active px-4 text-[13.5px] font-semibold text-heading hover:border-gold">{h}</button>)}</div></div>
                  )}
                  <p className="eyebrow !text-muted">{q.trim() ? '' : L('h_all')}</p>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {hospitalList.map((h) => (<li key={h}><button onClick={() => pickHospital(h)} className={listRow}><Building2 className="h-4 w-4 shrink-0 text-gold-ink" aria-hidden /><span className="text-[14.5px] font-semibold text-heading">{h}</span></button></li>))}
                  </ul>
                  {hospitalList.length === 0 && <p className="text-[14px] text-muted">{L('h_none')}</p>}
                  <button onClick={() => say('a_unlisted')} className="text-[13px] font-semibold text-gold-ink underline">{L('h_unlisted')}</button>
                </div>
              )}

              {step === 'doctor' && (
                <div className="space-y-3">
                  <p className="text-[13px] font-semibold text-muted">{L('d_at', { h: hospital })}</p>
                  {searchBox(L('d_search'), () => doctorList[0] && pickDoctor(doctorList[0]))}
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {doctorList.map((d) => (
                      <li key={d.id}><button onClick={() => pickDoctor(d)} className={listRow}>
                        <Stethoscope className="h-4 w-4 shrink-0 text-gold-ink" aria-hidden />
                        <span className="min-w-0"><span className="block truncate text-[14.5px] font-semibold text-heading">Dr. {d.name}</span>{d.specialization && <span className="block truncate text-[12.5px] text-muted">{d.specialization}</span>}</span>
                      </button></li>
                    ))}
                  </ul>
                  {doctorList.length === 0 && <p className="text-[14px] text-muted">{L('d_none')}</p>}
                </div>
              )}

              {step === 'when' && doctor && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-[220px_1fr] sm:items-end">
                    <label className="block"><span className="field-label">{L('w_date')}</span>
                      <input type="date" value={date} min={istToday()} max={addDays(istToday(), 90)} onChange={(e) => e.target.value && chooseDate(e.target.value)} className="field" lang={lang} /></label>
                    <p className="text-[13px] text-muted">{L('w_sayDate')}</p>
                  </div>
                  {slotErr && <p className="text-[13px] text-danger-d">{L('w_slotsLoadFail')}</p>}
                  {!taken && !slotErr && <p className="flex items-center gap-2 text-[13px] text-muted"><Loader2 className="h-4 w-4 animate-spin" />{L('w_loadingSlots')}</p>}
                  {date && taken && free.length > 0 && (
                    <div><p className="eyebrow !text-muted mb-2">{L('w_slots', { d: fmtDateLong(date, lang) })}</p>
                      <div className="flex flex-wrap gap-2">{free.map((t) => <button key={t} onClick={() => chooseTime(t)} className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-gold/60 bg-white px-4 text-[14px] font-semibold text-heading hover:bg-active"><Clock className="h-3.5 w-3.5 text-gold-ink" aria-hidden />{fmtSlot(t, lang)}</button>)}</div></div>
                  )}
                  {date && taken && free.length === 0 && (
                    <div><p className="eyebrow !text-muted mb-2">{L('w_nextDays')}</p>
                      {alt.length === 0 ? <p className="text-[14px] text-muted">{L('a_noSlotsAny')}</p> : (
                        <ul className="space-y-2">{alt.map((a) => (
                          <li key={a.date} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-white p-2.5">
                            <button onClick={() => chooseDate(a.date)} className="mr-1 flex min-h-[40px] items-center gap-1.5 text-[13.5px] font-bold text-heading hover:underline"><Calendar className="h-3.5 w-3.5 text-gold-ink" aria-hidden />{fmtDateLong(a.date, lang)}</button>
                            {a.slots.slice(0, 4).map((t) => <button key={t} onClick={() => { setDate(a.date); setTime(t); setMsgs((m) => [...m, { role: 'u', text: `${fmtDateLong(a.date, lang)} · ${fmtSlot(t, lang)}` }]); ask('type'); }} className="min-h-[36px] rounded-md border border-gold/50 px-2.5 text-[13px] font-semibold hover:bg-active">{fmtSlot(t, lang)}</button>)}
                          </li>))}</ul>)}</div>
                  )}
                </div>
              )}

              {step === 'type' && (
                <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={L('s_type')}>
                  {(['new', 'followup', 'checkup'] as ApptTypeKey[]).map((k) => (
                    <button key={k} role="radio" aria-checked={apptType === k} onClick={() => chooseType(k)} className={`${listRow} justify-center text-center`}><span className="text-[14.5px] font-semibold text-heading">{L(TYPE_LABEL[k])}</span></button>
                  ))}
                </div>
              )}

              {step === 'reason' && (
                <div className="space-y-3">
                  <p className="text-[12.5px] text-muted">{L('r_hint')}</p>
                  <label className="block"><span className="field-label">{lang === 'en' ? L('v_reason') : L('r_said')}</span>
                    <textarea value={reasonOrig} onChange={(e) => { setReasonOrig(e.target.value); if (tState === 'done') { setTState('idle'); setTranslatedFrom(''); } }} rows={3} placeholder={L('r_placeholder')} className="field" lang={lang} />
                    {interim && <span className="mt-1 block text-[13px] italic text-muted">{interim}</span>}</label>
                  {lang !== 'en' && (
                    <label className="block"><span className="field-label">{L('r_english')}</span>
                      <textarea value={reasonEn} onChange={(e) => { enTouched.current = true; setReasonEn(e.target.value); }} rows={3} className="field" lang="en" />
                      {tState === 'busy' && <span className="mt-1 flex items-center gap-2 text-[12.5px] text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" />{L('r_translating')}</span>}
                      {tState === 'done' && <span className="mt-1 block text-[12.5px] text-ok">{L('r_deviceDone')}</span>}
                      {tState === 'unavailable' && <span className="mt-1 block text-[12.5px] text-warn-d">{reasonEn.trim() ? '' : L('r_englishRequired')} {L('r_unavailable')}</span>}
                    </label>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {lang !== 'en' && !deviceTranslate && tState === 'idle' && <p className="text-[12px] text-muted">{L('r_unavailable')}</p>}
                    <button onClick={() => void continueReason()} disabled={!reasonOrig.trim() && !reasonEn.trim()} className="btn btn-dark ml-auto disabled:opacity-50">
                      {lang !== 'en' && !reasonEn.trim() && reasonOrig.trim() && deviceTranslate ? L('r_translate') : L('continue')}
                    </button>
                  </div>
                </div>
              )}

              {step === 'review' && apptType && doctor && (
                <div className="space-y-4">
                  <dl className="divide-y divide-line rounded-lg border border-line bg-white">
                    {([
                      ['v_hospital', hospital, 'hospital'], ['v_doctor', 'Dr. ' + (doctor.name || ''), 'doctor'], ['v_date', fmtDateLong(date, lang), 'when'],
                      ['v_time', fmtSlot(time, lang), 'when'], ['v_type', L(TYPE_LABEL[apptType]), 'type'], ['v_reason', reasonEn, 'reason'],
                    ] as [TxKey, string, Exclude<Step, 'done'>][]).map(([k, v, to]) => (
                      <div key={k} className="flex items-start gap-3 px-4 py-3">
                        <dt className="w-[120px] shrink-0 text-[12.5px] font-bold text-muted">{L(k)}</dt>
                        <dd className="min-w-0 flex-1 break-words text-[14.5px] text-heading">{v}{k === 'v_reason' && <span className="mt-1 block text-[12px] text-muted">{L('v_forDoctor')}</span>}</dd>
                        <button onClick={() => backTo(to)} className="flex min-h-[36px] shrink-0 items-center gap-1 text-[12.5px] font-bold text-gold-ink hover:underline"><Pencil className="h-3 w-3" aria-hidden />{L('edit')}</button>
                      </div>
                    ))}
                    {lang !== 'en' && reasonOrig.trim() && (
                      <div className="flex items-start gap-3 px-4 py-3"><dt className="w-[120px] shrink-0 text-[12.5px] font-bold text-muted">{L('v_original')}</dt><dd className="break-words text-[14.5px] text-heading" lang={lang}>{reasonOrig}</dd></div>
                    )}
                  </dl>
                  {bookErr && <p role="alert" className="rounded-lg border border-danger-bd bg-danger-bg px-3.5 py-2.5 text-[13.5px] text-danger-d">{bookErr}</p>}
                  <p className="text-[12.5px] text-muted">{L('voiceOnlyNote')}</p>
                  <button onClick={() => void confirmBooking()} disabled={busy} className="btn btn-gold w-full disabled:opacity-60 sm:w-auto">
                    {busy ? <><Loader2 className="h-4 w-4 animate-spin" />{L('confirming')}</> : <><Check className="h-4 w-4" />{bookErr ? L('retry') : L('confirm')}</>}
                  </button>
                </div>
              )}

              {step === 'done' && result && doctor && apptType && (
                <div className="space-y-4 text-center sm:text-left">
                  <div className="flex items-center justify-center gap-3 sm:justify-start"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-ok text-white"><Check className="h-5 w-5" /></span>
                    <p className="font-display text-[22px] font-medium text-heading">{L('success')}</p></div>
                  <dl className="grid gap-x-6 gap-y-2 rounded-lg border border-line bg-white p-4 text-left text-[14px] sm:grid-cols-2">
                    <div><dt className="text-[12px] font-bold text-muted">{L('ref')}</dt><dd className="font-mono text-[16px] font-bold text-heading">{result.ref}</dd></div>
                    <div><dt className="text-[12px] font-bold text-muted">{L('v_hospital')}</dt><dd>{hospital}</dd></div>
                    <div><dt className="text-[12px] font-bold text-muted">{L('v_doctor')}</dt><dd>Dr. {doctor.name}</dd></div>
                    <div><dt className="text-[12px] font-bold text-muted">{L('v_date')}</dt><dd>{fmtDateLong(date, lang)} · {fmtSlot(time, lang)}</dd></div>
                    <div><dt className="text-[12px] font-bold text-muted">{L('v_type')}</dt><dd>{L(TYPE_LABEL[apptType])}</dd></div>
                  </dl>
                  <button onClick={close} className="btn btn-dark">{L('done')}</button>
                </div>
              )}

              {/* Typed answer + navigation */}
              {step !== 'done' && step !== 'reason' && (step === 'type' || step === 'when' || step === 'review') && (
                <TypedAnswer placeholder={L('typeHere')} send={L('send')} onSubmit={submitTyped} inputCls={inputCls} />
              )}
              {step !== 'done' && (
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <button onClick={goBack} disabled={step === 'hospital' || busy} className="btn btn-quiet btn-sm disabled:opacity-40"><ArrowLeft className="h-4 w-4" aria-hidden />{L('back')}</button>
                  <button onClick={close} className="btn btn-quiet btn-sm">{L('cancel')}</button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  , document.body);
}

function TypedAnswer({ placeholder, send, onSubmit, inputCls }: { placeholder: string; send: string; onSubmit: (v: string) => void; inputCls: string }) {
  const [v, setV] = useState('');
  return (
    <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); onSubmit(v); setV(''); }}>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={inputCls} />
      <button type="submit" className="btn btn-outline" disabled={!v.trim()}>{send}</button>
    </form>
  );
}
