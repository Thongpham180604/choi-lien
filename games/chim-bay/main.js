// Bông Bay Lượn – chạm để vỗ cánh, bay qua khe giữa các cột tre. Càng xa càng nhanh.
import { Hub, T, $, canvas, pointer, keys, particles, text, prompt, bong, seg, panel } from './kit.js';
const W = 360, H = 560, G = 1500, FLAP = -430, GAP0 = 170, PW = 62;
const C = canvas(W, H), P = particles();
let mode = Hub.get('mode', 'endless'), s, state, tg = 0, rnd;
// [w21] độ khó: Dễ (khe rộng, chậm, không cột trượt), Vô tận (thường), Khó (khe hẹp, nhanh, cột trượt từ điểm 3, cột sát nhau)
const DIFF = { easy: { gap: 40, sp: -25, mvFrom: 999, mvP: 0, dist: 30, min: 150 }, endless: { gap: 0, sp: 0, mvFrom: 25, mvP: 0.35, dist: 0, min: 120 }, daily: { gap: 0, sp: 0, mvFrom: 25, mvP: 0.35, dist: 0, min: 120 }, hard: { gap: -28, sp: 35, mvFrom: 3, mvP: 0.55, dist: -30, min: 104 } };
const D = () => DIFF[mode] || DIFF.endless;
// Ví xu và nhân vật mở khóa (lưu lâu dài)
const wallet = { get n() { return Hub.get('coins', 0); }, add(k) { Hub.set('coins', this.n + k); } };
const CHARS = [
  { id: 'bong', vi: 'Bông', en: 'Puff', price: 0, c: '#ffffff' },
  { id: 'dao', vi: 'Đào', en: 'Peach', price: 60, c: '#ffd0dc', hat: 'bow' },
  { id: 'chanh', vi: 'Chanh', en: 'Lime', price: 120, c: '#e6f7b0', hat: 'cap' },
  { id: 'bien', vi: 'Biển', en: 'Wave', price: 220, c: '#bfe6ff', hat: 'goggles' },
  { id: 'hoa', vi: 'Hoa', en: 'Bloom', price: 350, c: '#efe0ff', hat: 'flower' },
  { id: 'vua', vi: 'Vua Mây', en: 'Cloud King', price: 600, c: '#fff4c4', hat: 'crown' }
];
let ch = CHARS.find((k) => k.id === Hub.get('char', 'bong')) || CHARS[0];
// Vùng trời đổi theo điểm: ngày → hoàng hôn → đêm → tuyết
const BIOME = [
  { sky: ['#bfe6ff', '#fdf3e2'], hill: '#a8d8b8', pole: ['#6fbf73', '#58a85c', '#4f9a54'], ground: '#c8a878' },
  { sky: ['#f7a07c', '#fde4b8'], hill: '#d89a8a', pole: ['#c98d5a', '#b07646', '#9a663a'], ground: '#c29068' },
  { sky: ['#2b2640', '#6b5fa8'], hill: '#4a4363', pole: ['#6d62a3', '#5a4f8c', '#4c4278'], ground: '#5b5078' },
  { sky: ['#cfe3f5', '#f5f8ff'], hill: '#e6eef8', pole: ['#8cc4ef', '#6fa9d8', '#5d97c6'], ground: '#dfe8f2' }
];
const biome = () => BIOME[Math.floor(s.score / 20) % BIOME.length];
function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
function reset() { rnd = mode === 'daily' ? rng(Hub.daily.seed) : Math.random; s = { y: H / 2, vy: 0, pipes: [], score: 0, dist: 0, next: 260, rot: 0, coins: [], got: 0, passed: 0 }; state = 'ready'; P.clear(); }
function flap() {
  if (Hub.paused || state === 'over' || !shop.hidden) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  s.vy = FLAP; Hub.sound.tone(620, 0.06, 'triangle', 0.1); P.burst(110, s.y + 10, '#ffffff', 4, 60, 100);
}
function speed() { return 150 + D().sp + Math.min(mode === 'hard' ? 140 : 110, s.score * 2.2); }
function gap() { return Math.max(D().min, GAP0 + D().gap - s.score * 1.2); }
function die() {
  if (state === 'over') return; state = 'over'; Hub.vibrate(60); P.burst(110, s.y, '#7b68c8', 20);
  if (s.score >= 10) Hub.unlock('s10'); if (mode === 'hard' && s.score >= 30) Hub.unlock('hard30'); if (s.score >= 50) Hub.unlock('s50'); if (s.score >= 100) Hub.unlock('s100');
  if (mode === 'daily' && !Hub.daily.done()) { Hub.daily.complete({ score: s.score }); Hub.unlock('daily'); }
  const earned = s.got + Math.floor(s.passed / 5); wallet.add(earned); if (wallet.n >= 600) Hub.unlock('rich');
  const medal = s.score >= 80 ? T('🥇 Huy chương vàng', '🥇 Gold medal') : s.score >= 40 ? T('🥈 Huy chương bạc', '🥈 Silver medal') : s.score >= 15 ? T('🥉 Huy chương đồng', '🥉 Bronze medal') : T('Thử lại nào!', 'Try again!');
  Hub.gameOver({ score: s.score, mode, title: T('Bông va vào cột tre!', 'Bông bumped a pole!'), lines: [medal, '+' + earned + T(' xu (xu nhặt + 1 mỗi 5 cột) · tổng ', ' coins (pickups + 1 per 5 poles) · total ') + wallet.n], delay: 700 });
}
function update(dt) {
  tg += dt; P.update(dt);
  if (state === 'ready') { s.y = H / 2 + Math.sin(tg * 3) * 8; return; }
  if (state === 'over') { if (s.y < H - 60) { s.vy += G * dt; s.y += s.vy * dt; } return; }
  s.vy = Math.min(700, s.vy + G * dt); s.y += s.vy * dt; s.rot = Math.max(-0.5, Math.min(1.2, s.vy / 600));
  const v = speed(); s.dist += v * dt; s.next -= v * dt;
  if (s.next <= 0) { const g = gap(), y = 90 + rnd() * (H - 200 - g); s.pipes.push({ x: W + 10, y, g, done: false, mv: s.score > D().mvFrom && rnd() < D().mvP ? (rnd() < 0.5 ? 1 : -1) : 0 }); if (rnd() < 0.5) s.coins.push({ x: W + 10 + PW / 2, y: y + g / 2 }); s.next = 210 + D().dist + rnd() * 50; }
  for (const p of s.pipes) {
    p.x -= v * dt; if (p.mv) { p.y += p.mv * (mode === 'hard' ? 40 + Math.min(40, s.score) : 40) * dt; if (p.y < 70 || p.y + p.g > H - 110) p.mv *= -1; }
    if (!p.done && p.x + PW < 110) { p.done = true; s.score++; s.passed++; Hub.sound.tone(880, 0.05, 'square', 0.08); if (s.score % 20 === 0) { Hub.toast(T(['☀️ Ban ngày', '🌇 Hoàng hôn', '🌙 Trời đêm', '❄️ Mùa tuyết'][(s.score / 20) % 4], ['☀️ Daytime', '🌇 Sunset', '🌙 Night', '❄️ Snowfall'][(s.score / 20) % 4])); Hub.sound.play('bonus'); } }
    if (110 + 14 > p.x && 110 - 14 < p.x + PW && (s.y - 14 < p.y || s.y + 14 > p.y + p.g)) die();
  }
  for (const c of s.coins) { c.x -= v * dt; if (!c.got && Math.hypot(c.x - 110, c.y - s.y) < 22) { c.got = true; s.score += 2; s.got++; Hub.sound.play('eat'); P.text(c.x, c.y - 10, '+2', '#e8862a'); } }
  s.pipes = s.pipes.filter((p) => p.x > -PW - 10); s.coins = s.coins.filter((c) => c.x > -20 && !c.got);
  if (s.y > H - 74 || s.y < -30) die();
}
function render() {
  const ctx = C.ctx, B = biome(), night = B === BIOME[2];
  const g = B.grad || (B.grad = (() => { const q = ctx.createLinearGradient(0, 0, 0, H); q.addColorStop(0, B.sky[0]); q.addColorStop(1, B.sky[1]); return q; })()); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.7)'; const off = (s.dist * 0.2) % 200;
  for (let i = -1; i < 3; i++) { const x = i * 200 - off + 40, y = 80 + (i & 1) * 60; ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.arc(x + 26, y - 8, 26, 0, 7); ctx.arc(x + 54, y, 20, 0, 7); ctx.fill(); }
  if (night) { ctx.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 30; i++) ctx.fillRect((i * 97 - s.dist * 0.05) % W + (i * 97 - s.dist * 0.05 < 0 ? W : 0), (i * 53) % (H - 200), 2, 2); }
  if (B === BIOME[3]) { ctx.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 40; i++) { const fx = (i * 61 + Math.sin(tg + i) * 12 - s.dist * 0.3) % W, fy = (i * 37 + tg * (30 + i % 5 * 8)) % H; ctx.beginPath(); ctx.arc(fx < 0 ? fx + W : fx, fy, 1.5 + (i % 3) * 0.6, 0, 7); ctx.fill(); } }
  ctx.fillStyle = B.hill; const o2 = (s.dist * 0.45) % 140; ctx.beginPath(); ctx.moveTo(0, H - 74); for (let x = -o2; x < W + 140; x += 140) { ctx.quadraticCurveTo(x + 35, H - 150, x + 70, H - 110); ctx.quadraticCurveTo(x + 105, H - 70, x + 140, H - 100); } ctx.lineTo(W, H - 74); ctx.fill();
  for (const p of s.pipes) { for (const [y0, y1] of [[0, p.y], [p.y + p.g, H - 74]]) { ctx.fillStyle = B.pole[0]; ctx.fillRect(p.x, y0, PW, y1 - y0); ctx.fillStyle = B.pole[1]; for (let y = y0 + 30; y < y1; y += 46) ctx.fillRect(p.x, y, PW, 5); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(p.x + 8, y0, 8, y1 - y0); } ctx.fillStyle = B.pole[2]; ctx.fillRect(p.x - 5, p.y - 14, PW + 10, 14); ctx.fillRect(p.x - 5, p.y + p.g, PW + 10, 14); }
  for (const c of s.coins) { const cw = 8 * Math.abs(Math.cos(tg * 4)) + 2; ctx.fillStyle = '#c98f1e'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 1.5, cw, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.ellipse(c.x, c.y, cw, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.beginPath(); ctx.ellipse(c.x - cw * 0.3, c.y - 3, cw * 0.25, 3, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = B.ground; ctx.fillRect(0, H - 74, W, 74); ctx.fillStyle = '#8fd3a6'; ctx.fillRect(0, H - 74, W, 12); ctx.fillStyle = 'rgba(0,0,0,.08)'; const o3 = s.dist % 30; for (let x = -o3; x < W; x += 30) ctx.fillRect(x, H - 56, 14, 4);
  const wing = Math.sin(tg * (state === 'run' ? 30 : 10)) * 0.6;
  ctx.save(); ctx.translate(110, s.y); ctx.rotate(s.rot); ctx.fillStyle = '#fde3a0'; ctx.beginPath(); ctx.ellipse(-12, 2, 12, 6, -0.6 + wing, 0, 7); ctx.fill(); ctx.restore();
  bong(ctx, 110, s.y, 15, { rot: s.rot * 0.6, c: ch.c }); hat(ctx, 110, s.y, 15, s.rot * 0.6, ch.hat);
  panel(ctx, 10, H - 40, 74, 26, 13, 'rgba(255,255,255,.85)'); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(24, H - 27, 7, 0, 7); ctx.fill(); text(ctx, String(wallet.n + s.got), 36, H - 22, 13, '#352d5c', 'left', 900);
  P.draw(ctx);
  ctx.save(); ctx.font = '900 46px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(53,45,92,.55)'; ctx.strokeText(String(s.score), W / 2, 72); ctx.fillStyle = '#fff'; ctx.fillText(String(s.score), W / 2, 72); ctx.restore();
  if (state === 'ready') prompt(ctx, W, H, T('Chạm để bay', 'Tap to fly'), T('Kỷ lục: ', 'Best: ') + (Hub.best(mode) || 0) + ' · ' + T('Huy chương: 15 · 40 · 80', 'Medals: 15 · 40 · 80'));
}
// Mũ/phụ kiện của nhân vật
function hat(ctx, x, y, r, rot, kind) {
  if (!kind) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (kind === 'bow') { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.85); ctx.lineTo(-r * 0.85, -r * 1.25); ctx.lineTo(-r * 0.8, -r * 0.55); ctx.closePath(); ctx.moveTo(-r * 0.2, -r * 0.85); ctx.lineTo(r * 0.35, -r * 1.3); ctx.lineTo(r * 0.4, -r * 0.6); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.85, r * 0.18, 0, 7); ctx.fill(); }
  if (kind === 'cap') { ctx.fillStyle = '#4a8fe0'; ctx.beginPath(); ctx.arc(0, -r * 0.45, r * 0.78, Math.PI, 0); ctx.fill(); ctx.fillRect(0, -r * 0.5, r * 1.25, r * 0.22); }
  if (kind === 'goggles') { ctx.strokeStyle = '#352d5c'; ctx.lineWidth = r * 0.14; ctx.beginPath(); ctx.moveTo(-r, -r * 0.1); ctx.lineTo(r, -r * 0.1); ctx.stroke(); ctx.fillStyle = 'rgba(90,216,208,.85)'; ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.08, r * 0.27, 0, 7); ctx.arc(r * 0.36, -r * 0.08, r * 0.27, 0, 7); ctx.fill(); ctx.stroke(); }
  if (kind === 'flower') { ctx.fillStyle = '#f6a6c5'; for (let k = 0; k < 5; k++) { const a = k * 1.2566; ctx.beginPath(); ctx.arc(-r * 0.45 + Math.cos(a) * r * 0.28, -r * 0.8 + Math.sin(a) * r * 0.28, r * 0.2, 0, 7); ctx.fill(); } ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(-r * 0.45, -r * 0.8, r * 0.16, 0, 7); ctx.fill(); }
  if (kind === 'crown') { ctx.fillStyle = '#f2c14e'; ctx.strokeStyle = '#c9962a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.75); ctx.lineTo(-r * 0.7, -r * 1.35); ctx.lineTo(-r * 0.3, -r * 1.0); ctx.lineTo(0, -r * 1.5); ctx.lineTo(r * 0.3, -r * 1.0); ctx.lineTo(r * 0.7, -r * 1.35); ctx.lineTo(r * 0.6, -r * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(0, -r * 0.95, r * 0.12, 0, 7); ctx.fill(); }
  ctx.restore();
}
pointer(C.cv, W, H, { down: flap });
keys((c) => { if (['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(c)) flap(); });
seg([['easy', 'Dễ', 'Easy'], ['endless', 'Vừa', 'Normal'], ['hard', 'Khó', 'Hard'], ['daily', 'Hôm nay', 'Today']], mode, (m) => { if (state === 'run') return; mode = m; Hub.set('mode', m); reset(); });
// Cửa hàng nhân vật
const shop = $('shop'), owned = () => Hub.get('owned', ['bong']);
$('shopb').onclick = () => { if (state !== 'run') openShop(); };
function openShop() {
  const own = owned();
  shop.innerHTML = '<div class="sbox" role="dialog" aria-label="' + T('Nhân vật', 'Characters') + '"><h3>' + T('Nhân vật', 'Characters') + ' <span class="sc">● ' + wallet.n + '</span></h3><div class="sl">' +
    CHARS.map((k) => { const has = own.includes(k.id), on = ch.id === k.id; return '<button data-k="' + k.id + '" class="' + (on ? 'on' : '') + '" ' + (!has && wallet.n < k.price ? 'disabled' : '') + '><canvas width="64" height="64" data-c="' + k.id + '"></canvas><b>' + T(k.vi, k.en) + '</b><small>' + (on ? T('Đang bay', 'Flying') : has ? T('Chọn', 'Use') : '● ' + k.price) + '</small></button>'; }).join('') +
    '</div><p>' + T('Nhặt xu khi bay (mỗi xu +1), cứ 5 cột vượt qua thêm 1 xu.', 'Grab coins while flying (+1 each), plus 1 coin per 5 poles passed.') + '</p><button class="close" data-x>' + T('Xong', 'Done') + '</button></div>';
  shop.querySelectorAll('canvas[data-c]').forEach((cv) => { const k = CHARS.find((x) => x.id === cv.dataset.c), c = cv.getContext('2d'); c.scale(2, 2); bong(c, 16, 18, 10, { c: k.c }); hat(c, 16, 18, 10, 0, k.hat); });
  shop.hidden = false;
}
shop.onclick = (e) => {
  if (e.target === shop || e.target.closest('[data-x]')) { shop.hidden = true; return; }
  const b = e.target.closest('[data-k]'); if (!b || b.disabled) return;
  const k = CHARS.find((x) => x.id === b.dataset.k), own = owned();
  if (!own.includes(k.id)) { if (wallet.n < k.price) return; wallet.add(-k.price); own.push(k.id); Hub.set('owned', own); Hub.sound.play('bonus'); Hub.unlock('friend'); } else Hub.sound.play('click');
  ch = k; Hub.set('char', k.id); openShop();
};
function shopLabel() { $('shopb').textContent = T('Nhân vật', 'Characters'); }
Hub.on('settings', shopLabel); shopLabel();
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get s() { return s; }, get state() { return state; }, flap };
