'use strict';
/* Shared high scores on textdb.dev: a free public text store, no account.
   Anyone who knows this address can edit it. To move elsewhere, point SCORE_URL at anything
   that returns the stored text on GET and replaces it on POST. */
const SCORE_URL = 'https://textdb.dev/api/data/98f920e3-625e-4d41-810f-55be93f97726';
const Online = (() => {
  const LS = 'forestskating.', get = (k, d) => { try { const v = localStorage.getItem(LS + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* no storage */ } };
  let id = get('id', null); if (!id) { id = Math.random().toString(36).slice(2, 10); set('id', id); }
  const cleanName = s => String(s === undefined || s === null ? '' : s).replace(/[^\p{L}\p{N} _.\-!]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Skater';
  /* Everything read from the net is untrusted: keep only well-formed rows, best one per player. */
  function clean(rows) {
    const best = new Map();
    if (Array.isArray(rows)) for (const r of rows.slice(0, 500)) {
      if (!r || typeof r !== 'object') continue; const v = Math.floor(Number(r.v)), i = String(r.i).replace(/[^a-z0-9]/g, '').slice(0, 10);
      if (!i || !Number.isFinite(v) || v <= 0 || v > 1e8) continue; const old = best.get(i); if (!old || old.v < v) best.set(i, { i, n: cleanName(r.n), v });
    }
    return [...best.values()].sort((a, b) => b.v - a.v).slice(0, 50);
  }
  const parse = t => { let d = null; try { d = JSON.parse(t); } catch (e) { /* empty or damaged board: start over, players refill it */ } return { c: clean(d && d.c), i: clean(d && d.i) }; };
  let cache = parse(JSON.stringify(get('board', {}))), mine = get('mine', {}), busy = null, status = 'idle';
  const withMine = b => { const o = {}; for (const k of ['c', 'i']) o[k] = clean([...b[k].filter(r => !(r.i === id && mine[k] && r.v <= mine[k])), ...(mine[k] ? [{ i: id, n: name(), v: mine[k] }] : [])]); return o; };
  const name = () => cleanName(get('name', 'Skater'));
  async function call(opt) { const a = new AbortController(), t = setTimeout(() => a.abort(), 8000); try { const r = await fetch(SCORE_URL, Object.assign({ signal: a.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }, opt)); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); } finally { clearTimeout(t); } }
  async function run() {
    status = 'loading';
    try {
      // read, merge our own best, write, then look again in case someone else wrote at the same moment
      for (let k = 0; k < 3; k++) { const remote = parse(await call()), want = withMine(remote); cache = want; set('board', want); if (JSON.stringify(remote) === JSON.stringify(want)) break; await call({ method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(want) }); await new Promise(r => setTimeout(r, 700 + Math.random() * 900)); }
      status = 'ok';
    } catch (e) { status = 'offline'; }
  }
  return {
    id, get name() { return name(); }, setName(n) { set('name', cleanName(n)); }, get status() { return status; },
    sync() { if (!busy) busy = run().finally(() => { busy = null; }); return busy; },
    submit(k, v) { v = Math.floor(v); if (!(v > (mine[k] || 0))) return false; mine[k] = v; set('mine', mine); return true; },
    board: k => withMine(cache)[k], mine: k => mine[k] || 0,
  };
})();
