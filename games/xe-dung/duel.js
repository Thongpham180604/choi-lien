// Khung game đối kháng thời gian thực 2 người cho GameGame: 2 người cùng máy (bàn phím chia đôi hoặc mỗi người nửa màn hình cảm ứng) hoặc đấu máy.
// Điều khiển trả về { x, y } trong khoảng -1..1 và a (nút hành động). P1: W A S D + Space/F · P2: mũi tên + Enter/L (đấu máy: P1 dùng được cả hai).
import { Hub, T, $, canvas, keys, particles, text, panel, seg, FONT, icon, icons, iconText, ease, accent } from './kit.js';
import { netDuel } from './duelnet.js';
export { Hub, T, $, text, panel, particles, icon, icons, iconText, ease };
const RANKS = [['Tập sự', 'Rookie'], ['Đồng', 'Bronze'], ['Bạc', 'Silver'], ['Vàng', 'Gold'], ['Bạch kim', 'Platinum'], ['Ngọc bích', 'Jade'], ['Kim cương', 'Diamond'], ['Cao thủ', 'Master'], ['Đại cao thủ', 'Grandmaster'], ['Huyền thoại', 'Legend']];
const hasAch = (id) => ((Hub.meta && Hub.meta.achievements) || []).some((a) => a.id === id);
export function duel(cfg) {
  // cfg: { W, H, split: 'lr' | 'tb', modes?, rounds (thắng mấy hiệp), init(mode), round(g), update(dt, g, ctl), draw(ctx, g, t), ai(g, dt) -> ctl P2, names?, onEnd? }
  const C = cfg.wide ? wideCanvas(cfg.W, cfg.H, cfg.wide, (w) => { pendW = w; if (g && state === 'ready') reset(); }) : canvas(cfg.W, cfg.H), P = particles(), H = cfg.H;
  let W = cfg.W, pendW = W; // [w20] sân co giãn: W là chiều rộng sân hiện tại (thẻ/bảng điểm tự canh giữa theo W)
  function setFW() { if (!cfg.wide || pendW === W || NET.guest) return; W = pendW; C.setW(W); if (cfg.resize) cfg.resize(W, api); }
  // [w19] game khung dọc trên điện thoại xoay ngang: nhắc xoay dọc để khung chơi to gấp đôi
  { let told = false; const tip = () => { if (told || cfg.wide || !Hub.isTouch || H <= W || innerWidth <= innerHeight || innerHeight > 520) return; told = true; Hub.toast(T('Xoay dọc điện thoại để khung chơi to hơn', 'Turn your phone upright for a bigger view')); };
    setTimeout(tip, 900); addEventListener('orientationchange', () => setTimeout(tip, 600)); addEventListener('resize', () => setTimeout(tip, 600)); }
  const NET = netDuel(cfg);
  const MODES = cfg.modes || [['cpu', 'Đấu máy', 'vs CPU'], ['tour', 'Giải đấu', 'Tournament'], ['duo', '2 người', '2 players']];
  NET.modes(MODES);
  let mode = Hub.get('mode', MODES[0][0]); if (!MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let g, state = 'ready', wins, cd = 0, tg = 0, msg = '', banner = 0, startedOnce = false;
  // [w21] Giải đấu: 5 trận liên tiếp với máy mạnh dần (bậc 3 → 5 → 7 → 9 → 10, trận chung kết máy phản xạ nhanh hơn nữa); thua một trận là bị loại
  const TOUR = [3, 5, 7, 9, 10]; let tour = Math.min(4, Hub.get('tourSt', 0) | 0); const lvNow = () => (mode === 'tour' ? TOUR[tour] : lv);
  let lv = Hub.get('lv', 1), aiLast = null, aiQ = []; // bậc thang đấu máy 1..10: máy phản xạ nhanh dần (độ trễ phản xạ 0,2 s → 0,02 s)
  let stop = 0, flash = 0, shake = 0, bannerT = 0, goT = 0, lastPt = -1; // cảm giác: khựng hình khi ghi điểm, chớp sáng, rung màn, chữ BẮT ĐẦU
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
  function reset() { setFW(); aiQ = []; aiLast = null; stop = flash = shake = goT = 0; wins = [0, 0]; g = cfg.init(mode); state = 'ready'; P.clear(); msg = ''; tap[0] = tap[1] = false; }
  function begin() { if (state !== 'ready' || NET.hold()) return; if (!startedOnce) { startedOnce = true; Hub.started(); } newRound(); }
  function newRound() { cfg.round(g, mode); state = 'count'; cd = 2.4; aiQ = []; aiLast = null; Hub.sound.tone(440, 0.08, 'sine', 0.1); }
  function point(i, why) {
    if (state !== 'play') return; if (NET.on) NET.pt(i, why); wins[i]++; state = 'point'; banner = 1.6; bannerT = 0; lastPt = i; stop = 0.16; flash = 1; if (!Hub.reducedMotion) shake = 7; msg = (why ? why + ' · ' : '') + name(i) + T(' ghi điểm!', ' scores!');
    NET.snd(cpu() && i === 1 ? 'lose' : 'bonus', i); Hub.vibrate && Hub.vibrate(40);
    if (wins[i] >= (cfg.rounds || 3)) { state = 'over'; setTimeout(() => finish(i), 900); }
  }
  function tie(why) { if (state !== 'play') return; if (NET.on) NET.pt(-1, why); state = 'point'; banner = 1.4; bannerT = 0; lastPt = -1; msg = why || T('Hòa hiệp này!', 'Round drawn!'); NET.snd('click', -1); }
  function name(i) { if (NET.on) return NET.name(i); return cfg.names ? cfg.names(i, mode) : cpu() ? (i ? T('Máy', 'CPU') : T('Bạn', 'You')) : T('Người ', 'Player ') + (i + 1); }
  function finish(i) { if (NET.on) return NET.finish(i);
    let promoted = false; // [w19] thắng máy & lên bậc → nút "Bậc tiếp" trên thẻ kết thúc
    const won = !cpu() || i === 0; if (cfg.onEnd) cfg.onEnd(i, mode, wins, g);
    if (mode === 'tour') { const st = tour, champ = won && st >= 4; Hub.sound.play(won ? 'win' : 'lose'); // [w21] giải đấu
      if (won && !champ) { tour = st + 1; Hub.set('tourSt', tour); } else { tour = 0; Hub.set('tourSt', 0); }
      if (champ) { Hub.set('champs', Hub.get('champs', 0) + 1); if (hasAch('champ')) Hub.unlock('champ'); }
      const sc = won ? st + 1 : st, ln = [wins[0] + ' – ' + wins[1], champ ? T('Bạn vô địch giải đấu! 🏆 (lần thứ ', 'Tournament champion! 🏆 (title #') + Hub.get('champs', 1) + ')' : won ? T('Vào trận ', 'Next: match ') + (st + 2) + '/5 · ' + T('đối thủ bậc ', 'opponent tier ') + TOUR[st + 1] + ' · ' + T(...RANKS[TOUR[st + 1] - 1]) : T('Bị loại ở trận ', 'Knocked out in match ') + (st + 1) + '/5 – ' + T('giải mới bắt đầu lại từ trận 1', 'a new tournament starts from match 1')];
      Hub.gameOver({ next: won && !champ ? reset : undefined, nextLabel: T('Trận tiếp', 'Next match'), againLabel: T('Chơi lại', 'Play again'), score: sc, mode, won, title: champ ? T('Vô địch!', 'Champion!') : won ? T('Thắng trận ', 'Won match ') + (st + 1) + '/5' : T('Bị loại!', 'Knocked out!'), lines: ln, delay: 300, format: (v) => v + T('/5 trận', '/5 matches') });
      return; }
    const extra = []; if (cpu() && mode === 'cpu') { if (i === 0) { if (lv < 10) { lv++; promoted = true; Hub.set('lv', lv); extra.push(T('Lên ', 'Promoted: ') + rk() + ' 🎉'); } else extra.push(T('Bạn đã hạ Huyền thoại! 👑', 'You beat the Legend! 👑')); if (lv >= 5 && hasAch('lv5')) Hub.unlock('lv5'); if (lv >= 10 && hasAch('lv10')) Hub.unlock('lv10'); } else extra.push(rk() + T(' – thử lại nhé!', ' – try again!')); }
    if (mode === 'duo') { const t = Hub.get('tally', [0, 0]); t[i]++; Hub.set('tally', t); extra.push(T('Tổng tỉ số: ', 'Overall: ') + t[0] + ' – ' + t[1]); }
    Hub.sound.play(won ? 'win' : 'lose');
    const n = cpu() && i === 0 ? Hub.get('wins', 0) + 1 : Hub.get('wins', 0); if (cpu() && i === 0) Hub.set('wins', n);
    if (cpu()) { const sk = i === 0 ? Hub.get('streak', 0) + 1 : 0, bs = Math.max(sk, Hub.get('bestStreak', 0)); Hub.set('streak', sk); Hub.set('bestStreak', bs); if (sk >= 2) extra.push(T('Chuỗi thắng: ', 'Win streak: ') + sk + T(' (kỷ lục ', ' (best ') + bs + ')'); }
    Hub.gameOver({ next: promoted ? reset : undefined, nextLabel: T('Đấu bậc tiếp', 'Next tier'), againLabel: T('Chơi lại', 'Play again'), score: cpu() && i === 0 ? n : 0, mode, won, title: cpu() ? (i === 0 ? T('Bạn thắng!', 'You win!') : T('Máy thắng rồi', 'The CPU wins')) : name(i) + T(' thắng!', ' wins!'), lines: (cpu() && i === 0 ? [wins[0] + ' – ' + wins[1]] : []).concat(extra), delay: 300, format: cpu() && i === 0 ? (v) => v + T(' trận thắng', ' wins') : () => wins[0] + ' – ' + wins[1] });
  }
  function update(dt) {
    tg += dt; P.update(dt); flash = Math.max(0, flash - dt * 4); shake = Math.max(0, shake - dt * 30); bannerT += dt; goT = Math.max(0, goT - dt);
    if (NET.on && NET.tick(dt)) return; if (stop > 0) { stop -= dt; return; } // khựng hình ngắn khi có điểm – cú đánh "có lực" hơn
    if (state === 'count') { const n0 = Math.ceil(cd / 0.8); cd -= dt; if (cd > 0 && Math.ceil(cd / 0.8) < n0) Hub.sound.tone(520, 0.06, 'sine', 0.08); /* tiếng tích mỗi nhịp đếm ngược */ if (cd <= 0) { state = 'play'; goT = 0.6; Hub.sound.tone(880, 0.12, 'sine', 0.12); } }
    if (state === 'point') { banner -= dt; if (banner <= 0) newRound(); }
    if (state === 'play') { const a = ctl(0); let b;
      if (NET.on) b = NET.rctl(); else if (cpu()) { // máy "nhìn" thế trận với độ trễ phản xạ theo bậc: bậc thấp chậm như người mới, bậc cao gần như tức thì
        const delay = window.__aiDelay ?? (mode !== 'duo' ? Math.max(0.02, 0.2 - 0.02 * (lvNow() - 1)) * (mode === 'tour' && tour >= 4 ? 0.6 : 1) : 0.02) * (cfg.aiDelay ?? 1), out = cfg.ai(g, dt) || { x: 0, y: 0, a: false };
        aiQ.push({ t: tg, c: out }); let fire = null; while (aiQ.length && aiQ[0].t <= tg - delay) { const q = aiQ.shift(); aiLast = q.c; if (q.c.a) fire = q.c; }
        if (aiQ.length > 240) aiQ.splice(0, aiQ.length - 240);
        b = aiLast ? { ...aiLast, a: !!fire, tap: fire ? fire.tap : null } : { x: 0, y: 0, a: false }; }
      else b = ctl(1); cfg.update(dt, g, [a, b], api); }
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
  const R = () => cfg.rounds || 3;
  function pips(ctx, x, y, n, col, dir) { const N = R(); if (N > 7) return text(ctx, String(n), x, y + 5, 15, col, dir > 0 ? 'left' : 'right', 900); for (let k = 0; k < N; k++) { const px = x + dir * (k * 13 + 5); ctx.beginPath(); ctx.arc(px, y, 4.6, 0, 7); if (k < n) { ctx.fillStyle = col; ctx.fill(); } else { ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalAlpha = 1; } } }
  function card(ctx, h, col) { const pw = Math.min(W - 24, 320), x = W / 2 - pw / 2, y = H / 2 - h / 2; ctx.save(); ctx.shadowColor = 'rgba(30,20,70,.35)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 6; panel(ctx, x, y, pw, h, 20, 'rgba(255,255,255,.97)'); ctx.restore(); accent(ctx, x, y, pw, h, 20, col); return { x, y, w: pw }; }
  function wrap(ctx, sub, size) { ctx.font = '700 ' + size + 'px ' + FONT; if (ctx.measureText(sub).width <= Math.min(W - 24, 320) - 28) return [sub]; const w = sub.split(' '); let best = 1, bd = 1e9; for (let k = 1; k < w.length; k++) { const d = Math.abs(ctx.measureText(w.slice(0, k).join(' ')).width - ctx.measureText(w.slice(k).join(' ')).width); if (d < bd) { bd = d; best = k; } } return [w.slice(0, best).join(' '), w.slice(best).join(' ')]; }
  function render() {
    const ctx = C.ctx; ctx.save(); if (shake) ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
    cfg.draw(ctx, g, tg, api); P.draw(ctx); ctx.restore();
    if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (flash * 0.35).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    // bảng điểm: chấm tròn số hiệp đã thắng (đọc nhanh hơn số)
    const top = cfg.scoreY ?? 26;
    if (cfg.split === 'tb') { ctx.save(); ctx.translate(W - 14, H / 2); ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.beginPath(); ctx.roundRect(-11, -16 - R() * 13, 22, 32 + R() * 26, 11); ctx.fill(); ctx.rotate((NET.flip ? 1 : -1) * Math.PI / 2); pips(ctx, -12, 0, wins[0], '#6c58bf', -1); pips(ctx, 12, 0, wins[1], '#e8536f', 1); ctx.restore(); }
    else { ctx.font = '900 15px ' + FONT; const n0 = name(0), n1 = name(1); text(ctx, n0, 12, top, 15, '#6c58bf', 'left', 900); pips(ctx, 18 + ctx.measureText(n0).width, top - 5, wins[0], '#6c58bf', 1); ctx.font = '900 15px ' + FONT; text(ctx, n1, W - 12, top, 15, '#e8536f', 'right', 900); ctx.font = '900 15px ' + FONT; pips(ctx, W - 18 - ctx.measureText(n1).width, top - 5, wins[1], '#e8536f', -1); }
    const pop = (t) => (Hub.reducedMotion ? 1 : ease.back(Math.min(1, t * 4)));
    if (state === 'ready' && !NET.on) {
      const tally = Hub.get('tally', [0, 0]), hint = W > H && Hub.isTouch && innerHeight > innerWidth ? T('Xoay ngang điện thoại để chơi thoải mái hơn', 'Turn your phone sideways for a better view') : cfg.hint ? cfg.hint(mode) : (cpu() ? T('Thắng ', 'First to ') + R() + T(' hiệp', ' points') : cfg.split === 'tb' ? T('Mỗi người một nửa màn hình (trên/dưới)', 'Each player takes a half (top/bottom)') : T('P1: W A S D + Space · P2: mũi tên + Enter', 'P1: W A S D + Space · P2: arrows + Enter'));
      const L = wrap(ctx, hint, 12.5), extraH = mode === 'cpu' || mode === 'tour' ? 50 : mode === 'duo' && tally[0] + tally[1] ? 26 : 0, h = 74 + L.length * 16 + extraH, c = card(ctx, h, '#7b68c8');
      let y = c.y + 38; text(ctx, T('Chạm để bắt đầu', 'Tap to start'), W / 2, y, 22, '#352d5c', 'center', 900); y += 24;
      L.forEach((l) => { text(ctx, l, W / 2, y, 12.5, '#655e85', 'center', 700); y += 16; });
      if (mode === 'cpu') { y += 8; icon(ctx, lv >= 10 ? 'crown' : 'medal', c.x + 30, y + 8, 13); text(ctx, T('Bậc ', 'Tier ') + lv + '/10 · ' + T(...RANKS[lv - 1]), c.x + 50, y + 6, 14, '#352d5c', 'left', 900);
        for (let k = 0; k < 10; k++) { ctx.fillStyle = k < lv ? (k >= 9 ? '#f2c14e' : '#7b68c8') : '#e3dcef'; ctx.beginPath(); ctx.roundRect(c.x + 50 + k * ((c.w - 70) / 10), y + 16, (c.w - 70) / 10 - 3, 6, 3); ctx.fill(); }
        const sk = Hub.get('streak', 0); text(ctx, sk >= 2 ? T('Chuỗi thắng ', 'Win streak ') + sk : T('Thắng để lên bậc – máy mạnh dần', 'Win to climb – the CPU gets tougher'), c.x + 50, y + 38, 11.5, sk >= 2 ? '#e8536f' : '#8a83a8', 'left', 800); }
      else if (mode === 'tour') { y += 8; const tl = TOUR[tour]; icon(ctx, tour >= 4 ? 'crown' : 'medal', c.x + 30, y + 8, 13); text(ctx, (tour >= 4 ? T('Chung kết', 'Final') : T('Trận ', 'Match ') + (tour + 1) + '/5') + ' · ' + T('bậc ', 'tier ') + tl + ' ' + T(...RANKS[tl - 1]), c.x + 50, y + 6, 14, '#352d5c', 'left', 900);
        for (let k = 0; k < 5; k++) { ctx.fillStyle = k < tour ? '#3fb47a' : k === tour ? '#e8536f' : '#e3dcef'; ctx.beginPath(); ctx.roundRect(c.x + 50 + k * ((c.w - 70) / 5), y + 16, (c.w - 70) / 5 - 4, 7, 3.5); ctx.fill(); }
        text(ctx, T('Thua một trận là bị loại · vô địch: ', 'Lose once and you are out · titles: ') + Hub.get('champs', 0), c.x + 50, y + 38, 11.5, '#8a83a8', 'left', 800); }
      else if (extraH) { y += 6; text(ctx, T('Tổng tỉ số: ', 'Overall: ') + tally.join(' – '), W / 2, y + 6, 13.5, '#6c58bf', 'center', 900); }
    } else if (state === 'count') {
      const n = Math.ceil(cd / 0.8), k = pop(0.8 - (cd - (n - 1) * 0.8)), mp = wins[0] === R() - 1 || wins[1] === R() - 1;
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.fillStyle = 'rgba(40,32,78,.55)'; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill(); text(ctx, String(n), 0, 14, 40, '#fff', 'center', 900); ctx.restore();
      const sub = mp ? T('Điểm quyết định!', 'Match point!') : T('Hiệp ', 'Round ') + (wins[0] + wins[1] + 1) + ' · ' + T('thắng ', 'first to ') + R();
      ctx.font = '800 13px ' + FONT; const sw = ctx.measureText(sub).width + 24; panel(ctx, W / 2 - sw / 2, H / 2 + 50, sw, 26, 13, mp ? '#e8536f' : 'rgba(40,32,78,.55)'); text(ctx, sub, W / 2, H / 2 + 68, 13, '#fff', 'center', 800);
    } else if (state === 'play' && goT > 0) { const a = Math.min(1, goT * 3), k = 1 + (0.6 - goT) * 0.6; ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.font = '900 34px ' + FONT; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(40,32,78,.75)'; ctx.strokeText(T('BẮT ĐẦU!', 'GO!'), 0, 12); ctx.fillStyle = '#fff'; ctx.fillText(T('BẮT ĐẦU!', 'GO!'), 0, 12); ctx.restore(); }
    else if (state === 'point' || state === 'over') {
      const col = lastPt === 0 ? '#7b68c8' : lastPt === 1 ? '#e8536f' : '#9aa0b5', L = wrap(ctx, msg, 15), k = pop(bannerT);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2); const c = card(ctx, 52 + L.length * 20, col);
      L.forEach((l, j) => text(ctx, l, W / 2, c.y + 36 + j * 20, 16, '#352d5c', 'center', 900)); pips(ctx, W / 2 - 8, c.y + 44 + L.length * 20 - 6, wins[0], '#6c58bf', -1); pips(ctx, W / 2 + 8, c.y + 44 + L.length * 20 - 6, wins[1], '#e8536f', 1); ctx.restore(); }
  }
  const api = { get lv() { return lvNow(); }, get tour() { return tour; }, setTour(v) { tour = v; Hub.set('tourSt', v); }, setLv(v) { lv = v; Hub.set('lv', v); }, held, get g() { return g; }, get state() { return state; }, get mode() { return mode; }, get wins() { return wins; }, point, tie, P, get W() { return W; }, H, cpu: () => mode !== 'duo', name, begin, setMode(m) { mode = m; reset(); }, sound: Hub.sound };
  // [w25] chơi online mỗi người một máy (duelnet.js)
  NET.bind({ api, P, ctl, reset, begin, setMode(m) { mode = m; reset(); }, get mode() { return mode; }, get g() { return g; }, set g(v) { g = v; }, get state() { return state; }, set state(v) { state = v; }, get wins() { return wins; }, set wins(v) { wins = v; }, get cd() { return cd; }, set cd(v) { cd = v; }, get banner() { return banner; }, set banner(v) { banner = v; }, get msg() { return msg; }, set msg(v) { msg = v; }, get W() { return W; }, get H() { return H; }, get GW() { return W; }, get GH() { return H; }, set(k, v) { if (k === 'goT') goT = v; if (k === 'bannerT') bannerT = v; if (k === 'lastPt') lastPt = v; if (k === 'flash') flash = v; if (k === 'shake') shake = v; if (k === 'stop') stop = v; }, size(w) { if (!cfg.wide || !w || w === W) return; W = w; C.setW(w); if (cfg.resize) cfg.resize(w, api); } });
  seg(MODES, mode, (m) => { if (NET.pick(m)) return; mode = m; Hub.set('mode', m); reset(); });
  Hub.on('restart', () => { if (!NET.again()) reset(); });
  if (cfg.wide) C.fit(true);
  reset(); Hub.loop(update, (a) => { render(a); sticks(C.ctx); NET.hud(C.ctx); }, 120).start();
  window.__t = api; return api;
}
// [w20] Sân chơi co giãn theo màn hình (cfg.wide = chiều rộng logic tối đa): chiều cao logic giữ H, chiều rộng FW ∈ [W, cfg.wide] theo tỉ lệ vùng chơi –
// iPad, máy tính, điện thoại xoay ngang có sân rộng thật sự thay vì một dải dọc nhỏ. onW(w) báo chiều rộng mong muốn; đổi thật khi game sẵn sàng (không đổi giữa ván).
function wideCanvas(W0, H, max, onW) {
  const cv = $('cv'), ctx = cv.getContext('2d'), box = cv.parentElement, C = { cv, ctx, W: W0, want: W0, scale: 1 }; let last = '';
  function fit(force) { const bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
    const want = Math.max(W0, Math.min(max, Math.round(H * bw / bh / 2) * 2)); if (want !== C.want) { C.want = want; onW(want); }
    const s = Math.min(bw / C.W, bh / H), cw = Math.floor(C.W * s), ch = Math.floor(H * s); let dpr = Math.min(devicePixelRatio || 1, 2); if (cw * ch * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / (cw * ch)));
    const key = cw + 'x' + ch + '@' + dpr; if (force !== true && key === last) return; last = key;
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); C.scale = s * dpr; ctx.setTransform(C.scale, 0, 0, C.scale, 0, 0); ctx.imageSmoothingQuality = 'high'; }
  C.fit = fit; C.setW = (w) => { if (w !== C.W) { C.W = w; fit(true); } };
  if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(() => fit())).observe(box); addEventListener('resize', () => fit()); addEventListener('orientationchange', () => setTimeout(fit, 200));
  return C;
}
// Chuột/chạm → toạ độ sân (chiều rộng sân đọc trực tiếp mỗi lần, vì sân có thể đổi rộng)
function widePointer(cv, fw, H, h) {
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * fw(), (e.clientY - r.top) / r.height * H]; };
  let down = false;
  cv.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } const [x, y] = at(e); h.down && h.down(x, y, e); });
  cv.addEventListener('pointermove', (e) => { const [x, y] = at(e); h.move && h.move(x, y, down, e); });
  const up = (e) => { if (!down) return; down = false; const [x, y] = at(e); h.up && h.up(x, y, e); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
