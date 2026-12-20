import test from 'node:test';
import assert from 'node:assert/strict';
import { rng32, levelCfg, endlessCfg, duelCfg, LEVELS, newCroc, stepCroc, place, inMouth, inFeedZone, rimUp, rimDn, feedPoints, starsFor, rollItem, ITEMS, feedPatience, PATIENCE } from '../games/ca-sau-tuc-gian/logic.js';

// Bot "người chơi giỏi vừa phải": mất ~0.45 s để đưa tay tới miệng, vứt đồ nguy hiểm mất 0.7 s, lấy món mới 0.35 s.
function sim(cfgFn, seed, limit, opts = {}) {
  const rng = rng32(seed), dt = 1 / 60;
  let cfg = cfgFn(0), crocs = cfg.crocs.map((s, i) => newCroc(s, rng, 0.4 + i * 0.9));
  let item = null, busy = 0.35, feeds = 0, t = 0, strikes = 0, bites = 0, patience = PATIENCE, target = null, reach = 0;
  while (t < limit) {
    t += dt;
    if (busy > 0) busy -= dt;
    else if (!item) { const wants = crocs.filter((c) => c.picky).map((c) => c.want); item = rollItem(cfg, rng, wants); }
    else if (!ITEMS[item].food) { item = null; busy = 0.7; }
    else if (!target) {
      target = crocs.find((c) => (c.phase === 'open' || c.phase === 'opening') && !c.fed && (!c.picky || c.want === item || item === 'gold'));
      if (target) reach = 0.45;
      else if (crocs.every((c) => c.picky && c.want !== item && item !== 'gold') && crocs.length) { item = null; busy = 0.7; }
    }
    if (target) {
      reach -= dt;
      if (target.phase !== 'open' && target.phase !== 'opening' && target.phase !== 'warn') target = null;
      else if (reach <= 0 && target.o > 0.6) {
        target.handIn = true;
        const r = place(target, item, cfg);
        if (r === 'fed') { item = null; busy = 0.4; }
        target.handIn = false; target = null;
      }
    }
    for (const c of crocs) {
      const ev = stepCroc(c, dt, cfg, rng);
      if (ev.includes('chomp')) { feeds++; patience = Math.min(PATIENCE, patience + feedPatience(feeds)); }
      if (ev.includes('snap') && c.handIn) bites++;
    }
    if (opts.endless) {
      patience -= cfg.drain * dt;
      if (patience <= 0) break;
      const nc = cfgFn(feeds);
      if (nc.crocs.length !== crocs.length) { cfg = nc; crocs = nc.crocs.map((s, i) => crocs[i] || newCroc(s, rng, 1)); }
      cfg = nc;
    }
    if (opts.target && feeds >= opts.target) break;
  }
  return { feeds, t, strikes, bites };
}

test('mọi màn chiến dịch đều qua được với thời gian dư', () => {
  for (let n = 1; n <= LEVELS; n++) {
    const cfg = levelCfg(n);
    const times = [];
    for (let s = 1; s <= 6; s++) {
      const r = sim(() => cfg, n * 100 + s, cfg.time, { target: cfg.target });
      assert.ok(r.feeds >= cfg.target, `màn ${n}: bot chỉ cho ăn ${r.feeds}/${cfg.target} trong ${cfg.time}s`);
      times.push(r.t);
    }
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    assert.ok(avg < cfg.time * 0.82, `màn ${n}: bot mất ${avg.toFixed(1)}s / ${cfg.time}s – quá sát`);
    assert.ok(avg > cfg.time * 0.3, `màn ${n}: quá dễ (${avg.toFixed(1)}s / ${cfg.time}s)`);
  }
});

test('độ khó tăng dần: cửa sổ há ngắn lại, nhiều cá sấu hơn', () => {
  const a = levelCfg(1), b = levelCfg(LEVELS);
  assert.ok(b.win[1] < a.win[0]);
  assert.ok(b.warn < a.warn);
  assert.ok(b.crocs.length > a.crocs.length);
  assert.equal(levelCfg(1).fake, 0);
  assert.ok(levelCfg(LEVELS).fake > 0.4);
});

test('vô tận: bot giỏi sống được khá lâu nhưng không mãi mãi', () => {
  const r = sim(endlessCfg, 7, 600, { endless: true });
  assert.ok(r.feeds >= 30, 'cho ăn ' + r.feeds);
});

test('máy trạng thái: há → chờ → cảnh báo → đớp → hụt; cho ăn thì nhai', () => {
  const rng = rng32(3), cfg = levelCfg(1), c = newCroc({ kind: 'a' }, rng, 0.1);
  const seen = [];
  for (let i = 0; i < 60 * 8; i++) for (const e of stepCroc(c, 1 / 60, cfg, rng)) seen.push(e);
  assert.deepEqual(seen.slice(0, 4), ['open', 'warn', 'snap', 'miss']);
  // lần sau cho ăn
  while (c.phase !== 'open') stepCroc(c, 1 / 60, cfg, rng);
  assert.equal(place(c, 'steak', cfg), 'fed');
  assert.equal(place(c, 'fish', cfg), null, 'không cho ăn hai lần');
  const ev = [];
  for (let i = 0; i < 30; i++) ev.push(...stepCroc(c, 1 / 60, cfg, rng));
  assert.ok(ev.includes('snap') && ev.includes('chomp'), 'tay rút ra là đớp ngay: ' + ev);
});

test('tay còn trong miệng sau khi đặt thì hàm vẫn đớp khi hết giờ nuốt', () => {
  const rng = rng32(9), cfg = levelCfg(5), c = newCroc({ kind: 'a' }, rng, 0);
  while (c.phase !== 'open') stepCroc(c, 1 / 60, cfg, rng);
  place(c, 'steak', cfg); c.handIn = true;
  let snapped = false;
  for (let i = 0; i < 120 && !snapped; i++) snapped = stepCroc(c, 1 / 60, cfg, rng).includes('snap');
  assert.ok(snapped);
});

test('kén ăn: sai món thì nhổ ra, đúng món thì ăn', () => {
  const rng = rng32(4), cfg = levelCfg(8), c = newCroc({ kind: 'a', picky: true }, rng, 0);
  while (c.phase !== 'open') stepCroc(c, 1 / 60, cfg, rng);
  const wrong = ['steak', 'drum', 'fish'].find((f) => f !== c.want);
  assert.equal(place(c, wrong, cfg), 'spit');
  const c2 = newCroc({ kind: 'a', picky: true }, rng, 0);
  while (c2.phase !== 'open') stepCroc(c2, 1 / 60, cfg, rng);
  assert.equal(place(c2, c2.want, cfg), 'fed');
  const c3 = newCroc({ kind: 'a', picky: true }, rng, 0);
  while (c3.phase !== 'open') stepCroc(c3, 1 / 60, cfg, rng);
  assert.equal(place(c3, 'gold', cfg), 'fed', 'thịt vàng con nào cũng ăn');
});

test('hình học miệng: giữa hai hàm khi há, không có gì khi ngậm', () => {
  const c = { x: 200, y: 300, s: 1, o: 1 };
  assert.ok(rimUp(c, 0, 1) < rimDn(c, 0, 1));
  assert.ok(inMouth(c, 200, 290));
  assert.ok(!inMouth(c, 200, 120));
  assert.ok(!inMouth(c, 600, 300));
  assert.ok(!inMouth(c, 200, 300, 0));
  assert.ok(inFeedZone(c, 200, 280));
  assert.ok(!inFeedZone(c, 310, 300));
});

test('điểm: gan dạ và chuỗi combo cộng thêm, cá sấu con gấp đôi', () => {
  const a = { kind: 'a', fedFrac: 0, fedWarn: false }, late = { kind: 'a', fedFrac: 1, fedWarn: true }, baby = { kind: 'b', fedFrac: 0, fedWarn: false };
  assert.ok(feedPoints(late, 'steak', 0).pts > feedPoints(a, 'steak', 0).pts);
  assert.ok(feedPoints(a, 'steak', 10).pts > feedPoints(a, 'steak', 0).pts);
  assert.equal(feedPoints(baby, 'steak', 0).pts, 2 * feedPoints(a, 'steak', 0).pts);
  assert.ok(feedPoints(a, 'gold', 0).coins >= 10);
  assert.equal(starsFor(true, 0, 5, 12), 3);
  assert.equal(starsFor(true, 1, 9, 12), 1);
  assert.equal(starsFor(false, 0, 9, 12), 0);
});

test('đối đầu và món ăn', () => {
  assert.ok(duelCfg(14).win[0] < duelCfg(0).win[0]);
  const rng = rng32(1), seen = new Set();
  for (let i = 0; i < 2000; i++) seen.add(rollItem(levelCfg(20), rng, ['fish']));
  for (const k of ['steak', 'drum', 'fish', 'sausage', 'gold', 'pepper', 'bomb']) assert.ok(seen.has(k), k);
});
