// Lật Trọng Lực – đường chạy sinh theo hạt giống. Mỗi cột 12 ô: hàng 0 trần, hàng 11 sàn.
// Ô: 0 trống · 1 khối · 2 gai trên sàn (chĩa lên) · 3 gai dưới trần (chĩa xuống)
export const ROWS = 12, TS = 24;
export const E = 0, SOLID = 1, SPK_U = 2, SPK_D = 3;
export const ZONES = 4, PER_ZONE = 10;

function mulberry(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function levelInfo(z, l) {
  const i = z * PER_ZONE + l;
  return { seed: 4241 + i * 977, diff: Math.min(1, i / (ZONES * PER_ZONE - 1)), speed: 225 + z * 18 + l * 2, len: 150 + l * 14 + z * 20, zone: z };
}

// track: { cols:[Uint8Array], req:[0 tuỳ ý|1 sàn|2 trần], ents:[], len (cột đích, Infinity nếu vô tận) }
export function makeTrack(o) {
  const r = mulberry(o.seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const tr = { cols: [], req: [], ents: [], len: o.endless ? Infinity : o.len, swaps: [], seed: o.seed };
  let lane = 1; // 1 = sàn, 2 = trần
  const col = (req) => { const c = new Uint8Array(ROWS); c[0] = SOLID; c[ROWS - 1] = SOLID; tr.cols.push(c); tr.req.push(req || 0); return c; };
  const diffAt = (x) => (o.endless ? Math.min(1, 0.12 + x / 2600) : o.diff);
  const margin = (x) => Math.round(11 - diffAt(x) * 5);
  let coinLane = 1;
  function free(n, coins) {
    for (let i = 0; i < n; i++) { col(0); if (coins && i % 2 === 0 && i > 0) tr.ents.push({ t: 'coin', x: tr.cols.length - 1, row: coinLane === 1 ? ROWS - 2 : 1 }); }
  }
  // chặn làn L trong n cột; làn còn lại phải trống
  function block(L, n, kind) {
    const x0 = tr.cols.length, other = L === 1 ? 2 : 1;
    const pillarH = ri(4, 6);
    for (let i = 0; i < n; i++) {
      const c = col(other);
      if (kind === 'gap') { if (L === 1) c[ROWS - 1] = E; else c[0] = E; }
      else if (kind === 'spike') { if (L === 1) c[ROWS - 2] = SPK_U; else c[1] = SPK_D; }
      else if (kind === 'pillar') { for (let k = 0; k < pillarH; k++) { if (L === 1) c[ROWS - 1 - k] = SOLID; else c[k] = SOLID; } if (L === 1) c[ROWS - 1 - pillarH] = i === 0 || i === n - 1 ? SOLID : SPK_U; else c[pillarH] = i === 0 || i === n - 1 ? SOLID : SPK_D; }
    }
    tr.swaps.push({ x: x0, L, kind, n });
    coinLane = other;
    return x0;
  }
  function need(L) { // làn L sắp bị chặn: nếu đang ở làn L thì phải có đoạn trống đủ dài để lật
    if (lane === L) { free(margin(tr.cols.length), true); lane = L === 1 ? 2 : 1; return true; }
    free(ri(2, 4), false); return false;
  }
  // đoạn mở đầu
  free(14, false);
  let s = 0;
  tr.extend = (toX) => {
    while (tr.cols.length < Math.min(toX, tr.len)) {
      const x = tr.cols.length, d = diffAt(x);
      const k = r();
      if (k < 0.42) { // chặn một làn
        const L = r() < 0.6 ? lane : (lane === 1 ? 2 : 1);
        const swapped = need(L);
        const kinds = d < 0.15 ? ['gap', 'spike'] : ['gap', 'spike', 'pillar', 'gap'];
        const kind = kinds[Math.floor(r() * kinds.length)];
        const bx = block(L, ri(4, 7 + Math.round(d * 6)), kind);
        if (swapped && kind === 'gap' && r() < 0.45) tr.ents.push({ t: 'star', x: bx - 1, row: L === 1 ? ROWS - 2 : 1, late: 1 });
        else if (swapped && r() < 0.5) tr.ents.push({ t: 'star', x: bx - Math.round(margin(x) * 0.45), row: 5.5 });
      } else if (k < 0.6) { // khối giữa: đừng lật khi đang ở dưới/trên nó
        free(ri(2, 3), true);
        const n = ri(3, 6 + Math.round(d * 6)), top = ri(4, 5), h = ri(2, 3);
        for (let i = 0; i < n; i++) { const c = col(0); for (let k2 = 0; k2 < h; k2++) c[top + k2] = SOLID; }
        tr.ents.push({ t: 'coin', x: tr.cols.length - Math.ceil(n / 2), row: top - 1 });
      } else if (k < 0.72 && d > 0.25) { // khối di động lên xuống
        free(4, false);
        tr.ents.push({ t: 'mover', x: tr.cols.length, h: 4, sp: 1.6 + d * 1.6 + r(), ph: r() * 6.28 });
        free(5, false);
      } else if (k < 0.82 && d > 0.4) { // zíc zắc
        const n = ri(2, 3 + Math.round(d * 2));
        for (let i = 0; i < n; i++) { need(lane); block(lane === 1 ? 2 : 1, ri(3, 5), r() < 0.5 ? 'gap' : 'spike'); }
      } else if (k < 0.9 && d > 0.2) { // tấm đổi trọng lực (quả cầu tự lật)
        free(ri(4, 6), true);
        tr.ents.push({ t: 'orb', x: tr.cols.length + 1, row: lane === 1 ? ROWS - 2.5 : 1.5 });
        free(margin(x), false);
        lane = lane === 1 ? 2 : 1;
        block(lane === 1 ? 2 : 1, ri(4, 6), 'spike');
      } else free(ri(5, 9), true);
      s++;
      if (!o.endless && tr.cols.length >= tr.len - 12) break;
    }
    if (!o.endless && tr.cols.length >= tr.len - 12 && !tr.done) {
      free(14, false); tr.done = true;
      tr.ents.push({ t: 'goal', x: tr.cols.length - 8 });
      free(30, false);
      tr.len = tr.cols.length;
    }
    tr.ents.sort((a, b) => a.x - b.x);
  };
  tr.extend(o.endless ? 200 : o.len);
  if (!o.endless) {
    // 3 ngôi sao: chọn trong các ngôi sao ứng viên, rải đều
    const st = tr.ents.filter((e) => e.t === 'star');
    const keep = [];
    if (st.length >= 3) for (let i = 0; i < 3; i++) keep.push(st[Math.floor((i + 0.5) * st.length / 3)]);
    else keep.push(...st);
    tr.ents = tr.ents.filter((e) => e.t !== 'star' || keep.includes(e));
    // nếu thiếu sao thì đặt thêm giữa đường (trên khối giữa / khoảng trống)
    for (let i = keep.length; i < 3; i++) tr.ents.push({ t: 'star', x: Math.round(tr.len * (0.25 + i * 0.25)), row: 5.5 });
    // điểm hồi sinh ở 1/3 và 2/3
    for (const f of [0.34, 0.67]) { let x = Math.round(tr.len * f); while (x < tr.len - 20 && tr.req[x] !== 0) x++; tr.ents.push({ t: 'check', x }); }
    tr.ents.sort((a, b) => a.x - b.x);
  }
  return tr;
}
export const cell = (tr, x, y) => { if (y < 0 || y >= ROWS) return E; const c = tr.cols[x]; return c ? c[y] : SOLID; };
