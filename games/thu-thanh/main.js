// Thủ Thành Bông – thủ thành: 11 loại tháp (3 cấp + 2 nhánh), anh hùng, 18+ loại quái, 8 bản đồ × 3 độ khó + Vô tận, cây nâng cấp.
// Mô-đun: data (số liệu) · waves (đợt) · sim (mô phỏng) · meta (tiến trình) · art/terrain/render/fx (đồ họa) · ui (menu) · main (ghép nối).
import { TOWERS, ENEMIES, MAPS, CAMPAIGN, DIFFS, HEROES, POWERS, TARGETS, DMG, MW, MH } from './data.js';
import { Game, towerStats, TIERK, branchOf } from './sim.js';
import * as M from './meta.js';
import { Renderer } from './render.js';
import { FX } from './fx.js';
import { Menu, tIcon, eIcon, hIcon, pIcon, COIN, HEART, SKULL } from './ui.js';

const Hub = window.Hub, T = (vi, en) => Hub.t(vi, en), L2 = (o) => T(o.vi, o.en), D2 = (a) => T(a[0], a[1]);
const $ = (id) => document.getElementById(id);
const app = $('app'), cv = $('cv'), hudEl = $('hud'), barEl = $('bar'), dockEl = $('dock'), tipEl = $('tip'), bossEl = $('boss'), menuEl = $('menu'), probe = $('probe');
const R = new Renderer(cv, $('bg')), F = new FX();
let save = M.load((k, d) => Hub.get(k, d));
const persist = () => Hub.set('save2', save);
let g = null, cfg = { map: CAMPAIGN[Math.min(M.reach(save), CAMPAIGN.length - 1)], diff: 1, endless: false }, speed = 1, mode = 'menu', lay = null, ended = false;
const ui = { tile: null, tower: null, hero: false, preview: null, grid: false, rally: false, aim: null, aimR: 1, armed: null, flags: [], game: null, reduced: !!Hub.reducedMotion };
let sel = null; // { type: 'tile'|'tower'|'hero', ... }

// ---------- âm thanh (giới hạn tần suất) ----------
const sndT = {};
function snd(n) {
  const now = performance.now(), gap = { die: 70, boom: 140, bigboom: 260, clang: 120, zap: 90, flame: 160, ice: 100, splat: 100, pop: 60, snipe: 120 }[n] || 50;
  if (now - (sndT[n] || 0) < gap) return; sndT[n] = now; const S = Hub.sound, r = Math.random();
  switch (n) {
    case 'die': S.tone(480 + r * 260, 0.06, 'triangle', 0.05); break;
    case 'boom': S.tone(110 + r * 30, 0.16, 'sawtooth', 0.07); break;
    case 'bigboom': case 'bossdie': case 'thunder': S.play('boom'); break;
    case 'pop': S.tone(260, 0.05, 'square', 0.035); break;
    case 'ice': S.tone(1500 + r * 300, 0.07, 'sine', 0.05); break;
    case 'splat': S.tone(180, 0.08, 'triangle', 0.06); break;
    case 'zap': S.tone(900 + r * 300, 0.05, 'sawtooth', 0.035); break;
    case 'snipe': S.tone(1700, 0.04, 'square', 0.05); break;
    case 'flame': S.tone(140 + r * 40, 0.09, 'sawtooth', 0.025); break;
    case 'banish': S.tone(700, 0.22, 'sine', 0.08); break;
    case 'leak': S.play('error'); Hub.vibrate(30); break;
    case 'build': S.play('flag'); break;
    case 'upgrade': S.play('bonus'); break;
    case 'sell': S.play('move'); break;
    case 'clang': S.tone(1100 + r * 300, 0.035, 'square', 0.025); break;
    case 'whirl': S.tone(380, 0.2, 'sawtooth', 0.06); break;
    case 'horn': S.tone(330, 0.3, 'triangle', 0.1); break;
    case 'wave': S.play('flag'); break;
    case 'bosswave': S.tone(98, 0.7, 'sawtooth', 0.12); break;
  }
}

// ---------- bố cục: hàng (dọc) hay cột (ngang), bản đồ hoán vị khi màn dựng đứng ----------
function safe() { const cs = getComputedStyle(probe), hs = Hub.safe || {}; const p = (v) => parseFloat(v) || 0; return { t: Math.max(p(cs.paddingTop), hs.t || 0), r: Math.max(p(cs.paddingRight), hs.r || 0), b: Math.max(p(cs.paddingBottom), hs.b || 0), l: Math.max(p(cs.paddingLeft), hs.l || 0) }; }
const ctlK = () => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')); return v >= 0.6 && v <= 1.6 ? v : 1; };
function computeLayout() {
  const W = app.clientWidth, H = app.clientHeight, sa = safe(), k = ctlK(), big = Math.max(0.9, Math.min(1.3, Math.min(W, H) / 640)), ab = Math.round(Math.max(44, Math.min(80, 54 * k * big)));
  const fit = (w, h) => { const a = Math.min(w / MW, h / MH), b = Math.min(w / MH, h / MW); return a >= b ? { s: a, tr: false } : { s: b, tr: true }; };
  const topH = Math.round(44 * k) + 10, botH = ab + 12;
  const rx0 = sa.l + 4, rx1 = W - sa.r - 4, ry0 = sa.t + topH, ry1 = H - sa.b - botH;
  const A = fit(rx1 - rx0, ry1 - ry0);
  const lw = Math.round(96 * k) + 8, rw = Math.max(ab, Math.round(92 * k)) + 10;
  const cx0 = sa.l + lw, cx1 = W - sa.r - rw, cy0 = sa.t + 4, cy1 = H - sa.b - 4;
  const B = fit(cx1 - cx0, cy1 - cy0);
  const cols = B.s > A.s * 1.04;
  const F0 = cols ? B : A, x0 = cols ? cx0 : rx0, x1 = cols ? cx1 : rx1, y0 = cols ? cy0 : ry0, y1 = cols ? cy1 : ry1;
  const mw = (F0.tr ? MH : MW) * F0.s, mh = (F0.tr ? MW : MH) * F0.s;
  return { W, H, sa, k, ab, cols, tr: F0.tr, s: F0.s, ox: x0 + (x1 - x0 - mw) / 2, oy: y0 + (y1 - y0 - mh) / 2, mw, mh, topH, botH, lw, rw, dpr: Math.min(2, devicePixelRatio || 1) };
}
function applyLayout() {
  lay = computeLayout(); const L = lay;
  R.setView({ tr: L.tr, s: L.s, ox: L.ox, oy: L.oy, W: L.W, H: L.H, dpr: L.dpr }, g ? g.mapIdx : cfg.map);
  app.style.setProperty('--ab', L.ab + 'px');
  const st = (el, o) => { for (const k of ['left', 'right', 'top', 'bottom', 'width', 'height']) el.style[k] = o[k] == null ? '' : typeof o[k] === 'number' ? o[k] + 'px' : o[k]; };
  hudEl.classList.toggle('col', L.cols); barEl.classList.toggle('col', L.cols);
  if (L.cols) {
    st(hudEl, { left: L.sa.l + 4, top: L.sa.t + 60, width: L.lw - 10 });
    st(barEl, { right: L.sa.r + 4, top: L.sa.t + 4, bottom: L.sa.b + 4, width: L.rw - 8 }); barEl.style.justifyContent = 'center';
    st(bossEl, { bottom: L.sa.b + 8 }); st(tipEl, { top: L.sa.t + 8 });
  } else {
    st(hudEl, { left: L.sa.l + 58, right: L.sa.r + 6, top: L.sa.t + 6, height: L.topH - 10 });
    st(barEl, { left: L.sa.l + 6, right: L.sa.r + 6, bottom: L.sa.b + 6, height: L.ab }); barEl.style.justifyContent = '';
    st(bossEl, { top: L.sa.t + L.topH + 4 }); st(tipEl, { bottom: L.sa.b + L.ab + 18 });
  }
  if (sel) placeDock();
}
let rq = 0; const relayout = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; applyLayout(); }); };
addEventListener('resize', relayout); addEventListener('orientationchange', () => setTimeout(relayout, 250)); Hub.on && Hub.on('safearea', relayout);
if (window.ResizeObserver) new ResizeObserver(relayout).observe(app);

// ---------- HUD ----------
function buildHud() {
  hudEl.innerHTML = '<div class="stat pnl" id="sGold"><i>' + COIN + '</i><span></span></div><div class="stat pnl" id="sLife"><i>' + HEART + '</i><span></span></div><div class="stat pnl" id="sWave"><i>' + SKULL + '</i><span></span></div><button class="btn speed" id="bSpeed" aria-label="' + T('Tốc độ', 'Speed') + '">▶ ×1</button>';
  const H = g.hero ? g.hero.H : null;
  const ab = (id, img, lbl, key) => '<button class="ab" id="' + id + '" aria-label="' + lbl + '" title="' + lbl + (key ? ' (' + key + ')' : '') + '"><img alt="" src="' + img + '"><span class="cd"></span>' + (key ? '<span class="key">' + key + '</span>' : '') + (id === 'aHero' ? '<span class="hp"><b></b></span>' : '') + '</button>';
  const call = '<button class="btn gold call" id="bCall"><span class="t"><span id="cT"></span><small id="cS"></small></span><span class="pv" id="cP"></span></button>';
  const abs = (H ? ab('aHero', hIcon(H.id), T('Anh hùng', 'Hero'), 'H') + ab('aSkill', pIcon(H.sk.id), L2(H.sk), 'Q') : '') + ab('aMeteor', pIcon('meteor'), T('Thiên thạch', 'Meteor'), 'W') + ab('aReinf', pIcon('reinf'), T('Viện binh', 'Militia'), 'E');
  barEl.innerHTML = lay && lay.cols ? call + abs : abs + call;
  hud.cache = {};
  $('bSpeed').onclick = () => cycleSpeed(); $('bCall').onclick = () => callWave();
  for (const [id, k] of [['aMeteor', 'meteor'], ['aReinf', 'reinf'], ['aSkill', 'skill']]) { const b = $(id); if (b) b.onclick = () => arm(k); }
  const h = $('aHero'); if (h) h.onclick = () => { if (sel && sel.type === 'hero') select(null); else if (g.hero && !g.hero.dead) select({ type: 'hero' }); else tip(T('Anh hùng đang hồi sinh…', 'Hero is reviving…')); };
}
function hud() {
  const c = hud.cache, set = (id, v, f) => { if (c[id] !== v) { c[id] = v; f(v); } };
  set('gold', g.gold, (v) => { $('sGold').lastChild.textContent = v; });
  set('life', g.lives, (v) => { const e = $('sLife'); e.lastChild.textContent = v; e.classList.toggle('low', v <= Math.max(3, g.maxLives * 0.25)); });
  set('wave', g.wave, (v) => { $('sWave').lastChild.textContent = (g.endless ? v : v + '/' + g.N); });
  set('speed', speed, (v) => { $('bSpeed').textContent = '▶ ×' + v; });
  // nút gọi đợt + xem trước
  const can = g.canCall(), key = can + '|' + g.wave + '|' + (g.next > 0 ? Math.ceil(g.next) : -1);
  set('call', key, () => {
    const b = $('bCall'); b.disabled = !can; b.classList.toggle('off', !can);
    $('cT').textContent = g.wave === 0 ? '▶ ' + T('Bắt đầu', 'Start') : can ? '⏩ ' + T('Đợt ', 'Wave ') + (g.wave + 1) : (g.wave >= g.N ? T('Đợt cuối!', 'Final wave!') : T('Đợt ', 'Wave ') + g.wave);
    const bonus = g.wave > 0 && g.next > 0 ? Math.round(g.next * (1.2 + g.wave * 0.12) * g.D.bonus) : 0;
    $('cS').textContent = can ? (bonus ? '+' + bonus + '💰 · ' + Math.ceil(g.next) + 's' : T('Gọi quái', 'Send foes')) : T('Đang tới…', 'Incoming…');
    const room = lay.cols ? 4 : Math.max(0, Math.floor(($('bCall').parentNode.clientWidth - 4 * (lay.ab + 6) - 130) / (26 * lay.k))), pv = can ? g.nextPreview() : []; $('cP').innerHTML = pv.slice(0, Math.min(3, room)).map(([e, n]) => '<span><img alt="" src="' + eIcon(e) + '"><em>' + n + '</em></span>').join('');
  });
  // kỹ năng
  const cdv = (id, k) => { const b = $(id); if (!b) return; const p = g.pw[k], v = p.cd > 0 ? Math.ceil(p.cd / p.max * 100) : 0; set(id, v + (ui.armed === k ? 'a' : ''), () => { b.style.setProperty('--p', v); b.classList.toggle('ready', v === 0 && g.ready(k)); b.classList.toggle('armed', ui.armed === k); }); };
  cdv('aMeteor', 'meteor'); cdv('aReinf', 'reinf'); if (g.hero) { cdv('aSkill', 'skill'); const h = g.hero, hb = $('aHero'); set('hero', h.dead ? 'd' + Math.ceil(h.respT) : Math.round(h.hp / h.max * 20) + (sel && sel.type === 'hero' ? 's' : ''), () => { hb.style.setProperty('--h', h.dead ? 0 : h.hp / h.max); hb.style.setProperty('--p', h.dead ? 100 : 0); hb.classList.toggle('armed', !!(sel && sel.type === 'hero')); }); }
  // thanh máu trùm
  let boss = null; for (const f of g.foes) if (f.boss && f.D.boss) { boss = f; break; }
  set('boss', boss ? boss.uid + ':' + Math.ceil(boss.hp / boss.max * 100) : 0, () => { bossEl.hidden = !boss; if (boss) bossEl.innerHTML = '👑 ' + L2(boss.D) + '<div class="b"><i style="--h:' + Math.max(0, boss.hp / boss.max) + '"></i></div>'; });
}
let tipT = 0;
function tip(s, ms = 1800) { tipEl.textContent = s; tipEl.hidden = false; tipT = ms / 1000; }

// ---------- chọn & bảng điều khiển ----------
function select(s) {
  sel = s; ui.tile = ui.tower = null; ui.hero = false; ui.preview = null; ui.grid = false; ui.rally = false; ui.nextRng = 0;
  if (s && s.type === 'tile') { ui.tile = [s.x, s.y]; ui.grid = true; }
  if (s && s.type === 'tower') ui.tower = s.t;
  if (s && s.type === 'hero') ui.hero = true;
  if (s) { disarm(); tipEl.hidden = true; tipT = 0; renderDock(); placeDock(); dockEl.hidden = false; } else { dockEl.hidden = true; dockEl.innerHTML = ''; }
  dock.key = '';
}
function placeDock() {
  if (!sel || !lay) return; const L = lay;
  let wx, wy; if (sel.type === 'tile') { wx = sel.x + 0.5; wy = sel.y + 0.5; } else if (sel.type === 'tower') { wx = sel.t.x; wy = sel.t.y; } else if (g.hero) { wx = g.hero.x; wy = g.hero.y; } else { wx = MW / 2; wy = MH / 2; }
  const px = R.X(wx, wy), py = R.Y(wx, wy), st = dockEl.style; st.left = st.right = st.top = st.bottom = st.width = st.maxHeight = '';
  if (L.cols) {
    const w = Math.min(Math.round(330 * L.k), L.W * 0.48), onRight = px < L.W * 0.55;
    st.width = w + 'px'; st.top = (L.sa.t + 6) + 'px'; st.maxHeight = (L.H - L.sa.t - L.sa.b - 12) + 'px';
    if (onRight) st.right = (L.sa.r + 6) + 'px'; else st.left = (L.sa.l + 6) + 'px';
  } else {
    const w = Math.min(L.W - L.sa.l - L.sa.r - 12, Math.round(560 * L.k)); st.width = w + 'px'; st.left = ((L.W - w) / 2) + 'px';
    const mid = L.oy + L.mh / 2, low = py > mid;
    if (low) { st.top = (L.sa.t + L.topH - 4) + 'px'; st.maxHeight = Math.max(160, py - L.s * 0.9 - (L.sa.t + L.topH)) + 'px'; }
    else { st.bottom = (L.sa.b + 6) + 'px'; st.maxHeight = Math.max(160, L.H - L.sa.b - (py + L.s * 0.9)) + 'px'; }
  }
}
const fmt = (v) => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
function statLine(t, s, lv) {
  const D = TOWERS[t.k], k = TIERK[lv - 1] * save_mods().dmg[D.id], a = [];
  if (D.support) { a.push(T('Tăng sát thương ', 'Damage +') + '<b>' + Math.round(s.bDmg * 100) + '%</b>', T('Tầm ', 'Range +') + '<b>' + Math.round(s.bRng * 100) + '%</b>'); if (s.bSpd) a.push(T('Tốc bắn ', 'Speed +') + '<b>' + Math.round(s.bSpd * 100) + '%</b>'); if (s.bGold) a.push(T('Vàng ', 'Gold +') + '<b>' + Math.round(s.bGold * 100) + '%</b>'); if (s.income) a.push(T('Thu nhập ', 'Income ') + '<b>' + s.income + '/' + T('đợt', 'wave') + '</b>'); return a; }
  if (D.units) { a.push(T('Lính ', 'Soldiers ') + '<b>' + s.n + '</b>', T('Máu ', 'HP ') + '<b>' + Math.round(s.hp * save_mods().soldierHp) + '</b>', T('Đánh ', 'Hit ') + '<b>' + s.dmg + '</b>', T('Giáp ', 'Armor ') + '<b>' + Math.round(s.armor * 100) + '%</b>'); if (s.heal) a.push(T('Hồi ', 'Heal ') + '<b>' + s.heal + '/s</b>'); return a; }
  const dps = s.rate ? (s.dmg * k) / s.rate : 0;
  a.push(T('Sát thương ', 'Damage ') + '<b>' + fmt(s.dmg * k) + '</b>', T('DPS ', 'DPS ') + '<b>' + fmt(dps * (s.multi || 1)) + '</b>', T('Tầm ', 'Range ') + '<b>' + s.rng + '</b>', '<span class="res">' + D2(DMG[s.dt || D.dt]) + '</span>');
  if (s.splash) a.push(T('Nổ lan ', 'Splash ') + '<b>' + s.splash + '</b>'); if (s.slow) a.push(T('Làm chậm ', 'Slow ') + '<b>' + Math.round(s.slow * 100) + '%</b>'); if (s.chain) a.push(T('Nảy ', 'Chains ') + '<b>' + s.chain + '</b>');
  if (s.burn) a.push(T('Đốt ', 'Burn ') + '<b>' + s.burn + '/s</b>'); if (s.dot) a.push(T('Độc ', 'Poison ') + '<b>' + s.dot + '/s</b>'); if (s.shred) a.push(T('Ăn mòn ', 'Shred ') + '<b>' + Math.round(s.shred * 100) + '%</b>');
  if (s.stun) a.push(T('Choáng ', 'Stun ') + '<b>' + s.stun + 's</b>'); if (s.freeze) a.push(T('Đóng băng ', 'Freeze ') + '<b>' + Math.round(s.freeze * 100) + '%</b>'); if (s.crit) a.push(T('Chí mạng ', 'Crit ') + '<b>' + Math.round(s.crit * 100) + '%</b>');
  if (s.multi) a.push(T('Số tên ', 'Arrows ') + '<b>' + s.multi + '</b>'); if (s.pierce) a.push(T('Xuyên giáp ', 'Pierce ') + '<b>' + Math.round(s.pierce * 100) + '%</b>'); if (s.banish) a.push(T('Xóa sổ ', 'Banish ') + '<b>' + Math.round(s.banish * 100) + '%</b>'); if (s.exec) a.push(T('Hạ gục ', 'Execute ') + '<b>' + Math.round(s.exec * 100) + '%</b>');
  if (s.bomblets) a.push(T('Bom con ', 'Bomblets ') + '<b>' + s.bomblets + '</b>'); if (s.pool) a.push(T('Vũng độc ', 'Pool ') + '<b>' + s.pool + '/s</b>'); if (s.fire) a.push(T('Biển lửa ', 'Fire ') + '<b>' + s.fire + '/s</b>'); if (s.min) a.push(T('Tầm tối thiểu ', 'Min range ') + '<b>' + s.min + '</b>');
  if (!(s.air ?? D.air)) a.push('<span class="res w">' + T('Không bắn quái bay', 'No flyers') + '</span>');
  return a;
}
let modsCache = null; const save_mods = () => modsCache || (modsCache = M.mods(save));
const lvPips = (t) => '<span class="lvl">' + [1, 2, 3].map((i) => '<i class="' + (t.lv >= i ? 'on' : '') + '"></i>').join('') + [4, 5].map((i) => '<i class="d' + (t.lv >= i ? ' on' : '') + '"></i>').join('') + '</span>';
function renderDock() {
  if (!sel) return; const sc = dockEl.scrollTop; let h = '';
  const close = '<button class="x" data-a="close" aria-label="' + T('Đóng', 'Close') + '">✕</button>';
  if (sel.type === 'tile') {
    const open = TOWERS.map((t, i) => i).filter((i) => M.towerOpen(save, i));
    const nLock = TOWERS.length - open.length;
    h = '<h3>🔨 ' + T('Xây tháp', 'Build') + close + '</h3><div class="cards">' + TOWERS.map((t, i) => { const lock = !M.towerOpen(save, i), c = g.cost(i), n = open.indexOf(i); if (lock) return '';
      return '<button class="card' + (lock ? ' lock' : g.gold < c ? ' no' : '') + (ui.preview === i ? ' on' : '') + '" data-k="' + i + '" aria-label="' + L2(t) + '">' + (n >= 0 && n < 11 ? '<span class="k">' + '1234567890-'[n] + '</span>' : '') + '<img alt="" src="' + tIcon(i, 1) + '"><span>' + L2(t).replace(/^Tháp /, '') + '</span>' + (lock ? '<span>🔒</span>' : '<span class="c">' + c + '💰</span>') + '</button>'; }).join('') + '</div>' + (nLock ? '<div class="sub">🔒 ' + T('Còn ' + nLock + ' loại tháp mở dần khi thắng các bản đồ tiếp theo.', nLock + ' more towers unlock as you win maps.') + '</div>' : '');
    if (ui.preview != null) { const t = TOWERS[ui.preview], c = g.cost(ui.preview); h += '<div class="info"><img alt="" src="' + tIcon(ui.preview, 1) + '"><div><b>' + L2(t) + '</b><br>' + D2(t.d) + '</div></div><div class="stats">' + statLine({ k: ui.preview, lv: 1 }, { dt: t.dt, air: t.air, ...t.lv[0] }, 1).join(' · ') + '</div><button class="btn sticky ' + (g.gold >= c ? 'green' : 'off') + '" data-a="build" ' + (g.gold >= c ? '' : 'disabled') + '>✔ ' + T('Xây', 'Build') + ' ' + c + '💰</button>'; }
    else h += '<div class="sub">' + T('Chạm một tháp để xem, chạm lần nữa (hoặc ✔) để xây.', 'Tap a tower to preview, tap again (or ✔) to build.') + '</div>';
  } else if (sel.type === 'tower') {
    const t = sel.t, D = TOWERS[t.k], s = towerStats(t), B = branchOf(t), up = t.lv < 3 ? g.upCost(t) : t.lv === 4 ? g.upCost(t) : 0;
    h = '<h3><img alt="" src="' + tIcon(t.k, Math.min(t.lv, 5), t.br) + '" style="width:calc(44px * var(--k));height:calc(44px * var(--k))"><span>' + (B ? L2(B) : L2(D)) + '<br>' + lvPips(t) + '</span>' + close + '</h3>';
    h += '<div class="sub">' + D2(B ? B.d : D.d) + (t.kills ? ' · ☠ ' + t.kills : '') + (t.buf ? ' · 🚩 +' + Math.round(t.buf.dmg * 100) + '%' : '') + '</div><div class="stats">' + statLine(t, s, t.lv).join(' · ') + '</div>';
    if (!D.support && !D.units) h += '<div class="seg2" role="group" aria-label="' + T('Ưu tiên mục tiêu', 'Targeting') + '">' + TARGETS.map(([id, vi, en]) => '<button data-tg="' + id + '" aria-pressed="' + (t.tgt === id) + '">' + T(vi, en) + '</button>').join('') + '</div>';
    if (t.lv === 3) h += '<div class="brs">' + D.br.map((b, i) => { const c = g.brCost(t, i), ok = g.gold >= c; return '<button class="br' + (ok ? '' : ' no') + '" data-br="' + i + '"><img alt="" src="' + tIcon(t.k, 4, i) + '"><b>' + L2(b) + '</b><span>' + D2(b.d) + '</span><span class="c">' + c + '💰</span></button>'; }).join('') + '</div>';
    else if (t.lv < 5) { const ns = t.lv < 3 ? { dt: D.dt, air: D.air, ...D.lv[t.lv] } : { dt: D.dt, air: D.air, ...B.lv[1] }; h += '<div class="stats" style="opacity:.85">⬆ ' + statLine(t, ns, t.lv + 1).slice(0, 3).map((x) => x.replace('<b>', '<b class="up">')).join(' · ') + '</div><button class="btn sticky ' + (g.gold >= up ? 'green' : 'off') + '" data-a="up" ' + (g.gold >= up ? '' : 'disabled') + '>⬆ ' + T('Nâng cấp', 'Upgrade') + ' ' + up + '💰</button>'; }
    else h += '<div class="sub" style="color:#8aff9a;font-weight:900">★ ' + T('Cấp tối đa', 'Max level') + '</div>';
    h += '<div class="row">' + (D.units ? '<button class="btn" data-a="rally">🚩 ' + T('Dời cờ', 'Rally') + '</button>' : '') + '<button class="btn red" data-a="sell">💰 ' + T('Bán', 'Sell') + ' +' + g.refund(t) + '</button></div>';
  } else if (sel.type === 'hero' && g.hero) {
    const u = g.hero, H = u.H; h = '<h3><img alt="" src="' + hIcon(H.id) + '" style="width:calc(44px * var(--k));height:calc(44px * var(--k))"><span>' + L2(H) + ' · Lv ' + u.lvl + '</span>' + close + '</h3><div class="stats">' + T('Máu ', 'HP ') + '<b>' + Math.ceil(u.hp) + '/' + Math.round(u.max) + '</b> · ' + T('Sát thương ', 'Damage ') + '<b>' + Math.round(u.dmg) + '</b> · ' + T('Giáp ', 'Armor ') + '<b>' + Math.round(H.armor * 100) + '%</b></div><div class="sub">👉 ' + T('Chạm bất kỳ đâu trên bản đồ để di chuyển anh hùng.', 'Tap anywhere on the map to move the hero.') + '<br><b>' + L2(H.sk) + '</b>: ' + D2(H.sk.d) + '</div>';
  }
  dockEl.innerHTML = h; dockEl.scrollTop = sc;
}
function dock() { // vẽ lại khi số vàng làm đổi trạng thái nút
  if (!sel) return; let key = '';
  if (sel.type === 'tile') key = TOWERS.map((t, i) => g.gold >= g.cost(i) ? 1 : 0).join('') + ui.preview;
  else if (sel.type === 'tower') { const t = sel.t; if (!g.towers.includes(t)) { select(null); return; } key = t.lv + '|' + (g.gold >= (t.lv === 3 ? Math.min(g.brCost(t, 0), g.brCost(t, 1)) : g.upCost(t) || 1e9)) + '|' + (t.lv === 3 ? [0, 1].map((b) => g.gold >= g.brCost(t, b)).join() : '') + '|' + g.refund(t) + '|' + t.tgt + '|' + t.kills; }
  else if (sel.type === 'hero') { if (!g.hero || g.hero.dead) { select(null); return; } key = g.hero.lvl + '|' + Math.ceil(g.hero.hp / 10); }
  if (key !== dock.key) { dock.key = key; renderDock(); }
}
dockEl.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !g) return; e.stopPropagation();
  if (b.dataset.a === 'close') { Hub.sound.play('click'); select(null); return; }
  if (b.dataset.k != null) { const k = +b.dataset.k; if (!M.towerOpen(save, k)) { tip(T('Mở khi tới bản đồ ', 'Unlocks at map ') + L2(MAPS[CAMPAIGN[TOWERS[k].unlock]])); return; } if (ui.preview === k) build(k); else { ui.preview = k; Hub.sound.play('open'); renderDock(); } return; }
  if (b.dataset.a === 'build' && ui.preview != null) { build(ui.preview); return; }
  if (sel && sel.type === 'tower') {
    const t = sel.t;
    if (b.dataset.tg) { g.setTarget(t, b.dataset.tg); Hub.sound.play('click'); renderDock(); return; }
    if (b.dataset.a === 'up') { if (g.upgrade(t)) afterUp(t); else Hub.sound.play('error'); return; }
    if (b.dataset.br != null) { if (g.upgrade(t, +b.dataset.br)) { afterUp(t); Hub.unlock('branch'); } else { Hub.sound.play('error'); tip(T('Chưa đủ vàng', 'Not enough gold')); } return; }
    if (b.dataset.a === 'sell') { g.sell(t); select(null); return; }
    if (b.dataset.a === 'rally') { ui.rally = true; tip(T('Chạm lên đường trong vòng tròn để dời cờ', 'Tap the road inside the circle to move the flag')); Hub.sound.play('open'); return; }
  }
});
function build(k) { if (!sel || sel.type !== 'tile') return; const t = g.build(k, sel.x, sel.y); if (!t) { Hub.sound.play('error'); tip(T('Chưa đủ vàng', 'Not enough gold')); return; } if (g.towers.length >= 10) Hub.unlock('t10'); select(null); }
function afterUp(t) { if (t.lv === 5) Hub.unlock('max'); dock.key = ''; renderDock(); }
// kỹ năng chủ động: chọn rồi chạm bản đồ
function arm(k) {
  if (!g || mode !== 'game') return;
  if (ui.armed === k) { disarm(); return; }
  if (!g.ready(k)) { Hub.sound.play('error'); tip(k === 'skill' && g.hero && g.hero.dead ? T('Anh hùng đang hồi sinh…', 'Hero is reviving…') : T('Đang hồi chiêu', 'Cooling down')); return; }
  if (k === 'skill') { if (g.power('skill', 0, 0)) Hub.sound.play('bonus'); else tip(T('Không có quái trong tầm', 'No foes in range')); return; }
  select(null); ui.armed = k; ui.aimR = k === 'meteor' ? POWERS.meteor.r + 0.55 : 0.6; tip(k === 'meteor' ? T('☄️ Chạm bản đồ để thả thiên thạch', '☄️ Tap the map to drop meteors') : T('🛡️ Chạm lên đường để gọi viện binh', '🛡️ Tap the road to call militia'), 4000); Hub.sound.play('open');
}
function disarm() { ui.armed = null; ui.aim = null; }
function cycleSpeed() { speed = speed >= 3 ? 1 : speed + 1; Hub.sound.play('click'); }
function callWave() {
  if (!g || !g.canCall()) return; const first = g.wave === 0, b = g.callWave();
  if (first) Hub.started();
  if (b > 0) { F.text(MW / 2, MH / 2, 0.5, T('Gọi sớm +', 'Early +') + b + '💰', '#ffe680', 0.5, 1.2); Hub.sound.play('bonus'); }
}

// ---------- chạm bản đồ ----------
let down = null;
cv.addEventListener('pointerdown', (e) => { if (e.button > 0) return; down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
cv.addEventListener('pointermove', (e) => { if (!g || mode !== 'game') return; if (ui.armed && e.pointerType === 'mouse') { const r = cv.getBoundingClientRect(); ui.aim = R.toWorld(e.clientX - r.left, e.clientY - r.top); } });
cv.addEventListener('pointerup', (e) => { if (!down || down.id !== e.pointerId) return; const d = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (d > 14 * Math.max(1, ctlK())) return; const r = cv.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); });
cv.addEventListener('pointercancel', () => { down = null; });
function tap(px, py) {
  if (!g || mode !== 'game' || ended) return;
  const [wx, wy] = R.toWorld(px, py), inMap = wx >= 0 && wy >= 0 && wx < MW && wy < MH;
  if (ui.armed) {
    if (!inMap) { disarm(); return; }
    if (ui.armed === 'reinf' && !g.nearRoad(wx, wy)) { tip(T('Chọn chỗ trên đường', 'Pick a spot on the road')); Hub.sound.play('error'); return; }
    if (g.power(ui.armed, wx, wy)) { Hub.sound.play(ui.armed === 'meteor' ? 'flag' : 'click'); tipEl.hidden = true; } disarm(); return;
  }
  if (ui.rally && sel && sel.type === 'tower') { if (g.setRally(sel.t, wx, wy)) { ui.rally = false; Hub.sound.play('flag'); tipEl.hidden = true; } else { tip(T('Phải ở trên đường, trong vòng tròn', 'Must be on the road, inside the circle')); Hub.sound.play('error'); } return; }
  for (const [fx, fy] of ui.flags) if (Math.hypot(fx - wx, fy - wy) < 0.6) { callWave(); return; }
  const h = g.hero;
  if (sel && sel.type === 'hero') { if (h && Math.hypot(h.x - wx, h.y - 0.3 - wy) < 0.55) { select(null); return; } if (inMap) { g.heroMove(wx, wy); Hub.sound.play('move'); } select(null); return; }
  if (h && !h.dead && Math.hypot(h.x - wx, h.y - 0.3 - wy) < 0.55) { select({ type: 'hero' }); Hub.sound.play('open'); return; }
  const cx = Math.floor(wx), cy = Math.floor(wy), t = inMap ? g.towerAt(cx, cy) : null;
  if (t) { if (sel && sel.type === 'tower' && sel.t === t) select(null); else { select({ type: 'tower', t }); Hub.sound.play('open'); } return; }
  if (inMap && g.tileFree(cx, cy)) { if (sel && sel.type === 'tile' && sel.x === cx && sel.y === cy) select(null); else { select({ type: 'tile', x: cx, y: cy }); Hub.sound.play('open'); } return; }
  select(null);
}
// bàn phím
addEventListener('keydown', (e) => {
  if (mode !== 'game' || !g || e.repeat || (e.target.closest && e.target.closest('input,textarea'))) return;
  const c = e.code;
  if (c === 'Space' || c === 'Enter') { if (sel && sel.type === 'tile' && ui.preview != null) build(ui.preview); else callWave(); e.preventDefault(); return; }
  if (c === 'Escape') { select(null); disarm(); return; }
  if (c === 'KeyF') { cycleSpeed(); return; }
  if (c === 'KeyQ') { arm('skill'); return; } if (c === 'KeyW') { arm('meteor'); return; } if (c === 'KeyE') { arm('reinf'); return; }
  if (c === 'KeyH' && g.hero) { if (sel && sel.type === 'hero') select(null); else if (!g.hero.dead) select({ type: 'hero' }); return; }
  if (sel && sel.type === 'tile') { const i = '1234567890-'.indexOf(e.key); if (i >= 0) { const open = TOWERS.map((t, k) => k).filter((k) => M.towerOpen(save, k)), k = open[i]; if (k != null) { if (ui.preview === k) build(k); else { ui.preview = k; renderDock(); } } return; } }
  if (sel && sel.type === 'tower') { const t = sel.t; if (c === 'KeyU') { if (t.lv !== 3 && g.upgrade(t)) afterUp(t); return; } if (c === 'KeyS') { g.sell(t); select(null); return; } if (c === 'KeyT') { const i = TARGETS.findIndex((x) => x[0] === t.tgt); g.setTarget(t, TARGETS[(i + 1) % TARGETS.length][0]); renderDock(); return; } if (t.lv === 3 && (c === 'Digit1' || c === 'Digit2')) { if (g.upgrade(t, c === 'Digit1' ? 0 : 1)) afterUp(t); return; } }
  // mũi tên: di chuyển ô chọn
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[c]; if (dir) { e.preventDefault(); let [x, y] = sel && sel.type === 'tile' ? [sel.x, sel.y] : sel && sel.type === 'tower' ? [sel.t.cx, sel.t.cy] : [Math.floor(MW / 2), Math.floor(MH / 2)]; let dx = dir[0], dy = dir[1]; if (lay.tr) [dx, dy] = [dy, dx]; x = Math.max(0, Math.min(MW - 1, x + dx)); y = Math.max(0, Math.min(MH - 1, y + dy)); const t = g.towerAt(x, y); if (t) select({ type: 'tower', t }); else if (g.tileFree(x, y)) select({ type: 'tile', x, y }); else { sel = { type: 'tile', x, y }; ui.tile = [x, y]; ui.grid = true; dockEl.hidden = true; } }
});

// ---------- vòng đời trận ----------
function start(c) {
  cfg = { ...c }; modsCache = null; ended = false; speed = 1;
  g = new Game({ map: c.map, diff: c.diff, endless: c.endless, mods: save_mods(), hero: save.hero }); ui.game = g;
  F.clear(); R.beams.length = 0; R.flash = R.shake = 0; select(null); disarm();
  mode = 'game'; menu.hide(); hudEl.hidden = barEl.hidden = false; applyLayout(); buildHud(); hud();
  Hub.menuItems = [{ vi: 'Chọn bản đồ', en: 'Choose map', icon: 'grid', on: toMenu }];
  tip((c.endless ? '♾️ ' : '') + L2(MAPS[c.map]) + ' · ' + L2(DIFFS[c.diff]) + ' — ' + T('chạm ô trống để xây tháp', 'tap an empty tile to build'), 2600);
}
function toMenu() { mode = 'menu'; g = null; ui.game = null; select(null); hudEl.hidden = barEl.hidden = bossEl.hidden = tipEl.hidden = true; Hub.menuItems = []; applyLayout(); menu.show(); }
function finish() {
  ended = true; select(null); disarm(); const won = g.state === 'won', m = g.mapIdx;
  const stars = won && !g.endless ? M.starsFor(g.lives, g.maxLives) : 0;
  const rec = M.record(save, m, g.diff, stars, g.endless ? Math.max(0, g.wave - 1) : null); persist();
  if (g.wave >= 10 && (won || g.wave > 10)) Hub.unlock('w10');
  if (g.stats.boss) Hub.unlock('boss');
  if (won) { Hub.unlock('win' + m); if (g.lives >= g.maxLives) Hub.unlock('perfect'); if (g.diff === 2) Hub.unlock('hardwin'); if (CAMPAIGN.every((x) => M.won(save, x))) Hub.unlock('allmaps'); }
  if (g.hero && g.hero.lvl >= 5) Hub.unlock('hero5');
  if (g.endless && g.wave - 1 >= 25) Hub.unlock('endless');
  if (M.totalStars(save) >= 20) Hub.unlock('stars20');
  const ci = CAMPAIGN.indexOf(m), nx = won && !g.endless && ci < CAMPAIGN.length - 1 ? CAMPAIGN[ci + 1] : null;
  const lines = [g.endless ? T('Vượt ', 'Survived ') + Math.max(0, g.wave - 1) + T(' đợt', ' waves') : T('Đợt ', 'Wave ') + g.wave + '/' + g.N + ' · ' + T('Mạng ', 'Lives ') + g.lives + '/' + g.maxLives + (won ? ' · ' + '★'.repeat(stars) + '☆'.repeat(3 - stars) : ''),
    T('Hạ ', 'Defeated ') + g.stats.kills + T(' quái', ' foes') + (g.stats.boss ? ' · 👑 ' + g.stats.boss : '') + ' · ' + T('Tháp ', 'Towers ') + g.towers.length];
  if (rec.newStars > 0) lines.push('⭐ +' + rec.newStars + ' — ' + T('dùng ở mục Nâng cấp', 'spend them in Upgrades'));
  Hub.gameOver({ score: g.score(), mode: g.endless ? 'end' : 'm' + m + (g.diff === 2 ? 'h' : ''), won, lines, delay: 900,
    title: g.endless ? T('Vô tận: đợt ', 'Endless: wave ') + Math.max(0, g.wave - 1) : won ? T('Giữ thành thành công!', 'The castle stands!') : T('Thành đã thất thủ!', 'The castle fell!'),
    next: nx != null && M.mapOpen(save, nx) ? () => start({ map: nx, diff: cfg.diff, endless: false }) : undefined, nextLabel: nx != null ? T('Bản đồ tiếp: ', 'Next: ') + L2(MAPS[nx]) : undefined });
}

// ---------- vòng lặp ----------
let menuDraw = 0;
function update(dt) {
  if (mode !== 'game' || !g || ended) return;
  for (let i = 0; i < speed; i++) { g.step(dt); if (g.state === 'won' || g.state === 'lost') break; }
}
let lastT = performance.now(), fpsAcc = 0, fpsN = 0;
function render() {
  const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (mode !== 'game' || !g) { // nền menu: cảnh bản đồ + thời tiết, vẽ thưa
    if (now - menuDraw < 50) return; menuDraw = now; const c = R.ctx, v = R.v; if (!v) return; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); R.time += 0.05; R.ambient(c, 0.05); return;
  }
  // tự giảm hiệu ứng khi máy yếu
  fpsAcc += dt; fpsN++; if (fpsAcc > 2) { const fps = fpsN / fpsAcc; F.lite = fps < 45 || F.lite && fps < 55; fpsAcc = 0; fpsN = 0; }
  R.events(g, F, snd); F.update(dt * (ended ? 0.5 : 1) * Math.min(speed, 2));
  if (ui.armed && !ui.aim && sel == null) ui.aim = null;
  R.draw(g, F, ui, dt);
  hud(); dock();
  if (tipT > 0) { tipT -= dt; if (tipT <= 0) tipEl.hidden = true; }
  if (!ended && (g.state === 'won' || g.state === 'lost')) finish();
}
const menu = new Menu(menuEl, { save: () => save, persist: () => { persist(); modsCache = null; }, play: (c) => { Hub.sound.play('flag'); start(c); } });
Hub.on('restart', () => { if (cfg && (mode === 'game' || g)) start(cfg); });
// Đua online: chọn bản đồ, bắt đầu ngay khi hết đếm ngược, điểm trực tiếp
if (Hub.race && Hub.race.adapt) Hub.race.adapt({
  modes: () => CAMPAIGN.map((m) => ['m' + m, MAPS[m].vi, MAPS[m].en]), mode: () => 'm' + cfg.map, setMode: (id) => { cfg.map = parseInt(id.slice(1), 10) || 0; },
  load: ({ mode: md }) => start({ map: parseInt(String(md || 'm0').slice(1), 10) || 0, diff: String(md).endsWith('h') ? 2 : 1, endless: false }),
  start: () => { if (g) callWave(); }, score: () => (g ? g.score() : null)
});
R.reduced = !!Hub.reducedMotion; applyLayout(); menu.show();
Hub.loop(update, render, 60).start();
window.__t = { get g() { return g; }, get save() { return save; }, start, toMenu, tap, callWave, select, arm, R, F, ui, setSpeed: (v) => { speed = v; }, get lay() { return lay; }, menu, persist };
