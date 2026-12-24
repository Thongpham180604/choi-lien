// Chiến Hồn 3D – bảng màu nguyên tố cho hiệu ứng. Thuần JS (không Three.js, không DOM) → kiểm thử được bằng Node.
// Mỗi hệ có: core (lõi trắng-nóng, dùng HDR ×k để toả sáng), mid (màu chính), dark (mép/khói), spark (tia), smoke (khói thường),
// kind: kiểu hạt đặc trưng khi trúng (ember/shard/arc/gust/rock/wisp/mote/drop/mist/splash).
export const EL = {
  fire: { core: '#fff1c8', mid: '#ff8a3a', dark: '#a8301a', spark: '#ffc060', smoke: '#2c1c16', kind: 'ember' },
  ice: { core: '#f4fdff', mid: '#9fe3ff', dark: '#3a78b8', spark: '#dff6ff', smoke: '#cfe8f4', kind: 'shard' },
  bolt: { core: '#fffbe6', mid: '#f2e14e', dark: '#8a7a1a', spark: '#fff6a8', smoke: '#3a3a4a', kind: 'arc' },
  wind: { core: '#f4fffa', mid: '#bdf2dc', dark: '#4a9a7a', spark: '#e0fff2', smoke: '#d8f0e6', kind: 'gust' },
  earth: { core: '#fff0d0', mid: '#c9a46a', dark: '#6a4a2a', spark: '#ffd08a', smoke: '#6a5440', kind: 'rock' },
  dark: { core: '#e8d8ff', mid: '#8a5ad8', dark: '#1e1230', spark: '#c8a8ff', smoke: '#140c22', kind: 'wisp' },
  light: { core: '#ffffff', mid: '#fff2b8', dark: '#c8a040', spark: '#fff6d0', smoke: '#f0e8c8', kind: 'mote' },
  ki: { core: '#ffffff', mid: '#7ad8ff', dark: '#2a6ab8', spark: '#d8f4ff', smoke: '#a8d8f0', kind: 'mote' },
  venom: { core: '#eaffe8', mid: '#7cf29a', dark: '#1e6a2a', spark: '#b8ffc8', smoke: '#2a4a2a', kind: 'drop' },
  blood: { core: '#ffe0e4', mid: '#e8536f', dark: '#6a0a1a', spark: '#ff8a9a', smoke: '#3a0a12', kind: 'mist' },
  water: { core: '#f0faff', mid: '#5ab8ff', dark: '#1a4a8a', spark: '#c8ecff', smoke: '#a8d0f0', kind: 'splash' },
  steel: { core: '#fff6e0', mid: '#ffc070', dark: '#a8501a', spark: '#ffd890', smoke: '#5a5048', kind: 'spark' }
};
// mã hệ của vũ khí (data.js w.el) → tên hệ
export const EL_ID = { hoa: 'fire', bang: 'ice', loi: 'bolt', phong: 'wind', tho: 'earth', am: 'dark', quang: 'light', doc: 'venom', huyet: 'blood', thuy: 'water' };
// nhóm chiêu (SKILL.g) → hệ (blade/body/aid/ult: không có hệ riêng → theo màu)
export const EL_G = { fire: 'fire', ice: 'ice', bolt: 'bolt', wind: 'wind', earth: 'earth', dark: 'dark', ki: 'ki', venom: 'venom', blood: 'blood' };

export function hexRGB(h) { let s = String(h || '#ffffff').replace('#', ''); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; if (!/^[0-9a-f]{6}$/i.test(s)) s = 'ffffff'; const n = parseInt(s, 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
// đoán hệ từ màu khi sự kiện chỉ mang màu (gần nhất theo sắc độ; trắng/xám → null)
export function elOfColor(c) {
  const [r, g, b] = hexRGB(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (mx < 0.2) return 'dark'; if (d < 0.12) return null;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; const s = d / mx;
  if (h < 12 || h >= 340) return s > 0.45 && mx < 0.95 ? 'blood' : 'fire'; if (h < 42) return mx < 0.85 && s < 0.6 ? 'earth' : 'fire'; if (h < 64) return 'bolt'; if (h < 165) return s < 0.35 ? 'wind' : 'venom';
  if (h < 200) return s < 0.45 ? 'ice' : 'ki'; if (h < 225) return s > 0.55 ? 'water' : 'ice'; if (h < 300) return 'dark'; return 'blood';
}
// hệ của chiêu: s.el → s.g → màu
export function elOfSkill(s) { if (!s) return null; if (s.el && EL_ID[s.el]) return EL_ID[s.el]; if (s.id === 'water' || s.c === '#5ab8ff' || (s.p && s.p.k === 'water')) return 'water'; return EL_G[s.g] || elOfColor(s.c); }
// hệ của vũ khí: w.el → màu phát sáng
export function elOfWeapon(w) { if (!w) return null; if (w.el && EL_ID[w.el]) return EL_ID[w.el]; const g = w.draw && w.draw.glow; return g ? elOfColor(g) : null; }
// hệ của một sự kiện: chiêu (e.sk / e.id) → vũ khí (e.w) → màu
export function elOfEvent(e, SKILL, WEAPON) {
  const s = SKILL && (SKILL[e.sk] || SKILL[e.id]); if (s) return elOfSkill(s);
  const w = WEAPON && typeof e.w === 'string' ? WEAPON[e.w] : null; if (w) return elOfWeapon(w);
  return e.c && !/^#f[0-9a-f]f[0-9a-f]f[0-9a-f]$/i.test(e.c) ? elOfColor(e.c) : null;
}
export const palOf = (el) => EL[el] || EL.steel;
// kiểu va chạm của vũ khí cận chiến
const EDGE = { blade: 1, saber: 1, claw: 1, katar: 1, cleaver: 1, saw: 1, fan: 1, whip: 1 }, EDGE_TIP = { spear: 1, trident: 1, glaive: 1, scythe: 1, sickle: 1, axe: 1 };
export function hitKind(w) { if (!w) return { blunt: 1 }; if (w.kind === 'gun') return { gun: 1 }; const d = w.draw || {}, heavy = w.g === 'heavy' || w.wt >= 0.85, edge = !!(EDGE[d.t] || EDGE_TIP[d.tip]); return { heavy, edge, blunt: !edge, fist: d.t === 'none' || d.t === 'gaunt' }; }
// màu vệt vũ khí: hệ → glow → màu theo phe
export function trailColor(w, side, look) {
  const el = elOfWeapon(w); if (el) return EL[el].mid; if (w && w.draw && w.draw.glow) return w.draw.glow; return (look && look.trail && look.trail[side ? 1 : 0]) || (side ? '#a8f0e0' : '#ffe2b0');
}
// Mức chất lượng của hiệu ứng: hạt GPU tối đa, nhân số hạt, số bóng lưu ảnh, độ chi tiết tia sét
export const FXQ = {
  thap: { part: 0.45, max: 1536, spr: 192, str: 384, ghost: 8, inst: 48, seg: 6, decal: 48, light: 0 },
  vua: { part: 0.75, max: 2560, spr: 320, str: 640, ghost: 16, inst: 96, seg: 9, decal: 72, light: 1 },
  cao: { part: 1, max: 4096, spr: 448, str: 896, ghost: 24, inst: 128, seg: 12, decal: 96, light: 1 },
  sieu: { part: 1.25, max: 6144, spr: 640, str: 1280, ghost: 32, inst: 160, seg: 14, decal: 128, light: 1 }
};
export function fxq(q) { if (!q) return FXQ.cao; if (typeof q === 'string') return FXQ[q] || FXQ.cao; if (q.id && FXQ[q.id]) return FXQ[q.id]; const n = q.name; return n === 'Thấp' ? FXQ.thap : n === 'Vừa' ? FXQ.vua : n === 'Siêu' ? FXQ.sieu : FXQ.cao; }
