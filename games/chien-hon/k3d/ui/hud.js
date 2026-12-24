// HUD trận đấu bằng DOM theo kiểu bộ 3D (k3d/style.css): thanh máu xiên, khí 4 nấc, thủ, nộ, thể lực (nếu có),
// combo chữ to, dòng chú thích, ô chiêu có vòng hồi chiêu, chữ lớn giữa màn (HIỆP / ĐÁNH / K.O.), dải điện ảnh lúc K.O.,
// và LỚP HÌNH của nút cảm ứng (vị trí lấy từ Touch.btns của input.js – bấm vẫn do canvas/input.js xử lý, lớp này pointer-events: none).
// Dùng chung cho cả 2D và 3D. main.js (core) gọi: HUD.mount(app) · HUD.begin(G) · HUD.frame(G, dt, o) · HUD.event(e, G) · HUD.end().
// Nguyên tắc hiệu năng: mỗi giá trị chỉ ghi vào DOM khi đổi (put), chỉ dùng transform/opacity/biến CSS → không tính lại bố cục mỗi khung.
import { SKILL } from '../../data.js';
import { iconOfSkill, svgIcon } from '../../icons.js';
import { P3 } from '../ui/p3.js';
import { S as S3 } from '../../state.js'; // (w35) chân dung 3D bán thân (vẽ lúc rảnh, cùng mô hình trận); chưa có → chân dung 2D

const T = (vi, en) => (window.Hub && Hub.t ? Hub.t(vi, en) : vi);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const put = (o, k, v, fn) => { if (o[k] !== v) { o[k] = v; fn(v); } };
const GLYPH = { // nét mảnh cho nút cảm ứng (viewBox 24)
  atk: 'M5 19L19 5M15 5h4v4M8 13l3 3', hvy: 'M6 18l8-8M12 6l6 6-3 3-6-6zM4 20l3-3', kick: 'M8 3v8l-3 6h10l3-3-5-2-1-9z', block: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  dodge: 'M4 12h9M4 8h6M4 16h6M14 6l6 6-6 6', up: 'M12 20V6M6 11l6-6 6 6M5 3h14', jump: 'M12 20V6M6 11l6-6 6 6M5 3h14', rage: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-3 2-4 2-7 1 1 2 2 3 3 0-2 0-4 0-6z',
  crouch: 'M12 4v10M7 9l5 5 5-5M5 20h14', dash: 'M4 12h12M12 6l6 6-6 6', side: 'M4 9h13l-3-3M20 15H7l3 3', menu: 'M5 7h14M5 12h14M5 17h14', interact: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 110 8 4 4 0 010-8z'
};
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const LBL = { atk: ['Đánh', 'Atk'], hvy: ['Nặng', 'Heavy'], kick: ['Đá', 'Kick'], block: ['Đỡ', 'Block'], dodge: ['Né', 'Dodge'], up: ['Nhảy', 'Jump'], jump: ['Nhảy', 'Jump'], rage: ['Nộ', 'Rage'] };

function sideEl(flip) {
  const s = el('section', 'h3s' + (flip ? ' p2' : ''));
  s.innerHTML = '<div class="h3f"><i></i></div><div class="h3b"><div class="h3n"><b></b><em></em><span></span></div>'
    + '<div class="h3hp" role="meter"><s></s><i></i><u></u></div><div class="h3st"><s></s><u></u><em>' + T('HỤT HƠI', 'WINDED') + '</em></div>'
    + '<div class="h3sub"><div class="h3ki"><u></u><i></i><i></i><i></i></div><div class="h3gd"><u></u></div></div>'
    + '<div class="h3rg"><i><u></u></i><i><u></u></i><i><u></u></i><i><u></u></i><span></span></div><div class="h3am"></div></div>';
  const q = (c) => s.querySelector(c);
  return { r: s, face: q('.h3f'), nm: q('.h3n b'), ttl: q('.h3n em'), num: q('.h3n span'), hp: q('.h3hp'), hu: q('.h3hp u'), hs: q('.h3hp s'), hf: q('.h3hp i'), st: q('.h3st'), su: q('.h3st u'), ss: q('.h3st s'),
    ki: q('.h3ki u'), gd: q('.h3gd u'), rg: q('.h3rg'), rgu: [...s.querySelectorAll('.h3rg u')], rgt: q('.h3rg span'), am: q('.h3am'), c: {}, lag: 1, sl: 1, f: null, pc: null };
}

export const HUD = {
  on: false, root: null,
  mount(parent) {
    if (this.root) return this.root;
    const r = this.root = el('div', 'h3'); r.hidden = true; r.setAttribute('aria-hidden', 'true');
    r.innerHTML = '<div class="h3top"></div><div class="h3mid"><b class="h3lb"></b><div class="h3pp"></div></div><div class="h3sq"><b></b><ol></ol></div>'
      + '<div class="h3cb l"><b></b><span>' + T('ĐÒN', 'HITS') + '</span><i></i></div><div class="h3cb r"><b></b><span>' + T('ĐÒN', 'HITS') + '</span><i></i></div>'
      + '<div class="h3bn l"></div><div class="h3bn r"></div><div class="h3sk"></div><div class="h3sk p2"></div><div class="h3pad"></div><div class="h3mn">' + svg(GLYPH.menu) + '</div>'
      + '<div class="h3lbx"><i></i><i></i></div><div class="h3big"><b></b><small></small></div><div class="h3fl"></div><output class="h3fps"></output>';
    const q = (c) => r.querySelector(c);
    this.P = [sideEl(false), sideEl(true)]; q('.h3top').append(this.P[0].r, this.P[1].r);
    Object.assign(this, { mid: q('.h3mid'), lb: q('.h3lb'), pp: q('.h3pp'), sq: q('.h3sq'), sqh: q('.h3sq b'), sql: q('.h3sq ol'), cb: [q('.h3cb.l'), q('.h3cb.r')], bn: [q('.h3bn.l'), q('.h3bn.r')],
      sk: [q('.h3sk'), q('.h3sk.p2')], pad: q('.h3pad'), mn: q('.h3mn'), lbx: q('.h3lbx'), big: q('.h3big'), bigB: q('.h3big b'), bigS: q('.h3big small'), fl: q('.h3fl'), fps: q('.h3fps') });
    this.C = [{ n: 0, t: 9 }, { n: 0, t: 9 }]; this.c = {}; this.btn = new Map(); this.sq0 = [];
    parent.appendChild(r); return r;
  },
  // bắt đầu trận / hiệp mới: dựng ô chiêu, xoá trạng thái cũ
  begin(G) {
    if (!this.root) return; this.on = true; this.root.hidden = false; this.c = {}; this.skF = [null, null]; for (const p of this.P) { p.c = {}; p.lag = p.sl = 1; p.f = null; p.pc = null; p.face.querySelector('i').replaceChildren(); }
    for (const C of this.C) { C.n = 0; C.t = 9; } for (const b of this.bn) b.replaceChildren(); this.pad.replaceChildren(); this.btn.clear(); this.root.dataset.kind = G ? G.kind : '';
  },
  end() { if (!this.root) return; this.on = false; this.root.hidden = true; },
  // dòng chú thích (phản đòn, đỡ / né hoàn hảo, nộ hồn) – side 0 trái, 1 phải
  line(side, vi, en, cls) { const box = this.bn[side]; if (!box) return; const d = el('div', 'h3ln ' + (cls || ''), '<i></i>' + T(vi, en)); box.replaceChildren(d); clearTimeout(box._t); box._t = setTimeout(() => d.remove(), 1350); },
  event(e, G) {
    if (!this.on || !G || !G.p1) return; const p1 = G.p1, p2 = G.kind === 'duo' ? G.p2 : null, side = (id) => (id === p1.id ? 0 : p2 && id === p2.id ? 1 : -1);
    if (e.k === 'counter') { for (const [f, s] of [[p1, 0], [p2, 1]]) if (f && (f.counters || 0) > (f._hc3 || 0)) { f._hc3 = f.counters; this.line(s, 'PHẢN ĐÒN', 'COUNTER', 'hot'); } }
    else if (e.k === 'parry') { for (const [f, s] of [[p1, 0], [p2, 1]]) if (f && (f.parries || 0) > (f._hp3 || 0)) { f._hp3 = f.parries; this.line(s, 'ĐỠ HOÀN HẢO', 'PERFECT PARRY', 'jade'); } }
    else if (e.k === 'pdodge') { const s = side(e.f); if (s >= 0) this.line(s, 'NÉ HOÀN HẢO', 'PERFECT DODGE', 'jade'); }
    else if (e.k === 'rage') { const s = side(e.f); if (s >= 0) this.line(s, 'NỘ HỒN', 'SOUL RAGE', 'hot'); }
  },
  // một võ sĩ vào bảng trái/phải
  side(i, f, o, label) {
    const p = this.P[i], c = p.c; if (!f) { put(c, 'vis', false, (v) => { p.r.hidden = !v; }); return; } put(c, 'vis', true, (v) => { p.r.hidden = !v; });
    if (p.f !== f) { p.f = f; p.c = {}; p.lag = p.sl = 1; return this.side(i, f, o, label); }
    const h = clamp(f.hp / f.maxHp, 0, 1);
    if (f.st !== 'hit' || (f.combo || 0) < 2) p.lag += (h - p.lag) * Math.min(1, (o.dt || 0.016) * 4); if (p.lag < h) p.lag = h;
    if (o.portrait) { let pc = o.portrait(f, i === 1); if (pc && !f.beast && P3.ok() && (S3.opt.port3 !== 0)) pc = P3.m.portraitLater(f, pc.width, i === 1) || pc; if (pc && pc !== p.pc) { p.pc = pc; pc.className = 'pt'; p.face.querySelector('i').replaceChildren(pc); } }
    put(c, 'nm', (label || f.name || '') + '', (v) => { p.nm.textContent = v; });
    put(c, 'tt', f.look && f.look.ttl ? f.look.ttl : '', (v) => { p.ttl.textContent = v; p.ttl.style.color = f.look && f.look.ttlC || ''; });
    put(c, 'num', Math.ceil(f.hp) + (f.ctrl === 'ai' && f.lv ? '  ·  LV ' + f.lv : ''), (v) => { p.num.textContent = v; });
    put(c, 'boss', !!f.boss, (v) => p.r.classList.toggle('boss', v));
    put(c, 'dead', !!f.dead, (v) => p.r.classList.toggle('dead', v));
    put(c, 'hit', f.st === 'hit', (v) => p.r.classList.toggle('hit', v));
    put(c, 'h', Math.round(h * 500), (v) => { const was = c.h0; c.h0 = v; p.hu.style.transform = `scaleX(${v / 500})`; p.hp.classList.toggle('low', v < 150 && v > 0); if (was != null && v < was - 2) { p.hf.style.transform = p.hs.style.transform; p.hp.classList.remove('fl'); void p.hp.offsetWidth; p.hp.classList.add('fl'); } });
    put(c, 'l', Math.round(p.lag * 500), (v) => { p.hs.style.transform = `scaleX(${v / 500})`; });
    // thể lực (bộ 3D: f.st3 0–100; bản 2D không có → ẩn)
    const has = f.st3 != null && !!o.stOn && !f.beast; // luật thể lực của bộ 3D đang bật (k3d/core/rules3.js: b.r3.st) put(c, 'sv', has, (v) => { p.st.hidden = !v; });
    if (has) { const s = clamp(f.st3 / 100, 0, 1); if (!(f.stWait > 0) || s > p.sl) p.sl += (s - p.sl) * Math.min(1, (o.dt || 0.016) * 7);
      put(c, 's', Math.round(s * 200), (v) => { p.su.style.transform = `scaleX(${v / 200})`; }); put(c, 'sl', Math.round(p.sl * 200), (v) => { p.ss.style.transform = `scaleX(${v / 200})`; });
      put(c, 'ti', !!f.tired, (v) => p.st.classList.toggle('tired', v)); }
    put(c, 'k', Math.round(clamp(f.en, 0, 100)), (v) => { p.ki.style.transform = `scaleX(${v / 100})`; });
    put(c, 'g', Math.round(clamp(f.guard, 0, 100)), (v) => { p.gd.style.transform = `scaleX(${v / 100})`; p.gd.parentNode.classList.toggle('lo', v < 30); });
    if (!f.beast) { const rg = f.fx && f.fx.rage > 0, v = rg ? f.fx.rage / 8 : f.rage / 100, full = f.rage >= 100;
      put(c, 'r', Math.round(clamp(v, 0, 1) * 80), (q) => { for (let j = 0; j < 4; j++) p.rgu[j].style.transform = `scaleX(${clamp(q / 20 - j, 0, 1)})`; });
      put(c, 'rs', rg ? 2 : full ? 1 : 0, (q) => { p.rg.classList.toggle('full', q === 1); p.rg.classList.toggle('on', q === 2); p.rgt.textContent = q === 2 ? T('NỘ HỒN', 'SOUL RAGE') : q === 1 && f.ctrl !== 'ai' ? T('NỘ HỒN SẴN SÀNG', 'SOUL RAGE READY') + (o.touch || o.kind === 'duo' ? '' : ' · V') : ''; }); }
    put(c, 'rgv', !f.beast, (v) => { p.rg.hidden = !v; });
    const gun = f.w && f.w.kind === 'gun' && f.w.fire && f.w.fire.reload;
    put(c, 'am', gun ? (f.reload > 0 ? T('NẠP ĐẠN…', 'RELOADING…') : T('ĐẠN ', 'AMMO ') + f.ammo + ' / ' + f.w.fire.mag) : '', (v) => { p.am.textContent = v; p.am.classList.toggle('rl', f.reload > 0); });
  },
  // ô chiêu (máy tính): vòng hồi chiêu = conic-gradient theo --cd
  skills(i, f, keys) {
    const box = this.sk[i]; if (!f || !f.skills || !f.skills.length) { if (this.skF[i]) { box.replaceChildren(); this.skF[i] = null; } return; }
    const sig = f.skills.join(',') + (keys ? keys.join('') : '');
    if (this.skF[i] !== sig) { this.skF[i] = sig; box.innerHTML = f.skills.map((id, j) => { const s = SKILL[id]; return `<div class="h3k" style="--c:${s.c || '#f1e6d2'}">${svgIcon(iconOfSkill(s))}<b></b><em>${s.cost}</em>${keys ? '<kbd>' + keys[j] + '</kbd>' : ''}</div>`; }).join(''); box._c = [...box.children].map((e) => ({ e, b: e.querySelector('b'), c: {} })); }
    f.skills.forEach((id, j) => { const s = SKILL[id], K = box._c[j]; if (!K) return; const full = s.cd * (1 - 0.06 * (((f.slv && f.slv[id]) || 1) - 1)), cd = Math.max(0, f.cd[id] || 0);
      put(K.c, 'u', Math.round(clamp(cd / full, 0, 1) * 60), (v) => K.e.style.setProperty('--cd', v / 60));
      put(K.c, 'n', cd > 0.05 ? (cd < 1 ? cd.toFixed(1) : Math.ceil(cd) + '') : '', (v) => { K.b.textContent = v; if (v === '' && K.c.was) { K.e.classList.remove('rdy'); void K.e.offsetWidth; K.e.classList.add('rdy'); } K.c.was = v !== ''; });
      put(K.c, 'p', f.en < s.cost, (v) => K.e.classList.toggle('poor', v)); });
  },
  // lớp hình nút cảm ứng theo Touch.btns (toạ độ logic × o.k = px CSS); cỡ đã gồm --ctl-k vì layoutTouch đã nhân sẵn
  touch(o, F) {
    const Tc = o.Touch; if (!Tc || !o.touch) { put(this.c, 'tv', false, (v) => { this.pad.hidden = !v; }); return; } put(this.c, 'tv', true, (v) => { this.pad.hidden = !v; });
    const k = o.k || 1, hl = o.hl || null, seen = this._seen || (this._seen = new Set()); seen.clear();
    put(this.c, 'ta', o.alpha || 1, (v) => this.pad.style.setProperty('--ta', v));
    for (const bt of Tc.btns) { const f = F[bt.side]; if (!f) continue; const key = bt.side + bt.id; let B = this.btn.get(key);
      let sk = null; if (bt.id[0] === 's' && bt.id.length === 2) { const id = f.skills[+bt.id[1]]; if (!id) continue; sk = SKILL[id]; }
      if (!B) { B = { e: el('div', 'h3t t-' + bt.id), c: {} }; this.btn.set(key, B); this.pad.appendChild(B.e); }
      seen.add(key);
      if (sk) put(B.c, 'sk', sk.id || sk.vi, () => { B.e.innerHTML = svgIcon(iconOfSkill(sk)) + '<b></b>'; B.e.style.setProperty('--c', sk.c || '#f1e6d2'); B.b = B.e.querySelector('b'); B.e.classList.add('sk'); });
      else put(B.c, 'g', bt.id, (id) => { B.e.innerHTML = svg(GLYPH[id] || GLYPH.atk) + (LBL[id] ? '<small>' + T(LBL[id][0], LBL[id][1]) + '</small>' : ''); });
      const r = bt.r * k; put(B.c, 'pos', Math.round(bt.x * k) + ',' + Math.round(bt.y * k) + ',' + Math.round(r * 2), () => { B.e.style.width = B.e.style.height = Math.round(r * 2) + 'px'; B.e.style.transform = `translate(${Math.round(bt.x * k - r)}px,${Math.round(bt.y * k - r)}px)`; B.e.style.fontSize = Math.max(11, Math.round(r * 0.36)) + 'px'; });
      put(B.c, 'h', Tc.held.has(bt.key || key), (v) => B.e.classList.toggle('dn', v));
      if (sk) { const id = f.skills[+bt.id[1]], cd = Math.max(0, f.cd[id] || 0), full = sk.cd * (1 - 0.06 * (((f.slv && f.slv[id]) || 1) - 1));
        put(B.c, 'u', Math.round(clamp(cd / full, 0, 1) * 60), (v) => B.e.style.setProperty('--cd', v / 60));
        put(B.c, 'n', cd > 0.05 ? (cd < 1 ? cd.toFixed(1) : Math.ceil(cd) + '') : '', (v) => { B.b.textContent = v; });
        put(B.c, 'p', f.en < sk.cost, (v) => B.e.classList.toggle('poor', v)); }
      else if (bt.id === 'rage') { const rg = f.fx && f.fx.rage > 0; put(B.c, 'rg', rg ? 2 : f.rage >= 100 ? 1 : 0, (v) => { B.e.classList.toggle('full', v === 1); B.e.classList.toggle('on', v === 2); });
        put(B.c, 'u', rg ? 0 : Math.round((1 - clamp(f.rage / 100, 0, 1)) * 60), (v) => B.e.style.setProperty('--cd', v / 60)); }
      put(B.c, 'hl', !!(hl && bt.side === 0 && hl.includes(bt.id)), (v) => B.e.classList.toggle('hl', v)); }
    for (const [key, B] of this.btn) if (!seen.has(key)) { B.e.remove(); this.btn.delete(key); }
    // cần ảo
    const st = Tc.sticks && Tc.sticks[0]; let S = this.stk; if (!S) { S = this.stk = el('div', 'h3j', '<i></i>'); this.pad.appendChild(S); S.c = {}; }
    const on = !!(st && st.id != null); put(S.c, 'on', on, (v) => S.classList.toggle('on', v));
    if (on) { const sr = (Tc.stickR || 70) * k; put(S.c, 'p', Math.round(st.ox * k) + ',' + Math.round(st.oy * k) + ',' + Math.round(sr), () => { S.style.width = S.style.height = Math.round(sr * 2) + 'px'; S.style.transform = `translate(${Math.round(st.ox * k - sr)}px,${Math.round(st.oy * k - sr)}px)`; });
      const dx = ((st.x != null ? st.x : st.ox) - st.ox) * k, dy = ((st.y != null ? st.y : st.oy) - st.oy) * k; S.firstChild.style.transform = `translate(${dx | 0}px,${dy | 0}px)`; }
  },
  // gọi mỗi khung vẽ. o: { k: px CSS / đơn vị logic, dt, touch, Touch, alpha, hl, label, need, kind, portrait(f, flip) → canvas,
  //   big: {s, sub, subA, life, hot} | null, ko: phaseT | -1, menu: [x, y] | null, keys: ['Q','E','R','F'], fps: số | null }
  frame(G, dt, o) {
    if (!this.on || !G) return; o.dt = dt; o.stOn = !!(G.b && G.b.r3 && G.b.r3.st); const k = G.kind, b = G.b, c = this.c, duo = k === 'duo';
    put(c, 'kind', k, (v) => { this.root.dataset.kind = v; });
    put(c, 'ml', Math.round(o.ml || 0), (v) => this.root.style.setProperty('--ml', v + 'px'));
    const squad = k === 'squad' || k === 'surv', solo = k === 'lab' || k === 'tut' || squad;
    this.side(0, k === 'adv' ? null : G.p1, o, duo ? 'P1' : null); // phiêu lưu: adv.js tự vẽ bảng của mình
    this.side(1, solo || k === 'adv' ? null : duo ? G.p2 : G.foe, o, duo ? 'P2' : null);
    // giữa trên: tên hiệp / chương + chấm thắng hiệp
    put(c, 'lb', solo ? '' : o.label || '', (v) => { this.lb.textContent = v; this.mid.hidden = !v && !(o.need > 1); });
    const need = solo ? 0 : o.need || 0, w = G.wins || [0, 0]; put(c, 'pp', need + ':' + w[0] + ':' + w[1], () => { let h = ''; if (need > 1) for (let t = 0; t < 2; t++) { h += '<span class="' + (t ? 'b' : 'a') + '">'; for (let i = 0; i < need; i++) h += '<i class="' + (i < w[t] ? 'on' : '') + '"></i>'; h += '</span>'; } this.pp.innerHTML = h; });
    // một chọi đội / sinh tồn: danh sách địch còn sống
    put(c, 'sqv', squad, (v) => { this.sq.hidden = !v; });
    if (squad && b) { const foes = this.sq0; foes.length = 0; for (const f of b.f) if (f.team === 1 && f.main && !f.dead) foes.push(f);
      put(c, 'sqh', (k === 'surv' ? T('ĐỢT ', 'WAVE ') + G.wave + '  ·  ' : '') + T('CÒN ', 'LEFT ') + foes.length, (v) => { this.sqh.textContent = v; });
      const n = Math.min(foes.length, o.touch ? 3 : 5); put(c, 'sqn', n, (v) => { this.sql.innerHTML = '<li><span></span><div><u></u></div></li>'.repeat(v); this.sqE = [...this.sql.children].map((li) => ({ s: li.firstChild, u: li.querySelector('u'), c: {} })); });
      for (let i = 0; i < n; i++) { const f = foes[i], E = this.sqE[i]; put(E.c, 'n', f.name || '', (v) => { E.s.textContent = v; }); put(E.c, 'b', !!f.boss, (v) => E.s.classList.toggle('boss', v)); put(E.c, 'h', Math.round(clamp(f.hp / f.maxHp, 0, 1) * 200), (v) => { E.u.style.transform = `scaleX(${v / 200})`; }); } }
    // combo: đếm đòn liên hoàn của người chơi lên địch
    const fs = [G.p1, duo ? G.p2 : null];
    for (let si = 0; si < 2; si++) { const f = fs[si], C = this.C[si], E = this.cb[si]; if (!f || !b) { put(C, 'vis', false, (v) => E.classList.toggle('on', v)); continue; }
      let n = 0; for (const x of b.f) if (x.team !== f.team && x.combo >= 2 && x.lastBy && (x.lastBy === f || x.lastBy.team === f.team)) { n = x.combo; break; }
      if (n >= 2) { C.t = 0; if (n !== C.n) { C.n = n; E.firstChild.textContent = n; E.lastChild.textContent = n >= 15 ? T('VÔ SONG', 'UNSTOPPABLE') : n >= 10 ? T('KHỦNG KHIẾP', 'BRUTAL') : n >= 6 ? T('TUYỆT VỜI', 'GREAT') : ''; E.classList.toggle('hot', n >= 10); E.classList.remove('hit'); void E.offsetWidth; E.classList.add('hit'); } }
      else { C.t += dt; if (C.t > 0.7) C.n = 0; }
      put(C, 'vis', C.n >= 2, (v) => E.classList.toggle('on', v)); }
    // ô chiêu (không phải cảm ứng, không phải phiêu lưu – adv.js tự vẽ)
    if (!o.touch && k !== 'adv') { this.skills(0, G.p1, duo ? ['1', '2', '3', '4'] : o.keys || ['Q', 'E', 'R', 'F']); this.skills(1, duo ? G.p2 : null, ['K', 'L', ';', "'"]); }
    else { this.skills(0, null); this.skills(1, null); }
    this.touch(o, fs);
    // nút menu ☰ (bấm vẫn qua canvas)
    const m = o.menu; put(c, 'mn', m ? Math.round(m[0] * o.k) + ',' + Math.round(m[1] * o.k) : '', (v) => { this.mn.hidden = !v; if (v) { const [x, y] = v.split(','); this.mn.style.transform = `translate(${x - 24}px,${y - 24}px)`; } });
    // chữ lớn giữa màn
    const B = o.big; put(c, 'bv', !!B, (v) => { this.big.hidden = !v; });
    if (B) { put(c, 'bs', B.s, (v) => { this.bigB.textContent = v; this.big.classList.remove('pop'); void this.big.offsetWidth; this.big.classList.add('pop'); }); put(c, 'bh', !!B.hot, (v) => this.big.classList.toggle('hot', v));
      put(c, 'bsub', B.sub || '', (v) => { this.bigS.textContent = v; }); const a = B.life > 0.85 ? clamp(1 - (B.life - 0.85) / 0.15, 0, 1) : 1; put(c, 'ba', Math.round(a * 20), (v) => { this.big.style.opacity = v / 20; }); put(c, 'bsa', Math.round(clamp(B.subA || 0, 0, 1) * 10), (v) => { this.bigS.style.opacity = v / 10; }); }
    // K.O.: dải điện ảnh trên/dưới + chớp trắng
    const ko = o.ko != null ? o.ko : -1; put(c, 'ko', ko >= 0 && ko < 2.4, (v) => this.lbx.classList.toggle('on', v)); put(c, 'kf', ko >= 0 && ko < 0.12, (v) => this.fl.classList.toggle('on', v));
    put(c, 'fps', o.fps != null ? String(o.fps) : '', (v) => { this.fps.textContent = v; this.fps.hidden = !v; });
  }
};
export default HUD;
