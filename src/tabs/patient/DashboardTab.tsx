import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Calendar, CalendarPlus, CheckCircle2, Clock, Download, FileText, HeartHandshake, ListChecks, Pill, Stethoscope,
} from 'lucide-react';
import type { Appointment, Medicine, MhdUser, ReportDoc } from '../../lib/types';
import { t } from '../../lib/i18n';
import { fmtTime } from '../../lib/doses';
import { greetKey, fmtD, fmtDT, schedTimeFromDosage, timeToMin } from '../../lib/format';
import { istMinutes, istToday } from '../../lib/voiceParse';
import { bind } from '../bind';
import Modal from '../../components/Modal';
import VoiceBooking from '../../components/VoiceBooking';
import { StatusChip } from '../common';

/** Patient dashboard: what is next, what to take, what is new, and where to go. */
export default function DashboardTab({ me, go }: { me: MhdUser; go: (tab: string) => void }) {
  const [appts, setAppts] = useState<Appointment[] | null>(null);
  const [meds, setMeds] = useState<Medicine[] | null>(null);
  const [reports, setReports] = useState<ReportDoc[] | null>(null);
  const [booking, setBooking] = useState(false);
  const [open, setOpen] = useState<ReportDoc | null>(null);

  useEffect(() => {
    const stops = [
      bind<Appointment>('appointments', [['patientId', '==', me.id]], setAppts, () => setAppts([])),
      bind<Medicine>('medicines', [['patientId', '==', me.id]], setMeds, () => setMeds([])),
      bind<ReportDoc>('reports', [['patientId', '==', me.id]], setReports, () => setReports([])),
    ];
    return () => stops.forEach((s) => s());
  }, [me.id]);

  const today = istToday();
  const nowMin = istMinutes();

  const upcoming = useMemo(() => (appts || [])
    .filter((a) => a.status === 'upcoming' && a.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || timeToMin(a.time) - timeToMin(b.time))
    .slice(0, 3), [appts, today]);

  /** Today's schedule: not-yet-taken doses first (soonest first), then doses already taken. */
  const doses = useMemo(() => (meds || [])
    .filter((m) => m.active !== false)
    .map((m) => {
      const at = m.times?.length ? fmtTime(m.times[0]).padStart(8, '0') : schedTimeFromDosage(m.dosage || '');
      const taken = !!m.takenDates?.[today];
      return { m, at, taken, overdue: !taken && timeToMin(at) < nowMin };
    })
    .sort((a, b) => Number(a.taken) - Number(b.taken) || timeToMin(a.at) - timeToMin(b.at))
    .slice(0, 4), [meds, today, nowMin]);

  const latest = useMemo(() => [...(reports || [])].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3), [reports]);

  const card = 'card flex flex-col';
  const head = 'flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6';
  const link = 'text-[13px] font-bold text-gold-ink hover:underline';

  const actions: [string, typeof Pill, string][] = [
    ['View Medicines', Pill, 'meds'],
    ['View Medical Reports', ListChecks, 'results'],
    ['View Appointments', Calendar, 'appts'],
    ['Contact Care Team', HeartHandshake, 'caretaker'],
    ['View Medical Records', FileText, 'mycase'],
  ];

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-[clamp(1.9rem,3.4vw,2.8rem)] font-light leading-[1.08] text-heading">{t(greetKey())}, {me.name}</h2>
          <p className="mt-2 text-[13.5px] text-muted">
            Health ID <span className="font-mono font-bold text-heading">{me.healthId}</span>
          </p>
        </div>
        <button onClick={() => setBooking(true)} className="btn btn-gold shrink-0"><CalendarPlus className="h-4 w-4" aria-hidden /> Book Appointment</button>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* A — Upcoming appointments */}
        <section className={card} aria-labelledby="dash-appts">
          <div className={head}>
            <h3 id="dash-appts" className="font-display text-[20px] font-normal text-heading">Upcoming Appointments</h3>
            {upcoming.length > 0 && <button onClick={() => go('appts')} className={link}>View All</button>}
          </div>
          {appts === null ? <p className="p-6 text-[13px] text-muted">{t('Loading…')}</p> : upcoming.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-6">
              <p className="text-[14px] text-muted">No upcoming appointments.</p>
              <button onClick={() => setBooking(true)} className="btn btn-outline btn-sm">Book an appointment</button>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((a, i) => (
                <li key={a.id} className="px-5 py-4 sm:px-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[15px] font-bold text-heading"><Stethoscope className="h-4 w-4 shrink-0 text-gold-ink" aria-hidden /><span className="truncate" data-no-i18n>{a.doctorName}</span></p>
                      <p className="mt-0.5 truncate text-[13px] text-muted" data-no-i18n>{a.hospital || '—'}</p>
                    </div>
                    <StatusChip ok={!!a.confirmed} warn={!a.confirmed}>{a.confirmed ? 'Confirmed' : 'Awaiting confirmation'}</StatusChip>
                  </div>
                  <p className={`tnum mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] ${i === 0 ? 'font-semibold text-heading' : 'text-ink'}`}>
                    <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-muted" aria-hidden />{fmtD(a.date)}</span>
                    <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-muted" aria-hidden />{a.time}</span>
                    <span className="text-muted">·</span>
                    <span>{a.type}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* B — Upcoming medicines */}
        <section className={card} aria-labelledby="dash-meds">
          <div className={head}>
            <h3 id="dash-meds" className="font-display text-[20px] font-normal text-heading">Upcoming Medicines</h3>
            <button onClick={() => go('meds')} className={link}>View All</button>
          </div>
          {meds === null ? <p className="p-6 text-[13px] text-muted">{t('Loading…')}</p> : doses.length === 0 ? (
            <p className="p-6 text-[14px] text-muted">No medicines scheduled.</p>
          ) : (
            <ul className="divide-y divide-line">
              {doses.map(({ m, at, taken, overdue }) => (
                <li key={m.id} className="flex items-start gap-4 px-5 py-4 sm:px-6">
                  <div className="w-[74px] shrink-0 text-right">
                    <p className="tnum text-[15px] font-bold text-heading">{at}</p>
                    <p className={`mt-0.5 text-[11px] font-bold uppercase tracking-[0.08em] ${taken ? 'text-ok' : overdue ? 'text-warn-d' : 'text-muted'}`}>
                      {taken ? 'Taken' : overdue ? 'Due now' : 'Next dose'}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1 border-l border-line pl-4">
                    <p className="flex items-center gap-2 text-[14.5px] font-bold text-heading"><span className="truncate" data-no-i18n>{m.name}</span>
                      {taken && <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" aria-label="Taken" />}</p>
                    <p className="mt-0.5 text-[13px] text-ink" data-no-i18n>{m.dosage || '—'}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
                      {m.prescribedBy && !/self-reported/i.test(m.prescribedBy) && <span data-no-i18n>{m.prescribedBy}</span>}
                      <span className={m.verified ? 'font-semibold text-ok' : ''}>{m.verified ? 'Verified' : 'Self-reported'}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* C — Latest reports */}
      <section className={card} aria-labelledby="dash-reports">
        <div className={head}>
          <h3 id="dash-reports" className="font-display text-[20px] font-normal text-heading">Latest Reports</h3>
          {latest.length > 0 && <button onClick={() => go('results')} className={link}>View All</button>}
        </div>
        {reports === null ? <p className="p-6 text-[13px] text-muted">{t('Loading…')}</p> : latest.length === 0 ? (
          <p className="p-6 text-[14px] text-muted">No reports yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {latest.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 sm:px-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-active text-gold-ink"><FileText className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden /></span>
                <div className="min-w-0 flex-1 basis-[200px]">
                  <p className="truncate text-[14.5px] font-bold text-heading" data-no-i18n>{r.title}</p>
                  <p className="tnum mt-0.5 truncate text-[12.5px] text-muted"><span>{r.type}</span> · {fmtD(r.date)}{r.hospital ? <> · <span data-no-i18n>{r.hospital}</span></> : null}</p>
                </div>
                <StatusChip ok={r.verified} warn={!r.verified}>{r.verified ? 'Verified' : 'Pending'}</StatusChip>
                <div className="flex items-center gap-2">
                  <button onClick={() => setOpen(r)} className="btn btn-outline btn-sm">View</button>
                  {r.fileData && <a href={r.fileData} download={`${r.title}`} className="btn btn-quiet btn-sm" aria-label={`${t('Download')} ${r.title}`}><Download className="h-4 w-4" aria-hidden /></a>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* D — Quick actions */}
      <section aria-labelledby="dash-actions">
        <h3 id="dash-actions" className="eyebrow !text-muted mb-3">{t('Quick Actions')}</h3>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {actions.map(([label, Icon, key]) => (
            <li key={key}>
              <button onClick={() => go(key)} className="card group flex min-h-[88px] w-full flex-col justify-between gap-3 p-4 text-left hover:border-gold">
                <Icon className="h-5 w-5 text-gold-ink" strokeWidth={1.5} aria-hidden />
                <span className="flex items-center justify-between gap-2 text-[13.5px] font-semibold text-heading">{label}<ArrowRight className="h-3.5 w-3.5 shrink-0 text-ghost transition-transform group-hover:translate-x-0.5 group-hover:text-gold-ink" aria-hidden /></span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {booking && <VoiceBooking patient={me} onClose={() => setBooking(false)} />}

      {open && (
        <Modal title={open.title} onClose={() => setOpen(null)} icon={<FileText className="h-5 w-5" strokeWidth={1.5} />}>
          {open.fileData && <img src={open.fileData} alt={open.title} className="mb-4 w-full rounded-lg border border-line" />}
          <dl className="space-y-1.5 text-[13px]">
            {([['Type', open.type], ['Date', fmtD(open.date)], ['Hospital', open.hospital], ['Doctor', open.doctor], ['Note', open.note],
              ['Uploaded on', fmtDT(open.createdAt)], ['Status', open.verified ? 'Verified' : 'Awaiting verification']] as [string, string | undefined][]).map(([k, v]) => v && (
              <div key={k} className="flex gap-2"><dt className="w-[110px] shrink-0 text-muted">{k}</dt><dd className="text-ink">{v}</dd></div>
            ))}
          </dl>
          {open.fileData && <a href={open.fileData} download={open.title} className="btn btn-outline btn-sm mt-4 inline-flex"><Download className="h-4 w-4" aria-hidden /> Download</a>}
        </Modal>
      )}
    </div>
  );
}
