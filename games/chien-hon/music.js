// Chiến Hồn – nhạc nền thích ứng tự tổng hợp (không dùng tệp).
// Nhạc cụ: trống taiko/odaiko, trống shime, mõ gỗ, lục lạc, đàn tranh (Karplus–Strong), sáo trúc, trống bass dây, chiêng, nền drone.
// Mỗi nhạc cụ được dựng sẵn MỘT lần thành AudioBuffer; mỗi nốt chỉ tốn 2 nút (nguồn + gain) → rất nhẹ CPU.
// Lịch phát dùng bộ hẹn giờ nhìn trước (lookahead): bên ngoài gọi pump(đến_thời_điểm) đều đặn, mọi nốt đặt trên đồng hồ AudioContext.
// Cường độ (0–1) điều khiển các lớp: nền → gảy đàn → bộ gõ nhẹ → taiko + bass → odaiko/vê đàn; mỗi lớp tăng/giảm mượt theo nhịp.

const MHZ = (m) => 440 * Math.pow(2, (m - 69) / 12);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// khai báo dạng function (không phải mũi tên) để chép nguyên văn sang Worker dựng mẫu âm (synthSrc)
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function sstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

// ---------- thang ngũ cung ----------
// hijaz: năm âm có quãng 2 tăng (1→4) – màu sa mạc; ryukyu: ngũ cung đảo phương Nam (sáng, trong như pha lê)
const SC = { gong: [0, 2, 4, 7, 9], shang: [0, 2, 5, 7, 10], zhi: [0, 2, 5, 7, 9], yu: [0, 3, 5, 7, 10], hira: [0, 2, 3, 7, 8], in: [0, 1, 5, 7, 8], iwato: [0, 1, 5, 6, 10], hijaz: [0, 1, 4, 7, 8], ryukyu: [0, 4, 5, 7, 11] };
const semis = (sc, d) => { const n = sc.length, o = Math.floor(d / n); return sc[d - o * n] + 12 * o; };

// ---------- chủ đề: mỗi bản đồ một sắc thái ----------
// root: nốt gốc (MIDI) của giọng giai điệu; dr: kiểu trống cơ bản; lead: độ đậm của sáo; drone: độ đậm nền; sw: độ lơi nhịp
// tuỳ chọn: bell: chuông pha lê/chuông chùa điểm đầu ô nhịp (độ đậm); pl: dời quãng tám đàn tranh; fo: dời quãng tám sáo
const THEMES = {
  menu: { root: 62, sc: 'yu', bpm: 68, prog: [0, 0, 3, 2, 0, 0, 4, 3], dr: 'calm', lead: 1, drone: 1, sw: 0.1, seed: 11 },
  temple: { root: 62, sc: 'shang', bpm: 84, prog: [0, 0, 3, 4, 0, 2, 3, 0], dr: 'march', lead: 0.8, drone: 0.7, sw: 0.06, seed: 21 },
  bamboo: { root: 67, sc: 'zhi', bpm: 96, prog: [0, 3, 2, 0, 0, 3, 4, 3], dr: 'march', lead: 1, drone: 0.5, sw: 0.08, seed: 31 },
  roof: { root: 64, sc: 'in', bpm: 104, prog: [0, 0, 1, 0, 3, 3, 2, 1], dr: 'drive', lead: 0.6, drone: 0.6, sw: 0.04, seed: 41 },
  snow: { root: 69, sc: 'hira', bpm: 76, prog: [0, 0, 3, 3, 1, 1, 4, 3], dr: 'calm', lead: 0.9, drone: 0.9, sw: 0.05, seed: 51 },
  volcano: { root: 60, sc: 'iwato', bpm: 112, prog: [0, 0, 1, 0, 3, 2, 1, 0], dr: 'heavy', lead: 0.5, drone: 0.8, sw: 0, seed: 61 },
  storm: { root: 64, sc: 'yu', bpm: 126, prog: [0, 0, 4, 3, 0, 0, 2, 3], dr: 'drive', lead: 0.6, drone: 0.5, sw: 0, seed: 71 },
  sakura: { root: 65, sc: 'gong', bpm: 92, prog: [0, 3, 4, 3, 0, 2, 3, 0], dr: 'march', lead: 1, drone: 0.5, sw: 0.07, seed: 81 },
  void: { root: 61, sc: 'in', bpm: 66, prog: [0, 0, 1, 1, 0, 0, 4, 3], dr: 'calm', lead: 0.7, drone: 1.2, sw: 0.03, seed: 91 },
  // đền mưa đêm: chậm, u buồn, chuông chùa xa giữa tiếng mưa
  shrine: { root: 63, sc: 'in', bpm: 72, prog: [0, 0, 3, 1, 0, 0, 4, 1], dr: 'calm', lead: 1, drone: 1.1, sw: 0.05, seed: 101, bell: 0.5, fo: -12 },
  // phế tích hoàng hôn: thang hijaz, nhịp baladi lơi, sáo dài như gió cát
  desert: { root: 62, sc: 'hijaz', bpm: 98, prog: [0, 0, 1, 0, 3, 2, 1, 0], dr: 'baladi', lead: 1, drone: 0.9, sw: 0.12, seed: 111 },
  // động pha lê: đàn tranh cao, chuông pha lê, nền drone dày, ít trống
  cavern: { root: 68, sc: 'ryukyu', bpm: 80, prog: [0, 3, 0, 2, 0, 3, 4, 1], dr: 'calm', lead: 0.6, drone: 1.3, sw: 0.03, seed: 121, bell: 1, pl: 12 },
  // cổ chiến trường: trống trận dồn mỗi phách, giai điệu trầm hùng
  field: { root: 57, sc: 'shang', bpm: 108, prog: [0, 0, 3, 3, 0, 0, 4, 2], dr: 'war', lead: 0.8, drone: 0.9, sw: 0, seed: 131, fo: -12 },
  // sân võ đường buổi sớm: nhịp luyện tập đều đặn (mõ gõ đếm phách như hô bài quyền), đàn tranh trầm tĩnh, sáo thưa – tập trung, kỷ luật
  dojo: { root: 62, sc: 'zhi', bpm: 88, prog: [0, 0, 2, 3, 0, 0, 4, 2], dr: 'drill', lead: 0.7, drone: 0.6, sw: 0.04, seed: 141, bell: 0.25 }
};
// sắc thái riêng từng đấu trường (tránh nhiều bản đồ cùng một kiểu trống/chuông): đền chiều có chuông chùa, rừng trúc nhịp nhún lơi,
// phố đêm nhịp nghịch phách, đỉnh tuyết chuông pha lê trong, đảo anh đào nhịp hội làng sáng sủa với đàn tranh cao
Object.assign(THEMES.temple, { bell: 0.3 }); Object.assign(THEMES.bamboo, { dr: 'skip', sw: 0.14 }); Object.assign(THEMES.roof, { dr: 'noir' });
Object.assign(THEMES.snow, { bell: 0.45 }); Object.assign(THEMES.sakura, { dr: 'fest', pl: 12 });
const DARK = { gong: 'yu', shang: 'yu', zhi: 'hira', yu: 'hira', hira: 'in', in: 'in', iwato: 'iwato', hijaz: 'in', ryukyu: 'hira' };
const DRUP = { calm: 'march', march: 'drive', drive: 'heavy', heavy: 'heavy', baladi: 'drive', war: 'heavy', drill: 'march', skip: 'drive', noir: 'drive', fest: 'drive' };
function theme(map, boss) {
  const b = THEMES[map] || THEMES.temple; if (!boss) return b;
  return { ...b, sc: DARK[b.sc], bpm: Math.round(Math.max(96, b.bpm * 1.14)), dr: b.dr === 'calm' ? 'drive' : 'heavy', lead: b.lead * 0.8, drone: b.drone, sw: 0, seed: b.seed + 5, boss: 1 };
}

// ---------- mẫu trống 16 nốt móc kép (0–9 = lực) ----------
// o: odaiko (trống cái), t: taiko, k: shime/mõ nhấn, h: lục lạc/shime nhẹ
const DR = {
  calm: { o: '9...............', t: '..........5.....', k: '....3.......3...', h: '' },
  march: { o: '8.......5.......', t: '9.....6.9..5....', k: '....6.......6...', h: '..4...4...4...4.' },
  drive: { o: '9.......8.......', t: '9..7..7.9..7.6..', k: '....8..5....8.5.', h: '4343434343434343' },
  heavy: { o: '9.....7.9.....7.', t: '9..8..8.9.78..8.', k: '....9.......9...', h: '5353535353535353' },
  baladi: { o: '8.......6.......', t: '9.7...8.9...7...', k: '......6.....6.4.', h: '..3...3...3...3.' }, // dum-dum-tek-dum-tek
  war: { o: '9...7...9...7...', t: '9..6..6.9..6.67.', k: '....7.......7...', h: '..4...4...4...4.' }, // trống trận mỗi phách
  drill: { o: '8.......6.......', t: '........7.......', k: '7...5...7...5...', h: '..3...3...3...3.' }, // mõ đếm phách đều như hô bài quyền
  skip: { o: '8.....5.....6...', t: '..6...7...6...5.', k: '....5.......5..4', h: '3.3.3.3.3.3.3.3.' }, // nhún lơi kiểu bước chân trong rừng
  noir: { o: '9.........7.....', t: '......6.....6...', k: '....7.......7..5', h: '..3...3...3...3.' }, // nghịch phách phố đêm
  fest: { o: '7.......6.......', t: '..5.5...7.5.5...', k: '....6.......6...', h: '3.3.3.3.3.3.3.3.' } // nhịp hội xuân
};
const V = (s, i) => (s && s[i] && s[i] !== '.' ? +s[i] / 9 : 0);
// đàn tranh: rải hợp âm (chỉ số âm trong hợp âm ngũ cung)
const ARP_SLOW = [0, 2, 4, 5, 7, 5, 4, 2], ARP_FAST = [0, 4, 2, 4, 5, 4, 2, 4, 0, 4, 2, 4, 7, 5, 4, 2], FAST_MASK = '1111011111110111';
// tiết tấu giai điệu (bước bắt đầu, độ dài theo nốt móc kép)
const CELLS = [[[0, 6], [6, 2], [8, 8]], [[0, 4], [4, 4], [8, 8]], [[0, 12], [12, 4]], [[0, 3], [3, 3], [6, 10]], [[2, 6], [8, 4], [12, 4]], [[0, 8], [8, 6], [14, 2]]];

// ---------- dựng mẫu âm (chạy một lần) ----------
function ks(sr, f, sec, loss, bright, seed) { // Karplus–Strong: dây gảy
  const r = rng(seed), n = Math.ceil(sec * sr), out = new Float32Array(n), N = Math.max(2, Math.round(sr / f + 0.5)), dl = new Float32Array(N); let lp = 0;
  for (let i = 0; i < N; i++) { const w = r() * 2 - 1; lp += bright * (w - lp); dl[i] = lp; }
  let m = 0; for (let i = 0; i < N; i++) m += dl[i]; m /= N; for (let i = 0; i < N; i++) dl[i] -= m;
  let p = 0, hp = 0, prev = 0;
  for (let i = 0; i < n; i++) { const a = dl[p], b = dl[(p + 1) % N]; dl[p] = loss * (0.5 * a + 0.5 * b); p = (p + 1) % N;
    hp = 0.995 * (hp + a - prev); prev = a; out[i] = hp + (i < sr * 0.004 ? (r() * 2 - 1) * 0.25 * (1 - i / (sr * 0.004)) : 0); }
  return { d: out, f: sr / (N - 0.5) }; // bộ lọc trung bình (hiện tại + kế tiếp) làm vòng trễ ngắn đi nửa mẫu
}
function short(d, sr, sec) { const n = Math.ceil(sec * sr), o = d.slice(0, n); fadeEnd(o, sr, sec * 0.6); return o; } // bản ngắn (tắt sẵn) cho nốt nhanh: không cần tự động hoá gain
function fadeEnd(d, sr, sec) { const k = Math.floor(sec * sr); for (let i = 0; i < k && i < d.length; i++) d[d.length - 1 - i] *= i / k; }
function norm(d, pk) { let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= pk / m; return d; }
function drum(sr, f0, sec, dec, bend, slap, over, seed) { // trống da: thân trầm hạ cao độ + tiếng da/dùi (bao hình nhân dồn, không gọi exp mỗi mẫu)
  const r = rng(seed), n = Math.ceil(sec * sr), d = new Float32Array(n); let ph = 0, lp = 0, lp2 = 0, eB = 1, eO = 1, eS = 1, eL = 1, eP = 1;
  const kB = Math.exp(-dec / sr), kO = Math.exp(-dec * 2.6 / sr), kS = Math.exp(-55 / sr), kL = Math.exp(-dec * 1.5 / sr), kP = Math.exp(-28 / sr), w0 = 6.2832 * f0 / sr, at = 0.0015 * sr;
  for (let i = 0; i < n; i++) { ph += w0 * (1 + bend * eP); eP *= kP;
    const w = r() * 2 - 1; lp += 0.22 * (w - lp); lp2 += 0.05 * (lp - lp2);
    let v = Math.sin(ph) * eB + over * Math.sin(ph * 1.59) * eO + slap * (lp - lp2 * 0.6) * eS + 0.25 * lp2 * eL; eB *= kB; eO *= kO; eS *= kS; eL *= kL;
    d[i] = i < at ? v * i / at : v; }
  return norm(d, 0.9);
}
function partials(sr, sec, list, seed, noiseAmt) { // tổng hoạ âm có bao/tắt riêng: [tần số, biên độ, tắt, nở]; dao động bằng phép quay (không gọi sin mỗi mẫu)
  const r = rng(seed), n = Math.ceil(sec * sr), d = new Float32Array(n);
  for (const [f, a, dec, bloom] of list) { const w = 6.2832 * f / sr, c = Math.cos(w), s = Math.sin(w), k = Math.exp(-dec / sr), kb = Math.exp(-(bloom || 0) / sr); let x = 1, y = 0, e = a, eb = 1;
    for (let i = 0; i < n; i++) { d[i] += y * e * (bloom ? 1 - eb : 1); e *= k; eb *= kb; const nx = x * c - y * s; y = x * s + y * c; x = nx; } }
  if (noiseAmt) { let lp = 0, e = noiseAmt; const k = Math.exp(-30 / sr); for (let i = 0; i < n; i++) { lp += 0.3 * (r() * 2 - 1 - lp); d[i] += lp * e; e *= k; } }
  for (let i = 0; i < 64 && i < n; i++) d[i] *= i / 64;
  return norm(d, 0.9);
}
function flute(sr, f, sec, seed) { // sáo trúc: thân hơi thở + vibrato chậm vào + tiếng gió; hoạ âm suy từ sin/cos một lần mỗi mẫu
  const r = rng(seed), n = Math.ceil(sec * sr), d = new Float32Array(n); let ph = 0, b1 = 0, b2 = 0, lp = 0, vib = 1, ch = 0.25, sc = 0.025;
  const w0 = 6.2832 * f / sr, rq = 0.985, cw = 2 * rq * Math.cos(w0), kc = Math.exp(-35 / sr), ks2 = Math.exp(-18 / sr);
  for (let i = 0; i < n; i++) { const t = i / sr;
    if ((i & 31) === 0) vib = 1 + 0.006 * sstep(0.25, 0.9, t) * Math.sin(6.2832 * 5.2 * t);
    ph += w0 * vib * (1 - sc); sc *= ks2; const S = Math.sin(ph), C = Math.cos(ph), S2 = 2 * S * C;
    const tone = S + 0.22 * S2 + 0.07 * S * (3 - 4 * S * S) + 0.03 * 2 * S2 * (1 - 2 * S * S);
    const w = r() * 2 - 1, y = w * (1 - rq) * 6 + cw * b1 - rq * rq * b2; b2 = b1; b1 = y; lp += 0.5 * (w - lp);
    d[i] = (t < 0.07 ? t / 0.07 : 1) * (tone * 0.9 + 0.32 * y + 0.06 * lp) + ch * lp; ch *= kc; }
  fadeEnd(d, sr, 0.15); return norm(d, 0.9);
}
function strings(sr, f, sec, seed) { // dàn dây trầm (cello/viola): 3 bè lệch nhẹ, mỗi bè là bảng sóng răng cưa giới hạn dải + rung tay chậm; thân đàn lọc; tiếng vĩ kéo
  const r = rng(seed), n = Math.ceil(sec * sr), d = new Float32Array(n), N = 2048, tb = new Float32Array(N + 1), K = Math.max(1, Math.min(40, Math.floor(sr * 0.4 / f)));
  for (let k = 1; k <= K; k++) { const a = Math.pow(k, -1.15) * (k % 2 ? 1 : 0.8); for (let i = 0; i <= N; i++) tb[i] += a * Math.sin(6.2832 * k * i / N); }
  const V = [0, -0.0042, 0.0047].map(() => ({ ph: r(), dt: 1 + (r() - 0.5) * 0.009, vp: r() * 6.28, vr: 4.6 + r() * 1.2 }));
  const lp = bqf('lp', Math.min(sr * 0.4, f * 14), 0.6, sr), bp = bqf('bp', f * 4, 0.9, sr), nb = bqf('bp', f * 9, 1.4, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; let x = 0;
    if ((i & 31) === 0) for (const v of V) v.inc = f * v.dt * (1 + 0.0028 * Math.sin(v.vp + 6.2832 * v.vr * t) * Math.min(1, t / 1.2)) / sr;
    for (const v of V) { v.ph += v.inc; v.ph -= Math.floor(v.ph); const p = v.ph * N, j = p | 0; x += tb[j] + (tb[j + 1] - tb[j]) * (p - j); }
    const y = lp(x) + 0.45 * bp(x) + 0.05 * nb(r() * 2 - 1); d[i] = y * Math.min(1, t / 0.25); }
  fadeEnd(d, sr, 1); return norm(d, 0.85);
}
function droneLoop(sr, L) { // nền vòng lặp liền mạch: mọi tần số là bội của 1/L Hz
  const n = Math.round(L * sr), q = (x) => Math.round(x * L) / L, f = q(65.5);
  const list = [[f, 1, 0], [q(f * 2 + 0.25), 0.55, 0], [q(f * 3), 0.22, 0], [q(f * 1.5 + 0.25), 0.5, 0], [q(f * 3 - 0.25), 0.18, 0], [q(f * 4 + 0.5), 0.1, 0], [q(f * 6), 0.05, 0], [q(f * 0.5), 0.15, 0]];
  const d = partials(sr, L, list, 1, 0); d[0] = 0; for (let i = 1; i < 64; i++) d[i] = d[i] * 64 / i; // bỏ đoạn mở dần của partials để vòng lặp liền
  return { d: norm(d, 0.8), f };
}
// ---------- kho tiếng foley (đợt 8): dựng một lần cùng nhạc, mỗi tiếng phát lại chỉ 2–3 nút ----------
// Mọi mẫu là mô hình vật lý giản lược: mode rung riêng của vật liệu (thép, gỗ), chuỗi xung ma sát (vải, da, tuyết, sỏi), thân trầm hạ cao độ (thịt).
// Mỗi loại có nhiều biến thể với hạt giống khác nhau → bên phát chọn ngẫu nhiên, không lặp lại liên tiếp + đổi tốc độ phát nhẹ.
function bqf(type, f, q, sr) { // bộ lọc RBJ hai cực (lp | hp | bp) dạng hàm
  const w = 6.2832 * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al; let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  const B0 = b0 / a0, B1 = b1 / a0, B2 = b2 / a0, A1 = -2 * c / a0, A2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return function (x) { const y = B0 * x + B1 * x1 + B2 * x2 - A1 * y1 - A2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
function fxRing(sr, seed, f0, sec, bright) { // thép chạm thép: mode thanh tự do (1 : 2.76 : 5.40 : 8.93 …) lệch ngẫu nhiên, mode thấp có cặp sinh đôi → ngân lung linh
  const r = rng(seed), R = [1, 2.756, 5.404, 8.933, 13.34, 18.6], list = [];
  for (let i = 0; i < R.length; i++) { const f = f0 * R[i] * (1 + (r() - 0.5) * 0.07); if (f > sr * 0.42) break;
    const a = [0.45, 1, 0.85, 0.6, 0.42, 0.3][i] * (0.55 + r() * 0.6) * (i > 2 ? bright : 1), dec = (i ? 2.4 + i * i * 0.9 : 2.8) + r() * 2.5; // thép mỏng: năng lượng dồn ở mode 2–4 (1.5–5 kHz), mode gốc chỉ làm thân
    list.push([f, a, dec]); if (i < 4) list.push([f * (1 + 0.0009 + r() * 0.0035), a * (0.25 + r() * 0.45), dec * (0.9 + r() * 0.3)]); }
  const d = partials(sr, sec, list, seed, 0), hp = bqf('hp', 2400, 0.7, sr), n = Math.ceil(0.012 * sr);
  for (let i = 0; i < n; i++) d[i] += hp(r() * 2 - 1) * 1.4 * Math.exp(-i / (0.0018 * sr)); // tiếng "chát" tiếp xúc
  fadeEnd(d, sr, sec * 0.3); return norm(d, 0.9);
}
function fxModes(sr, seed, f0, ratios, decs, sec, click, cf) { // gỗ / kim loại nhỏ: vài mode + tiếng gõ
  const r = rng(seed), list = ratios.map((q, i) => [f0 * q * (1 + (r() - 0.5) * 0.05), (i ? 0.6 / i : 1) * (0.6 + r() * 0.5), decs[i] * (0.85 + r() * 0.3)]);
  const d = partials(sr, sec, list, seed, 0), f = bqf('bp', cf || 3000, 0.9, sr), n = Math.ceil(0.01 * sr);
  for (let i = 0; i < n; i++) d[i] += f(r() * 2 - 1) * click * Math.exp(-i / (0.0012 * sr));
  fadeEnd(d, sr, sec * 0.3); return norm(d, 0.9);
}
// thân bị đánh: thịch lồng ngực (sin hạ cao độ) + "bạch" da thịt (ồn lọc thấp, rất nhanh) + khối cơ (ồn dải giữa)
function fxFlesh(sr, seed, f0, slap, sec) {
  const r = rng(seed), n = Math.ceil(sec * sr), d = new Float32Array(n), lp = bqf('lp', 1700 + r() * 1200, 0.8, sr), bp = bqf('bp', 320 + r() * 260, 1.3, sr), lp2 = bqf('lp', 240, 0.7, sr);
  let ph = 0; const k1 = 1 / (0.035 * sr);
  for (let i = 0; i < n; i++) { const t = i / sr, w = r() * 2 - 1; ph += 6.2832 * f0 * (0.68 + 0.8 * Math.exp(-i * k1)) / sr;
    d[i] = 0.8 * Math.sin(ph) * Math.exp(-t * 20) * Math.min(1, t / 0.002) + slap * 1.3 * lp(w) * Math.exp(-t * (85 + seed % 5 * 8)) * Math.min(1, t / 0.0008)
      + 0.8 * bp(w) * Math.exp(-t * 30) + 0.6 * lp2(w) * Math.exp(-t * 18); }
  fadeEnd(d, sr, sec * 0.4); return norm(d, 0.9);
}
// chuỗi xung ma sát (vải sột soạt, da kẽo kẹt, tuyết lạo xạo, sỏi): mật độ λ/giây, biên độ ngẫu nhiên bình phương → vài hạt nổi bật
function crackle(r, n, sr, rate, env, f) { const d = new Float32Array(n), p = rate / sr; for (let i = 0; i < n; i++) { const e = env(i / sr); d[i] = f(r() < p * e ? (r() * 2 - 1) * (0.3 + r() * r() * 2) : (r() * 2 - 1) * 0.04) * e; } return d; }
function bump(t, c, w) { const x = (t - c) / w; return Math.exp(-x * x); }
function fxCloth(sr, seed, sec, heavy) { // vạt áo phất / vải cọ: hai ba "phập" mềm + hạt sột soạt
  const r = rng(seed), n = Math.ceil(sec * sr), w1 = 0.025 + r() * 0.015, c1 = 0.03 + r() * 0.03, c2 = c1 + 0.05 + r() * 0.06, bp = bqf('bp', 1500 + r() * 1800, 0.55, sr), lp = bqf('lp', 420 + r() * 200, 0.7, sr), hp = bqf('hp', 2500, 0.7, sr);
  const env = (t) => bump(t, c1, w1) + 0.7 * bump(t, c2, 0.04) + 0.25 * bump(t, c2 + 0.06, 0.04);
  const cr = crackle(r, n, sr, 900, env, hp), d = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / sr, e = env(t), w = r() * 2 - 1; d[i] = bp(w) * e * 0.9 + lp(w) * e * (heavy ? 1.6 : 0.6) + cr[i] * 0.5; }
  fadeEnd(d, sr, sec * 0.3); return norm(d, 0.9);
}
function fxCreak(sr, seed, sec) { // da bọc chuôi siết: chuỗi xung dính–trượt nhịp 60–150/s qua hai cộng hưởng
  const r = rng(seed), n = Math.ceil(sec * sr), d = new Float32Array(n), b1 = bqf('bp', 700 + r() * 500, 7, sr), b2 = bqf('bp', 1900 + r() * 900, 6, sr);
  let nx = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, e = Math.sin(Math.PI * Math.min(1, t / sec)) ** 1.5; let x = 0;
    if (i >= nx) { x = (0.5 + r()) * e; nx = i + sr / (60 + 90 * e + r() * 25); } d[i] = b1(x) + 0.6 * b2(x); }
  fadeEnd(d, sr, 0.03); return norm(d, 0.9);
}
function fxCut(sr, seed, sec) { // lưỡi cắt qua vải + da: tiếng xé dải cao trượt xuống + hạt ma sát + thịch nhẹ
  const r = rng(seed), n = Math.ceil(sec * sr), hi = bqf('bp', 4200 + r() * 1500, 1.1, sr), mid = bqf('bp', 1500 + r() * 600, 0.9, sr), lp = bqf('lp', 900, 0.7, sr), hp = bqf('hp', 3000, 0.7, sr);
  const L = 0.07 + r() * 0.05, env = (t) => (t < 0.002 ? t / 0.002 : 1) * Math.exp(-t / L), cr = crackle(r, n, sr, 2200, env, hp), d = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / sr, e = env(t), w = r() * 2 - 1, x = Math.min(1, t / (L * 1.4));
    d[i] = hi(w) * e * (1 - x) * 1.3 + mid(w) * e * x * 1.1 + cr[i] * 0.9 + lp(w) * Math.exp(-t * 28) * 0.8; }
  fadeEnd(d, sr, sec * 0.3); return norm(d, 0.9);
}
// bước chân theo nền: đá (gót "cộp" khô + sạn), gỗ (hộp rỗng cộng hưởng), đất (thịch mềm + đất vụn), tuyết (lạo xạo gót–mũi), nước (bì bõm + bọt)
function fxStep(sr, seed, mat) {
  const r = rng(seed), sec = mat === 'snow' ? 0.28 : mat === 'wet' ? 0.24 : 0.19, n = Math.ceil(sec * sr), d = new Float32Array(n), toe = 0.035 + r() * 0.03, w0 = r() * 2 - 1;
  const lp = bqf('lp', mat === 'dirt' ? 380 : 260, 0.7, sr), thump = (t) => Math.exp(-t * (mat === 'stone' ? 70 : 38)) * Math.min(1, t / 0.0025);
  if (mat === 'stone') { const bp = bqf('bp', 2400 + r() * 1400, 1.6, sr), hp = bqf('hp', 3500, 0.7, sr), g = crackle(r, n, sr, 700, (t) => bump(t, toe + 0.03, 0.025), hp);
    for (let i = 0; i < n; i++) { const t = i / sr, w = r() * 2 - 1; d[i] = bp(w) * (Math.exp(-t * 380) + 0.45 * (t > toe ? Math.exp(-(t - toe) * 420) : 0)) * 1.1 + lp(w) * thump(t) * 1.6 + g[i] * 0.5; } }
  else if (mat === 'wood') { const m = fxModes(sr, seed + 7, 150 + r() * 90, [1, 2.31, 3.86, 6.1], [30, 42, 60, 90], sec, 0.9, 2200);
    const bw = bqf('bp', 900 + r() * 500, 0.8, sr); for (let i = 0; i < n; i++) { const t = i / sr, j = i - Math.round(toe * sr), w = r() * 2 - 1; d[i] = 0.6 * m[i] + (j > 0 ? 0.25 * m[j] : 0) + lp(w) * thump(t) * 1.2 + bw(w) * (Math.exp(-t * 160) + (j > 0 ? 0.4 * Math.exp(-j / sr * 200) : 0)) * 0.9; } }
  else if (mat === 'dirt') { const hp = bqf('lp', 2600, 0.7, sr), g = crackle(r, n, sr, 500, (t) => Math.exp(-t * 18) * Math.min(1, t / 0.01), hp);
    for (let i = 0; i < n; i++) { const t = i / sr, w = r() * 2 - 1; d[i] = lp(w) * (thump(t) + 0.4 * (t > toe ? thump(t - toe) : 0)) * 2.2 + g[i] * 0.55; } }
  else if (mat === 'snow') { const bp = bqf('bp', 1800 + r() * 900, 0.6, sr), env = (t) => bump(t, 0.035, 0.03) + 0.8 * bump(t, 0.12 + toe, 0.045), g = crackle(r, n, sr, 2600, env, bp);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] = g[i] * 1.3 + lp(r() * 2 - 1) * thump(t) * 1.2; } }
  else { const bp = bqf('bp', 1300 + r() * 900, 0.7, sr), hp = bqf('hp', 4000, 0.7, sr), nb = 3 + ((r() * 4) | 0), B = [];
    for (let k = 0; k < nb; k++) B.push([0.015 + r() * 0.14, 500 + r() * 1300, 0.008 + r() * 0.02, 0.2 + r() * 0.4]);
    for (let i = 0; i < n; i++) { const t = i / sr, w = r() * 2 - 1; d[i] = bp(w) * Math.exp(-t * 22) * Math.min(1, t / 0.004) * 1.5 + hp(w) * Math.exp(-t * 40) * 0.4 + lp(w) * thump(t) * 1.4; }
    for (const [s, f, L, a] of B) for (let i = Math.floor(s * sr), e = Math.min(n, i + Math.floor(L * 3 * sr)), i0 = i; i < e; i++) { const u = (i - i0) / sr; d[i] += a * Math.sin(6.2832 * f * u * (1 + 40 * u)) * Math.exp(-u / L); } } // bọt nước vỡ: tiếng "bóc" cao độ vút lên
  fadeEnd(d, sr, 0.04); return norm(d, 0.9);
}
function fxWhoosh(sr, seed, f0, q, sec, whistle, low) { // tiếng vung dựng sẵn: lọc dải SVF quét Doppler (dâng lên khi lưỡi lao tới, tụt khi đi qua), tiếng rít hẹp quanh đỉnh, luồng gió trầm cho khối nặng
  const r = rng(seed), n = Math.ceil(sec * sr), d = new Float32Array(n), pk = 0.42 + r() * 0.08; let l1 = 0, b1 = 0, l2 = 0, b2 = 0, lw = 0, F1 = 0, F2 = 0;
  const q1 = 1 / q, q2 = 1 / 9;
  for (let i = 0; i < n; i++) { const u = i / n, sw = u < pk ? 0.62 + (1.28 - 0.62) * Math.pow(u / pk, 1.6) : 1.28 - (1.28 - 0.55) * Math.pow((u - pk) / (1 - pk), 0.7);
    if ((i & 15) === 0) { F1 = 2 * Math.sin(Math.PI * Math.min(0.2, f0 * sw * (1 + 0.04 * Math.sin(u * 40 + seed)) / sr)); F2 = 2 * Math.sin(Math.PI * Math.min(0.2, f0 * 2.9 * sw / sr)); }
    const e = u < pk ? Math.pow(u / pk, 2.2) : Math.pow(1 - (u - pk) / (1 - pk), 1.8), w = r() * 2 - 1;
    l1 += F1 * b1; const h1 = w - l1 - q1 * b1; b1 += F1 * h1;
    let y = b1 * e; if (whistle) { l2 += F2 * b2; const h2 = w - l2 - q2 * b2; b2 += F2 * h2; y += whistle * b2 * Math.pow(e, 3) * 0.35; }
    if (low) { lw += 0.02 * (w - lw); y += low * lw * e * 6; } d[i] = y; }
  return norm(d, 0.9);
}
function fxJobs(sr, D) {
  const F = D.fx = { sw: {}, ring: [], tick: [], flesh: [], cut: [], wood: [], cloth: [], creak: [], step: { stone: [], wood: [], dirt: [], snow: [], wet: [] } }, J = [];
  for (let i = 0; i < 6; i++) J.push(() => { F.ring[i] = fxRing(sr, 300 + i, 420 + i * 47 + (i & 1) * 90, 1.2, i & 1 ? 1 : 0.7); });
  for (let i = 0; i < 3; i++) J.push(() => { F.tick[i] = fxModes(sr, 320 + i, 1900 + i * 520, [1, 2.76, 5.4], [26, 34, 50], 0.3, 0.6, 6000); });
  for (let i = 0; i < 4; i++) J.push(() => { F.flesh[i] = fxFlesh(sr, 340 + i, 118 + i * 13, 0.7 + (i & 1) * 0.5, 0.3); });
  for (let i = 0; i < 4; i++) J.push(() => { F.cut[i] = fxCut(sr, 360 + i, 0.22); });
  for (let i = 0; i < 3; i++) J.push(() => { F.wood[i] = fxModes(sr, 380 + i, 260 + i * 70, [1, 2.57, 4.93, 7.6], [22, 34, 52, 80], 0.34, 1.1, 2600); });
  for (let i = 0; i < 4; i++) J.push(() => { F.cloth[i] = fxCloth(sr, 400 + i, 0.27, i > 1); });
  for (let i = 0; i < 2; i++) J.push(() => { F.creak[i] = fxCreak(sr, 420 + i, 0.32 + i * 0.12); });
  for (const m of ['stone', 'wood', 'dirt', 'snow', 'wet']) J.push(() => { for (let i = 0; i < 4; i++) F.step[m][i] = fxStep(sr, 440 + i * 13 + m.length, m); });
  // tiếng vung: [tần số giữa, Q, độ dài, rít, gió trầm]
  const SWK = { blade: [1500, 2.4, 0.34, 1, 0], pole: [620, 1.6, 0.44, 0.25, 0.25], heavy: [300, 1.2, 0.56, 0, 0.8], hand: [720, 1.3, 0.26, 0, 0.1], kick: [480, 1.2, 0.32, 0, 0.3], chain: [1150, 3, 0.4, 0.7, 0] };
  for (const k in SWK) J.push(() => { const [f, q, L, wh, lo] = SWK[k]; F.sw[k] = [0, 1, 2].map((i) => fxWhoosh(sr, 500 + i * 7 + k.length * 31, f * (0.92 + 0.08 * i), q, L * (0.92 + 0.08 * i), wh, lo)); });
  return J;
}
// ---------- công thức 12 mẫu âm: chỉ tạo Float32Array (thuần số, chạy được cả trong Worker) ----------
function synthJobs(sr, D) {
  const lo = Math.round(sr / 2); D.sr = sr; D.lo = lo; D.pluck = []; // nhạc cụ trầm dựng ở nửa tần số mẫu
  return [
    ...[146.83, 293.66, 587.33].map((f, i) => () => { const k = ks(sr, f, 2.6, 0.9985 - i * 0.0012, 0.55 + i * 0.12, 100 + i); fadeEnd(k.d, sr, 0.3); norm(k.d, 0.9); D.pluck[i] = { b: k.d, f: k.f, s: short(k.d, sr, 0.5), x: short(k.d, sr, 0.2) }; }),
    () => { const k = ks(lo, 73.42, 2.2, 0.9975, 0.3, 120); for (let i = 0; i < k.d.length; i++) k.d[i] *= Math.exp(-1.8 * i / lo); fadeEnd(k.d, lo, 0.5); norm(k.d, 0.9); D.bass = { b: k.d, f: k.f, s: short(k.d, lo, 0.6) }; },
    () => { const k = droneLoop(lo, 4); D.drone = { b: k.d, f: k.f }; },
    () => { const d = drum(sr, 74, 1.1, 5.5, 0.55, 0.55, 0.3, 1); fadeEnd(d, sr, 0.25); D.taiko = d; },
    () => { const d = drum(lo, 47, 2.2, 2.4, 0.4, 0.45, 0.22, 2); fadeEnd(d, lo, 0.4); D.odaiko = d; },
    () => { D.shime = drum(sr, 340, 0.3, 16, 0.3, 1.1, 0.4, 3); D.ka = partials(sr, 0.12, [[1720, 1, 60], [2890, 0.55, 90], [4600, 0.2, 140]], 4, 0.6); },
    () => { const n = Math.ceil(0.09 * sr), d = new Float32Array(n), r = rng(5); let p = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = r() * 2 - 1; d[i] = (w - p) * Math.min(1, t / 0.006) * Math.exp(-t * 55); p = w; } D.shaker = norm(d, 0.9); },
    () => { const d = partials(lo, 4, [[98, 1, 1.15], [147.5, 0.5, 1.3, 6], [204.8, 0.55, 1.05, 3], [238, 0.3, 1.8], [292.6, 0.35, 1.5, 2], [356, 0.18, 2.4, 1.5], [431, 0.14, 2.7, 1], [597, 0.08, 3.2, 1]], 6, 0.5); fadeEnd(d, lo, 1.2); D.gong = d; },
    () => { D.flute = { b: flute(sr, 587.33, 2.6, 7), f: 587.33 }; },
    () => { const d = partials(sr, 2.4, [[1046.5, 1, 2.2], [2886, 0.45, 3.4], [5650, 0.2, 6], [9340, 0.07, 9], [1049.5, 0.5, 2.6]], 8, 0.15); fadeEnd(d, sr, 0.5); D.bell = { b: d, f: 1046.5 }; }, // chuông pha lê: hoạ âm không điều hoà, hai mode gần nhau tạo nhịp phách
    () => { D.cello = { b: strings(lo, 65.41, 6, 9), f: 65.41 }; }, () => { D.viola = { b: strings(sr, 196, 4.5, 10), f: 196 }; },
    ...fxJobs(sr, D)
  ];
}
function mkAll(o, mk) { if (o instanceof Float32Array) return mk(o); const r = Array.isArray(o) ? [] : {}; for (const k in o) r[k] = mkAll(o[k], mk); return r; }
// mảng số → AudioBuffer (luồng chính; chỉ chép dữ liệu, vài ms)
function assemble(ac, D) {
  const sr = D.sr, lo = D.lo, mk = (d, r) => { const b = ac.createBuffer(1, d.length, r || sr); b.getChannelData(0).set(d); return b; };
  return { pluck: D.pluck.map((p) => ({ b: mk(p.b), f: p.f, s: mk(p.s), x: mk(p.x) })), bass: { b: mk(D.bass.b, lo), f: D.bass.f, s: mk(D.bass.s, lo) }, drone: { b: mk(D.drone.b, lo), f: D.drone.f },
    cello: { b: mk(D.cello.b, lo), f: D.cello.f }, viola: { b: mk(D.viola.b), f: D.viola.f }, fx: mkAll(D.fx, mk),
    taiko: mk(D.taiko), odaiko: mk(D.odaiko, lo), shime: mk(D.shime), ka: mk(D.ka), shaker: mk(D.shaker), gong: mk(D.gong, lo), flute: { b: mk(D.flute.b), f: D.flute.f }, bell: { b: mk(D.bell.b), f: D.bell.f } };
}
// Worker từ Blob (không cần tệp/mạng → chạy offline): chép nguyên văn các hàm tổng hợp → mẫu âm giống hệt bản luồng chính.
// done(D) khi xong; done(null) nếu Worker lỗi (gọi bên ngoài tự dựng trên luồng chính). Trả về null nếu không tạo được Worker.
function synthWorker(sr, done) {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return null;
  let w = null, url = null, fin = false; const end = (D) => { if (fin) return; fin = true; try { w && w.terminate(); } catch (e) { /* */ } try { url && URL.revokeObjectURL(url); } catch (e) { /* */ } done(D); };
  try {
    const src = '"use strict";' + [rng, clamp, sstep, ks, short, fadeEnd, norm, drum, partials, flute, droneLoop, strings, bqf, fxWhoosh, fxRing, fxModes, fxFlesh, crackle, bump, fxCloth, fxCreak, fxCut, fxStep, fxJobs, synthJobs].map(String).join('\n') +
      '\nonmessage=function(e){var D={},J=synthJobs(e.data,D),tr=[];for(var i=0;i<J.length;i++)J[i]();(function walk(o){for(var k in o){var v=o[k];if(v instanceof Float32Array)tr.push(v.buffer);else if(v&&typeof v==="object")walk(v);}})(D);postMessage(D,tr);};';
    url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); w = new Worker(url);
    w.onmessage = (e) => end(e.data && e.data.pluck && e.data.pluck.length === 3 ? e.data : null); w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); end(null); };
    w.postMessage(sr);
    setTimeout(() => end(null), 20000); // Worker treo (hiếm) → dựng tại chỗ
  } catch (e) { end(null); return null; }
  return w;
}
// vang phòng gỗ lớn: mạng trễ hồi tiếp 4 nhánh (ma trận Householder, lọc thấp trong vòng → đuôi tối dần), ~2.5% CPU so với ~8% của ConvolverNode
export function makeReverb(ac, dest, rt) {
  const inp = ac.createGain(), out = ac.createGain(), mix = ac.createChannelMerger(2), neg = ac.createGain(), L = [0.0431, 0.0539, 0.0617, 0.0713], avg = 0.058;
  const fb = Math.pow(10, -3 * avg / (rt || 1.7)); neg.gain.value = -0.5 * fb; inp.gain.value = 0.35; out.gain.value = 0.9;
  const ds = L.map((dt, i) => { const d = ac.createDelay(0.1), f = ac.createBiquadFilter(), g = ac.createGain(); d.delayTime.value = dt; f.type = 'lowpass'; f.frequency.value = 3600 - i * 300; f.Q.value = 0.5; g.gain.value = fb;
    inp.connect(d); d.connect(f); f.connect(g); f.connect(neg); f.connect(mix, 0, i & 1); return [d, g]; });
  for (const [d, g] of ds) { g.connect(d); neg.connect(d); }
  mix.connect(out); out.connect(dest); return inp;
}

export class Music {
  // dry/wet: nút đích (đã gắn âm lượng nhạc bên ngoài); wet đi vào bộ vang dùng chung
  constructor(ac, dry, wet) {
    this.ac = ac; const g = () => ac.createGain();
    this.fade = g(); this.duckG = g(); this.lp = ac.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 16000; this.lp.Q.value = 0.5;
    this.hp = ac.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 38; this.hp.Q.value = 0.6; // bỏ siêu trầm (trống cái/drone) – trầm vẫn chắc mà không ù
    this.fade.connect(this.duckG); this.duckG.connect(this.lp); this.lp.connect(this.hp); this.hp.connect(dry);
    this.wfade = g(); this.wfade.connect(wet); this.wHi = g(); this.wHi.gain.value = 0.55; this.wLo = g(); this.wLo.gain.value = 0.2; this.wHi.connect(this.wfade); this.wLo.connect(this.wfade);
    const pans = (to) => [-0.42, 0, 0.42].map((p) => { if (!ac.createStereoPanner) return to; const s = ac.createStereoPanner(); s.pan.value = p; s.connect(to); return s; });
    this.pan = pans(this.fade); this.sBus = g(); this.sBus.gain.value = 1.6; this.sBus.connect(this.duckG); this.sPan = pans(this.sBus); this.sWet = g(); this.sWet.gain.value = 0.5; this.sWet.connect(wet); // nhạc hiệu đi đường riêng, không bị tắt dần theo vòng nhạc
    this.fade.gain.value = 0; this.wfade.gain.value = 0;
    this.B = null; this.mode = 'off'; this.th = null; this.key = ''; this.want = null; this.nextT = 0; this.step = 0; this.bar = 0;
    this.I = 0; this.act = 0; this.lv = { perc: 0, taiko: 0, big: 0, lead: 0, trem: 0 }; this.ph2 = 0; this.boss = 0; this.bossF = 1; this.hp = 1; this.map = 'temple'; this.notes = 0;
  }
  // dựng mẫu âm: ưu tiên Worker (tổng hợp Float32 ngoài luồng chính → trận đầu không khựng); không có Worker thì rải 12 việc nhỏ qua nhiều lượt hẹn giờ.
  // build() làm hết ngay trên luồng chính (kiểm thử, nhạc hiệu khi mẫu chưa sẵn).
  _done(D) { if (this.B) return; this.B = assemble(this.ac, D); this.jq = null; this.D0 = null; /* bỏ mảng số thô sau khi đã chép vào AudioBuffer (đỡ RAM trên điện thoại) */ const c = this.cbs || []; this.cbs = null; c.forEach((f) => f()); }
  build() { if (this.B) return; const D = this.D0 || (this.D0 = {}); if (!this.jq) this.jq = synthJobs(this.ac.sampleRate, D); while (this.jq.length) this.jq.shift()(); this._done(D); }
  prep(cb) { if (this.B) { if (cb) cb(); return; } if (cb) this.cbs = (this.cbs || []).concat(cb); if (this.jq || this.wk) return;
    const local = () => { if (this.B || this.jq) return; const D = this.D0 || (this.D0 = {}); this.jq = synthJobs(this.ac.sampleRate, D);
      const run = () => { if (this.B) return; const t = performance.now(); while (this.jq.length && performance.now() - t < 8) this.jq.shift()(); if (this.jq.length) setTimeout(run, 0); else this._done(D); };
      setTimeout(run, 0); };
    this.wk = synthWorker(this.ac.sampleRate, (D) => { this.wk = null; if (D) this._done(D); else local(); });
    if (!this.wk) local(); }
  // ---------- điều khiển ----------
  setMode(mode, opt, at) { // 'menu' | 'fight' | 'off'
    const ac = this.ac, t = Math.max(at || 0, ac.currentTime); opt = opt || {};
    if (mode === 'off') { this.pend = null; if (this.mode === 'off') return; this.mode = 'off'; this._fade(0, t, 0.25); this._dronestop(t + 1.2); return; }
    if (!this.B) { this.mode = 'off'; this.pend = [mode, opt]; this.prep(() => { if (this.pend) { const [m, o] = this.pend; this.pend = null; this.setMode(m, o); } }); return; }
    this.pend = null; if (opt.map) this.map = opt.map; this.boss = opt.boss ? 1 : 0; this.bossSeen = this.boss ? ac.currentTime : 0; this.ph2 = 0; this.bossF = 1;
    const th = mode === 'menu' ? THEMES.menu : theme(this.map, this.boss), key = mode + this.map + this.boss;
    if (this.mode === mode && this.key === key) { this._fade(1, t, 0.4); return; }
    const was = this.mode !== 'off'; this.mode = mode; this.act = mode === 'fight' ? 0.15 : 0;
    const t0 = was ? t + 0.45 : t + 0.05; if (was) this._fade(0, t, 0.12);
    this._apply(th, key, t0); this.nextT = t0; this.step = 0; this.bar = 0; this.I = this._target(); for (const k in this.lv) this.lv[k] = 0;
    this._fade(1, t0, mode === 'menu' ? 1.2 : 0.05);
    if (mode === 'fight') { this._hit('odaiko', t0, 0.9, 1, 1, 1); this._hit('gong', t0, 0.32, this.boss ? 0.85 : 1, 1, 2); }
  }
  hint(o) { // trùm còn bao nhiêu máu, người chơi còn bao nhiêu máu, bản đồ (phiêu lưu đổi vùng)
    if (this.mode !== 'fight') return;
    const now = this.ac.currentTime; if (o.boss != null) this.bossSeen = now; this.hp = o.hp != null ? o.hp : 1;
    const boss = o.boss != null || (this.boss && now - (this.bossSeen || 0) < 4) ? 1 : 0; if (o.boss != null) this.bossF = o.boss; // trùm vừa gục: giữ nhạc trùm thêm 4s (không đổi bài giữa lúc hạ gục)
    if (o.map && o.map !== this.map) { this.map = o.map; }
    if (boss !== this.boss) { this.boss = boss; this.ph2 = 0; }
    if (this.boss && !this.ph2 && this.bossF < 0.5) this.ph2 = 1;
    const key = 'fight' + this.map + this.boss; if (key !== this.key) this.want = { th: theme(this.map, this.boss), key };
  }
  bump(x) { if (this.mode === 'fight') this.act = Math.min(1, this.act + x); }
  duck(k, t) { const g = this.duckG.gain; t = Math.max(t || 0, this.ac.currentTime); if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - clamp(k, 0, 0.6), t, 0.006); g.setTargetAtTime(1, t + 0.06 + k * 0.1, 0.22); }
  sting(kind, at) { // nhạc hiệu thắng / thua
    this.build(); const t = Math.max(at || 0, this.ac.currentTime) + 0.3; if (this.mode !== 'off') { this.mode = 'off'; this._fade(0, this.ac.currentTime, 0.06); } this._dronestop(this.ac.currentTime);
    const S = this.B, keep = [this.pan, this.wHi, this.wLo]; this.pan = this.sPan; this.wHi = this.wLo = this.sWet;
    const pk = (m, tt, v, pan, len) => this._pitched(S.pluck, m, tt, v, pan, 2, len || 1.6);
    if (kind === 'win') { const sc = SC.gong, r = 62;
      for (let i = 0; i < 10; i++) this._hit('taiko', t + 0.62 * (1 - Math.pow(1 - i / 10, 1.6)), 0.25 + i * 0.06, 1.02 + i * 0.01, 1, 0);
      this._hit('odaiko', t + 0.72, 1, 1, 1, 1); this._hit('gong', t + 0.72, 0.55, 1.25, 1, 2); this._hit('taiko', t + 0.72, 0.8, 1, 1, 1);
      for (let i = 0; i < 11; i++) pk(r - 12 + semis(sc, i), t + 0.3 + i * 0.035, 0.22 + i * 0.03, i % 3);
      [0, 2, 4, 5].forEach((d, i) => pk(r + semis(sc, d), t + 0.72 + i * 0.012, 0.5, i % 3, 2.4));
      this._flute(r + 12, t + 0.75, 1.6, 0.4, 1); this._flute(r + 12 + 7, t + 0.75, 1.6, 0.2, 2);
      this._pitched(S.bass, r - 24, t + 0.72, 0.7, 1, 0, 2);
    } else { const r = 57;
      this._hit('odaiko', t, 0.7, 0.92, 1, 1); this._hit('gong', t + 0.05, 0.35, 0.78, 1, 2);
      [[r + 12, 0.3, 0.6], [r + 13, 0.95, 0.5], [r + 8, 1.55, 0.5], [r + 7, 2.1, 1.6]].forEach(([m, dt, d]) => this._flute(m, t + dt, d, 0.32, 1));
      this._pitched(S.bass, r - 24, t + 2.1, 0.6, 1, 0, 2.2); this._hit('odaiko', t + 2.1, 0.45, 0.85, 1, 1);
      [0, 7, 12, 13].forEach((s, i) => pk(r - 12 + s, t + 2.1 + i * 0.05, 0.22, i % 3, 2));
    }
    [this.pan, this.wHi, this.wLo] = keep; return t;
  }
  // ---------- lịch phát ----------
  pump(until) {
    if (this.mode === 'off' || !this.th) return 0; const ac = this.ac; let n = 0;
    if (this.nextT < ac.currentTime - 0.05) { const sd = this._sd(); while (this.nextT < ac.currentTime) { this.nextT += sd; this._adv(); } } // tab bị nghẽn: bỏ nốt đã trễ, giữ nhịp
    while (this.nextT < until) { const sd = this._sd(); this._tick(this.nextT, sd); this.nextT += sd; this._adv(); n++; }
    return n;
  }
  _sd() { return 60 / (this.th.bpm + (this.ph2 === 2 ? 8 : 0)) / 4; }
  _adv() { if (++this.step >= 16) { this.step = 0; this.bar++; } }
  _target() {
    if (this.mode === 'menu') return 0.12;
    let I = this.boss ? 0.5 : 0.24; I += 0.55 * this.act; if (this.ph2 === 2) I += 0.22; if (this.boss && this.bossF < 0.2) I += 0.12; if (this.hp < 0.3) I += 0.1;
    return clamp(I, 0, 1);
  }
  _apply(th, key, t) { this.th = th; this.key = key; this.want = null; this.dr = th.dr; this.motif = this._motif(th, 0); this.rest = false;
    this._dronestop(t + 0.3); const D = this.B.drone, s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = D.b; s.loop = true; s.playbackRate.value = MHZ(th.root - 24) / D.f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11 * th.drone, t + 2.5); s.connect(g); g.connect(this.pan[1]); g.connect(this.wLo); s.start(t); this.dr0 = { s, g }; }
  _dronestop(t) { const d = this.dr0; if (!d) return; this.dr0 = null; d.g.gain.cancelScheduledValues(t); d.g.gain.setTargetAtTime(0, t, 0.3); d.s.stop(t + 2); }
  _fade(v, t, tau) { for (const g of [this.fade.gain, this.wfade.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, tau); } }
  _motif(th, v) { // 4 ô nhịp giai điệu: câu hỏi – nhắc lại biến tấu – trả lời về chủ âm; v = số biến tấu (đổi mỗi 16 ô nhịp → không lặp y hệt suốt trận dài)
    const r = rng(th.seed + 977 * (v || 0)), pick = (a) => a[Math.floor(r() * a.length)], c1 = pick(CELLS), c2 = pick(CELLS), bars = [c1, c2, c1, [[0, 6], [6, 10]]];
    let d = 5 + Math.floor(r() * 3); const out = [];
    bars.forEach((cell, b) => { const ch = th.prog[b] || 0; out.push(cell.map(([s, l], i) => {
      if (b === 3 && i === cell.length - 1) d = 5 + ch; else if (i === 0) d = clamp(5 + ch + pick([0, 2, 2, 4]) - (ch > 2 ? 5 : 0), 3, 9); else d = clamp(d + pick([-2, -1, -1, 1, 1, 2]), 3, 9);
      return [s, l, d]; })); });
    // đàn tranh thưa: mỗi ô nhịp 1–3 nốt rời (bước, bậc trong hợp âm, lực) – nhiều khoảng lặng cho không gian
    this.pk = [0, 1, 2, 3].map((b) => { const n = b === 3 ? 1 : 1 + Math.floor(r() * 2.6), o = [[0, pick([0, 0, 2]), 0.3]]; let st = 0;
      for (let i = 1; i < n; i++) { st += pick([4, 6, 6, 8]); if (st > 13) break; o.push([st, pick([2, 4, 5, 7]), 0.16 + r() * 0.08]); } return o; });
    return out;
  }
  _tick(t, sd) {
    const th = this.th, s = this.step, bar = this.bar, phr = bar & 3, lv = this.lv, menu = this.mode === 'menu';
    if (s === 0) { // đầu ô nhịp: cập nhật cường độ, đổi chủ đề/kiểu trống ở ranh giới câu
      this.act *= Math.exp(-sd * 16 / 6); this.I += (this._target() - this.I) * (1 - Math.exp(-sd * 16 / 1.8));
      if (this.want && (phr === 0 || this.want.th.boss !== th.boss)) { this._apply(this.want.th, this.want.key, t); this.bar = 0; this._hit('gong', t, 0.26, 0.9, 1, 2); this._hit('odaiko', t, 0.7, 1, 1, 1); return this._tick(t, sd); }
      if (phr === 0) this.dr = this.I > 0.66 ? DRUP[th.dr] : th.dr;
      if (this.ph2 === 1 && phr === 0) { this.ph2 = 2; this._hit('gong', t, 0.36, 1.06, 1, 2); }
      if ((bar & 15) === 0 && bar) this.motif = this._motif(th, bar >> 4);
      // đoạn "thở": 4 ô cuối mỗi 16 ô khi trận chưa căng – chỉ còn dây trầm + nền + trống cái, tai được nghỉ
      this.rest = !menu && (bar & 15) >= 12 && this.I < 0.6;
      if (!(bar & 1)) this._strings(t, sd * 32, th, bar);
    }
    const I = this.I, rest = this.rest, k = 1 - Math.exp(-sd / 1.6), lead4 = menu ? (bar >> 2) & 1 : ((bar >> 2) & 3) === 1 && I < 0.72;
    const tgt = { perc: rest ? 0 : sstep(0.2, 0.42, I), taiko: rest ? 0 : sstep(0.3, 0.5, I), big: sstep(0.6, 0.82, I), lead: rest ? 0 : th.lead * (lead4 ? 1 : 0), trem: this.ph2 === 2 && this.bossF < 0.25 ? 1 : 0 };
    for (const key in lv) lv[key] += (tgt[key] - lv[key]) * k;
    const sc = SC[th.sc], root = th.root + (this.ph2 === 2 ? 1 : 0), ch = th.prog[bar % th.prog.length], hum = () => (Math.random() - 0.5) * 0.008, pr = root - 12 + (th.pl || 0);
    const tt = t + (s & 1 ? th.sw * sd : 0), P = DR[this.dr], fill = phr === 3 && s >= 8 && (bar & 7) === 7 && I > 0.45 && !rest;
    // trống: trống cái là xương sống (thưa ở cường độ thấp), taiko/shime vào dần; lục lạc chỉ khi trận thật căng
    if (lv.big > 0.03) { const v = V(P.o, s) || (this.hp < 0.3 && s === 2 ? 0.5 : 0); if (v) this._hit('odaiko', tt + hum(), v * (0.35 + 0.65 * lv.big) * 0.85, 1, 1, 1); }
    else if (s === 0 && (bar & 1) === 0) this._hit('odaiko', tt, menu ? 0.42 : 0.5, 1, 1, 1);
    else if (!menu && !rest && s === 8 && (bar & 3) === 3 && I > 0.18) this._hit('odaiko', tt, 0.3, 1.04, 1, 1);
    if (lv.taiko > 0.03) { const v = fill ? 0.3 + (s - 8) * 0.07 : V(P.t, s); if (v) this._hit('taiko', tt + hum(), v * lv.taiko * 0.72, 0.97 + Math.random() * 0.06, s & 2 ? 0 : 2, 0); }
    if (lv.perc > 0.03) { const vk = V(P.k, s), vh = I > 0.72 ? V(P.h, s) : 0;
      if (vk) this._hit(I > 0.55 ? 'shime' : 'ka', tt + hum(), vk * lv.perc * 0.36, 0.98 + Math.random() * 0.04, 2, 0);
      if (vh && (s & 3) === 2) this._hit('shime', tt + hum(), vh * lv.perc * 0.09, 1.04 + Math.random() * 0.08, 0, 0); }
    else if (menu && s === 12 && (bar & 3) === 1) this._hit('ka', tt, 0.08, 1, 2, 2);
    // bass dây gảy trầm: chỉ khi taiko đã vào
    if (lv.taiko > 0.05 && (s === 0 || (s === 10 && I > 0.5)) && !(phr === 3 && s === 10)) this._pitched(this.B.bass, root - 24 + semis(sc, ch), tt, (s ? 0.36 : 0.5) * lv.taiko, 1, 0, s ? 0.5 : 0.9);
    // đàn tranh: thấp → nốt rời thưa; vừa → rải chậm nửa ô nhịp; cao → rải nhanh nhưng nhỏ, chỉ nửa sau câu
    const leadOn = lv.lead > 0.1, pv = leadOn ? 0.6 : 1;
    if (I < 0.45 || menu || rest) { for (const [st, dd, vv] of this.pk[phr]) if (st === s) this._pitched(this.B.pluck, pr + semis(sc, ch + dd), tt + hum(), vv * pv, (s >> 2) % 3, 2, 1.6); }
    else if (I < 0.74) { if (!(s & 1) && (s < 8 || phr & 1)) { const d = ch + ARP_SLOW[s >> 1]; this._pitched(this.B.pluck, pr + semis(sc, d), tt + hum(), (s % 8 === 0 ? 0.28 : 0.16) * pv, (s >> 1) % 3, 2, s % 8 === 0 ? 1.6 : 0.9); } } // nốt đầu phách ngân dài, nốt rải giữa dùng bản ngắn (đỡ số giọng đồng thời)
    else if (FAST_MASK[s] === '1' && phr >= 2) { const d = ch + ARP_FAST[s]; this._pitched(this.B.pluck, pr + semis(sc, d), tt + hum(), (s % 4 === 0 ? 0.24 : 0.12) * pv, s % 3, 1, 0.7); }
    // chuông: điểm nốt hợp âm ở đầu ô nhịp (động pha lê thêm nốt rơi lác đác ở phách lẻ)
    if (th.bell && this.B.bell && (s === 0 ? (bar & 1) === 0 || th.bell >= 1 : th.bell >= 1 && s === 10 && Math.random() < 0.3)) this._pitched(this.B.bell, root + 12 + semis(sc, ch + (s ? 2 + ((Math.random() * 3) | 0) : 0)), tt, th.bell * (s ? 0.05 : 0.08) * (1 - 0.5 * I), s ? 0 : 2, 2, 2);
    if ((bar & 15) === 15 && s === 15 && !this.want && I > 0.3) { const tg = root + semis(sc, th.prog[0]), d0 = 5; for (let i = 0; i < 5; i++) this._pitched(this.B.pluck, tg - 12 + semis(sc, d0 - 5 + i), t + sd - (5 - i) * 0.036, 0.1 + i * 0.03, i % 3, 2, 0.9); }
    if (lv.trem > 0.05 && (s & 3) !== 3) this._pitched(this.B.pluck, root + semis(sc, ch + 4), tt, (s & 1 ? 0.08 : 0.12) * lv.trem, 2, 0, 0.2); // vê đàn (tỳ bà) khi trùm sắp gục
    // sáo: chỉ một câu trong bốn (menu: một trong hai) – giai điệu là điểm nhấn, không phải nền liên tục
    if (leadOn) { const cell = this.motif[phr]; for (const [st, len, d] of cell) if (st === s) this._flute(root + (th.fo || 0) + semis(sc, d), tt, len * sd * 0.95, 0.2 * lv.lead, 1); }
  }
  // dây trầm ngân dài 2 ô nhịp: cello giữ âm gốc hợp âm, viola bậc trên (mở rộng khi trận căng); vĩ vào chậm, buông chậm, gối lên nhau
  _strings(t, dur, th, bar) {
    const B = this.B; if (!B.cello) return; const sc = SC[th.sc], root = th.root + (this.ph2 === 2 ? 1 : 0), ch = th.prog[bar % th.prog.length], I = this.I, menu = this.mode === 'menu';
    const v = (menu ? 0.13 : 0.11 + 0.17 * I) * (th.str || 1);
    this._bow(B.cello, root - 24 + semis(sc, ch), t, dur, v, 1);
    if (menu || I > 0.6 || (bar & 6) === 6) this._bow(B.viola, root - 12 + semis(sc, ch + (bar & 4 ? 2 : 3)), t + 0.12, dur, v * 0.55, bar & 2 ? 0 : 2);
    if (I > 0.62) this._bow(B.cello, root - 12 + semis(sc, ch), t, dur, v * 0.5, 1);
  }
  _bow(smp, m, t, dur, v, pan) {
    const rate = MHZ(m) / smp.f, d = Math.min(dur + 0.6, smp.b.duration / rate - 0.4), a = Math.min(1.1, d * 0.35), s = this.ac.createBufferSource(), g = this.ac.createGain();
    s.buffer = smp.b; s.playbackRate.value = rate; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + d - 0.7); g.gain.setTargetAtTime(0.0001, t + d - 0.7, 0.3);
    s.connect(g); this._out(g, pan, 1); s.start(t); s.stop(t + d + 0.6); this.notes++;
  }
  // ---------- phát một nốt (2 nút) ----------
  _out(g, pan, wet) { g.connect(this.pan[pan]); if (wet === 2) g.connect(this.wHi); else if (wet === 1) g.connect(this.wLo); }
  _hit(name, t, v, rate, pan, wet) {
    const b = this.B[name], s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; s.playbackRate.value = rate || 1; g.gain.value = v;
    s.connect(g); this._out(g, pan == null ? 1 : pan, wet); s.start(Math.max(t, 0)); this.notes++;
  }
  // nốt có cao độ: chọn mẫu gần nhất (đổi tốc độ phát), len ≤ 1s dùng bản ngắn; gain hằng số, nguồn tự hết theo mẫu → không có tự động hoá nào
  _pitched(set, m, t, v, pan, wet, len) {
    const f = MHZ(m), smp = Array.isArray(set) ? set.reduce((a, b) => (Math.abs(Math.log(b.f / f)) < Math.abs(Math.log(a.f / f)) ? b : a)) : set;
    const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = len <= 0.3 && smp.x ? smp.x : len <= 1 ? smp.s : smp.b; s.playbackRate.value = f / smp.f; g.gain.value = v;
    s.connect(g); this._out(g, pan, wet); s.start(t); this.notes++;
  }
  _flute(m, t, dur, v, pan) {
    const smp = this.B.flute, s = this.ac.createBufferSource(), g = this.ac.createGain(), rate = MHZ(m) / smp.f, d = Math.min(dur, smp.b.duration / rate - 0.3), a = Math.min(0.09, d * 0.3);
    s.buffer = smp.b; s.playbackRate.setValueAtTime(rate * 0.985, t); s.playbackRate.linearRampToValueAtTime(rate, t + 0.09);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - 0.05)); g.gain.setTargetAtTime(0, t + Math.max(a, d - 0.05), 0.09);
    s.connect(g); this._out(g, pan, 2); s.start(t); s.stop(t + d + 0.5); this.notes++;
  }
}
