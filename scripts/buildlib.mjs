// Hàm dùng chung cho scripts/build.mjs (có kiểm thử ở tests/build-min.test.js).
// Thu gọn JS/CSS/JSON không cần thư viện (dùng trong scripts/build.mjs cho dist/; mã nguồn và bộ kiểm thử không đổi).
// JS: bỏ chú thích + khoảng trắng thừa, hiểu chuỗi mẫu `…${…}…` lồng nhau, biểu thức chính quy, chuỗi. Giữ xuống dòng
// (tự chèn dấu chấm phẩy không đổi), chỉ bỏ xuống dòng ngay sau ; { , (dòng sau chắc chắn nối tiếp). Không đổi tên biến,
// không viết lại mã – dãy token giữ nguyên y hệt (kiểm bằng acorn trong tests/build-min.test.js nếu máy có acorn).
// Gặp gì lạ (chuỗi/chú thích/regex không đóng, ngoặc lệch) thì trả bản gốc. build.mjs còn kiểm cú pháp từng file sau khi thu gọn.
import path from 'node:path';

const IDC = /[A-Za-z0-9_$\u0080-\uffff\\]/;
const idc = (c) => !!c && IDC.test(c);
const RX_PREV = /[(,=:[!&|?{};+\-*%<>~^]$/;
const RX_KW = /(?:^|[^A-Za-z0-9_$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do|instanceof|yield|await)$/;

export function minJs(src) {
  if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);
  if (src.startsWith('#!')) return src;
  const n = src.length, parts = [];
  let tail = ''; // ~40 ký tự cuối của kết quả (không nối cả chuỗi lớn mỗi lần kiểm)
  let pend = false, i = 0, depth = 0; const stack = []; // độ sâu ngoặc { } nơi một ${ … } của chuỗi mẫu đóng lại
  const emit = (t) => { parts.push(t); tail = (tail + t).slice(-40); };
  const last = () => tail[tail.length - 1];
  const put = (tok) => {
    if (pend) {
      const a = last(), b = tok[0];
      if ((idc(a) && idc(b)) || ((a === '+' || a === '-') && b === a) || (a === '/' && b === '/')) emit(' ');
      pend = false;
    }
    emit(tok);
  };
  const newline = () => {
    pend = false;
    const l = last();
    if (parts.length && l !== ';' && l !== '{' && l !== ',' && l !== '\n') emit('\n');
  };
  // chữ của chuỗi mẫu từ j (ngay sau ` hoặc sau } đóng ${) tới ` hoặc ${
  const tpl = (j) => {
    for (let k = j; k < n; k++) {
      const c = src[k];
      if (c === '\\') { k++; continue; }
      if (c === '`') return [src.slice(j, k + 1), k + 1, true];
      if (c === '$' && src[k + 1] === '{') return [src.slice(j, k + 2), k + 2, false];
    }
    return null;
  };
  while (i < n) {
    const c = src[i];
    if (c === '\r' && src[i + 1] !== '\n') { newline(); i++; continue; } // \r đứng riêng cũng là xuống dòng
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v' || c === '\u00a0' || c === '\ufeff') { if (parts.length && last() !== '\n') pend = true; i++; continue; }
    if (c === '\n' || c === '\u2028' || c === '\u2029') { newline(); i++; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === '\\') j++; else if (src[j] === '\n') return src; j++; }
      if (j >= n) return src;
      put(src.slice(i, j + 1)); i = j + 1; continue;
    }
    if (c === '`') { const r = tpl(i + 1); if (!r) return src; put('`' + r[0]); i = r[1]; if (!r[2]) { stack.push(depth); depth++; } continue; }
    if (c === '{') { depth++; put(c); i++; continue; }
    if (c === '}') {
      depth--;
      if (stack.length && stack[stack.length - 1] === depth) {
        stack.pop(); const r = tpl(i + 1); if (!r) return src;
        put('}' + r[0]); i = r[1]; if (!r[2]) { stack.push(depth); depth++; } continue;
      }
      if (depth < 0) return src;
      put(c); i++; continue;
    }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i + 2); if (e < 0) return src;
      // chú thích nhiều dòng tính là một lần xuống dòng (return /*\n*/ x khác return x)
      if (/[\n\u2028\u2029]/.test(src.slice(i, e))) newline(); else if (parts.length && last() !== '\n') pend = true;
      i = e + 2; continue;
    }
    if (c === '/') {
      const prev = tail.replace(/ +$/, '');
      if (!parts.length || prev.endsWith('\n') || RX_PREV.test(prev) || RX_KW.test(prev)) {
        let j = i + 1, cls = false;
        while (j < n && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '\n') return src; j++; }
        if (j >= n) return src;
        j++; while (j < n && /[a-z]/.test(src[j])) j++;
        put(src.slice(i, j)); i = j; continue;
      }
    }
    let j = i + 1; if (idc(c)) { while (j < n && idc(src[j])) j++; }
    put(src.slice(i, j)); i = j;
  }
  if (stack.length || depth !== 0) return src;
  return parts.join('').replace(/\n+$/, '');
}

// CSS: bỏ chú thích, gộp khoảng trắng; chuỗi '…' "…" và url(…) giữ nguyên từng ký tự. Bỏ dấu cách quanh { } ; , > và sau :
// chỉ ở chỗ an toàn (không đụng dấu cách trước : vì "a :hover" khác "a:hover", không đụng + - trong calc()).
export function minCss(src) {
  const out = []; let i = 0, n = src.length, ws = false;
  const lastCh = () => { const s = out[out.length - 1]; return s ? s[s.length - 1] : ''; };
  const push = (t) => {
    if (ws) { const a = lastCh(), b = t[0]; if (out.length && ((a === ':' && (b === ';' || b === '}')) || (!'{};,>:('.includes(a) && !'{};,>)!'.includes(b)))) out.push(' '); ws = false; }
    out.push(t);
  };
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) return src; i = e + 2; ws = true; continue; }
    if (/\s/.test(c)) { ws = true; i++; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; else if (src[j] === '\n') return src; j++; }
      if (j >= n) return src; push(src.slice(i, j + 1)); i = j + 1; continue;
    }
    if ((c === 'u' || c === 'U') && /^url\(/i.test(src.slice(i, i + 4))) {
      const e = src.indexOf(')', i); if (e < 0) return src;
      const inner = src.slice(i + 4, e);
      if (/^\s*["']/.test(inner)) { push(src.slice(i, i + 4)); i += 4; continue; } // url("…") – chuỗi lo phần còn lại
      push('url(' + inner.trim() + ')'); i = e + 1; continue;
    }
    if (c === '}' && lastCh() === ';') out.pop(); // ;} → }
    push(c); i++;
  }
  return out.join('').trim();
}

export function minJson(src) {
  try { return JSON.stringify(JSON.parse(src)); } catch { return src; }
}

// Đường dẫn (tính từ dist/) mà tham chiếu tại vị trí off trong file tf trỏ tới: lùi về đầu chuỗi đường dẫn ('…', "…", url(…)).
export function refTarget(tf, s, off, name) {
  let a = off; while (a > 0 && !/['"`(\s=,]/.test(s[a - 1])) a--;
  const ref = s.slice(a, off) + name;
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref)) return null; // https:, data: …
  if (ref.startsWith('/')) return path.posix.normalize(ref.slice(1));
  const r = path.posix.normalize(path.posix.join(path.posix.dirname(tf), ref));
  return r.startsWith('..') ? null : r;
}

// File đã thu gọn sẵn (thư viện ngoài như three.min.js): bỏ qua
export const preMinified = (rel) => /\.min\.(js|css|mjs)$/.test(rel);
