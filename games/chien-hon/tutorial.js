// Chiến Hồn – chế độ HƯỚNG DẪN: từng bài ngắn với hình nộm, có nhắc phím theo thiết bị đang dùng (bàn phím / cảm ứng / tay cầm),
// tự nhận biết khi làm đúng (đếm số lần), nút bỏ qua, danh sách bài, thưởng vàng một lần khi học xong.
// Nối với main.js qua: Tut.start(G, env) · Tut.pre(dt) (trước b.step) · Tut.event(e) · Tut.post(dt) · Tut.hl() · Tut.close()
import { S, persist, addGold, validLoad, playerSpec } from './state.js';
import { WEAPON, MOVES, weaponClass, moveSet } from './data.js';
import { Touch } from './input.js';
import { sfx } from './audio.js';
import { mvName, lvlTag, FOOT_D, TUT_GOLD } from './ui.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const LESSON_GOLD = 20; // thưởng lần đầu mỗi bài (cộng TUT_GOLD khi xong cả khoá)

// ---------- biểu tượng phím theo thiết bị ----------
// kb: bàn phím (+ chuột), touch: nút trên màn hình, pad: tay cầm (màu nút kiểu phổ thông)
const KB = { jump: 'W', up: 'W', crouch: 'Z', down: 'S', block: 'S', atk: 'J', kick: 'C', hvy: 'K', dodge: 'Shift', rage: 'V', skill: 'Q' };
const MOUSE = { atk: 'l', hvy: 'r', kick: 'm' };
// nút cảm ứng vẽ bằng nét mảnh – khớp với biểu tượng trên nút thật trong trận (main.js tGlyph)
const tbs = (d) => '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const TB = { jump: tbs('M7 12l5-5 5 5 M12 7v12 M6 4h12'), block: tbs('M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z'), atk: tbs('M8 16L19 5 M4.5 13l6.5 6.5 M6.5 17.5L4 20'), hvy: tbs('M4.5 20.5l8-8 M11 7.5l3.5-3 6 6-3 3.5z'), dodge: tbs('M4 15c3-6 9-8 15-6 M15 5l4 4-4 3 M4 19h6'), rage: tbs('M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.3 3.8-8.8 2 1.5 2.4 3.6 2.3 5 1-.8 1.8-2.4 1.9-4 2.8 2.3 5 5 5 7.9 0 3.6-2.6 6.1-6.5 6.1z'), skill: '1' };
const PAD = { jump: ['A', 'pa'], block: ['LB', 'pl'], atk: ['X', 'px'], kick: ['Y', 'py'], hvy: ['RB', 'pl'], dodge: ['B', 'pb'], rage: ['L3', 'pl'], skill: ['View', 'pl'] };
const footSvg = '<svg class="foot" viewBox="-1 -1 2 2" aria-hidden="true"><path d="' + FOOT_D + '"/></svg>';
const mouseSvg = (side) => '<svg class="mouse" viewBox="0 0 16 22" aria-hidden="true"><rect x="1" y="1" width="14" height="20" rx="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1v8" stroke="currentColor" stroke-width="1.4"/>' +
  (side === 'l' ? '<path d="M8 1.6A6.4 6.4 0 0 0 1.6 8V9H8Z" fill="currentColor"/>' : side === 'r' ? '<path d="M8 1.6A6.4 6.4 0 0 1 14.4 8V9H8Z" fill="currentColor"/>' : '<rect x="6.6" y="3.4" width="2.8" height="4.6" rx="1.4" fill="currentColor"/>') + '</svg>';
let DEV = 'kb', devT = 0;
function setDev(d) { if (d === DEV) return; DEV = d; if (st) st.dirty = 1; }
addEventListener('keydown', (e) => { if (!e.repeat) setDev('kb'); }, true);
addEventListener('pointerdown', (e) => setDev(e.pointerType === 'mouse' ? 'kb' : 'touch'), true);
function pollPad() { const now = performance.now(); if (now - devT < 200) return; devT = now; const gs = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of gs) { if (!g) continue; if (g.buttons.some((b) => b && b.pressed) || g.axes.some((a) => Math.abs(a) > 0.5)) { setDev('pad'); return; } } }

// hướng "tới" (về phía hình nộm) và "lùi" đổi theo vị trí thật → phím A/D đổi theo
function side() { const p = st && st.p, d = st && st.d; return p && d && d.x < p.x ? -1 : 1; }
// biểu tượng nét mảnh cho nút khung bài học (không emoji)
const tsv = (d) => '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const TG = { list: tsv('M5 7h14 M5 12h14 M5 17h14'), skip: tsv('M6 6l6 6-6 6 M13 6l6 6-6 6'), quit: tsv('M6 6l12 12 M18 6L6 18'), duel: tsv('M18.5 3.5H21v2.5L9.5 17.5 6.5 14.5z M4 20l3-3 M6 13l5 5') };
const kbd = (txt, cls) => '<kbd class="k ' + (cls || '') + '">' + txt + '</kbd>';
function key(a, short) {
  const s = side(), fw = s > 0 ? 'D' : 'A', bk = s > 0 ? 'A' : 'D', ar = (d) => (d > 0 ? '→' : '←');
  if (DEV === 'touch') {
    if (a === 'left' || a === 'right') { const d = a === 'right' ? 1 : -1; return kbd(ar(d), 'stk'); }
    if (a === 'fwd' || a === 'run') return kbd(ar(s), 'stk') + (a === 'run' ? '<small class="kt">' + T('giữ', 'hold') + '</small>' : '');
    if (a === 'back') return kbd(ar(-s), 'stk');
    if (a === 'up') return kbd('↑', 'stk');
    if (a === 'crouch' || a === 'down') return kbd('↓', 'stk');
    if (a === 'dash') return kbd(ar(s), 'stk') + kbd(ar(s), 'stk') + '<small class="kt">' + T('vuốt 2 lần', 'flick ×2') + '</small>';
    if (a === 'kick') return kbd(footSvg, 'tb kick');
    return kbd(TB[a] || a, 'tb' + (a === 'atk' ? ' atk' : ''));
  }
  if (DEV === 'pad') {
    if (a === 'left' || a === 'right') return kbd('L ' + (a === 'right' ? '→' : '←'), 'pl');
    if (a === 'fwd' || a === 'run' || a === 'back') return kbd('L ' + ar(a === 'back' ? -s : s), 'pl') + (a === 'run' ? '<small class="kt">' + T('giữ', 'hold') + '</small>' : '');
    if (a === 'up') return kbd('L ↑', 'pl'); if (a === 'crouch' || a === 'down') return kbd('L ↓', 'pl');
    if (a === 'dash') return kbd('L ' + ar(s), 'pl') + kbd('L ' + ar(s), 'pl');
    const P = PAD[a]; return P ? kbd(P[0], P[1]) : kbd(a);
  }
  if (a === 'left') return kbd('A'); if (a === 'right') return kbd('D');
  if (a === 'fwd') return kbd(fw + ' ' + ar(s)); if (a === 'back') return kbd(bk + ' ' + ar(-s));
  if (a === 'run') return kbd(fw + ' ' + ar(s)) + '<small class="kt">' + T('giữ', 'hold') + '</small>';
  if (a === 'dash') return kbd(fw) + kbd(fw);
  const m = !short && MOUSE[a]; return kbd(KB[a] || a) + (m ? '<span class="or">/</span>' + kbd(mouseSvg(m), 'ms') : '');
}
// chuỗi phím: 'hold:x' = giữ, '+' = cùng lúc, '>' = rồi, 'a|b' = một trong hai
function keys(seq) {
  return '<span class="ks">' + seq.map((t) => {
    if (t === '+') return '<i class="kj">+</i>'; if (t === '>') return '<i class="kj">›</i>';
    if (t.indexOf('|') > 0) return t.split('|').map((a) => key(a, 1)).join('<span class="or">/</span>');
    if (t.startsWith('hold:')) return '<small class="kt">' + T('giữ', 'hold') + '</small>' + key(t.slice(5));
    return key(t);
  }).join('') + '</span>';
}
// nút cảm ứng cần nháy sáng cho mỗi phím
const TBTN = { atk: 'atk', kick: 'kick', hvy: 'hvy', block: 'block', dodge: 'dodge', jump: 'jump', rage: 'rage', skill: 's0' };

// ---------- các bài ----------
// goal: { id, n, t: [vi, en], k: chuỗi phím, mv?: [atkId, kickId] tên đòn hiện kèm }
// foe: hành vi hình nộm – null (đứng yên) hoặc { seq: ['mid'|'high'|'low'|'oh'|'sweep'], gap, tele }
const ms = () => moveSet(st.p.w);
const LESSONS = [
  { id: 'move', ic: '🏃', t: ['Di chuyển & nhảy', 'Move & jump'], d: ['Đi qua lại, nhảy (bấm 2 lần để nhảy đôi) và nhấn đúp hướng để lướt bước.', 'Walk both ways, jump (press twice to double-jump) and double-tap a direction to step-dash.'],
    dx: 330, goals: () => [{ id: 'r', n: 1, t: ['Đi sang phải', 'Walk right'], k: ['right'] }, { id: 'l', n: 1, t: ['Đi sang trái', 'Walk left'], k: ['left'] }, { id: 'j', n: 2, t: ['Nhảy', 'Jump'], k: ['jump'] }, { id: 'dash', n: 1, t: ['Lướt bước', 'Step-dash'], k: ['dash'] }] },
  { id: 'chain', ic: '⚔', t: ['Đánh liên hoàn', 'Attack chain'], d: ['Bấm đánh đều tay: mỗi vũ khí có nhịp riêng, bấm nhanh hơn không đánh nhanh hơn.', 'Press attack in rhythm: each weapon has its own tempo, mashing does not attack faster.'],
    dx: 120, goals: () => [{ id: 'hit', n: 4, t: ['Đánh trúng hình nộm', 'Hit the dummy'], k: ['atk'] }, { id: 'c3', n: 1, t: ['Trúng đủ chuỗi 3 nhát', 'Land a 3-hit chain'], k: ['atk', '>', 'atk', '>', 'atk'] }] },
  { id: 'kick', ic: '🦶', t: ['Đá & đòn kết', 'Kicks & finisher'], d: ['Phím ĐÁ có chuỗi riêng. Sau ít nhất 2 nhát vũ khí, bấm đá để tung đòn kết hất văng.', 'Kick has its own chain. After at least 2 weapon hits, press kick for a launching finisher.'],
    dx: 110, goals: () => [{ id: 'k', n: 3, t: ['Đá trúng', 'Land kicks'], k: ['kick'], mv: [null, ms().kick.n[0]] }, { id: 'fin', n: 1, t: ['Đánh, đánh, đá', 'Attack, attack, kick'], k: ['atk', '>', 'atk', '>', 'kick'], mv: [null, ms().kick.fin] }] },
  { id: 'dir', ic: '🧭', t: ['Đòn theo hướng', 'Directional moves'], d: ['Hướng tính theo đối thủ. Mỗi hướng + đánh hoặc đá cho ra một đòn khác (đứng hơi xa để không thành vật ngã).', 'Directions are relative to the foe. Each direction + attack or kick gives a different move (stand a little away so it is not a throw).'],
    dx: 260, goals: () => { const M = ms(); return [['fwd', ['fwd', '+', 'atk|kick']], ['back', ['back', '+', 'atk|kick']], ['down', ['crouch', '+', 'atk|kick']], ['up', ['up', '+', 'atk|kick']], ['air', ['jump', '>', 'atk|kick']], ['run', ['run', '+', 'atk|kick']]]
      .map(([d, k]) => ({ id: d, n: 1, t: DIRT[d], k, mv: [M.atk[d], M.kick[d]] })); } },
  { id: 'guard', ic: '🛡', t: ['Đỡ đòn', 'Blocking'], d: ['Hình nộm sẽ đánh. Giữ đỡ khi đòn tới – thanh thủ (vạch nhạt dưới thanh máu) cạn thì bị phá thủ.', 'The dummy attacks. Hold block as the hit comes – if the guard bar (pale strip under your health) empties, your guard breaks.'],
    dx: 150, foe: { seq: ['mid', 'high', 'mid'], gap: 1.1 }, goals: () => [{ id: 'blk', n: 3, t: ['Đỡ được đòn', 'Block hits'], k: ['hold:block'] }] },
  { id: 'levels', ic: '↕', t: ['Đỡ thấp & đòn bổ', 'Low guard & overheads'], d: ['Đòn THẤP phải ngồi đỡ (giữ đỡ + ngồi). Đòn BỔ từ trên phải đứng đỡ. Xem chữ báo trên đầu hình nộm.', 'LOW hits need a crouching guard (block + crouch). OVERHEADS need a standing guard. Watch the cue above the dummy.'],
    dx: 150, foe: { seq: ['low', 'oh'], gap: 1.25, tele: 1 }, goals: () => [{ id: 'low', n: 2, t: ['Ngồi đỡ đòn thấp', 'Crouch-block a low'], k: ['hold:block', '+', 'crouch'], lv: 'lowSlash' }, { id: 'oh', n: 2, t: ['Đứng đỡ đòn bổ', 'Stand-block an overhead'], k: ['hold:block'], lv: 'stepCut' }] },
  { id: 'duck', ic: '🙇', t: ['Ngồi né đòn cao', 'Duck a high'], d: ['Đòn CAO lướt qua đầu người đang ngồi – không cần đỡ, rồi phản đòn ngay.', 'HIGH hits sail over a crouching fighter – no block needed, then punish.'],
    dx: 150, foe: { seq: ['high'], gap: 1.6, tele: 1 }, goals: () => [{ id: 'duck', n: 2, t: ['Ngồi né đòn cao', 'Duck a high hit'], k: ['crouch'], lv: 'spinKick' }] },
  { id: 'throw', ic: '🤼', t: ['Vật ngã', 'Throw'], d: ['Đi sát vào đối thủ rồi bấm đánh trong lúc vẫn đi tới. Không đỡ được, nhưng hụt nếu đối thủ đang vung đòn.', 'Walk right up to the foe and press attack while still moving in. Unblockable, but it whiffs if they are swinging.'],
    dx: 200, goals: () => [{ id: 'thr', n: 2, t: ['Vật ngã hình nộm', 'Throw the dummy'], k: ['fwd', '+', 'atk'], mv: ['throw', null] }] },
  { id: 'wake', ic: '🔄', t: ['Lăn dậy & bật dậy', 'Wake-up roll & quick rise'], d: ['Để hình nộm quét ngã bạn. Đang nằm: bấm lướt để lăn dậy (bất tử ngắn), bấm nhảy để bật dậy ngay.', 'Let the dummy sweep you. While down: press dodge to roll up (brief i-frames) or jump to quick-rise.'],
    dx: 130, foe: { seq: ['sweep'], gap: 1.4, tele: 1 }, goals: () => [{ id: 'roll', n: 1, t: ['Lăn dậy', 'Wake-up roll'], k: ['dodge'] }, { id: 'rise', n: 1, t: ['Bật dậy', 'Quick rise'], k: ['jump'] }] },
  { id: 'charge', ic: '💥', t: ['Đòn nặng tụ lực', 'Charged heavy'], d: ['Giữ đòn nặng tới khi lóe sáng "tụ lực đầy" rồi thả: đòn mạnh gần gấp đôi và phá thủ.', 'Hold heavy until the "full charge" flash, then release: nearly double damage and guard-breaking.'],
    dx: 130, goals: () => [{ id: 'chg', n: 1, t: ['Đòn tụ lực đầy trúng đích', 'Land a full-charge heavy'], k: ['hold:hvy'] }] },
  { id: 'special', ic: '✴', t: ['Đòn riêng của vũ khí', 'Weapon special'], d: null, dx: 150, goals: () => specGoals() },
  { id: 'skills', ic: '✨', t: ['Tuyệt chiêu', 'Skills'], d: ['Chiêu tốn khí (xanh) và có hồi chiêu. Trong bài này khí vô hạn, không hồi chiêu.', 'Skills cost ki (blue) and have cooldowns. In this lesson ki is infinite with no cooldown.'],
    dx: 220, goals: () => [{ id: 'cast', n: 2, t: ['Dùng tuyệt chiêu', 'Use a skill'], k: ['skill'] }] },
  { id: 'rage', ic: '🔥', t: ['Nộ Hồn', 'Soul Rage'], d: ['Thanh nộ (đỏ) đầy dần khi đánh và bị đánh. Đầy thì kích Nộ Hồn: +30% sát thương, nhanh hơn, không bị khựng bởi đòn nhẹ.', 'The rage bar (red) fills as you hit and get hit. When full, trigger Soul Rage: +30% damage, faster, shrugs off light hits.'],
    dx: 130, goals: () => [{ id: 'on', n: 1, t: ['Kích Nộ Hồn', 'Trigger Soul Rage'], k: ['rage'] }, { id: 'rh', n: 3, t: ['Đánh trúng khi đang nộ', 'Hit while enraged'], k: ['atk|kick'] }] },
  { id: 'perfect', ic: '⚡', t: ['Đỡ & né hoàn hảo', 'Perfect parry & dodge'], d: ['Bấm đỡ ĐÚNG LÚC đòn sắp trúng (0,16 giây) để phản: đối thủ choáng. Lướt tới xuyên qua đòn đúng lúc đó để né hoàn hảo: thời gian chậm lại.', 'Press block RIGHT as the hit lands (0.16 s) to parry and stun the attacker. Roll in through the hit at that moment for a perfect dodge: time slows.'],
    dx: 150, foe: { seq: ['mid'], gap: 1.9, tele: 1 }, goals: () => [{ id: 'par', n: 1, t: ['Đỡ hoàn hảo', 'Perfect parry'], k: ['block'] }, { id: 'pd', n: 1, t: ['Né hoàn hảo (lướt tới xuyên qua đòn)', 'Perfect dodge (roll in through the hit)'], k: ['fwd', '+', 'dodge'] }] },
  // --- nâng cao: đọc nhịp đối thủ ---
  { id: 'feint', ic: '🎭', t: ['Nhử đòn', 'Feint'], d: ['Giữ đòn nặng để gồng, rồi bấm ĐỠ trước khi lưỡi lao tới: đòn bị huỷ, bạn về thế thủ ngay. Hình nộm này thấy bạn gồng là giơ đỡ – nhử cho nó đỡ rồi áp sát VẬT NGÃ (vật ngã xuyên qua thế đỡ).', 'Hold heavy to wind up, then press BLOCK before the blade swings: the attack is cancelled and you are back on guard. This dummy blocks whenever you wind up – feint to make it block, then step in and THROW (throws beat blocks).'],
    dx: 150, foe: { react: 'guard' }, goals: () => [{ id: 'fe', n: 2, t: ['Nhử đòn', 'Feint'], k: ['hold:hvy', '>', 'block'] }, { id: 'ft', n: 1, t: ['Nhử rồi vật ngã', 'Feint, then throw'], k: ['block', '>', 'fwd', '+', 'atk'], mv: ['throw', null] }] },
  { id: 'counter', ic: '⚔', t: ['Phản đòn', 'Counter-hit'], d: ['Đánh trúng đối thủ ĐANG GỒNG đòn (trước khi lưỡi lao tới) là PHẢN ĐÒN: +30% sát thương, choáng lâu hơn. Hình nộm gồng đòn nặng rất chậm – lướt vào đánh ngay khi thấy nó gồng.', 'Hitting a foe WHILE THEY WIND UP (before the blade swings) is a COUNTER-HIT: +30% damage and a longer stun. The dummy winds up a slow heavy – dash in and strike the moment you see it charge.'],
    dx: 200, foe: { seq: ['charge'], gap: 2.2, tele: 1 }, goals: () => [{ id: 'ch', n: 2, t: ['Phản đòn', 'Counter-hit'], k: ['dash', '>', 'atk|kick'] }] },
  { id: 'whiff', ic: '💨', t: ['Trừng phạt đòn hụt', 'Whiff punish'], d: ['Đòn chém vào khoảng không phải thu lâu hơn và không huỷ được. Hình nộm sẽ chém hụt ngoài tầm – lao vào đánh ngay lúc nó đang thu đòn: TRỪNG PHẠT (+15% sát thương). Vào sớm quá sẽ ăn đòn.', 'A swing that hits only air has a longer recovery that cannot be cancelled. The dummy will whiff out of range – rush in while it recovers: PUNISH (+15% damage). Go too early and you eat the hit.'],
    dx: 260, foe: { seq: ['bait'], gap: 2, tele: 1 }, goals: () => [{ id: 'pu', n: 2, t: ['Trừng phạt đòn hụt', 'Whiff-punish'], k: ['dash', '>', 'atk'] }] },
  { id: 'clash', ic: '✖', t: ['Va kiếm', 'Blade clash'], d: ['Hai lưỡi cùng vung chạm nhau thì VA KIẾM: cả hai bật ra, không ai mất máu, về thế ngang nhau – ai ra đòn kế tiếp nhanh hơn sẽ trúng trước. (Đòn nặng hơn hẳn còn GẠT VĂNG lưỡi nhẹ.) Vung đúng lúc hình nộm chém.', 'When two blades meet mid-swing they CLASH: both bounce off unharmed and reset to even – whoever strikes next, faster, lands first. (A far heavier swing even OVERPOWERS a light one.) Swing right as the dummy slashes.'],
    dx: 150, foe: { seq: ['blade'], gap: 1.8, tele: 1 }, blade: 1, goals: () => [{ id: 'cl', n: 2, t: ['Va kiếm', 'Clash'], k: ['atk'] }, { id: 'ov', n: 1, t: ['Va kiếm rồi đánh trúng trước', 'Clash, then land the next hit'], k: ['atk', '>', 'atk'] }] }
];
const DIRT = { fwd: ['Tới', 'Forward'], back: ['Lùi', 'Back'], down: ['Xuống / ngồi', 'Down / crouch'], up: ['Lên (cùng lúc)', 'Up (together)'], air: ['Trên không', 'In the air'], run: ['Đang chạy tới', 'Running in'] };
// đòn riêng theo nhóm vũ khí (giống phím trong ui.js WSP)
const SPK = { fist: [['fwd', '+', 'hvy'], ['Tới + đòn nặng sát người: túm quật', 'Forward + heavy up close: grab & throw']], dagger: [['back', '+', 'hvy'], ['Lùi + đòn nặng: đâm thốc', 'Back + heavy: backstep stab']], spear: [['back', '+', 'hvy'], ['Lùi + đòn nặng: đâm giữ khoảng cách', 'Back + heavy: spacing thrust']],
  heavy: [['run', '+', 'hvy'], ['Chạy tới + đòn nặng: bổ phá thủ', 'Run in + heavy: guard crusher']], shield: [['hold:block', '+', 'hvy'], ['Đang đỡ + đòn nặng: húc khiên', 'Block + heavy: shield bash']], katana: [['hold:hvy'], ['Giữ đòn nặng đủ lực rồi thả: bạt đao', 'Hold heavy to full charge, release: quick draw']] };
function specGoals() { const c = weaponClass(st.p.w), X = SPK[c];
  if (!X) return [{ id: 'hv', n: 2, t: ['Đòn nặng trúng đích', 'Land heavy attacks'], k: ['hvy'] }];
  return [{ id: 'sp', n: 2, t: X[1], k: X[0] }]; }
const specDesc = () => { const c = weaponClass(st.p.w); return SPK[c] ? ['Mỗi nhóm vũ khí có một đòn riêng trên phím đòn nặng. Vũ khí của bạn:', 'Every weapon class has its own special on the heavy button. Yours:'] : ['Vũ khí này không có đòn riêng – hãy luyện đòn nặng: chậm nhưng phá thủ.', 'This weapon has no class special – practise heavy attacks: slow but guard-breaking.']; };

// ---------- trạng thái ----------
let st = null, env = null, el = null;
const tutS = () => { if (!S.tut || typeof S.tut !== 'object') S.tut = { done: {}, seen: 1, paid: 0 }; if (!S.tut.done || typeof S.tut.done !== 'object') S.tut.done = {}; return S.tut; };
const firstOpen = () => { const D = tutS().done; const i = LESSONS.findIndex((l) => !D[l.id]); return i < 0 ? 0 : i; };

function lesson() { return LESSONS[st.i]; }
// đặt lại sân cho bài thứ i: người chơi bên trái, hình nộm theo khoảng cách của bài
function load(i) {
  const b = st.b, L = LESSONS[i]; st.i = i; st.done = false; st.doneT = 0; st.flash = 0; st.tele = null; st.atkCd = 0.8; st.qi = 0; st.walk = [0, 0]; st.chT = -9; st.lastX = null; st.msg = null;
  b.f.length = 0; b.t = b.t || 0;
  const L1 = validLoad(S.load, false); if (WEAPON[L1.w] && WEAPON[L1.w].kind === 'gun') L1.w = 'sword'; // súng không có chuỗi đánh / đòn theo hướng – học bằng kiếm
  if (!L1.s.length) L1.s = ['fire', 'blink'];
  if (L.blade && ((WEAPON[L1.w].draw || {}).t === 'none' || WEAPON[L1.w].kind === 'gun' || weaponClass(WEAPON[L1.w]) === 'fist')) L1.w = 'sword'; // va kiếm cần lưỡi
  st.fT = -9; st.c0 = 0; st.guardT = 0; st.hold = 0;
  const p = st.p = b.add(env.mk({ ...playerSpec(L1, { progress: false, name: S.name || T('Bạn', 'You') }), train: {} }, 0, -L.dx / 2 - 40, 1, 'human'));
  const d = st.d = b.add(env.mk({ w: 'sword', s: [], lv: 4, hp: 30, name: T('Hình nộm', 'Dummy'), col: '#c9a46a', look: { skin: '#d8b07a', hair: 'short', hairC: '#6b4f3a', outfit: '#c9a46a', pants: '#6b4f3a' }, dmgMul: 0.3 }, 1, L.dx / 2 - 40, -1, 'none'));
  d.dummy = true; d.home = d.x; p.lockOn = true; p.target = d;
  if (L.id === 'rage') p.rage = 100; st.steps0 = 0;
  st.goals = L.goals().map((g) => ({ ...g, c: 0 })); st.dirty = 1;
  env.G.p1 = p; env.G.foe = d; env.G.b = b;
}
function inc(id, n) { if (st.done) return; const g = st.goals.find((x) => x.id === id); if (!g || g.c >= g.n) return; g.c = Math.min(g.n, g.c + (n || 1)); st.dirty = 1; st.pulse = id; st.pulseT = 0.5;
  sfx(g.c >= g.n ? 'buy' : 'ui'); if (st.goals.every((x) => x.c >= x.n)) complete(); }
function complete() {
  st.done = true; st.doneT = 0; const L = lesson(), t = tutS(), first = !t.done[L.id]; t.done[L.id] = 1; let gold = 0;
  if (first) { gold += LESSON_GOLD; }
  const all = LESSONS.every((l) => t.done[l.id]); if (all && !t.paid) { t.paid = 1; gold += TUT_GOLD; st.final = true; }
  if (gold) addGold(gold); persist(true); st.gold = gold; st.dirty = 1; sfx('round');
  env.scene.texts.push({ s: 'HOÀN THÀNH!', en: 'LESSON CLEAR!', x: 0, y: 0, life: 1.4, l0: 1.4, c: '#e8dcc0', sz: 30, screen: 1 });
}
function next() { if (st.i + 1 < LESSONS.length) load(st.i + 1); else finish(); }
function finish() { st.end = true; st.dirty = 1; }

// ---------- hình nộm ra đòn: báo trước (chữ trên đầu) rồi ra đòn bằng đúng phím như người chơi ----------
const TELE = { charge: ['GỒNG…', 'CHARGING…', '#e0b45a'], bait: ['!', '!', '#ece6da'], blade: ['CHÉM', 'SLASH', '#ece6da'], low: ['THẤP ↓', 'LOW ↓', '#d9a77c'], oh: ['BỔ ↑', 'OVERHEAD ↑', '#e08a6e'], high: ['CAO', 'HIGH', '#a9c4d8'], sweep: ['QUÉT ↓', 'SWEEP ↓', '#d9a77c'], mid: ['!', '!', '#ece6da'] };
function foeAI(dt) {
  const L = lesson(), d = st.d, p = st.p, inp = d.in; inp.atk = inp.kick = inp.hvy = inp.jump = inp.dodge = false; inp.s.fill(false); inp.mx = 0; inp.crouch = false; inp.block = false; inp.down = false; inp.up = false;
  const dx = p.x - d.x, dir = Math.sign(dx) || 1, dist = Math.abs(dx);
  // bài trừng phạt: hình nộm chém hụt thì thu đòn chậm hơn thật một chút (0,4 giây) – đủ thời gian để học nhịp lao vào
  if (L.id === 'whiff' && d.st === 'atk' && d.mv && d.mv.whiff && !d.mv._slow) { d.mv._slow = 1; d.mv.dur += 0.4; d.mv.can = (d.mv.can || d.mv.a1) + 0.4; }
  const free = d.st === 'idle' || d.st === 'walk' || d.st === 'run';
  if (!L.foe || st.done) { // đứng yên: tự về chỗ cũ, quay mặt về người chơi; hình nộm nặng – không bị đánh văng xa (combo nối được)
    if (d.st === 'hit' && d.ground && L.id !== 'throw') d.vx *= 0.5;
    if (free && Math.abs(d.x - d.home) > 30 && st.b.t - (st.hitT || -9) > 1.2) inp.mx = Math.sign(d.home - d.x) * 0.5;
    if (free) d.face = dir; return; }
  if (free) d.face = dir;
  // bài nhử đòn: thấy người chơi gồng đòn nặng là giơ đỡ, giữ thêm 1,3 giây sau khi người chơi thôi gồng
  if (L.foe.react === 'guard') { const wind = p.st === 'atk' && p.mv && p.mv.btn === 'hvy'; if (wind) st.guardT = 1.3; else st.guardT -= dt;
    if (st.guardT > 0 && d.st !== 'hit' && d.st !== 'down') { inp.block = true; inp.mx = 0; } else if (free && Math.abs(d.x - d.home) > 30) inp.mx = Math.sign(d.home - d.x) * 0.5; return; }
  if (st.hold > 0) { st.hold -= dt; if (d.st === 'atk') inp.hvyH = true; return; } // đang gồng đòn nặng (bài phản đòn)
  const F = L.foe, kind = F.seq[st.qi % F.seq.length], R = kind === 'oh' ? 112 : kind === 'low' ? 92 : kind === 'bait' ? 240 : kind === 'charge' ? 150 : kind === 'blade' ? 100 : 80; // tầm ra đòn thật (đòn chân ngắn ~62 px + lướt)
  if (st.tele) { st.tele.t -= dt; if (st.tele.t > 0) return; // hết báo trước → ra đòn
    st.tele = null; st.qi++; st.atkCd = F.gap + Math.random() * 0.5;
    if (kind === 'mid') inp.kick = true;
    else if (kind === 'high') { inp.kick = true; inp.mx = -dir * 0.6; }
    else if (kind === 'low') { inp.crouch = true; inp.atk = true; }
    else if (kind === 'sweep') { inp.crouch = true; inp.kick = true; }
    else if (kind === 'oh') { inp.mx = dir * 0.6; inp.atk = true; }
    else if (kind === 'bait') { inp.hvy = true; } // chém nặng vào khoảng không (ngoài tầm) → hụt, thu đòn lâu
    else if (kind === 'charge') { inp.hvy = true; inp.hvyH = true; st.hold = 0.9; } // gồng chậm: cửa sổ phản đòn
    else if (kind === 'blade') { inp.atk = true; }
    return; }
  if (!free) return;
  if (dist > R + 12) { inp.mx = dir * 0.55; return; }
  if (dist < R - 40) { inp.mx = -dir * 0.45; return; }
  st.atkCd -= dt; const pOk = p.ground && p.st !== 'down' && p.st !== 'getup' && !p.dead;
  if (st.atkCd <= 0 && pOk) { const tl = F.tele ? 0.75 : 0.35; st.tele = { t: tl }; const X = TELE[kind];
    env.scene.texts.push({ s: X[0], en: X[1], x: d.x, y: d.y - 205, life: tl + 0.25, l0: tl + 0.25, c: X[2], sz: kind === 'mid' ? 26 : 22 }); }
}

// ---------- vòng lặp ----------
export const Tut = {
  get on() { return !!st; },
  get state() { return st; }, // (kiểm thử)
  dev(d) { if (d) setDev(d); return DEV; },
  start(G, e) { env = { ...e, G }; DEV = Touch.on || Hub.isTouch ? 'touch' : 'kb'; st = { b: G.b, i: 0, goals: [] }; load(G.cfg && G.cfg.lesson != null ? G.cfg.lesson : firstOpen()); tutS().seen = 1; persist(); bar(true); },
  restart() { if (st) load(st.i); },
  close() { st = null; bar(false); },
  pre(dt) { if (!st) return; pollPad(); const p = st.p, d = st.d, b = st.b;
    if (st.end || st.list) { p.in.mx = 0; }
    // người chơi không chết, khí vô hạn & không hồi chiêu ở bài chiêu thức; hình nộm luôn đầy máu
    if (p.hp < p.maxHp * 0.35) p.hp = p.maxHp; if (lesson().id === 'skills' || lesson().id === 'special') { p.en = 100; for (const k in p.cd) p.cd[k] = 0; }
    if (lesson().id === 'rage' && !p.fx.rage) p.rage = 100; // nộ hết hạn giữa bài: nạp lại để luyện tiếp
    d.hp = d.maxHp; if (d.dead) { d.dead = false; d.st = 'idle'; d.x = d.home; d.y = 0; }
    foeAI(dt); if (st.done && !st.end) { st.doneT += dt; if (st.doneT > 1.7 && !st.final) next(); else if (st.final && st.doneT > 1.7 && !st.end) finish(); } },
  post(dt) { if (!st) return; const p = st.p, L = lesson();
    if (st.pulseT > 0) { st.pulseT -= dt; if (st.pulseT <= 0) { st.pulse = null; st.dirty = 1; } }
    if (L.id === 'move') { if (st.lastX != null) { const v = p.x - st.lastX; if (p.ground && Math.abs(v) < 40 && p.st !== 'dodge') { if (v > 0) st.walk[0] += v; else st.walk[1] -= v; } }
      st.lastX = p.x; if (st.walk[0] > 170) inc('r'); if (st.walk[1] > 170) inc('l'); if ((p.steps || 0) > st.steps0) { st.steps0 = p.steps; inc('dash'); } }
    if (st.dirty) render();
  },
  event(e) { if (!st || st.done) return; const p = st.p, d = st.d, L = lesson();
    if (e.k === 'hit' && e.f === d.id) st.hitT = st.b.t;
    switch (L.id) {
      case 'move': if (e.k === 'jump' && Math.abs(e.x - p.x) < 4 && p.st !== 'atk') inc('j'); break;
      case 'chain': if (e.k === 'hit' && e.by === p.id && p.mv && p.mv.btn === 'atk') { inc('hit'); if (p.chain >= 3 || e.combo >= 3) inc('c3'); } break;
      case 'kick': if (e.k === 'hit' && e.by === p.id && p.mv && p.mv.leg) { if (p.mv.dir === 'fin') inc('fin'); else inc('k'); } break;
      case 'dir': if (e.k === 'swing' && e.f === p.id && e.dir) inc(e.dir); break;
      case 'guard': if ((e.k === 'block' && d.st === 'atk') || (e.k === 'parry' && e.f === p.id)) inc('blk'); if (e.k === 'gbreak' && e.f === p.id) say(['Giữ đỡ quá lâu → vỡ thủ. Thả ra cho thanh thủ hồi lại.', 'Held too long → guard broke. Let go so the guard bar refills.']); break;
      case 'levels': if ((e.k === 'block' && d.st === 'atk' && d.mv) || (e.k === 'parry' && e.f === p.id && d.mv)) { if (d.mv.lvl === 'low') inc('low'); else if (d.mv.oh) inc('oh'); }
        if (e.k === 'lvlhit' && e.f === p.id) say(e.lvl === 'low' ? ['Đòn THẤP: phải NGỒI đỡ (giữ đỡ + ngồi).', 'LOW hit: you must CROUCH-block (block + crouch).'] : ['Đòn BỔ: phải ĐỨNG đỡ (thả ngồi ra).', 'OVERHEAD: you must STAND-block (release crouch).']);
        else if (e.k === 'hit' && e.f === p.id && p.st !== 'block') say(['Nhớ giữ đỡ khi thấy chữ báo!', 'Hold block when you see the cue!']); break;
      case 'duck': if (e.k === 'duck' && e.f === p.id) inc('duck'); else if (e.k === 'hit' && e.f === p.id) say(['Ngồi xuống TRƯỚC khi cú đá tới.', 'Crouch BEFORE the kick arrives.']); break;
      case 'throw': if (e.k === 'throw' && e.f === p.id) inc('thr'); else if (e.k === 'grabmiss' && e.f === p.id) say(['Hụt! Phải sát người và đối thủ không đang ra đòn.', 'Missed! Get point-blank while the foe is not swinging.']); else if (e.k === 'swing' && e.f === p.id && e.dir !== 'fwd' && e.btn === 'atk' && Math.abs(p.x - d.x) > 90) say(['Đi SÁT vào hơn rồi mới đánh.', 'Get CLOSER before attacking.']); break;
      case 'wake': if (e.k === 'wakeroll' && e.f === p.id) inc('roll'); if (e.k === 'quickrise' && e.f === p.id) inc('rise'); break;
      case 'charge': if (e.k === 'chgfull' && e.f === p.id) st.chT = st.b.t; if (e.k === 'hit' && e.by === p.id && st.b.t - st.chT < 1.8) { inc('chg'); st.chT = -9; } break;
      case 'special': { const g = st.goals[0]; if (g.id === 'sp' && e.k === 'swing' && e.f === p.id && MOVES[e.mv] && MOVES[e.mv].sp) inc('sp'); if (g.id === 'hv' && e.k === 'hit' && e.by === p.id && p.mv && p.mv.btn === 'hvy') inc('hv'); break; }
      case 'skills': if (e.k === 'cast' && e.f === p.id) inc('cast'); break;
      case 'rage': if (e.k === 'rage' && e.f === p.id) inc('on'); if (e.k === 'hit' && e.by === p.id && p.fx.rage > 0) inc('rh'); break;
      case 'perfect': if (e.k === 'parry' && e.f === p.id) inc('par'); if (e.k === 'pdodge' && e.f === p.id) inc('pd'); break;
      case 'feint': if (e.k === 'feint' && e.f === p.id) { inc('fe'); st.fT = st.b.t; } if (e.k === 'throw' && e.f === p.id) { if (st.b.t - st.fT < 2) inc('ft'); else say(['Vật được rồi – giờ thử NHỬ trước để nó giơ đỡ, rồi mới vật.', 'Nice throw – now FEINT first so it raises its guard, then throw.']); }
        if (e.k === 'swing' && e.f === p.id && e.btn === 'hvy' && p.mv && p.mv.btn === 'hvy' && p.t > p.mv.a0) say(['Bấm ĐỠ sớm hơn – trước khi lưỡi lao ra.', 'Press BLOCK sooner – before the blade comes out.']); break;
      case 'counter': if (e.k === 'counter') { const c = p.counters || 0; if (c > st.c0) { st.c0 = c; inc('ch'); } } if (e.k === 'hit' && e.f === p.id && d.mv && d.mv.btn === 'hvy') say(['Chậm quá – nó đã ra đòn. Vào ngay khi thấy chữ GỒNG.', 'Too late – it already swung. Go in as soon as you see CHARGING.']); break;
      case 'whiff': if (e.k === 'punish' && e.by === p.id) inc('pu'); if (e.k === 'hit' && e.f === p.id) say(['Vào sớm quá! Chờ nó chém HỤT rồi mới lao vào.', 'Too early! Wait for it to WHIFF, then rush in.']); break;
      case 'clash': if (e.k === 'clash' && (e.a === p.id || e.b === p.id)) { inc('cl'); st.fT = st.b.t; if (e.win === p.id) inc('ov'); } if (e.k === 'hit' && e.by === p.id && st.b.t - st.fT < 1.4) inc('ov'); if (e.k === 'hit' && e.f === p.id) say(['Vung cùng lúc với nó – nhìn chữ CHÉM.', 'Swing together with it – watch for SLASH.']); break;
    }
  },
  // nút cảm ứng cần nháy sáng (main.js drawTouch)
  hl() { if (!st || st.done || st.end) return null; const g = st.goals.find((x) => x.c < x.n); if (!g) return null; const out = [];
    for (const t of g.k) for (const a of t.replace('hold:', '').split('|')) if (TBTN[a]) out.push(TBTN[a]); return out; }
};
function say(m) { st.msg = m; st.msgT = performance.now(); st.dirty = 1; }

// ---------- khung hướng dẫn (DOM) ----------
function bar(on) {
  if (!el) { el = document.createElement('div'); el.className = 'tutbar'; el.setAttribute('role', 'region'); document.getElementById('app').appendChild(el);
    el.addEventListener('click', (e) => { const bt = e.target.closest('button'); if (!bt || !st) return; e.stopPropagation(); sfx('ui'); const a = bt.dataset.t;
      if (a === 'skip') next(); else if (a === 'list') { st.list = !st.list; st.dirty = 1; } else if (a === 'go') { st.list = false; st.end = false; st.final = false; load(+bt.dataset.v); }
      else if (a === 'quit') env.menu(); else if (a === 'more') { el.classList.toggle('open'); } else if (a === 'duel') env.start('solo', { diff: 0 }); else if (a === 'redo') { st.list = false; load(st.i); }
      if (st) render(); });
    el.addEventListener('pointerdown', (e) => e.stopPropagation()); }
  el.hidden = !on; if (!on) { el.innerHTML = ''; el.classList.remove('open'); return; } render();
}
function goalHTML(g) {
  const ok = g.c >= g.n, mv = g.mv ? [g.mv[0] && (esc(mvName(g.mv[0])) + ' ' + lvlTag(g.mv[0])), g.mv[1] && (footSvg + ' ' + esc(mvName(g.mv[1])) + ' ' + lvlTag(g.mv[1]))].filter(Boolean).join(' · ') : g.lv ? lvlTag(g.lv) : '';
  return '<li class="' + (ok ? 'ok' : '') + (st.pulse === g.id ? ' pop' : '') + '"><span class="gt"><b>' + esc(T(g.t[0], g.t[1])) + '</b>' + (mv ? '<small class="gm">' + mv + '</small>' : '') + '</span>' + keys(g.k) + '<em class="gc">' + (ok ? '✓' : g.c + '/' + g.n) + '</em></li>';
}
function render() {
  if (!el || !st) return; st.dirty = 0; const L = lesson(), D = tutS().done, n = LESSONS.length;
  if (st.end) { el.className = 'tutbar end'; el.innerHTML = `<div class="tcard fin"><div class="tk">${T('Hoàn thành khoá huấn luyện', 'Training complete')}</div><h2>${T('Bạn đã sẵn sàng!', 'You are ready!')}</h2>
    <p>${T('Đã học ', 'Lessons cleared: ')}<b>${LESSONS.filter((l) => D[l.id]).length}/${n}</b>${st.gold ? ' · <b class="tg">+' + st.gold + ' ' + T('vàng', 'gold') + '</b>' : ''}</p>
    <div class="trow"><button class="tbtn pri" data-t="duel">${TG.duel}${T('Đấu thử (dễ)', 'Try a duel (easy)')}</button><button class="tbtn" data-t="list">${TG.list}${T('Các bài', 'Lessons')}</button><button class="tbtn" data-t="quit">${TG.quit}${T('Về menu', 'Menu')}</button></div>${st.list ? listHTML() : ''}</div>`; return; }
  const desc = L.id === 'special' ? specDesc() : L.d, msg = st.msg && performance.now() - st.msgT < 4000 ? '<p class="tmsg" role="status">' + esc(T(st.msg[0], st.msg[1])) + '</p>' : '';
  el.className = 'tutbar' + (st.done ? ' clear' : '') + (el.classList.contains('open') ? ' open' : '');
  el.innerHTML = `<div class="tcard"><div class="thd"><span class="tn">${st.i + 1}/${n}</span><b class="tt">${esc(T(L.t[0], L.t[1]))}${D[L.id] ? ' <span class="tdone">✓</span>' : ''}</b>
    <span class="tbs"><button class="tbtn ic more" data-t="more" aria-label="${T('Giải thích', 'Explain')}">?</button><button class="tbtn ic" data-t="list" aria-label="${T('Danh sách bài', 'Lesson list')}">${TG.list}</button><button class="tbtn skip" data-t="skip" aria-label="${T('Bỏ qua bài', 'Skip lesson')}"><span>${T('Bỏ qua', 'Skip')}</span>${TG.skip}</button><button class="tbtn ic" data-t="quit" aria-label="${T('Thoát', 'Quit')}">${TG.quit}</button></span></div>
    <p class="td">${esc(T(desc[0], desc[1]))}</p>${msg}
    ${goalsHTML()}${st.done ? '<div class="tclear">✓ ' + T('Hoàn thành!', 'Cleared!') + (st.gold ? ' · +' + st.gold + ' ' + T('vàng', 'gold') : '') + '</div>' : ''}${st.list ? listHTML() : ''}</div>`;
  fitCard();
}
// khung không được che nút cảm ứng: giới hạn chiều cao tới mép trên nút cao nhất nằm dưới khung (cuộn bên trong nếu cần)
// khung game có thể đang xoay 90° (orient.js): kích thước / toạ độ theo khung game, không theo cửa sổ
const VPW = () => (window.ChOrient ? ChOrient.w : innerWidth), VPH = () => (window.ChOrient ? ChOrient.h : innerHeight), BR = (e) => (window.ChOrient ? ChOrient.rect(e) : e.getBoundingClientRect());
function fitCard() { const c = el.querySelector('.tcard'); if (!c) return; c.style.maxHeight = ''; if (!Touch.on || !Touch.btns.length) return; const cv = document.getElementById('cv'), R = BR(cv), k = R.width / (env.vw ? env.vw() : R.width), b = BR(c);
  let lim = VPH(); for (const t of Touch.btns) { const l = R.left + (t.x - t.r) * k, r = R.left + (t.x + t.r) * k, top = R.top + (t.y - t.r) * k; if (r > b.left && l < b.right && top > b.top) lim = Math.min(lim, top - 8); }
  if (b.bottom > lim) c.style.maxHeight = Math.max(90, lim - b.top) + 'px'; }
// màn thấp/hẹp: chỉ hiện 2 mục tiêu chưa xong (đủ phím), các mục còn lại gói thành một dòng chấm tiến độ
const compact = () => VPH() < 600 || VPW() < 700;
function goalsHTML() { const G = st.goals;
  if (!compact() || G.length <= (VPH() < 420 ? 1 : 2)) return '<ul class="tg">' + G.map(goalHTML).join('') + '</ul>';
  const open = G.filter((g) => g.c < g.n), show = (open.length ? open : G).slice(0, VPH() < 420 ? 1 : 2);
  return '<ul class="tg">' + show.map(goalHTML).join('') + '</ul><p class="tsum">' + G.map((g) => '<span class="' + (g.c >= g.n ? 'ok' : show.includes(g) ? 'cur' : '') + '">' + (g.c >= g.n ? '✓' : '○') + ' ' + esc(T(g.t[0], g.t[1]).replace(/ \(.*\)$/, '')) + '</span>').join('') + '</p>'; }
addEventListener('resize', () => { if (st) st.dirty = 1; });
function listHTML() { const D = tutS().done;
  return '<div class="tlist">' + LESSONS.map((l, i) => '<button class="tli ' + (i === st.i && !st.end ? 'cur' : '') + (D[l.id] ? ' ok' : '') + '" data-t="go" data-v="' + i + '"><i aria-hidden="true">' + String(i + 1).padStart(2, '0') + '</i><span>' + esc(T(l.t[0], l.t[1])) + '</span><em>' + (D[l.id] ? '✓' : '') + '</em></button>').join('') +
    '<p class="tnote">' + T('Mỗi bài lần đầu +' + LESSON_GOLD + ' vàng · xong cả khoá +' + TUT_GOLD + ' vàng', 'First clear of each lesson +' + LESSON_GOLD + ' gold · whole course +' + TUT_GOLD + ' gold') + (tutS().paid ? ' ✓' : '') + '</p></div>'; }
// thời gian báo lỗi: tự vẽ lại khi lời nhắc hết hạn
setInterval(() => { if (st && st.msg && performance.now() - st.msgT > 4000) { st.msg = null; st.dirty = 1; } }, 500);
export { LESSONS };
