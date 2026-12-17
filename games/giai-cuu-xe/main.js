// Giải Cứu Xe – trượt các xe dọc/ngang trong bãi 6×6 để mở đường cho xe đỏ ra cổng.
import { puzzle, Hub, T, text, TOP, BOT, PAL } from './puzzle.js';
const W = 360, H = 600, N = 6, LV = [["JG.EOOJG.EII.LAAHKBLCCHKBL.MM.FFNNDD",4],["M.CCKKM.GGEEIAAB..IDDBHHLJNFO.LJNFO.",4],["OI.HHNOILLBNKIAABFK.CGGFDDC.JJMMCEE.",5],["CCCDDBKKKFFBHG.AABHG..LLJGE.IIJ.E.MM",5],["ILDD..ILCEEEAACB..JJJBFFMHHBKNM.GGKN",5],["CH.FF.CHMILLAAMI.BJNNEEBJ...DD.KKGG.",6],["DDMMJJ.GCCCEFG.AAEFBBBNNOLH.KKOLHII.",6],["DJOOBBDJNNIGDJAAIG..KELLHHKEFFMMMCC.",7],["CFEEOOCF..DD.AA..LHHHBBLMMGGINJJKKIN",7],["H..DCCHOODBK.LAABK.LIJJFG.IEMFGNNEM.",8],["HNNBBBHFFLLMAA.C.M.DDCJJ..GGEE.KK.II",8],["JFFFNNJGGCDDAA.CHEKKBBHEOI.MMEOI..LL",9],["IIKKLLHHHDD.AA..JBEEE.JBCFFNNBC.MMGG",10],["GNDDBBGNLLFOGAA.FOIHJJJCIH.MECKK.MEC",10],["...ENNHF.EKMHFAAKMI.DDBJICCCBJLL..GG",11],["CMKKK.CM.JJILAA.NILFFFNIEB..HHEBGGDD",12],[".NJJMM.NIICOAA.LCODD.LKEBHHHKEBFFFGG",12],["LBBKK.LEEFCNAAHFCNIIHGGMJ....MJ.OODD",13],["JKCCC.JKFEGGAAFEBNILLEBNI.M..D..MHHD",14],["BBIIIJKCC.DJKAA.D.MNFFF.MNLLEE.GGGHH",14],["KLHHCCKLFFF.KAA.JINBB.JINOOGGEDDDMME",15],["E.CCMMEFFFBBAALDIGKHLDIGKH.D.JNNOO.J",16],["ILLGG.IHHDJ.AAMDJ.NFMDEENF.KKB.OOCCB",16],["..CCNNFFKKGDI.AAGDI.LLLD.HHEMMBBBEJJ",17],["..NMM.B.NFFLBAAEHLBJJEHCDKIIHCDK.GG.",18],[".EEGGG.JJILLAAOIDNMMOIDNHCCC.KHFFBBK",19],["HMIIDKHM..DKFAAG.KFC.GNNFCEBBBJJE.LL",19],["..FFFM..JLLMAAJD.EKKJDHECNBBH.CNIIGG",20],["I.KKLLIEE..DIAA.HDBBMMHDJCFFOOJCNNGG",21],[".EGGKKDE.BBBDAAHO.NCCHOFNJJMMFNIIILL",22],["MMCCCBLLDDGBF.AAGNFEEK.N..JKHHOOJIII",24],["HHHGGLMMEEDLJ.AADNJ.IFDNKBIF.NKBIFCC",25],["JFFI.GJ..ICGEBAACDEBNNCDE.K.LLMMKHH.",30],[".NIIIHKNJJBHKAA.BFLECCBFLEG.MMDDG...",30],[".NNIIIDDEEMFAAH.MF..HCCFGKKJ..GBBJLL",30]];
const geo = () => { const cs = 52, ox = (W - cs * N) / 2 - 6, oy = TOP + (H - TOP - BOT - cs * N) / 2 - 4; return { cs, ox, oy }; };
const COLS = ['#4a8fe0', '#3fb47a', '#f29c3c', '#7b68c8', '#5ad8d0', '#f2c14e', '#c26ad8', '#8a6440', '#f6a6c5', '#9aa0b5', '#2e8b6e', '#d9704a', '#6f8fd8'];
function cars(g) { const out = {}; g.forEach((ch, i) => { if (ch === '.') return; const c = out[ch] || (out[ch] = { ch, cells: [] }); c.cells.push(i); }); for (const c of Object.values(out)) { c.h = c.cells.length > 1 && c.cells[1] - c.cells[0] === 1; c.len = c.cells.length; } return out; }
function slide(g, ch, d) { const c = cars(g)[ch]; if (!c || !d) return null; const st = c.h ? 1 : N, dir = Math.sign(d);
  for (let k = 1; k <= Math.abs(d); k++) { const head = dir < 0 ? c.cells[0] - k * st : c.cells.at(-1) + k * st; if (head < 0 || head >= N * N) return null; if (c.h && ((head / N) | 0) !== ((c.cells[0] / N) | 0)) return null; if (g[head] !== '.') return null; }
  const a = g.slice(); c.cells.forEach((i) => (a[i] = '.')); c.cells.forEach((i) => (a[i + d * st] = ch)); return a; }
function maxSlide(g, ch, dir) { let d = 0; while (slide(g, ch, (d + 1) * dir)) d++; return d; }
puzzle({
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
  tick(dt, s, ui) { if (ui.t > 0 && s.g[17] === 'A') s.out = Math.min(1, (s.out || 0) + dt * 2); },
  onSolve(mode, i, moves, s) { if (i >= 19) Hub.unlock('hard'); if (i >= LV.length - 1) Hub.unlock('all'); },
  hint: () => T('Kéo xe theo hướng của nó · đưa xe đỏ ra cổng bên phải', 'Drag cars along their direction · get the red car out on the right'),
  draw(ctx, s, ui) {
    const { cs, ox, oy } = geo();
    ctx.fillStyle = '#9aa0b5'; ctx.beginPath(); ctx.roundRect(ox - 12, oy - 12, cs * N + 24, cs * N + 24, 16); ctx.fill();
    ctx.fillStyle = '#d5d9e6'; ctx.fillRect(ox, oy, cs * N, cs * N);
    ctx.fillStyle = '#d5d9e6'; ctx.fillRect(ox + cs * N, oy + cs * 2 + 4, 14, cs - 8);
    ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.moveTo(ox + cs * N + 16, oy + cs * 2.5 - 12); ctx.lineTo(ox + cs * N + 30, oy + cs * 2.5); ctx.lineTo(ox + cs * N + 16, oy + cs * 2.5 + 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1; for (let k = 1; k < N; k++) { ctx.beginPath(); ctx.moveTo(ox + k * cs, oy); ctx.lineTo(ox + k * cs, oy + N * cs); ctx.moveTo(ox, oy + k * cs); ctx.lineTo(ox + N * cs, oy + k * cs); ctx.stroke(); }
    const all = cars(s.g); let ci = 0;
    for (const c of Object.values(all).sort((a, b) => a.ch.localeCompare(b.ch))) { const col = c.ch === 'A' ? '#e8536f' : COLS[ci++ % COLS.length];
      let x = ox + (c.cells[0] % N) * cs, y = oy + ((c.cells[0] / N) | 0) * cs; const off = ui.drag && ui.drag.ch === c.ch ? ui.drag.off * cs : 0; if (c.h) x += off; else y += off;
      if (c.ch === 'A' && s.out) x += s.out * cs * 2.4;
      const w = c.h ? cs * c.len : cs, h = c.h ? cs : cs * c.len, p = 4;
      ctx.fillStyle = 'rgba(53,45,92,.22)'; ctx.beginPath(); ctx.roundRect(x + p, y + p + 3, w - p * 2, h - p * 2, 10); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x + p, y + p, w - p * 2, h - p * 2, 10); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; if (c.h) { ctx.beginPath(); ctx.roundRect(x + w - p - 18, y + p + 6, 9, h - p * 2 - 12, 3); ctx.fill(); ctx.beginPath(); ctx.roundRect(x + p + 8, y + p + 6, 7, h - p * 2 - 12, 3); ctx.fill(); }
      else { ctx.beginPath(); ctx.roundRect(x + p + 6, y + h - p - 18, w - p * 2 - 12, 9, 3); ctx.fill(); ctx.beginPath(); ctx.roundRect(x + p + 6, y + p + 8, w - p * 2 - 12, 7, 3); ctx.fill(); }
      if (c.ch === 'A') text(ctx, '★', x + w / 2, y + h / 2 + 7, 20, '#fff', 'center', 900);
      if (ui.kb && ui.sel === c.ch) { ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 12); ctx.stroke(); } }
    text(ctx, T('Phím: Q / E chọn xe · mũi tên để đẩy', 'Keys: Q / E pick a car · arrows push it'), W / 2, oy + cs * N + 40, 11, '#8a83a8', 'center', 700);
  }
});
