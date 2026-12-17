// Gương Laser – xoay các tấm gương để tia laser đi qua và thắp sáng mọi viên pha lê. Gương xám là gương cố định; ô đá chặn tia.
import { puzzle, rng, Hub, T, text, TOP } from './puzzle.js';
const W = 360, H = 620, N = 30, SIZE = { s6: 6, s7: 7, s8: 8 };
// ô: 0 trống, 1 gương '/', 2 gương '\', 3 đá, 4 pha lê. fixed[c] = gương không xoay được
const BOUNCE = { 1: ([dx, dy]) => [-dy, -dx], 2: ([dx, dy]) => [dy, dx] };
function trace(s) { const n = s.n, path = [], hit = new Set(); let x = s.lx, y = s.ly, [dx, dy] = s.ld, seen = new Set();
  for (let k = 0; k < 400; k++) { x += dx; y += dy; if (x < 0 || y < 0 || x >= n || y >= n) { path.push([x, y]); break; } const c = y * n + x, key = c * 8 + (dx + 1) * 3 + (dy + 1); if (seen.has(key)) break; seen.add(key); path.push([x, y]); const v = s.g[c];
    if (v === 3) break; if (v === 4) hit.add(c); if (v === 1 || v === 2) [dx, dy] = BOUNCE[v]([dx, dy]); }
  return { path, hit }; }
function gen(n, i, seed) { const r = rng(seed * 7919 + i * 104729 + n * 31);
  for (let tries = 0; tries < 200; tries++) { const g = new Array(n * n).fill(0), fixed = new Array(n * n).fill(false), used = new Set();
    const side = Math.floor(r() * 4), p = Math.floor(r() * n); let lx, ly, ld; if (side === 0) { lx = -1; ly = p; ld = [1, 0]; } else if (side === 1) { lx = n; ly = p; ld = [-1, 0]; } else if (side === 2) { lx = p; ly = -1; ld = [0, 1]; } else { lx = p; ly = n; ld = [0, -1]; }
    let x = lx, y = ly, [dx, dy] = ld; const mirrors = [], cells = [], want = Math.min(3 + Math.floor(i / 3), n + 1);
    let ok = true;
    for (let st = 0; st < n * n; st++) { x += dx; y += dy; if (x < 0 || y < 0 || x >= n || y >= n) break; const c = y * n + x; if (used.has(c)) { ok = false; break; } used.add(c); cells.push(c);
      if (mirrors.length < want && r() < 0.42) { const turn = r() < 0.5 ? 1 : 2; g[c] = turn; mirrors.push(c); [dx, dy] = BOUNCE[turn]([dx, dy]); } }
    if (!ok || mirrors.length < Math.min(want, 2 + (i >> 2), n - 1) || cells.length < n) continue;
    const free = cells.filter((c) => !g[c]); if (free.length < 2) continue; const gems = Math.min(free.length, 2 + Math.floor(i / 6));
    for (let k = 0; k < gems; k++) { const c = free.splice(Math.floor(r() * free.length), 1)[0]; g[c] = 4; }
    const others = []; for (let c = 0; c < n * n; c++) if (!used.has(c)) others.push(c);
    const rocks = Math.floor(others.length * (0.08 + r() * 0.06)), decoys = Math.min(others.length - rocks, 1 + Math.floor(i / 4));
    for (let k = 0; k < rocks; k++) g[others.splice(Math.floor(r() * others.length), 1)[0]] = 3;
    for (let k = 0; k < decoys; k++) { const c = others.splice(Math.floor(r() * others.length), 1)[0]; g[c] = r() < 0.5 ? 1 : 2; if (r() < 0.25) fixed[c] = true; }
    // gương trên đường tia: một số cố định (gợi ý), còn lại xáo hướng
    const sol = g.slice(); let par = 0; for (const c of mirrors) { if (r() < 0.18 - i * 0.004) { fixed[c] = true; continue; } if (r() < 0.75) { g[c] = 3 - g[c]; par++; } }
    for (let c = 0; c < n * n; c++) if ((g[c] === 1 || g[c] === 2) && !fixed[c] && !mirrors.includes(c) && r() < 0.5) g[c] = 3 - g[c];
    const s = { n, g, fixed, lx, ly, ld, gems, par: Math.max(1, par), sol }; if (trace(s).hit.size === gems) { let fixedIt = false; for (const m of mirrors) { if (fixed[m]) continue; s.g[m] = 3 - s.g[m]; if (trace(s).hit.size < gems) { s.par = 1; fixedIt = true; break; } s.g[m] = 3 - s.g[m]; } if (!fixedIt) continue; }
    return s; }
  return null; }
const geo = (n) => { const cs = Math.min(Math.floor((W - 60) / n), 54); return { cs, ox: (W - cs * n) / 2, oy: TOP + 34 }; };
puzzle({
  W, H, modes: [['s6', '6×6', '6×6'], ['s7', '7×7', '7×7'], ['s8', '8×8', '8×8']], count: () => N,
  level: (m, i) => gen(SIZE[m], i, 21), par: (s) => s.par,
  down(x, y, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); if (c < 0 || r < 0 || c >= n || r >= n) return null; const q = r * n + c; ui.cur = q; return (s.g[q] === 1 || s.g[q] === 2) && !s.fixed[q] ? q : null; },
  key(c, s, ui, go) { const n = s.n; ui.cur = ui.cur ?? 0; const x = ui.cur % n, y = (ui.cur / n) | 0; ui.kb = true;
    if (c === 'ArrowLeft') ui.cur = y * n + Math.max(0, x - 1); if (c === 'ArrowRight') ui.cur = y * n + Math.min(n - 1, x + 1); if (c === 'ArrowUp') ui.cur = Math.max(0, y - 1) * n + x; if (c === 'ArrowDown') ui.cur = Math.min(n - 1, y + 1) * n + x;
    if (c === 'Space' || c === 'Enter') go(ui.cur); },
  apply(s, c, ui) { if (!(s.g[c] === 1 || s.g[c] === 2) || s.fixed[c]) return null; s.g[c] = 3 - s.g[c]; ui.spin = c; ui.st = ui.t; Hub.sound.tone(700, 0.04, 'triangle', 0.08); return s; },
  solved: (s) => trace(s).hit.size === s.gems,
  onSolve(mode, i, moves, s) { if (mode === 's8' && i >= 19) Hub.unlock('prism'); },
  hint: (s) => T('Pha lê sáng: ', 'Crystals lit: ') + trace(s).hit.size + '/' + s.gems,
  draw(ctx, s, ui) { const n = s.n, { cs, ox, oy } = geo(n), tr = trace(s);
    ctx.fillStyle = '#231e3d'; ctx.beginPath(); ctx.roundRect(ox - 8, oy - 8, cs * n + 16, cs * n + 16, 14); ctx.fill();
    for (let c = 0; c < n * n; c++) { const x = ox + (c % n) * cs, y = oy + ((c / n) | 0) * cs; ctx.fillStyle = ((c % n) + ((c / n) | 0)) % 2 ? '#2f2850' : '#342c58'; ctx.fillRect(x, y, cs, cs); }
    // tia
    const P = (gx, gy) => [ox + Math.max(-0.3, Math.min(n - 0.7, gx)) * cs + cs / 2, oy + Math.max(-0.3, Math.min(n - 0.7, gy)) * cs + cs / 2]; const [sx, sy] = P(s.lx, s.ly);
    ctx.strokeStyle = 'rgba(255,80,110,.35)'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); for (const [gx, gy] of tr.path) { const [a, b] = P(gx, gy); ctx.lineTo(a, b); } ctx.stroke();
    ctx.strokeStyle = '#ff6b88'; ctx.lineWidth = 3; ctx.stroke();
    // nguồn laser
    ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.roundRect(sx - cs * 0.22, sy - cs * 0.22, cs * 0.44, cs * 0.44, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx + s.ld[0] * cs * 0.18, sy + s.ld[1] * cs * 0.18, cs * 0.1, 0, 7); ctx.fill();
    for (let c = 0; c < n * n; c++) { const v = s.g[c]; if (!v) continue; const x = ox + (c % n) * cs + cs / 2, y = oy + ((c / n) | 0) * cs + cs / 2;
      if (v === 3) { ctx.fillStyle = '#5b5480'; ctx.beginPath(); ctx.roundRect(x - cs * 0.38, y - cs * 0.38, cs * 0.76, cs * 0.76, cs * 0.18); ctx.fill(); ctx.fillStyle = '#6f6896'; ctx.beginPath(); ctx.arc(x - cs * 0.1, y - cs * 0.1, cs * 0.14, 0, 7); ctx.fill(); continue; }
      if (v === 4) { const on = tr.hit.has(c); ctx.save(); ctx.translate(x, y); if (on) { ctx.shadowColor = '#7ee0f0'; ctx.shadowBlur = 16; } ctx.fillStyle = on ? '#9ff0ff' : '#5a7fa8'; ctx.beginPath(); ctx.moveTo(0, -cs * 0.32); ctx.lineTo(cs * 0.26, 0); ctx.lineTo(0, cs * 0.32); ctx.lineTo(-cs * 0.26, 0); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(x, y - cs * 0.22); ctx.lineTo(x + cs * 0.08, y - cs * 0.04); ctx.lineTo(x - cs * 0.06, y - cs * 0.04); ctx.fill(); continue; }
      const spin = ui.spin === c ? Math.max(0, 1 - (ui.t - ui.st) * 6) : 0, ang = (v === 1 ? -Math.PI / 4 : Math.PI / 4) + spin * Math.PI / 2 * (v === 1 ? 1 : -1);
      ctx.save(); ctx.translate(x, y); if (!s.fixed[c]) { ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.arc(0, 0, cs * 0.42, 0, 7); ctx.fill(); } ctx.rotate(ang); ctx.fillStyle = s.fixed[c] ? '#9a94b5' : '#cfe8ff'; ctx.beginPath(); ctx.roundRect(-cs * 0.42, -cs * 0.07, cs * 0.84, cs * 0.14, 4); ctx.fill(); ctx.fillStyle = s.fixed[c] ? '#6f6896' : '#7b9fd8'; ctx.fillRect(-cs * 0.42, cs * 0.03, cs * 0.84, cs * 0.04); ctx.restore();
      if (ui.kb && ui.cur === c) { ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 3; ctx.strokeRect(x - cs / 2 + 3, y - cs / 2 + 3, cs - 6, cs - 6); } }
    text(ctx, T('Chạm gương sáng để xoay · gương xám cố định', 'Tap bright mirrors to flip · grey mirrors are fixed'), W / 2, oy + n * cs + 34, 12, '#655e85', 'center', 700);
  }
});
