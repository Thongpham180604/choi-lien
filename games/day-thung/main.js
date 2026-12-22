// Đẩy Thùng – Bông đẩy các thùng gỗ vào ô đích. Chỉ đẩy được, không kéo được – tính trước kẻo kẹt góc!
import { puzzle, Hub, T, text, TOP, BOT } from './puzzle.js';
import { bong } from './kit.js';
const W = 360, H = 600, LV = [["#######\n##@#  #\n# $ #.#\n#   #$#\n#  .  #\n#    ##\n#######",4],["########\n#      #\n# $ # .#\n#.  #  #\n#  #  $#\n#    #@#\n########",4],["#######\n###  @#\n# # $ #\n#  .  #\n# $  .#\n#     #\n#######",5],["#######\n# @   #\n# # *##\n#.##  #\n#$#   #\n#     #\n#######",5],["########\n#.   $ #\n#  .#@ #\n# $  ###\n#      #\n## #  ##\n########",6],["#######\n#  . @#\n#  #$ #\n#  #  #\n##$ . #\n##    #\n#######",6],["########\n##     #\n#    $ #\n#.@ .  #\n## # $ #\n#  #  ##\n########",7],["#######\n#  .. #\n# @  ##\n# $ ###\n# $  ##\n#     #\n#######",8],["#######\n# $  .#\n#  @$ #\n#   ###\n#  ## #\n# .   #\n#######",8],["#######\n# #   #\n#  #. #\n# $#  #\n# $   #\n#@#.  #\n#######",9],["#######\n#.##  #\n# $   #\n# $   #\n#  #  #\n# #. @#\n#######",9],["#########\n###   # #\n#+      #\n#  $    #\n# #    .#\n# *$#   #\n#       #\n#########",10],["########\n# $ .  #\n#  $ . #\n#      #\n##  .  #\n##$## ##\n##@#   #\n########",11],["########\n## # * #\n## ###.#\n#  @   #\n# #   .#\n# $$   #\n#      #\n########",11],["########\n# .    #\n###    #\n# ###  #\n#   $ ##\n#   .$@#\n########",12],["########\n#.#    #\n# ## $##\n#     ##\n#.   $ #\n#     @#\n########",13],["########\n#. #   #\n#$@#  ##\n# #. . #\n#      #\n#   $$ #\n#  ##  #\n########",14],["########\n# ###  #\n# $ $  #\n#      #\n#   .  #\n#.##  ##\n#@* #  #\n########",14],["########\n#   #  #\n#   #$ #\n#     .#\n# # #$ #\n# #.#@##\n########",15],["########\n#    # #\n#   .  #\n# # . ##\n# #  # #\n# $$#  #\n#    *@#\n########",16],["#########\n#  #    #\n#  # $$ #\n#  .  $ #\n#.    @ #\n#.      #\n#### # ##\n#########",17],["#########\n##    # #\n# $##   #\n#   #   #\n# $#..  #\n#@$  # ##\n#  .    #\n#   #   #\n#########",17],["########\n# ..   #\n###   ##\n##   $ #\n# # # $#\n#@$    #\n#  #  .#\n########",18],["#########\n### .   #\n##      #\n# $ ## ##\n# #+#   #\n# $ #.  #\n#  $    #\n# #    ##\n#########",19],["#########\n#     ###\n#      ##\n##   ...#\n#   ### #\n#  $  # #\n# #$$@# #\n###     #\n#########",20],["#########\n# #+#   #\n#  *$   #\n#    $$ #\n##    ###\n#  .    #\n#.      #\n#      ##\n#########",20],["#########\n# .   . #\n#    #  #\n###$ #  #\n#   $  ##\n#   $ $ #\n# .  ## #\n# .  # @#\n#########",21],["#########\n#       #\n# $ $ $ #\n# .   # #\n# ..#  ##\n## ###  #\n# $ # ###\n#    +  #\n#########",22],["#########\n#       #\n#    $ ##\n#    ## #\n#.     .#\n# ## ####\n## $*$ ##\n##.    @#\n#########",34],["#########\n#.    $ #\n#    $$ #\n#  #  $ #\n#   .## #\n#    @  #\n#.#   . #\n#   #   #\n#########",24],["#########\n#..  ## #\n#  #$ # #\n#  $    #\n#   #$  #\n#  .  # #\n# @   # #\n#########",24],["#########\n#     # #\n#$      #\n# $##  ##\n#   # ###\n#.#.# $@#\n#      ##\n#    .  #\n#########",25],["#########\n#.#  .  #\n#      ##\n#   .   #\n#@ # ####\n# $ ##  #\n# $  $$ #\n##  .   #\n#########",26],["#########\n# .     #\n#    @  #\n#  .##  #\n#   ###.#\n#     $ #\n#    $$##\n# #     #\n#########",26],["#########\n#.    ###\n# $$    #\n# $    .#\n# #  ##.#\n#       #\n#$      #\n#@##   .#\n#########",26],["#########\n#.## . @#\n#   #$$##\n# ###   #\n#   # $ #\n# ##    #\n#.      #\n# $    .#\n#########",29],["#########\n#  #    #\n#   . ###\n# .#   .#\n# #     #\n# $ $ @ #\n# $ ##$.#\n#  ###  #\n#########",30],["#########\n#..    ##\n# .     #\n## #  # #\n###  @  #\n# $$   .#\n# $ $   #\n#       #\n#########",30],["#########\n#       #\n#   .   #\n# #   ..#\n# #$   .#\n# $@#   #\n# $$#  ##\n#    #  #\n#########",31],["#########\n# @#    #\n# $$    #\n## $# #.#\n#.  # # #\n# $ #.  #\n#   #.  #\n##  #   #\n#########",32]];
const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
function parse(str) { const rows = str.split('\n'), w = rows[0].length, h = rows.length, wall = [], goal = [], box = []; let p = 0;
  rows.join('').split('').forEach((c, i) => { wall.push(c === '#' ? 1 : 0); goal.push('.*+'.includes(c) ? 1 : 0); if ('$*'.includes(c)) box.push(i); if ('@+'.includes(c)) p = i; });
  return { w, h, wall, goal, box, p, push: 0, face: 1 }; }
const geo = (s) => { const cs = Math.min((W - 20) / s.w, (H - TOP - BOT - 40) / s.h, 52); return { cs, ox: (W - cs * s.w) / 2, oy: TOP + (H - TOP - BOT - cs * s.h) / 2 - 6 }; };
function path(s, to) { const prev = new Map([[s.p, -1]]), q = [s.p]; for (let i = 0; i < q.length; i++) { const c = q[i]; if (c === to) break; for (const d of [1, -1, s.w, -s.w]) { const n = c + d; if (s.wall[n] || s.box.includes(n) || prev.has(n)) continue; prev.set(n, c); q.push(n); } } return prev.has(to); }
puzzle({
  box(s) { const { cs, ox, oy } = geo(s); return [ox - 12, oy - 12, cs * s.w + 24, cs * s.h + 46]; },
  W, H, count: () => LV.length,
  label: (m, i) => T('Màn ', 'Level ') + (i + 1) + ' / ' + LV.length,
  level: (m, i) => parse(LV[i][0]),
  down(x, y, s, ui) { ui.sw = [x, y]; return null; },
  up(x, y, s, ui) { if (!ui.sw) return null; const dx = x - ui.sw[0], dy = y - ui.sw[1]; ui.sw = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= 24) return Math.abs(dx) > Math.abs(dy) ? ['step', Math.sign(dx), 0] : ['step', 0, Math.sign(dy)];
    const { cs, ox, oy } = geo(s), cx = Math.floor((x - ox) / cs), cy = Math.floor((y - oy) / cs); if (cx < 0 || cy < 0 || cx >= s.w || cy >= s.h) return null; const c = cy * s.w + cx;
    const px = s.p % s.w, py = (s.p / s.w) | 0; if (Math.abs(cx - px) + Math.abs(cy - py) === 1) return ['step', cx - px, cy - py];
    if (!s.wall[c] && !s.box.includes(c) && c !== s.p && path(s, c)) return ['walk', c]; return null; },
  key(c, s, ui, go) { const d = DIRS[c]; if (d) go(['step', d[0], d[1]]); },
  apply(s, m, ui) {
    if (m[0] === 'walk') { if (!path(s, m[1])) return null; s.p = m[1]; Hub.sound.tone(300, 0.03, 'sine', 0.05); return s; }
    const [, dx, dy] = m, d = dx + dy * s.w, n = s.p + d; if (dx) s.face = dx;
    if (s.wall[n]) return null;
    const bi = s.box.indexOf(n); if (bi >= 0) { const t = n + d; if (s.wall[t] || s.box.includes(t)) { ui.bump = ui.t; return null; } s.box[bi] = t; s.push++; if (s.goal[t]) { Hub.sound.play('merge'); } else Hub.sound.tone(200, 0.06, 'square', 0.05); }
    s.p = n; ui.step = ui.t; return s; },
  solved: (s) => s.box.every((b) => s.goal[b]),
  onSolve(mode, i, moves, s) { if (i >= 4) Hub.unlock('lv5'); if (i >= 29) Hub.unlock('lv30'); if (i >= 19) Hub.unlock('hard'); if (i >= LV.length - 1) Hub.unlock('all'); },
  hint: (s) => T('Đã đẩy ', 'Pushes: ') + s.push + T(' lần · thùng đúng chỗ ', ' · boxes home ') + s.box.filter((b) => s.goal[b]).length + '/' + s.box.length,
  draw(ctx, s, ui) {
    const { cs, ox, oy } = geo(s);
    for (let i = 0; i < s.w * s.h; i++) { const x = ox + (i % s.w) * cs, y = oy + ((i / s.w) | 0) * cs;
      if (s.wall[i]) { // tường chỉ vẽ khi giáp sàn (tính sẵn một lần cho mỗi màn)
        if (s.near0 !== s.wall) { s.near0 = s.wall; s.near = s.wall.map((v, j) => v && [1, -1, s.w, -s.w, s.w + 1, s.w - 1, -s.w + 1, -s.w - 1].some((d) => { const n = j + d; return n >= 0 && n < s.wall.length && !s.wall[n] && Math.abs((n % s.w) - (j % s.w)) <= 1; })); }
        if (s.near[i]) { const fh = cs * 0.22, below = !s.wall[i + s.w]; ctx.fillStyle = '#7a6db3'; ctx.fillRect(x, y, cs + 0.5, cs + 0.5); ctx.fillStyle = '#a99be0'; ctx.fillRect(x + 1, y + 1, cs - 2, cs - (below ? fh : 2)); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 1, y + 1, cs - 2, 3);
          ctx.strokeStyle = 'rgba(70,55,140,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + cs * 0.4); ctx.lineTo(x + cs, y + cs * 0.4); ctx.moveTo(x + cs * ((i % 2) ? 0.3 : 0.65), y + 1); ctx.lineTo(x + cs * ((i % 2) ? 0.3 : 0.65), y + cs * 0.4); ctx.stroke();
          if (below) { ctx.fillStyle = '#5f5299'; ctx.fillRect(x, y + cs - fh, cs + 0.5, fh + 0.5); } } continue; }
      ctx.fillStyle = (i % s.w + ((i / s.w) | 0)) % 2 ? '#f6efe3' : '#efe5d4'; ctx.fillRect(x, y, cs + 0.5, cs + 0.5);
      if (s.goal[i]) { ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, cs * 0.3, 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
    for (const b of s.box) { const x = ox + (b % s.w) * cs, y = oy + ((b / s.w) | 0) * cs, on = s.goal[b], p = cs * 0.1;
      ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.fillRect(x + p + 2, y + p + 4, cs - p * 2, cs - p * 2);
      if (on) { ctx.save(); ctx.shadowColor = '#3fd38a'; ctx.shadowBlur = 12; ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.roundRect(x + p, y + p, cs - p * 2, cs - p * 2, 6); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = on ? '#2f9a66' : '#b07a42'; ctx.beginPath(); ctx.roundRect(x + p, y + p + 3, cs - p * 2, cs - p * 2 - 3, 6); ctx.fill();
      ctx.fillStyle = on ? '#3fb47a' : '#d39b5a'; ctx.beginPath(); ctx.roundRect(x + p, y + p, cs - p * 2, cs - p * 2 - 3, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x + p + 3, y + p + 2, cs - p * 2 - 6, 3);
      ctx.strokeStyle = on ? '#2a8a5c' : '#a8733c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + p + 4, y + p + 4); ctx.lineTo(x + cs - p - 4, y + cs - p - 4); ctx.moveTo(x + cs - p - 4, y + p + 4); ctx.lineTo(x + p + 4, y + cs - p - 4); ctx.stroke();
      ctx.strokeRect(x + p + 1.5, y + p + 1.5, cs - p * 2 - 3, cs - p * 2 - 3); }
    const px = ox + (s.p % s.w) * cs + cs / 2, py = oy + ((s.p / s.w) | 0) * cs + cs / 2, hop = ui.step != null ? Math.max(0, 1 - (ui.t - ui.step) * 8) : 0, bump = ui.bump != null ? Math.max(0, 1 - (ui.t - ui.bump) * 6) : 0;
    bong(ctx, px + Math.sin(bump * 20) * bump * 3, py + 2 - hop * 4, cs * 0.34, { look: s.face, sq: hop * 0.1 });
  }
});
