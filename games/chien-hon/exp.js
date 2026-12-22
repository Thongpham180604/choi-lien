// Chiến Hồn – Viễn Chinh: chế độ chơi lại (roguelike). 3 ải × 5 tầng, mỗi tầng chọn 1 lối (giao đấu, tinh anh, miếu thờ, nghỉ chân, thương nhân),
// tầng 5 mỗi ải là trùm. Máu mang theo giữa các trận, di vật cộng dồn trong lượt, Tinh hoa (tiền của lượt) tiêu ở thương nhân/miếu.
// Hạ trùm / tinh anh rơi trang bị thật (gear.js) – giữ lại kể cả khi thua. Phá đảo mở cấp Huyết Chiến (khó hơn, thưởng lớn hơn).
// S.exp = { best, heat (cấp đã mở), runs, clears, run }
import { MAP, WEAPONS, SKILLS, WEAPON, COLORS } from './data.js';
import { S, persist, addGold } from './state.js';
import * as RU from './rules.js';
import { drop, RARS, GS } from './gear.js';
import { qAdd } from './quests.js';
import { sfx } from './audio.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);
const L2 = (a) => (Array.isArray(a) ? T(a[0], a[1]) : a);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
let C = null, API = null;
const api = () => API || (window.__dsq && window.__dsq.API);
export const FLOORS = 15, ACT = 5, HEAT_MAX = 8;

// ---------- di vật (chỉ trong một lượt) ----------
// fn(f): áp lên võ sĩ đầu mỗi trận · run: hiệu ứng cấp lượt (herb hồi sau trận, phoenix sống lại, purse thêm tiền)
export const RELICS = [
  { id: 'might', ic: 'sword', t: ['Lực Bạt Sơn', 'Mountain Strength'], d: ['+15% sát thương', '+15% damage'], fn: (f) => { f.atkMul *= 1.15; } },
  { id: 'vigor', ic: 'heart', t: ['Thân Đồng', 'Bronze Body'], d: ['+20% máu tối đa', '+20% max health'], fn: (f) => { f.maxHp = Math.round(f.maxHp * 1.2); } },
  { id: 'iron', ic: 'shield', t: ['Thiết Bố Sam', 'Iron Shirt'], d: ['−12% sát thương nhận', '−12% damage taken'], fn: (f) => { f.defMul *= 0.88; } },
  { id: 'swift', ic: 'wind', t: ['Phong Bộ', 'Wind Step'], d: ['+10% tốc độ di chuyển', '+10% movement speed'], fn: (f) => { f.spdMul *= 1.1; } },
  { id: 'focus', ic: 'ki', t: ['Tụ Khí', 'Gathered Ki'], d: ['+40% hồi khí, vào trận đầy khí', '+40% ki regen, start with full ki'], fn: (f) => { f.enMul = (f.enMul || 1) * 1.4; f.en = 100; } },
  { id: 'fury', ic: 'flame', t: ['Huyết Chiến', 'Blood Oath'], d: ['Vào trận đầy Nộ Hồn, +8% sát thương', 'Start with full Soul Rage, +8% damage'], fn: (f) => { f.rage = 100; f.atkMul *= 1.08; } },
  { id: 'blood', ic: 'heart', t: ['Huyết Ấn', 'Blood Seal'], d: ['+5% hút máu', '+5% lifesteal'], fn: (f) => { f.gls = (f.gls || 0) + 0.05; } },
  { id: 'eye', ic: 'star', t: ['Ưng Nhãn', 'Hawk Eye'], d: ['+12% tỉ lệ chí mạng', '+12% crit chance'], fn: (f) => { f.gcr = (f.gcr || 0) + 0.12; } },
  { id: 'ward', ic: 'shield', t: ['Kim Chung Tráo', 'Golden Bell'], d: ['Mỗi trận mở đầu bằng khiên chắn 18% máu', 'Each fight opens with an 18% health ward'], fn: (f) => { f.fx.shield = 30; f.fx.shieldHp = f.maxHp * 0.18; } },
  { id: 'giant', ic: 'tower', t: ['Ấn Cự Linh', 'Titan Seal'], d: ['+30% máu tối đa, −6% tốc độ', '+30% max health, −6% speed'], fn: (f) => { f.maxHp = Math.round(f.maxHp * 1.3); f.spdMul *= 0.94; } },
  { id: 'glass', ic: 'sword', t: ['Kiếm Lưu Ly', 'Glass Blade'], d: ['+28% sát thương, nhận thêm 12% sát thương', '+28% damage, take 12% more damage'], fn: (f) => { f.atkMul *= 1.28; f.defMul *= 1.12; } },
  { id: 'sea', ic: 'ki', t: ['Khí Hải', 'Ki Sea'], d: ['+40 khí khởi đầu, +20% hồi khí', '+40 starting ki, +20% ki regen'], fn: (f) => { f.en = Math.min(100, f.en + 40); f.enMul = (f.enMul || 1) * 1.2; } },
  { id: 'herb', ic: 'heal', t: ['Túi Linh Thảo', 'Herb Pouch'], d: ['Hồi 12% máu sau mỗi trận thắng', 'Heal 12% after every won fight'], run: 1 },
  { id: 'phoenix', ic: 'flame', t: ['Lông Phượng', 'Phoenix Plume'], d: ['Lần gục đầu tiên: sống lại với 40% máu (mất di vật)', 'First defeat: revive at 40% health (consumed)'], run: 1 },
  { id: 'purse', ic: 'chest', t: ['Túi Càn Khôn', 'Bottomless Purse'], d: ['+35% Tinh hoa và vàng nhận trong lượt', '+35% essence and gold this run'], run: 1 },
  { id: 'temper', ic: 'flame', t: ['Tôi Luyện', 'Tempered'], d: ['+6% sát thương (cộng dồn)', '+6% damage (stacks)'], fn: (f) => { f.atkMul *= 1.06; }, stack: 1 }
];
export const RELIC = Object.fromEntries(RELICS.map((x) => [x.id, x]));
const POOL = RELICS.filter((x) => x.id !== 'temper');
// cấp Huyết Chiến: mỗi cấp kẻ địch trâu/đau hơn, thưởng nhiều hơn
export const HEAT = [
  ['Thường', 'Standard'], ['Kẻ địch +10% máu, +7% sát thương', 'Foes +10% health, +7% damage'], ['Tinh anh mang 2 luật', 'Elites bring 2 rules'],
  ['Trận thường có thể mang luật', 'Normal fights may carry a rule'], ['Kẻ địch +1 cấp', 'Foes +1 level'], ['Nghỉ chân hồi ít hơn (25%)', 'Rests heal less (25%)'],
  ['Trùm có viện binh', 'Bosses call reinforcements'], ['Giá thương nhân +30%', 'Merchant prices +30%'], ['Huyết Chiến tối thượng: kẻ địch +15% tốc độ', 'Ultimate: foes +15% speed']
];
const heatMul = (h) => ({ hp: 1 + 0.1 * h, dmg: 1 + 0.07 * h, rw: 1 + 0.2 * h });

// ---------- dữ liệu lưu ----------
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const nn = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.max(0, v) : d);
export function XS() {
  let X = S.exp; if (isObj(X) && X._ok) return X; const raw = isObj(X) ? X : {};
  X = S.exp = { best: Math.floor(nn(raw.best, 0)), heat: Math.min(HEAT_MAX, Math.floor(nn(raw.heat, 0))), runs: Math.floor(nn(raw.runs, 0)), clears: Math.floor(nn(raw.clears, 0)), hiH: Math.floor(nn(raw.hiH, 0)), run: null }; Object.defineProperty(X, '_ok', { value: 1 });
  const R = raw.run; if (isObj(R) && Array.isArray(R.rel) && Array.isArray(R.opts) && R.opts.length && nn(R.fl, -1) >= 0 && R.fl < FLOORS) {
    X.run = { ...R, fl: Math.floor(R.fl), hp: Math.min(1, nn(R.hp, 1)), es: Math.floor(nn(R.es, 0)), gold: Math.floor(nn(R.gold, 0)), heat: Math.min(HEAT_MAX, Math.floor(nn(R.heat, 0))), rel: R.rel.filter((id) => RELIC[id]), loot: Array.isArray(R.loot) ? R.loot : [], path: Array.isArray(R.path) ? R.path : [], kills: Math.floor(nn(R.kills, 0)) };
    if (!X.run.opts.every((o) => isObj(o) && NODE[o.k])) X.run = null; }
  return X;
}

// ---------- tạo tầng ----------
const NODE = {
  fight: { ic: 'sword', t: ['Giao đấu', 'Duel'], d: ['Một võ sĩ lang thang. Tinh hoa + vàng.', 'A wandering fighter. Essence + gold.'] },
  elite: { ic: 'crown', t: ['Tinh anh', 'Elite'], d: ['Đối thủ mạnh mang luật riêng. Thưởng 1 di vật, dễ rơi trang bị.', 'A strong foe with special rules. Grants a relic, likely gear.'] },
  shrine: { ic: 'aura', t: ['Miếu thờ', 'Shrine'], d: ['Một sự kiện bí ẩn – đánh đổi hoặc may mắn.', 'A mysterious event – a trade or a stroke of luck.'] },
  rest: { ic: 'heal', t: ['Nghỉ chân', 'Campfire'], d: ['Hồi máu, hoặc tôi luyện thêm sức mạnh.', 'Heal, or temper your strength.'] },
  shop: { ic: 'chest', t: ['Thương nhân', 'Merchant'], d: ['Đổi Tinh hoa lấy di vật hoặc thuốc.', 'Trade essence for relics or potions.'] },
  boss: { ic: 'crown', t: ['Trùm ải', 'Act boss'], d: ['Hạ trùm để sang ải mới. Chắc chắn rơi trang bị.', 'Defeat the boss to advance. Guaranteed gear.'] }
};
const rnd = Math.random, pickW = (w) => { let s = 0; for (const k in w) s += w[k]; let x = rnd() * s; for (const k in w) { x -= w[k]; if (x < 0) return k; } return Object.keys(w)[0]; };
const MAPS = ['bamboo', 'roof', 'snow', 'storm', 'sakura', 'desert', 'cavern', 'shrine', 'field', 'temple', 'void', 'volcano'];
const N1 = ['Hắc', 'Bạch', 'Lôi', 'Phong', 'Hỏa', 'Băng', 'Kim', 'Thiết', 'Ảnh', 'Long', 'Hổ', 'Ưng', 'Vân', 'Nguyệt'], N2 = ['Khách', 'Sát', 'Kiếm', 'Quyền', 'Đao', 'Lang', 'Vương', 'Hiệp', 'Tử', 'Thương'];
const pk = (a) => a[Math.floor(rnd() * a.length)];
// đối thủ của lối đi được bốc trước → thẻ lối đi cho xem vũ khí, cấp, đấu trường (chọn theo thế khắc chế)
function foeOf(o) { if (o.k !== 'fight' && o.k !== 'elite') return o; const n = 1 + Math.floor(rnd() * 3), sk = []; while (sk.length < n) { const k = pk(SKILLS).id; if (!sk.includes(k)) sk.push(k); }
  o.w = pk(WEAPONS.filter((w) => !w.base)).id; o.s = sk; o.nm = pk(N1) + ' ' + pk(N2); o.col = pk(COLORS); o.map = pk(MAPS); if (o.k === 'elite') o.r = Math.floor(rnd() * ELITE_R.length); return o; }
function genOpts(fl) {
  if (fl % ACT === ACT - 1) return [{ k: 'boss', v: 0 }];
  if (fl === 0) return [{ k: 'fight' }, { k: 'fight' }].map((o, i) => foeOf({ ...o, v: i }));
  const n = rnd() < 0.55 ? 3 : 2, out = [], W = { fight: 40, elite: fl % ACT >= 1 ? 22 : 8, shrine: 14, rest: fl % ACT >= 2 ? 13 : 4, shop: 12 };
  while (out.length < n) { const k = pickW(W); if (k !== 'fight' && out.some((o) => o.k === k)) continue; out.push({ k }); }
  if (!out.some((o) => o.k === 'fight' || o.k === 'elite')) out[0] = { k: 'fight' };
  return out.map((o, i) => foeOf({ ...o, v: i }));
}
export function newRun(heat) {
  const X = XS(); X.runs++;
  X.run = { heat: Math.max(0, Math.min(X.heat, heat || 0)), fl: 0, hp: 1, es: 0, gold: 0, rel: [], loot: [], path: [], kills: 0, opts: genOpts(0), live: 0 };
  persist(); return X.run;
}
const actOf = (fl) => Math.floor(fl / ACT);

// ---------- đối thủ (main.js gọi trong setupRound) ----------
// độ khó tăng đều: tầng 1 ≈ chương 1 trận 3, tầng 15 ≈ trùm chương 5–6 (đo bằng /tmp/ad19/ch/t/expsim.mjs)
const ELITE_R = [{ regen: 0.02 }, { aura: 15 }, { hz: 'storm' }, { narrow: 620 }, { hz: 'wind' }];
export function foeFor(run, node, A) {
  const fl = run.fl, h = run.heat, H = heatMul(h), lvB = h >= 4 ? 1 : 0;
  if (node.k === 'boss') {
    const L = A.bossList(), regs = L.filter((b) => b.id[0] === 'r'), a = actOf(fl), i = Math.min(regs.length - 1, [1, 4, 7][a] + Math.floor(h / 3)), B = regs[i];
    const sp = A.bossSpec(B, 2); sp.lv = Math.min(10, [4, 7, 9][a] + lvB); sp.hp = [1.1, 1.3, 1.5][a] * H.hp; sp.dmgMul = (0.85 + sp.lv * 0.035) * [0.95, 1, 1.05][a] * H.dmg; sp.slv = Object.fromEntries(sp.s.map((k) => [k, Math.min(5, 1 + Math.floor(sp.lv / 3))]));
    const rule = h >= 6 ? { summon: { at: 0.5, t: ['VIỆN BINH!', 'REINFORCEMENTS!'], foes: [{ name: 'Đệ Tử', en: 'Disciple', w: 'sword', s: [], lv: 4, hp: 0.35 }] } } : {};
    return { spec: sp, map: B.map, rule };
  }
  const elite = node.k === 'elite', lv = Math.min(10, 2 + Math.round(fl * 0.45) + lvB + (elite ? 1 : 0));
  const sp = node.w && WEAPON[node.w] ? { w: node.w, s: (node.s || []).filter((x) => SKILLS.some((k) => k.id === x)), lv, hp: (0.72 + fl * 0.035) * H.hp * (elite ? 1.2 : 1), col: node.col || '#c8b893', name: node.nm || 'Võ Sĩ' } : A.randomFoe(lv, (0.72 + fl * 0.035) * H.hp * (elite ? 1.2 : 1));
  sp.dmgMul = (0.85 + lv * 0.035) * (0.92 + fl * 0.008) * H.dmg * (elite ? 1.08 : 1); sp.slv = Object.fromEntries(sp.s.map((s) => [s, Math.min(5, 1 + Math.floor(lv / 3))]));
  if (elite) { sp.sc = 1.1; sp.name = T('Tinh anh · ', 'Elite · ') + sp.name; }
  let rule = {};
  if (elite) { rule = { ...ELITE_R[node.r != null ? node.r : 0] }; if (h >= 2) rule = { ...ELITE_R[((node.r || 0) + 2) % ELITE_R.length], ...rule }; }
  else if (h >= 3 && node.v === 1) rule = { ...ELITE_R[fl % ELITE_R.length] };
  if (rule.hz === 'storm' || rule.hz === 'wind') { /* thời tiết: đổi đấu trường hợp */ }
  return { spec: sp, map: rule.hz === 'storm' ? 'storm' : node.map && MAP[node.map] ? node.map : MAPS[(fl * 7 + (node.v || 0) * 3) % MAPS.length], rule };
}
// đầu trận: máu mang theo, di vật, đánh dấu "đang đấu" (thoát giữa trận = mất máu)
export function setupFight(G, env, c, A) {
  const X = XS(), run = X.run; if (!run) return false;
  if (run.live) penalty(run);
  const node = run.opts[c.v] || run.opts[0], F = foeFor(run, node, A); G.exp = { node, F };
  G.foe = env.mk(F.spec, 1, 260, -1); if (run.heat >= 8) G.foe.spdMul *= 1.15;
  RU.setup(G, F.rule, env, { obj: [] });
  const p = G.p1; for (const id of run.rel) if (RELIC[id] && RELIC[id].fn) RELIC[id].fn(p);
  p.hp = Math.max(1, Math.round(p.maxHp * run.hp)); run.live = 1; persist(true);
  G.b.emit({ k: 'text', s: 'VIỄN CHINH · TẦNG ' + (run.fl + 1) + '/' + FLOORS, en: 'EXPEDITION · FLOOR ' + (run.fl + 1) + '/' + FLOORS, x: 0, y: -300, c: '#e8dcc0', screen: 1 });
  return true;
}
export const mapFor = (c, A) => { const run = XS().run; if (!run) return 'temple'; const node = run.opts[c.v] || run.opts[0]; return foeFor(run, node, A).map; };
function penalty(run) { run.live = 0; run.hp = Math.max(0, run.hp - 0.35); }
// rời trận giữa chừng (Menu / thoát): mất 35% máu thay vì làm lại trận miễn phí
export function forfeit() { const run = XS().run; if (run && run.live) { penalty(run); if (run.hp <= 0.001) { const r = endRun(false); if (r.gold) addGold(r.gold); } persist(true); } }

const purse = (run) => (run.rel.includes('purse') ? 1.35 : 1);
// hết trận (main.js endMatch): { cont: true } đi tiếp, hoặc kết quả cuối lượt
export function fightEnd(G, win) {
  const X = XS(), run = X.run; if (!run) return { over: true, res: { title: T('VIỄN CHINH', 'EXPEDITION') } };
  run.live = 0; const node = G.exp ? G.exp.node : { k: 'fight' }, fl = run.fl, H = heatMul(run.heat), p = G.p1;
  const hpNow = p && p.maxHp ? Math.max(0, p.hp) / p.maxHp : 0;
  if (!win) {
    if (run.rel.includes('phoenix')) { run.rel = run.rel.filter((x) => x !== 'phoenix'); run.hp = 0.4; persist(true); return { cont: true, msg: T('Lông Phượng bùng cháy – bạn sống lại!', 'The Phoenix Plume flares – you rise again!') }; }
    return { over: true, res: endRun(false) };
  }
  run.kills++; qAdd('exp');
  const es = Math.round((node.k === 'boss' ? 70 : node.k === 'elite' ? 42 + fl * 5 : 22 + fl * 4) * purse(run)), gold = Math.round((node.k === 'boss' ? 160 + fl * 12 : node.k === 'elite' ? 60 + fl * 8 : 25 + fl * 5) * H.rw * purse(run));
  run.es += es; run.gold += gold; run.hp = Math.min(1, hpNow + (run.rel.includes('herb') ? 0.12 : 0) + (node.k === 'boss' ? 0.3 : 0.08));
  const loot = [], t = Math.min(9, 1 + actOf(fl) * 2 + Math.floor(run.heat / 2)), luck = 0.15 * run.heat;
  if (node.k === 'boss') loot.push(drop({ t, luck: luck + 0.4, min: actOf(fl) >= 2 ? 3 : 2 }));
  else if (rnd() < (node.k === 'elite' ? 0.45 : 0.15)) loot.push(drop({ t, luck: luck + (node.k === 'elite' ? 0.25 : 0) }));
  for (const it of loot) { run.loot.push(it.u); if (it.r >= 3) qAdd('gearE'); }
  run.path.push(node.k); run.fl++; X.best = Math.max(X.best, run.fl);
  if (run.fl >= FLOORS) { X.clears++; if (run.heat >= X.heat && X.heat < HEAT_MAX) X.heat = run.heat + 1; X.hiH = Math.max(X.hiH, run.heat); return { over: true, res: endRun(true) }; }
  run.opts = genOpts(run.fl);
  persist(true);
  return { cont: true, es, gold, loot, pick: node.k === 'elite' || node.k === 'boss' };
}
// kết thúc lượt: phát vàng + hồn thạch, trả về thông tin màn kết quả
function endRun(won) {
  const X = XS(), run = X.run; if (!run) return {}; X.run = null; const fl = run.fl, sh = Math.round((fl * 2 + Math.floor(fl / ACT) * 10) * heatMul(run.heat).rw);
  GS().sh += sh; const gold = run.gold; if (won) Hub.unlock && Hub.unlock('expclear'); if (won && run.heat >= 5) Hub.unlock && Hub.unlock('heat5');
  persist(true);
  const loot = run.loot.map((u) => GS().inv.find((x) => x.u === u)).filter(Boolean);
  return { title: won ? T('CHINH PHỤC VIỄN CHINH!', 'EXPEDITION CONQUERED!') : T('GỤC Ở TẦNG ', 'FELL ON FLOOR ') + (fl + 1), win: won, gold, loot, best: X.best,
    lines: [T('Tầng đã vượt: ', 'Floors cleared: ') + fl + '/' + FLOORS + ' · ' + T('Huyết Chiến ', 'Heat ') + run.heat, T('Hồn thạch +', 'Soul shards +') + sh + (run.rel.length ? ' · ' + T('Di vật: ', 'Relics: ') + run.rel.map((id) => L2(RELIC[id].t)).join(', ') : '')].concat(won && X.heat > run.heat ? [T('Mở khoá Huyết Chiến ', 'Unlocked Heat ') + X.heat + '!'] : []) };
}

// ---------- giao diện ----------
const MG = { sword: 'M18.5 3.5H21v2.5L9.5 17.5 6.5 14.5z M4 20l3-3 M6 13l5 5', crown: 'M4 18h16 M4.5 15.5L3 7l5 4 4-6 4 6 5-4-1.5 8.5z', aura: 'M12 3c2 3 5 4 5 8a5 5 0 0 1-10 0c0-4 3-5 5-8z M12 21v-3',
  heal: 'M12 5v14 M5 12h14', chest: 'M4 10h16v10H4z M4 10l2-5h12l2 5 M10 13h4', heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', shield: 'M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z',
  wind: 'M3 9h11a3 3 0 1 0-3-3 M3 15h15a3 3 0 1 1-3 3 M3 12h8', ki: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M12 8v8 M8 12h8', flame: 'M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.3 3.8-8.8 2 1.5 2.4 3.6 2.3 5 1-.8 1.8-2.4 1.9-4 2.8 2.3 5 5 5 7.9 0 3.6-2.6 6.1-6.5 6.1z',
  star: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z', tower: 'M7 21V8l5-5 5 5v13z M10 21v-4h4v4 M10 11h4', check: 'M5 12.5l4.5 4.5L19 7.5', flag: 'M5 21V4 M5 4h12l-2.5 4L17 12H5', gem: 'M6 4h12l3 5-9 11L3 9z M3 9h18 M9 4l3 16 3-16' };
const mg = (k, cls) => '<svg class="mg' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (MG[k] || MG.star) + '"/></svg>';
function bind(el, map) { if (!el) return; el.addEventListener('click', (e) => { const a = e.target.closest('[data-x]'); if (!a || !el.contains(a)) return; const f = map[a.dataset.x]; if (f) { e.stopPropagation(); sfx('ui'); f(a.dataset.v, a); } }); }
export function expInit(ctx) { C = ctx; css(); ctx.handlers.exp = () => screen(); }
export function expApi(a) { API = a; }
export const expSub = () => { const X = XS(); return X.run ? T('Đang ở tầng ', 'On floor ') + (X.run.fl + 1) + '/' + FLOORS : T('Kỷ lục ', 'Best ') + X.best + '/' + FLOORS + (X.heat ? ' · ' + T('Huyết Chiến ', 'Heat ') + X.heat : ''); };
let heatSel = null;
const relChip = (id, n) => { const R = RELIC[id]; return `<span class="xrel" title="${esc(L2(R.d))}">${mg(R.ic)}<span><b>${esc(L2(R.t))}${n > 1 ? ' ×' + n : ''}</b><small>${esc(L2(R.d))}</small></span></span>`; };
function track(run) {
  let h = ''; for (let i = 0; i < FLOORS; i++) { const done = i < run.fl, cur = i === run.fl, boss = i % ACT === ACT - 1, k = run.path[i];
    h += `<i class="xpip ${done ? 'done' : ''} ${cur ? 'cur' : ''} ${boss ? 'boss' : ''}" title="${T('Tầng ', 'Floor ') + (i + 1)}">${done && k ? mg(NODE[k].ic) : boss ? mg('crown') : i + 1}</i>`; if (boss && i < FLOORS - 1) h += '<b class="xsep"></b>'; }
  return '<div class="xtrack">' + h + '</div>';
}
export function screen() {
  if (!C) return; const X = XS(), run = X.run;
  if (run && run.live) { forfeit(); Hub.toast && Hub.toast(T('Bỏ trận giữa chừng: −35% máu', 'Left a fight: −35% health'), 2600); if (!XS().run) { start(); return; } }
  if (!run) return start();
  const hp = Math.round(run.hp * 100), act = actOf(run.fl), counts = {}; for (const id of run.rel) counts[id] = (counts[id] || 0) + 1;
  const opts = run.opts.map((o, i) => { const N = NODE[o.k], rr = o.k === 'elite' || o.k === 'boss' || (run.heat >= 3 && o.k === 'fight' && o.v === 1) ? RU.ruleList(foeFor(run, o, api()).rule) : [];
    let who = '', mp = null; if (o.w && WEAPON[o.w]) { const F = foeFor(run, o, api()); mp = F.map; who = `<span class="xfoe"><img alt="" src="${C.weaponThumb(o.w)}"><span><b>${esc(o.nm)}</b><small>${T('Cấp ', 'Lv ')}${F.spec.lv} · ${esc(L(WEAPON[o.w]))} · ${esc(L(MAP[F.map]))}</small></span></span>`; }
    else if (o.k === 'boss') { const F = foeFor(run, o, api()); mp = F.map; who = `<span class="xfoe"><img alt="" src="${C.weaponThumb(F.spec.w)}"><span><b>${esc(F.spec.name)}</b><small>${T('Cấp ', 'Lv ')}${F.spec.lv} · ${esc(L(MAP[F.map]))}</small></span></span>`; }
    // (đợt 20) thẻ có trận: phông đấu trường thật mờ dần phía sau (ảnh xem trước bg.js; chưa có thì tự chèn khi luồng phụ vẽ xong)
    if (mp && C.mapThumb) C.mapThumb(mp);
    return `<button class="xnode k-${o.k}" data-x="go" data-v="${i}" ${mp ? `data-mth="${mp}"` : ''} style="--d:${0.04 + i * 0.06}s">${mp && C.mthImg ? C.mthImg(mp) : ''}<span class="xnh">${mg(N.ic)}<b>${esc(L2(N.t))}</b></span>${who}<small>${esc(L2(N.d))}</small>${rr.length ? '<em>' + rr.map((r) => esc(r.t)).join(' · ') + '</em>' : ''}</button>`; }).join('');
  const el = C.show(C.hdr(T('Viễn Chinh', 'Expedition') + ' · ' + T('Ải ', 'Act ') + (act + 1) + ' · ' + T('Tầng ', 'Floor ') + (run.fl + 1) + '/' + FLOORS) + `
  ${track(run)}
  <div class="xstat"><div class="xhp"><small>${T('Máu', 'Health')}</small><span class="xbar"><i style="width:${hp}%"></i></span><b>${hp}%</b></div>
   <div class="xcur">${mg('gem')}<span><small>${T('Tinh hoa', 'Essence')}</small><b>${run.es}</b></span></div><div class="xcur">${C.coin()}<span><small>${T('Vàng lượt này', 'Run gold')}</small><b>${run.gold}</b></span></div>
   <div class="xcur">${mg('flame')}<span><small>${T('Huyết Chiến', 'Heat')}</small><b>${run.heat}</b></span></div></div>
  <h3>${run.opts.length > 1 ? T('Chọn lối đi', 'Choose your path') : T('Trận quyết định', 'The deciding fight')}</h3>
  <div class="xopts">${opts}</div>
  <h3>${T('Di vật', 'Relics')} · ${run.rel.length}</h3>
  <div class="xrels">${Object.keys(counts).map((id) => relChip(id, counts[id])).join('') || '<p class="note">' + T('Chưa có – hạ tinh anh, trùm hoặc ghé thương nhân để nhận.', 'None yet – beat elites and bosses or visit a merchant.') + '</p>'}</div>
  <div class="row"><button class="btn" data-a="gear" data-v="exp">${C.gl('load')}${T('Bảo khố & trang bị', 'Armory & gear')}</button><button class="btn" data-x="quit">${T('Bỏ lượt', 'Abandon run')}</button></div>`, 'setup xexp');
  bind(el, { go: (v) => choose(+v), quit: () => confirmQuit() });
}
function start() {
  const X = XS(); if (heatSel == null || heatSel > X.heat) heatSel = X.heat;
  const heats = Array.from({ length: X.heat + 1 }, (_, i) => `<button class="chip ${i === heatSel ? 'on' : ''}" data-x="heat" data-v="${i}">${i ? T('Cấp ', 'Lv ') + i : T('Thường', 'Std')}</button>`).join('');
  const H = heatMul(heatSel), eff = HEAT.slice(1, heatSel + 1).map((x, i) => `<li>${mg('flame')}<span>${i + 1}. ${esc(L2(x))}</span></li>`).join('');
  const el = C.show(C.hdr(T('Viễn Chinh', 'Expedition') + ' · ' + T('Chế độ thử thách lặp lại', 'Roguelike run')) + `
  <section class="xhero"><div><div class="mch-k">${T('3 ải · 15 tầng · trùm cuối mỗi ải', '3 acts · 15 floors · a boss ends each act')}</div><h3 class="mch-t">${T('Con đường không lối về', 'The road of no return')}</h3>
   <p class="mstory">${T('Mỗi tầng chọn một lối: giao đấu, tinh anh, miếu thờ, nghỉ chân hay thương nhân. Máu không tự hồi đầy – di vật cộng dồn thành lối đánh riêng. Gục là hết lượt, nhưng trang bị nhặt được luôn ở lại.', 'Each floor, pick a path: duel, elite, shrine, campfire or merchant. Health carries over – relics stack into your own build. Fall and the run ends, but any gear you found is yours to keep.')}</p></div>
   <div class="xrec"><div><b>${X.best}/${FLOORS}</b><small>${T('Tầng xa nhất', 'Best floor')}</small></div><div><b>${X.clears}</b><small>${T('Lần phá đảo', 'Clears')}</small></div><div><b>${X.heat}</b><small>${T('Huyết Chiến đã mở', 'Heat unlocked')}</small></div></div></section>
  <h3>${T('Cấp Huyết Chiến', 'Heat level')}</h3><div class="chips">${heats}</div>
  <ul class="mobj xheat">${eff || `<li>${mg('check')}<span>${T('Không có luật thêm. Phá đảo để mở cấp 1.', 'No extra rules. Clear the run to unlock level 1.')}</span></li>`}</ul>
  <p class="note">${T('Thưởng: Tinh hoa và vàng mỗi trận, trang bị từ tinh anh và trùm (chắc chắn Hiếm trở lên), Hồn thạch khi kết thúc lượt. Hệ số thưởng hiện tại ×', 'Rewards: essence and gold per fight, gear from elites and bosses (bosses: Rare or better), soul shards at the end. Current reward multiplier ×')}${H.rw.toFixed(1)} · ${T('Dùng bộ đồ Chiến dịch và trang bị đang mặc.', 'Uses your Campaign loadout and equipped gear.')}</p>
  <div class="loadrow">${C.loadChip(validLoadP(), T('Bộ đồ', 'Loadout')).replace(/data-a="loadfor" data-v="[^"]*"/, 'data-a="gear" data-v="exp"')}</div>
  <div class="row"><button class="btn primary big" data-x="new">${T('BẮT ĐẦU VIỄN CHINH', 'BEGIN EXPEDITION')}</button></div>`, 'setup xexp');
  bind(el, { heat: (v) => { heatSel = +v; start(); }, new: () => { newRun(heatSel); screen(); } });
}
const validLoadP = () => C.validLoad(S.loadP, true);
function confirmQuit() { overlay(`<div class="mo-k">${T('Viễn Chinh', 'Expedition')}</div><h2>${T('Bỏ lượt này?', 'Abandon this run?')}</h2><p>${T('Bạn vẫn nhận vàng đã kiếm và Hồn thạch theo số tầng.', 'You keep the gold earned and shards for floors cleared.')}</p>`,
  [{ ic: 'flag', t: ['Bỏ lượt', 'Abandon'], d: ['Kết thúc và nhận thưởng', 'End and collect rewards'], id: 'y' }, { ic: 'sword', t: ['Đi tiếp', 'Keep going'], d: ['Quay lại bản đồ', 'Back to the map'], id: 'n' }],
  (id) => { if (id === 'y') { const r = endRun(false); if (r.gold) addGold(r.gold); r.kind = 'exp'; r.title = T('ĐÃ RỜI VIỄN CHINH', 'RUN ABANDONED'); r.stats = {}; C.result(r); } else screen(); }); }
function relicPick(n, cb, title) {
  const run = XS().run, have = new Set(run.rel), pool = POOL.filter((x) => !have.has(x.id) || x.id === 'might'), opts = [];
  while (opts.length < n && pool.length) opts.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  overlay(`<div class="mo-k">${T('Phần thưởng', 'Reward')}</div><h2>${title || T('Chọn một di vật', 'Choose a relic')}</h2><p>${T('Có hiệu lực tới hết lượt', 'Lasts for the rest of the run')}</p>`, opts, (id) => { run.rel.push(id); persist(true); cb && cb(); });
}
// bấm một lối: trận → vào đấu; còn lại xử lý tại chỗ rồi lên tầng
function choose(i) {
  const X = XS(), run = X.run, o = run.opts[i]; if (!o) return;
  if (o.k === 'fight' || o.k === 'elite' || o.k === 'boss') { api().start('exp', { v: i }); return; }
  const done = () => { run.path.push(o.k); run.fl++; X.best = Math.max(X.best, run.fl); qAdd('exp'); run.opts = genOpts(run.fl); persist(true); screen(); };
  if (o.k === 'rest') { const heal = run.heat >= 5 ? 0.25 : 0.4;
    overlay(`<div class="mo-k">${T('Nghỉ chân', 'Campfire')}</div><h2>${T('Đêm lặng bên đống lửa', 'A quiet night by the fire')}</h2><p>${T('Máu hiện tại ', 'Health now ')}${Math.round(run.hp * 100)}%</p>`,
      [{ ic: 'heal', t: ['Nghỉ ngơi', 'Rest'], d: [`Hồi ${heal * 100}% máu`, `Heal ${heal * 100}% health`], id: 'h' }, { ic: 'flame', t: ['Tôi luyện', 'Temper'], d: ['+6% sát thương tới hết lượt', '+6% damage for the run'], id: 't' }],
      (id) => { if (id === 'h') run.hp = Math.min(1, run.hp + heal); else run.rel.push('temper'); done(); }); return; }
  if (o.k === 'shop') return shop(done);
  if (o.k === 'shrine') return shrine(done);
}
function shop(done) {
  const run = XS().run, k = run.heat >= 7 ? 1.3 : 1, have = new Set(run.rel), pool = POOL.filter((x) => !have.has(x.id)), stock = [];
  while (stock.length < 2 && pool.length) stock.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  const items = stock.map((R, i) => ({ ic: R.ic, t: R.t, d: R.d, cost: Math.round((80 + i * 25) * k), id: 'r' + i, R })).concat([{ ic: 'heal', t: ['Linh dược', 'Elixir'], d: ['Hồi 30% máu', 'Heal 30% health'], cost: Math.round(45 * k), id: 'h' }]);
  const draw = () => overlay(`<div class="mo-k">${T('Thương nhân', 'Merchant')}</div><h2>${T('Hàng hoá hôm nay', 'Today’s wares')}</h2><p>${T('Tinh hoa: ', 'Essence: ')}<b>${run.es}</b> · ${T('Máu ', 'Health ')}${Math.round(run.hp * 100)}%</p>`,
    items.map((x) => ({ ...x, d: [x.d[0] + ' · ' + x.cost + ' tinh hoa', x.d[1] + ' · ' + x.cost + ' essence'], off: x.sold || run.es < x.cost })).concat([{ ic: 'flag', t: ['Rời đi', 'Leave'], d: ['Lên tầng tiếp', 'Go to the next floor'], id: 'x' }]),
    (id) => { if (id === 'x') return done(); const x = items.find((y) => y.id === id); if (!x || x.sold || run.es < x.cost) { sfx('err'); return draw(); } run.es -= x.cost; x.sold = 1; if (x.R) run.rel.push(x.R.id); else run.hp = Math.min(1, run.hp + 0.3); persist(true); draw(); }, true);
  draw();
}
const EVENTS = [
  { t: ['Giếng Hồn', 'Soul Well'], d: ['Mặt nước phản chiếu một con đường khác.', 'The water reflects another path.'], o: [
    { ic: 'heal', t: ['Uống nước giếng', 'Drink'], d: ['Hồi 25% máu', 'Heal 25% health'], fn: (r) => { r.hp = Math.min(1, r.hp + 0.25); } },
    { ic: 'heart', t: ['Hiến máu', 'Offer blood'], d: ['Mất 15% máu → nhận 1 di vật', 'Lose 15% health → gain a relic'], fn: (r) => { r.hp = Math.max(0.05, r.hp - 0.15); return 'relic'; } }] },
  { t: ['Bàn Cờ Định Mệnh', 'Board of Fate'], d: ['Một lão nhân mời bạn một ván cờ may rủi.', 'An old man offers a game of chance.'], o: [
    { ic: 'star', t: ['Đặt cược', 'Wager'], d: ['50%: +90 tinh hoa · 50%: mất 20% máu', '50%: +90 essence · 50%: lose 20% health'], fn: (r) => { if (rnd() < 0.5) { r.es += 90; return T('Thắng ván cờ: +90 tinh hoa', 'You win: +90 essence'); } r.hp = Math.max(0.05, r.hp - 0.2); return T('Thua ván cờ: −20% máu', 'You lose: −20% health'); } },
    { ic: 'flag', t: ['Từ chối', 'Decline'], d: ['+20 tinh hoa vì lễ độ', '+20 essence for courtesy'], fn: (r) => { r.es += 20; } }] },
  { t: ['Tượng Chiến Thần', 'War God Statue'], d: ['Bức tượng đòi một lời thề.', 'The statue demands an oath.'], o: [
    { ic: 'sword', t: ['Thề máu', 'Blood oath'], d: ['Nhận Kiếm Lưu Ly (+28% sát thương, nhận thêm 12%)', 'Gain Glass Blade (+28% damage, +12% taken)'], fn: (r) => { r.rel.push('glass'); } },
    { ic: 'gem', t: ['Cầu khấn', 'Pray'], d: ['+35 tinh hoa', '+35 essence'], fn: (r) => { r.es += 35; } }] },
  { t: ['Rương Phong Ấn', 'Sealed Chest'], d: ['Phong ấn đòi máu của người mở.', 'The seal demands the opener’s blood.'], o: [
    { ic: 'chest', t: ['Phá ấn', 'Break the seal'], d: ['Mất 20% máu → nhận 1 trang bị', 'Lose 20% health → gain 1 piece of gear'], fn: (r) => { r.hp = Math.max(0.05, r.hp - 0.2); const it = drop({ t: Math.min(9, 1 + actOf(r.fl) * 2 + Math.floor(r.heat / 2)), luck: 0.3 + 0.15 * r.heat }); r.loot.push(it.u); return T('Nhận: ', 'Found: ') + T(RARS[it.r].vi, RARS[it.r].en); } },
    { ic: 'flag', t: ['Bỏ qua', 'Leave it'], d: ['Không mất gì', 'Nothing lost'], fn: () => {} }] },
  { t: ['Lò Rèn Lang Thang', 'Wandering Forge'], d: ['Một thợ rèn già ngồi bên đe.', 'An old smith sits by his anvil.'], o: [
    { ic: 'flame', t: ['Nhờ rèn', 'Commission'], d: ['−50 tinh hoa → +1 Tôi Luyện', '−50 essence → +1 Tempered'], fn: (r) => { if (r.es < 50) return T('Không đủ tinh hoa', 'Not enough essence'); r.es -= 50; r.rel.push('temper'); } },
    { ic: 'gem', t: ['Bán sắt vụn', 'Sell scrap'], d: ['+5 Hồn thạch', '+5 soul shards'], fn: () => { GS().sh += 5; } }] }
];
function shrine(done) {
  const run = XS().run, E = EVENTS[Math.floor(rnd() * EVENTS.length)];
  overlay(`<div class="mo-k">${T('Miếu thờ', 'Shrine')}</div><h2>${esc(L2(E.t))}</h2><p>${esc(L2(E.d))} · ${T('Máu ', 'Health ')}${Math.round(run.hp * 100)}% · ${T('Tinh hoa ', 'Essence ')}${run.es}</p>`, E.o.map((x, i) => ({ ...x, id: i })),
    (i) => { const r = E.o[i].fn(run); persist(true); if (r === 'relic') relicPick(3, done); else { if (r) Hub.toast && Hub.toast(r, 2600); done(); } });
}
// sau trận thắng: báo thưởng (+ chọn di vật nếu là tinh anh / trùm) rồi về bản đồ
export function afterWin(info) {
  const lines = [info.es ? '+' + info.es + ' ' + T('tinh hoa', 'essence') : '', info.gold ? '+' + info.gold + ' ' + T('vàng', 'gold') : ''].filter(Boolean).join(' · ');
  const lootT = (info.loot || []).map((it) => `<span class="xloot" style="--c:${RARS[it.r].c}">${C.gearName ? C.gearName(it) : esc(it.b)}</span>`).join('');
  if (info.msg) { Hub.toast && Hub.toast(info.msg, 3000); screen(); return; }
  if (info.pick) relicPick(3, () => screen(), T('Chiến thắng! Chọn một di vật', 'Victory! Choose a relic'));
  else screen();
  if (ovEl) { const p = ovEl.querySelector('p'); if (p) p.insertAdjacentHTML('beforeend', '<br>' + lines + (lootT ? '<br>' + lootT : '')); }
  else if (lines || lootT) { const h = document.querySelector('.xexp .xtrack'); if (h) h.insertAdjacentHTML('afterend', `<div class="xwon">${mg('check')}<span><b>${T('Thắng trận', 'Fight won')}</b> ${lines}</span>${lootT}</div>`); }
}

let ovEl = null;
function overlay(head, opts, cb, wide) {
  closeOv(); const el = ovEl = document.createElement('div'); el.className = 'mo-ov xov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="mo-box">${head}<div class="mo-cards ${wide || opts.length > 3 ? 'x4' : ''}">${opts.map((b, i) => `<button class="mo-card" data-i="${i}" ${b.off ? 'aria-disabled="true"' : ''} style="--d:${0.05 + i * 0.07}s">${mg(b.ic)}<b>${esc(L2(b.t))}</b><small>${esc(L2(b.d))}</small></button>`).join('')}</div></div>`;
  el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('keydown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => { const b = e.target.closest('.mo-card'); if (!b) return; e.stopPropagation(); sfx('buy'); const id = opts[+b.dataset.i].id; closeOv(); cb(id); });
  (document.getElementById('app') || document.body).appendChild(el); const f = el.querySelector('.mo-card'); if (f) f.focus({ preventScroll: true });
}
export function closeOv() { if (ovEl) { ovEl.remove(); ovEl = null; } }

function css() {
  if (document.getElementById('exp-css')) return; const s = document.createElement('style'); s.id = 'exp-css';
  s.textContent = `
.xtrack{display:flex;align-items:center;gap:4px;margin:4px 0 12px;flex-wrap:wrap}.xpip{font-style:normal;width:30px;height:30px;display:grid;place-items:center;border:1px solid var(--line2);border-radius:50%;font:600 .74rem/1 var(--serif);color:var(--dim);background:rgba(10,9,8,.5)}
.xpip .mg{width:14px;height:14px}.xpip.done{border-color:var(--gold-d);color:var(--gold);background:rgba(200,184,147,.1)}.xpip.cur{border-color:var(--gold);background:var(--gold);color:#1a1208;box-shadow:0 0 0 3px rgba(200,184,147,.2)}.xpip.boss{border-color:rgba(191,79,55,.7);color:#e0a088}.xpip.boss.cur{background:#bf4f37;color:#fff}
.xsep{width:12px;height:1px;background:var(--line2)}
.xstat{display:grid;grid-template-columns:1.6fr repeat(3,minmax(0,1fr));gap:8px;margin-bottom:6px}.xstat>div{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);background:rgba(255,250,240,.03);border-radius:2px}
.xhp small,.xcur small{font-size:.62rem;letter-spacing:.16em;text-transform:uppercase;color:var(--mut);font-weight:800}.xhp b{font-size:1rem;min-width:44px;text-align:right}.xbar{flex:1;height:8px;background:rgba(236,230,218,.1);border-radius:4px;overflow:hidden}.xbar i{display:block;height:100%;background:linear-gradient(90deg,#8c2a22,#d4573f)}
.xcur span{display:grid}.xcur b{font-size:1.05rem}.xcur .mg{width:22px;height:22px;color:var(--gold)}
.xopts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.xnode{display:grid;justify-items:start;align-content:start;gap:6px;min-height:150px;padding:16px;text-align:left;border:1px solid var(--line);border-top:2px solid var(--gold-d);background:linear-gradient(180deg,#221e19,#14110e);border-radius:2px;animation:moUp .35s var(--ease) both;animation-delay:var(--d);transition:border-color .15s,transform .15s var(--ease)}
.xnh{display:flex;align-items:center;gap:10px}.xfoe{display:flex;align-items:center;gap:10px;width:100%;padding:6px 8px;background:rgba(10,9,8,.5);border:1px solid var(--line)}.xfoe img{width:64px;height:32px;object-fit:contain;flex:none}.xfoe span{display:grid;min-width:0}.xfoe b{font:700 .86rem system-ui,sans-serif!important}.xfoe small{font-size:.72rem!important}
.xnode:hover,.xnode:focus-visible{border-color:var(--gold);transform:translateY(-3px)}.xnode .mg{width:34px;height:34px;color:var(--gold)}.xnode b{font:600 1.2rem var(--serif)}.xnode small{color:var(--mut);font-size:.84rem;line-height:1.45}.xnode em{font-style:normal;font-size:.72rem;letter-spacing:.06em;color:#e0a088}
.xnode.k-elite,.xnode.k-boss{border-top-color:#bf4f37;background:linear-gradient(180deg,rgba(110,30,22,.45),#14110e)}.xnode.k-elite .mg,.xnode.k-boss .mg{color:#e0a088}.xnode.k-rest .mg{color:#b9cf9a}.xnode.k-shop .mg{color:var(--gold2)}.xnode.k-shrine .mg{color:#b8a8f0}
.xrels{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px}.xrel{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border:1px solid var(--line);background:rgba(255,250,240,.03);border-radius:2px}.xrel .mg{color:var(--gold);width:20px;height:20px;margin-top:2px}.xrel span{display:grid;gap:1px}.xrel b{font-size:.84rem}.xrel small{font-size:.74rem;color:var(--mut);line-height:1.35}
.xhero{display:grid;grid-template-columns:1fr auto;gap:18px;align-items:center;padding:18px;border:1px solid var(--line);border-radius:2px;background:radial-gradient(110% 90% at 100% 0%,rgba(168,65,44,.25),transparent 60%),linear-gradient(160deg,rgba(255,250,240,.04),rgba(12,11,10,.94))}
.xrec{display:grid;grid-template-columns:repeat(3,auto);gap:8px}.xrec div{display:grid;justify-items:center;padding:10px 14px;border:1px solid var(--line);background:rgba(10,9,8,.5);min-width:86px}.xrec b{font:600 1.4rem var(--serif);color:var(--gold2)}.xrec small{font-size:.68rem;color:var(--mut);text-align:center}
.xheat{margin-top:8px}.xwon{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 10px;padding:8px 12px;border:1px solid rgba(185,207,154,.35);background:rgba(185,207,154,.07);border-radius:2px;font-size:.86rem}.xwon .mg{color:#b9cf9a}
.xloot{display:inline-block;margin:2px 4px;padding:3px 8px;border:1px solid var(--c);color:var(--c);font-size:.78rem;font-weight:700;border-radius:2px;background:color-mix(in srgb,var(--c) 10%,transparent)}
.mo-ov.xov{background:radial-gradient(80% 70% at 50% 40%,rgba(10,9,8,.9),rgba(6,5,4,.97))}.mo-ov.xov{background:radial-gradient(80% 70% at 50% 40%,rgba(10,9,8,.9),rgba(6,5,4,.97))}.mo-cards.x4{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.mo-card[aria-disabled="true"]{opacity:.45}
html:not(.phl) .modes:has(.xh)>.mode.hero{grid-column:span 1}html:not(.phl) .hsec:has(>:nth-child(7)){grid-template-columns:repeat(4,minmax(0,1fr))}html:not(.phl) .hsec:has(>:nth-child(7)) .btn{letter-spacing:.08em;padding:0 8px}.mode.hero.xh{border-color:rgba(200,184,147,.4);background:linear-gradient(90deg,rgba(120,96,60,.28),rgba(12,11,10,.6) 70%);box-shadow:inset 2px 0 0 var(--gold)}
/* đợt 20: thẻ lối đi có màu theo loại (giao đấu thép ngà · tinh anh/trùm đỏ than · nghỉ xanh lá · thương nhân vàng · miếu tím), quầng sáng góc + biểu tượng chìm lớn */
.xnode{--k:#c8b893;position:relative;overflow:hidden;background:radial-gradient(120% 90% at 0% 0%,color-mix(in srgb,var(--k) 16%,transparent),transparent 60%),linear-gradient(180deg,#221e19,#14110e);border-top-color:color-mix(in srgb,var(--k) 70%,transparent);box-shadow:inset 0 1px 0 rgba(255,250,240,.05),0 6px 18px rgba(0,0,0,.3)}
.xnode.k-elite,.xnode.k-boss{--k:#d4573f}.xnode.k-rest{--k:#9fc48a}.xnode.k-shop{--k:#e2c16e}.xnode.k-shrine{--k:#a894ec}
.xnode.k-elite,.xnode.k-boss{background:radial-gradient(120% 90% at 0% 0%,rgba(190,60,40,.3),transparent 60%),linear-gradient(180deg,rgba(80,22,16,.6),#14110e)}
.xnode>.xnh .mg{filter:drop-shadow(0 0 8px color-mix(in srgb,var(--k) 55%,transparent))}
.xnode:hover,.xnode:focus-visible{border-color:color-mix(in srgb,var(--k) 75%,transparent);box-shadow:inset 0 1px 0 rgba(255,250,240,.07),0 10px 26px rgba(0,0,0,.4),0 0 0 1px color-mix(in srgb,var(--k) 30%,transparent)}
.xnode>.mth{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.3;pointer-events:none;-webkit-mask-image:linear-gradient(200deg,#000,transparent 75%);mask-image:linear-gradient(200deg,#000,transparent 75%)}.xnode>.mth.in{animation:mthFade .5s var(--ease) both}.xnode>:not(.mth){position:relative}
.xpip.cur{box-shadow:0 0 0 3px rgba(200,184,147,.2),0 0 14px rgba(200,184,147,.45)}.xpip.boss.cur{box-shadow:0 0 0 3px rgba(191,79,55,.25),0 0 14px rgba(212,87,63,.5)}
.xbar i{box-shadow:0 0 8px rgba(212,87,63,.55)}
@container vp (max-width:760px){.xstat{grid-template-columns:1fr 1fr}.xhp{grid-column:1/-1}.xhero{grid-template-columns:1fr}.xnode{min-height:0}}
@container vp (max-height:500px){.xnode{min-height:0;padding:12px}.xnode .mg{width:26px;height:26px}.xpip{width:26px;height:26px}}
`;
  document.head.appendChild(s);
}
