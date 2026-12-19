// Chiến Hồn – luồng phụ vẽ ảnh xem trước đấu trường (thẻ chọn bản đồ / trùm / chương chiến dịch).
// Dựng đúng phông thật của bg.js ở tỉ lệ nhỏ trên OffscreenCanvas trong Web Worker → luồng chính không bị khựng
// (bản đồ nhiều cây/mái ngói tốn 1–3 s vẽ thủ tục). Không ảnh dựng sẵn lúc build: vẽ khi cần, nhớ trong bộ nhớ phiên.
// bg.js tạo canvas qua document.createElement → giả lập bằng OffscreenCanvas trong worker.
if (typeof document === 'undefined') self.document = { createElement: () => new OffscreenCanvas(1, 1) };
const ready = Promise.all([import('./bg.js'), import('./data.js')]);

const hx = (h) => { let c = String(h).replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) || 0); };
const mixC = (a, b, t) => { const A = hx(a), B = hx(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; };
const rgbaC = (h, a) => { const A = hx(h); return 'rgba(' + A.join(',') + ',' + a + ')'; };

// khung nhìn logic giống trong trận (máy quay ở giữa sàn, zoom vừa) rồi thu về kích thước ảnh
async function render(id, W, H) {
  const [B, D] = await ready; const m = D.MAP[id] || D.MAPS[0], VWl = 1000, VHl = VWl * H / W, gy = VHl * 0.8, k = W / VWl, s = 0.86;
  const bk = B.bakeMap(id, m, 0.42, 1), c = new OffscreenCanvas(W, H), x = c.getContext('2d');
  x.setTransform(k, 0, 0, k, 0, 0); x.imageSmoothingQuality = 'high';
  x.fillStyle = bk.skyTop || m.sky[0]; x.fillRect(0, 0, VWl, VHl);
  bk.layers.forEach((L, i) => { const w = B.TW * s, h = (B.LH - L.y0) * s, top = gy - h, ox = ((VWl / 2 - w / 2) % w + w) % w - w;
    for (let xx = ox; xx < VWl; xx += w) B.blitLayer(x, L, xx, top, w + 1, h);
    // đèn lồng / lửa / cờ: vẽ tĩnh (trong trận là vật thể động)
    for (const p of bk.props) { if (p.L !== i) continue; for (let xx = ox; xx < VWl; xx += w) { const sx = xx + p.x * s, sy = gy - (B.LH - p.y) * s; if (sx < -80 || sx > VWl + 80) continue;
      if (p.k === 'lamp' || p.k === 'fire' || p.k === 'neon') { const r = (p.r || p.h || 30) * s * (p.k === 'fire' ? 2.2 : 1), g = x.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, rgbaC(p.c, Math.min(0.9, (p.a || 0.6) * 1.1))); g.addColorStop(0.25, rgbaC(p.c, (p.a || 0.6) * 0.35)); g.addColorStop(1, rgbaC(p.c, 0));
        x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(sx - r, sy - r, r * 2, r * 2); x.globalCompositeOperation = 'source-over'; }
      else if ((p.k === 'ban' || p.k === 'flag') && p.w && p.h) { x.fillStyle = p.c; const fw = p.w * s, fh = p.h * s; if (p.k === 'ban') { x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + fw, sy); x.lineTo(sx + fw * 1.04, sy + fh); x.lineTo(sx + fw * 0.5, sy + fh * 0.9); x.lineTo(sx + fw * 0.04, sy + fh); x.closePath(); x.fill(); }
        else { x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + fw * 0.5, sy + fh * 0.1, sx + fw, sy + fh * 0.12); x.lineTo(sx + fw * 0.9, sy + fh * 0.55); x.quadraticCurveTo(sx + fw * 0.5, sy + fh * 0.9, sx, sy + fh); x.closePath(); x.fill(); if (p.c2) { x.fillStyle = p.c2; x.fillRect(sx, sy, Math.max(1.5, 4 * s), fh); } } } } }
    // sương nền trong lớp (dải mờ ngang)
    for (const M of bk.mists) { if (M.L !== i) continue; const my = gy - (B.LH - M.y) * s, hh = M.h * s * 1.4, g = x.createLinearGradient(0, my - hh / 2, 0, my + hh / 2); g.addColorStop(0, rgbaC(bk.V.mist || '#ffffff', 0)); g.addColorStop(0.5, rgbaC(bk.V.mist || '#ffffff', Math.min(0.5, M.a * 0.7))); g.addColorStop(1, rgbaC(bk.V.mist || '#ffffff', 0)); x.fillStyle = g; x.fillRect(0, my - hh / 2, VWl, hh); } });
  // sàn: dải màu + vân sàn phối cảnh (như scene.drawGround, máy quay ở x = 0)
  { const g = x.createLinearGradient(0, gy, 0, VHl); g.addColorStop(0, mixC(m.ground, '#ffffff', 0.06)); g.addColorStop(0.3, m.ground); g.addColorStop(1, mixC(m.ground, '#000000', 0.5)); x.fillStyle = g; x.fillRect(0, gy, VWl, VHl - gy); }
  if (bk.gtile) { const T = bk.gtile, K = 4, bandH = VHl - gy + 2, srcH = T.height * 0.62, spx = T.width / B.GTW, cx = VWl / 2;
    for (let j = 0; j < K; j++) { const u0 = j / K, u1 = (j + 1) / K, e0 = u0 * u0 * 0.35 + u0 * 0.65, e1 = u1 * u1 * 0.35 + u1 * 0.65, kx = 0.78 + (u0 + u1) * 0.45, w = B.GTW * s * kx, ox0 = cx, dy = gy + bandH * u0, dh = bandH * (u1 - u0) + 0.6, sy = srcH * e0, sh2 = Math.max(1, srcH * (e1 - e0));
      for (let xx = ((ox0 % w) + w) % w - w; xx < VWl; xx += w) x.drawImage(T, 0, sy, B.GTW * spx, sh2, xx, dy, w + 0.5, dh); } }
  { const V = bk.V || {}, g = x.createLinearGradient(0, gy, 0, VHl); g.addColorStop(0, rgbaC(m.fog || '#888888', 0.22 + (V.wet || 0) * 0.12)); g.addColorStop(0.35, rgbaC(m.fog || '#888888', 0.04)); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,2,8,0.42)'); x.fillStyle = g; x.fillRect(0, gy, VWl, VHl - gy);
    x.fillStyle = rgbaC(V.top || '#333333', 0.32); x.fillRect(0, gy - 1, VWl, 3); x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, gy + 2, VWl, 1.5); }
  // tiền cảnh mờ (cỏ/đá sát máy quay) – chiều sâu điện ảnh
  if (bk.fore) { const F = bk.fore, fw = 1800 * s, fh = 220 * s * 0.7; x.globalAlpha = 0.8; for (let xx = -((VWl * 0.37) % fw); xx < VWl; xx += fw) x.drawImage(F, xx, VHl - fh * 0.55, fw, fh); x.globalAlpha = 1; }
  // khung tối nhẹ (đọc chữ trên thẻ)
  { x.setTransform(1, 0, 0, 1, 0, 0); const v = x.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, W * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.42)'); x.fillStyle = v; x.fillRect(0, 0, W, H); }
  return c.convertToBlob({ type: 'image/webp', quality: 0.86 });
}

self.onmessage = async (e) => { const { id, w, h, n } = e.data || {};
  try { const blob = await render(id, w, h); self.postMessage({ id, n, blob }); }
  catch (err) { self.postMessage({ id, n, err: String(err && err.message || err) }); } };
