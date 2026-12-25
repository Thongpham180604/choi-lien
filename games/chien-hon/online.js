// Chiến Hồn – chế độ Online 1–1: phòng (Hub.net: mã phòng + link mời), chọn đồ, sẵn sàng, trận thắng 2 hiệp, đấu lại, rời phòng,
// ping, báo mất kết nối. Đồng bộ trận [w42]: rollback.js – hai máy cùng chạy trận (cùng luật, cùng hạt giống), trễ phím 1–3 khung, đoán phím
// đối thủ rồi quay lại sửa, đồng hồ chung, mã băm chống lệch. Bản cũ (netsync.js: chủ phòng chạy trận, khách dự đoán) còn dùng khi đối thủ chạy bản cũ / ?nrb=0.
import { S, persist, validLoad, playerSpec } from './state.js';
import { MAPS, MAP, WEAPON, SKILL } from './data.js';
import { UIC } from './ui.js';
import { sfx } from './audio.js';
import { NetHost, NetGuest, cleanLoad } from './netsync.js';
import { NetRB, RB } from './rollback.js';
import { fighter } from './logic.js';

const Hub = window.Hub, T = (vi, en) => Hub.t(vi, en), esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const L = (o) => (o ? (Hub.lang() === 'en' ? o.en || o.vi : o.vi) : '');
const now = () => performance.now();
let API = null;
// trạng thái phòng: room (Hub.net), peer = { L, rdy, nm }, rtt (ms), last (kết quả trận vừa xong)
const ST = { room: null, rdy: false, map: 'rand', peer: null, rtt: 0, pingT: 0, drop: false, dropAt: 0, last: null, wins: [0, 0], hs: null, gone: '' };
let NH = null, NG = null, NR = null, dropEl = null, cssOn = false;
// [w42] mặc định: rollback (cả hai máy chạy trận, phím mình dùng ngay sau 1–3 khung (8–25 ms), phím đối thủ đoán rồi sửa) – rollback.js.
// ?nrb=0 (chủ phòng): kiểu cũ máy chủ quyết định + máy khách dự đoán (netsync.js) để so sánh / dự phòng. Chủ phòng chọn, báo trong 'go'.
const QS = new URLSearchParams(location.search), RB_ON = QS.get('nrb') !== '0';
let early = []; // tin phím rollback tới trước khi máy này vào hiệp (đối thủ vào hiệp sớm hơn một lượt mạng)

// ?netlag=ms (kiểm thử): giả lập mạng chậm – mỗi tin gửi đi trễ thêm ms/2 (cả hai máy bật → ping tăng thêm ms)
// [w42] ?netjit=ms: rung ± ms/2 mỗi chiều · ?netloss=0..1: tỉ lệ gói "mất" phải gửi lại (kênh tin cậy: trễ thêm ~một vòng + 200 ms,
// các tin sau phải chờ theo – đúng như kênh WebRTC/TCP có thứ tự). Giữ đúng thứ tự tin.
const QP = new URLSearchParams(location.search), LAG = Math.min(1000, +(QP.get('netlag') || 0) || 0), JIT = Math.min(1000, +(QP.get('netjit') || 0) || 0), LOSS = Math.min(0.5, +(QP.get('netloss') || 0) || 0);
const LQ = { t: 0, q: [], tm: 0 };
// [w42] kiểm thử: Online.blackout(ms) (chỉ khi ?nettest=1) – cắt mọi tin vào/ra trong ms để thử mất mạng giữa trận rồi bắt kịp
let BLK = 0; const blk = () => BLK && performance.now() < BLK;
function lagFlush() { LQ.tm = 0; const n = performance.now(); while (LQ.q.length && LQ.q[0][0] <= n + 1) { const [, r, m] = LQ.q.shift(); if (ST.room === r) try { r.send(m); } catch (e) { /* */ } } if (LQ.q.length) LQ.tm = setTimeout(lagFlush, Math.max(0, LQ.q[0][0] - performance.now())); }
function send(m) { const r = ST.room; if (!r) return false; if (blk()) return true;
  if (LAG || JIT || LOSS) { const n = performance.now(); let t = n + LAG / 2 + (Math.random() * 2 - 1) * JIT / 2 + (Math.random() < LOSS ? LAG + 200 : 0); t = Math.max(t, LQ.t); LQ.t = t; LQ.q.push([t, r, m]); if (!LQ.tm) LQ.tm = setTimeout(lagFlush, Math.max(0, t - n)); return true; }
  try { return r.send(m); } catch (e) { console.warn('[online] send', e); return false; } }
// [w42] kênh nhanh (room.sendFast của Hub.net mới: không gửi lại, không chặn đầu hàng – gói mới thay gói cũ cùng làn) cho gói phím rollback
// (mỗi gói đã mang lại mọi khung chưa được báo nhận). Bản Hub.net cũ không có → send thường. Giả lập mạng: mất gói thì mất hẳn, không chờ nhau.
const FSEQ = { n: 0, last: -1 };
function sendFast(m) { const r = ST.room; if (!r) return false; if (blk()) return true;
  if (LAG || JIT || LOSS) { if (Math.random() < LOSS) return true; const sq = ++FSEQ.n; setTimeout(() => { if (ST.room === r) try { r.send({ k: 'fz', q: sq, m }); } catch (e) { /* */ } }, Math.max(0, LAG / 2 + (Math.random() * 2 - 1) * JIT / 2)); return true; }
  if (typeof r.sendFast === 'function') { try { return r.sendFast(m, null, 'rb'); } catch (e) { /* */ } }
  return send(m); }
const myName = () => { const r = ST.room; return (r && r.names[r.me]) || S.name || T('Bạn', 'You'); };
const peerName = () => { const r = ST.room; return (r && r.names[1 - r.me]) || (ST.peer && ST.peer.nm) || T('Đối thủ', 'Rival'); };
const myLoad = () => cleanLoad(validLoad(S.load, false));
const inMatch = () => { const g = API && API.current(); return g && g.kind === 'net' ? g : null; };

export const Online = {
  init(api) { API = api; Hub.on('netjoin', (r) => enter(r)); if (Hub.net && Hub.net.room) setTimeout(() => enter(Hub.net.room), 0); },
  get room() { return ST.room; },
  open() {
    if (!Hub.net) { Hub.toast(T('Bản này chưa có chơi online.', 'Online play is not available here.')); return; }
    Hub.net.lobby({ min: 2, max: 2, title: T('Chiến Hồn · Đấu online', 'Battle Soul · Online duel') }).then((r) => { if (r) enter(r); });
  },
  leave(silent) { leave(silent); },
  blackout(ms) { if (QP.get('nettest') === '1') BLK = performance.now() + Math.min(10000, +ms || 0); },
  // gọi từ setupRound (main.js) mỗi hiệp: gắn bộ đồng bộ vào trận
  round(G) {
    const c = G.cfg; G.host = c.me === 0; G.netHold = ST.drop;
    if (c.rb) { rbRound(G); return; }
    if (G.host) { G.net = NH || (NH = new NetHost(send)); NH.begin(G.b, G.foe, G.round); }
    else { G.net = NG || (NG = new NetGuest(send)); NG.begin(G.b, G.p1, G.round); NG.lastSnap = now(); }
    tune();
  },
  ko(G) { if (!G.host) return; if (NH) NH.flush(); send({ k: 'ko', w: G.b.winner }); const A = G.nst || (G.nst = [{ dealt: 0, taken: 0, combo: 0 }, { dealt: 0, taken: 0, combo: 0 }]);
    for (const f of [G.p1, G.foe]) { const a = A[f.team]; a.dealt += f.dealt || 0; a.taken += f.taken || 0; a.combo = Math.max(a.combo, f.maxCombo || 0); } }, // số liệu cả hai (máy khách không tự tính được: trúng đòn do máy chủ quyết định)
  next(G) { if (G.host) send({ k: 'rs', r: G.round, w: G.wins }); },
  end(G) { if (G.host) { if (NH) NH.flush(); send({ k: 'end', w: G.wins, st: G.nst }); } },
  result(G, win) { const me = G.p1.team, ns = G.nst && G.nst[me]; ST.last = { win, wins: G.wins.slice(), st: ns ? { ...ns } : { ...G.stats }, foe: peerName(), forfeit: G.forfeit || 0 }; ST.rdy = false; if (ST.peer) ST.peer.rdy = false; G.netHold = false; screen(); },
  // HUD trong trận: ping + chất lượng mạng (giữa trên, dưới số hiệp)
  // [w40] ping THẬT của đường truyền (Hub.net đo ngoài hàng đợi) – trước đây là thời gian một tin 'pi' đi qua cả hàng đợi chuyển tiếp
  // (ảnh chụp trận dồn ứ → hiện 3000+ ms dù đường truyền chỉ ~800 ms). Kèm chấm màu chất lượng + đường đi (TRỰC TIẾP / MÁY CHỦ GẦN…).
  hud(ctx, VW, VH, sa, HK, capsText) {
    const g = inMatch(); if (!g) return; const narrow = VW < 700, y = ((narrow ? 84 : 20) + 34) * HK + sa.t;
    const lag = stall(g), q = netQ(), c = lag ? '#e08a6e' : QCOL[q.q] || '#cfc6b8';
    ctx.save(); if (HK !== 1) { ctx.translate(VW / 2, y); ctx.scale(HK, HK); ctx.translate(-VW / 2, -y); }
    const txt = lag ? T('MẠNG CHẬP CHỜN…', 'CONNECTION UNSTABLE…') : (q.rtt ? q.rtt + ' MS' : '— MS') + (q.path ? ' · ' + q.path : '');
    capsText(txt, VW / 2 + 6, y, 9, 2.2, c);
    if (!lag && q.q) { const w = Math.min(220, txt.length * 7.6); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(VW / 2 - w / 2 - 4, y - 3, 3.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  },
  quality: () => netQ(),
  stall: (g) => stall(g)
};
// máy khách quá lâu không nhận ảnh chụp / máy chủ quá lâu không nhận phím → báo mạng chập chờn
// [w39] đi qua máy chủ (room.via 'relay'): gói về theo đợt → ngưỡng dài hơn, không báo "chập chờn" suốt trận
const relay = () => { try { return !!ST.room && ST.room.via === 'relay'; } catch (e) { return false; } };
// [w40] chất lượng mạng: ping thật (room.rtt, ngoài hàng đợi) – máy cũ chưa có thì ping trong game; chấm xanh/vàng/cam/đỏ
const QCOL = { good: '#9fd3a8', ok: '#d8d07a', weak: '#e8a86a', bad: '#e0705e' };
const PATHN = { lan: ['CÙNG MẠNG', 'LAN'], p2p: ['TRỰC TIẾP', 'DIRECT'], turn: ['TURN', 'TURN'], edge: ['MÁY CHỦ GẦN', 'NEAR SERVER'], server: ['QUA MÁY CHỦ', 'VIA SERVER'] };
function netQ() {
  const r = ST.room; let rtt = 0, path = '';
  try { rtt = r && r.rtt ? r.rtt : 0; path = r && r.path ? r.path : ''; } catch (e) { /* */ }
  if (!rtt) rtt = Math.round(ST.rtt || 0);
  const q = !rtt ? '' : rtt < 90 ? 'good' : rtt < 180 ? 'ok' : rtt < 350 ? 'weak' : 'bad';
  const pn = PATHN[path];
  return { rtt: Math.round(rtt), q, path: pn ? T(pn[0], pn[1]) : '', raw: path };
}
// [w40] nhịp gửi ảnh chụp theo đường truyền: nối thẳng 30/giây; qua máy chủ 20/giây (mỗi tin là một lượt gọi máy chủ), dồn ứ → 10/giây
function tune() {
  const r = ST.room; if (!r) return;
  let rl = false, bk = 0; try { rl = r.via === 'relay'; bk = r.backlog || 0; } catch (e) { /* */ }
  const every = !rl ? 4 : bk > 24000 ? 12 : 6;
  if (NH) NH.every = every;
  if (NG) NG.every = rl ? 6 : 4;
  if (NR) NR.every = !rl ? 2 : bk > 24000 ? 8 : 4; // rollback: gói phím 60/giây nối thẳng, 30/giây qua máy chủ (mỗi gói mang lại mọi khung chưa được báo nhận)
}
function stall(g) { if (!g || g.phase === 'intro' || g.phase === 'end') return false;
  if (g.net && g.net === NR) return NR.lag >= RB.MAXRB - 1 || now() - NR.lastSnap > (relay() ? 2500 : 1200); if (g.host) return !!(NH && NH.q.idle > (relay() ? 300 : Math.max(72, (NH.q.hold || 30) + 42))); return !!(NG && now() - NG.lastSnap > (relay() ? 2500 : 700)); }

// [w42] một hiệp kiểu rollback: hai máy chạy cùng trận (cùng luật, cùng hạt giống), mỗi máy điều khiển võ sĩ của mình
function rbRound(G) {
  const b = G.b, c = G.cfg;
  // cùng luật trên hai máy: bỏ phần cài đặt riêng của từng máy (luật 3D chỉ gắn ở máy bật 3D; gạt đòn có thể bị tắt trong cài đặt)
  if (b.r3) b.r3 = { ...b.r3, par: true, face: true }; else b._r3n = 1;
  for (const f of b.f) { f.keepFace = true; delete f.pw; delete f._pw3; }
  if (!NR) NR = new NetRB(send, { host: G.host, mk: mkClone, sendFast });
  NR.host = G.host;
  const rtt = NR.rtt || ST.rtt || netQ().rtt || 0; // ping đo trong kênh game (gồm hàng đợi + giả lập trễ) trước, ping đường truyền sau
  // độ trễ phím: nối thẳng gần (ping < 10 ms) 1 khung ≈ 8 ms · ~20 ms → 2 khung · xa hơn 3 khung (25 ms), phần còn lại do rollback bù; mạng rất chậm thì tăng thêm để khỏi đứng hình
  const d = NR.rtt ? NR.wantD() : Math.max(1, Math.min(RB.DMAX, Math.round((rtt / 2 + 6) / 8.33)));
  const mk = ((c.seed >>> 0) % 100000) * 10, rk = mk + G.round, seed = (((c.seed >>> 0) ^ Math.imul(G.round, 0x9e3779b1)) >>> 0);
  for (const m of early) if ((m.r | 0) >= rk && (m.r | 0) < mk + 10) NR.future.push(m); early = [];
  NR.begin(b, G.p1, G.foe, rk, seed, d);
  G.net = NR; tune();
  if (!G.host && rtt) G.phaseT = Math.min(0.3, rtt / 2000); // khách vào hiệp muộn hơn chủ phòng nửa vòng mạng: rút ngắn màn mở đầu tương ứng
}
// phân thân có ở máy chủ mà máy này chưa có (khi nạp trạng thái sửa lệch)
function mkClone(sp, id) {
  const b = NR && NR.b; if (!b) return null; const o = b.f.find((x) => x.id === sp[4]);
  const f = fighter({ id, team: sp[0], w: sp[1], s: [], col: sp[3], main: false, clone: true, name: o ? o.name : '', gear: o ? o.gear : [], look: o ? o.look : null });
  f.sc = sp[2]; f.maxHp = sp[5]; f.own = sp[4]; b.add(f); return f;
}

// ---------- vào phòng ----------
function enter(room) {
  if (!room) return;
  if (ST.room === room) { screen(); return; }
  if (ST.room) leave(true);
  const g = API.current(); if (g && g.kind !== 'demo') API.toMenu();
  Object.assign(ST, { room, rdy: false, peer: null, rtt: 0, drop: false, last: null, gone: '' }); NH = null; NG = null; NR = null; early = [];
  room.on('msg', onMsg);
  room.on('drop', () => setDrop(true));
  room.on('back', () => { setDrop(false); hello(); const G = inMatch(); if (G && G.host) { if (NH) NH.keyframe(); if (NR) NR.flushIn(true); send({ k: 'sync', r: G.round, w: G.wins, ph: G.phase }); } });
  room.on('leave', () => gone(T('Đối thủ đã rời phòng.', 'Your rival left the room.')));
  room.on('close', () => gone(T('Phòng đã đóng (chủ phòng rời đi hoặc mất kết nối).', 'The room closed (the host left or lost connection).')));
  clearInterval(ST.pingT); ST.pingT = setInterval(ping, 1000); ping();
  hello(); screen(); sfx('round');
}
function ping() { if (!ST.room) { clearInterval(ST.pingT); return; } tune(); send({ k: 'pi', t: Math.round(now()) }); }
// (kiểm thử / đo đạc) số liệu rollback của trận đang chạy
Online.rb = () => (NR ? { F: NR.F, rc: NR.rc, D: NR.D, lead: NR.lead, rtt: NR.rtt, rttMin: NR.rttMin, th: NR.th, stats: { ...NR.stats } } : null);
function hello() { send({ k: 'hi', L: myLoad(), rdy: ST.rdy, nm: myName(), map: ST.room && ST.room.isHost ? ST.map : undefined, v: 2 }); } // v ≥ 2: hiểu rollback (bản cũ còn trong bộ nhớ đệm thì chủ phòng dùng kiểu cũ)
function leave(silent) {
  const r = ST.room; if (!r) return; ST.room = null; clearInterval(ST.pingT); setDrop(false);
  try { r.off('msg', onMsg); r.close(); } catch (e) { /* */ }
  NH = NG = NR = null; early = [];
  const g = inMatch(); if (g) { g.net = null; g.netHold = false; }
  if (!silent) API.toMenu();
}
// đối thủ rời / phòng đóng: đang đánh → xử thắng (bỏ cuộc); ở sảnh → màn báo
function gone(msg) {
  const r = ST.room; if (!r) return; ST.room = null; clearInterval(ST.pingT); setDrop(false); try { r.off('msg', onMsg); r.close(); } catch (e) { /* */ }
  ST.gone = msg; const g = inMatch();
  if (g && g.phase !== 'end') { g.net = null; g.netHold = false; g.forfeit = 1; Hub.toast(msg, 3500); API.endMatch(true); return; }
  if (g) { g.net = null; }
  screen();
}
function setDrop(on) {
  ST.drop = on; ST.dropAt = on ? now() : 0; const g = inMatch(); if (g && g.phase !== 'end') g.netHold = on;
  if (on && !dropEl) {
    dropEl = document.createElement('div'); dropEl.className = 'onl-drop'; dropEl.setAttribute('role', 'alert');
    dropEl.innerHTML = '<div><i class="onl-spin" aria-hidden="true"></i><b>' + (ST.room && ST.room.isHost ? T('Đối thủ mất kết nối', 'Rival disconnected') : T('Mất kết nối với chủ phòng', 'Lost connection to the host')) + '</b><p>' + T('Đang chờ nối lại… trận tạm dừng', 'Waiting to reconnect… match paused') + ' <span data-c></span></p><button class="btn" data-x>' + T('Rời trận', 'Leave match') + '</button></div>';
    dropEl.querySelector('[data-x]').onclick = () => { sfx('ui'); leave(false); };
    document.getElementById('app').appendChild(dropEl);
    const tick = () => { if (!dropEl) return; const s = Math.max(0, 20 - Math.floor((now() - ST.dropAt) / 1000)); const c = dropEl.querySelector('[data-c]'); if (c) c.textContent = '(' + s + ' s)'; setTimeout(tick, 500); }; tick();
  } else if (!on && dropEl) { dropEl.remove(); dropEl = null; }
}

// ---------- tin nhắn ----------
function onMsg(d) {
  if (blk()) return;
  if (!d || typeof d !== 'object') return;
  if (d.k === 'fz') { if ((d.q | 0) <= FSEQ.last) return; FSEQ.last = d.q | 0; d = d.m; if (!d || typeof d !== 'object') return; } // (giả lập kênh nhanh) gói cũ hơn gói đã nhận → bỏ
  const G = inMatch(), k = d.k;
  if (k === 's') { if (G && !G.host && G.net && G.net.onSnap) G.net.onSnap(d, now()); return; }
  if (k === 'i') { if (G && G.host && G.net && G.net.onInput) G.net.onInput(d); return; }
  if (k === 'ri' || k === 'rx' || k === 'rq') { if (G && G.net === NR && NR) NR.onMsg(d); else if (early.length < 96) early.push(d); return; }
  if (k === 'pi') { send({ k: 'po', t: d.t }); return; }
  if (k === 'po') { const r = now() - d.t; if (r >= 0 && r < 10000) ST.rtt = ST.rtt ? ST.rtt * 0.7 + r * 0.3 : r; return; }
  if (k === 'map') { ST.hs = String(d.v || 'rand'); refresh(); return; } // khách: chủ phòng đổi đấu trường
  if (k === 'hi') { if (d.map) ST.hs = String(d.map); ST.peer = { L: cleanLoad(d.L), rdy: !!d.rdy, nm: String(d.nm || '').slice(0, 16), v: d.v | 0 }; if (ST.room && ST.room.isHost) maybeGo(); refresh(); return; }
  if (k === 'go') { if (ST.room && !ST.room.isHost) start(d); return; }
  if (!G || G.host) return;
  const me = ST.room ? ST.room.me : 1, W = (w) => [w[me] | 0, w[1 - me] | 0];
  if (k === 'ko') { if (G.phase === 'fight' && G.net !== NR) { /* rollback: máy khách tự thấy KO khi khung KO đã chốt (cùng trận) */ G.phase = 'ko'; G.phaseT = 0; G.b.over = true; G.b.winner = d.w; G.b.slow = Math.max(G.b.slow, 0.9); sfx('ko'); } }
  else if (k === 'rs') { G.wins = W(d.w); G.round = d.r | 0; API.setupRound(); sfx('round'); }
  else if (k === 'end') { G.wins = W(d.w); if (Array.isArray(d.st)) G.nst = d.st.map((x) => ({ dealt: +x.dealt || 0, taken: +x.taken || 0, combo: x.combo | 0 })); API.endMatch(G.wins[0] > G.wins[1]); }
  else if (k === 'sync') { G.wins = W(d.w); if ((d.r | 0) !== G.round && d.ph !== 'end') { G.round = d.r | 0; API.setupRound(); } }
}
// chủ phòng: cả hai sẵn sàng → bắt đầu (đấu trường chọn hoặc ngẫu nhiên)
function maybeGo() {
  if (!ST.room || !ST.room.isHost || !ST.rdy || !ST.peer || !ST.peer.rdy || inMatch() && inMatch().phase !== 'end') return;
  const map = MAP[ST.map] ? ST.map : MAPS[Math.floor(Math.random() * MAPS.length)].id;
  const d = { k: 'go', map, L: [myLoad(), ST.peer.L], n: [myName(), peerName()], sd: (Math.random() * 2147483647) >>> 0, rb: RB_ON && ST.peer.v >= 2 ? 1 : 0 };
  if (+QS.get('nethp') > 0) d.hp = Math.min(1, +QS.get('nethp')); // (kiểm thử) máu cả hai × hệ số – trận ngắn để thử hết hiệp / đấu lại
  send(d); start(d);
}
function start(d) {
  const room = ST.room; if (!room) return;
  const ok = (x) => validLoad(cleanLoad(x), false);
  const n = Array.isArray(d.n) ? d.n : [];
  const specs = [0, 1].map((i) => playerSpec(ok((d.L || [])[i] || {}), { progress: false, name: String(n[i] || (i ? T('Khách', 'Guest') : T('Chủ phòng', 'Host'))).slice(0, 16) }));
  if (+d.hp > 0 && +d.hp <= 1) for (const sp of specs) sp.hp = +d.hp;
  // hai người cùng bộ áo → khách đổi sang bộ màu khác cho dễ phân biệt (cả hai máy tính giống nhau)
  const lk = (i) => JSON.stringify([specs[i].look.outfitC, specs[i].look.pantsC, specs[i].look.scarf, specs[i].col]);
  if (lk(0) === lk(1)) { specs[1].look = { ...specs[1].look, outfitC: '#b0702c', pantsC: '#5a3a22', scarf: '#e0d2b0', belt: '#4a2a1a', outfit: '#b0702c' }; specs[1].col = '#b0702c'; }
  ST.rdy = false; if (ST.peer) ST.peer.rdy = false; ST.last = null; NH = null; NG = null; NR = null; early = early.filter((m) => Math.floor((m.r | 0) / 10) === ((d.sd >>> 0) % 100000));
  API.start('net', { map: MAP[d.map] ? d.map : 'temple', specs, me: room.me, rounds: 3, seed: d.sd >>> 0, rb: d.rb ? 1 : 0 });
}

// ---------- màn phòng: hai võ sĩ, đồ, đấu trường, sẵn sàng / đấu lại ----------
const handlers = () => UIC.handlers;
function refresh() { if (document.querySelector('#ui:not([hidden]) .scr.onl')) screen(); }
function card(Ld, nm, me, rdy, wait) {
  if (!Ld) return `<div class="onl-card wait"><i class="onl-spin" aria-hidden="true"></i><b>${esc(nm)}</b><small>${T('Đang kết nối…', 'Connecting…')}</small></div>`;
  const W = WEAPON[Ld.w] || WEAPON.sword, sk = (Ld.s || []).filter((s) => SKILL[s]);
  return `<div class="onl-card ${me ? 'me' : ''} ${rdy ? 'rdy' : ''}"><span class="onl-who">${me ? T('BẠN', 'YOU') : T('ĐỐI THỦ', 'RIVAL')}</span><b>${esc(nm)}</b><img alt="" src="${UIC.weaponThumb(W.id)}"><span class="onl-w">${esc(L(W))}</span>
    <small>${sk.map((s) => esc(L(SKILL[s]))).join(' · ') || T('Không chiêu', 'No skills')}</small><em class="onl-st">${rdy ? T('✓ Sẵn sàng', '✓ Ready') : T('Chưa sẵn sàng', 'Not ready')}</em></div>`;
}
const resHtml = (R) => R ? `<div class="onl-res ${R.win ? 'win' : 'lose'}"><small>${T('Kết quả', 'Result')}${R.forfeit ? ' · ' + T('đối thủ bỏ cuộc', 'rival forfeited') : ''}</small><b>${R.win ? T('BẠN THẮNG!', 'YOU WIN!') : T('BẠN THUA', 'YOU LOSE')}</b><span>${R.wins[0]} – ${R.wins[1]} · ${T('gây ', 'dealt ')}${Math.round(R.st.dealt || 0)} · ${T('nhận ', 'taken ')}${Math.round(R.st.taken || 0)} · combo ${R.st.combo || 0}</span></div>` : '';
function screen() {
  css(); const r = ST.room, R = ST.last;
  if (!r) { // phòng đã đóng
    UIC.show(UIC.hdr(T('Online', 'Online'), 'onlx') + `<div class="onl">${resHtml(R)}<p class="onl-msg">${esc(ST.gone || T('Phòng đã đóng.', 'The room is closed.'))}</p>
      <div class="row gorow"><button class="btn primary big" data-a="onlnew">${T('CHƠI ONLINE LẠI', 'PLAY ONLINE AGAIN')}</button><button class="btn" data-a="onlx">${T('Về menu', 'Main menu')}</button></div></div>`, 'onl setup');
    return;
  }
  const host = r.isHost, P = ST.peer, maps = ['rand', ...MAPS.map((m) => m.id)];
  const mapName = (id) => (id === 'rand' ? T('Ngẫu nhiên', 'Random') : L(MAP[id]));
  const res = resHtml(R);
  const go = ST.rdy ? T('HỦY SẴN SÀNG', 'CANCEL READY') : R ? T('ĐẤU LẠI', 'REMATCH') : T('SẴN SÀNG', 'READY');
  const hint = !P ? T('Đang chờ đối thủ vào phòng… Gửi mã ', 'Waiting for your rival… Share code ') + r.code : ST.rdy && !P.rdy ? T('Chờ đối thủ bấm Sẵn sàng…', 'Waiting for your rival to get ready…') : !ST.rdy && P.rdy ? (R ? T('Đối thủ muốn đấu lại!', 'Your rival wants a rematch!') : T('Đối thủ đã sẵn sàng!', 'Your rival is ready!')) : T('Cả hai bấm Sẵn sàng là vào trận. Thắng 2 hiệp.', 'Both press Ready to start. First to 2 rounds.');
  UIC.show(UIC.hdr(T('Online', 'Online') + ' · ' + T('Phòng ', 'Room ') + r.code, 'onlx') + `<div class="onl">${res}
    <div class="onl-vs">${card(myLoad(), myName(), true, ST.rdy)}<span class="onl-x">VS</span>${card(P && P.L, P ? peerName() : T('Đang chờ…', 'Waiting…'), false, P && P.rdy, true)}</div>
    <p class="onl-hint" role="status">${esc(hint)}</p>
    <div class="row gorow"><button class="btn primary big" data-a="onlrdy" ${P ? '' : 'disabled'}>${go}</button><button class="btn" data-a="onlload" ${ST.rdy ? 'disabled' : ''}>${UIC.gl('load')}${T('Trang bị', 'Loadout')}</button></div>
    <h3>${T('Đấu trường', 'Arena')}${host ? '' : ' · ' + T('chủ phòng chọn', 'host picks')}</h3>
    ${host ? `<div class="chips scroll">${maps.map((id) => `<button class="chip ${ST.map === id ? 'on' : ''}" data-a="onlmap" data-v="${id}" aria-pressed="${ST.map === id}">${esc(mapName(id))}</button>`).join('')}</div>` : `<p class="note">${esc(mapName(ST.hs || 'rand'))}</p>`}
    <p class="note">${T('Đồ tự do: mọi vũ khí, chiêu, giáp đều mở; cấp nâng cấp không tính (công bằng). ', 'Free gear: every weapon, skill and armor is unlocked; upgrades do not count (fair play). ')}${(() => { const q = netQ(); return q.rtt ? 'Ping ' + q.rtt + ' ms' + (q.path ? ' (' + q.path.toLowerCase() + ')' : '') + ' · ' : ''; })()}${T('Mã phòng ', 'Room code ')}<b>${esc(r.code)}</b></p>
    <div class="row"><button class="btn" data-a="onlx">${T('Rời phòng', 'Leave room')}</button>${hubDiag() ? `<button class="btn" data-a="onldiag">${T('Kiểm tra mạng', 'Network check')}</button>` : ''}</div></div>`, 'onl setup');
}
function hubDiag() { const H = typeof window !== 'undefined' && window.Hub; return H && H.net && typeof H.net.diag === 'function' ? H.net.diag : null; }
function css() {
  if (cssOn) return; cssOn = true; const st = document.createElement('style');
  st.textContent = `.onl{display:grid;gap:12px;max-width:760px;margin:0 auto}.onl-vs{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:stretch}
.onl-x{align-self:center;font:400 1.6rem Georgia,serif;opacity:.7}.onl-card{display:grid;gap:4px;justify-items:center;text-align:center;padding:12px 10px;border:1px solid var(--line);background:rgba(10,9,8,.55);min-height:150px}
.onl-card.me{border-color:rgba(224,138,110,.55)}.onl-card.rdy{box-shadow:inset 0 0 0 2px rgba(159,211,168,.6)}.onl-card img{width:110px;height:54px;object-fit:contain}.onl-card b{font-size:1.02rem;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.onl-card small{color:var(--mut);font-size:.76rem;line-height:1.35}.onl-who{font-size:.68rem;letter-spacing:.2em;font-weight:800;opacity:.7}.onl-w{font-weight:700;font-size:.86rem}.onl-st{font-style:normal;font-weight:800;font-size:.78rem;color:var(--mut)}.onl-card.rdy .onl-st{color:#9fd3a8}
.onl-card.wait{align-content:center;opacity:.7}.onl-hint{text-align:center;margin:0;font-weight:700}.onl-msg{text-align:center;font-weight:700;font-size:1.05rem;margin:18px 0}
.onl-res{display:grid;gap:2px;text-align:center;padding:10px;border:1px solid var(--line);background:rgba(10,9,8,.6)}.onl-res b{font:400 1.9rem Georgia,serif;letter-spacing:.12em}.onl-res.win b{color:#f0c890}.onl-res small,.onl-res span{color:var(--mut);font-size:.8rem}
.onl .gorow .btn.big{min-width:12em}.onl-spin{width:26px;height:26px;border-radius:50%;border:3px solid rgba(236,230,218,.2);border-top-color:#e08a6e;animation:onlsp .8s linear infinite;display:inline-block}@keyframes onlsp{to{transform:rotate(360deg)}}
.onl-drop{position:absolute;inset:0;display:grid;place-items:center;background:rgba(6,5,4,.55);z-index:30;pointer-events:auto}.onl-drop>div{display:grid;gap:8px;justify-items:center;text-align:center;padding:18px 22px;background:rgba(12,11,10,.92);border:1px solid rgba(236,230,218,.2);max-width:min(420px,90vw)}
.onl-drop b{font-size:1.1rem}.onl-drop p{margin:0;color:rgba(236,230,218,.75)}
@media (max-width:560px),(max-height:460px){.onl-card{min-height:0;padding:8px 6px}.onl-card img{width:80px;height:40px}.onl-res b{font-size:1.4rem}.onl{gap:8px}}
`;
  document.head.appendChild(st);
}
function rdyToggle() { ST.rdy = !ST.rdy; hello(); if (ST.room && ST.room.isHost) maybeGo(); screen(); }
// đăng ký nút (data-a) vào bộ xử lý chung của ui.js
{
  const H = handlers();
  H.onlrdy = () => rdyToggle();
  H.onlload = () => UIC.loadout({ back: () => { persist(); hello(); screen(); } });
  H.onldiag = () => { const d = hubDiag(); if (d) d(); };
  H.onlmap = (v) => { ST.map = v; send({ k: 'map', v }); screen(); };
  H.onlx = () => leave(false);
  H.onlnew = () => { API.toMenu(); Online.open(); };
}
