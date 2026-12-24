'use strict';
/* Everything that moves is painted here from images prepared once: scenery strips, rider sheets,
   obstacle sprites and text labels. A frame is a few dozen drawImage calls, which phones like. */
const SS = PHONE ? 0.75 : 1.5;                // sprite pixels per game unit
let RS = 1;                                 // screen pixels per game unit, set by resize()
const snap = v => Math.round(v * RS) / RS, WHITE = { snow: hex('#f4faff') };
function spr(x0, y0, w, h, fn, s = SS) { const c = document.createElement('canvas'); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const g = c.getContext('2d'); g.scale(s, s); g.translate(-x0, -y0); fn(g); c.ox = x0; c.oy = y0; c.lw = c.width / s; c.lh = c.height / s; c.s = s; return c; }
const put = (c, im, x, y, sx = 1, sy = 1) => c.drawImage(im, x + im.ox * sx, y + im.oy * sy, im.lw * sx, im.lh * sy);
/* Repeat an image over [x, x + w], last piece cropped, only what is on screen. */
function tile(c, im, x, w, y) { x = snap(x); for (let a = 0; a < w; a += im.lw) { const px = x + a; if (px > VW + 40) break; if (px + im.lw < -40) continue; const k = Math.min(im.lw, w - a); c.drawImage(im, 0, 0, Math.max(1, k * im.s), im.height, px, y + im.oy, k + 0.4, im.lh); } }

/* ---------- scenery: one image per depth, repeating ---------- */
const mod = (a, n) => ((a % n) + n) % n;
const Bg = (() => {
  const wave = (P, k, ph) => x => Math.sin(x * TAU * k / P + ph);
  function hill(g, P, y, amp, ph, col, bottom) { const a = wave(P, 3, ph), b = wave(P, 8, 0); g.beginPath(); g.moveTo(-4, bottom); for (let x = -4; x <= P + 24; x += 12) g.lineTo(x, y + a(x) * amp + b(x) * amp * 0.35); g.lineTo(P + 24, bottom); g.closePath(); g.fillStyle = col; g.fill(); }
  const around = (P, st, fn) => { const n = P / st; for (let i = -3; i < n + 3; i++) fn(mod(i, n), i * st); };
  /* Phones: everything far away is one picture, night colours are painted in beforehand, and nothing is drawn twice. */
  const FAR = 2300, far = { par: 0.05, P: FAR, mk: th => spr(0, 60, FAR + 2, 452, g => {
    const q = g.createLinearGradient(0, 0, 0, 470); q.addColorStop(0, rgb(th.s1)); q.addColorStop(1, rgb(th.s2)); g.fillStyle = q; g.fillRect(0, 0, FAR + 4, 520);
    if (th.stars) for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(255,255,255,${th.stars * (0.3 + 0.6 * hash(i + 50))})`; const s = 1.4 + hash(i + 9) * 1.8; g.fillRect(hash(i) * FAR, 66 + hash(i + 200) * 270, s, s); }
    if (th.sun) { const r = g.createRadialGradient(980, 210, 10, 980, 210, 190); r.addColorStop(0, 'rgba(255,250,225,.95)'); r.addColorStop(0.2, 'rgba(255,240,200,.45)'); r.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = r; g.fillRect(780, 0, 400, 420); }
    else if (th.stars > 0.5) { ell(g, 1000, 190, 34, 34, 'rgba(240,245,255,.95)'); ell(g, 988, 182, 7, 6, 'rgba(190,200,225,.6)'); ell(g, 1010, 200, 9, 7, 'rgba(190,200,225,.5)'); }
    if (th.aurora) { g.globalAlpha = th.aurora * 0.9; g.drawImage(aurora, 0, 0, FAR, 340); g.globalAlpha = 1; }
    ridge(g, FAR, 430, 185, 2, rgb(th.mt), rgb(mix(th.snow, th.mt, 0.12)));
    trees(g, FAR, 57.5, 462, 0.42, 0.7, Sprites.far, 1); hill(g, FAR, 464, 11, 1, rgb(mix(th.snow, th.f2, 0.14)), 514);
  }) };
  const FULL = [
    { par: 0, mk: th => spr(0, 0, VW, 500, g => {
      const q = g.createLinearGradient(0, 0, 0, 470); q.addColorStop(0, rgb(th.s1)); q.addColorStop(1, rgb(th.s2)); g.fillStyle = q; g.fillRect(0, 0, VW, 500);
      if (th.stars) for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(255,255,255,${th.stars * (0.3 + 0.6 * hash(i + 50))})`; const s = 1 + hash(i + 9) * 1.8; g.fillRect(hash(i) * VW, 60 + hash(i + 200) * 270, s, s); }
      if (th.sun) { const r = g.createRadialGradient(980, 210, 10, 980, 210, 190); r.addColorStop(0, 'rgba(255,250,225,.95)'); r.addColorStop(0.2, 'rgba(255,240,200,.45)'); r.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = r; g.fillRect(780, 0, 400, 420); }
      else if (th.stars > 0.5) { ell(g, 1000, 190, 34, 34, 'rgba(240,245,255,.95)'); ell(g, 988, 182, 7, 6, 'rgba(190,200,225,.6)'); ell(g, 1010, 200, 9, 7, 'rgba(190,200,225,.5)'); }
      ridge(g, VW + 400, 400, 230, 1, rgb(mix(th.mt, th.s2, 0.35)), rgb(mix(th.snow, th.s2, 0.25)));
    }) },
    { par: 0.05, P: 1840, mk: th => spr(0, 250, 1842, 230, g => ridge(g, 1840, 430, 160, 2, rgb(th.mt), rgb(mix(th.snow, th.mt, 0.12)))) },
    { par: 0.1, P: 1836, mk: th => spr(0, 330, 1838, 160, g => { g.fillStyle = rgb(th.f1); g.beginPath(); around(1836, 17, (i, x) => { const y = 432 + Math.sin(i * TAU / 54) * 10, h = 34 + hash(i) * 44; g.moveTo(x - 11, y + 20); g.lineTo(x, y - h); g.lineTo(x + 11, y + 20); }); g.fill(); hill(g, 1836, 440, 9, 4, rgb(mix(th.snow, th.f1, 0.3)), 492); }) },
    { par: 0.19, P: 1856, mk: th => spr(0, 255, 1858, 255, g => { trees(g, 1856, 58, 462, 0.42, 0.7, Sprites.far, 1); hill(g, 1856, 464, 11, 1, rgb(mix(th.snow, th.f2, 0.14)), 512); }) },
    { par: 0.39, P: 1920, mk: th => spr(0, 172, 1922, 350, g => { trees(g, 1920, 120, 490, 0.7, 1.05, [...Sprites.pine, Sprites.birch[0]], 7); hill(g, 1920, 489, 8, 2, rgb(mix(th.snow, th.f2, 0.05)), 524); }) },
    { par: 0.7, P: 2100, mk: th => spr(0, 498, 2102, 28, g => hill(g, 2100, 509, 4, 3, rgb(th.snow), 528)), deco: true },
    { par: 1, P: 2100, mk: th => spr(0, ROAD_T - 10, 2102, ROAD_B - ROAD_T + 12, g => {
      const h = ROAD_B - ROAD_T; for (let i = 0; i < 5; i++) g.drawImage(Sprites.road, i * 525, ROAD_T, 526, h + 2);
      for (let i = -1; i < 15; i++) poly(g, [[i * 150 + 6, 592], [i * 150 + 76, 592], [i * 150 + 70, 597], [i * 150, 597]], 'rgba(247,214,110,.7)');
      const a = wave(2100, 17, 0), b = wave(2100, 6, 1); g.beginPath(); g.moveTo(-4, ROAD_T - 12); for (let x = -4; x <= 2106; x += 14) g.lineTo(x, ROAD_T + 3 + a(x) * 2.5 + b(x) * 3); g.lineTo(2106, ROAD_T - 12); g.closePath(); g.fillStyle = rgb(th.snow); g.fill();
    }) },
    { par: 1.12, P: 2080, front: true, mk: th => spr(0, ROAD_B - 14, 2082, VH + (PHONE ? 74 : 8) - ROAD_B + 14, g => {
      const e = VH + 80, a = wave(2080, 7, 0), b = wave(2080, 18, 0), q = g.createLinearGradient(0, ROAD_B, 0, VH); q.addColorStop(0, rgb(th.snow)); q.addColorStop(1, rgb(mix(th.snow, th.f1, 0.4))); g.beginPath(); g.moveTo(-4, e); for (let x = -4; x <= 2090; x += 14) g.lineTo(x, ROAD_B - 5 + a(x) * 4 + b(x) * 3); g.lineTo(2090, e); g.closePath(); g.fillStyle = q; g.fill();
      around(2080, 260, (i, x0) => { const x = x0 + hash(i + 8) * 180, k = Math.floor(hash(i + 44) * 4), y = 672 + hash(i) * 30; if (k === 0) { ell(g, x, y, 30, 15, '#8a929f'); ell(g, x - 3, y - 7, 28, 10, '#fff'); } else if (k === 1) for (let j = -3; j <= 3; j++) line(g, [[x, y + 8], [x + j * 8, y - 26 + Math.abs(j) * 4]], '#b59a62', 2.4); else if (k === 2) { line(g, [[x - 30, y], [x + 34, y - 8]], '#6b4d38', 9); line(g, [[x - 30, y - 5], [x + 34, y - 13]], '#fff', 4); } });
    }) },
  ];
  const LAYERS = PHONE ? [far, ...FULL.slice(4)] : FULL;
  function ridge(g, P, y, amp, sd, col, cap) { around(P - P % 230, 230, (i, x) => { const h = amp * (0.55 + 0.45 * hash(i * 3 + sd * 999)), w = 210 + 90 * hash(i + 77), px = x + (hash(i + 5) - 0.5) * 60, k = 0.36; poly(g, [[px, y - h], [x + w, y + 60], [x - w, y + 60]], col); poly(g, [[px, y - h], [lerp(px, x + w, k), lerp(y - h, y + 60, k)], [px + 22, y - h * 0.72], [px + 2, y - h * 0.6], [px - 20, y - h * 0.74], [lerp(px, x - w, k * 0.85), lerp(y - h, y + 60, k * 0.85)]], cap); }); }
  function trees(g, P, st, y, s0, s1, set, sd) { around(P, st, (i, x0) => { const h = hash(i * 1.7 + sd * 55); if (h < 0.16) return; const x = x0 + hash(i + 31) * st * 0.8, s = lerp(s0, s1, hash(i + 3)), im = set[Math.floor(h * 97) % set.length]; g.drawImage(im, x - im.lw * s / 2, y + Math.sin(x * TAU * 2 / P) * 8 - im.lh * s, im.lw * s, im.lh * s); }); }

  let cur = null, nxt = null, fade = 0, deco, aurora;
  const make = k => ({ k, th: THEMES[k], im: [] }), keyOf = n => (n - 1) % THEMES.length;
  const sheer = t => { const m = 1 - Math.min(...t) / 255; return m < 0.03 ? '' : `rgba(${t.map(v => clamp((v - 255 * (1 - m)) / m, 0, 255) | 0).join()},${m})`; };
  const shade = (im, th) => { const col = PHONE && sheer(th.tint); if (col) { const g = im.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, im.width, im.height); } return im; };
  const build = s => { if (s.im.length < LAYERS.length) s.im.push(shade(LAYERS[s.im.length].mk(s.th), s.th)); return s.im.length === LAYERS.length; };
  const drop = s => { if (s) for (const i of s.im) i.width = i.height = 0; };      // iOS gives canvas memory back only when asked
  function init() {
    deco = [spr(-45, -100, 90, 106, g => drawSnowman(g, 0, 0)), spr(-90, -132, 180, 138, g => drawHut(g, 0, 0, WHITE)), null, spr(-50, -30, 100, 60, g => { ell(g, 0, 0, 46, 26, '#8d97a3'); ell(g, -6, -11, 42, 17, '#f4faff'); }), null];
    aurora = spr(0, 0, 900, 300, g => { for (let b = 0; b < 3; b++) for (let x = 0; x < 900; x += 6) { const y = 150 + b * 45 + Math.sin(x * 0.007 + b * 2) * 40 + Math.sin(x * 0.019) * 14, h = 95 + 40 * Math.sin(x * 0.03 + b), a = (0.13 + 0.07 * Math.sin(x * 0.045 + b * 3)) * Math.min(1, x / 120, (900 - x) / 120), q = g.createLinearGradient(0, y - h, 0, y + 24); q.addColorStop(0, 'rgba(120,80,220,0)'); q.addColorStop(0.7, `rgba(70,240,170,${a})`); q.addColorStop(1, 'rgba(70,240,170,0)'); g.fillStyle = q; g.fillRect(x, y - h, 6, h + 24); } }, 0.5);
  }
  function layer(c, L, im, cam) { if (!L.P) { c.drawImage(im, 0, 0, im.lw, im.lh); return; } for (let x = -mod(cam * L.par, L.P); x < VW; x += L.P) { const px = snap(x); c.drawImage(im, px, im.oy, im.lw, im.lh); } }
  function pass(c, cam, front, time, mid) {
    for (let i = 0; i < LAYERS.length; i++) {
      const L = LAYERS[i]; if (!!L.front !== front) continue; if (L.par === 1 && mid) mid();
      if (L.deco) { const o = cam * 0.7; for (let j = Math.floor(o / 420) - 1; j * 420 - o < VW + 300; j++) { const k = Math.floor(hash(j + 60) * 5), x = j * 420 - o + hash(j) * 200; if (k === 2) c.drawImage(Sprites.birch[1], x - 90, 150, 180, 360); else if (deco[k]) put(c, deco[k], x, 507); } }
      layer(c, L, cur.im[i], cam); if (fade > 0) { c.globalAlpha = fade; layer(c, L, nxt.im[i], cam); c.globalAlpha = 1; }
      if (i === 0 && !PHONE) { const a = lerp(cur.th.aurora, fade > 0 ? nxt.th.aurora : cur.th.aurora, fade); if (a > 0.02) { c.globalAlpha = a * (0.8 + 0.2 * Math.sin(time * 0.7)); c.drawImage(aurora, -160 + Math.sin(time * 0.13) * 120, 0, VW + 320, 340); c.globalAlpha = 1; } }
    }
  }
  return {
    init,
    /* Jump straight to a level's look (blocking), or prepare it piece by piece while playing. */
    set(n) { const k = keyOf(n); fade = 0; if (cur && cur.k === k) return; if (nxt && nxt.k === k) { drop(cur); cur = nxt; nxt = null; } else { drop(cur); cur = make(k); } while (!build(cur)); },
    prepare(n) { const k = keyOf(n); if (nxt && nxt.k === k || cur.k === k || fade > 0) return; drop(nxt); nxt = make(k); },
    step(dt, n) { const k = keyOf(n); if (nxt && nxt.im.length < LAYERS.length) build(nxt); if (cur.k === k) return; this.prepare(n); if (nxt && nxt.k === k && nxt.im.length === LAYERS.length) { fade += dt / (PHONE ? 0.5 : 1.6); if (fade >= 1) { drop(cur); cur = nxt; nxt = null; fade = 0; } } },
    reset() { drop(cur); drop(nxt); const k = cur ? cur.k : 0; cur = nxt = null; fade = 0; this.set(k + 1); },
    back: (c, cam, time, mid) => pass(c, cam, false, time, mid), front: (c, cam) => pass(c, cam, true, 0),
    get fall() { return lerp(cur.th.fall, fade > 0 ? nxt.th.fall : cur.th.fall, fade); },
    /* Evening light: one see-through sheet over the picture. */
    tint(c) { if (PHONE) return; const a = cur.th.tint, col = sheer(mix(a, fade > 0 ? nxt.th.tint : a, fade)); if (!col) return; c.fillStyle = col; c.fillRect(-20, -20, VW + 40, VH + 120); },
  };
})();

/* ---------- riders: a sheet of poses for each character ---------- */
const POSES = { ride: 12, push: 8, duck: 6, air: 6, grind: 6, run: 10, runair: 1, climb: 6, tumble: 1, grab: 1, airnb: 1, stand: 8, cheer: 8 }, CW = 142, CH = 148, CX = 66, CY = 136, COLS = 10;
const POSE_AT = {}; { let k = 0; for (const p in POSES) { POSE_AT[p] = k; k += POSES[p]; } POSE_AT.total = k; }
const sheets = {}, boards = {};
function sheet(kind) {
  if (sheets[kind]) return sheets[kind];
  boards[kind] = spr(-46, -30, 92, 34, g => drawBoard(g, kind, 0));
  return sheets[kind] = spr(0, 0, CW * COLS, CH * Math.ceil(POSE_AT.total / COLS), g => { for (const p in POSES) for (let i = 0; i < POSES[p]; i++) { const k = POSE_AT[p] + i; g.save(); g.beginPath(); g.rect(k % COLS * CW, Math.floor(k / COLS) * CH, CW, CH); g.clip(); g.translate(k % COLS * CW + CX, Math.floor(k / COLS) * CH + CY); drawRider(g, kind, { mode: p, u: i / POSES[p] * TAU }); g.restore(); } });
}
/* u: phase in turns, any number */
function pose(c, kind, p, u) { const im = sheet(kind), n = POSES[p], k = POSE_AT[p] + (n > 1 ? mod(Math.floor(u * n), n) : 0); c.drawImage(im, k % COLS * CW * SS, Math.floor(k / COLS) * CH * SS, CW * SS, CH * SS, -CX, -CY, CW, CH); }
function paintRider(c, r, x, y) {
  c.save(); c.translate(x, y); const t = r.t, q = r.trick > 0 ? 1 - r.trick / r.trick0 : 0;
  if (r.tumble > 0) { c.translate(0, -30); c.rotate(r.spin); c.translate(0, 34); pose(c, r.kind, 'tumble', 0); }
  else if (r.rest) pose(c, r.kind, r.place === 1 ? 'cheer' : 'stand', t * (r.place === 1 ? 1.5 : 0.6));
  else if (r.climb) pose(c, r.kind, 'climb', r.ch / 68);
  else if (r.mode === 'bank') pose(c, r.kind, r.ground && r.depth >= 1 ? 'run' : 'runair', t * (r.v || 450) * 0.0053);
  else if (r.trick > 0 && r.leap <= 0) {
    if (r.tk === 0) { pose(c, r.kind, 'airnb', t); c.translate(0, -10); c.rotate(q * TAU); c.scale(1, Math.cos(q * TAU * 2) * 0.85 + 0.15 || 0.1); put(c, boards[r.kind], 0, 12); }
    else if (r.tk === 1) { const k = Math.cos(q * TAU); c.scale(Math.abs(k) < 0.15 ? 0.15 : k, 1); pose(c, r.kind, 'air', t * 2); }
    else if (r.tk === 2) { c.rotate(-0.5 * Math.sin(q * Math.PI)); pose(c, r.kind, 'grab', 0); }
    else { c.translate(0, -44); c.rotate(-TAU * q); c.translate(0, 44); pose(c, r.kind, 'grab', 0); }
  } else {
    const m = r.leap > 0 ? 'air' : r.grind ? 'grind' : r.duck > 0 ? 'duck' : !r.ground ? 'air' : r.push ? 'push' : 'ride';
    const a = r.leap > 0 ? -0.22 + 0.4 * (1 - r.leap / r.leapT) : r.grind ? r.lean * 0.62 : r.ramp ? -0.38 : m === 'air' ? clamp(-r.vy / 2600, -0.3, 0.25) : 0;
    if (r.grind) { put(c, boards[r.kind], 0, 0); c.rotate(a); } else if (a) c.rotate(a); pose(c, r.kind, m, t * (m === 'push' ? 1.5 : 1));
  }
  if (r.splat > 0) { const k = Math.min(1, r.splat * 2.5); put(c, OB.splat, 8, r.duck > 0 ? -44 : -70, k, k); }
  c.restore();
}

/* ---------- obstacles ---------- */
const OB = {};
function buildObstacles() {
  const shot = (o, x, y, w, h, fn) => spr(x, y, w, h, g => fn(g, Object.assign({ seed: 4, state: 3, ph: 0, x: 0 }, o), 0, WHITE));
  OB.snow = [shot({ type: 'snow', w: 110, h: 54 }, -22, -86, 154, 122, drawObsBack), spr(-12, -60, 134, 92, g => drawGifts(g, 110, 54)), spr(-12, -60, 134, 92, g => drawLogs(g, 110, 54))]; OB.snowF = shot({ type: 'snow', w: 110, h: 54 }, -16, 2, 142, 34, drawObsFront);
  const rail = { type: 'rail', w: 900, h: RAIL_H }, high = { type: 'high', w: 1760, h: 50 };
  OB.railB = shot(rail, 164, -62, 150, 86, drawObsBack); OB.railF = shot(rail, 164, -44, 150, 70, drawObsFront);
  OB.highB = shot(high, 220, -172, 220, 194, drawObsBack); OB.highF = shot(high, 440, -156, 220, 184, drawObsFront);
  OB.postB = shot(high, -6, -172, 20, 194, drawObsBack); OB.postF = shot(high, -6, -156, 20, 184, drawObsFront);
  OB.gap = shot({ type: 'gap', w: 150 }, -12, -42, 176, 112, drawObsBack); OB.ice = shot({ type: 'ice', w: 480 }, -4, -32, 488, 76, drawObsBack); OB.ramp = shot({ type: 'ramp', w: 130, h: 44 }, -10, -70, 152, 96, drawObsBack);
  OB.swing = shot({ type: 'swing', w: 460 }, 0, -354, 460, 372, drawObsBack);
  OB.log = spr(-66, -22, 134, 42, g => { rr(g, -62, -17, 124, 34, 15, '#7b5437'); line(g, [[-44, -6], [30, -7]], '#5d3d27', 2.4); line(g, [[-20, 5], [44, 6]], '#5d3d27', 2.4); line(g, [[-50, -16], [50, -16]], '#fff', 6); ell(g, 57, 0, 9, 16, '#d9b27c'); ell(g, 57, 0, 5, 9, '#b98a55'); [-40, 40].forEach(x => line(g, [[x, -17], [x, 16]], '#d8c590', 4)); });
  OB.shadow = spr(-40, -10, 80, 20, g => ell(g, 0, 0, 38, 8, 'rgba(12,18,36,.34)')); OB.ball = shot({ type: 'ball', w: 74, h: 66, rot: 0 }, -3, -62, 80, 80, drawObsFront); OB.sled = spr(-58, -78, 104, 92, drawSled);
  OB.pack = spr(-34, -44, 68, 54, g => { ell(g, 0, 2, 30, 7, 'rgba(12,18,36,.3)'); for (const [x, y] of [[-13, -8], [13, -8], [0, -26]]) { ell(g, x, y, 12.5, 12, '#a9c4de'); ell(g, x - 1, y - 1.5, 11, 10.5, '#ffffff'); ell(g, x + 3, y + 3, 4, 3, '#d3e3f2'); } }); OB.splat = spr(-22, -20, 44, 40, g => { for (let i = 0; i < 8; i++) { const a = i * 0.785, q = 9 + hash(i) * 8; ell(g, Math.cos(a) * q, Math.sin(a) * q * 0.8, 6, 5.4, '#f4faff'); } ell(g, 0, 0, 13, 11, '#ffffff'); });
  // the flags of Greece, Finland, Sweden, Germany, Spain, the Faroe Islands and Benin, waving by the road
  const FLAG = [g => { for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#fff' : '#0d5eaf'; g.fillRect(0, i * 6, 81, 6.3); } g.fillStyle = '#0d5eaf'; g.fillRect(0, 0, 30, 30); g.fillStyle = '#fff'; g.fillRect(12, 0, 6, 30); g.fillRect(0, 12, 30, 6); },
    g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 81, 54); g.fillStyle = '#003580'; g.fillRect(0, 20, 81, 14); g.fillRect(23, 0, 14, 54); }, g => { g.fillStyle = '#006aa7'; g.fillRect(0, 0, 81, 54); g.fillStyle = '#fecc02'; g.fillRect(0, 21, 81, 12); g.fillRect(24, 0, 12, 54); },
    g => { ['#111', '#dd0000', '#ffce00'].forEach((k, i) => { g.fillStyle = k; g.fillRect(0, i * 18, 81, 18.3); }); }, g => { g.fillStyle = '#aa151b'; g.fillRect(0, 0, 81, 54); g.fillStyle = '#f1bf00'; g.fillRect(0, 13.5, 81, 27); },
    g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 81, 54); g.fillStyle = '#0065bd'; g.fillRect(0, 18, 81, 18); g.fillRect(22, 0, 18, 54); g.fillStyle = '#ed2939'; g.fillRect(0, 22.5, 81, 9); g.fillRect(26.5, 0, 9, 54); },
    g => { g.fillStyle = '#fcd116'; g.fillRect(0, 0, 81, 27); g.fillStyle = '#e8112d'; g.fillRect(0, 27, 81, 27); g.fillStyle = '#008751'; g.fillRect(0, 0, 32, 54); }];
  OB.lands = FLAG.map(fn => { const im = spr(0, 0, 81, 54, fn, 1.5); return Array.from({ length: 6 }, (_, f) => spr(-6, -172, 104, 176, g => { rr(g, -3, -164, 6, 168, 3, '#e8edf4'); ell(g, 0, -166, 5, 5, '#ffd34d'); for (let x = 0; x < 81; x += 3) { const y = Math.sin(x * 0.075 - f / 6 * TAU) * x * 0.06; g.drawImage(im, x * 1.5, 0, 4.5, 81, 3 + x, -160 + y, 3.4, 54); g.fillStyle = `rgba(10,20,50,${0.1 + 0.1 * Math.cos(x * 0.075 - f / 6 * TAU)})`; g.fillRect(3 + x, -160 + y, 3, 54); } })); });
  // the great gate: posts, a beam with snow, and a door of logs that goes up and down
  const post = g => { rr(g, -11, -372, 22, 392, 6, '#6b4a33'); g.fillStyle = '#7b5437'; g.fillRect(-7, -368, 7, 384); for (let y = -330; y < 0; y += 82) { g.fillStyle = '#4a3324'; g.fillRect(-12, y, 24, 8); } };
  OB.gateB = spr(-14, -400, 112, 424, g => { g.translate(74, -26); post(g); g.translate(-74, 26); g.translate(10, -6); post(g); g.translate(-10, 6); });
  OB.gateF = spr(-40, -420, 170, 460, g => { g.translate(42, 14); post(g); g.translate(-42, -14); rr(g, -30, -392, 146, 34, 8, '#8a5f3c'); rr(g, -24, -386, 134, 22, 5, '#a97a4a'); g.beginPath(); g.moveTo(-34, -388); g.quadraticCurveTo(40, -424, 120, -388); g.closePath(); g.fillStyle = '#f4faff'; g.fill(); });
  OB.door = spr(4, -196, 72, 226, g => { for (let i = 0; i < 4; i++) { rr(g, 8 + i * 16, -186 + (i % 2) * 5, 15.5, 206, 6, i % 2 ? '#8a5f3c' : '#7b5437'); poly(g, [[8 + i * 16, 14], [23.5 + i * 16, 14], [16 + i * 16, 28]], '#5d3d27'); ell(g, 16 + i * 16, -184 + (i % 2) * 5, 7, 4, '#f4faff'); } for (const y of [-150, -84, -18]) { rr(g, 5, y, 69, 13, 4, '#3f4a5e'); for (let i = 0; i < 4; i++) ell(g, 16 + i * 16, y + 6.5, 2.4, 2.4, '#aebbd0'); } });
  OB.lamp = ['#ff5a4d', '#6fe58c'].map(k => spr(-26, -26, 52, 52, g => { const q = g.createRadialGradient(0, 0, 4, 0, 0, 25); q.addColorStop(0, k); q.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 0.6; g.fillStyle = q; g.fillRect(-26, -26, 52, 52); g.globalAlpha = 1; ell(g, 0, 0, 10, 10, '#22283a'); ell(g, 0, 0, 7.5, 7.5, k); }));
  // the ice thumper: a grumpy block of ice on a column that goes up into the clouds
  OB.thump = spr(-84, -760, 168, 784, g => { poly(g, [[-26, -760], [26, -760], [34, -118], [-34, -118]], '#9fd4f2'); poly(g, [[-26, -760], [-8, -760], [-12, -118], [-34, -118]], '#c9ebfc'); for (let y = -700; y < -150; y += 74) line(g, [[-24, y], [4, y + 16], [26, y - 4]], '#e6f6ff', 3);
    poly(g, [[-76, -112], [-58, -130], [60, -130], [77, -110], [74, -4], [56, 14], [-58, 14], [-76, -6]], '#7fc0e8', '#e6f6ff', 4); poly(g, [[-70, -108], [-54, -124], [-22, -124], [-44, 8], [-56, 8], [-70, -8]], '#b9e4fa'); for (const x of [-48, -16, 16, 48]) poly(g, [[x - 13, 10], [x + 13, 10], [x, 24]], '#d9f1fd');
    for (const s of [-1, 1]) { ell(g, s * 26, -70, 11, 12, '#fff'); ell(g, s * 24, -66, 5, 6, '#1b2740'); line(g, [[s * 44, -92], [s * 12, -80]], '#1b2740', 7); } line(g, [[-22, -30], [-8, -38], [8, -38], [22, -30]], '#1b2740', 6); });
  // night around the camp fire: warm in the middle, dark blue further out
  OB.night = spr(-900, -560, 1800, 1120, g => { const q = g.createRadialGradient(0, 0, 20, 0, 0, 900); q.addColorStop(0, 'rgba(255,176,80,.4)'); q.addColorStop(0.1, 'rgba(255,140,60,.2)'); q.addColorStop(0.24, 'rgba(30,24,66,.42)'); q.addColorStop(0.42, 'rgba(12,17,56,.72)'); q.addColorStop(1, 'rgba(8,12,42,.88)'); g.fillStyle = q; g.fillRect(-900, -560, 1800, 1120); }, 0.25);
  OB.icicle = spr(-22, -72, 44, 76, g => shard(g, 0, 0, 1)); OB.branch = spr(-160, -430, 320, 42, g => { line(g, [[-150, -412], [40, -398], [150, -408]], '#5b4030', 13); line(g, [[-150, -420], [40, -406], [150, -416]], '#fff', 7); });
  OB.shards = spr(-20, 0, 80, 22, g => { for (let i = 0; i < 5; i++) poly(g, [[-14 + i * 14, 18], [-8 + i * 14, 6 + hash(i) * 6], [-3 + i * 14, 18]], '#e6f6ff'); });
  const trunk = { type: 'tunnel', w: 1200 }; OB.trunk = shot(trunk, 288, -92, 288, 126, drawObsFront); OB.trunkEnd = shot(trunk, -14, -92, 62, 126, drawObsFront);
  const bank = { w: 1600, lead: 0, tail: 0, bank: [] }; OB.bank = spr(166, -106, 172, 76, g => drawBank(g, bank, WHITE)); OB.bankL = spr(-92, -106, 172, 76, g => drawBank(g, bank, WHITE)); OB.bankR = spr(1510, -106, 120, 76, g => drawBank(g, bank, WHITE));
  OB.item = [46, 64, 46].map((w, k) => spr(-10, -44, w + 20, 58, g => drawBankItem(g, k, w, 38)));
  OB.climb = { tree: spr(-6, -290, 222, 320, g => CLIMB_ART.tree(g, 210, 260)), pile: spr(-10, -206, 240, 236, g => CLIMB_ART.pile(g, 220, 190)), ice: spr(-14, -238, 200, 268, g => CLIMB_ART.ice(g, 170, 215)) };
  OB.burrow = spr(-20, -8, 104, 40, drawBurrow); OB.burrowF = spr(-20, 9, 104, 24, g => { g.beginPath(); g.rect(-20, 10, 104, 30); g.clip(); drawBurrow(g); }); OB.fort = spr(-62, -48, 126, 52, drawFort);
  OB.sit = []; OB.run = []; for (let i = 0; i < 8; i++) { OB.sit.push(spr(-50, -96, 88, 108, g => drawStoat(g, 1, i / 8 * TAU, 1, 1))); OB.run.push(spr(-86, -62, 162, 76, g => drawStoat(g, 0, i / 8 * Math.PI, 1, 1))); }
  OB.ring = spr(-58, -18, 116, 36, g => { g.strokeStyle = '#ffd34d'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 52, 13, 0, 0, TAU); g.stroke(); });
  OB.flag = [0, 1].map(h => Array.from({ length: 6 }, (_, i) => spr(-66, -184, 178, 164, g => drawSave(g, { hit: h }, i / 6 * TAU))));
  OB.acorn = spr(-11, -17, 22, 32, g => drawAcorn(g, 0, 0)); OB.star = spr(-11, -11, 22, 22, g => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, q = i % 2 ? 4 : 9; p.push([Math.cos(a) * q, Math.sin(a) * q]); } poly(g, p, '#ffe27a', '#1b2740', 1.5); });
  OB.flake = spr(-5, -5, 10, 10, g => { ell(g, 0, 0, 4, 4, 'rgba(255,255,255,.88)'); }); OB.crown = spr(-14, -14, 28, 20, g => poly(g, [[-11, 4], [-12, -8], [-5, -2], [0, -11], [5, -2], [12, -8], [11, 4]], '#ffd34d', '#8a5f1c', 1.6));
  // the camp behind every finish line
  OB.camp = spr(0, -230, 760, 250, drawCamp); OB.fire = Array.from({ length: 6 }, (_, i) => spr(-34, -72, 68, 80, g => { line(g, [[-24, 0], [18, -8]], '#5b4030', 9); line(g, [[20, 0], [-18, -8]], '#6b4a33', 9); for (let k = 0; k < 3; k++) { const h = (58 - k * 16) * (1 + 0.16 * Math.sin(i / 6 * TAU + k * 2)); g.beginPath(); g.moveTo(-20 + k * 5, -5); g.quadraticCurveTo(-23 + k * 4, -5 - h * 0.5, Math.sin(i / 6 * TAU + k) * 5, -7 - h); g.quadraticCurveTo(20 - k * 4, -5 - h * 0.5, 20 - k * 5, -5); g.fillStyle = ['#ff7a2a', '#ffb52e', '#fff0a0'][k]; g.fill(); } }));
}
function drawCamp(g) {
  ell(g, 380, 2, 380, 16, '#f7fbff');
  // tent, log seats, kettle, lights
  poly(g, [[60, 0], [142, -150], [226, 0]], '#b9543f'); poly(g, [[142, -150], [226, 0], [176, 0]], '#8f3d2e'); poly(g, [[118, 0], [142, -84], [166, 0]], '#3a211c'); line(g, [[142, -148], [130, -172]], '#6b4a33', 5); line(g, [[142, -148], [156, -172]], '#6b4a33', 5); line(g, [[62, -4], [138, -146]], '#fff', 6);
  for (const x of [250, 440]) { rr(g, x, -26, 92, 24, 11, '#7b5437'); ell(g, x + 88, -14, 7, 12, '#d9b27c'); line(g, [[x + 8, -26], [x + 80, -26]], '#fff', 6); }
  line(g, [[356, 0], [390, -96]], '#5b4030', 5); line(g, [[430, 0], [390, -96]], '#5b4030', 5); line(g, [[390, -94], [390, -78]], '#444b57', 2.5);
  line(g, [[590, 0], [592, -190]], '#6b4a33', 9); line(g, [[738, 0], [736, -190]], '#6b4a33', 9); rr(g, 574, -186, 180, 58, 8, '#8a5f3c'); rr(g, 580, -180, 168, 46, 5, '#a97a4a'); g.fillStyle = '#fff7e0'; g.font = '800 27px "Trebuchet MS",sans-serif'; g.textAlign = 'center'; g.fillText('REST AREA', 664, -148); line(g, [[578, -188], [750, -188]], '#fff', 8);
  g.beginPath(); g.moveTo(142, -168); g.quadraticCurveTo(360, -110, 592, -190); g.strokeStyle = '#3d4658'; g.lineWidth = 2; g.stroke(); for (let i = 1; i < 12; i++) { const t = i / 12, x = lerp(lerp(142, 360, t), lerp(360, 592, t), t), y = lerp(lerp(-168, -110, t), lerp(-110, -190, t), t); ell(g, x, y + 6, 5, 6.5, ['#ffd34d', '#e5484d', '#4db6e5', '#7dd88a'][i % 4]); }
  put(g, OB.sit[2], 700, 0, 0.6, 0.6); put(g, Sprites.pine[0], 20, 0);
}
/* The road stoat: z -1..1 walks from the far snowbank to the near one. */
function stoatAt(c, o, x, t) { const z = o.z, mv = Math.abs(o.dz) > 0.0004, y = GY + (z < 0 ? lerp(8, -56, -z) : lerp(8, 82, z)), k = 1 + z * 0.13, f = Math.abs(z) > 0.9 && z < 0 ? 1 : -1; if (Math.abs(z) < 0.12) { c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 9); put(c, OB.ring, x, y + 4); c.globalAlpha = 1; } put(c, (mv ? OB.run : OB.sit)[Math.floor(t * (mv ? 26 : 5)) % 8], x, y, k * f, k); }
function obsBack(c, o, x, time) {
  switch (o.type) {
    case 'snow': put(c, OB.snow[o.skin || 0], x, GY, o.w / 110, o.h / 54); break;
    case 'rail': tile(c, OB.railB, x, o.w, GY); if (o.perch) put(c, OB.sit[Math.floor(time * 7 + o.seed) % 8], x + o.perch, GY - o.h - 4, -0.52, 0.52); break;
    case 'high': tile(c, OB.highB, x, o.w, GY); put(c, OB.postB, x, GY); put(c, OB.postB, x + o.w - 8, GY); break;
    case 'gap': put(c, OB.gap, x, GY, o.w / 150, 1); break;
    case 'ice': put(c, OB.ice, x, GY, o.w / 480, 1); break;
    case 'ramp': put(c, OB.ramp, x, GY); break;
    case 'gate': put(c, OB.gateB, x, GY); break;
    case 'thump': { const k = lift(o, time); put(c, OB.shadow, x + o.w / 2, GY + 14, 2.4 - k, 1.7 - 0.5 * k); break; }
    case 'swing': { const px = x + 230, a = o.ang || 0, bx = px + Math.sin(a) * 250, by = GY - (CLEAR_H + 17 + 250 * (1 - Math.cos(a))); put(c, OB.swing, x, GY); put(c, OB.shadow, bx, GY + 12, 1.5, 1); c.strokeStyle = '#d8c590'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(px - 36, GY - 330); c.lineTo(bx - 40, by); c.moveTo(px + 36, GY - 330); c.lineTo(bx + 40, by); c.stroke(); c.save(); c.translate(bx, by); c.rotate(-a * 0.25); put(c, OB.log, 0, 0); c.restore(); break; }
    case 'climb': { const im = OB.climb[o.skin]; put(c, im, x, GY + 6, 1, o.h / { tree: 260, pile: 190, ice: 215 }[o.skin]); const k = peekOut(o, time); if (o.peek) { const px = x + o.w * 0.42 * o.peek.y / o.h + 38, py = GY - o.peek.y + 34; if (k > 0) { const s = OB.sit[Math.floor(time * 6) % 8], h = 66 * k; c.drawImage(s, 0, 0, s.width, Math.max(1, (h + 6) * s.s), px - 38 * 0.9, py - h * 0.9, s.lw * 0.9, (h + 6) * 0.9); } put(c, OB.flake, px, py + 6, 6, 1.6); } break; }
    case 'hole': { put(c, OB.burrow, x, GY); if (o.up > 0) { const s = OB.sit[Math.floor(time * 8) % 8], h = 78 * o.up; c.drawImage(s, 0, 0, s.width, Math.max(1, h * s.s), x + 32 - 38 * 0.8, GY + 12 - h * 0.8, s.lw * 0.8, h * 0.8); } put(c, OB.burrowF, x, GY); break; }
  }
}
function obsFront(c, o, x, time) {
  switch (o.type) {
    case 'snow': if (!o.skin) put(c, OB.snowF, x, GY, o.w / 110, 1); break;
    case 'rail': tile(c, OB.railF, x, o.w, GY); break;
    case 'high': tile(c, OB.highF, x, o.w, GY); put(c, OB.postF, x, GY); put(c, OB.postF, x + o.w - 8, GY); break;
    case 'ball': put(c, OB.shadow, x + 37, GY + 16); if (o.sled) put(c, OB.sled, x + 37, GY + 8 + Math.sin(time * 20) * 1.2); else { c.save(); c.translate(x + 37, GY - 22); c.rotate(o.rot); put(c, OB.ball, -37, 22); c.restore(); } break;
    case 'fort': { const fx = x - o.x + o.fx; if (o.state < 2 || fx > -80) { put(c, OB.sit[Math.floor(time * 5) % 8], fx + 4, GY - 46 - (o.state === 1 ? 12 * Math.sin(o.t * 7.5) : 0), -0.9, 0.9); put(c, OB.fort, fx, GY - 36); } if (o.state < 3) { const by = o.state === 2 ? o.by : 100, bx = o.state === 2 ? x + 22 : fx - 22; if (o.state) { if (o.state === 2) put(c, OB.shadow, bx, GY + 12, 0.5, 0.6); c.save(); c.translate(bx, GY - by); c.rotate(o.rot); put(c, OB.ball, -37 * 0.56, 22 * 0.56, 0.56, 0.56); c.restore(); } } break; }
    case 'icicle': if (o.state < 3) { if (o.y > 200) put(c, OB.branch, x, GY); put(c, OB.shadow, x + 17, GY + 10, 0.5, 0.6); put(c, OB.icicle, x + 17 + (o.state === 1 ? Math.sin(time * 60) * 3 : 0), GY - o.y - 10); } else { put(c, OB.icicle, x + 17, GY + 6); put(c, OB.shards, x, GY); } break;
    case 'gate': { const k = lift(o, time); put(c, OB.door, x, GY - k * GATE_UP + (k > 0 && k < 1 ? Math.sin(time * 50) * 1.5 : 0)); put(c, OB.gateF, x, GY); put(c, OB.lamp[k > 0.9 ? 1 : 0], x + 42, GY - 330); break; }
    case 'thump': { const k = lift(o, time), soon = k >= 1 && lift(o, time + 0.45) < 1; put(c, OB.thump, x + o.w / 2 + (soon ? Math.sin(time * 70) * 4 : 0), GY + 14 - k * THUMP_UP); if (soon) label(c, '!', x + o.w / 2, GY - 20, 60, '#ff8f7a'); break; }
    case 'tunnel': tile(c, OB.trunk, x, o.w, GY); put(c, OB.trunkEnd, x, GY); break;
  }
}
function bankAt(c, o, x) { const a = x - o.lead * 0.55, b = x + o.w + o.tail; tile(c, OB.bank, a + 80, b - a - 160, GY); put(c, OB.bankL, a, GY); put(c, OB.bankR, b - 1600, GY); for (const k of o.bank) put(c, OB.item[k.kind], x + k.x - o.x, GY - BANK_H + 5, k.w / [46, 64, 46][k.kind], k.h / 38); }

/* ---------- text: drawn once per wording, then reused ---------- */
const FONT = '"Trebuchet MS","Ubuntu","DejaVu Sans",sans-serif', labels = new Map(), ruler = document.createElement('canvas').getContext('2d');
function keep(k, mk) { let l = labels.get(k); if (l) { labels.delete(k); labels.set(k, l); return l; } if (labels.size > 90) { const f = labels.keys().next().value; labels.delete(f); } l = mk(); labels.set(k, l); return l; }
function textTo(c, t, x, y, size, col, al, w) { c.font = `${w || 800} ${size}px ${FONT}`; c.textAlign = al || 'left'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(16,26,52,.8)'; c.lineWidth = size * 0.2; c.strokeText(t, x, y); c.fillStyle = col || '#fff'; c.fillText(t, x, y); }
function label(c, t, x, y, size, col, k = 1) { const im = keep(`${t}|${size}|${col}`, () => { ruler.font = `800 ${size}px ${FONT}`; const w = ruler.measureText(t).width + size * 0.6; return spr(-w / 2, -size * 1.05, w, size * 1.5, g => textTo(g, t, 0, 0, size, col, 'center')); }); put(c, im, x, y, k, k); return im.lw; }
function keycap(c, t, x, y, hot, time) { const im = keep(`key|${t}|${hot}`, () => { ruler.font = `800 21px ${FONT}`; const w = Math.max(38, ruler.measureText(t).width + 24); return spr(-w / 2 - 1, -20, w + 2, 42, g => { rr(g, -w / 2, -15, w, 36, 8, hot ? '#2f8a4e' : '#a98d5c'); rr(g, -w / 2, -19, w, 34, 8, hot ? '#7dee9d' : '#fff7e0'); g.fillStyle = '#2c2118'; g.font = `800 21px ${FONT}`; g.textAlign = 'center'; g.fillText(t, 0, 6); }); }), f = hot ? 1 + 0.08 * Math.sin(time * 16) : 1; put(c, im, x, y, f, f); }
function bubble(c, t, x, y) { put(c, keep('say|' + t, () => { ruler.font = `700 17px ${FONT}`; const w = ruler.measureText(t).width + 26; return spr(-w / 2, -36, w, 48, g => { rr(g, -w / 2 + 1, -35, w - 2, 34, 12, '#fffdf5'); poly(g, [[-7, -3], [7, -3], [0, 9]], '#fffdf5'); g.fillStyle = '#2c2118'; g.font = `700 17px ${FONT}`; g.textAlign = 'center'; g.fillText(t, 0, -12); }); }), x, y); }
const arch = (t, front) => keep(`arch|${front ? t : ''}`, () => front ? spr(-128, -276, 256, 342, g => drawArch(g, t, true)) : spr(-34, -296, 60, 364, g => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#22283a'; g.fillRect(-14 + j * 14, -38 + i * 13, 14, 13); } drawArch(g, '', false); }));
const dots = {}; const dot = col => dots[col] || (dots[col] = spr(-6, -6, 12, 12, g => ell(g, 0, 0, 5.6, 5.6, col)));
