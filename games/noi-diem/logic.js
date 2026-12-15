// Nối Điểm – sinh màn chơi luôn có lời giải: tạo đường Hamilton ngẫu nhiên phủ kín bàn
// (thuật toán "backbite"), rồi cắt thành các đoạn, hai đầu mỗi đoạn là một cặp điểm cùng màu.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function neighbors(n, i) {
  const r = Math.floor(i / n), c = i % n, out = [];
  if (r > 0) out.push(i - n); if (r < n - 1) out.push(i + n); if (c > 0) out.push(i - 1); if (c < n - 1) out.push(i + 1);
  return out;
}
function hamilton(n, rand) {
  const p = [];
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) p.push(r * n + (r % 2 ? n - 1 - k : k));
  const steps = n * n * 30;
  for (let s = 0; s < steps; s++) {
    if (rand() < 0.5) p.reverse();
    const end = p[p.length - 1], prev = p[p.length - 2];
    const nb = neighbors(n, end).filter((x) => x !== prev);
    const x = nb[Math.floor(rand() * nb.length)];
    const i = p.indexOf(x);
    const tail = p.splice(i + 1).reverse();
    p.push(...tail);
  }
  return p;
}
export function generate(n, seed, colors) {
  const rand = rng(seed);
  const k = colors || Math.max(3, Math.min(10, n + Math.floor(rand() * 2) - (n >= 8 ? 1 : 0)));
  for (let attempt = 0; attempt < 50; attempt++) {
    const p = hamilton(n, rand);
    // cắt thành k đoạn, mỗi đoạn >= 3 ô
    const total = n * n;
    const cuts = new Set();
    let tries = 0;
    while (cuts.size < k - 1 && tries++ < 500) {
      const c = 3 + Math.floor(rand() * (total - 5));
      const arr = [...cuts, c].sort((a, b) => a - b);
      let ok = true, prev = 0;
      for (const x of arr.concat(total)) { if (x - prev < 3) { ok = false; break; } prev = x; }
      if (ok) cuts.add(c);
    }
    if (cuts.size < k - 1) continue;
    const bounds = [0, ...[...cuts].sort((a, b) => a - b), total];
    const sol = [];
    for (let j = 0; j < k; j++) sol.push(p.slice(bounds[j], bounds[j + 1]));
    // tránh đoạn mà hai đầu nằm sát nhau nhưng đoạn dài (quá lộ liễu) – chỉ cho phép đoạn ngắn
    if (sol.some((sg) => sg.length > 4 && neighbors(n, sg[0]).includes(sg[sg.length - 1])) && attempt < 40) continue;
    return { n, dots: sol.map((sg) => [sg[0], sg[sg.length - 1]]), sol };
  }
  throw new Error('generate failed');
}
export const PACKS = [
  { id: 's5', n: 5, levels: 30 }, { id: 's6', n: 6, levels: 30 }, { id: 's7', n: 7, levels: 30 },
  { id: 's8', n: 8, levels: 30 }, { id: 's9', n: 9, levels: 30 }
];
export function level(pack, idx) { const p = PACKS.find((x) => x.id === pack); return generate(p.n, 1000 * p.n + idx * 7919 + 17); }

// Kiểm tra lời giải: paths = mảng đường (mảng ô) theo màu.
export function check(puz, paths) {
  const n = puz.n, used = new Array(n * n).fill(-1);
  let connected = 0;
  for (let k = 0; k < puz.dots.length; k++) {
    const pth = paths[k] || [];
    for (let j = 0; j < pth.length; j++) {
      if (used[pth[j]] !== -1) return { ok: false, connected, full: false };
      used[pth[j]] = k;
      if (j && !neighbors(n, pth[j - 1]).includes(pth[j])) return { ok: false, connected, full: false };
    }
    const [a, b] = puz.dots[k];
    if (pth.length >= 2 && ((pth[0] === a && pth[pth.length - 1] === b) || (pth[0] === b && pth[pth.length - 1] === a))) connected++;
  }
  const full = used.every((x) => x !== -1);
  return { ok: connected === puz.dots.length && full, connected, full, filled: used.filter((x) => x !== -1).length };
}
