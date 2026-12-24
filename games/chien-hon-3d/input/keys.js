// Bàn phím, chuột, cảm ứng, tay cầm → f.in của lõi trận đấu. Cùng cách bấm với bản 2D, thêm né ngang.
const MAP = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'Space', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], crouch: ['KeyZ'], atk: ['Mouse0', 'KeyJ', 'Numpad1'], kick: ['KeyC', 'Mouse1', 'KeyH', 'Numpad4'], hvy: ['Mouse2', 'KeyK', 'Numpad2'],
  dodge: ['ShiftLeft', 'ShiftRight', 'KeyL', 'Numpad3'], side: ['KeyX', 'KeyN', 'Numpad0'], rage: ['KeyV'], s0: ['KeyQ', 'KeyU', 'Digit1'], s1: ['KeyE', 'KeyI', 'Digit2'], s2: ['KeyR', 'KeyO', 'Digit3'], s3: ['KeyF', 'KeyP', 'Digit4']
};
const GAME = new Set(Object.values(MAP).flat()), held = new Set(), taps = new Set();
// gamepad chuẩn: A nhảy, B né, X đánh, Y đá, RB nặng, LB đỡ, RT/LT/R3/View chiêu, L3 nộ, D-pad lên/xuống + B lách
const PAD = { up: [0], dodge: [1], atk: [2], kick: [3], block: [4], hvy: [5], s1: [6], s0: [7], s3: [8], rage: [10], s2: [11] };
let pPrev = [], stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, lastDir = null;
export const Input = { active: false, touch: false, pad: false, onPause: null, onAny: null,
  clear() { held.clear(); taps.clear(); stick.id = null; stick.x = stick.y = 0; },
  press(k) { taps.add(k); held.add(k); }, release(k) { held.delete(k); },
  apply(f) {
    const I = f.in, any = (k) => MAP[k].some((c) => held.has(c)) || held.has('t:' + k), tap = (k) => MAP[k].some((c) => taps.has(c)) || taps.has('t:' + k);
    let mx = (any('right') ? 1 : 0) - (any('left') ? 1 : 0), up = any('up'), jump = tap('up'), down = any('down') || any('crouch'), crouch = any('crouch'), block = any('down') || held.has('t:block'), dodge = tap('dodge'), side = tap('side') ? (down ? 1 : -1) : 0;
    if (!side && MAP.dodge.some((c) => held.has(c))) { if (MAP.up.some((c) => taps.has(c))) { side = -1; jump = false; dodge = false; } else if (MAP.down.some((c) => taps.has(c))) { side = 1; dodge = false; } }
    const o = {}; for (const k of ['atk', 'kick', 'hvy', 'rage', 's0', 's1', 's2', 's3']) o[k] = tap(k); let aH = any('atk'), kH = any('kick'), hH = any('hvy');
    if (stick.id !== null) { const dx = stick.x, dy = stick.y, a = Math.abs(dx); if (a > 0.2) mx = Math.sign(dx) * Math.max(0.4, Math.min(1, a * 1.25)); if (dy < -0.62 && !stick.u) { stick.u = 1; jump = true; } if (dy > -0.4) stick.u = 0; if (dy < -0.5) up = true; if (dy > 0.6 && a < 0.55) { crouch = down = true; } }
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g && g.connected && g.mapping === 'standard') : null;
    if (gp) { const B = gp.buttons.map((b) => b.pressed || b.value > 0.5), t = (k) => PAD[k].some((i) => B[i] && !pPrev[i]), h = (k) => PAD[k].some((i) => B[i]), ax = gp.axes[0], ay = gp.axes[1]; if (Math.abs(ax) > 0.28) mx = ax; if (B[14]) mx = -1; if (B[15]) mx = 1; const dU = B[12] || ay < -0.6, dD = B[13] || ay > 0.6;
      if (B.some((b, i) => b && !pPrev[i])) this.pad = true; if (t('dodge')) { if (dU) side = -1; else if (dD) side = 1; else dodge = true; } if (Math.abs(gp.axes[3] || 0) > 0.6) { if (!this._r) side = gp.axes[3] < 0 ? -1 : 1; this._r = 1; } else this._r = 0; if (t('up')) jump = true; if (h('up')) up = true; if (dD) crouch = down = true; if (h('block')) block = true; for (const k of ['atk', 'kick', 'hvy', 'rage', 's0', 's1', 's2', 's3']) if (t(k)) o[k] = true; aH = aH || h('atk'); kH = kH || h('kick'); hH = hH || h('hvy'); if (B[9] && !pPrev[9] && this.onPause) this.onPause(); pPrev = B; }
    I.mx = mx; I.up = up; I.down = down; I.crouch = crouch; I.block = block; if (jump) I.jump = true; if (o.atk) I.atk = true; if (o.kick) I.kick = true; if (o.hvy) I.hvy = true; I.atkH = aH; I.kickH = kH; I.hvyH = hH; if (dodge) I.dodge = true; if (side) I.side = side; if (o.rage) I.rage = true; for (let i = 0; i < 4; i++) if (o['s' + i]) I.s[i] = true; if (o.atk || o.kick || o.hvy) I.pd = { mx, up, crouch, block, down }; I.lb = o.kick && !o.atk ? 'kick' : 'atk';
    // nhấn đúp hướng = bước lướt
    const d = mx > 0.5 ? 1 : mx < -0.5 ? -1 : 0, now = performance.now(); if (d && d !== this._d) { if (lastDir && lastDir[0] === d && now - lastDir[1] < 240) { I.step = d; lastDir = null; } else lastDir = [d, now]; } this._d = d; taps.clear();
  } };
const typing = (e) => /INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '');
export function bindKeys(stageEl) {
  addEventListener('keydown', (e) => { if (typing(e)) return; if ((e.code === 'Escape' || e.code === 'KeyM' && 0) && Input.onPause) { Input.onPause(); e.preventDefault(); return; } if (!Input.active || !GAME.has(e.code)) return; e.preventDefault(); if (!e.repeat) { taps.add(e.code); held.add(e.code); } }); addEventListener('keyup', (e) => held.delete(e.code)); addEventListener('blur', () => Input.clear());
  stageEl.addEventListener('pointerdown', (e) => { if (Input.active && e.pointerType === 'mouse') { taps.add('Mouse' + e.button); held.add('Mouse' + e.button); e.preventDefault(); } }); addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') held.delete('Mouse' + e.button); }); stageEl.addEventListener('contextmenu', (e) => e.preventDefault()); stageEl.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
}
// Cảm ứng: nửa trái là cần điều khiển nổi, nút bên phải là phần tử HTML
export function bindTouch(zone, knob, root) {
  const R = 56; const end = (e) => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; knob.classList.remove('on'); };
  zone.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || stick.id !== null) return; stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0; zone.setPointerCapture(e.pointerId); knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.style.setProperty('--x', '0px'); knob.style.setProperty('--y', '0px'); knob.classList.add('on'); e.preventDefault(); });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId !== stick.id) return; let dx = (e.clientX - stick.ox) / R, dy = (e.clientY - stick.oy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; if (l > 1.5) { stick.ox = e.clientX - dx * R * 1.5; stick.oy = e.clientY - dy * R * 1.5; } } stick.x = dx; stick.y = dy; knob.style.setProperty('--x', dx * 34 + 'px'); knob.style.setProperty('--y', dy * 34 + 'px'); }); zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  root.querySelectorAll('[data-k]').forEach((b) => { const k = 't:' + b.dataset.k, on = (e) => { if (!Input.active) return; e.preventDefault(); b.setPointerCapture && b.setPointerCapture(e.pointerId); Input.press(k); b.classList.add('dn'); }, off = () => { Input.release(k); b.classList.remove('dn'); }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', (e) => e.preventDefault()); });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !Input.touch) { Input.touch = true; document.body.classList.add('touch'); } }, true); if (matchMedia('(pointer: coarse)').matches) { Input.touch = true; document.body.classList.add('touch'); }
}
