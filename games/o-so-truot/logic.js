// Ô Số Trượt – xáo trộn luôn giải được (kiểm tra tính chẵn lẻ), di chuyển nhiều ô một lúc.
// Bàn là mảng n*n, giá trị 1..n*n-1, 0 là ô trống.
export function solved(n) { const a = []; for (let i = 1; i < n * n; i++) a.push(i); a.push(0); return a; }
export function isSolved(a) { for (let i = 0; i < a.length - 1; i++) if (a[i] !== i + 1) return false; return a[a.length - 1] === 0; }
export function inversions(a) { const b = a.filter((x) => x); let k = 0; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (b[i] > b[j]) k++; return k; }
export function solvable(a, n) {
  const inv = inversions(a);
  if (n % 2 === 1) return inv % 2 === 0;
  const blankRowFromBottom = n - Math.floor(a.indexOf(0) / n);
  return (inv + blankRowFromBottom) % 2 === 1;
}
export function shuffle(n, rand = Math.random) {
  for (;;) {
    const a = solved(n);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (!solvable(a, n)) { // đổi chỗ hai ô số (không phải ô trống) để đảo tính chẵn lẻ
      const x = a.findIndex((v) => v), y = a.findIndex((v, i) => v && i !== x);
      [a[x], a[y]] = [a[y], a[x]];
    }
    if (!isSolved(a) && manhattan(a, n) >= n * n) return a;
  }
}
export function manhattan(a, n) {
  let d = 0;
  a.forEach((v, i) => { if (v) { const t = v - 1; d += Math.abs(Math.floor(t / n) - Math.floor(i / n)) + Math.abs((t % n) - (i % n)); } });
  return d;
}
// Chạm ô i: nếu cùng hàng/cột với ô trống thì trượt cả dãy. Trả về số ô đã di chuyển (0 nếu không đi được).
export function slide(a, n, i) {
  const z = a.indexOf(0);
  const zr = Math.floor(z / n), zc = z % n, r = Math.floor(i / n), c = i % n;
  if (i === z || (r !== zr && c !== zc)) return 0;
  const step = r === zr ? (c > zc ? 1 : -1) : (r > zr ? n : -n);
  let cur = z, moved = 0;
  while (cur !== i) { a[cur] = a[cur + step]; cur += step; moved++; }
  a[i] = 0;
  return moved;
}
// Phím mũi tên: ô kề ô trống theo hướng ngược lại sẽ trượt vào.
export function slideDir(a, n, dir) {
  const z = a.indexOf(0), zr = Math.floor(z / n), zc = z % n;
  const m = { left: [0, 1], right: [0, -1], up: [1, 0], down: [-1, 0] }[dir];
  const r = zr + m[0], c = zc + m[1];
  if (r < 0 || c < 0 || r >= n || c >= n) return 0;
  return slide(a, n, r * n + c);
}
