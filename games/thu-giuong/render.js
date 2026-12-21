// Thủ Giường – bộ vẽ WebGL thuần: địa hình theo đoạn, mô hình, hạt, bầu trời, biển mây
// WebGL2 (khi có): mảng vân + mipmap + lọc dị hướng (hết nhấp nháy ở xa, không lem ô), bóng đổ mặt trời cho địa hình,
// sương mù trùng màu bầu trời. WebGL1: đường dự phòng đơn giản.
import { meshChunk } from './mesher.js';
import { CS } from './world.js';
import { m4, persp, viewYP, mul, invert, ident } from './math.js';

// màu bầu trời theo hướng nhìn – dùng chung cho trời, sương mù địa hình và mô hình (sương luôn khớp đường chân trời)
const SKYF = `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uBot; uniform vec3 uSunN; uniform vec3 uSunC; uniform float uNight;
vec3 skyCol(vec3 d){
  float y=d.y; vec3 c;
  if(y>0.0) c=mix(uHor,uTop,pow(min(y,1.0),0.55)); else c=mix(uHor,uBot,pow(min(-y*1.6,1.0),0.7));
  float sd=max(dot(d,uSunN),0.0);
  c+=uSunC*(pow(sd,10.0)*0.28+pow(sd,3.0)*0.06)*(1.0-uNight*0.55);
  return c;
}`;
// bóng đổ (chỉ WebGL2): PCF 4 mẫu trên phần cứng so sánh độ sâu
const SHF = `#ifdef GL2
precision highp sampler2DShadow;
uniform highp sampler2DShadow uShM; uniform mat4 uLVP; uniform float uShOn; uniform float uTexel;
float shadowAt(vec3 p, vec3 n, float ndl){
  if(uShOn<0.5 || ndl<=0.0) return 1.0;
  vec4 s=uLVP*vec4(p+n*0.07,1.0); vec3 q=s.xyz*0.5+0.5;
  if(q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0||q.z>1.0) return 1.0;
  float z=q.z-0.0012; float v;
  if(uShOn>1.5){ float r=uTexel*0.9; v=(texture(uShM,vec3(q.xy+vec2(-r,-r),z))+texture(uShM,vec3(q.xy+vec2(r,-r),z))+texture(uShM,vec3(q.xy+vec2(-r,r),z))+texture(uShM,vec3(q.xy+vec2(r,r),z)))*0.25; }
  else v=texture(uShM,vec3(q.xy,z));
  return mix(1.0, v, smoothstep(0.0,0.12,ndl));
}
#else
float shadowAt(vec3 p, vec3 n, float ndl){ return 1.0; }
#endif`;
const LIT = `uniform vec3 uL; uniform vec3 uAmbS; uniform vec3 uAmbG; uniform vec3 uTint;`;

const VS_T = `attribute vec3 aPos; attribute vec2 aUV; attribute float aTile; attribute float aLight;
uniform mat4 uVP;
varying vec2 vUV; varying float vTile; varying float vLight; varying vec3 vW;
void main(){ vUV=aUV; vTile=aTile; vLight=aLight; vW=aPos; gl_Position=uVP*vec4(aPos,1.0); }`;
const FS_T = `precision highp float;
#ifdef GL2
precision highp sampler2DArray;
uniform sampler2DArray uArr;
#else
uniform sampler2D uAtlas;
#endif
uniform vec3 uCam; uniform vec2 uFogR; uniform float uTrans; uniform float uDay; uniform vec3 uVoid; uniform float uAOk; uniform float uPix;
${SKYF}
${LIT}
${SHF}
varying vec2 vUV; varying float vTile; varying float vLight; varying vec3 vW;
void main(){
  vec3 rel=vW-uCam; float dist=length(rel);
#ifdef GL2
  // lọc điểm ảnh khử răng cưa: sắc nét ở gần, mượt (mipmap) ở xa, cạnh ô lặp đúng nhờ mảng vân
  vec4 c;
  if(uPix>0.5){ vec2 t=vUV*16.0; vec2 fw=min(max(fwidth(t),vec2(1e-4)),vec2(1.0)); vec2 sn=floor(t+0.5); vec2 tt=sn+clamp((t-sn)/fw,-0.5,0.5); c=textureGrad(uArr,vec3(tt/16.0,vTile),dFdx(vUV),dFdy(vUV)); }
  else c=texture(uArr,vec3(vUV,vTile));
  vec3 n=cross(dFdx(vW),dFdy(vW)); vec3 an=abs(n);
  n = an.y>=an.x && an.y>=an.z ? vec3(0.0,sign(n.y),0.0) : an.x>=an.z ? vec3(sign(n.x),0.0,0.0) : vec3(0.0,0.0,sign(n.z));
  if(dot(n,rel)>0.0) n=-n;
#else
  vec2 tl=vec2(mod(vTile,16.0), floor(vTile/16.0));
  vec4 c=texture2D(uAtlas,(tl*16.0+clamp(fract(vUV)*16.0,0.01,15.99))/256.0);
  vec3 n=vec3(0.0,1.0,0.0);
#endif
  if(uTrans<0.5 && c.a<0.5) discard;
  vec3 col;
  if(vLight>1.5) col=c.rgb*(vLight-0.75);
  else {
#ifdef GL2
    if(uPix<0.5){ col=c.rgb*uTint*(vLight*uDay+0.08); } else {
    float base = n.y>0.5 ? 1.0 : n.y<-0.5 ? 0.5 : abs(n.x)>0.5 ? 0.8 : 0.66;
    float ao = clamp(vLight/base,0.0,1.0); ao = mix(1.0, ao, uAOk);
    float ndl = max(dot(n,uL),0.0);
    float sh = shadowAt(vW,n,ndl);
    vec3 amb = mix(uAmbG,uAmbS,n.y*0.5+0.5) * (abs(n.z)>0.5 ? 0.9 : 1.0);
    vec3 li = amb*ao + uSunC*ndl*sh*(0.55+0.45*ao);
    vec3 bp=floor(vW-n*0.5); float bh=fract(sin(dot(bp,vec3(12.9898,78.233,37.719)))*43758.5453);
    col = c.rgb*li*uTint*uDay*(0.98+0.04*bh); }
#else
    col=c.rgb*uTint*(vLight*uDay+0.08);
#endif
  }
  float fg=clamp((dist-uFogR.x)/(uFogR.y-uFogR.x),0.0,1.0); fg=fg*fg*(3.0-2.0*fg);
  float vd=clamp((20.0-vW.y)/22.0,0.0,1.0)*0.55;
  col=mix(col,uVoid,vd);
  if(fg>0.0) col=mix(col,skyCol(rel/max(dist,1e-3)),fg);
  gl_FragColor=vec4(col, uTrans>0.5? c.a*(1.0-fg*0.5) : 1.0);
}`;
// bóng đổ: chỉ ghi độ sâu (lá/kính lọc bằng kênh alpha)
const VS_SH = `attribute vec3 aPos; attribute vec2 aUV; attribute float aTile; uniform mat4 uLVP; varying vec2 vUV; varying float vTile;
void main(){ vUV=aUV; vTile=aTile; gl_Position=uLVP*vec4(aPos,1.0); }`;
const FS_SH = `precision mediump float; precision mediump sampler2DArray; uniform sampler2DArray uArr; varying vec2 vUV; varying float vTile;
void main(){ if(texture(uArr,vec3(fract(vUV),vTile)).a<0.5) discard; gl_FragColor=vec4(1.0); }`;
const VS_M = `attribute vec3 aPos; attribute vec3 aNorm; attribute vec2 aUV; attribute vec3 aCol;
uniform mat4 uVP; uniform mat4 uM; uniform vec4 uUVT; uniform vec3 uCam;
varying vec3 vN; varying vec2 vUV; varying vec3 vCol; varying vec3 vW;
void main(){ vec4 w=uM*vec4(aPos,1.0); vN=(uM*vec4(aNorm,0.0)).xyz; vUV=aUV*uUVT.xy+uUVT.zw; vCol=aCol; vW=w.xyz; gl_Position=uVP*w; }`;
const FS_M = `precision highp float;
uniform sampler2D uTex; uniform vec4 uTintM; uniform float uAlpha; uniform float uEmis; uniform vec2 uFogR; uniform float uDay; uniform vec3 uCam; uniform float uRim;
${SKYF}
${LIT}
${SHF}
varying vec3 vN; varying vec2 vUV; varying vec3 vCol; varying vec3 vW;
void main(){
  vec4 c=texture2D(uTex,vUV)*vec4(vCol,1.0);
  if(c.a<0.1) discard;
  vec3 n=normalize(vN); vec3 rel=vW-uCam; float dist=length(rel); vec3 v=-rel/max(dist,1e-3);
  float ndl=max(dot(n,uL),0.0);
  float sh=shadowAt(vW,n,ndl);
  vec3 li=mix(uAmbG,uAmbS,n.y*0.5+0.5)*1.05 + uSunC*ndl*sh;
  float rim=pow(1.0-max(dot(n,v),0.0),3.0)*uRim;
  vec3 col=c.rgb*mix(li*uTint*uDay+rim*uAmbS, vec3(1.0), uEmis);
  col=mix(col,uTintM.rgb,uTintM.a);
  float fg=clamp((dist-uFogR.x)/(uFogR.y-uFogR.x),0.0,1.0)*(1.0-uEmis*0.5);
  if(fg>0.0) col=mix(col,skyCol(-v),fg);
  gl_FragColor=vec4(col, c.a*uAlpha);
}`;
const VS_S = `attribute vec2 aP; varying vec2 vP; void main(){ vP=aP; gl_Position=vec4(aP,0.9999,1.0); }`;
const FS_S = `precision highp float;
uniform mat4 uInv; uniform float uTime;
${SKYF}
varying vec2 vP;
float h(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453); }
void main(){
  vec4 p=uInv*vec4(vP,1.0,1.0); vec3 d=normalize(p.xyz/p.w);
  vec3 col=skyCol(d);
  float sd=max(dot(d,uSunN),0.0);
  // đĩa mặt trời/mặt trăng có viền mềm + quầng
  float disc=smoothstep(0.9985,0.9993,sd);
  col=mix(col, uNight>0.5? vec3(1.0,0.86,0.8) : vec3(1.0,0.97,0.88)*1.25, disc*(uNight>0.5?0.85:1.0));
  col+=uSunC*pow(sd,180.0)*0.5;
  if(uNight>0.5 && d.y>0.0){ vec3 q=floor(d*180.0); float s=h(q); if(s>0.996) col+=vec3(0.9,0.85,1.0)*(s-0.996)*220.0*d.y*(0.6+0.4*sin(uTime*2.0+s*90.0)); }
  // nhiễu hạt rất nhẹ chống vệt dải màu
  col+= (h(vec3(gl_FragCoord.xy,1.0))-0.5)/255.0;
  gl_FragColor=vec4(col,1.0);
}`;
const VS_C = `attribute vec2 aP; uniform mat4 uVP; uniform vec3 uCam; uniform float uY; varying vec2 vW; varying vec3 vRel;
void main(){ vec3 w=vec3(uCam.x+aP.x*420.0, uY, uCam.z+aP.y*420.0); vW=w.xz; vRel=w-uCam; gl_Position=uVP*vec4(w,1.0); }`;
const FS_C = `precision highp float;
uniform float uTime; uniform vec3 uCol; uniform vec3 uShade;
${SKYF}
varying vec2 vW; varying vec3 vRel;
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p=vW*0.05+vec2(uTime*0.02,uTime*0.008);
  float v=n2(p)*0.5+n2(p*2.03+3.1)*0.25+n2(p*4.1-1.7)*0.15+n2(p*8.3+5.3)*0.1;
  float a=smoothstep(0.44,0.6,v);
  float hi=smoothstep(0.5,0.78,v);
  vec3 col=mix(uShade,uCol,0.5+hi*0.5);
  float L=length(vRel); float fg=clamp(L/380.0,0.0,1.0);
  gl_FragColor=vec4(mix(col,uHor,fg*0.85),a*(1.0-fg*fg)*0.97);
}`;

// GLSL 100 → 300 es khi có WebGL2 (bật các khối #ifdef GL2)
function conv(src, frag, gl2) {
  if (!gl2) return src;
  let s = src.replace(/\battribute\b/g, 'in').replace(/\btexture2D\b/g, 'texture').replace(/\bvarying\b/g, frag ? 'in' : 'out');
  if (frag) { s = s.replace(/gl_FragColor/g, 'oCol'); s = s.replace(/(precision highp float;|precision mediump float;)/, '$1\nout vec4 oCol;'); }
  return '#version 300 es\n#define GL2 1\n' + s;
}
function sh(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function prog(gl, vs, fs, gl2) {
  const p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, conv(vs, false, gl2))); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, conv(fs, true, gl2))); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const o = { p, a: {}, u: {} };
  const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < na; i++) { const n = gl.getActiveAttrib(p, i).name; o.a[n] = gl.getAttribLocation(p, n); }
  const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < nu; i++) { const n = gl.getActiveUniform(p, i).name; o.u[n] = gl.getUniformLocation(p, n); }
  return o;
}
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

export class Renderer {
  constructor(canvas) {
    const opt = { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    let gl = null, gl2 = false;
    try { gl = canvas.getContext('webgl2', opt); gl2 = !!gl; } catch (e) { gl = null; }
    if (gl2) { try { this.PT = prog(gl, VS_T, FS_T, true); } catch (e) { console.warn('webgl2 terrain', e); } }
    if (!gl || !this.PT) { gl2 = false; gl = gl || canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt); }
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl; this.cv = canvas; this.gl2 = gl2;
    if (!this.PT) this.PT = prog(gl, VS_T, FS_T, gl2);
    this.PM = prog(gl, VS_M, FS_M, gl2); this.PS = prog(gl, VS_S, FS_S, gl2); this.PC = prog(gl, VS_C, FS_C, gl2);
    if (gl2) this.PSH = prog(gl, VS_SH, FS_SH, true);
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    this.chunks = new Map();
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.plane = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.plane); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    this.dyn = gl.createBuffer(); this.dynI = gl.createBuffer();
    this.VP = m4(); this.V = m4(); this.P = m4(); this.tmp = m4(); this.inv = m4(); this.M = m4(); this.LVP = m4();
    this.time = 0; this.env = null; this.cam = [0, 0, 0];
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    this.planes = new Float32Array(24);
    // trình vẽ phần mềm (không có GPU): luôn dùng mức Mượt
    try { const di = gl.getExtension('WEBGL_debug_renderer_info'); const rn = di ? String(gl.getParameter(di.UNMASKED_RENDERER_WEBGL)) : ''; this.soft = /swiftshader|llvmpipe|software|softpipe/i.test(rn) && !/[?&]hq\b/.test(location.search); } catch (e) { this.soft = false; }
    this.q = -1; this.setQuality(1);
    this.shDirty = true; this.shLast = 0; this.shOK = false;
    if (gl2) { // ô bóng giả 1×1 (luôn sáng) để bộ lấy mẫu bóng không bao giờ trỏ vào vân rỗng
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, new Uint32Array([0xffffffff]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); this.shDummy = t;
    }
  }
  // 0 = mượt (không bóng đổ, lọc dị hướng thấp) · 1 = đẹp · 2 = sắc nét nhất
  setQuality(q) {
    q = q == null ? 1 : q | 0; if (this.soft) q = 0; if (q === this.q) return; this.q = q;
    this.anisoN = this.aniso ? Math.min([1, 4, 16][q] || 4, this.gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1) : 0;
    if (this.arr) this.texParams();
    this.shSize = this.gl2 ? [0, 2048, 3072][q] : 0; this.freeShadow(); this.shDirty = true;
  }
  // mượt: 1 lần đọc vân (gần nhất + mipmap gần nhất) · đẹp/sắc nét: lọc ba chiều + dị hướng + khử răng cưa điểm ảnh
  texParams() {
    const gl = this.gl, lo = this.q === 0; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, lo ? gl.NEAREST_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, lo ? gl.NEAREST : gl.LINEAR);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.max(1, this.anisoN));
  }
  texture(canvas, nearest = true) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  updateTexture(t, canvas) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); }
  setAtlas(canvas) {
    this.atlas = this.texture(canvas);
    if (!this.gl2) return;
    // mảng vân 256 lớp 16×16: mỗi ô là một lớp riêng → lặp REPEAT đúng, mipmap không lem sang ô bên cạnh
    const gl = this.gl; const src = canvas.getContext('2d').getImageData(0, 0, 256, 256).data; const out = new Uint8Array(256 * 256 * 4);
    for (let t = 0; t < 256; t++) { const tx = (t % 16) * 16, ty = (t >> 4) * 16; for (let y = 0; y < 16; y++) { const si = ((ty + y) * 256 + tx) * 4; out.set(src.subarray(si, si + 64), (t * 256 + y * 16) * 4); } }
    // ô cắt (lá) & kính: tô màu điểm trong suốt bằng màu trung bình để mipmap không viền đen
    for (let t = 0; t < 256; t++) { const o = t * 1024; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < 256; i++) if (out[o + i * 4 + 3] > 8) { r += out[o + i * 4]; g += out[o + i * 4 + 1]; b += out[o + i * 4 + 2]; n++; } if (!n || n === 256) continue; for (let i = 0; i < 256; i++) if (out[o + i * 4 + 3] <= 8) { out[o + i * 4] = r / n; out[o + i * 4 + 1] = g / n; out[o + i * 4 + 2] = b / n; } }
    const a = this.arr || gl.createTexture(); this.arr = a; gl.bindTexture(gl.TEXTURE_2D_ARRAY, a);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 16, 16, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY); this.texParams();
  }
  // ---- địa hình ----
  clearChunks() { for (const c of this.chunks.values()) this.freeChunk(c); this.chunks.clear(); this.shDirty = true; this.bounds = null; }
  freeChunk(c) { const gl = this.gl; for (const k of ['opq', 'trn']) if (c[k]) { gl.deleteBuffer(c[k].vb); gl.deleteBuffer(c[k].ib); } }
  upload(m) { if (!m) return null; const gl = this.gl; const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); return { vb, ib, n: m.n }; }
  rebuild(world, budget = 1e9, cam = null) {
    if (!world.dirty.size) return 0;
    let list = [...world.dirty];
    if (cam && list.length > budget) { const cx = world.cx, cz = world.cz; list.sort((a, b) => dist(a) - dist(b)); function dist(k) { const x = k % cx, z = ((k / cx) | 0) % cz, y = (k / (cx * cz)) | 0; return Math.hypot(x * CS + 8 - cam[0], y * CS + 8 - cam[1], z * CS + 8 - cam[2]); } }
    let n = 0;
    for (const k of list) {
      if (n >= budget) break; world.dirty.delete(k); n++;
      const cx = k % world.cx, cz = ((k / world.cx) | 0) % world.cz, cy = (k / (world.cx * world.cz)) | 0;
      const old = this.chunks.get(k); if (old) this.freeChunk(old);
      const m = meshChunk(world, cx, cy, cz);
      if (!m || (!m.opq && !m.trn)) { this.chunks.delete(k); continue; }
      this.chunks.set(k, { opq: this.upload(m.opq), trn: this.upload(m.trn), x: cx * CS, y: cy * CS, z: cz * CS });
    }
    if (n) { this.shDirty = true; this.bounds = null; }
    return n;
  }
  // ---- máy ảnh ----
  setCamera(x, y, z, yaw, pitch, fov, asp, roll = 0) {
    persp(this.P, fov, asp, 0.08, 420); viewYP(this.V, x, y, z, yaw, pitch);
    if (roll) { const r = m4(); const c = Math.cos(roll), s = Math.sin(roll); r[0] = c; r[1] = s; r[4] = -s; r[5] = c; mul(this.V, r, this.V); }
    mul(this.VP, this.P, this.V); this.cam[0] = x; this.cam[1] = y; this.cam[2] = z;
    // mặt phẳng khung nhìn
    const m = this.VP, p = this.planes;
    const rows = [[3, 0, 1], [3, 0, -1], [3, 1, 1], [3, 1, -1], [3, 2, 1], [3, 2, -1]];
    rows.forEach(([a, b, s], i) => { for (let j = 0; j < 4; j++) p[i * 4 + j] = m[j * 4 + a] + s * m[j * 4 + b]; });
    // ma trận nghịch cho bầu trời (bỏ tịnh tiến)
    const vr = new Float32Array(this.V); vr[12] = vr[13] = vr[14] = 0; const pv = m4(); mul(pv, this.P, vr); invert(this.inv, pv);
  }
  boxVisible(x0, y0, z0, x1, y1, z1) {
    const p = this.planes;
    for (let i = 0; i < 6; i++) { const a = p[i * 4], b = p[i * 4 + 1], c = p[i * 4 + 2], d = p[i * 4 + 3]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + d < 0) return false; }
    return true;
  }
  // ---- môi trường ----
  // nhận thông số chủ đề từ main.js, suy ra màu nắng / ánh sáng môi trường cho cả địa hình và mô hình
  setEnv(e) {
    this.env = e; const night = !!e.night;
    const L = norm3(e.light || [0.45, 0.72, -0.5]); e.L = L; e.sunN = norm3(e.sunDir || L);
    const warm = night ? [0.62, 0.58, 0.95] : mixc([1.0, 0.93, 0.8], e.hor, 0.18);
    e.sunC = scl(warm, night ? 0.4 : 0.6);
    e.ambS = scl(mixc([1, 1, 1], e.top, night ? 0.5 : 0.35), night ? 0.66 : 0.64);
    e.ambG = scl(mixc([1, 1, 1], night ? [1.0, 0.5, 0.35] : e.hor, 0.45), night ? 0.46 : 0.42);
    e.sunGlow = night ? [0.9, 0.55, 0.5] : [1.0, 0.88, 0.62];
    this.shDirty = true;
  }
  skyU(P) {
    const gl = this.gl, e = this.env, U = P.u;
    gl.uniform3fv(U.uTop, e.top); gl.uniform3fv(U.uHor, e.hor); gl.uniform3fv(U.uBot, e.bot); gl.uniform3fv(U.uSunN, e.sunN); gl.uniform3fv(U.uSunC, e.sunGlow); gl.uniform1f(U.uNight, e.night ? 1 : 0);
  }
  litU(P, L) {
    const gl = this.gl, e = this.env, U = P.u;
    gl.uniform3fv(U.uL, L || e.L); gl.uniform3fv(U.uAmbS, L ? scl(e.ambS, 1.12) : e.ambS); gl.uniform3fv(U.uAmbG, L ? scl(e.ambG, 1.25) : e.ambG); gl.uniform3fv(U.uSunC, e.sunC); gl.uniform3fv(U.uTint, e.tint); gl.uniform1f(U.uDay, e.day);
    if (U.uShM) { const on = this.shOK && this.shSize > 0 && !L; gl.uniform1f(U.uShOn, on ? (this.q >= 2 ? 2 : 1) : 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (on && this.shTex) || this.shDummy); gl.uniform1i(U.uShM, 1); gl.uniformMatrix4fv(U.uLVP, false, this.LVP); gl.uniform1f(U.uTexel, 1 / (this.shSize || 1024)); gl.activeTexture(gl.TEXTURE0); }
  }
  // trời được vẽ SAU địa hình đặc (trong terrain(false)) ở độ sâu xa nhất → chỉ tô điểm ảnh trống, không vẽ đè thừa
  sky() { this.shadowPass(); this.skyPending = true; }
  drawSky() {
    this.skyPending = false;
    const gl = this.gl, P = this.PS; gl.useProgram(P.p); gl.depthMask(false);
    gl.uniformMatrix4fv(P.u.uInv, false, this.inv); this.skyU(P); gl.uniform1f(P.u.uTime, this.time);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(P.a.aP); gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(P.a.aP); gl.depthMask(true);
  }
  clouds() {
    const gl = this.gl, P = this.PC, e = this.env; gl.useProgram(P.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uCam, this.cam); gl.uniform1f(P.u.uY, e.clY); gl.uniform1f(P.u.uTime, this.time);
    gl.uniform3fv(P.u.uCol, e.cloud); gl.uniform3fv(P.u.uShade, e.cloudShade); this.skyU(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.plane); gl.enableVertexAttribArray(P.a.aP); gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disableVertexAttribArray(P.a.aP);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  // ---- bóng đổ mặt trời (WebGL2): một bản đồ độ sâu phủ cả thế giới, chỉ vẽ lại khi khối thay đổi ----
  freeShadow() { const gl = this.gl; if (this.shTex) gl.deleteTexture(this.shTex); if (this.shFB) gl.deleteFramebuffer(this.shFB); this.shTex = this.shFB = null; this.shOK = false; }
  worldBounds() {
    if (this.bounds) return this.bounds; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const c of this.chunks.values()) { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); z0 = Math.min(z0, c.z); x1 = Math.max(x1, c.x + CS); y1 = Math.max(y1, c.y + CS); z1 = Math.max(z1, c.z + CS); }
    return (this.bounds = x0 > x1 ? null : [x0, y0, z0, x1, y1, z1]);
  }
  shadowPass() {
    if (!this.gl2 || !this.shSize || !this.shDirty || !this.env || !this.arr) return;
    const now = performance.now(); if (this.shOK && now - this.shLast < 300) return;
    const b = this.worldBounds(); if (!b) return;
    const gl = this.gl, S = this.shSize;
    if (!this.shTex) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, S, S, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.shTex = t; this.shFB = fb; if (!ok) { this.shSize = 0; this.freeShadow(); return; }
    }
    // ma trận ánh sáng trực giao ôm khít vùng có khối
    const L = this.env.L, cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2;
    const f = [-L[0], -L[1], -L[2]]; let up = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    const r = norm3([f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]); up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, mnz = 1e9, mxz = -1e9;
    for (let i = 0; i < 8; i++) { const p = [i & 1 ? b[3] : b[0], i & 2 ? b[4] : b[1], i & 4 ? b[5] : b[2]]; const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz; const X = r[0] * dx + r[1] * dy + r[2] * dz, Y = up[0] * dx + up[1] * dy + up[2] * dz, Z = f[0] * dx + f[1] * dy + f[2] * dz; mnx = Math.min(mnx, X); mxx = Math.max(mxx, X); mny = Math.min(mny, Y); mxy = Math.max(mxy, Y); mnz = Math.min(mnz, Z); mxz = Math.max(mxz, Z); }
    const M = this.LVP, sx = 2 / (mxx - mnx), sy = 2 / (mxy - mny), sz = 2 / (mxz - mnz + 2);
    const ox = -(mxx + mnx) / 2, oy = -(mxy + mny) / 2, oz = -(mnz - 1);
    // hàng: X' = sx*(r·d + ox), Y' = sy*(up·d + oy), Z' = sz*(f·d + oz)*2-1 ; d = p - c
    const rowsM = [[r, sx, ox, 0], [up, sy, oy, 0], [f, sz, oz, -1]];
    rowsM.forEach(([a, s, o, k], j) => { M[j] = a[0] * s; M[4 + j] = a[1] * s; M[8 + j] = a[2] * s; M[12 + j] = s * (o - (a[0] * cx + a[1] * cy + a[2] * cz)) + k; });
    M[3] = M[7] = M[11] = 0; M[15] = 1;
    // vẽ độ sâu
    const vp = gl.getParameter(gl.VIEWPORT), sc = gl.isEnabled(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB); gl.viewport(0, 0, S, S); gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    const P = this.PSH, A = P.a; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uLVP, false, M);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr); gl.uniform1i(P.u.uArr, 0);
    gl.enableVertexAttribArray(A.aPos); gl.enableVertexAttribArray(A.aUV); gl.enableVertexAttribArray(A.aTile);
    for (const c of this.chunks.values()) for (const m of [c.opq, c.trn]) {
      if (!m) continue; gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 28, 12); gl.vertexAttribPointer(A.aTile, 1, gl.FLOAT, false, 28, 20);
      gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    }
    gl.disableVertexAttribArray(A.aPos); gl.disableVertexAttribArray(A.aUV); gl.disableVertexAttribArray(A.aTile);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(vp[0], vp[1], vp[2], vp[3]); if (sc) gl.enable(gl.SCISSOR_TEST);
    this.shOK = true; this.shDirty = false; this.shLast = now;
  }
  terrain(trans) {
    const gl = this.gl, P = this.PT, e = this.env; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uCam, this.cam);
    gl.activeTexture(gl.TEXTURE0);
    if (this.gl2) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr); gl.uniform1i(P.u.uArr, 0); } else { gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.uniform1i(P.u.uAtlas, 0); }
    gl.uniform2f(P.u.uFogR, e.fogN, e.fogF); gl.uniform1f(P.u.uTrans, trans ? 1 : 0); gl.uniform1f(P.u.uDay, e.day); gl.uniform3fv(P.u.uTint, e.tint); gl.uniform3fv(P.u.uVoid, e.bot);
    if (P.u.uAOk) gl.uniform1f(P.u.uAOk, this.q === 0 ? 0.85 : 1); if (P.u.uPix) gl.uniform1f(P.u.uPix, this.q === 0 ? 0 : 1);
    this.skyU(P); if (this.gl2) this.litU(P);
    const A = P.a; gl.enableVertexAttribArray(A.aPos); gl.enableVertexAttribArray(A.aUV); gl.enableVertexAttribArray(A.aTile); gl.enableVertexAttribArray(A.aLight);
    if (trans) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    let drawn = 0;
    for (const c of this.chunks.values()) {
      const m = trans ? c.trn : c.opq; if (!m) continue;
      if (!this.boxVisible(c.x, c.y, c.z, c.x + CS, c.y + CS, c.z + CS)) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 28, 12);
      gl.vertexAttribPointer(A.aTile, 1, gl.FLOAT, false, 28, 20); gl.vertexAttribPointer(A.aLight, 1, gl.FLOAT, false, 28, 24);
      gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); drawn++;
    }
    gl.disableVertexAttribArray(A.aPos); gl.disableVertexAttribArray(A.aUV); gl.disableVertexAttribArray(A.aTile); gl.disableVertexAttribArray(A.aLight);
    if (trans) { gl.disable(gl.BLEND); gl.depthMask(true); }
    if (!trans && this.skyPending) this.drawSky();
    return drawn;
  }
  // ---- mô hình ----
  mesh(data) { // data: {v: Float32Array (11 float/đỉnh), i: Uint16Array}
    const gl = this.gl; const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data.v, gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.i, gl.STATIC_DRAW);
    return { vb, ib, n: data.i.length };
  }
  beginModels(vp = this.VP, cam = this.cam) {
    const gl = this.gl, P = this.PM, e = this.env; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniform3fv(P.u.uCam, cam);
    gl.uniform2f(P.u.uFogR, e.fogN, e.fogF);
    // góc nhìn thứ nhất: mô hình ở toạ độ máy ảnh → xoay hướng nắng vào không gian nhìn, tắt bóng đổ
    let L = null; if (vp !== this.VP) { const V = this.V, l = e.L; L = norm3([V[0] * l[0] + V[4] * l[1] + V[8] * l[2], V[1] * l[0] + V[5] * l[1] + V[9] * l[2], V[2] * l[0] + V[6] * l[1] + V[10] * l[2]]); }
    this.skyU(P); this.litU(P, L); gl.uniform1f(P.u.uRim, L ? 0.12 : 0.28);
    gl.uniform1i(P.u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    const A = P.a; gl.enableVertexAttribArray(A.aPos); gl.enableVertexAttribArray(A.aNorm); gl.enableVertexAttribArray(A.aUV); gl.enableVertexAttribArray(A.aCol);
    this.curTex = null; this.st = { tint: null, alpha: -1, emis: -1, uvt: null };
    this.model({ tint: [0, 0, 0, 0], alpha: 1, emis: 0, uvt: [1, 1, 0, 0] });
  }
  model(o) { const gl = this.gl, U = this.PM.u; if (o.tint) gl.uniform4fv(U.uTintM, o.tint); if (o.alpha != null) gl.uniform1f(U.uAlpha, o.alpha); if (o.emis != null) gl.uniform1f(U.uEmis, o.emis); if (o.uvt) gl.uniform4fv(U.uUVT, o.uvt); }
  draw(mesh, M, tex) {
    const gl = this.gl, P = this.PM, A = P.a;
    if (tex !== this.curTex) { gl.bindTexture(gl.TEXTURE_2D, tex); this.curTex = tex; }
    gl.uniformMatrix4fv(P.u.uM, false, M);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(A.aNorm, 3, gl.FLOAT, false, 44, 12);
    gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(A.aCol, 3, gl.FLOAT, false, 44, 32);
    gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0);
  }
  // lưới động (hạt, dây...) – v: Float32Array 11 float/đỉnh
  drawDyn(v, nv, idx, ni, M, tex) {
    const gl = this.gl, P = this.PM, A = P.a;
    if (tex !== this.curTex) { gl.bindTexture(gl.TEXTURE_2D, tex); this.curTex = tex; }
    gl.uniformMatrix4fv(P.u.uM, false, M || ident(this.M));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, nv * 11), gl.STREAM_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.dynI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx.subarray(0, ni), gl.STREAM_DRAW);
    gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(A.aNorm, 3, gl.FLOAT, false, 44, 12);
    gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(A.aCol, 3, gl.FLOAT, false, 44, 32);
    gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
  }
  endModels() { const gl = this.gl, A = this.PM.a; gl.disableVertexAttribArray(A.aPos); gl.disableVertexAttribArray(A.aNorm); gl.disableVertexAttribArray(A.aUV); gl.disableVertexAttribArray(A.aCol); }
}
