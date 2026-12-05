import { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock, ArrowRight, Calendar, CalendarPlus, CheckCircle2, Clock, Download, Droplet, FileText, HeartHandshake, ListChecks, Pill, ShieldAlert, Stethoscope,
} from 'lucide-react';
import type { Appointment, Medicine, MhdUser, ReportDoc, VitalsDoc } from '../../lib/types';
import { t } from '../../lib/i18n';
import { fmtTime } from '../../lib/doses';
import { useDoses } from '../../lib/useDoses';
import { greetKey, fmtD, fmtDT, ageOf, timeToMin } from '../../lib/format';
import { istToday } from '../../lib/voiceParse';
import { bind } from '../bind';
import Modal from '../../components/Modal';
import VoiceBooking from '../../components/VoiceBooking';
import { StatusChip } from '../common';

/** Patient dashboard: what is next, what to take, what is new, and where to go. */
export default function DashboardTab({ me, go }: { me: MhdUser; go: (tab: string) => void }) {
  const [appts, setAppts] = useState<Appointment[] | null>(null);
  const [meds, setMeds] = useState<Medicine[] | null>(null);
  const [reports, setReports] = useState<ReportDoc[] | null>(null);
  const [vitals, setVitals] = useState<VitalsDoc[]>([]);
  const { doses: todayDoses, loading: dosesLoading } = useDoses([me.id]);
  const [booking, setBooking] = useState(false);
  const [open, setOpen] = useState<ReportDoc | null>(null);

  useEffect(() => {
    const stops = [
      bind<Appointment>('appointments', [['patientId', '==', me.id]], setAppts, () => setAppts([])),
      bind<Medicine>('medicines', [['patientId', '==', me.id]], setMeds, () => setMeds([])),
      bind<ReportDoc>('reports', [['patientId', '==', me.id]], setReports, () => setReports([])),
      bind<VitalsDoc>('vitals', [['patientId', '==', me.id]], (r) => setVitals(r.sort((a, b) => b.createdAt - a.createdAt)), () => setVitals([])),
    ];
    return () => stops.forEach((s) => s());
  }, [me.id]);

  const today = istToday();

  const upcoming = useMemo(() => (appts || [])
    .filter((a) => a.status === 'upcoming' && a.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || timeToMin(a.time) - timeToMin(b.time))
    .slice(0, 3), [appts, today]);

  const latest = useMemo(() => [...(reports || [])].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3), [reports]);
  const activeMeds = (meds || []).filter((m) => m.active !== false);
  const taken = todayDoses.filter((d) => d.state === 'taken').length;
  const missed = todayDoses.filter((d) => d.state === 'missed').length;
  const nextDose = todayDoses.find((d) => d.state === 'due' || d.state === 'snoozed' || d.state === 'upcoming');
  const pct = todayDoses.length ? Math.round((taken / todayDoses.length) * 100) : 0;
  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const pendingReports = (reports || []).filter((r) => !r.verified).length;
  const caretaker = me.caretakerAssignment?.status === 'accepted' ? me.caretakerAssignment.caretakerName : '';
  const bmi = Number(me.heightCm) > 0 && Number(me.weightKg) > 0 ? (Number(me.weightKg) / ((Number(me.heightCm) / 100) ** 2)).toFixed(1) : '';
  const v = vitals[0];
  const age = ageOf(me.dob);

  const card = 'card flex min-w-0 flex-col';
  const head = 'flex items-center justify-between gap-3 border-b border-line px-5 py-4';
  const link = 'text-[13px] font-bold text-gold-ink hover:underline';

  const actions: [string, typeof Pill, string][] = [
    ['View Medicines', Pill, 'meds'],
    ['View Medical Reports', ListChecks, 'results'],
    ['View Appointments', Calendar, 'appts'],
    ['Contact Care Team', HeartHandshake, 'caretaker'],
    ['View Medical Records', FileText, 'mycase'],
  ];

  const stat = (icon: React.ReactNode, label: string, value: React.ReactNode, sub: string, tone = 'text-heading') => (
    <div className="card group relative overflow-hidden p-5 transition-shadow hover:shadow-md">
      <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-gold via-champagne to-transparent" aria-hidden />
      <div className="flex items-center justify-between">
        <p className="eyebrow !text-muted">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-active text-gold-ink">{icon}</span>
      </div>
      <p className={`mt-4 truncate font-display text-[26px] font-light leading-none sm:text-[32px] ${tone}`}>{value}</p>
      <p className="mt-2 truncate text-[12.5px] text-muted">{sub}</p>
    </div>
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-black text-white shadow-lg" aria-label="Welcome">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(181,150,85,0.28),transparent_60%)]" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-champagne to-transparent" aria-hidden />
        <div className="relative grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-champagne">{t(greetKey())} <span className="text-white/40">·</span> <span className="font-semibold text-white/60">{todayLabel}</span></p>
            <h2 className="mt-3 font-display text-[clamp(2rem,3.8vw,3rem)] font-light leading-[1.05]">{me.name}</h2>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-[12px]">
              <span className="rounded-full border border-champagne/40 bg-white/5 px-3 py-1 font-mono font-bold tracking-wide text-champagne">{me.healthId}</span>
              {age > 0 && <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">{age} yrs{me.gender ? ` · ${me.gender}` : ''}</span>}
              {me.bloodGroup && <span className="inline-flex items-center gap-1 rounded-full bg-danger px-3 py-1 font-bold"><Droplet className="h-3 w-3" aria-hidden />{me.bloodGroup}</span>}
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button onClick={() => setBooking(true)} className="btn btn-gold shrink-0"><CalendarPlus className="h-4 w-4" aria-hidden /> Book Appointment</button>
              {nextDose && (
                <button onClick={() => go('reminders')} className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-left backdrop-blur hover:bg-white/10">
                  <AlarmClock className="h-5 w-5 text-champagne" aria-hidden />
                  <span><span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-white/60">Next medicine</span><span className="block text-[14px] font-semibold">{nextDose.name} · {fmtTime(nextDose.time)}</span></span>
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur" aria-label="Today's adherence">
            <div className="relative h-[104px] w-[104px] shrink-0">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
                <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="#D8C18B" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 263.9} 263.9`} className="transition-all duration-700" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-[26px] font-light leading-none">{todayDoses.length ? `${pct}%` : '—'}</span></div>
            </div>
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-white/60">Today&apos;s adherence</p>
              <p className="mt-1.5 text-[15px] font-semibold">{todayDoses.length ? `${taken} of ${todayDoses.length} doses taken` : 'No doses scheduled'}</p>
              <p className={`mt-1 text-[12.5px] ${missed ? 'text-[#F0A3A3]' : 'text-white/60'}`}>{missed ? `${missed} missed` : todayDoses.length ? 'On track' : 'Enjoy your day'}</p>
            </div>
          </div>
        </div>
      </section>

      {/* At a glance */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="At a glance">
        {stat(<Calendar className="h-[18px] w-[18px]" strokeWidth={1.6} />, 'Next appointment',
          upcoming[0] ? fmtD(upcoming[0].date) : '—', upcoming[0] ? `${upcoming[0].time} · Dr. ${upcoming[0].doctorName.replace(/^Dr\.? /, '')}` : 'Nothing booked')}
        {stat(<Pill className="h-[18px] w-[18px]" strokeWidth={1.6} />, "Today's medicines",
          todayDoses.length ? `${taken}/${todayDoses.length}` : '—', todayDoses.length ? (missed ? `${missed} missed` : 'doses taken') : `${activeMeds.length} active`, missed ? 'text-danger' : 'text-heading')}
        {stat(<FileText className="h-[18px] w-[18px]" strokeWidth={1.6} />, 'Reports', reports === null ? '…' : reports.length, pendingReports ? `${pendingReports} awaiting verification` : 'All verified')}
        {stat(<HeartHandshake className="h-[18px] w-[18px]" strokeWidth={1.6} />, 'Caretaker', caretaker ? 'Connected' : 'None', caretaker || 'Choose one in My Caretaker', caretaker ? 'text-ok' : 'text-heading')}
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-6">
          {/* Today's medicines */}
          <section className={card} aria-labelledby="dash-meds">
            <div className={head}>
              <h3 id="dash-meds" className="font-display text-[20px] font-normal text-heading">Today&apos;s Medicines</h3>
              <button onClick={() => go('reminders')} className={link}>Medicine Reminder</button>
            </div>
            {dosesLoading || meds === null ? <p className="p-6 text-[13px] text-muted">{t('Loading…')}</p> : todayDoses.length > 0 ? (
              <ul className="divide-y divide-line">
                {todayDoses.map((d) => (
                  <li key={d.id} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-stripe">
                    <p className="tnum w-[72px] shrink-0 text-[14px] font-bold text-heading">{fmtTime(d.time)}</p>
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ring-4 ${d.state === 'taken' ? 'bg-ok ring-ok-bg' : d.state === 'missed' ? 'bg-danger ring-danger-bg' : d.state === 'upcoming' ? 'bg-ghost ring-app' : 'bg-gold ring-active'}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-[14px] font-bold text-heading"><span className="truncate" data-no-i18n>{d.name}</span>{d.state === 'taken' && <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" aria-label="Taken" />}</p>
                      <p className="mt-0.5 truncate text-[12.5px] text-muted" data-no-i18n>{d.dosage || '—'}</p>
                    </div>
                    <StatusChip ok={d.state === 'taken'} warn={d.state === 'due' || d.state === 'snoozed' || d.state === 'upcoming'} danger={d.state === 'missed'}>
                      {d.state === 'taken' ? 'Taken' : d.state === 'missed' ? 'Missed' : d.state === 'due' ? 'Take now' : d.state === 'snoozed' ? 'Snoozed' : 'Upcoming'}
                    </StatusChip>
                  </li>
                ))}
              </ul>
            ) : activeMeds.length > 0 ? (
              <ul className="divide-y divide-line">
                {activeMeds.slice(0, 4).map((m) => (
                  <li key={m.id} className="flex items-center gap-4 px-5 py-3.5">
                    <Pill className="h-4 w-4 shrink-0 text-gold-ink" aria-hidden />
                    <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-bold text-heading" data-no-i18n>{m.name}</p><p className="truncate text-[12.5px] text-muted" data-no-i18n>{m.dosage || '—'}</p></div>
                    <StatusChip ok={m.verified} warn={!m.verified}>{m.verified ? 'Verified' : 'Self-reported'}</StatusChip>
                  </li>
                ))}
              </ul>
            ) : <p className="p-6 text-[14px] text-muted">No medicines scheduled.</p>}
          </section>

          {/* Appointments */}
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
                  <li key={a.id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-[14.5px] font-bold text-heading"><Stethoscope className="h-4 w-4 shrink-0 text-gold-ink" aria-hidden /><span className="truncate" data-no-i18n>{a.doctorName}</span></p>
                        <p className="mt-0.5 truncate text-[12.5px] text-muted" data-no-i18n>{a.hospital || '—'}</p>
                      </div>
                      <StatusChip ok={!!a.confirmed} warn={!a.confirmed}>{a.confirmed ? 'Confirmed' : 'Awaiting confirmation'}</StatusChip>
                    </div>
                    <p className={`tnum mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] ${i === 0 ? 'font-semibold text-heading' : 'text-ink'}`}>
                      <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-muted" aria-hidden />{fmtD(a.date)}</span>
                      <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-muted" aria-hidden />{a.time}</span>
                      <span className="text-muted">·</span><span>{a.type}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-6">
          {/* Health snapshot */}
          <section className={card} aria-labelledby="dash-health">
            <div className={head}><h3 id="dash-health" className="font-display text-[20px] font-normal text-heading">Health Snapshot</h3><button onClick={() => go('tracking')} className={link}>Details</button></div>
            <div className="space-y-4 p-5">
              {me.allergies && !/none/i.test(me.allergies) ? (
                <div className="flex gap-3 rounded-lg border border-danger-bd bg-danger-bg p-3"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden /><div className="min-w-0"><p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-danger">Allergies</p><p className="mt-0.5 text-[13px] font-semibold text-danger-d">{me.allergies}</p></div></div>
              ) : null}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
                <div><dt className="text-muted">Height</dt><dd className="font-semibold text-heading">{me.heightCm ? `${me.heightCm} cm` : '—'}</dd></div>
                <div><dt className="text-muted">Weight</dt><dd className="font-semibold text-heading">{me.weightKg ? `${me.weightKg} kg` : '—'}</dd></div>
                <div><dt className="text-muted">BMI</dt><dd className="font-semibold text-heading">{bmi || '—'}</dd></div>
                <div><dt className="text-muted">Blood group</dt><dd className="font-semibold text-heading">{me.bloodGroup || '—'}</dd></div>
                <div className="col-span-2"><dt className="text-muted">Conditions</dt><dd className="font-semibold text-heading">{me.conditions || '—'}</dd></div>
              </dl>
              {v && (
                <div className="border-t border-line pt-3">
                  <p className="eyebrow !text-muted">Latest vitals · {fmtD(v.date)}</p>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    {([['BP', v.bp || '—'], ['Heart', v.hr ? `${v.hr} bpm` : '—'], ['Temp', v.temp ? `${v.temp}°F` : '—']] as [string, string][]).map(([k, val]) => (
                      <div key={k} className="rounded-lg bg-app px-2 py-2"><p className="text-[10.5px] text-muted">{k}</p><p className="tnum text-[13px] font-bold text-heading">{val}</p></div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Latest reports */}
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
                  <li key={r.id} className="flex items-center gap-3 px-5 py-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-active text-gold-ink"><FileText className="h-4 w-4" strokeWidth={1.5} aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-heading" data-no-i18n>{r.title}</p>
                      <p className="tnum truncate text-[12px] text-muted">{r.type} · {fmtD(r.date)}</p>
                    </div>
                    <button onClick={() => setOpen(r)} className="btn btn-outline btn-sm">View</button>
                    {r.fileData && <a href={r.fileData} download={`${r.title}`} className="btn btn-quiet btn-sm" aria-label={`${t('Download')} ${r.title}`}><Download className="h-4 w-4" aria-hidden /></a>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Quick actions */}
      <section aria-labelledby="dash-actions">
        <h3 id="dash-actions" className="eyebrow !text-muted mb-3">{t('Quick Actions')}</h3>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {actions.map(([label, Icon, key]) => (
            <li key={key}>
              <button onClick={() => go(key)} className="card group flex min-h-[104px] w-full flex-col justify-between gap-4 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-gold hover:shadow-md">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-active text-gold-ink transition-colors group-hover:bg-gold group-hover:text-black"><Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden /></span>
                <span className="flex items-center justify-between gap-2 text-[13.5px] font-semibold text-heading">{label}<ArrowRight className="h-3.5 w-3.5 shrink-0 text-ghost transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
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
