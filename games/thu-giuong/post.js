// Thủ Giường – hậu kỳ (chỉ WebGL2, mức Sắc nét nhất): khử răng cưa MSAA vào khung riêng → toả sáng (bloom 2 tầng) +
// tia nắng xuyên tán lá (làm mờ xuyên tâm từ mặt trời, bị khối che theo kênh alpha: trời ghi alpha 0) + tối góc nhẹ.
// Mọi bước phụ chạy ở 1/2 – 1/8 độ phân giải → rẻ; tắt hẳn ở Mượt / Đẹp và WebGL1.
const VS = `attribute vec2 aP; varying vec2 vU; void main(){ vU=aP*0.5+0.5; gl_Position=vec4(aP,0.0,1.0); }`;
// lọc sáng (1/2): 4 mẫu song tuyến = hộp 4×4 → không nhấp nháy; alpha = phần trời (nguồn tia nắng)
const FS_PRE = `precision highp float; uniform sampler2D uS; uniform vec2 uTx; uniform float uThr; varying vec2 vU;
void main(){ vec4 a=texture2D(uS,vU+vec2(-uTx.x,-uTx.y)), b=texture2D(uS,vU+vec2(uTx.x,-uTx.y)), c=texture2D(uS,vU+vec2(-uTx.x,uTx.y)), d=texture2D(uS,vU+vec2(uTx.x,uTx.y));
  vec4 s=(a+b+c+d)*0.25; float l=dot(s.rgb,vec3(0.2126,0.7152,0.0722)); float th=mix(0.95,uThr,s.a); float k=clamp((l-th)/(1.0-th+1e-3),0.0,1.0); k*=k; // trời sáng đều: ngưỡng cao hơn → chỉ quầng mặt trời toả, không loá cả bầu trời
  gl_FragColor=vec4(s.rgb*k, 1.0-s.a); }`;
// mờ Gauss tách đôi 9 nhịp bằng 5 lần đọc song tuyến
const FS_BLUR = `precision highp float; uniform sampler2D uS; uniform vec2 uD; varying vec2 vU;
void main(){ vec3 c=texture2D(uS,vU).rgb*0.2270270;
  c+=(texture2D(uS,vU+uD*1.3846154).rgb+texture2D(uS,vU-uD*1.3846154).rgb)*0.3162162;
  c+=(texture2D(uS,vU+uD*3.2307692).rgb+texture2D(uS,vU-uD*3.2307692).rgb)*0.0702703;
  gl_FragColor=vec4(c,1.0); }`;
// tia nắng: lấy mẫu dọc tia về phía mặt trời trên ảnh 1/2 (alpha = trời lộ ra), suy giảm dần
const FS_RAY = `precision highp float; uniform sampler2D uS; uniform vec2 uSun; uniform float uAsp; varying vec2 vU;
void main(){ vec2 d=(vU-uSun)*(0.9/28.0); vec2 uv=vU; float acc=0.0, w=1.0;
  for(int i=0;i<28;i++){ uv-=d; vec2 o=(uv-uSun)*vec2(uAsp,1.0); acc+=texture2D(uS,uv).a*exp(-dot(o,o)*12.0)*w; w*=0.955; }
  gl_FragColor=vec4(vec3(acc/15.6),1.0); }`;
const FS_COMP = `precision highp float; uniform sampler2D uS; uniform sampler2D uB1; uniform sampler2D uB2; uniform sampler2D uR;
uniform float uBloom; uniform vec3 uRayC; uniform float uVig; varying vec2 vU;
void main(){ vec3 c=texture2D(uS,vU).rgb;
  vec3 b=texture2D(uB1,vU).rgb*0.55+texture2D(uB2,vU).rgb*0.75;
  c+=b*uBloom; c+=uRayC*texture2D(uR,vU).r;
  vec2 p=vU-0.5; c*=1.0-uVig*smoothstep(0.18,0.62,dot(p,p)*1.6);
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))-0.5)/255.0;
  gl_FragColor=vec4(c,1.0); }`;

export class Post {
  constructor(r, mkProg) {
    this.r = r; const gl = r.gl; this.gl = gl;
    this.P = { pre: mkProg(VS, FS_PRE), blur: mkProg(VS, FS_BLUR), ray: mkProg(VS, FS_RAY), comp: mkProg(VS, FS_COMP) };
    this.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    this.w = this.h = 0; this.ok = false; this.suns = [];
  }
  tex(w, h) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb, w, h };
  }
  free() {
    const gl = this.gl;
    for (const k of ['S', 'A', 'B', 'C', 'D', 'E', 'R']) { const o = this[k]; if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.fb); this[k] = null; } }
    if (this.msFB) { gl.deleteFramebuffer(this.msFB); gl.deleteRenderbuffer(this.msC); gl.deleteRenderbuffer(this.msZ); this.msFB = null; }
    this.w = this.h = 0; this.ok = false;
  }
  alloc(w, h) {
    const gl = this.gl; this.free(); this.w = w; this.h = h;
    // khung cảnh: MSAA (nếu có) → phân giải vào S; không có MSAA thì vẽ thẳng vào S + bộ đệm sâu
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const rc = gl.createRenderbuffer(), rz = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rc);
    if (this.samples > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.RGBA8, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rz);
    if (this.samples > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rz);
    const ok1 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    this.msFB = fb; this.msC = rc; this.msZ = rz;
    const h2 = (v, k) => Math.max(1, Math.round(v / k));
    this.S = this.tex(w, h); this.A = this.tex(h2(w, 2), h2(h, 2));
    this.B = this.tex(h2(w, 4), h2(h, 4)); this.C = this.tex(h2(w, 4), h2(h, 4)); this.R = this.tex(h2(w, 4), h2(h, 4));
    this.D = this.tex(h2(w, 8), h2(h, 8)); this.E = this.tex(h2(w, 8), h2(h, 8));
    const ok2 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    this.ok = ok1 && ok2; if (!this.ok) this.free();
    return this.ok;
  }
  // bắt đầu khung: trả về true nếu cảnh đang vẽ vào khung riêng
  begin(w, h) {
    this.suns.length = 0;
    if (w !== this.w || h !== this.h || !this.msFB) { if (this.failed || !this.alloc(w, h)) { this.failed = true; return false; } }
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.msFB); return true;
  }
  // mỗi khung nhìn ghi vị trí mặt trời trên màn hình (main.js gọi setCamera cho từng khung) – chỉ dùng khi 1 khung
  sun(vp, sx, sy, vis, col) { if (this.suns.length < 4) this.suns.push({ vp, sx, sy, vis, col }); }
  pass(P, dst, src, set) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
    if (dst) gl.viewport(0, 0, dst.w, dst.h); else gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(P.p); let unit = 0;
    for (const k in src) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, src[k].t); gl.uniform1i(P.u[k], unit); unit++; }
    if (set) set(P.u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  end(o) {
    const gl = this.gl, r = this.r, w = this.w, h = this.h;
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.S.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    if (r.bindVao) r.bindVao(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, r.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const bl = o.bloom == null ? 0.55 : o.bloom;
    this.pass(this.P.pre, this.A, { uS: this.S }, (u) => { gl.uniform2f(u.uTx, 1 / w, 1 / h); gl.uniform1f(u.uThr, o.thr || 0.72); });
    const blur = (a, b, steps) => { for (let i = 0; i < steps; i++) { this.pass(this.P.blur, b, { uS: a }, (u) => gl.uniform2f(u.uD, 1 / a.w, 0)); this.pass(this.P.blur, a, { uS: b }, (u) => gl.uniform2f(u.uD, 0, 1 / a.h)); } };
    this.pass(this.P.blur, this.B, { uS: this.A }, (u) => gl.uniform2f(u.uD, 0.5 / this.A.w, 0.5 / this.A.h)); blur(this.B, this.C, 1);
    this.pass(this.P.blur, this.D, { uS: this.B }, (u) => gl.uniform2f(u.uD, 0.5 / this.B.w, 0.5 / this.B.h)); blur(this.D, this.E, 1);
    // tia nắng: một khung nhìn, mặt trời phía trước và không quá xa mép
    const s = this.suns.length === 1 ? this.suns[0] : null; let ray = 0;
    if (s && s.vis > 0 && o.rays !== 0) {
      ray = s.vis * (o.rays == null ? 1 : o.rays);
      this.pass(this.P.ray, this.R, { uS: this.A }, (u) => { gl.uniform2f(u.uSun, s.sx, s.sy); gl.uniform1f(u.uAsp, w / h); });
    }
    const rc = s ? s.col : [0, 0, 0];
    this.pass(this.P.comp, null, { uS: this.S, uB1: this.B, uB2: this.D, uR: this.R }, (u) => { gl.uniform1f(u.uBloom, bl); gl.uniform3f(u.uRayC, rc[0] * ray, rc[1] * ray, rc[2] * ray); gl.uniform1f(u.uVig, o.vig == null ? 0.22 : o.vig); });
    gl.disableVertexAttribArray(0);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0);
  }
}
