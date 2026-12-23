// Người chơi máy đơn giản (kiểm thử cân bằng / chạy thử): xây tháp ở ô phủ đường nhiều nhất, nâng cấp, chọn nhánh.
import { TOWERS, MW, MH } from './data.js';
import { pathPos, towerStats } from './sim.js';
export function coverage(g, cx, cy, rg) { let n = 0; const o = { x: 0, y: 0 }; for (const P of g.L.paths) for (let d = 0; d < P.len; d += 0.5) { pathPos(P, d, o); if (Math.hypot(o.x - cx - 0.5, o.y - cy - 0.5) <= rg) n++; } return n; }
export function botStep(g, open = [0, 1, 2, 3, 4], opt = {}) {
  if (g.state === 'ready') g.callWave();
  if (opt.early && g.next > 0 && g.next < NEXT_EARLY) g.callWave();
  if (g.foes.length > 4) { let f = null; for (const q of g.foes) if (!q.fly && (!f || q.d > f.d)) f = q; if (f) { if (g.ready('meteor')) g.power('meteor', f.x, f.y); if (g.ready('reinf')) g.power('reinf', f.x, f.y); } if (g.ready('skill')) g.power('skill'); }
  const order = opt.order || [0, 4, 2, 1, 0, 3, 5, 6, 2, 7, 8, 9, 10].filter((k) => open.includes(k));
  const want = Math.min(opt.max || 18, 3 + Math.floor(g.wave * 0.7));
  if (g.towers.length < want) {
    const k = order[g.towers.length % order.length]; if (g.gold < g.cost(k)) return;
    const rg = TOWERS[k].lv[0].rng; let best = null, bv = 0;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (g.tileFree(x, y)) { const v = coverage(g, x, y, rg) - (TOWERS[k].lv[0].min ? coverage(g, x, y, TOWERS[k].lv[0].min) : 0); if (v > bv) { bv = v; best = [x, y]; } }
    if (best) g.build(k, best[0], best[1]); return;
  }
  let t = null, c = 1e9; for (const q of g.towers) { if (q.lv >= 5) continue; const v = q.lv === 3 ? g.brCost(q, q.id & 1) : g.upCost(q); if (v < c) { c = v; t = q; } }
  if (t && g.gold >= c) g.upgrade(t, t.lv === 3 ? t.id & 1 : undefined);
}
const NEXT_EARLY = 12;
export { towerStats };
