// Khung game thể thao/tiệc theo lượt cho GameGame: 2 người thay phiên trên cùng một máy hoặc đấu máy (thang 10 bậc).
// Ngắm: 'pull' = kéo lùi rồi thả (góc + lực) · 'point' = rê/chạm điểm ngắm rồi thả. Bàn phím: ←→ ↑↓ (hoặc A D W S) chỉnh, Space/Enter thả.
import { Hub, T, $, canvas, keys, particles, text, panel, seg, FONT } from './kit.js';
export { Hub, T, $, text, panel, particles };
const RANKS = [['Tập sự', 'Rookie'], ['Đồng', 'Bronze'], ['Bạc', 'Silver'], ['Vàng', 'Gold'], ['Bạch kim', 'Platinum'], ['Ngọc bích', 'Jade'], ['Kim cương', 'Diamond'], ['Cao thủ', 'Master'], ['Đại cao thủ', 'Grandmaster'], ['Huyền thoại', 'Legend']];
const hasAch = (id) => ((Hub.meta && Hub.meta.achievements) || []).some((a) => a.id === id);
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
export const COLS = ['#7b68c8', '#e8536f'];
export function turns(cfg) {
  const C = cfg.wide ? wideCanvas(cfg.W, cfg.H, cfg.wide, (w) => { devW = w; if (net()) return; pendW = w; if (g && state === 'ready') reset(); }) : canvas(cfg.W, cfg.H), P = particles(), H = cfg.H, mode0 = cfg.aimMode || 'pull';
  let devW = cfg.W; // [w22] chiều rộng sân mà màn hình máy này muốn (chế độ Online dùng chiều rộng chung do chủ phòng chốt)
  let W = cfg.W, pendW = W, OX = 0, SIDE = null; // [w20] sân co giãn: W là chiều rộng sân hiện tại (thẻ/bảng điểm tự canh giữa theo W)
  // cfg.center: bàn/sân cố định giữ nguyên ở giữa, hai bên màn hình rộng được nối dài bằng nền của chính sân (kéo giãn mép + tối dần) hoặc cfg.side(ctx, x0, w, H, g, t)
  function setFW() { if (!cfg.wide || pendW === W + 2 * OX) return; if (cfg.center) { OX = (pendW - W) / 2; SIDE = null; C.setW(pendW); return; } W = pendW; C.setW(W); if (cfg.resize) cfg.resize(W, api); }
  // [w19] game khung dọc trên điện thoại xoay ngang: nhắc xoay dọc để khung chơi to gấp đôi
  { let told = false; const tip = () => { if (told || cfg.wide || !Hub.isTouch || H <= W || innerWidth <= innerHeight || innerHeight > 520) return; told = true; Hub.toast(T('Xoay dọc điện thoại để khung chơi to hơn', 'Turn your phone upright for a bigger view')); };
    setTimeout(tip, 900); addEventListener('orientationchange', () => setTimeout(tip, 600)); addEventListener('resize', () => setTimeout(tip, 600)); }
  const MODES = (cfg.modes || [['cpu', 'Đấu máy', 'vs CPU'], ['tour', 'Giải đấu', 'Tournament'], ['duo', '2 người', '2 players']]).slice();
  // [w22] Online – mỗi người một máy (Hub.net: mã phòng / link mời). Người ngắm gửi cú đánh; máy người đánh tự mô phỏng rồi gửi ảnh chụp trạng thái → hai bên không bao giờ lệch vật lý.
  const NETOK = !!(Hub.net && Hub.net.supported); if (NETOK) MODES.push(['net', '🌐 Online', '🌐 Online']);
  let NET = null, netK = 0, rdy = [0, 0], wantW = [0, 0], netSc = [0, 0], netAim = null, netHold = false, pendRes = null, pendT = 0, applying = false, oppGone = false, aimSentT = 0, aimSent = '', dirty = false, holdSent = false;
  const net = () => mode === 'net' && !!NET, me = () => (NET ? NET.me : 0);
  let mode = Hub.get('mode', MODES[0][0]); if (mode === 'net' || !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let g, state = 'ready', cur = 0, tg = 0, bannerT = 0, msg = '', sub = '', banner = 0, startedOnce = false, aiT = 0, aiFrom = null, aiTo = null, nextP = 0, holding = false, ptrHeld = false, drag = null, aim = {};
  let lv = Hub.get('lv', 1);
  // [w21] Giải đấu 5 trận (máy bậc 3 → 5 → 7 → 9 → chung kết 10 chính xác hơn nữa, thua là bị loại) + đồng hồ ngắm khi đấu máy bậc cao (hết giờ tự ném/đánh)
  const TOUR = [3, 5, 7, 9, 10]; let tour = Math.min(4, Hub.get('tourSt', 0) | 0), clk = 0, clk0 = 0, clkS = 0; const lvNow = () => (mode === 'tour' ? TOUR[tour] : lv);
  const shotLimit = () => (net() ? (cfg.noClock ? 0 : 30) : !cpu() || cfg.noClock ? 0 : mode === 'tour' && tour >= 4 ? 10 : lvNow() >= 9 ? 12 : lvNow() >= 6 ? 16 : lvNow() >= 3 ? 25 : 0);
  const rk = () => T('Bậc ', 'Tier ') + lv + '/10 · ' + T(...RANKS[lv - 1]);
  const cpu = () => mode !== 'duo' && mode !== 'net', human = () => (net() ? state === 'fly' || state === 'settle' || state === 'wait' || cur === NET.me : !cpu() || cur === 0);
  const name = (i) => (net() ? (i === NET.me ? T('Bạn', 'You') : String(NET.names[i] || T('Đối thủ', 'Opponent')).slice(0, 14)) : cfg.names ? cfg.names(i, mode) : cpu() ? (i ? T('Máy', 'CPU') : T('Bạn', 'You')) : T('Người ', 'Player ') + (i + 1));
  const held = keys((c) => { if (state === 'ready' && ['Space', 'Enter'].includes(c)) return begin(); if (state === 'aim' && human() && ['Space', 'Enter'].includes(c)) fire(); if (cfg.key) { cfg.key(c, g, api); if (state === 'aim' && human()) dirty = true; } });
  const at = (e) => { const r = C.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * (W + 2 * OX) - OX, y: (e.clientY - r.top) / r.height * H }; };
  // [w27] độ dài kéo tối đa tính theo px màn hình (= cfg.pull px × --ctl-k) → điện thoại nhỏ không phải kéo quá xa, iPad không quá nhạy; api.pxs = số px màn hình cho 1 đơn vị sân (để game phóng to nút vẽ trên sân)
  const pxs = () => { const r = C.cv.getBoundingClientRect(); return r.width / (W + 2 * OX) || 1; };
  let ctlK = 1, ctlKT = -9; const pullU = () => { const now = performance.now(); if (now - ctlKT > 1000) { ctlKT = now; ctlK = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')) || 1; } return Math.max(40, (cfg.pull || 130) * ctlK / pxs()); };
  const lift = (e) => (e.pointerType === 'touch' ? (cfg.touchLift ?? 46) : 0);
  C.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (Hub.paused) return; if (state === 'ready') return begin(); ptrHeld = true; try { C.cv.setPointerCapture(e.pointerId); } catch (x) { /* */ }
    if (state !== 'aim' || !human()) return; const p = at(e);
    if (cfg.tapAt && cfg.tapAt(p.x, p.y, g, api)) { dirty = true; return; }
    if (mode0 === 'point') { drag = { pt: true }; aim.x = p.x; aim.y = p.y - lift(e); clampAim(); } else drag = { x0: p.x, y0: p.y, on: false }; });
  C.cv.addEventListener('pointermove', (e) => { if (!drag || state !== 'aim') return; const p = at(e);
    if (mode0 === 'point') { aim.x = p.x; aim.y = p.y - lift(e); clampAim(); return; }
    const vx = drag.x0 - p.x, vy = drag.y0 - p.y, m = Math.hypot(vx, vy); if (m > 9) { drag.on = true; aim.ang = Math.atan2(vy, vx); aim.pow = Math.min(1, m / pullU()); clampAim(); } });
  const up = () => { ptrHeld = false; if (!drag) return; const d = drag; drag = null; if (state !== 'aim' || !human()) return; if (mode0 === 'point' || (d.on && aim.pow > 0.06)) fire(); };
  C.cv.addEventListener('pointerup', up); C.cv.addEventListener('pointercancel', () => { ptrHeld = false; drag = null; });
  function clampAim() { if (cfg.clamp) cfg.clamp(aim, g, cur, api); }
  function reset() { if (net()) { if (oppGone) { leaveNet(); mode = MODES[0][0]; drawSeg(mode); } else { if (state !== 'ready' && state !== 'over') { NET.send({ t: 'quit' }); netSc[1 - NET.me]++; Hub.toast(T('Bạn đã bỏ cuộc trận này', 'You resigned this match')); } pendRes = null; } }
    setFW(); g = cfg.init(mode, api); state = 'ready'; tg = 0; cur = 0; P.clear(); msg = ''; drag = null; }
  function begin() { if (state !== 'ready') return; if (net()) return oppGone ? reset() : netReady(); if (!startedOnce) { startedOnce = true; Hub.started(); } startTurn(cfg.first ? cfg.first(g) : 0); }
  function startTurn(i) { cur = i; state = 'aim'; netAim = null; pendRes = null; clk = clk0 = human() || net() ? shotLimit() : 0; clkS = Math.ceil(clk); aim = Object.assign({}, cfg.aim0 ? cfg.aim0(g, i, api) : { ang: -Math.PI / 2, pow: 0.5 }); clampAim(); if (cfg.start) cfg.start(g, i, api); aiT = 0; aiTo = null; Hub.sound.tone(i ? 460 : 560, 0.06, 'sine', 0.08);
    if (net() && i === NET.me && !applying) { NET.send({ t: 'ts', i, g: snap(g) }); aimSent = ''; dirty = false; } }
  function fire() { if (state !== 'aim') return; if (net() && cur === NET.me) { NET.send({ t: 'shot', i: cur, a: aim, g: snap(g) }); holdSent = false; } state = 'fly'; drag = null; cfg.fire(g, cur, Object.assign({}, aim), api); }
  function next(i, m, s) { if (state === 'over') return; if (net() && !applying && state === 'settle') NET.send({ t: 'res', r: { k: 'n', i, m, s }, g: snap(g) }); nextP = i; if (m) { state = 'msg'; msg = m; sub = s || ''; banner = cfg.bannerTime || 1.3; bannerT = 0; } else startTurn(i); }
  function end(w, lines) { if (state === 'over') return; if (net() && !applying && state === 'settle') NET.send({ t: 'res', r: { k: 'e', w, l: lines || [] }, g: snap(g) }); state = 'over'; msg = w < 0 ? T('Hòa!', 'Draw!') : name(w) + T(' thắng!', ' wins!'); banner = 99; bannerT = 0; setTimeout(() => finish(w, lines || []), 1100); Hub.sound.play(w < 0 ? 'click' : (cpu() && w === 1) || (net() && w !== NET.me) ? 'lose' : 'bonus'); }
  function finish(w, lines) {
    let promoted = false; // [w19] thắng máy & lên bậc → nút "Bậc tiếp" trên thẻ kết thúc
    if (net() || mode === 'net') return netFinish(w, lines);
    const won = w >= 0 && (!cpu() || w === 0); if (cfg.onEnd) cfg.onEnd(w, mode, g, api);
    if (mode === 'tour') { const st = tour, champ = won && st >= 4; Hub.sound.play(won ? 'win' : 'lose');
      if (won && !champ) { tour = st + 1; Hub.set('tourSt', tour); } else { tour = 0; Hub.set('tourSt', 0); }
      if (champ) { Hub.set('champs', Hub.get('champs', 0) + 1); if (hasAch('champ')) Hub.unlock('champ'); }
      const sc = won ? st + 1 : st, ln = lines.slice().concat([champ ? T('Bạn vô địch giải đấu! 🏆 (lần thứ ', 'Tournament champion! 🏆 (title #') + Hub.get('champs', 1) + ')' : won ? T('Vào trận ', 'Next: match ') + (st + 2) + '/5 · ' + T('đối thủ bậc ', 'opponent tier ') + TOUR[st + 1] + ' · ' + T(...RANKS[TOUR[st + 1] - 1]) : (w < 0 ? T('Hòa cũng bị loại! ', 'A draw knocks you out too! ') : '') + T('Bị loại ở trận ', 'Knocked out in match ') + (st + 1) + '/5 – ' + T('giải mới bắt đầu lại từ trận 1', 'a new tournament starts from match 1')]);
      Hub.gameOver({ next: won && !champ ? reset : undefined, nextLabel: T('Trận tiếp', 'Next match'), againLabel: T('Chơi lại', 'Play again'), score: sc, mode, won, title: champ ? T('Vô địch!', 'Champion!') : won ? T('Thắng trận ', 'Won match ') + (st + 1) + '/5' : T('Bị loại!', 'Knocked out!'), lines: ln, delay: 200, format: (v) => v + T('/5 trận', '/5 matches') });
      return; }
    const extra = lines.slice();
    if (cpu()) { if (w === 0) { if (lv < 10) { lv++; promoted = true; Hub.set('lv', lv); extra.push(T('Lên ', 'Promoted: ') + rk()); } else extra.push(T('Bạn đã hạ Huyền thoại!', 'You beat the Legend!')); if (lv >= 5 && hasAch('lv5')) Hub.unlock('lv5'); if (lv >= 10 && hasAch('lv10')) Hub.unlock('lv10'); } else extra.push(rk() + T(' – thử lại để lên bậc', ' – try again to climb')); }
    else if (w >= 0) { const t = Hub.get('tally', [0, 0]); t[w]++; Hub.set('tally', t); extra.push(T('Tổng tỉ số: ', 'Overall: ') + t[0] + ' – ' + t[1]); }
    Hub.sound.play(won ? 'win' : 'lose');
    const n = cpu() && w === 0 ? Hub.get('wins', 0) + 1 : Hub.get('wins', 0); if (cpu() && w === 0) Hub.set('wins', n);
    Hub.gameOver({ next: promoted ? reset : undefined, nextLabel: T('Đấu bậc tiếp', 'Next tier'), againLabel: T('Chơi lại', 'Play again'), score: cpu() && w === 0 ? n : 0, mode, won, title: cpu() ? (w === 0 ? T('Bạn thắng!', 'You win!') : w < 0 ? T('Hòa!', 'Draw!') : T('Máy thắng rồi', 'The CPU wins')) : w < 0 ? T('Hòa!', 'Draw!') : name(w) + T(' thắng!', ' wins!'), lines: extra, delay: 200, format: cpu() && w === 0 ? (v) => v + T(' trận thắng', ' wins') : () => (cfg.score ? cfg.score(g).join(' – ') : '') });
  }
  function update(dt) {
    tg += dt; bannerT += dt; P.update(dt); holding = ptrHeld || held.has('Space') || held.has('Enter');
    if (net()) { netTick(dt); if (cur !== NET.me) holding = netHold; }
    if (state === 'aim') {
      if (net() && !human() && clk0 > 0) clk = Math.max(0, clk - dt);
      if (human() && clk0 > 0 && !Hub.paused) { clk -= dt; const sN = Math.ceil(clk); if (sN < clkS) { clkS = sN; if (sN <= 4 && sN > 0) Hub.sound.tone(700, 0.05, 'square', 0.06); }
        if (clk <= 0) { clk0 = 0; drag = null; if (mode0 !== 'point' && !(aim.pow > 0.06)) aim.pow = 0.35; Hub.sound.tone(220, 0.12, 'sawtooth', 0.07); P.text(W / 2, H / 2 - 40, T('Hết giờ ngắm!', 'Shot clock!'), '#e8536f'); fire(); return; } }
      if (human()) { const k = (a, b) => (held.has(a) || held.has(b) ? 1 : 0); const ax = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), ay = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW');
        if (ax || ay) { if (mode0 === 'point') { aim.x += ax * dt * (cfg.keySpeed || 160); aim.y += ay * dt * (cfg.keySpeed || 160); } else { aim.ang += ax * dt * (cfg.angSpeed || 1.1); aim.pow = Math.max(0.05, Math.min(1, aim.pow - ay * dt * 0.7)); } clampAim(); } }
      else if (net()) { if (netAim) for (const key of Object.keys(netAim)) if (typeof netAim[key] === 'number') { const a0 = aim[key]; aim[key] = typeof a0 === 'number' ? a0 + (netAim[key] - a0) * Math.min(1, dt * 14) : netAim[key]; } }
      else { aiT += dt; if (!aiTo && aiT > (cfg.aiWait || 0.55)) { const best = cfg.ai(g, cur, api); const e = cfg.aiErr ? cfg.aiErr(g, api) : {}; const k = Math.max(0.12, 1.5 - lvNow() * 0.135) * (mode === 'tour' && tour >= 4 ? 0.7 : 1); aiTo = Object.assign({}, best);
          for (const key of Object.keys(e)) if (typeof aiTo[key] === 'number') aiTo[key] += gauss() * e[key] * k; if (aiTo.pow != null) aiTo.pow = Math.max(0.05, Math.min(1, aiTo.pow)); aiFrom = Object.assign({}, aim); aiT = 0; }
        if (aiTo) { const u = Math.min(1, aiT / 0.7), s = u * u * (3 - 2 * u); for (const key of Object.keys(aiTo)) if (typeof aiTo[key] === 'number' && typeof aiFrom[key] === 'number') aim[key] = aiFrom[key] + (aiTo[key] - aiFrom[key]) * s; if (u >= 1 && aiT > 0.95) { Object.assign(aim, aiTo); fire(); } } }
      if (cfg.aimTick) cfg.aimTick(dt, g, cur, api);
    }
    if (state === 'fly') { if (cfg.update(dt, g, api)) { if (net() && cur !== NET.me) { state = 'wait'; if (pendRes) applyRes(pendRes); } else { state = 'settle'; cfg.settle(g, cur, api); } } }
    else if (cfg.idle) cfg.idle(dt, g, api);
    if (state === 'msg') { banner -= dt; if (banner <= 0) startTurn(nextP); }
  }
  function big(s, s2) { const ctx = C.ctx, k = Math.min(1, bannerT * 5), hh = s2 ? 84 : 62, y0 = H / 2 - hh / 2; ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = 'rgba(30,24,60,.18)'; ctx.fillRect(-OX, 0, W + 2 * OX, H);
    const gr = ctx.createLinearGradient(0, y0, 0, y0 + hh); gr.addColorStop(0, 'rgba(98,78,190,.94)'); gr.addColorStop(1, 'rgba(70,52,150,.94)'); ctx.fillStyle = gr; const sx = (1 - k) * W * 0.3; ctx.beginPath(); ctx.moveTo(sx, y0); ctx.lineTo(W - sx, y0); ctx.lineTo(W - sx - 14, y0 + hh / 2); ctx.lineTo(W - sx, y0 + hh); ctx.lineTo(sx, y0 + hh); ctx.lineTo(sx + 14, y0 + hh / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(sx + 14, y0 + 4, W - 2 * sx - 28, 3); text(ctx, s, W / 2, y0 + (s2 ? 38 : 40), 26, '#fff', 'center', 900); if (s2) text(ctx, s2, W / 2, y0 + 64, 13, 'rgba(255,255,255,.9)', 'center', 800); ctx.restore(); }
  function medal(ctx, x, y, r, n) { const c = n >= 10 ? ['#ffe08a', '#d99c22'] : n >= 7 ? ['#c9f0ff', '#5aa9d6'] : n >= 4 ? ['#ffe7a6', '#d4a334'] : n >= 2 ? ['#eef0f5', '#9aa0b5'] : ['#f3cfae', '#b77a4a'];
    ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(x - r * 0.7, y - r * 1.9); ctx.lineTo(x - r * 0.1, y - r * 0.6); ctx.lineTo(x - r * 0.55, y - r * 0.5); ctx.lineTo(x - r * 1.15, y - r * 1.8); ctx.fill(); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.moveTo(x + r * 0.7, y - r * 1.9); ctx.lineTo(x + r * 0.1, y - r * 0.6); ctx.lineTo(x + r * 0.55, y - r * 0.5); ctx.lineTo(x + r * 1.15, y - r * 1.8); ctx.fill();
    ctx.fillStyle = c[1]; ctx.beginPath(); ctx.arc(x, y + r * 0.08, r, 0, 7); ctx.fill(); ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = c[1]; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.arc(x, y, r * 0.74, 0, 7); ctx.stroke(); text(ctx, String(n), x, y + r * 0.34, r * 0.95, c[1], 'center', 900); }
  function card() { const ctx = C.ctx, a = Math.min(1, tg * 3); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(30,24,60,.42)'; ctx.fillRect(-OX, 0, W + 2 * OX, H);
    const cw = Math.min(300, W - 40), ch = cpu() ? 210 : 196, x = (W - cw) / 2, y = H / 2 - ch / 2; ctx.shadowColor = 'rgba(20,14,48,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6; ctx.fillStyle = '#fffdf9'; ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 22); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    const hd = ctx.createLinearGradient(x, y, x + cw, y); hd.addColorStop(0, '#7f6ad6'); hd.addColorStop(1, '#a66bc9'); ctx.fillStyle = hd; ctx.beginPath(); ctx.roundRect(x, y, cw, 52, [22, 22, 0, 0]); ctx.fill();
    const nm = Hub.meta && Hub.meta.name && Hub.meta.name !== Hub.slug ? T(Hub.meta.name, Hub.meta.name_en || Hub.meta.name) : T('Sẵn sàng?', 'Ready?'); text(ctx, nm, W / 2, y + 33, 21, '#fff', 'center', 900);
    let yy = y + 74; if (cfg.hint) { text(ctx, cfg.hint(mode), W / 2, yy, 11.5, '#655e85', 'center', 700); yy += 6; }
    if (mode === 'tour') { const tl = TOUR[tour]; medal(ctx, x + 44, yy + 40, 17, tl); text(ctx, (tour >= 4 ? T('Chung kết', 'Final') : T('Giải đấu · trận ', 'Tournament · match ') + (tour + 1) + '/5'), x + 72, yy + 34, 15, '#352d5c', 'left', 900); text(ctx, T('Đối thủ bậc ', 'Opponent tier ') + tl + ' · ' + T(...RANKS[tl - 1]) + ' · ⏱ ' + shotLimit() + 's', x + 72, yy + 52, 11, '#8a83a8', 'left', 700);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = k < tour ? '#3fb47a' : k === tour ? '#e8536f' : '#e6e0f3'; ctx.beginPath(); ctx.roundRect(x + 20 + k * (cw - 40) / 5, yy + 70, (cw - 40) / 5 - 4, 6, 3); ctx.fill(); } yy += 86; }
    else if (cpu()) { medal(ctx, x + 44, yy + 40, 17, lv); text(ctx, T(...RANKS[lv - 1]), x + 72, yy + 34, 16, '#352d5c', 'left', 900); text(ctx, T('Bậc ', 'Tier ') + lv + '/10 · ' + T('thắng để lên bậc', 'win to climb'), x + 72, yy + 52, 11, '#8a83a8', 'left', 700);
      for (let k = 0; k < 10; k++) { ctx.fillStyle = k < lv ? '#6c58bf' : '#e6e0f3'; ctx.beginPath(); ctx.roundRect(x + 20 + k * (cw - 40) / 10, yy + 70, (cw - 40) / 10 - 4, 6, 3); ctx.fill(); } yy += 86; }
    else { const t2 = Hub.get('tally', [0, 0]); text(ctx, name(0) + '  ' + t2[0] + ' – ' + t2[1] + '  ' + name(1), W / 2, yy + 30, 16, '#352d5c', 'center', 900); text(ctx, T('Tổng tỉ số hai bạn', 'Overall score between you'), W / 2, yy + 48, 11, '#8a83a8', 'center', 700); yy += 62; }
    const p = 1 + Math.sin(tg * 4) * 0.035; ctx.translate(W / 2, y + ch - 32); ctx.scale(p, p); const bg = ctx.createLinearGradient(0, -20, 0, 20); bg.addColorStop(0, '#ff7a93'); bg.addColorStop(1, '#e8536f'); ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-96, -20, 192, 40, 20); ctx.fill();
    const lb = Hub.isTouch ? T('Chạm để bắt đầu', 'Tap to start') : T('Nhấn để bắt đầu', 'Click to start'); ctx.font = '900 15px ' + FONT; const lw = Math.min(140, ctx.measureText(lb).width), lx = -(lw + 22) / 2; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(lx, -7); ctx.lineTo(lx + 11, 0); ctx.lineTo(lx, 7); ctx.closePath(); ctx.fill(); ctx.textAlign = 'left'; ctx.fillText(lb, lx + 22, 5); ctx.restore(); }
  function render() {
    const ctx = C.ctx; if (OX) { ctx.save(); ctx.translate(OX, 0); } cfg.draw(ctx, g, tg, api); P.draw(ctx); if (OX) sides(ctx);
    if (!cfg.noHud) { const sc = cfg.score ? cfg.score(g) : null, hg = ctx.createLinearGradient(0, 0, 0, 30); hg.addColorStop(0, 'rgba(255,255,255,.95)'); hg.addColorStop(1, 'rgba(248,244,255,.9)'); ctx.fillStyle = hg; ctx.fillRect(-OX, 0, W + 2 * OX, 30); ctx.fillStyle = 'rgba(53,45,92,.08)'; ctx.fillRect(-OX, 30, W + 2 * OX, 2);
      const st = cfg.status && state !== 'ready' ? cfg.status(g, api) : '', lbls = [0, 1].map((i) => name(i) + (sc ? '  ' + sc[i] : '')); ctx.font = '800 11.5px ' + FONT; const sw = st ? ctx.measureText(st).width : 0;
      ctx.font = '900 13px ' + FONT; const nw = lbls.map((l) => ctx.measureText(l).width), room = (W - 12 - (sw ? sw + 16 : 0)) / 2 - 22, fs = Math.max(9, Math.min(13, 13 * room / Math.max(nw[0], nw[1], 1)));
      for (const i of [0, 1]) { const on = cur === i && state !== 'ready' && state !== 'over', tw = nw[i] * fs / 13, x0 = i ? W - 6 - tw - 22 : 6;
        if (on) { ctx.fillStyle = COLS[i]; ctx.globalAlpha = 0.14 + Math.sin(tg * 5) * 0.05; ctx.beginPath(); ctx.roundRect(x0, 4, tw + 22, 22, 11); ctx.fill(); ctx.globalAlpha = 1; }
        ctx.fillStyle = COLS[i]; ctx.beginPath(); ctx.arc(x0 + 10, 15, on ? 4.5 : 3.5, 0, 7); ctx.fill(); ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT; ctx.textAlign = 'left'; ctx.fillText(lbls[i], x0 + 18, 20); }
      if (st) { const mw = W - 12 - 2 * (Math.max(nw[0], nw[1]) * fs / 13 + 28); ctx.font = '800 ' + Math.max(8, Math.min(11.5, 11.5 * mw / Math.max(sw, 1))).toFixed(1) + 'px ' + FONT; ctx.fillStyle = '#655e85'; ctx.textAlign = 'center'; ctx.fillText(st, W / 2, 19.5); } }
    if (state === 'aim' && (human() || net()) && clk0 > 0) { const fr = Math.max(0, clk / clk0), warn = clk < 4.5, sx = W / 2 - 46, sy = cfg.noHud ? 8 : 38; ctx.fillStyle = 'rgba(30,24,60,.55)'; ctx.beginPath(); ctx.roundRect(sx, sy, 92, 22, 11); ctx.fill(); ctx.fillStyle = warn ? '#ff6b86' : fr > 0.5 ? '#6fd39b' : '#f2c14e'; ctx.beginPath(); ctx.roundRect(sx + 3, sy + 16, 86 * fr, 3, 1.5); ctx.fill();
      ctx.save(); ctx.translate(W / 2, sy + 13); if (warn) { const k = 1 + Math.sin(tg * 12) * 0.08; ctx.scale(k, k); } text(ctx, '⏱ ' + Math.ceil(clk) + 's', 0, 0, 12.5, '#fff', 'center', 900); ctx.restore(); }
    if (state === 'ready') { if (net()) netCard(); else card(); }
    else if (state === 'msg' || state === 'over') big(msg, sub || (state === 'msg' ? T('Tiếp theo: ', 'Next: ') + name(nextP) : ''));
    else if (net() && (state === 'aim' || state === 'wait') && cur !== NET.me) { const ctx2 = C.ctx, s2 = state === 'wait' ? T('Đang nhận kết quả…', 'Syncing result…') : T('Lượt của ', 'Turn: ') + name(cur) + T(' – đang ngắm…', ' – aiming…'); ctx2.font = '800 12px ' + FONT; const tw = ctx2.measureText(s2).width + 26; ctx2.fillStyle = 'rgba(30,24,60,.62)'; ctx2.beginPath(); ctx2.roundRect(W / 2 - tw / 2, H - 30, tw, 22, 11); ctx2.fill(); text(ctx2, s2, W / 2, H - 15, 12, '#fff', 'center', 800); }
    else if (state === 'aim' && human() && cfg.aimHint !== false && !drag && tg % 6 < 3 && g.shots0 !== false) text(ctx, mode0 === 'point' ? T('Rê/chạm để ngắm · thả tay (hoặc Space) để ném', 'Drag to aim · release (or Space) to throw') : T('Kéo lùi để ngắm & lấy lực · thả tay (hoặc Space)', 'Pull back to aim & power · release (or Space)'), W / 2, H - 10, 11, '#655e85', 'center', 700);
    if (OX) ctx.restore();
  }
  function sides(ctx) { // hai dải bên: kéo giãn cột điểm ảnh sát mép sân + chuyển tối dần ra ngoài (chuyển sắc dựng sẵn theo độ rộng)
    if (cfg.side) { cfg.side(ctx, -OX, OX, H, g, tg); cfg.side(ctx, W, OX, H, g, tg); }
    else { const sc = C.scale, cv = C.cv, ch = cv.height; ctx.drawImage(cv, Math.round(OX * sc) + 1, 0, 2, ch, -OX, 0, OX, H); ctx.drawImage(cv, Math.round((OX + W) * sc) - 3, 0, 2, ch, W, 0, OX, H); }
    if (!SIDE) { const a = ctx.createLinearGradient(-OX, 0, 0, 0); a.addColorStop(0, 'rgba(20,14,40,.55)'); a.addColorStop(0.75, 'rgba(20,14,40,.18)'); a.addColorStop(1, 'rgba(20,14,40,0)'); const b = ctx.createLinearGradient(W, 0, W + OX, 0); b.addColorStop(0, 'rgba(20,14,40,0)'); b.addColorStop(0.25, 'rgba(20,14,40,.18)'); b.addColorStop(1, 'rgba(20,14,40,.55)'); SIDE = [a, b]; }
    ctx.fillStyle = SIDE[0]; ctx.fillRect(-OX, 0, OX, H); ctx.fillStyle = SIDE[1]; ctx.fillRect(W, 0, OX, H);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(-2, 0, 2, H); ctx.fillRect(W, 0, 2, H); }
  const api = { get pxs() { return pxs(); }, get lv() { return lvNow(); }, get tour() { return tour; }, get clock() { return clk; }, set clock(v) { clk = v; }, setLv(v) { lv = v; Hub.set('lv', v); }, get g() { return g; }, get state() { return state; }, get cur() { return cur; }, get mode() { return mode; }, get aim() { return aim; }, get holding() { return holding; }, get dragging() { return !!drag; }, human, cpu, name, next, end, P, get W() { return W; }, H, sound: Hub.sound, fire, begin, setMode(m) { mode = m; reset(); }, setAim(a) { Object.assign(aim, a); clampAim(); }, msg(m, s) { msg = m; sub = s || ''; }, get net() { return NET; }, get netSc() { return netSc; }, get rdy() { return rdy; }, enterNet: (r) => enterNet(r), snap: (o) => snap(o), unsnap: (o) => unsnap(o) };
  const drawSeg = seg(MODES, mode, (m) => { if (m === 'net') return goNet(); if (NET) leaveNet(); mode = m; Hub.set('mode', m); reset(); }) || (() => {});
  Hub.on('restart', reset);
  // ———— [w22] Online (Hub.net) ————
  // Ảnh chụp trạng thái g: giữ nguyên tham chiếu dùng chung trong g, mảng có thuộc tính phụ, mảng kiểu (làm tròn 3 số lẻ); bỏ hàm/canvas/ảnh.
  function snap(o) { const cnt = new Map(); (function walk(v) { if (!v || typeof v !== 'object' || ArrayBuffer.isView(v)) return; const c = cnt.get(v) || 0; cnt.set(v, c + 1); if (!c) for (const k of Object.keys(v)) walk(v[k]); })(o);
    const ids = new Map(); let n = 0;
    const E = (v) => { if (typeof v === 'number') return Number.isFinite(v) ? v : { $n: String(v) }; if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
      if (ArrayBuffer.isView(v)) return { $t: v.constructor.name, d: Array.from(v, (x) => Math.round(x * 1000) / 1000) };
      if (!Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null) return undefined;
      if (ids.has(v)) return { $r: ids.get(v) }; let id = null; if (cnt.get(v) > 1) { id = n++; ids.set(v, id); }
      let out; if (Array.isArray(v)) { out = v.map((x) => { const e = E(x); return e === undefined ? null : e; }); const ex = Object.keys(v).filter((k) => !/^\d+$/.test(k)); if (ex.length) { const p = {}; for (const k of ex) { const e = E(v[k]); if (e !== undefined) p[k] = e; } out = { $a: out, p }; } }
      else { out = {}; for (const k of Object.keys(v)) { const e = E(v[k]); if (e !== undefined) out[k] = e; } }
      return id === null ? out : { $i: id, v: out }; };
    return E(o); }
  function unsnap(x) { const refs = []; const D = (v) => { if (v === null || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map(D);
      if ('$r' in v) return refs[v.$r]; if ('$n' in v) return Number(v.$n); if ('$t' in v) { const K = globalThis[v.$t]; return K ? new K(v.d) : v.d; }
      if ('$i' in v) { const inner = v.v, tgt = Array.isArray(inner) || (inner && inner.$a) ? [] : {}; refs[v.$i] = tgt; fill(tgt, inner); return tgt; }
      const t = '$a' in v ? [] : {}; fill(t, v); return t; };
    const fill = (t, v) => { if (Array.isArray(v)) { for (const e of v) t.push(D(e)); return; } if ('$a' in v) { for (const e of v.$a) t.push(D(e)); for (const k of Object.keys(v.p)) t[k] = D(v.p[k]); return; } for (const k of Object.keys(v)) t[k] = D(v[k]); };
    return D(x); }
  function loadG(x) { if (!x || !g) return; const o = unsnap(x); for (const k of Object.keys(g)) delete g[k]; Object.assign(g, o); if (cfg.netLoad) cfg.netLoad(g, api); }
  function applyRes(d) { pendRes = null; if (state === 'over') return; loadG(d.g); applying = true; try { const r = d.r; if (r.k === 'n') { if (state === 'ready') state = 'wait'; next(r.i, r.m, r.s); } else end(r.w, r.l); } finally { applying = false; } }
  function netTick(dt) { if (pendRes && (pendT += dt) > 2.5) applyRes(pendRes);
    if (state === 'aim' && cur === NET.me) { aimSentT += dt; if (aimSentT > 0.1) { aimSentT = 0; const a = JSON.stringify(aim); if (a !== aimSent || dirty) { aimSent = a; NET.send(dirty ? { t: 'aim', a: aim, g: snap(g) } : { t: 'aim', a: aim }); dirty = false; } } }
    if (state === 'fly' && cur === NET.me && holding !== holdSent) { holdSent = holding; NET.send({ t: 'hold', v: holding }); } }
  function netReady() { const i = NET.me; if (rdy[i]) return; rdy[i] = 1; wantW[i] = devW; NET.send({ t: 'again', w: devW }); Hub.sound.play('click'); hostTry(); }
  function hostTry() { if (!NET.isHost || state !== 'ready' || !rdy[0] || !rdy[1]) return; netK++;
    if (cfg.wide && !cfg.center) { pendW = Math.max(cfg.W, Math.min(wantW[0] || devW, wantW[1] || devW)); setFW(); }
    g = cfg.init(mode, api); const first = cfg.first ? cfg.first(g) : (netK - 1) % 2;
    NET.send({ t: 'begin', k: netK, W: W, first, g: snap(g) }); go(first); }
  function go(first) { rdy = [0, 0]; tg = 0; P.clear(); if (!startedOnce) { startedOnce = true; Hub.started(); } startTurn(first); }
  function onMsg(d, from) { if (!d || !net()) return; const t = d.t;
    if (t === 'again') { rdy[from] = 1; wantW[from] = d.w || cfg.W; hostTry(); return; }
    if (t === 'aim') { if (state === 'aim' && cur === from) { netAim = d.a; if (d.g) loadG(d.g); } return; }
    if (t === 'hold') { netHold = !!d.v; return; }
    if (t === 'hi') { if (NET.isHost && state !== 'ready' && state !== 'over') NET.send({ t: 'begin', k: netK, W: W, first: cur, g: snap(g) }); return; }
    if (t === 'res') { if (state === 'fly' && cur === from) { pendRes = d; pendT = 0; } else applyRes(d); return; }
    if (pendRes) applyRes(pendRes);
    if (t === 'begin') { netK = d.k; if (cfg.wide && !cfg.center) { pendW = d.W; setFW(); } g = cfg.init(mode, api); loadG(d.g); state = 'ready'; go(d.first); }
    else if (t === 'ts' || t === 'sync') { if (state === 'over' || state === 'ready') return; if (state !== 'aim' || cur !== d.i) { applying = true; try { startTurn(d.i); } finally { applying = false; } } loadG(d.g); }
    else if (t === 'shot') { if (state === 'over' || state === 'ready') return; if (state !== 'aim' || cur !== d.i) { applying = true; try { startTurn(d.i); } finally { applying = false; } } loadG(d.g); aim = Object.assign({}, d.a); netAim = null; netHold = false; state = 'fly'; drag = null; cfg.fire(g, cur, Object.assign({}, aim), api); }
    else if (t === 'quit') { if (state !== 'over' && state !== 'ready') { applying = true; try { end(NET.me, [T('Đối thủ đã bỏ cuộc', 'Your opponent resigned')]); } finally { applying = false; } } } }
  function onLeave() { if (!NET) return; oppGone = true;
    if (state !== 'over' && state !== 'ready') { applying = true; try { end(NET.me, [T('Đối thủ đã rời phòng – bạn thắng!', 'Your opponent left – you win!')]); } finally { applying = false; } } }
  function onBack() { if (!net()) return; if (state === 'ready' && rdy[NET.me]) NET.send({ t: 'again', w: devW }); else if (state === 'aim' && cur === NET.me) NET.send({ t: 'sync', i: cur, g: snap(g) }); }
  function onClose() { if (NET && !oppGone) { oppGone = true; if (state !== 'over' && state !== 'ready') { applying = true; try { end(-1, [T('Mất kết nối phòng chơi', 'Connection to the room was lost')]); } finally { applying = false; } } } }
  function enterNet(r) { if (!r) return; if (NET && NET !== r) leaveNet(); if (NET === r) return; NET = r; mode = 'net'; drawSeg('net'); netK = 0; rdy = [0, 0]; wantW = [0, 0]; netSc = [0, 0]; oppGone = false; pendRes = null;
    r.on('msg', onMsg); r.on('leave', onLeave); r.on('back', onBack); r.on('close', onClose); state = 'ready'; reset();
    if (!r.isHost) try { r.send({ t: 'hi' }); } catch (e) { /* */ } // [w42] khách chào (cả khi tải lại trang rồi vào lại đúng ghế) → chủ phòng đang đấu thì gửi lại ván
    Hub.toast(T('Đã vào phòng ', 'Joined room ') + r.code + ' · ' + T('chạm để sẵn sàng', 'tap when ready')); }
  function leaveNet() { const r = NET; if (!r) return; NET = null; for (const [k, f] of [['msg', onMsg], ['leave', onLeave], ['back', onBack], ['close', onClose]]) try { r.off(k, f); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ } pendW = devW; }
  function goNet() { drawSeg(mode); if (!NETOK || !Hub.net.lobby) return; const nm = Hub.meta && Hub.meta.name ? T(Hub.meta.name, Hub.meta.name_en || Hub.meta.name) : '';
    Hub.net.lobby({ min: 2, max: 2, title: nm, mode: 'net' }).then((r) => { if (r) enterNet(r); else drawSeg(mode); }, () => drawSeg(mode)); }
  function netFinish(w, lines) { const meI = NET ? NET.me : 0, won = w >= 0 && w === meI; if (w >= 0) netSc[w]++; if (cfg.onEnd) cfg.onEnd(w, 'duo', g, api);
    const tot = won ? Hub.get('netWins', 0) + 1 : Hub.get('netWins', 0); if (won) Hub.set('netWins', tot); Hub.sound.play(won ? 'win' : 'lose');
    const ln = (lines || []).slice(); ln.push(T('Tỉ số phòng: ', 'Room score: ') + name(meI) + ' ' + netSc[meI] + ' – ' + netSc[1 - meI] + ' ' + name(1 - meI)); if (oppGone) ln.push(T('Đối thủ đã rời phòng – chơi lại để về chế độ đấu máy', 'Opponent left – play again to return to vs CPU'));
    Hub.gameOver({ score: won ? tot : undefined, mode: 'net', won, title: won ? T('Bạn thắng!', 'You win!') : w < 0 ? T('Hòa!', 'Draw!') : name(w) + T(' thắng!', ' wins!'), lines: ln, delay: 200, format: (v) => v + T(' trận thắng online', ' online wins') }); }
  function netCard() { const ctx = C.ctx, a = Math.min(1, tg * 3), o = 1 - NET.me; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(30,24,60,.42)'; ctx.fillRect(-OX, 0, W + 2 * OX, H);
    const cw = Math.min(310, W - 30), ch = 236, x = (W - cw) / 2, y = H / 2 - ch / 2; ctx.shadowColor = 'rgba(20,14,48,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6; ctx.fillStyle = '#fffdf9'; ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 22); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    const hd = ctx.createLinearGradient(x, y, x + cw, y); hd.addColorStop(0, '#2f9e8f'); hd.addColorStop(1, '#6c58bf'); ctx.fillStyle = hd; ctx.beginPath(); ctx.roundRect(x, y, cw, 52, [22, 22, 0, 0]); ctx.fill();
    text(ctx, '🌐 Online · ' + T('Phòng ', 'Room ') + NET.code, W / 2, y + 33, 18, '#fff', 'center', 900);
    for (const i of [NET.me, o]) { const left = i === NET.me, cx = left ? x + cw * 0.27 : x + cw * 0.73, cy = y + 92; ctx.fillStyle = COLS[i]; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(cx - 5, cy - 6, 6, 0, 7); ctx.fill();
      if (rdy[i]) { ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.arc(cx + 13, cy + 12, 8, 0, 7); ctx.fill(); text(ctx, '✓', cx + 13, cy + 16.5, 11, '#fff', 'center', 900); }
      text(ctx, name(i), cx, cy + 34, 13, '#352d5c', 'center', 900); }
    text(ctx, netSc[NET.me] + ' – ' + netSc[o], W / 2, y + 98, 22, '#352d5c', 'center', 900);
    const st = oppGone ? T('Đối thủ đã rời phòng', 'Your opponent left') : rdy[NET.me] ? (rdy[o] ? T('Bắt đầu!', 'Starting!') : T('Đang chờ đối thủ sẵn sàng…', 'Waiting for your opponent…')) : rdy[o] ? T('Đối thủ đã sẵn sàng!', 'Your opponent is ready!') : T('Hai bạn cùng chạm để bắt đầu', 'Both players tap to start');
    text(ctx, st, W / 2, y + 152, 12, oppGone ? '#e8536f' : '#655e85', 'center', 800);
    const wait = rdy[NET.me] && !oppGone, p = wait ? 1 : 1 + Math.sin(tg * 4) * 0.035; ctx.translate(W / 2, y + ch - 34); ctx.scale(p, p); const bg = ctx.createLinearGradient(0, -21, 0, 21); bg.addColorStop(0, wait ? '#b9b3cf' : '#ff7a93'); bg.addColorStop(1, wait ? '#9a93b5' : '#e8536f'); ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-108, -21, 216, 42, 21); ctx.fill();
    const lb = oppGone ? T('Về chế độ đấu máy', 'Back to vs CPU') : wait ? T('Đang chờ', 'Waiting') + '.'.repeat(1 + ((tg * 2) | 0) % 3) : Hub.isTouch ? T('Chạm để sẵn sàng', 'Tap when ready') : T('Nhấn để sẵn sàng', 'Click when ready'); text(ctx, lb, 0, 5.5, 15, '#fff', 'center', 900); ctx.restore(); }
  if (NETOK) { Hub.on('netjoin', enterNet); if (Hub.net.room) setTimeout(() => enterNet(Hub.net.room), 0); }
  if (cfg.wide) C.fit(true);
  reset(); Hub.loop(update, render, 120).start();
  window.__t = api; return api;
}
// Vật lý bi nhìn từ trên xuống (bi-a, bắn bi, bi đá, bowling…)
export function collide(a, b, e = 0.95) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), r = a.r + b.r; if (d >= r || d === 0) return false; const nx = dx / d, ny = dy / d, ov = r - d, ma = a.m || 1, mb = b.m || 1, im = 1 / ma + 1 / mb;
  a.x -= nx * ov * (1 / ma) / im; a.y -= ny * ov * (1 / ma) / im; b.x += nx * ov * (1 / mb) / im; b.y += ny * ov * (1 / mb) / im;
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv > 0) return false; const j = -(1 + e) * rv / im; a.vx -= j * nx / ma; a.vy -= j * ny / ma; b.vx += j * nx / mb; b.vy += j * ny / mb; return -rv; }
export function friction(b, dt, k, lin = 0) { const v = Math.hypot(b.vx, b.vy); if (!v) return; const nv = Math.max(0, v - (k + lin * v) * dt); b.vx *= nv / v; b.vy *= nv / v; if (nv < 2) { b.vx = b.vy = 0; } }
export const moving = (arr) => arr.some((b) => !b.out && (Math.abs(b.vx) > 0.5 || Math.abs(b.vy) > 0.5));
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
