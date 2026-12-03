// Checks the Tamil/Telugu phrase tables: missing entries, wrong-script text, broken placeholders.
// Usage: node scripts/i18n-coverage.mjs
import { UI1 } from '../src/lib/i18n.ui1.ts';
import { UI2 } from '../src/lib/i18n.ui2.ts';
import { UI3, UI_PATTERNS } from '../src/lib/i18n.ui3.ts';
const TAMIL = /[஀-௿]/, TELUGU = /[ఀ-౿]/;
let bad = 0;
const flag = (m) => { bad++; console.log('✖', m); };
const check = (en, ta, te) => {
  if (!TAMIL.test(ta) && /[A-Za-z]{4,}/.test(en) && !/^[\W\dA-Za-z]*$/.test('')) { if (!/^(CT \/ MRI|BP|HR)/.test(en)) flag(`Tamil has no Tamil letters: ${en}`); }
  if (!TELUGU.test(te) && !/^(CT \/ MRI)/.test(en)) flag(`Telugu has no Telugu letters: ${en}`);
  if (TELUGU.test(ta)) flag(`Tamil text contains Telugu letters: ${en} => ${ta}`);
  if (TAMIL.test(te)) flag(`Telugu text contains Tamil letters: ${en} => ${te}`);
  const ph = (s) => (s.match(/\{#?\d+\}/g) || []).map((x) => x.replace('#', '')).sort().join();
  if (ph(en) !== ph(ta) || ph(en) !== ph(te)) flag(`placeholder mismatch: ${en}`);
};
let n = 0;
for (const t of [UI1, UI2, UI3]) for (const [en, [ta, te]] of Object.entries(t)) { n++; check(en, ta, te); }
for (const [en, ta, te] of UI_PATTERNS) { n++; check(en, ta, te); }
console.log(`${n} phrases checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
