// Bed War – [online] chơi mỗi người một máy qua Hub.net (mã phòng / link mời).
// Sảnh đội (chọn đội / chia tự động, chủ phòng chọn số đội, cỡ đội, bản đồ, độ khó máy) → trận do chủ phòng chạy (netsync.js)
// → kết quả → ván mới hoặc rời phòng. Ghế trống: máy chơi thay. Khách rớt mạng: máy giữ chỗ, nối lại thì trả quyền.
// Chủ phòng rời: trận kết thúc, báo rõ cho mọi người.
import { HostSync, ClientSync, SNAP_EVERY } from './netsync.js';
import { Bot } from './ai.js';
import { ruleStep, RULES } from './modes.js'; // [map] luật chơi
import { THEMES, TEAMS } from './data.js';
import { swapSlots, chatOk } from './hudcalc.js'; // [inv] đổi chỗ ô đồ · [chat] trò chuyện nhanh

const Hub = window.Hub; const T = (vi, en) => Hub.t(vi, en);
export const TEAM_OPTS = [2, 3, 4, 8];
const BOT_NAMES = ['Mèo Ú', 'Tí Sún', 'Cò Lửa', 'Bin Bin', 'Gấu Mập', 'Sóc Nâu', 'Kiến Lửa', 'Cáo Bạc', 'Rồng Con', 'Ốc Sên', 'Bắp Rang', 'Củ Cải', 'Na Na', 'Tôm Hùm', 'Mít Tơ', 'Cú Mèo', 'Bò Sữa', 'Chuột Chũi', 'Vịt Bầu', 'Khỉ Con'];

// chia đội: giữ lựa chọn hợp lệ, người "tự động" vào đội ít người nhất; cỡ đội tự nâng khi cần (thuần – có kiểm thử)
export function planTeams(picks, present, nTeams, size) {
  const cnt = new Array(nTeams).fill(0), out = picks.map(() => -1);
  present.forEach((on, s) => { if (!on) return; const t = picks[s]; if (t >= 0 && t < nTeams) { out[s] = t; cnt[t]++; } });
  present.forEach((on, s) => { if (!on || out[s] >= 0) return; let b = 0; for (let t = 1; t < nTeams; t++) if (cnt[t] < cnt[b]) b = t; out[s] = b; cnt[b]++; });
  return { team: out, size: Math.max(size, ...cnt), cnt };
}
// danh sách người trong trận (theo thứ tự đội → người → máy) – cùng thứ tự trên mọi máy
export function buildRoster(lb, names, seed) {
  const nT = lb.cfg.teams, plan = planTeams(lb.pick, lb.on, nT, lb.cfg.size); const ro = []; let bi = seed % BOT_NAMES.length;
  for (let t = 0; t < nT; t++) {
    let k = 0;
    lb.on.forEach((on, s) => { if (!on || plan.team[s] !== t) return; const pr = lb.prof[s] || {}; ro.push({ s, t, n: names[s] || T('Người chơi', 'Player') + ' ' + (s + 1), sk: pr.sk || 'scout', to: pr.to | 0, au: pr.au || 'none', kf: pr.kf || 'poof', as: pr.as ? 1 : 0, bf: pr.bf || 'splinter', dn: pr.dn || 'cheer', ti: pr.ti || '' }); k++; });
    for (; k < plan.size; k++) ro.push({ s: -1, t, n: BOT_NAMES[bi++ % BOT_NAMES.length] + ' 🤖', sk: ['scout', 'knight', 'pirate', 'ninja', 'mage', 'golem'][(bi * 7 + t) % 6], to: (bi + t) % 5, au: 'none', kf: 'poof', r: k === 0 && plan.size > 1 ? 'defend' : (bi + t) % 3 ? 'rush' : 'defend' });
  }
  return { ro, size: plan.size };
}

export class Online {
  constructor(app, room) {
    this.app = app; this.room = room; this.host = room.isHost; this.me = room.me; this.names = room.names.slice(); this.n = room.n;
    this.state = 'lobby'; this.matchId = 0; this.hs = null; this.cs = null; this.g = null; this.tickN = 0; this.reqN = 0; this.ended = false; this.lostHost = false;
    this.lb = { cfg: { teams: 2, size: Math.max(1, Math.ceil(room.n / 2)), diff: 1, theme: -1, rule: 0 }, pick: new Array(room.n).fill(-1), on: new Array(room.n).fill(true), prof: [] };
    if (this.lb.cfg.size > 4) this.lb.cfg.size = 4;
    const pr = app.prof; this.myProf = { sk: pr.skin, to: pr.tone | 0, au: pr.aura || 'none', kf: pr.killfx || 'poof', bf: pr.bedfx || 'splinter', dn: pr.dance || 'cheer', ti: pr.title || '', as: Hub.isTouch ? 1 : 0, lv: pr.level | 0 };
    this.lb.prof[this.me] = this.myProf;
    this.onMsg = (m, from) => this.msg(m, from); room.on('msg', this.onMsg);
    room.on('leave', (s) => this.left(s)); room.on('drop', (s) => this.drop(s)); room.on('back', (s) => this.back(s)); room.on('close', () => this.closed());
    if (!this.host) this.send({ t: 'hi', p: this.myProf });
    else this.pushLobby();
    // chủ phòng ẩn thẻ (đổi ứng dụng): khung hình dừng → vẫn chạy mô phỏng thô để khách không bị đứng hình
    this.bgT = setInterval(() => { if (this.host && document.hidden && this.state === 'match' && this.app.game === this.g) this.app.bgStep(); }, 100);
  }
  send(m) { try { return this.room.send(m, 0); } catch (e) { Hub.error && Hub.error(e); return false; } }
  // ---------- sảnh đội ----------
  pushLobby() { if (!this.host) return; this.send({ t: 'lb', lb: this.lb, id: this.matchId }); this.app.ui.onlineLobby && this.state === 'lobby' && this.app.ui.onlineLobby(this); }
  pickTeam(t) {
    if (this.host) { this.lb.pick[this.me] = t; this.pushLobby(); }
    else { this.lb.pick[this.me] = t; this.send({ t: 'tm', v: t }); this.app.ui.onlineLobby(this); }
  }
  setCfg(k, v) { if (!this.host) return; this.lb.cfg[k] = v; if (k === 'teams') this.lb.pick = this.lb.pick.map((t) => (t >= v ? -1 : t)); this.pushLobby(); }
  autoTeams() { if (!this.host) return; this.lb.pick = this.lb.pick.map(() => -1); const p = planTeams(this.lb.pick, this.lb.on, this.lb.cfg.teams, this.lb.cfg.size); this.lb.pick = p.team; this.pushLobby(); }
  plan() { return planTeams(this.lb.pick, this.lb.on, this.lb.cfg.teams, this.lb.cfg.size); }
  start() {
    if (!this.host) return;
    const c = this.lb.cfg, seed = ((Math.random() * 1e6) | 0) + 1, theme = c.theme < 0 ? (Math.random() * THEMES.length) | 0 : c.theme;
    const { ro, size } = buildRoster(this.lb, this.names, seed);
    this.matchId++;
    const rule = c.rule >= 0 && c.rule < RULES.length ? c.rule | 0 : 0;
    const go = { t: 'go', id: this.matchId, cfg: { theme, teams: c.teams, size, diff: c.diff, seed, rule }, ro };
    this.lastGo = go; this.send(go); this.begin(go);
  }
  // ---------- trận ----------
  begin(go) {
    this.state = 'match'; this.ended = false; this.matchId = go.id; this.go = go;
    const app = this.app; app.startOnline({ kind: 'online', theme: go.cfg.theme, teams: go.cfg.teams, size: go.cfg.size, diff: go.cfg.diff, seed: go.cfg.seed, rule: go.cfg.rule | 0, ro: go.ro, me: this.me, humans: 1 }, this);
  }
  // main.startOnline gọi sau khi đã thêm người chơi
  attach(g) {
    this.g = g; this.tickN = 0;
    if (this.host) {
      this.hs = new HostSync(g); g.fx = this.hs.wrapFx(g.fx);
      g.players.forEach((p) => { if (p.seat > 0) { if (this.lb.on[p.seat]) this.hs.addRemote(p); else this.botify(p); } });
      this.cs = null;
    } else {
      const meIdx = g.players.findIndex((p) => p.seat === this.me);
      this.cs = new ClientSync(g, meIdx, g.fx, (k, a) => this.custom(k, a)); this.hs = null;
      if (this.pendSnap) { const q = this.pendSnap; this.pendSnap = null; q.forEach((m) => this.cs.apply(m, performance.now() / 1000)); }
    }
  }
  get vo() { return this.cs ? this.cs.vo : null; }
  // một nhịp mô phỏng 1/60 s
  step(dt) {
    const g = this.g; if (!g || g !== this.app.game) return;
    if (this.host) {
      this.hs.step(); g.step(dt); if (g.rs) ruleStep(g, dt);
      // [w39] có máy đi qua máy chủ (mạng chặn nối thẳng): thưa hơn, hàng đợi gửi nghẽn thì thưa nữa (máy khách tự tăng độ trễ vẽ)
      // [w42] ảnh chụp nhỏ hơn ~3 lần (riêng từng máy, chỉ phần đổi) → qua máy chủ vẫn 15 ảnh/giây khi không nghẽn
      let se = SNAP_EVERY; try { if (this.room.via === 'relay') { const bl = this.room.backlog || 0; se = bl > 60000 ? SNAP_EVERY * 4 : bl > 24000 ? SNAP_EVERY * 2 : 4; } } catch (e) { /* */ }
      if (++this.tickN % se === 0) this.sendSnaps();
    } else if (this.cs) {
      // [w42] kênh nhanh (nối thẳng, Hub.net mới): điều khiển đi kênh không chặn đầu hàng, mỗi gói kèm lại 8 nhịp gần nhất
      const now = performance.now() / 1000, fast = this.fastOk(), m = this.cs.tickInput(now, fast); if (m) { if (fast) { try { this.room.sendFast(m, 0, 'in'); } catch (e) { this.send(m); } } else this.send(m); }
      // [w42] lỡ một ảnh chụp (mất mạng giây lát…) → xin chủ phòng ảnh đầy đủ (tối đa 1 lần/giây)
      if (this.cs.wantFull && !(now - (this.rfT || 0) < 1)) { this.rfT = now; this.send({ t: 'rf' }); }
    }
  }
  // [w42] mỗi máy khách một ảnh chụp riêng (phần chung tính 1 lần): túi đồ / trạng thái riêng chỉ gửi cho chính người đó, người ở xa gửi thưa hơn
  sendSnaps() {
    const hs = this.hs, g = this.g, fast = this.fastOk(); hs.beginSnap();
    for (let s = 1; s < this.n; s++) {
      if (!this.lb.on[s]) continue;
      const p = g.players.find((q) => q.seat === s) || null;
      // [w42] có kênh nhanh: vị trí/trạng thái riêng đi kênh nhanh (mất thì gói sau thay, không chặn đầu hàng), phần còn lại đi kênh tin cậy
      if (fast) { const { f, r } = hs.snapshotSplit(p, s); try { this.room.sendFast(f, s, 'sn'); } catch (e) { /* */ } if (r && !this.sendTo(r, s)) { hs.markFull(s); this.sendFail = (this.sendFail || 0) + 1; } continue; }
      const m = hs.snapshotFor(p, s);
      if (!this.sendTo(m, s)) { hs.markFull(s); this.sendFail = (this.sendFail || 0) + 1; } // không gửi được (đang mất kết nối) → lần sau gửi đầy đủ
    }
    hs.endSnap();
  }
  fastOk() { try { return !!(this.room.sendFast && this.room.fast); } catch (e) { return false; } }
  sendTo(m, seat) { try { return this.room.send(m, seat) !== false; } catch (e) { Hub.error && Hub.error(e); return false; } }
  frame(dt) {
    if (this.g !== this.app.game) return;
    if (this.cs) { this.cs.frame(performance.now() / 1000, dt); return; }
    // chủ phòng: người ở máy khác được bước theo từng gói (không đều theo khung hình) → vẽ theo vị trí làm mượt
    const k = 1 - Math.exp(-dt * 16);
    for (const p of this.g.players) { if (!p.netCtl) { p.sx = null; continue; } if (p.sx == null || Math.abs(p.sx - p.x) + Math.abs(p.sy - p.y) + Math.abs(p.sz - p.z) > 4) { p.sx = p.x; p.sy = p.y; p.sz = p.z; } else { p.sx += (p.x - p.sx) * k; p.sy += (p.y - p.sy) * k; p.sz += (p.z - p.sz) * k; } }
  }
  botify(p, temp) {
    if (!this.hs) return; this.hs.dropRemote(p); p.bot = new Bot(this.g, p, Math.max(1, this.go.cfg.diff), 'rush'); p.botTemp = !!temp;
  }
  // ---------- tin nhắn ----------
  msg(m, from) {
    if (!m || typeof m !== 'object') return;
    if (this.host) {
      if (from <= 0 || from >= this.n) return;
      const p = this.g && this.state === 'match' ? this.g.players.find((q) => q.seat === from) : null;
      switch (m.t) {
        case 'i': if (p && p.netCtl) this.hs.onInput(p, m); break;
        case 'hi': this.lb.prof[from] = m.p || {}; this.pushLobby(); if (this.state === 'match') this.resync(from); break;
        case 'rf': if (this.state === 'match') this.resync(from); break;
        case 'tm': if (this.state === 'lobby' && Number.isInteger(m.v) && m.v >= -1 && m.v < this.lb.cfg.teams) { this.lb.pick[from] = m.v; this.pushLobby(); } break;
        case 'b': if (p) this.hostBuy(p, m); break;
        case 'pg': if (p && p.alive && typeof m.k === 'string') this.app.pings.fromPlayer(p, m.k); break;
        case 'sel': break;
      }
      return;
    }
    if (from !== 0) return; // tin khách khác (máy chủ phòng chuyển tiếp) – không cần
    switch (m.t) {
      case 'lb': this.lb = m.lb; if (this.lb.prof) this.lb.prof[this.me] = this.myProf; if (this.state === 'lobby' || (this.state === 'match' && m.id === this.matchId && this.ended)) { if (this.state !== 'lobby') { this.state = 'lobby'; this.app.leaveOnlineMatch(); } this.app.ui.onlineLobby(this); } break;
      case 'go': if (m.id !== this.matchId || this.state !== 'match') { this.pendSnap = null; this.begin(m); } break;
      case 's': case 'sf': if (this.cs && this.state === 'match') this.cs.apply(m, performance.now() / 1000); else if (this.state === 'match') (this.pendSnap || (this.pendSnap = [])).push(m); break;
      case 'wc': if (this.cs && m.id === this.matchId) this.cs.applyWorld(m.c); break;
      case 'lobby': this.toLobby(); break;
    }
  }
  custom(k, a) {
    const app = this.app, g = this.g;
    if (k === 'br') { const [pi, kind, v, r] = a; if (pi === this.cs.me) app.shopResult(0, kind, v, r); }
    else if (k === 'pg') { const [bi, kind, at, ei] = a; const p = g.players[bi]; if (p) app.pings.add(p, kind, at, ei != null && ei >= 0 ? g.players[ei] : null); }
    else if (k === 'msg') { app.huds.forEach((h) => h.feed(a[0])); }
    else if (k === 'qc') { const p = g.players[a[0]]; if (p) app.showChat(p, a[1] | 0); }
  }
  // khách mua đồ: kiểm tra ở chủ phòng (đứng gần người bán, đủ tiền, còn chỗ…)
  hostBuy(p, m) {
    const g = this.g; let r = 'err';
    if (m.k === 'swap') { swapSlots(p, m.v); return; }
    if (m.k === 'chat') { this.onChat(p, +m.v); return; } // [chat] // [inv] kéo-thả thanh vật phẩm: không cần đứng gần người bán, kết quả về qua ảnh chụp túi đồ
    if (!p.alive) r = 'dead'; else if (!this.app.nearKiosk(p)) r = 'far';
    else if (m.k === 'buy') r = g.buy(p, String(m.v)); else if (m.k === 'upg') r = g.buyUpgrade(p, String(m.v)); else if (m.k === 'trap') r = g.buyTrap(p, String(m.v));
    this.hs.custom('br', this.hs.idx.get(p), m.k, m.v, r);
  }
  buy(kind, v) { this.send({ t: 'b', k: kind, v, q: ++this.reqN }); return 'wait'; }
  ping(kind) { this.send({ t: 'pg', k: kind }); }
  // [chat] câu trò chuyện nhanh: khách gửi chỉ số câu → chủ phòng kiểm tra nhịp rồi phát cả phòng (máy cũ không biết 'qc' thì bỏ qua)
  chat(idx) { if (this.host) this.onChat(this.app.humans[0], idx); else this.send({ t: 'b', k: 'chat', v: idx, q: ++this.reqN }); }
  onChat(p, idx) { if (!this.hs || !this.g || !chatOk(p, performance.now() / 1000, idx)) return; this.hs.custom('qc', this.hs.idx.get(p), idx); this.app.showChat(p, idx); }
  // chủ phòng: dấu hiệu (của mình hoặc của khách) → gửi cả phòng
  onPing(p, kind, at, ent) { if (!this.hs) return; this.hs.custom('pg', this.hs.idx.get(p), kind, at ? at.map((v) => Math.round(v * 100) / 100) : null, ent ? this.hs.idx.get(ent) : -1); }
  // ---------- mất kết nối / nối lại / rời ----------
  left(s) {
    if (this.host) {
      if (s <= 0) return; this.lb.on[s] = false; this.lb.pick[s] = -1;
      if (this.state === 'match' && this.g) { const p = this.g.players.find((q) => q.seat === s); if (p) { this.botify(p, false); this.hs.custom('msg', '🤖 ' + escH(p.name) + T(' đã rời phòng – máy chơi thay', ' left – a bot takes over')); this.app.huds.forEach((h) => h.feed('🤖 ' + escH(p.name) + T(' đã rời phòng – máy chơi thay', ' left – a bot takes over'))); } }
      this.pushLobby();
      return;
    }
    if (s === 0) this.hostGone();
  }
  drop(s) {
    if (this.host) { if (this.state === 'match' && this.g) { const p = this.g.players.find((q) => q.seat === s); if (p && p.netCtl) this.botify(p, true); } return; }
    if (s === 0) this.app.netBanner(T('Mất kết nối với chủ phòng – đang nối lại…', 'Lost connection to the host – reconnecting…'));
  }
  back(s) {
    if (this.host) {
      if (this.state === 'match' && this.g) { const p = this.g.players.find((q) => q.seat === s); if (p && p.botTemp) { p.bot = null; p.botTemp = false; this.hs.addRemote(p); } }
      if (this.state === 'match') this.resync(s); else this.pushLobby();
      return;
    }
    if (s === 0) this.app.netBanner(null);
  }
  // gửi lại toàn bộ cho máy vừa nối lại: thông tin trận + mọi ô đã đổi + ảnh chụp đầy đủ
  // [w42] chỉ gửi cho máy cần (trước đây gửi cả phòng); ảnh chụp kế tiếp cho máy đó là ảnh đầy đủ
  resync(seat) {
    if (!this.host || !this.hs || !this.lastGo) return;
    if (!(seat > 0)) { for (let s = 1; s < this.n; s++) if (this.lb.on[s]) this.resync(s); return; }
    const t = performance.now(); if (this.rsT && this.rsT[seat] && t - this.rsT[seat] < 400) { this.hs.markFull(seat); return; } (this.rsT || (this.rsT = []))[seat] = t; // (nhiều yêu cầu dồn: gửi 1 lần)
    this.sendTo(this.lastGo, seat);
    for (const c of this.hs.worldChunks()) this.sendTo({ t: 'wc', id: this.matchId, c }, seat);
    this.hs.markFull(seat);
  }
  hostGone() {
    if (this.lostHost) return; this.lostHost = true;
    this.app.netBanner(null); this.app.onlineEnded(T('Chủ phòng đã rời phòng – trận đấu kết thúc.', 'The host left the room – the match is over.'));
  }
  closed() { if (this.leaving) return; if (!this.host) this.hostGone(); }
  // ---------- sau trận ----------
  matchOver() { this.ended = true; }
  toLobby() {
    if (this.host) { this.state = 'lobby'; this.send({ t: 'lobby' }); this.pushLobby(); this.app.leaveOnlineMatch(); this.app.ui.onlineLobby(this); return; }
    this.state = 'lobby'; this.app.leaveOnlineMatch(); this.app.ui.onlineLobby(this);
  }
  leave() { this.leaving = true; clearInterval(this.bgT); try { this.room.off('msg', this.onMsg); this.room.close(); } catch (e) { /* */ } }
}
function escH(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
export { TEAMS };
