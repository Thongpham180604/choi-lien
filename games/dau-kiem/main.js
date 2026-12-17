// Đấu Kiếm – hai kiếm sĩ trên đường đấu dọc. Chạm nhanh để đâm tới; lùi lại đúng lúc để gạt kiếm đối thủ (gạt thành công làm họ choáng). Bị dồn ra khỏi vạch cuối cũng mất điểm.
import { duel, Hub, T } from './duel.js';
import { bong } from './kit.js';
const W = 360, H = 600, CX = W / 2, END0 = H - 40, END1 = 40, REACH = 70, R = 18;
duel({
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
    ctx.fillStyle = '#efe9f7'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d8cdef'; ctx.fillRect(CX - 56, 20, 112, H - 40); ctx.fillStyle = '#f7f3fd'; ctx.fillRect(CX - 50, 24, 100, H - 48);
    ctx.fillStyle = '#e8536f'; ctx.fillRect(CX - 50, END1 - 2, 100, 4); ctx.fillStyle = '#7b68c8'; ctx.fillRect(CX - 50, END0 - 2, 100, 4); ctx.fillStyle = '#c9bfe0'; ctx.fillRect(CX - 50, H / 2 - 1, 100, 2);
    g.f.forEach((f, i) => { const col = i ? '#e8536f' : '#7b68c8', tipLen = f.st === 'lunge' ? 52 : f.st === 'stun' ? 20 : 34, ang = f.st === 'stun' ? Math.sin(t * 30) * 0.4 : f.back > 0 ? 0.5 : 0;
      ctx.save(); ctx.translate(CX + (i ? -8 : 8), f.y + f.dir * R * 0.4); ctx.rotate((i ? Math.PI : 0) + ang); ctx.strokeStyle = '#9aa0b5'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -tipLen); ctx.stroke(); ctx.fillStyle = col; ctx.fillRect(-7, -3, 14, 4); ctx.restore();
      bong(ctx, CX, f.y, R, { c: '#fff', sq: f.st === 'lunge' ? -0.12 : 0, look: [0, f.dir * 0.6] }); ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.roundRect(CX - 11, f.y - 7, 22, 9, 4); ctx.fill(); ctx.globalAlpha = 1; // mặt nạ
      if (f.st === 'stun') { ctx.font = '14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('💫', CX + 22, f.y - 18); } });
    if (g.clash > 0) { ctx.fillStyle = 'rgba(242,193,78,' + g.clash * 3 + ')'; ctx.beginPath(); ctx.arc(CX, (g.f[0].y + g.f[1].y) / 2, 30 * (1 - g.clash * 3) + 10, 0, 7); ctx.fill(); }
  }
});
