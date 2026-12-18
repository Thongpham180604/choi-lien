// Chiến Hồn – điều khiển: bàn phím (1 hoặc 2 người), cảm ứng đa điểm vẽ trên canvas, tay cầm.
const keys = new Set(), pressed = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (!keys.has(e.code)) pressed.add(e.code); keys.add(e.code);
  if (GAME_KEYS.has(e.code) && Input.active) e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
// chuột trên khung đấu (chỉ chuột thật, không phải chạm)
// mousedown/mouseup bắn cho từng nút riêng (pointerdown bỏ qua nút thứ hai khi đang giữ nút khác)
window.addEventListener('mousedown', (e) => { if (!Input.active || !e.target || e.target.id !== 'cv' || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) return; const c = 'Mouse' + e.button; if (!keys.has(c)) pressed.add(c); keys.add(c); e.preventDefault(); });
window.addEventListener('mouseup', (e) => keys.delete('Mouse' + e.button));
window.addEventListener('contextmenu', (e) => { if (Input.active && e.target && e.target.id === 'cv') e.preventDefault(); });
window.addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });
// macOS: khi giữ Cmd, phím nhả ra không có keyup → xoá để khỏi bị kẹt phím
window.addEventListener('keyup', (e) => { if (e.key === 'Meta') keys.clear(); });
const GAME_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

// Bộ phím. solo: gộp cả hai bên cho một người chơi
const MAP1 = { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], atk: ['KeyF'], hvy: ['KeyG'], dodge: ['KeyH'], rage: ['KeyT'], s: [['Digit1'], ['Digit2'], ['Digit3'], ['Digit4']] };
const MAP2 = { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], atk: ['Comma', 'Numpad1'], hvy: ['Period', 'Numpad2'], dodge: ['Slash', 'Numpad3', 'ShiftRight'], rage: ['Backslash', 'Numpad0'], s: [['KeyK', 'Numpad4'], ['KeyL', 'Numpad5'], ['Semicolon', 'Numpad6'], ['Quote', 'Numpad7']] };
// 1 người trên máy tính: W A S D di chuyển (W/Space nhảy, S đỡ), chuột trái đánh, chuột phải đòn nặng, chiêu Q E R F
const MAPS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'Space', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], atk: ['Mouse0', 'KeyJ', 'Numpad1'], hvy: ['Mouse2', 'KeyK', 'Numpad2'], dodge: ['ShiftLeft', 'ShiftRight', 'KeyL', 'Numpad3'], rage: ['KeyV'], s: [['KeyQ', 'KeyU', 'Digit1'], ['KeyE', 'KeyI', 'Digit2'], ['KeyR', 'KeyO', 'Digit3'], ['KeyF', 'KeyP', 'Digit4']] };
export const KEYHELP = {
  solo: { move: 'A D (Tab: đổi mục tiêu)', jump: 'W / Space', block: 'S (giữ)', atk: 'Chuột trái / J', hvy: 'Chuột phải / K', dodge: 'Shift / L', rage: 'V (khi đầy nộ)', skills: 'Q E R F (hoặc 1 2 3 4)' },
  p1: { move: 'A D', jump: 'W', block: 'S', atk: 'F', hvy: 'G', dodge: 'H', rage: 'T', skills: '1 2 3 4' },
  p2: { move: '← →', jump: '↑', block: '↓', atk: ', (Num1)', hvy: '. (Num2)', dodge: '/ (Num3)', rage: '\\ (Num0)', skills: 'K L ; \' (Num4–7)' }
};
const any = (arr) => { for (const k of arr) if (keys.has(k)) return true; return false; };
const tap = (arr) => { for (const k of arr) if (pressed.has(k)) return true; return false; };

// ---------- cảm ứng ----------
const touches = new Map(); // pointerId -> {x,y,ox,oy,btn,side}
export const Touch = { on: false, sides: 1, btns: [], sticks: [{ id: null, ox: 0, oy: 0, x: 0, y: 0 }, { id: null, ox: 0, oy: 0, x: 0, y: 0 }], held: new Set(), tapped: new Set(), skillInfo: null };
function layout(vw, vh, sides) {
  const B = [], one = sides === 1;
  for (let s = 0; s < sides; s++) {
    const R = one ? 1 : 0.8, rightSide = one || s === 1, ox = rightSide ? vw : 0, dir = rightSide ? -1 : 1;
    const P = (dx, dy) => [ox + dir * dx * R, vh - dy * R];
    const add = (id, dx, dy, r, label) => { const [x, y] = P(dx, dy); B.push({ id, side: s, x, y, r: r * R, label }); };
    add('atk', 86, 86, 46, '⚔'); add('hvy', 186, 62, 32, '💥'); add('jump', 70, 196, 32, '⤒'); add('dodge', 168, 160, 30, '➶'); add('block', 270, 52, 30, '🛡'); add('rage', 46, 282, 24, '🔥');
    const sk = [[256, 140], [300, 220], [214, 248], [130, 286]];
    for (let i = 0; i < 4; i++) add('s' + i, sk[i][0], sk[i][1] + (one ? 0 : 20), 30, String(i + 1));
  }
  Touch.btns = B;
}
export function touchLayout(vw, vh, sides) { Touch.sides = sides; layout(vw, vh, sides); }
function hitBtn(x, y) { let best = null, bd = 1e9; for (const b of Touch.btns) { const d = Math.hypot(x - b.x, y - b.y); if (d < b.r + 14 && d < bd) { bd = d; best = b; } } return best; }
export function bindTouch(canvas, toLogical, isActive) {
  const down = (e) => {
    if (!isActive()) return; if (e.pointerType === 'mouse') return; Touch.on = true; e.preventDefault();
    const [x, y] = toLogical(e.clientX, e.clientY), vw = toLogical.vw();
    const b = hitBtn(x, y);
    if (b) { touches.set(e.pointerId, { btn: b }); Touch.held.add(b.side + b.id); Touch.tapped.add(b.side + b.id); return; }
    const side = Touch.sides === 1 ? 0 : (x < vw / 2 ? 0 : 1), st = Touch.sticks[side];
    if (Touch.sides === 1 && x > vw * 0.55) { touches.set(e.pointerId, { none: 1 }); return; }
    if (st.id == null) { st.id = e.pointerId; st.ox = x; st.oy = y; st.x = x; st.y = y; touches.set(e.pointerId, { stick: side }); }
  };
  const move = (e) => { const t = touches.get(e.pointerId); if (!t) return; e.preventDefault(); const [x, y] = toLogical(e.clientX, e.clientY);
    if (t.stick != null) { const st = Touch.sticks[t.stick]; st.x = x; st.y = y; const dx = x - st.ox, dy = y - st.oy, d = Math.hypot(dx, dy), m = 70; if (d > m) { st.ox = x - dx / d * m; st.oy = y - dy / d * m; } }
    else if (t.btn && t.btn.id === 'atk') {} };
  const up = (e) => { const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId); if (t.btn) Touch.held.delete(t.btn.side + t.btn.id); if (t.stick != null) { const st = Touch.sticks[t.stick]; st.id = null; } };
  canvas.addEventListener('pointerdown', down, { passive: false }); canvas.addEventListener('pointermove', move, { passive: false });
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  canvas.style.touchAction = 'none';
}

// ---------- tay cầm ----------
const padPrev = [{}, {}];
function readPad(i) {
  const g = navigator.getGamepads ? navigator.getGamepads()[i] : null; if (!g) return null;
  const B = (n) => !!(g.buttons[n] && g.buttons[n].pressed), prev = padPrev[i], now = {};
  const names = { jump: [0, 12], dodge: [1], atk: [2], hvy: [3], block: [4], rage: [10], s0: [5], s1: [7], s2: [6], s3: [11], start: [9] };
  for (const k in names) now[k] = names[k].some(B);
  const ax = Math.abs(g.axes[0]) > 0.25 ? g.axes[0] : (B(14) ? -1 : B(15) ? 1 : 0), ay = g.axes[1] > 0.55 || B(13);
  const r = { mx: ax, down: ay, held: now, tap: {} }; for (const k in now) r.tap[k] = now[k] && !prev[k]; padPrev[i] = now; return r;
}

const dbl = {};
export const Input = {
  active: false,
  // ghi lệnh vào f.in; who: 'solo' | 'p1' | 'p2'
  apply(f, who, padIdx) {
    const M = who === 'p1' ? MAP1 : who === 'p2' ? MAP2 : MAPS, inp = f.in, side = who === 'p2' ? 1 : 0;
    let mx = (any(M.right) ? 1 : 0) - (any(M.left) ? 1 : 0);
    let jump = tap(M.up), down = any(M.down), atk = tap(M.atk), atkH = any(M.atk), hvy = tap(M.hvy), hvyH = any(M.hvy), dodge = tap(M.dodge), block = any(M.down), rage = tap(M.rage);
    const s = [0, 1, 2, 3].map((i) => tap(M === MAPS && i === 3 && Input.nearAct ? M.s[i].filter((k) => k !== 'KeyF') : M.s[i]));
    // cảm ứng
    if (Touch.on) { const st = Touch.sticks[Touch.sides === 1 ? 0 : side];
      if (st.id != null) { const dx = st.x - st.ox, dy = st.y - st.oy; if (Math.abs(dx) > 12) mx = Math.max(-1, Math.min(1, dx / 50)); if (dy > 40) down = true; }
      const T = (id) => Touch.tapped.has(side + id), Hd = (id) => Touch.held.has(side + id);
      if (T('atk')) atk = true; if (Hd('atk')) atkH = true; if (T('hvy')) hvy = true; if (Hd('hvy')) hvyH = true; if (T('jump')) jump = true; if (T('dodge')) dodge = true; if (Hd('block')) block = true; if (T('rage')) rage = true;
      for (let i = 0; i < 4; i++) if (T('s' + i)) s[i] = true; }
    const pd = padIdx != null ? readPad(padIdx) : null;
    if (pd) { if (pd.mx) mx = pd.mx; if (pd.down) down = true; if (pd.tap.jump) jump = true; if (pd.tap.atk) atk = true; if (pd.held.atk) atkH = true; if (pd.tap.hvy) hvy = true; if (pd.held.hvy) hvyH = true; if (pd.tap.dodge) dodge = true; if (pd.tap.rage) rage = true; if (pd.held.block) block = true; for (let i = 0; i < 4; i++) if (pd.tap['s' + i]) s[i] = true; if (pd.tap.start && window.Hub) Hub.pause(); }
    // nhấn đúp hướng (phím, cần analog, cần cảm ứng) trong 0,26 giây → bước lướt theo hướng đó
    { const D = dbl[who] || (dbl[who] = { d: 0, ld: 0, lt: -1e9 }), sd = mx > 0.55 ? 1 : mx < -0.55 ? -1 : Math.abs(mx) < 0.3 ? 0 : D.d, now = performance.now();
      if (sd && sd !== D.d) { if (sd === D.ld && now - D.lt < 260) { inp.step = sd; D.lt = -1e9; } else { D.ld = sd; D.lt = now; } } D.d = sd; }
    inp.mx = mx; inp.down = down; inp.block = block && !jump; inp.atkH = atkH; inp.hvyH = hvyH;
    if (jump) inp.jump = true; if (atk) inp.atk = true; if (hvy) inp.hvy = true; if (dodge) inp.dodge = true; if (rage) inp.rage = true; for (let i = 0; i < 4; i++) if (s[i]) inp.s[i] = true;
  },
  interact() { const r = tap(['KeyF', 'Enter']) || Touch.tapped.has('0act'); return r; },
  key(code) { return pressed.has(code); },
  nearAct: false,
  endFrame() { pressed.clear(); Touch.tapped.clear(); Input.nearAct = false; }
};
