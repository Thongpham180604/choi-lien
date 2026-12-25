// [w40] Netlify Edge Function: chuyển tiếp nhanh cho chơi online (POST /api/rl). Chạy ở máy chủ biên gần người chơi
// (Việt Nam → Singapore), dữ liệu trong Netlify Blobs vùng ap-southeast-1 (đổi bằng biến môi trường HUBNET_RELAY_REGION:
// ap-southeast-1 | ap-southeast-2 | eu-central-1 | us-east-1 | us-east-2). Logic: netlify/lib/relay.mjs.
// Không có Edge Functions (bản kéo thả, máy chủ khác) → máy khách tự quay về chuyển tiếp cũ qua /.netlify/functions/net.
import { getStore } from '@netlify/blobs';
import { relayHttp } from '../lib/relay.mjs';
import { cfIce } from '../lib/ice.mjs';

const env = (k) => { try { return globalThis.Netlify && Netlify.env.get(k); } catch (e) { return undefined; } };

// [w44] mở kho có thể ném lỗi (thiếu NETLIFY_BLOBS_CONTEXT trên Edge, vùng sai → InvalidBlobsRegionError…) – không để lượt gọi chết
// thành trang lỗi 500: vẫn trả lời {op:'p'} với bl:0 (máy khách thôi dùng Edge, quay về Function). Tắt hẳn đường Edge (công tắc khẩn):
// biến môi trường HUBNET_EDGE=off → máy khách dùng đường w39 (mai mối + chuyển tiếp qua Function).
export default async (req, context) => {
  let store = null, storeErr = '';
  const off = /^(0|off|false|no)$/i.test(env('HUBNET_EDGE') || '');
  try { store = getStore({ name: 'hubrl', consistency: 'strong', region: env('HUBNET_RELAY_REGION') || 'ap-southeast-1' }); } // mỗi lượt gọi: quyền truy cập kho gắn với lượt gọi
  catch (e) { store = null; storeErr = String((e && e.name) || 'env').slice(0, 40); }
  try {
    return await relayHttp(req, store, { ip: context && context.ip, region: context && context.server && context.server.region, ice: () => cfIce(env), off, storeErr });
  } catch (e) {
    return new Response('{"err":"server"}', { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
};

export const config = { path: '/api/rl' };
