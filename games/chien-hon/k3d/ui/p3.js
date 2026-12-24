// Cửa vào nhẹ (không kéo three.js) cho hình 3D ở menu: k3d/render3d/preview3d.js chỉ nạp khi máy rảnh sau khi menu đã hiện,
// hoặc ngay khi mở Trang bị. Chưa nạp xong / máy không có WebGL2 / người chơi chọn 2D → mọi chỗ dùng hình 2D như cũ.
import { S } from '../../state.js';

const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const veryWeak = () => !IOS && ((navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2);
let gl2C = null;
const gl2 = () => { if (gl2C == null) { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); gl2C = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { gl2C = false; } } return gl2C; };
const st = { m: null, p: null, err: null, t0: 0, ms: 0, idle: false };

export const P3 = {
  // dùng 3D ở menu? (theo Cài đặt › Đồ họa: Tự động / 3D / 2D, như trận đấu)
  can() { const m = (S.opt && S.opt.r3d) || 'auto'; if (m === '2d' || st.err) return false; if (window.__P3OFF) return false; return gl2() && (m === '3d' || !veryWeak()); },
  get m() { return st.m; },
  ok() { return !!st.m && P3.can(); },
  load() {
    if (st.m) return Promise.resolve(st.m); if (st.p) return st.p; if (!P3.can()) return Promise.resolve(null); st.t0 = performance.now();
    st.p = import('../render3d/preview3d.js').then((m) => m.init().then(() => { st.m = m; st.ms = Math.round(performance.now() - st.t0); for (const f of waiters) { try { f(m); } catch (e) { /* */ } } waiters.length = 0; return m; }))
      .catch((e) => { st.err = String((e && e.message) || e); console.warn('[p3] 3D menu tắt', e); st.p = null; return null; });
    return st.p;
  },
  // nạp lúc rảnh (sau khi menu hiện): không tranh băng thông / CPU với khung hình đầu
  idle(ms = 1200) { if (st.idle || !P3.can()) return; st.idle = true; setTimeout(() => { const go = () => P3.load(); if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 }); else go(); }, ms); },
  when(fn) { if (st.m) fn(st.m); else waiters.push(fn); },
  // ---- trang chủ: gọi từ render() của main.js khi G.kind === 'demo' (xem NOTES) ----
  // trả 0 → vẽ 2D như cũ (chưa nạp xong / tắt 3D), 1 → đã vẽ 3D, 2 → giữ khung 3D (tĩnh / đang cuộn)
  home(V3, b, alpha, dt) { if (!st.m || !P3.can() || !V3 || !V3.view) { if (!st.m) P3.idle(); return 0; } return st.m.homeFrame(V3, b, alpha, dt); },
  busy(on) { if (st.m) st.m.homeBusy(on); },
  info() { return { loaded: !!st.m, ms: st.ms, err: st.err, can: P3.can(), ...(st.m ? { home: st.m.info.home, pv: st.m.info.pv, icons: st.m.info.icons } : {}) }; }
};
const waiters = [];
window.__p3 = P3;
