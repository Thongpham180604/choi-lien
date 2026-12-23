// Khung game arcade 1 người: màn chờ có thẻ tiêu đề, kỷ lục và thang mốc điểm, cửa hàng nâng cấp vĩnh viễn, băng-rôn thông báo, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, prompt, seg, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI } from './kit.js';
export { Hub, T, $, text, panel, prompt, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI };
/* cfg: { W, H, modes?: [[id, vi, en]], init(mode, api) -> g, update(dt, g, api), draw(ctx, g, api), idle?(dt, g, api),
          down?(x, y, g, api), move?(x, y, isDown, g, api), up?(x, y, g, api), key?(code, g, api), title?, sub?(mode), startOnTap? (mặc định true: chạm đầu chỉ để bắt đầu), hz?,
          goal? (điểm của mốc đầu tiên – thang 15 mốc tăng dần, mỗi mốc thưởng xu), live?(g) -> điểm hiện tại (mặc định g.total ?? g.score) } */
const LADDER = [1, 2, 3.5, 5, 7, 10, 14, 19, 25, 33, 43, 55, 70, 90, 115];
// Đồng xu vẽ tay
export function coin(ctx, x, y, r) { ctx.fillStyle = '#c9901c'; ctx.beginPath(); ctx.arc(x, y + r * 0.12, r, 0, 7); ctx.fill(); ctx.fillStyle = '#f6c443'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#d99c22'; ctx.lineWidth = Math.max(1, r * 0.16); ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, 7); ctx.fill(); }
function trophy(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - s * 0.5, y - s * 0.5); ctx.lineTo(x + s * 0.5, y - s * 0.5); ctx.quadraticCurveTo(x + s * 0.48, y + s * 0.1, x, y + s * 0.18); ctx.quadraticCurveTo(x - s * 0.48, y + s * 0.1, x - s * 0.5, y - s * 0.5); ctx.fill(); ctx.fillRect(x - s * 0.08, y + s * 0.12, s * 0.16, s * 0.24); ctx.fillRect(x - s * 0.3, y + s * 0.34, s * 0.6, s * 0.14); ctx.strokeStyle = c; ctx.lineWidth = s * 0.1; ctx.beginPath(); ctx.arc(x - s * 0.5, y - s * 0.25, s * 0.18, Math.PI * 0.5, Math.PI * 1.5); ctx.moveTo(x + s * 0.5, y - s * 0.43); ctx.arc(x + s * 0.5, y - s * 0.25, s * 0.18, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke(); }
function flag(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.fillRect(x - s * 0.36, y - s * 0.5, s * 0.1, s); ctx.beginPath(); ctx.moveTo(x - s * 0.26, y - s * 0.5); ctx.lineTo(x + s * 0.42, y - s * 0.3); ctx.lineTo(x - s * 0.26, y - s * 0.08); ctx.fill(); }
export function arcade(cfg) {
  const W = cfg.W, H = cfg.H, C = cfg.wide ? wideCanvas(W, H, cfg.wide, (w) => { pendW = w; if (g && state === 'ready' && !shop) reset(); }) : canvas(W, H), P = particles();
  let FW = W, OX = 0, pendW = W; // [w20] chiều rộng sân hiện tại + độ lệch để canh giữa thẻ/cửa hàng (toạ độ W gốc)
  function setFW() { if (!cfg.wide || pendW === FW) return; FW = pendW; OX = (FW - W) / 2; C.setW(FW); if (cfg.resize) cfg.resize(FW, api); }
  // [w19] game khung dọc trên điện thoại xoay ngang: nhắc xoay dọc để khung chơi to gấp đôi
  { let told = false; const tip = () => { if (told || cfg.wide || !Hub.isTouch || H <= W || innerWidth <= innerHeight || innerHeight > 520) return; told = true; Hub.toast(T('Xoay dọc điện thoại để khung chơi to hơn', 'Turn your phone upright for a bigger view')); };
    setTimeout(tip, 900); addEventListener('orientationchange', () => setTimeout(tip, 600)); addEventListener('resize', () => setTimeout(tip, 600)); }
  // [w21] Chế độ Siêu khó (tự thêm khi game có ≥ 2 chế độ): luật của chế độ khó nhất + tốc độ cả game tăng dần ×1,15 → ×1,75, không dùng nâng cấp đã mua – bảng kỷ lục riêng
  const MODES = cfg.modes ? cfg.modes.concat(cfg.modes.length >= 2 && !cfg.noPro ? [['pro', 'Siêu khó', 'Expert']] : []) : null, PRO_BASE = cfg.modes ? cfg.modes[cfg.modes.length - 1][0] : 'normal';
  // [w21] Nhiệm vụ hôm nay: một chế độ + mức điểm theo ngày (≈ 80% kỷ lục của bạn ở chế độ đó), thưởng xu tăng theo chuỗi ngày liên tiếp
  const DM = cfg.modes ? cfg.modes[(Hub.daily.seed >>> 0) % cfg.modes.length] : null, round2 = (v) => { const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1)); return Math.max(1, Math.round(v / k) * k); };
  const dTarget = () => { const sv = Hub.get('dtg', null); if (sv && sv.k === Hub.daily.key) return sv.v; let b = 0; try { b = +Hub.best(DM ? DM[0] : undefined) || 0; } catch (e) { /* */ } const v = round2(Math.max(msNeed(0) || 10, b * 0.8)); Hub.set('dtg', { k: Hub.daily.key, v }); return v; };
  const dStreak = () => Hub.get('dstk', { k: '', n: 0 }), dReward = () => Math.min(200, 60 + 20 * (dStreak().n || 0));
  function dailyCheck(score) { if (!DM || mode !== DM[0] || Hub.daily.done() || !(score >= dTarget())) return null; Hub.daily.complete({ s: score }); const ds = dStreak(), yk = new Date(Date.now() - 864e5).toISOString().slice(0, 10), tk = new Date().toISOString().slice(0, 10); if (ds.k !== tk) { ds.n = ds.k === yk ? ds.n + 1 : 1; ds.k = tk; Hub.set('dstk', ds); }
    const rw = PERKS ? dReward() : 0; if (rw) { coins += rw; Hub.set('coins', coins); } if ((Hub.meta.achievements || []).some((a) => a.id === 'daily')) Hub.unlock('daily'); return T('📅 Xong nhiệm vụ hôm nay!', '📅 Daily mission done!') + (rw ? ' +' + rw + T(' xu', ' coins') : '') + T(' · chuỗi ', ' · streak ') + ds.n; }
  function dailyPill(ctx, y) { if (!DM) return; const done = Hub.daily.done(), lb = done ? T('📅 Hôm nay: xong ✓ · chuỗi ', '📅 Today: done ✓ · streak ') + (dStreak().n || 1) : T('📅 Hôm nay: ', '📅 Today: ') + fmt(dTarget()) + T(' điểm · ', ' pts · ') + T(DM[1], DM[2]) + (PERKS ? ' · +' + dReward() + T(' xu', 'c') : '');
    ctx.font = '800 12px ' + FONT; const w = Math.min(W - 16, ctx.measureText(lb).width + 24); panel(ctx, W / 2 - w / 2, y, w, 26, 13, done ? 'rgba(215,242,221,.96)' : mode === DM[0] ? 'rgba(255,243,209,.98)' : 'rgba(255,255,255,.9)'); text(ctx, lb, W / 2, y + 17.5, 12, done ? '#2f9a63' : '#8a5a00', 'center', 800); }
  let runT = 0; const gm = () => (mode === 'pro' ? PRO_BASE : mode), spd = () => (mode === 'pro' ? Math.min(1.75, 1.15 + runT / 140) : 1);
  let mode = MODES ? Hub.get('mode', MODES[0][0]) : 'normal'; if (MODES && !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let g, state = 'ready', t = 0, shake = 0, shop = false, flashA = 0, flashC = '#fff', banners = [], runBest = 0, bestShown = false, readyT = 0;
  // Tiến trình lâu dài: xu tích lũy qua các ván + nâng cấp vĩnh viễn (cfg.perks) + thang mốc điểm (cfg.goal)
  const PERKS = cfg.perks || null; let coins = Hub.get('coins', 0), perks = Hub.get('perks', {}), ms = Hub.get('ms', 0), msRun = 0;
  const GOAL = cfg.goal || 0, msNeed = (i) => Math.round(GOAL * LADDER[i]), msPrize = (i) => 15 + i * 10;
  const cost = (pk) => Math.round(pk[7] * Math.pow((perks[pk[0]] || 0) + 1, 1.55));
  const CARD = [24, H / 2 - 150, W - 48, 296], SHOPB = [W / 2 - 92, H / 2 - 150 + 214, 184, 48];
  const inR = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
  const live = () => (g ? (cfg.live ? cfg.live(g) : g.total != null ? g.total : g.score || 0) : 0);
  const bestOf = () => { try { return +Hub.best(MODES ? mode : undefined) || 0; } catch (e) { return 0; } };
  function buy(i) { const pk = PERKS[i]; if (!pk) return; const lv = perks[pk[0]] || 0; if (lv >= pk[6]) return; const c = cost(pk); if (coins < c) { Hub.sound.play('error'); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); return; }
    coins -= c; perks[pk[0]] = lv + 1; Hub.set('coins', coins); Hub.set('perks', perks); Hub.sound.play('unlock'); P.burst(OX + W - 74, 126 + i * 64, '#f2c14e', 14, 130, 100); reset(); if (PERKS.every((q) => (perks[q[0]] || 0) >= q[6])) Hub.unlock('maxed'); }
  function shopTap(x, y) { if (y > H - 74 && y < H - 26) { shop = false; Hub.sound.play('click'); return; } const i = Math.floor((y - 100) / 64); if (i >= 0 && i < PERKS.length && x > 20 && x < W - 20 && y - 100 - i * 64 < 62) buy(i); /* [w27] chạm cả hàng để mua */ }
  function banner(s, c = '#6c58bf', sub = '') { banners.push({ s, c, sub, t: 0 }); if (banners.length > 3) banners.shift(); }
  const api = { P, get W() { return FW; }, get ox() { return OX; }, H, held: null, get state() { return state; }, get mode() { return gm(); }, get pro() { return mode === 'pro'; }, get speed() { return spd(); }, get t() { return t; }, sound: Hub.sound, coin, banner,
    shake(v) { if (!Hub.reducedMotion) shake = Math.max(shake, v); },
    flash(c = '#fff', a = 0.5) { if (!Hub.reducedMotion) { flashC = c; flashA = Math.max(flashA, a); } },
    perk: (id) => (mode === 'pro' ? 0 : perks[id] || 0),
    start, end(score, o = {}) { if (state === 'over') return; state = 'over'; Hub.sound.play(o.won ? 'win' : 'lose');
      const add = []; if (msRun) add.push(T('Đạt ', 'Reached ') + msRun + T(' mốc mới · tổng ', ' new milestone(s) · ') + ms + '/' + LADDER.length);
      if (PERKS) { const got = Math.max(0, Math.floor(cfg.coins ? cfg.coins(score, g) : score / (cfg.coinDiv || 10))); coins += got; Hub.set('coins', coins); add.push(T('Xu: +', 'Coins: +') + got + T(' · đang có ', ' · you have ') + coins + T(' (mua nâng cấp ở màn chờ)', ' (spend them on upgrades)')); }
      if (GOAL && ms < LADDER.length) add.push(T('Mốc tiếp theo: ', 'Next milestone: ') + fmt(msNeed(ms)) + T(' điểm', ' pts'));
      o = Object.assign({}, o, { lines: (o.lines || []).concat(add) });
      { const dl = dailyCheck(score); if (dl) o = Object.assign({}, o, { lines: (o.lines || []).concat([dl]) }); }
      if (mode === 'pro') o = Object.assign({}, o, { lines: (o.lines || []).concat([T('⚡ Tốc độ lúc kết thúc: ×', '⚡ Final speed: ×') + spd().toFixed(2)]) });
      Hub.gameOver(Object.assign({ score, mode: MODES ? mode : undefined, delay: 900 }, o)); } };
  function proPill(ctx) { const k = spd(), x = W / 2, y = H - 16; ctx.globalAlpha = 0.85; ctx.fillStyle = k > 1.5 ? '#e8536f' : '#6c58bf'; ctx.beginPath(); ctx.roundRect(x - 34, y - 10, 68, 20, 10); ctx.fill(); ctx.globalAlpha = 1; text(ctx, '⚡ ×' + k.toFixed(2), x, y + 4.5, 11.5, '#fff', 'center', 900); }
  function reset() { setFW(); runT = 0; g = cfg.init(gm(), api); state = 'ready'; P.clear(); shake = 0; banners = []; msRun = 0; bestShown = false; readyT = 0; runBest = bestOf(); }
  function start() { if (state !== 'ready') return; state = 'run'; shop = false; Hub.started(); Hub.set('runs', Hub.get('runs', 0) + 1); runBest = bestOf(); if (cfg.onStart) cfg.onStart(g, api); }
  function checkLive() {
    const v = live(); if (!(v > 0)) return;
    if (GOAL) while (ms < LADDER.length && v >= msNeed(ms)) { const pz = msPrize(ms); ms++; msRun++; coins += pz; Hub.set('ms', ms); Hub.set('coins', coins); banner(T('Mốc ', 'Milestone ') + ms + T(' đạt!', ' reached!'), '#2f9a63', '+' + pz + T(' xu', ' coins')); Hub.sound.play('bonus'); api.flash('#fff6c8', 0.25); if (ms >= 5) Hub.unlock('ms5'); if (ms >= 10) Hub.unlock('ms10'); }
    if (!bestShown && runBest > 0 && v > runBest) { bestShown = true; banner(T('Kỷ lục mới!', 'New best!'), '#e8536f'); Hub.sound.play('unlock'); }
  }
  (cfg.wide ? (cv, w, h, o) => widePointer(cv, () => FW, h, o) : pointer)(C.cv, W, H, {
    down(x, y, e) { if (Hub.paused || state === 'over') return; if (state === 'ready' && PERKS) { if (shop) return shopTap(x - OX, y); if (inR(x - OX, y, SHOPB)) { shop = true; Hub.sound.play('click'); return; } }
      if (state === 'ready') { start(); if (cfg.startOnTap !== false) return; } if (cfg.down) cfg.down(x, y, g, api, e); },
    move(x, y, d, e) { if (cfg.move && !Hub.paused && !shop) cfg.move(x, y, d, g, api, e); },
    up(x, y, e) { if (cfg.up && state === 'run' && !Hub.paused) cfg.up(x, y, g, api, e); }
  });
  api.held = keys((c, e) => { if (Hub.paused || state === 'over') return;
    if (state === 'ready' && PERKS) { if (shop) { if (c === 'Escape' || c === 'Enter' || c === 'KeyB') shop = false; const i = c.startsWith('Digit') ? +c.slice(5) - 1 : -1; if (i >= 0) buy(i); return; } if (c === 'KeyB') { shop = true; return; } } if (state === 'ready' && (c === 'Space' || c === 'Enter' || (cfg.startKeys || []).includes(c))) { start(); if (cfg.startOnTap !== false) return; } if (state === 'run' && cfg.key) cfg.key(c, g, api, e); });
  if (MODES) seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
  Hub.on('restart', reset);
  Hub.loop((dt) => { t += dt; readyT += dt; P.update(dt); shake = Math.max(0, shake - dt * 30); flashA = Math.max(0, flashA - dt * 2.5); for (const b of banners) b.t += dt; banners = banners.filter((b) => b.t < 1.8);
      if (state === 'run') { runT += dt; cfg.update(dt * spd(), g, api); checkLive(); } else if (cfg.idle) cfg.idle(dt, g, api); },
    () => { const ctx = C.ctx; ctx.save(); if (shake) ctx.translate(rand(-shake, shake), rand(-shake, shake)); cfg.draw(ctx, g, api); P.draw(ctx); ctx.restore(); if (OX) { ctx.save(); ctx.translate(OX, 0); }
      if (flashA > 0) { ctx.globalAlpha = flashA; ctx.fillStyle = flashC; ctx.fillRect(-OX, 0, FW, H); ctx.globalAlpha = 1; }
      banners.forEach((b, i) => drawBanner(ctx, b, i));
      if (mode === 'pro' && state === 'run') proPill(ctx);
      if (state === 'ready') { drawCard(ctx); if (shop) drawShop(ctx); } if (OX) ctx.restore(); }, cfg.hz || 120).start();
  function drawBanner(ctx, b, i) { const a = b.t < 0.15 ? b.t / 0.15 : b.t > 1.5 ? (1.8 - b.t) / 0.3 : 1, y = H * 0.24 + i * 50, sc = b.t < 0.15 ? 0.7 + b.t * 2 : 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.translate(W / 2, y); ctx.scale(sc, sc); ctx.fillStyle = b.c; ctx.beginPath(); ctx.moveTo(-130, -18); ctx.lineTo(130, -18); ctx.lineTo(118, 0); ctx.lineTo(130, 18 + (b.sub ? 12 : 0)); ctx.lineTo(-130, 18 + (b.sub ? 12 : 0)); ctx.lineTo(-118, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-118, -18, 236, 6); text(ctx, b.s, 0, 7, 18, '#fff', 'center', 900); if (b.sub) text(ctx, b.sub, 0, 24, 12, '#fff', 'center', 800); ctx.restore(); }
  function drawCard(ctx) {
    const a = Math.min(1, readyT * 4); ctx.globalAlpha = a; const dim = ctx.createLinearGradient(0, 0, 0, H); dim.addColorStop(0, 'rgba(30,24,60,.30)'); dim.addColorStop(1, 'rgba(30,24,60,.55)'); ctx.fillStyle = dim; ctx.fillRect(-OX, 0, FW, H);
    const [x, y, w] = CARD, h = PERKS ? 268 : 214; ctx.shadowColor = 'rgba(20,14,48,.35)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8; panel(ctx, x, y, w, h, 24, '#fffdf9'); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    const hd = ctx.createLinearGradient(x, y, x + w, y + 64); hd.addColorStop(0, '#7f6ad6'); hd.addColorStop(1, '#a66bc9'); ctx.fillStyle = hd; ctx.beginPath(); ctx.roundRect(x, y, w, 64, [24, 24, 0, 0]); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.08)'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x + 30 + k * 70, y + 64, 26 + (k % 2) * 10, Math.PI, 0); ctx.fill(); }
    const nm = Hub.meta && Hub.meta.name && Hub.meta.name !== Hub.slug ? T(Hub.meta.name, Hub.meta.name_en || Hub.meta.name) : '';
    text(ctx, cfg.title ? cfg.title(gm()) : nm || T('Sẵn sàng?', 'Ready?'), W / 2, y + 30, 22, '#fff', 'center', 900);
    const md = MODES ? MODES.find((m) => m[0] === mode) : null; if (md) text(ctx, T(md[1], md[2]), W / 2, y + 51, 12, 'rgba(255,255,255,.85)', 'center', 800);
    if (mode === 'pro') text(ctx, T('⚡ Tăng tốc dần · không nâng cấp', '⚡ Speeds up · no upgrades'), W / 2, y + 88, 12.5, '#e8536f', 'center', 800); else if (cfg.sub) text(ctx, cfg.sub(gm()), W / 2, y + 88, 12.5, '#655e85', 'center', 700);
    // kỷ lục + mốc
    const by = y + 106; panel(ctx, x + 16, by, (w - 40) / 2, 52, 14, '#f4effc'); panel(ctx, x + 24 + (w - 40) / 2, by, (w - 40) / 2, 52, 14, '#eef8f1');
    trophy(ctx, x + 36, by + 25, 18, '#e0a526'); text(ctx, T('Kỷ lục', 'Best'), x + 52, by + 20, 11, '#8a83a8', 'left', 800); text(ctx, fmt(runBest || 0), x + 52, by + 41, 18, '#352d5c', 'left', 900);
    const mx = x + 24 + (w - 40) / 2; flag(ctx, mx + 20, by + 26, 20, '#2f9a63');
    if (GOAL) { text(ctx, T('Mốc ', 'Goal ') + Math.min(ms + 1, LADDER.length) + '/' + LADDER.length, mx + 36, by + 20, 11, '#5f8f70', 'left', 800); text(ctx, ms >= LADDER.length ? T('Hoàn tất!', 'All done!') : fmt(msNeed(ms)), mx + 36, by + 41, 18, '#2a6b45', 'left', 900); }
    else { text(ctx, T('Lượt chơi', 'Runs'), mx + 36, by + 20, 11, '#5f8f70', 'left', 800); text(ctx, String(Hub.get('runs', 0)), mx + 36, by + 41, 18, '#2a6b45', 'left', 900); }
    if (GOAL) { const pw = w - 32; ctx.fillStyle = '#ece6f6'; ctx.beginPath(); ctx.roundRect(x + 16, by + 62, pw, 6, 3); ctx.fill(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.roundRect(x + 16, by + 62, pw * ms / LADDER.length, 6, 3); ctx.fill(); }
    // nút bắt đầu nhấp nháy
    const pulse = 1 + Math.sin(t * 4) * 0.035, sy = y + 182; ctx.save(); ctx.translate(W / 2, sy); ctx.scale(pulse, pulse); const bg = ctx.createLinearGradient(0, -22, 0, 22); bg.addColorStop(0, '#ff7a93'); bg.addColorStop(1, '#e8536f'); ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-104, -22, 208, 44, 22); ctx.fill();
    const lb = Hub.isTouch ? T('Chạm để chơi', 'Tap to play') : T('Nhấn để chơi', 'Click to play'); ctx.font = '900 16px ' + FONT; const lw = Math.min(150, ctx.measureText(lb).width), lx = -(lw + 24) / 2; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(lx, -8); ctx.lineTo(lx + 13, 0); ctx.lineTo(lx, 8); ctx.closePath(); ctx.fill(); ctx.textAlign = 'left'; ctx.fillText(lb, lx + 24, 6); ctx.restore();
    if (PERKS) { panel(ctx, SHOPB[0], SHOPB[1], SHOPB[2], SHOPB[3], 22, '#fff1cc'); ctx.strokeStyle = '#f0cf7a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(SHOPB[0], SHOPB[1], SHOPB[2], SHOPB[3], 22); ctx.stroke(); coin(ctx, SHOPB[0] + 24, SHOPB[1] + 20, 10); text(ctx, T('Nâng cấp · ', 'Upgrades · ') + fmt(coins), W / 2 + 12, SHOPB[1] + 25, 14, '#7a5512', 'center', 900); }
    dailyPill(ctx, y + h + 10);
    if (!Hub.isTouch) text(ctx, T('Space để chơi', 'Space to play') + (PERKS ? T(' · B mở cửa hàng', ' · B for shop') : ''), W / 2, y + h + (DM ? 56 : 22), 11, 'rgba(255,255,255,.8)', 'center', 700);
    ctx.globalAlpha = 1; }
  function drawShop(ctx) { ctx.fillStyle = 'rgba(30,24,60,.62)'; ctx.fillRect(-OX, 0, FW, H); panel(ctx, 12, 40, W - 24, H - 70, 22, '#fcf9ff');
    text(ctx, T('Nâng cấp vĩnh viễn', 'Permanent upgrades'), W / 2, 72, 18, '#352d5c', 'center', 900); coin(ctx, W / 2 - 30, 88, 7); text(ctx, fmt(coins), W / 2 - 18, 93, 14, '#b07d12', 'left', 900);
    PERKS.forEach((pk, i) => { const y = 104 + i * 64, lv = perks[pk[0]] || 0, max = lv >= pk[6], c = cost(pk); panel(ctx, 24, y, W - 48, 58, 14, '#fff'); ctx.strokeStyle = '#eee7fa'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(24, y, W - 48, 58, 14); ctx.stroke();
      ctx.fillStyle = ['#efe9fd', '#e6f6ee', '#fff1d6', '#fde7ee', '#e5f1fd'][i % 5]; ctx.beginPath(); ctx.arc(48, y + 29, 18, 0, 7); ctx.fill(); text(ctx, pk[1], 48, y + 36, 19, '#000', 'center', 400);
      text(ctx, T(pk[2], pk[3]), 74, y + 24, 14, '#352d5c', 'left', 900); text(ctx, T(pk[4], pk[5]), 74, y + 40, 10.5, '#655e85', 'left', 700);
      for (let k = 0; k < pk[6]; k++) { ctx.fillStyle = k < lv ? '#6c58bf' : '#e3dcef'; ctx.beginPath(); ctx.roundRect(74 + k * 13, y + 47, 10, 5, 2.5); ctx.fill(); }
      panel(ctx, W - 122, y + 9, 90, 40, 20, max ? '#e3dcef' : coins >= c ? '#3fb47a' : '#c9c3dd'); if (max) text(ctx, T('Tối đa', 'Max'), W - 77, y + 34, 12.5, '#8a83a8', 'center', 900); else { coin(ctx, W - 104, y + 29, 7); text(ctx, fmt(c), W - 70, y + 34, 12.5, '#fff', 'center', 900); } });
    panel(ctx, W / 2 - 70, H - 74, 140, 44, 22, '#6c58bf'); text(ctx, T('Xong', 'Done'), W / 2, H - 46, 15, '#fff', 'center', 900); }
  if (cfg.wide) C.fit(true);
  reset();
  // [w25] Đua online (Hub.race): chọn chế độ, dựng ván theo hạt giống chung, bắt đầu ngay sau đếm ngược, điểm trực tiếp
  if (Hub.race) Hub.race.adapt({ modes: MODES, mode: () => mode, setMode: (m) => { const b = document.querySelector('#seg [data-m="' + m + '"]'); if (b) b.click(); },
    load: (c) => { if (MODES && c.mode != null && c.mode !== mode) { const b = document.querySelector('#seg [data-m="' + c.mode + '"]'); if (b) b.click(); } shop = false; reset(); },
    start: () => { shop = false; start(); }, score: () => (g && state !== 'ready' ? (cfg.live ? cfg.live(g) : cfg.score ? cfg.score(g) : g.total != null ? g.total : g.score || 0) : 0), fmt: (v) => (cfg.fmt ? cfg.fmt(v) : fmt(v)) });
  window.__t = { get g() { return g; }, get coins() { return coins; }, set coins(v) { coins = v; }, buy, get shop() { return shop; }, get state() { return state; }, get mode() { return mode; }, get ms() { return ms; }, start, api, reset, setMode(m) { mode = m; reset(); } };
  return api;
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
