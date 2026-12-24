// Chi tiết bề mặt thủ tục dùng chung (đồ vật + sàn): tách riêng để Đền Hoàng Hôn của bộ dùng mà không phải nạp cả bộ đấu trường.
// Chi tiết bề mặt thủ tục cho mọi đồ vật (U.det ≥ 1, không dùng ở Thủy mặc): loang màu chống lặp, vân dọc (gỗ / vệt mưa trên đá),
// tối dần sát đất (che khuất tiếp đất), rêu / tuyết phủ mặt hướng lên, ướt (tối + bóng) khi trời mưa, đèn lồng / cửa sổ chập chờn từng chiếc.
export const DET_V = `varying vec3 vWp, vWn;`;
export const DET_VB = `
#ifdef USE_INSTANCING
vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
#else
vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);
#endif`;
export const DET_F = `
varying vec3 vWp, vWn; uniform vec4 uMoss; uniform vec3 uDet; uniform float uTimeE;
float dH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float dN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(dH(i),dH(i+vec2(1,0)),f.x), mix(dH(i+vec2(0,1)),dH(i+vec2(1,1)),f.x), f.y); }
float dF(vec2 p){ return dN(p)*.55 + dN(p*2.13+5.1)*.3 + dN(p*4.37+1.7)*.15; }`;
export const DET_C = `
float eWet = 0.;
{ vec3 an = abs(vWn); vec2 pu = an.y > .62 ? vWp.xz : (an.x > an.z ? vWp.zy : vWp.xy); float up = smoothstep(.45, .9, vWn.y);
  float b = dF(pu*1.35); diffuseColor.rgb *= .84 + .3*b;
  #if DETL > 1
  float wd = smoothstep(.07, .0, abs(vMat.y - .74))*step(vMat.x, .2), gr = dN(vec2(pu.x*17., pu.y*1.1))*.6 + dN(vec2(pu.x*41., pu.y*2.3))*.4, rs = dN(vec2(pu.x*7.3, pu.y*.5 + 3.));
  diffuseColor.rgb *= mix(1., .8 + .34*gr, (1.-up)*uDet.y*wd) * mix(1., .9 + .14*rs, (1.-up)*(1.-wd)*.8);
  #endif
  float hy = vWp.y - uDet.z; diffuseColor.rgb *= 1. - .38*smoothstep(.75, 0., hy)*smoothstep(-.35, 0., hy);
  if (uMoss.w > 0.) { float m = smoothstep(.5, .78, dF(pu*.62 + 3.) + .25*smoothstep(.9, 0., hy) + .2*up - .1) * (up*.85 + .25*smoothstep(1.2, 0., hy)) * uMoss.w; diffuseColor.rgb = mix(diffuseColor.rgb, uMoss.rgb*(.75 + .5*b), clamp(m, 0., 1.)); }
  eWet = uDet.x*(.55 + .45*up); diffuseColor.rgb *= 1. - .32*eWet; }`;
// chỉ phần chi tiết (không làm mờ khi che) – cho vật liệu ngoài bộ đấu trường (Đền Hoàng Hôn của bộ). U cần uTimeE, uMoss, uDet, det
export function detailMat(m, U, key) { const det = U.det || 0; if (!det) return m; const prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { prev.call(m, s, r); s.uniforms.uMoss = U.uMoss; s.uniforms.uDet = U.uDet; s.uniforms.uTimeE = U.uTimeE; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DET_V).replace('#include <project_vertex>', DET_VB + '\n#include <project_vertex>');
    s.fragmentShader = '#define DETL ' + det + '\n' + s.fragmentShader.replace('#include <common>', '#include <common>' + DET_F).replace('#include <color_fragment>', '#include <color_fragment>' + DET_C).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.roughness = mix(material.roughness, .14, eWet*.8);')
      .replace('vMat.z * uGlow', 'vMat.z * uGlow * (1. + .22*(dN(vec2(uTimeE*7.3 + vWp.x*3.1, vWp.z*2.3 + vWp.y)) - .5) + .1*sin(uTimeE*17. + vWp.x*5.))'); };
  m.customProgramCacheKey = () => pk.call(m) + '|det' + det + (key || ''); return m; }
// sàn ngoài bộ: loang màu chống lặp + gồ ghề vi mô (cần varying vec3 vW trong mảnh)
export function floorDet(f, det) { if (!det) return f; return f.replace('#include <common>', `#include <common>
float kH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float kN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(kH(i),kH(i+vec2(1,0)),f.x), mix(kH(i+vec2(0,1)),kH(i+vec2(1,1)),f.x), f.y); }
float kF(vec2 p){ return kN(p)*.55 + kN(p*2.07+3.3)*.3 + kN(p*4.21+7.7)*.15; }`).replace('#include <map_fragment>', '#include <map_fragment>\n{ float b = kF(vW.xz*.21 + 11.), c = kF(vW.xz*1.7); diffuseColor.rgb *= (.88 + .24*b)*(.94 + .12*c); }')
  .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 p = vW.xz*2.3; float h0 = kF(p), hx = kF(p + vec2(.07, 0.)), hz = kF(p + vec2(0., .07)); normal = normalize(normal + mat3(viewMatrix)*vec3(-(hx - h0), 0., -(hz - h0))*${det > 1 ? '5.' : '3.5'}); }`); }
