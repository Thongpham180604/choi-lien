// Thủ Giường – bộ vẽ WebGL thuần: địa hình theo đoạn, mô hình, hạt, bầu trời, biển mây
import { meshChunk } from './mesher.js';
import { CS } from './world.js';
import { m4, persp, viewYP, mul, invert, ident } from './math.js';

const VS_T = `attribute vec3 aPos; attribute vec2 aUV; attribute float aTile; attribute float aLight;
uniform mat4 uVP; uniform vec3 uCam;
varying vec2 vUV; varying float vTile; varying float vLight; varying float vDist; varying float vY;
void main(){ vUV=aUV; vTile=aTile; vLight=aLight; vec3 d=aPos-uCam; vDist=length(d); vY=aPos.y; gl_Position=uVP*vec4(aPos,1.0); }`;
const FS_T = `precision highp float;
uniform sampler2D uAtlas; uniform vec3 uFog; uniform vec2 uFogR; uniform float uTrans; uniform float uDay; uniform vec3 uTint; uniform vec3 uVoid;
varying vec2 vUV; varying float vTile; varying float vLight; varying float vDist; varying float vY;
void main(){
  vec2 t=vec2(mod(vTile,16.0), floor(vTile/16.0));
  vec2 f=fract(vUV);
  vec4 c=texture2D(uAtlas,(t*16.0+clamp(f*16.0,0.01,15.99))/256.0);
  if(uTrans<0.5 && c.a<0.5) discard;
  vec3 col;
  if(vLight>1.5) col=c.rgb*(vLight-0.75); else col=c.rgb*uTint*(vLight*uDay+0.08);
  float fg=clamp((vDist-uFogR.x)/(uFogR.y-uFogR.x),0.0,1.0); fg=fg*fg*(3.0-2.0*fg);
  float vd=clamp((20.0-vY)/22.0,0.0,1.0)*0.55;
  col=mix(col,uVoid,vd);
  gl_FragColor=vec4(mix(col,uFog,fg), uTrans>0.5? c.a*(1.0-fg*0.5) : 1.0);
}`;
const VS_M = `attribute vec3 aPos; attribute vec3 aNorm; attribute vec2 aUV; attribute vec3 aCol;
uniform mat4 uVP; uniform mat4 uM; uniform vec4 uUVT; uniform vec3 uCam;
varying vec3 vN; varying vec2 vUV; varying vec3 vCol; varying float vDist;
void main(){ vec4 w=uM*vec4(aPos,1.0); vN=(uM*vec4(aNorm,0.0)).xyz; vUV=aUV*uUVT.xy+uUVT.zw; vCol=aCol; vDist=length(w.xyz-uCam); gl_Position=uVP*w; }`;
const FS_M = `precision mediump float;
uniform sampler2D uTex; uniform vec4 uTint; uniform float uAlpha; uniform float uEmis; uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uL; uniform float uDay; uniform vec3 uSky;
varying vec3 vN; varying vec2 vUV; varying vec3 vCol; varying float vDist;
void main(){
  vec4 c=texture2D(uTex,vUV)*vec4(vCol,1.0);
  if(c.a<0.1) discard;
  vec3 n=normalize(vN);
  float l=0.42+max(dot(n,uL),0.0)*0.62+max(n.y,0.0)*0.08;
  vec3 col=c.rgb*mix(l*uDay*uSky+0.06, vec3(1.0), uEmis);
  col=mix(col,uTint.rgb,uTint.a);
  float fg=clamp((vDist-uFogR.x)/(uFogR.y-uFogR.x),0.0,1.0);
  gl_FragColor=vec4(mix(col,uFog,fg*(1.0-uEmis*0.5)), c.a*uAlpha);
}`;
const VS_S = `attribute vec2 aP; varying vec2 vP; void main(){ vP=aP; gl_Position=vec4(aP,0.9999,1.0); }`;
const FS_S = `precision highp float;
uniform mat4 uInv; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uBot; uniform vec3 uSun; uniform float uNight; uniform float uTime;
varying vec2 vP;
float h(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453); }
void main(){
  vec4 p=uInv*vec4(vP,1.0,1.0); vec3 d=normalize(p.xyz/p.w);
  float y=d.y; vec3 col;
  if(y>0.0) col=mix(uHor,uTop,pow(y,0.55)); else col=mix(uHor,uBot,pow(min(-y*1.6,1.0),0.7));
  float sd=max(dot(d,normalize(uSun)),0.0);
  col+=vec3(1.0,0.9,0.7)*(pow(sd,900.0)*(1.0-uNight)*1.6+pow(sd,12.0)*0.22*(1.0-uNight*0.6));
  if(uNight>0.5 && y>0.0){ vec3 q=floor(d*180.0); float s=h(q); if(s>0.996) col+=vec3(0.9,0.85,1.0)*(s-0.996)*220.0*y*(0.6+0.4*sin(uTime*2.0+s*90.0)); }
  gl_FragColor=vec4(col,1.0);
}`;
const VS_C = `attribute vec2 aP; uniform mat4 uVP; uniform vec3 uCam; uniform float uY; varying vec2 vW; varying vec3 vRel;
void main(){ vec3 w=vec3(uCam.x+aP.x*420.0, uY, uCam.z+aP.y*420.0); vW=w.xz; vRel=w-uCam; gl_Position=uVP*vec4(w,1.0); }`;
const FS_C = `precision highp float;
uniform float uTime; uniform vec3 uCol; uniform vec3 uFog; uniform vec3 uShade;
varying vec2 vW; varying vec3 vRel;
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p=vW*0.05+vec2(uTime*0.02,uTime*0.008);
  float v=n2(p)*0.5+n2(p*2.03+3.1)*0.25+n2(p*4.1-1.7)*0.15+n2(p*8.3+5.3)*0.1;
  float a=smoothstep(0.44,0.6,v);
  float hi=smoothstep(0.5,0.78,v);
  vec3 col=mix(uShade,uCol,0.5+hi*0.5);
  float fg=clamp(length(vRel)/380.0,0.0,1.0);
  gl_FragColor=vec4(mix(col,uFog,fg*0.8),a*(1.0-fg*fg)*0.97);
}`;

function sh(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function prog(gl, vs, fs) {
  const p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const o = { p, a: {}, u: {} };
  const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < na; i++) { const n = gl.getActiveAttrib(p, i).name; o.a[n] = gl.getAttribLocation(p, n); }
  const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < nu; i++) { const n = gl.getActiveUniform(p, i).name; o.u[n] = gl.getUniformLocation(p, n); }
  return o;
}

export class Renderer {
  constructor(canvas) {
    const opt = { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    const gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt);
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl; this.cv = canvas;
    this.PT = prog(gl, VS_T, FS_T); this.PM = prog(gl, VS_M, FS_M); this.PS = prog(gl, VS_S, FS_S); this.PC = prog(gl, VS_C, FS_C);
    this.chunks = new Map();
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.plane = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.plane); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    this.dyn = gl.createBuffer(); this.dynI = gl.createBuffer();
    this.VP = m4(); this.V = m4(); this.P = m4(); this.tmp = m4(); this.inv = m4(); this.M = m4();
    this.time = 0; this.env = null; this.cam = [0, 0, 0];
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    this.planes = new Float32Array(24);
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
  setAtlas(canvas) { this.atlas = this.texture(canvas); }
  // ---- địa hình ----
  clearChunks() { const gl = this.gl; for (const c of this.chunks.values()) this.freeChunk(c); this.chunks.clear(); }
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
  setEnv(e) { this.env = e; }
  sky() {
    const gl = this.gl, P = this.PS, e = this.env; gl.useProgram(P.p); gl.depthMask(false);
    gl.uniformMatrix4fv(P.u.uInv, false, this.inv); gl.uniform3fv(P.u.uTop, e.top); gl.uniform3fv(P.u.uHor, e.hor); gl.uniform3fv(P.u.uBot, e.bot); gl.uniform3fv(P.u.uSun, e.sunDir); gl.uniform1f(P.u.uNight, e.night ? 1 : 0); gl.uniform1f(P.u.uTime, this.time);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(P.a.aP); gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(P.a.aP); gl.depthMask(true);
  }
  clouds() {
    const gl = this.gl, P = this.PC, e = this.env; gl.useProgram(P.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uCam, this.cam); gl.uniform1f(P.u.uY, e.clY); gl.uniform1f(P.u.uTime, this.time);
    gl.uniform3fv(P.u.uCol, e.cloud); gl.uniform3fv(P.u.uShade, e.cloudShade); gl.uniform3fv(P.u.uFog, e.hor);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.plane); gl.enableVertexAttribArray(P.a.aP); gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disableVertexAttribArray(P.a.aP);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  terrain(trans) {
    const gl = this.gl, P = this.PT, e = this.env; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uCam, this.cam);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.uniform1i(P.u.uAtlas, 0);
    gl.uniform3fv(P.u.uFog, e.fog); gl.uniform2f(P.u.uFogR, e.fogN, e.fogF); gl.uniform1f(P.u.uTrans, trans ? 1 : 0); gl.uniform1f(P.u.uDay, e.day); gl.uniform3fv(P.u.uTint, e.tint); gl.uniform3fv(P.u.uVoid, e.bot);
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
    gl.uniform3fv(P.u.uFog, e.fog); gl.uniform2f(P.u.uFogR, e.fogN, e.fogF); gl.uniform3fv(P.u.uL, e.light); gl.uniform1f(P.u.uDay, e.day); gl.uniform3fv(P.u.uSky, e.tint);
    gl.uniform1i(P.u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    const A = P.a; gl.enableVertexAttribArray(A.aPos); gl.enableVertexAttribArray(A.aNorm); gl.enableVertexAttribArray(A.aUV); gl.enableVertexAttribArray(A.aCol);
    this.curTex = null; this.st = { tint: null, alpha: -1, emis: -1, uvt: null };
    this.model({ tint: [0, 0, 0, 0], alpha: 1, emis: 0, uvt: [1, 1, 0, 0] });
  }
  model(o) { const gl = this.gl, U = this.PM.u; if (o.tint) gl.uniform4fv(U.uTint, o.tint); if (o.alpha != null) gl.uniform1f(U.uAlpha, o.alpha); if (o.emis != null) gl.uniform1f(U.uEmis, o.emis); if (o.uvt) gl.uniform4fv(U.uUVT, o.uvt); }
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
