// Khung game arcade 1 người: trạng thái chờ → chơi → hết, chế độ (tùy chọn), hạt hiệu ứng, móc kiểm thử window.__t.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel, prompt, seg, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI } from './kit.js';
export { Hub, T, $, text, panel, prompt, bong, rand, irand, pick, clamp, shuffle, fmt, PAL, FONT, EMOJI };
/* cfg: { W, H, modes?: [[id, vi, en]], init(mode, api) -> g, update(dt, g, api), draw(ctx, g, api), idle?(dt, g, api),
          down?(x, y, g, api), move?(x, y, isDown, g, api), up?(x, y, g, api), key?(code, g, api), title?, sub?(mode), startOnTap? (mặc định true: chạm đầu chỉ để bắt đầu), hz? } */
export function arcade(cfg) {
  const W = cfg.W, H = cfg.H, C = canvas(W, H), P = particles();
  const MODES = cfg.modes || null;
  let mode = MODES ? Hub.get('mode', MODES[0][0]) : 'normal'; if (MODES && !MODES.some((m) => m[0] === mode)) mode = MODES[0][0];
  let g, state = 'ready', t = 0, shake = 0;
  const api = { P, W, H, held: null, get state() { return state; }, get mode() { return mode; }, get t() { return t; }, sound: Hub.sound,
    shake(v) { if (!Hub.reducedMotion) shake = Math.max(shake, v); },
    start, end(score, o = {}) { if (state === 'over') return; state = 'over'; Hub.sound.play(o.won ? 'win' : 'lose'); Hub.gameOver(Object.assign({ score, mode: MODES ? mode : undefined, delay: 900 }, o)); } };
  function reset() { g = cfg.init(mode, api); state = 'ready'; P.clear(); shake = 0; }
  function start() { if (state !== 'ready') return; state = 'run'; Hub.started(); if (cfg.onStart) cfg.onStart(g, api); }
  pointer(C.cv, W, H, {
    down(x, y, e) { if (Hub.paused || state === 'over') return; if (state === 'ready') { start(); if (cfg.startOnTap !== false) return; } if (cfg.down) cfg.down(x, y, g, api, e); },
    move(x, y, d, e) { if (cfg.move && !Hub.paused) cfg.move(x, y, d, g, api, e); },
    up(x, y, e) { if (cfg.up && state === 'run' && !Hub.paused) cfg.up(x, y, g, api, e); }
  });
  api.held = keys((c, e) => { if (Hub.paused || state === 'over') return; if (state === 'ready' && (c === 'Space' || c === 'Enter' || (cfg.startKeys || []).includes(c))) { start(); if (cfg.startOnTap !== false) return; } if (state === 'run' && cfg.key) cfg.key(c, g, api, e); });
  if (MODES) seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
  Hub.on('restart', reset);
  Hub.loop((dt) => { t += dt; P.update(dt); shake = Math.max(0, shake - dt * 30); if (state === 'run') cfg.update(dt, g, api); else if (cfg.idle) cfg.idle(dt, g, api); },
    () => { const ctx = C.ctx; ctx.save(); if (shake) ctx.translate(rand(-shake, shake), rand(-shake, shake)); cfg.draw(ctx, g, api); P.draw(ctx); ctx.restore();
      if (state === 'ready') prompt(ctx, W, H, cfg.title ? cfg.title(mode) : T('Chạm để bắt đầu', 'Tap to start'), cfg.sub ? cfg.sub(mode) : ''); }, cfg.hz || 120).start();
  reset();
  window.__t = { get g() { return g; }, get state() { return state; }, get mode() { return mode; }, start, api, reset, setMode(m) { mode = m; reset(); } };
  return api;
}
