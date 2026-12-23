// Khung game arcade 1 người: trạng thái chờ → chơi → hết, chế độ (tùy chọn), hạt hiệu ứng, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, prompt, seg, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI, coin, star, wrap } from './kit.js';
import { fluidView } from './view.js';
export { Hub, T, $, text, panel, prompt, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI, coin, star, wrap };
/* cfg: { W, H, modes?: [[id, vi, en]], init(mode, api) -> g, update(dt, g, api), draw(ctx, g, api), idle?(dt, g, api),
          down?(x, y, g, api), move?(x, y, isDown, g, api), up?(x, y, g, api), key?(code, g, api), title?, sub?(mode), startOnTap? (mặc định true: chạm đầu chỉ để bắt đầu), hz? } */
export function arcade(cfg) {
  let W = cfg.W, H = cfg.H, laid = false; const P = particles();
  // [w20] cfg.fluid = { minH, maxW, maxH, flatAt? }: sân co giãn theo màn (view.js) – game nhận cỡ mới qua cfg.layout(W, H) trước init()
  const FL = cfg.fluid ? fluidView(Object.assign({ W, H }, cfg.fluid, { onSize(w, h) { W = w; H = h; if (laid) { relayout(); if (state === 'ready') reset(); } } })) : null;
  const C = FL ? { cv: FL.cv, get ctx() { return FL.ctx; } } : canvas(W, H);
  const MODES = cfg.modes || null;
  let mode = MODES ? Hub.get('mode', cfg.defMode || MODES[0][0]) : 'normal'; if (MODES && !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let g, state = 'ready', t = 0, shake = 0, shop = false, best0 = 0, nbT = 0, nbDone = false;
  // Tiến trình lâu dài: xu tích lũy qua các ván + nâng cấp vĩnh viễn (cfg.perks)
  const PERKS = cfg.perks ? cfg.perks.concat([['coinx', '👛', 'Túi xu', 'Coin purse', '+20% xu nhận được mỗi ván', '+20% coins from every run', 3, 90]]) : null; let coins = Hub.get('coins', 0), perks = Hub.get('perks', {});
  const cost = (pk) => Math.round(pk[7] * Math.pow((perks[pk[0]] || 0) + 1, 1.55));
  const SHOPB = [W / 2 - 92, H / 2 + 92, 184, 48];
  function relayout() { const S = [W / 2 - 92, H / 2 + 92, 184, 48]; for (let i = 0; i < 4; i++) SHOPB[i] = S[i]; if (cfg.layout) cfg.layout(W, H); }
  const inR = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
  function buy(i) { const pk = PERKS[i]; if (!pk) return; const lv = perks[pk[0]] || 0; if (lv >= pk[6]) return; const c = cost(pk); if (coins < c) { Hub.sound.play('error'); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); return; }
    coins -= c; perks[pk[0]] = lv + 1; Hub.set('coins', coins); Hub.set('perks', perks); Hub.sound.play('unlock'); P.burst(W / 2, 120 + i * 64, '#f2c14e', 12, 120, 100); reset(); if (PERKS.every((q) => (perks[q[0]] || 0) >= q[6])) Hub.unlock('maxed'); }
  function shopTap(x, y) { if (y > H - 74 && y < H - 26) { shop = false; Hub.sound.play('click'); return; } const i = Math.floor((y - 96) / 64); if (i >= 0 && i < PERKS.length && x > 20 && x < W - 20 && y - 96 - i * 64 < 62) buy(i); /* [w27] chạm cả hàng để mua */ }
  const live = () => (cfg.live ? cfg.live(g) : g && typeof g.score === 'number' ? g.score : null);
  const api = { P, get W() { return W; }, get H() { return H; }, held: null, get state() { return state; }, get mode() { return mode; }, get t() { return t; }, sound: Hub.sound,
    shake(v) { if (!Hub.reducedMotion) shake = Math.max(shake, v); },
    perk: (id) => perks[id] || 0,
    start, end(score, o = {}) { if (state === 'over') return; state = 'over'; Hub.sound.play(o.won ? 'win' : 'lose');
      if (PERKS) { const got = Math.max(0, Math.floor((cfg.coins ? cfg.coins(score, g) : score / (cfg.coinDiv || 10)) * (1 + 0.2 * (perks.coinx || 0)))); coins += got; Hub.set('coins', coins); const afford = PERKS.some((pk) => (perks[pk[0]] || 0) < pk[6] && coins >= cost(pk)); o = Object.assign({}, o, { lines: (o.lines || []).concat(['🪙 +' + got + T(' xu · tổng ', ' coins · total ') + coins + (afford ? T(' · đủ xu mua nâng cấp!', ' · an upgrade is affordable!') : '')]) }); }
      if (o.next === true) o = Object.assign({}, o, { next: () => { reset(); start(); } }); // [w19] game nhiều màn: nút "Màn tiếp" vào thẳng màn kế
      Hub.gameOver(Object.assign({ score, mode: MODES ? mode : undefined, delay: 900 }, o)); } };
  function reset() { if (FL) FL.setLock(false); g = cfg.init(mode, api); state = 'ready'; P.clear(); shake = 0; best0 = +Hub.best(MODES ? mode : undefined) || 0; nbT = 0; nbDone = false; }
  function start() { if (state !== 'ready') return; state = 'run'; if (FL) FL.lock = true; Hub.started(); if (cfg.onStart) cfg.onStart(g, api); }
  (FL ? FL.pointer : (h) => pointer(C.cv, W, H, h))({
    down(x, y, e) { if (Hub.paused || state === 'over') return; if (state === 'ready' && PERKS) { if (shop) return shopTap(x, y); if (inR(x, y, SHOPB)) { shop = true; Hub.sound.play('click'); return; } }
      if (state === 'ready') { start(); if (cfg.startOnTap !== false) return; } if (cfg.down) cfg.down(x, y, g, api, e); },
    move(x, y, d, e) { if (cfg.move && !Hub.paused) cfg.move(x, y, d, g, api, e); },
    up(x, y, e) { if (cfg.up && state === 'run' && !Hub.paused) cfg.up(x, y, g, api, e); }
  });
  api.held = keys((c, e) => { if (Hub.paused || state === 'over') return;
    if (state === 'ready' && PERKS) { if (shop) { if (c === 'Escape' || c === 'Enter' || c === 'KeyB') shop = false; const i = c.startsWith('Digit') ? +c.slice(5) - 1 : -1; if (i >= 0) buy(i); return; } if (c === 'KeyB') { shop = true; return; } } if (state === 'ready' && (c === 'Space' || c === 'Enter' || (cfg.startKeys || []).includes(c))) { start(); if (cfg.startOnTap !== false) return; } if (state === 'run' && cfg.key) cfg.key(c, g, api, e); });
  if (MODES) seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
  Hub.on('restart', reset);
  Hub.loop((dt) => { t += dt; P.update(dt); shake = Math.max(0, shake - dt * 30); if (state === 'run') { cfg.update(dt, g, api); const v = live(); if (!nbDone && best0 > 0 && v != null && v > best0) { nbDone = true; nbT = 1.8; Hub.sound.play('bonus'); P.burst(W / 2, cfg.nbY ?? H * 0.3, '#f2c14e', 16, 160, 120); } } else if (cfg.idle) cfg.idle(dt, g, api); nbT = Math.max(0, nbT - dt); },
    () => { const ctx = C.ctx; if (FL) FL.begin(); ctx.save(); if (shake) ctx.translate(rand(-shake, shake), rand(-shake, shake)); cfg.draw(ctx, g, api); P.draw(ctx); ctx.restore();
      if (nbT > 0 && state === 'run') { const a = Math.min(1, nbT * 2), sc = 1 + Math.max(0, nbT - 1.5) * 1.2; ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, cfg.nbY ?? H * 0.3); ctx.scale(sc, sc); panel(ctx, -78, -17, 156, 30, 15, 'rgba(242,193,78,.95)'); star(ctx, -60, -2, 8, '#fff'); text(ctx, T('KỶ LỤC MỚI!', 'NEW BEST!'), 8, 4, 14, '#5a3e00', 'center', 900); ctx.restore(); }
      if (state === 'ready') { const bv = best0 > 0 ? T('Kỷ lục: ', 'Best: ') + (cfg.fmt ? cfg.fmt(best0) : fmt(best0)) : ''; const card = prompt(ctx, W, H, cfg.title ? cfg.title(mode) : T('Chạm để bắt đầu', 'Tap to start'), cfg.sub ? cfg.sub(mode) : '', { best: bv });
        if (PERKS) { SHOPB[1] = Math.min(H - 56, card.y + card.h + 14); drawShopBtn(ctx); if (shop) drawShop(ctx); } } }, cfg.hz || 120).start();
  function drawShopBtn(ctx) { const [x, y, w, h] = SHOPB, can = PERKS.some((pk) => (perks[pk[0]] || 0) < pk[6] && coins >= cost(pk));
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4; const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#ffd866'); gr.addColorStop(1, '#f2b53a'); panel(ctx, x, y, w, h, h / 2, gr); ctx.restore();
    ctx.font = '900 14px ' + FONT; const lab = T('Nâng cấp', 'Upgrades'), cs = String(coins), lw = ctx.measureText(lab).width, nw = ctx.measureText(cs).width, tot = lw + 34 + nw, x0 = W / 2 - tot / 2;
    text(ctx, lab, x0, y + 28, 14, '#4a3300', 'left', 900); coin(ctx, x0 + lw + 17, y + h / 2, 8); text(ctx, cs, x0 + lw + 30, y + 28, 14, '#4a3300', 'left', 900);
    if (can) { const p = 1 + Math.sin(t * 6) * 0.15; ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x + w - 8, y + 6, 6 * p, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); } }
  function drawShop(ctx) { ctx.fillStyle = 'rgba(53,45,92,.6)'; ctx.fillRect(0, 0, W, H); panel(ctx, 12, 40, W - 24, H - 70, 20, '#fcf8f5');
    text(ctx, T('Nâng cấp vĩnh viễn', 'Permanent upgrades'), W / 2, 70, 18, '#352d5c', 'center', 900); ctx.font = '900 13px ' + FONT; const cw0 = ctx.measureText(String(coins)).width; coin(ctx, W / 2 - cw0 / 2 - 9, 86, 6.5); text(ctx, String(coins), W / 2 + 6, 90, 13, '#b07d12', 'center', 900);
    PERKS.forEach((pk, i) => { const y = 100 + i * 64, lv = perks[pk[0]] || 0, max = lv >= pk[6], c = cost(pk); panel(ctx, 24, y, W - 48, 58, 14, '#fff');
      ctx.fillStyle = max ? '#e3f5ea' : '#efe9ff'; ctx.beginPath(); ctx.arc(46, y + 29, 19, 0, 7); ctx.fill(); text(ctx, pk[1], 46, y + 37, 21, '#000', 'center', 400); text(ctx, T(pk[2], pk[3]), 70, y + 24, 14, '#352d5c', 'left', 900); { const ds = T(pk[4], pk[5]); ctx.font = '700 10.5px ' + FONT; const fs = Math.min(10.5, 10.5 * (W - 196) / Math.max(1, ctx.measureText(ds).width)); text(ctx, ds, 70, y + 41, fs, '#655e85', 'left', 700); }
      for (let k = 0; k < pk[6]; k++) { ctx.fillStyle = k < lv ? '#6c58bf' : '#e3dcef'; ctx.beginPath(); ctx.roundRect(70 + k * 15, y + 46, 12, 5, 2.5); ctx.fill(); }
      panel(ctx, W - 116, y + 9, 84, 40, 20, max ? '#e3dcef' : coins >= c ? '#3fb47a' : '#c9c3dd'); if (max) text(ctx, T('Tối đa', 'Max'), W - 74, y + 34, 12.5, '#8a83a8', 'center', 900); else { ctx.font = '900 12.5px ' + FONT; const nw = ctx.measureText(String(c)).width; coin(ctx, W - 74 - nw / 2 - 6, y + 29, 6); text(ctx, String(c), W - 74 + 7, y + 34, 12.5, '#fff', 'center', 900); } });
    panel(ctx, W / 2 - 70, H - 74, 140, 44, 22, '#6c58bf'); text(ctx, T('Xong', 'Done'), W / 2, H - 46, 15, '#fff', 'center', 900); }
  laid = true; relayout();
  reset();
  // [w25] Đua online (Hub.race): chọn chế độ, dựng ván theo hạt giống chung, bắt đầu ngay sau đếm ngược, điểm trực tiếp
  if (Hub.race) Hub.race.adapt({ modes: MODES, mode: () => mode, setMode: (m) => { const b = document.querySelector('#seg [data-m="' + m + '"]'); if (b) b.click(); },
    load: (c) => { if (MODES && c.mode != null && c.mode !== mode) { const b = document.querySelector('#seg [data-m="' + c.mode + '"]'); if (b) b.click(); } shop = false; reset(); },
    start: () => { shop = false; start(); }, score: () => (g && state !== 'ready' ? (cfg.live ? cfg.live(g) : cfg.score ? cfg.score(g) : g.total != null ? g.total : g.score || 0) : 0), fmt: (v) => (cfg.fmt ? cfg.fmt(v) : fmt(v)) });
  window.__t = { get g() { return g; }, get coins() { return coins; }, set coins(v) { coins = v; }, buy, get shop() { return shop; }, get state() { return state; }, get mode() { return mode; }, start, api, reset, setMode(m) { mode = m; reset(); } };
  return api;
}
