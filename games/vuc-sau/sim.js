// Mô phỏng một người chơi "tham lam" cày từ đầu – dùng cho kiểm thử cân bằng.
import { newState, computeStats, simStage, enemyAt, rollRarity, makeItem, itemScore, salvageValue, upgradeCost, tryUpgrade, xpNeed, soulsFor, talentCost, TALENTS, SKILLS, CAMPAIGN, MAX_PLUS, rng } from './logic.js';
export function simulate(seed, maxKills, opt = {}) {
  const rnd = rng(seed), st = newState(), marks = {}, log = [];
  let kills = 0, stuck = 0;
  const loot = (stage, boss) => {
    const n = boss ? 2 : rnd() < 0.12 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const s = computeStats(st); st.pity++;
      const r = rollRarity(rnd, stage, s.mf, boss, st.pity >= 120); if (r >= 4) st.pity = 0;
      const it = makeItem(rnd, { rarity: r, ilvl: stage + (boss ? 2 : 0) });
      const cur = st.equip[it.slot];
      if (!cur || itemScore(it) > itemScore(cur) * (1 + 0.15 * (cur.plus > 3 ? 1 : 0))) { if (cur) st.dust += salvageValue(cur); st.equip[it.slot] = it; } else st.dust += salvageValue(it);
    }
  };
  const gain = (e, n) => {
    const s = computeStats(st);
    st.gold += e.gold * n * (1 + s.gold / 100); st.xp += e.xp * n * (1 + s.xp / 100);
    while (st.xp >= xpNeed(st.level)) { st.xp -= xpNeed(st.level); st.level++; st.sp++; }
    // điểm kỹ năng: mở lần lượt rồi dàn đều
    while (st.sp > 0) { let i = st.skills.indexOf(0); if (i < 0) i = st.skills.indexOf(Math.min(...st.skills)); if (st.sp < Math.max(1, st.skills[i])) break; st.sp -= Math.max(1, st.skills[i]); st.skills[i]++; }
  };
  const upgrade = () => {
    for (let k = 0; k < 20; k++) {
      const items = Object.values(st.equip).filter((x) => x.plus < MAX_PLUS).sort((a, b) => upgradeCost(a).gold - upgradeCost(b).gold);
      const it = items[0]; if (!it) return; const c = upgradeCost(it);
      if (st.gold < c.gold || st.dust < c.dust) return;
      st.gold -= c.gold; st.dust -= c.dust; tryUpgrade(it, rnd, false);
    }
  };
  while (kills < maxKills) {
    const s = computeStats(st), r = simStage(s, st, st.stage);
    if (r.win) {
      const n = r.boss ? 1 : 10; kills += n; gain(r.e, n); for (let i = 0; i < n; i++) loot(st.stage, r.boss);
      st.stage++; st.maxStage = Math.max(st.maxStage, st.stage); stuck = 0;
      if (!marks[st.stage - 1]) marks[st.stage - 1] = kills;
    } else {
      const fs = Math.max(1, st.stage - 1 - (st.stage % 10 === 0 ? 0 : 0)), b = fs % 10 === 0, e = enemyAt(fs, b);
      const rr = simStage(s, st, fs);
      if (!rr.win && st.stage > 1) { st.stage = Math.max(1, st.stage - 1); continue; }
      kills += 10; gain(e, 10); for (let i = 0; i < 10; i++) loot(fs, false); stuck++;
      if (opt.rebirth && stuck > 150 && soulsFor(st.maxStage) > (st.souls ? 0 : 0) && st.maxStage >= 30) {
        st.souls += soulsFor(st.maxStage) - (st.soulsGot || 0); st.soulsGot = soulsFor(st.maxStage);
        st.level = 1; st.xp = 0; st.stage = 1; st.rebirths++; stuck = 0; st.sp = 0; st.skills = [1, 0, 0, 0];
        for (let g = 0; g < 200; g++) { const t = TALENTS[g % 4]; const lv = st.talents[t.id] || 0; if (st.souls >= talentCost(lv)) { st.souls -= talentCost(lv); st.talents[t.id] = lv + 1; } }
        log.push('rebirth@' + kills + ' max' + st.maxStage);
      }
    }
    upgrade();
  }
  return { marks, st, kills, log };
}
