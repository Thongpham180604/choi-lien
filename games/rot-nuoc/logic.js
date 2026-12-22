// Rót Nước Màu – logic thuần: rót, kiểm tra thắng, sinh màn có lời giải (kiểm bằng bộ giải).
export const CAP = 4;
export function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
const top = (t) => t[t.length - 1];
export function run(t) { if (!t.length) return 0; let n = 1; while (n < t.length && t[t.length - 1 - n] === top(t)) n++; return n; }
export const canPour = (s, a, b) => a !== b && s[a].length > 0 && s[b].length < CAP && (!s[b].length || top(s[b]) === top(s[a])) && !(full(s[a]) );
const full = (t) => t.length === CAP && t.every((c) => c === t[0]);
export function pour(s, a, b) { const n = Math.min(run(s[a]), CAP - s[b].length); for (let i = 0; i < n; i++) s[b].push(s[a].pop()); return n; }
export const solved = (s) => s.every((t) => !t.length || full(t));
export function solve(s0, limit = 40000) {
  const seen = new Set(); let nodes = 0;
  const key = (s) => s.map((t) => t.join('.')).sort().join('|');
  function dfs(s) {
    if (solved(s)) return true; if (++nodes > limit) return false;
    const k = key(s); if (seen.has(k)) return false; seen.add(k);
    for (let a = 0; a < s.length; a++) for (let b = 0; b < s.length; b++) {
      if (!canPour(s, a, b)) continue;
      if (!s[b].length && run(s[a]) === s[a].length) continue; // vô ích
      const c = s.map((t) => t.slice()); pour(c, a, b); if (dfs(c)) return true;
    }
    return false;
  }
  return dfs(s0.map((t) => t.slice()));
}
export const colorsFor = (lv) => Math.min(12, 3 + Math.floor(lv / 4));
// [w21] Màn đặc biệt: 🌫 bí ẩn (màu dưới bị che tới khi lộ ra) từ màn 15, cứ 3 màn một lần; 🔥 chỉ 1 ống trống từ màn 25, cứ 5 màn một lần.
// Từ màn 20 giới hạn hoàn tác 5 lần/màn.
export function levelKind(lv) { return { hidden: lv >= 14 && lv % 3 === 2, oneEmpty: lv >= 24 && lv % 5 === 4, undo: lv >= 19 ? 5 : Infinity }; }
// Số đoạn bị che ở đáy mỗi ống sau khi rót: phần trên cùng luôn thấy.
export function reveal(t, hid) { return Math.min(hid, Math.max(0, t.length - 1)); }
export function makeLevel(lv, empties) {
  if (empties == null) { empties = levelKind(lv).oneEmpty ? 1 : 2; if (empties === 1) { const s1 = makeLevel(lv, 1); if (s1) return s1; empties = 2; } }
  const r = rng(lv * 7919 + 17 + (empties === 1 ? 101 : 0)), n = empties === 1 ? Math.min(colorsFor(lv), 7) : colorsFor(lv);
  for (let tries = 0; tries < 60; tries++) {
    const seg = []; for (let c = 0; c < n; c++) for (let i = 0; i < CAP; i++) seg.push(c);
    for (let i = seg.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [seg[i], seg[j]] = [seg[j], seg[i]]; }
    const s = []; for (let t = 0; t < n; t++) s.push(seg.slice(t * CAP, t * CAP + CAP)); for (let e = 0; e < empties; e++) s.push([]);
    if (solved(s)) continue;
    if (solve(s)) return s;
  }
  return null;
}
