// Tính Ra Số – dùng mọi lá số với + − × ÷ để ra đúng số đích (24 hoặc số khác). Chọn số, chọn phép tính, chọn số thứ hai; kết quả thành lá số mới.
import { puzzle, Hub, T, text, TOP } from './puzzle.js';
const W = 360, H = 620, N = 30;
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const mk = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; return [n / g, d / g]; };
function op(a, o, b) { if (o === '+') return mk(a[0] * b[1] + b[0] * a[1], a[1] * b[1]); if (o === '−') return mk(a[0] * b[1] - b[0] * a[1], a[1] * b[1]); if (o === '×') return mk(a[0] * b[0], a[1] * b[1]); if (!b[0]) return null; return mk(a[0] * b[1], a[1] * b[0]); }
const OPS = ['+', '−', '×', '÷'];
const DATA = {"c24":["6,2,4,9:24","1,1,8,1:24","2,6,2,5:24","7,2,3,3:24","5,1,8,9:24","8,6,4,5:24","2,2,4,1:24","8,3,1,3:24","7,9,1,7:24","5,2,8,6:24","2,2,5,9:24","9,4,5,5:24","5,7,2,8:24","9,4,6,7:24","3,4,6,10:24","3,4,5,7:24","4,3,8,7:24","7,5,3,8:24","2,7,1,5:24","2,7,4,1:24","2,6,7,10:24","2,4,4,2:24","8,3,5,12:24","10,8,2,1:24","5,9,6,9:24","8,8,13,9:24","7,4,4,10:24","3,12,13,13:24","11,9,1,2:24","7,3,8,4:24"],"muc":["9,4,1,8:15","4,9,6,5:25","8,6,6,1:24","5,4,3,8:28","3,3,1,5:35","7,7,8,7:29","6,2,1,3:34","9,5,1,3:33","5,3,5,4:23","8,2,3,7:29","8,2,1,2:28","5,8,5,1:44","3,6,1,2:24","5,2,2,10:56","3,5,2,7:36","3,10,3,9:48","3,10,5,5:45","7,10,7,9:33","3,1,7,3:31","4,6,10,4:58","11,11,8,8:35","9,10,9,13:46","6,13,5,11:84","11,7,3,7:57","11,4,12,6:53","8,1,4,5:38","10,7,8,2:51","7,8,13,13:57","5,6,12,6:59","6,11,8,8:107"],"nam":["5,7,3,2,9:115","2,3,1,3,8:121","8,7,9,9,2:130","5,4,4,5,6:74","9,7,9,9,5:160","3,8,1,8,4:143","6,3,5,5,9:139","8,7,1,8,4:109","3,7,5,1,1:109","5,9,6,6,2:91","8,9,3,3,7:99","5,2,6,5,5:182","1,7,5,9,9:188","4,3,3,8,6:174","8,7,8,8,7:191","10,1,8,1,8:120","2,8,3,9,5:227","5,4,6,5,5:255","1,5,2,5,7:222","2,5,9,7,4:169","11,4,3,2,13:164","7,10,6,5,4:230","1,9,4,10,7:287","10,5,10,3,12:271","3,2,10,4,7:268","7,2,7,8,4:173","13,1,13,11,5:331","11,4,10,4,10:390","10,8,7,12,4:294","8,11,13,3,9:356"]};
function level(m, i) { const [a, t] = DATA[m][i].split(':'); return state(a.split(',').map(Number), +t); }
const state = (nums, tgt) => ({ tgt, cards: nums.map((x, k) => ({ v: [x, 1], id: k })), log: [], frac: false, nid: nums.length });
const fmt = (v) => (v[1] === 1 ? String(v[0]) : v[0] + '/' + v[1]);
const cardRects = (s) => { const n = s.cards.length, cw = n >= 5 ? 58 : 70, gap = 10, tot = n * cw + (n - 1) * gap, x0 = (W - tot) / 2; return s.cards.map((c, k) => [x0 + k * (cw + gap), TOP + 140, cw, 92]); };
const opRects = () => OPS.map((o, k) => [W / 2 - 2 * 72 + k * 72 + 6, TOP + 262, 60, 54]);
const inR = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
puzzle({ tl: [45, 60, 75], /* [w21] giây chuẩn của Thử thách giờ theo chế độ */
  W, H, modes: [['c24', 'Ra 24', 'Make 24'], ['muc', 'Số đích', 'Target'], ['nam', '5 lá', '5 cards']], count: () => N,
  level,
  down(x, y, s, ui) { const cr = cardRects(s); for (let k = 0; k < cr.length; k++) if (inR(x, y, cr[k])) { if (ui.a != null && ui.op && ui.a !== k) { const m = [ui.a, ui.op, k]; ui.a = null; ui.op = null; return m; } ui.a = ui.a === k ? null : k; ui.op = null; Hub.sound.tone(520, 0.03, 'sine', 0.06); return null; }
    const orr = opRects(); for (let k = 0; k < 4; k++) if (inR(x, y, orr[k])) { if (ui.a != null) { ui.op = OPS[k]; Hub.sound.tone(660, 0.03, 'sine', 0.06); } return null; }
    ui.a = null; ui.op = null; return null; },
  key(c, s, ui, go) { const d = /^(Digit|Numpad)([1-5])$/.exec(c); if (d) { const k = +d[2] - 1; if (k >= s.cards.length) return; if (ui.a != null && ui.op && ui.a !== k) { const m = [ui.a, ui.op, k]; ui.a = null; ui.op = null; go(m); } else { ui.a = k; ui.op = null; } return; }
    const o = { Equal: '+', NumpadAdd: '+', Minus: '−', NumpadSubtract: '−', KeyX: '×', NumpadMultiply: '×', Slash: '÷', NumpadDivide: '÷' }[c]; if (o && ui.a != null) ui.op = o; if (c === 'Escape') { ui.a = null; ui.op = null; } },
  apply(s, [a, o, b], ui) { const A = s.cards[a], B = s.cards[b]; if (!A || !B) return null; const v = op(A.v, o, B.v); if (!v) { Hub.toast(T('Không chia cho 0 được', 'Cannot divide by 0')); return null; }
    if (v[1] !== 1) s.frac = true; s.log.push(fmt(A.v) + ' ' + o + ' ' + fmt(B.v) + ' = ' + fmt(v)); const nc = { v, id: s.nid++ }; s.cards = s.cards.filter((_, k) => k !== a && k !== b); s.cards.splice(Math.min(b, s.cards.length), 0, nc); ui.pop = nc.id; ui.pt = ui.t;
    Hub.sound.tone(s.cards.length === 1 ? (v[0] === s.tgt && v[1] === 1 ? 880 : 200) : 600, 0.07, 'triangle', 0.08); return s; },
  solve(s) { // gợi ý: tìm kiếm vét cạn trên các lá còn lại, trả về phép tính đầu tiên của một lời giải
    const ok = (vs) => vs.length === 1 ? vs[0][0] === s.tgt && vs[0][1] === 1 : (() => { for (let a = 0; a < vs.length; a++) for (let b = 0; b < vs.length; b++) if (a !== b) for (const o of OPS) { const v = op(vs[a], o, vs[b]); if (!v) continue; if (ok(vs.filter((_, k) => k !== a && k !== b).concat([v]))) return true; } return false; })();
    const vs = s.cards.map((c) => c.v); if (vs.length < 2) return null;
    for (let a = 0; a < vs.length; a++) for (let b = 0; b < vs.length; b++) if (a !== b) for (const o of OPS) { const v = op(vs[a], o, vs[b]); if (v && ok(vs.filter((_, k) => k !== a && k !== b).concat([v]))) return [a, o, b]; }
    return null; },
  solved: (s) => s.cards.length === 1 && s.cards[0].v[0] === s.tgt && s.cards[0].v[1] === 1,
  onSolve(mode, i, moves, s) { if (s.frac) Hub.unlock('frac'); if (mode === 'nam' && i >= 19) Hub.unlock('genius'); },
  hint: (s) => (s.cards.length === 1 && !(s.cards[0].v[0] === s.tgt && s.cards[0].v[1] === 1) ? T('Chưa đúng – bấm ↶ Đi lại để thử cách khác', 'Not quite – press ↶ Undo and try another way') : ''),
  draw(ctx, s, ui) {
    text(ctx, T('Số đích', 'Target'), W / 2, TOP + 26, 13, '#8a83a8', 'center', 800);
    const done = s.cards.length === 1 && s.cards[0].v[0] === s.tgt && s.cards[0].v[1] === 1, tg = ctx.createLinearGradient(0, TOP + 40, 0, TOP + 112); tg.addColorStop(0, done ? '#4fc98a' : '#8a76e0'); tg.addColorStop(1, done ? '#2f9e66' : '#5b45c9');
    ctx.save(); ctx.shadowColor = done ? 'rgba(47,158,102,.45)' : 'rgba(91,69,201,.4)'; ctx.shadowBlur = 18 + Math.sin(ui.t * 3) * 4; ctx.shadowOffsetY = 6; ctx.fillStyle = tg; ctx.beginPath(); ctx.roundRect(W / 2 - 62, TOP + 40, 124, 72, 20); ctx.fill(); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.roundRect(W / 2 - 56, TOP + 44, 112, 26, 14); ctx.fill(); text(ctx, String(s.tgt), W / 2, TOP + 78, 44, '#fff', 'center', 900);
    const cr = cardRects(s); s.cards.forEach((c, k) => { const [x, y, w, h] = cr[k], sel = ui.a === k, pop = ui.pop === c.id ? Math.max(0, 1 - (ui.t - ui.pt) * 4) : 0, lift = sel ? 6 : 0;
      ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.roundRect(x + 2, y + 6, w, h, 14); ctx.fill();
      ctx.fillStyle = sel ? '#fff2c9' : '#fff'; ctx.strokeStyle = sel ? '#f2c14e' : '#d8cdef'; ctx.lineWidth = sel ? 4 : 2; ctx.beginPath(); ctx.roundRect(x - pop * 4, y - lift - pop * 4, w + pop * 8, h + pop * 8, 14); ctx.fill(); ctx.stroke();
      const f = fmt(c.v); text(ctx, f, x + w / 2, y + h / 2 - lift + 2, f.length > 4 ? 18 : f.length > 2 ? 24 : 34, c.v[1] !== 1 ? '#e8536f' : '#352d5c', 'center', 900); });
    opRects().forEach((r, k) => { const on = ui.op === OPS[k], en = ui.a != null; if (en && !on) { ctx.fillStyle = 'rgba(108,88,191,.18)'; ctx.beginPath(); ctx.roundRect(r[0], r[1] + 3, r[2], r[3], 14); ctx.fill(); } ctx.fillStyle = on ? '#6c58bf' : en ? '#ece6fb' : '#f3f0f8'; ctx.beginPath(); ctx.roundRect(r[0], r[1], r[2], r[3], 14); ctx.fill(); text(ctx, OPS[k], r[0] + r[2] / 2, r[1] + r[3] / 2 + 2, 28, on ? '#fff' : en ? '#6c58bf' : '#c3bcd8', 'center', 900); });
    text(ctx, ui.a == null ? T('Chọn một lá số', 'Pick a number card') : !ui.op ? T('Chọn phép tính', 'Pick an operation') : T('Chọn lá số thứ hai', 'Pick the second card'), W / 2, TOP + 340, 13, '#655e85', 'center', 800);
    s.log.forEach((l, k) => text(ctx, l, W / 2, TOP + 372 + k * 22, 15, '#8a83a8', 'center', 800));
    text(ctx, T('Dùng hết mọi lá, mỗi lá đúng một lần', 'Use every card exactly once'), W / 2, TOP + 372 + Math.max(4, s.log.length) * 22 + 8, 11, '#a79fc0', 'center', 700);
  }
});
