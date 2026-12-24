'use strict';
/* Everything is synthesised with WebAudio: no sound files. */
const Sound = (() => {
  let ac, master, musicBus, sfxBus, noiseBuf, roll, rollGain, next = 0, beat = 0, tempo = 122, inf = false, duck, on = { music: true, sfx: true }, playing = false;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    musicBus = ac.createGain(); duck = ac.createGain(); duck.connect(musicBus); sfxBus = ac.createGain(); musicBus.connect(master); sfxBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    roll = ac.createBufferSource(); roll.buffer = noiseBuf; roll.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    rollGain = ac.createGain(); rollGain.gain.value = 0; roll.connect(f); f.connect(rollGain); rollGain.connect(sfxBus); roll.start();
    next = ac.currentTime + 0.1; setInterval(schedule, 40); apply();
  }
  function apply() { if (!ac) return; musicBus.gain.value = on.music ? 0.3 : 0; sfxBus.gain.value = on.sfx ? 0.7 : 0; }
  function tone(t, f, len, type, vol, bus, f2) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.03);
  }
  function noise(t, len, vol, freq, bus, type) {
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; f.type = type || 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  }
  /* Two original K-pop flavoured tracks, 16 steps a bar, 4 bars a section.
     Race: bubbly IV-V-iii-vi with claps, slap-ish bass, plucks and a vocal-chop hook.
     Infinity: faster, darker, supersaw chorus that climbs a key every time round. */
  const POP = { ch: [[46, 0, 4, 7, 11], [48, 0, 4, 7, 9], [45, 0, 3, 7, 10], [50, 0, 3, 7, 10]],
    hook: [[74, 0, 77, 0, 0, 74, 0, 77, 0, 79, 0, 81, 0, 0, 79, 0], [76, 0, 79, 0, 0, 76, 0, 79, 0, 81, 0, 84, 0, 81, 0, 0], [84, 0, 0, 81, 0, 0, 79, 0, 76, 0, 79, 0, 81, 0, 0, 0], [77, 0, 77, 76, 0, 74, 0, 72, 0, 74, 0, 0, 0, 0, 77, 79]],
    verse: [[0, 0, 65, 0, 0, 65, 0, 67, 0, 0, 65, 0, 0, 0, 62, 0], [0, 0, 64, 0, 0, 64, 0, 67, 0, 0, 72, 0, 0, 67, 0, 0], [0, 0, 64, 0, 0, 64, 0, 67, 0, 0, 69, 0, 0, 0, 67, 0], [65, 0, 0, 64, 0, 0, 62, 0, 0, 0, 0, 0, 62, 64, 65, 67]], form: 'vvpchcbhc'.split('') };
  const INF = { ch: [[48, 0, 4, 7, 11], [50, 0, 4, 7, 9], [47, 0, 3, 7, 10], [52, 0, 3, 7, 10]],
    hook: [[83, 0, 0, 83, 0, 0, 79, 0, 81, 0, 83, 0, 0, 86, 0, 0], [81, 0, 0, 81, 0, 0, 78, 0, 79, 0, 81, 0, 0, 83, 0, 0], [78, 0, 0, 78, 0, 81, 0, 0, 83, 0, 86, 0, 0, 83, 0, 81], [79, 0, 78, 0, 76, 0, 0, 79, 0, 83, 0, 88, 0, 0, 86, 0]],
    verse: [[64, 0, 0, 67, 0, 0, 71, 0, 0, 67, 0, 0, 64, 0, 67, 0], [66, 0, 0, 69, 0, 0, 74, 0, 0, 69, 0, 0, 66, 0, 69, 0], [62, 0, 0, 66, 0, 0, 71, 0, 0, 66, 0, 0, 62, 0, 66, 0], [64, 0, 67, 0, 71, 0, 76, 0, 0, 74, 0, 71, 0, 0, 0, 0]], form: 'bvpcchpcc'.split('') };
  function saw(t, f, len, vol, cut0) { const g = ac.createGain(), fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(cut0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(300, cut0 * 0.35), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.setValueAtTime(vol, t + len * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + len); fl.connect(g); g.connect(duck); for (const d of [-9, 8]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(fl); o.start(t); o.stop(t + len + 0.02); } }
  /* "ah / eh / oh" syllables: a gliding saw through two vowel formants */
  function chop(t, m, len, vol, v) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m) * 0.93, t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.045); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + len); [[850, 1250], [520, 1900], [480, 880]][v % 3].forEach(fq => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = 5; o.connect(b); b.connect(g); }); g.connect(musicBus); o.start(t); o.stop(t + len + 0.02); }
  const kick = t => { tone(t, 165, 0.2, 'sine', 0.85, musicBus, 42); duck.gain.setValueAtTime(0.25, t); duck.gain.linearRampToValueAtTime(1, t + 0.2); };
  const clap = t => { [0, 0.012, 0.024].forEach(d => noise(t + d, 0.09, 0.32, 1500, musicBus)); };
  function schedule() {
    if (!ac) return; if (!playing) { next = ac.currentTime + 0.05; return; }
    if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
    const st = 15 / tempo;
    while (next < ac.currentTime + 0.18) {
      const S = inf ? INF : POP, sec = Math.floor(beat / 64), part = S.form[sec % S.form.length], bar = Math.floor(beat / 16) % 4, i = beat % 16, t = next, cyc = Math.floor(sec / S.form.length), key = inf ? (cyc % 4) * 2 : (cyc % 2) * 1;
      const c = S.ch[bar], root = c[0] + key, big = part === 'c', hype = part === 'h', pre = part === 'p', brk = part === 'b';
      // drums
      if (big || part === 'v' && !inf ? i % 4 === 0 : hype ? i === 0 || i === 6 || i === 10 : pre ? (bar < 2 ? i % 4 === 0 : bar === 2 ? i % 2 === 0 : false) : inf && part === 'v' ? i % 4 === 0 : i === 0) kick(t);
      if ((big || part === 'v') && i % 8 === 4) clap(t); if (hype && i === 8) clap(t); if (pre && bar === 3) noise(t, 0.05, 0.08 + i * 0.018, 1800 + i * 120, musicBus);
      if (big || hype) noise(t, i % 4 === 2 ? 0.09 : 0.025, i % 4 === 2 ? 0.16 : 0.07, 8500, musicBus, 'highpass'); else if (!brk && i % 2 === 0) noise(t, 0.025, 0.08, 9000, musicBus, 'highpass'); if (hype && i > 11) noise(t + st / 2, 0.02, 0.07, 9000, musicBus, 'highpass');
      if (beat % 64 === 0 && (big || hype)) noise(t, 1.4, 0.3, 6000, musicBus, 'highpass');
      // bass
      const bp = big ? (inf ? [1, 0, 2, 0, 1, 0, 2, 1, 0, 1, 2, 0, 1, 0, 2, 2] : [1, 0, 0, 1, 0, 0, 2, 0, 1, 0, 1, 0, 0, 2, 0, 1]) : hype ? [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 2, 0, 0] : pre && bar === 3 || brk ? [] : [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0];
      if (bp[i]) { const m = root - 12 + (bp[i] === 2 ? 12 : 0); tone(t, mtof(m), hype ? 0.45 : st * 1.7, hype ? 'sine' : 'triangle', 0.5, duck, hype ? mtof(m) * 0.94 : undefined); tone(t, mtof(m + 12), st * 1.1, 'square', 0.05, duck); }
      // chords
      const stab = big ? [0, 3, 6, 10, 12] : [0, 6]; if (!hype && stab.includes(i) && !(pre && bar === 3 && i)) c.slice(1).forEach(k => saw(t, mtof(root + 12 + k), big ? st * 2.6 : st * 5, big ? 0.05 : 0.026, big ? 5200 : pre ? 1200 + bar * 900 : 1500));
      // plucks
      if (part === 'v' || pre || brk || inf && big) { const arp = [1, 3, 2, 4, 3, 2, 4, 3]; if (inf || i % 2 === 0) tone(t, mtof(root + 24 + c[arp[(inf ? i : i / 2) % 8]]), 0.16, 'triangle', big ? 0.06 : 0.1, duck); }
      // melody
      const m = big ? S.hook[bar][i] : part === 'v' || pre ? S.verse[bar][i] : 0;
      if (m) { if (big) { saw(t, mtof(m + key), st * 2.4, 0.085, 6500); chop(t, m + key - 12, st * 2.6, 0.5, i + bar); tone(t, mtof(m + key), st * 2, 'square', 0.035, musicBus); } else { chop(t, m + key, st * 2.4, 0.42, i); tone(t, mtof(m + key + 12), 0.14, 'triangle', 0.08, musicBus); } }
      if (hype) { if (i === 4 || i === 12 && bar % 2) { chop(t, root + 24, 0.16, 0.8, 1); chop(t, root + 31, 0.16, 0.5, 1); noise(t, 0.08, 0.2, 2400, musicBus); } if (bar === 3 && i > 7 && i % 2 === 0) chop(t, root + 19 + i, 0.1, 0.5, i / 2); }
      if (pre && bar === 2 && i === 0) { const r = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); r.buffer = noiseBuf; r.loop = true; fl.type = 'bandpass'; fl.frequency.setValueAtTime(500, t); fl.frequency.exponentialRampToValueAtTime(7000, t + st * 31); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.22, t + st * 31); r.connect(fl); fl.connect(g); g.connect(musicBus); r.start(t); r.stop(t + st * 31); }
      next += st; beat++;
    }
  }
  const fx = {
    jump: t => { noise(t, 0.09, 0.6, 1200, sfxBus); tone(t, 240, 0.16, 'sine', 0.3, sfxBus, 520); },
    land: t => { noise(t, 0.1, 0.5, 500, sfxBus); tone(t, 120, 0.1, 'sine', 0.4, sfxBus, 60); },
    grind: t => { noise(t, 0.35, 0.35, 3600, sfxBus); tone(t, 1250, 0.3, 'square', 0.04, sfxBus, 1180); },
    balance: t => { tone(t, 660, 0.08, 'triangle', 0.35, sfxBus, 990); noise(t, 0.12, 0.2, 4200, sfxBus); },
    crash: t => { noise(t, 0.4, 1, 380, sfxBus, 'lowpass'); tone(t, 300, 0.45, 'sawtooth', 0.2, sfxBus, 60); [0, 0.1, 0.19].forEach(k => tone(t + k, 700 - k * 1500, 0.05, 'square', 0.12, sfxBus)); },
    acorn: t => { tone(t, 988, 0.07, 'triangle', 0.22, sfxBus); tone(t + 0.06, 1319, 0.12, 'triangle', 0.22, sfxBus); },
    save: t => [523, 659, 784, 1047].forEach((f, k) => tone(t + k * 0.09, f, 0.3, 'triangle', 0.3, sfxBus)),
    finish: t => [587, 587, 587, 784, 988, 1175].forEach((f, k) => tone(t + k * 0.12, f, 0.4, 'square', 0.12, sfxBus)),
    diamond: t => [1568, 1976, 2349, 3136].forEach((f, k) => tone(t + 0.7 + k * 0.07, f, 0.5, 'sine', 0.2, sfxBus)),
    leap: t => { tone(t, 180, 1.1, 'sawtooth', 0.22, sfxBus, 1400); noise(t, 1.2, 0.6, 1500, sfxBus); [1568, 2093, 2637].forEach((f, k) => tone(t + k * 0.08, f, 0.5, 'sine', 0.18, sfxBus)); },
    bail: t => { tone(t, 300, 0.18, 'triangle', 0.35, sfxBus, 700); }, back: t => { fx.land(t); tone(t, 520, 0.12, 'triangle', 0.25, sfxBus, 780); },
    trick: t => { tone(t, 880, 0.06, 'square', 0.1, sfxBus); tone(t + 0.05, 1320, 0.1, 'square', 0.1, sfxBus); },
    count: t => tone(t, 440, 0.15, 'square', 0.15, sfxBus), go: t => tone(t, 880, 0.45, 'square', 0.17, sfxBus),
    ui: t => tone(t, 520, 0.06, 'triangle', 0.25, sfxBus), over: t => [440, 415, 392, 294].forEach((f, k) => tone(t + k * 0.2, f, 0.4, 'triangle', 0.3, sfxBus)),
    shard: t => { tone(t, 2400, 0.12, 'triangle', 0.2, sfxBus, 1300); noise(t, 0.12, 0.3, 5000, sfxBus); }, pass: t => tone(t, 700, 0.1, 'triangle', 0.18, sfxBus, 1050),
  };
  return { init, play(n) { if (ac && on.sfx && fx[n]) fx[n](ac.currentTime); }, set(k, v) { on[k] = v; apply(); }, music(p, lv) { const n = (lv || 1) > 5; playing = p; if (p && n !== inf) { inf = n; beat = 0; } tempo = inf ? 132 : 116 + (lv || 1) * 2; }, sleep(v) { if (ac) v ? ac.suspend() : ac.resume(); }, state: () => ({ inf, beat, playing, tempo }), roll(v) { if (ac) rollGain.gain.setTargetAtTime(v, ac.currentTime, 0.05); } };
})();
