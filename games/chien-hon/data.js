// Chiến Hồn – dữ liệu: đòn đánh, vũ khí, chiêu thức, giáp, bản đồ, vùng phiêu lưu, chiến dịch.
// Tên và thiết kế đều của riêng game; chiêu thức theo các kiểu chiêu quen thuộc của thể loại đối kháng.

// Đòn cận chiến cơ bản (giây ở tốc độ 1). a: khung gây sát thương · hb: [x, y trên, hệ số tầm với, cao] · kb: đẩy [ngang, dọc]
import { expand } from './gen.js';
import { XW_VIS } from './xdata.js';
export { ELEMS, ELEM } from './gen.js';
export const MOVES = {
  jab:      { dur: 0.24, a: [0.07, 0.13], hb: [0, -100, 1, 34], dmg: 0.8, kb: [110, 0], stun: 0.24, pose: 'punch', lunge: 60, lvl: 'high' },
  jab2:     { dur: 0.24, a: [0.07, 0.13], hb: [0, -100, 1, 34], dmg: 0.85, kb: [120, 0], stun: 0.24, pose: 'punch2', lunge: 60, lvl: 'high' },
  kick:     { dur: 0.34, a: [0.11, 0.19], hb: [0, -70, 1.1, 40], dmg: 1.05, kb: [240, -40], stun: 0.32, pose: 'kick', lunge: 90, lvl: 'mid' },
  slash:    { dur: 0.32, a: [0.09, 0.17], hb: [-10, -135, 1, 110], dmg: 1, kb: [140, -10], stun: 0.3, pose: 'slashDown', lunge: 70, lvl: 'mid' },
  slash2:   { dur: 0.32, a: [0.09, 0.17], hb: [-10, -135, 1, 110], dmg: 1.05, kb: [150, -10], stun: 0.3, pose: 'slashUp', lunge: 70, lvl: 'mid' },
  thrust:   { dur: 0.4, a: [0.14, 0.22], hb: [0, -100, 1.25, 30], dmg: 1.25, kb: [230, -20], stun: 0.36, pose: 'thrust', lunge: 220, lvl: 'mid' },
  rapid:    { dur: 0.22, a: [0.05, 0.12], hb: [0, -100, 1.2, 30], dmg: 0.7, kb: [90, 0], stun: 0.22, pose: 'thrust', lunge: 90, lvl: 'mid' },
  spin:     { dur: 0.5, a: [0.14, 0.32], hb: [-1, -125, 1, 100], dmg: 1.35, kb: [260, -160], stun: 0.42, pose: 'spin', lunge: 120, multi: 2, lvl: 'high' },
  saw:      { dur: 0.55, a: [0.1, 0.45], hb: [0, -110, 1, 60], dmg: 1.6, kb: [120, -10], stun: 0.3, pose: 'thrust', lunge: 40, multi: 6, lvl: 'mid' },
  lash:     { dur: 0.42, a: [0.16, 0.24], hb: [10, -110, 1, 40], dmg: 1.1, kb: [200, -60], stun: 0.34, pose: 'lash', lunge: 30, lvl: 'mid' },
  uppercut: { dur: 0.48, a: [0.14, 0.22], hb: [0, -150, 0.9, 120], dmg: 1.4, kb: [90, -640], stun: 0.6, pose: 'uppercut', lunge: 80, launch: true, lvl: 'mid', nocancel: 1, gd: 1.8 },
  smash:    { dur: 0.62, a: [0.27, 0.35], hb: [0, -160, 1.15, 170], dmg: 2, kb: [420, -260], stun: 0.6, pose: 'smash', lunge: 90, down: true, shake: 8, lvl: 'mid', oh: 1 },
  air:      { dur: 0.34, a: [0.06, 0.2], hb: [-10, -120, 1, 130], dmg: 0.95, kb: [160, 120], stun: 0.32, pose: 'airSlash', lvl: 'mid', oh: 1 },
  dive:     { dur: 0.5, a: [0.08, 0.5], hb: [-20, -60, 1, 80], dmg: 1.5, kb: [260, -200], stun: 0.5, pose: 'dive', down: true, dive: true, lvl: 'mid', oh: 1 },
  bash:     { dur: 0.4, a: [0.12, 0.2], hb: [0, -80, 0.8, 40], dmg: 0.9, kb: [330, -60], stun: 0.45, pose: 'kick', lunge: 100, lvl: 'mid' },
  bite:     { dur: 0.38, a: [0.14, 0.24], hb: [0, -60, 1, 50], dmg: 1, kb: [200, -80], stun: 0.3, pose: 'bite', lunge: 280, lvl: 'mid' },
  lungeAtk: { dur: 0.52, a: [0.17, 0.25], hb: [0, -105, 1.2, 40], dmg: 1.3, kb: [300, -60], stun: 0.42, pose: 'thrust', lunge: 300, lvl: 'mid' },
  backSlash:{ dur: 0.44, a: [0.12, 0.2], hb: [-10, -130, 1, 100], dmg: 0.9, kb: [200, -40], stun: 0.3, pose: 'slashUp', lunge: -230, back: true, lvl: 'mid' },
  sweep:    { dur: 0.52, a: [0.16, 0.25], hb: [0, -45, 1.15, 45], dmg: 0.85, kb: [140, -260], stun: 0.5, pose: 'sweep', lunge: 50, down: true, lvl: 'low', duck: 1 },
  slam:     { dur: 0.7, a: [0.32, 0.4], hb: [-1, -120, 1, 140], dmg: 1.8, kb: [380, -300], stun: 0.6, pose: 'smash', lunge: 0, down: true, shake: 9, lvl: 'mid', oh: 1 },
  // ---- đòn trên không ----
  // đòn nặng trên không (vũ khí thường): vung hết tầm bổ xuống, đập kẻ đang bay xuống đất (spike), người dưới đất bị khựng
  airHvy:   { dur: 0.46, a: [0.13, 0.23], hb: [-10, -115, 1, 150], dmg: 1.2, kb: [150, 620], stun: 0.45, pose: 'airSlash', big: 1, hv: 1, spike: true, lvl: 'mid', oh: 1 },
  // bổ nhào (vũ khí nặng): lao thẳng xuống, chạm đất tạo sóng chấn phá thủ
  plunge:   { dur: 0.6, a: [0.1, 0.6], hb: [-20, -70, 1, 100], dmg: 1.0, kb: [300, -240], stun: 0.55, pose: 'smash', down: true, dive: true, plunge: true, big: 1, hv: 1, lvl: 'mid', oh: 1 },
  // ---- đòn riêng theo nhóm vũ khí (sp: chỉ ra bằng phím đòn nặng) ----
  // đao: gồng đủ lực rồi thả → bạt đao lướt qua đối thủ, cực nhanh, không đỡ được, thu đao rất lâu
  iai:      { dur: 0.66, a: [0.07, 0.15], hb: [-40, -125, 1.15, 95], dmg: 2.6, kb: [240, -80], stun: 0.6, pose: 'spin', lunge: 640, lungeT: 1, thru: 1, big: 1, hv: 1, sp: 'katana', shake: 8, lvl: 'mid' },
  // giáo: lùi nửa bước rồi đâm thẳng tay, tầm với rất xa – giữ khoảng cách
  poke:     { dur: 0.5, a: [0.17, 0.25], hb: [0, -105, 1.42, 30], dmg: 1.0, kb: [330, -40], stun: 0.34, pose: 'thrust', lunge: -210, back: true, sp: 'spear', lvl: 'mid' },
  // vũ khí nặng: lao tới bổ thẳng – phá thủ cực mạnh, xuyên một phần sát thương qua thế đỡ
  crush:    { dur: 0.76, a: [0.33, 0.41], hb: [0, -170, 1.1, 175], dmg: 1.85, kb: [380, -240], stun: 0.6, pose: 'smash', lunge: 170, down: true, shake: 10, big: 1, hv: 1, gd: 4.5, chip: 0.3, sp: 'heavy', lvl: 'mid', oh: 1 },
  // dao găm: giật lùi né rồi bật tới đâm thốc
  backstab: { dur: 0.48, a: [0.21, 0.27], hb: [0, -100, 1.2, 30], dmg: 1.4, kb: [220, -30], stun: 0.4, pose: 'thrust', lunge: 620, pre: -420, hv: 1, sp: 'dagger', lvl: 'mid' },
  // tay không: túm cổ áo (không đỡ được, nhưng thua đòn đánh đang ra) → lên gối → quật ngã
  grab:     { dur: 0.56, a: [0.1, 0.17], hb: [0, -125, 0.95, 80], dmg: 0.6, kb: [40, 0], stun: 0.5, pose: 'punch2', lunge: 170, grab: true, sp: 'fist', lvl: 'mid' },
  // khiên: húc khiên – đầu đòn gạt được đòn cận chiến đánh tới (như đỡ đúng lúc), rồi húc phá thủ
  shBash:   { dur: 0.52, a: [0.15, 0.23], hb: [0, -125, 0.85, 95], dmg: 0.85, kb: [380, -60], stun: 0.55, pose: 'kick', lunge: 90, parryW: 0.15, gd: 3, sp: 'shield', lvl: 'mid' },
  // ---- bộ đòn theo hướng (xem MOVESET): lvl = tầm đòn high/mid/low · oh = đòn bổ từ trên (ngồi đỡ không chặn) · duck = người ra đòn hạ thấp (lách qua đòn cao)
  // leg = đòn chân (tầm chân, tốc độ/sát thương theo nhóm vũ khí kspd/kdmg) · rise = bật người lên (chống trên không) · push = đẩy lùi mạnh · fin = đòn kết chuỗi
// nocancel = không huỷ phần thu đòn bằng di chuyển (đòn quét ngã, đòn hất, đòn kết, đá xoay: bị đỡ/đánh hụt là hở đòn) · gd = hệ số phá thủ khi bị đỡ
  stepCut:  { dur: 0.5, a: [0.19, 0.27], hb: [-10, -150, 1.05, 140], dmg: 1.15, kb: [200, -40], stun: 0.38, pose: 'slashDown', lunge: 170, lvl: 'mid', oh: 1 },
  cleave:   { dur: 0.74, a: [0.31, 0.39], hb: [0, -165, 1.1, 170], dmg: 1.55, kb: [300, -120], stun: 0.5, pose: 'smash', lunge: 150, lvl: 'mid', oh: 1, hv: 1, gd: 1.5, shake: 6 },
  elbow:    { dur: 0.4, a: [0.12, 0.18], hb: [0, -125, 1, 50], dmg: 0.95, kb: [200, -20], stun: 0.34, pose: 'punch2', lunge: 170, lvl: 'mid', gd: 1.6 },
  backFist: { dur: 0.44, a: [0.12, 0.19], hb: [-10, -145, 1.1, 50], dmg: 0.95, kb: [220, -40], stun: 0.32, pose: 'punch', lunge: -200, back: true, lvl: 'high' },
  dashPunch:{ dur: 0.54, a: [0.15, 0.23], hb: [0, -118, 1.2, 40], dmg: 1.2, kb: [320, -60], stun: 0.4, pose: 'punch2', lunge: 300, lvl: 'mid' },
  lowSlash: { dur: 0.42, a: [0.12, 0.19], hb: [0, -52, 1.05, 50], dmg: 0.8, kb: [110, 0], stun: 0.32, pose: 'sweep', lunge: 40, lvl: 'low', duck: 1 },
  lowJab:   { dur: 0.3, a: [0.08, 0.14], hb: [0, -60, 1.05, 40], dmg: 0.7, kb: [90, 0], stun: 0.28, pose: 'punch', lunge: 50, lvl: 'low', duck: 1 },
  lowThrust:{ dur: 0.46, a: [0.15, 0.22], hb: [0, -55, 1.3, 30], dmg: 0.85, kb: [180, 0], stun: 0.32, pose: 'thrust', lunge: 60, lvl: 'low', duck: 1 },
  crack:    { dur: 0.56, a: [0.22, 0.29], hb: [10, -175, 1.05, 150], dmg: 1.15, kb: [180, -30], stun: 0.38, pose: 'lash', lunge: 60, lvl: 'mid', oh: 1 },
  lowLash:  { dur: 0.46, a: [0.16, 0.24], hb: [10, -42, 1, 34], dmg: 0.8, kb: [140, 0], stun: 0.3, pose: 'lash', lunge: 20, lvl: 'low', duck: 1 },
  reap:     { dur: 0.7, a: [0.26, 0.35], hb: [0, -50, 1.15, 50], dmg: 1.1, kb: [160, -280], stun: 0.5, pose: 'sweep', lunge: 60, lvl: 'low', duck: 1, down: true, hv: 1, nocancel: 1 },
  rise:     { dur: 0.56, a: [0.1, 0.21], hb: [-10, -205, 0.85, 185], dmg: 1.05, kb: [80, -560], stun: 0.5, pose: 'uppercut', lunge: 40, launch: true, rise: 1, lvl: 'mid', hv: 1 },
  // đòn chân (phím ĐÁ)
  fKick:    { dur: 0.34, a: [0.11, 0.18], hb: [0, -95, 1.05, 45], dmg: 0.95, kb: [230, -30], stun: 0.32, pose: 'kick', lunge: 80, leg: 1, lvl: 'mid' },
  rhKick:   { dur: 0.42, a: [0.14, 0.22], hb: [0, -140, 1.1, 48], dmg: 1.15, kb: [300, -60], stun: 0.36, pose: 'kick', lunge: 70, leg: 1, lvl: 'high' },
  heelFin:  { dur: 0.56, a: [0.18, 0.27], hb: [0, -130, 1.15, 75], dmg: 1.45, kb: [520, -200], stun: 0.5, pose: 'kick', lunge: 110, leg: 1, fin: 1, big: 1, lvl: 'mid', shake: 6, gd: 1.3, nocancel: 1 },
  pushKick: { dur: 0.28, a: [0.12, 0.17], hb: [0, -105, 1.2, 50], dmg: 0.55, kb: [720, -30], stun: 0.26, pose: 'kick', lunge: 80, leg: 1, push: 1, gd: 1.8, lvl: 'mid' },
  spinKick: { dur: 0.5, a: [0.18, 0.26], hb: [-10, -140, 1.2, 50], dmg: 1.3, kb: [380, -120], stun: 0.42, pose: 'kick', lunge: 60, leg: 1, lvl: 'high', hv: 1, nocancel: 1 },
  lowKick:  { dur: 0.52, a: [0.16, 0.24], hb: [0, -40, 1.2, 40], dmg: 0.8, kb: [120, -260], stun: 0.5, pose: 'sweep', lunge: 50, leg: 1, duck: 1, down: true, lvl: 'low', nocancel: 1 },
  riseKick: { dur: 0.55, a: [0.11, 0.21], hb: [-10, -195, 1.05, 175], dmg: 1.0, kb: [60, -600], stun: 0.5, pose: 'kick', lunge: 30, leg: 1, launch: true, rise: 1, lvl: 'mid', hv: 1 },
  flyKick:  { dur: 0.4, a: [0.08, 0.26], hb: [0, -100, 1.3, 75], dmg: 1.05, kb: [320, 80], stun: 0.36, pose: 'kick', leg: 1, lvl: 'mid', oh: 1, fly: 380 },
  slide:    { dur: 0.6, a: [0.1, 0.32], hb: [0, -36, 1.25, 36], dmg: 0.8, kb: [140, -300], stun: 0.5, pose: 'sweep', lunge: 300, lungeT: 1, leg: 1, duck: 1, down: true, lvl: 'low', nocancel: 1 },
  // ném hụt (đối thủ đang ra đòn / trên không / bất tử): khựng tay, hở đòn
  grabMiss: { dur: 0.5, a: [0.1, 0.12], hb: [0, 0, 0, 0], dmg: 0, kb: [0, 0], stun: 0, pose: 'punch2', nohit: true, nocancel: true, lvl: 'mid' }
};
// Nhóm đòn riêng của vũ khí (theo mẫu gốc tpl). Hàm dùng chung cho logic và giao diện/AI.
const WCLS = { fist: 'fist', gaunt: 'fist', tonfa: 'fist', nunchaku: 'fist', claws: 'dagger', katar: 'dagger', dagger: 'dagger', twin: 'dagger', sword: 'katana', katana: 'katana', energy: 'katana',
  rapier: 'spear', spear: 'spear', staff: 'spear', trident: 'spear', halberd: 'spear', scythe: 'spear', great: 'heavy', cleaver: 'heavy', sawblade: 'heavy', axe: 'heavy', hammer: 'heavy', mace: 'heavy', bat: 'heavy', anchor: 'heavy', pan: 'heavy', sshield: 'shield', fan: 'shield' };
export function weaponClass(w) { if (!w || w.kind === 'gun') return null; return WCLS[w.tpl || w.base || w.id] || null; }

// Bộ đòn theo hướng: phím ĐÁNH (vũ khí) và phím ĐÁ, mỗi phím 7 hướng: n (đứng yên – chuỗi), fwd (tới), back (lùi),
// down (ngồi/giữ đỡ), up (giữ lên – chống trên không), air (trên không), run (đang chạy). kick.fin = đòn kết sau ≥2 nhát vũ khí.
// kspd/kdmg: tốc độ / sát thương đòn chân theo nhóm vũ khí. Nhóm ghi đè lên bộ mặc định '_'. atk.n luôn là w.chain của từng vũ khí.
export const MOVESET = {
  _:      { atk: { fwd: 'stepCut', back: 'backSlash', down: 'lowSlash', up: 'rise', air: 'air', run: 'lungeAtk' },
            kick: { n: ['fKick', 'rhKick'], fwd: 'pushKick', back: 'spinKick', down: 'lowKick', up: 'riseKick', air: 'flyKick', run: 'slide', fin: 'heelFin' }, kspd: 1, kdmg: 1 },
  fist:   { atk: { fwd: 'elbow', back: 'backFist', down: 'lowJab', up: 'uppercut', run: 'dashPunch' }, kick: { n: ['fKick', 'rhKick', 'spinKick'] }, kspd: 1.15, kdmg: 1.1 },
  dagger: { kspd: 1.1 },
  katana: {},
  spear:  { atk: { fwd: 'lungeAtk', down: 'lowThrust' }, kspd: 0.95 },
  heavy:  { atk: { fwd: 'cleave', down: 'reap' }, kick: { n: ['fKick', 'pushKick'] }, kspd: 0.85, kdmg: 1.2 },
  shield: { atk: { fwd: 'bash' }, kspd: 0.95 },
  whip:   { atk: { fwd: 'crack', down: 'lowLash' }, kspd: 1.05, kdmg: 0.9 },
  gun:    { kick: { n: ['fKick', 'pushKick'], fin: null }, kdmg: 0.9 }
};
const MSC = {}, MSX = { whip: 'whip', kusari: 'whip' }; // roi/xích: chỉ dùng cho bộ đòn (không có đòn riêng phím nặng)
// bộ đòn đã gộp của vũ khí (nhóm null = mặc định)
export function moveSet(w) {
  const c = !w ? '_' : w.kind === 'gun' ? 'gun' : weaponClass(w) || MSX[w.tpl || w.base || w.id] || '_'; if (MSC[c]) return MSC[c];
  const D = MOVESET._, O = MOVESET[c] || {};
  return (MSC[c] = { cls: c, atk: { ...D.atk, ...(O.atk || {}) }, kick: { ...D.kick, ...(O.kick || {}) }, kspd: O.kspd || D.kspd, kdmg: O.kdmg || D.kdmg });
}

// Vùng (dùng cho cửa hàng phiêu lưu): 0 Làng Khởi Đầu · 1 Rừng Trúc · 2 Phố Đêm · 3 Đỉnh Tuyết · 4 Lò Dung Nham · 5 Thung Lũng Sấm · 6 Đảo Anh Đào · 7 Hư Không
// Vũ khí: reach tầm với, spd tốc độ, dmg hệ số sát thương, wt độ nặng, g nhóm phụ lục, r vùng bán, price giá vàng (0 = có sẵn)
const W = (id, vi, en, g, r, price, o) => ({ id, vi, en, g, r, price, kind: 'melee', reach: 80, spd: 1, dmg: 1, wt: 0.3, chain: ['slash', 'slash2', 'thrust'], heavy: 'smash', ...o });
const GUN = (id, vi, en, r, price, fire, o) => ({ id, vi, en, g: 'gun', r, price, kind: 'gun', reach: 60, spd: 1, dmg: 1, wt: 0.3, heavy: 'bash', fire, ...o });
export const WEAPONS = [
  // Võ tay
  W('fist', 'Tay Không', 'Bare Fists', 'hand', 0, 0, { reach: 52, spd: 1.25, dmg: 1.03, wt: 0, chain: ['jab', 'jab2', 'kick'], heavy: 'uppercut', draw: { t: 'none' }, d: 'Nhanh, combo đấm đá liên hoàn.', de: 'Fast punch-and-kick combos.' }),
  W('gaunt', 'Găng Sắt', 'Iron Gauntlets', 'hand', 1, 450, { reach: 56, spd: 1.2, dmg: 1.19, wt: 0.5, chain: ['jab', 'jab2', 'jab', 'uppercut'], heavy: 'smash', draw: { t: 'gaunt', c: '#8a93a8' }, d: 'Đấm nặng tay, đòn mạnh phá thủ tốt.', de: 'Heavy punches that crack guards.' }),
  W('claws', 'Móng Hổ', 'Tiger Claws', 'hand', 2, 650, { reach: 60, spd: 1.55, dmg: 0.74, wt: 0.1, chain: ['slash', 'slash2', 'slash', 'slash2', 'uppercut'], heavy: 'uppercut', draw: { t: 'claw', c: '#dfe6f2' }, d: 'Cào cực nhanh, chuỗi combo dài.', de: 'Lightning-fast swipes, long combos.' }),
  W('katar', 'Dao Tay Katar', 'Katar', 'hand', 4, 900, { reach: 66, spd: 1.35, dmg: 0.87, wt: 0.2, chain: ['rapid', 'rapid', 'thrust', 'uppercut'], heavy: 'uppercut', draw: { t: 'katar', c: '#e8ecf6' }, d: 'Đâm liên tục như mưa.', de: 'A flurry of stabs.' }),
  W('tonfa', 'Côn Tonfa', 'Tonfa', 'hand', 1, 380, { reach: 64, spd: 1.3, dmg: 0.93, wt: 0.2, chain: ['jab', 'jab2', 'kick', 'jab'], heavy: 'uppercut', block: 0.5, draw: { t: 'tonfa', c: '#6b4f3a' }, d: 'Đỡ đòn tốt hơn (giảm thêm 50% sát thương khi đỡ).', de: 'Better blocking (50% less chip damage).' }),
  // Kiếm và dao
  W('dagger', 'Dao Găm', 'Dagger', 'blade', 0, 0, { reach: 62, spd: 1.4, dmg: 0.76, wt: 0.1, chain: ['slash', 'slash2', 'thrust'], heavy: 'uppercut', draw: { t: 'blade', len: 34, w: 5, c: '#cfd6e6' } }),
  W('sword', 'Kiếm Thép', 'Steel Sword', 'blade', 0, 0, { reach: 88, spd: 1.05, dmg: 0.94, wt: 0.3, draw: { t: 'blade', len: 70, w: 6, c: '#dfe6f2', guard: 1 }, d: 'Cân bằng, dễ dùng.', de: 'Balanced and easy to use.' }),
  W('katana', 'Đao Nguyệt', 'Moon Blade', 'blade', 1, 400, { reach: 96, spd: 1.2, dmg: 0.76, wt: 0.3, chain: ['slash', 'slash2', 'spin'], heavy: 'uppercut', draw: { t: 'blade', len: 80, w: 4.5, c: '#eef2fa', curve: 1, guard: 1 } }),
  W('rapier', 'Kiếm Liễu', 'Rapier', 'blade', 2, 550, { reach: 104, spd: 1.35, dmg: 0.88, wt: 0.1, chain: ['rapid', 'rapid', 'rapid', 'thrust'], heavy: 'thrust', draw: { t: 'blade', len: 84, w: 2.5, c: '#f2f4fa', guard: 2 }, d: 'Đâm xa và nhanh.', de: 'Long, quick thrusts.' }),
  W('great', 'Đại Kiếm', 'Greatsword', 'blade', 3, 800, { reach: 120, spd: 0.78, dmg: 1.0, wt: 0.9, chain: ['slash', 'slash2'], draw: { t: 'blade', len: 106, w: 13, c: '#c9d0de', guard: 1 } }),
  W('twin', 'Song Đao', 'Twin Blades', 'blade', 2, 700, { reach: 70, spd: 1.55, dmg: 0.72, wt: 0.2, chain: ['slash', 'slash2', 'slash', 'slash2', 'spin'], heavy: 'uppercut', draw: { t: 'blade', len: 48, w: 5, c: '#e8ecf6', twin: 1 } }),
  W('cleaver', 'Đao Phay Đồ Tể', 'Butcher Cleaver', 'blade', 4, 750, { reach: 84, spd: 0.95, dmg: 0.98, wt: 0.6, chain: ['slash', 'slash2', 'smash'], draw: { t: 'cleaver', len: 60, w: 22, c: '#b8bfcc' } }),
  W('energy', 'Kiếm Quang Tử', 'Photon Saber', 'blade', 7, 1600, { reach: 100, spd: 1.25, dmg: 0.68, wt: 0.1, chain: ['slash', 'slash2', 'spin', 'thrust'], heavy: 'uppercut', draw: { t: 'saber', len: 86, w: 6, c: '#5ad8ff' }, d: 'Lưỡi năng lượng: nhẹ mà sắc.', de: 'A blade of light: light yet deadly.' }),
  W('sawblade', 'Kiếm Cưa Máy', 'Chainsaw Blade', 'blade', 4, 1200, { reach: 86, spd: 0.9, dmg: 1.15, wt: 0.7, chain: ['saw', 'slash'], heavy: 'smash', draw: { t: 'saw', len: 70, w: 16, c: '#f29c3c' }, d: 'Nghiến liên tục nhiều nhát.', de: 'Grinds through foes with many hits.' }),
  // Vũ khí cán dài
  W('spear', 'Giáo Dài', 'Long Spear', 'pole', 1, 420, { reach: 138, spd: 1, dmg: 0.64, wt: 0.4, chain: ['thrust', 'thrust', 'spin'], draw: { t: 'pole', len: 130, w: 4, c: '#8a6440', tip: 'spear' } }),
  W('staff', 'Gậy Như Ý', 'Bo Staff', 'pole', 0, 300, { reach: 116, spd: 1.15, dmg: 0.57, wt: 0.3, chain: ['thrust', 'slash', 'spin'], heavy: 'uppercut', draw: { t: 'pole', len: 122, w: 5, c: '#b8862f', both: 1 } }),
  W('trident', 'Đinh Ba', 'Trident', 'pole', 6, 900, { reach: 128, spd: 0.9, dmg: 0.8, wt: 0.5, chain: ['thrust', 'thrust', 'spin'], draw: { t: 'pole', len: 126, w: 4, c: '#5a8fb0', tip: 'trident' } }),
  W('halberd', 'Thanh Long Đao', 'Glaive', 'pole', 5, 1100, { reach: 140, spd: 0.85, dmg: 0.81, wt: 0.7, chain: ['slash', 'spin', 'thrust'], draw: { t: 'pole', len: 134, w: 5, c: '#3a5a3a', tip: 'glaive' } }),
  W('scythe', 'Lưỡi Hái', 'Scythe', 'pole', 7, 1000, { reach: 126, spd: 0.9, dmg: 0.77, wt: 0.6, chain: ['slash', 'spin', 'spin'], heavy: 'uppercut', draw: { t: 'pole', len: 112, w: 4, c: '#3d3560', tip: 'scythe' } }),
  W('kusari', 'Liềm Xích', 'Chain Sickle', 'pole', 2, 750, { reach: 170, spd: 0.9, dmg: 0.66, wt: 0.3, chain: ['lash', 'lash', 'spin'], heavy: 'uppercut', draw: { t: 'whip', len: 40, c: '#8a93a8', tip: 'sickle' }, d: 'Quăng xích tầm cực xa.', de: 'Swings a chain at extreme range.' }),
  W('whip', 'Roi Gai', 'Thorn Whip', 'pole', 6, 600, { reach: 180, spd: 1.05, dmg: 0.54, wt: 0.1, chain: ['lash', 'lash', 'lash'], heavy: 'uppercut', draw: { t: 'whip', len: 40, c: '#5fb47a' } }),
  // Vũ khí nặng
  W('axe', 'Rìu Chiến', 'War Axe', 'heavy', 1, 500, { reach: 90, spd: 0.92, dmg: 1.07, wt: 0.7, chain: ['slash', 'slash2', 'smash'], draw: { t: 'pole', len: 72, w: 5, c: '#6b4f3a', tip: 'axe' } }),
  W('hammer', 'Búa Tạ', 'Warhammer', 'heavy', 3, 900, { reach: 100, spd: 0.62, dmg: 2, wt: 1, chain: ['smash', 'slash2'], draw: { t: 'pole', len: 88, w: 6, c: '#5a5470', tip: 'hammer' } }),
  W('mace', 'Chùy Gai', 'Spiked Mace', 'heavy', 4, 700, { reach: 82, spd: 0.95, dmg: 1.05, wt: 0.7, chain: ['slash', 'slash2', 'smash'], draw: { t: 'pole', len: 62, w: 5, c: '#5a4636', tip: 'mace' } }),
  W('bat', 'Gậy Bóng Chày', 'Baseball Bat', 'heavy', 2, 250, { reach: 86, spd: 1.05, dmg: 1.11, wt: 0.4, chain: ['slash', 'slash2', 'smash'], draw: { t: 'bat', len: 76, c: '#d8b07a' }, d: 'Đánh bay đối thủ cực xa.', de: 'Sends foes flying.' }),
  W('anchor', 'Mỏ Neo', 'Ship Anchor', 'heavy', 6, 1300, { reach: 112, spd: 0.56, dmg: 2.53, wt: 1, chain: ['smash', 'smash'], draw: { t: 'pole', len: 90, w: 7, c: '#4a5070', tip: 'anchor' } }),
  W('pan', 'Chảo Gang', 'Iron Pan', 'heavy', 0, 120, { reach: 70, spd: 1.1, dmg: 1.23, wt: 0.4, chain: ['slash', 'slash2', 'smash'], block: 0.4, draw: { t: 'pan', len: 40, c: '#3a3a44' }, d: 'Vũ khí của đầu bếp, đỡ đòn tốt.', de: 'A cook\'s weapon that blocks well.' }),
  // Khiên
  W('sshield', 'Kiếm Và Khiên', 'Sword & Shield', 'shield', 3, 850, { reach: 80, spd: 1, dmg: 0.88, wt: 0.6, chain: ['slash', 'slash2', 'bash'], block: 0.8, draw: { t: 'blade', len: 62, w: 6, c: '#dfe6f2', guard: 1, shield: 1 }, d: 'Khiên giúp đỡ gần như mọi sát thương, khó bị phá thủ.', de: 'The shield soaks almost all damage and resists guard breaks.' }),
  W('fan', 'Quạt Chiến', 'War Fan', 'shield', 6, 800, { reach: 78, spd: 1.3, dmg: 0.79, wt: 0.1, chain: ['slash', 'slash2', 'spin'], heavy: 'uppercut', block: 0.5, draw: { t: 'fan', c: '#e8536f' } }),
  W('nunchaku', 'Côn Nhị Khúc', 'Nunchaku', 'hand', 1, 450, { reach: 74, spd: 1.5, dmg: 0.71, wt: 0.1, chain: ['slash', 'slash2', 'slash', 'spin'], heavy: 'uppercut', draw: { t: 'chain', len: 30, w: 6, c: '#c97a3a' } }),
  // Súng và vũ khí phóng
  GUN('pistol', 'Súng Lục', 'Pistol', 0, 0, { rate: 0.3, dmg: 59, spd: 1500, n: 1, spread: 0.02, mag: 12, reload: 1.1, p: 'bullet', life: 0.7 }, { wt: 0.1, draw: { t: 'gun', len: 26, c: '#4a4560' } }),
  GUN('revolver', 'Súng Ổ Quay', 'Revolver', 2, 500, { rate: 0.7, dmg: 66, spd: 1700, n: 1, spread: 0.01, mag: 6, reload: 1.5, p: 'bullet', life: 0.8, kb: 220 }, { wt: 0.2, draw: { t: 'gun', len: 32, c: '#8a6440' } }),
  GUN('duals', 'Song Súng', 'Dual Pistols', 2, 800, { rate: 0.16, dmg: 43, spd: 1500, n: 1, spread: 0.05, mag: 24, reload: 1.3, p: 'bullet', life: 0.65, alt: 1 }, { wt: 0.2, draw: { t: 'gun', len: 26, c: '#3a3d52', twin: 1 } }),
  GUN('shotgun', 'Súng Hoa Cải', 'Shotgun', 4, 700, { rate: 0.85, dmg: 27, spd: 1300, n: 7, spread: 0.22, mag: 5, reload: 1.6, p: 'pellet', life: 0.3, kb: 260 }, { wt: 0.5, draw: { t: 'gun', len: 46, c: '#5a4636', wide: 1 } }),
  GUN('rifle', 'Súng Bắn Tỉa', 'Sniper Rifle', 3, 950, { rate: 0.9, dmg: 73, spd: 2600, n: 1, spread: 0, mag: 4, reload: 1.7, p: 'rail', life: 0.6, pierce: 1, kb: 300 }, { wt: 0.6, draw: { t: 'gun', len: 64, c: '#3d4a3a', scope: 1 } }),
  GUN('smg', 'Tiểu Liên', 'SMG', 2, 750, { rate: 0.085, dmg: 25, spd: 1500, n: 1, spread: 0.09, mag: 32, reload: 1.4, p: 'bullet', life: 0.55 }, { wt: 0.3, draw: { t: 'gun', len: 36, c: '#3a3d52', mag: 1 } }),
  GUN('minigun', 'Súng Máy Xoay Nòng', 'Minigun', 5, 1500, { rate: 0.05, dmg: 16, spd: 1600, n: 1, spread: 0.12, mag: 120, reload: 2.4, p: 'bullet', life: 0.55, spin: 0.6 }, { wt: 1, draw: { t: 'gun', len: 56, c: '#4a5070', barrels: 1 }, d: 'Cần quay nòng chút trước khi xả đạn.', de: 'Needs a moment to spin up.' }),
  GUN('flamer', 'Súng Phun Lửa', 'Flamethrower', 4, 1100, { rate: 0.05, dmg: 10, spd: 620, n: 1, spread: 0.16, mag: 60, reload: 1.8, p: 'flame', life: 0.38, burn: 2 }, { wt: 0.6, draw: { t: 'gun', len: 44, c: '#7a3a2a', tank: 1 } }),
  GUN('grenade', 'Súng Phóng Lựu', 'Grenade Launcher', 5, 1200, { rate: 1.1, dmg: 115, spd: 760, n: 1, spread: 0, mag: 4, reload: 1.8, p: 'grenade', life: 1.4, grav: 1300, boom: 90, kb: 380, aimUp: 0.35 }, { wt: 0.6, draw: { t: 'gun', len: 44, c: '#4f6a3a', tube: 1 } }),
  GUN('bazooka', 'Pháo Vác Vai', 'Bazooka', 5, 1300, { rate: 1.5, dmg: 123, spd: 820, n: 1, spread: 0, mag: 1, reload: 1.6, p: 'rocket', life: 1.6, boom: 95, kb: 420 }, { wt: 0.9, draw: { t: 'gun', len: 62, c: '#4f6a3a', tube: 1 } }),
  GUN('tesla', 'Súng Sét', 'Tesla Gun', 5, 1400, { rate: 0.45, dmg: 33, spd: 0, n: 1, spread: 0, mag: 10, reload: 1.5, p: 'zap', range: 460, jumps: 2 }, { wt: 0.4, draw: { t: 'gun', len: 40, c: '#5a5470', coil: 1 }, d: 'Tia sét tự tìm mục tiêu và nhảy sang kẻ khác.', de: 'Lightning seeks targets and jumps between them.' }),
  GUN('freeze', 'Súng Băng', 'Freeze Ray', 3, 1000, { rate: 0.12, dmg: 25, spd: 900, n: 1, spread: 0.05, mag: 40, reload: 1.6, p: 'frost', life: 0.5, slow: 1.5 }, { wt: 0.3, draw: { t: 'gun', len: 40, c: '#7ab8ff', coil: 1 } }),
  GUN('plasma', 'Súng Plasma', 'Plasma Rifle', 7, 1700, { rate: 0.28, dmg: 59, spd: 1250, n: 1, spread: 0.02, mag: 16, reload: 1.4, p: 'plasma', life: 0.9, pierce: 1 }, { wt: 0.4, draw: { t: 'gun', len: 52, c: '#6c58bf', coil: 1 } }),
  GUN('bow', 'Cung Gió', 'Wind Bow', 1, 400, { rate: 0.8, dmg: 74, spd: 1150, n: 1, spread: 0.01, mag: 99, reload: 0, p: 'arrow', life: 1.2, grav: 520 }, { wt: 0.1, draw: { t: 'bow', len: 60, c: '#8a6440' } }),
  GUN('crossbow', 'Nỏ Liên Châu', 'Repeating Crossbow', 3, 750, { rate: 0.75, dmg: 70, spd: 1350, n: 1, spread: 0.02, mag: 8, reload: 1.4, p: 'arrow', life: 1, grav: 300 }, { wt: 0.3, draw: { t: 'xbow', len: 40, c: '#6b4f3a' } }),
  GUN('stars', 'Phi Tiêu Sao', 'Throwing Stars', 1, 450, { rate: 0.32, dmg: 20, spd: 1100, n: 3, spread: 0.1, mag: 99, reload: 0, p: 'star', life: 0.8 }, { wt: 0, draw: { t: 'none' } }),
  GUN('kunai', 'Phi Đao', 'Throwing Knives', 2, 500, { rate: 0.22, dmg: 48, spd: 1300, n: 1, spread: 0.03, mag: 99, reload: 0, p: 'kunai', life: 0.8 }, { wt: 0, draw: { t: 'none' } }),
  GUN('boomer', 'Boomerang', 'Boomerang', 6, 650, { rate: 1.3, dmg: 66, spd: 950, n: 1, spread: 0, mag: 99, reload: 0, p: 'boomerang', life: 1.4, pierce: 1, back: 1 }, { wt: 0.1, draw: { t: 'none' } }),
  GUN('bombs', 'Bom Ném', 'Hand Bombs', 4, 600, { rate: 0.6, dmg: 81, spd: 700, n: 1, spread: 0, mag: 99, reload: 0, p: 'bomb', life: 1.6, grav: 1500, boom: 85, kb: 360, aimUp: 0.55, fuse: 1 }, { wt: 0, draw: { t: 'none' } })
];
export const WGROUP = [['hand', 'Võ tay', 'Hand-to-hand'], ['blade', 'Kiếm & dao', 'Blades'], ['pole', 'Cán dài', 'Polearms'], ['heavy', 'Vũ khí nặng', 'Heavy'], ['shield', 'Khiên & quạt', 'Shields & fans'], ['gun', 'Súng & phóng', 'Guns & throwing']];

// Chiêu thức. t: kiểu · p: thông số · r vùng bán · g nhóm phụ lục (năng lượng, hỏa, lôi, phong, băng, thổ, hắc, kiếm, hỗ trợ, tối thượng)
const S = (id, vi, en, g, r, price, cost, cd, cast, c, icon, t, p, d, de) => ({ id, vi, en, g, r, price, cost, cd, cast, c, icon, t, p, d, de });
export const SKILLS = [
  // Năng lượng – khí công
  S('beam', 'Chưởng Khí Thần Sóng', 'Ki Wave Cannon', 'ki', 0, 0, 45, 7, 0.55, '#5ad8ff', '≋', 'beam', { dmg: 28, w: 46, dur: 0.95 }, 'Khum hai tay tụ khí rồi phóng luồng sóng năng lượng xuyên màn hình.', 'Cup your hands, gather ki and fire a screen-long energy wave.'),
  S('orb', 'Cầu Xoáy', 'Spiral Sphere', 'ki', 0, 0, 35, 6, 0.3, '#7ab8ff', '◉', 'dash', { dmg: 173, spd: 980, dur: 0.42, r: 26, kb: [760, -320], k: 'orb' }, 'Nén khí thành quả cầu xoáy trên lòng bàn tay rồi lao tới ấn thẳng vào đối thủ.', 'Compress energy into a spinning sphere in your palm and drive it into your foe.'),
  S('bigorb', 'Đại Cầu Xoáy', 'Giant Spiral Sphere', 'ki', 3, 900, 60, 12, 0.6, '#9fd0ff', '⬤', 'dash', { dmg: 269, spd: 820, dur: 0.5, r: 48, kb: [980, -420], k: 'orb', big: 1 }, 'Phiên bản khổng lồ của Cầu Xoáy, nổ tung khi chạm.', 'A huge Spiral Sphere that bursts on impact.'),
  S('ball', 'Nguyên Khí Đại Cầu', 'Spirit Gather Bomb', 'ki', 7, 2200, 90, 28, 0.85, '#9fe3ff', '☀', 'meteor', { dmg: 463, boom: 280, r: 80, k: 'spirit', fall: 1.4, kb: [800, -800] }, 'Giơ hai tay gom năng lượng của trời đất thành quả cầu khổng lồ rồi ném xuống.', 'Raise both hands, gather energy from all around into a giant sphere and hurl it down.'),
  S('disc', 'Đĩa Khí Cắt', 'Ki Saw Disc', 'ki', 2, 600, 30, 6, 0.35, '#ffe58a', '◍', 'proj', { k: 'disc', spd: 900, dmg: 89, r: 22, life: 1.4, pierce: 1, kb: [180, -60] }, 'Tạo chiếc đĩa khí sắc lẹm trên đầu ngón tay và phóng đi, xuyên qua mọi thứ.', 'Form a razor ki disc over your fingertip and throw it, slicing through everything.'),
  S('ki', 'Liên Hoàn Khí Đạn', 'Ki Barrage', 'ki', 1, 350, 35, 7, 0.2, '#ffd34e', '⁘', 'proj', { k: 'kiball', spd: 1100, dmg: 17, r: 11, n: 10, gap: 0.07, spread: 0.18, life: 0.9, kb: [80, -20] }, 'Bắn liên tục hàng loạt khí đạn từ hai tay.', 'Fire a rapid stream of ki blasts from both hands.'),
  S('flare', 'Lóa Quang Chưởng', 'Solar Flash', 'ki', 3, 700, 30, 12, 0.3, '#fff6a8', '✸', 'wave', { r: 340, dmg: 19, stun: 1.6, k: 'flash' }, 'Lóe sáng chói lòa khiến mọi kẻ địch gần đó bị lóa mắt, đứng yên.', 'A blinding flash leaves nearby foes stunned.'),
  // Hỏa
  S('fire', 'Hỏa Cầu Liên Hoàn', 'Fireball Volley', 'fire', 0, 250, 30, 5, 0.3, '#ff7a3a', '✺', 'proj', { k: 'fireball', spd: 940, dmg: 47, r: 15, n: 3, gap: 0.13, life: 1.1, burn: 2, kb: [220, -120] }, 'Phun ba quả cầu lửa liên tiếp, trúng thì cháy thêm.', 'Spit three fireballs in a row that leave a burn.'),
  S('firefist', 'Viêm Quyền Bộc', 'Flame Fist', 'fire', 4, 900, 45, 9, 0.4, '#ff6a2a', '✊', 'proj', { k: 'flamefist', spd: 1000, dmg: 138, r: 40, life: 0.9, pierce: 1, burn: 3, kb: [600, -260], down: 1 }, 'Biến nắm đấm thành khối lửa khổng lồ phóng thẳng tới.', 'Turn your fist into a giant blast of flame that roars forward.'),
  S('dragon', 'Long Hỏa', 'Dragon Flame', 'fire', 4, 1100, 55, 12, 0.5, '#ff8a3a', '♨', 'dragon', { dmg: 123, burn: 3 }, 'Rồng lửa lượn sóng lao tới, xuyên qua và thiêu đốt.', 'A winding fire dragon surges forward, piercing and burning.'),
  S('breath', 'Hỏa Long Khẩu', 'Dragon Breath', 'fire', 4, 650, 40, 8, 0.35, '#ff9a3a', '༄', 'proj', { k: 'flame', spd: 640, dmg: 10, r: 18, n: 22, gap: 0.035, spread: 0.2, life: 0.55, burn: 2, kb: [60, -10] }, 'Hít sâu rồi thổi ra luồng lửa lớn trước mặt.', 'Take a deep breath and exhale a torrent of fire.'),
  S('blackfire', 'Hắc Viêm', 'Black Flame', 'fire', 7, 1600, 55, 15, 0.45, '#2a1a3a', '✦', 'strike', { k: 'blackfire', delay: 0.15, w: 90, dmg: 90, burn: 7, burnDps: 32 }, 'Nhìn chằm chằm đối thủ: ngọn lửa đen bùng lên và cháy dai dẳng không tắt.', 'Stare at your foe: black flames erupt and burn on and on.'),
  // Lôi
  S('thunder', 'Lôi Phạt', 'Thunder Strike', 'bolt', 5, 500, 40, 8, 0.35, '#f2e14e', 'ϟ', 'strike', { k: 'bolt', delay: 0.55, w: 80, dmg: 193, stun: 0.8, down: 1 }, 'Gọi sét đánh thẳng xuống chỗ đối thủ.', 'Call a lightning bolt down on your foe.'),
  S('raikiri', 'Lôi Thủ Xuyên', 'Lightning Hand', 'bolt', 5, 1000, 45, 9, 0.35, '#bfe0ff', '⚡', 'dash', { dmg: 168, spd: 1250, dur: 0.32, r: 22, kb: [520, -200], k: 'raikiri' }, 'Tay phải tụ sét kêu lách tách như ngàn chim hót, lao tới đâm xuyên.', 'Charge your hand with crackling lightning and lunge through your foe.'),
  S('storm', 'Lôi Vũ', 'Thunder Storm', 'bolt', 5, 1300, 65, 16, 0.6, '#f2e14e', '☈', 'rain', { k: 'bolt', n: 6, gap: 0.22, w: 70, dmg: 100, spread: 320, delay: 0.4 }, 'Gọi cả cơn bão, sét giáng liên tục quanh đối thủ.', 'Summon a storm that rains bolts around your foe.'),
  // Phong
  S('tornado', 'Lốc Phong', 'Gale Cyclone', 'wind', 1, 300, 35, 7, 0.35, '#bdf2dc', '๑', 'proj', { k: 'tornado', spd: 360, w: 70, h: 170, dmg: 24, life: 2.4, multi: 0.2, lift: 1 }, 'Tạo cơn lốc trôi về phía trước, cuốn đối thủ lên không.', 'Send a cyclone rolling forward that lifts foes into the air.'),
  S('windcut', 'Phong Nhận', 'Wind Blades', 'wind', 6, 600, 30, 5, 0.25, '#d8fff0', '〰', 'proj', { k: 'crescent', spd: 1200, dmg: 39, w: 26, h: 90, n: 3, gap: 0.1, life: 0.8, kb: [160, -40] }, 'Vung tay tạo ba lưỡi gió sắc bén.', 'Slash the air to send out three razor gusts.'),
  S('sword3', 'Tam Kiếm Lốc Xoáy', 'Triple-Blade Twister', 'wind', 6, 1200, 50, 11, 0.45, '#bdf2dc', '⚔', 'proj', { k: 'twister', spd: 520, w: 110, h: 220, dmg: 40, life: 1.6, multi: 0.15, lift: 1 }, 'Ngậm kiếm, xoay người tạo cơn lốc kiếm khổng lồ.', 'Spin with blades in hand and mouth to whip up a giant blade cyclone.'),
  // Băng – Thủy
  S('ice', 'Băng Trụ', 'Frost Spikes', 'ice', 3, 350, 35, 7, 0.35, '#9fe3ff', '❄', 'line', { k: 'ice', n: 8, gap: 62, dmg: 46, slow: 2.5 }, 'Gai băng trồi lên dọc mặt đất, trúng thì bị chậm.', 'Ice spikes erupt along the ground and slow whoever they hit.'),
  S('water', 'Rồng Nước Cuộn', 'Water Dragon', 'ice', 6, 1000, 50, 11, 0.5, '#5ab8ff', '♒', 'dragon', { dmg: 129, slow: 2, k: 'water' }, 'Kết ấn gọi rồng nước khổng lồ xoáy tới.', 'Weave signs to summon a giant water dragon.'),
  S('freeze', 'Băng Phong Ấn', 'Ice Coffin', 'ice', 3, 900, 50, 14, 0.4, '#cfefff', '⬢', 'strike', { k: 'coffin', delay: 0.4, w: 80, dmg: 144, root: 2.2 }, 'Đóng băng đối thủ trong khối băng, không cử động được.', 'Encase your foe in ice so they cannot move.'),
  // Thổ
  S('grimoire', 'Ma Thư Đá', 'Stone Grimoire', 'earth', 1, 600, 40, 9, 0.45, '#c9a46a', '▤', 'strike', { k: 'hand', delay: 0.4, w: 90, dmg: 152, launch: 1, kb: [180, -980] }, 'Mở sách phép cổ: bàn tay đá khổng lồ trồi lên hất tung đối thủ.', 'Open an ancient grimoire: a giant stone hand bursts up and hurls your foe.'),
  S('sand', 'Cát Siết', 'Sand Coffin', 'earth', 4, 1200, 55, 13, 0.5, '#e0c08a', '⏳', 'strike', { k: 'sand', delay: 0.5, w: 100, dmg: 125, root: 1.2, crush: 125 }, 'Cát cuộn lên bọc lấy đối thủ rồi siết chặt.', 'Sand swirls up, wraps your foe and crushes them.'),
  S('wall', 'Thổ Tường', 'Earth Wall', 'earth', 3, 450, 25, 10, 0.25, '#a07444', '▥', 'wall', { hp: 400, dur: 5 }, 'Dựng bức tường đất chắn đạn và chiêu phía trước.', 'Raise an earth wall that blocks shots and skills.'),
  S('quake', 'Địa Chấn', 'Earthquake', 'earth', 3, 800, 45, 10, 0.45, '#b98a5a', '〽', 'wave', { r: 520, dmg: 92, stun: 0.8, ground: 1, k: 'quake', kb: [200, -420] }, 'Dậm chân rung chuyển mặt đất, hất tung kẻ đứng trên đất.', 'Stomp to shake the ground and toss everyone standing on it.'),
  // Hắc – không gian
  S('chain', 'Xích Ảnh', 'Shadow Bind', 'dark', 2, 550, 35, 10, 0.3, '#8a5ad8', '⛓', 'proj', { k: 'chain', spd: 1400, dmg: 42, r: 14, life: 0.45, root: 1.6, pull: 1, kb: [-160, 0] }, 'Xích bóng tối phóng tới, trói chân đối thủ.', 'Shadow chains lash out and root your foe.'),
  S('gravity', 'Trọng Lực', 'Gravity Well', 'dark', 7, 900, 45, 12, 0.4, '#6c58bf', '◎', 'well', { dmg: 195, boom: 170, dur: 1.5 }, 'Hố trọng lực hút đối thủ vào giữa rồi phát nổ.', 'A gravity well pulls your foe in, then detonates.'),
  S('push', 'Vạn Lực Đẩy', 'Heavenly Repel', 'dark', 7, 1300, 50, 12, 0.3, '#e0d6ff', '◌', 'wave', { r: 380, dmg: 77, stun: 0.6, kb: [900, -300], k: 'repel', clear: 1 }, 'Đẩy văng mọi thứ xung quanh, kể cả đạn và chiêu.', 'Repel everything around you, including shots and skills.'),
  S('anti', 'Phá Ma Kiếm', 'Spellbreaker Slash', 'dark', 6, 1400, 40, 8, 0.3, '#3a3a44', '⚚', 'proj', { k: 'antislash', spd: 1100, w: 40, h: 140, dmg: 116, life: 0.6, pierce: 1, anti: 1, kb: [420, -120] }, 'Lưỡi kiếm đen chém tan mọi phép thuật trên đường đi.', 'A black blade wave that cuts through every spell in its path.'),
  S('getsu', 'Trăng Khuyết Trảm', 'Crescent Fang', 'blade', 2, 800, 40, 7, 0.35, '#b48aff', '☾', 'proj', { k: 'crescent', spd: 1050, dmg: 123, w: 40, h: 160, life: 0.9, pierce: 1, kb: [420, -160] }, 'Vung kiếm phóng ra vầng trăng khí khổng lồ.', 'Swing to unleash a giant crescent of energy.'),
  S('blades', 'Vạn Kiếm', 'Sword Rain', 'blade', 5, 700, 50, 11, 0.45, '#dfe6f2', '⇊', 'rain', { k: 'sword', n: 14, gap: 0.08, dmg: 31, spread: 270 }, 'Hàng chục thanh kiếm phép rơi xuống quanh đối thủ.', 'Dozens of spectral swords rain down around your foe.'),
  S('blink', 'Thuấn Bộ', 'Flash Step', 'blade', 0, 0, 20, 4, 0.08, '#ffffff', '➶', 'blink', { dmg: 72 }, 'Biến mất rồi xuất hiện sau lưng đối thủ và chém một nhát.', 'Vanish and reappear behind your foe with a quick strike.'),
  S('omni', 'Vô Ảnh Trảm', 'Phantom Cuts', 'blade', 6, 1500, 60, 14, 0.3, '#ffffff', '✕', 'omni', { n: 6, dmg: 45 }, 'Lướt qua lại quanh đối thủ chém liên tục sáu nhát.', 'Dash back and forth through your foe for six rapid cuts.'),
  // Thể thuật
  S('fist', 'Quyền Cao Su', 'Rubber Rocket Fist', 'body', 1, 350, 40, 8, 0.4, '#f29c3c', '✊', 'fist', { len: 430, w: 70, dmg: 177 }, 'Cánh tay dẻo như cao su vươn dài thành cú đấm siêu xa.', 'Your rubbery arm stretches into a punch that reaches across the arena.'),
  S('gatling', 'Liên Hoàn Quyền', 'Gatling Fists', 'body', 2, 700, 45, 9, 0.3, '#f6c08a', '⁂', 'gatling', { len: 260, dmg: 16, dur: 1, every: 0.06 }, 'Tung hàng trăm cú đấm cao su như súng máy.', 'Throw a hundred rubbery punches like a machine gun.'),
  S('rush', 'Vô Song Cước', 'Hurricane Kick', 'body', 1, 400, 30, 6, 0.2, '#ffd34e', '↯', 'dash', { dmg: 69, spd: 900, dur: 0.38, r: 30, kb: [520, -380], k: 'kick', multi: 0.08 }, 'Xoay người tung cước như lốc, lao tới đá liên tục.', 'Spin into a whirlwind of kicks that carries you forward.'),
  S('haki', 'Uy Áp Đế Vương', 'Sovereign Will', 'body', 6, 1800, 70, 20, 0.6, '#ff4a6a', '♛', 'wave', { r: 600, dmg: 64, stun: 2, k: 'haki' }, 'Tỏa ra uy áp của bậc đế vương, khiến kẻ yếu đứng hình.', 'Unleash the pressure of a born ruler that freezes foes in place.'),
  // Hỗ trợ – biến hình
  S('clone', 'Phân Thân', 'Shadow Doubles', 'aid', 2, 400, 50, 14, 0.35, '#a99be0', '⧉', 'clone', { n: 2, life: 7 }, 'Kết ấn chữ thập tách ra hai bản sao cùng chiến đấu.', 'Cross your fingers to split off two doubles that fight with you.'),
  S('sub', 'Thế Thân Khúc Gỗ', 'Log Swap', 'aid', 1, 450, 20, 10, 0.1, '#b98a5a', '🪵', 'counter', { dur: 1.6 }, 'Trong 1,6 giây, đòn trúng bạn chỉ trúng khúc gỗ – bạn hiện ra sau lưng đối thủ.', 'For 1.6 s, the next hit only strikes a log while you reappear behind the attacker.'),
  S('shield', 'Kết Giới', 'Ward Barrier', 'aid', 0, 300, 30, 12, 0.2, '#7affc8', '⬡', 'buff', { shield: 4, amt: 280 }, 'Kết giới hấp thụ sát thương trong 4 giây.', 'A barrier absorbs damage for 4 seconds.'),
  S('heal', 'Hồi Nguyên', 'Renewal', 'aid', 6, 450, 40, 16, 0.5, '#7cf29a', '✚', 'buff', { heal: 5 }, 'Hồi máu dần trong 5 giây.', 'Restore health over 5 seconds.'),
  S('aura', 'Bộc Phát Hồng Khí', 'Crimson Overdrive', 'aid', 4, 900, 55, 20, 0.6, '#ff5a5a', '✹', 'buff', { aura: 8 }, 'Thân bốc hào quang đỏ: +40% sát thương, +25% tốc độ trong 8 giây.', 'A red aura erupts: +40% damage, +25% speed for 8 seconds.'),
  S('gold', 'Hoàng Kim Hóa Thân', 'Golden Ascension', 'aid', 7, 2000, 80, 30, 0.8, '#ffd34e', '✪', 'buff', { aura: 14, gold: 1 }, 'Biến hình tóc vàng rực: mạnh hơn, nhanh hơn, hồi khí cực nhanh trong 14 giây.', 'Transform with blazing golden hair: stronger, faster, rapid ki for 14 seconds.'),
  S('titan', 'Thần Hộ Vệ', 'Spectral Guardian', 'aid', 7, 2200, 80, 28, 0.7, '#b48aff', '♜', 'buff', { titan: 8 }, 'Gọi chiến thần bóng ma bao quanh: không bị khựng, đòn đánh to và xa gấp đôi.', 'Summon a spectral warrior around you: unflinching, with attacks twice as big.'),
  // Tối thượng
  S('meteor', 'Thiên Thạch', 'Meteor', 'ult', 4, 1200, 75, 22, 0.8, '#ff5a3a', '☄', 'meteor', { dmg: 307, boom: 230, r: 46, k: 'meteor', fall: 0.95, kb: [700, -760] }, 'Thiên thạch khổng lồ lao xuống, nổ diện rộng.', 'A huge meteor crashes down in a massive blast.'),
  S('starfall', 'Thiên Tinh Trụy', 'Planet Crush', 'ult', 7, 2500, 95, 30, 0.8, '#b48aff', '✺', 'rain', { k: 'rock', n: 10, gap: 0.12, dmg: 110, spread: 320, boom: 80 }, 'Kéo hàng loạt khối đá từ trời rơi xuống như mưa thiên thạch.', 'Drag down a hail of boulders from the sky.'),
  S('omega', 'Tối Thượng Pháo', 'Omega Cannon', 'ult', 7, 2400, 100, 30, 0.85, '#ff7aff', '✷', 'beam', { dmg: 52, w: 110, dur: 1.4 }, 'Luồng năng lượng khổng lồ quét sạch cả màn hình.', 'A colossal energy blast that sweeps the entire screen.')
];
export const SGROUP = [['ki', 'Khí công', 'Ki'], ['fire', 'Hỏa', 'Fire'], ['bolt', 'Lôi', 'Lightning'], ['wind', 'Phong', 'Wind'], ['ice', 'Băng & Thủy', 'Ice & Water'], ['earth', 'Thổ', 'Earth'], ['dark', 'Hắc & Không gian', 'Dark & Space'], ['blade', 'Kiếm khí', 'Sword arts'], ['body', 'Thể thuật', 'Martial arts'], ['aid', 'Hỗ trợ & biến hình', 'Support & forms'], ['ult', 'Tối thượng', 'Ultimate']];

// Giáp: slot head/body/feet/charm · hp % máu, def % giảm sát thương, spd % tốc độ, jump % nhảy, en % hồi khí, dmg % sát thương
// ---------- Giáp: 6 ô (mũ · áo · găng · giày · áo choàng · bùa hộ mệnh) – mỗi món thuộc một bộ (ASETS) ----------
// look (cho bộ vẽ): t kiểu hình · c màu chính · c2 màu phụ · trim màu viền/đinh tán · mat chất liệu · glow màu phát sáng (null = không) · fx hạt trang trí · set id bộ
const A = (id, vi, en, slot, r, price, st, look) => ({ id, vi, en, slot, r, price, st, look });
export const ARMORS = [
  A('h0', 'Băng Đô Vải', 'Cloth Headband', 'head', 0, 80, { en: 4 }, { t: 'band', c: '#e8536f' }),
  A('h1', 'Nón Lá', 'Leaf Hat', 'head', 1, 220, { def: 3, en: 4 }, { t: 'conical', c: '#e8c88a' }),
  A('h2', 'Mặt Nạ Ninja', 'Ninja Mask', 'head', 2, 400, { spd: 5, dmg: 5 }, { t: 'mask', c: '#2a2a3a' }),
  A('h3', 'Mũ Lông Thú', 'Fur Hood', 'head', 3, 600, { hp: 8, def: 3 }, { t: 'hood', c: '#d8d0c0' }),
  A('h4', 'Mũ Sừng Lửa', 'Horned Helm', 'head', 4, 900, { hp: 6, def: 5, dmg: 4 }, { t: 'horns', c: '#5a3a3a' }),
  A('h5', 'Vương Miện Sấm', 'Storm Crown', 'head', 5, 1300, { en: 12, dmg: 7, hp: 3 }, { t: 'crown', c: '#a8884a' }),
  A('h6', 'Mũ Samurai', 'Samurai Kabuto', 'head', 6, 1500, { hp: 9, def: 9 }, { t: 'kabuto', c: '#3a2a4a' }),
  A('h6b', 'Trâm Hoa Ngọc', 'Jade Blossom Circlet', 'head', 6, 1500, { en: 6, hp: 6, def: 3 }, { t: 'crown', c: '#f6a6c5' }),
  A('h7', 'Hào Quang Hư Không', 'Void Halo', 'head', 7, 2400, { en: 14, dmg: 7, hp: 6 }, { t: 'halo', c: '#b48aff' }),
  A('hD', 'Mũ Long Giác', 'Dragonhorn Helm', 'head', 7, 3400, { hp: 6, def: 5, dmg: 5 }, { t: 'horns', c: '#d8a830' }),
  A('hS', 'Mũ Sao Băng', 'Starfall Diadem', 'head', 7, 3400, { hp: 6, cr: 3, dmg: 6 }, { t: 'halo', c: '#9fd0ff' }),
  A('b0', 'Áo Võ Sinh', 'Training Gi', 'body', 0, 100, { hp: 5 }, { t: 'gi', c: '#f2f2f2' }),
  A('b1', 'Áo Giáp Tre', 'Bamboo Vest', 'body', 1, 300, { hp: 5, def: 3 }, { t: 'vest', c: '#8fbf6a' }),
  A('b2', 'Áo Khoác Đêm', 'Night Coat', 'body', 2, 500, { spd: 5, def: 5, dmg: 4 }, { t: 'coat', c: '#2c2650' }),
  A('b3', 'Giáp Lông Tuyết', 'Snow Fur Armor', 'body', 3, 750, { hp: 12, def: 5 }, { t: 'fur', c: '#e8f2ff' }),
  A('b4', 'Giáp Dung Nham', 'Magma Plate', 'body', 4, 1100, { hp: 10, def: 10, spd: -4 }, { t: 'plate', c: '#7a2a1a' }),
  A('b5', 'Giáp Lôi Điện', 'Thunder Mail', 'body', 5, 1400, { hp: 9, def: 8, en: 8 }, { t: 'mail', c: '#c8b84a' }),
  A('b6', 'Áo Choàng Anh Đào', 'Blossom Cloak', 'body', 6, 1500, { spd: 7, en: 9, def: 8, hp: 5 }, { t: 'cloak', c: '#f6a6c5' }),
  A('b6r', 'Giáp Lá Sơn Mài', 'Lacquered Lamellar', 'body', 6, 1600, { hp: 8, def: 9, dmg: 3 }, { t: 'plate', c: '#3a2a4a' }),
  A('b7', 'Giáp Thần Hư Không', 'Void Regalia', 'body', 7, 2800, { hp: 12, def: 10, dmg: 5 }, { t: 'regalia', c: '#6c58bf' }),
  A('bD', 'Giáp Vảy Rồng Vàng', 'Golden Scale Cuirass', 'body', 7, 4200, { hp: 12, def: 9, dmg: 4 }, { t: 'regalia', c: '#d8a830' }),
  A('bS', 'Giáp Thiên Hà', 'Galaxy Plate', 'body', 7, 4200, { hp: 13, def: 10, en: 6, cr: 3 }, { t: 'regalia', c: '#2a3070' }),
  A('g0', 'Băng Quấn Tay', 'Hand Wraps', 'hands', 0, 70, { dmg: 2 }, { t: 'wrap', c: '#efe6d6' }),
  A('g1', 'Bao Tay Mây Đan', 'Rattan Bracers', 'hands', 1, 240, { def: 2, dmg: 2 }, { t: 'bracer', c: '#b8925a' }),
  A('g2', 'Găng Dạ Hành', 'Night Grips', 'hands', 2, 420, { dmg: 3, cr: 2 }, { t: 'glove', c: '#26263a' }),
  A('g3', 'Găng Lông Tuyết', 'Snowfur Mitts', 'hands', 3, 580, { dmg: 3, def: 1 }, { t: 'glove', c: '#e8f2ff' }),
  A('g4', 'Găng Rèn Lửa', 'Forge Gauntlets', 'hands', 4, 880, { dmg: 3, def: 1 }, { t: 'gauntlet', c: '#5a2a1a' }),
  A('g5', 'Găng Sét', 'Stormgrip Gauntlets', 'hands', 5, 1150, { dmg: 5, cr: 2, hp: 3 }, { t: 'gauntlet', c: '#c8b84a' }),
  A('g6', 'Găng Lụa Hoa', 'Silk Petal Gloves', 'hands', 6, 1350, { cr: 3, dmg: 3, en: 4 }, { t: 'glove', c: '#f6a6c5' }),
  A('g6r', 'Bao Tay Giáp Lá', 'Lamellar Vambraces', 'hands', 6, 1400, { dmg: 4, cr: 2 }, { t: 'bracer', c: '#3a2a4a' }),
  A('g7', 'Găng Hư Vô', 'Void Grasp', 'hands', 7, 2100, { dmg: 6, cr: 3 }, { t: 'gauntlet', c: '#6c58bf' }),
  A('gD', 'Long Trảo', 'Dragon Talons', 'hands', 7, 3200, { dmg: 6, cr: 3, ls: 1 }, { t: 'talon', c: '#d8a830' }),
  A('gS', 'Găng Tinh Tú', 'Constellation Gloves', 'hands', 7, 3200, { dmg: 6, cr: 4, def: 2 }, { t: 'glove', c: '#2a3070' }),
  A('f0', 'Dép Rơm', 'Straw Sandals', 'feet', 0, 60, { spd: 3 }, { t: 'sandal', c: '#d8b07a' }),
  A('f1', 'Giày Vải Ninja', 'Tabi Boots', 'feet', 1, 260, { spd: 6, jump: 4 }, { t: 'boot', c: '#3a3a44' }),
  A('f1b', 'Giày Cỏ Bện', 'Woven Grass Shoes', 'feet', 1, 240, { spd: 4, def: 2 }, { t: 'sandal', c: '#8fbf6a' }),
  A('f2', 'Giày Lò Xo', 'Spring Boots', 'feet', 2, 450, { jump: 14, spd: 4 }, { t: 'boot', c: '#4a8fe0' }),
  A('f3', 'Giày Đinh Băng', 'Ice Cleats', 'feet', 3, 550, { spd: 5, def: 3 }, { t: 'boot', c: '#9fe3ff' }),
  A('f4', 'Giày Đá Nham', 'Basalt Greaves', 'feet', 4, 850, { def: 2, hp: 3, spd: 2 }, { t: 'boot', c: '#5a2a1a' }),
  A('f5', 'Giày Sấm Sét', 'Lightning Treads', 'feet', 5, 1200, { spd: 12, jump: 8, def: 2 }, { t: 'boot', c: '#f2e14e' }),
  A('f6b', 'Hài Cánh Hoa', 'Petal Slippers', 'feet', 6, 1300, { spd: 8, jump: 6, def: 2 }, { t: 'sandal', c: '#f6a6c5' }),
  A('f6r', 'Ống Quyển Thép', 'Steel Greaves', 'feet', 6, 1350, { spd: 4, hp: 4, def: 2 }, { t: 'boot', c: '#3a2a4a' }),
  A('f7', 'Giày Bước Không', 'Void Steps', 'feet', 7, 2000, { spd: 13, jump: 14, def: 3 }, { t: 'boot', c: '#b48aff' }),
  A('fD', 'Giày Vảy Rồng', 'Dragonscale Sabatons', 'feet', 7, 3200, { spd: 9, def: 3, hp: 4 }, { t: 'boot', c: '#d8a830' }),
  A('fS', 'Giày Bước Sao', 'Starstride Boots', 'feet', 7, 3200, { spd: 10, jump: 10, def: 3, hp: 4 }, { t: 'boot', c: '#2a3070' }),
  A('k0', 'Khăn Choàng Vải', 'Cloth Shawl', 'back', 0, 70, { hp: 3 }, { t: 'shawl', c: '#c8303a' }),
  A('k1', 'Áo Tơi Lá', 'Leaf Raincape', 'back', 1, 250, { def: 2, hp: 3 }, { t: 'raincape', c: '#7a9a4a' }),
  A('k2', 'Khăn Choàng Bóng', 'Shadow Scarf', 'back', 2, 420, { spd: 3, dmg: 2 }, { t: 'scarf', c: '#4a3a7a' }),
  A('k3', 'Áo Choàng Bão Tuyết', 'Blizzard Cloak', 'back', 3, 600, { hp: 4, def: 2 }, { t: 'cloak', c: '#dfeefc' }),
  A('k4', 'Áo Choàng Tro Than', 'Cinder Mantle', 'back', 4, 900, { def: 2, hp: 3 }, { t: 'mantle', c: '#3a1a14' }),
  A('k5', 'Áo Choàng Mây Giông', 'Thundercloud Cape', 'back', 5, 1150, { def: 4, hp: 4, spd: 3 }, { t: 'cape', c: '#3a3a5a' }),
  A('k6', 'Dải Lụa Bay', 'Floating Silk Sash', 'back', 6, 1350, { def: 3, hp: 5, en: 4 }, { t: 'sash', c: '#fff0f6' }),
  A('k6r', 'Cờ Lưng Chiến', 'War Banner', 'back', 6, 1400, { dmg: 3, hp: 3, spd: 2 }, { t: 'banner', c: '#c8303a' }),
  A('k7', 'Áo Choàng Tinh Vân', 'Nebula Mantle', 'back', 7, 2200, { def: 4, hp: 6, ki: 8 }, { t: 'mantle', c: '#2a2040' }),
  A('kD', 'Áo Choàng Long Dực', 'Dragonwing Cloak', 'back', 7, 3300, { def: 4, hp: 5, dmg: 2 }, { t: 'wings', c: '#c8203a' }),
  A('kS', 'Áo Choàng Ngân Hà', 'Milky Way Cloak', 'back', 7, 3300, { def: 5, hp: 6, en: 6 }, { t: 'cape', c: '#1a2050' }),
  A('c0', 'Bùa Gỗ', 'Wooden Charm', 'charm', 0, 150, { en: 6 }, { c: '#b98a5a' }),
  A('c1', 'Ngọc Trúc', 'Jade Bead', 'charm', 1, 350, { hp: 5, en: 5 }, { c: '#5fb47a' }),
  A('c2', 'Nhẫn Bóng Đêm', 'Shadow Ring', 'charm', 2, 600, { dmg: 8 }, { c: '#6c58bf' }),
  A('c3', 'Tinh Thể Sương', 'Frost Crystal', 'charm', 3, 700, { hp: 3, en: 6 }, { c: '#bfe8ff' }),
  A('c4', 'Tim Dung Nham', 'Magma Heart', 'charm', 4, 1000, { dmg: 8, hp: 5 }, { c: '#ff7a3a' }),
  A('c5', 'Hạt Sấm', 'Thunder Seed', 'charm', 5, 1200, { en: 18, hp: 4 }, { c: '#f2e14e' }),
  A('c6', 'Cánh Hoa Vĩnh Cửu', 'Eternal Petal', 'charm', 6, 1400, { hp: 10, en: 8, spd: 4 }, { c: '#f6a6c5' }),
  A('c7', 'Lõi Hư Không', 'Void Core', 'charm', 7, 2600, { dmg: 10, en: 12, def: 5 }, { c: '#b48aff' }),
  A('cD', 'Long Châu', 'Dragon Pearl', 'charm', 7, 3600, { dmg: 7, hp: 6, ls: 1 }, { c: '#ffcf5a' }),
  A('cS', 'Lõi Sao', 'Star Core', 'charm', 7, 3600, { dmg: 8, hp: 6, cr: 2 }, { c: '#dfe8ff' })
];
export const SLOTS = [['head', 'Mũ', 'Head'], ['body', 'Áo giáp', 'Body'], ['hands', 'Găng tay', 'Gloves'], ['feet', 'Giày', 'Feet'], ['back', 'Áo choàng', 'Cape'], ['charm', 'Bùa hộ mệnh', 'Amulet']];
// Bộ giáp: mặc nhiều món cùng bộ (ô khác nhau) → thưởng chỉ số ở 2 / 3 / 5 món; đủ 5 món mở nội tại (pas – logic.js xử lý trong trận).
// mat · c · c2 · trim · glow · fx: dữ liệu chung cho bộ vẽ (mọi món của bộ dùng chung bảng màu này, look.c của từng món là màu chính riêng). myth: bộ thần thoại
export const ASETS = [
  { id: 'dojo', vi: 'Võ Đường', en: 'Dojo', r: 0, mat: 'cloth', c: '#f2f2f2', c2: '#c8303a', trim: '#1c1a20', glow: null, fx: null, p: ['h0', 'b0', 'g0', 'f0', 'k0', 'c0'], b: [[2, { hp: 4 }], [3, { en: 8 }], [5, { dmg: 3, hp: 4 }]], pas: 'grit' },
  { id: 'bamboo', vi: 'Trúc Lâm', en: 'Bamboo Grove', r: 1, mat: 'bamboo', c: '#8fbf6a', c2: '#e8c88a', trim: '#5a4a2a', glow: null, fx: 'leaf', p: ['h1', 'b1', 'g1', 'f1b', 'k1', 'c1'], b: [[2, { spd: 3 }], [3, { def: 3 }], [5, { spd: 4, en: 8 }]], pas: 'swift' },
  { id: 'night', vi: 'Dạ Ảnh', en: 'Nightshade', r: 2, mat: 'leather', c: '#2a2a3a', c2: '#6c58bf', trim: '#8a8aa0', glow: null, fx: 'smoke', p: ['h2', 'b2', 'g2', 'f1', 'k2', 'c2'], b: [[2, { dmg: 3 }], [3, { cr: 3 }], [5, { dmg: 4, cr: 2 }]], pas: 'shadow' },
  { id: 'frost', vi: 'Băng Nguyên', en: 'Frostfield', r: 3, mat: 'fur', c: '#e8f2ff', c2: '#9fe3ff', trim: '#5a7a9a', glow: '#bfe8ff', fx: 'frost', p: ['h3', 'b3', 'g3', 'f3', 'k3', 'c3'], b: [[2, { hp: 4 }], [3, { def: 2 }], [5, { dmg: 3, hp: 4 }]], pas: 'frostbite' },
  { id: 'magma', vi: 'Dung Nham', en: 'Magma Forge', r: 4, mat: 'iron', c: '#5a2a1a', c2: '#ff7a3a', trim: '#2a1a14', glow: '#ff7a3a', fx: 'ember', p: ['h4', 'b4', 'g4', 'f4', 'k4', 'c4'], b: [[2, { def: 2 }], [3, { dmg: 3 }], [5, { dmg: 3, hp: 3 }]], pas: 'ember' },
  { id: 'storm', vi: 'Thiên Lôi', en: 'Skystorm', r: 5, mat: 'bronze', c: '#c8b84a', c2: '#f2e14e', trim: '#3a3a5a', glow: '#f2e14e', fx: 'spark', p: ['h5', 'b5', 'g5', 'f5', 'k5', 'c5'], b: [[2, { hp: 5 }], [3, { def: 3 }], [5, { dmg: 6, en: 6 }]], pas: 'static' },
  { id: 'blossom', vi: 'Anh Hoa', en: 'Blossom', r: 6, mat: 'silk', c: '#f6a6c5', c2: '#fff0f6', trim: '#c8a04a', glow: '#ffc8dc', fx: 'petal', p: ['h6b', 'b6', 'g6', 'f6b', 'k6', 'c6'], b: [[2, { en: 10 }], [3, { hp: 8, def: 2 }], [5, { dmg: 7, def: 4 }]], pas: 'bloom' },
  { id: 'ronin', vi: 'Lãng Khách', en: 'Wandering Blade', r: 6, mat: 'lacquer', c: '#3a2a4a', c2: '#c8303a', trim: '#d8b45a', glow: null, fx: null, p: ['h6', 'b6r', 'g6r', 'f6r', 'k6r'], b: [[2, { hp: 5 }], [3, { dmg: 4 }], [5, { dmg: 4, cr: 2 }]], pas: 'iai' },
  { id: 'void', vi: 'Hư Không', en: 'Voidborn', r: 7, mat: 'voidsteel', c: '#2a2040', c2: '#b48aff', trim: '#6c58bf', glow: '#b48aff', fx: 'void', p: ['h7', 'b7', 'g7', 'f7', 'k7', 'c7'], b: [[2, { ki: 15 }], [3, { dmg: 5 }], [5, { dmg: 5, def: 4 }]], pas: 'phase' },
  { id: 'dragon', vi: 'Long Hoàng', en: 'Dragon Sovereign', r: 7, myth: 1, mat: 'gold', c: '#d8a830', c2: '#c8203a', trim: '#fff0b0', glow: '#ffcf5a', fx: 'gold', p: ['hD', 'bD', 'gD', 'fD', 'kD', 'cD'], b: [[2, { hp: 6 }], [3, { dmg: 5 }], [5, { dmg: 5, def: 3 }]], pas: 'wrath' },
  { id: 'star', vi: 'Tinh Hà', en: 'Star River', r: 7, myth: 1, mat: 'starsilver', c: '#1a2050', c2: '#dfe8ff', trim: '#8ab0ff', glow: '#9fd0ff', fx: 'star', p: ['hS', 'bS', 'gS', 'fS', 'kS', 'cS'], b: [[2, { hp: 6 }], [3, { cr: 3 }], [5, { dmg: 5, def: 3 }]], pas: 'starfall' }
];
export const ASET = Object.fromEntries(ASETS.map((s) => [s.id, s]));
// nội tại (bộ giáp đủ 5 món · thức tỉnh vũ khí · thông thạo 5 sao). logic.js: pasOut / pasIn / pasPost
export const PASSIVES = {
  grit: { vi: 'Kiên Cường', en: 'Grit', c: '#e8c88a', d: 'Mỗi hiệp một lần: khi máu xuống dưới 30%, hồi ngay 8% máu tối đa.', de: 'Once per round: when health drops below 30%, instantly heal 8% of max health.' },
  swift: { vi: 'Phong Bộ', en: 'Windstep', c: '#8fbf6a', d: 'Sau mỗi lần né, đòn trúng kế tiếp +30% sát thương và hồi 6 khí.', de: 'After each dodge, your next hit deals +30% damage and restores 6 ki.' },
  shadow: { vi: 'Ảnh Sát', en: 'Shadowstrike', c: '#6c58bf', d: 'Đánh trúng sau lưng hoặc lúc đối thủ đang choáng: +25% sát thương.', de: 'Hits from behind or on a stunned foe deal +25% damage.' },
  frostbite: { vi: 'Băng Hàn', en: 'Frostbite', c: '#9fe3ff', d: 'Đòn cận chiến làm chậm 0,6 giây; cứ 4 đòn trúng thì đóng băng chân 0,5 giây.', de: 'Melee hits chill for 0.6 s; every 4th hit freezes the foe’s feet for 0.5 s.' },
  ember: { vi: 'Hoả Ấn', en: 'Cinderbrand', c: '#ff7a3a', d: 'Đòn cận chiến thiêu đốt 1,5 giây; kẻ đánh cận chiến vào bạn cũng bị bỏng.', de: 'Melee hits burn for 1.5 s; foes who strike you in melee get scorched too.' },
  static: { vi: 'Tĩnh Điện', en: 'Static Charge', c: '#f2e14e', d: 'Cứ 5 đòn trúng, một tia sét giáng xuống: đòn đó +50% sát thương.', de: 'Every 5th hit calls down a bolt: that hit deals +50% damage.' },
  bloom: { vi: 'Hồi Xuân', en: 'Rebloom', c: '#f6a6c5', d: 'Đòn trúng hồi 8% sát thương gây ra; chí mạng hồi thêm 2% máu tối đa.', de: 'Hits heal 8% of damage dealt; crits heal another 2% of max health.' },
  iai: { vi: 'Bạt Đao', en: 'Quickdraw', c: '#d8b45a', d: 'Sau 1,5 giây không đánh trúng, nhát đầu tiên +18% sát thương và phá thủ mạnh hơn.', de: 'After 1.5 s without landing a hit, your first strike deals +18% damage and hits guards harder.' },
  phase: { vi: 'Hư Hoá', en: 'Phase Shift', c: '#b48aff', d: '9% cơ hội hoá hư không, đòn trúng xuyên qua người (tối đa mỗi 4 giây một lần).', de: '9% chance to turn insubstantial and let a hit pass through (at most once every 4 s).' },
  wrath: { vi: 'Long Nộ', en: 'Dragon’s Wrath', c: '#ffcf5a', d: 'Khi máu đầy, lớp vảy hộ thân 120 điểm tự hiện (mỗi 15 giây tối đa một lần). Dưới 40% máu: +15% sát thương, hút máu 5%.', de: 'At full health a 120-point scale ward forms (at most once every 15 s). Below 40% health: +15% damage and 5% lifesteal.' },
  starfall: { vi: 'Tinh Lạc', en: 'Starfall', c: '#9fd0ff', d: 'Cứ 6 đòn trúng, một mảnh sao rơi xuống đối thủ (thêm một đòn) và hồi 10 khí.', de: 'Every 6th hit drops a star shard on the foe (an extra hit) and restores 10 ki.' },
  // thức tỉnh vũ khí / thông thạo
  execute: { vi: 'Đoạt Mệnh', en: 'Executioner', c: '#ff5a5a', d: '+25% sát thương lên đối thủ dưới 30% máu.', de: '+25% damage against foes below 30% health.' },
  momentum: { vi: 'Thế Như Chẻ Tre', en: 'Momentum', c: '#ffb04a', d: 'Mỗi đòn trúng liên tiếp +4% sát thương (tối đa +20%), mất khi ngưng đánh 1,2 giây.', de: 'Each consecutive hit adds +4% damage (max +20%); resets after 1.2 s without hitting.' },
  echo: { vi: 'Dư Ảnh', en: 'Echo', c: '#dfe6f2', d: 'Cứ 4 đòn cận chiến trúng, một bóng ảnh đánh thêm 40% sát thương.', de: 'Every 4th melee hit, an afterimage strikes again for 40% damage.' },
  crush: { vi: 'Nghiền Nát', en: 'Crusher', c: '#c8a06a', d: 'Đòn đánh vào thế thủ phá thủ thêm 35%; trúng đối thủ đang choáng +15% sát thương.', de: 'Hits on a guard deal 35% more guard damage; +15% damage on stunned foes.' },
  bastion: { vi: 'Thành Đồng', en: 'Bastion', c: '#9aa0b5', d: 'Nhận ít hơn 10% sát thương; khi đang đỡ đòn, hồi 3 khí mỗi lần chặn.', de: 'Take 10% less damage; each blocked hit restores 3 ki.' }
};
// nội tại theo nhóm vũ khí: mở khi thông thạo vũ khí 5 sao (state.js) hoặc thức tỉnh vũ khí rèn (gear.js)
export const GROUP_PAS = { blade: 'execute', pole: 'momentum', heavy: 'crush', hand: 'echo', shield: 'bastion', gun: 'execute' };
// số món mỗi bộ trong danh sách id giáp đang mặc (mỗi ô tính một món)
export function asetCounts(ids) { const c = {}, seen = new Set(); for (const id of ids || []) { const a = ARMOR[id]; if (!a || !a.set || seen.has(a.slot)) continue; seen.add(a.slot); c[a.set] = (c[a.set] || 0) + 1; } return c; }
// thưởng bộ: { st: chỉ số cộng thêm, pas: [nội tại], on: [{ id, n, tier }] }
export function asetBonus(ids) {
  const c = asetCounts(ids), st = {}, pas = [], on = [];
  for (const id in c) { const X = ASET[id]; if (!X) continue; let tier = 0; for (const [n, b] of X.b) if (c[id] >= n) { tier++; for (const k in b) st[k] = (st[k] || 0) + b[k]; }
    if (X.pas && c[id] >= 5) pas.push(X.pas); if (tier) on.push({ id, n: c[id], tier }); }
  return { st, pas, on };
}

// chiêu gốc có hiệu ứng vẽ riêng (scene.js đọc s.sig)
const SIG = new Set(["beam", "orb", "bigorb", "ball", "disc", "ki", "flare", "fire", "firefist", "dragon", "breath", "blackfire", "thunder", "raikiri", "storm", "tornado", "windcut", "sword3", "ice", "water", "freeze", "grimoire", "sand", "wall", "quake", "chain", "gravity", "push", "anti", "getsu", "blades", "blink", "omni", "fist", "gatling", "rush", "haki", "clone", "sub", "aura", "gold", "titan", "meteor", "starfall", "omega"]);
for (const s of SKILLS) if (SIG.has(s.id)) s.sig = 1;
const INSP = {"beam": "Kamehameha – Goku (Dragon Ball)", "orb": "Rasengan – Naruto (Naruto)", "bigorb": "Odama Rasengan – Naruto (Naruto)", "ball": "Genki Dama – Goku (Dragon Ball)", "disc": "Kienzan – Krillin (Dragon Ball)", "ki": "Khí đạn liên hoàn – Vegeta (Dragon Ball)", "flare": "Taiyoken – Thiên Xin Hăng, Krillin (Dragon Ball)", "fire": "Katon: Gokakyu – Sasuke (Naruto)", "firefist": "Hiken – Ace (One Piece)", "dragon": "Katon: Ryuka – Sasuke (Naruto)", "breath": "Hỏa Long Gầm – Natsu (Fairy Tail)", "blackfire": "Amaterasu – Itachi, Sasuke (Naruto)", "thunder": "Kirin – Sasuke (Naruto)", "raikiri": "Chidori / Raikiri – Kakashi, Sasuke (Naruto)", "storm": "Gọi bão sét – Enel (One Piece)", "tornado": "Thuật gió – Temari (Naruto)", "windcut": "Phong nhận – Temari (Naruto)", "sword3": "Tam kiếm lưu: Tatsumaki – Zoro (One Piece)", "ice": "Gai băng – Aokiji (One Piece)", "water": "Suiryudan – Zabuza, Kakashi (Naruto)", "freeze": "Ice Age – Aokiji (One Piece)", "grimoire": "Phép ma thư – Black Clover", "sand": "Sabaku Kyu – Gaara (Naruto)", "wall": "Doton: tường đất – Kakashi (Naruto)", "quake": "Trái rung chấn – Râu Trắng (One Piece)", "chain": "Kagemane – Shikamaru (Naruto)", "gravity": "Hố trọng lực – Fujitora (One Piece)", "push": "Shinra Tensei – Pain (Naruto)", "anti": "Kiếm phản ma pháp – Asta (Black Clover)", "getsu": "Getsuga Tensho – Ichigo (Bleach)", "blades": "Mưa kiếm – Gilgamesh (Fate)", "blink": "Shunpo – Bleach", "omni": "Omnislash – Cloud (Final Fantasy VII)", "fist": "Gomu Gomu no Pistol – Luffy (One Piece)", "gatling": "Gomu Gomu no Gatling – Luffy (One Piece)", "rush": "Tatsumaki Senpukyaku – Ryu, Ken (Street Fighter)", "haki": "Haki Bá Vương – Luffy, Shanks (One Piece)", "clone": "Kage Bunshin – Naruto (Naruto)", "sub": "Kawarimi – Naruto", "aura": "Kaioken – Goku (Dragon Ball)", "gold": "Super Saiyan – Goku (Dragon Ball)", "titan": "Susanoo – Itachi, Sasuke (Naruto)", "meteor": "Tengai Shinsei – Madara (Naruto)", "starfall": "Mưa thiên thạch – Madara (Naruto)", "omega": "Final Flash – Vegeta (Dragon Ball)"};
for (const s of SKILLS) if (INSP[s.id]) s.insp = INSP[s.id];
expand(WEAPONS, SKILLS, WGROUP, SGROUP);
export const SKILL = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
export const WEAPON = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
// Tầm thật theo hình vẽ (đo đầu mũi vũ khí trên từng khung đánh của mọi vũ khí – /tmp/ad9/combat/t/tip.mjs + fit5.mjs, sai số trung bình ~4 cm):
// w.vr = khoảng tay cầm → mũi (cm, đã tính cách cầm của từng món); MOVES[id].hr[nhóm] = khoảng tâm thân → tay cầm lúc lưỡi duỗi xa nhất.
// Nhóm tư thế (w.vg): b kiếm/đao · r dao găm cầm ngược · d dao đôi/vuốt · s cán dài · h rìu/búa cán · g đại kiếm/gậy nặng · k khiên/quạt.
// Mép xa hộp đánh = (hr + vr) × tỉ lệ thân → lưỡi chạm thân là trúng: không trúng gió, không chém xuyên người mà không trúng.
// Không có vr (tay không, vuốt, côn, roi, súng, vũ khí "dài ra" như gậy như ý) → giữ công thức tầm cũ theo w.reach.
const VR = { dagger: 40, sword: 76, katana: 85, rapier: 88, great: 111, twin: 54, cleaver: 68, energy: 91, sawblade: 77, spear: 124, staff: 93, trident: 120, halberd: 139, scythe: 86, axe: 82, hammer: 87, mace: 83, bat: 75, anchor: 90, pan: 57, sshield: 68, fan: 37, shortsw: 60, broad: 83, machete: 70, scim: 80, longsw: 103, bamboo: 84, dragonc: 123, serrate: 73, willow: 76, peach: 76, crystal: 86, kukri: 43, twinsw: 62, nodachi: 110, lightsab: 68, lance: 135, longstaff: 93, ji: 131, serpent: 128, magestaff: 97, harpoon: 122, dscythe: 64, oar: 99, broom: 97, daxe: 90, forge: 67, mstar: 95, pillar: 100, club: 75, pipe: 79, wrench: 89, pick: 82, tetsubo: 99, tower: 68, axeshield: 64, ironfan: 37, umbrella: 58, spikesh: 68, monkstaff: 106, gladius: 58, falchion: 74, claymore: 117, zweih: 129, flamberge: 97, estoc: 95, sabre: 81, wakizashi: 64, dao: 72, butterfly: 52, karam: 37, stiletto: 44, obsid: 88, bone: 80, ninjato: 74, vampire: 90, tidesw: 69, lumbersaw: 82, naginata: 142, guandao: 153, pike: 131, bisento: 143, kama: 51, reaper: 100, bostaff: 94, fork: 121, sledge: 84, warpick: 82, battleaxe: 96, tomahawk: 58, anvil: 99, gada: 98, shovel: 85, guitar: 86, sign: 101, bigwok: 57, ship: 89, buckler: 68, legion: 68, mirror: 68, warfan: 37, featherfan: 36, zangetsu: 117, senbon: 85, hyorin: 86, nichirin: 86, thunderk: 85, santoryu: 68, yoru: 124, tessen: 37, triscythe: 86, samehada: 86, kusanagi: 80, antisword: 115, chainsaw: 82, odm: 74 }, RGRIP = { dagger: 1, kukri: 1, karam: 1, stiletto: 1 }, VG = { dagger: 'd', spear: 's', shield: 'k', katana: 'b' };
for (const id in XW_VIS) if (XW_VIS[id][0]) VR[id] = XW_VIS[id][0]; // đợt 24: vũ khí mới mượn tầm vẽ của món cùng hình
for (const w of WEAPONS) if (w.kind === 'melee') { const id = w.el ? w.base : w.id, v = VR[id]; if (!v) continue; const c = weaponClass(w); w.vr = v; w.vg = RGRIP[id] ? 'r' : c === 'heavy' ? ((w.draw || {}).t === 'pole' ? 'h' : 'g') : VG[c] || 'b'; }
const HR = {rapid: { s: 91 }, thrust: { s: 87, b: 98, g: 93, r: 71, d: 89, k: 96, h: 99 }, lungeAtk: { s: 125, b: 120, g: 119, k: 120, r: 65, h: 81, d: 104 }, backSlash: { s: 51, b: 47, g: 47, k: 48, r: 25, h: 39, d: 46 }, lowThrust: { s: 114 }, rise: { s: 36, b: 37, g: 38, k: 41, r: 41, h: 30, d: 41 }, slash: { b: 74, g: 76, k: 88, r: 42, s: 73, h: 67, d: 70 }, slash2: { b: 56, g: 54, k: 44, r: 51, h: 44, d: 26, s: 63 }, spin: { b: 74, s: 72, k: 88, d: 75 }, uppercut: { b: 37, k: 30, r: 57, s: 26, d: 5 }, stepCut: { b: 96, r: 81, d: 86 }, lowSlash: { b: 99, k: 99, r: 42, d: 91 }, smash: { s: 73, g: 78, h: 69, k: 82, b: 82, r: 81 }, cleave: { g: 99, h: 92 }, reap: { g: 117, h: 107 }, poke: { r: 115, b: 116, s: 122, h: 108 }, backstab: { r: 106, b: 100, s: 102, h: 94 }, crush: { r: 101, b: 102, s: 112, h: 100 }, iai: { r: 95, b: 97, s: 104, h: 93 } };
for (const k in HR) MOVES[k].hr = HR[k];
// Bù sát thương sau khi hộp đánh khớp tầm vẽ thật: lưỡi dài được tầm nên giảm nhẹ, tay không/vuốt/xích phải áp sát nên tăng nhẹ (đo bằng đấu cặp AI cùng hạt giống).
const DMG_FIX = {"fist":1.14,"gaunt":1.03,"claws":1.19,"katar":1.08,"tonfa":1.07,"katana":0.94,"twin":0.97,"energy":0.94,"sawblade":0.95,"staff":1.09,"trident":1.14,"halberd":0.86,"kusari":1.04,"whip":1.03,"axe":1.06,"mace":0.87,"bat":0.96,"pan":0.93,"sshield":0.9,"duals":0.95,"smg":0.94,"flamer":1.07,"grenade":1.19,"tesla":1.03,"plasma":0.95,"bombs":1.13,"spikek":1.08,"hookc":1.07,"stoneg":1.11,"bracer":1.14,"tekko":1.07,"shortsw":0.85,"broad":0.88,"machete":0.89,"scim":0.88,"longsw":0.89,"bamboo":0.85,"dragonc":0.89,"serrate":1.06,"crystal":0.9,"kukri":0.9,"twinsw":0.96,"lightsab":0.97,"lance":1.04,"longstaff":1.23,"serpent":0.93,"harpoon":1.05,"dscythe":1.2,"leather":1.09,"ironchain":1.08,"oar":0.94,"broom":1.05,"daxe":0.86,"mstar":0.89,"pillar":0.91,"club":0.91,"pick":0.9,"tetsubo":1.08,"tower":0.92,"axeshield":0.88,"ironfan":1.07,"umbrella":1.11,"hunter":1.08,"assault":1.03,"darts":0.97,"firework":1.08,"taxes":1.03,"brassk":1.07,"tigerc":1.11,"mantis":1.18,"pyrog":1.11,"chainf":1.09,"monkstaff":1.06,"gladius":0.84,"falchion":0.85,"claymore":0.83,"zweih":0.87,"flamberge":0.89,"estoc":1.05,"wakizashi":0.93,"dao":0.9,"stiletto":0.95,"obsid":0.93,"bone":0.82,"ninjato":0.94,"vampire":0.96,"tidesw":0.91,"lumbersaw":0.93,"naginata":0.95,"pike":1.05,"bisento":1.06,"reaper":1.05,"bostaff":1.08,"ruyi":1.06,"fork":0.95,"bullwhip":1.1,"meteorh":1.1,"flail":1.08,"sledge":0.95,"warpick":0.95,"tomahawk":0.96,"anvil":0.91,"gada":0.85,"shovel":0.82,"guitar":0.88,"bigwok":0.87,"ship":1.04,"mirror":0.96,"warfan":1.15,"magnum":1.04,"sniper":1.06,"blunder":1.05,"pdw":0.9,"bolas":1.13,"molotov":1.05,"cryo":1.03,"shinso":1.14,"quincyb":0.95,"nichirin":0.93,"yoru":0.87,"powerpole":1.1,"tessen":1.16,"triscythe":1.08,"samehada":0.93,"kusanagi":0.86,"yoyo":1.14,"rodgon":1.14,"antisword":0.86,"chainsaw":1.11,"odm":0.93,"onepunchg":1.07,"spiritfinger":1.05};
for (const w of WEAPONS) { const m = DMG_FIX[w.el ? w.base : w.id]; if (!m) continue; w.dmgFix = m; if (w.fire) { const o = w.fire.dmg, v = Math.round(o * m); w.fire.dmg = w.fire.boom ? v : o >= 60 ? Math.max(60, v) : Math.min(59, v); } else if (w.dmg) w.dmg = Math.round(w.dmg * m * 1000) / 1000; }
export const ARMOR = Object.fromEntries(ARMORS.map((a) => [a.id, a]));
// gắn bộ + dữ liệu vẽ chung của bộ vào từng món (look.set/mat/c2/trim/glow/fx; look.c giữ màu riêng của món). a.myth: món của bộ thần thoại
for (const X of ASETS) for (const id of X.p) { const a = ARMOR[id]; if (!a) throw new Error('ASETS ' + X.id + ': ' + id); a.set = X.id; if (X.myth) a.myth = 1;
  a.look = { ...a.look, set: X.id, mat: X.mat, c2: X.c2, trim: X.trim, glow: X.glow, fx: X.fx }; }
// món lẻ (không thuộc bộ): dữ liệu vẽ mặc định theo kiểu hình
for (const a of ARMORS) if (!a.set) a.look = { mat: a.look.t === 'boot' || a.look.t === 'sandal' ? 'leather' : 'cloth', c2: '#2a2620', trim: '#8a7a5a', glow: null, fx: null, set: null, ...a.look };
// Nâng cấp chiêu: cấp 1–5, mỗi cấp +15% sát thương, −6% hồi chiêu
export const SKILL_MAX = 5;
export const skillUpCost = (s, lv) => Math.round((s.price || 200) * 0.45 * lv + 120 * lv);

// Bản đồ: w nửa chiều rộng, plats bệ [x, y, rộng], hz mối nguy, fr ma sát
export const MAPS = [
  { id: 'temple', vi: 'Đền Hoàng Hôn', en: 'Sunset Temple', w: 900, plats: [], hz: null, fr: 1, sky: ['#d8987a', '#f0d4b0', '#c88468'], ground: '#3a3034', fog: '#f0cca4' },
  { id: 'bamboo', vi: 'Rừng Trúc', en: 'Bamboo Grove', w: 950, plats: [[-330, -150, 190], [330, -150, 190]], hz: null, fr: 1, sky: ['#a8c8b0', '#e4eedc', '#7aa088'], ground: '#33423a', fog: '#d4e4d0' },
  { id: 'roof', vi: 'Mái Phố Đêm', en: 'Night Rooftops', w: 1000, plats: [[0, -170, 240]], hz: null, fr: 1, sky: ['#14122a', '#34305a', '#4c4470'], ground: '#191824', fog: '#4a4668' },
  { id: 'snow', vi: 'Đỉnh Tuyết', en: 'Snow Peak', w: 900, plats: [[-380, -130, 160], [380, -130, 160]], hz: 'ice', fr: 0.35, sky: ['#b8cce4', '#eef2f8', '#a4b8d4'], ground: '#c4ccd8', fog: '#eef2f8' },
  { id: 'volcano', vi: 'Lò Dung Nham', en: 'Magma Forge', w: 880, plats: [[0, -160, 220]], hz: 'lava', fr: 1, sky: ['#2a1412', '#6a2e22', '#a8502a'], ground: '#2a1a18', fog: '#d8784a' },
  { id: 'storm', vi: 'Thung Lũng Sấm', en: 'Storm Valley', w: 960, plats: [[-300, -140, 170], [300, -140, 170]], hz: 'storm', fr: 1, sky: ['#1f2438', '#4a5070', '#6a7090'], ground: '#1f2234', fog: '#8a90b0' },
  { id: 'sakura', vi: 'Đảo Anh Đào', en: 'Blossom Isle', w: 900, plats: [], hz: 'wind', fr: 1, sky: ['#e8c4d0', '#f6eef0', '#d8aab8'], ground: '#4a3c42', fog: '#f4e2e8' },
  { id: 'void', vi: 'Hư Không', en: 'The Void', w: 1000, plats: [[-360, -170, 170], [0, -260, 170], [360, -170, 170]], hz: 'void', fr: 1, sky: ['#0a0818', '#1e1a38', '#3a2c5c'], ground: '#16141e', fog: '#6a5aa8' },
  { id: 'desert', vi: 'Phế Tích Hoàng Hôn', en: 'Dusk Ruins', w: 940, plats: [[-340, -150, 180], [340, -150, 180]], hz: null, fr: 1, sky: ['#5a4060', '#e0a070', '#c8804a'], ground: '#7a5c44', fog: '#e8b088' },
  { id: 'cavern', vi: 'Động Pha Lê', en: 'Crystal Cavern', w: 900, plats: [[0, -170, 220]], hz: null, fr: 1, sky: ['#0a141c', '#183440', '#4a98a8'], ground: '#1c2830', fog: '#5a9aa8' },
  { id: 'shrine', vi: 'Đền Mưa Đêm', en: 'Rain Shrine', w: 950, plats: [], hz: null, fr: 1, sky: ['#0a0e1a', '#24304a', '#d8463a'], ground: '#2a2e3a', fog: '#7a88a8' },
  { id: 'field', vi: 'Cổ Chiến Trường', en: 'Ancient Battlefield', w: 1000, plats: [[-360, -140, 170], [360, -140, 170]], hz: null, fr: 1, sky: ['#7a7c78', '#cdc8b4', '#8a6a4a'], ground: '#3e3a30', fog: '#d8d4c4' },
  { id: 'dojo', vi: 'Sân Võ Đường', en: 'Training Yard', w: 900, plats: [], hz: null, fr: 1, sky: ['#7f8d9c', '#d6d2c6', '#8a6a4c'], ground: '#6a5240', fog: '#e4ded0' }
];
export const MAP = Object.fromEntries(MAPS.map((m) => [m.id, m]));

// Vùng phiêu lưu (theo thứ tự bản đồ). mob: loại quái [loài, vũ khí, chiêu, cấp], boss: trùm canh cổng sang vùng sau
export const REGIONS = [
  { map: 'temple', vi: 'Làng Khởi Đầu', en: 'Starting Village', len: 2600, lv: 1, mob: [['slime'], ['bandit', 'fist'], ['bandit', 'dagger'], ['wolf']], boss: ['bandit', 'staff', ['orb'], 'Trưởng Làng Cướp', 'Bandit Chief'] },
  { map: 'bamboo', vi: 'Rừng Trúc', en: 'Bamboo Grove', len: 3000, lv: 3, mob: [['wolf'], ['bandit', 'katana'], ['bandit', 'bow'], ['bat']], boss: ['bandit', 'great', ['orb', 'fist'], 'Đao Sư Bạch Hổ', 'White Tiger Master'] },
  { map: 'roof', vi: 'Phố Đêm', en: 'Night City', len: 3200, lv: 6, mob: [['bandit', 'pistol'], ['bandit', 'twin', ['blink']], ['bat'], ['bandit', 'smg']], boss: ['bandit', 'rifle', ['blink', 'chain', 'beam'], 'Xạ Thủ Bóng Đêm', 'Night Marksman'], mod: { atk: 0.85 } },
  { map: 'snow', vi: 'Đỉnh Tuyết', en: 'Snow Peak', len: 3200, lv: 9, mob: [['wolf'], ['golem'], ['bandit', 'spear', ['ice']], ['spirit']], boss: ['bandit', 'staff', ['ice', 'freeze', 'shield', 'beam'], 'Pháp Sư Băng Hà', 'Glacier Mage'] },
  { map: 'volcano', vi: 'Lò Dung Nham', en: 'Magma Forge', len: 3400, lv: 12, mob: [['golem'], ['slime'], ['bandit', 'axe', ['fire']], ['bandit', 'bazooka']], boss: ['bandit', 'hammer', ['meteor', 'firefist', 'aura'], 'Chiến Thần Dung Nham', 'Magma Warlord'], mod: { atk: 0.93 } },
  { map: 'storm', vi: 'Thung Lũng Sấm', en: 'Storm Valley', len: 3400, lv: 15, mob: [['spirit'], ['bat'], ['bandit', 'shotgun', ['thunder']], ['bandit', 'katana', ['raikiri']]], boss: ['bandit', 'spear', ['thunder', 'storm', 'raikiri', 'aura'], 'Chúa Tể Sấm Sét', 'Storm Sovereign'] },
  { map: 'sakura', vi: 'Đảo Anh Đào', en: 'Blossom Isle', len: 3400, lv: 18, mob: [['spirit'], ['bandit', 'fan', ['windcut']], ['bandit', 'whip'], ['wolf']], boss: ['bandit', 'trident', ['water', 'sword3', 'clone', 'heal'], 'Nữ Hoàng Hoa', 'Blossom Empress'] },
  { map: 'void', vi: 'Hư Không', en: 'The Void', len: 3600, lv: 22, mob: [['spirit'], ['golem'], ['bandit', 'scythe', ['gravity']], ['bandit', 'energy', ['blink', 'omni']]], boss: ['bandit', 'great', ['ball', 'gravity', 'omega', 'clone', 'gold'], 'Hư Không Vương', 'King of the Void'], mod: { atk: 0.8, def: 1.08 } },
  // Hồi sau (vùng 9–12, mở sau khi hạ Hư Không Vương). Trường thêm (chỉ adv.js đọc): tint màu quái theo loài · bn tên quái riêng vùng [vi, en]
  //   aff: thuộc tính tinh anh hay gặp ở vùng · mod: hệ số atk/def/spd cho mọi quái vùng · shop: hàng của cửa hàng vùng (w/s: id gốc, gom mọi bản nguyên tố; a: id giáp)
  { map: 'desert', vi: 'Phế Tích Hoàng Hôn', en: 'Dusk Ruins', len: 3600, lv: 25, mob: [['wolf'], ['golem'], ['bandit', 'scim', ['sand']], ['bandit', 'katar', ['sunbr']], ['bandit', 'sawblade']],
    tint: { wolf: '#a8845a', golem: '#9a7a52', slime: '#8a6a3a', spirit: '#d09060', bat: '#5a4234' }, bn: { wolf: ['Linh Cẩu Cát', 'Sand Jackal'], golem: ['Tượng Đá Cổ', 'Ruin Colossus'] }, aff: ['burn', 'giant', 'swift'], mod: { spd: 1.06 },
    shop: { w: ['scim', 'katar', 'sawblade', 'serpent', 'bisento', 'claymore', 'flamberge', 'thundermaul', 'pilefist'], s: ['sand', 'sunbr', 'meteor', 'flamek', 'firemine', 'venomflask'], a: ['f7', 'h5', 'c5', 'b6', 'g7', 'k7', 'g5', 'k5'] },
    boss: ['bandit', 'bisento', ['sand', 'quake', 'sunbr', 'aura'], 'Thủ Mộ Hoàng Hôn', 'Warden of the Dusk Tomb'] },
  { map: 'cavern', vi: 'Động Pha Lê', en: 'Crystal Cavern', len: 3600, lv: 28, mob: [['bat'], ['golem'], ['spirit'], ['bandit', 'hyorin', ['ice']], ['bandit', 'obsid', ['wall']]],
    tint: { bat: '#3a5a68', golem: '#6a9aa8', spirit: '#a8d0dc', slime: '#3a7a8a', wolf: '#7a9aa4' }, bn: { golem: ['Người Pha Lê', 'Crystal Golem'], bat: ['Dơi Lam Ngọc', 'Sapphire Bat'] }, aff: ['frost', 'ward', 'iron'], mod: { def: 0.92 },
    shop: { w: ['crystal', 'hyorin', 'obsid', 'freeze', 'tetsubo', 'ji', 'drilllance'], s: ['icedrag', 'ice', 'wall', 'rock', 'freeze', 'avalanche', 'frostdomain'], a: ['h6', 'b4', 'b7', 'c4', 'b6r', 'g6r', 'f6r', 'k6r'] },
    boss: ['bandit', 'crystal', ['ice', 'icedrag', 'wall', 'omni'], 'Mẫu Hậu Pha Lê', 'Crystal Matriarch'] },
  { map: 'shrine', vi: 'Đền Mưa Đêm', en: 'Rain Shrine', len: 3700, lv: 31, mob: [['spirit'], ['wolf'], ['bandit', 'nodachi', ['raikiri']], ['bandit', 'kusanagi', ['windcut']], ['bandit', 'reaper', ['blackfire']]],
    tint: { spirit: '#c8604a', wolf: '#2a2e3a', bat: '#3a2a3a', golem: '#4a4e5a', slime: '#7a3a30' }, bn: { spirit: ['Hồn Đèn Lồng', 'Lantern Wraith'], wolf: ['Sói Mưa Đêm', 'Rainnight Wolf'] }, aff: ['vamp', 'summon', 'swift'], mod: { atk: 1.05 },
    shop: { w: ['nodachi', 'kusanagi', 'reaper', 'senbon', 'santoryu', 'ninjato', 'twindag', 'hookswords'], s: ['raikiri', 'windcut', 'kurotsuki', 'dismantle', 'blackflash', 'kiseal', 'swap'], a: ['h7', 'c5', 'b5', 'f5', 'hS', 'bS', 'gS', 'fS', 'kS', 'cS'] },
    boss: ['bandit', 'zangetsu', ['raikiri', 'windcut', 'kamui', 'clone'], 'Kiếm Quỷ Vũ Dạ', 'Rainnight Blade Demon'] },
  { map: 'field', vi: 'Cổ Chiến Trường', en: 'Ancient Battlefield', len: 3800, lv: 34, mob: [['golem'], ['spirit'], ['wolf'], ['bandit', 'guandao', ['haki']], ['bandit', 'zweih', ['titan']]],
    tint: { golem: '#6a6254', spirit: '#e8e0c8', wolf: '#4a3a2a', bat: '#5a5048', slime: '#a89a7a' }, bn: { golem: ['Chiến Tượng Rỉ Sét', 'Rusted War Effigy'], spirit: ['Hồn Lính Cổ', 'Ancient Soldier Soul'], wolf: ['Sói Chiến Trường', 'Battlefield Wolf'] }, aff: ['regen', 'thorns', 'summon', 'berserk'], mod: { def: 0.95 },
    shop: { w: ['guandao', 'zweih', 'gada', 'anchor', 'lightsab', 'dscythe', 'zangetsu', 'cycloneaxe', 'gunblade'], s: ['titan', 'starfall', 'asura', 'haki', 'gold', 'skyfist', 'bladearray'], a: ['h7', 'b7', 'f7', 'c7', 'hD', 'bD', 'gD', 'fD', 'kD', 'cD'] },
    boss: ['bandit', 'guandao', ['titan', 'gravity', 'starfall', 'haki', 'heal'], 'Chiến Hồn Nguyên Thủy', 'The First War Soul'] }
];
// Quái thú: hp hệ số máu, sp tốc độ, bay, đòn chính
export const BEASTS = {
  slime: { vi: 'Nhớt', en: 'Slime', hp: 0.35, sp: 0.6, atk: 'bite', reach: 40, sc: 0.75, hw: 30, hh: 62, dmg: 0.8 },
  wolf: { vi: 'Sói', en: 'Wolf', hp: 0.45, sp: 1.25, atk: 'bite', reach: 50, sc: 0.9, hw: 40, hh: 76, dmg: 0.9 },
  bat: { vi: 'Dơi', en: 'Bat', hp: 0.3, sp: 1, atk: 'bite', reach: 40, sc: 0.7, fly: 1, hw: 26, hh: 56, dmg: 0.7 },
  golem: { vi: 'Người Đá', en: 'Golem', hp: 1.4, sp: 0.55, atk: 'slam', reach: 90, sc: 1.4, hw: 30, hh: 150, dmg: 1.1 },
  spirit: { vi: 'Hồn Ma', en: 'Spirit', hp: 0.5, sp: 0.8, atk: 'bite', reach: 40, sc: 0.85, fly: 1, cast: 'kiball', hw: 24, hh: 96, dmg: 0.8 }
};

// Chiến dịch "Hồn Kiếm Thanh Phong": 6 chương × 5 trận, trận cuối là trùm. Mỗi chương có truyện ngắn (story: mở đầu / kết chương),
// mỗi trận: say (lời đối thủ trước trận), rule (luật trận – rules.js), obj (2 mục tiêu sao; thắng = sao 1), map (đấu trường riêng),
// alt (chọn lối đi trước trận: mỗi lối một bản đồ + luật khác nhau). Tên đối thủ là khoá của AI_STYLE / BOSS_KIT – đừng đổi.
// Mục tiêu: [loại, n] – hp: còn ≥ n% máu · time: thắng trong n giây · parry/pdodge/combo/counter/punish/throw/feint/clash/fin/kick/skill: số lần
//   noskill: không dùng tuyệt chiêu · rage: kích Nộ Hồn · ally: đồng đội còn sống
const E = (name, en, w, s, lv, hp = 1, extra = {}) => ({ name, en, w, s, lv, hp, ...extra });
const say = (vi, en) => [vi, en];
export const CAMPAIGN = [
  { map: 'bamboo', vi: 'Chương 1 · Rừng Trúc', en: 'Chapter 1 · Bamboo Grove', t: ['Lửa Trong Rừng Trúc', 'Fire in the Bamboo'],
    story: { intro: ['Đêm qua võ đường Thanh Phong bốc cháy. Sư phụ ngã xuống, thanh Hồn Kiếm – nơi giữ chiến hồn của bao đời chưởng môn – bị cướp mất. Dấu chân bọn cướp dẫn vào rừng trúc.', 'Last night the Clear Wind school burned. Your master fell, and the Soul Blade – vessel of every past grandmaster’s war soul – was stolen. The raiders’ tracks lead into the bamboo.'],
      outro: ['Đao Sư Bạch Hổ quỳ xuống: “Ta chỉ là kẻ được thuê. Kẻ trả tiền đeo mặt nạ không mặt, bắn súng từ trên mái phố.” Mảnh hồn đầu tiên đã không còn ở đây.', 'The White Tiger Master kneels: “I was only hired. The one who paid wore a faceless mask and shot from the city rooftops.” The first soul shard is already gone.'] },
    fights: [
      E('Kẻ Cướp Đường', 'Road Bandit', 'fist', [], 1, 0.6, { col: '#9aa0b5', say: say('Võ đường cháy rụi rồi, nhóc. Để cái túi lại!', 'Your school is ashes, kid. Leave the bag!'), obj: [['hp', 50], ['combo', 3]] }),
      E('Võ Sinh Áo Xám', 'Grey Pupil', 'dagger', ['blink'], 2, 0.75, { col: '#8a93a8', say: say('Sư phụ ngươi dạy chậm quá. Để ta dạy nhanh.', 'Your master taught too slowly. Let me teach you fast.'), obj: [['parry', 1], ['hp', 40]] }),
      E('Thợ Săn Trúc', 'Bamboo Hunter', 'bow', ['orb'], 2, 0.8, { col: '#5fb47a', say: say('Trong rừng này, mũi tên của ta tới trước bước chân ngươi.', 'In this grove my arrows arrive before your footsteps.'), obj: [['fin', 1], ['hp', 45]],
        alt: [{ vi: 'Lối mòn rậm', en: 'Thicket trail', d: ['Lối hẹp giữa thân trúc: cung thủ không lùi được xa', 'A narrow trail between stalks: the archer cannot back away'], map: 'bamboo', rule: { narrow: 640 } },
          { vi: 'Bãi trống ven đền', en: 'Temple clearing', d: ['Sân rộng, gió lùa từng cơn đẩy cả hai', 'Wide ground, gusts shove both fighters'], map: 'temple', rule: { hz: 'wind' } }] }),
      E('Côn Đồ', 'Brawler', 'nunchaku', ['fire'], 3, 0.9, { col: '#c97a3a', say: say('Một mình à? Bọn ta thì không.', 'Alone? We aren’t.'), obj: [['throw', 1], ['hp', 35]],
        rule: { pair: [E('Đàn Em Côn Đồ', 'Brawler’s Lackey', 'fist', [], 2, 0.45, { col: '#7a6a5a' })] } }),
      E('Đao Sư Bạch Hổ', 'White Tiger Master', 'great', ['orb', 'fist'], 4, 1.35, { boss: 1, sc: 1.18, col: '#f2f2f2', say: say('Đao của ta chém gãy cả trúc lẫn người. Quay về đi.', 'My blade cuts bamboo and men alike. Turn back.'), obj: [['punish', 2], ['hp', 40]],
        rule: { summon: { at: 0.5, t: ['Đệ tử Bạch Hổ xông vào!', 'A Tiger disciple charges in!'], foes: [E('Đệ Tử Bạch Hổ', 'Tiger Disciple', 'staff', [], 2, 0.4, { col: '#d8d2c4' })] } } })
    ] },
  { map: 'roof', vi: 'Chương 2 · Mái Phố Đêm', en: 'Chapter 2 · Night Rooftops', t: ['Thành Phố Không Ngủ', 'The Sleepless City'],
    story: { intro: ['Thành phố không bao giờ tắt đèn. Trên mái ngói, những kẻ đeo mặt nạ của Hư Môn canh giữ đường đi của Xạ Thủ Bóng Đêm.', 'The city never turns its lamps off. Across the tiles, masked agents of the Void Gate guard the Night Marksman’s trail.'],
      outro: ['Chiếc mặt nạ vỡ của Xạ Thủ khắc ấn Hư Môn. Trong túi hắn: bản đồ lên Đỉnh Tuyết, nơi mảnh hồn thứ hai đang được “thanh tẩy”.', 'The Marksman’s broken mask bears the Void Gate seal. In his pouch: a map to Snow Peak, where the second shard is being “purified”.'] },
    fights: [
      E('Tay Súng Đường Phố', 'Street Gunner', 'pistol', ['blink'], 3, 0.9, { col: '#e8536f', say: say('Chạy đi. Mái này hẹp lắm.', 'Run. These roofs are narrow.'), obj: [['pdodge', 1], ['time', 60]], rule: { narrow: 640 } }),
      E('Sát Thủ Mặt Nạ', 'Masked Assassin', 'twin', ['blink', 'clone'], 4, 0.95, { col: '#8a5ad8', say: say('Ngươi sẽ không kịp thấy nhát thứ hai.', 'You won’t see the second cut.'), obj: [['counter', 1], ['hp', 45]], rule: { time: 75 } }),
      E('Vệ Sĩ Găng Sắt', 'Iron Bodyguard', 'gaunt', ['shield', 'fist'], 4, 1.1, { col: '#8a93a8', say: say('Không ai qua cánh cửa này.', 'Nobody passes this door.'), obj: [['throw', 1], ['hp', 40]],
        alt: [{ vi: 'Cửa chính', en: 'Front door', d: ['Hai vệ sĩ cùng gác – đông người nhưng thoáng', 'Two guards at once – crowded but open ground'], map: 'roof', rule: { pair: [E('Vệ Sĩ Gác Cửa', 'Door Guard', 'tonfa', [], 3, 0.5, { col: '#6a7080' })] } },
          { vi: 'Ngõ mưa sau đền', en: 'Rain alley', d: ['Một chọi một, nhưng mưa lạnh: khí không tự hồi – lấy khí bằng đòn đánh', 'One on one, but the cold rain stops ki regen – earn ki by landing hits'], map: 'shrine', rule: { noki: 1 } }] }),
      E('Kẻ Phun Lửa', 'Fire Spitter', 'flamer', ['fire', 'breath'], 5, 1, { col: '#ff7a3a', say: say('Hai đứa à? Càng nhiều củi càng cháy to.', 'Two of you? More firewood, bigger fire.'), obj: [['ally', 1], ['combo', 5]],
        rule: { ally: E('Người Đưa Tin', 'Courier', 'dagger', ['blink'], 4, 0.75, { col: '#5a7a9a' }) } }),
      E('Xạ Thủ Bóng Đêm', 'Night Marksman', 'rifle', ['blink', 'chain', 'beam'], 5, 1.1, { boss: 1, sc: 1.1, col: '#5ad8ff', say: say('Một phát. Một mạng. Mưa giông sẽ che tiếng súng.', 'One shot, one life. The storm will cover the sound.'), obj: [['pdodge', 2], ['hp', 40]], rule: { hz: 'storm' } })
    ] },
  { map: 'snow', vi: 'Chương 3 · Đỉnh Tuyết', en: 'Chapter 3 · Snow Peak', t: ['Tu Viện Băng Phong', 'The Frozen Monastery'],
    story: { intro: ['Tu viện trên đỉnh tuyết từng giữ một mảnh chiến hồn. Giờ các nhà sư đánh như bị thôi miên, mắt phủ sương giá.', 'The monastery on the peak once guarded a war-soul shard. Now its monks fight as if entranced, eyes glazed with frost.'],
      outro: ['Băng tan khỏi mắt Pháp Sư. “Họ mang mảnh hồn xuống Lò Dung Nham… để nung chảy và rèn lại thành vũ khí.”', 'The frost leaves the Mage’s eyes. “They took the shard down to the Magma Forge… to melt it and reforge it into a weapon.”'] },
    fights: [
      E('Lính Gác Núi', 'Mountain Guard', 'spear', ['ice'], 5, 1, { col: '#9fe3ff', say: say('Đèo này có hai người gác. Ngươi sẽ gặp cả hai.', 'Two guards hold this pass. You’ll meet both.'), obj: [['hp', 35], ['parry', 2]],
        rule: { tag: [E('Lính Canh Đèo', 'Pass Sentry', 'spear', [], 4, 0.55, { col: '#bfe6f2' })] } }),
      E('Nữ Cung Thủ Tuyết', 'Snow Archer', 'crossbow', ['ice', 'tornado'], 4, 0.7, { col: '#cfe6ff', say: say('Hơi thở ngươi đóng băng trước khi chạm tới ta.', 'Your breath will freeze before it reaches me.'), obj: [['pdodge', 1], ['time', 70]], rule: { noki: 1 } }),
      E('Võ Tăng', 'Warrior Monk', 'staff', ['heal', 'orb', 'rush'], 6, 0.92, { col: '#f2c14e', say: say('Chùa có luật của chùa.', 'The temple keeps its own law.'), obj: [['feint', 1], ['hp', 45]],
        alt: [{ vi: 'Chính điện', en: 'Main hall', d: ['Luật chùa: cả hai đều không được dùng tuyệt chiêu', 'Temple law: neither fighter may use skills'], map: 'shrine', rule: { seal: 2 } },
          { vi: 'Sân tuyết', en: 'Snow court', d: ['Tự do ra chiêu, nhưng băng trơn và nhà sư tự hồi máu khi được nghỉ', 'Skills allowed, but the ice is slick and the monk heals whenever he gets a breather'], map: 'snow', rule: { regen: 0.006 } }] }),
      E('Thợ Rèn Băng', 'Frost Smith', 'hammer', ['freeze', 'shield'], 5, 0.85, { col: '#7ab8ff', say: say('Thép tốt phải qua búa. Người cũng vậy.', 'Good steel must pass the hammer. So must men.'), obj: [['clash', 1], ['punish', 1]], rule: { wound: 0.75 } }),
      E('Pháp Sư Băng Hà', 'Glacier Mage', 'freeze', ['ice', 'water', 'shield', 'beam'], 6, 1.7, { boss: 1, sc: 1.12, col: '#9fe3ff', say: say('Mọi linh hồn đều sẽ yên lặng dưới băng.', 'Every soul falls quiet under the ice.'), obj: [['pdodge', 2], ['hp', 35]],
        rule: { summon: { at: 0.5, t: ['Người đá trong băng thức dậy!', 'A golem breaks out of the ice!'], foes: [{ beast: 'golem', lv: 5, hp: 0.55, dmgMul: 0.6, name: ['Người Đá Băng', 'Ice Golem'] }] } } })
    ] },
  { map: 'volcano', vi: 'Chương 4 · Lò Dung Nham', en: 'Chapter 4 · Magma Forge', t: ['Lò Rèn Hồn', 'The Soul Forge'],
    story: { intro: ['Sâu trong lòng núi lửa, Hư Môn nung chảy những mảnh chiến hồn để rèn vũ khí cho một đội quân. Tiếng búa vang như nhịp tim.', 'Deep inside the volcano the Void Gate melts war-soul shards into weapons for an army. The hammers beat like a heart.'],
      outro: ['Lò tắt. Thanh kiếm vừa rèn đã bị mang đi – về Thung Lũng Sấm, nơi Chúa Tể Sấm Sét đang xé rách bầu trời.', 'The forge goes dark. The freshly forged blade is gone – carried to Storm Valley, where the Storm Sovereign is tearing the sky open.'] },
    fights: [
      E('Lính Đúc Thép', 'Forge Soldier', 'axe', ['fire'], 6, 0.95, { col: '#ff7a3a', say: say('Thêm một kẻ cho lò.', 'One more for the furnace.'), obj: [['fin', 1], ['hp', 45]],
        rule: { pair: [E('Thợ Đúc', 'Foundry Hand', 'fist', [], 3, 0.35, { col: '#8a5a3a' })] } }),
      E('Pháo Thủ', 'Cannoneer', 'bazooka', ['wall', 'blink'], 7, 1.05, { col: '#4f6a3a', say: say('Hầm này hẹp. Đạn của ta thì không.', 'This tunnel is narrow. My shells aren’t.'), obj: [['time', 50], ['hp', 45]], rule: { narrow: 620 } }),
      E('Song Kiếm Lửa', 'Flame Duelist', 'twin', ['dragon', 'blink', 'aura'], 7, 1.1, { col: '#ff5a3a', say: say('Hai lưỡi, một ngọn lửa.', 'Two blades, one flame.'), obj: [['counter', 2], ['hp', 40]],
        alt: [{ vi: 'Cầu dung nham', en: 'Lava bridge', d: ['Dung nham phun lên ngẫu nhiên – thấy vạch đỏ thì tránh', 'Lava erupts at random – step off the red marks'], map: 'volcano', rule: {} },
          { vi: 'Kho vũ khí nguội', en: 'Cold armoury', d: ['Không dung nham, nhưng hắn đã kịp khai hào quang (+40% sát thương lúc đầu trận)', 'No lava, but he lit his aura first (+40% damage early on)'], map: 'desert', rule: { aura: 10 } }] }),
      E('Đấu Sĩ Lưỡi Hái', 'Reaper', 'scythe', ['chain', 'blackfire'], 7, 1.2, { col: '#3d3560', say: say('Một nhát. Không cần nhát thứ hai.', 'One stroke. There is no second.'), obj: [['parry', 1], ['noskill', 1]], rule: { duel: 0.3 } }),
      E('Chiến Thần Dung Nham', 'Magma Warlord', 'hammer', ['meteor', 'firefist', 'aura', 'quake'], 8, 1.45, { boss: 1, sc: 1.25, col: '#ff8a3a', say: say('Lò sắp nổ. Ngươi và ta – chỉ một người bước ra.', 'The forge is about to blow. You or I – only one walks out.'), obj: [['clash', 1], ['hp', 30]], rule: { time: 120 } })
    ] },
  { map: 'storm', vi: 'Chương 5 · Thung Lũng Sấm', en: 'Chapter 5 · Storm Valley', t: ['Bầu Trời Rách', 'The Torn Sky'],
    story: { intro: ['Bầu trời trên thung lũng nứt toác như tấm lụa cũ. Mỗi tia sét lại khoét rộng cánh cửa dẫn vào Hư Không.', 'The sky over the valley splits like old silk. Every bolt widens the door into the Void.'],
      outro: ['Chúa Tể Sấm Sét gục xuống, nhưng cánh cửa đã mở. Phía bên kia, Hư Không Vương đang chờ cùng thanh Hồn Kiếm của sư phụ.', 'The Storm Sovereign falls, but the door is open. On the other side, the King of the Void waits with your master’s Soul Blade.'] },
    fights: [
      E('Kỵ Sĩ Sấm', 'Thunder Knight', 'sshield', ['thunder', 'shield'], 7, 1.2, { col: '#f2e14e', say: say('Khiên của ta chưa từng vỡ.', 'My shield has never broken.'), obj: [['throw', 2], ['hp', 45]] }),
      E('Xạ Thủ Hoa Cải', 'Shotgunner', 'shotgun', ['blink', 'thunder'], 7, 0.9, { col: '#5a4636', say: say('Đứng yên. Bạn ta ngắm chưa xong.', 'Hold still. My friend is still aiming.'), obj: [['pdodge', 2], ['hp', 40]],
        rule: { pair: [E('Lính Bắn Tỉa', 'Sharpshooter', 'bow', [], 5, 0.35, { col: '#6a5a40' })] } }),
      E('Phù Thủy Gió', 'Wind Witch', 'stars', ['tornado', 'windcut', 'clone'], 8, 1.15, { col: '#bdf2dc', say: say('Gió là của ta. Ngươi chỉ đang mượn nó để thở.', 'The wind is mine. You only borrow it to breathe.'), obj: [['combo', 6], ['hp', 40]],
        alt: [{ vi: 'Đỉnh gió', en: 'Wind crest', d: ['Gió giật đổi chiều liên tục', 'Gusts that keep changing direction'], map: 'sakura', rule: {} },
          { vi: 'Lòng thung lũng', en: 'Valley floor', d: ['Sét đánh xuống ngẫu nhiên và chỉ có 90 giây', 'Random lightning and only 90 seconds'], map: 'storm', rule: { time: 90 } }] }),
      E('Ảnh Vệ', 'Shadow Warden', 'katana', ['clone', 'raikiri', 'sub'], 8, 1.2, { col: '#a99be0', say: say('Ta là cái bóng của ngươi. Ngươi đánh thế nào, ta đánh thế ấy.', 'I am your shadow. However you fight, so do I.'), obj: [['feint', 1], ['punish', 2]], rule: { mirror: 1 } }),
      E('Chúa Tể Sấm Sét', 'Storm Sovereign', 'halberd', ['thunder', 'storm', 'aura', 'raikiri'], 9, 1.2, { boss: 1, sc: 1.22, col: '#f2e14e', say: say('Trời đã rách. Không ai khâu lại được nữa.', 'The sky is torn. No one can mend it now.'), obj: [['parry', 3], ['hp', 30]],
        rule: { summon: { at: 0.35, t: ['Lính sấm lao xuống trợ chiến!', 'A storm soldier dives in to help!'], foes: [E('Lính Sấm', 'Storm Soldier', 'spear', [], 5, 0.25, { col: '#f2e14e' })] } } })
    ] },
  { map: 'void', vi: 'Chương 6 · Hư Không', en: 'Chapter 6 · The Void', t: ['Cửa Hư Không', 'The Void Gate'],
    story: { intro: ['Không trời, không đất, chỉ những bậc đá trôi giữa bóng tối. Mỗi bước đi, bạn nghe tiếng sư phụ gọi từ trong thanh kiếm bị giam.', 'No sky, no ground – only stone steps drifting in the dark. With every step you hear your master calling from the imprisoned blade.'],
      outro: ['Hư Không Vương tan thành bụi sao. Thanh Hồn Kiếm rơi vào tay bạn, ấm như bàn tay người thầy cũ. Chiến hồn các đời chưởng môn trở về – và từ nay, bạn là người giữ kiếm.', 'The King of the Void scatters into starlight. The Soul Blade falls into your hand, warm as your old master’s grip. The war souls return home – and from now on, you are the keeper of the blade.'] },
    fights: [
      E('Bóng Hư Không', 'Void Shade', 'scythe', ['gravity', 'blink'], 9, 1.3, { col: '#6c58bf', say: say('Một cái bóng ngã xuống, cái bóng khác đứng lên.', 'One shade falls, another rises.'), obj: [['hp', 35], ['combo', 6]],
        rule: { tag: [E('Bóng Thứ Hai', 'Second Shade', 'scythe', ['blink'], 8, 0.5, { col: '#4c3a8f' })] } }),
      E('Thủ Thư Cấm', 'Forbidden Librarian', 'staff', ['grimoire', 'anti', 'heal'], 9, 1.15, { col: '#c9a46a', say: say('Ở thư viện này, chiêu thức của ngươi thuộc về ta.', 'In this library, your techniques belong to me.'), obj: [['counter', 2], ['time', 75]], rule: { seal: 1 } }),
      E('Kiếm Thánh Sa Ngã', 'Fallen Swordsaint', 'katana', ['getsu', 'omni', 'gold'], 9, 1.2, { col: '#e8536f', say: say('Ta từng là học trò của sư phụ ngươi.', 'I was once your master’s student.'), obj: [['clash', 2], ['parry', 2]],
        alt: [{ vi: 'Cầu ánh trăng', en: 'Moonlit bridge', d: ['Nhất kiếm định sinh tử: cả hai chỉ còn 30% máu', 'One cut decides it: both start at 30% health'], map: 'void', rule: { duel: 0.3 } },
          { vi: 'Điện đổ nát', en: 'Ruined hall', d: ['Đủ máu, nhưng hắn đã khai hào quang', 'Full health, but he has lit his aura'], map: 'shrine', rule: { aura: 6 } }] }),
      E('Pháo Đài Sống', 'Living Fortress', 'minigun', ['wall', 'meteor', 'titan'], 10, 1.6, { col: '#5a5470', say: say('Đạn đã lên nòng. Chín mươi giây nữa, cánh cửa đóng lại mãi mãi.', 'Rounds chambered. In ninety seconds the door closes forever.'), obj: [['pdodge', 2], ['hp', 35]], rule: { time: 90 } }),
      E('Hư Không Vương', 'King of the Void', 'energy', ['ball', 'gravity', 'omega', 'clone', 'gold'], 10, 1.1, { boss: 1, sc: 1.32, col: '#b48aff', final: 1, say: say('Chiến hồn của thầy ngươi giờ là của ta. Đến lấy đi – nếu đủ sức.', 'Your master’s war soul is mine now. Come take it – if you can.'), obj: [['hp', 25], ['rage', 1]],
        rule: { allyAt: { at: 0.3, t: ['Hồn sư phụ trở về kề vai!', 'Your master’s soul stands beside you!'], spec: E('Hồn Sư Phụ', 'Master’s Soul', 'sword', ['blink'], 10, 0.6, { col: '#d8d0c0', look: { skin: '#c8b8a0', hair: 'topknot', hairC: '#d8d4cc', outfitC: '#d4d2cc', pantsC: '#5a5a62', beard: 'full', belt: '#3a3440' } }) } } })
    ] }
];

// Lối đánh của máy theo tên (cả tên Việt lẫn Anh, vì main.js/adv.js chỉ truyền tên). Tính cách: aggr hung hăng · def phòng thủ · trick láu cá · bal cân bằng.
// Lối riêng của trùm: brute đập phá, hay tụ lực phá thủ · duelist gạt đòn, bắt sơ hở · lancer giữ tầm mũi giáo · trickster quét chân, lăn, nhảy qua đầu · guardian thủ chắc rồi phản đòn
const STY = [
  ['Trưởng Làng Cướp', 'Bandit Chief', 'trickster'], ['Đao Sư Bạch Hổ', 'White Tiger Master', 'brute'], ['Pháp Sư Băng Hà', 'Glacier Mage', 'lancer'],
  ['Chiến Thần Dung Nham', 'Magma Warlord', 'brute'], ['Chúa Tể Sấm Sét', 'Storm Sovereign', 'lancer'], ['Nữ Hoàng Hoa', 'Blossom Empress', 'trickster'], ['Hư Không Vương', 'King of the Void', 'duelist'],
  ['Kẻ Cướp Đường', 'Road Bandit', 'aggr'], ['Võ Sinh Áo Xám', 'Grey Pupil', 'trick'], ['Côn Đồ', 'Brawler', 'aggr'], ['Sát Thủ Mặt Nạ', 'Masked Assassin', 'trickster'],
  ['Vệ Sĩ Găng Sắt', 'Iron Bodyguard', 'guardian'], ['Lính Gác Núi', 'Mountain Guard', 'lancer'], ['Võ Tăng', 'Warrior Monk', 'guardian'], ['Thợ Rèn Băng', 'Frost Smith', 'brute'],
  ['Lính Đúc Thép', 'Forge Soldier', 'aggr'], ['Song Kiếm Lửa', 'Flame Duelist', 'aggr'], ['Đấu Sĩ Lưỡi Hái', 'Reaper', 'lancer'], ['Kỵ Sĩ Sấm', 'Thunder Knight', 'guardian'],
  ['Ảnh Vệ', 'Shadow Warden', 'duelist'], ['Bóng Hư Không', 'Void Shade', 'trick'], ['Thủ Thư Cấm', 'Forbidden Librarian', 'def'], ['Kiếm Thánh Sa Ngã', 'Fallen Swordsaint', 'duelist']
];
export const AI_STYLE = {}; for (const [vi, en, st] of STY) { AI_STYLE[vi] = st; AI_STYLE[en] = st; }
// Quái phiêu lưu theo nghề (tên ở adv.js): mỗi nghề một lối đánh nhận ra được ngay. Cột 3: lối đánh (AI_STYLE) · cột 4: chỉnh hồ sơ máy (cộng thêm vào aiProfile)
//   Thảo Khấu – kẻ cuồng chiến: lao vào đập tràng dài, ít đỡ · Lính Đánh Thuê – khiên thủ: rùa chắc, đỡ xong phản đòn · Kẻ Lang Thang – thăm dò: đâm lao người từ xa, bị áp sát thì chém lùi
//   Sát Thủ – phục kích: lăn áp sát, quét chân, nhảy qua đầu · Đạo Tặc – đánh rồi chạy: một nhát rồi lùi ngay · Võ Sĩ Lạc – kiếm khách: kiên nhẫn, gạt đòn, bắt sơ hở
//   (hệ đòn mới: kick/fin/low/ohm/thr/duck/hop/gErr cộng thêm như trên – cuồng chiến đá kết chuỗi · khiên thủ ngồi đỡ chắc rồi ném · thăm dò đâm thấp · phục kích trượt quét chân · đánh rồi chạy đá thăm dò · kiếm khách đọc tầm đòn)
const MOB = [['Thảo Khấu', 'Bandit', 'brute', { arch: 'rush', aggr: 0.3, def: -0.15, back: -0.1, str: 1, kick: 0.1, fin: 0.15 }], ['Lính Đánh Thuê', 'Mercenary', 'guardian', { arch: 'wall', def: 0.2, aggr: -0.25, punish: 0.15, thr: 0.15, gErr: -0.08 }],
  ['Kẻ Lang Thang', 'Drifter', 'bal', { arch: 'poke', mix: 0.15, low: 0.1 }], ['Sát Thủ', 'Assassin', 'trickster', { arch: 'ambush', dodge: 0.3, mix: 0.3, aggr: 0.1, low: 0.12, ohm: 0.06 }],
  ['Đạo Tặc', 'Thief', 'trick', { arch: 'run', aggr: 0.2, strMax: 1, kick: 0.12 }], ['Võ Sĩ Lạc', 'Rogue Fighter', 'duelist', { aggr: -0.1, parry: 0.1, duck: 0.1, gErr: -0.06 }]];
export const MOB_ARCH = {}; for (const [vi, en, st, d] of MOB) { AI_STYLE[vi] = AI_STYLE[en] = st; MOB_ARCH[vi] = MOB_ARCH[en] = d; }
// Bảng nối đòn thật cho máy (đo bằng /tmp/ad11/ai/t/links.mjs: người bấm sau khi thấy trúng 0,07 s, hai khoảng cách, ≥70 % vũ khí của mẫu nối được).
// 'Nx' = sau N nhát chuỗi đã trúng, đòn x vẫn trúng liên tục: a chuỗi tiếp · k đá (N≥2 = đá kết) · ua đòn hất · uk đá hất · da đòn thấp · dk quét ngã · h đòn nặng
// 'JNx' = N nhát (gồm đòn hất x) rồi bật theo chém trên không vẫn trúng. Vũ khí nặng (rìu, búa, đại đao…) gần như không nối: một nhát là một lần mở – đúng chất vũ khí nặng.
export const AI_LINK = { fist: '1k 1ua 1uk 1da 1dk 1h 2a 2k 2ua 2uk 2da 2dk 2h J2ua J2uk J3ua', gaunt: '1k 1uk 1da 2a 2uk 2da', claws: '1k 1ua 1uk 1da 1dk 1h 2a 2k 2ua 2uk 2da 2dk 2h J2ua J2uk', katar: '1k 1ua 1uk 1da 1h 2a 2ua 2uk 2da 2h J2ua J2uk J3ua J3uk', tonfa: '1k 1ua 1uk 1da 1h 2a 2ua 2uk 2da 2h J2ua J2uk J3ua J3uk', dagger: '1k 1ua 1uk 1da 1dk 1h 2a 2k 2ua 2uk 2da 2dk 2h J2ua J2uk', sword: '1k 1ua 1uk 1da 2ua 2uk 2da J2ua J2uk J3uk', katana: '1k 1ua 1uk 1da 1h 2a 2ua 2uk 2da 2h J2ua J2uk J3ua J3uk', rapier: '1ua 1da 1h 2a 2ua 2uk 2da 2h J2ua J3ua J3uk', great: '', twin: '1k 1ua 1uk 1da 1dk 1h 2a 2k 2ua 2uk 2da 2dk 2h J2ua J2uk J3uk', cleaver: '1ua 2ua', energy: '1k 1ua 1uk 1da 1h 2a 2ua 2uk 2da 2dk 2h J2ua J2uk J3ua J3uk', sawblade: '1k 1ua 1uk 1da 1dk 1h 2a 2k 2ua 2uk 2da 2dk 2h J2ua J2uk J3ua J3uk', spear: '1k 1ua J2uk', staff: '1k 1ua 1uk 1da 1h 2a 2ua 2uk 2h J2ua J2uk J3ua J3uk', trident: '1k 1ua 1uk J2uk', halberd: '', scythe: '', kusari: '', whip: '1ua 1da 1h 2a 2ua 2da 2h J2ua J2uk J3ua J3uk', axe: '', hammer: '', mace: '', bat: '1ua 2ua', anchor: '', pan: '', sshield: '1k 1ua 1uk 2ua', fan: '1k 1ua 1uk 1da 1h 2a 2ua 2uk 2da 2dk 2h J2ua J2uk J3uk', nunchaku: '1k 1ua 1uk 1da 1dk 1h J2ua J2uk' };

// Trận trùm kiểu “soulslike”: mỗi trùm có các pha (at: ngưỡng máu, t: tên pha hiện giữa màn hình) và 2–4 đòn đặc trưng ghép từ đòn/chiêu sẵn có.
// Đòn đặc trưng (logic.js · bossThink):
//   ['combo', 'a b | c']        chuỗi đòn cận chiến, '|' là nhịp ngắt đọc được (đứng khựng, tụ khí) – đỡ hết rồi đánh vào nhịp ngắt hoặc lúc thu đòn cuối
//   ['delay', min, max, full]   đòn nặng gồng giữ lâu bất định (phạt người lăn sớm); full: xác suất gồng đầy → vòng vàng, không đỡ được, phải lăn đúng lúc
//   ['grab']                    lóe đỏ rồi lao tới túm quật (không đỡ được): lăn xuyên qua hoặc nhảy; túm hụt thì khựng lâu
//   ['leap', n]                 nhảy vọt bổ xuống (vạch rơi dưới đất), n lần liên tiếp; tiếp đất là sơ hở
//   ['nova', r, dmg, wind, ground, kind]  gồng nổ vòng quanh thân bán kính r; ground=1 → sóng sát đất, nhảy lên là né; 0 → phải lăn hoặc chạy ra
//   ['skill', id, back]         chiêu có báo trước (hào quang + đứng gồng); back=1 lùi giãn khoảng cách trước
//   ['aim', min, max, n]        (súng) ngắm đứng yên bất định rồi bắn n phát
//   ['mix', oh, low, min, max] lóe báo trước, chờ min–max giây rồi bổ trên (đứng đỡ) HOẶC quét thấp (ngồi đỡ / nhảy); OH / LOW = đòn của nhóm vũ khí; trùm khôn nhìn thế đỡ mà chọn
//   ['sp', id, wait]            đòn riêng nhóm vũ khí (poke/crush/backstab/shBash/grab; iai = gồng đầy rồi bạt đao) – bỏ qua nếu vũ khí trùm không khớp nhóm; wait: nhịp lóe báo trước
// rest: giây đứng thở sau mỗi đòn đặc trưng (cửa sổ trừng phạt) · gap: giây đánh thường giữa hai đòn đặc trưng · pause: độ dài nhịp ngắt '|'
// pp: nét đánh riêng cộng vào hồ sơ máy (logic.js aiProfile: thr ném · feint nhử · bait nhử hụt · clash hệ số va kiếm chủ động · aa chống nhảy · hab độ nhạy đọc thói quen · combo nối đòn …)
// open: đòn mở màn của pha (thường là chiêu buff/phân thân) · k: chỉnh độ khôn của phần đánh thường (âm = dễ hơn)
// wv: { idVũKhí: { hp, dm } } nhân thêm khi trùm cầm vũ khí đó (bản chiến dịch khác vũ khí bản vùng)
// hp / dm: hệ số máu / sát thương riêng của trùm (cân để người chơi đúng tiến độ thắng ~40–55% ở độ khó thường; xem /tmp/w3e/bw.mjs)
const BK = [
  ['Trưởng Làng Cướp', 'Bandit Chief', { c: '#f2c14e', pp: { thr: 0.15, feint: 0.12, bait: 0.1, low: 0.06 },  hp: 1.5, dm: 1.62, k: -0.08, ph: [
    { rest: 1.1, gap: 2.6, pause: 0.5, sig: [['combo', 'thrust thrust | spin'], ['delay', 0.2, 0.55, 0], ['combo', 'sweep | uppercut'], ['sp', 'poke'], ['mix', 'OH', 'sweep', 0.25, 0.6]] },
    { at: 0.5, t: ['Thủ Lĩnh Liều Mạng', 'The Chief Goes for Broke'], rest: 0.9, gap: 2, pause: 0.42, sig: [['combo', 'thrust thrust | spin thrust'], ['grab'], ['skill', 'orb', 1], ['delay', 0.3, 0.75, 0.2], ['sp', 'poke'], ['combo', 'thrust lowThrust | riseKick'], ['mix', 'OH', 'sweep', 0.2, 0.7]] }] }],
  ['Đao Sư Bạch Hổ', 'White Tiger Master', { c: '#f2f2f2', pp: { aggr: 0.12, clash: 1.8, fin: 0.1, oki: 0.1 },  dm: 1.55, k: -0.05, ph: [
    { rest: 1.1, gap: 2.4, pause: 0.5, sig: [['combo', 'slash slash2 | smash'], ['delay', 0.3, 0.75, 0.2], ['leap', 1], ['sp', 'crush', 0.2], ['mix', 'cleave', 'reap', 0.3, 0.75]] },
    { at: 0.5, t: ['Hổ Vương Gầm Thét', 'The Tiger King Roars'], rest: 0.9, gap: 1.9, pause: 0.45, sig: [['combo', 'slash slash2 | slash smash'], ['leap', 2], ['delay', 0.35, 0.8, 0.45], ['grab'], ['skill', 'fist', 1], ['sp', 'crush', 0.15], ['combo', 'slash slash2 heelFin'], ['mix', 'cleave', 'reap', 0.3, 0.9]] }] }],
  ['Xạ Thủ Bóng Đêm', 'Night Marksman', { c: '#5ad8ff', pp: { keep: 0.2, dodge: 0.15, aa: 0.1 },  dm: 1.67, k: -0.05, ph: [
    { rest: 0.9, gap: 2.2, pause: 0.4, sig: [['aim', 0.35, 0.9, 1], ['skill', 'chain', 0], ['skill', 'blink', 0]] },
    { at: 0.5, t: ['Đêm Không Trăng', 'Moonless Night'], rest: 0.8, gap: 1.7, pause: 0.35, sig: [['aim', 0.3, 0.7, 3], ['skill', 'beam', 1], ['skill', 'chain', 0], ['skill', 'blink', 0]] }] }],
  ['Pháp Sư Băng Hà', 'Glacier Mage', { c: '#9fe3ff', pp: { aa: 0.25, keep: 0.2, back: 0.08, aggr: -0.08, hab: 1.3 },  dm: 1.27, wv: { freeze: { dm: 0.66 }, staff: { dm: 0.88 } }, k: -0.05, ph: [
    { rest: 1, gap: 2.4, pause: 0.5, sig: [['skill', 'freeze', 1], ['nova', 210, 1.4, 0.8, 0, 'frost'], ['combo', 'thrust | spin'], ['skill', 'ice', 0], ['aim', 0.3, 0.6, 6], ['sp', 'poke'], ['combo', 'fKick rhKick | lowThrust']] },
    { at: 0.5, t: ['Kỷ Băng Hà', 'The Long Winter'], open: ['shield'], rest: 0.85, gap: 1.9, pause: 0.45, sig: [['skill', 'beam', 1], ['nova', 250, 1.6, 0.75, 0, 'frost'], ['skill', 'freeze', 1], ['skill', 'water', 1], ['combo', 'thrust thrust | spin']] }] }],
  ['Chiến Thần Dung Nham', 'Magma Warlord', { c: '#ff8a3a', pp: { oki: 0.2, fin: 0.1, clash: 1.5, combo: 0.1 },  dm: 0.87, k: -0.05, ph: [
    { rest: 1.2, gap: 2.6, pause: 0.55, sig: [['delay', 0.3, 0.8, 0.3], ['nova', 240, 1.5, 0.85, 1, 'quake'], ['combo', 'slash2 | smash'], ['sp', 'crush', 0.2], ['mix', 'cleave', 'reap', 0.35, 0.85]] },
    { at: 0.5, t: ['Lò Rèn Thức Giấc', 'The Forge Awakens'], open: ['aura'], rest: 1, gap: 2, pause: 0.5, sig: [['leap', 1], ['skill', 'meteor', 1], ['skill', 'firefist', 0], ['combo', 'smash slash2 | smash'], ['nova', 270, 1.6, 0.8, 1, 'quake'], ['sp', 'crush', 0.12], ['mix', 'cleave', 'reap', 0.3, 0.95]] }] }],
  ['Chúa Tể Sấm Sét', 'Storm Sovereign', { c: '#f2e14e', pp: { punish: 0.12, bait: 0.15, react: -0.03, duck: 0.1 },  dm: 1.93, wv: { halberd: { dm: 1.15 }, spear: { dm: 0.97 } }, k: -0.05, ph: [
    { rest: 1, gap: 2.3, pause: 0.45, sig: [['combo', 'thrust thrust | spin'], ['skill', 'raikiri', 1], ['skill', 'thunder', 1], ['sp', 'poke'], ['mix', 'OH', 'lowKick', 0.2, 0.6]] },
    { at: 0.5, t: ['Mắt Bão', 'Eye of the Storm'], open: ['aura'], rest: 0.85, gap: 1.8, pause: 0.4, sig: [['skill', 'storm', 1], ['leap', 1], ['delay', 0.3, 0.8, 0.4], ['nova', 260, 1.5, 0.7, 0, 'flash'], ['skill', 'raikiri', 1], ['combo', 'thrust lowThrust | spinKick']] }] }],
  ['Nữ Hoàng Hoa', 'Blossom Empress', { c: '#f6a6c5', pp: { dodge: 0.18, low: 0.1, ohm: 0.1, jug: 0.15 },  dm: 1.15, k: -0.05, ph: [
    { rest: 1, gap: 2.3, pause: 0.45, sig: [['combo', 'thrust thrust | spin'], ['skill', 'sword3', 1], ['grab'], ['sp', 'poke'], ['mix', 'OH', 'slide', 0.25, 0.6]] },
    { at: 0.5, t: ['Hoa Rụng Như Mưa', 'Petals Fall Like Rain'], open: ['clone'], rest: 0.85, gap: 1.8, pause: 0.4, sig: [['skill', 'water', 1], ['combo', 'thrust thrust | spin thrust'], ['skill', 'sword3', 1], ['grab'], ['skill', 'heal', 1], ['combo', 'fKick rhKick | lowKick'], ['mix', 'OH', 'slide', 0.2, 0.7]] }] }],
  ['Hư Không Vương', 'King of the Void', { c: '#b48aff', pp: { hab: 1.6, combo: 0.1, parry: 0.06, oki: 0.1 },  dm: 1.0, wv: { energy: { dm: 0.9 }, great: { dm: 1.06 } }, k: -0.05, ph: [
    { rest: 1, gap: 2.3, pause: 0.45, sig: [['combo', 'slash slash2 | smash'], ['delay', 0.3, 0.8, 0.3], ['skill', 'gravity', 1], ['sp', 'crush', 0.15], ['sp', 'iai'], ['mix', 'OH', 'LOW', 0.3, 0.8]] },
    { at: 0.6, t: ['Vương Miện Hư Vô', 'Crown of Nothing'], open: ['gold'], rest: 0.85, gap: 1.9, pause: 0.4, sig: [['skill', 'omega', 1], ['grab'], ['leap', 1], ['combo', 'slash slash2 | slash smash'], ['skill', 'gravity', 1], ['sp', 'crush', 0.1], ['sp', 'iai'], ['combo', 'slash slash2 heelFin']] },
    { at: 0.3, t: ['Hư Không Nuốt Trời', 'The Void Devours the Sky'], open: ['clone'], rest: 0.75, gap: 1.5, pause: 0.35, sig: [['skill', 'ball', 1], ['nova', 280, 1.7, 0.75, 0, 'flash'], ['leap', 2], ['delay', 0.35, 0.85, 0.5], ['grab'], ['mix', 'OH', 'LOW', 0.25, 0.95]] }] }]
];
export const BOSS_KIT = {}; for (const [vi, en, k] of BK) { BOSS_KIT[vi] = k; BOSS_KIT[en] = k; }

export const COLORS = ['#e8536f', '#5ad8ff', '#f2c14e', '#7cf29a', '#b48aff', '#ff8a3a', '#ffffff', '#f6a6c5'];
export const DIFF = [['Tập sự', 'Rookie'], ['Võ sinh', 'Fighter'], ['Cao thủ', 'Expert'], ['Đại sư', 'Master'], ['Huyền thoại', 'Legend']];
// Rèn luyện vĩnh viễn (thầy võ ở Làng Khởi Đầu): [id, vi, en, mô tả vi, mô tả en, tối đa, giá gốc]
export const TRAIN = [['hp', 'Thể lực', 'Vitality', '+6% máu', '+6% health', 10, 120], ['atk', 'Sức mạnh', 'Power', '+5% sát thương', '+5% damage', 10, 140], ['en', 'Nội công', 'Focus', '+8% hồi khí', '+8% energy regen', 10, 120], ['def', 'Thiết bố sam', 'Iron Skin', '−4% sát thương nhận', '−4% damage taken', 10, 150]];
export const trainCost = (base, lv) => Math.round(base * Math.pow(lv + 1, 1.45));
// Gộp chỉ số từ giáp đang mặc
// tổng chỉ số giáp danh mục + thưởng bộ (mỗi ô một món; trần như Bảo khố để đồ không phá trận). Trả thêm pas (nội tại bộ đủ 5 món) – không đếm như chỉ số
export const GCAP = { def: 45, cr: 35, ls: 12, spd: 30, ki: 70 };
export function gearStats(ids) { const s = { hp: 0, def: 0, spd: 0, jump: 0, en: 0, dmg: 0, cr: 0, ls: 0, ki: 0 }, seen = new Set();
  for (const id of ids || []) { const a = ARMOR[id]; if (!a || seen.has(a.slot)) continue; seen.add(a.slot); for (const k in a.st) s[k] += a.st[k]; }
  const B = asetBonus(ids); for (const k in B.st) s[k] = (s[k] || 0) + B.st[k]; for (const k in GCAP) s[k] = Math.min(GCAP[k], s[k]);
  Object.defineProperty(s, 'pas', { value: B.pas, enumerable: false }); return s; }

// ---------- Phiêu lưu: nội dung mở rộng (chỉ chế độ Phiêu lưu đọc) ----------
// Ấn Trấn Hồn cần để phá kết giới đấu trường trùm mỗi vùng (lần đầu)
export const ADV_SEALS = [1, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4];
// Thuộc tính của quái tinh anh. st: atk/def/spd/hp/sc hệ số; còn lại xử lý trong adv.js. r: vùng tối thiểu xuất hiện
export const ADV_AFFIX = [
  { id: 'berserk', vi: 'Cuồng Nộ', en: 'Frenzied', c: '#ff4a3a', ic: '🔥', r: 0, st: { atk: 1.3, spd: 1.12 } },
  { id: 'iron', vi: 'Thiết Giáp', en: 'Ironhide', c: '#9aa0b5', ic: '🛡', r: 0, st: { def: 0.6 } },
  { id: 'swift', vi: 'Phong Hành', en: 'Windstep', c: '#9fe3ff', ic: '💨', r: 0, st: { spd: 1.4 } },
  { id: 'giant', vi: 'Cự Hình', en: 'Colossal', c: '#c8a06a', ic: '⛰', r: 1, st: { hp: 1.5, sc: 1.25, spd: 0.85 } },
  { id: 'vamp', vi: 'Huyết Ẩm', en: 'Bloodthirsty', c: '#c8203a', ic: '🩸', r: 1 },
  { id: 'regen', vi: 'Bất Tử Thân', en: 'Undying', c: '#7cf29a', ic: '✚', r: 2 },
  { id: 'thorns', vi: 'Gai Độc', en: 'Thorned', c: '#b4e05a', ic: '✴', r: 2 },
  { id: 'frost', vi: 'Hàn Băng', en: 'Frostbound', c: '#7ac8ff', ic: '❄', r: 3 },
  { id: 'burn', vi: 'Hỏa Ngục', en: 'Infernal', c: '#ff8a2a', ic: '♨', r: 4 },
  { id: 'ward', vi: 'Hộ Thể', en: 'Warded', c: '#7affc8', ic: '◈', r: 5 },
  { id: 'summon', vi: 'Triệu Hồn', en: 'Soulcaller', c: '#b48aff', ic: '☯', r: 5 }
];
// Bảo vật: nhặt trong rương/tinh anh/trùm, trùng thì lên cấp (tối đa 3). st là chỉ số MỖI cấp. r: vùng sớm nhất rơi ra
export const ADV_RELICS = [
  { id: 'fang', vi: 'Nanh Hổ Trắng', en: 'White Tiger Fang', ic: '🦷', c: '#f2e8c8', r: 0, st: { atk: 5 }, d: '+5% sát thương', de: '+5% damage' },
  { id: 'ginseng', vi: 'Huyết Sâm Ngàn Năm', en: 'Millennium Ginseng', ic: '🌿', c: '#c84a3a', r: 0, st: { hp: 6 }, d: '+6% máu tối đa', de: '+6% max health' },
  { id: 'coin', vi: 'Đồng Xu Thần Tài', en: 'Fortune Coin', ic: '🪙', c: '#ffd34e', r: 0, st: { gold: 12 }, d: '+12% vàng nhặt được', de: '+12% gold found' },
  { id: 'gourd', vi: 'Hồ Lô Rượu Thuốc', en: 'Medicine Gourd', ic: '🏺', c: '#c89a5a', r: 0, st: { pot: 15 }, d: '+15% hồi máu của bình thuốc', de: '+15% potion healing' },
  { id: 'shell', vi: 'Mai Rùa Cổ', en: 'Ancient Tortoise Shell', ic: '🐢', c: '#6a8a5a', r: 1, st: { def: 5 }, d: '−5% sát thương nhận', de: '−5% damage taken' },
  { id: 'lantern', vi: 'Đèn Lồng Dẫn Hồn', en: 'Soul-guiding Lantern', ic: '🏮', c: '#ff7a4a', r: 1, st: { xp: 12 }, d: '+12% kinh nghiệm', de: '+12% experience' },
  { id: 'crane', vi: 'Lông Hạc Trắng', en: 'White Crane Feather', ic: '🪶', c: '#e8f2ff', r: 2, st: { spd: 4 }, d: '+4% tốc độ di chuyển', de: '+4% move speed' },
  { id: 'jade', vi: 'Ngọc Bội Thanh Tâm', en: 'Jade of Clear Mind', ic: '💠', c: '#7cf2c8', r: 2, st: { en: 10 }, d: '+10% hồi khí', de: '+10% energy regen' },
  { id: 'map', vi: 'Bản Đồ Da Dê', en: 'Goatskin Map', ic: '🗺', c: '#c9a46a', r: 3, st: { loot: 15 }, d: '+15% cơ hội đồ quý trong rương', de: '+15% rare loot in chests' },
  { id: 'dragon', vi: 'Giọt Huyết Long', en: 'Drop of Dragon Blood', ic: '🩸', c: '#e8303f', r: 4, st: { leech: 2 }, d: 'Hút 2% sát thương gây ra thành máu', de: 'Heal 2% of damage dealt' },
  { id: 'mirror', vi: 'Gương Đồng Hộ Mệnh', en: 'Bronze Ward Mirror', ic: '🪞', c: '#d8a85a', r: 4, st: { thorns: 6 }, d: 'Phản 6% sát thương cận chiến nhận', de: 'Reflect 6% melee damage taken' },
  { id: 'bell', vi: 'Chuông Tỉnh Hồn', en: 'Soul-waking Bell', ic: '🔔', c: '#f2c14e', r: 5, st: { rage: 8 }, d: '+8 nộ mỗi lần hạ địch', de: '+8 rage per kill' },
  { id: 'talisman', vi: 'Bùa Trấn Quỷ', en: 'Demon-binding Talisman', ic: '📿', c: '#b48aff', r: 6, st: { elite: 8 }, d: '+8% sát thương lên tinh anh và trùm', de: '+8% damage to elites and bosses' },
  { id: 'star', vi: 'Mảnh Sao Băng', en: 'Fallen Star Shard', ic: '✨', c: '#9fe3ff', r: 7, st: { atk: 4, hp: 4, def: 3 }, d: '+4% sát thương, +4% máu, −3% sát thương nhận', de: '+4% damage, +4% health, −3% damage taken' },
  { id: 'scarab', vi: 'Bọ Hung Mặt Trời', en: 'Sun Scarab', ic: '🪲', c: '#f0a050', r: 8, st: { atk: 3, gold: 8 }, d: '+3% sát thương, +8% vàng', de: '+3% damage, +8% gold' },
  { id: 'geode', vi: 'Tâm Pha Lê Biết Hát', en: 'Singing Geode', ic: '🔮', c: '#7ad8f0', r: 9, st: { def: 4, en: 6 }, d: '−4% sát thương nhận, +6% hồi khí', de: '−4% damage taken, +6% energy regen' },
  { id: 'raindrop', vi: 'Giọt Mưa Đông Kết', en: 'Frozen Raindrop', ic: '💧', c: '#9ab8e8', r: 10, st: { leech: 1, spd: 3 }, d: 'Hút 1% sát thương thành máu, +3% tốc độ', de: 'Heal 1% of damage dealt, +3% move speed' },
  { id: 'banner', vi: 'Chiến Kỳ Cổ', en: 'Ancient War Banner', ic: '🚩', c: '#c8503a', r: 11, st: { atk: 4, hp: 5, rage: 4 }, d: '+4% sát thương, +5% máu, +4 nộ mỗi lần hạ địch', de: '+4% damage, +5% health, +4 rage per kill' }
];
// Miếu thờ ngoài đồng: chúc phúc tạm thời (giây)
export const ADV_SHRINES = [
  { id: 'war', vi: 'Miếu Chiến Thần', en: 'War God Shrine', c: '#ff5a4a', ic: '⚔', t: 60, d: '+25% sát thương trong 60 giây', de: '+25% damage for 60s' },
  { id: 'stone', vi: 'Bia Đá Rùa', en: 'Tortoise Stele', c: '#8ac8a0', ic: '🛡', t: 60, d: '−25% sát thương nhận trong 60 giây', de: '−25% damage taken for 60s' },
  { id: 'spring', vi: 'Giếng Linh Tuyền', en: 'Spirit Well', c: '#7ad8ff', ic: '💧', t: 45, d: 'Hồi máu và khí liên tục trong 45 giây', de: 'Regenerate health and energy for 45s' },
  { id: 'fortune', vi: 'Tượng Thần Tài', en: 'Fortune Idol', c: '#ffd34e', ic: '💰', t: 90, d: '+60% vàng trong 90 giây', de: '+60% gold for 90s' }
];
// Nhân vật kể chuyện & giao nhiệm vụ ở trại mỗi vùng. q: chuỗi nhiệm vụ; k: kill (t: loài | 'bandit') · elite · chest · shrine · boss
export const ADV_NPC = [
  { vi: 'Bà Cụ Ngân', en: 'Granny Ngan', look: { skin: '#e8c4a0', hair: 'bun', hairC: '#c8c4bc', outfit: '#5a4a5e' },
    hi: ['Lại đây cháu. Già này kể cho nghe chuyện Ấn Trấn Hồn.', 'Come here, child. Let me tell you of the Soul Seal.'],
    lore: [['Ngày xưa các võ sĩ chết trận không siêu thoát — hồn họ hoá thành Chiến Hồn, ngủ trong đất. Ấn Trấn Hồn giữ cho chúng yên giấc.', 'Long ago, warriors who fell in battle found no rest — their spirits became War Souls, sleeping in the earth. The Soul Seal kept them at peace.'],
      ['Một đêm không trăng, Ấn vỡ tan. Mảnh ấn rơi khắp tám vùng, ai nhặt được thì sinh lòng tham, quái thú thì hoá cuồng.', 'One moonless night the Seal shattered. Its shards fell across eight lands — men who touch them grow greedy, beasts grow wild.'],
      ['Tên trưởng làng cướp cuối làng đang giữ một mảnh. Hắn dựng kết giới, phải có Ấn mới phá được. Bọn tinh anh hay mang theo mảnh ấn đấy.', 'The bandit chief at the end of the village holds a shard. His barrier only breaks with a Seal — and his elite thugs often carry one.']],
    q: [{ k: 'kill', t: 'slime', n: 5, vi: 'Nhớt bò vào vườn rau của già. Dọn giúp 5 con nhé.', en: 'Slimes crawled into my garden. Clear out 5 of them, please.', rw: { g: 60, xp: 40 } },
      { k: 'chest', n: 1, vi: 'Ngoài đồng có rương cũ của làng. Mở một cái xem còn gì không.', en: 'The village hid old chests in the fields. Open one and see what is left.', rw: { g: 80, xp: 50, pot: 1 } },
      { k: 'elite', n: 1, vi: 'Có kẻ mắt đỏ, toả hào quang lạ lảng vảng. Hạ hắn, cháu sẽ thấy Ấn.', en: 'A red-eyed brute with a strange aura prowls about. Defeat him and you will find a Seal.', rw: { g: 120, xp: 80, relic: 'ginseng' } }] },
  { vi: 'Ẩn Sĩ Trúc Lâm', en: 'Hermit of the Grove', look: { skin: '#d8b08a', hair: 'long', hairC: '#b0aca4', outfit: '#46584a' },
    hi: ['Gió qua rừng trúc mang theo tiếng kiếm. Ngươi nghe thấy không?', 'The wind through the bamboo carries the sound of blades. Do you hear it?'],
    lore: [['Bạch Hổ Đao Sư từng là đệ tử ta. Từ khi nhặt mảnh ấn, hắn chỉ còn biết thắng thua.', 'The White Tiger Master was once my student. Since he took a shard, he knows nothing but victory.'],
      ['Sói ở đây đi theo bầy. Đừng để chúng vây — lùi về phía bệ đá mà đánh.', 'Wolves here hunt in packs. Never let them surround you — fight with your back to the stone ledges.'],
      ['Có những miếu nhỏ giữa rừng. Thắp hương, các vị thần sẽ chúc phúc cho một lúc.', 'Small shrines hide among the stalks. Pay respect and the old gods will bless you for a while.']],
    q: [{ k: 'kill', t: 'wolf', n: 6, vi: 'Bầy sói đang săn người hái măng. Hạ 6 con.', en: 'The wolf pack hunts the shoot-gatherers. Bring down 6.', rw: { g: 140, xp: 90 } },
      { k: 'shrine', n: 1, vi: 'Hãy đến một miếu thờ trong rừng mà cầu phúc. Kẻ mạnh cũng cần lòng kính.', en: 'Visit a forest shrine and ask its blessing. Even the strong need humility.', rw: { g: 120, xp: 80, pot: 1 } },
      { k: 'elite', n: 2, vi: 'Hai kẻ tinh anh mang mảnh ấn đang tranh nhau. Kết thúc chúng.', en: 'Two elites bearing seal shards are fighting over them. End them both.', rw: { g: 220, xp: 150, relic: 'shell' } }] },
  { vi: 'Cô Đào Trà Quán', en: 'Dao of the Tea House', look: { skin: '#f3d2b5', hair: 'tied', hairC: '#2a1c18', outfit: '#7a3a44' },
    hi: ['Trà nóng đây. Ở phố này, tin tức còn quý hơn vàng.', 'Hot tea. In this city, rumours are worth more than gold.'],
    lore: [['Xạ Thủ Bóng Đêm không bao giờ bắn trượt. Nhưng hắn nạp đạn rất chậm — áp sát lúc đó.', 'The Night Marksman never misses. But he reloads slowly — close in then.'],
      ['Băng đảng ở đây chia nhau mảnh ấn như chia lãnh địa. Mỗi mái nhà là một cái bẫy.', 'The gangs split the shards like territory. Every rooftop is a trap.'],
      ['Có lão bán hàng rong đi khắp mọi vùng. Lão bán cả bản đồ kho báu nếu ngươi đủ tiền.', 'A peddler wanders every land. He even sells treasure maps — if you can pay.']],
    q: [{ k: 'kill', t: 'bandit', n: 8, vi: 'Bọn cướp đòi tiền bảo kê trà quán. Dạy cho 8 tên một bài học.', en: 'Thugs demand protection money from my shop. Teach 8 of them a lesson.', rw: { g: 260, xp: 160 } },
      { k: 'chest', n: 3, vi: 'Trên các mái nhà có kho tiền của băng đảng. Lấy lại 3 rương.', en: 'Gang stashes are hidden across the rooftops. Recover 3 chests.', rw: { g: 300, xp: 180, relic: 'coin' } },
      { k: 'elite', n: 2, vi: 'Hai tên cầm đầu đang giữ mảnh ấn. Không có chúng, Xạ Thủ sẽ lộ diện.', en: 'Two lieutenants guard the shards. Without them, the Marksman will show himself.', rw: { g: 380, xp: 240, relic: 'crane' } }] },
  { vi: 'Sư Thầy Tuyết Sơn', en: 'Monk of Snow Peak', look: { skin: '#e8c4a0', hair: 'shaved', hairC: '#1e1a18', outfit: '#9a6a3a' },
    hi: ['A Di Đà Phật. Đường lên đỉnh lạnh lắm, thí chủ giữ ấm cái tâm.', 'Peace be with you. The climb is cold — keep your heart warm.'],
    lore: [['Pháp Sư Băng Hà muốn đóng băng cả Chiến Hồn để chúng mãi phục tùng hắn.', 'The Glacier Mage wishes to freeze the War Souls so they serve him forever.'],
      ['Người đá trên núi không biết đau. Đòn thường không làm chúng chùn bước — hãy dùng đòn nặng.', 'The golems feel no pain. Light blows will not stagger them — use heavy strikes.'],
      ['Băng trơn lắm. Đứng vững rồi hãy đánh, đừng lao bừa.', 'The ice is slick. Find your footing before you strike; do not charge blindly.']],
    q: [{ k: 'kill', t: 'golem', n: 4, vi: 'Người đá chặn lối hành hương. Phá 4 tượng.', en: 'Golems block the pilgrim path. Break 4 of them.', rw: { g: 420, xp: 260 } },
      { k: 'kill', t: 'spirit', n: 6, vi: 'Hồn ma lạc lối than khóc suốt đêm. Siêu độ cho 6 hồn.', en: 'Lost spirits wail all night. Lay 6 of them to rest.', rw: { g: 460, xp: 280, pot: 1 } },
      { k: 'elite', n: 3, vi: 'Ba kẻ tinh anh bị mảnh ấn làm mờ mắt. Giải thoát cho chúng.', en: 'Three elites are blinded by their shards. Set them free.', rw: { g: 600, xp: 380, relic: 'map' } }] },
  { vi: 'Hỏa Lão Thợ Rèn', en: 'Old Smith Hoa', look: { skin: '#b07a5a', hair: 'short', hairC: '#8a8a8a', outfit: '#5a3a2a' },
    hi: ['Lửa ở đây đủ nóng để rèn cả linh hồn. Ngươi mang gì đến cho ta?', 'The fire here burns hot enough to forge a soul. What have you brought me?'],
    lore: [['Chiến Thần Dung Nham là kiệt tác của ta — một bộ giáp không bao giờ nguội. Giờ có kẻ đã mặc nó.', 'The Magma Warlord wears my masterpiece — armor that never cools. Someone climbed inside it.'],
      ['Bọn cầm súng phóng hoả ở đây bắn chậm nhưng nổ to. Lăn né qua, đừng đỡ.', 'The rocket men are slow but the blasts are huge. Roll through them; do not block.'],
      ['Mảnh ấn tan chảy cũng không mất. Ta đã thử. Chỉ có ý chí mới gắn được nó.', 'A seal shard will not melt. I tried. Only will can mend it.']],
    q: [{ k: 'kill', t: 'bandit', n: 10, vi: 'Lũ trộm quặng phá lò của ta. Đuổi 10 tên.', en: 'Ore thieves wreck my furnaces. Drive off 10 of them.', rw: { g: 650, xp: 380 } },
      { k: 'chest', n: 3, vi: 'Ta giấu mấy rương thép tốt ngoài kia trước khi lũ nham thạch tràn tới. Mang về 3 cái.', en: 'I hid crates of good steel out there before the lava came. Bring back 3.', rw: { g: 700, xp: 420, relic: 'dragon' } },
      { k: 'elite', n: 3, vi: 'Ba tinh anh luyện mảnh ấn trong dung nham. Dập tắt chúng.', en: 'Three elites temper shards in the magma. Put them out.', rw: { g: 900, xp: 520, relic: 'mirror' } }] },
  { vi: 'Người Gác Sấm', en: 'Thunder Warden', look: { skin: '#c8a080', hair: 'tied', hairC: '#2a2420', outfit: '#3a4458' },
    hi: ['Đếm từ lúc chớp đến lúc sấm. Đó là khoảng cách giữa sống và chết.', 'Count from the flash to the thunder. That is the gap between life and death.'],
    lore: [['Chúa Tể Sấm Sét gọi sét bằng mảnh ấn. Mỗi lần hắn giơ giáo lên, tránh xa ra.', 'The Storm Sovereign calls lightning with his shard. When he raises his spear, get away.'],
      ['Dơi ở thung lũng bay theo gió bão. Đánh chúng khi chúng sà xuống.', 'The valley bats ride the storm winds. Strike when they dive.'],
      ['Ta gác thung lũng này ba mươi năm. Chưa ai hạ được Chúa Tể mà không bị sét đánh ít nhất một lần.', 'I have guarded this valley for thirty years. No one has beaten the Sovereign without being struck at least once.']],
    q: [{ k: 'kill', t: 'spirit', n: 8, vi: 'Hồn sấm đang lớn dần. Tiêu diệt 8 hồn.', en: 'The storm spirits grow stronger. Destroy 8 of them.', rw: { g: 900, xp: 520 } },
      { k: 'shrine', n: 2, vi: 'Hai miếu cổ trong thung lũng giữ sét không đánh xuống làng. Thắp lại chúng.', en: 'Two old shrines keep lightning off the village. Rekindle them.', rw: { g: 800, xp: 480, pot: 1 } },
      { k: 'elite', n: 4, vi: 'Bốn tinh anh mang ấn đang gom sét. Chặn chúng lại.', en: 'Four seal-bearing elites are gathering lightning. Stop them.', rw: { g: 1300, xp: 700, relic: 'bell' } }] },
  { vi: 'Thi Nhân Hoa Rơi', en: 'Poet of Falling Petals', look: { skin: '#f3d2b5', hair: 'long', hairC: '#1a1614', outfit: '#cfc6b4' },
    hi: ['"Hoa rơi chẳng hẹn ngày về, kiếm ra chẳng hẹn người đi." Chào lữ khách.', '"Petals never promise to return; blades never promise to spare." Greetings, traveller.'],
    lore: [['Nữ Hoàng Hoa từng là người hiền nhất đảo. Mảnh ấn biến nỗi buồn của nàng thành bão cánh hoa.', 'The Blossom Empress was the gentlest soul on the isle. The shard turned her grief into a storm of petals.'],
      ['Gió đảo thổi không ngừng. Đứng ngược gió thì chậm, xuôi gió thì nhanh — dùng nó.', 'The island wind never stops. Against it you are slow, with it you are fast — use it.'],
      ['Sau đảo này là Hư Không. Ta chưa từng thấy ai trở về để kể lại.', 'Beyond this isle lies the Void. I have never seen anyone return to tell of it.']],
    q: [{ k: 'kill', t: 'wolf', n: 8, vi: 'Sói hoa đi lạc phá vườn anh đào. Hạ 8 con.', en: 'Blossom wolves are tearing up the orchard. Bring down 8.', rw: { g: 1100, xp: 640 } },
      { k: 'chest', n: 4, vi: 'Gió cuốn bài thơ của ta vào các rương khắp đảo. Tìm giúp 4 rương.', en: 'The wind blew my poems into chests across the isle. Find 4 of them.', rw: { g: 1200, xp: 700, relic: 'jade' } },
      { k: 'elite', n: 4, vi: 'Bốn tinh anh canh giữ nước mắt của Nữ Hoàng. Phá vòng vây.', en: 'Four elites guard the Empress\'s tears. Break their circle.', rw: { g: 1600, xp: 900, relic: 'talisman' } }] },
  { vi: 'Hồn Ma Võ Sĩ Đầu Tiên', en: 'Ghost of the First Champion', look: { skin: '#b8b4b8', hair: 'long', hairC: '#a8a49c', outfit: '#34303e' },
    hi: ['Ngươi đã đi xa đến vậy... Ta từng đứng nơi ngươi đứng.', 'You came this far... I once stood where you stand.'],
    lore: [['Ta là người đầu tiên khắc Ấn Trấn Hồn. Hư Không Vương là cái bóng của chính ta — phần ta muốn sống mãi.', 'I was the first to carve the Soul Seal. The King of the Void is my own shadow — the part of me that wanted to live forever.'],
      ['Ở đây trọng lực không theo luật. Bệ đá lơ lửng là lợi thế, cũng là cái bẫy.', 'Gravity breaks its own laws here. The floating ledges are an advantage, and a trap.'],
      ['Gom đủ ấn, hạ hắn, và Chiến Hồn sẽ được ngủ yên. Còn ngươi... ngươi sẽ trở thành huyền thoại.', 'Gather the seals, defeat him, and the War Souls may rest. And you... you will become a legend.']],
    q: [{ k: 'kill', t: 'golem', n: 6, vi: 'Người đá Hư Không là xác của các võ sĩ cũ. Giải thoát 6 kẻ.', en: 'The Void golems are husks of old champions. Free 6 of them.', rw: { g: 1500, xp: 850 } },
      { k: 'elite', n: 5, vi: 'Năm tinh anh mang những mảnh ấn cuối cùng. Thu hồi tất cả.', en: 'Five elites carry the final shards. Reclaim them all.', rw: { g: 2000, xp: 1100, relic: 'star' } },
      { k: 'boss', n: 1, vi: 'Đã đến lúc. Hạ Hư Không Vương.', en: 'It is time. Defeat the King of the Void.', rw: { g: 3000, xp: 1600, relic: 'talisman' } }] },
  { vi: 'Học Giả Tuệ', en: 'Scholar Tue', look: { skin: '#c89a70', hair: 'topknot', hairC: '#3a2a20', outfit: '#8a5a34' },
    hi: ['Ngươi hạ được Hư Không Vương ư? Vậy ngươi phải đọc những dòng chữ trên các bia đá này.', 'You felled the King of the Void? Then you must read what is carved on these steles.'],
    lore: [['Hư Không Vương ngã xuống, nhưng Chiến Hồn vẫn chưa ngủ yên. Tám mảnh ấn chỉ là cái vỏ — lõi của Ấn chưa từng được tìm thấy.', 'The King of the Void has fallen, yet the War Souls do not sleep. The eight shards were only the shell — the Seal\'s core was never found.'],
      ['Nơi này từng là kinh đô của một nghìn thợ rèn. Họ rèn Ấn Trấn Hồn bằng chính linh hồn mình, rồi cả vương triều chìm vào cát.', 'This was once the city of a thousand smiths. They forged the Soul Seal from their own souls — then the whole kingdom sank beneath the sand.'],
      ['Thủ Mộ Hoàng Hôn canh lăng cuối cùng. Hắn không tham — hắn chỉ chưa biết vương triều đã mất. Giáo của hắn quét rất rộng; hãy đứng sát mà đánh.', 'The Warden of the Dusk Tomb guards the last tomb. He is not greedy — he never learned the kingdom fell. His glaive sweeps wide; fight close against his chest.']],
    q: [{ k: 'kill', t: 'wolf', n: 10, vi: 'Linh cẩu cát đang đào bới mộ cổ. Đuổi 10 con đi.', en: 'Sand jackals are digging up the old tombs. Drive off 10 of them.', rw: { g: 1800, xp: 1000 } },
      { k: 'chest', n: 4, vi: 'Đồ tuỳ táng nằm rải rác dưới cát. Mở 4 rương, ta cần đọc chữ trên đó.', en: 'Grave goods lie scattered in the sand. Open 4 chests — I need to read their inscriptions.', rw: { g: 2000, xp: 1100, pot: 1 } },
      { k: 'elite', n: 5, vi: 'Năm kẻ trộm mộ tinh anh mang theo bản khắc về lõi Ấn. Lấy lại chúng.', en: 'Five elite tomb robbers carry rubbings about the Seal\'s core. Take them back.', rw: { g: 2600, xp: 1400, relic: 'scarab' } }] },
  { vi: 'Thợ Mỏ Già Khuê', en: 'Old Miner Khue', look: { skin: '#b88a6a', hair: 'short', hairC: '#6a6a6a', outfit: '#3a5a6a' },
    hi: ['Cẩn thận cái đầu. Pha lê ở đây biết hát — và tiếng hát làm người ta quên đường về.', 'Mind your head. The crystals here sing — and their song makes men forget the way home.'],
    lore: [['Bia đá ở Phế Tích nói đúng: lõi Ấn rơi xuống tận đáy động này. Pha lê mọc quanh nó, mỗi tinh thể giam một Chiến Hồn.', 'The steles in the Ruins spoke true: the Seal\'s core fell to the bottom of this cave. Crystal grew around it — each shard holds a War Soul.'],
      ['Mẫu Hậu Pha Lê từng là thợ mỏ như ta. Bà ấy nghe tiếng hát quá lâu, giờ coi mỗi linh hồn bị giam là con mình.', 'The Crystal Matriarch was once a miner like me. She listened to the song too long — now she calls every trapped soul her child.'],
      ['Người Pha Lê cứng như thép nhưng giòn. Đòn nặng làm chúng nứt; chém nhẹ chỉ toé lửa.', 'Crystal golems are hard as steel, but brittle. Heavy blows crack them; light cuts only throw sparks.']],
    q: [{ k: 'kill', t: 'golem', n: 8, vi: 'Người Pha Lê chặn lối mỏ. Đập vỡ 8 tên.', en: 'Crystal golems block the mine shafts. Shatter 8 of them.', rw: { g: 2200, xp: 1200 } },
      { k: 'kill', t: 'bat', n: 10, vi: 'Dơi lam ngọc mang tiếng hát đi khắp động. Hạ 10 con cho yên.', en: 'Sapphire bats carry the song through the cave. Bring down 10 for some quiet.', rw: { g: 2200, xp: 1200, pot: 1 } },
      { k: 'elite', n: 5, vi: 'Năm tinh anh đã nghe tiếng hát và hoá điên. Giải thoát chúng.', en: 'Five elites heard the song and went mad. Set them free.', rw: { g: 3000, xp: 1600, relic: 'geode' } }] },
  { vi: 'Vu Nữ Đền Mưa', en: 'Rain Shrine Priestess', look: { skin: '#f0d0b8', hair: 'long', hairC: '#14141a', outfit: '#d8d4cc' },
    hi: ['Mưa ở đây chưa tạnh từ ngày nhà vô địch đầu tiên ngã xuống. Ngươi đang mang lõi Ấn — ta cảm thấy được.', 'The rain has not stopped since the day the First Champion fell. You carry the Seal\'s core — I can feel it.'],
    lore: [['Lõi Ấn rỗng. Muốn nó sống lại, phải có một linh hồn tự nguyện ở bên trong. Ngày xưa, người đó là nhà vô địch đầu tiên.', 'The core is hollow. To live again, it needs a soul that enters it willingly. Long ago, that soul was the First Champion.'],
      ['Kiếm Quỷ Vũ Dạ là đệ tử cuối cùng của ông ấy. Hắn muốn lấp lõi Ấn bằng máu của trăm nghìn người, thay cho một linh hồn tự nguyện.', 'The Rainnight Blade Demon was his last disciple. He would fill the core with the blood of a hundred thousand, instead of one willing soul.'],
      ['Hắn chém nhanh như chớp, nhưng luôn ngừng một nhịp trước nhát cuối. Đó là thói quen của thầy hắn — và là sơ hở duy nhất.', 'He strikes like lightning, but always pauses one beat before the final cut. His master\'s habit — and his only opening.']],
    q: [{ k: 'kill', t: 'spirit', n: 10, vi: 'Hồn đèn lồng lạc lối giữa mưa. Tiễn 10 hồn về.', en: 'Lantern wraiths wander lost in the rain. Send 10 of them home.', rw: { g: 2600, xp: 1400 } },
      { k: 'shrine', n: 2, vi: 'Thắp lại hương ở hai miếu nhỏ. Thần mưa cần thấy còn người nhớ đến.', en: 'Relight the incense at two small shrines. The rain god must see someone still remembers.', rw: { g: 2400, xp: 1300, pot: 1 } },
      { k: 'elite', n: 6, vi: 'Sáu kiếm khách tinh anh đã thề máu với Kiếm Quỷ. Phá lời thề đó.', en: 'Six elite swordsmen swore a blood oath to the Blade Demon. Break it.', rw: { g: 3400, xp: 1800, relic: 'raindrop' } }] },
  { vi: 'Người Cầm Cờ Vô Danh', en: 'The Nameless Standard-Bearer', look: { skin: '#a8a090', hair: 'tied', hairC: '#8a847a', outfit: '#5a2a26' },
    hi: ['Đây là nơi tất cả bắt đầu. Trận chiến đầu tiên — và nó chưa bao giờ kết thúc.', 'This is where it all began. The first battle — and it has never ended.'],
    lore: [['Mọi Chiến Hồn đều sinh ra trên cánh đồng này. Chúng không ác — chúng chỉ chưa biết trận đánh đã tàn.', 'Every War Soul was born on this field. They are not evil — they simply never learned the battle was over.'],
      ['Chiến Hồn Nguyên Thủy là ý chí của mười vạn kẻ ngã xuống. Đừng mong giết nó. Hãy đánh bại nó — để nó biết đã có người đủ mạnh gánh thay.', 'The First War Soul is the will of a hundred thousand fallen. Do not hope to kill it. Defeat it — so it knows someone is strong enough to carry the burden.'],
      ['Khi nó quỳ xuống, hãy áp lõi Ấn vào ngực mình. Ấn sẽ lành lại, và ngươi thành người giữ Ấn mới. Đó là cái giá — và vinh dự — của kẻ mạnh nhất.', 'When it kneels, press the Seal\'s core to your chest. The Seal will heal, and you will be its new keeper. That is the price — and the honour — of the strongest.']],
    q: [{ k: 'kill', t: 'golem', n: 10, vi: 'Chiến tượng rỉ sét vẫn còn diễu binh. Cho 10 tượng được nghỉ.', en: 'The rusted war effigies are still marching. Let 10 of them rest.', rw: { g: 3000, xp: 1600 } },
      { k: 'elite', n: 6, vi: 'Sáu vị tướng cổ vẫn chỉ huy đạo quân ma. Hạ cờ của họ.', en: 'Six ancient generals still command the ghost army. Bring down their banners.', rw: { g: 3800, xp: 2000, relic: 'banner' } },
      { k: 'boss', n: 1, vi: 'Trận chiến đầu tiên phải kết thúc. Đánh bại Chiến Hồn Nguyên Thủy.', en: 'The first battle must end. Defeat the First War Soul.', rw: { g: 6000, xp: 3000, relic: 'star' } }] }
];
// Câu nói ngắn của chủ cửa hàng khi người chơi đi ngang (ngẫu nhiên)
export const ADV_CHAT = {
  smith: [['Thép tốt không sợ lửa.', 'Good steel fears no fire.'], ['Rèn thêm một cấp, chém sâu thêm một tấc.', 'One more forge level, one inch deeper.'], ['Vũ khí ở đây chỉ vùng này có.', 'You will not find these blades elsewhere.']],
  scroll: [['Bí kíp không tự luyện được đâu.', 'Scrolls do not train themselves.'], ['Chiêu mạnh mà không đủ khí thì cũng vô dụng.', 'A great skill is useless without energy.']],
  armor: [['Giáp nặng cứu mạng, giáp nhẹ cứu thời gian.', 'Heavy armor saves lives; light armor saves time.'], ['Mặc đủ bốn món mới thấy khác biệt.', 'Wear a full set and feel the difference.']],
  train: [['Mồ hôi trên võ đường, bớt máu ngoài chiến trường.', 'Sweat in the dojo, bleed less in the field.'], ['Thân thể là vũ khí đầu tiên.', 'Your body is your first weapon.']],
  merchant: [['Hàng xịn đây! Đi khắp mười hai vùng mới gom được!', 'Fine wares! Gathered from all twelve lands!'], ['Bình thuốc, bản đồ, bảo vật... trả giá thì đừng.', 'Potions, maps, relics... no haggling.'], ['Ta đi trước khi trời tối đấy nhé.', 'I move on before nightfall, mind you.']]
};
// Lời thách đấu của Kẻ Thách Đấu lang thang
export const ADV_TAUNT = [['Nghe nói ngươi mạnh. Chứng minh đi!', 'They say you are strong. Prove it!'], ['Mảnh ấn của ngươi — giao ra đây!', 'Your seal shards — hand them over!'], ['Ta đã hạ trăm kẻ như ngươi.', 'I have beaten a hundred like you.'], ['Đứng lại! Kiếm của ta đói rồi.', 'Halt! My blade is hungry.']];
// Đường kết thật (sau khi hạ trùm vùng cuối lần đầu): từng dòng hiện trong bảng Hồi Kết
export const ADV_EPILOGUE = [
  ['Chiến Hồn Nguyên Thủy quỳ xuống giữa cánh đồng. Mười vạn ngọn giáo cùng hạ xuống theo.', 'The First War Soul kneels in the middle of the field. A hundred thousand spears lower with it.'],
  ['Bạn áp lõi Ấn vào ngực. Tám mảnh ấn rải khắp các vùng đất sáng lên rồi bay về, ghép lại thành một.', 'You press the Seal\'s core to your chest. The eight shards scattered across the lands flare, fly home, and become one.'],
  ['Mưa ở Đền Mưa tạnh. Cát ở Phế Tích lắng xuống. Pha lê trong động thôi hát.', 'The rain at the Shrine stops. The sand in the Ruins settles. The crystals in the cave fall silent.'],
  ['Các Chiến Hồn cuối cùng cũng biết trận đánh đã tàn. Họ ngủ yên — và giấc ngủ ấy được canh giữ bởi bạn.', 'At last the War Souls know the battle is over. They sleep — and their sleep is guarded by you.'],
  ['Ấn Trấn Hồn đã lành. Nó đang đập trong ngực bạn.', 'The Soul Seal is whole. It beats within your chest.']
];
// Trùm từng vùng (đợt 9): danh hiệu dưới tên + lời khi bước vào đấu trường, khi còn nửa máu, khi gục. [vi, en]
export const ADV_BOSSLINE = [
  { t: ['Kẻ giữ mảnh ấn đầu tiên', 'Keeper of the first shard'], intro: ['Một đứa nhóc cầm kiếm gỗ mà dám phá kết giới của ta?', 'A child with a stick breaks my barrier?'], half: ['Được lắm… Giờ ta mới đánh thật.', 'Not bad… Now I fight for real.'], fall: ['Mảnh ấn… nó nóng quá… cầm lấy đi.', 'The shard… it burns… take it.'] },
  { t: ['Đệ tử phản sư của rừng trúc', 'The grove\'s lost student'], intro: ['Sư phụ sai ngươi đến à? Lão vẫn chưa hiểu: chỉ thắng mới là đạo.', 'Did the old man send you? He never understood: victory is the only way.'], half: ['Gió đổi chiều rồi. Ngươi nghe thấy không?', 'The wind has turned. Do you hear it?'], fall: ['Tiếng trúc… lâu lắm rồi ta mới nghe lại.', 'The bamboo… I had forgotten its sound.'] },
  { t: ['Phát súng không bao giờ trượt', 'The shot that never misses'], intro: ['Ta đã ngắm ngươi từ lúc ngươi bước qua cổng trại.', 'I have had you in my sights since you passed the camp gate.'], half: ['Nạp đạn… đừng có mơ mà áp sát.', 'Reloading… do not even think about closing in.'], fall: ['Trượt… lần đầu tiên trong đời.', 'A miss… the first of my life.'] },
  { t: ['Kẻ muốn đóng băng cả linh hồn', 'Who would freeze the very souls'], intro: ['Lạnh là bình yên. Để ta cho ngươi bình yên mãi mãi.', 'Cold is peace. Let me give you peace forever.'], half: ['Băng nứt rồi… nhưng tim ta thì không.', 'The ice cracks… my heart does not.'], fall: ['Ấm quá… ta đã quên cảm giác này.', 'So warm… I had forgotten this feeling.'] },
  { t: ['Bộ giáp không bao giờ nguội', 'The armour that never cools'], intro: ['Lão thợ rèn làm ra ta, nhưng lửa trong ta là của mảnh ấn!', 'The old smith made this shell — but the fire inside is the shard\'s!'], half: ['Giáp nứt thì rèn lại! Lửa chưa tắt!', 'Cracked steel can be reforged! The fire still burns!'], fall: ['Nguội rồi… cuối cùng cũng nguội rồi.', 'Cooling… at last, cooling.'] },
  { t: ['Kẻ cưỡi sấm', 'Rider of the thunder'], intro: ['Đếm đi. Một… hai… — sét không chờ ai đếm xong.', 'Count it. One… two… — lightning waits for no one.'], half: ['Trời đang giận. Và trời đứng về phía ta!', 'The sky is angry. And the sky is on my side!'], fall: ['Im lặng… sau sấm luôn là im lặng.', 'Silence… after thunder there is always silence.'] },
  { t: ['Nỗi buồn hoá bão', 'Grief become a storm'], intro: ['Mỗi cánh hoa là một người ta đã mất. Ngươi muốn làm cánh hoa tiếp theo?', 'Each petal is someone I lost. Would you be the next?'], half: ['Đừng thương hại ta! Hãy rơi như hoa!', 'Do not pity me! Fall like the petals!'], fall: ['Gió lặng rồi… hoa có thể nghỉ ngơi.', 'The wind is still… the petals can rest.'] },
  { t: ['Cái bóng muốn sống mãi', 'The shadow that would live forever'], intro: ['Ta là phần của hắn không chịu chết. Ngươi định giết bất tử bằng thanh sắt đó sao?', 'I am the part of him that refused to die. You would kill the undying with that iron?'], half: ['Hư Không không có đáy. Rơi xuống cùng ta!', 'The Void has no floor. Fall with me!'], fall: ['Thì ra… cái chết cũng có hình dạng.', 'So… even death has a shape.'] },
  { t: ['Người canh lăng của vương triều đã mất', 'Guardian of a kingdom long gone'], intro: ['Dừng bước. Không ai được quấy giấc ngủ của bệ hạ.', 'Halt. None may disturb His Majesty\'s sleep.'], half: ['Ta đã canh nghìn năm. Thêm một trận cũng chẳng sao.', 'I have stood guard a thousand years. One more fight is nothing.'], fall: ['Vương triều… đã mất rồi sao? Vậy ta… được nghỉ.', 'The kingdom… is gone? Then I… may rest.'] },
  { t: ['Mẹ của những linh hồn bị giam', 'Mother of the imprisoned souls'], intro: ['Suỵt… các con ta đang ngủ trong pha lê. Ngươi đến để cướp chúng sao?', 'Hush… my children sleep in the crystal. Have you come to steal them?'], half: ['Các con ơi, hát lên! Hát cho kẻ lạ quên đường về!', 'Sing, children! Sing until the stranger forgets the way home!'], fall: ['Tiếng hát tắt rồi… các con, đi đi… tự do đi.', 'The song has stopped… go, children… be free.'] },
  { t: ['Lưỡi kiếm dưới mưa đêm', 'The blade beneath the night rain'], intro: ['Sư phụ để lại lõi Ấn rỗng. Ta sẽ lấp nó bằng máu — bắt đầu từ ngươi.', 'My master left the core hollow. I will fill it with blood — starting with yours.'], half: ['Một nhát cuối… như thầy đã dạy.', 'One final cut… as my master taught.'], fall: ['Thầy ơi… con đã ngừng một nhịp… như thầy.', 'Master… I paused that one beat… like you.'] },
  { t: ['Ý chí của mười vạn kẻ ngã xuống', 'The will of a hundred thousand fallen'], intro: ['TRẬN ĐÁNH CHƯA KẾT THÚC. CHƯA BAO GIỜ KẾT THÚC.', 'THE BATTLE IS NOT OVER. IT WILL NEVER BE OVER.'], half: ['NGƯƠI… GÁNH NỔI CHÚNG TA SAO?', 'YOU… WOULD CARRY ALL OF US?'], fall: ['Vậy thì… trận đánh… đã tàn.', 'Then… the battle… is over.'] }
];
// Lời người kể chuyện khi trả thưởng từng nhiệm vụ (cùng thứ tự ADV_NPC[i].q) – khép lại câu chuyện nhỏ của mỗi việc
export const ADV_QDONE = [
  [['Vườn rau sạch rồi! Mai già nấu canh cho cháu một bát.', 'The garden is clear! Tomorrow I will cook you some soup.'], ['Cái rương ấy là của hồi môn của già đấy… thôi, cháu giữ lấy mà dùng.', 'That chest was my dowry, you know… keep what you need.'], ['Thấy chưa? Mảnh ấn đấy. Cầm củ sâm này, đường còn dài lắm.', 'You see? That was a Seal shard. Take this ginseng — the road is long.']],
  [['Người hái măng đã dám vào rừng lại. Họ gửi lời cảm ơn.', 'The shoot-gatherers dare enter the grove again. They send their thanks.'], ['Ngươi cúi đầu được trước thần, tức là ngươi sẽ không gãy trước kẻ thù.', 'One who can bow before the gods will not break before an enemy.'], ['Hai kẻ đó từng là bạn đồng môn của Bạch Hổ. Ta tiễn họ bằng một tuần hương.', 'Those two once trained beside the White Tiger. I will light incense for them.']],
  [['Tám tên? Từ giờ trà quán miễn phí cho ngươi — chỉ trà thôi nhé.', 'Eight of them? Your tea is free from now on — just the tea, mind you.'], ['Nhiều vàng thế này… băng đảng sẽ đói một mùa. Tốt.', 'So much gold… the gangs will go hungry for a season. Good.'], ['Xạ Thủ đã mất hai cánh tay phải. Đêm nay hắn sẽ phải tự ra mặt.', 'The Marksman has lost both his right hands. Tonight he must show himself.']],
  [['Đường hành hương thông rồi. Tiếng mõ đã vọng lên tới đỉnh.', 'The pilgrim path is open. The temple bell reaches the summit again.'], ['Các hồn đã yên. Đêm nay núi sẽ không khóc nữa.', 'The spirits are at peace. Tonight the mountain will not weep.'], ['Ngươi không giết họ — ngươi trả họ về với chính họ. Đó là từ bi.', 'You did not kill them — you returned them to themselves. That is mercy.']],
  [['Lò lại đỏ rồi! Hãy mang vũ khí đến, ta rèn cho thật tử tế.', 'The furnaces glow again! Bring me your blade and I will forge it properly.'], ['Thép này ta tôi trong máu rồng đấy — đùa thôi. Nhưng nó tốt thật.', 'I quenched this steel in dragon blood — I jest. But it truly is fine.'], ['Ba mảnh ấn nguội đi trong tay ngươi. Bộ giáp của ta sắp được tự do.', 'Three shards cool in your hand. My armour will soon be free.']],
  [['Hồn sấm tan rồi. Lần đầu tiên sau ba mươi năm, ta thấy được sao.', 'The storm spirits are gone. For the first time in thirty years I can see the stars.'], ['Sét đã tránh làng. Người ta lại dám thắp đèn ban đêm.', 'The lightning spares the village. People dare light their lamps again.'], ['Chúa Tể giờ chỉ còn một mình với cơn bão của hắn.', 'The Sovereign now stands alone with his storm.']],
  [['"Sói đi, vườn lặng, hoa lại nở." Ta sẽ viết bài thơ ấy cho ngươi.', '"Wolves gone, orchard still, blossoms again." I shall write that poem for you.'], ['Bốn bài thơ… và một bài ta không nhớ đã viết. Nó viết về ngươi.', 'Four poems… and one I do not remember writing. It is about you.'], ['Nước mắt của Nữ Hoàng đã khô. Có lẽ nàng đang chờ được buông tay.', 'The Empress\'s tears have dried. Perhaps she is waiting to let go.']],
  [['Họ từng là bạn ta. Cảm ơn ngươi đã cho họ ngủ.', 'They were my friends once. Thank you for letting them sleep.'], ['Những mảnh cuối cùng… ngươi cầm chúng mà không run tay. Ta đã đúng về ngươi.', 'The last shards… you hold them without trembling. I was right about you.'], ['Cái bóng của ta đã tan. Giờ ta có thể đi tiếp. Cảm ơn, nhà vô địch.', 'My shadow is gone. Now I can move on. Thank you, champion.']],
  [['Mộ yên rồi. Người xưa ngủ say, và ta có thời gian đọc bia.', 'The tombs are quiet. The ancients sleep, and I have time to read.'], ['Chữ khắc nói về một lõi Ấn rơi xuống lòng đất. Đến Động Pha Lê đi.', 'The inscriptions speak of a core that fell into the earth. Go to the Crystal Cavern.'], ['Bọ hung mặt trời — biểu tượng của vương triều. Nó hợp với ngươi.', 'The sun scarab — sigil of the lost kingdom. It suits you.']],
  [['Lối mỏ thông rồi. Mấy đứa thợ trẻ lại xuống làm được.', 'The shafts are clear. The young miners can go down again.'], ['Yên tĩnh quá… ta nghe được cả tiếng nước nhỏ giọt. Tuyệt.', 'So quiet… I can hear the water drip. Wonderful.'], ['Viên đá này từng hát cho ta nghe. Giờ nó chỉ ngân khẽ — ngươi giữ đi.', 'This stone used to sing to me. Now it only hums — you keep it.']],
  [['Mười hồn đã về. Ngọn đèn của họ đã tắt, nhẹ nhàng.', 'Ten souls have gone home. Their lanterns went out gently.'], ['Khói hương bay thẳng lên trời. Thần mưa đã thấy.', 'The incense smoke rises straight up. The rain god has seen.'], ['Lời thề máu đã gãy. Kiếm Quỷ chỉ còn lại chính hắn.', 'The blood oath is broken. The Blade Demon has only himself now.']],
  [['Mười tượng đã ngồi xuống. Đội hình của trận đánh đầu tiên đã thưa.', 'Ten effigies have sat down. The ranks of the first battle are thinning.'], ['Sáu ngọn cờ… ta sẽ cắm chúng trên đồi, cho các tướng được thấy nhà.', 'Six banners… I will plant them on the hill so the generals can see home.'], ['Trận đánh đã tàn. Ta không còn phải cầm cờ nữa.', 'The battle is over. I no longer have to carry the banner.']]
];
// Câu quát khi bọn cướp phát hiện người chơi · câu chuyện vãn quanh đống lửa (nghe lỏm khi lại gần mà chưa bị thấy)
export const ADV_BARK = [['Có kẻ lạ!', 'Intruder!'], ['Bao vây nó!', 'Surround them!'], ['Mảnh ấn là của bọn ta!', 'The shards are ours!'], ['Dậy đi, có hàng tới!', 'Up, lads — company!'], ['Tự dẫn xác đến à?', 'Walked right in, did you?'], ['Đừng để nó chạy!', 'Don\'t let them run!']];
export const ADV_IDLE = [['…nghe nói trùm sắp chia ấn cho bọn mình.', '…heard the boss will share the shards with us.'], ['Lửa tắt rồi kìa, thêm củi đi.', 'Fire\'s dying — throw on some wood.'], ['Đêm qua tao nghe tiếng ai khóc ngoài đồng.', 'Last night I heard someone weeping in the fields.'], ['Mảnh ấn làm tao mơ thấy chiến trận…', 'The shard gives me dreams of battle…'], ['Canh cho kỹ, nghe đồn có kẻ đang săn bọn mình.', 'Keep watch — word is someone is hunting us.'], ['Rượu hết rồi. Ai đi lấy?', 'We\'re out of wine. Who\'s going?']];
// đợt 11 – bản đồ thế giới: một câu giới thiệu mỗi vùng (theo thứ tự REGIONS)
export const ADV_MAPD = [
  ['Làng chân núi dưới chùa cổ. Bọn cướp chiếm cuối làng, nhớt bò khắp ruộng.', 'A foothill village beneath an old temple. Bandits hold its far end; slimes creep through the paddies.'],
  ['Rừng trúc gió reo, nơi một đao sư lạc lối dựng trại giữa sương.', 'A whispering bamboo grove where a lost sword master camps in the mist.'],
  ['Mái ngói ướt mưa, đèn lồng đỏ và những họng súng trong bóng tối.', 'Rain-slick rooftops, red lanterns and gun barrels in the dark.'],
  ['Đỉnh núi băng giá, sói trắng săn theo bầy, tượng đá ngủ dưới tuyết.', 'A frozen peak where white wolves hunt in packs and stone sentinels sleep under snow.'],
  ['Lò rèn trong lòng núi lửa, kim loại chảy như sông.', 'A forge in the heart of a volcano, where metal runs like rivers.'],
  ['Thung lũng không bao giờ tạnh sấm; hồn ma lượn trên đầu ngọn cỏ.', 'A valley where the thunder never stops and spirits drift above the grass.'],
  ['Hòn đảo hoa rơi quanh năm — đẹp đến mức người ta quên mình đang bị săn.', 'An isle of endless falling petals — so lovely you forget you are being hunted.'],
  ['Nơi tận cùng thế giới cũ: đá trôi lơ lửng, tiếng vọng không có chủ.', 'The edge of the old world: drifting stone and echoes with no source.'],
  ['Thành cổ vùi trong cát, lăng mộ của những vị vua bị lãng quên.', 'An ancient city buried in sand, the tombs of forgotten kings.'],
  ['Hang pha lê phát sáng, mỗi bước chân vang thành trăm tiếng.', 'Glowing crystal caverns where every step rings a hundred times.'],
  ['Đền thờ dưới mưa đêm, nơi các võ sĩ cũ vẫn canh giữ lời thề.', 'A shrine under night rain, where old warriors still keep their oath.'],
  ['Chiến trường xưa, nơi Ấn Trấn Hồn vỡ lần đầu tiên.', 'The ancient battlefield where the Soul Seal first shattered.']
];
// đợt 11 – lời chào của người kể chuyện mỗi vùng sau khi trùm đã ngã (thay câu chào cũ)
export const ADV_WON = [
  ['Cả làng ngủ yên rồi, cháu ạ. Lâu lắm mới nghe tiếng trẻ con cười ngoài ruộng.', 'The whole village sleeps soundly now, child. It has been so long since I heard children laughing in the fields.'],
  ['Rừng trúc lại hát. Ngươi đã trả lại cho nó giọng của mình.', 'The grove sings again. You gave it back its voice.'],
  ['Đêm nay phố sáng đèn mà không ai phải nhìn qua vai. Uống chén trà đi.', 'Tonight the streets are lit and no one looks over their shoulder. Have some tea.'],
  ['Băng vẫn lạnh, nhưng gió đã thôi gào. Núi đang thở lại.', 'The ice is still cold, but the wind has stopped screaming. The mountain breathes again.'],
  ['Lò rèn lại đỏ lửa — lần này để rèn cày, không phải rèn gươm.', 'The forges burn again — this time for ploughs, not swords.'],
  ['Sấm vẫn rền, nhưng không còn giận dữ. Chỉ là mưa thôi.', 'The thunder still rolls, but without anger. It is only rain now.'],
  ['Hoa vẫn rơi. Nhưng giờ người ta dám dừng lại để ngắm.', 'The petals still fall. But now people dare to stop and watch.'],
  ['Hư Không im lặng. Ta chưa từng nghĩ sự im lặng lại ấm áp đến thế.', 'The Void is silent. I never thought silence could feel so warm.'],
  ['Cát đã phủ lại những ngôi mộ. Để các vị vua ngủ tiếp.', 'Sand has covered the tombs again. Let the kings sleep on.'],
  ['Pha lê ngân một nốt duy nhất — nốt bình yên.', 'The crystals ring a single note — the note of peace.'],
  ['Mưa đêm rửa sạch lời thề cũ. Các võ sĩ có thể nghỉ rồi.', 'The night rain has washed the old oath away. The warriors may rest now.'],
  ['Chiến trường xưa chỉ còn là đồng cỏ. Ngươi đã kết thúc điều mà trăm năm không ai kết thúc nổi.', 'The old battlefield is only grassland now. You ended what no one could end for a hundred years.']
];
// đợt 11 – trùm theo giai đoạn: câu nói khi bước vào giai đoạn cuối (≤30% máu)
export const ADV_LAST = [['Ta chưa ngã đâu!', 'I have not fallen yet!'], ['Cả mảnh ấn này… cháy cùng ta!', 'This shard… burns with me!'], ['Đủ rồi. Tất cả hoặc không gì cả!', 'Enough. All or nothing!'], ['Ngươi sẽ phải trả giá cho từng vết thương!', 'You will pay for every wound!']];
// đợt 11 – sự kiện cứu người lữ hành: tiếng kêu cứu / lời cảm ơn / quà
export const ADV_RESCUE = {
  who: [['Người Hái Thuốc', 'Herb Gatherer'], ['Lữ Khách', 'Traveler'], ['Người Đưa Thư', 'Courier'], ['Nhà Sư Hành Cước', 'Wandering Monk'], ['Thợ Săn Già', 'Old Hunter']],
  help: [['Cứu tôi với! Bọn chúng định cướp hết!', 'Help! They mean to rob me blind!'], ['Có ai không? Tôi bị vây rồi!', 'Anyone? I am surrounded!'], ['Làm ơn… tôi chỉ là người qua đường!', 'Please… I am only passing through!']],
  thanks: [['Ân nhân! Chút thuốc này, xin nhận cho.', 'My savior! Please take these medicines.'], ['Tôi còn sống là nhờ ngài. Đây là thứ quý nhất tôi có.', 'I live because of you. This is the most precious thing I own.'], ['Cảm ơn ngài. Tôi sẽ kể chuyện ngài khắp các trại.', 'Thank you. I will tell your tale in every camp.']]
};
// đợt 11 – Thí Luyện ở Đài Thách Đấu: ba đợt quái liên tiếp trong đấu trường
// đợt 14 – bí mật mỗi vùng (3 chỗ, cố định theo vùng): [kiểu, lời khắc vi, en]. kiểu: 0 hũ chôn (vàng + thuốc), 1 bia cổ (kinh nghiệm + truyện), 2 khám thờ ẩn (bảo vật)
export const ADV_SECRET = [
  [[0, 'Hũ bạc ông lý trưởng chôn dưới gốc đa, ghi: “cho ngày làng cần”.', 'The headman’s silver jar under the banyan: “for the day the village needs it”.'], [1, 'Bia đá: “Nơi đây ba trăm võ sĩ ngã xuống, Ấn giữ họ yên giấc.”', 'Stone tablet: “Three hundred warriors fell here. The Seal keeps them asleep.”'], [2, 'Khám thờ nhỏ sau ruộng, nhang vẫn còn ấm.', 'A small shrine behind the paddy; the incense is still warm.']],
  [[0, 'Ống trúc bịt sáp, bên trong là bạc của người hái măng.', 'A wax-sealed bamboo tube, the shoot-gatherers’ silver inside.'], [1, 'Khắc trên thân trúc già: “Kiếm nhanh không bằng lòng tĩnh.”', 'Carved in old bamboo: “A fast blade is no match for a still heart.”'], [2, 'Hộc đá dưới thác, ai đó cất món quý ở đây.', 'A stone niche under the falls; someone hid a treasure here.']],
  [[0, 'Két sắt gỉ sau tiệm cầm đồ đã đóng cửa.', 'A rusted strongbox behind a shuttered pawnshop.'], [1, 'Chữ sơn trên tường: “Bọn súng đến từ cảng, đêm mồng ba.”', 'Paint on the wall: “The gunmen came from the docks, the third night.”'], [2, 'Bàn thờ tổ trong con hẻm không đèn.', 'An ancestor altar in an unlit alley.']],
  [[0, 'Bọc da chôn dưới tuyết của đoàn buôn mất tích.', 'A leather bundle under the snow, from a lost caravan.'], [1, 'Bia băng: “Kẻ leo tới đây đã quên vì sao mình leo.”', 'Ice tablet: “Whoever climbs this high forgets why they climbed.”'], [2, 'Hang nhỏ có tượng thần núi, mắt khảm đá xanh.', 'A tiny cave with a mountain god, eyes of blue stone.']],
  [[0, 'Thỏi đồng đúc dở bỏ lại bên lò nguội.', 'Half-cast copper bars left by a cold furnace.'], [1, 'Dấu búa trên đe đá: “Lửa thử vàng, gian nan thử sức.”', 'Hammer marks on a stone anvil: “Fire tests gold, hardship tests strength.”'], [2, 'Khám đá đen, bên trong còn hơi nóng.', 'A black stone reliquary, still warm inside.']],
  [[0, 'Bình gốm vùi nơi sét đánh, vàng đã chảy thành giọt.', 'A clay pot buried where lightning struck; the gold has melted into beads.'], [1, 'Bia nứt: “Sấm là tiếng các hồn gọi tên nhau.”', 'Cracked tablet: “Thunder is the dead calling each other’s names.”'], [2, 'Miếu hoang trên gò, chuông đồng vẫn ngân.', 'An abandoned hilltop shrine, its bronze bell still humming.']],
  [[0, 'Rương nhỏ của cô dâu chưa kịp về nhà chồng.', 'A bride’s small chest, never carried to her new home.'], [1, 'Thơ khắc vỏ cây: “Hoa rơi không hẹn, người đi không về.”', 'Verse in the bark: “Petals fall unbidden; those who leave do not return.”'], [2, 'Khám gỗ đào giấu trong gốc cây rỗng.', 'A peachwood shrine hidden in a hollow trunk.']],
  [[0, 'Túi vàng trôi lơ lửng giữa hai tảng đá.', 'A purse of gold drifting between two floating stones.'], [1, 'Tiếng vọng thành chữ: “Ấn vỡ từ bên trong, không phải bên ngoài.”', 'An echo becomes words: “The Seal broke from within, not without.”'], [2, 'Bệ thờ không chân, treo giữa hư không.', 'An altar with no legs, hanging in the void.']],
  [[0, 'Bình vàng trong mộ phụ tá, không ai canh.', 'A gold urn in a steward’s tomb, unguarded.'], [1, 'Văn bia: “Vua đã bán linh hồn để giữ cát khỏi tràn vào thành.”', 'Epitaph: “The king sold his soul to keep the sand out of the city.”'], [2, 'Phòng kín sau tường đổ, ánh vàng lọt qua khe.', 'A sealed room behind a fallen wall, gold light through the cracks.']],
  [[0, 'Mạch pha lê vỡ, bên trong toàn hạt bạc.', 'A cracked crystal vein, full of silver grains.'], [1, 'Pha lê ghi lại một giọng nói: “Đừng tin tiếng vang của chính mình.”', 'A crystal holds a voice: “Never trust your own echo.”'], [2, 'Khối pha lê bọc một món đồ cổ.', 'A crystal block with an old relic sealed inside.']],
  [[0, 'Hộp sơn mài của một võ sĩ, dây buộc đã mục.', 'A warrior’s lacquer box, its cord long rotted.'], [1, 'Lời thề khắc cột đền: “Canh giữ cho đến khi có người xứng đáng.”', 'An oath carved in a pillar: “Keep watch until someone worthy comes.”'], [2, 'Gian thờ phụ dưới mưa, cửa chỉ mở cho người kiên nhẫn.', 'A side altar in the rain; it opens only to the patient.']],
  [[0, 'Rương quân lương chôn vội trước trận cuối.', 'A war chest buried in haste before the last battle.'], [1, 'Lá cờ rách, chữ còn đọc được: “Ấn vỡ, nhưng chúng ta không lùi.”', 'A torn banner, still legible: “The Seal is broken, but we do not retreat.”'], [2, 'Mộ tướng quân, kiếm cắm trên đá vẫn sáng.', 'A general’s grave; the sword in the stone still gleams.']]
];
export const ADV_TRIAL = [{ n: 3, el: 0, vi: 'Đợt 1 · Tiên phong', en: 'Wave 1 · Vanguard' }, { n: 3, el: 1, vi: 'Đợt 2 · Tinh nhuệ', en: 'Wave 2 · Elite guard' }, { n: 2, el: 1, champ: 1, vi: 'Đợt 3 · Kẻ Thách Đấu', en: 'Wave 3 · The Challenger' }];
// Bộ đòn trùm của các vùng hồi sau (cùng định dạng BOSS_KIT, xem chú thích ở trên). sty: lối đánh AI_STYLE
const ADV_BK = [
  ['Thủ Mộ Hoàng Hôn', 'Warden of the Dusk Tomb', { sty: 'brute', c: '#f0a050', dm: 2.33, k: -0.04, ph: [
    { rest: 1.1, gap: 2.4, pause: 0.5, sig: [['combo', 'slash spin | smash'], ['delay', 0.3, 0.8, 0.3], ['skill', 'sand', 1], ['nova', 230, 1.5, 0.85, 1, 'quake'], ['mix', 'cleave', 'reap', 0.3, 0.8]] },
    { at: 0.5, t: ['Cát Vùi Vương Triều', 'The Sands Bury Kingdoms'], open: ['aura'], rest: 0.9, gap: 1.9, pause: 0.45, sig: [['leap', 2], ['skill', 'sunbr', 1], ['combo', 'thrust spin | smash'], ['grab'], ['nova', 270, 1.6, 0.8, 1, 'quake'], ['mix', 'cleave', 'reap', 0.3, 0.9]] }] }],
  ['Mẫu Hậu Pha Lê', 'Crystal Matriarch', { sty: 'duelist', c: '#7ad8f0', dm: 1.65, k: -0.04, ph: [
    { rest: 1, gap: 2.3, pause: 0.45, sig: [['combo', 'slash slash2 | thrust'], ['skill', 'ice', 1], ['nova', 220, 1.4, 0.8, 0, 'frost'], ['skill', 'wall', 1], ['mix', 'stepCut', 'lowSlash', 0.2, 0.6]] },
    { at: 0.5, t: ['Vương Miện Lăng Kính', 'The Prism Crown'], rest: 0.85, gap: 1.9, pause: 0.4, sig: [['skill', 'icedrag', 1], ['combo', 'slash slash2 | slash thrust'], ['nova', 260, 1.6, 0.75, 0, 'frost'], ['skill', 'omni', 1], ['grab'], ['combo', 'slash lowSlash | stepCut']] }] }],
  ['Kiếm Quỷ Vũ Dạ', 'Rainnight Blade Demon', { sty: 'duelist', c: '#d8463a', dm: 1.66, k: -0.04, ph: [
    { rest: 1, gap: 2.2, pause: 0.45, sig: [['combo', 'slash slash2 | slash slash2'], ['skill', 'raikiri', 1], ['delay', 0.3, 0.85, 0.35], ['skill', 'windcut', 1], ['mix', 'cleave', 'reap', 0.3, 0.9]] },
    { at: 0.55, t: ['Mưa Máu', 'Blood Rain'], open: ['clone'], rest: 0.85, gap: 1.8, pause: 0.4, sig: [['skill', 'kamui', 1], ['combo', 'slash slash2 | slash | smash'], ['leap', 1], ['grab'], ['skill', 'raikiri', 1], ['delay', 0.35, 0.9, 0.5], ['combo', 'slash slash2 | heelFin']] }] }],
  ['Chiến Hồn Nguyên Thủy', 'The First War Soul', { sty: 'guardian', c: '#e8d8a8', dm: 1.86, k: -0.04, ph: [
    { rest: 1, gap: 2.3, pause: 0.5, sig: [['combo', 'thrust thrust | spin'], ['delay', 0.3, 0.8, 0.3], ['nova', 240, 1.5, 0.8, 1, 'quake'], ['grab'], ['mix', 'OH', 'sweep', 0.3, 0.85]] },
    { at: 0.6, t: ['Vạn Hồn Đứng Dậy', 'Ten Thousand Souls Rise'], open: ['titan'], rest: 0.9, gap: 1.9, pause: 0.45, sig: [['skill', 'haki', 1], ['leap', 2], ['combo', 'slash spin | thrust smash'], ['skill', 'gravity', 1], ['nova', 270, 1.6, 0.75, 0, 'flash']] },
    { at: 0.3, t: ['Trận Chiến Đầu Tiên', 'The First Battle'], open: ['heal'], rest: 0.8, gap: 1.6, pause: 0.4, sig: [['skill', 'starfall', 1], ['leap', 2], ['delay', 0.35, 0.9, 0.5], ['grab'], ['nova', 290, 1.7, 0.7, 1, 'quake'], ['combo', 'thrust thrust | spin | smash'], ['mix', 'OH', 'sweep', 0.25, 0.95]] }] }]
];
for (const [vi, en, k] of ADV_BK) { BOSS_KIT[vi] = BOSS_KIT[en] = k; AI_STYLE[vi] = AI_STYLE[en] = k.sty; }
