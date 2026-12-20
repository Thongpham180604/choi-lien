// Khúc Côn Cầu Băng – sân, va chạm thành sân bo góc, vật lý người trượt & bóng puck, khung thành, AI (thuần, kiểm thử được).
export const RINK = { hx: 30, hy: 13, cr: 8, goalX: 26, netW: 1.85, netD: 1.15, blue: 7.6 };
export const SK_R = 0.62, PK_R = 0.2;
// đẩy điểm (x,y) bán kính r vào trong sân bo góc; trả về pháp tuyến nếu chạm
export function wall(o, r) {
  const { hx, hy, cr } = RINK;
  const ix = hx - cr, iy = hy - cr;
  let nx = 0, ny = 0, hitW = false;
  const ax = Math.abs(o.x), ay = Math.abs(o.y);
  if (ax > ix && ay > iy) {
    const cx = Math.sign(o.x) * ix, cy = Math.sign(o.y) * iy, dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy);
    if (d > cr - r) { nx = -dx / d; ny = -dy / d; o.x = cx - nx * (cr - r); o.y = cy - ny * (cr - r); hitW = true; }
  } else {
    if (ax > hx - r) { o.x = Math.sign(o.x) * (hx - r); nx = -Math.sign(o.x); hitW = true; }
    if (ay > hy - r) { o.y = Math.sign(o.y) * (hy - r); ny = -Math.sign(o.y); hitW = true; }
  }
  if (!hitW) return null;
  const l = Math.hypot(nx, ny) || 1; return { nx: nx / l, ny: ny / l };
}
export function reflect(o, n, e) { const vn = o.vx * n.nx + o.vy * n.ny; if (vn < 0) { o.vx -= (1 + e) * vn * n.nx; o.vy -= (1 + e) * vn * n.ny; return -vn; } return 0; }
// khung thành: side = -1 (trái) / 1 (phải). Ba thanh: hai cột dọc và lưới sau
export function netSegs(side) {
  const g = RINK.goalX * side, w = RINK.netW / 2, d = RINK.netD * side;
  return [[g, -w, g + d, -w], [g, w, g + d, w], [g + d, -w, g + d, w]];
}
function segPush(o, r, s, e) {
  const [x0, y0, x1, y1] = s, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.y - y0) * dy) / l2)), px = x0 + dx * t, py = y0 + dy * t;
  const ddx = o.x - px, ddy = o.y - py, d = Math.hypot(ddx, ddy);
  if (d >= r || d < 1e-6) return 0;
  const nx = ddx / d, ny = ddy / d; o.x = px + nx * r; o.y = py + ny * r;
  return reflect(o, { nx, ny }, e);
}
export function netCollide(o, r, e) { let hit = 0; for (const side of [-1, 1]) for (const s of netSegs(side)) hit = Math.max(hit, segPush(o, r, s, e)); return hit; }
// bàn thắng: puck nằm trong lưới (giữa vạch cầu môn và lưới sau)
export function goalSide(pk) {
  for (const side of [-1, 1]) { const g = RINK.goalX * side, inX = side > 0 ? pk.x > g + PK_R * 0.5 && pk.x < g + RINK.netD : pk.x < g - PK_R * 0.5 && pk.x > g - RINK.netD; if (inX && Math.abs(pk.y) < RINK.netW / 2 - 0.05) return side; }
  return 0;
}
// người trượt: tăng tốc về hướng (ix,iy), lướt trên băng
export function stepSkater(s, ix, iy, dt, st) {
  const l = Math.hypot(ix, iy);
  if (l > 0.05) { const k = Math.min(1, l); const tx = ix / l * st.max * k, ty = iy / l * st.max * k; const ax = tx - s.vx, ay = ty - s.vy, al = Math.hypot(ax, ay), amax = st.acc * dt; if (al > amax) { s.vx += ax / al * amax; s.vy += ay / al * amax; } else { s.vx = tx; s.vy = ty; } s.face += angD(s.face, Math.atan2(iy, ix)) * Math.min(1, dt * 12); }
  else { const sp = Math.hypot(s.vx, s.vy), f = Math.max(0, sp - st.glide * dt); if (sp > 0) { s.vx *= f / sp; s.vy *= f / sp; } }
  s.x += s.vx * dt; s.y += s.vy * dt;
}
export const angD = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function stepPuck(pk, dt) {
  const sp = Math.hypot(pk.vx, pk.vy);
  if (sp > 0) { const f = Math.max(0, sp - (0.7 + sp * 0.04) * dt); pk.vx *= f / sp; pk.vy *= f / sp; }
  pk.x += pk.vx * dt; pk.y += pk.vy * dt;
}
// đội & giải
export const TEAMS = [
  { id: 'pen', name: 'Chim Cánh Cụt', name_en: 'Penguins', col: '#1b1b25', col2: '#ffd23f', sk: 0.35 },
  { id: 'fox', name: 'Cáo Tuyết', name_en: 'Snow Foxes', col: '#e8e8f0', col2: '#ff6a2a', sk: 0.45 },
  { id: 'yak', name: 'Bò Tây Tạng', name_en: 'Yaks', col: '#7a4a2a', col2: '#f2dc9a', sk: 0.55 },
  { id: 'orc', name: 'Cá Voi Sát Thủ', name_en: 'Orcas', col: '#0f2a4a', col2: '#e8e8f0', sk: 0.64 },
  { id: 'wol', name: 'Sói Bắc Cực', name_en: 'Arctic Wolves', col: '#6a7a8a', col2: '#7ad7ff', sk: 0.72 },
  { id: 'bea', name: 'Gấu Trắng', name_en: 'Polar Bears', col: '#f4f8ff', col2: '#3a6ad0', sk: 0.8 },
  { id: 'dra', name: 'Rồng Băng', name_en: 'Ice Dragons', col: '#2a1a5a', col2: '#3fe0ff', sk: 0.9 }
];
export const UPG = [
  { id: 'skate', icon: '⛸️', name: 'Giày trượt', name_en: 'Skates', d: 'Tốc độ & tăng tốc', d_en: 'Speed & acceleration', base: 180 },
  { id: 'shot', icon: '🏒', name: 'Gậy carbon', name_en: 'Carbon stick', d: 'Lực sút & độ chính xác', d_en: 'Shot power & accuracy', base: 200 },
  { id: 'hands', icon: '🧤', name: 'Găng kỹ thuật', name_en: 'Soft hands', d: 'Giữ puck & cướp puck', d_en: 'Puck control & steals', base: 160 },
  { id: 'goalie', icon: '🥅', name: 'Thủ môn', name_en: 'Goalie', d: 'Phản xạ cản phá', d_en: 'Save reflexes', base: 220 }
];
export const upCost = (u, lv) => Math.round(u.base * Math.pow(1.8, lv));
export function teamStats(up = {}, sk = 0.5) {
  const l = (k) => up[k] || 0;
  return { max: 8.2 + l('skate') * 0.35 + sk * 0.6, acc: 15 + l('skate') * 1.2, glide: 1.4, shot: 24 + l('shot') * 1.6 + sk * 2, acc2: 0.08 - l('shot') * 0.01, hands: 0.5 + l('hands') * 0.1, goalie: 0.64 + l('goalie') * 0.06 };
}
export function aiStats(sk) { return { max: 7.6 + sk * 1.6, acc: 13 + sk * 5, glide: 1.4, shot: 22 + sk * 6, acc2: 0.12 - sk * 0.07, hands: 0.4 + sk * 0.4, goalie: 0.6 + sk * 0.3 }; }
// điểm dự đoán thủ môn: chạy theo puck trên cung trước khung
export function goaliePos(side, pk, arc = 1.25) {
  const gx = RINK.goalX * side, a = Math.atan2(pk.y, (pk.x - gx) * -side), ca = Math.max(-1.1, Math.min(1.1, a));
  return { x: gx - side * Math.cos(ca) * arc, y: Math.sin(ca) * arc };
}
