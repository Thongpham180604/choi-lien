// Luật rửa thuần (không DOM): lưới bẩn 100×75 ô, mỗi ô 4px trong khung 400×300.
export const GW = 100, GH = 75, CELL = 4;
export const TYPES = [
  { id: 'mud', vi: 'Bùn', en: 'Mud', c: [122, 84, 48], m: 1 },
  { id: 'dust', vi: 'Bụi', en: 'Dust', c: [176, 160, 132], m: 1.8 },
  { id: 'moss', vi: 'Rêu', en: 'Moss', c: [78, 112, 44], m: 0.55 },
  { id: 'grease', vi: 'Dầu mỡ', en: 'Grease', c: [40, 36, 34], m: 0.04, soap: 1.3 },
  { id: 'rust', vi: 'Gỉ sét', en: 'Rust', c: [150, 70, 30], m: 0.22 }
];
export const NOZ = [
  { id: 'n15', vi: 'Vòi 15°', en: '15° nozzle', r: 22, k: 2.2, cost: 0 },
  { id: 'n25', vi: 'Vòi 25°', en: '25° nozzle', r: 34, k: 1.4, cost: 80 },
  { id: 'n40', vi: 'Vòi 40°', en: '40° nozzle', r: 48, k: 0.95, cost: 220 },
  { id: 'turbo', vi: 'Vòi xoáy', en: 'Turbo nozzle', r: 30, k: 3.2, rust: 2.5, cost: 450 }
];
export const SOAP = { r: 40 };
export const PRESS = [1, 1.25, 1.5, 1.8, 2.2, 2.6], PRESS_COST = [100, 200, 350, 550, 800];
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 20 việc: vật + hỗn hợp bẩn
const J = (o, mix, seed) => ({ o, mix, seed });
export const JOBS = [
  J(0, { dust: 1, mud: 0.4 }, 1), J(1, { mud: 1, dust: 0.5 }, 2), J(2, { mud: 1 }, 3), J(3, { mud: 1, dust: 0.6 }, 4), J(4, { moss: 0.6, mud: 1 }, 5),
  J(0, { moss: 1, mud: 0.5 }, 6), J(3, { grease: 0.6, mud: 1 }, 7), J(5, { moss: 1, dust: 0.4 }, 8), J(7, { grease: 0.8, dust: 1 }, 9), J(6, { moss: 1, mud: 0.6 }, 10),
  J(2, { rust: 0.6, mud: 1 }, 11), J(8, { mud: 1, moss: 0.5 }, 12), J(1, { rust: 0.7, moss: 0.6 }, 13), J(9, { grease: 0.7, rust: 0.5 }, 14), J(4, { moss: 1, rust: 0.5 }, 15),
  J(7, { grease: 1, mud: 0.6 }, 16), J(5, { moss: 0.8, rust: 0.6 }, 17), J(8, { rust: 0.8, grease: 0.6, mud: 1 }, 18), J(6, { moss: 1, rust: 0.7, dust: 0.4 }, 19), J(9, { rust: 1, grease: 0.8, mud: 0.8 }, 20)
];
function noise(r) { // lưới nhiễu giá trị, nội suy mượt
  const N = 12, g = Array.from({ length: (N + 1) * (N + 1) }, r);
  return (x, y) => { const fx = x * N, fy = y * N, ix = Math.min(N - 1, Math.floor(fx)), iy = Math.min(N - 1, Math.floor(fy)), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[iy * (N + 1) + ix], b = g[iy * (N + 1) + ix + 1], c = g[(iy + 1) * (N + 1) + ix], d = g[(iy + 1) * (N + 1) + ix + 1]; return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
}
// mask: Uint8Array GW*GH, 0 = không phải vật, k = bộ phận k-1
export function makeDirt(mask, job) {
  const r = rng(job.seed * 977 + 3), amt = new Float32Array(GW * GH), amt0 = new Float32Array(GW * GH), type = new Uint8Array(GW * GH), soap = new Float32Array(GW * GH), tone = new Float32Array(GW * GH);
  const ids = Object.keys(job.mix), ns = ids.map(() => noise(r)), base = noise(r), grain = noise(r);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = y * GW + x; if (!mask[i]) continue; const u = x / GW, v = y / GH;
    let best = -1, bt = 0; ids.forEach((id, k) => { let w = ns[k](u, v) * job.mix[id]; if (id === 'mud') w += v * 0.5; if (id === 'dust') w += (1 - v) * 0.35; if (id === 'moss') w += v * 0.2; if (w > best) { best = w; bt = TYPES.findIndex((t) => t.id === id); } });
    type[i] = bt; const b = base(u, v), gr = grain(u * 2.7 % 1, v * 2.7 % 1); amt[i] = amt0[i] = Math.max(0.12, Math.min(1, 0.15 + b * b * 0.9 + (gr - 0.5) * 0.5 + (bt === 3 ? 0.35 : 0))); tone[i] = r(); }
  return { amt, amt0, type, soap, tone };
}
// phun tại (x,y) khung 400×300; trả về lượng bẩn đã rửa
export function spray(D, mask, x, y, tool, press, dt) {
  const R = tool.r, gx0 = Math.max(0, Math.floor((x - R) / CELL)), gx1 = Math.min(GW - 1, Math.floor((x + R) / CELL)), gy0 = Math.max(0, Math.floor((y - R) / CELL)), gy1 = Math.min(GH - 1, Math.floor((y + R) / CELL));
  let got = 0;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) { const i = gy * GW + gx; if (!mask[i] || D.amt[i] <= 0) continue;
    const dx = (gx + 0.5) * CELL - x, dy = (gy + 0.5) * CELL - y, d2 = (dx * dx + dy * dy) / (R * R); if (d2 >= 1) continue;
    const T = TYPES[D.type[i]]; if (tool.soap) { D.soap[i] = Math.min(1, D.soap[i] + dt * 4 * (1 - d2)); continue; }
    let m = T.m; if (T.soap && D.soap[i] > 0.3) m = T.soap; if (T.id === 'rust') m *= tool.rust || 1;
    const dd = Math.min(D.amt[i], tool.k * press * m * (1 - d2) * dt); D.amt[i] -= dd; got += dd; if (D.amt[i] < 0.02) { got += D.amt[i]; D.amt[i] = 0; D.soap[i] = 0; } }
  return got;
}
export function progress(D, mask, nParts) {
  const tot = new Float32Array(nParts), left = new Float32Array(nParts); let T = 0, Lf = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { const p = mask[i] - 1; tot[p] += 1; if (D.amt[i] > 0) left[p] += 0.35 + 0.65 * D.amt[i] / (D.amt0 ? D.amt0[i] || 1 : 1); }
  const parts = []; for (let p = 0; p < nParts; p++) { parts.push(tot[p] ? 1 - left[p] / tot[p] : 1); T += tot[p]; Lf += left[p]; }
  return { all: T ? 1 - Lf / T : 1, parts };
}
// thời gian chuẩn cho sao, theo vòi cơ bản & áp lực 1
export function parFor(D, mask) {
  let work = 0, cells = 0; for (let i = 0; i < mask.length; i++) if (mask[i]) { const T = TYPES[D.type[i]]; work += D.amt[i] / (T.soap || T.m); if (T.soap) work += 0.15; cells++; }
  const rate = Math.PI * (NOZ[0].r / CELL) ** 2 / 2 * NOZ[0].k; const t = work / rate;
  return { p3: Math.round(t * 3 + 8), p2: Math.round(t * 5 + 14), cells };
}
export const starsFor = (time, par) => (time <= par.p3 ? 3 : time <= par.p2 ? 2 : 1);
export const payFor = (job, st) => Math.round((30 + job * 6) * (0.7 + st * 0.3));
