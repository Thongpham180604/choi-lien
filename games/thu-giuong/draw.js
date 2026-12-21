// Thủ Giường – dựng cảnh: nhân vật khối, vật phẩm, giường, đạn, hạt, tay cầm góc nhìn thứ nhất
import { buildCharacter, buildSprite, buildBlock, buildCrack, buildBed, buildGem, buildUnit, buildShadow, buildOutline, buildItem, PX } from './models.js';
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
    this.vms = new Map(); this.itm = new Map(); this.Pm = m4(); this.W = m4(); this.SG = m4(); this.body = m4(); this.head = m4(); this.arm = m4(); this.larm = m4();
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
  // ---------- trạng thái hoạt ảnh tay cầm (theo thời gian vẽ → mượt, không giật theo nhịp mô phỏng) ----------
  // key: khoá ổn định (người góc nhìn thứ nhất / ô thực thể). Phát hiện cú vung qua p.swingN, uống qua p.useCd, đổi đồ qua id.
  anim(key, p, it, t) {
    let st = this.vms.get(key);
    const id = it ? it.id : 'fist';
    if (!st) { st = { t, id, prevId: null, eq0: -9, swN: p.swingN || 0, sw0: -9, swK: 'slash', swD: 0.3, hurt0: -9, hurtP: 0, useCd: p.useCd || 0, dr0: -9, drIt: null, ds: 0, yaw: p.yaw, pitch: p.pitch || 0, sx: 0, sy: 0, spd: 0, sk: 0, vyS: 0, land: 0, gnd: true, vy: 0, kick: 0, pvx: p.vx || 0, pvz: p.vz || 0, pose: null, side: 1, sneakS: 0, shS: 0 }; this.vms.set(key, st); }
    const dt = clamp(t - st.t, 0, 0.1); st.t = t; st.dt = dt;
    // đổi vật phẩm → hạ xuống rồi nâng lên
    if (id !== st.id) { if (!(t - st.dr0 < 0.75 && st.drIt)) { st.prevId = st.id; st.prevIt = st.it; st.eq0 = t; } st.id = id; }
    st.it = it;
    // cú vung mới
    const n = p.swingN || 0;
    if (n !== st.swN) {
      st.swN = n; const k = it ? (it.anim || it.kind) : 'melee'; // [arsenal] it.anim
      if (p.mine) { st.swK = 'mine'; st.swD = 0.25; }
      else if (k === 'block' || k === 'tnt' || k === 'trap' || k === 'place') { st.swK = 'place'; st.swD = 0.2; }
      else if (k === 'throw' || k === 'wand' || k === 'hook') { st.swK = 'throw'; st.swD = 0.34; }
      else if (k === 'mine') { st.swK = 'mine'; st.swD = 0.2; } // [arsenal]
      else if (k === 'bow' || k === 'xbow') { st.swK = 'shoot'; st.swD = k === 'xbow' ? 0.36 : 0.22; }
      else { const cd = it && it.cd ? it.cd : 0.35; st.swK = cd >= 0.8 ? 'heavy' : 'slash'; st.swD = clamp(cd * 0.74, 0.24, 0.66); st.side = -st.side; }
      // vung liên tiếp khi đang về tư thế: bỏ qua pha lấy đà để không giật
      const f = (t - st.sw0) / st.swD; st.sw0 = (f > 0 && f < 1 && st.swK !== 'mine') ? t - st.swD * 0.08 : t;
    }
    // uống / ăn
    const uc = p.useCd || 0; if (it && it.kind === 'potion' && uc > st.useCd + 0.3) { st.dr0 = t; st.drIt = it; } st.useCd = uc;
    // bị đánh
    const hu = p.hurtT || 0; if (hu > st.hurtP + 0.1) { st.hurt0 = t; st.hside = Math.random() < 0.5 ? -1 : 1; } st.hurtP = hu;
    // dây cung (làm mượt giá trị mô phỏng 60 Hz)
    const dTarget = it && it.kind === 'bow' ? (p.draw || 0) : 0; st.ds += (dTarget - st.ds) * (dTarget < st.ds ? 1 : Math.min(1, dt * 22));
    st.shS += ((p.shieldUp ? 1 : 0) - st.shS) * Math.min(1, dt * 16);
    return st;
  }
  swingPhase(st, t) { const f = (t - st.sw0) / st.swD; return f >= 0 && f < 1 ? f : -1; }
  // mô hình vật phẩm khối voxel (có lưu đệm)
  item(id, team = 0) { const it = ITEMS[id]; const k = id + ':' + (it && it.sprite === 'shield' ? team : 0); let m = this.itm.get(k); if (!m) { m = this.r.mesh(buildItem(id, team)); this.itm.set(k, m); } return m; }
  heldMesh(it, team) {
    if (it.kind === 'block' || it.kind === 'tnt') { const b = it.kind === 'tnt' ? null : it.block === 'team' ? woolOf(team) : it.block; return { mesh: b == null ? this.tnt : this.block(b), cube: true }; }
    return { mesh: this.item(it.id, team), cube: false };
  }
  // dây (cung/móc) – hộp mảnh giữa 2 điểm trong khung m
  seg(m, a, b, w, col) {
    const M = this.SG; cp(M, m); const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz) || 1e-4;
    tr(M, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); const yv = [dx / L, dy / L, dz / L]; const xv = Math.abs(yv[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
    bas(M, xv, yv); M[0] *= w; M[1] *= w; M[2] *= w; M[4] *= L; M[5] *= L; M[6] *= L; M[8] *= w; M[9] *= w; M[10] *= w;
    this.r.model({ tint: [col[0], col[1], col[2], 1] }); this.r.draw(this.unit, M, this.atlasTex);
  }
  // ---------- nhân vật ----------
  character(p, game, slot, opt = {}) {
    const r = this.r, M = this.M, root = this.A, tmp = this.C, t = r.time;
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
    const lean = sneak * 0.45; trs(tmp, 0, 12 * P, 0, 0, -lean, 0, 1, 1, 1); const body = this.body; mul(body, root, tmp); r.draw(this.ch.body, body, this.skinTex);
    // đầu
    const headY = 12 * P; const hp = clamp(p.pitch || 0, -1.3, 1.3);
    trs(tmp, 0, headY, 0, (p.yaw - (p.bodyYaw != null ? p.bodyYaw : p.yaw)), hp, 0, 1, 1, 1); const head = this.head; mul(head, body, tmp);
    r.draw(this.ch.head, head, this.skinTex); r.draw(this.ch.hat, head, this.skinTex);
    // tay – hoạt ảnh vung theo thời gian vẽ
    const it = opt.held; const st = it ? this.anim('tp' + slot, p, it, t) : null;
    let rArm = -leg * 0.8, rArmZ = 0.05, lArm = leg * 0.8, lArmZ = -0.05, rArmY = 0;
    const hk = it ? holdKind(it) : 'fist';
    if (it && it.kind !== 'res') rArm = 0.32 - leg * 0.3;
    const f = st ? this.swingPhase(st, t) : -1;
    if (f >= 0) {
      if (st.swK === 'slash' || st.swK === 'heavy') { const w = st.swK === 'heavy' ? 0.32 : 0.16; const up = f < w ? sm(f / w) : f < 0.5 ? 1 - eo((f - w) / (0.5 - w)) : 0; const sk = f < w ? 0 : f < 0.5 ? eo((f - w) / (0.5 - w)) : 1 - eio((f - 0.5) / 0.5); rArm += 1.9 * up + 0.75 * sk; rArmY = 0.6 * sk; rArmZ = 0.05 + 0.3 * sk; }
      else if (st.swK === 'mine') { const a = Math.sin(f * Math.PI); rArm += 0.6 + 0.6 * a; rArmY = 0.25 * a; }
      else if (st.swK === 'place') { const a = f < 0.35 ? eo(f / 0.35) : 1 - eio((f - 0.35) / 0.65); rArm += 1.0 * a; }
      else if (st.swK === 'throw') { const a = f < 0.3 ? -sm(f / 0.3) : -1 + 2.2 * eo((f - 0.3) / 0.7) * (1 - (f - 0.3) / 0.7 * 0.55); rArm += 1.2 + a * 1.1; }
    } else if (!it && p.swingT > 0) { const sw = Math.sin((1 - p.swingT / 0.25) * Math.PI); rArm = 0.6 + sw * 1.4; rArmZ = 0.3 * sw; rArmY = -0.4 * sw; }
    const dr = st && t - st.dr0 < 0.75 ? Math.sin(clamp((t - st.dr0) / 0.75, 0, 1) * Math.PI) : 0;
    if (dr) { rArm = 0.3 + 1.9 * Math.min(1, dr * 1.6); rArmY = 0.55 * dr; rArmZ = 0.1; }
    if (hk === 'bow' && st && st.ds > 0.02) { const k = st.ds; rArm = 1.5 + hp; lArm = 1.35 + hp; rArmY = 0.32; lArmZ = 0.25 + 0.15 * k; }
    if (hk === 'xbow') { rArm = 1.35 + hp * 0.8; lArm = 1.4 + hp * 0.8; rArmY = 0.28; lArmZ = 0.3; }
    if (hk === 'shield') { const u = st ? st.shS : 0; lArm = lerp(0.35 + leg * 0.3, 1.25 + hp * 0.5, u); lArmZ = lerp(-0.08, 0.32, u); }
    const arm = this.arm, larm = this.larm;
    trs(tmp, 6 * P, 22 * P - 12 * P, 0, rArmY, rArm, rArmZ, 1, 1, 1); mul(arm, body, tmp); r.draw(this.ch.arm, arm, this.skinTex);
    trs(tmp, -6 * P, 22 * P - 12 * P, 0, 0, lArm, lArmZ, 1, 1, 1); mul(larm, body, tmp); r.draw(this.ch.arm, larm, this.skinTex);
    // vật cầm tay
    if (it && it.id !== 'fist') {
      r.model({ uvt: [1, 1, 0, 0], tint: [1, 0.15, 0.1, hurt * 0.5], alpha: ghost ? 0.25 : 1 });
      const showIt = dr && st.drIt ? st.drIt : it;
      this.heldModel(showIt, p, arm, larm, st, hk);
    }
  }
  // vật trong tay nhân vật (góc nhìn thứ ba): khung nắm = đầu cánh tay
  heldModel(it, p, arm, larm, st, hk) {
    const r = this.r, M = this.M; const team = p.team; hk = hk || holdKind(it);
    if (hk === 'shield') {
      cp(M, larm); tr(M, -2.6 * P, -6.5 * P, 0); const u = st ? st.shS : (p.shieldUp ? 1 : 0);
      const up = [[-1, 0, 0], [0, 0, -1]], dn = [[0, 0, 1], [0, 1, 0]];
      bas(M, nrm(mixv(dn[0], up[0], u)), nrm(mixv(dn[1], up[1], u))); sc(M, 0.82);
      r.draw(this.item('shield', team), M, this.atlasTex); return;
    }
    cp(M, arm); tr(M, 0, -9.6 * P, 0);
    if (hk === 'block') { const h = this.heldMesh(it, team); tr(M, 0, -0.5 * P, -2.2 * P); ry(M, 0.6); rx(M, 0.25); sc(M, 0.3); r.draw(h.mesh, M, this.atlasTex); return; }
    if (hk === 'small') { tr(M, 0, -1 * P, -2.2 * P); rx(M, -0.25); sc(M, 0.62); tr(M, 0, 2.5 * P, 0); r.draw(this.item(it.id, team), M, this.atlasTex); return; }
    if (hk === 'bow') {
      const k = st ? st.ds : 0;
      if (k > 0.02) bas(M, [0, 1, 0], [0, 0, -1]); else bas(M, [0, 0.35, 0.94], [0, 0.94, -0.35]);
      sc(M, 0.78); r.draw(this.item(it.id, team), M, this.atlasTex);
      this.bowString(M, k, true); return;
    }
    if (hk === 'xbow') { bas(M, [1, 0, 0], [0, -1, 0]); tr(M, 0, 3 * P, 0); sc(M, 0.78); r.draw(this.item(it.id, team), M, this.atlasTex); return; }
    // lưỡi/dụng cụ: mũi hướng trước, mép lưỡi hướng xuống, hơi ngóc lên
    bas(M, [0, -1, 0], [0, 0, -1]); rz(M, 0.5); sc(M, it.id === 'spear' ? 0.8 : 0.74);
    r.draw(this.item(it.id, team), M, this.atlasTex);
  }
  // dây cung + mũi tên lắp sẵn, trong khung cung (đơn vị voxel = P)
  bowString(B, k, arrow) {
    const nx = (4 + k * 7.5) * P, tip = 11.6 * P, ex = 4.2 * P, z = -0.5 * P;
    this.seg(B, [ex, tip, z], [nx, 0, z], 0.32 * P, [0.93, 0.93, 0.9]); this.seg(B, [ex, -tip, z], [nx, 0, z], 0.32 * P, [0.93, 0.93, 0.9]);
    this.r.model({ tint: [0, 0, 0, 0] });
    if (arrow && k > 0.02) { const M = this.R; cp(M, B); tr(M, nx, 0, z); rz(M, Math.PI / 2); tr(M, 0, 9.3 * P, 0); this.r.draw(this.item('arrow'), M, this.atlasTex); }
  }
  // ---------- tay góc nhìn thứ nhất ----------
  // Phép chiếu riêng (FOV cố định, mặt phẳng gần 1 cm, đã xoá độ sâu) → không xuyên tường, kích thước ổn định trên mọi tỉ lệ màn hình.
  firstPerson(p, game, it, t, aspect, slot, bob) {
    const r = this.r, gl = r.gl; const st = this.anim('fp' + slot, p, it, t); const dt = st.dt;
    const fovy = 1.0; persp(this.Pm, fovy, aspect, 0.01, 20);
    r.beginModels(this.Pm, [0, 0, 0]);
    if (r.PM.u.uL) gl.uniform3f(r.PM.u.uL, -0.32, 0.78, 0.54); // ánh sáng cố định theo máy ảnh
    const hurtT = p.hurtT > 0 ? 0.3 * p.hurtT / 0.35 : 0;
    r.model({ tint: [1, 0.15, 0.1, hurtT], alpha: 1, emis: 0 });
    const hH = Math.tan(fovy / 2), hW = hH * aspect; const u = Math.min(hH, hW / 1.3); // u = đơn vị bố cục (theo cạnh ngắn hiệu dụng)
    // ---- trạng thái chuyển động ----
    const sp = Math.hypot(p.vx || 0, p.vz || 0), onG = p.onGround !== false;
    st.spd += ((onG ? clamp(sp / 4.3, 0, 1.3) : 0) - st.spd) * Math.min(1, dt * 8);
    st.sk += ((p.sprint && sp > 2 ? 1 : 0) - st.sk) * Math.min(1, dt * 7);
    st.sneakS += ((p.sneak ? 1 : 0) - st.sneakS) * Math.min(1, dt * 10);
    const dyaw = angDiff(st.yaw, p.yaw), dpit = (p.pitch || 0) - st.pitch; st.yaw = p.yaw; st.pitch = p.pitch || 0;
    if (dt > 0) { const tx = clamp(dyaw / dt * 0.018, -0.14, 0.14), ty = clamp(-dpit / dt * 0.018, -0.12, 0.12); st.sx += (tx - st.sx) * Math.min(1, dt * 9); st.sy += (ty - st.sy) * Math.min(1, dt * 9); }
    if (onG && !st.gnd && st.vy < -3) st.land = Math.min(1, -st.vy / 16); st.gnd = onG; st.vy = p.vy || 0; st.land *= Math.exp(-dt * 7);
    st.vyS += (clamp(-(p.vy || 0) * 0.005, -0.05, 0.06) - st.vyS) * Math.min(1, dt * 8);
    const dvx = (p.vx || 0) - st.pvx, dvz = (p.vz || 0) - st.pvz; st.pvx = p.vx || 0; st.pvz = p.vz || 0; if (Math.hypot(dvx, dvz) > 3.2) st.kick = 1; st.kick *= Math.exp(-dt * 6);
    // ---- vật phẩm hiển thị (đổi đồ: nửa đầu hạ đồ cũ, nửa sau nâng đồ mới) ----
    const eqF = (t - st.eq0) / 0.3; let showIt = it, lower = 0;
    if (eqF >= 0 && eqF < 1) { if (eqF < 0.5) { lower = eio(eqF / 0.5); if (st.prevId) showIt = st.prevIt || ITEMS[st.prevId]; } else lower = 1 - eo((eqF - 0.5) / 0.5); }
    const drF = (t - st.dr0) / 0.75; const drinking = drF >= 0 && drF < 1 && st.drIt; if (drinking) { showIt = st.drIt; lower = 0; }
    const hk = showIt ? holdKind(showIt) : 'fist';
    const PO = POSE[hk];
    // ---- tư thế mục tiêu ----
    let x = hW - PO.ax * u, y = -hH + (PO.ay + (TOUCH ? 0.08 : 0)) * u, z = -PO.d; // điểm nắm (toạ độ máy ảnh, độ sâu d)
    x *= PO.d; y *= PO.d;
    let ax = 0, ay = 0, az = 0; // góc quay khung cổ tay
    const U = u * PO.d; const x0 = x, y0 = y, z0 = z;
    // thở + nhún bước + chạy nhanh + ngồi
    y += Math.sin(t * 1.7) * 0.006 * U; az += Math.sin(t * 0.85) * 0.012;
    const bA = st.spd * (1 + st.sk * 0.6);
    x += Math.sin(bob) * 0.045 * U * bA; y += (-Math.abs(Math.cos(bob)) * 0.05 + 0.025) * U * bA; az += Math.sin(bob) * 0.03 * bA;
    x += 0.05 * U * st.sk; y -= 0.07 * U * st.sk; az -= 0.2 * st.sk; ax -= 0.12 * st.sk;
    y -= 0.05 * U * st.sneakS;
    // quán tính khi xoay máy ảnh + rơi/nhảy/tiếp đất
    x += st.sx * U; y += st.sy * U + st.vyS * U - st.land * 0.16 * U; az += st.sx * 0.9; ax += st.sy * 0.6;
    // bị đánh / bị hất
    const hf = (t - st.hurt0) / 0.38; if (hf >= 0 && hf < 1) { const k = Math.sin(hf * Math.PI) * (1 - hf); y -= 0.1 * U * k; x += 0.05 * U * k * st.hside; az += 0.22 * k * st.hside; ax += 0.15 * k; }
    y -= st.kick * 0.06 * U; ax += st.kick * 0.12;
    // đổi đồ
    y -= lower * 0.85 * U; ax += lower * 0.5;
    // vung / đào / đặt / ném / bắn
    const f = this.swingPhase(st, t);
    if (f >= 0 && !drinking) {
      const K = st.swK;
      if (K === 'slash' || K === 'heavy') {
        const hv = K === 'heavy', w = hv ? 0.3 : 0.14, wa = hv ? 0.6 : 0.32;
        const a = f < w ? -wa * sm(f / w) : f < 0.5 ? -wa + (1 + wa) * eo((f - w) / (0.5 - w)) : 1 - eio((f - 0.5) / 0.5);
        const ap = Math.max(a, 0);
        x -= 0.46 * U * ap + 0.06 * U * Math.min(a, 0); y += 0.1 * U * Math.sin(Math.PI * f) - 0.1 * U * ap - 0.1 * U * Math.min(a, 0); z -= 0.24 * ap;
        az += 0.85 * a; ax -= 1.3 * a; ay += 0.4 * a;
        if (hk === 'fist') { x += 0.18 * U * ap; z -= 0.12 * ap; ax += 0.6 * a; az -= 0.6 * a; }
      } else if (K === 'mine') {
        const a = Math.sin(f * Math.PI); x -= 0.12 * U * a; y -= 0.1 * U * a; z -= 0.08 * a; ax -= 0.85 * a; az += 0.25 * a;
      } else if (K === 'place') {
        const a = f < 0.35 ? eo(f / 0.35) : 1 - eio((f - 0.35) / 0.65); x -= 0.12 * U * a; y += 0.05 * U * a; z -= 0.22 * a; ax -= 0.4 * a;
      } else if (K === 'throw') {
        const a = f < 0.28 ? -sm(f / 0.28) : -1 + 2 * eo((f - 0.28) / 0.4) - (f > 0.68 ? eio((f - 0.68) / 0.32) : 0);
        y += 0.06 * U * -Math.min(a, 0) + 0.04 * U * Math.max(a, 0); z += 0.08 * -Math.min(a, 0) - 0.25 * Math.max(a, 0); ax += 0.5 * -Math.min(a, 0) - 0.7 * Math.max(a, 0); x -= 0.1 * U * Math.max(a, 0);
      } else if (K === 'shoot') {
        const a = (1 - f) * (1 - f); z += 0.1 * a; ax += (hk === 'xbow' ? 0.35 : 0.12) * a; y += 0.02 * U * a;
      }
    }
    // cung: kéo dây → đưa vào giữa, run khi căng hết
    let k = 0;
    if (hk === 'bow') { k = st.ds; x -= 0.66 * U * k; y += 0.12 * U * k; z -= 0.25 * k; if (k > 0.97) { x += Math.sin(t * 47) * 0.004 * U; y += Math.cos(t * 39) * 0.004 * U; } }
    // uống / ăn: đưa lên miệng, lắc nhẹ
    if (drinking) { const g = drF < 0.22 ? eio(drF / 0.22) : drF > 0.82 ? 1 - eio((drF - 0.82) / 0.18) : 1; x -= (x - 0.12 * U) * g; y += 0.32 * U * g; z += 0.1 * g; ax += 0.9 * g + Math.sin(t * 26) * 0.05 * g; az -= 0.35 * g; y += Math.sin(t * 22) * 0.008 * U * g; }
    // ---- làm mượt (khử giật khi các hoạt ảnh chen nhau) ----
    const tgt = [x, y, z, ax, ay, az];
    if (!st.pose || st.poseHk !== hk) st.pose = tgt.slice(); else { const a = 1 - Math.exp(-dt * 42); for (let i = 0; i < 6; i++) st.pose[i] += (tgt[i] - st.pose[i]) * a; }
    st.poseHk = hk; const ps = st.pose;
    // ---- khung cổ tay W ----
    const W = this.W; ident(W); tr(W, ps[0], ps[1], ps[2]); ry(W, ps[4]); rx(W, ps[3]); rz(W, ps[5]); sc(W, U * PO.k);
    // khiên: tay trái riêng
    const uvt = this.skinSlot(slot, p.skin, p.team, p.armor || 0, p.tone || 0);
    if (hk === 'shield') { this.fpShield(p, st, hW, hH, u, uvt); }
    // ---- khung vật phẩm ----
    const I = this.C; cp(I, W); if (PO.ix2 && k > 0) bas(I, mixv(PO.ix, PO.ix2, k), mixv(PO.iy, PO.iy2, k)); else bas(I, PO.ix, PO.iy); if (PO.off) tr(I, PO.off[0] * P, PO.off[1] * P, PO.off[2] * P);
    // ---- cánh tay: vai cố định ngoài mép dưới (theo nhún bước), tay luôn nối vai → nắm tay nên vung không bẻ tay ----
    if (PO.arm) {
      r.model({ uvt });
      const Ls = 20 * P * U * PO.k, ad = PO.arm[1], sA = U * PO.k;
      const SR = [x0 + ad[0] * Ls + (ps[0] - x0) * 0.3, y0 + ad[1] * Ls + (ps[1] - y0) * 0.3, z0 + ad[2] * Ls + (ps[2] - z0) * 0.3];
      if (hk === 'bow' && k > 0.02) {
        // kéo cung: tay trái (từ mép dưới-trái) giữ thân cung, tay phải kéo dây về phía mặt
        const SL = [ps[0] - 0.3 * Ls, ps[1] - 0.6 * Ls, ps[2] + 0.75 * Ls];
        this.fpArm(ps, mixv(SR, SL, Math.min(1, k * 1.6)), [0.86, -0.42, 0.28], sA);
        const nx = (4 + k * 7.5) * P, nk = [I[0] * nx + I[8] * -0.5 * P + I[12], I[1] * nx + I[9] * -0.5 * P + I[13], I[2] * nx + I[10] * -0.5 * P + I[14]];
        this.fpArm(nk, [nk[0] + 0.35 * Ls, nk[1] - 0.5 * Ls, nk[2] + 0.8 * Ls], PO.arm[0], sA * 0.9);
      } else this.fpArm(ps, SR, PO.arm[0], sA);
    }
    r.model({ uvt: [1, 1, 0, 0] });
    if (!showIt || showIt.id === 'fist' || hk === 'shield') return;
    // ---- vật phẩm ----
    const h = this.heldMesh(showIt, p.team);
    if (h.cube) { sc(I, PO.cube); r.draw(h.mesh, I, this.atlasTex); return; }
    const emis = showIt.kind === 'wand' || showIt.id === 'fireball' ? 0.35 : showIt.glow || 0; if (emis) r.model({ emis }); // [arsenal] glow
    r.draw(h.mesh, I, this.atlasTex); if (emis) r.model({ emis: 0 });
    if (hk === 'bow') this.bowString(I, k, this.hasArrow(p, game));
  }
  // cánh tay khối (2 đoạn) từ nắm tay H tới vai S, toạ độ máy ảnh
  fpArm(H, S, xv, scale) {
    const A = this.M; ident(A); tr(A, H[0], H[1], H[2]); bas(A, xv, [S[0] - H[0], S[1] - H[1], S[2] - H[2]]); sc(A, scale); for (let i = 0; i < 3; i++) { A[i] *= 1.22; A[8 + i] *= 1.22; }
    tr(A, 0, 9.4 * P, 0); this.r.draw(this.ch.arm, A, this.skinTex); tr(A, 0, 12 * P, 0); this.r.draw(this.ch.arm, A, this.skinTex);
  }
  hasArrow(p, game) { return !game || !game.count || (game.hasAmmo ? game.hasAmmo(p) : game.count(p, 'arrow') > 0); } // [arsenal]
  fpShield(p, st, hW, hH, u, uvt) {
    const r = this.r, M = this.M; const k = st.shS; const d = 0.9;
    const x = (-hW + lerp(0.5, 1.2, k) * u) * d, y = (-hH + lerp(0.42, 0.85, k) * u) * d, z = -d * lerp(1, 0.9, k);
    ident(M); tr(M, x, y, z); ry(M, lerp(0.55, 0.12, k)); rx(M, lerp(-0.2, 0, k)); rz(M, lerp(-0.12, 0, k)); sc(M, u * d * lerp(0.62, 0.78, k));
    // tay trái phía sau khiên
    const A = this.R; cp(A, M); bas(A, [0.85, 0.4, 0.3], [-0.3, -0.45, 0.85]); tr(A, 0, 7 * P, 0);
    r.model({ uvt }); r.draw(this.ch.arm, A, this.skinTex); r.model({ uvt: [1, 1, 0, 0] });
    r.draw(this.item('shield', p.team), M, this.atlasTex);
  }
}

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
// ---------- tư thế góc nhìn thứ nhất theo loại đồ ----------
// ax/ay: vị trí nắm tính từ góc dưới-phải (đơn vị u), d: độ sâu, k: tỉ lệ, ix/iy: trục X/Y vật phẩm trong khung cổ tay, arm: trục X/Y cánh tay
const ARM = [[0.86, 0.42, -0.28], [0.5, -0.62, 0.62]], ARMF = [[0.82, 0.55, -0.1], [0.5, -0.78, 0.38]];
const POSE = {
  blade: { ax: 0.62, ay: 0.36, d: 1, k: 0.86, ix: [0.78, 0.3, 0.55], iy: [-0.3, 0.78, -0.55], arm: ARM },
  tool: { ax: 0.6, ay: 0.34, d: 1, k: 0.86, ix: [0.55, 0.38, 0.74], iy: [-0.38, 0.82, -0.44], arm: ARM },
  bow: { ax: 0.78, ay: 0.62, d: 1, k: 0.86, ix: [0.82, 0.2, 0.55], iy: [-0.42, 0.88, -0.1], ix2: [0.5, -0.22, 0.84], iy2: [0.4, 0.9, 0.0], arm: ARM },
  xbow: { ax: 0.72, ay: 0.42, d: 1, k: 1, ix: [1, 0, -0.05], iy: [-0.05, 0.06, -1], off: [0, 3, 0], arm: ARM },
  block: { ax: 0.6, ay: 0.36, d: 1, k: 0.86, ix: [0.72, -0.12, 0.68], iy: [0.25, 0.95, -0.12], off: [-1.5, 4.2, -1.5], cube: 8.5 * PX, arm: ARM },
  small: { ax: 0.6, ay: 0.36, d: 1, k: 0.86, ix: [0.9, 0, 0.42], iy: [-0.12, 0.97, 0.15], off: [-0.6, 5.2, -1], arm: ARM },
  fist: { ax: 0.62, ay: 0.5, d: 1, k: 0.86, ix: [1, 0, 0], iy: [0, 1, 0], arm: ARMF },
  shield: { ax: 0.42, ay: 0.12, d: 1, k: 0.86, ix: [1, 0, 0], iy: [0, 1, 0], arm: ARM },
};
function holdKind(it) {
  if (!it || it.id === 'fist') return 'fist';
  if (it.hold) return it.hold; // [arsenal]
  const k = it.kind;
  if (k === 'block' || k === 'tnt') return 'block';
  if (k === 'bow') return 'bow'; if (k === 'xbow') return 'xbow'; if (k === 'shield') return 'shield';
  if (k === 'melee') return it.id === 'baxe' || it.id === 'hammer' ? 'tool' : 'blade';
  if (k === 'wand') return 'blade';
  if (k === 'pick' || k === 'axe' || k === 'shears' || k === 'hook') return 'tool';
  return 'small';
}
// ---------- tiện ích ma trận (nhân phải tại chỗ, không cấp phát) ----------
const sm = (x) => x * x * (3 - 2 * x), eo = (x) => 1 - (1 - x) * (1 - x) * (1 - x), eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
const mixv = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
function angDiff(a, b) { let d = (b - a) % 6.283185307; if (d > Math.PI) d -= 6.283185307; if (d < -Math.PI) d += 6.283185307; return d; }
function cp(o, a) { o.set(a); return o; }
function tr(m, x, y, z) { m[12] += m[0] * x + m[4] * y + m[8] * z; m[13] += m[1] * x + m[5] * y + m[9] * z; m[14] += m[2] * x + m[6] * y + m[10] * z; return m; }
function sc(m, s) { for (let i = 0; i < 3; i++) { m[i] *= s; m[4 + i] *= s; m[8 + i] *= s; } return m; }
function rx(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const y = m[4 + i], z = m[8 + i]; m[4 + i] = c * y + s * z; m[8 + i] = -s * y + c * z; } return m; }
function ry(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = m[i], z = m[8 + i]; m[i] = c * x - s * z; m[8 + i] = s * x + c * z; } return m; }
function rz(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = m[i], y = m[4 + i]; m[i] = c * x + s * y; m[4 + i] = -s * x + c * y; } return m; }
// đổi cơ sở: trục X/Y cục bộ → xv/yv (trong khung hiện tại), Z = X × Y (trực chuẩn hoá)
function bas(m, xv, yv) {
  const Y = nrm(yv); let X = [xv[0], xv[1], xv[2]]; const d = X[0] * Y[0] + X[1] * Y[1] + X[2] * Y[2]; X = nrm([X[0] - Y[0] * d, X[1] - Y[1] * d, X[2] - Y[2] * d]);
  const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
  for (let i = 0; i < 3; i++) { const a = m[i], b = m[4 + i], c = m[8 + i]; m[i] = a * X[0] + b * X[1] + c * X[2]; m[4 + i] = a * Y[0] + b * Y[1] + c * Y[2]; m[8 + i] = a * Z[0] + b * Z[1] + c * Z[2]; }
  return m;
}
