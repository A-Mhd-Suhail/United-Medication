import { useEffect, useState } from 'react';
import type { CaseDoc, Medicine, MhdUser, ReportDoc, VitalsDoc } from '../../lib/types';
import { fmtD, fmtDT } from '../../lib/format';
import { bind } from '../bind';

const age = (dob?: string) => (dob ? `${Math.max(0, Math.floor((Date.now() - new Date(dob).getTime()) / 31557600000))} yrs` : '—');

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h3 className="eyebrow !text-muted mb-3">{title}</h3>
      {children}
    </section>
  );
}
function Row({ k, v }: { k: string; v?: React.ReactNode }) {
  return <p className="py-1 text-[13px]"><span className="text-muted">{k}: </span><span className="whitespace-pre-line text-ink">{v || '—'}</span></p>;
}

/** Everything a caretaker may see about their assigned patient (profile, history, vitals, cases, reports, medicines). */
export default function PatientDetails({ p }: { p: MhdUser }) {
  const [cases, setCases] = useState<CaseDoc[]>([]);
  const [reports, setReports] = useState<ReportDoc[]>([]);
  const [vitals, setVitals] = useState<VitalsDoc[]>([]);
  const [meds, setMeds] = useState<Medicine[]>([]);

  useEffect(() => {
    const w: [string, '==', string][] = [['patientId', '==', p.id]];
    const stops = [
      bind<CaseDoc>('cases', w, (r) => setCases(r.sort((a, b) => b.createdAt - a.createdAt))),
      bind<ReportDoc>('reports', w, (r) => setReports(r.sort((a, b) => (b.date || '').localeCompare(a.date || '')))),
      bind<VitalsDoc>('vitals', w, (r) => setVitals(r.sort((a, b) => b.createdAt - a.createdAt))),
      bind<Medicine>('medicines', w, setMeds),
    ];
    return () => stops.forEach((s) => s());
  }, [p.id]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Group title="Profile">
        <Row k="Name" v={p.name} /><Row k="Health ID" v={p.healthId} /><Row k="Age" v={age(p.dob)} /><Row k="Gender" v={p.gender} />
        <Row k="Blood group" v={p.bloodGroup} /><Row k="Height / weight" v={`${p.heightCm || '—'} cm · ${p.weightKg || '—'} kg`} />
        <Row k="Phone" v={p.phone} /><Row k="Address" v={[p.address, p.district, p.state].filter(Boolean).join(', ')} />
        <Row k="Emergency contact" v={[p.emergencyName, p.emergencyPhone].filter(Boolean).join(' · ')} />
      </Group>
      <Group title="Medical history">
        <Row k="Allergies" v={p.allergies} /><Row k="Conditions" v={p.conditions} /><Row k="Surgeries" v={p.surgeries} />
        <Row k="Accidents" v={p.accidents} /><Row k="Family history" v={p.familyHistory} />
      </Group>
      <Group title={`Latest vitals (${vitals.length})`}>
        {vitals.length === 0 ? <p className="text-[13px] text-muted">No vitals recorded.</p> : vitals.slice(0, 4).map((v) => (
          <p key={v.id} className="py-1 text-[13px] text-ink">{fmtD(v.date)} · BP {v.bp || '—'} · Temp {v.temp || '—'}°F · HR {v.hr || '—'} · {v.wt || '—'} kg{v.sym ? ` · ${v.sym}` : ''}</p>
        ))}
      </Group>
      <Group title={`Medicines (${meds.length})`}>
        {meds.length === 0 ? <p className="text-[13px] text-muted">No medicines.</p> : meds.map((m) => (
          <p key={m.id} className="py-1 text-[13px] text-ink">{m.name} · {m.dosage || '—'}{m.times?.length ? ` · at ${m.times.join(', ')}` : ''}{m.active === false ? ' · stopped' : ''}</p>
        ))}
      </Group>
      <Group title={`Cases (${cases.length})`}>
        {cases.length === 0 ? <p className="text-[13px] text-muted">No cases.</p> : cases.slice(0, 6).map((c) => (
          <div key={c.id} className="border-b border-line py-2 last:border-0">
            <p className="text-[13px] font-semibold text-ink">{c.chiefComplaint} <span className="font-normal text-muted">· {c.status} · {fmtDT(c.createdAt)}</span></p>
            {c.doctorName && <p className="text-[12px] text-muted">{c.doctorName}{c.doctorNotes ? ` — ${c.doctorNotes}` : ''}</p>}
            {c.prescriptionText && <p className="whitespace-pre-line text-[12px] text-muted">{c.prescriptionText}</p>}
          </div>
        ))}
      </Group>
      <Group title={`Reports (${reports.length})`}>
        {reports.length === 0 ? <p className="text-[13px] text-muted">No reports.</p> : reports.slice(0, 8).map((r) => (
          <p key={r.id} className="py-1 text-[13px] text-ink">{r.title} · {r.type} · {fmtD(r.date)} {r.verified ? '· verified' : ''}</p>
        ))}
      </Group>
    </div>
  );
}
