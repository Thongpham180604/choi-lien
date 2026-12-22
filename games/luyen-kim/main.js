// Lò Giả Kim Bông – bắt đầu từ 4 nguyên tố, trộn hai thứ với nhau để khám phá hơn 100 thứ mới, tới tận… chính Bông! Có điểm gợi ý, sổ công thức và các cột mốc.
import { idle, Hub, T, text, panel, bong } from './idle.js';
const W = 360, H = 600;
// [khóa, emoji, vi, en, công thức: 'a+b' (nhiều công thức cách nhau bởi |)]
const E = [['water', '💧', 'Nước', 'Water'], ['fire', '🔥', 'Lửa', 'Fire'], ['earth', '🌍', 'Đất', 'Earth'], ['air', '💨', 'Gió', 'Air'],
  ['steam', '♨️', 'Hơi nước', 'Steam', 'water+fire'], ['lava', '🌋', 'Dung nham', 'Lava', 'earth+fire'], ['mud', '🟫', 'Bùn', 'Mud', 'water+earth'], ['energy', '⚡', 'Năng lượng', 'Energy', 'fire+air'],
  ['dust', '🌫️', 'Bụi', 'Dust', 'earth+air'], ['rain', '🌧️', 'Mưa', 'Rain', 'water+air'], ['sea', '🌊', 'Biển', 'Sea', 'water+water'], ['cloud', '☁️', 'Mây', 'Cloud', 'steam+air'],
  ['stone', '🥌', 'Đá', 'Stone', 'lava+air|lava+water'], ['mountain', '⛰️', 'Núi', 'Mountain', 'earth+earth|stone+stone'], ['sand', '⏳', 'Cát', 'Sand', 'stone+water|stone+air'], ['glass', '🥃', 'Thủy tinh', 'Glass', 'sand+fire'],
  ['brick', '🧱', 'Gạch', 'Brick', 'mud+fire'], ['sky', '🌌', 'Bầu trời', 'Sky', 'cloud+air'], ['sun', '☀️', 'Mặt trời', 'Sun', 'sky+fire'], ['moon', '🌙', 'Mặt trăng', 'Moon', 'sky+stone'],
  ['star', '⭐', 'Ngôi sao', 'Star', 'sky+energy|moon+sun'], ['rainbow', '🌈', 'Cầu vồng', 'Rainbow', 'rain+sun'], ['storm', '⛈️', 'Bão', 'Storm', 'cloud+energy|rain+energy'], ['snow', '❄️', 'Tuyết', 'Snow', 'rain+cold|cloud+cold'],
  ['cold', '🧊', 'Băng', 'Ice', 'water+wind|snow+sea'], ['wind', '🌬️', 'Gió mạnh', 'Wind', 'air+air'], ['plant', '🌱', 'Mầm cây', 'Sprout', 'earth+rain|mud+water'], ['tree', '🌳', 'Cây', 'Tree', 'plant+water|plant+sun'],
  ['forest', '🌲', 'Rừng', 'Forest', 'tree+tree'], ['grass', '🌿', 'Cỏ', 'Grass', 'plant+earth'], ['flower', '🌸', 'Hoa', 'Flower', 'plant+rainbow|grass+sun'], ['leaf', '🍃', 'Lá', 'Leaf', 'tree+wind'],
  ['wood', '🪓', 'Gỗ', 'Wood', 'tree+tool'], ['field', '🌾', 'Ruộng lúa', 'Field', 'grass+mud'], ['swamp', '🐊', 'Đầm lầy', 'Swamp', 'mud+tree|water+grass'], ['life', '🧬', 'Sự sống', 'Life', 'sea+energy|swamp+energy'],
  ['bacteria', '🦠', 'Vi khuẩn', 'Bacteria', 'life+mud'], ['fish', '🐟', 'Cá', 'Fish', 'life+sea|bacteria+sea'], ['bird', '🐦', 'Chim', 'Bird', 'life+sky|egg+air'], ['egg', '🥚', 'Trứng', 'Egg', 'life+stone'],
  ['animal', '🐾', 'Động vật', 'Animal', 'life+earth|bacteria+earth'], ['human', '🧑', 'Con người', 'Human', 'animal+life|animal+tool'], ['tool', '🔨', 'Dụng cụ', 'Tool', 'human+stone|stone+metal'], ['metal', '⚙️', 'Kim loại', 'Metal', 'stone+fire|lava+stone'],
  ['gold', '🥇', 'Vàng', 'Gold', 'metal+sun|metal+star'], ['house', '🏠', 'Ngôi nhà', 'House', 'brick+human|wood+human'], ['village', '🏘️', 'Làng', 'Village', 'house+house'], ['city', '🏙️', 'Thành phố', 'City', 'village+village|village+metal'],
  ['farmer', '👩‍🌾', 'Nông dân', 'Farmer', 'human+field'], ['bread', '🍞', 'Bánh mì', 'Bread', 'field+fire|farmer+fire'], ['cake', '🎂', 'Bánh kem', 'Cake', 'bread+egg'], ['boat', '⛵', 'Thuyền', 'Boat', 'wood+sea|wood+water'],
  ['wheel', '☸️', 'Bánh xe', 'Wheel', 'wood+tool'], ['car', '🚗', 'Ô tô', 'Car', 'wheel+metal|wheel+energy'], ['plane', '✈️', 'Máy bay', 'Plane', 'metal+bird|car+sky'], ['rocket', '🚀', 'Tên lửa', 'Rocket', 'plane+fire|plane+star'],
  ['electric', '🔌', 'Điện', 'Electricity', 'energy+metal'], ['lamp', '💡', 'Bóng đèn', 'Light bulb', 'electric+glass'], ['computer', '💻', 'Máy tính', 'Computer', 'electric+tool|lamp+metal'], ['robot', '🤖', 'Rô-bốt', 'Robot', 'computer+metal|computer+life'],
  ['music', '🎵', 'Âm nhạc', 'Music', 'human+wind|bird+human'], ['guitar', '🎸', 'Đàn', 'Guitar', 'music+wood'], ['book', '📖', 'Sách', 'Book', 'paper+human'], ['paper', '📄', 'Giấy', 'Paper', 'wood+steam'],
  ['story', '📚', 'Truyện', 'Stories', 'book+book|book+music'], ['volcano', '🗻', 'Núi lửa', 'Volcano', 'mountain+lava|mountain+fire'], ['island', '🏝️', 'Hòn đảo', 'Island', 'sea+sand|sea+volcano'], ['desert', '🏜️', 'Sa mạc', 'Desert', 'sand+sand|sand+sun'],
  ['cactus', '🌵', 'Xương rồng', 'Cactus', 'desert+plant'], ['oasis', '🏕️', 'Ốc đảo', 'Oasis', 'desert+water'], ['camel', '🐪', 'Lạc đà', 'Camel', 'desert+animal'], ['snowman', '⛄', 'Người tuyết', 'Snowman', 'snow+human|snow+snow'],
  ['penguin', '🐧', 'Chim cánh cụt', 'Penguin', 'bird+cold|bird+snow'], ['whale', '🐋', 'Cá voi', 'Whale', 'fish+sea|fish+fish'], ['shell', '🐚', 'Vỏ sò', 'Shell', 'sea+stone|fish+stone'], ['pearl', '🦪', 'Ngọc trai', 'Pearl', 'shell+sand'],
  ['bee', '🐝', 'Ong', 'Bee', 'flower+animal|flower+bird'], ['honey', '🍯', 'Mật ong', 'Honey', 'bee+flower'], ['butterfly', '🦋', 'Bướm', 'Butterfly', 'flower+air|flower+wind'], ['garden', '🏡', 'Khu vườn', 'Garden', 'flower+house|flower+flower'],
  ['fruit', '🍎', 'Trái cây', 'Fruit', 'tree+flower|tree+sun'], ['juice', '🧃', 'Nước ép', 'Juice', 'fruit+water'], ['cat', '🐱', 'Mèo', 'Cat', 'animal+house'], ['dog', '🐶', 'Chó', 'Dog', 'animal+human'],
  ['fishbone', '🍣', 'Sushi', 'Sushi', 'fish+human|fish+field'], ['tea', '🍵', 'Trà', 'Tea', 'leaf+steam|leaf+water'], ['coffee', '☕', 'Cà phê', 'Coffee', 'fruit+steam|plant+steam'], ['cafe', '🏪', 'Quán nước', 'Café', 'tea+house|coffee+house'],
  ['planet', '🪐', 'Hành tinh', 'Planet', 'earth+sky|star+stone'], ['galaxy', '🌠', 'Thiên hà', 'Galaxy', 'star+star|planet+star'], ['astronaut', '🧑‍🚀', 'Phi hành gia', 'Astronaut', 'human+rocket|human+moon'], ['alien', '👽', 'Người ngoài hành tinh', 'Alien', 'life+planet|life+galaxy'],
  ['clock', '⏰', 'Đồng hồ', 'Clock', 'sand+glass'], ['time', '⌛', 'Thời gian', 'Time', 'clock+star|clock+life'], ['dino', '🦕', 'Khủng long', 'Dinosaur', 'animal+time|egg+time'], ['fossil', '🦴', 'Hóa thạch', 'Fossil', 'dino+stone|dino+earth'],
  ['dragon', '🐉', 'Rồng', 'Dragon', 'dino+fire|bird+lava'], ['castle', '🏰', 'Lâu đài', 'Castle', 'house+stone|city+dragon'], ['king', '🤴', 'Nhà vua', 'King', 'human+castle|human+gold'], ['crown', '👑', 'Vương miện', 'Crown', 'king+gold|gold+tool'],
  ['ghost', '👻', 'Bóng ma', 'Ghost', 'castle+time'], ['magic', '✨', 'Phép màu', 'Magic', 'rainbow+star|energy+story'], ['wizard', '🧙', 'Pháp sư', 'Wizard', 'human+magic'], ['unicorn', '🦄', 'Kỳ lân', 'Unicorn', 'magic+animal|rainbow+animal'],
  ['love', '💖', 'Tình yêu', 'Love', 'human+human|flower+music'], ['family', '👨‍👩‍👧', 'Gia đình', 'Family', 'love+house'], ['party', '🎉', 'Bữa tiệc', 'Party', 'cake+music|cake+family'], ['gift', '🎁', 'Món quà', 'Gift', 'love+paper|party+paper'],
  ['game', '🎮', 'Trò chơi', 'Game', 'computer+party|computer+music'], ['bong', '☁️', 'Bông', 'Bông', 'cloud+leaf|cloud+life']];
// đổi các công thức giữ chỗ (x) và khóa phụ (field0) thành công thức hợp lệ
const K = {}; E.forEach((e, i) => (K[e[0]] = i));
const R = new Map(); // 'i,j' -> k
E.forEach((e, k) => { if (!e[4]) return; for (const r of e[4].split('|')) { const p = r.split('+'); if (p.length !== 2 || !(p[0] in K) || !(p[1] in K)) continue; const a = K[p[0]], b = K[p[1]], key = Math.min(a, b) + ',' + Math.max(a, b); if (!R.has(key)) R.set(key, k); } });
const N = E.length, NAME = (i) => T(E[i][2], E[i][3]);
const PER = 30, TILE = 56;
idle({
  W, H, wide: { top: 58, bot: 0, bg: 'top' }, version: 1,
  init: () => ({ got: [0, 1, 2, 3], hint: 3, tries: 0, a: -1, b: -1, page: 0, shown: [] }),
  tick() {}, score: (st) => st.got.length,
  click(id, st, ui, api) {
    if (id.startsWith('el')) { const k = +id.slice(2); if (st.a < 0) st.a = k; else if (st.b < 0) { st.b = k; mix(st, ui, api); } else { st.a = k; st.b = -1; } Hub.sound.tone(500 + (k % 12) * 30, 0.04, 'sine', 0.05); return; }
    if (id === 'sa') { st.a = -1; return; } if (id === 'sb') { st.b = -1; return; }
    if (id === 'prev') { st.page = Math.max(0, st.page - 1); return; } if (id === 'next') { st.page = Math.min(Math.ceil(st.got.length / PER) - 1, st.page + 1); return; }
    if (id === 'hint') { if (st.hint < 1) { api.toast(T('Khám phá thêm để có điểm gợi ý (cứ 3 thứ mới = 1 gợi ý)', 'Discover more to earn hints (1 per 3 new things)')); return Hub.sound.play('error'); }
      const cand = []; for (const [key, k] of R) { if (st.got.includes(k)) continue; const [a, b] = key.split(',').map(Number); if (st.got.includes(a) && st.got.includes(b)) cand.push([a, b, k]); }
      if (!cand.length) return; const [a, b, k] = cand[Math.floor(Math.random() * cand.length)]; st.hint--; ui.hintShow = { a, b, k, t: 6 }; Hub.sound.play('bonus'); return; }
    if (id === 'book') { ui.book = !ui.book; ui.bp = 0; Hub.sound.play('click'); return; } if (id === 'bprev') { ui.bp = Math.max(0, ui.bp - 1); return; } if (id === 'bnext') { ui.bp = Math.min(Math.ceil(N / 24) - 1, ui.bp + 1); return; }
    if (id === 'closeNew') { ui.fresh = null; return; }
  },
  key(c, st, ui, api) { if (c === 'ArrowLeft') this.click('prev', st, ui, api); if (c === 'ArrowRight') this.click('next', st, ui, api); if (c === 'KeyH') this.click('hint', st, ui, api); if (c === 'Escape') { ui.fresh = null; ui.book = false; st.a = st.b = -1; } if (c === 'Enter' && ui.fresh) ui.fresh = null; },
  frame(dt, st, ui) { if (ui.hintShow) { ui.hintShow.t -= dt; if (ui.hintShow.t <= 0) ui.hintShow = null; } if (ui.shake) ui.shake = Math.max(0, ui.shake - dt); if (ui.pop) ui.pop = Math.max(0, ui.pop - dt); },
  draw(ctx, st, ui, api) {
    ctx.drawImage(bgc(), 0, 0, W, H);
    for (let j = 0; j < 10; j++) { const ph = (ui.t * (0.12 + j * 0.013) + j * 0.37) % 1, x = 24 + ((j * 97) % (W - 48)) + Math.sin(ui.t * 2 + j) * 6; ctx.globalAlpha = 0.5 * (1 - ph); ctx.fillStyle = j % 3 ? '#a17be8' : '#f2c14e'; ctx.beginPath(); ctx.arc(x, 200 - ph * 130, 2 + (j % 3), 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    // tiêu đề
    text(ctx, T('Đã khám phá ', 'Discovered ') + st.got.length + '/' + N, 16, 30, 15, '#fff', 'left', 900); panel(ctx, 16, 40, 170, 7, 3.5, '#4a3d70'); panel(ctx, 16, 40, Math.max(7, 170 * st.got.length / N), 7, 3.5, '#f2c14e');
    api.btn('hint', W - 176, 14, 80, 38, '💡 ' + st.hint, { bg: st.hint ? '#f2c14e' : '#5a5274', fg: '#352d5c', size: 14 }); api.btn('book', W - 88, 14, 76, 38, T('📒 Sổ', '📒 Book'), { bg: '#7b68c8', size: 13 });
    // nồi trộn
    panel(ctx, 12, 62, W - 24, 140, 20, 'rgba(255,255,255,.08)'); const sx = ui.shake ? Math.sin(ui.shake * 60) * 6 : 0;
    const slot = (id, x, k) => { api.btn(id, x - 46 + sx, 84, 92, 92, '', { bg: k >= 0 ? '#fff' : 'rgba(255,255,255,.14)', r: 20 }); if (k >= 0) { drawE(ctx, k, x + sx, 126, 40); text(ctx, NAME(k), x + sx, 170, 10.5, '#352d5c', 'center', 800); } else text(ctx, '?', x, 142, 30, 'rgba(255,255,255,.4)', 'center', 900); };
    slot('sa', 80, st.a); text(ctx, '+', W / 2 - 34, 142, 28, '#fff', 'center', 900); slot('sb', 180, st.b);
    text(ctx, '=', 248, 142, 26, '#fff', 'center', 900); { const a = ui.last != null ? 0.55 + 0.25 * Math.sin(ui.t * 4) : 0.25; ctx.globalAlpha = a; ctx.drawImage(glow(), 304 - 52, 130 - 52, 104, 104); ctx.globalAlpha = 1; } ctx.save(); ctx.translate(304, 130); const pz = ui.pop ? 1 + ui.pop : 1; ctx.scale(pz, pz);
    if (ui.last != null) drawE(ctx, ui.last, 0, 0, 36); else { bong(ctx, 0, 4, 18); } ctx.restore();
    if (ui.msg) text(ctx, ui.msg, W / 2, 196, 11, '#d6cff0', 'center', 800);
    // thư viện
    const pages = Math.max(1, Math.ceil(st.got.length / PER)); st.page = Math.min(st.page, pages - 1); const list = st.got.slice(st.page * PER, st.page * PER + PER);
    list.forEach((k, j) => { const x = 12 + (j % 6) * TILE, y = 210 + Math.floor(j / 6) * 64, sel = st.a === k || st.b === k, hl = ui.hintShow && (ui.hintShow.a === k || ui.hintShow.b === k);
      api.btn('el' + k, x + 2, y, TILE - 4, 60, '', { bg: sel ? '#f2c14e' : '#fff', r: 12, ring: hl ? '#3fb47a' : null }); drawE(ctx, k, x + TILE / 2, y + 25, 24);
      const nm = NAME(k); text(ctx, nm.length > 9 ? nm.slice(0, 8) + '…' : nm, x + TILE / 2, y + 53, 8.8, '#352d5c', 'center', 800);
      if (!st.shown.includes(k)) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x + TILE - 9, y + 7, 4, 0, 7); ctx.fill(); } });
    if (pages > 1) { api.btn('prev', 12, H - 46, 70, 38, '◀', { bg: st.page ? '#7b68c8' : '#5a5274', size: 16 }); api.btn('next', W - 82, H - 46, 70, 38, '▶', { bg: st.page < pages - 1 ? '#7b68c8' : '#5a5274', size: 16 }); text(ctx, (st.page + 1) + ' / ' + pages, W / 2, H - 22, 13, '#fff', 'center', 900); }
    else text(ctx, Hub.isTouch ? T('Chạm hai thứ để trộn', 'Tap two things to mix') : T('Bấm hai thứ để trộn · H gợi ý', 'Click two things to mix · H for a hint'), W / 2, H - 22, 11.5, '#b8afd8', 'center', 700);
    if (ui.hintShow) { const h = ui.hintShow; panel(ctx, 40, H - 96, W - 80, 44, 14, '#3fb47a'); text(ctx, '💡 ' + E[h.a][1] + ' ' + NAME(h.a) + ' + ' + E[h.b][1] + ' ' + NAME(h.b), W / 2, H - 69, 12.5, '#fff', 'center', 900); }
    if (ui.fresh != null) { const k = ui.fresh; ctx.fillStyle = 'rgba(20,14,35,.7)'; ctx.fillRect(0, 0, W, H); panel(ctx, 40, 170, W - 80, 250, 24, '#fff');
      ctx.save(); ctx.translate(W / 2, 250); ctx.rotate(ui.t * 0.6); ctx.fillStyle = 'rgba(242,193,78,.22)'; for (let j = 0; j < 12; j++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -78); ctx.lineTo(10, -78); ctx.fill(); } ctx.restore();
      ctx.save(); ctx.translate(W / 2, 250); ctx.rotate(Math.sin(ui.t * 3) * 0.08); if (E[k][0] === 'bong') bong(ctx, 0, 0, 36); else text(ctx, E[k][1], 0, 22, 64, '#000', 'center', 400); ctx.restore();
      text(ctx, T('Khám phá mới!', 'New discovery!'), W / 2, 196, 13, '#6c58bf', 'center', 900); text(ctx, NAME(k), W / 2, 322, 22, '#352d5c', 'center', 900);
      const [a, b] = ui.freshFrom; text(ctx, E[a][1] + ' ' + NAME(a) + '  +  ' + E[b][1] + ' ' + NAME(b), W / 2, 350, 11, '#8a83a8', 'center', 700);
      api.btn('closeNew', W / 2 - 70, 366, 140, 40, T('Tuyệt!', 'Great!'), { bg: '#7b68c8' }); }
    if (ui.book) { ctx.fillStyle = 'rgba(20,14,35,.85)'; ctx.fillRect(0, 0, W, H); panel(ctx, 12, 20, W - 24, H - 40, 20, '#fff'); text(ctx, T('📒 Sổ công thức', '📒 Recipe book'), W / 2, 52, 17, '#352d5c', 'center', 900);
      const st0 = ui.bp * 24; for (let j = 0; j < 24 && st0 + j < N; j++) { const k = st0 + j, x = 22 + (j % 4) * 80, y = 70 + Math.floor(j / 4) * 74, has = st.got.includes(k); panel(ctx, x, y, 74, 68, 12, has ? '#f3efe6' : '#ece8f3');
        if (has) { if (E[k][0] === 'bong') bong(ctx, x + 37, y + 30, 14); else text(ctx, E[k][1], x + 37, y + 38, 26, '#000', 'center', 400); const nm = NAME(k); text(ctx, nm.length > 11 ? nm.slice(0, 10) + '…' : nm, x + 37, y + 60, 9, '#352d5c', 'center', 800); } else text(ctx, '❔', x + 37, y + 42, 22, '#b8afd8', 'center', 400); }
      api.btn('bprev', 24, H - 78, 70, 40, '◀', { bg: '#7b68c8' }); api.btn('bnext', W - 94, H - 78, 70, 40, '▶', { bg: '#7b68c8' }); text(ctx, (ui.bp + 1) + '/' + Math.ceil(N / 24), W / 2, H - 52, 13, '#352d5c', 'center', 900);
      api.btn('book', W / 2 - 50, H - 78, 100, 40, T('Đóng', 'Close'), { bg: '#e8536f', size: 12, hidden: false }); }
  }
});
function drawE(ctx, k, x, y, s) { if (E[k][0] === 'bong') bong(ctx, x, y + s * 0.1, s * 0.42); else text(ctx, E[k][1], x, y + s * 0.36, s, '#000', 'center', 400); }
function mix(st, ui, api) { const a = st.a, b = st.b, key = Math.min(a, b) + ',' + Math.max(a, b), k = R.get(key); st.tries++; st.shown.push(a, b); st.shown = [...new Set(st.shown)];
  setTimeout(() => { st.a = -1; st.b = -1; }, 450);
  if (k == null) { ui.shake = 0.3; ui.msg = T('Không có phản ứng gì…', 'Nothing happens…'); ui.last = null; Hub.sound.play('error'); return; }
  ui.last = k; ui.pop = 0.4;
  if (st.got.includes(k)) { ui.msg = NAME(k) + T(' – đã có rồi', ' – already found'); Hub.sound.play('pop'); return; }
  st.got.push(k); ui.fresh = k; ui.freshFrom = [a, b]; ui.msg = ''; if (st.got.length % 3 === 0) st.hint++; Hub.sound.play('record'); api.P.burst(304, 130, '#f2c14e', 18, 140);
  const n = st.got.length; if (n >= 25) Hub.unlock('d25'); if (n >= 60) Hub.unlock('d60'); if (n >= N) Hub.unlock('all'); if (E[k][0] === 'bong') Hub.unlock('bong'); st.page = Math.ceil(n / PER) - 1; api.save(); }

let BG = null, GL = null;
function mk(w, h) { const c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1); c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d); return [c, x]; }
function bgc() { if (BG) return BG; const [c, x] = mk(W, H); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#271d44'); g.addColorStop(0.5, '#33295a'); g.addColorStop(1, '#4a3b70'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let j = 0; j < 60; j++) { x.globalAlpha = 0.15 + ((j * 37) % 10) / 25; x.fillStyle = '#fff'; x.beginPath(); x.arc((j * 151) % W, (j * 89) % H, 0.6 + (j % 3) * 0.4, 0, 7); x.fill(); } x.globalAlpha = 1;
  const r = x.createRadialGradient(W / 2, 132, 10, W / 2, 132, 190); r.addColorStop(0, 'rgba(161,123,232,.35)'); r.addColorStop(1, 'rgba(161,123,232,0)'); x.fillStyle = r; x.fillRect(0, 0, W, 330);
  x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(12.75, 62.75, W - 25.5, 138.5, 20); x.stroke(); BG = c; return c; }
function glow() { if (GL) return GL; const [c, x] = mk(104, 104); const r = x.createRadialGradient(52, 52, 4, 52, 52, 52); r.addColorStop(0, 'rgba(255,220,120,.9)'); r.addColorStop(0.4, 'rgba(242,156,60,.35)'); r.addColorStop(1, 'rgba(242,156,60,0)'); x.fillStyle = r; x.fillRect(0, 0, 104, 104); GL = c; return c; }
