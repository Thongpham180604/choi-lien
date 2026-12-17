// Chiến Hồn – chế độ Phiêu lưu: 8 vùng đất nối tiếp, trại có cửa hàng đặc trưng từng vùng, quái, tinh anh, trùm, truy nã, cấp độ.
import { Battle, fighter } from './logic.js';
import { REGIONS, MAP, BEASTS, WEAPONS, SKILLS, ARMORS, WEAPON, SKILL, ARMOR, TRAIN, trainCost, skillUpCost, SKILL_MAX } from './data.js';
import { S, persist, owns, grant, addGold, skLv, wLv, wUpCost, validLoad, playerSpec } from './state.js';
import { UI, weaponThumb, icon, regionName, wStats, sStats, statTxt, esc, inspTxt, gshop } from './ui.js';
import { drawHuman, visOf, rgba, LOOKS } from './paint.js';
import { Input, Touch } from './input.js';
import { sfx } from './audio.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);
export const xpNeed = (lv) => 40 + lv * lv * 6;
const BANDIT = [['Thảo Khấu', 'Bandit'], ['Lính Đánh Thuê', 'Mercenary'], ['Kẻ Lang Thang', 'Drifter'], ['Sát Thủ', 'Assassin'], ['Đạo Tặc', 'Thief'], ['Võ Sĩ Lạc', 'Rogue Fighter']];
const BCOL = { slime: ['#7cf29a', '#5ab8ff', '#ff8a5a', '#d8a8ff', '#ffd34e', '#9a9aff', '#ff7ab0', '#b48aff'], wolf: ['#9aa0b5', '#8a7a6a', '#5a5a6a', '#e8f2ff', '#7a3a2a', '#4a5070', '#c8a0b0', '#3a2f6a'], bat: ['#5a4a7a'], golem: ['#8a7a6a', '#7a8a6a', '#6a6a7a', '#b8c8e0', '#6a3a2a', '#5a6080', '#a08a9a', '#4a3a7a'], spirit: ['#9fe3ff', '#bdf2dc', '#d0c0ff', '#cfefff', '#ffb08a', '#f2e14e', '#ffc6de', '#b48aff'] };

function advState() { if (!S.adv) S.adv = { region: 0, unlocked: 0, lv: 1, xp: 0, boss: {}, bounty: {}, kills: 0 }; return S.adv; }

export class Adventure {
  constructor(api, scene) { this.api = api; this.scene = scene; this.A = advState(); this.coins = []; this.spawnT = 1; this.near = null; this.paused = false; this.deadT = 0; this.bossF = null; this.npcs = []; this.msgT = 0; this.msg = ''; this.under = (c, WX, WY, z) => this.drawWorld(c, WX, WY, z); this.over = (c, WX, WY, z) => this.drawOver(c, WX, WY, z); }
  enter(i, at) {
    const A = this.A; i = Math.max(0, Math.min(A.unlocked, i)); A.region = i; this.ri = i; const R = REGIONS[i], m = MAP[R.map], W = R.len / 2; this.R = R; this.W = W;
    const plats = []; for (let x = -W + 1300; x < W - 900; x += 820) { plats.push([x, -150, 180]); if ((x / 820 | 0) % 2) plats.push([x + 300, -250, 150]); }
    this.b = new Battle({ map: R.map, W, noEnd: true, plats, hz: m.hz === 'lava' || m.hz === 'storm' ? null : m.hz, rand: Math.random });
    this.scene.reset(); this.scene.setMap(R.map, this.api.sc());
    this.camp = -W + 1000; this.arena = W - 760;
    this.stalls = [{ k: 'way', x: -W + 90, vi: 'Đá Dịch Chuyển', en: 'Waystone' }, { k: 'smith', x: -W + 240, vi: 'Lò Rèn', en: 'Smithy' }, { k: 'scroll', x: -W + 420, vi: 'Tàng Kinh Các', en: 'Scroll Hall' }, { k: 'armor', x: -W + 600, vi: 'Tiệm Giáp', en: 'Armory' }, { k: 'train', x: -W + 770, vi: 'Võ Đường', en: 'Dojo' }, { k: 'bounty', x: -W + 920, vi: 'Bảng Truy Nã', en: 'Bounty Board' }, { k: 'altar', x: W - 300, vi: 'Đài Thách Đấu', en: 'Challenge Altar' }, { k: 'portal', x: W - 80, vi: 'Cổng sang vùng sau', en: 'Gate to next land' }];
    const looks = ['#c84a3a', '#3a6ac8', '#3a8a5a', '#8a5ac8', '#c8a03a', '#5a5a6a'];
    this.npcs = this.stalls.filter((s) => s.k !== 'way' && s.k !== 'portal' && s.k !== 'bounty' && s.k !== 'altar').map((s, j) => { const f = fighter({ w: s.k === 'smith' ? 'hammer' : s.k === 'scroll' ? 'staff' : s.k === 'armor' ? 'sshield' : 'fist', col: looks[(j + i) % looks.length], name: 'npc' + j + i, look: { skin: LOOKS.SKINS[(j * 2 + i) % 5], hair: LOOKS.HAIRS[(j + i * 2) % 6], hairC: LOOKS.HAIRC[(j + i) % 8], outfit: looks[(j + i) % looks.length], pants: '#2a2638' } }); f.face = 1; f.x = s.x + 34; return f; });
    this.coins = []; this.bossF = null; this.makePlayer(at != null ? at : -W + 160, 1); this.p.hp = this.p.maxHp; this.p.en = 60;
    this.toast(L(R) + ' · ' + T('Cấp vùng ', 'Area level ') + R.lv, 2.6); persist();
  }
  makePlayer(x, hpPct) {
    const Lo = validLoad(S.loadP, true), spec = playerSpec(Lo, { progress: true, level: this.A.lv, name: S.name || T('Bạn', 'You') });
    const old = this.p; const p = fighter({ ...spec, team: 0, x, face: 1, ctrl: 'human' }); if (old) { this.b.f = this.b.f.filter((f) => f !== old); p.y = old.y; p.face = old.face; p.cd = old.cd; p.en = old.en; }
    p.hp = Math.max(1, p.maxHp * (hpPct == null ? 1 : hpPct)); this.b.f.unshift(p); this.p = p; if (this.api) this.api.current() && (this.api.current().p1 = p);
  }
  focus() { const p = this.p; let n = null, d = 650; for (const f of this.b.f) if (f.team === 1 && !f.dead && Math.abs(f.x - p.x) < d) { d = Math.abs(f.x - p.x); n = f; } return n ? [p, n] : [p]; }
  toast(s, t) { this.msg = s; this.msgT = t || 2; }
  // ---------- quái ----------
  spawnMob() {
    const b = this.b, p = this.p, R = this.R, i = this.ri, lvA = R.lv;
    const lo = this.camp + 150, hi = this.arena - 60; if (hi <= lo) return;
    let x = 0, tries = 0; do { x = lo + Math.random() * (hi - lo); tries++; } while (Math.abs(x - p.x) < 520 && tries < 12); if (Math.abs(x - p.x) < 420) return;
    const m = R.mob[Math.floor(Math.random() * R.mob.length)], elite = Math.random() < 0.08 + i * 0.006;
    const hpK = (0.3 + lvA * 0.045) * (elite ? 2.4 : 1), dmK = (0.4 + lvA * 0.045) * (elite ? 1.35 : 1);
    let f;
    if (m[0] === 'bandit') { const nm = BANDIT[(Math.random() * BANDIT.length) | 0]; f = fighter({ team: 1, x, face: -1, w: m[1], s: m[2] || [], lv: Math.min(10, 1 + Math.floor(lvA / 2.4) + (elite ? 2 : 0)), hp: hpK, dmgMul: dmK, col: ['#9aa0b5', '#8a6a5a', '#5a6a8a', '#7a5a7a'][(Math.random() * 4) | 0], name: L({ vi: nm[0], en: nm[1] }), sc: elite ? 1.1 : 1, slv: Object.fromEntries((m[2] || []).map((s) => [s, Math.min(5, 1 + Math.floor(i / 2))])) }); f.en = 40; }
    else { const B = BEASTS[m[0]]; f = fighter({ team: 1, x, face: -1, beast: m[0], lv: Math.min(10, 2 + i), hp: hpK * 1.5, dmgMul: dmK, col: BCOL[m[0]][i % BCOL[m[0]].length], name: L(B), sc: elite ? 1.18 : 1 }); }
    f.elite = elite; f.mob = 1; f.home = x; f.aggro = 480 + (f.fly ? 120 : 0); f.ctrl = 'idle'; f.lvTag = (elite ? '★ ' : '') + f.name + ' · ' + T('Cấp ', 'Lv ') + (lvA + (elite ? 2 : 0)); if (f.fly) f.y = -160;
    b.add(f);
  }
  spawnBoss(tier) {
    const R = this.R, i = this.ri, [, w, s, vi, en] = R.boss, b = this.b;
    const f = fighter({ team: 1, x: this.W - 160, face: -1, w, s, lv: Math.min(10, 3 + i + tier), hp: 2.2 + i * 0.32 + tier * 0.55, dmgMul: 0.5 + i * 0.075 + tier * 0.1, sc: 1.2, boss: true, col: MAP[R.map].sky[2], name: Hub.lang() === 'en' ? en : vi, slv: Object.fromEntries(s.map((k) => [k, Math.min(5, 1 + Math.floor((i + tier) / 2))])), look: { skin: '#e8b98f', hair: ['mohawk', 'long', 'swept', 'spiky'][i % 4], hairC: ['#ffffff', '#e8536f', '#1e1a2a', '#f2d16a'][i % 4], outfit: MAP[R.map].sky[2], pants: '#1a1626' }, gear: [['h0', 'b1', 'f1'], ['h1', 'b1', 'f1'], ['h2', 'b2', 'f2'], ['h3', 'b3', 'f3'], ['h4', 'b4', 'f3'], ['h5', 'b5', 'f5'], ['h6', 'b6', 'f5'], ['h7', 'b7', 'f7']][i] });
    f.en = 60; f.mob = 1; f.bossTier = tier; f.lvTag = '♛ ' + f.name + (tier ? ' +' + tier : ''); b.add(f); this.bossF = f;
    this.toast(T('TRÙM XUẤT HIỆN: ', 'BOSS: ') + f.name, 2.4); sfx('round'); this.scene.shake = 10;
  }
  // ---------- mỗi bước ----------
  preStep(dt) {
    const b = this.b, p = this.p, A = this.A;
    if (this.msgT > 0) this.msgT -= dt;
    // chết: hồi sinh ở trại, mất 10% vàng
    if (p.dead) { this.deadT += dt; if (this.deadT > 2.2) { this.deadT = 0; const lost = Math.floor(S.gold * 0.1); addGold(-lost); for (const f of b.f) if (f.mob && !f.boss) f.gone = true; if (this.bossF) { this.bossF.gone = true; this.bossF = null; } this.makePlayer(-this.W + 160, 1); this.toast(T('Bạn đã gục ngã… mất ', 'You fell… lost ') + lost + T(' vàng', ' gold'), 3); } return; }
    // quái thức dậy khi thấy người chơi
    let alive = 0; for (const f of b.f) { if (!f.mob || f.dead) continue; if (!f.boss) alive++; const d = Math.abs(f.x - p.x) + Math.abs(f.y - p.y) * 0.4, awake = f.boss || d < f.aggro || f.hp < f.maxHp;
      f.ctrl = awake ? 'ai' : 'idle'; if (!awake) { f.in.mx = Math.abs(f.home - f.x) > 30 ? Math.sign(f.home - f.x) * 0.3 : 0; f.in.atk = false; }
      if (!f.boss && f.x < this.camp + 40) { f.x = this.camp + 40; f.vx = Math.max(0, f.vx); } }
    this.spawnT -= dt; const max = 5 + Math.floor(this.ri / 2); if (this.spawnT <= 0 && alive < max) { this.spawnMob(); this.spawnT = 1.2 + Math.random(); }
    // suối hồi máu trong trại
    if (p.x < this.camp) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.12 * dt); p.en = Math.min(100, p.en + 10 * dt); }
    // đấu trường trùm
    const st = A.boss[this.ri] || 0;
    if (!st && !this.bossF && p.x > this.arena + 60) this.spawnBoss(0);
    if (this.bossF && !this.bossF.dead && p.x < this.arena) { p.x = this.arena; p.vx = Math.max(0, p.vx); }
    if (!st && !this.bossF && p.x > this.W - 200) { p.x = this.W - 200; }
    // tương tác
    this.near = null; for (const s of this.stalls) if (Math.abs(p.x - s.x) < 70 && p.y > -60) { if ((s.k === 'altar' || s.k === 'portal') && (!st || this.bossF)) continue; this.near = s; break; }
    const btn = Touch.btns.find((x) => x.id === 'act'); if (this.near && !btn) Touch.btns.push({ id: 'act', side: 0, x: this.api.vw() / 2, y: this.api.vh() - 150, r: 40, label: '💬' }); if (!this.near && btn) Touch.btns.splice(Touch.btns.indexOf(btn), 1);
    if (btn) { btn.x = this.api.vw() / 2; btn.y = this.api.vh() - 150; }
    Input.nearAct = !!this.near;
    if (this.near && Input.interact()) this.open(this.near);
  }
  postStep(dt) {
    const p = this.p, b = this.b;
    // tiền rơi
    for (const c of this.coins) { c.vy += 1800 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.y > -8) { c.y = -8; c.vy *= -0.35; c.vx *= 0.7; } c.t += dt;
      const dx = p.x - c.x, dy = (p.y - 60) - c.y, d = Math.hypot(dx, dy); if (c.t > 0.35 && d < 190 && !p.dead) { c.x += dx / d * 900 * dt; c.y += dy / d * 900 * dt; } if (d < 40 && c.t > 0.3) { c.got = 1; addGold(c.v); this.scene.nums.push({ x: p.x, y: p.y - 150, v: '+' + c.v + '💰', life: 0.7, c: '#ffd34e' }); sfx('coin'); } }
    this.coins = this.coins.filter((c) => !c.got && c.t < 30);
    for (const f of b.f) if (f.mob && f.dead && f.deadT > 2.2) f.gone = true;
  }
  onDie(e) {
    const f = this.b.f.find((q) => q.id === e.f); if (!f || !f.mob || f.team !== 1) return; const R = this.R, A = this.A;
    if (f.boss) { const tier = f.bossTier || 0, first = !(A.boss[this.ri]), g = Math.round(260 * (this.ri + 1) * (1 + tier * 0.5)); A.boss[this.ri] = tier + 1; this.bossF = null; this.drop(f.x, g, 14); this.gainXp(Math.round(xpNeed(A.lv) * 0.6));
      if (first) { A.unlocked = Math.max(A.unlocked, Math.min(REGIONS.length - 1, this.ri + 1)); S.stats.bosses++; Hub.unlock('boss1'); if (this.ri === REGIONS.length - 1) Hub.unlock('voidking'); this.toast(this.ri < REGIONS.length - 1 ? T('Đã hạ trùm! Cổng sang ', 'Boss defeated! The gate to ') + regionName(this.ri + 1) + T(' đã mở', ' is open') : T('Bạn đã chinh phục Hư Không! Hãy thử thách các trùm ở mức cao hơn.', 'You conquered the Void! Challenge bosses at higher tiers.'), 4); }
      else this.toast(T('Thắng thách đấu +', 'Challenge won +') + (tier + 1), 3); if (tier + 1 >= 5) Hub.unlock('tier5');
      persist(); return; }
    const gold = Math.round((5 + R.lv * 2.5) * (f.elite ? 4 : 1) * (f.beast === 'golem' ? 2 : 1)), xp = Math.round((6 + R.lv * 3) * (f.elite ? 3 : 1));
    this.drop(f.x, gold, f.elite ? 6 : 2); this.gainXp(xp); A.kills++; const bt = A.bounty[this.ri] || (A.bounty[this.ri] = { tier: 0, got: 0 }); bt.got++;
    if (A.kills >= 100) Hub.unlock('hunter'); if (f.elite) Hub.unlock('elite');
  }
  drop(x, total, n) { const each = Math.max(1, Math.round(total / n)); for (let k = 0; k < n; k++) this.coins.push({ x, y: -60, vx: (Math.random() - 0.5) * 420, vy: -500 - Math.random() * 300, v: k === n - 1 ? Math.max(1, total - each * (n - 1)) : each, t: 0 }); }
  gainXp(n) { const A = this.A; A.xp += n; let up = false; while (A.xp >= xpNeed(A.lv) && A.lv < 60) { A.xp -= xpNeed(A.lv); A.lv++; up = true; } if (up) { const pct = this.p.hp / this.p.maxHp; this.makePlayer(this.p.x, Math.min(1, pct + 0.5)); this.toast(T('LÊN CẤP ', 'LEVEL UP ') + A.lv + '!', 2.2); sfx('level'); this.scene.event({ k: 'aura', x: this.p.x, y: this.p.y - 70, c: '#ffd34e' }); if (A.lv >= 20) Hub.unlock('lv20'); } persist(); }
  resumeFromMenu() { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); }
  // ---------- cửa hàng ----------
  open(s) {
    const i = this.ri, A = this.A; this.paused = true; Input.active = false; const close = () => { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); };
    if (s.k === 'portal') { this.paused = false; Input.active = true; this.enter(i + 1 <= A.unlocked ? i + 1 : i); return; }
    if (s.k === 'altar') { this.paused = false; Input.active = true; const tier = A.boss[i] || 1; this.spawnBoss(tier); return; }
    const gold = () => S.gold; let o = null;
    if (s.k === 'smith') o = { title: '⚒ ' + T('Lò Rèn', 'Smithy') + ' · ' + regionName(i), note: T('Vũ khí đặc trưng của vùng này. Rèn vũ khí đang cầm để tăng 6% sát thương mỗi cấp (vùng càng sâu rèn được càng cao).', 'Weapons unique to this land. Forge your current weapon for +6% damage per level (deeper lands forge higher).'), equip: true,
      items: () => { const build = () => WEAPONS.filter((w) => w.r === i && w.price).map((w) => { const own = owns('w', w.id); return { it: w, icon: icon('w', w), name: L(w), desc: wStats(w) + (w.d ? '<br>' + esc(L({ vi: w.d, en: w.de })) : '') + inspTxt(w), label: own ? T('Đã có', 'Owned') : '💰 ' + w.price, done: own, can: gold() >= w.price, buy: () => { addGold(-w.price); grant('w', w.id); S.loadP.w = w.id; Hub.toast(T('Đã trang bị ', 'Equipped ') + L(w)); if (S.owned.w.length >= 15) Hub.unlock('arsenal'); } }; });
        const list = gshop('w', build, () => o);
        const cw = validLoad(S.loadP, true).w, lv = wLv(cw), cap = Math.min(10, 3 + i), w = WEAPON[cw], cost = wUpCost(w, lv);
        list.unshift({ icon: icon('w', w), name: T('Rèn: ', 'Forge: ') + L(w) + ' +' + lv + ' → +' + (lv + 1), desc: T('Sát thương +6%. Giới hạn ở vùng này: +', 'Damage +6%. Limit in this land: +') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.wlv[cw] = lv + 1; if (lv + 1 >= 10) Hub.unlock('forge10'); } });
        return list; } };
    if (s.k === 'scroll') o = { title: '📜 ' + T('Tàng Kinh Các', 'Scroll Hall') + ' · ' + regionName(i), note: T('Bí kíp chiêu thức của vùng này, và nâng cấp chiêu đã học (+15% sát thương, −6% hồi chiêu mỗi cấp).', 'Skill scrolls of this land, plus upgrades for learned skills (+15% damage, −6% cooldown per level).'), equip: true,
      items: () => { const cap = Math.min(SKILL_MAX, 2 + Math.floor(i / 2)); const build = () => SKILLS.filter((k) => k.r === i && k.price).map((k) => { const own = owns('s', k.id); return { it: k, icon: icon('s', k), name: L(k), desc: esc(L({ vi: k.d, en: k.de })) + '<br><i>' + sStats(k) + '</i>' + inspTxt(k), label: own ? T('Đã học', 'Learned') : '💰 ' + k.price, done: own, can: gold() >= k.price, buy: () => { addGold(-k.price); grant('s', k.id); if (S.loadP.s.length < 4) S.loadP.s.push(k.id); Hub.toast(T('Đã học ', 'Learned ') + L(k)); } }; });
        const list = gshop('s', build, () => o);
        for (const id of S.owned.s) { const k = SKILL[id], lv = skLv(id), cost = skillUpCost(k, lv); list.push({ icon: icon('s', k), name: T('Luyện: ', 'Train: ') + L(k) + ' Lv' + lv + ' → ' + (lv + 1), desc: T('Giới hạn ở vùng này: Lv', 'Limit in this land: Lv') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.slv[id] = lv + 1; if (lv + 1 >= 5) Hub.unlock('skill5'); } }); }
        return list; } };
    if (s.k === 'armor') o = { title: '🛡 ' + T('Tiệm Giáp', 'Armory') + ' · ' + regionName(i), note: T('Giáp của vùng này. Mua xong sẽ tự mặc vào ô tương ứng.', 'Armor from this land. Bought pieces are worn automatically.'), equip: true,
      items: () => ARMORS.filter((a) => a.r === i).map((a) => { const own = owns('a', a.id), worn = S.loadP.gear.includes(a.id); return { icon: icon('a', a), name: L(a), desc: statTxt(a.st), label: own ? (worn ? T('Đang mặc', 'Worn') : T('Mặc', 'Wear')) : '💰 ' + a.price, done: worn, can: own || gold() >= a.price, buy: () => { if (!own) { addGold(-a.price); grant('a', a.id); } S.loadP.gear = S.loadP.gear.filter((g) => ARMOR[g].slot !== a.slot).concat(a.id); if (S.loadP.gear.length >= 4) Hub.unlock('fullset'); } }; }) };
    if (s.k === 'train') o = { title: '🥋 ' + T('Võ Đường', 'Dojo') + ' · ' + regionName(i), note: T('Rèn luyện vĩnh viễn, áp dụng cho Phiêu lưu và Chiến dịch. Vùng càng sâu thầy càng dạy được cao.', 'Permanent training for Adventure and Campaign. Deeper lands have better masters.'),
      items: () => TRAIN.map(([id, vi, en, dvi, den, max, base]) => { const lv = S.train[id] || 0, cap = Math.min(max, 2 + i * 1.2 | 0), cost = trainCost(base, lv); return { icon: '<span class="ic" style="--c:#ffd34e">' + { hp: '❤', atk: '💪', en: '🌀', def: '🪨' }[id] + '</span>', name: (Hub.lang() === 'en' ? en : vi) + ' ' + lv + '/' + max, desc: (Hub.lang() === 'en' ? den : dvi) + T(' mỗi cấp · giới hạn ở đây: ', ' per level · limit here: ') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.train[id] = lv + 1; } }; }) };
    if (s.k === 'bounty') { const bt = A.bounty[i] || (A.bounty[i] = { tier: 0, got: 0 }); const need = 8 + bt.tier * 4, rew = Math.round((100 + i * 70) * (1 + bt.tier * 0.35));
      o = { title: '📋 ' + T('Bảng Truy Nã', 'Bounty Board') + ' · ' + regionName(i), note: T('Hạ quái trong vùng này để nhận thưởng. Mỗi lần hoàn thành, truy nã mới khó hơn và thưởng lớn hơn.', 'Defeat monsters in this land for a reward. Each completed bounty is harder and pays more.'),
        items: () => [{ icon: '<span class="ic" style="--c:#c9a46a">📋</span>', name: T('Truy nã cấp ', 'Bounty tier ') + (bt.tier + 1) + ': ' + T('hạ ', 'defeat ') + need + T(' quái', ' monsters'), desc: T('Tiến độ: ', 'Progress: ') + Math.min(bt.got, need) + '/' + need + ' · ' + T('Thưởng ', 'Reward ') + '💰' + rew, label: bt.got >= need ? T('Nhận thưởng', 'Claim') : Math.min(bt.got, need) + '/' + need, can: bt.got >= need, why: T('Chưa đủ số quái', 'Not enough kills yet'), buy: () => { addGold(rew); bt.got -= need; bt.tier++; sfx('level'); } }] }; }
    if (s.k === 'way') o = { title: '💠 ' + T('Đá Dịch Chuyển', 'Waystone'), note: T('Đi nhanh tới trại của vùng đã mở. Mỗi vùng bán đồ khác nhau.', 'Travel to the camp of any unlocked land. Each land sells different gear.'),
      items: () => REGIONS.map((r, j) => ({ icon: '<span class="ic" style="--c:' + MAP[r.map].sky[2] + '">' + (j <= A.unlocked ? '🌀' : '🔒') + '</span>', name: (j + 1) + '. ' + L(r), desc: T('Cấp vùng ', 'Area level ') + r.lv + (A.boss[j] ? ' · ' + T('Đã hạ trùm', 'Boss defeated') + (A.boss[j] > 1 ? ' (+' + (A.boss[j] - 1) + ')' : '') : ''), label: j === i ? T('Đang ở đây', 'You are here') : j <= A.unlocked ? T('Đi', 'Go') : '🔒', done: j === i, can: j <= A.unlocked, why: T('Hạ trùm vùng trước để mở', 'Defeat the previous boss first'), buy: () => { UI.hide(); this.paused = false; Input.active = true; this.enter(j); } })) };
    if (!o) { this.paused = false; Input.active = true; return; }
    o.close = close; sfx('ui'); UI.shop(o);
  }
  // ---------- vẽ thế giới ----------
  drawWorld(c, WX, WY, z) {
    const gy = WY(0), T2 = this.scene.time, st = this.A.boss[this.ri] || 0;
    // trại
    c.save(); const cx0 = WX(-this.W), cx1 = WX(this.camp); if (cx1 > 0) { c.fillStyle = 'rgba(255,210,140,0.08)'; c.fillRect(cx0, 0, cx1 - cx0, gy); c.strokeStyle = 'rgba(255,230,170,0.35)'; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(cx1, gy - 260 * z); c.lineTo(cx1, gy); c.stroke(); c.setLineDash([]); }
    // hàng rào đấu trường
    const ax = WX(this.arena); if (ax < c.canvas.width) { for (const x of [ax, WX(this.W - 20)]) { c.fillStyle = '#4a3a5a'; c.strokeStyle = '#14101f'; c.lineWidth = 2; c.beginPath(); c.rect(x - 14 * z, gy - 200 * z, 28 * z, 200 * z); c.fill(); c.stroke(); c.fillStyle = '#e8c66a'; c.fillRect(x - 18 * z, gy - 210 * z, 36 * z, 12 * z); }
      if (this.bossF && !this.bossF.dead) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,80,100,' + (0.18 + Math.sin(T2 * 6) * 0.08) + ')'; c.fillRect(ax - 6 * z, 0, 12 * z, gy); c.globalCompositeOperation = 'source-over'; }
      c.fillStyle = '#8a2a3a'; c.beginPath(); c.moveTo(ax + 14 * z, gy - 190 * z); c.lineTo(ax + 60 * z, gy - 186 * z + Math.sin(T2 * 3) * 4); c.lineTo(ax + 56 * z, gy - 130 * z); c.lineTo(ax + 14 * z, gy - 136 * z); c.fill(); c.fillStyle = '#ffd34e'; c.font = 'bold ' + (20 * z | 0) + 'px system-ui'; c.textAlign = 'center'; c.fillText('♛', ax + 36 * z, gy - 152 * z); }
    for (const s of this.stalls) { const x = WX(s.x); if (x < -200 || x > c.canvas.width + 200) continue; if ((s.k === 'altar' || s.k === 'portal') && !st) continue; this.drawStall(c, s, x, gy, z, T2); }
    // tiền
    for (const k of this.coins) { const x = WX(k.x), y = WY(k.y), w = Math.abs(Math.cos(k.t * 6)) * 7 * z + 1; c.fillStyle = '#ffd34e'; c.strokeStyle = '#a07a1a'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, w, 7 * z, 0, 0, 7); c.fill(); c.stroke(); }
    c.restore();
    // người bán hàng
    for (const f of this.npcs) { const x = WX(f.x); if (x < -100 || x > c.canvas.width + 100) continue; const v = visOf(this.scene.vis, f); const pv = this.p; f.face = pv.x < f.x ? -1 : 1; c.save(); c.translate(x, gy); c.scale(z * f.face * 0.95, z * 0.95); drawHuman(c, f, v, T2, { noWeapon: true }); c.restore(); }
  }
  drawStall(c, s, x, gy, z, T2) {
    c.save(); c.translate(x, gy); c.scale(z, z); c.lineJoin = 'round'; c.strokeStyle = '#14101f'; c.lineWidth = 2.4;
    const roof = { smith: '#c84a3a', scroll: '#3a6ac8', armor: '#5a6a8a', train: '#c89a3a' }[s.k];
    if (roof) { c.fillStyle = '#6b4f3a'; c.fillRect(-70, -150, 8, 150); c.fillRect(62, -150, 8, 150); c.fillStyle = '#8a6a4a'; c.beginPath(); c.rect(-64, -56, 128, 56); c.fill(); c.stroke(); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(-64, -56, 128, 8);
      c.fillStyle = roof; c.beginPath(); c.moveTo(-92, -140); c.quadraticCurveTo(0, -200, 92, -140); c.lineTo(80, -128); c.lineTo(-80, -128); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(-70, -142); c.quadraticCurveTo(0, -186, 70, -142); c.stroke();
      c.font = '26px system-ui'; c.textAlign = 'center'; c.fillText({ smith: '⚒️', scroll: '📜', armor: '🛡️', train: '🥋' }[s.k], 0, -148);
      if (s.k === 'smith') { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,140,60,' + (0.4 + Math.sin(T2 * 9) * 0.2) + ')'; c.beginPath(); c.arc(-36, -66, 14, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; }
      if (s.k === 'armor') { c.fillStyle = '#9aa0b5'; c.beginPath(); c.arc(-34, -78, 12, Math.PI, 0); c.rect(-46, -78, 24, 18); c.fill(); c.stroke(); }
      if (s.k === 'scroll') { c.fillStyle = '#f2e8c8'; for (let k = 0; k < 3; k++) { c.beginPath(); c.rect(-48 + k * 14, -78, 10, 22); c.fill(); c.stroke(); } } }
    else if (s.k === 'way') { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(120,200,255,0.25)'; c.beginPath(); c.ellipse(0, -60, 50, 90, 0, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#5ab8ff'; c.beginPath(); c.moveTo(0, -150 + Math.sin(T2 * 2) * 5); c.lineTo(22, -70); c.lineTo(0, -10); c.lineTo(-22, -70); c.closePath(); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.moveTo(0, -140); c.lineTo(8, -70); c.lineTo(0, -30); c.fill(); c.fillStyle = '#5a5470'; c.fillRect(-30, -10, 60, 10); }
    else if (s.k === 'bounty') { c.fillStyle = '#6b4f3a'; c.fillRect(-46, -120, 8, 120); c.fillRect(38, -120, 8, 120); c.fillStyle = '#a07a54'; c.beginPath(); c.rect(-56, -130, 112, 70); c.fill(); c.stroke(); c.fillStyle = '#f2e8c8'; for (let k = 0; k < 3; k++) { c.beginPath(); c.rect(-46 + k * 32, -122 + (k % 2) * 6, 26, 32); c.fill(); c.stroke(); } c.fillStyle = '#c8303a'; c.font = 'bold 14px system-ui'; c.textAlign = 'center'; c.fillText('!', -33, -100); const bt = this.A.bounty[this.ri]; if (bt && bt.got >= 8 + bt.tier * 4) { c.fillStyle = '#ffd34e'; c.font = 'bold 28px system-ui'; c.fillText('!', 0, -150 + Math.sin(T2 * 6) * 4); } }
    else if (s.k === 'altar') { c.fillStyle = '#5a4a7a'; c.beginPath(); c.moveTo(-50, 0); c.lineTo(-40, -50); c.lineTo(40, -50); c.lineTo(50, 0); c.closePath(); c.fill(); c.stroke(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,90,110,' + (0.4 + Math.sin(T2 * 4) * 0.2) + ')'; c.beginPath(); c.arc(0, -78, 20, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; c.font = '22px system-ui'; c.textAlign = 'center'; c.fillText('♛', 0, -70); }
    else if (s.k === 'portal') { const nx = this.ri + 1 <= this.A.unlocked && this.ri + 1 < REGIONS.length; c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 4; k++) { c.strokeStyle = nx ? 'rgba(160,120,255,' + (0.6 - k * 0.12) + ')' : 'rgba(120,120,140,0.3)'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, -90, 40 - k * 7, 90 - k * 14, 0, T2 * (2 + k), T2 * (2 + k) + 5); c.stroke(); } c.globalCompositeOperation = 'source-over'; }
    // tên
    c.font = '700 13px system-ui'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,6,24,0.7)'; const nm = Hub.lang() === 'en' ? s.en : s.vi; const ly = s.k === 'way' || s.k === 'bounty' || s.k === 'portal' || s.k === 'altar' ? -178 : -174; c.strokeText(nm, 0, ly); c.fillStyle = '#fff'; c.fillText(nm, 0, ly);
    c.restore();
  }
  drawOver(c, WX, WY, z) {
    if (this.near) { const x = WX(this.near.x), y = WY(-230); c.save(); c.font = '800 15px system-ui'; c.textAlign = 'center'; const s = (Touch.on ? '💬 ' : '[F] ') + (this.near.k === 'portal' ? T('Sang ', 'Go to ') + regionName(Math.min(REGIONS.length - 1, this.ri + 1)) : this.near.k === 'altar' ? T('Thách đấu trùm +', 'Challenge boss +') + (this.A.boss[this.ri] || 1) : T('Vào ', 'Enter ') + (Hub.lang() === 'en' ? this.near.en : this.near.vi)); const w = c.measureText(s).width + 24;
      c.fillStyle = 'rgba(10,6,24,0.8)'; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2, y - 20, w, 30, 15) : c.rect(x - w / 2, y - 20, w, 30); c.fill(); c.fillStyle = '#ffd34e'; c.fillText(s, x, y); c.restore(); }
  }
  hud(c, VW, VH, H) {
    const p = this.p, A = this.A;
    H.panel(p, 14, 12, Math.min(380, VW * 0.4), false);
    // cấp & kinh nghiệm
    c.textAlign = 'left'; c.font = '800 13px system-ui'; c.fillStyle = '#ffd34e'; c.fillText(T('Cấp ', 'Lv ') + A.lv, 78, 84); H.bar(118, 76, Math.min(250, VW * 0.4 - 110), 6, A.xp, xpNeed(A.lv), '#ffd34e');
    // vàng, vùng
    c.textAlign = 'right'; c.font = '800 16px system-ui'; c.fillStyle = '#ffd34e'; c.fillText('💰 ' + S.gold.toLocaleString(), VW - 16, 26); c.font = '700 13px system-ui'; c.fillStyle = '#fff'; c.fillText(L(this.R) + ' · ' + T('Cấp vùng ', 'Area Lv ') + this.R.lv, VW - 16, 46);
    const bt = A.bounty[this.ri]; if (bt) { c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillText('📋 ' + Math.min(bt.got, 8 + bt.tier * 4) + '/' + (8 + bt.tier * 4), VW - 16, 64); }
    // bản đồ nhỏ
    const mw = Math.min(420, VW * 0.42), mx = VW / 2 - mw / 2, my = 94 - (VW > 900 ? 70 : 0), W = this.W, X = (x) => mx + (x + W) / (2 * W) * mw;
    c.fillStyle = 'rgba(10,6,24,0.6)'; c.fillRect(mx - 4, my - 6, mw + 8, 14); c.fillStyle = 'rgba(255,210,140,0.4)'; c.fillRect(mx, my - 2, X(this.camp) - mx, 6); c.fillStyle = 'rgba(255,90,110,0.4)'; c.fillRect(X(this.arena), my - 2, mx + mw - X(this.arena), 6);
    for (const f of this.b.f) if (f.mob && !f.dead) { c.fillStyle = f.boss ? '#ffd34e' : f.elite ? '#ff9a3a' : '#ff5a6a'; c.fillRect(X(f.x) - 1.5, my - 2, 3, 6); }
    c.fillStyle = '#7cf29a'; c.beginPath(); c.arc(X(p.x), my + 1, 5, 0, 7); c.fill();
    // thanh máu trùm
    if (this.bossF && !this.bossF.dead) { const f = this.bossF, bw = Math.min(520, VW * 0.6); c.textAlign = 'center'; c.font = '900 15px system-ui'; c.fillStyle = '#ffd34e'; c.strokeStyle = 'rgba(10,6,24,0.8)'; c.lineWidth = 4; c.strokeText(f.lvTag, VW / 2, VH - (H.touch ? 330 : 96)); c.fillText(f.lvTag, VW / 2, VH - (H.touch ? 330 : 96)); H.bar(VW / 2 - bw / 2, VH - (H.touch ? 322 : 88), bw, 12, f.hp, f.maxHp, '#ff5a6a', null, f); }
    if (!H.touch && p.skills.length) H.skillBar(p, VW / 2 - (p.skills.length * 58 - 8) / 2, VH - 64, ['Q', 'E', 'R', 'F']);
    if (this.msgT > 0) { c.save(); c.globalAlpha = Math.min(1, this.msgT * 2); c.textAlign = 'center'; c.font = '900 26px system-ui'; c.lineWidth = 6; c.strokeStyle = 'rgba(10,6,24,0.85)'; c.strokeText(this.msg, VW / 2, VH * 0.3); c.fillStyle = '#fff'; c.fillText(this.msg, VW / 2, VH * 0.3); c.restore(); }
    if (p.dead) { c.textAlign = 'center'; c.font = '900 40px system-ui'; c.fillStyle = '#ff5a6a'; c.fillText(T('GỤC NGÃ', 'DEFEATED'), VW / 2, VH * 0.42); }
  }
}
