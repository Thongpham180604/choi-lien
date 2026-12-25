// Chiến Hồn – lõi trận đấu (không phụ thuộc DOM, chạy được trong Node để kiểm thử).
// Toạ độ: mặt đất y = 0, y âm là lên trên. Mọi chiêu thức chạy theo dữ liệu trong data.js (SKILL[id].t + .p).
import { MOVES, WEAPON, SKILL, MAP, BEASTS, AI_STYLE, BOSS_KIT, MOB_ARCH, AI_LINK, gearStats, weaponClass, moveSet, PASSIVES } from './data.js';
import { castOrigin, castRegrip } from './pose.js';
import { xCast, xProj, xPre, xPost, xFighter, xStart, xMelee, xUseful, XFX, XFX0, xTaken } from './skx.js'; // đợt 24: cơ chế chiêu/vũ khí mới

export const GUN_MUL = 0.412;
export const GRAV = 2300, RUN = 340, JUMP = 800, AIRJ = 690, BASE_DMG = 66, H = 150;
// nhảy thật: thân người tự bật lên rơi nhanh hơn vật bị hất (trọng lực khi tự nhảy ×1.2) → cung thấp, nhanh: đỉnh ~116 px (~0,77 chiều cao người), bay ~0,58 s; nhảy kép thêm ~86 px (đủ lên bục 170 px)
export const JUMP_G = 1.2;
const sgn = (v) => (v < 0 ? -1 : 1);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const IN0 = () => ({ mx: 0, down: false, up: false, crouch: false, atk: false, atkH: false, kick: false, kickH: false, hvy: false, hvyH: false, jump: false, block: false, dodge: false, rage: false, step: 0, s: [false, false, false, false, false] });
let UID = 1;

// Vũ khí giả cho quái thú
function beastWeapon(sp) { const B = BEASTS[sp]; return { id: 'beast_' + sp, kind: 'melee', reach: B.reach, spd: 1, dmg: B.dmg || 0.9, wt: 0, chain: [B.atk], heavy: B.atk, draw: { t: 'none' } }; }

// Tạo đấu sĩ. o: { team, x, w, s, slv: {id: cấp}, gear: [id giáp], ctrl, lv, hp, dmgMul, sc, col, name, train, beast, boss }
export function fighter(o) {
  const B = o.beast ? BEASTS[o.beast] : null;
  let w = B ? beastWeapon(o.beast) : WEAPON[o.w] || WEAPON.fist; const tr = o.train || {}, gs = o.gx ? Object.assign(gearStats(null), o.gx) : gearStats(o.gear), sc = (o.sc || 1) * (B ? B.sc : 1);
  if (!B && o.gx && o.gx.ench && !w.el && WEAPON[w.id + '_' + o.gx.ench]) w = WEAPON[w.id + '_' + o.gx.ench]; // vũ khí rèn đã phù phép: cầm bản hệ
  const pas = B || o.nopas ? [] : [...new Set([...((o.gx ? o.gx.pas : gs.pas) || []), ...(o.pas || []), ...(w.pas || [])])].filter((k) => PASSIVES[k]);
  const maxHp = Math.round(1000 * (o.hp || 1) * (B ? B.hp : 1) * (1 + 0.06 * (tr.hp || 0) + gs.hp / 100));
  return { id: o.id || 'f' + UID++, team: o.team || 0, name: o.name || '', col: o.col || '#e8536f', main: o.main !== false, clone: !!o.clone, boss: !!o.boss, beast: o.beast || null, fly: !!(B && B.fly),
    hw: (B ? B.hw : 20), hh: (B ? B.hh : H), gear: (o.gear || []).slice(), look: o.look || null, hoverY: -150,
    x: o.x || 0, y: B && B.fly ? -150 : 0, vx: 0, vy: 0, face: o.face || 1, sc, ground: !(B && B.fly), jumps: 0, airDash: 0, drop: 0,
    hp: maxHp, maxHp, en: o.en != null ? o.en : Math.min(100, 30 + (gs.ki || 0)), gcr: (gs.cr || 0) / 100, gls: (gs.ls || 0) / 100, guard: 100, w, skills: (o.s || []).slice(0, 5), slv: o.slv || {}, cd: {}, ammo: w.fire ? w.fire.mag : 0, reload: 0, fireCd: 0, spin: 0, alt: 0,
    atkMul: (o.dmgMul || 1) * (1 + 0.05 * (tr.atk || 0) + gs.dmg / 100), defMul: Math.max(0.35, (1 - 0.04 * (tr.def || 0)) * (1 - gs.def / 100)), enMul: 1 + 0.08 * (tr.en || 0) + gs.en / 100,
    spdMul: (1 + gs.spd / 100) * (B ? B.sp : 1), jumpMul: 1 + gs.jump / 100,
    st: 'idle', t: 0, mv: null, parT: 0, gbT: 0, chg: 0, chain: 0, chainT: 0, stun: 0, inv: 0, dodgeCd: 0, castT: 0, castFn: null, skillId: null, kc: 0, runT: 0, crouch: false, buf: { atk: 0, kick: 0, hvy: 0, jump: 0, dodge: 0, step: 0, stepD: 0, s: [0, 0, 0, 0, 0] }, stepT: 0, stepCd: 0, landT: 0, airAtk: 0,
    fx: { shield: 0, shieldHp: 0, heal: 0, aura: 0, gold: 0, titan: 0, sub: 0, slow: 0, root: 0, burn: 0, burnDps: 0, rage: 0, focus: 0, ...XFX0 }, rage: 0, pdodges: 0, rages: 0, combo: 0, comboT: 0, dealt: 0, taken: 0, maxCombo: 0, hits: 0, kills: 0, parries: 0,
    pas, pst: {}, gvis: (o.gx && o.gx.vis) || null, // nội tại (bộ giáp đủ món / thức tỉnh / thông thạo) + bộ đếm; gvis: dữ liệu vẽ vũ khí rèn (gear.itemLook)
    ctrl: o.ctrl || 'ai', lv: o.lv || 3, pers: o.pers || null, ai: { t: 0, plan: null, planT: 0, castCd: 2, fire: false }, in: IN0(), life: o.life || 0, dead: false, deadT: 0, lastBy: null };
}
// Hệ số sát thương hiện tại của đấu sĩ
export function power(f) { const x = f.fx; return f.atkMul * (x.gold ? 1.5 : x.aura ? 1.4 : 1) * (x.titan ? 1.3 : 1); }
export function skillLv(f, id) { return clamp(f.slv[id] || 1, 1, 5); }

export class Battle {
  constructor(o) {
    this.map = MAP[o.map] || MAP.temple; this.W = o.W || this.map.w; this.rand = o.rand || Math.random; this.f = []; this.p = []; this.later = []; this.ev = []; this.marks = []; this.walls = [];
    this.t = 0; this.hitstop = 0; this.slow = 0; this.over = false; this.winner = -1; this.mode = o.mode || 'solo'; this.noEnd = !!o.noEnd || this.mode === 'sandbox';
    this.hzT = 3 + this.rand() * 3; this.wind = 0; this.windT = 6; this.grav = this.map.hz === 'void' ? 0.82 : 1; this.plats = o.plats || this.map.plats; this.hz = o.hz !== undefined ? o.hz : this.map.hz;
  }
  add(f) { this.f.push(f); return f; }
  // e.$: võ sĩ đang được bước (online: sự kiện do chính hành động của người chơi đó gây ra – máy khách tự dự đoán, không cần máy chủ gửi lại)
  emit(e) { if (this.ev.length < 500) { if (this.cur) e.$ = this.cur.id; this.ev.push(e); } }
  enemies(f) { const r = []; for (const o of this.f) if (o.team !== f.team && !o.dead) r.push(o); return r; }
  // người chơi không tự nhắm: chỉ nhắm kẻ địch phía trước mặt (hoặc đang sát người)
  aimEnemy(f) { if (f.ctrl === 'ai') return this.nearestEnemy(f); if (f.lockOn && f.lt && !f.lt.dead) return f.lt; let b = null, d = 1e9; for (const o of this.f) { if (o.team === f.team || o.dead) continue; const dx = o.x - f.x; if (Math.sign(dx) !== f.face && Math.abs(dx) > 40) continue; const k = Math.abs(dx) + Math.abs(o.y - f.y) * 0.5 + (o.main ? 0 : 120); if (k < d) { d = k; b = o; } } return b; }
  nearestEnemy(f) { let b = null, d = 1e9; for (const o of this.f) { if (o.team === f.team || o.dead) continue; const k = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * 0.5 + (o.main ? 0 : 120); if (k < d) { d = k; b = o; } } return b; }
  step(dt) {
    for (const e of this.marks) e.t -= dt; if (this.marks.length) this.marks = this.marks.filter((m) => m.t > -0.3);
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    if (this.slow > 0) { this.slow -= dt; dt *= 0.3; }
    this.t += dt;
    if (this.later.length) { for (const l of this.later) { l.t -= dt; if (l.t <= 0 && !l.done) { l.done = true; l.fn(); } } this.later = this.later.filter((l) => !l.done); }
    this.hazards(dt);
    for (const w of this.walls) w.t -= dt; if (this.walls.length) this.walls = this.walls.filter((w) => { if (w.t > 0 && w.hp > 0) return true; this.emit({ k: 'crumble', x: w.x, c: w.c }); return false; });
    for (let i = 0; i < this.f.length; i++) { const f = this.f[i]; if (f.ctrl === 'ai' && !f.dead) (f.beast ? beastThink : aiThink)(this, f, dt); if (this.pre) this.pre(f, dt); /* bản 3D: cổng thể lực */ this.cur = f; stepFighter(this, f, dt); xFighter(this, f, dt); this.cur = null; }
    for (const p of this.p) stepProj(this, p, dt); this.p = this.p.filter((p) => !p.dead);
    pushApart(this); // sau đạn/chiêu: trúng đòn đổi trạng thái (vd. đang lăn → choáng) cũng được tách thân ngay
    for (const f of this.f) if (f.clone && !f.dead && (f.life -= dt) <= 0) { f.dead = true; f.vanish = true; this.emit({ k: 'poof', x: f.x, y: f.y - 70, c: f.col }); }
    this.f = this.f.filter((f) => !(f.clone && f.dead && (f.vanish || f.deadT > 0.8)) && !(f.gone));
    if (!this.over && !this.noEnd) { const alive = new Set(); for (const f of this.f) if (f.main && !f.dead) alive.add(f.team); if (alive.size <= 1) { this.over = true; this.winner = alive.size ? [...alive][0] : -1; this.slow = 0.9; this.emit({ k: 'ko' }); } }
  }
  // Mối nguy riêng từng bản đồ
  hazards(dt) {
    const hz = this.hz; if (!hz || hz === 'ice' || hz === 'void') return;
    if (hz === 'wind') { this.windT -= dt; if (this.windT <= 0) { this.windT = 7 + this.rand() * 4; this.wind = this.wind ? 0 : (this.rand() < 0.5 ? -1 : 1) * 380; if (this.wind) this.emit({ k: 'text', s: this.wind > 0 ? '→ GIÓ →' : '← GIÓ ←', en: this.wind > 0 ? '→ GUST →' : '← GUST ←', x: 0, y: -330, c: '#fff', screen: 1 }); else this.windT = 4 + this.rand() * 3; }
      if (this.wind) for (const f of this.f) if (!f.dead && !f.fly) f.vx += this.wind * dt * (f.ground ? 1 : 1.4); return; }
    this.hzT -= dt; if (this.hzT > 0) return; this.hzT = hz === 'lava' ? 4.5 + this.rand() * 3 : 5 + this.rand() * 4;
    const pool = this.f.filter((f) => f.main && !f.dead && !f.beast), tg = pool[Math.floor(this.rand() * pool.length)]; if (!tg) return;
    const x = clamp(tg.x + (this.rand() - 0.5) * 240, -this.W + 60, this.W - 60), warn = hz === 'lava' ? 1.1 : 0.9;
    this.marks.push({ k: hz, x, t: warn, w: 70 });
    this.later.push({ t: warn, fn: () => { this.emit({ k: hz === 'lava' ? 'geyser' : 'bolt', x, c: hz === 'lava' ? '#ff7a3a' : '#f2e14e' }); this.emit({ k: 'shake', v: 7 }); this.emit({ k: 'sfx', s: hz === 'lava' ? 'boom' : 'thunder' });
      for (const f of this.f) if (!f.dead && Math.abs(f.x - x) < 46 && f.y > -260) hit(this, null, f, { dmg: 100, kb: [sgn(f.x - x) * 200, -700], stun: 0.6, from: x, unblock: true, c: hz === 'lava' ? '#ff7a3a' : '#f2e14e', big: true, burn: hz === 'lava' ? 2 : 0 }); } });
  }
}

const free = (f) => f.st === 'idle' || f.st === 'run' || f.st === 'air' || f.st === 'block';
// Đánh hụt: lưỡi vung vào khoảng không kéo theo cả thân – thu đòn lâu hơn (vũ khí càng nặng, đòn càng lớn càng lâu), nửa đầu phần thu không bước huỷ được → bị trừng phạt
function whiffed(b, f, m) {
  if (f.beast || m.dive) return; const wt = f.w.wt || 0, ext = (0.035 + 0.11 * wt * (m.leg ? 0.5 : 1)) * (m.hv || m.big || m.id === 'smash' || m.id === 'slam' ? 1.4 : 1);
  m.whiff = 1; m.dur += ext; m.can = Math.min(m.dur, (m.can || m.a1) + ext); f.whiffs = (f.whiffs || 0) + 1; b.emit({ k: 'whiff', f: f.id, x: f.x + f.face * 60, y: f.y - 90, mv: m.id, ext });
}
const whiffHold = (f) => !!(f.mv && f.mv.whiff && f.t < f.mv.a1 + ((f.mv.can || f.mv.a1) - f.mv.a1) * 0.5);
function setSt(f, st) { f.st = st; f.t = 0; f.parried = false; }
function setSt2(f, st) { if (f.st !== st) setSt(f, st); }
export function canAct(f) { return free(f) || (f.st === 'atk' && f.mv && f.t >= (f.mv.can || f.mv.a1 + 0.02)) || f.st === 'shoot'; }
const FXK = ['shield', 'heal', 'aura', 'gold', 'titan', 'sub', 'slow', 'root', 'burn', 'rage', 'focus', ...XFX];

// Lệnh đệm dùng hướng lúc bấm (ảnh chụp bf.pd). Nhân nhượng 35 ms: bấm nút trước, hướng tới ngay sau (hai phím gần như cùng lúc) vẫn tính là có hướng.
function withPD(f, fn) {
  const bf = f.buf, pd = bf.pd, inp = f.in; if (!pd || f.ctrl === 'ai') return fn();
  if (!pd.mx && !pd.up && !pd.crouch && !pd.block && bf.pdT < 0.035) return fn();
  const m = inp.mx, u = inp.up, c = inp.crouch, k = inp.block, d = inp.down; inp.mx = pd.mx; inp.up = pd.up; inp.crouch = pd.crouch; inp.block = pd.block; inp.down = pd.down;
  try { return fn(); } finally { inp.mx = m; inp.up = u; inp.crouch = c; inp.block = k; inp.down = d; }
}
// Máy quay mặt như người: đối thủ vượt qua đầu / lăn ra sau lưng thì mất một nhịp phản xạ mới xoay người (cấp thấp chậm hơn), không lật tức thì
function aiFace(b, f, T, dt) {
  const dx = T.x - f.x, want = sgn(dx), ai = f.ai; if (want === f.face) { ai.turnT = 0; return; }
  if (Math.abs(dx) < 6) return; // đứng chồng lên nhau: giữ hướng cũ, không lật qua lật lại
  if (!f.ground || f.beast || f.fly) { f.face = want; ai.turnT = 0; return; }
  if (!(ai.turnD > 0)) { const P = aiProfile(f); ai.turnD = (0.06 + 0.15 * (1 - P.k)) * (0.7 + b.rand() * 0.6) * (f.boss ? 0.7 : 1); }
  ai.turnT = (ai.turnT || 0) + dt; if (ai.turnT >= ai.turnD || Math.abs(dx) > 260) { f.face = want; ai.turnT = 0; ai.turnD = 0; }
}
function stepFighter(b, f, dt) {
  const inp = f.in, bf = f.buf, fx = f.fx;
  f.t += dt; f.inv = Math.max(0, f.inv - dt); f.dodgeCd -= dt; if (f.atkLock > 0) f.atkLock -= dt; f.fireCd -= dt; f.comboT -= dt; if (f.comboT <= 0) { f.combo = 0; f.lock = 0; f.wallT = 0; } f.drop -= dt; if (f.shoved > 0) f.shoved -= dt; if (f.stepCd > 0) f.stepCd -= dt; if (f.landT > 0) f.landT -= dt; if (f.stepT > 0 && f.st !== 'run' && f.st !== 'idle') f.stepT = 0;
  if (f.parT > 0) f.parT = Math.max(0, f.parT - dt); if (f.gbT > 0) f.gbT = Math.max(0, f.gbT - dt); f.chg = 0; // hoạt ảnh: gạt đòn · vỡ thủ · tụ lực
  for (const k in f.cd) f.cd[k] -= dt;
  for (let i = 0; i < FXK.length; i++) { const k = FXK[i]; if (fx[k] > 0) fx[k] = Math.max(0, fx[k] - dt); }
  if (!fx.shield) fx.shieldHp = 0;
  if (f.dead) { f.deadT += dt; physics(b, f, dt); return; }
  if (fx.heal > 0) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.06 * dt);
  if (fx.burn > 0) { f.hp -= fx.burnDps * dt; if (f.hp <= 1) f.hp = 1; }
  if (!f.clone) f.en = Math.min(100, f.en + 6.5 * f.enMul * (fx.gold ? 3.5 : fx.aura ? 2.2 : 1) * dt);
  // thủ: không đỡ thì hồi; giữ đỡ quá 1 giây thì thanh thủ tự cạn dần (không thể rùa mãi)
  // vừa đỡ một đòn: thế thủ còn rung, hồi chậm (bị ép liên tục thì thủ cạn dần thật sự)
  if (f.st !== 'block') f.guard = Math.min(100, f.guard + 22 * dt * (b.t - (f.blkT || -9) < 0.6 ? 0.3 : 1)); else if (f.t > 1) f.guard = Math.max(0, f.guard - 12 * dt);
  if (f.reload > 0) { f.reload -= dt; if (f.reload <= 0) { f.ammo = f.w.fire.mag; b.emit({ k: 'sfx', s: 'reload' }); } }
  // bộ đệm phím: nhấn sớm một chút vẫn ra đòn
  // người chơi: đòn / chiêu đệm 0,26 s (bấm sớm trong lúc thu đòn / khựng đòn vẫn ra đúng khung đầu tiên được phép – không nhanh hơn khi bấm loạn: cổng thu đòn vẫn giữ nhịp);
  // nhảy / lướt đệm ngắn hơn (0,15 / 0,18 s) để không bật nhảy / lăn ngoài ý muốn sau khi bị đánh trúng
  const ai = f.ctrl === 'ai', BW = ai ? 0.18 : 0.26, BJ = ai ? 0.18 : 0.15, BD = ai ? 0.18 : 0.18;
  // hướng tại lúc bấm: ảnh chụp từ bộ đọc phím (inp.pd) – lệnh đệm ra đúng đòn theo hướng đã giữ khi bấm, không theo hướng lúc nó được thực hiện
  if ((inp.atk || inp.kick || inp.hvy) && !ai) { bf.pd = inp.pd || { mx: inp.mx, up: inp.up, crouch: inp.crouch, block: inp.block, down: inp.down }; bf.pdT = 0; } else if (bf.pd) bf.pdT += dt; inp.pd = null;
  // thoát ném: bị túm/quật thì bấm ĐÁNH hoặc ĐÁ trong 0,16 s đầu (bấm loạn từ trước lúc bị túm thì không tính)
  if ((inp.atk || inp.kick) && !ai) { if (f.st === 'hit' && f.thrT != null && b.t - f.thrT <= 0.16 && !(f._ap > f.thrT - 0.22)) f.tech = 1; f._ap = b.t; }
  bf.atk = inp.atk ? BW : bf.atk - dt; bf.kick = inp.kick ? BW : bf.kick - dt; if (inp.atk && inp.kick && inp.lb) { if (inp.lb === 'kick') bf.atk -= 0.001; else bf.kick -= 0.001; } inp.atk = false; inp.kick = false; inp.lb = null; if (f.beast && bf.kick > 0) { bf.atk = Math.max(bf.atk, bf.kick); bf.kick = 0; } bf.hvy = inp.hvy ? BW : bf.hvy - dt; inp.hvy = false;
  bf.jump = inp.jump ? BJ : bf.jump - dt; inp.jump = false; bf.dodge = inp.dodge ? BD : bf.dodge - dt; inp.dodge = false;
  if (inp.step) { bf.step = 0.16; bf.stepD = sgn(inp.step); inp.step = 0; } else bf.step -= dt; // bước lướt (nhấn đúp hướng)
  for (let i = 0; i < 5; i++) { bf.s[i] = inp.s[i] ? BW : bf.s[i] - dt; inp.s[i] = false; }
  // thời gian đang chạy đà (để phân biệt đòn 'tới' và đòn 'đang chạy')
  if (f.st === 'run' && f.ground && Math.abs(f.vx) > RUN * 0.55 && sgn(f.vx) === f.face) f.runT += dt; else f.runT = 0;
  const spd = (fx.gold ? 1.3 : fx.aura ? 1.25 : 1) * (fx.rage ? 1.15 : 1) * (fx.slow ? 0.55 : 1) * (fx.haste ? 1.3 : 1) * (1 - f.w.wt * 0.1) * f.spdMul;
  const tgt = b.nearestEnemy(f);
  f.foeD = tgt ? Math.abs(tgt.x - f.x) : 1e9; // hình vẽ: không có đối thủ gần → đi bộ thả lỏng thay vì bước thủ
  // khoá mục tiêu (người chơi): mục tiêu đang chọn, hoặc kẻ địch gần nhất
  const lock = f.lockOn && f.ctrl !== 'ai';
  if (lock) { if (f.target && (f.target.dead || f.target.team === f.team)) f.target = null; const n = f.target || tgt; f.lt = n && Math.abs(n.x - f.x) < 1100 ? n : null; } else f.lt = null;
  const faceT = () => { const n = f.lt; if (n && Math.abs(n.x - f.x) > 6) f.face = sgn(n.x - f.x); };
  switch (f.st) {
    case 'hit': if (f.t >= f.stun && (f.ground || f.fly)) { setSt(f, f.ground ? 'idle' : 'air'); f.combo = 0; } break;
    case 'down': f.inv = 0.2;
      // dậy: lăn né bất tử (né) hoặc bật dậy nhanh (nhảy) sau 0,22 giây nằm; không bấm gì thì tự đứng dậy
      if (f.t > 0.22 && f.ground && !f.beast && bf.dodge > 0) { bf.dodge = 0; const d = Math.abs(inp.mx) > 0.2 ? sgn(inp.mx) : -f.face; setSt(f, 'dodge'); f.wakeRoll = 1; f.dodgeDir = d; f.inv = 0.44; f.dodgeCd = 0.5; f.vx = d * 560; f.wakeRolls = (f.wakeRolls || 0) + 1; b.emit({ k: 'wakeroll', f: f.id, x: f.x, y: f.y, d }); b.emit({ k: 'sfx', s: 'dash' }); break; }
      if (f.t > 0.22 && f.ground && !f.beast && bf.jump > 0) { bf.jump = 0; setSt(f, 'getup'); f.t = 0.12; f.inv = 0.42; b.emit({ k: 'quickrise', f: f.id, x: f.x, y: f.y }); break; }
      if (f.t > 0.65) { setSt(f, 'getup'); f.inv = 0.45; } break;
    case 'getup': if (f.t > 0.35) setSt(f, 'idle'); break;
    case 'dodge': if (f.t > 0.3) { setSt(f, f.ground ? 'idle' : 'air'); f.wakeRoll = 0; } break;
    case 'atk': { const m = f.mv; if (m.dive) { if (f.ground && f.t > 0.08) { divesLand(b, f);
          // bổ nhào: vũ khí cắm đất, phải nhấc lên (hở đòn, không huỷ bằng di chuyển được)
          if (m.plunge) { setSt(f, 'atk'); const d = 0.34 + (f.w.wt || 0) * 0.12; f.mv = { id: 'plungeRec', pose: 'smash', dur: d, a: [0, 0], a0: 0.004, a1: 0.008, can: d, nohit: true, nocancel: true, hb: [0, 0, 0, 0], dmg: 0, kb: [0, 0], stun: 0, hitIds: new Set(), tick: 0 }; f.vx = 0; }
          else { setSt(f, 'idle'); f.mv = null; } } else meleeCheck(b, f, m, dt); break; }
      // đao: gồng đủ lực rồi thả → bạt đao (thay cho đòn nặng thường)
      if (m.chgOk && m.full && f.t >= m.a0 * 0.6 && !(f.in.hvyH && f.chgT < 0.8) && f.ground && weaponClass(f.w) === 'katana') { startMove(b, f, 'iai'); f.mv.full = true; b.emit({ k: 'text', s: 'BẠT ĐAO!', en: 'QUICK DRAW!', x: f.x, y: f.y - f.hh * f.sc - 40, c: '#e8f4ff' }); b.emit({ k: 'sfx', s: 'dash' }); break; }
      if (m.chgOk && f.in.hvyH && f.chgT < 0.8 && f.t >= m.a0 * 0.6) { f.t = m.a0 * 0.6; f.chgT += dt; f.chg = Math.min(1, f.chgT / 0.78); f.vx *= Math.pow(0.02, dt); if (f.chgT >= 0.78 && !m.full) { m.full = true; b.emit({ k: 'chgfull', f: f.id, x: f.x, y: f.y - 90, c: f.col }); b.emit({ k: 'sfx', s: 'aura' }); } else if (Math.random() < dt * 20) b.emit({ k: 'chg', f: f.id, x: f.x, y: f.y - 80, c: f.col }); break; }
      // lao người theo đòn: pre = giật lùi nửa đầu lấy đà (đâm thốc), lungeT = lướt suốt khung chém (bạt đao)
      if (m.lungeT && f.t >= m.a1 && !m.stop) { m.stop = 1; f.vx *= 0.2; } // bạt đao: lướt xong thì ghìm chân lại
      // đà lao: bàn chân đạp đất → tốc độ tăng nhanh nhưng không bật tức thì; đang chạy mà ra đòn thì giữ đà chạy (giảm dần), sau khung đánh trượt theo quán tính rồi ghìm chân
      if (f.t < (m.lungeT ? m.a1 : m.a0) && m.lunge && (f.ground || f.fly)) { const pre = m.pre && f.t < m.a0 * 0.5, tv = f.face * (pre ? m.pre : m.lunge) * 1.6 * (f.beast ? f.spdMul : 1) * (f.ctrl !== 'ai' && f.in.mx && sgn(f.in.mx) !== f.face && !m.back && !pre ? 0.3 : 1);
        if (tv * f.vx > 0 && Math.abs(f.vx) > Math.abs(tv)) f.vx = sgn(f.vx) * Math.max(Math.abs(tv), Math.abs(f.vx) * Math.exp(-5 * dt)); else f.vx += (tv - f.vx) * (m.lungeT || pre || (m.pre && f.t < m.a0 * 0.5 + dt) ? 1 : Math.min(1, 55 * dt)); }
      if (f.t >= m.a0 && f.t <= m.a1 && !m.nohit) meleeCheck(b, f, m, dt);
      if (!m.wf && f.t > m.a1 && f.st === 'atk' && f.mv === m) { m.wf = 1; if (!m.nohit && !m.hitIds.size && !m.clash) whiffed(b, f, m); }
      if (f.t >= m.dur) { setSt(f, f.ground ? 'idle' : 'air'); f.mv = null; f.chainT = 0.35; } break; }
    case 'shoot': if (f.t > 0.14) setSt(f, f.ground ? 'idle' : 'air'); break;
    case 'cast': if (f.t >= f.castT) { setSt(f, f.ground ? 'idle' : 'air'); const fn = f.castFn; f.castFn = null; if (fn) fn(); if (f.st !== 'chan') regrip(f); } break;
    case 'chan': if (f.dash) { if (f.ctrl !== 'ai') f.dash = Math.abs(f.dash) * f.face; f.vx = f.dash; } if (f.t >= f.castT) { f.dash = 0; setSt(f, f.ground ? 'idle' : 'air'); if (f.chanEnd) { const e = f.chanEnd; f.chanEnd = null; e(); } regrip(f); } break;
  }
  f.chainT -= dt;
  // người chơi: quay mặt cả khi đang gồng chiêu, đang tung chiêu, đang chém; trong lúc gồng vẫn nhích chậm theo phím
  if (lock && (f.st === 'cast' || f.st === 'chan')) faceT(); // khoá mục tiêu: gồng/tung chiêu luôn quay về phía địch
  if (f.ctrl !== 'ai' && !(fx.root > 0) && Math.abs(inp.mx) > 0.2) {
    if (!lock && (f.st === 'cast' || f.st === 'chan' || f.st === 'atk')) f.face = sgn(inp.mx);
    if (f.st === 'cast' && (f.ground || f.fly)) { const want = inp.mx * RUN * 0.32 * spd, acc = 2400 * dt; f.vx += clamp(want - f.vx, -acc, acc); }
    // đang thu đòn mà bấm di chuyển thì huỷ phần thu đòn, chạy ngay
    if (f.st === 'atk' && f.mv && !f.mv.dive && !f.mv.nocancel && f.t >= f.mv.a1 && f.ground && !whiffHold(f)) { f.atkLock = Math.max(0, (f.mv.can || 0) - f.t); f.mv = null; f.chainT = 0.35; setSt(f, 'run'); f.vx = inp.mx * RUN * spd * 0.75; }
  }
  // giữ đỡ trong lúc thu đòn: về thế thủ ngay (cùng điều kiện với bước huỷ; cổng thu đòn atkLock vẫn giữ, không gạt đòn được ngay)
  if (f.ctrl !== 'ai' && inp.block && !(bf.atk > 0 || bf.kick > 0 || bf.hvy > 0) && !(Math.abs(inp.mx) > 0.2) && f.st === 'atk' && f.mv && !f.mv.dive && !f.mv.nocancel && f.t >= f.mv.a1 && f.ground && !f.beast && !whiffHold(f)) { f.atkLock = Math.max(f.atkLock || 0, (f.mv.can || 0) - f.t); f.mv = null; f.chainT = 0.35; setSt(f, 'idle'); }
  // máy cấp cao: cũng được huỷ phần thu đòn để lùi (như người chơi bấm di chuyển)
  if (f.ctrl === 'ai' && inp.cancel) { inp.cancel = false; if (f.st === 'atk' && f.mv && !f.mv.dive && !f.mv.nocancel && f.t >= f.mv.a1 && f.ground && !(fx.root > 0) && !whiffHold(f)) { f.atkLock = Math.max(0, (f.mv.can || 0) - f.t); f.mv = null; f.chainT = 0.35; setSt(f, 'run'); f.vx = inp.mx * RUN * spd * 0.75; } }
  if (fx.root > 0 && free(f)) { f.vx = 0; inp.mx = 0; }
  if (inp.rage) { inp.rage = false; if (f.rage >= 100 && !f.beast && !f.clone && f.st !== 'down') { f.rage = 0; f.rages++; f.fx.rage = 8; if (f.st === 'hit') { f.stun = 0; f.lock = 0; setSt(f, f.ground ? 'idle' : 'air'); f.inv = Math.max(f.inv, 0.3); } for (const o of b.enemies(f)) if (Math.abs(o.x - f.x) < 170 && Math.abs(o.y - f.y) < 120) { o.vx = sgn(o.x - f.x || 1) * 520; o.vy = Math.min(o.vy, -180); } b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: '#ff3a4a', f: f.id }); b.emit({ k: 'text', s: 'NỘ HỒN!', en: 'SOUL RAGE!', x: f.x, y: f.y - 190, c: '#ff5a5a' }); b.emit({ k: 'shake', v: 10 }); b.emit({ k: 'sfx', s: 'aura' }); b.emit({ k: 'rage', f: f.id, x: f.x, y: f.y - 70 }); } }
  // nhử đòn: đang gồng đòn nặng (trước khi lưỡi lao tới) mà bấm đỡ → bỏ đòn, về thế thủ ngay (mất chút thanh thủ). Đối thủ chen vào sẽ đụng thế đỡ / gạt đòn
  { const bp = inp.block && !f._bh; f._bh = !!inp.block;
    if (bp && f.st === 'atk' && f.mv && f.mv.btn === 'hvy' && !f.mv.dive && !f.mv.sp && f.ground && !f.beast && f.t < f.mv.a0 * 0.62 && f.guard >= 16) {
      f.guard -= 14; f.mv = null; f.chg = 0; f.chgT = 0; setSt(f, 'idle'); f.atkLock = Math.max(f.atkLock || 0, 0.12); f.feints = (f.feints || 0) + 1; f.chainT = 0;
      b.emit({ k: 'feint', f: f.id, x: f.x, y: f.y - f.hh * f.sc - 20 }); b.emit({ k: 'text', s: 'NHỬ ĐÒN', en: 'FEINT', x: f.x, y: f.y - f.hh * f.sc - 30, c: '#d8d0c0' }); } }
  // huỷ đòn bằng chiêu: đòn cận chiến đã trúng thì bấm chiêu là ra chiêu ngay (nối combo)
  if (f.st === 'atk' && f.mv && !f.mv.dive && f.mv.hitIds.size && f.t >= f.mv.a0 && !f.beast) for (let i = 0; i < f.skills.length; i++) if (bf.s[i] > 0 && (f.cd[f.skills[i]] || 0) <= 0 && f.en >= (SKILL[f.skills[i]] || {}).cost) { bf.s[i] = 0; if (useSkill(b, f, f.skills[i], tgt)) { f.casts = (f.casts || 0) + 1; b.emit({ k: 'cancel', x: f.x, y: f.y - 90, c: f.col }); } break; }
  // điều khiển
  if (canAct(f) && !(fx.root > 0 && f.st !== 'atk')) {
    // máy tự quay về đối thủ; người chơi tự chọn hướng bằng phím di chuyển
    if (f.ctrl === 'ai') { if (tgt && free(f)) aiFace(b, f, tgt, dt); }
    else if (f.keepFace) { if (free(f) || f.st === 'block') faceT(); } // bản 3D: luôn nhìn đối thủ, bấm lùi là lùi bước chứ không quay lưng
    // đang giữ đỡ mà địch gần ngay trước mặt: phím hướng chỉ để nhích lên / lùi trong thế thủ, không quay lưng lại đòn đánh
    else if (f.st === 'block' && tgt && f.foeD < 450 && Math.abs(tgt.y - f.y) < 160 && sgn((f.lt || tgt).x - f.x) === f.face && !(f.mouseAim && f.mouseX != null)) { /* địch trước mặt: giữ hướng (địch nhảy qua đầu ra sau lưng thì vẫn phải bấm quay lại) */ }
    else if (Math.abs(inp.mx) > 0.2 && (free(f) || f.st === 'block' || canAct(f)) && !(f.mouseAim && f.mouseX != null)) f.face = sgn(inp.mx); // người chơi quay mặt bất cứ lúc nào có thể hành động (cả lúc đỡ, lúc thu đòn)
    if (lock && (bf.atk > 0 || bf.hvy > 0 || (inp.atkH && f.w.kind === 'gun') || bf.s.some((v, i) => v > 0 && i < f.skills.length))) faceT(); // ra đòn là tự quay về mục tiêu
    let acted = false;
    for (let i = 0; i < f.skills.length && !acted; i++) if (bf.s[i] > 0) { bf.s[i] = 0; if (useSkill(b, f, f.skills[i], tgt)) { acted = true; f.casts = (f.casts || 0) + 1; } }
    // lăn (tới) bất tử gần trọn, 0.06 giây cuối hở; lùi bước ngắn hơn, bất tử ngắn hơn; vũ khí nặng lăn ngắn hơn
    if (!acted && bf.dodge > 0 && f.dodgeCd <= 0 && (f.ground || f.airDash < 1) && !f.beast) { bf.dodge = 0; acted = true; const dir = inp.mx ? sgn(inp.mx) : -f.face, roll = dir === f.face; setSt(f, 'dodge'); if (f.pst) f.pst.dg = 1; f.inv = !f.ground ? 0.26 : roll ? 0.24 : 0.2; f.dodgeCd = 0.65; f.vx = dir * (!f.ground ? 760 : (roll ? 700 : 600) * (1 - (f.w.wt || 0) * 0.15)); f.stepT = 0; if (!f.ground) { f.airDash++; f.vy = Math.min(f.vy, -120); } f.dodgeDir = dir; b.emit({ k: 'dash', x: f.x, y: f.y - 70, d: dir, c: f.col }); b.emit({ k: 'sfx', s: 'dash' }); }
    // bước lướt: nhấn đúp hướng → nhích nhanh một bước (không bất tử), vẫn đánh/đỡ/né ngay được
    if (!acted && bf.step > 0 && f.ground && f.stepCd <= 0 && !f.beast && (free(f) && f.st !== 'block') && !(fx.root > 0)) { bf.step = 0; acted = true; const d = bf.stepD || f.face, wt = f.w.wt || 0;
      setSt(f, 'run'); f.stepT = 0.2; f.stepCd = 0.34; f.stepDir = d; f.vx = d * RUN * (d === f.face ? 2.0 : 1.75) * (1 - wt * 0.22) * Math.min(1.25, spd); b.emit({ k: 'land', x: f.x - d * 10, y: f.y }); b.emit({ k: 'sfx', s: 'dash' }); f.steps = (f.steps || 0) + 1; }
    if (!acted && bf.hvy > 0 && !(f.atkLock > 0) && (f.st !== 'atk' || ((f.ctrl !== 'ai' || f.ai.lk === 'H') && f.mv && f.t >= (f.mv.can || f.mv.a1 + 0.02)))) { bf.hvy = 0; acted = true; if (f.ctrl === 'ai') f.ai.lk = null; withPD(f, () => {
      const G = f.ground && !f.beast && f.w.kind !== 'gun' ? b.enemies(f).find((o) => o.st === 'block' && o.ground && !o.beast && !o.boss && Math.abs(o.x - f.x) < Math.max(80, f.w.reach * 0.7) * f.sc && Math.abs(o.y - f.y) < 30) : null;
      if (G) doThrow(b, f, G);
      else if (!f.ground && !f.beast) { if (f.airAtk < 3) { f.airAtk++; startMove(b, f, inp.down || f.w.kind === 'gun' ? 'dive' : weaponClass(f.w) === 'heavy' ? 'plunge' : 'airHvy', 'hvy', 'air'); } } // trên không: bổ chéo / bổ nhào (vũ khí nặng) / giữ xuống = lao xuống
      else { const sp = specialMove(f, inp, tgt ? Math.abs(tgt.x - f.x) - tgt.hw * tgt.sc : 1e9); startMove(b, f, sp || f.w.heavy, 'hvy', sp ? 'sp' : 'n'); if (!sp && f.mv && f.ground && !f.beast && (f.ctrl !== 'ai' || inp.hvyH) && !f.mv.dive) { f.mv.chgOk = true; f.chgT = 0; } } }); }
    const gun = f.w.kind === 'gun';
    if (gun) { if (inp.atkH || bf.atk > 0) f.spin = Math.min(1.5, f.spin + dt); else f.spin = Math.max(0, f.spin - dt * 1.5); }
    // phím đá và phím đánh: lấy lần bấm gần nhất (súng: đánh = bắn, đá = đòn chân)
    const wantK = bf.kick > 0 && !(bf.atk > 0 && bf.atk > bf.kick);
    const gate = (f.st !== 'atk' || f.t >= (f.mv.can || f.mv.a1 + 0.02)) && !(f.atkLock > 0);
    if (!acted && wantK) { if (gate) { bf.kick = 0; acted = withPD(f, () => strike(b, f, 'kick')); } }
    else if (!acted && (bf.atk > 0 || (inp.atkH && gun))) {
      if (gun) { const F = f.w.fire; if (f.fireCd <= 0 && f.st !== 'atk' && f.spin >= (F.spin || 0)) { if (f.ammo > 0 && f.reload <= 0) { fire(b, f, f.ctrl === 'ai' ? tgt : b.aimEnemy(f)); bf.atk = 0; acted = true; } else if (f.reload <= 0) { f.reload = F.reload; b.emit({ k: 'sfx', s: 'click' }); } } }
      else if (gate) { bf.atk = 0; acted = withPD(f, () => strike(b, f, 'atk')); }
    }
    if (!acted && bf.jump > 0 && !(f.landT > 0.04 && f.ground) && (f.st !== 'atk' || (f.ctrl !== 'ai' && f.mv && f.t >= f.mv.a1 + 0.02)) && !f.fly) { if (f.ground) { if (inp.down && onPlat(b, f)) { f.drop = 0.25; f.ground = false; f.y += 2; } else { f.vy = -JUMP * f.jumpMul; f.ground = false; f.jumps = 0; f.jg = JUMP_G; b.emit({ k: 'jump', x: f.x, y: f.y }); b.emit({ k: 'sfx', s: 'jump' }); } bf.jump = 0; setSt(f, 'air'); }
      else if (f.jumps < 1) { f.vy = -AIRJ * f.jumpMul; f.jumps++; f.jg = JUMP_G; bf.jump = 0; b.emit({ k: 'jump2', x: f.x, y: f.y - 40, c: f.col }); b.emit({ k: 'sfx', s: 'jump' }); } }
    // gạt đòn (0,16 s đầu thế đỡ) chỉ có khi lần giơ đỡ trước đã cách ≥ 0,4 s – bấm đỡ liên tục không thành gạt đòn mãi (gạt trúng thì được gạt tiếp ngay)
    if (free(f) && !f.beast) { if (inp.block && f.ground && f.st !== 'block') { setSt(f, 'block'); f.pw = b.t - (f.blkS ?? -9) >= 0.4; f.blkS = b.t; const n = f.lt || tgt; if (f.ctrl !== 'ai' && n && f.foeD < 450 && Math.abs(n.y - f.y) < 160 && Math.abs(n.x - f.x) > 6 && !(f.mouseAim && f.mouseX != null)) f.face = sgn(n.x - f.x); } /* giơ đỡ: xoay người về phía địch gần */ else if (!inp.block && f.st === 'block') setSt(f, 'idle'); }
    // ngồi: giữ phím ngồi (cần cảm ứng/tay cầm kéo xuống) – né đòn cao; ngồi + đỡ = đỡ thấp. Không đi được khi ngồi
    f.crouch = !!(inp.crouch && f.ground && !f.beast && !f.fly && (f.st === 'idle' || f.st === 'run' || f.st === 'block'));
    if (f.crouch && f.st === 'run') setSt(f, 'idle');
    if (f.st === 'block') { if (Math.abs(inp.mx) > 0.2 && !f.crouch && !(f.shoved > 0) && !(b.t - (f.blkT ?? -9) < 0.22) && (sgn(inp.mx) === f.face || f.ctrl !== 'ai')) f.vx = sgn(inp.mx) * RUN * (sgn(inp.mx) === f.face ? 0.38 : 0.32) * spd; else if (!(f.shoved > 0)) f.vx *= Math.pow(0.001, dt); }
    else if (free(f) || f.st === 'shoot') {
      // tăng tốc có quán tính: vũ khí càng nặng đi càng chậm, bắt đầu chạy chậm hơn; dừng/đổi hướng phanh gấp hơn tăng tốc; vừa tiếp đất nặng thì khựng chân
      const wt = f.w.wt || 0, back = inp.mx && tgt && f.ctrl === 'ai' && sgn(inp.mx) !== f.face ? 0.78 : 1, want = inp.mx * RUN * spd * back * (1 - wt * 0.05) * (f.st === 'shoot' ? 0.6 : 1) * (f.landT > 0 && f.ground ? 0.3 : 1) * (f.crouch ? 0 : 1);
      const gr = f.ground || f.fly, brake = Math.abs(want) < Math.abs(f.vx) || want * f.vx < 0, ai = f.ctrl === 'ai';
      // người chơi: bước đầu đạp đất dứt khoát (gia tốc gấp đôi tới ~30% tốc chạy) → thấy nhân vật nhích ngay khung đầu, rồi mới vào đà có quán tính
      const push = !ai && gr && !brake && Math.abs(f.vx) < RUN * 0.3 ? 2.1 : 1;
      const acc = (gr ? (brake ? (ai ? 4000 : 5400) * (1 - wt * 0.26) : (ai ? 3200 : 3300) * (1 - wt * 0.34) * push) * b.map.fr : (ai ? 1700 : 2600) * (1 - wt * 0.15)) * dt; // vũ khí nặng: lấy đà / phanh / đổi hướng giữa không chậm hơn rõ (cảm giác khối nặng trên tay)
      if (f.stepT > 0 && f.ground) { f.stepT -= dt; f.vx *= Math.pow(0.05, dt); } else if (!(f.shoved > 0 && want === 0 && gr)) f.vx += clamp(want - f.vx, -acc, acc); // đang bị xô: không tự phanh chân (khối lượng đã tính trong hộp đẩy)
      if (f.ground && f.st !== 'shoot') setSt2(f, (Math.abs(inp.mx) > 0.1 || f.stepT > 0) && !f.crouch ? 'run' : 'idle'); }
  }
  // máy tính: nhân vật luôn quay mặt về phía con trỏ chuột
  if (f.mouseAim && f.ctrl !== 'ai' && f.mouseX != null && !(fx.root > 0 && free(f))) { const dx = f.mouseX - f.x; if (Math.abs(dx) > 14 && (free(f) || f.st === 'atk' || f.st === 'cast' || f.st === 'chan' || f.st === 'shoot')) f.face = sgn(dx); }
  if (!f.ground && (f.st === 'idle' || f.st === 'run')) setSt(f, 'air');
  if (f.crouch && !(f.ground && (f.st === 'idle' || f.st === 'block'))) f.crouch = false;
  physics(b, f, dt);
}
function onPlat(b, f) { for (const [px, py, pw] of b.plats) if (Math.abs(f.y - py) < 2 && Math.abs(f.x - px) <= pw / 2) return true; return false; }

// ----- Vật lý thân người: khối lượng, ma sát trượt, hộp đẩy -----
// khối lượng tương đối (người tay không = 1): vũ khí nặng, thân to, trùm, quái đá nặng hơn → bị đánh văng ít hơn, khó xô hơn
export function massOf(f) {
  const B = f.beast ? BEASTS[f.beast] : null, s2 = f.sc * f.sc;
  let m = B ? (0.4 + (B.hp || 0.5) * 0.8) * s2 : (1 + (f.w.wt || 0) * 0.45) * s2;
  if (f.boss) m *= 1.5; if (f.fx && f.fx.titan) m *= 1.6; return m;
}
// khối lượng "đứng tấn" khi hai thân chạm nhau: đỡ / ngồi trụ chân vững, đang choáng / trên không thì dễ bị xô; người đang lao đòn vào thì tự dừng lại
function stanceMass(f, dir) { if (f.post) return 1e6; // mộc nhân phòng tập cắm cọc: không bị đẩy
  let m = massOf(f);
  if (!f.ground && !f.fly) m *= 0.5;
  else if (f.st === 'block') m *= f.crouch ? 2.4 : 2.0;
  else if (f.crouch) m *= 1.4;
  else if (f.st === 'hit' || f.st === 'getup') m *= 0.7;
  else if (f.st === 'atk' && f.vx * dir > 0) m *= 0.55;
  else if (f.st === 'idle' || (f.st === 'atk' && f.mv && f.mv.hv)) m *= 1.3; // đứng yên: bàn chân bám đất
  return m;
}
export const PUSH_W = 1.35; // bề ngang hộp đẩy so với hw (người: 27 px mỗi bên → hai thân cách nhau tối thiểu 54 px: vai, chân trụ không lồng vào nhau)
const pushes = (f) => !f.dead && !f.gone && f.st !== 'down' && f.st !== 'dodge' && !(f.st === 'chan' && f.dash) && !(f.st === 'atk' && f.mv && f.mv.thru);
// Hộp đẩy: hai thân không bao giờ lồng vào nhau. Phần chồng lấn chia theo khối lượng, va chạm mềm (mất vận tốc tiếp cận),
// người bị ép sát mép sàn không lùi được nữa → người đẩy dừng lại. Cùng phe: tách nhau nhẹ nhàng.
function pushApart(b) {
  const F = b.f, n = F.length, lim = b.W - 24; if (n < 2) return;
  // nhiều thân (đội, bầy thú): giải lặp vài lượt để người bị kẹp giữa cũng không lồng vào ai; vận tốc chỉ xử lý ở lượt đầu
  for (let it = 0, any = 1; it < (n > 2 ? 6 : 1) && any; it++) { any = 0; for (let i = 0; i < n; i++) { const a = F[i]; if (!pushes(a)) continue;
    for (let j = i + 1; j < n; j++) { const c = F[j]; if (!pushes(c)) continue;
      const ha = a.hh * a.sc, hc = c.hh * c.sc;
      // chỉ thân (vai trở xuống) chạm nhau: nhảy đủ cao vẫn vượt qua đầu được
      if (a.y <= c.y - hc * (a.jg > 1 ? 0.6 : 0.78) || c.y <= a.y - ha * (c.jg > 1 ? 0.6 : 0.78)) continue; // tự nhảy: co chân vượt qua vai đối thủ
      if (a.ground && c.ground && Math.abs(a.y - c.y) > 40) continue; // đứng trên bục khác tầng
      const dx = c.x - a.x, ad = Math.abs(dx), min = (a.hw * a.sc + c.hw * c.sc) * PUSH_W; if (ad >= min) continue;
      any = 1; const s = ad > 0.01 ? sgn(dx) : a.vx !== c.vx ? (a.vx > c.vx ? 1 : -1) : a.x < 0 ? 1 : -1;
      const ally = a.team === c.team;
      const aw = Math.abs(a.x) >= lim - 0.5 && sgn(a.x) === -s, cw = Math.abs(c.x) >= lim - 0.5 && sgn(c.x) === s; // đã sát mép phía bị đẩy
      let ma = stanceMass(a, s), mc = stanceMass(c, -s); if (aw && !cw) ma = 1e6; else if (cw && !aw) mc = 1e6;
      const ka = mc / (ma + mc), kc = 1 - ka, ov = (min - ad) * (ally ? (it ? 0.08 : 0.25) : 1);
      a.x -= s * ov * ka; c.x += s * ov * kc;
      // không lọt qua mép sàn: phần dư dồn sang người kia
      if (Math.abs(a.x) > lim) { const ex = Math.abs(a.x) - lim; a.x = sgn(a.x) * lim; c.x += s * ex; }
      if (Math.abs(c.x) > lim) { const ex = Math.abs(c.x) - lim; c.x = sgn(c.x) * lim; a.x -= s * ex; }
      if (ally || it) continue;
      // va chạm mềm: hai thân đi chung một vận tốc (bảo toàn động lượng). Người đứng dưới đất chủ động xô thì chỉ xô được chậm:
      // tốc độ xô tối đa theo tỉ lệ khối lượng (đỡ / ngồi / vũ khí nặng chống lại mạnh hơn); người bị xô không tự phanh chân (f.shoved)
      const pa = a.vx * s, pc = -c.vx * s;
      if (pa + pc > 0) { let v = (ma * a.vx + mc * c.vx) / (ma + mc); const P = pa >= pc ? a : c, Q = P === a ? c : a, dir = P === a ? s : -s, mp = P === a ? ma : mc, mq = P === a ? mc : ma;
        if (P.ground && (free(P) || P.st === 'atk') && mq < 1e5) { const cap = RUN * mp / (mp + mq) * 0.85; if (v * dir > cap) v = dir * cap; Q.shoved = 0.05; }
        a.vx = v; c.vx = v; }
      if (!a.ground && a.vy > 0 && !a.fly && a.y < c.y - hc * 0.5) a.vx -= s * 60; // rơi trúng đầu: trượt sang bên
      if (!c.ground && c.vy > 0 && !c.fly && c.y < a.y - ha * 0.5) c.vx += s * 60;
    } } }
}
// ma sát trượt trên nền: phần cố định (ma sát khô, dừng hẳn) + phần tỉ lệ vận tốc. Đòn nặng → trượt dài hơn, đòn nhẹ chỉ nhích
function slide(f, dt, mu, lam) { const m = Math.abs(f.vx) * Math.exp(-lam * dt) - mu * dt; f.vx = m > 0 ? sgn(f.vx) * m : 0; }
export const FR = { hit: [650, 2.6], down: [1100, 2.0], block: [400, 4.0], atkF: [0, 3.5], atk: [0, 9.0], other: [0, 7.4] };

function physics(b, f, dt) {
  const wasGround = f.ground;
  if (f.fly && !f.dead) { const want = clamp((f.hoverY - f.y) * 3, -360, 360); f.vy += (want - f.vy) * Math.min(1, 5 * dt); }
  else { if (f.jg > 1 && f.st !== 'air' && f.st !== 'atk' && f.st !== 'dodge') f.jg = 1; // trúng đòn / niệm chiêu giữa không: về trọng lực thường (đường hất tung không đổi)
    f.vy += GRAV * b.grav * dt * (f.st === 'chan' ? 0.15 : f.st === 'hit' && f.vy > 0 && !f.ground ? 1.12 : f.jg > 1 && !(f.mv && f.mv.dive) ? f.jg : 1); if (f.st === 'atk' && f.mv && f.mv.dive) f.vy = Math.max(f.vy, 1300); } // bị hất: rơi xuống nặng hơn lúc bay lên (không lơ lửng)
  const py = f.y, vy0 = f.vy; f.x += f.vx * dt; f.y += f.vy * dt; f.ground = false;
  if (f.y >= 0) { f.y = 0; f.vy = 0; f.ground = true; }
  else if (f.vy >= 0 && f.drop <= 0 && f.st !== 'down' && !f.fly) for (const [px, ppy, pw] of b.plats) if (py <= ppy + 1 && f.y >= ppy && Math.abs(f.x - px) <= pw / 2) { f.y = ppy; f.vy = 0; f.ground = true; }
  if (f.fly && f.y > -30 && !f.dead) f.y = -30;
  // mép sàn: bị đánh văng mạnh vào mép thì dội lại và khựng thêm chút (một lần mỗi combo) – ép góc có lợi nhưng không khoá vô hạn
  const lim = b.W - 24; if (Math.abs(f.x) > lim) { const s = sgn(f.x), v = f.vx * s; f.x = s * lim;
    if (f.st === 'hit' && v > 320 && !f.wallT && !f.dead) { f.wallT = 1; f.vx = -s * Math.min(260, v * 0.35); f.stun = Math.max(f.stun, f.t + 0.22); b.emit({ k: 'shake', v: 5 }); b.emit({ k: 'land', x: f.x, y: f.y, big: 1 }); b.emit({ k: 'sfx', s: 'hit' }); b.emit({ k: 'wallhit', f: f.id, x: f.x, y: f.y, v }); }
    else f.vx = s > 0 ? Math.min(0, f.vx) : Math.max(0, f.vx); }
  if (f.ground) { f.jumps = 0; f.airDash = 0; f.jug = 0; f.airAtk = 0; f.jg = 1; const fr = b.map.fr;
    if (f.st === 'dodge' && !f.dead) f.vx *= Math.pow(fr < 1 ? 0.3 : 0.008, dt);
    else if (!free(f) || f.st === 'block' || f.dead) {
      if (fr < 1) f.vx *= Math.pow(0.3, dt); // băng: trượt dài
      else { const st = f.dead ? 'down' : f.st, m = f.mv, P = st === 'atk' ? (m && f.t >= m.a0 && f.t < m.a1 ? FR.atkF : FR.atk) : FR[st] || FR.other; slide(f, dt, P[0], P[1]); } }
    if (!wasGround) { if (f.st === 'hit' && f.air) { setSt(f, 'down'); f.air = false; b.emit({ k: 'land', x: f.x, y: f.y, big: 1 });
        // ngã nặng: thân dội lên một nhịp rồi trượt trên nền (chỉ trên mặt đất, không trên bục)
        if (vy0 > 520 && f.y === 0 && !f.beast) { f.vy = -Math.min(250, (vy0 - 380) * 0.3); f.ground = false; f.vx *= 0.8; f.bnc = 1; b.emit({ k: 'bounce', f: f.id, x: f.x, y: f.y, v: vy0 }); } }
      else if (f.st === 'air') { setSt(f, 'idle'); // tiếp đất: rơi càng mạnh, vũ khí càng nặng thì càng khựng chân (không chặn ra đòn, chỉ chậm bước và chưa nhảy lại ngay)
        if (vy0 > 650 && !f.fly && !f.beast) { f.landT = Math.min(0.2, (0.03 + (vy0 - 650) / 6000) * (1 + (f.w.wt || 0) * 0.7)); f.vx *= 0.55; b.emit({ k: 'land', x: f.x, y: f.y, big: vy0 > 1150 && (f.w.wt || 0) >= 0.6 ? 1 : 0, soft: 1 }); } }
      else if (!f.dead) { b.emit({ k: 'land', x: f.x, y: f.y, big: f.bnc ? 1 : 0 }); f.bnc = 0; } } }
  else if (f.fly) f.vx *= Math.pow(0.2, dt); else f.vx *= Math.pow(0.6, dt);
}

// Đòn riêng theo nhóm vũ khí (phím đòn nặng + hướng). Máy chọn qua inp.dmv = id đòn (MOVES[id].sp phải khớp nhóm vũ khí).
// tay không: tới + nặng = túm quật · dao găm: lùi + nặng = đâm thốc · giáo: lùi + nặng = đâm giữ khoảng cách · vũ khí nặng: chạy tới + nặng = bổ phá thủ · khiên: đỡ + nặng = húc khiên gạt đòn · đao: giữ nặng đủ lực rồi thả = bạt đao
export function specialMove(f, inp, dist = 1e9) {
  if (f.beast || f.w.kind === 'gun' || !f.ground) return null; const c = weaponClass(f.w); if (!c) return null;
  if (f.ctrl === 'ai') { const d = inp.dmv; if (d && MOVES[d] && MOVES[d].sp === c) { inp.dmv = null; return d; } return null; }
  const fwd = inp.mx && sgn(inp.mx) === f.face, bk = inp.mx && sgn(inp.mx) !== f.face;
  if (c === 'shield') return f.st === 'block' ? 'shBash' : null;
  if (c === 'spear') return bk ? 'poke' : null;
  if (c === 'dagger') return bk ? 'backstab' : null;
  if (c === 'heavy') return fwd && Math.abs(f.vx) > RUN * 0.45 ? 'crush' : null;
  if (c === 'fist') return fwd && dist < 95 * f.sc ? 'grab' : null;
  return null;
}
// Hướng tham chiếu cho đòn theo hướng (tới/lùi tính theo đối thủ, không theo hướng đang quay mặt):
// mục tiêu khoá → con trỏ chuột → kẻ địch gần nhất trong 450 px → hướng đang quay
function refFace(b, f) {
  if (f.lockOn && f.lt && !f.lt.dead && Math.abs(f.lt.x - f.x) > 6) return sgn(f.lt.x - f.x);
  if (f.mouseAim && f.mouseX != null && Math.abs(f.mouseX - f.x) > 14) return sgn(f.mouseX - f.x);
  let o = null, bd = 450; for (const e of b.f) { if (e.team === f.team || e.dead || Math.abs(e.y - f.y) > 160) continue; const d = Math.abs(e.x - f.x); if (d < bd) { bd = d; o = e; } }
  return o && Math.abs(o.x - f.x) > 6 ? sgn(o.x - f.x) : f.face;
}
// thấp người: đang ngồi / ngồi đỡ / đang ra đòn hạ thấp (đòn cao lướt qua đầu)
export function isLow(f) { return !!((f.crouch && f.ground && (f.st === 'idle' || f.st === 'block')) || (f.st === 'atk' && f.mv && f.mv.duck && f.ground)); }
// Chọn đòn cho phím ĐÁNH / ĐÁ theo hướng (người chơi) hoặc inp.dmv (máy). Trả về { id, dir } – không đổi trạng thái.
// thứ tự: trên không → lên → xuống (ngồi/giữ đỡ/xuống) → (ném: xử lý riêng) → đang chạy → tới → lùi → chuỗi đứng yên
export function pickMove(f, btn, o = {}) {
  const inp = f.in, S = moveSet(f.w), T = S[btn] || S.atk, ai = f.ctrl === 'ai', fresh = f.st !== 'atk' && f.chainT <= 0, rf = o.rf || f.face;
  if (f.beast) return { id: f.w.chain[0], dir: 'n' };
  if (!f.ground && !f.fly) { const up = !ai && inp.up && f.st === 'air' && f.t < 0.13 && f.jumps === 0 && f.vy < -250 && !f.airAtk; /* nhảy + đánh gần như cùng lúc = đòn hất lên */ return { id: up ? T.up : T.air, dir: up ? 'up' : 'air' }; }
  if (ai) { const d = inp.dmv, M = d && MOVES[d]; if (M && !M.sp && !M.dive && (f.w.kind !== 'gun' || M.leg) && (f.st !== 'atk' || d === 'backSlash' || f.ai.lk === d)) { f.ai.lk = null; return { id: d, dir: 'ai' }; } }
  else {
    const fwd = Math.abs(inp.mx) > 0.2 && sgn(inp.mx) === rf, back = Math.abs(inp.mx) > 0.2 && sgn(inp.mx) !== rf, down = inp.crouch || f.crouch || inp.block || f.st === 'block'; // bàn phím: S (đỡ) cũng là 'xuống'
    if (inp.up) return { id: T.up, dir: 'up' };
    if (down) return { id: T.down, dir: 'down' };
    if (fwd && fresh && (f.runT > 0.25 || (f.stepT > 0 && f.stepDir === rf))) return { id: T.run, dir: 'run' };
    if (fwd && fresh) return { id: T.fwd, dir: 'fwd' };
    if (back) return { id: T.back, dir: 'back' };
  }
  if (btn === 'atk') return { id: f.w.chain[f.chain % f.w.chain.length], dir: 'n', chain: 1 };
  if (f.chain >= 2 && T.fin && (f.st === 'atk' || f.chainT > 0)) return { id: T.fin, dir: 'fin' };
  return { id: T.n[f.kc % T.n.length], dir: 'n', kchain: 1 };
}
// Ném: đi tới sát người địch + đánh. Không đỡ được; hụt nếu địch đang ra đòn, trên không, bất tử, nằm/dậy, đang lướt
function tryThrow(b, f, rf) {
  if (b.ghost) return false; // online (máy khách): ném/túm do máy chủ quyết định
  let o = null, bd = 1e9; for (const e of b.f) { if (e.team === f.team || e.dead || Math.abs(e.y - f.y) > 40) continue; const dx = e.x - f.x, d = Math.abs(dx); if (d < (f.hw + e.hw) * f.sc + 34 && (d < 8 || sgn(dx) === rf) && d < bd) { bd = d; o = e; } }
  if (!o || o.beast || o.boss || o.clone || o.hh * o.sc > H * 1.3 || o.st === 'hit') return false;
  f.face = rf;
  if (!o.ground || o.inv > 0 || o.st === 'down' || o.st === 'getup' || o.st === 'dodge' || (o.st === 'atk' && o.mv && o.t < o.mv.a1)) { startMove(b, f, 'grabMiss', 'atk', 'throw'); f.vx = 0; b.emit({ k: 'grabmiss', f: f.id, x: f.x, y: f.y }); b.emit({ k: 'text', s: 'HỤT!', en: 'MISS!', x: f.x, y: f.y - f.hh * f.sc - 30, c: '#bbb' }); return true; }
  doThrow(b, f, o); return true;
}
// Ra đòn bằng phím ĐÁNH / ĐÁ (đã qua cổng thu đòn). Trả về true nếu đã ra đòn.
function strike(b, f, btn) {
  const inp = f.in;
  if (f.beast) { startMove(b, f, f.w.chain[0]); return true; }
  if (!f.ground && !f.fly) { if (f.airAtk >= 3) return false; }
  else if (f.chainT <= 0 && f.st !== 'atk') { f.chain = 0; f.kc = 0; }
  const rf = f.ctrl !== 'ai' ? refFace(b, f) : f.face;
  // ném: tới + đánh khi sát người (chỉ lần bấm mới, không giữa chuỗi)
  if (btn === 'atk' && f.ctrl !== 'ai' && f.ground && f.w.kind !== 'gun' && Math.abs(inp.mx) > 0.2 && sgn(inp.mx) === rf && !inp.up && !inp.crouch && !inp.block && f.st !== 'block' && f.st !== 'atk' && f.chainT <= 0 && tryThrow(b, f, rf)) return true;
  const P = pickMove(f, btn, { rf }); if (f.ctrl === 'ai') inp.dmv = null;
  if (!P.id || !MOVES[P.id]) return false;
  if (P.chain) f.chain++; else if (P.kchain) f.kc++; else if (P.dir === 'fin') { f.chain = 0; f.kc = 0; }
  if (P.dir === 'back' || P.dir === 'fwd' || P.dir === 'run') f.face = rf; // đòn lùi: vẫn quay mặt về đối thủ
  if (!f.ground && !f.fly) f.airAtk++;
  startMove(b, f, P.id, btn, P.dir);
  if (MOVES[P.id].rise) f.buf.jump = 0;
  return true;
}
export function startMove(b, f, id, btn = 'atk', dir = 'n') {
  const base = MOVES[id]; if (!base) return; const wt = f.w.wt || 0, leg = !!base.leg && !f.beast, MS = leg ? moveSet(f.w) : null;
  // vũ khí nhẹ: đòn nối trong chuỗi ra nhanh hơn; vũ khí nặng: thu đòn lâu hơn (đổi lại choáng và đẩy lùi mạnh hơn, xem meleeCheck)
  // đòn chân: tốc độ theo nhóm vũ khí (kspd), vũ khí nặng chỉ làm chậm phần thu chân một nửa
  const fol = (f.st === 'atk' || f.chainT > 0) && !base.dive && wt < 0.25 ? 1 - (0.25 - wt) * 0.4 : 1;
  const k = fol / ((leg ? MS.kspd : f.w.spd) * (f.fx.gold ? 1.25 : f.fx.aura ? 1.2 : 1) * (f.fx.rage ? 1.12 : 1) * (f.fx.haste ? 1.15 : 1)), a1 = base.a[1] * k;
  f.mv = { id, ...base, btn, dir, dur: a1 + (base.dur * k - a1) * (1 + Math.max(0, wt - 0.3) * (leg ? 0.18 : 0.35)), a0: base.a[0] * k, a1, hitIds: new Set(), tick: 0 };
  // phải thu đòn xong mới ra đòn kế: vũ khí càng nặng, đòn càng mạnh thì thời gian thu đòn càng dài (bấm nhanh không đánh nhanh hơn)
  const hv = id === 'smash' || id === 'uppercut' || id === 'slam' || id === 'spin' || id === 'lungeAtk' || id === 'sweep' || base.hv ? 0.15 : 0; f.stepT = 0; f.mv.can = f.mv.a1 + (f.mv.dur - f.mv.a1) * Math.min(0.95, 0.5 + (leg ? 0.5 : 1) * wt * 0.45 + hv);
  if (f.w.sp) xStart(f);
  // trên không: hai đòn đầu treo người lại một nhịp, đòn thứ ba rơi tự nhiên (không lơ lửng chém mãi)
  setSt(f, 'atk'); f.crouch = false;
  if (base.dive) { f.vy = base.plunge ? 650 : 900; f.vx = f.face * (base.plunge ? 160 : 260); }
  else if (base.rise) { if (f.ground) { f.vy = -640 * f.jumpMul; f.ground = false; f.jg = 1; f.airAtk = Math.max(f.airAtk || 0, 1); f.jumps = 0; b.emit({ k: 'jump', x: f.x, y: f.y }); } else f.vy = Math.min(f.vy, -480); } // đòn bật lên chống trên không
  else if (base.fly && !f.ground && !f.fly) { f.vx = f.face * base.fly; f.vy = Math.max(f.vy, 220); } // đá bay: lao chéo xuống
  else if (!f.ground && !f.fly) f.vy = (f.airAtk || 0) <= 2 ? Math.min(f.vy, 60) : Math.max(f.vy, 120);
  b.emit({ k: 'swing', f: f.id, w: f.w.id, mv: id, heavy: id === 'smash' || id === 'uppercut' || id === 'slam' || !!base.big, kick: leg, lvl: base.lvl, dir, btn });
  b.emit({ k: 'sfx', s: leg || f.w.kind === 'gun' || (f.w.tpl || f.w.base || f.w.id) === 'fist' || f.beast ? 'whiff' : 'swing' });
}
export const LEG = 62; // tầm chân (đòn đá không dùng tầm vũ khí)
// Mép xa hộp đánh tính từ tâm thân. Vũ khí có số đo hình vẽ (w.vr) và đòn có tầm tay đo được (m.hr): đúng bằng chỗ mũi vũ khí vẽ ra
// (cán dài cầm lùi về sau nên tầm tay khác); còn lại (đòn chân, tay không, roi, quái) theo công thức tầm cũ.
export function farX(f, m) {
  const leg = m.leg && !f.beast, s = f.sc * (f.fx && f.fx.titan ? 1.5 : 1);
  if (!leg && !f.beast && m.hr && f.w.vr) { const H = m.hr, h = H[f.w.vg] ?? H.b ?? H.s; if (h != null) return (h + f.w.vr) * s; }
  return (m.hb[0] === -1 ? 0 : m.hb[0]) + (leg ? LEG : f.w.reach) * s * m.hb[2] + 18;
}
export function hitbox(f, m) {
  const [ox, oy, , hh] = m.hb, L = farX(f, m), ys = f.fx.titan ? 1.3 : 1;
  const x0 = ox === -1 ? f.x - L : f.x + f.face * ox, x1 = ox === -1 ? f.x + L : f.x + f.face * L;
  return { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: f.y + oy * f.sc * ys, y1: f.y + (oy + hh) * f.sc * ys };
}
export function hurtbox(f) { const s = f.sc, low = f.st === 'down' || f.st === 'getup', h = low ? Math.min(40, f.hh) : isLow(f) ? f.hh * 0.62 : f.hh; return { x0: f.x - f.hw * s, x1: f.x + f.hw * s, y0: f.y - h * s, y1: f.y }; }
// Ném: đòn nặng sát người đang đỡ → túm và quật xuống (không đỡ được). Đỡ thắng đánh, ném thắng đỡ, đánh thắng ném.
function doThrow(b, f, o) {
  setSt(f, 'atk'); f.mv = { id: 'throw', ...MOVES.bash, dur: 0.45, a0: 0.4, a1: 0.42, hitIds: new Set([o.id]), tick: 0 }; f.face = sgn(o.x - f.x) || f.face; f.vx = 0;
  setSt(o, 'hit'); o.stun = 0.4; o.vx = 0; o.mv = null; o.guard = Math.max(0, o.guard - 30); o.thrT = b.t; o.tech = 0;
  // máy thoát ném: đoán trước (không phản xạ được 0,16 s) – cấp cao và đã quen bị đối thủ ném thì đoán trúng nhiều hơn
  if (o.ctrl === 'ai' && o.ai && !o.beast) { const P = aiProfile(o), th = o.ai.hb ? clamp(o.ai.hb.thr / 3, 0, 1) : 0; if (b.rand() < clamp(0.03 + 0.42 * P.k + th * 0.32 * P.k, 0, 0.72)) o.tech = 1; }
  b.emit({ k: 'text', s: 'QUẬT NGÃ!', en: 'THROW!', x: o.x, y: o.y - o.hh * o.sc - 30, c: '#ffd34e' }); b.emit({ k: 'sfx', s: 'swing' }); b.emit({ k: 'throw', f: f.id, o: o.id, x: o.x, y: o.y }); f.throws = (f.throws || 0) + 1; o.crouch = false;
  b.later.push({ t: 0.18, fn: () => { if (f.dead || o.dead) return; o.thrT = null; if (o.tech && o.st === 'hit' && f.st === 'atk') { throwTech(b, f, o); return; } o.x = clamp(f.x + f.face * Math.max(40, (f.hw * f.sc + o.hw * o.sc) * PUSH_W), -b.W + 30, b.W - 30); hit(b, f, o, { dmg: BASE_DMG * 1.1 * power(f), kb: [f.face * 380, -420], stun: 0.7, down: true, unblock: true, from: f.x, c: f.col, big: true, shake: 9, w: f.w.id }); b.emit({ k: 'slam', x: o.x, y: o.y }); } });
}
// thoát ném: gỡ tay nhau ra, cả hai bật lùi về thế trung lập (không mất máu) – như người thật bẻ tay thoát khóa
function throwTech(b, f, o) {
  o.tech = 0; o.techs = (o.techs || 0) + 1; const s = sgn(o.x - f.x) || f.face, x = (f.x + o.x) / 2, y = o.y - o.hh * o.sc * 0.6;
  recoil(b, f, 0.2, 0); recoil(b, o, 0.18, 0); f.vx = -s * 300 * Math.pow(massOf(f), -0.35); o.vx = s * 330 * Math.pow(massOf(o), -0.35); f.face = s; o.face = -s;
  b.hitstop = Math.max(b.hitstop, 0.06); b.emit({ k: 'block', x, y, c: '#ffd9a0', force: 0.5 }); b.emit({ k: 'throwtech', f: o.id, by: f.id, x, y });
  b.emit({ k: 'text', s: 'THOÁT NÉM!', en: 'THROW ESCAPE!', x, y: y - 70, c: '#ffd9a0' }); b.emit({ k: 'sfx', s: 'parry' }); b.emit({ k: 'shake', v: 3 });
}
// Túm (tay không): không đỡ được, nhưng hụt nếu đối thủ đang trong khung đánh, đang bất tử, trên không, nằm đất; quái/trùm thì chỉ xô đẩy.
// Trúng: lên gối (khựng) → quật ngã. Kết thúc bằng ngã nên không nối vô hạn được.
function grab(b, f, o) {
  if (b.ghost) return false;
  if (o.inv > 0 || !o.ground || o.st === 'down' || o.st === 'getup' || o.st === 'dodge' || (o.st === 'atk' && o.mv && o.t >= o.mv.a0 * 0.7 && o.t <= o.mv.a1)) return false;
  if (o.beast || o.boss || o.hh * o.sc > H * 1.3) { hit(b, f, o, { dmg: BASE_DMG * 0.5 * power(f), kb: [f.face * 300, -40], stun: 0.3, from: f.x, melee: true, unblock: true, c: f.col, w: f.w.id }); return true; }
  setSt(f, 'atk'); f.mv = { id: 'grabT', ...MOVES.bash, pose: 'kick', dur: 0.36, a0: 0.3, a1: 0.32, can: 0.36, hitIds: new Set([o.id]), tick: 0 }; f.vx = 0; f.face = sgn(o.x - f.x) || f.face;
  setSt(o, 'hit'); o.stun = 0.5; o.vx = 0; o.mv = null; o.x = clamp(f.x + f.face * Math.max(34, (f.hw * f.sc + o.hw * o.sc) * PUSH_W), -b.W + 30, b.W - 30);
  b.emit({ k: 'text', s: 'TÚM!', en: 'GRAB!', x: o.x, y: o.y - o.hh * o.sc - 30, c: '#ffd34e' }); b.emit({ k: 'sfx', s: 'block' }); f.grabs = (f.grabs || 0) + 1;
  b.later.push({ t: 0.12, fn: () => { if (f.dead || o.dead || f.st !== 'atk' || o.st !== 'hit') return; hit(b, f, o, { dmg: BASE_DMG * 0.55 * f.w.dmg * power(f), kb: [f.face * 30, 0], stun: 0.5, from: f.x, melee: true, unblock: true, c: f.col, w: f.w.id, lockW: 0 }); } });
  b.later.push({ t: 0.32, fn: () => { if (f.dead || o.dead || f.st !== 'atk' || o.st !== 'hit') return; doThrow(b, f, o); } });
  return true;
}
const over = (a, c) => a.x0 < c.x1 && a.x1 > c.x0 && a.y0 < c.y1 && a.y1 > c.y0;
// ----- Va kiếm: hai lưỡi vũ khí gặp nhau giữa đường -----
// đòn có lưỡi (không phải đòn chân / túm / tay không / quái): cả hai đang vung (lưỡi đã lao tới) và hộp đánh chồng nhau, mặt đối mặt
const bladeMv = (f, m) => !!(m && !m.leg && !m.grab && !m.nohit && !m.dive && !f.beast && f.w.kind !== 'gun' && (f.w.draw || {}).t !== 'none' && !m.clash);
// đà của nhát chém = khối lượng thân + vũ khí × độ nặng đòn (đòn nặng, tụ lực, giáp khổng lồ)
function swingMomentum(f, m) { return massOf(f) * (1 + (f.w.wt || 0) * 0.9) * (m.big || m.hv || m.id === 'smash' || m.id === 'slam' ? 1.5 : 1) * (m.full ? 1.6 : 1) * (f.fx.titan ? 1.5 : 1) * (f.boss ? 1.25 : 1); }
// bật lùi sau va kiếm (không mất máu, không tính combo): người nhẹ bật xa hơn
function recoil(b, x, stun, push) { setSt(x, 'hit'); x.stun = stun; x.mv = null; x.chg = 0; x.vx = -x.face * push * Math.pow(massOf(x), -0.35); x.clashT = b.t; x.hitDir = -x.face; x.hitForce = 0.35; x.hitT = b.t; x.hitN = (x.hitN || 0) + 1; x.hitLvl = 'mid'; x.hitY = 0.7; x.hitSpin = 0; }
function clash(b, f, m, o, hb, ho) {
  if (b.ghost) return;
  const n = o.mv, pa = swingMomentum(f, m), pc = swingMomentum(o, n), r = pa / pc, cx = (Math.max(hb.x0, ho.x0) + Math.min(hb.x1, ho.x1)) / 2, cy = (Math.max(hb.y0, ho.y0) + Math.min(hb.y1, ho.y1)) / 2;
  m.clash = o.id; n.clash = f.id; f.clashes = (f.clashes || 0) + 1; o.clashes = (o.clashes || 0) + 1;
  const win = r > 1.75 ? f : r < 1 / 1.75 ? o : null;
  b.emit({ k: 'block', x: cx, y: cy, c: '#ffd9a0', force: 0.8 }); b.emit({ k: 'clash', x: cx, y: cy, a: f.id, b: o.id, win: win ? win.id : null, f: f.id }); b.emit({ k: 'sfx', s: 'parry' }); b.emit({ k: 'shake', v: win ? 6 : 4 });
  b.emit({ k: 'text', s: win ? 'GẠT VĂNG!' : 'VA KIẾM!', en: win ? 'OVERPOWER!' : 'CLASH!', x: cx, y: cy - 70, c: '#ffd9a0' }); b.hitstop = Math.max(b.hitstop, 0.075);
  // nặng áp đảo: lưỡi nhẹ bị gạt văng, người cầm khựng mở thế (đòn nặng đi tiếp và trúng) · ngang sức: cả hai bật lùi, về thế ngang nhau
  if (win) { const L = win === f ? o : f; recoil(b, L, 0.34, 220); if (win.mv) win.mv.clash = 0; L.guard = Math.max(0, L.guard - 12); }
  else { recoil(b, f, 0.22, 170 * Math.min(1.4, Math.sqrt(1 / r))); recoil(b, o, 0.22, 170 * Math.min(1.4, Math.sqrt(r))); }
}
// vùng tầm của lưỡi: q = độ lún của thân địch vào tầm đòn (0 sát người … 1 đầu mũi). Cán dài bị áp sát chỉ đánh bằng cán (yếu);
// giáo / thương đâm trúng đúng mũi mạnh hơn; dao găm, tay không áp sát người lại mạnh hơn
function rangeMul(f, m, o, hb) {
  if (m.leg || f.beast || f.w.kind === 'gun' || m.hb[0] === -1) return 1; const c = weaponClass(f.w), L = hb.x1 - hb.x0; if (L < 40) return 1;
  const near = f.face > 0 ? o.x - o.hw * o.sc - hb.x0 : hb.x1 - (o.x + o.hw * o.sc), q = clamp(near / L, 0, 1);
  if ((c === 'spear' || f.w.g === 'pole') && f.w.reach >= 110) return q < 0.3 ? 0.62 + q : q > 0.62 && m.pose === 'thrust' ? 1.1 : 1;
  if (c === 'heavy' || f.w.reach >= 115) return q < 0.22 ? 0.72 + q : 1;
  if ((c === 'dagger' || c === 'fist') && q < 0.45) return 1.1;
  return 1;
}
function meleeCheck(b, f, m, dt) {
  const hb = hitbox(f, m), again = m.multi && m.tick <= 0;
  if (again) { m.hitIds.clear(); m.tick = (m.a1 - m.a0) / m.multi; }
  if (bladeMv(f, m) && !m.hitIds.size) for (const o of b.f) { if (o.team === f.team || o.dead || o.st !== 'atk' || !bladeMv(o, o.mv) || o.mv.hitIds.has(f.id) || o.t < o.mv.a0 * 0.62 || o.t > o.mv.a1 || o.face !== -f.face || sgn(o.x - f.x) !== f.face || Math.abs(o.y - f.y) > 60 || (b.zGate && !b.zGate(f, o, m))) continue;
    const ho = hitbox(o, o.mv); if (over(hb, ho)) { clash(b, f, m, o, hb, ho); if (f.st !== 'atk') return; break; } }
  for (const o of b.f) { if (o.team === f.team || o.dead || m.hitIds.has(o.id)) continue; if (!over(hb, hurtbox(o))) continue;
    if (b.zGate && !b.zGate(f, o, m)) continue; // bản 3D (chien-hon-3d): chiều sâu – đối thủ đã lách khỏi đường đòn
    // đòn cao lướt qua đầu kẻ đang ngồi / đang ra đòn thấp (vẫn có thể trúng nếu họ đứng dậy trong khung đánh)
    if (m.lvl === 'high' && isLow(o)) { if (!m.ducked) { m.ducked = 1; b.emit({ k: 'duck', f: o.id, x: o.x, y: o.y - o.hh * o.sc * 0.7 }); } continue; }
    m.hitIds.add(o.id); const heavy = m.id === 'smash' || m.id === 'uppercut' || m.id === 'dive' || m.id === 'slam' || !!m.big;
    if (m.grab) { if (grab(b, f, o)) return; continue; }
    const cm = m.chgOk && f.chgT > 0.05 ? 1 + Math.min(0.8, f.chgT) : 1, leg = m.leg && !f.beast, kd = leg ? moveSet(f.w).kdmg * 0.95 : f.w.dmg * (f.boss && f.w.bal ? 1 / f.w.bal : 1); // trùm: sát thương vũ khí như lúc đã cân trùm (bỏ qua WBAL)
    // lực cú đánh 0..1 (khựng hình, choáng, xoay thân) và độ cao điểm trúng trên thân (0 chân … 1 đỉnh đầu)
    const force = clamp((m.dmg * kd * cm / Math.sqrt(m.multi || 1) - 0.75) / 1.3 + (leg ? 0 : (f.w.wt || 0) * 0.35) + (heavy ? 0.3 : 0) + (m.hv ? 0.1 : 0) + (m.push ? 0.15 : 0), 0, 1);
    const hu = hurtbox(o), hy = clamp((o.y - (Math.max(hb.y0, hu.y0) + Math.min(hb.y1, hu.y1)) / 2) / (o.hh * o.sc), 0, 1), rm = rangeMul(f, m, o, hb);
    const h0 = o.hp, hr = hit(b, f, o, { force: clamp(force * (rm < 1 ? rm : 1), 0, 1), hy, rng: rm, multi: m.multi || 0, unblock: m.full, chg: cm > 1.05, spike: m.spike, chip: m.chip, dmg: BASE_DMG * kd * m.dmg * power(f) * cm * rm / (m.multi || 1), lockW: 1 / (m.multi || 1), kb: leg ? [m.kb[0] * f.face, m.kb[1]] : [m.kb[0] * f.face * (1 + f.w.wt * 0.4) * ((f.w.tpl || f.w.base || f.w.id) === 'bat' ? 1.5 : 1), m.kb[1]], stun: Math.max(m.stun * (leg ? 1 : 1 + Math.max(0, (f.w.wt || 0) - 0.3) * 0.4), f.ground ? ((m.can || m.dur) - f.t + 0.035) / 0.94 : 0), down: m.down, launch: m.launch, from: f.x, melee: true, guardDmg: (m.gd || (heavy ? 2.6 : 1)) * (leg ? 1 : 0.8 + 0.5 * (f.w.wt || 0)), gbrk: (m.gd || 0) >= 3, wt: leg ? 0 : f.w.wt || 0, c: f.col, big: heavy, shake: m.shake, w: leg ? 'fist' : f.w.id, lvl: m.lvl, oh: m.oh, leg, push: m.push }); if (f.w.sp) xMelee(b, f, o, m, hr, h0 - o.hp); }
  m.tick -= dt;
}
// chạm đất sau đòn lao xuống: sóng chấn; bổ nhào bằng vũ khí nặng sóng rộng hơn, phá thủ mạnh và khựng người ra đòn lâu hơn
function divesLand(b, f) { const P = f.mv && f.mv.plunge, r = (P ? 150 : 110) * f.sc; b.emit({ k: 'shock', x: f.x, y: f.y, c: f.col, big: P ? 1 : 0 }); b.emit({ k: 'shake', v: P ? 11 : 7 }); b.emit({ k: 'sfx', s: 'slam' });
  for (const o of b.f) if (o.team !== f.team && !o.dead && !(f.mv && f.mv.hitIds && f.mv.hitIds.has(o.id)) && Math.abs(o.x - f.x) < r && Math.abs(o.y - f.y) < 40) hit(b, f, o, { dmg: BASE_DMG * f.w.dmg * (P ? 1.35 : 1.1) * power(f), kb: [sgn(o.x - f.x) * 300, -380], stun: 0.5, from: f.x, down: true, melee: true, c: f.col, big: true, guardDmg: P ? 4 : 1, chip: P ? 0.25 : 0 }); }

// ----- Súng và vũ khí phóng -----
function fire(b, f, T) {
  const F = f.w.fire, hx = f.x + f.face * 34 * f.sc, hy = f.y - 92 * f.sc, pw = power(f);
  // tự ngắm nhẹ về phía mục tiêu phía trước
  let aim = 0; if (T && sgn(T.x - f.x) === f.face) aim = clamp(Math.atan2((T.y - T.hh * T.sc * 0.55) - hy, Math.abs(T.x - hx)), -0.5, 0.5);
  if (F.p === 'zap') { zap(b, f, hx, hy, F, pw); }
  else for (let i = 0; i < F.n; i++) {
    const a = aim - (F.aimUp || 0) + (F.n > 1 ? (i / (F.n - 1) - 0.5) * F.spread * 2 : 0) + (b.rand() - 0.5) * F.spread * (F.n > 1 ? 0.5 : 1);
    const big = F.p === 'rocket' ? 11 : F.p === 'grenade' || F.p === 'bomb' ? 10 : F.p === 'star' || F.p === 'boomerang' ? 11 : F.p === 'flame' ? 14 : F.p === 'plasma' ? 10 : F.p === 'frost' ? 9 : 5;
    b.p.push({ k: F.p, team: f.team, owner: f, x: hx, y: hy + (F.alt ? (f.alt ^= 1) * 10 - 5 : 0), vx: Math.cos(a) * F.spd * f.face, vy: Math.sin(a) * F.spd, r: big, dmg: F.dmg * pw * GUN_MUL, kb: [F.kb || 120, -40], stun: 0.22, life: F.life, life0: F.life,
      flinch: F.dmg < 60 && !F.boom, grav: F.grav || 0, pierce: F.pierce || F.p === 'flame', boom: F.boom, burn: F.burn, slow: F.slow, root: F.root, back: F.back, fuse: F.fuse, hit: new Set(), c: f.w.draw && f.w.draw.glow || f.col, won: 1, ang: 0 });
  }
  f.ammo--; f.fireCd = F.rate * (f.fx.gold ? 0.75 : 1); if (f.ammo <= 0 && F.reload) f.reload = F.reload; if (!F.reload) f.ammo = F.mag; setSt(f, 'shoot'); f.vx -= f.face * (F.kb || 60) * 0.4;
  b.emit({ k: 'muzzle', x: hx, y: hy, d: f.face, w: f.w.id, p: F.p, f: f.id });
  b.emit({ k: 'sfx', s: { arrow: 'bow', star: 'throw', kunai: 'throw', boomerang: 'throw', bomb: 'throw', rocket: 'rocket', grenade: 'rocket', flame: 'flame', zap: 'zap', frost: 'frost', plasma: 'plasma', rail: 'rail', pellet: 'shotgun' }[F.p] || 'shot' });
}
function zap(b, f, hx, hy, F, pw) {
  const pts = [[hx, hy]], done = new Set(); let cx = hx, cy = hy, range = F.range;
  for (let j = 0; j <= (F.jumps || 0); j++) {
    let best = null, bd = 1e9; for (const o of b.f) { if (o.team === f.team || o.dead || done.has(o.id)) continue; const ox = o.x, oy = o.y - o.hh * o.sc * 0.55; if (j === 0 && sgn(ox - f.x) !== f.face) continue; const d = Math.hypot(ox - cx, oy - cy); if (d < range && d < bd) { bd = d; best = o; } }
    if (!best) { if (j === 0) pts.push([hx + f.face * F.range * 0.6, hy + (b.rand() - 0.5) * 60]); break; }
    done.add(best.id); cx = best.x; cy = best.y - best.hh * best.sc * 0.55; pts.push([cx, cy]); range = 260;
    if (blockedByWall(b, f.team, pts[pts.length - 2][0], cx)) break;
    hit(b, f, best, { dmg: F.dmg * pw * GUN_MUL * (j ? 0.7 : 1), kb: [sgn(best.x - f.x) * 120, -60], stun: 0.35, from: f.x, c: '#bfe0ff', proj: true });
  }
  b.emit({ k: 'zap', pts, c: '#bfe0ff' });
}
function blockedByWall(b, team, x0, x1) { for (const w of b.walls) if (w.team !== team && (w.x - x0) * (w.x - x1) < 0) { w.hp -= 20; return true; } return false; }

// rút lại vũ khí đã cất khi tung chiêu hai tay (bao hông ~0,12 s, sau lưng ~0,18 s): chưa đánh/bắn bằng vũ khí được, vẫn đỡ/né/chạy/tung chiêu
function regrip(f) { const r = f.rg || 0; f.rg = 0; if (r > 0 && !f.dead && f.st !== 'cast' && f.st !== 'chan') { f.atkLock = Math.max(f.atkLock || 0, r); f.fireCd = Math.max(f.fireCd || 0, r); } }
// ----- Chiêu thức (chạy theo dữ liệu) -----
export function useSkill(b, f, id, tgt) {
  const S = SKILL[id]; if (!S || (f.cd[id] || 0) > 0 || f.en < S.cost || f.clone || f.beast || f.fx.seal > 0) return false;
  const lv = skillLv(f, id), lm = 1 + 0.15 * (lv - 1), P = S.p;
  f.en -= S.cost; f.cd[id] = S.cd * (1 - 0.06 * (lv - 1)); f.castT = S.cast; f.skillId = id; setSt(f, 'cast'); f.vx *= 0.3; f.mv = null; f.rg = castRegrip(f.w, S);
  b.emit({ k: 'cast', id, x: f.x, y: f.y - 80, c: S.c, f: f.id, t: S.cast }); b.emit({ k: 'sfx', s: 'cast' });
  let T = f.ctrl === 'ai' ? (tgt || b.nearestEnemy(f)) : b.aimEnemy(f), face = f.face; const pw = power(f) * lm * (f.boss && S.bal ? 1 / S.bal : 1), D = (v) => v * pw; // trùm: giữ sức mạnh đã cân (bỏ qua hệ số cân bằng chiêu đợt 11)
  // điểm phát chiêu: đúng ở tay theo thế tung chiêu (lòng bàn tay, đầu ngón, miệng…), độ cao giữ trong tầm ngực–bụng để chiêu vẫn trúng người đứng
  const OG = castOrigin(S, f.w), ox = clamp(OG[0], 34, 56), oy = clamp(OG[1], -104, -84); // hình vẽ (scene.projXY) vẫn bắt đầu đúng ở bàn tay
  const hx = () => f.x + f.face * ox * f.sc, hy = () => f.y + oy * f.sc, tx = () => (T && !T.dead ? clamp(T.x + T.vx * 0.2, -b.W + 50, b.W - 50) : clamp(f.x + face * 300, -b.W + 50, b.W - 50));
  const chan = (dur, end) => { setSt(f, 'chan'); f.castT = dur; f.chanEnd = end || null; };
  const mark = (x, t, w, k) => b.marks.push({ k: k || S.t, x, t, w, c: S.c });
  const go = (fn) => { f.castFn = () => { if (f.ctrl !== 'ai') { if (f.lockOn && f.lt && !f.lt.dead) { if (Math.abs(f.lt.x - f.x) > 6) f.face = sgn(f.lt.x - f.x); T = f.lt; } if (f.face !== face) { face = f.face; T = b.aimEnemy(f); } } fn(); }; }; // người chơi quay người lúc gồng chiêu: chiêu bắn theo hướng mới
  const base = { team: f.team, owner: f, c: S.c, get hit() { return new Set(); }, sk: id }; // mỗi đạn một bộ 'đã trúng' riêng (…base chép giá trị getter) – trước đây các đạn của một lần tung dùng chung một Set, online quay lại khung cũng không xoá được
  switch (S.t) {
    case 'beam': go(() => { chan(P.dur); b.p.push({ ...base, k: P.w > 80 ? 'omega' : 'beam', x: hx(), y: hy(), ox, oy, len: 0, w: P.w, life: P.dur, tick: 0, dmg: D(P.dmg), anchor: true, face }); b.emit({ k: 'shake', v: P.w > 80 ? 9 : 4 }); b.emit({ k: 'sfx', s: 'beam' }); }); break;
    case 'dash': go(() => { f.dash = face * P.spd; f.inv = Math.max(f.inv, 0.1); chan(P.dur); b.p.push({ ...base, k: P.k, x: hx(), y: hy(), ox, oy, r: P.r, life: P.dur + 0.02, dmg: D(P.dmg), kb: P.kb, stun: 0.7, down: !P.multi, anchor: true, once: !P.multi, every: P.multi, multi: !!P.multi, dashStop: !P.multi, big: P.big, boomOnHit: P.big ? 120 : 0 }); b.emit({ k: 'sfx', s: P.k === 'raikiri' ? 'zap' : 'whoosh' }); }); break;
    case 'meteor': go(() => { const x = tx(); mark(x, P.fall, P.boom); b.p.push({ ...base, tint: P.tint, k: P.k, x: x - face * 420, y: -900, vx: face * 420 / P.fall, vy: 900 / P.fall, r: P.r, life: P.fall, dmg: D(P.dmg), boom: P.boom, kb: P.kb, noHit: true, unblock: true }); b.emit({ k: 'sfx', s: 'meteor' }); }); break;
    case 'proj': go(() => { const n = P.n || 1; for (let i = 0; i < n; i++) b.later.push({ t: i * (P.gap || 0), fn: () => { if (f.dead) return; const a = (n > 1 && P.spread ? (b.rand() - 0.5) * P.spread * 2 : 0) + (n > 1 && !P.spread && P.k === 'fireball' ? (i - 1) * 0.06 : 0);
      b.p.push({ ...base, hit: new Set(), k: P.k, x: hx(), y: hy() + (P.h ? -10 : 0), ox, oy: oy + (P.h ? -10 : 0), vx: Math.cos(a) * P.spd * face, vy: Math.sin(a) * P.spd, r: P.r || 0, w: P.w || 0, h: P.h || 0, life: P.life, life0: P.life, dmg: D(P.dmg), kb: P.kb || [120, -40], stun: P.root ? 0.3 : 0.35,
        pierce: P.pierce, burn: P.burn, slow: P.slow, root: P.root, pull: P.pull, lift: P.lift, multi: !!P.multi, every: P.multi, anti: P.anti, down: P.down, boom: P.boom, sx: hx() }); if (i % 3 === 0) b.emit({ k: 'sfx', s: P.k === 'flame' || P.k === 'fireball' ? 'fire' : P.k === 'tornado' || P.k === 'twister' || P.k === 'crescent' ? 'wind' : P.k === 'chain' ? 'chain' : 'shot2' }); } });
      if (n > 3) chan((n - 1) * (P.gap || 0) + 0.05); }); break;
    case 'wave': go(() => { b.emit({ k: 'wave', x: f.x, y: f.y - 70, r: P.r, c: S.c, kind: P.k }); b.emit({ k: 'shake', v: P.ground ? 10 : 6 }); b.emit({ k: 'sfx', s: P.k === 'quake' ? 'slam' : P.k === 'flash' ? 'flash' : 'wave' });
      if (P.clear) for (const p of b.p) if (p.team !== f.team && !p.anchor && Math.abs(p.x - f.x) < P.r) { p.dead = true; b.emit({ k: 'pop', x: p.x, y: p.y, c: S.c }); }
      for (const o of b.enemies(f)) { const dx = o.x - f.x; if (Math.abs(dx) > P.r || Math.abs(o.y - f.y) > (P.ground ? 20 : 260)) continue; if (P.ground && !o.ground) continue;
        hit(b, f, o, { sk: id, dmg: D(P.dmg), kb: P.kb ? [sgn(dx) * P.kb[0], P.kb[1]] : [sgn(dx) * 60, 0], stun: P.stun, from: f.x, unblock: true, c: S.c, big: !!P.kb, down: !!P.kb }); } }); break;
    case 'dragon': go(() => { b.p.push({ ...base, tint: P.tint, k: P.k || 'dragon', x: hx(), y: hy(), ox, oy, life0: 1.7, vx: face * 760, vy: 0, y0: hy(), r: 34, life: 1.7, dmg: D(P.dmg), kb: [480, -300], stun: 0.6, burn: P.burn, slow: P.slow, pierce: 1, ph: 0, seg: [] }); b.emit({ k: 'sfx', s: P.k === 'water' ? 'water' : 'dragon' }); }); break;
    case 'strike': go(() => { const x = tx(); mark(x, P.delay, P.w, P.k); b.later.push({ t: P.delay, fn: () => { b.emit({ k: P.k, x, c: S.c, w: P.w }); b.emit({ k: 'shake', v: 7 }); b.emit({ k: 'sfx', s: P.k === 'bolt' ? 'thunder' : P.k === 'coffin' ? 'frost' : P.k === 'blackfire' ? 'fire' : 'slam' });
      for (const o of b.enemies(f)) if (Math.abs(o.x - x) < P.w / 2 + 14 && o.y > (P.k === 'bolt' ? -700 : -200)) { hit(b, f, o, { sk: id, dmg: D(P.dmg), kb: P.kb ? [face * P.kb[0], P.kb[1]] : [sgn(o.x - x) * 160, P.down ? -520 : -60], stun: P.stun || 0.6, from: x, unblock: true, c: S.c, big: true, down: P.down, launch: P.launch, root: P.root, burn: P.burn, burnDps: P.burnDps, slow: P.slow });
        if (P.crush) b.later.push({ t: P.root || 1, fn: () => { if (!o.dead) { b.emit({ k: 'crush', x: o.x, c: S.c }); hit(b, f, o, { sk: id, dmg: D(P.crush), kb: [0, -300], stun: 0.6, from: o.x, unblock: true, c: S.c, big: true, down: true }); } } }); } } }); }); break;
    case 'rain': go(() => { const cx = tx(); chan(0.3); for (let i = 0; i < P.n; i++) b.later.push({ t: i * P.gap, fn: () => { const x = clamp(cx + (b.rand() - 0.5) * P.spread, -b.W + 30, b.W - 30);
      if (P.k === 'bolt') { mark(x, P.delay, P.w, 'bolt'); b.later.push({ t: P.delay, fn: () => { b.emit({ k: 'bolt', x, c: S.c }); b.emit({ k: 'shake', v: 4 }); b.emit({ k: 'sfx', s: 'thunder' }); for (const o of b.enemies(f)) if (Math.abs(o.x - x) < P.w / 2 + 10) hit(b, f, o, { sk: id, dmg: D(P.dmg), kb: [sgn(o.x - x) * 120, -360], stun: 0.45, from: x, unblock: true, c: S.c, big: true }); } }); }
      else b.p.push({ ...base, hit: new Set(), k: P.k, x, y: -620, vx: 0, vy: P.k === 'rock' ? 1100 : 1500, w: P.k === 'sword' ? 16 : 0, h: P.k === 'sword' ? 70 : 0, r: P.k === 'rock' ? 26 : (P.r || 0), life: 1, dmg: D(P.dmg), kb: [0, -140], stun: 0.3, unblock: true, boom: P.boom, fall: 1 }); } }); }); break;
    case 'line': go(() => { for (let i = 0; i < P.n; i++) b.later.push({ t: 0.05 + i * 0.06, fn: () => { const x = f.x + face * (70 + i * P.gap); if (Math.abs(x) > b.W) return; if (blockedByWall(b, f.team, f.x, x)) return; b.emit({ k: 'spike', x, c: S.c }); if (i % 2 === 0) b.emit({ k: 'sfx', s: 'frost' });
      for (const o of b.enemies(f)) if (Math.abs(o.x - x) < 36 && o.y > -110) hit(b, f, o, { sk: id, dmg: D(P.dmg), kb: [face * 80, -360], stun: 0.5, from: f.x, slow: P.slow, unblock: true, c: S.c, once: 'ln' + id + Math.floor(f.cd[id] * 10) }); } }); }); break;
    case 'wall': go(() => { const x = clamp(f.x + face * 90, -b.W + 40, b.W - 40); b.walls.push({ team: f.team, x, hp: P.hp * lm, max: P.hp * lm, t: P.dur, c: S.c, h: 190 }); b.emit({ k: 'rise', x, c: S.c }); b.emit({ k: 'sfx', s: 'slam' }); b.emit({ k: 'shake', v: 4 }); }); break;
    case 'well': go(() => { const x = tx(); b.p.push({ ...base, k: 'well', x, y: -100, r: 26, life: P.dur, dmg: D(P.dmg), boom: P.boom, kb: [560, -560], noHit: true, pull: 1, unblock: true }); b.emit({ k: 'sfx', s: 'gravity' }); }); break;
    case 'blink': f.castT = 0.08; go(() => { if (!T) { b.emit({ k: 'after', x: f.x, y: f.y, c: f.col, face: f.face, f: f.id }); f.x = clamp(f.x + face * 260, -b.W + 30, b.W - 30); f.inv = 0.18; b.emit({ k: 'sfx', s: 'blink' }); return; } b.emit({ k: 'after', x: f.x, y: f.y, c: f.col, face: f.face, f: f.id }); const side = T.face ? -T.face : -sgn(f.x - T.x); f.x = clamp(T.x + side * 70, -b.W + 30, b.W - 30); f.y = T.y; f.vy = 0; f.face = sgn(T.x - f.x); f.inv = 0.18; f.ground = T.ground;
      b.emit({ k: 'sfx', s: 'blink' }); b.later.push({ t: 0.05, fn: () => { if (f.dead || T.dead) return; if (Math.abs(T.x - f.x) < 150 && Math.abs(T.y - f.y) < 130) hit(b, f, T, { sk: id, dmg: D(P.dmg), kb: [f.face * 300, -200], stun: 0.5, from: f.x, melee: true, c: S.c, big: true }); b.emit({ k: 'slashfx', x: f.x + f.face * 40, y: f.y - 80, c: S.c, d: f.face }); } }); }); break;
    case 'omni': go(() => { if (!T) return; const n = P.n; chan(n * 0.11 + 0.15); f.inv = n * 0.11 + 0.2;
      for (let i = 0; i < n; i++) b.later.push({ t: i * 0.11, fn: () => { if (f.dead || T.dead) return; const side = i % 2 ? 1 : -1; b.emit({ k: 'after', x: f.x, y: f.y, c: S.c, face: f.face, f: f.id }); f.x = clamp(T.x + side * 90, -b.W + 30, b.W - 30); f.y = T.y; f.vy = 0; f.face = -side;
        b.emit({ k: 'slashfx', x: T.x, y: T.y - 80, c: S.c, d: f.face, big: i === n - 1 }); b.emit({ k: 'sfx', s: 'slash' }); hit(b, f, T, { sk: id, dmg: D(P.dmg), kb: i === n - 1 ? [f.face * 520, -420] : [0, -40], stun: 0.5, from: f.x, unblock: true, c: S.c, big: i === n - 1, down: i === n - 1 }); } }); }); break;
    case 'fist': go(() => { chan(0.45); b.p.push({ ...base, k: 'fist', x: hx(), y: hy(), ox, oy, len: 0, max: P.len, w: P.w, life: 0.45, dmg: D(P.dmg), kb: [720, -260], stun: 0.7, down: true, anchor: true, once: true, face }); b.emit({ k: 'sfx', s: 'whoosh' }); }); break;
    case 'gatling': go(() => { chan(P.dur); b.p.push({ ...base, k: 'gatling', x: hx(), y: hy(), ox, oy, len: P.len, w: 80, life: P.dur, dmg: D(P.dmg), every: P.every, anchor: true, face, hitAt: {} }); b.emit({ k: 'sfx', s: 'gatling' }); }); break;
    case 'clone': go(() => { // tối đa P.n bản sao mỗi người: tung lại thì bản sao cũ tan đi (không chồng hàng chục bản khi không hồi chiêu)
      for (const o of b.f) if (o.clone && o.own === f.id && !o.dead) { o.dead = true; o.vanish = true; b.emit({ k: 'poof', x: o.x, y: o.y - 70, c: o.col }); }
      for (let i = 0; i < P.n; i++) { const d = i % 2 ? 1 : -1; const c = fighter({ id: f.id + '~' + (b.cn = (b.cn || 0) + 1), team: f.team, x: clamp(f.x + d * (50 + i * 20), -b.W + 30, b.W - 30), w: f.w.id, s: [], lv: Math.max(5, f.lv), hp: 0.17 * f.maxHp / 1000 * lm, sc: f.sc * 0.95, col: f.col, main: false, clone: true, life: P.life, dmgMul: 0.55 * f.atkMul, name: f.name, gear: f.gear, look: f.look });
      c.own = f.id; c.vy = -500; c.ground = false; c.st = 'air'; c.face = f.face; b.add(c); b.emit({ k: 'poof', x: c.x, y: c.y - 70, c: S.c }); } b.emit({ k: 'sfx', s: 'poof' }); }); break;
    case 'counter': f.castT = 0.1; go(() => { f.fx.sub = P.dur; b.emit({ k: 'sfx', s: 'shield' }); }); break;
    case 'buff': go(() => { if (P.shield) { f.fx.shield = P.shield; f.fx.shieldHp = P.amt * lm; b.emit({ k: 'sfx', s: 'shield' }); }
      if (P.heal) { f.fx.heal = P.heal * lm; b.emit({ k: 'sfx', s: 'heal' }); }
      if (P.aura) { if (P.gold) f.fx.gold = P.aura; else f.fx.aura = P.aura; b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: S.c, f: f.id, gold: !!P.gold }); b.emit({ k: 'shake', v: P.gold ? 12 : 6 }); b.emit({ k: 'sfx', s: 'aura' }); }
      if (P.titan) { f.fx.titan = P.titan; b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: S.c, f: f.id, titan: 1 }); b.emit({ k: 'shake', v: 8 }); b.emit({ k: 'sfx', s: 'aura' }); } }); break;
    default: xCast(b, f, { P, D, lm, id, S, getFace: () => face, hx, hy, tx, ox, oy, chan, go, base });
  }
  return true;
}

function stepProj(b, p, dt) {
  p.life -= dt; const o = p.owner;
  if (p.anchor) { if (o.dead || (o.st !== 'chan' && o.st !== 'cast')) { if (p.boomOnHit && !p.used) { p.boom = p.boomOnHit; explode(b, p); } p.dead = true; return; } p.x = o.x + o.face * (p.ox != null ? p.ox : 40) * o.sc; p.y = o.y + (p.oy != null ? p.oy : -88) * o.sc; p.face = o.face; }
  if (p.xk && xProj(b, p, dt)) return; // đợt 24: bẫy, triệu hồi, vùng, móc, ném vòng cung…
  if (p.k === 'beam' || p.k === 'omega') { p.len = Math.min(1600, p.len + 5200 * dt); const wl = wallAhead(b, p); if (wl) { p.len = Math.min(p.len, Math.abs(wl.x - p.x)); wl.hp -= p.dmg * dt * 6; } }
  else if (p.k === 'fist') p.len = Math.min(p.max, p.len + 2400 * dt);
  else if (p.k === 'dragon' || p.k === 'water') { p.ph += dt * 9; p.x += p.vx * dt; p.y = p.y0 + Math.sin(p.ph) * 38; p.seg.push(p.x, p.y); if (p.seg.length > 32) p.seg.splice(0, 2); }
  else if (p.k === 'well') { for (const e of b.f) { if (e.team === p.team || e.dead) continue; const d = p.x - e.x; if (Math.abs(d) < 320) e.vx += sgn(d) * 1500 * dt * (1 - Math.abs(d) / 360); } if (p.life <= 0) { explode(b, p); p.dead = true; return; } }
  else if (!p.anchor) {
    if (p.back && p.life < p.life0 * 0.55 && !o.dead) { const dx = o.x - p.x, dy = o.y - 88 - p.y, d = Math.hypot(dx, dy) || 1; p.vx += (dx / d * 1300 - p.vx) * Math.min(1, 4 * dt); p.vy += (dy / d * 1300 - p.vy) * Math.min(1, 4 * dt); if (d < 40) { p.dead = true; return; } p.life = Math.max(p.life, 0.05); if (b.t > (p.bt || 0)) { p.hit.clear(); p.bt = 1e9; } }
    p.vy += (p.grav || 0) * dt; p.x += (p.vx + (b.wind && (p.k === 'arrow' || p.k === 'tornado') ? b.wind * 0.6 : 0)) * dt; p.y += p.vy * dt; p.ang += dt * 20;
    if (p.k === 'bomb' && p.y >= -p.r) { p.y = -p.r; p.vy = -Math.abs(p.vy) * 0.42; p.vx *= 0.7; if (Math.abs(p.vy) < 60) p.vy = 0; }
  }
  if (p.k === 'chain' && Math.abs(p.x - p.sx) > 620) p.life = Math.min(p.life, 0.01);
  if ((p.k === 'sword' || p.k === 'rock') && p.y > -20) { p.dead = true; if (p.boom) explode(b, p); else b.emit({ k: 'clink', x: p.x, c: p.c }); return; }
  if (p.k === 'grenade' && p.y >= 0) { explode(b, p); p.dead = true; return; }
  if (p.life <= 0 || Math.abs(p.x) > b.W + 200 || p.y > 40) { if (p.boom) explode(b, p); else if (p.k !== 'beam' && p.k !== 'omega' && p.k !== 'flame') b.emit({ k: 'pop', x: p.x, y: p.y, c: p.c }); p.dead = true; return; }
  if (p.y >= 0 && (p.k === 'bullet' || p.k === 'pellet' || p.k === 'arrow' || p.k === 'star' || p.k === 'kunai' || p.k === 'fireball' || p.k === 'rail' || p.k === 'plasma' || p.k === 'frost' || p.k === 'kiball' || p.k === 'net' || p.k === 'pebble' || p.k === 'foxorb' || p.k === 'asword')) { p.dead = true; b.emit({ k: 'pop', x: p.x, y: 0, c: p.c }); return; }
  // tường đất chặn đạn và chiêu
  if (!p.anchor && b.walls.length && p.k !== 'well' && !p.fall) for (const w of b.walls) if (w.team !== p.team && Math.abs(p.x - w.x) < 22 + (p.r || p.w / 2 || 0) && p.y > -w.h) { w.hp -= p.dmg; b.emit({ k: 'pop', x: p.x, y: p.y, c: w.c }); if (p.boom) explode(b, p); p.dead = true; return; }
  // chém phép: phá đạn/chiêu của đối thủ
  if (p.anti) for (const q of b.p) if (q.team !== p.team && !q.anchor && !q.dead && Math.abs(q.x - p.x) < 60 && Math.abs(q.y - p.y) < 90) { q.dead = true; b.emit({ k: 'pop', x: q.x, y: q.y, c: '#fff' }); }
  if (p.noHit) return;
  p.tick -= dt;
  for (const e of b.f) { if (e.team === p.team || e.dead) continue; const hb = hurtbox(e); let touch = false;
    if (p.len !== undefined) { const x0 = p.face > 0 ? p.x : p.x - p.len, x1 = p.face > 0 ? p.x + p.len : p.x; touch = over({ x0, x1, y0: p.y - p.w / 2, y1: p.y + p.w / 2 }, hb); }
    else if (p.w) touch = over({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y - p.h / 2, y1: p.y + p.h / 2 }, hb);
    else touch = p.x + p.r > hb.x0 && p.x - p.r < hb.x1 && p.y + p.r > hb.y0 && p.y - p.r < hb.y1;
    if (!touch || (b.zProj && !b.zProj(p, e))) continue;
    if (p.k === 'beam' || p.k === 'omega') { if (p.tick > 0) continue; hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [p.face * 120, -30], stun: 0.25, from: o.x, c: p.c, guardDmg: 0.7, proj: true }); continue; }
    if (p.multi || p.k === 'gatling') { const hA = p.hitAt || (p.hitAt = {}); if (hA[e.id] > b.t) continue; hA[e.id] = b.t + p.every;
      if (p.k === 'gatling') { hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [p.face * 50, -20], stun: 0.2, from: o.x, c: p.c, proj: true }); continue; }
      hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: p.lift ? [sgn(p.vx || p.face) * 60, -520] : [sgn(p.vx || p.face || 1) * 160, -120], stun: 0.35, from: p.x - (p.vx || 0), c: p.c, unblock: !!p.lift, proj: true }); if (p.lift) e.vy = Math.min(e.vy, -480); continue; }
    if (p.hit.has(e.id)) continue; p.hit.add(e.id);
    if (p.boom && !p.boomOnHit) { explode(b, p); p.dead = true; return; }
    const r = hit(b, o, e, { sk: p.sk, won: p.won, dmg: p.dmg, kb: [sgn(p.vx || p.face || 1) * p.kb[0], p.kb[1]], stun: p.stun || 0.25, from: p.x - (p.vx || (p.face || 0) * 50), down: p.down, burn: p.burn, slow: p.slow, root: p.root, c: p.c,
      big: p.k === 'orb' || p.k === 'fist' || p.k === 'dragon' || p.k === 'water' || p.k === 'rail' || p.k === 'raikiri' || p.k === 'flamefist', unblock: p.unblock, proj: true, flinch: p.flinch });
    if (r === 'reflect') { p.team = e.team; p.owner = e; p.vx = -p.vx; p.vy = -p.vy * 0.5; p.hit = new Set(); p.dmg *= 1.25; p.life = Math.max(p.life, (p.life0 || 1) * 0.8); p.tid = null; p.back = 0; return; } // gương hồn: bật ngược
    if (p.pull && r === true) e.vx = -sgn(p.vx) * 320;
    if (p.dashStop && r) { p.used = true; if (p.boomOnHit) { p.boom = p.boomOnHit; explode(b, p); } if (o.st === 'chan') { o.t = o.castT; o.dash = 0; o.vx = -o.face * 120; } p.dead = true; return; }
    if (!p.pierce && !p.once) { p.dead = true; return; }
  }
  if ((p.k === 'beam' || p.k === 'omega') && p.tick <= 0) p.tick = 0.085;
}
function wallAhead(b, p) { let best = null, bd = 1e9; for (const w of b.walls) { if (w.team === p.team) continue; const d = (w.x - p.x) * p.face; if (d > 0 && d < bd && Math.abs(p.y) < w.h) { bd = d; best = w; } } return best; }
export function explode(b, p) { b.emit({ k: 'boom', x: p.x, y: Math.min(p.y, -10), r: p.boom, c: p.c, kind: p.k }); b.emit({ k: 'shake', v: p.boom > 150 ? 14 : 9 }); b.emit({ k: 'sfx', s: p.boom > 150 ? 'bigboom' : 'boom' });
  for (const e of b.f) { if (e.team === p.team || e.dead) continue; const d = Math.hypot(e.x - p.x, (e.y - 70) - p.y); if (d < p.boom + 20) hit(b, p.owner, e, { sk: p.sk, won: p.won, dmg: p.dmg * (1 - Math.min(0.5, d / (p.boom * 2))), kb: [sgn(e.x - p.x) * p.kb[0], p.kb[1]], stun: p.sk ? 0.7 : 0.45, flinch: !p.sk && d > p.boom * 0.55, from: p.x, down: !!p.sk, unblock: !!p.unblock, c: p.c, big: true, proj: true }); } }

// đã sát mép sàn theo hướng dir (không thể lùi thêm)
function cornered(b, d, dir) { return dir !== 0 && sgn(d.x) === dir && Math.abs(d.x) >= b.W - 24 - 14; }
// Xử lý trúng đòn. Trả về true (trúng), 'block', 'parry', 'sub' hoặc false
// b.ghost (online, máy khách): trận chạy song song chỉ để dự đoán – mọi trúng đòn do máy chủ quyết định rồi gửi về
// (đợt 24) khựng hình của đòn tầm xa: đạn súng / chiêu bắn liên hoàn trúng dồn dập (tiểu liên + phân thân, súng máy, phun lửa…) trước đây
// mỗi viên khựng 2–6 khung → cả trận gần như đứng hình liên tục (cảm giác giật, lag). Nay: đòn tầm xa chỉ khựng tối đa một lần mỗi 0,22 s
// (nổ lớn 0,12 s), đạn thường của súng khựng ngắn (≤ 1,5 khung); đòn cận chiến giữ nguyên cảm giác nặng tay.
export function rangedHs(b, o, hs) { if (o.melee) return hs; const big = !!(o.big || o.boom), last = b.rhsT != null ? b.rhsT : -9;
  if (b.t - last < (big ? 0.12 : 0.22)) return 0; b.rhsT = b.t; return o.won && !big ? Math.min(hs, 1.5 / 60) : hs; }
export function hit(b, a, d, o) { if (b.ghost) return true; if (b.zHit && !b.zHit(a, d, o)) return false; const c = b.cur; b.cur = null; const r = hit0(b, a, d, o); b.cur = c; return r; }
function hit0(b, a, d, o) {
  if (d.inv > 0 && !d.dead && d.st === 'dodge' && d.ctrl !== 'ai' && a && a.team !== d.team && d.t < 0.2 && b.t - (d._pd || -9) > 1.2) { // né hoàn hảo: chậm thời gian, tăng sát thương đòn kế
    d._pd = b.t; d.pdodges++; b.slow = Math.max(b.slow, 0.4); d.fx.focus = 2.5; d.en = Math.min(100, d.en + 15); d.rage = Math.min(100, d.rage + 12); d.dodgeCd = 0;
    b.emit({ k: 'text', s: 'NÉ HOÀN HẢO!', en: 'PERFECT DODGE!', x: d.x, y: d.y - d.hh * d.sc - 40, c: '#9fe3ff' }); b.emit({ k: 'pdodge', f: d.id, x: d.x, y: d.y - 70 }); b.emit({ k: 'sfx', s: 'parry' }); }
  if (d.dead || d.inv > 0 || (o.once && d['_' + o.once])) return false;
  if (o.melee && d.jug >= 4 && !d.ground) return false; // giới hạn tung hứng: tối đa 4 đòn cận chiến trên không, sau đó rơi xuống if (o.once) d['_' + o.once] = 1;
  const x = d.x, y = d.y - d.hh * 0.6 * d.sc;
  const F = clamp(o.force != null ? o.force : (o.big ? 0.62 : 0.12) + Math.min(0.35, (o.dmg || 0) / 320), 0, 1); // lực cú đánh 0..1
  // Ve Sầu Thoát Xác: đòn trúng vật thế thân
  { const xr = xPre(b, a, d, o); if (xr) return xr; } // đợt 24: phản kích / gương hồn
  if (d.pas && d.pas.length) { if (pasDodge(b, a, d, o)) return false; } if (a && a.pas && a.pas.length && o.melee) o = pasGuard(b, a, o);
  if (d.fx.sub > 0 && a && !a.dead) { d.fx.sub = 0; b.emit({ k: 'log', x: d.x, y: d.y, c: '#b98a5a' }); b.emit({ k: 'sfx', s: 'poof' }); d.x = clamp(a.x - a.face * 80, -b.W + 30, b.W - 30); d.y = a.y; d.vy = 0; d.face = sgn(a.x - d.x); d.inv = 0.4; setSt(d, d.ground ? 'idle' : 'air'); d.mv = null; b.emit({ k: 'poof', x: d.x, y: d.y - 70, c: '#fff' }); return 'sub'; }
  // hiệu ứng hệ nguyên tố của chiêu (o.sk) hoặc vũ khí (đòn cận chiến / đạn của súng)
  const E = o.sk ? (SKILL[o.sk] && SKILL[o.sk].on) : a && !a.beast && (o.melee || o.won) && a.w ? a.w.on : null;
  if (E) { o = { ...o }; if (E.guard) o.guardDmg = (o.guardDmg || 1) * E.guard; if (E.kb && o.kb) o.kb = [o.kb[0] * E.kb, o.kb[1] * (E.kb > 1.2 ? 1.15 : 1)]; if (E.burn) { o.burn = Math.max(o.burn || 0, E.burn); o.burnDps = Math.max(o.burnDps || 0, E.burnDps); } if (E.slow) o.slow = Math.max(o.slow || 0, E.slow); if (E.root) o.root = Math.max(o.root || 0, E.root);
    if (E.crit && b.rand() < E.crit) { o.dmg *= 1.8; o.crit = b.t - (d._crt || -9) > 0.4; if (o.crit) d._crt = b.t; } if (E.shock && b.t - (d._shk || -9) > 0.7 && b.rand() < E.shock) { d._shk = b.t; o.stun = (o.stun || 0.3) + 0.35; o.shock = 1; } }
  // trang bị (gear.js): chí mạng của người đánh (đòn cận chiến, chiêu, đạn)
  if (a && a.gcr && !o.crit && (o.melee || o.sk || o.won) && b.rand() < a.gcr) { o = { ...o, dmg: o.dmg * 1.6 }; o.crit = b.t - (d._crt || -9) > 0.4; if (o.crit) d._crt = b.t; o.gc = 1; }
  const fromFront = sgn((o.from != null ? o.from : d.x + d.face) - d.x) === d.face;
  // húc khiên: khung đầu đòn gạt được đòn cận chiến đánh từ phía trước (như đỡ đúng lúc), đòn húc vẫn ra tiếp
  const shP = d.st === 'atk' && d.mv && d.mv.parryW && d.t < d.mv.parryW * (d.mv.a0 / Math.max(0.01, d.mv.a[0]));
  if (shP && fromFront && !o.unblock && o.melee && a) { d.parT = 0.25; b.emit({ k: 'parry', x: x + d.face * 20, y, c: '#fff', f: d.id, by: a.id, w: d.w.id }); b.emit({ k: 'sfx', s: 'parry' }); setSt(a, 'hit'); a.parried = true; a.stun = 0.7; a.vx = -a.face * 260; a.mv = null; d.en = Math.min(100, d.en + 12); b.hitstop = 0.07; d.parries++; return 'parry'; }
  // tầm đòn: đứng đỡ chặn cao + giữa (không chặn đòn thấp); ngồi đỡ chặn thấp + giữa (không chặn đòn bổ từ trên – oh)
  const lvlOk = !(o.lvl === 'low' && !d.crouch) && !(o.oh && d.crouch);
  if (d.st === 'block' && fromFront && !o.unblock && !lvlOk && d.ground && a) { const low = o.lvl === 'low'; if (low) a.lowHits = (a.lowHits || 0) + 1; else a.ohHits = (a.ohHits || 0) + 1;
    b.emit({ k: 'lvlhit', lvl: o.lvl, oh: !!o.oh, f: d.id, x, y: low ? d.y - 30 : d.y - d.hh * d.sc * 0.85 }); b.emit({ k: 'text', s: low ? 'ĐÒN THẤP!' : 'ĐÒN TRÊN!', en: low ? 'LOW!' : 'OVERHEAD!', x, y: y - 60, c: '#ffb04a' }); o = { ...o, stun: (o.stun || 0.3) * 1.15 }; }
  if (d.st === 'block' && fromFront && !o.unblock && lvlOk) {
    const bk = d.w.block || 0;
    if (d.t < 0.16 && d.pw !== false && !(d.atkLock > 0) && o.melee && a) { d.blkS = -9; d.parT = 0.25; b.emit({ k: 'parry', x: x + d.face * 20, y, c: '#fff', f: d.id, by: a.id, w: d.w.id }); b.emit({ k: 'sfx', s: 'parry' }); setSt(a, 'hit'); a.parried = true; a.stun = 0.7; a.vx = -a.face * 260; a.mv = null; d.en = Math.min(100, d.en + 12); b.hitstop = 0.07; d.parries++; return 'parry'; }
    // cận chiến: một chuỗi đòn thường bị đỡ trọn chỉ ăn ~½–⅔ thanh thủ, một nhát nặng tối đa 72% (trước đây 3 nhát nhẹ / 1 nhát búa là vỡ thủ từ đầy).
    // Chỉ đòn phá thủ chuyên dụng (gd ≥ 3: bổ phá thủ, húc khiên) mới phá được thế thủ đầy trong một đòn
    d.guard -= o.melee ? Math.min(o.gbrk ? 1e9 : 72, (o.dmg * 0.29 * (o.guardDmg || 1) + 3 * (o.lockW ?? 1)) * (1 - bk * 0.6)) : (o.dmg * 0.5 * (o.guardDmg || 1) + 6) * (1 - bk * 0.6); const chip = o.dmg * Math.max(0.1 * (1 - bk), (o.chip || 0) * (1 - bk * 0.5)); d.hp -= chip; d.taken += chip;
    // đẩy lùi khi đỡ (theo khối lượng); người đỡ đã sát mép sàn thì lực dội ngược về người đánh
    const pb = (o.flinch ? 40 : Math.min(500, Math.abs(o.kb[0]) * 0.6 + 80)) * Math.pow(massOf(d), -0.35), dirB = o.from != null && Math.abs(o.from - d.x) > 1 ? sgn(d.x - o.from) : -d.face;
    if (o.melee && a && a.ground && cornered(b, d, dirB)) { d.vx = 0; a.vx = -dirB * pb * 0.85 * Math.pow(massOf(a), -0.35); } else d.vx = dirB * pb;
    d.blkT = b.t; d.blkForce = F; d.blkN = (d.blkN || 0) + 1; if (d.pas && d.pas.includes('bastion')) d.en = Math.min(100, d.en + 3);
    b.emit({ k: 'block', x: x + d.face * 24, y, c: '#9fe3ff', force: F }); b.emit({ k: 'sfx', s: 'block' }); b.hitstop = Math.max(b.hitstop, rangedHs(b, o, (2 + 3 * F) * (1 + 0.3 * (o.wt || 0)) / 60));
    if (a && a.ai) a.ai.blocked = b.t; if (d.ai) d.ai.blk = b.t;
    if (o.melee) d.atkLock = Math.max(d.atkLock || 0, Math.min(0.22 + 0.14 * (o.wt || 0), (o.stun || 0.3) * 0.4)); // khựng khi đỡ: không phản đòn ngay khung sau (đỡ nhát vũ khí nặng: tay tê lâu hơn)
    if (d.guard <= 0) { setSt(d, 'hit'); d.stun = 1.1; d.gbT = 0.5; d.mv = null; b.emit({ k: 'gbreak', f: d.id, x, y }); b.emit({ k: 'text', s: 'PHÁ THỦ!', en: 'GUARD BREAK!', x, y: y - 60, c: '#ffd34e' }); b.emit({ k: 'sfx', s: 'break' }); d.guard = 40; }
    if (d.hp < 1) d.hp = 1; return 'block';
  }
  if (a && (o.melee || o.sk) && !d.beast && d.st === 'atk' && d.mv && !d.mv.dive && d.t < d.mv.a1) { o = { ...o, dmg: o.dmg * 1.3, stun: (o.stun || 0.3) * 1.4, ch: 1 }; if (b.t - (d._ch || -9) > 0.5) { d._ch = b.t; b.emit({ k: 'text', s: 'PHẢN ĐÒN!', en: 'COUNTER!', x, y: y - 70, c: '#ffb04a' }); b.emit({ k: 'counter', x, y }); } if (a.counters != null) a.counters++; else a.counters = 1; }
  // trừng phạt đòn hụt: trúng lúc đối thủ đang thu một đòn vung hụt
  else if (a && (o.melee || o.sk) && !d.beast && d.st === 'atk' && d.mv && d.mv.whiff && d.t > d.mv.a1) { o = { ...o, dmg: o.dmg * 1.15, stun: (o.stun || 0.3) * 1.3, pun: 1 }; if (b.t - (d._pn || -9) > 0.5) { d._pn = b.t; b.emit({ k: 'text', s: 'TRỪNG PHẠT!', en: 'PUNISH!', x, y: y - 70, c: '#ffb04a' }); b.emit({ k: 'punish', x, y, f: d.id, by: a.id }); } a.punishes = (a.punishes || 0) + 1; }
  if (o.melee && (d.lock || 0) > 2) o = { ...o, dmg: o.dmg * Math.max(0.55, 1 - (d.lock - 2) * 0.08) }; // giảm dần sát thương trong combo dài
  if ((a && a.pas && a.pas.length) || (d.pas && d.pas.length)) o = pasPre(b, a, d, o, fromFront); // nội tại trang bị
  let dmg = o.dmg * d.defMul * (d.fx.titan ? 0.75 : 1) * xTaken(d) * (a && a.fx ? (a.fx.rage > 0 ? 1.3 : 1) * (a.fx.focus > 0 ? 1.4 : 1) : 1);
  if (d.fx.shieldHp > 0) { const ab = Math.min(d.fx.shieldHp, dmg); d.fx.shieldHp -= ab; dmg -= ab; b.emit({ k: 'ward', x, y, c: '#7affc8', f: d.id }); if (d.fx.shieldHp <= 0) d.fx.shield = 0; if (dmg <= 0) return 'block'; }
  dmg = Math.max(1, Math.round(dmg)); d.hp -= dmg; d.taken += dmg; xPost(b, a, d, o, dmg); if ((a && a.pas && a.pas.length) || (d.pas && d.pas.length)) pasPost(b, a, d, o, dmg); d.lastBy = a; if (!d.fx.rage && !d.beast) d.rage = Math.min(100, d.rage + dmg * 0.09); if (a && !a.fx.rage && !a.beast && !a.clone) a.rage = Math.min(100, a.rage + dmg * 0.05);
  if (E) { if (E.leech && a && !a.dead) a.hp = Math.min(a.maxHp, a.hp + dmg * E.leech); if (o.crit) b.emit({ k: 'text', s: 'CHÍ MẠNG!', en: 'CRIT!', x, y: y - 50, c: '#fff6a8' }); if (o.shock) b.emit({ k: 'bolt', x: d.x, c: '#f2e14e' }); } if (a) { a.dealt += dmg; a.hits++; if (!a.clone) a.en = Math.min(100, a.en + 4); if (a.gls && !a.dead) a.hp = Math.min(a.maxHp, a.hp + dmg * a.gls); if (o.gc && o.crit && !E) b.emit({ k: 'text', s: 'CHÍ MẠNG!', en: 'CRIT!', x, y: y - 50, c: '#fff6a8' }); }
  d.en = Math.min(100, d.en + 2.5); d.combo++; d.comboT = 1.1; if (o.melee) d.lock = (d.lock || 0) + (o.lockW || 1); if (a) a.maxCombo = Math.max(a.maxCombo, d.combo);
  if (o.burn) { d.fx.burn = Math.max(d.fx.burn, o.burn); d.fx.burnDps = Math.max(o.burnDps || 14, d.fx.burn > 0 ? d.fx.burnDps : 0); } if (o.slow) d.fx.slow = Math.max(d.fx.slow, o.slow); if (o.root) d.fx.root = Math.max(d.fx.root, d.boss ? o.root * 0.5 : o.root);
  b.emit({ k: 'hit', x: x - d.face * 4, y: y + (b.rand() - 0.5) * 30, c: o.c || '#fff', big: !!o.big, dmg, force: F, combo: d.combo, f: d.id, team: d.team, dir: sgn(o.kb[0] || 1), w: o.w || (o.won && a && a.w ? a.w.id : undefined), sk: o.sk, ch: !!o.ch, pun: !!o.pun, by: a ? a.id : null, leg: !!o.leg, lvl: o.lvl });
  b.emit({ k: 'sfx', s: o.big ? 'hitBig' : o.w && WEAPON[o.w] && WEAPON[o.w].g === 'blade' ? 'cut' : 'hit' }); // khựng hình theo sức nặng: đòn nhẹ 3–4 khung (60 fps), đòn nặng 7–9; đạn/chiêu nhẹ hơn; đòn nhiều nhát chia nhỏ
  b.hitstop = Math.max(b.hitstop, rangedHs(b, o, (o.melee ? (3 + 6 * F) * (1 + 0.35 * (o.wt || 0)) : (2 + 4 * F)) / 60 * (o.multi > 1 ? 0.6 : 1))); // vũ khí càng nặng khựng càng lâu: dao găm 3–4 khung · kiếm 5 · rìu 7–8 · đòn nặng búa tạ 11–12 if (o.big || o.shake) b.emit({ k: 'shake', v: o.shake || 5 });
  // trường cho hoạt ảnh: hướng lực (thế giới), lực, độ cao điểm trúng, xoắn thân (+ = bị đẩy ngửa ra sau, − = bị đánh sau lưng)
  { const hd = sgn(o.kb[0] || (o.from != null ? d.x - o.from : -d.face) || 1); d.hitDir = hd; d.hitForce = F; d.hitT = b.t; d.hitN = (d.hitN || 0) + 1; d.hitLvl = o.lvl || 'mid';
    d.hitY = o.hy != null ? o.hy : o.lvl === 'high' ? 0.85 : o.lvl === 'low' ? 0.2 : 0.6; d.hitSpin = (hd === -d.face ? 1 : -1) * Math.max(0, (F - 0.3) / 0.7); }
  const heavyArmor = d.st === 'atk' && d.mv && (d.mv.id === 'smash' || d.mv.id === 'slam') && d.w.wt >= 0.6 && d.t >= d.mv.a0 * 0.5 && !o.big && dmg < 90;
  const armor = heavyArmor || (d.boss && !o.big && (d.st === 'atk' || d.st === 'cast' || d.st === 'chan') && dmg < 70) || (d.fx.titan && !o.big) || (d.beast === 'golem' && !o.big && dmg < 60) || (d.fx.rage > 0 && !o.big && dmg < 45) || (d.fx.iron > 0 && !o.big);
  if (d.hp <= 0) { d.hp = 0; d.dead = true; setSt(d, 'dead'); d.vx = (o.kb[0] * 1.3 || sgn(d.x - (o.from || 0)) * 400) * Math.pow(massOf(d), -0.35); if (d.main) b.hitstop = Math.max(b.hitstop, 0.16); d.vy = Math.min(-420, o.kb[1] - 200); d.ground = false; d.mv = null; d.fly = false;
    let k = a; if (k && k.clone) k = b.f.find((q) => q.main && q.team === k.team) || k; if (k) k.kills++; b.emit({ k: 'die', f: d.id, team: d.team, beast: d.beast, boss: d.boss, main: d.main, by: k ? k.id : null, x: d.x, y: d.y }); return true; }
  if (armor) { b.emit({ k: 'armor', x, y, f: d.id }); return true; }
  if (d.st === 'cast' || d.st === 'chan') { d.castFn = null; d.chanEnd = null; d.dash = 0; d.rg = 0; }
  if (o.flinch && d.ground && d.st !== 'down' && d.st !== 'getup') { d.vx += sgn(o.kb[0]) * Math.min(60, dmg * 2.5); d.flinchT = 0.12; return true; }
  // đẩy lùi theo khối lượng; đà lao của người đánh truyền một phần sang (đòn chạy tới văng xa hơn), đòn chạm thân thì người đánh mất đà
  let kbx = o.kb[0];
  if (o.melee && a && !a.dead && kbx) { const s = sgn(kbx), ap = a.vx * s; if (ap > 0) { kbx += s * Math.min(160, ap * 0.3); a.vx -= s * ap * 0.6; } }
  d.mv = null; d.vx = kbx * (d.boss ? 0.6 : Math.pow(massOf(d), -0.35)); const air = !d.ground || o.launch || o.down || o.kb[1] < -300;
  // ép góc: người bị đánh không lùi được nữa → người đánh bị dội ngược ra (không ép góc vô hạn)
  if (o.melee && a && a.ground && d.ground && !air && a.st === 'atk' && cornered(b, d, sgn(d.vx || 0))) a.vx = sgn(a.x - d.x || -a.face) * Math.min(320, Math.abs(d.vx) * 0.6 + 60) * Math.pow(massOf(a), -0.35);
  if (o.melee && !d.ground && !d.fly && !d.beast && (d.jug = (d.jug || 0) + 1) >= 4) { d.vy = Math.max(d.vy, 260); d.air = true; d.ground = false; setSt(d, 'hit'); d.stun = 0.3; return true; }
  if (o.spike && !d.ground && !d.fly) { d.vy = Math.max(d.vy, o.kb[1]); d.vx *= 0.5; d.air = true; } // đập xuống: kẻ trên không cắm xuống đất → ngã
  else if (air && !d.fly) { d.vy = Math.min(d.vy * 0.3, o.kb[1] || -200); if (d.ground && (o.down || o.launch)) d.vy = Math.min(d.vy, -260); d.ground = false; d.air = true; } else { d.air = false; if (d.fly) d.vy = (o.kb[1] || 0) * 0.5; }
  // chống khoá choáng (chỉ tính đòn cận chiến, chiêu không bị ngắt): từ đòn thứ 4 liên tiếp choáng ngắn dần; tới đòn thứ 6 (trùm: 5) thì bật thoát combo
  const brk = d.boss ? 5 : 6;
  if (d.lock >= brk && !d.clone && !d.dummy) { d.lock = 0; d.inv = 0.55; d.stun = 0.12; setSt(d, 'hit'); d.vx = sgn(d.x - (a ? a.x : o.from || 0)) * 380; if (d.ground) d.vy = 0;
    if (a && !a.dead) { a.vx = sgn(a.x - d.x) * 420; if (a.st === 'atk') { a.mv = null; setSt(a, a.ground ? 'idle' : 'air'); } }
    b.emit({ k: 'text', s: 'THOÁT COMBO!', en: 'COMBO BREAK!', x, y: y - 60, c: '#7affc8' }); b.emit({ k: 'shake', v: 4 }); b.emit({ k: 'sfx', s: 'parry' }); return true; }
  setSt(d, 'hit'); d.stun = o.stun * (0.94 + 0.12 * F) * (d.boss ? 0.7 : 1) * ((d.lock || 0) <= 3 ? 1 : Math.max(0.4, 1 - (d.lock - 3) * 0.2)); return true;
}

// ----- Máy chơi (người) -----
function skillUseful(b, f, s, T, dist, R) {
  const S = SKILL[s], P = S.p, dy = Math.abs(T.y - f.y), down = T.st === 'down' || T.st === 'getup' || T.inv > 0.1;
  switch (S.t) {
    case 'beam': return dy < 50 && !down;
    case 'dash': return dist < P.spd * P.dur + 50 && dy < 80 && !down;
    case 'fist': return dist < P.len && dy < 80 && !down;
    case 'gatling': return dist < P.len && dy < 80 && !down;
    case 'proj': return !down && (dy < 100 || P.lift) && (P.k !== 'chain' || dist < 560) && (P.k !== 'flame' || dist < 330);
    case 'wave': return dist < P.r * 0.8 && (!P.ground || T.ground) && !down;
    case 'line': return dist < P.n * P.gap + 60 && T.y > -60 && !down;
    case 'strike': case 'rain': case 'meteor': case 'well': case 'dragon': return !down;
    case 'blink': return dist > 220 || R() < 0.3;
    case 'omni': return dist < 600 && !down;
    case 'clone': return true;
    case 'counter': return dist < 260 && !f.fx.sub;
    case 'wall': return dist > 260 && (T.w.kind === 'gun' || b.p.some((p) => p.team !== f.team && !p.anchor));
    case 'buff': if (P.heal) return f.hp < f.maxHp * 0.55 && !f.fx.heal; if (P.shield) return f.hp < f.maxHp * 0.85 && dist < 420 && !f.fx.shield; return dist < 520 && !f.fx.aura && !f.fx.gold && !f.fx.titan;
    default: return xUseful(b, f, S, T, dist, dy, down);
  }
  return false;
}
// Tính cách máy: bal cân bằng · aggr hung hăng · def phòng thủ · trick láu cá. Tự suy từ tên + loại vũ khí nếu không ghi rõ (f.pers).
export const AI_PERS = ['bal', 'aggr', 'def', 'trick'];
const SIG = { brute: 'aggr', duelist: 'bal', lancer: 'def', trickster: 'trick', guardian: 'def' };
const PERS_W = { hand: [25, 35, 10, 30], blade: [35, 25, 20, 20], pole: [30, 15, 35, 20], heavy: [30, 40, 25, 5], shield: [25, 10, 55, 10], gun: [40, 20, 20, 20] };
function hashS(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
// độ khôn theo cấp 1–10: tăng đều tới cấp 6 rồi thoải dần (cấp 7 ~ khá, 8 ~ khó, 9–10 tinh anh) – tránh bước nhảy gắt từ 6 lên 8
const AI_K = [0, 0.046, 0.122, 0.27, 0.33, 0.46, 0.495, 0.56, 0.59, 0.72];
// Hồ sơ máy theo cấp (1–10): cấp thấp phản xạ chậm, ít đỡ, hay đánh hụt; cấp cao giữ khoảng cách, trừng phạt sơ hở, đỡ/gạt đòn nặng
export function aiProfile(f) {
  const ai = f.ai; if (ai.p) return ai.p;
  const lv = clamp(f.lv || 3, 1, 10), cls = f.w.kind === 'gun' ? 'gun' : PERS_W[f.w.g] ? f.w.g : 'blade';
  const li = Math.min(8, Math.floor(lv) - 1); let k = AI_K[li] + (AI_K[li + 1] - AI_K[li]) * (lv - 1 - li); if (f.boss) k = Math.min(1, k + 0.08); const BKt = f.boss && !f.clone ? BOSS_KIT[f.name] : null; if (BKt) k = clamp(k + (BKt.k || 0), 0, 1);
  const sig = SIG[f.pers] ? f.pers : SIG[AI_STYLE[f.name]] ? AI_STYLE[f.name] : null; // lối đánh riêng (trùm / đối thủ có tên)
  let pers = sig ? SIG[sig] : f.pers || AI_STYLE[f.name];
  if (!AI_PERS.includes(pers)) { const w = PERS_W[cls]; let h = hashS(String(f.name || f.id) + f.w.id) % 100; pers = 'bal'; for (let i = 0; i < 4; i++) { if (h < w[i]) { pers = AI_PERS[i]; break; } h -= w[i]; } }
  const P = { k, cls, pers, sig, charge: 0.35, keep: 0.2 + 0.5 * k,
    react: 0.42 - 0.3 * k, // thời gian nhận ra đòn đối thủ đã bắt đầu (giây): không “đọc phím”, chỉ phản ứng với cái nhìn thấy
    think: Math.max(0.05, 0.4 - 0.33 * k) * (f.boss ? 0.85 : 1),
    def: 0.1 + 0.7 * k, punish: 0.06 + 0.84 * k, aggr: 0.5 + 0.15 * k, mix: 0.06 + 0.6 * k, miss: 0.5 * (1 - k), parry: Math.max(0, k - 0.3) * 0.8, dodge: 0.15 + 0.2 * k, back: 0.1, idle: 0.22 * (1 - k) * (1 - k) };
  // tầm đòn (cao/giữa/thấp/bổ trên): read = giây nhìn ra tầm đòn đối thủ (đòn thấp nhanh hơn mức này thì phải đoán) · gErr = đoán sai thế đỡ sau khi đã nhìn
  // low / ohm = trộn đòn thấp / bổ trên · kick = dùng đòn đá · fin = kết chuỗi đánh-đánh-đá · thr = áp sát ném · duck = ngồi né đòn cao · hop = nhảy / lùi tránh quét chân
  // jug = hất tung rồi đánh trên không · wake = dậy lăn / bật dậy · oki = canh đòn đúng lúc đối thủ vừa dậy · aa = đòn hất chống nhảy
  Object.assign(P, { read: clamp(0.34 - 0.24 * k, 0.12, 0.36), gErr: 0.42 * Math.pow(1 - k, 1.3), low: 0.08 + 0.32 * k, ohm: 0.05 + 0.28 * k, kick: 0.16 + 0.2 * k, fin: 0.12 + 0.6 * k,
    thr: 0.08 + 0.55 * k, feint: Math.max(0, k - 0.38) * 0.8, bait: Math.max(0, k - 0.3) * 0.35, duck: Math.max(0, k - 0.15) * 0.85, hop: Math.max(0, k - 0.2) * 0.75, jug: Math.max(0, k - 0.28) * 1.3, combo: clamp((k - 0.1) * 1.45, 0, 0.95), wake: 0.12 + 0.8 * k, oki: 0.15 + 0.8 * k, aa: 0.1 + 0.85 * k });
  if (lv > 8) { const e = lv - 8; P.aggr += 0.08 * e; P.parry += 0.05 * e; P.punish = Math.min(1, P.punish + 0.04 * e); } // cấp 9–10: tinh anh, khó thật sự
  if (pers === 'aggr') { P.aggr += 0.25; P.def -= 0.08; P.back = 0.04; }
  else if (pers === 'def') { P.aggr -= 0.2; P.def += 0.1; P.punish = Math.min(1, P.punish + 0.08); P.back = 0.22; P.parry *= 1.3; }
  else if (pers === 'trick') { P.mix = Math.min(1, P.mix + 0.15); P.dodge += 0.2; P.back = 0.16; }
  if (pers === 'aggr') { P.kick += 0.1; P.fin += 0.12; P.thr += 0.1; P.low += 0.04; } else if (pers === 'def') { P.bait += 0.08; P.duck += 0.1; P.hop += 0.08; P.gErr *= 0.8; P.thr *= 0.7; }
  else if (pers === 'trick') { P.feint += 0.15; P.low += 0.12; P.ohm += 0.1; P.kick += 0.06; P.jug += 0.1; P.wake += 0.08; } else { P.fin += 0.05; P.oki += 0.05; }
  if (cls === 'shield') { P.def += 0.08; P.parry *= 1.2; } if (cls === 'heavy') P.aggr -= 0.15;
  if (sig === 'brute') { P.aggr += 0.1; P.charge = 0.75; P.mix = Math.min(1, P.mix + 0.1); }
  else if (sig === 'duelist') { P.parry = Math.min(0.9, P.parry + 0.35); P.punish = Math.min(1, P.punish + 0.15); P.react = Math.max(0.1, P.react - 0.04); }
  else if (sig === 'lancer') { P.keep = Math.min(0.95, P.keep + 0.35); P.back += 0.08; }
  else if (sig === 'trickster') { P.mix = Math.min(1, P.mix + 0.25); P.dodge += 0.15; }
  else if (sig === 'guardian') { P.def = Math.min(0.95, P.def + 0.15); P.parry = Math.min(0.9, P.parry + 0.25); P.punish = Math.min(1, P.punish + 0.1); }
  // lối riêng dùng hệ đòn mới: đập phá bổ trên + ném · kiếm khách đọc tầm đòn, ngồi né đòn cao · thương thủ đâm thấp giữ tầm · láu cá quét chân, trượt, nhảy bổ · hộ vệ ngồi đỡ chắc rồi ném
  if (sig === 'brute') { P.ohm += 0.14; P.thr += 0.12; P.fin += 0.08; } else if (sig === 'duelist') { P.bait += 0.1; P.gErr *= 0.55; P.duck += 0.15; P.read = Math.max(0.1, P.read - 0.03); P.oki += 0.1; }
  else if (sig === 'lancer') { P.low += 0.08; P.hop += 0.1; } else if (sig === 'trickster') { P.low += 0.16; P.ohm += 0.06; P.jug += 0.15; P.wake += 0.1; P.kick += 0.08; }
  else if (sig === 'guardian') { P.gErr *= 0.6; P.thr += 0.12; P.hop += 0.05; }
  // quái phiêu lưu theo nghề: đẩy mạnh nét riêng (xem MOB_ARCH ở data.js)
  const MA = MOB_ARCH[f.name]; if (MA) for (const q in MA) P[q] = q === 'str' || q === 'strMax' || q === 'arch' ? MA[q] : clamp((P[q] || 0) + MA[q], 0, 1);
  // trùm có bộ đòn riêng: ít rùa / gạt đòn hơn (sức ép đến từ đòn đặc trưng, không phải từ phản xạ hoàn hảo)
  if (BKt) { P.def *= BKt.def != null ? BKt.def : 0.6; P.parry *= 0.4; P.dodge *= 0.7; P.punish *= 0.9; }
  // nét riêng từng trùm (BOSS_KIT[..].pp, cộng vào hồ sơ): kẻ chơi bẩn ném/nhử · kẻ đập phá ép sát va kiếm · kẻ giữ tầm chống nhảy · kẻ bắt sơ hở · kẻ đọc vị thói quen…
  if (BKt && BKt.pp) { for (const q in BKt.pp) P[q] = (P[q] || 0) + BKt.pp[q]; P.react = Math.max(0.08, P.react); P.punish = Math.min(1, P.punish); }
  return (ai.p = P);
}
// Tầm đánh thực của một đòn (tính cả đoạn lao tới trong lúc vung) – để máy giữ đúng khoảng cách
function moveReach(f, id) {
  const m = MOVES[id]; if (!m) return f.w.reach * f.sc;
  const k = 1 / ((m.leg && !f.beast ? moveSet(f.w).kspd : f.w.spd) || 1);
  return farX(f, m) + (m.lunge > 0 ? m.lunge * 1.6 * m.a[0] * k * (f.beast ? f.spdMul : 1) : 0);
}
const nextId = (f) => f.w.chain ? f.w.chain[(f.chainT > 0 || f.st === 'atk' ? f.chain : 0) % f.w.chain.length] : 'jab';
// tầm đe doạ của đối thủ (đòn thường kế tiếp hoặc đòn đang ra)
function threatReach(T, f) { if (T.w.kind === 'gun') return moveReach(T, 'bash') + f.hw * f.sc; const m = T.st === 'atk' && T.mv && MOVES[T.mv.id] ? T.mv.id : nextId(T); return Math.max(moveReach(T, m), moveReach(T, T.w.heavy) * 0.9) + f.hw * f.sc; }
// ước lượng sát thương thủ của đòn đối thủ (cùng công thức meleeCheck/hit): đỡ đòn này có vỡ thủ không?
function guardHit(f, T, tm) { const M = MOVES[tm.id] || tm, leg = M.leg && !T.beast, hv = tm.id === 'smash' || tm.id === 'uppercut' || tm.id === 'dive' || tm.id === 'slam' || !!M.big, kd = leg ? moveSet(T.w).kdmg * 0.95 : T.w.dmg;
  return (BASE_DMG * kd * (M.dmg || 1) * power(T) * (tm.chgOk && T.chgT > 0.05 ? 1 + Math.min(0.8, T.chgT) : 1) * 0.5 * (M.gd || (hv ? 2.6 : 1)) * (leg ? 1 : 0.8 + 0.5 * (T.w.wt || 0)) + 6) * (1 - (f.w.block || 0) * 0.6); }
function pickSkill(b, f, T, dist, R) { const opts = []; for (let i = 0; i < f.skills.length; i++) { const s = f.skills[i]; if ((f.cd[s] || 0) <= 0 && SKILL[s] && f.en >= SKILL[s].cost && skillUseful(b, f, s, T, dist, R)) opts.push(i); } return opts.length ? opts[Math.floor(R() * opts.length)] : -1; }

// ----- Trùm: các pha + đòn đặc trưng (dữ liệu BOSS_KIT ở data.js) -----
// Giữa hai đòn đặc trưng trùm đánh thường bằng aiThink. Đòn đặc trưng nào cũng có báo trước (hào quang, vạch đất, tụ lực, lóe đỏ) và một cửa sổ trừng phạt (rest).
function bossSteps(b, f, T, K, ph, sg) {
  const R = b.rand, gun = f.w.kind === 'gun', t = sg[0], out = [];
  if (t === 'combo') { if (gun) return bossSteps(b, f, T, K, ph, ['aim', 0.3, 0.7, 2]); const seq = sg[1].split(' ').filter((x) => x === '|' || MOVES[x]); if (!seq.length) return null;
    out.push({ k: 'near', id: seq[0] }); for (const x of seq) out.push(x === '|' ? { k: 'wait', t: ph.pause * (0.85 + R() * 0.3), glint: 1 } : { k: 'mv', id: x }); }
  else if (t === 'delay') { if (gun) return null; out.push({ k: 'near', id: f.w.heavy }, { k: 'hvy', hold: R() < sg[3] ? 0.85 : sg[1] + R() * (sg[2] - sg[1]) }); }
  // đòn riêng của nhóm vũ khí (poke/crush/backstab/shBash/grab/iai…): chỉ khi khớp vũ khí trùm đang cầm; bạt đao = gồng đầy rồi lướt chém
  else if (t === 'sp') { const M = MOVES[sg[1]]; if (gun || !M || M.sp !== weaponClass(f.w)) return null;
    if (sg[1] === 'iai') out.push({ k: 'near', d: iaiReach(f) + T.hw * T.sc - 40 }, { k: 'hvy', hold: 0.85 }); else out.push({ k: 'near', id: sg[1] }, { k: 'wait', t: sg[2] || 0.12, glint: 1 }, { k: 'sp', id: sg[1] }); }
  // trộn tầm: lóe báo trước, chờ một nhịp bất định rồi hoặc bổ trên (phải đứng đỡ) hoặc quét thấp (phải ngồi đỡ / nhảy) – OH / LOW = đòn của nhóm vũ khí
  else if (t === 'mix') { if (gun) return null; const oh = sg[1] === 'OH' ? ohMove(f) || 'stepCut' : sg[1], lo = sg[2] === 'LOW' ? moveSet(f.w).atk.down : sg[2]; if (!MOVES[oh] || !MOVES[lo]) return null;
    out.push({ k: 'near', d: Math.min(moveReach(f, oh), moveReach(f, lo)) + T.hw * T.sc - 14 }, { k: 'wait', t: sg[3] + R() * (sg[4] - sg[3]), glint: 1 }, { k: 'mix', oh, lo }); }
  else if (t === 'grab') { if (gun) return null; out.push({ k: 'near', d: 190 }, { k: 'wait', t: 0.34, tele: 'grab' }, { k: 'grab' }); }
  else if (t === 'leap') { if (gun) return null; out.push({ k: 'far', d: 240 }); for (let i = 0; i < sg[1]; i++) out.push({ k: 'leap' }, { k: 'wait', t: i < sg[1] - 1 ? 0.22 : 0.05 }); }
  else if (t === 'nova') out.push({ k: 'near', d: sg[1] * 0.5 }, { k: 'nova', r: sg[1], dmg: sg[2], t: sg[3], ground: sg[4], kind: sg[5] });
  else if (t === 'skill') { const i = f.skills.indexOf(sg[1]), S = SKILL[sg[1]]; if (i < 0 || !S || (f.cd[sg[1]] || 0) > 0 || f.en < S.cost) return null; if (sg[2]) out.push({ k: 'far', d: 300 }); out.push({ k: 'wait', t: 0.3, tele: 'skill' }, { k: 'sk', i }); }
  else if (t === 'aim') { if (!gun) return null; for (let i = 0; i < sg[3]; i++) out.push({ k: 'aim', t: i ? 0.15 + R() * 0.2 : sg[1] + R() * (sg[2] - sg[1]) }); }
  out.push({ k: 'rest', t: ph.rest * (0.8 + R() * 0.4) }); return out;
}
// túm được: nhấc bổng rồi quật xuống (không đỡ được; Nộ Hồn vẫn thoát được trước cú quật)
function bossGrab(b, f, o, K) {
  f.mv = { id: 'throw', ...MOVES.smash, dur: 1, a0: 0.55, a1: 0.57, can: 1, hitIds: new Set(b.f.map((q) => q.id)), tick: 0 }; setSt(f, 'atk'); f.vx = 0;
  setSt(o, 'hit'); o.stun = 1.1; o.vx = 0; o.mv = null; o.castFn = null; o.chanEnd = null; o.dash = 0; o.x = clamp(f.x + f.face * 46 * f.sc, -b.W + 30, b.W - 30);
  b.emit({ k: 'text', s: 'BỊ TÚM!', en: 'GRABBED!', x: o.x, y: o.y - o.hh * o.sc - 30, c: '#ff5a5a' }); b.emit({ k: 'sfx', s: 'chain' }); b.emit({ k: 'shake', v: 4 });
  b.later.push({ t: 0.5, fn: () => { if (f.dead || o.dead || o.st !== 'hit') return; o.x = clamp(f.x + f.face * 40, -b.W + 30, b.W - 30);
    hit(b, f, o, { dmg: BASE_DMG * 2 * power(f), kb: [f.face * 460, -520], stun: 0.8, down: true, unblock: true, from: f.x, c: K.c, big: true, shake: 12, w: f.w.id }); b.emit({ k: 'slam', x: o.x, y: o.y }); } });
}
function bossCast(b, f, K, t, sk, fn) { setSt(f, 'cast'); f.rg = 0; f.castT = t; f.vx = 0; f.mv = null; f.skillId = sk; f.castFn = fn; b.emit({ k: 'cast', id: 'boss', x: f.x, y: f.y - 80, c: K.c, f: f.id, t }); }
// cân bằng trùm sau khi tầm đánh khớp hình vẽ + va kiếm / hụt đòn / nhử đòn (đo bw4.mjs: người chơi đúng tiến độ thắng ~40–55%)
// đợt 11 (AI combo/chống nhảy/bắt lăn, nhảy thấp, khựng hình theo sức nặng): đo lại bw4.mjs N=80 rồi chỉnh Mẫu Hậu Pha Lê, Chiến Hồn Nguyên Thủy, Nữ Hoàng Hoa
const BOSS_DM = 0.95, BOSS_TUNE = { 'Kiếm Quỷ Vũ Dạ': 0.94, 'Rainnight Blade Demon': 0.94, 'Chiến Hồn Nguyên Thủy': 1.12, 'The First War Soul': 1.12, 'Mẫu Hậu Pha Lê': 1.25, 'Crystal Matriarch': 1.25, 'Nữ Hoàng Hoa': 1.02, 'Blossom Empress': 1.02 };
function bossThink(b, f, dt, K) {
  const ai = f.ai, inp = f.in, T = b.nearestEnemy(f); if (!T || f.dead) return false;
  const R = b.rand, dx = T.x - f.x, dist = Math.abs(dx), dir = sgn(dx);
  let S = ai.bs; if (!S) { S = ai.bs = { ph: 0, seq: null, i: 0, t0: 0, init: false, go: 0, cd: 1.4 + R() * 1.2, last: -1 };
    // hệ số sức mạnh riêng của trùm (cân theo người chơi đúng tiến độ): áp một lần khi trùm vào trận
    const KW = K.wv && K.wv[f.w.id] || {}, kh = (K.hp || 1) * (KW.hp || 1), kd = (K.dm || 1) * (KW.dm || 1) * BOSS_DM * (BOSS_TUNE[f.name] || 1); // wv: chỉnh riêng theo vũ khí (bản chiến dịch cầm vũ khí khác bản vùng)
    if (kh !== 1 && f.hp >= f.maxHp) { f.maxHp = Math.round(f.maxHp * kh); f.hp = f.maxHp; } if (kd !== 1) f.atkMul *= kd; }
  // đổi pha: bất tử ngắn, gầm lên đẩy lùi, đổi bộ đòn/nhịp; mở màn bằng chiêu của pha mới
  let np = S.ph; for (let j = S.ph + 1; j < K.ph.length; j++) if (f.hp <= f.maxHp * K.ph[j].at) np = j;
  if (np > S.ph && f.st !== 'down' && f.st !== 'getup' && !(f.st === 'atk' && f.mv && f.mv.id === 'throw')) {
    S.ph = np; ai.ph2 = true; const P2 = K.ph[np];
    S.seq = [{ k: 'trans', t: P2.t }]; for (const id of P2.open || []) S.seq.push({ k: 'sk', i: f.skills.indexOf(id), free: 1 }); S.seq.push({ k: 'rest', t: 0.25 });
    S.i = 0; S.t0 = b.t; S.init = false; S.go = 0;
  }
  const ph = K.ph[S.ph];
  if (!S.seq) {
    S.cd -= dt; if (S.cd > 0 || !canAct(f) || f.st === 'atk' || !f.ground || f.atkLock > 0) return false;
    const opts = []; let tot = 0;
    ph.sig.forEach((sg, j) => { if (j === S.last && ph.sig.length > 1) return; let w = 1;
      if (sg[0] === 'leap') w = dist > 200 ? 1.6 : 0.6; else if (sg[0] === 'nova') w = dist < sg[1] * 0.8 ? 1.6 : 0.25; else if (sg[0] === 'grab') w = dist < 260 ? (T.st === 'block' ? 2.5 : 1.1) : 0.5;
      else if (sg[0] === 'skill') { const Sk = SKILL[sg[1]]; if (Sk && Sk.t === 'buff' && !skillUseful(b, f, sg[1], T, dist, R)) w = 0; }
      if (w > 0) { opts.push([j, w]); tot += w; } });
    let steps = null, j = -1;
    while (opts.length && !steps) { let r = R() * tot, n = 0; while (n < opts.length - 1 && r > opts[n][1]) { r -= opts[n][1]; n++; } j = opts[n][0]; tot -= opts[n][1]; opts.splice(n, 1); steps = bossSteps(b, f, T, K, ph, ph.sig[j]); }
    if (!steps) { S.cd = 0.5; return false; }
    S.seq = steps; S.i = 0; S.t0 = b.t; S.init = false; S.go = 0; S.last = j;
  }
  inp.mx = 0; inp.block = false; inp.crouch = false; inp.up = false; inp.hvyH = false; inp.atkH = false; inp.dmv = null; inp.down = false; ai.plan = null;
  const end = (cd) => { S.seq = null; S.cd = cd; S.go = 0; };
  for (let n = 0; n < 4 && S.seq; n++) {
    const s = S.seq[S.i], age = b.t - S.t0, first = !S.init; S.init = true; let done = false;
    // bị đánh choáng / bị gạt đòn: bỏ dở đòn đặc trưng
    if (s.k !== 'trans' && (f.st === 'hit' || f.st === 'down' || f.st === 'getup')) { end(0.5 + R() * 0.6); return false; }
    const ready = canAct(f) && f.st !== 'atk' && f.st !== 'cast' && f.st !== 'chan' && !(f.atkLock > 0);
    switch (s.k) {
      case 'near': { const d = s.d != null ? s.d : moveReach(f, s.id) + T.hw * T.sc - 12; if (dist <= d) done = true; else if (age > 1.8) { end(0.4); return false; } else inp.mx = dir; break; }
      case 'far': if (dist >= s.d || age > 0.7 || f.x * -dir > b.W - 90) done = true; else inp.mx = -dir; break;
      case 'wait': if (first && s.tele === 'grab') { b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: '#ff3a3a', f: f.id }); b.emit({ k: 'text', s: '!', en: '!', x: f.x, y: f.y - f.hh * f.sc - 36, c: '#ff4a4a' }); b.emit({ k: 'sfx', s: 'counter' }); }
        if (first && s.tele === 'skill') { b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: K.c, f: f.id }); b.emit({ k: 'sfx', s: 'aura' }); }
        if (s.glint && R() < dt * 24) b.emit({ k: 'chg', f: f.id, x: f.x, y: f.y - 80, c: K.c });
        done = age >= s.t; break;
      case 'rest': done = age >= s.t; break;
      case 'mix': if (!s.id) { const g = T.st === 'block' && R() < 0.35 + 0.5 * aiProfile(f).k; s.id = g ? (T.crouch ? s.oh : s.lo) : R() < 0.5 ? s.oh : s.lo; } // nhìn thế đỡ của người chơi mà chọn (trùm khôn đọc nhiều hơn)
        if (S.go && f.st === 'atk' && f.mv && f.mv.id === s.id && f.t < f.mv.a0 && f.mv.lunge > 0 && dist < (f.hw + T.hw) * f.sc + 40) f.mv.lunge = 0; // đã sát người: ghìm bước lao (không lướt xuyên qua người chơi)
      // falls through
      case 'mv': case 'hvy':
        if (!S.go) { if (ready) { if (s.k !== 'hvy') { inp.atk = true; inp.dmv = s.id; } else { inp.hvy = true; inp.hvyH = true; } S.go = 1; } else if (age > 1) done = true; break; }
        if (f.st === 'atk' && f.mv) { S.go = 2; if (s.k === 'hvy' && f.mv.chgOk && (f.chgT || 0) < s.hold) { inp.hvyH = true;
            // gồng mà vẫn rê bước theo: lăn lùi sớm không thoát được, phải lăn đúng lúc nhát bổ rơi xuống (hoặc đỡ khi chưa gồng đầy)
            if (f.ground && dist > moveReach(f, f.mv.id) * 0.75 && f.t >= f.mv.a0 * 0.55) { f.face = dir; f.vx = dir * 300; } } }
        else if (S.go === 2 || age > 0.25) done = true; break;
      case 'sp':
        if (!S.go) { if (ready && f.ground && f.landT <= 0.04) { inp.hvy = true; inp.dmv = s.id; f.face = dir; S.go = 1; } else if (age > 1) done = true; break; }
        if (f.st === 'atk' && f.mv) S.go = 2; else if (S.go === 2 || age > 0.25) done = true; break;
      case 'grab':
        if (!S.go) { if (ready) { S.go = 1; f.mv = { id: 'grab', ...MOVES.lungeAtk, dur: 1.15, a0: 0.42, a1: 0.54, can: 1.15, lunge: 240, grab: 1, hitIds: new Set(b.f.map((q) => q.id)), tick: 0 }; setSt(f, 'atk'); f.face = dir; b.emit({ k: 'swing', f: f.id, w: f.w.id, mv: 'lungeAtk' }); b.emit({ k: 'sfx', s: 'whoosh' }); } else if (age > 1) done = true; break; }
        if (f.st === 'atk' && f.mv && f.mv.grab) { const m = f.mv; if (dist < 70 * f.sc || sgn(dx) !== f.face) m.lunge = 0; if (!m.got && f.t >= m.a0 && f.t <= m.a1 + 0.02 && T.inv <= 0 && T.st !== 'dodge' && !T.dead && Math.abs(T.y - f.y) < 70 && over(hitbox(f, m), hurtbox(T))) { m.got = 1; bossGrab(b, f, T, K); } }
        else if (f.st !== 'atk') done = true; break;
      case 'leap':
        if (!S.go) { if (ready && f.ground) { S.go = 1; S.vx = clamp(dx / 0.5, -900, 900); if (Math.abs(S.vx) < 220) S.vx = dir * 220; f.vy = -945; f.jg = 1; f.vx = S.vx; f.ground = false; setSt(f, 'air');
            b.marks.push({ k: 'leap', x: clamp(T.x, -b.W + 60, b.W - 60), t: 0.55, w: 230 * f.sc, c: K.c }); b.emit({ k: 'jump', x: f.x, y: f.y }); b.emit({ k: 'sfx', s: 'jump' }); } else if (age > 1) done = true; break; }
        if (S.go === 1) { if (f.ground && age > 0.15) { done = true; break; } f.vx = S.vx; if ((f.vy > -140 && Math.abs(T.x - f.x) < 110) || f.vy > 220) { inp.hvy = true; S.go = 2; } break; }
        if (f.ground && f.st !== 'atk' && age > 0.1) done = true; else if (age > 2.5) done = true; break;
      case 'nova':
        if (!S.go) { if (ready) { S.go = 1; const x = f.x; b.marks.push({ k: 'nova', x, t: s.t, w: s.r * 2, c: K.c }); b.emit({ k: 'aura', x, y: f.y - 70, c: K.c, f: f.id }); b.emit({ k: 'sfx', s: 'cast' });
            bossCast(b, f, K, s.t, s.kind === 'quake' ? 'quake' : 'aura', () => { const cx = f.x; b.emit({ k: 'wave', x: cx, y: f.y - 70, r: s.r, c: K.c, kind: s.kind }); b.emit({ k: 'shake', v: 11 }); b.emit({ k: 'sfx', s: s.kind === 'quake' ? 'slam' : s.kind === 'frost' ? 'frost' : 'flash' });
              for (const o of b.enemies(f)) { const d = o.x - cx; if (Math.abs(d) > s.r || Math.abs(o.y - f.y) > (s.ground ? 24 : 220) || (s.ground && !o.ground)) continue;
                hit(b, f, o, { dmg: BASE_DMG * s.dmg * power(f), kb: [sgn(d || 1) * 380, -420], stun: 0.6, from: cx, unblock: true, big: true, down: true, c: K.c, burn: s.kind === 'quake' ? 2 : 0, burnDps: 14, slow: s.kind === 'frost' ? 2 : 0 }); } }); } else if (age > 1) done = true; break; }
        done = f.st !== 'cast'; break;
      case 'sk': { const id = f.skills[s.i], Sk = SKILL[id];
        if (!Sk) { done = true; break; }
        if (first && s.free) { f.cd[id] = 0; f.en = Math.max(f.en, Sk.cost); }
        if (!S.go) { if (ready) { if (!s.free && !skillUseful(b, f, id, T, dist, R)) { done = true; break; } inp.s[s.i] = true; S.go = 1; } else if (age > 1) done = true; break; }
        if (f.st === 'cast' || f.st === 'chan') S.go = 2; else if (S.go === 2 || age > 0.25) done = true; break; }
      case 'aim':
        if (first) b.marks.push({ k: 'aim', x: clamp(T.x, -b.W + 40, b.W - 40), t: s.t, w: 70, c: K.c });
        if (age < s.t) { if (R() < dt * 16) b.emit({ k: 'chg', f: f.id, x: f.x + f.face * 40, y: f.y - 90, c: K.c }); break; }
        if (f.fireCd <= 0 && f.ammo > 0 && f.reload <= 0 && f.st !== 'atk' && f.st !== 'cast' && f.st !== 'chan') { inp.atk = true; done = true; } else if (age > s.t + 1.6) done = true; break;
      case 'trans':
        if (first) { bossCast(b, f, K, 1.15, 'aura', () => { b.emit({ k: 'wave', x: f.x, y: f.y - 70, r: 300, c: K.c, kind: 'flash' }); b.emit({ k: 'shake', v: 12 }); b.emit({ k: 'sfx', s: 'wave' });
            for (const o of b.enemies(f)) if (Math.abs(o.x - f.x) < 300 && Math.abs(o.y - f.y) < 200) hit(b, f, o, { dmg: BASE_DMG * 0.5 * power(f), kb: [sgn(o.x - f.x || 1) * 620, -320], stun: 0.45, from: f.x, unblock: true, c: K.c, big: true }); });
          f.inv = Math.max(f.inv, 1.3); f.stun = 0; if (s.t) { const tx = { k: 'text', s: s.t[0], en: s.t[1], x: 0, y: -330, c: K.c, screen: 1 }; b.emit(tx); b.later.push({ t: 0.95, fn: () => b.emit({ ...tx }) }); } b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: K.c, f: f.id }); b.emit({ k: 'sfx', s: 'aura' }); b.emit({ k: 'shake', v: 8 }); }
        done = f.st !== 'cast' && age > 0.1; break;
    }
    if (!done) break;
    S.i++; S.t0 = b.t; S.init = false; S.go = 0; if (S.i >= S.seq.length) end(ph.gap * (0.7 + R() * 0.6));
  }
  return true;
}

// ----- Máy dùng đòn riêng theo nhóm vũ khí (cùng phím như người chơi: inp.dmv + inp.hvy, xem specialMove) -----
// túm (tay không) · đâm thốc (dao găm) · đâm giữ khoảng (giáo) · bổ phá thủ (vũ khí nặng) · húc khiên gạt đòn (khiên) · bạt đao (đao: gồng đầy rồi thả)
function aiSp(f, inp, id) {
  const m = MOVES[id]; if (!m || m.sp !== weaponClass(f.w) || !f.ground || f.beast || f.atkLock > 0 || f.landT > 0.04 || f.st === 'atk') return false;
  if (id === 'iai') { f.ai.plan = 'charge'; f.ai.planT = (MOVES[f.w.heavy] ? MOVES[f.w.heavy].a[0] / f.w.spd * 0.6 : 0.1) + 0.95; inp.hvy = true; inp.hvyH = true; inp.mx = 0; return true; }
  inp.dmv = id; inp.hvy = true; inp.atk = false; f.ai.sps = (f.ai.sps || 0) + 1; return true;
}
// tầm thực của bạt đao (lướt suốt khung chém)
const iaiReach = (f) => moveReach(f, 'iai') + 640 * 1.6 * (MOVES.iai.a[1] - MOVES.iai.a[0]) / (f.w.spd || 1);
// độ thạo đòn riêng theo cấp + tính cách: cấp 1–3 gần như không dùng, cấp 7+ dùng đúng lúc
function spSkill(P) { if (P.spc != null) return P.spc; let s = clamp((P.k - 0.2) * 1.7, 0, 0.92); if (P.pers === 'trick') s *= 1.15; else if (P.pers === 'aggr') s *= 1.05; else if (P.pers === 'bal') s *= 0.95; return (P.spc = Math.min(0.95, s)); }

// ----- Tầm đòn, trộn đòn, ném, dậy, canh đòn lúc đối thủ vừa dậy (hệ đòn cao/giữa/thấp + phím đá) -----
// đọc tầm đòn: thấy đòn đủ lâu (P.read) thì chọn đỡ đứng / ngồi đỡ (cấp thấp hay đoán sai); chưa kịp thấy thì đỡ theo thói quen đối thủ (cấp cao mới nhớ)
function aiRead(b, f, T, P) {
  const ai = f.ai, m = T.mv, R = b.rand;
  if (T.st === 'atk' && m && !m.dive) {
    if (m !== ai.hMv) { ai.hMv = m; ai.lowR = (ai.lowR || 0) * 0.82 + (m.lvl === 'low' ? 0.18 : 0); ai.ohR = (ai.ohR || 0) * 0.82 + (m.oh && T.ground ? 0.18 : 0); }
    const hb = ai.hb, xm = hb && hb.exC > 0 && hb.ex === famOf(T, m) ? hb.exC : 0; // đã “bắt bài” kiểu đòn này: nhìn ra sớm hơn, ít đoán sai
    if (m !== ai.gMv && T.t >= P.read * (1 - 0.5 * xm)) { ai.gMv = m; const err = R() < P.gErr * (1 - 0.7 * xm);
      if (m.lvl === 'low') ai.gLow = !err; else if (m.oh) ai.gLow = err; else if (m.lvl === 'high' && !err && R() < 0.4) ai.gLow = true; }
  } else if (ai.gMv !== 0 && T.st !== 'atk') { ai.gMv = 0; const hb = ai.hb, xl = hb && hb.exC > 0 ? (hb.ex === 'low' ? hb.exC : hb.ex === 'oh' ? -hb.exC : 0) : 0;
    ai.gLow = R() < clamp(0.28 + ((ai.lowR || 0) - (ai.ohR || 0)) * 2.4 * (0.3 + P.k) + xl * 0.6, 0.06, 0.94); }
}
const throwD = (f, T) => (f.hw + T.hw) * f.sc + 34; // tầm ném (xem tryThrow)
// áp sát ném (như người chơi: tới + đánh sát người, chỉ lần bấm mới)
function aiThrow(b, f, T) {
  if (f.w.kind === 'gun' || f.beast || !f.ground || !free(f) || f.st === 'block' || f.atkLock > 0 || f.chainT > 0 || f.landT > 0.04 || Math.abs(T.x - f.x) > throwD(f, T) - 4) return false;
  if (!tryThrow(b, f, sgn(T.x - f.x) || f.face)) return false; f.ai.plan = null; f.ai.thrN = (f.ai.thrN || 0) + 1; return true;
}
// ra một đòn cụ thể (đòn chân bấm ĐÁ, đòn vũ khí bấm ĐÁNH – cùng cổng thu đòn như người chơi)
function aiDo(inp, id) { inp.dmv = id; if (MOVES[id] && MOVES[id].leg) { inp.kick = true; inp.atk = false; } else { inp.atk = true; inp.kick = false; } inp.mx = 0; return true; }
const ohMove = (f) => { const o = moveSet(f.w).atk.fwd; return f.w.kind !== 'gun' && MOVES[o] && MOVES[o].oh ? o : null; };
const upMove = (f) => f.w.kind === 'gun' ? 'riseKick' : moveSet(f.w).atk.up;
// chọn đòn trong tràng đánh: đối thủ đứng đỡ → đòn thấp · ngồi đỡ → bổ trên / nhảy bổ / ném · xen đòn đá · đánh-đánh-đá kết chuỗi. true = đã bấm
function aiMix(b, f, T, P, dist, dir, busy) {
  const ai = f.ai, inp = f.in, R = b.rand, k = P.k, S = moveSet(f.w), gun = f.w.kind === 'gun';
  if (f.beast || !f.ground) return false;
  if ((busy || f.chainT > 0) && f.chain >= 2 && S.kick.fin && R() < P.fin * (T.st === 'block' ? 0.45 : 1)) { inp.kick = true; inp.atk = false; inp.mx = 0; inp.dmv = null; return true; }
  if (busy) { if (!gun && R() < P.kick * 0.3) { inp.kick = true; inp.atk = false; inp.mx = 0; return true; } return false; } // giữa chuỗi chỉ nối đòn chuỗi / đá
  const blk = T.st === 'block', low = isLow(T), turt = ai.turt || 0, tt = clamp((turt - 0.3) * 2, 0, 1), see = R() < Math.max(0.3 + 0.62 * k, tt * 0.9), tr = throwD(f, T);
  let pl = P.low * (0.55 + turt * 1.4), po = P.ohm * 0.55, pt = 0; // tt: đối thủ rùa lộ liễu – cấp thấp cũng nhận ra
  if (blk && see) { if (low) { pl = 0.03; po = Math.max(0.42 + 0.42 * k, 0.6 * tt); pt = Math.max(P.thr, 0.6 * tt); } else { pl = Math.max(0.4 + 0.42 * k, 0.62 * tt); po = 0.04; pt = Math.max(P.thr * 0.75, 0.6 * tt); } }
  else if (T.st === 'idle' && dist < tr + 10) pt = P.thr * 0.3;
  if (pt && !gun && !T.boss && !T.beast && !T.clone && dist < tr + 70 && T.ground && R() < pt) { if (aiThrow(b, f, T)) return true; if (dist >= tr - 4) { ai.plan = 'thr'; ai.planT = 0.45; inp.mx = dir; return true; } }
  const r = R();
  const inR = (id) => dist < moveReach(f, id) + T.hw * T.sc - 8; // đòn thấp tầm ngắn: phải bước vào đúng tầm, quét hụt là bị phản
  if (r < pl) { const id = gun || R() < 0.2 + (blk ? 0.15 + tt * 0.35 : 0) ? 'lowKick' : S.atk.down; if (inR(id)) return aiDo(inp, id); inp.mx = dir; ai.t = Math.min(ai.t, 0.06); return true; } // quét chân ngã: kẻ rùa không phản được
  if (r < pl + po) { const o = ohMove(f); if (o && inR(o)) return aiDo(inp, o);
    if (dist < 230 && T.ground && T.st !== 'atk') { inp.jump = true; inp.mx = dir; ai.plan = 'jin'; ai.planT = 0.8; return true; } } // không có đòn bổ trên: nhảy bổ (đòn trên không là đòn bổ)
  if (r < pl + po + P.kick * (blk ? 0.3 : 1)) { const q = R(); if (blk && q < 0.5) return aiDo(inp, 'pushKick'); // vào thế đỡ: chỉ đá đẩy (đẩy xa, khó phản)
    if (q < 0.18 && dist < moveReach(f, 'pushKick') + T.hw * T.sc - 10) return aiDo(inp, 'pushKick');
    if (q < 0.3 && !low) return aiDo(inp, 'spinKick');
    if (low || f.kc % 2 === 1) return aiDo(inp, low ? 'lowKick' : 'fKick');
    inp.kick = true; inp.atk = false; inp.mx = 0; return true; }
  return false;
}
// tự dậy: lăn (bất tử, thoát khỏi kẻ đứng chờ) hoặc bật dậy nhanh; cấp thấp nằm dậy chậm như cũ
function aiWake(b, f, T, P, dir) {
  const ai = f.ai, inp = f.in, R = b.rand; inp.block = false; inp.mx = 0; inp.atk = inp.kick = inp.hvy = false;
  if (!ai.wk) { ai.wk = 1; const r = R(), near = Math.abs(T.x - f.x) < 260; ai.wkO = r < P.wake * (near ? 0.55 : 0.15) ? 'roll' : r < P.wake ? 'rise' : null; ai.wkT = 0.23 + R() * 0.28 * (1 - P.k);
    const wall = f.x * -dir > b.W - 200; ai.wkD = wall || R() < (P.pers === 'trick' ? 0.4 : 0.15) ? dir : -dir; }
  if (ai.wkO && f.t >= ai.wkT) { if (ai.wkO === 'roll') { inp.dodge = true; inp.mx = ai.wkD; } else inp.jump = true; ai.wkO = null; }
}
// canh đòn lúc đối thủ vừa dậy: đứng đúng tầm, ra đòn sao cho khung trúng chạm đúng lúc hết bất tử (đòn thấp / bổ trên / ném / đỡ chờ)
function aiOki(b, f, T, P, dist, dir) { // (thói quen dậy của đối thủ: ai.hb.wkR/wkQ/wkS)
  const ai = f.ai, inp = f.in, R = b.rand, k = P.k;
  const waking = T.ground && !T.dead && (T.st === 'down' || T.st === 'getup' || (T.st === 'dodge' && T.wakeRoll) || (ai.ok && T.inv > 0 && T.st !== 'atk' && T.st !== 'hit'));
  if (!waking) { ai.ok = null; return false; }
  if (f.w.kind === 'gun' || f.beast || T.beast || f.fly) return false;
  if (!ai.ok) { if (R() > P.oki) { ai.ok = { done: 1 }; return false; }
    // đối thủ quen lăn khi dậy: đừng vung vào khoảng bất tử, đứng chờ bắt lăn (aiRollCatch)
    const hb = ai.hb; if (hb && T.st === 'down' && R() < hb.wkR * k * 1.3) { ai.ok = { done: 1 }; return false; }
    const S = moveSet(f.w), r = R(), oh = ohMove(f), cr = T.crouch;
    ai.ok = { id: r < 0.34 ? S.atk.down : r < 0.52 && oh ? oh : r < 0.62 ? 'lowKick' : r < 0.74 && !T.boss ? 'thr' : r < 0.84 ? 'blk' : nextId(f), err: (R() - 0.35) * 0.2 * (1 - k) }; void cr; }
  const o = ai.ok; if (o.done) return false;
  const thr = o.id === 'thr', blk = o.id === 'blk', id = thr || blk ? nextId(f) : o.id, M = MOVES[id] || MOVES.slash;
  const a0 = M.a[0] / ((M.leg ? moveSet(f.w).kspd : f.w.spd) || 1), rch = moveReach(f, id) + T.hw * T.sc, D = thr ? throwD(f, T) - 14 : rch - 22;
  inp.block = false; inp.mx = dist > D + 8 ? dir : dist < D - 36 ? -dir * 0.6 : 0;
  if (T.st === 'down' || !f.ground || !canAct(f) || f.atkLock > 0) return true;
  if (blk) { o.done = 1; ai.plan = 'block'; ai.planT = T.inv + 0.2 + R() * 0.15; inp.block = true; inp.mx = 0; return true; }
  if (thr) { if (T.inv <= 0 && T.st !== 'getup' && T.st !== 'dodge') { o.done = 1; if (!aiThrow(b, f, T)) { ai.plan = 'thr'; ai.planT = 0.35; } } return true; }
  if (T.inv <= a0 + 0.03 + o.err && dist < rch) { o.done = 1; if (f.st === 'atk' && !M.leg) inp.atk = true; else aiDo(inp, id); ai.str = 1 + Math.floor(R() * 2); return true; }
  return true;
}
// ----- Combo thật (hit-confirm): thấy nhát chuỗi trúng (trễ theo phản xạ) mới chọn đòn kết có trong bảng nối AI_LINK (data.js) -----
// hất tung → bật theo chém trên không · quét ngã → canh đòn lúc dậy · đá kết / đòn nặng lấy sát thương · chuỗi tiếp. Cấp thấp không xác nhận trúng (đánh theo tràng định sẵn, hay rớt combo)
function aiCombo(b, f, T, P) {
  const ai = f.ai, inp = f.in, R = b.rand, k = P.k, m = f.mv;
  if (f.st !== 'atk' || !m || f.beast || f.w.kind === 'gun' || !f.ground || m === ai.cmbM || !m.hitIds.has(T.id)) return false;
  if (b.t - (T.hitT || 0) < 0.21 - 0.15 * k) return false;
  ai.cmbM = m; if (T.st !== 'hit' || T.dead || !T.ground || R() > P.combo) return false;
  const L = AI_LINK[f.w.tpl || f.w.base || f.w.id], N = m.btn === 'atk' && m.dir === 'n' ? Math.min(2, f.chain) : 0; if (!L || !N) return false;
  const big = T.boss || T.beast || T.hh * T.sc > H * 1.3, lowHp = T.hp < T.maxHp * 0.2, pers = P.pers; let tot = 0; const opts = [];
  for (const tk of L.split(' ')) { if (+tk[0] !== N) continue; const x = tk.slice(1); let w;
    if (x === 'ua' || x === 'uk') { if (big) continue; w = 0.5 + P.jug * 1.4 + (pers === 'trick' ? 0.4 : 0) + (L.includes('J' + (N + 1) + x) ? 0.5 : -0.3); }
    else if (x === 'a') w = 0.9 + (pers === 'aggr' ? 0.4 : 0); else if (x === 'k') w = N >= 2 ? 0.7 + P.fin : 0.5; else if (x === 'dk') w = 0.3 + P.oki * 0.7 + (pers === 'trick' ? 0.3 : 0);
    else if (x === 'da') w = 0.3; else w = 0.45 + (pers === 'aggr' ? 0.3 : 0) + (lowHp ? 0.6 : 0);
    if (w > 0) { opts.push([x, w]); tot += w; } }
  if (!opts.length) return false; let r = R() * tot, i = 0; while (i < opts.length - 1 && r > opts[i][1]) { r -= opts[i][1]; i++; } const x = opts[i][0];
  ai.str = 0; ai.afterStr = false; ai.cmb = b.t; ai.cmbN = (ai.cmbN || 0) + 1; inp.dmv = null; inp.mx = 0; inp.atk = inp.kick = inp.hvy = false;
  if (x === 'a') inp.atk = true; else if (x === 'k') inp.kick = true; else if (x === 'h') { inp.hvy = true; ai.lk = 'H'; }
  else { const S = moveSet(f.w), id = x === 'ua' ? S.atk.up : x === 'uk' ? 'riseKick' : x === 'da' ? S.atk.down : 'lowKick'; ai.lk = id; aiDo(inp, id); if (x === 'ua' || x === 'uk') ai.cmbJ = 1; }
  return true;
}
// ----- Đọc thói quen đối thủ (như người chơi giỏi “đọc vị”): hay nhảy vào · hay lăn né · hay ném · cách dậy (lăn / bật dậy / nằm) -----
// đếm có suy giảm (quên dần ~25 s); máy cấp thấp hầu như không dùng (hệ số 0,2 + 0,8·k khi dùng)
function aiHabit(b, f, T, dt) {
  const ai = f.ai, h = ai.hb || (ai.hb = { jmp: 0, roll: 0, thr: 0, wkR: 0.3, wkQ: 0.3, wkS: 0.4, pst: T.st, pair: false, dT: 0, airT: 0, pm: null });
  const dec = Math.exp(-dt / 25); h.jmp *= dec; h.roll *= dec; h.thr *= dec;
  const air = !T.ground && T.jg > 1 && !T.fly; if (air) h.airT += dt; else h.airT = 0;
  if (air && !h.pair && Math.abs(T.x - f.x) < 420) h.jmp += 1; h.pair = air;
  if (T.st === 'dodge' && h.pst !== 'dodge') { h.dg = (h.dg || 0) + 1; if (!T.wakeRoll) h.roll += 1; }
  if (T.st === 'atk' && T.mv && T.mv !== h.pm && (T.mv.id === 'throw' || T.mv.id === 'grabMiss' || T.mv.id === 'grabT')) { h.pm = T.mv; h.thr += 1; }
  if (T.st === 'down') h.dT = T.t;
  else if (h.pst === 'down' && !T.dead) { const w = T.st === 'dodge' ? 0 : T.st === 'getup' && h.dT < 0.6 ? 1 : 2; h.wkR = h.wkR * 0.65 + (w === 0 ? 0.35 : 0); h.wkQ = h.wkQ * 0.65 + (w === 1 ? 0.35 : 0); h.wkS = h.wkS * 0.65 + (w === 2 ? 0.35 : 0); }
  // thói quen ra đòn (như người “bắt bài”): đếm theo nhóm đòn mở màn – thấp / bổ trên / nặng / đá / giữa / nhảy vào / ném – và khoảng cách hay ra đòn
  if (T.st === 'atk' && T.mv && T.mv !== h.hm) { const m = T.mv; h.hm = m; if (h.pst !== 'atk') { const fm = famOf(T, m), F = h.fam || (h.fam = {}), D = h.fd || (h.fd = {}), V = h.fv || (h.fv = {}), d = Math.abs(T.x - f.x), hv = m.btn === 'hvy' || m.big || m.hv ? 1 : 0;
      for (const q in F) F[q] *= 0.8; F[fm] = (F[fm] || 0) + 1; D[fm] = D[fm] == null ? d : D[fm] * 0.6 + d * 0.4; V[fm] = V[fm] == null ? hv : V[fm] * 0.6 + hv * 0.4; } }
  if (h.fam) { let best = null, bv = 0, tot = 0; for (const q in h.fam) { h.fam[q] *= Math.exp(-dt / 22); tot += h.fam[q]; if (h.fam[q] > bv) { bv = h.fam[q]; best = q; } }
    const P = aiProfile(f); h.ex = best; h.exC = clamp((bv / Math.max(0.01, tot) - 0.42) * 2.2, 0, 1) * clamp((bv - 1.4) / 1.8, 0, 1) * (0.1 + 0.9 * P.k) * Math.min(1.6, P.hab || 1); h.exD = h.fd[best]; h.exH = h.fv[best] > 0.5;
    // lần đầu “bắt bài” rõ (cấp khá trở lên): buông một câu cho người chơi biết mình đã bị đọc vị – đổi lối đánh đi
    const tl = h.told || (h.told = {}); if (h.exC > 0.55 && P.k > 0.3 && !tl[best] && !f.dead && f.st !== 'hit' && f.st !== 'down') { tl[best] = 1; b.emit({ k: 'text', s: 'ĐÃ BẮT BÀI!', en: 'I SEE YOUR HABIT!', x: f.x, y: f.y - f.hh * f.sc - 44, c: '#e8d9a8' }); } }
  h.pst = T.st; return h;
}
// nhóm đòn để đọc thói quen: nhảy vào · ném · thấp · bổ trên · nặng · đá · giữa/cao
const famOf = (T, m) => !T.ground || m.dive ? 'air' : m.id === 'throw' || m.id === 'grabMiss' ? 'thr' : m.lvl === 'low' ? 'low' : m.oh ? 'oh' : m.btn === 'hvy' ? 'hvy' : m.leg ? 'kick' : 'mid';
// đáp thói quen: đối thủ cứ lặp một kiểu mở màn ở một khoảng cách → đứng sẵn ở đó với câu trả lời của người đã “bắt bài”
// thấp: ngồi đỡ sẵn / nhảy qua bổ xuống / lùi cho quét hụt · bổ trên, giữa, đá: đứng đỡ sẵn / lùi cho hụt rồi phạt · nặng: chọc nhanh trước khi kịp vung · ném: đánh trước
function aiExpect(b, f, T, P, h, dist, dir, myR) {
  const ai = f.ai, inp = f.in, R = b.rand, c = h.exC || 0, ex = h.ex;
  if (c < 0.25 || !ex || f.beast || f.w.kind === 'gun' || !f.ground || !free(f) || !T.ground || T.st === 'atk' || T.st === 'hit' || T.st === 'down' || T.st === 'getup') return false;
  const d0 = h.exD || 120; if (dist > d0 + 70 || dist < d0 - 90 || (ai.exT && b.t - ai.exT < 0.9 - 0.4 * P.k)) return false;
  ai.exT = b.t; if (R() > c * (0.55 + 0.35 * P.k)) return false;
  const wall = f.x * -dir > b.W - 170, r = R(); ai.exN = (ai.exN || 0) + 1;
  if (ex === 'air') { ai.plan = 'aaw'; ai.planT = 0.3 + R() * 0.25; ai.str = 0; inp.mx = dist < d0 - 40 ? -dir : 0; return true; } // quen nhảy vào từ tầm này: đứng chờ, đừng vung đòn đất – nhảy là đánh chặn
  const hold = (low, t) => { ai.plan = 'block'; ai.planT = t; ai.gLow = low; ai.str = 0; inp.block = true; inp.crouch = low; inp.mx = 0; return true; };
  const back = () => { if (wall) return hold(ex === 'low', 0.4 + R() * 0.2); if (f.stepCd <= 0 && R() < 0.6) { inp.step = -dir; inp.mx = 0; } else { ai.plan = 'away'; ai.planT = 0.22 + R() * 0.12; inp.mx = -dir; } ai.punishAt = b.t; return true; };
  if (ex === 'low') { if (r < 0.3 && dist < 210 && P.k > 0.35) { inp.jump = true; inp.mx = dir; ai.plan = 'jin'; ai.planT = 0.8; return true; } return r < 0.65 ? hold(true, 0.45 + R() * 0.3) : back(); }
  if (h.exH || ex === 'hvy') { if (dist < myR - 4 && r < 0.45) { inp.atk = true; inp.mx = 0; ai.str = 1; return true; } return r < 0.6 || f.guard < 60 ? back() : hold(ex === 'low', 0.35 + R() * 0.2); } // đòn nặng: đừng đỡ hoài (vỡ thủ) – chọc trước hoặc lùi cho hụt
  if (ex === 'thr') { if (dist < myR && r < 0.6) { inp.atk = true; inp.mx = 0; ai.str = 1; return true; } return back(); }
  return r < 0.5 && f.guard > 45 ? hold(false, 0.4 + R() * 0.25) : back();
}
const habJ = (h) => clamp((h.jmp - 0.6) / 2.4, 0, 1), habR = (h) => clamp((h.roll - 0.6) / 2.4, 0, 1);
// chống nhảy: thấy đối thủ rời đất (trễ theo phản xạ; quen bị nhảy vào thì canh sẵn, nhìn ra sớm hơn) → đòn hất lên / lùi nửa bước rồi đánh lúc tiếp đất / đứng đỡ (đòn trên không là đòn bổ: phải đứng đỡ)
function aiAntiAir(b, f, T, P, h, dist, dir) {
  const ai = f.ai, inp = f.in, R = b.rand, k = P.k, jh = Math.min(1, habJ(h) * (0.2 + 0.8 * k) * (P.hab || 1)), gun = f.w.kind === 'gun';
  if (ai.plan === 'aa') { // canh khung: ra đòn hất sao cho khung trúng gặp đúng chỗ đối thủ rơi tới
    if (T.ground || T.st === 'hit' || T.dead || ai.planT <= 0 || !f.ground) { ai.plan = null; return false; }
    inp.mx = 0; inp.block = false; inp.crouch = false;
    const id = upMove(f), M = MOVES[id], a0 = M.a[0] / ((M.leg ? moveSet(f.w).kspd : f.w.spd) || 1), px = T.x + T.vx * a0, py = T.y + T.vy * a0 + 0.6 * GRAV * JUMP_G * a0 * a0;
    if (canAct(f) && f.st !== 'atk' && Math.abs(px - f.x) < moveReach(f, id) + T.hw * T.sc - 6 && py > -195 * f.sc && py < f.y - 18) { aiDo(inp, id); ai.plan = null; ai.aaN = (ai.aaN || 0) + 1; return true; }
    if ((dist < 75 && T.y > f.y - 80) || (T.st === 'atk' && T.mv && T.t >= T.mv.a0 - 0.05 && dist < 150 && f.st !== 'atk')) { ai.plan = 'block'; ai.planT = 0.35; inp.block = true; ai.gLow = false; return true; } // quá trễ: đứng đỡ (đòn trên không là đòn bổ)
    return true; }
  if (T.ground || T.fly || !f.ground || f.beast || T.st === 'hit' || !(T.jg > 1) || h.airT < P.react * 0.75 * (1 - 0.4 * jh) || !free(f) || ai.aaJ === h.jmp) return false;
  const toward = T.vx * dir < -60 || dist < 120; if (!toward && dist > 160) return false;
  ai.aaJ = h.jmp; // mỗi cú nhảy chỉ quyết một lần
  if (R() > P.aa * (1 + jh * 0.8) + jh * 0.12) return false; // không kịp nhìn ra / không để ý
  const tLand = Math.max(0.05, (T.vy + Math.sqrt(Math.max(0, T.vy * T.vy - 2 * GRAV * JUMP_G * T.y))) / (GRAV * JUMP_G)), lx = T.x + T.vx * tLand, ld = Math.abs(lx - f.x), wall = f.x * -dir > b.W - 170;
  const r = R();
  // đòn hất lên chặn trên không (giáo / gậy dài chống nhảy tốt nhất)
  if (ld < 210 && r < 0.62 + 0.2 * k + (weaponClass(f.w) === 'spear' ? 0.15 : 0)) { ai.plan = 'aa'; ai.planT = tLand + 0.1; return aiAntiAir(b, f, T, P, h, dist, dir); }
  // lùi nửa bước cho cú bổ hụt, rồi trừng phạt lúc tiếp đất (cấp cao)
  if (ld < 160 && !gun && !wall && k > 0.45 && r < 0.85) { ai.plan = 'away'; ai.planT = Math.min(0.3, tLand + 0.05); inp.mx = -dir; ai.punishAt = b.t + tLand; return true; }
  if (ld < 170 && f.guard > 25) { ai.plan = 'block'; ai.planT = tLand + 0.2; inp.block = true; inp.crouch = false; ai.gLow = false; inp.mx = 0; return true; }
  if (ld < 280 && k > 0.3) { inp.mx = sgn(lx - f.x); ai.t = Math.min(ai.t, 0.05); return true; } // còn xa: đón chỗ rơi
  return false;
}
// bắt lăn: đối thủ lăn/lướt (bất tử) → không vung vào khoảng bất tử, đứng chờ ở tầm rồi ra đòn đúng lúc hết bất tử (cấp cao, nhất là khi đối thủ quen lăn)
function aiRollCatch(b, f, T, P, h, dist, dir) {
  const ai = f.ai, inp = f.in, R = b.rand, k = P.k;
  if (ai.plan !== 'rcatch') { if (T.st !== 'dodge' || !T.ground || !f.ground || f.beast || f.w.kind === 'gun' || !free(f) || ai.rcM === h.dg || k < 0.3) return false;
    ai.rcM = h.dg; if (R() > (0.15 + 0.7 * Math.min(1, habR(h) * (P.hab || 1)) + (T.wakeRoll ? 0.25 : 0)) * (k - 0.2) * 1.4) return false; ai.plan = 'rcatch'; ai.planT = 0.7; }
  const id = nextId(f), M = MOVES[id] || MOVES.slash, a0 = M.a[0] / (f.w.spd || 1), rch = moveReach(f, id) + T.hw * T.sc;
  if (ai.planT <= 0 || T.dead || T.st === 'hit' || T.st === 'down' || !T.ground) { ai.plan = null; return false; }
  inp.block = false; inp.crouch = false; inp.mx = dist > rch - 16 ? dir : dist < rch - 60 ? -dir * 0.6 : 0;
  const left = T.st === 'dodge' ? Math.max(T.inv, 0.3 - T.t) : T.inv;
  if (canAct(f) && f.st !== 'atk' && left <= a0 + 0.02 && dist < rch) { ai.plan = null; inp.mx = 0; inp.atk = true; ai.str = 1 + (R() < k ? 1 : 0); ai.rcN = (ai.rcN || 0) + 1; }
  return true;
}
// phạt đòn vung hụt (footsies thật): thấy đối thủ vung vào khoảng không thì lao vào trong lúc nó thu đòn – đã canh sẵn (đang nhử / vừa lùi né) thì nhanh hơn
// chỉ ra đòn kịp chạm trước khi đối thủ thu đòn xong (đòn tại chỗ hoặc lao tới đâm); cấp thấp hiếm khi và chậm
function aiWhiffPun(b, f, T, P, dist, dir) {
  const ai = f.ai, inp = f.in, m = T.mv, R = b.rand;
  if (T.st !== 'atk' || !m || !m.whiff || m === ai.wpM || f.beast || f.w.kind === 'gun' || !f.ground || !free(f) || f.atkLock > 0 || !T.ground || (ai.plan && ai.plan !== 'block' && ai.plan !== 'bwalk' && ai.plan !== 'bait' && ai.plan !== 'away' && ai.plan !== 'aaw')) return false;
  const primed = ai.plan === 'bait' || ai.plan === 'away' || (ai.punishAt && b.t - ai.punishAt < 0.7), seen = T.t - m.a1;
  if (seen < P.react * (primed ? 0.4 : 0.65)) return false; ai.wpM = m;
  if (R() > P.punish * (0.3 + 0.7 * P.k) + (primed ? 0.15 * P.k : 0)) return false;
  const rem = (m.can || m.dur) - T.t + (ai.press > 3.2 ? 0 : 0.08), id = nextId(f), a0 = (MOVES[id] || MOVES.slash).a[0] / f.w.spd, TW = T.hw * T.sc;
  if (dist < moveReach(f, id) + TW - 4 && a0 < rem) { ai.plan = null; ai.punishAt = 0; inp.block = false; inp.crouch = false; inp.mx = 0; inp.atk = true; ai.str = 1 + (R() < P.k ? 1 : 0); ai.wpN = (ai.wpN || 0) + 1; return true; }
  const la0 = MOVES.lungeAtk.a[0] / f.w.spd; if (dist < moveReach(f, 'lungeAtk') + TW - 12 && la0 < rem) { ai.plan = null; ai.punishAt = 0; inp.block = false; inp.crouch = false; inp.mx = dir; inp.dmv = 'lungeAtk'; inp.atk = true; ai.wpN = (ai.wpN || 0) + 1; return true; }
  return false;
}
export function aiThink(b, f, dt) {
  const K = f.boss && !f.clone ? BOSS_KIT[f.name] : null; if (K && bossThink(b, f, dt, K)) return; // trùm có bộ đòn riêng
  const ai = f.ai, inp = f.in, T = b.nearestEnemy(f); inp.atkH = false; inp.down = false; inp.crouch = false; inp.up = false;
  if (!T) { inp.mx = 0; inp.block = false; inp.hvyH = false; return; }
  const P = aiProfile(f), k = P.k, lv = f.lv, dx = T.x - f.x, dist = Math.abs(dx), dir = sgn(dx), gun = f.w.kind === 'gun', reach = f.w.reach * f.sc * (f.fx.titan ? 1.5 : 1) + 24, R = b.rand;
  ai.t -= dt; ai.planT -= dt; ai.turt = (ai.turt || 0) + ((T.st === 'block' ? 1 : 0) - (ai.turt || 0)) * Math.min(1, dt / 3); // đối thủ hay rùa?
  if (!f.beast) aiRead(b, f, T, P); const hb = aiHabit(b, f, T, dt);
  if (aiCombo(b, f, T, P) || (ai.cmb && b.t - ai.cmb < 0.25 && f.st === 'atk')) return; // đang nối combo: không chen lệnh khác
  // nhớ bị phản đòn: vừa ra đòn (đang thu / vừa thu xong ≤ 0,35 s) mà trúng đòn → ai.pun tăng, quên dần sau ~14 s
  { const inAtk = f.st === 'atk'; if (ai.wasAtk && !inAtk) ai.atkEnd = b.t;
    if (f.st === 'hit' && !ai.wasHitL && !(f.clashT > b.t - 0.05) && (ai.wasAtk || (ai.atkEnd && b.t - ai.atkEnd < 0.35))) ai.pun = (ai.pun || 0) + 1;
    ai.wasHitL = f.st === 'hit'; ai.wasAtk = inAtk; ai.pun = (ai.pun || 0) * Math.exp(-dt / 14); }
  if (f.st === 'down' && !f.beast) { aiWake(b, f, T, P, dir); return; } ai.wk = 0;
  // đếm nhịp tấn công của đối thủ (~ số đòn trong 2 giây gần nhất): bị dồn ép liên tục thì máy khôn sẽ thủ nhiều hơn và phản đòn
  if (T.st === 'atk' && T.mv && T.mv !== ai.lastTm) { ai.lastTm = T.mv; ai.press = (ai.press || 0) + 1; }
  ai.press = (ai.press || 0) * Math.exp(-dt / 2); const press = clamp((ai.press - 2) / 4, 0, 1) * (0.35 + 0.55 * k);
  // trùm: dưới nửa máu thì nổi giận – dồn ép hơn, nghĩ nhanh hơn
  if (f.boss && !ai.ph2 && !ai.bs && f.hp < f.maxHp * 0.5 && !f.dead) { ai.ph2 = true; P.aggr += 0.2; P.think *= 0.8; P.mix = Math.min(1, P.mix + 0.1); b.emit({ k: 'text', s: 'NỔI GIẬN!', en: 'ENRAGED!', x: f.x, y: f.y - f.hh * f.sc - 40, c: '#ff5a5a' }); b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: f.col, f: f.id }); b.emit({ k: 'sfx', s: 'aura' }); }
  // Nộ Hồn: cấp cao dùng để thoát combo, cấp thấp dùng bừa
  if (f.rage >= 100 && !f.beast && lv >= 3) { if (f.st === 'hit' && f.combo >= 2 && R() < dt * 8 * k) inp.rage = true; else if (dist < 520 && f.st !== 'hit' && R() < dt * (0.4 + lv * 0.12) * (k > 0.6 ? 0.5 : 1)) inp.rage = true; }
  // đang trúng đòn: giữ thủ sẵn (đỡ theo tầm đoán) để vừa hết choáng là đỡ được đòn nối – cấp cao mới làm đều
  // (bị bắt nhịp: vừa hết choáng đã trúng tiếp → lần sau giữ thủ nhiều hơn – ai.trap nhớ rồi quên dần)
  ai.trap = (ai.trap || 0) * Math.exp(-dt / 8); if (f.st === 'hit' && ai.hsEnd != null && b.t - ai.hsEnd < 0.25 && ai.hsT !== f.combo) ai.trap += 1; if (f.st !== 'hit' && ai.wasHit) ai.hsEnd = b.t; ai.wasHit = f.st === 'hit';
  // tâm lý: vừa ăn trọn một combo → cấp thấp cay cú lao vào bừa (dễ bị phạt), cấp cao bình tĩnh lùi một nhịp “làm lại từ đầu”
  if (f.st === 'hit') ai.cTk = Math.max(ai.cTk || 0, f.combo); else if (ai.cTk) { if (ai.cTk >= 3 && !f.beast) { ai.tilt = Math.min(2, (ai.tilt || 0) + ai.cTk / 4);
      if (f.ground && T.st !== 'down' && R() < P.k * 0.8 && f.x * -dir < b.W - 170) { ai.plan = 'away'; ai.planT = 0.18 + R() * 0.2; ai.str = 0; } } ai.cTk = 0; }
  ai.tilt = (ai.tilt || 0) * Math.exp(-dt / 3.5);
  if (f.st === 'hit' && !f.beast && f.ground) { if (ai.hsT !== f.combo) { ai.hsT = f.combo; ai.hsG = R() < 0.18 + 0.72 * k + clamp(((ai.turt || 0) - 0.3) * 2, 0, 1) * 0.5 + Math.min(0.45, ai.trap * 0.15); ai.hsL = R() < 0.85 * Math.pow(1 - k, 4); }
    // cấp thấp lóng ngóng: hết choáng mới cuống cuồng giơ thủ (trễ một nhịp) – không “gạt đòn” giữa tràng đánh như cao thủ
    if (ai.hsG && ai.hsL && f.stun - f.t < 0.2) { inp.block = false; inp.mx = 0; ai.plan = null; ai.t = Math.max(ai.t, 0.1 + R() * 0.15); return; }
    if (ai.hsG && f.guard > 20) { inp.block = true; inp.crouch = !!ai.gLow; inp.mx = 0; ai.plan = 'block'; ai.planT = 0.16 + R() * 0.12; ai.str = 0; return; } }
  // vừa gạt được đòn (đối thủ choáng ~0,7 s): bỏ thế thủ, phạt ngay bằng đòn nặng / tràng đánh – cấp thấp hay ngẩn ra bỏ lỡ
  if (T.st === 'hit' && T.parried && !f.beast && f.ground && T.t >= P.react * 0.45 && ai.pzT !== b.t - T.t) { const key = b.t - T.t;
    if (Math.abs((ai.pzT || 0) - key) > 0.05) { ai.pzT = key; ai.pzGo = R() < 0.25 + 0.72 * P.k; }
    if (ai.pzGo && canAct(f) && f.st !== 'atk' && !(f.atkLock > 0)) { const myR0 = moveReach(f, nextId(f)) + T.hw * T.sc; ai.plan = null; inp.block = false; inp.crouch = false;
      if (dist < myR0 - 4) { ai.pzGo = false; ai.pzN = (ai.pzN || 0) + 1; inp.mx = 0; if (P.k > 0.45 && T.stun - T.t > 0.35 && R() < 0.45) inp.hvy = true; else { inp.atk = true; ai.str = 2 + (R() < P.k ? 1 : 0); } return; }
      inp.mx = dir; return; } }
  if (aiWhiffPun(b, f, T, P, dist, dir)) return;
  // đòn tụ lực: giữ nút nặng tới khi hết kế hoạch; đối thủ lao vào đánh thì nhả sớm
  if (ai.plan === 'charge') { const tm = T.mv; if (ai.planT > 0 && !(f.st !== 'atk' && f.t > 0.25) && !(T.st === 'atk' && tm && T.t >= P.react && T.t < tm.a0 && dist < threatReach(T, f) && k > 0.4)) { inp.hvyH = true; inp.mx = 0; return; } inp.hvyH = false; ai.plan = null; }
  inp.hvyH = false;
  // nhử đòn: vừa vung đòn nặng thì bấm đỡ huỷ đòn – đối thủ chen vào phản sẽ đâm vào thế đỡ (gạt đòn), đối thủ giơ thủ thì mất nhịp
  if (ai.plan === 'feint') { if (f.st === 'atk' && f.mv && f.mv.btn === 'hvy') { if (f.t >= f.mv.a0 * ai.fK) { inp.block = true; inp.mx = 0; ai.plan = 'block'; ai.planT = 0.2 + R() * 0.18; ai.str = 0; } return; } if (f.st !== 'atk' && ai.planT > 0) return; ai.plan = null; }
  // canh gạt: chờ tới sát khung trúng của đòn nặng rồi mới giơ thủ (đỡ đúng lúc = gạt đòn)
  if (ai.plan === 'parry') { const tm = T.mv; if (ai.planT > 0 && T.st === 'atk' && tm && T.t < tm.a1) { if (T.t >= tm.a0 - 0.1) { ai.plan = 'block'; ai.planT = tm.a1 - T.t + 0.08; inp.block = true; } inp.mx = 0; return; } ai.plan = null; }
  // khiên: giơ thủ chờ nhát đánh tới, húc khiên đúng lúc để gạt rồi phá thủ (lệch nhịp thì vẫn đang đỡ)
  if (ai.plan === 'shb') { const tm = T.mv; if (ai.planT > 0 && !T.dead && T.st !== 'down') { inp.mx = 0; inp.block = true; inp.crouch = !!ai.gLow;
      if (T.st === 'atk' && tm && !tm.dive && !tm.grab && T.t < tm.a0 && tm.a0 - T.t <= ai.shbTh) { ai.plan = null; inp.block = false; if (!aiSp(f, inp, 'shBash')) inp.block = true; } return; }
    ai.plan = null; }
  if (ai.plan === 'block' || ai.plan === 'bwalk') {
    // đang giơ thủ mà thấy đòn phá thủ đang tới (đòn nặng / tụ lực): người khôn không đứng đỡ cho vỡ thủ – lăn/lùi ra rồi phạt lúc nó thu đòn
    { const tm = T.mv; if (T.st === 'atk' && tm && tm !== ai.gbM && !tm.dive && T.t < tm.a0 && T.t >= P.react * (0.9 - 0.4 * P.k) && f.ground && !gun) { ai.gbM = tm;
        if ((tm.full || guardHit(f, T, tm) > f.guard - 4) && R() < 0.15 + 0.8 * P.k) { const wall = f.x * -dir > b.W - 160; ai.gbN = (ai.gbN || 0) + 1;
          if (f.dodgeCd <= 0 && !wall) { inp.dodge = true; inp.mx = -dir; } else if (f.stepCd <= 0 && !wall) { inp.step = -dir; inp.mx = 0; } else if (tm.a0 - T.t > 0.12 && dist < reach) { inp.atk = true; inp.mx = 0; ai.plan = null; return; } else { inp.dodge = f.dodgeCd <= 0; inp.mx = dir; }
          ai.plan = null; ai.punishAt = b.t; inp.block = false; return; } } }
    // vừa đỡ được đòn → trừng phạt lúc đối thủ thu đòn
    const tm = T.mv;
    if (ai.blk && b.t - ai.blk < 0.25 && !ai.blkUsed && T.st === 'atk' && tm && T.t > tm.a1 && dist < moveReach(f, nextId(f)) + T.hw * T.sc + 10 && !gun) { ai.blkUsed = true; if (R() < P.punish + press * 0.3) { ai.plan = null; inp.block = false; ai.t = 0; inp.mx = 0; inp.atk = true; if (k > 0.5 && R() < 0.3 && T.ground && T.st !== 'block') inp.hvy = true; return; } }
    if (ai.blk && b.t - ai.blk > 0.25) ai.blkUsed = false;
    // rùa lâu, thanh thủ sắp cạn: ngừng đỡ
    if (ai.planT <= 0 && press > 0.2 && (T.st === 'atk' || T.chainT > 0) && dist < threatReach(T, f) + 20 && f.guard > 30 && R() < press * (1.2 + P.k)) ai.planT = 0.12; // đối thủ còn dồn: giữ thủ tiếp
    inp.block = ai.planT > 0 && !(f.guard < 18 && k > 0.4); inp.mx = ai.plan === 'bwalk' && dist > reach * 0.8 ? dir : 0;
    if (inp.block) { inp.crouch = !!ai.gLow && (inp.mx === 0 || (T.st === 'atk' && ai.gMv === T.mv)); if (inp.crouch) inp.mx = 0; return; } ai.plan = null; ai.t = Math.min(ai.t, P.think * 0.3); // hạ thủ xong nghĩ ngay bước kế (không đứng ngẩn trước mặt đối thủ)
  }
  if (ai.plan === 'away' && ai.planT > 0) { inp.mx = -dir; return; }
  // nhử đánh hụt: nhích vào mép tầm rồi rút ra; đối thủ vung hụt thì bỏ kế hoạch để trừng phạt ngay lúc nó thu đòn
  if (ai.plan === 'bait') { const tm2 = T.mv; if (T.st === 'atk' && tm2 && T.t > tm2.a1) { ai.plan = null; ai.t = 0; ai.punishAt = b.t; } else if (ai.planT > 0) { inp.mx = dir; inp.block = false; return; } else if ((ai.bOut -= dt) > 0) { inp.mx = -dir; ai.punishAt = b.t; return; } else ai.plan = null; }
  // ngồi né đòn cao (đòn lướt qua đầu) rồi trừng phạt lúc đối thủ thu đòn
  if (ai.plan === 'duck') { if (ai.planT > 0 && f.ground) { inp.crouch = true; inp.block = false; inp.mx = 0; return; } ai.plan = null; }
  // áp sát ném: đi tới sát người rồi ném; đối thủ ra đòn thì thôi
  if (ai.plan === 'thr') { if (ai.planT > 0 && T.ground && T.st !== 'atk' && T.st !== 'down' && free(f)) { inp.mx = dir; inp.block = false; aiThrow(b, f, T); return; } ai.plan = null; }
  // nhảy bổ (đòn trên không là đòn bổ, ngồi đỡ không chặn được) / nhảy qua đòn quét rồi bổ xuống
  if (ai.plan === 'jin') { if (ai.planT > 0 && !(f.ground && f.st !== 'air' && ai.planT < 0.6)) { if (!f.ground && f.airAtk < 1 && dist < reach * 1.05 && f.vy > -260 && canAct(f)) { inp.atk = true; ai.plan = null; } inp.mx = dist > 40 ? dir : 0; return; } ai.plan = null; }
  // tung hứng: đòn hất trúng → bật theo chém trên không (giới hạn tung hứng ở hit())
  if (f.st === 'atk' && f.mv && f.mv.launch && f.mv !== ai.jMv && f.mv.hitIds.has(T.id) && !T.ground && !T.boss) { ai.jMv = f.mv; if (ai.cmbJ || R() < P.jug) { ai.cmbJ = 0; ai.plan = 'jug'; ai.planT = 1.1; ai.jr = 0; } }
  if (ai.plan === 'jug') { if (ai.planT > 0 && !T.ground && (T.st === 'hit' || T.st === 'air') && !T.dead) { inp.mx = Math.abs(dx) > 24 ? dir : 0; inp.block = false;
      if (!f.ground && canAct(f) && f.airAtk < 3 && dist < reach + 10 && Math.abs(T.y - f.y) < 150) inp.atk = true;
      else if (f.ground && canAct(f) && T.y < f.y - 70 && dist < reach + 30) { if (!ai.jr && (T.jug || 0) < 2 && T.vy > 0) { ai.jr = 1; aiDo(inp, upMove(f)); inp.mx = 0; } else if (f.st !== 'atk') { inp.jump = true; inp.mx = dir; } }
      return; } ai.plan = null; }
  if (!f.beast && (aiRollCatch(b, f, T, P, hb, dist, dir) || aiAntiAir(b, f, T, P, hb, dist, dir))) return;
  if (ai.plan === 'aaw') { if (ai.planT > 0 && T.ground && T.st !== 'atk' && free(f)) { inp.mx = 0; inp.block = false; return; } ai.plan = null; }
  // học từ bị phản đòn (như người): bị vài lần thì sau mỗi tràng đánh tự giơ thủ chờ nhát phản của đối thủ (theo dõi ở đầu aiThink)
  if (ai.atkEnd && ai.atkEnd !== ai.cauD && b.t - ai.atkEnd < 0.06 && !f.beast && f.ground && free(f) && f.st !== 'block' && f.w.kind !== 'gun') { ai.cauD = ai.atkEnd;
    if (dist < threatReach(T, f) + 30 && T.st !== 'hit' && T.st !== 'down' && R() < clamp(ai.pun * 0.3, 0, 0.85) * (0.45 + 0.6 * k)) { ai.plan = 'block'; ai.planT = 0.26 + R() * 0.2; ai.str = 0; inp.block = true; inp.crouch = !!ai.gLow; inp.mx = 0; return; } }
  // đòn vừa bị đỡ: thu đòn xong thì giơ thủ ngay (đối thủ sắp phản đòn) – đỡ theo tầm đoán; rùa lộ liễu thì gần như chắc chắn
  if (ai.blocked && b.t - ai.blocked < 0.9 && ai.bg !== ai.blocked && free(f) && f.ground && !f.beast && f.st !== 'block' && f.w.kind !== 'gun') { ai.bg = ai.blocked;
    if (R() < 0.2 + 0.6 * k + clamp(((ai.turt || 0) - 0.3) * 2, 0, 1) * 0.45) { ai.plan = 'block'; ai.planT = 0.28 + R() * 0.22; ai.str = 0; inp.block = true; inp.crouch = !!ai.gLow; inp.mx = 0; return; } }
  if (aiOki(b, f, T, P, dist, dir)) return;
  // quái “đánh rồi chạy”: nhát vừa trúng là huỷ thu đòn, lùi ra ngay
  if (P.arch === 'run' && f.st === 'atk' && f.mv && f.mv.hitIds.size && f.mv !== ai.hrM && f.t >= f.mv.a1 && f.ground) { ai.hrM = f.mv; inp.cancel = true; inp.mx = -dir; ai.plan = 'away'; ai.planT = 0.25 + R() * 0.2; ai.str = 0; ai.hrL = 1; return; }
  // đọc nhịp: đối thủ vung liên tục (bấm loạn) → canh giơ thủ đúng lúc nhát kế vừa bắt đầu để gạt đòn (mỗi nhát chỉ quyết một lần)
  { const m = T.mv; if (k > 0.25 && !gun && free(f) && f.ground && !f.beast && press > 0.3 && T.st === 'atk' && m && !m.dive && T.t > m.a1 && m !== ai.rhy && dist < threatReach(T, f) + 40 && (m.can || m.dur) - T.t < 0.06) {
    ai.rhy = m; if (weaponClass(f.w) === 'shield' && R() < spSkill(P) * 0.7) { ai.plan = 'shb'; ai.planT = 0.4; ai.shbTh = MOVES.shBash.parryW / f.w.spd * clamp(0.55 + (1 - k) * (R() - 0.5) * 1.4, 0.1, 1.4); inp.block = true; inp.mx = 0; return; }
    if (R() < press * (0.45 + k * 0.85)) { ai.plan = 'block'; ai.planT = 0.25; inp.block = true; inp.mx = 0; return; } } }
  if (ai.t > 0) { if (gun && ai.fire && T.st !== 'down') inp.atkH = true; return; }
  // nhịp nghĩ không đều như người: phần lớn nhanh gọn, thỉnh thoảng khựng lại "đọc" đối thủ lâu hơn (trung bình không đổi)
  ai.t = P.think * (R() < 0.1 ? 1.5 + R() * 0.8 : 0.6 + R() * 0.6); ai.fire = false; inp.block = false; inp.dmv = null;

  // cấp thấp: thỉnh thoảng lơ đễnh đứng yên
  if (R() < P.idle) { inp.mx = 0; return; }
  // ---- nhận biết đe doạ (đã trễ theo phản xạ) ----
  const tm = T.mv, tGun = T.w.kind === 'gun', tR = threatReach(T, f);
  const tAge = T.st === 'atk' && tm ? T.t + (tm.chgOk ? T.chgT || 0 : 0) : 0;
  if (tm !== ai.rjM) { ai.rjM = tm; ai.rj = (0.8 + R() * 0.45) * (tm && hb.exC > 0 && hb.ex === famOf(T, tm) ? 1 - 0.5 * hb.exC : 1); } // phản xạ mỗi nhát mỗi khác (lúc nhanh lúc chậm), không đều như máy
  const atkSeen = T.st === 'atk' && tm && !tm.dive && tm.id !== 'throw' && T.t < tm.a1 && tAge >= P.react * (ai.rj || 1) && dist < moveReach(T, tm.id) + f.hw * f.sc + 40;
  const castSeen = (T.st === 'cast' || T.st === 'chan') && T.t >= P.react * 0.8 && dist < 500;
  let shot = null; for (const p of b.p) if (p.team !== f.team && !p.noHit && ((p.vx || 0) * (f.x - p.x) > 0 || p.anchor) && Math.abs(p.x - f.x) < (p.len !== undefined ? 1500 : 300) && Math.abs(p.y - (f.y - 80)) < 110) { if (p._sa == null) p._sa = b.t; if (b.t - p._sa >= P.react * 0.6) { shot = p; break; } } // đạn mới bay ra: cần thời gian nhìn thấy (cấp thấp chậm)
  const myId = nextId(f), myR = (gun ? reach : moveReach(f, myId)) + T.hw * T.sc, myA0 = gun ? 0.1 : MOVES[myId].a[0] / f.w.spd;
  if (aiExpect(b, f, T, P, hb, dist, dir, myR)) return; // đã bắt bài: đứng sẵn câu trả lời
  // cấp rất cao: đòn bị đỡ hoặc đối thủ phản công lúc mình đang thu đòn → huỷ thu đòn, lùi ra
  if (k > 0.8 && f.st === 'atk' && f.mv && !f.mv.dive && f.t >= f.mv.a1 && f.ground && ((ai.blocked && b.t - ai.blocked < 0.3) || atkSeen) && R() < (k - 0.7) * 2.5) { ai.blocked = 0; inp.cancel = true; inp.mx = -dir; ai.plan = 'away'; ai.planT = 0.15 + R() * 0.1; return; }
  // mỗi đòn / mỗi viên đạn chỉ “quyết” phản ứng một lần (không tung xúc xắc mỗi khung)
  const threatKey = atkSeen ? tm : castSeen ? T.skillId + ':' + Math.floor(T.castT * 100) + T.st : shot;
  if (threatKey && threatKey !== ai.lastThreat && free(f)) {
    ai.lastThreat = threatKey;
    if (R() < P.def + (shot && !atkSeen ? 0.05 : 0)) {
      const kk = R();
      // bom / lựu đạn nổ diện rộng: nhảy lên dễ bị nổ hất ngã – lăn xuyên qua (bất tử ngắn) áp sát, hoặc giơ thủ
      if (shot && !atkSeen && shot.boom && !shot.sk && f.ground) { if (f.dodgeCd <= 0) { inp.dodge = true; inp.mx = dir; } else if (f.guard > 30 && !gun) { ai.plan = 'block'; ai.planT = 0.35; inp.block = true; inp.mx = 0; } else { inp.jump = true; inp.mx = dir; } return; }
      if (shot && !atkSeen && (shot.k === 'beam' || shot.k === 'omega' || shot.boom || kk < 0.4) && f.ground) { inp.jump = true; inp.mx = dir; return; }
      if (!gun && shot && !atkSeen && tGun && dist > reach && f.guard > 35 && f.ground && kk < 0.75) { ai.plan = 'bwalk'; ai.planT = 0.5 + R() * 0.5; inp.block = true; return; }
      if (atkSeen && f.ground && T.ground) {
        // tầm đòn: ngồi né đòn cao rồi phản đòn · nhảy qua / bước lùi tránh đòn quét ngã (đỡ thấp nếu không kịp)
        if (tm.lvl === 'high' && T.t < tm.a1 && R() < P.duck) { ai.plan = 'duck'; ai.planT = Math.max(0.06, tm.a1 - T.t) + 0.05; inp.crouch = true; inp.block = false; inp.mx = 0; ai.punishAt = b.t; return; }
        if (tm.lvl === 'low' && tm.down && tm.a0 - T.t > 0.06 && R() < P.hop) { const wall = f.x * -dir > b.W - 170;
          if (!gun && (wall || R() < 0.5) && dist < 200) { inp.jump = true; inp.mx = dir; ai.plan = 'jin'; ai.planT = 0.8; return; }
          if (f.stepCd <= 0 && !wall) { inp.step = -dir; inp.mx = 0; ai.punishAt = b.t; return; } }
      }
      if (atkSeen && !gun) {
        const charging = tm.full || (tm.chgOk && (T.chgT || 0) > 0.25), left = tm.a0 - T.t;
        const armored = ((tm.id === 'smash' || tm.id === 'slam') && T.w.wt >= 0.6) || T.boss || T.fx.titan || T.fx.rage; // đòn có giáp: đừng chen ngang
        // đòn riêng theo vũ khí để đáp đòn (cấp cao mới dùng thạo): húc khiên gạt · giật lùi đâm thốc · lùi đâm giữ khoảng · bước lướt ra ngoài tầm rồi trừng phạt
        const spc = spSkill(P), wc = weaponClass(f.w);
        if (!charging && wc && f.ground && f.landT <= 0 && !tm.grab && spc > 0) {
          if (wc === 'shield' && left > 0.05 && R() < spc * (P.pers === 'def' ? 0.9 : 0.65)) { ai.plan = 'shb'; ai.planT = left + 0.15; ai.shbTh = MOVES.shBash.parryW / f.w.spd * clamp(0.55 + (1 - k) * (R() - 0.5) * 1.4, 0.1, 1.4); inp.block = true; inp.mx = 0; return; }
          if (wc === 'dagger' && !armored && dist < myR + 10 && left > 0.05 && left < 0.24 && R() < spc * 0.55 && aiSp(f, inp, 'backstab')) return;
          if (wc === 'spear' && !armored && dist < moveReach(f, 'poke') + T.hw * T.sc - 10 && left > MOVES.poke.a[0] / f.w.spd + 0.03 && R() < spc * 0.5 && aiSp(f, inp, 'poke')) return;
          if (f.stepCd <= 0 && dist > tR - 80 && left > 0.08 && !(f.x * -dir > b.W - 170) && R() < spc * (P.pers === 'trick' ? 0.5 : 0.3)) { inp.step = -dir; inp.mx = 0; ai.punishAt = b.t; return; }
        }
        // va kiếm chủ động: cầm vũ khí đà lớn hơn hẳn thì chém thẳng vào lưỡi đối thủ cho hai lưỡi gặp nhau → gạt văng (đòn mình đi tiếp)
        if (!charging && bladeMv(T, tm)) { const myM = MOVES[myId]; if (myM && bladeMv(f, myM) && myA0 >= tm.a0 * 0.62 - T.t && myA0 <= tm.a1 - T.t - 0.02 && dist < myR + 10 && swingMomentum(f, myM) > swingMomentum(T, tm) * 1.9 && R() < (0.2 + 0.5 * k) * (P.clash || 1)) { inp.atk = true; inp.mx = 0; ai.clashTry = (ai.clashTry || 0) + 1; return; } }
        // đối thủ tụ lực (sắp ra đòn xuyên đỡ): cắt ngang bằng đòn nhanh hoặc lùi né
        if (charging) { if (dist < myR && !armored && k > 0.35 && R() < 0.4 + k * 0.5) { inp.atk = true; inp.mx = 0; return; } if (f.dodgeCd <= 0) { inp.dodge = true; inp.mx = -dir; return; } }
        // đòn chậm, mình nhanh hơn và trong tầm: chen ngang (phản đòn)
        else if (left > myA0 + 0.05 && dist < myR && !armored && R() < P.punish * (P.pers === 'aggr' ? 0.6 : 0.35)) { inp.atk = true; inp.mx = 0; return; }
        // gạt đòn nặng đúng lúc
        else if (left > 0.12 && R() < P.parry + (hb.ex === famOf(T, tm) ? hb.exC * 0.35 * P.k : 0)) { ai.plan = 'parry'; ai.planT = left + 0.2; inp.mx = 0; return; }
        // đòn quá nặng, đỡ là vỡ thủ: lùi né thay vì đỡ (cấp cao mới tính được)
        const hv = tm.id === 'smash' || tm.id === 'uppercut' || tm.id === 'slam', gEst = (BASE_DMG * T.w.dmg * (MOVES[tm.id] || tm).dmg * power(T) * 0.5 * (hv ? 2.6 : 1) + 6) * (1 - (f.w.block || 0) * 0.6);
        if (gEst > f.guard - 5 && R() < 0.3 + 0.7 * k) { if (f.dodgeCd <= 0 && !(f.x * -dir > b.W - 160)) { inp.dodge = true; inp.mx = -dir; ai.punishAt = b.t; } else { ai.plan = 'away'; ai.planT = 0.25; inp.mx = -dir; } return; }
        // láu cá: lướt lùi cho đối thủ chém hụt rồi phản công
        if (R() < P.dodge * 0.5 && f.dodgeCd <= 0 && f.ground && !(f.x * -dir > b.W - 160)) { inp.dodge = true; inp.mx = -dir; ai.punishAt = b.t; return; }
      }
      // nhìn ra quá muộn (đòn sắp chạm): cấp thấp giật mình đứng khựng chứ không “gạt đòn” hoàn hảo như máy
      if (atkSeen && tm.a0 - T.t < 0.15 && R() < 0.8 * Math.pow(1 - k, 4)) { inp.mx = 0; ai.t = Math.max(ai.t, 0.12); return; }
      if (atkSeen && !gun && f.ground && (tm.full || guardHit(f, T, tm) > f.guard - 4) && R() < 0.15 + 0.8 * k) { if (f.dodgeCd <= 0 && !(f.x * -dir > b.W - 160)) { inp.dodge = true; inp.mx = -dir; } else { ai.plan = 'away'; ai.planT = 0.25; inp.mx = -dir; } ai.punishAt = b.t; return; }
      if (f.guard > 25 && f.ground) { ai.plan = 'block'; ai.planT = (atkSeen ? Math.max(0.1, tm.a1 - T.t) + 0.08 : 0.22) + R() * 0.2; inp.block = true; inp.mx = 0; return; }
      if (f.dodgeCd <= 0) { inp.dodge = true; inp.mx = R() < 0.5 + k * 0.3 ? -dir : dir; return; }
    }
  }
  // ---- chiêu (kể cả huỷ đòn bằng chiêu khi đòn vừa trúng) ----
  if (f.skills.length && !ai.bs) { // trùm có bộ đòn riêng chỉ tung chiêu qua đòn đặc trưng (luôn có báo trước)
    const confirm = f.st === 'atk' && f.mv && f.mv.hitIds.size && b.t - (T.hitT || 0) >= 0.2 - 0.12 * k && R() < 0.15 + k * 0.5; // xác nhận trúng rồi mới huỷ đòn bằng chiêu
    if ((canAct(f) && R() < 0.05 + lv * 0.022 * (ai.ph2 ? 1.5 : 1)) || confirm) { const i = pickSkill(b, f, T, dist, R); if (i >= 0) { inp.s[i] = true; return; } }
  }
  // ---- đối thủ ngã / đứng dậy: canh đánh đúng lúc hết bất tử ----
  if (T.st === 'down' || T.st === 'getup') {
    if (gun) { inp.mx = dist < 300 ? -dir : 0; return; }
    const D = myR * 0.8; inp.mx = dist > D + 20 ? dir : dist < D - 40 ? -dir * 0.8 : 0;
    if (T.st === 'getup' && T.inv <= myA0 + 0.04 && dist < myR && R() < P.punish) { inp.mx = 0; if (R() < 0.25 * k) { ai.plan = 'block'; ai.planT = 0.3; inp.block = true; } else inp.atk = true; }
    return;
  }
  if (gun) {
    const Pp = f.w.fire.p, want = Pp === 'pellet' || Pp === 'flame' ? 210 : Pp === 'zap' ? 300 : 380;
    if (dist < 150 && R() < 0.12 + lv * 0.012) { inp.hvy = true; return; }
    if (dist < 120 && f.ground && R() < P.kick * 0.6) { const q = R(); aiDo(inp, q < 0.4 ? 'pushKick' : q < 0.4 + P.low ? 'lowKick' : 'fKick'); return; } // súng bị áp sát: đá đẩy ra / quét chân
    inp.mx = dist < want - 80 ? -dir * (R() < 0.8 ? 1 : 0) : dist > want + 160 ? dir : 0;
    if (Math.abs(T.y - f.y) < 120 || R() < 0.3) { ai.fire = true; inp.atk = true; inp.atkH = true; }
    if (T.y < f.y - 120 && f.ground && R() < 0.4) inp.jump = true;
    if (f.x * -dir > b.W - 140 && dist < 260) { inp.jump = true; inp.mx = dir; }
    return;
  }
  // ---- đối thủ cầm súng: áp sát ----
  if (tGun && T.reload > 0.3 && dist > reach) { inp.mx = dir; if (f.dodgeCd <= 0 && f.ground && R() < 0.5) inp.dodge = true; return; }
  if (dist > reach * 0.9 && dist < 700 && tGun && f.dodgeCd <= 0 && f.ground && R() < 0.12 + lv * 0.03) { inp.dodge = true; inp.mx = dir; return; }
  // ---- trên không ----
  if (!T.ground && !T.fly && f.ground && T.y > -260 && dist < reach * 1.6 && (T.st === 'hit' || k > 0.55) && R() < 0.15 + k * 0.4) { inp.jump = true; inp.mx = dir; if (T.st === 'hit') inp.atk = R() < k; return; }
  if (T.fly && T.y < f.y - 110 && f.ground && dist < reach * 1.5 && R() < 0.5) { inp.jump = true; inp.atk = true; return; }
  if (!f.ground && !f.fly && T.ground && !T.fly) { const spc = spSkill(P); // trên không: bổ chéo / bổ nhào (vũ khí nặng) / lao thẳng xuống
    if (Math.abs(dx) < 70 && T.y - f.y > 90 && R() < spc * 0.35) { inp.down = true; inp.hvy = true; return; }
    if (dist < reach * 1.35 && dist > reach * 0.4 && f.vy > -160 && R() < spc * 0.45) { inp.hvy = true; return; } }
  if (!f.ground && dist < reach * 1.1 && R() < 0.5) { inp.atk = true; return; }
  if (T.y < f.y - 100 && f.ground && dist < 400 && R() < 0.6) { inp.jump = true; inp.mx = dir; return; }

  const hA0 = MOVES[f.w.heavy] ? MOVES[f.w.heavy].a[0] / f.w.spd * 0.6 : 0.1; // thời điểm bắt đầu gồng của đòn nặng
  const lungeR = moveReach(f, 'lungeAtk') + T.hw * T.sc, throwR = Math.max(80, f.w.reach * 0.7) * f.sc;
  const cornered = f.x * -dir > b.W - 170, pinned = T.x * dir > b.W - 200;
  // láu cá: nhảy qua đầu đối thủ để đổi bên (nhất là khi bị dồn góc)
  if (P.sig === 'trickster' && f.ground && dist < 150 && T.ground && T.st !== 'hit' && R() < 0.06 + (cornered ? 0.3 : 0)) { inp.jump = true; inp.mx = dir; return; }
  // nhịp trận theo tính cách: dẫn máu thì kẻ thủ / cân bằng kiên nhẫn chờ sơ hở · thua máu thì kẻ hung hăng / láu cá liều hơn · cấp thấp sắp thua thì hoảng, vung bừa
  const lead = f.hp / f.maxHp - T.hp / T.maxHp, pers = P.pers, mood = (lead > 0.2 && (pers === 'def' || pers === 'bal') ? -0.3 * (lead - 0.1) * (0.4 + P.k) : 0) + (lead < -0.2 && (pers === 'aggr' || pers === 'trick') ? 0.35 * (-lead - 0.1) : 0)
    + (f.hp < f.maxHp * 0.25 && P.k < 0.35 ? 0.3 * (0.35 - P.k) / 0.35 : 0) + (ai.tilt || 0) * 0.25 * Math.max(0, 1 - 1.6 * P.k);
  let aggr = P.aggr + mood + (pinned ? 0.15 : 0) + (T.guard < 35 ? 0.1 : 0) + (f.fx.rage || f.fx.aura || f.fx.gold ? 0.2 : 0) + (tGun ? 0.6 : 0) - (f.hp < f.maxHp * 0.3 && P.pers === 'def' ? 0.1 : 0);
  // đối thủ đang trúng đòn: nối combo
  if (T.st === 'hit' && dist < myR + 20) { inp.mx = dist > myR - 10 ? dir : 0; if (R() < 0.5 + k * 0.5) {
      // nối combo: đánh-đánh-đá kết chuỗi · đòn hất tung để tung hứng · đòn nặng
      if (f.ground && (f.st === 'atk' || f.chainT > 0) && f.chain >= 2 && !f.beast && R() < P.fin) { inp.kick = true; inp.dmv = null; inp.mx = 0; }
      else if (f.ground && T.ground && !T.boss && f.st !== 'atk' && !f.beast && R() < P.jug * 0.45) aiDo(inp, upMove(f));
      else if (f.ground && T.ground && R() < 0.16 + 0.12 * k) inp.hvy = true; else inp.atk = true; } return; }
  // đối thủ vừa tiếp đất nặng (khựng chân) / vừa bước lướt vào: ra đòn ngay
  if (T.ground && T.landT > 0.03 && T.st !== 'atk' && dist < myR && R() < P.punish) { inp.atk = true; inp.mx = 0; return; }
  if (ai.stepIn && b.t - ai.stepIn < 0.4 && free(f) && dist < myR + 6) { ai.stepIn = 0; inp.mx = 0; if (weaponClass(f.w) === 'fist' && T.st === 'block' && aiSp(f, inp, 'grab')) return; inp.atk = true; ai.str = Math.max(ai.str || 0, 1 + Math.floor(R() * 2)); return; }
  // đối thủ đánh hụt / đang thu đòn: trừng phạt
  const whiff = T.st === 'atk' && tm && T.t > tm.a1 && tm.dur - T.t > myA0 * 0.8 && T.t - tm.a1 >= P.react * 0.6;
  if ((whiff || (ai.punishAt && b.t - ai.punishAt < 0.6 && T.st === 'atk' && tm && T.t > tm.a1)) && R() < P.punish) { ai.punishAt = 0;
    // đòn riêng trừng phạt: túm lúc thu đòn · bổ phá thủ nếu còn kịp · đâm thốc · đâm giữ khoảng
    { const wc = weaponClass(f.w), spc = spSkill(P), TW = T.hw * T.sc, rem = (tm ? tm.dur : 0) - T.t;
      if (wc && T.ground && R() < spc * 0.45) {
        if (wc === 'fist' && dist < moveReach(f, 'grab') + TW - 8 && aiSp(f, inp, 'grab')) return;
        if (wc === 'heavy' && rem > MOVES.crush.a[0] / f.w.spd + 0.05 && dist > throwR && dist < moveReach(f, 'crush') + TW - 8 && aiSp(f, inp, 'crush')) return;
        if (wc === 'dagger' && dist < myR + 15 && aiSp(f, inp, 'backstab')) return;
        if (wc === 'spear' && dist < moveReach(f, 'poke') + TW - 10 && R() < 0.5 && aiSp(f, inp, 'poke')) return; }
      if (dist > myR && dist < myR + 80 && f.stepCd <= 0 && f.ground && f.landT <= 0 && R() < spc * 0.4) { inp.step = dir; inp.mx = 0; ai.stepIn = b.t; ai.t = 0.08; return; } }
    if (dist < myR) { inp.mx = 0; if (k > 0.5 && R() < 0.25 && T.ground) inp.hvy = true; else inp.atk = true; return; }
    if (dist < lungeR && f.ground) { inp.mx = dir; inp.dmv = 'lungeAtk'; inp.atk = true; return; } }
  // bị dồn vào góc: nhảy qua đầu hoặc lăn tránh
  if (cornered && dist < 200 && f.ground && R() < P.mix * 0.6) { if (R() < 0.5) { inp.jump = true; inp.mx = dir; } else if (f.dodgeCd <= 0) { inp.dodge = true; inp.mx = dir; } return; }
  // quái theo nghề (MOB_ARCH): giữ tầm đâm lao người · khiên thủ tiến sát · phục kích lăn vào quét chân
  if (P.arch && f.ground && !f.beast && f.st !== 'atk') {
    if (P.arch === 'run') { if (ai.hrL && dist > myR * 0.7 && dist < lungeR && T.st !== 'atk') { ai.hrL = 0; inp.mx = dir; inp.dmv = 'lungeAtk'; inp.atk = true; return; } }
    else if (P.arch === 'poke') { if (dist < myR * 0.6 && !cornered && R() < 0.3) { inp.dmv = 'backSlash'; inp.mx = -dir; inp.atk = true; return; } if (dist > myR * 0.85 && dist < lungeR && T.st !== 'atk' && R() < 0.3) { inp.mx = dir; inp.dmv = 'lungeAtk'; inp.atk = true; return; } }
    else if (P.arch === 'wall') { if (dist < tR + 40 && T.st !== 'block' && T.st !== 'hit' && f.guard > 40 && R() < 0.35) { ai.plan = 'bwalk'; ai.planT = 0.35 + R() * 0.3; inp.block = true; inp.mx = dist > myR * 0.8 ? dir : 0; return; } }
    else if (P.arch === 'ambush') { if (ai.amb && b.t - ai.amb < 0.5 && dist < myR + 10 && T.ground) { ai.amb = 0; aiDo(inp, R() < 0.5 ? 'sweep' : 'lowKick'); return; }
      if (dist > myR + 40 && dist < moveReach(f, 'slide') + T.hw * T.sc - 20 && T.ground && T.st !== 'atk' && R() < 0.12) { aiDo(inp, 'slide'); return; } // trượt quét chân từ xa
      if (f.dodgeCd <= 0 && dist > myR && dist < 290 && T.st !== 'atk' && R() < 0.3) { inp.dodge = true; inp.mx = dir; ai.amb = b.t; return; } } }
  // đối thủ đỡ: áp sát để quật ngã, hoặc tụ lực / đòn nặng phá thủ, hoặc đứng chờ nhử
  if (T.st === 'block' && dist < myR + 30) {
    // đòn riêng phá rùa: túm quật (tay không) · bổ phá thủ (vũ khí nặng, đứng ngoài tầm quật) · húc khiên · bạt đao không đỡ được
    const spc = spSkill(P), wc = weaponClass(f.w), TW = T.hw * T.sc;
    if (f.st !== 'atk' && aiMix(b, f, T, P, dist, dir, false)) return; // thấy đứng đỡ → đòn thấp; ngồi đỡ → bổ trên / ném
    if (wc && f.ground && R() < spc * (0.35 + P.mix * 0.4 + (ai.turt || 0) * 0.5)) {
      if (wc === 'fist' && dist < moveReach(f, 'grab') + TW - 8 && aiSp(f, inp, 'grab')) return;
      if (wc === 'heavy' && dist > throwR && dist < moveReach(f, 'crush') + TW - 8 && aiSp(f, inp, 'crush')) return;
      if (wc === 'shield' && dist > throwR && dist < moveReach(f, 'shBash') + TW - 6 && aiSp(f, inp, 'shBash')) return;
      if (wc === 'katana' && k > 0.35 && dist > throwR && R() < 0.5 && aiSp(f, inp, 'iai')) return;
      if (wc === 'heavy' && dist <= throwR) { inp.mx = -dir; ai.plan = 'away'; ai.planT = 0.12; return; } // lùi nửa bước lấy đà bổ phá thủ
    }
    if (dist < throwR && R() < 0.25 + P.mix) { inp.hvy = true; return; }
    if (k > 0.35 && free(f) && f.ground && R() < P.mix * P.charge * 1.7 && !(T.mv)) { ai.plan = 'charge'; ai.planT = hA0 + (P.sig === 'brute' ? 0.82 + R() * 0.1 : 0.3 + R() * 0.5); inp.hvy = true; inp.hvyH = true; return; }
    const tt = clamp(((ai.turt || 0) - 0.3) * 2, 0, 1);
    if ((k > 0.3 || tt > 0.5) && R() < 0.4) { inp.mx = dir; return; } // nhích vào tầm quật (rùa lộ liễu: cấp thấp cũng biết áp sát ném)
    if (R() < tt * 0.8) { inp.mx = 0; return; } // rùa lộ liễu: đừng chém vào thế đỡ (bị phản đòn), chờ trộn đòn thấp / ném
    if (R() < 0.3 - k * 0.15) { inp.hvy = true; return; } inp.atk = R() < (0.5 - k * 0.3) * (1 - tt * 0.6); inp.mx = 0; return;
  }
  // đối thủ vung liên tục trước mặt: vừa giơ thủ vừa tiến vào, đỡ rồi phản đòn giữa hai nhát
  if (press > 0.25 && T.st === 'atk' && dist > myR - 25 && dist < tR + 70 && f.ground && f.guard > 40 && R() < press) { ai.plan = 'bwalk'; ai.planT = 0.25 + R() * 0.25; inp.block = true; inp.mx = dir; return; }
  // ---- giữ khoảng cách (footsies) ----
  // vũ khí ngắn hơn: không đứng ở tầm đối thủ mà lăn/lướt vào sát người; vũ khí dài hơn: giữ ở đầu mũi vũ khí
  // đối thủ vũ khí nặng, ra đòn chậm: đứng ngoài tầm chờ nó vung hụt rồi mới lao vào (cấp cao)
  const tA0 = tGun ? 0 : (MOVES[nextId(T)] || MOVES.slash).a[0] / (T.w.spd || 1), tSlow = tA0 > 0.2 || (T.w.wt >= 0.6 && (T.w.chain || []).includes('smash'));
  const outranged = !tGun && tR > myR + 15, waitOut = outranged && tSlow && R() < k * 0.85;
  if (outranged && !waitOut && dist > myR && dist < tR + 30 && f.ground && R() < (0.25 + 0.5 * k) * aggr) { if (f.dodgeCd <= 0 && R() < P.mix) { inp.dodge = true; inp.mx = dir; return; } inp.mx = dir; ai.t *= 0.5; return; }
  let D = waitOut ? tR + 20 : myR - 14;
  D = D * (0.6 + 0.4 * k) + (1 - k) * 0.4 * myR * 0.6; // cấp thấp lơ ngơ: cứ áp sát
  if (P.pers === 'aggr') D = Math.min(D, myR - 20); if (P.arch === 'rush') D = Math.min(D, myR * 0.55); // cuồng chiến: đứng sát mặt
  // nhịp chân giữ khoảng (footsies): khoảng cách mong muốn nhấp nhô quanh mép tầm – nhích vào dọa, lùi ra nhử, như người thật nhún nhảy ở biên tầm đòn
  ai.fzP = (ai.fzP || R() * 6.28) + (ai.fzW || (ai.fzW = 2.6 + R() * 2.4)) * P.think * (0.7 + R() * 0.6); if (R() < 0.08) ai.fzW = 2.6 + R() * 2.4;
  const fzA = (k > 0.15 && T.st !== 'block' && (ai.turt || 0) < 0.35 ? 10 + 22 * k : 0) * (P.pers === 'def' ? 1.3 : P.pers === 'aggr' ? 0.7 : 1); D += Math.sin(ai.fzP) * fzA;
  const tol = 18 + (1 - k) * 30;
  inp.mx = dist > D + tol ? dir : dist < D - tol ? -dir * 0.85 : (k > 0.3 && R() < 0.3 ? (R() < 0.5 ? dir : -dir) * 0.6 : 0);
  // nhử đánh hụt (cấp cao): đứng ngay ngoài tầm đòn đối thủ, nhích chân vào mép tầm rồi rút ra – đối thủ vung là hụt, thu đòn lâu → bị trừng phạt
  if (P.bait > 0 && !tGun && T.st !== 'atk' && T.st !== 'block' && T.st !== 'hit' && f.ground && free(f) && !cornered && dist > tR - 5 && dist < tR + 60 && R() < P.bait + (hb.exC > 0.3 && hb.ex !== 'air' && hb.ex !== 'thr' ? hb.exC * 0.4 * P.k : 0)) { ai.plan = 'bait'; ai.planT = 0.1 + R() * 0.07; ai.bOut = 0.26 + R() * 0.12; ai.baits = (ai.baits || 0) + 1; inp.mx = dir; return; }
  // đối thủ đang ập tới / đang vung: lùi bộ không kịp, giơ thủ
  if (inp.mx === -dir * 0.85 && dist < tR + 20 && f.ground && f.stepCd <= 0 && f.landT <= 0 && T.vx * -dir > 80 && T.st !== 'atk' && free(f) && !cornered && R() < spSkill(P) * 0.3) { inp.step = -dir; inp.mx = 0; ai.punishAt = b.t; return; }
  if (inp.mx === -dir * 0.85 && dist < tR + 20 && f.ground && (T.vx * -dir > 80 || T.st === 'atk') && f.guard > 30 && R() < P.def * 0.6 + press) { ai.plan = 'block'; ai.planT = 0.2 + R() * 0.25; inp.block = true; inp.mx = 0; return; }
  if (dist > 400 && R() < 0.04) inp.jump = true;
  if (dist > myR * (1 + P.miss * R())) {
    // đòn riêng từ ngoài tầm: bạt đao (gồng ở tầm xa, đối thủ bước vào là lướt chém) · bước lướt vào rồi đánh ngay · nhảy vào bổ nhào (vũ khí nặng)
    const spc = spSkill(P), wc = weaponClass(f.w);
    if (spc > 0 && free(f) && f.ground && f.landT <= 0 && T.st !== 'atk' && !tGun) {
      if (wc === 'katana' && k > 0.35 && dist < iaiReach(f) + T.hw * T.sc - 30 && R() < spc * (waitOut ? 0.35 : 0.14) && aiSp(f, inp, 'iai')) return;
      if (k > 0.3 && f.stepCd <= 0 && dist < myR + 80 && R() < spc * 0.35 * aggr) { inp.step = dir; inp.mx = 0; ai.stepIn = b.t; ai.t = 0.1 + R() * 0.06; return; }
      if (k > 0.4 && T.ground && dist > myR + 60 && dist < myR + 230 && R() < spc * (wc === 'heavy' ? 0.07 : 0.03) * aggr) { inp.jump = true; inp.mx = dir; ai.t = 0.2; return; }
    }
    // ngoài tầm: lao tới đâm (đòn theo hướng) hoặc bước vào rồi đánh; kẻ đập phá thì gồng sẵn đòn nặng chờ đối thủ bước vào
    if (k > 0.4 && free(f) && f.ground && dist < myR + 80 && T.st !== 'atk' && R() < (P.sig === 'brute' ? 0.2 : P.cls === 'heavy' ? 0.04 : 0)) { ai.plan = 'charge'; ai.planT = hA0 + 0.5 + R() * 0.4; inp.hvy = true; inp.hvyH = true; inp.mx = 0; return; }
    if (dist < lungeR && f.ground && T.ground && T.st !== 'atk' && R() < P.low * aggr * 0.25 && !f.beast) aiDo(inp, 'slide'); // trượt quét chân (đòn thấp, ngã)
    else if (dist < lungeR && f.ground && R() < P.mix * aggr * 0.5) { inp.mx = dir; inp.dmv = 'lungeAtk'; inp.atk = true; }
    else if (outranged && R() < aggr * 0.35) inp.mx = dir;
    return;
  }
  // đối thủ đang vung đòn có giáp / đòn tụ lực: đừng đánh đổi, lùi ra
  if (T.st === 'atk' && tm && T.t < tm.a1 && tAge >= P.react && dist < tR + 10 && (((tm.id === 'smash' || tm.id === 'slam') && T.w.wt >= 0.6) || tm.full || (tm.chgOk && T.chgT > 0.2)) && f.ground && R() < 0.25 + 0.65 * k) {
    if (f.dodgeCd <= 0 && !cornered) { inp.dodge = true; inp.mx = -dir; ai.punishAt = b.t; } else { inp.mx = -dir; ai.plan = 'away'; ai.planT = 0.2; } return; }
  // vũ khí dài bị áp sát: lướt lùi / chém lùi / lùi lại để về đầu mũi vũ khí
  if (!tGun && myR > tR + 15 && dist < tR && f.ground && !cornered && R() < P.keep) {
    const r = R(), wc = weaponClass(f.w); if (wc === 'spear' && T.st !== 'atk' && R() < spSkill(P) * 0.6 && aiSp(f, inp, 'poke')) return; if (wc === 'dagger' && T.st !== 'atk' && R() < spSkill(P) * 0.3 && aiSp(f, inp, 'backstab')) return;
    if (r < 0.35 && f.dodgeCd <= 0) { inp.dodge = true; inp.mx = -dir; } else if (r < 0.35 + P.mix * 0.6) { inp.dmv = 'backSlash'; inp.mx = -dir; inp.atk = true; } else { ai.plan = 'away'; ai.planT = 0.15 + R() * 0.15; inp.mx = -dir; } return; }
  // trong tầm: đánh theo từng tràng 1–3 đòn rồi về thế thủ / lùi ra (như người thật), không vung liên tục
  if (ai.afterStr && free(f)) { ai.afterStr = false; const r = tGun ? 1 : R(); // cận chiến với súng: bám riết, không lùi
    if (r < P.back + (1 - aggr) * 0.3) { ai.plan = 'away'; ai.planT = 0.15 + R() * 0.25; inp.mx = -dir; return; }
    if (r < P.back + (1 - aggr) * 0.3 + P.def * 0.4 && f.ground) { ai.plan = 'block'; ai.planT = 0.2 + R() * 0.3; inp.block = true; inp.mx = 0; return; } }
  const busy = f.st === 'atk';
  // bị dồn bởi tràng vung liên tục: đừng vung đổi đòn lúc đối thủ đang ra đòn – giơ thủ, chờ nhát đó qua rồi mới đánh vào lúc nó thu đòn
  if (!busy && press > 0.3 && T.st === 'atk' && tm && !tm.dive && T.t < tm.a1 && dist < tR + 20 && f.ground && f.guard > 25 && R() < press * (0.45 + k * 0.95)) { ai.str = 0; ai.plan = 'block'; ai.planT = tm.a1 - T.t + 0.06; inp.block = true; inp.mx = 0; return; }
  if (ai.str > 0 || (!busy && R() < (1 - Math.exp(-Math.max(0.2, aggr) * 3.2 * P.think)) * (1 - press * 0.6))) {
    if (ai.str <= 0) { ai.str = 1 + Math.floor(R() * Math.min(3, f.w.chain ? f.w.chain.length : 1)) + (P.pers === 'aggr' && R() < 0.5 ? 1 : 0); if (P.str) ai.str += P.str; if (P.strMax) ai.str = Math.min(ai.str, P.strMax); }
    ai.str--; if (ai.str <= 0) ai.afterStr = true;
    // đòn đã bị đỡ: cấp cao ngừng tràng đánh
    if (ai.blocked && b.t - ai.blocked < 0.5 && R() < k * 0.6) { ai.blocked = 0; ai.str = 0; ai.afterStr = true; return; }
    const r = R(), dm = P.mix * 0.3;
    // xen đòn riêng vào tràng đánh (đầu tràng, đối thủ không đang vung): đâm giữ khoảng · đâm thốc · túm · bổ phá thủ khi thanh thủ đối thủ thấp
    { const wc = weaponClass(f.w), spc = spSkill(P), fr = !busy && f.ground && T.st !== 'atk' && spc > 0 && R() < spc * 0.22;
      if (fr && wc === 'spear' && dist < myR * 0.8 && aiSp(f, inp, 'poke')) return;
      if (fr && wc === 'dagger' && dist < myR && aiSp(f, inp, 'backstab')) return;
      if (fr && wc === 'fist' && dist < moveReach(f, 'grab') + T.hw * T.sc - 8 && (T.st === 'block' || T.st === 'idle' || (ai.turt || 0) > 0.3) && aiSp(f, inp, 'grab')) return;
      if (fr && wc === 'heavy' && (T.guard < 45 || (ai.turt || 0) > 0.3) && dist > throwR && dist < moveReach(f, 'crush') + T.hw * T.sc - 8 && aiSp(f, inp, 'crush')) return; }
    if (aiMix(b, f, T, P, dist, dir, busy)) return;
    // nhử đòn: hay bị phản đòn / gạt đòn thì nhử nhiều hơn (đối thủ quen chen vào → đâm vào thế đỡ)
    if (!busy && free(f) && f.ground && T.st !== 'hit' && T.st !== 'down' && !gun && R() < P.feint * 0.28 * (1 + Math.min(2, ai.pun || 0) * 0.5)) { inp.hvy = true; ai.plan = 'feint'; ai.planT = 0.25; ai.fK = 0.25 + R() * 0.3; ai.str = 0; return; }
    if (r < (0.16 + (P.cls === 'heavy' ? 0.04 : 0)) * (T.st === 'atk' ? 1 - press : 1)) { if (k > 0.45 && free(f) && f.ground && R() < P.charge && (dist > tR || P.sig === 'brute')) { ai.plan = 'charge'; ai.planT = hA0 + (P.sig === 'brute' && R() < 0.6 ? 0.82 + R() * 0.1 : 0.2 + R() * 0.4); inp.hvyH = true; } inp.hvy = true; }
    else if (r > 1 - dm && dist < myR * 0.5) { inp.dmv = 'backSlash'; inp.mx = -dir; inp.atk = true; }
    else if (r > 1 - dm * (P.pers === 'trick' ? 0.7 : 0.4) && f.st !== 'atk') { inp.dmv = R() < 0.5 ? 'sweep' : 'lowKick'; inp.atk = true; inp.mx = 0; }
    else { inp.atk = true; inp.mx = 0; }
  } else if (!busy && (k > 0.2 || press > 0) && R() < 0.35 * P.def + press * 0.6 && T.st !== 'block' && T.st !== 'hit' && dist < tR && f.ground) { ai.plan = 'block'; ai.planT = 0.15 + R() * 0.3; inp.block = true; inp.mx = 0; }
}

// ----- Quái thú -----
export function beastThink(b, f, dt) {
  const ai = f.ai, inp = f.in, B = BEASTS[f.beast], R = b.rand; let T = b.nearestEnemy(f);
  if (T && f.aggro && Math.abs(T.x - f.x) > f.aggro && f.hp >= f.maxHp) T = null; // chưa thấy người chơi
  inp.mx = 0; if (!T) { if (f.home != null) inp.mx = Math.abs(f.home - f.x) > 40 ? sgn(f.home - f.x) * 0.4 : 0; return; }
  const dx = T.x - f.x, dist = Math.abs(dx), dir = sgn(dx), reach = f.w.reach * f.sc + 20;
  ai.t -= dt; ai.castCd -= dt;
  if (f.fly) f.hoverY = dist < reach + 40 ? T.y - T.hh * T.sc * 0.45 : Math.min(-140, T.y - 170);
  if (B.cast && ai.castCd <= 0 && dist < 560 && canAct(f)) { ai.castCd = 2.6 + R() * 1.6 - f.lv * 0.08;
    const hx = f.x + dir * 20, hy = f.y - f.hh * f.sc * 0.5, a = Math.atan2((T.y - 80) - hy, Math.abs(T.x - hx));
    b.p.push({ k: 'kiball', team: f.team, owner: f, x: hx, y: hy, vx: Math.cos(a) * 520 * dir, vy: Math.sin(a) * 520, r: 12, life: 1.6, dmg: 32 * power(f), kb: [140, -60], stun: 0.3, c: '#9fe3ff', hit: new Set() }); b.emit({ k: 'sfx', s: 'shot2' }); setSt(f, 'shoot'); return; }
  if (dist > reach) { inp.mx = dir; if (f.beast === 'wolf' && dist < 260 && dist > 140 && R() < 0.02 && f.ground) inp.jump = true; return; }
  if (ai.t > 0) return; ai.t = Math.max(0.25, 1.1 - f.lv * 0.05) * (0.6 + R() * 0.8);
  inp.atk = true;
}

// Mô phỏng nhanh để kiểm thử cân bằng: hai máy đấu nhau
export function simulate(o) {
  const b = new Battle({ map: o.map || 'temple', rand: o.rand || rng(o.seed || 1), mode: 'solo' });
  const A = b.add(fighter({ team: 0, x: -250, face: 1, w: o.wa, s: o.sa || [], slv: o.slva, gear: o.ga, gx: o.gxa, pas: o.pasA, nopas: o.nopasA, lv: o.la || 5, ctrl: 'ai', hp: o.ha || 1, dmgMul: o.da, beast: o.beastA })), B = b.add(fighter({ team: 1, x: 250, face: -1, w: o.wb, s: o.sb || [], slv: o.slvb, gear: o.gb, gx: o.gxb, pas: o.pasB, nopas: o.nopasB, lv: o.lb || 5, ctrl: 'ai', hp: o.hb || 1, dmgMul: o.db, beast: o.beastB, boss: o.bossB }));
  const dt = 1 / 120; let t = 0; const lim = o.limit || 180;
  while (!b.over && t < lim) { b.step(dt); t += dt; b.ev.length = 0; for (const f of b.f) if (!isFinite(f.x) || !isFinite(f.y) || !isFinite(f.hp) || !isFinite(f.vx)) throw new Error('NaN fighter ' + f.st + ' ' + f.w.id); for (const p of b.p) if (!isFinite(p.x) || !isFinite(p.y)) throw new Error('NaN proj ' + p.k); }
  return { winner: b.winner, t, hpA: A.hp / A.maxHp, hpB: B.hp / B.maxHp, A, B, b };
}

// ================= nội tại trang bị (data.js PASSIVES): bộ giáp đủ 5 món, vũ khí rèn thức tỉnh, thông thạo 5 sao =================
// chạy trên máy chủ / máy đơn (hit() bỏ qua ở máy khách online). f.pst: bộ đếm riêng của từng đấu sĩ.
const has = (f, k) => !!f && !!f.pas && f.pas.includes(k);
const pasTxt = (b, f, vi, en, c) => b.emit({ k: 'text', s: vi, en, x: f.x, y: f.y - f.hh * f.sc - 46, c });
// Hư Hoá: né trọn một đòn (≤ 1 lần / 3 giây)
function pasDodge(b, a, d, o) {
  if (!has(d, 'phase') || !a || a.team === d.team || o.zone) return false; const P = d.pst;
  if (b.t - (P.ph ?? -9) < 4 || b.rand() >= 0.09) return false; P.ph = b.t; d.inv = Math.max(d.inv, 0.12);
  pasTxt(b, d, 'HƯ HOÁ!', 'PHASED!', PASSIVES.phase.c); b.emit({ k: 'pas', id: 'phase', f: d.id, x: d.x, y: d.y - 80, c: PASSIVES.phase.c }); b.emit({ k: 'after', x: d.x, y: d.y, c: PASSIVES.phase.c, face: d.face, f: d.id }); return true;
}
// đòn cận chiến đánh vào thế thủ: Nghiền Nát, Bạt Đao phá thủ mạnh hơn
function pasGuard(b, a, o) { let g = 1; if (has(a, 'crush')) g *= 1.35; if (has(a, 'iai') && b.t - (a.pst.lh ?? -9) > 1.5) g *= 1.5; return g === 1 ? o : { ...o, guardDmg: (o.guardDmg || 1) * g }; }
// trước khi trừ máu (đòn đã trúng thật): hệ số sát thương + hiệu ứng thêm
function pasPre(b, a, d, o, fromFront) {
  let m = 1; const n = { ...o };
  if (a && a.pas && a.pas.length && a.team !== d.team) { const P = a.pst; P.n = (P.n || 0) + 1; if (o.melee) P.nm = (P.nm || 0) + 1;
    if (has(a, 'swift') && P.dg) { P.dg = 0; m *= 1.3; a.en = Math.min(100, a.en + 6); }
    if (has(a, 'shadow') && (!fromFront || (d.st === 'hit' && d.stun > 0))) m *= 1.25;
    if (has(a, 'iai')) { if (b.t - (P.lh ?? -9) > 1.5) { m *= 1.18; pasTxt(b, a, 'BẠT ĐAO!', 'QUICKDRAW!', PASSIVES.iai.c); } P.lh = b.t; }
    if (has(a, 'execute') && d.hp < d.maxHp * 0.3) m *= 1.25;
    if (has(a, 'crush') && d.st === 'hit' && d.stun > 0) m *= 1.15;
    if (has(a, 'wrath') && a.hp < a.maxHp * 0.4) m *= 1.15;
    if (has(a, 'momentum')) { P.ms = b.t - (P.mt ?? -9) < 1.2 ? Math.min(5, (P.ms || 0) + 1) : 0; P.mt = b.t; m *= 1 + 0.04 * P.ms; }
    if (has(a, 'static') && P.n % 5 === 0) { m *= 1.5; b.emit({ k: 'bolt', x: d.x, c: PASSIVES.static.c }); b.emit({ k: 'sfx', s: 'thunder' }); }
    if (has(a, 'frostbite') && o.melee) { n.slow = Math.max(n.slow || 0, 0.6); if (P.nm % 4 === 0) { n.root = Math.max(n.root || 0, 0.5); b.emit({ k: 'pas', id: 'frostbite', f: d.id, x: d.x, y: d.y - 20, c: PASSIVES.frostbite.c }); } }
    if (has(a, 'ember') && o.melee) { n.burn = Math.max(n.burn || 0, 1.5); n.burnDps = Math.max(n.burnDps || 0, 5); }
    if (has(a, 'starfall') && P.n % 6 === 0 && !o.pasx) { a.en = Math.min(100, a.en + 10); const pw = power(a); b.emit({ k: 'pas', id: 'starfall', f: d.id, x: d.x, y: d.y - 200, c: PASSIVES.starfall.c });
      b.later.push({ t: 0.22, fn: () => { if (d.dead || a.dead) return; b.emit({ k: 'boom', x: d.x, y: d.y - 60, r: 50, c: PASSIVES.starfall.c, kind: 'star' }); hit(b, a, d, { dmg: BASE_DMG * 0.6 * pw, kb: [sgn(d.x - a.x) * 40, -30], stun: 0.2, flinch: 1, from: a.x, c: PASSIVES.starfall.c, unblock: true, pasx: 1 }); } }); }
    if (has(a, 'echo') && o.melee && P.nm % 4 === 0 && !o.pasx) { const dm = o.dmg * 0.4; b.emit({ k: 'after', x: a.x, y: a.y, c: PASSIVES.echo.c, face: a.face, f: a.id });
      b.later.push({ t: 0.1, fn: () => { if (d.dead || a.dead) return; hit(b, a, d, { dmg: dm, kb: [a.face * 120, -40], stun: 0.25, from: a.x, c: PASSIVES.echo.c, w: a.w.id, won: 1, pasx: 1 }); } }); } }
  if (d.pas && d.pas.length) { const P = d.pst;
    if (has(d, 'bastion')) m *= 0.9;
    if (P.gr && d.hp >= d.maxHp * 0.95) P.gr = 0; // hiệp mới (máu hồi đầy): Kiên Cường dùng lại được
    if (has(d, 'wrath') && d.hp >= d.maxHp && !(d.fx.shieldHp > 0) && b.t - (P.wd ?? -99) > 15) { P.wd = b.t; d.fx.shield = 6; d.fx.shieldHp = 120; b.emit({ k: 'ward', x: d.x, y: d.y - 80, c: PASSIVES.wrath.c, f: d.id }); } }
  if (m !== 1) n.dmg = o.dmg * m; return n;
}
// sau khi trừ máu
function pasPost(b, a, d, o, dmg) {
  if (a && a.pas && a.pas.length && !a.dead && a.team !== d.team) {
    if (has(a, 'bloom')) a.hp = Math.min(a.maxHp, a.hp + dmg * 0.08 + (o.crit ? a.maxHp * 0.02 : 0));
    if (has(a, 'wrath') && a.hp < a.maxHp * 0.4) a.hp = Math.min(a.maxHp, a.hp + dmg * 0.05); }
  if (d.pas && d.pas.length && !d.dead) { const P = d.pst;
    if (has(d, 'ember') && o.melee && a && !a.dead && a.team !== d.team) { a.fx.burn = Math.max(a.fx.burn, 1.2); a.fx.burnDps = Math.max(a.fx.burnDps || 0, 4); }
    if (has(d, 'grit')) { if (!P.gr && d.hp > 0 && d.hp < d.maxHp * 0.3) { P.gr = 1; d.hp = Math.min(d.maxHp, d.hp + d.maxHp * 0.08); pasTxt(b, d, 'KIÊN CƯỜNG!', 'GRIT!', PASSIVES.grit.c); b.emit({ k: 'pas', id: 'grit', f: d.id, x: d.x, y: d.y - 80, c: PASSIVES.grit.c }); } } }
}
