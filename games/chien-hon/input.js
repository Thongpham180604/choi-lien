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
window.addEventListener('mouseup', (e) => { keys.delete('Mouse' + e.button); if (Input.active && e.button >= 1 && e.target && e.target.id === 'cv') e.preventDefault(); }); // nút giữa / nút hông (đá): chặn cuộn tự động và lùi trang
window.addEventListener('contextmenu', (e) => { if (Input.active && e.target && e.target.id === 'cv') e.preventDefault(); });
window.addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });
// macOS: khi giữ Cmd, phím nhả ra không có keyup → xoá để khỏi bị kẹt phím
window.addEventListener('keyup', (e) => { if (e.key === 'Meta') keys.clear(); });
const GAME_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

// Bộ phím. solo: gộp cả hai bên cho một người chơi
// kick: phím ĐÁ (mới) · crouch: giữ để ngồi (S/↓ vẫn là đỡ; ngồi + đỡ = đỡ thấp). KeyX để dành cho uống thuốc ở phiêu lưu
const MAP1 = { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], crouch: ['KeyZ'], atk: ['KeyF'], kick: ['KeyR'], hvy: ['KeyG'], dodge: ['KeyH'], side: ['KeyY'], rage: ['KeyT'], s: [['Digit1'], ['Digit2'], ['Digit3'], ['Digit4']] };
const MAP2 = { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], crouch: ['KeyN', 'Numpad9'], atk: ['Comma', 'Numpad1'], kick: ['KeyM', 'Numpad8'], hvy: ['Period', 'Numpad2'], dodge: ['Slash', 'Numpad3', 'ShiftRight'], side: ['Enter', 'NumpadEnter'], rage: ['Backslash', 'Numpad0'], s: [['KeyK', 'Numpad4'], ['KeyL', 'Numpad5'], ['Semicolon', 'Numpad6'], ['Quote', 'Numpad7']] };
// 1 người trên máy tính: W A S D di chuyển (W/Space nhảy, S đỡ, Z ngồi), chuột trái đánh, C / chuột giữa / nút hông chuột đá, chuột phải đòn nặng, chiêu Q E R F
const MAPS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'Space', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], crouch: ['KeyZ'], atk: ['Mouse0', 'KeyJ', 'Numpad1'], kick: ['KeyC', 'Mouse1', 'Mouse3', 'KeyH', 'Numpad4'], hvy: ['Mouse2', 'KeyK', 'Numpad2'], dodge: ['ShiftLeft', 'ShiftRight', 'KeyL', 'Numpad3'], side: ['KeyB', 'KeyN', 'Numpad0'], rage: ['KeyV'], s: [['KeyQ', 'KeyU', 'Digit1'], ['KeyE', 'KeyI', 'Digit2'], ['KeyR', 'KeyO', 'Digit3'], ['KeyF', 'KeyP', 'Digit4']] };
export const KEYHELP = {
  solo: { side: 'B / Shift + W·S (3D)', move: 'A D (Tab: đổi mục tiêu)', jump: 'W / Space', block: 'S (giữ; Z + S: đỡ thấp)', crouch: 'Z (giữ)', atk: 'Chuột trái / J', kick: 'C / chuột giữa / H', hvy: 'Chuột phải / K', dodge: 'Shift / L', rage: 'V (khi đầy nộ)', skills: 'Q E R F (hoặc 1 2 3 4)' },
  soloEn: { side: 'B / Shift + W·S (3D)', move: 'A D (Tab: switch target)', jump: 'W / Space', block: 'S (hold; Z + S: low block)', crouch: 'Z (hold)', atk: 'Left click / J', kick: 'C / middle click / H', hvy: 'Right click / K', dodge: 'Shift / L', rage: 'V (when rage is full)', skills: 'Q E R F (or 1 2 3 4)' },
  p1: { move: 'A D', jump: 'W', block: 'S', crouch: 'Z', atk: 'F', kick: 'R', hvy: 'G', dodge: 'H', side: 'Y', rage: 'T', skills: '1 2 3 4' },
  p2: { move: '← →', jump: '↑', block: '↓', crouch: 'N (Num9)', atk: ', (Num1)', kick: 'M (Num8)', hvy: '. (Num2)', dodge: '/ (Num3)', rage: '\\ (Num0)', skills: 'K L ; \' (Num4–7)' },
  // tay cầm: X đánh · Y đá · RB đòn nặng · A nhảy · B lướt · LB đỡ · cần xuống ngồi · cần lên + đánh/đá = đòn hất · View/RT/LT/R3 chiêu 1–4 · L3 nộ
  pad: { move: 'L-stick', jump: 'A', block: 'LB', crouch: 'L-stick ↓', atk: 'X', kick: 'Y', hvy: 'RB', dodge: 'B', rage: 'L3', skills: 'View RT LT R3' }
};
// vòng for chỉ số (không tạo iterator) – apply() chạy 120 lần/giây × số người chơi
const any = (arr) => { for (let i = 0; i < arr.length; i++) if (keys.has(arr[i])) return true; return false; };
const tap = (arr) => { for (let i = 0; i < arr.length; i++) if (pressed.has(arr[i])) return true; return false; };
// khoá chuỗi nút cảm ứng dựng sẵn ('0atk', '1s2'…) – không nối chuỗi mỗi lần đọc
const TK = [0, 1].map((sd) => { const o = {}; for (const id of ['atk', 'kick', 'hvy', 'jump', 'dodge', 'block', 'rage', 's0', 's1', 's2', 's3']) o[id] = sd + id; return o; });
const ACT = ['KeyF', 'Enter'], SKA = [false, false, false, false], MS3 = MAPS.s[3].filter((k) => k !== 'KeyF');

// ---------- cảm ứng ----------
const touches = new Map(); // pointerId -> {btn} | {stick: side, t0, fx} | {none}
export const Touch = { on: false, sides: 1, btns: [], sticks: [{ id: null, ox: 0, oy: 0, x: 0, y: 0 }, { id: null, ox: 0, oy: 0, x: 0, y: 0 }], held: new Set(), tapped: new Set(), skillInfo: null,
  safe: { l: 0, r: 0, b: 0, t: 0 }, // vùng an toàn (tai thỏ, thanh home) theo đơn vị logic của canvas
  step: [0, 0], flick: [{ d: 0, t: -1e9 }, { d: 0, t: -1e9 }] };
let tCanvas = null, lastLay = null;
// đọc env(safe-area-inset-*) bằng một phần tử dò (CSS px)
let probe = null;
function safeCss() {
  if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:var(--sa-t,env(safe-area-inset-top)) var(--sa-r,env(safe-area-inset-right)) var(--sa-b,env(safe-area-inset-bottom)) var(--sa-l,env(safe-area-inset-left))'; document.body.appendChild(probe); }
  const cs = getComputedStyle(probe); return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
}
function layout(vw, vh, sides) {
  const B = [], one = sides === 1, cw = tCanvas && tCanvas.clientWidth, k = cw ? vw / cw : 1, sc = safeCss();
  // chừa tai thỏ/góc bo: lề tối thiểu 6px CSS ở cạnh bên
  // đáy: chừa trọn vạch home (nút không nằm trong vùng vuốt về màn hình chính của iOS)
  const S = Touch.safe = { l: Math.max(sc.l, 0) * k, r: Math.max(sc.r, 0) * k, b: Math.max(sc.b, 0) * k, t: sc.t * k };
  // 2 người màn dọc: mỗi người nửa bề ngang hẹp → cụm nút cao (3 cột, xếp lên trên) thay vì thu nhỏ nút; màn ngang: thu nhỏ vừa đủ để hai cụm không chạm nhau
  const tall = !one && vh > vw;
  // cỡ nút theo KÍCH THƯỚC THẬT (px CSS ≈ mm trên mọi máy), không theo đơn vị logic: máy tính bảng / laptop cảm ứng có 1 đơn vị logic = 1,2–1,5 px CSS
  // → trước đây nút to gấp đôi điện thoại và cụm nút trải 540 px, ngón cái không với tới. Điện thoại (≈0,7 px CSS/đơn vị) giữ nguyên.
  // điện thoại rất nhỏ (iPhone SE đời đầu xoay ngang: 1 đơn vị logic ≈ 0,59 px CSS) → phóng nút tới ~1,2 lần để nút nhỏ nhất vẫn ≥ 40 px CSS
  const phn = !!(window.ChOrient && ChOrient.phone), phys = cw ? (phn ? Math.max(1, Math.min(1.2, 0.68 * k)) : Math.min(1, Math.max(0.5, 0.85 * k))) : 1;
  const R0 = phys * (one ? 1 : tall ? Math.max(0.8, Math.min(1, ((vw - S.l - S.r) / 2 - 6) / 274)) : Math.max(0.8, Math.min(0.94, (vw - S.l - S.r) / 2 / 380)));
  Touch.stickR = 70;
  for (let s = 0; s < sides; s++) {
    const R = R0, rightSide = one || s === 1, ox = rightSide ? vw - S.r : S.l, dir = rightSide ? -1 : 1;
    const P = (dx, dy) => [ox + dir * dx * R, vh - S.b - dy * R];
    const add = (id, dx, dy, r, label) => { const [x, y] = P(dx, dy); B.push({ id, side: s, key: s + id, x, y, r: r * R, label }); };
    if (tall) {
      add('atk', 64, 84, 44, '⚔'); add('kick', 168, 62, 36, '🦶'); add('block', 244, 46, 30, '🛡'); add('hvy', 238, 132, 30, '💥'); add('dodge', 156, 152, 30, '➶'); add('jump', 62, 196, 32, '⤒'); add('rage', 56, 300, 30, '🔥');
      const sk = [[236, 218], [152, 240], [236, 302], [140, 324]];
      for (let i = 0; i < 4; i++) add('s' + i, sk[i][0], sk[i][1], 30, String(i + 1));
      continue;
    }
    // [w27] 1 người: cụm nút kiểu game đối kháng trên điện thoại, đo bằng px CSS thật (không phụ thuộc độ phân giải canvas):
    // ĐÁNH Ø≈104 ở góc phải dưới, vòng trong ĐÁ / LƯỚT / NHẢY Ø 72–80 ôm quanh, vòng ngoài ĐỠ / NẶNG / 4 CHIÊU Ø 62–68 xếp vòng cung lên trên-trái,
    // NỘ ở góc trên. Khe giữa các nút ≥ 10 px. Màn càng cao (iPad) nút càng to (tới ×1,28).
    if (one && cw) {
      const shortCss = Math.min(vw, vh) / k, G = Math.max(0.92, Math.min(1.28, shortCss / 390)), Rc = k * G;
      const addC = (id, dx, dy, r, label) => { B.push({ id, side: s, key: s + id, x: ox - dx * Rc, y: vh - S.b - dy * Rc, r: r * Rc, label }); };
      addC('atk', 78, 76, 52, '⚔'); addC('kick', 182, 64, 40, '🦶'); addC('jump', 74, 184, 36, '⤒'); addC('dodge', 168, 162, 36, '➶');
      addC('block', 280, 52, 32, '🛡'); addC('hvy', 266, 134, 32, '💥'); addC('rage', 40, 284, 28, '🔥');
      const sk = [[250, 216], [178, 252], [104, 274], [334, 176]];
      for (let i = 0; i < 4; i++) addC('s' + i, sk[i][0], sk[i][1], 31, String(i + 1));
      Touch.stickR = 62 * Rc; // cần nổi bên trái: đế Ø≈124 px
      continue;
    }
    // [w27] 2 người cùng máy (ngang): mỗi người nửa màn → cụm gọn hơn (bề ngang ≈ 70% nửa màn, chừa chỗ đặt cần), nút chính Ø ≥ 86, phụ ≥ 48 px
    if (!one && !tall && cw) {
      const shortCss = Math.min(vw, vh) / k, halfCss = (vw - S.l - S.r) / 2 / k;
      const G = Math.max(0.8, Math.min(1.15, shortCss / 430, halfCss / 470)), Rc = k * G;
      const addC = (id, dx, dy, r, label) => { B.push({ id, side: s, key: s + id, x: ox + dir * dx * Rc, y: vh - S.b - dy * Rc, r: r * Rc, label }); };
      addC('atk', 70, 72, 48, '⚔'); addC('kick', 168, 60, 36, '🦶'); addC('jump', 64, 172, 34, '⤒'); addC('dodge', 156, 152, 32, '➶');
      addC('block', 252, 52, 30, '🛡'); addC('hvy', 244, 128, 30, '💥'); addC('rage', 30, 300, 27, '🔥');
      const sk = [[228, 204], [160, 238], [92, 260], [300, 168]];
      for (let i = 0; i < 4; i++) addC('s' + i, sk[i][0], sk[i][1], 28, String(i + 1));
      Touch.stickR = 56 * Rc;
      continue;
    }
    // cụm nút: ĐÁNH to ở góc, ĐÁ ngay cạnh; nặng / lướt / nhảy / đỡ vòng quanh, chiêu ở vòng ngoài
    add('atk', 86, 86, 46, '⚔'); add('kick', 190, 66, 38, '🦶'); add('hvy', 262, 132, 30, '💥'); add('jump', 70, 196, 32, '⤒'); add('dodge', 168, 160, 30, '➶'); add('block', 286, 48, 30, '🛡'); add('rage', 44, 290, 30, '🔥');
    // điện thoại (1 người): nút chiêu to hơn (r 34) và lùi ra ngoài một chút – dễ bấm, số hồi chiêu đọc được
    const ph = one && window.ChOrient && ChOrient.phone, sk = ph ? [[330, 182], [266, 224], [194, 258], [118, 288]] : [[324, 178], [262, 216], [192, 250], [118, 282]];
    for (let i = 0; i < 4; i++) add('s' + i, sk[i][0], sk[i][1] + (one ? 0 : 20), ph ? 34 : 30, String(i + 1));
  }
  Touch.btns = B;
  // đổi hướng màn hình / kích thước: nhả mọi ngón đang giữ (toạ độ cũ không còn đúng, tránh kẹt nút)
  // chỉ nhả khi đổi hướng / số người / cỡ đổi > 12%: thanh công cụ Safari hiện-ẩn (chạm gần mép khi cầm ngang) làm khung đổi vài chục px
  // → trước đây ngón đang giữ cần/nút bị nhả giữa trận (mất lệnh đi). Cỡ đổi nhỏ: giữ nguyên, toạ độ cần tự khớp ở lần move kế tiếp
  const P0 = lastLay; if (P0 && (P0[2] !== sides || (P0[0] > P0[1]) !== (vw > vh) || Math.abs(vw / P0[0] - 1) > 0.12 || Math.abs(vh / P0[1] - 1) > 0.12)) releaseAll(); else if (P0 && (P0[0] !== vw || P0[1] !== vh)) for (const st of Touch.sticks) st.re = 1; lastLay = [vw, vh, sides];
}
export function touchLayout(vw, vh, sides) { Touch.sides = sides; layout(vw, vh, sides); }
// nhả tất cả: dùng khi rời tab, mất focus, xoay màn hình (iOS đôi khi không gửi pointercancel)
export function releaseAll() {
  touches.clear(); Touch.held.clear(); for (const st of Touch.sticks) st.id = null; Touch.step[0] = Touch.step[1] = 0;
}
// pad: vùng nhận thêm quanh nút. Trượt tay giữa các nút ở cụm phải (ngón cái chạm lệch) → nhận nút gần nhất trong r + 30 (trừ NỘ: không bật nộ nhầm)
function hitBtn(x, y, pad = 14) { let best = null, bd = 1e9; for (const b of Touch.btns) { const d = Math.hypot(x - b.x, y - b.y) - b.r; if (d < (b.id === 'rage' ? 14 : Math.max(pad, b.r * 0.22)) && d < bd) { bd = d; best = b; } } return best; }
// vuốt ngắn (<0,45 s từ lúc chạm tới lúc nhấc) · lần 2: ngón CHẠM XUỐNG trong 0,34 s sau lần nhấc trước (tính theo lúc chạm, không theo lúc vượt ngưỡng:
// máy giật khung làm sự kiện move tới trễ vẫn nhận bước lướt – trước đây mất lệnh khi khung hình chậm)
const FLICK_MS = 450, FLICK_GAP = 340, FLICK_DX = 26;
export function bindTouch(canvas, toLogical, isActive) {
  tCanvas = canvas;
  const down = (e) => {
    if (!isActive()) return; if (e.pointerType === 'mouse') return; Touch.on = true; e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* */ }
    const [x, y] = toLogical(e.clientX, e.clientY), vw = toLogical.vw();
    const right = Touch.sides === 1 ? x > vw * 0.55 : false, b = hitBtn(x, y) || (right ? hitBtn(x, y, 30) : null);
    if (b) { touches.set(e.pointerId, { btn: b }); Touch.held.add(b.side + b.id); Touch.tapped.add(b.side + b.id); return; }
    const side = Touch.sides === 1 ? 0 : (x < vw / 2 ? 0 : 1), st = Touch.sticks[side];
    if (Touch.sides === 1 && x > vw * 0.55) { touches.set(e.pointerId, { none: 1 }); return; }
    if (st.id == null) { const now = performance.now(), F = Touch.flick[side]; st.id = e.pointerId; st.re = 0; st.ox = x; st.oy = y; st.x = x; st.y = y; touches.set(e.pointerId, { stick: side, t0: now, fx: 0, ch: F.d && now - F.t < FLICK_GAP ? F.d : 0 }); }
    else touches.set(e.pointerId, { none: 1 });
  };
  const move = (e) => { const t = touches.get(e.pointerId); if (!t) return; e.preventDefault(); if (t.stick == null) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null, last = evs && evs.length ? evs[evs.length - 1] : e;
    const [x, y] = toLogical(last.clientX, last.clientY), st = Touch.sticks[t.stick]; if (st.id !== e.pointerId) return;
    if (st.re) { st.ox = x - (st.x - st.ox); st.oy = y - (st.y - st.oy); st.re = 0; } // khung vừa co giãn: giữ nguyên độ lệch cần, chỉ dời tâm theo ngón
    st.x = x; st.y = y; const dx = x - st.ox, dy = y - st.oy, d = Math.hypot(dx, dy), m = Touch.stickR || 70; if (d > m) { st.ox = x - dx / d * m; st.oy = y - dy / d * m; }
    // vuốt nhanh lần 2 cùng hướng ngay sau lần 1 → bước lướt
    const sd = dx > FLICK_DX ? 1 : dx < -FLICK_DX ? -1 : 0;
    if (sd && !t.fx) { t.fx = sd; const F = Touch.flick[t.stick]; if (t.ch === sd && performance.now() - t.t0 < FLICK_MS) { Touch.step[t.stick] = sd; F.d = 0; F.t = -1e9; t.used = 1; } }
  };
  const up = (e) => { const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId); if (t.btn) Touch.held.delete(t.btn.side + t.btn.id);
    if (t.stick != null) { const st = Touch.sticks[t.stick]; if (st.id === e.pointerId) st.id = null; const now = performance.now(), F = Touch.flick[t.stick];
      if (t.fx && !t.used && now - t.t0 < FLICK_MS) { F.d = t.fx; F.t = now; } else { F.d = 0; F.t = -1e9; } } };
  canvas.addEventListener('pointerdown', down, { passive: false }); canvas.addEventListener('pointermove', move, { passive: false });
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  canvas.style.touchAction = 'none';
  // iOS Safari: chặn mặc định của touchstart trên khung đấu (preventDefault ở pointerdown không đủ trên iOS) → không kính lúp/chọn chữ khi giữ lâu,
  // không phóng to khi chạm đúp, không sinh sự kiện chuột giả. Chỉ khi đang đấu: ở menu/màn demo canvas vẫn như thường.
  canvas.addEventListener('touchstart', (e) => { if (isActive() && e.cancelable) e.preventDefault(); }, { passive: false });
}
// không giữ nút/cần khi rời tab, mất focus, ẩn trang, xoay máy
window.addEventListener('blur', releaseAll);
window.addEventListener('pagehide', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
window.addEventListener('orientationchange', releaseAll);
// SDK chặn phóng to bằng preventDefault ở touchend; khi sự kiện không huỷ được (đang cuộn) Chrome báo lỗi
// "Ignored attempt to cancel a touchend…". Chặn thì vô ích nên không cho nó tới trình nghe đó (chống zoom đã có touch-action trong CSS).
window.addEventListener('touchend', (e) => { if (!e.cancelable) e.stopPropagation(); }, true);
// chặn menu ngữ cảnh / kính lúp khi giữ lâu trên khung đấu
window.addEventListener('contextmenu', (e) => { if (e.target && e.target.id === 'cv') e.preventDefault(); });

// ---------- tay cầm ----------
const padPrev = [{}, {}], TRIG = [['s1', 7], ['s2', 6]];
// chỗ tay cầm thứ i = tay cầm ĐANG CẮM thứ i (rút ra cắm lại, Bluetooth hay nhận lại ở chỉ số 1, 2… → vẫn điều khiển được P1)
// getGamepads() khá tốn trên Chrome điện thoại → chỉ gọi khi đã từng có tay cầm (gamepadconnected bắn khi bấm nút đầu tiên)
let padN = 0;
window.addEventListener('gamepadconnected', () => { padN++; }); window.addEventListener('gamepaddisconnected', () => { padN = Math.max(0, padN - 1); });
function nthPad(i) { if (!padN) return null; const gs = navigator.getGamepads ? navigator.getGamepads() : null; if (!gs) return null; let n = 0; for (const g of gs) if (g && g.connected !== false) { if (n === i) return g; n++; } return null; }
function readPad(i) {
  const g = nthPad(i); if (!g) { padPrev[i] = {}; return null; }
  const B = (n) => !!(g.buttons[n] && g.buttons[n].pressed), prev = padPrev[i], now = {};
  const names = { jump: [0, 12], dodge: [1], atk: [2], kick: [3], hvy: [5], block: [4], rage: [10], s0: [8], s1: [7], s2: [6], s3: [11], start: [9] };
  for (const k in names) now[k] = names[k].some(B);
  // cò analog (RT/LT = chiêu): trình duyệt báo 'pressed' từ ~10 % hành trình → chạm nhẹ cũng bung chiêu. Phải bóp quá nửa (nhả dưới 30 %)
  for (const [k, n] of TRIG) { const q = g.buttons[n], v = q ? Math.max(q.value || 0, q.pressed && q.value == null ? 1 : 0) : 0; now[k] = v > (prev[k] ? 0.3 : 0.5); }
  const a0 = g.axes[0] || 0, dz = prev.__x ? 0.18 : 0.25, ax = Math.abs(a0) > dz ? Math.sign(a0) * Math.min(1, Math.max(0.3, (Math.abs(a0) - 0.15) / 0.6)) : (B(14) ? -1 : B(15) ? 1 : 0), ay = g.axes[1] > 0.55 || B(13), y = g.axes[1] || 0;
  // ngồi: cần kéo xuống rõ (không ngồi nhầm khi đi chéo) · lên: cần kéo lên (A/d-pad lên vẫn là nhảy)
  // ngồi / lên có trễ: vào 0,6 ra 0,45 (cần analog rung quanh ngưỡng không làm nhân vật đứng lên ngồi xuống liên tục)
  const hc = prev.__c ? 0.45 : 0.6, hu = prev.__u ? 0.45 : 0.6, crouch = B(13) || (y > hc && Math.abs(g.axes[0]) < y), upv = y < -hu && Math.abs(g.axes[0]) < -y; now.__c = crouch; now.__u = upv; now.__x = Math.abs(a0) > dz;
  const r = { mx: ax, down: ay, crouch, up: upv, held: now, tap: {} }; for (const k in names) r.tap[k] = now[k] && !prev[k]; padPrev[i] = now; return r;
}

const dbl = {};
export const Input = {
  active: false,
  // ghi lệnh vào f.in; who: 'solo' | 'p1' | 'p2'
  apply(f, who, padIdx) {
    const M = who === 'p1' ? MAP1 : who === 'p2' ? MAP2 : MAPS, inp = f.in, side = who === 'p2' ? 1 : 0;
    let mx = (any(M.right) ? 1 : 0) - (any(M.left) ? 1 : 0);
    let jump = tap(M.up), up = any(M.up), down = any(M.down) || any(M.crouch), crouch = any(M.crouch), atk = tap(M.atk), atkH = any(M.atk), kick = tap(M.kick), kickH = any(M.kick), hvy = tap(M.hvy), hvyH = any(M.hvy), dodge = tap(M.dodge), block = any(M.down), rage = tap(M.rage);
    const s = SKA; for (let i = 0; i < 4; i++) s[i] = tap(M === MAPS && i === 3 && Input.nearAct ? MS3 : M.s[i]);
    // cảm ứng
    if (Touch.on) { const st = Touch.sticks[Touch.sides === 1 ? 0 : side];
      if (st.id != null) { const dx = st.x - st.ox, dy = st.y - st.oy, H = st.hy || (st.hy = { x: 0, c: 0, u: 0 }), adx = Math.abs(dx);
        // vùng chết có trễ (hysteresis): vào 9 px, ra 5 px – ngón tay rung nhẹ không làm nhân vật nhích/đứng giật; hết tốc ở 40 px (đường cong mềm ở đầu)
        if (adx > (H.x ? 5 : 9)) { H.x = 1; const u = Math.min(1, (adx - 5) / 35); mx = Math.sign(dx) * Math.max(0.35, u * (0.6 + 0.4 * u)); } else H.x = 0;
        if (dy > 40) down = true;
        // kéo hẳn xuống (gần thẳng đứng) = ngồi; kéo hẳn lên = hướng lên (lên + đánh/đá = đòn hất, nút ⤒ mới là nhảy) – cũng có trễ để không chập chờn ngồi/đứng
        if (dy > (H.c ? 32 : 42) && dy > adx * (H.c ? 0.6 : 0.8)) { H.c = 1; crouch = true; mx = 0; } else H.c = 0;
        if (dy < -(H.u ? 32 : 42) && -dy > adx * (H.u ? 0.6 : 0.8)) { H.u = 1; up = true; } else H.u = 0; }
      else if (st.hy) st.hy.x = st.hy.c = st.hy.u = 0;
      const K = TK[side], Tp = Touch.tapped, Hl = Touch.held;
      if (Tp.has(K.atk)) atk = true; if (Hl.has(K.atk)) atkH = true; if (Tp.has(K.kick)) kick = true; if (Hl.has(K.kick)) kickH = true; if (Tp.has(K.hvy)) hvy = true; if (Hl.has(K.hvy)) hvyH = true; if (Tp.has(K.jump)) jump = true; if (Tp.has(K.dodge)) dodge = true; if (Hl.has(K.block)) block = true; if (Tp.has(K.rage)) rage = true;
      if (Tp.has(K.s0)) s[0] = true; if (Tp.has(K.s1)) s[1] = true; if (Tp.has(K.s2)) s[2] = true; if (Tp.has(K.s3)) s[3] = true;
      const ss = Touch.sides === 1 ? 0 : side; if (Touch.step[ss]) { inp.step = Touch.step[ss]; Touch.step[ss] = 0; } }
    const pd = padIdx != null ? readPad(padIdx) : null;
    if (pd) { if (pd.mx) mx = pd.mx; if (pd.down) down = true; if (pd.crouch) { crouch = true; mx = 0; } if (pd.up) up = true; if (pd.tap.jump) jump = true; if (pd.tap.atk) atk = true; if (pd.held.atk) atkH = true; if (pd.tap.kick) kick = true; if (pd.held.kick) kickH = true; if (pd.tap.hvy) hvy = true; if (pd.held.hvy) hvyH = true; if (pd.tap.dodge) dodge = true; if (pd.tap.rage) rage = true; if (pd.held.block) block = true; for (let i = 0; i < 4; i++) if (pd.tap['s' + i]) s[i] = true; if (pd.tap.start && window.Hub) Hub.pause(); }
    // (3D) lách ngang: phím Lách (B/N · P1 Y · P2 Enter) hoặc Né + giữ lên/xuống (cần cảm ứng, tay cầm, phím) → rời đường đấu vào trong (−) / ra ngoài (+)
    if (Input.side3) { let sd = M.side && tap(M.side) ? (down ? 1 : -1) : 0; if (!sd && dodge && (up || down)) sd = down ? 1 : -1; if (sd) { inp.side = sd; dodge = false; if (up) jump = false; } }
    // nhấn đúp hướng (phím, cần analog, cần cảm ứng) trong 0,26 giây → bước lướt theo hướng đó
    { const D = dbl[who] || (dbl[who] = { d: 0, ld: 0, lt: -1e9 }), sd = mx > 0.55 ? 1 : mx < -0.55 ? -1 : Math.abs(mx) < 0.3 ? 0 : D.d, now = performance.now();
      if (sd && sd !== D.d) { if (sd === D.ld && now - D.lt < 260) { inp.step = sd; D.lt = -1e9; } else { D.ld = sd; D.lt = now; } } D.d = sd; }
    // hướng tính tại lúc bấm (kể cả khi bấm trong lúc khựng đòn / đang thu đòn): logic dùng ảnh chụp này khi lệnh đệm được thực hiện
    if (atk || kick || hvy) { inp.pd = { mx, up, crouch: crouch && !jump, block: block && !jump, down }; inp.lb = kick && !atk ? 'kick' : atk && !kick ? 'atk' : inp.lb; } // lb: nút bấm sau cùng (hai nút trong cùng một lúc khựng đòn vẫn giữ đúng thứ tự)
    inp.mx = mx; inp.down = down; inp.up = up; inp.crouch = crouch && !jump; inp.block = block && !jump; inp.atkH = atkH; inp.kickH = kickH; inp.hvyH = hvyH;
    if (jump) inp.jump = true; if (atk) inp.atk = true; if (kick) inp.kick = true; if (hvy) inp.hvy = true; if (dodge) inp.dodge = true; if (rage) inp.rage = true; for (let i = 0; i < 4; i++) if (s[i]) inp.s[i] = true;
  },
  // tay cầm: Start khi đang dừng trận = chơi tiếp (Input.apply không chạy lúc dừng nên đọc riêng; cạnh lên, không lặp)
  padStart() { let r = false; for (let i = 0; i < 2; i++) { const g = nthPad(i); const on = !!(g && g.buttons[9] && g.buttons[9].pressed); if (on && !padPrev[i].start) r = true; padPrev[i].start = on; } return r; },
  interact() { return tap(ACT) || Touch.tapped.has('0act'); },
  key(code) { return pressed.has(code); },
  nearAct: false, side3: false,
  endFrame() { pressed.clear(); Touch.tapped.clear(); Touch.step[0] = Touch.step[1] = 0; Input.nearAct = false; }
};
// xoay khung (tự xoay bật/tắt, máy dọc ↔ ngang) → nhả hết; khung chỉ co giãn chút ít (thanh Safari, bàn phím) → giữ ngón đang bấm
if (window.ChOrient) { const kf = (O) => O.rot + ':' + (O.w > O.h); let pr = kf(ChOrient); ChOrient.onChange((O) => { const k = kf(O); if (k !== pr) releaseAll(); pr = k; }); }
