// Vực Sâu Huyền Thoại – RPG cày đồ: Bông tự chiến đấu, người chơi lo trang bị, rèn, kỹ năng, chuyển sinh.
import {
  VERSION, RARITY, SLOTS, SLOT_IDX, AFFIX, LEGENDS, SETS, GEMS, SKILLS, TALENTS, REGIONS, CAMPAIGN, KILLS_PER_STAGE, BOSS_TIME,
  enemyAt, hitDmg, rollRarity, makeItem, setUid, itemName, MAX_PLUS, plusMult, upgradeCost, upgradeChance, tryUpgrade,
  reforgeCost, reforge, salvageValue, gemCombineCost, computeStats, simStage, powerOf, itemScore, soulsFor, talentCost,
  skillLevel, xpNeed, newState, unitAt
} from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const W = 360, H = 190, GROUND = 156, HERO_X = 78;
const INV_MAX = 80, GEM_MAX = 10, CHARM_COST = 150, OFFLINE_MAX = 8 * 3600;
const rnd = Math.random;
const view = Hub.fitCanvas($('cv'), W, H);

// ---------- Lưu / tải ----------
function load() {
  const raw = Hub.get('save', null), base = newState();
  if (!raw || raw.v !== VERSION) { base.equip.weapon = makeItem(() => 0.5, { slot: 'weapon', rarity: 0, ilvl: 1 }); return base; }
  const st = Object.assign(base, raw);
  st.stats = Object.assign(newState().stats, raw.stats || {});
  return st;
}
let st = load();
let maxId = 0;
for (const it of [...Object.values(st.equip), ...st.inv]) if (it && it.id > maxId) maxId = it.id;
setUid(maxId + 1);
st.reach = Math.max(st.reach || 1, st.stage);
st.log = st.log || [];
function save() { st.seen = Date.now(); Hub.set('save', st); }

let S = null;
function stats() { if (!S) S = computeStats(st); return S; }
const dirty = () => { S = null; };

// ---------- Định dạng số ----------
const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc'];
function fmt(n) {
  n = Math.round(n); if (n < 1000) return String(n);
  let i = 0; while (n >= 1000 && i < SUF.length - 1) { n /= 1000; i++; }
  return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.?0+$/, '') + SUF[i];
}
const pct = (v) => (Math.round(v * 10) / 10) + '%';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Thông báo có giới hạn: tối đa 2 cái trong 2,5 giây để không che giao diện
let toastTimes = [];
function note(html, ms) { const now = Date.now(); toastTimes = toastTimes.filter((t) => now - t < 2500); if (toastTimes.length >= 2) return; toastTimes.push(now); Hub.toast(html, ms); }
function log(vi, en) { st.log.unshift([vi, en]); if (st.log.length > 40) st.log.length = 40; if (tab === 'log') renderPanel(); }

// ---------- Trận đấu ----------
const regionOf = (s) => Math.min(REGIONS.length - 1, Math.floor((s - 1) / 10));
const isBoss = (s) => s % 10 === 0;
const BOSS_TYPE = ['mushroom', 'wolf', 'scorpion', 'golem', 'imp', 'knight'];
let B = null; // trạng thái trận
const hero = { hp: 1, shield: 0, shieldT: 0, rageT: 0, atkT: 0.4, hitN: 0, legCd: 0, swing: 0, hurt: 0, dead: 0 };
const cds = [0, 0, 0, 0];
let fx = [], nums = [], tg = 0;

function stageLabel(s) { return s > CAMPAIGN ? T('Vực Sâu ', 'Abyss ') + (s - CAMPAIGN) : T('Màn ', 'Stage ') + s; }
function bossName(s) {
  if (s > CAMPAIGN) return T('Bóng Vực tầng ', 'Abyss Shade ') + (s - CAMPAIGN);
  const r = REGIONS[regionOf(s)]; return T(r.boss[0], r.boss[1]);
}
function startStage(daily) {
  const s = stats();
  hero.hp = s.hp; hero.shield = 0; hero.shieldT = 0; hero.rageT = 0; hero.dead = 0; hero.atkT = 0.5;
  fx = []; nums = [];
  if (daily) {
    const lv = Math.max(5, st.reach), e = enemyAt(lv, true);
    e.hp = Math.round(e.hp * 0.75);
    B = { daily: true, stage: lv, kills: 0, need: 1, foes: [], bossT: 45, spawned: 0 };
    spawnFoe(e, 'knight', true);
  } else {
    const boss = isBoss(st.stage);
    B = { daily: false, stage: st.stage, kills: 0, need: boss ? 1 : KILLS_PER_STAGE, foes: [], bossT: boss ? BOSS_TIME : 0, spawned: 0 };
    if (boss) spawnFoe(enemyAt(st.stage, true), st.stage > CAMPAIGN ? 'knight' : BOSS_TYPE[regionOf(st.stage)], true);
  }
}
function spawnFoe(e, type, boss) {
  const n = B.foes.length;
  B.foes.push({ e, hp: e.hp, max: e.hp, type, boss, x: W + 30 + n * 20, atkT: 0.6, hurt: 0, bob: rnd() * 6 });
  B.spawned++;
}
function fillWave() {
  if (B.need === 1) return;
  const mobs = REGIONS[regionOf(B.stage)].mobs;
  while (B.foes.length < 3 && B.spawned < B.need) spawnFoe(enemyAt(B.stage, false), mobs[Math.floor(rnd() * mobs.length)], false);
}
const slotX = (i, boss) => HERO_X + (boss ? 78 : 56) + i * 46;
const arrived = (f, i) => f.x <= slotX(i, f.boss) + 1;

function heroHit(f, mult, skill) {
  const s = stats();
  let d = hitDmg(s.atk, f.e.def) * mult, crit = false;
  if (skill) d *= 1 + s.skillDmg / 100;
  else { hero.hitN++; if (s.legends.has(0) && hero.hitN % 5 === 0) d *= 3.5; }
  if (rnd() < s.crit / 100) { crit = true; d *= 1 + s.critDmg / 100; if (s.legends.has(3)) for (let i = 0; i < 4; i++) cds[i] = Math.max(0, cds[i] - 0.3); }
  if (f.boss) d *= (1 + s.bossDmg / 100) * (s.legends.has(4) ? 1.35 : 1);
  f.hp -= d; f.hurt = 0.15;
  if (s.lifeSteal) hero.hp = Math.min(s.hp, hero.hp + d * s.lifeSteal / 100);
  num(f.x, GROUND - (f.boss ? 70 : 40), fmt(d), crit ? '#e8862a' : skill ? '#7b68c8' : '#352d5c', crit);
  if (f.hp <= 0) killFoe(f);
}
function num(x, y, txt, c, big) {
  if (nums.length > 26) nums.shift();
  nums.push({ x: x + (rnd() - 0.5) * 16, y, txt, c, big, t: 0 });
}
function heroTake(dmg, f) {
  const s = stats();
  if (s.legends.has(9)) { dmg *= 0.95; if (f) { f.hp -= dmg * 0.25; if (f.hp <= 0) killFoe(f); } }
  if (hero.shield > 0) { const a = Math.min(hero.shield, dmg); hero.shield -= a; dmg -= a; }
  hero.hp -= dmg; hero.hurt = 0.15;
  if (dmg > 0) num(HERO_X, GROUND - 46, '-' + fmt(dmg), '#c73a5c');
  if (s.legends.has(6) && hero.legCd <= 0 && hero.hp > 0 && hero.hp < s.hp * 0.3) { hero.shield += s.hp * 0.3; hero.shieldT = 5; hero.legCd = 20; }
  if (hero.hp <= 0 && !hero.dead) { hero.dead = 1.4; Hub.sound.play('lose'); }
}
function killFoe(f) {
  if (f.dead) return; f.dead = true;
  const i = B.foes.indexOf(f); if (i >= 0) B.foes.splice(i, 1);
  fx.push({ k: 'poof', x: f.x, y: GROUND - (f.boss ? 30 : 16), t: 0, c: mobColor(f.type) });
  B.kills++;
  const s = stats();
  if (s.legends.has(1)) hero.hp = Math.min(s.hp, hero.hp + s.hp * 0.04);
  if (B.daily) { dailyWin(); return; }
  st.stats.kills++; st.kills++;
  const g = f.e.gold * (1 + s.gold / 100), x = f.e.xp * (1 + s.xp / 100);
  st.gold += g; gainXp(x);
  loot(B.stage, f.boss);
  if (f.boss) Hub.sound.play('win'); else Hub.sound.tone(520 + rnd() * 80, 0.05, 'triangle', 0.06);
  if (B.kills >= B.need) stageClear();
}
function gainXp(x) {
  st.xp += x; let up = false;
  while (st.xp >= xpNeed(st.level)) { st.xp -= xpNeed(st.level); st.level++; st.sp++; up = true; }
  if (up) {
    dirty(); hero.hp = stats().hp; fx.push({ k: 'lvl', t: 0 });
    Hub.sound.play('bonus'); if (st.level >= 50) Hub.unlock('lvl50');
    if (tab === 'skills') renderPanel(); refreshTabs();
  }
}
function stageClear() {
  const s = B.stage;
  if (isBoss(s)) {
    st.stats.bosses++;
    if (s >= 10) Hub.unlock('boss1');
    log('👑 Hạ ' + bossName(s), '👑 Defeated ' + bossName(s));
  }
  if (s >= 30) Hub.unlock('stage30');
  if (!st.farm) {
    st.stage = s + 1; st.reach = Math.max(st.reach, st.stage);
    if (st.stage > st.maxStage) { st.maxStage = st.stage; Hub.saveScore(st.maxStage - 1); }
    if (st.stage >= 80) Hub.unlock('abyss80');
  }
  if (s === CAMPAIGN && !st.ended) { st.ended = true; Hub.unlock('campaign'); save(); showEnding(); }
  if (tab === 'map' || tab === 'rebirth') renderPanel();
  startStage(false);
}
function heroFail() {
  if (B.daily) {
    note(T('Hầm ngục quá mạnh, hãy mạnh hơn rồi thử lại!', 'The Dungeon was too strong – grow stronger and retry!'));
    startStage(false); return;
  }
  const back = Math.max(1, B.stage - 1);
  if (B.stage > 1) {
    st.stage = back; st.farm = true;
    note(T('Thua rồi! Bông lùi về ', 'Defeated! Bông falls back to ') + stageLabel(back) + T(' để cày thêm', ' to farm'), 2600);
    log('💤 Thua ở ' + stageLabel(B.stage), '💤 Lost at ' + stageLabel(B.stage));
  }
  refreshBar(); if (tab === 'map') renderPanel();
  startStage(false);
}

// ---------- Rơi đồ ----------
function loot(stage, boss) {
  const s = stats();
  const n = boss ? 2 : rnd() < 0.12 ? 1 : 0;
  for (let i = 0; i < n; i++) dropItem(stage + (boss ? 2 : 0), boss, s.mf);
  if (rnd() < (boss ? 0.3 : 0.02)) addGem(GEMS[Math.floor(rnd() * GEMS.length)].id, boss && rnd() < 0.3 ? 2 : 1, true);
  if (boss && rnd() < 0.15) { st.charms++; note('🧿 ' + T('Nhặt được bùa bảo hộ', 'Found a protection charm')); }
}
function dropItem(ilvl, boss, mf, rar) {
  st.pity++;
  const r = rar !== undefined ? rar : rollRarity(rnd, ilvl, mf, boss, st.pity >= 120);
  if (r >= 4) st.pity = 0;
  const it = makeItem(rnd, { rarity: r, ilvl });
  st.stats.drops++;
  fx.push({ k: 'drop', x: 200 + rnd() * 80, y: GROUND - 6, t: 0, c: RARITY[r].c });
  if (r >= 4) {
    st.stats.legends++; Hub.unlock(r === 5 ? 'mythic' : 'legend'); if (r === 5) Hub.unlock('legend');
    note('<b style="color:' + RARITY[r].c + '">' + (r === 5 ? '🔴 ' : '🟠 ') + esc(itemName(it, T)) + '</b>', 3200);
    Hub.sound.play('record');
    log((r === 5 ? '🔴 ' : '🟠 ') + itemName(it, (a) => a), (r === 5 ? '🔴 ' : '🟠 ') + itemName(it, (a, b) => b));
  }
  keep(it);
  return it;
}
// Điểm đồ được nhớ lại theo "chữ ký" (cấp cường hóa, dòng, ngọc) để giao diện không phải tính lại liên tục
const scoreMemo = new WeakMap();
function score(it) {
  const sig = it.plus + '|' + it.affixes.map((a) => a.k + a.v).join() + '|' + (it.gems || []).map((g) => g ? g.t + g.l : '-').join();
  const m = scoreMemo.get(it); if (m && m.sig === sig) return m.v;
  const v = itemScore(it); scoreMemo.set(it, { sig, v }); return v;
}
function isUpgrade(it) { const cur = st.equip[it.slot]; return !cur || score(it) > score(cur); }
function keep(it) {
  const up = isUpgrade(it);
  if (!up && it.rarity < st.filter) { st.dust += salvageValue(it); return false; }
  if (st.inv.length >= INV_MAX) {
    const worst = st.inv.filter((x) => !x.lock && !isUpgrade(x)).sort((a, b) => score(a) - score(b))[0];
    if (!up && (!worst || score(worst) >= score(it))) { st.dust += salvageValue(it); return false; }
    if (worst) { st.dust += salvageValue(worst); st.inv.splice(st.inv.indexOf(worst), 1); } else { st.dust += salvageValue(it); return false; }
  }
  st.inv.push(it);
  if (up) newGear = true;
  if (tab === 'gear') renderSoon();
  refreshTabs();
  return true;
}
let newGear = false;
function addGem(t, l, show) {
  const k = t + ':' + l; st.gems[k] = (st.gems[k] || 0) + 1;
  if (show) { const G = GEMS.find((g) => g.id === t); note('💎 ' + T(G.vi, G.en) + ' ' + T('cấp ', 'lv ') + l); }
  if (tab === 'forge') renderSoon();
}

// ---------- Kỹ năng ----------
function cdOf(i) { return SKILLS[i].cd * (1 - stats().cdr / 100); }
function useSkill(i) {
  const lv = skillLevel(st, i); if (!lv || cds[i] > 0 || hero.dead || !B) return false;
  const s = stats(), targets = B.foes.filter((f, j) => arrived(f, j));
  if ((i === 0 || i === 3) && !targets.length) return false;
  cds[i] = cdOf(i);
  if (i === 0) {
    const m = (SKILLS[0].dmg + SKILLS[0].per * lv) * (s.legends.has(2) ? 2.2 : 1);
    fx.push({ k: 'whirl', t: 0 });
    for (const f of [...targets]) heroHit(f, m, true);
    Hub.sound.tone(300, 0.18, 'sawtooth', 0.08);
  } else if (i === 1) {
    hero.shield = s.hp * (SKILLS[1].shield + SKILLS[1].per * lv); hero.shieldT = 5;
    if (s.shieldHeal) hero.hp = Math.min(s.hp, hero.hp + s.hp * 0.25);
    Hub.sound.tone(660, 0.2, 'sine', 0.1);
  } else if (i === 2) {
    hero.rageT = SKILLS[2].dur; Hub.sound.tone(200, 0.25, 'square', 0.07);
  } else {
    const m = SKILLS[3].dmg + SKILLS[3].per * lv, times = s.legends.has(8) ? 3 : 1;
    const list = s.thunderChain ? targets : [targets[0]];
    for (let k = 0; k < times; k++) for (const f of [...list]) if (!f.dead) { fx.push({ k: 'bolt', x: f.x, t: -k * 0.12 }); heroHit(f, m, true); }
    Hub.sound.play('boom');
  }
  return true;
}
function autoSkills() {
  if (!st.auto) return;
  const s = stats();
  for (let i = 0; i < 4; i++) {
    const f = B && B.foes[0];
    if (!f || !arrived(f, 0) || hero.dead) return;
    if (!skillLevel(st, i) || cds[i] > 0) continue;
    if (i === 1 && hero.hp > s.hp * 0.75 && !f.boss) continue;
    useSkill(i);
  }
}

// ---------- Vòng lặp ----------
function tick(dt) {
  if (!B) return;
  tg += dt;
  const s = stats();
  for (let i = 0; i < 4; i++) cds[i] = Math.max(0, cds[i] - dt);
  hero.legCd -= dt; hero.swing = Math.max(0, hero.swing - dt); hero.hurt = Math.max(0, hero.hurt - dt);
  if (hero.shieldT > 0 && (hero.shieldT -= dt) <= 0) hero.shield = 0;
  if (hero.rageT > 0) hero.rageT -= dt;
  if (hero.dead) { hero.dead -= dt; if (hero.dead <= 0) { hero.dead = 0; heroFail(); } return; }
  hero.hp = Math.min(s.hp, hero.hp + s.hp * s.regen / 100 * dt);
  if (B.bossT) { B.bossT -= dt; if (B.bossT <= 0) { B.bossT = 0; note(T('Hết giờ! Chưa đủ sức hạ trùm', 'Time\'s up! Not strong enough yet')); hero.dead = 0.8; return; } }
  fillWave();
  B.foes.forEach((f, i) => {
    const tx = slotX(i, f.boss);
    if (f.x > tx) f.x = Math.max(tx, f.x - 150 * dt);
    f.hurt = Math.max(0, f.hurt - dt);
  });
  const f = B.foes[0];
  if (f && arrived(f, 0)) {
    hero.atkT -= dt;
    if (hero.atkT <= 0) {
      const rage = hero.rageT > 0 ? 1 + SKILLS[2].aspd + SKILLS[2].per * skillLevel(st, 2) : 1;
      hero.atkT += 1 / (s.aspdMul * rage); hero.swing = 0.18;
      heroHit(f, 1, false);
    }
    if (!f.dead) { f.atkT -= dt; if (f.atkT <= 0) { f.atkT += 1 / f.e.aspd; heroTake(hitDmg(f.e.atk, s.def), f); } }
  } else hero.atkT = Math.min(hero.atkT, 0.3);
  autoSkills();
  for (const n of nums) { n.t += dt; n.y -= 26 * dt; }
  nums = nums.filter((n) => n.t < 0.9);
  for (const e of fx) e.t += dt;
  fx = fx.filter((e) => e.t < (e.k === 'lvl' ? 1.2 : e.k === 'drop' ? 0.9 : 0.45));
}
const SPEED = 1.6; // nhịp trận: 1 giây thật = 1,6 giây trong game
function update(dt) { tick(dt * SPEED); if (st.speed2) tick(dt * SPEED); }

// ---------- Vẽ ----------
const MOBC = { slime: '#7fd39a', bee: '#f6d55c', mushroom: '#e86a6a', wolf: '#9aa0b5', bat: '#8a6fc8', scorpion: '#e0a050', skull: '#efe8dc', golem: '#8a8fa8', imp: '#e0566a', knight: '#5a5470' };
const mobColor = (t) => MOBC[t] || '#9aa0b5';
const skyCache = {};
function sky(ctx, r, abyss) {
  const key = r + (abyss ? 'a' : '');
  if (!skyCache[key]) {
    const g = ctx.createLinearGradient(0, 0, 0, GROUND); const c = REGIONS[r].sky;
    g.addColorStop(0, abyss ? '#120f20' : c[0]); g.addColorStop(1, abyss ? '#3a2f5c' : c[1]); skyCache[key] = g;
  }
  return skyCache[key];
}
function render() {
  const ctx = view.ctx; if (!B) return;
  const r = regionOf(B.stage), R = REGIONS[r], abyss = B.stage > CAMPAIGN;
  ctx.fillStyle = sky(ctx, r, abyss); ctx.fillRect(0, 0, W, GROUND);
  // đồi xa trôi chậm
  const off = (tg * 8) % 120;
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(0, GROUND);
  for (let x = -off; x < W + 120; x += 120) { ctx.quadraticCurveTo(x + 30, GROUND - 46, x + 60, GROUND - 22); ctx.quadraticCurveTo(x + 90, GROUND - 2, x + 120, GROUND - 26); }
  ctx.lineTo(W, GROUND); ctx.fill();
  if (abyss || r >= 3) { ctx.fillStyle = 'rgba(253,227,160,.7)'; for (let i = 0; i < 12; i++) { const x = (i * 71 + 13) % W, y = (i * 37) % 90 + 8; ctx.fillRect(x, y, 1.6, 1.6); } }
  ctx.fillStyle = abyss ? '#2b2640' : R.ground; ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(0, GROUND, W, 3);
  ctx.fillStyle = 'rgba(0,0,0,.08)'; const go = (tg * 30) % 40; for (let x = -go; x < W; x += 40) ctx.fillRect(x, GROUND + 14, 18, 3);
  // quái
  for (let i = B.foes.length - 1; i >= 0; i--) drawMob(ctx, B.foes[i], i);
  drawHero(ctx);
  // hiệu ứng
  for (const e of fx) {
    if (e.t < 0) continue;
    const k = e.t / 0.45;
    if (e.k === 'poof') { ctx.globalAlpha = 1 - k; ctx.fillStyle = e.c; for (let j = 0; j < 6; j++) { const a = j * 1.05; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * k * 26, e.y + Math.sin(a) * k * 18, 4 * (1 - k) + 1, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    else if (e.k === 'whirl') { ctx.strokeStyle = 'rgba(123,104,200,' + (1 - k) + ')'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(HERO_X + 70, GROUND - 22, 30 + k * 110, 14 + k * 20, 0, 0, 7); ctx.stroke(); }
    else if (e.k === 'bolt') { ctx.strokeStyle = 'rgba(253,227,160,' + (1 - k) + ')'; ctx.lineWidth = 5; ctx.beginPath(); let y = 0, x = e.x; ctx.moveTo(x, 0); while (y < GROUND - 20) { y += 18; x += (j(y) - 0.5) * 18; ctx.lineTo(x, y); } ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.stroke(); }
    else if (e.k === 'drop') { const kk = e.t / 0.9; ctx.globalAlpha = 1 - kk; ctx.fillStyle = e.c; ctx.save(); ctx.translate(e.x, e.y - Math.sin(kk * Math.PI) * 30); ctx.rotate(kk * 6); ctx.fillRect(-5, -5, 10, 10); ctx.restore(); ctx.globalAlpha = 1; }
    else if (e.k === 'lvl') { const kk = e.t / 1.2; ctx.globalAlpha = 1 - kk; ctx.fillStyle = '#e8862a'; ctx.font = '900 16px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.fillText(T('LÊN CẤP!', 'LEVEL UP!'), HERO_X, GROUND - 70 - kk * 20); ctx.globalAlpha = 1; }
  }
  ctx.textAlign = 'center';
  for (const n of nums) { ctx.globalAlpha = Math.min(1, 2 - n.t * 2.2); ctx.font = (n.big ? '900 15px ' : '800 11px ') + '"Be Vietnam Pro",system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(n.txt, n.x + 1, n.y + 1); ctx.fillStyle = n.c; ctx.fillText(n.txt, n.x, n.y); }
  ctx.globalAlpha = 1;
  drawHud(ctx);
}
function j(y) { const v = Math.sin(y * 12.9898 + Math.floor(tg * 20) * 7.13) * 43758.5453; return v - Math.floor(v); }
function bar(ctx, x, y, w, h, k, c, bg) {
  ctx.fillStyle = bg || 'rgba(53,45,92,.35)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = c; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, k)), h);
}
function drawHud(ctx) {
  const s = stats(), abyss = B.stage > CAMPAIGN;
  ctx.textAlign = 'left'; ctx.font = '800 11px "Be Vietnam Pro",system-ui';
  const dark = abyss || regionOf(B.stage) >= 3;
  ctx.fillStyle = dark ? '#f3effc' : '#352d5c';
  const R = REGIONS[regionOf(B.stage)];
  ctx.fillText(B.daily ? T('🗝️ Hầm ngục hôm nay', '🗝️ Daily Dungeon') : stageLabel(B.stage) + ' · ' + (abyss ? T('Vực Sâu', 'The Abyss') : T(R.vi, R.en)), 8, 15);
  ctx.textAlign = 'right';
  ctx.fillText(B.daily ? '' : st.farm ? T('🔁 Đang cày', '🔁 Farming') : T('⏩ Tiến lên', '⏩ Pushing'), W - 8, 15);
  if (st.speed2) ctx.fillText('×2', W - 8, 28);
  if (B.bossT) {
    const f = B.foes[0];
    ctx.textAlign = 'center'; ctx.fillText((f ? (B.daily ? T('Bóng Ma Hầm Ngục', 'Dungeon Wraith') : bossName(B.stage)) : '') + ' · ⏱ ' + Math.ceil(B.bossT) + 's', W / 2, 32);
    bar(ctx, 60, 37, W - 120, 7, f ? f.hp / f.max : 0, '#e0435a');
    bar(ctx, 60, 45, W - 120, 2, B.bossT / (B.daily ? 45 : BOSS_TIME), '#f2c14e');
  } else {
    const w = 12, x0 = W / 2 - (B.need * (w + 3)) / 2;
    for (let i = 0; i < B.need; i++) { ctx.fillStyle = i < B.kills ? '#f2c14e' : 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(x0 + i * (w + 3) + w / 2, 30, 4, 0, 7); ctx.fill(); }
  }
  // máu Bông
  bar(ctx, HERO_X - 24, GROUND - 52, 48, 5, hero.hp / s.hp, '#3fb47a');
  if (hero.shield > 0) bar(ctx, HERO_X - 24, GROUND - 56, 48 * Math.min(1, hero.shield / s.hp), 3, '#5bb8e8', 'rgba(0,0,0,0)');
}
function drawHero(ctx) {
  const x = HERO_X, bob = Math.sin(tg * 5) * 1.5, y = GROUND - 18 + bob - (hero.dead ? 0 : 0);
  const w = st.equip.weapon, wc = w ? RARITY[w.rarity].c : '#b98a5a';
  ctx.save();
  if (hero.dead) ctx.globalAlpha = Math.max(0.2, hero.dead / 1.4);
  // bóng
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(x, GROUND + 1, 16, 4, 0, 0, 7); ctx.fill();
  if (hero.rageT > 0) { ctx.fillStyle = 'rgba(232,83,111,.22)'; ctx.beginPath(); ctx.arc(x, y, 26 + Math.sin(tg * 20) * 2, 0, 7); ctx.fill(); }
  // kiếm
  const sw = hero.swing > 0 ? (hero.swing / 0.18) : 0;
  ctx.save(); ctx.translate(x + 10, y + 2); ctx.rotate(-0.9 + (1 - sw) * 0 + sw * 1.9);
  ctx.fillStyle = '#4a4363'; ctx.fillRect(-2, -4, 4, 9); ctx.fillRect(-6, -5, 12, 3);
  ctx.fillStyle = wc; ctx.fillRect(-2.5, -28, 5, 24); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-2.5, -28, 2, 24);
  ctx.restore();
  ctx.fillStyle = hero.hurt > 0 ? '#ffd6de' : '#fff'; ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill(); ctx.stroke();
  const a = st.equip.armor; if (a) { ctx.strokeStyle = RARITY[a.rarity].c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 14.5, 0.55, Math.PI - 0.55); ctx.stroke(); }
  const h = st.equip.helm;
  if (h) { ctx.fillStyle = RARITY[h.rarity].c; ctx.beginPath(); ctx.arc(x, y - 7, 15, Math.PI + 0.5, -0.5); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(x + 5, y - 19, 5, 9, 0.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - 4, y - 1, 2.2, 0, 7); ctx.arc(x + 6, y - 1, 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x - 9, y + 5, 2.4, 0, 7); ctx.arc(x + 11, y + 5, 2.4, 0, 7); ctx.fill();
  if (hero.shield > 0) { ctx.strokeStyle = 'rgba(91,184,232,.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 23, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(91,184,232,.12)'; ctx.fill(); }
  ctx.restore();
}
function drawMob(ctx, f, i) {
  const sc = f.boss ? 1.9 : 1, c = f.hurt > 0 ? '#ffffff' : mobColor(f.type);
  const bob = Math.sin(tg * 4 + f.bob) * 1.5;
  const x = f.x, y = GROUND - 14 * sc + bob;
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(x, GROUND + 1, 14 * sc, 3.5 * sc, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.fillStyle = c;
  const eye = (ex, ey, r, col) => { ctx.fillStyle = col || '#352d5c'; ctx.beginPath(); ctx.arc(ex, ey, r, 0, 7); ctx.fill(); };
  switch (f.type) {
    case 'slime': ctx.beginPath(); ctx.moveTo(-14, 13); ctx.quadraticCurveTo(-15, -12, 0, -12); ctx.quadraticCurveTo(15, -12, 14, 13); ctx.closePath(); ctx.fill(); eye(-5, 0, 2); eye(4, 0, 2); break;
    case 'bee': ctx.translate(0, -10 + Math.sin(tg * 10 + f.bob) * 3); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(2, -10, 6, 4, -0.5, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#4a4363'; ctx.fillRect(-2, -8, 3, 16); ctx.fillRect(5, -7, 3, 14); eye(-8, -2, 1.8); break;
    case 'mushroom': ctx.fillStyle = '#fdf3e2'; ctx.fillRect(-6, -2, 12, 15); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -2, 14, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-6, -8, 2.5, 0, 7); ctx.arc(5, -10, 2, 0, 7); ctx.fill(); eye(-3, 5, 1.6); eye(3, 5, 1.6); break;
    case 'wolf': ctx.beginPath(); ctx.ellipse(2, 3, 15, 9, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(-12, -4, 8, 7, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(-15, -9); ctx.lineTo(-13, -18); ctx.lineTo(-9, -10); ctx.fill(); ctx.fillRect(-8, 8, 4, 6); ctx.fillRect(8, 8, 4, 6); eye(-14, -5, 1.6, '#e8536f'); break;
    case 'bat': { ctx.translate(0, -12 + Math.sin(tg * 8 + f.bob) * 4); const fl = Math.sin(tg * 18 + f.bob) * 5; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-20, -6 + fl); ctx.lineTo(-12, 4); ctx.moveTo(4, 0); ctx.lineTo(20, -6 + fl); ctx.lineTo(12, 4); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); eye(-3, -1, 1.6, '#fde3a0'); eye(3, -1, 1.6, '#fde3a0'); break; }
    case 'scorpion': ctx.beginPath(); ctx.ellipse(0, 6, 13, 7, 0, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(10, 4); ctx.quadraticCurveTo(22, -14, 6, -16); ctx.stroke(); ctx.beginPath(); ctx.arc(-14, 2, 4, 0, 7); ctx.fill(); eye(-6, 3, 1.5); break;
    case 'skull': ctx.beginPath(); ctx.arc(0, -2, 12, 0, 7); ctx.fill(); ctx.fillRect(-7, 6, 14, 7); eye(-4.5, -2, 3.2); eye(4.5, -2, 3.2); ctx.fillStyle = '#352d5c'; ctx.fillRect(-4, 9, 2, 4); ctx.fillRect(1, 9, 2, 4); break;
    case 'golem': ctx.beginPath(); ctx.moveTo(-14, 13); ctx.lineTo(-12, -10); ctx.lineTo(0, -15); ctx.lineTo(12, -10); ctx.lineTo(14, 13); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#b3a5f0'; ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(-3, -22); ctx.lineTo(0, -12); ctx.fill(); eye(-5, -3, 2, '#fde3a0'); eye(5, -3, 2, '#fde3a0'); break;
    case 'imp': ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(-11, -17); ctx.lineTo(-4, -9); ctx.moveTo(9, -6); ctx.lineTo(11, -17); ctx.lineTo(4, -9); ctx.fill(); eye(-4, -1, 2, '#fde3a0'); eye(4, -1, 2, '#fde3a0'); break;
    default: ctx.beginPath(); ctx.moveTo(-12, 13); ctx.quadraticCurveTo(-13, -14, 0, -15); ctx.quadraticCurveTo(13, -14, 12, 13); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff7a90'; ctx.fillRect(-7, -6, 5, 3); ctx.fillRect(2, -6, 5, 3); ctx.fillStyle = '#c9cde0'; ctx.fillRect(-16, -2, 3, 16);
  }
  if (f.boss) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(-8, -15); ctx.lineTo(-8, -22); ctx.lineTo(-4, -18); ctx.lineTo(0, -24); ctx.lineTo(4, -18); ctx.lineTo(8, -22); ctx.lineTo(8, -15); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  if (!f.boss && i === 0 && f.hp < f.max) bar(ctx, x - 16, GROUND - 38, 32, 4, f.hp / f.max, '#e0435a');
}

// ---------- Thanh trên: tài nguyên + kỹ năng ----------
function buildSkills() {
  $('skills').innerHTML = SKILLS.map((k, i) => '<button class="sk" data-sk="' + i + '" aria-label="' + esc(T(k.vi, k.en)) + '"><b>' + (i + 1) + '</b>' + k.icon + '<small></small></button>').join('') +
    '<button class="tg" id="t-auto" aria-pressed="false"></button><button class="tg" id="t-farm" aria-pressed="false"></button><button class="tg" id="t-spd" aria-pressed="false">×2</button>';
}
buildSkills();
const skBtns = [...document.querySelectorAll('.sk')];
// [w24] kỹ năng ăn ngay lúc chạm xuống (pointerdown) thay vì lúc nhả tay (click) – nhanh hơn ~80–150 ms, bấm liên tục không trễ.
// Bàn phím / trình đọc màn hình (click không qua con trỏ) vẫn dùng click như cũ.
let skDown = -1;
$('skills').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-sk]'); if (!b || b.disabled || e.button > 0) return;
  skDown = +b.dataset.sk; if (!useSkill(skDown)) Hub.sound.play('error'); refreshBar();
});
$('skills').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.sk) { if (skDown === +b.dataset.sk && e.detail) { skDown = -1; return; } skDown = -1; if (!useSkill(+b.dataset.sk)) Hub.sound.play('error'); refreshBar(); return; }
  if (b.id === 't-auto') { st.auto = !st.auto; Hub.sound.play('click'); }
  if (b.id === 't-farm') toggleFarm();
  if (b.id === 't-spd') { st.speed2 = !st.speed2; Hub.sound.play('click'); }
  refreshBar();
});
function toggleFarm() {
  st.farm = !st.farm; Hub.sound.play('click');
  if (!st.farm && st.stage < st.reach && B && !B.daily) { /* tiếp tục đẩy từ màn hiện tại */ }
  refreshBar(); if (tab === 'map') renderPanel();
}
let barKey = '';
function refreshBar() {
  const key = [fmt(st.gold), fmt(st.dust), st.level, Math.floor(st.xp / xpNeed(st.level) * 20), st.sp, st.auto, st.farm, st.speed2, Hub.lang()].join('|');
  if (key !== barKey) {
    barKey = key;
    $('r-lv').innerHTML = T('Cấp ', 'Lv ') + st.level + '<i style="width:' + Math.round(st.xp / xpNeed(st.level) * 100) + '%"></i>';
    $('r-gold').textContent = '🪙 ' + fmt(st.gold);
    $('r-dust').textContent = '✨ ' + fmt(st.dust);
    $('r-sp').hidden = !st.sp; $('r-sp').textContent = '⭐ ' + st.sp + T(' điểm', ' pts');
    $('t-auto').setAttribute('aria-pressed', !!st.auto); $('t-auto').textContent = T('Tự dùng', 'Auto');
    $('t-farm').setAttribute('aria-pressed', !!st.farm); $('t-farm').textContent = st.farm ? T('🔁 Cày', '🔁 Farm') : T('⏩ Tiến', '⏩ Push');
    $('t-spd').setAttribute('aria-pressed', !!st.speed2);
  }
  skBtns.forEach((b, i) => {
    const lv = skillLevel(st, i), cd = cdOf(i);
    b.disabled = !lv;
    b.style.setProperty('--p', lv ? (cds[i] / cd).toFixed(3) : 0);
    b.classList.toggle('ready', !!lv && cds[i] <= 0);
    const t = lv ? (cds[i] > 0 ? Math.ceil(cds[i]) + 's' : 'Lv' + lv) : '🔒';
    if (b.lastChild.textContent !== t) b.lastChild.textContent = t;
  });
}

// ---------- Bảng thẻ ----------
const TABS = [['gear', '🎒', 'Trang bị', 'Gear'], ['forge', '🔨', 'Lò rèn', 'Forge'], ['skills', '✨', 'Kỹ năng', 'Skills'], ['map', '🗺️', 'Bản đồ', 'Map'], ['rebirth', '🌱', 'Chuyển sinh', 'Rebirth'], ['log', '📜', 'Nhật ký', 'Journal']];
let tab = 'gear', invSlot = 'all', forgeId = null, forgeMsg = '', protect = true, gemPick = -1;
function refreshTabs() {
  if (document.hidden) return;
  const dots = { gear: newGear && tab !== 'gear', skills: st.sp > 0 && tab !== 'skills', rebirth: soulGain() > 0 && tab !== 'rebirth' };
  $('tabs').innerHTML = TABS.map(([id, ic, vi, en]) => '<button role="tab" data-tab="' + id + '" aria-selected="' + (tab === id) + '"><span class="ti">' + ic + '</span> <span>' + T(vi, en) + '</span>' + (dots[id] ? '<span class="dot"></span>' : '') + '</button>').join('');
}
let tabsKey = '';
function refreshTabsLazy() { const k = [newGear, st.sp > 0, soulGain() > 0, tab].join(); if (k !== tabsKey) { tabsKey = k; refreshTabs(); } }
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; setTab(b.dataset.tab); });
function setTab(id) { tab = id; if (id === 'gear') newGear = false; Hub.sound.play('open'); refreshTabs(); renderPanel(); $('panel').scrollTop = 0; }
let renderT = 0;
function renderSoon() { if (!renderT) renderT = setTimeout(() => { renderT = 0; renderPanel(); }, 400); }

function slotIcon(id) { return SLOTS[SLOT_IDX[id]].icon; }
function tile(it, cls, attrs) {
  return '<button class="' + cls + '" style="--c:' + RARITY[it.rarity].c + '" ' + attrs + ' aria-label="' + esc(itemName(it, T)) + '"><em>' + it.ilvl + '</em>' + slotIcon(it.slot) +
    (it.plus ? '<b>+' + it.plus + '</b>' : '') + (cls === 'it' && isUpgrade(it) ? '<span class="up">▲</span>' : '') + (it.lock ? '<span class="lk">🔒</span>' : '') + '</button>';
}
const STATROWS = [['⚔️', 'atk', 'Tấn công', 'Attack'], ['❤️', 'hp', 'Máu', 'Life'], ['🛡️', 'def', 'Phòng thủ', 'Defense'], ['⚡', 'aspd', 'Tốc đánh', 'Attack speed', 1], ['🎯', 'crit', 'Chí mạng', 'Crit chance', 1], ['💥', 'critDmg', 'ST chí mạng', 'Crit damage', 1], ['🩸', 'lifeSteal', 'Hút máu', 'Life steal', 1], ['💚', 'regen', 'Hồi máu/giây', 'Regen/s', 1], ['✨', 'skillDmg', 'ST kỹ năng', 'Skill dmg', 1], ['⏳', 'cdr', 'Giảm hồi chiêu', 'Cooldown red.', 1], ['👑', 'bossDmg', 'ST lên trùm', 'Boss dmg', 1], ['🪙', 'gold', 'Vàng', 'Gold find', 1], ['🍀', 'mf', 'May mắn rơi đồ', 'Magic find', 1], ['📘', 'xp', 'Kinh nghiệm', 'Experience', 1]];
function renderGear() {
  const s = stats();
  let h = '<div class="card"><h3>' + T('Đang trang bị', 'Equipped') + '<small>' + T('Sức mạnh', 'Power') + ' <span class="power">' + fmt(powerOf(s)) + '</span></small></h3><div class="eq">';
  for (const sl of SLOTS) { const it = st.equip[sl.id]; h += it ? tile(it, 'slot', 'data-eq="' + sl.id + '"') : '<button class="slot empty" disabled aria-label="' + esc(T(sl.vi, sl.en)) + '">' + sl.icon + '</button>'; }
  h += '</div></div><div class="card"><h3>' + T('Chỉ số', 'Stats') + '</h3><div class="stats">';
  for (const [ic, k, vi, en, p] of STATROWS) h += '<span><i>' + ic + ' ' + T(vi, en) + '</i>' + (p ? pct(s[k]) : fmt(s[k])) + '</span>';
  h += '</div>';
  const act = [];
  for (const [k, n] of Object.entries(s.sets)) { const SS = SETS[k]; act.push('<li class="set' + (n >= 2 ? ' on' : '') + '"><b style="color:' + SS.c + '">' + T(SS.vi, SS.en) + ' (' + n + '/4)</b>: ' + T(SS.d2[0], SS.d2[1]) + (n >= 4 ? ' · ' + T(SS.d4[0], SS.d4[1]) : '') + '</li>'); }
  for (const l of s.legends) act.push('<li class="leg">🟠 ' + T(LEGENDS[l].vi, LEGENDS[l].en) + '</li>');
  if (act.length) h += '<ul class="lines">' + act.join('') + '</ul>';
  h += '</div>';
  const ups = new Map(st.inv.map((it) => [it, isUpgrade(it)]));
  const list = st.inv.filter((it) => invSlot === 'all' || it.slot === invSlot).sort((a, b) => (ups.get(b) - ups.get(a)) || (b.rarity - a.rarity) || (b.ilvl - a.ilvl));
  h += '<div class="card"><h3>' + T('Túi đồ', 'Bag') + '<small>' + st.inv.length + '/' + INV_MAX + '</small></h3>';
  h += '<div class="chips"><button data-is="all" aria-pressed="' + (invSlot === 'all') + '">' + T('Tất cả', 'All') + '</button>' + SLOTS.map((sl) => '<button data-is="' + sl.id + '" aria-pressed="' + (invSlot === sl.id) + '" aria-label="' + esc(T(sl.vi, sl.en)) + '">' + sl.icon + '</button>').join('') + '</div>';
  h += '<div class="row" style="margin-top:8px"><button class="btn pri" data-a="best">⚡ ' + T('Mặc đồ tốt nhất', 'Equip best') + '</button><button class="btn" data-a="mass">♻️ ' + T('Phân giải đồ thừa', 'Salvage extras') + '</button>' +
    '<label class="row" style="gap:4px;font-size:.8rem;font-weight:700">' + T('Tự phân giải dưới', 'Auto-salvage below') + ' <select class="btn" id="filter">' + RARITY.slice(0, 5).map((r, i) => '<option value="' + i + '"' + (st.filter === i ? ' selected' : '') + '>' + (i ? T(r.vi, r.en) : T('Tắt', 'Off')) + '</option>').join('') + '</select></label></div>';
  h += list.length ? '<div class="inv">' + list.map((it) => tile(it, 'it', 'data-inv="' + it.id + '"')).join('') + '</div>' : '<p class="muted">' + T('Túi trống. Đánh quái để nhặt đồ nhé!', 'Empty. Defeat monsters to find gear!') + '</p>';
  h += '<p class="muted">' + T('▲ xanh = mạnh hơn đồ đang mặc. Số nhỏ góc trái là cấp đồ. Đồ khóa 🔒 không bị phân giải.', 'Green ▲ = stronger than what you wear. The small number is item level. Locked 🔒 items are never salvaged.') + '</p></div>';
  return h;
}
function affixText(a) { const A = AFFIX[a.k]; return A.pct ? '+' + pct(a.v) + ' ' + T(A.vi.replace('% ', ''), A.en.replace('% ', '')) : '+' + fmt(a.v) + ' ' + T(A.vi, A.en); }
function affixMax(it, k) {
  const A = AFFIX[k], m = RARITY[it.rarity].mult;
  return A.pct ? A.r[1] * (1 + Math.min(it.ilvl, 120) / 150) * m : A.r[1] * unitAt(it.ilvl)[A.unit] * m;
}
function affixMin(it, k) {
  const A = AFFIX[k], m = RARITY[it.rarity].mult, lo = A.r[0] + (it.rarity >= 5 ? 0.7 * (A.r[1] - A.r[0]) : 0);
  return A.pct ? lo * (1 + Math.min(it.ilvl, 120) / 150) * m : lo * unitAt(it.ilvl)[A.unit] * m;
}
function itemLines(it) {
  const S0 = SLOTS[SLOT_IDX[it.slot]], bn = { atk: ['⚔️ Tấn công', '⚔️ Attack'], hp: ['❤️ Máu', '❤️ Life'], def: ['🛡️ Phòng thủ', '🛡️ Defense'] }[S0.base];
  let h = '<ul class="lines"><li class="base"><span>' + T(bn[0], bn[1]) + '</span><span>' + fmt(it.base * plusMult(it.plus)) + '</span></li>';
  for (const a of it.affixes) h += '<li><span>' + affixText(a) + '</span></li>';
  if (it.legend !== undefined) h += '<li class="leg">🟠 ' + T(LEGENDS[it.legend].vi, LEGENDS[it.legend].en) + '</li>';
  if (it.set !== undefined) {
    const SS = SETS[it.set], n = stats().sets[it.set] || 0;
    h += '<li class="set' + (n >= 2 ? ' on' : '') + '"><b style="color:' + SS.c + '">' + T('Bộ ', 'Set: ') + T(SS.vi, SS.en) + ' (' + n + '/4)</b><br>2: ' + T(SS.d2[0], SS.d2[1]) + '</li><li class="set' + (n >= 4 ? ' on' : '') + '">4: ' + T(SS.d4[0], SS.d4[1]) + '</li>';
  }
  if (it.sockets) h += '<li><span>' + socketsHtml(it) + '</span></li>';
  return h + '</ul>';
}
function socketsHtml(it) {
  let h = '';
  for (let i = 0; i < it.sockets; i++) { const g = it.gems[i]; if (g) { const G = GEMS.find((x) => x.id === g.t); h += '<span class="sock f" style="--g:' + G.c + '" title="' + esc(T(G.vi, G.en)) + '">' + g.l + '</span>'; } else h += '<span class="sock"></span>'; }
  return h;
}
function powerWith(it) {
  const eq = Object.assign({}, st.equip, { [it.slot]: it });
  return powerOf(computeStats(Object.assign({}, st, { equip: eq }))) - powerOf(stats());
}
function openItem(it, equipped) {
  const R = RARITY[it.rarity], S0 = SLOTS[SLOT_IDX[it.slot]];
  let h = '<div class="box" style="--c:' + R.c + '"><h2>' + esc(itemName(it, T)) + (it.plus ? ' +' + it.plus : '') + '</h2><div class="meta">' + T(R.vi, R.en) + ' · ' + S0.icon + ' ' + T(S0.vi, S0.en) + ' · ' + T('Cấp đồ ', 'Item lv ') + it.ilvl + '</div>' + itemLines(it);
  if (!equipped) {
    const cur = st.equip[it.slot], d = powerWith(it);
    h += '<p class="muted">' + (cur ? T('So với ', 'Versus ') + esc(itemName(cur, T)) + (cur.plus ? ' +' + cur.plus : '') : T('Ô này đang trống', 'This slot is empty')) + ': <span class="pw ' + (d >= 0 ? 'plus' : 'minus') + '">' + T('Sức mạnh ', 'Power ') + (d >= 0 ? '+' : '') + fmt(d) + (d >= 0 ? ' ▲' : ' ▼') + '</span></p>';
  }
  h += '<div class="row" style="margin-top:10px">';
  if (!equipped) h += '<button class="btn pri" data-a="equip" data-id="' + it.id + '">' + T('Trang bị', 'Equip') + '</button>';
  h += '<button class="btn warm" data-a="toforge" data-id="' + it.id + '">🔨 ' + T('Rèn', 'Forge') + '</button>';
  if (!equipped) h += '<button class="btn" data-a="lock" data-id="' + it.id + '">' + (it.lock ? '🔓 ' + T('Mở khóa', 'Unlock') : '🔒 ' + T('Khóa', 'Lock')) + '</button>' +
    '<button class="btn" data-a="salv" data-id="' + it.id + '"' + (it.lock ? ' disabled' : '') + '>♻️ +' + salvageValue(it) + ' ✨</button>';
  h += '<button class="btn" data-a="close">' + T('Đóng', 'Close') + '</button></div></div>';
  sheet(h);
}
function findItem(id) { id = +id; return Object.values(st.equip).find((x) => x && x.id === id) || st.inv.find((x) => x.id === id); }
function equip(it) {
  const i = st.inv.indexOf(it); if (i < 0) return;
  const cur = st.equip[it.slot]; st.inv.splice(i, 1);
  if (cur) st.inv.push(cur);
  st.equip[it.slot] = it; dirty(); checkSets();
  Hub.sound.play('flag');
}
function checkSets() { const s = stats(); for (const n of Object.values(s.sets)) if (n >= 4) Hub.unlock('set4'); }
function equipBest() {
  let n = 0;
  for (const sl of SLOTS) {
    const best = st.inv.filter((x) => x.slot === sl.id).sort((a, b) => score(b) - score(a))[0];
    if (best && isUpgrade(best)) { equip(best); n++; }
  }
  note(n ? T('Đã thay ', 'Equipped ') + n + T(' món tốt hơn', ' better items') : T('Đồ đang mặc đã tốt nhất rồi', 'Already wearing your best'));
}
function massSalvage() {
  let n = 0, d = 0;
  st.inv = st.inv.filter((it) => { if (it.lock || isUpgrade(it) || it.rarity >= 4) return true; n++; d += salvageValue(it); return false; });
  st.dust += d;
  note(n ? '♻️ ' + n + T(' món → ', ' items → ') + fmt(d) + ' ✨' : T('Không có đồ thừa (đồ Huyền thoại, đồ khóa và đồ tốt hơn được giữ lại)', 'Nothing to salvage (Legendaries, locked and better items are kept)'), 3000);
}

// ---------- Lò rèn ----------
function forgeItem() { let it = forgeId != null && findItem(forgeId); if (!it) { it = st.equip.weapon || Object.values(st.equip).find(Boolean) || null; forgeId = it ? it.id : null; } return it; }
function renderForge() {
  const it = forgeItem();
  let h = '<div class="card"><h3>' + T('Chọn đồ để rèn', 'Choose an item') + '</h3><div class="fpick">';
  for (const sl of SLOTS) { const e = st.equip[sl.id]; if (e) h += tile(e, 'slot', 'data-fs="' + e.id + '" aria-pressed="' + (it && e.id === it.id) + '"'); }
  if (it && !Object.values(st.equip).includes(it)) h += tile(it, 'slot', 'data-fs="' + it.id + '" aria-pressed="true"');
  h += '</div>' + (it ? '' : '<p class="muted">' + T('Chưa có trang bị nào.', 'No gear yet.') + '</p>') + '</div>';
  if (!it) return h;
  const R = RARITY[it.rarity];
  h += '<div class="card" style="border-top:5px solid ' + R.c + '"><h3><span style="color:' + R.c + '">' + esc(itemName(it, T)) + (it.plus ? ' +' + it.plus : '') + '</span><small>' + T(R.vi, R.en) + ' · ' + T('cấp ', 'lv ') + it.ilvl + '</small></h3>';
  // cường hóa
  if (it.plus >= MAX_PLUS) h += '<p class="ok">✨ ' + T('Đã đạt tối đa +15', 'Maxed at +15') + '</p>';
  else {
    const c = upgradeCost(it), ch = upgradeChance(it), base = Math.min(1, ch - it.luck);
    const canProt = it.plus >= 10, useProt = canProt && protect && st.charms > 0;
    h += '<h3 style="margin-top:4px">🔨 ' + T('Cường hóa', 'Upgrade') + ' +' + it.plus + ' → +' + (it.plus + 1) + '<small>' + T('Chỉ số gốc ', 'Base ') + fmt(it.base * plusMult(it.plus)) + ' → ' + fmt(it.base * plusMult(it.plus + 1)) + '</small></h3>';
    h += '<div class="chance" title="' + Math.round(ch * 100) + '%"><i style="width:' + Math.round(ch * 100) + '%"></i></div>';
    h += '<p class="muted">' + T('Tỉ lệ thành công ', 'Success chance ') + '<b>' + Math.round(ch * 100) + '%</b>' + (it.luck ? ' (' + Math.round(base * 100) + '% + ' + T('may mắn ', 'luck ') + Math.round(it.luck * 100) + '%)' : '') + '. ' +
      (canProt ? T('Thất bại sẽ tụt 1 cấp nếu không dùng bùa.', 'A failure drops 1 level without a charm.') : T('Thất bại không mất gì, còn cộng may mắn cho lần sau.', 'Failing costs nothing but resources and adds luck.')) + '</p>';
    if (canProt) h += '<label class="row muted" style="font-weight:700"><input type="checkbox" id="prot"' + (protect ? ' checked' : '') + '> 🧿 ' + T('Dùng bùa bảo hộ', 'Use protection charm') + ' (' + st.charms + ')</label>';
    h += '<div class="row"><button class="btn pri" data-a="up"' + (st.gold < c.gold || st.dust < c.dust ? ' disabled' : '') + '>' + T('Cường hóa', 'Upgrade') + ' · 🪙 ' + fmt(c.gold) + ' ✨ ' + fmt(c.dust) + (useProt ? ' 🧿1' : '') + '</button>' + (forgeMsg ? '<span class="flash">' + forgeMsg + '</span>' : '') + '</div>';
  }
  // tẩy luyện
  if (it.affixes.length) {
    const c1 = reforgeCost(it, false), c2 = reforgeCost(it, true);
    h += '<h3 style="margin-top:14px">🎲 ' + T('Tẩy luyện', 'Reforge') + '<small>' + T('không bao giờ làm hỏng đồ', 'never breaks gear') + '</small></h3>';
    it.affixes.forEach((a, i) => {
      const mx = affixMax(it, a.k), mn = affixMin(it, a.k), q = Math.max(0, Math.min(1, (a.v - mn) / Math.max(1e-9, mx - mn)));
      h += '<div class="aff"><div>' + affixText(a) + '<div class="qbar"><i style="width:' + Math.round(q * 100) + '%"></i></div><span class="q">' + T('Chất lượng ', 'Quality ') + Math.round(q * 100) + '% · ' + T('tối đa ', 'max ') + (AFFIX[a.k].pct ? pct(mx) : fmt(mx)) + '</span></div><div class="row">' +
        '<button class="btn" data-a="rv" data-i="' + i + '"' + (st.gold < c1.gold || st.dust < c1.dust ? ' disabled' : '') + '>🎲 ' + T('Giá trị', 'Value') + '<br>🪙' + fmt(c1.gold) + ' ✨' + c1.dust + '</button>' +
        '<button class="btn" data-a="rf" data-i="' + i + '"' + (st.gold < c2.gold || st.dust < c2.dust ? ' disabled' : '') + '>🔄 ' + T('Đổi dòng', 'Affix') + '<br>🪙' + fmt(c2.gold) + ' ✨' + c2.dust + '</button></div></div>';
    });
  }
  // ngọc
  if (it.sockets) {
    h += '<h3 style="margin-top:14px">💎 ' + T('Khảm ngọc', 'Sockets') + '<small>' + T('chạm ngọc đã khảm để tháo', 'tap a gem to remove it') + '</small></h3><div class="row">';
    for (let i = 0; i < it.sockets; i++) {
      const g = it.gems[i];
      if (g) { const G = GEMS.find((x) => x.id === g.t); h += '<button class="gem" style="--g:' + G.c + '" data-a="unsock" data-i="' + i + '">' + T(G.vi, G.en) + ' ' + g.l + ' · ' + T(AFFIX[G.stat].vi, AFFIX[G.stat].en).replace('% ', '+' + (G.per * g.l) + '% ') + ' ✕</button>'; }
      else h += '<button class="btn" data-a="sockpick" data-i="' + i + '"' + (gemPick === i ? ' aria-pressed="true" style="outline:3px solid var(--primary)"' : '') + '>➕ ' + T('Lỗ trống', 'Empty socket') + '</button>';
    }
    h += '</div>';
    if (gemPick >= 0 && !it.gems[gemPick]) {
      const own = Object.entries(st.gems).filter(([, n]) => n > 0);
      h += own.length ? '<p class="muted">' + T('Chọn ngọc để khảm:', 'Pick a gem:') + '</p><div class="gems">' + own.map(([k, n]) => { const [t, l] = k.split(':'); const G = GEMS.find((x) => x.id === t); return '<button class="gem" style="--g:' + G.c + '" data-a="sock" data-k="' + k + '">' + T(G.vi, G.en) + ' ' + l + ' ×' + n + '</button>'; }).join('') + '</div>' : '<p class="muted">' + T('Bạn chưa có ngọc nào.', 'You have no gems.') + '</p>';
    }
  }
  h += '</div>';
  // túi ngọc + bùa
  const gems = Object.entries(st.gems).filter(([, n]) => n > 0).sort();
  h += '<div class="card"><h3>💎 ' + T('Túi ngọc', 'Gem pouch') + '<small>' + T('3 ngọc cùng loại, cùng cấp → 1 ngọc cấp cao hơn', '3 alike → 1 of the next level') + '</small></h3>';
  h += gems.length ? '<div class="gems">' + gems.map(([k, n]) => { const [t, l] = k.split(':'); const G = GEMS.find((x) => x.id === t); const can = n >= 3 && +l < GEM_MAX; const c = gemCombineCost(+l); return '<button class="gem" style="--g:' + G.c + '" data-a="comb" data-k="' + k + '"' + (can && st.gold >= c.gold ? '' : ' disabled') + '>' + T(G.vi, G.en) + ' ' + l + ' ×' + n + (can ? ' · ' + T('ghép', 'fuse') + ' 🪙' + fmt(c.gold) : '') + '</button>'; }).join('') + '</div>' : '<p class="muted">' + T('Quái thỉnh thoảng rơi ngọc, trùm rơi nhiều hơn.', 'Monsters sometimes drop gems; bosses drop more.') + '</p>';
  h += '<p class="muted">' + GEMS.map((G) => '<b style="color:' + G.c + '">' + T(G.vi, G.en) + '</b> ' + T(AFFIX[G.stat].vi, AFFIX[G.stat].en).replace('% ', '+' + G.per + '% ') + T('/cấp', '/lv')).join(' · ') + '</p></div>';
  h += '<div class="card"><h3>🧿 ' + T('Bùa bảo hộ', 'Protection charms') + '<small>' + T('đang có ', 'owned ') + st.charms + '</small></h3><p class="muted">' + T('Giữ cấp cường hóa khi thất bại từ +10. Trùm có thể rơi bùa.', 'Keeps the upgrade level when failing from +10. Bosses may drop them.') + '</p><button class="btn warm" data-a="charm"' + (st.dust < CHARM_COST ? ' disabled' : '') + '>' + T('Đổi', 'Buy') + ' ✨ ' + CHARM_COST + '</button></div>';
  return h;
}
function doUpgrade() {
  const it = forgeItem(); if (!it || it.plus >= MAX_PLUS) return;
  const c = upgradeCost(it); if (st.gold < c.gold || st.dust < c.dust) return;
  const useProt = it.plus >= 10 && protect && st.charms > 0;
  st.gold -= c.gold; st.dust -= c.dust;
  const r = tryUpgrade(it, rnd, useProt);
  if (useProt && r === 'fail') st.charms--;
  if (r === 'up') { st.stats.ups++; Hub.sound.play('bonus'); forgeMsg = '<span class="ok">✔ ' + T('Thành công! ', 'Success! ') + '+' + it.plus + '</span>'; if (it.plus >= 10) Hub.unlock('plus10'); if (it.plus >= 15) { Hub.unlock('plus15'); log('⚒️ ' + itemName(it, (a) => a) + ' +15', '⚒️ ' + itemName(it, (a, b) => b) + ' +15'); } }
  else if (r === 'drop') { Hub.sound.play('error'); forgeMsg = '<span class="bad">✖ ' + T('Thất bại, tụt về ', 'Failed, dropped to ') + '+' + it.plus + T(' (may mắn +6%)', ' (luck +6%)') + '</span>'; }
  else { Hub.sound.play('error'); forgeMsg = '<span class="bad">✖ ' + T('Thất bại', 'Failed') + (useProt ? T(', bùa đã giữ cấp', ', charm kept the level') : '') + T(' (may mắn +6%)', ' (luck +6%)') + '</span>'; }
  dirty();
}

// ---------- Kỹ năng ----------
function skillDesc(i, lv) {
  const k = SKILLS[i], L = Math.max(1, lv);
  if (i === 0) return T('Gây ', 'Deals ') + Math.round((k.dmg + k.per * L) * 100) + T('% tấn công lên mọi quái gần', '% attack to all nearby enemies');
  if (i === 1) return T('Khiên bằng ', 'Shield worth ') + Math.round((k.shield + k.per * L) * 100) + T('% máu trong 5 giây', '% life for 5 s');
  if (i === 2) return T('+', '+') + Math.round((k.aspd + k.per * L) * 100) + T('% tốc đánh trong 6 giây', '% attack speed for 6 s');
  return T('Sét gây ', 'Strikes for ') + Math.round((k.dmg + k.per * L) * 100) + T('% tấn công', '% attack');
}
function renderSkills() {
  let h = '<div class="card"><h3>' + T('Điểm kỹ năng', 'Skill points') + '<small>⭐ ' + st.sp + '</small></h3><p class="muted">' + T('Mỗi lần lên cấp được 1 điểm. Học kỹ năng mới tốn 1 điểm, nâng cấp tốn điểm bằng cấp hiện tại. Bật "Tự dùng" để Bông tự tung chiêu.', 'Each level grants 1 point. Learning costs 1, upgrading costs the current level. Turn on "Auto" and Bông casts by itself.') + '</p>' +
    '<button class="btn' + (st.auto ? ' pri' : '') + '" data-a="auto">' + (st.auto ? '✔ ' : '') + T('Tự dùng kỹ năng', 'Auto-cast skills') + '</button></div>';
  SKILLS.forEach((k, i) => {
    const lv = skillLevel(st, i), cost = Math.max(1, lv);
    h += '<div class="card skc"><div class="ic">' + k.icon + '</div><div><b>' + T(k.vi, k.en) + '</b> <span class="pill">' + (lv ? T('Cấp ', 'Lv ') + lv : T('Chưa học', 'Locked')) + '</span><p class="muted">' + skillDesc(i, lv) + ' · ⏳ ' + (Math.round(cdOf(i) * 10) / 10) + 's' + (lv ? '<br>' + T('Cấp sau: ', 'Next: ') + skillDesc(i, lv + 1) : '') + '</p></div>' +
      '<button class="btn pri" data-a="skup" data-i="' + i + '"' + (st.sp < cost ? ' disabled' : '') + '>' + (lv ? T('Nâng', 'Up') : T('Học', 'Learn')) + '<br>⭐' + cost + '</button></div>';
  });
  return h;
}

// ---------- Bản đồ ----------
function renderMap() {
  let h = '<div class="card"><h3>' + T('Đang ở ', 'Now at ') + stageLabel(st.stage) + '<small>' + T('Xa nhất ', 'Best ') + stageLabel(Math.max(1, st.maxStage - 1)) + '</small></h3>' +
    '<p class="muted">' + T('"Tiến lên": qua màn là đi tiếp. "Cày": lặp lại màn hiện tại để gom đồ. Thua thì Bông tự lùi một màn và chuyển sang cày.', '"Push" moves on after each clear. "Farm" repeats the current stage for loot. If Bông loses, it steps back one stage and starts farming.') + '</p>' +
    '<div class="row"><button class="btn' + (!st.farm ? ' pri' : '') + '" data-a="push">⏩ ' + T('Tiến lên', 'Push') + '</button><button class="btn' + (st.farm ? ' pri' : '') + '" data-a="farm">🔁 ' + T('Cày màn này', 'Farm here') + '</button></div></div>';
  const done = Hub.daily.done(), dl = Math.max(5, st.reach);
  h += '<div class="card" style="border-left:6px solid #f2c14e"><h3>🗝️ ' + T('Hầm ngục hôm nay', 'Daily Dungeon') + '<small>' + Hub.daily.label() + '</small></h3><p class="muted">' +
    T('Hạ Bóng Ma Hầm Ngục (sức mạnh ngang trùm màn ', 'Defeat the Dungeon Wraith (as strong as the stage ') + dl + T(') trong 45 giây để nhận 1 món Huyền thoại, ngọc và vàng. Mỗi ngày nhận thưởng 1 lần.', ' boss) within 45 s for a Legendary item, gems and gold. One reward per day.') + '</p>' +
    (done ? '<p class="ok">✔ ' + T('Đã nhận thưởng hôm nay, quay lại ngày mai nhé!', 'Claimed today – come back tomorrow!') + '</p>' : '<button class="btn warm" data-a="daily"' + (B && B.daily ? ' disabled' : '') + '>⚔️ ' + T('Vào hầm ngục', 'Enter') + '</button>') + '</div>';
  REGIONS.forEach((R, r) => {
    const a = r * 10 + 1;
    h += '<div class="card reg" style="--rc:' + R.sky[0] + '"><h3>' + T(R.vi, R.en) + '<small>' + T('Màn ', 'Stages ') + a + '–' + (a + 9) + ' · 👑 ' + T(R.boss[0], R.boss[1]) + '</small></h3><div class="stages">';
    for (let s = a; s < a + 10; s++) h += '<button data-st="' + s + '" class="' + (isBoss(s) ? 'boss' : '') + (s === st.stage ? ' cur' : '') + '"' + (s > st.reach ? ' disabled' : '') + '>' + (s > st.reach ? '🔒' : isBoss(s) ? '👑' : s) + '</button>';
    h += '</div></div>';
  });
  const ab = st.reach > CAMPAIGN;
  h += '<div class="card reg" style="--rc:#2b2640"><h3>🌌 ' + T('Vực Sâu vô tận', 'The endless Abyss') + '<small>' + (ab ? T('Tầng xa nhất ', 'Deepest ') + (st.reach - CAMPAIGN) : T('Mở sau khi phá đảo màn 60', 'Opens after stage 60')) + '</small></h3><p class="muted">' + T('Quái mạnh dần không giới hạn, đồ rơi cấp càng cao. Thử thách xem Bông xuống được bao sâu!', 'Monsters keep growing stronger and drops keep improving. How deep can Bông go?') + '</p>' +
    (ab ? '<div class="row"><button class="btn pri" data-st="' + st.reach + '">⬇ ' + T('Tới tầng ', 'Go to floor ') + (st.reach - CAMPAIGN) + '</button>' + (st.reach - 10 > CAMPAIGN ? '<button class="btn" data-st="' + (st.reach - 10) + '">' + T('Tầng ', 'Floor ') + (st.reach - 10 - CAMPAIGN) + '</button>' : '') + '</div>' : '') + '</div>';
  return h;
}
function goStage(s) {
  if (s > st.reach) return;
  st.stage = s; if (s < st.reach) st.farm = true;
  startStage(false); Hub.sound.play('click'); refreshBar(); renderPanel();
}
function startDaily() {
  if (Hub.daily.done()) return;
  startStage(true); note('🗝️ ' + T('Vào hầm ngục! 45 giây...', 'Into the Dungeon! 45 seconds...'));
  renderPanel();
}
function dailyWin() {
  const lv = B.stage;
  const r = lv >= 25 && rnd() < 0.2 ? 5 : 4;
  const it = dropItem(lv + 2, true, 0, r);
  addGem(GEMS[Math.floor(rnd() * 4)].id, 2, true); addGem(GEMS[Math.floor(rnd() * 4)].id, 1, false);
  const g = enemyAt(lv, true).gold * 3; st.gold += g;
  Hub.daily.complete({ stage: lv }); Hub.unlock('daily');
  Hub.sound.play('record');
  sheet('<div class="box" style="--c:#f2c14e"><h2>🗝️ ' + T('Chinh phục hầm ngục!', 'Dungeon cleared!') + '</h2><ul class="lines"><li><span style="color:' + RARITY[it.rarity].c + ';font-weight:800">' + esc(itemName(it, T)) + '</span></li><li>💎 ' + T('2 viên ngọc', '2 gems') + '</li><li>🪙 ' + fmt(g) + '</li></ul><div class="row"><button class="btn pri" data-a="close">' + T('Tuyệt!', 'Great!') + '</button></div></div>');
  log('🗝️ ' + T('Vượt hầm ngục', 'Dungeon cleared'), '🗝️ Dungeon cleared');
  B = null; setTimeout(() => { startStage(false); if (tab === 'map') renderPanel(); }, 0);
}

// ---------- Chuyển sinh ----------
function soulGain() { return Math.max(0, soulsFor(st.maxStage) - (st.soulsGot || 0)); }
function renderRebirth() {
  const g = soulGain();
  let h = '<div class="card"><h3>🌱 ' + T('Chuyển sinh', 'Rebirth') + '<small>' + T('Đã chuyển sinh ', 'Rebirths ') + st.rebirths + '</small></h3><p class="muted">' +
    T('Khi kẹt, hãy chuyển sinh: Bông về cấp 1, màn 1 và học lại kỹ năng, nhưng giữ nguyên toàn bộ trang bị, vàng, bụi, ngọc. Bạn nhận Hồn Tinh theo màn xa nhất từng đạt (từ màn 30) để mua thiên phú vĩnh viễn. Chỉ nhận thêm Hồn Tinh khi vượt kỷ lục cũ.', 'When stuck, rebirth: Bông returns to level 1 and stage 1 and relearns skills, but keeps all gear, gold, dust and gems. You earn Soul Shards based on your best stage ever (from stage 30) to buy permanent talents. More shards come only from beating your record.') + '</p>' +
    '<p><b>💠 ' + T('Hồn Tinh: ', 'Soul Shards: ') + st.souls + '</b> · ' + T('Nhận nếu chuyển sinh bây giờ: ', 'Gain now: ') + '<b class="' + (g ? 'ok' : '') + '">+' + g + '</b></p>' +
    '<button class="btn warm" data-a="rebirth"' + (g ? '' : ' disabled') + '>🌱 ' + T('Chuyển sinh', 'Rebirth') + '</button>' + (g ? '' : '<p class="muted">' + (st.maxStage < 31 ? T('Cần vượt màn 30.', 'Clear stage 30 first.') : T('Hãy vượt kỷ lục màn để nhận thêm Hồn Tinh.', 'Beat your best stage to earn more shards.')) + '</p>') + '</div>';
  h += '<div class="tal">' + TALENTS.map((t) => {
    const lv = st.talents[t.id] || 0, c = talentCost(lv), mx = lv >= t.max;
    return '<div class="card"><b>' + T(t.vi, t.en) + '</b><span class="pill">' + lv + '/' + t.max + '</span><span class="muted">' + T(t.d[0], t.d[1]) + T(' mỗi cấp', ' per level') + '</span><button class="btn pri" data-a="tal" data-id="' + t.id + '"' + (mx || st.souls < c ? ' disabled' : '') + '>' + (mx ? T('Tối đa', 'Max') : '💠 ' + c) + '</button></div>';
  }).join('') + '</div>';
  return h;
}
function doRebirth() {
  const g = soulGain(); if (!g) return;
  st.souls += g; st.soulsGot = soulsFor(st.maxStage);
  st.level = 1; st.xp = 0; st.stage = 1; st.reach = 1; st.farm = false; st.sp = 0; st.skills = [1, 0, 0, 0]; st.rebirths++;
  dirty(); Hub.unlock('rebirth'); Hub.sound.play('record');
  log('🌱 ' + T('Chuyển sinh, +', 'Rebirth, +') + g + ' 💠', '🌱 Rebirth, +' + g + ' 💠');
  startStage(false); save(); refreshBar(); renderPanel();
}

// ---------- Nhật ký ----------
function renderLog() {
  const s = st.stats, un = Hub.unlocked() || {};
  const ach = (Hub.meta.achievements || []);
  let h = '<div class="card"><h3>📊 ' + T('Thống kê', 'Statistics') + '</h3><div class="stats">' +
    [['⚔️', T('Quái đã hạ', 'Monsters slain'), fmt(s.kills)], ['👑', T('Trùm đã hạ', 'Bosses slain'), s.bosses], ['🎁', T('Đồ đã nhặt', 'Items found'), fmt(s.drops)], ['🟠', T('Huyền thoại', 'Legendaries'), s.legends], ['🔨', T('Cường hóa thành công', 'Upgrades'), s.ups], ['🌱', T('Chuyển sinh', 'Rebirths'), st.rebirths], ['🏔️', T('Màn xa nhất', 'Best stage'), Math.max(1, st.maxStage - 1)], ['🎲', T('Bảo hiểm Huyền thoại', 'Legendary pity'), st.pity + '/120']]
      .map(([i, a, b]) => '<span><i>' + i + ' ' + a + '</i>' + b + '</span>').join('') + '</div></div>';
  h += '<div class="card"><h3>🏅 ' + T('Thành tích', 'Achievements') + '</h3><div class="ach">' + ach.map((a) => '<div class="' + (un[a.id] ? 'on' : '') + '">' + a.icon + ' <b>' + esc(T(a.name, a.name_en)) + '</b><br>' + esc(T(a.desc, a.desc_en)) + '</div>').join('') + '</div></div>';
  h += '<div class="card"><h3>📜 ' + T('Gần đây', 'Recent') + '</h3>' + (st.log.length ? '<ol class="log">' + st.log.map((l) => '<li>' + esc(T(l[0], l[1])) + '</li>').join('') + '</ol>' : '<p class="muted">' + T('Chưa có gì đáng nhớ.', 'Nothing yet.') + '</p>') +
    '<div class="row" style="margin-top:10px"><button class="btn" data-a="reset">🗑️ ' + T('Chơi lại từ đầu', 'Reset save') + '</button></div></div>';
  return h;
}

// [w24] đang nhấn (ngón tay / chuột) trong bảng: hoãn vẽ lại tới khi nhả. Vẽ lại giữa lúc nhấn thay nút dưới ngón tay
// → trình duyệt không phát click (nhấn và nhả trên hai nút khác nhau) → "bấm không ăn". Nhả ra là vẽ bù ngay.
let panelPress = false, panelLate = false, pressAt = 0;
$('panel').addEventListener('pointerdown', () => { panelPress = true; pressAt = performance.now(); }, true);
['pointerup', 'pointercancel'].forEach((ev) => addEventListener(ev, () => {
  if (!panelPress) return; panelPress = false;
  if (panelLate) { panelLate = false; setTimeout(renderPanel, 0); } // sau click của lần nhả này
}, true));
function renderPanel() {
  if (document.hidden) return; // vẽ lại khi quay về tab
  if (panelPress && performance.now() - pressAt < 1500) { panelLate = true; return; } // nhả ngoài khung không về: tối đa 1.5 s
  const p = $('panel'), top = p.scrollTop;
  p.innerHTML = tab === 'gear' ? renderGear() : tab === 'forge' ? renderForge() : tab === 'skills' ? renderSkills() : tab === 'map' ? renderMap() : tab === 'rebirth' ? renderRebirth() : renderLog();
  p.scrollTop = top;
}
$('panel').addEventListener('change', (e) => {
  if (e.target.id === 'filter') { st.filter = +e.target.value; Hub.sound.play('click'); }
  if (e.target.id === 'prot') { protect = e.target.checked; renderPanel(); }
});
$('panel').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.is) { invSlot = d.is; renderPanel(); return; }
  if (d.inv) { openItem(findItem(d.inv), false); return; }
  if (d.eq) { openItem(st.equip[d.eq], true); return; }
  if (d.fs) { forgeId = +d.fs; forgeMsg = ''; gemPick = -1; renderPanel(); return; }
  if (d.st) { goStage(+d.st); return; }
  const it = forgeItem();
  switch (d.a) {
    case 'best': equipBest(); break;
    case 'mass': massSalvage(); break;
    case 'up': doUpgrade(); break;
    case 'rv': case 'rf': {
      const c = reforgeCost(it, d.a === 'rf'); if (st.gold < c.gold || st.dust < c.dust) return;
      st.gold -= c.gold; st.dust -= c.dust; reforge(it, +d.i, rnd, d.a === 'rf'); dirty(); Hub.sound.play('merge', 3);
      forgeMsg = ''; break;
    }
    case 'sockpick': gemPick = +d.i; break;
    case 'sock': {
      const [t, l] = d.k.split(':'); if (!st.gems[d.k] || gemPick < 0) return;
      st.gems[d.k]--; it.gems[gemPick] = { t, l: +l }; gemPick = -1; dirty(); Hub.sound.play('flag'); break;
    }
    case 'unsock': { const g = it.gems[+d.i]; if (g) { addGem(g.t, g.l); it.gems[+d.i] = null; dirty(); Hub.sound.play('click'); } break; }
    case 'comb': {
      const [t, l] = d.k.split(':'), c = gemCombineCost(+l);
      if (st.gems[d.k] < 3 || st.gold < c.gold || +l >= GEM_MAX) return;
      st.gems[d.k] -= 3; st.gold -= c.gold; addGem(t, +l + 1); Hub.sound.play('merge', +l + 2); break;
    }
    case 'charm': if (st.dust >= CHARM_COST) { st.dust -= CHARM_COST; st.charms++; Hub.sound.play('bonus'); } break;
    case 'auto': st.auto = !st.auto; refreshBar(); break;
    case 'skup': {
      const i = +d.i, lv = skillLevel(st, i), c = Math.max(1, lv); if (st.sp < c) return;
      st.sp -= c; st.skills[i] = lv + 1; Hub.sound.play('bonus'); refreshTabs(); break;
    }
    case 'push': if (st.farm) toggleFarm(); return;
    case 'farm': if (!st.farm) toggleFarm(); return;
    case 'daily': startDaily(); return;
    case 'rebirth':
      sheet('<div class="box"><h2>🌱 ' + T('Chuyển sinh?', 'Rebirth?') + '</h2><p class="muted">' + T('Về cấp 1, màn 1, học lại kỹ năng. Giữ toàn bộ trang bị, vàng, bụi, ngọc. Nhận ', 'Back to level 1 and stage 1, relearn skills. Keep all gear, gold, dust and gems. Gain ') + '<b>+' + soulGain() + ' 💠</b>.</p><div class="row"><button class="btn warm" data-a="rebirth-ok">' + T('Chuyển sinh', 'Rebirth') + '</button><button class="btn" data-a="close">' + T('Để sau', 'Not now') + '</button></div></div>');
      return;
    case 'tal': {
      const t = TALENTS.find((x) => x.id === d.id), lv = st.talents[t.id] || 0, c = talentCost(lv);
      if (lv >= t.max || st.souls < c) return;
      st.souls -= c; st.talents[t.id] = lv + 1; dirty(); Hub.sound.play('bonus'); break;
    }
    case 'reset':
      sheet('<div class="box" style="--c:#c73a5c"><h2>🗑️ ' + T('Xóa toàn bộ tiến trình?', 'Erase all progress?') + '</h2><p class="muted">' + T('Mất hết trang bị, cấp, Hồn Tinh. Không thể hoàn tác.', 'All gear, levels and Soul Shards will be lost. This cannot be undone.') + '</p><div class="row"><button class="btn" data-a="reset-ok" style="background:#c73a5c;color:#fff">' + T('Xóa', 'Erase') + '</button><button class="btn" data-a="close">' + T('Hủy', 'Cancel') + '</button></div></div>');
      return;
    default: return;
  }
  renderPanel(); refreshBar();
});

// ---------- Bảng nổi ----------
function sheet(html) { const s = $('sheet'); s.innerHTML = html; s.hidden = false; const f = s.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; }
$('sheet').addEventListener('click', (e) => {
  if (e.target === $('sheet')) { closeSheet(); return; }
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset, it = d.id ? findItem(d.id) : null;
  switch (d.a) {
    case 'close': closeSheet(); return;
    case 'equip': if (it) equip(it); closeSheet(); break;
    case 'lock': if (it) { it.lock = !it.lock; openItem(it, false); renderPanel(); } return;
    case 'salv': if (it && !it.lock) { st.inv.splice(st.inv.indexOf(it), 1); st.dust += salvageValue(it); Hub.sound.play('merge', 2); } closeSheet(); break;
    case 'toforge': if (it) { forgeId = it.id; forgeMsg = ''; gemPick = -1; } closeSheet(); setTab('forge'); return;
    case 'rebirth-ok': closeSheet(); doRebirth(); return;
    case 'reset-ok': closeSheet(); Hub.set('save', null); st = load(); st.reach = 1; st.log = []; dirty(); forgeId = null; startStage(false); save(); break;
    case 'ending': closeSheet(); return;
    default: return;
  }
  renderPanel(); refreshBar();
});
document.addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,select,textarea')) return;
  if (e.key === 'Escape' && !$('sheet').hidden) { closeSheet(); return; }
  if (!$('sheet').hidden) return;
  if (e.key >= '1' && e.key <= '4') { useSkill(+e.key - 1); refreshBar(); }
  else if (e.key === 'a' || e.key === 'A') { st.auto = !st.auto; refreshBar(); }
  else if (e.key === 'f' || e.key === 'F') toggleFarm();
});

function showEnding() {
  Hub.sound.play('record');
  sheet('<div class="box" style="--c:#f2c14e"><h2>🏆 ' + T('Phá đảo chiến dịch!', 'Campaign complete!') + '</h2><p class="story">' +
    T('Chúa Tể Vực Sâu gục xuống, bóng tối tan dần như sương sớm. Sáu vùng đất lại sáng bừng: đồng cỏ xanh gió, rừng hết sương mù, sa mạc ấm áp, hang pha lê lấp lánh và núi lửa yên giấc. Bông giơ cao thanh kiếm, chiếc lá trên đầu rung rinh vì vui sướng.<br><br>Nhưng dưới đáy thành, một khe nứt vẫn tỏa ánh tím... Vực Sâu vô tận đã mở. Quái ở đó mạnh dần mãi, và đồ rơi ra cũng ngày càng quý. Bông sẽ xuống sâu tới đâu?', 'The Abyss Lord falls and the darkness melts like morning mist. All six lands shine again: windy meadows, clear woods, a warm desert, glittering caves and a sleeping volcano. Bông raises its sword, leaf wiggling with joy.<br><br>Yet beneath the citadel, a crack still glows purple... The endless Abyss is open. Its monsters grow stronger forever, and so does the loot. How deep will Bông go?') +
    '</p><div class="row"><button class="btn pri" data-a="ending">🌌 ' + T('Xuống Vực Sâu', 'Enter the Abyss') + '</button></div></div>');
  log('🏆 ' + T('Phá đảo chiến dịch', 'Campaign complete'), '🏆 Campaign complete');
}

// ---------- Thưởng khi vắng mặt ----------
function offline() {
  const secs = Math.min(OFFLINE_MAX, (Date.now() - (st.seen || Date.now())) / 1000);
  st.seen = Date.now();
  if (secs < 60) return;
  const s = stats();
  let fs = st.stage; if (isBoss(fs)) fs = Math.max(1, fs - 1);
  while (fs > 1 && (!simStage(s, st, fs).win || isBoss(fs))) fs--;
  const r = simStage(s, st, fs), e = enemyAt(fs, false);
  const kills = Math.max(0, Math.floor(secs / (r.tKill + 0.6)));
  if (!kills) return;
  const gold = e.gold * kills * (1 + s.gold / 100), lv0 = st.level, dust0 = st.dust;
  st.gold += gold; gainXp(e.xp * kills * (1 + s.xp / 100));
  st.stats.kills += kills; st.kills += kills;
  const items = Math.min(40, Math.round(kills * 0.12)); let kept = 0, best = -1;
  for (let i = 0; i < items; i++) { const n0 = st.inv.length; const it = dropItem(fs, false, s.mf); if (st.inv.length > n0) kept++; best = Math.max(best, it.rarity); }
  fx = [];
  const hh = Math.floor(secs / 3600), mm = Math.floor(secs % 3600 / 60);
  sheet('<div class="box"><h2>🌙 ' + T('Trong lúc bạn vắng mặt', 'While you were away') + '</h2><p class="meta">' + (hh ? hh + T(' giờ ', ' h ') : '') + mm + T(' phút · Bông cày ở ', ' min · Bông farmed ') + stageLabel(fs) + '</p><ul class="lines">' +
    '<li><span>⚔️ ' + T('Quái đã hạ', 'Monsters slain') + '</span><b>' + fmt(kills) + '</b></li><li><span>🪙 ' + T('Vàng', 'Gold') + '</span><b>+' + fmt(gold) + '</b></li>' +
    (st.level > lv0 ? '<li><span>⭐ ' + T('Lên cấp', 'Levels') + '</span><b>' + lv0 + ' → ' + st.level + '</b></li>' : '') +
    '<li><span>🎁 ' + T('Đồ vào túi', 'Items kept') + '</span><b>' + kept + '/' + items + (best >= 0 ? ' <span style="color:' + RARITY[best].c + '">●</span>' : '') + '</b></li><li><span>✨ ' + T('Bụi từ đồ phân giải', 'Dust from salvage') + '</span><b>+' + fmt(st.dust - dust0) + '</b></li></ul>' +
    '<p class="muted">' + T('Bông cày tối đa 8 giờ khi bạn không chơi.', 'Bông farms for up to 8 hours while you are away.') + '</p><div class="row"><button class="btn pri" data-a="close">' + T('Nhận', 'Collect') + '</button></div></div>');
}

// ---------- Khởi động ----------
offline();
startStage(false);
refreshTabs(); renderPanel(); refreshBar();
Hub.started();
const loop = Hub.loop(update, render, 30); loop.start();
let acc = 0;
setInterval(() => { refreshBar(); refreshTabsLazy(); if (++acc % 60 === 0) save(); }, 250);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); bgLast = Date.now(); } else { bgRun(true); offline(); refreshBar(); renderPanel(); } });
window.addEventListener('pagehide', save);
// ---------- Chạy nền khi chuyển sang tab/cửa sổ khác ----------
// Trình duyệt ngừng vẽ khi tab bị ẩn, nên mỗi giây (hoặc mỗi phút nếu trình duyệt hãm đồng hồ) ta tự chạy bù phần thời gian đã trôi.
Hub.idle = true;
let bgLast = Date.now();
function bgRun(final) {
  const now = Date.now();
  if ((!document.hidden && !final) || Hub.paused) { bgLast = now; return; }
  const real = (now - bgLast) / 1000, sim = Math.min(900, real); bgLast = now;
  for (let i = 0, n = Math.floor(sim * 30); i < n; i++) update(1 / 30);
  st.seen = now - (real - sim) * 1000;
}
setInterval(bgRun, 1000);

Hub.on('restart', () => { startStage(false); });
Hub.on('settings', () => { barKey = ''; tabsKey = ''; refreshTabs(); renderPanel(); refreshBar(); });
// móc kiểm thử
window.__vs = { get st() { return st; }, stats, get B() { return B; }, startStage, dropItem, useSkill, goStage, save, setTab, tick, offline, doRebirth, dirty, get hero() { return hero; } };

// [w28] nút menu ☰ của game: mở thẻ menu của Hub (tạm dừng: Tiếp tục, Chơi lại, Cài đặt nhanh – âm thanh, rung, Cỡ nút –, Hướng dẫn, Thoát game);
// game đã có ☰ riêng → tắt nút ☰ chung do Hub chèn
try { Hub.menuBtn = false; } catch (e) { /* */ }
{ const mb = document.getElementById('gmenu'); if (mb) mb.addEventListener('click', (e) => { e.preventDefault(); if (Hub.paused) return; if (Hub.menu) Hub.menu(); else Hub.pause(); }); }
