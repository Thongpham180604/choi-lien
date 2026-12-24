// Đấu trường 3D cho mọi bản đồ của Chiến Hồn – buildArena(id, look, opts) → { group, floorY, bounds, lights, update, dispose, … }
// id: mọi id trong data.js MAPS, 'rand', 'adv:<map>' (phiêu lưu – sàn dài), 'tower:<n>' (tầng tháp), 'boss:<map>' (trận trùm),
//     'lab' (phòng tập mộc nhân), 'online' / 'duo' / 'crossroads' (Ngã Tư Lãng Khách), 'sanctum' (Thánh Điện Rồng), 'stars' (Thiên Đài Sao).
// Mỗi đấu trường: trời theo tham số + dải núi xa có thị sai, sàn vẽ thủ tục (lặp liền), đồ vật gom thành ít lưới / lô,
// hạt thời tiết GPU, ánh sáng – sương – phơi sáng riêng, hai phong cách (Võ hiệp / Thủy mặc). Mục tiêu < 60 lượt vẽ.
import * as T from '../../vendor/three.min.js';
import { LOOKS } from '../looks.js';
import { Temple } from '../temple.js';
import { TAU, rng, hash, SB, batch, sceneMat, sharedU, floorTex, cardTex, skyMat, bakeEnv, ridges, weather, waterMat, lin, occlude } from './kit.js';
import { THEMES, MAPMETA } from './themes.js';
const FT2 = [null, null]; // feet(a, b): mảng dùng lại, không cấp phát mỗi khung
import { surface } from '../looks.js';

export const PX = 0.01;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Bản đồ → chủ đề. Tầng tháp: theo dải tầng (mỗi 10 tầng một vùng), tầng trùm (mỗi 5) → Thánh Điện Rồng, từ tầng 60 → Thiên Đài Sao.
const CH_MAPS = ['temple', 'bamboo', 'roof', 'snow', 'storm', 'sakura', 'desert', 'cavern', 'shrine', 'field', 'void', 'volcano'];
export const ARENAS = ['temple', 'bamboo', 'roof', 'snow', 'volcano', 'storm', 'sakura', 'void', 'desert', 'cavern', 'shrine', 'field', 'dojo', 'lab', 'crossroads', 'sanctum', 'stars', 'village'];
export function arenaFor(id, o = {}) {
  id = String(id || 'temple'); let theme = id, flags = {}; const r = o.rand || Math.random, seg = id.split(':'), last = seg[seg.length - 1], head = seg[0];
  // dạng của lõi: 'adv:<vùng>:<map>', 'tower:<tầng>:<map>', 'boss:<trùm>:<map>' – đoạn cuối luôn là id bản đồ
  if (head === 'adv') { flags.adv = 1; theme = last === 'temple' ? 'village' : last; }
  else if (head === 'boss') { flags.boss = 1; theme = last; }
  else if (head === 'tower') { const n = Math.max(1, parseInt(seg[1], 10) || 1); flags.tower = n; if (n % 5 === 0) flags.boss = 1; if (seg.length > 2 && THEMES[last]) theme = n % 10 === 0 ? 'sanctum' : last; else if (n % 5 === 0) theme = n >= 60 ? 'stars' : 'sanctum'; else theme = n >= 60 ? 'stars' : CH_MAPS[Math.floor((n - 1) / 5) % CH_MAPS.length]; }
  else if (id === 'rand') theme = CH_MAPS[(r() * CH_MAPS.length) | 0];
  else if (id === 'online' || id === 'duo') theme = 'crossroads';
  else if (id === 'training' || id === 'tutorial') theme = 'lab';
  if (theme === 'rand') theme = CH_MAPS[(r() * CH_MAPS.length) | 0];
  if (!THEMES[theme]) theme = 'temple'; return { theme, flags };
}
// Ánh sáng của chủ đề cho phong cách đang dùng (trộn trên giá trị gốc của LOOKS)
export function lightsFor(themeId, look, flags = {}) { const th = THEMES[themeId] || THEMES.temple, base = LOOKS[look.id] || look, o = (th.L && th.L[look.toon ? 'muc' : 'vohiep']) || {}, b = flags.boss && th.Lboss ? th.Lboss[look.toon ? 'muc' : 'vohiep'] || {} : {};
  return { sun: base.sun, sunI: base.sunI, sky: base.sky, gnd: base.gnd, hemiI: base.hemiI, fog: base.fog, fogN: base.fogN, fogF: base.fogF, exposure: base.exposure, bloom: base.bloom, thr: base.thr, vig: base.vig, rim: base.rim, rimI: base.rimI, envI: base.envI, sunDir: [-0.62, 0.5, 0.42], grade: th.grade, ...o, ...b }; }
// Đặt ánh sáng / sương / phơi sáng lên Stage của bộ. Gọi lại sau mỗi lần stage.setLook(); tạo lại vật liệu võ sĩ sau đó để nhận màu viền mới.
export function applyLights(stage, L, env) {
  if (!L) return; const look = stage.look = { ...(LOOKS[stage.look.id] || stage.look), ...L, id: stage.look.id, toon: stage.look.toon, name: stage.look.name, trail: stage.look.trail, leaf: stage.look.leaf, sat: stage.look.sat, sceneSat: stage.look.sceneSat };
  stage.sun.color.set(L.sun); stage.sun.intensity = L.sunI; stage.hemi.color.set(L.sky); stage.hemi.groundColor.set(L.gnd); stage.hemi.intensity = L.hemiI; const F = stage.scene.fog; F.color.set(L.fog); F.near = L.fogN; F.far = L.fogF; stage.sunDir.set(...L.sunDir).normalize();
  if (stage.mC) { stage.mC.uniforms.expo.value = L.exposure; stage.mC.uniforms.vig.value = L.vig; } if (stage.setGrade) stage.setGrade(L.grade); if (env !== undefined) stage.scene.environment = look.toon ? null : env; return look;
}

// ---------- hình dạng sàn ----------
function shapeOf(o) { const lane = o.shape === 'lane', hx = o.W * PX + 2.4, hz = lane ? (o.depth || 4.6) : hx, R = hx;
  // điểm trên đường viền (tham số u ∈ [0,1)) cách mép d, kèm pháp tuyến ra ngoài
  const per = lane ? 4 * (hx - hz) + TAU * hz : TAU * R;
  const edge = (u, d = 0) => { u = ((u % 1) + 1) % 1; if (!lane) { const a = u * TAU; return { x: Math.cos(a) * (R + d), z: Math.sin(a) * (R + d), nx: Math.cos(a), nz: Math.sin(a) }; }
    const L = 2 * (hx - hz), arc = Math.PI * hz; let s = (((u - 0.75) * per + L / 2) % per + per) % per; if (s < L) return { x: -(hx - hz) + s, z: -(hz + d), nx: 0, nz: -1 }; s -= L; if (s < arc) { const a = -Math.PI / 2 + s / hz; return { x: (hx - hz) + Math.cos(a) * (hz + d), z: Math.sin(a) * (hz + d), nx: Math.cos(a), nz: Math.sin(a) }; } s -= arc; if (s < L) return { x: (hx - hz) - s, z: hz + d, nx: 0, nz: 1 }; s -= L; const a = Math.PI / 2 + s / hz; return { x: -(hx - hz) + Math.cos(a) * (hz + d), z: Math.sin(a) * (hz + d), nx: Math.cos(a), nz: Math.sin(a) }; };
  const inside = (x, z, m = 0) => { if (!lane) return Math.hypot(x, z) < R + m; const cx = clamp(x, -(hx - hz), hx - hz); return Math.hypot(x - cx, z) < hz + m; };
  return { lane, hx, hz, R, per, edge, inside };
}
function floorGeo(S, size, seg = 72) { let g; if (!S.lane) g = new T.CircleGeometry(S.R, seg); else { const sh = new T.Shape(), a = S.hx - S.hz; sh.moveTo(-a, -S.hz); sh.lineTo(a, -S.hz); sh.absarc(a, 0, S.hz, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(-a, S.hz); sh.absarc(-a, 0, S.hz, Math.PI / 2, Math.PI * 1.5, false); g = new T.ShapeGeometry(sh, 24); }
  g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / size, -p.getZ(i) / size); return g; }
// sàn: bóng tiếp xúc dưới chân (tối đa 4), tối dần ra mép, sắc thái theo chủ đề
// sàn: bóng tiếp xúc dưới chân (tối đa 4, lõi đậm + quầng mềm lệch ngược hướng nắng), tối dần ra mép, sắc thái theo chủ đề.
// o.det ≥ 1 (Vừa+, Võ hiệp): loang màu chống lặp ô ảnh, gồ ghề vi mô (pháp tuyến), vũng nước phản chiếu trời + gợn mưa (o.pud), ướt toàn sàn (uDet.x)
const FL_F = `
varying vec3 vW; uniform vec3 uBlob[4]; uniform float uTimeE; uniform vec3 uSun, uDet;
float fH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float fN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(fH(i),fH(i+vec2(1,0)),f.x), mix(fH(i+vec2(0,1)),fH(i+vec2(1,1)),f.x), f.y); }
float fF(vec2 p){ return fN(p)*.55 + fN(p*2.07+3.3)*.3 + fN(p*4.21+7.7)*.15; }
float blobE(vec3 a){ vec2 d = vW.xz - a.xy; vec2 e = d + uSun.xz*.22; return (exp(-dot(d,d)*9.)*.55 + exp(-dot(e,e)*2.2)*.45)*a.z; }`;
function patchFloor(m, U, key, o = {}) { const prev = m.onBeforeCompile, det = o.det || 0, pud = o.pud || 0;
  m.onBeforeCompile = (s, r) => { if (prev) prev.call(m, s, r); s.uniforms.uBlob = U.uBlob; s.uniforms.uTimeE = U.uTimeE; s.uniforms.uSun = U.uSun; s.uniforms.uDet = U.uDet; if (o.ref) { s.uniforms.uRef = U.uRef; s.uniforms.uRefVP = U.uRefVP; s.uniforms.uRefK = U.uRefK; } s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix*vec4(position,1.)).xyz;');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>' + FL_F + '\nfloat fPud = 0.;');
    if (det) { f = f.replace('#include <map_fragment>', `#include <map_fragment>
      { float b = fF(vW.xz*.21 + 11.), c = fF(vW.xz*1.7); diffuseColor.rgb *= (.86 + .28*b)*(.93 + .14*c);
        ${pud ? `fPud = smoothstep(.6, .66, fF(vW.xz*.33 + 4.) + .12*c - .05) * ${pud.toFixed(2)};` : ''} fPud = max(fPud, uDet.x*.35); diffuseColor.rgb *= 1. - .45*fPud; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 p = vW.xz*2.3; float h0 = ${det > 1 ? 'fF' : 'fN'}(p), hx = ${det > 1 ? 'fF' : 'fN'}(p + vec2(.07, 0.)), hz = ${det > 1 ? 'fF' : 'fN'}(p + vec2(0., .07)); vec3 g = vec3(-(hx - h0), 0., -(hz - h0))*${det > 1 ? '5.5' : '4.'}*(1. - fPud)*smoothstep(.3, .75, roughnessFactor);
        ${pud ? `float t = uTimeE; for (int i = 0; i < 2; i++) { vec2 q = vW.xz*1.6 + float(i)*7.3; vec2 cell = floor(q), fr = fract(q) - .5; float ph = fract(t*.9 + fH(cell + float(i))); float rr = length(fr - (vec2(fH(cell+3.), fH(cell+9.)) - .5)*.5); float w = sin((rr - ph*.45)*60.)*smoothstep(.0, .05, ph*.45 - rr + .05)*smoothstep(.12, 0., abs(rr - ph*.45))*(1. - ph); g.xz += normalize(fr + 1e-3)*w*.35*fPud; }` : ''}
        normal = normalize(normal + mat3(viewMatrix)*g); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.roughness = mix(material.roughness, .07, fPud);');
      if (o.ref) f = f.replace('#include <common>', '#include <common>\nuniform sampler2D uRef; uniform mat4 uRefVP; uniform float uRefK;').replace('#include <opaque_fragment>', `{ vec4 rp = uRefVP*vec4(vW, 1.); vec2 ru = rp.xy/rp.w*.5 + .5 + normal.xy*.035; vec3 rc = texture2D(uRef, ru).rgb;
        float fr = .08 + .92*pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.); outgoingLight = mix(outgoingLight, rc*(.55 + .45*diffuseColor.r*2.), clamp(fPud*(.25 + fr), 0., .85)*uRefK); }\n#include <opaque_fragment>`); }
    s.fragmentShader = f.replace('#include <opaque_fragment>', `{ float sh = 0.; for (int i=0;i<4;i++) sh += blobE(uBlob[i]); outgoingLight *= 1. - .62*clamp(sh,0.,1.); ${o.edgeR ? `float rr = length(vW.xz); outgoingLight *= 1. - ${o.edgeK || '.25'}*smoothstep(${(o.edgeR * 0.66).toFixed(2)}, ${o.edgeR.toFixed(2)}, rr);` : ''} ${o.pulse ? 'outgoingLight += totalEmissiveRadiance*(.35*sin(uTimeE*1.3 + vW.x*.4 + vW.z*.3));' : ''} }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'efloor' + key + '|' + det + '|' + pud + (o.ref ? 'r' : ''); return m; }

// cột nắng: P = gốc trên sàn, aAxis = hướng tới mặt trời × chiều dài; xoay quanh trục cho mặt dải hướng máy quay
const SHAFT_V = `attribute vec3 aAxis; attribute vec2 aW, aUv; uniform vec3 camP; varying vec2 vU; varying float vS, vF;
void main(){ vec3 ax = normalize(aAxis); vec3 mid = position + aAxis*.5; vec3 tc = normalize(camP - mid); vec3 sd = normalize(cross(ax, tc)); float w = aW.x*(.75 + .5*aUv.y);
  vec3 p = position + aAxis*aUv.y + sd*(aUv.x - .5)*w; vU = aUv; vS = aW.y; vF = abs(dot(ax, tc)); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`;
const SHAFT_F = `uniform vec3 col; uniform float time; varying vec2 vU; varying float vS, vF;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ float e = 1. - abs(vU.x*2. - 1.); e = e*e*(3. - 2.*e); float a = e*smoothstep(0., .18, vU.y)*smoothstep(1., .45, vU.y); a *= .55 + .45*n(vec2(vU.x*3. + vS, vU.y*2. - time*.06 + vS)); a *= .65 + .35*sin(time*.35 + vS*3.);
  a *= 1. - smoothstep(.8, .98, vF); gl_FragColor = vec4(col, a); }`;
// mẫu rải mặt đất (SB): bụi cỏ hai mặt (gốc tối, ngọn sáng, ngọn đung đưa), sỏi, lá / cánh hoa nằm sàn, bụi khô
function blades(b, n, h0, h1, w, lean) { for (let k = 0; k < n; k++) { const a = k / n * TAU + (k * 2.39) % 1, h = h0 + ((k * 0.618) % 1) * (h1 - h0), lx = Math.cos(a) * lean, lz = Math.sin(a) * lean, ox = Math.cos(a) * 0.05, oz = Math.sin(a) * 0.05, px = -Math.sin(a) * w, pz = Math.cos(a) * w, v0 = b.count;
    for (let s = 0; s <= 3; s++) { const t = s / 3, cx = ox + lx * t * t * h, cz = oz + lz * t * t * h, y = t * h, ww = 1 - t * 0.92, g = 0.42 + 0.68 * t; b.vert(cx - px * ww, y, cz - pz * ww, [g, g, g], [0, 0.85, 0]); b.vert(cx + px * ww, y, cz + pz * ww, [g, g, g], [0, 0.85, 0]); }
    for (let s = 0; s < 3; s++) { const a0 = v0 + s * 2; b.i.push(a0, a0 + 1, a0 + 2, a0 + 2, a0 + 1, a0 + 3, a0, a0 + 2, a0 + 1, a0 + 2, a0 + 3, a0 + 1); } } }
const PEB = new T.IcosahedronGeometry(1, 0), LEAF = new T.CircleGeometry(1, 5).rotateX(-Math.PI / 2);
export const SCATTER = {
  tuft: (b) => { b.W = (y) => Math.min(1, y * 2.4); blades(b, 9, 0.22, 0.46, 0.028, 0.5); },
  tall: (b) => { b.W = (y) => Math.min(1, y * 1.4); blades(b, 11, 0.45, 0.85, 0.024, 0.42); },
  pebble: (b) => { b.W = 0; b.put(PEB, 0, 0.02, 0, 0.09, 0.05, 0.07, [1, 1, 1], [0, 0.82, 0]); b.put(PEB, 0.12, 0.01, 0.05, 0.05, 0.03, 0.045, [0.85, 0.85, 0.85], [0, 0.82, 0]); },
  leaf: (b) => { b.W = 0; b.put(LEAF, 0, 0.012, 0, 0.07, 1, 0.035, [1, 1, 1], [0, 0.8, 0]); b.put(LEAF, 0.16, 0.014, 0.1, 0.06, 1, 0.03, [0.85, 0.85, 0.85], [0, 0.8, 0], 0, 1.2, 0); b.put(LEAF, -0.1, 0.013, 0.14, 0.065, 1, 0.032, [0.95, 0.95, 0.95], [0, 0.8, 0], 0, 2.3, 0); },
  shrub: (b) => { b.W = (y) => Math.min(1, y * 1.6); blades(b, 14, 0.25, 0.6, 0.014, 0.9); }
};
// Gương phẳng cho vũng nước (Cao+, chủ đề có vũng): dựng máy quay ảo đối xứng qua mặt sàn (lộn ngược, không lật mặt tam giác),
// cắt chéo mặt phẳng gần để bỏ mọi thứ dưới sàn, vẽ cảnh ở nửa độ phân giải vào ảnh; sàn lấy mẫu theo phép chiếu của máy quay ảo.
function mirror(stage, U, fy, hide) {
  const r = stage.r, cam = new T.PerspectiveCamera(), rt = new T.WebGLRenderTarget(2, 2, { type: stage.hdr === false ? T.UnsignedByteType : T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), V = new T.Vector3(), Tg = new T.Vector3(), D = new T.Vector3(), Up = new T.Vector3(), q = new T.Vector4(), cp = new T.Vector4(), N = new T.Vector3(), P0 = new T.Vector3();
  U.uRef.value = rt.texture; let calls = 0;
  return { rt, get calls() { return calls; },
    render() { const c = stage.cam, w = Math.max(2, stage.w >> 1), h = Math.max(2, stage.h >> 1); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      c.updateMatrixWorld(); V.setFromMatrixPosition(c.matrixWorld); if (V.y < fy + 0.05) return; c.getWorldDirection(D); Tg.copy(V).add(D);
      cam.position.set(V.x, 2 * fy - V.y, V.z); cam.up.set(0, 1, 0).applyQuaternion(c.quaternion); cam.up.y = -cam.up.y; cam.lookAt(Tg.x, 2 * fy - Tg.y, Tg.z); cam.fov = c.fov; cam.aspect = c.aspect; cam.near = c.near; cam.far = c.far; cam.zoom = c.zoom || 1; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      // mặt cắt chéo (Lengyel): mặt sàn trong hệ máy quay ảo
      N.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); P0.set(0, fy, 0).applyMatrix4(cam.matrixWorldInverse); cp.set(N.x, N.y, N.z, -N.dot(P0)); const e = cam.projectionMatrix.elements;
      q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1 - 0.003; e[14] = cp.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      U.uRefVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const vis = hide.map((m) => m.visible); hide.forEach((m) => { m.visible = false; }); const au = r.shadowMap.autoUpdate, prt = r.getRenderTarget(), c0 = r.info.render.calls; r.shadowMap.autoUpdate = false;
      r.setRenderTarget(rt); r.clear(); r.render(stage.scene, cam); calls = r.info.render.calls - c0; r.setRenderTarget(prt); r.shadowMap.autoUpdate = au; hide.forEach((m, i) => { m.visible = vis[i]; }); },
    dispose() { rt.dispose(); } };
}
// ---------- dựng ----------
export function buildArena(id, look, opts = {}) {
  const t0 = performance.now(), stage = opts.stage, { theme, flags } = arenaFor(id, opts); look = look || (stage && stage.look) || LOOKS.vohiep; const th = THEMES[theme], meta = MAPMETA[theme] || {}, q = opts.q || (typeof opts.quality === 'function' ? opts.quality() : opts.quality) || (stage && stage.q) || { leaf: 150, fol: 1, part: 1, sh: 2048 };
  const W = opts.W || meta.w || 900, shape = opts.shape || 'lane', plats = opts.plats === true ? meta.plats || [] : opts.plats || []; // lõi 2,5D của bộ bỏ bệ → mặc định không vẽ; truyền plats (mảng hoặc true) để vẽ
  if (theme === 'temple' && stage && W <= 1150) return templeArena(stage, look, W, flags, t0, plats);
  const S = shapeOf({ W, shape, depth: opts.depth }), U = sharedU(), group = new T.Group(); group.name = 'arena:' + theme; const ink = !!look.toon, mats = [], geos = [], texs = [], dyn = []; let tris = 0;
  const own = (x) => { if (x.isMaterial) mats.push(x); else if (x.isBufferGeometry) geos.push(x); else if (x.isTexture) texs.push(x); return x; };
  const r = rng(hash(theme + (flags.boss ? 'b' : '') + (flags.adv ? 'a' : '') + W));
  const lights = lightsFor(theme, look, flags), sunDir = new T.Vector3(...lights.sunDir).normalize();
  // ngữ cảnh cho chủ đề
  // chi tiết bề mặt (rêu / tuyết phủ, ướt, vân) theo chủ đề và mức chất lượng
  const D = th.det || {}; U.det = ink ? 0 : (q.det ?? (q.ms ? 1 : 0)); if (D.moss) { const mc = lin(D.moss); U.uMoss.value.set(mc.x, mc.y, mc.z, D.mossK ?? 0.5); } U.uDet.value.set(D.wet || 0, D.grain ?? 1, F0y(th)); U.uSun.value.copy(sunDir);
  const near = new SB(), far = new SB(), insts = {}, cards = {};
  const ctx = { r, S, look, ink, flags, theme, W, U, near, far, group, lights, sunDir, q,
    // n điểm quanh mép cách d0..d1 (lane: bỏ phía máy quay nếu tall)
    ring(n, d0, d1, fn, o = {}) { const out = []; for (let i = 0; i < n; i++) { const u = (i + (o.jit === 0 ? 0.5 : 0.15 + r() * 0.7)) / n + (o.u0 || 0), d = d0 + r() * (d1 - d0), p = S.edge(u, d); p.u = u; p.d = d; p.yaw = Math.atan2(-p.nx, -p.nz); p.front = S.lane && p.nz > 0.35; if (S.lane && o.tall && p.front) continue; if (o.skip && o.skip(p)) continue; out.push(p); fn && fn(p, i); } return out; },
    count: (k) => Math.max(1, Math.round(Math.min(k * 2.6, k * S.per / (TAU * 11.4)))),
    inst(key, proto, o = {}) { if (!insts[key]) insts[key] = { proto, o, list: [] }; return insts[key].list; },
    cards(kind, pal, o = {}) { if (!cards[kind]) cards[kind] = { pal, o, list: [] }; return cards[kind].list; },
    add(m, dynFn) { group.add(m); if (dynFn) dyn.push(dynFn); return m; }, own };
  ctx.front = (p) => S.lane && p.nz > 0.35;
  // ---- trời + núi xa ----
  const skyM = own(skyMat(th.sky, look, sunDir)), sky = new T.Mesh(own(new T.SphereGeometry(1, 48, 32)), skyM); sky.frustumCulled = false; sky.renderOrder = 5; group.add(sky); sky.visible = th.sky.visible !== false;
  if (th.far) { const L = typeof th.far === 'function' ? th.far(ctx) : th.far, rm = ridges(L.map((l) => (S.lane ? { ...l, r: l.r + S.hx * 0.6 } : l)), ink); own(rm.geometry); own(rm.material); if (ink) rm.geometry.attributes.color.array.forEach((v, i, a) => { a[i] = 0.2 + v * 0.45; }); group.add(rm); tris += rm.userData.tris; }
  // ---- sàn ----
  const F = th.floor, N = q.sh >= 2048 ? 2048 : 1024, ft = floorTex(F.kind, { ...F, paper: th.paper || [236, 228, 208], inkC: [48, 40, 36] }, N, ink); for (const k of ['map', 'bump', 'rough', 'emis']) if (ft[k]) own(ft[k]);
  const fm = own(ink ? new T.MeshToonMaterial({ map: ft.map, emissiveMap: ft.emis, emissive: ft.emis ? new T.Color(F.emisK ? 1 : 1).multiplyScalar(F.emisK || 1) : new T.Color(0) }) : new T.MeshStandardMaterial({ map: ft.map, bumpMap: q.ms !== 0 ? ft.bump : null, bumpScale: F.bumpK || 2, roughness: F.r ?? 0.8, roughnessMap: ft.rough, metalness: F.metal || 0, envMapIntensity: F.envK ?? 0.5, emissiveMap: ft.emis, emissive: ft.emis ? new T.Color(1, 1, 1).multiplyScalar(F.emisK || 1.6) : new T.Color(0) }));
  const useRef = !!(stage && D.pud && !ink && U.det >= 2 && (q.ms || 0) >= 2); if (useRef) { U.uRef = { value: null }; U.uRefVP = { value: new T.Matrix4() }; U.uRefK = { value: 1 }; }
  patchFloor(fm, U, theme + (ink ? 'i' : 'v'), { edgeR: F.edge ? S.R : 0, edgeK: F.edgeK, pulse: !!ft.emis, det: ink ? 0 : U.det, pud: D.pud || 0, ref: useRef });
  const floor = new T.Mesh(own(floorGeo(S, ft.size)), fm); floor.receiveShadow = true; floor.position.y = F.y || 0; floor.renderOrder = -2; group.add(floor);
  // nền ngoài sàn
  let yard = null; const Y = th.yard; if (Y && Y.kind && Y.kind !== 'water' && Y.kind !== 'lava' && Y.kind !== 'cloud') { const yt = Y.same ? ft : floorTex(Y.kind, { ...Y, paper: th.paper || [236, 228, 208], inkC: [48, 40, 36] }, 1024, ink); if (!Y.same) for (const k of ['map', 'bump', 'rough', 'emis']) if (yt[k]) own(yt[k]);
    const ym = own(ink ? new T.MeshToonMaterial({ map: yt.map }) : new T.MeshStandardMaterial({ map: yt.map, bumpMap: yt.bump, bumpScale: 1.4, roughness: Y.r ?? 0.92, roughnessMap: yt.rough, envMapIntensity: Y.envK ?? 0.3, emissiveMap: yt.emis, emissive: yt.emis ? new T.Color(1, 1, 1).multiplyScalar(Y.emisK || 1.4) : new T.Color(0) })); patchFloor(ym, U, theme + 'y' + (ink ? 'i' : 'v'), { pulse: !!yt.emis, det: ink ? 0 : Math.min(1, U.det), pud: (D.pud || 0) * 0.6 });
    const yg = own(new T.CircleGeometry(Y.r0 || (S.lane ? S.hx + 70 : 75), 48).rotateX(-Math.PI / 2)), p = yg.attributes.position, uv = yg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (Y.size || yt.size), -p.getZ(i) / (Y.size || yt.size)); yard = new T.Mesh(yg, ym); yard.position.y = Y.y ?? -0.03; yard.receiveShadow = true; yard.renderOrder = -3; group.add(yard); }
  if (th.water || (Y && (Y.kind === 'water' || Y.kind === 'lava' || Y.kind === 'cloud'))) { const wo = th.water || Y, wm = own(waterMat(wo.kind || 'water', { ...wo, sunD: sunDir, edge: wo.edge || [S.R + 0.2, S.R + 2.2] }, stage ? stage.scene.fog : new T.Fog(lights.fog, lights.fogN, lights.fogF), stage ? stage.cam.position : null)); if (ink) { wm.uniforms.deep.value = lin(wo.inkDeep || '#b8b0a0'); wm.uniforms.shal.value = lin('#d8d0c0'); wm.uniforms.sky.value = lin(th.paperHex || '#e6dcc6'); }
    const wg = own(new T.PlaneGeometry(400, 400, 1, 1).rotateX(-Math.PI / 2)), w = new T.Mesh(wg, wm); w.position.y = wo.y ?? -0.6; w.renderOrder = -4; group.add(w); dyn.push((dt, time) => { wm.uniforms.time.value = time; }); ctx.waterMesh = w; }
  // ---- chủ đề tự dựng đồ vật ----
  th.build(ctx);
  // ---- rải mặt đất: cỏ bụi, sỏi, lá / cánh hoa rơi (lô, đung đưa theo gió) – tránh làn đấu và phía sát máy quay ----
  const scM = []; for (const [kind, n0, pal, so = {}] of (th.scatter || [])) { const n = Math.round(n0 * (S.lane ? Math.min(2.2, S.hx / 11) : 1)); const L = ctx.inst('sc:' + kind, SCATTER[kind], { R: 0.2, H: 0.3, shadow: false }), pc = pal.map((x) => new T.Color(x));
    for (let i = 0; i < n; i++) { let x = 0, z = 0, ok = false; for (let k = 0; k < 6 && !ok; k++) { x = (r() * 2 - 1) * (S.hx + (so.out ?? 3)); z = -S.hz - (so.out ?? 3) + r() * (S.hz * 2 + (so.out ?? 3) + 0.6); const inL = Math.abs(x) < W * PX + 0.8; ok = !(inL && z > -1.15 && z < 2.6) && !(z > 2.6 && Math.abs(x) < W * PX * 0.7 && !so.front); if (so.inside && !S.inside(x, z, -0.2)) ok = false; if (ok && S.inside(x, z, 0.3) && (kind === 'tall' || kind === 'shrub' || r() < 0.55)) ok = false; /* sàn đấu có thể xoay trục: giữ mặt sàn thưa, cỏ cao chỉ ngoài mép */ } if (!ok) continue;
      const C = pc[(r() * pc.length) | 0], k = 0.8 + r() * 0.35; L.push({ x, y: so.y || 0, z, yaw: r() * TAU, s: (so.s || 1) * (0.6 + r() * 0.7), sy: so.sy ? so.sy * (0.7 + r() * 0.6) : 1, c: [C.r * k, C.g * k, C.b * k], tilt: so.flat ? 0 : (r() - 0.5) * 0.25 }); } }
  // ---- cột nắng (thể tích giả): dải sáng cộng màu dọc hướng nắng, luôn xoay mặt về máy quay, mờ hai mép và hai đầu, bụi lấp lánh trôi chậm ----
  let shaft = null; if (th.shafts && !ink && (q.fol ?? 1) >= 0.7) { const so = th.shafts, n = so.n || 6, g = new T.BufferGeometry(), P = [], A = [], Wd = [], C = [], I = [], dir = new T.Vector3(sunDir.x * 0.8, Math.max(0.9, sunDir.y) * 1.6, -Math.abs(sunDir.z) * 0.35).normalize(); if (so.dir) dir.set(...so.dir).normalize();
    for (let i = 0; i < n; i++) { const ux = r() * 2 - 1, x = (so.x ? so.x[i % so.x.length] : Math.sign(ux) * Math.pow(Math.abs(ux), 1.5) * S.hx * 0.8), z = so.z ? so.z[0] + r() * (so.z[1] - so.z[0]) : -1.6 - r() * (S.hz - 1.2), len = (so.len || 14) * (0.8 + r() * 0.4), w = (so.w ? so.w[0] + r() * (so.w[1] - so.w[0]) : 0.6 + r() * 1.1), sd = r() * 50, base = P.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { P.push(x, so.y || 0, z); A.push(dir.x * len, dir.y * len, dir.z * len); Wd.push(w, sd); C.push(u, v); } I.push(base, base + 1, base + 2, base + 2, base + 1, base + 3); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aAxis', new T.Float32BufferAttribute(A, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(Wd, 2)); g.setAttribute('aUv', new T.Float32BufferAttribute(C, 2)); g.setIndex(I); own(g);
    const sm = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { time: U.uTimeE, col: { value: lin(so.c || lights.sun, (so.k ?? 0.3) * 2.2) }, camP: U.uCam }, vertexShader: SHAFT_V, fragmentShader: SHAFT_F }));
    shaft = new T.Mesh(g, sm); shaft.frustumCulled = false; shaft.renderOrder = 9; group.add(shaft); }
  // ---- bệ (plats) ----
  const plat = new T.Group(); plat.name = 'plats'; group.add(plat); let platMesh = null;
  if (plats && plats.length) { const pb = new SB(), style = th.plat || {}; for (const [x, y, w] of plats) { pb.at(x * PX, -y * PX, -0.1 - (style.depth || 2) / 2, 0, 1, w * PX / 2, 0.3); /* bệ lùi ra sau: mép trước ngay trước làn đấu, không che người đứng dưới */ (style.fn || defaultPlat)(pb, w * PX, -y * PX, style, r); } const pm = own(sceneMat(look, U)), pg = own(pb.build()); platMesh = new T.Mesh(pg, pm); platMesh.castShadow = true; platMesh.receiveShadow = true; plat.add(platMesh); tris += pb.tris; }
  // ---- gom lưới ----
  const baseM = own(sceneMat(look, U)); const statics = [];
  for (const [b, sh] of [[near, true], [far, false]]) if (b.count) { const g = own(b.build()), m = new T.Mesh(g, baseM); m.castShadow = sh; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); statics.push(m); tris += b.tris; }
  const instM = [], cardM = [];
  for (const k in insts) { const it = insts[k]; if (!it.list.length) continue; const pb = new SB(); it.proto(pb); const g = own(pb.build()), m = batch(g, it.list, baseM, it.o); it.list.mesh = m; if (k.startsWith('sc:')) { m.userData.sc = 1; m.castShadow = false; } group.add(m); instM.push(m); tris += m.userData.tris; }
  const plane = own(new T.PlaneGeometry(1.7, 1.7)); plane.setAttribute('aMat', new T.Float32BufferAttribute(new Float32Array(12).map((_, i) => [0, 0.8, 0.1][i % 3]), 3)); plane.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); plane.setAttribute('aSway', new T.Float32BufferAttribute([0.25, 0.25, 0.25, 0.25], 1));
  for (const k in cards) { const cd = cards[k]; if (!cd.list.length) continue; const tx = cardTex(k), cm = own(sceneMat(look, U, { nodet: 1, double: true, map: tx, alphaTest: 0.5, rim: 0.5, glow: ink ? 0.5 : cd.o.glow ?? 1.2 })); if (ink) cm.u.uSat.value = cd.o.inkSat ?? 0.8; const pal = cd.pal.map((c) => new T.Color(c)), cr = rng(hash(k) + 3);
    for (let i = cd.list.length - 1; i > 0; i--) { const j = Math.floor(cr() * (i + 1)), t = cd.list[i]; cd.list[i] = cd.list[j]; cd.list[j] = t; }
    const list = cd.list.map((c) => { const C = pal[Math.floor(c[4] * pal.length * 0.999)].clone().multiplyScalar(0.72 + (c[4] * 7 % 1) * 0.5); return { x: c[0], y: c[1], z: c[2], s: c[3], yaw: cr() * TAU, tx: (cr() - 0.5) * 1.5, tilt: cr() * TAU, c: [C.r, C.g, C.b] }; });
    const g = plane.clone(); own(g); if (cd.o.up) { g.translate(0, 0.85, 0); g.setAttribute('aSway', new T.Float32BufferAttribute([0.3, 0.3, 0, 0], 1)); for (const it of list) { it.tx = 0; it.tilt = 0; it.sy = 1.2; } } const m = batch(g, list, cm, { R: 0.8, H: 0.8, shadow: cd.o.shadow !== false }); m.renderOrder = 1; group.add(m); cardM.push(m); tris += m.userData.tris; }
  // ---- thời tiết ----
  const wx = []; for (const [type, o] of (th.weather || [])) { if (o && o.boss && !flags.boss) continue; const m = weather(type, ink ? { ...o, c1: o.ink1 || (type === 'petal' || type === 'leaf' ? '#b3261f' : '#3a3430'), c2: o.ink2 || (type === 'petal' || type === 'leaf' ? '#8d1f1b' : '#55504a'), add: false, k: 1 } : o); own(m.geometry); own(m.material); if (ink && m.userData.W.bill) { m.material.blending = T.NormalBlending; } group.add(m); wx.push(m); }
  if (flags.boss && th.bossFx !== false) { const m = weather('ember', { c1: '#ff7a3a', c2: '#ffd080', n: 120, k: 2.2 }); if (!ink) { own(m.geometry); own(m.material); group.add(m); wx.push(m); } else { m.geometry.dispose(); m.material.dispose(); } }
  // ---- môi trường phản chiếu ----
  let env = null; if (stage && !ink) { env = bakeEnv(stage.r, th.sky, look, sunDir); own(env); }
  const mir = useRef ? mirror(stage, U, F.y || 0, [floor, yard, ...wx, shaft, ctx.waterMesh].filter(Boolean)) : null;
  const A = { id, theme, flags, group, floorY: F.y || 0, bounds: { x0: -W * PX, x1: W * PX, r: S.R, shape, zr: S.lane ? S.hz - 0.4 : S.R, hx: S.hx, hz: S.hz }, lights, env, plat, U,
    name: th.name, stats: { tris: Math.round(tris), ms: 0, calls: 0 },
    axis(yaw, cx = 0, cz = 0) { plat.rotation.y = yaw; plat.position.set(cx, 0, cz); },
    plats: !!(plats && plats.length), feet(list, b2) { if (b2 || (list && !Array.isArray(list))) { FT2[0] = list; FT2[1] = b2; list = FT2; } for (let i = 0; i < 4; i++) { const p = list && list[i], v = U.uBlob.value[i]; if (p) v.set(p.x, p.z, Math.max(0, 1 - (p.y || 0) * 0.55)); else v.set(0, 0, 0); } },
    wind(v) { A._wind = v || 0; },
    flash: 0, ev(e) { if (!e) return; if (e.k === 'bolt') A.flash = 1; else if (e.k === 'geyser') A.surge = 1; },
    update(dt, time, cam, mid) { U.uTimeE.value = time; if (cam) U.uCam.value.copy(cam.position); if (mid) U.uMid.value.set(mid.x, mid.y ?? 1.1, mid.z); const wv = (A._wind || 0) * PX * 0.35; U.uWindE.value.set(0.6 + wv, 0.25); skyM.uniforms.time.value = time;
      A.flash = Math.max(0, A.flash - dt * 2.6); if (th.storm) { A.tStorm = (A.tStorm ?? 3) - dt; if (A.tStorm < 0) { A.tStorm = 4 + Math.random() * 7; A.flash = 0.7 + Math.random() * 0.3; } } const fl = A.flash > 0 ? A.flash * (0.6 + 0.4 * Math.sin(time * 60)) : 0; skyM.uniforms.flash.value = fl; if (stage && th.storm) { stage.hemi.intensity = lights.hemiI * (1 + fl * 1.6); }
      A.surge = Math.max(0, (A.surge || 0) - dt * 1.4); baseM.u.uGlow.value = 1 + 0.06 * Math.sin(time * 7) + (A.surge || 0) * 0.6;
      for (const m of wx) { const u = m.material.uniforms; u.time.value = time; const c = mid || { x: 0, z: 0 }; u.c.value.set(c.x, m.userData.y0, c.z); u.wind.value.set(wv * 2.2, 0); }
      for (const f of dyn) f(dt, time, cam, mid); if (mir && U.uRefK.value > 0) { mir.render(); A.stats.refCalls = mir.calls; } },
    setQ(qq) { if (mir) U.uRefK.value = (qq.det ?? 0) >= 2 && (qq.ms || 0) >= 2 ? 1 : 0; for (const m of wx) m.geometry.instanceCount = Math.max(8, Math.round(m.userData.full * (qq.part ?? 1) * (qq.leaf ? qq.leaf / 150 : 1))); for (const m of cardM) m.count = Math.max(1, Math.round(m.userData.full * (qq.fol ?? 1))); for (const m of instM) { m.castShadow = !!m.userData.sh && qq.sh >= 1024; if (m.userData.sc) m.count = Math.max(0, Math.round(m.userData.full * Math.min(1, qq.fol ?? 1))); } },
    // phong cách đổi giữa trận: dựng lại cho chắc (rẻ, < 100 ms)
    setLook(L2) { const B = buildArena(id, L2, { ...opts, W, plats, shape }); return B; },
    dispose() { group.removeFromParent(); if (mir) mir.dispose(); for (const x of mats) x.dispose(); for (const x of geos) x.dispose(); for (const x of texs) x.dispose(); for (const m of [...instM, ...cardM]) m.dispose && m.dispose(); }
  };
  for (const m of instM) m.userData.sh = m.castShadow; A.setQ(q); A.stats.ms = Math.round(performance.now() - t0); A.stats.calls = group.children.filter((c) => c.visible !== false && (c.isMesh)).length + (platMesh ? 1 : 0);
  if (stage) { stage.scene.environment = ink ? null : env; } return A;
}
const F0y = (th) => (th.floor && th.floor.y) || 0;
function defaultPlat(b, w, y, st, r) { const c = st.c || [0.42, 0.3, 0.22], d = st.d || [0.25, 0.17, 0.12], D = st.depth || 2, m = st.m || [0, 0.74, 0], box = (x, yy, z, sx, sy, sz, col, mm) => b.put(BOX, x, yy, z, sx, sy, sz, col, mm);
  box(0, -0.07, 0, w, 0.14, D, c, m); for (const s of [-1, 1]) { box(0, -0.2, s * (D / 2 - 0.06), w + 0.06, 0.12, 0.1, d, m); box(s * (w / 2 - 0.05), -0.2, 0, 0.1, 0.12, D, d, m); }
  if (st.legs !== false) for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * (w / 2 - 0.12), -y / 2 - 0.1, sz * (D / 2 - 0.12), 0.1, y, 0.1, d, m);
  else for (const sx of [-1, 1]) { box(sx * w * 0.3, -0.45, 0, 0.12, 0.5, D * 0.6, d, m); } void r; }
const BOX = new T.BoxGeometry(1, 1, 1);
// Đền Hoàng Hôn của bộ (bản gốc, chất lượng chuẩn) bọc theo cùng giao kèo
function templeArena(stage, look, W, flags, t0, plats) {
  const st0 = stage.look; stage.look = look; const tp = new Temple(stage); stage.look = st0; const group = new T.Group(); group.name = 'arena:temple'; group.add(tp.g); const lights = lightsFor('temple', look, flags), U = sharedU();
  const plat = new T.Group(); group.add(plat); if (plats && plats.length) { const pb = new SB(); for (const [x, y, w] of plats) { pb.at(x * PX, -y * PX, -0.1 - 1); defaultPlat(pb, w * PX, -y * PX, {}, Math.random); } const m = new T.Mesh(pb.build(), sceneMat(look, U)); m.castShadow = m.receiveShadow = true; plat.add(m); }
  let tris = 0; tp.g.traverse((o) => { if (o.isMesh && o.geometry.index) tris += o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1); });
  const A = { id: 'temple', theme: 'temple', flags, group, floorY: 0, bounds: { x0: -W * PX, x1: W * PX, r: 11.4, shape: 'ring', zr: 11.4, hx: 11.4, hz: 11.4 }, lights, env: tp.env, plat, plats: !!(plats && plats.length), temple: tp, name: 'Đền Hoàng Hôn', stats: { tris: Math.round(tris), ms: 0, calls: 0 },
    axis(yaw, cx = 0, cz = 0) { plat.rotation.y = yaw; plat.position.set(cx, 0, cz); }, feet(list, b2) { if (b2 || (list && !Array.isArray(list))) { FT2[0] = list; FT2[1] = b2; list = FT2; } const a = (list && list[0]) || { x: 99, y: 0, z: 99 }, b = (list && list[1]) || { x: 99, y: 0, z: 99 }; tp.feet(a, b); }, wind() {}, ev() {},
    update(dt, time, cam, mid) { tp.update(time, dt, cam, mid || { x: 0, z: 0 }); }, setQ(q) { tp.setQ(q); }, setLook(L2) { tp.setLook(L2); return A; },
    dispose() { group.removeFromParent(); for (const m of tp.mats) m.dispose(); tp.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const k in tp.tex) for (const t of tp.tex[k]) t.dispose(); if (tp.leafT) tp.leafT.dispose(); } };
  A.stats.ms = Math.round(performance.now() - t0); return A;
}
export { THEMES, MAPMETA, surface, occlude, shapeOf };
