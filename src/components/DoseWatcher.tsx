import { useEffect, useRef } from 'react';
import type { MhdUser } from '../lib/types';
import { useDoses } from '../lib/useDoses';
import { escalateMissed, fmtTime, systemNotify } from '../lib/doses';
import { toast } from './Toaster';
import { alarm } from '../lib/sound';

/** Runs for the whole patient session: reminds at each dose time, and tells the caretaker if it is not marked in 5 minutes. */
export default function DoseWatcher({ me }: { me: MhdUser }) {
  const { doses, now } = useDoses([me.id]);
  const seen = useRef(new Set<string>());
  const a = me.caretakerAssignment;
  const caretakerId = a?.status === 'accepted' ? a.caretakerId : '';

  useEffect(() => {
    for (const d of doses) {
      // one pop-up per reminder: the first one and again after each snooze
      if (d.state === 'due' && !seen.current.has(`d${d.id}_${d.snoozes}`)) {
        seen.current.add(`d${d.id}_${d.snoozes}`);
        const msg = `Time to take ${d.name} — ${fmtTime(d.time)}`;
        toast(msg, 'info'); alarm(); systemNotify('Medicine reminder', msg);
      }
      // only warn for recent misses; older ones just show as missed in the Medicine Reminder page
      if (d.state === 'missed' && now - d.deadline < 2 * 3600_000 && !seen.current.has(`m${d.id}`)) {
        seen.current.add(`m${d.id}`);
        toast(caretakerId ? `You missed ${d.name} (${fmtTime(d.time)}). Your caretaker was informed.` : `You missed ${d.name} (${fmtTime(d.time)}).`, 'err');
        alarm(); systemNotify('You missed your medicine', `Please take ${d.name} now.`);
        if (caretakerId && !d.log?.escalated) escalateMissed(d, me.name, caretakerId).catch(() => { /* retried on next load */ });
      }
    }
  }, [doses, now, caretakerId, me.name]);

  return null;
}
