// Chiến Hồn – lõi cơ chế mới đợt 24 (chạy được trong Node): chiêu túm/quật, phản đòn, bẫy, triệu hồi, ném vòng cung, vùng khống chế,
// móc kéo, nguyền/phong ấn, cường hoá, nhảy giáng, hoán vị + đặc tính vũ khí (w.sp). logic.js gọi các hàm x*() tại vài điểm móc.
// Đạn/thực thể mới đều là phần tử b.p (p.xk = loại cơ chế) → online tự đồng bộ qua ảnh chụp như mọi đạn khác.
// Máy khách online (b.ghost): chỉ di chuyển/vẽ, mọi va chạm – hiệu ứng do máy chủ quyết định.
import { hit, hurtbox, power, BASE_DMG, explode } from './logic.js';

const sgn = (v) => (v < 0 ? -1 : 1);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const setSt = (f, st) => { f.st = st; f.t = 0; f.parried = false; };
const touchC = (p, e, r) => { const h = hurtbox(e); return p.x + r > h.x0 && p.x - r < h.x1 && p.y + r > h.y0 && p.y - r < h.y1; };
const free = (e) => !e.dead && e.inv <= 0;
// hiệu ứng trạng thái mới (giây) – logic.js giảm dần cùng FXK
export const XFX = ['parry', 'curse', 'seal', 'drain', 'haste', 'iron', 'bleed', 'sunder'];
export const XFX0 = { parry: 0, pdmg: 0, pmode: 0, curse: 0, seal: 0, drain: 0, dpct: 0, haste: 0, iron: 0, bleed: 0, bst: 0, sunder: 0, sst: 0 };
// hệ số sát thương nhận vào (nguyền, kim cang, phá giáp)
export const xTaken = (d) => { const x = d.fx; return (x.curse > 0 ? 1.25 : 1) * (x.iron > 0 ? 0.7 : 1) * (x.sunder > 0 ? 1 + 0.08 * (x.sst || 0) : 1); };

// ================= tung chiêu =================
// C: { P, D, lm, id, S, getT, getFace, hx, hy, tx, ox, oy, chan, go, base }
export function xCast(b, f, C) {
  const { P, D, id, S, hx, hy, tx, ox, oy, chan, go, base } = C;
  switch (S.t) {
    case 'grab': go(() => { const face = C.getFace(); f.dash = face * P.spd; f.inv = Math.max(f.inv, 0.08); chan(P.dur);
      b.p.push({ ...base, k: 'seize', xk: 'grab', x: hx(), y: hy(), ox, oy, r: 30, life: P.dur + 0.03, anchor: true, noHit: true, dmg: D(P.dmg), fin: P.fin ? D(P.fin) : 0, n: P.n || 0, up: P.up || 0, ult: P.ult || 0, face });
      b.emit({ k: 'sfx', s: 'dash' }); }); break;
    case 'parry': f.castT = Math.min(f.castT, 0.1); go(() => { f.fx.parry = P.win; f.fx.pmode = P.reflect ? 2 : 1; f.fx.pdmg = D(P.dmg || 0); f.xsk = id; chan(P.win, P.reflect ? null : () => { // hụt: hở thế một nhịp
        if (f.fx.parry >= 0 && !f.dead && (f.st === 'idle' || f.st === 'air')) { setSt(f, 'chan'); f.castT = 0.3; } f.fx.parry = 0; });
      b.emit({ k: 'xstance', f: f.id, x: f.x, y: f.y - 80, c: S.c, m: f.fx.pmode }); b.emit({ k: 'sfx', s: P.reflect ? 'shield' : 'iai' }); }); break;
    case 'trap': go(() => { const face = C.getFace(); let n = 0, old = null; for (const q of b.p) if (q.xk === 'trap' && q.owner === f && !q.dead) { n++; if (!old || q.life < old.life) old = q; } if (n >= 2 && old) { old.dead = true; b.emit({ k: 'pop', x: old.x, y: old.y, c: old.c }); }
      const x = clamp(f.x + face * P.dist, -b.W + 40, b.W - 40);
      if (P.k === 'mine') b.p.push({ ...base, k: 'mine', xk: 'trap', x: hx(), y: hy(), vx: (x - hx()) / 0.5, vy: (-hy() - 0.5 * 1600 * 0.25) / 0.5, grav: 1600, r: 12, life: P.life, arm: 0, armed: 0, dmg: D(P.dmg), boom: P.boom, burn: P.burn, kb: [480, -480], noHit: true, face });
      else { b.p.push({ ...base, k: 'snare', xk: 'trap', x, y: 0, vx: 0, vy: 0, r: 34, life: P.life, arm: 0.35, armed: 1, dmg: D(P.dmg), stun: P.stun, kb: [60, -200], noHit: true, face }); b.emit({ k: 'xstance', f: f.id, x, y: -10, c: S.c }); }
      b.emit({ k: 'sfx', s: P.k === 'mine' ? 'throw' : 'zap' }); }); break;
    case 'summon': go(() => { const face = C.getFace();
      if (P.k === 'turret') { const x = clamp(f.x + face * 80, -b.W + 40, b.W - 40); b.p.push({ ...base, k: 'turret', xk: 'sum', x, y: 0, vx: 0, vy: 0, r: 26, life: P.life, life0: P.life, every: P.every, cd: 0.5, dmg: D(P.dmg), noHit: true, face }); b.emit({ k: 'rise', x, c: S.c }); b.emit({ k: 'sfx', s: 'slam' }); }
      else { b.p.push({ ...base, k: P.k, xk: 'sum', x: f.x - face * 40, y: f.y - 150, vx: 0, vy: 0, r: 20, life: P.life, life0: P.life, every: P.every, cd: P.k === 'array' ? 0.6 : 0.5, n: P.n || 0, n0: P.n || 0, dmg: D(P.dmg), noHit: true, face });
        b.emit({ k: 'poof', x: f.x, y: f.y - 120, c: S.c }); b.emit({ k: 'sfx', s: P.k === 'array' ? 'aura' : 'poof' }); if (P.k === 'array') b.emit({ k: 'shake', v: 6 }); } }); break;
    case 'lob': go(() => { const n = P.n || 1, cx = tx();
      for (let i = 0; i < n; i++) b.later.push({ t: i * (P.gap || 0), fn: () => { if (f.dead) return; const face = C.getFace(), x0 = hx(), y0 = hy();
        if (P.k === 'farrow') { const tt = 0.85, x1 = clamp(cx + (b.rand() - 0.5) * 300, -b.W + 30, b.W - 30), g = 1500;
          b.p.push({ ...base, hit: new Set(), k: 'farrow', xk: 'lob', x: x0, y: y0, vx: (x1 - x0) / tt, vy: (-y0 - 0.5 * g * tt * tt) / tt, grav: g, r: 10, life: 1.6, dmg: D(P.dmg), burn: P.burn, kb: [140, -120], noHit: true, face }); if (i % 2 === 0) b.emit({ k: 'sfx', s: 'bow' }); }
        else { const tt = P.k === 'snowball' ? 0.55 : 0.6, g = 1500, x1 = P.k === 'snowball' ? clamp(x0 + face * Math.min(420, Math.max(160, Math.abs(cx - x0) * 0.7)), -b.W + 30, b.W - 30) : cx;
          b.p.push({ ...base, hit: new Set(), k: P.k, xk: 'lob', x: x0, y: y0, vx: (x1 - x0) / tt, vy: (-y0 - 0.5 * g * tt * tt) / tt, grav: g, r: P.k === 'snowball' ? 16 : 12, life: 3, dmg: D(P.dmg), bounce: P.bounce || 0, root: P.root || 0, zr: P.zr || 0, zlife: P.zlife || 0, zdmg: P.zdmg ? D(P.zdmg) : 0, kb: [260, -200], noHit: true, face }); b.emit({ k: 'sfx', s: 'throw' }); } } });
      if (n > 3) chan((n - 1) * (P.gap || 0) + 0.05); }); break;
    case 'zone': go(() => { const x = P.self ? f.x : tx(); b.p.push({ ...base, k: P.k, xk: 'zone', x, y: 0, vx: 0, vy: 0, r: P.r, life: P.life, life0: P.life, every: P.every, tk: 0.15, dmg: D(P.dmg), stun: P.stun || 0, slow: P.slow || 0, follow: P.self ? 1 : 0, noHit: true });
      b.emit({ k: 'wave', x, y: -60, r: P.r, c: S.c, kind: P.k === 'storm' ? 'flash' : 'quake' }); b.emit({ k: 'sfx', s: P.k === 'storm' ? 'thunder' : 'frost' }); }); break;
    case 'hook': go(() => { const face = C.getFace(); b.p.push({ ...base, hit: new Set(), k: 'hook', xk: 'hook', x: hx(), y: hy(), sx: hx(), sy: hy(), vx: face * P.spd, vy: 0, r: 14, life: P.range / P.spd, dmg: D(P.dmg), foe: P.foe ? 1 : 0, noHit: true, face }); b.emit({ k: 'sfx', s: 'chain' }); }); break;
    case 'curse': go(() => { const face = C.getFace(); b.p.push({ ...base, hit: new Set(), k: P.k, xk: 'curse', x: hx(), y: hy(), vx: face * P.spd, vy: 0, r: 16, life: 0.9, dmg: D(P.dmg), dur: P.dur, curse: P.curse || 0, seal: P.seal || 0, drain: P.drain || 0, noHit: true, face }); b.emit({ k: 'sfx', s: 'shot2' }); }); break;
    case 'xbuff': go(() => { const fx = f.fx; if (P.k === 'drain') { fx.drain = P.dur; fx.dpct = P.pct; } else if (P.k === 'haste') { fx.haste = P.dur; f.dodgeCd = 0; } else if (P.k === 'iron') fx.iron = P.dur;
      b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: S.c, f: f.id }); b.emit({ k: 'shake', v: P.k === 'iron' ? 6 : 3 }); b.emit({ k: 'sfx', s: P.k === 'drain' ? 'aura' : P.k === 'haste' ? 'wind' : 'shield' }); }); break;
    case 'leap': go(() => { const x1 = clamp(tx(), -b.W + 40, b.W - 40), d = Math.abs(x1 - f.x), dur = clamp(0.42 + d / 2200, 0.45, 0.7);
      setSt(f, 'chan'); f.castT = dur + 0.12; f.chanEnd = null; f.xleap = 1; f.lx0 = f.x; f.lx1 = x1; f.lt0 = b.t; f.ldur = dur; f.ldmg = D(P.dmg); f.lr = P.r; f.xsk = id; if (Math.abs(x1 - f.x) > 6) f.face = sgn(x1 - f.x); f.inv = Math.max(f.inv, 0.15);
      b.emit({ k: 'after', x: f.x, y: f.y, c: S.c, face: f.face, f: f.id }); b.emit({ k: 'jump', x: f.x, y: f.y }); b.emit({ k: 'sfx', s: 'jump' }); }); break;
    case 'swap': go(() => { const face = C.getFace(); b.p.push({ ...base, hit: new Set(), k: 'swapb', xk: 'swap', x: hx(), y: hy(), vx: face * P.spd, vy: 0, r: 18, life: 0.75, dmg: D(P.dmg), stun: P.stun, noHit: true, face }); b.emit({ k: 'sfx', s: 'shot2' }); }); break;
    default: return false;
  }
  return true;
}

// ================= đạn / thực thể =================
// trả về true nếu đã xử lý trọn (stepProj dừng ở đây)
export function xProj(b, p, dt) {
  const o = p.owner, g = b.ghost;
  switch (p.xk) {
    case 'grab': { // đã neo theo người lướt (stepProj lo vị trí)
      if (g) return true;
      if (p.life <= 0) { p.dead = true; if (!p.used && o.st === 'chan') { o.dash = 0; o.vx *= 0.3; o.castT = o.t + 0.3; b.emit({ k: 'text', s: 'HỤT!', en: 'MISS!', x: o.x, y: o.y - o.hh * o.sc - 30, c: '#bbb' }); } return true; }
      for (const e of b.f) { if (e.team === p.team || e.dead || !touchC(p, e, p.r)) continue;
        if (e.inv > 0 || e.st === 'down' || e.st === 'getup' || e.st === 'dodge' || (!e.ground && !e.fly && e.y < -60)) continue;
        p.used = true; p.dead = true; grabSeq(b, o, e, p); return true; }
      return true; }
    case 'trap': {
      if (p.life <= 0) { p.dead = true; b.emit({ k: 'pop', x: p.x, y: p.y, c: p.c }); return true; }
      if (!p.armed) { p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y >= 0) { p.y = 0; p.vx = 0; p.vy = 0; p.armed = 1; p.arm = 0.3; b.emit({ k: 'sfx', s: 'click' }); } return true; }
      if (p.arm > 0) { p.arm -= dt; return true; }
      if (g) return true;
      for (const e of b.f) { if (e.team === p.team || e.dead || e.inv > 0 || e.y < -50 || Math.abs(e.x - p.x) > 34 + e.hw * e.sc) continue;
        p.dead = true;
        if (p.k === 'mine') { b.emit({ k: 'boom', x: p.x, y: -20, r: p.boom, c: p.c, kind: 'fireball' }); b.emit({ k: 'shake', v: 9 }); b.emit({ k: 'sfx', s: 'boom' });
          for (const t of b.f) if (t.team !== p.team && !t.dead && Math.abs(t.x - p.x) < p.boom + 20 && t.y > -220) hit(b, o, t, { sk: p.sk, dmg: p.dmg, kb: [sgn(t.x - p.x) * p.kb[0], p.kb[1]], stun: 0.7, from: p.x, down: true, unblock: true, burn: p.burn, c: p.c, big: true, proj: true }); }
        else { b.emit({ k: 'bolt', x: p.x, c: p.c }); b.emit({ k: 'sfx', s: 'zap' }); b.emit({ k: 'text', s: 'TÊ LIỆT!', en: 'SHOCKED!', x: e.x, y: e.y - e.hh * e.sc - 30, c: p.c });
          hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [0, -60], stun: p.stun, from: p.x, unblock: true, c: p.c, root: 0.4, proj: true }); }
        return true; }
      return true; }
    case 'sum': {
      if (o.dead || p.life <= 0) { p.dead = true; b.emit({ k: 'poof', x: p.x, y: p.y, c: p.c }); return true; }
      const T = nearestFoe(b, p, 950);
      if (p.k === 'turret') { if (T) p.face = sgn(T.x - p.x); }
      else { const hx = o.x - o.face * (p.k === 'array' ? 0 : 52), hy = o.y + (p.k === 'array' ? -95 : -150 + Math.sin(b.t * 3) * 10); p.x += (hx - p.x) * Math.min(1, 6 * dt); p.y += (hy - p.y) * Math.min(1, 6 * dt); p.face = T ? sgn(T.x - p.x) : o.face; }
      p.cd -= dt; if (p.cd > 0 || !T || g) return true;
      if (p.k === 'array' && p.n <= 0) { p.dead = true; return true; }
      p.cd = p.every;
      if (p.k === 'turret') { const y = -72; b.p.push({ team: p.team, owner: o, c: p.c, sk: p.sk, hit: new Set(), k: 'pebble', x: p.x + p.face * 30, y, vx: p.face * 950, vy: 0, r: 12, life: 1.3, life0: 1.3, dmg: p.dmg, kb: [220, -80], stun: 0.3, flinch: false }); b.emit({ k: 'sfx', s: 'shot2' }); b.emit({ k: 'muzzle', x: p.x + p.face * 30, y, d: p.face, p: 'pebble' }); }
      else { const ty = T.y - T.hh * T.sc * 0.55, a = Math.atan2(ty - p.y, T.x - p.x), sp = p.k === 'array' ? 1250 : 620;
        b.p.push({ team: p.team, owner: o, c: p.c, sk: p.sk, hit: new Set(), k: p.k === 'array' ? 'asword' : 'foxorb', xk: 'homing', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: p.k === 'array' ? 12 : 11, life: 1.6, life0: 1.6, dmg: p.dmg, kb: [p.k === 'array' ? 300 : 140, -100], stun: 0.35, tid: T.id, turn: p.k === 'array' ? 2.5 : 5 });
        if (p.k === 'array') p.n--; b.emit({ k: 'sfx', s: p.k === 'array' ? 'whoosh' : 'shot2' }); }
      return true; }
    case 'homing': { // chỉ lái hướng – di chuyển, va chạm theo đạn thường
      const T = b.f.find((e) => e.id === p.tid && !e.dead); if (T) { const ty = T.y - T.hh * T.sc * 0.55, sp = Math.hypot(p.vx, p.vy) || 600, a0 = Math.atan2(p.vy, p.vx), a1 = Math.atan2(ty - p.y, T.x - p.x); let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; const a = a0 + clamp(da, -p.turn * dt, p.turn * dt); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; }
      return false; }
    case 'lob': {
      p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.ang = (p.ang || 0) + dt * 12;
      if (p.k === 'snowball') p.r = Math.min(34, p.r + dt * 9);
      if (g) { if (p.y >= 0 && !p.bounce) p.y = 0; return true; }
      if (p.life <= 0 || Math.abs(p.x) > b.W + 100) { p.dead = true; return true; }
      for (const e of b.f) { if (e.team === p.team || e.dead || p.hit.has(e.id) || !touchC(p, e, p.r)) continue; p.hit.add(e.id);
        hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [sgn(p.vx) * p.kb[0], p.kb[1]], stun: p.root ? 0.4 : 0.35, from: p.x - p.vx * 0.05, burn: p.burn, root: p.root, c: p.c, big: p.k === 'snowball', proj: true });
        if (p.k === 'snowball') b.emit({ k: 'spike', x: e.x, c: p.c }); lobEnd(b, p); return true; }
      if (p.y >= -p.r * (p.k === 'snowball' ? 1 : 0)) {
        if (p.k === 'snowball' && p.bounce > 0) { p.bounce--; p.y = -p.r; p.vy = -Math.abs(p.vy) * 0.62; p.vx *= 0.92; b.emit({ k: 'land', x: p.x, y: 0, big: 0 }); b.emit({ k: 'sfx', s: 'frost' }); return true; }
        lobEnd(b, p); }
      return true; }
    case 'zone': {
      if (p.follow && !o.dead) p.x = o.x;
      if (p.life <= 0 || (p.follow && o.dead)) { p.dead = true; return true; }
      p.tk -= dt; if (p.tk > 0 || g) return true; p.tk = p.every;
      let any = 0; for (const e of b.f) { if (e.team === p.team || e.dead || Math.abs(e.x - p.x) > p.r || e.y < -280) continue; any = 1;
        const soft = p.k !== 'storm'; hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [sgn(e.x - p.x) * (soft ? 30 : 80), soft ? 0 : -60], stun: p.stun || 0.2, flinch: soft, slow: p.slow, from: p.x, c: p.c, proj: true, zone: 1 });
        if (p.k === 'storm') b.emit({ k: 'zap', pts: [[p.x + (b.rand() - 0.5) * p.r, -360], [e.x + (b.rand() - 0.5) * 30, e.y - 110], [e.x, e.y - 60]], c: p.c }); }
      if (any && p.k === 'storm') b.emit({ k: 'sfx', s: 'zap' });
      return true; }
    case 'hook': {
      if (!g && !o.dead && p.foe && o.st !== 'cast' && o.st !== 'chan' && o.st !== 'idle' && o.st !== 'run' && o.st !== 'air' && o.st !== 'block') { p.dead = true; return true; } // bị đánh trúng giữa chừng: đứt xích
      p.x += p.vx * dt;
      if (g) return true;
      let got = null; for (const e of b.f) if (e.team !== p.team && !e.dead && e.inv <= 0 && touchC(p, e, p.r)) { got = e; break; }
      let wl = null; for (const w of b.walls) if (w.team !== p.team && Math.abs(p.x - w.x) < 24 && p.y > -w.h) wl = w;
      if (!got && !wl && p.life > 0) return true;
      p.dead = true;
      if (p.foe) { if (!got) { b.emit({ k: 'pop', x: p.x, y: p.y, c: p.c }); return true; }
        const r = hit(b, o, got, { sk: p.sk, dmg: p.dmg, kb: [0, 0], stun: 0.75, from: p.x - p.vx * 0.05, c: p.c, proj: true });
        if (r === true && !got.boss && !got.beast && !got.dead) { const nx = clamp(o.x + o.face * Math.max(60, (o.hw * o.sc + got.hw * got.sc) * 1.4), -b.W + 30, b.W - 30); b.emit({ k: 'xhook', x0: o.x, x1: got.x, y: got.y - 80, c: p.c }); got.x = nx; got.vx = 0; got.face = -o.face; b.emit({ k: 'sfx', s: 'chain' }); }
        return true; }
      // tự kéo mình tới
      const dest = got ? got.x - o.face * (o.hw * o.sc + got.hw * got.sc + 6) : clamp(p.x - o.face * 20, -b.W + 30, b.W - 30), d = Math.abs(dest - o.x);
      if (d < 20 || o.dead) return true;
      const tt = clamp(d / 1500, 0.08, 0.42); setSt(o, 'chan'); o.castT = tt; o.dash = sgn(dest - o.x) * d / tt; o.face = sgn(dest - o.x); o.inv = Math.max(o.inv, Math.min(0.2, tt)); o.vy = 0;
      b.emit({ k: 'xhook', x0: o.x, x1: p.x, y: p.y, c: p.c }); b.emit({ k: 'after', x: o.x, y: o.y, c: p.c, face: o.face, f: o.id });
      if (got) { const tgt = got, dmg = p.dmg, sk = p.sk, c = p.c; o.chanEnd = () => { if (!tgt.dead && Math.abs(tgt.x - o.x) < 150 && Math.abs(tgt.y - o.y) < 120) { hit(b, o, tgt, { sk, dmg, kb: [o.face * 460, -280], stun: 0.6, from: o.x, c, big: true, down: true }); b.emit({ k: 'sfx', s: 'kickSH' }); } o.vx = -o.face * 120; }; }
      return true; }
    case 'curse': case 'swap': {
      p.x += p.vx * dt; if (p.life <= 0 || Math.abs(p.x) > b.W + 100) { p.dead = true; b.emit({ k: 'pop', x: p.x, y: p.y, c: p.c }); return true; }
      if (g) return true;
      for (const w of b.walls) if (w.team !== p.team && Math.abs(p.x - w.x) < 24 && p.y > -w.h) { p.dead = true; w.hp -= p.dmg; b.emit({ k: 'pop', x: p.x, y: p.y, c: w.c }); return true; }
      for (const e of b.f) { if (e.team === p.team || e.dead || !touchC(p, e, p.r)) continue; p.dead = true;
        const r = hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [sgn(p.vx) * 80, -20], stun: p.stun || 0.3, from: p.x - p.vx * 0.05, c: p.c, proj: true });
        if (r !== true || e.dead) return true;
        if (p.xk === 'curse') { if (p.curse) e.fx.curse = Math.max(e.fx.curse, p.dur); if (p.seal) { e.fx.seal = Math.max(e.fx.seal, p.dur); e.en = Math.max(0, e.en - p.drain); if (e.st === 'cast' || e.st === 'chan') { e.castFn = null; e.chanEnd = null; } }
          b.emit({ k: 'xcurse', f: e.id, x: e.x, y: e.y - e.hh * e.sc - 20, c: p.c, m: p.seal ? 2 : 1 }); b.emit({ k: 'text', s: p.seal ? 'PHONG ẤN!' : 'BỊ NGUYỀN!', en: p.seal ? 'SEALED!' : 'HEXED!', x: e.x, y: e.y - e.hh * e.sc - 40, c: p.c }); b.emit({ k: 'sfx', s: p.seal ? 'seal' : 'gravity' }); }
        else if (!e.boss && !e.beast && !o.dead) { const ax = o.x, ay = o.y; b.emit({ k: 'after', x: ax, y: ay, c: p.c, face: o.face, f: o.id }); b.emit({ k: 'after', x: e.x, y: e.y, c: p.c, face: e.face, f: e.id });
          o.x = e.x; o.y = e.y; e.x = ax; e.y = ay; o.vy = 0; o.ground = e.ground || o.y >= 0; o.face = sgn(e.x - o.x); e.face = sgn(e.x - o.x); o.inv = Math.max(o.inv, 0.12);
          b.emit({ k: 'poof', x: o.x, y: o.y - 70, c: p.c }); b.emit({ k: 'poof', x: e.x, y: e.y - 70, c: p.c }); b.emit({ k: 'sfx', s: 'blink' }); }
        return true; }
      return true; }
  }
  return false;
}
function nearestFoe(b, p, R) { let best = null, bd = R; for (const e of b.f) { if (e.team === p.team || e.dead) continue; const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 0.5 + (e.main ? 0 : 150); if (d < bd) { bd = d; best = e; } } return best; }
function lobEnd(b, p) {
  p.dead = true; const o = p.owner, x = p.x;
  if (p.k === 'flask') { b.emit({ k: 'pop', x, y: -10, c: p.c }); b.emit({ k: 'sfx', s: 'water' }); b.p.push({ team: p.team, owner: o, c: p.c, sk: p.sk, hit: new Set(), k: 'miasma', xk: 'zone', x, y: 0, vx: 0, vy: 0, r: p.zr, life: p.zlife, life0: p.zlife, every: 0.5, tk: 0.05, dmg: p.zdmg * 0.5, slow: 1, stun: 0, noHit: true }); }
  else if (p.k === 'snowball') { b.emit({ k: 'spike', x, c: p.c }); b.emit({ k: 'sfx', s: 'frost' }); }
  else { b.emit({ k: 'pop', x, y: Math.min(-6, p.y), c: p.c }); }
}
// túm: khoá cả hai rồi diễn chuỗi quật / tung / liên quyền
function grabSeq(b, o, e, p) {
  o.dash = 0; o.vx = 0; setSt(o, 'chan'); o.chanEnd = null; o.face = sgn(e.x - o.x) || o.face;
  const big = e.boss || e.beast || e.hh * e.sc > 200;
  if (big) { o.castT = 0.25; hit(b, o, e, { sk: p.sk, dmg: p.dmg * 0.6, kb: [o.face * 300, -60], stun: 0.4, from: o.x, unblock: true, c: p.c, big: true }); return; }
  const n = p.n || 0, seq = p.ult ? 0.12 + n * 0.11 + 0.3 : 0.42; o.castT = seq; o.inv = Math.max(o.inv, Math.min(seq, 0.5));
  e.fx.parry = 0; setSt(e, 'hit'); e.stun = seq + 0.2; e.vx = 0; e.vy = 0; e.mv = null; e.castFn = null; e.chanEnd = null; e.dash = 0; if (e.y > -60) { e.y = 0; e.ground = true; } e.x = clamp(o.x + o.face * Math.max(46, (o.hw * o.sc + e.hw * e.sc) * 1.1), -b.W + 30, b.W - 30);
  b.emit({ k: 'xgrab', f: o.id, o: e.id, x: e.x, y: e.y - 90, c: p.c, ult: p.ult }); b.emit({ k: 'text', s: p.ult ? 'PHÁ THIÊN!' : 'TÚM!', en: p.ult ? 'SKY-SPLITTER!' : 'SEIZED!', x: e.x, y: e.y - e.hh * e.sc - 30, c: p.c }); b.emit({ k: 'sfx', s: 'bgrab' });
  const ok = () => !o.dead && !e.dead && o.st === 'chan' && e.st === 'hit';
  if (p.ult) { for (let i = 0; i < n; i++) b.later.push({ t: 0.1 + i * 0.11, fn: () => { if (!ok()) return; e.stun = Math.max(e.stun, e.t + 0.4); hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [o.face * 25, 0], stun: 0.5, from: o.x, unblock: true, c: p.c, hy: 0.55 + (i % 3) * 0.12 }); b.emit({ k: 'shake', v: 3 }); } });
    b.later.push({ t: 0.12 + n * 0.11, fn: () => { if (!ok()) return; hit(b, o, e, { sk: p.sk, dmg: p.fin, kb: [o.face * 420, -1050], stun: 0.9, from: o.x, unblock: true, launch: true, down: true, c: p.c, big: true, shake: 14 }); b.emit({ k: 'boom', x: e.x, y: e.y - 90, r: 120, c: p.c, kind: 'kick' }); b.emit({ k: 'xflash', c: p.c }); b.emit({ k: 'sfx', s: 'bigboom' }); } });
    return; }
  if (p.up) { b.later.push({ t: 0.2, fn: () => { if (!ok()) return; hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [o.face * 90, -1180], stun: 1, from: o.x, unblock: true, launch: true, c: p.c, big: true, shake: 8 }); b.emit({ k: 'wave', x: e.x, y: e.y - 20, r: 90, c: p.c, kind: 'repel' }); b.emit({ k: 'sfx', s: 'heave' }); } }); return; }
  b.later.push({ t: 0.26, fn: () => { if (!ok()) return; e.x = clamp(o.x - o.face * Math.max(50, (o.hw * o.sc + e.hw * e.sc) * 1.2), -b.W + 30, b.W - 30); hit(b, o, e, { sk: p.sk, dmg: p.dmg, kb: [-o.face * 240, -430], stun: 0.9, from: o.x + o.face * 40, unblock: true, down: true, c: p.c, big: true, shake: 11 }); b.emit({ k: 'slam', x: e.x, y: e.y }); b.emit({ k: 'sfx', s: 'bodyslam' }); } });
}

// ================= trúng đòn =================
// trước khi tính sát thương: phản đòn / gương hồn. Trả về kết quả thay cho hit (hoặc null để tính tiếp)
export function xPre(b, a, d, o) {
  if (!(d.fx.parry > 0) || !a || a === d || a.team === d.team || o.zone) return null;
  if (d.fx.pmode === 2) { // gương: đạn bật ngược (stepProj xử lý 'reflect'), cận chiến bị đẩy bật
    if (o.proj) { b.emit({ k: 'ward', x: d.x + d.face * 20, y: d.y - 80, c: '#c8b8ff', f: d.id }); b.emit({ k: 'sfx', s: 'parry' }); return 'reflect'; }
    if (o.melee) { setSt(a, 'hit'); a.stun = 0.5; a.mv = null; a.vx = -sgn(d.x - a.x) * 420; b.emit({ k: 'parry', x: d.x + d.face * 20, y: d.y - 80, c: '#c8b8ff', f: d.id, by: a.id, w: d.w.id }); b.emit({ k: 'sfx', s: 'parry' }); b.hitstop = Math.max(b.hitstop, 0.06); return 'parry'; }
    return null; }
  // phản kích: gạt rồi lướt ra sau lưng kẻ đánh, chém trả
  d.fx.parry = 0; const dmg = d.fx.pdmg, sk = d.xsk;
  setSt(d, 'idle'); d.castT = 0; d.chanEnd = null; d.castFn = null; d.dash = 0; d.parries++;
  b.emit({ k: 'parry', x: d.x + d.face * 20, y: d.y - 80, c: '#fff', f: d.id, by: a.id, w: d.w.id }); b.emit({ k: 'after', x: d.x, y: d.y, c: '#dfe6f2', face: d.face, f: d.id }); b.emit({ k: 'sfx', s: 'iai' });
  if (!a.dead && !a.beast && !a.boss) { const side = a.face || -sgn(d.x - a.x); d.x = clamp(a.x - side * 70, -b.W + 30, b.W - 30); d.y = a.y; d.vy = 0; d.ground = a.ground; }
  d.face = sgn(a.x - d.x) || d.face; d.inv = Math.max(d.inv, 0.2);
  b.later.push({ t: 0.04, fn: () => { if (d.dead || a.dead) return; hit(b, d, a, { sk, dmg, kb: [d.face * 380, -320], stun: 0.9, from: d.x, unblock: true, down: true, c: '#dfe6f2', big: true, shake: 7 }); b.emit({ k: 'slashfx', x: a.x, y: a.y - 80, c: '#ffffff', d: d.face, big: true }); } });
  b.emit({ k: 'text', s: 'PHẢN KÍCH!', en: 'RIPOSTE!', x: d.x, y: d.y - d.hh * d.sc - 40, c: '#e8f4ff' }); b.hitstop = Math.max(b.hitstop, 0.08);
  return 'parry';
}
// sau khi trừ máu: hút máu của Huyết Chiến Ý
export function xPost(b, a, d, o, dmg) { if (a && a.fx && a.fx.drain > 0 && !a.dead) a.hp = Math.min(a.maxHp, a.hp + dmg * (a.fx.dpct || 0) / 100); }

// ================= mỗi bước của võ sĩ (sau stepFighter) =================
export function xFighter(b, f, dt) {
  const fx = f.fx;
  if (fx.bleed > 0 && !f.dead) { f.hp -= 3.6 * (fx.bst || 1) * dt; if (f.hp < 1) f.hp = 1; } else if (fx.bst) fx.bst = 0;
  if (!(fx.sunder > 0) && fx.sst) fx.sst = 0;
  if (fx.haste > 0 && f.dodgeCd > 0) f.dodgeCd -= dt;
  if (fx.curse > 0 && !f.clone && f.en > 0) f.en = Math.max(0, f.en - 3.2 * f.enMul * dt);
  if (f.xleap) {
    if (f.st !== 'chan' || f.dead) { f.xleap = 0; }
    else { const u = Math.min(1, (b.t - f.lt0) / f.ldur), h = 260 + Math.abs(f.lx1 - f.lx0) * 0.25; f.x = f.lx0 + (f.lx1 - f.lx0) * u; f.y = -h * 4 * u * (1 - u); f.vx = 0; f.vy = 0; f.ground = u >= 1;
      if (u >= 1) { f.xleap = 0; f.y = 0; f.castT = f.t + 0.16; b.emit({ k: 'shock', x: f.x, y: 0, c: '#c9a46a', big: 1 }); b.emit({ k: 'shake', v: 12 }); b.emit({ k: 'sfx', s: 'slam' }); b.emit({ k: 'wave', x: f.x, y: -20, r: f.lr, c: '#c9a46a', kind: 'quake' });
        for (const e of b.f) if (e.team !== f.team && !e.dead && Math.abs(e.x - f.x) < f.lr && e.y > -90) { const near = Math.abs(e.x - f.x) < 60; hit(b, f, e, { sk: f.xsk, dmg: f.ldmg * (near ? 1 : 0.7), kb: [sgn(e.x - f.x) * 360, -560], stun: 0.7, from: f.x, down: true, c: '#c9a46a', big: true, guardDmg: 2.2, oh: 1, shake: 8 }); } } } }
  // đặc tính vũ khí kích hoạt ở khung ra đòn của đòn nặng
  const W = f.w, sp = W.sp, m = f.mv;
  if (sp && f.st === 'atk' && m && m.btn === 'hvy' && !m.xs && !m.dive && f.t >= m.a0) { m.xs = 1; heavySp(b, f, sp.k, m); }
}
function heavySp(b, f, k, m) {
  const pw = power(f), hx = f.x + f.face * 70 * f.sc, hy = f.y - 95 * f.sc;
  if (k === 'gust') { b.p.push({ team: f.team, owner: f, c: (f.w.draw && f.w.draw.glow) || '#bdf2dc', hit: new Set(), k: 'gust', x: hx, y: hy, vx: f.face * 1000, vy: 0, w: 30, h: 110, r: 0, life: 0.55, life0: 0.55, dmg: BASE_DMG * 0.7 * pw, kb: [280, -140], stun: 0.35, pierce: 1, won: 1, ang: 0 }); b.emit({ k: 'sfx', s: 'wind' }); }
  else if (k === 'quake') { const x = f.x + f.face * 70; b.emit({ k: 'shock', x, y: f.y, c: '#bfe0ff', big: 1 }); b.emit({ k: 'bolt', x, c: '#bfe0ff' }); b.emit({ k: 'shake', v: 9 }); b.emit({ k: 'sfx', s: 'thunder' });
    for (const e of b.f) if (e.team !== f.team && !e.dead && !m.hitIds.has(e.id) && Math.abs(e.x - x) < 240 && Math.abs(e.y - f.y) < 40) hit(b, f, e, { dmg: BASE_DMG * 0.75 * pw, kb: [sgn(e.x - x) * 260, -460], stun: 0.5, from: x, c: '#bfe0ff', big: true, guardDmg: 2, w: f.w.id, won: 1, proj: true }); }
  else if (k === 'shot') { for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.07; b.p.push({ team: f.team, owner: f, c: '#ffd9a0', hit: new Set(), k: 'pellet', x: hx, y: hy, vx: Math.cos(a) * 1400 * f.face, vy: Math.sin(a) * 1400, r: 5, life: 0.24, life0: 0.24, dmg: BASE_DMG * 0.3 * pw, kb: [200, -40], stun: 0.25, won: 1, ang: 0 }); }
    b.emit({ k: 'muzzle', x: hx, y: hy, d: f.face, w: f.w.id, p: 'pellet', f: f.id }); b.emit({ k: 'sfx', s: 'shotgun' }); f.vx -= f.face * 140; }
  else if (k === 'toss') { b.p.push({ team: f.team, owner: f, c: '#e8c070', hit: new Set(), k: 'disc2', x: hx, y: hy, vx: f.face * 950, vy: 0, r: 18, life: 1.2, life0: 1.2, dmg: BASE_DMG * 0.95 * pw, kb: [260, -120], stun: 0.4, back: 1, pierce: 1, won: 1, ang: 0 }); b.emit({ k: 'sfx', s: 'throw' }); }
}
// đòn đánh bắt đầu: chỉnh đòn theo đặc tính vũ khí
export function xStart(f) {
  const sp = f.w.sp, m = f.mv; if (!sp || !m || m.leg) return;
  if (sp.k === 'drill' && m.pose === 'thrust') { m.multi = 3; m.gd = Math.max(m.gd || 1, 2.2); }
  else if (sp.k === 'whirl' && m.btn === 'hvy' && m.id === 'spin') { m.multi = 4; m.lunge = 260; }
}
// cận chiến trúng (sau hit): r = kết quả hit, dealt = máu đã mất
export function xMelee(b, f, o, m, r, dealt) {
  const sp = f.w.sp; if (!sp || m.leg || b.ghost) return; const k = sp.k, ok = r === true && !o.dead;
  if (k === 'ki') { if (r) f.en = Math.min(100, f.en + (r === true ? sp.n : sp.n * 0.5)); return; }
  if (!ok) return;
  if (k === 'leech') { f.hp = Math.min(f.maxHp, f.hp + dealt * sp.n); return; }
  if (k === 'bleed') { o.fx.bleed = 3; o.fx.bst = Math.min(5, (o.fx.bst || 0) + 1); return; }
  if (k === 'sunder') { o.fx.sunder = 4; o.fx.sst = Math.min(3, (o.fx.sst || 0) + 1); if (o.fx.sst === 3) b.emit({ k: 'text', s: 'PHÁ GIÁP!', en: 'SUNDERED!', x: o.x, y: o.y - o.hh * o.sc - 30, c: '#ff8a5a' }); return; }
  if (k === 'stack') { f.xst = (f.xst || 0) + 1; if (f.xst >= sp.n) { f.xst = 0; b.emit({ k: 'boom', x: o.x - f.face * 10, y: o.y - 85, r: 55, c: '#ffb04a', kind: 'kick' }); b.emit({ k: 'sfx', s: 'boom' });
      hit(b, f, o, { dmg: BASE_DMG * 0.85 * power(f), kb: [f.face * 640, -360], stun: 0.7, down: true, from: f.x, c: '#ffb04a', big: true, shake: 9, w: f.w.id }); } return; }
  if (o.boss || o.beast) return;
  if (k === 'hook' && (m.btn === 'hvy' || m.id === f.w.chain[f.w.chain.length - 1])) { const nx = clamp(f.x + f.face * Math.max(55, (f.hw * f.sc + o.hw * o.sc) * 1.4), -b.W + 30, b.W - 30); if (Math.abs(o.x - f.x) > Math.abs(nx - f.x)) { b.emit({ k: 'xhook', x0: f.x, x1: o.x, y: o.y - 80, c: '#a8b0c0' }); o.x = nx; o.vx = 0; } return; }
  if (k === 'trip' && (m.btn === 'hvy' || m.dir === 'fwd') && o.st === 'hit' && o.ground) { o.ground = false; o.air = true; o.vy = -300; o.vx = -f.face * 60; b.emit({ k: 'text', s: 'NGÁNG NGÃ!', en: 'TRIPPED!', x: o.x, y: o.y - o.hh * o.sc - 30, c: '#c8d0dc' }); }
}

// ================= máy chọn chiêu =================
export function xUseful(b, f, S, T, dist, dy, down) {
  const P = S.p;
  switch (S.t) {
    case 'grab': return !down && T.ground && dy < 50 && dist < P.spd * P.dur + 50 && (T.st === 'block' || T.st !== 'atk');
    case 'parry': return P.reflect ? b.p.some((p) => p.team !== f.team && !p.anchor && !p.xk && Math.abs(p.x - f.x) < 420 && sgn(f.x - p.x) === sgn(p.vx || 0)) || (dist < 200 && T.st === 'atk') : dist < 230 && T.st === 'atk' && T.mv && T.t < T.mv.a0;
    case 'trap': return dist > 160 && dist < 700 && !b.p.some((p) => p.xk === 'trap' && p.owner === f && Math.abs(p.x - T.x) < 200);
    case 'summon': return dist < 900 && !b.p.some((p) => p.xk === 'sum' && p.owner === f);
    case 'lob': return !down && dist > 140 && dist < 900;
    case 'zone': return P.self ? dist < P.r * 0.85 : !down && dist < 850;
    case 'hook': return !down && dy < 80 && dist < P.range - 30 && dist > (P.foe ? 170 : 260);
    case 'curse': return !down && dy < 90 && dist < 780 && !T.fx.curse && !T.fx.seal;
    case 'xbuff': return P.k === 'drain' ? dist < 420 && !f.fx.drain : P.k === 'haste' ? !f.fx.haste && dist > 260 : dist < 320 && !f.fx.iron;
    case 'leap': return !down && dist > 180 && dist < 720;
    case 'swap': return !down && dy < 80 && dist > 160 && dist < 760;
  }
  return false;
}
