// Thủ Giường – đánh dấu & lệnh nhanh cho đồng đội (phím Z/X/C/G, nút 📢 trên cảm ứng)
// Người chơi: đánh dấu điểm đang nhìn (hoặc kẻ địch trong tầm ngắm), hô "Tấn công!", "Về thủ giường!", "Cần giúp!", "Rõ!".
// Bot cùng đội nghe lệnh: tấn công đảo được đánh dấu, về giữ giường, chạy tới chi viện, dồn đánh kẻ địch bị đánh dấu.
// Bot cũng tự báo khi giường đội bị tấn công. Dấu hiện cho cả đội (người chơi chia đôi màn hình cùng đội cũng thấy).
import { TEAMS } from './data.js';
import { angDiff } from './math.js';

const T = (vi, en) => window.Hub.t(vi, en);
export const PINGS = {
  mark: { ic: '📍', vi: 'Đánh dấu', en: 'Marked', col: '#ffd24a' },
  enemy: { ic: '⚠', vi: 'Địch ở đây!', en: 'Enemy here!', col: '#ff5a5a' },
  attack: { ic: '⚔', vi: 'Tấn công!', en: 'Attack!', col: '#ff8a3c' },
  defend: { ic: '🛡', vi: 'Về thủ giường!', en: 'Defend the bed!', col: '#5fb0ff' },
  help: { ic: '🆘', vi: 'Cần giúp!', en: 'Need help!', col: '#ff6a8a' },
  ok: { ic: '👍', vi: 'Rõ!', en: 'Roger!', col: '#8dffb0' },
  bed: { ic: '🛏', vi: 'Giường bị tấn công!', en: 'Bed under attack!', col: '#ff5a5a' },
};
export const PING_MENU = ['mark', 'attack', 'defend', 'help', 'ok'];
const LIFE = { mark: 7, enemy: 4.5, attack: 7, defend: 6, help: 8, ok: 0, bed: 6 };

export class Pings {
  constructor(app) { this.app = app; this.list = []; this.botCd = new Map(); }
  reset() { this.list.length = 0; this.botCd.clear(); }
  // người chơi thứ i ra lệnh
  human(i, kind) { return this.fromPlayer(this.app.humans[i], kind, i); }
  // [online] dùng chung cho người chơi ở máy này và người chơi ở máy khác (chủ phòng tính hộ rồi gửi cả phòng)
  fromPlayer(p, kind, i = -1) {
    const app = this.app, g = app.game; if (!g || !p || !PINGS[kind] || app.state !== 'match') return;
    const now = g.time; if (p.pingT && now - p.pingT < 0.5) return; p.pingT = now;
    let at = null, ent = null;
    if (kind !== 'ok' && p.alive) {
      const o = g.eye(p), d = g.look(p); const ox = o[0], oy = o[1], oz = o[2], dx = d[0], dy = d[1], dz = d[2];
      const e = g.rayEnt([ox, oy, oz], [dx, dy, dz], 70, p.team, 0.5, p), b = g.world.ray(ox, oy, oz, dx, dy, dz, 110);
      if (e && (!b || e.t < b.t)) { ent = e.e; if (kind === 'mark') kind = 'enemy'; }
      else if (b) at = [b.x + 0.5 + b.nx * 0.5, b.y + 0.5 + b.ny * 0.6, b.z + 0.5 + b.nz * 0.5];
    }
    if (!at && !ent && (kind === 'mark')) { if (i >= 0) app.huds[i] && app.huds[i].popup(T('Hãy nhìn vào khối hoặc kẻ địch để đánh dấu', 'Aim at a block or an enemy to mark it'), 'bad'); return; }
    if (!at && !ent && kind !== 'ok') at = [p.x, p.y + 1.2, p.z];
    this.add(p, kind, at, ent);
    this.orderBots(p, kind, at, ent);
    if (app.net && app.net.host) app.net.onPing(p, kind, at, ent);
  }
  add(p, kind, at, ent) {
    const app = this.app, g = app.game, P = PINGS[kind]; const life = LIFE[kind] || 5;
    // mỗi người giữ tối đa 1 dấu vị trí đang sống (dấu mới thay dấu cũ) + 1 dấu kẻ địch
    if (life) { for (let k = this.list.length - 1; k >= 0; k--) { const m = this.list[k]; if (m.by === p && (!!m.ent === !!ent)) this.list.splice(k, 1); } this.list.push({ by: p, team: p.team, kind, x: at ? at[0] : 0, y: at ? at[1] : 0, z: at ? at[2] : 0, ent, t0: g.time, life }); if (this.list.length > 24) this.list.shift(); }
    const nm = `<b style="color:${TEAMS[p.team].col}">${esc(p.name)}</b>`; const tgt = ent ? ` → <b style="color:${TEAMS[ent.team].col}">${esc(ent.name)}</b>` : '';
    app.huds.forEach((h, i) => { const me = app.humans[i]; if (me && me.team === p.team) h.feed(`${nm} <i>${P.ic}</i> ${T(P.vi, P.en)}${tgt}`, p.team, 5, me === p); });
    if (app.humans.some((h) => h.team === p.team)) app.sfx(kind === 'bed' || kind === 'enemy' ? 'pingWarn' : 'ping');
  }
  // bot cùng đội nghe lệnh của người chơi
  orderBots(p, kind, at, ent) {
    const g = this.app.game; const bots = g.players.filter((q) => q !== p && q.team === p.team && q.bot && q.alive !== undefined); if (!bots.length) return;
    const now = g.time; let ack = null;
    if (kind === 'attack') {
      const tgt = at ? this.nearestEnemyTeam(p.team, at) : null;
      for (const q of bots) { const b = q.bot; b.cmd = { kind: 'attack', until: now + 45, team: tgt }; b.state = 'rush'; if (tgt != null) b.target = tgt; ack = ack || q; }
    } else if (kind === 'defend') {
      // gần giường nhất về thủ (ít nhất 1, tối đa nửa đội bot nếu nhiều)
      const bd = g.map.teams[p.team].bed; if (!g.teams[p.team].bed || !bd) { this.say(bots[0], 'ok', T('Giường mất rồi!', 'Bed is gone!')); return; }
      const sorted = bots.slice().sort((a, b) => Math.hypot(a.x - bd[0], a.z - bd[2]) - Math.hypot(b.x - bd[0], b.z - bd[2]));
      const n = Math.max(1, Math.ceil(sorted.length / 2)); for (let k = 0; k < n; k++) { const b = sorted[k].bot; b.cmd = { kind: 'defend', until: now + 40 }; b.state = 'defend'; b.defended = 0; ack = ack || sorted[k]; }
    } else if (kind === 'help') {
      for (const q of bots) { if (!q.alive || Math.hypot(q.x - p.x, q.z - p.z) > 60) continue; q.bot.cmd = { kind: 'help', until: now + 12, p }; ack = ack || q; }
    } else if (kind === 'enemy' && ent) {
      for (const q of bots) { if (!q.alive || Math.hypot(q.x - ent.x, q.z - ent.z) > 34) continue; q.bot.focus = { q: ent, until: now + 8 }; ack = ack || q; }
    } else if (kind === 'mark' && at) {
      const tgt = this.nearestEnemyTeam(p.team, at, 22); if (tgt != null) for (const q of bots) { if (q.bot.state === 'rush' || q.bot.state === 'hunt') q.bot.target = tgt; }
    }
    if (ack) { const q = ack; setTimeout(() => { if (this.app.game === g && q.alive) this.say(q, 'ok'); }, 500 + Math.random() * 500); }
  }
  // bot tự báo (giường bị tấn công) – giới hạn 1 lần / 15 s mỗi đội
  bot(q, kind, ent) {
    const g = this.app.game; if (!g || !this.app.humans.some((h) => h.team === q.team)) return; const k = q.team + kind, t = this.botCd.get(k) || -99; if (g.time - t < 15) return; this.botCd.set(k, g.time);
    this.add(q, kind, ent ? null : [q.x, q.y + 1.2, q.z], ent || null);
  }
  say(q, kind, txt) { const app = this.app, P = PINGS[kind]; app.huds.forEach((h, i) => { const me = app.humans[i]; if (me && me.team === q.team) h.feed(`<b style="color:${TEAMS[q.team].col}">${esc(q.name)}</b> <i>${P.ic}</i> ${txt || T(P.vi, P.en)}`, q.team, 3.5); }); }
  nearestEnemyTeam(team, at, maxD = 1e9) { const g = this.app.game; let best = null, bd = maxD; for (const Tm of g.teams) { if (!Tm || Tm.id === team || !Tm.alive) continue; const c = g.map.teams[Tm.id].c; const d = Math.hypot(c[0] - at[0], c[2] - at[2]); if (d < bd) { bd = d; best = Tm.id; } } return best; }
  update() { const g = this.app.game; if (!g) return; for (let k = this.list.length - 1; k >= 0; k--) { const m = this.list[k]; if (g.time - m.t0 > m.life || (m.ent && !m.ent.alive)) this.list.splice(k, 1); } }
  // vẽ dấu (2D, trên lớp hud2) cho khung nhìn v
  draw(c, v, R, cam, tu) {
    const app = this.app, g = app.game, me = v.p; if (!me || !this.list.length) return;
    for (const m of this.list) {
      if (m.team !== me.team) continue; const P = PINGS[m.kind]; const age = g.time - m.t0, fade = Math.min(1, (m.life - age) / 0.8);
      const x = m.ent ? m.ent.x : m.x, y = m.ent ? m.ent.y + 2.6 : m.y, z = m.ent ? m.ent.z : m.z; const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
      const s = app.project(x, y, z, R); const pad = 34 * tu; let sx, sy, edge = false;
      if (s && s[0] > R.x + pad && s[0] < R.x + R.w - pad && s[1] > R.y + pad && s[1] < R.y + R.h - pad) { sx = s[0]; sy = s[1]; }
      else { // ngoài khung: ghim ở mép theo hướng
        const a = angDiff(me.yaw, Math.atan2(-(x - cam.x), -(z - cam.z))); const cx = R.x + R.w / 2, cy = R.y + R.h / 2, ex = R.w / 2 - pad, ey = R.h / 2 - pad;
        const dx = -Math.sin(a), dy = s && Math.abs(a) < 1.4 ? (s[1] - cy) / (R.h / 2) : -Math.cos(a) * 0.35; const k = Math.min(ex / Math.max(1e-3, Math.abs(dx)), ey / Math.max(1e-3, Math.abs(dy))); sx = cx + dx * k; sy = cy + dy * k; edge = true;
      }
      const pop = age < 0.25 ? 1 + (0.25 - age) * 2.4 : 1, r = 17 * tu * pop; c.globalAlpha = Math.max(0, fade) * (edge ? 0.85 : 1);
      // ghim: hình thoi màu lệnh + vòng sóng lan
      if (!edge) { const w = (age % 1.2) / 1.2; c.strokeStyle = P.col; c.lineWidth = 2.2 * tu; c.globalAlpha *= 1 - w; c.beginPath(); c.arc(sx, sy, r * (1 + w * 1.6), 0, 6.283); c.stroke(); c.globalAlpha = Math.max(0, fade); }
      c.fillStyle = 'rgba(10,14,28,.78)'; c.strokeStyle = P.col; c.lineWidth = 2.5 * tu; c.beginPath(); c.moveTo(sx, sy - r * 1.25); c.lineTo(sx + r, sy); c.lineTo(sx, sy + r * 1.25); c.lineTo(sx - r, sy); c.closePath(); c.fill(); c.stroke();
      c.font = Math.round(17 * tu) + "px system-ui,sans-serif"; c.fillStyle = "#fff"; c.fillText(P.ic, sx, sy + 1);
      c.font = "800 " + Math.round(14 * tu) + "px system-ui,sans-serif"; const lab = (m.ent ? m.ent.name : T(P.vi, P.en)) + ' · ' + Math.round(d) + 'm';
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.75)'; c.fillStyle = P.col; const ly = sy + r * 1.25 + 10 * tu; c.strokeText(lab, sx, ly); c.fillText(lab, sx, ly);
    }
    c.globalAlpha = 1;
  }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
