// [w40] Netlify Edge Function: chuyển tiếp nhanh cho chơi online (POST /api/rl). Chạy ở máy chủ biên gần người chơi
// (Việt Nam → Singapore), dữ liệu trong Netlify Blobs vùng ap-southeast-1 (đổi bằng biến môi trường HUBNET_RELAY_REGION:
// ap-southeast-1 | ap-southeast-2 | eu-central-1 | us-east-1 | us-east-2). Logic: netlify/lib/relay.mjs.
// Không có Edge Functions (bản kéo thả, máy chủ khác) → máy khách tự quay về chuyển tiếp cũ qua /.netlify/functions/net.
import { getStore } from '@netlify/blobs';
import { relayHttp } from '../lib/relay.mjs';
import { cfIce } from '../lib/ice.mjs';

const env = (k) => { try { return globalThis.Netlify && Netlify.env.get(k); } catch (e) { return undefined; } };

export default async (req, context) => {
  const store = getStore({ name: 'hubrl', consistency: 'strong', region: env('HUBNET_RELAY_REGION') || 'ap-southeast-1' }); // mỗi lượt gọi: quyền truy cập kho gắn với lượt gọi
  return relayHttp(req, store, { ip: context && context.ip, region: context && context.server && context.server.region, ice: () => cfIce(env) });
};

export const config = { path: '/api/rl' };
