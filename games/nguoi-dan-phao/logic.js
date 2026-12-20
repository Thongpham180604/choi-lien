// Người Đạn Pháo – vật lý bay, nâng cấp, nhiệm vụ, sinh thế giới (thuần, kiểm thử được).
export const G = 15.5;
export const BIOMES = [
  { id: 'meadow', at: 0, name: 'Đồng cỏ', name_en: 'Meadow', sky: ['#62b6ff', '#d6efff'], far: '#9cc8e8', mid: '#5fae5a', ground: '#5cbf4a', dirt: '#8a5a32', g: 1 },
  { id: 'canyon', at: 1200, name: 'Hẻm núi', name_en: 'Canyon', sky: ['#ff9a5a', '#ffe0a8'], far: '#e3a27a', mid: '#c4643c', ground: '#e2b25e', dirt: '#a8683a', g: 1 },
  { id: 'snow', at: 2800, name: 'Núi tuyết', name_en: 'Snow peaks', sky: ['#7fa8ff', '#eaf3ff'], far: '#c8d8f4', mid: '#8fb0d8', ground: '#f2f7ff', dirt: '#a9bcd6', g: 1 },
  { id: 'city', at: 4800, name: 'Thành phố đêm', name_en: 'Night city', sky: ['#120f38', '#4b2a7c'], far: '#2a2560', mid: '#1b1840', ground: '#3b3a4e', dirt: '#24232f', g: 1 },
  { id: 'moon', at: 7500, name: 'Mặt trăng', name_en: 'The Moon', sky: ['#03040c', '#151a36'], far: '#2a2f4a', mid: '#4a4f66', ground: '#b9bccb', dirt: '#7e8194', g: 0.55 }
];
export function biomeAt(x) { let b = 0; for (let i = 0; i < BIOMES.length; i++) if (x >= BIOMES[i].at) b = i; return b; }
// ---------- nâng cấp ----------
export const UPG = [
  { id: 'cannon', icon: '💥', name: 'Thuốc súng', name_en: 'Gunpowder', d: 'Tốc độ bắn ra', d_en: 'Launch speed', max: 6, base: 60 },
  { id: 'rocket', icon: '🚀', name: 'Tên lửa đeo lưng', name_en: 'Rocket pack', d: 'Số lần đẩy giữa trời', d_en: 'Mid-air boosts', max: 5, base: 120 },
  { id: 'glide', icon: '🪂', name: 'Cánh lượn', name_en: 'Wingsuit', d: 'Thời gian lượn', d_en: 'Glide time', max: 5, base: 150 },
  { id: 'bounce', icon: '🟣', name: 'Bộ đồ cao su', name_en: 'Rubber suit', d: 'Nảy cao hơn khi chạm đất', d_en: 'Bounce higher on landing', max: 6, base: 90 },
  { id: 'aero', icon: '🪖', name: 'Mũ khí động', name_en: 'Aero helmet', d: 'Giảm lực cản gió', d_en: 'Less air drag', max: 5, base: 100 },
  { id: 'magnet', icon: '🧲', name: 'Nam châm', name_en: 'Magnet', d: 'Hút xu từ xa', d_en: 'Pull coins from afar', max: 4, base: 140 }
];
export const upCost = (u, lv) => Math.round(u.base * Math.pow(1.85, lv));
export function stats(up = {}) {
  const l = (k) => up[k] || 0;
  return {
    speed: 52 + l('cannon') * 9,
    rockets: l('rocket'),
    glide: l('glide') ? 1 + l('glide') * 1.1 : 0,
    bnc: 0.4 + l('bounce') * 0.055,
    fric: 0.84 + l('bounce') * 0.015,
    drag: 0.0011 * (1 - l('aero') * 0.13),
    magnet: 1.2 + l('magnet') * 1.4
  };
}
export const DUEL_UP = { cannon: 3, rocket: 2, glide: 2, bounce: 3, aero: 2, magnet: 1 };
// ---------- nhiệm vụ (lần lượt, 3 cái cùng lúc) ----------
export const MISSIONS = [
  ['dist', 150], ['coins', 20], ['height', 40],
  ['dist', 300], ['tramp', 2], ['balloon', 3],
  ['perfect', 1], ['dist', 500], ['ring', 2],
  ['total', 3000], ['tnt', 1], ['height', 100],
  ['dist', 900], ['tramp', 4], ['coins', 120],
  ['dist', 1300], ['balloon', 8], ['ring', 5],
  ['dist', 2000], ['height', 220], ['tnt', 3],
  ['dist', 3000], ['total', 40000], ['tramp', 7],
  ['dist', 4000], ['coins', 400], ['height', 400],
  ['dist', 5500], ['ring', 10], ['dist', 8000]
];
export function missionText(m, T) {
  const [k, n] = m;
  return {
    dist: T('Bay xa ' + n + ' m trong một lần', 'Fly ' + n + ' m in one shot'),
    coins: T('Nhặt ' + n + ' xu trong một lần', 'Grab ' + n + ' coins in one shot'),
    height: T('Lên cao ' + n + ' m', 'Reach ' + n + ' m high'),
    tramp: T('Nảy ' + n + ' bạt nhún trong một lần', 'Hit ' + n + ' trampolines in one shot'),
    balloon: T('Nổ ' + n + ' bóng bay trong một lần', 'Pop ' + n + ' balloons in one shot'),
    ring: T('Xuyên ' + n + ' vòng tăng tốc trong một lần', 'Fly through ' + n + ' boost rings in one shot'),
    perfect: T('Bắn lực HOÀN HẢO', 'Fire a PERFECT shot'),
    total: T('Tổng quãng bay ' + n + ' m', 'Fly ' + n + ' m in total'),
    tnt: T('Kích nổ ' + n + ' thùng thuốc nổ trong một lần', 'Set off ' + n + ' powder kegs in one shot')
  }[k];
}
// run: số liệu một lần bắn; total: tổng tích luỹ
export function missionDone(m, run, total) {
  const [k, n] = m;
  if (k === 'total') return total >= n;
  if (k === 'perfect') return run.perfect >= n;
  return (run[k] || 0) >= n;
}
export const RANKS = ['Tân binh', 'Diễn viên xiếc', 'Người bay', 'Đạn pháo', 'Sao chổi', 'Tên lửa người', 'Huyền thoại', 'Phi hành gia', 'Vua bầu trời', 'Bất tử', 'Vô cực'];
export const RANKS_EN = ['Rookie', 'Circus act', 'Flyer', 'Human shell', 'Comet', 'Human rocket', 'Legend', 'Astronaut', 'Sky king', 'Immortal', 'Infinity'];
// ---------- sinh thế giới theo khúc 40 m ----------
export function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
export function rng(seed) { let s = seed >>> 0 || 7; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
export const CHUNK = 30;
export function genChunk(seed, ci) {
  const out = []; if (ci < 2) return out;
  const r = rng(seed * 7919 + ci * 104729 + 13), x0 = ci * CHUNK, far = Math.min(1, ci / 150);
  // mặt đất
  const gk = r();
  if (gk < 0.24) out.push({ t: 'tramp', x: x0 + 5 + r() * 20, y: 0, w: 4.2, h: 1.1 });
  else if (gk < 0.34) out.push({ t: 'tnt', x: x0 + 5 + r() * 20, y: 0, w: 1.6, h: 1.6 });
  else if (gk < 0.34 + 0.16 + far * 0.08) out.push({ t: 'hay', x: x0 + 5 + r() * 20, y: 0, w: 3.6, h: 2.2 });
  // trên không
  const ak = r();
  if (ak < 0.22) out.push({ t: 'ring', x: x0 + r() * CHUNK, y: 10 + r() * (30 + far * 80), w: 3, h: 6 });
  else if (ak < 0.5) out.push({ t: 'balloon', x: x0 + r() * CHUNK, y: 8 + r() * (40 + far * 120), w: 1.6, h: 2.2, c: Math.floor(r() * 5) });
  // chuỗi xu theo vòng cung
  if (r() < 0.45) { const cx = x0 + r() * 20, cy = 4 + r() * (18 + far * 60), n = 5 + Math.floor(r() * 5); for (let i = 0; i < n; i++) out.push({ t: 'coin', x: cx + i * 2.2, y: cy + Math.sin((i / (n - 1)) * Math.PI) * 4, w: 0.8, h: 0.8 }); }
  return out;
}
// ---------- vật lý một bước (y lên trên) ----------
// p: {x,y,vx,vy,glideT,gliding,onGround,stop}, ctl:{glide}, S: stats, grav: hệ số trọng lực
export function stepFlyer(p, dt, ctl, S, grav = 1) {
  let g = G * grav;
  p.gliding = false;
  if (!p.onGround && ctl.glide && p.glideT > 0 && p.vy < 4) {
    p.gliding = true; p.glideT = Math.max(0, p.glideT - dt);
    g *= 0.28; p.vx += 3.2 * dt; if (p.vy < -6) p.vy += 22 * dt;
  }
  const v = Math.hypot(p.vx, p.vy), k = S.drag * v;
  p.vx -= p.vx * k * dt; p.vy -= p.vy * k * dt;
  p.vy -= g * dt;
  p.x += p.vx * dt; p.y += p.vy * dt;
  let ev = null;
  if (p.y <= 0) {
    p.y = 0;
    if (p.vy < -5.5) { p.vy = -p.vy * S.bnc; p.vx *= S.fric; ev = 'bounce'; if (p.vy < 3.5) p.vy = 0; }
    else p.vy = 0;
    if (p.vy === 0) { p.onGround = true; p.vx = Math.max(0, p.vx - 16 * dt * grav - p.vx * 0.9 * dt); if (p.vx < 0.4) { p.vx = 0; p.stop = true; } }
  } else p.onGround = false;
  return ev;
}
// hiệu ứng chạm vật thể lên người bay; trả về true nếu vật thể bị tiêu thụ
export function touch(p, o) {
  switch (o.t) {
    case 'tramp': p.vy = Math.max(Math.abs(p.vy) * 1.05, 20 + p.vx * 0.12); p.vx = p.vx * 1.04 + 2; p.y = Math.max(p.y, o.h); p.onGround = false; return false;
    case 'tnt': p.vy = Math.max(p.vy, 0) + 30; p.vx += 14; p.y = Math.max(p.y, o.h); p.onGround = false; return true;
    case 'hay': p.vx *= 0.35; p.vy = Math.min(p.vy * 0.3, 2); return true;
    case 'ring': p.vx += 13; p.vy = Math.max(p.vy, 0) + 5; return true;
    case 'balloon': p.vy = Math.max(p.vy, 9); return true;
    case 'coin': return true;
  }
  return false;
}
// khoảng cách lý thuyết không cản (để kiểm thử)
export function rangeNoDrag(v, deg) { const a = deg * Math.PI / 180; return v * v * Math.sin(2 * a) / G; }
// đánh giá lực bắn: lực 0..1 → hệ số, hoàn hảo nếu ≥ 0.96
export function powerMul(f) { return f >= 0.96 ? 1.1 : 0.45 + 0.55 * f; }
