'use strict';
/* All graphics are drawn with canvas paths. Feet-on-ground origin, y is negative upwards. */
let VW = 1280; const GY = 560, VH = 720, ROAD_T = 520, ROAD_B = 626;
const TAU = Math.PI * 2;
const rgb = (a, al) => `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${al === undefined ? 1 : al})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const T = (s1, s2, mt, f1, f2, snow, tint, x) => Object.assign({ s1: hex(s1), s2: hex(s2), mt: hex(mt), f1: hex(f1), f2: hex(f2), snow: hex(snow), tint: hex(tint), aurora: 0, stars: 0, fall: 1, sun: 1 }, x);
const THEMES = [
  T('#5aa9e6', '#dff1fb', '#a9c6de', '#7fa3b8', '#4d7686', '#f4faff', '#ffffff', { fall: 0.6 }),
  T('#7a5ba6', '#ffc3a0', '#c9a0bf', '#8d6f9c', '#5c4c78', '#fff0f0', '#ffe3dc', { fall: 0.5 }),
  T('#0d1b3e', '#2c5a78', '#33577a', '#25445f', '#1a3148', '#d5e6ff', '#b4c5ee', { aurora: 1, stars: 1, fall: 0.4, sun: 0 }),
  T('#8b9bab', '#cfd8e0', '#a8b4c0', '#8492a0', '#5b6a78', '#eef3f7', '#dfe6ee', { fall: 2.6, sun: 0 }),
  T('#2b2350', '#ff9a56', '#8a4f6d', '#653c5e', '#432c4b', '#ffe3cc', '#ffcfae', { fall: 0.7, stars: 0.4 }),
];
const themeOf = n => THEMES[(n - 1) % THEMES.length];
function mixTheme(a, b, t) { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? mix(a[k], b[k], t) : lerp(a[k], b[k], t); return o; }

function sprite(w, h, fn, s = 1.5) { const c = document.createElement('canvas'); c.width = w * s; c.height = h * s; const g = c.getContext('2d'); g.scale(s, s); fn(g); c.lw = w; c.lh = h; return c; }
function poly(c, pts, fill, stroke, lw) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); } }
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } }
function line(c, pts, col, w) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
function rr(c, x, y, w, h, r, fill) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } }

/* ---------- pre-rendered scenery ---------- */
const Sprites = {};
function buildSprites() {
  const pine = (seed, dark, light, snow) => sprite(170, 300, g => {
    const r = mulberry(seed), H = 230 + r() * 60; g.translate(85, 298); rr(g, -8, -34, 16, 36, 3, '#5a4231');
    const n = 5; for (let i = 0; i < n; i++) {
      const k = i / n, y0 = -24 - k * (H - 50), w = 78 * (1 - k * 0.8), h = H / n * 1.55, pts = [[0, y0 - h]], z = 6;
      for (let j = 1; j <= z; j++) pts.push([w * j / z, y0 - h + h * j / z + (j % 2 ? 7 : -3) + r() * 5]);
      for (let j = z; j >= 1; j--) pts.push([-w * j / z, y0 - h + h * j / z + (j % 2 ? 7 : -3) + r() * 5]);
      poly(g, pts, i % 2 ? dark : light);
      const s = [[0, y0 - h]]; for (let j = 1; j <= 5; j++) s.push([w * 0.94 * j / 5, y0 - h + h * 0.97 * j / 5]); for (let j = 5; j >= 1; j--) s.push([w * 0.8 * j / 5 - 8, y0 - h * 0.86 + h * 0.8 * j / 5 + (j % 2 ? 9 : 0)]); s.push([-w * 0.5, y0 - h * 0.42]);
      poly(g, s, snow);
    }
  });
  Sprites.pine = [1, 2, 3].map(s => pine(s * 31, '#1f4a45', '#28594f', '#eef6fc'));
  Sprites.far = [4, 5].map(s => pine(s * 31, '#40707c', '#4c7f8a', '#dcebf5'));
  Sprites.birch = [7, 8].map(s => sprite(150, 300, g => {
    const r = mulberry(s * 5); g.translate(75, 298);
    const br = (x, y, a, l, w, d) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; line(g, [[x, y], [x2, y2]], d > 3 ? '#e9e6df' : '#a99f9a', w); line(g, [[x, y - w * 0.4], [x2, y2 - w * 0.4]], 'rgba(255,255,255,.8)', w * 0.4); if (d > 0) for (let i = 0; i < 2 + (d > 3 ? 1 : 0); i++) br(lerp(x, x2, 0.6 + r() * 0.4), lerp(y, y2, 0.6 + r() * 0.4), a + (r() - 0.5) * 1.5, l * 0.62, w * 0.55, d - 1); };
    br(0, 0, -1.54, 130, 11, 4); for (let i = 0; i < 9; i++) line(g, [[-4 + r() * 3, -8 - i * 13], [1 + r() * 4, -8 - i * 13]], '#3b3634', 2.4);
  }));
  Sprites.road = sprite(512, ROAD_B - ROAD_T, g => {
    const h = ROAD_B - ROAD_T, r = mulberry(99), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5d636e'); gr.addColorStop(1, '#444955'); g.fillStyle = gr; g.fillRect(0, 0, 512, h);
    for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,22,30,.28)' : 'rgba(190,200,215,.18)'; g.fillRect(r() * 512, r() * h, 1 + r() * 2.2, 1 + r()); }
    for (let i = 0; i < 4; i++) { let x = 40 + r() * 400, y = r() * h; const p = [[x, y]]; for (let j = 0; j < 6; j++) p.push([x += 5 + r() * 9, y += (r() - 0.5) * 14]); line(g, p, 'rgba(18,20,28,.45)', 1.3); }
    for (let i = 0; i < 7; i++) ell(g, 30 + r() * 450, r() * h, 12 + r() * 22, 2 + r() * 3, 'rgba(235,244,255,.13)');
  });
  Sprites.glow = sprite(256, 256, g => { const q = g.createRadialGradient(128, 128, 4, 128, 128, 128); q.addColorStop(0, 'rgba(255,190,90,.75)'); q.addColorStop(0.35, 'rgba(255,140,50,.28)'); q.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }, 1);
}

function drawBackdrop(c, cam, th, time) {
  const g = c.createLinearGradient(0, 0, 0, 470); g.addColorStop(0, rgb(th.s1)); g.addColorStop(1, rgb(th.s2)); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  if (th.stars > 0.02) for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${th.stars * (0.35 + 0.5 * Math.abs(Math.sin(time * 0.8 + i * 1.7)))})`; const s = 1 + hash(i + 9) * 1.7; c.fillRect(hash(i) * VW, hash(i + 200) * 300, s, s); }
  if (th.sun > 0.02) { c.globalAlpha = th.sun; const q = c.createRadialGradient(980, 150, 10, 980, 150, 190); q.addColorStop(0, 'rgba(255,250,225,.95)'); q.addColorStop(0.2, 'rgba(255,240,200,.45)'); q.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = q; c.fillRect(780, 0, 400, 350); c.globalAlpha = 1; }
  if (th.sun < 0.5 && th.stars > 0.5) { ell(c, 1000, 120, 34, 34, 'rgba(240,245,255,.95)'); ell(c, 988, 112, 7, 6, 'rgba(190,200,225,.6)'); ell(c, 1010, 130, 9, 7, 'rgba(190,200,225,.5)'); }
  if (th.aurora > 0.02) { c.globalCompositeOperation = 'lighter'; for (let b = 0; b < 3; b++) for (let x = 0; x < VW; x += 16) { const y = 110 + b * 45 + Math.sin(x * 0.005 + time * 0.25 + b * 2) * 42 + Math.sin(x * 0.013 - time * 0.4) * 16, h = 90 + 45 * Math.sin(x * 0.02 + time * 0.7 + b), a = th.aurora * (0.1 + 0.07 * Math.sin(x * 0.03 + time + b * 3)); const q = c.createLinearGradient(0, y - h, 0, y + 24); q.addColorStop(0, 'rgba(120,80,220,0)'); q.addColorStop(0.7, `rgba(70,240,170,${a})`); q.addColorStop(1, 'rgba(70,240,170,0)'); c.fillStyle = q; c.fillRect(x, y - h, 16, h + 24); } c.globalCompositeOperation = 'source-over'; }
  // mountains with snow caps
  const ridge = (par, y, amp, col, cap) => {
    const o = cam * par, st = 230, i0 = Math.floor(o / st) - 1;
    for (let i = i0; i < i0 + 9; i++) { const x = i * st - o, h = amp * (0.55 + 0.45 * hash(i * 3 + par * 999)), w = 210 + 90 * hash(i + 77), px = x + (hash(i + 5) - 0.5) * 60; poly(c, [[px, y - h], [x + w, y + 60], [x - w, y + 60]], col);
      const k = 0.36; poly(c, [[px, y - h], [lerp(px, x + w, k), lerp(y - h, y + 60, k)], [px + 22, y - h * 0.72], [px + 2, y - h * 0.6], [px - 20, y - h * 0.74], [lerp(px, x - w, k * 0.85), lerp(y - h, y + 60, k * 0.85)]], cap); }
  };
  ridge(0.02, 400, 230, rgb(mix(th.mt, th.s2, 0.35)), rgb(mix(th.snow, th.s2, 0.25)));
  ridge(0.05, 430, 160, rgb(th.mt), rgb(th.snow, 0.85));
  const hill = (par, y, amp, col) => { c.beginPath(); c.moveTo(0, VH); for (let x = 0; x <= VW; x += 20) { const w = x + cam * par; c.lineTo(x, y + Math.sin(w * 0.0031 + par * 40) * amp + Math.sin(w * 0.0083) * amp * 0.35); } c.lineTo(VW, VH); c.closePath(); c.fillStyle = col; c.fill(); };
  // distant tree line
  { const par = 0.1, o = cam * par, st = 17, i0 = Math.floor(o / st) - 1; c.fillStyle = rgb(th.f1); c.beginPath(); for (let i = i0; i < i0 + 80; i++) { const x = i * st - o, y = 432 + Math.sin(i * 0.12) * 12, h = 34 + hash(i) * 44; c.moveTo(x - 11, y + 20); c.lineTo(x, y - h); c.lineTo(x + 11, y + 20); } c.fill(); }
  hill(0.1, 440, 9, rgb(mix(th.snow, th.f1, 0.3)));
  const trees = (par, st, y, s0, s1, set, al) => { const o = cam * par, i0 = Math.floor(o / st) - 2; for (let i = i0; i * st - o < VW + 200; i++) { const h = hash(i * 1.7 + par * 555); if (h < 0.16) continue; const x = i * st - o + hash(i + 31) * st * 0.8, s = lerp(s0, s1, hash(i + 3)), im = set[Math.floor(h * 97) % set.length]; c.globalAlpha = al; c.drawImage(im, x - im.lw * s / 2, y + Math.sin((x + o) * 0.004) * 8 - im.lh * s, im.lw * s, im.lh * s); } c.globalAlpha = 1; };
  trees(0.18, 58, 462, 0.42, 0.7, Sprites.far, 0.9);
  hill(0.2, 462, 11, rgb(mix(th.snow, th.f2, 0.14)));
  trees(0.38, 120, 490, 0.7, 1.05, [...Sprites.pine, Sprites.birch[0]], 1);
  hill(0.4, 488, 8, rgb(mix(th.snow, th.f2, 0.05)));
  // roadside decorations
  { const o = cam * 0.7, st = 420, i0 = Math.floor(o / st) - 1; for (let i = i0; i * st - o < VW + 300; i++) { const x = i * st - o + hash(i) * 200, k = Math.floor(hash(i + 60) * 5); if (k === 0) drawSnowman(c, x, 508); else if (k === 1) drawHut(c, x, 506, th); else if (k === 2) { c.drawImage(Sprites.birch[1], x - 90, 510 - 360, 180, 360); } else if (k === 3) { ell(c, x, 508, 46, 26, '#8d97a3'); ell(c, x - 6, 497, 42, 17, rgb(th.snow)); } } }
  hill(0.7, 511, 4, rgb(th.snow));
}
function drawSnowman(c, x, y) { ell(c, x, y - 16, 24, 22, '#f7fbff'); ell(c, x, y - 46, 17, 16, '#fbfdff'); ell(c, x, y - 68, 12, 11, '#fff'); line(c, [[x - 16, y - 48], [x - 38, y - 62]], '#6b4a33', 3); line(c, [[x + 16, y - 48], [x + 36, y - 58]], '#6b4a33', 3); poly(c, [[x + 4, y - 69], [x + 21, y - 65], [x + 4, y - 63]], '#f08a35'); ell(c, x + 1, y - 73, 2, 2, '#222'); ell(c, x + 8, y - 73, 2, 2, '#222'); ell(c, x, y - 46, 2, 2, '#333'); ell(c, x, y - 38, 2, 2, '#333'); rr(c, x - 13, y - 82, 26, 4, 2, '#3d3b4d'); rr(c, x - 8, y - 96, 16, 16, 2, '#3d3b4d'); }
function drawHut(c, x, y, th) { rr(c, x - 60, y - 66, 120, 68, 2, '#8c4a3a'); for (let i = 0; i < 6; i++) line(c, [[x - 59, y - 56 + i * 11], [x + 59, y - 56 + i * 11]], 'rgba(0,0,0,.18)', 2); rr(c, x - 40, y - 48, 26, 26, 2, '#ffd98a'); line(c, [[x - 27, y - 48], [x - 27, y - 22]], '#5b2f25', 2.5); rr(c, x + 14, y - 50, 26, 52, 2, '#5b2f25'); rr(c, x + 26, y - 112, 16, 34, 1, '#6c6f78'); poly(c, [[x - 78, y - 60], [x, y - 116], [x + 78, y - 60]], '#54382f'); poly(c, [[x - 82, y - 62], [x - 76, y - 76], [x, y - 128], [x + 76, y - 76], [x + 82, y - 62], [x, y - 110]], rgb(th.snow)); }

function drawRoad(c, cam, th) {
  const im = Sprites.road, h = ROAD_B - ROAD_T, off = ((cam % 512) + 512) % 512;
  c.fillStyle = rgb(mix(th.snow, th.f2, 0.18)); c.fillRect(0, ROAD_T - 8, VW, 12);
  for (let x = -off; x < VW; x += 512) c.drawImage(im, x, ROAD_T, 512.6, h);
  c.fillStyle = 'rgba(247,214,110,.75)'; const o = ((cam % 150) + 150) % 150; for (let x = -o - 20; x < VW; x += 150) poly(c, [[x + 6, 592], [x + 76, 592], [x + 70, 597], [x, 597]], 'rgba(247,214,110,.7)');
  c.fillStyle = rgb(th.snow); c.beginPath(); c.moveTo(0, ROAD_T - 9); for (let x = 0; x <= VW; x += 16) c.lineTo(x, ROAD_T + 3 + Math.sin((x + cam) * 0.05) * 2.5 + Math.sin((x + cam) * 0.017) * 3); c.lineTo(VW, ROAD_T - 9); c.fill();
}
function drawForeground(c, cam, th) {
  c.beginPath(); c.moveTo(0, VH); for (let x = 0; x <= VW; x += 14) { const w = x + cam; c.lineTo(x, ROAD_B - 5 + Math.sin(w * 0.021) * 4 + Math.sin(w * 0.053) * 3); } c.lineTo(VW, VH); c.closePath();
  const g = c.createLinearGradient(0, ROAD_B, 0, VH); g.addColorStop(0, rgb(th.snow)); g.addColorStop(1, rgb(mix(th.snow, th.f1, 0.4))); c.fillStyle = g; c.fill();
  const o = cam * 1.15, st = 260, i0 = Math.floor(o / st) - 1;
  for (let i = i0; i * st - o < VW + 100; i++) { const x = i * st - o + hash(i + 8) * 180, k = Math.floor(hash(i + 44) * 4), y = 672 + hash(i) * 30; if (k === 0) { ell(c, x, y, 30, 15, '#8a929f'); ell(c, x - 3, y - 7, 28, 10, '#fff'); } else if (k === 1) for (let j = -3; j <= 3; j++) line(c, [[x, y + 8], [x + j * 8, y - 26 + Math.abs(j) * 4]], '#b59a62', 2.4); else if (k === 2) { line(c, [[x - 30, y], [x + 34, y - 8]], '#6b4d38', 9); line(c, [[x - 30, y - 5], [x + 34, y - 13]], '#fff', 4); } }
}

/* ---------- boards: every rider built their own from forest finds ---------- */
function wheel(c, x, y, kind, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  if (kind === 'human') { ell(c, 0, 0, 6.6, 6, '#8f959e'); ell(c, -1.5, -1.5, 2.6, 2, '#b9bfc7'); ell(c, 2.4, 2, 1.1, 1, '#666c75'); }
  else if (kind === 'fox') { ell(c, 0, 0, 6.6, 6.6, '#7a4a28'); for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); ell(c, 3.8, 0, 2.6, 1.7, '#a86d3e'); } }
  else if (kind === 'bear') { ell(c, 0, 0, 7.4, 7.2, '#d9b27c'); c.strokeStyle = '#8a5f35'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 4.5, 0, TAU); c.moveTo(2, 0); c.arc(0, 0, 2, 0, TAU); c.stroke(); line(c, [[0, 0], [6, 2]], '#8a5f35', 1); }
  else if (kind === 'hare') { ell(c, 0, 0, 5.8, 6.2, '#c98d3f'); c.beginPath(); c.arc(0, 0, 6.6, Math.PI, TAU); c.fillStyle = '#6d4a24'; c.fill(); }
  else { ell(c, 0, 0, 6.8, 6.8, '#c8382f'); [[-3, -2], [2, -3], [3, 2], [-2, 3]].forEach(p => ell(c, p[0], p[1], 1.4, 1.4, '#fff')); }
  c.restore();
}
function drawBoard(c, kind, roll) {
  wheel(c, -19, -6, kind, roll); wheel(c, 19, -6, kind, roll);
  if (kind === 'human') {
    line(c, [[-19, -11], [19, -11]], '#54402e', 2.5);
    line(c, [[-33, -17], [-24, -13], [30, -13.5]], '#8d6239', 3.4); line(c, [[-30, -14.5], [25, -14.5], [35, -18.5]], '#b07f4b', 3.2); line(c, [[-28, -16.5], [29, -16.5]], '#6f4c2c', 2.6);
    [-20, -17, 14, 17].forEach(x => line(c, [[x, -18], [x + 1, -11]], '#e6d3a0', 1.7)); ell(c, 0, -16.6, 3, 1.9, '#aab1ba'); ell(c, 5.5, -16.4, 2, 1.5, '#7f8690');
    ell(c, -34, -20, 5, 2.4, '#6fa04a', -0.7); ell(c, 36, -20.5, 3, 1.8, '#c94b3c', 0.4);
  } else if (kind === 'fox') { poly(c, [[-33, -18], [-22, -15], [0, -16.5], [22, -15], [34, -19], [31, -12], [-29, -11]], '#6e4a31'); line(c, [[-26, -13.5], [-4, -13], [12, -14], [28, -13.5]], '#9b7350', 1.5); ell(c, 8, -12, 6, 1.7, '#7fa653'); }
  else if (kind === 'bear') { c.beginPath(); c.moveTo(-34, -16); c.lineTo(34, -16); c.quadraticCurveTo(32, -7, 22, -8); c.lineTo(-22, -8); c.quadraticCurveTo(-32, -7, -34, -16); c.fillStyle = '#6b4930'; c.fill(); line(c, [[-34, -16], [34, -16]], '#d9b27c', 3); }
  else if (kind === 'hare') { for (let i = 0; i < 9; i++) line(c, [[-27 + i * 6.4, -16.5], [-24 + i * 6.4, -12.5]], i % 2 ? '#a9854f' : '#cfae72', 3.6); line(c, [[-31, -17], [31, -17]], '#8a6536', 2); line(c, [[-31, -12.5], [31, -12.5]], '#8a6536', 2); }
  else { line(c, [[-34, -19], [-24, -14], [24, -14], [34, -19]], '#e2d3b4', 5.5); line(c, [[24, -14], [29, -22]], '#e2d3b4', 3); line(c, [[-24, -14], [-29, -23]], '#e2d3b4', 3); line(c, [[-20, -12.5], [20, -12.5]], '#b8a47c', 1.4); }
}

/* ---------- riders ---------- */
const LOOK = {
  human: { s: 0.93, leg: '#35507a', arm: '#d8412f', body: '#d8412f', shoe: '#f2f2f2', hand: '#f0c39b', w: 9 },
  fox: { s: 0.95, leg: '#5b3424', arm: '#e07a2f', body: '#e07a2f', belly: '#fbe9d2', shoe: '#3b2419', hand: '#3b2419', w: 8 },
  bear: { s: 1.06, leg: '#5d3f2c', arm: '#6f4c35', body: '#6f4c35', belly: '#a57d58', shoe: '#3d2a1f', hand: '#3d2a1f', w: 12, fat: 5 },
  hare: { s: 0.88, leg: '#cfd6de', arm: '#e6ebf0', body: '#e6ebf0', belly: '#fff', shoe: '#b7c0ca', hand: '#fff', w: 7.5 },
  moose: { s: 1.06, leg: '#cbb79c', arm: '#6a4c3a', body: '#5a4030', belly: '#7d6048', shoe: '#2f2520', hand: '#2f2520', w: 9, fat: 2 },
};
function eye(c, x, y, r = 2.2) { ell(c, x, y, r + 0.9, r + 1.1, '#fff'); ell(c, x + 0.8, y, r * 0.75, r * 0.85, '#1d1a1f'); }
const HEAD = {
  human(c, t, f) {
    ell(c, 0, 0, 12, 12.5, '#f0c39b'); ell(c, 11, 2, 3, 2.4, '#e8ae83'); eye(c, 6, -1, 1.9); line(c, f ? [[4, 7], [8, 5.5]] : [[3, 6], [6, 7.6], [9, 6]], '#8a4a3a', 1.7);
    c.beginPath(); c.arc(0, -3, 13, Math.PI * 0.98, TAU * 1.0); c.quadraticCurveTo(0, -7, -13, -2); c.fillStyle = '#2a8f8a'; c.fill(); rr(c, -13.5, -7, 27, 5.5, 2.7, '#f4e7c8'); ell(c, -4, -18, 5, 5, '#f4e7c8'); ell(c, -9, 6, 4, 4, '#7a4a2b');
  },
  fox(c) { poly(c, [[-9, -7], [-10, -24], [0, -11]], '#d06a24'); poly(c, [[0, -10], [5, -24], [9, -7]], '#e07a2f'); poly(c, [[3, -11], [5, -20], [7, -9]], '#3b2419'); ell(c, 0, 0, 13, 11.5, '#e07a2f'); poly(c, [[4, -5], [25, 4], [6, 10], [-4, 9]], '#fbe9d2'); ell(c, 24, 3.5, 3, 2.6, '#241a18'); eye(c, 6, -3); },
  bear(c) { ell(c, -8, -11, 5.5, 5.5, '#5d3f2c'); ell(c, 5, -12.5, 5.5, 5.5, '#6f4c35'); ell(c, 5, -12, 2.8, 2.8, '#c79a77'); ell(c, 0, 0, 15, 14, '#6f4c35'); ell(c, 11, 4, 8.5, 6.5, '#b98f6b'); ell(c, 17, 1, 3.6, 2.6, '#231815'); line(c, [[10, 8], [15, 7]], '#4a2f22', 1.6); eye(c, 5, -4, 1.9); },
  hare(c, t) { const w = Math.sin(t * 7) * 0.09; c.save(); c.rotate(-0.45 + w); ell(c, -2, -24, 4.3, 16, '#d5dce3'); ell(c, -2, -24, 2, 12, '#f1b9b9'); c.restore(); c.save(); c.rotate(-0.1 + w); ell(c, 1, -24, 4.3, 16, '#eef2f5'); ell(c, 1.5, -24, 2, 12, '#f4c4c4'); c.restore(); ell(c, 0, 0, 12.5, 11.5, '#eef2f5'); ell(c, 8, 4, 6.5, 5, '#fff'); ell(c, 13.5, 1.5, 2, 1.6, '#e58c93'); rr(c, 8.5, 7, 3, 4.4, 1, '#fff'); line(c, [[9, 4], [19, 2]], 'rgba(90,90,100,.5)', 0.7); line(c, [[9, 5], [19, 6]], 'rgba(90,90,100,.5)', 0.7); eye(c, 5, -3); },
  moose(c) { const a = '#d9c39c'; [[-1, 1], [1, 0.82]].forEach(([d, k]) => { c.save(); c.translate(d * 3, -10); c.scale(d * k, k); line(c, [[0, 0], [10, -8], [22, -10]], a, 5); poly(c, [[12, -7], [18, -24], [22, -14], [27, -26], [29, -13], [35, -20], [32, -4], [18, -4]], a); c.restore(); }); ell(c, -10, -6, 6, 3, '#5a4030', 0.5); ell(c, 0, -1, 11.5, 11, '#6a4c3a'); ell(c, 13, 6, 13, 8.5, '#7d5d47', 0.25); ell(c, 21, 6, 1.9, 1.5, '#2b1e18'); line(c, [[13, 12.5], [21, 11.5]], '#46322a', 1.6); eye(c, 5, -4, 1.9); ell(c, 4, 18, 3.2, 6, '#5a4030'); },
};
function limb(c, a, b, l1, l2, bend, w, col) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.1), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), an = Math.atan2(dy, dx) + bend * k;
  line(c, [a, [a[0] + Math.cos(an) * l1, a[1] + Math.sin(an) * l1], b], col, w);
}
/* pose: {mode:'ride|duck|air|grind|run|runair|leap|tumble', t, v, bal, trick, spin, tilt} */
function drawRider(c, kind, p) {
  const L = LOOK[kind], t = p.t, s = Math.sin; let hip, sh, hd, f1 = [-16, -17], f2 = [15, -17], h1, h2, board = true, rot = p.tilt || 0;
  c.save(); c.scale(L.s, L.s);
  if (p.mode === 'duck') { hip = [-11, -31]; sh = [9, -43]; hd = [22, -45]; h1 = [28, -26]; h2 = [-12, -52]; }
  else if (p.mode === 'air' || p.mode === 'leap') { hip = [-5, -42]; sh = [6, -66]; hd = [11, -80]; h1 = [31, -74 + s(t * 14) * 3]; h2 = [-20, -84 + s(t * 14 + 1) * 3]; }
  else if (p.mode === 'grind') { const w = (1 - p.bal) * s(t * 16) * 13; hip = [-3 - w * 0.3, -41]; sh = [2 + w * 0.6, -65]; hd = [5 + w, -80]; h1 = [31, -66 - w * 1.6]; h2 = [-28, -66 + w * 1.6]; }
  else if (p.mode === 'run' || p.mode === 'runair') {
    board = false; const q = t * (p.v || 450) * 0.033, a = p.mode === 'runair'; hip = [0, -34 - (a ? 0 : Math.abs(s(q)) * 3)]; sh = [8, -57]; hd = [14, -72];
    f1 = a ? [20, -14] : [Math.cos(q) * 19, -3 + Math.min(0, s(q)) * 13]; f2 = a ? [-20, -9] : [-Math.cos(q) * 19, -3 + Math.min(0, -s(q)) * 13]; h1 = [8 - Math.cos(q) * 19, -44]; h2 = [8 + Math.cos(q) * 19, -44];
  } else if (p.mode === 'tumble') { board = false; hip = [0, -28]; sh = [6, -50]; hd = [10, -64]; f1 = [-18 + s(t * 23) * 6, -6]; f2 = [20, -12 + s(t * 19) * 6]; h1 = [26, -62 + s(t * 21) * 8]; h2 = [-20, -56]; }
  else { const b = s(t * 6) * 1.4, push = p.push ? Math.max(0, s(t * 9)) : 0; hip = [-5, -45 + b]; sh = [4, -69 + b]; hd = [8, -84 + b]; h1 = [22, -58 + s(t * 5) * 3]; h2 = [-19, -57 - s(t * 5) * 3]; if (p.push) f1 = [-20 - push * 14, -17 + (1 - push) * 15]; }
  if (p.mode === 'tumble') { c.translate(0, -30); c.rotate(p.spin); c.translate(0, 34); }
  if (board) { c.save(); if (p.trick > 0) { c.translate(0, -8); c.rotate(p.trick * TAU); c.scale(1, Math.cos(p.trick * TAU * 2) * 0.85 + 0.15 || 0.1); c.translate(0, 12); } else if (rot) c.rotate(rot); drawBoard(c, kind, t * (p.v || 0) / 8); c.restore(); }
  if (rot && p.trick <= 0) c.rotate(rot); if (p.trick > 0) { f1 = [-13, -24]; f2 = [13, -24]; }
  // tails and scarf stream behind
  if (kind === 'fox') { c.save(); c.translate(hip[0] - 5, hip[1] + 2); c.rotate(-0.25 + s(t * 7) * 0.16); ell(c, -19, 0, 20, 8.5, '#e07a2f'); ell(c, -35, 0, 8, 6, '#fbe9d2'); c.restore(); }
  if (kind === 'hare') ell(c, hip[0] - 10, hip[1], 6, 5.5, '#fff'); if (kind === 'bear') ell(c, hip[0] - 14, hip[1], 5, 4.5, '#5d3f2c'); if (kind === 'moose') ell(c, hip[0] - 11, hip[1], 3, 5, '#46322a');
  const dk = col => rgb(mix(hex(col), [20, 20, 40], 0.22));
  limb(c, sh, h2, 15, 15, 1, L.w * 0.72, dk(L.arm)); ell(c, h2[0], h2[1], 3.8, 3.8, L.hand);
  limb(c, hip, f1, 17, 17.5, -1, L.w * 0.95, dk(L.leg)); ell(c, f1[0] + 3, f1[1] - 0.5, 7.5, 3.6, L.shoe);
  line(c, [hip, sh], L.body, L.w * 2 + (L.fat || 0) * 2); if (L.belly) line(c, [[hip[0] + 4, hip[1] - 1], [sh[0] + 4, sh[1] + 3]], L.belly, L.w * 1.05 + (L.fat || 0));
  limb(c, hip, f2, 17, 17.5, -1, L.w, L.leg); ell(c, f2[0] + 3, f2[1] - 0.5, 7.5, 3.6, L.shoe);
  if (kind === 'human') line(c, [[hip[0] + 1, hip[1] - 5], [sh[0] + 1, sh[1] + 3]], '#f4c542', 2.4);
  const sc = { human: '#f4c542', fox: '#3f7d58', bear: '#c23b3b', hare: '#4a78c2', moose: '#e2963a' }[kind], nx = sh[0] + 2, ny = sh[1] - 4;
  c.beginPath(); c.moveTo(nx - 6, ny); c.quadraticCurveTo(nx - 18, ny - 4 + s(t * 11) * 5, nx - 32, ny + s(t * 11 + 1) * 6); c.strokeStyle = sc; c.lineWidth = 6; c.lineCap = 'butt'; c.stroke(); line(c, [[nx - 6, ny], [nx + 7, ny + 1]], sc, 7);
  c.save(); c.translate(hd[0], hd[1]); if (p.mode === 'duck') c.rotate(0.15); HEAD[kind](c, t, p.mode === 'tumble'); c.restore();
  limb(c, [sh[0] + 1, sh[1] + 3], h1, 15, 15, p.mode === 'run' ? -1 : 1, L.w * 0.75, L.arm); ell(c, h1[0], h1[1], 4, 4, L.hand);
  c.restore();
}
function drawFace(c, kind, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); HEAD[kind](c, 0); c.restore(); }

/* ---------- obstacles ---------- */
const metal = (c, x1, y1, x2, y2, w) => { line(c, [[x1, y1], [x2, y2]], '#5e6a78', w); line(c, [[x1, y1 - w * 0.18], [x2, y2 - w * 0.18]], '#b9c6d4', w * 0.55); line(c, [[x1, y1 - w * 0.3], [x2, y2 - w * 0.3]], '#f2f7fb', w * 0.18); };
/* x is relative to the obstacle's left edge; ground at y=0. */
function drawObsBack(c, o, time) {
  const w = o.w, r = k => hash(o.seed + k);
  switch (o.type) {
    case 'snow': {
      ell(c, w / 2, 16, w / 2 + 14, 15, 'rgba(20,30,55,.25)');
      c.beginPath(); c.moveTo(-16, 20); c.bezierCurveTo(w * 0.18, 10, w * 0.2, -o.h * 1.1 - 10, w * 0.52, -o.h - 10); c.bezierCurveTo(w * 0.78, -o.h, w * 0.85, 8, w + 16, 20); c.quadraticCurveTo(w / 2, 34, -16, 20); const g = c.createLinearGradient(0, -o.h, 0, 26); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b4cbe4'); c.fillStyle = g; c.fill();
      for (let i = 0; i < 5; i++) ell(c, w * (0.2 + r(i) * 0.6), 4 + r(i + 9) * 16, 6 + r(i) * 9, 3 + r(i + 3) * 4, 'rgba(255,255,255,.9)'); line(c, [[w * 0.55, -o.h * 0.7], [w * 0.68, -o.h - 22]], '#6b4a33', 3); line(c, [[w * 0.62, -o.h * 0.9 - 4], [w * 0.7, -o.h - 6]], '#6b4a33', 2); break; }
    case 'rail': ell(c, w / 2, 14, w / 2 + 8, 9, 'rgba(15,20,35,.25)'); for (let x = 14; x < w; x += 150) { metal(c, x, -o.h - 6, x, -12, 6); line(c, [[x, -o.h - 6], [x, -o.h + 14]], '#7d8a98', 4); } line(c, [[w - 14, -o.h + 10], [w - 14, -10]], '#5e6a78', 5); metal(c, 0, -o.h - 7, w, -o.h - 7, 7); break;
    case 'high': { ell(c, w / 2, 14, w / 2 + 8, 8, 'rgba(15,20,35,.22)'); metal(c, 4, -166, 4, -16, 8); metal(c, w - 4, -166, w - 4, -16, 8); for (let x = 220; x < w - 90; x += 220) metal(c, x, -166, x, -16, 6); metal(c, 0, -160, w, -160, 8); break; }
    case 'gap': poly(c, [[-4, -40], [w + 6, -40], [w - 6, 68], [6, 68]], '#1a2233'); poly(c, [[-4, -40], [w + 6, -40], [w - 4, -22], [6, -22]], '#5b4a42'); { const g = c.createLinearGradient(0, -20, 0, 66); g.addColorStop(0, '#26344d'); g.addColorStop(1, '#5fa2c9'); poly(c, [[6, -22], [w - 4, -22], [w - 6, 66], [8, 66]], g); } for (let i = 0; i < 4; i++) ell(c, w * (0.2 + 0.2 * i), 30 + Math.sin(time * 2 + i) * 4 + i % 2 * 14, 13, 3, 'rgba(230,245,255,.55)'); for (let i = 0; i < 10; i++) { poly(c, [[-9, -40 + i * 11], [6 + r(i) * 9, -36 + i * 11], [-9, -29 + i * 11]], '#5d636e'); poly(c, [[w + 10, -40 + i * 11], [w - 5 - r(i + 20) * 9, -36 + i * 11], [w + 10, -29 + i * 11]], '#5d636e'); } break;
    case 'ice': { c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(30, -36, w - 60, -36, w, -4); c.bezierCurveTo(w - 20, 44, 60, 46, 0, 10); c.fillStyle = 'rgba(178,226,248,.93)'; c.fill(); c.strokeStyle = '#eefaff'; c.lineWidth = 3; c.stroke(); for (let i = 0; i < w / 60; i++) { const x = 50 + i * 60 + r(i) * 20, y = -10 + r(i + 5) * 34; line(c, [[x, y], [x + 34, y - 9]], 'rgba(255,255,255,.85)', 2.6); } break; }
    case 'ramp': ell(c, w / 2, 14, w / 2 + 8, 9, 'rgba(15,20,35,.25)'); { const e = []; for (let i = 0; i <= 10; i++) e.push([w * i / 10, -o.h * Math.pow(i / 10, 1.5)]); poly(c, [...e.map(p => [p[0], p[1] - 22]), ...e.slice().reverse().map(p => [p[0], p[1] + 22])], '#a97a4a'); for (let i = 1; i < 10; i++) line(c, [[e[i][0], e[i][1] - 21], [e[i][0], e[i][1] + 21]], '#7a5230', 2); poly(c, [...e.map(p => [p[0], p[1] + 22]), [w, 24], [0, 24]], '#6b4a30'); line(c, [[w - 4, -o.h + 24], [w - 4, 24]], '#8d6239', 7); poly(c, [[w * 0.3, 0], [w * 0.55, -9], [w * 0.5, -17], [w * 0.75, -16], [w * 0.62, 5], [w * 0.58, -3], [w * 0.33, 8]], '#ffd34d'); } break;
    case 'swing': { const px = o.cx - o.x, a = o.ang || 0, len = 250, bx = px + Math.sin(a) * len, by = -(CLEAR_H + 17 + len * (1 - Math.cos(a))); line(c, [[px - 210, 6], [px - 165, -338]], '#5b4030', 15); line(c, [[px + 210, 6], [px + 165, -338]], '#5b4030', 15); line(c, [[px - 190, -334], [px + 190, -334]], '#6b4a33', 17); line(c, [[px - 186, -342], [px + 186, -342]], '#fff', 7); ell(c, bx, 12, 62 - a * a * 20, 8, 'rgba(15,20,35,.28)'); line(c, [[px - 36, -330], [bx - 40, by]], '#d8c590', 3.5); line(c, [[px + 36, -330], [bx + 40, by]], '#d8c590', 3.5); c.save(); c.translate(bx, by); c.rotate(-a * 0.25); rr(c, -62, -17, 124, 34, 15, '#7b5437'); line(c, [[-44, -6], [30, -7]], '#5d3d27', 2.4); line(c, [[-20, 5], [44, 6]], '#5d3d27', 2.4); line(c, [[-50, -16], [50, -16]], '#fff', 6); ell(c, 57, 0, 9, 16, '#d9b27c'); ell(c, 57, 0, 5, 9, '#b98a55'); [-40, 40].forEach(x => line(c, [[x, -17], [x, 16]], '#d8c590', 4)); c.restore(); break; }
  }
}
function drawObsFront(c, o, time, th) {
  const w = o.w, r = k => hash(o.seed + k);
  switch (o.type) {
    case 'snow': c.beginPath(); c.moveTo(-14, 24); c.quadraticCurveTo(w * 0.2, 2, w * 0.45, 8); c.quadraticCurveTo(w * 0.8, 4, w + 14, 24); c.quadraticCurveTo(w / 2, 40, -14, 24); c.fillStyle = 'rgba(240,247,255,.95)'; c.fill(); break;
    case 'rail': metal(c, 0, -o.h + 13, w, -o.h + 13, 9); for (let x = 14; x < w; x += 150) metal(c, x, -o.h + 18, x, 22, 7); metal(c, w - 14, -o.h + 18, w - 14, 22, 7); break;
    case 'high': { metal(c, 4, -146, 4, 22, 9); metal(c, w - 4, -146, w - 4, 22, 9); metal(c, 0, -142, w, -142, 9); metal(c, 0, -CLEAR_H - 12, w, -CLEAR_H - 12, 10); metal(c, 0, -104, w, -104, 6); for (let x = 0; x < w - 10; x += 44) { poly(c, [[x + 2, -CLEAR_H - 17], [x + 16, -CLEAR_H - 17], [x + 8, -CLEAR_H - 7], [x - 6 < 0 ? 0 : x - 6, -CLEAR_H - 7]], '#f0b429'); } for (let x = 8; x < w; x += 15) poly(c, [[x - 3, -CLEAR_H - 7], [x + 3, -CLEAR_H - 7], [x, -CLEAR_H + 1 + r(x) * 6]], '#dff2ff'); line(c, [[2, -148], [w - 2, -148]], '#fff', 6); break; }
    case 'ball': { ell(c, 37, 16, 38, 9, 'rgba(15,25,50,.28)'); c.save(); c.translate(37, -22); c.rotate(o.rot); const g = c.createRadialGradient(0, 0, 6, 0, 0, 38); g.addColorStop(0, '#fff'); g.addColorStop(1, '#bcd3ea'); ell(c, 0, 0, 37, 36, g); for (let i = 0; i < 6; i++) ell(c, Math.cos(i * 1.05 + r(i)) * 23, Math.sin(i * 1.05 + r(i)) * 23, 6, 4, 'rgba(150,180,212,.6)', i); line(c, [[10, -12], [28, -28]], '#6b4a33', 3); ell(c, -14, 12, 6, 3, '#7aa04a', 0.8); c.restore(); break; }
    case 'icicle': { if (o.state < 3) { const sx = o.state === 1 ? Math.sin(time * 60) * 3 : 0; if (o.y > 200) { line(c, [[-150, -412], [40, -398], [150, -408]], '#5b4030', 13); line(c, [[-150, -420], [40, -406], [150, -416]], '#fff', 7); } shard(c, 17 + sx, -o.y - 10, 1); ell(c, 17, 10, 18, 5, `rgba(20,40,80,${o.state ? 0.45 : 0.15})`); } else { ell(c, 17, 12, 30, 7, 'rgba(20,40,80,.3)'); shard(c, 17, 6, 1); for (let i = 0; i < 5; i++) poly(c, [[-14 + i * 14, 18], [-8 + i * 14, 6 + r(i) * 6], [-3 + i * 14, 18]], '#e6f6ff'); } break; }
    case 'tunnel': drawTrunk(c, o, th); break;
  }
}
function shard(c, x, y, s) { poly(c, [[x - 20 * s, y - 66 * s], [x + 19 * s, y - 68 * s], [x + 9 * s, y - 26 * s], [x, y], [x - 9 * s, y - 28 * s]], '#a9dcf5', '#ecfaff', 2.5); poly(c, [[x - 11 * s, y - 62 * s], [x - 2 * s, y - 62 * s], [x, y - 14 * s]], 'rgba(255,255,255,.75)'); }
/* Stoat in winter white: long body, black tail tip. up=1 sitting tall, 0 running. face -1 looks at you. */
function drawStoat(c, up, t, face, s) {
  const f1 = '#fdfdfb', f2 = '#d9e2ec', ol = '#8fa0b5', w = Math.sin(t * 22);
  c.save(); c.scale(face * s, s); ell(c, 0, 3, 44 - up * 12, 8, 'rgba(12,18,36,.35)');
  const shape = (pts, wd) => { line(c, pts, ol, wd + 4); line(c, pts, f1, wd); };
  if (up > 0.5) {
    const b = Math.sin(t * 3) * 1.5, tx = -34 + Math.sin(t * 4) * 5; c.lineCap = 'round';
    for (const [col, k] of [[ol, 13], [f1, 9]]) { c.beginPath(); c.moveTo(-12, -4); c.quadraticCurveTo(-34, 2, tx, -22); c.strokeStyle = col; c.lineWidth = k; c.stroke(); } line(c, [[tx - 1, -17], [tx + 1, -31]], '#1c1c26', 10);
    ell(c, -3, -16, 19, 18, ol); ell(c, -3, -16, 17, 16, f1); shape([[-1, -20], [1, -44 + b], [4, -62 + b]], 23); line(c, [[6, -18], [8, -52 + b]], '#fff', 9); line(c, [[-9, -22], [-7, -48 + b]], f2, 6);
    line(c, [[4, -44 + b], [15, -38 + b + Math.sin(t * 6) * 2]], ol, 8); line(c, [[4, -44 + b], [15, -38 + b + Math.sin(t * 6) * 2]], f1, 5); ell(c, 9, -2, 10, 4.5, ol); ell(c, 9, -2.5, 8.5, 3.4, f1); c.translate(7, -73 + b);
  } else {
    const h = Math.abs(Math.sin(t * 11)) * 9; line(c, [[-34, -18], [-58, -24 - h]], ol, 11); line(c, [[-34, -18], [-58, -24 - h]], f1, 7); line(c, [[-56, -24 - h], [-72, -27 - h]], '#1c1c26', 9);
    for (const [x, k] of [[-28, w], [-20, -w], [24, -w], [32, w]]) { line(c, [[x, -14], [x + k * 9, 0]], ol, 9); line(c, [[x, -14], [x + k * 9, 0]], f1, 5.5); }
    c.lineCap = 'round'; for (const [col, k] of [[ol, 25], [f1, 21]]) { c.beginPath(); c.moveTo(-30, -17); c.quadraticCurveTo(0, -30 - h * 1.6, 32, -22); c.strokeStyle = col; c.lineWidth = k; c.stroke(); } c.translate(44, -31);
  }
  ell(c, -9, -9, 6, 6, ol); ell(c, -9, -9, 3.6, 3.6, '#f2b6b6'); ell(c, 4, -12, 6, 6, ol); ell(c, 4, -12, 3.6, 3.6, '#f2b6b6'); ell(c, 0, 0, 15.5, 12.5, ol); ell(c, 0, 0, 13.8, 11, f1); ell(c, 11, 3.5, 8.5, 6.5, ol); ell(c, 10.5, 3, 7.4, 5.4, f1); ell(c, 18, 1, 3, 2.5, '#c2576a'); ell(c, 5, -3, 3, 3.4, '#15151d'); ell(c, 6, -4.2, 1, 1, '#fff'); line(c, [[9, 7], [15, 6]], '#6b7688', 1.4); poly(c, [[12, 6.5], [14, 6.3], [13, 10]], '#fff', ol, 0.6); line(c, [[12, 4], [24, 8]], 'rgba(90,100,120,.6)', 0.8); line(c, [[12, 3], [25, 4]], 'rgba(90,100,120,.6)', 0.8);
  c.restore();
}
/* z -1..1 walks it from the far snowbank across the road to the near one */
function stoatAt(c, o, x, t) { const z = o.z, mv = Math.abs(o.dz) > 0.0004, y = z < 0 ? lerp(8, -56, -z) : lerp(8, 82, z); c.save(); c.translate(x, y); if (Math.abs(z) < 0.12) { c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 9); c.strokeStyle = '#ffd34d'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 4, 52, 13, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; } drawStoat(c, mv ? 0 : 1, t, Math.abs(z) > 0.9 && z < 0 ? 1 : -1, 1 + z * 0.13); c.restore(); }
/* Fallen spruce on stones: boards roll underneath, riders do not. */
function drawTrunk(c, o, th) {
  const w = o.w; c.fillStyle = 'rgba(12,16,30,.5)'; c.fillRect(6, -34, w - 12, 58);
  for (let x = 40; x < w - 20; x += 300) { ell(c, x, 10, 30, 21, '#6f7884'); ell(c, x - 5, 3, 20, 10, '#98a2ae'); }
  c.beginPath(); c.moveTo(4, -82); c.lineTo(w, -72); c.lineTo(w, -36); c.lineTo(4, -30); c.closePath(); const g = c.createLinearGradient(0, -82, 0, -30); g.addColorStop(0, '#8a6141'); g.addColorStop(1, '#4c3323'); c.fillStyle = g; c.fill();
  for (let i = 0; i < w / 48; i++) { const x = 20 + i * 48, y = -68 + hash(o.seed + i) * 28; line(c, [[x, y], [x + 26, y + 1]], 'rgba(40,24,14,.6)', 2.4); if (i % 4 === 2) { line(c, [[x, -40], [x + 16, -18]], '#4c3323', 6); poly(c, [[x + 4, -28], [x + 34, -20], [x + 12, -10]], '#2b5a4c'); } }
  c.beginPath(); c.moveTo(0, -76); for (let x = 0; x <= w; x += 24) c.lineTo(x, -86 + x / w * 10 + Math.sin(x * 0.06 + o.seed) * 3); c.lineTo(w, -66); for (let x = w; x >= 0; x -= 24) c.lineTo(x, -70 + x / w * 10 + Math.sin(x * 0.045 + o.seed) * 5); c.closePath(); c.fillStyle = rgb(th.snow); c.fill();
  ell(c, 4, -56, 15, 28, '#d9b27c'); c.strokeStyle = '#9c6f42'; c.lineWidth = 2; [0.7, 0.42, 0.16].forEach(k => { c.beginPath(); c.ellipse(4, -56, 15 * k, 28 * k, 0, 0, TAU); c.stroke(); });
}
/* Snowy walkway behind the road that carries the on-foot sections. */
function drawBank(c, o, th) {
  const a = -o.lead * 0.55, b = o.w + o.tail; const y = -BANK_H + 5;
  c.beginPath(); c.moveTo(a - 90, -34); c.quadraticCurveTo(a - 20, y + 4, a + 50, y); for (let x = a + 50; x < b; x += 40) c.lineTo(x, y + Math.sin((x + o.seed) * 0.03) * 2); c.lineTo(b, y); c.quadraticCurveTo(b + 14, -60, b + 26, -34); c.closePath(); const g = c.createLinearGradient(0, y, 0, -30); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, rgb(th.snow)); g.addColorStop(1, '#9db8d6'); c.fillStyle = g; c.fill();
  for (let x = a + 80; x < b - 40; x += 86) { ell(c, x, -58, 15, 13, '#7b5437'); ell(c, x, -58, 11, 9.5, '#d9b27c'); ell(c, x, -58, 5, 4, '#b98a55'); }
  line(c, [[a + 40, y + 2], [b - 4, y + 2]], 'rgba(130,165,205,.45)', 4);
  for (const k of o.bank) { const x = k.x - o.x, h = k.h, m = x + k.w / 2; ell(c, m, y + 5, k.w * 0.65, 6, 'rgba(60,90,130,.3)');
    if (k.kind === 0) { rr(c, x, y - h + 4, k.w, h + 2, 4, '#7b5437'); ell(c, m, y - h + 4, k.w / 2, 7, '#d9b27c'); ell(c, m, y - h + 4, k.w / 4, 3.5, '#b98a55'); }
    else if (k.kind === 1) { ell(c, m, y - h * 0.45, k.w / 2, h * 0.6, '#7b5437'); ell(c, x + k.w * 0.72, y - h * 0.45, k.w * 0.26, h * 0.52, '#d9b27c'); line(c, [[x + 8, y - h], [x + k.w - 20, y - h - 1]], '#fff', 6); }
    else { poly(c, [[x, y + 5], [x + 6, y - h * 0.7], [m - 4, y - h], [x + k.w - 4, y - h * 0.6], [x + k.w, y + 5]], '#7f8997'); poly(c, [[x + 5, y - h * 0.68], [m - 4, y - h - 3], [x + k.w - 4, y - h * 0.6], [m, y - h * 0.6]], '#fff'); } }
}
function drawAcorn(c, x, y, t) { c.save(); c.translate(x, y + Math.sin(t * 4 + x * 0.02) * 3); c.rotate(0.3); ell(c, 0, 3, 7, 9, '#d99a3f'); ell(c, -2, 2, 2, 4.5, '#f7cf85'); c.beginPath(); c.arc(0, -1, 8.6, Math.PI, TAU); c.fillStyle = '#6d4a24'; c.fill(); line(c, [[0, -9], [1, -13]], '#6d4a24', 2.4); c.restore(); }
function drawDiamond(c, x, y, s, t) { c.save(); c.translate(x, y); c.scale(s, s); poly(c, [[-12, -4], [-6, -12], [6, -12], [12, -4], [0, 13]], '#5fe0ff', '#fff', 1.6); poly(c, [[-12, -4], [-4, -4], [0, 13]], '#2bb4e6'); poly(c, [[4, -4], [12, -4], [0, 13]], '#38c5f2'); poly(c, [[-4, -4], [0, -12], [4, -4]], '#d4f8ff'); if (t !== undefined) { const q = Math.max(0, Math.sin(t * 3)) * 5; line(c, [[8 - q, -11], [8 + q, -11]], '#fff', 1.4); line(c, [[8, -11 - q], [8, -11 + q]], '#fff', 1.4); } c.restore(); }
function drawHeart(c, x, y, s, full) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-16, -3, -8, -13, 0, -5); c.bezierCurveTo(8, -13, 16, -3, 0, 9); c.fillStyle = full ? '#ff5564' : 'rgba(20,25,45,.45)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke(); c.restore(); }
function drawSave(c, s, time) {
  ell(c, 0, -34, 60, 12, '#e9f2fa'); line(c, [[34, -36], [34, -170]], '#6b4a33', 9); line(c, [[34, -168], [34, -176]], '#fff', 9);
  const f = Math.sin(time * 5) * 5, col = s.hit ? '#3fbf7f' : '#e2963a'; c.beginPath(); c.moveTo(38, -164); c.quadraticCurveTo(70, -172 + f, 104, -158 + f); c.lineTo(96, -142 + f); c.lineTo(104, -124 + f); c.quadraticCurveTo(70, -134 + f, 38, -122); c.closePath(); c.fillStyle = col; c.fill(); c.fillStyle = '#fff'; c.font = '800 17px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText(s.hit ? 'SAVED' : 'SAVE', 68, -138 + f * 0.6);
  line(c, [[-24, -38], [12, -46]], '#5b4030', 8); line(c, [[12, -38], [-24, -46]], '#6b4a33', 8);
  const k = s.hit ? 1 : 0.5; for (let i = 0; i < 3; i++) { const h = (44 - i * 12) * k * (1 + 0.18 * Math.sin(time * 13 + i * 2)); c.beginPath(); c.moveTo(-6 - 13 * k + i * 4, -44); c.quadraticCurveTo(-14 + i * 2, -44 - h * 0.5, -6 + Math.sin(time * 9 + i) * 3, -46 - h); c.quadraticCurveTo(6 - i * 2, -44 - h * 0.5, -6 + 13 * k - i * 4, -44); c.fillStyle = ['#ff7a2a', '#ffb52e', '#fff0a0'][i]; c.fill(); }
}
function drawArch(c, text, front) {
  const f = (x, y) => { line(c, [[x, y], [x + 4, y - 250]], '#5b4030', 17); line(c, [[x - 4, y - 4], [x, y - 246]], '#7b5a42', 5); };
  if (!front) f(-20, -34); else { f(20, 56); c.save(); c.translate(2, -236); c.rotate(0.02); rr(c, -120, -30, 240, 54, 9, '#8a5f3c'); rr(c, -114, -24, 228, 42, 6, '#a97a4a'); c.fillStyle = '#fff7e0'; c.font = '800 25px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText(text, 0, 6); line(c, [[-116, -31], [116, -31]], '#fff', 9); c.restore(); }
}
