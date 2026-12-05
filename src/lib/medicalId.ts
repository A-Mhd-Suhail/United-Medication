/* Medical ID snapshot stored inside the QR code itself.
 * The QR holds a link like  https://<site>/#/id/<token>  where the token is the compressed record.
 * Everything after "#" stays in the browser (it is never sent to a server), the page needs no login and
 * no database read, and nothing is public in Firestore. The trade-off: it is a snapshot from the day the
 * code was made, so the patient re-generates it after big changes. */

export interface MedicalId {
  v: 1;
  n: string;            // name
  h?: string;           // health id
  a?: number;           // age
  g?: string;           // gender
  b?: string;           // blood group
  al?: string;          // allergies
  c?: string;           // conditions
  s?: string;           // surgeries
  m?: [string, string][]; // current medicines [name, dosage]
  ec?: [string, string];  // emergency contact [name, phone]
  ph?: string;          // patient phone
  ct?: [string, string];  // caretaker [name, phone]
  ht?: string; wt?: string; // height cm, weight kg
  ad?: string;          // area
  i: number;            // issued at (ms)
}

const b64 = (bytes: Uint8Array) => {
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (t: string) => {
  const s = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodeMedicalId(id: MedicalId): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(id));
  try {
    if (typeof CompressionStream !== 'undefined') return 'z' + b64(await pipe(raw, new CompressionStream('deflate-raw')));
  } catch { /* fall through to plain */ }
  return 'j' + b64(raw);
}

export async function decodeMedicalId(token: string): Promise<MedicalId> {
  const kind = token[0];
  const bytes = unb64(token.slice(1));
  const raw = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
  const id = JSON.parse(new TextDecoder().decode(raw)) as MedicalId;
  if (!id || id.v !== 1 || !id.n) throw new Error('Not a valid medical ID');
  return id;
}

export const medicalIdLink = (token: string) => `${window.location.origin}/#/id/${token}`;
export const medicalIdTokenFromHash = (hash: string) => (hash.startsWith('#/id/') ? hash.slice(5) : '');
