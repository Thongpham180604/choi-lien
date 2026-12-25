// Bed War – bộ vẽ WebGL thuần: địa hình theo đoạn, mô hình, hạt, bầu trời, biển mây
// WebGL2 (khi có): mảng vân + mipmap + lọc dị hướng (hết nhấp nháy ở xa, không lem ô), bóng đổ mặt trời cho địa hình,
// sương mù trùng màu bầu trời. WebGL1: đường dự phòng đơn giản.
import { meshChunk, LIGHT_LEM, LIGHT_HUE } from './mesher.js';
import { flushLight, emitters } from './light.js';
const HUE_RGB = [[1.0, 0.66, 0.34], [0.32, 0.78, 1.0], [1.0, 0.36, 0.88], [0.42, 1.0, 0.55]], Z3 = new Float32Array(3); // [tggfx] màu đèn (khớp trình đổ bóng địa hình)
import { CS, SEA_Y } from './world.js';
import { Post } from './post.js';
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
// [w31gfx] toạ độ bóng tính sẵn ở shader đỉnh (phép chiếu trực giao → nội suy tuyến tính là chính xác): mỗi điểm ảnh bớt 1 phép nhân ma trận
float shadowC(vec4 s){
  if(uShOn<0.5 || s.w<=0.0) return 1.0;
  vec3 q=s.xyz; if(q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0||q.z>1.0) return 1.0;
  float z=q.z-0.0012; float v;
  if(uShOn>1.5){ float r=uTexel*0.9; v=(texture(uShM,vec3(q.xy+vec2(-r,-r),z))+texture(uShM,vec3(q.xy+vec2(r,-r),z))+texture(uShM,vec3(q.xy+vec2(-r,r),z))+texture(uShM,vec3(q.xy+vec2(r,r),z)))*0.25; }
  else v=texture(uShM,vec3(q.xy,z));
  return mix(1.0, v, s.w);
}
#else
float shadowAt(vec3 p, vec3 n, float ndl){ return 1.0; }
float shadowC(vec4 s){ return 1.0; }
#endif`;
// [tgB] chỉnh màu kiểu phim nhẹ (tăng sống động + đường cong S mềm) – áp cho MỌI bề mặt (địa hình, mô hình, trời, mây, biển)
// nên sương mù vẫn khớp đường chân trời; vài phép tính/điểm ảnh, uGrade = 0 tắt hẳn
const GRD = `uniform float uGrade;
vec3 grade(vec3 c){ if(uGrade<0.01) return c; vec3 x=clamp(c,0.0,1.0); float l=dot(x,vec3(0.2126,0.7152,0.0722)); x=clamp(mix(vec3(l),x,1.0+0.16*uGrade),0.0,1.0); return mix(x,x*x*(3.0-2.0*x),0.24*uGrade); }`;
const LIT = `uniform vec3 uL; uniform vec3 uAmbS; uniform vec3 uAmbG; uniform vec3 uTint;`;

// [tgB] aTile = ô + 256·mã mặt (mesher.js): pháp tuyến chính xác cho mọi mức · cây cỏ / lá đung đưa theo gió (chỉ shader đỉnh)
// VLIT (mức Mượt + WebGL1): ánh nắng theo hướng + bầu trời/mặt đất + sương mù tính theo đỉnh → shader điểm ảnh chỉ còn 1 lần đọc vân + 1 phép nhân
const VS_T = `attribute vec3 aPos; attribute vec2 aUV; attribute float aTile; attribute float aLight;
uniform mat4 uVP; uniform float uTimeT; uniform vec3 uCam; uniform float uSway; uniform vec2 uFogR; uniform float uDay; uniform float uBL; uniform float uAOk;
${SKYF}
${LIT}
varying vec2 vUV; varying float vTile; varying float vLight; varying vec3 vW; varying vec3 vBL; varying vec3 vN; varying vec4 vFog;
#if defined(GL2) && (!defined(VLIT) || defined(VSH))
#define SHC 1
uniform mat4 uLVP; varying vec4 vSC;
#endif
#if defined(GL2) && defined(VLIT)
uniform sampler2D uNz;
#endif
#if defined(VLIT) && !defined(VSH)
varying vec3 vLF;
#else
varying vec3 vA; varying vec3 vS;
#endif
void main(){ vUV=aUV;
  float code=floor(aTile/256.0+0.002); vTile=aTile-code*256.0; float leaf=0.0; if(code>7.5){ code-=8.0; leaf=1.0; }
  vec3 n = code<0.5 ? vec3(1.0,0.0,0.0) : code<1.5 ? vec3(-1.0,0.0,0.0) : code<2.5 ? vec3(0.0,1.0,0.0) : code<3.5 ? vec3(0.0,-1.0,0.0) : code<4.5 ? vec3(0.0,0.0,1.0) : code<5.5 ? vec3(0.0,0.0,-1.0) : vec3(0.0,1.0,0.0);
  vec3 p=aPos;
  if(code<5.5 && dot(n,aPos-uCam)>0.0) n=-n; // mặt nhìn từ phía sau (kính, cột, hộp thấp không loại mặt sau)
  // gió: ngọn cỏ/hoa lắc (gốc đứng yên), lá rung rất nhẹ – chỉ phụ thuộc vị trí → các khối lá liền nhau không hở khe
  if(uSway>0.0){
    if(code>6.5){ float ph=aPos.x*0.73+aPos.z*0.51; float g=sin(uTimeT*0.55+aPos.x*0.045+aPos.z*0.03); p.x+=(sin(uTimeT*1.9+ph)*0.05+g*0.045)*uSway; p.z+=(cos(uTimeT*1.45+ph*1.3)*0.04+g*0.025)*uSway; }
    else if(leaf>0.5){ float ph=dot(aPos,vec3(0.61,0.93,0.37)); p+=vec3(sin(uTimeT*1.7+ph),sin(uTimeT*1.3+ph*1.7)*0.5,cos(uTimeT*1.5+ph*1.2))*(0.018*uSway); }
  }
  vW=p; vN=n;
  // [tggfx] giải mã ánh sáng khối: aLight = nền + 8·(mức 0..36 + 64·màu)
  { float lc=floor(aLight/8.0); vLight=aLight-lc*8.0; float hu=floor(lc/64.0); float lv=(lc-hu*64.0)/36.0;
    vec3 hc = hu<0.5 ? vec3(1.0,0.66,0.34) : hu<1.5 ? vec3(0.32,0.78,1.0) : hu<2.5 ? vec3(1.0,0.36,0.88) : vec3(0.42,1.0,0.55);
    vBL = hc*(lv*(0.45+0.75*lv)); }
  // màu sương theo hướng nhìn (đổi chậm → tính theo đỉnh); hệ số sương: VLIT theo đỉnh, còn lại tính lại theo điểm ảnh
#ifdef VLIT
  { vec3 rel=p-uCam; float dist=length(rel); float fg=clamp((dist-uFogR.x)/(uFogR.y-uFogR.x),0.0,1.0); vFog=vec4(skyCol(rel/max(dist,1e-3)), fg*fg*(3.0-2.0*fg)); }
#else
  vFog=vec4(0.0);
#endif
  // [tgB] chiếu sáng: mặt phẳng có pháp tuyến cố định + AO nội suy tuyến tính → phần trời/đất và nắng tính theo đỉnh là CHÍNH XÁC,
  // shader điểm ảnh chỉ còn nhân bóng đổ (mức Đẹp+) – nhanh hơn nhiều mà hình như cũ
  { float base = code>5.5 ? 1.0 : n.y>0.5 ? 1.0 : n.y<-0.5 ? 0.5 : abs(n.x)>0.5 ? 0.8 : 0.66;
    float ao = mix(1.0, clamp(vLight/base,0.0,1.0), uAOk);
    float ndl = code>5.5 ? 0.35+0.65*max(uL.y,0.0) : max(dot(n,uL),0.0);
    vec3 amb = mix(uAmbG,uAmbS,n.y*0.5+0.5) * (abs(n.z)>0.5 ? 0.9 : 1.0);
    vec3 A = amb*ao*uTint*uDay, S = uSunC*ndl*(0.55+0.45*ao)*uTint*uDay;
#if defined(GL2) && defined(VLIT)
    // [w31gfx] mức Mượt: biến thiên màu theo vùng (như mức Đẹp) đọc 1 lần mỗi ĐỈNH thay vì mỗi điểm ảnh → mặt đất rộng hết lặp ô đều đặn, gần như miễn phí
    { float mv=texture2D(uNz,(p.xz+p.y*vec2(0.37,0.21))*0.0123).r; float k=0.9+0.2*mv; A*=k; S*=k; }
#endif
#ifdef SHC
    { vec4 sc=uLVP*vec4(p+n*0.07,1.0); vSC=vec4(sc.xyz*0.5+0.5, smoothstep(0.0,0.12,dot(n,uL))); }
#endif
#ifdef VSH
    vA=A; vS=S;
#elif defined(VLIT)
    vec3 lf = A+S;
    lf+=vBL*uBL*(1.0-0.45*clamp(dot(lf,vec3(0.3333)),0.0,1.0)); vec3 hi=max(lf-vec3(0.85),vec3(0.0)); vLF=lf-hi+hi/(1.0+hi*2.2);
#else
    vA=A; vS=S;
#endif
  }
  // [world] ô động: thác nước (64) / dung nham (65) cuộn dọc
  if(abs(vTile-64.0)<0.5) vUV.y-=uTimeT*1.7; else if(abs(vTile-65.0)<0.5) vUV.y-=uTimeT*0.45;
  gl_Position=uVP*vec4(p,1.0); }`;
const FS_T = `#ifdef GRAD
#extension GL_OES_standard_derivatives : enable
#extension GL_EXT_shader_texture_lod : enable
#endif
precision highp float;
#ifdef GL2
precision highp sampler2DArray;
uniform sampler2DArray uArr;
#else
uniform sampler2D uAtlas;
#endif
uniform vec3 uCam; uniform vec2 uFogR; uniform float uTrans; uniform vec3 uVoid; uniform float uPix; uniform float uBL;
${GRD}
varying vec2 vUV; varying float vTile; varying float vLight; varying vec3 vW; varying vec3 vBL; varying vec3 vN; varying vec4 vFog;
#if defined(GL2) && (!defined(VLIT) || defined(VSH))
#define SHC 1
varying vec4 vSC;
#endif
#ifdef VSH
varying vec3 vA; varying vec3 vS;
${SHF}
#elif defined(VLIT)
varying vec3 vLF;
#else
uniform sampler2D uNz; uniform vec3 uL;
varying vec3 vA; varying vec3 vS;
${SKYF}
${SHF}
#endif
void main(){
#ifdef GL2
  // lọc điểm ảnh khử răng cưa: sắc nét ở gần, mượt (mipmap) ở xa, cạnh ô lặp đúng nhờ mảng vân
  vec4 c;
#ifdef VLIT
  c=texture(uArr,vec3(vUV,vTile));
#else
  if(uPix>0.5){ vec2 t=vUV*16.0; vec2 fw=min(max(fwidth(t),vec2(1e-4)),vec2(1.0)); vec2 sn=floor(t+0.5); vec2 tt=sn+clamp((t-sn)/fw,-0.5,0.5); c=textureGrad(uArr,vec3(tt/16.0,vTile),dFdx(vUV),dFdy(vUV)); }
  else c=texture(uArr,vec3(vUV,vTile));
#endif

#else
  float ti=floor(vTile+0.5); vec2 tl=vec2(mod(ti,16.0), floor(ti/16.0)); // [tg] làm tròn chỉ số ô (nội suy varying lệch 86.9999 → lấy nhầm ô bên cạnh = nhiễu màu cam)
#ifdef GRAD
  // WebGL1: atlas có mipmap riêng + đạo hàm liên tục của vUV (không lấy theo fract → không vệt ở mép ô), giới hạn mức ≤ 4 (1 ô = 1 điểm ảnh) để không lem sang ô khác
  vec2 gx=dFdx(vUV)*0.0625, gy=dFdy(vUV)*0.0625; float gm=max(length(gx),length(gy)); if(gm>0.0625){ gx*=0.0625/gm; gy*=0.0625/gm; }
  vec4 c=texture2DGradEXT(uAtlas,(tl*16.0+clamp(fract(vUV)*16.0,0.01,15.99))/256.0,gx,gy);
#else
  vec4 c=texture2D(uAtlas,(tl*16.0+clamp(fract(vUV)*16.0,0.01,15.99))/256.0);
#endif
#endif
  if(uTrans<0.5 && c.a<0.5) discard;
  vec3 col;
#ifdef VSH
  // [w31gfx] mức Mượt + WebGL2: bóng đổ mặt trời 1 lần đọc (so sánh độ sâu có lọc tuyến tính của phần cứng = PCF 2×2 miễn phí)
  if(vLight>1.5) col=c.rgb*(vLight-0.75);
  else { vec3 lf=vA+vS*shadowC(vSC); lf+=vBL*uBL*(1.0-0.45*clamp(dot(lf,vec3(0.3333)),0.0,1.0)); vec3 hi=max(lf-vec3(0.85),vec3(0.0)); col=c.rgb*(lf-hi+hi/(1.0+hi*2.2)); }
  float fg=vFog.w;
#elif defined(VLIT)
  col = vLight>1.5 ? c.rgb*(vLight-0.75) : c.rgb*vLF;
  float fg=vFog.w;
#else
  if(vLight>1.5) col=c.rgb*(vLight-0.75);
  else {
#ifdef SHC
    float sh = shadowC(vSC);
#else
    float sh = shadowAt(vW,vN,dot(vN,uL));
#endif
    // [tgB] biến thiên lớn theo vùng (vân nhiễu lặp, 1 lần đọc) + lệch nhẹ từng khối → mặt đất rộng không còn lặp ô đều đặn
    vec3 bp=floor(vW-vN*0.5); float bh=fract(sin(dot(bp,vec3(12.9898,78.233,37.719)))*43758.5453);
    float mv=texture2D(uNz,(vW.xz+vW.y*vec2(0.37,0.21))*0.0123).r;
    vec3 lf = (vA+vS*sh)*((0.98+0.04*bh)*(0.9+0.2*mv));
    // [tggfx] vũng sáng ấm/màu quanh đèn – cộng vào hệ số chiếu sáng rồi nén phần vượt 0,85 (tường sát đèn không bị cháy trắng)
    lf+=vBL*uBL*(1.0-0.45*clamp(dot(lf,vec3(0.3333)),0.0,1.0)); vec3 hi=max(lf-vec3(0.85),vec3(0.0)); lf=lf-hi+hi/(1.0+hi*2.2);
    col=c.rgb*lf;
  }
  vec3 rel=vW-uCam; float dist=length(rel); float fg=clamp((dist-uFogR.x)/(uFogR.y-uFogR.x),0.0,1.0); fg=fg*fg*(3.0-2.0*fg);
#endif
  col=mix(col,uVoid,clamp((20.0-vW.y)/22.0,0.0,1.0)*0.55);
#ifdef VLIT
  col=mix(col,vFog.rgb,fg);
#else
  if(fg>0.0) col=mix(col,skyCol(rel/max(dist,1e-3)),fg); // chỉ điểm ảnh trong sương mới tính màu trời
#endif
  gl_FragColor=vec4(grade(col), uTrans>0.5? c.a*(1.0-fg*0.5) : 1.0);
}`;
// bóng đổ: chỉ ghi độ sâu (lá/kính lọc bằng kênh alpha)
const VS_SH = `attribute vec3 aPos; attribute vec2 aUV; attribute float aTile; uniform mat4 uLVP; varying vec2 vUV; varying float vTile;
void main(){ vUV=aUV; vTile=aTile-floor(aTile/256.0+0.002)*256.0; gl_Position=uLVP*vec4(aPos,1.0); }`;
const FS_SH = `precision mediump float; precision mediump sampler2DArray; uniform sampler2DArray uArr; varying vec2 vUV; varying float vTile;
void main(){ if(texture(uArr,vec3(fract(vUV),vTile)).a<0.5) discard; gl_FragColor=vec4(1.0); }`;
const VS_M = `attribute vec3 aPos; attribute vec3 aNorm; attribute vec2 aUV; attribute vec3 aCol;
uniform mat4 uVP; uniform mat4 uM; uniform vec4 uUVT; uniform vec3 uCam;
varying vec3 vN; varying vec2 vUV; varying vec3 vCol; varying vec3 vW;
void main(){ vec4 w=uM*vec4(aPos,1.0); vN=(uM*vec4(aNorm,0.0)).xyz; vUV=aUV*uUVT.xy+uUVT.zw; vCol=aCol; vW=w.xyz; gl_Position=uVP*w; }`;
const FS_M = `precision highp float;
uniform sampler2D uTex; uniform vec4 uTintM; uniform float uAlpha; uniform float uEmis; uniform vec2 uFogR; uniform float uDay; uniform vec3 uCam; uniform float uRim;
uniform vec4 uPL[8]; uniform vec3 uPC[8]; uniform int uNPL; uniform vec3 uPA; // [tggfx] đèn điểm gần (đèn lồng, đèn đá, dung nham) chiếu lên nhân vật / vật phẩm
${SKYF}
${LIT}
${SHF}
${GRD}
varying vec3 vN; varying vec2 vUV; varying vec3 vCol; varying vec3 vW;
void main(){
  vec4 c=texture2D(uTex,vUV)*vec4(vCol,1.0);
  if(c.a<0.1) discard;
  vec3 n=normalize(vN); vec3 rel=vW-uCam; float dist=length(rel); vec3 v=-rel/max(dist,1e-3);
  float ndl=max(dot(n,uL),0.0);
  float sh=shadowAt(vW,n,ndl);
  vec3 li=mix(uAmbG,uAmbS,n.y*0.5+0.5)*1.05 + uSunC*ndl*sh;
  vec3 pl=uPA;
  for(int i=0;i<8;i++){ if(i>=uNPL) break; vec3 d=uPL[i].xyz-vW; float dl=length(d); float a=clamp(1.0-dl/uPL[i].w,0.0,1.0); pl+=uPC[i]*(a*a*(0.35+0.65*max(dot(n,d/max(dl,1e-3)),0.0))); }
  li+=pl;
  float rim=pow(1.0-max(dot(n,v),0.0),3.0)*uRim;
  vec3 col=c.rgb*mix(li*uTint*uDay+rim*uAmbS, vec3(1.0), uEmis);
  col=mix(col,uTintM.rgb,uTintM.a);
  float fg=clamp((dist-uFogR.x)/(uFogR.y-uFogR.x),0.0,1.0)*(1.0-uEmis*0.5);
  if(fg>0.0) col=mix(col,skyCol(-v),fg);
  gl_FragColor=vec4(grade(col), c.a*uAlpha);
}`;
const VS_S = `attribute vec2 aP; varying vec2 vP; void main(){ vP=aP; gl_Position=vec4(aP,0.9999,1.0); }`;
const FS_S = `precision highp float;
uniform mat4 uInv; uniform float uTime; uniform vec4 uSky2; uniform vec3 uFar;
${SKYF}
${GRD}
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
#ifdef STARS
  if(d.y>0.0){ vec3 q=floor(d*180.0); float s=h(q); if(s>0.996) col+=vec3(0.9,0.85,1.0)*(s-0.996)*220.0*d.y*(0.6+0.4*sin(uTime*2.0+s*90.0)); }
#endif
  // [world] cực quang · tinh vân · tia nắng · đảo xa mờ ở chân trời
#ifdef SK_AUR
  if(d.y>0.05){ float az=atan(d.z,d.x); float w=sin(az*3.0+uTime*0.05+sin(az*7.0+uTime*0.11)*0.6); float band=exp(-pow((d.y-0.32-w*0.08)*9.0,2.0)); float fl=0.6+0.4*sin(az*40.0+uTime*0.7+w*6.0); col+=mix(vec3(0.15,0.95,0.6),vec3(0.55,0.35,1.0),smoothstep(0.2,0.6,d.y+w*0.1))*band*fl*0.55; }
#endif
#ifdef SK_NEB
  if(d.y>-0.05){ vec3 p3=d*3.0+vec3(uTime*0.004,0.0,0.0); float n=0.0; float a=0.5; for(int i=0;i<3;i++){ vec3 ip=floor(p3), fp=fract(p3); fp=fp*fp*(3.0-2.0*fp); float v=mix(mix(mix(h(ip),h(ip+vec3(1,0,0)),fp.x),mix(h(ip+vec3(0,1,0)),h(ip+vec3(1,1,0)),fp.x),fp.y),mix(mix(h(ip+vec3(0,0,1)),h(ip+vec3(1,0,1)),fp.x),mix(h(ip+vec3(0,1,1)),h(ip+vec3(1,1,1)),fp.x),fp.y),fp.z); n+=v*a; a*=0.5; p3*=2.1; } n=smoothstep(0.45,0.9,n); col+=mix(vec3(0.9,0.2,0.7),vec3(0.2,0.5,1.0),smoothstep(0.0,0.6,d.y))*n*0.32*smoothstep(-0.05,0.25,d.y); }
#endif
#ifdef SK_RAY
  { float sa=max(dot(d,uSunN),0.0); vec3 sx=normalize(cross(uSunN,vec3(0,1,0))); vec3 sy=cross(sx,uSunN); float ra=atan(dot(d,sy),dot(d,sx)); col+=uSunC*pow(sa,6.0)*(0.5+0.5*sin(ra*18.0+uTime*0.1))*0.22; }
#endif
  if(d.y<0.1 && d.y>-0.16){ float az=atan(d.z,d.x)*7.0+3.0; float ci=floor(az); float hh=h(vec3(ci,7.0,3.0)); if(hh>0.55){ float h2=h(vec3(ci,2.0,9.0)); float fx=fract(az)-0.25-h2*0.5; float wdt=0.08+h2*0.16; float y0=-0.05+hh*0.09+h2*0.03; float k=1.0-(fx/wdt)*(fx/wdt); if(k>0.0){ float top=y0+0.006*sqrt(k); float bot=y0-k*k*wdt*0.55; if(d.y<top && d.y>bot){ col=mix(col,uFar,0.12+0.12*hh); } } } }
  // nhiễu hạt rất nhẹ chống vệt dải màu
  col+= (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))-0.5)/255.0; // [world] nhiễu chống dải màu rẻ (không sin)
  gl_FragColor=vec4(grade(col),0.0); // [tgB] alpha 0 = trời lộ ra (nguồn tia nắng ở hậu kỳ; khung mặc định không có alpha → không ảnh hưởng)
}`;
const VS_C = `attribute vec2 aP; uniform mat4 uVP; uniform vec3 uCam; uniform float uY; varying vec2 vW; varying vec3 vRel;
void main(){ vec3 w=vec3(uCam.x+aP.x*420.0, uY, uCam.z+aP.y*420.0); vW=w.xz; vRel=w-uCam; gl_Position=uVP*vec4(w,1.0); }`;
const FS_C = `precision highp float;
uniform float uTime; uniform vec3 uCol; uniform vec3 uShade; uniform float uCA; uniform sampler2D uNz;
${SKYF}
${GRD}
varying vec2 vW; varying vec3 vRel;
void main(){
  // [world] nhiễu đọc từ vân 64×64 lặp (4 kênh = 4 quãng tám) thay cho 16 phép băm sin mỗi điểm ảnh
  vec2 p=(vW*0.05+vec2(uTime*0.02,uTime*0.008))/64.0;
  float v=texture2D(uNz,p).r*0.5+texture2D(uNz,p*2.03+0.05).g*0.25+texture2D(uNz,p*4.1-0.03).b*0.15+texture2D(uNz,p*8.3+0.08).a*0.1;
  float a=smoothstep(0.44,0.6,v);
  float hi=smoothstep(0.5,0.78,v);
  vec3 col=mix(uShade,uCol,0.5+hi*0.5);
  float L=length(vRel); float fg=clamp(L/380.0,0.0,1.0);
  gl_FragColor=vec4(grade(mix(col,uHor,fg*0.85)),a*(1.0-fg*fg)*0.97*uCA);
}`;

// [world] biển dưới đảo: nước / băng / đầm lầy / chất nhờn neon / dung nham – gợn sóng, phản chiếu trời, lấp lánh nắng
const VS_W = `attribute vec2 aP; uniform mat4 uVP; uniform vec3 uCam; uniform float uY; varying vec2 vW; varying vec3 vRel;
void main(){ vec3 w=vec3(uCam.x+aP.x*420.0, uY, uCam.z+aP.y*420.0); vW=w.xz; vRel=w-uCam; gl_Position=uVP*vec4(w,1.0); }`;
const FS_W = `precision highp float;
uniform float uTime; uniform vec3 uCol; uniform float uKind; uniform vec2 uFogR; uniform float uQ; uniform sampler2D uNz;
${SKYF}
${GRD}
varying vec2 vW; varying vec3 vRel;
float n2(vec2 p){ return texture2D(uNz,p*0.015625).r; }
float n2g(vec2 p){ return texture2D(uNz,p*0.015625).g; }
float n2b(vec2 p){ return texture2D(uNz,p*0.015625).b; }
void main(){
  float L=length(vRel); vec3 v=vRel/max(L,1e-3);
  vec2 p=vW*0.09; float t=uTime;
  float fg=clamp((L-uFogR.x*0.6)/(uFogR.y*1.6-uFogR.x*0.6),0.0,1.0); fg=fg*fg*(3.0-2.0*fg);
  vec3 fogc=skyCol(v);
  if(fg>0.995){ gl_FragColor=vec4(grade(fogc),1.0); return; }
  vec3 col;
#ifdef SEA_LAVA
  { // dung nham: dòng chảy chậm, vết nứt nguội tối, lõi sáng
    float a=n2(p*0.7+vec2(t*0.05,t*0.03));
#ifdef HQ
    a=a*0.6+n2g(p*1.9-vec2(t*0.08,0.0))*0.4;
#endif

    float cr=abs(a-0.5);
    col=mix(vec3(0.35,0.05,0.02),uCol*1.3,smoothstep(0.02,0.2,cr));
    col=mix(col,vec3(1.4,1.05,0.45),smoothstep(0.32,0.5,cr));
  }
#else
  {
    float h1=n2(p+vec2(t*0.11,t*0.07)), h2=n2g(p*2.3-vec2(t*0.13,-t*0.05)), h3=0.5;
#ifdef HQ
    h3=n2b(p*5.1+vec2(t*0.21,t*0.17));
#endif

    vec3 n=normalize(vec3((h1-0.5)*0.6+(h2-0.5)*0.35+(h3-0.5)*0.18, 1.0, (h2-0.5)*0.6+(h3-0.5)*0.3));
    
#ifdef SEA_ICE
    n=normalize(mix(n,vec3(0,1,0),0.75));
#endif

    vec3 r=reflect(v,n); float fr=0.12+0.88*pow(1.0-max(dot(-v,n),0.0),4.0);
    
#ifdef HQ
    vec3 sky=skyCol(vec3(r.x,abs(r.y),r.z));
#else
    vec3 sky=mix(uHor,uTop,clamp(r.y*1.5,0.0,1.0));
#endif

    col=mix(uCol,sky,fr*0.8);
    float sp=pow(max(dot(r,uSunN),0.0),160.0); col+=uSunC*sp*1.6*(1.0-uNight*0.6);
#ifdef SEA_SWAMP
    { col+=vec3(0.2,0.9,0.6)*smoothstep(0.8,0.95,h2)*0.3; } // đầm: đốm sáng lân tinh
#endif
#ifdef SEA_GOO
    { col=mix(col,uCol*1.1,0.35); col+=vec3(0.9,0.3,0.9)*smoothstep(0.65,0.9,h2)*0.22; } // nhờn neon
#endif
#ifdef SEA_ICE
    { float c=abs(h2-0.5); col=mix(col,vec3(0.95,0.98,1.0),smoothstep(0.03,0.0,c)*0.6+0.15); }
#endif
    float fo=smoothstep(0.75,0.92,h1); col=mix(col,vec3(0.92,0.97,1.0),fo*0.16*(1.0-uNight*0.7));
  }
#endif
  gl_FragColor=vec4(grade(mix(col,fogc,fg)),1.0);
}`;
// [world] hạt thời tiết trên GPU: một bộ đệm tĩnh, vị trí quấn quanh máy ảnh theo thời gian (CPU không tốn gì)
const VS_P = `attribute vec4 aP; uniform mat4 uVP; uniform vec3 uCam; uniform float uTime; uniform vec3 uBox; uniform vec3 uVel; uniform float uSize; uniform float uSway;
varying float vA; varying float vS;
void main(){
  float s=aP.w; vec3 p=aP.xyz*uBox + uVel*uTime*(0.65+0.7*s);
  p.x+=sin(uTime*(0.7+s)+s*40.0)*uSway; p.z+=cos(uTime*(0.6+s*0.8)+s*23.0)*uSway;
  p=mod(p-uCam+uBox*0.5,uBox)+uCam-uBox*0.5;
  vec4 c=uVP*vec4(p,1.0); gl_Position=c;
  float d=length(p-uCam); vA=smoothstep(1.2,3.5,d)*(1.0-smoothstep(uBox.x*0.32,uBox.x*0.5,d)); vS=s;
  gl_PointSize=clamp(uSize/max(c.w,0.1),1.0,48.0);
}`;
const FS_P = `precision highp float; uniform vec3 uPC; uniform float uKindP; uniform float uTime; varying float vA; varying float vS;
void main(){
  vec2 q=gl_PointCoord-0.5; float d=length(q);
  float a=smoothstep(0.5,0.2,d);
  vec3 c=uPC;
  if(uKindP>6.5){ c=vS<0.2?vec3(1.0,0.35,0.7):vS<0.4?vec3(0.3,0.9,1.0):vS<0.6?vec3(1.0,0.9,0.3):vS<0.8?vec3(0.6,1.0,0.5):vec3(0.8,0.5,1.0); a=step(abs(q.x),0.32)*step(abs(q.y),0.18+0.14*sin(uTime*3.0+vS*30.0)); } // giấy màu
  else if(uKindP>1.5 && uKindP<2.5){ a*=0.7+0.3*sin(uTime*9.0+vS*50.0); c*=1.0+smoothstep(0.25,0.0,d)*0.6; } // than hồng nhấp nháy
  else if(uKindP>2.5 && uKindP<3.5){ a=smoothstep(0.5,0.3,length(q*vec2(1.0,1.9))); c*=0.85+vS*0.3; } // cánh hoa dẹt
  gl_FragColor=vec4(c, a*vA);
}`;
// [w31gfx] hạt mềm hướng về máy ảnh: khói dạng "pixel" 8×8 mòn dần theo tuổi (khớp phong cách khối) + quầng sáng cộng màu (lõi nổ, chớp chí mạng)
// aTile = nửa cạnh, aLight = loại·256 + hạt giống·2 + tuổi (0..1), aCol = rgba
const VS_Q = `attribute vec3 aPos; attribute vec2 aUV; attribute float aTile; attribute float aLight; attribute vec4 aCol;
uniform mat4 uVP; uniform vec3 uCR; uniform vec3 uCU; uniform vec3 uCam;
varying vec2 vC; varying vec4 vCol; varying float vAge; varying float vSeed; varying float vK; varying vec3 vRel;
void main(){ float k=floor(aLight/256.0); float rem=aLight-k*256.0; float sd=floor(rem*0.5); vAge=rem-sd*2.0; vSeed=sd; vK=k; vC=aUV; vCol=aCol;
  vec3 w=aPos+(uCR*aUV.x+uCU*aUV.y)*aTile; vRel=w-uCam; gl_Position=uVP*vec4(w,1.0); }`;
const FS_Q = `precision highp float;
uniform vec2 uFogR; uniform float uDay;
${SKYF}
${LIT}
${GRD}
varying vec2 vC; varying vec4 vCol; varying float vAge; varying float vSeed; varying float vK; varying vec3 vRel;
float hq(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float L=length(vRel); float fg=clamp((L-uFogR.x)/(uFogR.y-uFogR.x),0.0,1.0);
  if(vK<0.5){
    vec2 q=floor((vC*0.5+0.5)*8.0); vec2 cc=(q+0.5)*0.25-1.0; float d=length(cc);
    float r=mix(1.05,0.5,vAge)-hq(q+vSeed*7.13)*(0.16+0.3*vAge);
    if(d>r) discard;
    float sh=(0.8+0.26*clamp(cc.y*0.5+0.5-cc.x*0.15,0.0,1.0))*(1.0-0.18*smoothstep(r-0.45,r,d))*(0.9+0.14*hq(q*1.7+vSeed));
    vec3 li=mix(uAmbG,uAmbS,0.75)*1.05+uSunC*0.55;
    vec3 col=vCol.rgb*sh*li*uTint*uDay;
    col=mix(col,skyCol(vRel/max(L,1e-3)),fg);
    gl_FragColor=vec4(grade(col),vCol.a);
  } else {
    float d=length(vC); float a=max(0.0,1.0-d); a=a*a*(0.6+0.4*a);
    gl_FragColor=vec4(vCol.rgb*(a*vCol.a*(1.0-fg)),1.0);
  }
}`;
// GLSL 100 → 300 es khi có WebGL2 (bật các khối #ifdef GL2)
function conv(src, frag, gl2) {
  if (!gl2) return src;
  let s = src.replace(/\battribute\b/g, 'in').replace(/\btexture2D\b/g, 'texture').replace(/\bvarying\b/g, frag ? 'in' : 'out');
  if (frag) { s = s.replace(/gl_FragColor/g, 'oCol'); s = s.replace(/(precision highp float;|precision mediump float;)/, '$1\nout vec4 oCol;'); }
  return '#version 300 es\n#define GL2 1\n' + s;
}
function sh(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function prog(gl, vs, fs, gl2) { return progEnd(gl, progStart(gl, vs, fs, gl2)); }
// [flow] biên dịch 2 bước: bắt đầu (không chờ) → hoàn tất (đọc trạng thái + vị trí biến). Có KHR_parallel_shader_compile thì trình điều khiển dịch ở luồng nền.
const ALOC = { aPos: 0, aP: 0, aUV: 1, aTile: 2, aLight: 3, aNorm: 4, aCol: 5 };
function progStart(gl, vs, fs, gl2) {
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram(), v = mk(gl.VERTEX_SHADER, conv(vs, false, gl2)), f = mk(gl.FRAGMENT_SHADER, conv(fs, true, gl2)); gl.attachShader(p, v); gl.attachShader(p, f);
  for (const k in ALOC) gl.bindAttribLocation(p, ALOC[k], k); // [flow] vị trí thuộc tính cố định cho mọi chương trình → dùng chung VAO
  gl.linkProgram(p);
  return { p, v, f };
}
function progEnd(gl, st) {
  const p = st.p;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { for (const s of [st.v, st.f]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); throw new Error(gl.getProgramInfoLog(p)); }
  const o = { p, a: {}, u: {} };
  const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < na; i++) { const n = gl.getActiveAttrib(p, i).name; o.a[n] = gl.getAttribLocation(p, n); }
  const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < nu; i++) { const n = gl.getActiveUniform(p, i).name; o.u[n] = gl.getUniformLocation(p, n); }
  return o;
}
// [flow] #define của bầu trời / biển theo chủ đề (dùng chung cho worldEnv và prewarm)
function skyDefs(th, night = !!th.night) { const s2 = th.sky2 || ''; return [s2 === 'aurora' ? 'SK_AUR' : '', s2 === 'nebula' ? 'SK_NEB' : '', s2 === 'rays' ? 'SK_RAY' : '', s2 === 'stars' || night ? 'STARS' : ''].filter(Boolean).join(','); }
function seaDefs(th, q) { const SK = { water: 0, swamp: 1, goo: 2, ice: 3, lava: 4 }; const k = th.sea && th.sea !== 'cloud' && SK[th.sea] != null ? SK[th.sea] : -1; if (k < 0) return ''; return [['SEA_WATER', 'SEA_SWAMP', 'SEA_GOO', 'SEA_ICE', 'SEA_LAVA'][k], q > 0 ? 'HQ' : ''].filter(Boolean).join(','); }
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// [tgB] chất lượng Tự động (main.adaptRes gọi mỗi ~2 s với trung vị / phân vị 90 thời gian khung, vs = chu kỳ màn hình):
// chậm khi độ phân giải đã ở sàn → hạ 1 mức · dư sức lâu (5 lượt liền, độ phân giải đủ) → thử nâng 1 mức;
// mới nâng mà chậm trong 15 s → trả lại và thôi thử nâng trong phiên. Trả về { q, s } (s = độ phân giải mới nếu cần đặt lại).
export function autoQualityStep(a, now, p50, p90, vs, q, res, maxQ) {
  const slow = p50 > vs * 1.35 && p90 > vs * 1.5;
  if (a.trial && now - a.trial < 15000 && slow) { a.noUp = true; a.trial = 0; a.good = 0; return { q: Math.max(0, q - 1), s: 1 }; }
  if (slow && res <= resMin(q) + 0.01 && q > 0) { a.noUp = true; a.good = 0; return { q: q - 1, s: 0.85 }; }
  if (!slow && p90 < vs * 1.08 && p50 < vs * 1.04 && res >= 1) { a.good = (a.good | 0) + 1; if (a.good >= 5 && q < maxQ && !a.noUp) { a.good = 0; a.trial = now; return { q: q + 1, s: null }; } }
  else a.good = 0;
  return { q, s: null };
}
// [w38gfx] độ nét: tỉ lệ điểm ảnh vẽ theo mức đồ hoạ – trần DPR + ngân sách điểm ảnh (thay cho trần cứng 1,25 ở mức Mượt làm điện thoại 3× bị mờ).
// Điện thoại (844×390 @3×) mức Mượt vẽ ở 2× = 1688×780 (~1,3 MP); máy tính bảng / màn rộng bị giới hạn theo ngân sách để vẫn giữ khung hình.
// Không bao giờ thấp hơn 1 điểm ảnh vẽ / 1 điểm ảnh CSS khi thiết bị có ≥1×.
// [w39perf] máy cảm ứng (điện thoại / máy tính bảng): trần thấp hơn – iPad @2× không bao giờ vẽ đủ 2732×2048 (Sắc nét tối đa 4,2 MP)
export const DPR_CAP = [2, 2, 3], PX_BUDGET = [2.4e6, 4.2e6, 8.4e6], PX_BUDGET_TOUCH = [2.4e6, 3.2e6, 4.2e6];
export function dprFor(q, W, H, dev, cls) {
  q = q == null || q < 0 ? 1 : Math.min(2, q | 0); dev = dev > 0 ? dev : 1;
  let d = Math.min(dev, DPR_CAP[q]); const a = Math.max(1, W * H), B = (cls === 'phone' || cls === 'tablet' ? PX_BUDGET_TOUCH : PX_BUDGET)[q];
  if (a * d * d > B) d = Math.max(Math.min(dev, 1), Math.sqrt(B / a));
  return d;
}
// [w39perf] khởi đầu thông minh theo loại máy: trần dprFor là mức NÉT NHẤT cho phép, còn khung đầu vẽ ở ngân sách điểm ảnh vừa sức
// GPU tầm trung (điện thoại ~1,1 MP, máy tính bảng ~1,5 MP ở mức Mượt) → 60 khung/giây ngay từ đầu; resStep nâng dần lên trần nếu dư sức.
// iPad 12,9" (1366×1024 @2): Mượt khởi đầu 1431×1073 (trước: 1789×1341; Sắc nét từng chạy 2732×2048), trần 2,4 MP.
export const START_MP = { phone: [1.1e6, 1.0e6, 1.3e6], tablet: [1.5e6, 1.4e6, 2.0e6], desk: [2.4e6, 2.6e6, 3.7e6] };
export function devClass(W, H, touch) { return !touch ? 'desk' : Math.min(W, H) < 600 ? 'phone' : 'tablet'; }
export function startScale(q, W, H, dev, cls) {
  q = q == null || q < 0 ? 1 : Math.min(2, q | 0); const d = dprFor(q, W, H, dev, cls), px = Math.max(1, W * H) * d * d;
  const t = (START_MP[cls] || START_MP.desk)[q]; return px <= t ? 1 : Math.max(0.6, Math.min(1, Math.ceil(100 / d) / 100), Math.round(Math.sqrt(t / px) * 100) / 100); // không dưới 1 điểm ảnh vẽ / 1 điểm ảnh CSS
}
// [w39perf] bộ chỉnh độ phân giải nhanh, không dao động. Gọi mỗi khung với khoảng cách khung (ms) và thời gian JS của khung (ms).
// Cửa sổ ~0,5 s: chậm 2 cửa sổ liền (≈1 s) – hoặc rất chậm 1 cửa sổ – thì hạ theo tỉ lệ điểm ảnh cần (√(mục tiêu/thực tế)), chỉ khi nghẽn GPU
// (JS chiếm < 70% khung, hạ độ phân giải mới có ích). Nhanh đều 2 s thì nâng +0,06, nhưng không vượt "trần đã biết là chậm" (cap) –
// cap chỉ nới +0,04 sau mỗi 25 s mượt → không bao giờ nhấp nháy lên/xuống liên tục. Mục tiêu 60 khung/giây (màn 120 Hz không bị ép 120).
// Trả về độ phân giải mới (hoặc chính s nếu giữ nguyên).
export function resStep(a, now, iv, js, s, lo, hi = 1) {
  if (!a.buf) { a.buf = new Float32Array(64); a.jb = new Float32Array(64); a.n = 0; a.t0 = now; a.best = 1e9; a.cap = hi; a.badN = 0; a.good = 0; a.lastDown = -1e9; a.lastUp = -1e9; a.capT = now; a.wait = 25000; a.prev = s; }
  if (!(iv > 0) || iv > 1000) { a.n = 0; a.t0 = now; return s; } // khung dài bất thường (đổi tab) – bỏ cửa sổ
  if (iv > 4 && iv < a.best) a.best = iv; else a.best += (16.7 - a.best) * 0.002;
  if (a.n < 64) { a.buf[a.n] = iv; a.jb[a.n] = js; a.n++; }
  if (now - a.t0 < 480 || a.n < Math.max(3, 12 - (now - a.t0) / 100)) return s; // ≥ 12 khung (máy rất chậm: ≥ 3 khung sau ~1 s)
  const n = a.n, B = Array.prototype.slice.call(a.buf, 0, n).sort((x, y) => x - y), J = Array.prototype.slice.call(a.jb, 0, n).sort((x, y) => x - y);
  const p50 = B[n >> 1], p90 = B[Math.min(n - 1, Math.floor(n * 0.9))], j50 = J[n >> 1]; a.n = 0; a.t0 = now;
  const T = Math.max(15.2, Math.min(17.5, a.best)); a.T = T; a.p50 = p50; a.p90 = p90;
  const bad = p50 > T * 1.22, vbad = p50 > T * 1.7, gpu = j50 < p50 * 0.7;
  if (bad && gpu && s > lo) {
    if (vbad || ++a.badN >= 2) { a.badN = 0; a.good = 0;
      // vừa nâng xong mà chậm → mức vừa thử là quá sức: trả về mức trước, trần = dưới mức thử, lần thử sau chờ gấp đôi
      if (now - a.lastUp < 6000 && a.prev < s) { a.cap = Math.min(a.cap, s - 0.03); a.wait = Math.min(240000, a.wait * 2); a.lastDown = now; a.capT = now; a.lastUp = -1e9; return Math.max(lo, a.prev); }
      const k = Math.max(0.72, Math.min(0.92, Math.sqrt(T * 1.02 / p50)));
      a.cap = Math.min(a.cap, s - 0.03); a.lastDown = now; a.capT = now;
      return Math.max(lo, Math.round(s * k * 100) / 100); }
    return s;
  }
  if (!bad) a.badN = 0;
  if (p90 < T * 1.12 && p50 < T * 1.05) {
    if (a.cap < hi && now - a.capT > a.wait) { a.cap = Math.min(hi, a.cap + 0.04); a.capT = now; }
    if (++a.good >= 4 && s < Math.min(hi, a.cap) - 0.005 && now - a.lastDown > 3000) { a.good = 0; a.lastUp = now; a.prev = s; return Math.min(hi, a.cap, Math.round((s + 0.06) * 100) / 100); }
  } else a.good = 0;
  return s;
}
// sàn tự hạ độ phân giải: mức Đẹp/Sắc nét không xuống dưới 0,85 (chậm thì hạ hiệu ứng = hạ mức trước), mức Mượt (không còn mức thấp hơn) mới được xuống 0,6
export function resMin(q) { return q > 0 ? 0.85 : 0.6; }
// [w38gfx] máy ảnh nền sảnh: bay vòng rất chậm, cao và xa hơn, góc nhìn hẹp → cảnh gọn, ít chi tiết vụn tranh chỗ với giao diện; không lắc.
// t = thời gian (giây) tích luỹ; (cx, cz) tâm bản đồ; gy = mặt đất (G). Trả về object dùng lại (đọc ngay, không giữ).
const LCAM = { x: 0, y: 0, z: 0, yaw: 0, pitch: -0.42, fov: 0.92, fp: false, lobby: true };
export function lobbyCam(t, cx = 64, cz = 64, gy = 40, o = LCAM) {
  const a = t * 0.022 + 0.6, R = 74, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R;
  o.x = x; o.z = z; o.y = gy + 34 + Math.sin(t * 0.05) * 2; o.yaw = Math.atan2(-(cx - x), -(cz - z)); o.pitch = -0.42; o.fov = 0.92; o.fp = false; o.lobby = true; return o;
}
// [w43] máy ảnh sảnh mới: khung chân dung nhân vật đứng trên đảo nhà. h = { x, y, z, fx, fz (hướng mặt, đơn vị) }, t = giây (trôi nhẹ),
// px/py = con trỏ đã làm mượt (-1..1, thị sai), asp = rộng/cao, fr = { x: vị trí ngang của người (0..1), y: tâm người theo chiều dọc (0..1), h: chiều cao người / chiều cao khung }.
// Ống kính hẹp (≈32°) → người không méo, nền phía sau gọn. Trả về object dùng lại.
const HCAM = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 0.56, fp: false, lobby: true };
export function heroCam(h, t, px, py, asp, fr, o = HCAM) {
  const fov = 0.56, th = Math.tan(fov / 2), D = 1.85 / (2 * Math.max(0.15, fr.h) * th);
  const ang = 0.42 + px * 0.08 + Math.sin(t * 0.11) * 0.035, c = Math.cos(ang), s = Math.sin(ang);
  const dx = h.fx * c - h.fz * s, dz = h.fx * s + h.fz * c; // hướng từ người tới máy ảnh (xoay 3/4)
  const ty = h.y + 0.98, lift = 0.62 + py * 0.18 + Math.sin(t * 0.17) * 0.04;
  o.x = h.x + dx * D; o.z = h.z + dz * D; o.y = ty + lift;
  const dl = Math.atan((fr.x * 2 - 1) * th * asp), dp = Math.atan((fr.y * 2 - 1) * th);
  o.yaw = Math.atan2(dx, dz) + dl; o.pitch = -Math.atan2(lift, D) + dp; o.fov = fov; o.fp = false; o.lobby = true; return o;
}
export class Renderer {
  constructor(canvas) {
    const opt = { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    let gl = null, gl2 = false;
    try { gl = canvas.getContext('webgl2', opt); gl2 = !!gl; } catch (e) { gl = null; }
    if (gl2) { try { this.PT = prog(gl, VS_T, FS_T, true); } catch (e) { console.warn('webgl2 terrain', e); } }
    if (!gl || !this.PT) { gl2 = false; gl = gl || canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt); }
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl; this.cv = canvas; this.gl2 = gl2;
    if (!gl2) this.g1x = !!(gl.getExtension('OES_standard_derivatives') && gl.getExtension('EXT_shader_texture_lod')); // [tg] WebGL1: lấy mẫu theo đạo hàm → atlas có mipmap
    if (!this.PT) { const d = gl2 ? '' : this.g1x ? '#define GRAD 1\n#define VLIT 1\n' : '#define VLIT 1\n'; this.PT = prog(gl, d + VS_T, d + FS_T, gl2); }
    // [world] bản không discard cho khối đặc: GPU kiểm tra độ sâu sớm (early-Z) + vẽ đoạn gần trước → bớt tô đè điểm ảnh
    this.cOrd = []; this.pv = new Map(); this.PTO = this.variant('to', VS_T, FS_T.replace('if(uTrans<0.5 && c.a<0.5) discard;', ''), this.tdef());
    this.PM = prog(gl, VS_M, FS_M, gl2); this.PS = prog(gl, VS_S, FS_S, gl2); this.PC = prog(gl, VS_C, FS_C, gl2);
    if (gl2) this.PSH = prog(gl, VS_SH, FS_SH, true);
    // [world] biển + hạt thời tiết
    this.PP = prog(gl, VS_P, FS_P, gl2);
    this.PQ = prog(gl, VS_Q, FS_Q, gl2); // [w31gfx] hạt mềm
    { // vân nhiễu 64×64 lặp: mỗi kênh là nhiễu giá trị mượt độc lập (nội suy smoothstep sẵn ở 2 tầng)
      const N = 64, d = new Uint8Array(N * N * 4); let sd = 777; const rr = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      const base = []; for (let c = 0; c < 4; c++) { const a = new Float32Array(N * N); for (let i = 0; i < N * N; i++) a[i] = rr(); base.push(a); }
      for (let c = 0; c < 4; c++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const [cell, wgt] of [[1, 0.75], [4, 0.25]]) { const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), M = N / cell; const at = (a, b) => base[c][(((b % M) + M) % M) * cell * N + (((a % M) + M) % M) * cell]; v += wgt * ((at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy); } d[(y * N + x) * 4 + c] = Math.round(v * 255); }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); this.nzTex = t;
    }
    { const N = 1400, a = new Float32Array(N * 4); let sd = 12345; const rr = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let i = 0; i < N * 4; i++) a[i] = rr(); this.wxN = N; this.wxB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.wxB); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); }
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
    this.noFastSh = this.soft; // [w31gfx] trình vẽ phần mềm: mức Mượt giữ nguyên bản không bóng
    this.q = -1; this.setQuality(1);
    this.shDirty = true; this.shLast = 0; this.shOK = false;
    if (gl2) { // ô bóng giả 1×1 (luôn sáng) để bộ lấy mẫu bóng không bao giờ trỏ vào vân rỗng
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, new Uint32Array([0xffffffff]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); this.shDummy = t;
    }
  }
  // [world] biến thể chương trình theo #define (nhánh uniform bị trình vẽ phần mềm/GPU yếu chạy cả hai phía → tách hẳn)
  variant(key, vs, fs, defs) { const k = key + '|' + defs; let P = this.pv.get(k); if (!P) { const pd = this.pend && this.pend.get(k); if (pd) { this.pend.delete(k); P = progEnd(this.gl, pd); } else { const d = defs ? defs.split(',').map((x) => '#define ' + x + ' 1\n').join('') : ''; P = prog(this.gl, d + vs, d + fs, this.gl2); } this.pv.set(k, P); } return P; }
  // [flow] làm nóng trước các biến thể shader của các chủ đề (gọi lúc rảnh ở menu): mỗi lần gọi bắt đầu tối đa `max` chương trình; trả về true nếu còn việc
  prewarm(themes, max = 1) {
    if (!this.pend) { this.pend = new Map(); this.pcx = this.gl.getExtension('KHR_parallel_shader_compile'); }
    const want = [['t', VS_T, FS_T, this.tdef()], ['to', VS_T, FS_T.replace('if(uTrans<0.5 && c.a<0.5) discard;', ''), this.tdef()]];
    for (const th of themes) { want.push(['s', VS_S, FS_S, skyDefs(th)]); const sd = seaDefs(th, this.q); if (sd) want.push(['w', VS_W, FS_W, sd]); }
    // [tgB] chất lượng Tự động có thể đổi mức giữa trận → dịch sẵn (ưu tiên thấp) bản địa hình + biển của mức kia để lúc đổi không khựng
    if (this.gl2) { const oq = this.q === 0 ? 1 : 0, od = this.tdef(oq); want.push(['t', VS_T, FS_T, od], ['to', VS_T, FS_T.replace('if(uTrans<0.5 && c.a<0.5) discard;', ''), od]); for (const th of themes) { const sd = seaDefs(th, oq); if (sd) want.push(['w', VS_W, FS_W, sd]); } }
    let started = 0, left = false;
    for (const [key, vs, fs, defs] of want) {
      const k = key + '|' + defs; if (this.pv.has(k) || this.pend.has(k)) continue;
      if (started >= (this.pcx ? 64 : max)) { left = true; break; }
      const d = defs ? defs.split(',').map((x) => '#define ' + x + ' 1\n').join('') : '';
      try { const st = progStart(this.gl, d + vs, d + fs, this.gl2); if (this.pcx) this.pend.set(k, st); else this.pv.set(k, progEnd(this.gl, st)); } catch (e) { /* lỗi sẽ hiện lại khi dùng thật */ }
      started++;
    }
    // xong ở luồng nền → hoàn tất (rẻ) để lần dùng đầu không phải chờ
    if (this.pcx) for (const [k, st] of this.pend) { if (this.gl.getProgramParameter(st.p, this.pcx.COMPLETION_STATUS_KHR)) { this.pend.delete(k); try { this.pv.set(k, progEnd(this.gl, st)); } catch (e) { /* */ } } else left = true; }
    return left;
  }
  tdef(q = this.q) { return this.gl2 ? (q === 0 ? (this.noFastSh ? 'VLIT' : 'VLIT,VSH') : '') : this.g1x ? 'GRAD,VLIT' : 'VLIT'; } // [w31gfx] Mượt + WebGL2 cũng có bóng đổ (1 lần đọc)
  // 0 = mượt (không bóng đổ, lọc dị hướng thấp) · 1 = đẹp · 2 = sắc nét nhất
  setQuality(q) {
    q = q == null ? 1 : q | 0; if (this.soft) q = 0; if (q === this.q) return; this.q = q;
    this.anisoN = this.aniso ? Math.min([1, 8, 16][q] || 8, this.gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1) : 0;
    if (this.arr) this.texParams();
    this.shSize = this.gl2 ? [this.noFastSh ? 0 : 1024, 2048, 3072][q] : 0; this.freeShadow(); this.shDirty = true; if (q < 2 && this.post) this.post.free();
    if (this.pv) { const f = this.tdef(); this.PT = this.variant('t', VS_T, FS_T, f); this.PTO = this.variant('to', VS_T, FS_T.replace('if(uTrans<0.5 && c.a<0.5) discard;', ''), f); if (this.env) this.worldEnv(this.env); }
  }
  // mượt: 1 lần đọc vân (gần nhất + mipmap gần nhất) · đẹp/sắc nét: lọc ba chiều + dị hướng + khử răng cưa điểm ảnh
  texParams() {
    const gl = this.gl, lo = this.q === 0; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, lo ? gl.NEAREST_MIPMAP_LINEAR : gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, lo ? gl.NEAREST : gl.LINEAR);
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
    if (!this.gl2) { // [tg] WebGL1: bản atlas riêng cho địa hình có mipmap (ô 16 px thẳng hàng lưới 2ⁿ → mức 1..4 không lem ô); vật thể vẫn dùng atlas sắc nét
      if (!this.g1x) return; const gl = this.gl; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.drawImage(canvas, 0, 0);
      const im = x.getImageData(0, 0, 256, 256), d = im.data; // điểm trong suốt (lá/kính) lấy màu trung bình của ô để mipmap không viền đen
      for (let t = 0; t < 256; t++) { const tx = (t % 16) * 16, ty = (t >> 4) * 16; let r = 0, g = 0, b = 0, n = 0; for (let y = 0; y < 16; y++) for (let k = 0; k < 16; k++) { const i = ((ty + y) * 256 + tx + k) * 4; if (d[i + 3] > 8) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } } if (!n || n === 256) continue; for (let y = 0; y < 16; y++) for (let k = 0; k < 16; k++) { const i = ((ty + y) * 256 + tx + k) * 4; if (d[i + 3] <= 8) { d[i] = r / n; d[i + 1] = g / n; d[i + 2] = b / n; } } }
      if (this.atlasT) gl.deleteTexture(this.atlasT); const t = this.atlasT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer)); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return;
    }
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
  clearChunks() { for (const c of this.chunks.values()) this.freeChunk(c); this.chunks.clear(); this.shDirty = true; this.shFull = true; this.bounds = null; }
  freeChunk(c) { const gl = this.gl; this.noVao(); const b = c.buf; if (b) { gl.deleteBuffer(b.vb); gl.deleteBuffer(b.ib); if (b.vao) gl.deleteVertexArray(b.vao); c.buf = null; return; } for (const k of ['opq', 'trn', 'cut', 'xp']) if (c[k] && c[k].own) { gl.deleteBuffer(c[k].vb); gl.deleteBuffer(c[k].ib); if (c[k].vao) gl.deleteVertexArray(c[k].vao); } }
  // [flow] WebGL2: mỗi lưới có VAO riêng (đặt con trỏ thuộc tính 1 lần lúc tải lên) → mỗi lần vẽ chỉ 1 lệnh bindVertexArray
  noVao() { if (this.curVao) { this.gl.bindVertexArray(null); this.curVao = null; } }
  upload(m) {
    if (!m) return null; const gl = this.gl; this.noVao();
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
    let vao = null; if (this.gl2) { vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 12); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 20); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 28, 24); gl.bindVertexArray(null); }
    return { vb, ib, n: m.n, vao, off: 0, own: true };
  }
  // [tggfx] cả đoạn trong 1 bộ đệm đỉnh + 1 bộ đệm chỉ số + 1 VAO (thứ tự đặc → lá → cây cỏ → trong suốt):
  // ít lệnh bind hơn, và ở mức Mượt phần đặc + lá vẽ chung 1 lệnh (2 dải chỉ số liền nhau)
  // [tg] đoạn dựng lại dùng lại bộ đệm/VAO cũ (bufferData ghi đè) + mảng gộp tạm dùng chung → không tạo/xoá bộ đệm GL, không rác bộ nhớ mỗi lần sửa khối
  uploadChunk(m, old) {
    const parts = ['opq', 'cut', 'xp', 'trn']; let nv = 0, ni = 0;
    for (const k of parts) if (m[k]) { nv += m[k].v.length / 7; ni += m[k].i.length; }
    if (!ni || nv > 65535) { if (old) this.freeChunk(old); if (!ni) return null; const o = {}; for (const k of parts) o[k] = this.upload(m[k]); return o; }
    if (!this.ucV || this.ucV.length < nv * 7) this.ucV = new Float32Array(Math.max(nv * 7, 7 * 8192)); if (!this.ucI || this.ucI.length < ni) this.ucI = new Uint16Array(Math.max(ni, 16384));
    const V = this.ucV, I = this.ucI; let vo = 0, io = 0; const o = {};
    for (const k of parts) { const p = m[k]; if (!p) { o[k] = null; continue; } V.set(p.v, vo * 7); const base = vo; for (let j = 0; j < p.i.length; j++) I[io + j] = p.i[j] + base; o[k] = { n: p.i.length, off: io * 2 }; vo += p.v.length / 7; io += p.i.length; }
    const Vs = V.subarray(0, nv * 7), Is = I.subarray(0, ni); let sh;
    if (old && old.buf && old.buf.vb) { const gl = this.gl; this.noVao(); sh = old.buf; gl.bindBuffer(gl.ARRAY_BUFFER, sh.vb); gl.bufferData(gl.ARRAY_BUFFER, Vs, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sh.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Is, gl.STATIC_DRAW); sh.n = ni; old.buf = null; }
    else { if (old) this.freeChunk(old); sh = this.upload({ v: Vs, i: Is, n: ni }); }
    for (const k of parts) if (o[k]) { o[k].vb = sh.vb; o[k].ib = sh.ib; o[k].vao = sh.vao; }
    o.buf = sh; return o;
  }
  // [flow] dựng lại đoạn bẩn: sắp 1 lần theo khoảng cách (đoạn ngoài khung nhìn bị đẩy lùi), dừng khi đủ budget đoạn hoặc quá hạn thời gian (ms tuyệt đối)
  rebuild(world, budget = 1e9, cam = null, until = 0, view = false) {
    if (world._lq && world._lq.length) flushLight(world); // [tggfx] tính lại ánh sáng khối quanh các ô vừa đổi (đánh dấu thêm đoạn bị ảnh hưởng)
    if (!world.dirty.size) return 0;
    this.shCX = world.cx; this.shCZ = world.cz;
    let list = this.rbList || (this.rbList = []); list.length = 0; for (const k of world.dirty) list.push(k);
    if (cam && list.length > 1 && (list.length > budget || until)) {
      const cx = world.cx, cz = world.cz, sc = this.rbKey || (this.rbKey = new Map()); sc.clear();
      for (const k of list) { const x = (k % cx) * CS, z = (((k / cx) | 0) % cz) * CS, y = ((k / (cx * cz)) | 0) * CS; let d = Math.hypot(x + 8 - cam[0], y + 8 - cam[1], z + 8 - cam[2]); if (view && d > 24 && !this.boxVisible(x, y, z, x + CS, y + CS, z + CS)) d += 400; sc.set(k, d); }
      list.sort((a, b) => sc.get(a) - sc.get(b));
    }
    let n = 0;
    for (const k of list) {
      if (n >= budget || (until && n >= 3 && performance.now() > until)) break; world.dirty.delete(k); n++;
      (this.shChg || (this.shChg = new Set())).add(k); // [w39perf] bản đồ bóng chỉ vẽ lại vùng của các đoạn đổi
      const cx = k % world.cx, cz = ((k / world.cx) | 0) % world.cz, cy = (k / (world.cx * world.cz)) | 0;
      const old = this.chunks.get(k);
      const m = meshChunk(world, cx, cy, cz);
      if (!m || (!m.opq && !m.trn && !m.cut && !m.xp)) { if (old) this.freeChunk(old); this.chunks.delete(k); continue; }
      const u = this.uploadChunk(m, old); if (!u) { this.chunks.delete(k); continue; }
      u.x = cx * CS; u.y = cy * CS; u.z = cz * CS; this.chunks.set(k, u);
    }
    list.length = 0;
    if (n) { this.shDirty = true; this.bounds = null; }
    return n;
  }
  // ---- máy ảnh ----
  setCamera(x, y, z, yaw, pitch, fov, asp, roll = 0) {
    persp(this.P, fov, asp, 0.08, 420); viewYP(this.V, x, y, z, yaw, pitch);
    if (roll) { const r = this.rollM || (this.rollM = m4()); r.fill(0); r[10] = r[15] = 1; const c = Math.cos(roll), s = Math.sin(roll); r[0] = c; r[1] = s; r[4] = -s; r[5] = c; mul(this.V, r, this.V); }
    mul(this.VP, this.P, this.V); this.cam[0] = x; this.cam[1] = y; this.cam[2] = z; this.stamp = (this.stamp | 0) + 1;
    // mặt phẳng khung nhìn ([flow] không cấp phát mỗi khung)
    const m = this.VP, p = this.planes;
    for (let i = 0; i < 6; i++) { const b = i >> 1, s = i & 1 ? -1 : 1; for (let j = 0; j < 4; j++) p[i * 4 + j] = m[j * 4 + 3] + s * m[j * 4 + b]; }
    // ma trận nghịch cho bầu trời (bỏ tịnh tiến)
    const vr = this.vrM || (this.vrM = m4()), pv = this.pvM || (this.pvM = m4()); vr.set(this.V); vr[12] = vr[13] = vr[14] = 0; mul(pv, this.P, vr); invert(this.inv, pv);
    if (this.sceneFB && this.env) this.postSun(pv);
  }
  boxVisible(x0, y0, z0, x1, y1, z1) {
    const p = this.planes;
    for (let i = 0; i < 6; i++) { const a = p[i * 4], b = p[i * 4 + 1], c = p[i * 4 + 2], d = p[i * 4 + 3]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + d < 0) return false; }
    return true;
  }
  // ---- [tgB] hậu kỳ (WebGL2, mức Sắc nét nhất): toả sáng + tia nắng + tối góc; main.js bọc cả khung bằng postBegin/postEnd ----
  postBegin(w, h) {
    this.sceneFB = null;
    if (!this.gl2 || this.q < 2 || this.postOff || this.soft) return false;
    try { if (!this.post) this.post = new Post(this, (vs, fs) => prog(this.gl, vs, fs, true)); } catch (e) { console.warn('post', e); this.postOff = true; return false; }
    if (!this.post.begin(w, h)) { this.postOff = true; return false; }
    this.sceneFB = this.post.msFB; return true;
  }
  postEnd() {
    if (!this.sceneFB) return; this.noVao(); const e = this.env || {};
    this.post.end({ bloom: e.night ? 0.5 : 0.22, thr: e.night ? 0.68 : 0.82, rays: e.night ? 0.2 : 0.45, vig: 0.14 }); // [w38gfx] nhẹ tay: toả sáng/tia nắng/tối góc vừa đủ, không làm mờ đục cảnh
    this.sceneFB = null;
  }
  // vị trí mặt trời trên khung (UV 0..1 của cả canvas) cho tia nắng; độ rõ giảm khi mặt trời ra ngoài khung / thấp dưới chân trời
  postSun(pv) {
    const d = this.env.sunN; const cx = pv[0] * d[0] + pv[4] * d[1] + pv[8] * d[2], cy = pv[1] * d[0] + pv[5] * d[1] + pv[9] * d[2], cw = pv[3] * d[0] + pv[7] * d[1] + pv[11] * d[2];
    const gl = this.gl, vp = gl.getParameter(gl.VIEWPORT), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    if (cw <= 0.02) { this.post.sun(vp, 0.5, 0.5, 0, Z3); return; }
    const nx = cx / cw, ny = cy / cw, out = Math.max(Math.abs(nx), Math.abs(ny));
    const vis = Math.max(0, Math.min(1, (1.6 - out) / 0.6)) * Math.max(0, Math.min(1, d[1] * 4 + 0.3));
    const g = this.env.sunGlow; this.post.sun(vp, (vp[0] + (nx * 0.5 + 0.5) * vp[2]) / W, (vp[1] + (ny * 0.5 + 0.5) * vp[3]) / H, vis, [g[0] * 0.38, g[1] * 0.34, g[2] * 0.26]);
  }
  // ---- môi trường ----
  // nhận thông số chủ đề từ main.js, suy ra màu nắng / ánh sáng môi trường cho cả địa hình và mô hình
  setEnv(e) {
    this.env = e; const night = !!e.night; this.stamp = (this.stamp | 0) + 1;
    const L = norm3(e.light || [0.45, 0.72, -0.5]); e.L = L; e.sunN = norm3(e.sunDir || L);
    const warm = night ? [0.62, 0.58, 0.95] : mixc([1.0, 0.93, 0.8], e.hor, 0.18);
    e.sunC = scl(warm, night ? 0.4 : 0.6);
    e.ambS = scl(mixc([1, 1, 1], e.top, night ? 0.5 : 0.35), night ? 0.66 : 0.64);
    e.ambG = scl(mixc([1, 1, 1], night ? [1.0, 0.5, 0.35] : e.hor, 0.45), night ? 0.46 : 0.42);
    e.sunGlow = night ? [0.9, 0.55, 0.5] : [1.0, 0.88, 0.62];
    this.worldEnv(e);
    this.shDirty = true; this.shFull = true;
  }
  // [world] biển / thời tiết / hiệu ứng trời theo chủ đề bản đồ (e.theme do main.setEnv truyền vào)
  worldEnv(e) {
    const th = e.theme || {}, SK = { water: 0, swamp: 1, goo: 2, ice: 3, lava: 4 };
    e.seaK = th.sea && th.sea !== 'cloud' && SK[th.sea] != null ? SK[th.sea] : -1;
    e.seaCol = th.seaCol || [0.2, 0.45, 0.7]; e.seaY = SEA_Y - 0.4;
    e.cloudY = e.seaK >= 0 ? 92 : e.clY; e.cloudA = e.seaK >= 0 ? 0.75 : 1;
    const s2 = th.sky2 || ''; e.sky2 = [s2 === 'stars' ? 1 : 0, s2 === 'aurora' ? 1 : 0, s2 === 'nebula' ? 1 : 0, s2 === 'rays' ? 1 : 0];
    e.far = mixc(e.hor, e.night ? [0.05, 0.04, 0.09] : e.top, e.night ? 0.55 : 0.32);
    // kind: 1 tuyết, 2 than hồng/tia lửa, 3 cánh hoa, 4 bụi cát, 5 đốm sáng, 6 bào tử, 7 giấy màu
    const W = { snow: [1, [0.95, 0.97, 1], [0.3, -2.2, 0.2], 0.9, 0.06, 1, 0], embers: [2, [1, 0.5, 0.15], [0.2, 1.6, 0.1], 0.6, 0.05, 0.7, 1], sparks: [2, [1, 0.7, 0.3], [0.6, -1.2, 0.3], 0.35, 0.035, 0.45, 1],
      petals: [3, [1, 0.72, 0.84], [0.8, -0.9, 0.5], 1.2, 0.08, 0.45, 0], dust: [4, [0.95, 0.82, 0.6], [2.2, -0.2, 0.8], 0.5, 0.035, 0.6, 0], motes: [5, [1, 0.88, 0.5], [0.1, 0.35, 0.1], 0.9, 0.05, 0.45, 1],
      spores: [6, [0.45, 1, 0.75], [0.1, 0.45, -0.1], 1.1, 0.055, 0.6, 1], confetti: [7, [1, 1, 1], [0.3, -1.1, 0.2], 0.8, 0.07, 0.55, 0] };
    this.PS = this.variant('s', VS_S, FS_S, skyDefs(th, e.night));
    if (e.seaK >= 0) this.PW = this.variant('w', VS_W, FS_W, seaDefs(th, this.q));
    const wx = W[th.weather]; e.wx = wx ? { kind: wx[0], col: wx[1], vel: wx[2], sway: wx[3], size: wx[4], n: wx[5], add: wx[6] } : null;
  }
  drawSea() {
    const gl = this.gl, P = this.PW, e = this.env; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uCam, this.cam); gl.uniform1f(P.u.uY, e.seaY); gl.uniform1f(P.u.uTime, this.time % 2000);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.nzTex); gl.uniform1i(P.u.uNz, 2); gl.activeTexture(gl.TEXTURE0);
    gl.uniform3fv(P.u.uCol, e.seaCol); gl.uniform1f(P.u.uKind, e.seaK); gl.uniform1f(P.u.uQ, this.q > 0 ? 1 : 0); gl.uniform2f(P.u.uFogR, e.fogN, e.fogF); this.skyU(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.plane); gl.enableVertexAttribArray(P.a.aP); gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disableVertexAttribArray(P.a.aP);
  }
  drawWeather() {
    const e = this.env, wx = e.wx; if (!wx || this.noWeather) return;
    const gl = this.gl, P = this.PP; gl.useProgram(P.p);
    const n = Math.round(this.wxN * wx.n * [0.22, 0.6, 1][this.q < 0 ? 1 : this.q]);
    gl.enable(gl.BLEND); if (wx.add) gl.blendFunc(gl.SRC_ALPHA, gl.ONE); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uCam, this.cam); gl.uniform1f(P.u.uTime, this.time % 600);
    gl.uniform3f(P.u.uBox, 46, 30, 46); gl.uniform3fv(P.u.uVel, wx.vel); gl.uniform1f(P.u.uSway, wx.sway);
    gl.uniform1f(P.u.uSize, wx.size * gl.drawingBufferHeight * 0.5 * this.P[5] * (e.splitK || 1)); gl.uniform3fv(P.u.uPC, wx.col); gl.uniform1f(P.u.uKindP, wx.kind);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.wxB); gl.enableVertexAttribArray(P.a.aP); gl.vertexAttribPointer(P.a.aP, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, n); gl.disableVertexAttribArray(P.a.aP);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  skyU(P) {
    const gl = this.gl, e = this.env, U = P.u;
    gl.uniform3fv(U.uTop, e.top); gl.uniform3fv(U.uHor, e.hor); gl.uniform3fv(U.uBot, e.bot); gl.uniform3fv(U.uSunN, e.sunN); gl.uniform3fv(U.uSunC, e.sunGlow); gl.uniform1f(U.uNight, e.night ? 1 : 0);
    if (U.uGrade) gl.uniform1f(U.uGrade, this.grade == null ? 1 : this.grade); // [tgB]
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
    gl.uniformMatrix4fv(P.u.uInv, false, this.inv); this.skyU(P); gl.uniform1f(P.u.uTime, this.time % 3000);
    gl.uniform4fv(P.u.uSky2, this.env.sky2 || [0, 0, 0, 0]); gl.uniform3fv(P.u.uFar, this.env.far || this.env.hor); // [world]
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(P.a.aP); gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(P.a.aP); gl.depthMask(true);
  }
  clouds() {
    const e = this.env; if (e.seaK >= 0) this.drawSea(); // [world] biển dưới đảo, mây lên cao (bỏ ở mức Mượt để tiết kiệm điểm ảnh)
    if (e.seaK < 0 || this.q > 0) this.cloudPlane(); this.drawWeather();
  }
  cloudPlane() {
    const gl = this.gl, P = this.PC, e = this.env; gl.useProgram(P.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uCam, this.cam); gl.uniform1f(P.u.uY, e.cloudY != null ? e.cloudY : e.clY); gl.uniform1f(P.u.uTime, this.time % 3000); if (P.u.uCA) gl.uniform1f(P.u.uCA, e.cloudA || 1);
    gl.uniform3fv(P.u.uCol, e.cloud); gl.uniform3fv(P.u.uShade, e.cloudShade); this.skyU(P);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.nzTex); gl.uniform1i(P.u.uNz, 2); gl.activeTexture(gl.TEXTURE0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.plane); gl.enableVertexAttribArray(P.a.aP); gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disableVertexAttribArray(P.a.aP);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  // ---- bóng đổ mặt trời (WebGL2): một bản đồ độ sâu phủ cả thế giới, chỉ vẽ lại khi khối thay đổi ----
  freeShadow() { this.shFull = true; this.stamp = (this.stamp | 0) + 1; const gl = this.gl; if (this.shTex) gl.deleteTexture(this.shTex); if (this.shFB) gl.deleteFramebuffer(this.shFB); this.shTex = this.shFB = null; this.shOK = false; }
  worldBounds() {
    if (this.bounds) return this.bounds; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const c of this.chunks.values()) { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); z0 = Math.min(z0, c.z); x1 = Math.max(x1, c.x + CS); y1 = Math.max(y1, c.y + CS); z1 = Math.max(z1, c.z + CS); }
    return (this.bounds = x0 > x1 ? null : [x0, y0, z0, x1, y1, z1]);
  }
  shadowPass() {
    if (!this.gl2 || !this.shSize || !this.shDirty || !this.env || !this.arr) return;
    const b = this.worldBounds(); if (!b) return;
    // [w39perf] cập nhật từng phần: khung bao (→ ma trận ánh sáng) không đổi và chỉ vài đoạn đổi → chỉ xoá + vẽ lại hình chữ nhật của chúng
    // trên bản đồ bóng (cắt kéo), vẽ các đoạn chồng lên vùng đó. Bắc cầu / phá khối liên tục không còn vẽ lại toàn bộ thế giới mỗi 0,6 s.
    const sb = this.shB, chg = this.shChg, same = this.shOK && this.shTex && sb && sb[0] === b[0] && sb[1] === b[1] && sb[2] === b[2] && sb[3] === b[3] && sb[4] === b[4] && sb[5] === b[5];
    const part = same && !this.shFull && chg && chg.size > 0 && chg.size <= Math.max(6, this.chunks.size * 0.3), q = this.q | 0;
    const now = performance.now(); if (this.shOK && now - this.shLast < (part ? [400, 250, 160] : [1400, 700, 400])[q]) return; // Mượt: thưa hơn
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
    const M = this.LVP;
    if (!part) {
    // ma trận ánh sáng trực giao ôm khít vùng có khối
    const L = this.env.L, cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2;
    const f = [-L[0], -L[1], -L[2]]; let up = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    const r = norm3([f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]); up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, mnz = 1e9, mxz = -1e9;
    for (let i = 0; i < 8; i++) { const p = [i & 1 ? b[3] : b[0], i & 2 ? b[4] : b[1], i & 4 ? b[5] : b[2]]; const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz; const X = r[0] * dx + r[1] * dy + r[2] * dz, Y = up[0] * dx + up[1] * dy + up[2] * dz, Z = f[0] * dx + f[1] * dy + f[2] * dz; mnx = Math.min(mnx, X); mxx = Math.max(mxx, X); mny = Math.min(mny, Y); mxy = Math.max(mxy, Y); mnz = Math.min(mnz, Z); mxz = Math.max(mxz, Z); }
    const sx = 2 / (mxx - mnx), sy = 2 / (mxy - mny), sz = 2 / (mxz - mnz + 2);
    const ox = -(mxx + mnx) / 2, oy = -(mxy + mny) / 2, oz = -(mnz - 1);
    // hàng: X' = sx*(r·d + ox), Y' = sy*(up·d + oy), Z' = sz*(f·d + oz)*2-1 ; d = p - c
    const rowsM = [[r, sx, ox, 0], [up, sy, oy, 0], [f, sz, oz, -1]];
    rowsM.forEach(([a, s, o, k], j) => { M[j] = a[0] * s; M[4 + j] = a[1] * s; M[8 + j] = a[2] * s; M[12 + j] = s * (o - (a[0] * cx + a[1] * cy + a[2] * cz)) + k; });
    M[3] = M[7] = M[11] = 0; M[15] = 1;
    this.shB = b.slice(); this.shGen = (this.shGen | 0) + 1;
    }
    // vùng cần vẽ lại (điểm ảnh bản đồ bóng): hợp các hình chiếu của đoạn đổi, nới 2 điểm ảnh
    let rx0 = 0, ry0 = 0, rx1 = S, ry1 = S;
    if (part) { rx0 = ry0 = 1e9; rx1 = ry1 = -1e9; const cxn = this.shCX || 1, czn = this.shCZ || 1, R = this.shRc || (this.shRc = [0, 0, 0, 0]);
      for (const k of chg) { this.lsRect((k % cxn) * CS, ((k / (cxn * czn)) | 0) * CS, (((k / cxn) | 0) % czn) * CS, S, R); rx0 = Math.min(rx0, R[0]); ry0 = Math.min(ry0, R[1]); rx1 = Math.max(rx1, R[2]); ry1 = Math.max(ry1, R[3]); }
      rx0 = Math.max(0, Math.floor(rx0) - 2); ry0 = Math.max(0, Math.floor(ry0) - 2); rx1 = Math.min(S, Math.ceil(rx1) + 2); ry1 = Math.min(S, Math.ceil(ry1) + 2);
      if (rx1 <= rx0 || ry1 <= ry0) { chg.clear(); this.shDirty = false; this.shLast = now; return; } }
    if (chg) chg.clear(); this.shFull = false;
    // vẽ độ sâu
    const vp = gl.getParameter(gl.VIEWPORT), sc = gl.isEnabled(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB); gl.viewport(0, 0, S, S);
    if (part) { gl.enable(gl.SCISSOR_TEST); gl.scissor(rx0, ry0, rx1 - rx0, ry1 - ry0); } else gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    const P = this.PSH; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uLVP, false, M);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr); gl.uniform1i(P.u.uArr, 0);
    const R = this.shRc || (this.shRc = [0, 0, 0, 0]); let nd = 0;
    for (const c of this.chunks.values()) {
      if (part) { let cr = c.shR; if (!cr || c.shG !== this.shGen) { cr = c.shR || (c.shR = [0, 0, 0, 0]); this.lsRect(c.x, c.y, c.z, S, cr); c.shG = this.shGen; } if (cr[2] < rx0 || cr[0] > rx1 || cr[3] < ry0 || cr[1] > ry1) continue; }
      nd++;
      if (c.buf) { gl.bindVertexArray(c.buf.vao); gl.drawElements(gl.TRIANGLES, c.buf.n, gl.UNSIGNED_SHORT, 0); continue; } for (let j = 0; j < 4; j++) { const m = j === 0 ? c.opq : j === 1 ? c.cut : j === 2 ? c.xp : c.trn; if (!m) continue; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); } }
    gl.bindVertexArray(null); this.curVao = null; this.shN = nd; this.shPart = part;
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFB || null);
    gl.viewport(vp[0], vp[1], vp[2], vp[3]); if (sc) gl.enable(gl.SCISSOR_TEST); else gl.disable(gl.SCISSOR_TEST);
    this.shOK = true; this.shDirty = false; this.shLast = now; this.stamp = (this.stamp | 0) + 1;
  }
  // [w39perf] hình chiếu (điểm ảnh bản đồ bóng) của hộp đoạn [x..x+CS]³ qua LVP → R = [x0, y0, x1, y1]
  lsRect(x, y, z, S, R) {
    const M = this.LVP; let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
    for (let i = 0; i < 8; i++) { const px = i & 1 ? x + CS : x, py = i & 2 ? y + CS : y, pz = i & 4 ? z + CS : z; const u = (M[0] * px + M[4] * py + M[8] * pz + M[12]) * 0.5 + 0.5, v = (M[1] * px + M[5] * py + M[9] * pz + M[13]) * 0.5 + 0.5; if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; }
    R[0] = a0 * S; R[1] = b0 * S; R[2] = a1 * S; R[3] = b1 * S; return R;
  }
  terrain(trans) {
    if (trans) { this.terrainPass(this.PT, 'trn', true); return 0; }
    // [world] đặc: không discard, sắp gần → xa; rồi khối cắt alpha (lá, cỏ); cuối cùng là trời ở độ sâu xa nhất
    const cam = this.cam, ord = this.cOrd; ord.length = 0;
    // [w39perf] + cắt theo khoảng cách: đoạn mà điểm gần nhất đã xa hơn tầm sương (màu = màu trời) thì bỏ hẳn (bớt lệnh vẽ ở bản đồ 8 đội / sảnh)
    const fr = (this.env && this.env.fogF || 1e4) + 1, fr2 = fr * fr; this.cullN = 0;
    for (const c of this.chunks.values()) { const ex = Math.max(c.x - cam[0], 0, cam[0] - c.x - CS), ey = Math.max(c.y - cam[1], 0, cam[1] - c.y - CS), ez = Math.max(c.z - cam[2], 0, cam[2] - c.z - CS); if (ex * ex + ey * ey + ez * ez > fr2) { this.cullN++; continue; }
      if (!this.boxVisible(c.x, c.y, c.z, c.x + CS, c.y + CS, c.z + CS)) continue; const dx = c.x + 8 - cam[0], dy = c.y + 8 - cam[1], dz = c.z + 8 - cam[2]; c.d2 = dx * dx + dy * dy + dz * dz; ord.push(c); }
    ord.sort((a, b) => a.d2 - b.d2);
    // khối đặc là bề mặt kín, quay mặt nhất quán → loại mặt sau (GPU khỏi dựng nửa số tam giác)
    const gl = this.gl; gl.enable(gl.CULL_FACE); gl.cullFace(this.cullBack === false ? gl.FRONT : gl.BACK);
    // lá: mức Mượt vẽ đặc (lỗ lá tô màu trung bình, không discard → kiểm tra độ sâu sớm) cùng lệnh với khối đặc; mức Đẹp+ cắt alpha
    const n = this.terrainPass(this.PTO, this.q === 0 ? 'oc' : 'opq', false, ord);
    if (this.q !== 0) this.terrainPass(this.PT, 'cut', false, ord); gl.disable(gl.CULL_FACE);
    this.terrainPass(this.PT, 'xp', false, ord);
    if (this.skyPending) this.drawSky();
    return n;
  }
  terrainPass(P, key, trans, list) {
    const gl = this.gl, e = this.env; gl.useProgram(P.p);
    // [tggfx] đồng phục tĩnh của chương trình chỉ đặt 1 lần mỗi khung nhìn (stamp đổi khi đổi máy ảnh / môi trường / bóng đổ)
    if (P.stamp !== this.stamp) {
      P.stamp = this.stamp;
      gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uCam, this.cam);
      gl.uniform2f(P.u.uFogR, e.fogN, e.fogF); gl.uniform1f(P.u.uDay, e.day); gl.uniform3fv(P.u.uTint, e.tint); gl.uniform3fv(P.u.uVoid, e.bot);
      if (P.u.uTimeT) gl.uniform1f(P.u.uTimeT, this.time % 1000); // [world]
      if (P.u.uBL) gl.uniform1f(P.u.uBL, e.night ? 1.35 : 0.55); // [tggfx] đèn rõ về đêm, nhẹ ban ngày
      if (P.u.uAOk) gl.uniform1f(P.u.uAOk, this.q === 0 ? 0.85 : 1); if (P.u.uPix) gl.uniform1f(P.u.uPix, this.q === 0 ? 0 : 1);
      this.skyU(P); this.litU(P); P.trans = -1;
      if (P.u.uSway) gl.uniform1f(P.u.uSway, this.noSway ? 0 : 1); // [tgB] gió lay cây cỏ / lá
      if (P.u.uNz) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.nzTex); gl.uniform1i(P.u.uNz, 2); }
      if (this.gl2) gl.uniform1i(P.u.uArr, 0); else gl.uniform1i(P.u.uAtlas, 0);
    } else if (this.gl2 && P.u.uShM) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (this.shOK && this.shSize > 0 && this.shTex) || this.shDummy); }
    gl.activeTexture(gl.TEXTURE0);
    if (this.gl2) gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr); else gl.bindTexture(gl.TEXTURE_2D, this.atlasT || this.atlas);
    if (P.trans !== (trans ? 1 : 0)) { P.trans = trans ? 1 : 0; gl.uniform1f(P.u.uTrans, P.trans); }
    const A = P.a, V = this.gl2; if (!V) { gl.enableVertexAttribArray(A.aPos); gl.enableVertexAttribArray(A.aUV); gl.enableVertexAttribArray(A.aTile); gl.enableVertexAttribArray(A.aLight); }
    if (trans) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    let drawn = 0; const oc = key === 'oc'; if (oc) key = 'opq';
    for (const c of (list || this.chunks.values())) {
      if (!list && !this.boxVisible(c.x, c.y, c.z, c.x + CS, c.y + CS, c.z + CS)) continue;
      let m = c[key], n, off;
      if (oc) { const ct = c.cut; if (!m) { m = ct; if (!m) continue; n = m.n; off = m.off; } else { n = m.n; off = m.off; if (ct) { if (c.buf) n += ct.n; else { this.drawPart(ct, A, V); drawn++; } } } }
      else { if (!m) continue; n = m.n; off = m.off; }
      this.drawPart(m, A, V, n, off); drawn++;
    }
    if (V) { gl.bindVertexArray(null); this.curVao = null; } else { gl.disableVertexAttribArray(A.aPos); gl.disableVertexAttribArray(A.aUV); gl.disableVertexAttribArray(A.aTile); gl.disableVertexAttribArray(A.aLight); }
    if (trans) { gl.disable(gl.BLEND); gl.depthMask(true); }
    return drawn;
  }
  drawPart(m, A, V, n = m.n, off = m.off) {
    const gl = this.gl;
    if (V) { if (this.curVao !== m.vao) { gl.bindVertexArray(m.vao); this.curVao = m.vao; } }
    else {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 28, 12);
      gl.vertexAttribPointer(A.aTile, 1, gl.FLOAT, false, 28, 20); gl.vertexAttribPointer(A.aLight, 1, gl.FLOAT, false, 28, 24);
    }
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, off);
  }
  // ---- mô hình ----
  mesh(data) { // data: {v: Float32Array (11 float/đỉnh), i: Uint16Array}
    const gl = this.gl; this.noVao(); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data.v, gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.i, gl.STATIC_DRAW);
    let vao = null; if (this.gl2) { vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); for (const i of [0, 4, 1, 5]) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(5, 3, gl.FLOAT, false, 44, 32); gl.bindVertexArray(null); }
    return { vb, ib, n: data.i.length, vao };
  }
  freeMesh(m) { if (m && m.vb) { this.noVao(); this.gl.deleteBuffer(m.vb); this.gl.deleteBuffer(m.ib); if (m.vao) this.gl.deleteVertexArray(m.vao); m.vb = m.ib = m.vao = null; m.n = 0; } } // [flow]
  // [tggfx] chọn tối đa 8 (Mượt: 4) đèn gần máy ảnh nhất từ chỉ mục nguồn sáng của thế giới (làm mới mỗi 0,25 s hoặc khi đi xa)
  pickLights(world, cam) {
    if (!this.plP) { this.plP = new Float32Array(32); this.plC = new Float32Array(24); this.plA = new Float32Array(3); this.npl = 0; this.plT = -1; this.plAt = [1e9, 0, 0]; this.plS = []; }
    const e = this.env; if (!world || !e) { this.npl = 0; return; }
    const em = world._lf ? emitters(world) : null, moved = Math.abs(cam[0] - this.plAt[0]) + Math.abs(cam[1] - this.plAt[1]) + Math.abs(cam[2] - this.plAt[2]);
    if (em && (this.time - this.plT > 0.25 || moved > 3 || this.plW !== em)) {
      this.plT = this.time; this.plW = em; this.plAt[0] = cam[0]; this.plAt[1] = cam[1]; this.plAt[2] = cam[2];
      const max = this.q === 0 ? 4 : 8, sx = world.sx, sz = world.sz, d = world.d, S = this.plS; S.length = 0;
      for (let k = 0; k < em.length; k++) { const i = em[k], l = LIGHT_LEM[d[i]]; if (l < 8) continue; const x = i % sx + 0.5, z = ((i / sx) | 0) % sz + 0.5, y = ((i / (sx * sz)) | 0) + 0.5; const dd = Math.abs(x - cam[0]) + Math.abs(y - cam[1]) + Math.abs(z - cam[2]); if (dd > 40) continue; S.push(dd, x, y, z, l, LIGHT_HUE[d[i]]); }
      const idx = []; for (let j = 0; j < S.length; j += 6) idx.push(j); idx.sort((a, b) => S[a] - S[b]);
      const k0 = e.night ? 1.5 : 0.6; let n = 0;
      for (const j of idx) { if (n >= max) break; const o = n * 4, c = HUE_RGB[S[j + 5]]; this.plP[o] = S[j + 1]; this.plP[o + 1] = S[j + 2]; this.plP[o + 2] = S[j + 3]; this.plP[o + 3] = S[j + 4] - 2.5; const g = k0 * 0.55; this.plC[n * 3] = c[0] * g; this.plC[n * 3 + 1] = c[1] * g; this.plC[n * 3 + 2] = c[2] * g; n++; }
      this.npl = n; this.stamp = (this.stamp | 0) + 1;
    }
    // ánh sáng tại mắt (cho tay / vật cầm ở góc nhìn thứ nhất)
    const A = this.plA; A[0] = A[1] = A[2] = 0;
    for (let i = 0; i < this.npl; i++) { const o = i * 4, dl = Math.hypot(this.plP[o] - cam[0], this.plP[o + 1] - cam[1], this.plP[o + 2] - cam[2]); const a = Math.max(0, 1 - dl / this.plP[o + 3]); const w = a * a * 0.8; A[0] += this.plC[i * 3] * w; A[1] += this.plC[i * 3 + 1] * w; A[2] += this.plC[i * 3 + 2] * w; }
  }
  beginModels(vp = this.VP, cam = this.cam) {
    const gl = this.gl, P = this.PM, e = this.env; this.noVao(); gl.useProgram(P.p);
    // góc nhìn thứ nhất: mô hình ở toạ độ máy ảnh → xoay hướng nắng vào không gian nhìn, tắt bóng đổ
    const fp = vp !== this.VP;
    if (fp || P.mk !== this.stamp) { // [tggfx] lần thứ 2+ trong cùng khung nhìn: bỏ qua đồng phục tĩnh
      gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniform3fv(P.u.uCam, cam);
      gl.uniform2f(P.u.uFogR, e.fogN, e.fogF);
      let L = null; if (fp) { const V = this.V, l = e.L; L = norm3([V[0] * l[0] + V[4] * l[1] + V[8] * l[2], V[1] * l[0] + V[5] * l[1] + V[9] * l[2], V[2] * l[0] + V[6] * l[1] + V[10] * l[2]]); }
      this.skyU(P); this.litU(P, L); gl.uniform1f(P.u.uRim, L ? 0.12 : 0.28);
      gl.uniform1i(P.u.uTex, 0); P.mk = fp ? -1 : this.stamp;
      if (P.u.uNPL) { // [tggfx] góc nhìn thứ nhất (toạ độ máy ảnh): chỉ cộng ánh sáng đèn tại mắt → vật cầm tay ửng sáng khi đứng gần đèn
        const n = fp || !this.plP ? 0 : this.npl; gl.uniform1i(P.u.uNPL, n); if (n) { gl.uniform4fv(P.u['uPL[0]'] || P.u.uPL, this.plP); gl.uniform3fv(P.u['uPC[0]'] || P.u.uPC, this.plC); }
        gl.uniform3fv(P.u.uPA, fp && this.plA ? this.plA : Z3);
      }
    } else if (P.u.uShM) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (this.shOK && this.shSize > 0 && this.shTex) || this.shDummy); }
    gl.activeTexture(gl.TEXTURE0);
    const A = P.a; gl.enableVertexAttribArray(A.aPos); gl.enableVertexAttribArray(A.aNorm); gl.enableVertexAttribArray(A.aUV); gl.enableVertexAttribArray(A.aCol);
    this.curTex = null; const st = this.st || (this.st = { tint: new Float32Array(4), alpha: -1, emis: -1, uvt: new Float32Array(4) });
    st.tint.fill(NaN); st.uvt.fill(NaN); st.alpha = st.emis = NaN; // đặt lại → lời gọi dưới chắc chắn gửi đủ
    this.model(this.mDef || (this.mDef = { tint: [0, 0, 0, 0], alpha: 1, emis: 0, uvt: [1, 1, 0, 0] }));
  }
  // [tggfx] chỉ gửi đồng phục khi giá trị thật sự đổi (trước đây mỗi lời gọi gửi lại cả 4)
  model(o) {
    const gl = this.gl, U = this.PM.u, st = this.st;
    if (o.tint) { const t = o.tint, c = st.tint; if (c[0] !== t[0] || c[1] !== t[1] || c[2] !== t[2] || c[3] !== t[3]) { c[0] = t[0]; c[1] = t[1]; c[2] = t[2]; c[3] = t[3]; gl.uniform4fv(U.uTintM, c); } }
    if (o.alpha != null && o.alpha !== st.alpha) { st.alpha = o.alpha; gl.uniform1f(U.uAlpha, o.alpha); }
    if (o.emis != null && o.emis !== st.emis) { st.emis = o.emis; gl.uniform1f(U.uEmis, o.emis); }
    if (o.uvt) { const t = o.uvt, c = st.uvt; if (c[0] !== t[0] || c[1] !== t[1] || c[2] !== t[2] || c[3] !== t[3]) { c[0] = t[0]; c[1] = t[1]; c[2] = t[2]; c[3] = t[3]; gl.uniform4fv(U.uUVT, c); } }
  }
  draw(mesh, M, tex) {
    const gl = this.gl, P = this.PM, A = P.a;
    if (tex !== this.curTex) { gl.bindTexture(gl.TEXTURE_2D, tex); this.curTex = tex; }
    gl.uniformMatrix4fv(P.u.uM, false, M);
    if (mesh.vao) { if (this.curVao !== mesh.vao) { gl.bindVertexArray(mesh.vao); this.curVao = mesh.vao; } gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0); return; }
    this.noVao();
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(A.aNorm, 3, gl.FLOAT, false, 44, 12);
    gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(A.aCol, 3, gl.FLOAT, false, 44, 32);
    gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0);
  }
  // lưới động (hạt, dây...) – v: Float32Array 11 float/đỉnh
  drawDyn(v, nv, idx, ni, M, tex) {
    const gl = this.gl, P = this.PM, A = P.a;
    if (tex !== this.curTex) { gl.bindTexture(gl.TEXTURE_2D, tex); this.curTex = tex; }
    gl.uniformMatrix4fv(P.u.uM, false, M || ident(this.M)); this.noVao();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn); if (this.gl2) gl.bufferData(gl.ARRAY_BUFFER, v, gl.STREAM_DRAW, 0, nv * 11); else gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, nv * 11), gl.STREAM_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.dynI); if (this.gl2) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STREAM_DRAW, 0, ni); else gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx.subarray(0, ni), gl.STREAM_DRAW);
    gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(A.aNorm, 3, gl.FLOAT, false, 44, 12);
    gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(A.aCol, 3, gl.FLOAT, false, 44, 32);
    gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
  }
  // [w31gfx] hạt mềm: v = 11 float/đỉnh (vị trí 3, góc 2, nửa cạnh 1, mã 1, rgba 4); nP khói (hoà trộn alpha) rồi nG quầng (cộng màu), cùng 1 bộ đệm
  drawSoft(v, nP, nG, idx) {
    const n = nP + nG; if (!n) return; const gl = this.gl, P = this.PQ, U = P.u, V = this.V; this.noVao(); gl.useProgram(P.p);
    gl.uniformMatrix4fv(U.uVP, false, this.VP); gl.uniform3fv(U.uCam, this.cam); gl.uniform3f(U.uCR, V[0], V[4], V[8]); gl.uniform3f(U.uCU, V[1], V[5], V[9]);
    if (P.qs !== this.stamp) { P.qs = this.stamp; const e = this.env; gl.uniform2f(U.uFogR, e.fogN, e.fogF); this.skyU(P); this.litU(P); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn); if (this.gl2) gl.bufferData(gl.ARRAY_BUFFER, v, gl.STREAM_DRAW, 0, n * 44); else gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, n * 44), gl.STREAM_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.dynI); if (this.gl2) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STREAM_DRAW, 0, n * 6); else gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx.subarray(0, n * 6), gl.STREAM_DRAW);
    for (const i of [0, 1, 2, 3, 5]) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 44, 20); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 44, 28);
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (nP) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.TRIANGLES, nP * 6, gl.UNSIGNED_SHORT, 0); }
    if (nG) { gl.blendFunc(gl.ONE, gl.ONE); gl.drawElements(gl.TRIANGLES, nG * 6, gl.UNSIGNED_SHORT, nP * 12); }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true);
    for (const i of [2, 3]) gl.disableVertexAttribArray(i);
    gl.useProgram(this.PM.p); // trả lại chương trình mô hình (main.js gọi endModels ngay sau)
  }
  endModels() { const gl = this.gl, A = this.PM.a; this.noVao(); gl.disableVertexAttribArray(A.aPos); gl.disableVertexAttribArray(A.aNorm); gl.disableVertexAttribArray(A.aUV); gl.disableVertexAttribArray(A.aCol); }
}
