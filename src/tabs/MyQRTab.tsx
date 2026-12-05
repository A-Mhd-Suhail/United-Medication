import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Download, ExternalLink, Share2, ShieldCheck } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { MhdUser, Medicine } from '../lib/types';
import { ageOf } from '../lib/format';
import { encodeMedicalId, medicalIdLink, type MedicalId } from '../lib/medicalId';
import { toast } from '../components/Toaster';
import { bind } from './bind';
import { PageHeader, Loading } from './common';

type Share = { conditions: boolean; surgeries: boolean; medicines: boolean; contact: boolean; caretaker: boolean };
const SHARE_LABEL: [keyof Share, string][] = [
  ['conditions', 'Medical conditions'], ['medicines', 'Current medicines'], ['surgeries', 'Past surgeries'],
  ['contact', 'Emergency contact & my phone'], ['caretaker', 'Caretaker name & phone'],
];
const clip = (s: string | undefined, n = 220) => (s || '').trim().slice(0, n);

export default function MyQRTab({ patientData: p }: { patientData: MhdUser }) {
  const [meds, setMeds] = useState<Medicine[] | null>(null);
  const [caretaker, setCaretaker] = useState<[string, string] | undefined>();
  const [share, setShare] = useState<Share>({ conditions: true, surgeries: true, medicines: true, contact: true, caretaker: true });
  const [link, setLink] = useState('');
  const [issued] = useState(() => Date.now());
  const qr = useRef<HTMLDivElement | null>(null);

  useEffect(() => bind<Medicine>('medicines', [['patientId', '==', p.id]], setMeds, () => setMeds([])), [p.id]);
  useEffect(() => {
    const a = p.caretakerAssignment;
    if (a?.status !== 'accepted') { setCaretaker(undefined); return; }
    getDoc(doc(db, 'users', a.caretakerId)).then((s) => setCaretaker(s.exists() ? [String(s.data().name || ''), String(s.data().phone || '')] : undefined)).catch(() => setCaretaker(undefined));
  }, [p.caretakerAssignment?.caretakerId, p.caretakerAssignment?.status]);

  const record = useMemo<MedicalId | null>(() => {
    if (meds === null) return null;
    const r: MedicalId = {
      v: 1, n: p.name, h: p.healthId, a: ageOf(p.dob) || undefined, g: p.gender, b: p.bloodGroup,
      al: clip(p.allergies), ht: p.heightCm, wt: p.weightKg, ad: [p.district, p.state].filter(Boolean).join(', '), i: issued,
    };
    if (share.conditions) r.c = clip(p.conditions);
    if (share.surgeries) r.s = clip(p.surgeries);
    if (share.medicines) r.m = meds.filter((m) => m.active !== false).slice(0, 8).map((m) => [clip(m.name, 40), clip(m.dosage, 40)]);
    if (share.contact) { r.ec = [clip(p.emergencyName, 40), clip(p.emergencyPhone, 20)]; r.ph = clip(p.phone, 20); }
    if (share.caretaker && caretaker) r.ct = caretaker;
    return r;
  }, [p, meds, caretaker, share, issued]);

  useEffect(() => {
    if (!record) return;
    let live = true;
    encodeMedicalId(record).then((t) => { if (live) setLink(medicalIdLink(t)); });
    return () => { live = false; };
  }, [record]);

  if (meds === null) return <div className="max-w-[1120px]"><Loading /></div>;

  const copy = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { toast('Could not copy', 'err'); } };
  const shareLink = async () => {
    try { if (navigator.share) await navigator.share({ title: `${p.name} — Medical ID`, url: link }); else await copy(); } catch { /* cancelled */ }
  };
  const download = () => {
    const svg = qr.current?.querySelector('svg');
    if (!svg) return;
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = 720; cv.height = 860;
      const c = cv.getContext('2d'); if (!c) return;
      c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#111'; c.font = '600 30px sans-serif'; c.textAlign = 'center';
      c.fillText('EMERGENCY MEDICAL ID', 360, 70);
      c.drawImage(img, 100, 110, 520, 520);
      c.font = '700 38px sans-serif'; c.fillText(p.name, 360, 710);
      c.font = '26px monospace'; c.fillStyle = '#555'; c.fillText(p.healthId || '', 360, 760);
      c.font = '22px sans-serif'; c.fillText('Scan with any phone camera', 360, 815);
      const a = document.createElement('a'); a.download = `medical-id-${p.healthId || 'card'}.png`; a.href = cv.toDataURL('image/png'); a.click();
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  };

  return (
    <div className="max-w-[1120px] space-y-6 pb-12">
      <PageHeader title="My QR Medical ID" sub="Anyone who scans this with a phone camera sees your emergency card: blood group, allergies, medicines and who to call. No app or login needed." />
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="card flex flex-col items-center p-6">
          <div className="w-full rounded-2xl bg-black p-5 text-center text-white">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">Emergency medical ID</p>
            <div ref={qr} className="mx-auto mt-3 inline-block rounded-xl bg-white p-3">
              {link ? <QRCodeSVG value={link} size={210} level="L" marginSize={0} /> : <div className="flex h-[210px] w-[210px] items-center justify-center text-[12px] text-muted">Preparing…</div>}
            </div>
            <p className="mt-3 font-display text-[22px] leading-tight">{p.name}</p>
            <p className="font-mono text-[12px] text-white/60">{p.healthId}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-danger px-3 py-1 text-[12px] font-bold">Blood {p.bloodGroup || '?'}</p>
          </div>
          <div className="mt-4 grid w-full grid-cols-3 gap-2">
            <button onClick={download} disabled={!link} className="btn btn-gold !min-h-[40px] gap-1.5 !px-2 text-[12px]"><Download className="h-4 w-4" /> Save</button>
            <button onClick={shareLink} disabled={!link} className="btn !min-h-[40px] gap-1.5 !px-2 text-[12px]"><Share2 className="h-4 w-4" /> Share</button>
            <button onClick={copy} disabled={!link} className="btn !min-h-[40px] gap-1.5 !px-2 text-[12px]"><Copy className="h-4 w-4" /> Copy</button>
          </div>
          {link && <a href={link} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-primary-ink hover:underline"><ExternalLink className="h-3.5 w-3.5" /> Preview what people see</a>}
        </div>

        <div className="space-y-4">
          <section className="card p-5">
            <h3 className="eyebrow !text-muted mb-3">Always included</h3>
            <p className="text-[13px] leading-relaxed text-ink">Name, Health ID, age, gender, blood group, allergies, height and weight, and your area.</p>
          </section>
          <section className="card p-5">
            <h3 className="eyebrow !text-muted mb-3">You choose what else to show</h3>
            <div className="space-y-2.5">
              {SHARE_LABEL.map(([k, label]) => (
                <label key={k} className="flex cursor-pointer items-center justify-between gap-3 text-[13.5px] text-ink">
                  {label}
                  <input type="checkbox" checked={share[k]} onChange={(e) => setShare({ ...share, [k]: e.target.checked })} className="h-4 w-4 accent-[var(--color-gold,#b89b5e)]" />
                </label>
              ))}
            </div>
          </section>
          <section className="flex gap-3 rounded-xl border border-line bg-app p-4 text-[12.5px] leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold" strokeWidth={1.5} />
            <p>The details are stored inside the QR itself, not on a public server, so only people who hold the code can read them. It is a snapshot from {new Date(issued).toLocaleDateString('en-IN')}: reopen this page after you change your medicines, allergies or contacts to get a fresh code. Don&apos;t post it publicly.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
