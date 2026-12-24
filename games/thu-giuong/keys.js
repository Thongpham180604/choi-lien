// Bed War – phím điều khiển đổi được (bàn phím + chuột) cho người chơi 1: danh sách hành động, phím mặc định, tên phím, kiểm tra trùng
// mỗi hành động có 2 ô phím [chính, phụ]; '' = trống. Chuột: Mouse0 (trái) Mouse1 (giữa) Mouse2 (phải) Mouse3/4 (nút bên)
export const ACTIONS = [
  // [id, nhóm, vi, en, mặc định]
  ['fwd', 'move', 'Đi tới', 'Forward', ['KeyW', '']],
  ['back', 'move', 'Đi lùi', 'Back', ['KeyS', '']],
  ['left', 'move', 'Sang trái', 'Strafe left', ['KeyA', '']],
  ['right', 'move', 'Sang phải', 'Strafe right', ['KeyD', '']],
  ['jump', 'move', 'Nhảy', 'Jump', ['Space', '']],
  ['sneak', 'move', 'Ngồi (bắc cầu an toàn)', 'Sneak (safe bridging)', ['ShiftLeft', 'ShiftRight']],
  ['sprint', 'move', 'Chạy nhanh', 'Sprint', ['ControlLeft', '']],
  ['attack', 'act', 'Đánh / đào', 'Attack / mine', ['Mouse0', 'KeyJ']],
  ['use', 'act', 'Đặt khối / dùng / đỡ', 'Place / use / block', ['Mouse2', 'KeyK']],
  ['pick', 'act', 'Chọn khối đang nhìn', 'Pick block', ['Mouse1', '']],
  ['prev', 'act', 'Đồ trước', 'Previous item', ['KeyQ', '']],
  ['next', 'act', 'Đồ sau', 'Next item', ['KeyF', '']],
  ['shop', 'ui', 'Cửa hàng', 'Shop', ['KeyE', '']],
  ['cam', 'ui', 'Đổi góc máy', 'Camera', ['KeyV', 'F5']],
  ['scores', 'ui', 'Bảng điểm', 'Scoreboard', ['Tab', '']],
  ['pause', 'ui', 'Tạm dừng (Esc luôn dùng được)', 'Pause (Esc always works)', ['KeyP', '']],
  ['ping:mark', 'ping', 'Lệnh: đánh dấu', 'Ping: mark', ['KeyZ', '']],
  ['ping:attack', 'ping', 'Lệnh: tấn công', 'Ping: attack', ['KeyX', '']],
  ['ping:defend', 'ping', 'Lệnh: phòng thủ', 'Ping: defend', ['KeyC', '']],
  ['ping:help', 'ping', 'Lệnh: cứu', 'Ping: help', ['KeyG', '']],
  ['chat', 'ping', 'Trò chuyện nhanh (online)', 'Quick chat (online)', ['KeyT', '']], // [chat]
  ['lookL', 'look', 'Nhìn trái', 'Look left', ['ArrowLeft', '']],
  ['lookR', 'look', 'Nhìn phải', 'Look right', ['ArrowRight', '']],
  ['lookU', 'look', 'Nhìn lên', 'Look up', ['ArrowUp', '']],
  ['lookD', 'look', 'Nhìn xuống', 'Look down', ['ArrowDown', '']],
];
for (let i = 1; i <= 9; i++) ACTIONS.push(['slot' + i, 'slot', 'Ô đồ ' + i, 'Hotbar ' + i, ['Digit' + i, '']]);
export const GROUPS = [['move', 'Di chuyển', 'Movement'], ['act', 'Hành động', 'Actions'], ['ui', 'Giao diện', 'Interface'], ['ping', 'Lệnh đồng đội', 'Team pings'], ['look', 'Nhìn bằng phím', 'Keyboard look'], ['slot', 'Thanh vật phẩm', 'Hotbar']];
export const DEFAULT_KEYS = Object.fromEntries(ACTIONS.map((a) => [a[0], a[4].slice()]));
// phím không cho gán (dành cho hệ thống / trình duyệt)
export const RESERVED = new Set(['Escape', 'MetaLeft', 'MetaRight', 'F11', 'F12', 'OSLeft', 'OSRight', 'ContextMenu']);
// phím cố định của người chơi 2 (chế độ 2 người cùng bàn phím) – người 1 bỏ qua các phím này khi chơi 2 người
export const P2_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyU', 'KeyO', 'KeyY', 'KeyP', 'KeyH', 'KeyB', 'KeyM', 'Enter', 'NumpadEnter', 'ControlRight', 'ShiftRight', 'Numpad0', 'NumpadDecimal', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad7', 'Numpad8', 'Numpad9']);

// gộp phím người chơi đã đổi (prof.set.keys) với mặc định; bỏ giá trị hỏng
export function resolveKeys(over) {
  const out = {};
  for (const [id] of ACTIONS) {
    const d = DEFAULT_KEYS[id], o = over && Array.isArray(over[id]) ? over[id] : null;
    out[id] = [0, 1].map((k) => { const v = o ? o[k] : d[k]; return typeof v === 'string' && v.length < 24 && !RESERVED.has(v) ? v : (o ? '' : d[k]); });
  }
  return out;
}
// bảng tra phím → danh sách hành động
export function keyMap(keys) { const m = new Map(); for (const id in keys) for (const c of keys[id]) if (c) { if (!m.has(c)) m.set(c, []); m.get(c).push(id); } return m; }
// hành động khác đang dùng phím này (trùng) – trả về [id, ô] đầu tiên hoặc null
export function conflictOf(keys, code, exceptId, exceptSlot) {
  if (!code) return null;
  for (const id in keys) for (let k = 0; k < 2; k++) if (keys[id][k] === code && !(id === exceptId && k === exceptSlot)) return [id, k];
  return null;
}
// gán phím: nếu phím đã thuộc hành động khác thì gỡ khỏi hành động đó (đổi chỗ: hành động kia nhận phím cũ của ô này nếu ô kia trống)
export function assignKey(keys, id, slot, code) {
  const next = {}; for (const k in keys) next[k] = keys[k].slice();
  const old = next[id][slot]; const c = conflictOf(next, code, id, slot);
  if (c) { next[c[0]][c[1]] = old && !conflictOf(next, old, id, slot) ? old : ''; }
  next[id][slot] = code; if (slot === 1 && next[id][0] === code) next[id][1] = '';
  if (slot === 0 && next[id][1] === code) next[id][1] = '';
  return { keys: next, moved: c };
}
// chỉ lưu những hành động khác mặc định (gọn hồ sơ)
export function diffKeys(keys) { const o = {}; for (const id in keys) { const d = DEFAULT_KEYS[id]; if (!d || keys[id][0] !== d[0] || keys[id][1] !== d[1]) o[id] = keys[id].slice(); } return o; }
// tên phím dễ đọc
const NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift ⟶', ControlLeft: 'Ctrl', ControlRight: 'Ctrl ⟶', AltLeft: 'Alt', AltRight: 'Alt ⟶', Tab: 'Tab', Enter: 'Enter', Backspace: '⌫', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Insert: 'Ins', Delete: 'Del', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn' };
export function keyName(code, t) {
  t = t || ((vi) => vi);
  if (!code) return '—';
  if (code === 'Mouse0') return t('Chuột trái', 'LMB'); if (code === 'Mouse1') return t('Chuột giữa', 'MMB'); if (code === 'Mouse2') return t('Chuột phải', 'RMB');
  if (code === 'Mouse3') return t('Chuột 4', 'Mouse 4'); if (code === 'Mouse4') return t('Chuột 5', 'Mouse 5');
  if (NAMES[code]) return NAMES[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3); if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad/.test(code)) return 'Num ' + code.slice(6).replace('Decimal', '.').replace('Enter', '↵').replace('Add', '+').replace('Subtract', '-').replace('Multiply', '*').replace('Divide', '/');
  return code;
}
