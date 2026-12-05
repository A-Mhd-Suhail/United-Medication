/* One alarm sound for every alert (medicine reminders, missed doses, new notifications). */

let last = 0;

/** Rings the alarm once (about 1 second) and vibrates once on phones. Calls within 10 seconds of each other are merged,
 * so a reminder and its notification never ring twice. */
export function alarm() {
  const now = Date.now();
  if (now - last < 10_000) return;
  last = now;
  try { navigator.vibrate?.(400); } catch { /* not supported */ }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t0 = ctx.currentTime;
    o.type = 'square';
    o.frequency.value = 880;
    o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.03);
    g.gain.setValueAtTime(0.3, t0 + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1);
    o.start(t0); o.stop(t0 + 1.05);
    setTimeout(() => { ctx.close().catch(() => { /* already closed */ }); }, 1500);
  } catch { /* audio blocked until the user interacts with the page */ }
}
