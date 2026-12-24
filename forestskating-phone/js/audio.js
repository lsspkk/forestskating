'use strict';
/* Music and effects are ready-made recordings in audio/ (made by tools/render-audio.js).
   They are loaded once; during a race the phone only plays two or three of them back. */
const Sound = (() => {
  const VER = (document.currentScript.src.split('?')[1] || '');
  let ac, musicBus, sfxBus, rollGain, rollV = 0, playing = false, inf = false, level = 1, sec = 0, nextT = 0, live = []; const on = { music: true, sfx: true }, bufs = {}, asked = {};
  function load(f) {
    if (asked[f]) return; asked[f] = true; const M = AUDIO_MAP[f];
    fetch(`audio/${f}.mp3?${VER}`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(b => new Promise((ok, no) => { const D = ac || new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100); D.decodeAudioData(b, ok, no); }))
      .then(b => { const d = b.getChannelData(0); let i = 0; while (i < 20000 && Math.abs(d[i]) < 0.25 / M.gain) i++; M.zero = (i < 20000 ? i / b.sampleRate : 0) + 0.1; bufs[f] = b; feed(); }).catch(() => { asked[f] = false; });   // no sound is fine too
  }
  const piece = (f, k, bus, t, rate) => { const M = AUDIO_MAP[f], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = bufs[f]; s.playbackRate.value = rate || 1; g.gain.value = M.gain; s.connect(g); g.connect(bus); s.start(t, M.zero + M.at[k][0], M.at[k][1] + (f === 'fx' ? 0.03 : 0.4)); return { s, g }; };
  load('fx'); load('race');

  function init() {
    if (ac) { if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); musicBus = ac.createGain(); sfxBus = ac.createGain(); musicBus.connect(ac.destination); sfxBus.connect(ac.destination);
    // wheels on asphalt: a short loop of noise, already filtered
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0), n = d.length; let y = 0; for (let i = -2000; i < n; i++) { y += 0.055 * (Math.random() * 2 - 1 - y); if (i >= 0) d[i] = y * 2.6; } for (let i = 0; i < 1500; i++) { const k = i / 1500; d[n - 1500 + i] = d[n - 1500 + i] * (1 - k) + d[0] * k; }
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true; rollGain = ac.createGain(); rollGain.gain.value = 0; s.connect(rollGain); rollGain.connect(sfxBus); s.start(); apply(); setInterval(feed, 400); feed();
  }
  function apply() { if (!ac) return; musicBus.gain.value = on.music ? 0.27 : 0; sfxBus.gain.value = on.sfx ? 0.62 : 0; }
  function stopAll() { for (const s of live) { try { s.g.gain.setTargetAtTime(0, ac.currentTime, 0.04); s.s.stop(ac.currentTime + 0.25); } catch (e) { /* ended */ } } live = []; nextT = 0; }
  /* Queue one section (about 8 seconds) at a time. */
  function feed() {
    if (!ac || !playing || ac.state !== 'running' || !on.music) return; const f = inf ? 'endless' : 'race', M = AUDIO_MAP[f], now = ac.currentTime; if (!bufs[f] || nextT > now + 0.9) return;
    const k = M.form[sec % M.form.length], rate = inf ? 1 : 1 + (level - 1) * 0.015, t = Math.max(nextT, now + 0.05); live.push(piece(f, k, musicBus, t, rate)); if (live.length > 3) live.shift(); nextT = t + M.at[k][1] / rate; sec++;
  }
  return {
    init, play(n) { if (ac && on.sfx && bufs.fx && AUDIO_MAP.fx.at[n]) piece('fx', n, sfxBus, 0); },
    set(k, v) { on[k] = v; apply(); if (k === 'music' && ac) { if (!v) stopAll(); else feed(); } },
    music(p, lv) { const n = (lv || 1) > 5; level = lv || 1; if (p && level >= 4) load('endless'); const change = n !== inf; if (ac && (!p || change)) stopAll(); if (p && change) { inf = n; sec = 0; } if (!p && playing && sec) sec--; playing = p; feed(); },
    sleep(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); }, state: () => ({ inf, sec, playing, ctx: ac && ac.state, ready: Object.keys(bufs) }),
    roll(v) { if (ac && Math.abs(v - rollV) > 0.01) { rollV = v; rollGain.gain.setTargetAtTime(v, ac.currentTime, 0.05); } },
  };
})();
