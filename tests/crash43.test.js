// [w43-crash] hồi quy: hình chớp / văng game / giật (Chiến Hồn 3D, Thủ Giường) – không cần trình duyệt
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Gov } from '../games/chien-hon/k3d/render3d/gov.js';

const rd = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// sân khấu giả: thời gian GPU tỉ lệ với diện tích điểm ảnh (scale²), alloc() đếm số lần dựng lại bộ đệm / đổi cỡ canvas
function fakeStage(qid = 'cao', gpu1 = 0.05) {
  const Q = { thap: { minPx: 0.55 }, vua: { minPx: 0.65 }, cao: { minPx: 0.75 }, sieu: { minPx: 0.9 } };
  const st = { qid, q: Q[qid], scale: 1, allocs: 0, alloc() { this.allocs++; }, ft() { return Math.max(1 / 60, gpu1 * this.scale * this.scale); } };
  st.setQ = (id) => { st.qid = id; st.q = Q[id]; st.scale = 1; st.allocs++; };
  return st;
}
const run = (g, st, sec) => { let t = 0; while (t < sec) { const dt = st.ft(); g.tick(dt, 2, 1 / 60); t += dt; } };

test('bậc chọn tay (Cao) mà máy không kham nổi: không nhảy độ phân giải mãi (canvas không đổi cỡ liên tục)', () => {
  const st = fakeStage('cao', 0.06), g = new Gov(st, {}); g.onDrop = () => false; // như view3d khi người chơi chọn Cao (qAuto = false)
  run(g, st, 10); const a0 = st.allocs; run(g, st, 120);
  assert.equal(st.qid, 'cao'); assert.ok(Math.abs(st.scale - st.q.minPx) < 0.01, 'giữ ở độ phân giải tối thiểu ' + st.scale);
  assert.ok(st.allocs - a0 <= 1, 'đổi cỡ trong 2 phút: ' + (st.allocs - a0)); // trước đợt 43: ~100 lần (0,75 ↔ 0,85 mỗi ~1,2 s)
  assert.ok(!g.log.some((x) => x[1] === 'q'), 'không ghi hạ bậc giả');
});

test('Tự động vẫn hạ bậc như cũ (onDrop đổi bậc) rồi đứng yên', () => {
  const st = fakeStage('cao', 0.06), g = new Gov(st, {}); g.onDrop = (q) => { st.setQ(q); g.reset(1.5); return true; };
  run(g, st, 60); const a0 = st.allocs, q0 = st.qid; run(g, st, 120);
  assert.notEqual(q0, 'cao'); assert.equal(st.qid, q0); assert.ok(st.allocs - a0 <= 3, 'ổn định sau khi hạ: ' + (st.allocs - a0));
});

test('máy quá tải (< 4 khung/giây): bộ điều chỉnh vẫn hạ độ phân giải (trước đây bỏ qua mọi khung > 250 ms)', () => {
  const st = fakeStage('cao', 0.33), g = new Gov(st, {}); g.onDrop = (q) => { st.setQ(q); g.reset(1.5); return true; };
  run(g, st, 30);
  assert.ok(st.qid !== 'cao' || st.scale < 0.9, 'đã hạ: ' + st.qid + ' ' + st.scale);
  // một cú khựng lẻ (nạp, GC) vẫn không tính
  const st2 = fakeStage('cao', 0.012), g2 = new Gov(st2, {}); g2.onDrop = () => true; for (let i = 0; i < 600; i++) g2.tick(i % 200 === 0 ? 0.6 : 1 / 60, 2, 1 / 60);
  assert.equal(st2.scale, 1); assert.equal(st2.allocs, 0);
});

// ---------- nút hông chuột (Lùi/Tiến) không đưa người chơi ra khỏi game / trang web ----------
test('Hub: nút hông chuột đang chơi / đang ở phòng online → chặn lùi trang ở mouseup + pointerup; menu / tạm dừng → lùi như cũ', () => {
  const hub = rd('src/sdk/hub.js'), m = /\(function sideButtons\(\) \{[\s\S]*?\n {2}\}\)\(\);/.exec(hub); assert.ok(m, 'có khối sideButtons');
  const L = {}; const ctx = { root: { Hub: null }, hasStarted: false, paused: false, gameIsOver: false, addEventListener: (t, f, cap) => { L[t] = f; assert.equal(cap, true, 'bắt ở pha capture'); } };
  vm.runInNewContext(m[0], ctx); assert.ok(L.mouseup && L.pointerup);
  const fire = (button) => { let pd = false; L.mouseup({ button, preventDefault() { pd = true; } }); return pd; };
  assert.equal(fire(3), false, 'menu: nút Lùi vẫn lùi');
  ctx.hasStarted = true; assert.equal(fire(3), true); assert.equal(fire(4), true); assert.equal(fire(0), false); assert.equal(fire(2), false);
  ctx.paused = true; assert.equal(fire(3), false, 'thẻ tạm dừng: Lùi = thoát như cũ');
  ctx.root.Hub = { net: { room: { id: 1 } } }; assert.equal(fire(3), true, 'phòng online: không bao giờ lùi trang');
  ctx.root.Hub = { net: { room: null }, race: { room: {} } }; assert.equal(fire(4), true, 'đua online');
});

// ---------- mất ngữ cảnh WebGL ----------
test('Thủ Giường: mất ngữ cảnh WebGL → preventDefault, không vẽ khi mất, trả lại → dựng lại bộ vẽ + cảnh + mọi đoạn; mất lặp lại → mức nhẹ', () => {
  const s = rd('games/thu-giuong/main.js');
  assert.match(s, /this\.cv\.addEventListener\('webglcontextlost', \(e\) => \{ e\.preventDefault\(\);/);
  assert.match(s, /this\.cv\.addEventListener\('webglcontextrestored', \(\) => this\.glRestore\(\)\)/);
  const g = /glRestore\(\) \{[\s\S]*?\n {2}\}/.exec(s)[0];
  for (const k of ['new Renderer(this.cv)', 'setAtlas(this.atlas)', 'new Scene(this.r)', 'this.olMesh = null', 'this.r.setQuality(this.quality)', 'this.setEnv(this.envTheme)', 'this.r.clearChunks()', 'world.markAll()', 'this.glLost = 0']) assert.ok(g.includes(k), k);
  assert.match(s, /if \(this\.glLost\) \{ this\.lastJs = performance\.now\(\) - fT0; return; \}[^\n]*\n\s+this\.remesh\(g\.world\);\n\s+this\.render\(alpha, dt\);/);
  assert.match(s, /setEnv\(theme\) \{\n\s+this\.envTheme = theme;/);
});
test('Chiến Hồn 3D: mất ngữ cảnh lần 2 trong 3 phút → hạ một bậc, lần 3 → về 2D (không lặp GPU sập → chớp cả màn hình)', () => {
  const v = rd('games/chien-hon/k3d/render3d/view3d.js');
  assert.match(v, /this\.lossT = \(this\.lossT \|\| \[\]\)\.filter\(\(t\) => n - t < 180000\); this\.lossT\.push\(n\);/);
  assert.match(v, /if \(this\.lossT && this\.lossT\.length >= 2\) this\.degrade = this\.lossT\.length;/);
  assert.match(v, /if \(k >= 3\) \{ this\.dead = true; return; \} if \(i > 0\) \{[^}]*this\.setQuality\(Q_ORDER\[i - 1\], true\);/);
  assert.match(v, /this\.gov\.onDrop = \(q\) => \{ if \(!this\.qAuto\) return false; this\.setQuality\(q, true\); return true; \};/);
  assert.match(rd('games/chien-hon/main.js'), /if \(V3\.view && V3\.view\.dead\) drop3\('context'\);/);
});
test('Chiến Hồn: đang đánh online không dựng View3D thứ hai cho chân dung HUD (khựng giữa trận)', () => {
  assert.match(rd('games/chien-hon/k3d/render3d/preview3d.js'), /const go = \(\) => \{ if \(!PVV && OPTS\.busy && OPTS\.busy\(\)\) \{ setTimeout\(go, 1500\); return; \}/);
  assert.match(rd('games/chien-hon/main.js'), /m\.config\(\{ busy: \(\) => !!\(G && G\.kind === 'net' && G\.phase === 'fight' && on3\(\)\) \}\)/);
});
