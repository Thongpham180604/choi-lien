// Khung game cờ/bàn theo lượt cho GameGame: chế độ đấu máy (dễ/khó) hoặc 2 người cùng máy, AI tìm kiếm cây Monte Carlo chạy từng phần nhỏ để không giật.
import { Hub, T, $, canvas, pointer, keys, particles, text, seg } from './kit.js';
export { Hub, T, $, text, particles };
// MCTS tổng quát: g = { moves(s), play(s,m), winner(s) (0 chưa, 1/2 thắng, 3 hòa), turn(s), rollout?(s) }
export function mcts(g, s0, budgetMs, maxIter, done) {
  const me = g.turn(s0), root = { s: s0, m: null, p: null, kids: null, n: 0, w: 0, todo: null, pl: 3 - me };
  const t0 = performance.now(); let it = 0, cancelled = false;
  function expandable(nd) { if (!nd.todo) { nd.todo = g.winner(nd.s) ? [] : g.moves(nd.s).slice(); nd.kids = []; } return nd.todo.length > 0; }
  function step() {
    const tEnd = performance.now() + 12;
    while (performance.now() < tEnd && it < maxIter) {
      it++; let nd = root;
      while (!expandable(nd) && nd.kids.length) { let best = null, bv = -1; const ln = Math.log(nd.n + 1); for (const k of nd.kids) { const v = k.w / (k.n + 1e-9) + 1.25 * Math.sqrt(ln / (k.n + 1e-9)); if (v > bv) { bv = v; best = k; } } nd = best; }
      if (expandable(nd)) { const i = Math.floor(Math.random() * nd.todo.length), m = nd.todo.splice(i, 1)[0], s = g.play(nd.s, m); const k = { s, m, p: nd, kids: null, n: 0, w: 0, todo: null, pl: g.turn(nd.s) }; nd.kids.push(k); nd = k; }
      let s = nd.s, w = g.winner(s), depth = 0;
      while (!w && depth < (g.maxDepth || 300)) { let m; if (g.rolloutMove) { m = g.rolloutMove(s); if (m == null) break; } else { const ms = g.moves(s); if (!ms.length) { w = 3; break; } m = g.rollout ? g.rollout(s, ms) : ms[Math.floor(Math.random() * ms.length)]; } s = g.play(s, m); w = g.winner(s); depth++; }
      if (!w) w = g.judge ? g.judge(s) : 3;
      for (let x = nd; x; x = x.p) { x.n++; if (w === 3) x.w += 0.5; else if (w === x.pl) x.w += 1; }
    }
    if (cancelled) return;
    if (it < maxIter && performance.now() - t0 < budgetMs) return void setTimeout(step, 0);
    if (!root.kids || !root.kids.length) { const ms = g.moves(s0); return done(ms[Math.floor(Math.random() * ms.length)]); }
    let best = root.kids[0]; for (const k of root.kids) if (k.n > best.n) best = k; done(best.m, it);
  }
  setTimeout(step, 0);
  return () => { cancelled = true; };
}
/*
 cfg: { W, H, modes?, init(), moves(s), play(s,m), winner(s), turn(s), draw(ctx,s,ui), click(x,y,s,ui) -> move|null (ui.sel cho nước 2 bước),
        ai?: {easy:[ms,iter], hard:[ms,iter]}, aiMove?(s, level, cb), names?: [p1,p2], label(s,mode) ?, onEnd?(w, mode, s), canUndo?, rollout?, judge?, maxDepth?, score?(s)->[a,b] }
*/
export const RANKS = [['Tập sự', 'Rookie'], ['Đồng', 'Bronze'], ['Bạc', 'Silver'], ['Vàng', 'Gold'], ['Bạch kim', 'Platinum'], ['Ngọc bích', 'Jade'], ['Kim cương', 'Diamond'], ['Cao thủ', 'Master'], ['Đại cao thủ', 'Grandmaster'], ['Huyền thoại', 'Legend']];
const hasAch = (id) => ((Hub.meta && Hub.meta.achievements) || []).some((a) => a.id === id);
// ---- [w22] tiện ích chơi online (Hub.net): ngẫu nhiên theo hạt giống chung, mã hoá trạng thái (giữ mảng kiểu/Set/Map), mã băm FNV-1a ----
function netOk() { try { return !!(Hub.net && Hub.net.supported); } catch (e) { return false; } }
function rng32(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function seeded(seed, fn) { const R = Math.random; Math.random = rng32(seed); try { return fn(); } finally { Math.random = R; } }
export function netEnc(v) { return JSON.stringify(v, function (k, x) { if (ArrayBuffer.isView(x)) return { $T: x.constructor.name, d: Array.from(x) }; if (x instanceof Set) return { $S: [...x] }; if (x instanceof Map) return { $M: [...x] }; return x; }); }
export function netDec(str) { return JSON.parse(str, (k, x) => { if (x && typeof x === 'object' && !Array.isArray(x)) { if (typeof x.$T === 'string' && /^(Int|Uint|Float)(8|16|32|64)(Clamped)?Array$/.test(x.$T) && Array.isArray(x.d)) return new globalThis[x.$T](x.d); if (Array.isArray(x.$S)) return new Set(x.$S); if (Array.isArray(x.$M)) return new Map(x.$M); } return x; }); }
export function netHash(v) { const str = netEnc(v); let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
export function boardGame(cfg) {
  const C = canvas(cfg.W, cfg.H), P = particles();
  const MODES0 = cfg.modes || [['easy', 'Máy dễ', 'Easy CPU'], ['hard', 'Leo hạng', 'Ranked'], ['duo', '2 người', '2 players']], MODES = netOk() && MODES0.some((q) => q[0] === 'duo') ? MODES0.concat([['online', '🌐 Online', '🌐 Online']]) : MODES0;
  let mode = Hub.get('mode', MODES[0][0]); if (!MODES.some((m) => m[0] === mode) || mode === 'online') mode = MODES[0][0];
  let on = null, segDraw = null; // [w22] on = trận online đang chơi (null = chơi trên máy này)
  let aiGen = 0, s, hist, ui, over, cancel = null, started = false, thinking = false, tg = 0;
  const duo = () => !!on || mode === 'duo' || mode === 'duo4';
  let lv = Hub.get('lv', 1); // bậc thang đấu máy khó 1..10: máy mạnh dần
  const rk = () => T('Bậc ', 'Tier ') + lv + '/10 · ' + T(...RANKS[lv - 1]);
  const tally = () => Hub.get('tally', [0, 0, 0]);
  const human = (pl) => (on ? pl === on.side : duo() || pl === 1);
  const st = $('status');
  function say() {
    if (!st) return; if (over) return; if (on) return netSay();
    const pl = cfg.turn(s), nm = cfg.names ? cfg.names(pl, mode) : (duo() ? T('Người ', 'Player ') + pl : pl === 1 ? T('Bạn', 'You') : T('Máy', 'CPU'));
    st.innerHTML = '<span class="dot p' + pl + '"></span>' + (thinking ? T('Máy đang nghĩ…', 'CPU thinking…') : (duo() ? T('Lượt ', 'Turn: ') + nm : pl === 1 ? T('Lượt của bạn', 'Your turn') : nm)) + (cfg.extra && cfg.extra(s, mode) ? ' · ' + cfg.extra(s, mode) : '') + (mode === 'hard' ? ' · ' + (hist.length || (cfg.extra && cfg.extra(s, mode)) ? T('Bậc ', 'Tier ') + lv : rk()) : '') + (mode === 'duo' && !hist.length && tally()[0] + tally()[1] ? ' · ' + tally()[0] + '–' + tally()[1] : '') + (!Hub.isTouch && hist.length && cfg.canUndo !== false && !over ? ' <span class="kh">· Z ' + T('đi lại', 'undo') + '</span>' : '');
  }
  function reset() { aiGen++; if (cancel) cancel(); cancel = null; thinking = false; s = on ? netInit() : cfg.init(mode); hist = []; ui = { sel: null, last: null, hover: null, t: 0, mode: on ? 'duo' : mode, net: on ? on.side : 0, flash: [] }; over = false; P.clear(); say(); next(); }
  function apply(m, by) {
    if (over) return; hist.push(s); s = on ? netPlay(s, m, by) : cfg.play(s, m); ui.last = m; ui.sel = null; ui.t = 0;
    if (!started) { started = true; Hub.started(); }
    if (by === 1 || duo()) Hub.vibrate && Hub.vibrate(8); if (cfg.onMove) cfg.onMove(m, hist[hist.length - 1], s, ui, P, by); else Hub.sound.tone(by === 1 ? 520 : 400, 0.05, 'triangle', 0.1);
    const w = cfg.winner(s); if (w) return end(w); say(); next();
  }
  // [w21] chiến thuật tức thì quanh AI: thắng ngay nếu có; bỏ các nước để đối thủ thắng ngay ở lượt sau (giới hạn thời gian, không giật)
  function tactics(s0) {
    if (cfg.tactics === false || (cfg.aiMove && !cfg.tactics)) return null;
    const me = cfg.turn(s0), ms = cfg.moves(s0), t0 = performance.now(), lim = cfg.tacticsMs || 50; if (!ms.length || ms.length > 300) return null;
    const kids = []; for (const m of ms) { const s1 = cfg.play(s0, m), w = cfg.winner(s1); if (w === me) return { win: m }; kids.push([m, s1, w]); if (performance.now() - t0 > lim) return null; }
    const safe = []; for (const [m, s1, w] of kids) { if (w) { if (w === 3) safe.push(m); continue; } const op = cfg.turn(s1); if (op === me) { safe.push(m); continue; } let bad = false;
      for (const m2 of cfg.moves(s1)) { if (cfg.winner(cfg.play(s1, m2)) === op) { bad = true; break; } if (performance.now() - t0 > lim) return null; } if (!bad) safe.push(m); }
    return { safe };
  }
  function next() {
    const pl = cfg.turn(s); if (on || human(pl)) return;
    if (!cfg.moves(s).length) { if (cfg.pass) { s = cfg.pass(s); say(); return next(); } return end(3); }
    thinking = true; say();
    // [w21] Máy dễ thật sự dễ (hay đi bừa, hay bỏ sót), Leo hạng mạnh dần rõ rệt: bậc 10 nghĩ lâu gấp ~1,4 lần và không bao giờ đi bừa
    const hard = mode === 'hard', lvl = hard ? 'hard' : 'easy', [ms0, it0] = (cfg.ai || { easy: [250, 400], hard: [1100, 6000] })[lvl], f = hard ? 0.25 + 0.115 * lv : 1, ms = ms0 * Math.min(1.5, f), it = Math.round(it0 * f), t0 = performance.now(), gen = ++aiGen;
    const blunder = hard ? Math.max(0, 0.3 - 0.04 * lv) : 0.22, see = hard ? Math.min(1, 0.55 + 0.08 * lv) : 0.4, all = cfg.moves(s), tac = tactics(s);
    const go0 = (m) => { const wait = Math.max(0, 380 - (performance.now() - t0)); setTimeout(() => { if (gen !== aiGen) return; thinking = false; cancel = null; if (!over && !Hub.paused) apply(m, 2); else if (!over) { const iv = setInterval(() => { if (gen !== aiGen) return clearInterval(iv); if (!Hub.paused) { clearInterval(iv); apply(m, 2); } }, 200); } }, wait); };
    if (tac && tac.win && Math.random() < (hard ? 1 : 0.6)) return go0(tac.win);
    const safe = tac && tac.safe && tac.safe.length && tac.safe.length < all.length && Math.random() < see ? tac.safe : null;
    const go = (m) => { if (gen !== aiGen) return; if (blunder && Math.random() < blunder) { const pool = hard && safe ? safe : all; if (pool.length) m = pool[Math.floor(Math.random() * pool.length)]; } go0(m); };
    if (cfg.aiMove) cfg.aiMove(s, lvl, go); else cancel = mcts(safe ? Object.assign(Object.create(cfg), { moves: (q) => (q === s ? safe : cfg.moves(q)) }) : cfg, s, ms, it, go);
  }
  function end(w) {
    over = true; thinking = false; ui.sel = null; if (on) return netEnd(w);
    const pl = w === 3 ? 0 : w, sc = cfg.score ? cfg.score(s) : null;
    let title, won;
    if (w === 3) { title = T('Hòa!', 'Draw!'); won = false; Hub.sound.play('click'); }
    else if (duo()) { title = (cfg.names ? cfg.names(w, mode) : T('Người ', 'Player ') + w) + T(' thắng!', ' wins!'); won = true; Hub.sound.play('win'); }
    else { won = w === 1; title = won ? T('Bạn thắng!', 'You win!') : T('Máy thắng rồi', 'The CPU wins'); Hub.sound.play(won ? 'win' : 'lose'); }
    if (st) st.innerHTML = '<span class="dot p' + pl + '"></span>' + title;
    if (cfg.onEnd) cfg.onEnd(w, mode, s);
    const points = !duo() && won ? (mode === 'hard' ? 3 : 1) : 0;
    if (points) { const n = Hub.get('wins', 0) + 1; Hub.set('wins', n); }
    const extra = []; let promo = false;
    if (mode === 'hard' && won) { if (lv < 10) { lv++; Hub.set('lv', lv); promo = true; extra.push(T('Lên ', 'Promoted: ') + rk() + ' 🎉'); } else extra.push(T('Bạn đã hạ Huyền thoại! 👑', 'You beat the Legend! 👑')); if (lv >= 5 && hasAch('lv5')) Hub.unlock('lv5'); if (lv >= 10 && hasAch('lv10')) Hub.unlock('lv10'); }
    else if (mode === 'hard') extra.push(rk() + T(' – thử lại nhé!', ' – try again!'));
    if (duo() && mode === 'duo') { const t = tally(); t[w === 3 ? 2 : w - 1]++; Hub.set('tally', t); extra.push(T('Tổng tỉ số: ', 'Overall: ') + t[0] + ' – ' + t[1] + (t[2] ? T(' (hòa ', ' (draws ') + t[2] + ')' : '')); }
    Hub.gameOver({ score: points ? Hub.get('wins', 0) : 0, mode, won, title, lines: (points ? (sc ? [sc[0] + ' – ' + sc[1]] : []) : []).concat(extra), delay: 900, next: promo ? reset : undefined, nextLabel: T('Đấu bậc ', 'Play tier ') + lv, againLabel: T('Chơi lại', 'Play again'), format: points ? (v) => v + T(' trận thắng', ' wins') : () => (sc ? sc[0] + ' – ' + sc[1] : (w === 3 ? '½ – ½' : '🏁')) });
  }
  function undo() { if (on || thinking || over || !hist.length) return; if (cfg.canUndo === false) return; s = hist.pop(); if (!duo()) while (hist.length && !human(cfg.turn(s))) s = hist.pop(); ui.sel = null; ui.last = null; say(); Hub.sound.play('click'); }
  // [w27] kính lúp cho bàn cờ dày trên màn cảm ứng: cfg.loupe = cỡ một ô (đơn vị sân, số hoặc hàm (s, ui)). Ô hiện nhỏ hơn ~40 px thì
  // chạm-giữ hiện kính lúp phóng to ×2,2 phía trên ngón tay (có tâm ngắm), rê để chỉnh, THẢ TAY mới đặt – kiểu ứng dụng cờ vây/caro trên điện thoại. Ô đủ to → chạm là đi như cũ.
  const LP = (() => { let el = null, act = null, raf = 0; const S = 128;
    const dense = () => { if (!cfg.loupe) return false; const r = C.cv.getBoundingClientRect(), k = Math.max(r.width, r.height) / Math.max(cfg.W, cfg.H), n = typeof cfg.loupe === 'function' ? cfg.loupe(s, ui) : cfg.loupe; return n > 0 && n * k < 40; };
    function show() { raf = 0; if (!act) return; if (!el) { el = document.createElement('canvas'); el.setAttribute('aria-hidden', 'true'); el.style.cssText = 'position:fixed;z-index:60;pointer-events:none;border-radius:50%;box-shadow:0 8px 22px rgba(30,20,70,.4),0 0 0 3px #fff;width:' + S + 'px;height:' + S + 'px'; document.body.appendChild(el); }
      const d = Math.min(window.devicePixelRatio || 1, 2); if (el.width !== Math.round(S * d)) el.width = el.height = Math.round(S * d);
      const r = C.cv.getBoundingClientRect(), sx = C.cv.width / r.width, sy = C.cv.height / r.height, half = S / 2.2 / 2, cx = act.cx, cy = act.cy, x = el.getContext('2d');
      x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#f4f1fb'; x.fillRect(0, 0, S, S); x.imageSmoothingQuality = 'high';
      x.drawImage(C.cv, (cx - r.left - half) * sx, (cy - r.top - half) * sy, half * 2 * sx, half * 2 * sy, 0, 0, S, S);
      x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 5; x.beginPath(); x.arc(S / 2, S / 2, 12, 0, 7); x.stroke(); x.strokeStyle = 'rgba(40,32,78,.85)'; x.lineWidth = 2.5; x.stroke();
      x.beginPath(); x.moveTo(S / 2 - 22, S / 2); x.lineTo(S / 2 - 15, S / 2); x.moveTo(S / 2 + 15, S / 2); x.lineTo(S / 2 + 22, S / 2); x.moveTo(S / 2, S / 2 - 22); x.lineTo(S / 2, S / 2 - 15); x.moveTo(S / 2, S / 2 + 15); x.lineTo(S / 2, S / 2 + 22); x.stroke();
      let lx = cx - S / 2, ly = cy - S - 64; if (ly < 6) { ly = Math.max(6, cy - S / 2); lx = cx > innerWidth / 2 ? cx - S - 64 : cx + 64; }
      el.style.left = Math.max(4, Math.min(innerWidth - S - 4, lx)) + 'px'; el.style.top = ly + 'px'; el.style.display = 'block'; }
    const req = () => { if (!raf) raf = requestAnimationFrame(show); };
    return {
      down(e) { if (!e || e.pointerType !== 'touch' || !dense()) return false; act = { id: e.pointerId, cx: e.clientX, cy: e.clientY }; req(); return true; },
      move(e) { if (!act || !e || e.pointerId !== act.id) return; act.cx = e.clientX; act.cy = e.clientY; req(); },
      up(e) { if (!act || !e || e.pointerId !== act.id) return false; act = null; if (el) el.style.display = 'none'; return e.type === 'pointerup'; } };
  })();
  pointer(C.cv, cfg.W, cfg.H, {
    down(x, y, e) { if (over || thinking || Hub.paused || !human(cfg.turn(s))) return; if (e && LP.down(e)) { ui.hover = cfg.hoverAt ? cfg.hoverAt(x, y, s) : null; return; } const m = cfg.click(x, y, s, ui); if (m != null) { const ok = cfg.moves(s).find((q) => cfg.same ? cfg.same(q, m) : JSON.stringify(q) === JSON.stringify(m)); if (ok !== undefined) apply(ok, cfg.turn(s)); else { ui.sel = null; Hub.sound.tone(200, 0.05, 'square', 0.05); } } },
    move(x, y, d, e) { LP.move(e); ui.hover = cfg.hoverAt ? cfg.hoverAt(x, y, s) : null; },
    up(x, y, e) { if (LP.up(e)) this.down(x, y, null); }
  });
  keys((c, e) => { if ((c === 'KeyZ' || c === 'Backspace') && !e.ctrlKey) undo(); if (cfg.key) cfg.key(c, s, ui, (m) => { if (!over && !thinking && human(cfg.turn(s)) && cfg.moves(s).some((q) => JSON.stringify(q) === JSON.stringify(m))) apply(m, cfg.turn(s)); }); });
  const ub = $('undo'); if (ub) ub.onclick = undo;
  segDraw = seg(MODES, mode, (m) => { if (m === 'online') return netPick(); if (on) netQuit(true); mode = m; Hub.set('mode', m); reset(); }) || null;
  Hub.on('restart', () => (on ? netAgain() : reset()));
  Hub.loop((dt) => { tg += dt; ui.t += dt; P.update(dt); if (cfg.tick) cfg.tick(dt, s, ui); }, () => { const ctx = C.ctx; cfg.draw(ctx, s, ui, tg); P.draw(ctx); }, 60).start();
  reset();
    // ---- [w22] Online mỗi người một máy (Hub.net): chủ phòng = ghế 0, ván đầu chủ phòng cầm bên 1 (đi trước), đấu lại thì đổi bên.
  // Mỗi nước gửi {t:'mv', g, n, m, h}; hai máy cùng tính lại bằng cfg.play (ngẫu nhiên theo hạt giống chung của phòng), so mã băm trạng thái sau nước đi; lệch → chủ phòng gửi lại toàn bộ {t:'sync'}.
  function netOpp() { const r = on && on.room, n = r && r.names && r.names[1 - r.me]; return String(n || T('Đối thủ', 'Opponent')).replace(/[&<>"']/g, ''); }
  function netSeed(n) { return (((on.room.seed | 0) ^ Math.imul(on.g + 1, 0x9E3779B1)) + Math.imul(n + 1, 0x85EBCA6B)) >>> 0; }
  function netInit() { return seeded(netSeed(-1), () => cfg.init('duo')); }
  function netPlay(s0, m, by) {
    const n = hist.length - 1, s1 = seeded(netSeed(n), () => cfg.play(s0, m)), h = netHash(s1);
    if (!on.remote) { if (by === on.side) on.room.send({ t: 'mv', g: on.g, n, m, h }); }
    else if (on.expect != null && on.expect !== h) setTimeout(netNeed, 0);
    return s1;
  }
  function netSay() {
    const mine = cfg.turn(s) === on.side, t = on.tally, x = cfg.extra && cfg.extra(s, 'duo');
    st.innerHTML = '🌐 ' + (mine ? '<b>' + T('Lượt của bạn', 'Your turn') + '</b>' : '⏳ ' + netOpp() + T(' đang đi…', ' is moving…')) +
      ' · ' + T('bạn cầm', 'you play') + ' <span class="dot p' + on.side + '"></span>' + (x ? ' · ' + x : '') + (t[0] + t[1] + t[2] ? ' · ' + t[0] + '–' + t[1] : '');
  }
  function netStatus(html) { if (st) st.innerHTML = '🌐 ' + html; }
  function netNeed() { if (!on) return; if (on.room.isHost) netSync(); else on.room.send({ t: 'need' }); }
  function netSync() { if (on) on.room.send({ t: 'sync', g: on.g, n: hist.length, s: netEnc(s), tally: on.tally }); }
  function netMsg(o) {
    if (!on || !o || typeof o !== 'object') return;
    if (o.t === 'mv') {
      if (o.g !== on.g || o.n !== hist.length || over || cfg.turn(s) === on.side) return netNeed();
      let ok; try { ok = cfg.moves(s).find((q) => (cfg.same ? cfg.same(q, o.m) : JSON.stringify(q) === JSON.stringify(o.m))); } catch (e) { ok = undefined; }
      if (ok === undefined) return netNeed();
      on.remote = true; on.expect = o.h; let bad = false; try { apply(ok, cfg.turn(s)); } catch (e) { bad = true; } finally { on.remote = false; on.expect = null; }
      if (bad) netNeed();
    } else if (o.t === 'need') { if (on.room.isHost) netSync(); }
    else if (o.t === 'sync') {
      if (on.room.isHost) return; on.syncs = (on.syncs || 0) + 1;
      if (o.g !== on.g) { on.g = o.g; on.side = ((on.room.me + o.g) % 2) + 1; on.want = on.peerWant = 0; on.wait = false; }
      if (Array.isArray(o.tally)) on.tally = o.tally.slice(0, 3);
      s = netDec(o.s); hist = new Array(o.n).fill(s); ui.sel = null; ui.last = null; ui.net = on.side;
      const w = cfg.winner(s); if (w) { if (!over) end(w); } else { over = false; say(); }
    } else if (o.t === 'again') {
      on.peerWant = o.g; if (on.want === o.g) netNew(o.g);
      else if (over) { Hub.toast(netOpp() + T(' muốn đấu lại – bấm Đấu lại!', ' wants a rematch – tap Rematch!'), 2200); }
    } else if (o.t === 'bye') netLeft();
  }
  function netNew(g) { on.g = g; on.want = on.peerWant = 0; on.wait = false; on.side = ((on.room.me + g) % 2) + 1; reset(); }
  function netStart(room) {
    if (!room || (on && on.room === room)) return;
    if (on) netQuit(true);
    on = { room, g: 0, side: 1, want: 0, peerWant: 0, wait: false, tally: [0, 0, 0], left: false, remote: false, expect: null, h: {} };
    on.h.msg = (o) => netMsg(o);
    on.h.leave = () => netLeft();
    on.h.close = () => netLeft();
    on.h.drop = () => { if (on && !over) Hub.toast(T('Mất kết nối – đang nối lại…', 'Connection lost – reconnecting…'), 2400); };
    on.h.back = () => { if (!on) return; Hub.toast(T('Đã kết nối lại', 'Reconnected'), 1400); if (on.room.isHost) netSync(); };
    for (const k in on.h) try { room.on(k, on.h[k]); } catch (e) { /* */ }
    mode = 'online'; if (segDraw) segDraw('online'); const u = $('undo'); if (u) u.style.visibility = 'hidden';
    Hub.toast(T('Đã vào phòng ', 'Joined room ') + (room.code || '') + ' · ' + T('đấu với ', 'vs ') + netOpp(), 2000);
    netNew(0);
  }
  function netQuit(silent) {
    if (!on) return; const r = on.room;
    for (const k in on.h) try { r.off(k, on.h[k]); } catch (e) { /* */ }
    try { r.send({ t: 'bye' }); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ }
    on = null; const u = $('undo'); if (u) u.style.visibility = ''; mode = Hub.get('mode', MODES[0][0]); if (!MODES.some((q) => q[0] === mode) || mode === 'online') mode = MODES[0][0];
    if (!silent) { if (segDraw) segDraw(mode); reset(); }
  }
  function netLeft() {
    if (!on || on.left) return; on.left = true;
    if (!over && hist.length >= 2) { over = true; thinking = false; ui.sel = null; netEnd(on.side, T('Đối thủ đã rời phòng – bạn thắng!', 'Opponent left – you win!')); }
    else if (!over) { Hub.toast(T('Đối thủ đã rời phòng', 'Your opponent left the room'), 2400); netQuit(); }
    else { Hub.toast(T('Đối thủ đã rời phòng', 'Your opponent left the room'), 2400); netStatus(T('Đối thủ đã rời phòng', 'Opponent left the room')); }
  }
  function netEnd(w, why) {
    const won = w === on.side, draw = w === 3, t = on.tally; t[draw ? 2 : won ? 0 : 1]++;
    const title = why || (draw ? T('Hòa!', 'Draw!') : won ? T('Bạn thắng!', 'You win!') : netOpp() + T(' thắng!', ' wins!')), sc = cfg.score ? cfg.score(s) : null;
    netStatus(title);
    if (won || draw) { const cs = ['#7b68c8', '#e8536f', '#f2c14e', '#3fb47a', '#4a8fe0']; for (let k = 0; k < (draw ? 3 : 8); k++) setTimeout(() => { P.burst(cfg.W * (0.15 + Math.random() * 0.7), cfg.H * (0.2 + Math.random() * 0.5), cs[k % 5], 18, 220, 260); }, k * 110); }
    let n = Hub.get('netWins', 0); if (won) { n++; Hub.set('netWins', n); }
    const lines = (sc ? [(on.side === 1 ? sc[0] + ' – ' + sc[1] : sc[1] + ' – ' + sc[0])] : []).concat([T('Tỉ số với ', 'Score vs ') + netOpp() + ': ' + t[0] + ' – ' + t[1] + (t[2] ? T(' (hòa ', ' (draws ') + t[2] + ')' : '')]);
    Hub.gameOver({ score: won ? n : null, mode: 'online', won, title, lines, delay: 900, againLabel: on.left ? T('Chơi với máy', 'Play offline') : T('Đấu lại (đổi bên)', 'Rematch (swap sides)'), format: (v) => v + T(' trận thắng online', ' online wins') });
  }
  function netAgain() {
    if (!on) return reset();
    if (on.left) return netQuit();
    if (!over) { Hub.toast(T('Đang đấu online – hết ván mới đấu lại được', 'Online match in progress – finish this game first'), 1800); return; }
    const g = on.g + 1; on.want = g; try { on.room.send({ t: 'again', g }); } catch (e) { /* */ }
    if (on.peerWant === g) netNew(g); else { on.wait = true; netStatus('⏳ ' + T('Đang chờ ', 'Waiting for ') + netOpp() + T(' đồng ý đấu lại…', ' to accept the rematch…')); }
  }
  function netPick() {
    if (on) return; const prev = mode;
    if (!netOk()) { if (segDraw) segDraw(prev); return; }
    let p; try { p = Hub.net.lobby({ min: 2, max: 2, mode: 'online', title: (Hub.meta && Hub.meta.name) || '' }); } catch (e) { p = null; }
    Promise.resolve(p).then((room) => { if (room) netStart(room); else if (!on && segDraw) segDraw(prev); }, () => { if (!on && segDraw) segDraw(prev); });
  }
  Hub.on('netjoin', (room) => netStart(room));
  const api = { get net() { return on; }, netStart, netQuit, turnNow: () => cfg.turn(s), mine: () => !!on && !over && cfg.turn(s) === on.side, get lv() { return lv; }, setLv(v) { lv = v; Hub.set('lv', v); }, get s() { return s; }, get over() { return over; }, get thinking() { return thinking; }, get mode() { return mode; }, apply: (m) => apply(m, cfg.turn(s)), moves: () => cfg.moves(s), setMode(m) { mode = m; reset(); }, reset, undo, P, ui: () => ui };
  window.__t = api; return api;
}

// ---- Quân cờ nổi khối 3D (bóng đổ mềm, chuyển sắc, viền vát, đốm sáng) – vẽ sẵn thành ảnh nhỏ theo màu/cỡ/độ nét rồi dùng lại: sắc nét ở mọi DPR, không tạo gradient mỗi khung ----
export function shade(hex, k) { // k > 0 sáng hơn, k < 0 tối hơn
  let h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  const n = parseInt(h.slice(0, 6), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
}
const SPR = new Map();
function sprite(col, r, sc, flat) {
  const key = col + '|' + Math.round(r * sc * 2) + '|' + (flat ? 1 : 0); let s = SPR.get(key); if (s) return s;
  if (SPR.size > 400) SPR.clear();
  const R = r * sc, pad = Math.ceil(R * 0.35) + 2, size = Math.ceil(R * 2 + pad * 2), c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), cx = size / 2, cy = size / 2 - R * 0.06;
  // bóng đổ mềm
  const sh = x.createRadialGradient(cx, cy + R * 0.28, R * 0.5, cx, cy + R * 0.28, R * 1.22); sh.addColorStop(0, 'rgba(25,18,60,.34)'); sh.addColorStop(1, 'rgba(25,18,60,0)');
  x.fillStyle = sh; x.beginPath(); x.ellipse(cx, cy + R * 0.28, R * 1.22, R * 1.12, 0, 0, 7); x.fill();
  // cạnh dày (tạo khối)
  if (!flat) { x.fillStyle = shade(col, -0.42); x.beginPath(); x.arc(cx, cy + R * 0.1, R, 0, 7); x.fill(); }
  // mặt chính chuyển sắc
  const g = x.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.1, cx, cy, R * 1.05); g.addColorStop(0, shade(col, 0.38)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, -0.22));
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * (flat ? 1 : 0.96), 0, 7); x.fill();
  // vòng vát bên trong
  x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = Math.max(1, R * 0.07); x.beginPath(); x.arc(cx, cy, R * 0.72, 0, 7); x.stroke();
  x.strokeStyle = shade(col, -0.3); x.globalAlpha = 0.5; x.lineWidth = Math.max(1, R * 0.05); x.beginPath(); x.arc(cx, cy + R * 0.02, R * 0.66, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); x.globalAlpha = 1;
  // đốm sáng
  const sp = x.createRadialGradient(cx - R * 0.34, cy - R * 0.42, 0, cx - R * 0.34, cy - R * 0.42, R * 0.55); sp.addColorStop(0, 'rgba(255,255,255,.75)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = sp; x.beginPath(); x.arc(cx - R * 0.34, cy - R * 0.42, R * 0.55, 0, 7); x.fill();
  s = { c, size, sc }; SPR.set(key, s); return s;
}
// orb(ctx, x, y, r, màu, { a: độ mờ, flat, scale }) – r tính theo toạ độ game
export function orb(ctx, x, y, r, col, o = {}) {
  if (!(r > 0)) return;
  const t = ctx.getTransform(), sc = Math.max(1, Math.hypot(t.a, t.b) * (o.scale || 1)), s = sprite(col, r, sc, o.flat), d = s.size / sc;
  const a0 = ctx.globalAlpha; if (o.a != null) ctx.globalAlpha = a0 * o.a;
  ctx.drawImage(s.c, x - d / 2, y + r * 0.06 * 1 - d / 2, d, d);
  ctx.globalAlpha = a0;
}
// nền bàn có khung vát + bóng trong (thay cho khung phẳng)
export function frame(ctx, x, y, w, h, r, col = '#d8cdef') {
  ctx.save();
  ctx.shadowColor = 'rgba(30,20,70,.28)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, shade(col, 0.18)); g.addColorStop(1, shade(col, -0.16));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, h - 2, r - 1); ctx.stroke();
}
// vòng nhấp nháy đánh dấu nước vừa đi
export function lastMark(ctx, x, y, r, t, col = '#f2c14e') {
  const k = 0.5 + 0.5 * Math.sin(t * 5); ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.45 + 0.4 * k; ctx.lineWidth = 2.5; ctx.setLineDash([r * 0.5, r * 0.32]); ctx.lineDashOffset = -t * 18; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.restore();
}
