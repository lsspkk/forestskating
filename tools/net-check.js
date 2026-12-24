// Is a race the same everywhere? Five people, same seed, same button bytes: Node, Chromium and WebKit must agree to the last bit.
// Needs playwright from npm (point NODE_PATH at it). Run it after touching world.js.
const fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '../forestskating/js/world.js'), 'utf8');
const race = `(() => { const kinds = ['fox', 'hare', 'owl', 'bear', 'elf'], sums = [];
  for (const [level, seed] of [[1, 11], [4, 222], [5, 3333], [9, 44444]]) {
    const w = new World({ level, seed, humans: kinds.map(kind => ({ kind })) }); let h = 2166136261, bytes = 0, bits = new DataView(new ArrayBuffer(8)); const add = v => { bits.setFloat64(0, v); h = Math.imul(h ^ bits.getInt32(0), 16777619); h = Math.imul(h ^ bits.getInt32(4), 16777619); };
    for (let t = 0; t < 60 * 120; t++) {
      const inputs = w.humans.map((r, n) => { const i = w.think(r); if (i.q) i.jump = true; i.right = i.right || !r.grind && !i.left && (t >> 7) % 5 === n; i.f = t % 211 === n * 40; if ((t * 7 + n * 13) % 97 === 0) i.jump = true; const b = packInput(i); bytes++; return unpackInput(b); });
      w.update(TICK, inputs); if (t % 20 === 0) for (const r of w.riders) { add(r.x); add(r.y); add(r.v); add(r.lean); add(r.en); }
    }
    sums.push((h >>> 0).toString(16) + ' ' + w.riders.map(r => Math.round(r.x)).join('/'));
  } return sums; })()`;
(async () => {
  const out = { node: eval(src.replace("'use strict';", '').replace(/if \(typeof module[^\n]*/, '') + ';' + race) }, pw = require('playwright');
  await Promise.all(['chromium', 'webkit'].map(async k => { const b = await pw[k].launch(), p = await b.newPage(); await p.addScriptTag({ content: src }); out[k] = await p.evaluate(race); await b.close(); }));
  const same = Object.values(out).every(v => JSON.stringify(v) === JSON.stringify(out.node)); console.log(same ? 'identical in ' + Object.keys(out).join(', ') : 'DIFFERENT'); console.log(same ? out.node.join('\n') : out); process.exit(same ? 0 : 1);
})();
