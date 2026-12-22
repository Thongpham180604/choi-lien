// Netlify Function (v2): máy chủ mai mối cho chơi online – POST /.netlify/functions/net
// Lưu phòng trong Netlify Blobs (kho "hubnet", đọc/ghi nhất quán mạnh). Không có tài khoản, không dịch vụ ngoài.
// Logic nằm ở netlify/lib/signal.mjs (dùng chung với máy chủ thử scripts/netdev.mjs).
import { getStore } from '@netlify/blobs';
import { handle, MAX_MSG } from '../lib/signal.mjs';

const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: HEAD });

// Tuỳ chọn: máy chủ TURN riêng (biến môi trường HUBNET_ICE = JSON mảng iceServers) – không có thì dùng STUN + chuyển tiếp qua hàm này.
let ICE;
function iceServers() {
  if (ICE !== undefined) return ICE;
  ICE = null;
  try { const v = (globalThis.Netlify && Netlify.env.get('HUBNET_ICE')) || process.env.HUBNET_ICE; if (v) { const a = JSON.parse(v); if (Array.isArray(a) && a.length) ICE = a.slice(0, 6); } } catch { ICE = null; }
  return ICE;
}

export default async (req, context) => {
  if (req.method !== 'POST') return json({ err: 'bad' }, 405);
  const text = await req.text();
  if (text.length > MAX_MSG + 2048) return json({ err: 'bad' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ err: 'bad' }, 400); }
  try {
    const store = getStore({ name: 'hubnet', consistency: 'strong' });
    return json(await handle(body, store, { ip: context && context.ip, ice: iceServers() }));
  } catch (e) {
    console.error('hubnet', e && e.message);
    return json({ err: 'server' }, 500);
  }
};
