// Thử Thách Trí Tuệ – bộ sinh câu đố thuần (có kiểm thử). Mỗi màn sinh từ hạt giống cố định: cùng thể loại/độ khó/màn luôn ra cùng câu đố.
export const CATS = ['cipher', 'safe', 'seq', 'emoji', 'matrix', 'lights', 'nono', 'pipes'];
export const LEVELS = 30;
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function seedOf(cat, d, lv, extra = 0) { let h = 2166136261; for (const ch of cat + ':' + d + ':' + lv + ':' + extra) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pk = (r, a) => a[Math.floor(r() * a.length)];
function shuf(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- 1. Mật mã chữ ----------
export const WORDS = {
  vi: {
    animal: ['MEO', 'CHO', 'VIT', 'TRAU', 'HEO', 'THO', 'KHI', 'VOI', 'GAU', 'CUU', 'NGUA', 'CHIM', 'RUA', 'CUA', 'TOM', 'ONG', 'BUOM', 'KIEN', 'NHEN', 'CHUOT', 'SOC', 'CHUON'],
    fruit: ['CAM', 'CHUOI', 'XOAI', 'NHO', 'TAO', 'MIT', 'OI', 'DAO', 'MAN', 'CHANH', 'BUOI', 'LUU', 'NA', 'DUA', 'VAI', 'NHAN', 'KHE', 'COC'],
    nature: ['MUA', 'GIO', 'NANG', 'MAY', 'SAO', 'TRANG', 'BIEN', 'SONG', 'NUI', 'RUNG', 'HOA', 'CAY', 'DAT', 'SUOI', 'DOI', 'TUYET', 'SAM', 'BAO', 'SUONG', 'CO'],
    thing: ['BUT', 'SACH', 'GHE', 'BAN', 'CUA', 'DEN', 'XE', 'TAU', 'KEO', 'BANH', 'SUA', 'TRA', 'CHEN', 'THUYEN', 'MU', 'AO', 'GIAY', 'DEP', 'KINH', 'TUI', 'DIEN', 'GOI', 'CHAN']
  },
  en: {
    animal: ['CAT', 'DOG', 'FOX', 'OWL', 'BEAR', 'LION', 'TIGER', 'ZEBRA', 'HORSE', 'MOUSE', 'RABBIT', 'PANDA', 'SHEEP', 'GOAT', 'FROG', 'SNAKE', 'WHALE', 'SHARK', 'EAGLE', 'DUCK'],
    fruit: ['APPLE', 'PEAR', 'LEMON', 'MANGO', 'GRAPE', 'PEACH', 'MELON', 'CHERRY', 'BANANA', 'ORANGE', 'KIWI', 'PLUM', 'LIME', 'FIG', 'BERRY'],
    nature: ['RAIN', 'WIND', 'SUN', 'MOON', 'STAR', 'CLOUD', 'RIVER', 'OCEAN', 'FOREST', 'STONE', 'SNOW', 'STORM', 'LAKE', 'HILL', 'LEAF', 'FLOWER'],
    thing: ['BOOK', 'PEN', 'CHAIR', 'TABLE', 'DOOR', 'LAMP', 'CLOCK', 'PHONE', 'TRAIN', 'PLANE', 'BOAT', 'HOUSE', 'KEY', 'CUP', 'BAG', 'SHOE', 'HAT', 'BELL']
  }
};
export const PHRASES = {
  vi: ['MAT TROI', 'CAU VONG', 'BAU TROI', 'HOA SEN', 'CON MEO', 'BAN BE', 'GIA DINH', 'QUE HUONG', 'MUA XUAN', 'TRUNG THU', 'BIEN XANH', 'NUI CAO', 'CA VANG', 'CHIM SE', 'MUA HE', 'GIO MAY', 'TRANG SAO', 'BANH MI', 'CA PHE', 'AO DAI'],
  en: ['GOOD LUCK', 'BLUE SKY', 'SWEET HOME', 'BEST FRIEND', 'SECRET CODE', 'TIME FLIES', 'RED APPLE', 'BIG CITY', 'GREEN TEA', 'NIGHT OWL', 'SUN RISE', 'SNOW BALL', 'STAR LIGHT', 'HAPPY CAT', 'OPEN DOOR', 'MAGIC KEY']
};
export const TOPIC_NAMES = { animal: ['Con vật', 'Animal'], fruit: ['Trái cây', 'Fruit'], nature: ['Thiên nhiên', 'Nature'], thing: ['Đồ vật', 'Object'], phrase: ['Cụm từ', 'Phrase'] };
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const caesar = (s, k) => s.replace(/[A-Z]/g, (c) => A[(A.indexOf(c) + k + 260) % 26]);
export const atbash = (s) => s.replace(/[A-Z]/g, (c) => A[25 - A.indexOf(c)]);
export const a1z26 = (s) => s.split(' ').map((w) => [...w].map((c) => A.indexOf(c) + 1).join('-')).join(' / ');
export const norm = (s) => String(s).toUpperCase().replace(/[^A-Z]/g, '');
export function genCipher(d, lv, lang = 'vi') {
  const r = rng(seedOf('cipher', d, lv, lang)), W = WORDS[lang] || WORDS.vi;
  let topic = pk(r, Object.keys(W)), ans = pk(r, W[topic]);
  const long = (min) => { for (let i = 0; i < 30 && ans.length < min; i++) { topic = pk(r, Object.keys(W)); ans = pk(r, W[topic]); } };
  let kind, text, info = {};
  if (d === 0) {
    if (lv < 12) { kind = 'a1'; text = a1z26(ans); }
    else if (lv < 22) { kind = 'rev'; long(4); text = [...ans].reverse().join(''); }
    else { kind = 'a1'; long(5); text = a1z26(ans); }
  } else if (d === 1) {
    const m = lv % 3;
    if (m === 0) { kind = 'caesar'; long(4); info.k = ri(r, 1, 3 + Math.floor(lv / 10)); text = caesar(ans, info.k); }
    else if (m === 1) { kind = 'atbash'; long(4); text = atbash(ans); }
    else { kind = 'a1rev'; long(4); text = a1z26([...ans].reverse().join('')); }
  } else {
    if (lv >= 15 && lv % 2) { ans = pk(r, PHRASES[lang] || PHRASES.vi); topic = 'phrase'; }
    else long(5);
    const m = lv % 3;
    if (m === 0) { kind = 'caesar?'; info.k = ri(r, 2, 12); text = caesar(ans, info.k); info.reveal = 0; }
    else if (m === 1) { kind = 'caesar'; info.k = -ri(r, 2, 9); text = caesar(ans, info.k); }
    else { kind = 'atbashrev'; text = atbash(ans.split(' ').map((w) => [...w].reverse().join('')).join(' ')); }
  }
  return { kind, text, ans, topic, ...info };
}

// ---------- 2. Mã két sắt (đoán mã) ----------
export function genSafe(d, lv, attempt = 0) {
  const r = rng(seedOf('safe', d, lv, attempt));
  const cfg = d === 0 ? { len: 3, base: lv < 15 ? 6 : 8, rep: false, tries: 10 } : d === 1 ? { len: 4, base: 8, rep: lv >= 15, tries: 10 } : lv < 15 ? { len: 4, base: 10, rep: true, tries: 9 } : { len: 5, base: 10, rep: false, tries: 10 };
  const code = []; while (code.length < cfg.len) { const v = Math.floor(r() * cfg.base); if (cfg.rep || !code.includes(v)) code.push(v); }
  return { ...cfg, code };
}
export function feedback(code, guess) {
  let exact = 0; const cc = {}, gc = {};
  code.forEach((v, i) => { if (guess[i] === v) exact++; else { cc[v] = (cc[v] || 0) + 1; gc[guess[i]] = (gc[guess[i]] || 0) + 1; } });
  let near = 0; for (const k in gc) near += Math.min(gc[k], cc[k] || 0);
  return { exact, near };
}

// ---------- 3. Dãy số ----------
const PR = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71];
export function genSeq(d, lv) {
  const r = rng(seedOf('seq', d, lv)), rules = d === 0 ? ['ari', 'ari', 'geo2', 'sq', 'desc'] : d === 1 ? ['inc', 'fib', 'sqc', 'inter', 'x2p1', 'geo3'] : ['prime', 'cube', 'tri', 'altop', 'diffdbl', 'trib', 'fibx'];
  const rule = rules[(lv + Math.floor(r() * 7)) % rules.length], n = d === 2 ? 6 : 5, s = [];
  const a = ri(r, 1, 9 + lv), b = ri(r, 2, 6 + Math.floor(lv / 4));
  for (let i = 0; i < n + 1; i++) {
    let v;
    switch (rule) {
      case 'ari': v = a + i * b; break;
      case 'desc': v = a + 60 + lv * 3 - i * b; break;
      case 'geo2': v = (1 + (a % 4)) * 2 ** i; break;
      case 'geo3': v = (1 + (a % 3)) * 3 ** i; break;
      case 'sq': v = (i + 1 + (a % 5)) ** 2; break;
      case 'sqc': v = (i + 1) ** 2 + a; break;
      case 'inc': v = a + b * i + (i * (i - 1)) / 2; break;
      case 'fib': v = i === 0 ? a % 6 + 1 : i === 1 ? b : s[i - 1] + s[i - 2]; break;
      case 'inter': v = i % 2 ? 50 + a - (i >> 1) * 3 : a + (i >> 1) * b; break;
      case 'x2p1': v = i ? s[i - 1] * 2 + 1 : a % 5 + 1; break;
      case 'prime': v = PR[i + (a % 8)]; break;
      case 'cube': v = (i + 1 + (a % 3)) ** 3; break;
      case 'tri': v = ((i + 2 + (a % 4)) * (i + 3 + (a % 4))) / 2; break;
      case 'altop': v = i ? (i % 2 ? s[i - 1] + b : s[i - 1] * 2) : a % 7 + 1; break;
      case 'diffdbl': v = i ? s[i - 1] + (a % 3 + 1) * 2 ** (i - 1) : a; break;
      case 'trib': v = i < 3 ? [1, 1 + (a % 2), 2 + (a % 3)][i] : s[i - 1] + s[i - 2] + s[i - 3]; break;
      case 'fibx': v = i === 0 ? a % 4 + 1 : i === 1 ? b % 4 + 2 : s[i - 1] + s[i - 2] + 1; break;
    }
    s.push(v);
  }
  const ans = s[n], step = Math.max(1, Math.abs(s[n] - s[n - 1]));
  const cand = [ans + 1, ans - 1, ans + 2, ans + step, ans - step, s[n - 1] + (s[n - 1] - s[n - 2]), ans * 2, ans + 10, ans - 2].filter((v) => v !== ans && v >= 0);
  const opts = [ans]; for (const c of shuf(cand, r)) { if (opts.length >= 4) break; if (!opts.includes(c)) opts.push(c); }
  while (opts.length < 4) { const c = ans + opts.length * 3; if (!opts.includes(c)) opts.push(c); }
  return { rule, terms: s.slice(0, n), ans, opts: shuf(opts, r) };
}

// ---------- 4. Phép tính hình ----------
export const ICONS = ['🍎', '🍌', '🍇', '🍓', '🍊', '🥝', '🍑', '🍒', '🍍', '🥥', '🌟', '🎈', '🐱', '🐶', '🐸', '🦊', '🍩', '🍪', '🧁', '🍦'];
export function genEmoji(d, lv) {
  const r = rng(seedOf('emoji', d, lv)), ic = shuf(ICONS.slice(), r).slice(0, 4);
  const v = [ri(r, 1, 9 + lv % 5), ri(r, 1, 9), ri(r, 2, 8), ri(r, 1, 6)];
  if (v[1] === v[0]) v[1]++;
  let eqs, q, ans;
  // mỗi phương trình: danh sách hạng tử [hệ số? biểu tượng] với toán tử; lưu dạng chuỗi token
  const E = (toks) => ({ toks, val: evalT(toks, v) });
  if (d === 0) {
    eqs = [E(['0', '+', '0', '+', '0']), E(['0', '+', '1'])];
    if (lv < 15) { q = ['1']; } else { eqs.push(E(['1', '+', '2', '+', '2'])); q = ['0', '+', '1', '+', '2']; }
  } else if (d === 1) {
    if (v[1] <= v[2]) v[1] = v[2] + ri(r, 1, 5);
    eqs = [E(['0', '+', '0']), E(['0', '+', '1', '+', '1']), E(['1', '-', '2'])];
    q = lv < 15 ? ['2', '+', '0'] : ['0', '×', '2'];
  } else {
    v[1] = Math.max(2, v[1]); while (v[1] * v[2] < v[0] + 1) v[1]++;
    eqs = [E(['0', '×', '0']), E(['0', '+', '1', '+', '1']), E(['1', '×', '2', '-', '0'])];
    if (lv >= 15) { eqs.push(E(['3', '+', '3', '+', '2'])); q = ['0', '+', '1', '×', '3']; } else q = ['2', '+', '1', '×', '0'];
  }
  ans = evalT(q, v);
  const cand = [ans + 1, ans - 1, ans + 2, ans + v[0], ans - v[1], ans * 2, ans + 5, ans - 3].filter((x) => x !== ans && x >= 0);
  const opts = [ans]; for (const c of shuf(cand, r)) { if (opts.length >= 4) break; if (!opts.includes(c)) opts.push(c); }
  while (opts.length < 4) opts.push(ans + opts.length * 7);
  return { icons: ic, vals: v, eqs, q, ans, opts: shuf(opts, r) };
}
export function evalT(toks, v) {
  // nhân trước cộng trừ sau
  const nums = [], ops = []; toks.forEach((t, i) => (i % 2 ? ops.push(t) : nums.push(v[+t])));
  const n2 = [nums[0]], o2 = []; ops.forEach((o, i) => { if (o === '×') n2[n2.length - 1] *= nums[i + 1]; else { o2.push(o); n2.push(nums[i + 1]); } });
  return o2.reduce((s, o, i) => (o === '+' ? s + n2[i + 1] : s - n2[i + 1]), n2[0]);
}

// ---------- 5. Quy luật hình (ma trận 3×3) ----------
export const SHAPES = ['circle', 'square', 'tri', 'star', 'diamond', 'hex'];
export const COLORS = ['#e8536f', '#4a8fe0', '#3fb47a', '#f29c3c', '#7b68c8', '#f2c14e'];
export function genMatrix(d, lv) {
  const r = rng(seedOf('matrix', d, lv)), attrs = ['shape', 'color', 'count', 'fill'];
  const nVary = d === 0 ? 1 : d === 1 ? 2 : 3 + (lv >= 15 ? 1 : 0);
  const vary = shuf(attrs.slice(), r).slice(0, Math.min(4, nVary));
  const dom = { shape: SHAPES.length, color: COLORS.length, count: 3, fill: 2 };
  const rules = {};
  for (const a of attrs) {
    const vals = shuf([...Array(dom[a]).keys()], r);
    if (!vary.includes(a)) { rules[a] = { t: 'const', v: vals[0] }; continue; }
    const opts = a === 'fill' ? ['row', 'col'] : d === 0 ? ['col', 'row'] : d === 1 ? ['col', 'row', 'latin'] : ['latin', 'col', 'latin'];
    rules[a] = { t: pk(r, opts), v: vals.slice(0, 3), sh: ri(r, 1, 2) };
  }
  const at = (a, i, j) => { const R = rules[a]; if (R.t === 'const') return R.v; if (R.t === 'row') return R.v[i % R.v.length]; if (R.t === 'col') return R.v[j % R.v.length]; return R.v[(j + i * R.sh) % 3]; };
  const cells = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const c = {}; for (const a of attrs) c[a] = a === 'fill' && rules[a].t !== 'const' ? at(a, i, j) % 2 : at(a, i, j); cells.push(c); }
  const ans = cells[8], key = (c) => attrs.map((a) => c[a]).join(','), seen = new Set([key(ans)]), opts = [ans];
  for (let t = 0; opts.length < 4 && t < 100; t++) { const c = { ...ans }, a = pk(r, t < 40 ? vary : attrs); c[a] = (c[a] + 1 + Math.floor(r() * (dom[a] - 1))) % dom[a]; if (!seen.has(key(c))) { seen.add(key(c)); opts.push(c); } }
  const sh = shuf(opts.slice(), r);
  return { cells: cells.slice(0, 8), ans, opts: sh, ansIdx: sh.indexOf(ans), vary, rules };
}

// ---------- 6. Tắt đèn ----------
export function lightsSize(d, lv) { return d === 0 ? (lv < 10 ? 3 : 4) : d === 1 ? 5 : lv < 12 ? 5 : lv < 24 ? 6 : 7; }
export function press(g, n, i) { const x = i % n, y = (i / n) | 0; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < n && b < n) g[b * n + a] ^= 1; } }
export function genLights(d, lv) {
  const r = rng(seedOf('lights', d, lv)), n = lightsSize(d, lv), k = Math.min(n * n - 1, d === 0 ? 2 + Math.floor(lv / 6) : d === 1 ? 4 + Math.floor(lv / 5) : 6 + Math.floor(lv / 4));
  const g = new Array(n * n).fill(0), sol = new Array(n * n).fill(0), idx = shuf([...Array(n * n).keys()], r).slice(0, k);
  for (const i of idx) { press(g, n, i); sol[i] = 1; }
  if (g.every((v) => !v)) { press(g, n, 0); sol[0] ^= 1; }
  return { n, g, sol, par: sol.reduce((a, b) => a + b, 0) };
}

// ---------- 7. Tranh ô số (nonogram) ----------
export function nonoSize(d, lv) { return d === 0 ? [5, 5] : d === 1 ? (lv < 15 ? [7, 7] : [8, 8]) : lv < 15 ? [10, 10] : [10, 12]; }
export const runs = (line) => { const o = []; let c = 0; for (const v of line) { if (v === 1) c++; else if (c) { o.push(c); c = 0; } } if (c) o.push(c); return o.length ? o : [0]; };
export function genNono(d, lv) {
  const r = rng(seedOf('nono', d, lv)), [w, h] = nonoSize(d, lv), dens = 0.55 + r() * 0.1;
  let sol;
  for (let t = 0; t < 50; t++) { sol = Array.from({ length: w * h }, () => (r() < dens ? 1 : 0)); let ok = true; for (let y = 0; y < h; y++) if (!sol.slice(y * w, y * w + w).some(Boolean)) ok = false; for (let x = 0; x < w; x++) { let any = 0; for (let y = 0; y < h; y++) any |= sol[y * w + x]; if (!any) ok = false; } if (ok) break; }
  return { w, h, sol, rows: rowClues(sol, w, h), cols: colClues(sol, w, h) };
}
export function rowClues(g, w, h) { const o = []; for (let y = 0; y < h; y++) o.push(runs(g.slice(y * w, y * w + w))); return o; }
export function colClues(g, w, h) { const o = []; for (let x = 0; x < w; x++) { const l = []; for (let y = 0; y < h; y++) l.push(g[y * w + x]); o.push(runs(l)); } return o; }
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
export function nonoSolved(p, g) { const f = g.map((v) => (v === 1 ? 1 : 0)); return rowClues(f, p.w, p.h).every((c, i) => same(c, p.rows[i])) && colClues(f, p.w, p.h).every((c, i) => same(c, p.cols[i])); }

// ---------- 8. Nối ống nước ----------
// Bit hướng: 1 = lên, 2 = phải, 4 = xuống, 8 = trái
export const rot = (m, k = 1) => { for (let i = 0; i < (k & 3); i++) m = ((m << 1) | (m >> 3)) & 15; return m; };
export function pipeSize(d, lv) { return d === 0 ? (lv < 15 ? 4 : 5) : d === 1 ? (lv < 15 ? 6 : 7) : lv < 15 ? 8 : 9; }
export function genPipes(d, lv) {
  const r = rng(seedOf('pipes', d, lv)), n = pipeSize(d, lv), sol = new Array(n * n).fill(0), seen = new Array(n * n).fill(false), src = ((n / 2) | 0) * n + ((n / 2) | 0);
  const front = [src]; seen[src] = true;
  const D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
  while (front.length) {
    const fi = r() < 0.7 ? front.length - 1 : Math.floor(r() * front.length), c = front[fi], x = c % n, y = (c / n) | 0;
    const nb = D.filter(([dx, dy]) => { const a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < n && b < n && !seen[b * n + a]; });
    if (!nb.length) { front.splice(fi, 1); continue; }
    // hạn chế ô có 4 nhánh cho đẹp
    const [dx, dy, bit, back] = pk(r, nb), t = (y + dy) * n + x + dx;
    if (sol[c] && [1, 2, 4, 8].filter((b) => sol[c] & b).length >= 3 && r() < 0.8) { front.splice(fi, 1); front.push(c); if (front.length === 1 && nb.length) { /* buộc mở rộng */ } else continue; }
    sol[c] |= bit; sol[t] |= back; seen[t] = true; front.push(t);
  }
  const turns = sol.map(() => Math.floor(r() * 4)), cur = sol.map((m, i) => rot(m, turns[i]));
  if (pipesReach(cur, n, src).size === n * n) { cur[0] = rot(cur[0], 1); if (cur[0] === sol[0]) cur[0] = rot(cur[0], 1); }
  return { n, sol, cur, src };
}
export function pipesReach(cur, n, src) {
  const seen = new Set([src]), st = [src], D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
  while (st.length) { const c = st.pop(), x = c % n, y = (c / n) | 0;
    for (const [dx, dy, bit, back] of D) { if (!(cur[c] & bit)) continue; const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= n || b >= n) continue; const t = b * n + a; if (!(cur[t] & back) || seen.has(t)) continue; seen.add(t); st.push(t); } }
  return seen;
}

// Số sao theo gợi ý và sai sót
export function stars(hints, slips, ok3 = 0, ok2 = 2) { if (hints === 0 && slips <= ok3) return 3; if (hints <= 1 && slips <= ok2) return 2; return 1; }
