'use strict';
/* Playing together. The server only passes messages between the people in a room.
   Everybody runs the whole race from the same seed. You move your own rider at once; the others follow what their
   phones report, a moment later. One of the players (the host) also moves the computer rivals, keeps the clock and
   decides the finishing order from everybody's own finishing times. If the host disappears, somebody else takes over. */
const Net = (() => {
  const PID = Math.random().toString(36).slice(2, 10), HZ = 20, BYTES = 14, now = () => performance.now() / 1000;
  let ws = null, on = () => {}, id = 0, code = '', key = '', host = 0, claimAt = -99, me = { n: '', k: 'human', lobby: true, pid: PID }, people = new Map(), alive = 0;
  let W = null, seats = new Map(), pids = [], heard = new Map(), pend = new Map(), samples = [], sendAt = 0, pingAt = 0, pings = 0, lastTick = 0, doneAt = 0, over = false, knock = 0;

  /* ---------- the line to the server ---------- */
  const send = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  function dial(first) {
    return new Promise(done => {
      let s, open = false; const end = r => { clearTimeout(tm); done(r); }, tm = setTimeout(() => { end({ err: 'net' }); if (s) s.close(); }, 9000);
      try { s = new WebSocket(SERVER); } catch (e) { return end({ err: 'net' }); }
      s.binaryType = 'arraybuffer'; s.onopen = () => s.send(JSON.stringify(first)); s.onerror = () => end({ err: 'net' });
      s.onmessage = e => {
        if (typeof e.data !== 'string') { if (s === ws) packet(e.data); return; } let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (!open) { if (m.ok) { open = true; ws = s; id = m.id; code = m.code; people = new Map(m.players.filter(p => p !== id).map(p => [p, null])); if (!W) host = Math.min(...m.players); } end(m); return; }
        if (s === ws) hear(m);
      };
      s.onclose = () => { end({ err: 'net' }); if (s === ws) { ws = null; lost(); } };
    });
  }
  async function enter(first, name, kind) { leave(); key = first.key; me = { n: name, k: kind, lobby: true, pid: PID }; const r = await dial(first); if (r.ok) { clearInterval(alive); alive = setInterval(() => send({ a: 1 }), 8000); tell(); } return r; }
  function leave() { const s = ws; ws = null; W = null; clearInterval(alive); people.clear(); if (s) s.close(); }
  /* Lost the line: the race goes on here, and we knock on the same room again for a while. */
  async function lost() {
    on('lost'); const c = code, w = W;
    for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, i ? 2000 : 400)); if (ws || code !== c || W !== w || !key) return; const r = await dial({ key, do: 'join', code: c }); if (r.ok) { if (W) { send({ re: [W.player.i, PID] }); knock = now() + 1; } else tell(); on('found'); return; } if (r.err === 'code' || r.err === 'key') break; }
    if (!ws && W === w) { W = null; clearInterval(alive); on('gone'); }
  }

  /* ---------- before the race ---------- */
  const tell = () => { send({ me }); on('people'); }, lobbyHost = () => Math.min(id, ...[...people].filter(([, p]) => p && p.lobby).map(([i]) => i));
  function free(k) { const used = [...people.values()].filter(p => p && p.lobby).map(p => p.k); return used.includes(k) ? Object.keys(CAST).find(x => !used.includes(x)) : k; }
  function begin(d) {
    const i = d.p.findIndex(p => p.id === id); if (i < 0) { for (const p of d.p) { const q = people.get(p.id); if (q) q.lobby = false; } on('people'); return; }
    seats = new Map(d.p.map((p, n) => [p.id, n])); pids = d.p.map(p => p.pid); heard = new Map(d.p.map(p => [p.id, now()])); pend.clear(); samples = []; pings = 0; sendAt = pingAt = 0; lastTick = now(); doneAt = knock = 0; over = false; me.lobby = false; host = d.host; claimAt = -99;
    for (const p of people.values()) if (p) p.lobby = false;
    W = on('start', { seed: d.seed, me: i, humans: d.p.map(p => ({ kind: p.k, name: Online.cleanName(p.n) || CAST[p.k] })) }); W.net = true; W.follow = follow; W.goAt = 3; W.count = 3;
    const ev = W.ev; W.ev = (e, x) => { ev(e, x); saw(e, x); }; roles();
  }
  function start() { const p = [[id, me], ...people].filter(([, q]) => q && q.lobby).sort((a, b) => a[0] - b[0]).slice(0, 5), used = new Set(), d = { seed: Math.floor(Math.random() * 1e6) + 1, host: id, p: p.map(([i, q]) => { const k = CAST[q.k] && !used.has(q.k) ? q.k : Object.keys(CAST).find(x => !used.has(x)); used.add(k); return { id: i, k, n: q.n, pid: q.pid || PID }; }) }; send({ start: d }); begin(d); }

  /* ---------- messages ---------- */
  const tidy = t => String(t).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  const stay = () => { if (doneAt) doneAt = Math.max(doneAt, W.time - REST + CHAT_REST); };
  function chat(t) { t = tidy(t); if (!t || !ws) return; send({ c: t }); stay(); on('chat', { n: me.n, t, me: true, r: W ? W.player : null }); }
  function hear(m) {
    if (m.join) { people.set(m.join, null); send({ me }); on('people'); return; }
    if (m.left) { gone(m.left); return; }
    const f = m.from; m = m.m; if (!f || !m || typeof m !== 'object') return; heard.set(f, now());
    if (m.me) { const p = m.me; people.set(f, { n: Online.cleanName(p.n), k: CAST[p.k] ? p.k : 'human', lobby: !!p.lobby, pid: String(p.pid) }); if (me.lobby && p.lobby && p.k === me.k && f < id) { me.k = free(me.k); send({ me }); } on('people'); }
    else if (m.start) { if (me.lobby && Array.isArray(m.start.p)) begin(m.start); }
    else if (typeof m.c === 'string') { if (W) stay(); const p = people.get(f); on('chat', { n: p ? p.n : '?', t: tidy(m.c), r: W && seats.has(f) ? W.riders[seats.get(f)] : null }); return; }
    if (!W) return;
    if (m.p !== undefined) { if (host === id) send({ q: m.p, to: f, t: W.time, n: W.level, g: W.goAt || 0 }); }
    else if (m.q !== undefined) { if (m.to === id && f === host) { const t = now(), rtt = t - m.q; samples.push({ rtt, base: m.t + rtt / 2 - t }); if (samples.length > 5) samples.shift(); if (m.n > W.level && m.n <= LAST) next({ n: m.n, go: m.g || 0, late: true }); } }      // missed the start of a level: catch up
    else if (m.go !== undefined) { if (host === id && m.go === W.level && W.camp && !W.riders.some(r => r.human && !r.place)) go(); }
    else if (m.host) { if (host !== f && !(now() - claimAt < 3 && host < f)) { host = f; claimAt = now(); samples = []; roles(); on('host'); } }
    else if (m.fin) { if (m.fin[2] === W.level && W.riders[m.fin[0]]) pend.set(m.fin[0], m.fin[1]); }
    else if (m.ord) { if (f === host && m.ord.n === W.level) order(m.ord.l); }
    else if (m.next) { if (f === host) next(m.next); }
    else if (m.end) { if (f === host) finish(); }
    else if (m.f) { const r = W.riders[m.f[0]]; if (r && r.remote) W.launch(r, W.riders[m.f[1]] || null); }
    else if (m.s) { const r = W.riders[m.s[0]], by = W.riders[m.s[1]]; if (r && by && r.remote) { r.splat = r.tr.heavy || 1; W.ev('splat', { r, by }); } }
    else if (m.re) { const [i, pid] = m.re; if (host === id && pids[i] === pid) { const b = { i, id: f, host, n: W.level, t: W.time, x: W.riders[i].x, go: W.goAt || 0, cup: on('cup'), ord: W.order.map(r => [r.i, r.ft || 0]) }; send({ back: b }); back(b); } }
    else if (m.back) back(m.back);
  }
  function gone(i) {
    people.delete(i); if (W && seats.has(i)) { const r = W.riders[seats.get(i)]; seats.delete(i); if (r !== W.player) { W.toBot(r); on('left', r); } }
    if (W && host === i) { host = Math.min(id, ...[...seats.keys()].filter(k => people.has(k))); samples = []; }
    if (W) { roles(); on('host'); } on('people');
  }
  /* Somebody whose line broke is here again and gets the rider back. */
  function back(b) {
    for (const [k, i] of seats) if (i === b.i) seats.delete(k); seats.set(b.id, b.i); heard.set(b.id, now()); const r = W.riders[b.i]; W.toHuman(r);
    if (b.id === id) { knock = 0; host = b.host; samples = []; W.time = b.t; if (W.level < b.n) next({ n: b.n, go: b.go, late: true }); for (const q of W.riders) if (q !== r) q.snaps = []; if (b.x > r.x) W.moveTo(r, b.x); on('cup', b.cup); order(b.ord, true); }
    roles(); if (r !== W.player) on('back', r); else on('host');
  }

  /* ---------- during the race ---------- */
  function roles() { for (const r of W.riders) { const far = r !== W.player && (r.human || host !== id); if (r.remote && !far) W.adopt(r); if (far && !r.remote) { r.snaps = []; r.lag = 0.15; r.age = 0.1; } r.remote = far; } }
  function saw(e, d) {
    if (e === 'fire' && !d.remote) { const s = W.shots[W.shots.length - 1]; send({ f: [d.i, s && s.to ? s.to.i : -1] }); }
    else if (e === 'splat' && !d.r.remote) send({ s: [d.r.i, d.by.i] });
    else if (e === 'line') { pend.set(d.i, d.ft); send({ fin: [d.i, d.ft, W.level] }); }
  }
  const FLAGS = [r => r.tumble > 0, r => r.climb, r => r.mode === 'bank', r => r.ground, r => r.trick > 0, r => r.leap > 0, r => r.grind, r => r.duck > 0, r => r.push, r => r.ramp, r => r.draft, r => r.inv > 0];
  function report() {
    const l = W.riders.filter(r => !r.remote && !r.place), d = new DataView(new ArrayBuffer(6 + l.length * BYTES)); d.setUint8(0, 1); d.setUint8(1, W.level); d.setUint32(2, Math.max(0, W.time * 1000));
    l.forEach((r, n) => { const o = 6 + n * BYTES; let f = (r.tk & 3) << 13; FLAGS.forEach((t, b) => { if (t(r)) f |= 1 << b; }); d.setUint8(o, r.i); d.setUint16(o + 1, f); d.setFloat32(o + 3, r.x); d.setInt16(o + 7, clamp(r.y * 8, 0, 32000)); d.setInt16(o + 9, clamp(r.v, -30000, 30000)); d.setInt16(o + 11, clamp(r.vy * 4, -32000, 32000)); d.setInt8(o + 13, clamp(r.lean * 60, -127, 127)); });
    if (ws && ws.readyState === 1 && ws.bufferedAmount < 3000) ws.send(d.buffer);
  }
  function packet(buf) {
    const d = new DataView(buf), f = d.getUint8(0); heard.set(f, now()); if (!W || d.byteLength < 7 || d.getUint8(1) !== 1 || d.getUint8(2) !== W.level) return; const t = d.getUint32(3) / 1000;
    for (let o = 7; o + BYTES <= d.byteLength; o += BYTES) {
      const i = d.getUint8(o), r = W.riders[i]; if (!r || !r.remote || (r.human ? seats.get(f) !== i : f !== host)) continue; const s = r.snaps, z = s[s.length - 1]; if (z && t <= z.t) { if (z.t - t > 1) s.length = 0; else continue; }
      s.push({ t, f: d.getUint16(o + 1), x: d.getFloat32(o + 3), y: d.getInt16(o + 7) / 8, v: d.getInt16(o + 9), vy: d.getInt16(o + 11) / 4, lean: d.getInt8(o + 13) / 60 }); if (s.length > 20) s.shift();
      const a = clamp(W.time - t, 0, 0.5); r.age = Math.max(a, r.age + (a - r.age) * 0.03);
    }
  }
  /* Move somebody else's rider along the reported path, just far enough behind that the next report is already here. */
  const SOME = {};
  function follow(r, dt) {
    r.t += dt; if (r.splat > 0) r.splat -= dt; const s = r.snaps; if (!s || !s.length) return; r.lag += clamp(r.age + 0.06 - r.lag, -0.05 * dt, 0.4 * dt); const T = W.time - r.lag; while (s.length > 1 && s[1].t <= T) s.shift();
    const a = s[0], b = s[1], z = s[s.length - 1], f = a.f; r.ex = z.x + z.v * clamp(W.time - z.t, 0, 0.4);
    if (b) { const u = clamp((T - a.t) / (b.t - a.t), 0, 1); r.x = lerp(a.x, b.x, u); r.y = lerp(a.y, b.y, u); r.lean = lerp(a.lean, b.lean, u); } else { const u = clamp(T - a.t, 0, 0.25); r.x = a.x + a.v * u; r.y = f & 8 || f & 66 ? a.y : Math.max(0, a.y + a.vy * u - GRAV * u * u / 2); r.lean = a.lean; }
    r.v = a.v; r.vy = a.vy; r.mode = f & 4 ? 'bank' : 'road'; r.depth += clamp((f & 4 ? 1 : 0) - r.depth, -dt / 0.28, dt / 0.28);
    if (f & 1) { if (r.tumble <= 0) { r.spin = 0; r.v0 = a.v; W.ev('crash', { r, why: '' }); } r.tumble = 0.5; r.spin += dt * 9; } else if (r.tumble > 0) { r.tumble = 0; r.spin = 0; }
    r.climb = f & 2 ? r.climb || SOME : null; r.ch = r.y; r.ground = !!(f & 8); r.grind = f & 64 ? r.grind || SOME : null; r.duck = f & 128 ? 0.1 : 0; r.push = !!(f & 256); r.ramp = f & 512 ? SOME : null; r.inv = f & 2048 ? 0.1 : 0;
    if (f & 16) { if (r.trick <= 0) { r.trick = r.trick0 = 0.46; r.tk = f >> 13 & 3; } else r.trick = Math.max(0.01, r.trick - dt); } else r.trick = 0;
    if (f & 32) { if (r.leap <= 0) r.leap = r.leapT = 1.7; else r.leap = Math.max(0.01, r.leap - dt); } else r.leap = 0;
  }
  function tick() {
    if (!W) return; const t = now(); if (t - lastTick > 0.9) for (const k of heard.keys()) heard.set(k, t); lastTick = t;      // we were away ourselves: do not blame the others
    if (t >= sendAt) { sendAt = Math.max(sendAt + 1 / HZ, t - 0.02); report(); }
    if (host !== id) {
      if (t >= pingAt) { pingAt = t + (pings++ < 6 ? 0.2 : 1); send({ p: t }); }
      if (samples.length) { const b = samples.reduce((a, q) => q.rtt < a.rtt ? q : a), d = b.base + t - W.time; W.time += Math.abs(d) > 0.3 ? d : d * 0.06; }
      const up = k => t - (heard.get(k) || 0) < 1.8; if (ws && !up(host) && ![...seats.keys()].some(k => k < id && k !== host && up(k))) { host = id; claimAt = t; send({ host: 1 }); roles(); on('host'); }
    } else judge();
    if (W && W.order.length === W.riders.length && !doneAt) doneAt = W.time;
    if (knock && t >= knock) { knock = t + 1; send({ re: [W.player.i, PID] }); }
  }

  /* ---------- the finish: the host waits a blink for late news, then puts people in order of their own times ---------- */
  const REST = 45, CHAT_REST = 20;      // seconds by the fire when everybody is in; a chat message always leaves time for an answer
  function settle(now0) {
    const l = [...pend].filter(([i, t]) => !W.riders[i].place && (now0 || W.time > t + 0.3)).sort((a, b) => a[1] - b[1]); if (l.length) share(l);
    if (W.camp) { const rest = W.riders.filter(r => !r.place && (r.human ? W.camp.t > 60 : W.camp.t > 13) && !pend.has(r.i)).sort((a, b) => b.x - a.x); if (rest.length) share(rest.map(r => [r.i, W.time])); }
  }
  function judge() { settle(); if (doneAt && W.time - doneAt > REST) go(); }
  /* Anybody by the fire may press the button; the host does the moving on. */
  function press() { if (!W) return; if (host === id) go(); else send({ go: W.level }); }
  function share(l) { const all = W.order.map(r => [r.i, r.ft]).concat(l); send({ ord: { n: W.level, l: all } }); order(all); }
  function order(l, quiet) {
    for (const [i, t] of l) { const r = W.riders[i]; if (!r || r.place) continue; r.ft = t; if (r.remote) { r.tumble = r.leap = r.spin = 0; r.snaps = []; } else if (r.leap > 0) { r.leap = 0; r.vy = 0; r.ground = false; } if (quiet) { W.order.push(r); r.place = W.order.length; r.home = W.homeOf(r); } else W.arrive(r); if (r.human && !W.camp) W.camp = { n: W.level, t: 0 }; if (r === W.player) W.ev('finish', { n: W.level, place: r.place, r }); }
  }
  function go() {
    if (!W || host !== id) return; settle(true); const rest = W.riders.filter(r => !r.place).sort((a, b) => b.x - a.x); if (rest.length) share(rest.map(r => [r.i, W.time]));
    if (W.level >= LAST) { send({ end: 1 }); finish(); } else { const d = { n: W.level + 1, go: W.time + CAMP_COUNT }; send({ next: d }); next(d); }
  }
  function next(d) { while (W.level < d.n) { if (!W.levels.some(L => L.n === W.level + 1)) W.addLevel(W.level + 1); pend.clear(); doneAt = 0; for (const r of W.riders) { r.snaps = []; r.ft = 0; r.ex = undefined; } on('next', d); } W.goAt = d.go; W.count = Math.max(0, d.go - W.time); if (W.count <= 0) W.goAt = 0; }
  function finish() { W = null; on('end'); }

  return {
    // look: is a room open? One more try if the line is shaky
    set on(f) { on = f; }, async look() { const r = await dial({ do: 'look' }); if (r.open !== undefined) return r; await new Promise(k => setTimeout(k, 500)); return dial({ do: 'look' }); }, create: (k, n, who) => enter({ key: k, do: 'create' }, n, who), join: (k, c, n, who) => enter({ key: k, do: 'join', code: c }, n, who), leave() { code = ''; key = ''; leave(); }, start, tick, go: press, chat, get rest() { return W && doneAt ? Math.max(0, REST - (W.time - doneAt)) : 0; },
    lobby() { me.lobby = true; me.k = free(me.k); tell(); }, choose(k) { me.k = free(k); tell(); }, get taken() { return [...people.values()].filter(p => p && p.lobby).map(p => p.k); },
    get list() { return [[id, me], ...people].filter(([, p]) => p).sort((a, b) => a[0] - b[0]).map(([i, p]) => ({ id: i, n: p.n, k: p.k, lobby: p.lobby, me: i === id, host: i === lobbyHost() })); },
    get code() { return code; }, get key() { return key; }, get isHost() { return host === id; }, get canStart() { return lobbyHost() === id; }, get hostRider() { return W && seats.has(host) ? W.riders[seats.get(host)] : null; }, get inRace() { return !!W; },
    get info() { return { id, host, rtt: samples.length ? Math.round(Math.min(...samples.map(s => s.rtt)) * 1000) : 0, lag: W ? W.riders.filter(r => r.remote).map(r => +(r.lag || 0).toFixed(2)) : [] }; }, cut() { if (ws) ws.close(); },
  };
})();
