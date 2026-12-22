// Hầm Ngục Bông – nhập vai theo lượt kiểu rogue: mỗi tầng một bản đồ ngẫu nhiên, sương mù, quái tiến lại gần, rương trang bị, bình máu, cuộn phép; trùm mỗi 5 tầng. Chết thì mang vàng về trại để nâng cấp vĩnh viễn và mở điểm xuất phát sâu hơn.
import { idle, big, Hub, T, text, panel, bong, irand, pick, rand } from './idle.js';
const W = 360, H = 600, MC = 11, MR = 13, CS = 32, MX = (W - MC * CS) / 2, MY = 76;
// [emoji, vi, en, hp, atk, def, xp, tầng xuất hiện, kiểu]
const MON = [['🐀', 'Chuột cống', 'Rat', 6, 2, 0, 2, 1], ['🦇', 'Dơi', 'Bat', 5, 3, 0, 3, 2, 'erratic'], ['🐍', 'Rắn', 'Snake', 11, 4, 1, 5, 3], ['💀', 'Bộ xương', 'Skeleton', 16, 5, 2, 8, 5], ['🕷️', 'Nhện độc', 'Spider', 14, 7, 1, 10, 7],
  ['👻', 'Bóng ma', 'Ghost', 20, 7, 3, 12, 9, 'erratic'], ['🐺', 'Sói xám', 'Wolf', 26, 9, 3, 15, 12], ['👹', 'Quỷ đá', 'Ogre', 45, 11, 5, 25, 16], ['🗿', 'Người đá', 'Golem', 60, 12, 9, 32, 20], ['👿', 'Ác quỷ', 'Demon', 52, 16, 6, 40, 25]];
const BOSS = [['🐉', 'Rồng Lửa', 'Fire Dragon'], ['🦂', 'Bọ Cạp Chúa', 'Scorpion King'], ['🐙', 'Bạch Tuộc Hang', 'Cave Octopus'], ['🦖', 'Bạo Long', 'Tyrant Lizard']];
const UPS = { hp: [40, 20, 1.25, '❤️', 'Máu tối đa +6', 'Max HP +6'], atk: [40, 30, 1.28, '⚔️', 'Tấn công +1', 'Attack +1'], def: [30, 40, 1.32, '🛡️', 'Phòng thủ +1', 'Defense +1'], pot: [5, 60, 2.1, '🧪', 'Bình máu mang theo +1', 'Start with +1 potion'], luck: [15, 50, 1.6, '🍀', 'Vàng nhặt được +10%', 'Gold found +10%'] };
const upCost = (k, lv) => Math.round(UPS[k][1] * Math.pow(UPS[k][2], lv));
const xpNeed = (lv) => Math.round(10 * Math.pow(lv, 1.45));
const FINE = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches, KH = (k) => (FINE ? k : '');
const DIR = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const at = (r, x, y) => r.map[y * MC + x];
// [w21] Lời nguyền (kiểu bậc thăng cấp của game rogue): mỗi bậc quái mạnh hơn, vàng thưởng nhiều hơn 30%; mở bậc kế khi xuống tới tầng 10 với bậc hiện tại
const CURSE = [['💀1: quái +14% máu/công, thêm 1 quái mỗi tầng · vàng +30%', '💀1: monsters +14% HP/ATK, +1 per floor · gold +30%'], ['💀2: quái +28% · ít vật phẩm hơn · vàng +60%', '💀2: monsters +28% · fewer items · gold +60%'], ['💀3: quái +42% · quái săn bạn ngay từ đầu · vàng +90%', '💀3: monsters +42% · they hunt you from the start · gold +90%'], ['💀4: quái +56% · bớt 1 bình máu khởi đầu · vàng +120%', '💀4: monsters +56% · one less starting potion · gold +120%'], ['💀5: quái +70% · trùm ×1,5 máu · vàng +150%', '💀5: monsters +70% · bosses ×1.5 HP · gold +150%']];
function genFloor(st, fl, keep) {
  const map = Array(MC * MR).fill(1), rooms = [];
  for (let tries = 0; tries < 80 && rooms.length < 6; tries++) { const w = irand(3, 5), h = irand(3, 4), x = irand(1, MC - w - 1), y = irand(1, MR - h - 1); if (rooms.some((r) => x <= r.x + r.w && x + w >= r.x && y <= r.y + r.h && y + h >= r.y)) continue; rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) }); for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) map[yy * MC + xx] = 0; }
  for (let i = 1; i < rooms.length; i++) { let { cx: x, cy: y } = rooms[i - 1]; const b = rooms[i]; while (x !== b.cx) { map[y * MC + x] = 0; x += Math.sign(b.cx - x); } while (y !== b.cy) { map[y * MC + x] = 0; y += Math.sign(b.cy - y); } map[y * MC + x] = 0; }
  const free = []; for (let y = 0; y < MR; y++) for (let x = 0; x < MC; x++) if (!map[y * MC + x]) free.push([x, y]);
  const r0 = rooms[0], last = rooms[rooms.length - 1], used = new Set(); const take = (cond) => { for (let k = 0; k < 200; k++) { const p = pick(free); const key = p[0] + ',' + p[1]; if (used.has(key) || !cond(p)) continue; used.add(key); return p; } return null; };
  const p = keep || {}; const pl = { x: r0.cx, y: r0.cy }; used.add(pl.x + ',' + pl.y); const stairs = { x: last.cx, y: last.cy }; used.add(stairs.x + ',' + stairs.y);
  const cu = st.curse || 0, far = ([x, y]) => Math.abs(x - pl.x) + Math.abs(y - pl.y) > 3, m = (1 + (fl - 1) * 0.095) * (1 + 0.14 * cu), mons = [], items = []; // [w21] lời nguyền: quái mạnh hơn 14%/bậc
  const boss = fl % 5 === 0;
  if (boss) { const b = BOSS[(fl / 5 - 1) % BOSS.length], base = MON[Math.min(MON.length - 1, Math.floor(fl / 3))]; mons.push({ x: stairs.x, y: stairs.y, e: b[0], n: [b[1], b[2]], hp: Math.round(base[3] * m * 3.2), mhp: Math.round(base[3] * m * 3.2), atk: Math.round(base[4] * m * 1.25), def: Math.round(base[5] * m * 1.1), xp: base[6] * 5, boss: 1 }); }
  if (boss && cu >= 5) { const b = mons[0]; b.hp = b.mhp = Math.round(b.hp * 1.5); b.atk = Math.round(b.atk * 1.2); }
  const av = MON.filter((q) => q[7] <= fl), nm = Math.min(12, 3 + Math.floor(fl / 2) + (cu ? 1 : 0));
  for (let i = 0; i < nm; i++) { const q = av[Math.max(0, av.length - 1 - Math.floor(Math.random() * Math.min(av.length, 4)))], s = take(far); if (!s) break; mons.push({ x: s[0], y: s[1], e: q[0], n: [q[1], q[2]], hp: Math.round(q[3] * m), mhp: Math.round(q[3] * m), atk: Math.round(q[4] * m), def: Math.round(q[5] * m), xp: Math.round(q[6] * (1 + fl * 0.05)), erratic: q[8] === 'erratic' }); }
  const ni = irand(3, 5) - (cu >= 2 ? 1 : 0); if (cu >= 3) for (const q of mons) q.aggro = 1; for (let i = 0; i < ni; i++) { const s = take(() => true); if (!s) break; const r = Math.random(); items.push({ x: s[0], y: s[1], k: r < 0.38 ? 'gold' : r < 0.62 ? 'pot' : r < 0.74 ? 'scr' : r < 0.86 ? 'food' : 'chest' }); }
  if (Math.random() < 0.5 + st.ups.luck * 0.02) { const s = take(far); if (s) items.push({ x: s[0], y: s[1], k: 'chest' }); }
  return { fl, map, seen: Array(MC * MR).fill(0), mons, items, stairs, boss, p: Object.assign(p, pl) };
}
function newRun(st, start) { const u = st.ups; const p = { hp: 30 + u.hp * 6, mhp: 30 + u.hp * 6, atk: 4 + u.atk, def: 1 + u.def, lv: 1, xp: 0, pot: Math.max(0, 1 + u.pot - ((st.curse || 0) >= 4 ? 1 : 0)), scr: 0, wpn: 0, arm: 0 };
  // bắt đầu sâu hơn: được bù cấp độ
  for (let l = 1; l < Math.floor(start * 0.8); l++) { p.lv++; p.mhp += 6; p.atk += 1; if (p.lv % 2) p.def++; } p.hp = p.mhp; p.wpn = Math.floor(start / 4); p.arm = Math.floor(start / 5);
  const r = genFloor(st, start, p); r.gold = 0; r.kills = 0; r.log = T('Tầng ', 'Floor ') + start + T(' – tìm cầu thang ⬇️', ' – find the stairs ⬇️'); st.run = r; st.runs++; vis(r); }
function vis(r) { const p = r.p; for (let y = 0; y < MR; y++) for (let x = 0; x < MC; x++) { const d = Math.hypot(x - p.x, y - p.y); if (d > 4.2) continue; if (los(r, p.x, p.y, x, y)) r.seen[y * MC + x] = 2; } }
function los(r, x0, y0, x1, y1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 1; i < n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); if (at(r, x, y)) return false; } return true; }
const atkOf = (p) => p.atk + p.wpn * 2 + Math.floor(p.wpn * p.wpn / 3), defOf = (p) => p.def + p.arm * 2;
function dmg(a, d) { return Math.max(1, Math.round(a * rand(0.85, 1.15) - d * 0.6)); }
function step(st, dx, dy, ui, api) { const r = st.run; if (!r || r.dead) return; const p = r.p, nx = p.x + dx, ny = p.y + dy; if (nx < 0 || ny < 0 || nx >= MC || ny >= MR || at(r, nx, ny)) { Hub.sound.tone(160, 0.03, 'square', 0.03); return; }
  const m = r.mons.find((q) => q.x === nx && q.y === ny);
  if (m) { const d = dmg(atkOf(p), m.def); m.hp -= d; m.aggro = 1; fx(api, nx, ny, '-' + d, '#fff'); Hub.sound.play('hit'); ui.bump = { dx, dy, t: 0.12 };
    if (m.hp <= 0) { r.mons.splice(r.mons.indexOf(m), 1); r.kills++; st.kills++; gainXp(st, m.xp, api); r.log = T('Hạ ', 'Defeated ') + T(m.n[0], m.n[1]) + ' +' + m.xp + ' XP'; api.P.burst(MX + nx * CS + 16, MY + ny * CS + 16, '#e8536f', 12);
      if (m.boss) { const g = Math.round((40 + r.fl * 12) * (1 + st.ups.luck * 0.1) * (1 + 0.3 * (st.curse || 0))); r.gold += g; r.log = T('Hạ trùm ', 'Boss down: ') + T(m.n[0], m.n[1]) + '! +🪙' + g; Hub.unlock('boss'); Hub.sound.play('win'); r.items.push({ x: nx, y: ny, k: 'chest' }); } } else r.log = T(m.n[0], m.n[1]) + ' −' + d + ' (' + m.hp + '/' + m.mhp + ')'; }
  else { p.x = nx; p.y = ny; Hub.sound.tone(300, 0.02, 'sine', 0.025); grab(st, r, api); if (nx === r.stairs.x && ny === r.stairs.y && !(r.boss && r.mons.some((q) => q.boss))) return descend(st, api); if (nx === r.stairs.x && ny === r.stairs.y) r.log = T('Hạ trùm trước khi xuống!', 'Defeat the boss first!'); }
  enemies(st, api); vis(r); }
function grab(st, r, api) { const p = r.p, i = r.items.findIndex((q) => q.x === p.x && q.y === p.y); if (i < 0) return; const it = r.items[i]; r.items.splice(i, 1);
  if (it.k === 'gold') { const g = Math.round(irand(3, 7) * (1 + r.fl * 0.35) * (1 + st.ups.luck * 0.1) * (1 + 0.3 * (st.curse || 0))); r.gold += g; r.log = '+🪙' + g; Hub.sound.play('coin'); }
  if (it.k === 'pot') { p.pot++; r.log = T('Nhặt bình máu 🧪', 'Got a potion 🧪'); Hub.sound.play('bonus'); }
  if (it.k === 'scr') { p.scr++; r.log = T('Nhặt cuộn phép lửa 📜', 'Got a fire scroll 📜'); Hub.sound.play('bonus'); }
  if (it.k === 'food') { const h = Math.round(p.mhp * 0.2); p.hp = Math.min(p.mhp, p.hp + h); r.log = T('Ăn bánh +', 'Snack +') + h + ' ❤️'; Hub.sound.play('pop'); }
  if (it.k === 'chest') { const t = Math.max(1, Math.floor(r.fl / 3) + irand(0, 2)); if (Math.random() < 0.5) { if (t > p.wpn) { p.wpn = t; r.log = T('Rương: Kiếm +', 'Chest: Sword +') + t + ' ⚔️'; } else { const g = 10 + r.fl * 4; r.gold += g; r.log = T('Rương: kiếm cũ hơn – đổi lấy 🪙', 'Chest: weaker sword – sold for 🪙') + g; } } else { if (t > p.arm) { p.arm = t; r.log = T('Rương: Giáp +', 'Chest: Armor +') + t + ' 🛡️'; } else { const g = 10 + r.fl * 4; r.gold += g; r.log = T('Rương: giáp cũ hơn – đổi lấy 🪙', 'Chest: weaker armor – sold for 🪙') + g; } } Hub.sound.play('unlock'); } }
function gainXp(st, x, api) { const p = st.run.p; p.xp += x; while (p.xp >= xpNeed(p.lv)) { p.xp -= xpNeed(p.lv); p.lv++; p.mhp += 6; p.atk++; if (p.lv % 2) p.def++; p.hp = Math.min(p.mhp, p.hp + Math.round(p.mhp * 0.3)); api.toast(T('Lên cấp ', 'Level ') + p.lv + '! ❤️⚔️'); Hub.sound.play('record'); } }
function bfs(r, sx, sy, tx, ty) { const prev = new Int16Array(MC * MR).fill(-1), q = [sy * MC + sx]; prev[q[0]] = q[0]; const tgt = ty * MC + tx;
  for (let h = 0; h < q.length; h++) { const c = q[h]; if (c === tgt) break; const x = c % MC, y = (c / MC) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= MC || ny >= MR) continue; const n = ny * MC + nx; if (prev[n] >= 0 || r.map[n]) continue; if (n !== tgt && r.mons.some((m) => m.x === nx && m.y === ny)) continue; prev[n] = c; q.push(n); } }
  if (prev[tgt] < 0) return null; let c = tgt; while (prev[c] !== sy * MC + sx) c = prev[c]; return [c % MC, (c / MC) | 0]; }
function enemies(st, api) { const r = st.run, p = r.p;
  for (const m of r.mons) { const d = Math.abs(m.x - p.x) + Math.abs(m.y - p.y); if (!m.aggro && d <= 5 && los(r, m.x, m.y, p.x, p.y)) m.aggro = 1; if (!m.aggro) continue;
    if (d === 1) { if (m.erratic && Math.random() < 0.25) continue; const dd = dmg(m.atk, defOf(p)); p.hp -= dd; fx(api, p.x, p.y, '-' + dd, '#e8536f'); api.ui.hurt = 0.25; Hub.sound.tone(140, 0.08, 'sawtooth', 0.06);
      if (p.hp <= 0) { p.hp = 0; die(st, api, m); return; } continue; }
    if (m.erratic && Math.random() < 0.4) { const [dx, dy] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), nx = m.x + dx, ny = m.y + dy; if (nx >= 0 && ny >= 0 && nx < MC && ny < MR && !at(r, nx, ny) && !(nx === p.x && ny === p.y) && !r.mons.some((o) => o.x === nx && o.y === ny)) { m.x = nx; m.y = ny; } continue; }
    if (d > 12) continue; const n = bfs(r, m.x, m.y, p.x, p.y); if (n && !(n[0] === p.x && n[1] === p.y)) { m.x = n[0]; m.y = n[1]; } } }
function descend(st, api) { const r = st.run, fl = r.fl + 1, nr = genFloor(st, fl, r.p); Object.assign(nr, { gold: r.gold, kills: r.kills, log: T('Tầng ', 'Floor ') + fl + (fl % 5 === 0 ? T(' – TRÙM đang chờ!', ' – a BOSS awaits!') : '') }); st.run = nr; vis(nr);
  if (fl > st.best) st.best = fl; if (fl % 5 === 1 && fl > st.ckpt) { st.ckpt = fl; api.toast(T('Mở điểm xuất phát tầng ', 'Checkpoint unlocked: floor ') + fl); }
  for (const f of [10, 25, 50]) if (fl >= f) Hub.unlock('f' + f);
  { const cu = st.curse || 0; if (fl >= 10 && cu >= (st.cmax || 0) && (st.cmax || 0) < 5) { st.cmax = cu + 1; api.toast(T('Mở khoá Lời nguyền ', 'Curse unlocked: level ') + st.cmax + T(' – chọn ở trại', ' – pick it at camp')); Hub.sound.play('unlock'); } if (cu >= 5 && fl >= 10) Hub.unlock('curse5'); } Hub.sound.play('level'); api.save(); }
function die(st, api, m) { const r = st.run; r.dead = 1; st.bank += r.gold; st.tgold += r.gold; st.deaths++; r.log = T('Bông gục ngã trước ', 'Bông fell to ') + T(m.n[0], m.n[1]); Hub.sound.play('lose'); if (st.tgold >= 10000) Hub.unlock('rich'); api.save(); }
function fx(api, x, y, s, c) { api.P.text(MX + x * CS + 16, MY + y * CS + 6, s, c); }
idle({
  W, H, wide: { top: 70, bot: 102, bg: 'top' }, version: 1,
  init: () => ({ bank: 0, tgold: 0, best: 0, ckpt: 1, ups: { hp: 0, atk: 0, def: 0, pot: 0, luck: 0 }, run: null, runs: 0, deaths: 0, kills: 0, start: 1 }),
  tick() {}, score: (st) => st.best,
  frame(dt, st, ui) { if (ui.bump) ui.bump.t -= dt; if (ui.hurt) ui.hurt = Math.max(0, ui.hurt - dt); },
  down(x, y, st, ui) { ui.sw = { x, y }; },
  up(x, y, st, ui, api) { const s = ui.sw; ui.sw = null; const r = st.run; if (!s || !r || r.dead) return; let dx = x - s.x, dy = y - s.y;
    if (Math.hypot(dx, dy) < 18) { if (y < MY || y > MY + MR * CS) return; dx = (x - MX) / CS - (r.p.x + 0.5); dy = (y - MY) / CS - (r.p.y + 0.5); if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return wait(st, api); }
    if (Math.abs(dx) > Math.abs(dy)) step(st, Math.sign(dx), 0, ui, api); else step(st, 0, Math.sign(dy), ui, api); },
  click(id, st, ui, api) { const r = st.run;
    if (id === 'pot') { if (!r || r.dead || r.p.pot < 1 || r.p.hp >= r.p.mhp) return Hub.sound.play('error'); r.p.pot--; const h = Math.round(r.p.mhp * 0.5); r.p.hp = Math.min(r.p.mhp, r.p.hp + h); r.log = '🧪 +' + h + ' ❤️'; Hub.sound.play('bonus'); enemies(st, api); return; }
    if (id === 'scr') { if (!r || r.dead || r.p.scr < 1) return Hub.sound.play('error'); const tg = r.mons.filter((m) => r.seen[m.y * MC + m.x] === 2 && Math.hypot(m.x - r.p.x, m.y - r.p.y) <= 4.2); if (!tg.length) { r.log = T('Không thấy quái nào', 'No monsters in sight'); return; } r.p.scr--; const d = 10 + r.fl * 3;
      for (const m of tg) { m.hp -= d; m.aggro = 1; fx(api, m.x, m.y, '-' + d, '#f29c3c'); api.P.burst(MX + m.x * CS + 16, MY + m.y * CS + 16, '#f29c3c', 10); if (m.hp <= 0) { r.mons.splice(r.mons.indexOf(m), 1); r.kills++; st.kills++; gainXp(st, m.xp, api); if (m.boss) { Hub.unlock('boss'); r.items.push({ x: m.x, y: m.y, k: 'chest' }); r.gold += 40 + r.fl * 12; } } }
      r.log = T('🔥 Cuộn phép lửa trúng ', '🔥 Fire hits ') + tg.length; Hub.sound.play('explode'); enemies(st, api); return; }
    if (id === 'wait') return wait(st, api);
    if (id === 'camp') { st.run = null; Hub.sound.play('click'); return; }
    if (id === 'curse') { const cm = st.cmax || 0; if (!cm) { api.toast(T('Xuống tới tầng 10 để mở Lời nguyền (độ khó cao hơn, vàng nhiều hơn)', 'Reach floor 10 to unlock Curses (harder, more gold)')); return Hub.sound.play('error'); } st.curse = ((st.curse || 0) + 1) % (cm + 1); Hub.sound.play(st.curse ? 'unlock' : 'click'); return; }
    if (id === 'go') { newRun(st, st.start); Hub.started(); Hub.sound.play('level'); return; }
    if (id === 'start') { const opts = []; for (let f = 1; f <= st.ckpt; f += 5) opts.push(f); st.start = opts[(opts.indexOf(st.start) + 1) % opts.length]; Hub.sound.play('click'); return; }
    if (id.startsWith('up_')) { const k = id.slice(3), lv = st.ups[k], c = upCost(k, lv); if (lv >= UPS[k][0] || st.bank < c) return Hub.sound.play('error'); st.bank -= c; st.ups[k]++; Hub.sound.play('unlock'); if (Object.keys(UPS).every((q) => st.ups[q] >= UPS[q][0])) Hub.unlock('maxed'); return; }
    if (id === 'abandon') { if (!r || r.dead) return; ui.ab = !ui.ab; return; }
    if (id === 'abyes') { ui.ab = false; die(st, api, { n: [T('sự mệt mỏi', 'exhaustion'), 'exhaustion'] }); return; }
  },
  key(c, st, ui, api) { const r = st.run; if (!r) { if (c === 'Enter' || c === 'Space') this.click('go', st, ui, api); return; } if (r.dead) { if (c === 'Enter' || c === 'Space') this.click('camp', st, ui, api); return; }
    if (DIR[c]) step(st, DIR[c][0], DIR[c][1], ui, api); if (c === 'KeyQ') this.click('pot', st, ui, api); if (c === 'KeyE') this.click('scr', st, ui, api); if (c === 'Space' || c === 'Period') wait(st, api); },
  draw(ctx, st, ui, api) {
    ctx.fillStyle = '#1f1a33'; ctx.fillRect(0, 0, W, H); const r = st.run;
    if (!r) return camp(ctx, st, ui, api);
    const p = r.p; panel(ctx, 8, 8, W - 16, 60, 14, '#2e2748');
    text(ctx, T('Tầng ', 'Floor ') + r.fl, 20, 30, 15, '#fff', 'left', 900); text(ctx, '🪙 ' + big(r.gold), 20, 52, 12, '#f2c14e', 'left', 800);
    panel(ctx, 110, 18, 150, 12, 6, '#4a3d70'); panel(ctx, 110, 18, Math.max(12, 150 * p.hp / p.mhp), 12, 6, p.hp / p.mhp < 0.3 ? '#e8536f' : '#3fb47a'); text(ctx, p.hp + '/' + p.mhp, 185, 28.5, 9.5, '#fff', 'center', 900);
    panel(ctx, 110, 34, 150, 6, 3, '#4a3d70'); panel(ctx, 110, 34, Math.max(6, 150 * p.xp / xpNeed(p.lv)), 6, 3, '#a17be8');
    text(ctx, T('Cấp ', 'Lv ') + p.lv + '  ⚔️' + atkOf(p) + '  🛡️' + defOf(p), 185, 58, 11, '#d6cff0', 'center', 800);
    api.btn('abandon', W - 86, 16, 70, 44, T('Về trại', 'Retreat'), { bg: '#4a3d70', size: 11.5 });
    // bản đồ
    const bx = ui.bump && ui.bump.t > 0 ? ui.bump.dx * 4 : 0, by = ui.bump && ui.bump.t > 0 ? ui.bump.dy * 4 : 0;
    ctx.fillStyle = '#120e20'; ctx.fillRect(MX - 4, MY - 4, MC * CS + 8, MR * CS + 8);
    for (let y = 0; y < MR; y++) for (let x = 0; x < MC; x++) { const s = r.seen[y * MC + x], X = MX + x * CS, Y = MY + y * CS; if (!s) continue;
      if (at(r, x, y)) { const open = y + 1 < MR && !at(r, x, y + 1); ctx.fillStyle = s === 2 ? '#4d4275' : '#2f2848'; ctx.fillRect(X, Y, CS, CS);
        ctx.fillStyle = s === 2 ? '#5e5290' : '#3a3258'; ctx.fillRect(X + 1, Y + 1, 14, 9); ctx.fillRect(X + 17, Y + 1, 14, 9); ctx.fillRect(X + 1, Y + 12, 6, 9); ctx.fillRect(X + 9, Y + 12, 14, 9); ctx.fillRect(X + 25, Y + 12, 6, 9);
        if (open) { ctx.fillStyle = s === 2 ? '#3a3160' : '#241e38'; ctx.fillRect(X, Y + CS - 9, CS, 9); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(X, Y + CS - 2, CS, 2); }
        if (s === 2) { ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(X, Y, CS, 2); } }
      else { const lit = s === 2; ctx.fillStyle = lit ? ((x * 7 + y * 3) % 5 ? '#cdbf9f' : '#c4b593') : '#3d3654'; ctx.fillRect(X, Y, CS, CS);
        if (lit) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(X + 1, Y + 1, CS - 2, 1.5); ctx.fillStyle = 'rgba(60,40,20,.22)'; ctx.fillRect(X, Y + CS - 1.5, CS, 1.5); ctx.fillRect(X + CS - 1.5, Y, 1.5, CS);
          if ((x * 13 + y * 7) % 9 === 0) { ctx.strokeStyle = 'rgba(80,60,40,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X + 6, Y + 8); ctx.lineTo(X + 14, Y + 15); ctx.lineTo(X + 12, Y + 24); ctx.stroke(); }
          if (y > 0 && at(r, x, y - 1)) { ctx.fillStyle = 'rgba(20,10,40,.28)'; ctx.fillRect(X, Y, CS, 7); } } } }
    { const cx = MX + p.x * CS + 16, cy = MY + p.y * CS + 16, fl = 1 + 0.04 * Math.sin(ui.t * 9) + 0.03 * Math.sin(ui.t * 23);
      const lg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 150 * fl); lg.addColorStop(0, 'rgba(255,190,90,.16)'); lg.addColorStop(0.45, 'rgba(255,140,60,.04)'); lg.addColorStop(1, 'rgba(10,5,25,.45)');
      ctx.fillStyle = lg; ctx.fillRect(MX, MY, MC * CS, MR * CS); }
    for (let y = 0; y < MR; y++) for (let x = 0; x < MC; x++) if (r.seen[y * MC + x] === 2) r.seen[y * MC + x] = 1; vis(r);
    const show = (x, y) => r.seen[y * MC + x] === 2;
    if (r.seen[r.stairs.y * MC + r.stairs.x]) { ctx.fillStyle = 'rgba(120,200,255,' + (0.18 + 0.1 * Math.sin(ui.t * 4)) + ')'; ctx.beginPath(); ctx.arc(MX + r.stairs.x * CS + 16, MY + r.stairs.y * CS + 16, 15, 0, 7); ctx.fill(); }
    if (r.seen[r.stairs.y * MC + r.stairs.x]) text(ctx, '⬇️', MX + r.stairs.x * CS + 16, MY + r.stairs.y * CS + 24, 20, '#000', 'center', 400);
    const IC = { gold: '🪙', pot: '🧪', scr: '📜', food: '🍙', chest: '🎁' }; for (const it of r.items) if (show(it.x, it.y)) text(ctx, IC[it.k], MX + it.x * CS + 16, MY + it.y * CS + 23, 18, '#000', 'center', 400);
    for (const m of r.mons) if (show(m.x, m.y)) { const X = MX + m.x * CS, Y = MY + m.y * CS; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(X + 16, Y + 28, m.boss ? 13 : 10, 3.5, 0, 0, 7); ctx.fill(); text(ctx, m.e, X + 16, Y + (m.boss ? 26 : 23), m.boss ? 27 : 20, '#000', 'center', 400); if (m.hp < m.mhp || m.boss) { panel(ctx, X + 3, Y + 1, 26, 4, 2, '#2e2748'); panel(ctx, X + 3, Y + 1, Math.max(3, 26 * m.hp / m.mhp), 4, 2, '#e8536f'); } if (m.aggro && !m.boss) text(ctx, '!', X + 28, Y + 10, 10, '#f29c3c', 'center', 900); }
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(MX + p.x * CS + 16 + bx, MY + p.y * CS + 29 + by, 10, 3.5, 0, 0, 7); ctx.fill();
    bong(ctx, MX + p.x * CS + 16 + bx, MY + p.y * CS + 18 + by, 11, { c: ui.hurt ? '#ffd0d8' : '#fff' }); if (p.wpn) text(ctx, '🗡️', MX + p.x * CS + 28 + bx, MY + p.y * CS + 28 + by, 10, '#000', 'center', 400);
    if (ui.hurt) { ctx.fillStyle = 'rgba(232,83,111,' + Math.min(0.3, ui.hurt) + ')'; ctx.fillRect(0, 0, W, H); }
    // thanh dưới
    const yb = MY + MR * CS + 8; panel(ctx, 8, yb, W - 16, 26, 10, '#2e2748'); text(ctx, r.log || '', W / 2, yb + 17, 11.5, '#efeaff', 'center', 800);
    api.btn('pot', 8, yb + 32, 112, 46, '🧪 ×' + p.pot + T('\nUống', '\nDrink') + KH(' (Q)'), { bg: p.pot && p.hp < p.mhp ? '#e8536f' : '#4a3d70', size: 13 });
    api.btn('scr', 124, yb + 32, 112, 46, '📜 ×' + p.scr + T('\nPhép lửa', '\nFire') + KH(' (E)'), { bg: p.scr ? '#f29c3c' : '#4a3d70', size: 13 });
    api.btn('wait', 240, yb + 32, 112, 46, T('⏳ Chờ', '⏳ Wait') + KH('\n(Space)'), { bg: '#4a3d70', size: 13 });
    if (ui.ab) { ctx.fillStyle = 'rgba(15,10,30,.6)'; ctx.fillRect(0, 0, W, H); panel(ctx, 30, 210, W - 60, 160, 18, '#fff'); text(ctx, T('Rút lui về trại?', 'Retreat to camp?'), W / 2, 252, 17, '#352d5c', 'center', 900); text(ctx, T('Bạn vẫn giữ 🪙 ', 'You keep 🪙 ') + r.gold + T(' đã nhặt', ' collected'), W / 2, 278, 12, '#655e85', 'center', 700);
      api.btn('abandon', 50, 306, 120, 42, T('Ở lại', 'Stay'), { bg: '#ece6fb', fg: '#6c58bf' }); api.btn('abyes', W - 170, 306, 120, 42, T('Rút lui', 'Retreat'), { bg: '#e8536f' }); }
    if (r.dead) { ctx.fillStyle = 'rgba(15,10,30,.7)'; ctx.fillRect(0, 0, W, H); panel(ctx, 30, 170, W - 60, 230, 20, '#fff'); text(ctx, '💫', W / 2, 220, 38, '#000', 'center', 400);
      text(ctx, r.log, W / 2, 262, 14, '#352d5c', 'center', 900); text(ctx, T('Tầng ', 'Floor ') + r.fl + ' · ' + r.kills + T(' quái', ' kills'), W / 2, 288, 12.5, '#655e85', 'center', 800); text(ctx, T('Mang về trại: 🪙 ', 'Brought back: 🪙 ') + r.gold, W / 2, 314, 14, '#f29c3c', 'center', 900);
      api.btn('camp', W / 2 - 90, 340, 180, 44, T('Về trại nâng cấp', 'Back to camp'), { bg: '#6c58bf' }); }
  }
});
function wait(st, api) { const r = st.run; if (!r || r.dead) return; if (r.p.hp < r.p.mhp && !r.mons.some((m) => m.aggro)) r.p.hp++; enemies(st, api); vis(r); }
function camp(ctx, st, ui, api) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b2148'); g.addColorStop(1, '#4a2f4f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f29c3c'; ctx.globalAlpha = 0.25 + 0.1 * Math.sin(ui.t * 6); ctx.beginPath(); ctx.arc(W / 2, 128, 60, 0, 7); ctx.fill(); ctx.globalAlpha = 1; text(ctx, '🔥', W / 2, 142, 40, '#000', 'center', 400); bong(ctx, W / 2 - 56, 136, 18); text(ctx, '⛺', W / 2 + 64, 140, 36, '#000', 'center', 400);
  text(ctx, T('Trại nghỉ chân', 'Base camp'), W / 2, 40, 20, '#fff', 'center', 900); text(ctx, '🪙 ' + big(st.bank) + '   ·   ' + T('Sâu nhất: tầng ', 'Best: floor ') + st.best, W / 2, 66, 13, '#f2c14e', 'center', 800);
  Object.entries(UPS).forEach(([k, u], j) => { const y = 186 + j * 58, lv = st.ups[k], mx = lv >= u[0], c = upCost(k, lv); panel(ctx, 12, y, W - 24, 52, 12, '#3a2f5c'); text(ctx, u[3], 36, y + 34, 20, '#000', 'center', 400);
    text(ctx, T(u[4], u[5]), 58, y + 23, 12.5, '#fff', 'left', 900); text(ctx, T('Cấp ', 'Level ') + lv + '/' + u[0], 58, y + 41, 10.5, '#b8afd8', 'left', 700);
    api.btn('up_' + k, W - 112, y + 8, 92, 36, mx ? T('Tối đa', 'Max') : '🪙' + big(c), { bg: !mx && st.bank >= c ? '#3fb47a' : '#5a5274', size: 12.5, disabled: mx }); });
  const y = 186 + 5 * 58 + 22, cu = st.curse || 0, cm = st.cmax || 0; api.btn('start', 12, y, 104, 52, T('Xuất phát\ntầng ', 'Start at\nfloor ') + st.start, { bg: '#4a3d70', size: 12.5 });
  api.btn('curse', 122, y, 104, 52, cm ? T('Lời nguyền\n', 'Curse\n') + (cu ? '💀'.repeat(Math.min(cu, 3)) + (cu > 3 ? '+' : '') + ' ' + cu + '/5' : T('tắt', 'off')) : T('Lời nguyền\n🔒 tầng 10', 'Curse\n🔒 floor 10'), { bg: cu ? '#8e2f5a' : '#4a3d70', size: 12.5 });
  api.btn('go', 232, y, W - 244, 52, T('⚔️ Vào hầm', '⚔️ Enter'), { bg: '#e8536f', size: 15 });
  text(ctx, cu ? T(...CURSE[cu - 1]) : T('Mỗi 5 tầng mở một điểm xuất phát mới · trùm ở tầng 5, 10, 15…', 'A new start point every 5 floors · bosses on 5, 10, 15…'), W / 2, y + 74, 10.5, cu ? '#ff9db3' : '#b8afd8', 'center', 700);
  text(ctx, T('Lượt chơi: ', 'Runs: ') + st.runs + '  ·  ' + T('Quái đã hạ: ', 'Kills: ') + big(st.kills), W / 2, y + 94, 10.5, '#8a83a8', 'center', 700);
}
