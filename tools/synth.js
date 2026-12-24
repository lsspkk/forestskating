'use strict';
/* The band. Runs in a browser started by render-audio.js, never in the game itself. */
const RATE = 32000, mtof = m => 440 * Math.pow(2, (m - 69) / 12);
/* ---------- a tiny synth that works on any context ---------- */
function synth(A, out) {
  const nb = A.createBuffer(1, RATE, RATE), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const tone = (t, f, len, type, vol, f2) => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.03); };
  const noise = (t, len, vol, freq, type) => { const s = A.createBufferSource(), g = A.createGain(), f = A.createBiquadFilter(); s.buffer = nb; f.type = type || 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02); };
  const saw = (t, f, len, vol, cut) => { const g = A.createGain(), fl = A.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(cut, t); fl.frequency.exponentialRampToValueAtTime(Math.max(300, cut * 0.35), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.setValueAtTime(vol, t + len * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + len); fl.connect(g); g.connect(out); for (const dt of [-9, 8]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(fl); o.start(t); o.stop(t + len + 0.02); } };
  /* "ah / eh / oh": a gliding saw through two vowel formants */
  const chop = (t, m, len, vol, v) => { const o = A.createOscillator(), g = A.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m) * 0.93, t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.045); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + len); [[850, 1250], [520, 1900], [480, 880]][v % 3].forEach(fq => { const b = A.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = 5; o.connect(b); b.connect(g); }); g.connect(out); o.start(t); o.stop(t + len + 0.02); };
  return { tone, noise, saw, chop };
}

/* ---------- songs: 16 steps a bar, 4 bars a section ---------- */
const RACE = { tempo: 118, ch: [[46, 0, 4, 7, 11], [48, 0, 4, 7, 9], [45, 0, 3, 7, 10], [50, 0, 3, 7, 10]],
  hook: [[74, 0, 77, 0, 0, 74, 0, 77, 0, 79, 0, 81, 0, 0, 79, 0], [76, 0, 79, 0, 0, 76, 0, 79, 0, 81, 0, 84, 0, 81, 0, 0], [84, 0, 0, 81, 0, 0, 79, 0, 76, 0, 79, 0, 81, 0, 0, 0], [77, 0, 77, 76, 0, 74, 0, 72, 0, 74, 0, 0, 0, 0, 77, 79]],
  verse: [[0, 0, 65, 0, 0, 65, 0, 67, 0, 0, 65, 0, 0, 0, 62, 0], [0, 0, 64, 0, 0, 64, 0, 67, 0, 0, 72, 0, 0, 67, 0, 0], [0, 0, 64, 0, 0, 64, 0, 67, 0, 0, 69, 0, 0, 0, 67, 0], [65, 0, 0, 64, 0, 0, 62, 0, 0, 0, 0, 0, 62, 64, 65, 67]], form: 'vvpchcbhc'.split('') };
const ENDLESS = { tempo: 132, ch: [[48, 0, 4, 7, 11], [50, 0, 4, 7, 9], [47, 0, 3, 7, 10], [52, 0, 3, 7, 10]],
  hook: [[83, 0, 0, 83, 0, 0, 79, 0, 81, 0, 83, 0, 0, 86, 0, 0], [81, 0, 0, 81, 0, 0, 78, 0, 79, 0, 81, 0, 0, 83, 0, 0], [78, 0, 0, 78, 0, 81, 0, 0, 83, 0, 86, 0, 0, 83, 0, 81], [79, 0, 78, 0, 76, 0, 0, 79, 0, 83, 0, 88, 0, 0, 86, 0]],
  verse: [[64, 0, 0, 67, 0, 0, 71, 0, 0, 67, 0, 0, 64, 0, 67, 0], [66, 0, 0, 69, 0, 0, 74, 0, 0, 69, 0, 0, 66, 0, 69, 0], [62, 0, 0, 66, 0, 0, 71, 0, 0, 66, 0, 0, 62, 0, 66, 0], [64, 0, 67, 0, 71, 0, 76, 0, 0, 74, 0, 71, 0, 0, 0, 0]], form: 'bvpcchpcc'.split('') };
const lenOf = S => 64 * 15 / S.tempo;
function writeSection(z, S, part, endless, t0) {
  const st = 15 / S.tempo, big = part === 'c', hype = part === 'h', pre = part === 'p', brk = part === 'b';
  for (let b = 0; b < 64; b++) {
    const bar = b >> 4, i = b % 16, t = t0 + b * st + 0.002, c = S.ch[bar], root = c[0];
    if (big || part === 'v' ? i % 4 === 0 : hype ? i === 0 || i === 6 || i === 10 : pre ? (bar < 2 ? i % 4 === 0 : bar === 2 && i % 2 === 0) : i === 0) z.tone(t, 165, 0.2, 'sine', 0.8, 42);
    if ((big || part === 'v') && i % 8 === 4 || hype && i === 8) { z.noise(t, 0.12, 0.42, 1500); }
    if (pre && bar === 3) z.noise(t, 0.05, 0.08 + i * 0.018, 1800 + i * 120);
    if (!brk && i % 2 === 0) z.noise(t, i % 4 === 2 && big ? 0.08 : 0.025, i % 4 === 2 && big ? 0.14 : 0.07, 8500, 'highpass');
    if (b === 0 && (big || hype)) z.noise(t, 1.3, 0.22, 6000, 'highpass');
    const bp = big ? (endless ? [1, 0, 2, 0, 1, 0, 2, 1, 0, 1, 2, 0, 1, 0, 2, 2] : [1, 0, 0, 1, 0, 0, 2, 0, 1, 0, 1, 0, 0, 2, 0, 1]) : pre && bar === 3 || brk ? [] : [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, hype ? 2 : 0, 0, 0];
    if (bp[i]) z.tone(t, mtof(root - 12 + (bp[i] === 2 ? 12 : 0)), hype ? 0.42 : st * 1.7, hype ? 'sine' : 'triangle', 0.5);
    if (!hype && (big ? [0, 3, 6, 10, 12] : [0, 6]).includes(i) && !(pre && bar === 3 && i)) c.slice(1).forEach(k => z.saw(t, mtof(root + 12 + k), big ? st * 2.6 : st * 5, big ? 0.05 : 0.028, big ? 5200 : 1500 + (pre ? bar * 900 : 0)));
    if ((part === 'v' || pre || brk) && i % 2 === 0) z.tone(t, mtof(root + 24 + c[[1, 3, 2, 4, 3, 2, 4, 3][i / 2]]), 0.16, 'triangle', 0.1);
    const m = big ? S.hook[bar][i] : part === 'v' || pre ? S.verse[bar][i] : 0;
    if (m) { if (big) { z.saw(t, mtof(m), st * 2.4, 0.085, 6500); z.chop(t, m - 12, st * 2.6, 0.45, i + bar); } else { z.chop(t, m, st * 2.4, 0.42, i); z.tone(t, mtof(m + 12), 0.14, 'triangle', 0.08); } }
    if (hype) { if (i === 4 || i === 12 && bar % 2) { z.chop(t, root + 24, 0.16, 0.8, 1); z.noise(t, 0.08, 0.2, 2400); } if (bar === 3 && i > 7 && i % 2 === 0) z.chop(t, root + 19 + i, 0.1, 0.5, i / 2); }
  }
}

/* ---------- effects, all in one recording ---------- */
const run = (z, t, l, step, len, type, vol) => l.forEach((f, k) => z.tone(t + k * step, f, len, type, vol));
const FX = {
  jump: [0.2, (z, t) => { z.noise(t, 0.09, 0.6, 1200); z.tone(t, 240, 0.16, 'sine', 0.3, 520); }],
  land: [0.15, (z, t) => { z.noise(t, 0.1, 0.5, 500); z.tone(t, 120, 0.1, 'sine', 0.4, 60); }],
  grind: [0.4, (z, t) => { z.noise(t, 0.35, 0.35, 3600); z.tone(t, 1250, 0.3, 'square', 0.04, 1180); }],
  crash: [0.55, (z, t) => { z.noise(t, 0.4, 1, 380, 'lowpass'); z.tone(t, 300, 0.45, 'sawtooth', 0.2, 60); [0, 0.1, 0.19].forEach(k => z.tone(t + k, 700 - k * 1500, 0.05, 'square', 0.12)); }],
  acorn: [0.22, (z, t) => { z.tone(t, 988, 0.07, 'triangle', 0.22); z.tone(t + 0.06, 1319, 0.12, 'triangle', 0.22); }],
  save: [0.65, (z, t) => run(z, t, [523, 659, 784, 1047], 0.09, 0.3, 'triangle', 0.3)],
  finish: [1.7, (z, t) => { run(z, t, [587, 587, 587, 784, 988, 1175], 0.12, 0.4, 'square', 0.12); run(z, t + 0.7, [1568, 1976, 2349, 3136], 0.07, 0.5, 'sine', 0.2); }],
  leap: [1.3, (z, t) => { z.tone(t, 180, 1.1, 'sawtooth', 0.22, 1400); z.noise(t, 1.2, 0.6, 1500); run(z, t, [1568, 2093, 2637], 0.08, 0.5, 'sine', 0.18); }],
  bail: [0.22, (z, t) => z.tone(t, 300, 0.18, 'triangle', 0.35, 700)],
  back: [0.2, (z, t) => { z.noise(t, 0.1, 0.5, 500); z.tone(t, 520, 0.12, 'triangle', 0.25, 780); }],
  trick: [0.3, (z, t) => run(z, t, [880, 1175, 1480], 0.05, 0.12, 'square', 0.09)],
  pull: [0.12, (z, t) => { z.noise(t, 0.06, 0.35, 900); z.tone(t, 330, 0.08, 'triangle', 0.25, 440); }],
  bonk: [0.3, (z, t) => { z.tone(t, 520, 0.22, 'square', 0.16, 160); z.noise(t, 0.08, 0.4, 700); }],
  squeak: [0.22, (z, t) => { z.tone(t, 1700, 0.07, 'triangle', 0.22, 2500); z.tone(t + 0.09, 2100, 0.08, 'triangle', 0.2, 1500); }],
  arrive: [0.3, (z, t) => run(z, t, [659, 880], 0.08, 0.18, 'triangle', 0.28)],
  pass: [0.16, (z, t) => z.tone(t, 700, 0.12, 'triangle', 0.24, 1050)],
  count: [0.2, (z, t) => z.tone(t, 440, 0.15, 'square', 0.15)], go: [0.5, (z, t) => z.tone(t, 880, 0.45, 'square', 0.17)],
  ui: [0.1, (z, t) => z.tone(t, 520, 0.06, 'triangle', 0.25)], over: [1.1, (z, t) => run(z, t, [440, 415, 392, 294], 0.2, 0.4, 'triangle', 0.3)],
  throw: [0.2, (z, t) => { z.noise(t, 0.14, 0.4, 2200); z.tone(t, 420, 0.12, 'sine', 0.18, 760); }],
  splat: [0.28, (z, t) => { z.noise(t, 0.2, 0.9, 900, 'lowpass'); z.noise(t + 0.02, 0.1, 0.4, 3800); }],
  pack: [0.26, (z, t) => run(z, t, [740, 988, 1245], 0.05, 0.12, 'triangle', 0.24)],
  shard: [0.16, (z, t) => { z.tone(t, 2400, 0.12, 'triangle', 0.2, 1300); z.noise(t, 0.12, 0.3, 5000); }],
};

/* Pieces are laid one after another in a file; the map tells the game where each one starts. */
async function renderAll() {
  const out = {}, map = {}, layout = async (file, parts) => {
    let t = 0; const at = {}; for (const [k, len, pad] of parts) { at[k] = [+t.toFixed(4), +len.toFixed(4)]; t += len + pad; }
    const A = new OfflineAudioContext(1, Math.ceil((t + 0.1) * RATE), RATE), z = synth(A, A.destination);
    // a click at time zero: the game looks for it to cancel the delay that MP3 adds
    const b = A.createBuffer(1, 64, RATE); b.getChannelData(0).fill(0.9); const s = A.createBufferSource(); s.buffer = b; s.connect(A.destination); s.start(0);
    for (const p of parts) p[3](z, 0.1 + at[p[0]][0]); const d = (await A.startRendering()).getChannelData(0); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v));
    out[file] = Array.from(d, v => Math.round(v / Math.max(1, m) * 32000)); map[file] = { gain: +Math.max(1, m).toFixed(3), at };
  };
  const song = S => [...new Set(S.form)].map(p => [p, lenOf(S), 0.5, (z, t) => writeSection(z, S, p, S === ENDLESS, t)]);
  await layout('fx', Object.keys(FX).map(k => [k, FX[k][0], 0.08, FX[k][1]])); await layout('race', song(RACE)); await layout('endless', song(ENDLESS));
  map.race.form = RACE.form.join(''); map.endless.form = ENDLESS.form.join(''); return { out, map };
}
