/* Medicine reminders: which doses fall on a day, whether each is upcoming / due / taken / missed,
 * and the escalation to the caretaker when a dose is not marked within 5 minutes of its time.
 * Runs entirely in the browser (Firestore free plan, no Cloud Functions): the patient portal and the
 * caretaker portal both run the same check, and a transaction on the dose record makes sure the
 * caretaker is told only once. */

import { doc, runTransaction, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { DoseLog, Medicine } from './types';
import { notify } from './fs';

/** Each reminder waits 5 minutes for "done". The patient may snooze up to 3 times (5 more minutes each);
 * after the last window passes the dose counts as missed and the caretaker is told. */
export const GRACE_MS = 5 * 60_000;
export const MAX_SNOOZES = 3;

export interface Dose {
  id: string; medicineId: string; patientId: string; name: string; dosage: string;
  date: string; time: string; dueAt: number;
}
export type DoseState = 'upcoming' | 'due' | 'snoozed' | 'taken' | 'missed';
export interface DoseView extends Dose { state: DoseState; log?: DoseLog; snoozes: number; /** when the dose becomes missed */ deadline: number; /** when the next reminder fires */ remindAt: number }

const pad = (n: number) => String(n).padStart(2, '0');
export const dayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "8am, 2:30 pm, 20:00" -> ["08:00","14:30","20:00"] (sorted, unique). Words like morning/night also work. */
export function parseTimes(input: string): string[] {
  const words: Record<string, string> = { morning: '08:00', breakfast: '08:00', afternoon: '14:00', lunch: '13:00', evening: '18:00', night: '20:00', dinner: '20:00', bedtime: '22:00' };
  const out = new Set<string>();
  for (const part of input.toLowerCase().split(/[,;/\n]+/)) {
    const t = part.trim();
    if (!t) continue;
    if (words[t]) { out.add(words[t]); continue; }
    const m = t.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/);
    if (!m) continue;
    let h = Number(m[1]); const min = Number(m[2] || 0);
    if (m[3] === 'pm' && h < 12) h += 12;
    if (m[3] === 'am' && h === 12) h = 0;
    if (h > 23 || min > 59) continue;
    out.add(`${pad(h)}:${pad(min)}`);
  }
  return [...out].sort();
}

export const fmtTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Is this medicine running on `date`? (active, started, and inside its course length if one is given) */
function runsOn(m: Medicine, date: string): boolean {
  if (m.active === false) return false;
  if (m.startDate && date < m.startDate) return false;
  const days = parseInt(String(m.durationDays || ''), 10);
  if (days > 0 && m.startDate) {
    const end = new Date(`${m.startDate}T00:00:00`);
    end.setDate(end.getDate() + days);
    if (date >= dayStr(end)) return false;
  }
  return true;
}

export function dosesForDay(meds: Medicine[], date: string): Dose[] {
  const out: Dose[] = [];
  for (const m of meds) {
    if (!m.times?.length || !runsOn(m, date)) continue;
    for (const time of m.times) {
      out.push({
        id: `${m.id}_${date}_${time.replace(':', '')}`, medicineId: m.id, patientId: m.patientId,
        name: m.name, dosage: m.dosage || '', date, time, dueAt: new Date(`${date}T${time}:00`).getTime(),
      });
    }
  }
  return out.sort((a, b) => a.dueAt - b.dueAt);
}

export function viewDoses(meds: Medicine[], logs: DoseLog[], date: string, now: number): DoseView[] {
  const byId = new Map(logs.map((l) => [l.id, l]));
  return dosesForDay(meds, date).map((d) => {
    const log = byId.get(d.id);
    const snoozes = Math.min(log?.snoozes || 0, MAX_SNOOZES);
    const remindAt = d.dueAt + snoozes * GRACE_MS;
    const deadline = remindAt + GRACE_MS;
    const state: DoseState = log?.status === 'taken' ? 'taken'
      : now < d.dueAt ? 'upcoming' : now < remindAt ? 'snoozed' : now < deadline ? 'due' : 'missed';
    return { ...d, state, log, snoozes, deadline, remindAt };
  });
}

const base = (d: Dose) => ({ patientId: d.patientId, medicineId: d.medicineId, name: d.name, date: d.date, time: d.time, dueAt: d.dueAt });

export async function markDoseTaken(d: Dose, byName: string) {
  await setDoc(doc(db, 'doseLogs', d.id), { ...base(d), status: 'taken', takenAt: Date.now(), takenBy: byName }, { merge: true });
  // keep the simple "taken today" tick in sync for the older medicine screens
  updateDoc(doc(db, 'medicines', d.medicineId), { [`takenDates.${d.date}`]: true }).catch(() => { /* best effort */ });
}

export async function snoozeDose(d: DoseView) {
  if (d.snoozes >= MAX_SNOOZES) return;
  await setDoc(doc(db, 'doseLogs', d.id), { ...base(d), status: 'pending', snoozes: d.snoozes + 1 }, { merge: true });
}

/** Tell the caretaker a dose was missed. Safe to call from several browsers: only the first one wins. */
export async function escalateMissed(d: Dose, patientName: string, caretakerId: string): Promise<boolean> {
  const ref = doc(db, 'doseLogs', d.id);
  const won = await runTransaction(db, async (tx) => {
    const s = await tx.get(ref);
    if (s.exists() && (s.data().escalated || s.data().status === 'taken')) return false;
    tx.set(ref, { ...base(d), status: 'pending', escalated: true, escalatedAt: Date.now() }, { merge: true });
    return true;
  });
  if (won) {
    await notify(caretakerId, 'Missed medicine', `${patientName} did not take ${d.name} (${fmtTime(d.time)}) within 5 minutes.`, 'overview');
    await notify(d.patientId, 'You missed your medicine', `You did not take ${d.name} (${fmtTime(d.time)}). Your caretaker has been informed. Please take it now.`, 'reminders');
  }
  return won;
}

/** Short two-tone beep; silent if the browser has not allowed audio yet. */
export function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    [880, 660].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.22 + 0.2);
      o.start(ctx.currentTime + i * 0.22); o.stop(ctx.currentTime + i * 0.22 + 0.2);
    });
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch { /* audio unavailable */ }
}

export function systemNotify(title: string, body: string) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, icon: '/favicon.ico' });
  } catch { /* some browsers only allow it via service worker */ }
}
