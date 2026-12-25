// Bed War: Đại Chiến Khối – điều phối: menu, trận đấu, vòng lặp, máy ảnh, hiệu ứng, kết quả
import { buildAtlas, SKINS, paintSkin, itemIcon } from './atlas.js';
import * as RD from './render.js'; // [qa] dprFor/resMin/lobbyCam của gfx w38 (có dự phòng nếu render.js chưa có)
const { Renderer, autoQualityStep } = RD;
const dprFor = RD.dprFor || ((q, W, H, d) => Math.min(d, [1.25, 2, 3][q == null ? 1 : q])); const resMin = RD.resMin || (() => 0.6);
const startScale = RD.startScale || (() => 1), devClass = RD.devClass || (() => 'desk'), resStep = RD.resStep || ((a, n, i, j, s) => s); // [w39perf]
import { Scene, drawPreview } from './draw.js';
import { Game } from './sim.js';
import { G } from './world.js';
import { Bot, DIFF } from './ai.js';
import { Input } from './input.js';
import { Hud, fmtT } from './hud.js';
import { swapSlots, QCHAT } from './hudcalc.js'; // [inv] [chat]
import { UI, Shop } from './ui.js';
import { THEMES, TEAMS, ITEMS, BLOCKS, B, RES, UPGRADES, TRAPS, woolOf } from './data.js';
import { CAMPAIGN, COURSES, courseBuilder, arenaBuilder, duelArenaBuilder, tutorialBuilder, dailyCfg, RULES, ruleOf, ruleInit, ruleStep } from './modes.js';
import { loadProfile, saveProfile, addXp, unlockedAt, AURAS, KILLFX } from './prog.js';
import * as Audio from './audio.js';
import * as Prog from './prog.js'; // [map] theo yêu cầu ui: hiệu ứng phá giường / điệu nhảy thắng (Prog.bedFx/victoryFx có thể chưa có → kiểm tra trước khi gọi)
import { drawGear, overlayGear } from './gear.js'; // [arsenal]
import { buildOutline } from './models.js'; // [tggfx]
import { Pings } from './ping.js';
import { Online } from './online.js'; // [online]
import { m4, trs, mul, clamp, lerp, lookDir, angDiff, xform } from './math.js';

const Hub = window.Hub; const T = (vi, en) => Hub.t(vi, en); const L = (o) => T(o.vi, o.en);
Hub.ownKeys = true; // có bảng "Phím điều khiển" riêng trong game
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BOT_NAMES = ['Mèo Ú', 'Tí Sún', 'Cò Lửa', 'Bin Bin', 'Gấu Mập', 'Sóc Nâu', 'Kiến Lửa', 'Cáo Bạc', 'Rồng Con', 'Ốc Sên', 'Bắp Rang', 'Củ Cải', 'Na Na', 'Tôm Hùm', 'Mít Tơ', 'Cú Mèo', 'Bò Sữa', 'Chuột Chũi', 'Vịt Bầu', 'Khỉ Con'];
const OR = () => window.TGOrient;
const TIC = {}; import('./icons.js').then((m) => { TIC.ic = (n) => '<span class="tsvg" style="display:block;width:calc(var(--bs) * .4);height:calc(var(--bs) * .4)">' + m.ic(n).replace('<svg ', '<svg style="width:100%;height:100%;display:block" ') + '</span>'; }).catch(() => { /* [qa] bộ biểu tượng SVG của ui (w38) – chưa có thì giữ ký tự */ });
const mkey = (th) => ((th | 0) * 2) % 12; // [map] giọng nhạc theo bản đồ (12 bản đồ → không vượt 1 quãng tám)
const FONTS = [];

class App {
  constructor() {
    this.prof = fixProf(loadProfile()); this.cv = $('cv'); this.hud2 = $('hud'); this.uiRoot = $('ui');
    this.atlas = buildAtlas(); this.r = new Renderer(this.cv); this.r.setAtlas(this.atlas);
    this.scene = new Scene(this.r); this.scene.setAtlasCanvas(this.atlas);
    // [w43-crash] mất ngữ cảnh WebGL (GPU/trình điều khiển khởi động lại, hết bộ nhớ GPU, máy ngủ dậy…): trước đây không xử lý → nền 3D đen/đứng
    // vĩnh viễn (trình duyệt chỉ trả lại ngữ cảnh khi trang gọi preventDefault). Giờ: chờ trả lại, dựng lại bộ vẽ + toàn bộ lưới; mất lần 2 → mức Nhanh
    this.cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.glLost = performance.now(); this.glLoss = (this.glLoss || 0) + 1; console.warn('[thu-giuong] WebGL lost', this.glLoss); });
    this.cv.addEventListener('webglcontextrestored', () => this.glRestore());
    this.ctx2 = this.hud2.getContext('2d');
    this.twC = new Map(); this.views = []; this.huds = []; this.shops = []; this.humans = []; this.cams = []; this.dmgNums = []; this.pings = new Pings(this); this.state = 'menu'; this.paused = false; this.def = null; this.game = null;
    this.touchRoot = document.createElement('div'); this.touchRoot.className = 'touch'; this.uiRoot.appendChild(this.touchRoot);
    this.viewRoot = document.createElement('div'); this.viewRoot.className = 'views'; this.uiRoot.appendChild(this.viewRoot);
    this.ui = new UI(this.uiRoot, this);
    this.input = new Input(this.touchRoot, this.cv, { onUnlock: () => this.onUnlock(), safe: () => this.safe(), autoJump: () => this.prof.set.autoJump, autoSprint: () => this.prof.set.autoSprint, haptic: () => Hub.vibrate(6), onTap: (i, nx, ny) => this.onTap(i, nx, ny) }); // [tgplay]
    this.applySettings();
    this.dpr = 1; this.ft = 16; this.slowT = 0;
    this.resize(); OR().onChange(() => this.resize()); addEventListener('resize', () => this.resize());
    Hub.on('safearea', () => this.layout());
    Hub.on('pause', () => { if (this.net && this.state === 'match') { this.input.unlock(); this.input.release(); return; } this.paused = true; this.input.unlock(); Audio.music(false); }); // [online] trận online không dừng được
    // [qa] tự xử lý ẩn tab: ở sảnh/màn kết quả không hiện thẻ "Tạm dừng" chung của cổng (trước đây quay lại sảnh thấy thẻ Tạm dừng + nút Chơi lại vô nghĩa);
    // giữa trận offline → mở menu tạm dừng của game (giống Esc), trận online → chỉ nhả phím / chuột (trận vẫn chạy)
    try { Hub.idle = true; } catch (e) { /* */ }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) return; this.input.release(); if (this.state !== 'match') return; if (this.net) { this.input.unlock(); return; } if (!this.pauseEl) this.openPause(); });
    Hub.on('resume', () => { this.paused = false; this.closePauseMenu(); if (this.state === 'match') Audio.music(true, this.musicKey); });
    Hub.on('restart', () => { if (this.net) return; if (this.def) this.startMatch(this.def); });
    // [online] vào phòng từ link mời (#/g/thu-giuong?room=MÃ) hoặc phòng đã mở sẵn
    Hub.on('netjoin', (room) => this.enterOnline(room));
    Hub.on('settings', () => { Audio.applyVol(); });
    Hub.on('meta', () => { if (this.state === 'menu' && this.ui.layer.classList.contains('main')) { /* thành tích đã tải */ } });
    Hub.onBack(() => { if (this.shops.some((s) => s && s.open)) { this.shops.forEach((s, i) => s && s.open && this.closeShop(i)); return true; } if (this.net && this.state !== 'match') { this.leaveOnline(); return true; } if (this.state === 'menu' && !this.ui.layer.classList.contains('main')) { this.ui.main(); return true; } });
    // Esc/P: tự xử lý (không để thẻ tạm dừng mặc định chen vào giữa trận)
    addEventListener('keydown', (e) => {
      if (this.state !== 'match') return;
      if (this.input.capture) return; // [keys] đang đổi phím
      { const h = this.huds[0]; if (h && h.qcOpen) { const m = /^(Digit|Numpad)([1-8])$/.exec(e.code); if (m || e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); if (m && !e.repeat && this.net) this.net.chat(+m[2] - 1); h.qchat(false); return; } } } // [chat] bảng trò chuyện mở: số 1–8 chọn câu (không đổi ô đồ), Esc đóng
      if (e.code === 'Escape' || this.humans.length < 2 && this.input.is(e.code, 'pause')) {
        e.stopImmediatePropagation(); e.preventDefault();
        if (this.shops.some((s) => s && s.open)) { this.shops.forEach((s, i) => s && s.open && this.closeShop(i)); return; }
        if (this.pauseEl) this.resumeFromMenu(); else this.openPause();
      }
      if (e.code === 'KeyR' || e.code === 'KeyP') { if (!e.repeat) this.input.key(e, true); e.stopImmediatePropagation(); } // [keys] chặn phím tắt của cổng game (R chơi lại, P dừng) nhưng vẫn giao cho điều khiển nếu được gán
    }, true);
    addEventListener('pointermove', (e) => { if (this.state !== 'menu' || e.pointerType === 'touch') return; const O = window.TGOrient; const [x, y] = O ? O.toLocal(e.clientX, e.clientY) : [e.clientX, e.clientY]; const w = O ? O.w : innerWidth, h = O ? O.h : innerHeight; this.lobbyPtr = [clamp(x / w * 2 - 1, -1, 1), clamp(y / h * 2 - 1, -1, 1)]; }, { passive: true }); // [w43] sảnh: thị sai theo con trỏ
    this.cv.addEventListener('click', () => { if (this.state === 'match' && !this.paused && !Hub.isTouch && !this.anyShop()) this.input.lock(); });
    this.last = performance.now(); this.acc = 0;
    try { Hub.menuBtn = false; } catch (e) { /* */ } // [w28] game có nút ☰ riêng (trong trận) + nút Thoát ở menu chính
    window.__t = this.testApi();
    this.menu();
    if (Hub.net && Hub.net.room) setTimeout(() => this.enterOnline(Hub.net.room), 0);
    requestAnimationFrame((t) => this.frame(t));
  }
  safe() { const s = Hub.safe || { t: 0, r: 0, b: 0, l: 0 }; if (OR().rot) return { t: s.r, r: s.b, b: s.l, l: s.t }; return s; }
  sfx(n, a) { Audio.play(n, null, 0, 0, a); }
  applySettings() { const s = this.prof.set; this.input.setKeys(s.keys); if (this.ui && this.ui.applyScale && this.input.uiK !== undefined) this.ui.applyScale(); this.input.sens = s.sens; this.input.invertY = s.invertY; this.input.tlay = s.tl && typeof s.tl === 'object' ? s.tl : null; this.input.tbo = s.tbo == null ? 1 : Math.max(0.3, Math.min(1, +s.tbo || 1)); if (this.input.tz) this.input.layoutTouch(); /* [tlay] */ this.autoQ = !(s.quality >= 0); const q0 = this.quality; if (!this.autoQ) this.quality = s.quality | 0; else { if (this.qAuto == null) this.qAuto = this.autoStartQ(); this.quality = this.qAuto; } if (this.r && this.r.setQuality) this.r.setQuality(this.quality); if (q0 !== this.quality || this.resScale == null) { this.resScale = null; this.rsA = null; } this.resize(); }
  // [tgB] chất lượng Tự động: máy cảm ứng bắt đầu ở Mượt, máy tính ở Đẹp; adaptRes nâng/hạ theo thời gian khung thực tế
  autoStartQ() { if (this.r && this.r.soft) return 0; const touch = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || (Hub && Hub.isTouch); return touch ? 0 : 1; }
  // [w43-crash] ngữ cảnh WebGL đã được trả lại: mọi chương trình/lưới/kết cấu cũ đã mất → dựng lại bộ vẽ + cảnh (bộ đệm lưới nhân vật, vật phẩm…), dựng lại các đoạn
  glRestore() {
    try {
      this.r = new Renderer(this.cv); this.r.setAtlas(this.atlas); this.scene = new Scene(this.r); this.scene.setAtlasCanvas(this.atlas); this.olMesh = null;
      if (this.glLoss >= 2 && this.quality > 0) { this.quality = 0; if (this.qAuto != null) this.qAuto = 0; } // mất lặp lại → GPU quá sức: mức nhẹ nhất
      this.r.setQuality(this.quality); if (this.envTheme != null) this.setEnv(this.envTheme);
      this.r.clearChunks(); if (this.game) { this.game.world.markAll(); this.warmT = 1; }
      this.glLost = 0; this.resizeGL();
    } catch (e) { console.warn('[thu-giuong] WebGL restore', e); }
  }
  setAutoQ(q, keep) { if (q === this.quality) return; this.quality = this.qAuto = q; this.r.setQuality(q); if (!keep) this.resizeGL(); }
  saveProf() { saveProfile(this.prof); }
  anyShop() { return this.shops.some((s) => s && s.open); }
  // ---------- kích thước ----------
  // [w39perf] loại máy (điện thoại / máy tính bảng / máy tính) theo màn hình thật, không theo khung chia đôi
  devCls() { const touch = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || !!(Hub && Hub.isTouch); const sw = (screen && screen.width) || this.W, sh = (screen && screen.height) || this.H; return devClass(sw, sh, touch); }
  startRes() { return startScale(this.quality, this.W, this.H, devicePixelRatio || 1, this.devCls()); }
  // tỉ lệ vẽ thực: trong trận = resScale (tự chỉnh); sảnh (nền sau bảng chọn) = mức khởi đầu, không bao giờ cao hơn
  effScale() { if (this.resScale == null) this.resScale = this.startRes(); return this.state === 'menu' ? Math.min(this.resScale, this.startRes()) : this.resScale; }
  resize() {
    const o = OR(); o.update && o.update(); const W = o.w, H = o.h; const re = this.W && Math.abs(W * H - this.W * this.H) > 0.25 * this.W * this.H; this.W = W; this.H = H;
    if (re) { this.resScale = null; this.rsA = null; } // [w39perf] cửa sổ đổi diện tích > 25 % (không phải xoay, thanh công cụ Safari ẩn/hiện) → tính lại mức khởi đầu
    this.dpr = dprFor(this.quality, W, H, devicePixelRatio || 1, this.devCls()) * this.effScale(); // [w38gfx] trần DPR + ngân sách điểm ảnh theo mức · [w39perf] × mức khởi đầu / tự chỉnh
    this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr); this.h2used = true;
    const d2 = Math.min(devicePixelRatio || 1, 2); this.d2 = d2; this.hud2.width = Math.round(W * d2); this.hud2.height = Math.round(H * d2);
    this.layout();
  }
  layout() {
    const n = Math.max(1, this.humans.length), W = this.W, H = this.H; const side = W >= H * 1.1;
    this.rects = n === 1 ? [{ x: 0, y: 0, w: W, h: H }] : side ? [{ x: 0, y: 0, w: W / 2, h: H }, { x: W / 2, y: 0, w: W / 2, h: H }] : [{ x: 0, y: 0, w: W, h: H / 2 }, { x: 0, y: H / 2, w: W, h: H / 2 }];
    this.views.forEach((v, i) => { const r = this.rects[i]; Object.assign(v.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); v.classList.toggle('narrow', r.w < 560); v.classList.toggle('short', r.h < 360); });
    if (this.input.touchOn) { this.input.zones = this.rects.map((r, i) => ({ ...r, r: i === this.rects.length - 1 || side, scale: Math.max(0.78, Math.min(1.25, Math.min(r.w / 760, r.h / 380))) })); this.input.layoutTouch(); }
    document.documentElement.style.setProperty('--sa-t', this.safe().t + 'px'); document.documentElement.style.setProperty('--sa-r', this.safe().r + 'px'); document.documentElement.style.setProperty('--sa-b', this.safe().b + 'px'); document.documentElement.style.setProperty('--sa-l', this.safe().l + 'px');
  }
  // ---------- menu + trận nền ----------
  menu() {
    this.state = 'menu'; this.def = null; Hub.textInput = false; this.input.enabled = false; this.input.unlock(); this.closePauseMenu();
    this.teardownViews(); this.touchRoot.innerHTML = ''; this.input.touchOn = false; this.input.tz = null;
    const theme = (Math.random() * THEMES.length) | 0;
    this.newGame({ theme, nTeams: 4, seed: (Math.random() * 1e6) | 0, attract: true });
    this.lobbyScene(); // [w43] sảnh: không còn trận máy đánh nhau phía sau – nhân vật của bạn đứng cạnh giường đội, cảnh yên tĩnh
    this.orbit = Math.random() * 280; this.ui.main(); Audio.music(true, mkey(theme)); this.musicKey = mkey(theme);
    this.setEnv(theme); this.idleWarm();
  }
  newGame(cfg) {
    this.game = new Game(cfg, this.makeFx()); this.pings.reset(); this.r.clearChunks(); this.game.world.markAll();
    // [flow] vào trận nhanh: chỉ dựng ngay các đoạn quanh điểm nhìn đầu (đảo nhà / tâm bản đồ ở menu), phần còn lại dựng dần trong vài khung đầu
    // (ưu tiên đoạn trong khung nhìn, ngân sách lớn hơn lúc khởi động) và được che bằng lớp mờ dần màu trời
    { const w = this.game.world, tg = this.game.map.teams[0], sp = tg && tg.spawn; /* [w43] sảnh cũng dựng trước đảo nhà (nhân vật sảnh đứng ở đó) */ const f = sp ? [sp[0] + 0.5, sp[1] + 1.6, sp[2] + 0.5] : [w.sx / 2, G + 10, w.sz / 2];
      let near = 0; for (const k of w.dirty) { const x = (k % w.cx) * 16 + 8, z = (((k / w.cx) | 0) % w.cz) * 16 + 8, y = ((k / (w.cx * w.cz)) | 0) * 16 + 8; if (Math.hypot(x - f[0], (y - f[1]) * 1.5, z - f[2]) < 30) near++; }
      this.r.rebuild(w, near, f); this.r.rebuild(w, 1e9, f, performance.now() + 6); this.warmT = 1.5; this.fadeA = 1; this.camPos = f.slice(); }
    this.pruneModels();
    this.buildMinimap(); this.scene.parts = []; this.scene.stuck = []; this.dmgNums = [];
    this.game.world.listeners.push((x, y, z) => this.mmUpdate(x, z));
    return this.game;
  }
  addBot(team, diff, role, name, kit, res) { const g = this.game; const p = g.addPlayer({ name: name || BOT_NAMES[(Math.random() * BOT_NAMES.length) | 0], team, skin: SKINS[(Math.random() * SKINS.length) | 0].id, tone: (Math.random() * 5) | 0, start: kit }); if (res) p.res = res.slice(); p.bot = new Bot(g, p, diff, role); return p; }
  setEnv(theme) {
    this.envTheme = theme; // [w43-crash] dựng lại sau khi mất ngữ cảnh WebGL
    const th = THEMES[theme] || THEMES[0]; const s = th.sky; const night = !!th.night;
    // [world] hướng nắng/sắc ánh sáng theo chủ đề; truyền cả chủ đề để bộ vẽ dựng biển, thời tiết, hiệu ứng trời
    const sd = th.sunDir || (night ? [-0.3, 0.6, 0.5] : [0.45, 0.55, -0.6]); const li = th.sunDir ? [sd[0], Math.max(0.62, sd[1] * 1.6), sd[2]] : (night ? [-0.35, 0.65, 0.55] : [0.45, 0.72, -0.5]);
    this.r.setEnv({ theme: th, top: s[0], hor: s[1], bot: [s[1][0] * 0.55, s[1][1] * 0.6, s[1][2] * 0.75], sunDir: sd, night, fog: th.fog, fogN: 50, fogF: 175, day: night ? 0.9 : 1, tint: th.tint || (night ? [0.82, 0.8, 1.0] : [1, 1, 1]), clY: th.clY, cloud: th.cloud, cloudShade: night ? [0.16, 0.08, 0.12] : [s[1][0] * 0.75, s[1][1] * 0.78, s[1][2] * 0.88], light: li });
    this.theme = theme;
  }
  // ---------- bắt đầu các chế độ ----------
  startQuick(q) { this.saveProf(); if (q.teams > 4 && q.size > 2) q = Object.assign({}, q, { size: 2 }); /* [tgA26] 8 đội tối đa đôi (đỡ nặng máy) */ const theme = q.theme < 0 ? (Math.random() * THEMES.length) | 0 : q.theme; this.startMatch({ kind: 'quick', theme, teams: q.teams, size: q.size, diff: q.diff, humans: 1, seed: (Math.random() * 1e6) | 0, rule: q.rule | 0 }); }
  startTwo(q) { const theme = q.theme < 0 ? (Math.random() * THEMES.length) | 0 : q.theme; this.startMatch({ kind: 'two', mode: q.mode, theme, teams: q.mode === 'coop' ? 4 : 2 + q.bots, size: q.mode === 'coop' ? 2 : 1, diff: q.diff, humans: 2, seed: (Math.random() * 1e6) | 0 }); }
  startCampaign(i) { const c = CAMPAIGN[i]; this.startMatch({ kind: 'camp', ci: i, c, theme: c.theme, teams: c.teams || 2, size: c.size || 1, esize: c.esize, diff: c.diff || 0, humans: 1, seed: 1000 + i * 77, kit: c.kit, res: c.res }); }
  startCourse(i) { this.startMatch({ kind: 'course', course: COURSES[i], ci: i, theme: 0, humans: 1 }); }
  startArena() { this.startMatch({ kind: 'arena', theme: 0, humans: 1 }); }
  startPvp(diff = 2, theme = 0) { this.startMatch({ kind: 'pvp', theme, diff, humans: 1 }); } // [map] đấu tập 1v1 với máy
  startDaily(d) { this.startMatch({ kind: 'daily', theme: d.theme, teams: d.teams, size: 1, diff: d.diff, humans: 1, seed: d.seed, kit: d.mod.kit, res: d.mod.res, mcfg: d.mod.cfg, mod: d.mod }); }
  // ---------- [online] mỗi người một máy ----------
  openOnline() {
    if (!Hub.net || !Hub.net.supported) { Hub.toast(T('Cần có mạng để chơi online.', 'You need to be online to play online.')); return; }
    this.saveProf();
    Hub.net.lobby({ min: 2, max: 8, title: T('Bed War online', 'Bed War online') }).then((room) => { if (room) this.enterOnline(room); });
  }
  enterOnline(room) {
    if (!room || (this.net && this.net.room === room)) return;
    if (this.net) this.net.leave();
    this.net = new Online(this, room);
    this.menuBg(); this.ui.onlineLobby(this.net);
  }
  // nền menu (trận máy tự chơi) không kèm màn hình chính
  menuBg() {
    this.matchUi(true);
    this.state = 'menu'; this.def = null; Hub.textInput = false; this.input.enabled = false; this.input.unlock(); this.closePauseMenu(); this.specEnd();
    this.teardownViews(); this.touchRoot.innerHTML = ''; this.input.touchOn = false; this.input.tz = null; this.humans = []; this.endT = null;
    this.menuGameOnly(); this.orbit = Math.random() * 280; this.musicKey = mkey(this.theme); Audio.music(true, this.musicKey); this.idleWarm();
  }
  startOnline(def, net) {
    this.def = def; this.closePauseMenu(); this.ui.clear(); Hub.textInput = true; this.paused = false; this.specEnd(); this.netBanner(null);
    if (this.resEl) { this.resEl.remove(); this.resEl = null; }
    const RU = ruleOf(def.rule); const g = this.newGame({ theme: def.theme, nTeams: def.teams, seed: def.seed, ...(RU.cfg || {}) }); this.setEnv(def.theme); // [map] luật chơi online
    this.humans = [];
    for (const r of def.ro) {
      const mine = r.s === def.me;
      const p = g.addPlayer({ name: r.n, team: r.t, human: mine ? 0 : -1, skin: r.sk, tone: r.to, start: RU.kit }); if (RU.res) p.res = RU.res.slice();
      p.seat = r.s; p.aura = r.au || 'none'; p.killfx = r.kf || 'poof'; p.assist = !!r.as; p.bedfx = r.bf || 'splinter'; p.dance = r.dn || 'cheer'; p.title = r.ti || '';
      if (mine) { p.assist = Hub.isTouch; this.humans.push(p); }
      if (net.host && r.s < 0) p.bot = new Bot(g, p, def.diff, r.r || 'rush');
    }
    ruleInit(g, def.rule); net.attach(g);
    this.matchT = 0; this.endT = null; this.tutStep = 0; this.objDone = false; this.forceWin = null;
    this.matchUi(true); this.setupViews();
    this.cams = this.humans.map(() => ({ mode: this.prof.set.cam, fov: this.prof.set.fov, shake: 0, roll: 0, bob: 0, eyeH: 1.58, fovK: 1, dyaw: 0 }));
    this.state = 'match'; this.input.enabled = true; this.input.setHumans(1); this.input.wantLock = !Hub.isTouch;
    Hub.started(); this.musicKey = mkey(def.theme); Audio.music(true, this.musicKey);
    this.startAnnounce();
  }
  matchUi(on) { this.viewRoot.style.display = on ? '' : 'none'; this.touchRoot.style.display = on ? '' : 'none'; this.sbOn = false; }
  // trận online xong / chủ phòng mở sảnh mới → về nền sảnh
  leaveOnlineMatch() { if (this.resEl) { this.resEl.remove(); this.resEl = null; } this.shops.forEach((s, i) => this.closeShop(i)); this.menuBg(); }
  leaveOnline() { const n = this.net; this.net = null; if (n) n.leave(); if (this.resEl) { this.resEl.remove(); this.resEl = null; } this.netBanner(null); if (this.endEl) { this.endEl.remove(); this.endEl = null; } this.menu(); }
  // phòng đã đóng (chủ phòng rời…): thông báo rõ rồi về menu
  onlineEnded(msg) {
    if (this.endEl) return; this.input.unlock(); this.input.release(); if (this.state === 'match') this.input.enabled = false;
    const el = document.createElement('div'); el.className = 'pause netend'; this.endEl = el;
    el.innerHTML = `<div class="pcard"><h2>🌐 ${T('Phòng đã đóng', 'Room closed')}</h2><p class="pnote">${esc(msg)}</p><button class="go" data-a="menu">🏠 ${T('Về menu chính', 'Main menu')}</button></div>`;
    el.addEventListener('click', (e) => { if (e.target.closest('[data-a]')) { this.sfx('click'); this.leaveOnline(); } });
    this.uiRoot.appendChild(el);
  }
  netBanner(text) {
    let b = this.bannerEl; if (!text) { if (b) { b.remove(); this.bannerEl = null; } return; }
    if (!b) { b = this.bannerEl = document.createElement('div'); b.className = 'netbar'; b.setAttribute('role', 'status'); this.uiRoot.appendChild(b); }
    b.textContent = text;
  }
  // chủ phòng đang ẩn thẻ (khung hình dừng): bước mô phỏng thô theo đồng hồ để khách không đứng hình
  bgStep() {
    const now = performance.now(); const dt = (now - this.last) / 1000; if (dt < 0.09) return; this.last = now;
    this.acc += Math.min(dt, 1); let n = 0; const st = 1 / 60, g = this.game;
    while (this.acc >= st && n < 60) { for (const p of g.players) { p.px = p.x; p.py = p.y; p.pz = p.z; } this.preStep(); this.net.step(st); this.acc -= st; n++; }
    if (this.state === 'match') this.matchLogic(Math.min(dt, 1));
  }
  shopResult(hi, kind, v, r) {
    if (kind === 'swap') return;
    if (r === 'ok') { this.onBought(hi, v); if (this.shops[hi]) this.shops[hi].render(); return; }
    this.sfx('poor'); const msg = { poor: T('Không đủ tài nguyên', 'Not enough resources'), full: T('Túi đồ đầy', 'Inventory full'), owned: T('Đã sở hữu', 'Already owned'), max: T('Đã tối đa', 'Maxed out'), far: T('Hãy tới gần người bán', 'Walk up to a merchant') }[r];
    if (msg && this.huds[hi]) this.huds[hi].popup(msg, 'bad');
  }
  resultsOnline() {
    const g = this.game, net = this.net; if (this.state !== 'match' || !net) return; this.specEnd(); this.state = 'over'; Hub.textInput = false; this.input.unlock(); this.shops.forEach((s, i) => this.closeShop(i));
    const p = this.humans[0], st = this.prof.stats; const won = g.winner === p.team; const rank = g.rank(p.team), nT = g.teams.filter(Boolean).length;
    const score = p.kills * 10 + p.finals * 25 + p.beds * 60 + (won ? 250 : 0) + Math.max(0, nT - rank) * 40; const xp = Math.round(30 + score * 0.5);
    st.matches++; if (won) st.wins++; st.kills += p.kills; st.finals += p.finals; st.beds += p.beds; st.deaths += p.deaths; st.placed += p.placed; st.broken += p.brokenB; st.voids += p.voids || 0; st.best = Math.max(st.best, score);
    if (won) Hub.unlock('win1'); if (p.beds > 0) Hub.unlock('bed1'); if (st.beds >= 25) Hub.unlock('bed25'); if (p.finals >= 5) Hub.unlock('final5'); if (st.voids >= 10) Hub.unlock('void10'); if (st.placed >= 2000) Hub.unlock('builder'); if (won && p.deaths === 0) Hub.unlock('flawless');
    const ups = addXp(this.prof, xp); if (this.prof.level >= 20) Hub.unlock('lvl20'); this.saveProf();
    try { Hub.saveScore(score, { mode: 'online' }); } catch (e) { /* */ }
    Audio.music(false); if (won) Audio.play('levelup');
    net.matchOver(); this.matchUi(false);
    const rows = g.players.slice().sort((a, b) => a.team - b.team || (b.kills + b.finals * 2) - (a.kills + a.finals * 2));
    this.ui.onlineResults(net, { won, rank, nT, xp, ups, score, winner: g.winner, rows, me: p });
  }
  startMatch(def) {
    this.def = def; this.closePauseMenu(); this.ui.clear(); Hub.textInput = true; this.paused = false; if (Hub.resume) { try { Hub.resume(); } catch (e) { /* */ } }
    const RU = ruleOf(def.rule); // [map] luật chơi: cấu hình + đồ khởi đầu cho mọi người (cả máy)
    const cfg = { theme: def.theme, nTeams: def.teams || 2, seed: def.seed || 1, ...(RU.cfg || {}), ...(def.mcfg || {}) }; const kit = def.kit || RU.kit, res0 = def.res || RU.res;
    if (def.kind === 'course') Object.assign(cfg, { build: courseBuilder(def.course), infinite: true, noGens: true, noPhases: true, noWin: true, respawn: 0.4, respawnAlways: true, noBeds: true, voidY: G - 14 });
    if (def.kind === 'arena') Object.assign(cfg, { build: arenaBuilder(0), infinite: true, freeShop: true, noGens: true, noPhases: true, noWin: true, respawn: 1, respawnAlways: true, shopAnywhere: true, sx: 96, sz: 96, dummyTargets: true });
    if (def.kind === 'pvp') Object.assign(cfg, { build: duelArenaBuilder(def.theme | 0), infinite: true, freeShop: true, shopAnywhere: true, noGens: true, noPhases: true, noWin: true, noBeds: true, respawn: 1.5, respawnAlways: true, sx: 96, sz: 96, voidY: G - 14 });
    if (def.kind === 'camp' && def.c.tut) Object.assign(cfg, { build: tutorialBuilder(), noPhases: true, respawnAlways: true, respawn: 2, sx: 96, sz: 96, genTeams: [0] });
    const g = this.newGame(cfg); this.setEnv(def.theme);
    // người chơi
    this.humans = [];
    const htm = def.kind === 'two' && def.mode === 'vs' ? [0, 1] : [0, 0];
    for (let h = 0; h < def.humans; h++) {
      const p = g.addPlayer({ name: def.humans > 1 ? T('Người ', 'Player ') + (h + 1) : T('Bạn', 'You'), team: htm[h], human: h, skin: h === 0 ? this.prof.skin : 'knight', tone: h === 0 ? this.prof.tone : 2, start: kit });
      p.assist = Hub.isTouch; p.aura = h === 0 ? this.prof.aura : 'none'; p.killfx = h === 0 ? this.prof.killfx : 'poof';
      p.bedfx = h === 0 ? this.prof.bedfx || 'splinter' : 'splinter'; p.dance = h === 0 ? this.prof.dance || 'cheer' : 'cheer'; p.title = h === 0 ? this.prof.title || '' : '';
      if (res0) p.res = res0.slice();
      this.humans.push(p);
    }
    // máy
    if (def.kind === 'quick' || def.kind === 'two' || def.kind === 'daily' || (def.kind === 'camp' && !def.c.tut)) {
      const order = g.map.order;
      for (const t of order) {
        const humansHere = this.humans.filter((p) => p.team === t).length;
        const size = t === 0 ? def.size : (def.esize || def.size);
        for (let k = humansHere; k < size; k++) { const role = def.c && def.c.eRole && t !== 0 ? def.c.eRole : (size > 1 ? (k === 0 ? 'defend' : 'rush') : (Math.random() < 0.35 ? 'defend' : 'rush')); const b = this.addBot(t, t === 0 && this.humans.length ? Math.max(1, def.diff) : def.diff, role, null, RU.kit && !def.kit ? RU.kit : null, RU.res && !def.res ? RU.res : null); if (def.c && def.c.eRole === 'rush' && t !== 0) b.bot.gatherT = 6; }
      }
      if (def.c && def.c.fortress) this.buildFortress(1);
    }
    if (def.kind === 'arena') { for (const d of g.map.teams[1].dummies) { const q = g.addPlayer({ name: T('Bù nhìn', 'Dummy'), team: 1, dummy: true, skin: 'golem' }); q.dpos = [d[0], d[1], d[2], Math.PI / 2]; g.spawn(q, true); q.maxHp = 40; q.hp = 40; } }
    if (def.kind === 'pvp') { const b = this.addBot(1, def.diff, 'rush', T('Đấu sĩ', 'Sparring bot')); b.bot.gatherT = 0;
      // [glue] bộ đồ đấu tập: phát lúc vào trận VÀ mỗi lần hồi sinh (trước đây chết một lần là mất cung/tên/thuốc, chỉ còn kiếm gỗ + len)
      const KIT = [['sw2', 1], ['bow', 1], ['arrow', 16], ['heal', 2]]; const kitUp = (q) => { if (q.inv[0] && q.inv[0].id === 'sw0') q.inv[0] = null; for (const [id, n] of KIT) if (!q.inv.some((s) => s && s.id === id)) g.give(q, id, n); q.armor = Math.max(q.armor | 0, 2); q.sel = Math.max(0, q.inv.findIndex((s) => s && s.id === 'sw2')); };
      const sp0 = g.spawn; g.spawn = function (q, first) { sp0.call(this, q, first); if (!q.dummy && (q === b || q.human >= 0)) kitUp(q); };
      for (const q of [this.humans[0], b]) kitUp(q); }
    if (def.kind === 'course') { this.courseT = null; this.courseBest = this.prof.prac[def.course.id] || null; this.turretT = 2; }
    ruleInit(g, def.rule);
    this.matchT = 0; this.endT = null; this.tutStep = 0; this.objDone = false;
    // khung nhìn + giao diện
    this.setupViews();
    this.cams = this.humans.map(() => ({ mode: this.prof.set.cam, fov: this.prof.set.fov, shake: 0, roll: 0, bob: 0, eyeH: 1.58, fovK: 1, dyaw: 0 }));
    this.state = 'match'; this.input.enabled = true; this.input.setHumans(this.humans.length); this.input.wantLock = !Hub.isTouch;
    Hub.started(); this.musicKey = mkey(def.theme); Audio.music(true, this.musicKey);
    this.startAnnounce();
  }
  buildFortress(team) {
    const g = this.game, w = g.world, bd = g.map.teams[team].bed; if (!bd) return;
    for (let L = 1; L <= 3; L++) { const b = L === 1 ? B.OBS : L === 2 ? B.GLASS : B.ROCK;
      for (let x = Math.min(bd[0], bd[3]) - L; x <= Math.max(bd[0], bd[3]) + L; x++) for (let z = Math.min(bd[2], bd[5]) - L; z <= Math.max(bd[2], bd[5]) + L; z++) for (let y = bd[1]; y <= bd[1] + L; y++) { if (!w.get(x, y, z)) w.set(x, y, z, b, 1); } }
  }
  startAnnounce() {
    const d = this.def;
    if (d.kind === 'course') { this.huds[0].announce(L(d.course), T('Bắc cầu tới bệ vàng! Đồng hồ chạy khi rời đảo.', 'Bridge to the gold pad! The clock starts when you leave.'), '#ffd24a', 3.5); return; }
    if (d.kind === 'pvp') { this.huds[0].announce(T('ĐẤU TẬP 1v1', '1v1 SPARRING'), T('Hạ đối thủ máy · hồi sinh sau 1,5 giây · mở cửa hàng miễn phí ở bất kỳ đâu', 'Beat the bot · respawn in 1.5 s · free shop anywhere'), '#ff7ad9', 3.5); return; }
    if (d.kind === 'arena') { this.huds[0].announce(T('SÂN TẬP', 'TRAINING'), T('Mọi thứ miễn phí – mở cửa hàng ở bất kỳ đâu', 'Everything is free – open the shop anywhere'), '#5ee9ff', 3.5); return; }
    if (d.kind === 'camp') { this.huds[0].announce(T('Màn ', 'Mission ') + (d.ci + 1) + ': ' + L(d.c), T(d.c.d[0], d.c.d[1]), '#ffd24a', 4.5); if (d.c.tut) this.tutorial(true); return; }
    this.humans.forEach((p, i) => this.huds[i].announce(T('BẢO VỆ GIƯỜNG!', 'GUARD YOUR BED!'), T('Đội ', 'Team ') + L(TEAMS[p.team]) + ' · ' + T('phá giường địch để chúng không thể hồi sinh', 'break enemy beds so they can\'t respawn'), TEAMS[p.team].col, 3.5));
    if (this.prof.set.hints && !this.prof.seen.hint1) { this.prof.seen.hint1 = 1; setTimeout(() => this.huds[0] && this.huds[0].tip(Hub.isTouch ? T('💡 Đứng ở máy phát để nhặt <b>Sắt/Vàng</b>, tới người bán để mua <b>Len</b>. Giữ nút ▣ khi đi ra mép đảo để tự bắc cầu.', '💡 Stand on the generator for <b>Iron/Gold</b>, visit the merchant for <b>Wool</b>. Hold ▣ while walking off the edge to auto-bridge.') : T('💡 Đứng ở máy phát để nhặt <b>Sắt/Vàng</b>, nhấn <b>E</b> gần người bán để mua <b>Len</b>. Giữ <b>Shift</b> + chuột phải ở mép đảo để bắc cầu an toàn.', '💡 Stand on the generator for <b>Iron/Gold</b>, press <b>E</b> near the merchant to buy <b>Wool</b>. Hold <b>Shift</b> + right-click at the edge to bridge safely.'), 9000), 3800); }
  }
  setupViews() {
    this.teardownViews();
    this.humans.forEach((p, i) => { const v = document.createElement('div'); v.className = 'view'; this.viewRoot.appendChild(v); this.views.push(v); this.huds.push(new Hud(v, i, this)); this.shops.push(new Shop(v, this, i)); });
    this.touchRoot.innerHTML = ''; this.input.touchOn = false;
    this.layout();
    if (Hub.isTouch) { this.input.buildTouch(this.rects.map((r) => ({ ...r })), { jump: '<span>⤒</span>', attack: '<span>⚔</span>', use: '<span>▣</span>', sneak: '<span>⇩</span>', shop: TIC.ic ? TIC.ic('tag') : '<span>🛒</span>', cam: TIC.ic ? TIC.ic('eye') : '<span>👁</span>' }); this.input.setChat(this.net ? QCHAT : null); this.layout(); }
  }
  teardownViews() { this.specEnd(); this.slowT = 0; this.views.forEach((v) => v.remove()); this.views = []; this.huds = []; this.shops.forEach((s) => s.close()); this.shops = []; }
  // ---------- tạm dừng ----------
  openPause() {
    if (this.state !== 'match' || this.pauseEl) return; this.input.unlock(); if (!this.net) { try { Hub.pause(true); } catch (e) { /* */ } } this.paused = true;
    const el = document.createElement('div'); el.className = 'pause'; this.pauseEl = el;
    if (this.net) { this.paused = false; this.input.release(); this.input.enabled = false; } // [online] menu mở nhưng trận vẫn chạy
    el.innerHTML = this.net ? `<div class="pcard"><h2>🌐 ${T('Trận online', 'Online match')}</h2><p class="pnote">${T('Trận vẫn đang diễn ra!', 'The match keeps going!')}</p><button class="go" data-a="res">▶ ${T('Tiếp tục', 'Resume')}</button><button data-a="set">⚙️ ${T('Cài đặt', 'Settings')}</button><button data-a="help">❔ ${T('Hướng dẫn', 'How to play')}</button><button data-a="leave">🚪 ${T('Rời phòng', 'Leave room')}</button>${Hub.inFrame ? `<button class="pexit" data-a="exit">⏏ ${T('Thoát game', 'Exit game')}</button>` : ''}</div>` : `<div class="pcard"><h2>⏸ ${T('Tạm dừng', 'Paused')}</h2><button class="go" data-a="res">▶ ${T('Tiếp tục', 'Resume')}</button><button data-a="re">↻ ${T('Chơi lại trận này', 'Restart match')}</button><button data-a="set">⚙️ ${T('Cài đặt', 'Settings')}</button><button data-a="help">❔ ${T('Hướng dẫn', 'How to play')}</button><button data-a="menu">🏠 ${T('Về menu chính', 'Main menu')}</button>${Hub.inFrame ? `<button class="pexit" data-a="exit">⏏ ${T('Thoát game', 'Exit game')}</button>` : ''}</div>`;
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; this.sfx('click'); const a = b.dataset.a;
      if (a === 'leave') { this.closePauseMenu(); this.leaveOnline(); return; }
      if (a === 'exit') { this.closePauseMenu(); if (this.net) this.leaveOnline(); try { Hub.exit(); } catch (e2) { /* */ } return; }
      if (a === 'res') this.resumeFromMenu(); else if (a === 're') { this.closePauseMenu(); this.startMatch(this.def); } else if (a === 'menu') { this.closePauseMenu(); try { Hub.resume(); } catch (e2) { /* */ } this.menu(); }
      else if (a === 'help') this.showHelp(); else if (a === 'set') { el.hidden = true; this.ui.settings(() => { this.ui.clear(); el.hidden = false; }); } });
    this.uiRoot.appendChild(el);
  }
  resumeFromMenu() { this.closePauseMenu(); if (this.net) this.input.enabled = true; else try { Hub.resume(); } catch (e) { /* */ } this.paused = false; if (!Hub.isTouch && this.state === 'match') this.input.lock(); }
  closePauseMenu() { if (this.pauseEl) { this.pauseEl.remove(); this.pauseEl = null; } }
  onUnlock() { if (this.state === 'match' && !this.paused && !this.anyShop() && !this.game.over && !this.pauseEl) this.openPause(); }
  showHelp() { try { const ev = { data: { hub: 1, cmd: 'help' }, origin: location.origin }; window.dispatchEvent(new MessageEvent('message', ev)); } catch (e) { /* */ } }
  // ---------- cửa hàng ----------
  nearKiosk(p) {
    const g = this.game; if (g.cfg.shopAnywhere) return 'shop'; const tg = g.map.teams[p.team]; if (!tg) return null;
    if (Math.hypot(tg.shop[0] - p.x, tg.shop[2] - p.z) < 3.6 && Math.abs(tg.shop[1] - p.y) < 3) return 'shop';
    if (tg.upg && Math.hypot(tg.upg[0] - p.x, tg.upg[2] - p.z) < 3.6 && Math.abs(tg.upg[1] - p.y) < 3) return 'upg';
    return null;
  }
  openShop(hi, kind) { const s = this.shops[hi]; if (!s) return; if (this.humans.length === 1) this.input.unlock(); this.input.liftMouse(); s.show(kind); this.sfx('click'); }
  closeShop(hi) { const s = this.shops[hi]; if (!s || !s.open) return; s.close(); if (!Hub.isTouch && hi === 0 && this.state === 'match' && !this.paused) this.input.lock(); }
  onBought(hi, id) { const p = this.humans[hi]; const it = ITEMS[id]; if (it) { const i = p.inv.findIndex((s) => s && s.id === id); if (i >= 0 && it.kind !== 'block' && it.kind !== 'res') { /* giữ ô đang chọn */ } } this.huds[hi].popup('✓ ' + esc(it ? L(it) : (UPGRADES.find((u) => u.id === id) ? L(UPGRADES.find((u) => u.id === id)) : TRAPS.find((t) => t.id === id) ? L(TRAPS.find((t) => t.id === id)) : T('Giáp', 'Armor'))), 'good'); }
  // [inv] kéo-thả đổi chỗ 2 ô (thanh vật phẩm trên màn hình hoặc trong cửa hàng); online khách: đổi ngay ở máy mình + báo chủ phòng
  swapSlots(hi, a, b) {
    const p = this.humans[hi]; if (!p || !swapSlots(p, [a, b])) return false;
    if (this.net && !this.net.host && this.state === 'match') { const cs = this.net.cs; if (cs && cs.inv) swapSlots({ inv: cs.inv }, [a, b]); this.net.buy('swap', a + ',' + b); }
    this.sfx('click'); if (this.shops[hi] && this.shops[hi].open) this.shops[hi].render(); return true;
  }
  // [chat] hiện câu trò chuyện nhanh của người chơi p ở mọi khung nhìn (bảng tin, màu đội, lâu hơn tin hạ gục)
  showChat(p, idx) { const q = QCHAT[idx]; if (!q || !p) return; const col = TEAMS[p.team] ? TEAMS[p.team].col : '#fff'; this.huds.forEach((h) => h.feed(`💬 <b style="color:${col}">${esc(p.name)}</b>: ${esc(T(q[0], q[1]))}`, p.team, 8)); this.sfx('click'); }
  selectSlot(hi, i) { const p = this.humans[hi]; if (!p) return; if (p.sel !== i) { p.sel = i; p.equipT = 0.18; p.draw = 0; } }
  // ---------- hiệu ứng (sim gọi) ----------
  makeFx() {
    const app = this; const S = () => app.scene; const hum = (p) => p && p.human >= 0; const hudOf = (p) => hum(p) ? app.huds[p.human] : null;
    const tc = (t) => TEAMS[t].col; const nm = (p) => `<b style="color:${tc(p.team)}">${esc(p.name)}</b>`;
    const feedAll = (html, team, a, b) => app.huds.forEach((h, i) => { const me = app.humans[i]; h.feed(html, team, 6, !!me && (me === a || me === b)); });
    app.fx2 = []; app.pendDeb = []; app.scene.onPoof = (x, y, z) => Audio.play('poof', x, y, z);
    return {
      sound: (n, x, y, z, p) => { Audio.play(n, x, y, z); if (n === 'spawn' && p) { const c = TEAMS[p.team].rgb; S().sparks(x, y + 0.1, z, c, 18, 2.2, 0.8, 0.07, -2.5); S().smoke(x, y + 0.3, z, 8, 0.16, 1.8, 0.6, 0.92); app.fx2.push({ k: 'ring', x, y: y + 0.05, z, t0: app.r.time, col: TEAMS[p.team].col }); } },
      burst: (x, y, z, col, n, spd, size, grav, life, emis) => S().burst(x, y, z, col, n, spd, size, grav, life, emis),
      hurt: (q, a, crit, blocked, src, kind) => {
        Audio.play(blocked ? 'block' : src ? 'hit' : 'hurt', q.x, q.y + 1, q.z, crit);
        if (kind !== 'void') {
          // điểm trúng: phía người đánh, ngang ngực
          let hx = q.x, hz = q.z; if (src && src !== q) { const dx = src.x - q.x, dz = src.z - q.z, d = Math.hypot(dx, dz) || 1; hx += dx / d * 0.32; hz += dz / d * 0.32; }
          S().burst(hx, q.y + 1.15, hz, blocked ? [0.8, 0.85, 0.9] : [0.82, 0.07, 0.09], crit ? 14 : 8, 3.2, 0.1, 1, 0.5); // [w32feel] to + nhiều hơn
          S().sparks(hx, q.y + 1.2, hz, blocked ? [0.85, 0.92, 1] : [1, 0.97, 0.85], blocked ? 12 : 9, blocked ? 4.8 : 4, 0.24, 0.06, 2);
          if (crit) { S().sparks(hx, q.y + 1.4, hz, [1, 0.85, 0.3], 22, 5.5, 0.55, 0.08, 3); app.fx2.push({ k: 'crit', x: hx, y: q.y + 1.5, z: hz, t0: app.r.time }); }
          else if (src && src.human >= 0 && !blocked) app.fx2.push({ k: 'hit', x: hx, y: q.y + 1.2, z: hz, t0: app.r.time, owner: src.human });
        }
        const h = hudOf(q); if (h) { h.hurt(a); const c = app.cams[q.human]; if (c && app.prof.set.shake) c.shake = Math.min(1, c.shake + 0.25 + a * 0.04); if (src) { const ang = Math.atan2(-(src.x - q.x), -(src.z - q.z)); c.hurtDir = ang; c.hurtT = 0.8; c.hroll = (angDiff(q.yaw, ang) > 0 ? 1 : -1) * Math.min(0.09, 0.035 + a * 0.008); } else c.hroll = (Math.random() < 0.5 ? -1 : 1) * 0.04; Hub.vibrate(a > 4 ? 30 : 12); }
        const hs = hudOf(src); if (hs && src !== q) { hs.hit(crit); src.hitConfN = (src.hitConfN || 0) + 1; src.hitConfC = !!crit; /* [w32feel] tay góc nhìn thứ nhất khựng + giật khi trúng */ { const ca = app.cams[src.human]; if (ca && app.prof.set.shake && !blocked) ca.kickT = Math.min(1.3, (ca.kickT || 0) + (crit ? 1 : 0.6)); } /* [w32feel] giật máy ảnh nhẹ khi đánh trúng */ if (app.prof.set.dmgNum !== false) app.dmgNums.push({ x: q.x + (Math.random() - 0.5) * 0.5, y: q.y + 2.0, z: q.z + (Math.random() - 0.5) * 0.5, t: 0, vx: (Math.random() - 0.5) * 40, txt: (crit ? '✦' : '') + (Math.round(a * 10) / 10).toString(), col: crit ? '#ffd24a' : a >= 6 ? '#ff9a3c' : '#fff', big: crit || a >= 6, owner: src.human }); }
      },
      botPing: (q, kind, ent) => app.pings.bot(q, kind, ent),
      hitmark: (p) => { const h = hudOf(p); if (h) { h.hit(false); Audio.play('hitmark'); } },
      death: (q, killer, cause, final) => {
        const kf = killer && killer.killfx || 'poof';
        const col = TEAMS[q.team].rgb, sc = S();
        if (cause !== 'void') sc.corpse(q, app.game.players.indexOf(q), killer && killer !== q ? killer : null); else sc.burst(q.x, q.y + 1, q.z, col, 14, 3, 0.12, 0.6, 0.9);
        const kx = q.x, ky = q.y, kz = q.z;
        if (kf !== 'poof' && kf !== 'lightning') Audio.play(kf === 'confetti' ? 'confetti' : kf === 'firework' ? 'firework' : kf === 'hearts' ? 'sparkle' : 'poof', kx, ky + 1, kz);
        if (kf === 'confetti') { for (const c of [[1, 0.35, 0.6], [0.3, 0.8, 1], [1, 0.9, 0.3], [0.5, 1, 0.5]]) sc.sparks(kx, ky + 1.6, kz, c, 9, 5, 1.6, 0.08, 3); }
        if (kf === 'firework') { for (let k = 0; k < 8; k++) sc.emit(kx, ky + 1 + k * 0.4, kz, 0, 2, 0, 0.3 + k * 0.03, 0.08, 1, 0.8, 0.4, 0, 0, 1, -1, 0); for (const c of [[1, 0.3, 0.2], [0.3, 0.8, 1], [1, 0.9, 0.3]]) sc.sparks(kx + (Math.random() - 0.5), ky + 4.2 + Math.random(), kz + (Math.random() - 0.5), c, 18, 6, 1.1, 0.07, 2.5); app.fx2.push({ k: 'flash', x: kx, y: ky + 4.5, z: kz, t0: app.r.time, r: 1.5, col: '255,220,160' }); }
        if (kf === 'hearts') { sc.sparks(kx, ky + 1.5, kz, [1, 0.3, 0.5], 16, 2, 1.6, 0.13, -1.5); app.fx2.push({ k: 'hearts', x: kx, y: ky + 1.6, z: kz, t0: app.r.time }); }
        if (kf === 'lightning') { let lx = kx, lz = kz; for (let k = 14; k >= 0; k--) { const nx = kx + (Math.random() - 0.5) * (k ? 1.2 : 0), nz = kz + (Math.random() - 0.5) * (k ? 1.2 : 0); for (let j = 0; j < 3; j++) sc.emit(lerp(lx, nx, j / 3), ky + k * 0.8 + j * 0.27, lerp(lz, nz, j / 3), 0, 0, 0, 0.45, 0.2, 0.85, 0.92, 1.3, 0, 0, 1, -1, 0); lx = nx; lz = nz; } sc.sparks(kx, ky + 0.2, kz, [0.8, 0.9, 1], 20, 5, 0.5, 0.06, 6); app.fx2.push({ k: 'flash', x: kx, y: ky + 1, z: kz, t0: app.r.time, r: 3, col: '200,220,255' }); Audio.play('explode', kx, ky, kz); }
        if (kf === 'blocks') { const b = woolOf(killer.team); for (let k = 0; k < 5; k++) sc.blockBurst(Math.floor(kx + (Math.random() - 0.5) * 2), Math.floor(ky + 3 + Math.random() * 2), Math.floor(kz + (Math.random() - 0.5) * 2), b, 6); }
        Audio.play('death', q.x, q.y, q.z);
        const how = cause === 'void' ? T('hất xuống vực', 'knocked into the void') : cause === 'arrow' ? T('bắn hạ', 'shot') : cause === 'fireball' || cause === 'tnt' || cause === 'bomb' ? T('thổi bay', 'blew up') : T('hạ gục', 'eliminated');
        feedAll(killer ? `${nm(killer)} <i>${cause === 'void' ? '🌌' : cause === 'arrow' ? '🏹' : cause === 'fireball' || cause === 'tnt' || cause === 'bomb' ? '💥' : cause === 'dragon' ? '🐉' : cause === 'bug' ? '🐛' : '⚔'}</i> ${nm(q)}${final ? ' <em>' + T('CUỐI', 'FINAL') + '</em>' : ''}` : `${nm(q)} ${cause === 'void' ? T('rơi xuống vực', 'fell into the void') : T('đã chết', 'died')}${final ? ' <em>' + T('CUỐI', 'FINAL') + '</em>' : ''}`, killer ? killer.team : q.team, killer, q);
        q.kstreak = 0; if (killer && killer !== q) killer.kstreak = (killer.kstreak || 0) + 1;
        const hk = hudOf(killer); if (hk && killer !== q) { const ks = killer.kstreak; hk.hit(true, true); hk.popup((final ? '☠ ' + T('HẠ GỤC CUỐI', 'FINAL KILL') : '⚔ ' + T('Hạ gục', 'Kill')) + ' ' + esc(q.name) + (ks >= 2 ? ' <u>' + (ks === 2 ? T('×2 LIÊN TIẾP', 'DOUBLE') : ks === 3 ? T('×3 BỘ BA', 'TRIPLE') : '×' + ks + T(' KHÔNG CẢN NỔI', ' UNSTOPPABLE')) + '</u>' : ''), 'kill'); Audio.play('kill'); if (cause === 'void') killer.voids = (killer.voids || 0) + 1; }
        if (hum(q)) { const c = app.cams[q.human]; if (c) c.deathAt = [q.x, Math.max(q.y, G), q.z]; Hub.vibrate(60); }
      },
      bedBroken: (team, by, silent) => {
        const bd = app.game.map.teams[team].bed; if (bd) { const sc = S(), cx = (bd[0] + bd[3]) / 2 + 0.5, cz = (bd[2] + bd[5]) / 2 + 0.5; sc.blockBurst(bd[0], bd[1], bd[2], woolOf(team), 26, cx, bd[1], cz, 3); sc.blockBurst(bd[3], bd[4], bd[5], B.PLANK, 18, cx, bd[1], cz, 3); sc.sparks(cx, bd[1] + 0.6, cz, [1, 1, 1], 26, 2.2, 1.6, 0.06, 0.6); sc.sparks(cx, bd[1] + 0.6, cz, TEAMS[team].rgb, 16, 4, 0.9, 0.08, 4); sc.smoke(cx, bd[1] + 0.5, cz, 14, 0.28, 2, 1.1, 0.8); app.fx2.push({ k: 'flash', x: cx, y: bd[1] + 0.6, z: cz, t0: app.r.time, r: 1.6, col: '255,240,220' }); Audio.play('bedBreak', cx, bd[1] + 0.5, cz); if (by && by.bedfx && Prog.bedFx) Prog.bedFx(by.bedfx, sc, cx, bd[1] + 0.6, cz, TEAMS[by.team].rgb, (n, x, y, z) => Audio.play(n, x, y, z), (o) => app.fx2.push(Object.assign({ k: 'flash', t0: app.r.time }, o))); }
        app.huds.forEach((h, i) => { const p = app.humans[i]; if (p.team === team) { h.announce(T('GIƯỜNG ĐÃ BỊ PHÁ!', 'BED DESTROYED!'), T('Bạn sẽ không hồi sinh nữa', 'You will no longer respawn'), '#ff4d4d', 3.2); Audio.play('bedLost'); if (app.prof.set.shake && app.cams[i]) app.cams[i].shake = Math.min(1.2, app.cams[i].shake + 0.6); Hub.vibrate([40, 60, 40]); } else if (!silent) { h.announce(T('Giường đội ', 'Bed of team ') + L(TEAMS[team]) + T(' bị phá', ' destroyed'), by ? T('bởi ', 'by ') + by.name : '', TEAMS[team].col, 2.6); Audio.play(by && hum(by) ? 'bedWin' : 'phase'); } });
        feedAll(`🛏 ${T('Giường', 'Bed')} <b style="color:${tc(team)}">${L(TEAMS[team])}</b> ${by ? '← ' + nm(by) : T('sụp đổ', 'collapsed')}`, team, by, app.humans.find((h) => h.team === team));
        if (by && hum(by)) { Hub.unlock('bed1'); Hub.vibrate([20, 40, 20]); }
      },
      place: (x, y, z, b, p) => { Audio.play('place', x + 0.5, y + 0.5, z + 0.5, b); },
      breakFx: (x, y, z, b, quiet) => { if (quiet) { const L = app.pendDeb || (app.pendDeb = []); if (L.length < 48) L.push(x, y, z, b); } else { S().blockBurst(x, y, z, b, 16); Audio.play('break', x + 0.5, y + 0.5, z + 0.5, b); } },
      dig: (x, y, z, b) => { Audio.play('dig', x + 0.5, y + 0.5, z + 0.5, b); if (Math.random() < 0.6) S().blockBurst(x, y, z, b, 2); },
      step: (p, b) => { Audio.play('step', p.x, p.y, p.z, b); if (b && (p.sprint || !S().lo)) S().dust(p.x, p.y, p.z, b, p.sprint ? 3 : 1, p.sprint ? 1.2 : 0.7); },
      land: (p, fd) => { if (hum(p)) { const c = app.cams[p.human]; if (c) c.dipT = Math.max(c.dipT || 0, Math.min(0.26, 0.035 + fd * 0.028)); } Audio.play('land', p.x, p.y, p.z, fd); if (fd > 1.2) { const b = app.game.world.get(Math.floor(p.x), Math.floor(p.y - 0.5), Math.floor(p.z)); if (b) S().dust(p.x, p.y, p.z, b, Math.min(12, 3 + fd * 1.5) | 0, 1 + fd * 0.2); } },
      pickup: (p, d) => { if (hum(p)) { const it = ITEMS[d.id]; Audio.play('pickup', null, 0, 0, it.res || 0); } },
      loot: (k, res) => { const h = hudOf(k); if (h) h.popup('💰 ' + res.map((v, i) => v ? '+' + v + ' ' + L(RES[i]) : '').filter(Boolean).join(' '), 'good'); },
      drink: (p, it) => { Audio.play('drink'); S().burst(p.x, p.y + 1.4, p.z, [0.9, 0.4, 0.6], 12, 1.5, 0.1, -0.2, 0.8, true); },
      explosion: (x, y, z, r, cause) => {
        Audio.play('explode', x, y, z, r > 3.5); const sc = S();
        // lõi chớp + quả cầu lửa (khối phát sáng toả nhanh rồi chậm lại, bốc lên) + tàn lửa + khói xám cuộn + mảnh vỡ đúng vân + chớp sáng 2D
        for (let k = 0; k < 4; k++) sc.emit(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6, 0, 1, 0, 0.16 + Math.random() * 0.08, 0.9 + Math.random() * 0.5, 1.3, 1.2, 0.85, 0, 0, 1, -1, 0.5);
        for (let k = 0, n = sc.nq(26); k < n; k++) { const a = Math.random() * 6.283, b2 = Math.random() * 1.6 - 0.6, c = Math.sqrt(1 - b2 * b2), sp = r * (1.6 + Math.random() * 1.8); const hot = Math.random(); sc.emit(x, y, z, Math.cos(a) * c * sp, b2 * sp + 1, Math.sin(a) * c * sp, 0.3 + Math.random() * 0.35, 0.28 + Math.random() * 0.3, 1.2, 0.45 + hot * 0.55, 0.08 + hot * 0.3, -2, 3.2, 1, -1, 0.4); }
        sc.sparks(x, y, z, [1, 0.8, 0.35], 24, r * 3, 0.7, 0.07, 9);
        sc.smoke(x, y + 0.3, z, 24, 0.42, r * 1.3, 2.2, 0.52);
        const L = app.pendDeb; if (L && L.length) { for (let i = 0; i < L.length; i += 4) sc.blockBurst(L[i], L[i + 1], L[i + 2], L[i + 3], 4, x, y, z, 6 + r); L.length = 0; }
        app.fx2.push({ k: 'flash', x, y, z, t0: app.r.time, r, col: '255,200,120' });
        app.humans.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y, p.z - z); if (d < 16 && app.prof.set.shake) app.cams[i].shake = Math.min(1.2, app.cams[i].shake + (1 - d / 16) * 0.9); });
      },
      trail: (s) => { const sc = S(); sc.emit(s.x, s.y, s.z, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6 + 0.3, (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.2, 0.22 + Math.random() * 0.12, 1.15, 0.5 + Math.random() * 0.4, 0.1, -1, 2, 1, -1, -0.6); if (Math.random() < 0.5) sc.smoke(s.x, s.y, s.z, 1, 0.22, 0.3, 0.9, 0.32); },
      genPop: (g) => { const c = g.kind === 'crys' ? [0.37, 0.91, 1] : [0.22, 0.88, 0.48]; Audio.play('gen', g.x, g.y + 2, g.z, g.kind !== 'crys'); S().sparks(g.x, g.y + 2.2, g.z, c, 16, 2.6, 0.8, 0.07, 3); S().sparks(g.x, g.y + 0.8, g.z, [1, 1, 1], 6, 1.2, 0.6, 0.05, 1); },
      trap: (team, intr, tid) => {
        const t = TRAPS.find((x) => x.id === tid);
        app.huds.forEach((h, i) => { const p = app.humans[i]; if (p.team === team) { h.announce(T('⚠ ĐẢO BỊ XÂM NHẬP!', '⚠ INTRUDER ALERT!'), L(t) + ' · ' + intr.name, '#ff9a3c', 2.6); Audio.play('alarm'); } else if (p === intr) { h.announce(T('Trúng bẫy!', 'Trap triggered!'), L(t), '#ff9a3c', 2); Audio.play('trap', p.x, p.y, p.z); } });
      },
      teamOut: (t) => feedAll(`☠ ${T('Đội', 'Team')} <b style="color:${tc(t)}">${L(TEAMS[t])}</b> ${T('bị loại!', 'eliminated!')}`),
      teamMsg: (t, m) => app.huds.forEach((h, i) => { if (app.humans[i].team === t) h.feed(esc(T(m[0], m[1]))); }),
      announce: (m, sub, col) => { app.huds.forEach((h) => h.announce(T(m[0], m[1]), sub, col, 2.6)); Audio.play('phase'); },
      gameOver: (w) => { app.endT = 2.2; app.endShow(w); }, // [tggfx] chậm lại + băng rôn thắng/thua
      stuckArrow: (s) => { S().stickArrow(s); S().sparks(s.x, s.y, s.z, [0.9, 0.85, 0.7], 3, 1.5, 0.25, 0.035, 6); },
    };
  }
  // ---------- vòng lặp ----------
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    let dt = (now - this.last) / 1000; this.last = now; if (dt > 0.25) dt = 0.25; if (dt <= 0) return;
    if (document.hidden) return; // [w39perf] tab/ứng dụng ẩn: không vẽ gì
    if (this.stSeen !== this.state) { this.stSeen = this.state; if (this.state === 'menu' || this.stWas === 'menu') this.resizeGL(); this.stWas = this.state; } // [w39perf] sảnh ↔ trận: đổi tỉ lệ vẽ
    // [perf] màn thiết lập / cài đặt / sảnh online che gần hết nền 3D → vẽ nền ~20 khung/giây (đỡ nóng máy, pin)
    // [w39perf] menu chính: nền sảnh (máy ảnh bay rất chậm) vẽ 30 khung/giây ở độ phân giải khởi đầu → GPU còn một nửa việc, nhìn không khác
    const dim = (this.state === 'menu' && this.ui.layer.classList.contains('panel')) || (this.paused && !!this.pauseEl), lob = this.state === 'menu' && !dim;
    if (dim || lob) { this.dimAcc = (this.dimAcc || 0) + dt; if (this.dimAcc < (dim ? 0.05 : 1 / 30 - 0.005)) return; dt = Math.min(0.25, this.dimAcc); this.dimAcc = 0; }
    else { this.ft = this.ft * 0.95 + dt * 1000 * 0.05; this.adaptRes(now, dt); }
    const fT0 = performance.now();
    if (this.warmT > 0) this.warmT -= Math.min(dt, 1 / 30); // [flow]
    const g = this.game; if (!g) return;
    this.r.time += dt;
    if (this.state === 'match' && !this.paused) this.applyInput(dt);
    if (!this.paused) {
      const spd = this.net && this.state === 'match' ? 1 : this.spec ? this.spec.speed : this.slowT > 0 ? 0.35 : 1; if (this.slowT > 0) this.slowT -= dt; // [tggfx] tua nhanh khi xem · chậm lại lúc kết trận
      this.acc += dt * spd; let n = 0; const st = 1 / 60;
      // [keys] cú bấm mới (đánh / đặt / nhảy / đổi đồ…) → chạy ngay 1 bước mô phỏng trong khung này thay vì chờ đủ 1/60 s (mượn trước tối đa 1 bước, tổng thời gian không đổi)
      const fr = this.input.fresh; this.input.fresh = false;
      if (fr && this.state === 'match' && spd === 1 && this.acc >= 0 && this.acc < st) { for (const p of g.players) { p.px = p.x; p.py = p.y; p.pz = p.z; } this.preStep(); if (this.net) this.net.step(st); else { g.step(st); if (g.rs) ruleStep(g, st); } this.acc -= st; n++; }
      while (this.acc >= st && n < 5 * Math.max(1, spd)) { for (const p of g.players) { p.px = p.x; p.py = p.y; p.pz = p.z; } this.preStep(); if (this.net && this.state === 'match') this.net.step(st); else { g.step(st); if (g.rs && this.state === 'match') ruleStep(g, st); } this.acc -= st; n++; }
      if (n >= 5 * Math.max(1, spd)) this.acc = 0;
      if (n) this.input.stepped();
      if (this.net && this.state === 'match') this.net.frame(dt); // [online] nội suy người khác, ngoại suy đạn
      this.scene.stepParts(dt, g.world);
      if (this.state === 'match') this.matchLogic(dt); else this.attractLogic(dt);
      { const D = this.dmgNums; let n = 0; for (const d of D) { d.t += dt; if (d.t < 0.9) D[n++] = d; } D.length = n; } // [flow] lọc tại chỗ
    }
    const alpha = this.paused ? 1 : Math.max(0, this.acc / (1 / 60));
    // dựng lại đoạn bị đổi (ưu tiên gần máy ảnh), giới hạn theo thời gian để không giật khi nổ / phá nhiều khối
    if (this.glLost) { this.lastJs = performance.now() - fT0; return; } // [w43-crash] đang mất ngữ cảnh WebGL: trận vẫn chạy, không vẽ (lệnh GL vô hiệu, chương trình dựng lười có thể ném lỗi)
    this.remesh(g.world);
    this.render(alpha, dt);
    Audio.tickMusic();
    this.lastJs = performance.now() - fT0; // [w39perf] thời gian JS của khung (để biết nghẽn CPU hay GPU)
  }
  remesh(world) {
    if (!world.dirty.size) return;
    const cp = this.humans[0] || null; const cam = this.camPos || (cp ? [cp.x, cp.y, cp.z] : null);
    const t0 = performance.now();
    // [flow] ít nhất 3 đoạn gần nhất mỗi khung (khối vừa đặt/phá hiện ngay), sau đó tới khi hết ~3 ms (lúc mới vào trận ~7 ms); sắp xếp 1 lần/khung
    this.r.rebuild(world, 64, cam, t0 + (this.warmT > 0 ? 7 : 3), true);
    this.meshMs = performance.now() - t0;
  }
  // [flow] bộ đệm lưới nhân vật (theo trang phục × đội) chỉ tăng → giữ tối đa ~40 bộ, xoá bộ cũ nhất kèm bộ đệm GL
  pruneModels() {
    const chm = this.scene && this.scene.chm; if (!chm || chm.size <= 40) return;
    let drop = chm.size - 24; for (const [k, c] of chm) { if (drop-- <= 0) break; for (const q in c) this.r.freeMesh(c[q]); chm.delete(k); }
  }
  // [flow] việc lúc rảnh ở menu: biên dịch trước shader các chủ đề, vẽ trước biểu tượng HUD → bấm "Chơi" vào trận nhanh hơn
  idleWarm() {
    if (this.warmQ) return; this.warmQ = 1;
    const ric = typeof requestIdleCallback === 'function' ? (f) => requestIdleCallback(f, { timeout: 400 }) : (f) => setTimeout(() => f({ timeRemaining: () => 8, didTimeout: false }), 60);
    // (rIC hay bị khung vẽ menu bỏ đói → có timeout; mỗi lượt làm 1 việc nhỏ ~vài ms)
    const icons = ['iron', 'gold', 'crys', 'gem', 'wool', 'sw0', 'sw1', 'pick0', 'axe0', 'shears', 'plank', 'rock', 'bow', 'arrow', 'heal', 'fireball', 'armor'].filter((id) => ITEMS[id]);
    const step = () => { if (this.state !== 'menu') { this.warmQ = 0; return; } let more = false;
      try { if (icons.length) { itemIcon(this.atlas, icons.shift(), 0); more = true; } else more = this.r.prewarm(THEMES, 1); } catch (e) { more = !!icons.length; }
      if (more) ric(step); else this.warmQ = 0; };
    ric(step);
  }
  adaptRes(now, dt) {
    // [w39perf] độ phân giải: resStep (cửa sổ 0,5 s, phản ứng ~1 s, có trần chống dao động); mức đồ hoạ (Tự động): cửa sổ dài 90 khung như cũ
    const a = this.frs || (this.frs = { buf: new Float32Array(90), n: 0, best: 1e9, t: 0, lastDown: -1e9, hold: 0 }), r = this.rsA || (this.rsA = {});
    if (this.state !== 'match' || this.paused || document.hidden) { a.n = 0; a.t = 0; r.n = 0; r.t0 = now; return; }
    if (this.resScale == null) this.resScale = this.startRes();
    const ms = dt * 1000, q = this.quality | 0, lo = resMin(q);
    let s = resStep(r, now, ms, this.lastJs || 0, this.resScale, lo, 1);
    a.buf[a.n % 90] = ms; a.n++; a.t += dt;
    if (ms > 4 && ms < a.best) a.best = ms; else a.best += (16.7 - a.best) * 0.0005; // ước lượng chu kỳ màn hình
    if ((a.n >= 90 && a.t >= 2) || (a.n >= 24 && a.t >= 3)) { // [w39perf] máy rất chậm: không phải chờ đủ 90 khung (~45 s ở 2 khung/giây)
      const m = Math.min(90, a.n), srt = Array.prototype.slice.call(a.buf, 0, m).sort((x, y) => x - y); const p50 = srt[m >> 1], p90 = srt[Math.floor(m * 0.9)];
      const vs = Math.max(15.2, Math.min(17.5, a.best)); a.n = 0; a.t = 0; // mục tiêu 60 khung/giây (màn 120 Hz không bị ép lên 120)
      // [tgB] Tự động: đã hạ độ phân giải tới sàn mà vẫn chậm → hạ một mức đồ hoạ; lâu dài dư sức → thử nâng 1 mức (giữ NGUYÊN số điểm ảnh đang vẽ),
      // nếu sau khi nâng khung bị trễ trong 15 s đầu → trả lại ngay và không thử nâng nữa trong phiên này
      if (this.autoQ && !this.r.soft) {
        const o = autoQualityStep(a, now, p50, p90, vs, q, s, this.autoStartQ() === 0 ? 1 : 2);
        if (o.q !== q) { const px = this.cv.width * this.cv.height; this.setAutoQ(o.q, true); const d = dprFor(o.q, this.W, this.H, devicePixelRatio || 1, this.devCls()), cp = this.W * this.H * d * d;
          s = o.q > q ? Math.max(resMin(o.q), Math.min(1, Math.round(Math.sqrt(px / cp) * 100) / 100)) : o.s != null ? o.s : s; this.rsA = null; }
      }
    }
    if (Math.abs(s - this.resScale) > 0.005) { this.resScale = s; this.resizeGL(); }
  }
  resizeGL() { this.dpr = dprFor(this.quality, this.W, this.H, devicePixelRatio || 1, this.devCls()) * this.effScale(); const w = Math.round(this.W * this.dpr), h = Math.round(this.H * this.dpr); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }
  preStep() {
    // bấm nhanh (chạm) = 1 nhịp tấn công
    for (const p of this.humans) { if (p.tapN > 0) { p.ctl.attack = true; p.tapN--; if (!p.tapN) p.tapRel = 1; } else if (p.tapRel) { p.ctl.attack = this.input.ctl[p.human].attack; p.tapRel = 0; } }
  }
  // [tgplay] chạm nhanh vào vùng nhìn (cảm ứng): cầm khối / bẫy / thuốc nổ → đặt vào đúng chỗ chạm (góc nhìn thứ nhất) hoặc tâm ngắm; còn lại → đánh
  onTap(i, nx, ny) {
    const p = this.humans[i], g = this.game; if (!p || !g || !p.alive || (this.shops[i] && this.shops[i].open)) return false;
    const it = g.heldItem(p); if (!(it.kind === 'block' || it.kind === 'trap' || it.kind === 'tnt')) return false;
    let aim = null; const cm = this.cams[i], R = this.rects[i];
    if (cm && cm.mode === 0 && R) {
      const f = Math.tan((cm.fov * (cm.fovK || 1) * Math.PI / 180) / 2), a = nx * f * (R.w / R.h), b = ny * f;
      const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), cpt = Math.cos(p.pitch), spt = Math.sin(p.pitch);
      const fx = -sy * cpt, fy = spt, fz = -cy * cpt, rx = cy, rz = -sy, ux = -sy * -spt, uy = cpt, uz = -cy * -spt; // trước / phải / lên
      const dx = fx + rx * a + ux * b, dy = fy + uy * b, dz = fz + rz * a + uz * b, l = Math.hypot(dx, dy, dz);
      aim = [dx / l, dy / l, dz / l];
      // chạm trúng kẻ địch trong tầm với → đánh thay vì đặt khối
      const o = g.eye(p); const e = g.rayEnt(o, aim, g.reachOf(p, it) + 0.4, p.team, 0.2, p); const bl = g.world.ray(o[0], o[1], o[2], aim[0], aim[1], aim[2], 6);
      if (e && (!bl || e.t < bl.t)) return false;
    }
    this.input.use(i, aim); return true;
  }
  applyInput(dt) {
    this.input.poll(dt);
    this.humans.forEach((p, i) => {
      const c = this.input.ctl[i]; const shop = this.shops[i] && this.shops[i].open;
      if (p.alive) { p.yaw -= c.lx; p.pitch = clamp(p.pitch - c.ly, -1.55, 1.55); }
      c.lx = 0; c.ly = 0;
      const pc = p.ctl; pc.mx = shop ? 0 : c.mx; pc.mz = shop ? 0 : c.mz; pc.jump = !shop && c.jump; pc.sneak = c.sneak; pc.sprint = c.sprint; if (!p.tapN) pc.attack = !shop && c.attack; pc.use = !shop && c.use; pc.clicks = (pc.clicks || 0) + (shop || !p.alive ? 0 : c.clicks); c.clicks = 0; /* [combat] */ pc.uses = (pc.uses || 0) + (shop || !p.alive ? 0 : c.uses); if (c.uses && c.aim) pc.aim = c.aim; c.uses = 0; c.aim = null; /* [tgplay] cú bấm nút phụ + hướng chạm */ pc.autoJump = c.autoJump && this.prof.set.autoJump;
      // cảm ứng: đang giữ ▣ với khối trên tay thì không bước hụt khỏi mép (bắc cầu an toàn, khối đặt xong mới đi tiếp)
      pc.edge = !!(p.assist && pc.use && p.onGround && p.alive && this.game.heldItem(p).kind === 'block');
      if (c.sel != null) { this.selectSlot(i, c.sel); c.sel = null; }
      if (this.input.touchOn) { const it = this.game.heldItem(p), k = it.kind; this.input.setUse(i, k === 'block' || k === 'trap' || k === 'tnt' ? 'place' : k === 'melee' && it.slot === 'sword' ? 'block' : k === 'bow' || k === 'xbow' ? 'aim' : k === 'potion' ? 'drink' : 'use'); } // [tgplay]
      for (const a of c.act) {
        if (a === 'next' || a === 'prev') { this.selectSlot(i, (p.sel + (a === 'next' ? 1 : 8)) % 9); }
        else if (a === 'cam') { this.cams[i].mode = (this.cams[i].mode + 1) % 3; }
        else if (a === 'scores') { this.sbOn = !this.sbOn; }
        else if (a === 'chat') { if (this.net && this.state === 'match') this.huds[i].qchat(!this.huds[i].qcOpen); else this.huds[i].popup(T('Trò chuyện nhanh dùng khi chơi online', 'Quick chat is for online matches'), ''); }
        else if (a.startsWith('chat:')) { if (this.net && this.state === 'match') this.net.chat(+a.slice(5)); this.huds[i].qchat(false); }
        else if (a.startsWith('ping:')) { if (!shop) { if (this.net && !this.net.host && this.state === 'match') this.net.ping(a.slice(5)); else this.pings.human(i, a.slice(5)); } }
        else if (a === 'tap') { if (!shop) p.tapN = 2; }
        else if (a === 'shop') { if (shop) this.closeShop(i); else { const k = this.nearKiosk(p); if (k && p.alive) this.openShop(i, k); else this.huds[i].popup(T('Hãy tới gần người bán trên đảo của bạn', 'Walk up to a merchant on your island'), 'bad'); } }
        else if (a === 'pick') { /* chuột giữa: chọn khối đang nhìn */ const t = this.game.targetPlace(p); if (t) { const b = t.h.b; const idx = p.inv.findIndex((s) => s && ITEMS[s.id].kind === 'block' && (ITEMS[s.id].block === b || ITEMS[s.id].block === 'team' && BLOCKS[b].wool != null)); if (idx >= 0) this.selectSlot(i, idx); } }
      }
      c.act.length = 0;
      if (p.equipT > 0) p.equipT -= dt;
    });
  }
  matchLogic(dt) {
    const g = this.game, d = this.def; this.matchT += dt;
    // gợi ý / nút cửa hàng
    this.humans.forEach((p, i) => {
      // đếm ngược hồi sinh 3-2-1 có tiếng
      if (!p.alive && !p.elim && p.respawnT > 0) { const n = Math.ceil(p.respawnT); if (n !== p.cdBeep && n <= 3) { p.cdBeep = n; if (i === 0 || this.humans.length === 1) Audio.play('count', null, 0, 0, 0); } } else if (p.alive && p.cdBeep) { p.cdBeep = 0; }
      const k = p.alive ? this.nearKiosk(p) : null; const h = this.huds[i];
      if (this.input.touchOn && this.input.tz && this.input.tz[i]) { const sb = this.input.tz[i].btn.shop; if (sb._on !== !!k) { sb._on = !!k; sb.classList.toggle('show', !!k); } } // [flow] chỉ ghi DOM khi đổi
      h.prompt(k && !this.shops[i].open ? (Hub.isTouch ? '' : '<kbd>' + (i === 1 && !this.input.padUsed ? 'H' : 'E') + '</kbd> ' + (k === 'shop' ? T('Cửa hàng', 'Shop') : T('Nâng cấp đội', 'Team upgrades'))) : '');
      h.update(dt, g, p); if (this.shops[i].open && (this.frameN = (this.frameN || 0) + 1) % 15 === 0) this.shops[i].refresh();
      if (this.shops[i].open && !p.alive) this.closeShop(i);
      h.scoreboard(this.sbOn || (g.over && this.endT != null && p.team !== g.winner) || /* [glue] thắng: để trống màn hình cho máy ảnh vòng quanh điệu nhảy */ (i === 0 && !this.input.touchOn && this.input.held('scores')), g, p); // [tggfx] bảng điểm hiện lúc kết trận
      if (((this.mmT = (this.mmT || 0) + dt) > 0.1)) h.minimap(g, p, this);
    });
    if (this.mmT > 0.1) this.mmT = 0;
    this.pings.update();
    // nhạc theo độ căng
    const fight = this.humans.some((p) => p.combatT < 4); Audio.intensity(fight ? 1 : 0.2);
    if (d.kind === 'course') this.courseLogic(dt);
    if (d.kind === 'camp') this.campLogic(dt);
    // người chơi bị loại hết → kết thúc
    // [tggfx] chơi một mình (đấu nhanh / thử thách ngày / sân tập): bị loại → xem tiếp trận (đổi người theo dõi, tua nhanh, kết thúc bất cứ lúc nào)
    if (!g.over && this.humans.length && this.humans.every((p) => p.elim) && d.kind !== 'course') {
      if (this.humans.length === 1 && d.kind !== 'camp' && !this.specOff) { if (!this.spec) this.specStart(); else this.specLogic(dt); }
      else { this.endT = 2.5; g.over = true; g.winner = g.teams.filter((t) => t && t.alive && !this.humans.some((h) => h.team === t.id))[0]?.id ?? -1; }
    }
    if (this.endT != null) { this.endT -= dt; if (this.endT <= 0) { this.endT = null; this.results(); } }
    // thống kê thời gian
    this.prof.stats.time += dt;
  }
  attractLogic(dt) {
    const g = this.game; if (g.over && !this.attractEnd) this.attractEnd = 4; if (this.attractEnd) { this.attractEnd -= dt; if (this.attractEnd <= 0) { this.attractEnd = 0; const keep = this.ui.layer.innerHTML; this.menuGameOnly(); } }
  }
  menuGameOnly() { const theme = (Math.random() * THEMES.length) | 0; this.newGame({ theme, nTeams: 4, seed: (Math.random() * 1e6) | 0, attract: true }); this.lobbyScene(); this.setEnv(theme); }
  // [w43] nhân vật sảnh: đứng trước giường đội 0 (hướng về tâm bản đồ), không thuộc mô phỏng (không ai đánh, không rơi) – main.js vẽ riêng trong drawEntities
  lobbyScene() {
    const g = this.game, tg = g && g.map && g.map.teams[0]; if (!tg || !tg.bed) { this.hero = null; return; }
    const b = tg.bed, bx = (b[0] + b[3]) / 2 + 0.5, bz = (b[2] + b[5]) / 2 + 0.5, ax = tg.f[0], az = tg.f[1], sx = -az, sz = ax;
    const h = this.hero || (this.hero = { id: 'hero', name: '', team: 1, armor: 0, eff: {}, vx: 0, vy: 0, vz: 0, walkT: 0, swingT: 0, swingN: 0, hurtT: 0, onGround: true, pitch: 0, sneak: false, ptr: [0, 0], nextSw: 6 });
    // đứng gần mép trước của đảo, quay lưng về phía tâm bản đồ → phía sau là bầu trời + các đảo xa; giường đội đặt cạnh người (mô hình riêng của sảnh)
    h.x = bx + ax * 3.4 + sx * 0.5; h.y = b[1]; h.z = bz + az * 3.4 + sz * 0.5; h.fx = -ax; h.fz = -az; h.yaw0 = Math.atan2(ax, az); h.yaw = h.yaw0;
    h.bed = [h.x + sx * 2.6 + ax * 1.3, h.y, h.z + sz * 2.6 + az * 1.3, Math.atan2(-ax, -az) + 0.5];
    this.heroLook();
    // dọn cây / đồ trang trí chắn giữa máy ảnh và nhân vật (chỉ thế giới nền sảnh): quét phần khung nhìn từ trước mặt người tới sau máy ảnh, mọi góc / khoảng cách máy có thể có
    const w = g.world; for (let a = 0.26; a <= 0.6; a += 0.04) { const c = Math.cos(a), s = Math.sin(a), dx = h.fx * c - h.fz * s, dz = h.fx * s + h.fz * c;
      for (let d = 0; d <= 10.5; d += 0.5) { const cx = h.x + dx * d, cz = h.z + dz * d, r = Math.min(3.8, 3 + d * 0.15);
        for (let x = Math.floor(cx - r); x <= cx + r; x++) for (let z = Math.floor(cz - r); z <= cz + r; z++) { if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 > r * r) continue; for (let y = h.y; y < h.y + 14; y++) if (w.get(x, y, z)) w.set(x, y, z, 0); } } }
    for (let x = Math.floor(h.bed[0] - 2); x <= h.bed[0] + 2; x++) for (let z = Math.floor(h.bed[2] - 2); z <= h.bed[2] + 2; z++) for (let y = h.y; y < h.y + 4; y++) if (w.get(x, y, z)) w.set(x, y, z, 0);
  }
  heroLook() { const h = this.hero, p = this.prof; if (!h || !p) return; h.skin = p.skin; h.tone = p.tone | 0; h.aura = p.aura; }
  // khung hình theo bố cục giao diện: x = vị trí ngang (0..1), y = tâm người theo chiều dọc, h = chiều cao người / chiều cao màn hình
  heroFrame() { const W = this.W || innerWidth, H = this.H || innerHeight, a = W / H; 
    const f = this.heroFr || (this.heroFr = { x: 0.5, y: 0.5, h: 0.6 });
    if (a < 1.05) { f.x = 0.5; f.y = 0.42; f.h = 0.34; } else if (H < 470) { f.x = 0.46; f.y = 0.55; f.h = 0.62; } else if (a < 1.6) { f.x = 0.5; f.y = 0.55; f.h = 0.5; } else { f.x = 0.5; f.y = 0.55; f.h = 0.56; }
    const L = this.ui && this.ui.layer; const lp = L && this.ui._lp && L.classList.contains('main'); if (lp && a >= 1.05) f.x = H < 470 ? 0.24 : 0.3; // bảng chọn trận mở bên phải → người sang trái
    const st = L && L.classList.contains('lk3d') && L.querySelector('.lkprev .stage'); // tủ đồ: đặt người vào giữa khung xem
    if (st) { const r = st.getBoundingClientRect(), O = window.TGOrient, rot = O && O.rot; const [cx, cy] = O ? O.toLocal(r.left + r.width / 2, r.top + r.height / 2) : [r.left + r.width / 2, r.top + r.height / 2]; const hh = rot ? r.width : r.height;
      if (hh > 20) { f.x = cx / W; f.y = cy / H + hh * 0.02 / H; f.h = hh * 0.66 / H; } }
    return f; }
  // ---------- bài bắc cầu ----------
  courseLogic(dt) {
    const g = this.game, p = this.humans[0], c = this.def.course, gl = g.map.goal, st = g.map.start; const h = this.huds[0];
    if (!p.alive) { this.courseT = null; return; }
    if (this.courseT == null && (Math.abs(p.x - st[0]) > 3.6 || Math.abs(p.z - st[2]) > 3.6)) { this.courseT = 0; Audio.play('count', null, 0, 0, 1); }
    if (this.courseT != null && !this.courseDone) { this.courseT += dt; h.el.tm.textContent = this.courseT.toFixed(1) + 's'; h.el.tmn.textContent = '🥇 ' + c.medal[0] + 's' + (this.courseBest ? ' · ' + T('Kỷ lục', 'Best') + ' ' + this.courseBest.toFixed(1) + 's' : ''); }
    if (!this.courseDone && this.courseT != null && Math.abs(p.x - gl[0] - 0.5) < 2.2 && Math.abs(p.z - gl[2] - 0.5) < 2.2 && Math.abs(p.y - gl[1] - 1) < 0.6) {
      this.courseDone = true; const t = this.courseT; const best = this.prof.prac[c.id]; if (!best || t < best) this.prof.prac[c.id] = Math.round(t * 10) / 10;
      const medal = t <= c.medal[0] ? 3 : t <= c.medal[1] ? 2 : t <= c.medal[2] ? 1 : 0;
      this.saveProf(); if (COURSES.every((cc) => this.prof.prac[cc.id] && this.prof.prac[cc.id] <= cc.medal[0])) Hub.unlock('bridge');
      const xp = 20 + medal * 15; addXp(this.prof, xp); this.saveProf();
      const ci = this.def.ci | 0, nx = ci + 1 < COURSES.length ? () => this.startCourse(ci + 1) : null; // [tggfx] nút "Bài tiếp"
      Hub.gameOver({ title: medal ? ['', T('Huy chương đồng!', 'Bronze medal!'), T('Huy chương bạc!', 'Silver medal!'), T('Huy chương vàng!', 'Gold medal!')][medal] : T('Về đích!', 'Finished!'), score: Math.round(t * 10) / 10, lower: true, mode: c.id, won: medal > 0, format: (v) => (+v).toFixed(1) + 's', next: nx || undefined, nextLabel: nx ? T('Bài tiếp', 'Next course') : undefined, againLabel: nx ? T('Chạy lại bài', 'Retry course') : undefined, lines: [T('Bài', 'Course') + ': ' + L(c), T('Huy chương', 'Medal') + ': ' + (['—', '🥉', '🥈', '🥇'][medal]), '+XP: ' + xp] });
      Hub.textInput = false; this.state = 'over';
    }
    if (c.fire && this.courseT != null) { this.turretT -= dt; if (this.turretT <= 0) { this.turretT = 1.5; for (const tp of g.map.turrets) { const dx = p.x - tp[0], dy = p.y + 1 - tp[1], dz = p.z - tp[2], d = Math.hypot(dx, dy, dz); if (d > 26) continue; g.projs.push({ type: 'snow', x: tp[0], y: tp[1], z: tp[2], vx: dx / d * 22, vy: dy / d * 22 + d * 0.3, vz: dz / d * 22, grav: 12, owner: null, team: 9, life: 4, t: 0 }); Audio.play('throw', tp[0], tp[1], tp[2]); } } }
  }
  // ---------- chiến dịch ----------
  campLogic(dt) {
    const g = this.game, c = this.def.c, p = this.humans[0]; if (this.objDone || g.over && this.endT == null && this.objDone) return;
    if (c.tut) this.tutorial(false);
    const enemyBeds = g.teams.filter((t) => t && t.id !== p.team);
    if (c.survive) { const left = c.survive - g.time; this.huds[0].el.tmn.textContent = T('Giữ thêm ', 'Hold for ') + fmtT(left); if (!g.teams[p.team].bed && !g.over) this.campEnd(false); else if (left <= 0 && !g.over) this.campEnd(true); }
    if (c.bedIn) { const left = c.bedIn - g.time; this.huds[0].el.tmn.textContent = T('Còn ', 'Left ') + fmtT(left); if (enemyBeds.every((t) => !t.bed) && !g.over) this.campEnd(true); else if (left <= 0 && !g.over) this.campEnd(false); }
    if (c.bedsAll) { const left = c.bedsAll - g.time; const n = enemyBeds.filter((t) => !t.bed).length; this.huds[0].el.tmn.textContent = n + '/' + enemyBeds.length + ' 🛏 · ' + fmtT(left); if (n === enemyBeds.length && !g.over) this.campEnd(true); else if (left <= 0 && !g.over) this.campEnd(false); }
  }
  campEnd(win) { const g = this.game; this.objDone = true; g.over = true; g.winner = win ? this.humans[0].team : -1; this.forceWin = win; this.endT = 1.5; }
  tutorial(init) {
    const g = this.game, p = this.humans[0], h = this.huds[0]; const ex = g.map.teams[1].c[0];
    const steps = [
      [() => p.res[0] >= 8, T('① Đi tới <b>máy phát</b> (khối sắt sáng phía sau) để nhặt 8 <b>Sắt</b>.', '① Walk to the <b>generator</b> (shiny iron block behind you) and collect 8 <b>Iron</b>.')],
      [() => g.count(p, 'wool') >= 16, Hub.isTouch ? T('② Tới <b>người bán</b> và chạm nút 🛒 để mua <b>Len ×16</b>.', '② Go to the <b>merchant</b> and tap 🛒 to buy <b>Wool ×16</b>.') : T('② Tới <b>người bán</b>, nhấn <b>E</b> và mua <b>Len ×16</b>.', '② Go to the <b>merchant</b>, press <b>E</b> and buy <b>Wool ×16</b>.')],
      [() => p.x > ex - 7, Hub.isTouch ? T('③ Chọn len, đi ra mép đảo về phía đảo kia và <b>giữ nút ▣</b> – khối sẽ tự đặt dưới chân. Bật <b>⇩ ngồi</b> để không trượt ngã.', '③ Select wool, walk to the edge toward the other island and <b>hold ▣</b> – blocks appear under your feet. Toggle <b>⇩ sneak</b> so you don\'t slip.') : T('③ Chọn len (phím số), ra mép đảo, <b>giữ Shift</b> (ngồi để không ngã), <b>nhìn xuống mép</b> và <b>giữ chuột phải</b> để bắc cầu sang đảo kia.', '③ Select wool (number key), go to the edge, <b>hold Shift</b> (sneak so you won\'t fall), <b>look down at the edge</b> and <b>hold right-click</b> to bridge across.')],
      [() => !g.teams[1].bed, Hub.isTouch ? T('④ Nhìn vào <b>giường</b> và <b>giữ nút ⚔</b> để phá nó!', '④ Look at the <b>bed</b> and <b>hold ⚔</b> to break it!') : T('④ Nhìn vào <b>giường</b> và <b>giữ chuột trái</b> để phá nó!', '④ Look at the <b>bed</b> and <b>hold left-click</b> to break it!')],
    ];
    if (init) { this.tutStep = 0; h.tip(steps[0][1], 0); return; }
    const s = steps[this.tutStep]; if (s && s[0]()) { this.tutStep++; Audio.play('upgrade'); const n = steps[this.tutStep]; if (n) h.tip(n[1], 0); else { h.el.tip.hidden = true; } }
  }
  // ---------- kết quả ----------
  results() {
    if (this.def && this.def.kind === 'online') return this.resultsOnline();
    const g = this.game, d = this.def; if (this.state !== 'match') return; this.specEnd(); this.state = 'over'; Hub.textInput = false; this.input.unlock(); this.shops.forEach((s, i) => this.closeShop(i));
    const st = this.prof.stats; const p = this.humans[0];
    const two = this.humans.length === 2;
    const won = d.kind === 'camp' && this.forceWin != null ? this.forceWin : this.humans.some((h) => h.team === g.winner);
    const rank = g.rank(p.team), nT = g.teams.filter(Boolean).length;
    let score = 0, xp = 0;
    for (const h of this.humans) { score += h.kills * 10 + h.finals * 25 + h.beds * 60; }
    if (won) score += 250; score += Math.max(0, (nT - rank)) * 40;
    xp = Math.round(30 + score * 0.5); if (d.kind === 'daily') xp *= 2; if (d.kind === 'arena') xp = Math.min(xp, 30);
    // thống kê (chỉ người 1)
    if (d.kind !== 'arena') { st.matches++; if (won) st.wins++; }
    st.kills += p.kills; st.finals += p.finals; st.beds += p.beds; st.deaths += p.deaths; st.placed += p.placed; st.broken += p.brokenB; st.voids += p.voids || 0; st.best = Math.max(st.best, score);
    // thành tích
    if (won && d.kind !== 'arena') Hub.unlock('win1');
    if (p.beds > 0) Hub.unlock('bed1'); if (st.beds >= 25) Hub.unlock('bed25'); if (p.finals >= 5) Hub.unlock('final5'); if (st.voids >= 10) Hub.unlock('void10'); if (st.placed >= 2000) Hub.unlock('builder');
    if (won && p.deaths === 0 && d.kind !== 'arena') Hub.unlock('flawless');
    if (won && ((d.kind === 'quick' || d.kind === 'daily') && d.diff >= 3 && d.teams >= 4 || d.kind === 'camp' && d.ci === 11)) Hub.unlock('insane');
    if (won && d.kind === 'two' && d.mode === 'coop') Hub.unlock('duo');
    let campStars = 0;
    if (d.kind === 'camp' && won) { campStars = 1 + (p.deaths === 0 ? 1 : 0) + (g.time <= d.c.par ? 1 : 0); const k = d.c.id; this.prof.camp[k] = Math.max(this.prof.camp[k] || 0, campStars); xp += 60 + campStars * 30; if (CAMPAIGN.every((c) => this.prof.camp[c.id])) Hub.unlock('campaign'); }
    if (d.kind === 'daily' && won) { this.prof.daily[Hub.daily.key] = 1; Hub.daily.complete(true); }
    const ups = addXp(this.prof, xp); if (this.prof.level >= 20) Hub.unlock('lvl20');
    this.saveProf();
    const lines = [];
    if (two && d.mode === 'vs') { const w = this.humans.find((h) => h.team === g.winner); this.humans.forEach((h) => lines.push(h.name + ': ' + h.kills + ' / ' + h.finals + ' / ' + h.beds)); lines.push(T('(hạ gục / hạ gục cuối / giường)', '(kills / finals / beds)')); }
    else { lines.push(T('Hạng', 'Place') + ': ' + rank + '/' + nT, T('Hạ gục', 'Kills') + ': ' + p.kills, T('Hạ gục cuối', 'Final kills') + ': ' + p.finals, T('Giường phá', 'Beds broken') + ': ' + p.beds, T('Khối đã đặt', 'Blocks placed') + ': ' + p.placed); }
    if (campStars) lines.push(T('Sao', 'Stars') + ': ' + '★'.repeat(campStars) + '☆'.repeat(3 - campStars));
    lines.push('+XP: ' + xp); if (ups) lines.push(T('Lên cấp', 'Level up') + ': ⬆ ' + this.prof.level);
    if (ups) { for (let lv = this.prof.level - ups + 1; lv <= this.prof.level; lv++) for (const [kind, o] of unlockedAt(lv)) lines.push('🎁 ' + T('Mở khoá', 'Unlocked') + ': ' + L(o)); Audio.play('levelup'); }
    const title = two && d.mode === 'vs' ? (this.humans.find((h) => h.team === g.winner) ? this.humans.find((h) => h.team === g.winner).name + T(' thắng!', ' wins!') : T('Hoà!', 'Draw!')) : won ? (d.kind === 'camp' ? T('Hoàn thành nhiệm vụ!', 'Mission complete!') : T('CHIẾN THẮNG!', 'VICTORY!')) : (d.kind === 'camp' ? T('Nhiệm vụ thất bại', 'Mission failed') : T('Thất bại', 'Defeat'));
    Audio.music(false);
    // [tggfx] chiến dịch thắng (chưa phải nhiệm vụ cuối) → nút chính "Nhiệm vụ tiếp"
    const nx = d.kind === 'camp' && won && d.ci + 1 < CAMPAIGN.length ? () => this.startCampaign(d.ci + 1) : null;
    Hub.gameOver({ title, score, won, mode: d.kind === 'camp' ? 'camp' : d.kind === 'two' ? 'two' : d.kind === 'daily' ? 'daily' : 'match', lines, next: nx || undefined, nextLabel: nx ? T('Nhiệm vụ tiếp', 'Next mission') : undefined, againLabel: nx ? T('Chơi lại nhiệm vụ', 'Replay mission') : undefined, format: (v) => v + T(' điểm', ' pts'), share: T('Mình vừa ', 'I just ') + (won ? T('thắng', 'won') : T('chơi', 'played')) + ' Bed War: ' + p.kills + T(' hạ gục, ', ' kills, ') + p.beds + T(' giường bị phá!', ' beds broken!') });
  }
  // ---------- bản đồ nhỏ ----------
  buildMinimap() {
    const w = this.game.world; const c = document.createElement('canvas'); c.width = w.sx; c.height = w.sz; this.mmCanvas = c; this.mmCtx = c.getContext('2d'); this.mmImg = this.mmCtx.createImageData(w.sx, w.sz);
    for (let z = 0; z < w.sz; z++) for (let x = 0; x < w.sx; x++) this.mmPix(x, z, false);
    this.mmCtx.putImageData(this.mmImg, 0, 0);
  }
  mmPix(x, z, put = true) {
    const w = this.game.world; const y = w.groundY(x, z); const i = (z * w.sx + x) * 4, D = this.mmImg.data;
    if (y < 0) { D[i + 3] = 0; } else { const b = w.get(x, y, z); const k = BLOCKS[b]; const c = this.scene.tileCol(k.t[0]); const sh = 0.6 + (y - G + 6) * 0.03; D[i] = c[0] * 255 * sh; D[i + 1] = c[1] * 255 * sh; D[i + 2] = c[2] * 255 * sh; D[i + 3] = 235; if (w.isPlaced(x, y, z)) { D[i] = D[i] * 0.7 + 70; D[i + 1] = D[i + 1] * 0.7 + 70; D[i + 2] = D[i + 2] * 0.7 + 70; } }
    if (put) this.mmDirty = true;
  }
  mmUpdate(x, z) { if (!this.mmImg) return; this.mmPix(x, z); if (!this.mmFlushT) this.mmFlushT = setTimeout(() => { this.mmFlushT = 0; if (this.mmCtx) this.mmCtx.putImageData(this.mmImg, 0, 0); }, 250); }
  // ---------- máy ảnh ----------
  camFor(i, alpha, dt) {
    const p = this.humans[i], c = this.cams[i], g = this.game;
    const vo = this.net && this.net.vo; // [online] bù hình sau khi khớp với chủ phòng (trượt mềm)
    const ix = lerp(p.px ?? p.x, p.x, alpha) + (vo ? vo[0] : 0), iy = lerp(p.py ?? p.y, p.y, alpha) + (vo ? vo[1] : 0), iz = lerp(p.pz ?? p.z, p.z, alpha) + (vo ? vo[2] : 0);
    c.shake = Math.max(0, c.shake - dt * 2.2);
    // rung máy ảnh mượt (nhiễu sin nhiều tần số thay vì ngẫu nhiên mỗi khung → không giật)
    const sh = c.shake * c.shake * 0.05, tt = this.r.time; const syaw = (Math.sin(tt * 37.1) + Math.sin(tt * 23.3 + 1.7) * 0.6) * 0.5 * sh, spit = (Math.sin(tt * 31.7 + 0.4) + Math.sin(tt * 19.1 + 2.9) * 0.6) * 0.5 * sh;
    if (!p.alive && this.spec && this.spec.p && this.spec.p.alive) return this.specCam(c, dt); // [tggfx]
    if (!p.alive) {
      // máy ảnh chết: bay quanh chỗ ngã / đảo nhà
      const at = c.deathAt || [g.map.teams[p.team].c[0], G, g.map.teams[p.team].c[2]]; c.orb = (c.orb || 0) + dt * 0.25;
      const R = p.elim ? 34 : 12, h = p.elim ? 22 : 9; const ex = at[0] + Math.sin(c.orb) * R, ez = at[2] + Math.cos(c.orb) * R, ey = Math.max(at[1], G) + h;
      return { x: ex, y: ey, z: ez, yaw: Math.atan2(-(at[0] - ex), -(at[2] - ez)), pitch: -Math.atan2(h, R), fov: 70, fp: false };
    }
    c.deathAt = null;
    // [glue] kết trận, mình thắng: máy ảnh lùi ra sau lưng rồi vòng ra trước mặt để thấy điệu nhảy chiến thắng của mình
    if (g.over && this.endT != null && p.team === g.winner && !this.spec) {
      if (c.vt == null) { c.vt = 0; c.vy0 = p.yaw; } c.vt += dt; const k = Math.min(1, c.vt / 0.6), e = k * k * (3 - 2 * k);
      const cx = ix, cy = iy + 1.15, cz = iz, a = c.vy0 + Math.min(Math.PI * 0.85, c.vt * 1.5), R0 = 4.6 * e + 0.01, h = 1.2 * e;
      let ox = Math.sin(a), oy = h / R0, oz = Math.cos(a); const ol = Math.hypot(ox, oy, oz); ox /= ol; oy /= ol; oz /= ol; const want = Math.hypot(R0, h);
      const hit = g.world.ray(cx, cy, cz, ox, oy, oz, want + 0.4, (b2) => !BLOCKS[b2].glass && !BLOCKS[b2].cut); const dd = hit ? Math.max(0.6, hit.t - 0.35) : want;
      const ex2 = cx + ox * dd, ey2 = cy + oy * dd, ez2 = cz + oz * dd;
      return { x: ex2, y: ey2, z: ez2, yaw: Math.atan2(-(cx - ex2), -(cz - ez2)), pitch: -Math.atan2(ey2 - cy + 0.25, Math.hypot(cx - ex2, cz - ez2)), fov: c.fov * Math.PI / 180, fp: dd < 0.7 };
    }
    c.vt = null;
    const eyeT = p.sneak ? 1.3 : 1.58; c.eyeH += (eyeT - c.eyeH) * (1 - Math.exp(-dt * 14));
    // nhún khi tiếp đất: mục tiêu tắt dần, độ nhún bám theo mục tiêu (mềm, không giật)
    c.dipT = (c.dipT || 0) * Math.exp(-dt * 9); c.dip = (c.dip || 0) + ((c.dipT || 0) - (c.dip || 0)) * (1 - Math.exp(-dt * 28));
    c.hroll = (c.hroll || 0) * Math.exp(-dt * 7);
    c.kickT = (c.kickT || 0) * Math.exp(-dt * 13); c.kick = (c.kick || 0) + (c.kickT - (c.kick || 0)) * (1 - Math.exp(-dt * 45)); // [w32feel] giật khi trúng: lên nhanh, tắt mềm
    // bước lên bậc: máy ảnh trượt lên mềm thay vì nhảy cóc
    if (p.stepUp) { c.stepOff = (c.stepOff || 0) - p.stepUp; p.stepUp = 0; } c.stepOff = (c.stepOff || 0) * Math.exp(-dt * 14); if (c.stepOff > -0.002) c.stepOff = 0;
    let ex = ix, ey = iy + c.eyeH - c.dip + c.stepOff, ez = iz;
    const sp = Math.hypot(p.vx, p.vz); if (p.onGround && sp > 0.5) c.bob += dt * sp * 1.9; else c.bob += (Math.round(c.bob / Math.PI) * Math.PI - c.bob) * Math.min(1, dt * 6);
    const fovT = (p.sprint && sp > 3 ? 1.1 : 1) * (1 - (p.draw || 0) * 0.16) * (p.eff.speed || p.eff.boost ? 1.05 : 1) * (p.zoom ? 0.42 : 1); // [arsenal] ống ngắm c.fovK += (fovT - c.fovK) * (1 - Math.exp(-dt * 7));
    let fov = c.fov * c.fovK * Math.PI / 180;
    const yaw = p.yaw + syaw, pitch = p.pitch + spit + (c.kick || 0) * 0.011; fov *= 1 - (c.kick || 0) * 0.012;
    if (c.mode === 0) { if (this.prof.set.bob) { ey += Math.abs(Math.sin(c.bob)) * 0.06 * Math.min(1, sp / 4); } return { x: ex, y: ey, z: ez, yaw, pitch, fov, fp: true, bob: c.bob, roll: (this.prof.set.bob ? Math.sin(c.bob) * 0.006 * Math.min(1, sp / 4) : 0) + (this.prof.set.shake ? c.hroll : 0) }; }
    // góc nhìn thứ ba (sau lưng / trước mặt), tránh xuyên tường
    const front = c.mode === 2; const d = lookDir(yaw, pitch); const dist = 3.8; const dir = front ? 1 : -1;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw); const off = front ? 0 : 0.45;
    const sx = ex + rx * off, sz = ez + rz * off; const vx = d[0] * dir, vy = d[1] * dir, vz = d[2] * dir;
    const hit = g.world.ray(sx, ey, sz, vx, vy, vz, dist + 0.4, (b) => !BLOCKS[b].glass && !BLOCKS[b].cut); let dd = dist; if (hit) dd = Math.max(0.6, hit.t - 0.35);
    c.tpd = c.tpd == null ? dd : (dd < c.tpd ? dd : c.tpd + (dd - c.tpd) * Math.min(1, dt * 5)); dd = c.tpd;
    return { x: sx + vx * dd, y: ey + vy * dd, z: sz + vz * dd, yaw: front ? yaw + Math.PI : yaw, pitch: front ? -pitch : pitch, fov, fp: false };
  }
  // ---------- [tggfx] xem trận sau khi bị loại ----------
  specStart() {
    const v = this.views[0]; if (!v) return; this.spec = { p: null, speed: 1, t: 0, lost: 0 };
    const bar = document.createElement('div'); bar.className = 'specbar';
    bar.innerHTML = `<button class="sp-b" data-s="prev" aria-label="${T('Người trước', 'Previous')}">◀</button><div class="sp-who"><small>${T('Đang xem', 'Spectating')}</small><b></b><i></i></div><button class="sp-b" data-s="next" aria-label="${T('Người sau', 'Next')}">▶</button><button class="sp-b sp-f" data-s="fast">⏩ ×1</button>${this.net ? '' : `<button class="sp-b sp-end" data-s="end">${T('Kết quả', 'Results')}</button>`}`;
    bar.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-s]'); if (!b || !this.spec) return; e.preventDefault(); e.stopPropagation(); Audio.play('click');
      const a = b.dataset.s; if (a === 'prev') this.specNext(-1); else if (a === 'next') this.specNext(1); else if (a === 'fast') { this.spec.speed = this.spec.speed >= 3 ? 1 : this.spec.speed + 1; b.textContent = '⏩ ×' + this.spec.speed; } else if (a === 'end') this.specQuit(); });
    v.appendChild(bar); this.spec.bar = bar; this.uiRoot.classList.add('spec'); v.classList.add('spec'); if (this.touchRoot) this.touchRoot.classList.add('spec-hide'); this.specNext(1);
  }
  specLiving() { const g = this.game, me = this.humans[0]; return g.players.filter((q) => q.alive && q !== me); }
  specNext(dir) {
    const S = this.spec; if (!S) return; const L = this.specLiving(); if (!L.length) { S.p = null; return; }
    // ưu tiên đồng đội còn sống khi mới vào
    let i = S.p ? L.indexOf(S.p) : -1; if (i < 0 && !S.p) { const ally = L.findIndex((q) => q.team === this.humans[0].team); i = ally >= 0 ? ally - dir : -1; }
    S.p = L[((i + dir) % L.length + L.length) % L.length]; S.lost = 0; this.specUi();
  }
  specUi() { const S = this.spec; if (!S || !S.bar) return; const p = S.p, b = S.bar.querySelector('.sp-who b'), i = S.bar.querySelector('.sp-who i');
    if (!p) { b.textContent = '—'; i.textContent = ''; return; } b.textContent = p.name; b.style.color = TEAMS[p.team].col; i.textContent = L(TEAMS[p.team]) + ' · ' + p.kills + ' ⚔ · ' + p.finals + ' ☠'; S.k = p.kills + p.finals * 100; }
  specLogic(dt) {
    const S = this.spec, p = S.p; S.t += dt;
    if (!p || !p.alive) { S.lost += dt; if (S.lost > 1.4 || !p) this.specNext(1); }
    else if (p.kills + p.finals * 100 !== S.k) this.specUi();
    const k = this.input.keys, I = this.input; const l = k.has('ArrowLeft') || I.held('left'), r = k.has('ArrowRight') || I.held('right'), e = false;
    if (l && !S.kl) this.specNext(-1); if (r && !S.kr) this.specNext(1); S.kl = l; S.kr = r; if (e) this.specQuit();
  }
  specCam(c, dt) {
    const q = this.spec.p, a = Math.max(0, this.acc / (1 / 60)), g = this.game;
    const x = lerp(q.px ?? q.x, q.x, a), y = lerp(q.py ?? q.y, q.y, a), z = lerp(q.pz ?? q.z, q.z, a);
    c.syaw = c.syaw == null ? q.yaw : c.syaw + angDiff(c.syaw, q.yaw) * Math.min(1, dt * 3.5);
    const d = lookDir(c.syaw, -0.32), dist = 4.6; const hy = y + 1.55;
    const hit = g.world.ray(x, hy, z, -d[0], -d[1], -d[2], dist + 0.3, (b) => !BLOCKS[b].glass && !BLOCKS[b].cut); const dd = hit ? Math.max(0.8, hit.t - 0.3) : dist;
    const tx = x - d[0] * dd, ty = hy - d[1] * dd, tz = z - d[2] * dd;
    if (!c.sp || this.spec.cut !== q) { c.sp = [tx, ty, tz]; this.spec.cut = q; } else { const k = 1 - Math.exp(-dt * 7); c.sp[0] += (tx - c.sp[0]) * k; c.sp[1] += (ty - c.sp[1]) * k; c.sp[2] += (tz - c.sp[2]) * k; }
    const vx = x - c.sp[0], vy = hy - 0.2 - c.sp[1], vz = z - c.sp[2]; const hl = Math.hypot(vx, vz) || 1;
    return { x: c.sp[0], y: c.sp[1], z: c.sp[2], yaw: Math.atan2(-vx, -vz), pitch: Math.atan2(vy, hl), fov: 74, fp: false };
  }
  specQuit() { const g = this.game; if (!g || g.over) return; g.over = true; const me = this.humans[0]; g.winner = g.teams.filter((t) => t && t.alive && t.id !== me.team).sort((a, b) => this.teamPow(b) - this.teamPow(a))[0]?.id ?? -1; this.endT = 0.2; this.specEnd(); }
  teamPow(t) { let n = t.bed ? 3 : 0; for (const p of this.game.players) if (p.team === t.id && (p.alive || !p.elim)) n += 1; return n; }
  specEnd() { const S = this.spec; if (!S) return; this.spec = null; if (S.bar) S.bar.remove(); this.uiRoot.classList.remove('spec'); if (this.touchRoot) this.touchRoot.classList.remove('spec-hide'); this.views.forEach((v) => v.classList.remove('spec')); }
  // kết trận: chậm lại 1 nhịp + băng rôn thắng/thua theo màu đội thắng
  endShow(w) {
    if (this.state !== 'match' || !this.huds.length) return; this.slowT = 1.1; const won = this.humans.some((h) => h.team === w);
    const tm = TEAMS[w]; const camp = this.def && this.def.kind === 'camp';
    this.huds.forEach((h, i) => { const me = this.humans[i]; const mine = me.team === w; h.announce(mine ? T('CHIẾN THẮNG!', 'VICTORY!') : T('KẾT THÚC', 'GAME OVER'), tm ? T('Đội ', 'Team ') + L(tm) + T(' giành chiến thắng', ' wins') : '', mine ? '#ffd24a' : tm ? tm.col : '#fff', 3); });
    if (won && !camp) Audio.play('levelup');
    const sc = this.scene, g = this.game; if (tm && g) for (const p of g.players) if (p.alive && p.team === w) {
      if (!Prog.victoryFx) { for (const c of [[1, 0.35, 0.6], [0.3, 0.8, 1], [1, 0.9, 0.3], [0.5, 1, 0.5]]) sc.sparks(p.x, p.y + 2.2, p.z, c, 10, 5, 1.6, 0.08, 3); continue; }
      const kind = p.dance || 'cheer'; const fl = (o) => this.fx2.push(Object.assign({ k: 'flash', t0: this.r.time }, o)); for (let i = 0; i < 4; i++) setTimeout(() => { if (this.game === g) Prog.victoryFx(kind, sc, p.x, p.y, p.z, TEAMS[p.team].rgb, (n, x, y, z) => Audio.play(n, x, y, z), fl, i, woolOf(p.team)); }, i * 600); }
  }
  attractCam(dt) { if (this.camOv) return this.camOv; /* [map] máy ảnh cố định cho ảnh chụp/xem trước bản đồ (__t.mapView) */ this.orbit += dt;
    const h = this.hero; if (h && RD.heroCam) { // [w43] khung chân dung nhân vật, thị sai nhẹ theo con trỏ, nhìn theo con trỏ, thỉnh thoảng vung kiếm
      const lp = this.lobbyPtr || [0, 0], k = 1 - Math.exp(-dt * 3); h.ptr[0] += (lp[0] - h.ptr[0]) * k; h.ptr[1] += (lp[1] - h.ptr[1]) * k;
      const fr = this.heroFrame(); const frS = this.heroFrS || (this.heroFrS = { x: fr.x, y: fr.y, h: fr.h }); const kf = 1 - Math.exp(-dt * 6); frS.x += (fr.x - frS.x) * kf; frS.y += (fr.y - frS.y) * kf; frS.h += (fr.h - frS.h) * kf; h.fxS = frS.x; const look = Hub.reducedMotion ? 0 : 1;
      h.yaw = h.yaw0 - 0.26 + (h.spin || 0) - (h.ptr[0] - (h.fxS * 2 - 1)) * 0.42 * look + Math.sin(this.orbit * 0.23) * 0.12 * look; h.pitch = -h.ptr[1] * 0.22 * look - 0.04;
      if (look && this.orbit > h.nextSw) { h.swingN++; h.nextSw = this.orbit + 7 + Math.random() * 6; }
      return RD.heroCam(h, look ? this.orbit : 0, h.ptr[0] * look, h.ptr[1] * look, this.W / Math.max(1, this.H), frS); } if (RD.lobbyCam) return RD.lobbyCam(this.orbit, 64, 64, G); const o = this.orbit * 0.04, C = 64, R = 58; const x = C + Math.sin(o) * R, z = C + Math.cos(o) * R, y = G + 24 + Math.sin(o * 1.7) * 4; return { x, y, z, yaw: Math.atan2(-(C - x), -(C - z)), pitch: -0.36, fov: 1.1, fp: false }; } // [w38gfx] nền sảnh: bay vòng chậm, cao, gọn
  // ---------- vẽ ----------
  render(alpha, dt) {
    const gl = this.r.gl, g = this.game; const W = this.cv.width, H = this.cv.height; const k = this.dpr;
    this.r.postBegin(W, H); // [tgB] hậu kỳ (chỉ mức Sắc nét nhất, WebGL2)
    gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const c2 = this.ctx2; c2.setTransform(1, 0, 0, 1, 0, 0); if (this.h2used !== false) c2.clearRect(0, 0, this.hud2.width, this.hud2.height); this.h2used = this.state !== 'menu'; // [w39perf] sảnh: lớp 2D trống → khỏi xoá/ghép lại mỗi khung
    this.scene.flushSkins();
    const views = this.state === 'menu' ? [{ rect: { x: 0, y: 0, w: this.W, h: this.H }, cam: this.camOv || this.attractCam(dt), p: null }] : this.humans.map((p, i) => ({ rect: this.rects[i], cam: this.camFor(i, alpha, dt), p, i }));
    for (const v of views) {
      const R = v.rect; const vx = Math.round(R.x * k), vy = Math.round((this.H - R.y - R.h) * k), vw = Math.round(R.w * k), vh = Math.round(R.h * k);
      gl.viewport(vx, vy, vw, vh); gl.enable(gl.SCISSOR_TEST); gl.scissor(vx, vy, vw, vh); gl.clear(gl.DEPTH_BUFFER_BIT);
      const cam = v.cam; this.r.setCamera(cam.x, cam.y, cam.z, cam.yaw, cam.pitch, typeof cam.fov === 'number' && cam.fov > 3 ? cam.fov * Math.PI / 180 : cam.fov, vw / vh, cam.roll || 0);
      if (v.i === 0 || this.state === 'menu') { Audio.setListener(cam.x, cam.y, cam.z, cam.yaw); const cp = this.camPos || (this.camPos = [0, 0, 0]); cp[0] = cam.x; cp[1] = cam.y; cp[2] = cam.z; }
      this.r.pickLights(g && g.world, this.r.cam); // [tggfx] đèn gần chiếu lên nhân vật / vật cầm tay
      this.r.sky(); this.r.terrain(false);
      this.drawEntities(v, alpha, cam);
      this.r.clouds(); this.r.terrain(true);
      this.r.beginModels(); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.scene.drawParts(false); this.scene.drawParts(true); gl.disable(gl.BLEND); this.r.endModels();
      if (cam.fp && v.p && v.p.alive && !v.p.zoom) { /* [arsenal] ẩn tay khi ngắm */ gl.clear(gl.DEPTH_BUFFER_BIT); const it = g.heldItem(v.p); const tz = this.input.touchOn && this.input.zones && this.input.zones[v.i]; this.scene.firstPerson(v.p, g, it, this.r.time, vw / vh, v.i, cam.bob || 0, tz ? tz.cr || 0 : 0); this.r.endModels(); }
      this.overlay2d(v, cam);
    }
    gl.disable(gl.SCISSOR_TEST); this.r.postEnd();
    // [flow] mờ dần từ màu chân trời lúc vừa vào trận/menu (che các đoạn xa còn đang dựng) – tính theo khung, không bị khung đầu dài nuốt mất
    if (this.fadeA > 0) { const th = THEMES[this.theme] || THEMES[0], h = th.fog || th.sky[1]; const a = this.fadeA * this.fadeA * (3 - 2 * this.fadeA); if (a > 0.01) { this.h2used = true; c2.setTransform(1, 0, 0, 1, 0, 0); c2.fillStyle = 'rgba(' + (h[0] * 255 | 0) + ',' + (h[1] * 255 | 0) + ',' + (h[2] * 255 | 0) + ',' + a.toFixed(3) + ')'; c2.fillRect(0, 0, this.hud2.width, this.hud2.height); }
      this.fadeA -= Math.min(dt, 0.07) / 0.4; }
  }
  drawEntities(v, alpha, cam) {
    const r = this.r, g = this.game, S = this.scene, gl = r.gl; const M = S.M, tmp = S.C;
    r.beginModels();
    const base = this.mBase || (this.mBase = { uvt: [1, 1, 0, 0], tint: [0, 0, 0, 0], alpha: 1, emis: 0 }); // [flow] dùng lại, không cấp phát mỗi khung
    r.model(base);
    // giường
    let off = this.bedOff; if (!off) { off = this.bedOff = m4(); trs(off, -0.5, 0, -1, 0, 0, 0, 1, 1, 1); }
    const lobH = this.state === 'menu' && this.hero && !this.camOv; for (const Tm of g.teams) { if (!Tm || !Tm.bed || (lobH && Tm.id === 0)) continue; const bd = g.map.teams[Tm.id].bed; const yaw = Math.atan2(bd[3] - bd[0], bd[5] - bd[2]); trs(tmp, (bd[0] + bd[3]) / 2 + 0.5, bd[1], (bd[2] + bd[5]) / 2 + 0.5, yaw, 0, 0, 1, 1, 1); mul(M, tmp, off); r.draw(S.beds[Tm.id], M, r.atlas); }
    // giường không thuộc đội (bài hướng dẫn / sân tập)
    for (let ti = 0; ti < g.map.teams.length; ti++) { const tg = g.map.teams[ti]; if (!tg || !tg.bed || g.teams[ti]) continue; }
    // người bán
    let slot = 40;
    const npc = this.npcs || (this.npcs = new Map()), nopt = this.npcOpt || (this.npcOpt = {});
    for (const ti of g.map.order || []) { const tg = g.map.teams[ti]; if (!tg || !tg.shop || tg.shop[1] < 0) continue; for (let j = 0; j < 2; j++) { const pos = j ? tg.upg : tg.shop; if (!pos || pos[1] < 0) { slot++; continue; } if (!S.visible(pos[0], pos[1] + 1, pos[2], 1.5)) { slot++; continue; } const tx = tg.c[0] + 0.5 - pos[0], tz = tg.c[2] + 0.5 - pos[2]; const near = v.p && Math.hypot(v.p.x - pos[0], v.p.z - pos[2]) < 6; const yaw = near ? Math.atan2(-(v.p.x - pos[0]), -(v.p.z - pos[2])) : Math.atan2(-tx, -tz);
      // [flow] người bán: đối tượng dựng 1 lần (trước đây tạo mới mỗi khung) – chỉ cập nhật vị trí/hướng
      let q = npc.get(slot); if (!q) { q = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, team: ti, skin: j ? 'mage' : 'pirate', armor: 0, tone: 1, vx: 0, vz: 0, walkT: 0, swingT: 0, hurtT: 0, eff: {}, onGround: true }; npc.set(slot, q); }
      q.x = pos[0]; q.y = pos[1]; q.z = pos[2]; q.yaw = yaw; q.pitch = near ? -0.1 : 0; q.team = ti; q.skin = j ? 'mage' : 'pirate'; S.character(q, g, slot++, nopt); } }
    // người chơi
    g.players.forEach((p, idx) => {
      if (!p.alive) return; if (v.p === p && cam.fp) return;
      const ally = v.p && v.p.team === p.team;
      if (p.eff.invis && !p.eff.revealed && !ally && v.p) return;
      // vị trí nội suy: gán tạm lên chính đối tượng rồi trả lại (không sao chép cả đối tượng mỗi khung)
      const ox = p.x, oy = p.y, oz = p.z; if (p.netCtl && p.sx != null) { p.x = p.sx; p.y = p.sy; p.z = p.sz; } else { p.x = lerp(p.px ?? ox, ox, alpha); p.y = lerp(p.py ?? oy, oy, alpha); p.z = lerp(p.pz ?? oz, oz, alpha); } // [online] chủ phòng: người ở máy khác vẽ theo vị trí làm mượt
      if (p.human === 0 && this.net && this.net.vo) { const vo = this.net.vo; p.x += vo[0]; p.y += vo[1]; p.z += vo[2]; } 
      const co = this.chOpt || (this.chOpt = { held: null, ally: false }); co.held = g.heldItem(p); co.ally = ally;
      try { S.character(p, g, idx, co); } finally { p.x = ox; p.y = oy; p.z = oz; }
      const sm = p.netCtl && p.sx != null; const ipx = sm ? p.sx : lerp(p.px ?? ox, ox, alpha), ipy = sm ? p.sy : lerp(p.py ?? oy, oy, alpha), ipz = sm ? p.sz : lerp(p.pz ?? oz, oz, alpha);
      // hào quang: vệt khi vung + hạt sáng lơ lửng quanh chân (thưa hơn ở chế độ Mượt)
      if (p.aura && p.aura !== 'none' && v.i !== 1) { const a = AURAS.find((x) => x.id === p.aura); if (a && a.col) { const col = a.col === 'rainbow' ? [0.5 + 0.5 * Math.sin(r.time * 3), 0.5 + 0.5 * Math.sin(r.time * 3 + 2.1), 0.5 + 0.5 * Math.sin(r.time * 3 + 4.2)] : a.col;
        if (p.swingT > 0.1) { const dl = lookDir(p.yaw, p.pitch); S.burst(ipx + dl[0] * 1.2, ipy + 1.3 + dl[1], ipz + dl[2] * 1.2, col, 3, 1.5, 0.08, -0.1, 0.4, true); }
        if (Math.random() < (S.lo ? 0.03 : 0.1)) { const an = Math.random() * 6.283; S.sparks(ipx + Math.cos(an) * 0.45, ipy + 0.1 + Math.random() * 0.6, ipz + Math.sin(an) * 0.45, col, 1, 0.3, 0.9, 0.05, -1.2); } } }
    });
    if (this.state === 'menu' && this.hero && !this.camOv) { const h = this.hero, ho = this.heroOpt || (this.heroOpt = { held: ITEMS.sw3, ally: true, near: true }); S.character(h, g, 63, ho); const bd = h.bed, bm = S.beds[h.team] || S.beds[0]; if (bd && bm) { trs(tmp, bd[0], bd[1], bd[2], bd[3], 0, 0, 1, 1, 1); mul(M, tmp, off); r.model(base); r.draw(bm, M, r.atlas); } } // [w43] nhân vật sảnh
    r.model(base);
    // xác ngã, vật phẩm rơi (mô hình khối xoay), máy phát, thùng nổ, đạn, mũi tên cắm
    S.drawCorpses(); r.model(base);
    S.drawDrops(g.drops); S.drawGens(g.gens); S.drawTnts(g.tnts); S.drawProjs(g.projs); r.model(base);
    drawGear(this, v, alpha, cam); // [arsenal]
    // viền khối đang nhắm + vết nứt
    if (v.p && v.p.alive && this.state === 'match') {
      const it = g.heldItem(v.p); const o = g.eye(v.p), dl = g.look(v.p); const h = g.world.ray(o[0], o[1], o[2], dl[0], dl[1], dl[2], 4.6 + (v.p.assist ? 0.5 : 0));
      if (h && h.b !== B.BED) { // [tggfx] viền mảnh cố định ~2 px: chọn bản dày theo khoảng cách + độ phân giải khung nhìn
        const OL = this.olMesh || (this.olMesh = [0.004, 0.006, 0.009, 0.013, 0.019, 0.027, 0.04].map((w) => ({ w, m: r.mesh(buildOutline(w)) })));
        const dd = Math.max(0.35, Math.hypot(h.x + 0.5 - cam.x, h.y + 0.5 - cam.y, h.z + 0.5 - cam.z) - 0.5), fv = typeof cam.fov === 'number' && cam.fov > 3 ? cam.fov * Math.PI / 180 : cam.fov, want = (this.input.touchOn ? 3.2 : 2.7) * 2 * dd * Math.tan(fv / 2) / Math.max(200, v.rect.h); // [w32feel] viền dày, rõ hơn
        let om = OL[0]; for (const o of OL) if (Math.abs(Math.log(o.w / want)) < Math.abs(Math.log(om.w / want))) om = o;
        r.model(this.olSt || (this.olSt = { tint: [0, 0, 0, 0], alpha: 0.86 })); gl.enable(gl.BLEND); trs(M, h.x, h.y, h.z, 0, 0, 0, 1, (BLOCKS[h.b].low || 1), 1); r.draw(om.m, M, r.atlas); gl.disable(gl.BLEND); }
      else if ((it.kind === 'block') && v.p.assist) { const a = g.placeCell(v.p); if (a && a.assisted) { /* [tgplay] xem trước = đúng ô sẽ đặt */ gl.enable(gl.BLEND); gl.depthMask(false); r.model({ alpha: 0.35, tint: [1, 1, 1, 0.3] }); trs(M, a.x + 0.5, a.y + 0.5, a.z + 0.5, 0, 0, 0, 1, 1, 1); const b = it.block === 'team' ? woolOf(v.p.team) : it.block; r.draw(S.block(b), M, r.atlas); gl.depthMask(true); gl.disable(gl.BLEND); } }
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const p of g.players) { if (!p.mine || !p.alive) continue; const st = Math.min(7, Math.floor(p.mine.prog * 8)); r.model({ tint: [0, 0, 0, 0], alpha: 0.9, emis: 0 }); trs(M, p.mine.x + 0.5, p.mine.y + 0.5, p.mine.z + 0.5, 0, 0, 0, 1, 1, 1); r.draw(S.cracks[st], M, r.atlas); }
    // bóng tròn
    r.model({ tint: [0, 0, 0, 0], alpha: 0.5, emis: 0 });
    for (const p of g.players) { if (!p.alive || (p.eff.invis && !p.eff.revealed)) continue; const sm = p.netCtl && p.sx != null; const ix = sm ? p.sx : lerp(p.px ?? p.x, p.x, alpha), iz = sm ? p.sz : lerp(p.pz ?? p.z, p.z, alpha), iy = sm ? p.sy : lerp(p.py ?? p.y, p.y, alpha); if (!S.visible(ix, iy, iz, 1)) continue; const gy = g.world.groundY(Math.floor(ix), Math.floor(iz), Math.floor(iy)); if (gy < 0) continue; const top = gy + (BLOCKS[g.world.get(Math.floor(ix), gy, Math.floor(iz))].low || 1); const h = iy - top; if (h > 8) continue; const s = 0.9 * (1 - h / 10); r.model({ alpha: 0.55 * (1 - h / 9) }); trs(M, ix, top + 0.015, iz, 0, 0, 0, s, 1, s); r.draw(S.shadow, M, r.atlas); }
    S.dropShadows(g.drops);
    gl.depthMask(true); gl.disable(gl.BLEND);
    r.endModels();
  }
  // ---------- lớp 2D: tên, máu, số sát thương, nhãn máy phát ----------
  // bảng tên: viên thuốc tối, chấm màu đội, cấp giáp, thanh máu có phần "vừa mất" trôi chậm
  nameTag(c, p, x, y, d, ally, u = 1) {
    // phần chữ + nền được vẽ sẵn vào canvas nhỏ (đổi khi tên/cỡ/đội đổi) → mỗi khung chỉ 1 drawImage
    // [ui] cỡ chữ theo --u của khung nhìn (to hơn, dễ đọc trên máy lớn/điện thoại)
    const fs = Math.round((17 - Math.min(4.5, d / 7)) * u), /* [w32feel] */ k = this.d2 || 1, key = p.name + '|' + p.team + '|' + fs + '|' + k;
    const tgs = p._tags || (p._tags = new Map()); let tg = tgs.get(fs); if (!tg || tg.key !== key) { // [w39perf] giữ sẵn mỗi cỡ chữ 1 ảnh (đi gần/xa không vẽ lại chữ liên tục)
      if (!tg && tgs.size > 6) tgs.clear(); const cv = (tg && tg.cv) || document.createElement('canvas'); const g = (tg && tg.g) || cv.getContext('2d'); const font = '700 ' + fs + 'px system-ui,sans-serif'; g.font = font;
      const tw = Math.ceil(g.measureText(p.name).width + fs * 1.7), h = Math.round(fs * 1.5); cv.width = Math.ceil(tw * k); cv.height = Math.ceil(h * k); g.setTransform(k, 0, 0, k, 0, 0);
      const col = TEAMS[p.team].col; g.fillStyle = 'rgba(8,12,22,.62)'; rrect(g, 0, 0, tw, h, h / 2); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(fs * 0.62, h / 2, fs * 0.25, 0, 6.283); g.fill();
      g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.name, tw / 2 + fs * 0.38, h / 2 + 0.5);
      tg = { key, cv, g, w: tw, h }; tgs.set(fs, tg);
    }
    const h = tg.h, y0 = y - h / 2; c.drawImage(tg.cv, x - tg.w / 2, y0, tg.w, h);
    if (!ally || p.hp < p.maxHp) {
      const bw = Math.round(58 * u), bh = Math.max(5, Math.round(7 * u)), /* [w32feel] */ bx = x - bw / 2, by = y0 + h + 3 * u; const f = Math.max(0, p.hp) / p.maxHp;
      p._hpS = p._hpS == null || p._hpS < f ? f : p._hpS + (f - p._hpS) * 0.06;
      c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      if (p._hpS > f) { c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(bx, by, bw * p._hpS, bh); }
      c.fillStyle = f > 0.5 ? '#4ee07a' : f > 0.25 ? '#ffc93c' : '#ff4d4d'; c.fillRect(bx, by, bw * f, bh); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(bx, by, bw * f, 1.5);
      if (p.armor) { const ac = ['', '#9aa0a6', '#e9eef4', '#5be6ef', '#ffcc33'][Math.min(4, p.armor)]; c.fillStyle = ac; c.beginPath(); c.moveTo(bx - 10 * u, by - 2 * u); c.lineTo(bx - 4 * u, by - 2 * u); c.lineTo(bx - 4 * u, by + 3.5 * u); c.lineTo(bx - 7 * u, by + 7 * u); c.lineTo(bx - 10 * u, by + 3.5 * u); c.closePath(); c.fill(); }
    }
  }
  // nhãn máy phát: tên + cấp, vòng tiến độ và số giây
  // [tggfx] nhãn máy phát vẽ sẵn vào canvas nhỏ (đổi khi giây / cấp / vòng tiến độ đổi) → mỗi khung chỉ 1 drawImage thay vì 4 lần strokeText/fillText
  genLabel(c, gn, x, y) {
    const cr = gn.kind === 'crys'; const per = gn.per || (cr ? [0, 30, 22, 15] : [0, 55, 40, 28])[gn.tier || 1]; const f = 1 - Math.max(0, Math.min(1, gn.t / per));
    const k = (this.d2 || 1) * Math.max(1, Math.ceil((this.tagU || 1) * 1.12 * 4) / 4), /* [qa] vẽ sẵn đúng cỡ hiển thị (trước đây ảnh 1× bị phóng theo tu → nhoè) */ key = (cr ? 1 : 0) + '|' + gn.tier + '|' + Math.ceil(gn.t) + '|' + Math.round(f * 32) + '|' + k;
    let L = gn._lab; if (!L || L.key !== key) {
      const cv = (L && L.cv) || document.createElement('canvas'), g = (L && L.g) || cv.getContext('2d'); const col = cr ? '#5ee9ff' : '#38e07b'; const lab = (cr ? T('Pha lê ', 'Crystal ') : T('Ngọc lục ', 'Emerald ')) + ['', 'I', 'II', 'III'][gn.tier];
      g.font = '800 13.5px system-ui,sans-serif'; const W = Math.ceil(Math.max(64, g.measureText(lab).width + 10)), H = 40; cv.width = Math.ceil(W * k); cv.height = Math.ceil(H * k);
      g.setTransform(k, 0, 0, k, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const cx = W / 2, cy = 9;
      g.font = '800 13.5px system-ui,sans-serif'; g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 3.4; g.fillStyle = col; g.strokeText(lab, cx, cy); g.fillText(lab, cx, cy);
      const ry = cy + 17; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(cx - 16, ry, 6, 0, 6.283); g.stroke();
      g.strokeStyle = col; g.beginPath(); g.arc(cx - 16, ry, 6, -1.5708, -1.5708 + f * 6.283); g.stroke();
      g.font = '700 12px system-ui,sans-serif'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.85)'; const tt = Math.ceil(gn.t) + 's'; g.textAlign = 'left'; g.strokeText(tt, cx - 7, ry); g.fillText(tt, cx - 7, ry);
      L = gn._lab = { key, cv, g, w: W, h: H };
    }
    c.drawImage(L.cv, x - L.w / 2, y - 9, L.w, L.h);
  }
  fx2d(c, v, R, cam) {
    const t = this.r.time, lo = this.scene.lo;
    for (const d of this.dmgNums) {
      if (v.i != null && d.owner !== v.i) continue; const k = d.t; const s = this.project(d.x, d.y + (1 - Math.pow(1 - Math.min(1, k / 0.9), 2)) * 0.9, d.z, R); if (!s) continue;
      const pop = k < 0.12 ? 1.8 - (k / 0.12) * 0.8 : 1; const fs = Math.round((d.big ? 31 : 23) * pop * (this.tagU || 1)); // [w32feel] to hơn // [ui]
      c.globalAlpha = Math.max(0, Math.min(1, (0.9 - k) / 0.3)); c.font = FONTS['d' + fs] || (FONTS['d' + fs] = '900 ' + fs + 'px system-ui,sans-serif');
      const x = s[0] + (d.vx || 0) * k; c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeText(d.txt, x, s[1]); c.fillStyle = d.col; c.fillText(d.txt, x, s[1]);
    }
    c.globalAlpha = 1;
    const L = this.fx2; if (!L || !L.length) return; let n = 0;
    for (const e of L) {
      const a = t - e.t0; const life = e.k === 'flash' ? 0.32 : e.k === 'ring' ? 0.7 : e.k === 'hearts' ? 1.4 : 0.3; if (a > life || a < 0) continue; L[n++] = e;
      if (e.k === 'hit' && v.i != null && e.owner !== v.i) continue; if (e.k === 'flash' && lo) continue; // Mượt: bỏ quầng sáng 2D (tô điểm ảnh lớn)
      const s = this.project(e.x, e.y, e.z, R); if (!s) continue; const f = a / life, px = Math.min(3, 12 / Math.max(1, s[2]));
      if (e.k === 'flash') {
        const rad = (40 + e.r * 50) * px * (0.6 + f * 0.8); const g = c.createRadialGradient(s[0], s[1], 0, s[0], s[1], rad); g.addColorStop(0, 'rgba(' + e.col + ',' + (0.9 * (1 - f)) + ')'); g.addColorStop(0.35, 'rgba(' + e.col + ',' + (0.35 * (1 - f)) + ')'); g.addColorStop(1, 'rgba(' + e.col + ',0)');
        c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(s[0] - rad, s[1] - rad, rad * 2, rad * 2); c.globalCompositeOperation = 'source-over';
        const dd = Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z); if (dd < 10 && !this.scene.lo) { c.fillStyle = 'rgba(' + e.col + ',' + (0.22 * (1 - f) * (1 - dd / 14)) + ')'; c.fillRect(R.x, R.y, R.w, R.h); }
      } else if (e.k === 'crit') {
        c.save(); c.translate(s[0], s[1]); c.rotate(a * 3); c.strokeStyle = 'rgba(255,214,80,' + (1 - f) + ')'; c.lineWidth = 3.5; const r0 = (8 + f * 24) * px, r1 = r0 + 14 * px * (1 - f);
        c.beginPath(); for (let i = 0; i < 8; i++) { const an = i * 0.785; c.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); c.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); } c.stroke(); c.restore();
      } else if (e.k === 'hit') {
        const r1 = (8 + f * 14) * px; c.strokeStyle = 'rgba(255,255,255,' + (1 - f) * 0.95 + ')'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(s[0] - r1, s[1] - r1 * 0.6); c.lineTo(s[0] + r1, s[1] + r1 * 0.6); c.stroke();
      } else if (e.k === 'ring') {
        const rr = (10 + f * 46) * px; c.strokeStyle = e.col; c.globalAlpha = 1 - f; c.lineWidth = 3; c.beginPath(); c.ellipse(s[0], s[1], rr, rr * 0.32, 0, 0, 6.283); c.stroke(); c.globalAlpha = 1;
      } else if (e.k === 'hearts') {
        c.font = '900 16px system-ui,sans-serif'; c.fillStyle = 'rgba(255,90,140,' + (1 - f) + ')'; for (let i = 0; i < 5; i++) { const an = i * 1.256 + 0.3; c.fillText('❤', s[0] + Math.cos(an) * (10 + f * 30) * px, s[1] - f * 40 * px + Math.sin(an) * 8 * px); }
      }
    }
    L.length = n;
  }
  // [flow] trả về mảng dùng lại (đọc ngay, không giữ) → không cấp phát mỗi nhãn mỗi khung
  project(x, y, z, R) { const m = this.r.VP; const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15]; if (cw < 0.1) return null; const o = this.pj || (this.pj = [0, 0, 0]); o[0] = R.x + (cx / cw * 0.5 + 0.5) * R.w; o[1] = R.y + (1 - (cy / cw * 0.5 + 0.5)) * R.h; o[2] = cw; return o; }
  overlay2d(v, cam) {
    const c = this.ctx2, g = this.game, R = v.rect, k = this.d2; c.save(); c.setTransform(k, 0, 0, k, 0, 0); c.beginPath(); c.rect(R.x, R.y, R.w, R.h); c.clip();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const me = v.p; const hd = this.huds[v.i]; const tu = this.tagU = Math.min(1.9, Math.max(0.85, (hd && hd.u) || 1)); // [ui] tỉ lệ chữ 2D theo khung nhìn
    if (this.state === 'match' || this.state === 'over') {
      for (const p of g.players) {
        if (!p.alive || p === me) continue; const ally = me && p.team === me.team; if (p.eff.invis && !p.eff.revealed && !ally) continue;
        const d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); if (d > (ally ? 60 : 24)) continue;
        if (!ally && d > 6) { const vk = v.i | 0; const lc = p._los || (p._los = [-1, -1, 0, 0]); if (this.r.time - lc[vk] > 0.12 || lc[vk] > this.r.time) { lc[vk] = this.r.time; lc[vk + 2] = g.world.los(cam.x, cam.y, cam.z, p.x, p.y + 1.6, p.z) ? 1 : 0; } if (!lc[vk + 2]) continue; } // [tggfx] tầm nhìn tính lại mỗi 0,12 s
        const sm = g.clouds && g.clouds.length ? smokeVis(g.clouds, cam.x, cam.y, cam.z, p.x, p.y + 1.6, p.z) : 1; // [ui] tên bị khói che
        if (sm <= 0.02 && !ally) continue;
        const s = this.project(p.x, p.y + 2.15, p.z, R); if (!s) continue; const a = Math.max(0.35, 1 - d / 30) * (ally ? Math.max(0.3, sm) : sm);
        c.globalAlpha = a; this.nameTag(c, p, s[0], s[1], d, ally, tu);
      }
      c.globalAlpha = 1;
      // nhãn người bán + máy phát
      for (const ti of g.map.order || []) { const tg = g.map.teams[ti]; if (!tg || !tg.shop) continue; for (const [pos, lab] of [[tg.shop, T('CỬA HÀNG', 'SHOP')], [tg.upg, T('NÂNG CẤP', 'UPGRADES')]]) { if (!pos || pos[1] < 0) continue; const d = Math.hypot(pos[0] - cam.x, pos[2] - cam.z); if (d > 16) continue; const s = this.project(pos[0], pos[1] + 2.4, pos[2], R); if (!s) continue; c.globalAlpha = Math.min(1, (16 - d) / 5); c.font = '800 ' + Math.round(14 * tu) + 'px system-ui,sans-serif'; c.fillStyle = ti === (me && me.team) ? '#ffd24a' : '#ddd'; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; c.strokeText(lab, s[0], s[1]); c.fillText(lab, s[0], s[1]); } }
      for (const gn of g.gens) { if (gn.kind === 'team') continue; const d = Math.hypot(gn.x - cam.x, gn.z - cam.z); if (d > 40) continue; const s = this.project(gn.x, gn.y + 3.4, gn.z, R); if (!s) continue; c.globalAlpha = Math.min(1, (40 - d) / 10); c.save(); c.translate(s[0], s[1]); c.scale(tu * 1.12, tu * 1.12); this.genLabel(c, gn, 0, 0); c.restore(); }
      c.globalAlpha = 1;
      // số sát thương (nảy ra, trôi lên, tắt dần) + hiệu ứng 2D (chớp nổ, sao chí mạng, vệt trúng, vòng hồi sinh)
      this.ruleHud(c, v, R, me, tu); // [map]
      this.fx2d(c, v, R, cam);
      this.pings.draw(c, v, R, cam, tu);
      // mũi tên chỉ hướng bị đánh
      overlayGear(this, v, c, R); // [arsenal]
      if (me && this.cams[v.i] && this.cams[v.i].hurtT > 0) { const cm = this.cams[v.i]; cm.hurtT -= 1 / 60; const a = angDiff(me.yaw, cm.hurtDir); c.save(); c.translate(R.x + R.w / 2, R.y + R.h / 2); c.rotate(-a); c.globalAlpha = Math.min(1, cm.hurtT * 1.5); c.fillStyle = '#ff4040'; c.beginPath(); c.moveTo(0, -Math.min(R.w, R.h) * 0.28 - 14); c.lineTo(14, -Math.min(R.w, R.h) * 0.28); c.lineTo(-14, -Math.min(R.w, R.h) * 0.28); c.closePath(); c.fill(); c.restore(); }
    }
    c.restore();
  }
  // [map] HUD luật Chiếm đảo giữa: vòng vùng chiếm trên đảo giữa (màu đội đang giữ) + thanh điểm các đội ở trên cùng
  ruleHud(c, v, R, me, tu) {
    const g = this.game, rs = g && g.rs, RU = rs && RULES[rs.i]; if (!RU || !RU.koth || !rs.pub.sc) return;
    const P = rs.pub, K = RU.koth, cen = g.map.center || [64, G + 1, 64], col = P.h >= 0 ? TEAMS[P.h].col : P.c ? '#ff5a5a' : '#ffffff';
    c.save(); c.lineWidth = 3 * tu; c.strokeStyle = col; c.globalAlpha = 0.75; c.beginPath(); let on = false;
    for (let k = 0; k <= 40; k++) { const a = k / 40 * 6.283; const s = this.project(cen[0] + Math.cos(a) * K.r, cen[1] + 2.05, cen[2] + Math.sin(a) * K.r, R); if (!s) { on = false; continue; } if (on) c.lineTo(s[0], s[1]); else c.moveTo(s[0], s[1]); on = true; }
    c.stroke(); { const s = this.project(cen[0], cen[1] + 7, cen[2], R); if (s) { c.globalAlpha = 0.95; c.font = `${Math.round(22 * tu)}px system-ui,sans-serif`; c.textAlign = 'center'; c.fillText('👑', s[0], s[1]); } }
    const sa = this.safe(), tms = (g.map.order || []).filter((t) => g.teams[t]), w = Math.min(R.w * 0.3, 170 * tu), bh = Math.max(6, 8 * tu); let x0 = 0, y = R.y + (R.y ? 0 : sa.t) + 104 * tu; // dưới đồng hồ, góc trái (không đè thẻ gợi ý giữa trên)
    // [qa] giữa trên, ngay dưới chip giường đội (nếu chip nằm giữa) – góc trái dưới đồng hồ bị bảng tin hạ gục / "Bạn rơi xuống vực" đè lên
    { const hd = this.huds[v.i]; const now = this.r.time; if (hd && hd.v && (!hd._rhT || now - hd._rhT > 0.5 || now < hd._rhT)) { hd._rhT = now; let b = 0; const W = hd.v.clientWidth; for (const sel of ['.teams', '.tip']) { const e = hd.v.querySelector(sel); if (e && !e.hidden && e.offsetParent && e.offsetHeight && e.offsetTop < hd.v.clientHeight * 0.4 && Math.abs(e.offsetLeft + e.offsetWidth / 2 - W / 2) < W * 0.12) b = Math.max(b, e.offsetTop + e.offsetHeight); } hd._rhB = b; } // thẻ gợi ý đầu trận cũng ở giữa trên → né xuống dưới
      const top = R.y + Math.max(hd && hd._rhB || 0, (R.y ? 0 : sa.t) + 10 * tu); y = top + 24 * tu; }
    const xc = R.x + R.w / 2; x0 = xc - w / 2;
    c.globalAlpha = 0.9; c.textAlign = 'center'; c.font = `bold ${Math.round(15 * tu)}px system-ui,sans-serif`; c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 3; c.fillText('👑 ' + T('Vua đảo', 'King of the isle') + ' ' + Math.floor(P.h >= 0 ? P.sc[P.h] : Math.max(...P.sc)) + '/' + K.goal + (P.c ? ' · ⚔' : ''), xc, y - 5 * tu); c.shadowBlur = 0;
    for (const t of tms) { const f = Math.min(1, (P.sc[t] || 0) / K.goal); c.fillStyle = 'rgba(10,14,24,0.72)'; c.fillRect(x0, y, w, bh); c.fillStyle = TEAMS[t].col; c.fillRect(x0, y, w * f, bh); if (t === P.h) { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.strokeRect(x0 - 1, y - 1, w + 2, bh + 2); } y += bh + 3 * tu; if (tms.length > 4 && y > R.y + R.h * 0.4) break; }
    c.restore();
  }
  // xem trước nhân vật trong hồ sơ (góc 3/4, có lớp ngoài + phụ kiện)
  previewSkin(cv) { drawPreview(cv, this.prof.skin, this.prof.tone, 1, 0); }
  // ---------- móc kiểm thử ----------
  testApi() {
    const app = this;
    return { app, get game() { return app.game; }, get state() { return app.state; }, quick: (q) => app.startQuick(Object.assign({ teams: 2, size: 1, diff: 1, theme: 0 }, q || {})), themes: () => THEMES.map((t) => t.id), course: (i) => app.startCourse(i || 0), arena: () => app.startArena(), pvp: (d) => app.startPvp(d), camp: (i) => app.startCampaign(i || 0), two: (q) => app.startTwo(Object.assign({ mode: 'vs', bots: 0, diff: 1, theme: 0 }, q || {})), menu: () => app.menu(),
      me: () => app.humans[0], mapView: (theme, teams, cam, seed) => { app.ui.clear(); app.newGame({ theme, nTeams: teams || 4, seed: seed || 7, attract: true }); app.setEnv(theme); app.camOv = cam ? { x: cam[0], y: cam[1], z: cam[2], yaw: cam[3], pitch: cam[4], fov: cam[5] || 1.1, fp: false } : null; return app.game.map; }, fast: (n) => { for (let i = 0; i < n; i++) app.game.step(1 / 60); }, rich: () => { app.humans[0].res = [200, 100, 30, 30]; }, autoplay: (i, diff, role) => { const p = app.humans[i || 0]; p.bot = new Bot(app.game, p, diff == null ? 2 : diff, role || 'rush'); } };
  }
}
// [ui] độ nhìn thấy qua mây khói (gear.js/sim.js g.clouds): 0 = bị che hẳn, 1 = không có khói giữa mắt và mục tiêu
// mây ≈ elip tâm (x, y+0.5, z), bán kính ngang r (lớn dần lúc nở như sim), nửa cao 2.5
function smokeVis(cl, ax, ay, az, bx, by, bz) {
  let vis = 1;
  for (const c of cl) {
    if (!(c.t > 0)) continue; const r = c.r * Math.min(1, (c.max - c.t) * 3 + 0.3), sy = r / 2.5; const cy = c.y + 0.5;
    const px = ax - c.x, py = (ay - cy) * sy, pz = az - c.z, dx = bx - ax, dy = (by - ay) * sy, dz = bz - az;
    const L2 = dx * dx + dy * dy + dz * dz || 1; const t = Math.max(0, Math.min(1, -(px * dx + py * dy + pz * dz) / L2));
    const qx = px + dx * t, qy = py + dy * t, qz = pz + dz * t; const dd = Math.sqrt(qx * qx + qy * qy + qz * qz) / r;
    const fade = c.t < 1 ? 1 - c.t : 0; // mây tan dần
    if (dd < 1) vis = Math.min(vis, Math.max(fade, Math.min(1, (dd - 0.72) / 0.28)));
  }
  return Math.max(0, vis);
}
// [qa] hồ sơ hỏng / bản lưu cũ có kiểu sai: số → số hữu hạn trong khoảng hợp lệ (trước đây xp = "abc" thành chuỗi nối "abc17550", độ nhạy "fast" → góc nhìn NaN)
function fixProf(p) {
  const num = (v, d, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  p.level = Math.floor(num(p.level, 1, 1, 9999)); p.xp = num(p.xp, 0, 0, 1e7); p.rp = num(p.rp, 0, 0, 1e7); p.tone = Math.floor(num(p.tone, 0, 0, 9));
  if (!p.stats || typeof p.stats !== 'object') p.stats = {}; for (const k of Object.keys(p.stats)) p.stats[k] = num(p.stats[k], 0, 0, 1e12);
  for (const k of ['matches', 'wins', 'kills', 'finals', 'beds', 'deaths', 'placed', 'broken', 'voids', 'time', 'best']) if (!(k in p.stats)) p.stats[k] = 0;
  for (const k of ['camp', 'prac', 'daily', 'seen']) if (!p[k] || typeof p[k] !== 'object' || Array.isArray(p[k])) p[k] = {};
  const s = p.set && typeof p.set === 'object' ? p.set : (p.set = {}); s.sens = num(s.sens, 1, 0.05, 10); s.fov = num(s.fov, 78, 50, 120);
  if (s.quality != null) s.quality = Math.round(num(s.quality, -1, -1, 2)); if (s.cam != null) s.cam = Math.round(num(s.cam, 0, 0, 2));
  if (s.keys != null && (typeof s.keys !== 'object' || Array.isArray(s.keys))) s.keys = null;
  for (const k of ['skin', 'aura', 'killfx', 'title', 'bedfx', 'dance']) if (p[k] != null && typeof p[k] !== 'string') p[k] = undefined;
  if (!p.skin) p.skin = 'scout';
  return p;
}
function rrect(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
let app;
try { app = new App(); } catch (e) { console.error(e); document.body.insertAdjacentHTML('beforeend', '<div class="nogl"><h2>' + T('Thiết bị không hỗ trợ WebGL', 'WebGL is not available') + '</h2><p>' + esc(e.message) + '</p></div>'); }
