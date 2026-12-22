// Xếp Tháp Cao – chạm để thả tầng đang trượt; phần thừa rơi mất. Đặt khít liên tiếp để tầng nở rộng lại.
// Có hai chế độ: Vô tận và Thử thách (40 màn có luật riêng, chấm sao), xu tích lũy để mở kiểu gạch mới.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, clamp } from './kit.js';
const W = 360, H = 600, BH = 26, DEPTH = 9, GROUND = H - 80, C = canvas(W, H, [1100, 820]), P = particles();
let st, state, tg = 0, cam = 0, shake = 0, rings = [], zoneShown = 0;
let mode = Hub.get('mode', 'endless'), lv = Hub.get('lv', 0);
const wallet = { get coins() { return Hub.get('coins', 0); }, add(n) { Hub.set('coins', this.coins + n); } };
const stars = () => Hub.get('stars', {});

// ---------- Kiểu gạch ----------
const SKINS = [
  { id: 'pastel', vi: 'Kẹo bông', en: 'Pastel', price: 0, col: (i) => 'hsl(' + ((i * 11 + 260) % 360) + ',62%,72%)' },
  { id: 'go', vi: 'Gỗ mộc', en: 'Timber', price: 150, col: (i) => ['#c98d5a', '#b97a48', '#d9a06c', '#a96c3c'][i % 4], grain: true },
  { id: 'gach', vi: 'Gạch đỏ', en: 'Brick', price: 300, col: (i) => ['#d0674f', '#c25b44', '#db7860'][i % 3], brick: true },
  { id: 'ngoc', vi: 'Ngọc biển', en: 'Sea glass', price: 500, col: (i) => 'hsl(' + (170 + Math.sin(i * 0.4) * 25) + ',58%,' + (58 + (i % 3) * 5) + '%)', gloss: true },
  { id: 'neon', vi: 'Đèn neon', en: 'Neon', price: 900, col: (i) => 'hsl(' + ((i * 37) % 360) + ',95%,62%)', neon: true },
  { id: 'vang', vi: 'Vàng ròng', en: 'Gold', price: 1600, col: (i) => ['#f2c14e', '#e8b33a', '#f6cf6a'][i % 3], gloss: true }
];
const owned = () => Hub.get('owned', ['pastel']);
let skin = SKINS.find((k) => k.id === Hub.get('skin', 'pastel')) || SKINS[0];

// ---------- Màn thử thách ----------
// Luật: fast (nhanh), narrow (khởi đầu hẹp), nogrow (đặt khít không nở), wind (tốc độ dao động), swing (trượt theo nhịp sóng), tiny (khởi đầu rất hẹp)
const RULES = ['', 'narrow', 'fast', 'wind', 'nogrow', 'swing', 'tiny'];
export function levelSpec(n) {
  const tier = Math.floor(n / 6), r = RULES[n % RULES.length];
  return {
    n, rule: r,
    target: 10 + Math.floor(n * 1.6),
    w: r === 'tiny' ? 110 : r === 'narrow' ? 150 : Math.max(150, 200 - tier * 6),
    sp: 140 + tier * 16 + (r === 'fast' ? 70 : 0),
    perf: 3 + Math.floor(n / 5) // số lần đặt khít cần cho 3 sao
  };
}
const RULE_TXT = { '': ['Cơ bản', 'Basic'], narrow: ['Móng hẹp', 'Narrow base'], fast: ['Tốc độ cao', 'High speed'], wind: ['Gió giật', 'Gusts'], nogrow: ['Không nở lại', 'No regrowth'], swing: ['Lắc lư', 'Swinging'], tiny: ['Móng tí hon', 'Tiny base'] };
const ZONES = [[0, 'Mặt đất', 'Ground'], [15, 'Tầng mây', 'Cloud layer'], [35, 'Hoàng hôn', 'Sunset'], [60, 'Bầu trời đêm', 'Night sky'], [90, 'Ngoài không gian', 'Outer space']];
const SKY = [['#bfe6ff', '#fdf3e2'], ['#9fd2f5', '#e9f4ff'], ['#f59b7b', '#fde2b0'], ['#2b2650', '#6b5fa8'], ['#07061a', '#241d4a']];

function spec() { return mode === 'levels' ? levelSpec(lv) : { rule: '', w: 200, sp: 150, target: 0 }; }
function reset() {
  const sp = spec();
  st = { tower: [{ x: (W - sp.w) / 2, w: sp.w }], cur: null, falls: [], perfect: 0, perfects: 0, best: 0, score: 0, coins: 0, spec: sp, t: 0 };
  spawn(); state = 'ready'; cam = 0; shake = 0; rings = []; zoneShown = 0; P.clear(); bar();
}
const floors = () => st.tower.length - 1;
function speedNow() {
  const n = floors(), s = st.spec;
  let v = mode === 'levels' ? s.sp + n * 3 : Math.min(340, 150 + n * 5);
  if (mode === 'endless' && n > 30 && n % 7 === 0) v *= 1.35; // tầng "nước rút"
  return v;
}
function spawn() {
  const top = st.tower[st.tower.length - 1], n = st.tower.length;
  st.cur = { x: n % 2 ? -top.w - 10 : W + 10, w: top.w, dir: n % 2 ? 1 : -1, sp: speedNow(), ph: Math.random() * 6 };
}
function drop() {
  if (Hub.paused || state === 'over' || state === 'won' || shopOpen()) return;
  if (state === 'ready') { state = 'run'; Hub.started(); Hub.sound.play('click'); return; }
  const top = st.tower[st.tower.length - 1], c = st.cur, y = GROUND - st.tower.length * BH;
  if (!c) return;
  const l = Math.max(c.x, top.x), r = Math.min(c.x + c.w, top.x + top.w);
  const col = skin.col(st.tower.length);
  if (r - l <= 0) { st.falls.push({ x: c.x, w: c.w, y, vy: 0, c: col, rot: 0, vr: c.dir * 1.5 }); end(); return; }
  const tol = Math.max(3, Math.min(6, c.w * 0.04));
  if (Math.abs(c.x - top.x) < tol) {
    st.perfect++; st.perfects++; st.best = Math.max(st.best, st.perfect);
    let w = top.w; if (st.perfect >= 3 && st.spec.rule !== 'nogrow') w = Math.min(220, w + 10);
    st.tower.push({ x: top.x - (w - top.w) / 2, w });
    rings.push({ x: top.x - (w - top.w) / 2, w, y, t: 0 });
    P.burst(W / 2, y - BH / 2 + cam, '#ffffff', 16, 140, 0);
    P.text(W / 2, y - 24 + cam, st.perfect > 1 ? T('Hoàn hảo ×', 'Perfect ×') + st.perfect : T('Hoàn hảo!', 'Perfect!'), '#e8862a');
    Hub.sound.tone(520 * Math.pow(2, Math.min(12, st.perfect - 1) / 12), 0.14, 'triangle', 0.16); Hub.vibrate(12);
    st.score += 2; st.coins += 2; if (st.perfect >= 5) Hub.unlock('perfect5'); if (st.perfect >= 10) Hub.unlock('perfect10');
  } else {
    st.perfect = 0; st.tower.push({ x: l, w: r - l });
    const cut = c.x < l ? { x: c.x, w: l - c.x } : { x: r, w: c.x + c.w - r };
    st.falls.push({ ...cut, y, vy: -40, c: col, rot: 0, vr: (c.x < l ? -1 : 1) * (1.5 + Math.random()) });
    Hub.sound.tone(240 + Math.min(200, floors() * 4), 0.07, 'square', 0.09);
    shake = Math.min(6, 2 + cut.w / 12);
    st.score += 1; st.coins += 1;
  }
  const n = floors(); if (n >= 25) Hub.unlock('h25'); if (n >= 50) Hub.unlock('h50'); if (n >= 100) Hub.unlock('h100');
  const z = ZONES.reduce((a, q, i) => (n >= q[0] ? i : a), 0);
  if (z > zoneShown) { zoneShown = z; Hub.toast('🌄 ' + T(ZONES[z][1], ZONES[z][2])); Hub.sound.play('bonus'); }
  if (mode === 'levels' && n >= st.spec.target) { win(); return; }
  spawn(); bar();
}
function starsFor() { const need = st.spec.perf; return st.perfects >= need * 2 ? 3 : st.perfects >= need ? 2 : 1; }
function win() {
  state = 'won'; st.cur = null;
  const k = starsFor(), all = stars(), prev = all[lv] || 0;
  if (k > prev) { all[lv] = k; Hub.set('stars', all); }
  const bonus = 10 * k; st.coins += bonus; wallet.add(st.coins);
  if (lv + 1 > Hub.get('maxlv', 0)) Hub.set('maxlv', lv + 1);
  if (lv + 1 >= 10) Hub.unlock('lv10'); if (lv + 1 >= 40) Hub.unlock('lv40');
  if (Object.values(all).filter((v) => v === 3).length >= 10) Hub.unlock('stars30');
  P.burst(W / 2, H / 3, '#f2c14e', 40, 220);
  const total = Object.values(all).reduce((a, b) => a + b, 0);
  const nx = lv < 39; if (nx) Hub.set('lv', lv + 1);
  Hub.gameOver({ next: nx ? () => { lv++; reset(); } : undefined, won: true, score: total, mode: 'levels', format: (v) => v + ' ★', title: T('Qua màn ', 'Level ') + (lv + 1) + T('!', ' cleared!'), lines: ['★'.repeat(k) + '☆'.repeat(3 - k) + ' · ' + st.perfects + T(' lần đặt khít', ' perfect drops'), '+' + st.coins + T(' xu', ' coins') + ' · ' + T('Màn tiếp theo đã mở', 'Next level unlocked')], delay: 700 });
}
function end() {
  state = 'over'; st.cur = null; shake = 8; Hub.vibrate(60);
  wallet.add(st.coins);
  const lines = [T('Điểm = số tầng + thưởng đặt khít', 'Score = floors + perfect bonus'), '+' + st.coins + T(' xu · tổng ', ' coins · total ') + wallet.coins];
  if (mode === 'levels') lines.unshift(T('Cần ', 'Needed ') + st.spec.target + T(' tầng – thử lại nhé!', ' floors – try again!'));
  Hub.gameOver({ score: mode === 'levels' ? null : st.score, mode: 'endless', title: T('Tháp dừng ở tầng ', 'Tower ends at floor ') + floors(), lines, delay: 900 });
}
function update(dt) {
  tg += dt; P.update(dt); shake = Math.max(0, shake - dt * 30);
  const target = Math.max(0, st.tower.length * BH - 300); cam += (target - cam) * Math.min(1, dt * 4);
  if (st.cur && state === 'run') {
    const c = st.cur; c.ph += dt; let v = c.sp;
    if (st.spec.rule === 'wind') v *= 1 + 0.55 * Math.sin(c.ph * 2.3);
    if (st.spec.rule === 'swing') v *= 0.45 + 0.9 * Math.abs(Math.sin(c.ph * 1.6));
    c.x += c.dir * v * dt;
    if (c.x > W - c.w + 50 && c.dir > 0) c.dir = -1; if (c.x < -50 && c.dir < 0) c.dir = 1;
  }
  for (const f of st.falls) { f.vy += 900 * dt; f.y += f.vy * dt; f.rot += (f.vr || 0) * dt; }
  st.falls = st.falls.filter((f) => f.y - cam < H + 160);
  for (const r of rings) r.t += dt; rings = rings.filter((r) => r.t < 0.5);
}
// ---------- Vẽ ----------
function mix(a, b, k) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k); return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')'; }
function skyAt(f) {
  let i = 0; while (i < ZONES.length - 1 && f >= ZONES[i + 1][0]) i++;
  if (i === ZONES.length - 1) return SKY[i];
  const k = clamp((f - ZONES[i][0]) / (ZONES[i + 1][0] - ZONES[i][0]), 0, 1), e = k < 0.6 ? 0 : (k - 0.6) / 0.4;
  return [mix(SKY[i][0], SKY[i + 1][0], e), mix(SKY[i][1], SKY[i + 1][1], e)];
}
function slab(ctx, x, y, w, c, i) {
  // mặt trên (giả 3D) + mặt trước
  ctx.fillStyle = c; ctx.fillRect(x, y, w, BH);
  ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + DEPTH, y - DEPTH); ctx.lineTo(x + w + DEPTH, y - DEPTH); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + DEPTH, y - DEPTH); ctx.lineTo(x + w + DEPTH, y + BH - DEPTH); ctx.lineTo(x + w, y + BH); ctx.closePath(); ctx.fill();
  if (skin.grain) { ctx.strokeStyle = 'rgba(90,50,20,.25)'; ctx.lineWidth = 1; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + 4, y + 7 + k * 6); ctx.quadraticCurveTo(x + w / 2, y + 4 + k * 6 + ((i + k) % 3), x + w - 4, y + 7 + k * 6); ctx.stroke(); } }
  if (skin.brick) { ctx.strokeStyle = 'rgba(255,240,230,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y + BH / 2); ctx.lineTo(x + w, y + BH / 2); for (let bx = x + (i % 2 ? 10 : 22); bx < x + w; bx += 24) { ctx.moveTo(bx, y); ctx.lineTo(bx, y + BH / 2); ctx.moveTo(bx + 12, y + BH / 2); ctx.lineTo(bx + 12, y + BH); } ctx.stroke(); }
  if (skin.gloss) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 4, y + 4, Math.max(0, w * 0.45), 4); }
  if (skin.neon) { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 1, y + 1, w - 2, BH - 2); }
  ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(x, y + BH - 4, w, 4);
}
function render() {
  // cảnh nở theo khung: X0..X1 × Y0..Y1 là toàn bộ phần nhìn thấy (lõi 360×600 ở giữa)
  const ctx = C.ctx, f = cam / BH, sky = skyAt(f), X0 = -C.ox, Y0 = -C.oy, VW = C.VW, VH = C.VH, g = ctx.createLinearGradient(0, Y0, 0, Y0 + VH);
  g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); ctx.fillStyle = g; ctx.fillRect(X0, Y0, VW, VH);
  const night = clamp((f - 45) / 20, 0, 1);
  if (night > 0) { ctx.fillStyle = 'rgba(255,255,255,' + night + ')'; for (let i = 0, n = Math.round(46 * VW * VH / (W * H)); i < n; i++) { const sx = X0 + (i * 73.3) % VW, sy = Y0 + (i * 131 + cam * 0.08) % VH, tw = 1 + ((i + Math.floor(tg * 2)) % 5 === 0); ctx.fillRect(sx, sy, tw + 0.5, tw + 0.5); } }
  if (f > 80) { ctx.fillStyle = 'rgba(160,140,255,.35)'; ctx.beginPath(); ctx.arc(290, 120 + ((cam * 0.05) % 300), 28, 0, 7); ctx.fill(); }
  // mây trôi ở tầng thấp
  const cloudA = clamp(1 - (f - 30) / 20, 0, 1);
  if (cloudA > 0) { ctx.fillStyle = 'rgba(255,255,255,' + 0.75 * cloudA + ')'; for (let i = 0, n = Math.max(4, Math.round(4 * VW / W)); i < n; i++) { const x = X0 + ((i * 130 + tg * (8 + i * 3)) % (VW + 140)) - 70, y = Y0 + ((i * 170 + cam * 0.5) % (VH + 100)) - 50; ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.arc(x + 22, y - 7, 22, 0, 7); ctx.arc(x + 46, y, 17, 0, 7); ctx.fill(); } }
  const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0;
  ctx.save(); ctx.translate(sx, cam + sy);
  // mặt đất + đồi
  // đồi nhấp nhô trải hết bề ngang cảnh
  ctx.fillStyle = '#b9e0c4'; ctx.beginPath(); ctx.moveTo(X0, GROUND + BH); for (let x = Math.floor(X0 / 180) * 180 - 90; x < X0 + VW + 180; x += 180) ctx.quadraticCurveTo(x + 45, GROUND - 46 - ((x / 180) & 1) * 18, x + 90, GROUND + 4); ctx.lineTo(X0 + VW, GROUND + BH); ctx.fill();
  ctx.fillStyle = '#a8d8b8'; ctx.beginPath(); ctx.moveTo(X0, GROUND + BH); for (let x = Math.floor(X0 / 180) * 180; x < X0 + VW + 180; x += 180) { ctx.quadraticCurveTo(x + 90, GROUND - 30, x + 180, GROUND + 6); } ctx.lineTo(X0 + VW, GROUND + BH); ctx.fill();
  ctx.fillStyle = '#8fd3a6'; ctx.fillRect(X0, GROUND + BH, VW, 240 + C.oy); ctx.fillStyle = '#7cc293'; ctx.fillRect(X0, GROUND + BH, VW, 6);
  st.tower.forEach((b, i) => { const y = GROUND - i * BH; if (y - BH + cam > H + 40 || y + cam < -60) return; if (i) slab(ctx, b.x, y, b.w, skin.col(i), i); else { ctx.fillStyle = '#9a7552'; ctx.fillRect(b.x - 6, y, b.w + 12, BH); ctx.fillStyle = '#b98a5a'; ctx.fillRect(b.x - 6, y, b.w + 12, 6); } });
  // mục tiêu của màn
  if (mode === 'levels' && state !== 'won') { const ty = GROUND - st.spec.target * BH; ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(232,134,42,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X0, ty); ctx.lineTo(X0 + VW, ty); ctx.stroke(); ctx.setLineDash([]); text(ctx, '🏁 ' + st.spec.target, Math.max(8, X0 + VW / 2 - 300), ty - 6, 13, '#e8862a', 'left', 900); }
  if (st.cur) { const y = GROUND - st.tower.length * BH; ctx.globalAlpha = 0.18; ctx.fillStyle = '#352d5c'; const top = st.tower[st.tower.length - 1]; ctx.fillRect(top.x, y, top.w, BH); ctx.globalAlpha = 1; slab(ctx, st.cur.x, y, st.cur.w, skin.col(st.tower.length), st.tower.length); }
  for (const r of rings) { const k = r.t / 0.5; ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.lineWidth = 3; ctx.strokeRect(r.x - k * 18, r.y - k * 10, r.w + k * 36, BH + k * 20); }
  for (const q of st.falls) { ctx.save(); ctx.translate(q.x + q.w / 2, q.y + BH / 2); ctx.rotate(q.rot); slab(ctx, -q.w / 2, -BH / 2, q.w, q.c, 0); ctx.restore(); }
  ctx.restore();
  P.draw(ctx);
  // HUD
  const big = String(mode === 'levels' ? floors() + ' / ' + st.spec.target : st.score);
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.font = '900 40px ' + '"Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.strokeText(big, W / 2, 62); text(ctx, big, W / 2, 62, 40, '#fff', 'center', 900);
  if (st.perfect >= 2 && state === 'run') text(ctx, '×' + st.perfect, W / 2, 88, 16, '#ffd36b', 'center', 900);
  const cx = W + Math.min(C.ox, 40) - 88; panel(ctx, cx, 10, 78, 26, 13, 'rgba(255,255,255,.85)'); coin(ctx, cx + 14, 23, 7); text(ctx, String(wallet.coins + st.coins), cx + 26, 28, 13, '#352d5c', 'left', 900);
  if (state === 'ready') readyCard(ctx);
}
function coin(ctx, x, y, r) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#c9962a'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff3c4'; ctx.fillRect(x - 1, y - r * 0.5, 2, r); }
function readyCard(ctx) {
  ctx.fillStyle = 'rgba(53,45,92,.32)'; ctx.fillRect(-C.ox, -C.oy, C.VW, C.VH);
  panel(ctx, 30, H / 2 - 92, W - 60, 172, 20, 'rgba(255,255,255,.96)');
  if (mode === 'levels') {
    const sp = st.spec, k = stars()[lv] || 0;
    text(ctx, T('Màn ', 'Level ') + (lv + 1) + ' · ' + T(RULE_TXT[sp.rule][0], RULE_TXT[sp.rule][1]), W / 2, H / 2 - 56, 19, '#352d5c', 'center', 900);
    text(ctx, T('Xây ', 'Build ') + sp.target + T(' tầng', ' floors'), W / 2, H / 2 - 28, 15, '#655e85', 'center', 800);
    text(ctx, '★'.repeat(k) + '☆'.repeat(3 - k), W / 2, H / 2 + 2, 22, '#f2b632', 'center', 900);
    text(ctx, T('2★: ', '2★: ') + sp.perf + T(' lần khít · 3★: ', ' perfects · 3★: ') + sp.perf * 2, W / 2, H / 2 + 26, 12, '#655e85', 'center', 700);
  } else {
    text(ctx, T('Xây tháp cao nhất', 'Build the tallest tower'), W / 2, H / 2 - 50, 19, '#352d5c', 'center', 900);
    text(ctx, T('Kỷ lục: ', 'Best: ') + (Hub.best('endless') || 0), W / 2, H / 2 - 22, 15, '#655e85', 'center', 800);
    text(ctx, T('Đặt khít 3 lần liền để tầng nở rộng', '3 perfects in a row widen the block'), W / 2, H / 2 + 6, 12, '#655e85', 'center', 700);
  }
  text(ctx, Hub.isTouch ? T('Chạm để bắt đầu', 'Tap to start') : T('Space hoặc nhấp để bắt đầu', 'Space or click to start'), W / 2, H / 2 + 58, 15, '#7b68c8', 'center', 900);
}
// ---------- Thanh trên: chế độ, màn, kho ----------
function bar() {
  const top = $('top'), maxlv = Hub.get('maxlv', 0);
  top.innerHTML = '<div class="seg"><button data-m="endless" aria-pressed="' + (mode === 'endless') + '">' + T('Vô tận', 'Endless') + '</button><button data-m="levels" aria-pressed="' + (mode === 'levels') + '">' + T('Thử thách', 'Challenges') + '</button></div>' +
    (mode === 'levels' ? '<div class="lvbar"><button class="ib" data-lv="-1" ' + (lv <= 0 ? 'disabled' : '') + ' aria-label="' + T('Màn trước', 'Previous') + '">‹</button><span>' + T('Màn ', 'Lv ') + (lv + 1) + '</span><button class="ib" data-lv="1" ' + (lv >= Math.min(39, maxlv) ? 'disabled' : '') + ' aria-label="' + T('Màn sau', 'Next') + '">›</button></div>' : '') +
    '<button class="shopb" data-shop>' + T('Kiểu gạch', 'Blocks') + '</button>';
}
$('top').onclick = (e) => {
  const m = e.target.closest('[data-m]'), l = e.target.closest('[data-lv]'), sh = e.target.closest('[data-shop]');
  if (state === 'run' && (m || l)) return;
  if (m) { mode = m.dataset.m; Hub.set('mode', mode); Hub.sound.play('click'); reset(); }
  if (l && !l.disabled) { lv = clamp(lv + +l.dataset.lv, 0, Math.min(39, Hub.get('maxlv', 0))); Hub.set('lv', lv); Hub.sound.play('click'); reset(); }
  if (sh) openShop();
};
const shop = $('shop');
function shopOpen() { return !shop.hidden; }
function openShop() {
  if (state === 'run') return;
  const own = owned();
  shop.innerHTML = '<div class="sbox" role="dialog" aria-label="' + T('Kiểu gạch', 'Block styles') + '"><h3>' + T('Kiểu gạch', 'Block styles') + ' <span class="sc">● ' + wallet.coins + '</span></h3><div class="sl">' +
    SKINS.map((k) => { const has = own.includes(k.id), on = skin.id === k.id; return '<button data-k="' + k.id + '" class="' + (on ? 'on' : '') + '" ' + (!has && wallet.coins < k.price ? 'disabled' : '') + '><i style="background:linear-gradient(' + [0, 3, 6].map((i) => k.col(i)).join(',') + ')"></i><b>' + T(k.vi, k.en) + '</b><small>' + (on ? T('Đang dùng', 'In use') : has ? T('Chọn', 'Use') : '● ' + k.price) + '</small></button>'; }).join('') +
    '</div><p>' + T('Mỗi tầng +1 xu, đặt khít +2, qua màn thử thách +10 mỗi sao.', 'Each floor +1 coin, perfect +2, challenge clear +10 per star.') + '</p><button class="close" data-x>' + T('Xong', 'Done') + '</button></div>';
  shop.hidden = false;
}
shop.onclick = (e) => {
  if (e.target === shop || e.target.closest('[data-x]')) { shop.hidden = true; return; }
  const b = e.target.closest('[data-k]'); if (!b || b.disabled) return;
  const k = SKINS.find((x) => x.id === b.dataset.k), own = owned();
  if (!own.includes(k.id)) { if (wallet.coins < k.price) return; wallet.add(-k.price); own.push(k.id); Hub.set('owned', own); Hub.sound.play('bonus'); Hub.unlock('skin'); }
  else Hub.sound.play('click');
  skin = k; Hub.set('skin', k.id); openShop();
};
pointer(C.cv, W, H, { down: drop });
keys((c) => { if (c === 'Space' || c === 'Enter' || c === 'ArrowDown') drop(); if (c === 'Escape' && shopOpen()) shop.hidden = true; });
Hub.on('restart', reset);
Hub.on('settings', bar);
reset(); Hub.loop(update, render, 120).start();
window.__t = { win: () => win(), get lv() { return lv; }, get st() { return st; }, get state() { return state; }, drop, get mode() { return mode; }, setMode(m) { mode = m; reset(); }, setLv(n) { lv = n; reset(); }, levelSpec };
