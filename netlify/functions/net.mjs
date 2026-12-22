// Netlify Function (v2): máy chủ mai mối cho chơi online – POST /.netlify/functions/net
// Lưu phòng trong Netlify Blobs (kho "hubnet", đọc/ghi nhất quán mạnh). Không có tài khoản, không dịch vụ ngoài.
// Logic nằm ở netlify/lib/signal.mjs (dùng chung với máy chủ thử scripts/netdev.mjs).
import { getStore } from '@netlify/blobs';
import { handle, MAX_MSG } from '../lib/signal.mjs';

const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: HEAD });

export default async (req, context) => {
  if (req.method !== 'POST') return json({ err: 'bad' }, 405);
  const text = await req.text();
  if (text.length > MAX_MSG + 2048) return json({ err: 'bad' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ err: 'bad' }, 400); }
  try {
    const store = getStore({ name: 'hubnet', consistency: 'strong' });
    return json(await handle(body, store, { ip: context && context.ip }));
  } catch (e) {
    console.error('hubnet', e && e.message);
    return json({ err: 'server' }, 500);
  }
};
