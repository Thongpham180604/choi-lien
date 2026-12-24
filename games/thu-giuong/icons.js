// Bed War – bộ biểu tượng SVG dùng chung cho mọi màn hình (một nét, cùng độ dày, màu theo chữ – không dùng emoji)
// ic(name, cls) → chuỗi <svg>. Lưới 24×24, nét 2px, đầu bo tròn → sắc nét ở mọi cỡ / mật độ điểm ảnh.
const P = {
  play: '<path d="M6.5 3.8v16.4L20 12z" fill="currentColor" stroke="none"/>',
  chevL: '<path d="M15 5l-7 7 7 7"/>',
  chevR: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3L5.5 5.5"/><circle cx="12" cy="12" r="6.6"/>',
  help: '<circle cx="12" cy="12" r="9.2"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.3-2.6 3.9"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
  exit: '<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
  medal: '<path d="M8 3l2.5 6M16 3l-2.5 6"/><circle cx="12" cy="15" r="5.5"/><path d="M12 12.4l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" fill="currentColor" stroke="none"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5v1.5A3 3 0 0 0 7.5 10.5M17 6h2.5v1.5a3 3 0 0 1-3 3M12 14v3.5M8.5 20.5h7M9.5 17.5h5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  flag: '<path d="M5.5 21V4M5.5 4.5h11l-2.2 3.8 2.2 3.8h-11"/>',
  users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 6M17.6 14.6c1.9.6 3.1 2.2 3.4 4.9"/>',
  bricks: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M12 9.7v4.6M6 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8.2 14.6l2.4 2.3 4.9-4.6"/>',
  list: '<rect x="4.5" y="3.5" width="15" height="18" rx="2"/><path d="M9 3.5V2.5h6v1"/><path d="M8 10l1.3 1.3L12 8.7M8 15.5l1.3 1.3 2.7-2.6M14 10.2h2.5M14 15.7h2.5"/>',
  sun: '<circle cx="12" cy="14" r="4"/><path d="M12 5v2.2M5 14H3M21 14h-2M6.6 8.6L5.2 7.2M17.4 8.6l1.4-1.4M3 20h18"/>',
  swords: '<path d="M5 4l10 10M19 4L9 14"/><path d="M5 4h2.5M5 4v2.5M19 4h-2.5M19 4v2.5"/><path d="M12.5 16.5l4-4M11.5 16.5l-4-4M15.5 17.5l3 3M8.5 17.5l-3 3"/>',
  skull: '<path d="M12 3a7.5 7.5 0 0 0-7.5 7.5c0 2.6 1.3 4.3 3 5.3V19a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-3.2c1.7-1 3-2.7 3-5.3A7.5 7.5 0 0 0 12 3z"/><circle cx="9" cy="11" r="1.6" fill="currentColor"/><circle cx="15" cy="11" r="1.6" fill="currentColor"/><path d="M10.5 20v-2.5M13.5 20v-2.5"/>',
  bed: '<path d="M3 18.5V6.5M3 15h18v3.5M21 15v-3a2.5 2.5 0 0 0-2.5-2.5H11V15"/><circle cx="7" cy="11.3" r="1.9"/>',
  cube: '<path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2z"/><path d="M4 7.2l8 4.4 8-4.4M12 11.6v9.6"/>',
  cross: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  shirt: '<path d="M8.5 3.5L3 6.5l2 4.2 2.2-1V20.5h9.6V9.7l2.2 1 2-4.2-5.5-3a3.5 3.5 0 0 1-7 0z"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.6" cy="8.6" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.4" cy="15.4" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.4" cy="8.6" r="1.3" fill="currentColor" stroke="none"/><circle cx="8.6" cy="15.4" r="1.3" fill="currentColor" stroke="none"/>',
  crown: '<path d="M3.5 8l4.2 3.6L12 5l4.3 6.6L20.5 8l-1.8 10.5H5.3z"/><path d="M5.5 21h13"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4.5" rx="1"/><path d="M5 12.5v8h14v-8M12 8v12.5M12 8c-1.2-3.6-5.5-4.6-5.5-2.1C6.5 7.8 9.6 8 12 8zm0 0c1.2-3.6 5.5-4.6 5.5-2.1 0 1.9-3.1 2.1-5.5 2.1z"/>',
  star: '<path d="M12 3.2l2.7 5.5 6 .9-4.35 4.2 1 6-5.35-2.85-5.35 2.85 1-6L3.3 9.6l6-.9z" fill="currentColor" stroke-linejoin="round"/>',
  home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5v10h13v-10M10 19.5v-5.5h4v5.5"/>',
  again: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.8 4v4.6h-4.6"/>',
  share: '<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8"/><path d="M5 12.5v6.5a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>',
  pad: '<path d="M7.5 7h9a4.5 4.5 0 0 1 4.4 3.6l1 5.2A2.6 2.6 0 0 1 17.4 18l-2-2.5h-6.8L6.6 18a2.6 2.6 0 0 1-4.5-2.2l1-5.2A4.5 4.5 0 0 1 7.5 7z"/><path d="M7.5 10v3M6 11.5h3"/><circle cx="16" cy="10.6" r=".8" fill="currentColor"/><circle cx="17.8" cy="12.6" r=".8" fill="currentColor"/>',
  monitor: '<rect x="3" y="4" width="18" height="12.5" rx="1.8"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  layout: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M10 9v11"/>',
  key: '<rect x="2.5" y="6.5" width="19" height="11" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7.5 14h9"/>',
  phone: '<rect x="7" y="2.8" width="10" height="18.4" rx="2"/><path d="M11 18h2"/>',
  clock: '<circle cx="12" cy="12" r="8.8"/><path d="M12 7.2V12l3.2 2"/>',
  bot: '<rect x="4.5" y="7.5" width="15" height="11.5" rx="3"/><path d="M12 7.5V4M9 12.5v1.5M15 12.5v1.5M2.5 12v3M21.5 12v3"/><circle cx="12" cy="3.6" r="1"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.8-4 3.6-6.2 7.5-6.2s6.7 2.2 7.5 6.2"/>',
  shield: '<path d="M12 3l7.5 2.8v5.7c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V5.8z"/>',
  chart: '<path d="M4 20.5h16"/><path d="M7 17V11M12 17V6M17 17v-8"/>',
  up: '<path d="M12 19.5V5M6 11l6-6 6 6"/>',
  door: '<path d="M5 20.5h14M7 20.5V4.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16"/><circle cx="14" cy="12.5" r=".9" fill="currentColor"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
  hourglass: '<path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 4.5 4.5 5.5 4.5 8.5s-4.5 4-4.5 8.5M16.5 3.5c0 4.5-4.5 5.5-4.5 8.5s4.5 4 4.5 8.5"/>',
  cap: '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4.5c1.8 1.6 3.6 2.2 5.5 2.2s3.7-.6 5.5-2.2v-4.5M21.5 9.5v5"/>',
  bolt: '<path d="M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z" fill="currentColor" stroke-linejoin="round"/>',
  void: '<path d="M12 4v8M8.5 8.5L12 12l3.5-3.5"/><path d="M4 15.5c2.2-.9 5-1.4 8-1.4s5.8.5 8 1.4M6.5 19c1.6-.5 3.5-.8 5.5-.8s3.9.3 5.5.8"/>',
  fire: '<path d="M12 21a6.5 6.5 0 0 0 6.5-6.5c0-4.5-4-6.5-4.5-11-2.5 1.6-4 4.2-3.8 7C8.9 9.6 8.4 8.4 8.3 7 6.4 8.8 5.5 11.4 5.5 14.5A6.5 6.5 0 0 0 12 21z"/>',
  target: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  sparkle: '<path d="M12 3c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7zM19 16.5c.25 1.5.9 2.2 2.4 2.4-1.5.25-2.15.9-2.4 2.4-.25-1.5-.9-2.15-2.4-2.4 1.5-.25 2.15-.9 2.4-2.4z"/>',
  tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.4 6.4a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.4"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  scale: '<path d="M12 4v16.5M7.5 20.5h9M4.5 7.5h15M12 4.5l-.01 0"/><path d="M4.5 7.5L2 13.5a2.8 2.8 0 0 0 5 0zM19.5 7.5L17 13.5a2.8 2.8 0 0 0 5 0z"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5v-6a1.5 1.5 0 0 1 3 0v6M14 10.5V6a1.5 1.5 0 0 1 3 0v8.5a6.5 6.5 0 0 1-6.5 6.5h-.7a6 6 0 0 1-4.6-2.2L3.6 15.5a1.5 1.5 0 0 1 2.3-1.9L8 15.5"/>',
  reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.2 4v4.6h4.6"/>',
  cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17.5 18.5z"/>',
  burst: '<path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5M5.3 5.3l3.5 3.5M15.2 15.2l3.5 3.5M18.7 5.3l-3.5 3.5M8.8 15.2l-3.5 3.5"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
  log: '<ellipse cx="17" cy="12" rx="3.5" ry="5"/><path d="M17 7H7a3.5 5 0 0 0 0 10h10"/><path d="M17 10.5v3"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 6.5l2.5-2M9.5 19.5L12 17.5l2.5 2"/>',
  coin: '<ellipse cx="12" cy="12" rx="8" ry="8.5"/><path d="M12 7.5v9M14.6 9.3c-.6-.8-1.5-1.1-2.6-1.1-1.5 0-2.6.8-2.6 1.9 0 2.6 5.4 1.3 5.4 3.9 0 1.1-1.2 1.9-2.8 1.9-1.2 0-2.2-.4-2.8-1.2"/>',
  swirl: '<path d="M12 12a2 2 0 1 1 2 2 4 4 0 0 1-4-4 6 6 0 0 1 6-6M12 12a2 2 0 1 0-2-2 4 4 0 0 0 4 4 6 6 0 0 0-6 6"/>',
  yarn: '<circle cx="12" cy="12" r="8.5"/><path d="M5 8.5c4 .5 9 3.5 11 10M8 4.5c3.5 2 8.5 6.5 11.5 8M3.8 13c3 0 7 2 9 7"/>',
  wind: '<path d="M3 9h11a2.8 2.8 0 1 0-2.8-2.8M3 14.5h15a2.8 2.8 0 1 1-2.8 2.8M3 12h7"/>',
  chat: '<path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z"/>',
  medalc: '<circle cx="12" cy="14" r="6.5" fill="currentColor" stroke="none"/><path d="M8.5 3l2.6 5M15.5 3l-2.6 5"/>',
};
export const ICONS = Object.keys(P);
export function ic(name, cls = '') {
  const b = P[name] || P.info;
  return `<svg class="i8${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${b}</svg>`;
}
// huy hiệu hạng: khiên lục giác màu bậc + số La Mã (thay emoji 🥉🥈🥇💠💎👑)
export function rankBadge(col, tier, roman, cls = '') {
  const inner = tier >= 5 ? '<path d="M8.6 15.8l-1.2-6 3 2.5L12 8l1.6 4.3 3-2.5-1.2 6z" fill="#fff" stroke="none"/>' : `<text x="12" y="15.6" text-anchor="middle" font-size="${roman && roman.length > 2 ? 6.6 : 8}" font-weight="800" fill="#10131c" font-family="inherit">${roman || ''}</text>`;
  return `<svg class="rb8${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 1.8l8.6 4.6v9.2L12 22.2 3.4 15.6V6.4z" fill="${col}" stroke="rgba(0,0,0,.35)" stroke-width="1"/><path d="M12 3.6l7 3.8v7.4L12 20.2 5 14.8V7.4z" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1"/>${inner}</svg>`;
}
// biểu tượng theo loại nhiệm vụ / luật chơi (dữ liệu cũ vẫn giữ emoji, giao diện dùng bộ SVG này)
export const MISSION_IC = { played: 'pad', won: 'trophy', kills: 'swords', finals: 'skull', beds: 'bed', placed: 'cube', voids: 'void', flawless: 'shield', hardwin: 'fire' };
export const RULE_IC = ['bed', 'bolt', 'gift', 'crown'];
// hiệu ứng trang trí (tủ đồ) theo id
export const FX_IC = { poof: 'cloud', confetti: 'sparkle', firework: 'burst', hearts: 'heart', lightning: 'bolt', blocks: 'cube',
  splinter: 'log', flame: 'fire', frost: 'snow', thunder: 'bolt', gold: 'coin', void: 'swirl',
  cheer: 'hand', fireworks: 'burst', spin: 'wind', hop: 'up', rain: 'yarn', dragon: 'fire', crown: 'crown' };
// huy chương vàng / bạc / đồng (thay 🥇🥈🥉)
export const medal = (i) => `<span class="md8 md${i}">${ic('medalc')}</span>`;
