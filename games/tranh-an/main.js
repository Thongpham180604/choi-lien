// Tranh Bí Ẩn – dựa vào các con số ở đầu hàng/cột để tô ô, hé lộ bức tranh ẩn giấu.
import { puzzle, Hub, T, text, panel, TOP, BOT } from './puzzle.js';
const W = 360, H = 600, LV = {"s5":[["Trái tim|Heart",".#.#.##########.###...#.."],["Ngôi nhà|House","..#...###.######...##.#.#"],["Cây thông|Pine tree","..#...###...#..#####..#.."],["Dấu cộng|Plus","..#....#..#####..#....#.."],["Cái cốc|Cup","######...##...#.###...#.."],["Mũi tên|Arrow","..#...###.#.#.#..#....#.."],["Chìa khóa|Key","###..#.######.#.........."],["Nấm|Mushroom",".###.######.#.#..#...###."],["Con mèo|Cat","#...###.########.#.#.###."],["Ngọn lửa|Flame","..#...##...###.#####.###."],["Ngôi sao|Star","..#..#####.###..#.#.#...#"],["Cái chuông|Bell","..#...###..###.#####..#.."],["Kim cương|Diamond","..#...###.#####.###...#.."],["Con bướm|Butterfly","#...###.##..#..##.###...#"],["Cái ly|Glass","######...#.#.#...#...###."]],"s10":[["Con mèo|Cat","#........###......#####....##############.##..##.###############..####.###..###...######.....####..."],["Con cá|Fish",".............####....#######.###.#################.########...######.#...####......................."],["Cây xanh|Tree","...####.....######...########.####################.########....####.......##........##......######.."],["Ngôi sao|Star","....##........##.......####...##########.########...######....######...###..###..##....##.##......##"],["Chiếc ô|Umbrella","....##......######...########.###########.#.##.#.#....##........##........##.....#..##......###....."],["Cây nấm|Mushroom","...####....########.###.##.##############.######.#...####......#..#......#..#......####.....######.."],["Thuyền buồm|Sailboat","....#.........##........###.......####......#####.....#.....##########.########...######............"],["Con thỏ|Rabbit",".##..##....##..##....##..##....######...########..##.##.##..########...######.##..#######...##..##.."],["Quả táo|Apple",".....#........#.##....##.##....########.##############################.########...######.....#..#..."],["Ngôi nhà|House","....##.......####.#...######...########.##########.#......#..#.##.#.#..#.##.#.#..#.##....###########"],["Chú chim|Bird","............###......#####....##.###...#.######.##..#######...######.....####.......#.#......##.##.."],["Trái tim|Heart","...........###..###.#####.########################.########...######.....####.......##.............."],["Tên lửa|Rocket","....##.......####......#..#......####......####.....######...########..##.##.##.....##.......####..."],["Nốt nhạc|Music note","...######....######....#....#....#....#....#....#....#....#..###..###.####.####.####.####..##...##.."],["Vương miện|Crown","..........#...##...###.####.#######################.##..##.#####################...................."],["Trăng khuyết|Crescent moon","...####.....##.......##........##.......##........##.........##........##.........##.........####..."],["Viên kim cương|Gem","............######...##.##.##.##########.########...######.....####.......##........................"],["Mặt cười|Smiley","..######...########.###.##.######.##.###############.####.#####....###.########...######............"],["Cây xương rồng|Cactus","....##........##..#..#..##..#..#..##.##..##.####....####........##........##........##......######.."],["Con cua|Crab","##......##.#......#..#.####.#...######...##.##.##.##########.########...######...#.#..#.#.#.#....#.#"]]};
function clues(cells) { const out = []; let c = 0; for (const v of cells) { if (v) c++; else if (c) { out.push(c); c = 0; } } if (c) out.push(c); return out.length ? out : [0]; }
const geo = (s) => { const n = s.n, cw = n === 5 ? 52 : 25, lw = n === 5 ? 70 : 94, th = n === 5 ? 70 : 96; const gw = lw + cw * n, ox = (W - gw) / 2 + lw, oy = TOP + 64 + th; return { cw, ox, oy, lw, th }; };
const TOG = [W / 2 - 120, TOP + 6, 240, 50]; // [w27] nút Tô/Đánh dấu cao hơn cho ngón tay
function cellAt(x, y, s) { const { cw, ox, oy } = geo(s), c = Math.floor((x - ox) / cw), r = Math.floor((y - oy) / cw); return c >= 0 && r >= 0 && c < s.n && r < s.n ? r * s.n + c : null; }
puzzle({
  box(s) { const { cw, ox, oy, lw, th } = geo(s); return [ox - lw - 10, TOP + 4, lw + cw * s.n + 20, oy + cw * s.n + 34 - TOP]; },
  W, H, modes: [['s5', 'Nhỏ 5×5', 'Small 5×5'], ['s10', 'Lớn 10×10', 'Large 10×10']], count: (m) => LV[m].length,
  label: (m, i) => T('Tranh ', 'Picture ') + (i + 1) + ' / ' + LV[m].length,
  level(m, i) { const [name, pic] = LV[m][i], n = Math.round(Math.sqrt(pic.length)), sol = [...pic].map((c) => (c === '#' ? 1 : 0));
    return { n, name, sol, g: new Array(n * n).fill(0), rows: [...Array(n).keys()].map((y) => clues(sol.slice(y * n, y * n + n))), cols: [...Array(n).keys()].map((x) => clues([...Array(n).keys()].map((y) => sol[y * n + x]))) }; },
  down(x, y, s, ui) {
    if (x >= TOG[0] && x <= TOG[0] + TOG[2] && y >= TOG[1] && y <= TOG[1] + TOG[3]) { ui.mark = !ui.mark; Hub.sound.play('click'); return null; }
    const c = cellAt(x, y, s); if (c == null) { ui.paint = null; return null; }
    const want = ui.mark ? 2 : 1; ui.paint = s.g[c] === want ? 0 : want; ui.from = c; return [c, ui.paint]; },
  move(x, y, d, s, ui) { if (!d || ui.paint == null) return null; const c = cellAt(x, y, s); if (c == null || s.g[c] === ui.paint) return null;
    // chỉ tô theo đúng hàng hoặc cột của ô bắt đầu
    const n = s.n; if (c % n !== ui.from % n && ((c / n) | 0) !== ((ui.from / n) | 0)) return null; return [c, ui.paint]; },
  up(x, y, s, ui) { ui.paint = null; return null; },
  key(c, s, ui, go) { const n = s.n; ui.cur = ui.cur ?? 0; const x = ui.cur % n, y = (ui.cur / n) | 0; ui.kb = true;
    if (c === 'ArrowLeft') ui.cur = y * n + Math.max(0, x - 1); if (c === 'ArrowRight') ui.cur = y * n + Math.min(n - 1, x + 1); if (c === 'ArrowUp') ui.cur = Math.max(0, y - 1) * n + x; if (c === 'ArrowDown') ui.cur = Math.min(n - 1, y + 1) * n + x;
    if (c === 'Space' || c === 'Enter') go([ui.cur, s.g[ui.cur] === 1 ? 0 : 1]); if (c === 'KeyX') go([ui.cur, s.g[ui.cur] === 2 ? 0 : 2]); if (c === 'KeyM') ui.mark = !ui.mark; },
  apply(s, [c, v]) { if (s.g[c] === v) return null; s.g[c] = v; Hub.sound.tone(v === 1 ? 560 : v === 2 ? 300 : 420, 0.03, 'sine', 0.06); return s; },
  // Đúng mọi con số ở hàng và cột là thắng (kể cả khi bức tranh có nhiều cách tô thỏa mãn)
  solved: (s) => { const n = s.n, on = s.g.map((v) => (v === 1 ? 1 : 0)); for (let k = 0; k < n; k++) { if (clues(on.slice(k * n, k * n + n)).join() !== s.rows[k].join()) return false; if (clues([...Array(n).keys()].map((y) => on[y * n + k])).join() !== s.cols[k].join()) return false; } return true; },
  onSolve(mode, i, moves, s) { Hub.toast('🖼️ ' + T(s.name.split('|')[0], s.name.split('|')[1])); if (mode === 's10') Hub.unlock('big'); },
  hint: () => '',
  draw(ctx, s, ui, api) {
    const n = s.n, { cw, ox, oy, lw, th } = geo(s), done = api.won;
    // nút chế độ tô / đánh dấu
    panel(ctx, TOG[0], TOG[1], TOG[2], TOG[3], 25, '#ece6fb');
    panel(ctx, TOG[0] + (ui.mark ? TOG[2] / 2 : 0) + 3, TOG[1] + 3, TOG[2] / 2 - 6, TOG[3] - 6, 22, '#6c58bf');
    text(ctx, T('■ Tô', '■ Fill'), TOG[0] + TOG[2] / 4, TOG[1] + 31, 16, ui.mark ? '#6c58bf' : '#fff', 'center', 800);
    text(ctx, T('✕ Đánh dấu', '✕ Mark'), TOG[0] + TOG[2] * 3 / 4, TOG[1] + 31, 16, ui.mark ? '#fff' : '#6c58bf', 'center', 800);
    // gợi ý số
    const fs = n === 5 ? 15 : 10.5;
    for (let y = 0; y < n; y++) { const row = s.g.slice(y * n, y * n + n).map((v) => (v === 1 ? 1 : 0)), ok = clues(row).join() === s.rows[y].join();
      if (y % 2 === 0) { ctx.fillStyle = '#f3eefb'; ctx.fillRect(ox - lw, oy + y * cw, lw, cw); }
      text(ctx, s.rows[y].join('  '), ox - 6, oy + y * cw + cw / 2 + fs * 0.36, fs, ok ? '#b5aed0' : '#352d5c', 'right', 800); }
    for (let x = 0; x < n; x++) { const col = [...Array(n).keys()].map((y) => (s.g[y * n + x] === 1 ? 1 : 0)), ok = clues(col).join() === s.cols[x].join();
      if (x % 2 === 0) { ctx.fillStyle = '#f3eefb'; ctx.fillRect(ox + x * cw, oy - th, cw, th); }
      s.cols[x].forEach((v, k, a) => text(ctx, String(v), ox + x * cw + cw / 2, oy - 8 - (a.length - 1 - k) * (fs + 3), fs, ok ? '#b5aed0' : '#352d5c', 'center', 800)); }
    // lưới
    for (let i = 0; i < n * n; i++) { const x = ox + (i % n) * cw, y = oy + ((i / n) | 0) * cw, v = s.g[i];
      ctx.fillStyle = v === 1 ? (done ? '#352d5c' : '#6c58bf') : '#fff'; ctx.fillRect(x + 1, y + 1, cw - 2, cw - 2);
      if (v === 2) { ctx.strokeStyle = '#c4bcdc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + cw * 0.3, y + cw * 0.3); ctx.lineTo(x + cw * 0.7, y + cw * 0.7); ctx.moveTo(x + cw * 0.7, y + cw * 0.3); ctx.lineTo(x + cw * 0.3, y + cw * 0.7); ctx.stroke(); }
      if (ui.kb && ui.cur === i) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.strokeRect(x + 2, y + 2, cw - 4, cw - 4); } }
    ctx.strokeStyle = '#8a7fc0'; ctx.lineWidth = 2; for (let k = 0; k <= n; k += 5) { ctx.beginPath(); ctx.moveTo(ox + k * cw, oy); ctx.lineTo(ox + k * cw, oy + n * cw); ctx.moveTo(ox, oy + k * cw); ctx.lineTo(ox + n * cw, oy + k * cw); ctx.stroke(); }
    ctx.strokeStyle = '#d8cdef'; ctx.lineWidth = 1; ctx.strokeRect(ox, oy, n * cw, n * cw);
    if (done) text(ctx, T(s.name.split('|')[0], s.name.split('|')[1]), W / 2, oy + n * cw + 30, 16, '#6c58bf', 'center', 900);
    else text(ctx, T('Số = độ dài các đoạn ô tô liền nhau · kéo để tô nhanh', 'Numbers = runs of filled cells · drag to paint'), W / 2, oy + n * cw + 26, 11, '#655e85', 'center', 700);
  }
});
