import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, fighter, rng, useSkill, hit, rangedHs } from '../games/chien-hon/logic.js';

// Đạn súng bắn dồn dập (tiểu liên + phân thân) không được làm trận đứng hình liên tục (khựng hình = cảm giác lag)
test('khựng hình đòn tầm xa: giới hạn tần suất, đạn thường khựng ngắn', () => {
  const b = new Battle({ map: 'temple', rand: rng(1), noEnd: true });
  assert.ok(rangedHs(b, { won: 1 }, 0.05) <= 1.5 / 60 + 1e-9);
  assert.equal(rangedHs(b, { won: 1 }, 0.05), 0); // ngay sau đó: không khựng thêm
  b.t += 0.3; assert.ok(rangedHs(b, { boom: 90 }, 0.08) > 0.07); // nổ lớn vẫn khựng đủ
  assert.equal(rangedHs(b, { melee: true }, 0.1), 0.1); // cận chiến giữ nguyên
});
test('tiểu liên + phân thân: trận không bị đứng hình quá 25% thời gian', () => {
  for (const w of ['smg', 'minigun', 'flamer']) {
    let frozen = 0, n = 0;
    const b = new Battle({ map: 'temple', rand: rng(2), noEnd: true });
    const A = b.add(fighter({ team: 0, x: -150, w, s: ['clone'], ctrl: 'ai', en: 100, lv: 8 })), B = b.add(fighter({ team: 1, x: 150, w: 'sword', ctrl: 'ai', lv: 8 }));
    A.maxHp = A.hp = B.maxHp = B.hp = 1e7; assert.ok(useSkill(b, A, 'clone', B));
    for (let i = 0; i < 120 * 6; i++) { b.step(1 / 120); n++; if (b.hitstop > 0) frozen++; for (const f of b.f) if (f.clone) f.hp = f.maxHp; }
    assert.ok(b.f.some((f) => f.clone), w + ': có phân thân');
    assert.ok(frozen / n < 0.25, w + ' đứng hình ' + (frozen / n * 100).toFixed(1) + '%');
  }
});
