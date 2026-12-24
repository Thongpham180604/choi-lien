// Hai phương án mỹ thuật, đổi trực tiếp trong trận:
//   'muc'  – Thủy mặc: tô khối theo bậc, viền mực, nền giấy, cảnh gần như đơn sắc, chỉ võ sĩ có màu.
//   'vohiep' – Võ hiệp hoàng hôn: vật liệu PBR cách điệu, nắng xiên, phản chiếu môi trường, toả sáng.
import * as T from '../vendor/three.min.js';

export const LOOKS = {
  vohiep: { id: 'vohiep', name: 'Võ hiệp hoàng hôn', toon: false, sun: '#ffc596', sunI: 4.7, sky: '#a5bdf0', gnd: '#7d6a5c', hemiI: 1.2, envI: 0.62, fog: '#cf9b86', fogN: 26, fogF: 118, rim: [1.0, 0.56, 0.3], rimI: 0.75, exposure: 1.12, bloom: 0.62, thr: 1.05, sat: 1, sceneSat: 1, vig: 0.34, trail: ['#ffe2b0', '#a8f0e0'], leaf: ['#d9482b', '#f0913a', '#b8302a'] },
  muc: { id: 'muc', name: 'Thủy mặc', toon: true, sun: '#fff3df', sunI: 2.6, sky: '#dfe3e6', gnd: '#b9ad99', hemiI: 1.45, envI: 0, fog: '#e6dcc6', fogN: 15, fogF: 74, rim: [1, 0.95, 0.85], rimI: 0.16, exposure: 1, bloom: 0.18, thr: 1.3, sat: 1.02, sceneSat: 0.13, vig: 0.3, trail: ['#1c1613', '#173733'], leaf: ['#b3261f', '#8d1f1b', '#cf4636'] }
};
let grad = null;
function ramp() { if (grad) return grad; const d = new Uint8Array([92, 92, 92, 255, 150, 150, 150, 255, 236, 236, 236, 255, 255, 255, 255, 255]); grad = new T.DataTexture(d, 4, 1, T.RGBAFormat); grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true; return grad; }

// Chất vải theo toạ độ nghỉ của thân: nếp gấp dọc, hoa văn gấm hình thoi, bóng khuất dưới đai và nách
const FAB = `
varying vec3 vR; float fh(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float fn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }
void fabric(inout vec3 c, inout float r){ float cl = step(.8,vMat.y)*step(vMat.y,.9)*step(vMat.x,.1), ar = abs(vR.z) > 15.5 && vR.y > 74. ? 1. : 0.; float u = ar > .5 ? vR.x*.17 : atan(vR.z, vR.x)*2.86, v = vR.y*.17;
  float w = max(fwidth(u), fwidth(v)), d = abs(fract(u)-.5)+abs(fract(v*.8)-.5), g = smoothstep(.055+w,.02,abs(d-.5)) + smoothstep(.13+w,.09,abs(d-.0)) ; g *= cl*smoothstep(.45,.12,w);
  float fold = fn(vec2(u*1.6, v*.32))*.6 + fn(vec2(u*4.1+9., v*.8))*.4; float metal = step(.3, vMat.x);
  c *= mix(1., .70 + .56*fold, cl); c *= 1. + .20*g; r -= .22*g; c *= mix(1., .80+.34*fn(vR.xy*.32+vR.z*.21), metal); r += metal*.22*(fn(vR.xy*.7+vR.z*.5)-.4);
  float y = vR.y; c *= 1. - .42*smoothstep(6.5,0.,abs(y-88.))*step(abs(vR.z),22.)*cl; c *= mix(.62, 1., smoothstep(10., 62., y + (1.-cl)*30.)); if (ar < .5) c *= 1. - .3*smoothstep(12.5,16.5,abs(vR.z))*smoothstep(100.,112.,y)*smoothstep(132.,122.,y); }`;

// Vân thép rèn (damascus/hamon) trên lưỡi và đường chạm khắc trên phụ kiện vàng/đồng của vũ khí: đường đồng mức của nhiễu theo toạ độ nghỉ
const ENG = `
float eh(vec2 p){ p = fract(p*vec2(127.1,311.7)); p += dot(p,p+19.19); return fract(p.x*p.y); } float en(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(eh(i),eh(i+vec2(1,0)),f.x),mix(eh(i+vec2(0,1)),eh(i+vec2(1,1)),f.x),f.y); }
void engrave(inout vec3 c, inout float r){ if (vMat.x < .5) return; vec2 q = vec2(vR.x*.4 + vR.z*.25, vR.y*.07); float n = en(q*1.3) + .5*en(q*2.9+7.) , l = fract(n*3.), w = fwidth(n*3.)*1.2 + .02, ln = smoothstep(w, 0., abs(l-.5)-.36) * smoothstep(.5, .1, fwidth(q.y)*6.);
  float steel = step(vMat.y, .3) * step(.93, vMat.x) * step(c.b, c.r*1.35+.2); float fit = step(.96, vMat.x) * step(c.b*1.25, c.r);
  c *= 1. - ln*(steel*.1 + fit*.34); r += ln*(steel*.12 + fit*.25); c *= mix(1., .95 + .1*en(vR.xy*.5), steel); }`;
// Ánh sáng riêng theo chất (chỉ nhân vật / vũ khí, không áp cho cảnh): mã chất nằm ở aMat.x âm (geo.js MAT, arm/kit.js M):
//   da −0.1: ánh sáng quấn + tán xạ đỏ ở vùng chuyển sáng tối · vải −0.2: ánh nhung ở góc xiên · da thuộc −0.3: bóng mờ · tóc/lông −0.4, lụa −0.5: vệt bóng dị hướng
//   kim loại (x > .5): vệt mài dị hướng dọc trục +y của vật (lưỡi, nòng, phiến giáp)
const LIT = `
varying vec3 vAx; float gCls; vec3 gAlb;
void RE_Direct_K( const in IncidentLight dl, const in vec3 gp, const in vec3 N, const in vec3 Vv, const in vec3 ccN, const in PhysicalMaterial mt, inout ReflectedLight rl ) {
  RE_Direct_Physical( dl, gp, N, Vv, ccN, mt, rl );
  float nl = dot(N, dl.direction), nv = clamp(dot(N, Vv), 0., 1.); vec3 H = normalize(dl.direction + Vv);
  if (gCls > .5 && gCls < 1.5) { float wr = max(0., (nl + .55) / 1.55) - max(nl, 0.); rl.directDiffuse += dl.color * BRDF_Lambert(gAlb) * vec3(1., .38, .26) * wr * 1.05;
    rl.directSpecular += dl.color * pow(max(dot(N, H), 0.), 26.) * .06 * max(nl, 0.); }
  else if (gCls > 1.5 && gCls < 2.5) { float sh = pow(1. - nv, 4.) * clamp(nl + .2, 0., 1.); rl.directSpecular += dl.color * mix(gAlb, vec3(1.), .35) * sh * .15; }
  else if (gCls > 2.5 && gCls < 3.5) { rl.directSpecular += dl.color * pow(max(dot(N, H), 0.), 48.) * .16 * max(nl, 0.); }
  else if (gCls > 3.5) { vec3 Tt = vAx - N * dot(N, vAx); if (dot(Tt, Tt) > 1e-4) { Tt = normalize(Tt); float th = dot(Tt, H), s1 = pow(sqrt(max(0., 1. - th*th)), gCls > 4.5 ? 40. : 70.), th2 = dot(Tt, normalize(H + N*.22)), s2 = pow(sqrt(max(0., 1. - th2*th2)), 18.);
      rl.directSpecular += dl.color * (s1 * (gCls > 4.5 ? .3 : .09) + s2 * .1 * gAlb * 1.5) * clamp(nl + .25, 0., 1.) * clamp(1.15 - mt.roughness, 0., 1.); } }
  if (mt.metalness > .5) { vec3 Tt = vAx - N * dot(N, vAx); if (dot(Tt, Tt) > 1e-4) { Tt = normalize(Tt); float th = dot(Tt, H), s = pow(sqrt(max(0., 1. - th*th)), 90.) * (1. - mt.roughness);
      rl.directSpecular += dl.color * mt.specularColor * s * .55 * max(nl, 0.); } }
}
#undef RE_Direct
#define RE_Direct RE_Direct_K`;
// Vật liệu bề mặt chung: màu đỉnh + aMat (kim loại, nhám, phát sáng) → mỗi nhân vật chỉ một lượt vẽ
export function surface(look, o = {}) {
  const u = { uFlash: { value: new T.Vector3() }, uRim: { value: new T.Vector3(...look.rim).multiplyScalar(look.rimI * (o.rim ?? 1)) }, uSat: { value: o.scene ? look.sceneSat : look.sat }, uGlow: { value: o.glow ?? 1 }, uTime: { value: 0 }, uDis: { value: 0 } };
  const base = { vertexColors: true, side: o.double ? T.DoubleSide : T.FrontSide, map: o.map || null, alphaTest: o.alphaTest || 0 };
  const m = look.toon ? new T.MeshToonMaterial({ ...base, gradientMap: ramp() }) : new T.MeshStandardMaterial({ ...base, metalness: 1, roughness: 1, envMapIntensity: look.envI });
  const lit = !look.toon && !o.scene && o.lit !== false, vr = o.fab || o.eng;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMat; uniform float uTime;' + (vr ? '\nvarying vec3 vR;' : '') + (lit ? '\nvarying vec3 vAx;' : '') + (o.wave ? '\nattribute float aWave;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;' + (vr ? '\nvR = position;' : '') + (o.wave ? '\n{ float w = aWave; transformed.xz += w * vec2(sin(uTime*2.1 + position.y*1.7 + position.x*.8), cos(uTime*1.7 + position.y*1.9 + position.z*.7)) * ' + o.wave.toFixed(3) + '; }' : ''));
    if (lit) s.vertexShader = s.vertexShader.replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n{ vec3 ax = vec3(0., 1., 0.);\n#ifdef USE_SKINNING\nax = (skinMatrix * vec4(ax, 0.)).xyz;\n#endif\nvAx = normalize(normalMatrix * ax); }');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat; uniform vec3 uFlash, uRim; uniform float uSat, uGlow, uDis, uTime;' + (vr ? '\nvarying vec3 vR;' : '') + (o.fab ? FAB.replace('varying vec3 vR;', '') : '') + (o.eng ? ENG : ''));
    if (lit) f = f.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + LIT).replace('#include <lights_fragment_begin>', 'gCls = vMat.x < -.05 ? floor(-vMat.x * 10. + .5) : 0.; gAlb = diffuseColor.rgb;\n#include <lights_fragment_begin>');
    f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = max(diffuseColor.rgb, vec3(0.));\n{ float l = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = mix(vec3(l)*' + (look.toon && o.scene ? 'vec3(1.12,1.06,.96)+vec3(.075,.07,.06)' : '1.0') + ', diffuseColor.rgb, uSat); }' + (o.fab ? '\nfloat fabR = 0.; fabric(diffuseColor.rgb, fabR);' : '\nfloat fabR = 0.;') + (o.eng ? '\nengrave(diffuseColor.rgb, fabR);' : ''));
    if (!look.toon) f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * vMat.y + fabR, .06, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * clamp(vMat.x, 0., 1.);');
    f = f.replace('#include <opaque_fragment>', `
      { vec3 V = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, V), 0., 1.), 3.2), mx = clamp(vMat.x, 0., 1.);
        #if NUM_DIR_LIGHTS > 0
        vec3 Ld = directionalLights[0].direction; float back = .35 + .65*smoothstep(-.35,.6, dot(normal, Ld)+.25);
        ${look.toon ? 'vec3 H = normalize(V + Ld); float sp = smoothstep(.985,.99, max(dot(normal,H),0.)) * step(.3, vMat.x) + smoothstep(.80,.82, max(dot(normal,H),0.))*.28*step(.3, vMat.x); outgoingLight += sp * vec3(.9);' : ''}
        #else
        float back = 1.;
        #endif
        outgoingLight += uRim * fr * back * ${look.toon ? 'smoothstep(.12,.16,fr)' : '(.35+.65*(1.-mx))'};
        outgoingLight += diffuseColor.rgb * vMat.z * uGlow${look.toon ? '*.45' : ''} * (1. + .22 * step(vMat.y, .15) * step(.5, vMat.z) * sin(uTime * 3.1 + vMat.z * 7.)); // ngọc khảm: sáng nhịp nhẹ
        outgoingLight = mix(outgoingLight, uFlash, clamp(max(max(uFlash.x,uFlash.y),uFlash.z)*(.35+.65*fr), 0., .92)); }
      outgoingLight = clamp(outgoingLight, vec3(0.), vec3(9.));
      #include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => [look.id, o.scene ? 1 : 0, o.wave || 0, o.fab ? 1 : 0, o.eng ? 1 : 0, lit ? 1 : 0].join('|'); m.u = u; return m;
}
// Viền mực: lưới lộn mặt, đẩy ra theo pháp tuyến, dày gần như cố định trên màn hình, nét đậm nhạt theo chỗ
export function outline(px, color = '#120d0b') {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide, fog: false }); m.u = { uW: { value: px }, uAsp: { value: 1 } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, m.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uW, uAsp;').replace('#include <project_vertex>', `
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;
    #ifdef USE_SKINNING
    mat4 skM = skinWeight.x*boneMatX + skinWeight.y*boneMatY + skinWeight.z*boneMatZ + skinWeight.w*boneMatW; vec3 nn = normalize((modelViewMatrix * vec4((bindMatrixInverse * skM * bindMatrix * vec4(normal,0.)).xyz, 0.)).xyz);
    #else
    vec3 nn = normalize((modelViewMatrix * vec4(normal,0.)).xyz);
    #endif
    float k = uW * (.62 + .38*sin(position.y*.11 + position.x*.17)); gl_Position.xy += normalize(nn.xy + 1e-5) * vec2(1./uAsp, 1.) * k * clamp(gl_Position.w, 2., 14.) * .00125 * (1.+3./max(gl_Position.w,2.)); gl_Position.z += .0004*gl_Position.w;`); };
  m.customProgramCacheKey = () => 'outline'; return m;
}
