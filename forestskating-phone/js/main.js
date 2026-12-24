'use strict';
(() => {
  const $ = s => document.querySelector(s), cv = $('#game'), c = cv.getContext('2d', { alpha: false }), hv = $('#hud'), h2 = hv.getContext('2d'), ui = $('#ui');
  const store = {
    get(k, d) { try { const v = localStorage.getItem('forestskating.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('forestskating.' + k, JSON.stringify(v)); } catch (e) { /* private mode: play without saving */ } },
    del(k) { try { localStorage.removeItem('forestskating.' + k); } catch (e) { /* same */ } },
  };
  const opt = Object.assign({ music: true, sfx: true, hints: 'auto' }, store.get('options', {}));
  const OY = PHONE ? 66 : 0, HZ = PHONE ? 1.18 : 1, LEAD = PHONE ? 350 : 300, HUD_H = 172;
  const inf = () => W && W.level > LAST, metres = () => Math.max(0, Math.floor((W.player.x - levelStart(LAST + 1) - 60) / PX_PER_M));
  const seen = store.get('seen2', {});
  let W, state = 'menu', S, cam = 0, lead = LEAD, shake = 0, parts = [], pops = [], banner = null, overT = 0, lastTake = {}, prevAhead = null, flying = null, escape = null, hudT = 0, talk = null, camp = null, clock = 0, acc = 0, robot = null, sentHome = false, frost = 0, night = 0;
  /* The fire you sit at, or have just left. */
  const fireX = () => { const L = W.levels.find(L => L.n === (W.camp ? W.camp.n : W.level - 1)); return (L ? L.x1 : W.cur().x0) + 450; };
  const flake = Array.from({ length: PHONE ? 60 : 130 }, () => ({ x: Math.random() * 1750, y: Math.random() * 790, s: 0.3 + Math.random() * 0.62, p: Math.random() * 6 }));
  const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const esc = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

  /* ---------- run state ---------- */
  const fresh = () => ({ score: 0, diamonds: 1, hearts: MAX_HEARTS, acorns: 0, combo: 0, level: 1, cp: 0, cup: {}, who: store.get('who', 'human'), rivals: null, rid: Online.newId(), signed: '', balls: 0, seed: Math.floor(Math.random() * 1e6) + 1 });
  const snapshot = () => {
    if (S.net) return;
    const d = { score: Math.round(S.score), diamonds: W.player.diamonds, hearts: S.hearts, acorns: S.acorns, level: W.level, cp: W.cp, cup: S.cup, who: S.who, rivals: S.rivals, rid: S.rid, signed: S.signed, balls: W.player.balls, seed: S.seed };
    if (!inf()) store.set('save', d); else store.set('inf', Object.assign(d, { score: 0 }));
  };
  const cupList = () => W.riders.map(r => ({ r, p: S.cup[r.kind] || 0 })).sort((a, b) => b.p - a.p || a.r.i - b.r.i);
  const leader = () => { let k = null, m = 0; for (const r of W.riders) if ((S.cup[r.kind] || 0) > m) { m = S.cup[r.kind]; k = r.kind; } return k; };
  function start(save) {
    lobbyOn = false; S = Object.assign(fresh(), save, { combo: 0 }); if (!CAST[S.who]) S.who = 'human'; S.cup = Object.assign({}, S.cup); parts = []; pops = []; flying = talk = camp = prevAhead = null; lastTake = {}; sentHome = false; frost = night = 0;
    W = new World({ level: S.level, cp: S.cp, seed: S.seed, ev: onEvent, humans: S.net ? S.net.humans : [{ kind: S.who }], me: S.net ? S.net.me : 0, rivals: S.rivals }); acc = 0; S.rivals = W.bots.map(b => b.kind); W.player.balls = Math.max(W.player.balls, S.balls || 0); W.player.diamonds = S.diamonds; S.dist = W.player.x; S.lead = leader(); warm();
    lead = LEAD; cam = W.player.x - lead; Bg.set(S.level); state = 'play'; show(null); Sound.music(true, S.level); snapshot(); fixZoom();
    if (inf()) say('INFINITY MODE', metres() > 5 ? `Carrying on from ${metres()} m` : 'No game over. How far can you go?', 2.8); else say(`LEVEL ${S.level}`, levelName(S.level) + (S.cp ? `, save point ${S.cp}` : ''), 2.6);
    Sound.play('count');
  }
  /* Hands on the ice: the whole level again with one heart. Playing together, back to your last save point. */
  function backToStart() {
    sentHome = false; const P = W.player; Sound.play('back');
    if (S.net) { let x = W.cur().x0 + 60; for (const s of W.cur().saves) if (s.x <= P.x) x = s.x; W.moveTo(P, x); P.v = 0; S.dist = x; say('BACK YOU GO', 'Hands off the ice next time!', 2.4); return; }
    start({ score: S.score, diamonds: P.diamonds, hearts: 1, acorns: S.acorns, level: W.level, cp: 0, cup: S.cup, who: S.who, rivals: S.rivals, rid: S.rid, signed: S.signed, seed: S.seed }); say('BACK TO THE START', inf() ? 'Hands off the ice next time!' : 'One heart left. Hands off the ice!', 3);
  }
  const warm = () => W.riders.forEach(r => sheet(r.kind));
  function demo() {
    state = 'menu'; S = fresh(); parts = []; pops = []; flying = talk = camp = banner = null; W = new World({ level: 1 + Math.floor(Math.random() * 3), seed: S.seed, ev: onEvent, humans: [{ kind: S.who }] }); W.count = 0; W.player.diamonds = 0; W.riders.forEach(r => { r.x += 2500; r.v = baseSpeed(W.level); });
    warm(); Bg.set(W.level); lead = LEAD; cam = W.player.x - lead; Sound.music(false); h2.clearRect(0, 0, hv.width, hv.height);
  }
  const say = (t, sub, d) => { banner = { t, sub, d, m: d }; };
  const pop = (txt, col, x, y) => { if (state === 'play') { if (pops.length > 7) pops.shift(); pops.push({ txt, col: col || '#fff', x: x === undefined ? W.player.x : x, y: y === undefined ? sy(W.player) - 108 : y, t: 1.1 }); } };
  const speak = (r, t, d) => { talk = { r, t, d: d || 2.4 }; };
  /* The race moves in fixed steps; the picture is drawn in between them, so motion is even on 60, 90 and 120 Hz screens. */
  let between = 1; const jumpy = r => r.px === undefined || Math.abs(r.x - r.px) > 40, rx = r => jumpy(r) ? r.x : lerp(r.px, r.x, between), ry = r => jumpy(r) ? r.y : lerp(r.py, r.y, between);
  const sy = r => lerp(GY + r.lane, GY - BANK_H + 5 + r.lane * 0.2, r.depth) - ry(r) - Math.sin(Math.PI * r.depth) * 46;
  function puff(x, y, n, col, sp, up) { if (PHONE) n = Math.ceil(n * 0.4); for (let i = 0; i < n && parts.length < (PHONE ? 40 : 300); i++) parts.push({ x, y, vx: (Math.random() - 0.5) * sp, vy: -Math.random() * (up || sp), t: 0.4 + Math.random() * 0.5, s: 0.35 + Math.random() * 0.7, col }); }
  const award = (base, label) => { const m = 1 + Math.min(4, Math.floor(S.combo / 5)), p = base * m; S.score += p; pop(`${label ? label + ' ' : ''}+${p}`, m > 1 ? '#ffe27a' : '#fff'); };
  const PLACE_BONUS = [0, 2000, 1200, 700, 400, 200];
  const LINES = { // [came in before you, came in after you]
    human: ['Nice race!', 'Who puts a tree on a road?'], fox: ['Too slow! I already had cocoa.', 'Hmph. My wheels were cold.'], moose: ['Antlers first over the line!', 'My antlers got stuck in the tree.'], hare: ['I even had time for a nap.', 'I stopped for a nap. Again.'],
    bear: ['Woken up in winter and still faster!', 'I should be hibernating.'], squirrel: ['And I found nine acorns!', 'I was counting my acorns.'], owl: ['I saw that finish coming.', 'Daylight is not my thing.'], elf: ['Light sleigh traffic today.', 'Those were MY presents out there!'] };
  const OUCH = ['Ouch!', 'Who put that there?', 'My board!', 'That stoat again!'], BYE = ['See you at the fire!', 'Bye bye!', 'Coming through!', 'Keep up!'], HIT = ['Hey! Cold!', 'Right in the ear!', 'You will get that back!', 'Not the scarf!'], any = l => l[Math.floor(Math.random() * l.length)];

  function onEvent(e, d) {
    const P = W && W.player, live = state === 'play', mine = d && (d === P || d.r === P), x = d && (d.r || d).x, y = d && (d.lane !== undefined ? sy(d) : d.r ? sy(d.r) : GY), vis = x > cam - 50 && x < cam + VW;
    const snd = n => { if (live) Sound.play(n); };
    switch (e) {
      case 'count': snd(d ? 'count' : 'go'); if (!d) say('GO!', '', 0.8); break;
      case 'jump': case 'hop': case 'kick': if (vis) puff(x - 14, y, 5, '#eaf3fb', 120, 80); if (mine) snd('jump'); break;
      case 'land': if (vis) puff(x, y, 6, '#eaf3fb', 170, 70); if (mine) snd('land'); break;
      case 'grind': if (mine) snd('grind'); break;
      case 'trick': if (mine) { snd('trick'); const t = TRICKS[d.tk]; if (live) award(t[2] * (d.vol ? 2 : 1), t[1]); } break;
      case 'grab': if (vis) puff(x + 10, y - 40, 8, '#eaf3fb', 160, 60); if (mine) snd('bail'); break;
      case 'pull': if (vis) puff(x + 14, y - 60, 3, '#ffffff', 90, 20); if (mine) snd('pull'); break;
      case 'bonk': if (vis) puff(x + 14, y - 70, 8, '#ffffff', 200, 120); if (mine) { snd('bonk'); S.combo = 0; shake = 6; pop('The stoat pushed you down!', '#ffb3a8', x + 60); } break;
      case 'top': if (mine) snd('back'); break;
      case 'throw': if (x > cam && x < cam + VW + 200) snd('squeak'); break;
      case 'bail': if (mine) { snd('bail'); pop('RUN!', '#9ff0ff'); } break;
      case 'back': if (mine) { snd('back'); if (live) award(100, 'Back on board'); } break;
      case 'slam': if (vis) { puff(d.x + 75, GY + 8, 18, '#eaf6ff', 420, 220); snd('crash'); if (live && Math.abs(d.x - P.x) < 700) shake = Math.max(shake, 9); } break;
      case 'shard': if (vis) { puff(d.x + 17, GY, 10, '#d4f1ff', 260, 200); snd('shard'); } break;
      case 'clear': if (live && mine) { const o = d.o, k = o.type || 'bank'; seen[k] = (seen[k] || 0) + 1; S.combo++; if (S.combo % 5 === 0 && S.combo <= 20) pop(`COMBO x${1 + S.combo / 5}`, '#ffe27a', undefined, sy(P) - 140); award({ snow: 30, high: 30, rail: 80, gap: 50, stoat: 80, icicle: 60, ball: 60, swing: 60, ice: 150, gate: 150, thump: 120, ramp: 10, climb: 150, hole: 40, fort: 60 }[o.type] || 40); } break;
      case 'pack': if (mine) { snd('pack'); pop(`Snowballs: ${d.balls}`, '#d4f1ff'); hudT = 0; } if (vis) puff(x, GY - 10, 6, '#ffffff', 160, 120); break;
      case 'fire': if (vis) { snd('throw'); puff(x + 20, y - 52, 3, '#ffffff', 80, 30); } hudT = 0; break;
      case 'splat': if (vis) puff(x + 8, y - 56, 16, '#ffffff', 300, 200); if (d.by === P && live) { snd('splat'); S.score += 150; pop(`Hit ${d.r.name}! +150`, '#b9f5c0', P.x + 40, sy(P) - 150); if (Math.random() < 0.7) speak(d.r, any(HIT), 1.8); } else if (mine) { snd('splat'); shake = 9; pop(`${d.by.name} hit you!`, '#ffb3a8', x + 40, sy(P) - 140); if (PHONE && navigator.vibrate) navigator.vibrate(40); } break;
      case 'sketchy': if (mine) { snd('bonk'); pop('Landed mid-trick!', '#ffb3a8'); } break;
      case 'stretch': if (mine && live) { say('LAST STRETCH', W.rank(P) === 1 ? 'Hold on to the lead!' : `${ordinal(W.rank(P))} now. Push!`, 1.8); snd('pass'); } break;
      case 'acorn': if (live && mine) { S.acorns++; S.score += 10; snd('acorn'); if (S.acorns >= ACORNS_PER_HEART) { S.acorns = 0; if (S.hearts < MAX_HEARTS) { S.hearts++; pop('+1 HEART', '#ff8f9b'); } else { S.score += 300; pop('Acorn feast +300', '#ffcf7a'); } } } puff(d.a.x, GY - d.a.y - (d.a.bank ? BANK_H : 0), 3, '#ffd98a', 100); break;
      case 'leap': puff(x, y, 26, '#8ff0ff', 380); if (mine) { snd('leap'); shake = 6; pop('DIAMOND LEAP!', '#9ff0ff'); } break;
      case 'line': if (mine && live) { say('FINISH!', '', 1.2); snd('pass'); } break;
      case 'save': if (S.net) { if (vis) puff(d.x, GY - 70, 12, '#ffd98a', 260); break; } if (live) { S.hearts = Math.min(MAX_HEARTS, S.hearts + 1); S.score += 200; snapshot(); store.set('seen2', seen); snd('save'); say('SAVE POINT', inf() ? `${metres()} m saved` : 'Progress saved, one heart restored', 2.2); puff(d.x, GY - 70, 20, '#ffd98a', 260); if (inf()) reportInf(); } break;
      case 'arrive': if (state === 'menu') break; S.cup[d.kind] = (S.cup[d.kind] || 0) + CUP[d.place - 1]; if (d !== P) { if (state === 'camp' || vis) Sound.play('arrive'); speak(d, LINES[d.kind][P.place ? 1 : 0], 3.2); } if (camp) campTable(); break;
      case 'finish':
        if (d.n <= LAST) { if (d.r !== P) break; if (state === 'play' || state === 'dying') enterCamp(d); else if (state === 'menu') W.leaveCamp(); break; }
        if (live) { P.diamonds++; S.level = W.level; say(`${metres()} METRES`, `Zone ${d.n - LAST} done, and a diamond for you`, 3); reportInf(); snapshot(); snd('finish'); Sound.music(true, W.level); puff(P.x + 60, GY - 200, 40, '#8ff0ff', 520); } break;
      case 'crash': if (vis) { puff(x, y - 10, 16, '#ffffff', 340, 260); if (!mine && live && Math.random() < 0.6) speak(d.r, any(OUCH), 1.6); }
        if (mine) { flying = { x, y: 20, vy: 420, vx: d.r.wall ? -140 : d.r.v0 * 0.55, rot: 0 }; shake = 14; snd('crash'); if (live) { S.combo = 0; if (!inf() && !S.net) S.hearts--; if (PHONE && navigator.vibrate) navigator.vibrate(70); pop(d.why, '#ffb3a8', x + 70, 250); if (S.hearts <= 0 && !inf()) { overT = 1.1; state = 'dying'; } } } break;
      case 'up': if (d === P) flying = null; break;
      case 'banish': if (vis) puff(x, y, 30, '#d4f1ff', 420, 340); if (mine) { frost = 2.3; shake = 18; snd('shard'); snd('crash'); banner = null; pops = []; flying = { x, y: 20, vy: 520, vx: d.v0 * 0.7, rot: 0 }; if (live) { S.combo = 0; if (!S.net && !inf()) S.hearts = 0; if (PHONE && navigator.vibrate) navigator.vibrate([90, 60, 90]); } } break;
      case 'sent': if (mine && live) sentHome = true; break;
    }
  }

  /* ---------- the rest area: wait by the fire, see who comes, collect cup points ---------- */
  function campPanel(d) {
    const b = PLACE_BONUS[d.place], lastOne = d.n === LAST;
    show(`<div class="sign">Camp ${esc(levelName(d.n))}</div><div class="panel camp"><h2>${['', 'You won the level!', 'Second place', 'Third place', 'Fourth place', 'Last, but here'][d.place]}</h2><p>+${b} points and ${d.place === 1 ? 'two diamonds' : 'a diamond'}. Hot juice by the fire${S.net ? '' : ': all hearts back'}.</p><table id="cup"></table><button data-a="go" disabled>${lastOne ? 'See who won the cup' : `On to ${levelName(d.n + 1)}`}</button><p id="rest"></p></div>${S.net ? `<div class="side">${chatBox(3)}</div>` : ''}`, { ...chatActs(() => { campPanel(d); campTable(); }), go: S.net ? () => Net.go() : lastOne ? ceremony : leaveCamp }, 'camp');
    drawChat();
  }
  function enterCamp(d) {
    state = 'camp'; const P = W.player, b = PLACE_BONUS[d.place]; if (S.hearts <= 0) S.hearts = 1; S.score += b; P.diamonds += d.place === 1 ? 2 : 1; S.hearts = MAX_HEARTS; Sound.play('finish'); puff(P.x + 60, GY - 200, 50, '#8ff0ff', 520); banner = null; pops = []; store.set('seen2', seen);
    down.clear(); edge.clear(); camp = { n: d.n, place: d.place, b };
    campPanel(d);
    campTable(); const k = camp; if (!S.net) setTimeout(() => { const q = ui.querySelector('.panel.camp button'); if (camp === k && q) { q.disabled = false; q.focus({ preventScroll: true }); } }, 1500);
  }
  const nameOf = r => r === W.player ? 'You' : esc(r.name);
  /* Playing together: the button waits for the last person, and then anybody can press it for everybody. */
  function campButton() {
    const q = ui.querySelector('.panel.camp button'); if (!q || !camp || !S.net) return; const out = W.riders.filter(r => r.human && !r.place);
    q.disabled = out.length > 0; q.innerHTML = out.length ? `Waiting for ${out.map(nameOf).join(', ')}` : camp.n === LAST ? 'See who won the cup' : `On to ${levelName(camp.n + 1)}`;
  }
  function faces() { ui.querySelectorAll('canvas[data-k]').forEach(k => { const g = k.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); drawFace(g, k.dataset.k, 24, 29, 0.86); }); }
  function campTable() {
    const t = $('#cup'); if (!t) return; const l = [...W.order, ...W.riders.filter(b => !b.place).sort((a, b) => b.x - a.x)], t0 = W.order.length ? W.order[0].ft : 0;
    t.innerHTML = `<tr><th></th><th></th><th></th><th class="n">level</th><th class="n">cup</th></tr>` + l.map(r => `<tr class="${r === W.player ? 'me' : ''}${r.place ? '' : ' wait'}"><td>${r.place || ''}</td><td><canvas width="92" height="80" data-k="${r.kind}"></canvas></td><td>${nameOf(r)}${S.net && r.place > 1 && r.ft ? ` <small>+${(r.ft - t0).toFixed(2)} s</small>` : ''}</td><td class="n">${r.place ? '+' + CUP[r.place - 1] : 'coming'}</td><td class="n"><b>${S.cup[r.kind] || 0}</b></td></tr>`).join(''); faces(); campButton();
  }
  function leaveCamp() {
    camp = talk = flying = null; W.leaveCamp(); S.level = W.level; S.dist = W.player.x; S.lead = leader(); prevAhead = null; state = 'play'; show(null); snapshot(); Sound.music(true, W.level); Sound.play('count');
    say(`LEVEL ${W.level}`, `${levelName(W.level)}. ${S.lead === S.who ? 'You lead the Forest Cup' : `${W.riders.find(r => r.kind === S.lead).name} leads the Forest Cup`}`, 2.6);
  }
  function ceremony() {
    if (W.camp) for (const r of [...W.riders].sort((a, b) => b.x - a.x)) if (!r.place) W.arrive(r);
    camp = null; state = 'over'; talk = null; const l = cupList(), at = l.findIndex(x => x.r === W.player) + 1, bonus = [0, 5000, 2500, 1200, 600, 300][at], net = S.net; S.score += bonus; const sc = Math.round(S.score); if (!net) { Online.note('c', sc); store.del('save'); } Sound.play('finish');
    // the endless road opens from here, as a run of its own
    const d = { level: LAST + 1, diamonds: W.player.diamonds, who: S.who, rivals: S.rivals };
    const next = () => afterRun('c', S.rid, [['Skate on: Infinity mode', () => start(d)], ['Main menu', menu]]);
    show(`<div class="panel"><h2>${at === 1 ? 'You won the Forest Cup!' : `${nameOf(l[0].r)} takes the Forest Cup`}</h2><p>${at === 1 ? 'The whole forest is cheering, even the stoats.' : `You came ${ordinal(at)}. There is always another winter.`} +${bonus} points.</p><div class="podium">${[1, 0, 2].map(i => `<div class="p${i + 1}"><canvas width="284" height="250" data-p="${l[i].r.kind}" data-w="${i}"></canvas><b>${nameOf(l[i].r)}</b><i>${l[i].p}</i></div>`).join('')}</div>${net ? '<div class="row"><button data-a="again">Race again</button><button data-a="out" class="quiet">Leave the room</button></div>' : `<button data-a="s">Write your name in the list <small>${sc} points</small></button>`}</div>`, { s: () => sign('c', sc, S.rid, next), again: lobby, out: quitRoom }, 'dim');
    ui.querySelectorAll('canvas[data-p]').forEach(k => { const g = k.getContext('2d'); g.setTransform(1.7, 0, 0, 1.7, 142, 236); drawRider(g, k.dataset.p, { mode: k.dataset.w === '0' ? 'cheer' : 'stand', u: 1.2 }); });
  }

  /* ---------- input ---------- */
  const down = new Set(), edge = new Set();
  const KEYS = { Space: 'jump', KeyS: 'duck', ArrowDown: 'duck', KeyW: 'w', ArrowUp: 'w', KeyE: 'e', Enter: 'e', KeyQ: 'f', ShiftLeft: 'f', ShiftRight: 'f', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Tjump: 'jump', Tduck: 'duck', Tup: 'w', Tleft: 'left', Tright: 'right', Tgem: 'e', Tfire: 'f' };
  addEventListener('keydown', ev => {
    Sound.init();
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const typing = ev.target.tagName === 'INPUT';
    if (!typing && (KEYS[ev.code] && (state === 'play' || state === 'dying') || ev.code === 'Space' && state !== 'play' && !ev.target.closest('button') || ev.code === 'ArrowUp' || ev.code === 'ArrowDown')) ev.preventDefault();
    if (state === 'play' && !ui.classList.contains('on')) { if (!ev.repeat && KEYS[ev.code]) { down.add(ev.code); edge.add(KEYS[ev.code]); } if (ev.repeat) return; if (ev.code === 'Escape' || ev.code === 'KeyP') pause(); }
    else if (!typing && ui.classList.contains('on')) {
      const b = [...ui.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement);
      if (b.length && (ev.code === 'ArrowDown' || ev.code === 'ArrowRight')) b[(i + 1) % b.length].focus(); else if (b.length && (ev.code === 'ArrowUp' || ev.code === 'ArrowLeft')) b[(i - 1 + b.length) % b.length].focus();
      else if (ev.code === 'Escape' && !ev.repeat && escape) escape();
    }
    if (ev.code === 'KeyM' && !typing && !ev.repeat) { const v = !(opt.music || opt.sfx); opt.music = opt.sfx = v; saveOpt(); }
    if (ev.code === 'KeyF' && !typing && !ev.repeat) fullscreen();
  });
  addEventListener('keyup', ev => down.delete(ev.code));
  addEventListener('blur', () => { letGo(); if (state === 'play' && !S.net) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (state === 'play' && !S.net) pause(); } Sound.sleep(document.hidden); });
  addEventListener('pointerdown', () => Sound.init());

  /* Touch. Safari on iPhone ignores user-scalable=no, and touch-action does not stop double-tap zoom on
     positioned elements (WebKit bug 218015). What it does respect is a cancelled touch, so during play every
     touch on the page is cancelled and the buttons are worked from the raw touches. */
  const touches = new Map(), btnOf = k => document.querySelector(`#pad .btn[data-t="${k}"]`);
  const zoomed = () => !!window.visualViewport && visualViewport.scale > 1.02;
  function press(id, k, own) { touches.set(id, { k, own }); down.add('T' + k); edge.add(KEYS['T' + k]); const b = btnOf(k); if (b) b.classList.add('hit'); }
  function release(id) { const t = touches.get(id); if (!t) return; touches.delete(id); for (const o of touches.values()) if (o.k === t.k) return; down.delete('T' + t.k); const b = btnOf(t.k); if (b) b.classList.remove('hit'); }
  function letGo() { for (const id of [...touches.keys()]) release(id); down.clear(); }
  function fixZoom() { // came in already zoomed: writing the viewport tag again makes Safari return to 1:1
    if (!PHONE || !zoomed()) return; const m = $('meta[name=viewport]'), v = m.content; m.content = v.replace('initial-scale=1', 'initial-scale=1.001'); setTimeout(() => { m.content = v; scrollTo(0, 0); }, 60);
  }
  if (PHONE) {
    const hard = { passive: false }, padKey = n => { const b = n && n.closest && n.closest('#pad [data-t]'); return b ? b.dataset.t : null; }; let tap = null;
    document.addEventListener('touchstart', e => {
      Sound.init(); const menuTouch = !!e.target.closest('#ui');
      if (!menuTouch || e.touches.length > 1 && !zoomed()) e.preventDefault();
      if (menuTouch) { const t = e.changedTouches[0]; tap = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, b: e.target.closest('button') } : null; return; }
      for (const t of e.changedTouches) { const k = padKey(t.target); if (!k) continue; if (k === 'pause') { if (state === 'play') { letGo(); pause(); } return; } if (state === 'play') press(t.identifier, k, t.target.closest('.btn') !== null); }
    }, hard);
    document.addEventListener('touchmove', e => {
      if (!e.target.closest('#ui') || e.touches.length > 1 && !zoomed()) e.preventDefault();
      if (tap) { const t = e.changedTouches[0]; if (Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > 12) tap = null; }
      // a thumb can slide from one button to the next
      for (const t of e.changedTouches) { const h = touches.get(t.identifier); if (!h || !h.own) continue; const n = document.elementFromPoint(t.clientX, t.clientY), k = n && n.closest('.btn') ? padKey(n) : null; if (k && k !== h.k && k !== 'pause' && k !== 'gem' && k !== 'fire') { release(t.identifier); press(t.identifier, k, true); } }
    }, hard);
    document.addEventListener('touchend', e => {
      Sound.init(); for (const t of e.changedTouches) release(t.identifier);
      if (!e.target.closest('#ui')) { e.preventDefault(); return; }
      if (tap) { e.preventDefault(); const b = tap.b; tap = null; if (b && !b.disabled && b.isConnected) b.click(); }    // click at once, and no second tap for Safari to zoom on
    }, hard);
    document.addEventListener('touchcancel', e => { tap = null; for (const t of e.changedTouches) release(t.identifier); });
    for (const n of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(n, e => { if (!zoomed()) e.preventDefault(); }, hard);
    for (const n of ['dblclick', 'contextmenu', 'selectstart']) document.addEventListener(n, e => e.preventDefault());
    // the same buttons with a mouse, for trying it out on a computer
    addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; const k = padKey(e.target); if (k === 'pause') { if (state === 'play') pause(); } else if (k && state === 'play') press('mouse', k, true); }); addEventListener('pointerup', () => release('mouse'));
    if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (state === 'play') fixZoom(); });
  }
  const held = a => { for (const k of down) if (KEYS[k] === a) return true; return false; };
  function readInput(first) { const i = noInput(); i.uni = true; i.hold = held('jump'); i.duck = held('duck') || first && edge.has('duck'); i.left = held('left') || first && edge.has('left'); i.right = held('right') || first && edge.has('right'); if (first) { i.jump = edge.has('jump'); i.w = edge.has('w'); i.e = edge.has('e'); i.f = edge.has('f'); edge.clear(); } return i; }
  const fullscreen = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); };
  const saveOpt = () => { store.set('options', opt); Sound.set('music', opt.music); Sound.set('sfx', opt.sfx); };

  /* ---------- menus ---------- */
  function show(html, actions, cls, esc2) {
    escape = esc2 || null; letGo(); document.body.classList.toggle('playing', !html); ui.className = html ? 'on ' + (cls || 'dim') : ''; ui.innerHTML = html || ''; if (!html) { if (document.activeElement) document.activeElement.blur(); return; }
    ui.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => { Sound.init(); Sound.play('ui'); actions[b.dataset.a](b); }));
    const f = ui.querySelector('.menu button,button'); if (f && !PHONE) f.focus({ preventScroll: true });
  }
  const goFull = () => { if (PHONE && !document.fullscreenElement && document.documentElement.requestFullscreen) { try { const p = document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); } catch (e) { /* not on this phone */ } } };
  function menu() {
    if (state !== 'menu') demo();
    const s = store.get('save', null), f = store.get('inf', null), m = Online.mine('i'); let sure = false;
    const intro = go => { if (store.get('seenHelp2', false)) return go(); store.set('seenHelp2', true); help(go, 'Start skating'); };
    show(`<div><h1>Forest<br>skating</h1><p class="tag">Five races for the Forest Cup, then a road that never ends.</p><div class="menu">
      ${s ? `<button data-a="cont">Continue <small>level ${s.level}, ${s.score} points</small></button>` : ''}
      <button data-a="new">New run</button>${SERVER ? '<button data-a="net">Play together <small>experimental</small></button>' : ''}${f ? `<button data-a="cinf">Carry on in Infinity <small>best ${m} m</small></button>` : ''}<button data-a="inf">Infinity mode <small>${f ? 'from the start' : 'skip ahead, no game over'}</small></button><button data-a="scores">High scores</button><button data-a="help">How to play</button><button data-a="opts">Options</button></div></div>`,
    { cont: () => { goFull(); start(s); }, new: b => { if (s && !sure) { sure = true; b.innerHTML = 'New run <small>erases your save. Press again</small>'; return; } goFull(); intro(() => pick(who => start({ who }))); }, cinf: () => { goFull(); start(f); }, inf: () => { goFull(); intro(() => pick(who => start({ level: LAST + 1, who }))); }, help: () => help(menu), scores: () => scores(menu), net: () => { goFull(); party(); }, opts: () => options(menu) }, 'left');
  }
  const ABOUT = { human: 'Sticks, stones and a red jacket', fox: 'Pine cone wheels', moose: 'Skates on old antlers', hare: 'Hazelnut wheels, fast naps', bear: 'Half a log, should be asleep', squirrel: 'Paid for it in acorns', owl: 'A slab of slate, sees all', elf: 'Off duty until next December' };
  function pick(go, back = menu, taken = []) {
    const now = store.get('who', 'human');
    show(`<div class="panel"><h2>Who are you?</h2><div class="cast">${Object.keys(CAST).map(k => `<button data-a="${k}"${taken.includes(k) ? ' disabled' : ''}><canvas width="260" height="250" data-p="${k}"></canvas>${CAST[k]}<small>${ABOUT[k]}</small><small class="good">${TRAIT[k].txt}</small></button>`).join('')}</div><p>The ones you leave behind will race against you.</p></div>`, Object.fromEntries(Object.keys(CAST).map(k => [k, () => { store.set('who', k); go(k); }])), 'dim', back);
    ui.querySelectorAll('canvas[data-p]').forEach(k => { const g = k.getContext('2d'); g.setTransform(1.72, 0, 0, 1.72, 120, 236); drawRider(g, k.dataset.p, { mode: 'ride', u: 1 }); });
    const f = ui.querySelector(`[data-a="${now}"]`); if (f && !PHONE) f.focus();
  }
  const kb = k => `<kbd>${KN[k] === 'SPACE' ? 'Space' : PHONE && KN[k].length > 1 ? KN[k][0] + KN[k].slice(1).toLowerCase() : KN[k]}</kbd>`;
  const HELP = [
    ['snow', `${kb('jump')} Jump over snow, presents, logs and gaps. Hold for a higher jump.`], ['rail', `${kb('jump')} Hop on a rail, then balance with ${kb('left')} ${kb('right')}. It gets harder the longer it lasts.`], ['high', `Hold ${kb('duck')} to duck under high rails.`], ['climb', `${kb('up')} Grab on, then press ${kb('up')} again and again to climb over.`],
    ['stoat', `The big stoat can't be jumped. ${kb('brake')} until it moves aside, then pass.`], ['fort', `Stoats throw snowballs: jump the low ones, duck the high ones.`], ['tunnel', `${kb('up')} Run along the snowbank. ${kb('up')} again to land on your board.`], ['ice', 'Ice: hands off everything! One touch costs all your hearts and sends you back to the start.'],
    ['gate', `The great gate: ${kb('brake')} all the way to a stop, wait for the green light, then go.`], ['thump', `The ice thumper pounds the road on later levels. ${kb('brake')}, let it hit, and go when it lifts.`],
  ];
  function help(back, label) {
    show(`<div class="panel"><h2>How to play</h2><div class="help">${HELP.map((h, i) => `<div><canvas data-i="${i}" width="440" height="230"></canvas>${h[1]}</div>`).join('')}</div>
      <p><b>The race:</b> finishing order gives cup points, and everybody meets at the rest area after each level. Hold ${PHONE ? kb('right') : '<kbd>D</kbd>'} to push. That uses energy, which acorns give back. Skating right behind a rival gives you a slipstream: more speed and energy for free. Pick up snowballs and throw them with ${PHONE ? kb('fire') : '<kbd>Q</kbd>'}; jump when one comes at you. ${kb('jump')} in the air does a trick: more energy if you land it, a stumble if you don't.</p>
      <p>${PHONE ? 'The <b>diamond</b> button' : '<kbd>E</kbd>'} spends a diamond on a flying leap. Three hearts; save points and ${ACORNS_PER_HEART} acorns give one back.${PHONE ? '' : ' Arrow keys work too. <kbd>Esc</kbd> pause, <kbd>M</kbd> mute, <kbd>F</kbd> full screen.'}</p><button data-a="b">${label || 'Back'}</button></div>`, { b: back }, 'dim', back);
    ui.querySelectorAll('.help canvas').forEach(k => {
      const g = k.getContext('2d'), t = HELP[k.dataset.i][0]; g.fillStyle = '#bfe0f3'; g.fillRect(0, 0, 440, 230); g.fillStyle = '#f4faff'; g.fillRect(0, 110, 440, 60); g.fillStyle = '#535964'; g.fillRect(0, 150, 440, 60); g.fillStyle = '#fff'; g.fillRect(0, 206, 440, 30); const z = t === 'climb' ? 0.55 : t === 'gate' || t === 'thump' ? 0.45 : 0.86; g.translate(0, 182); g.scale(z, z); g.translate(0, -GY);
      const o = { type: t, x: 0, w: { snow: 130, rail: 330, high: 170, tunnel: 700, stoat: 84, ice: 300, climb: 210, fort: 44, gate: 84, thump: 150 }[t], per: 6, ph: t === 'thump' ? 0.44 : 0, h: { snow: 50, rail: RAIL_H, climb: 240 }[t] || 50, seed: 4, state: t === 'fort' ? 2 : 0, skin: t === 'climb' ? 'tree' : 0, bx: 42, z: 0, dz: 0, fx: 150, by: 76, rot: 1, lead: 200, tail: 100, bank: [{ x: 250, w: 46, h: 34, kind: 0 }] };
      const X = { snow: 200, rail: 130, high: 180, tunnel: 60, stoat: 330, ice: 130, climb: 400, fort: 230, gate: 480, thump: 460 }[t], P = { gate: [390, 0, 'ride'], thump: [340, 0, 'ride'], snow: [265, 72, 'air'], rail: [250, RAIL_H, 'grind'], high: [265, 0, 'duck'], climb: [452, 120, 'climb'], tunnel: [180, 100, 'run'], stoat: [150, 0, 'ride'], fort: [130, 0, 'duck'], ice: [270, 0, 'ride'] }[t], who = store.get('who', 'human');
      const ovw = VW; VW = 900; if (t === 'tunnel') bankAt(g, o, X); obsBack(g, o, X, 0.4); const rider = () => { g.save(); g.translate(P[0], GY - P[1]); drawRider(g, who, { mode: P[2], u: 1 }); g.restore(); };
      if (t !== 'tunnel') rider(); if (t === 'stoat') stoatAt(g, o, X, 0.4); else if (t !== 'climb') obsFront(g, o, X, 0.4); if (t === 'tunnel') rider(); VW = ovw;
    });
  }

  /* ---------- high scores: one long list each, one row per run ---------- */
  const UNIT = { c: '', i: ' m' }, TITLE = { c: 'Forest Cup', i: 'Infinity' };
  const rowsHtml = (l, k, id) => l.map((x, i) => `<tr class="${x.i === id ? 'me' : ''}"><td>${i + 1}</td><td>${x.input || esc(x.n)}</td><td class="n">${x.v}${UNIT[k]}</td></tr>`).join('');
  function scores(back, id) {
    let open = true; const done = () => { open = false; back(); };
    const table = k => { const l = Online.board(k); return `<div><h3>${TITLE[k]} <small>${l.length || ''}</small></h3><div class="list">${l.length ? `<table>${rowsHtml(l, k, id)}</table>` : '<p>Nobody yet. Be the first.</p>'}</div></div>`; };
    const draw = () => { show(`<div class="panel"><h2>High scores</h2><div class="boards">${table('c')}${table('i')}</div><p class="st">${{ loading: 'Fetching scores from everyone...', ok: 'Shared by everyone who plays.', offline: 'No connection. Showing the scores saved here; yours will be sent later.' }[Online.status] || ''}</p><button data-a="b">Back</button></div>`, { b: done }, 'dim', done); const m = ui.querySelector('tr.me'); if (m) m.scrollIntoView({ block: 'center' }); };
    const p = Online.sync(); draw(); p.then(() => { if (open && ui.querySelector('.boards')) draw(); });
  }
  /* Your row is already in the list, only the name is missing. */
  function sign(k, v, id, then) {
    Online.sync(); let name = ''; const l = Online.board(k).filter(x => x.i !== id); let at = l.findIndex(x => x.v < v); if (at < 0) at = l.length;
    const rows = l.slice(0, at).concat({ i: id, v, n: '', input: PHONE ? '<span id="nm"></span>' : '<input id="nm" maxlength="12" autocomplete="off" spellcheck="false" aria-label="Your name">' }, l.slice(at));
    const keys = PHONE ? `<div class="keys">${['QWERTYUIOPÅ', 'ASDFGHJKLÖÄ', 'ZXCVBNM-_'].map((r, i) => `<div>${[...r].map(q => `<button data-k="${q}">${q}</button>`).join('')}${i === 2 ? '<button data-k=" " class="wide">Space</button><button data-k="<" class="wide" aria-label="Delete">⌫</button>' : ''}</div>`).join('')}</div>` : '';
    show(`<div class="panel sign"><h2>${ordinal(at + 1)} on the ${TITLE[k]} list. Who was it?</h2><div class="list"><table>${rowsHtml(rows, k, id)}</table></div>${keys}<div class="row"><button data-a="ok" disabled>Save my name</button><button data-a="no" class="quiet">Leave it off the list</button></div></div>`,
      { ok: () => { const n = Online.cleanName(name); if (!n) return; Online.write(k, id, n, v); S.signed = n; then(id); }, no: () => then(null) }, 'dim');
    const nm = $('#nm'), set = n => { name = n.slice(0, 12); if (PHONE) nm.textContent = name; ui.querySelector('[data-a=ok]').disabled = !Online.cleanName(name); };
    ui.querySelector('tr.me').scrollIntoView({ block: 'center' });
    if (PHONE) ui.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { const q = b.dataset.k; set(q === '<' ? name.slice(0, -1) : name + (name && !name.endsWith(' ') ? q.toLowerCase() : q)); }));
    else { nm.focus({ preventScroll: true }); nm.addEventListener('input', () => set(nm.value)); nm.addEventListener('keydown', e => { if (e.key === 'Enter' && Online.cleanName(name)) ui.querySelector('[data-a=ok]').click(); }); }
  }
  /* Shown after signing: the list with your row lit up, then where to go next. */
  function afterRun(k, id, next) {
    const l = Online.board(k); show(`<div class="panel"><h2>${TITLE[k]} list</h2><div class="list tall">${l.length ? `<table>${rowsHtml(l, k, id)}</table>` : '<p>Nobody yet.</p>'}</div><div class="row">${next.map((n, i) => `<button data-a="${i}">${n[0]}</button>`).join('')}</div></div>`, Object.fromEntries(next.map((n, i) => [i, n[1]])), 'dim', menu); const m = ui.querySelector('tr.me'); if (m) m.scrollIntoView({ block: 'center' });
  }
  /* An infinity run keeps one row; once it has a name the row follows your distance. */
  function reportInf() { Online.note('i', metres()); if (S.signed) Online.write('i', S.rid, S.signed, metres()); }
  function options(back) {
    const lab = { auto: 'while learning', on: 'always', off: 'never' };
    const draw = at => { show(`<div class="panel"><h2>Options</h2><div class="menu"><button data-a="m">Music: ${opt.music ? 'on' : 'off'}</button><button data-a="s">Sound effects: ${opt.sfx ? 'on' : 'off'}</button><button data-a="h">Key hints: ${lab[opt.hints]}</button>${PHONE ? '' : '<button data-a="f">Toggle full screen</button>'}${SERVER && state === 'menu' ? `<button data-a="n">Name: ${esc(store.get('name', '') || 'not set')}</button>` : ''}<button data-a="b">Back</button></div></div>`,
      { m: () => { opt.music = !opt.music; saveOpt(); draw(0); }, s: () => { opt.sfx = !opt.sfx; saveOpt(); draw(1); }, h: () => { opt.hints = { auto: 'on', on: 'off', off: 'auto' }[opt.hints]; saveOpt(); draw(2); }, f: fullscreen, n: () => ask('What is your name?', 'The others see it when you play together.', store.get('name', ''), 12, 'Save', n => { const q = Online.cleanName(n); if (q) store.set('name', q); options(back); }, () => options(back)), b: back }, 'dim', back); if (at && !PHONE) ui.querySelectorAll('button')[at].focus(); };
    draw(0);
  }
  function resume() { fixZoom(); show(null); down.clear(); edge.clear(); state = 'play'; Sound.music(true, W.level); }
  function pause() {
    if (S.net) return show(`<div class="panel"><h2>The race goes on!</h2><div class="menu"><button data-a="r">Back to the race</button><button data-a="o">Options</button><button data-a="q">Leave the room <small>the computer takes your board</small></button></div></div>`, { r: () => show(null), o: () => options(pause), q: quitRoom }, 'dim', () => show(null));
    state = 'pause'; Sound.music(false); const I = inf(); if (I) reportInf();
    show(`<div class="panel"><h2>Paused</h2><div class="menu"><button data-a="r">Resume</button>${I ? '' : '<button data-a="t">Restart from save point</button>'}<button data-a="h">How to play</button><button data-a="o">Options</button><button data-a="q">Quit to menu <small>${I ? 'your place is kept' : 'keeps your last save'}</small></button>${I ? '' : '<button data-a="e">End run <small>and write your score</small></button>'}</div></div>`,
      { r: resume, t: () => start(store.get('save', null)), h: () => help(pause), o: () => options(pause), q: () => I ? quitInf() : menu(), e: endRun }, 'dim', resume);
  }
  function quitInf() {
    const m = metres(), keep2 = () => { const o = store.get('inf', null); if (o && o.rid === S.rid) store.set('inf', Object.assign(o, { signed: S.signed })); };
    if (m < 50) return menu(); state = 'over';
    const list = id => { keep2(); afterRun('i', id, [['Main menu', menu], ['Carry on', () => start(store.get('inf', null))]]); };
    if (S.signed) return list(S.rid); sign('i', m, S.rid, list);
  }
  function gameOver() {
    state = 'over'; Sound.music(false); Sound.play('over'); const s = store.get('save', fresh());
    show(`<div class="panel"><h2>Wiped out!</h2><p>Score ${Math.round(S.score)}, level ${W.level}.${s.score > 0 ? `<br>Your last save has ${s.score} points. Retrying costs up to 500 of them.` : ''}</p><div class="menu"><button data-a="t">Retry from save point</button><button data-a="e">End run <small>and write your score</small></button></div></div>`,
      { t: () => start(Object.assign({}, s, { score: Math.max(0, s.score - 500), hearts: MAX_HEARTS })), e: endRun });
  }
  function endRun() {
    state = 'over'; const sc = Math.round(S.score), who = S.who; Online.note('c', sc); store.del('save'); const next = id => afterRun('c', id, [['New run', () => pick(w => start({ who: w }))], ['Infinity mode', () => start({ level: LAST + 1, who })], ['Main menu', menu]]);
    if (sc < 1) return menu(); sign('c', sc, S.rid, next);
  }

  /* ---------- playing together: rooms, names, invitations ---------- */
  const TROUBLE = { full: 'Somebody was faster and has the server now. Try again to join them with their password, or come back later.', short: 'The password needs at least three letters.', key: 'That is not the right password.', code: 'That room is closed already. Try again to make your own.', seats: 'That room is full: five is the most.', wait: 'Too many wrong passwords. Wait a minute and try again.', net: 'The server does not answer. Check your connection, or try again later.' };
  let lobbyOn = false, talkLog = [], saidAt = 0;
  /* ---------- chat: in the room before the race and by the campfire ---------- */
  const QUICK = ['Wheels ready!', 'Mind the stoats!', 'Hands off the ice!', 'Eat my snow!', 'Nice skating!', 'Hot juice?'];
  const chatBox = (from = 0) => `<div class="chat"><div id="log"></div><div class="quick">${QUICK.map((q, i) => i < from ? '' : `<button data-a="q${i}">${q}</button>`).join('')}${PHONE ? '<button data-a="write">Write...</button>' : '<input id="say" maxlength="60" placeholder="Write and press Enter" autocomplete="off" aria-label="Chat message">'}</div></div>`;
  function sayIt(t) { const n = performance.now(); if (n - saidAt < 500) return false; saidAt = n; Net.chat(t); return true; }
  /* On a phone writing takes the whole screen; back() returns to where you were, unless the race has already gone on. */
  const chatActs = back => ({ ...Object.fromEntries(QUICK.map((q, i) => ['q' + i, () => sayIt(q)])), write: () => { lobbyOn = false; const was = state, c0 = camp, ret = () => { if (state === was && camp === c0) back(); }; ask('Say something', '', '', 60, 'Send', t => { sayIt(t); ret(); }, ret); } });
  function drawChat(keep) {
    const l = $('#log'); if (!l) return; l.innerHTML = talkLog.length ? talkLog.map(m => `<p class="${m.me ? 'me' : ''}"><b>${esc(m.n)}</b> ${esc(m.t)}</p>`).join('') : '<p class="none">Say hello!</p>'; l.scrollTop = l.scrollHeight;
    const i = $('#say'); if (i && !i.dataset.on) { i.dataset.on = 1; i.addEventListener('keydown', e => { if (e.key === 'Enter' && i.value.trim() && sayIt(i.value)) i.value = ''; }); if (keep) { i.value = keep.v; if (keep.f) i.focus({ preventScroll: true }); } }
  }
  /* One line of text. Phones get their own keys, because Safari zooms in on a text box. */
  function ask(title, note, val, max, label, ok, back) {
    let v = val || ''; const keys = PHONE ? `<div class="keys">${['1234567890', 'QWERTYUIOPÅ', 'ASDFGHJKLÖÄ', 'ZXCVBNM-'].map((r, i) => `<div>${[...r].map(q => `<button data-k="${q}">${q}</button>`).join('')}${i === 3 && title.startsWith('Say') ? '<button data-k="!">!</button><button data-k="?">?</button><button data-k=" " class="wide">Space</button>' : ''}${i === 3 ? '<button data-k="<" class="wide" aria-label="Delete">⌫</button>' : ''}</div>`).join('')}</div>` : '';
    show(`<div class="panel ask"><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}${PHONE ? '<div class="field"><span id="nm"></span></div>' : `<input id="nm" maxlength="${max}" autocomplete="off" autocapitalize="off" spellcheck="false">`}${keys}<div class="row"><button data-a="ok">${label}</button><button data-a="b" class="quiet">Back</button></div></div>`, { ok: () => { if (v.trim()) ok(v.trim()); }, b: back }, 'dim', back);
    const nm = $('#nm'), okB = ui.querySelector('[data-a=ok]'), set = t => { v = t.slice(0, max); if (PHONE) nm.textContent = v; okB.disabled = !v.trim(); }; if (!PHONE) { nm.value = v; nm.focus(); nm.select(); nm.addEventListener('input', () => set(nm.value)); nm.addEventListener('keydown', e => { if (e.key === 'Enter' && v.trim()) okB.click(); }); } set(v);
    if (PHONE) ui.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { const q = b.dataset.k; set(q === '<' ? v.slice(0, -1) : v + (title.startsWith('Room') ? q : v || /password|server/i.test(title) ? q.toLowerCase() : q)); }));
  }
  /* One click: a free server is yours to reserve with a password of your own; a taken one asks for its password.
     An invitation ({ code, key }) goes straight in. */
  function party(inv) {
    lobbyOn = false; if (state !== 'menu') demo(); const name = store.get('name', ''), who = store.get('who', 'human');
    if (!name) return ask('What is your name?', 'The others see it above your head.', '', 12, 'Next', n => { const q = Online.cleanName(n); if (q) store.set('name', q); party(inv); }, menu);
    if (inv) return enter(Net.join(inv.key, inv.code, name, who));
    const join = () => ask('Sorry, the server is taken!', 'Somebody is playing on it right now. If they are your friends, type their password to join. If not, try again a bit later.', '', 40, 'Join', k => enter(Net.join(k.toLowerCase(), '', name, who)), menu);
    const make = () => ask('Choose a password', 'The server is free! This reserves it for you and your friends. They join with the same password.', '', 40, 'Reserve the server', k => k.length < 3 ? trouble(TROUBLE.short) : enter(Net.create(k.toLowerCase(), name, who)), menu);
    let here = true; const quit = () => { here = false; menu(); }; show('<div class="panel"><h2>Is anybody there?</h2><p>Looking at the server.</p><button data-a="b">Back</button></div>', { b: quit }, 'dim', quit);
    Net.look().then(r => { if (!here) return; if (r.open === undefined) return trouble(TROUBLE.net); if (!r.open) return make(); if (r.open >= r.max) return join(); show('<div class="panel"><h2>Play together</h2><div class="menu"><button data-a="j">Join a room</button><button data-a="m">Make a new room</button><button data-a="b">Back</button></div></div>', { j: join, m: make, b: menu }, 'dim', menu); });
  }
  function enter(p) {
    show('<div class="panel"><h2>Knocking on the door...</h2><p>Connecting to the server.</p></div>', {}, 'dim');
    p.then(r => { if (r.ok) { talkLog = []; return lobby(); } trouble(TROUBLE[r.err] || TROUBLE.net); });
  }
  const trouble = t => show(`<div class="panel"><h2>Hmm</h2><p>${t}</p><div class="row"><button data-a="a">Try again</button><button data-a="b" class="quiet">Main menu</button></div></div>`, { a: () => party(), b: menu }, 'dim', menu);
  function quitRoom() { lobbyOn = false; Net.leave(); if (S.net) S.net = null; state = 'over'; menu(); }
  function lobby() { if (state !== 'menu') demo(); lobbyOn = true; Net.lobby(); drawLobby(); }
  function drawLobby(note) {
    const box = $('#say'), keep = box && { v: box.value, f: document.activeElement === box };
    const l = Net.list, here = l.filter(p => p.lobby), away = l.filter(p => !p.lobby), h = here.find(p => p.host), bots = 5 - here.length;
    show(`<div class="panel lobby"><h2>Password <span class="code">${esc(Net.key)}</span></h2><div class="people">${here.map(p => `<div class="${p.me ? 'me' : ''}"><canvas width="260" height="250" data-p="${p.k}"></canvas><b>${esc(p.n)}</b><small>${p.me ? 'You' : CAST[p.k]}</small></div>`).join('')}${'<div class="empty"><i>+</i><small>computer rival</small></div>'.repeat(Math.max(0, bots))}</div>
      <p>${away.length ? `${away.map(p => esc(p.n)).join(', ')} ${away.length > 1 ? 'are' : 'is'} still racing. You can start together when that cup is over.` : here.length < 2 ? 'The server is yours. Send the invitation to your friends, or tell them the password.' : `${here.length} people and ${bots} computer rival${bots === 1 ? '' : 's'}.`}</p>
      <div class="row">${Net.canStart ? `<button data-a="go"${away.length ? ' disabled' : ''}>Start the race</button>` : `<button disabled>Waiting for ${h ? esc(h.n) : 'the others'} to start</button>`}<button data-a="inv">${note || 'Invite friends'}</button><button data-a="who">Change character</button><button data-a="b" class="quiet">Leave</button></div>${chatBox()}</div>`,
    { ...chatActs(() => { lobbyOn = true; drawLobby(); }), go: () => Net.start(), inv: invite, who: () => { lobbyOn = false; pick(k => { Net.choose(k); lobbyOn = true; drawLobby(); }, () => { lobbyOn = true; drawLobby(); }, Net.taken); }, b: quitRoom }, 'dim', quitRoom); drawChat(keep);
    ui.querySelectorAll('canvas[data-p]').forEach(k => { const g = k.getContext('2d'); g.setTransform(1.72, 0, 0, 1.72, 120, 236); drawRider(g, k.dataset.p, { mode: 'ride', u: 1 }); });
  }
  /* The link carries the code and the password after the #, a part that browsers never send to any server. */
  function invite() {
    const url = new URL('../', location.href.split('#')[0]).href + `#room=${Net.code}.${encodeURIComponent(Net.key)}`, copied = () => { if (lobbyOn) drawLobby('Link copied!'); };
    if (PHONE && navigator.share) navigator.share({ title: 'Forestskating', text: 'Come skate with me!', url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(copied, () => prompt('Send this link to your friends', url)); else prompt('Send this link to your friends', url);
  }
  if (SERVER) Net.on = (e, d) => {
    switch (e) {
      case 'people': if (lobbyOn) drawLobby(); break;
      case 'chat': if (!d.t) break; talkLog.push(d); if (talkLog.length > 30) talkLog.shift(); drawChat(); if (S.net && d.r) speak(d.r, d.t, 4); if (!d.me) Sound.play('arrive'); break;
      case 'start': lobbyOn = false; start({ net: d, who: d.humans[d.me].kind, seed: d.seed }); return W;
      case 'next': leaveCamp(); break;
      case 'end': if (S.net) ceremony(); break;
      case 'host': campButton(); break;
      case 'cup': if (d) { S.cup = Object.assign({}, d); S.lead = leader(); } return S.cup;
      case 'left': say(`${d.name} left`, 'The computer skates on', 2); campButton(); break;
      case 'back': say(`${d.name} is back`, '', 1.6); campButton(); break;
      case 'lost': if (S.net) say('CONNECTION LOST', 'Keep skating, trying again...', 4); break;
      case 'found': if (S.net) say('BACK ONLINE', '', 1.6); break;
      case 'gone': lobbyOn = false; if (S.net) S.net = null; Net.leave(); state = 'over'; demo(); trouble('The connection to the room was lost.'); break;
    }
  };

  /* ---------- simulation tick ---------- */
  function tick(dt) {
    if (state !== 'play' && state !== 'dying' && state !== 'menu' && state !== 'camp') return;
    // whole steps of fixed length; rounding to the nearest keeps every 60 Hz frame at exactly two
    clock += dt; acc = Math.min(acc + dt, 0.1); const n = Math.max(0, Math.round(acc / TICK)); acc -= n * TICK;
    for (let i = 0; i < n && state !== 'over'; i++) { for (const r of W.riders) { r.px = r.x; r.py = r.y; } const me = []; if (state !== 'menu') me[W.player.i] = robot ? robot(W) : state === 'play' ? readInput(i === 0) : noInput(); W.update(TICK, state === 'menu' ? null : me); }
    if (S.net) { Net.tick(); if (state === 'over') return; }
    if (S.net && state === 'camp') { const q = $('#rest'), t = Math.ceil(Net.rest), s = t ? `Moving on in ${t} s` : 'Warm your paws, the others are coming'; if (q && q.textContent !== s) q.textContent = s; }
    night = clamp(night + (state === 'camp' ? dt / 1.2 : -dt / 1.5), 0, 1); if (state === 'camp' && Math.random() < dt * 9) { const f = fireX(); parts.push({ x: f + (Math.random() - 0.5) * 24, y: GY - 80, vx: (Math.random() - 0.5) * 60, vy: -210 - Math.random() * 130, t: 0.9 + Math.random() * 0.7, s: 0.3 + Math.random() * 0.3, col: Math.random() < 0.5 ? '#ffb52e' : '#ff7a2a' }); }
    if (sentHome) backToStart();
    between = clamp(acc / TICK + 0.5, 0, 1);
    const P = W.player;
    if (state === 'play') {
      S.score += Math.max(0, P.x - S.dist) / 12; S.dist = P.x; S.level = W.level; if (P.grind && P.bal > 0.6) S.score += 60 * dt;
      const ahead = {}; for (const b of W.bots) { const a = ahead[b.kind] = b.x > P.x; if (prevAhead && prevAhead[b.kind] !== a && !b.place && W.count <= 0 && W.time - (lastTake[b.kind] || -9) > 6) { lastTake[b.kind] = W.time; if (!a) { S.score += 100; pop(`Passed ${b.name} +100`, '#b9f5c0', P.x + 40, sy(P) - 150); Sound.play('pass'); } else if (Math.random() < 0.6) speak(b, any(BYE), 1.8); } } prevAhead = ahead;
      const L = W.cur(); if (L.x1 - P.x < L.v * 22) Bg.prepare(W.level + 1);
    }
    if (state === 'dying' && (overT -= dt) <= 0) gameOver();
    if (state === 'camp' && !talk && W.camp && W.camp.t > 2) { const r = W.order[Math.floor(Math.random() * W.order.length)]; if (r && !r.human) speak(r, LINES[r.kind][r.place < P.place ? 0 : 1], 3); }
    if (talk && ((talk.d -= dt) <= 0 || talk.r.x < cam - 40)) talk = null;
    Bg.step(dt, W.level);
    const want = state === 'camp' ? P.x - (W.camp ? W.levels.find(L => L.n === W.camp.n).x1 - (PHONE ? 70 : -35) : cam) : P.leap > 0 ? LEAD + 140 : LEAD; lead = lerp(lead, want, Math.min(1, dt * 2.5)); cam = snap(rx(P) - lead);
    if (P.leap > 0) puff(P.x - 30, sy(P) - 10, 2, Math.random() < 0.5 ? '#8ff0ff' : '#ffffff', 130);
    for (const r of W.riders) if (r.grind && Math.random() < 0.4 && r.x > cam && r.x < cam + VW) parts.push({ x: r.x - 14, y: sy(r), vx: -80 - Math.random() * 160, vy: -Math.random() * 150, t: 0.3, s: 0.4, col: '#ffd76a' });
    let j = 0; for (const q of parts) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 520 * dt; if (q.t > 0) parts[j++] = q; } parts.length = j;
    j = 0; for (const q of pops) { q.t -= dt; q.y -= 38 * dt; q.x += P.v * dt; if (q.t > 0) pops[j++] = q; } pops.length = j;
    if (flying) { flying.x += flying.vx * dt; flying.vy -= 1500 * dt; flying.y = Math.max(0, flying.y + flying.vy * dt); if (!flying.y) flying.vy *= -0.4; flying.rot += dt * 11; flying.vx *= 0.985; }
    if (banner && (banner.d -= dt) <= 0) banner = null; shake = Math.max(0, shake - 30 * dt);
    const fall = Bg.fall; for (const f of flake) { f.y += (40 + f.s * 90) * dt * (1 + fall * 0.3); f.x -= (P.v * 0.32 * f.s + 20 + fall * 70) * dt; if (f.y > VH + OY) f.y = OY - 8; if (f.x < -8) f.x += VW + 16; }
  }

  /* ---------- drawing ---------- */
  function rider(r) {
    const x = rx(r) - cam, y = sy(r); if (x < -120 || x > VW + 120) return;
    const base = lerp(GY + r.lane, GY - BANK_H + 5, r.depth), k = Math.max(0.3, 1 - (base - y) / 260); if (!r.climb) put(c, OB.shadow, x, base + 1, 0.84 * k, 0.7 * k);
    if (r.leap > 0) { c.fillStyle = 'rgba(110,225,255,.45)'; for (let i = 0; i < 5; i++) c.fillRect(x - 130 - 40 * Math.sin(r.t * 30 + i * 2), y - 18 - i * 17, 106, 6 - i); }
    if (r === W.player && r.draft && r.ground && state === 'play') { c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 4; i++) { const q = mod(r.t * 2.6 + i * 0.27, 1); c.fillRect(x + 66 - q * 150, y - 16 - i * 22, 46, 2.4); } }
    if (r.inv > 0 && r.tumble <= 0 && r.human && Math.floor(r.t * 14) % 2) c.globalAlpha = 0.45; paintRider(c, r, x, y); c.globalAlpha = 1;
    if (r.tumble > 0) for (let i = 0; i < 4; i++) { const a = r.t * 6 + i * 1.57; put(c, OB.star, x + Math.cos(a) * 34, y - 92 + Math.sin(a) * 9); }
    if (S.lead === r.kind && state !== 'menu' && !r.tumble && W.level <= LAST) put(c, OB.crown, x + 6, y - 116);
    if (r === W.player && r.grind && state !== 'menu') meter(r, x, y);
    if (S.net && r.human && r !== W.player && !r.rest) label(c, r.name, x, y - (r.duck > 0 ? 84 : 112), 19, '#ffe9b0');
  }
  /* Somebody behind has thrown at you: say so while there is time to jump. */
  function warning() { const P = W.player; if (state !== 'play' || P.y > 60) return;
    if (P.ice && P.tumble <= 0) { const k = 1 + 0.07 * Math.sin(clock * 18); label(c, 'NO HANDS!', rx(P) - cam + Math.sin(clock * 40) * 2, sy(P) - 124, 42, P.iceT > 0.4 ? '#9ff0ff' : '#ffb3a8', k); return; }
    for (const o of W.near(P.x + 5, P.x + 900)) if (o.type === 'ice' && o.x > P.x) { label(c, 'ICE! HANDS OFF', o.x + o.w / 2 - cam, GY - 78, 30, o.x - P.x < P.v * 0.7 ? '#ff8f7a' : '#9ff0ff'); break; } for (const s of W.shots) if (s.to === P && s.dir > 0 && s.x < P.x && P.x - s.x < 620) { keycap(c, KN.jump, rx(P) - cam, sy(P) - 122, P.x - s.x < 260, clock); label(c, '!', Math.max(26, s.x - cam), GY - 96, 40, '#ff8f7a'); return; } }
  /* The picture freezes over and cracks from where you touched the ice, and the hearts fly off. */
  function freeze(dt) {
    frost -= dt; const t = 2.3 - frost, a = Math.min(1, t * 5) * Math.min(1, frost * 3), x = rx(W.player) - cam, y = GY - 10, g = Math.min(1, t * 2.6); c.globalAlpha = a; c.fillStyle = 'rgba(150,215,255,.42)'; c.fillRect(0, 0, VW, VH + OY);
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 16; i++) { let q = i / 16 * TAU + hash(i) * 0.3, px = x, py = y; c.moveTo(px, py); for (let j = 0; j < 7; j++) { q += (hash(i * 9 + j) - 0.5) * 0.9; const d = (60 + hash(i + j * 5) * 130) * g; px += Math.cos(q) * d; py += Math.sin(q) * d; c.lineTo(px, py); } } c.stroke();
    if (!S.net && !inf()) for (let i = 0; i < MAX_HEARTS; i++) { c.save(); c.translate(x + (i - 1) * (60 + t * 170), y - 90 - t * 420 + t * t * 260); c.rotate((i - 1) * t * 3 + t); drawHeart(c, 0, 0, 2.6, t < 0.7); c.restore(); }
    const k = t < 0.25 ? 2.2 - t * 4.8 : 1 + 0.03 * Math.sin(t * 30); label(c, 'NO HANDS ON THE ICE!', VW / 2, 270, 74, '#fff', k); if (t > 0.5) label(c, S.net ? 'Back to your last save point' : inf() ? 'Back to the start of the zone' : 'All hearts lost. Back to the start!', VW / 2, 330, 32, '#ffe27a'); c.globalAlpha = 1;
  }
  /* Rail balance: keep the marker in the green, steer against the lean. */
  function meter(r, x, y) {
    const w = 128, yy = y - 134, a = Math.abs(r.lean); c.fillStyle = 'rgba(16,26,52,.82)'; c.fillRect(x - w / 2 - 4, yy, w + 8, 18); c.fillStyle = '#e5484d'; c.fillRect(x - w / 2, yy + 4, w, 10); c.fillStyle = '#ffd34d'; c.fillRect(x - w * 0.35, yy + 4, w * 0.7, 10); c.fillStyle = '#5fd07c'; c.fillRect(x - w * 0.17, yy + 4, w * 0.34, 10);
    c.fillStyle = '#fff'; c.fillRect(x + clamp(r.lean, -1, 1) * w / 2 - 3, yy - 4, 6, 26); if (a > 0.2 && state === 'play') { const s = r.lean > 0 ? -1 : 1; keycap(c, s < 0 ? KN.left : KN.right, x + s * (w / 2 + 34), yy + 10, true, clock); }
  }
  function hints() {
    const P = W.player; if (state !== 'play' || P.tumble > 0 || P.leap > 0 || P.ice) return;
    if (P.climb) { const o = P.climb, stop = o.peek && P.ch < o.peek.y && P.ch + CLIMB_STEP * 1.5 > o.peek.y - 92 && peekOut(o, W.time) > 0; if (stop) label(c, 'WAIT!', rx(P) - cam, sy(P) - 122, 24, '#ffb3a8'); else keycap(c, KN.up, rx(P) - cam, sy(P) - 122, true, clock); return; }
    if (opt.hints === 'off') return; const know = t => opt.hints === 'auto' && (seen[t] || 0) >= 5, J = P.v * HALF_AIR, key = (t, x, y, hot) => keycap(c, t, x, y, hot, clock);
    if (P.mode === 'bank') {
      for (const o of W.near(P.x - 30, P.x + 30)) if (o.type === 'tunnel') { for (const b of o.bank) { const d = b.x + b.w / 2 - P.x; if (!know('bank') && !P.ghost.has(b) && d > -20 && d < 800) key(KN.jump, b.x + b.w / 2 - cam, GY - BANK_H - b.h - 40, d < J * 1.3); } if (P.x > o.x + o.w - P.v * 0.3) key(KN.up, rx(P) - cam, sy(P) - 124, P.x > o.x + o.w); else key(KN.up, o.x + o.w + 60 - cam, GY - BANK_H - 60, false); } return;
    }
    for (const o of W.near(P.x + 5, P.x + 950)) {
      if (o.type === 'rail' && o.perch && P.grind === o) { const d = o.x + o.perch - P.x; if (d > -10) key(KN.jump, o.x + o.perch - cam, GY - o.h - 76, d < P.v * 0.42); continue; }
      const a = ACTION[o.type]; if (!a || o.type === 'ice' || know(o.type) && !blocks(o) || P.ghost.has(o) || P.grind === o) continue; let x = o.x + Math.min(o.w / 2, 60), y = GY - o.h - 60, d = o.x - P.x, hot, t = a;
      if (o.type === 'stoat') { const m = stoatMeets(o, o.bx - P.x, Math.max(60, P.v), W.time); if (o.bx - P.x > 520 || o.bx < P.x) continue; key(m ? KN.brake : 'GO!', o.bx - cam, GY - 142, m); continue; }
      if (blocks(o)) { if (d < 0 || d > 820) continue; const m = shutMeets(o, d, Math.max(220, P.v), W.time); key(!m ? 'GO!' : P.v < 40 ? 'WAIT' : KN.brake, o.x + (o.type === 'gate' ? 42 : 75) - cam, GY - 215, m); continue; }
      if (o.type === 'ball') { x = o.bx; d = o.bx - P.x; hot = d < (P.v - o.vx) * HALF_AIR * 1.3; y -= 14; }
      else if (o.type === 'fort') { if (!o.state || o.state > 2) continue; t = o.high ? KN.duck : KN.jump; x = o.state === 2 ? o.bx : o.fx; d = o.bx - P.x; y = GY - 176; hot = o.state === 2 && d < (P.v + 300) * HALF_AIR * 1.3; }
      else if (o.type === 'climb') { x = o.x + 20; y = GY - 150; hot = d < o.lead; }
      else if (o.type === 'rail') hot = d < P.v * 0.95; else if (a === KN.jump) { x = o.x + o.w / 2; d = x - P.x; hot = d < J * 1.3; y = GY - 118; } else if (a === KN.duck) { x = o.type === 'swing' ? o.cx : o.x + o.w / 2; y = GY - 196; hot = d < 150; } else if (a === KN.up) { x = o.x + 30; y = GY - 140; hot = d < o.lead; } else { x = o.x + o.w / 2; y = GY - 60; hot = false; }
      if (x + 40 > P.x) key(t, x - cam, y, hot && d > -30);
    }
  }
  /* The HUD has its own canvas and is repainted eight times a second. */
  function hud() {
    const c = h2, P = W.player, L = W.cur(), k = hv.height / HUD_H; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, hv.width, hv.height); if (state === 'camp' || state === 'menu') return; c.setTransform(k * HZ, 0, 0, k * HZ, 0, 0);
    const text = (...a) => textTo(c, ...a), R = VW / HZ, I = inf(), big = I ? `${metres()} m` : String(Math.round(S.score)), rk = W.rank(P);
    text(big, 28, 46, I ? 42 : 34, I ? '#9ff0ff' : '#fff'); if (S.combo >= 5 && !I) text(`x${1 + Math.min(4, Math.floor(S.combo / 5))}`, 36 + c.measureText(big).width, 46, 24, '#ffe27a');
    if (I) text(`best ${Math.max(Online.mine('i'), metres())} m`, 28, 80, 19); else if (S.net) text('Together', 28, 80, 19); else for (let i = 0; i < MAX_HEARTS; i++) drawHeart(c, 42 + i * 34, 72, 1.2, i < S.hearts);
    drawAcorn(c, 160, 74); text(`${S.acorns}/${ACORNS_PER_HEART}`, 176, 80, 19);
    rr(c, 26, 96, 132, 18, 9, 'rgba(16,26,52,.7)'); rr(c, 30, 100, Math.max(8, 124 * P.en), 10, 5, P.tired ? '#ff7a6a' : P.draft ? '#9ff0ff' : '#ffc94d'); text(P.draft ? 'slipstream' : 'energy', 168, 112, 17, P.draft ? '#9ff0ff' : '#fff');
    if (P.balls && !PHONE) { const x = P.diamonds ? 176 : 42; put(c, OB.ball, x - 11, 144, 0.3, 0.3); text(`${P.balls}`, x + 18, 141, 20); text('press Q', x + 40, 140, 16, '#e6f3ff'); }
    if (P.diamonds && !PHONE) { drawDiamond(c, 42, 134, 0.95); text(`${P.diamonds}`, 62, 141, 20); text('press E', 84 + (P.diamonds > 9 ? 12 : 0), 140, 16, '#bff3ff'); }
    text(ordinal(rk), R - 28, 54, 44, rk === 1 ? '#ffe27a' : '#fff', 'right'); text(I ? `Zone ${W.level - LAST}` : `Level ${W.level} of ${LAST}`, R - 28, 80, 19, '#fff', 'right');
    const bw = Math.min(620, R - 560), bx = R / 2 - bw / 2 + 20, at = x => bx + bw * clamp((x - L.x0) / (L.x1 - L.x0), 0, 1); rr(c, bx - 6, 32, bw + 12, 16, 8, 'rgba(16,26,52,.65)'); rr(c, bx, 37, Math.max(6, at(P.x) - bx), 6, 3, '#7dd8f0');
    for (const s of L.saves) { const x = at(s.x); line(c, [[x, 50], [x, 26]], '#fff', 2.5); poly(c, [[x, 24], [x + 13, 29], [x, 34]], s.hit ? '#3fbf7f' : '#e2963a'); }
    for (const r of [...W.bots, P]) drawFace(c, r.kind, at(r.x), 41, r === P ? 0.95 : r.human ? 0.8 : 0.66);
    if (PHONE) { const g = $('#gem'), v = String(P.diamonds); if (g.dataset.n !== v) { g.dataset.n = v; g.classList.toggle('none', !P.diamonds); g.querySelector('b').textContent = v; } const f = $('#fire'), w = String(P.balls); if (f.dataset.n !== w) { f.dataset.n = w; f.classList.toggle('none', !P.balls); f.querySelector('b').textContent = w; } }
  }
  function render(dt) {
    c.setTransform(RS, 0, 0, RS, 0, 0); c.globalAlpha = 1; if (OY) c.translate(0, -OY); if (shake > 0) { c.translate(VW / 2 + (Math.random() - 0.5) * shake, VH / 2 + (Math.random() - 0.5) * shake); c.scale(1.025, 1.025); c.translate(-VW / 2, -VH / 2); }
    const zf = night * night * (3 - 2 * night), fx = fireX() - cam; if (zf > 0) { const k = 1 + 0.2 * zf; c.translate(fx, GY + 20); c.scale(k, k); c.translate(-fx, -GY - 20); }      // closer to the fire
    const time = W.time, obs = W.near(cam - 300, cam + VW + 200), on = (x, m) => x > cam - m && x < cam + VW + m;
    Bg.back(c, cam, time, () => {
      for (let k = Math.max(0, Math.floor((cam - 900) / 1300)); k * 1300 + 700 < cam + VW + 20; k++) put(c, OB.lands[k % OB.lands.length][Math.floor(clock * 8 + k) % 6], k * 1300 + 700 - cam, 527);
      for (const o of obs) if (o.type === 'tunnel') bankAt(c, o, o.x - cam);
      for (const L of W.levels) { if (L.n <= LAST && on(L.x1 + 440, 500)) { put(c, OB.camp, L.x1 + 60 - cam, 520); put(c, OB.fire[Math.floor(clock * 11) % 6], L.x1 + 450 - cam, 520); put(c, Sprites.glow, L.x1 + 330 - cam, 365, 0.94, 0.94); } for (const s of L.saves) if (on(s.x, 200)) { put(c, OB.flag[s.hit ? 1 : 0][Math.floor(clock * 7) % 6], s.x - cam, GY); put(c, Sprites.glow, s.x - cam - 134, GY - 185); } }
    });
    if (W.levels[0].n > 1 && W.levels[0].n <= LAST + 1 && on(W.levels[0].x0 + 440, 500)) { const x = W.levels[0].x0; put(c, OB.camp, x + 60 - cam, 520); put(c, OB.fire[Math.floor(clock * 11) % 6], x + 450 - cam, 520); }
    for (const L of W.levels) if (on(L.x1, 200)) put(c, arch('', false), L.x1 - cam, GY);
    for (const o of obs) if (o.type === 'ice') obsBack(c, o, o.x - cam, time); for (const o of obs) if (o.type !== 'ice') obsBack(c, o, o.x - cam, time);
    for (const L of W.levels) if (L.x1 > cam && L.x0 < cam + VW) { for (const k of L.packs) if (!(k.got & W.player.bit) && on(k.x, 40)) put(c, OB.pack, k.x - cam, GY + 6); } for (const L of W.levels) if (L.x1 > cam && L.x0 < cam + VW) for (const a of L.acorns) if (!(a.got & W.player.bit) && a.x > cam - 20 && a.x < cam + VW + 20) put(c, OB.acorn, a.x - cam, GY - a.y - (a.bank ? BANK_H - 5 : 0) + Math.sin(clock * 4 + a.x * 0.02) * 3);
    for (const o of obs) if (o.type === 'stoat' && o.z < 0.3) stoatAt(c, o, o.bx - cam, time);
    const rs = W.riders.slice().sort((a, b) => a.lane - b.lane), near = o => o.type === 'snow' || o.type === 'rail' || o.type === 'high' || o.type === 'tunnel';
    for (const r of rs) if (r.mode === 'bank' && (r.tumble <= 0 || r.depth > 0.5) && on(r.x, 60)) put(c, boards[r.kind], r.x - cam, GY + r.lane);
    for (const o of obs) if (!near(o)) obsFront(c, o, o.x - cam, time);
    for (const r of rs) if (r.depth < 0.5 && !r.human) rider(r); for (const r of rs) if (r.depth < 0.5 && r.human) rider(r);
    for (const s of W.shots) if (on(s.x, 40)) { put(c, OB.shadow, s.x - cam, GY + s.lane + 1, 0.3, 0.4); c.save(); c.translate(s.x - cam, GY + s.lane - s.y); c.rotate(s.t * 9 * s.dir); put(c, OB.ball, -11, 6.6, 0.3, 0.3); c.restore(); }
    if (flying) { c.save(); c.translate(flying.x - cam, GY - flying.y - 8); c.rotate(flying.rot); put(c, boards[W.player.kind], 0, 12); c.restore(); }
    for (const o of obs) if (near(o)) obsFront(c, o, o.x - cam, time);
    for (const r of rs) if (r.depth >= 0.5) rider(r);
    for (const q of parts) { c.globalAlpha = Math.min(1, q.t * 3); put(c, dot(q.col), q.x - cam, q.y, q.s, q.s); } c.globalAlpha = 1;
    for (const L of W.levels) if (on(L.x1, 200)) put(c, arch(L.n <= LAST ? 'GOAL' : `ZONE ${L.n + 1 - LAST}`, true), L.x1 - cam, GY);
    Bg.front(c, cam);
    for (const o of obs) if (o.type === 'stoat' && o.z >= 0.3) stoatAt(c, o, o.bx - cam, time);
    Bg.tint(c); const fall = Bg.fall, n = Math.min(flake.length, (PHONE ? 10 : 60) + fall * (PHONE ? 7 : 28)); for (let i = 0; i < n; i++) { const f = flake[i]; put(c, OB.flake, f.x + Math.sin(clock * 1.5 + f.p) * 9, f.y, f.s, f.s); }
    if (fall > 1.6 && !PHONE) { c.fillStyle = `rgba(228,236,244,${(fall - 1.6) * 0.13})`; c.fillRect(0, 0, VW, VH + OY); }
    if (zf > 0) { const f = 1 + 0.03 * Math.sin(clock * 11) + 0.02 * Math.sin(clock * 23); c.globalAlpha = zf; put(c, OB.night, fx, GY - 70, 1.35 * f, 1.35 * f); c.globalAlpha = 1; put(c, OB.fire[Math.floor(clock * 11) % 6], fx, 520, 1 + 0.25 * zf, 1 + 0.25 * zf); }
    if (talk && on(talk.r.x, 40)) bubble(c, talk.t, clamp(talk.r.x - cam, 130, VW - 140), sy(talk.r) - 122);
    if (state === 'menu') return;
    c.setTransform(RS, 0, 0, RS, 0, 0); c.translate(0, -OY); hints(); warning(); if (frost > 0) freeze(dt);
    for (const q of pops) { c.globalAlpha = Math.min(1, q.t * 2.5); label(c, q.txt, clamp(q.x - cam, 170, VW - 220), q.y, 22, q.col); } c.globalAlpha = 1; c.translate(0, OY);
    if ((hudT -= dt) <= 0 || state === 'camp') { if (hudT <= 0) hud(); if (hudT <= 0) hudT = PHONE ? 0.2 : 0.12; }
    if (W.count > 0 && state === 'play') label(c, W.count > 2.4 ? 'GET READY' : String(Math.ceil(W.count / 0.8)), VW / 2, 400, W.count > 2.4 ? 70 : 130, '#fff');
    if (banner && !(W.count > 0 && banner.m < 1)) { const a = clamp(Math.min(banner.d * 3, (banner.m - banner.d) * 5 + 0.05), 0, 1); c.globalAlpha = a; label(c, banner.t, VW / 2, 206, 52, '#fff'); if (banner.sub) label(c, banner.sub, VW / 2, 242, 23, '#ffe9b0'); c.globalAlpha = 1; }
  }

  /* ---------- screen size and speed ---------- */
  let quality = 1, gap = PHONE ? 9.5 : 0, ema = 16, judged = 0, before = 0;
  function resize() {
    const st = $('#stage'), w = st.clientWidth, h = st.clientHeight, d = Math.min(devicePixelRatio || 1, 2), old = VW; if (!w || !h) return;
    if (PHONE) VW = Math.round(clamp(VH * w / h, 1080, 1750));
    const H = Math.round(clamp(h * d, 360, PHONE ? 540 : 1080) * quality), Wd = Math.round(H * VW / VH); if (cv.height !== H || cv.width !== Wd) { cv.height = H; cv.width = Wd; } RS = H / VH;
    const hh = Math.round(Math.min(h * d, PHONE ? 780 : 1080) * HUD_H / VH), hw = Math.round(hh * VW / HUD_H); if (hv.height !== hh || hv.width !== hw) { hv.height = hh; hv.width = hw; } hudT = 0;
    if (old !== VW && W) Bg.reset();
  }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
  /* Slow phone? Draw fewer pixels. If that does not help, go back, and settle for an even 30 pictures a second. */
  function watch(ms) { ema += (ms - ema) * 0.03; if (state !== 'play' || gap > 20 || (judged += ms) < 3500) return; judged = 0; if (before) { if (ema > before * 0.88) { quality = Math.min(1, quality / 0.8); before = 0; gap = PHONE ? 30 : 21; resize(); return; } else before = 0; } if (before === 0 && ema > 21 && quality > 0.65) { before = ema; quality *= 0.8; resize(); } else if (before === 0 && ema > 24 && quality <= 0.65 && PHONE) gap = 30; }

  buildSprites(); buildObstacles(); Bg.init(); resize(); saveOpt(); demo(); menu(); Online.sync();
  { const m = /^#room=([A-Za-z]{4})\.(.+)$/.exec(location.hash); if (m && SERVER) { history.replaceState(null, '', location.pathname + location.search); let k = ''; try { k = decodeURIComponent(m[2]); } catch (e) { /* broken link */ } if (k) party({ code: m[1].toUpperCase(), key: k }); } }
  S.rivals = null; let last = performance.now(), manual = false;
  function frame(now) {
    requestAnimationFrame(frame); const ms = now - last; if (PHONE && ms < (state === 'menu' ? 30 : gap)) return;     // 60 a second is plenty; the menu gets 30
    last = now; if (manual || state === 'pause' || state === 'over') return; const dt = Math.min(0.05, ms / 1000); if (dt > 0) tick(dt); render(dt); if (ms < 200) watch(ms);
  }
  requestAnimationFrame(frame);
  // Small hook for automated checks.
  window.FW = { set robot(f) { robot = f; }, get W() { return W; }, get S() { return S; }, get state() { return state; }, get down() { return [...down]; }, get perf() { return { ema, quality, gap, w: cv.width, h: cv.height }; }, start, menu, metres, step(sec, ai) { manual = true; for (let t = 0; t < sec && (state === 'play' || state === 'dying' || state === 'camp'); t += 1 / 60) { if (ai) { const i = W.think(W.player); down.clear(); edge.clear(); down.add('Space'); for (const [k, v] of [['jump', i.jump || i.q], ['w', i.w]]) if (v) edge.add(k); if (i.duck) down.add('KeyS'); if (i.left) down.add('KeyA'); if (i.right) down.add('KeyD'); if (i.f) edge.add('f'); } tick(1 / 60); } hudT = 0; render(0.01); }, live() { manual = false; down.clear(); last = performance.now(); } };
})();
