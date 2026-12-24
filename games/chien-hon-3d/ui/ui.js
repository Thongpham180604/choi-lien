// Giao diện HTML phủ trên cảnh 3D: menu, HUD, tạm dừng, cài đặt, kết quả.
import { SKILL } from '../../chien-hon/data.js';
import { iconOfSkill, svgIcon } from '../../chien-hon/icons.js';
import { CLASSES, CLASS, LEVELS } from '../core/roster.js';
import { QUALITY } from '../render3d/stage.js';
import { LOOKS } from '../render3d/looks.js';
import { STAR } from './star.js';

const $ = (s, r = document) => r.querySelector(s), esc = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c])), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const KEY = 'chien-hon-3d';
export const SET = Object.assign({ cls: 'kiem', foe: 'thuong', lv: 1, look: 'vohiep', q: 'auto', fps: false, blood: true, shake: true, flash: true, sfx: 0.8, mus: 0.45, seen: false, numbers: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SET)); } catch (e) { /* chế độ riêng tư: bỏ qua */ } };
const seg = (k, opts, cur) => `<div class="seg" data-seg="${k}">${opts.map(([v, n]) => `<button data-v="${v}" aria-pressed="${String(v) === String(cur)}">${n}</button>`).join('')}</div>`;

export class UI {
  constructor(api) {
    this.api = api; this.root = $('#ui'); this.hud = $('#hud'); this.pads = $('#pad'); this.tz = $('#tz'); this.ban = $('#banner'); this.P = [$('.p1'), $('.p2')].map((r) => ({ r, hp: $('.hp', r), hu: $('.hp u', r), hs: $('.hp s', r), st: $('.st', r), su: $('.st u', r), ss: $('.st s', r), gd: $('.gd', r), gu: $('.gd u', r), lag: 1, sl: 1, c: {} })); this.clk = $('.clock'); this.near = $('.near'); this.nu = $('.near u'); this.ki = $('.ki u'); this.rg = $('.rg'); this.ru = $('.rg u'); this.fps = $('#fps'); this.cb = [$('.combo.l'), $('.combo.r')]; this.cN = [0, 0];
    const pp = $('#pops'); this.pool = Array.from({ length: 16 }, () => { const s = document.createElement('span'); pp.appendChild(s); return { s, t: 9, life: 1 }; }); this.pi = 0;
    this.root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; this.api.sfx('ui'); const sg = b.closest('[data-seg]'); if (sg) { this.pick(sg.dataset.seg, b.dataset.v, sg); return; } if (b.classList.contains('sw')) { const k = b.dataset.t; SET[k] = !SET[k]; b.setAttribute('aria-checked', SET[k]); save(); this.api.apply(k); return; } const a = b.dataset.a; if (a) this.api.act(a); });
    this.root.addEventListener('input', (e) => { const k = e.target.dataset.r; if (k) { SET[k] = +e.target.value; save(); this.api.apply(k); } }); $('#bPause').addEventListener('click', () => this.api.act('pause'));
  }
  pick(k, v, el) { SET[k] = k === 'lv' ? +v : v; for (const b of el.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === String(v)); save(); if (k === 'cls') $('.tip', this.root).innerHTML = this.tip(); this.api.apply(k); }
  tip() { const c = CLASS[SET.cls]; return `<b>${c.title}.</b> ${c.trait}. ${c.tip}`; }
  screen(html, cls) { this.root.innerHTML = html ? `<div class="scr ${cls}">${html}</div>` : ''; const f = this.root.querySelector('.go, .box button'); if (f && !document.body.classList.contains('touch')) f.focus({ preventScroll: true }); }
  home() {
    this.show(false); const cl = (k, cur) => `<div class="cls" data-seg="${k}">${CLASSES.map((c) => `<button data-v="${c.id}" aria-pressed="${c.id === cur}"><b>${c.name}</b><small>${c.trait}</small></button>`).join('')}</div>`;
    this.screen(`<header><div class="mark">${STAR}</div><div><h1>Chiến Hồn</h1><p>Đền Hoàng Hôn · bản 3D chơi thử</p></div></header>
<div class="pick"><div class="row"><span>Môn phái của bạn</span>${cl('cls', SET.cls)}</div><p class="tip">${this.tip()}</p><div class="row foe"><span>Đối thủ</span>${cl('foe', SET.foe)}</div>
<div class="row"><span>Độ khó</span>${seg('lv', [[-1, 'Mộc nhân'], ...LEVELS.map((l, i) => [i, l.name])], SET.lv)}</div><div class="row"><span>Phong cách hình ảnh</span>${seg('look', Object.values(LOOKS).map((l) => [l.id, l.name]), SET.look)}</div></div>
<div class="cta"><button class="go" data-a="fight">Vào trận</button><button class="gh" data-a="how">Cách chơi</button><button class="gh" data-a="set">Cài đặt</button></div>`, 'home');
  }
  how(back) {
    const K = [['Di chuyển', 'A D'], ['Nhảy', 'W'], ['Đỡ, gạt đòn', 'S'], ['Ngồi', 'Z'], ['Đánh', 'J', 'chuột trái'], ['Đá', 'H', 'C'], ['Đòn nặng, giữ để tụ lực', 'K', 'chuột phải'], ['Né, lăn', 'L', 'Shift'], ['Lách ngang', 'X'], ['Lách vào / ra', 'Shift+W', 'Shift+S'], ['Tuyệt chiêu', 'Q', 'E', 'R', 'F'], ['Nộ hồn', 'V'], ['Tạm dừng', 'Esc']];
    this.screen(`<div class="box"><h2>Cách chơi</h2><ul class="how"><li><b>Thể lực</b> là thanh xanh dưới máu. Đánh, đá, né, lách và đỡ đều tốn. Cạn là <b>hụt hơi</b>: không ra đòn được và ăn đau hơn. Ngừng tay nửa giây để hồi.</li><li><b>Lách ngang</b> tránh được đòn thẳng và đạn, nhưng dính đòn quét. Lách trúng nhịp được hoàn thể lực.</li><li><b>Gạt đòn</b>: đỡ ngay trước lúc bị đánh trúng, đối thủ choáng 0,7 giây.</li><li>Đang vung đòn nặng mà bấm đỡ là <b>nhử đòn</b>.</li></ul>${document.body.classList.contains('touch') ? '<p>Kéo nửa màn hình bên trái để di chuyển, kéo lên để nhảy, kéo xuống để ngồi. Các nút ở bên phải.</p>' : `<div class="keys">${K.map(([n, ...k]) => `<div>${n}<span>${k.map((x) => x.split(' ').map((y) => `<kbd>${y}</kbd>`).join(' ')).join(' ')}</span></div>`).join('')}</div>`}<div class="cta"><button class="go" data-a="${back}">Đã rõ</button></div></div>`, 'pan');
  }
  settings(back) {
    const sw = (k, n, d) => `<div class="opt"><div>${n}${d ? `<small>${d}</small>` : ''}</div><button class="sw" role="switch" aria-label="${n}" aria-checked="${!!SET[k]}" data-t="${k}"></button></div>`, r = (k, n) => `<div class="opt"><div>${n}</div><input type="range" min="0" max="1" step="0.05" value="${SET[k]}" data-r="${k}" aria-label="${n}"></div>`;
    this.screen(`<div class="box"><h2>Cài đặt</h2><div class="opt"><div>Chất lượng hình<small>Tự động: máy yếu thì tự giảm để giữ mượt</small></div>${seg('q', [['auto', 'Tự động'], ...Object.entries(QUALITY).map(([k, q]) => [k, q.name])], SET.q)}</div><div class="opt"><div>Phong cách hình ảnh</div>${seg('look', Object.values(LOOKS).map((l) => [l.id, l.name]), SET.look)}</div>${r('sfx', 'Âm lượng đòn đánh')}${r('mus', 'Âm lượng nhạc')}${sw('blood', 'Vệt máu', 'Kiểu nhẹ, cách điệu')}${sw('numbers', 'Số sát thương')}${sw('shake', 'Rung màn hình')}${sw('flash', 'Chớp sáng', 'Tắt nếu bạn nhạy với ánh sáng nhấp nháy')}${sw('fps', 'Hiện số khung hình')}<div class="cta"><button class="go" data-a="${back}">Xong</button></div></div>`, 'pan');
  }
  pause() { this.screen('<div class="box"><h2>Tạm dừng</h2><div class="cta"><button class="go" data-a="resume">Đánh tiếp</button><button class="gh" data-a="how2">Cách chơi</button><button class="gh" data-a="set2">Cài đặt</button><button class="gh" data-a="again">Đấu lại</button><button class="gh" data-a="home">Về màn chọn</button></div></div>', 'pan'); }
  result(win, S) {
    this.show(false); const it = [[S.dealt, 'sát thương gây ra'], [S.combo, 'liên đòn dài nhất'], [S.parry, 'lần gạt đòn'], [S.evade, 'lần lách trúng nhịp'], [S.tired, 'lần hụt hơi']]; this.screen(`<h2>${win ? 'Toàn thắng' : 'Bại trận'}</h2><p>${win ? (S.tired ? 'Giữ sức tốt hơn nữa là bất bại.' : 'Không một lần hụt hơi. Đẹp!') : S.tired > 2 ? 'Bạn hụt hơi nhiều. Đánh hai ba nhát rồi ngừng tay nửa giây.' : 'Đợi đối thủ vung hụt rồi hãy đánh trả.'}</p><div class="sts">${it.map(([v, n]) => `<div><b>${Math.round(v)}</b><span>${n}</span></div>`).join('')}</div><div class="cta"><button class="go" data-a="again">Đấu lại</button><button class="gh" data-a="home">Đổi môn phái</button></div>`, 'res');
  }
  show(on) { this.hud.hidden = !on; const t = on && document.body.classList.contains('touch'); this.pads.hidden = this.tz.hidden = !t; }
  begin(a, b, names) {
    this.screen(''); this.show(true); [a, b].forEach((f, i) => { const p = this.P[i]; $('.nm b', p.r).textContent = names[i][0]; $('.nm i', p.r).textContent = names[i][1]; p.lag = p.sl = 1; p.c = {}; }); this.sk = a.skills.map((id, i) => { const s = SKILL[id], h = svgIcon(iconOfSkill(s)); const t = $(`.k.s${i}`); t.innerHTML = h; t.style.setProperty('--c', s.c); t.setAttribute('aria-label', s.vi); return { id, s, h, t, was: 0 }; });
    $('.skills').innerHTML = this.sk.map((k, i) => `<div class="sk" title="${esc(k.s.vi)}" style="--c:${k.s.c}">${k.h}<b></b><kbd>${'QERF'[i]}</kbd></div>`).join(''); this.sk.forEach((k, i) => { k.e = $('.skills').children[i]; k.b = $('b', k.e); });
  }
  faces(i, src) { const c = $('.face', this.P[i].r), g = c.getContext('2d'); g.clearRect(0, 0, 132, 132); if (src) g.drawImage(src, 0, 0, 132, 132); }
  pips(w) { document.querySelectorAll('.pips .a').forEach((e, i) => e.classList.toggle('on', i < w[0])); document.querySelectorAll('.pips .b').forEach((e, i) => e.classList.toggle('on', i < w[1])); }
  banner(t, sub, dur = 1.1) { const b = this.ban; b.classList.remove('run'); b.innerHTML = `<div>${t}${sub ? `<small>${sub}</small>` : ''}</div>`; void b.offsetWidth; b.style.setProperty('--t', dur + 's'); b.classList.add('run'); }
  // chỉ ghi vào DOM khi giá trị đổi → không gây tính lại bố cục mỗi khung hình
  put(o, k, v, fn) { if (o[k] !== v) { o[k] = v; fn(v); } }
  tick(dt, F, time, scr) {
    for (let i = 0; i < 2; i++) { const f = F[i], p = this.P[i], c = p.c, h = clamp(f.hp / f.maxHp, 0, 1), s = clamp(f.st3 / 100, 0, 1), g = clamp(f.guard / 100, 0, 1); if (f.st !== 'hit' || f.combo < 2) p.lag += (h - p.lag) * Math.min(1, dt * 5); if (p.lag < h) p.lag = h; if (f.stWait <= 0 || s > p.sl) p.sl += (s - p.sl) * Math.min(1, dt * 7);
      this.put(c, 'h', Math.round(h * 400), (v) => { p.hu.style.transform = `scaleX(${v / 400})`; p.hp.classList.toggle('low', v < 100 && v > 0); p.hp.setAttribute('aria-valuenow', v >> 2); }); this.put(c, 'l', Math.round(p.lag * 400), (v) => { p.hs.style.transform = `scaleX(${v / 400})`; }); this.put(c, 's', Math.round(s * 200), (v) => { p.su.style.transform = `scaleX(${v / 200})`; }); this.put(c, 'sl', Math.round(p.sl * 200), (v) => { p.ss.style.transform = `scaleX(${v / 200})`; }); this.put(c, 't', !!f.tired, (v) => p.st.classList.toggle('tired', v)); this.put(c, 'gp', f.gasp > 0, (v) => p.st.classList.toggle('gasp', v)); this.put(c, 'g', Math.round(g * 100), (v) => { p.gu.style.transform = `scaleX(${v / 100})`; p.gd.classList.toggle('on', v < 97); });
      const n = F[1 - i].combo || 0, hit = F[1 - i].st === 'hit' || F[1 - i].st === 'down', C = this.cb[i]; if (n >= 2 && hit && n !== this.cN[i]) { this.cN[i] = n; C.firstChild.textContent = n; C.classList.add('on'); C.classList.remove('hit'); void C.offsetWidth; C.classList.add('hit'); C._t = 1.1; } else if (C._t > 0) { C._t -= dt; if (C._t <= 0) { C.classList.remove('on'); this.cN[i] = 0; } } }
    const f = F[0], c = this.c0 || (this.c0 = {}); this.put(c, 'k', Math.round(f.en), (v) => { this.ki.style.transform = `scaleX(${v / 100})`; }); this.put(c, 'r', Math.round(f.rage), (v) => { this.ru.style.transform = `scaleX(${v / 100})`; this.rg.classList.toggle('full', v >= 100); $('.k.rage').classList.toggle('full', v >= 100); });
    for (const k of this.sk) { const cd = Math.max(0, f.cd[k.id] || 0), u = k.s.cd ? clamp(cd / k.s.cd, 0, 1) : 0, el = k.e; this.put(k, 'u', Math.round(u * 40), (v) => { el.style.setProperty('--cd', v / 40); k.t.style.setProperty('--cd', v / 40); }); this.put(k, 'n', cd > 0.05 ? Math.ceil(cd) : '', (v) => { k.b.textContent = v; if (v === '') { el.classList.remove('rdy'); void el.offsetWidth; el.classList.add('rdy'); } }); this.put(k, 'p', f.en < k.s.cost, (v) => { el.classList.toggle('poor', v); k.t.classList.toggle('poor', v); }); }
    this.put(c, 'cl', Math.ceil(time), (v) => { this.clk.textContent = v > 900 ? '∞' : Math.max(0, v); this.clk.classList.toggle('end', v <= 10); });
    const nr = f.st3 < 45 && !f.dead; this.put(c, 'nr', nr, (v) => this.near.classList.toggle('on', v)); if (nr && scr) { this.near.style.transform = `translate(${scr.x | 0}px,${scr.y | 0}px)`; this.put(c, 'nv', Math.round(clamp(f.st3, 0, 100)), (v) => { this.nu.style.transform = `scaleX(${v / 100})`; }); this.put(c, 'nb', f.tired, (v) => this.near.classList.toggle('bad', !!v)); }
    for (const p of this.pool) if (p.t < p.life) { p.t += dt; const u = Math.min(1, p.t / p.life), e = 1 - (1 - u) * (1 - u); p.s.style.transform = `translate(${p.x + p.dx * e}px,${p.y - p.up * e}px) translate(-50%,-50%) scale(${u < 0.12 ? 1.5 - u * 4.1 : 1})`; p.s.style.opacity = u > 0.65 ? (1 - u) / 0.35 : 1; }
  }
  pop(x, y, t, cls, c, life = 0.75) { const p = this.pool[this.pi = (this.pi + 1) % this.pool.length]; p.s.textContent = t; p.s.className = cls || ''; p.s.style.color = c || ''; p.x = x; p.y = y; p.t = 0; p.life = life; p.up = cls === 'txt' ? 26 : 46; p.dx = cls === 'txt' ? 0 : (Math.random() - 0.5) * 50; }
}
