// Sân khấu: WebGL2, hậu kỳ tự viết (một bộ đệm HDR → toả sáng → gộp màu), tự hạ độ phân giải để giữ khung hình mượt.
import * as T from '../vendor/three.min.js';
import { LOOKS } from './looks.js';

// Bốn mức chất lượng. px: tỉ lệ điểm ảnh tối đa; ms: khử răng cưa; sh: bóng đổ; leaf: lá rơi
// ao: số mẫu che khuất môi trường (0 = tắt) · rays: tia nắng màn hình · hfog: sương tầng thấp · det: chi tiết bề mặt thủ tục (gỗ, đá, rêu, ướt)
export const QUALITY = {
  thap: { name: 'Thấp', px: 1, ms: 0, sh: 512, bloom: 0, leaf: 40, part: 0.5, depth: 0, minPx: 0.55, fol: 0.45, ao: 0, rays: 0, hfog: 0, det: 0 },
  vua: { name: 'Vừa', px: 1.25, ms: 2, sh: 1024, bloom: 3, leaf: 90, part: 0.8, depth: 1, minPx: 0.65, fol: 0.75, ao: 0, rays: 0, hfog: 1, det: 1 },
  cao: { name: 'Cao', px: 1.6, ms: 4, sh: 2048, bloom: 4, leaf: 150, part: 1, depth: 1, minPx: 0.75, fol: 1, ao: 6, rays: 1, hfog: 1, det: 2 },
  sieu: { name: 'Siêu', px: 2, ms: 4, sh: 3072, bloom: 5, leaf: 220, part: 1.2, depth: 1, minPx: 0.9, fol: 1, ao: 10, rays: 1, hfog: 1, det: 2 }
};
const VS = 'out vec2 vUv; void main(){ vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUv*2.-1., 0., 1.); }';
const HEAD = 'precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tA;';
// thu nhỏ toả sáng: lượt đầu lọc ngưỡng mềm + trung bình Karis (điểm quá sáng / nhiều lớp năng lượng chồng nhau không nhoè thành mảng trắng)
const DOWN = HEAD + `uniform vec2 px; uniform float thr; vec3 g(vec2 d){ vec3 c = min(texture(tA, vUv + d*px).rgb, vec3(16.)); if (thr > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(thr, thr*1.9, l); c /= 1. + .25*max(l - 2., 0.); } return c; }
void main(){ o = vec4((g(vec2(0.))*4. + g(vec2(-1.,-1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,1.)) + g(vec2(1.,1.)))*.125, 1.); }`;
const UP = HEAD + `uniform sampler2D tB; uniform vec2 px; uniform float k; vec3 g(vec2 d){ return texture(tA, vUv + d*px).rgb; }
void main(){ vec3 c = (g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)) + 2.*(g(vec2(-1.,1.))+g(vec2(1.,1.))+g(vec2(-1.,-1.))+g(vec2(1.,-1.))))/12.; o = vec4(texture(tB, vUv).rgb + c*k, 1.); }`;
// tia nắng màn hình (độ phân giải 1/4): đi từ điểm ảnh về phía mặt trời, cộng phần trời sáng không bị che (độ sâu = 1)
const RAYS = HEAD + `uniform sampler2D tDepth; uniform vec2 sun; uniform float len;
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec2 d = (sun - vUv)*len/float(RN); vec2 uv = vUv + d*hash(gl_FragCoord.xy); float a = 0., w = 1.;
  for (int i = 0; i < RN; i++) { uv += d; vec2 e = step(vec2(0.), uv)*step(uv, vec2(1.)); float m = step(.99995, texture(tDepth, uv).r)*e.x*e.y; vec3 c = texture(tA, uv).rgb; a += m*min(dot(c, vec3(.3,.59,.11)), 5.)*w; w *= .94; }
  float f = smoothstep(1.6, .1, length((vUv - sun)*vec2(1.3, 1.))); o = vec4(vec3(a/float(RN)*f), 1.); }`;
const COMP = HEAD + `uniform sampler2D tBloom, tDepth, tRays; uniform vec2 px, projK; uniform float bloom, expo, vig, time, near, far, red, fade, desat, speed, aoK, aoR, hp, gSat, gCon, gShK, rayK; uniform vec2 focus; uniform vec3 hfC, hfS, sunV, rayC, gSh, gHi; uniform vec4 hf; uniform mat4 camW;
float ld(vec2 u){ float z = texture(tDepth, u).r*2.-1.; return 2.*near*far/(far+near - z*(far-near)); }
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec3 aces(vec3 v){ v *= .78; v = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.432951)+.238081; v = a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
// ACES theo kênh làm mọi thứ rất sáng ngả trắng; trộn một phần ánh xạ giữ sắc (theo kênh lớn nhất) cho vùng sáng gắt → luồng năng lượng chồng nhau vẫn giữ màu
vec3 tone(vec3 v){ vec3 a = aces(v); float m = max(v.r, max(v.g, v.b)); if (m < 1e-4) return a; vec3 b = v*(aces(vec3(m)).g/m); return mix(a, b, smoothstep(.85, 5., m)*hp); }
vec3 vpos(vec2 u, float z){ return vec3((u*2.-1.)*projK*z, -z); }
void main(){ vec2 uv = vUv; vec3 c = texture(tA, uv).rgb;
#ifdef SPEED
  if (speed > .01) { vec2 d = (uv - focus)*speed*.035; c = (c + texture(tA, uv-d).rgb + texture(tA, uv-d*2.).rgb + texture(tA, uv-d*3.).rgb)*.25; }
#endif
#if defined(AO) || defined(HFOG)
  float z0 = ld(uv); vec3 P = vpos(uv, z0);
#endif
#ifdef AO
  if (z0 < 60.) { vec3 n = normalize(cross(dFdx(P), dFdy(P))); if (dot(n, P) > 0.) n = -n; float an = hash(gl_FragCoord.xy)*6.283, ao = 0.; vec2 r = aoR/(2.*z0*projK); r = min(r, vec2(.07)*vec2(projK.y/projK.x, 1.));
    for (int i = 0; i < AO; i++) { float t = (float(i) + .5)/float(AO); an += 2.39996; vec2 su = uv + vec2(cos(an), sin(an))*r*sqrt(t); vec3 v = vpos(su, ld(su)) - P; float l = length(v); ao += max(dot(v, n)/(l + 1e-4) - .12, 0.)*smoothstep(aoR*2.4, aoR*.6, l); }
    c *= 1. - aoK*clamp(ao/float(AO)*2.8, 0., .9); }
#endif
#ifdef BLOOM
  c += texture(tBloom, uv).rgb*bloom;
#endif
#ifdef RAYS
  c += texture(tRays, uv).r*rayC*rayK;
#endif
#ifdef HFOG
  { vec3 rd = (camW*vec4(P, 0.)).xyz; float dist = min(length(rd), hf.w); rd = normalize(rd); float cy = camW[3].y - hf.y, b = hf.z, ry = abs(rd.y) < 1e-3 ? 1e-3 : rd.y;
    float f = hf.x/b*exp(-cy*b)*(1. - exp(-dist*ry*b))/ry; f = 1. - exp(-max(f, 0.)); vec3 fc = mix(hfC, hfS, pow(max(dot(rd, sunV), 0.), 6.)); c = mix(c, fc, clamp(f, 0., .92)); }
#endif
  c *= expo; float v = length((vUv-.5)*vec2(1.05,1.18));
#ifdef INK
  c = c/(1.+max(c-.82, 0.)*.9);
  #ifdef DEPTH
  vec2 w = px*(1.15 + .9*noise(vUv/px*.021)); float z = ld(uv), a = ld(uv+vec2(w.x,0)), b = ld(uv-vec2(w.x,0)), d = ld(uv+vec2(0,w.y)), e = ld(uv-vec2(0,w.y));
  float k = abs(a+b-2.*z)+abs(d+e-2.*z); float ed = smoothstep(.012, .05, k/z) * smoothstep(75., 14., z); ed *= .38 + .62*noise(vUv/px*.05+7.); c = mix(c, vec3(.075,.06,.055), ed*.82);
  #endif
  float pn = noise(vUv/px*.5)*.5 + noise(vUv/px*.13)*.3 + noise(vUv/px*.021)*.2; c *= .93 + .13*pn; c = mix(c, c*vec3(.80,.74,.64), smoothstep(.42,.95, v + .10*noise(vUv*5.))*vig*2.2);
  c = pow(clamp(c,0.,1.), vec3(1./2.2));
#else
  c *= 1. - vig*smoothstep(.3, 1., v); c = tone(c); c = pow(c, vec3(1./2.2)); c = mix(c, c*c*(3.-2.*c), gCon); float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, gSat);
  c += (gSh-1.)*(1.-l)*gShK; c *= mix(vec3(1.), gHi, smoothstep(.35, 1., l));
#endif
  float l2 = dot(c, vec3(.3,.59,.11)); c = mix(c, vec3(l2), desat); c = mix(c, vec3(.62,.05,.03), red*smoothstep(.34,.85,v)); c *= fade; c += (hash(gl_FragCoord.xy + fract(time)*61.) - .5)/255.; o = vec4(c, 1.); }`;
// Hậu kỳ theo đấu trường (env.applyLights → stage.setGrade): hp giữ sắc vùng sáng, con/sat tương phản–bão hoà, sh/hi sắc vùng tối/sáng,
// ao độ đậm che khuất, hf sương tầng thấp [mật độ, độ cao gốc, độ giảm theo cao, tầm xa], hfC màu sương (null = màu sương cảnh), rays độ mạnh tia nắng
export const GRADE0 = { hp: 0.6, con: 0.3, sat: 1.1, sh: [0.985, 0.93, 1.04], shK: 0.12, hi: [1, 1, 1], ao: 0.85, aoR: 0.7, hf: [0.018, 0, 0.45, 90], hfC: null, hfK: 1, hfS: null, rays: 0.5 };

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!globalThis.__CH3D_KEEP }); if (!gl) throw new Error('webgl2');
    const r = this.r = new T.WebGLRenderer({ canvas, context: gl }); r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = false; r.setPixelRatio(1);
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(34, 16 / 9, 0.1, 420); this.aspect = 16 / 9; this.wind = { x: 1.4, z: 0.5 }; this.look = LOOKS.vohiep; this.q = QUALITY.cao; this.qid = 'cao'; this.auto = true; this.scale = 1; this.ft = 16; this.fps = 60; this.hold = 0; this.good = 0;
    this.sun = new T.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = -6.4; c.right = 6.4; c.top = 6; c.bottom = -4.6; c.near = 1; c.far = 44; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.022; this.sunDir = new T.Vector3(-0.62, 0.5, 0.42).normalize(); this.scene.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight(0xffffff, 0x888888, 1); this.scene.add(this.hemi); this.scene.fog = new T.Fog(0xffffff, 20, 100);
    this.u = { red: 0, fade: 1, desat: 0, speed: 0, focus: new T.Vector2(0.5, 0.5) }; this.tri = new T.BufferGeometry(); this.tri.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); this.quad = new T.Mesh(this.tri); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.OrthographicCamera();
    const mk = (fs, uniforms, defines) => new T.RawShaderMaterial({ glslVersion: '300 es', vertexShader: 'precision highp float;\n' + VS, fragmentShader: fs, uniforms, defines: defines || {}, depthTest: false, depthWrite: false }); this.mk = mk;
    this.mDown = mk(DOWN, { tA: { value: null }, px: { value: new T.Vector2() }, thr: { value: 0 } }); this.mUp = mk(UP, { tA: { value: null }, tB: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } }); this.mips = []; this.ups = []; this.grade = { ...GRADE0 }; this.gc = {}; this.raysOn = 0;
    this._v = new T.Vector3(); this._m = new T.Matrix4();
    this.lost = false; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.alloc(); });
    this.w = 2; this.h = 2; this.setLook('vohiep');
  }
  setLook(id) {
    const L = this.look = LOOKS[id] || LOOKS.vohiep; this.sun.color.set(L.sun); this.sun.intensity = L.sunI; this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.gnd); this.hemi.intensity = L.hemiI; const F = this.scene.fog; F.color.set(L.fog); F.near = L.fogN; F.far = L.fogF; this.compile(); if (this.w > 2) this.alloc();
  }
  setQuality(id) { this.qid = id; this.q = QUALITY[id] || QUALITY.vua; this.scale = 1; const s = this.sun.shadow; if (s.mapSize.x !== this.q.sh) { s.mapSize.set(this.q.sh, this.q.sh); if (s.map) { s.map.dispose(); s.map = null; } } this.compile(); this.alloc(); }
  compile() { const L = this.look, Q = this.q, d = {}, pbr = !L.toon && Q.depth; if (L.toon) d.INK = 1; if (Q.bloom) d.BLOOM = 1; if (Q.depth && L.toon) d.DEPTH = 1; if (Q.ms) d.SPEED = 1; if (pbr && Q.ao) d.AO = Q.ao; if (pbr && Q.hfog) d.HFOG = 1; if (pbr && Q.rays) d.RAYS = 1; const v = (x) => ({ value: x }); if (this.mC) this.mC.dispose();
    this.mC = this.mk(COMP, { tA: v(null), tBloom: v(null), tDepth: v(null), tRays: v(null), px: v(new T.Vector2()), projK: v(new T.Vector2(1, 1)), bloom: v(L.bloom), expo: v(L.exposure), vig: v(L.vig), time: v(0), near: v(0.1), far: v(420), red: v(0), fade: v(1), desat: v(0), speed: v(0), focus: v(this.u.focus),
      aoK: v(0.8), aoR: v(0.55), hp: v(0.6), gSat: v(1.1), gCon: v(0.3), gShK: v(0.12), rayK: v(0), hfC: v(new T.Vector3()), hfS: v(new T.Vector3()), sunV: v(new T.Vector3(0, 1, 0)), rayC: v(new T.Vector3(1, 0.9, 0.7)), gSh: v(new T.Vector3(1, 1, 1)), gHi: v(new T.Vector3(1, 1, 1)), hf: v(new T.Vector4(0, 0, 1, 90)), camW: v(new T.Matrix4()) }, d);
    if (this.mRays) { this.mRays.dispose(); this.mRays = null; } if (d.RAYS) this.mRays = this.mk(RAYS, { tA: v(null), tDepth: v(null), sun: v(new T.Vector2(0.5, 0.5)), len: v(0.9) }, { RN: Q.rays > 1 ? 32 : 22 }); this.applyGrade(); }
  // hậu kỳ theo đấu trường: g = phần ghi đè của GRADE0 (xem trên); gọi lại sau mỗi lần đổi đấu trường
  setGrade(g) { this.grade = { ...GRADE0, ...(g || {}) }; this.applyGrade(); }
  applyGrade() { const G = this.grade, u = this.mC && this.mC.uniforms; if (!u) return; const col = (x, out) => { if (Array.isArray(x)) out.set(x[0], x[1], x[2]); else { const C = new T.Color(x); out.set(C.r, C.g, C.b); } };
    u.hp.value = G.hp; u.gCon.value = G.con; u.gSat.value = G.sat; u.gShK.value = G.shK; col(G.sh, u.gSh.value); col(G.hi, u.gHi.value); u.aoK.value = G.ao; u.aoR.value = G.aoR; u.hf.value.set(...G.hf);
    const lin = (x, k, out) => { const C = new T.Color(x); out.set(C.r * k, C.g * k, C.b * k); }; const fog = this.scene.fog ? '#' + this.scene.fog.color.getHexString() : '#888888'; lin(G.hfC || fog, G.hfK, u.hfC.value); lin(G.hfS || this.sun.color.getHex(), (G.hfK || 1) * 1.6, u.hfS.value); lin(this.sun.color.getHex(), 1, u.rayC.value); this.rayK = G.rays; }
  resize(w, h, dpr) { this.cw = w; this.ch = h; this.dpr = dpr || 1; this.aspect = w / h; this.cam.aspect = this.aspect; this.cam.updateProjectionMatrix(); this.alloc(); }
  alloc() {
    if (!this.cw) return; const px = Math.min(this.dpr, this.q.px) * this.scale, cap = Math.sqrt(Math.min(1, 3.7e6 / (this.cw * this.ch * px * px))); const w = Math.max(2, Math.round(this.cw * px * cap)), h = Math.max(2, Math.round(this.ch * px * cap)); if (w === this.w && h === this.h && this.rt && this.rt.samples === this.q.ms && this.rtL === this.look.id + this.qid) return;
    this.w = w; this.h = h; this.rtL = this.look.id + this.qid; this.r.setSize(w, h, false); if (this.rt) { if (this.rt.depthTexture) this.rt.depthTexture.dispose(); this.rt.dispose(); } for (const m of this.mips) m.dispose(); for (const m of this.ups) m.dispose(); this.mips = []; this.ups = []; if (this.rtRays) { this.rtRays.dispose(); this.rtRays = null; }
    if (this.hdr === undefined) { const gl = this.r.getContext(); this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); } // không có bộ đệm số thực → LDR (toả sáng yếu hơn) thay vì hỏng
    const o = { type: this.hdr ? T.HalfFloatType : T.UnsignedByteType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }; this.rt = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.q.ms }); if (this.q.depth && (this.look.toon || this.q.ao || this.q.hfog || this.q.rays)) { this.rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); }
    let a = w >> 1, b = h >> 1; for (let i = 0; i < this.q.bloom && a > 6 && b > 6; i++) { this.mips.push(new T.WebGLRenderTarget(a, b, o)); if (i) this.ups.push(new T.WebGLRenderTarget(this.mips[i - 1].width, this.mips[i - 1].height, o)); a >>= 1; b >>= 1; }
    if (this.q.rays && !this.look.toon) this.rtRays = new T.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
  }
  // tự điều chỉnh độ phân giải theo thời gian khung hình thật
  govern(ms) {
    this.ft += (Math.min(ms, 120) - this.ft) * 0.08; this.fps = 1000 / this.ft; if (!this.auto) return; this.hold -= ms; if (this.hold > 0) return;
    if (this.ft > 18.6 && this.scale > this.q.minPx) { this.scale = Math.max(this.q.minPx, this.scale * (this.ft > 27 ? 0.8 : 0.9)); this.hold = 1100; this.good = 0; this.alloc(); }
    else if (this.ft < 17.3 && this.scale < 1) { this.good += ms; if (this.good > 6500) { this.scale = Math.min(1, this.scale * 1.07); this.good = 0; this.hold = 1600; this.alloc(); } } else this.good = 0;
    if (this.ft > 24 && this.scale <= this.q.minPx + 0.001) { this.bad = (this.bad || 0) + 1100; this.hold = 1100; if (this.bad > 4400) { this.bad = 0; const k = Object.keys(QUALITY), i = k.indexOf(this.qid); if (i > 0 && this.onDrop) this.onDrop(k[i - 1]); } } else this.bad = 0;
  }
  pass(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.qs, this.qc); }
  focusSun(x, z) { const s = this.sun, t = s.shadow.mapSize.x / 12.8; const rx = Math.round(x * t) / t, rz = Math.round(z * t) / t; s.target.position.set(rx, 0.8, rz); s.position.copy(this.sunDir).multiplyScalar(22).add(s.target.position); }
  render(time) {
    if (this.lost || !this.rt) return; const r = this.r, L = this.look; r.info.reset(); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam); this.sceneCalls = r.info.render.calls; this.sceneTris = r.info.render.triangles;
    const M = this.mips, n = M.length; if (n) { let src = this.rt.texture, sw = this.w, sh = this.h; for (let i = 0; i < n; i++) { this.mDown.uniforms.tA.value = src; this.mDown.uniforms.px.value.set(1 / sw, 1 / sh); this.mDown.uniforms.thr.value = i ? 0 : L.thr; this.pass(this.mDown, M[i]); src = M[i].texture; sw = M[i].width; sh = M[i].height; }
      for (let i = n - 2; i >= 0; i--) { const u = this.mUp.uniforms; u.tA.value = src; u.px.value.set(1 / sw, 1 / sh); u.tB.value = M[i].texture; u.k.value = 0.95; this.pass(this.mUp, this.ups[i]); src = this.ups[i].texture; sw = this.ups[i].width; sh = this.ups[i].height; } this.mC.uniforms.tBloom.value = src; this.mC.uniforms.bloom.value = L.bloom / n * 1.8; }
    const u = this.mC.uniforms; u.tA.value = this.rt.texture; if (this.rt.depthTexture) u.tDepth.value = this.rt.depthTexture; const cm = this.cam;
    if (!L.toon && this.rt.depthTexture) { const ty = Math.tan(cm.fov * Math.PI / 360) / (cm.zoom || 1); u.projK.value.set(ty * cm.aspect, ty); u.camW.value.copy(cm.matrixWorld); u.sunV.value.copy(this.sunDir); }
    u.rayK.value = 0; if (this.mRays && this.rtRays && this.rayK > 0) { const p = this._v.copy(this.sunDir).multiplyScalar(100).add(cm.position).project(cm), fw = this._v2 || (this._v2 = new T.Vector3()); cm.getWorldDirection(fw); const vis = fw.dot(this.sunDir);
      if (vis > 0.05 && Math.abs(p.x) < 5 && Math.abs(p.y) < 5) { const m = this.mRays.uniforms; m.tA.value = this.rt.texture; m.tDepth.value = this.rt.depthTexture; m.sun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); this.pass(this.mRays, this.rtRays); u.tRays.value = this.rtRays.texture; u.rayK.value = this.rayK * Math.min(1, (vis - 0.05) * 4) * (1 - Math.max(0, Math.max(Math.abs(p.x), Math.abs(p.y)) - 1) / 4.2); } } u.px.value.set(1 / this.w, 1 / this.h); u.time.value = time % 97; u.near.value = this.cam.near; u.far.value = this.cam.far; u.red.value = this.u.red; u.fade.value = this.u.fade; u.desat.value = this.u.desat; u.speed.value = this.u.speed; this.pass(this.mC, null);
  }
}
