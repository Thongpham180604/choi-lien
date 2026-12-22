// Giải Cứu Xe – trượt các xe dọc/ngang trong bãi 6×6 để mở đường cho xe đỏ ra cổng.
import { puzzle, Hub, T, text, TOP, BOT, PAL } from './puzzle.js';
const W = 360, H = 600, N = 6, LV = [["JG.EOOJG.EII.LAAHKBLCCHKBL.MM.FFNNDD",4],["M.CCKKM.GGEEIAAB..IDDBHHLJNFO.LJNFO.",4],["OI.HHNOILLBNKIAABFK.CGGFDDC.JJMMCEE.",5],["CCCDDBKKKFFBHG.AABHG..LLJGE.IIJ.E.MM",5],["ILDD..ILCEEEAACB..JJJBFFMHHBKNM.GGKN",5],["CH.FF.CHMILLAAMI.BJNNEEBJ...DD.KKGG.",6],["DDMMJJ.GCCCEFG.AAEFBBBNNOLH.KKOLHII.",6],["DJOOBBDJNNIGDJAAIG..KELLHHKEFFMMMCC.",7],["CFEEOOCF..DD.AA..LHHHBBLMMGGINJJKKIN",7],["H..DCCHOODBK.LAABK.LIJJFG.IEMFGNNEM.",8],["HNNBBBHFFLLMAA.C.M.DDCJJ..GGEE.KK.II",8],["JFFFNNJGGCDDAA.CHEKKBBHEOI.MMEOI..LL",9],["IIKKLLHHHDD.AA..JBEEE.JBCFFNNBC.MMGG",10],["GNDDBBGNLLFOGAA.FOIHJJJCIH.MECKK.MEC",10],["...ENNHF.EKMHFAAKMI.DDBJICCCBJLL..GG",11],["CMKKK.CM.JJILAA.NILFFFNIEB..HHEBGGDD",12],[".NJJMM.NIICOAA.LCODD.LKEBHHHKEBFFFGG",12],["LBBKK.LEEFCNAAHFCNIIHGGMJ....MJ.OODD",13],["JKCCC.JKFEGGAAFEBNILLEBNI.M..D..MHHD",14],["BBIIIJKCC.DJKAA.D.MNFFF.MNLLEE.GGGHH",14],["KLHHCCKLFFF.KAA.JINBB.JINOOGGEDDDMME",15],["E.CCMMEFFFBBAALDIGKHLDIGKH.D.JNNOO.J",16],["ILLGG.IHHDJ.AAMDJ.NFMDEENF.KKB.OOCCB",16],["..CCNNFFKKGDI.AAGDI.LLLD.HHEMMBBBEJJ",17],["..NMM.B.NFFLBAAEHLBJJEHCDKIIHCDK.GG.",18],[".EEGGG.JJILLAAOIDNMMOIDNHCCC.KHFFBBK",19],["HMIIDKHM..DKFAAG.KFC.GNNFCEBBBJJE.LL",19],["..FFFM..JLLMAAJD.EKKJDHECNBBH.CNIIGG",20],["I.KKLLIEE..DIAA.HDBBMMHDJCFFOOJCNNGG",21],[".EGGKKDE.BBBDAAHO.NCCHOFNJJMMFNIIILL",22],["MMCCCBLLDDGBF.AAGNFEEK.N..JKHHOOJIII",24],["HHHGGLMMEEDLJ.AADNJ.IFDNKBIF.NKBIFCC",25],["JFFI.GJ..ICGEBAACDEBNNCDE.K.LLMMKHH.",30],[".NIIIHKNJJBHKAA.BFLECCBFLEG.MMDDG...",30],[".NNIIIDDEEMFAAH.MF..HCCFGKKJ..GBBJLL",30]];
const geo = () => { const cs = 52, ox = (W - cs * N) / 2 - 6, oy = TOP + (H - TOP - BOT - cs * N) / 2 - 4; return { cs, ox, oy }; };
const COLS = ['#4a8fe0', '#3fb47a', '#f29c3c', '#7b68c8', '#5ad8d0', '#f2c14e', '#c26ad8', '#8a6440', '#f6a6c5', '#9aa0b5', '#2e8b6e', '#d9704a', '#6f8fd8'];
function cars(g) { const out = {}; g.forEach((ch, i) => { if (ch === '.') return; const c = out[ch] || (out[ch] = { ch, cells: [] }); c.cells.push(i); }); for (const c of Object.values(out)) { c.h = c.cells.length > 1 && c.cells[1] - c.cells[0] === 1; c.len = c.cells.length; } return out; }
function slide(g, ch, d) { const c = cars(g)[ch]; if (!c || !d) return null; const st = c.h ? 1 : N, dir = Math.sign(d);
  for (let k = 1; k <= Math.abs(d); k++) { const head = dir < 0 ? c.cells[0] - k * st : c.cells.at(-1) + k * st; if (head < 0 || head >= N * N) return null; if (c.h && ((head / N) | 0) !== ((c.cells[0] / N) | 0)) return null; if (g[head] !== '.') return null; }
  const a = g.slice(); c.cells.forEach((i) => (a[i] = '.')); c.cells.forEach((i) => (a[i + d * st] = ch)); return a; }
// Xe nhìn từ trên: thân bóng, kính trước/sau, mui, đèn, bánh – xe dài 3 ô là xe tải có thùng hàng
const SHADE = {};
function shade(c, k) { const key = c + k; if (SHADE[key]) return SHADE[key]; const n = parseInt(c.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return (SHADE[key] = 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'); }
function car(ctx, x, y, w, h, hor, col, hero, len, lift) {
  const p = 5; ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (!hor) ctx.rotate(Math.PI / 2); const Lw = (hor ? w : h) - p * 2, Lh = (hor ? h : w) - p * 2;
  if (lift) ctx.scale(1.04, 1.04);
  ctx.fillStyle = 'rgba(10,10,30,.35)'; ctx.beginPath(); ctx.roundRect(-Lw / 2 + 2, -Lh / 2 + (hor ? 4 : 0), Lw, Lh, 11); if (!hor) ctx.translate(0, 0); ctx.fill();
  ctx.fillStyle = '#23222e'; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { ctx.beginPath(); ctx.roundRect(sx * (Lw / 2 - 15) - 6, sy * (Lh / 2) - 4, 12, 8, 3); ctx.fill(); }
  const g = ctx.createLinearGradient(0, -Lh / 2, 0, Lh / 2); g.addColorStop(0, shade(col, 0.28)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.22));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-Lw / 2, -Lh / 2, Lw, Lh, 11); ctx.fill(); ctx.strokeStyle = shade(col, -0.35); ctx.lineWidth = 1.5; ctx.stroke();
  if (len >= 3 && !hero) { // xe tải: cabin phía trước, thùng gân phía sau
    const cab = Lh * 0.95; ctx.fillStyle = shade(col, -0.12); ctx.beginPath(); ctx.roundRect(-Lw / 2 + 4, -Lh / 2 + 4, Lw - cab - 10, Lh - 8, 6); ctx.fill();
    ctx.strokeStyle = shade(col, -0.3); ctx.lineWidth = 2; ctx.beginPath(); for (let k = 1; k < 6; k++) { const xx = -Lw / 2 + 4 + k * (Lw - cab - 10) / 6; ctx.moveTo(xx, -Lh / 2 + 7); ctx.lineTo(xx, Lh / 2 - 7); } ctx.stroke();
    ctx.fillStyle = '#2b3550'; ctx.beginPath(); ctx.roundRect(Lw / 2 - cab * 0.48, -Lh / 2 + 6, cab * 0.26, Lh - 12, 5); ctx.fill();
  } else {
    ctx.fillStyle = '#2b3550'; ctx.beginPath(); ctx.roundRect(Lw * 0.12, -Lh / 2 + 6, Lw * 0.16, Lh - 12, 5); ctx.fill(); ctx.beginPath(); ctx.roundRect(-Lw * 0.36, -Lh / 2 + 7, Lw * 0.11, Lh - 14, 4); ctx.fill();
    ctx.fillStyle = shade(col, 0.12); ctx.beginPath(); ctx.roundRect(-Lw * 0.25, -Lh / 2 + 6, Lw * 0.37, Lh - 12, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.roundRect(Lw * 0.15, -Lh / 2 + 8, Lw * 0.05, Lh * 0.3, 2); ctx.fill();
    if (hero) { ctx.fillStyle = '#fff'; ctx.fillRect(-Lw * 0.25, -3, Lw * 0.37, 6); }
  }
  ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.roundRect(Lw / 2 - 5, -Lh / 2 + 5, 4, 8, 2); ctx.roundRect(Lw / 2 - 5, Lh / 2 - 13, 4, 8, 2); ctx.fill();
  ctx.fillStyle = '#ff5b5b'; ctx.beginPath(); ctx.roundRect(-Lw / 2 + 1, -Lh / 2 + 5, 3, 7, 1.5); ctx.roundRect(-Lw / 2 + 1, Lh / 2 - 12, 3, 7, 1.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.roundRect(-Lw / 2 + 6, -Lh / 2 + 2, Lw - 12, 3, 2); ctx.fill();
  ctx.restore();
}
function maxSlide(g, ch, dir) { let d = 0; while (slide(g, ch, (d + 1) * dir)) d++; return d; }
puzzle({
  box() { const { cs, ox, oy } = geo(); return [ox - 16, oy - 16, cs * N + 48, cs * N + 52]; },
  W, H, count: () => LV.length,
  label: (m, i) => T('Màn ', 'Level ') + (i + 1) + ' / ' + LV.length,
  level: (m, i) => ({ g: [...LV[i][0]], par: LV[i][1], out: 0 }),
  par: (s) => s.par,
  down(x, y, s, ui) { const { cs, ox, oy } = geo(), c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); if (c < 0 || r < 0 || c >= N || r >= N) { ui.drag = null; return null; } const ch = s.g[r * N + c]; if (ch === '.') { ui.drag = null; return null; }
    ui.drag = { ch, x0: x, y0: y, off: 0 }; ui.sel = ch; Hub.sound.play('click'); return null; },
  move(x, y, d, s, ui) { if (!d || !ui.drag) return null; const c = cars(s.g)[ui.drag.ch], { cs } = geo(), raw = (c.h ? x - ui.drag.x0 : y - ui.drag.y0) / cs;
    const lo = -maxSlide(s.g, c.ch, -1), hi = maxSlide(s.g, c.ch, 1); ui.drag.off = Math.max(lo, Math.min(hi, raw)); return null; },
  up(x, y, s, ui) { if (!ui.drag) return null; const d = Math.round(ui.drag.off), ch = ui.drag.ch; ui.drag = null; return d ? [ch, d] : null; },
  key(c, s, ui, go) { const list = Object.keys(cars(s.g)).sort(); if (!ui.sel || !list.includes(ui.sel)) ui.sel = 'A';
    if (c === 'KeyE' || c === 'KeyN' || c === 'KeyQ') { ui.sel = list[(list.indexOf(ui.sel) + (c === 'KeyQ' ? list.length - 1 : 1)) % list.length]; ui.kb = true; return; }
    const car = cars(s.g)[ui.sel]; const d = { ArrowLeft: car.h ? -1 : 0, ArrowRight: car.h ? 1 : 0, ArrowUp: car.h ? 0 : -1, ArrowDown: car.h ? 0 : 1 }[c]; ui.kb = true; if (d) go([ui.sel, d]); },
  apply(s, [ch, d]) { const g = slide(s.g, ch, d); if (!g) return null; s.g = g; Hub.sound.tone(ch === 'A' ? 520 : 330, 0.06, 'triangle', 0.08); return s; },
  solved: (s) => s.g[16] === 'A' && s.g[17] === 'A',
  tick(dt, s, ui) { ui.t = (ui.t || 0); if (s.g[17] === 'A' && s.g[16] === 'A') s.out = Math.min(1, (s.out || 0) + dt * 2); },
  onSolve(mode, i, moves, s) { if (i >= 19) Hub.unlock('hard'); if (i >= LV.length - 1) Hub.unlock('all'); },
  hint: () => T('Kéo xe theo hướng của nó · đưa xe đỏ ra cổng bên phải', 'Drag cars along their direction · get the red car out on the right'),
  draw(ctx, s, ui) {
    const { cs, ox, oy } = geo(), L = cs * N;
    // lề đường + bãi nhựa đường có vạch kẻ ô đỗ
    ctx.save(); ctx.shadowColor = 'rgba(40,40,70,.3)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6; ctx.fillStyle = '#b9bfd0'; ctx.beginPath(); ctx.roundRect(ox - 12, oy - 12, L + 24, L + 24, 16); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#c9ceda'; ctx.beginPath(); ctx.roundRect(ox - 12, oy - 12, L + 24, 8, [16, 16, 0, 0]); ctx.fill();
    const ag = ctx.createLinearGradient(0, oy, 0, oy + L); ag.addColorStop(0, '#5b6075'); ag.addColorStop(1, '#4a4e62'); ctx.fillStyle = ag; ctx.beginPath(); ctx.roundRect(ox, oy, L, L, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.035)'; for (let k = 0; k < 40; k++) { const px = ox + ((k * 97) % L), py = oy + ((k * 53) % L); ctx.fillRect(px, py, 2, 2); }
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.beginPath(); for (let k = 1; k < N; k++) { ctx.moveTo(ox + k * cs, oy + 4); ctx.lineTo(ox + k * cs, oy + L - 4); ctx.moveTo(ox + 4, oy + k * cs); ctx.lineTo(ox + L - 4, oy + k * cs); } ctx.stroke(); ctx.setLineDash([]);
    // cổng ra: lối nhựa + mũi tên chạy
    const gy = oy + cs * 2; ctx.fillStyle = '#4a4e62'; ctx.fillRect(ox + L, gy + 3, 14, cs - 6);
    ctx.fillStyle = '#f2c14e'; for (let k = 0; k < 4; k++) ctx.fillRect(ox + L + 12, gy + 3 + k * (cs - 6) / 4, 3, (cs - 6) / 8);
    for (let k = 0; k < 3; k++) { const ph = ((ui.t || 0) * 1.6 + k / 3) % 1; ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9; ctx.fillStyle = '#3fb47a'; ctx.beginPath(); const ax = ox + L + 16 + ph * 14; ctx.moveTo(ax, gy + cs / 2 - 9); ctx.lineTo(ax + 9, gy + cs / 2); ctx.lineTo(ax, gy + cs / 2 + 9); ctx.closePath(); ctx.fill(); } ctx.globalAlpha = 1;
    const all = cars(s.g); let ci = 0;
    for (const c of Object.values(all).sort((a, b) => a.ch.localeCompare(b.ch))) { const col = c.ch === 'A' ? '#e8536f' : COLS[ci++ % COLS.length];
      let x = ox + (c.cells[0] % N) * cs, y = oy + ((c.cells[0] / N) | 0) * cs; const drag = ui.drag && ui.drag.ch === c.ch, off = drag ? ui.drag.off * cs : 0; if (c.h) x += off; else y += off;
      if (c.ch === 'A' && s.out) x += s.out * cs * 2.4;
      const w = c.h ? cs * c.len : cs, h = c.h ? cs : cs * c.len;
      car(ctx, x, y, w, h, c.h, col, c.ch === 'A', c.len, drag);
      if ((ui.kb && ui.sel === c.ch) || drag) { ctx.strokeStyle = drag ? '#fff' : '#f2c14e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 12); ctx.stroke(); } }
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) text(ctx, T('Phím: Q / E chọn xe · mũi tên để đẩy', 'Keys: Q / E pick a car · arrows push it'), W / 2, oy + L + 40, 11, '#8a83a8', 'center', 700);
  }
});
