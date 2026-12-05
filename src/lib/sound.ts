/* One alarm sound for every alert (medicine reminders, missed doses, new notifications). */

let last = 0;

/** Rings a clear alarm (about 3 seconds) and vibrates on phones. Calls within 4 seconds of each other are merged. */
export function alarm() {
  const now = Date.now();
  if (now - last < 4000) return;
  last = now;
  try { navigator.vibrate?.([300, 150, 300, 150, 300]); } catch { /* not supported */ }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    // classic alarm: two alternating tones, six short rings
    for (let i = 0; i < 6; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = ctx.currentTime + i * 0.5;
      o.type = 'square';
      o.frequency.value = i % 2 ? 740 : 988;
      o.connect(g); g.connect(master);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(1, t0 + 0.02);
      g.gain.setValueAtTime(1, t0 + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
      o.start(t0); o.stop(t0 + 0.4);
    }
    setTimeout(() => { ctx.close().catch(() => { /* already closed */ }); }, 3500);
  } catch { /* audio blocked until the user interacts with the page */ }
}
