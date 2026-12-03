/* Hospital and doctor directory, read from the live Firestore data.
 * A hospital is listed when a hospital account exists with that name or when a
 * doctor is registered at it (same rule the Appointments page uses). */

import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';

export interface DocRow {
  id: string;
  name?: string;
  specialization?: string;
  hospital?: string;
  hospitals?: string[];
  phone?: string;
  photo?: string;
  onDuty?: boolean;
}

export interface Directory { hospitals: string[]; doctors: DocRow[] }

const DEFAULT_HOSPITAL = 'MHD Hospital';

export async function loadDirectory(): Promise<Directory> {
  const [docSnap, hospSnap] = await Promise.all([
    getDocs(query(collection(db, 'users'), where('role', '==', 'doctor'))),
    getDocs(query(collection(db, 'users'), where('role', '==', 'hospital'))),
  ]);
  const doctors = docSnap.docs.map((d) => ({ id: d.id, ...d.data() } as DocRow));
  const names = new Set<string>();
  hospSnap.docs.forEach((d) => { const n = String(d.data().name || '').trim(); if (n) names.add(n); });
  doctors.forEach((d) => {
    const n = (d.hospital || DEFAULT_HOSPITAL).trim();
    if (n) names.add(n);
    (Array.isArray(d.hospitals) ? d.hospitals : []).forEach((h) => { if (typeof h === 'string' && h.trim()) names.add(h.trim()); });
  });
  return { hospitals: [...names].sort((a, b) => a.localeCompare(b)), doctors };
}

/** Only doctors registered at the given hospital (primary or affiliated). */
export function doctorsAt(doctors: DocRow[], hospital: string): DocRow[] {
  const target = hospital.trim().toLowerCase();
  return doctors.filter((d) => {
    const primary = (d.hospital || DEFAULT_HOSPITAL).trim().toLowerCase();
    const affiliated = (d.hospitals || []).map((h) => String(h).trim().toLowerCase());
    return primary === target || affiliated.includes(target);
  });
}
