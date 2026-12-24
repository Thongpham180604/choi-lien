// Chiến Hồn – thẻ Ngoại hình (đợt 40): trình sửa ngoại hình 3D trực tiếp.
//  • Mô hình 3D lớn (cùng thân/khung xương với trận – k3d/render3d/preview3d.js), kéo để xoay, nút Toàn thân / Nửa người / Gương mặt
//  • Nhóm: Trang phục · Tóc · Gương mặt · Vóc dáng · Mẫu; ô chọn có ảnh mẫu vẽ bằng chính thân 3D (ngoại hình hiện tại + lựa chọn đó)
//  • Ngẫu nhiên, Hoàn tác, Đặt lại; mọi thay đổi hiện ngay trên mô hình (không dựng lại màn, không ngắt hoạt ảnh)
// Nối với ui.js: lookInit({ handlers, preview, pvSpec, save, LO: () => LO, P3, RM, esc, L, gl, onDone }) · lookUI() · lookMount(scr) · lookReset()
import { LOOKS } from './paint.js';
import { COLORS } from './data.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
let C = null, cat = 'fit', zoom = 'full', armor = false, undo = [], LV = null, mounted = null;
// mặc định của người chơi (state.js LOOK0) – nút Đặt lại
const LOOK0 = { skin: '#d6a57e', hair: 'topknot', hairC: '#1c1816', fit: 'ronin', outfitC: '#3a4058', pantsC: '#22212a', scarf: '#9e1f2a', belt: '#1c1a20' };
// bảng màu vải (tông trầm, hợp bộ đồ võ): áo · quần · đai · khăn
const OUTC = ['#3a4058', '#2e4a6a', '#2a2830', '#4a2a68', '#3a6a52', '#5a6a3a', '#8a2a1e', '#6a2430', '#7a3a44', '#b0702c', '#a08a68', '#d4d2cc', '#5a5a52', '#1e2a36'];
const PANTC = ['#22212a', '#18171c', '#1e1828', '#2e3440', '#3a3d48', '#22302a', '#2a1c18', '#4a3f33', '#5a3a22', '#3a2a2a', '#6a6458', '#c8c0b0'];
const BELTC = ['#1c1a20', '#3a3440', '#2a2c34', '#1a2620', '#1a1210', '#3a2a1e', '#4a2a1a', '#2a1a10', '#8a6a2a', '#6a1a20', '#2a3a5a', '#d8cfbd'];
const SCARFC = ['#9e1f2a', '#5a1a24', '#e0a03a', '#d8b45a', '#c8a24a', '#e0d2b0', '#3a5a8a', '#2a6a5a', '#6a2a22', '#4a2a68', '#1c1a20', '#d4d2cc'];
const ICO = { undo: 'M9 6L4 11l5 5 M4 11h10a5 5 0 0 1 0 10h-3', reset: 'M4 12a8 8 0 1 0 2.4-5.7 M4 4v4.5h4.5', rot: 'M20 12a8 8 0 1 1-2.4-5.7 M20 4v4.5h-4.5' };
const ico = (k) => '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICO[k] + '"/></svg>';
const CATS = [['fit', 'Trang phục', 'Outfit'], ['hair', 'Tóc', 'Hair'], ['face', 'Gương mặt', 'Face'], ['body', 'Vóc dáng', 'Build'], ['pre', 'Mẫu', 'Presets']];
const ZOOMS = [['full', 'Toàn thân', 'Full body'], ['body', 'Nửa người', 'Upper body'], ['face', 'Gương mặt', 'Face']];
const CATZ = { fit: 'full', hair: 'face', face: 'face', body: 'full', pre: 'full' };
const BUILD_D = { avg: ['Cân đối, nhanh nhẹn', 'Balanced'], lean: ['Mảnh, vai hẹp', 'Slim, narrow'], stocky: ['Thấp, chắc', 'Short, solid'], heavy: ['Ngực dày, vai rộng', 'Broad and thick'], tall: ['Cao hơn hẳn', 'Noticeably taller'] };
// bộ ngoại hình có sẵn
const PRESETS = [
  { id: 'ronin', vi: 'Lãng Khách', en: 'Ronin', lk: { ...LOOK0 } },
  { id: 'monk', vi: 'Thiền Sư', en: 'Monk', lk: { skin: '#c98d63', hair: 'bald', hairC: '#1c1816', fit: 'monk', outfitC: '#b0702c', pantsC: '#5a3a22', scarf: '#e0d2b0', belt: '#4a2a1a', mark: 'sigil', eye: '#4a3a2a', build: 'stocky' } },
  { id: 'heroine', vi: 'Hiệp Nữ', en: 'Swordswoman', lk: { skin: '#f3d2b5', hair: 'long', hairC: '#161414', fit: 'royal', outfitC: '#4a2a68', pantsC: '#1e1828', scarf: '#d8b45a', belt: '#2a1a10', eye: '#4a3a2a', build: 'lean' } },
  { id: 'shadow', vi: 'Bóng Đêm', en: 'Shadow', lk: { skin: '#dcae86', hair: 'tied', hairC: '#1e1a2a', fit: 'shadow', outfitC: '#2a2830', pantsC: '#18171c', scarf: '#5a1a24', belt: '#3a3440', mark: 'paint', eye: '#6a6a78' } },
  { id: 'elder', vi: 'Lão Võ Sư', en: 'Old Master', lk: { skin: '#dcae86', hair: 'bun', hairC: '#b8b2a8', fit: 'snow', outfitC: '#d4d2cc', pantsC: '#3a3d48', scarf: '#3a5a8a', belt: '#2a2c34', beard: 'long', eye: '#3a5a7a' } },
  { id: 'tiger', vi: 'Hổ Tướng', en: 'Tiger General', lk: { skin: '#b27a52', hair: 'wild', hairC: '#3a2a20', fit: 'ember', outfitC: '#8a2a1e', pantsC: '#2a1c18', scarf: '#e0a03a', belt: '#1a1210', beard: 'full', mark: 'tiger', build: 'heavy' } },
  { id: 'drifter', vi: 'Du Hiệp', en: 'Drifter', lk: { skin: '#c98d63', hair: 'ponytail', hairC: '#7a4a2a', fit: 'dune', outfitC: '#a08a68', pantsC: '#4a3f33', scarf: '#6a2a22', belt: '#3a2a1e', beard: 'stubble', mark: 'scar' } },
  { id: 'jade', vi: 'Ngọc Kiếm', en: 'Jade Blade', lk: { skin: '#e9c4a4', hair: 'braid', hairC: '#2a2a3a', fit: 'jade', outfitC: '#3a6a52', pantsC: '#22302a', scarf: '#c8a24a', belt: '#1a2620', eye: '#4a6a3a', build: 'tall' } },
  { id: 'pirate', vi: 'Độc Nhãn', en: 'One-Eye', lk: { skin: '#8d5a3b', hair: 'dreads', hairC: '#1e1a18', outfitC: '#5a6a3a', pantsC: '#2e3440', scarf: '#9e1f2a', belt: '#4a2a1a', beard: 'goatee', mark: 'patch', build: 'stocky' } },
  { id: 'punk', vi: 'Hoả Kê', en: 'Firebird', lk: { skin: '#e8b98f', hair: 'mohawk', hairC: '#8a2e22', outfitC: '#2a2830', pantsC: '#18171c', scarf: '#e0a03a', belt: '#6a1a20', mark: 'tears', eye: '#7a6a4a' } }
];
const FIT_KEYS = ['fit', 'outfitC', 'pantsC', 'scarf', 'belt'];
const LOOK_KEYS = ['skin', 'hair', 'hairC', 'eye', 'beard', 'mark', 'build', ...FIT_KEYS];

export function lookInit(ctx) { C = ctx; Object.assign(C.handlers, H); }
export function lookReset() { undo = []; cat = 'fit'; zoom = 'full'; }
const LO = () => C.LO();
const lk = () => LO().look;
const NM = (tbl, k) => { const n = tbl[k == null ? 'none' : k]; return n ? T(n[0], n[1]) : String(k); };
const esc = (s) => C.esc(s);
const fitOf = () => { const f = lk().fit; return f ? LOOKS.OUTFITS.find((o) => o.id === f) : null; };
// màu áo đang thấy: bộ đồ / màu riêng / màu nhấn (khi "Theo màu áo")
const outC = () => lk().outfitC || LO().col;

// ---------- trạng thái chọn của từng nút (đổi lớp .on tại chỗ, không dựng lại lưới) ----------
function isOn(a, v) { const k = lk(), n = (x) => (x == null ? 'none' : x);
  switch (a) {
    case 'hair': return (k.hair || 'topknot') === v; case 'hairc': return k.hairC === v; case 'skin': return k.skin === v; case 'eye': return (k.eye || LOOKS.EYES[0]) === v;
    case 'beard': return n(k.beard) === v; case 'mark': return n(k.mark) === v; case 'lfit': return v === 'none' ? !k.fit && !k.outfitC : k.fit === v;
    case 'col': return LO().col === v; case 'lkoc': return outC() === v; case 'lkpc': return (k.pantsC || '#2a2638') === v; case 'lkbc': return k.belt === v;
    case 'lksc': return v === 'none' ? k.scarf === null : k.scarf === v; case 'lkbuild': return (k.build || 'avg') === v;
    case 'lkcat': return cat === v; case 'lkz': return zoom === v; case 'lkarm': return armor;
  } return false; }
// ---------- khung HTML ----------
const sw = (a, c, label) => `<button class="lsw${isOn(a, c) ? ' on' : ''}" style="--c:${c}" data-a="${a}" data-v="${c}" aria-pressed="${isOn(a, c)}" aria-label="${esc(label || c)}" title="${esc(label || c)}"></button>`;
const none = (a) => `<button class="lsw nn${isOn(a, 'none') ? ' on' : ''}" data-a="${a}" data-v="none" aria-pressed="${isOn(a, 'none')}" aria-label="${T('Không', 'None')}" title="${T('Không', 'None')}"></button>`;
const tile = (a, v, label, mode, sub) => `<button class="lkt${isOn(a, v) ? ' on' : ''}${mode === 'full' ? ' tall' : ''}" data-a="${a}" data-v="${v == null ? 'none' : v}" data-tk="${mode}" aria-pressed="${isOn(a, v)}"><i class="lkti"><canvas width="1" height="1" aria-hidden="true"></canvas></i><b>${esc(label)}</b>${sub ? '<small>' + esc(sub) + '</small>' : ''}</button>`;
const sec = (t, body, cls) => `<section class="lks${cls ? ' ' + cls : ''}"><h3>${t}</h3>${body}</section>`;
function catBody() {
  const k = lk();
  if (cat === 'fit') {
    const fits = `<button class="fit${isOn('lfit', 'none') ? ' on' : ''}" data-a="lfit" data-v="none" aria-pressed="${isOn('lfit', 'none')}"><span class="fsw"><i style="--c:${LO().col}"></i><i style="--c:${k.pantsC || '#2a2638'}"></i><i style="--c:${k.scarf || '#9e1f2a'}"></i><i style="--c:${k.belt || '#1c1a20'}"></i></span><b>${T('Theo màu nhấn', 'Accent colour')}</b></button>`
      + LOOKS.OUTFITS.map((o) => `<button class="fit${isOn('lfit', o.id) ? ' on' : ''}" data-a="lfit" data-v="${o.id}" aria-pressed="${isOn('lfit', o.id)}"><span class="fsw"><i style="--c:${o.outfitC}"></i><i style="--c:${o.pantsC}"></i><i style="--c:${o.scarf}"></i><i style="--c:${o.belt}"></i></span><b>${esc(C.L(o))}</b></button>`).join('');
    return sec(T('Bộ trang phục', 'Outfit set'), `<div class="fits">${fits}</div>`)
      + sec(T('Màu áo', 'Tunic'), `<div class="lsws">${OUTC.map((c) => sw('lkoc', c)).join('')}</div>`)
      + sec(T('Màu quần', 'Trousers'), `<div class="lsws">${PANTC.map((c) => sw('lkpc', c)).join('')}</div>`)
      + sec(T('Đai lưng', 'Belt'), `<div class="lsws">${BELTC.map((c) => sw('lkbc', c)).join('')}</div>`)
      + sec(T('Khăn quàng', 'Scarf'), `<div class="lsws">${none('lksc')}${SCARFC.map((c) => sw('lksc', c)).join('')}</div>`)
      + sec(T('Màu nhấn · hào quang, vệt chém', 'Accent · aura and trail'), `<div class="lsws">${COLORS.map((c) => sw('col', c)).join('')}</div>`);
  }
  if (cat === 'hair') return sec(T('Kiểu tóc', 'Hairstyle'), `<div class="lkg">${LOOKS.HAIRS_ALL.map((h) => tile('hair', h, NM(LOOKS.HAIR_NAMES, h), 'face')).join('')}</div>`)
    + sec(T('Màu tóc', 'Hair colour'), `<div class="lsws">${LOOKS.HAIRC.map((c) => sw('hairc', c)).join('')}</div>`);
  if (cat === 'face') return sec(T('Màu da', 'Skin tone'), `<div class="lsws">${LOOKS.SKINS.map((c) => sw('skin', c)).join('')}</div>`)
    + sec(T('Màu mắt', 'Eye colour'), `<div class="lsws">${LOOKS.EYES.map((c) => sw('eye', c)).join('')}</div>`)
    + sec(T('Râu', 'Beard'), `<div class="lkg">${LOOKS.BEARDS.map((b) => tile('beard', b == null ? 'none' : b, NM(LOOKS.BEARD_NAMES, b), 'face')).join('')}</div>`)
    + sec(T('Dấu trên mặt', 'Face mark'), `<div class="lkg">${LOOKS.MARKS.map((m) => tile('mark', m == null ? 'none' : m, NM(LOOKS.MARK_NAMES, m), 'face')).join('')}</div>`);
  if (cat === 'body') return sec(T('Vóc dáng', 'Build'), `<div class="lkg wide">${LOOKS.BUILDS.map((b) => tile('lkbuild', b, NM(LOOKS.BUILD_NAMES, b), 'full', T(...BUILD_D[b]))).join('')}</div>`)
    + sec(T('Màu da', 'Skin tone'), `<div class="lsws">${LOOKS.SKINS.map((c) => sw('skin', c)).join('')}</div>`);
  return sec(T('Bộ ngoại hình có sẵn', 'Ready-made looks'), `<div class="lkg wide">${PRESETS.map((p) => tile('lkpre', p.id, C.L(p), 'full')).join('')}</div>`);
}
function summary() { const k = lk(), f = fitOf(), b = k.beard, m = k.mark;
  return `<b>${esc(f ? C.L(f) : k.outfitC ? T('Phối màu riêng', 'Custom colours') : T('Theo màu nhấn', 'Accent colour'))}</b><span>${esc([NM(LOOKS.HAIR_NAMES, k.hair || 'topknot'), b ? NM(LOOKS.BEARD_NAMES, b) : '', m ? NM(LOOKS.MARK_NAMES, m) : '', k.build && k.build !== 'avg' ? NM(LOOKS.BUILD_NAMES, k.build) : ''].filter(Boolean).join(' · '))}</span>`; }
const zbtn = ([v, vi, en]) => `<button class="${zoom === v ? 'on' : ''}" data-a="lkz" data-v="${v}" aria-pressed="${zoom === v}">${T(vi, en)}</button>`;
export function lookUI() {
  const tool = (a, g, t, dis) => `<button class="lkb" data-a="${a}"${dis ? ' disabled' : ''}>${ICO[g] ? ico(g) : C.gl(g)}<span>${t}</span></button>`;
  return `<div class="lkx" id="lkx">
  <div class="lkv"><div class="lkcv"><canvas id="lkcv" role="img" aria-label="${T('Mô hình 3D – kéo để xoay', '3D model – drag to rotate')}"></canvas>
    <div class="lkzm" role="group" aria-label="${T('Khung nhìn', 'View')}">${ZOOMS.map(zbtn).join('')}</div>
    <div class="lkrt"><button data-a="lkrot" data-v="-1" aria-label="${T('Xoay trái', 'Rotate left')}">${ico('reset')}</button><button class="lkarm${armor ? ' on' : ''}" data-a="lkarm" aria-pressed="${armor}">${T('Mặc giáp', 'Armor')}</button><button data-a="lkrot" data-v="1" aria-label="${T('Xoay phải', 'Rotate right')}">${ico('rot')}</button></div>
    <small class="lkhint">${T('Kéo để xoay', 'Drag to rotate')}</small></div>
    <p class="lksum" id="lksum">${summary()}</p></div>
  <div class="lkp"><div class="lkbar">${tool('lkrand', 'dice', T('Ngẫu nhiên', 'Random'))}${tool('lkundo', 'undo', T('Hoàn tác', 'Undo'), !undo.length)}${tool('lkreset', 'reset', T('Đặt lại', 'Reset'))}${C.foe() ? `<button class="btn primary lkdone" data-a="foedone">${T('Xong', 'Done')}</button>` : ''}</div>
    <nav class="lkcat" aria-label="${T('Nhóm ngoại hình', 'Look categories')}">${CATS.map(([v, vi, en]) => `<button class="${cat === v ? 'on' : ''}" data-a="lkcat" data-v="${v}" aria-pressed="${cat === v}">${T(vi, en)}</button>`).join('')}</nav>
    <div class="lkbody" id="lkbody">${catBody()}</div></div></div>`;
}
// ---------- mô hình lớn ----------
const vspec = () => { const sp = C.pvSpec(LO()); if (!armor) sp.gear = []; return sp; };
const q3 = () => (LV && LV.zoom ? LV : LV && LV.q && LV.q.zoom ? LV.q : null);
export function lookMount(scr) {
  mounted = scr; const c = scr.querySelector('#lkcv'); if (!c) return null;
  LV = C.preview(c, vspec(), { idle: true, touch: 'none', hold: true, yaw: 0 });
  const apply = () => { const q = q3(); if (q) q.zoom(zoom); scr.classList.toggle('lk3', !!q); };
  apply(); if (!q3() && C.P3.can()) C.P3.when(() => setTimeout(() => { if (mounted === scr) apply(); }, 0));
  // con lăn chuột: gần / xa
  c.addEventListener('wheel', (e) => { e.preventDefault(); const i = ZOOMS.findIndex((z) => z[0] === zoom), j = Math.max(0, Math.min(2, i + (e.deltaY < 0 ? 1 : -1))); if (j !== i) setZoom(ZOOMS[j][0]); }, { passive: false });
  thumbs(); return LV;
}
function setZoom(z) { zoom = z; const q = q3(); if (q) q.zoom(z); flags(); }
// ---------- ảnh mẫu 3D trên từng ô ----------
function thumbs() {
  const box = mounted && mounted.querySelector('#lkbody'); if (!box) return; const tiles = box.querySelectorAll('.lkt[data-tk]');
  if (!tiles.length) return; if (!C.P3.ok()) { if (C.P3.can()) C.P3.when(() => setTimeout(thumbs, 0)); else box.classList.add('no3'); return; }
  const M = C.P3.m; if (!M.thumb) { box.classList.add('no3'); return; } M.thumbClear(); const base = C.pvSpec(LO()), dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const b of tiles) { const a = b.dataset.a, v = b.dataset.v, mode = b.dataset.tk, look = { ...base.look }; let col = base.col;
    if (a === 'hair') look.hair = v; else if (a === 'beard') look.beard = v === 'none' ? null : v; else if (a === 'mark') look.mark = v === 'none' ? null : v; else if (a === 'lkbuild') look.build = v;
    else if (a === 'lkpre') { const p = PRESETS.find((x) => x.id === v); for (const k2 of LOOK_KEYS) delete look[k2]; Object.assign(look, p.lk); look.outfit = p.lk.outfitC || col; }
    if (a === 'beard' || a === 'mark') { if (look.hair === 'long' || look.hair === 'wild') look.hair = 'topknot'; }
    const cv = b.querySelector('canvas'), w = Math.round((mode === 'face' ? 64 : 72) * dpr);
    M.thumb({ w: mode === 'face' ? 'sword' : base.w, gear: [], col, look }, w, mode, a === 'hair' ? 0 : a === 'beard' || a === 'mark' ? 0.45 : undefined).then((src) => { if (!src || !cv.isConnected) return; cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); b.classList.add('ok'); }); }
}
// ---------- cập nhật tại chỗ ----------
function flags() { if (!mounted) return; for (const b of mounted.querySelectorAll('.lkx [data-a]')) { const a = b.dataset.a; if (a === 'lkrot' || a === 'lkrand' || a === 'lkreset' || a === 'foedone' || a === 'lkpre') continue; if (a === 'lkundo') { b.disabled = !undo.length; continue; }
    const on = isOn(a, b.dataset.v); b.classList.toggle('on', on); if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(on)); }
  const sm = mounted.querySelector('#lksum'); if (sm) sm.innerHTML = summary();
  const ff = mounted.querySelector('.fit[data-v="none"] .fsw'); if (ff) ff.firstElementChild.style.setProperty('--c', LO().col); }
function snap() { const L0 = LO(); return { look: JSON.parse(JSON.stringify(L0.look)), col: L0.col }; }
// fn(look) đổi ngoại hình; tk: có đổi màu / kiểu ảnh hưởng ảnh mẫu không (đổi → vẽ lại ảnh mẫu)
function change(fn, tk = true) {
  const s0 = snap(); fn(LO().look, LO()); const s1 = snap(); if (JSON.stringify(s0) === JSON.stringify(s1)) return;
  undo.push(s0); if (undo.length > 40) undo.shift(); apply(tk);
}
function apply(tk) { C.save(); if (LV && LV.f) { LV.f.look = vspec().look; LV.f.col = LO().col; const q = q3(); if (C.RM && q && q.redraw) q.redraw(); else if (C.RM && LV.step) LV.step(0.016); } flags(); if (tk) thumbs(); }
// ---------- trình xử lý nút ----------
const nv = (v) => (v === 'none' ? null : v);
const H = {
  lkcat: (v) => { if (!CATS.some((c) => c[0] === v)) return; cat = v; const box = mounted && mounted.querySelector('#lkbody'); if (box) { box.innerHTML = catBody(); box.scrollTop = 0; const p = box.closest('.lkp'); if (p) p.scrollTop = 0; } if (CATZ[v] !== zoom) setZoom(CATZ[v]); else flags(); thumbs(); },
  lkz: (v) => setZoom(v),
  lkrot: (v) => { const q = q3(); if (q) q.spin((+v || 1) * 0.6); },
  lkarm: () => { armor = !armor; if (LV && LV.f) { const sp = vspec(); LV.f.gear = sp.gear.slice(); } C.remount(); },
  hair: (v) => change((k) => { k.hair = v; }), hairc: (v) => change((k) => { k.hairC = v; }), skin: (v) => change((k) => { k.skin = v; }), eye: (v) => change((k) => { k.eye = v; }),
  beard: (v) => change((k) => { k.beard = nv(v); }), mark: (v) => change((k) => { k.mark = nv(v); }), lkbuild: (v) => change((k) => { k.build = v; }),
  // bộ trang phục: áo / quần / khăn / đai; "Theo màu nhấn" bỏ bộ → áo lấy màu nhấn
  lfit: (v) => change((k) => { const o = LOOKS.OUTFITS.find((x) => x.id === v); if (!o) { for (const q of FIT_KEYS) delete k[q]; return; } k.fit = o.id; k.outfitC = o.outfitC; k.pantsC = o.pantsC; k.scarf = o.scarf; k.belt = o.belt; }),
  lkoc: (v) => change((k) => { k.outfitC = v; delete k.fit; }), lkpc: (v) => change((k) => { k.pantsC = v; delete k.fit; }), lkbc: (v) => change((k) => { k.belt = v; delete k.fit; }), lksc: (v) => change((k) => { k.scarf = nv(v); delete k.fit; }),
  col: (v) => change((k, L0) => { L0.col = v; }, !lk().outfitC),
  lkpre: (v) => { const p = PRESETS.find((x) => x.id === v); if (p) change((k) => { for (const q of LOOK_KEYS) delete k[q]; Object.assign(k, JSON.parse(JSON.stringify(p.lk))); }); },
  lkreset: () => change((k) => { for (const q of LOOK_KEYS) delete k[q]; Object.assign(k, LOOK0); }),
  lkundo: () => { const s = undo.pop(); if (!s) return; const L0 = LO(); for (const q of Object.keys(L0.look)) delete L0.look[q]; Object.assign(L0.look, s.look); L0.col = s.col; apply(true); },
  lkrand: () => change((k) => { const R = (a) => a[Math.floor(Math.random() * a.length)], rr = Math.random;
    for (const q of LOOK_KEYS) delete k[q];
    k.skin = R(LOOKS.SKINS); k.hair = R(LOOKS.HAIRS_ALL); k.hairC = rr() < 0.7 ? R(['#1e1a2a', '#3a2a20', '#7a4a2a', '#2a2a3a', '#b8b2a8', '#4a2a3a', '#5a5a52', '#1c1816']) : R(LOOKS.HAIRC); k.eye = R(LOOKS.EYES);
    if (rr() < 0.45) { const o = R(LOOKS.OUTFITS); k.fit = o.id; k.outfitC = o.outfitC; k.pantsC = o.pantsC; k.scarf = o.scarf; k.belt = o.belt; } else { k.outfitC = R(OUTC); k.pantsC = R(PANTC); k.belt = R(BELTC); k.scarf = rr() < 0.2 ? null : R(SCARFC); }
    if (rr() < 0.45) k.beard = R(LOOKS.BEARDS.filter(Boolean)); if (rr() < 0.3) k.mark = R(LOOKS.MARKS.filter(Boolean)); if (rr() < 0.5) k.build = R(LOOKS.BUILDS); })
};
