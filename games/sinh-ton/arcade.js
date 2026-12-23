// Khung game arcade 1 người: trạng thái chờ → chơi → hết, chế độ (tùy chọn), hạt hiệu ứng, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, prompt, seg, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI } from './kit.js';
import { fluidView } from './view.js';
export { Hub, T, $, text, panel, prompt, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI };
/* cfg: { W, H, modes?: [[id, vi, en]], init(mode, api) -> g, update(dt, g, api), draw(ctx, g, api), idle?(dt, g, api),
          down?(x, y, g, api), move?(x, y, isDown, g, api), up?(x, y, g, api), key?(code, g, api), title?, sub?(mode), startOnTap? (mặc định true: chạm đầu chỉ để bắt đầu), hz? } */
export function arcade(cfg) {
  let W = cfg.W, H = cfg.H, laid = false; const P = particles();
  // [w20] cfg.fluid = { minH, maxW, maxH, flatAt? }: sân co giãn theo màn (view.js) – game nhận cỡ mới qua cfg.layout(W, H) trước init()
  const FL = cfg.fluid ? fluidView(Object.assign({ W, H }, cfg.fluid, { onSize(w, h) { W = w; H = h; if (laid) { relayout(); if (state === 'ready') reset(); } } })) : null;
  const C = FL ? { cv: FL.cv, get ctx() { return FL.ctx; } } : canvas(W, H);
  const MODES = cfg.modes || null;
  let mode = MODES ? Hub.get('mode', cfg.defMode || MODES[0][0]) : 'normal'; if (MODES && !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let g, state = 'ready', t = 0, shake = 0, shop = false;
  // Tiến trình lâu dài: xu tích lũy qua các ván + nâng cấp vĩnh viễn (cfg.perks)
  const PERKS = cfg.perks || null; let coins = Hub.get('coins', 0), perks = Hub.get('perks', {});
  const cost = (pk) => Math.round(pk[7] * Math.pow((perks[pk[0]] || 0) + 1, 1.55));
  const SHOPB = [W / 2 - 80, H / 2 + 62, 160, 48];
  function relayout() { const S = [W / 2 - 80, H / 2 + 62, 160, 48]; for (let i = 0; i < 4; i++) SHOPB[i] = S[i]; if (cfg.layout) cfg.layout(W, H); }
  const inR = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
  function buy(i) { const pk = PERKS[i]; if (!pk) return; const lv = perks[pk[0]] || 0; if (lv >= pk[6]) return; const c = cost(pk); if (coins < c) { Hub.sound.play('error'); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); return; }
    coins -= c; perks[pk[0]] = lv + 1; Hub.set('coins', coins); Hub.set('perks', perks); Hub.sound.play('unlock'); P.burst(W / 2, 120 + i * 64, '#f2c14e', 12, 120, 100); reset(); if (PERKS.every((q) => (perks[q[0]] || 0) >= q[6])) Hub.unlock('maxed'); }
  function shopTap(x, y) { if (y > H - 74 && y < H - 26) { shop = false; Hub.sound.play('click'); return; } const i = Math.floor((y - 96) / 64); if (i >= 0 && i < PERKS.length && x > 20 && x < W - 20 && y - 96 - i * 64 < 62) buy(i); /* [w27] chạm cả hàng để mua */ }
  const api = { P, get W() { return W; }, get H() { return H; }, held: null, get state() { return state; }, get mode() { return mode; }, get t() { return t; }, sound: Hub.sound,
    shake(v) { if (!Hub.reducedMotion) shake = Math.max(shake, v); },
    perk: (id) => perks[id] || 0,
    start, end(score, o = {}) { if (state === 'over') return; state = 'over'; Hub.sound.play(o.won ? 'win' : 'lose');
      if (PERKS) { const got = Math.max(0, Math.floor(cfg.coins ? cfg.coins(score, g) : score / (cfg.coinDiv || 10))); coins += got; Hub.set('coins', coins); o = Object.assign({}, o, { lines: (o.lines || []).concat([T('🪙 +', '🪙 +') + got + T(' xu · tổng ', ' coins · total ') + coins + T(' (mua nâng cấp ở màn chờ)', ' (spend them on upgrades)')]) }); }
      if (o.next === true) o = Object.assign({}, o, { next: () => { reset(); start(); } }); // [w19] game nhiều màn: nút "Màn tiếp" vào thẳng màn kế
      Hub.gameOver(Object.assign({ score, mode: MODES ? mode : undefined, delay: 900 }, o)); } };
  function reset() { if (FL) FL.setLock(false); g = cfg.init(mode, api); state = 'ready'; P.clear(); shake = 0; }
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
  Hub.loop((dt) => { t += dt; P.update(dt); shake = Math.max(0, shake - dt * 30); if (state === 'run') cfg.update(dt, g, api); else if (cfg.idle) cfg.idle(dt, g, api); },
    () => { const ctx = C.ctx; if (FL) FL.begin(); ctx.save(); if (shake) ctx.translate(rand(-shake, shake), rand(-shake, shake)); cfg.draw(ctx, g, api); P.draw(ctx); ctx.restore();
      if (state === 'ready') { drawReady(ctx); if (PERKS && shop) drawShop(ctx); } }, cfg.hz || 120).start();
  // Màn chờ: tên game, kỷ lục, hướng dẫn tự xuống dòng, nút Chơi nhấp nháy nhẹ, nút Nâng cấp (chấm đỏ khi đủ xu mua)
  const COARSE = matchMedia('(pointer: coarse)').matches;
  const NAME = (document.title || '').trim();
  function wrap(ctx, s, maxW, size, weight) { ctx.font = weight + ' ' + size + 'px ' + FONT; const out = []; let line = ''; for (const w of String(s).split(' ')) { const tl = line ? line + ' ' + w : w; if (ctx.measureText(tl).width > maxW && line) { out.push(line); line = w; } else line = tl; } if (line) out.push(line); return out; }
  function coinIcon(ctx, x, y, r) { ctx.fillStyle = '#d99a1e'; ctx.beginPath(); ctx.arc(x, y + r * 0.12, r, 0, 7); ctx.fill(); ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = Math.max(1, r * 0.18); ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.stroke(); }
  function trophy(ctx, x, y, s) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y - s); ctx.quadraticCurveTo(x + s, y + s * 0.5, x, y + s * 0.55); ctx.quadraticCurveTo(x - s, y + s * 0.5, x - s, y - s); ctx.fill(); ctx.fillRect(x - s * 0.18, y + s * 0.5, s * 0.36, s * 0.45); ctx.fillRect(x - s * 0.55, y + s * 0.9, s * 1.1, s * 0.25); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = s * 0.22; ctx.beginPath(); ctx.arc(x - s, y - s * 0.45, s * 0.38, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(x + s, y - s * 0.45, s * 0.38, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke(); }
  const canBuy = () => PERKS && PERKS.some((pk) => (perks[pk[0]] || 0) < pk[6] && coins >= cost(pk));
  function drawReady(ctx) {
    const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(36,28,72,.30)'); gr.addColorStop(1, 'rgba(36,28,72,.62)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    const title = cfg.title ? cfg.title(mode) : T('Chạm để bắt đầu', 'Tap to start'), subL = wrap(ctx, cfg.sub ? cfg.sub(mode) : '', W - 92, 12.5, 700).slice(0, 4);
    const best = Hub.best(MODES ? mode : undefined), cw = W - 52, ch = 162 + subL.length * 17, cx = 26, cy = Math.min(H / 2 - 40, SHOPB[1] - 18) - ch + 70;
    ctx.save(); ctx.shadowColor = 'rgba(20,14,50,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; panel(ctx, cx, cy, cw, ch, 22, '#fffdfb'); ctx.restore();
    const hg = ctx.createLinearGradient(cx, cy, cx + cw, cy); hg.addColorStop(0, '#7b68c8'); hg.addColorStop(1, '#a35bc4'); ctx.save(); ctx.beginPath(); ctx.roundRect(cx, cy, cw, 46, [22, 22, 0, 0]); ctx.fillStyle = hg; ctx.fill(); ctx.restore();
    text(ctx, NAME, W / 2, cy + 30, NAME.length > 16 ? 18 : 21, '#fff', 'center', 900);
    let y = cy + 72; if (best != null && best > 0) { trophy(ctx, W / 2 - 62, y - 7, 7); text(ctx, T('Kỷ lục: ', 'Best: ') + (cfg.bestFmt ? cfg.bestFmt(best, mode) : fmt(best)), W / 2 - 48, y - 1, 13, '#8a6a12', 'left', 900); } else text(ctx, T('Ván đầu tiên – chúc may mắn!', 'First run – good luck!'), W / 2, y - 1, 13, '#8a6a12', 'center', 800);
    y += 22; subL.forEach((l, i) => text(ctx, l, W / 2, y + i * 17, 12.5, '#655e85', 'center', 700)); y += subL.length * 17 + 6;
    const pul = Hub.reducedMotion ? 0 : Math.sin(t * 4) * 2.5, bw = 190 + pul * 2, bh = 44; ctx.save(); ctx.shadowColor = 'rgba(232,83,111,.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4; panel(ctx, W / 2 - bw / 2, y, bw, bh, 22, '#e8536f'); ctx.restore();
    const lab = title === T('Chạm để bắt đầu', 'Tap to start') ? T('Chạm để chơi', 'Tap to play') : title, fs = lab.length > 18 ? 13 : 16; ctx.font = '900 ' + fs + 'px ' + FONT; const lw = ctx.measureText(lab).width, tx = W / 2 - (lw + 20) / 2;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(tx, y + 15); ctx.lineTo(tx + 11, y + 22); ctx.lineTo(tx, y + 29); ctx.fill(); text(ctx, lab, tx + 20, y + 22 + fs * 0.36, fs, '#fff', 'left', 900);
    if (PERKS) { const [bx, by, bw2, bh2] = SHOPB; ctx.save(); ctx.shadowColor = 'rgba(20,14,50,.3)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3; panel(ctx, bx - 10, by, bw2 + 20, bh2, 21, '#fff6da'); ctx.restore(); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(bx - 8.75, by + 1.25, bw2 + 17.5, bh2 - 2.5, 20); ctx.stroke();
      text(ctx, T('Nâng cấp', 'Upgrades'), bx + 14, by + 27, 14, '#352d5c', 'left', 900); coinIcon(ctx, bx + bw2 - 46, by + 21, 8); text(ctx, fmt(coins), bx + bw2 - 34, by + 26, 13.5, '#8a6a12', 'left', 900);
      if (canBuy()) { const s2 = 1 + (Hub.reducedMotion ? 0 : Math.max(0, Math.sin(t * 6)) * 0.15); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(bx + bw2 + 6, by + 3, 8 * s2, 0, 7); ctx.fill(); text(ctx, '!', bx + bw2 + 6, by + 8, 11, '#fff', 'center', 900); }
      text(ctx, T('Phím B · mua nâng cấp vĩnh viễn bằng xu', 'Key B · spend coins on permanent upgrades'), W / 2, by + bh2 + 18, 10.5, 'rgba(255,255,255,.85)', 'center', 700); } }
  function drawShop(ctx) { ctx.fillStyle = 'rgba(30,24,60,.7)'; ctx.fillRect(0, 0, W, H); const top = 40; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 22; panel(ctx, 12, top, W - 24, H - 70, 20, '#fcf8f5'); ctx.restore();
    const hg = ctx.createLinearGradient(12, 0, W - 12, 0); hg.addColorStop(0, '#f2c14e'); hg.addColorStop(1, '#f29c3c'); ctx.save(); ctx.beginPath(); ctx.roundRect(12, top, W - 24, 52, [20, 20, 0, 0]); ctx.fillStyle = hg; ctx.fill(); ctx.restore();
    text(ctx, T('Nâng cấp vĩnh viễn', 'Permanent upgrades'), 32, top + 33, 17, '#352d5c', 'left', 900); coinIcon(ctx, W - 92, top + 26, 9); text(ctx, fmt(coins), W - 78, top + 31, 15, '#352d5c', 'left', 900);
    PERKS.forEach((pk, i) => { const y = 100 + i * 64, lv = perks[pk[0]] || 0, max = lv >= pk[6], c = cost(pk), ok = !max && coins >= c; panel(ctx, 24, y, W - 48, 58, 14, '#fff'); if (ok) { ctx.strokeStyle = 'rgba(63,180,122,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(25, y + 1, W - 50, 56, 13); ctx.stroke(); }
      ctx.fillStyle = max ? '#efe9fb' : '#f4efff'; ctx.beginPath(); ctx.arc(46, y + 29, 17, 0, 7); ctx.fill(); text(ctx, pk[1], 46, y + 37, 20, '#000', 'center', 400); text(ctx, T(pk[2], pk[3]), 72, y + 24, 14, '#352d5c', 'left', 900); text(ctx, T(pk[4], pk[5]), 72, y + 41, 10.5, '#655e85', 'left', 700);
      const pw = Math.min(12, 110 / pk[6]); for (let k = 0; k < pk[6]; k++) { ctx.fillStyle = k < lv ? '#6c58bf' : '#e3dcef'; ctx.beginPath(); ctx.roundRect(72 + k * pw, y + 47, pw - 3, 5, 2); ctx.fill(); }
      panel(ctx, W - 116, y + 9, 84, 40, 20, max ? '#e3dcef' : ok ? '#3fb47a' : '#c9c3dd'); if (max) text(ctx, T('Tối đa', 'Max'), W - 74, y + 34, 12.5, '#8a83a8', 'center', 900); else { coinIcon(ctx, W - 98, y + 29, 6.5); text(ctx, fmt(c), W - 66, y + 34, 12.5, '#fff', 'center', 900); }
      if (!COARSE) text(ctx, String(i + 1), W - 24 - 6, y + 12, 9, '#b5aed0', 'right', 900); });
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
