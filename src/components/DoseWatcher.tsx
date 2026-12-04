import { useEffect, useRef } from 'react';
import type { MhdUser } from '../lib/types';
import { useDoses } from '../lib/useDoses';
import { GRACE_MS, beep, escalateMissed, fmtTime, systemNotify } from '../lib/doses';
import { toast } from './Toaster';

/** Runs for the whole patient session: reminds at each dose time, and tells the caretaker if it is not marked in 5 minutes. */
export default function DoseWatcher({ me }: { me: MhdUser }) {
  const { doses, now } = useDoses([me.id]);
  const seen = useRef(new Set<string>());
  const a = me.caretakerAssignment;
  const caretakerId = a?.status === 'accepted' ? a.caretakerId : '';

  useEffect(() => {
    for (const d of doses) {
      if (d.state === 'due' && !seen.current.has(`d${d.id}`)) {
        seen.current.add(`d${d.id}`);
        const msg = `Time to take ${d.name} — ${fmtTime(d.time)}`;
        toast(msg, 'info'); beep(); systemNotify('Medicine reminder', msg);
      }
      // only alert for recent misses; older ones just show as missed in the Medicine Reminder page
      const fresh = now - d.dueAt < GRACE_MS + 2 * 3600_000;
      if (d.state === 'missed' && fresh && !d.log?.escalated && !seen.current.has(`m${d.id}`)) {
        seen.current.add(`m${d.id}`);
        toast(caretakerId ? `You missed ${d.name} (${fmtTime(d.time)}). Your caretaker was informed.` : `You missed ${d.name} (${fmtTime(d.time)}).`, 'err');
        if (caretakerId) escalateMissed(d, me.name, caretakerId).catch(() => { seen.current.delete(`m${d.id}`); });
      }
    }
  }, [doses, now, caretakerId, me.name]);

  return null;
}
