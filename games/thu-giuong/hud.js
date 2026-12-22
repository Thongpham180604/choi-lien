// Thủ Giường – giao diện trong trận: thanh vật phẩm, máu, tài nguyên, đội, bảng tin, thông báo lớn, bản đồ nhỏ
import { ITEMS, RES, TEAMS, PHASES, ARMOR } from './data.js';
import { itemIcon } from './atlas.js';
import { EFF_LABELS } from './data.js'; // [arsenal]
import { G } from './world.js';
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

export class Hud {
  constructor(view, hi, app) {
    this.v = view; this.hi = hi; this.app = app; this.last = {}; this.annT = 0;
    view.innerHTML = `
      <div class="hurt"></div><div class="vig"></div>
      <div class="topl"><div class="res"></div><div class="tm">${ICO.clock}<b></b><span></span></div></div>
      <div class="teams"></div>
      <div class="topr"><button class="pbtn" aria-label="${T('Tạm dừng', 'Pause')}">${ICO.pause}</button><canvas class="mm" width="150" height="150"></canvas></div>
      <div class="feed"></div>
      <div class="xh"><i></i><b class="hm"></b><svg class="ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16"/></svg></div>
      <div class="ann"><b></b><span></span></div>
      <div class="pop"></div>
      <div class="prompt"></div>
      <div class="bottom"><div class="eff"></div><div class="hpbar"><div class="hearts"></div><div class="arm"></div></div><div class="iname"></div><div class="hb"></div></div>
      <div class="dead" hidden><div class="dbox"><h2></h2><p class="dby"></p><div class="dcd"><svg viewBox="0 0 60 60"><circle class="bg" cx="30" cy="30" r="26"/><circle class="fg" cx="30" cy="30" r="26" pathLength="100"/></svg><b></b></div><p class="dp"></p></div></div>
      <div class="sb" hidden></div>
      <div class="tip" hidden></div>`;
    const q = (s) => view.querySelector(s);
    this.el = { res: q('.res'), tm: q('.tm b'), tmn: q('.tm span'), teams: q('.teams'), feed: q('.feed'), xh: q('.xh'), hm: q('.hm'), ring: q('.ring circle'), ann: q('.ann'), annB: q('.ann b'), annS: q('.ann span'), prompt: q('.prompt'), hearts: q('.hearts'), arm: q('.arm'), iname: q('.iname'), hb: q('.hb'), eff: q('.eff'), dead: q('.dead'), deadH: q('.dead h2'), deadP: q('.dead .dp'), deadBy: q('.dead .dby'), deadN: q('.dcd b'), deadR: q('.dcd .fg'), deadC: q('.dcd'), sb: q('.sb'), hurt: q('.hurt'), vig: q('.vig'), pop: q('.pop'), mm: q('.mm'), tip: q('.tip'), pbtn: q('.pbtn') };
    this.el.pbtn.addEventListener('click', () => app.openPause());
    this.el.pbtn.addEventListener('touchend', (e) => { e.preventDefault(); app.openPause(); });
    // thanh vật phẩm
    this.slots = [];
    for (let i = 0; i < 9; i++) { const s = document.createElement('div'); s.className = 'slot'; s.innerHTML = '<img alt=""><b></b><i></i><em>' + (i + 1) + '</em>'; s.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); app.selectSlot(hi, i); }); this.el.hb.appendChild(s); this.slots.push(s); }
    this.el.res.innerHTML = RES.map((r, i) => `<span class="rc r${i}" title="${T(r.vi, r.en)}"><img src="${resIcon(app.atlas, i)}" alt=""><b>0</b></span>`).join('');
    this.resB = [...this.el.res.querySelectorAll('b')];
    this.el.hearts.innerHTML = '<i></i>'.repeat(10); this.hearts = [...this.el.hearts.children];
    this.mmImg = null; this.hurtV = 0; this.feedItems = [];
  }
  feed(html, team, ttl = 6, me = false) {
    const d = document.createElement('div'); d.className = me ? 'fi me' : 'fi'; d.innerHTML = html; if (team != null && TEAMS[team]) d.style.setProperty('--tc', TEAMS[team].col); this.el.feed.appendChild(d);
    while (this.el.feed.children.length > 5) this.el.feed.firstChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, ttl * 1000);
  }
  announce(title, sub, col, dur = 2.6) { const a = this.el.ann; this.el.annB.textContent = title; this.el.annS.textContent = sub || ''; a.style.setProperty('--c', col || '#fff'); a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); this.annT = dur; }
  popup(html, cls = '') { const d = document.createElement('div'); d.className = 'pp ' + cls; d.innerHTML = html; this.el.pop.appendChild(d); setTimeout(() => d.remove(), 1600); while (this.el.pop.children.length > 4) this.el.pop.firstChild.remove(); }
  hit(crit, kill) { this.hmF = !this.hmF; this.el.hm.className = 'hm ' + (this.hmF ? 'on' : 'on2') + (kill ? ' kill' : crit ? ' crit' : ''); } // [tg] đổi luân phiên 2 tên hoạt ảnh → chạy lại không cần ép bố cục (offsetWidth)
  hurt(a) { this.hurtV = Math.min(1, this.hurtV + 0.25 + a * 0.05); }
  tip(html, ms = 5000) { const t = this.el.tip; t.innerHTML = html; t.hidden = false; clearTimeout(this.tipT); if (ms) this.tipT = setTimeout(() => { t.hidden = true; }, ms); }
  // [ui] đặt --u cho khung nhìn này (chỉ khi kích thước/cài đặt đổi)
  scale() {
    const a = this.app, r = a.rects && a.rects[this.hi]; if (!r) return; const k = uiK(a.prof.set), touch = !!(a.input && a.input.touchOn), key = r.w + 'x' + r.h + ':' + k + ':' + touch + ':' + a.rects.length + ':' + (a.game && a.game.teams ? a.game.teams.length : 0);
    if (this.last.uk === key) return; this.last.uk = key;
    this.u = hudUnit(r.w, r.h, touch, a.rects.length > 1, k); this.v.style.setProperty('--u', this.u.toFixed(3) + 'px');
    const nT = a.game && a.game.teams ? a.game.teams.filter(Boolean).length : 4; this.v.classList.toggle('tight', r.w < (620 + 74 * nT) * this.u); this.v.classList.toggle('rail', r.h < 520 && r.w >= 560);
    const mw = Math.round((touch ? 132 : 150) * this.u * Math.min(2, devicePixelRatio || 1)); if (this.el.mm.width !== mw) { this.el.mm.width = this.el.mm.height = mw; }
  }
  update(dt, g, p) {
    const L = this.last, el = this.el; this.scale();
    // tài nguyên
    for (let i = 0; i < 4; i++) { if (L['r' + i] !== p.res[i]) { if (L['r' + i] != null && p.res[i] > L['r' + i]) { const c = this.resB[i].parentNode; const b2 = c.classList.contains('bump'); c.classList.toggle('bump', !b2); c.classList.toggle('bump2', b2); } L['r' + i] = p.res[i]; this.resB[i].textContent = p.res[i]; } }
    // đồng hồ
    const ts = fmtT(g.time); if (L.ts !== ts) { L.ts = ts; el.tm.textContent = ts; const nx = PHASES[g.phase + 1]; el.tmn.textContent = !g.cfg.noPhases && nx ? T(nx.vi, nx.en) + ' ' + fmtT(nx.t / (g.cfg.phaseMul || 1) - g.time) : ''; }
    // đội
    const tk = g.teams.map((Tm) => Tm ? Tm.id + ':' + (Tm.bed ? 1 : 0) + ':' + (Tm.alive ? 1 : 0) + ':' + Tm.players.filter((q) => q.alive).length : '').join('|');
    if (L.tk !== tk) { L.tk = tk; el.teams.innerHTML = g.teams.filter(Boolean).map((Tm) => { const n = Tm.players.filter((q) => q.alive).length; const tt = TEAMS[Tm.id]; const ic = Tm.bed ? ICO.bed : Tm.alive ? ICO.bedx : ICO.skull; return `<span class="tp${Tm.alive ? '' : ' out'}${Tm.bed ? '' : ' nobed'}${Tm.id === p.team ? ' me' : ''}" style="--c:${tt.col}" title="${T(tt.vi, tt.en)}"><i>${ic}</i><b>${Tm.alive ? n : ''}</b></span>`; }).join(''); }
    // máu
    const hk = Math.ceil(p.hp) + ':' + Math.ceil(p.absorb) + ':' + p.armor;
    if (L.hk !== hk) { L.hk = hk; const hp = Math.max(0, p.hp); this.hearts.forEach((h, i) => { const v = hp - i * 2; h.className = v >= 2 ? 'f' : v >= 1 ? 'h' : ''; }); el.arm.innerHTML = p.armor ? `<img src="${itemIcon(this.app.atlas, 'armor')}" alt="">` + esc(T(ARMOR[p.armor].vi, ARMOR[p.armor].en)) : ''; el.arm.hidden = !p.armor; el.hearts.classList.toggle('low', hp <= 6); el.hearts.dataset.ab = p.absorb > 0 ? '+' + Math.ceil(p.absorb) : ''; }
    // thanh vật phẩm
    for (let i = 0; i < 9; i++) {
      const s = p.inv[i]; const key = s ? s.id + ':' + s.n + ':' + (s.uses || 0) + ':' + (p.sel === i) : 'e' + (p.sel === i);
      if (L['s' + i] === key) continue; L['s' + i] = key; const sl = this.slots[i];
      sl.classList.toggle('sel', p.sel === i); const img = sl.firstChild;
      if (s) { const src = itemIcon(this.app.atlas, s.id, p.team); if (img.getAttribute('src') !== src) img.src = src; img.hidden = false; sl.children[1].textContent = s.n > 1 || ITEMS[s.id].kind === 'block' ? s.n : ''; const it = ITEMS[s.id]; sl.children[2].style.width = it.uses ? Math.round(s.uses / it.uses * 100) * 0.84 + '%' : '0'; sl.children[2].hidden = !it.uses; sl.children[2].style.background = it.uses && s.uses / it.uses < 0.3 ? '#ff5a4a' : ''; }
      else { img.hidden = true; sl.children[1].textContent = ''; sl.children[2].hidden = true; }
    }
    if (L.sel !== p.sel || L.selId !== (p.inv[p.sel] && p.inv[p.sel].id)) { L.sel = p.sel; L.selId = p.inv[p.sel] && p.inv[p.sel].id; const s = p.inv[p.sel]; if (s) { const it = ITEMS[s.id]; el.iname.textContent = T(it.vi, it.en); const o2 = el.iname.classList.contains('on'); el.iname.classList.toggle('on', !o2); el.iname.classList.toggle('on2', o2); } }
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
      h += `<tr class="tm${out ? ' out' : ''}" style="--tc:${tc.col}"><td colspan="5"><div class="tmh"><i></i><b>${esc(T('Đội ' + tc.vi, tc.en + ' team'))}</b><span class="bd ${Tm.bed ? 'ok' : 'x'}">${Tm.bed ? T('🛏 còn giường', '🛏 bed alive') : out ? T('☠ bị loại', '☠ eliminated') : T('✖ mất giường', '✖ bed lost')}</span><span class="al">👤 ${alive}/${Tm.players.length}</span></div></td></tr>`;
      const ps = Tm.players.slice().sort((a, b) => (b.finals * 3 + b.kills + b.beds * 4) - (a.finals * 3 + a.kills + a.beds * 4));
      for (const q of ps) h += `<tr class="${q === p ? 'me' : ''}${q.alive ? '' : ' dd'}"><td><i style="background:${tc.col}"></i>${esc(q.name)}${q.elim ? ' ☠' : ''}</td><td>${q.kills}</td><td>${q.finals}</td><td>${q.beds}</td><td>${q.deaths}</td></tr>`;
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
