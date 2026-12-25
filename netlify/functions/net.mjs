// Netlify Function (v2): máy chủ mai mối cho chơi online – POST /.netlify/functions/net
// Lưu phòng trong Netlify Blobs (kho "hubnet", đọc/ghi nhất quán mạnh). Không có tài khoản, không dịch vụ ngoài.
// Logic nằm ở netlify/lib/signal.mjs (dùng chung với máy chủ thử scripts/netdev.mjs).
import { getStore } from '@netlify/blobs';
import { handle, MAX_BODY } from '../lib/signal.mjs';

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

// [w44] công tắc khẩn: HUBNET_SIMPLE=1 → mọi máy khách dùng đường w39 (mai mối + chuyển tiếp qua Function này, không Edge)
function simpleOn() { try { return /^(1|on|true|yes)$/i.test((globalThis.Netlify && Netlify.env.get('HUBNET_SIMPLE')) || process.env.HUBNET_SIMPLE || ''); } catch { return false; } }
function rlRegion() { try { return (globalThis.Netlify && Netlify.env.get('HUBNET_RELAY_REGION')) || process.env.HUBNET_RELAY_REGION || 'ap-southeast-1'; } catch { return 'ap-southeast-1'; } }

export default async (req, context) => {
  if (req.method !== 'POST') return json({ err: 'bad' }, 405);
  const text = await req.text();
  if (text.length > MAX_BODY) return json({ err: 'bad' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ err: 'bad' }, 400); }
  try {
    const store = getStore({ name: 'hubnet', consistency: 'strong' });
    // [w40] kho của đường chuyển tiếp nhanh (netlify/edge-functions/rl.mjs) – chỉ để xoá khi đóng phòng
    let rlStore = null; try { rlStore = getStore({ name: 'hubrl', consistency: 'strong', region: rlRegion() }); } catch (e) { rlStore = null; }
    return json(await handle(body, store, { ip: context && context.ip, ice: iceServers(), rlStore, simple: simpleOn() }));
  } catch (e) {
    console.error('hubnet', e && e.message);
    return json({ err: 'server' }, 500);
  }
};
