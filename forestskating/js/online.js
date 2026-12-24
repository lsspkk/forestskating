'use strict';
/* Shared high scores on textdb.dev: a free public text store, no account.
   Anyone who knows this address can edit it. To move elsewhere, point SCORE_URL at anything
   that returns the stored text on GET and replaces it on POST. */
const SCORE_URL = 'https://textdb.dev/api/data/98f920e3-625e-4d41-810f-55be93f97726';
const Online = (() => {
  const LS = 'forestskating.', get = (k, d) => { try { const v = localStorage.getItem(LS + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* no storage */ } };
  const MAX = 200, newId = () => Math.random().toString(36).slice(2, 10);
  const cleanName = s => String(s === undefined || s === null ? '' : s).replace(/[^\p{L}\p{N} _.\-!]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
  /* Everything read from the net is untrusted: keep only well-formed, named rows. Every run is its own row. */
  function clean(rows) {
    const best = new Map();
    if (Array.isArray(rows)) for (const r of rows.slice(0, 1000)) {
      if (!r || typeof r !== 'object') continue; const v = Math.floor(Number(r.v)), i = String(r.i).replace(/[^a-z0-9]/g, '').slice(0, 10), n = cleanName(r.n);
      if (!i || !n || !Number.isFinite(v) || v <= 0 || v > 1e8) continue; const old = best.get(i); if (!old || old.v < v) best.set(i, { i, n, v });
    }
    return [...best.values()].sort((a, b) => b.v - a.v).slice(0, MAX);
  }
  const parse = t => { let d = null; try { d = JSON.parse(t); } catch (e) { /* empty or damaged board: start over, players refill it */ } return { c: clean(d && d.c), i: clean(d && d.i) }; };
  // rows written on this device: kept, so they reach the board later if the net was down
  let own = parse(JSON.stringify(get('own', {}))), cache = parse(JSON.stringify(get('board', {}))), best = get('mine', {}), busy = null, again = false, status = 'idle';
  const merged = b => ({ c: clean([...b.c, ...own.c]), i: clean([...b.i, ...own.i]) });
  async function call(opt) { const a = new AbortController(), t = setTimeout(() => a.abort(), 8000); try { const r = await fetch(SCORE_URL, Object.assign({ signal: a.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }, opt)); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); } finally { clearTimeout(t); } }
  async function run() {
    status = 'loading';
    try {
      // read, add our own rows, write, then look again in case someone else wrote at the same moment
      for (let k = 0; k < 3; k++) { const remote = parse(await call()), want = merged(remote); cache = want; set('board', want); if (JSON.stringify(remote) === JSON.stringify(want)) break; await call({ method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(want) }); await new Promise(r => setTimeout(r, 700 + Math.random() * 900)); }
      status = 'ok';
    } catch (e) { status = 'offline'; }
  }
  const sync = () => { if (busy) { again = true; return busy; } busy = run().finally(() => { busy = null; if (again) { again = false; sync(); } }); return busy; };
  return {
    newId, cleanName, sync, get status() { return status; },
    note(k, v) { v = Math.floor(v); if (v > (best[k] || 0)) { best[k] = v; set('mine', best); return true; } return false; },
    write(k, id, n, v) { own[k] = clean([...own[k], { i: id, n, v: Math.floor(v) }]).slice(0, 40); set('own', own); return sync(); },
    board: k => merged(cache)[k], mine: k => best[k] || 0,
  };
})();
