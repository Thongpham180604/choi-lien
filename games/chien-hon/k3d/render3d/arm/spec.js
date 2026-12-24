// Chiến Hồn 3D – bảng tra kiểu hình vũ khí (thuần JS, chạy được trong Node để kiểm thử):
// từ một mục WEAPONS (data.js) suy ra loại mô hình, kiểu dáng (wpn.js WV), chuôi/cán (wpn.js gripOf), màu thật, hệ, độ hiếm.
import { WV, gripOf } from '../../../wpn.js';

// hệ nguyên tố: [màu thép ngả theo hệ, màu khảm/điểm nhấn, màu phát sáng] – cùng bảng với wpn.js (ET) để 2D và 3D một giọng
export const ELC = { hoa: ['#a08c7e', '#e07a3c', '#ff7a3a'], bang: ['#b2c2ce', '#d6eaf4', '#9fe3ff'], loi: ['#a4a496', '#efe08c', '#f2e14e'], phong: ['#acbab4', '#cfe8dc', '#bdf2dc'], tho: ['#8c806c', '#b08a50', '#c9a46a'],
  am: ['#4c4854', '#9a7ad8', '#8a5ad8'], quang: ['#c2beb0', '#e2c674', '#fff6a8'], doc: ['#7c8676', '#86c88a', '#7cf29a'], huyet: ['#7c6c6e', '#b23a4c', '#e8536f'], thuy: ['#92a6b6', '#7ab4dc', '#5ab8ff'] };
export const RAR_C = ['#b9b2a4', '#86c47e', '#6ea9ea', '#b784ef', '#efb84e', '#ff5a7a'];

const BLADES = new Set(['blade', 'saw', 'cleaver', 'saber']);
const SINGLE = new Set(['jp', 'tanto', 'willow', 'odm', 'sabre', 'scim', 'kukri', 'cleaver', 'machete', 'dao', 'falchion', 'butterfly', 'giant', 'scale', 'yoru']);
// vũ khí ném (draw.t none) → mô hình cầm tay
const THROW = { stars: 'star', shuriken4: 'star4', kunai: 'kunai', darts: 'dart', hiraishin: 'kunai3', blowgun: 'blowpipe', javelin: 'javelin', boomer: 'boomer', taxes: 'taxe', chakram: 'chakram', ringblades: 'chakram', bombs: 'bomb', molotov: 'molotov', bolas: 'bolas', spiritfinger: 'spirit' };
const HAND = { gaunt: 'gaunt', claw: 'claw', katar: 'katar', tonfa: 'tonfa' };

// màu hex → [r,g,b] 0..1 (sRGB thô, giống geo.js rgb() sau khi Color.set → dùng chung cho Node)
export function hex(c) { if (!c || c[0] !== '#') return [0.8, 0.8, 0.8]; let s = c.slice(1); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; return [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255]; }
export const lum = (a) => a[0] * 0.3 + a[1] * 0.55 + a[2] * 0.15;

// mô tả mô hình: mọi thứ bộ dựng cần, không phụ thuộc Three.js
export function weaponSpec(w, opts = {}) {
  const d0 = (w && w.draw) || { t: 'none' }, id = (w && (w.base || w.id)) || 'fist', tpl = (w && w.tpl) || id;
  // vũ khí hệ: hình vẽ giữ màu gốc (c0), hệ chỉ để lại dấu vết trên thép (giống wpn.js elDraw)
  const d = { ...d0 }; if (w && w.el && 'c0' in d0) { if (d0.c0) d.c = d0.c0; else delete d.c; }
  const vis = opts.vis || null, el = opts.el || (w && w.el) || (vis && vis.ench) || opts.ench || null;
  const r = Math.max(0, Math.min(5, opts.r ?? (vis ? vis.r : 0) ?? 0)) | 0, aw = Math.max(0, Math.min(3, opts.aw ?? (vis ? vis.aw : 0) ?? 0)) | 0, forge = Math.max(0, Math.min(1, opts.glow ?? (vis ? vis.glow : 0) ?? 0));
  const t = d.t || 'none', v = WV[id] || null, g = gripOf(w || { draw: d }), L = d.len || 40;
  let kind = 'blade', shape = v;
  if (BLADES.has(t)) { shape = t === 'saber' ? 'saber' : v || (t === 'cleaver' ? 'cleaver' : t === 'saw' ? 'serrate' : L <= 40 && !d.curve ? 'dagger' : d.curve ? 'sabre' : 'arming'); kind = shape === 'rapier' || shape === 'stiletto' ? 'pierce' : 'blade'; }
  else if (t === 'pole') { shape = v && v !== 'jp' ? v : d.both && !d.tip ? 'bo' : d.tip || 'bo'; kind = /^(axe|daxe|battleaxe|tomahawk|pick|hammer|sledge|forge|anvil|wrench|mace|mstar|gada|tetsubo|anchor)$/.test(shape) ? 'blunt' : /^(spear|lance|pike|harpoon|serpent|trident|fork)$/.test(shape) ? 'pierce' : 'pole'; }
  else if (t === 'bat') { shape = v || 'bat'; kind = 'blunt'; }
  else if (t === 'pan') { shape = v === 'wok' ? 'wok' : 'pan'; kind = 'blunt'; }
  else if (t === 'whip') { shape = v || (d.tip === 'sickle' ? 'kusari' : d.tip === 'mace' ? 'yoyo' : 'leather'); if (id === 'urumi') shape = 'urumi'; if (id === 'chainwhip') shape = 'chain'; kind = 'whip'; }
  else if (t === 'chain') { shape = v || 'nunchaku'; kind = 'chain'; }
  else if (t === 'fan') { shape = v || 'warfan'; kind = 'fan'; }
  else if (t === 'gun' || t === 'xbow') { kind = 'gun'; shape = t === 'xbow' ? (v === 'repeater' || id === 'wristbow' ? 'repeater' : 'xbow') : d.coil ? 'sci' : v || (d.barrels ? 'mini' : d.tank ? 'flame' : d.tube ? 'tube' : d.scope ? 'rifle' : d.wide ? 'pump' : d.mag ? 'smg' : 'pistol'); }
  else if (t === 'bow') { kind = 'bow'; shape = v || (id === 'tribow' ? 'recurve3' : 'recurve'); }
  else if (HAND[t]) { kind = t === 'claw' || t === 'katar' ? 'claw' : 'fist'; shape = t; }
  else { // none: tay không hoặc vũ khí ném
    if (w && w.kind === 'gun') { kind = 'throw'; shape = THROW[id] || THROW[tpl] || 'star'; } else { kind = 'fist'; shape = 'fist'; } }
  const hands = kind === 'fist' || kind === 'claw' || shape === 'gaunt' || shape === 'tonfa' || shape === 'katar';
  const twin = !!d.twin, shield = !!d.shield;
  const single = SINGLE.has(shape), two = !!g.two && !twin && !shield && kind !== 'gun';
  return { id, tpl, wid: (w && w.id) || id, t, shape, kind: shield ? 'shield' : kind, mainKind: kind, L, W: d.w || 6, curve: d.curve || 0, guard: d.guard || 0, tip: d.tip || null, both: !!d.both,
    c: d.c || '#cfd6e6', glowC: d.glow || null, el, r, aw, forge, twin, shield, hands, single, two, g, d,
    shieldV: shield ? (WV[id] && WV[id] !== 'heater' ? WV[id] : 'heater') : null, sig: !!(w && w.sig), fire: (w && w.fire) || null };
}
// khoá bộ nhớ đệm: cùng hình + hệ + bậc trang trí → dùng chung một lưới
export function specKey(s) { return [s.id, s.L, s.W, s.c, s.glowC || '', s.el || '', s.r, s.aw, Math.round(s.forge * 4), s.twin ? 't' : '', s.shield ? 's' : '', s.tip || '', s.both ? 'b' : '', s.t].join('|'); }

// ---- biên dạng lưỡi (cổng từ wpn.js profile(), cùng công thức để hình 3D khớp hình 2D và tầm đánh) ----
// trả { n, x: vị trí dọc lưỡi, top/bot: mép trên (+x sắc) và dưới so với tâm, c: độ cong }
export function bladeProfile(v, L, W, curve, n = 18) {
  const P = { n, y: new Float32Array(n + 1), top: new Float32Array(n + 1), bot: new Float32Array(n + 1), c: new Float32Array(n + 1) };
  for (let i = 0; i <= n; i++) { const u = i / n; let c = 0, top = W, bot = W;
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
      case 'saber': top = bot = W * (u > 0.94 ? Math.sqrt((1 - u) / 0.06) : 1); break;
      default: { const ta = v === 'long' || v === 'zweih' ? 0.45 : v === 'great' ? 0.25 : 0.32; top = bot = W * (1 - u * ta); const tp = Math.min(0.3, W * 4 / L); if (u > 1 - tp) { const k = (1 - u) / tp; top = bot = top * Math.sqrt(k) * (0.4 + 0.6 * k); } }
    }
    P.y[i] = u * L; P.top[i] = c + top; P.bot[i] = c - bot; P.c[i] = c; }
  return P;
}
export const HILT = { jp: 25, tanto: 11, willow: 15, odm: 13, sabre: 11, scim: 11, jian: 12, wood: 13, bamboo: 27, flame: 30, bone: 13, crystal: 12, glass: 12, leaf: 9, kukri: 11, dagger: 9, stiletto: 9, butterfly: 10, giant: 30, yoru: 26, great: 30, zweih: 34, scale: 24, rapier: 10, long: 22, broad: 11, short: 9, arming: 10, machete: 12, cleaver: 12, dao: 14, falchion: 11, serrate: 11, saber: 14, chainsaw: 12 };
export const JPH = { nodachi: 34, wakizashi: 16, ninjato: 21, katana: 25 };
// nửa bề rộng tối đa (cm) theo kiểu lưỡi (wpn.js WCAP) – 3D phóng to ×WSC cho dễ đọc ở tầm máy quay trận đấu
export const WCAP = { jp: 1.8, tanto: 1.3, willow: 1.9, odm: 1.5, sabre: 1.9, scim: 2.6, jian: 1.6, wood: 2, bamboo: 1.8, flame: 2.5, bone: 3, crystal: 2.5, glass: 2.7, leaf: 2.7, kukri: 2.6, dagger: 1.7, stiletto: 0.9, butterfly: 2.7, giant: 9, yoru: 4.2, great: 3.3, zweih: 3, scale: 6.5, rapier: 1.1, long: 2.4, broad: 3, short: 2.4, arming: 2.5, machete: 2.9, cleaver: 6, dao: 3.4, falchion: 3.4, serrate: 3, saber: 1.6, chainsaw: 5 };
export const WSC = 1.35, TSC = 1.25; // bề rộng / độ dày phóng to (lời người chơi: "vũ khí to hơn một xíu cho hợp lý")
