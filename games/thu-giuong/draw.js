// Thủ Giường – dựng cảnh: nhân vật khối, vật phẩm, giường, đạn, hạt, tay cầm góc nhìn thứ nhất
import { buildCharacter, buildSprite, buildBlock, buildCrack, buildBed, buildGem, buildUnit, buildShadow, buildOutline, PX } from './models.js';
import { paintSkin, SKINS } from './atlas.js';
import { ITEMS, BLOCKS, B, TEAMS, woolOf } from './data.js';
import { m4, trs, mul, persp, ident, clamp } from './math.js';

const P = PX;
export class Scene {
  constructor(r, atlasCanvas) {
    this.r = r; this.atlasTex = r.atlas;
    const ch = buildCharacter(); this.ch = {}; for (const k in ch) this.ch[k] = r.mesh(ch[k]);
    this.spr = new Map(); this.blk = new Map();
    this.unit = r.mesh(buildUnit()); this.shadow = r.mesh(buildShadow()); this.outline = r.mesh(buildOutline());
    this.cracks = []; for (let i = 0; i < 8; i++) this.cracks.push(r.mesh(buildCrack(i)));
    this.beds = TEAMS.map((t, i) => r.mesh(buildBed(i)));
    this.gemC = r.mesh(buildGem([0.37, 0.91, 1])); this.gemE = r.mesh(buildGem([0.22, 0.88, 0.48]));
    this.tnt = r.mesh(buildBlock(0, [49, 48, 48]));
    // da nhân vật: 512×512 = 8×8 ô
    this.skinCv = document.createElement('canvas'); this.skinCv.width = this.skinCv.height = 512; this.skinCtx = this.skinCv.getContext('2d');
    this.skinTex = r.texture(this.skinCv); this.skinKeys = new Array(64).fill(null); this.skinDirty = false;
    this.M = m4(); this.A = m4(); this.Bm = m4(); this.C = m4(); this.R = m4();
    this.parts = []; this.maxParts = 900; this.pv = new Float32Array(this.maxParts * 24 * 11); this.pi = new Uint16Array(this.maxParts * 36);
    this.stuck = [];
  }
  sprite(id, team = 0) { const k = id + ':' + (ITEMS[id] && ITEMS[id].sprite === 'shield' ? team : 0); let m = this.spr.get(k); if (!m) { m = this.r.mesh(buildSprite(id, team)); this.spr.set(k, m); } return m; }
  block(b) { let m = this.blk.get(b); if (!m) { m = this.r.mesh(buildBlock(b)); this.blk.set(b, m); } return m; }
  // ô da cho một thực thể (theo khoá skin/đội/giáp)
  skinSlot(slot, skin, team, armor, tone) {
    const key = skin + '|' + team + '|' + armor + '|' + tone;
    if (this.skinKeys[slot] !== key) { this.skinKeys[slot] = key; paintSkin(this.skinCtx, (slot % 8) * 64, (slot >> 3) * 64, skin, team, armor, tone, slot); this.skinDirty = true; }
    return [1 / 8, 1 / 8, (slot % 8) / 8, (slot >> 3) / 8];
  }
  flushSkins() { if (this.skinDirty) { this.r.updateTexture(this.skinTex, this.skinCv); this.skinDirty = false; } }
  // ---------- hạt ----------
  burst(x, y, z, col, n, spd, size, grav, life, emis) {
    for (let i = 0; i < n; i++) {
      if (this.parts.length >= this.maxParts) this.parts.shift();
      const a = Math.random() * 6.283, b = Math.random() * 2 - 1, s = spd * (0.4 + Math.random() * 0.8), c = Math.sqrt(1 - b * b);
      const k = 0.8 + Math.random() * 0.4;
      this.parts.push({ x, y, z, vx: Math.cos(a) * c * s, vy: b * s + spd * 0.4, vz: Math.sin(a) * c * s, life: life * (0.6 + Math.random() * 0.6), max: life, size: size * (0.6 + Math.random() * 0.8), col: [col[0] * k, col[1] * k, col[2] * k], grav: grav * 18, emis: !!emis });
    }
  }
  blockBurst(x, y, z, b, n = 18) {
    const k = BLOCKS[b]; const tc = this.tileCol(k ? k.t[1] : 3);
    for (let i = 0; i < n; i++) { this.burst(x + Math.random(), y + Math.random(), z + Math.random(), [tc[0] * (0.8 + Math.random() * 0.3), tc[1] * (0.8 + Math.random() * 0.3), tc[2] * (0.8 + Math.random() * 0.3)], 1, 2.5, 0.1, 1, 0.7); }
  }
  tileCol(t) { if (!this._tc) this._tc = {}; if (this._tc[t]) return this._tc[t]; const c = this.atlasCanvas || this._ac; let r = [0.6, 0.6, 0.6]; if (this._actx) { const d = this._actx.getImageData((t % 16) * 16, (t >> 4) * 16, 16, 16).data; let R = 0, G = 0, Bb = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100) { R += d[i]; G += d[i + 1]; Bb += d[i + 2]; n++; } if (n) r = [R / n / 255, G / n / 255, Bb / n / 255]; } this._tc[t] = r; return r; }
  setAtlasCanvas(cv) { this._actx = cv.getContext('2d', { willReadFrequently: true }); for (let t = 0; t < 64; t++) this.tileCol(t); }
  stepParts(dt, world) {
    for (const p of this.parts) { p.life -= dt; p.vy -= p.grav * dt; p.vx *= 1 - dt * 1.2; p.vz *= 1 - dt * 1.2; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.grav && world && world.solidAt(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) { p.y = Math.floor(p.y) + 1.001; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; } }
    if (this.parts.length && this.parts[0].life <= 0 || this.parts.some((p) => p.life <= 0)) this.parts = this.parts.filter((p) => p.life > 0);
    for (const s of this.stuck) s.t -= dt; this.stuck = this.stuck.filter((s) => s.t > 0);
  }
  drawParts(emis) {
    const v = this.pv, idx = this.pi; let nv = 0, ni = 0; const W = (15 * 16 + 8) / 256;
    const F = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
    for (const p of this.parts) {
      if (p.emis !== emis) continue; const s = p.size * Math.min(1, p.life / (p.max * 0.4)) * 0.5; if (s <= 0.002) continue;
      const x0 = p.x - s, x1 = p.x + s, y0 = p.y - s, y1 = p.y + s, z0 = p.z - s, z1 = p.z + s;
      const Q = [[[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], [[x1, y1, z1], [x0, y1, z1], [x0, y1, z0], [x1, y1, z0]], [[x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1]]];
      for (let f = 0; f < 6; f++) { const n = F[f]; for (const q of Q[f]) { v[nv * 11] = q[0]; v[nv * 11 + 1] = q[1]; v[nv * 11 + 2] = q[2]; v[nv * 11 + 3] = n[0]; v[nv * 11 + 4] = n[1]; v[nv * 11 + 5] = n[2]; v[nv * 11 + 6] = W; v[nv * 11 + 7] = W; v[nv * 11 + 8] = p.col[0]; v[nv * 11 + 9] = p.col[1]; v[nv * 11 + 10] = p.col[2]; nv++; }
        const b = nv - 4; idx[ni++] = b; idx[ni++] = b + 1; idx[ni++] = b + 2; idx[ni++] = b; idx[ni++] = b + 2; idx[ni++] = b + 3; }
    }
    if (!ni) return;
    this.r.model({ emis: emis ? 1 : 0, tint: [0, 0, 0, 0], alpha: 1, uvt: [1, 1, 0, 0] });
    this.r.drawDyn(v, nv, idx, ni, null, this.atlasTex);
  }
  // ---------- nhân vật ----------
  character(p, game, slot, opt = {}) {
    const r = this.r, M = this.M, root = this.A, tmp = this.C;
    const team = p.team, hurt = p.hurtT > 0 ? 0.55 * (p.hurtT / 0.35) : 0;
    const uvt = this.skinSlot(slot, p.skin, team, p.armor || 0, p.tone || 0);
    const ghost = p.eff && p.eff.invis && !p.eff.revealed;
    const alpha = ghost ? (opt.ally ? 0.35 : 0) : 1;
    if (alpha <= 0 && !opt.showHeld) return;
    r.model({ uvt, tint: [1, 0.15, 0.1, hurt], alpha, emis: 0 });
    const sp = Math.hypot(p.vx || 0, p.vz || 0); const amp = clamp(sp / 4.3, 0, 1) * (p.onGround === false ? 0.3 : 1);
    const wph = (p.walkT || 0) * 2.4; const leg = Math.sin(wph) * 0.75 * amp;
    const sneak = p.sneak ? 1 : 0; const by = p.y - sneak * 0.18;
    trs(root, p.x, by, p.z, p.bodyYaw != null ? p.bodyYaw : p.yaw, 0, 0, 1, 1, 1);
    const draw = (mesh, x, y, z, ry, rx, rz) => { trs(tmp, x, y, z, ry, rx, rz, 1, 1, 1); mul(M, root, tmp); r.draw(mesh, M, this.skinTex); };
    // chân
    draw(this.ch.leg, -2 * P, 12 * P, sneak * 0.1, 0, leg - sneak * 0.3, 0);
    draw(this.ch.leg, 2 * P, 12 * P, sneak * 0.1, 0, -leg - sneak * 0.3, 0);
    // thân (nghiêng khi ngồi xổm)
    const lean = sneak * 0.45; trs(tmp, 0, 12 * P, 0, 0, -lean, 0, 1, 1, 1); const body = m4(); mul(body, root, tmp); r.draw(this.ch.body, body, this.skinTex);
    // đầu
    const headY = 12 * P; const hp = clamp(p.pitch || 0, -1.3, 1.3);
    trs(tmp, 0, headY, 0, (p.yaw - (p.bodyYaw != null ? p.bodyYaw : p.yaw)), hp + lean * 0.0, 0, 1, 1, 1); const head = m4(); mul(head, body, tmp);
    r.draw(this.ch.head, head, this.skinTex); r.draw(this.ch.hat, head, this.skinTex);
    // tay
    const it = opt.held;
    const sw = p.swingT > 0 ? Math.sin((1 - p.swingT / 0.25) * Math.PI) : 0;
    let rArm = -leg * 0.8, rArmZ = 0.05, lArm = leg * 0.8, lArmZ = -0.05, rArmY = 0;
    if (it && it.kind !== 'res') rArm = 0.25 - leg * 0.3;
    if (sw) { rArm = 0.6 + sw * 1.4; rArmZ = 0.3 * sw; rArmY = -0.4 * sw; }
    if (it && (it.kind === 'bow') && p.draw > 0) { rArm = 1.5 + hp; lArm = 1.5 + hp; rArmY = -0.3; lArmZ = 0.2; }
    if (it && it.kind === 'xbow') { rArm = 1.3 + hp * 0.8; lArm = 1.4 + hp * 0.8; rArmY = -0.25; lArmZ = 0.25; }
    if (p.shieldUp) { lArm = 1.2; lArmZ = 0.3; }
    const arm = m4(), larm = m4();
    trs(tmp, 6 * P, 22 * P - 12 * P, 0, rArmY, rArm, rArmZ, 1, 1, 1); mul(arm, body, tmp); r.draw(this.ch.arm, arm, this.skinTex);
    trs(tmp, -6 * P, 22 * P - 12 * P, 0, 0, lArm, lArmZ, 1, 1, 1); mul(larm, body, tmp); r.draw(this.ch.arm, larm, this.skinTex);
    // vật cầm tay
    if (it && it.id !== 'fist') {
      r.model({ uvt: [1, 1, 0, 0], tint: [1, 0.15, 0.1, hurt * 0.5], alpha: ghost ? 0.25 : 1 });
      this.heldModel(it, p, arm, larm);
    }
    if (p.armor >= 0 && opt.shieldOff) { /* */ }
  }
  heldModel(it, p, arm, larm) {
    const r = this.r, M = this.M, tmp = this.C, t2 = this.R;
    if (it.kind === 'shield') {
      trs(tmp, 0, -8 * P, -2.2 * P, Math.PI / 2 - (p.shieldUp ? 1.45 : 0), 0, 0, 0.75, 0.75, 0.75); mul(M, p.shieldUp ? larm : arm, tmp); r.draw(this.sprite('shield', p.team), M, this.atlasTex); return;
    }
    if (it.kind === 'block' || it.kind === 'tnt' || it.kind === 'trap') {
      const b = it.kind === 'tnt' ? null : it.block === 'team' ? woolOf(p.team) : it.block;
      trs(tmp, 0, -10 * P, -2 * P, 0.6, 0.3, 0, 0.28, 0.28, 0.28); mul(M, arm, tmp); r.draw(b == null ? this.tnt : this.block(b), M, this.atlasTex); return;
    }
    const big = it.kind === 'melee' || it.kind === 'pick' || it.kind === 'axe' || it.kind === 'bow' || it.kind === 'xbow' || it.kind === 'wand' || it.kind === 'hook';
    const s = big ? (it.id === 'spear' ? 1.25 : 0.85) : 0.45;
    // tay cầm ở góc dưới-trái của hình → đặt vào lòng bàn tay; lưỡi chĩa về phía trước
    trs(tmp, 0, -10 * P, -0.5 * P, Math.PI / 2, it.kind === 'bow' ? 0 : -1.15, it.kind === 'bow' ? 0.3 : 0, 1, 1, 1);
    trs(t2, 0.32 * s, 0.3 * s, 0, 0, 0, 0, s, s, s);
    const a = m4(); mul(a, arm, tmp); mul(M, a, t2);
    r.draw(this.sprite(it.id, p.team), M, this.atlasTex);
  }
  // ---------- tay góc nhìn thứ nhất (toạ độ máy ảnh) ----------
  firstPerson(p, game, it, t, aspect, slot, bob) {
    const r = this.r; const Pm = m4(); persp(Pm, 1.2, aspect, 0.03, 10);
    r.beginModels(Pm, [0, 0, 0]);
    r.model({ tint: [1, 0.15, 0.1, p.hurtT > 0 ? 0.3 : 0], alpha: 1, emis: 0 });
    const sw = p.swingT > 0 ? Math.sin((1 - p.swingT / 0.25) * Math.PI) : 0, sw2 = p.swingT > 0 ? (1 - p.swingT / 0.25) : 0;
    const bx = Math.sin(bob * 2) * 0.03, byy = -Math.abs(Math.cos(bob * 2)) * 0.03;
    const M = this.M, tmp = this.C, t2 = this.R;
    const dip = p.equipT > 0 ? p.equipT * 1.6 : 0;
    // cánh tay
    const uvt = this.skinSlot(slot, p.skin, p.team, p.armor || 0, p.tone || 0);
    const ax = 0.62 + bx - sw * 0.2, ay = -0.6 + byy - dip + sw * 0.18, az = -0.85 - sw * 0.25;
    if (!it || it.id === 'fist' || it.kind === 'block' || it.kind === 'potion' || it.kind === 'throw' || it.kind === 'tnt' || it.kind === 'trap') {
      r.model({ uvt }); trs(M, ax + 0.05, ay - 0.1, az + 0.2, 0.15 + sw * 0.4, 1.3 - sw * 0.6, -0.25, 1.6, 1.6, 1.6); r.draw(this.ch.arm, M, this.skinTex);
    }
    r.model({ uvt: [1, 1, 0, 0] });
    if (!it || it.id === 'fist') return;
    const draw = p.draw || 0;
    if (it.kind === 'block' || it.kind === 'tnt' || it.kind === 'trap') {
      const b = it.kind === 'tnt' ? null : it.block === 'team' ? woolOf(p.team) : it.block;
      trs(M, ax - 0.02, ay + 0.1, az - 0.15, 0.75 + sw * 0.3, 0.2 - sw * 0.5, 0, 0.3, 0.3, 0.3); r.draw(b == null ? this.tnt : this.block(b), M, this.atlasTex); return;
    }
    if (it.kind === 'shield') { const up = p.shieldUp ? 1 : 0; trs(M, 0.45 - up * 0.35 + bx, -0.4 - dip + byy + up * 0.1, -0.8, Math.PI / 2 - up * 1.3, 0, 0, 0.75, 0.75, 0.75); r.draw(this.sprite('shield', p.team), M, this.atlasTex); return; }
    if (it.kind === 'bow' || it.kind === 'xbow') {
      const k = it.kind === 'bow' ? draw : 0.6;
      trs(tmp, 0.42 - k * 0.3 + bx, -0.38 - dip + byy + k * 0.08, -1.0 + k * 0.12, it.kind === 'bow' ? 0.25 : 0, 0, it.kind === 'bow' ? -0.78 + k * 0.2 : 0.75, 1, 1, 1);
      trs(t2, 0, 0, 0, it.kind === 'bow' ? 0 : Math.PI / 2 + 0.25, 0, 0, 0.5, 0.5, 0.5); mul(M, tmp, t2);
      r.draw(this.sprite(it.id, p.team), M, this.atlasTex);
      if (it.kind === 'bow' && draw > 0.05) { trs(M, 0.36 - k * 0.28 + bx, -0.34 - dip + k * 0.08, -0.9 + k * 0.22, Math.PI / 2 + 0.2, 0, -0.78, 0.5, 0.5, 0.5); r.draw(this.sprite('arrow'), M, this.atlasTex); }
      return;
    }
    const tool = it.kind === 'melee' || it.kind === 'pick' || it.kind === 'axe' || it.kind === 'wand' || it.kind === 'hook';
    const s = tool ? (it.id === 'spear' ? 0.62 : 0.46) : 0.32;
    // cầm chéo: lưỡi hướng lên-trái; vung chém xuống trước mặt
    const px = 0.56 + bx - sw * 0.26, py = -0.56 + byy - dip + (tool ? 0 : 0.08) + sw * 0.12, pz = -1.0 - sw * 0.22;
    trs(tmp, px, py, pz, Math.PI - 0.75 + sw * 0.6, (tool ? 0.18 : 0.05) - sw * 1.0, (tool ? -0.35 : 0) + sw * 0.35, 1, 1, 1);
    trs(t2, 0.34 * s, 0.34 * s, 0, 0, 0, 0, s, s, s); mul(M, tmp, t2);
    r.draw(this.sprite(it.id, p.team), M, this.atlasTex);
  }
}
