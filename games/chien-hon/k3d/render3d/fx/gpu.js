// Chiến Hồn 3D – các lô vẽ của hiệu ứng. Mỗi lô = MỘT lượt vẽ (instanced), bộ nhớ cấp sẵn, không tạo rác khi đánh.
//   Parts   – hạt mô phỏng trên GPU (vòng đệm: chỉ tải lên lúc sinh hạt; vị trí/cỡ/màu tính trong shader theo thời gian)
//   Sprites – ô sáng hướng máy quay ghi lại mỗi khung (lõi đạn, quầng, chớp)
//   Streaks – đoạn thẳng sáng hướng máy quay (tia sét, vệt đạn, xích, tia tốc độ)
//   Decals  – vệt trên mặt đất theo thời gian GPU (vòng chấn động, vết nứt, cháy xém, vũng máu, sương giá)
//   Inst    – khối 3D dùng chung hình (cầu khí, lưỡi gió, cột sóng, lốc xoáy, mặt đất…), màu/độ trong theo từng bản
//   Ribbons – mọi vệt vũ khí gộp một lưới
import * as T from '../../vendor/three.min.js';

const TAU = Math.PI * 2;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };

// ---------- bảng hình 4×4 (mỗi ô 128 px), vẽ thủ tục một lần ----------
// 0 chấm mềm · 1 tia lửa · 2 khói · 3 vết mực/máu · 4 vòng · 5 tia sao · 6 mảnh đá · 7 lưỡi gió · 8 lưỡi lửa · 9 bông tuyết
// 10 cánh hoa · 11 vỏ đạn · 12 vòng ấn · 13 giọt · 14 làn hồn · 15 nắm đấm
export const CELL = { dot: 0, spark: 1, smoke: 2, blot: 3, ring: 4, star: 5, rock: 6, blade: 7, flame: 8, snow: 9, petal: 10, shell: 11, rune: 12, drop: 13, wisp: 14, fist: 15 };
let ATLAS = null;
export function atlas() {
  if (ATLAS) return ATLAS; const S = 128, c = cv(S * 4), g = c.getContext('2d'); let sd = 7; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const cell = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 4) * S, (i >> 2) * S, S, S); g.clip(); g.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; fn(); g.restore(); };
  const rad = (r, st) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, a] of st) q.addColorStop(o, `rgba(255,255,255,${a})`); g.fillStyle = q; g.fillRect(-S / 2, -S / 2, S, S); };
  cell(0, () => rad(62, [[0, 1], [0.2, 0.75], [0.55, 0.22], [1, 0]]));
  cell(1, () => { g.scale(1, 0.14); rad(62, [[0, 1], [0.35, 0.95], [1, 0]]); });
  cell(2, () => { for (let i = 0; i < 30; i++) { const a = rn() * TAU, r = rn() * 32, x = Math.cos(a) * r, y = Math.sin(a) * r, q = g.createRadialGradient(x, y, 0, x, y, 12 + rn() * 16); q.addColorStop(0, 'rgba(255,255,255,.24)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-64, -64, S, S); } });
  cell(3, () => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 26 + 9 * Math.sin(a * 3 + 1) + 7 * Math.sin(a * 7) + rn() * 6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); for (let i = 0; i < 16; i++) { const a = rn() * TAU, r = 34 + rn() * 24; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 1 + rn() * 5, 0, TAU); g.fill(); } });
  cell(4, () => rad(62, [[0, 0], [0.62, 0], [0.82, 0.85], [0.9, 1], [1, 0]]));
  cell(5, () => { for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 4); g.scale(1, i % 2 ? 0.035 : 0.065); rad(i % 2 ? 42 : 63, [[0, 1], [0.3, 0.8], [1, 0]]); g.restore(); } rad(22, [[0, 1], [1, 0]]); });
  cell(6, () => { g.beginPath(); g.moveTo(-30, 12); g.lineTo(-14, -26); g.lineTo(20, -30); g.lineTo(34, 4); g.lineTo(6, 30); g.closePath(); g.fill(); });
  cell(7, () => { g.beginPath(); g.arc(-20, 0, 56, -1.1, 1.1); g.arc(-52, 0, 72, 0.72, -0.72, true); g.closePath(); g.fill(); });
  cell(8, () => { g.beginPath(); g.moveTo(0, -60); g.bezierCurveTo(20, -26, 34, 8, 26, 30); g.bezierCurveTo(18, 50, -18, 50, -26, 30); g.bezierCurveTo(-34, 8, -16, -20, 0, -60); g.closePath(); const q = g.createRadialGradient(0, 22, 2, 0, 10, 60); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.5, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fill(); });
  cell(9, () => { g.lineWidth = 6; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -50); g.moveTo(0, -28); g.lineTo(-12, -40); g.moveTo(0, -28); g.lineTo(12, -40); g.stroke(); g.restore(); } rad(16, [[0, 1], [1, 0]]); });
  cell(10, () => { g.beginPath(); g.moveTo(0, -46); g.bezierCurveTo(34, -30, 30, 26, 0, 46); g.bezierCurveTo(-30, 26, -34, -30, 0, -46); g.fill(); });
  cell(11, () => { g.fillRect(-12, -30, 24, 60); g.beginPath(); g.arc(0, -30, 12, Math.PI, 0); g.fill(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(2, -36, 8, 70); });
  cell(12, () => { g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 56, 0, TAU); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.stroke(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 44, Math.sin(a) * 44); g.lineTo(Math.cos(a + 2.1) * 44, Math.sin(a + 2.1) * 44); g.stroke(); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.fillRect(Math.cos(a) * 50 - 2, Math.sin(a) * 50 - 2, 4, 4); } });
  cell(13, () => { g.beginPath(); g.moveTo(0, -46); g.bezierCurveTo(18, -12, 26, 10, 24, 22); g.arc(0, 22, 24, 0, Math.PI); g.bezierCurveTo(-26, 10, -18, -12, 0, -46); g.fill(); });
  cell(14, () => { for (let i = 0; i < 6; i++) { g.save(); g.rotate(rn() * TAU); g.scale(1, 0.3); rad(40 + rn() * 20, [[0, 0.4], [1, 0]]); g.restore(); } });
  cell(15, () => { g.beginPath(); g.roundRect ? g.roundRect(-34, -26, 60, 52, 14) : g.rect(-34, -26, 60, 52); g.fill(); g.beginPath(); g.ellipse(26, 6, 12, 16, 0, 0, TAU); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-34 + 15 * (i + 1), -26); g.lineTo(-34 + 15 * (i + 1), 0); g.stroke(); } });
  const t = new T.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; ATLAS = t; return t;
}

const QUAD = () => { const g = new T.InstancedBufferGeometry(); g.index = new T.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); return g; };
const inst = (g, name, n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
const UVC = 'vec2 cellUv(float cell, vec2 p){ return (vec2(mod(cell,4.), 3.-floor(cell/4.)) + p*.48+.5)/4.; }';
// (w36) "cộng sáng mềm" thay cho AdditiveBlending: màu đã nhân alpha (premultiplied) + hệ số che SOFT → chồng nhiều lớp hội tụ về
// màu/SOFT (giữ sắc độ) thay vì bết trắng; màu mỗi mảnh giới hạn theo kênh lớn nhất (không xén từng kênh → không lệch màu).
export const SOFT = 0.8, CAP = 1.7;
const blendOf = (add) => (add ? T.CustomBlending : T.NormalBlending);
const BL = (m, add) => { m.blending = blendOf(add); m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor; if (m.uniforms) { if (!m.uniforms.uAdd) m.uniforms.uAdd = { value: 0 }; m.uniforms.uAdd.value = add ? SOFT : 0; } m.needsUpdate = true; return m; };
const FXO = `uniform float uAdd; vec4 fxo(vec3 c, float a){ if (uAdd > 0.) { vec3 o = max(c, 0.)*a; float m = max(max(o.r, o.g), o.b); o = max(vec3(0.), m - (m - o)*(1. + .9*smoothstep(.25, 1.2, m))); o *= min(1., ${CAP.toFixed(2)}/max(m, 1e-4)); return vec4(o, clamp(a, 0., 1.)*uAdd); } return vec4(c, clamp(a, 0., 1.)); }`;

// ---------- hạt GPU ----------
const PART_V = `uniform float uT; attribute vec4 iA, iB, iC, iD, iE; varying vec2 vU; varying vec4 vC; ${UVC}
void main(){ float age = uT - iA.w, u = age / iB.w; if (u < 0. || u >= 1.) { gl_Position = vec4(2., 2., 2., 1.); vC = vec4(0.); vU = vec2(0.); return; }
 float k = iD.z, e = exp(-k*age), f = k > 1e-3 ? (1.-e)/k : age, g = iD.w; vec3 p = iA.xyz + iB.xyz*f; p.y -= k > 1e-3 ? g*(age - f)/k : .5*g*age*age;
 vec3 v = iB.xyz*e; v.y -= g*f; float fl = iE.w; if (fl < 0.5) p.y = max(p.y, .02);
 float s = mix(iD.x, iD.y, 1.-(1.-u)*(1.-u)); vec4 m = viewMatrix*vec4(p, 1.); vec2 q = position.xy;
 if (iE.y > 0.) { vec3 vv = mat3(viewMatrix)*v; float l = length(vv.xy)+1e-4; vec2 d = vv.xy/l; q = d*q.x*s*(1.+l*iE.y) + vec2(-d.y, d.x)*q.y*s; }
 else { float a = iE.z*age + iA.x*13.7 + iA.z*7.1; float c = cos(a), sn = sin(a); q = mat2(c, sn, -sn, c)*q*s; }
 m.xy += q; vU = cellUv(iE.x, position.xy); float fa = (u < .1 ? .55 + 4.5*u : 1.)*(1.-u*u); vC = vec4(iC.rgb, iC.a*fa); gl_Position = projectionMatrix*m; }`;
const TEX_F = 'uniform sampler2D uTex; varying vec2 vU; varying vec4 vC; ' + FXO + ' void main(){ float a = texture2D(uTex, vU).a*vC.a; if (a < .004) discard; gl_FragColor = fxo(vC.rgb, a); }';
export class Parts {
  constructor(parent, max, add) {
    this.max = max; this.w = 0; this.lo = 1e9; this.hi = -1; this.t = 0; const g = this.g = QUAD();
    this.A = inst(g, 'iA', max, 4); this.B = inst(g, 'iB', max, 4); this.C = inst(g, 'iC', max, 4); this.D = inst(g, 'iD', max, 4); this.E = inst(g, 'iE', max, 4); g.instanceCount = max;
    for (let i = 0; i < max; i++) this.B.array[i * 4 + 3] = 1, this.A.array[i * 4 + 3] = -99; // khởi tạo: đã chết
    this.m = BL(new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTex: { value: atlas() } }, vertexShader: PART_V, fragmentShader: TEX_F, transparent: true, depthWrite: false }), add);
    this.mesh = new T.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 24 : 22; parent.add(this.mesh); this.live = 0; this.add = add; this.uhi = -1; this.mesh.onAfterRender = () => this.sent();
  }
  // x,y,z vị trí · v vận tốc · life · s0→s1 cỡ · màu rgb a · cell · drag · grav · stretch (0 = xoay) · spin · air (1 = không chạm đất)
  spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, cell, drag = 0, grav = 0, stretch = 0, spin = 0, air = 0) {
    const i = this.w % this.max, o = i * 4; this.w++; if (this.w - 1 < this.lo) this.lo = this.w - 1; this.hi = this.w - 1;
    const A = this.A.array, B = this.B.array, C = this.C.array, D = this.D.array, E = this.E.array;
    A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = this.t; B[o] = vx; B[o + 1] = vy; B[o + 2] = vz; B[o + 3] = Math.max(0.02, life);
    C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = a; D[o] = s0; D[o + 1] = s1; D[o + 2] = drag; D[o + 3] = grav; E[o] = cell; E[o + 1] = stretch; E[o + 2] = spin; E[o + 3] = air; this.live = this.t + Math.max(this.live - this.t, life);
  }
  step(gdt) {
    this.t += gdt; this.m.uniforms.uT.value = this.t; this.mesh.visible = this.live > this.t; if (this.hi < 0) return;
    const n = this.hi - this.lo + 1, at = this.at || (this.at = [this.A, this.B, this.C, this.D, this.E]);
    for (const a of at) { a.clearUpdateRanges(); if (n >= this.max) a.addUpdateRange(0, this.max * 4); else { const s = this.lo % this.max, e = this.hi % this.max; if (s <= e) a.addUpdateRange(s * 4, n * 4); else { a.addUpdateRange(s * 4, (this.max - s) * 4); a.addUpdateRange(0, (e + 1) * 4); } } a.needsUpdate = true; }
    this.uhi = this.hi; // giữ dải chờ tới khi thực sự vẽ (nhiều bước mô phỏng / 1 lần vẽ không mất hạt)
  }
  sent() { if (this.uhi < 0) return; if (this.hi <= this.uhi) { this.lo = 1e9; this.hi = -1; } else this.lo = this.uhi + 1; this.uhi = -1; }
  clear() { const A = this.A.array; for (let i = 0; i < this.max; i++) A[i * 4 + 3] = -99; this.lo = 0; this.hi = this.max - 1; this.live = 0; }
  setLook(add) { this.add = add; BL(this.m, add); }
}

// ---------- ô sáng ghi mỗi khung ----------
const SPR_V = `attribute vec4 iP, iC, iD; varying vec2 vU; varying vec4 vC; ${UVC}
void main(){ vec4 m = viewMatrix*vec4(iP.xyz, 1.); vec2 q = position.xy; float s = iP.w;
 if (iD.y > 0.) { vec3 vv = mat3(viewMatrix)*vec3(iD.zw, 0.).xzy; vec2 d = normalize(vv.xy + vec2(1e-5, 0.)); q = d*q.x*s*iD.y + vec2(-d.y, d.x)*q.y*s; } else { float c = cos(iD.z), sn = sin(iD.z); q = mat2(c, sn, -sn, c)*q*s; }
 m.xy += q; vU = cellUv(iD.x, position.xy); vC = iC; gl_Position = projectionMatrix*m; }`;
export class Sprites {
  constructor(parent, max, add) {
    this.max = max; this.n = 0; const g = this.g = QUAD(); this.P = inst(g, 'iP', max, 4); this.C = inst(g, 'iC', max, 4); this.D = inst(g, 'iD', max, 4); g.instanceCount = 0;
    this.m = BL(new T.ShaderMaterial({ uniforms: { uTex: { value: atlas() } }, vertexShader: SPR_V, fragmentShader: TEX_F, transparent: true, depthWrite: false }), add);
    this.mesh = new T.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 25 : 21; parent.add(this.mesh);
  }
  // rot: góc xoay trên màn hình; hoặc stretch > 0 với hướng (dx, dz) trên mặt ngang → kéo dài theo hướng đó
  put(x, y, z, s, r, g, b, a, cell, rot = 0, stretch = 0, dx = 0, dz = 0) {
    if (this.n >= this.max) return; const o = this.n++ * 4, P = this.P.array, C = this.C.array, D = this.D.array;
    P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = s; C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = a; D[o] = cell; D[o + 1] = stretch; if (stretch > 0) { D[o + 2] = dx; D[o + 3] = dz; } else D[o + 2] = rot;
  }
  flush() { const n = this.n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of this.at || (this.at = [this.P, this.C, this.D])) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.n = 0; }
  setLook(add) { BL(this.m, add); }
}

// ---------- đoạn sáng (tia sét, vệt đạn, xích) ----------
const STR_V = `attribute vec4 iA, iB, iC, iD; varying vec2 vU; varying vec4 vC;
void main(){ vec3 P = mix(iA.xyz, iB.xyz, position.x); vec3 d = iB.xyz - iA.xyz; vec3 vw = cameraPosition - P; vec3 s = cross(d, vw); float l = length(s); s = l > 1e-6 ? s/l : vec3(0., 1., 0.);
 float w = mix(iA.w, iB.w, position.x); P += s*position.y*w; vU = vec2(position.x, position.y); vC = iC; vC.a *= mix(1., iD.y, position.x); gl_Position = projectionMatrix*viewMatrix*vec4(P, 1.); }`;
const STR_F = 'varying vec2 vU; varying vec4 vC; ' + FXO + ' void main(){ float y = abs(vU.y), k = pow(1.-y, 1.6); float core = smoothstep(.55, .0, y); gl_FragColor = fxo(vC.rgb*(1.+core*1.4), vC.a*k); }';
export class Streaks {
  constructor(parent, max, add) {
    this.max = max; this.n = 0; const g = this.g = new T.InstancedBufferGeometry(); g.index = new T.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3));
    this.A = inst(g, 'iA', max, 4); this.B = inst(g, 'iB', max, 4); this.C = inst(g, 'iC', max, 4); this.D = inst(g, 'iD', max, 4); g.instanceCount = 0;
    this.m = BL(new T.ShaderMaterial({ uniforms: {}, vertexShader: STR_V, fragmentShader: STR_F, transparent: true, depthWrite: false, side: T.DoubleSide }), add);
    this.mesh = new T.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 25; parent.add(this.mesh);
  }
  // a→b, độ rộng w0→w1, màu, tail = độ trong ở đầu b (0..1)
  put(ax, ay, az, bx, by, bz, w0, w1, r, g, b, a, tail = 1) {
    if (this.n >= this.max) return; const o = this.n++ * 4, A = this.A.array, B = this.B.array, C = this.C.array, D = this.D.array;
    A[o] = ax; A[o + 1] = ay; A[o + 2] = az; A[o + 3] = w0; B[o] = bx; B[o + 1] = by; B[o + 2] = bz; B[o + 3] = w1; C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = a; D[o + 1] = tail;
  }
  flush() { const n = this.n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of this.at || (this.at = [this.A, this.B, this.C, this.D])) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.n = 0; }
  setLook(add) { BL(this.m, add); }
}

// ---------- vệt mặt đất (thời gian GPU) ----------
// kind: 0 vòng chấn động · 1 vết nứt · 2 vòng ấn · 3 vũng (máu/mực) · 4 cháy xém · 5 sương giá · 6 quầng sáng · 7 vòng bụi
const DEC_V = `uniform float uT; attribute vec4 iA, iB, iC, iD; varying vec2 vP; varying vec4 vC; varying vec4 vK;
void main(){ float age = uT - iB.x, u = age/iB.y; if (u < 0. || u >= 1.) { gl_Position = vec4(2., 2., 2., 1.); vC = vec4(0.); return; }
 float k = iB.w, gr = k > .5 && k < 1.5 || k > 2.5 && k < 5.5 ? 1. - pow(1. - min(1., u*9.), 3.) : 1. - pow(1. - u, 3.); float r = mix(iA.z, iA.w, gr);
 float c = cos(iB.z), s = sin(iB.z); vec2 q = mat2(c, s, -s, c)*position.xy*r; vP = position.xy; vC = iC; vK = vec4(u, k, iD.x, r);
 gl_Position = projectionMatrix*viewMatrix*vec4(iA.x + q.x, iD.y, iA.y + q.y, 1.); }`;
const NOISE = 'float h1(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23)))*43758.5); } float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1, 0)), f.x), mix(h1(i+vec2(0, 1)), h1(i+vec2(1, 1)), f.x), f.y); }';
const DEC_F = `varying vec2 vP; varying vec4 vC; varying vec4 vK; ${NOISE} ${FXO}
void main(){ float u = vK.x, k = vK.y, sd = vK.z, r = length(vP), a = atan(vP.y, vP.x), o = 0.; vec3 col = vC.rgb;
 if (k < .5) { float w = .14*(1.-u) + .03; o = smoothstep(w, 0., abs(r - (.92 - w)))*(1.-u)*(.55 + .45*nz(vec2(a*5., sd*9.))); }
 else if (k < 1.5) { float s = nz(vec2(a*3.2 + sd*9., 1.)), cr = abs(fract(a*1.75 + sd + .22*nz(vec2(r*7., sd*5.))) - .5)*2.; o = smoothstep(.10*(1.1 - r), 0., cr)*step(r, .55 + .45*s) + smoothstep(.34, .1, r)*.45; o *= 1. - smoothstep(.65, 1., u); float hot = (1.-smoothstep(0., .25, u))*smoothstep(.5, 0., r); col = mix(col, vec3(2.6, 1.1, .35), hot); }
 else if (k < 2.5) { float ring = smoothstep(.03, 0., abs(r - .93)) + smoothstep(.02, 0., abs(r - .74)) + smoothstep(.02, 0., abs(r - .42)); float seg = step(.4, fract(a*2.5465 + u*2.))*smoothstep(.08, 0., abs(r - .84)); float st = smoothstep(.03, 0., abs(cos(a*3. + u*3.)*.34 + .36 - r))*step(r, .74); o = (ring + seg*.8 + st)*sin(3.14159*min(1., u*1.2))*.9; }
 else if (k < 3.5) { float d = nz(vP*4. + sd*20.), s = .62 + .3*nz(vec2(a*2.5, sd*7.)); o = smoothstep(s, s - .12, r + .18*(d - .5))*(1. - smoothstep(.75, 1., u)); col *= .8 + .4*d; }
 else if (k < 4.5) { float d = nz(vP*3. + sd*11.); o = smoothstep(.95, .2, r + .3*(d - .5))*(1. - smoothstep(.6, 1., u))*.85; }
 else if (k < 5.5) { float d = nz(vP*6. + sd*13.), cr = abs(fract(a*2.2 + d*.6) - .5); o = (smoothstep(.9, .3, r + .25*(d - .5))*.55 + smoothstep(.05, 0., cr)*step(r, .8)*.6)*(1. - smoothstep(.7, 1., u)); }
 else if (k < 6.5) { o = smoothstep(1., 0., r)*(1. - u)*(1.-u); o *= o; }
 else { float d = nz(vec2(a*7., r*3. + sd*5.)); float w = .25*(1.-u) + .06; o = smoothstep(w, 0., abs(r - (.85 - w)))*d*(1. - u); }
 o *= vC.a; if (o < .004) discard; gl_FragColor = fxo(col, clamp(o, 0., 1.)); }`;
export class Decals {
  constructor(parent, max, add) {
    this.max = max; this.w = 0; this.lo = 1e9; this.hi = -1; this.t = 0; this.live = 0; const g = this.g = QUAD();
    this.A = inst(g, 'iA', max, 4); this.B = inst(g, 'iB', max, 4); this.C = inst(g, 'iC', max, 4); this.D = inst(g, 'iD', max, 4); g.instanceCount = max;
    for (let i = 0; i < max; i++) { this.B.array[i * 4] = -99; this.B.array[i * 4 + 1] = 1; }
    this.m = new T.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: DEC_V, fragmentShader: DEC_F, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); BL(this.m, add);
    this.mesh = new T.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; parent.add(this.mesh); this.uhi = -1; this.mesh.onAfterRender = () => this.sent();
  }
  spawn(kind, x, z, r0, r1, life, r, g, b, a, rot, y = 0.015) {
    const i = this.w % this.max, o = i * 4; this.w++; if (this.w - 1 < this.lo) this.lo = this.w - 1; this.hi = this.w - 1;
    const A = this.A.array, B = this.B.array, C = this.C.array, D = this.D.array; A[o] = x; A[o + 1] = z; A[o + 2] = r0; A[o + 3] = r1; B[o] = this.t; B[o + 1] = life; B[o + 2] = rot; B[o + 3] = kind;
    C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = a; D[o] = Math.random(); D[o + 1] = y + (i % 7) * 0.0009; this.live = this.t + Math.max(this.live - this.t, life);
  }
  step(gdt) { this.t += gdt; this.m.uniforms.uT.value = this.t; this.mesh.visible = this.live > this.t; if (this.hi < 0) return; const n = this.hi - this.lo + 1;
    for (const a of this.at || (this.at = [this.A, this.B, this.C, this.D])) { a.clearUpdateRanges(); if (n >= this.max) a.addUpdateRange(0, this.max * 4); else { const s = this.lo % this.max, e = this.hi % this.max; if (s <= e) a.addUpdateRange(s * 4, n * 4); else { a.addUpdateRange(s * 4, (this.max - s) * 4); a.addUpdateRange(0, (e + 1) * 4); } } a.needsUpdate = true; } this.uhi = this.hi; }
  sent() { if (this.uhi < 0) return; if (this.hi <= this.uhi) { this.lo = 1e9; this.hi = -1; } else this.lo = this.uhi + 1; this.uhi = -1; }
  clear() { for (let i = 0; i < this.max; i++) this.B.array[i * 4] = -99; this.lo = 0; this.hi = this.max - 1; this.live = 0; }
  setLook(add) { BL(this.m, add); }
}

// ---------- khối 3D dùng chung hình ----------
// mode (năng lượng, cộng sáng): 0 cầu fresnel · 1 lưỡi gió (sáng mép) · 2 cột sóng (nhiễu chạy dọc) · 3 lốc xoáy (vằn xoắn) · 4 vòng phẳng
//   5 mặt đất (cảnh báo/ấn/vùng) · 6 bóng hồn (fresnel mờ) · 7 khiên lục giác · 8 hào quang lửa
// iX = (alpha, phase, sub-kind, seed)
const EN_V = `attribute vec4 iX; varying vec2 vU; varying vec3 vN, vV, vL; varying vec4 vX; varying vec3 vCol;
void main(){ vU = uv; vX = iX; vL = position; vec4 w = instanceMatrix*vec4(position, 1.); vec4 m = modelViewMatrix*w; vV = -m.xyz; vN = normalize(normalMatrix*mat3(instanceMatrix)*normal);
#ifdef USE_INSTANCING_COLOR
 vCol = instanceColor;
#else
 vCol = vec3(1.);
#endif
 gl_Position = projectionMatrix*m; }`;
const EN_F = `uniform float uT, uInk; uniform float uMode; varying vec2 vU; varying vec3 vN, vV, vL; varying vec4 vX; varying vec3 vCol; ${NOISE} ${FXO}
void main(){ vec3 c = vCol; float al = vX.x, ph = vX.y, sk = vX.z, sd = vX.w, o = 0.; vec3 q = c; float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.); int M = int(uMode + .5);
 if (M == 0) { float n = nz(vU*vec2(12., 6.) + vec2(uT*3. + sd*9., -uT*2.)); o = mix(.10 + fr*1.25, .85, step(.5, sk)) * (.7 + .6*n); q = c*(1. + (1.-fr)*.55*(1. - step(.5, sk))); if (sk > 1.5) { o = fr*1.5 + .03; q = c; } }
 else if (M == 1) { float s = pow(sin(3.14159*vU.x), .8), k = pow(vU.y, 2.4)*s, e = smoothstep(.84, 1., vU.y)*s; float n = nz(vec2(vU.x*8. - ph*6., vU.y*3. + sd)); o = (k*.9*(.7 + .5*n) + e); q = c*k*1.2 + vec3(1.8)*e*.75; q /= max(o, .001); }
 else if (M == 2) { float n = nz(vec2(vU.x*14. - uT*16. + sd*5., vU.y*6.)), n2 = nz(vec2(vU.x*5. - uT*7., vU.y*3. + 4.)); float edge = 1. - fr; o = (.35 + .65*n*n2*1.6)*(.4 + .6*edge) + step(.5, sk)*edge*1.2; q = mix(c, vec3(1.7), step(.5, sk)*edge*.8); o *= smoothstep(0., .04, vU.x)*smoothstep(1., .93, vU.x); }
 else if (M == 3) { float sw = fract(vU.x*3. + vU.y*2.2 - uT*(2.2 + ph) + sd); float st = smoothstep(.0, .25, sw)*smoothstep(.6, .3, sw); float n = nz(vec2(vU.x*9. - uT*5., vU.y*7.)); o = st*(.45 + .7*n)*(.4 + fr)*smoothstep(0., .12, vU.y)*smoothstep(1., .75, vU.y); q = c*(1. + st*.6); }
 else if (M == 4) { float r = vU.y; float n = nz(vec2(vU.x*24. + uT*4., sd*7.)); o = smoothstep(0., .5, r)*smoothstep(1., .6, r)*(.6 + .6*n); q = c*(1. + smoothstep(.55, .8, r)); }
 else if (M == 5) { vec2 p = vL.xz; float r = length(p), a = atan(p.y, p.x);
   if (sk < .5) { float pul = .5 + .5*sin(uT*14.); o = smoothstep(.05, 0., abs(r - .95))*(.7 + .3*pul) + smoothstep(1., .2, r)*.18*(.6 + .4*pul) + smoothstep(.03, 0., abs(r - ph*.95))*.8; }
   else if (sk < 1.5) { float ring = smoothstep(.035, 0., abs(r - .93)) + smoothstep(.025, 0., abs(r - .72)); float seg = step(.45, fract(a*2.5465 + uT*.6))*smoothstep(.07, 0., abs(r - .83)); float st = smoothstep(.03, 0., abs(cos(a*3. - uT*.8)*.33 + .37 - r))*step(r, .72); o = ring + seg*.8 + st*.8; }
   else if (sk < 2.5) { float n = nz(p*3. + vec2(uT*.5, sd*9.)); o = smoothstep(1., .55, r)*(.25 + .5*n) + smoothstep(.05, 0., abs(r - .97))*.6; }
   else { vec2 h = p*5.; vec2 g2 = abs(fract(h) - .5); float hx = smoothstep(.06, 0., min(g2.x, g2.y)); o = hx*smoothstep(1., .6, r)*.6 + smoothstep(.04, 0., abs(r - .96)); }
   o *= step(r, 1.); }
 else if (M == 6) { o = fr*1.15 + .03; float n = nz(vec2(vU.y*10. - uT*3., vU.x*6. + sd*7.)); o *= .6 + .6*n; q = c*(.7 + fr); }
 else if (M == 7) { vec2 a2 = vec2(atan(vL.z, vL.x)*3., vL.y*4.); float h = smoothstep(.42, .5, max(abs(fract(a2.x + uT*.2) - .5), abs(fract(a2.y) - .5))); o = fr*1.3 + h*.28 + ph*1.2*fr; q = c*(1. + ph); }
 else { float y = vU.y, n = nz(vec2(vU.x*9. + sd*3., y*4. - uT*5.)), n2 = nz(vec2(vU.x*21. + 5., y*9. - uT*8.)); float tg = (n*.65 + n2*.35); float f = smoothstep(.42 + y*.4, .62 + y*.4, tg)*smoothstep(0., .08, y)*(1. - smoothstep(.55, 1., y)); o = f*(.12 + fr*1.0); q = mix(c, vec3(1.4, 1.3, 1.15), f*fr*.4); }
 o *= al; if (uInk > .5) { o = clamp(o*1.15, 0., .92); q = q*.6; } if (o < .004) discard; if (uAdd > 0.) { vec4 r = fxo(q, clamp(o, 0., 4.)); r.a = min(r.a, uAdd); gl_FragColor = r; } else gl_FragColor = vec4(q, clamp(o, 0., 1.)); }`;
// khối đặc có ánh sáng (băng, đá, đầu rồng, vỏ đạn…): MeshStandard + phát sáng theo từng bản (iX.x)
function solidMat(look) {
  const m = look.toon ? new T.MeshToonMaterial({ color: 0xffffff }) : new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.15, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iX; varying vec4 vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvX = iX;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vX;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vX.y;');
    if (!look.toon) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vX.z, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(vX.w, 0., 1.);');
  };
  m.customProgramCacheKey = () => 'fxsolid' + (look.toon ? 't' : 's'); return m;
}
const _o = new T.Object3D(), _col = new T.Color();
export class Inst {
  // mode: số (năng lượng) hoặc 'solid'
  constructor(parent, geo, max, mode, look, shared) {
    this.max = max; this.n = 0; this.mode = mode; this.geo = geo; this.parent = parent; this.U = shared;
    this.X = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.X.setUsage(T.DynamicDrawUsage); geo.setAttribute('iX', this.X);
    this.mesh = new T.InstancedMesh(geo, this.material(look), max); this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    this.mesh.renderOrder = mode === 'solid' ? 0 : mode === 5 ? 7 : 23; parent.add(this.mesh);
  }
  material(look) {
    if (this.mode === 'solid') { const m = solidMat(look); return m; }
    const add = !look.toon, m = new T.ShaderMaterial({ uniforms: { uT: this.U.uT, uInk: { value: look.toon ? 1 : 0 }, uMode: { value: this.mode } }, vertexShader: EN_V, fragmentShader: EN_F, transparent: true, depthWrite: false, side: T.DoubleSide }); return BL(m, add);
  }
  setLook(look) { this.mesh.material.dispose(); this.mesh.material = this.material(look); }
  // x,y,z · rx,ry,rz (Euler YXZ… theo Object3D) · sx,sy,sz · màu (r,g,b) · a/phase/sub/seed (năng lượng) hoặc a=_, glow, rough, metal (đặc)
  put(x, y, z, rx, ry, rz, sx, sy, sz, r, g, b, a, ph = 0, sk = 0, sd = 0, q) {
    if (this.n >= this.max) return; const i = this.n++; _o.position.set(x, y, z); if (q) _o.quaternion.copy(q); else _o.rotation.set(rx, ry, rz, 'YZX'); _o.scale.set(sx || 1e-4, sy || 1e-4, sz || 1e-4); _o.updateMatrix(); this.mesh.setMatrixAt(i, _o.matrix);
    _col.setRGB(r, g, b); this.mesh.setColorAt(i, _col); const X = this.X.array, o = i * 4; X[o] = a; X[o + 1] = ph; X[o + 2] = sk; X[o + 3] = sd;
  }
  putM(m4, r, g, b, a, ph = 0, sk = 0, sd = 0) { if (this.n >= this.max) return; const i = this.n++; this.mesh.setMatrixAt(i, m4); _col.setRGB(r, g, b); this.mesh.setColorAt(i, _col); const X = this.X.array, o = i * 4; X[o] = a; X[o + 1] = ph; X[o + 2] = sk; X[o + 3] = sd; }
  flush() { const n = this.n; this.mesh.count = n; this.mesh.visible = n > 0; if (n) { const im = this.mesh.instanceMatrix, ic = this.mesh.instanceColor; im.clearUpdateRanges(); im.addUpdateRange(0, n * 16); im.needsUpdate = true; ic.clearUpdateRanges(); ic.addUpdateRange(0, n * 3); ic.needsUpdate = true; this.X.clearUpdateRanges(); this.X.addUpdateRange(0, n * 4); this.X.needsUpdate = true; } this.n = 0; }
}

// ---------- vệt vũ khí: mọi vệt gộp một lưới ----------
const RN = 64; // điểm mỗi vệt
const RIB_V = 'attribute vec3 aC; attribute vec2 aU; varying vec3 vC; varying vec2 vU; void main(){ vC = aC; vU = aU; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }';
const RIB_F = `uniform float uInk; varying vec3 vC; varying vec2 vU; ${NOISE} ${FXO}
void main(){ float a = 1. - vU.x, e = vU.y; if (a <= 0.) discard;
 if (uInk > .5) { float d = nz(vec2(vU.x*9., e*26.)); float k = smoothstep(.12, .55, a*(.35 + e*.9) - (1. - d)*.52*(1. - e*.35)); if (k < .01) discard; gl_FragColor = vec4(vC*(.7 + .5*d), k*.92); return; }
 float n = nz(vec2(vU.x*18., e*5.)); float k = a*a*(pow(e, 2.2)*.95 + .08)*(.75 + .45*n); float ed = smoothstep(.80, 1., e)*a; vec3 q = vC*(k*1.3) + vec3(1.)*ed*a*1.1 + vC*ed*1.8; float m = max(max(q.r, q.g), q.b); if (m < .004) discard; vec4 r = fxo(q/max(m, 1e-4), m); gl_FragColor = r; }`;
export class Ribbons {
  constructor(parent, slots, look) {
    this.slots = slots; const nv = slots * RN * 2, g = this.g = new T.BufferGeometry(); this.P = new T.BufferAttribute(new Float32Array(nv * 3), 3); this.C = new T.BufferAttribute(new Float32Array(nv * 3), 3); this.U = new T.BufferAttribute(new Float32Array(nv * 2), 2);
    for (const a of [this.P, this.C, this.U]) a.setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.P); g.setAttribute('aC', this.C); g.setAttribute('aU', this.U);
    const I = []; for (let s = 0; s < slots; s++) for (let i = 0; i < RN - 1; i++) { const b = (s * RN + i) * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } g.setIndex(I);
    this.m = new T.ShaderMaterial({ uniforms: { uInk: { value: 0 }, uAdd: { value: SOFT } }, vertexShader: RIB_V, fragmentShader: RIB_F, transparent: true, depthWrite: false, side: T.DoubleSide });
    this.mesh = new T.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; parent.add(this.mesh); this.setLook(look); this.used = 0;
    this.T = Array.from({ length: slots }, () => ({ pts: [], key: null, seen: -1, c: [1, 1, 1], life: 0.13, w: 1 }));
  }
  setLook(look) { this.m.uniforms.uInk.value = look.toon ? 1 : 0; BL(this.m, !look.toon); }
  slot(key, frame) { let f = null; for (const t of this.T) { if (t.key === key) { t.seen = frame; return t; } if (!f && (t.key === null || (frame - t.seen > 30 && !t.pts.length))) f = t; } if (!f) return null; f.key = key; f.seen = frame; f.pts.length = 0; f.w0 = undefined; return f; }
  // tip/base: Vector3 thế giới; c: tâm xoay (cổ) để chèn điểm theo cung khi vung quá nhanh
  push(t, tip, base, now, c) { const A = t.pts, L = A[0]; const put = (v) => { A.unshift(v); if (A.length > 40) A.pop(); };
    if (L && c && now - L[6] < 0.06) { const ax = L[0] - c.x, ay = L[1] - c.y, az = L[2] - c.z, bx = tip.x - c.x, by = tip.y - c.y, bz = tip.z - c.z, la = Math.hypot(ax, ay, az) || 1, lb = Math.hypot(bx, by, bz) || 1, dot = (ax * bx + ay * by + az * bz) / (la * lb), an = Math.acos(Math.max(-1, Math.min(1, dot))), n = Math.min(8, Math.floor(an / 0.16));
      if (n > 0 && an < 3) { const s = Math.sin(an), bl = Math.hypot(L[3] - c.x, L[4] - c.y, L[5] - c.z), bc = Math.hypot(base.x - c.x, base.y - c.y, base.z - c.z), ra = bl / la, rb = bc / lb, t0 = L[6];
        for (let i = 1; i <= n; i++) { const u = i / (n + 1), p = Math.sin((1 - u) * an) / s, q = Math.sin(u * an) / s, x = (ax / la) * p + (bx / lb) * q, y = (ay / la) * p + (by / lb) * q, z = (az / la) * p + (bz / lb) * q, l = la + (lb - la) * u, k = l * (ra + (rb - ra) * u); put([c.x + x * l, c.y + y * l, c.z + z * l, c.x + x * k, c.y + y * k, c.z + z * k, t0 + (now - t0) * u]); } } }
    put([tip.x, tip.y, tip.z, base.x, base.y, base.z, now]); }
  update(now) {
    const P = this.P.array, C = this.C.array, U = this.U.array; let any = false;
    for (let s = 0; s < this.slots; s++) { const t = this.T[s], A = t.pts, o0 = s * RN * 2; while (A.length && now - A[A.length - 1][6] > t.life) A.pop(); const n = A.length;
      if (n < 2) { for (let i = 0; i < RN * 2; i++) { const o = (o0 + i) * 3; P[o] = P[o + 1] = P[o + 2] = 0; U[(o0 + i) * 2] = 1; } continue; } any = true; const S = RN - 1;
      for (let i = 0; i <= S; i++) { const f = i / S * (n - 1), a = Math.min(n - 2, Math.floor(f)), u = f - a, P0 = A[Math.max(0, a - 1)], P1 = A[a], P2 = A[a + 1], P3 = A[Math.min(n - 1, a + 2)];
        for (let j = 0; j < 6; j++) { const v0 = P0[j], v1 = P1[j], v2 = P2[j], v3 = P3[j], v = 0.5 * (2 * v1 + (v2 - v0) * u + (2 * v0 - 5 * v1 + 4 * v2 - v3) * u * u + (3 * v1 - v0 - 3 * v2 + v3) * u * u * u); const vi = o0 + i * 2 + (j < 3 ? 0 : 1); P[vi * 3 + (j % 3)] = v; }
        const ag = Math.min(1, Math.max(0, (now - (P1[6] + (P2[6] - P1[6]) * u)) / t.life)); for (let k = 0; k < 2; k++) { const vi = o0 + i * 2 + k; U[vi * 2] = ag; U[vi * 2 + 1] = k ? 0 : 1; C[vi * 3] = t.c[0] * t.w; C[vi * 3 + 1] = t.c[1] * t.w; C[vi * 3 + 2] = t.c[2] * t.w; } } }
    this.mesh.visible = any; if (any) { this.P.needsUpdate = this.C.needsUpdate = this.U.needsUpdate = true; } return any;
  }
  clear() { for (const t of this.T) { t.pts.length = 0; t.key = null; } }
}
