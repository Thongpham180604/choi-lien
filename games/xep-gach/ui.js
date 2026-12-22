// Xếp Gạch Rơi – sảnh chọn chế độ, nhiệm vụ, đối kháng, cài đặt điều khiển, hướng dẫn (DOM).
import { MODES, CPU, fmtTime } from './logic.js';
import { MISSIONS } from './missions.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const menu = document.getElementById('menu');
let api = null, sheet = null, open = false, curGroup = null;

const IC = {
  marathon: '<path d="M3 20 9 9l4 6 3-4 5 9z"/><path d="m9 9 2-3 2 3"/>',
  sprint: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  ultra: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  dig: '<path d="M4 20 14 10"/><path d="M12 4c3 0 6 1.5 8 4-2.5-.5-5-.3-7 1.5L14.5 11C16.3 9 16.5 6.5 16 4"/>',
  survival: '<path d="M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-3.5 3C13 8 12 5 9 2c0 4-4 6-4 12 0 4 3 8 7 8z"/>',
  missions: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  daily: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>',
  battle: '<path d="M4 4l9 9M4 4h4M4 4v4"/><path d="M20 4l-9 9M20 4h-4M20 4v4"/><path d="m7 15 2 2-3 3-2-2zM17 15l-2 2 3 3 2-2z"/>',
  zen: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', check: '<path d="m5 12 5 5 9-10"/>'
};
const svg = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + '</svg>';

export const GROUPS = [
  { id: 'marathon', vi: 'Đường dài', en: 'Marathon', opts: ['easy', 'normal', 'hard', 'endless'], hue: 262,
    dvi: 'Xóa 150 hàng. Cứ 10 hàng lên một cấp và khối rơi nhanh hơn – cấp cao khối rơi tức thì (20G).', den: 'Clear 150 lines. Every 10 lines the level rises and pieces fall faster – up to instant 20G.' },
  { id: 'sprint', vi: 'Nước rút', en: 'Sprint', opts: ['sprint20', 'sprint'], hue: 48,
    dvi: 'Xóa 20 hoặc 40 hàng nhanh nhất có thể. Tốc độ rơi chậm cố định – thắng nhờ tay nhanh và đặt khối gọn.', den: 'Clear 20 or 40 lines as fast as you can. Slow fixed gravity – win with fast, clean placement.' },
  { id: 'ultra', vi: 'Siêu tốc 2 phút', en: 'Ultra 2 min', opts: ['ultra'], hue: 190,
    dvi: 'Ghi càng nhiều điểm càng tốt trong 2 phút. Xoáy T, 4 hàng, nối tiếp và chuỗi được thưởng lớn.', den: 'Score as much as you can in 2 minutes. T-spins, quads, back-to-back and combos pay big.' },
  { id: 'dig', vi: 'Đào hầm', en: 'Dig race', opts: ['dig', 'dig40'], hue: 28,
    dvi: 'Đáy bàn đầy hàng rác lỗ chỗ. Đào xuyên hết rác nhanh nhất có thể.', den: 'The bottom is full of messy garbage. Dig through all of it as fast as you can.' },
  { id: 'survival', vi: 'Sinh tồn', en: 'Survival', opts: ['surv-e', 'surv-n', 'surv-h'], hue: 6,
    dvi: 'Rác dâng từ đáy ngày càng dồn dập, khối rơi nhanh dần theo thời gian. Trụ càng lâu càng tốt.', den: 'Garbage rises from below faster and faster while gravity speeds up. Survive as long as you can.' },
  { id: 'missions', vi: 'Nhiệm vụ', en: 'Missions', hue: 150,
    dvi: MISSIONS.length + ' thử thách từ dễ tới khó: học xoáy T, 4 hàng, sạch bàn, chuỗi, đào hầm, tốc độ 20G…', den: MISSIONS.length + ' challenges from easy to hard: learn T-spins, quads, all clears, combos, digging, 20G…' },
  { id: 'daily', vi: 'Thử thách ngày', en: 'Daily challenge', opts: ['daily'], hue: 330,
    dvi: 'Mỗi ngày một bộ khối và bàn rác giống nhau cho mọi người. Ghi điểm cao nhất trong 2 phút.', den: 'Every day the same pieces and garbage for everyone. Best score in 2 minutes.' },
  { id: 'battle', vi: 'Đối kháng', en: 'Battle', hue: 350,
    dvi: 'Đấu máy (6 cấp) hoặc 2 người cùng máy. Xóa nhiều hàng, xoáy T, chuỗi để gửi rác sang đối thủ; rác của mình bị triệt tiêu khi xóa hàng.', den: 'Fight the CPU (6 levels) or a friend on one device. Big clears, T-spins and combos send garbage; clearing cancels incoming garbage.' },
  { id: 'zen', vi: 'Thư giãn', en: 'Zen', opts: ['zen'], hue: 210,
    dvi: 'Không rơi, không thua, không tính giờ. Khối chỉ khóa khi bạn thả – luyện xếp gạch thoải mái.', den: 'No gravity, no game over, no clock. Pieces lock only when you drop them – practise freely.' }
];
export const GROUP_OF = {}; for (const g of GROUPS) for (const o of g.opts || []) GROUP_OF[o] = g.id;
const OPTF = () => ({
  easy: [T('Dễ', 'Easy'), T('Cấp 1, 15 hàng mới lên cấp, tốc độ tối đa chỉ cấp 7, khóa chậm 0,75 giây.', 'Level 1, level up every 15 lines, max level 7, slow 0.75 s lock.')],
  normal: [T('Vừa', 'Normal'), T('Cấp 1 → 20 theo đường tốc độ chuẩn.', 'Level 1 → 20 on the standard curve.')],
  hard: [T('Khó', 'Hard'), T('Bắt đầu cấp 8, 8 hàng lên cấp, chỉ xem trước 3 khối, tới 20G.', 'Starts at level 8, level up every 8 lines, only 3 previews, reaches 20G.')],
  endless: [T('Vô tận', 'Endless'), T('Không đích. Sau cấp 20 (20G) thời gian khóa ngắn dần tới 0,17 giây.', 'No goal. After level 20 (20G) the lock delay shrinks to 0.17 s.')],
  sprint20: [T('20 hàng', '20 lines'), T('Bản ngắn cho điện thoại.', 'Short run for phones.')],
  sprint: [T('40 hàng', '40 lines'), T('Cự ly chuẩn.', 'The standard distance.')],
  ultra: [T('2 phút', '2 min'), ''],
  dig: [T('10 hàng', '10 rows'), T('10 hàng rác lộn xộn.', '10 messy garbage rows.')],
  dig40: [T('40 hàng', '40 rows'), T('Luôn có 10 hàng rác, đào hết 40 hàng.', 'Always 10 rows visible, 40 in total.')],
  'surv-e': [T('Dễ', 'Easy'), T('Rác 9 giây/hàng → 3,5 giây, gọn gàng.', 'Garbage every 9 s → 3.5 s, tidy holes.')],
  'surv-n': [T('Vừa', 'Normal'), T('Rác 6 giây/hàng → 2 giây.', 'Garbage every 6 s → 2 s.')],
  'surv-h': [T('Khó', 'Hard'), T('Rác 4 giây/hàng → 1,1 giây, lỗ lộn xộn, rơi nhanh.', 'Garbage every 4 s → 1.1 s, messy holes, fast gravity.')],
  daily: [T('Hôm nay', 'Today'), ''], zen: [T('Thư giãn', 'Zen'), '']
});
const TIME_MODES = { sprint20: 1, sprint: 1, dig: 1, dig40: 1 };
function fmtBest(m, v) {
  if (v == null) return '–';
  if (TIME_MODES[m]) return fmtTime(v);
  if (m.startsWith('surv')) return fmtTime(v).slice(0, -3);
  return Number(v).toLocaleString(Hub.lang() === 'en' ? 'en' : 'vi');
}
export function modeName(spec) {
  if (spec.mode === 'mission') { const m = MISSIONS[spec.mi]; return T('Nhiệm vụ ', 'Mission ') + (spec.mi + 1) + ': ' + T(m.vi, m.en); }
  if (spec.mode === 'vs') return T('Đấu máy cấp ', 'Vs CPU ') + (spec.cpu + 1);
  if (spec.mode === 'vs2') return T('2 người', '2 players');
  if (spec.mode === 'online') return T('Đấu online', 'Online battle');
  const g = GROUPS.find((x) => x.id === GROUP_OF[spec.mode]);
  return g ? T(g.vi, g.en) + (g.opts.length > 1 ? ' · ' + OPTF()[spec.mode][0] : '') : spec.mode;
}
function last() {
  const l = Hub.get('last', null) || {};
  if (!l.marathon) { const old = Hub.get('mode', null); if (old && MODES[old]) l.marathon = old; }
  return l;
}
function setLast(g, o) { const l = last(); l[g] = o; Hub.set('last', l); }
function missProg() { return Hub.get('miss', {}) || {}; }
function vsProg() { const v = Hub.get('vs', null) || {}; return { w: v.w || [0, 0, 0, 0, 0, 0], l: v.l || [0, 0, 0, 0, 0, 0] }; }

function cardSub(g) {
  const l = last();
  if (g.id === 'missions') { const p = missProg(); return T('Đã xong ', 'Done ') + MISSIONS.filter((m) => p[m.id]).length + '/' + MISSIONS.length; }
  if (g.id === 'battle') { const v = vsProg(); const top = v.w.reduce((a, w, i) => (w ? i + 1 : a), 0); return top ? T('Đã hạ máy cấp ', 'Beat CPU level ') + top : T('6 cấp máy · 2 người', '6 CPU levels · 2 players'); }
  if (g.id === 'daily') { const d = Hub.daily.done(); return d ? T('Hôm nay: ', 'Today: ') + fmtBest('daily', d.score) : T('Chưa chơi hôm nay', 'Not played today'); }
  if (g.id === 'zen') return T('Không áp lực', 'No pressure');
  const o = l[g.id] && g.opts.includes(l[g.id]) ? l[g.id] : g.opts[g.id === 'marathon' ? 1 : g.opts.length - 1];
  const b = Hub.best(o);
  return b != null ? T('Kỷ lục ', 'Best ') + fmtBest(o, b) + (g.opts.length > 1 ? ' · ' + OPTF()[o][0] : '') : (g.opts.length > 1 ? g.opts.map((x) => OPTF()[x][0]).join(' · ') : T('Chưa có kỷ lục', 'No record yet'));
}

export function initLobby(a, refresh) {
  api = a;
  menu.innerHTML = '<div class="m-in"><header class="m-hd"><div class="m-logo" aria-hidden="true">' + logo() + '</div><div class="m-tt"><h1>' + T('Xếp Gạch Rơi', 'Falling Bricks') + '</h1><p>' + T('Chọn chế độ chơi', 'Choose a mode') + '</p></div></header>' +
    '<div class="m-grid">' + GROUPS.map((g) => '<button class="m-card" data-g="' + g.id + '" style="--h:' + g.hue + '"><span class="m-ic">' + svg(g.id) + '</span><span class="m-tx"><b>' + esc(T(g.vi, g.en)) + '</b><small>' + esc(cardSub(g)) + '</small></span></button>').join('') + '</div>' +
    '<div class="m-ft"><button class="m-lnk" data-a="settings">' + svg('gear') + T('Điều khiển & cài đặt', 'Controls & settings') + '</button><button class="m-lnk" data-a="how">' + svg('help') + T('Cách chơi', 'How to play') + '</button></div></div>' +
    '<div class="sheet" hidden><div class="sh-card" role="dialog" aria-modal="true"><button class="sh-x" data-a="close" aria-label="' + T('Đóng', 'Close') + '">' + svg('x') + '</button><div class="sh-body"></div></div></div>';
  sheet = menu.querySelector('.sheet');
  if (!refresh) {
    menu.addEventListener('click', onClick);
    menu.addEventListener('input', onInput);
  }
  if (refresh && curGroup && !sheet.hidden) showGroup(curGroup);
}
function logo() {
  const cs = [['#5ee7f2', 0, 3], ['#5ee7f2', 1, 3], ['#5ee7f2', 2, 3], ['#5ee7f2', 3, 3], ['#c792ff', 1, 2], ['#c792ff', 2, 2], ['#c792ff', 3, 2], ['#c792ff', 2, 1], ['#ffe066', 3, 0], ['#ffe066', 3, 1], ['#ff7a8c', 0, 1], ['#ff7a8c', 0, 2], ['#ff7a8c', 1, 1]];
  return '<svg viewBox="0 0 40 40">' + cs.map(([c, x, y]) => '<rect x="' + (x * 10 + 1) + '" y="' + (y * 10 + 1) + '" width="8.6" height="8.6" rx="2.2" fill="' + c + '"/>').join('') + '</svg>';
}
export function openLobby() { initLobby(api, true); menu.hidden = false; open = true; document.body.classList.add('in-menu'); }
export function closeLobby() { menu.hidden = true; open = false; hideSheet(); document.body.classList.remove('in-menu'); }
export function lobbyOpen() { return open; }
export function lobbyBack() { if (sheet && !sheet.hidden) { hideSheet(); return true; } return false; }
function hideSheet() { if (sheet) sheet.hidden = true; curGroup = null; }
function showSheet(html, cls) { sheet.querySelector('.sh-body').innerHTML = html; sheet.className = 'sheet ' + (cls || ''); sheet.hidden = false; const b = sheet.querySelector('.sh-go, .sh-x'); if (b) b.focus({ preventScroll: true }); }

let sel = {};
function showGroup(id) {
  curGroup = id;
  const g = GROUPS.find((x) => x.id === id), l = last();
  let h = '<div class="sh-hd" style="--h:' + g.hue + '"><span class="m-ic">' + svg(g.id) + '</span><div><h2>' + esc(T(g.vi, g.en)) + '</h2><p>' + esc(T(g.dvi, g.den)) + '</p></div></div>';
  if (id === 'missions') {
    const p = missProg(), done = MISSIONS.filter((m) => p[m.id]).length;
    const mi = sel.mi != null ? sel.mi : Math.min(MISSIONS.length - 1, MISSIONS.findIndex((m) => !p[m.id]) < 0 ? 0 : MISSIONS.findIndex((m) => !p[m.id]));
    sel.mi = mi;
    h += '<div class="ms-grid">' + MISSIONS.map((m, i) => { const lock = i > done + 2; return '<button class="ms' + (p[m.id] ? ' ok' : '') + (i === mi ? ' sel' : '') + '" data-mi="' + i + '"' + (lock ? ' disabled' : '') + '>' + (lock ? svg('lock') : p[m.id] ? svg('check') : '') + '<b>' + (i + 1) + '</b></button>'; }).join('') + '</div>';
    const m = MISSIONS[mi];
    h += '<div class="ms-info"><b>' + (mi + 1) + '. ' + esc(T(m.vi, m.en)) + '</b><p>' + esc(T(m.dvi, m.den)) + '</p><small>' + T('Tối đa ', 'Max ') + m.limit + T(' khối', ' pieces') + (m.noHold ? T(' · không dùng Giữ', ' · no Hold') : '') + (p[m.id] ? ' · ' + T('tốt nhất ', 'best ') + p[m.id] + T(' khối', ' pieces') : '') + '</small></div>';
    h += '<button class="sh-go" data-play="mission">' + T('Bắt đầu nhiệm vụ', 'Start mission') + '</button>';
  } else if (id === 'battle') {
    const v = vsProg(), cpu = sel.cpu != null ? sel.cpu : Math.min(5, v.w.reduce((a, w, i) => (w ? i + 1 : a), 0));
    sel.cpu = cpu;
    h += '<p class="sh-lbl">' + T('Đối thủ máy', 'CPU opponent') + '</p><div class="cpu-grid">' + CPU.map((c, i) => { const lock = i > 1 && !v.w[i - 1]; return '<button class="cpu' + (i === cpu ? ' sel' : '') + (v.w[i] ? ' ok' : '') + '" data-cpu="' + i + '"' + (lock ? ' disabled' : '') + '>' + (lock ? svg('lock') : '') + '<b>' + (i + 1) + '</b><small>' + c.pps.toFixed(1) + T(' khối/s', ' pps') + '</small></button>'; }).join('') + '</div>';
    h += '<p class="sh-note">' + T('Thắng một cấp để mở cấp tiếp theo. ', 'Win a level to unlock the next. ') + T('Thắng/thua: ', 'W/L: ') + v.w[cpu] + '/' + v.l[cpu] + '</p>';
    h += '<button class="sh-go" data-play="vs">' + T('Đấu máy cấp ', 'Fight CPU level ') + (cpu + 1) + '</button>';
    if (Hub.net && Hub.net.supported) h += '<button class="sh-go sh-net" data-play="online">🌐 ' + T('Đấu online với bạn', 'Battle a friend online') + '</button><p class="sh-note">' + T('Mỗi người một máy (điện thoại, máy tính bảng, máy tính): tạo phòng rồi gửi mã hoặc link mời. Xóa hàng để dội rác sang bàn bạn kia.', 'One device each (phone, tablet, computer): create a room, then send the code or invite link. Clear lines to send garbage to your friend.') + '</p>';
    h += '<button class="sh-sec" data-play="vs2">' + T('2 người cùng máy', '2 players, one device') + '</button><p class="sh-note">' + T('Người 1: A D di chuyển · S xuống · W thả · Q E xoay · F giữ. Người 2: ← → · ↓ · Enter thả · ↑ / xoay · . giữ. Màn cảm ứng: mỗi người vuốt/chạm trên nửa màn của mình.', 'P1: A D move · S soft · W drop · Q E rotate · F hold. P2: ← → · ↓ · Enter drop · ↑ / rotate · . hold. Touch: each player swipes/taps on their half.') + '</p>';
  } else {
    const o = sel[id] && g.opts.includes(sel[id]) ? sel[id] : l[id] && g.opts.includes(l[id]) ? l[id] : g.opts[id === 'marathon' ? 1 : 0];
    sel[id] = o;
    if (g.opts.length > 1) h += '<div class="seg2" role="group">' + g.opts.map((x) => '<button data-opt="' + x + '" aria-pressed="' + (x === o) + '">' + esc(OPTF()[x][0]) + '</button>').join('') + '</div>';
    if (OPTF()[o][1]) h += '<p class="sh-note">' + esc(OPTF()[o][1]) + '</p>';
    if (id !== 'zen') {
      const b = Hub.best(o), pb = (Hub.get('pb', {}) || {})[o];
      h += '<div class="pb-row"><div><small>' + T('Kỷ lục', 'Best') + '</small><b>' + fmtBest(o, b) + '</b></div>' + (pb ? '<div><small>' + T('Khối/giây', 'PPS') + '</small><b>' + pb.pps + '</b></div><div><small>' + T('Hàng', 'Lines') + '</small><b>' + pb.lines + '</b></div>' : '') + '</div>';
    }
    if (id === 'daily') { const d = Hub.daily.done(); h += '<p class="sh-note">' + Hub.daily.label() + (d ? ' · ' + T('điểm hôm nay ', 'today ') + fmtBest('daily', d.score) : '') + '</p>'; }
    h += '<button class="sh-go" data-play="' + o + '">' + T('Chơi', 'Play') + '</button>';
  }
  showSheet(h, 'sh-mode');
}

function showSettings() {
  const c = api.cfg;
  const seg = (k, opts) => '<div class="seg2 sm" role="group" data-k="' + k + '">' + opts.map(([v, lab]) => '<button data-set="' + k + '" data-v="' + v + '" aria-pressed="' + (String(c[k]) === String(v)) + '">' + esc(lab) + '</button>').join('') + '</div>';
  const sw = (k, lab) => '<label class="sw"><span>' + esc(lab) + '</span><input type="checkbox" data-chk="' + k + '"' + (c[k] ? ' checked' : '') + '><i></i></label>';
  const rg = (k, lab, min, max, step, unit) => '<label class="rg"><span>' + esc(lab) + ' <output>' + c[k] + unit + '</output></span><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + c[k] + '" data-rng="' + k + '" data-u="' + unit + '"></label>';
  const h = '<h2>' + T('Điều khiển & cài đặt', 'Controls & settings') + '</h2>' +
    '<p class="sh-lbl">' + T('Màn cảm ứng', 'Touch screen') + '</p>' + seg('touch', [['both', T('Nút + vuốt', 'Buttons + swipe')], ['buttons', T('Chỉ nút', 'Buttons')], ['gestures', T('Chỉ vuốt', 'Swipe only')]]) +
    seg('btn', [['0.9', T('Nút vừa', 'Medium')], ['1', T('Nút lớn', 'Large')], ['1.15', T('Rất lớn', 'X-large')]]) +
    sw('swap', T('Đổi bên (người thuận tay trái)', 'Swap sides (left-handed)')) + sw('haptic', T('Rung khi bấm', 'Haptic feedback')) +
    '<p class="sh-lbl">' + T('Độ nhạy di chuyển', 'Handling') + '</p>' +
    rg('das', T('Giữ bao lâu thì trượt (DAS)', 'Delay before auto-shift (DAS)'), 50, 300, 5, ' ms') +
    rg('arr', T('Tốc độ trượt (ARR, 0 = tức thì)', 'Auto-repeat rate (ARR, 0 = instant)'), 0, 100, 1, ' ms') +
    '<p class="sh-note">' + T('Tốc độ rơi nhanh (giữ ▼)', 'Soft drop speed (hold ▼)') + '</p>' + seg('sdf', [['5', '×5'], ['10', '×10'], ['20', '×20'], ['40', '×40'], ['99', T('Tức thì', 'Instant')]]) +
    '<p class="sh-lbl">' + T('Lối chơi & hình', 'Gameplay & display') + '</p>' +
    sw('r180', T('Xoay nửa vòng (phím A / nút 180)', '180° rotation (A key / 180 button)')) + sw('ghost', T('Hiện bóng khối', 'Ghost piece')) + sw('grid', T('Lưới bàn', 'Board grid')) + sw('smooth', T('Chuyển động mượt', 'Smooth motion')) + sw('shake', T('Rung màn khi xóa hàng', 'Screen shake')) +
    '<button class="sh-sec" data-a="reset">' + T('Khôi phục mặc định', 'Reset to defaults') + '</button>';
  showSheet(h, 'sh-set');
}
function showHow() {
  const h = '<h2>' + T('Cách chơi', 'How to play') + '</h2><div class="how">' +
    '<h3>' + T('Mục tiêu', 'Goal') + '</h3><p>' + T('Khối 4 ô rơi xuống bàn 10×20. Lấp kín một hàng ngang để xóa nó. Chồng gạch chạm đỉnh là thua.', 'Four-square pieces fall into a 10×20 well. Fill a whole row to clear it. If the stack reaches the top you lose.') + '</p>' +
    '<h3>' + T('Bàn phím', 'Keyboard') + '</h3><p><kbd>←</kbd> <kbd>→</kbd> ' + T('dời', 'move') + ' · <kbd>↓</kbd> ' + T('rơi nhanh', 'soft drop') + ' · <kbd>Space</kbd> ' + T('thả thẳng', 'hard drop') + ' · <kbd>↑</kbd>/<kbd>X</kbd> ' + T('xoay phải', 'rotate right') + ' · <kbd>Z</kbd>/<kbd>Ctrl</kbd> ' + T('xoay trái', 'rotate left') + ' · <kbd>A</kbd> ' + T('xoay nửa vòng (bật trong cài đặt)', '180° (enable in settings)') + ' · <kbd>C</kbd>/<kbd>Shift</kbd> ' + T('giữ khối', 'hold') + ' · <kbd>Esc</kbd> ' + T('tạm dừng', 'pause') + ' · <kbd>R</kbd> ' + T('chơi lại', 'restart') + '</p>' +
    '<h3>' + T('Màn cảm ứng', 'Touch') + '</h3><p>' + T('Giữ nút ◀ ▶ để trượt liên tục, trượt ngón giữa ◀ ▶ ▼ không cần nhấc tay. Trên bàn: kéo ngang để dời theo ngón tay, chạm nửa phải xoay phải – nửa trái xoay trái, kéo xuống rơi nhanh, vuốt nhanh xuống thả thẳng, vuốt lên để giữ.', 'Hold ◀ ▶ to auto-shift and slide your thumb between ◀ ▶ ▼. On the board: drag sideways to move with your finger, tap the right half to rotate right and the left half to rotate left, drag down to soft drop, flick down to hard drop, flick up to hold.') + '</p>' +
    '<h3>' + T('Kỹ thuật', 'Techniques') + '</h3><ul>' +
    '<li><b>' + T('Đá tường', 'Wall kicks') + '</b>: ' + T('xoay sát tường hoặc sát gạch, khối tự dịch sang chỗ trống gần nhất theo bảng chuẩn.', 'rotating against a wall or the stack shifts the piece into the nearest free spot using the standard kick table.') + '</li>' +
    '<li><b>' + T('Xoáy T (T-spin)', 'T-spin') + '</b>: ' + T('khối T vào chỗ bằng cú xoay cuối cùng, 3 trong 4 góc quanh tâm bị chặn. Xoáy 1/2/3 hàng = 800/1200/1600 điểm × cấp. Bản "mini" ít điểm hơn.', 'the T locks right after a rotation with 3 of the 4 corners around its centre blocked. 1/2/3 lines = 800/1200/1600 × level. "Mini" versions score less.') + '</li>' +
    '<li><b>' + T('Nối tiếp (B2B)', 'Back-to-back') + '</b>: ' + T('hai lần xóa khó (4 hàng hoặc xoáy T) liền nhau không xen hàng thường: điểm ×1,5 và thêm 1 rác.', 'two difficult clears (quad or T-spin) in a row with no plain clear between: ×1.5 score and +1 garbage.') + '</li>' +
    '<li><b>' + T('Chuỗi (combo)', 'Combo') + '</b>: ' + T('mỗi khối liên tiếp có xóa hàng cộng 50 × chuỗi × cấp và gửi thêm rác.', 'each consecutive line-clearing piece adds 50 × combo × level and extra garbage.') + '</li>' +
    '<li><b>' + T('Sạch bàn', 'All clear') + '</b>: ' + T('xóa hết mọi ô trên bàn: thưởng rất lớn và 10 hàng rác trong đối kháng.', 'empty the whole board: huge bonus, 10 garbage in battle.') + '</li>' +
    '<li><b>' + T('Trễ khóa', 'Lock delay') + '</b>: ' + T('khối chạm đáy còn 0,5 giây để dời/xoay; mỗi lần dời đặt lại đồng hồ, tối đa 15 lần.', 'a grounded piece has 0.5 s to move/rotate; each move resets the timer, up to 15 times.') + '</li></ul>' +
    '<h3>' + T('Điểm', 'Scoring') + '</h3><p>' + T('1/2/3/4 hàng = 100/300/500/800 × cấp · rơi nhanh +1/ô · thả thẳng +2/ô.', '1/2/3/4 lines = 100/300/500/800 × level · soft drop +1/cell · hard drop +2/cell.') + '</p></div>';
  showSheet(h, 'sh-how');
}

function onClick(e) {
  const t = e.target.closest('button'); if (!t) { if (e.target === sheet) hideSheet(); return; }
  if (t.dataset.g) { sel = {}; showGroup(t.dataset.g); return; }
  const a = t.dataset.a;
  if (a === 'close') { hideSheet(); return; }
  if (a === 'settings') { showSettings(); return; }
  if (a === 'how') { showHow(); return; }
  if (a === 'reset') { Object.assign(api.cfg, { das: 150, arr: 33, sdf: 20, r180: false, ghost: true, grid: true, shake: true, smooth: true, touch: 'both', btn: 1, swap: false, haptic: true }); api.saveCfg(); showSettings(); return; }
  if (t.dataset.opt) { sel[curGroup] = t.dataset.opt; showGroup(curGroup); return; }
  if (t.dataset.mi != null) { sel.mi = +t.dataset.mi; showGroup('missions'); return; }
  if (t.dataset.cpu != null) { sel.cpu = +t.dataset.cpu; showGroup('battle'); return; }
  if (t.dataset.set) { const k = t.dataset.set, v = t.dataset.v; api.cfg[k] = k === 'touch' ? v : +v; api.saveCfg(); showSettings(); return; }
  const pl = t.dataset.play;
  if (pl) {
    if (pl === 'mission') api.start({ mode: 'mission', mi: sel.mi || 0 });
    else if (pl === 'vs') api.start({ mode: 'vs', cpu: sel.cpu || 0 });
    else if (pl === 'vs2') api.start({ mode: 'vs2' });
    else if (pl === 'online') { hideSheet(); api.online(); }
    else { setLast(curGroup, pl); api.start({ mode: pl }); }
  }
}
function onInput(e) {
  const t = e.target;
  if (t.dataset.chk) { api.cfg[t.dataset.chk] = t.checked; api.saveCfg(); }
  if (t.dataset.rng) { api.cfg[t.dataset.rng] = +t.value; const o = t.parentNode.querySelector('output'); if (o) o.textContent = t.value + t.dataset.u; api.saveCfg(); }
}
