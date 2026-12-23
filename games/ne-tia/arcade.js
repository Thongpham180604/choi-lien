// Khung game arcade 1 người: trạng thái chờ → chơi → hết, chế độ (tùy chọn), hạt hiệu ứng, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, prompt, seg, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI, icon, icons, iconText, ease, hud } from './kit.js';
export { Hub, T, $, text, panel, prompt, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI, icon, icons, iconText, ease, hud };
// Thang mục tiêu điểm (dùng chung): mỗi mốc vượt qua lần đầu thưởng xu – luôn có một đích kế tiếp để phấn đấu
const GOALS = [10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 75000, 100000];
/* cfg: { W, H, modes?: [[id, vi, en]], init(mode, api) -> g, update(dt, g, api), draw(ctx, g, api), idle?(dt, g, api),
          down?(x, y, g, api), move?(x, y, isDown, g, api), up?(x, y, g, api), key?(code, g, api), title?, sub?(mode), startOnTap? (mặc định true: chạm đầu chỉ để bắt đầu), hz? } */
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
  const dTarget = () => { const sv = Hub.get('dtg', null); if (sv && sv.k === Hub.daily.key) return sv.v; let b = 0; try { b = +Hub.best(DM ? DM[0] : undefined) || 0; } catch (e) { /* */ } const v = round2(Math.max(GOALS[0] || 10, b * 0.8)); Hub.set('dtg', { k: Hub.daily.key, v }); return v; };
  const dStreak = () => Hub.get('dstk', { k: '', n: 0 }), dReward = () => Math.min(200, 60 + 20 * (dStreak().n || 0));
  function dailyCheck(score) { if (!DM || mode !== DM[0] || Hub.daily.done() || !(score >= dTarget())) return null; Hub.daily.complete({ s: score }); const ds = dStreak(), yk = new Date(Date.now() - 864e5).toISOString().slice(0, 10), tk = new Date().toISOString().slice(0, 10); if (ds.k !== tk) { ds.n = ds.k === yk ? ds.n + 1 : 1; ds.k = tk; Hub.set('dstk', ds); }
    const rw = PERKS ? dReward() : 0; if (rw) { coins += rw; Hub.set('coins', coins); } if ((Hub.meta.achievements || []).some((a) => a.id === 'daily')) Hub.unlock('daily'); return T('📅 Xong nhiệm vụ hôm nay!', '📅 Daily mission done!') + (rw ? ' +' + rw + T(' xu', ' coins') : '') + T(' · chuỗi ', ' · streak ') + ds.n; }
  function dailyPill(ctx, y) { if (!DM) return; const done = Hub.daily.done(), lb = done ? T('📅 Hôm nay: xong ✓ · chuỗi ', '📅 Today: done ✓ · streak ') + (dStreak().n || 1) : T('📅 Hôm nay: ', '📅 Today: ') + fmt(dTarget()) + T(' điểm · ', ' pts · ') + T(DM[1], DM[2]) + (PERKS ? ' · +' + dReward() + T(' xu', 'c') : '');
    ctx.font = '800 12px ' + FONT; const w = Math.min(W - 16, ctx.measureText(lb).width + 24); panel(ctx, W / 2 - w / 2, y, w, 26, 13, done ? 'rgba(215,242,221,.96)' : mode === DM[0] ? 'rgba(255,243,209,.98)' : 'rgba(255,255,255,.9)'); text(ctx, lb, W / 2, y + 17.5, 12, done ? '#2f9a63' : '#8a5a00', 'center', 800); }
  let runT = 0; const gm = () => (mode === 'pro' ? PRO_BASE : mode), spd = () => (mode === 'pro' ? Math.min(1.75, 1.15 + runT / 140) : 1);
  let mode = MODES ? Hub.get('mode', MODES[0][0]) : 'normal'; if (MODES && !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let g, state = 'ready', t = 0, shake = 0, shop = false, stop = 0, best0 = 0, bestShown = false, goal = Hub.get('goal', 0);
  const bestNow = () => Hub.best(MODES ? mode : undefined) || 0, scoreOf = () => (g && (cfg.score ? cfg.score(g) : g.score)) || 0;
  const goalBonus = (v) => Math.max(5, Math.round(cfg.coins ? cfg.coins(v, { coins: 0 }) : v / (cfg.coinDiv || 10)));
  // Tiến trình lâu dài: xu tích lũy qua các ván + nâng cấp vĩnh viễn (cfg.perks)
  const PERKS = cfg.perks || null; let coins = Hub.get('coins', 0), perks = Hub.get('perks', {});
  const cost = (pk) => Math.round(pk[7] * Math.pow((perks[pk[0]] || 0) + 1, 1.55));
  const SHOPB = [W / 2 - 80, H / 2 + 92, 160, 48];
  const inR = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
  function buy(i) { const pk = PERKS[i]; if (!pk) return; const lv = perks[pk[0]] || 0; if (lv >= pk[6]) return; const c = cost(pk); if (coins < c) { Hub.sound.play('error'); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); return; }
    coins -= c; perks[pk[0]] = lv + 1; Hub.set('coins', coins); Hub.set('perks', perks); Hub.sound.play('unlock'); P.burst(OX + W / 2, 120 + i * 64, '#f2c14e', 12, 120, 100); reset(); if (PERKS.every((q) => (perks[q[0]] || 0) >= q[6])) Hub.unlock('maxed'); }
  function shopTap(x, y) { if (y > H - 74 && y < H - 26) { shop = false; Hub.sound.play('click'); return; } const i = Math.floor((y - 96) / 64); if (i >= 0 && i < PERKS.length && x > 20 && x < W - 20 && y - 96 - i * 64 < 62) buy(i); /* [w27] chạm cả hàng để mua */ }
  const api = { P, get W() { return FW; }, get ox() { return OX; }, H, held: null, get state() { return state; }, get mode() { return gm(); }, get pro() { return mode === 'pro'; }, get speed() { return spd(); }, get t() { return t; }, sound: Hub.sound,
    shake(v) { if (!Hub.reducedMotion) shake = Math.max(shake, v); }, freeze(v) { stop = Math.max(stop, v); },
    perk: (id) => (mode === 'pro' ? 0 : perks[id] || 0),
    start, end(score, o = {}) { if (state === 'over') return; state = 'over'; Hub.sound.play(o.won ? 'win' : 'lose');
      let gb = 0; const passed = []; while (goal < GOALS.length && score >= GOALS[goal]) { gb += goalBonus(GOALS[goal]); passed.push(GOALS[goal]); goal++; } if (passed.length) { Hub.set('goal', goal); if (PERKS) { coins += gb; Hub.set('coins', coins); } o = Object.assign({}, o, { lines: (o.lines || []).concat([T('Đạt mốc ', 'Milestone ') + fmt(passed[passed.length - 1]) + (PERKS ? T(' · thưởng +', ' · bonus +') + gb + T(' xu', ' coins') : '')]) }); }
      if (PERKS) { const got = Math.max(0, Math.floor(cfg.coins ? cfg.coins(score, g) : score / (cfg.coinDiv || 10))); coins += got; Hub.set('coins', coins); o = Object.assign({}, o, { lines: (o.lines || []).concat([T('+', '+') + got + T(' xu · tổng ', ' coins · total ') + coins + T(' (mua nâng cấp ở màn chờ)', ' (spend them on upgrades)')]) }); }
      { const dl = dailyCheck(score); if (dl) o = Object.assign({}, o, { lines: (o.lines || []).concat([dl]) }); }
      if (mode === 'pro') o = Object.assign({}, o, { lines: (o.lines || []).concat([T('⚡ Tốc độ lúc kết thúc: ×', '⚡ Final speed: ×') + spd().toFixed(2)]) });
      Hub.gameOver(Object.assign({ score, mode: MODES ? mode : undefined, delay: 900 }, o)); } };
  function proPill(ctx) { const k = spd(), x = W / 2, y = H - 16; ctx.globalAlpha = 0.85; ctx.fillStyle = k > 1.5 ? '#e8536f' : '#6c58bf'; ctx.beginPath(); ctx.roundRect(x - 34, y - 10, 68, 20, 10); ctx.fill(); ctx.globalAlpha = 1; text(ctx, '⚡ ×' + k.toFixed(2), x, y + 4.5, 11.5, '#fff', 'center', 900); }
  function reset() { setFW(); runT = 0; g = cfg.init(gm(), api); state = 'ready'; P.clear(); shake = 0; stop = 0; best0 = bestNow(); bestShown = false; }
  function start() { if (state !== 'ready') return; state = 'run'; Hub.started(); if (cfg.onStart) cfg.onStart(g, api); }
  (cfg.wide ? (cv, w, h, o) => widePointer(cv, () => FW, h, o) : pointer)(C.cv, W, H, {
    down(x, y, e) { if (Hub.paused || state === 'over') return; if (state === 'ready' && PERKS) { if (shop) return shopTap(x - OX, y); if (inR(x - OX, y, SHOPB)) { shop = true; Hub.sound.play('click'); return; } }
      if (state === 'ready') { start(); if (cfg.startOnTap !== false) return; } if (cfg.down) cfg.down(x, y, g, api, e); },
    move(x, y, d, e) { if (cfg.move && !Hub.paused) cfg.move(x, y, d, g, api, e); },
    up(x, y, e) { if (cfg.up && state === 'run' && !Hub.paused) cfg.up(x, y, g, api, e); }
  });
  api.held = keys((c, e) => { if (Hub.paused || state === 'over') return;
    if (state === 'ready' && PERKS) { if (shop) { if (c === 'Escape' || c === 'Enter' || c === 'KeyB') shop = false; const i = c.startsWith('Digit') ? +c.slice(5) - 1 : -1; if (i >= 0) buy(i); return; } if (c === 'KeyB') { shop = true; return; } } if (state === 'ready' && (c === 'Space' || c === 'Enter' || (cfg.startKeys || []).includes(c))) { start(); if (cfg.startOnTap !== false) return; } if (state === 'run' && cfg.key) cfg.key(c, g, api, e); });
  if (MODES) seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
  Hub.on('restart', reset);
  Hub.loop((dt) => { t += dt; P.update(dt); shake = Math.max(0, shake - dt * 30); if (stop > 0) { stop -= dt; return; }
      if (state === 'run') { runT += dt; cfg.update(dt * spd(), g, api); if (!bestShown && best0 > 0 && scoreOf() > best0) { bestShown = true; Hub.sound.play('bonus'); P.text(FW / 2, H * 0.3, T('KỶ LỤC MỚI!', 'NEW BEST!'), '#e8536f'); P.burst(FW / 2, H * 0.3, '#f2c14e', 18, 160, 120); } } else if (cfg.idle) cfg.idle(dt, g, api); },
    () => { const ctx = C.ctx; ctx.save(); if (shake) ctx.translate(rand(-shake, shake), rand(-shake, shake)); cfg.draw(ctx, g, api); P.draw(ctx); ctx.restore(); if (OX) { ctx.save(); ctx.translate(OX, 0); }
      if (mode === 'pro' && state === 'run') proPill(ctx);
      if (state === 'ready') { if (OX) { ctx.fillStyle = 'rgba(40,32,78,.42)'; ctx.fillRect(-OX, 0, OX, H); ctx.fillRect(W, 0, OX, H); } const card = prompt(ctx, W, H, cfg.title ? cfg.title(gm()) : T('Chạm để bắt đầu', 'Tap to start'), mode === 'pro' ? T('⚡ Tăng tốc dần · không nâng cấp', '⚡ Speeds up · no upgrades') : cfg.sub ? cfg.sub(gm()) : '');
        const b = bestNow(), gl = GOALS[goal], gy = card ? card.y - 54 : H / 2 - 92; // dải thông tin: kỷ lục + mốc kế tiếp
        ctx.font = '800 12.5px ' + FONT; const info = (b ? T('Kỷ lục ', 'Best ') + fmt(b) + '   ' : '') + (gl ? T('Mốc kế: ', 'Next goal: ') + fmt(gl) + (PERKS ? '  +' + goalBonus(gl) : '') : T('Đã chinh phục mọi mốc!', 'Every goal conquered!')), iw = ctx.measureText(info).width + (PERKS && gl ? 52 : 34);
        panel(ctx, W / 2 - iw / 2, gy - 15, iw, 28, 14, 'rgba(255,255,255,.92)'); icon(ctx, 'trophy', W / 2 - iw / 2 + 16, gy - 1, 8); text(ctx, info, W / 2 - iw / 2 + 28, gy + 4, 12.5, '#352d5c', 'left', 800); if (PERKS && gl) icon(ctx, 'coin', W / 2 + iw / 2 - 14, gy - 1, 7);
        if (PERKS) { ctx.save(); ctx.shadowColor = 'rgba(160,110,20,.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3; panel(ctx, SHOPB[0], SHOPB[1], SHOPB[2], SHOPB[3], 21, '#f5c542'); ctx.restore(); const aff = PERKS.some((pk) => (perks[pk[0]] || 0) < pk[6] && coins >= cost(pk));
          icon(ctx, 'cart', SHOPB[0] + 24, SHOPB[1] + 21, 10); ctx.font = '900 14px ' + FONT; const lb = T('Nâng cấp', 'Upgrades'); text(ctx, lb, SHOPB[0] + 40, SHOPB[1] + 26, 14, '#352d5c', 'left', 900); iconText(ctx, 'coin', fmt(coins), SHOPB[0] + SHOPB[2] - 12, SHOPB[1] + 26, 13, '#352d5c', 'right');
          if (aff) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(SHOPB[0] + SHOPB[2] - 4, SHOPB[1] + 4, 6 + Math.sin(t * 5), 0, 7); ctx.fill(); }
          if (shop) drawShop(ctx); } if (!shop) dailyPill(ctx, PERKS ? SHOPB[1] + SHOPB[3] + 12 : H / 2 + 70); } if (OX) ctx.restore(); }, cfg.hz || 120).start();
  function drawShop(ctx) { ctx.fillStyle = 'rgba(53,45,92,.6)'; ctx.fillRect(-OX, 0, FW, H); panel(ctx, 12, 40, W - 24, H - 70, 20, '#fcf8f5');
    text(ctx, T('Nâng cấp vĩnh viễn', 'Permanent upgrades'), W / 2, 70, 18, '#352d5c', 'center', 900); iconText(ctx, 'coin', fmt(coins), W / 2, 90, 13, '#c99a2e', 'center');
    PERKS.forEach((pk, i) => { const y = 100 + i * 64, lv = perks[pk[0]] || 0, max = lv >= pk[6], c = cost(pk); panel(ctx, 24, y, W - 48, 58, 14, '#fff');
      ctx.fillStyle = '#f3effb'; ctx.beginPath(); ctx.arc(46, y + 29, 19, 0, 7); ctx.fill(); text(ctx, pk[1], 46, y + 37, 22, '#000', 'center', 400); text(ctx, T(pk[2], pk[3]), 70, y + 24, 14, '#352d5c', 'left', 900); text(ctx, T(pk[4], pk[5]), 70, y + 42, 10.5, '#655e85', 'left', 700);
      for (let k = 0; k < pk[6]; k++) { ctx.fillStyle = k < lv ? '#6c58bf' : '#e3dcef'; ctx.fillRect(70 + k * 12, y + 48, 9, 4); }
      panel(ctx, W - 116, y + 9, 84, 40, 20, max ? '#e3dcef' : coins >= c ? '#3fb47a' : '#c9c3dd'); if (max) text(ctx, T('Tối đa', 'Max'), W - 74, y + 34, 12.5, '#8a83a8', 'center', 900); else iconText(ctx, 'coin', fmt(c), W - 74, y + 34, 12.5, '#fff', 'center'); });
    panel(ctx, W / 2 - 70, H - 74, 140, 44, 22, '#6c58bf'); text(ctx, T('Xong', 'Done'), W / 2, H - 46, 15, '#fff', 'center', 900); }
  if (cfg.wide) C.fit(true);
  reset();
  // [w25] Đua online (Hub.race): chọn chế độ, dựng ván theo hạt giống chung, bắt đầu ngay sau đếm ngược, điểm trực tiếp
  if (Hub.race) Hub.race.adapt({ modes: MODES, mode: () => mode, setMode: (m) => { const b = document.querySelector('#seg [data-m="' + m + '"]'); if (b) b.click(); },
    load: (c) => { if (MODES && c.mode != null && c.mode !== mode) { const b = document.querySelector('#seg [data-m="' + c.mode + '"]'); if (b) b.click(); } shop = false; reset(); },
    start: () => { shop = false; start(); }, score: () => (g && state !== 'ready' ? (cfg.live ? cfg.live(g) : cfg.score ? cfg.score(g) : g.total != null ? g.total : g.score || 0) : 0), fmt: (v) => (cfg.fmt ? cfg.fmt(v) : fmt(v)) });
  window.__t = { get goal() { return goal; }, get g() { return g; }, get coins() { return coins; }, set coins(v) { coins = v; }, buy, get shop() { return shop; }, get state() { return state; }, get mode() { return mode; }, start, api, reset, setMode(m) { mode = m; reset(); } };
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
