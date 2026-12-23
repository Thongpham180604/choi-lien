// Tám Điên – đánh bài cùng chất hoặc cùng số với lá trên cùng. Lá 8 là lá "điên": đánh lúc nào cũng được và đổi chất tùy ý. Ai hết bài trước thắng.
import { boardGame, Hub, T, text } from './board.js';
import { button, inRect } from './grid.js';
import { baked } from './kit.js';
let FELT = null; // mặt bàn nỉ có vân, quầng đèn giữa bàn, viền gỗ – vẽ sẵn một lần
const W = 360, H = 560, CW = 48, CH = 68, SU = ['♠', '♥', '♦', '♣'], RK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const rank = (c) => c % 13, suit = (c) => (c / 13) | 0, red = (s) => s === 1 || s === 2;
const HY = H - CH - 70, DRAW = [W / 2 - 90, 230, CW, CH], PILE = [W / 2 + 20, 230, CW, CH];
function shuffled() { const d = [...Array(52).keys()]; for (let i = 51; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; }
const ok = (s, c) => rank(c) === 7 || suit(c) === s.suit || rank(c) === rank(s.top);
function moves(s) { const h = s.hands[s.p - 1], o = []; h.forEach((c, i) => { if (!ok(s, c)) return; if (rank(c) === 7) for (let k = 0; k < 4; k++) o.push(['p', i, k]); else o.push(['p', i]); }); if (!o.length) o.push(s.deck.length ? ['d'] : ['x']); return o; }
function play(s, m) { const n = { ...s, hands: [s.hands[0].slice(), s.hands[1].slice()], deck: s.deck.slice(), lack: s.lack.map((x) => x.slice()) }, h = n.hands[s.p - 1];
  if (m[0] === 'd') { h.push(n.deck.pop()); n.lack[s.p - 1][s.suit] = true; n.act = 'd'; return n; }
  if (m[0] === 'x') { n.p = 3 - s.p; n.act = 'x'; n.n++; return n; }
  const c = h.splice(m[1], 1)[0]; n.top = c; n.suit = rank(c) === 7 ? m[2] : suit(c); n.p = 3 - s.p; n.act = 'p'; n.n++; n.lack[s.p - 1] = [false, false, false, false]; return n; }
function aiMove(s, lv, cb) { const ms = moves(s); if (ms[0][0] !== 'p') return cb(ms[0]); const h = s.hands[s.p - 1], cnt = [0, 0, 0, 0]; h.forEach((c) => { if (rank(c) !== 7) cnt[suit(c)]++; }); const opLack = s.lack[2 - s.p];
  let best = null, bv = -1e9; for (const m of ms) { const c = h[m[1]]; let v = Math.random() * (lv === 'hard' ? 0.5 : 6);
    if (rank(c) === 7) { v -= lv === 'hard' ? 8 - (h.length <= 2 ? 10 : 0) : 2; v += cnt[m[2]] * 2 + (opLack[m[2]] ? 4 : 0); }
    else { v += cnt[suit(c)] * (lv === 'hard' ? 1.5 : 0.3) + (lv === 'hard' && opLack[suit(c)] ? 3 : 0) + rank(c) * 0.05; }
    if (v > bv) { bv = v; best = m; } }
  cb(best); }
function card(ctx, x, y, c, o = {}) { ctx.save(); ctx.translate(x, y); if (o.lift) ctx.translate(0, -o.lift);
  ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.roundRect(1, 3, CW, CH, 7); ctx.fill();
  if (c == null) { const bg = ctx.createLinearGradient(0, 0, CW, CH); bg.addColorStop(0, '#8b78d8'); bg.addColorStop(1, '#5b48b0'); ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(0, 0, CW, CH, 7); ctx.fill(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; for (let k = -CH; k < CW; k += 6) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + CH, CH); ctx.stroke(); } ctx.strokeStyle = '#a99be0'; ctx.lineWidth = 2; ctx.strokeRect(5, 5, CW - 10, CH - 10); ctx.fillStyle = '#a99be0'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✦', CW / 2, CH / 2 + 6); ctx.restore(); return; }
  ctx.fillStyle = o.dim ? '#ddd8e6' : '#fffdf9'; ctx.beginPath(); ctx.roundRect(0, 0, CW, CH, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(3, 2, CW - 6, 2); if (o.ring) { ctx.strokeStyle = o.ring; ctx.lineWidth = 3; ctx.stroke(); }
  const col = red(suit(c)) ? '#e8536f' : '#352d5c'; ctx.fillStyle = col; ctx.font = '800 15px system-ui'; ctx.textAlign = 'left'; ctx.fillText(RK[rank(c)], 5, 17); ctx.font = '14px system-ui'; ctx.fillText(SU[suit(c)], 5, 32);
  ctx.font = '26px system-ui'; ctx.textAlign = 'center'; ctx.fillText(rank(c) === 7 ? '★' : SU[suit(c)], CW / 2 + 6, CH - 14); ctx.restore(); }
const handPos = (n, i) => { const sp = Math.min(CW + 4, (W - 30 - CW) / Math.max(1, n - 1)), w = sp * (n - 1) + CW; return W / 2 - w / 2 + i * sp; };
boardGame({ loupe: 28, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove, canUndo: false, ai: { easy: [0, 0], hard: [0, 0] },
  names: (p, mode) => (mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init() { const d = shuffled(), hands = [d.splice(0, 7), d.splice(0, 7)]; let top = d.pop(); while (rank(top) === 7) { d.unshift(top); top = d.pop(); } return { deck: d, hands, top, suit: suit(top), p: 1, n: 0, act: '', lack: [[false, false, false, false], [false, false, false, false]] }; },
  turn: (s) => s.p, moves, play,
  winner: (s) => (!s.hands[0].length ? 1 : !s.hands[1].length ? 2 : s.n > 400 ? 3 : 0),
  score: (s) => [s.hands[0].length, s.hands[1].length],
  extra: (s) => T('Chất: ', 'Suit: ') + SU[s.suit],
  click(x, y, s, ui) {
    if (ui.mode === 'duo' && !ui.net && ui.cover !== s.p) { ui.cover = s.p; ui.sel = null; return null; }
    if (ui.sel != null) { for (let k = 0; k < 4; k++) if (inRect(x, y, [W / 2 - 140 + k * 72, HY - 80, 64, 50])) { const m = ['p', ui.sel, k]; ui.sel = null; return m; } ui.sel = null; }
    if (inRect(x, y, DRAW)) { const ms = moves(s); return ms[0][0] === 'p' ? (Hub.toast(T('Bạn vẫn còn lá đánh được', 'You still have a playable card')), null) : ms[0]; }
    const h = s.hands[s.p - 1]; for (let i = h.length - 1; i >= 0; i--) if (inRect(x, y, [handPos(h.length, i), HY - 10, CW, CH + 10])) { if (!ok(s, h[i])) return ['bad']; if (rank(h[i]) === 7) { ui.sel = i; return null; } return ['p', i]; }
    return null; },
  key(c, s, ui, go) { if (c === 'KeyD' || c === 'Space') { const ms = moves(s); if (ms[0][0] !== 'p') go(ms[0]); } },
  onMove(m, a, b, ui, P, by) { if (m[0] === 'p') { Hub.sound.tone(rank(b.top) === 7 ? 880 : 520, 0.07, 'triangle', 0.1); P.burst(PILE[0] + CW / 2, PILE[1] + CH / 2, rank(b.top) === 7 ? '#f2c14e' : '#c9bfe0', rank(b.top) === 7 ? 18 : 6, 110, 100); if (rank(b.top) === 7 && (ui.mode === 'duo' || by === 1)) { ui.crazy = (ui.crazy || 0) + 1; if (ui.crazy >= 3) Hub.unlock('crazy'); } } else Hub.sound.tone(330, 0.05, 'sine', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.hands[1].length >= 8) Hub.unlock('crush'); } },
  draw(ctx, s, ui) {
    if (!FELT) FELT = baked(W, H, (c) => { const g = c.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, Math.max(W, H) * 0.7); g.addColorStop(0, '#4aa286'); g.addColorStop(0.7, '#357c66'); g.addColorStop(1, '#245a4a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.globalAlpha = 0.06; c.fillStyle = '#000'; for (let i = 0; i < 1500; i++) c.fillRect((i * 7919) % W, (i * 104729) % H, 1, 1); c.fillStyle = '#fff'; for (let i = 0; i < 900; i++) c.fillRect((i * 3571) % W, (i * 6007) % H, 1, 1); c.globalAlpha = 1;
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.46, H * 0.22, 0, 0, 7); c.stroke(); c.setLineDash([]);
      c.strokeStyle = '#6a4a2a'; c.lineWidth = 8; c.strokeRect(0, 0, W, H); c.strokeStyle = 'rgba(255,220,170,.25)'; c.lineWidth = 1.5; c.strokeRect(4, 4, W - 8, H - 8); }); FELT(ctx);
    const duo = ui.mode === 'duo', viewer = ui.net || (duo ? s.p : 1), other = 3 - viewer, hidden = duo && !ui.net && ui.cover !== s.p; // [w22] online: luôn chỉ thấy bài/quân của mình
    const oh = s.hands[other - 1]; oh.forEach((c, i) => card(ctx, handPos(oh.length, i), 30, null));
    text(ctx, (ui.net ? T('Đối thủ', 'Opponent') : duo ? T('Người ', 'Player ') + other : T('Máy', 'CPU')) + ' · ' + oh.length + T(' lá', ' cards'), W / 2, 22, 12, '#fff', 'center', 800);
    if (s.deck.length) { card(ctx, DRAW[0] + 3, DRAW[1] + 3, null); card(ctx, DRAW[0], DRAW[1], null); } text(ctx, T('Rút (', 'Draw (') + s.deck.length + ')', DRAW[0] + CW / 2, DRAW[1] + CH + 18, 11, '#fff', 'center', 800);
    card(ctx, PILE[0], PILE[1], s.top);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(PILE[0] + CW + 30, PILE[1] + CH / 2, 20, 0, 7); ctx.fill(); text(ctx, SU[s.suit], PILE[0] + CW + 30, PILE[1] + CH / 2 + 8, 22, red(s.suit) ? '#e8536f' : '#352d5c', 'center', 900);
    const h = s.hands[viewer - 1], human = duo || s.p === 1, canPlay = moves(s)[0][0] === 'p';
    if (hidden) { ctx.fillStyle = 'rgba(53,45,92,.85)'; ctx.fillRect(0, HY - 100, W, H - HY + 100); text(ctx, T('Đưa máy cho Người ', 'Pass to Player ') + s.p, W / 2, HY - 30, 20, '#fff', 'center', 900); text(ctx, T('Chạm để xem bài của bạn', 'Tap to see your hand'), W / 2, HY, 13, '#c9b8ff', 'center', 700); return; }
    h.forEach((c, i) => card(ctx, handPos(h.length, i), HY, c, { dim: s.p === viewer && !ok(s, c), lift: s.p === viewer && ok(s, c) && human ? 8 : 0, ring: ui.sel === i ? '#f2c14e' : null }));
    text(ctx, (duo && !ui.net ? T('Người ', 'Player ') + viewer : T('Bài của bạn', 'Your hand')) + ' · ' + h.length + T(' lá', ' cards'), W / 2, H - 14, 12, '#fff', 'center', 800);
    if (human && s.p === viewer && !canPlay) text(ctx, s.deck.length ? T('Không có lá hợp lệ – chạm bộ bài để rút', 'No playable card – tap the deck to draw') : T('Hết bài để rút – chạm bộ bài để bỏ lượt', 'Deck empty – tap it to pass'), W / 2, HY - 24, 13, '#fff6b0', 'center', 800);
    if (ui.sel != null) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, HY - 110, W, 90); text(ctx, T('Chọn chất mới cho lá 8', 'Pick the new suit'), W / 2, HY - 92, 13, '#fff', 'center', 800); for (let k = 0; k < 4; k++) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(W / 2 - 140 + k * 72, HY - 80, 64, 50, 12); ctx.fill(); text(ctx, SU[k], W / 2 - 108 + k * 72, HY - 44, 28, red(k) ? '#e8536f' : '#352d5c', 'center', 900); } }
  }
});
