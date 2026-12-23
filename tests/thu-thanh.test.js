// Thủ Thành – kiểm thử logic thuần: sát thương & kháng, nâng cấp/nhánh/bán, đợt quái tất định, tiến trình sao, máy chơi thử cân bằng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOWERS, ENEMIES, MAPS, CAMPAIGN, DIFFS, META, TI } from '../games/thu-thanh/data.js';
import { Game, mitigate, towerStats, layout, TIERK } from '../games/thu-thanh/sim.js';
import { makeWave, preview, hpMul, poolAt } from '../games/thu-thanh/waves.js';
import * as M from '../games/thu-thanh/meta.js';
import { botStep } from '../games/thu-thanh/bot.js';

const seeded = (s = 7) => { let a = s; return () => ((a = (a * 16807) % 2147483647) / 2147483647); };
const run = (g, sec) => { for (let i = 0; i < sec * 60; i++) g.step(1 / 60); };
const freeTile = (g, near = 1.2) => { for (let y = 0; y < 10; y++) for (let x = 0; x < 16; x++) if (g.tileFree(x, y) && g.L.dist[y * 16 + x] < near) return [x, y]; };

test('dữ liệu: 11 tháp, mỗi tháp 3 cấp + 2 nhánh × 2 cấp, giá tăng dần; quái/trùm có kháng hợp lệ', () => {
  assert.equal(TOWERS.length, 11);
  for (const t of TOWERS) {
    assert.equal(t.lv.length, 3, t.id); assert.equal(t.br.length, 2, t.id);
    for (const b of t.br) { assert.equal(b.lv.length, 2); assert.ok(b.lv[0].cost >= t.lv[2].cost, t.id + ' nhánh đắt hơn cấp 3'); assert.ok(b.vi && b.en && b.d[0] && b.d[1]); }
    for (let i = 1; i < 3; i++) assert.ok(t.lv[i].rng >= t.lv[i - 1].rng);
  }
  const ids = Object.keys(ENEMIES); assert.ok(ids.length >= 18); assert.ok(ids.filter((k) => ENEMIES[k].boss).length >= 4);
  for (const m of MAPS) { for (const e of m.pool.concat(m.boss)) assert.ok(ENEMIES[e], m.en + ': ' + e); }
  assert.equal(new Set(CAMPAIGN).size, MAPS.length);
});

test('sát thương: giáp chặn vật lý, ăn mòn/xuyên giáp giảm giáp, sát thương chuẩn bỏ qua kháng, đóng băng +30%', () => {
  const orc = { D: ENEMIES.orc, shred: 0, shredT: 0, frozen: false, stunT: 0 };
  assert.equal(mitigate(orc, 100, 'p'), 50);
  assert.equal(mitigate(orc, 100, 'm'), 100);
  assert.equal(mitigate(orc, 100, 'p', 0.5), 75);
  assert.equal(mitigate({ ...orc, shred: 0.4, shredT: 3 }, 100, 'p'), 70);
  assert.equal(mitigate({ D: ENEMIES.imp }, 100, 'f'), 0);
  assert.equal(mitigate({ D: ENEMIES.imp }, 100, 'c'), 150);
  assert.equal(mitigate({ D: ENEMIES.ghost }, 100, 't'), 100);
  assert.equal(mitigate({ ...orc, frozen: true, stunT: 1 }, 100, 'm'), 130);
});

test('xây / nâng cấp / nhánh / bán: trừ vàng đúng, cấp 3 phải chọn nhánh, bán hoàn tiền (100% trước đợt 1, sau đó 60%)', () => {
  const g = new Game({ map: 0, diff: 1, hero: null, rng: seeded() }); g.gold = 5000;
  const [x, y] = freeTile(g); const g0 = g.gold, t = g.build(TI.archer, x, y);
  assert.ok(t); assert.equal(g.gold, g0 - TOWERS[0].lv[0].cost); assert.equal(g.build(TI.mage, x, y), null, 'ô đã có tháp');
  assert.ok(g.upgrade(t)); assert.ok(g.upgrade(t)); assert.equal(t.lv, 3);
  assert.equal(g.upgrade(t), false, 'cấp 3 cần chọn nhánh');
  assert.ok(g.upgrade(t, 1)); assert.equal(t.lv, 4); assert.equal(t.br, 1); assert.equal(towerStats(t).pierce, 0.5);
  assert.ok(g.upgrade(t)); assert.equal(t.lv, 5); assert.equal(g.upgrade(t), false);
  assert.equal(g.refund(t), t.spent);
  g.callWave(); const v = g.refund(t); assert.equal(v, Math.round(t.spent * 0.6));
  const before = g.gold; g.sell(t); assert.equal(g.gold, before + v); assert.equal(g.towers.length, 0);
  // không xây trên đường
  const road = [...g.L.road].findIndex((r) => r); assert.equal(g.build(0, road % 16, Math.floor(road / 16)), null);
  assert.deepEqual(TIERK.length, 5);
});

test('tháp hạ quái, nhận vàng; tháp mặt đất không bắn quái bay; doanh trại chặn quái', () => {
  const g = new Game({ map: 0, diff: 1, hero: null, rng: seeded() }); g.gold = 5000;
  const [x, y] = freeTile(g, 1.1); const c = g.build(TI.cannon, x, y); g.state = 'run'; g.wave = 1;
  const bat = g.spawn('bat', 0, false, 0); bat.d = 0; let near = false;
  for (let i = 0; i < 60 * 30 && !bat.dead; i++) { g.step(1 / 60); if (Math.hypot(bat.x - c.x, bat.y - c.y) < 2) near = true; }
  assert.ok(near); assert.ok(bat.hp === bat.max || bat.dead === true && g.stats.leaked > 0, 'pháo không bắn dơi');
  const g2 = new Game({ map: 0, diff: 1, hero: null, rng: seeded() }); g2.gold = 5000; g2.state = 'run'; g2.wave = 1;
  const [bx, by] = freeTile(g2, 1.1), b = g2.build(TI.barracks, bx, by); run(g2, 3);
  const o = g2.spawn('orc', 0, false, 0); const gold0 = g2.gold; let blocked = false;
  for (let i = 0; i < 60 * 40 && !o.dead; i++) { g2.step(1 / 60); if (o.blocker) blocked = true; }
  assert.ok(blocked, 'lính chặn quái'); assert.ok(o.dead, 'quái bị hạ'); assert.ok(g2.gold > gold0);
});

test('quái đặc biệt: nhầy mẹ tách con, pháp sư hồi máu, chuột chũi độn thổ, quái lọt vào thành trừ mạng', () => {
  const g = new Game({ map: 0, diff: 1, hero: null, rng: seeded() }); g.state = 'run'; g.wave = 1;
  const m = g.spawn('mother', 0, false, 3); g.hit(m, 1e6, 't', null); assert.equal(g.foes.filter((f) => f.e === 'slimelet' && !f.dead).length, 3);
  const s = g.spawn('shaman', 0, false, 5), h = g.spawn('orc', 0, false, 5.2); h.hp = 10; s.abT = 0; g.step(1 / 60); assert.ok(h.hp > 10, 'được hồi máu');
  const mo = g.spawn('mole', 0, false, 1); mo.burT = 0; g.step(1 / 60); assert.ok(mo.under); assert.equal(g.near(mo.x, mo.y, 0.5, []).includes(mo), false, 'độn thổ không bị nhắm');
  const L0 = g.lives, k = g.spawn('knight', 0, false, g.L.paths[0].len - 0.01); g.step(1 / 60); assert.ok(k.dead); assert.equal(g.lives, L0 - ENEMIES.knight.l);
});

test('đợt quái tất định, có xem trước, trùm ở đợt cuối, máu tăng theo đợt & độ khó; vô tận có trùm mỗi 10 đợt', () => {
  for (const m of MAPS) {
    const a = makeWave(m.id, 3, 1), b = makeWave(m.id, 3, 1); assert.deepEqual(a, b);
    assert.ok(preview(a).length >= 1);
    const last = makeWave(m.id, m.waves - 1, 1); assert.ok(last.boss); assert.ok(last.spawns.some((s) => s.e === m.boss && s.boss));
    for (let w = 0; w < m.waves; w++) for (const s of makeWave(m.id, w, 1).spawns) { assert.ok(poolAt(m, w).includes(s.e) || s.boss, m.en + ' w' + w + ' ' + s.e); assert.ok(s.path < m.paths.length); }
  }
  assert.ok(hpMul(0, 10, 1) > hpMul(0, 2, 1)); assert.ok(hpMul(0, 5, 2) > hpMul(0, 5, 1)); assert.ok(hpMul(0, 5, 1) > hpMul(0, 5, 0));
  assert.ok(makeWave(0, 9, 1, true).boss); assert.ok(!makeWave(0, 8, 1, true).boss);
  const g = new Game({ map: 0, diff: 1, hero: null, rng: seeded() }); assert.deepEqual(g.nextPreview(), preview(makeWave(0, 0, 1)));
});

test('gọi sớm cho vàng thưởng và giảm hồi chiêu; kỹ năng thiên thạch/viện binh hồi chiêu', () => {
  const g = new Game({ map: 0, diff: 1, rng: seeded() }); g.callWave(); assert.equal(g.wave, 1);
  for (let i = 0; i < 60 * 30 && !(g.next > 0); i++) g.step(1 / 60);
  assert.ok(g.next > 5); assert.ok(g.power('meteor', 5, 5)); assert.equal(g.ready('meteor'), false);
  const cd = g.pw.meteor.cd, gold = g.gold, b = g.callWave(); assert.ok(b > 0); assert.equal(g.gold, gold + b); assert.ok(g.pw.meteor.cd < cd); assert.equal(g.wave, 2);
  assert.ok(g.nearRoad(g.L.paths[0].pts[1][0], g.L.paths[0].pts[1][1]));
  const n = g.units.length; assert.ok(g.power('reinf', ...g.L.paths[0].pts[1])); assert.equal(g.units.length, n + 2);
});

test('tiến trình: sao theo mạng, mở bản đồ/tháp theo chiến dịch, cây nâng cấp tiêu sao và đổi hệ số, đọc dữ liệu cũ', () => {
  assert.equal(M.starsFor(20, 20), 3); assert.equal(M.starsFor(12, 20), 2); assert.equal(M.starsFor(3, 20), 1); assert.equal(M.starsFor(0, 20), 0);
  const s = M.fresh(); assert.ok(M.mapOpen(s, CAMPAIGN[0])); assert.ok(!M.mapOpen(s, CAMPAIGN[1])); assert.ok(!M.towerOpen(s, TI.storm));
  assert.equal(M.record(s, CAMPAIGN[0], 1, 3).newStars, 3); assert.ok(M.mapOpen(s, CAMPAIGN[1])); assert.ok(M.towerOpen(s, TI.storm));
  assert.equal(M.record(s, CAMPAIGN[0], 2, 2).newStars, 1, 'thắng Khó thêm 1 sao'); assert.equal(M.record(s, CAMPAIGN[0], 1, 0, 30).newStars, 1, 'vô tận 25+');
  assert.equal(M.totalStars(s), 5); assert.equal(M.maxStars(), MAPS.length * 5);
  assert.ok(M.buyMeta(s, 'gold')); assert.ok(M.buyMeta(s, 'gold')); assert.ok(M.buyMeta(s, 'gold')); assert.equal(M.buyMeta(s, 'gold'), false); assert.equal(M.avail(s), 1);
  assert.ok(M.buyMeta(s, 'arrow')); assert.equal(M.buyMeta(s, 'lives'), false, 'hết sao');
  const md = M.mods(s); assert.equal(md.startGold, 100); assert.equal(md.dmg.archer, 1.08); assert.equal(md.dmg.cannon, 1);
  const g = new Game({ map: 0, diff: 1, mods: md, hero: null }); assert.equal(g.gold, MAPS[0].gold + 100);
  M.resetMeta(s); assert.equal(M.avail(s), 5);
  const old = M.load((k, d) => (k === 'stars' ? [3, 1, 0, 0] : d)); assert.equal(M.mapStars(old, 0), 3); assert.equal(M.mapStars(old, 1), 1);
  assert.equal(META.length, 13);
});

test('cân bằng: máy chơi thử thắng Đồng Cỏ (Thường), không xây gì thì thua; điểm & trạng thái kết thúc', () => {
  const g = new Game({ map: 0, diff: 1, hero: 'knight', rng: seeded() }); let t = 0;
  while (g.state !== 'won' && g.state !== 'lost' && t++ < 3000) { run(g, 1); botStep(g, [0, 1, 2, 3, 4]); }
  assert.equal(g.state, 'won'); assert.ok(g.lives > 0); assert.ok(g.score() > 1000);
  const e = new Game({ map: 0, diff: 1, hero: null, rng: seeded() }); e.callWave(); t = 0;
  while (e.state === 'run' && t++ < 3000) run(e, 1);
  assert.equal(e.state, 'lost'); assert.equal(e.lives, 0);
});

test('bố cục bản đồ: đường đi liền mạch, đủ ô xây gần đường, cổng & thành đúng chỗ', () => {
  for (const m of MAPS) {
    const L = layout(m.id); let near = 0;
    for (let i = 0; i < 160; i++) if (!L.road[i] && !L.blocked[i] && L.dist[i] < 1.6) near++;
    assert.ok(near >= 25, m.en + ' ô xây gần đường: ' + near);
    for (const P of L.paths) { assert.ok(P.len > 18, m.en + ' đường dài'); for (const s of P.seg) assert.ok(s.dx === 0 || s.dy === 0, 'đoạn thẳng ngang/dọc'); }
  }
});

test('hiệu năng: 250 quái + 30 tháp, 600 bước mô phỏng < 1,5 s', () => {
  const g = new Game({ map: 7, diff: 1, rng: seeded() }); g.gold = 1e6; g.state = 'run'; g.wave = 5; let n = 0;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 16; x++) if (n < 30 && g.tileFree(x, y)) { const t = g.build(n % 11, x, y); if (t) { g.upgrade(t); g.upgrade(t); g.upgrade(t, n % 2); } n++; }
  for (let i = 0; i < 250; i++) g.spawn(['slime', 'orc', 'bat', 'golem', 'ghost'][i % 5], i % 2, false, (i % 50) * 0.4);
  for (const f of g.foes) { f.hp = f.max = 1e7; }
  const t0 = performance.now(); run(g, 10); const ms = performance.now() - t0;
  assert.ok(ms < 1500, ms + ' ms'); assert.ok(g.shots.length < 400);
});
