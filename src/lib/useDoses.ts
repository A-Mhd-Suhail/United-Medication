import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import type { DoseLog, Medicine } from './types';
import { dayStr, viewDoses, type DoseView } from './doses';

/** Live today's doses (with state) for one or more patients; re-evaluates every 15 seconds. */
export function useDoses(patientIds: string[]): { doses: DoseView[]; loading: boolean; now: number } {
  const key = patientIds.join(',');
  const [meds, setMeds] = useState<Medicine[]>([]);
  const [logs, setLogs] = useState<DoseLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  const date = dayStr(new Date(now));

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);

  useEffect(() => {
    const ids = key ? key.split(',').slice(0, 30) : [];
    if (!ids.length) { setMeds([]); setLoading(false); return; }
    return onSnapshot(query(collection(db, 'medicines'), where('patientId', 'in', ids)), (s) => {
      setMeds(s.docs.map((d) => ({ id: d.id, ...d.data() } as Medicine)));
      setLoading(false);
    }, () => setLoading(false));
  }, [key]);

  useEffect(() => {
    const ids = key ? key.split(',').slice(0, 30) : [];
    if (!ids.length) { setLogs([]); return; }
    return onSnapshot(query(collection(db, 'doseLogs'), where('patientId', 'in', ids), where('date', '==', date)),
      (s) => setLogs(s.docs.map((d) => ({ id: d.id, ...d.data() } as DoseLog))), () => { /* ignore */ });
  }, [key, date]);

  const doses = useMemo(() => viewDoses(meds, logs, date, now), [meds, logs, date, now]);
  return { doses, loading, now };
}
