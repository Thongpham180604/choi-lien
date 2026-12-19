// Chiến Hồn – chế độ Phiêu lưu: 12 vùng đất nối tiếp (4 vùng hồi sau mở sau Hư Không, có hồi kết thật), trại có cửa hàng đặc trưng từng vùng, quái, tinh anh có thuộc tính,
// rương báu, miếu thờ, lão hàng rong, sự kiện ngẫu nhiên, nhân vật kể chuyện + chuỗi nhiệm vụ, Ấn Trấn Hồn mở đấu trường trùm, bảo vật, bình thuốc.
import { Battle, fighter } from './logic.js';
import { REGIONS, MAP, BEASTS, WEAPONS, SKILLS, ARMORS, WEAPON, SKILL, ARMOR, TRAIN, trainCost, skillUpCost, SKILL_MAX,
  ADV_SEALS, ADV_AFFIX, ADV_RELICS, ADV_SHRINES, ADV_NPC, ADV_CHAT, ADV_TAUNT, ADV_EPILOGUE } from './data.js';
import { achCheck } from './progression.js';
import { S, persist, owns, grant, addGold, skLv, wLv, wUpCost, validLoad, playerSpec } from './state.js';
import { UI, icon, regionName, wStats, sStats, statTxt, esc, inspTxt, gshop } from './ui.js';
import { drawHuman, visOf, LOOKS } from './paint.js';
import { Input, Touch } from './input.js';
import { sfx } from './audio.js';
import { sprite, drawSprite, glow, glowImg, flame, glyph, waystoneGlyph, calm, mx, al } from './advart.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);
const P2 = (a) => (Hub.lang() === 'en' ? a[1] : a[0]);
const rnd = Math.random, pickR = (a) => a[(rnd() * a.length) | 0];
export const xpNeed = (lv) => 40 + lv * lv * 6;
const BANDIT = [['Thảo Khấu', 'Bandit'], ['Lính Đánh Thuê', 'Mercenary'], ['Kẻ Lang Thang', 'Drifter'], ['Sát Thủ', 'Assassin'], ['Đạo Tặc', 'Thief'], ['Võ Sĩ Lạc', 'Rogue Fighter']];
const BCOL = { slime: ['#6a7a3a', '#4a6a4a', '#4a4a5a', '#7a9aa8', '#8a3a1a', '#4a5a6a', '#7a4a5a', '#4a2a5a'], wolf: ['#8a8a86', '#7a6a58', '#4a4a50', '#d8d6d0', '#6a4a38', '#55575e', '#8a7c6c', '#2e2a30'], bat: ['#4a3a40'], golem: ['#7a7064', '#6a6e5a', '#5a5a60', '#a8b0b8', '#4a3830', '#545a68', '#8a7a78', '#3a3448'], spirit: ['#9ab8c8', '#a8c8b0', '#a8a0c0', '#c0d8e8', '#d89a6a', '#c8c08a', '#d0b0b8', '#9a80c8'] }; // màu tự nhiên theo vùng (không kẹo ngọt)
const AFX = Object.fromEntries(ADV_AFFIX.map((a) => [a.id, a]));
const RELIC = Object.fromEntries(ADV_RELICS.map((r) => [r.id, r]));
const SHRINE = Object.fromEntries(ADV_SHRINES.map((s) => [s.id, s]));
const CHEST = [{ vi: 'Rương Gỗ', en: 'Wooden Chest', g: 1, pot: 0.25, relic: 0.05, gear: 0, seal: 0 }, { vi: 'Rương Sắt', en: 'Iron Chest', g: 2.2, pot: 0.4, relic: 0.15, gear: 0.12, seal: 0.25 }, { vi: 'Rương Vàng', en: 'Golden Chest', g: 4, pot: 0.6, relic: 0.45, gear: 0.35, seal: 1 }];
const POT_MAX = 6, CHEST_CD = 4 * 60 * 1000;
// vẽ (đợt 8): chữ có chân của HUD điện ảnh, giãn chữ, ánh sáng mặc định, bảng tên, độ cao nhãn quầy (đơn vị thế giới), kí hiệu chúc phúc
const SERIF = '"Noto Serif", "Source Serif 4", Georgia, "Times New Roman", serif';
const HAS_LS = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;
const lsp = (c, px) => { if (HAS_LS) c.letterSpacing = px + 'px'; };
const LT0 = { x: 0.6, y: -0.8, key: '#f0e4c8', k: 0.6, rim: '#ffd9aa', rimA: 0.4, amb: '#2a3040', ambK: 0.4, fog: '#a0a0a0', ldir: 0 };
const TAGC = [], TAGB = [], BUB = [0, 0, 0, 0];
const TOPY = { smith: 198, scroll: 216, armor: 192, train: 200, bounty: 190, way: 184, sage: 210, altar: 172, portal: 262, chest: 74, shrine: 128, merchant: 226 };
const SHRG = { war: 'sword', stone: 'shield', spring: 'drop', fortune: 'coin' };

// Dữ liệu lưu: thêm trường mới với giá trị mặc định để không làm hỏng bản lưu cũ
const ADEF = () => ({ region: 0, unlocked: 0, lv: 1, xp: 0, boss: {}, bounty: {}, kills: 0, seals: {}, relic: {}, pot: 3, potMax: 3, q: {}, ct: {}, stat: { chests: 0, elites: 0, shrines: 0, events: 0, quests: 0 } });
export function advState() {
  if (!S.adv || typeof S.adv !== 'object') S.adv = ADEF();
  const A = S.adv, D = ADEF();
  for (const k in D) if (A[k] == null || typeof A[k] !== typeof D[k]) A[k] = D[k];
  for (const k in D.stat) if (typeof A.stat[k] !== 'number') A.stat[k] = 0;
  const n = REGIONS.length - 1, num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d);
  A.unlocked = num(A.unlocked, 0, n, 0); for (let j = 0; j < n; j++) if (A.boss[j]) A.unlocked = Math.max(A.unlocked, j + 1); /* bản lưu cũ ít vùng hơn: đã hạ trùm vùng cuối cũ thì mở vùng kế */ A.region = num(A.region, 0, A.unlocked, 0); A.lv = num(A.lv, 1, 60, 1); A.xp = num(A.xp, 0, 1e9, 0);
  A.potMax = num(A.potMax, 3, POT_MAX, 3); A.pot = num(A.pot, 0, A.potMax, A.potMax);
  for (const id in A.relic) if (!RELIC[id]) delete A.relic[id];
  return A;
}
// hàng của cửa hàng vùng: vùng có danh sách riêng (REGIONS[i].shop, id gốc) thì bán theo danh sách, không thì bán đồ có r === i
const gid = (it) => it.base || it.id;
function inShop(kind, it, i) { const sh = REGIONS[i] && REGIONS[i].shop; return sh ? (sh[kind] || []).includes(kind === 'a' ? it.id : gid(it)) : it.r === i; }
function relicSt(A) { const s = {}; for (const id in A.relic) { const r = RELIC[id], lv = A.relic[id] || 0; if (r) for (const k in r.st) s[k] = (s[k] || 0) + r.st[k] * lv; } return s; }

export class Adventure {
  constructor(api, scene) { this.api = api; this.scene = scene; this.A = advState(); this.coins = []; this.spawnT = 1; this.near = null; this.paused = false; this.deadT = 0; this.bossF = null; this.npcs = []; this.pois = []; this.msgT = 0; this.msg = ''; this.sub = ''; this.buff = null; this.ev = null; this.chat = null; this.loreI = 0; this.potCd = 0; this.gateT = 0; this.sinceElite = 0;
    this.under = (c, WX, WY, z) => this.drawWorld(c, WX, WY, z); this.over = (c, WX, WY, z) => this.drawOver(c, WX, WY, z); }
  enter(i, at) {
    const A = this.A; i = Math.max(0, Math.min(A.unlocked, i | 0)); A.region = i; this.ri = i; const R = REGIONS[i], m = MAP[R.map], W = R.len / 2 + 1000 + i * 100; /* vùng rộng hơn để khám phá */ this.R = R; this.W = W;
    const plats = []; for (let x = -W + 1400; x < W - 900; x += 820) { plats.push([x, -150, 180]); if ((x / 820 | 0) % 2) plats.push([x + 300, -250, 150]); }
    this.b = new Battle({ map: R.map, W, noEnd: true, plats, hz: m.hz === 'lava' || m.hz === 'storm' ? null : m.hz, rand: Math.random });
    this.scene.reset(); this.scene.setMap(R.map, this.api.sc());
    this.camp = -W + 1120; this.arena = W - 760;
    const N = ADV_NPC[i];
    this.stalls = [{ k: 'way', x: -W + 90, vi: 'Đá Dịch Chuyển', en: 'Waystone' }, { k: 'smith', x: -W + 240, vi: 'Lò Rèn', en: 'Smithy' }, { k: 'scroll', x: -W + 420, vi: 'Tàng Kinh Các', en: 'Scroll Hall' }, { k: 'armor', x: -W + 600, vi: 'Tiệm Giáp', en: 'Armory' }, { k: 'train', x: -W + 770, vi: 'Võ Đường', en: 'Dojo' }, { k: 'bounty', x: -W + 920, vi: 'Bảng Truy Nã', en: 'Bounty Board' }, { k: 'sage', x: -W + 1050, vi: N.vi, en: N.en }, { k: 'altar', x: W - 300, vi: 'Đài Thách Đấu', en: 'Challenge Altar' }, { k: 'portal', x: W - 80, vi: 'Cổng sang vùng sau', en: 'Gate to next land' }];
    const looks = ['#6a3a2e', '#3a4a5e', '#3e5240', '#5a4a6a', '#7a6a46', '#4a4a52'], NH = ['short', 'tied', 'topknot', 'bun', 'shaved', 'ponytail'], NC = ['#1e1a18', '#2e221a', '#3a2a20', '#5a4a3a', '#8a847a', '#161414', '#4a3022', '#6e6a64'];
    this.npcs = this.stalls.filter((s) => s.k === 'smith' || s.k === 'scroll' || s.k === 'armor' || s.k === 'train').map((s, j) => { const f = fighter({ w: s.k === 'smith' ? 'hammer' : s.k === 'scroll' ? 'staff' : s.k === 'armor' ? 'sshield' : 'fist', col: looks[(j + i) % looks.length], name: 'npc' + j + i, look: { skin: LOOKS.SKINS[(j * 2 + i) % 5], hair: NH[(j + i * 2) % 6], hairC: NC[(j + i) % 8], outfit: looks[(j + i) % looks.length], pants: '#2a2638' } }); f.dummy = true; f.face = 1; f.x = s.x + 34; f.stall = s.k; return f; });
    const sage = fighter({ w: 'staff', col: N.look.outfit, name: 'sage' + i, look: { ...N.look, pants: '#2a2638' } }); sage.dummy = true; sage.face = 1; sage.x = this.stalls[6].x; sage.stall = 'sage'; this.npcs.push(sage); this.sage = sage;
    this.coins = []; this.bossF = null; this.ev = null; this.chat = null; this.buff = null; this.evT = 40 + rnd() * 25; this.sinceElite = 0; this.loreI = 0;
    this.makePlayer(at != null ? at : -W + 160, 1); this.p.hp = this.p.maxHp; this.p.en = 60; A.pot = A.potMax;
    this.layPois();
    const gap = R.lv - A.lv; this.toast(L(R) + ' · ' + T('Cấp vùng ', 'Area level ') + R.lv, 2.8, gap >= 3 ? T('Kẻ địch ở đây mạnh hơn bạn nhiều', 'Enemies here far outclass you') : !A.boss[i] ? T('Thu thập ', 'Collect ') + ADV_SEALS[i] + T(' Ấn Trấn Hồn để phá kết giới trùm', ' Soul Seals to break the boss barrier') : '');
    persist();
  }
  // rương, miếu, lão hàng rong rải ngoài đồng
  layPois() {
    const A = this.A, i = this.ri, now = Date.now(), refill = !A.ct[i] || now - A.ct[i] > CHEST_CD || now < A.ct[i];
    this.pois = []; const lo = this.camp + 420, hi = this.arena - 260, used = [];
    const spot = () => { for (let k = 0; k < 30; k++) { const x = lo + rnd() * (hi - lo); if (used.every((u) => Math.abs(u - x) > 260)) { used.push(x); return x; } } const x = lo + rnd() * (hi - lo); used.push(x); return x; };
    if (refill) { A.ct[i] = now; const n = 2 + (i >= 3 ? 1 : 0); for (let k = 0; k < n; k++) this.addChest(spot(), this.chestTier()); }
    if (rnd() < 0.7) this.pois.push({ k: 'shrine', x: spot(), s: pickR(ADV_SHRINES), used: false });
    if (rnd() < 0.4) this.addMerchant(spot());
  }
  chestTier(min) { const r = rnd(), i = this.ri; let t = r < 0.08 + i * 0.015 ? 2 : r < 0.4 + i * 0.02 ? 1 : 0; return Math.max(min || 0, t); }
  addChest(x, tier) { this.pois.push({ k: 'chest', x, tier, open: false, t: 0, mimic: tier === 0 && this.ri >= 2 && rnd() < 0.1 }); }
  addMerchant(x) {
    if (this.pois.some((q) => q.k === 'merchant')) return;
    const f = fighter({ w: 'staff', col: '#8a6a3a', name: 'merchant', look: { skin: '#d8b08a', hair: 'topknot', hairC: '#5a4a3a', outfit: '#6a5236', pants: '#3a2a20' } }); f.dummy = true; f.x = x; f.face = -1; f.stall = 'merchant';
    const pool = ADV_RELICS.filter((r) => r.r <= this.ri && (this.A.relic[r.id] || 0) < 3);
    this.pois.push({ k: 'merchant', x, f, relic: pool.length ? pickR(pool).id : null, map: true, seal: true, vi: 'Lão Hàng Rong', en: 'Wandering Peddler' });
  }
  makePlayer(x, hpPct) {
    const Lo = validLoad(S.loadP, true), spec = playerSpec(Lo, { progress: true, level: this.A.lv, name: S.name || T('Bạn', 'You') });
    const old = this.p; const p = fighter({ ...spec, team: 0, x, face: 1, ctrl: 'human' }); if (old) { this.b.f = this.b.f.filter((f) => f !== old); p.y = old.y; p.face = old.face; p.cd = old.cd; p.en = old.en; p.rage = old.rage; p.fx.heal = old.fx.heal; }
    // bảo vật + chúc phúc của miếu (chỉ trong Phiêu lưu)
    const Rs = this.rs = relicSt(this.A), bf = this.buff && this.buff.t > 0 ? this.buff.id : null;
    p.atkMul *= (1 + (Rs.atk || 0) / 100) * (bf === 'war' ? 1.25 : 1); p.defMul *= Math.max(0.5, 1 - (Rs.def || 0) / 100) * (bf === 'stone' ? 0.75 : 1);
    p.maxHp = Math.round(p.maxHp * (1 + (Rs.hp || 0) / 100)); p.enMul *= 1 + (Rs.en || 0) / 100; p.spdMul *= 1 + (Rs.spd || 0) / 100;
    p.hp = Math.max(1, p.maxHp * (hpPct == null ? 1 : hpPct)); this.b.f.unshift(p); this.p = p; if (this.api) this.api.current() && (this.api.current().p1 = p);
  }
  focus() { const p = this.p; let n = null, d = 650; for (const f of this.b.f) if (f.team === 1 && !f.dead && Math.abs(f.x - p.x) < d) { d = Math.abs(f.x - p.x); n = f; } return n ? [p, n] : [p]; }
  toast(s, t, sub) { this.msg = s; this.msgT = t || 2; this.sub = sub || ''; }
  float(s, x, y, c) { this.scene.nums.push({ x, y, v: s, life: 1.1, l0: 1.1, c: c || '#ffd34e' }); }
  sealNeed() { return this.A.boss[this.ri] ? 0 : Math.max(0, ADV_SEALS[this.ri] - (this.A.seals[this.ri] || 0)); }
  threat() { return 1 + 0.1 * Math.max(0, (this.A.boss[this.ri] || 0) - 1); }
  // ---------- quái ----------
  mkMob(m, x, opt) {
    const R = this.R, i = this.ri, o = opt || {}, elite = !!o.elite, thr = this.threat(), lvA = R.lv + (elite ? 2 : 0) + (o.champ ? 2 : 0);
    const hpK = (0.3 + R.lv * 0.045) * (elite ? 2.4 : 1) * thr * (o.champ ? 1.4 : 1), dmK = (0.4 + R.lv * 0.045) * (elite ? 1.3 : 1) * Math.sqrt(thr);
    let f;
    if (m[0] === 'bandit') { const nm = BANDIT[(rnd() * BANDIT.length) | 0]; f = fighter({ team: 1, x, face: -1, w: m[1], s: m[2] || [], lv: Math.min(10, 1 + Math.floor(R.lv / 2.4) + (elite ? 2 : 0) + (o.champ ? 1 : 0)), hp: hpK, dmgMul: dmK, col: ['#9aa0b5', '#8a6a5a', '#5a6a8a', '#7a5a7a'][(rnd() * 4) | 0], name: L({ vi: nm[0], en: nm[1] }), sc: elite ? 1.1 : 1, slv: Object.fromEntries((m[2] || []).map((s) => [s, Math.min(5, 1 + Math.floor(i / 2))])) }); f.en = 40; }
    else { const B = BEASTS[m[0]]; const bn = R.bn && R.bn[m[0]]; f = fighter({ team: 1, x, face: -1, beast: m[0], lv: Math.min(10, 2 + i + (elite ? 1 : 0)), hp: hpK * 1.5, dmgMul: dmK, col: (R.tint && R.tint[m[0]]) || BCOL[m[0]][i % BCOL[m[0]].length], name: bn ? P2(bn) : L(B), sc: elite ? 1.18 : 1 }); }
    if (R.mod) { const M = R.mod; if (M.atk) f.atkMul *= M.atk; if (M.def) f.defMul *= M.def; if (M.spd) f.spdMul *= M.spd; } // hệ số riêng của vùng
    f.elite = elite; f.mob = 1; f.home = x; f.aggro = 480 + (f.fly ? 120 : 0) + i * 15; f.ctrl = 'idle'; f.aff = [];
    if (elite) {
      const pool = ADV_AFFIX.filter((a) => a.r <= i && !(a.id === 'giant' && f.beast === 'golem')), n = Math.min(pool.length, (o.nAff || 1 + (i >= 3 ? 1 : 0) + (i >= 6 ? 1 : 0)));
      const fav = R.aff ? pool.filter((a) => R.aff.includes(a.id)) : []; if (fav.length && rnd() < 0.65) f.aff.push(pickR(fav).id); // thuộc tính đặc trưng của vùng
      while (f.aff.length < n) { const a = pickR(pool); if (!f.aff.includes(a.id)) f.aff.push(a.id); }
      for (const id of f.aff) { const s = AFX[id].st || {}; if (s.atk) f.atkMul *= s.atk; if (s.def) f.defMul *= s.def; if (s.spd) f.spdMul *= s.spd; if (s.hp) { f.maxHp = Math.round(f.maxHp * s.hp); f.hp = f.maxHp; } if (s.sc) f.sc *= s.sc; }
      f.affC = AFX[f.aff[0]].c; f.wardT = 2; f.aggro += 120;
      f.seal = this.sealNeed() > 0 && !this.b.f.some((q) => q.seal && !q.dead);
    }
    f.champ = !!o.champ; const nm = elite ? L(AFX[f.aff[0]]) + ' ' + f.name : f.name;
    f.tagN = o.champ ? T('Kẻ Thách Đấu ', 'Challenger ') + f.name : nm; f.tagL = T('CẤP ', 'LV ') + lvA; if (f.fly) f.y = -160; // bảng tên vẽ trong adv.js (drawTags), không dùng f.lvTag của scene.js
    return f;
  }
  spawnMob(force) {
    const b = this.b, p = this.p, R = this.R, i = this.ri;
    const lo = this.camp + 150, hi = this.arena - 60; if (hi <= lo) return;
    let x = 0, tries = 0; do { x = lo + rnd() * (hi - lo); tries++; } while (Math.abs(x - p.x) < 520 && tries < 12); if (Math.abs(x - p.x) < 420) return;
    const moon = this.ev && this.ev.k === 'moon', pity = this.sinceElite >= (this.sealNeed() ? 6 : 14);
    const elite = force === 'elite' || pity || rnd() < (0.06 + i * 0.008) * (moon ? 3 : 1);
    const f = this.mkMob(R.mob[Math.floor(rnd() * R.mob.length)], x, { elite }); b.add(f); this.sinceElite = elite ? 0 : this.sinceElite + 1; return f;
  }
  spawnBoss(tier) {
    const R = this.R, i = this.ri, [, w, s, vi, en] = R.boss, b = this.b;
    const f = fighter({ team: 1, x: this.W - 160, face: -1, w, s, lv: Math.min(10, 3 + i + tier), hp: 2.2 + i * 0.32 + tier * 0.55, dmgMul: 0.5 + i * 0.075 + tier * 0.1, sc: 1.2, boss: true, col: mx(calm(MAP[R.map].sky[2], 0.55), '#2a2420', 0.25), name: Hub.lang() === 'en' ? en : vi, slv: Object.fromEntries(s.map((k) => [k, Math.min(5, 1 + Math.floor((i + tier) / 2))])), look: { skin: ['#e8b98f', '#c98d63', '#dcae86', '#b27a52'][i % 4], hair: ['topknot', 'long', 'tied', 'undercut'][i % 4], hairC: ['#2a2420', '#1a1614', '#6e6a64', '#3a2a20'][i % 4], outfit: mx(calm(MAP[R.map].sky[2], 0.55), '#2a2420', 0.3), pants: '#1a1626' }, gear: [['h0', 'b1', 'f1'], ['h1', 'b1', 'f1'], ['h2', 'b2', 'f2'], ['h3', 'b3', 'f3'], ['h4', 'b4', 'f3'], ['h5', 'b5', 'f5'], ['h6', 'b6', 'f5'], ['h7', 'b7', 'f7']][Math.min(i, 7)] });
    f.en = 60; f.mob = 1; f.bossTier = tier; f.aff = []; f.tagN = f.name; f.tagL = T('CẤP ', 'LV ') + f.lv + (tier ? ' · +' + tier : ''); b.add(f); this.bossF = f;
    this.toast(T('TRÙM XUẤT HIỆN', 'BOSS APPROACHES'), 2.4, f.name); sfx('round'); this.scene.shake = 10;
  }
  // ---------- sự kiện ngẫu nhiên ngoài đồng ----------
  startEvent() {
    const i = this.ri, p = this.p, opts = [['ambush', 3], ['cache', 2], ['merchant', this.pois.some((q) => q.k === 'merchant') ? 0 : 1.5], ['moon', i >= 1 ? 2 : 0], ['champ', i >= 1 ? 2 : 0.5]];
    let tot = 0; for (const o of opts) tot += o[1]; let r = rnd() * tot, k = 'ambush'; for (const o of opts) { if ((r -= o[1]) < 0) { k = o[0]; break; } }
    const ahead = (d) => Math.max(this.camp + 300, Math.min(this.arena - 200, p.x + p.face * d)); this.A.stat.events++;
    if (k === 'ambush') { const n = 3 + Math.floor(Math.min(i, 8) / 3), ids = []; for (let j = 0; j < n; j++) { const side = j % 2 ? 1 : -1, x = Math.max(this.camp + 80, Math.min(this.arena - 40, p.x + side * (300 + rnd() * 200))); const f = this.mkMob(pickR(this.R.mob), x, { elite: j === 0 && i >= 2 }); f.ctrl = 'ai'; f.aggro = 2000; this.b.add(f); ids.push(f.id); }
      this.ev = { k, ids, t: 90 }; this.toast(T('PHỤC KÍCH!', 'AMBUSH!'), 2.2, T('Hạ hết bọn chúng để nhận rương thưởng', 'Defeat them all for a reward chest')); sfx('round'); }
    else if (k === 'cache') { const x = ahead(650); this.addChest(x, 2); this.toast(T('Có ánh vàng lấp lánh phía trước…', 'Something golden glints ahead…'), 2.6, T('Một Rương Vàng đã lộ ra', 'A Golden Chest has surfaced')); sfx('coin'); }
    else if (k === 'merchant') { this.addMerchant(ahead(520)); sfx('peddler'); this.toast(T('Lão Hàng Rong ghé qua', 'A peddler wanders by'), 2.4, T('Ông ta bán bình thuốc, bảo vật và bản đồ kho báu', 'He sells potions, relics and treasure maps')); }
    else if (k === 'moon') { this.ev = { k, t: 45 }; sfx('moon'); this.toast(T('TRĂNG MÁU', 'BLOOD MOON'), 2.6, T('Tinh anh xuất hiện dày đặc · vàng ×1.5 trong 45 giây', 'Elites swarm · gold ×1.5 for 45 seconds')); sfx('aura'); this.scene.flash = 0.2; this.scene.flashC = '#a8302a'; }
    else { const bt = this.R.mob.filter((m) => m[0] === 'bandit'), m = bt.length ? pickR(bt) : ['bandit', 'katana'], f = this.mkMob(m, ahead(560), { elite: true, champ: true, nAff: 2 + (i >= 4 ? 1 : 0) }); f.ctrl = 'ai'; f.aggro = 1400; this.b.add(f);
      this.toast(T('KẺ THÁCH ĐẤU', 'A CHALLENGER'), 2.6, '“' + P2(pickR(ADV_TAUNT)) + '”'); sfx('round'); }
  }
  // ---------- mỗi bước ----------
  preStep(dt) {
    const b = this.b, p = this.p, A = this.A;
    if (this.epiT > 0 && (this.epiT -= dt) <= 0) { this.epilogue(); return; }
    if (this.msgT > 0) this.msgT -= dt; if (this.potCd > 0) this.potCd -= dt; if (this.gateT > 0) this.gateT -= dt;
    if (this.chat && (this.chat.t -= dt) <= 0) this.chat = null;
    // chết: hồi sinh ở trại, mất 10% vàng
    if (p.dead) { this.deadT += dt; if (this.deadT > 2.2) { this.deadT = 0; const lost = Math.floor(S.gold * 0.1); addGold(-lost); for (const f of b.f) if (f.mob && !f.boss) f.gone = true; if (this.bossF) { this.bossF.gone = true; this.bossF = null; } this.ev = null; this.buff = null; A.pot = A.potMax; this.makePlayer(-this.W + 160, 1); this.toast(T('Bạn đã gục ngã…', 'You fell…'), 3, T('Mất ', 'Lost ') + lost + T(' vàng · hồi sinh ở trại', ' gold · revived at camp')); } return; }
    // chúc phúc của miếu
    if (this.buff) { this.buff.t -= dt; if (this.buff.id === 'spring') { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.025 * dt); p.en = Math.min(100, p.en + 6 * dt); } if (this.buff.t <= 0) { const id = this.buff.id; this.buff = null; if (id === 'war' || id === 'stone') this.makePlayer(p.x, p.hp / p.maxHp); return; } }
    // quái thức dậy khi thấy người chơi; thuộc tính của tinh anh
    let alive = 0; for (const f of b.f) { if (!f.mob || f.dead) continue; if (!f.boss) alive++; const d = Math.abs(f.x - p.x) + Math.abs(f.y - p.y) * 0.4, awake = f.boss || d < f.aggro || f.hp < f.maxHp;
      f.ctrl = awake ? 'ai' : 'idle'; if (!awake) { f.in.mx = Math.abs(f.home - f.x) > 30 ? Math.sign(f.home - f.x) * 0.3 : 0; f.in.atk = false; }
      if (!f.boss && f.x < this.camp + 40) { f.x = this.camp + 40; f.vx = Math.max(0, f.vx); }
      if (f.aff && f.aff.length) {
        if (f.aff.includes('regen') && b.t - (f.hitT || 0) > 2.5) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.025 * dt);
        if (f.aff.includes('ward') && (f.wardT -= dt) <= 0) { f.wardT = 12; f.fx.shield = 6; f.fx.shieldHp = f.maxHp * 0.18; b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: AFX.ward.c }); }
        if (f.aff.includes('summon') && !f.summoned && f.hp < f.maxHp * 0.5) { f.summoned = true; for (let j = 0; j < 2; j++) { const m = this.mkMob(pickR(this.R.mob.filter((q) => q[0] !== 'bandit').concat([['slime']])), Math.max(this.camp + 60, f.x + (j ? 90 : -90))); m.ctrl = 'ai'; m.aggro = 1500; b.add(m); } b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: AFX.summon.c }); b.emit({ k: 'text', s: 'TRIỆU HỒN!', en: 'SUMMON!', x: f.x, y: f.y - 200, c: AFX.summon.c }); } } }
    // sự kiện
    const field = p.x > this.camp && p.x < this.arena && !this.bossF;
    if (this.ev) { const e = this.ev; e.t -= dt;
      if (e.k === 'ambush' && !b.f.some((f) => e.ids.includes(f.id) && !f.dead)) { this.ev = null; this.addChest(Math.max(this.camp + 100, Math.min(this.arena - 80, p.x + p.face * 140)), 1); this.toast(T('Đã phá vòng vây!', 'Ambush broken!'), 2.2, T('Một Rương Sắt rơi xuống', 'An Iron Chest drops nearby')); sfx('level'); }
      else if (e.t <= 0) this.ev = null; }
    else if (field) { this.evT -= dt; if (this.evT <= 0) { this.evT = 55 + rnd() * 35 - this.ri * 2; this.startEvent(); } }
    this.spawnT -= dt; const max = 4 + Math.floor(Math.min(this.ri, 8) * 0.6) + (this.ev && this.ev.k === 'moon' ? 2 : 0);
    if (this.spawnT <= 0 && alive < max) { this.spawnMob(); this.spawnT = Math.max(0.8, 1.3 - this.ri * 0.06) + rnd(); }
    // suối hồi máu trong trại, bình thuốc đầy lại
    if (p.x < this.camp) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.12 * dt); p.en = Math.min(100, p.en + 10 * dt); if (A.pot < A.potMax) { A.pot = A.potMax; this.float(T('Thuốc ', 'Potions ') + A.pot + '/' + A.potMax, p.x, p.y - 170, '#b8c8a8'); persist(); } }
    // bình thuốc: X / 5 / nút 🧪
    if (Input.key('KeyX') || Input.key('Digit5') || Input.key('Numpad5') || Touch.tapped.has('0pot')) this.drink();
    // kết giới đấu trường trùm: cần đủ Ấn Trấn Hồn
    const st = A.boss[this.ri] || 0, locked = this.sealNeed() > 0;
    if (locked && p.x > this.arena - 30) { p.x = this.arena - 30; p.vx = Math.min(0, p.vx); if (this.gateT <= 0) { this.gateT = 4; sfx('err'); this.toast(T('Kết giới chặn đường', 'A barrier blocks the way'), 2.4, T('Cần thêm ', 'Need ') + this.sealNeed() + T(' Ấn Trấn Hồn — hạ tinh anh ★ hoặc mở rương', ' more Soul Seals — defeat ★ elites or open chests')); } }
    if (!st && !locked && !this.bossF && p.x > this.arena + 60) this.spawnBoss(0);
    if (this.bossF && !this.bossF.dead && p.x < this.arena) { p.x = this.arena; p.vx = Math.max(0, p.vx); }
    if (!st && !this.bossF && p.x > this.W - 200) { p.x = this.W - 200; }
    // tương tác
    this.near = null;
    for (const s of this.stalls) if (Math.abs(p.x - s.x) < 70 && p.y > -60) { if ((s.k === 'altar' || s.k === 'portal') && (!st || this.bossF)) continue; this.near = s; break; }
    if (!this.near) for (const q of this.pois) if (Math.abs(p.x - q.x) < 70 && p.y > -60 && !(q.k === 'chest' && q.open) && !(q.k === 'shrine' && q.used)) { this.near = q; break; }
    this.touchBtns();
    Input.nearAct = !!this.near;
    if (this.near && Input.interact()) { p.in.s[3] = false; this.open(this.near); }
    // lời nói vu vơ của người trong trại
    if (!this.chat && rnd() < dt * 0.35) { for (const f of this.npcs.concat(this.pois.filter((q) => q.f).map((q) => q.f))) if (Math.abs(f.x - p.x) < 260 && f !== this.sage) { const L2 = ADV_CHAT[f.stall]; if (L2) { this.chat = { f, s: P2(pickR(L2)), t: 3.2 }; break; } }
      if (!this.chat && Math.abs(this.sage.x - p.x) < 300) this.chat = { f: this.sage, s: P2(ADV_NPC[this.ri].hi), t: 3.6 }; }
  }
  touchBtns() {
    const vw = this.api.vw(), vh = this.api.vh(), bs = Touch.btns, A = this.A;
    const set = (id, want, x, y, r, label) => { let b = bs.find((q) => q.id === id); if (want && !b) { b = { id, side: 0, x, y, r, label }; bs.push(b); } if (!want && b) bs.splice(bs.indexOf(b), 1); if (b) { b.x = x; b.y = y; b.label = label; } };
    set('act', !!this.near, vw / 2, vh - 150, 40, '…');
    set('pot', Touch.on && A.potMax > 0, vw - 46, vh - 350, 26, '🧪');
  }
  drink() {
    const p = this.p, A = this.A; if (p.dead || this.potCd > 0) return;
    if (A.pot <= 0) { this.potCd = 0.6; sfx('err'); this.float(T('Hết thuốc', 'No potions'), p.x, p.y - 170, '#e08a6e'); return; }
    if (p.hp >= p.maxHp) { this.potCd = 0.4; this.float(T('Máu đã đầy', 'Health is full'), p.x, p.y - 170, '#cfc6b4'); return; }
    A.pot--; this.potCd = 1.2; const h = Math.round(p.maxHp * 0.25 * (1 + (this.rs.pot || 0) / 100)); p.hp = Math.min(p.maxHp, p.hp + h); p.fx.heal = Math.max(p.fx.heal, 2.5);
    this.scene.event({ k: 'aura', x: p.x, y: p.y - 70, c: '#9ab890' }, this.b); this.float('+' + h, p.x, p.y - 170, '#a8c8a0'); sfx('heal'); persist();
  }
  postStep(dt) {
    const p = this.p, b = this.b, A = this.A;
    // vật phẩm rơi: vàng, Ấn, bảo vật, bình thuốc
    for (const c of this.coins) { c.vy += 1800 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.y > -8) { c.y = -8; c.vy *= -0.35; c.vx *= 0.7; } c.t += dt;
      const dx = p.x - c.x, dy = (p.y - 60) - c.y, d = Math.hypot(dx, dy) || 1; if (c.t > (c.kind ? 0.7 : 0.35) && d < (c.kind ? 260 : 190) && !p.dead) { c.x += dx / d * 900 * dt; c.y += dy / d * 900 * dt; }
      if (d < 40 && c.t > 0.3 && !p.dead) { c.got = 1; this.pickup(c); } }
    this.coins = this.coins.filter((c) => !c.got && (c.t < 30 || c.kind));
    for (const f of b.f) if (f.mob && f.dead && f.deadT > 2.2) f.gone = true;
    for (const q of this.pois) if (q.k === 'chest' && q.open) q.t += dt;
    this.pois = this.pois.filter((q) => !(q.k === 'chest' && q.open && q.t > 10));
  }
  pickup(c) {
    const p = this.p, A = this.A, i = this.ri;
    if (!c.kind) { addGold(c.v); this.float('+' + c.v, p.x, p.y - 150, '#d9b46a'); sfx('coin'); return; }
    if (c.kind === 'seal') { A.seals[i] = (A.seals[i] || 0) + 1; const need = this.sealNeed(); this.toast(T('Ấn Trấn Hồn ', 'Soul Seal ') + Math.min(ADV_SEALS[i], A.seals[i]) + '/' + ADV_SEALS[i], 2.6, need ? T('Còn ', 'Need ') + need + T(' ấn nữa để phá kết giới trùm', ' more to break the boss barrier') : T('Kết giới trùm đã yếu đi — hãy tiến về đấu trường', 'The boss barrier weakens — head for the arena')); sfx('seal'); this.scene.event({ k: 'aura', x: p.x, y: p.y - 70, c: '#9a86c8' }, this.b); persist(); return; }
    if (c.kind === 'relic') { this.grantRelic(c.id); return; }
    if (c.kind === 'pot') { if (A.pot < A.potMax) { A.pot++; this.float(T('Thuốc +1', 'Potion +1'), p.x, p.y - 170, '#b8c8a8'); } else { addGold(30 + i * 20); this.float('+' + (30 + i * 20), p.x, p.y - 150, '#d9b46a'); } sfx('buy'); persist(); }
  }
  grantRelic(id) {
    const A = this.A, r = RELIC[id]; if (!r) return; const lv = A.relic[id] || 0;
    if (lv >= 3) { const g = 200 + this.ri * 120; addGold(g); this.toast(L(r) + ' ' + T('đã tối đa', 'is maxed'), 2.2, '+' + g + T(' vàng', ' gold')); return; }
    A.relic[id] = lv + 1; this.toast(L(r) + (lv ? ' · ' + T('Cấp ', 'Lv ') + (lv + 1) : ''), 3, (lv ? T('Bảo vật mạnh lên: ', 'Relic empowered: ') : T('Bảo vật mới: ', 'New relic: ')) + L({ vi: r.d, en: r.de }) + (lv ? ' ×' + (lv + 1) : ''));
    sfx('relic'); this.scene.event({ k: 'aura', x: this.p.x, y: this.p.y - 70, c: r.c, gold: true }, this.b); const pct = this.p.hp / this.p.maxHp; this.makePlayer(this.p.x, pct); persist(); achCheck();
  }
  randRelic(boost) { const A = this.A, pool = ADV_RELICS.filter((r) => r.r <= this.ri && (A.relic[r.id] || 0) < 3); if (!pool.length) return null; const w = pool.map((r) => (A.relic[r.id] ? 1 : 3) + (boost && r.r === this.ri ? 2 : 0)); let t = w.reduce((a, b) => a + b, 0) * rnd(); for (let k = 0; k < pool.length; k++) if ((t -= w[k]) < 0) return pool[k].id; return pool[0].id; }
  // đồ chưa có của cửa hàng vùng này: vũ khí / chiêu / giáp
  randGear() {
    const i = this.ri, L2 = [...WEAPONS.filter((w) => inShop('w', w, i) && w.price && !owns('w', w.id)).map((w) => ['w', w]), ...SKILLS.filter((k) => inShop('s', k, i) && k.price && !owns('s', k.id)).map((k) => ['s', k]), ...ARMORS.filter((a) => inShop('a', a, i) && !owns('a', a.id)).map((a) => ['a', a])];
    if (!L2.length) return null; const armor = L2.filter((x) => x[0] === 'a'); return armor.length && rnd() < 0.35 ? pickR(armor) : pickR(L2);
  }
  gMul() { return (1 + (this.rs.gold || 0) / 100) * (this.buff && this.buff.id === 'fortune' ? 1.6 : 1) * (this.ev && this.ev.k === 'moon' ? 1.5 : 1); }
  qTick(k, f) {
    const A = this.A, i = this.ri, N = ADV_NPC[i], qs = A.q[i]; if (!qs || !qs.on) return; const Q = N.q[qs.i]; if (!Q || Q.k !== k || qs.got >= Q.n) return;
    if (k === 'kill' && f && !(Q.t === 'bandit' ? !f.beast : f.beast === Q.t)) return;
    qs.got++; if (qs.got >= Q.n) { this.toast(T('Nhiệm vụ hoàn thành', 'Quest complete'), 2.6, T('Về trại gặp ', 'Return to ') + L(N)); sfx('level'); } else this.float(qs.got + '/' + Q.n, this.p.x, this.p.y - 190, '#cfc6b4');
  }
  // trúng đòn: thuộc tính tinh anh, bảo vật hút máu / phản đòn (main.js gọi cho mọi sự kiện 'hit' trong Phiêu lưu)
  onHit(e) {
    const b = this.b, p = this.p; if (!e || !p) return; const d = b.f.find((q) => q.id === e.f), a = e.by != null ? b.f.find((q) => q.id === e.by) : null; if (!d) return; const dmg = e.dmg || 0, Rs = this.rs || {};
    if (d.aff) d.hitT = b.t;
    if (a && a.aff && a.aff.length && d === p) {
      if (a.aff.includes('vamp') && !a.dead) a.hp = Math.min(a.maxHp, a.hp + dmg * 0.35);
      if (a.aff.includes('burn')) { p.fx.burn = Math.max(p.fx.burn, 2); p.fx.burnDps = Math.max(p.fx.burnDps || 0, 10 + this.ri * 2.5); }
      if (a.aff.includes('frost')) p.fx.slow = Math.max(p.fx.slow, 1.4);
    }
    if (a === p && d.team === 1) {
      if (d.aff && d.aff.includes('thorns') && !p.dead && b.t - (this.thT || -9) > 0.25) { this.thT = b.t; p.hp = Math.max(1, p.hp - dmg * 0.15); }
      if (Rs.leech && !p.dead) p.hp = Math.min(p.maxHp, p.hp + dmg * Rs.leech / 100);
      if (Rs.elite && (d.elite || d.boss) && !d.dead) d.hp = Math.max(1, d.hp - dmg * Rs.elite / 100);
    }
    if (d === p && a && a.team === 1 && Rs.thorns && e.w && !a.dead) a.hp = Math.max(1, a.hp - dmg * Rs.thorns / 100);
  }
  onDie(e) {
    const f = this.b.f.find((q) => q.id === e.f); if (!f || !f.mob || f.team !== 1) return; const R = this.R, A = this.A, i = this.ri;
    if (f.boss) { const tier = f.bossTier || 0, first = !(A.boss[i]), g = Math.round(260 * (i + 1) * (1 + tier * 0.5) * this.gMul()); A.boss[i] = tier + 1; this.bossF = null; this.drop(f.x, g, 14); this.gainXp(Math.round(xpNeed(A.lv) * 0.6)); this.qTick('boss');
      if (first) { A.unlocked = Math.max(A.unlocked, Math.min(REGIONS.length - 1, i + 1)); S.stats.bosses++; Hub.unlock('boss1'); if (R.map === 'void') Hub.unlock('voidking'); if (i === REGIONS.length - 1) this.epiT = 4.5; const rid = this.randRelic(true); if (rid) this.coins.push({ x: f.x, y: -80, vx: 0, vy: -700, v: 0, t: 0, kind: 'relic', id: rid });
        this.toast(T('ĐÃ HẠ TRÙM', 'BOSS DEFEATED'), 4, i < REGIONS.length - 1 ? T('Cổng sang ', 'The gate to ') + regionName(i + 1) + T(' đã mở', ' is open') : T('Chiến Hồn đã yên nghỉ. Ấn Trấn Hồn đang đập trong ngực bạn.', 'The War Souls rest at last. The Soul Seal beats within your chest.')); }
      else { this.toast(T('Thắng thách đấu +', 'Challenge won +') + (tier + 1), 3, T('Vùng này trở nên nguy hiểm hơn — phần thưởng cũng lớn hơn', 'This land grows deadlier — and richer')); if (rnd() < 0.5) { const rid = this.randRelic(); if (rid) this.coins.push({ x: f.x, y: -80, vx: 0, vy: -700, v: 0, t: 0, kind: 'relic', id: rid }); } }
      if (tier + 1 >= 5) Hub.unlock('tier5');
      persist(); achCheck(); return; }
    const thr = this.threat(), gold = Math.round((5 + R.lv * 2.5) * (f.elite ? 4 : 1) * (f.champ ? 2 : 1) * (f.beast === 'golem' ? 2 : 1) * thr * this.gMul());
    const gap = Math.max(0, A.lv - (R.lv + 4)), xp = Math.round((6 + R.lv * 3) * (f.elite ? 3 : 1) * (f.champ ? 2 : 1) * thr * (1 + (this.rs.xp || 0) / 100) * Math.max(0.2, 1 - gap * 0.1));
    this.drop(f.x, gold, f.elite ? 6 : 2); this.gainXp(xp); A.kills++; const bt = A.bounty[i] || (A.bounty[i] = { tier: 0, got: 0 }); bt.got++;
    if (this.rs.rage && !this.p.dead && !this.p.fx.rage) this.p.rage = Math.min(100, this.p.rage + this.rs.rage);
    this.qTick('kill', f);
    if (f.elite) { A.stat.elites++; this.qTick('elite', f);
      if (f.seal || this.sealNeed() > this.coins.filter((c) => c.kind === 'seal').length) this.coins.push({ x: f.x, y: -80, vx: (rnd() - 0.5) * 200, vy: -650, v: 0, t: 0, kind: 'seal' });
      if (rnd() < (f.champ ? 0.6 : 0.12)) { const rid = this.randRelic(); if (rid) this.coins.push({ x: f.x, y: -80, vx: (rnd() - 0.5) * 200, vy: -700, v: 0, t: 0, kind: 'relic', id: rid }); }
      if (rnd() < 0.3) this.coins.push({ x: f.x, y: -80, vx: (rnd() - 0.5) * 300, vy: -600, v: 0, t: 0, kind: 'pot' }); }
    else if (rnd() < 0.04) this.coins.push({ x: f.x, y: -80, vx: (rnd() - 0.5) * 300, vy: -600, v: 0, t: 0, kind: 'pot' });
    if (A.kills >= 100) Hub.unlock('hunter'); if (f.elite) Hub.unlock('elite');
  }
  drop(x, total, n) { const each = Math.max(1, Math.round(total / n)); for (let k = 0; k < n; k++) this.coins.push({ x, y: -60, vx: (rnd() - 0.5) * 420, vy: -500 - rnd() * 300, v: k === n - 1 ? Math.max(1, total - each * (n - 1)) : each, t: 0 }); }
  gainXp(n) { const A = this.A; A.xp += n; let up = false; while (A.xp >= xpNeed(A.lv) && A.lv < 60) { A.xp -= xpNeed(A.lv); A.lv++; up = true; } if (up) { const pct = this.p.hp / this.p.maxHp; this.makePlayer(this.p.x, Math.min(1, pct + 0.5)); this.toast(T('LÊN CẤP ', 'LEVEL UP ') + A.lv + '!', 2.2); sfx('level'); this.scene.event({ k: 'aura', x: this.p.x, y: this.p.y - 70, c: '#c8a464' }); if (A.lv >= 20) Hub.unlock('lv20'); } persist(); if (up) achCheck(); }
  // hồi kết thật: hiện một lần khi hạ trùm vùng cuối lần đầu
  epilogue() {
    this.paused = true; Input.active = false; const done = () => { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); };
    sfx('levelup'); this.scene.flash = 0.35; this.scene.flashC = '#ffe8b0';
    UI.shop({ title: T('Hồi Kết · Ấn Trấn Hồn', 'Epilogue · The Soul Seal'), note: ADV_EPILOGUE.map((l) => '<i>' + esc(P2(l)) + '</i>').join('<br><br>'),
      items: () => [{ icon: '<span class="ic" style="--c:#ffd34e">◈</span>', name: T('Người Giữ Ấn', 'Keeper of the Seal'), desc: T('Bạn đã đi hết câu chuyện. Các trùm vẫn chờ ở bệ thách đấu, mỗi bậc mạnh hơn và thưởng lớn hơn.', 'You have reached the end of the tale. The bosses still await at their altars — each tier deadlier, each reward richer.'), label: T('Tiếp tục', 'Continue'), can: true, open: () => { UI.hide(); done(); } }],
      close: done });
  }
  resumeFromMenu() { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); }
  // ---------- rương ----------
  openChest(q) {
    const A = this.A, i = this.ri, p = this.p, C = CHEST[q.tier], luck = 1 + (this.rs.loot || 0) / 100; q.open = true; q.t = 0;
    if (q.mimic) { q.t = 99; const f = this.mkMob(pickR(this.R.mob), q.x, { elite: true }); f.ctrl = 'ai'; f.aggro = 1500; f.tagN = T('Rương Ma', 'Mimic'); f.tagL = T('CẤP ', 'LV ') + (this.R.lv + 2); this.b.add(f); this.b.emit({ k: 'poof', x: q.x, y: -60 }); this.toast(T('RƯƠNG MA!', 'MIMIC!'), 2, T('Cái rương có răng…', 'The chest had teeth…')); sfx('mimic'); this.scene.shake = 8; return; }
    A.stat.chests++; this.qTick('chest'); sfx('chest' + (q.tier || 0)); this.scene.event({ k: 'aura', x: q.x, y: -40, c: q.tier === 2 ? '#d8b064' : q.tier ? '#b8c0c8' : '#c8b08a', gold: q.tier === 2 }, this.b);
    const g = Math.round((20 + this.R.lv * 8) * C.g * this.threat() * this.gMul()); this.drop(q.x, g, 4 + q.tier * 3); const got = [];
    const push = (kind, id) => this.coins.push({ x: q.x, y: -60, vx: (rnd() - 0.5) * 260, vy: -720, v: 0, t: 0, kind, id });
    if (this.sealNeed() > 0 && rnd() < C.seal && !this.coins.some((c) => c.kind === 'seal')) { push('seal'); got.push(T('Ấn Trấn Hồn', 'Soul Seal')); }
    if (rnd() < C.relic * luck) { const rid = this.randRelic(q.tier === 2); if (rid) { push('relic', rid); got.push(L(RELIC[rid])); } }
    if (rnd() < C.gear * luck) { const G = this.randGear(); if (G) { const [k, it] = G; grant(k, it.id); got.push(T('Tìm thấy: ', 'Found: ') + L(it)); if (k === 'a' && !S.loadP.gear.some((x) => ARMOR[x] && ARMOR[x].slot === it.slot)) S.loadP.gear.push(it.id); }
      else { const b2 = Math.round(g * 0.8); this.drop(q.x, b2, 3); } }
    if (rnd() < C.pot) push('pot');
    this.toast(L(C), 2.4, got.length ? got.join(' · ') : '+' + g + T(' vàng', ' gold')); persist();
  }
  // ---------- cửa hàng / hội thoại ----------
  open(s) {
    const i = this.ri, A = this.A; this.paused = true; Input.active = false; const resume = () => { this.paused = false; Input.active = true; }; const close = () => { resume(); this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); };
    if (s.k === 'portal') { resume(); this.enter(i + 1 <= A.unlocked ? i + 1 : i); return; }
    if (s.k === 'altar') { resume(); const tier = A.boss[i] || 1; this.spawnBoss(tier); return; }
    if (s.k === 'chest') { resume(); this.openChest(s); return; }
    if (s.k === 'shrine') { resume(); s.used = true; this.buff = { id: s.s.id, t: s.s.t, t0: s.s.t }; A.stat.shrines++; this.qTick('shrine'); this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); sfx('shrine'); this.scene.event({ k: 'aura', x: s.x, y: -80, c: s.s.c, gold: true }, this.b); this.toast(L(s.s), 2.6, L({ vi: s.s.d, en: s.s.de })); persist(); return; }
    const gold = () => S.gold; let o = null;
    if (s.k === 'sage') o = this.sageMenu();
    if (s.k === 'merchant') o = this.merchantMenu(s);
    if (s.k === 'smith') o = { title: T('Lò Rèn', 'Smithy') + ' · ' + regionName(i), note: T('Vũ khí đặc trưng của vùng này. Rèn vũ khí đang cầm để tăng 6% sát thương mỗi cấp (vùng càng sâu rèn được càng cao).', 'Weapons unique to this land. Forge your current weapon for +6% damage per level (deeper lands forge higher).'), equip: true,
      items: () => { const build = () => WEAPONS.filter((w) => inShop('w', w, i) && w.price).map((w) => { const own = owns('w', w.id); return { it: w, icon: icon('w', w), name: L(w), desc: wStats(w) + (w.d ? '<br>' + esc(L({ vi: w.d, en: w.de })) : '') + inspTxt(w), label: own ? T('Đã có', 'Owned') : '💰 ' + w.price, done: own, can: gold() >= w.price, buy: () => { addGold(-w.price); grant('w', w.id); S.loadP.w = w.id; Hub.toast(T('Đã trang bị ', 'Equipped ') + L(w)); if (S.owned.w.length >= 15) Hub.unlock('arsenal'); } }; });
        const list = gshop('w', build, () => o);
        const cw = validLoad(S.loadP, true).w, lv = wLv(cw), cap = Math.min(10, 3 + i), w = WEAPON[cw], cost = wUpCost(w, lv);
        list.unshift({ icon: icon('w', w), name: T('Rèn: ', 'Forge: ') + L(w) + ' +' + lv + ' → +' + (lv + 1), desc: T('Sát thương +6%. Giới hạn ở vùng này: +', 'Damage +6%. Limit in this land: +') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.wlv[cw] = lv + 1; if (lv + 1 >= 10) Hub.unlock('forge10'); } });
        return list; } };
    if (s.k === 'scroll') o = { title: T('Tàng Kinh Các', 'Scroll Hall') + ' · ' + regionName(i), note: T('Bí kíp chiêu thức của vùng này, và nâng cấp chiêu đã học (+15% sát thương, −6% hồi chiêu mỗi cấp).', 'Skill scrolls of this land, plus upgrades for learned skills (+15% damage, −6% cooldown per level).'), equip: true,
      items: () => { const cap = Math.min(SKILL_MAX, 2 + Math.floor(i / 2)); const build = () => SKILLS.filter((k) => inShop('s', k, i) && k.price).map((k) => { const own = owns('s', k.id); return { it: k, icon: icon('s', k), name: L(k), desc: esc(L({ vi: k.d, en: k.de })) + '<br><i>' + sStats(k) + '</i>' + inspTxt(k), label: own ? T('Đã học', 'Learned') : '💰 ' + k.price, done: own, can: gold() >= k.price, buy: () => { addGold(-k.price); grant('s', k.id); if (S.loadP.s.length < 4) S.loadP.s.push(k.id); Hub.toast(T('Đã học ', 'Learned ') + L(k)); } }; });
        const list = gshop('s', build, () => o);
        for (const id of S.owned.s) { const k = SKILL[id]; if (!k) continue; const lv = skLv(id), cost = skillUpCost(k, lv); list.push({ icon: icon('s', k), name: T('Luyện: ', 'Train: ') + L(k) + ' Lv' + lv + ' → ' + (lv + 1), desc: T('Giới hạn ở vùng này: Lv', 'Limit in this land: Lv') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.slv[id] = lv + 1; if (lv + 1 >= 5) Hub.unlock('skill5'); } }); }
        return list; } };
    if (s.k === 'armor') o = { title: T('Tiệm Giáp', 'Armory') + ' · ' + regionName(i), note: T('Giáp của vùng này. Mua xong sẽ tự mặc vào ô tương ứng.', 'Armor from this land. Bought pieces are worn automatically.'), equip: true,
      items: () => ARMORS.filter((a) => inShop('a', a, i)).map((a) => { const own = owns('a', a.id), worn = S.loadP.gear.includes(a.id); return { icon: icon('a', a), name: L(a), desc: statTxt(a.st), label: own ? (worn ? T('Đang mặc', 'Worn') : T('Mặc', 'Wear')) : '💰 ' + a.price, done: worn, can: own || gold() >= a.price, buy: () => { if (!own) { addGold(-a.price); grant('a', a.id); } S.loadP.gear = S.loadP.gear.filter((g) => ARMOR[g] && ARMOR[g].slot !== a.slot).concat(a.id); if (S.loadP.gear.length >= 4) Hub.unlock('fullset'); } }; }) };
    if (s.k === 'train') o = { title: T('Võ Đường', 'Dojo') + ' · ' + regionName(i), note: T('Rèn luyện vĩnh viễn, áp dụng cho Phiêu lưu và Chiến dịch. Vùng càng sâu thầy càng dạy được cao.', 'Permanent training for Adventure and Campaign. Deeper lands have better masters.'),
      items: () => TRAIN.map(([id, vi, en, dvi, den, max, base]) => { const lv = S.train[id] || 0, cap = Math.min(max, 2 + i * 1.2 | 0), cost = trainCost(base, lv); return { icon: '<span class="ic" style="--c:#ffd34e">' + { hp: '❤', atk: '💪', en: '🌀', def: '🪨' }[id] + '</span>', name: (Hub.lang() === 'en' ? en : vi) + ' ' + lv + '/' + max, desc: (Hub.lang() === 'en' ? den : dvi) + T(' mỗi cấp · giới hạn ở đây: ', ' per level · limit here: ') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.train[id] = lv + 1; } }; }) };
    if (s.k === 'bounty') { const bt = A.bounty[i] || (A.bounty[i] = { tier: 0, got: 0 }); const need = 8 + bt.tier * 4, rew = Math.round((100 + i * 70) * (1 + bt.tier * 0.35));
      o = { title: T('Bảng Truy Nã', 'Bounty Board') + ' · ' + regionName(i), note: T('Hạ quái trong vùng này để nhận thưởng. Mỗi lần hoàn thành, truy nã mới khó hơn và thưởng lớn hơn.', 'Defeat monsters in this land for a reward. Each completed bounty is harder and pays more.'),
        items: () => [{ icon: '<span class="ic" style="--c:#c9a46a">📋</span>', name: T('Truy nã cấp ', 'Bounty tier ') + (bt.tier + 1) + ': ' + T('hạ ', 'defeat ') + need + T(' quái', ' monsters'), desc: T('Tiến độ: ', 'Progress: ') + Math.min(bt.got, need) + '/' + need + ' · ' + T('Thưởng ', 'Reward ') + '💰' + rew + (bt.tier % 3 === 2 ? ' + 🧪' : ''), label: bt.got >= need ? T('Nhận thưởng', 'Claim') : Math.min(bt.got, need) + '/' + need, can: bt.got >= need, why: T('Chưa đủ số quái', 'Not enough kills yet'), buy: () => { addGold(rew); bt.got -= need; if (bt.tier % 3 === 2 && A.potMax < POT_MAX) { A.potMax++; A.pot = A.potMax; Hub.toast(T('Bầu thuốc lớn hơn: ', 'Bigger potion belt: ') + A.potMax); } bt.tier++; sfx('level'); } }] }; }
    if (s.k === 'way') o = { title: T('Đá Dịch Chuyển', 'Waystone'), note: T('Đi nhanh tới trại của vùng đã mở. Mỗi vùng bán đồ khác nhau.', 'Travel to the camp of any unlocked land. Each land sells different gear.'),
      items: () => REGIONS.map((r, j) => ({ icon: '<span class="ic" style="--c:' + MAP[r.map].sky[2] + '">' + (j <= A.unlocked ? '🌀' : '🔒') + '</span>', name: (j + 1) + '. ' + L(r), desc: T('Cấp vùng ', 'Area level ') + r.lv + (A.boss[j] ? ' · ' + T('Đã hạ trùm', 'Boss defeated') + (A.boss[j] > 1 ? ' (+' + (A.boss[j] - 1) + ')' : '') : j <= A.unlocked ? ' · ◈ ' + Math.min(ADV_SEALS[j], A.seals[j] || 0) + '/' + ADV_SEALS[j] : '') + ' · ' + this.qTxt(j, true), label: j === i ? T('Đang ở đây', 'You are here') : j <= A.unlocked ? T('Đi', 'Go') : '🔒', done: j === i, can: j <= A.unlocked, why: T('Hạ trùm vùng trước để mở', 'Defeat the previous boss first'), buy: () => { UI.hide(); this.paused = false; Input.active = true; this.enter(j); } })) };
    if (!o) { resume(); return; }
    o.close = o.close || close; sfx('ui'); UI.shop(o);
  }
  qTxt(j, short) { const A = this.A, N = ADV_NPC[j], qs = A.q[j] || { i: 0 }; return '📜 ' + Math.min(qs.i, N.q.length) + '/' + N.q.length + (short ? '' : ''); }
  qName(Q) { if (Q.k === 'kill') { const bn = this.R && this.R.bn && this.R.bn[Q.t]; return T('Hạ ', 'Defeat ') + Q.n + ' ' + (Q.t === 'bandit' ? T('kẻ cướp', 'bandits') : bn ? P2(bn) : L(BEASTS[Q.t])); } if (Q.k === 'elite') return T('Hạ ', 'Defeat ') + Q.n + T(' tinh anh ★', ' ★ elites'); if (Q.k === 'chest') return T('Mở ', 'Open ') + Q.n + T(' rương', ' chests'); if (Q.k === 'shrine') return T('Cầu phúc ở ', 'Pray at ') + Q.n + T(' miếu', ' shrines'); return T('Hạ trùm vùng', 'Defeat the land\'s boss'); }
  rwTxt(rw) { const a = ['💰' + rw.g, '✦' + rw.xp + ' XP']; if (rw.pot) a.push('🧪 +1 ' + T('ô bình', 'potion slot')); if (rw.relic) a.push(RELIC[rw.relic].ic + ' ' + L(RELIC[rw.relic])); return a.join(' · '); }
  sageMenu() {
    const i = this.ri, A = this.A, N = ADV_NPC[i], qs = A.q[i] || (A.q[i] = { i: 0, got: 0, on: false });
    const mk = () => { const line = this.loreI === 0 ? N.hi : N.lore[(this.loreI - 1) % N.lore.length];
      const o = { title: L(N) + ' · ' + regionName(i), leave: T('Tạm biệt', 'Farewell'), note: '<i>“' + esc(P2(line)) + '”</i>',
        items: () => { const out = [], Q = N.q[qs.i];
          if (!Q) out.push({ icon: '<span class="ic" style="--c:#7cf29a">✔</span>', name: T('Đã giúp xong mọi việc', 'All tasks done'), desc: T('Cảm ơn ngươi. Vùng đất này sẽ nhớ tên ngươi.', 'Thank you. This land will remember your name.'), label: '✔', done: true });
          else { const fin = qs.on && qs.got >= Q.n;
            out.push({ icon: '<span class="ic" style="--c:#f3d58c">' + (fin ? '?' : '!') + '</span>', name: T('Nhiệm vụ ', 'Quest ') + (qs.i + 1) + '/' + N.q.length + ': ' + this.qName(Q), desc: '<i>“' + esc(P2([Q.vi, Q.en])) + '”</i><br>' + T('Thưởng: ', 'Reward: ') + this.rwTxt(Q.rw) + (qs.on ? '<br>' + T('Tiến độ: ', 'Progress: ') + Math.min(qs.got, Q.n) + '/' + Q.n : ''),
              label: !qs.on ? T('Nhận việc', 'Accept') : fin ? T('Nhận thưởng', 'Claim') : Math.min(qs.got, Q.n) + '/' + Q.n, can: !qs.on || fin, why: T('Chưa xong việc', 'Not done yet'),
              buy: () => { if (!qs.on) { qs.on = true; qs.got = 0; if (Q.k === 'boss' && A.boss[i]) qs.got = Q.n; return; } const rw = Q.rw; addGold(rw.g); this.gainXp(rw.xp); if (rw.pot && A.potMax < POT_MAX) { A.potMax++; A.pot = A.potMax; } if (rw.relic) this.grantRelic(rw.relic); qs.i++; qs.on = false; qs.got = 0; A.stat.quests++; sfx('level'); } }); }
          out.push({ icon: '<span class="ic" style="--c:#9fe3ff">💬</span>', name: T('Hỏi chuyện', 'Ask about this land'), desc: T('Nghe kể về vùng đất, trùm và cách đối phó.', 'Hear about the land, its boss and how to face it.'), label: T('Nghe ▸', 'Listen ▸'), can: true, open: () => { this.loreI++; UI.shop(mk()); } });
          const need = this.sealNeed(); out.push({ icon: '<span class="ic" style="--c:#b48aff">◈</span>', name: T('Ấn Trấn Hồn: ', 'Soul Seals: ') + (A.boss[i] ? T('kết giới đã phá', 'barrier broken') : Math.min(ADV_SEALS[i], A.seals[i] || 0) + '/' + ADV_SEALS[i]), desc: need ? T('Tinh anh ★ thường mang ấn; rương sắt và rương vàng cũng có thể chứa ấn.', 'Elites ★ often carry seals; iron and golden chests may hold one too.') : T('Đấu trường trùm đã mở.', 'The boss arena is open.'), label: need ? '◈ ' + need : '✔', done: !need, can: false, why: T('Hạ tinh anh ★ hoặc mở rương để tìm ấn', 'Defeat ★ elites or open chests to find seals') });
          out.push({ icon: '<span class="ic" style="--c:#ffd34e">🏺</span>', name: T('Bảo vật đã có: ', 'Relics found: ') + Object.keys(A.relic).length + '/' + ADV_RELICS.length, desc: T('Bảo vật cho chỉ số vĩnh viễn trong Phiêu lưu. Nhặt trùng sẽ lên cấp (tối đa 3).', 'Relics grant permanent Adventure bonuses. Duplicates level them up (max 3).'), label: T('Xem ▸', 'View ▸'), can: true, open: () => UI.shop(this.relicMenu(() => UI.shop(mk()))) });
          return out; } };
      o.close = () => { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); }; return o; };
    return mk();
  }
  relicMenu(back) {
    const A = this.A;
    return { title: T('Bảo vật', 'Relics'), note: T('Tìm trong rương, trên tinh anh, trùm, hoặc mua của Lão Hàng Rong. Vùng sâu hơn có bảo vật hiếm hơn.', 'Found in chests, on elites and bosses, or bought from the peddler. Deeper lands hide rarer relics.'), close: back,
      items: () => ADV_RELICS.map((r) => { const lv = A.relic[r.id] || 0; return { icon: '<span class="ic" style="--c:' + r.c + '">' + (lv ? r.ic : '?') + '</span>', name: lv ? L(r) + ' · ' + T('Cấp ', 'Lv ') + lv + '/3' : '???', desc: lv ? L({ vi: r.d, en: r.de }) + T(' mỗi cấp', ' per level') : T('Xuất hiện từ ', 'Appears from ') + regionName(r.r), label: lv ? '★'.repeat(lv) + '☆'.repeat(3 - lv) : '🔒', done: lv > 0, can: false, why: T('Chưa tìm thấy', 'Not found yet') }; }) };
  }
  merchantMenu(m) {
    const i = this.ri, A = this.A, gold = () => S.gold, potC = 40 + i * 25, beltC = 350 * (A.potMax - 2) + i * 60, relC = 700 + i * 300, mapC = 220 + i * 90, sealC = 600 + i * 220;
    return { title: L(m) + ' · ' + regionName(i), note: '<i>“' + esc(P2(pickR(ADV_CHAT.merchant))) + '”</i>',
      items: () => { const out = [];
        out.push({ icon: '<span class="ic" style="--c:#7cf29a">🧪</span>', name: T('Bình hồi phục', 'Healing potion') + ' (' + A.pot + '/' + A.potMax + ')', desc: T('Hồi 25% máu ngay và thêm máu trong vài giây. Phím X / nút 🧪. Tự đầy lại khi về trại.', 'Restores 25% health at once, more over a few seconds. Key X / 🧪 button. Refills at camp.'), label: A.pot >= A.potMax ? T('Đầy', 'Full') : '💰 ' + potC, done: A.pot >= A.potMax, can: gold() >= potC, buy: () => { addGold(-potC); A.pot++; } });
        if (A.potMax < POT_MAX) out.push({ icon: '<span class="ic" style="--c:#7cf29a">🎽</span>', name: T('Đai đeo bình', 'Potion belt') + ' ' + A.potMax + ' → ' + (A.potMax + 1), desc: T('Mang thêm một bình thuốc (vĩnh viễn).', 'Carry one more potion (permanent).'), label: '💰 ' + beltC, can: gold() >= beltC, buy: () => { addGold(-beltC); A.potMax++; A.pot = A.potMax; } });
        if (m.relic) { const r = RELIC[m.relic], lv = A.relic[r.id] || 0; out.push({ icon: '<span class="ic" style="--c:' + r.c + '">' + r.ic + '</span>', name: L(r) + (lv ? ' (' + T('Cấp ', 'Lv ') + lv + ' → ' + (lv + 1) + ')' : ''), desc: L({ vi: r.d, en: r.de }) + T(' mỗi cấp · chỉ một món', ' per level · one only'), label: '💰 ' + relC, can: gold() >= relC, buy: () => { addGold(-relC); m.relic = null; this.grantRelic(r.id); } }); }
        if (m.map) out.push({ icon: '<span class="ic" style="--c:#c9a46a">🗺</span>', name: T('Bản đồ kho báu', 'Treasure map'), desc: T('Đánh dấu một Rương Vàng ẩn trong vùng này.', 'Marks a hidden Golden Chest in this land.'), label: '💰 ' + mapC, can: gold() >= mapC, buy: () => { addGold(-mapC); m.map = false; const x = Math.max(this.camp + 400, Math.min(this.arena - 200, this.p.x + (rnd() < 0.5 ? -1 : 1) * (700 + rnd() * 500))); this.addChest(x, 2); Hub.toast(T('Rương Vàng đã hiện trên bản đồ nhỏ', 'Golden Chest marked on the minimap')); } });
        if (m.seal && this.sealNeed() > 0) out.push({ icon: '<span class="ic" style="--c:#b48aff">◈</span>', name: T('Ấn Trấn Hồn (hàng hiếm)', 'Soul Seal (rare)'), desc: T('Lão “nhặt được” ở đâu đó. Đừng hỏi.', 'He “found” it somewhere. Do not ask.'), label: '💰 ' + sealC, can: gold() >= sealC, buy: () => { addGold(-sealC); m.seal = false; A.seals[i] = (A.seals[i] || 0) + 1; } });
        return out; } };
  }
  // ---------- vẽ thế giới (đợt 8: đồ vật tả thực dựng sẵn theo ánh sáng bản đồ – advart.js) ----------
  drawWorld(c, WX, WY, z) {
    const gy = WY(0), T2 = this.scene.time, st = this.A.boss[this.ri] || 0, vw = this.api.vw(), Lt = this.scene.light || LT0, mid = this.scene.mapId || this.R.map, on = (x, m) => x > -m && x < vw + m;
    c.save();
    // cổng trại (cột gỗ + dây thừng + giấy) và đèn đá cạnh chiếu ẩn sĩ
    const cg = WX(this.camp); if (on(cg, 120)) drawSprite(c, sprite('campgate', Lt, mid), cg, gy, z);
    const lx = WX(this.stalls[6].x + 74); if (on(lx, 60)) { drawSprite(c, sprite('lantern', Lt, mid), lx, gy, z); const fl = 0.8 + 0.2 * Math.sin(T2 * 9 + 1.3); glow(c, lx, gy - 53 * z, 30 * z, '#ffb060', 0.55 * fl); flame(c, lx, gy - 50 * z, 6 * z, T2, 1.3); }
    // đấu trường trùm: cột đá có ổ Ấn, màn kết giới mờ, cờ
    const ax = WX(this.arena); if (ax < vw + 140) { const need = this.sealNeed(), tot = ADV_SEALS[this.ri], have = tot - need;
      if (need > 0) { const a = 0.16 + Math.sin(T2 * 1.6) * 0.04; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(glowImg('#8a78c0'), ax - 34 * z, gy - 460 * z, 68 * z, 520 * z); c.globalAlpha = a * 1.4; c.strokeStyle = 'rgba(176,160,220,0.5)'; c.lineWidth = 1; c.beginPath(); for (let k = 0; k < 4; k++) { const xx = ax + Math.sin(T2 * 0.7 + k * 1.9) * 10 * z, y0 = gy - ((T2 * 40 + k * 110) % 420) * z; c.moveTo(xx, y0); c.lineTo(xx + 2 * z, y0 - 60 * z); } c.stroke(); c.restore(); }
      for (const x of [ax, WX(this.W - 20)]) if (on(x, 60)) drawSprite(c, sprite('pillar', Lt, mid), x, gy, z);
      if (!st) for (let k = 0; k < tot; k++) { const yy = gy - (60 + k * 40) * z, lit = k < have, r = 6 * z; c.beginPath(); c.moveTo(ax, yy - r * 1.3); c.lineTo(ax + r, yy); c.lineTo(ax, yy + r * 1.3); c.lineTo(ax - r, yy); c.closePath(); c.fillStyle = lit ? '#9a86c0' : '#16141a'; c.fill(); c.strokeStyle = lit ? 'rgba(236,228,255,0.6)' : 'rgba(120,112,104,0.5)'; c.lineWidth = 1; c.stroke(); if (lit) glow(c, ax, yy, 16 * z, '#a890e0', 0.5 + 0.15 * Math.sin(T2 * 3 + k)); }
      if (this.bossF && !this.bossF.dead) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.18 + Math.sin(T2 * 4) * 0.05; c.drawImage(glowImg('#c8503a'), ax - 20 * z, gy - 460 * z, 40 * z, 520 * z); c.restore(); }
      if (on(ax, 120)) { const w = Math.sin(T2 * 2.2) * 3 * z; c.beginPath(); c.moveTo(ax + 15 * z, gy - 196 * z); c.lineTo(ax + 56 * z, gy - 194 * z + w * 0.3); c.lineTo(ax + 54 * z + w, gy - 132 * z); c.lineTo(ax + 15 * z, gy - 136 * z); c.closePath(); c.fillStyle = '#4a1c18'; c.fill(); c.strokeStyle = 'rgba(12,8,8,0.5)'; c.lineWidth = 1; c.stroke(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(ax + 15 * z, gy - 196 * z, 6 * z, 60 * z);
        c.strokeStyle = 'rgba(176,140,80,0.7)'; c.lineWidth = 1.4 * z; c.beginPath(); c.arc(ax + 35 * z + w * 0.5, gy - 166 * z, 9 * z, 0, 7); c.stroke(); glyph(c, 'crown', ax + 35 * z + w * 0.5, gy - 166 * z, 11 * z, 'rgba(176,140,80,0.75)'); } }
    // quầy hàng
    for (const s of this.stalls) { const x = WX(s.x); if (!on(x, 140)) continue; if ((s.k === 'altar' || s.k === 'portal') && !st) continue; this.drawStall(c, s, x, gy, z, T2, Lt, mid); }
    for (const q of this.pois) { const x = WX(q.x); if (!on(x, 140)) continue; if (q.k === 'chest') this.drawChest(c, q, x, gy, z, T2, Lt, mid); else if (q.k === 'shrine') this.drawShrine(c, q, x, gy, z, T2, Lt, mid); else if (q.k === 'merchant') { const cx = x + 70 * z; drawSprite(c, sprite('cart', Lt, mid), cx, gy, z); glow(c, cx + 56 * z, gy - 99 * z, 22 * z, '#ffb060', 0.5 + 0.08 * Math.sin(T2 * 7)); } }
    // vòng mảnh dưới chân tinh anh (màu thuộc tính đã dịu)
    for (const f of this.b.f) if (f.elite && !f.dead) { const x = WX(f.rx != null ? f.rx : f.x), y = WY(f.ry != null ? f.ry : f.y); if (!on(x, 100)) continue; const r = (f.hw * f.sc + 24) * z;
      c.strokeStyle = f.affM || (f.affM = al(calm(f.affC || '#c9573b', 0.45), 0.55)); c.globalAlpha = 0.55 + Math.sin(T2 * 3 + f.x) * 0.15; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y + 1, r, r * 0.2, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    // vật phẩm rơi: tiền đồng lỗ vuông, mảnh ấn tinh thể, hồ lô thuốc, bảo vật
    for (const k of this.coins) { const x = WX(k.x), y = WY(k.y); if (!on(x, 40)) continue;
      if (!k.kind) { const w = Math.max(0.8, Math.abs(Math.cos(k.t * 6)) * 6.4 * z); c.fillStyle = '#7a5a24'; c.beginPath(); c.ellipse(x, y, w + 0.8, 6.6 * z + 0.4, 0, 0, 7); c.fill(); c.fillStyle = '#b8924a'; c.beginPath(); c.ellipse(x, y, w, 6 * z, 0, 0, 7); c.fill(); if (w > 2.4) { c.fillStyle = '#2a1e10'; c.fillRect(x - w * 0.28, y - 1.6 * z, w * 0.56, 3.2 * z); c.fillStyle = 'rgba(255,240,200,0.5)'; c.fillRect(x - w * 0.6, y - 4.6 * z, w * 0.5, 1); } continue; }
      const bob = Math.sin(k.t * 3) * 3 * z, yy = y - 10 * z + bob;
      if (k.kind === 'seal') { glow(c, x, yy, 26 * z, '#9a86c8', 0.55); c.beginPath(); c.moveTo(x, yy - 13 * z); c.lineTo(x + 8 * z, yy - 1 * z); c.lineTo(x, yy + 13 * z); c.lineTo(x - 8 * z, yy); c.closePath(); c.fillStyle = '#5a4a7a'; c.fill(); c.beginPath(); c.moveTo(x, yy - 13 * z); c.lineTo(x + 8 * z, yy - 1 * z); c.lineTo(x, yy + 2 * z); c.closePath(); c.fillStyle = '#a894d0'; c.fill(); c.strokeStyle = 'rgba(16,12,20,0.6)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, yy - 13 * z); c.lineTo(x + 8 * z, yy - 1 * z); c.lineTo(x, yy + 13 * z); c.lineTo(x - 8 * z, yy); c.closePath(); c.stroke(); }
      else if (k.kind === 'pot') { glow(c, x, yy, 18 * z, '#9ab890', 0.35); c.fillStyle = '#3a2a1c'; c.fillRect(x - 1.6 * z, yy - 15 * z, 3.2 * z, 3 * z); c.fillStyle = '#5a6a4a'; c.beginPath(); c.arc(x, yy - 7 * z, 4 * z, 0, 7); c.arc(x, yy + 2 * z, 7 * z, 0, 7); c.fill(); c.fillStyle = 'rgba(230,240,220,0.45)'; c.beginPath(); c.ellipse(x - 2.6 * z, yy, 1.4 * z, 3 * z, 0.3, 0, 7); c.fill(); c.strokeStyle = '#8a3a2a'; c.lineWidth = 1.2 * z; c.beginPath(); c.moveTo(x - 3.4 * z, yy - 3.4 * z); c.lineTo(x + 3.4 * z, yy - 3.4 * z); c.stroke(); }
      else { const rc = calm(RELIC[k.id] ? RELIC[k.id].c : '#c8b890', 0.45); glow(c, x, yy, 26 * z, rc, 0.5); c.fillStyle = '#5a4630'; c.beginPath(); c.arc(x, yy, 7.4 * z, 0, 7); c.fill(); c.fillStyle = rc; c.beginPath(); c.arc(x, yy, 5.4 * z, 0, 7); c.fill(); c.strokeStyle = 'rgba(20,14,8,0.6)'; c.lineWidth = 0.8; c.stroke(); c.fillStyle = 'rgba(255,248,230,0.5)'; c.beginPath(); c.arc(x - 1.8 * z, yy - 1.8 * z, 1.6 * z, 0, 7); c.fill(); } }
    c.restore();
    // người trong trại + lão hàng rong
    const vis = (f) => { const x = WX(f.x); if (!on(x, 100)) return; const v = visOf(this.scene.vis, f); f.face = this.p.x < f.x ? -1 : 1; c.save(); c.translate(x, gy); c.scale(z * f.face * 0.95, z * 0.95); drawHuman(c, f, v, T2, { noWeapon: f.stall !== 'sage', light: Lt, rim: this.scene.map && this.scene.map.fog }); c.restore(); };
    for (const f of this.npcs) vis(f); for (const q of this.pois) if (q.f) vis(q.f);
  }
  drawStall(c, s, x, gy, z, T2, Lt, mid) {
    const k = s.k === 'sage' ? 'sage' : s.k; drawSprite(c, sprite(k, Lt, mid), x, gy, z);
    if (k === 'smith') { const fl = 0.75 + 0.15 * Math.sin(T2 * 11) + 0.1 * Math.sin(T2 * 23.7); glow(c, x - 45 * z, gy - 30 * z, 46 * z, '#e8702a', 0.6 * fl); flame(c, x - 50 * z, gy - 21 * z, 10 * z, T2, 0.3); flame(c, x - 40 * z, gy - 21 * z, 8 * z, T2, 2.1); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,150,70,' + (0.5 * fl).toFixed(2) + ')'; c.fillRect(x - 58 * z, gy - 23 * z, 26 * z, 3 * z); c.restore(); }
    else if (k === 'way') { const a = 0.35 + 0.2 * Math.sin(T2 * 1.7); glow(c, x, gy - 98 * z, 42 * z, '#8ab8d8', a * 0.7); c.save(); c.translate(x, gy); c.scale(z, z); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(150,200,230,' + a.toFixed(2) + ')'; c.lineWidth = 1.1; waystoneGlyph(c); c.restore(); }
    else if (k === 'sage') { const fl = 0.85 + 0.15 * Math.sin(T2 * 3.1); glow(c, x - 59 * z, gy - 116 * z, 40 * z, '#ffae5a', 0.6 * fl); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,190,110,' + (0.35 * fl).toFixed(2) + ')'; c.fillRect(x - 67 * z, gy - 127 * z, 16 * z, 22 * z); c.restore(); }
    else if (k === 'altar') { glow(c, x, gy - 80 * z, 46 * z, '#e8702a', 0.55); flame(c, x, gy - 76 * z, 22 * z, T2, 0.7); flame(c, x - 7 * z, gy - 76 * z, 13 * z, T2, 2.3); flame(c, x + 7 * z, gy - 76 * z, 14 * z, T2, 4.1); }
    else if (k === 'portal') { const nx = this.ri + 1 <= this.A.unlocked && this.ri + 1 < REGIONS.length, a = nx ? 0.45 + 0.1 * Math.sin(T2 * 1.3) : 0.12; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(glowImg(nx ? '#b0a8d0' : '#807870'), x - 58 * z, gy - 210 * z, 116 * z, 210 * z);
      if (nx) { c.strokeStyle = 'rgba(210,200,240,0.25)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 4; i++) { const r = (18 + i * 12) * z; c.ellipse(x, gy - 104 * z, r * 0.8, r * 1.6, 0, T2 * (0.4 + i * 0.15), T2 * (0.4 + i * 0.15) + 2.2); } c.stroke(); } c.restore(); }
    else if (k === 'bounty') { const bt = this.A.bounty[this.ri]; if (bt && bt.got >= 8 + bt.tier * 4) { const a = 0.6 + 0.3 * Math.sin(T2 * 3); glow(c, x, gy - 100 * z, 50 * z, '#e08a6e', a * 0.4); c.globalAlpha = a; glyph(c, 'seal', x, gy - 182 * z, 12 * z, '#e08a6e'); c.globalAlpha = 1; } }
  }
  drawChest(c, q, x, gy, z, T2, Lt, mid) {
    const a = q.open ? Math.max(0, 1 - Math.max(0, q.t - 8) / 2) : 1; if (a <= 0) return;
    const sh = q.mimic && !q.open ? Math.sin(T2 * 30) * (Math.sin(T2 * 1.3) > 0.85 ? 1.6 : 0) * z : 0;
    if (!q.open && q.tier === 2) glow(c, x, gy - 22 * z, 46 * z, '#d8a850', 0.3 + Math.sin(T2 * 2.4) * 0.08);
    c.save(); c.globalAlpha = a; drawSprite(c, sprite('chest', Lt, mid, q.tier), x + sh, gy, z);
    const L = sprite('lid', Lt, mid, q.tier); if (L) { c.translate(x + sh - 30 * z, gy - 34 * z); c.rotate(q.open ? -Math.min(1.9, q.t * 8) : 0); c.drawImage(L.c, -L.ax * z, -L.ay * z, L.w * z, L.h * z); }
    c.restore();
    if (q.open && q.t < 1.6) glow(c, x, gy - 50 * z, 70 * z, q.tier === 2 ? '#e8c070' : '#d8c8a8', 0.7 * (1 - q.t / 1.6));
  }
  drawShrine(c, q, x, gy, z, T2, Lt, mid) {
    drawSprite(c, sprite('shrine', Lt, mid, q.s.c), x, gy, z, q.used ? 0.85 : 1);
    if (!q.used) { const col = calm(q.s.c, 0.4); glow(c, x, gy - 46 * z, 36 * z, mx(col, '#ffb060', 0.5), 0.55 + 0.1 * Math.sin(T2 * 5)); flame(c, x, gy - 34 * z, 9 * z, T2, q.x * 0.01); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(210,204,196,0.16)'; c.lineWidth = 1.2 * z; c.beginPath(); for (let k = 0; k < 3; k++) { const sx = x + (k - 1) * 2 * z; c.moveTo(sx, gy - 38 * z); c.bezierCurveTo(sx + Math.sin(T2 + k) * 6 * z, gy - 70 * z, sx - Math.sin(T2 * 1.3 + k) * 6 * z, gy - 96 * z, sx + Math.sin(T2 * 0.7 + k) * 5 * z, gy - 124 * z); } c.stroke(); c.restore(); }
  }
  // lời thoại: tấm kính tối, viền chỉ ngà, chữ nghiêng có chân, đuôi nhỏ – giữ trong màn hình
  bubble(c, s, x, y, z, vw) {
    const fs = 12.5; c.font = 'italic 400 ' + fs + 'px ' + SERIF; const maxW = 230, words = s.split(' '), lines = []; let ln = '';
    for (const w of words) { const t = ln ? ln + ' ' + w : w; if (c.measureText(t).width > maxW && ln) { lines.push(ln); ln = w; } else ln = t; } if (ln) lines.push(ln);
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 24, h = lines.length * (fs + 5) + 13, bx = Math.max(8, Math.min(vw - w - 8, x - w / 2)), by = Math.max(70, y - h);
    c.fillStyle = 'rgba(12,10,9,0.78)'; c.fillRect(bx, by, w, h); c.strokeStyle = 'rgba(236,230,218,0.26)'; c.lineWidth = 1; c.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
    const tx = Math.max(bx + 10, Math.min(bx + w - 10, x)); c.beginPath(); c.moveTo(tx - 5, by + h); c.lineTo(tx, by + h + 6); c.lineTo(tx + 5, by + h); c.closePath(); c.fillStyle = 'rgba(12,10,9,0.78)'; c.fill();
    c.fillStyle = 'rgba(224,138,110,0.85)'; c.fillRect(bx, by, 2, h);
    c.fillStyle = '#ece6da'; c.textAlign = 'left'; lines.forEach((l, k) => c.fillText(l, bx + 13, by + 6 + fs + k * (fs + 5) - 1));
    BUB[0] = bx; BUB[1] = by; BUB[2] = w; BUB[3] = h + 6; return BUB;
  }
  // bảng tên kẻ địch: chỉ hiện cho mục tiêu / kẻ ở gần (mờ dần theo khoảng cách), không bao giờ chồng nhau hay bị cắt ở mép
  drawTags(c, WX, WY, z, vw) {
    const p = this.p, lt = p.lockOn && p.lt && !p.lt.dead ? p.lt : null, near = this.focus()[1] || null, C = TAGC; C.length = 0;
    for (const f of this.b.f) { if (!f.mob || f.dead || !f.tagN) continue; const x = WX(f.rx != null ? f.rx : f.x); if (x < 8 || x > vw - 8) continue;
      const d = Math.abs(f.x - p.x), tgt = f === lt || f === near, pr = f.boss ? 4 : tgt ? 3 : f.champ ? 2 : f.elite ? 1 : 0, maxD = f.boss ? 2000 : f.elite ? 760 : 520; if (d > maxD && !tgt) continue;
      const a = tgt || f.boss ? 1 : Math.max(0, Math.min(1, (maxD - d) / 200)); if (a < 0.05) continue; C.push([pr, d, f, x, a]); }
    C.sort((u, v) => v[0] - u[0] || u[1] - v[1]); const B = TAGB; B.length = 0; let n = 0;
    c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    for (const [pr, , f, x0, a] of C) { if (n >= 5) break;
      const nm = f.tagN.toUpperCase(), lv = f.tagL, fs = 10.5, gl = f.boss ? 'crown' : f.champ ? 'blades' : f.elite ? 'seal' : null;
      c.font = '600 ' + fs + 'px ' + SERIF; lsp(c, 1.4); const nw = c.measureText(nm).width; c.font = '600 9px system-ui, sans-serif'; lsp(c, 1); const lw = c.measureText(lv).width; const pips = (f.aff && f.aff.length) || 0;
      const w = (gl ? 14 : 0) + nw + 7 + lw + (pips ? 6 + pips * 6 : 0) + (f.seal ? 12 : 0), h = 15; let x = x0 - w / 2; if (x < 6) x = 6; if (x + w > vw - 6) x = vw - 6 - w; if (Math.abs(x + w / 2 - x0) > 60) continue;
      let y = WY(f.ry != null ? f.ry : f.y) - ((f.hh || 150) * f.sc + 30) * z;
      for (let it = 0; it < 3; it++) { let hit = false; for (let k = 0; k < B.length; k += 4) if (x < B[k] + B[k + 2] + 4 && x + w + 4 > B[k] && Math.abs(y - B[k + 1]) < h + 2) { y = B[k + 1] - h - 3; hit = true; } if (!hit) break; }
      let ok = true; for (let k = 0; k < B.length; k += 4) if (x < B[k] + B[k + 2] + 4 && x + w + 4 > B[k] && Math.abs(y - B[k + 1]) < h + 2) ok = false; if (!ok || y < (pr >= 3 ? 64 : 96)) continue;
      B.push(x, y, w, h); n++;
      c.globalAlpha = a; const col = f.boss || pr === 3 ? '#ece6da' : 'rgba(236,230,218,0.82)', acc = f.boss || f.champ ? '#e08a6e' : f.elite ? calm(f.affC || '#c9573b', 0.4) : null;
      c.fillStyle = 'rgba(10,9,8,0.5)'; c.fillRect(x - 5, y - 11, w + 10, h); if (acc) { c.fillStyle = acc; c.fillRect(x - 5, y + h - 12, w + 10, 1); }
      let cx = x; if (gl) { glyph(c, gl, cx + 5, y - 4, 10, acc || col); cx += 14; }
      c.font = '600 ' + fs + 'px ' + SERIF; lsp(c, 1.4); c.fillStyle = col; c.fillText(nm, cx, y); cx += nw + 7;
      c.font = '600 9px system-ui, sans-serif'; lsp(c, 1); c.fillStyle = 'rgba(236,230,218,0.5)'; c.fillText(lv, cx, y); cx += lw;
      if (pips) { cx += 6; for (const id of f.aff) { c.fillStyle = calm(AFX[id].c, 0.4); c.fillRect(cx, y - 6, 3.4, 3.4); cx += 6; } }
      if (f.seal) glyph(c, 'seal', cx + 7, y - 4, 9, '#a894d0'); }
    lsp(c, 0); c.restore();
  }
  drawOver(c, WX, WY, z) {
    const T2 = this.scene.time, vw = this.api.vw(), gy = WY(0);
    this.drawTags(c, WX, WY, z, vw);
    // gợi ý tương tác (tính khung trước để nhãn quầy né nó)
    let PR = null; if (this.near) { const k = this.near.k, x0 = WX(this.near.x), y = Math.max(96, gy - (TOPY[k] || 196) * z - 4);
      const lbl = (k === 'portal' ? T('Sang ', 'Go to ') + regionName(Math.min(REGIONS.length - 1, this.ri + 1)) : k === 'altar' ? T('Thách đấu trùm +', 'Challenge boss +') + (this.A.boss[this.ri] || 1) : k === 'chest' ? T('Mở ', 'Open ') + L(CHEST[this.near.tier]) : k === 'shrine' ? T('Cầu phúc · ', 'Pray · ') + L(this.near.s) : k === 'sage' ? T('Trò chuyện · ', 'Talk · ') + L(ADV_NPC[this.ri]) : k === 'merchant' ? T('Trò chuyện · ', 'Talk · ') + L(this.near) : (Hub.lang() === 'en' ? this.near.en : this.near.vi)).toUpperCase();
      c.save(); c.font = '600 11px ' + SERIF; lsp(c, 2); const tw = c.measureText(lbl).width; lsp(c, 0); c.restore(); const kw = 18, w = kw + 10 + tw + 18, x = Math.max(8, Math.min(vw - w - 8, x0 - w / 2)); PR = { x, y, w, kw, lbl }; }
    // tên quầy: chỉ hiện khi lại gần, mờ dần theo khoảng cách, không đè lên nhau hay lên gợi ý
    const LB = TAGB; LB.length = 0; if (PR) LB.push(PR.x, PR.y - 15, PR.w, 24);
    if (this.chat && !this.paused) { const f = this.chat.f, x = WX(f.x); let y = WY(f.y) - (f.hh * f.sc * 0.95 + 30) * z; if (PR && Math.abs(x - (PR.x + PR.w / 2)) < PR.w / 2 + 125) y = Math.min(y, PR.y - 24); if (x > -40 && x < vw + 40) { c.save(); c.globalAlpha = Math.min(1, this.chat.t * 3); const r = this.bubble(c, this.chat.s, x, y, z, vw); LB.push(r[0], r[1], r[2], r[3]); c.restore(); } }
    c.save(); c.textAlign = 'center';
    const SL = this.stalls.filter((s) => s !== this.near && Math.abs(s.x - this.p.x) < 330 && !((s.k === 'altar' || s.k === 'portal') && (!(this.A.boss[this.ri]) || this.bossF))).sort((u, v) => Math.abs(u.x - this.p.x) - Math.abs(v.x - this.p.x));
    for (const s of SL) { const d = Math.abs(s.x - this.p.x), x = WX(s.x), a = Math.min(1, (330 - d) / 140) * 0.85; if (a < 0.05 || x < 30 || x > vw - 30) continue;
      const nm = (Hub.lang() === 'en' ? s.en : s.vi).toUpperCase(), y = gy - (TOPY[s.k] || 196) * z; c.font = '600 10.5px ' + SERIF; lsp(c, 2); const w = c.measureText(nm).width + 16, bx = x - w / 2, by = y - 12;
      let hit = false; for (let k = 0; k < LB.length; k += 4) if (bx < LB[k] + LB[k + 2] + 6 && bx + w + 6 > LB[k] && by < LB[k + 1] + LB[k + 3] && by + 17 > LB[k + 1]) hit = true; if (hit) continue; LB.push(bx, by, w, 17);
      c.globalAlpha = a; c.fillStyle = 'rgba(10,9,8,0.42)'; c.fillRect(bx, by, w, 17); c.fillStyle = 'rgba(236,230,218,0.86)'; c.fillText(nm, x + 1, y); }
    lsp(c, 0); c.globalAlpha = 1; c.restore();
    // dấu nhiệm vụ trên đầu ẩn sĩ: hình thoi chỉ mảnh màu than hồng, nhịp thở chậm
    { const A = this.A, qs = A.q[this.ri] || { i: 0, on: false, got: 0 }, Q = ADV_NPC[this.ri].q[qs.i], sg = this.sage; if (Q && sg && !(this.chat && this.chat.f === sg && !this.paused)) { const fin = qs.on && qs.got >= Q.n, mark = !qs.on ? '!' : fin ? '?' : ''; const x = WX(sg.x);
      if (mark && x > 10 && x < vw - 10) { const y = gy - (sg.hh * 0.95 + 34) * z + Math.sin(T2 * 2) * 2, a = 0.7 + 0.25 * Math.sin(T2 * 2.4), r = 8; c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(10,9,8,0.55)'; c.beginPath(); c.moveTo(x, y - r - 2); c.lineTo(x + r + 2, y); c.lineTo(x, y + r + 2); c.lineTo(x - r - 2, y); c.closePath(); c.fill(); c.strokeStyle = '#e08a6e'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.stroke();
        c.font = '700 11px ' + SERIF; c.textAlign = 'center'; c.fillStyle = '#ece6da'; c.fillText(mark, x, y + 4); c.restore(); } } }
    // gợi ý tương tác: phím trong khung chỉ mảnh + chữ in hoa giãn
    if (PR) { const { x, y, w, kw, lbl } = PR; c.save();
      c.fillStyle = 'rgba(10,9,8,0.66)'; c.fillRect(x, y - 15, w, 24); c.strokeStyle = 'rgba(236,230,218,0.24)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y - 14.5, w - 1, 23);
      c.strokeStyle = 'rgba(236,230,218,0.7)'; c.strokeRect(x + 6.5, y - 10.5, kw - 1, 15); if (Touch.on) glyph(c, 'talk', x + 6 + kw / 2, y - 3, 10, '#ece6da'); else { c.font = '700 10px system-ui, sans-serif'; lsp(c, 0); c.textAlign = 'center'; c.fillStyle = '#ece6da'; c.fillText('F', x + 6 + kw / 2, y + 1); }
      c.font = '600 11px ' + SERIF; lsp(c, 2); c.textAlign = 'left'; c.fillStyle = '#ece6da'; c.fillText(lbl, x + kw + 16, y + 1); lsp(c, 0); c.restore(); }
    if (this.ev && this.ev.k === 'moon') { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(232,170,168,' + (0.42 + Math.sin(T2 * 1.5) * 0.04).toFixed(3) + ')'; c.fillRect(-50, -50, vw + 100, this.api.vh() + 100); c.restore(); }
  }
  // ---------- HUD (đợt 8): cùng ngôn ngữ với HUD trận đấu – kính tối, chỉ mảnh, chữ ngà in hoa giãn, kí hiệu nét thay emoji ----------
  hud(c, VW, VH, H) {
    const p = this.p, A = this.A, narrow = VW < 700, port = VH > VW, INK = '#ece6da', MUT = 'rgba(236,230,218,0.62)', DIM = 'rgba(236,230,218,0.38)', ACC = '#e08a6e', PW = Math.min(380, VW * 0.4);
    H.panel(p, 14, 12, PW, false);
    // cấp + kinh nghiệm: một dòng chữ nhỏ và một chỉ mảnh dưới bảng
    const P = PW < 300 ? 34 : 42, ly = 12 + P + 16; c.save(); c.textAlign = 'left'; c.font = '700 9.5px system-ui, sans-serif'; lsp(c, 2.2); const lvS = T('CẤP ', 'LV ') + A.lv; c.fillStyle = MUT; c.fillText(lvS, 14, ly); const lw = c.measureText(lvS).width + 10; lsp(c, 0);
    const xw = Math.max(40, PW * 0.6 - lw), xk = Math.min(1, A.xp / xpNeed(A.lv)); c.fillStyle = 'rgba(8,7,6,0.35)'; c.fillRect(13 + lw, ly - 5, xw + 2, 4); c.fillStyle = 'rgba(236,230,218,0.2)'; c.fillRect(14 + lw, ly - 4, xw, 2); c.fillStyle = '#b8ad96'; c.fillRect(14 + lw, ly - 4, xw * xk, 2);
    // cột phải: vàng, bình thuốc, ấn, truy nã, nhiệm vụ (kí hiệu nét + chữ)
    { c.save(); c.translate(VW, 0); c.scale(1.7, 1); const g = c.createRadialGradient(0, 0, 10, 0, 0, 170); g.addColorStop(0, 'rgba(8,7,6,0.46)'); g.addColorStop(0.6, 'rgba(8,7,6,0.26)'); g.addColorStop(1, 'rgba(8,7,6,0)'); c.fillStyle = g; c.fillRect(-180, 0, 180, 170); c.restore(); } // nền tối mềm ở góc để chữ ngà đọc được trên nền sáng (tuyết, cát)
    const rx = VW - 16; let ry = 22; c.textAlign = 'right';
    const row = (g, s, col, big, gcol) => { c.font = (big ? '400 16px ' + SERIF : '600 ' + (narrow ? 11 : 12) + 'px system-ui, sans-serif'); lsp(c, big ? 1 : 0.6); c.fillStyle = col; c.fillText(s, rx, ry); const w = c.measureText(s).width; glyph(c, g, rx - w - 11, ry - (big ? 5 : 4), big ? 13 : 11, gcol || col); lsp(c, 0); ry += big ? 22 : (narrow ? 17 : 19); };
    row('coin', S.gold.toLocaleString(), INK, true, '#c8a464');
    row('flask', A.pot + ' / ' + A.potMax + (Touch.on ? '' : '   X'), A.pot ? INK : DIM, false, A.pot ? '#a8b898' : DIM);
    if (!A.boss[this.ri]) { const n = this.sealNeed(); row(n ? 'sealE' : 'seal', T('ẤN ', 'SEALS ') + Math.min(ADV_SEALS[this.ri], A.seals[this.ri] || 0) + ' / ' + ADV_SEALS[this.ri], n ? MUT : INK, false, n ? '#a894d0' : ACC); }
    const bt = A.bounty[this.ri]; if (bt) { const need = 8 + bt.tier * 4; row('board', Math.min(bt.got, need) + ' / ' + need, bt.got >= need ? ACC : MUT); }
    const qs = A.q[this.ri], Q = qs && qs.on ? ADV_NPC[this.ri].q[qs.i] : null; if (Q) { c.font = '600 12px system-ui, sans-serif'; let s = this.qName(Q); const mw = narrow ? VW * 0.34 : 260; while (s.length > 6 && c.measureText(s + '… 00/00').width > mw) s = s.slice(0, -2); if (s !== this.qName(Q)) s += '…'; row('scroll', s + '  ' + Math.min(qs.got, Q.n) + '/' + Q.n, qs.got >= Q.n ? ACC : MUT); }
    // chúc phúc / sự kiện: tấm kính nhỏ, chỉ tiến độ màu than hồng
    let cy = ry + 4; const chip = (g, s, t, t0) => { c.font = '700 9.5px system-ui, sans-serif'; lsp(c, 1.8); const w = c.measureText(s).width + 34; c.fillStyle = 'rgba(10,9,8,0.55)'; c.fillRect(VW - 12 - w, cy - 13, w, 20); c.strokeStyle = 'rgba(236,230,218,0.2)'; c.lineWidth = 1; c.strokeRect(VW - 12 - w + 0.5, cy - 12.5, w - 1, 19);
      c.fillStyle = ACC; c.fillRect(VW - 12 - w, cy + 6, w * Math.max(0, Math.min(1, t / t0)), 1); glyph(c, g, VW - 12 - w + 12, cy - 3, 10, INK); c.fillStyle = INK; c.textAlign = 'right'; c.fillText(s, VW - 20, cy + 1); lsp(c, 0); cy += 26; };
    if (this.buff) { const s2 = SHRINE[this.buff.id]; chip(SHRG[this.buff.id] || 'shrine', L(s2).toUpperCase() + '  ' + Math.ceil(this.buff.t) + 's', this.buff.t, this.buff.t0); }
    if (this.ev && this.ev.k === 'moon') chip('moon', T('TRĂNG MÁU  ', 'BLOOD MOON  ') + Math.ceil(this.ev.t) + 's', this.ev.t, 45);
    if (this.ev && this.ev.k === 'ambush') { const n = this.b.f.filter((f) => this.ev.ids.includes(f.id) && !f.dead).length; chip('blades', T('PHỤC KÍCH · CÒN ', 'AMBUSH · LEFT ') + n, 1, 1); }
    // bản đồ nhỏ: một chỉ mảnh giữa đỉnh màn hình (né bảng trái và cột phải), tên vùng in hoa bên dưới
    const W = this.W; let mx0, mw, my; if (port) { mx0 = 18; mw = VW - 36; my = 12 + P + 44; } else { const l = 14 + PW + 30, r = VW - (narrow ? 150 : 200); mw = Math.max(120, Math.min(420, r - l)); mx0 = l + Math.max(0, (r - l - mw) / 2); my = 24; }
    const X = (x) => mx0 + (x + W) / (2 * W) * mw;
    c.fillStyle = 'rgba(10,9,8,0.4)'; c.fillRect(mx0 - 8, my - 9, mw + 16, 18); c.fillStyle = 'rgba(236,230,218,0.24)'; c.fillRect(mx0, my, mw, 1); c.fillRect(mx0, my - 3, 1, 7); c.fillRect(mx0 + mw - 1, my - 3, 1, 7);
    c.fillStyle = 'rgba(236,230,218,0.42)'; c.fillRect(mx0, my - 1, X(this.camp) - mx0, 3); c.fillStyle = this.sealNeed() ? 'rgba(168,148,208,0.5)' : 'rgba(201,87,59,0.6)'; c.fillRect(X(this.arena), my - 1, mx0 + mw - X(this.arena), 3);
    for (const q of this.pois) { if ((q.k === 'chest' && q.open) || (q.k === 'shrine' && q.used)) continue; const qx = X(q.x); if (q.k === 'chest') { c.strokeStyle = q.tier === 2 ? '#c8a464' : MUT; c.lineWidth = 1; c.strokeRect(qx - 2.5, my - 7.5, 5, 5); if (q.tier === 2) { c.fillStyle = '#c8a464'; c.fillRect(qx - 1.5, my - 6.5, 3, 3); } } else if (q.k === 'shrine') { c.fillStyle = MUT; c.beginPath(); c.moveTo(qx, my - 8); c.lineTo(qx + 3, my - 3); c.lineTo(qx - 3, my - 3); c.closePath(); c.fill(); } else { c.strokeStyle = MUT; c.lineWidth = 1; c.beginPath(); c.arc(qx, my - 5, 2.4, 0, 7); c.stroke(); } }
    for (const f of this.b.f) if (f.mob && !f.dead) { const fx = X(f.x); if (f.boss) glyph(c, 'crown', fx, my + 6, 8, ACC); else { c.fillStyle = f.elite ? ACC : 'rgba(201,87,59,0.7)'; c.fillRect(fx - 0.75, my + (f.elite ? 2 : 3), 1.5, f.elite ? 6 : 4); } }
    const px = X(p.x); c.fillStyle = INK; c.beginPath(); c.arc(px, my, 2.6, 0, 7); c.fill(); c.strokeStyle = 'rgba(236,230,218,0.45)'; c.lineWidth = 1; c.beginPath(); c.arc(px, my, 5, 0, 7); c.stroke();
    { const gap = this.R.lv - A.lv, s = (L(this.R) + ' · ' + T('Cấp vùng ', 'Area Lv ') + this.R.lv + (this.threat() > 1 ? ' · ' + T('Hiểm ', 'Threat ') + '+' + Math.round((this.threat() - 1) * 100) + '%' : '')).toUpperCase(); c.textAlign = 'center'; c.font = '600 ' + (narrow ? 9 : 10) + 'px ' + SERIF; lsp(c, 2.2);  c.fillStyle = gap >= 3 ? ACC : MUT; c.fillText(s, mx0 + mw / 2 + 1, my + 22); lsp(c, 0); }
    // thanh máu trùm: dưới đáy giữa màn (máy tính) / dưới bản đồ nhỏ (cảm ứng) – tên in hoa có chân, chỉ máu than hồng
    if (this.bossF && !this.bossF.dead) { const f = this.bossF, bw = Math.min(520, VW * (H.touch ? 0.46 : 0.5)), by = H.touch ? my + 46 : VH - 40, nm = (f.tagN + (f.bossTier ? '  +' + f.bossTier : '')).toUpperCase();
      c.textAlign = 'center'; c.font = '400 ' + (narrow ? 13 : 15) + 'px ' + SERIF; lsp(c, 3); c.fillStyle = INK; c.fillText(nm, VW / 2 + 1.5, by - 8); lsp(c, 0); H.bar(VW / 2 - bw / 2, by, bw, 6, f.hp, f.maxHp, '#a8402c', null, f); c.fillStyle = 'rgba(236,230,218,0.5)'; c.fillRect(VW / 2 - bw / 2 - 6, by + 2, 3, 2); c.fillRect(VW / 2 + bw / 2 + 3, by + 2, 3, 2); }
    c.restore();
    if (!H.touch && p.skills.length) H.skillBar(p, VW / 2 - (p.skills.length * 58 - 8) / 2, VH - 64, ['Q', 'E', 'R', 'F']);
    // thông báo lớn: chữ có chân giãn rộng trên dải tối mờ hai đầu, dòng phụ in hoa nhỏ
    if (this.msgT > 0) { c.save(); const a = Math.min(1, this.msgT * 2); c.globalAlpha = a; c.textAlign = 'center'; const cy2 = VH * (port ? 0.26 : 0.3);
      let fz = narrow ? 22 : 28; c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.16); const msg = this.msg.toUpperCase(); let mw2 = c.measureText(msg).width; if (mw2 > VW - 40) { fz = Math.max(14, fz * (VW - 40) / mw2 | 0); c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.16); mw2 = c.measureText(msg).width; }
      const bw2 = Math.min(VW, mw2 + 260), g = c.createLinearGradient(VW / 2 - bw2 / 2, 0, VW / 2 + bw2 / 2, 0); g.addColorStop(0, 'rgba(8,7,6,0)'); g.addColorStop(0.25, 'rgba(8,7,6,0.5)'); g.addColorStop(0.75, 'rgba(8,7,6,0.5)'); g.addColorStop(1, 'rgba(8,7,6,0)'); c.fillStyle = g; c.fillRect(VW / 2 - bw2 / 2, cy2 - fz - 8, bw2, fz + (this.sub ? 40 : 22));
      c.fillStyle = INK; c.fillText(msg, VW / 2 + fz * 0.08, cy2); c.fillStyle = 'rgba(224,138,110,0.7)'; c.fillRect(VW / 2 - 24, cy2 + 8, 48, 1);
      if (this.sub) { let sz = narrow ? 10 : 11; c.font = '700 ' + sz + 'px system-ui, sans-serif'; lsp(c, 1.6); const sub = this.sub; const sw = c.measureText(sub).width; if (sw > VW - 30) { sz = Math.max(8, sz * (VW - 30) / sw | 0); c.font = '700 ' + sz + 'px system-ui, sans-serif'; } c.fillStyle = MUT; c.fillText(sub, VW / 2, cy2 + 14 + sz + 4); }
      lsp(c, 0); c.restore(); }
    if (p.dead) { c.save(); c.textAlign = 'center'; c.font = '400 ' + (narrow ? 30 : 40) + 'px ' + SERIF; lsp(c, 8); c.fillStyle = '#c9573b'; c.fillText(T('GỤC NGÃ', 'FALLEN'), VW / 2 + 4, VH * 0.42); lsp(c, 0); c.restore(); }
  }
}
