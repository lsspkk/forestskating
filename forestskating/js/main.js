'use strict';
(() => {
  const $ = s => document.querySelector(s), cv = $('#game'), c = cv.getContext('2d'), ui = $('#ui');
  const FONT = '"Trebuchet MS","Ubuntu","DejaVu Sans",sans-serif';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('forestskating.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('forestskating.' + k, JSON.stringify(v)); } catch (e) { /* private mode: play without saving */ } },
    del(k) { try { localStorage.removeItem('forestskating.' + k); } catch (e) { /* same */ } },
  };
  const opt = Object.assign({ music: true, sfx: true, hints: 'auto' }, store.get('options', {}));
  const OY = PHONE ? 66 : 0, HZ = PHONE ? 1.18 : 1, LEAD = PHONE ? 350 : 300;
  const inf = () => W && W.level > LAST, metres = () => Math.max(0, Math.floor((W.player.x - levelStart(LAST + 1) - 60) / PX_PER_M));
  const seen = store.get('seen', {});
  let W, state = 'menu', S, cam = 0, lead = LEAD, shake = 0, theme, parts = [], pops = [], banner = null, overT = 0, flake = [], lastTake = {}, prevAhead = null, flying = null, escape = null;
  for (let i = 0; i < 150; i++) flake.push({ x: Math.random() * VW, y: Math.random() * VH, s: 1 + Math.random() * 2.6, p: Math.random() * 6 });

  /* ---------- run state ---------- */
  const fresh = () => ({ score: 0, diamonds: 1, hearts: MAX_HEARTS, acorns: 0, combo: 0, level: 1, cp: 0 });
  const snapshot = () => {
    const d = { score: Math.round(S.score), diamonds: W.player.diamonds, hearts: S.hearts, acorns: S.acorns, level: W.level, cp: W.cp };
    if (!inf()) { store.set('save', d); return; }
    const o = store.get('inf', null); if (!o || d.level * 10 + d.cp >= o.level * 10 + o.cp) store.set('inf', Object.assign(d, { score: 0 }));
  };
  const startInf = () => start(store.get('inf', null) || { level: LAST + 1 });
  const post = () => { if (!W || state === 'menu') return; if (inf()) Online.submit('i', metres()); Online.sync(); };
  function start(save) {
    S = Object.assign(fresh(), save, { combo: 0 }); parts = []; pops = []; flying = null; prevAhead = null; lastTake = {};
    W = new World(S.level, S.cp, onEvent); W.player.diamonds = S.diamonds; theme = Object.assign({}, themeOf(S.level)); cam = W.player.x - lead; S.dist = W.player.x;
    state = 'play'; show(null); Sound.music(true, S.level); snapshot();
    if (inf()) say('INFINITY MODE', metres() > 5 ? `Carrying on from ${metres()} m` : 'No game over. How far can you go?', 2.8); else say(`LEVEL ${S.level}`, levelName(S.level) + (S.cp ? `, save point ${S.cp}` : ''), 2.6);
    Sound.play('count');
  }
  function demo() {
    state = 'menu'; S = fresh(); parts = []; pops = []; flying = null; banner = null; W = new World(1 + Math.floor(Math.random() * 3), 0, onEvent); W.count = 0; W.player.diamonds = 0; W.player.x += 2500; W.bots.forEach(b => { b.x += 2500; }); W.riders.forEach(r => { r.v = baseSpeed(W.level); });
    theme = Object.assign({}, themeOf(W.level)); cam = W.player.x - lead; Sound.music(false);
  }
  const say = (t, sub, d) => { banner = { t, sub, d, m: d }; };
  const pop = (txt, col, x, y) => { if (state === 'play') pops.push({ txt, col: col || '#fff', x: x === undefined ? W.player.x : x, y: y === undefined ? sy(W.player) - 108 : y, t: 1.1 }); };
  const sy = r => lerp(GY + r.lane, GY - BANK_H + 5 + r.lane * 0.2, r.depth) - r.y - Math.sin(Math.PI * r.depth) * 46;
  function puff(x, y, n, col, sp, up) { for (let i = 0; i < n && parts.length < 500; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * sp, vy: -Math.random() * (up || sp), t: 0.4 + Math.random() * 0.5, s: 2 + Math.random() * 4, col }); }
  const award = (base, label) => { const m = 1 + Math.min(4, Math.floor(S.combo / 5)), p = base * m; S.score += p; pop(`${label ? label + ' ' : ''}+${p}`, m > 1 ? '#ffe27a' : '#fff'); };

  function onEvent(e, d) {
    const P = W && W.player, live = state === 'play', mine = d && (d === P || d.r === P), x = d && (d.r || d).x, y = d && (d.lane !== undefined ? sy(d) : d.r ? sy(d.r) : GY), vis = x > cam - 50 && x < cam + VW;
    const snd = n => { if (live) Sound.play(n); };
    switch (e) {
      case 'count': snd(d ? 'count' : 'go'); if (!d) say('GO!', '', 0.8); break;
      case 'jump': case 'hop': case 'kick': if (vis) puff(x - 14, y, 6, '#eaf3fb', 120, 80); if (mine) snd('jump'); break;
      case 'land': if (vis) puff(x, y, 7, '#eaf3fb', 170, 70); if (mine) snd('land'); break;
      case 'grind': if (mine) snd('grind'); break;
      case 'balance': if (mine) { snd('balance'); if (live) award(15); } break;
      case 'trick': if (mine) { snd('trick'); if (live) award(40, 'Kickflip'); } break;
      case 'bail': if (mine) { snd('bail'); pop('RUN!', '#9ff0ff'); } break;
      case 'back': if (mine) { snd('back'); if (live) award(100, 'Back on board'); } break;
      case 'shard': if (d.x > cam - 50 && d.x < cam + VW) { puff(d.x + 17, GY, 12, '#d4f1ff', 260, 200); snd('shard'); } break;
      case 'clear': if (live) { seen[d.type || 'bank'] = (seen[d.type || 'bank'] || 0) + 1; store.set('seen', seen); S.combo++; if (S.combo % 5 === 0 && S.combo <= 20) pop(`COMBO x${1 + S.combo / 5}`, '#ffe27a', undefined, sy(P) - 140); award({ snow: 30, high: 30, rail: 60, gap: 50, stoat: 80, icicle: 60, ball: 60, swing: 60, ice: 20, ramp: 10 }[d.type] || 40); } break;
      case 'acorn': if (live) { S.acorns++; S.score += 10; snd('acorn'); if (S.acorns >= ACORNS_PER_HEART) { S.acorns = 0; if (S.hearts < MAX_HEARTS) { S.hearts++; pop('+1 HEART', '#ff8f9b'); } else { S.score += 300; pop('Acorn feast +300', '#ffcf7a'); } } } puff(d.x, GY - d.y - (d.bank ? BANK_H : 0), 4, '#ffd98a', 100); break;
      case 'leap': snd('leap'); shake = 6; puff(x, y, 26, '#8ff0ff', 380); pop('DIAMOND LEAP!', '#9ff0ff'); break;
      case 'save': if (live) { S.hearts = Math.min(MAX_HEARTS, S.hearts + 1); S.score += 200; snapshot(); snd('save'); say('SAVE POINT', inf() ? `${metres()} m saved` : 'Progress saved, one heart restored', 2.2); puff(d.x, GY - 70, 20, '#ffd98a', 260); } break;
      case 'finish': if (live) {
        const b = [0, 2000, 1200, 700, 400, 200][d.place]; P.diamonds++; S.level = W.level; if (d.n <= LAST) S.score += b;
        if (d.n === LAST) { Online.submit('c', S.score); store.del('save'); store.set('done', true); S.hearts = MAX_HEARTS; say('YOU BEAT THE FOREST!', `${Math.round(S.score)} points sent to the board. Infinity mode starts now`, 5.5); post(); }
        else if (d.n > LAST) { say(`${metres()} METRES`, `Zone ${d.n - LAST} done, and a diamond for you`, 3); post(); }
        else say(`LEVEL ${d.n} DONE: ${ordinal(d.place).toUpperCase()}`, `+${b} points and a diamond. Next: ${levelName(W.level)}`, 3.6);
        snapshot(); snd('finish'); snd('diamond'); Sound.music(true, W.level); puff(P.x + 60, GY - 200, 60, '#8ff0ff', 520); } break;
      case 'crash': if (vis) { puff(x, y - 10, 18, '#ffffff', 340, 260); }
        if (mine) { flying = { x, y: 20, vy: 420, vx: d.r.v0 * 0.55, rot: 0 }; shake = 14; snd('crash'); if (live) { S.combo = 0; if (!inf()) S.hearts--; if (PHONE && navigator.vibrate) navigator.vibrate(70); pop(d.why, '#ffb3a8', x + 70, 250); if (S.hearts <= 0 && !inf()) { overT = 1.1; state = 'dying'; } } } break;
      case 'up': if (d === P) flying = null; break;
    }
  }
  const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  /* ---------- input ---------- */
  const down = new Set(), edge = new Set();
  const KEYS = { Space: 'jump', KeyS: 'duck', ArrowDown: 'duck', KeyW: 'w', ArrowUp: 'w', KeyE: 'e', Enter: 'e', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Tjump: 'jump', Tduck: 'duck', Tup: 'w', Tbrake: 'left', Tgem: 'e' };
  addEventListener('keydown', ev => {
    Sound.init();
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const typing = ev.target.tagName === 'INPUT';
    if (!typing && (KEYS[ev.code] && (state === 'play' || state === 'dying') || ev.code === 'Space' && state !== 'play' && !ev.target.closest('button') || ev.code === 'ArrowUp' || ev.code === 'ArrowDown')) ev.preventDefault();
    if (state === 'play') { if (!ev.repeat && KEYS[ev.code]) { down.add(ev.code); edge.add(KEYS[ev.code]); } if (ev.repeat) return; if (ev.code === 'Escape' || ev.code === 'KeyP') pause(); }
    else if (!typing && ui.classList.contains('on')) {
      const b = [...ui.querySelectorAll('button')], i = b.indexOf(document.activeElement);
      if (ev.code === 'ArrowDown' || ev.code === 'ArrowRight') b[(i + 1) % b.length].focus(); else if (ev.code === 'ArrowUp' || ev.code === 'ArrowLeft') b[(i - 1 + b.length) % b.length].focus();
      else if (ev.code === 'Escape' && !ev.repeat && escape) escape();
    }
    if (ev.code === 'KeyM' && !typing && !ev.repeat) { const v = !(opt.music || opt.sfx); opt.music = opt.sfx = v; saveOpt(); }
    if (ev.code === 'KeyF' && !typing && !ev.repeat) fullscreen();
  });
  addEventListener('keyup', ev => down.delete(ev.code));
  addEventListener('blur', () => { down.clear(); if (state === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { down.clear(); if (state === 'play') pause(); } Sound.sleep(document.hidden); });
  addEventListener('contextmenu', e => { if (PHONE) e.preventDefault(); });
  if (PHONE) {
    // each finger owns the button it landed on; sliding off does not drop it
    document.querySelectorAll('#pad [data-t]').forEach(b => {
      const k = b.dataset.t, off = () => { b.classList.remove('hit'); down.delete('T' + k); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); if (k === 'pause') { if (state === 'play') pause(); return; } if (state !== 'play') return; try { b.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } b.classList.add('hit'); down.add('T' + k); edge.add(KEYS['T' + k]); });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off);
    });
    ['touchend', 'click'].forEach(n => addEventListener(n, () => Sound.init()));
    addEventListener('touchmove', e => { if (!e.target.closest('#ui')) e.preventDefault(); }, { passive: false });
  }
  addEventListener('pointerdown', () => Sound.init());
  const held = a => { for (const k of down) if (KEYS[k] === a) return true; return false; };
  function readInput(first) { const i = noInput(); i.uni = true; i.hold = held('jump'); i.duck = held('duck') || first && edge.has('duck'); i.left = held('left'); i.right = held('right'); if (first) { i.jump = edge.has('jump'); i.w = edge.has('w'); i.e = edge.has('e'); edge.clear(); } return i; }
  const fullscreen = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  const saveOpt = () => { store.set('options', opt); Sound.set('music', opt.music); Sound.set('sfx', opt.sfx); };

  /* ---------- menus ---------- */
  function show(html, actions, cls, esc) {
    escape = esc || null; document.body.classList.toggle('playing', !html); ui.className = html ? 'on ' + (cls || 'dim') : ''; ui.innerHTML = html || ''; if (!html) { if (document.activeElement) document.activeElement.blur(); return; }
    ui.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => { Sound.init(); Sound.play('ui'); actions[b.dataset.a](b); }));
    const f = ui.querySelector(PHONE ? 'button' : '.menu button,button'); if (f) f.focus({ preventScroll: true });
  }
  function menu() {
    if (state !== 'menu') { if (state !== 'over') post(); demo(); }
    const s = store.get('save', null), f = store.get('inf', null), m = Online.mine('i'); let sure = false;
    const intro = go => { if (store.get('seenHelp', false)) return go(); store.set('seenHelp', true); help(go, 'Start skating'); };
    const full = () => { if (PHONE && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); };
    show(`<div><h1>Forest<br>skating</h1><p class="tag">Five levels, then a road that never ends.</p><div class="menu">
      ${s ? `<button data-a="cont">Continue <small>level ${s.level}, ${s.score} points</small></button>` : ''}
      <button data-a="new">New run</button><button data-a="inf">Infinity mode <small>${f ? `carry on, best ${m} m` : 'skip ahead, no game over'}</small></button><button data-a="scores">High scores</button><button data-a="help">How to play</button><button data-a="opts">Options</button></div>
      <label class="nm">Your name on the public high score board <input id="nm" maxlength="12" autocomplete="off" spellcheck="false"></label></div>`,
    { cont: () => { full(); start(s); }, new: b => { if (s && !sure) { sure = true; b.innerHTML = 'New run <small>erases your save. Press again</small>'; return; } full(); intro(() => start()); }, inf: () => { full(); intro(startInf); }, help: () => help(menu), scores: () => scores(menu), opts: () => options(menu) }, 'left');
    const n = $('#nm'); n.value = Online.name === 'Skater' ? '' : Online.name; n.placeholder = 'Skater'; n.addEventListener('input', () => Online.setName(n.value)); n.addEventListener('change', () => Online.sync()); n.addEventListener('keydown', e => { if (e.key === 'Enter') n.blur(); });
  }
  const kb = k => `<kbd>${KN[k] === 'SPACE' ? 'Space' : PHONE ? KN[k][0] + KN[k].slice(1).toLowerCase() : KN[k]}</kbd>`;
  const HELP = [
    ['snow', `${kb('jump')} Jump snow piles. Hold for a higher jump.`], ['rail', `${kb('jump')} Hop on a low rail, then keep tapping to stay on.`], ['high', `Hold ${kb('duck')} to duck under high rails.`], ['stoat', `${kb('brake')} The stoat can't be jumped. Brake, wait until it moves aside, then pass.`],
    ['tunnel', `${kb('up')} Leap to the snowbank and run. ${kb('up')} again to land on your board.`], ['icicle', `${kb('jump')} Icicles drop in front of you.`], ['swing', `${kb('duck')} Duck under the swinging log.`], ['ice', 'Ice: don\'t jump until you are off it.'],
  ];
  function help(back, label) {
    show(`<div class="panel"><h2>How to play</h2><div class="help">${HELP.map((h, i) => `<div><canvas data-i="${i}" width="440" height="230"></canvas>${h[1]}</div>`).join('')}</div>
      <p>${PHONE ? '<kbd>Diamond</kbd>' : '<kbd>E</kbd>'} spends a diamond on a flying leap past the bots. You earn one per level. ${kb('jump')} in the air is a kickflip.${PHONE ? '' : ' <kbd>D</kbd> pushes for speed. Arrow keys work too. <kbd>Esc</kbd> pause, <kbd>M</kbd> mute, <kbd>F</kbd> full screen.'}</p>
      <p>You have three hearts. Save points restore one, and so do ${ACORNS_PER_HEART} acorns. In Infinity mode falling only costs time.</p><button data-a="b">${label || 'Back'}</button></div>`, { b: back }, 'dim', back);
    ui.querySelectorAll('canvas').forEach(k => {
      const g = k.getContext('2d'), t = HELP[k.dataset.i][0], th = THEMES[0]; g.fillStyle = '#bfe0f3'; g.fillRect(0, 0, 440, 230); g.fillStyle = '#f4faff'; g.fillRect(0, 110, 440, 60); g.fillStyle = '#535964'; g.fillRect(0, 150, 440, 60); g.fillStyle = '#fff'; g.fillRect(0, 206, 440, 30); g.translate(0, 182); g.scale(0.86, 0.86);
      const o = { type: t, x: 0, w: { snow: 130, rail: 330, high: 170, tunnel: 700, stoat: 84, icicle: 34, swing: 460, ice: 300 }[t], h: { snow: 50, rail: RAIL_H, icicle: 58 }[t] || 50, seed: 4, state: 3, y: 0, ph: 0, bx: 42, z: 0, dz: 0, cx: 230, ang: 0.3, lead: 200, tail: 100, bank: [{ x: 250, w: 46, h: 34, kind: 0 }] };
      const X = { snow: 200, rail: 130, high: 180, tunnel: 60, stoat: 270, icicle: 300, swing: 30, ice: 130 }[t], P = { snow: [265, 72, 'air'], rail: [250, RAIL_H, 'grind'], high: [265, 0, 'duck'], tunnel: [180, 100, 'run'], stoat: [150, 0, 'ride'], icicle: [200, 30, 'air'], swing: [270, 0, 'duck'], ice: [270, 0, 'ride'] }[t];
      if (t === 'tunnel') { g.save(); g.translate(X, 0); drawBank(g, o, th); g.restore(); }
      const rider = () => { g.save(); g.translate(P[0], -P[1]); drawRider(g, 'human', { mode: P[2], t: 1.1, v: 450, bal: 1, trick: 0 }); g.restore(); };
      g.save(); g.translate(X, 0); drawObsBack(g, o, 0); g.restore(); if (t !== 'tunnel') rider(); else { g.save(); g.translate(P[0], 0); drawBoard(g, 'human', 0); g.restore(); }
      g.save(); g.translate(X, 0); if (t === 'stoat') stoatAt(g, o, 42, 1); else drawObsFront(g, o, 1, th); g.restore(); if (t === 'tunnel') rider();
    });
  }
  function scores(back) {
    let open = true; const esc = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
    const table = (k, unit) => { const l = Online.board(k), at = l.findIndex(x => x.i === Online.id), rows = l.slice(0, 8).map((x, i) => [x, i]); if (at > 7) rows[7] = [l[at], at]; return rows.length ? `<table>${rows.map(([x, i]) => `<tr class="${x.i === Online.id ? 'me' : ''}"><td>${i + 1}</td><td>${esc(x.n)}</td><td class="n">${x.v}${unit}</td></tr>`).join('')}</table>` : '<p>Nobody yet. Be the first.</p>'; };
    const draw = () => show(`<div class="panel"><h2>High scores</h2><div class="boards"><div><h3>Five levels</h3>${table('c', '')}</div><div><h3>Infinity</h3>${table('i', ' m')}</div></div><p class="st">${{ loading: 'Fetching scores from everyone...', ok: 'Shared by everyone who plays.', offline: 'No connection. Showing the scores saved here; yours will be sent later.' }[Online.status] || ''}</p><button data-a="b">Back</button></div>`, { b: () => { open = false; back(); } }, 'dim', () => { open = false; back(); });
    const p = Online.sync(); draw(); p.then(() => { if (open && ui.querySelector('.boards')) draw(); });
  }
  function options(back) {
    const lab = { auto: 'while learning', on: 'always', off: 'never' };
    const draw = at => { show(`<div class="panel"><h2>Options</h2><div class="menu"><button data-a="m">Music: ${opt.music ? 'on' : 'off'}</button><button data-a="s">Sound effects: ${opt.sfx ? 'on' : 'off'}</button><button data-a="h">Key hints: ${lab[opt.hints]}</button>${PHONE ? '' : '<button data-a="f">Toggle full screen</button>'}<button data-a="b">Back</button></div></div>`,
      { m: () => { opt.music = !opt.music; saveOpt(); draw(0); }, s: () => { opt.sfx = !opt.sfx; saveOpt(); draw(1); }, h: () => { opt.hints = { auto: 'on', on: 'off', off: 'auto' }[opt.hints]; saveOpt(); draw(2); }, f: fullscreen, b: back }, 'dim', back); if (at) ui.querySelectorAll('button')[at].focus(); };
    draw(0);
  }
  function resume() { show(null); down.clear(); edge.clear(); state = 'play'; Sound.music(true, W.level); }
  function pause() {
    post(); state = 'pause'; Sound.music(false); Sound.roll(0);
    show(`<div class="panel"><h2>Paused</h2><div class="menu"><button data-a="r">Resume</button><button data-a="t">Restart from save point</button><button data-a="h">How to play</button><button data-a="o">Options</button><button data-a="q">Quit to menu <small>keeps your last save</small></button>${inf() ? '' : '<button data-a="e">End run <small>and send score</small></button>'}</div></div>`,
      { r: resume, t: () => inf() ? startInf() : start(store.get('save', null)), h: () => help(pause), o: () => options(pause), q: menu, e: endRun }, 'dim', resume);
  }
  function gameOver() {
    state = 'over'; Sound.music(false); Sound.roll(0); Sound.play('over'); const s = store.get('save', fresh());
    show(`<div class="panel"><h2>Wiped out!</h2><p>Score ${Math.round(S.score)}, level ${W.level}.${s.score > 0 ? `<br>Your last save has ${s.score} points. Retrying costs up to 500 of them.` : ''}</p><div class="menu"><button data-a="t">Retry from save point</button><button data-a="e">End run <small>and send score</small></button></div></div>`,
      { t: () => start(Object.assign({}, s, { score: Math.max(0, s.score - 500), hearts: MAX_HEARTS })), e: endRun });
  }
  function endRun() {
    state = 'over'; const sc = Math.round(S.score), best = Online.submit('c', sc); store.del('save'); Online.sync(); const at = Online.board('c').findIndex(x => x.i === Online.id) + 1;
    show(`<div class="panel"><h2>${best ? 'New personal best!' : 'Run over'}</h2><p>${sc} points, level ${W.level} of ${LAST}.${best ? ` That puts you ${ordinal(at)} on the board.` : ` Your best is ${Online.mine('c')}.`}</p><div class="menu"><button data-a="n">New run</button><button data-a="i">Infinity mode</button><button data-a="s">High scores</button><button data-a="m">Main menu</button></div></div>`, { n: () => start(), i: startInf, s: () => { demo(); scores(menu); }, m: menu });
  }

  /* ---------- simulation tick ---------- */
  function tick(dt) {
    if (state === 'play' || state === 'dying' || state === 'menu') {
      const n = Math.max(1, Math.round(dt * 120)), h = dt / n;
      for (let i = 0; i < n && state !== 'over'; i++) W.update(h, state === 'menu' ? null : state === 'play' ? readInput(i === 0) : noInput());
      const P = W.player;
      if (state === 'play') { S.score += Math.max(0, P.x - S.dist) / 12; S.dist = P.x; S.level = W.level;
        const ahead = new Set(W.bots.filter(b => b.x > P.x).map(b => b.name)); if (prevAhead) for (const b of W.bots) if (prevAhead.has(b.name) && !ahead.has(b.name) && W.time - (lastTake[b.name] || -9) > 8) { lastTake[b.name] = W.time; S.score += 100; pop(`Passed ${b.name} +100`, '#b9f5c0', P.x + 40, sy(P) - 150); } prevAhead = ahead; }
      if (state === 'dying' && (overT -= dt) <= 0) gameOver();
      Sound.roll(state !== 'play' || W.count > 0 || P.tumble > 0 ? 0 : P.grind ? 0.12 : P.ground && P.mode === 'road' ? 0.2 : 0.02);
      theme = mixTheme(theme, themeOf(W.level), Math.min(1, dt * 0.9));
      lead = lerp(lead, P.leap > 0 ? LEAD + 140 : LEAD, Math.min(1, dt * 2.5)); cam = P.x - lead;
      if (P.leap > 0) puff(P.x - 30, sy(P) - 10, 2, Math.random() < 0.5 ? '#8ff0ff' : '#ffffff', 130);
      for (const r of W.riders) if (r.grind && Math.random() < 0.5 && Math.abs(r.x - P.x) < 1000) parts.push({ x: r.x - 14, y: sy(r), vx: -80 - Math.random() * 160, vy: -Math.random() * 150, t: 0.3, s: 2.4, col: '#ffd76a' });
      for (const q of parts) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 520 * dt; } parts = parts.filter(q => q.t > 0);
      for (const q of pops) { q.t -= dt; q.y -= 38 * dt; q.x += P.v * dt; } pops = pops.filter(q => q.t > 0);
      if (flying) { flying.x += flying.vx * dt; flying.vy -= 1500 * dt; flying.y = Math.max(0, flying.y + flying.vy * dt); if (!flying.y) flying.vy *= -0.4; flying.rot += dt * 11; flying.vx *= 0.985; }
      if (banner && (banner.d -= dt) <= 0) banner = null; shake = Math.max(0, shake - 30 * dt);
      for (const f of flake) { f.y += (40 + f.s * 32) * dt * (1 + theme.fall * 0.3); f.x -= (P.v * 0.25 * f.s * 0.5 + 20 + theme.fall * 70) * dt; if (f.y > VH) f.y = -5; if (f.x < -5) f.x += VW + 10; }
    }
  }

  /* ---------- drawing ---------- */
  const text = (t, x, y, size, col, al, w) => { c.font = `${w || 800} ${size}px ${FONT}`; c.textAlign = al || 'left'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(16,26,52,.8)'; c.lineWidth = size * 0.2; c.strokeText(t, x, y); c.fillStyle = col || '#fff'; c.fillText(t, x, y); };
  function poseOf(r) {
    const m = r.tumble > 0 ? 'tumble' : r.leap > 0 ? 'leap' : r.mode === 'bank' ? (r.ground && r.depth >= 1 ? 'run' : 'runair') : r.grind ? 'grind' : r.duck > 0 ? 'duck' : r.ground ? 'ride' : 'air';
    let tilt = 0; if (r.leap > 0) tilt = -0.22 + 0.4 * (1 - r.leap / r.leapT); else if (r.ramp) tilt = -0.38; else if (m === 'air') tilt = clamp(-r.vy / 2600, -0.3, 0.25);
    return { mode: m, t: r.t, v: r.v, bal: r.bal, trick: Math.max(0, r.trick) / 0.36, spin: r.spin, tilt, push: r.human && held('right') && state === 'play' };
  }
  function rider(r) {
    const x = r.x - cam, y = sy(r); if (x < -120 || x > VW + 120) return;
    const base = lerp(GY + r.lane, GY - BANK_H + 5, r.depth), k = Math.max(0.3, 1 - (base - y) / 260); ell(c, x, base + 1, 32 * k, 5.5 * k, 'rgba(12,18,36,.35)');
    if (r.inv > 0 && r.tumble <= 0 && r.human && Math.floor(r.t * 14) % 2) c.globalAlpha = 0.45;
    if (r.leap > 0) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) line(c, [[x - 24, y - 18 - i * 17], [x - 130 - 40 * Math.sin(r.t * 30 + i * 2), y - 14 - i * 17]], 'rgba(90,220,255,.4)', 7 - i); c.restore(); }
    c.save(); c.translate(x, y); drawRider(c, r.kind, poseOf(r)); c.restore(); c.globalAlpha = 1;
    if (r.tumble > 0) for (let i = 0; i < 4; i++) { const a = r.t * 6 + i * 1.57; text('★', x + Math.cos(a) * 34, y - 88 + Math.sin(a) * 9, 17, '#ffe27a', 'center'); }
    if (r.human && r.grind) { const w = 78; rr(c, x - w / 2 - 3, y - 122, w + 6, 14, 7, 'rgba(16,26,52,.8)'); rr(c, x - w / 2, y - 119, Math.max(6, w * r.bal), 8, 4, r.bal > 0.55 ? '#6fe08a' : r.bal > 0.3 ? '#ffd34d' : '#ff5a5a'); if (r.bal < 0.7) keycap(KN.jump, x, y - 146, true); }
  }
  function keycap(k, x, y, hot) { const f = hot ? 1 + 0.08 * Math.sin(performance.now() / 60) : 1; c.save(); c.translate(x, y); c.scale(f, f); c.font = `800 21px ${FONT}`; const w = Math.max(38, c.measureText(k).width + 24); rr(c, -w / 2, -15, w, 36, 8, hot ? '#2f8a4e' : '#a98d5c'); rr(c, -w / 2, -19, w, 34, 8, hot ? '#7dee9d' : '#fff7e0'); c.fillStyle = '#2c2118'; c.textAlign = 'center'; c.fillText(k, 0, 6); c.restore(); }
  function hints() {
    const P = W.player; if (state !== 'play' || P.tumble > 0 || P.leap > 0 || opt.hints === 'off') return; const know = t => opt.hints === 'auto' && (seen[t] || 0) >= 5;
    const J = P.v * HALF_AIR;
    if (P.mode === 'bank') {
      for (const o of W.near(P.x - 30, P.x + 30)) if (o.type === 'tunnel') { for (const b of o.bank) { const d = b.x + b.w / 2 - P.x; if (!know('bank') && !P.ghost.has(b) && d > -20 && d < 800) keycap(KN.jump, b.x + b.w / 2 - cam, GY - BANK_H - b.h - 40, d < J * 1.3); } if (P.x > o.x + o.w - P.v * 0.3) keycap(KN.up, P.x - cam, sy(P) - 124, P.x > o.x + o.w); else keycap(KN.up, o.x + o.w + 60 - cam, GY - BANK_H - 60, false); } return;
    }
    for (const o of W.near(P.x + 5, P.x + 950)) {
      const a = ACTION[o.type]; if (!a || know(o.type) || P.ghost.has(o) || P.grind === o) continue; let x = o.x + Math.min(o.w / 2, 60), y = GY - o.h - 60, d = o.x - P.x, hot;
      if (o.type === 'stoat') { const m = stoatMeets(o, o.bx - P.x, Math.max(60, P.v), W.time); if (o.bx - P.x > 520 || o.bx < P.x) continue; keycap(m ? KN.brake : 'GO!', o.bx - cam, GY - 142, m); continue; }
      if (o.type === 'ball') { x = o.bx; d = o.bx - P.x; hot = d < (P.v - o.vx) * HALF_AIR * 1.3; y -= 14; }
      else if (o.type === 'rail') hot = d < P.v * 0.95; else if (a === KN.jump) { x = o.x + o.w / 2; d = x - P.x; hot = d < J * 1.3; y = GY - 118; } else if (a === KN.duck) { x = o.type === 'swing' ? o.cx : o.x + o.w / 2; y = GY - 196; hot = d < 150; } else if (a === KN.up) { x = o.x + 30; y = GY - 140; hot = d < o.lead; } else { x = o.x + o.w / 2; y = GY - 60; hot = false; }
      if (x + 40 > P.x) keycap(a, x - cam, y, hot && d > -30);
    }
  }
  function hud() {
    const P = W.player, L = W.cur();
    const R = VW / HZ, I = inf(), big = I ? `${metres()} m` : String(Math.round(S.score)); c.save(); c.scale(HZ, HZ);
    text(big, 28, 50, I ? 46 : 36, I ? '#9ff0ff' : '#fff'); if (S.combo >= 5 && !I) text(`x${1 + Math.min(4, Math.floor(S.combo / 5))}`, 36 + c.measureText(big).width, 50, 24, '#ffe27a');
    if (I) text(`best ${Math.max(Online.mine('i'), metres())} m`, 28, 87, 19); else for (let i = 0; i < MAX_HEARTS; i++) drawHeart(c, 42 + i * 34, 80, 1.25, i < S.hearts);
    drawAcorn(c, 160, 80, 0); text(`${S.acorns}/${ACORNS_PER_HEART}`, 176, 87, 19);
    drawDiamond(c, 42, 122, 1.15, W.time); text(`${P.diamonds}`, 64, 130, 23); if (P.diamonds > 0) { text(PHONE ? '' : 'press E', 92 + (P.diamonds > 9 ? 12 : 0), 129, 17, '#bff3ff'); }
    text(ordinal(W.rank(P)), R - 28, 58, 46, W.rank(P) === 1 ? '#ffe27a' : '#fff', 'right'); text(I ? `Zone ${W.level - LAST}` : `Level ${W.level} of ${LAST}`, R - 28, 86, 20, '#fff', 'right');
    const bw = Math.min(620, R - 560), bx = R / 2 - bw / 2 + 20, at = x => bx + bw * clamp((x - L.x0) / (L.x1 - L.x0), 0, 1); rr(c, bx - 6, 32, bw + 12, 16, 8, 'rgba(16,26,52,.65)'); rr(c, bx, 37, Math.max(6, at(P.x) - bx), 6, 3, '#7dd8f0');
    for (const s of L.saves) { const x = at(s.x); line(c, [[x, 50], [x, 26]], '#fff', 2.5); poly(c, [[x, 24], [x + 13, 29], [x, 34]], s.hit ? '#3fbf7f' : '#e2963a'); } drawDiamond(c, bx + bw + 4, 40, 0.95);
    for (const r of [...W.bots, P]) drawFace(c, r.kind, at(r.x), 41, r.human ? 0.95 : 0.66); c.restore();
    if (PHONE) { const g = $('#gem'), v = String(P.diamonds); if (g.dataset.n !== v) { g.dataset.n = v; g.classList.toggle('none', !P.diamonds); g.querySelector('b').textContent = v; } }
  }
  function render() {
    c.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0); c.globalAlpha = 1; if (OY) c.translate(0, -OY); if (shake > 0) { c.translate(VW / 2 + (Math.random() - 0.5) * shake, VH / 2 + (Math.random() - 0.5) * shake); c.scale(1.025, 1.025); c.translate(-VW / 2, -VH / 2); }
    const time = W.time; drawBackdrop(c, cam, theme, time);
    const obs = [...W.near(cam - 300, cam + VW + 200)], at = (x, y, f) => { c.save(); c.translate(x - cam, y); f(); c.restore(); };
    for (const L of W.levels) for (const s of L.saves) if (Math.abs(s.x - cam - VW / 2) < 1100) at(s.x, GY, () => drawSave(c, s, time));
    for (const o of obs) if (o.type === 'tunnel') at(o.x, GY, () => drawBank(c, o, theme));
    drawRoad(c, cam, theme);
    for (const L of W.levels) if (Math.abs(L.x1 - cam - VW / 2) < 1100) at(L.x1, GY, () => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#22283a'; c.fillRect(-14 + j * 14, -38 + i * 13, 14, 13); } drawArch(c, '', false); });
    for (const o of obs) if (o.type === 'ice') at(o.x, GY, () => drawObsBack(c, o, time)); for (const o of obs) if (o.type !== 'ice') at(o.x, GY, () => drawObsBack(c, o, time));
    for (const L of W.levels) for (const a of L.acorns) if (!a.got && a.x > cam - 20 && a.x < cam + VW + 20) drawAcorn(c, a.x - cam, GY - a.y - (a.bank ? BANK_H - 5 : 0), time);
    for (const o of obs) if (o.type === 'stoat' && o.z < 0.3) at(o.bx, GY, () => stoatAt(c, o, 0, time));
    const rs = [...W.riders].sort((a, b) => a.lane - b.lane);
    for (const r of rs) if (r.mode === 'bank' && r.tumble <= 0 || r.mode === 'bank' && r.depth > 0.5) at(r.x, GY + r.lane, () => drawBoard(c, r.kind, r.t * r.v / 8));
    for (const o of obs) if (o.type === 'snow' || o.type === 'rail' || o.type === 'high' || o.type === 'tunnel') continue; else at(o.x, GY, () => drawObsFront(c, o, time, theme));
    for (const r of rs) if (r.depth < 0.5 && !r.human) rider(r);
    for (const r of rs) if (r.depth < 0.5 && r.human) rider(r);
    if (flying) { c.save(); c.translate(flying.x - cam, GY - flying.y - 8); c.rotate(flying.rot); c.translate(0, 12); drawBoard(c, 'human', 0); c.restore(); }
    for (const o of obs) if (o.type === 'snow' || o.type === 'rail' || o.type === 'high' || o.type === 'tunnel') at(o.x, GY, () => drawObsFront(c, o, time, theme));
    for (const r of rs) if (r.depth >= 0.5) rider(r);
    for (const q of parts) { c.globalAlpha = Math.min(1, q.t * 3); c.fillStyle = q.col; c.beginPath(); c.arc(q.x - cam, q.y, q.s, 0, TAU); c.fill(); } c.globalAlpha = 1;
    for (const L of W.levels) if (Math.abs(L.x1 - cam - VW / 2) < 1100) at(L.x1, GY, () => drawArch(c, L.n >= LAST ? (L.n === LAST ? 'INFINITY' : `ZONE ${L.n + 1 - LAST}`) : `LEVEL ${L.n + 1}`, true));
    drawForeground(c, cam, theme); if (OY) { c.fillStyle = rgb(mix(theme.snow, theme.f1, 0.4)); c.fillRect(0, VH - 1, VW, OY + 8); }
    for (const o of obs) if (o.type === 'stoat' && o.z >= 0.3) at(o.bx, GY, () => stoatAt(c, o, 0, time));
    if (theme.tint[0] < 254 || theme.tint[1] < 254) { c.globalCompositeOperation = 'multiply'; c.fillStyle = rgb(theme.tint); c.fillRect(-20, -20, VW + 40, VH + 40 + OY); c.globalCompositeOperation = 'source-over'; }
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = clamp((262 - theme.tint[1]) / 70, 0.12, 0.8); for (const L of W.levels) for (const s of L.saves) if (Math.abs(s.x - cam - VW / 2) < 1100) c.drawImage(Sprites.glow, s.x - cam - 146, GY - 190, 280, 260); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(255,255,255,.85)'; const n = Math.min(flake.length, 60 + theme.fall * 40); for (let i = 0; i < n; i++) { const f = flake[i]; c.beginPath(); c.arc(f.x + Math.sin(time * 1.5 + f.p) * 9, f.y, f.s, 0, TAU); c.fill(); }
    if (theme.fall > 1.6) { c.fillStyle = `rgba(228,236,244,${(theme.fall - 1.6) * 0.13})`; c.fillRect(0, 0, VW, VH + OY); }
    if (state === 'menu') return;
    c.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0); c.translate(0, -OY); hints();
    for (const q of pops) { c.globalAlpha = Math.min(1, q.t * 2.5); text(q.txt, clamp(q.x - cam, 150, VW - 200), q.y, 22, q.col, 'center'); } c.globalAlpha = 1; c.translate(0, OY); hud();
    if (W.count > 0) text(String(Math.ceil(W.count / 0.8)), VW / 2, 350, 130, '#fff', 'center');
    if (banner && !(W.count > 0 && banner.m < 1)) { const a = Math.min(1, banner.d * 3, (banner.m - banner.d) * 5 + 0.05); c.globalAlpha = Math.max(0, a); text(banner.t, VW / 2, 176, 52, '#fff', 'center'); if (banner.sub) text(banner.sub, VW / 2, 212, 23, '#ffe9b0', 'center'); c.globalAlpha = 1; }
  }
  function resize() {
    const st = $('#stage'), w = st.clientWidth, h = st.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (PHONE) VW = Math.round(clamp(VH * w / Math.max(1, h), 1080, 1750));
    cv.height = Math.round(clamp(h * d, 360, PHONE ? 720 : 1080)); cv.width = Math.round(cv.height * VW / VH);
  }
  addEventListener('resize', resize);

  buildSprites(); resize(); saveOpt(); demo(); menu(); Online.sync();
  let last = performance.now(), manual = false;
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!manual) { if (dt > 0) tick(dt); render(); } requestAnimationFrame(frame); }
  requestAnimationFrame(frame);
  // Small hook for automated checks (tests/).
  window.FW = { get W() { return W; }, get S() { return S; }, get state() { return state; }, start, menu, metres, step(sec, ai) { manual = true; for (let t = 0; t < sec && (state === 'play' || state === 'dying'); t += 1 / 60) { if (ai) { const i = W.think(W.player); down.clear(); edge.clear(); down.add('Space'); for (const [k, v] of [['jump', i.jump || i.q], ['w', i.w]]) if (v) edge.add(k); if (i.duck) down.add('KeyS'); if (i.left) down.add('KeyA'); } tick(1 / 60); } render(); }, live() { manual = false; down.clear(); last = performance.now(); } };
})();
