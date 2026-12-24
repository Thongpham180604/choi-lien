// Chiến Hồn (đợt 41) – sắp xếp kho đồ cho dễ nhìn: phân loại vũ khí / chiêu / giáp thành nhóm lớn + nhóm nhỏ,
// yêu thích & gần đây (lưu riêng trong localStorage, không đụng save chính), và lưới ảo (chỉ vẽ các hàng đang thấy → cuộn mượt cả nghìn món).
// Không đổi dữ liệu (data.js / gen.js): mọi phân loại suy ra từ id gốc, kiểu vẽ, nhóm cũ và thông số bắn.

// ---------- vũ khí: 3 nhóm lớn → nhóm nhỏ ----------
export const WTOP = [['melee', 'Cận chiến', 'Melee'], ['ranged', 'Tầm xa', 'Ranged'], ['guard', 'Khiên & quạt', 'Shields & fans']];
export const WSUB = {
  melee: [['kiem', 'Kiếm', 'Swords'], ['dao', 'Đao', 'Sabres'], ['gam', 'Dao găm & song đao', 'Daggers & twin blades'], ['dai', 'Đại kiếm & cưa', 'Greatswords & saws'],
    ['thuong', 'Thương & kích', 'Spears & glaives'], ['con', 'Côn & trượng', 'Staves'], ['liem', 'Hái & liềm', 'Scythes & sickles'], ['bua', 'Búa, rìu & chùy', 'Hammers, axes & clubs'],
    ['quyen', 'Quyền & móng', 'Fists & claws'], ['roi', 'Roi & xích', 'Whips & chains']],
  ranged: [['ngan', 'Súng ngắn', 'Pistols'], ['truong', 'Súng trường & bắn tỉa', 'Rifles & snipers'], ['tieu', 'Tiểu liên & súng máy', 'SMGs & machine guns'], ['shot', 'Shotgun', 'Shotguns'],
    ['nang', 'Hạng nặng & phóng nổ', 'Heavy & launchers'], ['dac', 'Súng nguyên tố', 'Elemental guns'], ['cung', 'Cung & nỏ', 'Bows & crossbows'], ['nem', 'Vũ khí ném', 'Throwing']],
  guard: [['khien', 'Khiên', 'Shields'], ['quat', 'Quạt & ô', 'Fans & umbrellas']]
};
const GUNS = { ngan: 'pistol revolver duals derringer magnum', truong: 'rifle hunter sniper railg assault', tieu: 'smg pdw minigun gatlingb nailgun', shot: 'shotgun dbarrel blunder',
  nang: 'grenade bazooka handcan firework netgun', dac: 'flamer tesla freeze plasma laser watergun cryo sonic' };
const GUN = {}; for (const k in GUNS) for (const id of GUNS[k].split(' ')) GUN[id] = k;
const SUB2TOP = {}; for (const t in WSUB) for (const [k] of WSUB[t]) SUB2TOP[k] = t;
const wC = new Map();
// nhóm nhỏ của một vũ khí (mọi bản hệ dùng chung nhóm với vũ khí gốc)
export function wSub(w, WEAPON, cls) {
  const id = w.base || w.id; let s = wC.get(id); if (s) return s;
  const b = WEAPON[id] || w, d = (b.draw && b.draw.t) || 'none', nm = b.vi || '';
  if (b.fire || b.kind === 'gun') {
    if (d === 'bow' || d === 'xbow') s = 'cung'; else if (d === 'none') s = 'nem'; else if (GUN[id]) s = GUN[id];
    else { const F = b.fire || {}; s = F.n >= 5 ? 'shot' : F.boom ? 'nang' : F.rate <= 0.12 ? 'tieu' : F.spd >= 2400 ? 'truong' : 'ngan'; }
  } else if (d === 'fan') s = 'quat';
  else if (b.g === 'shield') s = 'khien';
  else if (d === 'whip') s = 'roi';
  else if (d === 'chain') s = id === 'chainf' ? 'quyen' : 'con';
  else if (b.g === 'hand' || ['none', 'gaunt', 'claw', 'katar', 'tonfa'].includes(d)) s = 'quyen';
  else if (b.g === 'heavy') s = 'bua';
  else if (b.g === 'pole') s = /Hái|Liềm|Liêm/.test(nm) ? 'liem' : /Côn|Gậy|Trượng|Chổi/.test(nm) || id === 'oar' ? 'con' : 'thuong';
  else { const c = cls ? cls(b) : ''; s = c === 'dagger' ? 'gam' : c === 'heavy' || d === 'saw' || d === 'cleaver' ? 'dai' : /Đao/.test(nm) ? 'dao' : 'kiem'; }
  wC.set(id, s); return s;
}
export const wTop = (w, WEAPON, cls) => SUB2TOP[wSub(w, WEAPON, cls)] || 'melee';

// ---------- chiêu: nhóm lớn theo cách dùng, nhóm nhỏ = trường phái / hệ (SGROUP) ----------
export const STOP = [['xa', 'Đánh xa', 'Ranged'], ['can', 'Cận thân', 'Close range'], ['khong', 'Thủ & khống chế', 'Defense & control'], ['ho', 'Hỗ trợ & biến hình', 'Support & forms'], ['ult', 'Tối thượng', 'Ultimate']];
const ST = { xa: 'proj beam wave rain meteor dragon line gatling omni lob', can: 'dash strike fist grab hook leap', khong: 'counter parry wall trap zone well curse swap blink', ho: 'buff xbuff clone summon' };
const S2 = {}; for (const k in ST) for (const t of ST[k].split(' ')) S2[t] = k;
export const sTop = (s) => (s.g === 'ult' ? 'ult' : S2[s.t] || 'ho');

// ---------- yêu thích & gần đây (khóa theo nhóm: 'w:katana', 's:f:chuong', 'a:helm1') ----------
const FK = 'cl:g:chien-hon:fav', RK = 'cl:g:chien-hon:recent';
const rd = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 400) : []; } catch (e) { return []; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* hết chỗ / chế độ riêng tư */ } };
let FAV = null, REC = null;
export const favs = () => FAV || (FAV = new Set(rd(FK)));
export const isFav = (k) => favs().has(k);
export function toggleFav(k) { const F = favs(); if (F.has(k)) F.delete(k); else F.add(k); wr(FK, [...F]); return F.has(k); }
export const recent = () => REC || (REC = rd(RK));
export function pushRecent(k) { const R = recent(), i = R.indexOf(k); if (i >= 0) R.splice(i, 1); R.unshift(k); if (R.length > 24) R.length = 24; wr(RK, R); }

// ---------- lưới ảo: thẻ cao cố định, chỉ dựng các hàng trong khung nhìn (± 3 hàng) ----------
// Đúng cả khi game bị xoay 90° (đo bằng ChOrient.rect) và khi khung cuộn là cột riêng (.lom trên điện thoại) hay cả màn.
const rectOf = (el) => (window.ChOrient && window.ChOrient.rect ? window.ChOrient.rect(el) : el.getBoundingClientRect());
export class VGrid {
  constructor(el, o) {
    this.el = el; this.o = o || {}; this.items = []; this.r0 = -1; this.r1 = -1; this.cols = 1; this.rh = this.o.rowH || 96; this.gap = this.o.gap || 8; this.hostEl = undefined; this.raf = 0; this.meas = false;
    el.classList.add('vg'); el.innerHTML = '<div class="vgi"></div>'; this.inn = el.firstChild;
    this.onScroll = (e) => { if (!this.el.isConnected) return this.destroy(); if (e && e.target && e.target.nodeType === 1 && !e.target.contains(this.el)) return; this.kick(); };
    document.addEventListener('scroll', this.onScroll, { capture: true, passive: true }); addEventListener('resize', this.onScroll);
    this.ro = 'ResizeObserver' in window ? new ResizeObserver(() => { if (!this.el.isConnected) return this.destroy(); const w = this.el.clientWidth; if (w !== this.lw) this.layout(); }) : null; if (this.ro) this.ro.observe(el);
    el._vg = this;
  }
  kick() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  set(items) { this.items = items || []; this.r0 = this.r1 = -1; this.layout(); }
  layout() {
    if (!this.el.isConnected) return; const w = this.lw = this.el.clientWidth || 320, cs = getComputedStyle(this.el), minW = parseFloat(cs.getPropertyValue('--vg-min')) || this.o.minW || 240;
    this.gap = parseFloat(cs.getPropertyValue('--vg-gap')) || this.gap; const rh = parseFloat(cs.getPropertyValue('--vg-h')); if (rh) this.rh = rh;
    this.cols = Math.max(1, Math.floor((w + this.gap) / (minW + this.gap))); this.hostEl = undefined;
    const n = this.items.length, rows = Math.ceil(n / this.cols);
    this.el.style.height = n ? rows * (this.rh + this.gap) - this.gap + 'px' : '';
    this.inn.style.gridTemplateColumns = 'repeat(' + this.cols + ', minmax(0, 1fr))'; this.inn.style.gap = this.gap + 'px'; this.inn.style.gridAutoRows = this.rh + 'px';
    this.r0 = this.r1 = -1; this.draw();
  }
  host() { if (this.hostEl !== undefined) return this.hostEl; let p = this.el.parentElement; while (p && p !== document.body && p !== document.documentElement) { const oy = getComputedStyle(p).overflowY; if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return (this.hostEl = p); p = p.parentElement; } return (this.hostEl = null); }
  draw() {
    if (!this.el.isConnected) return this.destroy(); const n = this.items.length;
    if (!n) { this.inn.innerHTML = this.o.empty ? this.o.empty() : ''; this.el.style.height = ''; return; }
    const h = this.host(), er = rectOf(this.el), hr = h ? rectOf(h) : { top: 0 }, vh = h ? h.clientHeight : (window.ChOrient ? window.ChOrient.h : innerHeight) || 800;
    const vt = hr.top - er.top, step = this.rh + this.gap, rows = Math.ceil(n / this.cols);
    const r0 = Math.max(0, Math.floor(vt / step) - 3), r1 = Math.min(rows, Math.max(r0 + 1, Math.ceil((vt + vh) / step) + 3));
    if (r0 === this.r0 && r1 === this.r1) return; this.r0 = r0; this.r1 = r1;
    const ae = document.activeElement, fk = ae && this.inn.contains(ae) ? ae.dataset.v : null;
    this.inn.style.transform = 'translateY(' + r0 * step + 'px)';
    const out = []; for (let i = r0 * this.cols, e = Math.min(n, r1 * this.cols); i < e; i++) out.push(this.items[i]());
    this.inn.innerHTML = this.o.wrap ? this.o.wrap(out.join('')) : out.join('');
    if (this.o.hydrate) this.o.hydrate(this.inn);
    if (fk) { const f = this.inn.querySelector('[data-v="' + CSS.escape(fk) + '"]'); if (f) f.focus({ preventScroll: true }); }
    // thẻ cao khác dự tính (phông chữ lớn của máy, ...) → đo lại một lần cho khớp
    if (!this.meas) { this.meas = true; const c = this.inn.firstElementChild; if (c && c.offsetHeight && Math.abs(c.offsetHeight - this.rh) > 1) { this.rh = c.offsetHeight; this.el.style.setProperty('--vg-h', this.rh + 'px'); this.layout(); } }
  }
  // cuộn tới món thứ i (vd. món đang dùng) – đặt nó vào giữa khung nhìn
  reveal(i) { const h = this.host(); if (i < 0) return; const row = Math.floor(i / this.cols), y = row * (this.rh + this.gap); if (!h) return; const er = rectOf(this.el), hr = rectOf(h); h.scrollTop += er.top - hr.top + y - Math.max(0, (h.clientHeight - this.rh) / 2); this.draw(); }
  destroy() { document.removeEventListener('scroll', this.onScroll, true); removeEventListener('resize', this.onScroll); if (this.ro) this.ro.disconnect(); this.ro = null; if (this.raf) cancelAnimationFrame(this.raf); }
}
