'use strict';
/* World generation, rider physics and AI. No drawing in this file.
   Deterministic: the same seed and the same inputs per tick give the same race in every browser and in
   Node, so a server can run this file later. Rules: no Math.random, no Math.sin/cos/pow here (engines
   round them differently), fixed steps of TICK seconds, and nothing may depend on this.player. */
const TICK = 1 / 120;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const PI = Math.PI;
/* Sine from plain arithmetic: identical bits everywhere. */
function dsin(x) { x -= 2 * PI * Math.floor(x / (2 * PI) + 0.5); if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; const q = x * x; return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110))))); }
const dcos = x => dsin(x + PI / 2);

/* ---------- tuning ---------- */
const GRAV = 2300, JUMP_V = 790;
const HALF_AIR = JUMP_V / GRAV;            // seconds from take-off to apex
const STAND_H = 88, DUCK_H = 52, RAIL_H = 46, CLEAR_H = 60, BANK_H = 105;
const MAX_HEARTS = 3, SAVES_PER_LEVEL = 3, ACORNS_PER_HEART = 40;
const BALL_V = -160;
const PHONE = typeof window !== 'undefined' && !!window.PHONE;
const KN = PHONE ? { jump: 'JUMP', duck: 'DUCK', up: 'UP', brake: '◀ BRAKE', left: '◀', right: '▶', fire: 'THROW' } : { jump: 'SPACE', duck: 'S', up: 'W', brake: 'A', left: 'A', right: 'D', fire: 'Q' };

/* Five levels, each a longer trip (DURS: seconds), then endless infinity zones (level 6 and up). */
const LAST = 5, PX_PER_M = 40;
const SPEEDS = [345, 395, 450, 505, 560], DURS = [62, 120, 180, 215, 248], SAVES = [1, 3, 4, 5, 6];
const baseSpeed = n => n <= LAST ? SPEEDS[n - 1] : Math.min(440 + 24 * (n - LAST - 1), 760);
const levelDur = n => n <= LAST ? DURS[n - 1] : 60;
const savesIn = n => n <= LAST ? SAVES[n - 1] : 1;
const levelLen = n => Math.round(baseSpeed(n) * levelDur(n));
function levelStart(n) { let x = 0; for (let i = 1; i < n; i++) x += levelLen(i); return x; }

const LEVEL_NAMES = ['Pine Road', 'Pink Dusk Pass', 'Aurora Highway', 'Blizzard Ridge', 'Ember Dawn'];
const levelName = n => n > LAST ? 'Infinity zone ' + (n - LAST) : LEVEL_NAMES[n - 1];

/* What the player has to do for each obstacle (used for hints + help). */
const ACTION = { snow: KN.jump, gap: KN.jump, icicle: KN.jump, ball: KN.jump, stoat: KN.brake, rail: KN.jump, high: KN.duck, swing: KN.duck, tunnel: KN.up, climb: KN.up, hole: KN.jump, fort: KN.jump, ice: 'HANDS OFF', ramp: null, gate: KN.brake, thump: KN.brake };
/* Things you can only wait for: the great gate and the ice thumper. lift: 0 is down on the road, 1 is all the way up. */
const blocks = o => o.type === 'gate' || o.type === 'thump', GATE_UP = 185, THUMP_UP = 430;
function lift(o, time) {
  const c = time / o.per + o.ph, u = c - Math.floor(c), e = t => t * t * (3 - 2 * t);
  if (o.type === 'gate') return u < 0.58 ? 0 : u < 0.66 ? e((u - 0.58) / 0.08) : u < 0.94 ? 1 : 1 - e((u - 0.94) / 0.06);
  if (u < 0.42) return 0; if (u < 0.56) return e((u - 0.42) / 0.14); if (u < 0.96) return 1; const f = (u - 0.96) / 0.04; return 1 - f * f;
}
const shut = (o, time) => lift(o, time) * (o.type === 'gate' ? GATE_UP : THUMP_UP) < 100;
/* Would a rider at this distance and speed run into it? */
function shutMeets(o, d, v, time) { const a = (d - 20) / v, b = (d + (o.type === 'gate' ? 20 : o.w + 14)) / v; for (let t = Math.max(0, a - 0.1); t <= b + 0.12; t += 0.05) if (shut(o, time + t)) return true; return false; }
/* The stoat: sits in the road, darts to one side, comes back. z is -1 (far edge) .. 1 (near edge). */
function stoatZ(o, time) { const c = time / o.per + o.ph, k = Math.floor(c), u = c - k, side = k % 2 ? 1 : -1, e = t => t * t * (3 - 2 * t); return u < 0.36 ? 0 : u < 0.44 ? side * e((u - 0.36) / 0.08) : u < 0.9 ? side : side * (1 - e((u - 0.9) / 0.1)); }
const stoatBlocks = (o, time) => Math.abs(stoatZ(o, time)) < 0.55;
/* Would a rider at this distance and speed meet the stoat? */
function stoatMeets(o, d, v, time) { const a = (d - 62) / v, b = (d + 62) / v; for (let t = Math.max(0, a - 0.12); t <= b + 0.12; t += 0.05) if (stoatBlocks(o, time + t)) return true; return false; }

/* The stoat living in a Christmas tree: out of the branches for part of its cycle. */
const peekOut = (o, time) => { if (!o.peek) return 0; const u = (time / o.peek.per + o.peek.ph) % 1; return u < 0.4 ? Math.min(1, u / 0.06, (0.4 - u) / 0.06) : 0; };
/* Room to get past it if you start pulling now? */
const peekClear = (o, time) => { for (let t = 0; t < 0.95; t += 0.1) if (peekOut(o, time + t) > 0.5) return false; return true; };
const CLIMB_STEP = 34, SLIP = { tree: 16, pile: 9, ice: 52 };
const CLIMB_NAME = { tree: 'Christmas tree', pile: 'Log pile', ice: 'Ice wall' };
const TRICKS = [['flip', 'Kickflip', 40], ['spin', '360 spin', 50], ['grab', 'Board grab', 40], ['back', 'Backflip', 70]];

/* ---------- level generator (deterministic per level number) ---------- */
function genLevel(n, seed = 0) {
  const rnd = mulberry((n * 7919 + 13 + Math.imul(seed, 2654435761)) | 0), R = (a, b) => a + rnd() * (b - a);
  const x0 = levelStart(n), len = levelLen(n), v = baseSpeed(n), x1 = x0 + len;
  const obs = [], acorns = [], saves = [], packs = [];
  for (let i = 1; i <= savesIn(n); i++) saves.push({ x: Math.round(x0 + len * i / (savesIn(n) + 1)), idx: i, level: n });

  const queue = ({
    1: ['snow', 'high', 'snow', 'rail', 'hole', 'stoat', 'climb:tree', 'high', 'snow', 'rail', 'hole'],
    2: ['gap', 'climb:pile', 'tunnel', 'rail:perch', 'ramp', 'stoat', 'gap', 'hole', 'gate', 'high', 'climb:tree'],
    3: ['fort', 'icicle', 'ice', 'climb:peek', 'fort', 'rail:perch', 'gate', 'icicle', 'stoat', 'tunnel'],
    4: ['ball', 'ice', 'thump', 'climb:ice', 'swing', 'gate', 'sled', 'high', 'rail:perch', 'fort', 'climb:peek', 'ball', 'stoat'],
    5: ['sled', 'gap', '+gap', '+gap', 'ice', 'thump', 'climb:ice', 'swing', 'gate', 'rail:perch', 'high', '+snow'],
  }[n] || ['snow', 'thump', 'rail', 'gate']).slice();
  const pool = [['snow', 4], ['rail', 4], ['high', 3.5], ['stoat', 2.5], ['hole', 3], ['climb', 2.5]];
  if (n >= 2) pool.push(['tunnel', 1.8], ['ramp', 1.4], ['gap', 3]);
  if (n >= 3) pool.push(['ice', 3], ['icicle', 2.5], ['fort', 3]);
  if (n >= 4) pool.push(['ball', 2], ['sled', 2], ['swing', 2.2], ['thump', 2.4]);
  // short tight series: "+" means close behind the one before
  const COMBOS = [['snow', '+high'], ['high', '+snow'], ['hole', '+hole'], ['snow', '+snow', '+high'], ['gap', '+gap', '+gap'], ['high', '+gap'], ['hole', '+high', '+hole']];
  const total = pool.reduce((s, p) => s + p[1], 0);

  const line = (a, b, y, bank) => { for (let x = a; x <= b; x += 62) acorns.push({ x, y, bank: !!bank, got: 0 }); };
  const arc = (cx, h) => { for (let k = -2; k <= 2; k++) acorns.push({ x: cx + k * v * 0.13, y: h - k * k * 13, bank: false, got: 0 }); };

  let x = x0 + v * 4, last = '', tightBy = 0;
  while (true) {
    const p = (x - x0) / len, d = n > LAST ? Math.min(1, 0.45 + 0.08 * (n - LAST - 1 + p)) : (n - 1 + p) / 6.2;
    if (!queue.length && n >= 2 && rnd() < 0.1 + 0.25 * d) queue.push(...COMBOS[Math.floor(rnd() * (n > 2 ? COMBOS.length : 3))]);
    let raw = queue.shift(), type = raw, tight = false, sub = '';
    if (type) { if (type[0] === '+') { tight = true; type = type.slice(1); } [type, sub = ''] = type.split(':'); }
    else {
      do { let r = rnd() * total; for (const q of pool) { r -= q[1]; if (r <= 0) { type = q[0]; break; } } type = type || 'snow'; }
      while (type === last && (type === 'tunnel' || type === 'ramp' || type === 'ice' || type === 'climb' || type === 'thump' || rnd() < 0.6));
      raw = type;
    }
    const sled = type === 'sled'; if (sled) type = 'ball';
    const o = { type, x, w: 60, h: 50, ph: R(0, 6.28), seed: Math.floor(rnd() * 1e6) };
    let after = 0;
    if (tight && x > x0 + v * 5) x -= v * Math.max(0, tightBy - (type === 'high' ? 0.24 : 0));
    o.x = x;
    if (type === 'snow') { o.skin = Math.floor(rnd() * 3); o.w = R(90, 115) + 60 * d; o.h = R(42, 54) + 22 * d; if (rnd() < 0.5) arc(x + o.w / 2, 150); }
    else if (type === 'rail') {
      o.w = v * R(1.8 + d * 0.5, 2.7 + 2 * d); o.h = RAIL_H; line(x + v * 0.4, x + o.w - 60, RAIL_H + 34);
      if ((sub === 'perch' || n >= 2 && rnd() < 0.2 + 0.35 * d) && o.w > v * 1.7) { o.perch = Math.round(v * R(1.15, 1.35)); for (let k = acorns.length - 1; k >= 0; k--) if (Math.abs(acorns[k].x - x - o.perch) < v * 0.3) acorns.splice(k, 1); }
    }
    else if (type === 'climb') {
      const c = sub === 'peek' ? 'tree' : sub || (n < 3 ? ['tree', 'pile'] : ['tree', 'tree', 'pile', 'ice'])[Math.floor(rnd() * (n < 3 ? 2 : 4))];
      o.skin = c; o.w = { tree: 210, pile: 220, ice: 170 }[c]; o.h = Math.round({ tree: 215, pile: 150, ice: 175 }[c] + 75 * d); o.lead = v * 1.0; after = 0.75;
      if (sub === 'peek' || c === 'tree' && n >= 3 && rnd() < 0.55) o.peek = { y: Math.round(o.h * 0.62), per: R(2.2, 2.6), ph: rnd() };
      for (let k = 1; k < 5; k++) acorns.push({ x: x + o.w * (0.55 + k * 0.32), y: o.h + 40 - k * k * 7, bank: false, got: 0 });
    }
    else if (type === 'hole') { o.w = 64; o.h = 54; o.up = 0; if (rnd() < 0.4) arc(x + 32, 150); }
    else if (type === 'fort') { x += 420; o.x = x; o.w = 44; o.h = 44; o.fx = x; o.high = rnd() < 0.5; o.bx = x + 22; o.by = 100; o.vx = 0; o.state = 0; o.t = 0; o.rot = 0; }
    else if (type === 'high') { o.w = rnd() < 0.5 - 0.2 * d ? 44 : v * R(0.35, 0.6 + 0.6 * d); if (o.w > 120) line(x + 30, x + o.w - 20, 24); }
    else if (type === 'stoat') { x += v * 0.45; o.x = x; o.w = 84; o.h = 84; o.per = lerp(3.2, 2.7, d); o.ph = R(0, 2); o.bx = x + 42; o.vx = 0; o.z = 0; }
    else if (type === 'gate') { x += v * 0.8; o.x = x; o.w = 84; o.h = 330; o.per = 6.2; o.ph = rnd(); after = 0.9; line(x + 170, x + 170 + v * 0.7, 26); }
    else if (type === 'thump') { x += v * 0.6; o.x = x; o.w = 150; o.h = 130; o.per = lerp(3.8, 3.4, d); o.ph = rnd(); o.dn = true; after = 0.4; }
    else if (type === 'gap') { o.w = v * R(0.24, 0.3 + 0.1 * d); arc(x + o.w / 2, 150); }
    else if (type === 'ice') { o.w = v * R(0.9, 1.5); line(x + 80, x + o.w - 40, 24); after = 0.3; }
    else if (type === 'icicle') { o.w = 34; o.h = 58; o.state = 0; o.t = 0; o.y = 330; }
    else if (type === 'ball') { x += 360; o.x = x; o.w = 74; o.h = 66; o.bx = x + 37; o.vx = 0; o.rot = 0; o.sled = sled; }
    else if (type === 'swing') { o.w = 460; o.cx = x + 230; o.om = R(1.7, 2.1) + 0.5 * d; o.bx = o.cx; o.by = CLEAR_H; }
    else if (type === 'ramp') { o.w = 130; o.h = 44; for (let k = 0; k < 7; k++) { const t = 0.12 + k * 0.1; acorns.push({ x: x + o.w + t * v, y: 44 + 860 * t - GRAV / 2 * t * t + 30, bank: false, got: 0 }); } after = 1.1; }
    else if (type === 'tunnel') {
      o.w = v * R(3, 4 + 1.2 * d); o.h = 80; o.lead = v * 1.0; o.tail = v * 0.9; o.bank = [];
      let bx = x + v * 0.9;
      while (bx < x + o.w - v * 0.5) {
        const kind = Math.floor(rnd() * 3), w = kind === 1 ? 64 : 46;
        o.bank.push({ x: bx, w, h: R(26, 38) + 10 * d, kind });
        line(bx + v * 0.4, bx + v * 0.4 + 130, 30, true);
        bx += v * R(1.15, 1.5) * (1.15 - 0.2 * d);
      }
      after = 1.0;
    }
    // keep save points, the finish and the tunnel run-up clear
    const pre = type === 'tunnel' ? o.lead * 0.5 : 0;
    if (pre) { o.x += pre; o.bank.forEach(b => { b.x += pre; }); for (const a of acorns) if (a.bank && a.x > x && !a.sh) { a.x += pre; a.sh = 1; } }
    const end = o.x + o.w;
    const hit = saves.find(s => s.x > x - v * 1.3 && s.x < end + v * (1.2 + after));
    if (end + v * after > x1 - v * 3.5) { for (let i = acorns.length - 1; i >= 0; i--) if (acorns[i].x >= x - v * 0.3) acorns.splice(i, 1); break; }
    if (hit) {
      for (let i = acorns.length - 1; i >= 0; i--) if (acorns[i].x >= x - v * 0.3) acorns.splice(i, 1);
      queue.unshift(raw); tightBy = 0; x = hit.x + v * 1.4; continue;
    }
    obs.push(o); last = type;
    const gap = Math.max(0.9, lerp(1.85, 0.95, d) + R(-0.25, 0.4)) + after;
    tightBy = after || type === 'rail' ? 0 : Math.max(0, gap - 0.78);
    if (gap > 1.7 && rnd() < 0.5 && !after) line(end + v * 0.65, end + v * 0.65 + 190, 26);
    // a pile of ready snowballs now and then, where there is room to grab it
    if (!after && gap > 0.95 && x > x0 + v * 5 && (!packs.length || end - packs[packs.length - 1].x > v * 4)) packs.push({ x: end + v * Math.min(0.8, gap - 0.45), got: 0 });
    x = end + v * gap;
  }
  obs.sort((a, b) => a.x - b.x);
  return { n, x0, x1, v, obs, acorns, saves, packs };
}

/* ---------- riders ---------- */
const CAST = { human: 'Kid', fox: 'Repo', moose: 'Hirvi', hare: 'Pupu', bear: 'Otso', squirrel: 'Kurre', owl: 'Pöllö', elf: 'Tonttu' };
/* What each one is good at. Missing numbers mean 1 (or no). */
const TRAIT = {
  human: { regen: 1.6, txt: 'Energy comes back faster' }, fox: { draft: 1.8, txt: 'Strongest slipstream' }, moose: { up: 0.6, txt: 'Up again quickest after a fall' }, hare: { top: 1.025, drain: 1.3, txt: 'Fastest, but tires sooner' },
  bear: { heavy: 0.35, climb: 0.9, txt: 'Snowballs hardly slow it down' }, squirrel: { climb: 1.4, txt: 'Climbs like nothing' }, owl: { glide: 0.6, txt: 'Glides while you hold jump' }, elf: { balls: 2, txt: 'Starts every level with snowballs' },
};
const MAX_BALLS = 5, CAMP_COUNT = 6;      // CAMP_COUNT: seconds to get ready after a rest
/* How good the rivals are: speed over the road's own, growth per level, and how hard they chase or wait. */
const RIVAL = { base: 0.165, lv: 0.006, chase: 0.0002, wait: 0.0001, max: 1.34 };
const SLOTS = [{ lane: -17, pace: 0.022 }, { lane: -9, pace: -0.012 }, { lane: 10, pace: 0.034 }, { lane: 18, pace: 0.004 }];
const CUP = [10, 7, 5, 3, 1];             // Forest Cup points by finishing order
/* Rivals fill the free places: anyone the players did not pick. They stay the same for the whole run. */
function pickBots(taken, keep, rnd) {
  const need = 5 - taken.length; if (Array.isArray(keep) && keep.length === need && keep.every(k => CAST[k] && !taken.includes(k))) return keep;
  const l = Object.keys(CAST).filter(k => !taken.includes(k)); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.slice(0, need);
}
function makeRider(o) {
  return Object.assign({ x: 0, y: 0, vy: 0, v: 0, lane: 0, mode: 'road', depth: 0, duck: 0, place: 0, home: 0, rest: false, en: 1, tired: false, push: false, draft: false, grind: null, bal: 1, lean: 0, leanV: 0, gt: 0, climb: null, ch: 0, chT: 0, tapT: 0, tk: 0, auto: 0, assist: null, qbuf: null, wbuf: null, jbuf: 0,
    tumble: 0, inv: 0, leap: 0, leapT: 1, ghost: new Set(), plan: new Map(), ground: true, ice: false, ramp: null, trick: 0, tricks: 0, t: 0, slide: 0, spin: 0, iceT: 0, banish: false, vol: false, balls: 0, fireT: 0, splat: 0, spurt: 0 }, o);
}
const noInput = () => ({ jump: false, hold: false, duck: false, q: false, w: false, e: false, left: false, right: false, f: false, uni: true });
/* One player's buttons for one tick fit in a byte. */
const BITS = ['jump', 'hold', 'duck', 'w', 'e', 'left', 'right', 'f'];
const packInput = i => BITS.reduce((b, k, n) => b | (i[k] ? 1 << n : 0), 0);
function unpackInput(b) { const i = noInput(); BITS.forEach((k, n) => { i[k] = !!(b >> n & 1); }); return i; }

class World {
  /* o: { level, cp, seed, humans: [{ kind, name }], rivals: [kinds], me, ev }
     ev(name, data) receives everything the UI / audio cares about. me: which human sits at this screen. */
  constructor(o) {
    this.ev = o.ev || (() => {}); this.order = []; this.camp = null; this.shots = []; this.seed = o.seed | 0; this.rs = (this.seed * 31 + o.level * 7 + 5) | 0;
    this.levels = []; this.time = 0; this.level = o.level; this.cp = o.cp || 0; this.hitT = -9; this.addLevel(o.level);
    const L = this.levels[0], sx = this.cp ? L.saves[this.cp - 1].x : L.x0 + (o.level > 1 && o.level <= LAST ? 400 : 60), hs = o.humans || [{ kind: 'human' }], taken = hs.map(h => h.kind);
    L.saves.forEach(s => { s.hit = s.idx <= this.cp; });
    const more = [150, 70, 215, -55, 0];
    this.humans = hs.map((h, i) => makeRider({ kind: h.kind, name: h.name || 'You', x: sx + (i ? more[4 - i] : 0), lane: i ? SLOTS[4 - i].lane : 0, human: true }));
    this.bots = pickBots(taken, o.rivals, () => this.rnd()).map((k, i) => makeRider({ ...SLOTS[i], kind: k, name: CAST[k], x: sx + more[i] }));
    this.riders = [...this.humans, ...this.bots]; this.riders.forEach((r, i) => { r.i = i; r.bit = 1 << i; r.t = this.rnd() * 9; r.tr = TRAIT[r.kind]; }); this.ready();
    this.player = this.humans[o.me || 0];
    this.count = 2.4;
  }
  rnd() { let a = this.rs = (this.rs + 0x6D2B79F5) | 0, t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  ready() { this.shots = []; for (const r of this.riders) { r.en = 1; r.balls = Math.max(r.balls, r.tr.balls || 0); r.fireT = r.human ? 0 : 3 + this.rnd() * 4; r.spurt = (this.rnd() - 0.4) * 0.09; r.last = false; } }
  front() { let m = -1e9; for (const r of this.humans) if (r.x > m) m = r.x; return m; }
  back() { let m = 1e9; for (const r of this.humans) if (r.x < m) m = r.x; return m; }
  addLevel(n) { this.levels.push(genLevel(n, this.seed)); if (this.levels.length > 3) this.levels.shift(); }
  levelAt(x) { for (const L of this.levels) if (x < L.x1) return L; return this.levels[this.levels.length - 1]; }
  cur() { return this.levels.find(L => L.n === this.level); }
  rank(r) { if (r.place) return r.place; let n = 1 + this.order.length; for (const q of this.riders) if (q !== r && !q.place && (q.remote && q.ex || q.x) > r.x) n++; return n; }
  /* Rest area behind the finish line. Riders stop by the fire in the order they came; the winner stands furthest ahead. */
  arrive(r) { this.order.push(r); r.place = this.order.length; r.home = this.homeOf(r); this.ev('arrive', r); }
  homeOf(r) { return this.cur().x1 + 200 + (5 - r.place) * 88; }
  campStep(r, dt) {
    r.t += dt; r.climb = r.grind = r.assist = r.qbuf = r.wbuf = null; r.mode = 'road'; r.depth = Math.max(0, r.depth - dt / 0.28); r.duck = 0; r.trick = 0; r.ice = false; r.inv = 0; r.ramp = null;
    if (r.y > 0 || r.vy > 0) { r.vy -= GRAV * dt; r.y = Math.max(0, r.y + r.vy * dt); if (!r.y) r.vy = 0; } r.ground = r.y === 0;
    const d = r.home - r.x; r.v = Math.abs(d) < 3 ? 0 : clamp(d * 2.4, -260, 620); r.x += r.v * dt; r.rest = Math.abs(d) < 26 && r.ground;
  }
  leaveCamp() {
    for (const r of [...this.riders].sort((a, b) => b.x - a.x)) if (!r.place) { this.arrive(r); r.x = r.home; }
    for (const r of this.riders) { r.x = r.home; r.place = 0; r.rest = false; r.v = 0; r.y = r.vy = r.tumble = r.leap = r.depth = 0; r.mode = 'road'; r.climb = r.grind = r.wall = null; r.ground = true; r.ghost.clear(); r.plan.clear(); }
    this.order = []; this.camp = null; this.level++; this.cp = 0; this.count = CAMP_COUNT; this.ready();
  }
near(a, b) {
    const out = [];
    for (const L of this.levels) { if (L.x1 < a || L.x0 > b) continue; const l = L.obs; for (let i = 0; i < l.length; i++) { const o = l[i]; if (o.x - (o.lead || 0) < b && o.x + o.w + (o.tail || 0) > a) out.push(o); } }
    return out;
  }

  /* inputs[i] belongs to humans[i]; without one the computer plays that rider. */
  update(dt, inputs) {
    this.time += dt;
    if (this.count > 0) {
      const a = Math.ceil(this.count / 0.8); this.count = this.goAt ? this.goAt - this.time : this.count - dt; if (this.count <= 0) this.goAt = 0; const b = Math.ceil(this.count / 0.8);
      if (a !== b && b < 4) this.ev('count', Math.max(0, b));
      for (const r of this.riders) r.t += dt; return;
    }
    if (this.front() > this.levels[this.levels.length - 1].x1 - 7000) this.addLevel(this.levels[this.levels.length - 1].n + 1);
    this.moveObstacles(dt);
    for (const r of this.riders) {
      if (r.remote) { if (r.place) this.campStep(r, dt); else this.follow(r, dt); continue; }      // moved by another phone, see net.js
      const i = r.human && inputs && inputs[r.i] ? inputs[r.i] : this.think(r);
      if (r.human) this.energy(r, i, dt);
      if (r.place && r.tumble <= 0) this.campStep(r, dt); else this.step(r, i, dt);
      this.pickUp(r); if (r.fireT > 0) r.fireT -= dt; if (i.f && r.balls > 0) this.fire(r);
    }
    this.moveShots(dt);
    for (const L of this.levels) for (const s of L.saves) if (!s.hit && this.humans.some(h => h.x >= s.x)) { s.hit = true; this.cp = s.idx; this.ev('save', s); }
    if (this.level <= LAST) {
      const L = this.cur();
      for (const r of this.riders) {
        if (r.human && !r.last && r.x > L.x1 - L.v * 9) { r.last = true; this.ev('stretch', r); }
        if (this.net) { if (!r.remote && !r.place && !r.ft && r.x >= L.x1) { r.ft = this.time - (r.x - L.x1) / Math.max(200, r.v); this.ev('line', r); } }
        else if (!r.place && r.x >= L.x1) { if (r.leap > 0) { r.leap = 0; r.vy = 0; r.ground = false; } this.arrive(r); if (r.human) { if (!this.camp) this.camp = { n: this.level, t: 0 }; this.ev('finish', { n: this.level, place: r.place, r }); } }
      }
      if (this.camp && (this.camp.t += dt) > 13 && !this.net) for (const r of [...this.riders].sort((a, b) => b.x - a.x)) if (!r.place && (!r.human || this.camp.t > 45)) this.arrive(r);
    } else if (this.front() >= this.cur().x1) { const n = this.level; this.level++; this.cp = 0; this.ev('finish', { n, place: 0, r: null }); }
  }

  /* ---------- playing together: riders change hands ---------- */
  /* This phone starts to move a rider that another phone moved until now. */
  adopt(r) {
    const l = this.near(r.x - 60, r.x + 60); r.climb = r.climb ? l.find(o => o.type === 'climb') || null : null; r.grind = r.grind ? l.find(o => o.type === 'rail' && r.x < o.x + o.w) || null : null; r.wall = r.ramp = r.assist = r.qbuf = r.wbuf = null; r.trick = r.leap = r.slide = 0; r.snaps = null; r.ex = undefined;
    if (r.climb) { r.ch = r.chT = r.y; r.tapT = r.t; } else if (!r.grind) { r.ground = r.y <= 0; r.vy = 0; } if (r.tumble > 0) { r.tumble = 0.3; r.tumble0 = 1.1; } r.inv = 1; r.gt = 0; r.bal = 1; r.ghost.clear(); r.plan.clear();
    for (const o of this.near(r.x - 2000, r.x + 12)) if (o.type !== 'tunnel' && o !== r.climb && o !== r.grind && o.x < r.x + 12) r.ghost.add(o);
  }
  toBot(r) { if (!r.human) return; r.human = false; r.pace = r.pace || 0; this.humans = this.humans.filter(h => h !== r); this.bots.push(r); }
  toHuman(r) { if (r.human) return; r.human = true; this.bots = this.bots.filter(b => b !== r); this.humans.push(r); }
  moveTo(r, x) { r.x = x; r.y = r.vy = r.tumble = r.leap = 0; r.mode = 'road'; r.climb = r.grind = r.wall = null; r.ground = true; this.adopt(r); for (const o of this.near(x - 60, x + 20)) if (o.type === 'tunnel' && x > o.x - 20) r.mode = 'bank'; r.inv = 1.6; }

  /* Pushing burns energy; time, acorns, tricks and a rival's slipstream bring it back. */
  energy(P, i, dt) {
    P.draft = false; if (P.mode === 'road' && !P.climb && P.tumble <= 0) for (const b of this.riders) { const d = b.x - P.x; if (d > 20 && d < 240 && b.mode === 'road' && !b.climb && b.tumble <= 0) P.draft = true; }
    P.push = i.right && !P.tired && !P.grind && !P.climb && P.mode === 'road'; P.en = clamp(P.en + (P.push ? -0.36 * (P.tr.drain || 1) : 0.07 * (P.tr.regen || 1)) * dt + (P.draft ? 0.2 * dt : 0), 0, 1); if (P.en <= 0) P.tired = true; else if (P.en > 0.2) P.tired = false;
  }
  /* Everybody can collect the same acorn or snowball pile once; got is a bit per rider. */
  pickUp(P) {
    if (P.tumble > 0) return;
    for (const L of this.levels) {
      if (P.x < L.x0 - 100 || P.x > L.x1 + 100) continue;
      if (P.human) for (const a of L.acorns) {
        if (a.got & P.bit || Math.abs(a.x - P.x) > 34 || (P.mode === 'bank') !== a.bank) continue;
        const top = P.y + (P.duck > 0 ? DUCK_H : STAND_H) + 14;
        if (a.y > P.y - 16 && a.y < top) { a.got |= P.bit; P.en = Math.min(1, P.en + 0.09); this.ev('acorn', { a, r: P }); }
      }
      if (P.mode === 'road') for (const k of L.packs) if (!(k.got & P.bit) && Math.abs(k.x - P.x) < 34 && P.y < 60) { k.got |= P.bit; if (P.balls < MAX_BALLS) { P.balls = Math.min(MAX_BALLS, P.balls + (P.human ? 2 : 1)); this.ev('pack', P); } }
    }
  }

  /* ---------- snowballs between riders ---------- */
  /* Nearest rider ahead; with nobody ahead, the nearest one behind. */
  aim(r) { let t = null, d0 = 1200, b = null, d1 = 800; for (const q of this.riders) { if (q === r || q.place || q.mode !== 'road') continue; const d = q.x - r.x; if (d > 30 && d < d0) { d0 = d; t = q; } else if (d < -30 && -d < d1) { d1 = -d; b = q; } } return t || b; }
  fire(r) {
    if (r.fireT > 0 || r.tumble > 0 || r.place || r.climb || r.mode !== 'road') return;
    r.balls--; r.fireT = r.human ? 0.34 : 7 + this.rnd() * 7; this.launch(r, this.aim(r));
  }
  launch(r, t) {
    const dir = t && t.x < r.x ? -1 : 1; this.shots.push({ x: r.x + dir * 20, y: r.y + 52, lane: r.lane, v: Math.max(r.v, 200) + dir * 640, dir, by: r, to: t, t: 0 }); if (t && t.human) this.hitT = this.time; this.ev('fire', r);
  }
  moveShots(dt) {
    let n = 0;
    for (const s of this.shots) {
      s.t += dt; s.x += s.v * dt; s.y += (44 - s.y) * Math.min(1, dt * 5); if (s.to) s.lane += (s.to.lane - s.lane) * Math.min(1, dt * 6);
      let gone = s.t > 2.2;
      for (const q of this.riders) if (!gone && q !== s.by && !q.place && q.mode === 'road' && !(q.ice && q.human) && Math.abs(q.x - s.x) < 26 && q.y < 58 && q.tumble <= 0 && q.leap <= 0) { gone = true; if (q.inv <= 0 && !q.remote) this.splash(q, s.by); }
      if (!gone) this.shots[n++] = s; else for (const q of this.riders) q.plan.delete(s);
    }
    this.shots.length = n;
  }
  splash(q, by) {
    const h = q.tr.heavy || 1; q.splat = 1.0 * h; q.v *= 1 - 0.6 * h; q.push = false;
    if (q.grind && q.human) q.leanV += (q.lean < 0 ? -1.3 : 1.3) * h;
    this.ev('splat', { r: q, by });
  }

  moveObstacles(dt) {
    const fx = this.front(), bx = this.back();
    for (const o of this.near(bx - 3000, fx + 4000)) {
      if (o.type === 'stoat') { const z = stoatZ(o, this.time); o.dz = z - o.z; o.z = z; }
      else if (o.type === 'thump') { const q = shut(o, this.time); if (q && !o.dn) this.ev('slam', o); o.dn = q; }
      else if (o.type === 'swing') { const a = 0.7 * dsin(this.time * o.om + o.ph); o.ang = a; o.bx = o.cx + dsin(a) * 250; o.by = CLEAR_H + 250 * (1 - dcos(a)); }
      else if (o.type === 'ball') { if (o.x - fx < 1100) o.vx = o.sled ? BALL_V * 1.6 : BALL_V; if (o.bx < bx - 1500) o.vx = 0; o.bx += o.vx * dt; o.rot += o.vx * dt / 36; o.x = o.bx - o.w / 2; }
      else if (o.type === 'hole') { let on = false; for (const r of this.riders) { const d = o.x + 32 - r.x; if (d > -70 && d < Math.max(200, r.v * 0.85)) { on = true; break; } } o.up = clamp(o.up + (on ? dt / 0.16 : -dt / 0.3), 0, 1); }
      else if (o.type === 'fort' && o.state < 3) {
        if (o.state === 0) { const d = o.fx - fx; if (d > 0 && d < baseSpeed(this.level) * 1.25 + 330) { o.state = 1; o.t = 0; } }
        else if (o.state === 1) { if ((o.t += dt) > 0.42) { o.state = 2; o.vx = -300; o.t = 0; this.ev('throw', o); } }
        else { o.t += dt; const u = Math.min(1, o.t / 0.45); o.by = lerp(100, o.high ? 78 : 20, u) + dsin(u * PI) * 34; o.bx += o.vx * dt; o.rot -= dt * 9; o.x = o.bx - 22; if (o.bx < bx - 1400) o.state = 3; }
      }
      else if (o.type === 'icicle' && o.state < 3) {
        if (o.state === 0) { let m = 1e9; for (const r of this.riders) { const d = o.x - r.x; if (d > 0) m = Math.min(m, d); } if (m < baseSpeed(this.level) * 1.45) { o.state = 1; o.t = 0; } }
        else if (o.state === 1) { o.t += dt; if (o.t > 0.38) { o.state = 2; o.fv = 0; } }
        else { o.fv += 2600 * dt; o.y -= o.fv * dt; if (o.y <= 0) { o.y = 0; o.state = 3; this.ev('shard', o); } }
      }
    }
  }

  /* ---------- AI: used for the four bots and for the menu demo ---------- */
  think(r) {
    const i = noInput(); i.hold = true; if (r.human && r.ice) return i;
    const lv = this.level, fail = r.human ? 0 : clamp(0.1 - lv * 0.006, 0.05, 0.1);
    if (r.climb) { if (r.t - r.tapT > (r.human ? 0.13 : 0.21 - Math.min(0.05, lv * 0.006) + 0.03 * dsin(r.lane)) && !(r.climb.peek && r.ch < r.climb.peek.y - 92 && r.ch + CLIMB_STEP * 1.5 > r.climb.peek.y - 92 && !peekClear(r.climb, this.time))) i.w = true; return i; }
    if (r.grind) { const o = r.grind, k = r.lean + r.leanV * 0.28; if (k > 0.1) i.left = true; else if (k < -0.1) i.right = true; if (o.perch) { const d = o.x + o.perch - r.x; if (d > 0 && d < r.v * 0.29) i.jump = true; } return i; }
    // bots throw at whoever is in front, but leave people alone in level 1 and give them time to recover
    if (!r.human && r.balls > 0 && r.fireT <= 0) { const t = this.aim(r); if (t && t.x > r.x + 220 && t.x < r.x + 950 && t.y < 40 && !t.ice && (!t.human || lv > 1 && this.time - this.hitT > Math.max(5, 10 - lv * 0.7))) i.f = true; else r.fireT = 0.4; }
    for (const s of this.shots) if (s.by !== r) { const d = (r.x - s.x) * s.dir; if (d > 0 && d < Math.abs(s.v - r.v) * 0.24) { if (!r.plan.has(s)) r.plan.set(s, this.rnd() < (r.human ? 0 : 0.62)); if (!r.plan.get(s)) i.jump = true; } }
    const jumpAt = (cx, vx) => cx - r.x > 0 && cx - r.x <= (r.v - vx) * (HALF_AIR + 0.02);
    for (const o of this.near(r.x - 500, r.x + 900)) {
      if (r.ghost.has(o)) { if (o.type !== 'tunnel') continue; }
      if (!r.plan.has(o)) r.plan.set(o, this.rnd() < fail);
      if (r.plan.get(o) && r.mode === 'road') continue;
      const d = o.x - r.x, end = o.x + o.w - r.x;
      switch (o.type) {
        case 'snow': case 'gap': case 'icicle': if (jumpAt(o.x + o.w / 2, 0)) i.jump = true; break;
        case 'hole': if (jumpAt(o.x + 32, 0)) i.jump = true; break;
        case 'climb': if (d > 0 && d < r.v * 0.6) i.w = true; break;
        case 'fort': if (o.state === 2) { if (o.high) { const q = o.bx - r.x; if (q > -50 && q < (r.v + 300) * 0.22) i.duck = true; } else if (jumpAt(o.bx, o.vx)) i.jump = true; } break;
        case 'stoat': { const d2 = o.bx - r.x; if (d2 > -60 && d2 < r.v * 1.5 + 60 && stoatMeets(o, d2, Math.max(40, r.v), this.time)) i.left = true; break; }
        case 'gate': case 'thump': if (d > 0 && d < r.v * 1.1 + 90 && shutMeets(o, d, clamp(r.v, 220, 900), this.time)) i.left = true; break;
        case 'ball': if (jumpAt(o.bx, o.vx)) i.jump = true; break;
        case 'rail': if (d > 0 && d < r.v * 0.42) i.q = true; break;
        case 'high': if (d < 70 + r.v * 0.08 && end > -24) i.duck = true; break;
        case 'swing': if (d < 40 && end > -10) i.duck = true; break;
        case 'tunnel':
          if (r.mode === 'road') { if (d > 0 && d < r.v * 0.6) i.w = true; }
          else { for (const b of o.bank) if (!r.ghost.has(b) && jumpAt(b.x + b.w / 2, 0)) i.jump = true; if (end < -25) i.w = true; }
      }
    }
    return i;
  }

  targetSpeed(r, i) {
    const base = this.levelAt(r.x).v * (r.tr.top || 1) * (r.splat > 0 ? 0.6 : 1);
    if (r.human) return r.grind ? base * 1.04 : base * ((r.ice ? 1.12 : i.left ? 0.12 : r.push ? 1.2 : 1) + (r.draft && !i.left ? 0.07 * (r.tr.draft || 1) : 0));
    let mid = 0; for (const h of this.humans) mid += h.x / this.humans.length;
    const d = mid - r.x, lv = Math.min(this.level, 8), L = this.levelAt(r.x), end = r.x > L.x1 - L.v * 9 ? r.spurt : 0;
    return base * clamp(1 + RIVAL.base + r.pace + (lv - 1) * RIVAL.lv + d * (d > 0 ? RIVAL.chase : RIVAL.wait) + 0.025 * dsin(r.t * 0.35 + r.lane) + end, 0.86, RIVAL.max) * (this.camp ? 1.25 : 1) * (i.left ? 0.15 : 1);
  }

  crash(r, o, why, slideTo) {
    if (r.inv > 0 || r.leap > 0 || r.tumble > 0) return;
    r.tumble = r.tumble0 = 1.1 * (r.tr.up || 1); r.grind = null; r.assist = null; r.qbuf = null; r.wbuf = null; r.duck = 0; r.trick = 0; r.vy = 260; r.ground = false; r.ramp = null;
    r.v0 = r.v; r.wall = o && o.type === 'climb' ? o : null; if (o && !r.wall) r.ghost.add(o);
    r.slide = slideTo ? Math.max(0, slideTo - r.x) : 0;
    this.ev('crash', { r, why });
  }

  /* Touched something on the ice: a long spin, then back where you came from (the game decides how far). */
  touchedIce(r) { r.banish = true; r.tumble = r.tumble0 = 2; r.assist = r.qbuf = r.wbuf = r.ramp = r.wall = null; r.duck = r.trick = r.slide = 0; r.v0 = r.v; r.vy = 330; r.ground = false; r.iceT = 0; this.ev('banish', r); }

  /* Diamond leap: stretch the flight until the landing spot is clear. */
  startLeap(r) {
    const v = this.levelAt(r.x).v * 2.15; let T = 1.7;
    const bad = lx => { for (const o of this.near(lx - 700, lx + 700)) { if (o.type === 'ramp' || o.type === 'ice') continue; const m = o.type === 'ball' ? 330 : 0; if (lx > o.x - m - v * 0.36 && lx < o.x + o.w + (o.tail || 0) + 50) return true; } return false; };
    while (bad(r.x + v * T) && T < 7) T += 0.05;
    r.leap = r.leapT = T; r.leapV = v; r.leapY = r.y; r.grind = null; r.assist = r.qbuf = r.wbuf = null; r.duck = 0; r.ground = false; r.ramp = null; r.trick = 0;
    this.ev('leap', r);
  }

  grab(r, o) { r.climb = o; r.ch = r.chT = 0; r.wbuf = null; r.v = 0; r.vy = 0; r.y = 0; r.ground = false; r.duck = 0; r.trick = 0; r.jbuf = 0; r.x = o.x - 6; r.tapT = r.t; this.ev('grab', r); }
  /* Every UP press is one pull; you slip while you rest, and the tree may be inhabited. */
  climbing(r, i, dt) {
    const o = r.climb;
    if (i.w || i.jump) { r.chT = Math.min(o.h, r.chT + CLIMB_STEP * (r.tr.climb || 1)); r.tapT = r.t; this.ev('pull', r); }
    else if (r.t - r.tapT > 0.25) r.chT = Math.max(0, r.chT - SLIP[o.skin] * dt);
    if (o.peek && peekOut(o, this.time) > 0.55 && r.ch > o.peek.y - 92 && r.ch < o.peek.y - 6 && r.chT > r.ch) { r.chT = Math.max(0, r.ch - 95); r.tapT = r.t + 0.25; this.ev('bonk', r); }
    r.ch += clamp(r.chT - r.ch, -520 * dt, 330 * (r.tr.climb || 1) * dt); r.y = r.ch; r.v = 0;
    r.x = o.x - 6 + (o.skin === 'ice' ? 8 : o.w * 0.42 * r.ch / o.h);
    if (r.ch >= o.h - 1) { r.climb = null; r.y = o.h; r.vy = 420; r.v = this.levelAt(r.x).v * 1.15; r.ground = false; r.cut = false; r.auto = 0; r.trickN = 0; r.over = o; this.cleared(r, o); if (this.rnd() < 0.7) this.trick(r); this.ev('top', r); }
  }
  trick(r, vol) { if (r.trick > 0) return; r.vol = !!vol; r.trick = r.trick0 = 0.46; r.tk = Math.floor(this.rnd() * TRICKS.length); }

  step(r, i, dt) {
    r.t += dt; if (r.inv > 0) r.inv -= dt; if (r.splat > 0) r.splat -= dt;
    const goal = r.mode === 'bank' ? 1 : 0; r.depth += clamp(goal - r.depth, -dt / 0.28, dt / 0.28);

    if (r.tumble > 0) {
      const k = dt / r.tumble0; r.tumble -= dt; r.spin += dt * 9;
      if (r.wall) { r.v = 0; r.x -= 70 * k; } else r.v = r.slide ? 0 : Math.max(60, r.v - 700 * dt); r.x += r.v * dt + r.slide * k;
      r.vy -= GRAV * dt; r.y = Math.max(0, r.y + r.vy * dt); if (r.y === 0) r.vy = 0;
      if (r.tumble <= 0) {
        r.inv = 1.6; r.v = Math.max(r.v, this.levelAt(r.x).v * 0.45); r.y = 0; r.vy = 0; r.ground = true; r.slide = 0; r.spin = 0; r.jbuf = 0;
        // knocked down at a road block: scramble up on to the bank
        for (const o of this.near(r.x - 50, r.x + 50)) if (o.type === 'tunnel' && r.mode === 'road' && r.x > o.x - 40 && r.x < o.x + o.w) r.mode = 'bank';
        if (r.wall) { this.grab(r, r.wall); r.wall = null; }
        this.ev('up', r); if (r.banish) { r.banish = false; this.ev('sent', r); }
      }
      return;
    }
    if (r.leap > 0) {
      r.leap -= dt; const p = 1 - Math.max(0, r.leap) / r.leapT; r.v = r.leapV; r.x += r.v * dt;
      r.y = r.leapY * (1 - p) + 4 * 215 * p * (1 - p);
      for (const o of this.near(r.x - 100, r.x + 40)) if (o.x < r.x + 30) r.ghost.add(o);
      if (r.leap <= 0) { r.y = 0; r.vy = 0; r.ground = true; r.inv = 0.9; r.v = this.levelAt(r.x).v * 1.35; this.ev('land', r); }
      return;
    }
    if (r.climb) { this.climbing(r, i, dt); return; }
    // hands off on the ice: a moment to let go of everything, after that any button is one too many
    const onIce = r.ice && r.human; if (onIce) { r.iceT += dt; if (r.iceT > 0.4 && r.inv <= 0 && (i.jump || i.q || i.duck || i.w || i.e || i.left || i.right || i.f)) { this.touchedIce(r); return; } i = noInput(); } else r.iceT = 0;
    if (i.e && r.mode === 'road' && r.depth === 0 && r.human && r.diamonds > 0) { r.diamonds--; this.startLeap(r); return; }

    let tv = this.targetSpeed(r, i);
    // braking in front of a gate or a thumper is a full stop, everywhere else you keep rolling a little
    if (i.left && r.mode === 'road') for (const o of this.near(r.x, r.x + 260)) if (blocks(o) && o.x > r.x && !r.ghost.has(o) && shut(o, this.time)) tv = r.x < o.x - 150 ? tv : 0;
    r.v += clamp(tv - r.v, -(i.left ? 1000 : 420) * dt, 460 * dt);
    const px = r.x; r.x += r.v * dt;
    const bank = r.mode === 'bank';

    let railAhead = null;
    if (!bank) for (const o of this.near(r.x, r.x + r.v)) if (o.type === 'rail' && o.x > r.x && !r.ghost.has(o)) railAhead = o;
    if (i.uni && i.jump && !bank) {
      if (r.ground && railAhead && railAhead.x - r.x < r.v * 0.95 || !r.ground && !r.grind && !(r.vy < 0 && r.y < 55)) { i.jump = false; i.q = true; }
    }
    // --- duck / jump ---
    if (i.duck && !r.grind && !bank) r.duck = Math.max(r.duck, 0.4); else if (r.duck > 0) r.duck -= dt; 
    if (i.duck && r.duck > 0) r.duck = Math.max(r.duck, 0.08);
    if (i.jump) r.jbuf = 0.13; else if (r.jbuf > 0) r.jbuf -= dt;
    if (r.jbuf > 0 && (r.ground || r.grind)) {
      r.jbuf = 0;
      if (r.ice && r.inv <= 0 && !bank) { this.crash(r, null, 'Slipped on the ice!'); return; }
      r.cut = !r.grind; r.hopRail = r.grind; r.vy = r.grind ? 640 : JUMP_V; r.ground = false; r.grind = null; r.ramp = null; r.duck = 0; r.auto = !r.hopRail && this.rnd() < 0.4 ? 0.1 : 0; r.trickN = 0; this.ev('jump', r);
    }
    if (r.cut && !i.hold && r.vy > 330) { r.vy = 330; r.cut = false; }

    // --- Q: hop on rail, re-balance, or flip trick in the air ---
    if (i.q && !bank) {
      if (railAhead && r.ground) r.qbuf = railAhead;
      else if (!r.ground && r.trick <= 0 && !(railAhead && railAhead.x - r.x < r.v * 0.4)) this.trick(r, r.human);
    }
    // now and then a jump turns into a trick by itself
    if (r.auto > 0 && (r.auto -= dt) <= 0 && !r.ground && !r.grind && r.vy > 200) this.trick(r);
    if (r.qbuf && r.ground && r.qbuf.x - r.x < r.v * 0.6) { const T = Math.max(0.475, (r.qbuf.x - r.x + 30) / r.v); r.assist = r.qbuf; r.qbuf = null; r.vy = RAIL_H / T + GRAV * T / 2; r.ground = false; r.cut = false; r.duck = 0; r.trickN = 0; this.ev('hop', r); }
    if (r.trick > 0 && (r.trick -= dt) <= 0) { r.trickN = (r.trickN || 0) + 1; if (r.human) r.en = Math.min(1, r.en + (r.vol ? 0.18 : 0.06)); this.ev('trick', r); }

    if (i.w && !bank) for (const o of this.near(r.x, r.x + r.v)) if (o.type === 'climb' && !r.ghost.has(o) && o.x > r.x) r.wbuf = o;

    // --- W: leave the board / get back on it ---
    for (const o of this.near(r.x - 20, r.x + 20)) if (o.type === 'tunnel') {
      if (!bank && r.x < o.x && r.x > o.x - o.lead && (i.w || r.wbuf === o)) {
        r.wbuf = null; r.mode = 'bank'; r.y = 0; r.vy = 0; r.ground = true; r.duck = 0; r.trick = 0; this.ev('bail', r); return;
      }
      if (bank) {
        const e = o.x + o.w;
        if (i.w && r.x > e - r.v * 0.3) r.wbuf = o;
        if (r.wbuf === o && r.x > e + 12) { r.wbuf = null; r.mode = 'road'; r.y = 0; r.vy = 0; r.ground = true; r.inv = Math.max(r.inv, 0.3); this.ev('back', r); this.cleared(r, o); return; }
        if (r.x > e + o.tail - 10) { r.mode = 'road'; r.inv = 0; this.crash(r, o, `Missed the board! Press ${KN.up} to hop back`); return; }
      }
    }

    // --- vertical motion ---
    const py = r.y;
    if (!r.ground && !r.grind) {
      r.vy -= GRAV * dt * (i.duck && r.vy < 0 ? 1.5 : r.tr.glide && r.human && r.vy < 0 && i.hold ? r.tr.glide : 1); r.y += r.vy * dt;
      if (r.y <= 0) { r.y = 0; r.vy = 0; r.ground = true; r.assist = null; if (r.trick > 0 && r.vol) { r.v *= 0.75; this.ev('sketchy', r); } r.trick = 0; this.ev('land', r); }
    }
    if (r.grind) {
      const o = r.grind; r.y = o.h; r.gt += dt;
      if (r.human) {
        // an upside-down pendulum that gets twitchier the longer the ride lasts
        const k = Math.min(4.6, 1.3 + 0.12 * Math.min(8, this.level) + 0.5 * r.gt), push = (i.left ? -1 : 0) + (i.right ? 1 : 0);
        r.leanV += (k * r.lean + push * 6.5 + (0.35 + 0.22 * r.gt) * dsin(r.gt * 3.1 + o.ph) - 1.6 * r.leanV) * dt; r.lean += r.leanV * dt; r.bal = 1 - Math.abs(r.lean);
      } else { r.lean = 0.4 * dsin(r.t * 3); r.bal = 1 - Math.abs(r.lean); }
      if (r.x > o.x + o.w) { r.grind = null; r.ground = false; r.vy = 120; this.cleared(r, o); }
      else if (r.bal <= 0) { this.crash(r, o, `Lost balance! Steer back to the middle with ${KN.left} ${KN.right}`); return; }
      else if (o.perch && Math.abs(r.x - o.x - o.perch) < 24) { this.crash(r, o, `Stoat on the rail! Hop over it with ${KN.jump}`); return; }
    }

    // --- obstacles ---
    r.ice = false;
    const H = r.duck > 0 ? DUCK_H : STAND_H;
    if (bank) {
      for (const o of this.near(r.x - 100, r.x + 100)) if (o.type === 'tunnel') for (const b of o.bank) {
        if (r.ghost.has(b)) continue;
        if (r.x + 10 > b.x && r.x - 10 < b.x + b.w && r.y < b.h * 0.8) { if (r.inv > 0) r.ghost.add(b); else { this.crash(r, b, `Tripped! ${KN.jump} works on foot too`); return; } }
        else if (r.x - 12 > b.x + b.w) this.cleared(r, b);
      }
      return;
    }
    for (const o of this.near(r.x - 460, r.x + 80)) {
      const end = o.x + o.w, inX = r.x + 12 > o.x && r.x - 12 < end;
      // just been up from a fall: stay low under a high rail, and rivals get back on a rail, instead of going through
      if (r.ghost.has(o)) { if (inX && !bank && o.type === 'high') r.duck = Math.max(r.duck, 0.1); else if (inX && !bank && !r.human && o.type === 'rail' && r.ground && r.x < end - 60) this.mount(r, o); continue; }
      if (onIce && o.type !== 'ice') continue;      // nothing else can hurt you while you keep still
      if (blocks(o)) {
        if (shut(o, this.time) && r.x + 14 > o.x) {
          if (r.x < o.x + 18) { // in front of it: a slow rider just stops, a fast one bounces back and waits again
            r.x = o.x - 14; if (r.inv > 0 || r.v < 200) { r.v = 0; continue; }
            this.crash(r, null, `${o.type === 'gate' ? 'The gate is shut' : 'Ice thumper'}! ${PHONE ? 'BRAKE' : 'Brake with A'}, wait, then go`); r.slide = -80; return;
          }
          if (o.type === 'thump' && r.x - 10 < end && r.inv <= 0) { this.crash(r, o, 'Thumped! Go right after it lifts', end + 34); return; }
        }
        if (r.x - 14 > end) this.cleared(r, o); continue;
      }
      let hit = false, why = '', slide = 0;
      switch (o.type) {
        case 'snow': { const q = (r.x - o.x - o.w / 2) / (o.w / 2 + 6); hit = Math.abs(q) < 1 && r.y < o.h * (1 - q * q) * 0.72; why = `Snow pile! Jump with ${KN.jump}`; break; }
        case 'rail':
          if (inX && r.grind !== o) {
            if (r.vy <= 0 && r.y <= o.h && (py >= o.h - 12 || r.assist === o)) { r.grind = o; r.y = o.h; r.vy = 0; if (r.hopRail !== o) { r.gt = 0; r.lean = 0; r.leanV = (o.seed % 2 ? 1 : -1) * 0.45; r.bal = 1; } else r.leanV *= 0.5; r.hopRail = null; r.ground = false; r.assist = null; r.trick = 0; r.duck = 0; this.ev('grind', r); }
            else if (o.perch && Math.abs(r.x - o.x - o.perch) < 24 && r.y < o.h + 28 && r.y > o.h) { hit = true; why = `Stoat on the rail! Hop over it with ${KN.jump}`; }
            else if (r.y < o.h - 12 && r.assist !== o) { hit = true; why = `Hit the rail! Hop on with ${KN.jump}`; }
          } break;
        case 'high': hit = inX && r.y + H > CLEAR_H; why = `High rail! Duck with ${KN.duck}`; break;
        case 'stoat': hit = Math.abs(r.x - o.bx) < 46 && stoatBlocks(o, this.time) && r.y < 170; why = PHONE ? 'Stoat! BRAKE, wait for room, then go' : 'Stoat! Brake with A, wait for room, then go'; break;
        case 'ball': { const q = Math.abs(r.x - o.bx); hit = q < 40 && r.y < 58 - q * 0.6; why = `${o.sled ? 'Stoat on a sled' : 'Snowball'}! Jump with ${KN.jump}`; break; }
        case 'swing': hit = Math.abs(r.x - o.bx) < 66 && r.y + H > o.by && r.y < o.by + 40; why = `Swinging log! Duck with ${KN.duck}`; break;
        case 'climb':
          if (!bank && r.x > o.x - 14 && r.x < end) { if (r.wbuf === o || i.w || r.inv > 0) { this.grab(r, o); return; } hit = true; why = `${CLIMB_NAME[o.skin]}! Press ${KN.up} to grab on, keep pressing to climb`; } break;
        case 'hole': hit = o.up > 0.4 && Math.abs(r.x - o.x - 32) < 34 && r.y < 50 * o.up; why = `Stoat in a burrow! Jump with ${KN.jump}`; break;
        case 'fort': hit = o.state === 2 && Math.abs(r.x - o.bx) < 28 && r.y < o.by + 18 && r.y + H > o.by - 18; why = o.high ? `High snowball! Duck with ${KN.duck}` : `Low snowball! Jump with ${KN.jump}`; break;
        case 'icicle': hit = o.state >= 2 && inX && r.y < o.y + o.h * 0.8 && r.y + H > o.y; why = 'Icicle! Jump over it'; break;
        case 'gap': hit = r.ground && r.x > o.x + 10 && r.x < end - 10; slide = end + 34; why = `Broken road! Jump with ${KN.jump}`; break;
        case 'tunnel': hit = r.x + 6 > o.x && r.x < end; why = `Fallen tree! Press ${KN.up} to run on the bank`; break;
        case 'ice': if (r.ground && r.x > o.x && r.x < end) r.ice = true; break;
        case 'ramp':
          if (r.x > o.x && r.x <= end) { const u = (r.x - o.x) / o.w, s = o.h * u * Math.sqrt(u); if (r.ground || r.y <= s) { r.y = s; r.vy = 0; r.ground = true; r.ramp = o; } }
          else if (r.ramp === o && px <= end) { r.ramp = null; r.ground = false; r.vy = 860; r.cut = false; r.auto = this.rnd() < 0.8 ? 0.12 : 0; r.trickN = 0; this.ev('kick', r); }
      }
      if (hit) { if (r.inv > 0 && o.type === 'tunnel') { r.mode = 'bank'; r.y = 0; r.vy = 0; r.ground = true; r.duck = 0; r.trick = 0; r.assist = r.qbuf = null; this.ev('bail', r); return; } if (r.inv > 0) { r.ghost.add(o); if (!r.human && !slide) this.dodge(r, o); if (slide) r.y = Math.max(r.y, 1), r.ground = false, r.vy = 500; } else { this.crash(r, o, why, slide); return; } }
      else if (r.x - 14 > end && !r.grind) this.cleared(r, o);
    }
  }
  mount(r, o) { r.grind = o; r.y = o.h; r.vy = 0; r.gt = 0; r.lean = 0; r.leanV = 0.2; r.bal = 1; r.hopRail = null; r.ground = false; r.assist = null; r.trick = 0; r.duck = 0; }
  /* A rival that cannot fall right now still has to look as if it cleared the thing. */
  dodge(r, o) { if (o.type === 'high' || o.type === 'swing' || o.type === 'fort' && o.high) r.duck = Math.max(r.duck, 0.4); else if (o.type === 'rail') this.mount(r, o); else { r.y = Math.max(r.y, o.type === 'snow' ? 34 : 24); r.vy = Math.max(r.vy, 520); r.ground = false; r.ramp = null; } }
  cleared(r, o) { if (r.ghost.has(o)) return; r.ghost.add(o); r.plan.delete(o); if (r.human) this.ev('clear', { o, r }); }
}
if (typeof module !== 'undefined') module.exports = { World, RIVAL, TICK, TRAIT, packInput, unpackInput, dsin, CUP, CAST, TRICKS, LAST, genLevel, baseSpeed, levelLen, noInput, clamp, levelStart, shut, blocks, CAMP_COUNT };
