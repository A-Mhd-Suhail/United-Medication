import { useEffect, useState } from 'react';
import { AlertTriangle, Ambulance, CheckCircle2, Droplet, HeartPulse, MapPin, Phone, Pill, Printer, Scissors, Stethoscope, UserRound } from 'lucide-react';
import { Wordmark } from '../components/Logo';
import { decodeMedicalId, type MedicalId } from '../lib/medicalId';

const tel = (p?: string) => { const n = String(p || '').replace(/\D/g, ''); return n ? 'tel:+91' + n.slice(-10) : ''; };
const lines = (s?: string) => (s || '').split('\n').map((x) => x.trim()).filter(Boolean);

function Block({ icon, title, children, tone }: { icon: React.ReactNode; title: string; children: React.ReactNode; tone?: 'danger' }) {
  return (
    <section className={`rounded-xl border p-4 ${tone === 'danger' ? 'border-danger-bd bg-danger-bg' : 'border-line bg-surface'}`}>
      <h2 className={`mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] ${tone === 'danger' ? 'text-danger' : 'text-muted'}`}>{icon}{title}</h2>
      {children}
    </section>
  );
}

function CallBtn({ href, label, sub, strong }: { href: string; label: string; sub?: string; strong?: boolean }) {
  if (!href) return null;
  return (
    <a href={href} className={`flex flex-1 items-center gap-3 rounded-xl px-4 py-3 ${strong ? 'bg-danger text-white' : 'border border-line bg-surface text-ink'}`}>
      <Phone className="h-5 w-5 shrink-0" />
      <span className="min-w-0"><span className="block text-[14px] font-semibold">{label}</span>{sub && <span className="block truncate text-[12px] opacity-80">{sub}</span>}</span>
    </a>
  );
}

/** Public, read-only page opened by scanning a patient's QR. No login and no database: the record is inside the link. */
export default function MedicalIdPage({ token }: { token: string }) {
  const [id, setId] = useState<MedicalId | null>(null);
  const [bad, setBad] = useState(false);

  useEffect(() => { document.title = 'Medical ID'; decodeMedicalId(token).then(setId).catch(() => setBad(true)); }, [token]);

  if (bad) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app p-6 text-center">
        <div><AlertTriangle className="mx-auto h-9 w-9 text-warn" /><h1 className="mt-3 font-display text-2xl text-heading">This QR code could not be read</h1><p className="mt-2 text-[13px] text-muted">The link is damaged or incomplete. Ask the patient to show their QR again.</p></div>
      </div>
    );
  }
  if (!id) return <div className="flex min-h-screen items-center justify-center bg-app text-[13px] text-muted">Opening medical ID…</div>;

  const allergies = lines(id.al);
  const issued = new Date(id.i);
  return (
    <div className="min-h-screen bg-app pb-10 print:bg-white">
      <header className="bg-black px-5 pb-3 pt-4 text-white">
        <div className="mx-auto max-w-[640px]"><Wordmark /></div>
        <p className="mx-auto mt-3 max-w-[640px] border-t border-white/15 pt-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-gold">Emergency medical ID</p>
      </header>

      <main className="mx-auto max-w-[640px] space-y-4 px-4 pt-5">
        <section className="flex items-center gap-4 rounded-xl border border-line bg-surface p-5">
          <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-2xl bg-danger text-white">
            <Droplet className="h-4 w-4" />
            <span className="text-[26px] font-extrabold leading-none">{id.b || '?'}</span>
            <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider opacity-80">Blood</span>
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-[28px] font-medium leading-tight text-heading">{id.n}</h1>
            <p className="mt-1 text-[13px] text-muted">{[id.a ? `${id.a} years` : '', id.g].filter(Boolean).join(' · ')}</p>
            {id.h && <p className="mt-1 font-mono text-[12px] font-bold text-heading">{id.h}</p>}
          </div>
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <CallBtn strong href="tel:108" label="Call ambulance" sub="108" />
          <CallBtn href={tel(id.ec?.[1])} label="Emergency contact" sub={[id.ec?.[0], id.ec?.[1]].filter(Boolean).join(' · ')} />
          <CallBtn href={tel(id.ct?.[1])} label="Caretaker" sub={[id.ct?.[0], id.ct?.[1]].filter(Boolean).join(' · ')} />
        </div>

        {allergies.length ? (
          <Block tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title="Allergies">
            <ul className="space-y-1 text-[15px] font-semibold text-danger-d">{allergies.map((a) => <li key={a}>{a}</li>)}</ul>
          </Block>
        ) : (
          <Block icon={<CheckCircle2 className="h-4 w-4 text-ok" />} title="Allergies"><p className="text-[14px] text-ink">None recorded</p></Block>
        )}

        <Block icon={<HeartPulse className="h-4 w-4" />} title="Medical conditions">
          {lines(id.c).length ? <ul className="space-y-1 text-[14px] text-ink">{lines(id.c).map((c) => <li key={c}>{c}</li>)}</ul> : <p className="text-[14px] text-muted">None recorded</p>}
        </Block>

        <Block icon={<Pill className="h-4 w-4" />} title="Current medicines">
          {id.m?.length ? (
            <ul className="divide-y divide-line">{id.m.map(([n, d], i) => <li key={`${n}-${i}`} className="py-2 text-[14px] text-ink"><b>{n}</b>{d && <span className="text-muted"> · {d}</span>}</li>)}</ul>
          ) : <p className="text-[14px] text-muted">None recorded</p>}
        </Block>

        {lines(id.s).length > 0 && (
          <Block icon={<Scissors className="h-4 w-4" />} title="Past surgeries">
            <ul className="space-y-1 text-[14px] text-ink">{lines(id.s).map((s) => <li key={s}>{s}</li>)}</ul>
          </Block>
        )}

        <Block icon={<UserRound className="h-4 w-4" />} title="Patient details">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
            <div><dt className="text-muted">Height</dt><dd className="text-ink">{id.ht ? `${id.ht} cm` : '—'}</dd></div>
            <div><dt className="text-muted">Weight</dt><dd className="text-ink">{id.wt ? `${id.wt} kg` : '—'}</dd></div>
            <div><dt className="text-muted">Phone</dt><dd className="text-ink">{id.ph || '—'}</dd></div>
            <div><dt className="flex items-center gap-1 text-muted"><MapPin className="h-3 w-3" />Area</dt><dd className="text-ink">{id.ad || '—'}</dd></div>
          </dl>
        </Block>

        <p className="flex items-start gap-2 px-1 text-[11.5px] leading-relaxed text-muted">
          <Stethoscope className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Read-only snapshot issued {issued.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} at {issued.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. It may be out of date, so confirm with the patient or their doctor. This is not medical advice.
        </p>
        <button onClick={() => window.print()} className="mx-auto flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-[12.5px] font-medium text-muted print:hidden"><Printer className="h-4 w-4" /> Print this card</button>
        <p className="hidden text-center text-[10px] text-ghost print:block"><Ambulance className="mr-1 inline h-3 w-3" />Emergency: 108</p>
      </main>
    </div>
  );
}
