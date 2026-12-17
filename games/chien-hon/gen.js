// Chiến Hồn – kho đồ mở rộng: sinh thêm vũ khí hệ nguyên tố và chiêu thức từ bảng hệ × kiểu chiêu.
// Mọi tên, hình và cơ chế đều của riêng game. Hàm expand() được data.js gọi một lần lúc nạp.

// Hệ nguyên tố. w: hiệu ứng khi vũ khí đánh trúng · s: hiệu ứng khi chiêu đánh trúng · r: vùng bán (vũ khí)
export const ELEMS = [
  { id: 'hoa', vi: 'Hỏa', wv: 'Hỏa Diệm', en: 'Blazing', se: 'Blaze', c: '#ff7a3a', g: 'fire', r: 4, w: { burn: 2, burnDps: 10 }, s: { burn: 3, burnDps: 18 }, dv: 'Trúng thì bỏng, mất máu dần.', de: 'Hits burn over time.' },
  { id: 'bang', vi: 'Băng', wv: 'Hàn Băng', en: 'Frost', se: 'Frost', c: '#9fe3ff', g: 'ice', r: 3, w: { slow: 1 }, s: { slow: 2.2 }, dv: 'Trúng thì bị chậm.', de: 'Hits slow the target.' },
  { id: 'loi', vi: 'Lôi', wv: 'Lôi Điện', en: 'Storm', se: 'Thunder', c: '#f2e14e', g: 'bolt', r: 5, w: { shock: 0.12 }, s: { shock: 0.35 }, dv: 'Có khả năng giật điện làm choáng thêm.', de: 'Chance to shock and stun longer.' },
  { id: 'phong', vi: 'Phong', wv: 'Cuồng Phong', en: 'Gale', se: 'Gale', c: '#bdf2dc', g: 'wind', r: 1, w: { kb: 1.3 }, s: { kb: 1.35 }, dv: 'Đánh bật đối thủ xa hơn.', de: 'Knocks foes much farther.' },
  { id: 'tho', vi: 'Thổ', wv: 'Bàn Thạch', en: 'Stone', se: 'Stone', c: '#c9a46a', g: 'earth', r: 0, w: { guard: 1.6 }, s: { guard: 1.8 }, dv: 'Phá thủ cực mạnh.', de: 'Crushes guards.' },
  { id: 'am', vi: 'Ám', wv: 'Hắc Ám', en: 'Shadow', se: 'Shadow', c: '#8a5ad8', g: 'dark', r: 7, w: { root: 0.25 }, s: { root: 0.6 }, dv: 'Trúng thì bị trói chân một chút.', de: 'Hits briefly root the target.' },
  { id: 'quang', vi: 'Quang', wv: 'Thánh Quang', en: 'Radiant', se: 'Radiant', c: '#fff6a8', g: 'ki', r: 6, w: { crit: 0.15 }, s: { crit: 0.22 }, dv: 'Có khả năng chí mạng (x1,8 sát thương).', de: 'Chance to crit for 1.8× damage.' },
  { id: 'doc', vi: 'Độc', wv: 'Kịch Độc', en: 'Venom', se: 'Venom', c: '#7cf29a', g: 'venom', r: 2, w: { burn: 4, burnDps: 6, poison: 1 }, s: { burn: 5, burnDps: 11, poison: 1 }, dv: 'Trúng độc, mất máu lâu dài.', de: 'Poisons for a long time.' },
  { id: 'huyet', vi: 'Huyết', wv: 'Huyết Ma', en: 'Crimson', se: 'Crimson', c: '#e8536f', g: 'blood', r: 2, w: { leech: 0.08 }, s: { leech: 0.18 }, dv: 'Hút máu: hồi máu theo sát thương gây ra.', de: 'Lifesteal: heal from damage dealt.' },
  { id: 'thuy', vi: 'Thủy', wv: 'Thủy Triều', en: 'Tidal', se: 'Tidal', c: '#5ab8ff', g: 'ice', r: 6, w: { slow: 0.6, kb: 1.15 }, s: { slow: 1.2, kb: 1.15 }, dv: 'Sóng nước đẩy lùi và làm chậm.', de: 'Pushes back and slows.' }
];
export const ELEM = Object.fromEntries(ELEMS.map((e) => [e.id, e]));

// trộn màu hex
function mix(a, b, t) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a.length === 4 ? '#' + a[1] + a[1] + a[2] + a[2] + a[3] + a[3] : a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
const r50 = (v) => Math.round(v / 50) * 50;

// Kiểu chiêu dùng chung cho mọi hệ (hình vẽ tô theo màu hệ)
const FORMS = [
  { id: 'cau', vi: 'Cầu', en: 'Orb', icon: '●', t: 'proj', cost: 30, cd: 6, cast: 0.3, price: 450, p: { k: 'kiball', spd: 1000, dmg: 96, r: 18, life: 1.1, kb: [260, -90] }, dv: 'Phóng một quả cầu', de: 'Hurl a single' },
  { id: 'lien', vi: 'Liên Hoàn Đạn', en: 'Barrage', icon: '⁘', t: 'proj', cost: 35, cd: 7, cast: 0.2, price: 550, p: { k: 'kiball', spd: 1150, dmg: 22, r: 10, n: 8, gap: 0.07, spread: 0.16, life: 0.9, kb: [80, -20] }, dv: 'Bắn liên tục tám viên đạn', de: 'Rapid-fire eight shots of' },
  { id: 'luan', vi: 'Phi Luân', en: 'Disc', icon: '◍', t: 'proj', cost: 30, cd: 6, cast: 0.35, price: 600, p: { k: 'disc', spd: 900, dmg: 88, r: 22, life: 1.4, pierce: 1, kb: [180, -60] }, dv: 'Ném đĩa xoay xuyên thấu bằng năng lượng', de: 'Throw a piercing spinning disc of' },
  { id: 'tram', vi: 'Nguyệt Trảm', en: 'Crescent', icon: '☾', t: 'proj', cost: 40, cd: 7, cast: 0.35, price: 750, p: { k: 'crescent', spd: 1050, dmg: 118, w: 40, h: 150, life: 0.9, pierce: 1, kb: [420, -160] }, dv: 'Vung tay phóng vầng trăng khí', de: 'Slash out a crescent wave of' },
  { id: 'chuong', vi: 'Thần Chưởng', en: 'Cannon', icon: '≋', t: 'beam', cost: 45, cd: 8, cast: 0.55, price: 900, p: { dmg: 27, w: 48, dur: 0.95 }, dv: 'Tụ khí rồi phóng luồng chưởng dài', de: 'Charge and fire a long beam of' },
  { id: 'xung', vi: 'Xung Kích', en: 'Rush', icon: '➹', t: 'dash', cost: 35, cd: 6, cast: 0.3, price: 650, p: { dmg: 165, spd: 980, dur: 0.42, r: 26, kb: [760, -320], k: 'orb' }, dv: 'Bọc thân trong khối cầu rồi lao thẳng tới bằng', de: 'Wrap yourself in a sphere and charge forward with' },
  { id: 'tru', vi: 'Thiên Trụ', en: 'Pillar', icon: '⇓', t: 'strike', cost: 40, cd: 8, cast: 0.35, price: 800, p: { k: 'bolt', delay: 0.5, w: 80, dmg: 185, stun: 0.8, down: 1 }, dv: 'Gọi cột năng lượng từ trời giáng xuống chỗ đối thủ, hệ', de: 'Call down a pillar from the sky onto your foe, made of' },
  { id: 'vu', vi: 'Vũ', en: 'Rain', icon: '⇊', t: 'rain', cost: 50, cd: 11, cast: 0.45, price: 1000, p: { k: 'kiball', r: 16, n: 12, gap: 0.08, dmg: 34, spread: 360 }, dv: 'Trút mưa đạn xuống quanh đối thủ, hệ', de: 'Rain down shots around your foe, made of' },
  { id: 'bao', vi: 'Bộc Phá', en: 'Burst', icon: '✹', t: 'wave', cost: 40, cd: 10, cast: 0.35, price: 750, p: { r: 360, dmg: 76, stun: 0.7, kb: [520, -280] }, dv: 'Bùng nổ quanh thân, hất văng mọi kẻ địch gần đó bằng', de: 'Explode around you, blasting away nearby foes with' },
  { id: 'loc', vi: 'Toàn Phong', en: 'Cyclone', icon: '๑', t: 'proj', cost: 35, cd: 7, cast: 0.35, price: 650, p: { k: 'tornado', spd: 380, w: 70, h: 170, dmg: 18, life: 2.2, multi: 0.2, lift: 1 }, dv: 'Tạo cơn lốc trôi tới, cuốn đối thủ lên, hệ', de: 'Send a cyclone that lifts foes, made of' },
  { id: 'long', vi: 'Long Quyển', en: 'Dragon', icon: '♨', t: 'dragon', cost: 55, cd: 12, cast: 0.5, price: 1100, p: { dmg: 125, tint: 1 }, dv: 'Gọi rồng lượn sóng lao tới xuyên qua đối thủ, hệ', de: 'Summon a winding dragon that pierces through, made of' },
  { id: 'tien', vi: 'Thần Tiễn', en: 'Arrow', icon: '➶', t: 'proj', cost: 25, cd: 4, cast: 0.15, price: 500, p: { k: 'kiball', spd: 1700, dmg: 64, r: 8, life: 0.8, pierce: 1, kb: [200, -40] }, dv: 'Bắn mũi tên năng lượng cực nhanh, xuyên qua', de: 'Loose a lightning-fast piercing arrow of' },
  { id: 'liet', vi: 'Liệt Đạn', en: 'Blast', icon: '✺', t: 'proj', cost: 45, cd: 9, cast: 0.4, price: 850, p: { k: 'kiball', spd: 800, dmg: 70, r: 22, life: 1.2, boom: 95, kb: [420, -300] }, dv: 'Phóng khối năng lượng nổ tung khi chạm, hệ', de: 'Launch an exploding bolt of' },
  { id: 'thien', vi: 'Thiên Cầu', en: 'Star', icon: '☀', t: 'meteor', cost: 85, cd: 25, cast: 0.9, price: 2000, ult: 1, p: { dmg: 330, boom: 230, r: 60, k: 'spirit', fall: 1.2, kb: [760, -760], tint: 1 }, dv: 'Tụ năng lượng thành quả cầu khổng lồ rồi giáng xuống, hệ', de: 'Gather a giant sphere and slam it down, made of' }
];

// Hệ số nhân thông số khi nâng cấp/biến thể chiêu
const DMG_KEYS = ['dmg', 'crush', 'amt', 'hp'], SIZE_KEYS = ['r', 'w', 'boom', 'h', 'len'], DUR_KEYS = ['shield', 'heal', 'aura', 'titan', 'life', 'dur', 'root'];
function scaleP(P, dm, sm, tm) { const o = JSON.parse(JSON.stringify(P)); for (const k in o) { if (typeof o[k] !== 'number') continue; if (DMG_KEYS.includes(k)) o[k] = Math.round(o[k] * dm); else if (SIZE_KEYS.includes(k)) o[k] = Math.round(o[k] * sm); else if (tm && DUR_KEYS.includes(k) && !(k === 'life' && o.spd)) o[k] = +(o[k] * tm).toFixed(2); } return o; }

export function expand(WEAPONS, SKILLS, WGROUP, SGROUP) {
  const baseW = WEAPONS.slice(), baseS = SKILLS.slice();
  // ---- vũ khí hệ nguyên tố: mỗi vũ khí gốc × 10 hệ ----
  for (const w of baseW) for (const e of ELEMS) {
    const o = JSON.parse(JSON.stringify(w)), d = o.draw || { t: 'none' };
    o.id = w.id + '_' + e.id; o.base = w.id; o.el = e.id;
    o.vi = (w.id === 'fist' ? 'Quyền' : w.vi) + ' ' + e.wv; o.en = e.en + ' ' + (w.id === 'fist' ? 'Fists' : w.en);
    o.r = Math.max(w.r, e.r); o.price = r50((w.price || 250) * 1.7 + 350 + o.r * 60);
    o.on = { ...e.w };
    if (o.fire) { o.fire.dmg = Math.round(o.fire.dmg * 1.08); o.on = { ...e.w }; } else o.dmg = +(o.dmg * 1.08).toFixed(3);
    o.draw = { ...d, c: d.t === 'none' ? d.c : mix(d.c || '#cccccc', e.c, 0.55), glow: e.c };
    o.d = (w.d ? w.d + ' ' : '') + 'Hệ ' + e.vi + ': ' + e.dv; o.de = (w.de ? w.de + ' ' : '') + e.en + ': ' + e.de;
    WEAPONS.push(o);
  }
  // ---- chiêu nguyên tố: mỗi kiểu chiêu × 10 hệ ----
  for (const f of FORMS) for (const e of ELEMS) {
    const P = JSON.parse(JSON.stringify(f.p)); if (f.id === 'chuong' && e.id === 'quang') P.w = 56;
    const r = Math.min(7, Math.max(e.r, Math.round(f.price / 300) - 1));
    SKILLS.push({ id: e.id + '_' + f.id, vi: e.vi + ' ' + f.vi, en: e.se + ' ' + f.en, g: f.ult ? 'ult' : e.g, r, price: r50(f.price + r * 90), cost: f.cost, cd: f.cd, cast: f.cast, c: e.c, icon: f.icon, t: f.t, p: P, on: { ...e.s }, el: e.id,
      d: f.dv + ' ' + e.vi.toLowerCase() + '. ' + e.dv, de: f.de + ' ' + e.se.toLowerCase() + '. ' + e.de });
  }
  // ---- biến thể của chiêu gốc: Cực Hạn (mạnh, to hơn) và Thần Tốc (vận nhanh, hồi nhanh) ----
  for (const s of baseS) {
    const buff = s.t === 'buff' || s.t === 'clone' || s.t === 'counter';
    SKILLS.push({ ...s, id: s.id + '_max', base: s.id, vi: s.vi + ' · Cực Hạn', en: s.en + ' Max', r: Math.min(7, s.r + 2), price: r50((s.price || 300) * 2 + 800), cost: Math.min(100, s.cost + 15), cd: +(s.cd * 1.25).toFixed(1), cast: +(s.cast * 1.15).toFixed(2),
      p: scaleP(s.p, buff ? 1.3 : 1.38, 1.22, buff ? 1.35 : 0), d: s.d + ' Bản Cực Hạn: sát thương và phạm vi lớn hơn, tốn khí hơn.', de: s.de + ' Max version: more damage and size, costs more ki.' });
    SKILLS.push({ ...s, id: s.id + '_swift', base: s.id, vi: s.vi + ' · Thần Tốc', en: 'Swift ' + s.en, r: Math.min(7, s.r + 1), price: r50((s.price || 300) * 1.5 + 500), cost: Math.max(15, Math.round(s.cost * 0.8)), cd: +(s.cd * 0.65).toFixed(1), cast: +Math.max(0.08, s.cast * 0.55).toFixed(2),
      p: scaleP(s.p, buff ? 1 : 0.8, 1, buff ? 0.8 : 0), d: s.d + ' Bản Thần Tốc: vận chiêu nhanh, hồi chiêu nhanh, sát thương thấp hơn.', de: s.de + ' Swift version: fast cast and cooldown, less damage.' });
  }
  if (!SGROUP.some((g) => g[0] === 'venom')) SGROUP.splice(SGROUP.length - 1, 0, ['venom', 'Độc', 'Venom'], ['blood', 'Huyết', 'Blood']);
}
