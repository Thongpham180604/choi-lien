// Xếp Gạch Rơi – phần trình duyệt: phiên chơi, bố cục, vẽ, điều khiển (bàn phím, nút cảm ứng, cử chỉ, tay cầm).
import { W, H, HID, ROWS, SHAPES, cells, dropDistance, Game, Controller, MODES, aiPlan, aiStep, CPU, rng, fmtTime, gravity, G20 } from './logic.js';
import { MISSIONS, missionCfg, goalVal } from './missions.js';
import { Renderer, Fx, sprite, drawStack, drawBoardBg, panelBox, mini, col, FONT, rr } from './render.js';
import { initLobby, openLobby, closeLobby, lobbyOpen, lobbyBack, GROUP_OF, modeName } from './ui.js';
import { Net2P } from './net2p.js';

const Hub = window.Hub;
// ngôn ngữ đọc một lần (Hub.t đọc localStorage mỗi lần gọi), cập nhật khi đổi cài đặt
let EN = Hub.lang() === 'en';
const T = (vi, en) => (EN && en != null ? en : vi);
const app = document.getElementById('app'), cv = document.getElementById('cv'), padEl = document.getElementById('pad'), menuBtn = document.getElementById('bMenu');
const R = new Renderer(cv);
// đọc cài đặt hệ thống một lần (matchMedia/localStorage mỗi khung rất tốn) – cập nhật khi cổng báo đổi cài đặt
let RM = Hub.reducedMotion, CBM = !!Hub.settings.colorblind;
function readSys() { EN = Hub.lang() === 'en'; RM = Hub.reducedMotion; CBM = !!Hub.settings.colorblind; }
const fmtNum = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, EN ? ',' : '.');

// ---------- cài đặt người chơi (lưu lại, có giá trị mặc định cho bản lưu cũ) ----------
const DEF = { das: 150, arr: 33, sdf: 20, r180: false, ghost: true, grid: true, shake: true, smooth: true, touch: 'both', btn: 1, swap: false, haptic: true };
export const cfg = Object.assign({}, DEF, Hub.get('cfg', {}) || {});
export function saveCfg() { Hub.set('cfg', cfg); applyCfg(); }
function applyCfg() { if (S) { for (const p of S.players) if (p.ctl) { p.ctl.das = cfg.das / 1000; p.ctl.arr = cfg.arr / 1000; p.g.cfg.sdf = cfg.sdf >= 99 ? Infinity : cfg.sdf; p.g.cfg.allow180 = cfg.r180 || p.g.cfg.allow180Force; } } bgDirty = true; layout(true); }

// ---------- phím ----------
const KEYS1 = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'soft', Space: 'hard', ArrowUp: 'cw', KeyX: 'cw', KeyZ: 'ccw', ControlLeft: 'ccw', ControlRight: 'ccw', KeyA: 'r180', KeyC: 'hold', ShiftLeft: 'hold', ShiftRight: 'hold', Numpad4: 'left', Numpad6: 'right', Numpad2: 'soft', Numpad8: 'hard', Numpad7: 'ccw', Numpad9: 'cw', Numpad5: 'hold' };
const KEYS_P1 = { KeyA: 'left', KeyD: 'right', KeyS: 'soft', KeyW: 'hard', KeyQ: 'ccw', KeyE: 'cw', KeyF: 'hold', ShiftLeft: 'hold', Digit2: 'r180' };
const KEYS_P2 = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'soft', Enter: 'hard', NumpadEnter: 'hard', ArrowUp: 'cw', Slash: 'ccw', Period: 'hold', ShiftRight: 'hold', Numpad0: 'hard', Numpad1: 'ccw', Numpad2: 'soft' };

// ---------- phiên chơi ----------
let S = null, bgDirty = true;
function mkPlayer(g, o = {}) {
  const p = { g, fx: new Fx(), v: { game: g }, vis: { x: 0, y: 0, n: -1 }, keys: o.keys || KEYS1, name: o.name || '', cpu: null, ctl: null, idx: o.idx || 0 };
  if (o.cpu != null) { const lv = CPU[o.cpu]; p.cpu = { lv, idx: o.cpu, t: 1.2, plan: null, n: -1, rand: rng((Math.random() * 1e9) | 0), think: 0.58 / lv.pps, step: 0.42 / lv.pps / 5 }; }
  else p.ctl = new Controller(g, { das: cfg.das / 1000, arr: cfg.arr / 1000, clock: () => performance.now() / 1000 });
  return p;
}
function gameCfg(mode, extra) { return Object.assign({}, MODES[mode], { sdf: cfg.sdf >= 99 ? Infinity : cfg.sdf, allow180: cfg.r180 }, extra || {}); }
export function start(spec) {
  closeLobby();
  for (const p of (S ? S.players : [])) if (p.ctl) p.ctl.releaseAll();
  gestures.clear();
  const players = [];
  let title = modeName(spec);
  if (spec.mode === 'mission') {
    const m = MISSIONS[spec.mi];
    const c = missionCfg(m, (Math.random() * 1e9) >>> 0); c.sdf = cfg.sdf >= 99 ? Infinity : cfg.sdf; c.allow180 = cfg.r180;
    players.push(mkPlayer(new Game(c)));
  } else if (spec.mode === 'online') {
    // 🌐 mỗi bên tự chạy bàn của mình (cùng hạt giống → cùng thứ tự khối); bàn đối thủ là bản sao nhận qua mạng
    const a = new Game(gameCfg('vs', { seed: spec.seed })), b = new Game(gameCfg('vs', { seed: spec.seed }));
    players.push(mkPlayer(a, { name: net.myName }));
    const r = mkPlayer(b, { name: net.peerName, idx: 1 }); r.ctl = null; r.remote = true; players.push(r);
    title = T('Đấu online', 'Online battle');
  } else if (spec.mode === 'vs' || spec.mode === 'vs2') {
    const seed = (Math.random() * 4294967296) >>> 0;
    const a = new Game(gameCfg('vs', { seed })), b = new Game(gameCfg('vs', { seed }));
    if (spec.mode === 'vs') { players.push(mkPlayer(a, { name: T('Bạn', 'You') })); players.push(mkPlayer(b, { cpu: spec.cpu, name: T('Máy', 'CPU') + ' ' + (spec.cpu + 1), idx: 1 })); }
    else { players.push(mkPlayer(a, { keys: KEYS_P1, name: T('Người 1', 'Player 1') })); players.push(mkPlayer(b, { keys: KEYS_P2, name: T('Người 2', 'Player 2'), idx: 1 })); }
  } else {
    const extra = {};
    if (spec.mode === 'daily') extra.seed = Hub.daily.seed;
    players.push(mkPlayer(new Game(gameCfg(spec.mode, extra))));
  }
  const hint = spec.mode === 'mission' ? T(MISSIONS[spec.mi].dvi, MISSIONS[spec.mi].den) : spec.mode === 'vs2' ? T('Người 1: A D S W Q E F · Người 2: ← → ↓ Enter ↑ / .', 'P1: A D S W Q E F · P2: ← → ↓ Enter ↑ / .') : '';
  S = { best: Hub.best(spec.mode), spec, players, title, hint, hintT: hint ? 6 : 0, count: spec.mode === 'online' ? 2.2 : 1.3, ended: false, endT: 0, shown: false, two: spec.mode === 'vs2', vs: spec.mode === 'vs' || spec.mode === 'vs2' || spec.mode === 'online', online: spec.mode === 'online', time0: performance.now(), evq: [], sentDead: false, ver: -1, res: null };
  for (const p of players) { if (p.ctl) p.ctl.frozen = true; }
  app.classList.add('playing');
  bgDirty = true; layout(true);
  Hub.started();
  Hub.music.stop(); Hub.music.start(96 + players[0].g.level * 3);
  sfx('count');
}
function restart() { if (!S) return; if (S.online) { toMenu(); return; } start(S.spec); }
export function toMenu() {
  if (net.active) net.leave(true);
  if (S) for (const p of S.players) if (p.ctl) p.ctl.releaseAll();
  S = null; Hub.music.stop(); app.classList.remove('playing'); layout(true); openLobby();
}

// ---------- âm thanh ----------
let lastMoveSnd = 0;
function tone(f, d, type, v) { Hub.sound.tone(f, d, type, v); }
function sfx(k, n) {
  const now = performance.now();
  switch (k) {
    case 'move': if (now - lastMoveSnd < 45) return; lastMoveSnd = now; tone(520, 0.03, 'triangle', 0.05); break;
    case 'rot': tone(660, 0.045, 'triangle', 0.07); break;
    case 'spin': tone(880, 0.06, 'square', 0.08); tone(1320, 0.08, 'triangle', 0.06); break;
    case 'lock': tone(150, 0.06, 'sine', 0.12); break;
    case 'hard': tone(110, 0.09, 'sine', 0.2); tone(70, 0.12, 'triangle', 0.12); break;
    case 'hold': tone(440, 0.05, 'triangle', 0.08); tone(587, 0.06, 'triangle', 0.06); break;
    case 'clear': [523, 659, 784, 1047].slice(0, n).forEach((f, i) => setTimeout(() => tone(f, 0.09, 'square', 0.09), i * 45)); break;
    case 'quad': Hub.sound.play('bonus'); break;
    case 'tspin': [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.1, 'triangle', 0.1), i * 55)); break;
    case 'pc': Hub.sound.play('record'); break;
    case 'level': [523, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.1), i * 70)); break;
    case 'garbage': tone(90, 0.15, 'sawtooth', 0.1); break;
    case 'warn': tone(300, 0.08, 'square', 0.06); break;
    case 'count': tone(660, 0.08, 'square', 0.07); break;
    case 'go': tone(990, 0.16, 'square', 0.08); break;
    case 'fail': tone(180, 0.1, 'square', 0.05); break;
  }
}
function buzz(ms) { if (cfg.haptic) Hub.vibrate(ms); }

// ---------- vòng cập nhật ----------
function update(dt) {
  pollGamepad();
  if (!S) return;
  if (S.online && net.hold && !S.ended) return; // bên kia tạm dừng / mất kết nối: cả hai cùng đứng
  for (const p of S.players) p.fx.update(dt);
  if (S.hintT > 0 && S.count <= 0) { S.hintT -= dt; if (S.players[0].g.pieces > 0 && S.hintT > 1.5) S.hintT = 1.5; }
  if (S.ended) { S.endT -= dt; if (S.endT <= 0 && !S.shown) { S.shown = true; showResult(); } return; }
  if (S.count > 0) {
    const before = S.count; S.count -= dt;
    if (before > 0.65 && S.count <= 0.65) sfx('go');
    for (const p of S.players) if (p.ctl) p.ctl.update(dt);
    if (S.count <= 0) for (const p of S.players) { if (p.ctl) { p.ctl.frozen = false; p.g.applyBuffer(); } }
    return;
  }
  for (const p of S.players) {
    if (p.cpu) cpuStep(p, dt);
    else if (p.ctl) p.ctl.update(dt);
  }
  for (const p of S.players) drain(p);
  if (S.online) { onlineStep(); return; }
  if (S.vs) {
    const [a, b] = S.players;
    if (a.g.outbox) { b.g.receive(a.g.outbox); a.g.outbox = 0; }
    if (b.g.outbox) { a.g.receive(b.g.outbox); b.g.outbox = 0; }
    if (a.g.over || b.g.over) end();
  } else if (S.players[0].g.over) end();
}
function cpuStep(p, dt) {
  const c = p.cpu, g = p.g;
  g.tick(dt, false);
  if (!g.active) return;
  c.t -= dt; if (c.t > 0) return;
  if (!c.plan || c.n !== g.spawnN) { c.plan = aiPlan(g, { mistake: c.lv.mistake, rand: c.rand, greedy: c.idx < 2 }); c.n = g.spawnN; }
  const done = aiStep(g, c.plan);
  c.t = done ? c.think * (0.8 + c.rand() * 0.4) : c.step;
  if (done) c.plan = null;
}
function end() {
  if (S.ended) return;
  S.ended = true; S.endT = 0.9;
  for (const p of S.players) if (p.ctl) p.ctl.releaseAll();
  Hub.music.stop();
}

// ---------- sự kiện ván chơi → hiệu ứng, âm thanh, thành tích ----------
const SPIN_W = () => [null, T('ĐƠN', 'SINGLE'), T('ĐÔI', 'DOUBLE'), T('BA', 'TRIPLE')];
function words() {
  return { 1: T('1 HÀNG', 'SINGLE'), 2: T('2 HÀNG', 'DOUBLE'), 3: T('3 HÀNG', 'TRIPLE'), 4: T('BỐN HÀNG!', 'QUAD!') };
}
function pop(p, text, o = {}) { p.fx.pops.push({ text, sub: o.sub || '', t: 0, life: o.life || 1.15, color: o.color || '#fff', big: !!o.big, row: p.fx.pops.length }); if (p.fx.pops.length > 3) p.fx.pops.shift(); }
function drain(p) {
  const g = p.g, ev = g.events, fx = p.fx, human = !p.cpu && !p.remote, motion = !RM;
  const share = S.online && p === S.players[0];
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (share) shareEv(e);
    switch (e.type) {
      case 'move': if (human) sfx('move'); break;
      case 'rotate': if (human) sfx(e.spin ? 'spin' : 'rot'); break;
      case 'hard':
        if (e.d > 0 && motion) fx.trail = { cells: cells(e.to), k: e.to.k, d: e.d, t: 0 };
        if (human) { sfx('hard'); buzz(10); }
        if (cfg.shake && motion) fx.shake = Math.max(fx.shake, Math.min(3, 1 + e.d * 0.12));
        break;
      case 'hold': if (human) sfx('hold'); break;
      case 'holdfail': if (human) sfx('fail'); break;
      case 'lock': onLock(p, e); break;
      case 'level': pop(p, T('CẤP ', 'LEVEL ') + e.level, { color: '#9fe8ff' }); if (human) { sfx('level'); if (!S.vs) { Hub.music.stop(); Hub.music.start(96 + Math.min(20, e.level) * 3); } } if (e.level >= 10 && human) Hub.unlock('lv10'); if (gravity(e.level) <= G20 && human && !S.spec.mode.startsWith('mission')) Hub.unlock('g20'); break;
      case 'garbage': fx.bump = Math.min(1, fx.bump + 0.35 + e.n * 0.1); if (human) { sfx('garbage'); buzz(15); } break;
      case 'incoming': if (human) sfx('warn'); break;
      case 'zenclear': pop(p, T('LÀM MỚI BÀN', 'BOARD RESET'), { color: '#c9b6ff' }); break;
    }
  }
  ev.length = 0;
}
function onLock(p, e) {
  const fx = p.fx, human = !p.cpu && !p.remote, motion = !RM, g = p.g;
  fx.lockFlash = { cells: e.cells, k: e.k, t: 0 };
  if (!e.lines) {
    if (human) sfx('lock');
    if (e.spin) pop(p, (e.spin === 'mini' ? 'MINI ' : '') + 'T-SPIN', { color: '#d4a8ff' });
    return;
  }
  // xóa hàng: lóe sáng + mảnh vỡ + hàng trên trượt xuống (không dừng ván)
  fx.flash.push({ rows: e.rows, cellsRow: e.rowCells, t: 0 });
  if (motion) {
    const bands = []; const n = e.rows.length;
    for (let i = 0; i <= n; i++) { const top = i === 0 ? HID - 2 - n : e.rows[i - 1] + 1, bot = i === n ? ROWS - 1 : e.rows[i] - 1; if (bot >= top) bands.push([top + (n - i), bot + (n - i), n - i]); }
    fx.collapse = { bands, t: 0, d: 0.16 };
    const c = p.v.c || 20;
    for (let r = 0; r < n; r++) for (let x = 0; x < W; x++) { const k = e.rowCells[r][x] || 'G'; for (let j = 0; j < 2; j++) fx.part(x + 0.5, e.rows[r] - HID + 0.5, (Math.random() - 0.5) * 14 + (x - 4.5) * 0.9, -4 - Math.random() * 9, 0.45 + Math.random() * 0.4, col(k, CBM)[j], 0.18 + Math.random() * 0.16); }
    void c;
  }
  if (cfg.shake && motion) fx.shake = Math.max(fx.shake, e.lines * 1.4 + (e.spin ? 2 : 0));
  const W2 = words(), plain = e.lines < 4 && !e.spin;
  const subs = [];
  if (e.b2b) subs.push(T('NỐI TIẾP ×', 'B2B ×') + e.b2bCount);
  if (e.combo > 0 && !(plain && e.lines === 1)) subs.push(T('CHUỖI ', 'COMBO ') + e.combo);
  if (e.spin) pop(p, (e.spin === 'mini' ? 'MINI T-SPIN ' : 'T-SPIN ') + SPIN_W()[Math.min(3, e.lines)], { sub: subs.join(' · '), color: '#e0b3ff', big: true });
  else if (e.lines >= 2) pop(p, W2[e.lines], { sub: subs.join(' · '), color: e.lines === 4 ? '#ffd84d' : '#ffffff', big: e.lines === 4 });
  else if (e.combo >= 2) pop(p, T('CHUỖI ', 'COMBO ') + e.combo, { color: '#ffd9a0' });
  if (e.pc) pop(p, T('SẠCH BÀN!', 'ALL CLEAR!'), { color: '#7dfcc6', big: true, life: 1.6 });
  if (e.attack > 0 && S && S.vs) pop(p, '+' + e.attack + T(' rác', ' sent'), { color: '#ff9db0', life: 0.9 });
  if (!human) return;
  if (e.pc) sfx('pc'); else if (e.spin) sfx('tspin'); else if (e.lines === 4) sfx('quad'); else sfx('clear', e.lines);
  buzz(e.lines * 12 + (e.spin ? 20 : 0));
  // thành tích
  Hub.unlock('first');
  if (e.lines === 4) Hub.unlock('four');
  if (e.pc) Hub.unlock('clean');
  if (e.spin === 'full' && e.lines >= 2) Hub.unlock('tsd');
  if (e.spin === 'full' && e.lines >= 3) Hub.unlock('tst');
  if (e.b2bCount >= 4) Hub.unlock('b2b4');
  if (e.combo >= 7) Hub.unlock('combo7');
  if (g.lines >= 40) Hub.unlock('l40');
  if (g.score >= 20000 && !S.spec.mode.startsWith('mission')) Hub.unlock('s20k');
  if (g.st.holds >= 10) Hub.unlock('hold');
}

// ---------- kết quả ----------
function stats(g) { return [T('Thời gian', 'Time') + ': ' + fmtTime(g.time), T('Khối/giây', 'Pieces/s') + ': ' + g.pps().toFixed(2)]; }
function showResult() {
  const sp = S.spec, mode = sp.mode, p = S.players[0], g = p.g;
  const tf = (v) => fmtTime(v);
  const pb = Hub.get('pb', {}) || {};
  const notePb = (r) => { if (r && r.best) { pb[mode] = { pps: +g.pps().toFixed(2), apm: +g.apm().toFixed(1), lines: g.lines, time: +g.time.toFixed(2), score: g.score, d: Date.now() }; Hub.set('pb', pb); } };
  if (mode === 'mission') {
    const m = MISSIONS[sp.mi], prog = Hub.get('miss', {}) || {};
    if (g.won) {
      const prev = prog[m.id]; if (!prev || g.pieces < prev) prog[m.id] = g.pieces; Hub.set('miss', prog);
      const nDone = MISSIONS.filter((x) => prog[x.id]).length;
      if (nDone >= 10) Hub.unlock('m10'); if (nDone >= MISSIONS.length) Hub.unlock('mall');
      const nxt = sp.mi + 1 < MISSIONS.length ? sp.mi + 1 : -1;
      Hub.gameOver({ won: true, record: false, title: T('Hoàn thành: ', 'Complete: ') + T(m.vi, m.en), lines: [T('Số khối', 'Pieces') + ': ' + g.pieces + '/' + m.limit, T('Đã xong', 'Done') + ': ' + nDone + '/' + MISSIONS.length], next: nxt >= 0 ? () => start({ mode: 'mission', mi: nxt }) : undefined, nextLabel: T('Nhiệm vụ tiếp', 'Next mission'), againLabel: T('Làm lại', 'Retry') });
    } else {
      Hub.gameOver({ won: false, record: false, title: g.reason === 'pieces' ? T('Hết số khối cho phép', 'Out of pieces') : T('Chưa đạt – thử lại nhé', 'Not yet – try again'), lines: [T(m.dvi, m.den)] });
    }
    return;
  }
  if (S.online) {
    const [a, b] = S.players, res = S.res || {}, won = res.w === net.me;
    Hub.gameOver({ won, record: false, title: res.f ? (res.f === 'me' ? T('Bạn đã rời trận', 'You left the match') : T('Đối thủ bỏ cuộc – bạn thắng!', 'Your rival quit – you win!')) : won ? T('Bạn thắng ', 'You beat ') + b.name + '!' : b.name + T(' thắng', ' wins'),
      lines: [T('Rác gửi · ', 'Sent · ') + a.name + ': ' + a.g.attack, T('Rác gửi · ', 'Sent · ') + b.name + ': ' + b.g.attack, T('Khối/giây · ', 'PPS · ') + a.name + ': ' + a.g.pps().toFixed(2), T('Thời gian', 'Time') + ': ' + fmtTime(a.g.time)],
      againLabel: res.f ? T('Về menu', 'Menu') : net.againLabel });
    return;
  }
  if (S.vs) {
    const [a, b] = S.players, aWon = !a.g.over || (a.g.over && b.g.over && a.g.time > b.g.time);
    if (mode === 'vs2') {
      Hub.gameOver({ won: true, record: false, title: (aWon ? a.name : b.name) + T(' thắng!', ' wins!'), lines: [a.name + ': ' + a.g.attack + T(' rác gửi', ' sent'), b.name + ': ' + b.g.attack + T(' rác gửi', ' sent'), T('Thời gian', 'Time') + ': ' + fmtTime(a.g.time)] });
      return;
    }
    const vs = Hub.get('vs', { w: [0, 0, 0, 0, 0, 0], l: [0, 0, 0, 0, 0, 0] }) || {};
    vs.w = vs.w || [0, 0, 0, 0, 0, 0]; vs.l = vs.l || [0, 0, 0, 0, 0, 0];
    if (aWon) vs.w[sp.cpu]++; else vs.l[sp.cpu]++;
    Hub.set('vs', vs);
    if (aWon && sp.cpu >= 3) Hub.unlock('vs4'); if (aWon && sp.cpu >= 5) Hub.unlock('vs6');
    const nxt = aWon && sp.cpu + 1 < CPU.length ? sp.cpu + 1 : -1;
    Hub.gameOver({ won: aWon, record: false, title: aWon ? T('Bạn thắng máy cấp ', 'You beat CPU level ') + (sp.cpu + 1) + '!' : T('Máy cấp ', 'CPU level ') + (sp.cpu + 1) + T(' thắng', ' wins'),
      lines: [T('Rác gửi', 'Sent') + ': ' + a.g.attack, T('Rác/phút', 'APM') + ': ' + a.g.apm().toFixed(1), T('Khối/giây', 'PPS') + ': ' + a.g.pps().toFixed(2), T('Thắng/thua', 'W/L') + ': ' + vs.w[sp.cpu] + '/' + vs.l[sp.cpu]],
      next: nxt >= 0 ? () => start({ mode: 'vs', cpu: nxt }) : undefined, nextLabel: T('Đấu cấp ', 'Fight level ') + (nxt + 1), againLabel: T('Đấu lại', 'Rematch') });
    return;
  }
  const kind = MODES[mode].kind;
  if (kind === 'sprint' || kind === 'dig') {
    const ok = g.won;
    if (ok && kind === 'sprint' && mode === 'sprint' && g.time < 180) Hub.unlock('sprint3');
    if (ok && kind === 'dig') Hub.unlock('dig');
    const r = Hub.gameOver({ score: ok ? Math.round(g.time * 100) / 100 : undefined, lower: true, record: ok, won: ok, mode, format: tf,
      title: ok ? T('Về đích!', 'Finished!') : T('Chưa về đích', 'Did not finish'),
      lines: [kind === 'dig' ? T('Đã đào', 'Dug') + ': ' + g.st.dig + '/' + MODES[mode].dig.total : T('Hàng', 'Lines') + ': ' + g.lines + '/' + MODES[mode].goalLines, T('Khối', 'Pieces') + ': ' + g.pieces, T('Khối/giây', 'Pieces/s') + ': ' + g.pps().toFixed(2), T('Phím/khối', 'Keys/piece') + ': ' + (p.ctl ? (p.ctl.keys / Math.max(1, g.pieces)).toFixed(2) : '-')] });
    if (ok) notePb(r);
    return;
  }
  if (kind === 'survival') {
    const sec = Math.floor(g.time);
    if (sec >= 180) Hub.unlock('surv3');
    const r = Hub.gameOver({ score: sec, mode, format: (v) => fmtTime(v).slice(0, -3), title: T('Đã trụ được ', 'Survived ') + fmtTime(g.time).slice(0, -3), lines: [T('Hàng', 'Lines') + ': ' + g.lines, T('Cấp', 'Level') + ': ' + g.level, T('Rác đã đào', 'Garbage dug') + ': ' + g.st.dig, T('Khối/giây', 'Pieces/s') + ': ' + g.pps().toFixed(2)] });
    notePb(r);
    return;
  }
  if (kind === 'zen') { Hub.gameOver({ record: false, won: true, title: T('Thư giãn xong', 'Zen session'), lines: [T('Hàng', 'Lines') + ': ' + g.lines, T('Khối', 'Pieces') + ': ' + g.pieces, ...stats(g)] }); return; }
  // Đường dài, siêu tốc, hằng ngày: điểm
  if (mode === 'daily') { const prev = Hub.daily.done(); if (!prev || !(prev.score >= g.score)) Hub.daily.complete({ score: g.score }); Hub.unlock('daily'); }
  if (kind === 'ultra' && g.score >= 20000) Hub.unlock('ultra');
  if (kind === 'marathon' && g.won) Hub.unlock('m150');
  const title = g.won ? (kind === 'marathon' ? T('Hoàn thành 150 hàng!', '150 lines complete!') : T('Hết giờ!', 'Time up!')) : T('Chồng tới đỉnh rồi!', 'Stacked out!');
  const r = Hub.gameOver({ score: g.score, mode, won: g.won, title, lines: [T('Hàng', 'Lines') + ': ' + g.lines, T('Cấp', 'Level') + ': ' + g.level, ...stats(g), T('Xoáy T', 'T-spins') + ': ' + g.st.tspin + ' · ' + T('4 hàng', 'Quads') + ': ' + g.st.quad] });
  notePb(r);
}

// ---------- bố cục ----------
let L = { aw: 0, ah: 0 }, padBtns = [], lastKey = '';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function padOn() { return !!S && Hub.isTouch && cfg.touch !== 'gestures' && !S.two; }
export function layout(force) {
  const aw = app.clientWidth, ah = app.clientHeight; if (!aw || !ah) return;
  const sa = Hub.safe || { t: 0, r: 0, b: 0, l: 0 };
  const key = [aw, ah, S ? S.spec.mode + S.players.length : '-', padOn(), cfg.btn, cfg.swap, cfg.r180, sa.b, sa.l, sa.r].join();
  if (!force && key === lastKey) return; lastKey = key;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  L = { aw, ah, dpr };
  if (!S) { cv.style.display = 'none'; BGC.style.display = 'none'; padEl.innerHTML = ''; padBtns = []; menuBtn.hidden = true; return; }
  cv.style.display = ''; BGC.style.display = '';
  let ax = 6 + sa.l, ay = 6 + sa.t, aW = aw - 12 - sa.l - sa.r, aH = ah - 12 - sa.t - sa.b;
  const land = aw > ah * 1.08;
  padBtns = [];
  if (padOn()) {
    const k = cfg.btn;
    if (land) {
      const u = clamp(Math.min(ah / 3.1, aw * 0.105) * k, 50, 110), gap = Math.round(u * 0.09), cw = 2 * u + gap;
      buildClusters(u, gap, ax + 4, ah - 10 - sa.b, ax + aW - cw - 4, true);
      ax += cw + 14; aW -= 2 * (cw + 14);
    } else {
      const u = clamp(Math.min((aw - 34) / 4.25, ah * 0.12) * k, 54, 112), gap = Math.round(u * 0.09), bh = Math.round(u * 0.84);
      const ph = 2 * bh + gap + 12;
      buildClusters(u, gap, ax + 2, ah - 8 - sa.b, aw - sa.r - 8 - (2 * u + gap), false);
      aH -= ph + 4;
    }
  }
  renderPad();
  // cỡ ô theo từng kiểu bố cục (đơn vị ô)
  const HU = 21.7;
  const c1 = Math.min(aW / 15.4, aH / HU), c2 = Math.min(aW / 20.2, aH / HU), cd = Math.min(aW / 41.4, aH / HU);
  let lay;
  if (S.vs) lay = S.two || cd >= c1 * 0.78 ? 'dual' : 'col1m';
  else lay = c2 >= c1 * 0.97 ? 'col2' : 'col1';
  let c = lay === 'dual' ? cd : lay === 'col2' ? c2 : c1;
  c = Math.floor(Math.min(c, 46) * 4) / 4;
  const units = lay === 'dual' ? 41.4 : lay === 'col2' ? 20.2 : 15.4;
  const cwid = units * c, chei = HU * c;
  const ox = Math.round(ax + (aW - cwid) / 2), oy = Math.round(ay + (aH - chei) / 2);
  // canvas phủ cụm bàn + lề cho bóng đổ và chữ nổi
  const m = Math.round(c * 0.8);
  const cx = Math.max(0, ox - m), cy = Math.max(0, oy - m), cW = Math.min(aw - cx, cwid + 2 * m), cH = Math.min(ah - cy, chei + 2 * m);
  cv.style.left = cx + 'px'; cv.style.top = cy + 'px';
  R.resize(Math.round(cW), Math.round(cH), dpr);
  L.cx = cx; L.cy = cy; L.c = c; L.lay = lay;
  const lx = ox - cx, ly = oy - cy; // gốc cụm trong canvas
  const top = 1.35 * c, fr = 0.3 * c;
  const P = S.players;
  const place = (p, x0, hasMenu, mirror) => {
    // x0: mép trái của cụm 20,2 ô (cột trái 4,4 | bàn 10 | cột phải 4,4)
    const v = p.v; v.c = c; v.lay = 'col2';
    v.x = x0 + fr + 4.4 * c + 0.5 * c; v.y = ly + top;
    const colL = x0 + fr, colR = v.x + W * c + 0.5 * c, pw = 4.4 * c;
    let yL = v.y;
    if (hasMenu) { v.menu = { x: colL, y: v.y, w: pw, h: Math.max(40, 1.5 * c) }; yL += v.menu.h + 0.35 * c; } else v.menu = null;
    v.hold = { x: colL, y: yL, w: pw, h: 3.3 * c };
    v.stats = { x: colL, y: yL + 3.3 * c + 0.35 * c, w: pw, h: v.y + H * c - (yL + 3.65 * c) };
    v.next = { x: colR, y: v.y, w: pw, h: Math.min(H * c, (p.g.cfg.preview >= 5 ? 14 : 9.6) * c), n: p.g.cfg.preview };
    v.meter = { x: v.x - 0.52 * c, y: v.y, w: 0.3 * c, h: H * c };
    v.opp = null; void mirror;
  };
  if (lay === 'col2') place(P[0], lx, true);
  else if (lay === 'dual') { place(P[0], lx, true); place(P[1], lx + 21.2 * c, false); }
  else {
    // col1 / col1m: bàn | cột phải (menu, giữ, tiếp theo, chỉ số hoặc bàn đối thủ thu nhỏ)
    const v = P[0].v; v.c = c; v.lay = 'col1';
    v.x = lx + fr + 0.55 * c; v.y = ly + top;
    const colR = v.x + W * c + 0.45 * c, pw = 3.9 * c;
    v.menu = { x: colR, y: ly + 0.1 * c, w: pw, h: Math.max(40, 1.15 * c) };
    let y = Math.max(v.y, v.menu.y + v.menu.h + 0.3 * c);
    v.hold = { x: colR, y, w: pw, h: 2.9 * c }; y += 2.9 * c + 0.3 * c;
    const nN = lay === 'col1m' ? 2 : Math.min(P[0].g.cfg.preview, 5);
    const nh = (0.95 + 2.3 + (nN - 1) * 1.75 + 0.25) * c;
    v.next = { x: colR, y, w: pw, h: nh, n: nN }; y += nh + 0.3 * c;
    v.meter = { x: v.x - 0.45 * c, y: v.y, w: 0.28 * c, h: H * c };
    if (lay === 'col1m') {
      const o = P[1].v, oc = Math.min((pw - 0.3 * c) / W, (v.y + H * c - y - 1.6 * c) / H);
      o.c = oc; o.lay = 'mini'; o.x = colR + (pw - W * oc) / 2; o.y = y + 1.2 * c; o.menu = o.hold = o.next = o.stats = null;
      o.meter = { x: o.x - 0.3 * c, y: o.y, w: 0.18 * c, h: H * oc };
      v.stats = { x: colR, y: o.y + H * oc + 0.2 * c, w: pw, h: Math.max(0, v.y + H * c - (o.y + H * oc + 0.2 * c)) };
      v.oppLabel = { x: colR, y: y + 0.1 * c };
    } else v.stats = { x: colR, y, w: pw, h: v.y + H * c - y };
  }
  // nút Menu (DOM) đặt đúng chỗ của bàn chính
  const mv = P[0].v.menu;
  if (mv) { menuBtn.hidden = false; Object.assign(menuBtn.style, { left: (cx + mv.x) + 'px', top: (cy + mv.y) + 'px', width: mv.w + 'px', height: mv.h + 'px', fontSize: clamp(c * 0.48, 13, 18) + 'px' }); }
  for (const p of P) { p.v.stack = null; p.vis.n = -1; }
  bgDirty = true;
}
function buildClusters(u, gap, lx, bottom, rx, land) {
  const bh = Math.round(land ? u * 0.92 : u * 0.84);
  let L0 = lx, R0 = rx;
  if (cfg.swap) { L0 = rx; R0 = lx; }
  const y2 = bottom - bh, y1 = y2 - gap - bh;
  const add = (act, x, y, w, h) => padBtns.push({ act, x, y, w, h });
  // cụm trái: Giữ, Rơi nhanh / ◀ ▶   ·   cụm phải: Xoay trái, (180), Xoay phải / Thả
  add('hold', L0, y1, u, bh); add('soft', L0 + u + gap, y1, u, bh);
  add('left', L0, y2, u, bh); add('right', L0 + u + gap, y2, u, bh);
  if (cfg.r180) { const w3 = (2 * u - gap) / 3; add('ccw', R0, y1, w3, bh); add('r180', R0 + w3 + gap, y1, w3, bh); add('cw', R0 + 2 * (w3 + gap), y1, w3, bh); }
  else { add('ccw', R0, y1, u, bh); add('cw', R0 + u + gap, y1, u, bh); }
  add('hard', R0, y2, 2 * u + gap, bh);
}
const ICON = {
  left: '<path d="M15 5 8 12l7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', soft: '<path d="M12 5v13M6 12l6 6 6-6"/>',
  hard: '<path d="M12 3v11M7 9l5 5 5-5M5 20h14"/>', cw: '<path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M19 4v4h-4"/>',
  ccw: '<path d="M5 12a7 7 0 1 0 2.05-4.95"/><path d="M5 4v4h4"/>', r180: '<path d="M6 15a6 6 0 1 1 12 0"/><path d="M14 15h4v-4"/><path d="M10 15H6v-4"/>',
  hold: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 12h6"/>'
};
function lbl(a) { return { hold: T('Giữ', 'Hold'), soft: T('Xuống', 'Soft'), hard: T('Thả', 'Drop'), cw: '', ccw: '', r180: '180', left: '', right: '' }[a]; }
function renderPad() {
  padEl.innerHTML = '';
  padEl.hidden = !padBtns.length;
  for (const b of padBtns) {
    const el = document.createElement('div'); el.className = 'pb pb-' + b.act; el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
    const l = lbl(b.act);
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[b.act] + '</svg>' + (l ? '<span>' + l + '</span>' : '');
    padEl.appendChild(el); b.el = el;
  }
}

// ---------- vẽ ----------
let lastR = performance.now();
const BGC = document.getElementById('bg');
function render() {
  const now = performance.now(), rdt = Math.min(0.05, (now - lastR) / 1000); lastR = now;
  if (!S) return;
  layout();
  const ctx = R.ctx, dpr = R.dpr, cb = CBM;
  if (bgDirty) drawBg(cb);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, R.cv.width, R.cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const p of S.players) drawPlayer(ctx, p, rdt, cb);
  if (S.hintT > 0) hintBox(ctx, S.players[0].v, S.hint, Math.min(1, S.hintT / 0.5));
  if (S.count > 0) {
    const v = S.players[0].v, txt = S.count > 0.65 ? T('SẴN SÀNG', 'READY') : T('BẮT ĐẦU!', 'GO!');
    for (const p of S.players) banner(ctx, p.v, txt, S.count > 0.65 ? '#ffffff' : '#ffd84d');
    void v;
  }
}
function hintBox(ctx, v, txt, a) {
  const c = v.c, fs = Math.max(11, Math.round(c * 0.5)), pad = c * 0.4, maxW = W * c - 2 * pad;
  ctx.font = '700 ' + fs + 'px ' + FONT;
  const words = txt.split(' '), lines = []; let ln = '';
  for (const w of words) { const t2 = ln ? ln + ' ' + w : w; if (ctx.measureText(t2).width > maxW && ln) { lines.push(ln); ln = w; } else ln = t2; }
  if (ln) lines.push(ln);
  const h = lines.length * fs * 1.3 + pad * 1.4, y = v.y + c * 0.6;
  ctx.globalAlpha = a; ctx.fillStyle = 'rgba(20,12,56,.88)'; rr(ctx, v.x + c * 0.25, y, W * c - c * 0.5, h, c * 0.3); ctx.fill();
  ctx.strokeStyle = 'rgba(180,160,255,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#f1edff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, v.x + W * c / 2, y + pad * 0.7 + i * fs * 1.3));
  ctx.globalAlpha = 1;
}
function banner(ctx, v, txt, color) {
  const c = v.c, x = v.x + W * c / 2, y = v.y + H * c * 0.42;
  ctx.fillStyle = 'rgba(10,6,30,.6)'; ctx.fillRect(v.x, y - c * 1.2, W * c, c * 2.4);
  ctx.font = '900 ' + Math.round(c * 1.15) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(txt, x, y + c * 0.05);
}
function drawBg(cb) {
  bgDirty = false;
  BGC.width = R.cv.width; BGC.height = R.cv.height; BGC.style.width = R.cv.style.width; BGC.style.height = R.cv.style.height; BGC.style.left = R.cv.style.left; BGC.style.top = R.cv.style.top;
  const c = BGC.getContext('2d'); c.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  const o = { grid: cfg.grid, accent: '#3b2f8f', accent2: '#7a62ff' };
  for (const p of S.players) {
    const v = p.v;
    drawBoardBg(c, v, p.idx ? { ...o, accent: '#7a2a52', accent2: '#ff6a9a' } : o);
    if (v.hold) panelBox(c, v.hold.x, v.hold.y, v.hold.w, v.hold.h, T('GIỮ', 'HOLD'), v.c);
    if (v.next) panelBox(c, v.next.x, v.next.y, v.next.w, v.next.h, T('TIẾP THEO', 'NEXT'), v.c);
    if (v.stats && v.stats.h > v.c * 1.5) panelBox(c, v.stats.x, v.stats.y, v.stats.w, v.stats.h, '', v.c);
  }
  void cb;
}
const tmpCells = [[0, 0], [0, 0], [0, 0], [0, 0]];
function drawPlayer(ctx, p, rdt, cb) {
  const g = p.g, v = p.v, c = v.c, dpr = R.dpr, fx = p.fx, px = Math.max(2, Math.round(c * dpr));
  if (!c) return;
  if (!v.stack || v.ver !== g.ver || v.stackPx !== px) drawStack(v, dpr, cb);
  ctx.save();
  let sx = 0, sy = 0;
  if (fx.shake > 0) { sx = (Math.random() * 2 - 1) * fx.shake * c * 0.06; sy = (Math.random() * 2 - 1) * fx.shake * c * 0.06; }
  sy -= fx.bump * c * 0.25;
  ctx.translate(sx, sy);
  // vùng bàn (cắt phía trên cho phép thấy 2 hàng ẩn)
  ctx.save();
  ctx.beginPath(); ctx.rect(v.x, v.y - 2 * c, W * c, (H + 2) * c); ctx.clip();
  // nguy hiểm: chồng gạch cao → đỏ mờ phía trên
  const hgt = g.stackHeight();
  if (hgt >= 15 && !g.cfg.zen) { const a = Math.min(0.35, (hgt - 14) * 0.06) * (0.65 + 0.35 * Math.sin(performance.now() / 160)); ctx.fillStyle = 'rgba(255,40,80,' + a.toFixed(3) + ')'; ctx.fillRect(v.x, v.y, W * c, 4 * c); }
  // chồng gạch (+ hiệu ứng hàng trên trượt xuống sau khi xóa)
  const st = v.stack, sy0 = v.y - 2 * c;
  if (fx.collapse) {
    const e = 1 - Math.pow(1 - fx.collapse.t / fx.collapse.d, 3);
    for (const [a, b, s] of fx.collapse.bands) {
      const ra = Math.max(a, HID - 2), rb = b; if (rb < ra) continue;
      const srcY = (ra - HID + 2) * v.stackPx, hh = (rb - ra + 1) * v.stackPx;
      ctx.drawImage(st, 0, srcY, st.width, hh, v.x, sy0 + (ra - HID + 2) * c - s * c * (1 - e), W * c, (rb - ra + 1) * c);
    }
  } else ctx.drawImage(st, v.x, sy0, W * c, (H + 2) * c);
  // hàng vừa xóa: lóe sáng, ô co lại
  for (const f of fx.flash) {
    const k = f.t / 0.32, a = 1 - k;
    for (let r = 0; r < f.rows.length; r++) {
      const yy = v.y + (f.rows[r] - HID) * c;
      ctx.globalAlpha = a * 0.75; ctx.fillStyle = '#fff'; ctx.fillRect(v.x, yy + c * 0.5 * k, W * c, c * (1 - k));
      ctx.globalAlpha = a;
      const sz = c * (1 - k * 0.8);
      for (let x = 0; x < W; x++) { const kk = f.cellsRow[r][x] || 'G'; ctx.drawImage(sprite(kk, px, 'lit', cb), v.x + x * c + (c - sz) / 2, yy + (c - sz) / 2, sz, sz); }
    }
    ctx.globalAlpha = 1;
  }
  // vệt thả thẳng
  if (fx.trail) {
    const a = 1 - fx.trail.t / 0.22, hi = col(fx.trail.k, cb)[0], n = Math.min(fx.trail.d, 5);
    ctx.fillStyle = hi;
    for (let i = 1; i <= n; i++) { ctx.globalAlpha = a * 0.26 * (1 - (i - 1) / n); for (const [x, y] of fx.trail.cells) ctx.fillRect(v.x + x * c + c * 0.22, v.y + (y - HID - i) * c, c * 0.56, c); }
    ctx.globalAlpha = 1;
  }
  // khối đang rơi + bóng
  if (g.cur && !(S.ended && !g.won)) {
    const cur = g.cur, sh = SHAPES[cur.k][cur.r];
    if (cfg.ghost && v.lay !== 'mini') {
      const gd = dropDistance(g.board, cur); const gs = sprite(cur.k, px, 'ghost', cb);
      if (gd > 0) for (const [x, y] of sh) { const yy = cur.y + y + gd; if (yy >= HID - 2) ctx.drawImage(gs, v.x + (cur.x + x) * c, v.y + (yy - HID) * c, c, c); }
    }
    // vị trí hiển thị mượt (trượt nhẹ giữa các ô)
    let ty = cur.y;
    if (!g.cfg.noGravity && !S.count && g.acc > 0 && gravity(g.level) > 1 / 25) ty += g.acc;
    const vis = p.vis;
    if (vis.n !== g.spawnN || !cfg.smooth || RM) { vis.x = cur.x; vis.y = ty; vis.n = g.spawnN; }
    else { const k = 1 - Math.exp(-rdt * 38); vis.x += (cur.x - vis.x) * k; vis.y += (ty - vis.y) * k; if (Math.abs(vis.x - cur.x) < 0.01) vis.x = cur.x; if (ty - vis.y > 2.5) vis.y = ty - 2.5; if (vis.y > ty) vis.y = ty; }
    const lockA = g.grounded() ? Math.min(1, g.lockT / g.lockDelay()) : 0;
    const im = sprite(cur.k, px, 'n', cb);
    for (const [x, y] of sh) { const yy = vis.y + y; if (yy < HID - 2) continue; ctx.drawImage(im, v.x + (vis.x + x) * c, v.y + (yy - HID) * c, c, c); }
    if (lockA > 0.05) { ctx.globalAlpha = lockA * 0.35; ctx.fillStyle = '#0a0620'; for (const [x, y] of sh) { const yy = vis.y + y; if (yy >= HID - 2) ctx.fillRect(v.x + (vis.x + x) * c, v.y + (yy - HID) * c, c, c); } ctx.globalAlpha = 1; }
  }
  // lóe sáng khi khóa
  if (fx.lockFlash) { ctx.globalAlpha = (1 - fx.lockFlash.t / 0.2) * 0.55; const im = sprite(fx.lockFlash.k, px, 'lit', cb); for (const [x, y] of fx.lockFlash.cells) if (y >= HID - 2) ctx.drawImage(im, v.x + x * c, v.y + (y - HID) * c, c, c); ctx.globalAlpha = 1; }
  // thua: phủ xám dần
  if (g.over && !g.won && S.ended) { const k = Math.min(1, (0.9 - S.endT) / 0.6); ctx.fillStyle = 'rgba(8,5,22,' + (0.62 * k).toFixed(3) + ')'; ctx.fillRect(v.x, v.y + H * c * (1 - k), W * c, H * c * k + 2 * c); }
  ctx.restore();
  // mảnh vỡ
  for (let i = 0; i < fx.nP; i++) { const q = fx.parts[i], a = 1 - q.t / q.life; ctx.globalAlpha = a; ctx.fillStyle = q.c; const s = q.s * c; ctx.fillRect(v.x + q.x * c - s / 2, v.y + q.y * c - s / 2, s, s); }
  ctx.globalAlpha = 1;
  // chữ nổi
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (let i = 0; i < fx.pops.length; i++) {
    const q = fx.pops[i], k = q.t / q.life, sIn = Math.min(1, q.t / 0.12), a = k > 0.75 ? (1 - k) / 0.25 : 1;
    const fs = Math.round(c * (q.big ? 0.95 : 0.72) * (0.7 + 0.3 * sIn)) * (v.lay === 'mini' ? 1.4 : 1);
    const yy = v.y + H * c * 0.3 + i * c * 1.5 - k * c * 0.8;
    ctx.globalAlpha = a; ctx.font = '900 ' + Math.max(9, Math.round(fs)) + 'px ' + FONT; ctx.lineWidth = Math.max(2, c * 0.18); ctx.strokeStyle = 'rgba(12,6,34,.85)';
    ctx.strokeText(q.text, v.x + W * c / 2, yy); ctx.fillStyle = q.color; ctx.fillText(q.text, v.x + W * c / 2, yy);
    if (q.sub) { ctx.font = '800 ' + Math.max(9, Math.round(c * 0.48)) + 'px ' + FONT; ctx.strokeText(q.sub, v.x + W * c / 2, yy + c * 0.78); ctx.fillStyle = '#ffd9a0'; ctx.fillText(q.sub, v.x + W * c / 2, yy + c * 0.78); }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // thanh rác đang chờ
  if (v.meter && (S.vs || g.pending.length)) {
    const m = v.meter, n = Math.min(H, g.pendingLines), hh = n * (m.h / H);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(m.x, m.y, m.w, m.h);
    if (n) { ctx.fillStyle = n >= 6 ? '#ff3b5c' : n >= 3 ? '#ff8a3b' : '#ffd84d'; ctx.fillRect(m.x, m.y + m.h - hh, m.w, hh); }
  }
  if (v.lay === 'mini') return;
  drawPanels(ctx, p, px, cb);
}
function drawMiniCur(ctx, p, px, cb) {
  const g = p.g, v = p.v, c = v.c; void px;
  if (g.cur) { const im = sprite(g.cur.k, Math.max(2, Math.round(c * R.dpr)), 'n', cb); for (const [x, y] of cells(g.cur)) if (y >= HID) ctx.drawImage(im, v.x + x * c, v.y + (y - HID) * c, c, c); }
}
function drawPanels(ctx, p, px, cb) {
  const g = p.g, v = p.v, c = v.c, dpr = R.dpr;
  if (v.hold && g.hold) mini(ctx, g.hold, v.hold.x, v.hold.y + c * 0.75, v.hold.w, v.hold.h - c * 0.75, c * 0.72, dpr, g.canHold ? 1 : 0.35, cb);
  if (v.hold && !g.cfg.hold) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = '700 ' + Math.round(c * 0.42) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.fillText(T('tắt', 'off'), v.hold.x + v.hold.w / 2, v.hold.y + v.hold.h * 0.62); }
  if (v.next) {
    const n = v.next, q = g.queue;
    let y = n.y + 0.95 * c;
    if (!q.length) { ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.font = '800 ' + Math.round(c * 0.5) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('—', n.x + n.w / 2, n.y + 2.2 * c); }
    for (let i = 0; i < n.n && i < q.length; i++) {
      const big = i === 0, h = big ? 2.3 * c : 1.75 * c, s = c * (big ? 0.72 : 0.56);
      mini(ctx, q[i], n.x, y, n.w, h, s, dpr, 1, cb); y += h;
    }
  }
  if (v.oppLabel && S.players[1]) { const o = S.players[1]; ctx.fillStyle = '#ffb3c8'; ctx.font = '800 ' + Math.round(c * 0.42) + 'px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(o.name, v.oppLabel.x + c * 0.1, v.oppLabel.y); }
  if (v.stats && v.stats.h > c * 1.5) drawStats(ctx, p);
  if (S.two || (S.vs && v.lay !== 'mini' && p.idx)) { ctx.fillStyle = p.idx ? '#ffb3c8' : '#c4b5ff'; ctx.font = '900 ' + Math.round(c * 0.55) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(p.name, v.x + W * c / 2, v.y - 1.45 * c); }
}
function statRows(p) {
  const g = p.g, sp = S.spec, m = sp.mode, kind = m === 'mission' ? 'mission' : (MODES[m] || MODES.vs).kind, out = [];
  const tm = fmtTime(g.time);
  if (kind === 'mission') {
    const mi = MISSIONS[sp.mi];
    for (const k in mi.goal) out.push([goalLabel(k), Math.min(goalVal(g, k), mi.goal[k]) + '/' + mi.goal[k]]);
    out.push([T('KHỐI', 'PIECES'), g.pieces + '/' + mi.limit]);
  } else if (kind === 'sprint') { out.push([T('THỜI GIAN', 'TIME'), tm], [T('CÒN', 'LEFT'), Math.max(0, g.cfg.goalLines - g.lines) + T(' hàng', ' rows')], [T('KHỐI/GIÂY', 'PPS'), g.pps().toFixed(2)], [T('KHỐI', 'PIECES'), g.pieces]); }
  else if (kind === 'dig') { out.push([T('THỜI GIAN', 'TIME'), tm], [T('RÁC CÒN', 'GARBAGE'), Math.max(0, g.cfg.dig.total - g.st.dig)], [T('KHỐI/GIÂY', 'PPS'), g.pps().toFixed(2)], [T('KHỐI', 'PIECES'), g.pieces]); }
  else if (kind === 'ultra' || kind === 'daily') { out.push([T('ĐIỂM', 'SCORE'), fmtNum(g.score)], [T('CÒN', 'LEFT'), fmtTime(g.cfg.timeLimit - g.time).slice(0, -3)], [T('HÀNG', 'LINES'), g.lines], [T('KHỐI/GIÂY', 'PPS'), g.pps().toFixed(2)]); }
  else if (kind === 'survival') { out.push([T('TRỤ ĐƯỢC', 'SURVIVED'), tm.slice(0, -3)], [T('RÁC SAU', 'NEXT ROW'), Math.max(0, g.riseI - g.riseT).toFixed(1) + 's'], [T('CẤP', 'LEVEL'), g.level], [T('HÀNG', 'LINES'), g.lines]); }
  else if (kind === 'zen') { out.push([T('HÀNG', 'LINES'), g.lines], [T('KHỐI', 'PIECES'), g.pieces], [T('KHỐI/GIÂY', 'PPS'), g.pps().toFixed(2)]); }
  else if (kind === 'vs') { out.push([T('RÁC GỬI', 'SENT'), g.attack], [T('RÁC/PHÚT', 'APM'), g.apm().toFixed(1)], [T('KHỐI/GIÂY', 'PPS'), g.pps().toFixed(2)], [T('THỜI GIAN', 'TIME'), tm.slice(0, -3)]); }
  else { out.push([T('ĐIỂM', 'SCORE'), fmtNum(g.score)], [T('CẤP', 'LEVEL'), g.level], [T('HÀNG', 'LINES'), g.cfg.goalLines ? g.lines + '/' + g.cfg.goalLines : g.lines], [T('THỜI GIAN', 'TIME'), tm.slice(0, -3)], [T('KHỐI/GIÂY', 'PPS'), g.pps().toFixed(2)]);
    const best = S.best; if (best != null) out.push([T('KỶ LỤC', 'BEST'), fmtNum(Math.max(best, g.score))]); }
  return out;
}
function goalLabel(k) { return { lines: T('HÀNG', 'LINES'), double: T('2 HÀNG', 'DOUBLES'), quad: T('4 HÀNG', 'QUADS'), tss: 'T-SPIN 1', tsd: 'T-SPIN 2', tst: 'T-SPIN 3', tspin: 'T-SPIN', pc: T('SẠCH BÀN', 'ALL CLEAR'), combo: T('CHUỖI', 'COMBO'), b2b: T('NỐI TIẾP', 'B2B'), dig: T('ĐÃ ĐÀO', 'DUG') }[k] || k; }
function drawStats(ctx, p) {
  const v = p.v, c = v.c, s = v.stats, rows = statRows(p);
  const fit = Math.max(1, Math.floor((s.h - 0.3 * c) / (1.45 * c)));
  if (rows.length > fit) rows.length = fit;
  const rh = Math.min(1.8 * c, (s.h - 0.3 * c) / rows.length), lf = Math.max(9, Math.round(c * 0.4)), vf = Math.max(12, Math.round(Math.min(c * 0.78, rh - lf - 4)));
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  let y = s.y + 0.3 * c;
  for (const [k, val] of rows) {
    ctx.fillStyle = 'rgba(214,206,255,.7)'; ctx.font = '800 ' + lf + 'px ' + FONT; ctx.fillText(k, s.x + 0.35 * c, y);
    ctx.fillStyle = '#fff'; ctx.font = '800 ' + vf + 'px ' + FONT; ctx.fillText(String(val), s.x + 0.35 * c, y + lf + 2, s.w - 0.6 * c);
    y += rh;
  }
  // máy tính: bảng phím tắt ở đáy cột chỉ số khi còn chỗ
  const keys = !Hub.isTouch && !S.two ? [['← →', T('dời', 'move')], ['↓', T('rơi nhanh', 'soft drop')], ['Space', T('thả', 'hard drop')], ['↑ X', T('xoay phải', 'rotate right')], ['Z', T('xoay trái', 'rotate left')], ['C', T('giữ', 'hold')]] : null;
  if (keys) {
    const kh = c * 0.72, need = keys.length * kh + 0.4 * c;
    if (s.y + s.h - y >= need + 0.2 * c) {
      let ky = s.y + s.h - need;
      ctx.font = '700 ' + Math.max(9, Math.round(c * 0.34)) + 'px ' + FONT; ctx.textBaseline = 'middle';
      for (const [k, d] of keys) { ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(ctx, s.x + 0.3 * c, ky + 0.06 * c, 1.55 * c, kh - 0.12 * c, 0.15 * c); ctx.fill(); ctx.fillStyle = '#e8e2ff'; ctx.textAlign = 'center'; ctx.fillText(k, s.x + 1.075 * c, ky + kh / 2); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(214,206,255,.75)'; ctx.fillText(d, s.x + 2.05 * c, ky + kh / 2, s.w - 2.2 * c); ky += kh; }
    }
  }
}

// ---------- bàn phím ----------
function playersFor(code) {
  if (!S) return [];
  const out = [];
  for (const p of S.players) if (p.ctl && p.keys[code]) out.push([p, p.keys[code]]);
  return out;
}
window.addEventListener('keydown', (e) => {
  if (!S || Hub.paused || Hub.over || lobbyOpen()) return;
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const ps = playersFor(e.code); if (!ps.length) return;
  e.preventDefault();
  if (e.repeat) return;
  for (const [p, a] of ps) if (!S.ended) p.ctl.press(a);
});
window.addEventListener('keyup', (e) => { if (!S) return; for (const [p, a] of playersFor(e.code)) p.ctl.release(a); });
window.addEventListener('blur', () => { if (S) for (const p of S.players) if (p.ctl) p.ctl.releaseAll(); });

// ---------- tay cầm ----------
let gpOn = false; const gpPrev = [];
window.addEventListener('gamepadconnected', () => { gpOn = true; });
const GPMAP = [[14, 'left'], [15, 'right'], [13, 'soft'], [12, 'hard'], [0, 'cw'], [1, 'ccw'], [2, 'hold'], [4, 'hold'], [5, 'hold'], [3, 'r180']];
function pollGamepad() {
  if (!gpOn || !navigator.getGamepads || !S || Hub.paused) return;
  let pads; try { pads = navigator.getGamepads(); } catch (e) { return; }
  let pi = 0;
  for (let i = 0; pads && i < pads.length; i++) {
    const gp = pads[i]; if (!gp) continue;
    const pl = S.players.filter((q) => q.ctl)[S.two ? pi : 0]; pi++; if (!pl) continue;
    const prev = gpPrev[i] || (gpPrev[i] = {});
    for (const [b, a] of GPMAP) {
      let on = !!(gp.buttons[b] && gp.buttons[b].pressed);
      if (a === 'left' && gp.axes[0] < -0.55) on = true; if (a === 'right' && gp.axes[0] > 0.55) on = true; if (a === 'soft' && gp.axes[1] > 0.6) on = true;
      const key = a + b;
      if (on && !prev[key]) { if (!S.ended) pl.ctl.press(a); } else if (!on && prev[key]) pl.ctl.release(a);
      prev[key] = on;
    }
  }
}

// ---------- nút cảm ứng (nhiều ngón, trượt ngón giữa ◀ ▶ ▼) ----------
const padPtr = new Map();
function hitPad(x, y) {
  let best = null, bd = 1e9;
  for (const b of padBtns) {
    const dx = Math.max(b.x - x, 0, x - (b.x + b.w)), dy = Math.max(b.y - y, 0, y - (b.y + b.h)), d = Math.hypot(dx, dy);
    if (d < bd) { bd = d; best = b; }
  }
  return bd <= 14 ? best : null;
}
const SLIDE = { left: 1, right: 1, soft: 1 };
function padPress(b, on) {
  if (!S || !b) return;
  const p = S.players[0]; if (!p.ctl) return;
  b.el.classList.toggle('on', on);
  if (on) { if (!S.ended && !Hub.paused) { p.ctl.press(b.act); buzz(6); } } else p.ctl.release(b.act);
}
function appXY(e) { const r = app.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
padEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const [x, y] = appXY(e), b = hitPad(x, y); if (!b) return;
  try { padEl.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  padPtr.set(e.pointerId, b); padPress(b, true);
});
padEl.addEventListener('pointermove', (e) => {
  const cur = padPtr.get(e.pointerId); if (!cur || !SLIDE[cur.act]) return;
  const [x, y] = appXY(e), b = hitPad(x, y);
  if (b && b !== cur && SLIDE[b.act]) { padPress(cur, false); padPtr.set(e.pointerId, b); padPress(b, true); }
});
const padUp = (e) => { const cur = padPtr.get(e.pointerId); if (!cur) return; padPtr.delete(e.pointerId); padPress(cur, false); };
padEl.addEventListener('pointerup', padUp); padEl.addEventListener('pointercancel', padUp); padEl.addEventListener('lostpointercapture', padUp);
padEl.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- cử chỉ trên bàn: kéo ngang dời theo ngón tay, chạm để xoay, vuốt nhanh xuống thả, kéo xuống rơi nhanh, vuốt lên giữ ----------
const gestures = new Map();
function gestOn() { return !!S && Hub.isTouch && cfg.touch !== 'buttons'; }
function gestPlayer(x, y) {
  if (S.two) return S.players[x < L.aw / 2 ? 0 : 1];
  const p = S.players[0]; if (!p.ctl) return null;
  if (cfg.touch === 'both') { const v = p.v, bx = L.cx + v.x, by = L.cy + v.y; if (x < bx - v.c || x > bx + (W + 1) * v.c || y < by - 2 * v.c || y > by + (H + 0.5) * v.c) return null; }
  return p;
}
app.addEventListener('pointerdown', (e) => {
  if (!gestOn() || e.pointerType === 'mouse' || lobbyOpen() || Hub.paused || S.ended) return;
  if (e.target.closest('.pad, #bMenu, .menu, .sheet')) return;
  const [x, y] = appXY(e), p = gestPlayer(x, y); if (!p) return;
  e.preventDefault();
  try { app.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  gestures.set(e.pointerId, { p, x0: x, y0: y, t0: performance.now(), steps: 0, moved: false, soft: false, done: false, hx: [x, y, performance.now()], cell: p.v.c * 0.92 });
});
app.addEventListener('pointermove', (e) => {
  const gs = gestures.get(e.pointerId); if (!gs || gs.done || !S) return;
  const [x, y] = appXY(e), now = performance.now(), p = gs.p, dx = x - gs.x0, dy = y - gs.y0;
  // tốc độ trong ~70 ms gần nhất
  const vy = (y - gs.hx[1]) / Math.max(1, now - gs.hx[2]);
  if (now - gs.hx[2] > 70) gs.hx = [x, y, now];
  if (S.count > 0) return;
  if (vy > 1.0 && dy > gs.cell * 1.6 && dy > Math.abs(dx) * 1.4) { gs.done = true; p.ctl.release('soft'); p.ctl.press('hard'); p.ctl.release('hard'); buzz(8); return; }
  if (vy < -1.0 && -dy > gs.cell * 1.6 && -dy > Math.abs(dx) * 1.4) { gs.done = true; p.ctl.press('hold'); p.ctl.release('hold'); return; }
  const want = Math.trunc(dx / gs.cell + (dx > 0 ? 0.35 : -0.35));
  if (!gs.soft) while (gs.steps !== want) { const d = Math.sign(want - gs.steps); if (p.g.active) p.g.move(d); gs.steps += d; gs.moved = true; }
  if (Math.abs(dx) > gs.cell * 0.5) gs.moved = true;
  const softNow = dy > gs.cell * 1.3 && dy > Math.abs(dx) * 1.2;
  if (softNow && !gs.soft) { gs.soft = true; gs.moved = true; p.ctl.press('soft'); } else if (!softNow && gs.soft && dy < gs.cell * 0.8) { gs.soft = false; p.ctl.release('soft'); }
});
const gestUp = (e) => {
  const gs = gestures.get(e.pointerId); if (!gs) return; gestures.delete(e.pointerId);
  if (!S) return;
  const p = gs.p; if (gs.soft) p.ctl.release('soft');
  if (gs.done || e.type === 'pointercancel') return;
  const [x, y] = appXY(e), dt = performance.now() - gs.t0, dx = x - gs.x0, dy = y - gs.y0;
  // dự phòng: cả cú vuốt ngắn và nhanh (máy chậm báo ít sự kiện) vẫn tính là vuốt
  if (dt < 320 && dy > gs.cell * 2.2 && dy > Math.abs(dx) * 1.4) { p.ctl.press('hard'); p.ctl.release('hard'); buzz(8); return; }
  if (dt < 360 && -dy > gs.cell * 2 && -dy > Math.abs(dx) * 1.4) { p.ctl.press('hold'); p.ctl.release('hold'); return; }
  if (!gs.moved && Math.hypot(x - gs.x0, y - gs.y0) < gs.cell * 0.7 && dt < 350) {
    const v = p.v, mid = L.cx + v.x + W * v.c / 2, a = x < mid ? 'ccw' : 'cw';
    p.ctl.press(a); p.ctl.release(a);
  }
};
app.addEventListener('pointerup', gestUp); app.addEventListener('pointercancel', gestUp);

// ---------- nút Menu, sự kiện Hub ----------
// [w28] nút "☰ Menu" của bàn chơi mở menu chung của Hub (tạm dừng, cài đặt, thoát); "Chọn chế độ khác" là một mục trong đó
// (trước đây bấm là bỏ ván về sảnh ngay). Đang có nút này thì ẩn ☰ của Hub; ở sảnh chọn chế độ ☰ của Hub nằm góc phải (góc trái là logo).
menuBtn.addEventListener('click', () => { menuBtn.blur(); Hub.menu(); });
Hub.menuPos = 'tr';
Hub.menuItems = [{ vi: 'Chọn chế độ khác', en: 'Change mode', icon: 'grid', on: () => toMenu() }];
const syncMb = () => { Hub.menuBtn = menuBtn.hidden; };
new MutationObserver(syncMb).observe(menuBtn, { attributes: true, attributeFilter: ['hidden'] }); syncMb();
Hub.on('restart', () => { if (net.again()) return; if (S) restart(); });
Hub.on('pause', () => { Hub.music.stop(); if (S) for (const p of S.players) if (p.ctl) p.ctl.releaseAll(); for (const [, b] of padPtr) padPress(b, false); padPtr.clear(); });
Hub.on('resume', () => { if (S && !S.ended) Hub.music.start(96 + S.players[0].g.level * 3); });
Hub.on('settings', () => { readSys(); bgDirty = true; R.bg = null; for (const p of (S ? S.players : [])) p.v.stack = null; layout(true); initLobby(lobbyApi, true); });
Hub.on('safearea', () => layout(true));
Hub.onBack(() => { if (lobbyOpen()) return lobbyBack(); if (S && S.ended) { toMenu(); return true; } return undefined; });
if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(() => layout())).observe(app);
window.addEventListener('resize', () => layout());
window.addEventListener('orientationchange', () => setTimeout(() => layout(true), 250));
document.addEventListener('visibilitychange', () => { if (document.hidden && S) for (const p of S.players) if (p.ctl) p.ctl.releaseAll(); });

const lobbyApi = { start, cfg, saveCfg, online: () => net.open() };
initLobby(lobbyApi);
// bản lưu cũ: chế độ khó đã chọn trước đây → chọn sẵn ở Đường dài
openLobby();
layout(true);
Hub.loop(update, render, 120).start();

// ---------- 🌐 đấu online (mỗi người một máy) ----------
// Mỗi bên tự chạy bàn mình ngay trên máy mình (không trễ phím); ~20 lần/giây gửi ảnh bàn (gạch, khối đang rơi, giữ, 5 khối tới, rác chờ)
// kèm sự kiện xóa hàng/thả để máy bên kia vẽ bàn đối thủ với đủ hiệu ứng. Rác tấn công gửi bằng tin riêng; ai chồng tới đỉnh trước thua
// (chủ phòng phân xử: tin "đã thua" tới trước được tính).
const net = new Net2P({
  title: T('Xếp Gạch · Đấu online', 'Falling Bricks · Online battle'), hz: 20, pill: 'tl',
  start(info) { start({ mode: 'online', seed: info.seed }); },
  recv(s) { if (S && S.online) mirror(S.players[1], s); },
  msg(m) {
    if (!S || !S.online) return;
    if (m.k === 'atk' && !S.ended) { const n = Math.max(0, Math.min(20, m.n | 0)); if (n) S.players[0].g.receive(n); }
    else if (m.k === 'dead' && net.host && !S.ended) net.over({ w: 0 });
  },
  over(res) { if (!S || !S.online) return; S.res = res; if (res.w !== net.me) S.players[0].g.over = true; else S.players[1].g.over = true; end(); },
  end(why, wasPlay) {
    if (!S || !S.online) return;
    if (wasPlay && !S.ended) { S.res = { w: why === 'me' ? 1 - net.me : net.me, f: why === 'me' ? 'me' : 'peer' }; end(); }
    else if (why === 'me' && !S.ended) toMenu();
  }
});
const KIND = 'IJLOSTZG';
const encB = (b) => b.map((r) => r.map((c) => c || '.').join('')).join('');
function shareEv(e) {
  const q = S.evq; if (q.length > 30) return;
  if (e.type === 'lock' && (e.lines || e.spin)) q.push({ type: 'lock', cells: e.cells, k: e.k, lines: e.lines, rows: e.rows, rowCells: e.rowCells, spin: e.spin, b2b: e.b2b, b2bCount: e.b2bCount, combo: e.combo, pc: e.pc, attack: e.attack });
  else if (e.type === 'lock') q.push({ type: 'lock', cells: e.cells, k: e.k, lines: 0 });
  else if (e.type === 'hard') q.push({ type: 'hard', d: e.d, to: e.to });
  else if (e.type === 'garbage') q.push({ type: 'garbage', n: e.n });
  else if (e.type === 'level') q.push({ type: 'level', level: e.level });
}
function onlineStep() {
  const me = S.players[0], g = me.g;
  if (g.outbox > 0 && !S.ended) { if (net.send({ k: 'atk', n: g.outbox })) g.outbox = 0; }
  const c = g.cur, ch = g.ver !== S.ver || S.evq.length > 0;
  S.ver = g.ver;
  const sent = net.push({ b: encB(g.board), c: c ? [c.k, c.x, c.y, c.r] : 0, h: g.hold || '', ch: g.canHold ? 1 : 0, q: g.queue.slice(0, 5).join(''), p: g.pending.map((x) => x.n), a: g.attack, n: g.pieces, tm: Math.round(g.time * 100) / 100, l: g.lines, lv: g.level, sn: g.spawnN, lt: Math.round(g.lockT * 100) / 100, o: g.over ? 1 : 0, ev: S.evq }, ch);
  if (sent) S.evq = [];
  if (g.over && !S.sentDead && !S.ended) { S.sentDead = true; if (net.host) net.over({ w: 1 }); else net.send({ k: 'dead' }); }
}
// bàn đối thủ: chép ảnh bàn nhận được vào Game "gương" (chỉ để vẽ)
export function mirror(p, s) {
  if (!p || !s || typeof s.b !== 'string') return;
  const g = p.g, b = s.b;
  for (let y = 0; y < ROWS; y++) { const row = g.board[y]; for (let x = 0; x < W; x++) { const ch = b[y * W + x]; row[x] = ch && KIND.includes(ch) ? ch : null; } }
  g.cur = Array.isArray(s.c) && KIND.includes(s.c[0]) && SHAPES[s.c[0]] ? { k: s.c[0], x: s.c[1] | 0, y: s.c[2] | 0, r: (s.c[3] | 0) & 3 } : null;
  g.hold = s.h && KIND.includes(s.h) ? s.h : null; g.canHold = !!s.ch;
  g.queue = String(s.q || '').split('').filter((k) => SHAPES[k]);
  g.pending = (Array.isArray(s.p) ? s.p : []).slice(0, 20).map((n) => ({ n: n | 0, col: 0, t: 0 }));
  g.attack = s.a | 0; g.pieces = s.n | 0; g.time = +s.tm || 0; g.lines = s.l | 0; g.level = s.lv | 0 || 1; g.spawnN = s.sn | 0; g.lockT = +s.lt || 0; g.acc = 0;
  if (s.o && !g.over) g.over = true;
  if (Array.isArray(s.ev)) for (const e of s.ev.slice(0, 30)) if (e && typeof e.type === 'string') { if (e.type === 'lock' && !Array.isArray(e.cells)) continue; g.events.push(e); }
}

// móc kiểm thử tự động
window.__t = { net, mirror,
  get S() { return S; }, get L() { return L; }, cfg, start, toMenu, layout, MISSIONS, GROUP_OF,
  press(a, i = 0) { S.players[i].ctl.press(a); }, release(a, i = 0) { S.players[i].ctl.release(a); },
  skipCount() { if (S && S.count > 0) { S.count = 0.0001; } },
  bot(on = true) { if (!S) return; const p = S.players[0]; if (on) { p.cpu = { lv: CPU[5], idx: 5, t: 0, plan: null, n: -1, rand: rng(7), think: 0.05, step: 0.01 }; } else p.cpu = null; },
  pad: () => padBtns.map((b) => ({ act: b.act, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) }))
};
