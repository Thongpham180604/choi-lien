// Chiến Hồn 3D – hiệu ứng (k3d/render3d/fx): bảng màu theo hệ + phủ đủ mọi sự kiện / mọi loại đạn của lõi trận.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EL, elOfColor, elOfSkill, elOfWeapon, elOfEvent, hitKind, trailColor, fxq, FXQ, hexRGB } from '../games/chien-hon/k3d/render3d/fx/palette.js';
import { SKILLS, SKILL, WEAPONS, WEAPON } from '../games/chien-hon/data.js';
import { Battle, fighter, rng, useSkill } from '../games/chien-hon/logic.js';

const G = new URL('../games/chien-hon/', import.meta.url);
const src = (f) => readFileSync(new URL(f, G), 'utf8');
const FX = src('k3d/render3d/fx/index.js');
const cases = new Set([...FX.matchAll(/case '([a-zA-Z0-9_]+)'/g)].map((m) => m[1]));

test('bảng màu: mọi hệ có đủ sắc và kiểu hạt', () => {
  for (const [k, p] of Object.entries(EL)) { for (const f of ['core', 'mid', 'dark', 'spark', 'smoke']) assert.match(p[f], /^#[0-9a-f]{6}$/i, k + '.' + f); assert.ok(p.kind, k); }
  assert.deepEqual(hexRGB('#ff0000'), [1, 0, 0]); assert.deepEqual(hexRGB('zz'), [1, 1, 1]);
});
test('đoán hệ theo màu', () => {
  assert.equal(elOfColor('#ff7a3a'), 'fire'); assert.equal(elOfColor('#9fe3ff'), 'ice'); assert.equal(elOfColor('#f2e14e'), 'bolt'); assert.equal(elOfColor('#7cf29a'), 'venom');
  assert.equal(elOfColor('#8a5ad8'), 'dark'); assert.equal(elOfColor('#ffffff'), null); assert.equal(elOfColor('#1a1a1a'), 'dark'); assert.equal(elOfColor('#5ab8ff'), 'water');
});
test('mọi chiêu, mọi vũ khí ra được hệ hợp lệ (hoặc không hệ) mà không lỗi', () => {
  for (const s of SKILLS) { const e = elOfSkill(s); assert.ok(e === null || EL[e], s.id + ' → ' + e); }
  for (const w of WEAPONS) { const e = elOfWeapon(w); assert.ok(e === null || EL[e], w.id); const t = trailColor(w, 0, null); assert.match(t, /^#[0-9a-f]{3,6}$/i, w.id); const k = hitKind(w); assert.ok(k.gun || k.edge || k.blunt, w.id); }
  assert.equal(elOfSkill(SKILL.fire), 'fire'); assert.equal(elOfSkill(SKILL.water), 'water'); assert.equal(elOfSkill(SKILL.thunder), 'bolt');
  const fw = WEAPONS.find((w) => w.el === 'hoa'); assert.equal(elOfEvent({ k: 'hit', w: fw.id }, SKILL, WEAPON), 'fire');
});
test('mức chất lượng hiệu ứng tăng dần', () => {
  const k = ['thap', 'vua', 'cao', 'sieu']; for (let i = 1; i < k.length; i++) { assert.ok(FXQ[k[i]].max > FXQ[k[i - 1]].max); assert.ok(FXQ[k[i]].part > FXQ[k[i - 1]].part); }
  assert.equal(fxq('vua'), FXQ.vua); assert.equal(fxq({ name: 'Thấp' }), FXQ.thap); assert.equal(fxq(null), FXQ.cao);
});
// mọi loại sự kiện lõi phát ra đều có nhánh vẽ (trừ loại chỉ dành cho âm thanh / giao diện)
const UI_ONLY = new Set(['sfx', 'near', 'wait', 'sk', 'mv', 'grab', 'hvy', 'far', 'aim', 'rest', 'mix', 'sp', 'leap', 'nova', 'trans', 'gust', 'homing', 'lob', 'zone', 'trap', 'sum', 'hook', 'curse', 'swap', 'turret', 'snare', 'seize', 'mine', 'pellet', 'pebble', 'miasma', 'kiball', 'farrow', 'disc2', 'fist', 'gatling', 'well', 'axis']);
test('mọi sự kiện emit() của lõi đều được fx xử lý', () => {
  const kinds = new Set(); for (const f of ['logic.js', 'skx.js', 'rules.js', 'k3d/core/arena.js']) for (const m of src(f).matchAll(/emit\(\{ *k: *'([a-zA-Z0-9_]+)'/g)) kinds.add(m[1]);
  const miss = [...kinds].filter((k) => !cases.has(k) && !UI_ONLY.has(k)); assert.deepEqual(miss, [], 'thiếu nhánh: ' + miss.join(', '));
});
test('mọi loại đạn (chiêu, súng, cơ chế) đều có hình riêng', () => {
  const ks = new Set(); for (const s of SKILLS) if (s.p && s.p.k) ks.add(s.p.k); for (const w of WEAPONS) if (w.fire && w.fire.p) ks.add(w.fire.p);
  for (const f of ['logic.js', 'skx.js']) for (const m of src(f).matchAll(/b\.p\.push\(\{[^}]*?[ ,{]k: '([a-z0-9]+)'/g)) ks.add(m[1]);
  ks.add('beam'); ks.add('omega'); ks.add('dragon'); ks.add('well'); ks.add('fist'); ks.add('gatling');
  const notProj = new Set(['ice', 'bolt', 'blackfire', 'coffin', 'hand', 'sand', 'flash', 'quake', 'repel', 'haki', 'drain', 'haste', 'iron', 'zap', 'kick']); // gai/sét/cơ chế đánh tại chỗ: vẽ qua sự kiện
  const miss = [...ks].filter((k) => !cases.has(k) && !notProj.has(k)); assert.deepEqual(miss, [], 'đạn chưa có hình: ' + miss.join(', '));
});
test('tung từng chiêu trong lõi: mọi sự kiện sinh ra đều có nhánh', () => {
  const seen = new Set();
  for (const s of SKILLS) { if (/_(max|swift)$/.test(s.id)) continue; const b = new Battle({ map: 'temple', rand: rng(3) }); const P = fighter({ id: 'P', team: 0, x: -150, face: 1, w: 'sword', s: [], ctrl: 'p1', lv: 9 }), E = fighter({ id: 'E', team: 1, x: 150, face: -1, w: 'sword', s: [], ctrl: 'dummy', lv: 1 });
    b.add(P); b.add(E); b.noEnd = true; P.en = 100; useSkill(b, P, s.id, E); for (let i = 0; i < 240; i++) { b.step(1 / 120); for (const e of b.ev) seen.add(e.k); for (const p of b.p) if (p.k) seen.add('p:' + p.k); b.ev.length = 0; } }
  const miss = [...seen].filter((k) => k.startsWith('p:') ? !cases.has(k.slice(2)) : !cases.has(k) && !UI_ONLY.has(k)); assert.deepEqual(miss, [], 'thiếu: ' + miss.join(', '));
});
