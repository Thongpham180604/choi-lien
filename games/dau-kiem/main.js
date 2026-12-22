// Đấu Kiếm – hai kiếm sĩ trên đường đấu dọc. Chạm nhanh để đâm tới; lùi lại đúng lúc để gạt kiếm đối thủ (gạt thành công làm họ choáng). Bị dồn ra khỏi vạch cuối cũng mất điểm.
import { duel, Hub, T, icon } from './duel.js';
const GC = {}; // gradient tĩnh: tạo một lần, không cấp phát mỗi khung hình
import { bong } from './kit.js';
let W = 360, CX = W / 2; const H = 600, END0 = H - 40, END1 = 40, REACH = 70, R = 18;
let STAND = null;
function stands(ctx) { if (!STAND || STAND.w !== W) { const sc = 2, c = document.createElement('canvas'); c.width = W * sc; c.height = H * sc; const x = c.getContext('2d'); x.scale(sc, sc); const NR = Math.floor((W / 2 - 74) / 26);
    for (let side = 0; side < 2; side++) for (let r = 3; r < NR; r++) { const x0 = side ? W - 18 - r * 26 : 18 + r * 26; x.fillStyle = 'rgba(20,14,44,' + Math.min(0.35, 0.08 + (r - 3) * 0.03) + ')'; x.fillRect(x0 - 13, 22, 26, H - 30);
      for (let k = 0; k < 15; k++) { const y = 40 + k * 38 + (r % 2) * 19; x.fillStyle = ['#5b4f94', '#6a5da6', '#51477f', '#62559c'][(k + r) % 4]; x.globalAlpha = Math.max(0.45, 1 - (r - 3) * 0.06); x.beginPath(); x.arc(x0, y, 9, 0, 7); x.fill(); x.beginPath(); x.ellipse(x0, y + 16, 12, 7, 0, Math.PI, 0); x.fill(); x.globalAlpha = 1; } }
    STAND = { c, w: W }; }
  ctx.drawImage(STAND.c, 0, 0, W, H); }
duel({
  wide: 1000, resize(w) { W = w; CX = w / 2; for (const k in GC) delete GC[k]; }, /* [w20] sân rộng theo màn hình */
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo tiến/lùi, chạm nhanh để đâm · đang lùi thì gạt được đòn · P1 W S + Space · P2 ↑ ↓ + Enter', 'Drag to advance/retreat, tap to lunge · retreating parries · P1 W S + Space · P2 ↑ ↓ + Enter') : T('Kéo tiến/lùi, chạm nhanh để đâm · lùi đúng lúc để gạt', 'Drag to advance/retreat, tap to lunge · retreat in time to parry')),
  init: () => ({ f: [], streak: 0 }),
  round(g) { g.f = [{ y: H / 2 + 110, v: 0, st: 'idle', t: 0, back: 0, dir: -1 }, { y: H / 2 - 110, v: 0, st: 'idle', t: 0, back: 0, dir: 1 }]; g.clash = 0; },
  update(dt, g, ctl, api) { g.lv = api.lv; g.clash -= dt;
    g.f.forEach((f, i) => { const c = ctl[i], fwd = -c.y * (i ? -1 : 1); f.t -= dt; // fwd > 0: tiến về phía đối thủ
      f.back = fwd < -0.3 ? 0.22 : f.back - dt;
      if (f.st === 'idle') { f.y += f.dir * fwd * 120 * dt; if (c.a) { f.st = 'lunge'; f.t = 0.22; api.sound.tone(700, 0.05, 'sawtooth', 0.05); } }
      else if (f.st === 'lunge') { f.y += f.dir * 420 * dt; if (f.t <= 0) { f.st = 'rec'; f.t = 0.6; } }
      else if ((f.st === 'rec' || f.st === 'stun') && f.t <= 0) f.st = 'idle'; });
    const [a, b] = g.f; if (b.y > a.y - 2 * R) { const m = (a.y + b.y) / 2; a.y = m + R; b.y = m - R; }
    // đòn đâm chạm đối thủ
    for (let i = 0; i < 2; i++) { const at = g.f[i], df = g.f[1 - i]; if (at.st !== 'lunge') continue; const gap = Math.abs(at.y - df.y);
      if (gap < REACH) { if (df.back > 0 && df.st !== 'stun' && df.st !== 'lunge') { at.st = 'stun'; at.t = 0.7; at.y -= at.dir * 30; g.clash = 0.25; api.sound.tone(1200, 0.08, 'square', 0.08); api.P.burst(CX, (at.y + df.y) / 2, '#f2c14e', 16, 160, 0); if (api.cpu() && i === 1) Hub.unlock('parry'); }
        else if (df.st === 'lunge') { at.st = 'rec'; at.t = 0.35; df.st = 'rec'; df.t = 0.35; at.y -= at.dir * 26; df.y -= df.dir * 26; g.clash = 0.25; api.sound.tone(900, 0.06, 'square', 0.07); }
        else { api.P.burst(CX, df.y, i ? '#7b68c8' : '#e8536f', 20, 180, 80); Hub.vibrate && Hub.vibrate(40); return api.point(i, df.st === 'stun' ? T('Phản đòn!', 'Riposte!') : T('Chạm kiếm!', 'Touché!')); } } }
    if (a.y > END0) return api.point(1, T('Lùi quá vạch!', 'Out of bounds!')); if (b.y < END1) return api.point(0, T('Lùi quá vạch!', 'Out of bounds!')); },
  ai(g) { const me = g.f[1], op = g.f[0]; if (!me) return null; const lv = g.lv || 1, gap = op.y - me.y;
    if (op.st === 'lunge' && gap < REACH + 100) return Math.random() < 0.35 + lv * 0.065 ? { x: 0, y: -1, a: false } : { x: 0, y: 0, a: false }; // lùi để gạt
    if ((op.st === 'rec' || op.st === 'stun') && gap < REACH + 40 && me.st === 'idle') return { x: 0, y: 1, a: true };
    if (gap > REACH + 30) return { x: 0, y: 0.8, a: false }; if (gap < REACH - 10) return { x: 0, y: -0.6, a: false };
    return { x: 0, y: Math.sin(performance.now() / 300) * 0.5, a: op.st !== 'lunge' && op.back <= 0 && Math.random() < 0.004 + lv * 0.0015 }; },
  onEnd(i, mode, wins) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) { Hub.unlock('win'); if (wins[1] === 0) Hub.unlock('flawless'); } },
  draw(ctx, g, t) {
    const bg = GC.bg1 || (GC.bg1 = (() => { const bg = ctx.createLinearGradient(0, 0, W, 0); bg.addColorStop(0, '#2e2850'); bg.addColorStop(0.5, '#463c78'); bg.addColorStop(1, '#2e2850'); return bg; })()); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // khán đài hai bên: hàng người xem (bóng tròn) lắc lư nhẹ
    if (W > 420) stands(ctx); // [w20] sân rộng: thêm các dãy khán đài phía sau (vẽ sẵn một lần)
    for (let side = 0; side < 2; side++) for (let r = 0; r < 3; r++) for (let k = 0; k < 15; k++) { const x = side ? W - 18 - r * 26 : 18 + r * 26, y = 40 + k * 38 + (r % 2) * 19, bob = Math.sin(t * 3 + k * 1.7 + r) * 1.5; ctx.fillStyle = ['#5b4f94', '#6a5da6', '#51477f'][(k + r) % 3]; ctx.beginPath(); ctx.arc(x, y + bob, 9, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x, y + 16 + bob, 12, 7, 0, Math.PI, 0); ctx.fill(); }
    // ánh đèn chiếu xuống đường đấu
    const lg = GC.lg2 || (GC.lg2 = (() => { const lg = ctx.createRadialGradient(CX, H / 2, 20, CX, H / 2, 300); lg.addColorStop(0, 'rgba(255,248,220,.35)'); lg.addColorStop(1, 'rgba(255,248,220,0)'); return lg; })()); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
    // đường đấu kim loại
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(CX - 58, 24, 116, H - 40); const pg = GC.pg3 || (GC.pg3 = (() => { const pg = ctx.createLinearGradient(CX - 54, 0, CX + 54, 0); pg.addColorStop(0, '#b9b4cc'); pg.addColorStop(0.5, '#eeebf6'); pg.addColorStop(1, '#b9b4cc'); return pg; })()); ctx.fillStyle = pg; ctx.fillRect(CX - 54, 20, 108, H - 40);
    ctx.strokeStyle = 'rgba(90,80,130,.18)'; ctx.lineWidth = 1; ctx.beginPath(); for (let y = 30; y < H - 20; y += 16) { ctx.moveTo(CX - 54, y); ctx.lineTo(CX + 54, y); } ctx.stroke();
    ctx.fillStyle = '#e8536f'; ctx.fillRect(CX - 54, END1 - 2, 108, 4); ctx.fillStyle = '#7b68c8'; ctx.fillRect(CX - 54, END0 - 2, 108, 4); ctx.fillStyle = '#8a83a8'; ctx.fillRect(CX - 54, H / 2 - 1, 108, 2);
    ctx.fillStyle = 'rgba(232,83,111,.18)'; ctx.fillRect(CX - 54, 20, 108, END1 - 20); ctx.fillStyle = 'rgba(123,104,200,.18)'; ctx.fillRect(CX - 54, END0, 108, H - 20 - END0);
    // đèn báo điểm hai đầu
    for (const [y, c] of [[10, '#e8536f'], [H - 10, '#7b68c8']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(CX - 22, y - 5, 44, 10, 5); ctx.fill(); }
    g.f.forEach((f, i) => { const col = i ? '#e8536f' : '#7b68c8', tipLen = f.st === 'lunge' ? 56 : f.st === 'stun' ? 22 : 38, ang = f.st === 'stun' ? Math.sin(t * 30) * 0.4 : f.back > 0 ? 0.55 : 0;
      ctx.fillStyle = 'rgba(30,20,60,.25)'; ctx.beginPath(); ctx.ellipse(CX + 3, f.y + 4, R + 4, R * 0.7, 0, 0, 7); ctx.fill();
      if (f.st === 'lunge') { ctx.fillStyle = i ? 'rgba(232,83,111,.18)' : 'rgba(123,104,200,.18)'; ctx.beginPath(); ctx.ellipse(CX, f.y - f.dir * 16, R * 0.9, R * 1.4, 0, 0, 7); ctx.fill(); }
      ctx.save(); ctx.translate(CX + (i ? -9 : 9), f.y + f.dir * R * 0.4); ctx.rotate((i ? Math.PI : 0) + ang);
      ctx.strokeStyle = '#d7dbe8'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -tipLen); ctx.stroke(); ctx.strokeStyle = '#8f95ad'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0.8, -4); ctx.lineTo(0.8, -tipLen + 2); ctx.stroke();
      ctx.fillStyle = '#c8ccd9'; ctx.beginPath(); ctx.ellipse(0, -3, 8, 3.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.fillRect(-2, -1, 4, 8); ctx.restore();
      // bộ đồ trắng + mặt nạ lưới
      ctx.fillStyle = '#fbfaff'; ctx.strokeStyle = 'rgba(53,45,92,.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(CX, f.y + f.dir * -2, R * 1.05, R * 0.75, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(CX - R * 1.05, f.y - 2 - f.dir * 2, R * 2.1, 4);
      const hy = f.y + f.dir * 9; ctx.fillStyle = '#3a3356'; ctx.beginPath(); ctx.arc(CX, hy, 10, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = -6; k <= 6; k += 3) { ctx.moveTo(CX + k, hy - 8); ctx.lineTo(CX + k, hy + 8); ctx.moveTo(CX - 8, hy + k); ctx.lineTo(CX + 8, hy + k); } ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(CX, hy, 10, 0, 7); ctx.stroke();
      if (f.st === 'stun') for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.09; icon(ctx, 'star', CX + Math.cos(a) * 16, hy + Math.sin(a) * 6 - 14, 4.5); } });
    if (g.clash > 0) { const cy = (g.f[0].y + g.f[1].y) / 2, k = 1 - g.clash * 4; ctx.strokeStyle = 'rgba(255,214,102,' + g.clash * 4 + ')'; ctx.lineWidth = 3; ctx.beginPath(); for (let j = 0; j < 8; j++) { const a = j * 0.785; ctx.moveTo(CX + Math.cos(a) * (8 + k * 10), cy + Math.sin(a) * (8 + k * 10)); ctx.lineTo(CX + Math.cos(a) * (18 + k * 26), cy + Math.sin(a) * (18 + k * 26)); } ctx.stroke(); }
  }
});
