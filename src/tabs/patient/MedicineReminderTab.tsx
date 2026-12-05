import { useState } from 'react';
import { AlarmClock, BellRing, BellOff, Check, Clock, HeartHandshake, Phone, Pill } from 'lucide-react';
import type { MhdUser } from '../../lib/types';
import { useDoses } from '../../lib/useDoses';
import { MAX_SNOOZES, fmtTime, markDoseTaken, snoozeDose, type DoseState } from '../../lib/doses';
import { toast } from '../../components/Toaster';
import { PageHeader, Loading, EmptyState, StatusChip } from '../common';

const LABEL: Record<DoseState, string> = { upcoming: 'Upcoming', due: 'Take now', snoozed: 'Snoozed', taken: 'Taken', missed: 'Missed' };

export default function MedicineReminderTab({ patientData }: { patientData: MhdUser }) {
  const { doses, loading, now } = useDoses([patientData.id]);
  const [perm, setPerm] = useState<NotificationPermission | 'none'>('Notification' in window ? Notification.permission : 'none');
  const [busyId, setBusyId] = useState('');
  const a = patientData.caretakerAssignment;
  const caretaker = a?.status === 'accepted' ? a.caretakerName : '';

  const enable = async () => {
    try { setPerm(await Notification.requestPermission()); } catch { /* unsupported */ }
  };
  const done = async (id: string) => {
    const d = doses.find((x) => x.id === id);
    if (!d || (d.state === 'missed' && caretaker)) return;
    setBusyId(id);
    try { await markDoseTaken(d, patientData.name); toast('Marked as taken'); }
    catch { toast('Could not save. Try again.', 'err'); }
    finally { setBusyId(''); }
  };

  const snooze = async (id: string) => {
    const d = doses.find((x) => x.id === id);
    if (!d) return;
    setBusyId(id);
    try { await snoozeDose(d); toast(d.snoozes === 0 ? 'Snoozed for 1 minute' : 'Snoozed for 10 seconds', 'info'); }
    catch { toast('Could not save. Try again.', 'err'); }
    finally { setBusyId(''); }
  };

  if (loading) return <div className="max-w-[1120px]"><Loading /></div>;
  const left = doses.filter((d) => d.state === 'upcoming' || d.state === 'due' || d.state === 'snoozed').length;
  const missed = doses.filter((d) => d.state === 'missed').length;

  return (
    <div className="max-w-[1120px] space-y-6 pb-12">
      <PageHeader title="Medicine Reminder" sub="Medicines your doctor prescribed, with the time to take each one. Mark each dose as done. You can snooze up to 2 times (1 minute, then 10 seconds); after that your caretaker is told." />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4"><p className="eyebrow !text-muted">Left today</p><p className="mt-1 font-display text-[30px] font-light text-heading">{left}</p></div>
        <div className="card p-4"><p className="eyebrow !text-muted">Missed today</p><p className={`mt-1 font-display text-[30px] font-light ${missed ? 'text-danger' : 'text-heading'}`}>{missed}</p></div>
        <div className="card flex items-start gap-3 p-4">
          <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-gold" strokeWidth={1.5} />
          <p className="text-[12.5px] leading-relaxed text-muted">
            {caretaker ? <>Missed doses go to <b className="text-ink">{caretaker}</b>. <button onClick={() => window.dispatchEvent(new CustomEvent('mhd:navigate', { detail: 'caretaker' }))} className="inline-flex items-center gap-1 font-semibold text-primary-ink hover:underline"><Phone className="h-3 w-3" /> Call</button></> : 'No caretaker connected. Ask your doctor to assign one so missed doses reach them.'}
          </p>
        </div>
      </div>

      {perm === 'default' && (
        <button onClick={enable} className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface p-4 text-left hover:border-gold">
          <BellRing className="h-5 w-5 text-gold" strokeWidth={1.5} />
          <span className="text-[13px] text-ink"><b>Turn on phone/desktop alerts</b> <span>— get a pop-up at each medicine time. Keep this page open in a browser tab.</span></span>
        </button>
      )}

      {doses.length === 0 ? (
        <EmptyState icon={<Pill className="mx-auto h-8 w-8 text-ghost" strokeWidth={1.5} />} title="No reminders for today" sub="When your doctor prescribes medicine with timings, it appears here." />
      ) : (
        <div className="space-y-3">
          {doses.map((d) => {
            const mins = Math.max(1, Math.ceil((d.deadline - now) / 60000));
            return (
              <div key={d.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 shadow-sm ${d.state === 'due' ? 'border-gold bg-active' : d.state === 'missed' ? 'border-danger-bd bg-danger-bg/40' : 'border-line bg-surface'}`}>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-app text-gold">
                    {d.state === 'due' ? <AlarmClock className="h-5 w-5" strokeWidth={1.6} /> : <Clock className="h-5 w-5" strokeWidth={1.6} />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-ink">{d.name} <span className="font-normal text-muted">· {fmtTime(d.time)}</span></p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {d.dosage || 'As prescribed'}
                      {d.state === 'due' && ` · mark within ${mins} min`}
                      {d.state === 'snoozed' && ` · reminds again at ${new Date(d.remindAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`}
                      {d.state === 'taken' && d.log?.takenAt && ` · taken at ${new Date(d.log.takenAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`}
                      {d.state === 'missed' && (d.log?.escalated ? ' · caretaker informed' : '')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusChip ok={d.state === 'taken'} warn={d.state === 'due'} danger={d.state === 'missed'}>{LABEL[d.state]}</StatusChip>
                  {d.state === 'due' && d.snoozes < MAX_SNOOZES && (
                    <button onClick={() => snooze(d.id)} disabled={busyId === d.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[12.5px] font-medium text-muted hover:border-gold disabled:opacity-60">
                      <BellOff className="h-4 w-4" /> {`Snooze · ${MAX_SNOOZES - d.snoozes} left`}
                    </button>
                  )}
                  {d.state === 'missed' && caretaker && (
                    <span className="max-w-[210px] text-right text-[11.5px] leading-snug text-muted">Missed. Only your caretaker can mark this as taken.</span>
                  )}
                  {d.state !== 'taken' && !(d.state === 'missed' && caretaker) && (
                    <button onClick={() => done(d.id)} disabled={busyId === d.id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-on-primary hover:bg-primary-d disabled:opacity-60">
                      <Check className="h-4 w-4" /> Mark as done
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
