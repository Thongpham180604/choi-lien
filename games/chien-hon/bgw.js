// Chiến Hồn – luồng phụ dựng phông bản đồ (OffscreenCanvas): chạy đúng bakeMap của bg.js, chuyển ảnh về luồng chính dưới dạng ImageBitmap
// → nạp bản đồ / khởi động không làm khựng menu và trận. scene.js tự quay về dựng đồng bộ nếu trình duyệt không hỗ trợ hoặc có lỗi.
// Mọi trường bakeMap trả về đều được chuyển tiếp (canvas → ImageBitmap, kể cả canvas trong lớp); V lấy lại ở luồng chính (VIS).
import { bakeMap } from './bg.js';
onmessage = (e) => {
  const { key, id, m, bs, q } = e.data;
  try {
    const B = bakeMap(id, m, bs, q), T = [];
    const cv = (v) => { if (typeof OffscreenCanvas !== 'undefined' && v instanceof OffscreenCanvas) { const b = v.transferToImageBitmap(); T.push(b); return b; } return v; };
    const out = {}; for (const k in B) { if (k === 'V') continue; const v = B[k]; out[k] = k === 'layers' ? v.map((l) => { const o = {}; for (const j in l) o[j] = cv(l[j]); return o; }) : cv(v); }
    postMessage({ key, B: out }, T);
  } catch (err) { postMessage({ key, err: String((err && err.message) || err) }); }
};
{ let f; try { f = typeof new OffscreenCanvas(1, 1).getContext('2d').filter; } catch (e) { f = 'none'; } postMessage({ hello: 1, filt: f }); }
