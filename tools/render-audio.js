// Renders the music and effects in tools/synth.js to forestskating/audio/*.mp3.
// Needs ffmpeg, and playwright from npm (anywhere; point NODE_PATH at that node_modules)
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
(async () => {
  const dir = path.join(__dirname, '../forestskating/audio');
  const b = await chromium.launch(), p = await b.newPage(); await p.addScriptTag({ path: path.join(__dirname, 'synth.js') });
  const { out, map } = await p.evaluate('renderAll()'); await b.close(); fs.mkdirSync(dir, { recursive: true });
  for (const f in out) execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', '32000', '-ac', '1', '-i', '-', '-b:a', f === 'fx' ? '56k' : '48k', '-map_metadata', '-1', path.join(dir, f + '.mp3')], { input: Buffer.from(Int16Array.from(out[f]).buffer) });
  fs.writeFileSync(path.join(dir, 'map.js'), '/* Made by tools/render-audio.js: where each piece starts and how long it is, in seconds. */\nconst AUDIO_MAP = ' + JSON.stringify(map) + ';\n');
})().catch(e => { console.error(e); process.exit(1); });
