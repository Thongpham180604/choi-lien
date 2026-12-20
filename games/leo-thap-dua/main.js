import { run, T, rr, shade, rgba, txt, ball, shadowEllipse } from './duo.js';
import { TW, PR, ROW, ARENAS, newRound, step, result, ai, setLang } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#5b8cff', '#ff5fa2'];
const TAU = Math.PI * 2;
document.documentElement.style.setProperty('--dm-acc', '#ff6b3d'); document.documentElement.style.setProperty('--dm-acc2', '#ffd166');
const STY = {
  castle: { wall: '#6b6478', brick: '#585266', slab: '#a9a2b8', top: '#cfc8dc', sky: [['#7ec8ff', '#d9f1ff'], ['#ff9a6b', '#ffd6a0'], ['#1b1b4a', '#47306b'], ['#05051a', '#14123a']] },
  jungle: { wall: '#4f6b3e', brick: '#405a32', slab: '#7a5a3a', top: '#6fcf5a', sky: [['#9be7c4', '#e6fff2'], ['#ffb27a', '#ffe3b0'], ['#1c3a3a', '#2d5a4a'], ['#04140f', '#0d2a20']] },
  ice: { wall: '#7fa6c2', brick: '#6d94b0', slab: '#bfe6ff', top: '#ffffff', sky: [['#bfe9ff', '#f2fbff'], ['#c9b6ff', '#ffe0f2'], ['#24305e', '#4a5e9a'], ['#050a20', '#101a40']] },
  clock: { wall: '#7a5a3a', brick: '#674b30', slab: '#c9a25a', top: '#f2cf7a', sky: [['#ffd59a', '#fff1d6'], ['#ff8a5b', '#ffc48a'], ['#3a1f3f', '#6b3a4f'], ['#0b0614', '#22122e']] },
  storm: { wall: '#4a5470', brick: '#3d465f', slab: '#8a94b0', top: '#c3cbe0', sky: [['#6d7aa0', '#b8c2dc'], ['#4c5680', '#8a8fb8'], ['#1c2040', '#363d66'], ['#05060f', '#12152a']] },
  star: { wall: '#3b3463', brick: '#312b55', slab: '#8f84d6', top: '#d6ccff', sky: [['#6b8cff', '#c9d6ff'], ['#7b5cff', '#ff9ad5'], ['#1a1040', '#3a1f6b'], ['#000006', '#0b0620']] }
};
const lerpC = (a, b, k) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); const f = (s) => Math.round(((p >> s) & 255) * (1 - k) + ((q >> s) & 255) * k); return 'rgb(' + f(16) + ',' + f(8) + ',' + f(0) + ')'; };
function skyAt(st, h) { const n = st.sky.length - 1, x = Math.max(0, Math.min(0.999, h)) * n, i = Math.floor(x), k = x - i; return [lerpC(st.sky[i][0], st.sky[i + 1][0], k), lerpC(st.sky[i][1], st.sky[i + 1][1], k)]; }

let VW = 1600, VH = 900;
function cam(S) { // camera: trung điểm hai người, thu nhỏ khi cách xa
  const ps = S.p.filter((p) => !p.dead); if (!ps.length) ps.push(S.p[0]);
  const lo = Math.max(...ps.map((p) => p.y)), hi = Math.min(...ps.map((p) => p.y));
  const want = Math.max(0.5, Math.min(1, (VH - 260) / (lo - hi + 380)));
  const v = S.view || (S.view = { y: (lo + hi) / 2, z: 1 });
  v.z += (want - v.z) * 0.08;
  let cy = (lo + hi) / 2 - 60 / v.z;
  cy = Math.min(cy, S.lava - VH / (2 * v.z) + 120); // dung nham luôn ở mép dưới
  v.y += (cy - v.y) * 0.12;
  return v;
}
function drawWorld(c, S, t) {
  const a = S.a, st = STY[a.id], v = S.view ? S.view : cam(S), z = v.z;
  const h = -v.y / -S.top; const [s0, s1] = skyAt(st, h);
  const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, s0); g.addColorStop(1, s1); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  // sao khi lên cao
  if (h > 0.45) { c.fillStyle = 'rgba(255,255,255,' + Math.min(1, (h - 0.45) * 2.5) + ')'; for (let i = 0; i < 80; i++) { const x = (i * 211) % VW, y = ((i * 97 + v.y * 0.05) % VH + VH) % VH; c.fillRect(x, y, 2.5, 2.5); } }
  // mây xa
  c.fillStyle = 'rgba(255,255,255,' + Math.max(0, 0.6 - h) + ')'; for (let i = 0; i < 8; i++) { const x = ((i * 377 + t * 12) % (VW + 300)) - 150, y = ((i * 163 - v.y * 0.15) % (VH + 200) + VH + 200) % (VH + 200) - 100; c.beginPath(); c.arc(x, y, 40, 0, TAU); c.arc(x + 46, y - 14, 50, 0, TAU); c.arc(x + 96, y, 36, 0, TAU); c.fill(); }
  c.save();
  c.translate(VW / 2, VH / 2); c.scale(z, z); c.translate(-TW / 2, -v.y);
  const top = v.y - VH / (2 * z) - 50, bot = v.y + VH / (2 * z) + 50;
  // tường trong tháp
  c.fillStyle = st.wall; c.fillRect(0, top, TW, bot - top);
  c.fillStyle = st.brick; const by0 = Math.floor(top / 50) * 50;
  for (let y = by0; y < bot; y += 50) { const off = (y / 50) % 2 ? 0 : 50; for (let x = -off; x < TW; x += 100) { rr(c, x + 3, y + 3, 94, 44, 6); c.fill(); } }
  // cửa sổ & số tầng
  for (let r = Math.floor(-bot / ROW / 10) * 10; r * ROW < -top; r += 10) { if (r <= 0) continue; const y = -r * ROW - 70; c.fillStyle = 'rgba(0,0,0,.25)'; rr(c, TW / 2 - 60, y - 40, 120, 80, 30); c.fill(); txt(c, String(r), TW / 2, y, 44, 'rgba(255,255,255,.35)', 'center', 900); }
  if (a.gears) for (let k = 0; k < 3; k++) { const gy = Math.floor(v.y / 900) * 900 + k * 450 - 300, gx = k % 2 ? 180 : 820; c.save(); c.translate(gx, gy); c.rotate(t * (k % 2 ? 0.6 : -0.6)); c.fillStyle = 'rgba(40,25,10,.35)'; for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.fillRect(-14, -120, 28, 40); } c.beginPath(); c.arc(0, 0, 95, 0, TAU); c.fill(); c.fillStyle = st.wall; c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill(); c.restore(); }
  // cột hai bên
  for (const x of [-60, TW]) { const gg = c.createLinearGradient(x, 0, x + 60, 0); gg.addColorStop(0, shade(st.slab, -0.4)); gg.addColorStop(0.5, st.slab); gg.addColorStop(1, shade(st.slab, -0.45)); c.fillStyle = gg; c.fillRect(x, top, 60, bot - top); }
  // gió
  if (a.wind && S.wind) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 18; i++) { const y = top + ((i * 131) % (bot - top)), x = ((i * 233 + t * S.wind * 2) % (TW + 200) + TW + 200) % (TW + 200) - 100; c.moveTo(x, y); c.lineTo(x - Math.sign(S.wind) * 80, y); } c.stroke(); }
  // bục
  for (const q of S.P) {
    if (q.y < top - 40 || q.y > bot + 40) continue;
    if (q.gone) { c.strokeStyle = 'rgba(255,255,255,.25)'; c.setLineDash([8, 8]); c.lineWidth = 2; c.strokeRect(q.x, q.y, q.w, 24); c.setLineDash([]); continue; }
    const shake = q.crumble > 0 ? (Math.random() - 0.5) * 6 : 0, x = q.x + shake, y = q.y;
    if (q.k === 'floor') { c.fillStyle = shade(st.slab, -0.3); c.fillRect(0, 0, TW, 300); c.fillStyle = st.top; c.fillRect(0, 0, TW, 14); continue; }
    c.fillStyle = 'rgba(0,0,0,.25)'; rr(c, x + 6, y + 10, q.w, 26, 10); c.fill();
    if (q.k === 'goal') { const gl = c.createLinearGradient(0, y, 0, y + 30); gl.addColorStop(0, '#fff1a8'); gl.addColorStop(1, '#e0a31a'); c.fillStyle = gl; rr(c, x, y, q.w, 30, 12); c.fill(); c.fillStyle = '#8a5a00'; c.fillRect(x + q.w / 2 - 4, y - 170, 8, 170); c.fillStyle = '#ff5a5f'; c.beginPath(); c.moveTo(x + q.w / 2 + 4, y - 170); c.lineTo(x + q.w / 2 + 90 + Math.sin(t * 5) * 8, y - 145); c.lineTo(x + q.w / 2 + 4, y - 120); c.fill(); txt(c, '🏁', x + q.w / 2, y - 200, 40, '#fff'); continue; }
    const col = q.k === 'crumble' ? shade(st.slab, -0.15) : q.k === 'ice' ? '#bfe6ff' : q.k === 'move' ? '#9aa3b8' : q.k === 'spring' ? '#ff9f43' : st.slab;
    const gl = c.createLinearGradient(0, y, 0, y + 26); gl.addColorStop(0, shade(col, 0.25)); gl.addColorStop(1, shade(col, -0.25)); c.fillStyle = gl; rr(c, x, y, q.w, 26, 10); c.fill();
    c.fillStyle = q.k === 'ice' ? '#ffffff' : q.k === 'move' ? '#d9dfeb' : q.k === 'spring' ? '#ffd166' : q.k === 'crumble' ? shade(st.top, -0.2) : st.top; rr(c, x - 2, y - 4, q.w + 4, 11, 6); c.fill();
    if (q.k === 'crumble') { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.beginPath(); for (let k = 30; k < q.w; k += 50) { c.moveTo(x + k, y + 2); c.lineTo(x + k + 8, y + 14); c.lineTo(x + k - 2, y + 24); } c.stroke(); }
    if (q.k === 'move') { c.fillStyle = '#5d6578'; for (let k = 14; k < q.w; k += 40) { c.beginPath(); c.arc(x + k, y + 15, 3.5, 0, TAU); c.fill(); } txt(c, '⇆', x + q.w / 2, y + 15, 18, 'rgba(255,255,255,.7)'); }
    if (q.k === 'spring') { q.boing = Math.max(0, (q.boing || 0) - 1 / 60); const sq = q.boing > 0 ? 10 : 0; c.strokeStyle = '#d9dfeb'; c.lineWidth = 4; c.beginPath(); for (let k = 0; k < 4; k++) { c.moveTo(x + q.w / 2 - 22, y - 6 - k * (6 - sq * 0.3)); c.lineTo(x + q.w / 2 + 22, y - 9 - k * (6 - sq * 0.3)); } c.stroke(); c.fillStyle = '#ff5a5f'; rr(c, x + q.w / 2 - 30, y - 32 + sq, 60, 10, 5); c.fill(); }
    if (q.k === 'ice') { c.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 10; k < q.w - 20; k += 60) c.fillRect(x + k, y + 4, 22, 3); }
    if (a.id === 'jungle' && q.k === 'normal') { c.strokeStyle = '#3f9a48'; c.lineWidth = 3; for (let k = 20; k < q.w; k += 70) { c.beginPath(); c.moveTo(x + k, y + 24); c.quadraticCurveTo(x + k + 10, y + 50, x + k, y + 70 + (k % 3) * 10); c.stroke(); } }
  }
  // vật phẩm
  for (const it of S.items) { if (it.y < top || it.y > bot) continue; it.t += 1 / 60; const y = it.y + Math.sin(it.t * 3) * 6; c.fillStyle = 'rgba(255,255,255,.2)'; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(it.x, y, 30, 0, TAU); c.fill(); c.stroke(); txt(c, { rocket: '🚀', feather: '🪶', zap: '⚡', glove: '🥊' }[it.k], it.x, y + 2, 30, '#fff'); }
  // người chơi
  for (const p of S.p) drawCritter(c, p, t);
  // dung nham
  const ly = S.lava;
  if (ly < bot + 100) {
    const gl = c.createLinearGradient(0, ly - 160, 0, ly); gl.addColorStop(0, 'rgba(255,90,40,0)'); gl.addColorStop(1, 'rgba(255,90,40,.45)'); c.fillStyle = gl; c.fillRect(-60, ly - 160, TW + 120, 160);
    const lg = c.createLinearGradient(0, ly, 0, ly + 400); lg.addColorStop(0, '#ffd166'); lg.addColorStop(0.08, '#ff7a2a'); lg.addColorStop(0.5, '#c0261a'); lg.addColorStop(1, '#5a0a08'); c.fillStyle = lg;
    c.beginPath(); c.moveTo(-60, bot + 400); for (let x = -60; x <= TW + 60; x += 30) c.lineTo(x, ly + Math.sin(x * 0.02 + t * 3) * 10 + Math.sin(x * 0.05 - t * 2) * 5); c.lineTo(TW + 60, bot + 400); c.fill();
    for (let i = 0; i < 8; i++) { const x = (i * 137 + 50) % TW, k = (t * 0.7 + i * 0.37) % 1; c.fillStyle = 'rgba(255,220,120,' + (1 - k) + ')'; c.beginPath(); c.arc(x, ly + 20 - k * 40, 6 + k * 8, 0, TAU); c.fill(); }
  }
  c.restore();
}
function drawCritter(c, p, t) {
  const col = COL[p.i], sq = p.squash;
  c.save(); c.translate(p.x, p.y);
  if (p.dead) c.rotate(t * 10);
  if (p.feather > 0) { c.fillStyle = 'rgba(255,255,255,.85)'; for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.rotate(-0.3 + Math.sin(t * 12) * 0.3); c.beginPath(); c.ellipse(-36, -6, 22, 9, -0.4, 0, TAU); c.fill(); c.restore(); } }
  c.scale(1 + sq * 0.2, 1 - sq * 0.18);
  shadowEllipse(c, 0, PR - 2, PR * 0.8, 5, p.ground ? 0.25 : 0);
  const f = p.face, run = p.ground ? Math.sin(p.run * 1.4) * 6 : 4;
  c.fillStyle = '#2b2140'; rr(c, -16 + run * 0.5, PR - 10, 13, 12, 5); c.fill(); rr(c, 3 - run * 0.5, PR - 10, 13, 12, 5); c.fill();
  ball(c, 0, 0, PR, col, 0.45);
  c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(f * 3, 8, 14, 11, 0, 0, TAU); c.fill();
  c.fillStyle = col; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 8, -20); c.lineTo(s * 20, -36); c.lineTo(s * 22, -14); c.fill(); }
  for (const s of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(f * 6 + s * 9, -5, 7, 0, TAU); c.fill(); c.fillStyle = '#1b1430'; c.beginPath(); c.arc(f * 8 + s * 9, -4 + Math.max(-2, Math.min(2, p.vy / 400)), 3.8, 0, TAU); c.fill(); }
  // tay đấm
  const pk = p.punch > 0 ? 1 - Math.abs(p.punch - 0.09) / 0.09 : 0;
  c.fillStyle = p.glove > 0 ? '#ff3b3b' : shade(col, -0.25); c.beginPath(); c.arc(f * (PR + 4 + pk * 40), 4, p.glove > 0 ? 12 : 9, 0, TAU); c.fill();
  if (p.rocket > 0) { c.fillStyle = '#9aa3b8'; rr(c, -12, 10, 24, 22, 6); c.fill(); }
  if (p.stun > 0) for (let k = 0; k < 3; k++) { const a = t * 8 + k * TAU / 3; txt(c, '★', Math.cos(a) * 24, -PR - 12 + Math.sin(a) * 6, 16, '#ffd166'); }
  c.restore();
}
let idleS = null;
run({
  world: { w: 1600, h: 900 }, orient: 'fit', colors: COL, bg: '#0c0a1c', maxDpr: 2,
  fitWorld: (asp, portrait, touch) => { const a = portrait && touch ? asp / 0.62 : asp; if (a >= 1.25) { VW = 1600; VH = 900; } else { VW = 1100; VH = Math.round(Math.min(1900, 1100 / Math.max(0.5, a))); } return { w: VW, h: VH }; },
  drawBack: (c, W, Hh) => { c.fillStyle = '#120e24'; c.fillRect(0, 0, W, Hh); },
  tag: ['Đua leo lên đỉnh tháp trước khi dung nham đuổi kịp!', 'Race to the top before the lava catches you!'],
  hintKeys: ['P1: A D chạy · W/Space nhảy · G đấm  |  P2: ← → · ↑/Enter · K', 'P1: A D run · W/Space jump · G punch  |  P2: ← → · ↑/Enter · K'],
  hintTouch: ['Kéo để chạy · nút ⤒ nhảy (bám tường để nhảy tường) · 👊 đấm', 'Drag to run · ⤒ jump (wall-jump off walls) · 👊 punch'],
  hintDuo: ['Xoay ngang máy: người trái nửa trái, người phải nửa phải', 'Hold sideways: left player uses the left half, right player the right'],
  controls: { stick: 'x', buttons: [{ id: 'a', icon: '⤒', vi: 'Nhảy', en: 'Jump' }, { id: 'b', icon: '👊', vi: 'Đấm', en: 'Punch' }] },
  btnReady: (S, p, id) => (id === 'b' ? 1 - S.p[p].pcd / 0.9 : 1),
  arenas: ARENAS,
  options: [{ id: 'items', vi: 'Vật phẩm', en: 'Power-ups', def: 1, choices: [{ v: 1, vi: 'Bật', en: 'On' }, { v: 0, vi: 'Tắt', en: 'Off' }] }],
  newRound: (m) => { m.seed = m.seed || Math.floor(Math.random() * 1e9); return newRound(m); },
  step: (S, inp, dt, fx) => { // hiệu ứng hạt: đổi toạ độ tháp → toạ độ khung nhìn
    const v = S.view || cam(S), z = v.z, X = (x) => (x - TW / 2) * z + VW / 2, Y = (y) => (y - v.y) * z + VH / 2;
    const f = Object.assign({}, fx, { burst: (x, y, ...a) => fx.burst(X(x), Y(y), ...a), ring: (x, y, col, r = 60, ...a) => fx.ring(X(x), Y(y), col, r * z, ...a), text: (x, y, ...a) => fx.text(X(x), Y(y), ...a) });
    step(S, inp, dt, f); cam(S);
  },
  result, ai,
  roundHint: () => T('Leo lên lá cờ 🏁 – bị bỏ xa là dung nham bắt kịp!', 'Reach the 🏁 flag – fall too far behind and the lava gets you!'),
  roundMsg: (S) => (S.winBy === 'top' ? T('Chạm đỉnh tháp!', 'Reached the top!') : T('Dung nham đã bắt kịp!', 'The lava caught up!')),
  onMatchEnd: (m, r) => { const s = m.stats; if ((s.punch0 || 0) >= 5) r.ach('boxer'); if ((s.wj0 || 0) >= 10) r.ach('wall'); if (m.topWin) r.ach('summit'); },
  draw: (c, S, t, m) => { drawWorld(c, S, t); if (m && S.result === 0 && S.winBy === 'top' && m.human[0]) m.topWin = true; },
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.a !== ARENAS[cfg.arena]) { idleS = newRound({ cfg: { arena: cfg.arena, opt: {} }, round: 1, seed: 3 }); } idleS.p[0].y = -300 - (t * 60) % 600; idleS.p[1].y = idleS.p[0].y + 80; idleS.lava = 600; idleS.view = null; cam(idleS); drawWorld(c, idleS, t); },
  drawHud: (c, S, W, Hh, y, m, v) => { // thanh tiến độ bên phải
    const x = W - 18 - (H.safe ? H.safe.r : 0), y0 = y + 40, y1 = Math.min(Hh - 30, v.cy + v.sh / 2 - 16), hh = y1 - y0; if (hh < 80) return;
    c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, x - 6, y0 - 6, 12, hh + 12, 6); c.fill();
    const k = (yy) => y1 - Math.max(0, Math.min(1, -yy / -S.top)) * hh;
    c.fillStyle = '#ff6b3d'; c.fillRect(x - 4, k(S.lava), 8, y1 - k(S.lava));
    txt(c, '🏁', x, y0 - 14, 14, '#fff');
    for (const p of S.p) { ball(c, x, k(p.y), 7, COL[p.i]); }
  },
  thumb: (c, w, h, i) => { const S = newRound({ cfg: { arena: i, opt: {} }, round: 1, seed: 3 }); S.p[0].y = -500; S.p[1].y = -420; S.lava = 300; const ov = [VW, VH]; VW = 1600; VH = 900; cam(S); S.view.z = 0.75; c.save(); c.scale(w / VW, h / VH); drawWorld(c, S, 0); c.restore(); [VW, VH] = ov; }
});
