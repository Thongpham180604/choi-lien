// Bộ dựng đấu trường dùng chung: số ngẫu nhiên cố định, vẽ ảnh sàn thủ tục (lặp liền mép), bầu trời theo tham số,
// dải núi xa (thị sai), hạt thời tiết chạy trên GPU, mặt nước / dung nham, vật liệu cảnh có "mờ chấm" khi che máy quay.
import * as T from '../../vendor/three.min.js';
import { Builder, xf, seg, rgb, G } from '../geo.js';
import { surface } from '../looks.js';
import { DET_V, DET_VB, DET_F, DET_C } from './detail.js';
export { detailMat, floorDet } from './detail.js';

export const TAU = Math.PI * 2;
export const rng = (seed) => { let s = (seed | 0) % 2147483647 || 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
export const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483646 + 1; };
export const mixc = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
export const jit = (c, k, r) => { const u = 1 + (r() - 0.5) * k; return c.map((v) => v * u); };
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
const C0 = new T.Color();
export const lin = (hex, k = 1) => { C0.set(hex); return new T.Vector3(C0.r * k, C0.g * k, C0.b * k); };

// ---------- vật liệu cảnh ----------
// uniform chung cho mọi vật liệu của một đấu trường
export function sharedU() { return { uCam: { value: new T.Vector3(0, 3, 12) }, uMid: { value: new T.Vector3(0, 1, 0) }, uTimeE: { value: 0 }, uWindE: { value: new T.Vector2(1, 0.3) }, uBlob: { value: [new T.Vector3(0, 0, 0), new T.Vector3(0, 0, 0), new T.Vector3(0, 0, 0), new T.Vector3(0, 0, 0)] }, uMoss: { value: new T.Vector4(0.3, 0.38, 0.18, 0) }, uDet: { value: new T.Vector3(0, 1, 0) }, uSun: { value: new T.Vector3(0, 1, 0) }, det: 0 }; }
// Vật cản giữa máy quay và hai võ sĩ được làm mờ bằng chấm (dither) – bóng đổ vẫn giữ. aAnc = (x, z, bán kính, chiều cao) của từng món.
// aSway: trọng số đung đưa theo gió (cây, trúc, cờ). Lô (InstancedMesh): toạ độ lấy từ ma trận lô, aAnc.zw theo từng lô.
const OCC_V = `
attribute vec4 aAnc; attribute float aSway; uniform vec3 uCam, uMid; uniform float uTimeE; uniform vec2 uWindE; varying float vOcc;`;
const OCC_B = `
{
  #ifdef USE_INSTANCING
  vec3 A = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz; float R = aAnc.z, Hh = aAnc.w; float ph = A.x*.37 + A.z*.23;
  #else
  vec3 A = vec3(aAnc.x, 0., aAnc.y); float R = aAnc.z, Hh = aAnc.w; float ph = aAnc.x*.37 + aAnc.y*.23;
  #endif
  float sw = aSway * (.6 + .4*sin(uTimeE*.7 + ph*.5)); transformed.xz += sw * (uWindE*.55 + vec2(sin(uTimeE*1.9 + ph + position.y*.6), cos(uTimeE*1.6 + ph*1.3 + position.y*.5))*.35);
  vec2 v = uMid.xz - uCam.xz; float L = max(length(v), .001); vec2 u = v / L; vec2 p = A.xz - uCam.xz; float t = dot(p, u), s = abs(p.x*u.y - p.y*u.x), q = clamp(t / L, 0., 1.);
  float sight = mix(uCam.y, uMid.y, q), w = R + .45 + 2.1*q;
  vOcc = .88 * smoothstep(w + 1.1, w, s) * smoothstep(-R - 1.2, -R, t) * smoothstep(L - .1, L - 1.3 - R*.5, t) * smoothstep(sight - 1.3, sight - .3, A.y + Hh);
}`;
const OCC_F = `
if (vOcc > .01) { float dz = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); if (dz < vOcc) discard; }`;
export function occlude(m, U, key) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey, det = U.det || 0;
  m.onBeforeCompile = (s, r) => { prev.call(m, s, r); s.uniforms.uCam = U.uCam; s.uniforms.uMid = U.uMid; s.uniforms.uTimeE = U.uTimeE; s.uniforms.uWindE = U.uWindE;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + OCC_V).replace('#include <begin_vertex>', '#include <begin_vertex>' + OCC_B);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOcc;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + OCC_F);
    if (det) { s.uniforms.uMoss = U.uMoss; s.uniforms.uDet = U.uDet; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DET_V).replace('#include <project_vertex>', DET_VB + '\n#include <project_vertex>');
      s.fragmentShader = '#define DETL ' + det + '\n' + s.fragmentShader.replace('#include <common>', '#include <common>' + DET_F).replace('#include <color_fragment>', '#include <color_fragment>' + DET_C)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.roughness = mix(material.roughness, .14, eWet*.8);')
        .replace('vMat.z * uGlow', 'vMat.z * uGlow * (1. + .22*(dN(vec2(uTimeE*7.3 + vWp.x*3.1, vWp.z*2.3 + vWp.y)) - .5) + .1*sin(uTimeE*17. + vWp.x*5.))'); } };
  m.customProgramCacheKey = () => pk.call(m) + '|occ' + (key || '') + '|d' + det; return m;
}
// vật liệu cảnh chuẩn: surface() của bộ (một lượt vẽ cho cả khối gom) + làm mờ khi che + chi tiết thủ tục
export function sceneMat(look, U, o = {}) { const m = surface(look, { scene: 1, rim: 0.4, ...o }); if ((look.toon || o.nodet) && U.det) { const d = U.det; U.det = 0; occlude(m, U, (o.double ? 'd' : '') + (o.map ? 'm' : '')); U.det = d; return m; } return occlude(m, U, (o.double ? 'd' : '') + (o.map ? 'm' : '')); }

// Builder gắn "neo" (aAnc) và trọng số gió (aSway) cho từng món
export class SB extends Builder {
  constructor() { super(false); this.an = []; this.sw = []; this.A = [0, 0, 1, 2]; this.W = 0; this.F = new T.Matrix4(); }
  vert(x, y, z, col, mat, w) { const i = super.vert(x, y, z, col, mat, w); this.an.push(this.A[0], this.A[1], this.A[2], this.A[3]); this.sw.push(typeof this.W === 'function' ? this.W(y) : this.W); return i; }
  // đặt gốc toạ độ cho món tiếp theo: vị trí, góc quay quanh trục đứng, tỉ lệ; R/H: bán kính, chiều cao (để làm mờ)
  at(x, y, z, yaw = 0, s = 1, R = 1, H = 2) { this.F.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), new T.Vector3(s, s, s)); this.A = [x, z, R * s, H * s + y]; this.W = 0; return this; }
  put(g, lx, ly, lz, sx, sy, sz, col, mat, rx = 0, ry = 0, rz = 0) { return this.geo(g, this.F.clone().multiply(xf(lx, ly, lz, rx, ry, rz, sx, sy, sz)), col, mat); }
  rod(ax, ay, az, bx, by, bz, r, col, mat, g = G.cyl8) { return this.geo(g, this.F.clone().multiply(seg(ax, ay, az, bx, by, bz, r)), col, mat); }
  // loft trong hệ cục bộ của món
  lloft(rings, n, o) { const v0 = this.count; this.loft(rings, n, o); const V = new T.Vector3(), N = new T.Vector3(), NM = new T.Matrix3().getNormalMatrix(this.F); for (let i = v0; i < this.count; i++) { V.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]).applyMatrix4(this.F); this.p[i * 3] = V.x; this.p[i * 3 + 1] = V.y; this.p[i * 3 + 2] = V.z; N.set(this.n[i * 3], this.n[i * 3 + 1], this.n[i * 3 + 2]).applyMatrix3(NM).normalize(); this.n[i * 3] = N.x; this.n[i * 3 + 1] = N.y; this.n[i * 3 + 2] = N.z; } return this; }
  build() { const g = super.build(); g.setAttribute('aAnc', new T.Float32BufferAttribute(this.an, 4)); g.setAttribute('aSway', new T.Float32BufferAttribute(this.sw, 1)); return g; }
  get tris() { return this.i.length / 3; }
}
// Lô vật thể lặp lại (một lượt vẽ cho cả lô). list: [{x,y,z,yaw,s,sy,tilt,c:[r,g,b]}]
export function batch(proto, list, mat, o = {}) {
  const g = proto.build ? proto.build() : proto; const n = Math.max(1, list.length), m = new T.InstancedMesh(g, mat, n), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color(), anc = new Float32Array(n * 4);
  list.forEach((it, i) => { E.set(it.tx || 0, it.yaw || 0, it.tilt || 0, 'YXZ'); Q.setFromEuler(E); const s = it.s || 1; M.compose(P.set(it.x, it.y || 0, it.z), Q, S.set(s * (it.sx || 1), s * (it.sy || 1), s * (it.sz || 1))); m.setMatrixAt(i, M); C.setRGB(...(it.c || [1, 1, 1])); m.setColorAt(i, C); anc[i * 4 + 2] = (o.R || 1) * s; anc[i * 4 + 3] = (o.H || 2) * s * (it.sy || 1) + (it.y || 0); });
  if (!list.length) { m.count = 0; } g.setAttribute('aAnc', new T.InstancedBufferAttribute(anc, 4)); if (!g.attributes.aSway) g.setAttribute('aSway', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  m.castShadow = !!o.shadow; m.receiveShadow = true; m.frustumCulled = false; m.userData.full = list.length; m.userData.tris = (g.index ? g.index.count : g.attributes.position.count) / 3 * list.length; return m;
}

// ---------- ảnh thủ tục ----------
let NT = null; // ô nhiễu 256² lặp liền mép, dùng chung
export function noiseTile() {
  if (NT) return NT; const N = 256, c = cv(N), g = c.getContext('2d'), d = g.createImageData(N, N);
  const hv = (i, j, o) => { let h = Math.imul(i * 374761393 + j * 668265263 + o * 2147483647 | 0, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = 0.5; for (let o = 0; o < 4; o++) { const P = 8 << o, fx = x / N * P, fy = y / N * P, ix = Math.floor(fx), iy = Math.floor(fy), ux = fx - ix, uy = fy - iy, sx = ux * ux * (3 - 2 * ux), sy = uy * uy * (3 - 2 * uy), q = (i, j) => hv(i % P, j % P, o);
      v += a * ((q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy); a *= 0.5; }
    const k = (y * N + x) * 4, b = Math.max(0, Math.min(255, (v / 0.9375 - 0.5) * 1.6 * 255 + 128)); d.data[k] = d.data[k + 1] = d.data[k + 2] = b; d.data[k + 3] = 255; }
  g.putImageData(d, 0, 0); NT = c; return c;
}
// phủ nhiễu: k lần lặp trên cả ảnh (số nguyên để vẫn liền mép), op: kiểu trộn
export function fbm(g, N, k, alpha, op = 'overlay') { const p = g.createPattern(noiseTile(), 'repeat'), s = N / (256 * k); g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = op; g.setTransform(s, 0, 0, s, 0, 0); g.fillStyle = p; g.fillRect(0, 0, 256 * k, 256 * k); g.restore(); }
// vẽ lặp quanh mép để ảnh liền khi lát (fn nhận độ lệch ox, oy)
export function wrap(N, x, y, r, fn) { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (x + ox < -r || x + ox > N + r || y + oy < -r || y + oy > N + r) continue; fn(ox, oy); } }
export const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
const tex = (c, srgb, rep = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
// Thủy mặc: đổi ảnh màu thành giấy + mực theo độ sáng, giữ một chút sắc
export function inkify(c, tint = [236, 226, 204], ink = [44, 36, 32], keep = 0.12) {
  const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const l = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255, u = Math.min(1, Math.max(0, (l - 0.08) / 0.8)), e = u * u * (3 - 2 * u); for (let k = 0; k < 3; k++) { const p = ink[k] + (tint[k] - ink[k]) * (0.25 + 0.75 * e); a[i + k] = p * (1 - keep) + a[i + k] * keep; } }
  g.putImageData(d, 0, 0); return c;
}
// Ảnh sàn: trả { map, bump, rough, emis, size (đơn vị thế giới mỗi ô lặp) }. P: bảng màu và tham số của chủ đề.
export function floorTex(kind, P, N, ink) {
  const c = cv(N), h = cv(N), g = c.getContext('2d'), q = h.getContext('2d'), r = rng(hash(kind + (P.seed || ''))), rc = P.rough ? cv(N) : null, rq = rc && rc.getContext('2d'), ec = P.emis ? cv(N) : null, eq = ec && ec.getContext('2d');
  g.fillStyle = P.base; g.fillRect(0, 0, N, N); q.fillStyle = '#9a9a9a'; q.fillRect(0, 0, N, N); if (rq) { rq.fillStyle = P.rough; rq.fillRect(0, 0, N, N); } if (eq) { eq.fillStyle = '#000'; eq.fillRect(0, 0, N, N); }
  const poly = (ctx, pts, ox, oy) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy))); ctx.closePath(); };
  const blot = (ctx, x, y, rx, ry, col, rot = 0) => wrap(N, x, y, Math.max(rx, ry), (ox, oy) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rx, ry, rot, 0, TAU); ctx.fill(); });
  const crack = (ctx, x, y, n, len, col, w, a0) => { let a = a0 ?? r() * TAU; const pts = [[x, y]]; for (let k = 0; k < n; k++) { x += Math.cos(a) * len; y += Math.sin(a) * len; a += (r() - 0.5) * 1.3; pts.push([x, y]); } wrap(N, pts[0][0], pts[0][1], n * len, (ox, oy) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + ox, py + oy) : ctx.moveTo(px + ox, py + oy))); ctx.stroke(); }); };
  const S = N / 1024; // kích thước nét theo ảnh 1024
  // đá lát (gạch không đều) – lưới vòng xuyến có xê dịch
  const flags = (n, gap, cols, mossC) => { const cw = N / n, jx = [], jy = []; for (let j = 0; j <= n; j++) { jx.push([]); jy.push([]); for (let i = 0; i <= n; i++) { jx[j].push((r() - 0.5) * cw * 0.32); jy[j].push((r() - 0.5) * cw * 0.32); } } for (let i = 0; i <= n; i++) { jx[n][i] = jx[0][i]; jy[n][i] = jy[0][i]; jx[i][n] = jx[i][0]; jy[i][n] = jy[i][0]; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const P0 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a * cw + jx[b][a], b * cw + jy[b][a]]), cx = (i + 0.5) * cw, cy = (j + 0.5) * cw, ins = P0.map(([x, y]) => [x + (cx - x) * gap, y + (cy - y) * gap]), col = cols[(r() * cols.length) | 0], L = 0.86 + r() * 0.28, v = 140 + r() * 50 | 0;
      wrap(N, cx, cy, cw, (ox, oy) => { poly(g, ins, ox, oy); g.fillStyle = col; g.globalAlpha = 1; g.fill(); g.fillStyle = `rgba(${L > 1 ? '255,250,240' : '0,0,0'},${Math.abs(L - 1) * 0.6})`; g.fill(); poly(q, ins, ox, oy); q.fillStyle = `rgb(${v},${v},${v})`; q.fill(); if (rq && P.tileRough) { poly(rq, ins, ox, oy); rq.fillStyle = P.tileRough; rq.fill(); } }); }
    if (mossC) for (let i = 0; i < 260; i++) { const x = r() * N, y = r() * N; blot(g, x, y, (4 + r() * 14) * S, (3 + r() * 8) * S, mossC, r() * 3); } };
  const planks = (w, cols, horiz) => { const n = Math.round(N / w), pw = N / n; for (let i = 0; i < n; i++) { let y0 = 0; const L = N / (1 + ((r() * 3) | 0)); while (y0 < N - 1) { const len = Math.min(N - y0, L), col = cols[(r() * cols.length) | 0], v = 150 + r() * 40 | 0; const R0 = horiz ? [y0, i * pw, len, pw] : [i * pw, y0, pw, len]; g.fillStyle = col; g.fillRect(R0[0] + 1, R0[1] + 1, R0[2] - 2, R0[3] - 2); q.fillStyle = `rgb(${v},${v},${v})`; q.fillRect(R0[0] + 1, R0[1] + 1, R0[2] - 2, R0[3] - 2);
      // vân gỗ
      g.strokeStyle = 'rgba(40,22,12,.16)'; g.lineWidth = 1.2 * S; for (let k = 0; k < 6; k++) { const o = (r() * 0.9 + 0.05) * pw; g.beginPath(); for (let t = 0; t <= 12; t++) { const a = y0 + len * t / 12, b = i * pw + o + Math.sin(t * 0.9 + k) * 2 * S; horiz ? g.lineTo(a, b) : g.lineTo(b, a); } g.stroke(); }
      if (r() < 0.25) { const a = y0 + r() * len, b = i * pw + pw * (0.3 + r() * 0.4); horiz ? blot(g, a, b, 6 * S, 3 * S, 'rgba(50,26,14,.4)') : blot(g, b, a, 3 * S, 6 * S, 'rgba(50,26,14,.4)'); }
      for (const e of [y0 + 6 * S, y0 + len - 6 * S]) for (const s of [0.25, 0.75]) { const a = e, b = i * pw + pw * s; g.fillStyle = 'rgba(30,24,20,.55)'; g.beginPath(); horiz ? g.arc(a, b, 1.6 * S, 0, TAU) : g.arc(b, a, 1.6 * S, 0, TAU); g.fill(); }
      y0 += len; } } };
  switch (kind) {
    case 'planks': planks(P.pw || 96 * S, P.cols, P.horiz); fbm(g, N, 4, 0.22); break;
    case 'tatami': { const n = 4, w = N / n; for (let j = 0; j < n; j++) for (let i = 0; i < n * 2; i++) { const rot = (i + j) % 2, x = rot ? (i % n) * w : ((i / 2) | 0) * w, y = j * w; void x; void y; } for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const hz = (i + j) % 2 === 0, x = i * (N / 4), y = j * (N / 2), W = N / 4, H = N / 2; const rr = hz ? [x, y, W, H] : [x, y, W, H]; g.fillStyle = P.cols[(i + j) % P.cols.length]; g.fillRect(rr[0] + 3 * S, rr[1] + 3 * S, rr[2] - 6 * S, rr[3] - 6 * S); g.strokeStyle = 'rgba(70,60,30,.28)'; g.lineWidth = 1.4 * S; for (let k = 0; k < 90; k++) { g.beginPath(); const t = rr[1] + (k + 0.5) * rr[3] / 90; g.moveTo(rr[0] + 4 * S, t); g.lineTo(rr[0] + rr[2] - 4 * S, t); g.stroke(); } g.fillStyle = P.edge; g.fillRect(rr[0], rr[1], 6 * S, rr[3]); g.fillRect(rr[0] + rr[2] - 6 * S, rr[1], 6 * S, rr[3]); q.fillStyle = '#5a5a5a'; q.fillRect(rr[0], rr[1], 3 * S, rr[3]); q.fillRect(rr[0], rr[1], rr[2], 3 * S); } fbm(g, N, 2, 0.12); break; }
    case 'flags': flags(P.n || 6, P.gap || 0.05, P.cols, P.moss); fbm(g, N, 4, 0.3); fbm(g, N, 1, 0.18); for (let i = 0; i < 40; i++) crack(g, r() * N, r() * N, 3 + (r() * 5 | 0), 14 * S, 'rgba(20,14,12,.35)', 1.2 * S); break;
    case 'earth': { fbm(g, N, 1, 0.5); fbm(g, N, 4, 0.4); for (let i = 0; i < (P.tufts || 500); i++) { const x = r() * N, y = r() * N, col = P.cols[(r() * P.cols.length) | 0]; blot(g, x, y, (3 + r() * 16) * S, (2 + r() * 9) * S, col, r() * 3); } for (let i = 0; i < (P.pebbles || 260); i++) { const x = r() * N, y = r() * N, rr = (1.5 + r() * r() * 7) * S, v = 120 + r() * 70 | 0; blot(g, x, y, rr, rr * 0.8, P.peb || `rgba(${v},${v - 6},${v - 14},.9)`, r() * 3); blot(q, x, y, rr, rr * 0.8, '#d0d0d0'); }
      for (let i = 0; i < (P.leaves || 0); i++) { const x = r() * N, y = r() * N; blot(g, x, y, (4 + r() * 4) * S, (1.5 + r() * 1.5) * S, P.leafC[(r() * P.leafC.length) | 0], r() * 3); } if (P.ruts) for (let k = 0; k < 2; k++) { const y0 = N * (0.3 + k * 0.4); g.strokeStyle = 'rgba(40,30,20,.25)'; g.lineWidth = 18 * S; g.beginPath(); g.moveTo(0, y0); g.bezierCurveTo(N * 0.3, y0 + 20 * S, N * 0.7, y0 - 20 * S, N, y0); g.stroke(); } break; }
    case 'snow': { fbm(g, N, 1, 0.22, 'multiply'); fbm(g, N, 4, 0.12); for (let i = 0; i < 160; i++) { const x = r() * N, y = r() * N; blot(g, x, y, (10 + r() * 40) * S, (6 + r() * 20) * S, 'rgba(160,185,220,.10)', r() * 3); blot(q, x, y, (10 + r() * 40) * S, (6 + r() * 20) * S, 'rgba(200,200,200,.25)', r() * 3); } for (let k = 0; k < 2; k++) { let x = r() * N, y = r() * N; const a = r() * TAU; for (let s = 0; s < 22; s++) { x += Math.cos(a) * 26 * S; y += Math.sin(a) * 26 * S; const sd = s % 2 ? 1 : -1; blot(g, x + Math.sin(a) * 7 * S * sd, y - Math.cos(a) * 7 * S * sd, 6 * S, 3.5 * S, 'rgba(120,150,190,.25)', a); blot(q, x + Math.sin(a) * 7 * S * sd, y - Math.cos(a) * 7 * S * sd, 6 * S, 3.5 * S, '#606060', a); } } for (let i = 0; i < 70; i++) { const x = r() * N, y = r() * N; blot(g, x, y, (2 + r() * 4) * S, (2 + r() * 3) * S, 'rgba(90,96,110,.6)', r() * 3); } break; }
    case 'basalt': { fbm(g, N, 2, 0.5); fbm(g, N, 8, 0.25); const n = 7, cw = N / n, pts = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + 0.2 + r() * 0.6) * cw, (j + 0.2 + r() * 0.6) * cw]);
      // vết nứt dung nham giữa các khối
      for (const [x, y] of pts) for (let k = 0; k < 3; k++) { const a = r() * TAU, n2 = 4 + (r() * 4 | 0); crack(g, x, y, n2, 18 * S, 'rgba(10,6,6,.85)', 3.2 * S, a); crack(q, x, y, n2, 18 * S, '#303030', 3 * S, a); if (eq) { const rr2 = r; void rr2; } }
      if (eq) { const r2 = rng(hash(kind + 'e')); for (let i = 0; i < 60; i++) { let x = r2() * N, y = r2() * N, a = r2() * TAU; const pts2 = [[x, y]]; for (let k = 0; k < 5 + (r2() * 5 | 0); k++) { x += Math.cos(a) * 20 * S; y += Math.sin(a) * 20 * S; a += (r2() - 0.5) * 1.2; pts2.push([x, y]); } wrap(N, pts2[0][0], pts2[0][1], 240 * S, (ox, oy) => { for (const [ctx, col, w] of [[eq, 'rgba(255,90,20,.55)', 7 * S], [eq, 'rgba(255,190,90,1)', 2.2 * S], [g, 'rgba(70,12,6,.9)', 4 * S]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); pts2.forEach(([px, py], i) => (i ? ctx.lineTo(px + ox, py + oy) : ctx.moveTo(px + ox, py + oy))); ctx.stroke(); } }); } }
      for (let i = 0; i < 300; i++) blot(g, r() * N, r() * N, (1 + r() * 4) * S, (1 + r() * 3) * S, 'rgba(120,100,90,.25)'); break; }
    case 'slate': { fbm(g, N, 2, 0.45); fbm(g, N, 8, 0.2); flags(P.n || 5, 0.03, P.cols, null); fbm(g, N, 3, 0.35, 'multiply'); for (let i = 0; i < (P.puddles || 14); i++) { const x = r() * N, y = r() * N, rx = (30 + r() * 80) * S, ry = (16 + r() * 40) * S, a = r() * 3; blot(g, x, y, rx, ry, P.wet || 'rgba(20,26,40,.45)', a); if (rq) blot(rq, x, y, rx, ry, '#101010', a); blot(q, x, y, rx, ry, 'rgba(154,154,154,.9)', a); } break; }
    case 'sand': { fbm(g, N, 1, 0.35); fbm(g, N, 4, 0.2); if (P.tiles) { flags(P.n || 4, 0.04, P.tiles, null); fbm(g, N, 2, 0.6, 'source-over'); g.globalAlpha = 1; } for (let i = 0; i < 60; i++) { const y = r() * N; g.strokeStyle = 'rgba(120,80,40,.10)'; g.lineWidth = 3 * S; g.beginPath(); for (let x = -20; x <= N + 20; x += 16 * S) g.lineTo(x, y + Math.sin(x / N * TAU * 3 + i) * 9 * S); g.stroke(); q.strokeStyle = 'rgba(90,90,90,.25)'; q.lineWidth = 3 * S; q.beginPath(); for (let x = -20; x <= N + 20; x += 16 * S) q.lineTo(x, y + Math.sin(x / N * TAU * 3 + i) * 9 * S); q.stroke(); } for (let i = 0; i < 140; i++) blot(g, r() * N, r() * N, (1.5 + r() * 5) * S, (1 + r() * 3) * S, 'rgba(110,80,50,.5)', r() * 3); break; }
    case 'crystal': { fbm(g, N, 2, 0.55); fbm(g, N, 8, 0.25); flags(5, 0.02, P.cols, null); fbm(g, N, 2, 0.5, 'multiply'); if (eq) for (let i = 0; i < 26; i++) { let x = r() * N, y = r() * N, a = r() * TAU; const pts = [[x, y]]; for (let k = 0; k < 7; k++) { x += Math.cos(a) * 24 * S; y += Math.sin(a) * 24 * S; a += (r() - 0.5) * 0.9; pts.push([x, y]); } wrap(N, pts[0][0], pts[0][1], 200 * S, (ox, oy) => { for (const [ctx, col, w] of [[eq, P.emis + '66', 9 * S], [eq, P.emis, 2.4 * S], [g, 'rgba(30,70,90,.9)', 3 * S]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + ox, py + oy) : ctx.moveTo(px + ox, py + oy))); ctx.stroke(); } }); } break; }
    case 'obsidian': { fbm(g, N, 2, 0.5); flags(4, 0.012, P.cols, null); fbm(g, N, 6, 0.3); if (eq) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + 0.5) * N / 4, y = (j + 0.5) * N / 4; eq.strokeStyle = P.emis; eq.lineWidth = 2 * S; eq.beginPath(); eq.arc(x, y, 30 * S, 0, TAU); eq.stroke(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; eq.beginPath(); eq.moveTo(x + Math.cos(a) * 30 * S, y + Math.sin(a) * 30 * S); eq.lineTo(x + Math.cos(a) * 44 * S, y + Math.sin(a) * 44 * S); eq.stroke(); } } } break; }
    case 'marble': { fbm(g, N, 1, 0.3); flags(P.n || 4, 0.006, P.cols, null); for (let i = 0; i < 30; i++) crack(g, r() * N, r() * N, 12, 22 * S, P.vein || 'rgba(120,130,170,.35)', 1.6 * S); fbm(g, N, 4, 0.15); if (eq) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { eq.fillStyle = P.emis; const x = i * N / 4, y = j * N / 4; eq.beginPath(); eq.arc(x, y, 5 * S, 0, TAU); eq.fill(); } break; }
    default: fbm(g, N, 2, 0.4);
  }
  if (P.leavesOver) for (let i = 0; i < P.leavesOver; i++) { const x = r() * N, y = r() * N; blot(g, x, y, (5 + r() * 4) * S, (3 + r() * 2.5) * S, P.leafC[(r() * P.leafC.length) | 0], r() * 3); }
  fbm(q, N, 4, 0.35); if (ink) inkify(c, P.paper, P.inkC);
  return { map: tex(c, true), bump: tex(h, false), rough: rc ? tex(rc, false) : null, emis: ec ? tex(ec, true) : null, size: P.size || 8 };
}
// Ảnh lá/hoa cho thẻ tán cây (trắng xám, tô màu theo lô)
const CARD = new Map();
export function cardTex(kind) {
  if (CARD.has(kind)) return CARD.get(kind); const N = 256, c = cv(N), g = c.getContext('2d'), r = rng(hash(kind));
  const leaf = (x, y, s, a, w, l) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `hsl(0 0% ${l}%)`; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -w * s, s, 0); g.quadraticCurveTo(0, w * s, -s, 0); g.fill(); g.restore(); };
  if (kind === 'bamboo') for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.6, x = 128 + (r() - 0.5) * 60, y = 128 + (r() - 0.5) * 60; leaf(x + Math.cos(a) * 40, y + Math.sin(a) * 40, 44 + r() * 20, a, 0.16, 55 + r() * 40); }
  else if (kind === 'blossom') { for (let i = 0; i < 90; i++) { const a = r() * TAU, rr = Math.sqrt(r()) * 104, x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr, s = 6 + r() * 6, l = 70 + r() * 30 | 0; g.fillStyle = `hsl(0 0% ${l}%)`; for (let k = 0; k < 5; k++) { const q = k / 5 * TAU + r(); g.beginPath(); g.ellipse(x + Math.cos(q) * s * 0.7, y + Math.sin(q) * s * 0.7, s * 0.62, s * 0.42, q, 0, TAU); g.fill(); } } for (let i = 0; i < 18; i++) leaf(128 + (r() - 0.5) * 180, 128 + (r() - 0.5) * 180, 9, r() * TAU, 0.4, 35); }
  else if (kind === 'pine') for (let i = 0; i < 30; i++) { const x = 128 + (r() - 0.5) * 170, y = 128 + (r() - 0.5) * 120; g.strokeStyle = `hsl(0 0% ${50 + r() * 40}%)`; g.lineWidth = 2.2; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI - Math.PI + (r() - 0.5) * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 18); g.stroke(); } }
  else if (kind === 'grass') for (let i = 0; i < 70; i++) { const x = 20 + r() * 216, h = 120 + r() * 120, b = (r() - 0.5) * 50; g.fillStyle = `hsl(0 0% ${45 + r() * 50}%)`; g.beginPath(); g.moveTo(x - 3, 256); g.quadraticCurveTo(x + b * 0.4, 256 - h * 0.6, x + b, 256 - h); g.quadraticCurveTo(x + b * 0.4 + 2, 256 - h * 0.6, x + 3, 256); g.fill(); }
  else for (let i = 0; i < 46; i++) { const a = r() * TAU, rr = Math.sqrt(r()) * 96; leaf(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 14 + r() * 10, r() * TAU, 0.55, 60 + r() * 40); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; CARD.set(kind, t); return t;
}

// ---------- bầu trời ----------
const SKY_V = 'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }';
const SKY_F = `varying vec3 vP; uniform vec3 sunD, cTop, cMid, cHz, sunC, glowC, cloudC, cloudL, ridA, ridB, mistC, nebA, nebB, paper; uniform float time, env, sunS, glowP, moon, stars, cloudA, cloudS, ridH, ridN, mist, neb, flash, aur;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.26+n(p*4.3+7.)*.14+n(p*8.7)*.07; }
float ridge(float a, float f, float s){ vec2 q = vec2(cos(a),sin(a))*f + s; return fb(q)*1.2 + .35*abs(fb(q*2.3)-.5); }
void main(){ vec3 d = normalize(vP); float y = d.y, a = atan(d.z,d.x); vec3 sd3 = normalize(sunD); float sd = max(dot(d, sd3), 0.); vec3 c;
#ifdef INK
  c = mix(paper*.93, paper, smoothstep(.0,.7,y)); float cl = fb(vec2(a*1.6+time*.004, y*5.)); c -= .10*cloudA*smoothstep(.45,.75,cl)*smoothstep(.02,.3,y);
  float disc = smoothstep(cos(sunS*1.25), cos(sunS*1.1), dot(d, sd3)); c = mix(c, moon > .5 ? vec3(.92,.9,.84) : vec3(.62,.075,.045)*(1.02-.18*fb(d.xy*40.)), disc*.94); if (moon > .5) c = mix(c, vec3(.3,.27,.25), disc*.25*smoothstep(.5,.7,fb(d.xz*60.)));
  for (int i=0;i<4;i++){ float k = float(i); if (k >= ridN) break; float r = (.245-.05*k)*ridH*ridge(a, 2.1+k*1.3, 3.+k*11.)*1.25-.015-.012*k, e = smoothstep(r+.0035, r-.0035, y), t = clamp((r-y)/.13,0.,1.); vec3 m = mix(vec3(.24,.235,.235)+.12*(3.-k)*.75, paper*.97, smoothstep(0.,1.,t*1.2)); m += .05*fb(vec2(a*50., y*30.)); c = mix(c, m, e*(.62+.1*k)); }
  c += flash*.25;
  float s = smoothstep(.015,-.05, y - .012*fb(vec2(a*6.+time*.01,1.))); c = mix(c, paper*(1.0+.06*fb(vec2(a*7.-time*.01, y*30.))), s*mist);
#else
  c = mix(cHz, cMid, smoothstep(-.02,.28,y)); c = mix(c, cTop, smoothstep(.18,.85,y)); c += glowC*pow(sd, glowP);
  if (stars > 0.) { vec3 q = d*180.; vec3 iq = floor(q); float hs = h(iq.xy + iq.z*17.31); float st = step(.985, hs) * smoothstep(.55,.0,length(fract(q)-.5)) * (.5+.5*sin(time*2.+hs*90.)); c += vec3(.85,.9,1.)*st*stars*smoothstep(.0,.2,y)*2.2; float mw = fb(vec2(a*3.+1.7, y*6.))*smoothstep(.5,0.,abs(y-.42+.25*sin(a))); c += nebA*mw*stars*.35; }
  if (neb > 0.) { float nb = fb(vec2(a*2.4+time*.003, y*4.)), nb2 = fb(vec2(a*5.-time*.002, y*9.+2.)); c += mix(nebA, nebB, nb2)*smoothstep(.35,.8,nb)*neb*smoothstep(-.1,.4,y); }
  if (aur > 0.) { float w = sin(a*3.+time*.08 + fb(vec2(a*4., time*.05))*3.); float band = smoothstep(.12,.0,abs(y-.32-.08*w))*fb(vec2(a*20., y*3.+time*.1)); c += nebA*band*aur*2.; }
  // mây trên mặt phẳng trời (thu nhỏ dần về chân trời), uốn miền, tự che theo hướng mặt trời → bụng mây tối, mép phía nắng sáng viền bạc
  vec2 cp = d.xz/(max(y, 0.) + .1)*.42 + vec2(time*.010*cloudS, time*.004); float wq = fb(cp*.6 + 9.); float cl = fb(cp + wq*.9)*.72 + fb(cp*2.7 - wq*1.3)*.28;
  float cm = smoothstep(.4, .74, cl)*smoothstep(.005, .12, y)*smoothstep(1.02, .6, y)*cloudA; vec2 sp = normalize(sd3.xz + 1e-4)*.16; float dl = fb(cp + sp + wq*.9)*.72 + fb((cp + sp)*2.7 - wq*1.3)*.28;
  float lit = clamp(.5 + (cl - dl)*3.2, 0., 1.); vec3 cc = mix(cloudC, cloudL, clamp(lit*(.45 + .55*pow(sd, 1.6)) + .12, 0., 1.)); cc += cloudL*pow(sd, 7.)*(1. - smoothstep(.45, .85, cl))*1.2; cc = mix(cc, cHz, smoothstep(.16, .0, y)*.55);
  c = mix(c, cc + flash*vec3(1.4,1.5,1.9)*cl, cm*.9);
  c += flash*vec3(.18,.2,.28)*smoothstep(-.1,.5,y);
  if (sunS > 0.) { float cs = dot(d, sd3); if (moon > .5) { float disc = smoothstep(cos(sunS), cos(sunS*.92), cs); vec3 mc = sunC*(.78 + .22*smoothstep(.35,.7,fb(d.xz*70.+d.y*30.))); c = mix(c, mc, disc); } else if (env < .5) { float disc = smoothstep(cos(sunS), cos(sunS*.85), cs); c = mix(c, sunC, disc); c += sunC*(.0035*pow(sd, 60.) + .0008*pow(sd, 12.)); } else c += sunC*3.*pow(sd, 300.); }
  for (int i=0;i<4;i++){ float k = float(i); if (k >= ridN) break; float r = (.215-.045*k)*ridH*ridge(a, 2.1+k*1.3, 3.+k*11.)*1.2-.012-.012*k, e = smoothstep(r+.002, r-.002, y), t = clamp((r-y)/.12,0.,1.); vec3 m = mix(mix(ridA, ridB, k/3.4), cHz*.92, .30+.62*smoothstep(0.,1.,t)-.05*k); m += glowC*.3*pow(sd,5.)*(1.-k*.2); c = mix(c, m, e); }
  float s = smoothstep(.015,-.05, y - .012*fb(vec2(a*6.+time*.01,1.))); vec3 ms = mistC*(1.02+.16*fb(vec2(a*7.-time*.01, y*30.))); c = mix(c, ms, s*mist);
  if (mist < .5) c = mix(c, cHz*.6, smoothstep(.0,-.25,y));
#endif
  gl_FragColor = vec4(c,1.); }`;
// S: tham số trời của chủ đề (xem themes.js). L: look. Trả ShaderMaterial (đổi bằng setLook)
export function skyMat(S, L, sunDir, envPass) {
  const k = S.k || 1, u = { sunD: { value: sunDir }, time: { value: 0 }, env: { value: envPass ? 1 : 0 }, flash: { value: 0 }, cTop: { value: lin(S.top, k) }, cMid: { value: lin(S.mid, k) }, cHz: { value: lin(S.hz, k) }, sunC: { value: lin(S.sunC || '#fff2d8', S.sunK || 8) }, sunS: { value: S.sunS ?? 0.03 }, glowC: { value: lin(S.glow || '#ffb070', S.glowK ?? 0.8) }, glowP: { value: S.glowP || 7 }, moon: { value: S.moon ? 1 : 0 }, stars: { value: S.stars || 0 },
    cloudC: { value: lin(S.cloud || '#9a7a8a', k) }, cloudL: { value: lin(S.cloudL || '#ffd0a0', S.cloudLK || 1.6) }, cloudA: { value: S.cloudA ?? 0.8 }, cloudS: { value: S.cloudS || 1 }, ridA: { value: lin(S.ridA || '#6a5060', k) }, ridB: { value: lin(S.ridB || '#2a2030', k) }, ridH: { value: S.ridH ?? 1 }, ridN: { value: S.ridN ?? 4 }, mistC: { value: lin(S.mistC || S.hz, k) }, mist: { value: S.mist ?? 1 }, nebA: { value: lin(S.nebA || '#6a4ab0', 1) }, nebB: { value: lin(S.nebB || '#c04a8a', 1) }, neb: { value: S.neb || 0 }, aur: { value: S.aur || 0 }, paper: { value: lin(S.paper || L.fog, 1) } };
  return new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, defines: L.toon ? { INK: 1 } : {}, uniforms: u, vertexShader: envPass ? 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }' : SKY_V, fragmentShader: SKY_F });
}
// bản đồ môi trường (PMREM) từ chính bầu trời → kim loại, sơn mài có phản chiếu đúng chủ đề
export function bakeEnv(renderer, S, L, sunDir) { const pm = new T.PMREMGenerator(renderer), s = new T.Scene(), m = new T.Mesh(new T.SphereGeometry(10, 32, 24), skyMat({ ...S, k: (S.k || 1) * (S.envK || 1) }, L, sunDir, true)); s.add(m); const t = pm.fromScene(s, 0.02, 0.1, 40).texture; m.material.dispose(); m.geometry.dispose(); pm.dispose(); return t; }

// ---------- dải núi xa (thị sai thật: các vòng ở khoảng cách hữu hạn) ----------
// layers: [{ r: bán kính, h: cao, base: đáy, col, jag: độ lởm chởm, seed, kind: 'mount'|'hills'|'city'|'trees'|'spires' }]
export function ridges(layers, ink) {
  const b = new SB(), V = (x, y, z, c) => b.vert(x, y, z, c, [0, 1, 0]);
  for (const Ly of layers) { const r = rng(Ly.seed || 3), n = Ly.n || 160, c0 = rgb(Ly.col), cT = Ly.top ? rgb(Ly.top) : c0, v0 = b.count, ph = r() * 100; const H = [];
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, u = i / n; let y;
      if (Ly.kind === 'city') { const blk = Math.floor(u * n / 3); const rr = rng(blk * 7 + (Ly.seed || 1)); y = 0.3 + rr() * 0.7; if (rr() < 0.12) y += 0.6; }
      else if (Ly.kind === 'spires') { const f = Math.abs(Math.sin(a * (Ly.f || 9) + ph)); y = Math.pow(f, 6) * 1 + 0.18 * Math.abs(Math.sin(a * 31 + ph)); }
      else if (Ly.kind === 'trees') { y = 0.55 + 0.25 * Math.sin(a * 37 + ph) + 0.2 * Math.abs(Math.sin(a * 93 + ph * 2)); }
      else { let s = 0, A = 1, F = Ly.f || 3; for (let o = 0; o < 5; o++) { s += A * Math.sin(a * F + ph * (o + 1)) * (o ? 1 : 1); A *= Ly.jag || 0.5; F *= 2.03; } y = 0.5 + s * 0.42; if (Ly.kind === 'hills') y = 0.45 + s * 0.25; }
      H.push(Math.max(0.02, y)); }
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a), y = Ly.base + H[i] * Ly.h; V(ca * Ly.r, Ly.base - Ly.h * 0.6, sa * Ly.r, c0); V(ca * Ly.r, y, sa * Ly.r, cT); }
    for (let i = 0; i < n; i++) { const a = v0 + i * 2; b.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  const g = b.build(), m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: true })); if (ink) { m.material.color.set('#ffffff'); } m.frustumCulled = false; m.renderOrder = 3; m.userData.tris = b.tris; return m;
}

// ---------- hạt thời tiết (GPU) ----------
// type: leaf | petal | snow | rain | ember | mote | ash | firefly | spark | dust. Mọi chuyển động tính trong shader → mỗi loại một lượt vẽ.
const PV = `attribute vec4 s; uniform float time, size, spin; uniform vec3 c, box, vel, sway; uniform vec2 wind; varying float k, sh, vFd; varying vec2 vU;
mat3 rx(float a){float x=cos(a),y=sin(a);return mat3(1.,0.,0.,0.,x,y,0.,-y,x);} mat3 rz(float a){float x=cos(a),y=sin(a);return mat3(x,y,0.,-y,x,0.,0.,0.,1.);}
void main(){ float t = time*(.6+s.w*.6); vec3 v = vel + vec3(wind.x, 0., wind.y); vec3 o = vec3(s.x, s.y, s.z)*box; o += v*t*(.7+s.w*.6); o.x += sin(t*sway.z+s.y*20.)*sway.x; o.z += cos(t*sway.z*.8+s.x*20.)*sway.y; o.y += sin(t*1.3+s.z*30.)*sway.y*.3;
  o = mod(o - (c - box*.5), box) + (c - box*.5); k = s.w; vU = position.xy*2.; vFd = 1.;
  #ifdef STREAK
  vec3 vw = (viewMatrix*vec4(o,1.)).xyz; vec3 vd = normalize((viewMatrix*vec4(v,0.)).xyz); vec2 side = normalize(vec2(-vd.y, vd.x)); vec3 p = vw + vec3(side*position.x*size, 0.) + vd*position.y*size*14.; sh = 1.; gl_Position = projectionMatrix*vec4(p,1.);
  #elif defined(BILL)
  vec3 vw = (viewMatrix*vec4(o,1.)).xyz; float fl = .6+.4*sin(time*(3.+s.w*5.)+s.x*40.); sh = fl; vFd = smoothstep(.7, 3., -vw.z); vec3 p = vw + vec3(position.xy*size*(.6+s.w*.8)*(.7+.3*fl), 0.); if (-vw.z < .6) p *= 0.; gl_Position = projectionMatrix*vec4(p,1.);
  #else
  vec3 p = rz(t*spin+s.x*9.)*rx(t*spin*1.5+s.y*9.)*(position*size*(.7+s.w*.6)); sh = .65+.35*sin(t*3.1+s.y*9.); p *= smoothstep(2.5, 5.5, -(viewMatrix*vec4(o,1.)).z); vec4 m = viewMatrix*vec4(o+p,1.); if (-m.z < 1.2) m.xyz *= 0.; gl_Position = projectionMatrix*m;
  #endif
}`;
const PF = `uniform vec3 c1, c2; uniform float alpha; varying float k, sh, vFd; varying vec2 vU; void main(){
  #ifdef ROUND
  float r = length(vU); if (r > 1.) discard;
  #endif
  vec3 col = mix(c1, c2, k)*sh;
  #ifdef BILL
  float r2 = length(vU); float a = smoothstep(1., 0., r2); a = a*a*vFd; gl_FragColor = vec4(col*a*alpha, a*alpha);
  #elif defined(STREAK)
  float a = (1.-abs(vU.x))*smoothstep(1.,-.2,vU.y)*smoothstep(-1.,-.4,vU.y); gl_FragColor = vec4(col, a*alpha);
  #else
  gl_FragColor = vec4(col, 1.);
  #endif
}`;
export const WEATHER = {
  leaf: { n: 160, size: 0.12, shape: [1, 0.65], vel: [0.9, -0.8, 0.3], sway: [0.5, 0.5, 1.7], spin: 2, box: [26, 9, 26] },
  petal: { n: 220, size: 0.075, shape: [1, 0.7], vel: [1.2, -0.55, 0.35], sway: [0.7, 0.6, 1.5], spin: 2.4, box: [26, 9, 26] },
  snow: { n: 600, size: 0.045, shape: [1, 1], vel: [0.35, -1.1, 0.15], sway: [0.35, 0.35, 1.1], spin: 0.5, box: [24, 10, 24], round: 1 },
  rain: { n: 900, size: 0.012, shape: [1, 1], vel: [1.2, -15, 0.4], sway: [0, 0, 0], spin: 0, box: [26, 12, 26], streak: 1, alpha: 0.42 },
  ember: { n: 160, size: 0.07, shape: [1, 1], vel: [0.3, 1.3, 0.1], sway: [0.6, 0.5, 1.9], spin: 0, box: [26, 9, 26], bill: 1, add: 1 },
  mote: { n: 140, size: 0.09, shape: [1, 1], vel: [0.05, 0.35, 0.03], sway: [0.6, 0.6, 0.7], spin: 0, box: [26, 8, 26], bill: 1, add: 1 },
  firefly: { n: 70, size: 0.12, shape: [1, 1], vel: [0.1, 0.05, 0.08], sway: [1.2, 0.9, 0.5], spin: 0, box: [26, 4, 26], bill: 1, add: 1 },
  ash: { n: 260, size: 0.04, shape: [1, 0.8], vel: [0.5, -0.35, 0.2], sway: [0.6, 0.5, 1.1], spin: 1.6, box: [26, 9, 26] },
  dust: { n: 200, size: 0.06, shape: [1, 1], vel: [0.8, 0.05, 0.2], sway: [0.8, 0.4, 0.6], spin: 0, box: [26, 5, 26], bill: 1, add: 1, alpha: 0.35 }
};
export function weather(type, o = {}) {
  const W = { ...WEATHER[type], ...o }, p = new T.PlaneGeometry(W.shape[0], W.shape[1], 1, 1), g = new T.InstancedBufferGeometry(); g.index = p.index; g.setAttribute('position', p.attributes.position);
  const n = W.n, a = new Float32Array(n * 4), r = rng(hash(type) + 5); for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('s', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const d = {}; if (W.streak) d.STREAK = 1; else if (W.bill) d.BILL = 1; if (W.round) d.ROUND = 1;
  const m = new T.ShaderMaterial({ defines: d, side: T.DoubleSide, transparent: !!(W.bill || W.streak), depthWrite: !(W.bill || W.streak), blending: W.add ? T.AdditiveBlending : T.NormalBlending, uniforms: { time: { value: 0 }, size: { value: W.size }, spin: { value: W.spin }, c: { value: new T.Vector3() }, box: { value: new T.Vector3(...W.box) }, vel: { value: new T.Vector3(...W.vel) }, sway: { value: new T.Vector3(...W.sway) }, wind: { value: new T.Vector2() }, c1: { value: lin(W.c1 || '#fff', W.k || 1) }, c2: { value: lin(W.c2 || W.c1 || '#fff', W.k || 1) }, alpha: { value: W.alpha ?? 1 } }, vertexShader: PV, fragmentShader: PF });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = W.bill || W.streak ? 8 : 0; mesh.userData = { full: n, W, type, y0: W.y0 ?? W.box[1] * 0.5 - 0.2 }; return mesh;
}

// ---------- mặt nước / dung nham / mây biển ----------
const WV = 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const WF = `varying vec3 vW; uniform float time, fogN, fogF; uniform vec3 deep, shal, sky, sunD, sunC, fogC, camP; uniform vec2 edge;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){ return n(p)*.5+n(p*2.03+1.7)*.27+n(p*4.01+3.1)*.14+n(p*8.1)*.07; }
void main(){ vec2 p = vW.xz; float dist = length(vW - camP); vec3 V = normalize(camP - vW); vec3 c;
#ifdef LAVA
  vec2 q = p*.18 + vec2(time*.02, time*.013); float f = fb(q + fb(q*1.7 - time*.03)*1.4); float crust = smoothstep(.42,.62,f); float vein = smoothstep(.06,.0,abs(f-.5))*.0;
  c = mix(vec3(6.,1.6,.25), vec3(1.6,.22,.04), smoothstep(.2,.45,f)); c = mix(c, vec3(.06,.03,.025), crust); c += vec3(3.,.9,.15)*(1.-crust)*(.5+.5*sin(time*1.7+f*20.))*.4; c += vein;
#elif defined(CLOUD)
  vec2 q = p*.035 + vec2(time*.004, time*.002); float f = fb(q*2.) * .7 + fb(q*6.+3.)*.3; c = mix(deep, shal, smoothstep(.3,.75,f)); c += sunC*pow(max(dot(reflect(-V, vec3(0,1,0)), normalize(sunD)),0.),8.)*.2*f;
#else
  float e1 = fb(p*.9 + vec2(time*.12, time*.07)), e2 = fb(p*1.7 - vec2(time*.09, -time*.11)); vec3 N = normalize(vec3((e1-.5)*.35 + (e2-.5)*.2, 1., (e2-.5)*.35 - (e1-.5)*.2));
  float fr = .04 + .96*pow(1.-max(dot(N, V),0.), 5.); vec3 R = reflect(-V, N); float sp = pow(max(dot(R, normalize(sunD)),0.), 180.);
  c = mix(mix(deep, shal, .35*e1), sky, fr); c += sunC*sp*2.5; float rr = length(p); float foam = smoothstep(edge.y, edge.x, rr) * (.55 + .45*sin(rr*7. - time*1.6)) * smoothstep(.35,.6,fb(p*3.+time*.2)); c = mix(c, vec3(.95,.96,1.)*max(sky.r+sky.g+sky.b,.4)*.6, foam*.7);
#endif
  float fg = smoothstep(fogN, fogF, dist); c = mix(c, fogC, fg); gl_FragColor = vec4(c, 1.); }`;
export function waterMat(kind, o, fog, cam) {
  const d = kind === 'lava' ? { LAVA: 1 } : kind === 'cloud' ? { CLOUD: 1 } : {};
  return new T.ShaderMaterial({ defines: d, uniforms: { time: { value: 0 }, deep: { value: lin(o.deep || '#103040', o.k || 1) }, shal: { value: lin(o.shal || '#2a6a70', o.k || 1) }, sky: { value: lin(o.sky || '#a0c0d0', o.skyK || 1) }, sunD: { value: o.sunD }, sunC: { value: lin(o.sunC || '#fff0d0', 6) }, fogC: { value: fog.color }, fogN: { value: fog.near }, fogF: { value: fog.far }, camP: { value: cam || new T.Vector3() }, edge: { value: new T.Vector2(...(o.edge || [0, 0])) } }, vertexShader: WV, fragmentShader: WF });
}
