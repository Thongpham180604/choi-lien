// [w42] TURN gần người chơi (tuỳ chọn): Cloudflare Realtime TURN chạy ở mạng anycast của Cloudflare (có điểm ở Hà Nội, TP.HCM,
// Singapore) – khi hai máy không nối thẳng được (4G/5G NAT đối xứng cả hai đầu), đi qua TURN gần thêm chỉ ~10–30 ms thay vì
// ~60–250 ms qua máy chủ chuyển tiếp. Chủ web bật bằng hai biến môi trường trên Netlify (tạo khoá TURN trong bảng Cloudflare):
//   HUBNET_CF_TURN_ID  = Turn Token ID      HUBNET_CF_TURN_TOKEN = API token của khoá đó
// Không đặt → không làm gì (dùng STUN + TURN miễn phí như cũ). Khoá ngắn hạn (24 giờ) xin từ API Cloudflare, nhớ trong máy chạy 6 giờ.
// Dùng ở Edge Function (trả về trong lời hỏi {op:'p'} lúc mở sảnh chờ – trước cả khi tạo/vào phòng).
let cache = null, inflight = null;
export async function cfIce(env, opts = {}) {
  const id = env('HUBNET_CF_TURN_ID'), tok = env('HUBNET_CF_TURN_TOKEN');
  if (!id || !tok || !/^[A-Za-z0-9_-]{8,80}$/.test(id)) return null;
  const now = opts.now || Date.now();
  if (cache && now < cache.exp) return cache.ice;
  if (inflight) return inflight;
  const f = opts.fetch || globalThis.fetch;
  inflight = (async () => {
    try {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 2500);
      const r = await f('https://rtc.live.cloudflare.com/v1/turn/keys/' + id + '/credentials/generate-ice-servers', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }), signal: ac.signal });
      clearTimeout(tm);
      if (!r.ok) throw new Error('cf ' + r.status);
      const o = await r.json();
      let list = Array.isArray(o.iceServers) ? o.iceServers : o.iceServers ? [o.iceServers] : [];
      list = list.filter((s) => s && s.urls).map((s) => ({ urls: s.urls, ...(s.username ? { username: s.username, credential: s.credential } : {}) })).slice(0, 4);
      if (!list.length) throw new Error('cf empty');
      cache = { ice: list, exp: now + 6 * 3600 * 1000 };
      return list;
    } catch (e) {
      cache = { ice: null, exp: now + 60 * 1000 }; // lỗi: thử lại sau 1 phút
      return null;
    } finally { inflight = null; }
  })();
  return inflight;
}
