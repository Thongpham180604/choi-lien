// Vẽ mỗi khung hình: nền dựng sẵn + ánh sáng động + tháp/quái/lính sắp theo chiều sâu + đạn + hạt + thanh máu.
import { TOWERS, ENEMIES, MW, MH } from './data.js';
import { towerStats } from './sim.js';
import { sprite, put, glowSprite, shadowSprite, towerSprite, headSprite, enemySprite, unitSprite, arrowSprite, ballSprite, setScale, sh, rgba, ball, glowDot } from './art.js';
import { paintTerrain, lights, themeOf } from './terrain.js';

const TAU = Math.PI * 2;
const HEADS = { cannon: -0.42, mortar: -0.22, sniper: null, flame: -0.5 };
export class Renderer {
  constructor(cv, bg) { this.cv = cv; this.bgEl = bg; this.ctx = cv.getContext('2d'); this.v = null; this.bg = null; this.bgKey = ''; this.list = []; this.beams = []; this.shake = 0; this.flash = 0; this.time = 0; this.amb = []; }
  setView(v, mapIdx) {
    this.v = v; this.mapIdx = mapIdx; const dpr = v.dpr;
    const pw = Math.round(v.W * dpr), ph = Math.round(v.H * dpr); if (this.cv.width !== pw) this.cv.width = pw; if (this.cv.height !== ph) this.cv.height = ph;
    setScale(v.s * dpr);
    const key = [pw, ph, v.s, v.ox, v.oy, v.tr, mapIdx].join();
    if (key !== this.bgKey) { this.bgKey = key; const b = this.bgEl; b.width = pw; b.height = ph; const c = b.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); paintTerrain(c, v, mapIdx); this.bg = b; this.lights = lights(mapIdx); this.theme = themeOf(mapIdx); this.amb.length = 0; }
  }
  X(x, y) { const v = this.v; return v.ox + (v.tr ? y : x) * v.s; }
  Y(x, y) { const v = this.v; return v.oy + (v.tr ? x : y) * v.s; }
  ang(a) { return this.v.tr ? Math.PI / 2 - a : a; }
  toWorld(px, py) { const v = this.v, a = (px - v.ox) / v.s, b = (py - v.oy) / v.s; return v.tr ? [b, a] : [a, b]; }
  // ---------- sự kiện mô phỏng → hiệu ứng ----------
  events(g, F, snd) {
    for (const e of g.fx) {
      switch (e.type) {
        case 'die': { const D = ENEMIES[e.e]; F.burst(e.x, e.y, e.fly ? 0.5 : 0.25, D.c, e.boss ? 40 : 10, e.boss ? 3 : 1.6, 6, 0.07); F.smoke(e.x, e.y, 0.1, e.boss ? 10 : 2, e.boss ? 0.6 : 0.2, '#8a8090'); F.text(e.x, e.y, 0.7, '+' + e.g, e.gb ? '#ffe680' : '#f2c14e', e.boss ? 0.5 : 0.3); if (e.boss) { this.shake = 0.5; this.flash = 0.35; F.ring(e.x, e.y, '#fff', 3, 0.8); snd('bossdie'); } else snd('die'); break; }
        case 'land': { const big = e.r >= 1.3, fire = e.dt === 'f', col = fire ? '#ff8a2a' : e.kind === 'glob' ? '#7ae04a' : e.kind === 'shard' ? '#bfe6ff' : e.kind === 'orb' ? '#b49aff' : '#ffb04a';
          if (e.kind === 'shard') { F.burst(e.x, e.y, 0.1, '#e8f7ff', 8, 1.4, 4, 0.05); F.ring(e.x, e.y, '#bfe6ff', e.r, 0.35, true); snd('ice'); }
          else if (e.kind === 'glob') { F.burst(e.x, e.y, 0.1, '#7ae04a', 9, 1.2, 5, 0.06); F.ring(e.x, e.y, '#7ae04a', e.r, 0.4, true); F.smoke(e.x, e.y, 0.1, 2, 0.3, '#6a9a3a'); snd('splat'); }
          else { F.glow(e.x, e.y, 0.2, col, e.r * 1.4, 0.25); F.burst(e.x, e.y, 0.1, col, big ? 16 : 8, big ? 2.6 : 1.8, 7, 0.06); F.smoke(e.x, e.y, 0.1, big ? 6 : 3, e.r * 0.5); F.debris(e.x, e.y, this.theme ? this.theme.pe : '#6a5a4a', big ? 8 : 4, big ? 2.5 : 1.6); F.ring(e.x, e.y, '#fff3c0', e.r, 0.3, true); F.scorch(e.x, e.y, e.r * 0.6); if (big) this.shake = Math.max(this.shake, 0.18); snd(big ? 'bigboom' : e.kind === 'bomblet' ? 'pop' : 'boom'); } break; }
        case 'hit': if (e.kind === 'orb') { F.glow(e.x, e.y, 0.2, '#a88aff', 0.45, 0.2); F.sparks(e.x, e.y, 0.2, '#d8c8ff', 5, 2); } else if (e.kind === 'fireball') { F.glow(e.x, e.y, 0.2, '#ff8a2a', 0.5, 0.25); F.burst(e.x, e.y, 0.2, '#ffb04a', 5, 1.2, 3); } else F.sparks(e.x, e.y, 0.25, '#fff0c0', 3, 1.5); break;
        case 'bolt': this.beams.push({ k: 0, pts: e.pts, t: 0, life: e.big ? 0.28 : 0.16, big: e.big }); for (let i = 2; i < e.pts.length; i += 2) { F.glow(e.pts[i], e.pts[i + 1], 0.2, '#c8a0ff', 0.4, 0.2); F.sparks(e.pts[i], e.pts[i + 1], 0.2, '#efe6ff', 3, 2.5); } snd(e.big ? 'thunder' : 'zap'); break;
        case 'snipe': this.beams.push({ k: 1, x: e.x, y: e.y, x2: e.x2, y2: e.y2, t: 0, life: 0.14, crit: e.crit }); F.glow(e.x, e.y, 0.3, '#ffe08a', 0.4, 0.12); F.sparks(e.x2, e.y2, 0.2, '#fff', 5, 2.4); if (e.crit) F.text(e.x2, e.y2, 0.9, '!!', '#ff5a5a', 0.4, 0.7); snd('snipe'); break;
        case 'flame': { const a = e.a; for (let i = 0; i < (F.lite ? 2 : 4); i++) { const sp = e.r * (2.2 + Math.random() * 1.6), da = (Math.random() - 0.5) * 0.7; F.flame(e.x + Math.cos(a) * 0.3, e.y + Math.sin(a) * 0.3, 0.35, e.azure ? '#5ab0ff' : '#ff8a2a', 0.16, Math.cos(a + da) * sp, Math.sin(a + da) * sp, 0.4); } if (Math.random() < 0.25) snd('flame'); break; }
        case 'aura': F.ring(e.x, e.y, '#bfe6ff', e.r, 0.6, true); for (let i = 0; i < 5; i++) { const a = Math.random() * TAU, r = Math.random() * e.r; const q = F.add(0, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 0.8, '#ffffff', 0.04, 0.8); if (q) { q.vz = -0.6; q.vx = 0.4; } } break;
        case 'exec': case 'banish': F.glow(e.x, e.y, 0.3, e.type === 'banish' ? '#9a5aff' : '#ff4a4a', 0.9, 0.4); F.ring(e.x, e.y, e.type === 'banish' ? '#c8a0ff' : '#ff8a8a', 0.8, 0.4); F.text(e.x, e.y, 1, e.type === 'banish' ? '✦' : '✖', '#fff', 0.45); snd('banish'); break;
        case 'leak': this.flash = Math.max(this.flash, 0.25); this.leakT = 0.6; snd('leak'); break;
        case 'build': F.smoke(e.x, e.y, 0, 6, 0.45, '#c8b8a0'); F.ring(e.x, e.y, '#fff', 0.7, 0.35, true); F.debris(e.x, e.y, '#a8905a', 6, 1.5); snd('build'); break;
        case 'upgrade': F.ring(e.x, e.y, '#f2c14e', 0.9, 0.5, true); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, q = F.add(0, e.x + Math.cos(a) * 0.45, e.y + Math.sin(a) * 0.3, 0.1, i & 1 ? '#fff3b0' : '#f2c14e', 0.05, 0.8); if (q) q.vz = 1.5 + Math.random(); } F.glow(e.x, e.y, 0.8, '#f2c14e', 1.1, 0.5); snd('upgrade'); break;
        case 'sell': F.smoke(e.x, e.y, 0, 8, 0.5, '#b8a890'); F.text(e.x, e.y, 0.9, '+' + e.v, '#f2c14e', 0.36); snd('sell'); break;
        case 'heal': F.glow(e.x, e.y, 0.3, '#7aff9a', 1.0, 0.4); for (let i = 0; i < 4; i++) F.text(e.x + (Math.random() - 0.5) * 0.8, e.y + (Math.random() - 0.5) * 0.5, 0.4, '+', '#7aff9a', 0.28, 0.6); break;
        case 'ward': F.ring(e.x, e.y, '#7ab8ff', 1.6, 0.5, true); break;
        case 'quake': this.shake = 0.4; F.ring(e.x, e.y, '#c8a070', 2.4, 0.7, true); F.debris(e.x, e.y, '#8a7a60', 12, 3); snd('bigboom'); break;
        case 'breath': for (let i = 0; i < 18; i++) { const a = Math.random() * TAU, v = 1 + Math.random() * 3; F.flame(e.x, e.y, 0.8, '#ff6a1a', 0.3, Math.cos(a) * v, Math.sin(a) * v, 0.7); } snd('flame'); break;
        case 'summon': F.ring(e.x, e.y, '#9a7aff', 1.2, 0.6, true); F.glow(e.x, e.y, 0.5, '#9a7aff', 1.4, 0.5); break;
        case 'burrow': F.debris(e.x, e.y, '#8a6a4a', 6, 1.2); F.smoke(e.x, e.y, 0, 3, 0.3, '#a08060'); break;
        case 'boom': F.glow(e.x, e.y, 0.2, '#ffb04a', e.r * 1.4, 0.3); F.burst(e.x, e.y, 0.1, '#ffb04a', 12, 2.4, 6); F.smoke(e.x, e.y, 0.1, 4, 0.4); F.scorch(e.x, e.y, e.r * 0.6); snd('boom'); break;
        case 'slash': if (Math.random() < 0.5) F.sparks(e.x, e.y, 0.3, '#fff', 2, 1.6); if (Math.random() < 0.3) snd('clang'); break;
        case 'unitDie': F.burst(e.x, e.y, 0.2, '#fff0f4', 8, 1.4, 5, 0.07); break;
        case 'respawn': F.ring(e.x, e.y, '#fff', 0.5, 0.3, true); break;
        case 'heroLv': F.glow(e.x, e.y, 0.6, '#f2c14e', 1.2, 0.6); F.text(e.x, e.y, 1.2, 'Lv ' + e.lv, '#ffe680', 0.4, 1.2); snd('upgrade'); break;
        case 'whirl': F.ring(e.x, e.y, '#ffffff', e.r, 0.4); F.ring(e.x, e.y, '#e8536f', e.r * 0.8, 0.5, true); F.sparks(e.x, e.y, 0.4, '#fff', 14, 4); snd('whirl'); break;
        case 'nova': F.ring(e.x, e.y, '#ff8a2a', e.r, 0.6, true); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; F.flame(e.x + Math.cos(a) * e.r * 0.6, e.y + Math.sin(a) * e.r * 0.6, 0.1, '#ff7a2a', 0.3, Math.cos(a) * 2, Math.sin(a) * 2, 0.6); } this.shake = 0.2; snd('bigboom'); break;
        case 'reinf': F.ring(e.x, e.y, '#f2c14e', 0.9, 0.5, true); F.smoke(e.x, e.y, 0, 6, 0.5, '#e8e0d0'); snd('horn'); break;
        case 'rally': F.ring(e.x, e.y, '#ffffff', 0.5, 0.4, true); break;
        case 'poof': F.smoke(e.x, e.y, 0.1, 3, 0.25, '#e8e0d0'); break;
        case 'income': F.text(e.x, e.y, 1, '+' + e.v, '#ffe680', 0.36); break;
        case 'wave': snd(e.boss ? 'bosswave' : 'wave'); break;
        case 'boss': this.flash = 0.3; this.shake = 0.3; break;
      }
    }
    g.fx.length = 0;
  }
  // ---------- khung hình ----------
  draw(g, F, ui, dt) {
    const c = this.ctx, v = this.v, s = v.s, dpr = v.dpr; this.time += dt;
    const sk = this.shake > 0 && !ui.reduced ? this.shake * s * 0.25 : 0; this.shake = Math.max(0, this.shake - dt * 1.5);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const tf = sk ? 'translate(' + ((Math.random() - 0.5) * sk).toFixed(1) + 'px,' + ((Math.random() - 0.5) * sk).toFixed(1) + 'px)' : ''; if (tf !== this.tf) { this.tf = tf; this.cv.style.transform = this.bgEl.style.transform = tf; }
    const X = (x, y) => v.ox + (v.tr ? y : x) * s, Y = (x, y) => v.oy + (v.tr ? x : y) * s;
    // ánh sáng động (dung nham, pha lê)
    if (this.lights.length) { c.globalCompositeOperation = 'lighter'; for (const L of this.lights) { const k = 0.55 + 0.25 * Math.sin(this.time * 2 + L.x * 3 + L.y); put(c, glowSprite(L.c), X(L.x, L.y), Y(L.x, L.y), s * L.r * k); } c.globalCompositeOperation = 'source-over'; }
    // vùng độc/lửa + vết cháy
    for (const z of g.zones) { const a = Math.min(1, (z.T - z.t) / 0.6) * 0.75, px = X(z.x, z.y), py = Y(z.x, z.y); c.globalAlpha = a; c.fillStyle = z.kind === 'pool' ? 'rgba(90,200,60,.5)' : 'rgba(255,110,30,.35)'; c.beginPath(); c.ellipse(px, py, z.r * s, z.r * s * 0.62, 0, 0, TAU); c.fill(); c.globalAlpha = 1; if (Math.random() < (F.lite ? 0.15 : 0.4)) { const a2 = Math.random() * TAU, r = Math.random() * z.r; if (z.kind === 'pool') { const q = F.add(0, z.x + Math.cos(a2) * r, z.y + Math.sin(a2) * r * 0.6, 0, '#9aff6a', 0.05, 0.5); if (q) q.vz = 0.5; } else F.flame(z.x + Math.cos(a2) * r, z.y + Math.sin(a2) * r * 0.6, 0, '#ff7a2a', 0.16); } }
    for (let i = 0; i < F.n; i++) { const q = F.p[i]; if (q.k !== 8 && q.k !== 9) continue; const f = q.t / q.life, px = X(q.x, q.y), py = Y(q.x, q.y); if (q.k === 8) { c.globalAlpha = 1 - f; c.fillStyle = q.c; c.beginPath(); c.ellipse(px, py, q.r * s, q.r * s * 0.6, 0, 0, TAU); c.fill(); } else { c.globalAlpha = 1 - f; c.strokeStyle = q.c; c.lineWidth = Math.max(1, s * 0.06 * (1 - f)); c.beginPath(); c.ellipse(px, py, q.r * s * (0.3 + 0.7 * Math.sqrt(f)), q.r * s * 0.62 * (0.3 + 0.7 * Math.sqrt(f)), 0, 0, TAU); c.stroke(); } } c.globalAlpha = 1;
    // lớp chọn ô / tầm bắn
    this.overlay(g, ui, X, Y, s);
    // bóng
    const shd = shadowSprite();
    for (const f of g.foes) { if (f.under) continue; const r = f.D.r * (f.boss ? 1.1 : 1); c.globalAlpha = f.fly ? 0.5 : 1; put(c, shd, X(f.x, f.y) + (f.fly ? s * 0.2 : 0), Y(f.x, f.y) + (f.fly ? s * 0.15 : 0), s * r * 1.15); }
    c.globalAlpha = 1; for (const u of g.units) if (!u.dead) put(c, shd, X(u.x, u.y), Y(u.x, u.y), s * 0.28);
    // thực thể theo chiều sâu
    const L = this.list; L.length = 0;
    for (const t of g.towers) L.push(t); for (const f of g.foes) if (!f.fly) L.push(f); for (const u of g.units) if (!u.dead) L.push(u);
    L.sort((a, b) => Y(a.x, a.y) - Y(b.x, b.y));
    for (const o of L) { if (o.k != null && o.cx != null) this.tower(c, o, X(o.x, o.y), Y(o.x, o.y), s, ui, F); else if (o.D) this.foe(c, o, X(o.x, o.y), Y(o.x, o.y), s, F); else this.unit(c, o, X(o.x, o.y), Y(o.x, o.y), s, ui); }
    for (const f of g.foes) if (f.fly) this.foe(c, f, X(f.x, f.y), Y(f.x, f.y) - s * 0.55, s, F);
    // đạn
    this.shots(c, g, X, Y, s, F);
    // tia sét / đạn bắn tỉa
    this.drawBeams(c, X, Y, s, dt);
    // hạt
    this.particles(c, F, X, Y, s);
    // thanh máu
    for (const f of g.foes) { if (f.under || (f.hp >= f.max && f.shield <= 0) || f.boss) continue; const px = X(f.x, f.y), py = Y(f.x, f.y) - (f.fly ? 0.55 : 0) * s - f.D.r * s * 2.3 - s * 0.12, w = s * Math.max(0.42, f.D.r * 1.6), h = Math.max(3, s * 0.07); c.fillStyle = 'rgba(20,12,30,.7)'; c.fillRect(px - w / 2 - 1, py - 1, w + 2, h + 2); c.fillStyle = f.hp / f.max > 0.5 ? '#5ad86a' : f.hp / f.max > 0.25 ? '#f2c14e' : '#ff5a4a'; c.fillRect(px - w / 2, py, w * Math.max(0, f.hp / f.max), h); if (f.shield > 0) { c.fillStyle = '#9ad0ff'; c.fillRect(px - w / 2, py - h * 0.7, w * Math.min(1, f.shield / f.max), h * 0.55); } }
    for (const u of g.units) { if (u.dead || u.hp >= u.max) continue; const px = X(u.x, u.y), py = Y(u.x, u.y) - s * (u.kind === 'hero' ? 0.95 : 0.72), w = s * (u.kind === 'hero' ? 0.6 : 0.4), h = Math.max(2.5, s * 0.06); c.fillStyle = 'rgba(20,12,30,.7)'; c.fillRect(px - w / 2 - 1, py - 1, w + 2, h + 2); c.fillStyle = u.kind === 'hero' ? '#f2c14e' : '#7ad8ff'; c.fillRect(px - w / 2, py, w * u.hp / u.max, h); }
    this.spawnFlags(c, g, ui, X, Y, s);
    // chớp màn hình
    if (this.flash > 0) { c.fillStyle = this.leakT > 0 ? 'rgba(255,40,40,' + this.flash * 0.5 + ')' : 'rgba(255,255,255,' + this.flash * 0.6 + ')'; c.fillRect(0, 0, v.W, v.H); this.flash = Math.max(0, this.flash - dt * 1.6); } if (this.leakT > 0) this.leakT -= dt;
    // thời tiết
    this.ambient(c, dt);
  }
  overlay(g, ui, X, Y, s) {
    const c = this.ctx;
    if (ui.grid) { // ô xây được
      c.fillStyle = 'rgba(255,255,255,.14)'; c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1;
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (g.tileFree(x, y)) { const px = Math.min(X(x, y), X(x + 1, y + 1)), py = Math.min(Y(x, y), Y(x + 1, y + 1)); c.beginPath(); c.roundRect(px + s * 0.12, py + s * 0.12, s * 0.76, s * 0.76, s * 0.14); c.fill(); }
    }
    const circ = (x, y, r, col, fill) => { const px = X(x, y), py = Y(x, y); c.beginPath(); c.arc(px, py, r * s, 0, TAU); c.fillStyle = fill; c.fill(); c.setLineDash([s * 0.18, s * 0.12]); c.lineDashOffset = -this.time * s * 0.6; c.strokeStyle = col; c.lineWidth = Math.max(1.5, s * 0.045); c.stroke(); c.setLineDash([]); };
    if (ui.tile) { const [x, y] = ui.tile, px = Math.min(X(x, y), X(x + 1, y + 1)), py = Math.min(Y(x, y), Y(x + 1, y + 1)), p = 0.5 + 0.5 * Math.sin(this.time * 6);
      if (ui.preview != null) { const D = TOWERS[ui.preview]; circ(x + 0.5, y + 0.5, D.lv[0].rng, 'rgba(255,255,255,.85)', 'rgba(255,255,255,.12)'); c.globalAlpha = 0.65; put(c, towerSprite(D.id, 1, -1, '#f2c14e'), X(x + 0.5, y + 0.5), Y(x + 0.5, y + 0.5), s); c.globalAlpha = 1; }
      c.strokeStyle = 'rgba(255,255,255,' + (0.6 + p * 0.4) + ')'; c.lineWidth = Math.max(2, s * 0.06); c.beginPath(); c.roundRect(px + s * 0.06, py + s * 0.06, s * 0.88, s * 0.88, s * 0.16); c.stroke(); }
    if (ui.tower) { const t = ui.tower, D = TOWERS[t.k], st = towerStats(t), rg = st.rng * (1 + (t.buf ? t.buf.rng : 0));
      circ(t.x, t.y, rg, D.support ? 'rgba(255,220,120,.95)' : 'rgba(255,255,255,.9)', D.support ? 'rgba(255,220,120,.12)' : 'rgba(255,255,255,.1)');
      if (st.min) { c.beginPath(); c.arc(X(t.x, t.y), Y(t.x, t.y), st.min * s, 0, TAU); c.fillStyle = 'rgba(255,80,80,.12)'; c.fill(); }
      if (ui.nextRng) circ(t.x, t.y, ui.nextRng, 'rgba(120,255,160,.75)', 'rgba(0,0,0,0)');
      if (t.rally) { this.flagAt(c, X(t.rally.x, t.rally.y), Y(t.rally.x, t.rally.y), s, '#e8536f'); }
      if (D.support) for (const o of ui.game.towers) if (o.buf && Math.hypot(o.x - t.x, o.y - t.y) <= rg) { c.strokeStyle = 'rgba(255,220,120,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(X(o.x, o.y), Y(o.x, o.y), s * 0.45, 0, TAU); c.stroke(); }
    }
    if (ui.rally) { const t = ui.tower; if (t) circ(t.x, t.y, towerStats(t).rng, 'rgba(255,120,140,.95)', 'rgba(255,120,140,.12)'); }
    if (ui.aim) { const [x, y] = ui.aim; const r = ui.aimR || 1; if (x > -1) { circ(x, y, r, 'rgba(255,180,80,.95)', 'rgba(255,140,40,.18)'); } }
    const h = g.hero; if (h && !h.dead && (ui.hero || ui.heroSel)) { const px = X(h.x, h.y), py = Y(h.x, h.y); c.strokeStyle = 'rgba(242,193,78,' + (0.6 + 0.4 * Math.sin(this.time * 6)) + ')'; c.lineWidth = Math.max(2, s * 0.06); c.beginPath(); c.ellipse(px, py, s * 0.42, s * 0.22, 0, 0, TAU); c.stroke(); if (h.mv) this.flagAt(c, X(h.mv.x, h.mv.y), Y(h.mv.x, h.mv.y), s, '#f2c14e'); }
  }
  flagAt(c, px, py, s, col) { c.strokeStyle = '#5a3a24'; c.lineWidth = Math.max(1.5, s * 0.05); c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - s * 0.6); c.stroke(); const w = Math.sin(this.time * 8) * s * 0.04; c.fillStyle = col; c.beginPath(); c.moveTo(px, py - s * 0.6); c.lineTo(px + s * 0.34, py - s * 0.52 + w); c.lineTo(px, py - s * 0.4); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(px, py, s * 0.12, s * 0.05, 0, 0, TAU); c.fill(); }
  tower(c, t, px, py, s, ui, F) {
    const D = TOWERS[t.k], id = D.id, lv = t.lv, br = t.br, acc = br === 0 ? '#5ad8a0' : '#ff7ad0';
    if (lv >= 4) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35; put(c, glowSprite(br === 0 ? '#5a8aff' : '#ff7a3a'), px, py + s * 0.15, s * 0.55 * (0.85 + 0.15 * Math.sin(this.time * 3 + t.id))); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    const kick = t.fireT > 0 ? t.fireT * 0.25 : 0;
    put(c, towerSprite(id, lv, br, acc), px, py + (id === 'cannon' || id === 'mortar' ? kick * s * 0.2 : 0), s);
    const a = this.ang(t.ang), tm = this.time;
    if (id in HEADS) { const hy = id === 'sniper' ? -(1.05 + lv * 0.1) : HEADS[id] - (id === 'flame' ? 0 : 0); c.save(); c.translate(px, py + hy * s); const flip = Math.cos(a) < 0; c.rotate(a); if (flip) c.scale(1, -1); const back = t.fireT > 0 ? -t.fireT * 0.3 : 0; put(c, headSprite(id, lv, br), back * s, 0, s); c.restore();
      if (t.fireT > 0.12 && (id === 'cannon' || id === 'sniper')) { c.globalCompositeOperation = 'lighter'; const L = id === 'sniper' ? 0.7 : 0.55; put(c, glowSprite('#ffc060'), px + Math.cos(a) * L * s, py + hy * s + Math.sin(a) * L * s, s * 0.35); c.globalCompositeOperation = 'source-over'; } }
    else if (id === 'archer') { const n = lv >= 4 && br === 0 ? 2 : 1; for (let i = 0; i < n; i++) put(c, unitSprite('ranger', 0, t.fireT > 0 ? 1 : 0), px + (n > 1 ? (i - 0.5) * s * 0.3 : 0), py - s * (lv === 1 ? 0.82 : 0.8), s, Math.cos(a) < 0, 0.62); }
    else if (id === 'mage') { const y = py - s * ((lv === 1 ? 0.5 : 0.85) + (lv >= 3 ? 0.62 : 0.48) + 0.3 + Math.sin(tm * 2.5 + t.id) * 0.05), col = br === 1 ? '#ff8a2a' : br === 0 ? '#c87aff' : '#9a7aff'; c.globalCompositeOperation = 'lighter'; put(c, glowSprite(col), px, y, s * (0.35 + (t.fireT > 0 ? 0.2 : 0))); c.globalCompositeOperation = 'source-over'; c.fillStyle = br === 0 ? '#2a1a4a' : '#fff'; c.beginPath(); c.arc(px, y, s * 0.08, 0, TAU); c.fill(); if (br === 0) { c.strokeStyle = '#c8a0ff'; c.lineWidth = Math.max(1, s * 0.025); c.beginPath(); c.ellipse(px, y, s * 0.2, s * 0.07, tm, 0, TAU); c.stroke(); } }
    else if (id === 'frost') { const y = py - s * ([0.6, 0.85, 1.05, 1.2, 1.3][lv - 1] + 0.25), r = s * 0.13; c.save(); c.translate(px, y); c.rotate(tm * 1.5); c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1, s * 0.03); for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke(); } c.restore(); c.globalCompositeOperation = 'lighter'; put(c, glowSprite('#9ad8ff'), px, y, s * 0.3); c.globalCompositeOperation = 'source-over'; if (br === 0 && Math.random() < 0.3) { const q = F.add(0, t.x + (Math.random() - 0.5) * 2, t.y + (Math.random() - 0.5) * 2, 1, '#ffffff', 0.035, 0.8); if (q) { q.vz = -0.8; q.vx = 0.6; } } }
    else if (id === 'storm') { const y = py - s * (1.05 + lv * 0.05); c.globalCompositeOperation = 'lighter'; put(c, glowSprite('#b48aff'), px, y, s * (0.3 + (t.fireT > 0 ? 0.25 : 0.05 * Math.sin(tm * 9)))); c.globalCompositeOperation = 'source-over'; ball(c, px, y, s * 0.09, '#efe6ff', { line: false }); if (Math.random() < 0.08) { c.strokeStyle = '#efe6ff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, y); c.lineTo(px + (Math.random() - 0.5) * s * 0.5, y + Math.random() * s * 0.4); c.lineTo(px + (Math.random() - 0.5) * s * 0.4, y + s * 0.5); c.stroke(); } }
    else if (id === 'venom') { if (Math.random() < 0.06) { const q = F.add(0, t.x + (Math.random() - 0.5) * 0.4, t.y, (lv >= 3 ? 0.62 : 0.5), br === 1 ? '#d8ff6a' : '#9aff6a', 0.05, 0.6); if (q) q.vz = 0.6; } }
    else if (id === 'banner' || id === 'barracks') { const top = id === 'banner' ? -(1.4 + lv * 0.06) : -1.25, x0 = id === 'banner' ? px : px + s * 0.4, y0 = py + top * s, L = id === 'banner' ? 0.62 : 0.34, H = id === 'banner' ? 0.42 : 0.18, col = id === 'banner' ? (br === 1 ? '#f2c14e' : br === 0 ? '#c84a3a' : '#e8536f') : (br === 0 ? '#5a7ad8' : br === 1 ? '#f2d04e' : '#e8536f');
      c.fillStyle = col; c.beginPath(); c.moveTo(x0, y0); for (let i = 1; i <= 6; i++) { const k = i / 6; c.lineTo(x0 + k * L * s, y0 + Math.sin(tm * 5 - k * 4 + t.id) * s * 0.05 * k + k * s * 0.03); } for (let i = 6; i >= 0; i--) { const k = i / 6; c.lineTo(x0 + k * L * s, y0 + H * s + Math.sin(tm * 5 - k * 4 + t.id) * s * 0.05 * k); } c.fill(); c.strokeStyle = sh(col, -0.45); c.lineWidth = 1; c.stroke();
      if (id === 'banner') { c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(x0 + L * s * 0.45, y0 + H * s * 0.5, s * 0.08, 0, TAU); c.fill(); } }
    if (t.dis > 0) { for (let i = 0; i < 3; i++) { const a2 = tm * 4 + i * 2.1; c.fillStyle = '#ffe680'; c.beginPath(); c.arc(px + Math.cos(a2) * s * 0.3, py - s * 1.1 + Math.sin(a2) * s * 0.1, s * 0.06, 0, TAU); c.fill(); } }
    // vạch cấp
    if (lv < 4) for (let i = 0; i < lv; i++) { c.fillStyle = '#f2c14e'; c.strokeStyle = '#5a3a14'; c.lineWidth = 1; c.beginPath(); c.arc(px + (i - (lv - 1) / 2) * s * 0.16, py + s * 0.34, s * 0.055, 0, TAU); c.fill(); c.stroke(); }
    else { c.fillStyle = br === 0 ? '#5aa8ff' : '#ff8a5a'; for (let i = 0; i < lv - 3; i++) { const qx = px + (i - (lv - 4) / 2) * s * 0.2, qy = py + s * 0.34, r = s * 0.08; c.beginPath(); c.moveTo(qx, qy - r); c.lineTo(qx + r, qy); c.lineTo(qx, qy + r); c.lineTo(qx - r, qy); c.closePath(); c.fill(); c.strokeStyle = '#fff'; c.stroke(); } }
  }
  foe(c, f, px, py, s, F) {
    const D = f.D;
    if (f.under) { c.fillStyle = '#7a5a3a'; c.beginPath(); c.ellipse(px, py, s * 0.28, s * 0.13, 0, Math.PI, 0); c.fill(); if (Math.random() < 0.15) F.add(0, f.x, f.y, 0.1, '#8a6a4a', 0.04, 0.3); return; }
    const fr = Math.floor(f.anim * (D.fly ? 7 : 5) * Math.max(0.7, f.sp)) & 1, bob = (D.fly ? Math.sin(f.anim * 5) * 0.06 : Math.abs(Math.sin(f.anim * 5 * f.sp)) * 0.04) * s;
    const flip = (this.v.tr ? f.dy : f.dx) < -0.1, stun = f.stunT > 0;
    const sp = enemySprite(f.e, D.c, stun ? 0 : fr);
    if (f.boss) { c.globalCompositeOperation = 'lighter'; put(c, glowSprite('#ff4a6a'), px, py - s * 0.5, s * (1 + 0.1 * Math.sin(this.time * 4))); c.globalCompositeOperation = 'source-over'; }
    put(c, sp, px, py - bob, s, flip);
    const tint = f.frozen && stun ? ['#c8ecff', 0.65] : f.flash > 0 ? ['#ffffff', 0.8] : null;
    if (f.slowT > 0 && !stun) { c.strokeStyle = 'rgba(150,215,255,.85)'; c.lineWidth = Math.max(1.5, s * 0.04); c.beginPath(); c.ellipse(px, py, D.r * s * 1.1, D.r * s * 0.45, 0, 0, TAU); c.stroke(); }
    if (tint) { c.globalAlpha = tint[1]; put(c, enemySprite(f.e, D.c, stun ? 0 : fr, tint[0]), px, py - bob, s, flip); c.globalAlpha = 1; }
    if (f.frozen && stun) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.5; c.strokeRect(px - D.r * s, py - D.r * s * 2.2, D.r * s * 2, D.r * s * 2.2); }
    else if (stun) for (let i = 0; i < 3; i++) { const a = this.time * 5 + i * 2.1; c.fillStyle = '#ffe680'; c.beginPath(); c.arc(px + Math.cos(a) * s * 0.25, py - D.r * s * 2.3 + Math.sin(a) * s * 0.07, s * 0.05, 0, TAU); c.fill(); }
    if (f.burnT > 0 && Math.random() < (F.lite ? 0.15 : 0.35)) F.flame(f.x + (Math.random() - 0.5) * D.r, f.y, (f.fly ? 0.55 : 0) + D.r * 1.2, '#ff8a2a', 0.12);
    if (f.poisT > 0 && Math.random() < 0.12) { const q = F.add(0, f.x + (Math.random() - 0.5) * D.r, f.y, (f.fly ? 0.55 : 0) + D.r * 1.6, '#9aff6a', 0.04, 0.5); if (q) q.vz = 0.5; }
    if (f.shield > 0) { c.strokeStyle = 'rgba(140,200,255,.75)'; c.fillStyle = 'rgba(140,200,255,.15)'; c.lineWidth = Math.max(1, s * 0.03); c.beginPath(); c.arc(px, py - D.r * s * 1.1, D.r * s * 1.35, 0, TAU); c.fill(); c.stroke(); }
    if (f.shredT > 0 && f.shred > 0) { c.fillStyle = '#c8ff4a'; c.font = '900 ' + Math.round(s * 0.22) + 'px system-ui'; c.textAlign = 'center'; c.fillText('▼', px + D.r * s, py - D.r * s * 2); }
  }
  unit(c, u, px, py, s, ui) {
    const walk = Math.floor(u.walk * 6) & 1, atk = u.atkT > 0 ? 1 : 0, flip = u.face < 0;
    let kind = u.kind, v = 0;
    if (kind === 'sol') { v = u.br === 0 && u.lv >= 4 ? 2 : u.br === 1 && u.lv >= 4 ? 3 : u.lv >= 2 ? 1 : 0; }
    if (kind === 'hero') kind = u.H.id;
    if (u.kind === 'mil' && u.life < 2) c.globalAlpha = Math.max(0.2, u.life / 2);
    if (u.kind === 'hero') { c.globalCompositeOperation = 'lighter'; put(c, glowSprite(u.H.c), px, py - s * 0.3, s * 0.45); c.globalCompositeOperation = 'source-over'; }
    put(c, unitSprite(kind, walk, atk, v), px, py, s, flip, u.kind === 'hero' ? 1.15 : 0.85);
    if (u.hitT > 0) { c.globalAlpha = 0.5; c.fillStyle = '#ff5a5a'; c.beginPath(); c.arc(px, py - s * 0.3, s * 0.2, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    if (u.kind === 'hero') { const bx = px - s * 0.32, by = py - s * 1.02; c.fillStyle = '#2a1f4a'; c.beginPath(); c.arc(bx, by, s * 0.13, 0, TAU); c.fill(); c.fillStyle = '#ffe680'; c.font = '900 ' + Math.round(s * 0.17) + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(u.lvl), bx, by + 1); c.textBaseline = 'alphabetic'; }
  }
  shots(c, g, X, Y, s, F) {
    const arrow = arrowSprite();
    for (const o of g.shots) {
      const px = X(o.x, o.y), py = Y(o.x, o.y);
      if (o.kind === 'arrow') { c.save(); c.translate(px, py); c.rotate(this.ang(o.ang)); put(c, arrow, 0, 0, s); c.restore(); continue; }
      if (o.T) { // vòng cung / rơi
        const k = Math.min(1, o.t / o.T); let z;
        if (o.kind === 'meteor' || o.kind === 'rain') z = (1 - k) * (o.kind === 'meteor' ? 7 : 5);
        else { const d = Math.hypot(o.tx - o.sx, o.ty - o.sy); z = 4 * (o.kind === 'shell' ? 1.6 + d * 0.15 : o.kind === 'bomblet' ? 0.4 : 0.35 + d * 0.12) * k * (1 - k) + 0.45 * (1 - k); }
        c.fillStyle = 'rgba(10,8,25,.25)'; c.beginPath(); c.ellipse(px, py, s * 0.1, s * 0.05, 0, 0, TAU); c.fill();
        if (o.kind === 'meteor') { const qy = py - z * s; c.globalCompositeOperation = 'lighter'; put(c, glowSprite('#ff7a2a'), px, qy, s * 0.7); c.globalCompositeOperation = 'source-over'; ball(c, px, qy, s * 0.18, '#5a3a2a'); F.flame(o.x, o.y, z + 0.2, '#ff8a2a', 0.3, 0, 0, 0.35); F.smoke(o.x, o.y, z + 0.3, 1, 0.2, '#5a4a4a'); }
        else if (o.kind === 'rain') { c.save(); c.translate(px, py - z * s); c.rotate(Math.PI / 2); put(c, arrow, 0, 0, s); c.restore(); }
        else { put(c, ballSprite(o.kind === 'shell' ? '#3a3a2a' : '#2a2434', o.kind === 'bomblet' ? 0.07 : o.kind === 'shell' ? 0.14 : 0.11), px, py - z * s, s); if (o.kind === 'shell' && o.o.fire && Math.random() < 0.5) F.flame(o.x, o.y, z, '#ff8a2a', 0.1, 0, 0, 0.25); else if (Math.random() < 0.3) F.smoke(o.x, o.y, z, 1, 0.08, '#c8c0c8'); }
        continue;
      }
      const col = o.kind === 'orb' ? (o.o.dt === 'f' ? '#ff8a2a' : '#a88aff') : o.kind === 'shard' ? '#bfe6ff' : o.kind === 'glob' ? '#8aff4a' : o.kind === 'fireball' ? '#ff8a2a' : '#fff';
      const big = o.o.dt === 'f' && o.kind === 'orb';
      c.globalCompositeOperation = 'lighter'; put(c, glowSprite(col), px, py - s * 0.1, s * (big ? 0.45 : 0.3)); c.globalCompositeOperation = 'source-over';
      c.fillStyle = o.kind === 'glob' ? '#5ac83a' : '#ffffff'; c.beginPath(); c.arc(px, py - s * 0.1, s * (o.kind === 'glob' ? 0.09 : 0.06), 0, TAU); c.fill();
      if (Math.random() < 0.5) { const q = F.add(3, o.x, o.y, 0.1, col, 0.18, 0.25); }
    }
  }
  drawBeams(c, X, Y, s, dt) {
    let j = 0; c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const b of this.beams) {
      b.t += dt; if (b.t >= b.life) continue; this.beams[j++] = b; const a = 1 - b.t / b.life;
      if (b.k === 0) { for (let pass = 0; pass < 2; pass++) { c.strokeStyle = pass ? 'rgba(255,255,255,' + a + ')' : 'rgba(170,120,255,' + a * 0.6 + ')'; c.lineWidth = pass ? Math.max(1.2, s * (b.big ? 0.07 : 0.035)) : s * (b.big ? 0.28 : 0.16); c.beginPath(); const P = b.pts; c.moveTo(X(P[0], P[1]), Y(P[0], P[1])); for (let i = 2; i < P.length; i += 2) { const x0 = P[i - 2], y0 = P[i - 1], x1 = P[i], y1 = P[i + 1]; for (let k = 1; k <= 3; k++) { const f = k / 4, jx = (Math.random() - 0.5) * 0.3, jy = (Math.random() - 0.5) * 0.3; c.lineTo(X(x0 + (x1 - x0) * f + jx, y0 + (y1 - y0) * f + jy), Y(x0 + (x1 - x0) * f + jx, y0 + (y1 - y0) * f + jy)); } c.lineTo(X(x1, y1), Y(x1, y1)); } c.stroke(); } }
      else { c.strokeStyle = b.crit ? 'rgba(255,120,120,' + a + ')' : 'rgba(255,240,180,' + a + ')'; c.lineWidth = Math.max(1, s * 0.04); c.beginPath(); c.moveTo(X(b.x, b.y), Y(b.x, b.y) - s * 0.5); c.lineTo(X(b.x2, b.y2), Y(b.x2, b.y2)); c.stroke(); }
    }
    this.beams.length = j; c.globalCompositeOperation = 'source-over';
  }
  particles(c, F, X, Y, s) {
    const P = F.p;
    for (let pass = 0; pass < 2; pass++) {
      if (pass) c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < F.n; i++) {
        const q = P[i], add = q.k === 3 || q.k === 7; if (add !== !!pass || q.k === 8 || q.k === 9) continue;
        const f = q.t / q.life, al = 1 - f, px = X(q.x, q.y), py = Y(q.x, q.y) - q.z * s;
        switch (q.k) {
          case 0: c.globalAlpha = al; c.fillStyle = q.c; c.beginPath(); c.arc(px, py, Math.max(0.5, q.r * s * (0.4 + 0.6 * al)), 0, TAU); c.fill(); break;
          case 1: { c.globalAlpha = al; c.strokeStyle = q.c; c.lineWidth = Math.max(1, q.r * s); c.beginPath(); c.moveTo(px, py); const vx = (this.v.tr ? q.vy : q.vx), vy = (this.v.tr ? q.vx : q.vy) - q.vz; c.lineTo(px - vx * s * 0.04, py - vy * s * 0.04); c.stroke(); break; }
          case 2: c.globalAlpha = al; c.strokeStyle = q.c; c.lineWidth = Math.max(1, s * 0.07 * al); c.beginPath(); c.arc(px, py, q.r * s * (0.2 + 0.8 * Math.sqrt(f)), 0, TAU); c.stroke(); break;
          case 3: c.globalAlpha = al; put(c, glowSprite(q.c), px, py, q.r * s * (0.6 + 0.4 * f)); break;
          case 4: c.globalAlpha = al * 0.45; c.fillStyle = q.c; c.beginPath(); c.arc(px, py, (q.r + (q.r2 - q.r) * f) * s, 0, TAU); c.fill(); break;
          case 5: { c.globalAlpha = Math.min(1, al * 2); const sz = Math.round(q.r * s * (f < 0.15 ? 0.7 + f * 2 : 1)); c.font = '900 ' + sz + 'px "Be Vietnam Pro",system-ui,sans-serif'; c.textAlign = 'center'; c.lineWidth = Math.max(2, sz * 0.2); c.strokeStyle = 'rgba(25,15,40,.75)'; c.strokeText(q.s, px, py); c.fillStyle = q.c; c.fillText(q.s, px, py); break; }
          case 6: c.globalAlpha = Math.min(1, al * 2); c.save(); c.translate(px, py); c.rotate(q.rot); c.fillStyle = q.c; c.fillRect(-q.r * s, -q.r * s * 0.6, q.r * s * 2, q.r * s * 1.2); c.restore(); break;
          case 7: c.globalAlpha = al; put(c, glowSprite(f < 0.3 ? '#ffe08a' : q.c), px, py, q.r * s * (1 - f * 0.5)); break;
        }
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  spawnFlags(c, g, ui, X, Y, s) {
    // nút gọi đợt ở mỗi cổng (đếm ngược vòng tròn)
    if (!g.canCall()) { ui.flags = []; return; }
    const flags = []; const seen = new Set();
    for (const P of g.L.paths) { const k = P.pts[0].join(); if (seen.has(k)) continue; seen.add(k); let d = 1.25; const o = { x: 0, y: 0 }; const p = P.seg[0]; const x = Math.max(0.55, Math.min(MW - 0.55, p.x + p.dx * d)), y = Math.max(0.55, Math.min(MH - 0.55, p.y + p.dy * d)); flags.push([x, y]); }
    ui.flags = flags; const pulse = 1 + 0.08 * Math.sin(this.time * 6);
    for (const [x, y] of flags) {
      const px = X(x, y), py = Y(x, y), R = s * 0.42 * pulse;
      c.fillStyle = 'rgba(20,12,40,.8)'; c.beginPath(); c.arc(px, py, R, 0, TAU); c.fill();
      if (g.next > 0) { const k = g.next / (20 + (g.wave === 1 ? 4 : 0)); c.strokeStyle = '#f2c14e'; c.lineWidth = Math.max(2.5, s * 0.08); c.beginPath(); c.arc(px, py, R - c.lineWidth / 2, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); }
      else { c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(2, s * 0.06); c.beginPath(); c.arc(px, py, R, 0, TAU); c.stroke(); }
      // biểu tượng đầu lâu/cờ
      c.fillStyle = g.wave === 0 ? '#7aff9a' : '#ffe680'; c.beginPath(); c.moveTo(px - R * 0.3, py - R * 0.45); c.lineTo(px + R * 0.5, py); c.lineTo(px - R * 0.3, py + R * 0.45); c.closePath(); c.fill();
    }
  }
  ambient(c, dt) {
    const T = this.theme, kind = T && T.amb; if (!kind || this.reduced) return; const v = this.v, A = this.amb, n = kind === 'snow' ? 60 : kind === 'ash' ? 40 : 18;
    while (A.length < n) A.push({ x: Math.random() * v.W, y: Math.random() * v.H, s: Math.random(), p: Math.random() * 6 });
    c.globalCompositeOperation = kind === 'fire' || kind === 'fly' ? 'lighter' : 'source-over';
    for (const a of A) {
      if (kind === 'snow') { a.y += (20 + a.s * 30) * dt; a.x += Math.sin(this.time + a.p) * 12 * dt; c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(a.x, a.y, 1 + a.s * 2, 0, TAU); c.fill(); }
      else if (kind === 'ash') { a.y -= (8 + a.s * 14) * dt; a.x += (6 + Math.sin(this.time + a.p) * 8) * dt; c.fillStyle = a.s < 0.3 ? 'rgba(255,140,60,.8)' : 'rgba(60,50,50,.5)'; c.fillRect(a.x, a.y, 1.5 + a.s * 2, 1.5 + a.s * 2); }
      else if (kind === 'leaf') { a.y += (14 + a.s * 16) * dt; a.x += Math.sin(this.time * 1.5 + a.p) * 22 * dt; c.fillStyle = a.s < 0.5 ? 'rgba(220,150,60,.8)' : 'rgba(120,170,60,.8)'; c.beginPath(); c.ellipse(a.x, a.y, 4, 2, this.time * 2 + a.p, 0, TAU); c.fill(); }
      else { a.x += Math.sin(this.time * 0.7 + a.p) * 14 * dt; a.y += Math.cos(this.time * 0.9 + a.p * 2) * 10 * dt; const al = 0.4 + 0.4 * Math.sin(this.time * 3 + a.p * 5); c.fillStyle = kind === 'fire' ? 'rgba(160,140,255,' + al + ')' : 'rgba(220,255,120,' + al + ')'; c.beginPath(); c.arc(a.x, a.y, 2 + a.s * 1.5, 0, TAU); c.fill(); }
      if (a.y > v.H + 10) { a.y = -10; a.x = Math.random() * v.W; } if (a.y < -10) { a.y = v.H + 10; a.x = Math.random() * v.W; } if (a.x > v.W + 10) a.x = -10; if (a.x < -10) a.x = v.W + 10;
    }
    c.globalCompositeOperation = 'source-over';
  }
}
