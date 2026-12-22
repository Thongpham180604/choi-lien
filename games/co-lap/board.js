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
export function boardGame(cfg) {
  const C = canvas(cfg.W, cfg.H), P = particles();
  const MODES = cfg.modes || [['easy', 'Máy dễ', 'Easy CPU'], ['hard', 'Leo hạng', 'Ranked'], ['duo', '2 người', '2 players']];
  let mode = Hub.get('mode', MODES[0][0]); if (!MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let aiGen = 0, s, hist, ui, over, cancel = null, started = false, thinking = false, tg = 0;
  const duo = () => mode === 'duo' || mode === 'duo4';
  let lv = Hub.get('lv', 1); // bậc thang đấu máy khó 1..10: máy mạnh dần
  const rk = () => T('Bậc ', 'Tier ') + lv + '/10 · ' + T(...RANKS[lv - 1]);
  const tally = () => Hub.get('tally', [0, 0, 0]);
  const human = (pl) => duo() || pl === 1;
  const st = $('status');
  function say() {
    if (!st) return; if (over) return;
    const pl = cfg.turn(s), nm = cfg.names ? cfg.names(pl, mode) : (duo() ? T('Người ', 'Player ') + pl : pl === 1 ? T('Bạn', 'You') : T('Máy', 'CPU'));
    st.innerHTML = '<span class="dot p' + pl + '"></span>' + (thinking ? T('Máy đang nghĩ…', 'CPU thinking…') : (duo() ? T('Lượt ', 'Turn: ') + nm : pl === 1 ? T('Lượt của bạn', 'Your turn') : nm)) + (cfg.extra && cfg.extra(s, mode) ? ' · ' + cfg.extra(s, mode) : '') + (mode === 'hard' ? ' · ' + (hist.length || (cfg.extra && cfg.extra(s, mode)) ? T('Bậc ', 'Tier ') + lv : rk()) : '') + (mode === 'duo' && !hist.length && tally()[0] + tally()[1] ? ' · ' + tally()[0] + '–' + tally()[1] : '') + (!Hub.isTouch && hist.length && cfg.canUndo !== false && !over ? ' <span class="kh">· Z ' + T('đi lại', 'undo') + '</span>' : '');
  }
  function reset() { aiGen++; if (cancel) cancel(); cancel = null; thinking = false; s = cfg.init(mode); hist = []; ui = { sel: null, last: null, hover: null, t: 0, mode, flash: [] }; over = false; P.clear(); say(); next(); }
  function apply(m, by) {
    if (over) return; hist.push(s); s = cfg.play(s, m); ui.last = m; ui.sel = null; ui.t = 0;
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
    const pl = cfg.turn(s); if (human(pl)) return;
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
    over = true; thinking = false; ui.sel = null;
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
  function undo() { if (thinking || over || !hist.length) return; if (cfg.canUndo === false) return; s = hist.pop(); if (!duo()) while (hist.length && !human(cfg.turn(s))) s = hist.pop(); ui.sel = null; ui.last = null; say(); Hub.sound.play('click'); }
  pointer(C.cv, cfg.W, cfg.H, {
    down(x, y) { if (over || thinking || Hub.paused || !human(cfg.turn(s))) return; const m = cfg.click(x, y, s, ui); if (m != null) { const ok = cfg.moves(s).find((q) => cfg.same ? cfg.same(q, m) : JSON.stringify(q) === JSON.stringify(m)); if (ok !== undefined) apply(ok, cfg.turn(s)); else { ui.sel = null; Hub.sound.tone(200, 0.05, 'square', 0.05); } } },
    move(x, y) { ui.hover = cfg.hoverAt ? cfg.hoverAt(x, y, s) : null; }
  });
  keys((c, e) => { if ((c === 'KeyZ' || c === 'Backspace') && !e.ctrlKey) undo(); if (cfg.key) cfg.key(c, s, ui, (m) => { if (!over && !thinking && human(cfg.turn(s)) && cfg.moves(s).some((q) => JSON.stringify(q) === JSON.stringify(m))) apply(m, cfg.turn(s)); }); });
  const ub = $('undo'); if (ub) ub.onclick = undo;
  seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
  Hub.on('restart', reset);
  Hub.loop((dt) => { tg += dt; ui.t += dt; P.update(dt); if (cfg.tick) cfg.tick(dt, s, ui); }, () => { const ctx = C.ctx; cfg.draw(ctx, s, ui, tg); P.draw(ctx); }, 60).start();
  reset();
  const api = { get lv() { return lv; }, setLv(v) { lv = v; Hub.set('lv', v); }, get s() { return s; }, get over() { return over; }, get thinking() { return thinking; }, get mode() { return mode; }, apply: (m) => apply(m, cfg.turn(s)), moves: () => cfg.moves(s), setMode(m) { mode = m; reset(); }, reset, undo, P, ui: () => ui };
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
