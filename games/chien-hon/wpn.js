// Chiến Hồn – vẽ vũ khí theo tỉ lệ và chất liệu thật (thép rèn, da, gỗ, đồng thau…).
// (đợt 30) mảng hằng cho vòng lặp vẽ mỗi khung – không tạo mảng mới mỗi lần
const LA0_wpn = [0.25, 0.5, 0.75], LA1_wpn = [0.2, 0.8], LA2_wpn = [-1, 1], LA3_wpn = [-1, 0, 1], LA4_wpn = [-0.75, -0.4, 0, 0.4, 0.75], LA5_wpn = [-5, 0, 5], LA6_wpn = [0.25, 0.7], LA7_wpn = [-3.5, -1, 1.5, 4], LA8_wpn = [-4.5, 0, 4.5], LA9_wpn = [-1, -0.33, 0.33, 1], LA10_wpn = [-1.8, 0.2, 2], LA11_wpn = [-3.2, -1.2, 0.6], LA12_wpn = [14, 30, 46], LA13_wpn = [-20, 0, 20], LA14_wpn = [-8, 0, 8];
// Đơn vị: 1 đơn vị ≈ 1 cm (người cao ~170). Hệ toạ độ riêng của vũ khí: gốc = tâm bàn tay trước,
// +x dọc vũ khí về phía mũi, +y = pháp tuyến n (với lưỡi một mặt: +y là lưỡi sắc, -y là sống).
// Ánh sáng: cùng quy ước với thân người (LX, LY trong hệ nhân vật) → mặt vát hướng về đèn sáng hơn,
// vệt bóng loáng trượt dọc lưỡi khi vũ khí xoay. Không shadowBlur/filter; gradient tạo theo khung (rẻ).
const R = Math.PI / 180;
const LX = 0.5, LY = -0.866;
export const tipOut = [0, 0, 0, 0];

// ---------- màu ----------
const HX = new Map(), MC = new Map(), AC = new Map();
function hx(c) { let v = HX.get(c); if (v) return v; let s = c.replace('#', ''); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; v = [parseInt(s.slice(0, 2), 16) || 0, parseInt(s.slice(2, 4), 16) || 0, parseInt(s.slice(4, 6), 16) || 0]; HX.set(c, v); return v; }
const h2 = (x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0');
function mx(a, b, t) { t = Math.round(t * 40) / 40; const k = a + b + t; let v = MC.get(k); if (v) return v; if (MC.size > 5000) MC.clear(); const A = hx(a), B = hx(b); v = '#' + h2(A[0] + (B[0] - A[0]) * t) + h2(A[1] + (B[1] - A[1]) * t) + h2(A[2] + (B[2] - A[2]) * t); MC.set(k, v); return v; }
const lt = (c, k) => k >= 0 ? mx(c, '#fff8ee', Math.min(1, k)) : mx(c, '#07060a', Math.min(1, -k));
function al(c, a) { a = Math.round(Math.max(0, Math.min(1, a)) * 40) / 40; const k = c + a; let v = AC.get(k); if (v) return v; if (AC.size > 3000) AC.clear(); const A = hx(c); v = 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')'; AC.set(k, v); return v; }
function lum(c) { const A = hx(c); return (A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15) / 255; }
function sat(c) { const A = hx(c); return (Math.max(A[0], A[1], A[2]) - Math.min(A[0], A[1], A[2])) / 255; }
function grey(c, t) { const A = hx(c), l = A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15; return mx(c, '#' + h2(l) + h2(l) + h2(l), t); }

// ---------- bảng chất liệu ----------
const STEEL = '#9aa1a8', STEEL_D = '#3d4148', IRON = '#3e3f44', BRASS = '#a3834a', BRONZE = '#86643a', LEATHER = '#4a3326', WOOD = '#7a5a3c', CORD = '#26252b', SAME = '#c6bca4', EDGE = 'rgba(16,13,16,0.74)';
// thép của lưỡi theo màu thiết kế: sáng → thép mài, tối → thép nhuộm đen; sắc độ chỉ phảng phất
function steelOf(c) { const k = 's' + c; let v = MC.get(k); if (v) return v; const l = lum(c), base = l > 0.62 ? STEEL : l < 0.3 ? '#45474e' : mx(STEEL, '#5c6068', (0.62 - l) / 0.32); v = mx(base, grey(c, 0.35), Math.min(0.22, 0.1 + sat(c) * 0.18)); MC.set(k, v); return v; }
// gỗ / sơn mài cán: bớt rực, ngả về gỗ
function woodOf(c) { const k = 'w' + c; let v = MC.get(k); if (v) return v; v = mx(grey(c, 0.45), WOOD, 0.35); if (lum(v) > 0.55) v = lt(v, -0.2); MC.set(k, v); return v; }

// ---------- trạng thái khung hình ----------
let K = 0, KX = 0, T = 0, Q = true, ACT = false; // K: ánh sáng theo +y, KX: theo +x, Q: đủ lớn để vẽ chi tiết
const tone = (c, s) => lt(c, s >= 0 ? s * 0.5 : s * 0.55);
let PX = 0.5; // 1 điểm ảnh màn hình tính theo đơn vị vũ khí: viền tối thiểu ~1.1 px để vũ khí mảnh vẫn đọc rõ khi nhỏ
function outline(ctx, w) { ctx.strokeStyle = EDGE; ctx.lineWidth = Math.max((w || 0.8) * 0.6, PX * 1.05); ctx.stroke(); }
function fillE(ctx, c, w) { ctx.fillStyle = c; ctx.fill(); outline(ctx, w); }
function poly(ctx, P) { ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) ctx.lineTo(P[i], P[i + 1]); ctx.closePath(); }
// gradient ngang trục (mặt cắt tròn): tối phía khuất, sáng phía đèn, phản quang nhẹ mép tối
// gradient theo toạ độ riêng của vũ khí → dùng lại được giữa các khung (lưu đệm theo màu/bán kính/mức sáng)
const GC = new Map(); let GCX = null;
const kq = () => Math.round(K * 8) / 8;
function gcache(key, mk) { if (GCX !== CTX) { GC.clear(); GCX = CTX; } let g = GC.get(key); if (!g) { if (GC.size > 600) GC.clear(); g = mk(); GC.set(key, g); } return g; }
let CTX = null;
function cylG(ctx, r0, r1, c, gloss) { return gcache('c' + c + r0 + '|' + r1 + (gloss ? 'g' : '') + kq(), () => cylG0(ctx, r0, r1, c, gloss)); }
function cylG0(ctx, r0, r1, c, gloss) {
  const K = kq(), g = ctx.createLinearGradient(0, -r0, 0, r1), s = K >= 0 ? 1 : -1, a = Math.abs(K) * 0.6 + 0.4;
  const hi = lt(c, (gloss ? 0.42 : 0.22) * a), dk = lt(c, -0.5 * a), md = c;
  if (s > 0) { g.addColorStop(0, lt(c, -0.25)); g.addColorStop(0.18, dk); g.addColorStop(0.5, md); g.addColorStop(0.78, hi); g.addColorStop(1, lt(c, -0.1)); }
  else { g.addColorStop(0, lt(c, -0.1)); g.addColorStop(0.22, hi); g.addColorStop(0.5, md); g.addColorStop(0.82, dk); g.addColorStop(1, lt(c, -0.25)); }
  return g;
}
// thanh tròn (cán gỗ, ống kim loại) từ x0 đến x1, bán kính r (có thể thon r1 ở đầu x1)
function rod(ctx, x0, x1, r, c, mat, r1) {
  r1 = r1 == null ? r : r1; ctx.beginPath(); ctx.moveTo(x0, -r); ctx.lineTo(x1, -r1); ctx.lineTo(x1, r1); ctx.lineTo(x0, r); ctx.closePath();
  ctx.fillStyle = cylG(ctx, Math.max(r, r1), Math.max(r, r1), c, mat === 'metal'); ctx.fill(); outline(ctx, 0.7);
  if (!Q) return;
  if (mat === 'wood') { // thớ gỗ: vài đường dọc lượn nhẹ, đốt mắt gỗ
    ctx.strokeStyle = al(lt(c, -0.6), 0.32); ctx.lineWidth = 0.35; ctx.beginPath(); const L = x1 - x0, sd = Math.abs(Math.round(x0 * 7 + L)) % 5;
    for (let k = 0; k < 2; k++) { const y = (-0.35 + k * 0.6) * r, w = 0.18 * r; ctx.moveTo(x0 + 1, y); for (let i = 1; i <= 4; i++) { const x = x0 + L * i / 4; ctx.lineTo(x, y + Math.sin(i * 1.9 + k * 2.3 + sd) * w); } } ctx.stroke();
    if (L > 60) { ctx.fillStyle = al(lt(c, -0.6), 0.35); ctx.beginPath(); ctx.ellipse(x0 + L * (0.3 + (sd % 2) * 0.25), r * 0.15, 1.6, r * 0.3, 0, 0, 7); ctx.fill(); }
  } else if (mat === 'metal') { ctx.strokeStyle = al('#ffffff', 0.18 + Math.abs(K) * 0.25); ctx.lineWidth = 0.5; ctx.beginPath(); const y = (K >= 0 ? 0.45 : -0.45) * r; ctx.moveTo(x0 + 1, y); ctx.lineTo(x1 - 1, y * r1 / r); ctx.stroke(); }
}
// tay cầm quấn da: dây da quấn xoắn, mỗi vòng có gờ sáng
function leatherGrip(ctx, x0, x1, r, c) {
  c = elDye(c || LEATHER); rod(ctx, x0, x1, r, c, 0); if (!Q) return;
  const st = Math.max(2.2, r * 1.15); ctx.lineWidth = 0.45; ctx.strokeStyle = al('#000000', 0.45); ctx.beginPath();
  for (let x = x0 + 0.6; x < x1 - 0.4; x += st) { ctx.moveTo(x, -r); ctx.lineTo(Math.min(x1, x + st * 0.7), r); } ctx.stroke();
  ctx.strokeStyle = al(lt(c, 0.5), 0.22); ctx.beginPath(); const y = K >= 0 ? r * 0.45 : -r * 0.45;
  for (let x = x0 + 0.6; x < x1 - st * 0.5; x += st) { ctx.moveTo(x + st * 0.15, y - 0.6); ctx.lineTo(x + st * 0.5, y + 0.6); } ctx.stroke();
}
// chuôi kiếm Nhật: dây quấn đan hình thoi lộ da cá đuối (same)
function itoGrip(ctx, x0, x1, r, cord) {
  cord = elDye(cord || CORD); rod(ctx, x0, x1, r, SAME, 0); const n = Math.max(2, Math.round((x1 - x0) / (r * 2.1))), s = (x1 - x0) / n;
  ctx.fillStyle = cord || CORD; ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = x0 + i * s, b = a + s, m = a + s / 2; ctx.moveTo(a, -r); ctx.lineTo(b, -r); ctx.lineTo(m, -r * 0.18); ctx.closePath(); ctx.moveTo(a, r); ctx.lineTo(b, r); ctx.lineTo(m, r * 0.18); ctx.closePath(); ctx.moveTo(a - 0.2, -r * 0.5); ctx.lineTo(a + s * 0.28, 0); ctx.lineTo(a - 0.2, r * 0.5); ctx.lineTo(a - s * 0.28, 0); ctx.closePath(); }
  ctx.fill(); if (!Q) return;
  ctx.strokeStyle = al('#ffffff', 0.12 + Math.max(0, K) * 0.12); ctx.lineWidth = 0.35; ctx.beginPath(); for (let i = 0; i < n; i++) { const a = x0 + i * s; ctx.moveTo(a + s * 0.15, r * 0.8); ctx.lineTo(a + s * 0.42, r * 0.32); } ctx.stroke();
  ctx.fillStyle = al('#000000', 0.25); ctx.fillRect(x0, K >= 0 ? -r : r * 0.4, x1 - x0, r * 0.6);
}
// vòng kim loại (đai, khâu, chuôi bịt) dày w ở vị trí x
function band(ctx, x, w, r, c) { ctx.beginPath(); ctx.rect(x - w / 2, -r, w, r * 2); ctx.fillStyle = cylG(ctx, r, r, c, true); ctx.fill(); outline(ctx, 0.6); }
// vệt bóng loáng chạy dọc (trượt theo hướng đèn): tô lên đường dẫn hiện hành
function sheen(ctx, x0, x1, a) {
  const kx = Math.round(KX * 16) / 16, ka = Math.round(Math.abs(K) * 8) / 8;
  ctx.fillStyle = gcache('s' + x0 + '|' + x1 + '|' + a + '|' + kx + '|' + ka, () => { const u = 0.5 + 0.42 * kx, xc = x0 + (x1 - x0) * u, w = (x1 - x0) * 0.2, g = ctx.createLinearGradient(xc - w, 0, xc + w, 0), A = (a || 0.3) * (0.45 + 0.55 * ka);
    g.addColorStop(0, 'rgba(255,252,245,0)'); g.addColorStop(0.5, 'rgba(255,252,245,' + A.toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,252,245,0)'); return g; }); ctx.fill();
}
// lấp lánh trên mép: vệt sáng dẹt dọc trục (không phải chấm tròn)
// lấp lánh trên mép: vệt sáng thuôn hai đầu dọc trục (ảnh vẽ sẵn), không phải đốm elip trắng
let GLS = null; function glintS() { if (GLS) return GLS; const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(255,250,240,0)'); g.addColorStop(0.45, 'rgba(255,250,240,0.85)'); g.addColorStop(0.55, 'rgba(255,252,246,1)'); g.addColorStop(1, 'rgba(255,250,240,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 4); x.quadraticCurveTo(32, 0.5, 64, 4); x.quadraticCurveTo(32, 7.5, 0, 4); x.fill(); GLS = c; return c; }
function glintAt(ctx, x, y, r) { if (Math.abs(K) < 0.4) return; const a = Math.min(0.75, 0.9 * (Math.abs(K) - 0.3)), w = r * 9, h = Math.min(0.9, r * 0.7); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(glintS(), x - w / 2, y - h / 2, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
// tấm thép phẳng đã có path: tô nền, nửa phía đèn sáng hơn, viền
function plate(ctx, c, y0, y1, w) { const s = K >= 0; ctx.fillStyle = gcache('p' + c + y0 + '|' + y1 + s, () => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, tone(c, s ? -0.3 : 0.3)); g.addColorStop(0.55, c); g.addColorStop(1, tone(c, s ? 0.35 : -0.35)); return g; }); ctx.fill(); outline(ctx, w || 0.8); }

// ---------- biến thể hình dáng theo id gốc ----------
export const WV = { katana: 'jp', nodachi: 'jp', wakizashi: 'jp', nichirin: 'jp', thunderk: 'jp', senbon: 'jp', hyorin: 'jp', ninjato: 'jp', willow: 'willow', santoryu: 'jp', odm: 'odm', shinso: 'tanto', sabre: 'sabre', scim: 'scim', kusanagi: 'jian', peach: 'wood', bamboo: 'bamboo', flamberge: 'flame', bone: 'bone', crystal: 'crystal', obsid: 'glass', gladius: 'leaf', kukri: 'kukri', karam: 'kukri', dagger: 'dagger', stiletto: 'stiletto', butterfly: 'butterfly', twin: 'butterfly', zangetsu: 'giant', antisword: 'giant', yoru: 'yoru', dragonc: 'giant', great: 'great', claymore: 'great', zweih: 'zweih', samehada: 'scale', chainsaw: 'chainsaw', lumbersaw: 'chainsaw', rapier: 'rapier', estoc: 'rapier', vampire: 'rapier', longsw: 'long', broad: 'broad', shortsw: 'short', twinsw: 'short', sword: 'arming', machete: 'machete', cleaver: 'cleaver', dao: 'dao', falchion: 'falchion', tidesw: 'dao', serrate: 'serrate', sawblade: 'serrate',
  lance: 'lance', harpoon: 'harpoon', serpent: 'serpent', pike: 'pike', spear: 'spear', fork: 'fork', ji: 'ji', naginata: 'naginata', guandao: 'guandao', halberd: 'halberd', triscythe: 'triscythe', pick: 'pick', warpick: 'pick', daxe: 'daxe', battleaxe: 'battleaxe', tomahawk: 'tomahawk', bisento: 'bisento', wrench: 'wrench', anvil: 'anvil', sledge: 'sledge', forge: 'forge', gada: 'gada', tetsubo: 'tetsubo', mstar: 'mstar', magestaff: 'orb', kama: 'sickle', broom: 'broom', monkstaff: 'rings', ruyi: 'gold', powerpole: 'gold', reaper: 'scythe', dscythe: 'scythe', scythe: 'scythe', axe: 'axe', hammer: 'hammer', mace: 'mace', anchor: 'anchor', ship: 'anchor', trident: 'trident', staff: 'bo', longstaff: 'bo', bostaff: 'bo',
  oar: 'oar', pillar: 'pillar', club: 'club', pipe: 'pipe', shovel: 'shovel', guitar: 'guitar', sign: 'sign', meteorh: 'meteor', flail: 'flail', yoyo: 'yoyo', ironchain: 'chain', kusari: 'kusari', sansetsu: 'three', chainf: 'links', umbrella: 'umbrella', featherfan: 'feather', ironfan: 'iron', tessen: 'iron', bigwok: 'wok', leather: 'leather', bullwhip: 'leather', whip: 'thorn', rodgon: 'thorn',
  revolver: 'revolver', magnum: 'revolver', derringer: 'derringer', shotgun: 'pump', dbarrel: 'double', blunder: 'blunder', rifle: 'rifle', sniper: 'rifle', hunter: 'hunter', smg: 'smg', pdw: 'smg', nailgun: 'smg', assault: 'assault', grenade: 'drum', bazooka: 'tube', handcan: 'cannon', firework: 'tube', minigun: 'mini', gatlingb: 'mini', longbow: 'long', compound: 'compound', sling: 'sling', quincyb: 'spirit', repeater: 'repeater',
  tower: 'tower', buckler: 'buckler', legion: 'legion', mirror: 'mirror', spikesh: 'spiked', axeshield: 'axeshield', sshield: 'heater' };
// khiên dùng WV riêng (drawHuman đọc WV[id] để chọn kiểu khiên)
// chiều dài chuôi (cm) theo kiểu lưỡi; hai tay: kiếm Nhật, đại kiếm…
const HILT = { jp: 25, tanto: 11, willow: 15, odm: 13, sabre: 11, scim: 11, jian: 12, wood: 13, bamboo: 27, flame: 30, bone: 13, crystal: 12, glass: 12, leaf: 9, kukri: 11, dagger: 9, stiletto: 9, butterfly: 10, giant: 30, yoru: 26, great: 30, zweih: 34, scale: 24, rapier: 10, long: 22, broad: 11, short: 9, arming: 10, machete: 12, cleaver: 12, dao: 14, falchion: 11, serrate: 11 };
const JPH = { nodachi: 34, wakizashi: 16, ninjato: 21, katana: 25 };
// nửa bề rộng lưỡi tối đa (cm) – bản lưỡi thật: kiếm 5 cm, katana 3.2 cm…
const WCAP = { jp: 1.8, tanto: 1.3, willow: 1.9, odm: 1.5, sabre: 1.9, scim: 2.6, jian: 1.6, wood: 2, bamboo: 1.8, flame: 2.5, bone: 3, crystal: 2.5, glass: 2.7, leaf: 2.7, kukri: 2.6, dagger: 1.7, stiletto: 0.9, butterfly: 2.7, giant: 9, yoru: 4.2, great: 3.3, zweih: 3, scale: 6.5, rapier: 1.1, long: 2.4, broad: 3, short: 2.4, arming: 2.5, machete: 2.9, cleaver: 6, dao: 3.4, falchion: 3.4, serrate: 3 };

// ---------- lưỡi kiếm ----------
const BT = new Float32Array(48), BB = new Float32Array(48), NB = 14;
function profile(v, L, W, curve) {
  const n = NB; for (let i = 0; i <= n; i++) { const u = i / n; let c = 0, top = W, bot = W;
    switch (v) {
      case 'jp': case 'tanto': case 'willow': case 'odm': { c = -(v === 'tanto' ? 0.6 : v === 'odm' ? 0 : 1) * curve * 5.5 * u * u; const tp = v === 'odm' ? 0.04 : 0.09, k = u > 1 - tp ? Math.max(0, (1 - u) / tp) : 1, tap = 1 - u * 0.28; top = W * tap * (u > 1 - tp ? Math.sqrt(k) : 1); bot = W * tap * (u > 1 - tp ? k * k : 1) * 0.95;
        if (v === 'willow') { top = W * (1 - u * 0.15) * (u > 0.82 ? Math.pow((1 - u) / 0.18, 0.7) : 1); bot = W * (u > 0.82 ? (1 - u) / 0.18 : 1); } if (v === 'odm') { top = W * (u > 0.96 ? (1 - u) / 0.04 : 1); bot = W; } break; }
      case 'sabre': case 'scim': { c = -curve * (v === 'scim' ? 6 : 4.4) * u * u; const sw = v === 'scim' ? 1 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * u : 1 - u * 0.2; top = W * sw; bot = W * 0.9 * (v === 'scim' ? 1 : sw); if (u > 0.86) { const k = (1 - u) / 0.14; top *= Math.sqrt(k); bot *= k * k; } break; }
      case 'kukri': { c = 6.5 * u * u - 2.4 * u; const sw = 0.62 + 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.08)); top = W * sw; bot = W * 0.7; if (u > 0.85) { const k = (1 - u) / 0.15; top *= Math.sqrt(k); bot *= k; } break; }
      case 'leaf': { const sw = 0.9 + 0.22 * Math.sin(Math.PI * u * 0.85); top = bot = W * sw; if (u > 0.76) top = bot = W * sw * (1 - u) / 0.24; break; }
      case 'flame': { const sw = 1 + 0.22 * Math.sin(u * 26); top = W * sw; bot = W * (1 + 0.22 * Math.sin(u * 26 + 0.6)); if (u > 0.88) { top *= (1 - u) / 0.12; bot *= (1 - u) / 0.12; } break; }
      case 'stiletto': top = bot = W * (1 - u * 0.92); break;
      case 'rapier': top = bot = W * (1 - u * 0.55) * (u > 0.97 ? (1 - u) / 0.03 : 1); break;
      case 'dagger': case 'butterfly': { top = bot = W * (1 - u * 0.3); if (v === 'butterfly') { top = W * (1 + 0.1 * u); bot = W * 0.85; c = -W * 0.4 * u * u; } const tp = v === 'butterfly' ? 0.2 : 0.32; if (u > 1 - tp) { const k = (1 - u) / tp; if (v === 'butterfly') { bot *= k * k; top *= Math.sqrt(k); } else { top *= k; bot *= k; } } break; }
      case 'cleaver': case 'machete': case 'dao': case 'falchion': case 'scale': case 'giant': case 'yoru': case 'serrate': {
        const cl = v === 'cleaver', gi = v === 'giant' || v === 'scale', sw = cl ? 1 : v === 'machete' ? 1 + 0.25 * u : v === 'dao' || v === 'falchion' ? 1 + 0.45 * u * u : gi ? 1 + 0.08 * u : 1 - 0.1 * u;
        c = v === 'dao' || v === 'falchion' ? -curve * 3.6 * u * u : 0; top = W * sw; bot = W * (cl || gi || v === 'yoru' || v === 'serrate' ? 1 : 0.75);
        if (cl) { if (u > 0.94) top *= 1 - (u - 0.94) / 0.06 * 0.15; }
        else if (gi) { if (u > 0.82) { const k = (1 - u) / 0.18; top *= k; bot *= 0.6 + 0.4 * k; } }
        else { const tp = v === 'yoru' || v === 'serrate' ? 0.16 : 0.2; if (u > 1 - tp) { const k = (1 - u) / tp; top *= v === 'yoru' || v === 'serrate' ? k : Math.sqrt(k); bot *= v === 'machete' ? 0.5 + 0.5 * k : k * k; } }
        break; }
      default: { // kiếm thẳng hai lưỡi: thon dần, mũi nhọn dạng cung
        const ta = v === 'long' || v === 'zweih' ? 0.45 : v === 'great' ? 0.25 : 0.32; top = bot = W * (1 - u * ta); const tp = Math.min(0.3, W * 4 / L); if (u > 1 - tp) { const k = (1 - u) / tp; top = bot = top * Math.sqrt(k) * (0.4 + 0.6 * k); } }
    }
    BT[i * 2] = BB[i * 2] = u * L; BT[i * 2 + 1] = c + top; BB[i * 2 + 1] = c - bot; }
  return n;
}
function bpath(ctx, n, x0) { ctx.beginPath(); ctx.moveTo(x0 + BT[0], BT[1]); for (let i = 1; i <= n; i++) ctx.lineTo(x0 + BT[i * 2], BT[i * 2 + 1]); for (let i = n; i >= 0; i--) ctx.lineTo(x0 + BB[i * 2], BB[i * 2 + 1]); ctx.closePath(); }
const sY = (i, s) => (BT[i * 2 + 1] + BB[i * 2 + 1]) / 2 + (BT[i * 2 + 1] - BB[i * 2 + 1]) / 2 * s;
function bline(ctx, n, x0, s, k0, k1, move) { const a = Math.round(k0 * n), b = Math.round(k1 * n); for (let i = a; i <= b; i++) { const x = x0 + BT[i * 2], y = sY(i, s); if (i === a && move !== false) ctx.moveTo(x, y); else ctx.lineTo(x, y); } }
// nửa lưỡi từ đường s0 tới s1 (−1 = mép −y, 1 = mép +y)
function bhalf(ctx, n, x0, s0, s1, k1) { const b = Math.round((k1 || 1) * n); ctx.beginPath(); ctx.moveTo(x0 + BT[0], sY(0, s0)); for (let i = 1; i <= b; i++) ctx.lineTo(x0 + BT[i * 2], sY(i, s0)); for (let i = b; i >= 0; i--) ctx.lineTo(x0 + BT[i * 2], sY(i, s1)); ctx.closePath(); }

function blade(ctx, d, v, id, L, W, base, active) {
  const n = profile(v, L, W, d.curve || 1), bx = BX, jp = v === 'jp' || v === 'tanto' || v === 'willow' || v === 'odm', single = jp || v === 'sabre' || v === 'scim' || v === 'kukri' || v === 'cleaver' || v === 'machete' || v === 'dao' || v === 'falchion' || v === 'butterfly' || v === 'giant' || v === 'scale';
  const glass = v === 'glass', crys = v === 'crystal', wood = v === 'wood' || v === 'bamboo', bone = v === 'bone';
  let S = wood ? woodOf(d.c || '#c9a46a') : bone ? '#d8ceb6' : glass ? '#2a2430' : crys ? mx('#b7c9d4', d.c || '#bfe8ff', 0.3) : elSteel(steelOf(d.c || '#dfe6f2'));
  if (v === 'bamboo') S = '#b7a46a';
  // nền
  if (wood || bone || crys) { bpath(ctx, n, bx); ctx.fillStyle = crys ? al(S, 0.72) : S; ctx.fill(); }
  if (wood || bone) { // gỗ/xương: mặt cong, thớ dọc
    bpath(ctx, n, bx); ctx.save(); ctx.clip(); ctx.fillStyle = cylG(ctx, W, W, S, false); ctx.fillRect(bx - 1, -W * 2, L + 2, W * 4);
    if (Q) { ctx.strokeStyle = al(lt(S, -0.6), 0.35); ctx.lineWidth = 0.35; ctx.beginPath(); bline(ctx, n, bx, 0.35, 0, 0.9); bline(ctx, n, bx, -0.3, 0.05, 0.85); bline(ctx, n, bx, 0.05, 0.1, 0.7); ctx.stroke(); }
    if (v === 'bamboo') { ctx.strokeStyle = al('#3a3010', 0.55); ctx.lineWidth = 0.8; ctx.beginPath(); for (const u of LA0_wpn) { ctx.moveTo(bx + L * u, -W * 2); ctx.lineTo(bx + L * u, W * 2); } ctx.stroke(); ctx.fillStyle = '#4a3020'; ctx.fillRect(bx + L * 0.7, -W, 1.2, W * 2); }
    if (bone) { ctx.fillStyle = al('#6a5a40', 0.35); for (let i = 2; i < n; i += 2) { ctx.beginPath(); ctx.ellipse(bx + BT[i * 2], sY(i, (i % 4) ? 0.3 : -0.35), 1.1, 0.7, 0, 0, 7); ctx.fill(); } }
    ctx.restore(); bpath(ctx, n, bx); outline(ctx, 0.75); return bx + L;
  }
  const s = Math.max(-1, Math.min(1, K)), ridge = jp ? -0.38 : v === 'sabre' || v === 'scim' ? -0.25 : v === 'kukri' ? -0.15 : v === 'cleaver' || v === 'machete' || v === 'giant' || v === 'scale' ? 0.45 : v === 'dao' || v === 'falchion' || v === 'butterfly' ? 0.25 : 0;
  // mặt vát phía +y (lưỡi chính) và phía −y (sống hoặc lưỡi phụ)
  // hai mặt vát phản chiếu môi trường khác nhau → tương phản rõ (thép thật); kiếm Nhật: mặt shinogi-ji tối bóng, mặt lưỡi xám xanh
  const cB = jp ? tone(mx(S, '#7f8a96', 0.35), -0.1 + 0.45 * s) : single ? tone(S, -0.1 + 0.55 * s) : tone(S, 0.08 + 0.5 * s), cA = jp ? tone(S, -0.42 - 0.12 * s) : single ? tone(S, 0.06 - 0.25 * s) : tone(S, 0.02 - 0.5 * s);
  bhalf(ctx, n, bx, -1, ridge); ctx.fillStyle = crys ? al(cA, 0.7) : cA; ctx.fill();
  bhalf(ctx, n, bx, ridge, 1); ctx.fillStyle = crys ? al(cB, 0.7) : cB; ctx.fill();
  if (glass) { // thuỷ tinh núi lửa: các mặt ghè sắc, phản chiếu tím nhạt
    ctx.strokeStyle = 'rgba(200,180,230,0.35)'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let i = 1; i < n; i += 2) { ctx.moveTo(bx + BT[i * 2], sY(i, 0.95)); ctx.lineTo(bx + BT[i * 2 + 2] - 1, sY(i + 1, 0.1)); ctx.lineTo(bx + BT[i * 2 + 4], sY(i + 2, -0.95)); } ctx.stroke(); }
  if (crys && Q) { ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.45; ctx.beginPath(); for (let i = 1; i < n - 1; i += 2) { ctx.moveTo(bx + BT[i * 2], sY(i, 0.9)); ctx.lineTo(bx + BT[i * 2 + 2], sY(i + 1, -0.6)); } ctx.stroke(); }
  if (v === 'giant' || v === 'scale' || v === 'yoru') { // bản thép khổng lồ: vết búa rèn, mép mài sáng rộng
    ctx.fillStyle = al(lt(S, -0.5), 0.13); for (let i = 1; i < n - 2; i++) { ctx.beginPath(); ctx.ellipse(bx + BT[i * 2] + 1 + (i * 37 % 5), sY(i, -0.5 + ((i * 53) % 9) / 9), 3 + (i % 3), 0.9 + (i % 2) * 0.5, 0.15 * (i % 3 - 1), 0, 7); ctx.fill(); }
    if (v === 'scale') { ctx.strokeStyle = 'rgba(16,22,30,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 1; i < n; i++) for (let k = -2; k <= 1; k++) { const x = bx + BT[i * 2], y = sY(i, k * 0.42 + (i % 2) * 0.2); ctx.moveTo(x - 2.4, y - 1.6); ctx.lineTo(x, y); ctx.lineTo(x - 2.4, y + 1.6); } ctx.stroke(); }
  }
  // mép sắc: dải mài sáng mảnh (mặt mài thứ hai)
  const eA = 0.3 + Math.max(0, s) * 0.45, eB = 0.3 + Math.max(0, -s) * 0.45;
  bhalf(ctx, n, bx, 0.78, 1, 0.985); ctx.fillStyle = 'rgba(236,240,244,' + (eA * (glass ? 0.5 : 0.75)).toFixed(2) + ')'; ctx.fill();
  if (!single) { bhalf(ctx, n, bx, -1, -0.78, 0.985); ctx.fillStyle = 'rgba(236,240,244,' + (eB * 0.75).toFixed(2) + ')'; ctx.fill(); }
  // hamon (kiếm Nhật): dải tôi trắng mờ lượn sóng sát lưỡi
  if (jp && Q) { const a = 1, b = Math.round(n * 0.93), hb = (i, ph, k) => 0.34 + 0.14 * Math.sin(i * 2.1 + ph) + 0.06 * Math.sin(i * 5.3 + ph * 2) + k;
    // nioi: quầng tôi mờ rộng (mây sương trắng) rồi lõi hamon trắng đục, mép lượn sóng kép; boshi uốn theo mũi
    const band = (k, ph, al2) => { ctx.beginPath(); ctx.moveTo(bx + BT[a * 2], sY(a, 0.97)); for (let i = a; i <= b; i++) ctx.lineTo(bx + BT[i * 2], sY(i, 0.97)); for (let i = b; i >= a; i--) ctx.lineTo(bx + BT[i * 2] + 0.6, sY(i, Math.min(0.9, hb(i, ph, k) + (i > n * 0.82 ? (i - n * 0.82) / n * 2.2 : 0)))); ctx.closePath(); ctx.fillStyle = 'rgba(232,236,236,' + al2.toFixed(3) + ')'; ctx.fill(); };
    band(-0.12, 0.7, 0.16 + Math.max(0, s) * 0.08); band(0, 0.7, 0.42 + Math.max(0, s) * 0.2); band(0.1, 1.9, 0.14);
    ctx.strokeStyle = 'rgba(250,250,246,' + (0.32 + Math.max(0, s) * 0.2).toFixed(2) + ')'; ctx.lineWidth = 0.32; ctx.beginPath(); for (let i = a; i <= b; i++) { const X = bx + BT[i * 2] + 0.6, Y = sY(i, hb(i, 0.7, 0)); if (i === a) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); } ctx.stroke();
    // shinogi (đường gờ) + yokote (đường ngang trước mũi)
    ctx.strokeStyle = 'rgba(30,34,40,0.45)'; ctx.lineWidth = 0.4; ctx.beginPath(); bline(ctx, n, bx, ridge, 0, 0.9); const i0 = Math.round(n * 0.9); ctx.moveTo(bx + BT[i0 * 2], sY(i0, -1)); ctx.lineTo(bx + BT[i0 * 2] + 0.3, sY(i0, 1)); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.12 + Math.abs(s) * 0.2).toFixed(2) + ')'; ctx.lineWidth = 0.3; ctx.beginPath(); bline(ctx, n, bx, ridge + (s >= 0 ? 0.08 : -0.08), 0.02, 0.88); ctx.stroke(); }
  // rãnh máu (kiếm châu Âu) / gờ sống giữa
  if (!single && !glass && !crys && v !== 'stiletto' && v !== 'flame' && W >= 1.6) { const k1 = v === 'long' || v === 'great' || v === 'zweih' ? 0.62 : v === 'leaf' ? 0.5 : 0.7, k0 = v === 'zweih' ? 0.12 : 0.02;
    ctx.lineCap = 'butt'; ctx.strokeStyle = al(lt(S, -0.55), 0.62); ctx.lineWidth = W * 0.4; ctx.beginPath(); bline(ctx, n, bx, 0, k0, k1); ctx.stroke(); ctx.strokeStyle = al('#0a0a10', 0.35); ctx.lineWidth = 0.3; ctx.beginPath(); bline(ctx, n, bx, s >= 0 ? -0.2 : 0.2, k0, k1); ctx.stroke();
    ctx.strokeStyle = al('#ffffff', 0.18 + Math.abs(s) * 0.25); ctx.lineWidth = 0.35; ctx.beginPath(); bline(ctx, n, bx, s >= 0 ? 0.2 : -0.2, k0, k1); ctx.stroke(); ctx.lineCap = 'round';
    ctx.strokeStyle = al(lt(S, -0.4), 0.4); ctx.lineWidth = 0.35; ctx.beginPath(); bline(ctx, n, bx, 0, k1, 0.97); ctx.stroke(); }
  else if (v === 'stiletto' || v === 'rapier') { ctx.strokeStyle = al(lt(S, -0.5), 0.45); ctx.lineWidth = 0.35; ctx.beginPath(); bline(ctx, n, bx, 0, 0, 0.95); ctx.stroke(); }
  else if (single && !jp) { ctx.strokeStyle = al(lt(S, -0.5), 0.45); ctx.lineWidth = 0.4; ctx.beginPath(); bline(ctx, n, bx, ridge, 0.02, v === 'cleaver' ? 0.96 : 0.86); ctx.stroke(); }
  if (v === 'serrate') { ctx.fillStyle = lt(S, -0.25); ctx.beginPath(); for (let i = 1; i < 12; i++) { const u = i / 13, j = Math.round(u * n), x = bx + L * u, y = BB[j * 2 + 1]; ctx.moveTo(x - 1.6, y + 0.2); ctx.lineTo(x + 0.8, y - 2.4); ctx.lineTo(x + 1.6, y + 0.2); } ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 0.5; ctx.stroke(); }
  // vân đánh bóng: vài vệt mài dọc rất mờ (thép thật không phẳng màu)
  if (Q && !glass && !crys && L > 20) { ctx.lineWidth = 0.22; for (let q = 0; q < 3; q++) { const sv = -0.7 + q * 0.62 + ((id.length + q * 7) % 5) * 0.04; ctx.strokeStyle = q % 2 ? 'rgba(255,255,255,0.09)' : 'rgba(20,24,30,0.09)'; ctx.beginPath(); bline(ctx, n, bx, sv, 0.04 + q * 0.06, 0.7 + q * 0.08); ctx.stroke(); } }
  if (EL && !glass && !crys) elBlade(ctx, n, bx, L, W, single, ridge);
  bpath(ctx, n, bx); sheen(ctx, bx, bx + L, crys ? 0.45 : glass ? 0.4 : 0.32);
  outline(ctx, 0.75);
  if (crys) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = al(d.glow || '#bfe8ff', 0.25); ctx.lineWidth = 0.8; ctx.beginPath(); bline(ctx, n, bx, 0, 0.05, 0.9); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
  const gi = Math.round(n * (0.62 + 0.3 * KX)); glintAt(ctx, bx + BT[gi * 2], sY(gi, s >= 0 ? 0.75 : -0.75), Math.max(0.7, W * 0.35));
  return bx + L;
}
let BX = 6; // vị trí gốc lưỡi (sau chắn tay)
// chuôi + chắn tay + núm theo kiểu; trả về vị trí gốc lưỡi
function hilt(ctx, v, id, W, big) {
  const gl = (v === 'jp' && JPH[id]) || HILT[v] || 10, x1 = 4.5, x0 = x1 - gl;
  switch (v) {
    case 'jp': case 'tanto': case 'willow': case 'odm': {
      if (v === 'odm') { // cán cơ khí: ống kim loại + cò
        rod(ctx, x0, x1, 2.1, '#5a5e66', 'metal'); ctx.beginPath(); ctx.moveTo(x0 + 3, 2); ctx.lineTo(x0 + 6, 6); ctx.lineTo(x0 + 8, 6); ctx.lineTo(x0 + 6, 2); fillE(ctx, '#3a3c42', 0.6); band(ctx, x1 + 0.6, 1.4, 2.6, '#7a7e86'); return x1 + 1.4; }
      const r = v === 'tanto' ? 1.6 : 1.75, cord = id === 'senbon' ? '#5a2a3a' : id === 'nichirin' ? '#1e2230' : id === 'thunderk' ? '#3a3020' : id === 'hyorin' ? '#26303e' : CORD;
      itoGrip(ctx, x0 + 1.6, x1 - 1, r, cord); band(ctx, x0 + 0.8, 1.8, r + 0.15, '#2c2a2a'); band(ctx, x1 - 0.5, 1.2, r + 0.2, '#2c2a2a'); // kashira + fuchi
      if (Q) { ctx.fillStyle = BRASS; ctx.fillRect(x0 + 6, -0.6, 2.4, 1.2); } // menuki
      // tsuba (nhìn cạnh: đĩa sắt mỏng ~8 cm) + seppa + habaki đồng
      const tr = v === 'tanto' ? 2.6 : v === 'willow' ? 3.2 : 4.1; band(ctx, x1 + 0.2, 0.5, tr - 0.6, BRASS); ctx.beginPath(); ctx.rect(x1 + 0.45, -tr, 1.1, tr * 2); ctx.fillStyle = cylG(ctx, tr, tr, '#2e2b2a', true); ctx.fill(); outline(ctx, 0.6); band(ctx, x1 + 1.8, 0.5, tr - 0.6, BRASS);
      if (v === 'willow') { ctx.beginPath(); ctx.rect(x1 + 0.45, -tr, 1.1, tr * 2); ctx.fillStyle = BRASS; ctx.fill(); outline(ctx, 0.6); }
      ctx.beginPath(); ctx.rect(x1 + 2.1, -W - 0.35, 3, W * 2 + 0.6); ctx.fillStyle = cylG(ctx, W, W, '#b08a48', true); ctx.fill(); outline(ctx, 0.5);
      return x1 + 2.1; }
    case 'sabre': case 'scim': { // tay cầm da, chắn tay chữ thập nhỏ + vòng che đốt tay (sabre)
      leatherGrip(ctx, x0 + 1.5, x1, 1.6, '#3a2a22'); ctx.beginPath(); ctx.ellipse(x0 + 1, 0.4, 2, 2, 0, 0, 7); fillE(ctx, lt(BRASS, -0.1), 0.6);
      if (v === 'sabre') { ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x1 + 0.6, 2.4); ctx.quadraticCurveTo(x1 - 2, 7.2, x0 + 2, 2); ctx.stroke(); ctx.strokeStyle = BRASS; ctx.lineWidth = 0.8; ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(x1, -4.6); ctx.quadraticCurveTo(x1 + 2.4, -5.2, x1 + 2, -3.6); ctx.lineTo(x1 + 1.6, 3); ctx.lineTo(x1, 3); ctx.closePath(); plate(ctx, BRASS, -5, 3, 0.6); return x1 + 1.6; }
    case 'rapier': { // chuôi kiếm liễu: tay quấn dây kim loại, chắn tay vòng xoáy, núm tròn
      rod(ctx, x0 + 1.6, x1, 1.4, '#3a3230', 0); if (Q) { ctx.strokeStyle = al('#c8b890', 0.55); ctx.lineWidth = 0.3; ctx.beginPath(); for (let x = x0 + 2; x < x1; x += 0.9) { ctx.moveTo(x, -1.4); ctx.lineTo(x + 0.5, 1.4); } ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(x0 + 0.8, 0, 2.1, 2.3, 0, 0, 7); fillE(ctx, STEEL_D, 0.6); glintAt(ctx, x0 + 0.4, -0.8, 0.7);
      ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1 + 1, -9); ctx.lineTo(x1 + 1, 9); ctx.moveTo(x1 + 1, 6); ctx.bezierCurveTo(x1 - 3, 10, x0 + 3, 7, x0 + 2, 2); ctx.moveTo(x1 + 1, 3); ctx.bezierCurveTo(x1 + 4, 6, x1 + 6, 3, x1 + 4, 0.5); ctx.stroke();
      ctx.strokeStyle = '#8a8c90'; ctx.lineWidth = 0.75; ctx.stroke(); ctx.beginPath(); ctx.ellipse(x1 + 3, 1.6, 2.2, 3.4, 0, 0, 7); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.3; ctx.stroke(); ctx.strokeStyle = '#8a8c90'; ctx.lineWidth = 0.6; ctx.stroke();
      return x1 + 1.6; }
    case 'kukri': case 'machete': case 'cleaver': { // cán gỗ/sừng ốp hai mảnh, đinh tán đồng
      const r = v === 'cleaver' ? 2.2 : 1.9, hc = v === 'kukri' ? '#4a3022' : v === 'machete' ? '#2e2a28' : '#5a3e2a';
      ctx.beginPath(); ctx.moveTo(x0, -r * 0.9); ctx.quadraticCurveTo((x0 + x1) / 2, -r * 1.25, x1, -r); ctx.lineTo(x1, r); ctx.quadraticCurveTo((x0 + x1) / 2, r * 1.3, x0, r * 1.1); ctx.quadraticCurveTo(x0 - 1.6, 0, x0, -r * 0.9); ctx.closePath(); ctx.fillStyle = cylG(ctx, r, r, hc, false); ctx.fill(); outline(ctx, 0.7);
      if (Q) { ctx.fillStyle = BRASS; for (const u of v === 'kukri' ? [0.5] : [0.25, 0.7]) { ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * u, 0, 0.6, 0, 7); ctx.fill(); } if (v === 'kukri') { ctx.strokeStyle = al('#000000', 0.4); ctx.lineWidth = 0.4; ctx.beginPath(); for (const u of LA1_wpn) { ctx.moveTo(x0 + (x1 - x0) * u, -r * 1.1); ctx.lineTo(x0 + (x1 - x0) * u, r * 1.1); } ctx.stroke(); } }
      if (v === 'kukri') { band(ctx, x1 + 0.6, 1.2, r + 0.5, BRASS); return x1 + 1.2; } return x1 + 0.4; }
    case 'dao': case 'falchion': { leatherGrip(ctx, x0 + 1.2, x1 - 0.4, 1.7, '#3a2620'); ctx.beginPath(); ctx.ellipse(x0 + 0.6, 0, 1.6, 2.4, 0, 0, 7); fillE(ctx, BRONZE, 0.6);
      if (v === 'dao') { ctx.beginPath(); ctx.ellipse(x1 + 0.6, 0, 1, W + 2.6, 0, 0, 7); ctx.fillStyle = cylG(ctx, W + 2, W + 2, BRONZE, true); ctx.fill(); outline(ctx, 0.6); return x1 + 1.4; }
      ctx.beginPath(); ctx.rect(x1 - 0.2, -6, 1.6, 12); plate(ctx, STEEL_D, -6, 6, 0.6); return x1 + 1.4; }
    case 'butterfly': { leatherGrip(ctx, x0 + 1, x1, 1.6, '#3a2620'); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1 + 0.4, -3.6); ctx.lineTo(x1 + 0.4, 3); ctx.quadraticCurveTo(x1 - 3, 6, x0 + 1, 2.2); ctx.stroke(); ctx.strokeStyle = BRASS; ctx.lineWidth = 0.75; ctx.stroke(); return x1 + 0.8; }
    case 'wood': case 'bamboo': {
      if (v === 'bamboo') { rod(ctx, x0, x1 + 1, 1.9, '#e8e0cc', 0); ctx.fillStyle = '#3a2a22'; ctx.fillRect(x0 - 0.6, -2, 2, 4); ctx.beginPath(); ctx.ellipse(x1 + 1.6, 0, 0.9, 3.4, 0, 0, 7); fillE(ctx, '#2a2420', 0.5); return x1 + 2.4; }
      leatherGrip(ctx, x0 + 1, x1, 1.5, '#5a2a22'); ctx.beginPath(); ctx.moveTo(x1, -3.4); ctx.lineTo(x1 + 1.6, -3.8); ctx.lineTo(x1 + 1.6, 3.8); ctx.lineTo(x1, 3.4); ctx.closePath(); fillE(ctx, lt(BRONZE, -0.1), 0.6); ctx.beginPath(); ctx.arc(x0 + 0.4, 0, 1.9, 0, 7); fillE(ctx, BRONZE, 0.6);
      if (Q) { ctx.strokeStyle = '#7a1e22'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x0, 0.5); ctx.quadraticCurveTo(x0 - 2, 4, x0 - 2.6, 9); ctx.moveTo(x0, 0.5); ctx.quadraticCurveTo(x0 - 1, 4, x0 - 0.8, 9.4); ctx.stroke(); } return x1 + 1.6; }
    case 'jian': { leatherGrip(ctx, x0 + 1, x1, 1.5, '#24242a'); ctx.beginPath(); ctx.moveTo(x1, -2.8); ctx.quadraticCurveTo(x1 + 1.2, -4.4, x1 + 2.2, -2.2); ctx.lineTo(x1 + 2.2, 2.2); ctx.quadraticCurveTo(x1 + 1.2, 4.4, x1, 2.8); ctx.closePath(); plate(ctx, BRONZE, -4, 4, 0.6); ctx.beginPath(); ctx.moveTo(x0 + 1, -2); ctx.lineTo(x0 - 1.4, -2.4); ctx.lineTo(x0 - 1.4, 2.4); ctx.lineTo(x0 + 1, 2); ctx.closePath(); fillE(ctx, BRONZE, 0.6); return x1 + 2.2; }
    case 'leaf': { // gladius: tay cầm gỗ có khấc ngón, chắn tay & núm tròn bằng gỗ
      rod(ctx, x0 + 1.4, x1 - 1, 1.6, '#c8b89a', 0); if (Q) { ctx.strokeStyle = al('#3a2a1a', 0.45); ctx.lineWidth = 0.4; ctx.beginPath(); for (let x = x0 + 3; x < x1 - 1; x += 2) { ctx.moveTo(x, -1.6); ctx.lineTo(x, 1.6); } ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(x0 + 0.6, 0, 2.2, 3.2, 0, 0, 7); ctx.fillStyle = cylG(ctx, 3, 3, '#6a4a30', false); ctx.fill(); outline(ctx, 0.6); ctx.beginPath(); ctx.ellipse(x1 + 0.4, 0, 1.6, W + 1.8, 0, 0, 7); ctx.fillStyle = cylG(ctx, W + 2, W + 2, '#6a4a30', false); ctx.fill(); outline(ctx, 0.6); return x1 + 1.4; }
    case 'stiletto': case 'dagger': { leatherGrip(ctx, x0 + 1.2, x1, 1.35, '#3a2a22'); ctx.beginPath(); ctx.ellipse(x0 + 0.6, 0, 1.5, 1.8, 0, 0, 7); fillE(ctx, STEEL_D, 0.6); ctx.beginPath(); ctx.moveTo(x1, -4.4); ctx.lineTo(x1 + 1.5, -4.8); ctx.lineTo(x1 + 1.5, 4.8); ctx.lineTo(x1, 4.4); ctx.closePath(); plate(ctx, STEEL_D, -5, 5, 0.6); return x1 + 1.5; }
    case 'crystal': case 'glass': case 'bone': case 'flame': case 'giant': case 'yoru': case 'scale': case 'serrate': case 'great': case 'zweih': case 'long': case 'broad': case 'short': case 'arming': default: {
      // kiếm châu Âu: tay cầm bọc da (có gờ), chắn tay chữ thập, núm bánh xe / núm nút chai
      const r = big ? 2 : 1.6, gc = v === 'bone' ? '#d8ceb6' : v === 'glass' ? '#2a2430' : v === 'giant' || v === 'yoru' || v === 'scale' ? '#24222a' : '#3e2b22', gw = v === 'great' || v === 'zweih' || v === 'flame' ? 15 : v === 'long' ? 11.5 : v === 'giant' ? W + 4 : v === 'yoru' ? 13 : v === 'scale' ? W + 1 : v === 'short' ? 8 : 9.5;
      if (v === 'scale') { rod(ctx, x0, x1, 2.2, '#3a4050', 0); if (Q) { ctx.fillStyle = al('#c8d0e0', 0.35); for (let x = x0 + 2; x < x1; x += 3) { ctx.beginPath(); ctx.arc(x, (x % 2) - 0.5, 0.7, 0, 7); ctx.fill(); } } }
      else if (v === 'bone') rod(ctx, x0 + 1, x1, r, gc, 0); else leatherGrip(ctx, x0 + 1.4, x1, r, gc);
      if (v === 'zweih') { leatherGrip(ctx, x1 + 1.6, x1 + 14, 1.5, '#3a2a22'); for (const sg of LA2_wpn) { ctx.beginPath(); ctx.moveTo(x1 + 14, sg * 1.5); ctx.quadraticCurveTo(x1 + 15, sg * 5, x1 + 13, sg * 6); ctx.quadraticCurveTo(x1 + 16.5, sg * 4.5, x1 + 16, sg * 1.5); ctx.closePath(); fillE(ctx, STEEL_D, 0.5); } }
      // núm
      const pc = v === 'bone' ? '#c8bca0' : v === 'giant' || v === 'yoru' || v === 'scale' ? '#2a2a30' : '#6c6e72';
      if (v === 'great' || v === 'zweih' || v === 'long' || v === 'flame') { ctx.beginPath(); ctx.moveTo(x0 + 1.4, -2); ctx.lineTo(x0 - 0.4, -2.6); ctx.quadraticCurveTo(x0 - 3.6, -2.4, x0 - 3.6, 0); ctx.quadraticCurveTo(x0 - 3.6, 2.4, x0 - 0.4, 2.6); ctx.lineTo(x0 + 1.4, 2); ctx.closePath(); ctx.fillStyle = cylG(ctx, 2.6, 2.6, pc, true); ctx.fill(); outline(ctx, 0.6); }
      else if (v === 'arming' || v === 'broad') { // núm bánh xe (đĩa nhìn nghiêng) + khối tán đuôi chuôi
        ctx.beginPath(); ctx.ellipse(x0 + 0.5, 0, 1.5, 3.3, 0, 0, 7); ctx.fillStyle = cylG(ctx, 3.3, 3.3, pc, true); ctx.fill(); outline(ctx, 0.6); if (Q) { ctx.beginPath(); ctx.ellipse(x0 + 0.5, 0, 0.7, 1.6, 0, 0, 7); ctx.fillStyle = al('#000000', 0.25); ctx.fill(); } ctx.beginPath(); ctx.rect(x0 - 1.6, -0.8, 1.2, 1.6); fillE(ctx, lt(pc, -0.15), 0.4); }
      else { ctx.beginPath(); ctx.ellipse(x0 + 0.6, 0, 1.7, 2.9, 0, 0, 7); ctx.fillStyle = cylG(ctx, 2.9, 2.9, pc, true); ctx.fill(); outline(ctx, 0.6); }
      // chắn tay: thanh thép, đầu loe nhẹ; claymore có quillon chúc về mũi
      const th = big ? 2 : 1.5, x = x1 + 0.2;
      if (v === 'broad') { // vòng che đốt tay + thanh nhánh (chắn tay kiểu giỏ đơn giản)
        ctx.lineCap = 'round'; const bar = (a, b, c2, d2, e, f2, w2) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.bezierCurveTo(c2, d2, e, f2, x0 + 1.4, 2.2); ctx.strokeStyle = EDGE; ctx.lineWidth = w2 + 0.8; ctx.stroke(); ctx.strokeStyle = '#7a7c80'; ctx.lineWidth = w2; ctx.stroke(); };
        bar(x + 0.8, gw - 0.6, x - 1, gw + 1.6, x0 + 2, 7.4, 1.2); bar(x + 0.8, 3, x - 2, 6.6, x0 + 6, 6, 0.8); }
      ctx.beginPath(); if (v === 'short') { const g2 = 7.5; ctx.moveTo(x, -1.6); ctx.quadraticCurveTo(x + 0.2, -g2 * 0.75, x + 2.6, -g2); ctx.lineTo(x + 3.4, -g2 + 0.7); ctx.quadraticCurveTo(x + th + 0.4, -g2 * 0.55, x + th, -1.6); ctx.lineTo(x + th, 1.6); ctx.quadraticCurveTo(x + th + 0.4, g2 * 0.55, x + 3.4, g2 - 0.7); ctx.lineTo(x + 2.6, g2); ctx.quadraticCurveTo(x + 0.2, g2 * 0.75, x, 1.6); }
      else if (v === 'great' && gw > 13) { ctx.moveTo(x, -2); ctx.lineTo(x + 4, -gw); ctx.lineTo(x + 5.6, -gw + 0.4); ctx.lineTo(x + th, -2); ctx.lineTo(x + th, 2); ctx.lineTo(x + 5.6, gw - 0.4); ctx.lineTo(x + 4, gw); ctx.lineTo(x, 2); }
      else { ctx.moveTo(x, -gw + 1); ctx.quadraticCurveTo(x - 0.4, -gw - 0.6, x + th * 0.5, -gw - 0.4); ctx.quadraticCurveTo(x + th + 0.6, -gw - 0.2, x + th, -gw + 1); ctx.lineTo(x + th, gw - 1); ctx.quadraticCurveTo(x + th + 0.6, gw + 0.2, x + th * 0.5, gw + 0.4); ctx.quadraticCurveTo(x - 0.4, gw + 0.6, x, gw - 1); }
      ctx.closePath(); ctx.fillStyle = cylG(ctx, gw, gw, v === 'giant' || v === 'yoru' || v === 'scale' ? '#2c2c32' : v === 'bone' ? '#c8bca0' : '#77797e', true); ctx.fill(); outline(ctx, 0.65);
      if (v === 'great' && gw > 13) for (const sg of LA2_wpn) { ctx.beginPath(); ctx.arc(x + 4.9, sg * (gw + 0.6), 1.2, 0, 7); ctx.fillStyle = cylG(ctx, 1.2, 1.2, '#77797e', true); ctx.fill(); outline(ctx, 0.4); }
      if (v === 'arming' || v === 'long' || v === 'great' || v === 'zweih' || v === 'broad') { ctx.beginPath(); ctx.moveTo(x - 0.3, 0); ctx.lineTo(x + th * 0.5, -W - 1.1); ctx.lineTo(x + th + 1.6, 0); ctx.lineTo(x + th * 0.5, W + 1.1); ctx.closePath(); ctx.fillStyle = cylG(ctx, W + 1, W + 1, '#77797e', true); ctx.fill(); outline(ctx, 0.45); }
      if (v === 'yoru') { ctx.beginPath(); ctx.arc(x + 1, 0, 2.6, 0, 7); fillE(ctx, '#8a7040', 0.6); }
      return x + th; }
  }
}

// ---------- đầu cán dài (x = đầu trước của cán) ----------
function socket(ctx, x, len, r) { ctx.beginPath(); ctx.moveTo(x - len, -r); ctx.lineTo(x, -r * 0.7); ctx.lineTo(x, r * 0.7); ctx.lineTo(x - len, r); ctx.closePath(); ctx.fillStyle = cylG(ctx, r, r, IRON, true); ctx.fill(); outline(ctx, 0.6); if (Q) { ctx.fillStyle = '#20201f'; ctx.beginPath(); ctx.arc(x - len * 0.55, 0, 0.45, 0, 7); ctx.fill(); } }
// lưỡi thép phẳng theo đường dẫn: tô 2 mặt (chia bởi đường gờ y = ry), mép mài, viền
function flatHead(ctx, pathFn, y0, y1, c) { const s = kq(); pathFn(); ctx.fillStyle = gcache('f' + c + y0 + '|' + y1 + s, () => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, tone(c, -0.15 - 0.3 * s)); g.addColorStop(0.5, tone(c, -0.15 - 0.3 * s)); g.addColorStop(0.5, tone(c, 0.05 + 0.35 * s)); g.addColorStop(1, tone(c, 0.05 + 0.35 * s)); return g; }); ctx.fill(); if (EL) { elPlate(ctx, pathFn, y0, y1); pathFn(); } }
function head(ctx, v, x, c0, d, id) {
  const M = elSteel(steelOf(c0 && lum(c0) > 0.5 ? c0 : '#dfe6f2')); ctx.lineJoin = 'round'; HX0 = x;
  switch (v) {
    case 'spear': case 'pike': case 'harpoon': case 'serpent': case 'lance': {
      if (v === 'lance') { socket(ctx, x + 4, 10, 2.1); const P = () => { ctx.beginPath(); ctx.moveTo(x + 3, -2.6); ctx.lineTo(x + 40, 0); ctx.lineTo(x + 3, 2.6); ctx.closePath(); }; flatHead(ctx, P, -2.6, 2.6, M); sheen(ctx, x, x + 40, 0.35); outline(ctx, 0.7); return x + 40; }
      const hl = v === 'pike' ? 20 : v === 'serpent' ? 32 : 28, hw = v === 'pike' ? 1.9 : 2.6; socket(ctx, x + 2, 10, 1.9);
      if (Q && v === 'spear') { ctx.strokeStyle = '#5e1a1c'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 9; i++) { const sw = Math.sin(T * 3 + i) * 0.8; ctx.moveTo(x - 6, (i - 4) * 0.3); ctx.quadraticCurveTo(x - 10 - i * 0.3, 2 + i * 0.5 + sw, x - 15 + (i % 3), 4 + i * 0.9 + sw); } ctx.stroke(); ctx.fillStyle = '#4a1416'; ctx.fillRect(x - 7.5, -2.2, 1.6, 4.4); }
      let P;
      if (v === 'serpent') P = () => { ctx.beginPath(); ctx.moveTo(x + 1, -1.8); for (let i = 1; i <= 10; i++) { const u = i / 10; ctx.lineTo(x + 1 + u * hl, Math.sin(u * Math.PI * 3) * 2.2 * (1 - u * 0.4) - 2.4 * (1 - u)); } for (let i = 9; i >= 1; i--) { const u = i / 10; ctx.lineTo(x + 1 + u * hl, Math.sin(u * Math.PI * 3) * 2.2 * (1 - u * 0.4) + 2.4 * (1 - u)); } ctx.lineTo(x + 1, 1.8); ctx.closePath(); };
      else P = () => { ctx.beginPath(); ctx.moveTo(x + 1, -1.4); ctx.quadraticCurveTo(x + hl * 0.3, -hw * 1.15, x + hl * 0.45, -hw); ctx.quadraticCurveTo(x + hl * 0.8, -hw * 0.5, x + 1 + hl, 0); ctx.quadraticCurveTo(x + hl * 0.8, hw * 0.5, x + hl * 0.45, hw); ctx.quadraticCurveTo(x + hl * 0.3, hw * 1.15, x + 1, 1.4); ctx.closePath(); };
      flatHead(ctx, P, -hw, hw, M); sheen(ctx, x, x + hl, 0.35); outline(ctx, 0.7);
      if (Q) { ctx.strokeStyle = al(lt(M, -0.55), 0.55); ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(x + 2, 0); ctx.lineTo(x + hl - 1, 0); ctx.stroke(); }
      if (v === 'harpoon') { for (const sg of LA2_wpn) { ctx.beginPath(); ctx.moveTo(x + 9, sg * 2.2); ctx.lineTo(x + 3, sg * 6.4); ctx.lineTo(x + 6, sg * 1.6); ctx.closePath(); plate(ctx, M, -6, 6, 0.6); } }
      return x + 1 + hl; }
    case 'trident': case 'fork': {
      const fk = v === 'fork', sp = fk ? 4.2 : 5.2, pl = fk ? 22 : 20, r = fk ? 0.75 : 1.05, mc = fk ? '#6a6a6c' : M; socket(ctx, x + 2, 9, 1.9);
      ctx.beginPath(); ctx.moveTo(x + 1, -1.6); ctx.quadraticCurveTo(x + 4, -sp - 1, x + 6, -sp - 0.6); ctx.lineTo(x + 6, sp + 0.6); ctx.quadraticCurveTo(x + 4, sp + 1, x + 1, 1.6); ctx.closePath(); plate(ctx, mc, -sp, sp, 0.6);
      for (const o of [-sp, 0, sp]) { const L2 = o ? pl : pl + 5, cu = fk ? o * 0.15 : 0; ctx.beginPath(); ctx.moveTo(x + 5, o - r); ctx.quadraticCurveTo(x + L2 * 0.6, o - r + cu, x + L2 - 2, o - r * 0.6 + cu * 1.5); ctx.lineTo(x + L2 + (fk ? 0 : 2), o + cu * 1.6); ctx.lineTo(x + L2 - 2, o + r * 0.6 + cu * 1.5); ctx.quadraticCurveTo(x + L2 * 0.6, o + r + cu, x + 5, o + r); ctx.closePath(); plate(ctx, mc, o - r, o + r, 0.55);
        if (!fk) { ctx.beginPath(); ctx.moveTo(x + L2 - 3, o - r * 0.6); ctx.lineTo(x + L2 - 6, o - r - 1.6); ctx.lineTo(x + L2 - 5, o - r * 0.6); ctx.closePath(); fillE(ctx, mc, 0.5); } }
      return x + pl + 7; }
    case 'naginata': case 'glaive': case 'guandao': case 'bisento': {
      const big = v === 'guandao' || v === 'bisento', len = v === 'naginata' ? 48 : big ? 50 : 40, wd = v === 'bisento' ? 8 : big ? 6.6 : 3.2, sw = v === 'naginata' ? 7 : big ? 5 : 4;
      if (v === 'naginata') { band(ctx, x - 6, 2.4, 2.3, IRON); band(ctx, x - 1, 1.2, 3.4, '#2e2b2a'); band(ctx, x + 0.4, 2, 2.2, BRASS); } else socket(ctx, x + 3, 11, 2.3);
      const P = () => { ctx.beginPath(); ctx.moveTo(x + 1, -1.8); ctx.quadraticCurveTo(x + len * 0.55, -2.6 - sw * 0.4, x + len, -sw - 3); ctx.quadraticCurveTo(x + len * 0.86, -sw + wd * 0.6, x + len * 0.55, wd * 0.75); ctx.quadraticCurveTo(x + len * 0.25, wd, x + 1, 2); ctx.closePath(); };
      flatHead(ctx, P, -wd, wd, M); sheen(ctx, x, x + len, 0.35); outline(ctx, 0.7);
      if (Q) { ctx.strokeStyle = 'rgba(240,242,238,0.35)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x + 3, 1.6); ctx.quadraticCurveTo(x + len * 0.3, wd * 0.8, x + len * 0.55, wd * 0.6); ctx.quadraticCurveTo(x + len * 0.85, -sw + wd * 0.45, x + len - 1, -sw - 2.6); ctx.stroke(); }
      if (v === 'guandao') { ctx.beginPath(); ctx.moveTo(x + 6, -2); ctx.lineTo(x + 2, -6.4); ctx.quadraticCurveTo(x + 8, -5, x + 10, -2.4); ctx.closePath(); plate(ctx, M, -6, 0, 0.6); if (Q) { ctx.strokeStyle = al(BRASS, 0.8); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x + 6, 1); ctx.bezierCurveTo(x + 12, -3, x + 16, 4, x + 22, 0); ctx.stroke(); } ctx.fillStyle = '#5a1416'; ctx.beginPath(); ctx.ellipse(x - 9, 2.6, 1.6, 3.2, 0.3, 0, 7); ctx.fill(); }
      return x + len; }
    case 'halberd': { // giáo + lưỡi rìu + móc sau, khâu sắt dài nẹp cán
      socket(ctx, x + 2, 18, 2); const sp = () => { ctx.beginPath(); ctx.moveTo(x + 1, -1.3); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 1, 1.3); ctx.closePath(); }; flatHead(ctx, sp, -1.4, 1.4, M); outline(ctx, 0.6);
      const ax = () => { ctx.beginPath(); ctx.moveTo(x - 9, 1.8); ctx.lineTo(x - 11, 17); ctx.quadraticCurveTo(x - 3, 19.5, x + 7, 15); ctx.quadraticCurveTo(x + 3, 9, x + 4, 1.8); ctx.closePath(); }; flatHead(ctx, ax, 2, 18, M); sheen(ctx, x - 12, x + 8, 0.3); outline(ctx, 0.7);
      ctx.beginPath(); ctx.moveTo(x - 6, -1.8); ctx.lineTo(x - 13, -9); ctx.lineTo(x - 11.6, -9.6); ctx.lineTo(x - 1, -1.8); ctx.closePath(); plate(ctx, M, -10, -1, 0.6);
      if (Q) { ctx.strokeStyle = 'rgba(240,242,238,0.45)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x - 10.4, 16.4); ctx.quadraticCurveTo(x - 3, 18.6, x + 6.2, 14.4); ctx.stroke(); }
      return x + 30; }
    case 'ji': { const e = head(ctx, 'spear', x, c0, d, id); const P = () => { ctx.beginPath(); ctx.moveTo(x - 4, 1.8); ctx.quadraticCurveTo(x + 3, 15, x + 14, 17); ctx.quadraticCurveTo(x + 6, 11, x + 6, 1.8); ctx.closePath(); }; flatHead(ctx, P, 2, 17, M); outline(ctx, 0.7); return e; }
    case 'scythe': case 'triscythe': {
      // (đợt 24) lưỡi hái nằm phía +n của cán (cán ngang trước → lưỡi rủ xuống, cán dựng → lưỡi chĩa ra trước), mũi cong về phía người cầm, mép sắc lõm hướng vào người – đúng cách cầm hái thật
      const n2 = v === 'triscythe' ? 3 : 1; band(ctx, x - 3, 5, 2.1, IRON); ctx.save(); ctx.scale(1, -1); const k0 = K; K = -K;
      for (let k = n2 - 1; k >= 0; k--) { const o = k * 8, s2 = 1 - k * 0.2, BL = 62 * s2; const P = () => { ctx.beginPath(); ctx.moveTo(x - o + 1, -1.8); ctx.quadraticCurveTo(x - o + 12 * s2, -BL * 0.55, x - o - 10 * s2, -BL); ctx.quadraticCurveTo(x - o + 3 * s2, -BL * 0.55, x - o - 3, -1); ctx.closePath(); };
        P(); ctx.fillStyle = k ? tone(M, -0.15) : M; ctx.fill(); P(); ctx.save(); ctx.clip(); ctx.fillStyle = tone(M, 0.1 + 0.3 * K); ctx.beginPath(); ctx.moveTo(x - o + 1, -1.8); ctx.quadraticCurveTo(x - o + 12 * s2, -BL * 0.55, x - o - 10 * s2, -BL); ctx.quadraticCurveTo(x - o + 8 * s2, -BL * 0.55, x - o, -2); ctx.fill(); ctx.restore();
        P(); outline(ctx, 0.7); if (Q) { ctx.strokeStyle = 'rgba(240,244,248,' + (0.35 + Math.max(0, K) * 0.3).toFixed(2) + ')'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(x - o + 1.4, -3); ctx.quadraticCurveTo(x - o + 11 * s2, -BL * 0.55, x - o - 9.4 * s2, -BL + 1); ctx.stroke(); } }
      K = k0; ctx.restore(); return x + 2; }
    case 'sickle': { band(ctx, x - 2, 3, 1.9, IRON); const P = () => { ctx.beginPath(); ctx.moveTo(x - 1, -1.6); ctx.quadraticCurveTo(x + 15, -4, x + 16, -20); ctx.quadraticCurveTo(x + 8, -8, x - 1, 1.6); ctx.closePath(); }; flatHead(ctx, P, -20, 0, M); outline(ctx, 0.7);
      if (Q) { ctx.strokeStyle = 'rgba(240,244,248,0.5)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(x, -2); ctx.quadraticCurveTo(x + 13.6, -4.6, x + 15.4, -18.6); ctx.stroke(); } return x + 16; }
    case 'axe': case 'battleaxe': case 'daxe': case 'tomahawk': case 'pick': {
      const sm = v === 'tomahawk' ? 0.62 : v === 'battleaxe' ? 1.25 : v === 'daxe' ? 1.05 : 1;
      // mắt rìu ôm cán (sắt rèn tối), má rìu có vảy rèn, mép mài sáng rộng
      ctx.beginPath(); ctx.moveTo(x - 4 * sm, -3); ctx.lineTo(x + 3.5 * sm, -3); ctx.lineTo(x + 3.5 * sm, 3); ctx.lineTo(x - 4 * sm, 3); ctx.closePath(); plate(ctx, IRON, -3, 3, 0.6);
      if (v === 'pick') { const P = () => { ctx.beginPath(); ctx.moveTo(x - 2, 2.6); ctx.quadraticCurveTo(x + 2, 14, x - 5, 24); ctx.lineTo(x - 3.6, 24.4); ctx.quadraticCurveTo(x + 5, 14, x + 2.6, 2.6); ctx.closePath(); }; flatHead(ctx, P, 2, 24, M); outline(ctx, 0.7); ctx.beginPath(); ctx.rect(x - 2.2, -8, 4.4, 5.2); plate(ctx, IRON, -8, -3, 0.6); ctx.beginPath(); ctx.rect(x - 2.6, -9.4, 5.2, 1.6); plate(ctx, M, -9.4, -7.8, 0.5); return x + 4; }
      const S2 = (sg) => { const P = () => { ctx.beginPath(); ctx.moveTo(x - 3 * sm, sg * 3); ctx.quadraticCurveTo(x - 3 * sm, sg * 10 * sm, x - 12 * sm, sg * 16.5 * sm); ctx.quadraticCurveTo(x - 2 * sm, sg * 20.5 * sm, x + 7 * sm, sg * 17.5 * sm); ctx.quadraticCurveTo(x + 9 * sm, sg * 13 * sm, x + 8.5 * sm, sg * 9 * sm); ctx.quadraticCurveTo(x + 4 * sm, sg * 6 * sm, x + 3 * sm, sg * 3); ctx.closePath(); };
        flatHead(ctx, P, sg * 3, sg * 18 * sm, M); ctx.save(); P(); ctx.clip(); ctx.fillStyle = al('#1a1818', 0.35); ctx.beginPath(); ctx.ellipse(x, sg * 6 * sm, 6 * sm, 4 * sm, 0, 0, 7); ctx.fill(); ctx.restore(); P(); sheen(ctx, x - 12 * sm, x + 12 * sm, 0.3); outline(ctx, 0.7);
        if (Q) { ctx.strokeStyle = 'rgba(240,244,248,' + (0.4 + Math.max(0, K) * 0.3).toFixed(2) + ')'; ctx.lineWidth = 0.9 * sm; ctx.beginPath(); ctx.moveTo(x - 11 * sm, sg * 16.4 * sm); ctx.quadraticCurveTo(x - 2 * sm, sg * 19.8 * sm, x + 6.6 * sm, sg * 17 * sm); ctx.quadraticCurveTo(x + 8.4 * sm, sg * 13 * sm, x + 8 * sm, sg * 9.5 * sm); ctx.stroke(); } };
      S2(1); if (v === 'daxe') S2(-1); else if (v === 'tomahawk') { ctx.beginPath(); ctx.moveTo(x - 1.6, -3); ctx.lineTo(x, -10); ctx.lineTo(x + 1.6, -3); ctx.closePath(); plate(ctx, M, -10, -3, 0.6); }
      else { ctx.beginPath(); ctx.rect(x - 3 * sm, -5.4 * sm, 6.4 * sm, 2.6 * sm); plate(ctx, IRON, -5.4, -2.6, 0.6); }
      return x + 4; }
    case 'hammer': case 'sledge': case 'forge': {
      // đầu búa rèn: khối thép vát cạnh, hai mặt đập; búa rèn: đầu nhọn ngang (cross-peen)
      const hh = v === 'forge' ? 8.5 : v === 'sledge' ? 12 : 15, hw = v === 'forge' ? 4.6 : v === 'sledge' ? 6 : 7.2, c = elSteel(v === 'sledge' ? '#55585e' : '#4c4e54'), x0 = x - hw * 0.5;
      ctx.beginPath(); ctx.moveTo(x0, -hh + 1.6); ctx.lineTo(x0 + 1, -hh); ctx.lineTo(x0 + hw * 2 - 1, -hh); ctx.lineTo(x0 + hw * 2, -hh + 1.6);
      if (v === 'forge') { ctx.lineTo(x0 + hw * 2, hh * 0.4); ctx.lineTo(x0 + hw * 1.2, hh); ctx.lineTo(x0 + hw * 0.8, hh); ctx.lineTo(x0, hh * 0.4); }
      else { ctx.lineTo(x0 + hw * 2, hh - 1.6); ctx.lineTo(x0 + hw * 2 - 1, hh); ctx.lineTo(x0 + 1, hh); ctx.lineTo(x0, hh - 1.6); }
      ctx.closePath(); const g = ctx.createLinearGradient(x0, 0, x0 + hw * 2, 0), s = KX; g.addColorStop(0, tone(c, -0.25 - 0.2 * s)); g.addColorStop(0.2, tone(c, 0.15 - 0.3 * s)); g.addColorStop(0.55, c); g.addColorStop(0.85, tone(c, 0.15 + 0.3 * s)); g.addColorStop(1, tone(c, -0.2)); ctx.fillStyle = g; ctx.fill(); outline(ctx, 0.75);
      if (Q) { ctx.fillStyle = 'rgba(220,222,226,' + (0.28 + Math.abs(K) * 0.25).toFixed(2) + ')'; ctx.fillRect(x0 + 1, K >= 0 ? hh - 1.4 : -hh, hw * 2 - 2, 1.4); ctx.fillStyle = al('#000000', 0.25); ctx.fillRect(x0 + 1, -2.4, hw * 2 - 2, 4.8);
        ctx.fillStyle = al('#6a3a1e', 0.25); ctx.beginPath(); ctx.ellipse(x0 + hw * 0.6, -hh * 0.5, 1.6, 2.4, 0, 0, 7); ctx.ellipse(x0 + hw * 1.4, hh * 0.45, 1.2, 1.8, 0, 0, 7); ctx.fill(); }
      return x0 + hw * 2; }
    case 'wrench': { const c = '#7c8088', P = () => { ctx.beginPath(); ctx.moveTo(x - 5, -3); ctx.lineTo(x + 2, -8); ctx.lineTo(x + 12, -8); ctx.lineTo(x + 13, -6.5); ctx.lineTo(x + 13, -3.2); ctx.lineTo(x + 5, -3.2); ctx.lineTo(x + 5, 3.2); ctx.lineTo(x + 13, 3.2); ctx.lineTo(x + 13, 6.5); ctx.lineTo(x + 12, 8); ctx.lineTo(x + 2, 8); ctx.lineTo(x - 5, 3); ctx.closePath(); }; P(); plate(ctx, c, -8, 8, 0.75); if (Q) { ctx.strokeStyle = al('#000000', 0.35); ctx.lineWidth = 0.4; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(x - 1 + i * 1.2, -4); ctx.lineTo(x - 1 + i * 1.2, 4); } ctx.stroke(); } return x + 13; }
    case 'anvil': { poly(ctx, [x - 2, -6, x + 2, -6, x + 4, -12, x + 16, -12, x + 16, 10, x + 10, 10, x + 10, 20, x + 4, 20, x + 4, 10, x - 2, 10]); plate(ctx, '#3e3f44', -12, 20, 0.8); if (Q) { ctx.fillStyle = 'rgba(220,222,226,0.35)'; ctx.fillRect(x + 14.6, -11, 1.2, 20); } return x + 16; }
    case 'mace': case 'mstar': case 'gada': case 'tetsubo': case 'orb': {
      if (v === 'orb') { // trượng phép: móc đồng ôm viên đá quý (hiệu ứng huyền thoại)
        const gc = c0 && sat(c0) > 0.2 ? c0 : '#7a6ad0'; ctx.strokeStyle = EDGE; ctx.lineWidth = 2.2; ctx.beginPath(); for (const sg of LA2_wpn) { ctx.moveTo(x - 2, sg * 1.6); ctx.bezierCurveTo(x + 2, sg * 9, x + 12, sg * 10, x + 16, sg * 4); } ctx.stroke(); ctx.strokeStyle = BRASS; ctx.lineWidth = 1.1; ctx.stroke();
        const rg = ctx.createRadialGradient(x + 7.6, -2, 0.5, x + 9, 0, 6.4); rg.addColorStop(0, lt(gc, 0.6)); rg.addColorStop(0.4, gc); rg.addColorStop(1, lt(gc, -0.6)); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x + 9, 0, 5.8, 0, 7); ctx.fill(); outline(ctx, 0.7);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = al(gc, 0.18 + Math.sin(T * 3) * 0.05); ctx.beginPath(); ctx.arc(x + 9, 0, 8.6, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(x + 7.4, -2.2, 1.2, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; return x + 16; }
      if (v === 'tetsubo') { const P = () => { ctx.beginPath(); ctx.moveTo(x - 46, -2.6); ctx.lineTo(x + 2, -4.6); ctx.quadraticCurveTo(x + 5, -4.6, x + 5, 0); ctx.quadraticCurveTo(x + 5, 4.6, x + 2, 4.6); ctx.lineTo(x - 46, 2.6); ctx.closePath(); }; P(); ctx.fillStyle = cylG(ctx, 4.6, 4.6, '#2c2c30', true); ctx.fill(); outline(ctx, 0.75);
        ctx.fillStyle = '#8a8c90'; for (let i = 0; i < 9; i++) for (const sg of LA3_wpn) { const xx = x - 42 + i * 5 + (sg ? 2.5 : 0), r0 = 2.6 + (xx - x + 46) / 48 * 2; ctx.beginPath(); ctx.arc(xx, sg * r0 * 0.7, 0.75, 0, 7); ctx.fill(); } return x + 5; }
      if (v === 'gada') { // gada: đầu cầu đồng đúc có múi (gờ kinh tuyến), cổ đai, chóp nhọn – khối tròn nặng, không phải quả hạt
        const cx = x + 9, rr = 8.2, bz = '#7c6236'; band(ctx, x - 1, 3.4, 2.6, bz); band(ctx, x + 1.6, 1.6, 3.4, lt(bz, -0.15));
        const rg = ctx.createRadialGradient(cx + LX * rr * 0.35, LY * rr * 0.35 * Math.sign(K || 1), 0.6, cx, 0, rr); rg.addColorStop(0, lt(bz, 0.45)); rg.addColorStop(0.45, bz); rg.addColorStop(1, lt(bz, -0.6)); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, 0, rr, 0, 7); ctx.fill(); outline(ctx, 0.7);
        if (Q) { ctx.lineWidth = 0.45; for (const k of LA4_wpn) { ctx.strokeStyle = al('#2a1c0a', 0.45); ctx.beginPath(); ctx.ellipse(cx, 0, rr * Math.abs(k) * 0.95 + 0.3, rr * 0.98, 0, k < 0 ? Math.PI / 2 : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke(); ctx.strokeStyle = al('#f2d8a0', 0.2); ctx.beginPath(); ctx.ellipse(cx + 0.5, 0, rr * Math.abs(k) * 0.95 + 0.3, rr * 0.96, 0, k < 0 ? Math.PI / 2 : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke(); } }
        ctx.beginPath(); ctx.moveTo(cx + rr - 0.6, -1.6); ctx.lineTo(cx + rr + 4.6, 0); ctx.lineTo(cx + rr - 0.6, 1.6); ctx.closePath(); ctx.fillStyle = lt(bz, 0.1); ctx.fill(); outline(ctx, 0.5); return cx + rr + 4.6; }
      // chùy: đầu sắt tròn/chuôi đai, mấu gai hình tháp ngắn (mstar: gai dài hơn)
      const cx = x + 6.5, rr = v === 'mstar' ? 6.4 : 5.6, sp = v === 'mstar' ? 4.4 : 2.6, n = v === 'mstar' ? 10 : 8; band(ctx, x - 1, 3, 2.2, IRON);
      ctx.beginPath(); for (let i = 0; i < n; i++) { const an = i * Math.PI * 2 / n + 0.3; ctx.moveTo(cx + Math.cos(an - 0.32) * rr * 0.92, Math.sin(an - 0.32) * rr * 0.92); ctx.lineTo(cx + Math.cos(an) * (rr + sp), Math.sin(an) * (rr + sp)); ctx.lineTo(cx + Math.cos(an + 0.32) * rr * 0.92, Math.sin(an + 0.32) * rr * 0.92); } ctx.fillStyle = '#5c5e64'; ctx.fill(); outline(ctx, 0.55);
      const rg = ctx.createRadialGradient(cx + LX * rr * 0.4, LY * rr * 0.4 * Math.sign(K || 1), 0.5, cx, 0, rr); rg.addColorStop(0, '#8a8c92'); rg.addColorStop(0.5, '#4a4b50'); rg.addColorStop(1, '#232327'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, 0, rr, 0, 7); ctx.fill(); outline(ctx, 0.7);
      if (Q) { ctx.fillStyle = '#9a9ca2'; for (let i = 0; i < n; i += 2) { const an = i * Math.PI * 2 / n + 0.3 + Math.PI / n; ctx.beginPath(); ctx.arc(cx + Math.cos(an) * rr * 0.55, Math.sin(an) * rr * 0.55, 0.55, 0, 7); ctx.fill(); } }
      return cx + rr + sp; }
    case 'anchor': { const ac = '#4a4c52'; ctx.strokeStyle = EDGE; ctx.lineWidth = 5.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 40, -12); ctx.lineTo(x - 40, 12); ctx.moveTo(x + 2, 0); ctx.quadraticCurveTo(x + 4, 20, x - 12, 22); ctx.moveTo(x + 2, 0); ctx.quadraticCurveTo(x + 4, -20, x - 12, -22); ctx.stroke(); ctx.strokeStyle = ac; ctx.lineWidth = 3.8; ctx.stroke();
      ctx.strokeStyle = al('#ffffff', 0.18); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x + 2.6, K >= 0 ? 2 : -2); ctx.quadraticCurveTo(x + 4.4, K >= 0 ? 19 : -19, x - 11, K >= 0 ? 20.6 : -20.6); ctx.stroke();
      for (const sg of LA2_wpn) { ctx.beginPath(); ctx.moveTo(x - 15, sg * 21); ctx.lineTo(x - 9, sg * 28); ctx.lineTo(x - 6, sg * 18); ctx.closePath(); plate(ctx, ac, -28, 28, 0.7); }
      ctx.beginPath(); ctx.arc(x - 44, 0, 3.6, 0, 7); ctx.strokeStyle = EDGE; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = ac; ctx.lineWidth = 1.4; ctx.stroke(); return x + 6; }
  }
  return x;
}
// ---------- vũ khí cán dài: thông số cán theo loại (cm): back = đoạn sau tay trước, fwd = đoạn trước tay ----------
function poleSpec(d, v, L) {
  let back = d.both ? L * 0.45 : L * 0.25, fwd = L - back;
  switch (v) {
    case 'spear': case 'harpoon': case 'serpent': case 'trident': case 'fork': case 'lance': back = Math.min(78, Math.max(back, 196 - fwd - 26)); break;
    case 'pike': back = 86; break;
    case 'naginata': case 'glaive': case 'guandao': case 'bisento': case 'halberd': case 'ji': back = Math.min(80, Math.max(back, 214 - fwd - 44)); break;
    case 'scythe': case 'triscythe': back = Math.max(back, 150 - fwd); break;
    case 'axe': case 'pick': case 'mace': case 'wrench': back = 8; fwd = L - 8 + 2; break;
    case 'tomahawk': back = 6; fwd = 40; break;
    case 'kama': case 'sickle': back = 5; fwd = 36; break;
    case 'forge': back = 7; fwd = 46; break;
    case 'mstar': back = 9; fwd = 66; break;
    case 'gada': back = 18; fwd = 64; break;
    case 'battleaxe': back = 26; fwd = 80; break;
    case 'daxe': back = 22; fwd = 74; break;
    case 'hammer': back = 30; fwd = 62; break;
    case 'sledge': back = 28; fwd = 62; break;
    case 'tetsubo': back = 30; fwd = 82; break;
    case 'anvil': back = 28; fwd = 70; break;
    case 'anchor': back = 30; fwd = 70; break;
    case 'bo': case 'rings': case 'gold': case 'broom': case 'orb': { const tot = v === 'broom' ? 136 : v === 'orb' ? 150 : v === 'gold' ? Math.max(176, L * 1.2) : 172; back = tot * (d.both ? 0.45 : 0.3); fwd = tot - back; if (v === 'broom') { back = tot * 0.3; fwd = tot - back - 24; } break; }
  }
  return [back, fwd];
}
// màu & chất liệu cán: gỗ (mặc định), sơn mài, thép, sợi thuỷ tinh
function poleMat(v, c) { if (v === 'gold') return ['#a8822e', 'metal']; if (v === 'sledge') return [woodOf('#a07a4a'), 'wood']; if (v === 'wrench') return ['#6a6e76', 'metal']; if (v === 'tetsubo' || v === 'anchor') return [lt(c, -0.2), 'metal']; if (v === 'anvil') return ['#4a3a2a', 'wood']; return [woodOf(c), 'wood']; }
function drawPole(ctx, d, v, L, id) {
  const [back, fwd] = poleSpec(d, v, L), x0 = -back, x1 = fwd, r = v === 'pike' || v === 'lance' ? 1.8 : v === 'tomahawk' || v === 'sickle' ? 1.7 : v === 'hammer' || v === 'sledge' || v === 'battleaxe' || v === 'tetsubo' || v === 'anchor' ? 2.4 : 2.1, [pc, mat] = poleMat(v, d.c || WOOD);
  if (v === 'lance') rod(ctx, x0, x1 - 5, 2.4, pc, mat, 1.5); // thương: thân thon dần
  else if (v === 'tetsubo') rod(ctx, x0, x1 - 44, r, pc, mat);
  else if (v === 'axe' || v === 'battleaxe' || v === 'pick' || v === 'tomahawk' || v === 'daxe' || v === 'hammer' || v === 'sledge' || v === 'forge' || v === 'mace' || v === 'mstar' || v === 'gada') { rod(ctx, x0, x1, r * 0.92, pc, mat, r * 1.05); ctx.beginPath(); ctx.ellipse(x0 + 0.4, 0, 1.2, r * 1.15, 0, 0, 7); fillE(ctx, lt(pc, -0.2), 0.6); } // cán rìu/búa phình nhẹ ở đầu, núm đuôi
  else rod(ctx, x0, x1, r, pc, mat);
  // đai sắt đầu/đuôi, quấn da chỗ cầm
  if (d.both || v === 'bo' || v === 'rings' || v === 'gold' || v === 'orb') { const cap = v === 'gold' ? '#c8a04a' : v === 'rings' ? BRONZE : IRON; for (const [px, sg] of [[x0, 1], [x1, -1]]) { if (v === 'orb' && sg < 0) continue; band(ctx, px + sg * 4, 8, r + 0.35, cap); if (Q) { ctx.strokeStyle = al('#000000', 0.4); ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(px + sg * 2, -r - 0.3); ctx.lineTo(px + sg * 2, r + 0.3); ctx.moveTo(px + sg * 6, -r - 0.3); ctx.lineTo(px + sg * 6, r + 0.3); ctx.stroke(); } } }
  else if (mat === 'wood' && back > 20) { band(ctx, x0 + 2, 4, r + 0.25, IRON); }
  if (back > 20 && v !== 'gold') leatherGrip(ctx, -6, 6, r + 0.25, '#3a2a22');
  if (v === 'scythe' || v === 'triscythe') { // tay nắm phụ (nib) trên cán hái
    ctx.save(); ctx.translate(x1 * 0.35, 0); ctx.beginPath(); ctx.rect(-1.4, 0, 2.8, 9); ctx.fillStyle = cylG(ctx, 2, 2, pc, false); ctx.fill(); outline(ctx, 0.6); ctx.restore(); }
  if (v === 'broom') { const P = () => { ctx.beginPath(); ctx.moveTo(x1 - 1, -2.4); ctx.quadraticCurveTo(x1 + 14, -4, x1 + 26, -8.5); ctx.quadraticCurveTo(x1 + 29, 0, x1 + 26, 8.5); ctx.quadraticCurveTo(x1 + 14, 4, x1 - 1, 2.4); ctx.closePath(); }; P(); ctx.fillStyle = cylG(ctx, 8, 8, '#a8905a', false); ctx.fill(); outline(ctx, 0.7);
    if (Q) { ctx.strokeStyle = al('#4a3a1a', 0.5); ctx.lineWidth = 0.35; ctx.beginPath(); for (let k = -5; k <= 5; k++) { ctx.moveTo(x1 + 2, k * 0.45); ctx.quadraticCurveTo(x1 + 15, k * 0.9, x1 + 27, k * 1.6); } ctx.stroke(); } band(ctx, x1 + 3, 2.4, 3.2, '#6a2a22'); band(ctx, x1 + 9, 1.4, 4.4, '#6a2a22'); return x1 + 28; }
  if (v === 'rings') { ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x1 + 7, 0, 6, 8.6, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = BRONZE; ctx.lineWidth = 1; ctx.stroke(); for (const o of LA5_wpn) { ctx.beginPath(); ctx.arc(x1 + 9 + Math.abs(o) * 0.3, o + Math.sin(T * 9 + o) * 0.8, 2.4, 0, 7); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6; ctx.stroke(); ctx.strokeStyle = BRASS; ctx.lineWidth = 0.8; ctx.stroke(); } return x1 + 13; }
  if (v === 'orb') return head(ctx, 'orb', x1, d.c, d, id);
  if (d.both && d.tip === 'scythe') { ctx.save(); ctx.translate(x0, 0); ctx.rotate(Math.PI); head(ctx, 'scythe', 0, null, d, id); ctx.restore(); }
  if (r >= 1.9 && (v === 'axe' || v === 'battleaxe' || v === 'daxe' || v === 'hammer' || v === 'sledge' || v === 'mace' || v === 'pick' || v === 'gada' || v === 'mstar' || v === 'halberd')) { // nẹp sắt (langet) tán đinh giữ đầu vào cán
    const ll = v === 'battleaxe' || v === 'halberd' ? 20 : 14; ctx.beginPath(); ctx.moveTo(x1 - ll, -0.5); ctx.lineTo(x1, -0.9); ctx.lineTo(x1, 0.9); ctx.lineTo(x1 - ll, 0.5); ctx.closePath(); ctx.fillStyle = cylG(ctx, 0.9, 0.9, elSteel(IRON), true); ctx.fill(); outline(ctx, 0.4);
    if (Q) { ctx.fillStyle = '#6a6c70'; for (const k of LA6_wpn) { ctx.beginPath(); ctx.arc(x1 - ll * (1 - k), 0, 0.42, 0, 7); ctx.fill(); } } }
  elCollar(ctx, v === 'bo' || v === 'gold' || v === 'rings' ? x1 - 9 : x1, r);
  const hv = v === 'bo' || v === 'gold' ? null : (d.tip === 'glaive' && !['naginata', 'guandao', 'bisento', 'ji'].includes(v) ? 'glaive' : d.tip === 'mace' && !['mstar', 'gada', 'tetsubo'].includes(v) ? 'mace' : d.tip === 'hammer' && !['sledge', 'forge', 'wrench', 'anvil'].includes(v) ? 'hammer' : d.tip === 'axe' && !['daxe', 'battleaxe', 'tomahawk', 'pick', 'bisento'].includes(v) ? 'axe' : d.tip === 'spear' && !['pike', 'harpoon', 'serpent', 'lance'].includes(v) ? 'spear' : d.tip === 'trident' && v !== 'fork' ? 'trident' : d.tip === 'scythe' && v !== 'triscythe' ? 'scythe' : v);
  return hv ? head(ctx, hv, x1, d.c, d, id) : x1;
}

// ---------- gậy, ống, chèo… (gốc = tay cầm, +x dọc) ----------
function drawBat(ctx, d, v, L) {
  const c = d.c || '#c8a070';
  switch (v) {
    case 'oar': { rod(ctx, -12, L * 0.6, 2.2, woodOf(c), 'wood'); const P = () => { ctx.beginPath(); ctx.moveTo(L * 0.52, -2.2); ctx.quadraticCurveTo(L * 0.72, -7.4, L, -7); ctx.quadraticCurveTo(L + 3, 0, L, 7); ctx.quadraticCurveTo(L * 0.72, 7.4, L * 0.52, 2.2); ctx.closePath(); }; P(); ctx.fillStyle = cylG(ctx, 7, 7, woodOf(c), false); ctx.fill(); outline(ctx, 0.75);
      if (Q) { ctx.strokeStyle = al('#3a2410', 0.35); ctx.lineWidth = 0.4; ctx.beginPath(); for (const y of LA7_wpn) { ctx.moveTo(L * 0.58, y * 0.5); ctx.quadraticCurveTo(L * 0.8, y, L - 1, y * 1.1); } ctx.stroke(); } band(ctx, L * 0.2, 6, 2.4, '#3a2a22'); return L + 2; }
    case 'pillar': { const sc = '#8a867c'; ctx.beginPath(); ctx.rect(L * 0.2, -8, L * 0.8, 16); ctx.fillStyle = cylG(ctx, 8, 8, sc, false); ctx.fill(); outline(ctx, 0.9); rod(ctx, -10, L * 0.22, 2.6, '#5a4a3a', 'wood');
      for (const xx of [L * 0.17, L - 6]) { ctx.beginPath(); ctx.rect(xx, -10, 7, 20); ctx.fillStyle = cylG(ctx, 10, 10, lt(sc, 0.08), false); ctx.fill(); outline(ctx, 0.8); }
      if (Q) { ctx.strokeStyle = al('#2a2620', 0.35); ctx.lineWidth = 0.6; ctx.beginPath(); for (const y of LA8_wpn) { ctx.moveTo(L * 0.2 + 8, y); ctx.lineTo(L - 7, y); } ctx.moveTo(L * 0.6, -8); ctx.lineTo(L * 0.63, -2); ctx.lineTo(L * 0.58, 3); ctx.lineTo(L * 0.62, 8); ctx.stroke(); ctx.fillStyle = al('#4a5a3a', 0.3); ctx.beginPath(); ctx.ellipse(L * 0.75, 5, 6, 2.4, 0, 0, 7); ctx.fill(); } return L + 1; }
    case 'club': { const wc = woodOf(c), P = () => { ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(L * 0.35, -2.8); ctx.quadraticCurveTo(L * 0.8, -7.4, L - 2, -6.6); ctx.quadraticCurveTo(L + 3, 0, L - 2, 6.6); ctx.quadraticCurveTo(L * 0.8, 7.4, L * 0.35, 2.8); ctx.lineTo(-12, 2); ctx.closePath(); }; P(); ctx.fillStyle = cylG(ctx, 6, 6, wc, false); ctx.fill(); outline(ctx, 0.8);
      if (Q) { ctx.fillStyle = al('#2a1808', 0.45); for (const [x, y] of [[0.55, -3], [0.72, 3], [0.88, -2]]) { ctx.beginPath(); ctx.ellipse(L * x, y, 1.6, 1, 0, 0, 7); ctx.fill(); } ctx.fillStyle = '#8a8c90'; ctx.strokeStyle = EDGE; ctx.lineWidth = 0.4; for (const [x, y] of [[0.5, -4.6], [0.62, 5.2], [0.74, -6], [0.86, 6], [0.95, -5.6], [0.68, 0.5]]) { ctx.beginPath(); ctx.moveTo(L * x - 0.7, y * 0.88); ctx.lineTo(L * x, y * 1.28 + (y > 0 ? 0.6 : -0.6)); ctx.lineTo(L * x + 0.7, y * 0.88); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
      leatherGrip(ctx, -11, 3, 2.1, '#3a2a22'); return L; }
    case 'pipe': { rod(ctx, -12, L, 2.4, '#6e7378', 'metal'); band(ctx, L - 3, 6, 3.4, '#5a5e64'); band(ctx, L * 0.45, 4, 3, '#5a5e64');
      if (Q) { ctx.fillStyle = al('#7a4020', 0.5); ctx.beginPath(); ctx.ellipse(L * 0.7, 0.8, 4, 1.2, 0, 0, 7); ctx.ellipse(L * 0.25, -0.8, 2.6, 0.9, 0, 0, 7); ctx.ellipse(L * 0.88, -1, 2, 0.8, 0, 0, 7); ctx.fill(); } leatherGrip(ctx, -11, 3, 2.6, '#2a2a2e'); return L + 1; }
    case 'shovel': { rod(ctx, -8, L * 0.7, 1.9, woodOf('#8a6440'), 'wood'); ctx.strokeStyle = EDGE; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-8, -4.4); ctx.lineTo(-15, -4.4); ctx.lineTo(-15, 4.4); ctx.lineTo(-8, 4.4); ctx.stroke(); ctx.strokeStyle = '#3a3a40'; ctx.lineWidth = 1.2; ctx.stroke();
      const P = () => { ctx.beginPath(); ctx.moveTo(L * 0.64, -2); ctx.lineTo(L * 0.74, -9); ctx.lineTo(L - 3, -8.4); ctx.quadraticCurveTo(L + 4, 0, L - 3, 8.4); ctx.lineTo(L * 0.74, 9); ctx.lineTo(L * 0.64, 2); ctx.closePath(); }; P(); plate(ctx, '#6a6e72', -9, 9, 0.8); if (Q) { ctx.fillStyle = al('#7a4020', 0.35); ctx.beginPath(); ctx.ellipse(L * 0.8, 3, 4, 2, 0.3, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(230,232,236,0.5)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(L - 3, -7.6); ctx.quadraticCurveTo(L + 3, 0, L - 3, 7.6); ctx.stroke(); } return L + 1; }
    case 'guitar': { rod(ctx, -10, L * 0.55, 2.2, '#2e2018', 'wood'); ctx.beginPath(); ctx.rect(-15, -2.6, 6, 5.2); fillE(ctx, '#1e1612', 0.6); const bc = mx(grey(c, 0.7), '#4a2a1a', 0.55);
      const P = () => { ctx.beginPath(); ctx.moveTo(L * 0.5, -6); ctx.quadraticCurveTo(L * 0.62, -12, L * 0.72, -8); ctx.quadraticCurveTo(L * 0.8, -6, L * 0.86, -11); ctx.quadraticCurveTo(L + 6, -10, L + 2, 0); ctx.quadraticCurveTo(L + 6, 10, L * 0.86, 11); ctx.quadraticCurveTo(L * 0.8, 6, L * 0.72, 8); ctx.quadraticCurveTo(L * 0.62, 12, L * 0.5, 6); ctx.closePath(); }; P(); ctx.fillStyle = cylG(ctx, 11, 11, bc, true); ctx.fill(); outline(ctx, 0.8);
      if (Q) { ctx.fillStyle = '#140e0c'; ctx.beginPath(); ctx.arc(L * 0.74, 0, 2.8, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(230,226,214,0.55)'; ctx.lineWidth = 0.25; ctx.beginPath(); for (const y of LA9_wpn) { ctx.moveTo(-12, y); ctx.lineTo(L * 0.92, y); } ctx.stroke(); P(); sheen(ctx, L * 0.5, L + 4, 0.25); } return L + 4; }
    case 'sign': { rod(ctx, -10, L * 0.78, 1.6, '#80858c', 'metal'); ctx.save(); ctx.translate(L * 0.86, 0); ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(Math.cos(an) * 13, Math.sin(an) * 13); } ctx.closePath(); const sc = mx(grey(c, 0.25), '#6a2a22', 0.25); ctx.fillStyle = sc; ctx.fill(); outline(ctx, 0.8);
      if (Q) { ctx.strokeStyle = '#d8d2c4'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(Math.cos(an) * 11.4, Math.sin(an) * 11.4); } ctx.closePath(); ctx.stroke(); ctx.fillStyle = al('#3a2a20', 0.35); ctx.beginPath(); ctx.ellipse(4, 5, 4, 2, 0.4, 0, 7); ctx.ellipse(-6, -6, 2, 1, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8a8c90'; ctx.beginPath(); ctx.arc(0, -4, 0.8, 0, 7); ctx.arc(0, 4, 0.8, 0, 7); ctx.fill(); } ctx.restore(); return L + 4; }
  }
  // gậy bóng chày gỗ tần bì: thon dần, núm, quấn băng keo cán
  const wc = woodOf(c), P = () => { ctx.beginPath(); ctx.moveTo(-12, -1.5); ctx.lineTo(L * 0.3, -1.9); ctx.quadraticCurveTo(L * 0.62, -3.6, L - 2, -3.5); ctx.quadraticCurveTo(L + 1.2, 0, L - 2, 3.5); ctx.quadraticCurveTo(L * 0.62, 3.6, L * 0.3, 1.9); ctx.lineTo(-12, 1.5); ctx.closePath(); };
  P(); ctx.fillStyle = cylG(ctx, 3.5, 3.5, wc, true); ctx.fill(); outline(ctx, 0.75);
  if (Q) { ctx.strokeStyle = al(lt(wc, -0.5), 0.3); ctx.lineWidth = 0.3; ctx.beginPath(); for (const y of LA10_wpn) { ctx.moveTo(L * 0.35, y * 0.55); ctx.quadraticCurveTo(L * 0.7, y, L - 3, y * 0.9); } ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(-12.6, 0, 1.3, 2.8, 0, 0, 7); fillE(ctx, wc, 0.6); leatherGrip(ctx, -11, 4, 1.65, '#232226'); return L;
}

// ---------- súng (hệ +x theo nòng, +y xuống) ----------
// thép nhuộm xanh đen, gỗ óc chó, polymer đen; kích thước thật: lục ~20, trường ~110 cm
const BLUED = '#34373d', POLY = '#2a2a2c';
function box(ctx, x, y, w, h, c, rr) { ctx.beginPath(); if (rr && ctx.roundRect) ctx.roundRect(x, y, w, h, rr); else ctx.rect(x, y, w, h); ctx.fillStyle = cylG2(ctx, y, y + h, c); ctx.fill(); outline(ctx, 0.6); }
function cylG2(ctx, y0, y1, c) { const s = K >= 0; return gcache('q' + c + y0 + '|' + y1 + s, () => cylG20(ctx, y0, y1, c, s)); }
function cylG20(ctx, y0, y1, c, s) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, tone(c, s ? -0.2 : 0.35)); g.addColorStop(0.35, c); g.addColorStop(1, tone(c, s ? 0.25 : -0.35)); return g; }
function barrel(ctx, x0, x1, r, c) { ctx.beginPath(); ctx.rect(x0, -r, x1 - x0, r * 2); ctx.fillStyle = cylG(ctx, r, r, c, true); ctx.fill(); outline(ctx, 0.55); ctx.fillStyle = '#0c0c0e'; ctx.fillRect(x1 - 0.5, -r * 0.5, 0.6, r); }
function woodStock(ctx, P, c) { P(); ctx.fillStyle = cylG2(ctx, -4, 6, c); ctx.fill(); outline(ctx, 0.65); if (Q) { ctx.strokeStyle = al(lt(c, -0.55), 0.35); ctx.lineWidth = 0.3; ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(-22, -0.6 + k * 1.8); ctx.bezierCurveTo(-16, 0 + k * 1.9, -10, -1 + k * 1.5, -4, -0.4 + k * 1.2); } ctx.stroke(); } }
function pgrip(ctx, x, c, ang) { ctx.beginPath(); ctx.moveTo(x - 2.4, 0.6); ctx.lineTo(x + 2.2, 0.6); ctx.lineTo(x + 2.2 - ang, 9); ctx.quadraticCurveTo(x - 0.4 - ang, 10.4, x - 3 - ang, 8.6); ctx.closePath(); ctx.fillStyle = cylG2(ctx, 0, 10, c); ctx.fill(); outline(ctx, 0.6);
  if (Q) { ctx.strokeStyle = al('#000000', 0.35); ctx.lineWidth = 0.3; ctx.beginPath(); for (let i = 1; i < 5; i++) { ctx.moveTo(x - 1.8 - ang * i / 5, 1.6 + i * 1.5); ctx.lineTo(x + 1.6 - ang * i / 5, 1.6 + i * 1.5); } ctx.stroke(); } }
// đa giác kim loại/polymer có bóng theo trục y
function shp(ctx, P, c, y0, y1) { poly(ctx, P); ctx.fillStyle = cylG2(ctx, y0, y1, c); ctx.fill(); outline(ctx, 0.55); }
function woodFill(ctx, c, y0, y1) { ctx.fillStyle = cylG2(ctx, y0, y1, c); ctx.fill(); outline(ctx, 0.6); }
function tguard(ctx, x) { ctx.strokeStyle = EDGE; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x - 0.4, 1); ctx.quadraticCurveTo(x + 0.6, 4.6, x + 4.6, 3.6); ctx.lineTo(x + 5, 1); ctx.stroke(); ctx.strokeStyle = '#141416'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(x + 2, 1); ctx.quadraticCurveTo(x + 2.6, 2.6, x + 2.2, 3.2); ctx.stroke(); }
function drawGun(ctx, d, v, f) {
  const L0 = d.len || 30, c = d.c || BLUED, kind = d.t === 'xbow' ? 'xbow' : v || (d.barrels ? 'mini' : d.tank ? 'flame' : d.tube ? 'tube' : d.scope ? 'rifle' : d.wide ? 'pump' : d.mag ? 'smg' : 'pistol');
  const fin = elSteel(lum(c) < 0.42 && sat(c) < 0.25 ? mx(BLUED, c, 0.35) : mx(BLUED, grey(c, 0.5), 0.3)), sci = d.coil, accent = mx(grey(c, 0.35), '#6a6c70', 0.25), WN = '#5a3c28';
  ctx.lineJoin = 'round';
  switch (kind) {
    case 'xbow': { // nỏ: báng gỗ dài ~75, cánh cung thép ±30, dây, mũi tên
      const L = 58; woodStock(ctx, () => { ctx.beginPath(); ctx.moveTo(-20, -2.2); ctx.lineTo(L, -2); ctx.lineTo(L, 1.6); ctx.lineTo(4, 2.2); ctx.lineTo(-2, 6.4); ctx.lineTo(-20, 5); ctx.closePath(); }, WN);
      if (v === 'repeater') box(ctx, 8, -9.6, 22, 7.4, '#4a3426'); pgrip(ctx, 0, WN, 2);
      ctx.strokeStyle = EDGE; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(L - 8, -30); ctx.quadraticCurveTo(L + 4, -12, L + 2, 0); ctx.quadraticCurveTo(L + 4, 12, L - 8, 30); ctx.stroke(); ctx.strokeStyle = '#4e5258'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.strokeStyle = al('#ffffff', 0.25); ctx.lineWidth = 0.4; ctx.stroke();
      const pull = f && f.st === 'shoot' ? L - 6 : 14; ctx.strokeStyle = '#c8c0a8'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(L - 8, -30); ctx.lineTo(pull, -0.6); ctx.lineTo(L - 8, 30); ctx.stroke();
      if (!(f && f.st === 'shoot')) { ctx.strokeStyle = '#6a5038'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(14, -2.8); ctx.lineTo(L + 8, -2.8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(L + 8, -4); ctx.lineTo(L + 12, -2.8); ctx.lineTo(L + 8, -1.6); fillE(ctx, '#8a8c90', 0.4); }
      band(ctx, L - 2, 4, 2.4, IRON); return; }
    case 'pistol': case 'derringer': case 'revolver': {
      if (kind === 'revolver') { // ổ quay: báng gỗ mỏ chim, khung thép, ổ 6 viên có rãnh, nòng có ốp dưới (ejector), búa kim hoả
        const L = L0 * 0.82; ctx.beginPath(); ctx.moveTo(-5, -1.4); ctx.lineTo(-0.4, -0.4); ctx.quadraticCurveTo(-0.8, 4, -2.2, 9.4); ctx.quadraticCurveTo(-5, 11.2, -8.6, 9.6); ctx.quadraticCurveTo(-6.8, 5, -7.8, 0.2); ctx.closePath(); woodFill(ctx, WN, 0, 10);
        if (Q) { ctx.beginPath(); ctx.arc(-4.4, 4, 0.7, 0, 7); fillE(ctx, BRASS, 0.3); }
        shp(ctx, [-7.6, -3.2, -6.2, -4.9, 9, -4.9, 9, -1.2, 5.6, 1.4, 0.6, 1.4, -0.4, -0.4, -5, -1.4], fin, -4.9, 1.4);
        shp(ctx, [-6.6, -3.4, -9.2, -6.4, -10, -6, -9.4, -5, -7.4, -2], fin, -6.4, -2); // búa
        const cy0 = -4.5, cy1 = 1.4; box(ctx, 0.6, cy0, 7.6, cy1 - cy0, lt(fin, 0.06), 1.4); if (Q) { ctx.fillStyle = al('#000000', 0.38); ctx.beginPath(); for (const y of LA11_wpn) { ctx.moveTo(7.2, y); ctx.ellipse(4.4, y, 2.8, 0.42, 0, 0, 7); } ctx.fill(); ctx.fillStyle = al('#ffffff', 0.18); ctx.fillRect(1.4, K >= 0 ? 0.9 : -4.2, 6, 0.35); }
        shp(ctx, [8.6, -4.6, L, -4.4, L, -1.6, 8.6, -1.4], fin, -4.6, -1.4); shp(ctx, [8.6, -1.6, L - 1.4, -1.6, L - 1.4, -0.2, 9.8, 0.6, 8.6, 0.6], lt(fin, -0.08), -1.6, 0.6);
        if (Q) { ctx.strokeStyle = al('#ffffff', 0.2 + Math.abs(K) * 0.2); ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(9, K >= 0 ? -2 : -4.2); ctx.lineTo(L - 0.4, K >= 0 ? -2 : -4.1); ctx.stroke(); }
        shp(ctx, [L - 3.8, -4.4, L - 0.6, -4.4, L - 0.8, -5.8], fin, -5.8, -4.4); ctx.fillStyle = '#0a0a0c'; ctx.fillRect(L - 0.4, -3.6, 0.5, 1.4);
        tguard(ctx, -0.6); return; }
      if (kind === 'derringer') { const L = 12; pgrip(ctx, -2, '#6a4a2a', 1.6); box(ctx, -5, -1.6, L + 3.4, 2.8, '#6a4a2a', 0.6); box(ctx, -5.4, -4.6, L + 4.4, 3.4, '#9a8458', 0.6); ctx.fillStyle = '#0c0c0e'; ctx.fillRect(L - 1.2, -3.6, 0.5, 1.6); tguard(ctx, 0.4); return; }
      // súng lục bán tự động (~19 cm): khung polymer có ray, báng nghiêng 18° có gai nhám, thân trượt thép vát mép, rãnh kéo, cửa hất vỏ, đầu ngắm
      const L = L0 * 0.72;
      shp(ctx, [-6.2, -1.3, -7.9, -0.5, -7.2, 0.4, -9.4, 9.2, -8.9, 10.4, -2.6, 10.4, -2.3, 9.4, -0.7, 4.6, -0.6, 2.6, 0, 0.9], POLY, -1, 10.4);
      if (Q) { ctx.fillStyle = al('#000000', 0.32); ctx.beginPath(); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) ctx.rect(-7.6 + j * 1.6 - i * 0.28, 2.4 + i * 1.2, 0.5, 0.5); ctx.fill(); }
      box(ctx, -9.2, 9.8, 6.8, 1.2, '#1a1a1c', 0.3);
      shp(ctx, [-6.4, -1.4, L - 1.6, -1.4, L - 1.6, 0.4, 5.8, 0.6, 0, 0.9], POLY, -1.4, 0.9);
      if (Q) { ctx.fillStyle = al('#000000', 0.45); ctx.beginPath(); for (let x = 7.6; x < L - 2.4; x += 1.4) ctx.rect(x, -0.3, 0.7, 0.5); ctx.fill(); }
      shp(ctx, [-6.9, -4.6, L - 1.1, -4.8, L, -4.1, L, -1.3, -6.9, -1.3], fin, -4.8, -1.3);
      ctx.fillStyle = '#121214'; ctx.fillRect(0.8, -4.75, 4.6, 1.5); ctx.fillStyle = lt(fin, 0.18); ctx.fillRect(1.1, -4.45, 3.8, 0.9);
      if (Q) { ctx.strokeStyle = al('#000000', 0.55); ctx.lineWidth = 0.3; ctx.beginPath(); for (let i = 0; i < 6; i++) { ctx.moveTo(-6.2 + i * 0.6, -4.4); ctx.lineTo(-6.2 + i * 0.6, -1.6); } ctx.stroke();
        ctx.strokeStyle = al('#ffffff', 0.18 + Math.abs(K) * 0.2); ctx.beginPath(); ctx.moveTo(-6.6, K >= 0 ? -1.7 : -4.4); ctx.lineTo(L - 0.6, K >= 0 ? -1.7 : -4.5); ctx.stroke(); }
      shp(ctx, [-6.6, -4.6, -6.6, -5.6, -4.8, -5.6, -4.8, -4.6], '#18181a', -5.6, -4.6); shp(ctx, [L - 2.4, -4.8, L - 2.2, -5.6, L - 1.4, -5.6, L - 1.3, -4.8], '#18181a', -5.6, -4.8);
      ctx.fillStyle = '#08080a'; ctx.fillRect(L - 0.4, -3.4, 0.5, 1.6); box(ctx, 0.6, -1.1, 2.8, 0.7, '#18181a', 0.3);
      tguard(ctx, 0.4); return; }
    case 'smg': case 'assault': {
      const as = kind === 'assault', L = as ? 70 : 46, x0 = as ? -27 : -16, hg = as ? L * 0.42 : L * 0.55;
      if (as) { shp(ctx, [-8, -3.8, x0 + 2, -3.4, x0 + 1, 5.4, x0 + 5, 6.4, -12, 3, -8, 1.6], POLY, -4, 6.4); box(ctx, x0 - 0.8, -3.6, 2, 9.8, '#151517', 0.6); if (Q) { ctx.strokeStyle = al('#000000', 0.4); ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(-10, -1); ctx.lineTo(x0 + 4, -1.2); ctx.stroke(); } }
      else { ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, -2.6); ctx.lineTo(x0, -2); ctx.lineTo(x0, 4); ctx.lineTo(-6, 1.4); ctx.stroke(); ctx.strokeStyle = '#4a4c52'; ctx.lineWidth = 0.8; ctx.stroke(); box(ctx, x0 - 1.2, -2.6, 2, 7.4, '#1a1a1c', 0.6); }
      pgrip(ctx, 0, POLY, 2.4);
      // băng đạn: thẳng (tiểu liên) / cong (súng trường), có gân và đế
      const mx0 = as ? 6.4 : L * 0.18; if (as) { ctx.beginPath(); ctx.moveTo(mx0, 1.6); ctx.lineTo(mx0 + 5.4, 1.6); ctx.quadraticCurveTo(mx0 + 6.4, 8, mx0 + 10.4, 13.6); ctx.lineTo(mx0 + 5.6, 15.4); ctx.quadraticCurveTo(mx0 + 1.6, 9, mx0, 1.6); ctx.closePath(); } else { ctx.beginPath(); ctx.moveTo(mx0, 1.4); ctx.lineTo(mx0 + 4.2, 1.4); ctx.lineTo(mx0 + 5, 13); ctx.lineTo(mx0 + 1.4, 13.4); ctx.closePath(); }
      ctx.fillStyle = cylG2(ctx, 0, 14, '#26262a'); ctx.fill(); outline(ctx, 0.6); if (Q) { ctx.strokeStyle = al('#ffffff', 0.12); ctx.lineWidth = 0.35; ctx.beginPath(); for (let i = 1; i < 4; i++) { const u = i / 4; ctx.moveTo(mx0 + 0.6 + (as ? u * u * 5 : u * 0.8), 1.6 + u * 12); ctx.lineTo(mx0 + 4.6 + (as ? u * u * 5.4 : u * 0.8), 1.6 + u * 11.4); } ctx.stroke(); }
      box(ctx, -8.4, -4.8, hg + 8.4, 3.4, fin, 0.8); box(ctx, -6, -1.6, as ? 20 : 18, 3.4, lt(fin, -0.12), 0.6);
      ctx.fillStyle = '#121214'; ctx.fillRect(4, -4.4, 5, 1.6); if (Q) { ctx.fillStyle = lt(fin, 0.2); ctx.fillRect(4.4, -4.1, 4, 0.5); }
      if (as) { box(ctx, -6, -6.2, hg + 4, 1.4, '#18181a', 0.2); if (Q) { ctx.fillStyle = al('#000000', 0.55); ctx.beginPath(); for (let x = -5.4; x < hg - 2; x += 1.4) ctx.rect(x, -6.2, 0.6, 0.6); ctx.fill(); } box(ctx, 2, -10, 9, 3.8, '#1e1f22', 1.2); ctx.fillStyle = al('#7a9ab0', 0.4 + Math.max(0, K) * 0.25); ctx.fillRect(10.4, -9.4, 0.7, 2.6); }
      else { ctx.fillStyle = '#1a1a1c'; ctx.fillRect(-4, -6, 3, 1.4); ctx.beginPath(); ctx.arc(-2.5, -6.2, 0.9, 0, 7); ctx.fill(); }
      const he = as ? L * 0.8 : L * 0.84; box(ctx, hg, -4.4, he - hg, as ? 5.8 : 4.6, as ? POLY : '#3a3c40', 1);
      if (Q) { ctx.fillStyle = '#0e0e10'; ctx.beginPath(); for (let x = hg + 2.4; x < he - 2; x += as ? 3.2 : 2.4) { ctx.moveTo(x + (as ? 1.1 : 0.55), as ? -1.4 : -2.1); ctx.ellipse(x, as ? -1.4 : -2.1, as ? 1.1 : 0.55, as ? 0.55 : 0.8, 0, 0, 7); } ctx.fill(); }
      barrel(ctx, he, L - (as ? 4 : 2), 1, '#2a2a2e'); shp(ctx, [he - 2.6, -4.4, he - 0.4, -4.4, he - 1.2, -8, he - 2, -8], '#1e1e20', -8, -4.4);
      box(ctx, L - (as ? 5 : 3), -1.7, as ? 5 : 3, 2.6, '#1a1a1c', 0.4); if (Q && as) { ctx.fillStyle = '#050506'; ctx.fillRect(L - 3.8, -1.6, 0.6, 2.4); ctx.fillRect(L - 2.2, -1.6, 0.6, 2.4); }
      tguard(ctx, 1.4); return; }
    case 'rifle': case 'hunter': {
      // súng trường khoá nòng (~110 cm): báng có cổ tay báng, khoá nòng, tay kéo khoá nòng núm tròn, nòng thon, hãm nảy; ống ngắm có loa vật kính/thị kính, núm chỉnh
      const L = 84, sc = kind === 'hunter' ? WN : mx(grey(c, 0.4), '#3a3a30', 0.4);
      woodStock(ctx, () => { ctx.beginPath(); ctx.moveTo(2, -3.6); ctx.lineTo(-28, -2.6); ctx.lineTo(-30, 6.4); ctx.lineTo(-26, 7); ctx.quadraticCurveTo(-14, 4.6, -6, 5.6); ctx.quadraticCurveTo(-3, 3, 3, 2.4); ctx.lineTo(L * 0.62, 1.8); ctx.quadraticCurveTo(L * 0.65, 0.4, L * 0.63, -1.2); ctx.lineTo(4, -1.6); ctx.closePath(); }, sc);
      ctx.fillStyle = '#1c1c1e'; ctx.fillRect(-30.4, -2.8, 2, 9.8); box(ctx, -2.4, -4.8, 18, 3.8, fin, 1); box(ctx, 4, 2.2, 9, 1.4, '#1a1a1c', 0.3);
      ctx.beginPath(); ctx.moveTo(16, -4.3); ctx.lineTo(L - 4, -3.3); ctx.lineTo(L - 4, -1.5); ctx.lineTo(16, -1.5); ctx.closePath(); ctx.fillStyle = cylG(ctx, 1.4, 1.4, fin, true); ctx.fill(); outline(ctx, 0.55);
      box(ctx, L - 5, -3.8, 5.4, 2.8, '#1e1e20', 0.4); if (Q) { ctx.fillStyle = '#050506'; ctx.fillRect(L - 3.6, -3.7, 0.6, 2.6); ctx.fillRect(L - 2, -3.7, 0.6, 2.6); }
      if (d.scope) { box(ctx, 1, -11.2, 20, 2.8, '#1e1f22', 1.2); shp(ctx, [-3.4, -12.8, 1.4, -11.6, 1.4, -8.0, -3.4, -6.8], '#1e1f22', -12.8, -6.8); shp(ctx, [17, -11.2, 23.4, -13.4, 23.4, -6.2, 17, -8.4], '#1e1f22', -13.4, -6.2);
        box(ctx, 8.4, -13.4, 3, 2.4, '#26272a', 0.4); box(ctx, 3.6, -8.4, 2, 3.6, '#2a2a2c', 0.3); box(ctx, 14, -8.4, 2, 3.6, '#2a2a2c', 0.3);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = al('#7ab8d8', 0.3 + Math.max(0, K) * 0.25); ctx.fillRect(22.8, -12.6, 0.6, 5.6); ctx.globalCompositeOperation = 'source-over'; }
      ctx.strokeStyle = EDGE; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(10.4, 1.4); ctx.stroke(); ctx.strokeStyle = lt(fin, 0.2); ctx.lineWidth = 0.55; ctx.stroke(); ctx.beginPath(); ctx.arc(10.5, 1.8, 1.1, 0, 7); ctx.fillStyle = cylG(ctx, 1.1, 1.1, fin, true); ctx.fill(); outline(ctx, 0.4);
      tguard(ctx, 0); return; }
    case 'pump': case 'double': case 'blunder': {
      const L = kind === 'blunder' ? 66 : 74; woodStock(ctx, () => { ctx.beginPath(); ctx.moveTo(0, -3.4); ctx.lineTo(-26, -2); ctx.lineTo(-27, 6.6); ctx.lineTo(-22, 7.2); ctx.quadraticCurveTo(-10, 4.6, -2, 3); ctx.lineTo(1, 2); ctx.closePath(); }, kind === 'blunder' ? '#6a4428' : WN);
      ctx.fillStyle = '#1c1c1e'; ctx.fillRect(-27.4, -2, 1.8, 9);
      if (kind === 'blunder') { box(ctx, -1, -3.6, 14, 5, '#8a6a3a'); const P = () => { ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(L - 6, -1.8); ctx.lineTo(L, -4.4); ctx.lineTo(L, 3); ctx.lineTo(L - 6, 1.6); ctx.lineTo(12, 1.6); ctx.closePath(); }; P(); ctx.fillStyle = cylG(ctx, 3, 3, '#8a6a3a', true); ctx.fill(); outline(ctx, 0.6); ctx.fillStyle = '#0c0c0e'; ctx.fillRect(L - 0.6, -3.6, 0.6, 5.8); band(ctx, L * 0.5, 2, 2, BRASS); tguard(ctx, 1); return; }
      box(ctx, -1, -4.4, 14, 6, fin, 0.5); barrel(ctx, 13, L, kind === 'double' ? 1.6 : 1.2, fin);
      if (kind === 'double') { ctx.strokeStyle = al('#000000', 0.55); ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(L, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(13, 1.6); ctx.lineTo(40, 1.6); ctx.lineTo(40, 3.6); ctx.lineTo(13, 3.6); ctx.closePath(); ctx.fillStyle = cylG2(ctx, 1.6, 3.6, WN); ctx.fill(); outline(ctx, 0.5); }
      else { barrel(ctx, 13, L - 6, 0.9, '#2a2a2e'); ctx.save(); ctx.translate(0, 2.2); box(ctx, L * 0.4, -1.8, 20, 3.8, WN, 1); if (Q) { ctx.strokeStyle = al('#000000', 0.4); ctx.lineWidth = 0.3; ctx.beginPath(); for (let x = L * 0.4 + 2; x < L * 0.4 + 19; x += 1.6) { ctx.moveTo(x, -1.6); ctx.lineTo(x, 1.8); } ctx.stroke(); } ctx.restore(); }
      tguard(ctx, 1); return; }
    case 'tube': case 'drum': case 'cannon': {
      if (kind === 'cannon') { // pháo tay: nòng đồng đúc, đai, cán gỗ
        rod(ctx, -26, 6, 1.8, WN, 'wood'); const P = () => { ctx.beginPath(); ctx.moveTo(4, -4.2); ctx.lineTo(54, -3.4); ctx.lineTo(56, -4.6); ctx.lineTo(56, 4.6); ctx.lineTo(54, 3.4); ctx.lineTo(4, 4.2); ctx.quadraticCurveTo(0, 0, 4, -4.2); ctx.closePath(); }; P(); ctx.fillStyle = cylG(ctx, 4.6, 4.6, BRONZE, true); ctx.fill(); outline(ctx, 0.7); for (const x of LA12_wpn) band(ctx, x, 1.6, 4.4, lt(BRONZE, -0.15)); ctx.fillStyle = '#0c0c0e'; ctx.fillRect(55.4, -2.6, 0.6, 5.2); return; }
      const big = L0 > 50, L = big ? 110 : 64, r = big ? 4.6 : kind === 'drum' ? 2.6 : 3.4, x0 = big ? -44 : -14, tc = mx('#4a5040', grey(c, 0.5), 0.3);
      ctx.beginPath(); ctx.rect(x0, -r, L, r * 2); ctx.fillStyle = cylG(ctx, r, r, tc, false); ctx.fill(); outline(ctx, 0.7); band(ctx, x0 + 1.5, 3, r + 0.6, '#2a2a2c'); band(ctx, x0 + L - 1.5, 3, r + 0.6, '#2a2a2c');
      if (kind === 'drum') { ctx.beginPath(); ctx.arc(L * 0.18, 4, 5.4, 0, 7); ctx.fillStyle = cylG(ctx, 6, 6, '#3a3c40', true); ctx.fill(); outline(ctx, 0.6); if (Q) { ctx.fillStyle = '#1a1a1c'; for (let i = 0; i < 6; i++) { const an = i * Math.PI / 3; ctx.beginPath(); ctx.arc(L * 0.18 + Math.cos(an) * 3, 4 + Math.sin(an) * 3, 0.9, 0, 7); ctx.fill(); } } }
      pgrip(ctx, 2, POLY, 1.6); if (big) { pgrip(ctx, 26, POLY, 0.6); box(ctx, 8, -r - 4.6, 10, 3.6, '#2a2a2c', 0.6); }
      if (Q) { ctx.fillStyle = al('#c8a040', 0.6); ctx.fillRect(x0 + L * 0.72, -r, 1.6, r * 2); ctx.fillStyle = al('#000000', 0.18); ctx.fillRect(x0 + 3, K >= 0 ? -r : r * 0.3, L - 6, r * 0.7); } return; }
    case 'mini': { // súng máy xoay nòng cầm tay: thân hộp, bó 6 nòng quay, tay cầm trên
      const L = 72, sp = (f && f.spin || 0) * T * 30; box(ctx, -12, -7, 30, 13, fin, 1.2); box(ctx, -4, -11, 16, 3.6, '#2a2a2c', 1);
      for (let i = 0; i < 3; i++) { const y = -4 + i * 3.8, k = (i + Math.floor(sp)) % 3; ctx.beginPath(); ctx.rect(18, y - 1.1, L - 18, 2.2); ctx.fillStyle = cylG(ctx, 1.1, 1.1, k === 0 ? '#5e6168' : k === 1 ? '#45484e' : '#33363b', true); ctx.fill(); outline(ctx, 0.45); }
      for (const x of [20, L - 6]) { ctx.beginPath(); ctx.rect(x, -6.4, 3, 12.4); ctx.fillStyle = cylG2(ctx, -6.4, 6, '#2a2a2c'); ctx.fill(); outline(ctx, 0.5); }
      ctx.fillStyle = BRASS; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.rect(-2 + i * 2.4, 6 + i * 1.3, 1.8, 3.4); ctx.fill(); } pgrip(ctx, 2, POLY, 1.6); return; }
    case 'flame': { // phun lửa: bình nhiên liệu, ống dẫn, nòng có đầu mồi
      ctx.beginPath(); ctx.ellipse(10, 7.6, 11, 4.2, 0, 0, 7); ctx.fillStyle = cylG(ctx, 4.2, 4.2, mx('#6a3a2a', grey(c, 0.5), 0.3), true); ctx.fill(); outline(ctx, 0.65); band(ctx, 2, 1.2, 4, '#2a2a2c'); band(ctx, 18, 1.2, 4, '#2a2a2c');
      pgrip(ctx, -2, POLY, 2); box(ctx, -8, -4.6, 30, 5.6, fin, 0.6); barrel(ctx, 22, 52, 1.6, '#3a3c40'); box(ctx, 50, -2.8, 5, 4, '#56585e', 0.6);
      ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(20, 7); ctx.quadraticCurveTo(30, 6, 30, 1); ctx.stroke(); ctx.strokeStyle = '#2a2a2c'; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(120,170,255,0.65)'; ctx.beginPath(); ctx.arc(56, 0, 0.9 + Math.sin(T * 30) * 0.25, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,150,60,0.55)'; ctx.beginPath(); ctx.arc(56.6, -0.6, 1.4 + Math.sin(T * 23) * 0.3, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; return; }
  }
}
// súng năng lượng: khung thép + cuộn đồng + ống thuỷ tinh, lõi phát sáng dịu (hiệu ứng đặc biệt)
function drawSci(ctx, d, v, id) {
  const c = d.c || '#7ab8ff', long = (d.len || 40) >= 52, L = long ? 70 : 42, fin = '#3a3c42';
  pgrip(ctx, 0, POLY, 2.2); if (long) { ctx.beginPath(); ctx.moveTo(-6, -3.4); ctx.lineTo(-26, -2.4); ctx.lineTo(-27, 6); ctx.lineTo(-22, 6.4); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fillStyle = cylG2(ctx, -3, 6, POLY); ctx.fill(); outline(ctx, 0.6); }
  box(ctx, -8, -5, L * 0.45 + 8, 6.4, fin, 1); barrel(ctx, L * 0.45, L, 1.3, '#2e3034'); box(ctx, L - 4, -2.6, 5, 4.2, '#4a4c52', 0.8);
  // ống thuỷ tinh chứa lõi
  const gx = L * 0.12, gw = L * 0.3; ctx.beginPath(); ctx.rect(gx, -8.6, gw, 3.6); ctx.fillStyle = cylG2(ctx, -8.6, -5, mx('#262a30', grey(c, 0.3), 0.32)); ctx.fill(); outline(ctx, 0.5); band(ctx, gx, 1.4, 2.2, '#4a4c52'); band(ctx, gx + gw, 1.4, 2.2, '#4a4c52');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = al(grey(c, 0.25), 0.22 + Math.sin(T * 6) * 0.05); ctx.fillRect(gx + 1, -7.4, gw - 2, 1.1); ctx.globalCompositeOperation = 'source-over';
  // cuộn dây đồng quanh nòng
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let x = L * 0.5; x < L * 0.85; x += 1.6) { ctx.moveTo(x, -2.6); ctx.lineTo(x + 0.8, 2.6); } ctx.stroke(); ctx.strokeStyle = al('#e8b070', 0.28); ctx.lineWidth = 0.3; ctx.stroke(); tguard(ctx, 0.4);
  if (d.scope) { box(ctx, 2, -12.6, 18, 3, '#1e1f22', 1.2); }
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = al(grey(c, 0.25), 0.24 + Math.round(Math.sin(T * 18) * 2) / 40); ctx.beginPath(); ctx.arc(L + 1, -0.4, 1.1, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
}
// cung: gỗ tầng (recurve) / cung dài, dây gai, tên có lông; ná cao su
function drawBow(ctx, d, v, f) {
  const c = d.c || '#6a4a2a', pull = f && f.st === 'shoot' ? 0 : 1;
  if (v === 'sling') { ctx.strokeStyle = EDGE; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(3, 0); ctx.lineTo(10, -7); ctx.moveTo(3, 0); ctx.lineTo(10, 7); ctx.stroke(); ctx.strokeStyle = woodOf(c); ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(10, -7); ctx.lineTo(-3 - pull * 6, 0); ctx.lineTo(10, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(-3 - pull * 6, 0, 1.4, 2.2, 0, 0, 7); fillE(ctx, '#4a3426', 0.4); return; }
  const H = v === 'long' ? 78 : v === 'compound' ? 52 : 64, rec = v !== 'long' && v !== 'compound', wc = v === 'compound' ? '#2c2d30' : v === 'spirit' ? '#c8d8e8' : woodOf(c), th = v === 'long' ? 1.7 : 1.9;
  const lim = (s) => { ctx.beginPath(); ctx.moveTo(-1, s * 6); ctx.quadraticCurveTo(-1 - H * 0.18, s * H * 0.55, -H * 0.18, s * H * 0.92); if (rec) ctx.quadraticCurveTo(-H * 0.16, s * H, -H * 0.08, s * H * 1.02); };
  const nx = rec ? -H * 0.08 : -H * 0.18, ny = rec ? H * 1.02 : H * 0.92, sx = -H * (rec ? 0.2 : 0.22) - pull * 14;
  ctx.lineCap = 'round'; ctx.strokeStyle = EDGE; ctx.lineWidth = th + 1.3; lim(1); ctx.stroke(); lim(-1); ctx.stroke(); ctx.strokeStyle = wc; ctx.lineWidth = th; lim(1); ctx.stroke(); lim(-1); ctx.stroke();
  ctx.strokeStyle = al('#fff6e8', 0.22 + Math.abs(K) * 0.2); ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(-0.6, K >= 0 ? 7 : -7); ctx.quadraticCurveTo(-H * 0.17, (K >= 0 ? 1 : -1) * H * 0.55, -H * 0.17, (K >= 0 ? 1 : -1) * H * 0.9); ctx.stroke();
  if (v === 'compound') for (const s of LA2_wpn) { ctx.beginPath(); ctx.ellipse(nx, s * ny, 2.6, 3, 0, 0, 7); fillE(ctx, '#5a5c62', 0.5); }
  // tay cầm cung (riser) bọc da
  ctx.beginPath(); ctx.moveTo(-2.4, -7); ctx.quadraticCurveTo(0.8, 0, -2.4, 7); ctx.lineTo(1.6, 6); ctx.quadraticCurveTo(3, 0, 1.6, -6); ctx.closePath(); ctx.fillStyle = cylG(ctx, 7, 7, v === 'compound' ? '#2a2a2c' : '#3a2a22', false); ctx.fill(); outline(ctx, 0.6);
  // dây cung
  ctx.strokeStyle = v === 'spirit' ? 'rgba(210,235,255,0.85)' : 'rgba(225,218,196,0.9)'; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(nx, -ny); ctx.lineTo(sx, 0); ctx.lineTo(nx, ny); ctx.stroke();
  if (f && f.st !== 'shoot') { // tên đặt sẵn: thân gỗ, mũi thép, lông vũ
    ctx.strokeStyle = EDGE; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 70, 0); ctx.stroke(); ctx.strokeStyle = '#a8865a'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 69, -1.2); ctx.lineTo(sx + 74, 0); ctx.lineTo(sx + 69, 1.2); ctx.closePath(); fillE(ctx, '#7a7e84', 0.4);
    ctx.fillStyle = '#6a2a22'; ctx.beginPath(); ctx.moveTo(sx + 1, 0); ctx.lineTo(sx + 2, -2); ctx.lineTo(sx + 9, -1.6); ctx.lineTo(sx + 8, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#d8d0b8'; ctx.beginPath(); ctx.moveTo(sx + 1, 0); ctx.lineTo(sx + 2, 2); ctx.lineTo(sx + 9, 1.6); ctx.lineTo(sx + 8, 0); ctx.closePath(); ctx.fill(); }
}

// ---------- khiên (tay sau, nhìn chéo 3/4) ----------
const SHC = { heater: ['#3e4a5e', '#7a7c80'], tower: ['#4c4a44', '#76787c'], buckler: ['#5a3e28', '#7a7c80'], legion: ['#6a2226', BRASS], mirror: ['#9aa0a8', '#c8ccd2'], spiked: ['#3e2a26', '#6a6c70'], axeshield: ['#5a4a32', BRASS] };
export function drawShield(ctx, x, y, flat, v) {
  v = SHC[v] ? v : 'heater'; const [bc, rc] = SHC[v]; CTX = ctx; ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; const k0 = K; K = 0.6;
  const shape = (k) => { ctx.beginPath();
    if (v === 'tower') { ctx.moveTo(-12 * k, -38 * k); ctx.quadraticCurveTo(0, -40 * k, 12 * k, -38 * k); ctx.lineTo(12 * k, 36 * k); ctx.quadraticCurveTo(0, 38 * k, -12 * k, 36 * k); ctx.closePath(); }
    else if (v === 'legion') { ctx.moveTo(-11 * k, -36 * k); ctx.quadraticCurveTo(0, -38.5 * k, 11 * k, -36 * k); ctx.lineTo(11 * k, 36 * k); ctx.quadraticCurveTo(0, 38.5 * k, -11 * k, 36 * k); ctx.closePath(); }
    else if (v === 'buckler' || v === 'mirror' || v === 'spiked') { const r = v === 'buckler' ? 16 : 21; ctx.ellipse(0, 0, r * k * 0.6, r * k, 0, 0, 7); }
    else { ctx.moveTo(0, -29 * k); ctx.quadraticCurveTo(14 * k, -28 * k, 14 * k, -10 * k); ctx.quadraticCurveTo(13 * k, 16 * k, 0, 31 * k); ctx.quadraticCurveTo(-13 * k, 16 * k, -14 * k, -10 * k); ctx.quadraticCurveTo(-14 * k, -28 * k, 0, -29 * k); } };
  if (v === 'spiked') { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(Math.cos(a - 0.18) * 11, Math.sin(a - 0.18) * 19); ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 27); ctx.lineTo(Math.cos(a + 0.18) * 11, Math.sin(a + 0.18) * 19); } ctx.fillStyle = '#6a6c70'; ctx.fill(); outline(ctx, 0.6); }
  if (v === 'axeshield') { const P = () => { ctx.beginPath(); ctx.moveTo(10, -24); ctx.quadraticCurveTo(26, 0, 10, 24); ctx.lineTo(8, 0); ctx.closePath(); }; P(); plate(ctx, STEEL, -24, 24, 0.7); }
  // mặt khiên cong: gradient ngang (sáng phía trước-trên), vân gỗ/da phủ, viền kim loại
  shape(1); const g = ctx.createLinearGradient(-15, -10, 15, 10), metal = v === 'mirror';
  g.addColorStop(0, lt(bc, -0.45)); g.addColorStop(0.45, bc); g.addColorStop(0.75, lt(bc, metal ? 0.45 : 0.18)); g.addColorStop(1, lt(bc, -0.1)); ctx.fillStyle = g; ctx.fill(); outline(ctx, 0.9);
  if (!flat) {
    ctx.save(); shape(1); ctx.clip();
    if (!metal && Q) { ctx.strokeStyle = al('#000000', 0.18); ctx.lineWidth = 0.5; ctx.beginPath(); for (let i = -4; i <= 4; i++) { ctx.moveTo(i * 3.6, -42); ctx.lineTo(i * 3.6 + 1, 42); } ctx.stroke(); ctx.fillStyle = al('#000000', 0.16); ctx.beginPath(); ctx.ellipse(6, 12, 5, 3, 0.4, 0, 7); ctx.ellipse(-5, -14, 3, 2, 0, 0, 7); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = rc; ctx.lineWidth = 1.6; shape(0.96); ctx.stroke(); ctx.strokeStyle = al('#ffffff', 0.2); ctx.lineWidth = 0.4; shape(0.93); ctx.stroke();
    if (v === 'legion') { ctx.strokeStyle = al(BRASS, 0.85); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, 32); ctx.moveTo(-9, -24); ctx.lineTo(9, -16); ctx.moveTo(9, -24); ctx.lineTo(-9, -16); ctx.moveTo(-9, 24); ctx.lineTo(9, 16); ctx.moveTo(9, 24); ctx.lineTo(-9, 16); ctx.stroke(); }
    else if (v === 'tower') { ctx.strokeStyle = al('#141418', 0.45); ctx.lineWidth = 0.7; ctx.beginPath(); for (const yy of LA13_wpn) { ctx.moveTo(-11, yy); ctx.lineTo(11, yy); } ctx.stroke(); ctx.fillStyle = '#9a9ca0'; for (const yy of LA13_wpn) for (const xx of LA14_wpn) { ctx.beginPath(); ctx.arc(xx, yy, 0.8, 0, 7); ctx.fill(); } }
    else if (v === 'mirror') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(3, -18); ctx.lineTo(-6, 10); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    else if (v === 'heater') { ctx.strokeStyle = al('#a8905a', 0.75); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 25); ctx.moveTo(-11, -8); ctx.lineTo(11, -8); ctx.stroke(); }
    if (v !== 'mirror') { const by = v === 'heater' ? -8 : 0, br = v === 'buckler' ? 5 : 3.6; const rg = ctx.createRadialGradient(-br * 0.3 + 1, by - br * 0.4, 0.3, 0, by, br); rg.addColorStop(0, '#c8cace'); rg.addColorStop(0.5, '#6a6c72'); rg.addColorStop(1, '#2a2a2e'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, by, br, 0, 7); ctx.fill(); outline(ctx, 0.6); }
    ctx.strokeStyle = al('#141418', 0.4); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(5, 4); ctx.lineTo(9, 10); ctx.moveTo(-6, 8); ctx.lineTo(-3, 14); ctx.stroke(); }
  K = k0; ctx.restore();
}

// ---------- roi, xích, côn, quạt, chảo ----------
const WPTS = new Float32Array(32);
function chainLine(ctx, pts, n, x0, y0, c, w) { ctx.lineCap = 'round'; ctx.strokeStyle = EDGE; ctx.lineWidth = w + 1; ctx.beginPath(); ctx.moveTo(x0, y0); for (let i = 0; i < n * 2; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash([w * 1.3, w * 0.7]); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = al('#ffffff', 0.25); ctx.lineWidth = w * 0.35; ctx.setLineDash([w * 0.6, w * 1.4]); ctx.stroke(); ctx.setLineDash([]); }

// ---------- vẽ vũ khí ----------
export function drawWeapon(ctx, w, hx, hy, a, f, active, time) {
  if (!(a === a)) a = 0; if (!(hx === hx) || !(hy === hy)) { tipOut[0] = tipOut[2] = hx || 0; tipOut[1] = tipOut[3] = hy || 0; return tipOut; }
  let d = w.draw || { t: 'none' }; EL = w.el && ET[w.el] ? w.el : d.glow && d.t !== 'saber' && !d.coil ? elNear(d.glow) : null; if (w.el) d = elDraw(w, d);
  const id = w.base || w.id, ux = Math.sin(a * R), uy = Math.cos(a * R), nx = -uy, ny = ux, v = WV[id] || null;
  tipOut[0] = hx + ux * 30; tipOut[1] = hy + uy * 30; tipOut[2] = hx; tipOut[3] = hy;
  if (d.t === 'none' || d.t === 'gaunt' || d.t === 'claw' || d.t === 'katar' || d.t === 'tonfa') return tipOut;
  const L = d.len || 40, c = d.c || '#ccc'; T = time || 0; ACT = active; CTX = ctx;
  K = nx * LX + ny * LY; KX = ux * LX + uy * LY; if (!(K === K)) K = 0; if (!(KX === KX)) KX = 0;
  { const m = ctx.getTransform(); const sc = Math.hypot(m.a, m.b) || 1; Q = sc >= 1.15; PX = 1 / sc; }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const loc = () => { ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI / 2); };
  switch (d.t) {
    case 'blade': case 'saw': case 'cleaver': {
      const vv = v || (d.t === 'cleaver' ? 'cleaver' : d.t === 'saw' ? 'serrate' : L <= 40 && !d.curve ? 'dagger' : d.curve ? 'sabre' : 'arming');
      loc(); let e;
      if (vv === 'chainsaw') e = chainsaw(ctx, d, L);
      else { const big = vv === 'giant' || vv === 'great' || vv === 'zweih' || vv === 'scale' || vv === 'yoru', W = Math.max(0.8, Math.min((d.w || 6) / 2 * 0.85, WCAP[vv] || 2.5));
        BX = hilt(ctx, vv, id, W, big); e = blade(ctx, d, vv, id, L, W, null, active);
      }
      ctx.restore(); tipOut[0] = hx + ux * e; tipOut[1] = hy + uy * e; tipOut[2] = hx + ux * (6 + L * 0.35); tipOut[3] = hy + uy * (6 + L * 0.35); break; }
    case 'saber': { loc(); const e = saber(ctx, d, L); ctx.restore(); tipOut[0] = hx + ux * e; tipOut[1] = hy + uy * e; tipOut[2] = hx + ux * L * 0.4; tipOut[3] = hy + uy * L * 0.4; break; }
    case 'pole': { const pv = v && v !== 'jp' ? v : d.both && !d.tip ? 'bo' : d.tip || 'bo'; loc(); const e = drawPole(ctx, d, pv, L, id); ctx.restore();
      tipOut[0] = hx + ux * (e + 4); tipOut[1] = hy + uy * (e + 4); tipOut[2] = hx + ux * e * 0.5; tipOut[3] = hy + uy * e * 0.5; break; }
    case 'bat': { loc(); const e = drawBat(ctx, d, v, L); ctx.restore(); tipOut[0] = hx + ux * e; tipOut[1] = hy + uy * e; tipOut[2] = hx + ux * L * 0.4; tipOut[3] = hy + uy * L * 0.4; break; }
    case 'pan': { loc(); rod(ctx, -10, 22, 1.7, '#3a2a20', 'wood'); band(ctx, 23, 4, 1.6, '#2a2a2c'); rod(ctx, 24, 30, 1.2, '#2a2a2c', 'metal'); ctx.translate(44, 0); const wok = v === 'wok', pc = mx('#2c2c30', grey(c, 0.5), 0.25), r = wok ? 18 : 14.5;
      // chảo gang nhìn chéo từ trên: vành dày sáng mép, lòng chảo tối có vệt dầu, cán tán đinh
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.82, r, 0, 0, 7); ctx.fillStyle = cylG(ctx, r, r, pc, true); ctx.fill(); outline(ctx, 0.8);
      ctx.beginPath(); ctx.ellipse(0.8, 0, r * 0.68, r * 0.84, 0, 0, 7); const g = ctx.createRadialGradient(-r * 0.2, K >= 0 ? r * 0.3 : -r * 0.3, 1, 0, 0, r); g.addColorStop(0, lt(pc, 0.12)); g.addColorStop(0.6, lt(pc, -0.25)); g.addColorStop(1, lt(pc, -0.5)); ctx.fillStyle = g; ctx.fill();
      if (Q) { ctx.strokeStyle = al('#ffffff', 0.14 + Math.abs(K) * 0.16); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.76, r * 0.93, 0, K >= 0 ? 0.4 : Math.PI + 0.4, K >= 0 ? 1.6 : Math.PI + 1.6); ctx.stroke(); ctx.strokeStyle = al('#ffffff', 0.06); ctx.beginPath(); ctx.ellipse(0.8, 0, r * 0.4, r * 0.5, 0, 0, 7); ctx.stroke(); ctx.fillStyle = al('#5a3018', 0.22); ctx.beginPath(); ctx.ellipse(3, 4, 3, 4.6, 0.3, 0, 7); ctx.fill(); ctx.fillStyle = '#4a4a50'; ctx.beginPath(); ctx.arc(-r * 0.74, -1.4, 0.6, 0, 7); ctx.arc(-r * 0.74, 1.4, 0.6, 0, 7); ctx.fill(); }
      if (wok) { ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r * 0.82 + 2, 0, 3, -1.6, 1.6); ctx.stroke(); ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.restore(); const cx = hx + ux * 44, cy = hy + uy * 44; tipOut[0] = cx + ux * 12; tipOut[1] = cy + uy * 12; tipOut[2] = hx + ux * 24; tipOut[3] = hy + uy * 24; break; }
    case 'whip': whip(ctx, d, v, w, hx, hy, a, ux, uy, nx, ny, active, loc); break;
    case 'fan': fan(ctx, d, v, hx, hy, a, ux, uy, active); break;
    case 'chain': flailSticks(ctx, d, v, hx, hy, a, ux, uy, nx, ny, active); break;
    case 'gun': loc(); if (d.coil) drawSci(ctx, d, v, id); else drawGun(ctx, d, v, f); ctx.restore(); break;
    case 'bow': loc(); drawBow(ctx, d, v, f); ctx.restore(); break;
    case 'xbow': loc(); drawGun(ctx, { len: 40, c, t: 'xbow' }, v, f); ctx.restore(); break;
  }
  return tipOut;
}
// hệ nguyên tố (đợt 14): không nhuộm cả vũ khí, không vạch neon – thép mang dấu vết của hệ như đồ rèn thật:
// Hỏa: màu ram nhiệt (vàng rơm → tím → lam) gần chuôi + mép âm ỉ; Băng: sương giá đọng mép, thép ngả lạnh; Lôi: vân sét khắc axit;
// Phong: vân gió uốn; Thổ: thép xỉn vết gỉ đồng, khảm đồng gốc lưỡi; Ám: thép nhuộm đen, mép ánh tím; Quang: khảm chỉ vàng;
// Độc: vết ăn mòn xanh đen; Huyết: rãnh máu sẫm đỏ; Thủy: vân thép damascus gợn sóng ánh lam. Chuôi/cán giữ màu gốc, dây quấn nhuộm theo hệ.
const ET = { hoa: ['#a08c7e', '#e07a3c', '#ff7a3a'], bang: ['#b2c2ce', '#d6eaf4', '#9fe3ff'], loi: ['#a4a496', '#efe08c', '#f2e14e'], phong: ['#acbab4', '#cfe8dc', '#bdf2dc'], tho: ['#8c806c', '#b08a50', '#c9a46a'],
  am: ['#4c4854', '#9a7ad8', '#8a5ad8'], quang: ['#c2beb0', '#e2c674', '#fff6a8'], doc: ['#7c8676', '#86c88a', '#7cf29a'], huyet: ['#7c6c6e', '#b23a4c', '#e8536f'], thuy: ['#92a6b6', '#7ab4dc', '#5ab8ff'] };
let EL = null; const ELD = new WeakMap();
function elNear(g) { const A = hx(g); let b = null, bd = 1e9; for (const k in ET) { const B = hx(ET[k][2]), dd = (A[0] - B[0]) ** 2 + (A[1] - B[1]) ** 2 + (A[2] - B[2]) ** 2; if (dd < bd) { bd = dd; b = k; } } return b; }
// bản vẽ dùng màu gốc (c0) – chỉ thép ngả nhẹ theo hệ
function elDraw(w, d) { let o = ELD.get(d); if (o) return o; o = { ...d }; if (w.el && 'c0' in d) { if (d.c0) o.c = d.c0; else delete o.c; } ELD.set(d, o); return o; }
const elSteel = (M) => EL ? mx(M, ET[EL][0], EL === 'am' ? 0.62 : 0.4) : M;
const elDye = (c) => EL ? mx(c, grey(ET[EL][1], 0.3), 0.34) : c;
// hoa văn trên lưỡi kiếm (đã có BT/BB của profile): bám theo độ cong lưỡi
function elBlade(ctx, n, bx, L, W, single, ridge) {
  const e = ET[EL], a = e[1], pu = 0.8 + Math.sin(T * 2.6) * 0.2; ctx.save(); ctx.lineCap = 'round'; // không clip: mọi nét nằm trong lưỡi (rẻ hơn)
  const ln = (s, k0, k1) => { ctx.beginPath(); bline(ctx, n, bx, s, k0, k1); ctx.stroke(); };
  switch (EL) {
    case 'hoa': { ctx.fillStyle = gcache('eh' + bx + '|' + L, () => { const g = ctx.createLinearGradient(bx, 0, bx + L * 0.42, 0); g.addColorStop(0, 'rgba(196,150,80,0.42)'); g.addColorStop(0.35, 'rgba(150,90,60,0.32)'); g.addColorStop(0.6, 'rgba(96,70,120,0.26)'); g.addColorStop(0.85, 'rgba(70,100,150,0.16)'); g.addColorStop(1, 'rgba(70,100,150,0)'); return g; }); bpath(ctx, n, bx); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = al('#ff6a2a', 0.16 * pu); ctx.lineWidth = Math.max(0.6, W * 0.5); ln(0.88, 0.25, 0.97); ctx.strokeStyle = al('#ffb070', 0.22 * pu); ctx.lineWidth = 0.3; ln(0.96, 0.4, 0.95); break; }
    case 'bang': { ctx.strokeStyle = 'rgba(236,246,252,0.3)'; ctx.lineWidth = Math.max(0.5, W * 0.35); ln(0.9, 0.08, 0.97); if (!single) ln(-0.9, 0.08, 0.97);
      if (Q) { ctx.strokeStyle = 'rgba(240,250,255,0.55)'; ctx.lineWidth = 0.22; ctx.beginPath(); for (let i = 1; i < n; i++) for (const sg of single ? [1] : [1, -1]) { const x = bx + BT[i * 2] + (i * 37 % 7) * 0.3, y = sY(i, sg * 0.97), h = W * (0.35 + (i * 13 % 5) * 0.08) * sg; ctx.moveTo(x, y); ctx.lineTo(x + 0.5, y - h); ctx.moveTo(x + 0.5, y - h * 0.5); ctx.lineTo(x + 1.3, y - h * 0.75); ctx.moveTo(x + 0.25, y - h * 0.3); ctx.lineTo(x - 0.6, y - h * 0.55); } ctx.stroke(); } break; }
    case 'loi': { const zz = (lw, c) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); for (let i = 1; i <= Math.round(n * 0.86); i++) { const x = bx + BT[i * 2], y = sY(i, (i % 2 ? 0.34 : -0.3) * (i % 3 ? 1 : 0.5) + ridge * 0.3); if (i === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y); if (i % 3 === 0) { ctx.lineTo(x + 2.4, sY(i, i % 2 ? 0.75 : -0.7)); ctx.moveTo(x, y); } } ctx.stroke(); };
      zz(0.55, 'rgba(20,20,26,0.4)'); ctx.globalCompositeOperation = 'lighter'; zz(0.25, al(a, (0.3 + 0.25 * (Math.sin(T * 17) > 0.6 ? 1 : 0)) * pu)); break; }
    case 'phong': { ctx.lineWidth = 0.3; for (let q = 0; q < 3; q++) { ctx.strokeStyle = q % 2 ? 'rgba(20,30,28,0.22)' : 'rgba(236,250,244,0.32)'; ctx.beginPath(); for (let i = 1; i < n; i++) { const x = bx + BT[i * 2], y = sY(i, Math.sin(i * 0.9 + q * 2.1) * 0.55); if (i === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); } break; }
    case 'tho': { ctx.fillStyle = 'rgba(70,52,30,0.26)'; for (let i = 1; i < n - 1; i++) { ctx.beginPath(); ctx.ellipse(bx + BT[i * 2] + (i * 29 % 5), sY(i, ((i * 53) % 11) / 6 - 0.9), 1.6 + (i % 3), 0.7 + (i % 2) * 0.4, 0, 0, 7); ctx.fill(); }
      { const i = Math.max(1, Math.round(n * 0.07)), x = bx + BT[i * 2], y = sY(i, ridge * 0.5), h = W * 0.55; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x, y - h); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fillStyle = al(a, 0.85); ctx.fill(); ctx.strokeStyle = 'rgba(40,28,14,0.55)'; ctx.lineWidth = 0.3; ctx.stroke();
        ctx.strokeStyle = al(a, 0.7); ctx.lineWidth = 0.3; ln(ridge * 0.5 + 0.3, 0.1, 0.3); ln(ridge * 0.5 - 0.3, 0.1, 0.3); } break; }
    case 'am': { ctx.fillStyle = 'rgba(14,10,22,0.42)'; ctx.beginPath(); bhalfP(n, bx, -0.8, 0.8, 1); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = al(a, 0.2 * pu); ctx.lineWidth = Math.max(0.5, W * 0.3); ln(0.92, 0.05, 0.97); if (!single) ln(-0.92, 0.05, 0.97); break; }
    case 'quang': { ctx.strokeStyle = 'rgba(60,44,16,0.45)'; ctx.lineWidth = 0.7; ln(ridge * 0.5, 0.04, 0.55); ctx.strokeStyle = al(a, 0.9); ctx.lineWidth = 0.38; ln(ridge * 0.5, 0.04, 0.55);
      if (Q) { ctx.lineWidth = 0.3; ctx.beginPath(); for (let i = 1; i < Math.round(n * 0.5); i += 2) { const x = bx + BT[i * 2], y = sY(i, ridge * 0.5); ctx.moveTo(x - 0.9, y - W * 0.3); ctx.quadraticCurveTo(x, y, x + 0.9, y - W * 0.3); ctx.moveTo(x - 0.9, y + W * 0.3); ctx.quadraticCurveTo(x, y, x + 0.9, y + W * 0.3); } ctx.stroke(); }
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,240,200,' + (0.1 * pu).toFixed(2) + ')'; ctx.lineWidth = W; ln(0, 0.1, 0.8); break; }
    case 'doc': { ctx.fillStyle = 'rgba(30,52,30,0.26)'; for (let i = 1; i < n - 1; i += 1) { if (i % 3 === 2) continue; const x = bx + BT[i * 2] + (i * 31 % 4), s0 = single ? -1 : (i % 2 ? -1 : 1), h = 0.3 + ((i * 7) % 5) * 0.12; ctx.beginPath(); ctx.ellipse(x, sY(i, s0 * (1 - h / 2)), 0.5 + (i % 3) * 0.25, W * h * 0.5, 0, 0, 7); ctx.fill(); }
      ctx.strokeStyle = al(a, 0.28); ctx.lineWidth = 0.3; ln(0.82, 0.1, 0.9); break; }
    case 'huyet': { ctx.strokeStyle = 'rgba(70,8,16,0.75)'; ctx.lineWidth = Math.max(0.5, W * 0.28); ln(single ? ridge * 0.4 : 0, 0.03, 0.66); ctx.strokeStyle = 'rgba(190,50,64,0.45)'; ctx.lineWidth = 0.25; ln((single ? ridge * 0.4 : 0) + 0.08, 0.05, 0.62);
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = al(a, 0.12 * pu); ctx.lineWidth = Math.max(0.5, W * 0.4); ln(0.9, 0.2, 0.97); break; }
    case 'thuy': { ctx.lineWidth = 0.28; for (let q = 0; q < 6; q++) { ctx.strokeStyle = q % 2 ? 'rgba(16,26,40,0.2)' : 'rgba(220,236,250,0.26)'; ctx.beginPath(); for (let i = 0; i <= n; i++) { const x = bx + BT[i * 2], y = sY(i, -0.85 + q * 0.32 + Math.sin(i * 1.3 + q) * 0.12); if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
      ctx.fillStyle = 'rgba(70,130,190,0.1)'; bpath(ctx, n, bx); ctx.fill(); break; }
  }
  ctx.restore();
}
function bhalfP(n, bx, s0, s1, k1) { const c = CTX, b = Math.round(k1 * n); c.moveTo(bx + BT[0], sY(0, s0)); for (let i = 1; i <= b; i++) c.lineTo(bx + BT[i * 2], sY(i, s0)); for (let i = b; i >= 0; i--) c.lineTo(bx + BT[i * 2], sY(i, s1)); c.closePath(); }
// đầu cán / búa / rìu: dải đai khảm + dây quấn nhuộm sát đầu (tại x, bán kính r)
function elCollar(ctx, x, r) { if (!EL) return; const e = ET[EL]; band(ctx, x - 3.2, 1.6, r + 0.45, EL === 'tho' || EL === 'quang' ? e[1] : mx(BRASS, e[1], 0.35));
  ctx.beginPath(); ctx.rect(x - 11, -r - 0.15, 7, r * 2 + 0.3); ctx.fillStyle = cylG(ctx, r, r, mx('#3a3030', e[1], 0.45), false); ctx.fill(); outline(ctx, 0.5);
  if (Q) { ctx.strokeStyle = al('#000000', 0.4); ctx.lineWidth = 0.3; ctx.beginPath(); for (let k = x - 10.4; k < x - 4; k += 1.1) { ctx.moveTo(k, -r); ctx.lineTo(k + 0.6, r); } ctx.stroke(); } }
// tấm kim loại phẳng (đầu giáo, lưỡi rìu…): vân hệ mờ trong đường dẫn hiện hành
function elPlate(ctx, P, y0, y1) { if (!EL || !Q) return; const e = ET[EL]; ctx.save(); P(); ctx.clip(); const x0 = HX0 - 16, x1 = HX0 + 70, ym = (y0 + y1) / 2, h = Math.abs(y1 - y0) / 2 + 2;
  if (EL === 'thuy' || EL === 'phong') { ctx.lineWidth = 0.3; for (let q = -3; q <= 3; q++) { ctx.strokeStyle = q % 2 ? 'rgba(16,26,40,0.2)' : 'rgba(225,240,250,0.28)'; ctx.beginPath(); for (let x = x0; x <= x1; x += 4) { const y = ym + q * h / 3.5 + Math.sin(x * 0.3 + q) * 0.8; if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); } }
  else if (EL === 'am') { ctx.fillStyle = 'rgba(14,10,22,0.4)'; ctx.fillRect(x0, ym - h, x1 - x0, h * 2); }
  else if (EL === 'hoa') { ctx.fillStyle = gcache('ep' + x0, () => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(196,150,80,0.36)'); g.addColorStop(0.3, 'rgba(120,80,110,0.24)'); g.addColorStop(0.6, 'rgba(70,100,150,0)'); return g; }); ctx.fillRect(x0, ym - h, x1 - x0, h * 2); }
  else if (EL === 'bang') { ctx.fillStyle = 'rgba(236,246,252,0.22)'; ctx.fillRect(x0, ym - h, x1 - x0, h * 2); }
  else { ctx.fillStyle = al(EL === 'quang' || EL === 'tho' ? e[1] : mx('#202024', e[1], 0.4), EL === 'quang' ? 0.22 : 0.26); for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(x0 + 6 + i * 8, ym + Math.sin(i * 2.3) * h * 0.6, 1.4 + (i % 3), 0.8 + (i % 2) * 0.6, 0, 0, 7); ctx.fill(); } }
  ctx.restore(); }
let HX0 = 0;
function chainsaw(ctx, d, L) { // máy cưa xích: thân máy nhựa sơn, tay cầm vòng, lam cưa, xích chạy
  const bc = mx(grey(d.c || '#ff8a3a', 0.35), '#8a4a20', 0.25);
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-14, -8, 26, 15, 3); else ctx.rect(-14, -8, 26, 15); ctx.fillStyle = cylG2(ctx, -8, 7, bc); ctx.fill(); outline(ctx, 0.8);
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.quadraticCurveTo(-4, -16, 6, -8); ctx.stroke(); ctx.strokeStyle = '#2a2a2c'; ctx.lineWidth = 1.5; ctx.stroke();
  if (Q) { ctx.fillStyle = '#1e1e20'; for (let i = 0; i < 4; i++) ctx.fillRect(-10 + i * 3.4, -5, 1.4, 6); ctx.fillStyle = '#d8d2c0'; ctx.fillRect(-2, 2, 8, 2); }
  const P = () => { ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(10 + L, -3.2); ctx.arc(10 + L, 0, 3.2, -Math.PI / 2, Math.PI / 2); ctx.lineTo(10, 4); ctx.closePath(); }; P(); plate(ctx, '#80858c', -4, 4, 0.7);
  ctx.fillStyle = '#26262a'; const o = (T * (ACT ? 90 : 20)) % 3.2; ctx.beginPath(); for (let x = 12 + o; x < 8 + L; x += 3.2) { ctx.moveTo(x, -3.4); ctx.lineTo(x + 1.4, -5.4); ctx.lineTo(x + 2.4, -3.4); ctx.moveTo(x + 0.8, 3.4); ctx.lineTo(x - 0.6, 5.4); ctx.lineTo(x - 1.6, 3.4); } ctx.fill();
  if (Q) { ctx.strokeStyle = al('#000000', 0.35); ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(6 + L, 0); ctx.stroke(); }
  return 13 + L;
}
function saber(ctx, d, L) { // kiếm năng lượng (đặc biệt): chuôi kim loại gia công, lưỡi sáng – lõi trắng, viền màu hẹp
  const c = d.c || '#5ad8ff'; rod(ctx, -12, 6, 1.9, '#7a7e86', 'metal'); band(ctx, -11, 3, 2.2, '#2a2a2e'); band(ctx, 4, 3, 2.4, '#2a2a2e'); if (Q) { ctx.fillStyle = '#1e1e20'; for (let x = -7; x < 2; x += 2.2) ctx.fillRect(x, -1.9, 0.9, 3.8); ctx.fillStyle = '#8a2a22'; ctx.fillRect(-2, -2.3, 1.6, 0.8); }
  const pu = 0.92 + Math.sin(T * 40) * 0.06; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  ctx.strokeStyle = al(c, 0.16); ctx.lineWidth = 6.4 * pu; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(6 + L, 0); ctx.stroke(); ctx.strokeStyle = al(c, 0.55); ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; return 6 + L;
}
function whip(ctx, d, v, w, hx, hy, a, ux, uy, nx, ny, active, loc) {
  const c = d.c || '#5a3a2a', reach = active ? (w.reach || 160) * 0.95 : 30, segs = 14, heavyEnd = v === 'meteor' || v === 'flail' || v === 'yoyo'; let px = hx, py = hy; const pts = WPTS;
  for (let i = 1; i <= segs; i++) { const u = i / segs, wav = Math.sin(T * 18 + u * 6) * (active ? 8 : 4) * u * (heavyEnd ? 0.4 : 1), ax = active ? a : 10 + u * 20, ux2 = Math.sin(ax * R), uy2 = Math.cos(ax * R); px = hx + ux2 * reach * u - uy2 * wav; py = hy + uy2 * reach * u + ux2 * wav + (active ? 0 : u * u * (heavyEnd ? 14 : 8)); pts[i * 2 - 2] = px; pts[i * 2 - 1] = py; }
  const chainy = v === 'chain' || v === 'kusari' || heavyEnd, ex = pts[segs * 2 - 2], ey = pts[segs * 2 - 1];
  if (chainy) chainLine(ctx, pts, segs, hx, hy, '#6a6c72', 1.4);
  else { // roi da bện: thon dần từ cán tới ngọn
    const lc = v === 'thorn' ? mx('#3a4a2a', c, 0.3) : mx(LEATHER, c, 0.3); ctx.lineCap = 'round'; let x0 = hx, y0 = hy;
    for (let i = 0; i < segs; i++) { const x1 = pts[i * 2], y1 = pts[i * 2 + 1], wd = 2.4 * (1 - i / segs * 0.8); ctx.strokeStyle = EDGE; ctx.lineWidth = wd + 0.9; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = lc; ctx.lineWidth = wd; ctx.stroke(); x0 = x1; y0 = y1; }
    if (Q) { ctx.strokeStyle = al('#000000', 0.35); ctx.lineWidth = 0.5; ctx.setLineDash([0.8, 1.2]); ctx.beginPath(); ctx.moveTo(hx, hy); for (let i = 0; i < segs * 2; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); ctx.setLineDash([]); }
    if (v === 'thorn') { ctx.fillStyle = '#c8c0a0'; for (let i = 2; i < segs * 2; i += 4) { ctx.beginPath(); ctx.moveTo(pts[i] - 0.6, pts[i + 1]); ctx.lineTo(pts[i], pts[i + 1] - 2); ctx.lineTo(pts[i] + 0.6, pts[i + 1]); ctx.fill(); } }
    ctx.strokeStyle = '#c8b89a'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + (ex - pts[segs * 2 - 4]) * 0.8, ey + (ey - pts[segs * 2 - 3]) * 0.8 + 1.6); ctx.stroke(); }
  if (v === 'meteor' || v === 'flail') { ctx.save(); ctx.translate(ex, ey); const rr = v === 'meteor' ? 6.4 : 5;
    if (v === 'flail') { ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + T * 3; ctx.moveTo(Math.cos(an - 0.3) * rr, Math.sin(an - 0.3) * rr); ctx.lineTo(Math.cos(an) * (rr + 3.6), Math.sin(an) * (rr + 3.6)); ctx.lineTo(Math.cos(an + 0.3) * rr, Math.sin(an + 0.3) * rr); } ctx.fillStyle = '#5c5e64'; ctx.fill(); outline(ctx, 0.5); }
    const rg = ctx.createRadialGradient(-rr * 0.3, -rr * 0.4, 0.4, 0, 0, rr); rg.addColorStop(0, '#8a8c92'); rg.addColorStop(0.5, '#45464c'); rg.addColorStop(1, '#1e1e22'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.fill(); outline(ctx, 0.7); ctx.restore(); }
  else if (v === 'yoyo') { ctx.save(); ctx.translate(ex, ey); ctx.rotate(T * 12); ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fillStyle = cylG(ctx, 6, 6, '#5a5c62', true); ctx.fill(); outline(ctx, 0.7); ctx.strokeStyle = al('#000000', 0.4); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 7); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke(); ctx.restore(); }
  else if (v === 'kusari') { ctx.beginPath(); ctx.arc(ex, ey, 3, 0, 7); ctx.fillStyle = cylG(ctx, 3, 3, IRON, true); ctx.fill(); outline(ctx, 0.6); }
  else if (d.tip === 'sickle') { ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.atan2(ey - pts[segs * 2 - 3], ex - pts[segs * 2 - 4])); const P = () => { ctx.beginPath(); ctx.moveTo(-2, 0); ctx.quadraticCurveTo(10, -2, 13, -12); ctx.quadraticCurveTo(6, -4, 0, 2.4); ctx.closePath(); }; P(); plate(ctx, STEEL, -12, 2, 0.6); ctx.restore(); }
  // cán roi bọc da
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R + Math.PI / 2); leatherGrip(ctx, -12, 4, 1.7, v === 'kusari' ? '#2a2a2e' : '#3a2a22'); band(ctx, 4.5, 1.6, 2, IRON); ctx.restore();
  if (v === 'kusari') { loc(); head(ctx, 'sickle', 4, null, d, 'kusari'); ctx.restore(); }
  tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = pts[8]; tipOut[3] = pts[9];
}
function fan(ctx, d, v, hx, hy, a, ux, uy, active) {
  const c = d.c || '#c8b8a0'; ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * R); const open = active ? 1 : 0.55; // (đợt 24) quạt/ô xoè ra theo hướng vũ khí (trước đây xoè ngược về phía người cầm)
  if (v === 'umbrella') { // ô giấy dầu: cán tre, tán vòm nan tre
    const pc = mx(grey(c, 0.55), '#5a4a38', 0.4); ctx.strokeStyle = EDGE; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 56); ctx.stroke(); ctx.strokeStyle = '#8a7048'; ctx.lineWidth = 1.5; ctx.stroke();
    const wd = 4 + open * 26, ry = 26 - open * 8; ctx.beginPath(); ctx.moveTo(0, 56); ctx.quadraticCurveTo(wd * 0.9, 54, wd, ry); for (let i = 1; i <= 4; i++) { const x0 = wd - (i - 0.5) * wd / 2, x1 = wd - i * wd / 2; ctx.quadraticCurveTo(x0, ry + 4, x1, ry); } ctx.quadraticCurveTo(-wd * 0.9, 54, 0, 56); ctx.closePath(); ctx.fillStyle = cylG(ctx, wd, wd, pc, false); ctx.fill(); outline(ctx, 0.8);
    if (Q) { ctx.strokeStyle = al('#2a2010', 0.45); ctx.lineWidth = 0.4; ctx.beginPath(); for (let i = 0; i <= 4; i++) { const x1 = wd - i * wd / 2; ctx.moveTo(0, 56); ctx.quadraticCurveTo(x1 * 0.7, 46, x1, ry); } ctx.stroke(); }
    ctx.restore(); tipOut[0] = hx + ux * 58; tipOut[1] = hy + uy * 58; tipOut[2] = hx + ux * 24; tipOut[3] = hy + uy * 24; return; }
  // quạt chiến: nan sắt/tre đen, giấy/lụa trầm màu, đinh tán đồng
  const rr = 30, iron = v === 'iron', pc = iron ? '#3a3b40' : v === 'feather' ? '#d8d0c0' : mx(grey(c, 0.45), '#d8c8a8', 0.25);
  ctx.beginPath(); ctx.moveTo(0, 0); if (v === 'feather') { const n2 = 11; for (let i = 0; i <= n2; i++) { const an = Math.PI / 2 - 1.2 * open + i * 2.4 * open / n2; ctx.lineTo(Math.cos(an) * (rr + 3), Math.sin(an) * (rr + 3)); ctx.lineTo(Math.cos(an + 0.1 * open) * (rr - 2), Math.sin(an + 0.1 * open) * (rr - 2)); } } else ctx.arc(0, 0, rr, Math.PI / 2 - 1.2 * open, Math.PI / 2 + 1.2 * open); ctx.closePath();
  ctx.fillStyle = pc; ctx.fill(); outline(ctx, 0.8);
  // nếp gấp: dải sáng/tối xen kẽ
  ctx.fillStyle = al('#000000', 0.16); const nf = 10; for (let i = 0; i < nf; i += 2) { const an = Math.PI / 2 - 1.2 * open + i * 2.4 * open / nf; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, rr - 0.5, an, an + 2.4 * open / nf); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = iron ? '#1e1e22' : '#2a2018'; ctx.lineWidth = iron ? 1.2 : 0.7; ctx.beginPath(); for (let i = 0; i <= nf; i++) { const an = Math.PI / 2 - 1.2 * open + i * 2.4 * open / nf; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an) * (iron ? rr : rr * 0.55), Math.sin(an) * (iron ? rr : rr * 0.55)); } ctx.stroke();
  if (iron && Q) { ctx.strokeStyle = al('#ffffff', 0.25); ctx.lineWidth = 0.4; ctx.beginPath(); ctx.arc(0, 0, rr - 1, Math.PI / 2 - 1.1 * open, Math.PI / 2 + 1.1 * open); ctx.stroke(); }
  if (!iron && v !== 'feather' && Q) { ctx.strokeStyle = al('#3a2a20', 0.5); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(0, 0, rr * 0.72, Math.PI / 2 - 0.9 * open, Math.PI / 2 + 0.9 * open); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, 7); fillE(ctx, BRASS, 0.5); ctx.restore(); tipOut[0] = hx + ux * 32; tipOut[1] = hy + uy * 32; tipOut[2] = hx + ux * 12; tipOut[3] = hy + uy * 12;
}
function flailSticks(ctx, d, v, hx, hy, a, ux, uy, nx, ny, active) { // côn: hai/ba đoạn gỗ cứng tròn nối xích ngắn
  const c = woodOf(d.c || '#6a4a2a'), segL = v === 'three' ? 30 : 28, sx = hx + ux * (segL - 6), sy = hy + uy * (segL - 6), a2 = a + (active ? 0 : 50) + Math.sin(T * 9) * 20, u2 = Math.sin(a2 * R), v2 = Math.cos(a2 * R);
  const stick = (x0, y0, x1, y1) => { const an = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); ctx.save(); ctx.translate(x0, y0); ctx.rotate(an); const k0 = K; K = -Math.sin(an) * LX + Math.cos(an) * LY; rod(ctx, 0, l, 1.6, c, 'wood', 1.45); band(ctx, l - 1, 2, 1.6, IRON); K = k0; ctx.restore(); };
  const link = (x0, y0, x1, y1) => { ctx.lineCap = 'round'; ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = '#7a7c82'; ctx.lineWidth = 0.9; ctx.setLineDash([1.1, 0.7]); ctx.stroke(); ctx.setLineDash([]); };
  if (v === 'links') { const ex = sx + u2 * 34, ey = sy + v2 * 34; link(hx - ux * 4, hy - uy * 4, ex, ey); ctx.beginPath(); ctx.arc(ex, ey, 3.6, 0, 7); ctx.fillStyle = cylG(ctx, 3.6, 3.6, IRON, true); ctx.fill(); outline(ctx, 0.6); tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = sx; tipOut[3] = sy; return; }
  stick(hx - ux * 6, hy - uy * 6, sx, sy); link(sx, sy, sx + u2 * 5, sy + v2 * 5);
  let ex = sx + u2 * (segL + 5), ey = sy + v2 * (segL + 5); stick(sx + u2 * 5, sy + v2 * 5, ex, ey);
  if (v === 'three') { const a3 = a2 + (active ? 0 : 40) + Math.sin(T * 9 + 1) * 25, u3 = Math.sin(a3 * R), v3 = Math.cos(a3 * R); link(ex, ey, ex + u3 * 5, ey + v3 * 5); stick(ex + u3 * 5, ey + v3 * 5, ex + u3 * (segL + 5), ey + v3 * (segL + 5)); ex += u3 * (segL + 5); ey += v3 * (segL + 5); }
  tipOut[0] = ex; tipOut[1] = ey; tipOut[2] = sx; tipOut[3] = sy;
}

// ---------- điểm cầm (cho hoạt hoạ / IK tay sau) – xem /tmp/ad/weap/GRIPS.md ----------
// off2: vị trí tay sau dọc trục vũ khí (cm, âm = về phía chuôi/đuôi) tính từ tay trước; two: cầm hai tay;
// back: chiều dài đoạn sau tay trước; reach: khoảng cách tay → mũi; tilt: góc lệch khuyến nghị giữa cẳng tay và vũ khí (độ).
export function gripOf(w) {
  const d = (w && w.draw) || {}, id = (w && (w.base || w.id)) || '', v = WV[id] || null, L = d.len || 40;
  const k = id + '|' + L + '|' + d.t + '|' + (d.tip || '') + (d.both ? 'b' : ''); let r = GOC.get(k); if (r) return r; if (GOC.size > 400) GOC.clear(); r = gripOf0(d, id, v, L); GOC.set(k, r); return r;
}
const GOC = new Map();
// đợt 13 – khoảng cách hai tay như người thật (cm, đo dọc trục từ tâm nắm tay trước): lo/hi = đoạn cán tay sau được phép trượt tới khi với không tới
// (cán dài: tay trượt dọc cán như võ sĩ thật; chuôi kiếm: cố định trong chiều dài chuôi). Kiếm Nhật: tay phải sát tsuba, tay trái ôm đầu chuôi (cách một nắm tay);
// đại kiếm/trường kiếm: hai tay tách xa trên chuôi dài; giáo/côn/kích: hai tay cách ~ bề rộng vai, tay sau gần đuôi cán; búa tạ: tay sau ở núm đuôi, tay trước nắm cao;
// rìu/chuỳ cán ngắn: tay trước ở đuôi cán, tay kia nắm cao hơn về phía đầu (choke-up)
function gripOf0(d, id, v, L) {
  if (d.t === 'blade' || d.t === 'saw' || d.t === 'cleaver' || d.t === 'saber') { const vv = v || (d.t === 'cleaver' ? 'cleaver' : 'arming'), gl = (vv === 'jp' && JPH[id]) || HILT[vv] || 10, two = gl >= 20, o = two ? -(gl - 8) : 0;
    return { two, off2: o, lo: two ? o - 1.5 : 0, hi: two ? Math.min(-9, o + 4) : 0, back: gl - 4.5, reach: L + 6, tilt: vv === 'jp' ? 100 : 95 }; }
  if (d.t === 'pole') { const pv = v && v !== 'jp' ? v : d.both && !d.tip ? 'bo' : d.tip || 'bo', [back, fwd] = poleSpec(d, pv, L); const short = back < 12;
    if (short) { const o = pv === 'mace' || pv === 'mstar' ? 12 : pv === 'kama' || pv === 'sickle' || pv === 'tomahawk' ? 9 : 18; return { two: pv === 'mstar' || pv === 'axe' || pv === 'mace', off2: o, lo: 9, hi: Math.max(10, Math.min(fwd - 16, o + 8)), back, reach: fwd + 20, tilt: 90 }; }
    const bo = pv === 'bo' || pv === 'gold' || pv === 'rings' || pv === 'orb' || pv === 'broom', hv = back < 40, o = hv ? -(back - 5) : -Math.min(back - 6, bo ? 52 : 50);
    return { two: true, off2: o, lo: -(back - 3), hi: hv ? -12 : -24, back, reach: fwd + 20, tilt: 75 }; }
  if (d.t === 'bat') return { two: true, off2: -7.5, lo: -9, hi: -7, back: 12, reach: L, tilt: 95 };
  if (d.t === 'gun' || d.t === 'xbow') { const k = d.t === 'xbow' ? 'xbow' : v || (d.barrels ? 'mini' : d.tank ? 'flame' : d.tube ? 'tube' : d.scope ? 'rifle' : d.wide ? 'pump' : d.mag ? 'smg' : 'pistol'); const fo = { rifle: 36, hunter: 36, pump: 34, double: 30, blunder: 30, assault: 30, smg: 14, mini: 26, tube: 26, drum: 20, flame: 26, xbow: 30, cannon: 10 }[k]; return { two: !!fo, off2: fo || 0, lo: fo || 0, hi: fo || 0, back: 0, reach: 30, tilt: 0 }; }
  if (d.t === 'bow') return { two: false, off2: -38, lo: -38, hi: -38, back: 0, reach: 0, tilt: 0 };
  return { two: false, off2: 0, lo: 0, hi: 0, back: 0, reach: L, tilt: 90 };
}
// ---- đợt 24 (chB): kiểu hình của vũ khí mới (xdata.js XW_VIS) – khối thêm vào ----
import { XW_VIS } from './xdata.js';
for (const id in XW_VIS) if (XW_VIS[id][1]) WV[id] = XW_VIS[id][1];
