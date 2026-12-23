// Khung game đối kháng thời gian thực 2 người cho GameGame: 2 người cùng máy (bàn phím chia đôi hoặc mỗi người nửa màn hình cảm ứng) hoặc đấu máy.
// Điều khiển trả về { x, y } trong khoảng -1..1 và a (nút hành động). P1: W A S D + Space/F · P2: mũi tên + Enter/L (đấu máy: P1 dùng được cả hai).
import { Hub, T, $, canvas, keys, particles, text, panel, seg, FONT } from './kit.js';
import { netDuel } from './duelnet.js';
import { fluidView } from './view.js';
export { Hub, T, $, text, panel, particles };
const RANKS = [['Tập sự', 'Rookie'], ['Đồng', 'Bronze'], ['Bạc', 'Silver'], ['Vàng', 'Gold'], ['Bạch kim', 'Platinum'], ['Ngọc bích', 'Jade'], ['Kim cương', 'Diamond'], ['Cao thủ', 'Master'], ['Đại cao thủ', 'Grandmaster'], ['Huyền thoại', 'Legend']];
const hasAch = (id) => ((Hub.meta && Hub.meta.achievements) || []).some((a) => a.id === id);
export function duel(cfg) {
  // cfg: { W, H, split: 'lr' | 'tb', modes?, rounds (thắng mấy hiệp), init(mode), round(g), update(dt, g, ctl), draw(ctx, g, t), ai(g, dt) -> ctl P2, names?, onEnd? }
  let W = cfg.W, H = cfg.H; const P = particles();
  // [w20] cfg.fluid = { minH, maxW, maxH }: sân co giãn theo màn (view.js) – game nhận cỡ mới qua cfg.layout(W, H); trong trận giữ nguyên cỡ
  const FL = cfg.fluid ? fluidView(Object.assign({ W, H }, cfg.fluid, { onSize(w, h) { W = w; H = h; if (cfg.layout) cfg.layout(w, h); try { if (g && state === 'ready') g = cfg.init(mode); } catch (e) { /* lúc khởi tạo */ } } })) : null;
  const C = FL ? { cv: FL.cv, get ctx() { return FL.ctx; } } : canvas(cfg.W, cfg.H);
  const NET = netDuel(cfg);
  const MODES = cfg.modes || [['cpu', 'Đấu máy', 'vs CPU'], ['duo', '2 người', '2 players']];
  NET.modes(MODES);
  let mode = Hub.get('mode', MODES[0][0]); if (!MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let g, state = 'ready', wins, cd = 0, tg = 0, msg = '', banner = 0, startedOnce = false;
  let lv = Hub.get('lv', 1), aiLast = null, aiDt = 0, aiClock = 0; // bậc thang đấu máy 1..10: máy phản xạ nhanh dần
  const rk = () => '🏅 ' + T('Bậc ', 'Tier ') + lv + '/10 · ' + T(...RANKS[lv - 1]);
  const held = keys((c) => { if (state === 'ready' && ['Space', 'Enter', 'KeyF', 'KeyL'].includes(c)) begin(); press(c); if (state === 'play' && cfg.key) cfg.key(c, g, api); });
  const tap = [false, false], touch = [null, null], tapPos = [null, null];
  // [w27] cần điều khiển ảo nổi (hiện đúng chỗ ngón cái chạm, to theo màn hình – kiểu game di động) + ngón thứ hai cùng phía = nút hành động tức thì
  // bán kính cần tính theo px màn hình (52–70 px × --ctl-k) rồi đổi ra đơn vị sân → điện thoại hay iPad đều cùng cảm giác tay
  let ctlK = 1, ctlKT = -9, pxK = 1; const taps = [];
  const pxPer = () => { const r = C.cv.getBoundingClientRect(); return Math.max(r.width, r.height) / Math.max(W, H) || 1; };
  const stickR = () => { const now = performance.now(); if (now - ctlKT > 1000) { ctlKT = now; ctlK = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')) || 1; pxK = pxPer(); } return Math.max(40, Math.max(52, Math.min(70, Math.min(innerWidth, innerHeight) * 0.14)) * ctlK / pxK); };
  function press(c) { if (['Space', 'KeyF'].includes(c) || (cpu() && c === 'Enter')) tap[0] = true; if (!cpu() && ['Enter', 'KeyL', 'ShiftRight'].includes(c)) tap[1] = true; }
  const cpu = () => mode !== 'duo' || NET.on;
  function ctl(i) {
    const o = { x: 0, y: 0, a: false, hold: false };
    const K = i === 0 ? (cpu() ? { l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], a: ['Space', 'KeyF', 'Enter'] } : { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'], a: ['Space', 'KeyF'] }) : { l: ['ArrowLeft'], r: ['ArrowRight'], u: ['ArrowUp'], d: ['ArrowDown'], a: ['Enter', 'KeyL', 'ShiftRight'] };
    const h = (a) => a.some((k) => held.has(k));
    o.x = (h(K.r) ? 1 : 0) - (h(K.l) ? 1 : 0); o.y = (h(K.d) ? 1 : 0) - (h(K.u) ? 1 : 0); o.hold = h(K.a);
    const t = touch[i]; if (t) { const dx = t.x - t.x0, dy = t.y - t.y0, m = Math.hypot(dx, dy); const SR = stickR(); if (m > Math.max(6, SR * 0.12)) { const k = Math.min(1, m / SR); o.x = dx / m * k; o.y = dy / m * k; } o.hold = true; o.pos = { x: t.x, y: t.y }; }
    if (tap[i]) { o.a = true; tap[i] = false; o.tap = tapPos[i]; tapPos[i] = null; }
    if (cfg.split === 'tb' && i === 0 && t) { /* nửa dưới: giữ nguyên hướng */ }
    // Kéo theo đúng hướng ngón tay trên màn hình (cả người ngồi đối diện phía trên) – điều khiển trực quan nhất khi dùng chung một máy
    return o;
  }
  const at = (e) => { const r = C.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  const owner = new Map();
  const side = (p) => (cpu() ? 0 : cfg.split === 'tb' ? (p.y < H / 2 ? 1 : 0) : (p.x < W / 2 ? 0 : 1));
  C.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (Hub.paused) return; if (state === 'ready' && !NET.on) { begin(); } if (state === 'over') return; const p = at(e), i = side(p); owner.set(e.pointerId, i); if (touch[i] && touch[i].id !== e.pointerId) { tap[i] = true; tapPos[i] = { x: p.x, y: p.y }; taps.push({ x: p.x, y: p.y, i, t: performance.now() }); if (taps.length > 6) taps.shift(); } else touch[i] = { x0: p.x, y0: p.y, x: p.x, y: p.y, t: performance.now(), id: e.pointerId }; try { C.cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
  C.cv.addEventListener('pointermove', (e) => { const i = owner.get(e.pointerId); if (i === undefined || !touch[i] || touch[i].id !== e.pointerId) return; const p = at(e); touch[i].x = p.x; touch[i].y = p.y; });
  const up = (e) => { const i = owner.get(e.pointerId); owner.delete(e.pointerId); if (i === undefined || !touch[i] || touch[i].id !== e.pointerId) return; const t = touch[i]; if (performance.now() - t.t < 250 && Math.hypot(t.x - t.x0, t.y - t.y0) < 12) { tap[i] = true; tapPos[i] = { x: t.x0, y: t.y0 }; } touch[i] = null; };
  C.cv.addEventListener('pointerup', up); C.cv.addEventListener('pointercancel', up);
  function reset() { if (FL) FL.setLock(false); wins = [0, 0]; g = cfg.init(mode); state = 'ready'; P.clear(); msg = ''; tap[0] = tap[1] = false; }
  function begin() { if (state !== 'ready' || NET.hold()) return; if (FL) FL.lock = true; if (!startedOnce) { startedOnce = true; Hub.started(); } newRound(); }
  function newRound() { cfg.round(g, mode); state = 'count'; cd = 2.4; Hub.sound.tone(440, 0.08, 'sine', 0.1); }
  function point(i, why) {
    if (state !== 'play') return; if (NET.on) NET.pt(i, why); wins[i]++; state = 'point'; banner = 1.6; msg = (why ? why + ' · ' : '') + name(i) + T(' ghi điểm!', ' scores!');
    NET.snd(cpu() && i === 1 ? 'lose' : 'bonus', i); Hub.vibrate && Hub.vibrate(40);
    if (wins[i] >= (cfg.rounds || 3)) { state = 'over'; setTimeout(() => finish(i), 900); }
  }
  function tie(why) { if (state !== 'play') return; if (NET.on) NET.pt(-1, why); state = 'point'; banner = 1.4; msg = why || T('Hòa hiệp này!', 'Round drawn!'); NET.snd('click', -1); }
  function name(i) { if (NET.on) return NET.name(i); return cfg.names ? cfg.names(i, mode) : cpu() ? (i ? T('Máy', 'CPU') : T('Bạn', 'You')) : T('Người ', 'Player ') + (i + 1); }
  function finish(i) { if (NET.on) return NET.finish(i);
    const won = !cpu() || i === 0; if (cfg.onEnd) cfg.onEnd(i, mode, wins, g);
    const extra = []; let promo = false; if (cpu() && mode === 'cpu') { if (i === 0) { if (lv < 10) { lv++; Hub.set('lv', lv); promo = true; extra.push(T('Lên ', 'Promoted: ') + rk() + ' 🎉'); } else extra.push(T('Bạn đã hạ Huyền thoại! 👑', 'You beat the Legend! 👑')); if (lv >= 5 && hasAch('lv5')) Hub.unlock('lv5'); if (lv >= 10 && hasAch('lv10')) Hub.unlock('lv10'); } else extra.push(rk() + T(' – thử lại nhé!', ' – try again!')); }
    if (mode === 'duo') { const t = Hub.get('tally', [0, 0]); t[i]++; Hub.set('tally', t); extra.push(T('Tổng tỉ số: ', 'Overall: ') + t[0] + ' – ' + t[1]); }
    Hub.sound.play(won ? 'win' : 'lose');
    const n = cpu() && i === 0 ? Hub.get('wins', 0) + 1 : Hub.get('wins', 0); if (cpu() && i === 0) Hub.set('wins', n);
    Hub.gameOver({ score: cpu() && i === 0 ? n : 0, mode, won, title: cpu() ? (i === 0 ? T('Bạn thắng!', 'You win!') : T('Máy thắng rồi', 'The CPU wins')) : name(i) + T(' thắng!', ' wins!'), lines: (cpu() && i === 0 ? [wins[0] + ' – ' + wins[1]] : []).concat(extra), delay: 300, next: promo ? () => { reset(); begin(); } : undefined, nextLabel: T('Đấu bậc ', 'Play tier ') + lv, againLabel: T('Chơi lại', 'Play again'), format: cpu() && i === 0 ? (v) => v + T(' trận thắng', ' wins') : () => wins[0] + ' – ' + wins[1] });
  }
  function update(dt) {
    tg += dt; P.update(dt); if (NET.on && NET.tick(dt)) return;
    if (state === 'count') { cd -= dt; if (cd <= 0) { state = 'play'; Hub.sound.tone(880, 0.12, 'sine', 0.12); } }
    if (state === 'point') { banner -= dt; if (banner <= 0) newRound(); }
    if (state === 'play') { const a = ctl(0); let b; if (NET.on) b = NET.rctl(); else if (cpu()) {
        // Thang bậc thật sự: máy bậc thấp phản xạ chậm (độ trễ quyết định) và di chuyển chậm hơn; bậc 10 gần như tức thì
        const L = mode === 'cpu' ? lv : 10; aiDt += dt; aiClock -= dt;
        if (!aiLast || aiClock <= 0) { const o = cfg.ai(g, aiDt, L) || { x: 0, y: 0, a: false }; aiDt = 0; aiClock = mode === 'cpu' && cfg.aiLag !== false ? Math.max(0, 0.28 - 0.031 * (L - 1)) : 0; const k = mode === 'cpu' && cfg.aiSlow !== false ? 0.6 + 0.0445 * (L - 1) : 1; aiLast = { ...o, x: (o.x || 0) * k, y: (o.y || 0) * k }; b = aiLast; }
        else b = { ...aiLast, a: false, tap: null };
      } else b = ctl(1); cfg.update(dt, g, [a, b], api); }
    else { tap[0] = tap[1] = false; if (cfg.idle) cfg.idle(dt, g); }
  }
  // [w27] vẽ cần điều khiển nổi: đế tròn mờ ở chỗ ngón cái đặt + núm theo ngón, màu theo người chơi; vòng loé khi chạm ngón thứ hai
  function sticks(ctx) {
    if (cfg.stickUI === false || state === 'ready') { taps.length = 0; return; } const SR = stickR(), now = performance.now();
    for (let i = 0; i < 2; i++) { const t = touch[i]; if (!t) continue; const dx = t.x - t.x0, dy = t.y - t.y0, m = Math.hypot(dx, dy); if (m < SR * 0.12 && now - t.t < 160) continue;
      const col = i ? '232,83,111' : '123,104,200', k = m > SR ? SR / m : 1; ctx.save(); ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = Math.max(2, 3 / pxK); ctx.beginPath(); ctx.arc(t.x0, t.y0, SR, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(40,32,78,.3)'; ctx.lineWidth = Math.max(3, 5 / pxK); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(1.5, 2 / pxK); ctx.stroke();
      ctx.strokeStyle = 'rgba(' + col + ',.45)'; ctx.beginPath(); ctx.arc(t.x0, t.y0, SR * 0.62, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(' + col + ',.62)'; ctx.beginPath(); ctx.arc(t.x0 + dx * k, t.y0 + dy * k, SR * 0.44, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); ctx.restore(); }
    for (let j = taps.length - 1; j >= 0; j--) { const q = taps[j], a = 1 - (now - q.t) / 320; if (a <= 0) { taps.splice(j, 1); continue; } ctx.save(); ctx.globalAlpha = a * 0.8; ctx.strokeStyle = q.i ? '#e8536f' : '#7b68c8'; ctx.lineWidth = Math.max(3, 5 / pxK); ctx.beginPath(); ctx.arc(q.x, q.y, SR * (0.5 + (1 - a) * 0.6), 0, 7); ctx.stroke(); ctx.restore(); }
  }
  function render() {
    const ctx = C.ctx; if (FL) FL.begin(); cfg.draw(ctx, g, tg, api); P.draw(ctx);
    // điểm
    const top = cfg.scoreY ?? 26;
    if (cfg.split === 'tb') { ctx.save(); ctx.translate(W - 18, H / 2); text(ctx, String(wins[NET.flip ? 1 : 0]), 0, 34, 26, NET.flip ? '#e8536f' : '#6c58bf', 'center', 900); ctx.rotate(Math.PI); text(ctx, String(wins[NET.flip ? 0 : 1]), 0, 34, 26, NET.flip ? '#6c58bf' : '#e8536f', 'center', 900); ctx.restore(); }
    else { text(ctx, name(0) + ' ' + wins[0], 12, top, 15, '#6c58bf', 'left', 900); text(ctx, wins[1] + ' ' + name(1), W - 12, top, 15, '#e8536f', 'right', 900); }
    const big = (s, sub) => { ctx.fillStyle = 'rgba(53,45,92,.35)'; ctx.fillRect(0, H / 2 - 50, W, 100); text(ctx, s, W / 2, H / 2 + 6, 30, '#fff', 'center', 900); if (sub) { ctx.font = '700 13px ' + FONT; let L = [sub]; if (ctx.measureText(sub).width > W - 24) { const w = sub.split(' '); let best = 1, bd = 1e9; for (let k = 1; k < w.length; k++) { const d = Math.abs(ctx.measureText(w.slice(0, k).join(' ')).width - ctx.measureText(w.slice(k).join(' ')).width); if (d < bd) { bd = d; best = k; } } L = [w.slice(0, best).join(' '), w.slice(best).join(' ')]; } const fs = Math.min(13, 13 * (W - 24) / Math.max(...L.map((l) => ctx.measureText(l).width))); L.forEach((l, k) => text(ctx, l, W / 2, H / 2 + (L.length > 1 ? 28 : 34) + k * 15, fs, '#fff', 'center', 700)); } };
    if (state === 'ready' && !NET.on) { const sub = mode === 'cpu' ? rk() : mode === 'duo' && Hub.get('tally', [0, 0])[0] + Hub.get('tally', [0, 0])[1] ? T('Tổng tỉ số: ', 'Overall: ') + Hub.get('tally', [0, 0]).join(' – ') : ''; if (sub) { ctx.fillStyle = 'rgba(53,45,92,.5)'; ctx.fillRect(0, H / 2 - 80, W, 28); text(ctx, sub, W / 2, H / 2 - 61, 13, '#fff', 'center', 800); } }
    if (state === 'ready' && !NET.on) big(T('Chạm để bắt đầu', 'Tap to start'), cfg.split === 'lr' && Hub.isTouch && innerHeight > innerWidth ? T('📱↻ Xoay ngang điện thoại để chơi thoải mái hơn', '📱↻ Turn your phone sideways for a better view') : cfg.hint ? cfg.hint(mode) : (cpu() ? T('Thắng ', 'First to ') + (cfg.rounds || 3) + T(' hiệp', ' points') : cfg.split === 'tb' ? T('Mỗi người một nửa màn hình (trên/dưới)', 'Each player takes a half (top/bottom)') : T('P1: W A S D + Space · P2: mũi tên + Enter', 'P1: W A S D + Space · P2: arrows + Enter')));
    else if (state === 'count') big(String(Math.ceil(cd / 0.8)), T('Thắng ', 'First to ') + (cfg.rounds || 3));
    else if (state === 'point' || state === 'over') big(msg.length > 28 ? name(wins[0] > wins[1] ? 0 : 1) + ' ★' : msg);
  }
  const api = { get lv() { return lv; }, setLv(v) { lv = v; Hub.set('lv', v); }, held, get g() { return g; }, get state() { return state; }, get mode() { return mode; }, get wins() { return wins; }, point, tie, P, get W() { return W; }, get H() { return H; }, cpu: () => mode !== 'duo', name, begin, setMode(m) { mode = m; reset(); }, sound: Hub.sound };
  // [w25] chơi online mỗi người một máy (duelnet.js)
  NET.bind({ api, P, ctl, reset, begin, setMode(m) { mode = m; reset(); }, get mode() { return mode; }, get g() { return g; }, set g(v) { g = v; }, get state() { return state; }, set state(v) { state = v; }, get wins() { return wins; }, set wins(v) { wins = v; }, get cd() { return cd; }, set cd(v) { cd = v; }, get banner() { return banner; }, set banner(v) { banner = v; }, get msg() { return msg; }, set msg(v) { msg = v; }, get W() { return W; }, get H() { return H; }, get GW() { return W; }, get GH() { return H; }, set(k, v) { /* */ }, size(w, h) { if (!FL || !w || !h) return; FL.lock = true; FL.W = w; FL.H = h; W = w; H = h; if (cfg.layout) cfg.layout(w, h); FL.fit(); } });
  seg(MODES, mode, (m) => { if (NET.pick(m)) return; mode = m; Hub.set('mode', m); reset(); });
  Hub.on('restart', () => { if (!NET.again()) reset(); });
  reset(); Hub.loop(update, (a) => { render(a); sticks(C.ctx); NET.hud(C.ctx); }, 120).start();
  window.__t = api; return api;
}
