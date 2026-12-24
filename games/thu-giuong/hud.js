// Bed War – giao diện trong trận: thanh vật phẩm, máu, tài nguyên, đội, bảng tin, thông báo lớn, bản đồ nhỏ
import { ITEMS, RES, TEAMS, PHASES, ARMOR } from './data.js';
import { TITLES } from './prog.js';
const TITLE_NAME = Object.fromEntries(TITLES.filter((t) => t.id !== 'rookie').map((t) => [t.id, [t.vi, t.en]])); // [w31] danh hiệu cạnh tên trong bảng điểm (p.title do main.js gán)
import { itemIcon } from './atlas.js';
import { EFF_LABELS } from './data.js'; // [arsenal]
import { G } from './world.js';
import { heartRow, heartSlots, armorPoints, matchXp, xpPreview, durColor, showCount, pixelUnit, QCHAT } from './hudcalc.js'; // [hud2]
import { xpNeed } from './prog.js';
import { keyName } from './keys.js';
import { ic } from './icons.js'; // [w38]
const Hub = window.Hub; const T = (vi, en) => Hub.t(vi, en);
const sumK = (Tm) => Tm.players.reduce((a, q) => a + q.kills + q.finals * 2, 0);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const resIcon = (atlas, i) => itemIcon(atlas, ['iron', 'gold', 'crys', 'gem'][i]);
// biểu tượng vector nhỏ (sắc nét ở mọi DPR, không phụ thuộc emoji của từng máy)
export const ICO = {
  bed: '<svg viewBox="0 0 16 12" aria-hidden="true"><path fill="currentColor" d="M1 1h2v5h12v5h-2V9H3v2H1zM4 3h4v3H4zM9 4h5a1 1 0 0 1 1 1v1H9z"/></svg>',
  bedx: '<svg viewBox="0 0 16 12" aria-hidden="true"><path fill="currentColor" opacity=".45" d="M1 1h2v5h12v5h-2V9H3v2H1z"/><path stroke="currentColor" stroke-width="2" d="M5 1l7 7M12 1L5 8"/></svg>',
  skull: '<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M2 1h8v1h1v5h-1v2H8v2H4V9H2V7H1V2h1zm1 3v2h2V4zm4 0v2h2V4zM5 7v1h2V7z"/></svg>',
  shield: '<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M1 1h10v5c0 3-3 5-5 6-2-1-5-3-5-6z"/></svg>',
  clock: '<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/><path stroke="currentColor" stroke-width="1.6" d="M6 3v3.4l2 1.4"/></svg>',
  pause: '<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M3 2h2v8H3zm4 0h2v8H7z"/></svg>',
  menu: '<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M1.5 2.5h9v1.6h-9zm0 2.7h9v1.6h-9zm0 2.7h9v1.6h-9z"/></svg>',
};
// [ui] cỡ giao diện: Nhỏ / Vừa / Lớn (prof.set.ui = 0/1/2, mặc định 1) nhân với tỉ lệ theo khung nhìn
export const UI_K = [0.85, 1, 1.18];
export const uiK = (set) => UI_K[set && set.ui != null ? set.ui : 1] || 1;
// đơn vị --u của HUD (px): 1 ở 1280×720 máy tính → ô vật phẩm 56 px; to dần theo màn hình (≈ 40% chiều ngang như các game cùng thể loại);
// cảm ứng: theo chiều cao (điện thoại ngang ≈ 0.82 → ô 46 px), không nhỏ hơn mức chạm 44 px
export function hudUnit(w, h, touch, split, k) {
  const u = touch ? Math.min(w / 1030, h / 470, w * 0.56 / 540) : Math.min(h / 720, w * (split ? 0.85 : 0.5) / 540);
  return Math.max(touch ? 0.78 : 0.8, Math.min(touch ? 1.6 : 2.4, u)) * k;
}
export const fmtT = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };


// ---------- [hud2] tranh điểm ảnh tự vẽ cho thanh máu / giáp / thanh vật phẩm (vẽ 1 lần → data URL, phóng to kiểu láng giềng gần nhất) ----------
const HEART_FIX = ['.oo...oo.', 'ohfo.offo', 'ohffoffso', 'offfffsso', '.offffso.', '..offso..', '...oso...', '....o....'];
const ARMOR_PX = ['.ooo.ooo.', 'ohhfofsso', 'ohfffffso', '.ohfffso.', '.ohfffso.', '.ohfffso.', '.ohffsso.', '.ooooooo.'];
let SPR = null;
function px2url(rows, pal, half, w = 9, h = rows.length) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  rows.forEach((r, y) => { for (let i = 0; i < r.length; i++) { let ch = r[i]; if (ch === '.') continue; if (half && (half === 'R' ? i < 4 : i > 4) && ch !== 'o') ch = 'e'; const col = pal[ch]; if (!col) continue; x.fillStyle = col; x.fillRect(i, y, 1, 1); } });
  return c.toDataURL();
}
function sprites() {
  if (SPR) return SPR; SPR = {};
  try {
    const H = (f, hi, sh, o = '#16070a', e = 'rgba(0,0,0,0)') => ({ o, f, h: hi, s: sh, e });
    const red = H('#e3242b', '#ffb3b3', '#8e0f16'), gold = H('#ffc928', '#fff6b8', '#b07a00'), green = H('#4fbf3a', '#c6f5a8', '#21661b'), white = H('#fff', '#fff', '#d8d8d8');
    const cont = { o: '#16070a', f: 'rgba(40,6,10,.55)', h: 'rgba(40,6,10,.55)', s: 'rgba(40,6,10,.55)' }, contFl = { o: '#fff', f: 'rgba(60,20,24,.55)', h: 'rgba(60,20,24,.55)', s: 'rgba(60,20,24,.55)' };
    const mk = (rows, pal, half) => 'url(' + px2url(rows, pal, half) + ')';
    SPR.hc = mk(HEART_FIX, cont); SPR.hcf = mk(HEART_FIX, contFl);
    for (const [k, pal] of [['r', red], ['g', gold], ['v', green], ['w', white]]) { SPR['h' + k] = mk(HEART_FIX, pal); SPR['h' + k + 'h'] = mk(HEART_FIX, pal, true); }
    const steel = { o: '#141820', f: '#c9d0da', h: '#ffffff', s: '#7d8794', e: 'rgba(0,0,0,0)' };
    SPR.af = mk(ARMOR_PX, steel); SPR.ah = mk(ARMOR_PX, steel, 'R'); SPR.ae = mk(ARMOR_PX, { o: 'rgba(20,24,32,.75)', f: 'rgba(30,36,48,.35)', h: 'rgba(30,36,48,.35)', s: 'rgba(30,36,48,.35)' });
    // thanh vật phẩm 182×22: 9 ô 20 điểm ảnh, viền tối, gờ sáng trên-trái, bóng dưới-phải
    const c = document.createElement('canvas'); c.width = 182; c.height = 22; const x = c.getContext('2d');
    x.fillStyle = 'rgba(8,10,14,.82)'; x.fillRect(0, 0, 182, 22);
    for (let i = 0; i < 9; i++) { const ox = 1 + i * 20; x.fillStyle = 'rgba(70,74,84,.62)'; x.fillRect(ox, 1, 20, 20); x.fillStyle = 'rgba(150,156,168,.55)'; x.fillRect(ox, 1, 20, 1); x.fillRect(ox, 1, 1, 20); x.fillStyle = 'rgba(20,22,28,.75)'; x.fillRect(ox + 19, 1, 1, 20); x.fillRect(ox, 20, 20, 1); x.fillStyle = 'rgba(28,30,38,.5)'; x.fillRect(ox + 2, 2, 16, 17); }
    SPR.hb = 'url(' + c.toDataURL() + ')';
    // khung ô đang chọn 24×24
    const d = document.createElement('canvas'); d.width = 24; d.height = 24; const y = d.getContext('2d');
    y.fillStyle = '#000'; y.fillRect(0, 0, 24, 24); y.clearRect(3, 3, 18, 18); y.fillStyle = '#f4f4f4'; y.fillRect(1, 1, 22, 2); y.fillRect(1, 1, 2, 22); y.fillStyle = '#cfcfcf'; y.fillRect(21, 1, 2, 22); y.fillRect(1, 21, 22, 2); y.fillStyle = '#fff'; y.fillRect(1, 1, 1, 1);
    y.fillStyle = 'rgba(0,0,0,.55)'; y.fillRect(3, 3, 18, 1); y.fillRect(3, 3, 1, 18);
    SPR.sel = 'url(' + d.toDataURL() + ')';
    // thanh kinh nghiệm 182×5
    const e = document.createElement('canvas'); e.width = 182; e.height = 5; const z = e.getContext('2d'); z.fillStyle = '#05080a'; z.fillRect(0, 0, 182, 5); z.fillStyle = '#1d2a1a'; z.fillRect(1, 1, 180, 3); SPR.xb = 'url(' + e.toDataURL() + ')';
    const f = document.createElement('canvas'); f.width = 180; f.height = 3; const w = f.getContext('2d'); w.fillStyle = '#7cf03c'; w.fillRect(0, 0, 180, 3); w.fillStyle = '#c4ff8a'; w.fillRect(0, 0, 180, 1); w.fillStyle = '#3c9a16'; w.fillRect(0, 2, 180, 1); for (let i = 0; i < 180; i += 18) { w.fillStyle = 'rgba(0,0,0,.35)'; w.fillRect(i, 0, 1, 3); } SPR.xf = 'url(' + f.toDataURL() + ')';
  } catch (err) { /* không có canvas (kiểm thử) */ }
  return SPR;
}
// gắn tranh vào biến CSS của :root (một lần)
function applySprites() { const S = sprites(), st = document.documentElement.style; if (st.getPropertyValue('--s-hb')) return; for (const k in S) st.setProperty('--s-' + k, S[k]); }

export class Hud {
  constructor(view, hi, app) {
    this.v = view; this.hi = hi; this.app = app; this.last = {}; this.annT = 0;
    view.innerHTML = `
      <div class="hurt"></div><div class="vig"></div>
      <div class="topl"><div class="res"></div><div class="tm">${ICO.clock}<b></b><span></span></div></div>
      <div class="teams"></div>
      <div class="topr"><button class="pbtn" aria-label="${T('Menu (tạm dừng)', 'Menu (pause)')}" title="${T('Menu', 'Menu')}">${ICO.menu}</button><canvas class="mm" width="150" height="150"></canvas></div>
      <div class="feed"></div>
      <div class="side" aria-hidden="true"></div>
      <div class="xh"><i></i><b class="hm"></b><svg class="ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16"/></svg></div>
      <div class="ann"><b></b><span></span></div>
      <div class="pop"></div>
      <div class="prompt"></div>
      <div class="bottom"><div class="eff"></div><div class="iname"></div><div class="hpbar"><div class="hearts"><div class="hab"></div><div class="hhp"></div></div><div class="arm"></div></div><div class="xpb"><i></i><b></b></div><div class="hb"><div class="hsel"></div></div></div>
      <div class="dead" hidden><div class="dbox"><h2></h2><p class="dby"></p><div class="dcd"><svg viewBox="0 0 60 60"><circle class="bg" cx="30" cy="30" r="26"/><circle class="fg" cx="30" cy="30" r="26" pathLength="100"/></svg><b></b></div><p class="dp"></p></div></div>
      <div class="sb" hidden></div>
      <div class="tip" hidden></div>`;
    const q = (s) => view.querySelector(s);
    this.el = { res: q('.res'), tm: q('.tm b'), tmn: q('.tm span'), teams: q('.teams'), feed: q('.feed'), xh: q('.xh'), hm: q('.hm'), ring: q('.ring circle'), ann: q('.ann'), annB: q('.ann b'), annS: q('.ann span'), prompt: q('.prompt'), hearts: q('.hearts'), hhp: q('.hhp'), hab: q('.hab'), arm: q('.arm'), xpb: q('.xpb'), xpf: q('.xpb i'), xpl: q('.xpb b'), hsel: q('.hsel'), iname: q('.iname'), hb: q('.hb'), eff: q('.eff'), dead: q('.dead'), deadH: q('.dead h2'), deadP: q('.dead .dp'), deadBy: q('.dead .dby'), deadN: q('.dcd b'), deadR: q('.dcd .fg'), deadC: q('.dcd'), sb: q('.sb'), hurt: q('.hurt'), vig: q('.vig'), pop: q('.pop'), mm: q('.mm'), tip: q('.tip'), pbtn: q('.pbtn') };
    this.el.pbtn.addEventListener('click', () => app.openPause());
    { const tg = (e) => { if (!(app.input && app.input.touchOn)) return; e.preventDefault(); e.stopPropagation(); const n = performance.now(); if (n - (this.sbTg || 0) < 400) return; this.sbTg = n; app.sbOn = !app.sbOn; app.sfx('click'); }; this.el.teams.addEventListener('pointerdown', tg); this.el.sb.addEventListener('click', tg); } // [ui] cảm ứng: chạm hàng đội = mở/đóng bảng điểm (không có phím Tab)
    this.el.pbtn.addEventListener('touchend', (e) => { e.preventDefault(); app.openPause(); });
    // thanh vật phẩm
    this.slots = [];
    applySprites();
    for (let i = 0; i < 9; i++) { const s = document.createElement('div'); s.className = 'slot'; s.style.setProperty('--i', i); s.innerHTML = '<img alt="" draggable="false"><b></b><i><s></s></i><em>' + (i + 1) + '</em>'; this.el.hb.appendChild(s); this.slots.push(s); }
    this.wireHotbarDrag(app, hi);
    this.el.res.innerHTML = RES.map((r, i) => `<span class="rc r${i}" title="${T(r.vi, r.en)}"><img src="${resIcon(app.atlas, i)}" alt=""><b>0</b></span>`).join('');
    this.resB = [...this.el.res.querySelectorAll('b')];
    this.el.hhp.innerHTML = '<i></i>'.repeat(10); this.hearts = [...this.el.hhp.children];
    this.el.hab.innerHTML = '<i></i>'.repeat(10); this.abH = [...this.el.hab.children];
    this.el.arm.innerHTML = '<i></i>'.repeat(10); this.armI = [...this.el.arm.children];
    this.flashT = 0; this.lostHp = 0; this.shakeT = 0; this.waveT = 0;
    this.mmImg = null; this.hurtV = 0; this.feedItems = [];
  }
  // [inv] thanh vật phẩm: chạm = chọn ô; giữ rồi kéo sang ô khác = đổi chỗ 2 ô (chuột lẫn cảm ứng, kể cả khi máy xoay 90°)
  wireHotbarDrag(app, hi) {
    const hb = this.el.hb; let d = null; const loc = (e) => (window.TGOrient ? window.TGOrient.toLocal(e.clientX, e.clientY) : [e.clientX, e.clientY]);
    const slotAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); const s = el && el.closest && el.closest('.slot'); return s && s.parentNode === hb ? this.slots.indexOf(s) : -1; };
    const clear = () => { if (!d) return; const s = this.slots[d.i]; s.classList.remove('drag'); s.firstChild.style.transform = ''; if (d.to >= 0) this.slots[d.to].classList.remove('drop'); };
    hb.addEventListener('pointerdown', (e) => { const s = e.target.closest && e.target.closest('.slot'); if (!s) return; e.preventDefault(); e.stopPropagation(); const i = this.slots.indexOf(s); if (i < 0) return;
      app.selectSlot(hi, i); clear(); const [x, y] = loc(e); d = { id: e.pointerId, i, x, y, moved: false, to: -1 }; try { hb.setPointerCapture(e.pointerId); } catch (err) { /* */ } });
    hb.addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; const [x, y] = loc(e); const dx = x - d.x, dy = y - d.y;
      if (!d.moved) { if (Math.hypot(dx, dy) < 12) return; const p = app.humans[hi]; if (!p || !p.inv[d.i]) { d = null; return; } d.moved = true; this.slots[d.i].classList.add('drag'); }
      this.slots[d.i].firstChild.style.transform = `translate(${dx}px,${dy}px) scale(1.15)`; const j = slotAt(e); const to = j !== d.i ? j : -1;
      if (to !== d.to) { if (d.to >= 0) this.slots[d.to].classList.remove('drop'); d.to = to; if (to >= 0) this.slots[to].classList.add('drop'); } });
    const up = (e) => { if (!d || e.pointerId !== d.id) return; const q = d; clear(); d = null; try { hb.releasePointerCapture(e.pointerId); } catch (err) { /* */ }
      if (e.type === 'pointerup' && q.moved && q.to >= 0 && app.swapSlots(hi, q.i, q.to)) app.selectSlot(hi, q.to); };
    hb.addEventListener('pointerup', up); hb.addEventListener('pointercancel', up);
  }
  feed(html, team, ttl = 6, me = false) {
    const d = document.createElement('div'); d.className = me ? 'fi me' : 'fi'; d.innerHTML = html; if (team != null && TEAMS[team]) d.style.setProperty('--tc', TEAMS[team].col); this.el.feed.appendChild(d);
    while (this.el.feed.children.length > 5) this.el.feed.firstChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, ttl * 1000);
  }
  announce(title, sub, col, dur = 2.6) { const a = this.el.ann; this.el.annB.textContent = title; this.el.annS.textContent = sub || ''; a.style.setProperty('--c', col || '#fff'); a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); this.annT = dur; }
  // [chat] bảng trò chuyện nhanh (máy tính: phím T rồi số 1–8)
  qchat(on) {
    this.qcOpen = !!on; clearTimeout(this.qcT); let el = this.v.querySelector('.qcp');
    if (!on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.className = 'qcp'; this.v.appendChild(el); }
    el.innerHTML = `<b>${ic('chat')} ${T('Trò chuyện nhanh', 'Quick chat')}</b>` + QCHAT.map((q, i) => `<div><kbd>${i + 1}</kbd> ${esc(T(q[0], q[1]))}</div>`).join('') + `<small>Esc ${T('đóng', 'close')}</small>`;
    this.qcT = setTimeout(() => this.qchat(false), 6000);
  }
  popup(html, cls = '') { const d = document.createElement('div'); d.className = 'pp ' + cls; d.innerHTML = html; this.el.pop.appendChild(d); setTimeout(() => d.remove(), 1600); while (this.el.pop.children.length > 4) this.el.pop.firstChild.remove(); }
  hit(crit, kill) { this.hmF = !this.hmF; this.el.hm.className = 'hm ' + (this.hmF ? 'on' : 'on2') + (kill ? ' kill' : crit ? ' crit' : ''); } // [tg] đổi luân phiên 2 tên hoạt ảnh → chạy lại không cần ép bố cục (offsetWidth)
  hurt(a) { this.hurtV = Math.min(1, this.hurtV + 0.25 + a * 0.05); }
  tip(html, ms = 5000) { const t = this.el.tip; t.innerHTML = html; t.hidden = false; clearTimeout(this.tipT); if (ms) this.tipT = setTimeout(() => { t.hidden = true; }, ms); }
  // [ui] đặt --u cho khung nhìn này (chỉ khi kích thước/cài đặt đổi)
  scale() {
    const a = this.app, r = a.rects && a.rects[this.hi]; if (!r) return; const k = uiK(a.prof.set), touch = !!(a.input && a.input.touchOn), key = r.w + 'x' + r.h + ':' + k + ':' + touch + ':' + a.rects.length + ':' + (a.game && a.game.teams ? a.game.teams.length : 0);
    if (this.last.uk === key) return; this.last.uk = key;
    this.u = hudUnit(r.w, r.h, touch, a.rects.length > 1, k); this.v.style.setProperty('--u', this.u.toFixed(3) + 'px');
    // [hud2] 1 điểm ảnh tranh HUD = --px (tròn theo điểm ảnh thiết bị → sắc nét); hẹp (chia đôi màn hình) thì thu cho vừa bề ngang
    let px = pixelUnit(this.u, devicePixelRatio, touch); const maxW = (r.w - 16) / 182; if (px > maxW) px = Math.max(touch ? 2.2 : 1.2, maxW); this.px = px; this.v.style.setProperty('--px', px.toFixed(3) + 'px');
    const nT = a.game && a.game.teams ? a.game.teams.filter(Boolean).length : 4; this.v.classList.toggle('tight', r.w < (620 + 74 * nT) * this.u); this.v.classList.toggle('rail', r.h < 520 && r.w >= 560);
    this.v.classList.toggle('sideon', !touch && a.rects.length === 1 && r.w >= 960 && r.h >= 560); // [lobby] bảng điểm bên phải kiểu thể loại (máy tính, màn rộng)
    const mw = Math.round((touch ? 132 : 150) * this.u * Math.min(2, devicePixelRatio || 1)); if (this.el.mm.width !== mw) { this.el.mm.width = this.el.mm.height = mw; }
  }
  update(dt, g, p) {
    const L = this.last, el = this.el; this.scale();
    // tài nguyên
    for (let i = 0; i < 4; i++) { if (L['r' + i] !== p.res[i]) { if (L['r' + i] != null && p.res[i] > L['r' + i]) { const c = this.resB[i].parentNode; const b2 = c.classList.contains('bump'); c.classList.toggle('bump', !b2); c.classList.toggle('bump2', b2); } L['r' + i] = p.res[i]; this.resB[i].textContent = p.res[i]; this.resB[i].parentNode.classList.toggle('z', !p.res[i]); } }
    // đồng hồ
    const ts = fmtT(g.time); if (L.ts !== ts) { L.ts = ts; el.tm.textContent = ts; const nx = PHASES[g.phase + 1]; el.tmn.textContent = !g.cfg.noPhases && nx ? T(nx.vi, nx.en) + ' ' + fmtT(nx.t / (g.cfg.phaseMul || 1) - g.time) : ''; }
    // đội
    const tk = g.teams.map((Tm) => Tm ? Tm.id + ':' + (Tm.bed ? 1 : 0) + ':' + (Tm.alive ? 1 : 0) + ':' + Tm.players.filter((q) => q.alive).length : '').join('|');
    if (L.tk !== tk) { L.tk = tk; el.teams.innerHTML = g.teams.filter(Boolean).map((Tm) => { const n = Tm.players.filter((q) => q.alive).length; const tt = TEAMS[Tm.id]; const ic = Tm.bed ? ICO.bed : Tm.alive ? ICO.bedx : ICO.skull; return `<span class="tp${Tm.alive ? '' : ' out'}${Tm.bed ? '' : ' nobed'}${Tm.id === p.team ? ' me' : ''}" style="--c:${tt.col}" title="${T(tt.vi, tt.en)}"><i>${ic}</i><b>${Tm.alive ? n : ''}</b></span>`; }).join(''); }
    if (this.v.classList.contains('sideon')) { const sk = tk + '#' + (p.kills | 0) + ',' + (p.finals | 0) + ',' + (p.beds | 0) + ',' + p.team; if (L.sk !== sk) { L.sk = sk; const q = this.v.querySelector('.side');
      q.innerHTML = `<h4>BED WAR</h4>` + g.teams.filter(Boolean).map((Tm) => { const tt = TEAMS[Tm.id]; const n = Tm.players.filter((x) => x.alive).length; const st = Tm.bed ? '<b class="ok">✓</b>' : Tm.alive && n ? `<b class="n">${n}</b>` : '<b class="x">✗</b>'; return `<div class="sr${Tm.id === p.team ? ' me' : ''}${Tm.alive ? '' : ' out'}" style="--c:${tt.col}"><i>${esc(T(tt.vi, tt.en)).charAt(0)}</i><span>${esc(T(tt.vi, tt.en))}${Tm.id === p.team ? ` <em>${T('BẠN', 'YOU')}</em>` : ''}</span>${st}</div>`; }).join('') +
        `<div class="sst"><span>${T('Hạ gục', 'Kills')} <b>${p.kills | 0}</b></span><span>${T('Hạ cuối', 'Finals')} <b>${p.finals | 0}</b></span><span>${T('Phá giường', 'Beds')} <b>${p.beds | 0}</b></span></div>`; } }
    // [hud2] máu: 10 tim (nửa tim), chớp trắng khi mất máu, rung khi còn ≤ 2 tim, sóng khi hồi; tim vàng = máu ảo (hấp thụ) ở hàng trên; tim xanh khi trúng độc
    const hp = Math.max(0, p.hp), ab = Math.max(0, p.absorb || 0), venom = !!(p.eff && p.eff.venom);
    if (L.hp != null && p.alive) { if (hp < L.hp - 0.01) { this.lostHp = this.flashT > 0 ? Math.max(this.lostHp, L.hp) : L.hp; this.flashT = 0.55; } else if (hp > L.hp + 0.01 && hp - L.hp < 4) this.waveT = 0.5; }
    if (!p.alive) this.flashT = 0;
    L.hp = hp;
    if (this.flashT > 0) this.flashT -= dt; if (this.waveT > 0) this.waveT -= dt;
    const fl = this.flashT > 0 && ((this.flashT * 8) | 0) % 2 === 0; const lostTo = this.flashT > 0 ? this.lostHp : hp;
    const hk = Math.ceil(hp) + ':' + Math.ceil(ab) + ':' + venom + ':' + fl + ':' + Math.ceil(lostTo) + ':' + heartSlots(p.maxHp);
    if (L.hk !== hk) {
      L.hk = hk; const row = heartRow(hp), lost = heartRow(lostTo), n = heartSlots(p.maxHp), col = venom ? 'v' : 'r';
      this.hearts.forEach((h, i) => { const st = row[i], ls = lost[i]; h.hidden = i >= n; h.className = (st ? col + st : ls ? 'w' + ls : '') + (fl ? ' fl' : ''); });
      const ar = heartRow(ab); this.abH.forEach((h, i) => { h.className = ar[i] ? 'g' + ar[i] : ''; h.hidden = !ar[i]; }); el.hab.hidden = !ab;
      el.hearts.classList.toggle('low', p.alive && hp <= 4);
    }
    // rung khi máu thấp (≤ 2 tim) – mỗi tim nhảy ngẫu nhiên; sóng khi hồi máu – từ trái qua phải
    const shake = p.alive && hp <= 4, wave = this.waveT > 0;
    if (shake || wave || L.shk) { L.shk = shake || wave; if ((this.shakeT -= dt) <= 0 || !L.shk) { this.shakeT = 0.05; this.hearts.forEach((h, i) => { const w = wave ? Math.max(0, 1 - Math.abs((0.5 - this.waveT) * 22 - i)) : 0; const dy = shake ? ((Math.random() * 3) | 0) - 1 : 0; const y = dy - (w > 0.4 ? 1 : 0); h.style.transform = y ? 'translateY(calc(' + y + ' * var(--px)))' : ''; }); } }
    // giáp: điểm 0..20 → 10 biểu tượng (nửa = 1 điểm); ẩn khi 0
    const Tm = g.teams && g.teams[p.team]; const ap = armorPoints(ARMOR[p.armor || 0], Tm && Tm.upg ? Tm.upg.prot : 0, !!(p.eff && p.eff.sunder));
    if (L.ap !== ap) { L.ap = ap; const ar = heartRow(ap); this.armI.forEach((h, i) => { h.className = ar[i] ? 'a' + ar[i] : 'ae'; }); el.arm.hidden = !ap; el.arm.title = T(ARMOR[p.armor || 0].vi, ARMOR[p.armor || 0].en) + ' · ' + ap + '/20'; }
    // thanh kinh nghiệm: cấp hồ sơ + XP tạm tính của trận (hạ gục / hạ cuối / phá giường lấp đầy thanh ngay)
    const prof = this.app.prof; if (prof) { const xv = xpPreview(prof.level || 1, prof.xp || 0, matchXp(p), xpNeed); const xk = xv.level + ':' + Math.round(xv.frac * 180);
      if (L.xk !== xk) { const up = L.xl != null && xv.level > L.xl; L.xk = xk; L.xl = xv.level; el.xpf.style.width = (xv.frac * 100).toFixed(1) + '%'; el.xpl.textContent = xv.level; if (up) { const o = el.xpb.classList.contains('up'); el.xpb.classList.toggle('up', !o); el.xpb.classList.toggle('up2', o); } } }
    // thanh vật phẩm
    for (let i = 0; i < 9; i++) {
      const s = p.inv[i]; const key = s ? s.id + ':' + s.n + ':' + (s.uses || 0) : 'e';
      if (L['s' + i] === key) continue; L['s' + i] = key; const sl = this.slots[i]; const img = sl.firstChild, cnt = sl.children[1], dur = sl.children[2];
      if (s) { const it = ITEMS[s.id] || {}; const src = itemIcon(this.app.atlas, s.id, p.team); if (img.getAttribute('src') !== src) img.src = src; img.hidden = false; cnt.textContent = showCount(s.n, it.kind) ? s.n : '';
        const mx = it.uses || it.dur || 0; const f = mx ? Math.max(0, Math.min(1, (s.uses != null ? s.uses : mx) / mx)) : 1; dur.hidden = !mx || f >= 1; if (!dur.hidden) { dur.firstChild.style.width = (f * 100).toFixed(0) + '%'; dur.firstChild.style.background = durColor(f); }
        sl.title = T(it.vi || s.id, it.en || s.id); }
      else { img.hidden = true; img.removeAttribute('src'); cnt.textContent = ''; dur.hidden = true; sl.title = ''; }
    }
    if (L.sel !== p.sel) { L.sel = p.sel; el.hsel.style.transform = 'translateX(calc(' + (p.sel * 20) + ' * var(--px)))'; this.slots.forEach((sl, i) => sl.classList.toggle('sel', i === p.sel)); }
    const sid = p.inv[p.sel] && p.inv[p.sel].id;
    if (L.selId !== sid || L.selI !== p.sel) { const ch = L.selI != null; L.selId = sid; L.selI = p.sel; const s = p.inv[p.sel]; if (s && ch) { const it = ITEMS[s.id]; el.iname.textContent = T(it.vi, it.en); const o2 = el.iname.classList.contains('on'); el.iname.classList.toggle('on', !o2); el.iname.classList.toggle('on2', o2); } else if (!s) { el.iname.classList.remove('on', 'on2'); } }
    // phím tắt trên ô (theo bảng phím đã đổi)
    const inp = this.app.input; if (inp && inp.binds && this.hi === 0 && L.kb !== inp.binds) { L.kb = inp.binds; this.slots.forEach((sl, i) => { const c = inp.binds['slot' + (i + 1)]; sl.lastChild.textContent = c && c[0] ? keyName(c[0]).slice(0, 3) : ''; }); }
    // hiệu ứng
    const ek = Object.keys(p.eff).filter((k) => k !== 'revealed').map((k) => k + Math.ceil(p.eff[k])).join(',');
    if (L.ek !== ek) { L.ek = ek; const N = EFF_LABELS; /* [arsenal] danh sách hiệu ứng trong data.js */ el.eff.innerHTML = Object.keys(p.eff).filter((k) => N[k]).map((k) => `<span title="${T(N[k][1], N[k][2])}">${N[k][0]}<b>${Math.ceil(p.eff[k])}</b></span>`).join(''); }
    // tâm ngắm + vòng kéo cung
    const draw = p.draw || 0; if (L.draw !== draw) { L.draw = draw; el.ring.style.strokeDashoffset = String(100 - draw * 100); el.xh.classList.toggle('drawing', draw > 0); }
    // chết / hồi sinh
    const dk = p.alive ? 'a' : p.elim ? 'e' : 'r' + Math.ceil(p.respawnT);
    if (L.dk !== dk) {
      const was = L.dk; L.dk = dk; el.dead.hidden = p.alive;
      if (!p.alive) {
        if (was === 'a' || was == null) { const k = p.lastHit && p.lastHit !== p && g.time - (p.lastHitT || 0) < 12 ? p.lastHit : null; el.deadBy.innerHTML = k ? T('Hạ bởi ', 'Taken out by ') + `<b style="color:${TEAMS[k.team].col}">${esc(k.name)}</b>` : ''; this.respMax = Math.max(1, p.respawnT || 5); }
        el.deadC.hidden = !!p.elim; el.dead.classList.toggle('elim', !!p.elim);
        if (p.elim) { el.deadH.textContent = T('BẠN ĐÃ BỊ LOẠI', 'ELIMINATED'); el.deadP.textContent = T('Giường đã mất – bạn không thể hồi sinh. Đang theo dõi trận đấu…', 'Your bed is gone – no more respawns. Spectating…'); }
        else { el.deadH.textContent = T('BẠN ĐÃ BỊ HẠ', 'YOU DIED'); el.deadN.textContent = Math.ceil(p.respawnT); el.deadP.textContent = T('Hồi sinh ở giường nhà', 'Respawning at your bed'); }
      }
    }
    if (!p.alive && !p.elim) el.deadR.style.strokeDashoffset = String(100 - Math.max(0, Math.min(1, p.respawnT / (this.respMax || 5))) * 100);
    // thông báo
    if (this.annT > 0) { this.annT -= dt; if (this.annT <= 0) el.ann.classList.remove('on'); }
    // hiệu ứng đau
    this.hurtV = Math.max(0, this.hurtV - dt * 1.6); el.hurt.style.opacity = this.hurtV.toFixed(2);
    const low = p.alive && p.hp <= 6 ? 0.35 + Math.sin(g.time * 6) * 0.15 : 0; el.vig.style.opacity = low.toFixed(2);
  }
  // bảng điểm: chỉ dựng lại HTML khi số liệu đổi (khoá gộp số hạ/cuối/giường/chết/trạng thái + giường đội), nhóm theo đội
  scoreboard(show, g, p) {
    const sb = this.el.sb; if (sb.hidden === show) sb.hidden = !show; if (!show) return;
    let key = (p && p.team) + '|' + T('v', 'e');
    for (const Tm of g.teams) { if (!Tm) continue; key += Tm.bed ? 'B' : 'b'; for (const q of Tm.players) key += q.kills + ',' + q.finals + ',' + q.beds + ',' + q.deaths + (q.alive ? 'a' : q.elim ? 'e' : 'd') + ';'; }
    if (key === this.sbKey) return; this.sbKey = key;
    const teams = g.teams.filter(Boolean).slice().sort((a, b) => (b.players.some((q) => q === p) - a.players.some((q) => q === p)) || ((b.bed ? 1 : 0) - (a.bed ? 1 : 0)) || (sumK(b) - sumK(a)));
    let h = `<h3>${T('Bảng điểm', 'Scoreboard')}</h3><table><tr><th></th><th>${T('Hạ', 'K')}</th><th>${T('Cuối', 'F')}</th><th>${T('Giường', 'B')}</th><th>${T('Chết', 'D')}</th></tr>`;
    for (const Tm of teams) {
      const tc = TEAMS[Tm.id], alive = Tm.players.filter((q) => q.alive || (q.respawnT > 0 && !q.elim)).length, out = !Tm.bed && !alive;
      h += `<tr class="tm${out ? ' out' : ''}" style="--tc:${tc.col}"><td colspan="5"><div class="tmh"><i></i><b>${esc(T('Đội ' + tc.vi, tc.en + ' team'))}</b><span class="bd ${Tm.bed ? 'ok' : 'x'}">${Tm.bed ? ic('bed') + T('còn giường', 'bed alive') : out ? ic('skull') + T('bị loại', 'eliminated') : ic('cross') + T('mất giường', 'bed lost')}</span><span class="al">${ic('user')} ${alive}/${Tm.players.length}</span></div></td></tr>`;
      const ps = Tm.players.slice().sort((a, b) => (b.finals * 3 + b.kills + b.beds * 4) - (a.finals * 3 + a.kills + a.beds * 4));
      for (const q of ps) h += `<tr class="${q === p ? 'me' : ''}${q.alive ? '' : ' dd'}"><td><i style="background:${tc.col}"></i>${esc(q.name)}${q.title && TITLE_NAME[q.title] ? `<small class="sbt">${esc(T(TITLE_NAME[q.title][0], TITLE_NAME[q.title][1]))}</small>` : ''}${q.elim ? ' ' + ic('skull') : ''}</td><td>${q.kills}</td><td>${q.finals}</td><td>${q.beds}</td><td>${q.deaths}</td></tr>`;
    }
    sb.innerHTML = h + '</table>';
  }
  prompt(txt) { if (this.last.pr === txt) return; this.last.pr = txt; this.el.prompt.innerHTML = txt || ''; this.el.prompt.classList.toggle('on', !!txt); }
  // ---------- bản đồ nhỏ ----------
  minimap(g, p, app) {
    const cv = this.el.mm, x = this.mmX || (this.mmX = cv.getContext('2d')); const W = cv.width, f = W / 132;
    if (!app.mmCanvas) return;
    const R = 44; // bán kính khối hiển thị
    x.clearRect(0, 0, W, W); x.save(); x.beginPath(); x.arc(W / 2, W / 2, W / 2 - 2, 0, 6.283); x.clip();
    x.fillStyle = 'rgba(8,14,28,.55)'; x.fillRect(0, 0, W, W);
    x.translate(W / 2, W / 2); x.rotate(p.yaw); const s = W / (R * 2);
    x.imageSmoothingEnabled = false; x.drawImage(app.mmCanvas, -p.x * s, -p.z * s, app.mmCanvas.width * s, app.mmCanvas.height * s);
    // giường
    for (const Tm of g.teams) { if (!Tm || !Tm.bed) continue; const b = g.map.teams[Tm.id].bed; x.fillStyle = TEAMS[Tm.id].col; x.strokeStyle = '#fff'; x.lineWidth = 1.5 * f; const bx = (b[0] + 1 - p.x) * s, bz = (b[2] + 1 - p.z) * s; x.fillRect(bx - 4 * f, bz - 4 * f, 8 * f, 8 * f); x.strokeRect(bx - 4 * f, bz - 4 * f, 8 * f, 8 * f); }
    for (const q of g.players) { if (!q.alive || q === p) continue; if (q.team !== p.team && (q.eff.invis && !q.eff.revealed)) continue; if (q.team !== p.team && Math.hypot(q.x - p.x, q.z - p.z) > 30) continue; x.fillStyle = TEAMS[q.team].col; x.beginPath(); x.arc((q.x - p.x) * s, (q.z - p.z) * s, (q.dummy ? 2 : 3.2) * f, 0, 6.283); x.fill(); }
    x.restore();
    // mũi tên bản thân
    x.save(); x.translate(W / 2, W / 2); x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.scale(f, f); x.moveTo(0, -7); x.lineTo(5, 5); x.lineTo(0, 2); x.lineTo(-5, 5); x.closePath(); x.fill(); x.stroke(); x.restore();
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2 * f; x.beginPath(); x.arc(W / 2, W / 2, W / 2 - 2, 0, 6.283); x.stroke();
  }
}
