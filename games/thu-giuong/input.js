// Bed War – điều khiển: bàn phím + chuột (khoá con trỏ), tay cầm, cảm ứng (cần ảo, kéo nhìn, nút lớn), 2 người
import { PINGS, PING_MENU } from './ping.js';
import { hudUnit } from './hud.js'; // [ui]
import { resolveKeys, keyMap, P2_KEYS } from './keys.js';
import { pixelUnit } from './hudcalc.js'; // [keys] phím đổi được
const O = () => window.TGOrient;
const TL = { block: () => window.Hub.t('Đỡ', 'Block'), jump: () => window.Hub.t('Nhảy', 'Jump'), use: () => window.Hub.t('Đặt', 'Place'), sneak: () => window.Hub.t('Ngồi', 'Sneak'), shop: () => window.Hub.t('Mua', 'Shop'), ping: () => window.Hub.t('Lệnh', 'Team') }; // [ui] nhãn nhỏ dưới biểu tượng
export function newCtl() { return { mx: 0, mz: 0, jump: false, sneak: false, sprint: false, attack: false, use: false, lx: 0, ly: 0, sel: null, act: [], autoJump: false, clicks: 0, uses: 0, aim: null }; } // [combat] clicks: số cú bấm đánh chưa xử lý; [tgplay] uses: số cú bấm nút phụ (đặt khối) chưa xử lý, aim: hướng nhắm một lần (chạm vào màn hình)

export class Input {
  constructor(root, cv, opts) {
    this.root = root; this.cv = cv; this.opts = opts; this.keys = new Set(); this.humans = 1; this.ctl = [newCtl(), newCtl()];
    this.mouse = { l: false, r: false }; this.locked = false; this.wantLock = false; this.lastW = 0; this.sprintTap = false; this.sens = 1; this.invertY = false;
    this.touchOn = false; this.zones = []; this.enabled = false; this.sneakToggle = [false, false];
    this.tapped = new Set(); this.setKeys(null); // [keys] tapped: phím nhấn-nhả trước khi kịp đọc (giữ 1 lượt đọc để không mất cú nhảy/ngồi rất nhanh)
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => this.release()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    // [keys] chuột = 'Mouse0..4' trong bảng phím; xử lý ngay lúc nhấn (pointerdown/mousedown), không chờ click
    cv.addEventListener('mousedown', (e) => { if (!this.enabled || this.touchOn) return; if (!this.locked && this.wantLock) { this.lock(); if (!opts.clickThrough) return; } this.press('Mouse' + e.button, e); if (e.button === 1 || e.button > 2) e.preventDefault(); });
    addEventListener('mouseup', (e) => { this.lift('Mouse' + e.button); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    // chuột thô: bỏ cú nhảy vọt giả (một số trình duyệt gửi movementX rất lớn ngay khi khoá/mở khoá con trỏ)
    this.lockT = 0; this.lastMv = 0;
    addEventListener('mousemove', (e) => {
      if (!(e.buttons & 1)) this.lift('Mouse0', true); if (!(e.buttons & 2)) this.lift('Mouse2', true); if (!(e.buttons & 4)) this.lift('Mouse1', true); // nút bị kẹt (nhả chuột ngoài khung / mất sự kiện mouseup) → nhả
      if (!this.locked || !this.enabled) return; const mx = e.movementX || 0, my = e.movementY || 0; const now = performance.now();
      if (now - this.lockT < 60) return; const m = Math.max(Math.abs(mx), Math.abs(my));
      if (m > 300 && m > this.lastMv * 8 + 60 && !this.spikeSkip) { this.spikeSkip = true; this.lastMv = m; return; } // bỏ đúng 1 cú vọt lẻ; vọt thật liên tiếp vẫn nhận
      this.spikeSkip = false; this.lastMv = m;
      const k = 0.0024 * this.sens; this.ctl[0].lx += mx * k; this.ctl[0].ly += my * k * (this.invertY ? -1 : 1);
    });
    addEventListener('wheel', (e) => { if (!this.enabled || this.touchOn) return; if (!this.locked && e.target !== this.cv) return; /* cuộn trong cửa hàng/menu không đổi ô đồ */ this.ctl[0].act.push(e.deltaY > 0 ? 'next' : 'prev'); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === this.cv; if (!this.locked) this.liftMouse(); this.lockT = performance.now(); this.lastMv = 0; if (was && !this.locked && this.opts.onUnlock) this.opts.onUnlock(); });
    document.addEventListener('pointerlockerror', () => { this.locked = false; });
  }
  release() { this.keys.clear(); this.tapped.clear(); this.mouse.l = this.mouse.r = false; this.sprintTap = false; for (const c of this.ctl) { c.clicks = 0; c.uses = 0; c.aim = null; } if (this.tz) for (const st of this.tz) { st.hold = {}; st.mx = st.mz = 0; st.stick = null; if (st.base) { st.base.classList.remove('on'); this.restStick(st); } for (const k in st.btn) st.btn[k].classList.remove('down'); } if (this.touches) this.touches.clear(); }
  // [combat] đếm cú bấm (mỗi cú = một cú vung trong mô phỏng, kể cả khi nhấn-nhả trong cùng một khung hình)
  click(i) { const c = this.ctl[i]; if (c && c.clicks < 4) c.clicks++; this.fresh = true; }
  // [tgplay] đếm cú bấm nút phụ: chạm nhanh (nhấn-nhả trước khung hình kế, iPad 120 Hz) vẫn đặt đúng 1 khối
  use(i, aim) { const c = this.ctl[i]; if (!c) return; if (c.uses < 4) c.uses++; c.aim = aim || null; this.fresh = true; }
  lock() { try { const r = this.cv.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(() => { try { this.cv.requestPointerLock(); } catch (e) { /* */ } }); } catch (e) { try { this.cv.requestPointerLock(); } catch (e2) { /* */ } } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  // [keys] nạp bảng phím (prof.set.keys) → tra phím → hành động
  setKeys(over) { this.binds = resolveKeys(over); this.kmap = keyMap(this.binds); }
  // phím/nút chuột này có thuộc hành động id của người 1 không (2 người: bỏ phím của người 2)
  is(code, id) { const b = this.binds[id]; return !!b && (b[0] === code || b[1] === code) && !(this.humans === 2 && !this.touchOn && P2_KEYS.has(code)); }
  held(id) { const b = this.binds[id]; if (!b) return false; const two = this.humans === 2 && !this.touchOn; for (const c of b) if (c && (this.keys.has(c) || this.tapped.has(c)) && !(two && P2_KEYS.has(c))) return true; return false; }
  liftMouse() { for (const c of [...this.keys]) if (c.startsWith('Mouse')) this.keys.delete(c); this.mouse.l = this.mouse.r = false; }
  lift(code, quiet) { if (!this.keys.has(code)) return; this.keys.delete(code); if (code === 'Mouse0') this.mouse.l = false; if (code === 'Mouse2') this.mouse.r = false; }
  // một lần nhấn (phím hoặc nút chuột) của người 1: hành động một lần được đẩy ngay vào hàng đợi
  press(code, e) {
    if (this.keys.has(code)) return; this.keys.add(code); this.tapped.add(code);
    if (code === 'Mouse0') this.mouse.l = true; if (code === 'Mouse2') this.mouse.r = true;
    const two = this.humans === 2 && !this.touchOn; const acts = this.kmap.get(code); const c0 = this.ctl[0];
    if (acts && !(two && P2_KEYS.has(code))) for (const a of acts) {
      if (a === 'attack') this.click(0); else if (a === 'use') this.use(0);
      else if (a === 'fwd') { const now = performance.now(); if (now - this.lastW < 280) this.sprintTap = true; this.lastW = now; }
      else if (a.startsWith('slot')) c0.sel = +a.slice(4) - 1;
      else if (a === 'shop' || a === 'cam' || a === 'prev' || a === 'next' || a === 'pick' || a === 'chat') c0.act.push(a);
      else if (a.startsWith('ping:')) { if (!two) c0.act.push(a); }
    }
    this.fresh = true;
  }
  key(e, down) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const c = e.code; if (!c) return;
    if (this.capture) return; // [keys] bảng đổi phím đang chờ phím mới
    if (!this.enabled) { if (down) this.keys.add(c); else this.keys.delete(c); return; }
    if (/^(Space|Tab|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Quote|Slash|F5)$/.test(c) || this.kmap.has(c) && /^(Alt|Control|Backspace|F\d)/.test(c)) e.preventDefault();
    if (!down) { this.lift(c); return; }
    if (this.keys.has(c)) return; // giữ phím (tự lặp) → bỏ
    this.press(c, e);
    const c1 = this.ctl[1], two = this.humans === 2 && !this.touchOn;
    if (two) { // người 2: phím cố định
      if (c === 'KeyU' || c === 'Numpad0') this.click(1); if (c === 'KeyO' || c === 'NumpadDecimal') this.use(1);
      if (c === 'KeyY') c1.act.push('prev'); if (c === 'KeyP') c1.act.push('next'); if (c === 'KeyH') c1.act.push('shop'); if (c === 'KeyB') c1.act.push('cam');
      if (/^Numpad[1-9]$/.test(c)) c1.sel = +c.slice(6) - 1;
    }
  }
  setHumans(n) { this.humans = n; }
  // [tgplay] nút phụ đổi biểu tượng + nhãn theo đồ đang cầm (khối = Đặt, kiếm = Đỡ, cung = Kéo, bình = Uống, còn lại = Dùng)
  setUse(i, kind) {
    const st = this.tz && this.tz[i]; if (!st || st.useK === kind) return; st.useK = kind; const b = st.btn.use; const H = window.Hub;
    const U = { place: ['▣', 'Đặt', 'Place'], block: ['🛡', 'Đỡ', 'Block'], aim: ['🏹', 'Kéo', 'Draw'], drink: ['🧪', 'Uống', 'Drink'], use: ['✋', 'Dùng', 'Use'] }[kind] || ['▣', 'Đặt', 'Place'];
    b.innerHTML = '<span>' + U[0] + '</span><small>' + H.t(U[1], U[2]) + '</small>'; b.dataset.k = kind;
  }
  // ---------- cảm ứng ----------
  buildTouch(zones, labels) {
    this.touchOn = true; this.zones = zones; this.root.innerHTML = '';
    this.tz = zones.map((z, i) => {
      const el = document.createElement('div'); el.className = 'tz'; el.dataset.z = i; this.root.appendChild(el);
      const mk = (cls, html, aria) => { const b = document.createElement('div'); b.className = 'tb ' + cls; b.innerHTML = html + (TL[aria] ? '<small>' + TL[aria]() + '</small>' : ''); b.setAttribute('role', 'button'); b.setAttribute('aria-label', aria); el.appendChild(b); return b; };
      const st = { el, stick: null, look: null, btn: {}, sx: 0, sy: 0, mx: 0, mz: 0, hold: {}, tap: {} };
      st.base = document.createElement('div'); st.base.className = 'stick'; st.base.innerHTML = '<i></i>'; el.appendChild(st.base);
      st.btn.jump = mk('bjump', labels.jump, 'jump'); st.btn.attack = mk('batk', labels.attack, 'attack'); st.btn.use = mk('buse', labels.use, 'use');
      st.btn.sneak = mk('bsneak', labels.sneak, 'sneak'); st.btn.shop = mk('bshop', labels.shop, 'shop'); st.btn.cam = mk('bcam', labels.cam, 'camera');
      st.btn.ping = mk('bping', '<span>📢</span>', 'ping'); // [ping] lệnh nhanh cho đồng đội
      st.pm = document.createElement('div'); st.pm.className = 'pmenu'; st.pm.innerHTML = PING_MENU.map((k) => `<div class="pmi" data-k="${k}"><i>${PINGS[k].ic}</i>${window.Hub.t(PINGS[k].vi, PINGS[k].en)}</div>`).join(''); el.appendChild(st.pm);
      st.btn.block = mk('bblock', labels.block || '<span>🛡</span>', 'block'); // [ui] nút đỡ đòn (ẩn; hiện khi input.blockBtn = true → ctl.block khi giữ)
      return st;
    });
    this.layoutTouch();
    // [move] mỗi trận gọi lại buildTouch trên CÙNG một khung chạm: trước đây mỗi lần lại gắn thêm một bộ trình nghe → từ trận thứ 2 một cú chạm nút Ngồi
    // bật rồi tắt ngay (ngồi "không ăn", vẫn rơi khỏi mép), cú đánh / đặt khối bị đếm đôi. Giờ chỉ gắn một lần.
    if (!this._tBound) { this._tBound = true; const opt = { passive: false };
      this.root.addEventListener('touchstart', (e) => this.tStart(e), opt);
      this.root.addEventListener('touchmove', (e) => this.tMove(e), opt);
      this.root.addEventListener('touchend', (e) => this.tEnd(e), opt);
      this.root.addEventListener('touchcancel', (e) => this.tEnd(e), opt); }
    this.touches = new Map();
    // [move] trận mới: tắt ngồi, nút hiện đúng trạng thái (trước đây trạng thái bật còn sót từ trận trước mà nút trông như tắt)
    this.sneakToggle = [false, false]; this.tz.forEach((st, i) => this.showSneak(i));
  }
  // [move] nút Ngồi bật/tắt: tô sáng + nhãn đổi "Đang ngồi" + aria-pressed, và cả khung chạm mang lớp sneak-on (hiện chip trên màn)
  showSneak(i) { const st = this.tz && this.tz[i]; if (!st) return; const on = !!this.sneakToggle[i], b = st.btn.sneak; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    const sm = b.querySelector('small'); if (sm) sm.textContent = on ? window.Hub.t('Đang ngồi', 'Sneaking') : TL.sneak(); st.el.classList.toggle('sneak-on', on); st.el.dataset.sn = '⇩ ' + window.Hub.t('ĐANG NGỒI · không rơi khỏi mép', 'SNEAKING · edge-safe'); }
  setSneak(i, on) { this.sneakToggle[i] = !!on; this.showSneak(i); }
  // [chat] online: bảng 📢 thêm cột câu trò chuyện nhanh (2 cột × 4) bên trái các lệnh đội
  setChat(list) { if (!this.tz) return; for (const st of this.tz) { const pings = PING_MENU.map((k) => `<div class="pmi" data-k="${k}"><i>${PINGS[k].ic}</i>${window.Hub.t(PINGS[k].vi, PINGS[k].en)}</div>`).join('');
    st.pm.classList.toggle('wq', !!list); st.pm.innerHTML = list ? `<div class="pqc">${list.map((q, i) => `<div class="pmi qc" data-c="${i}">${window.Hub.t(q[0], q[1])}</div>`).join('')}</div><div class="pcol">${pings}</div>` : pings; } }
  // [ui] bố cục nút cảm ứng: to hơn (≥ 64 px), cụm ngón cái phải-dưới, nút góc máy cạnh bản đồ nhỏ; đặt --tcr (bề rộng cụm nút sát đáy) lên khung nhìn để thanh vật phẩm né sang trái
  layoutTouch() {
    if (!this.tz) return; const sa = this.opts.safe ? this.opts.safe() : { t: 0, r: 0, b: 0, l: 0 }; const k = this.uiK || 1, gk = ctlK();
    const views = document.querySelectorAll('.views > .view');
    this.zones.forEach((z, i) => {
      const st = this.tz[i]; const el = st.el;
      const u = hudUnit(z.w, z.h, true, this.zones.length > 1, k), s0 = Math.max(this.zones.length > 1 ? 0.7 : 0.9, Math.min(1.4, Math.min(z.w / 600, z.h / 400))) * Math.max(0.92, k);
      // [w28] Cỡ nút chung (Core ctlK): phóng cả cụm nút; cụm cao nhất (nút Ngồi, đỉnh ≈ 242 đơn vị) không được chạm cột nút góc máy/📢 ở góc trên phải
      const room = (z.h - (sa.t + 12 * u + 2 * Math.max(48, Math.round(54 * u)) + 22) - (sa.b + 12)) / 242; let s = gk > 1 ? Math.max(s0, Math.min(s0 * gk, room)) : s0 * gk;
      if (this.zones.length > 1) { const cs0 = Math.max(48, Math.round(54 * u)), Bt0 = sa.b + 12 + Math.round(41 * pixelUnit(u, devicePixelRatio, true) + 10), rs = (z.h - (sa.t + 12 * u + 2 * cs0 + 22) - Bt0) / 242; s = Math.max(0.5, Math.min(s, rs, z.w * 0.62 / 300)); } // [qa] chia đôi màn hình trên điện thoại: cụm nút co lại vừa khoảng trống giữa cột nút góc máy/📢 và thanh vật phẩm (trước đây đè bản đồ nhỏ + nút)
      z.s = s;
      el.style.left = z.x + 'px'; el.style.top = z.y + 'px'; el.style.width = z.w + 'px'; el.style.height = z.h + 'px';
      const split = this.zones.length > 1; const sr = z.r ? sa.r : 0, R = sr + 14, Bt = sa.b + 12 + (split ? Math.round(41 * pixelUnit(u, devicePixelRatio, true) + 10) : 0); // chia đôi: cụm nút đứng trên thanh vật phẩm
      // [tlay] bố cục người chơi tự chỉnh (chỉ khi chơi một mình): x/y = phần dịch theo bề rộng/cao khung (phải/lên), k = hệ số cỡ
      const TLY = !split && this.tlay || null;
      const pos = (n, r, bt, size) => { const b = st.btn[n], o = TLY && TLY[n]; const px = Math.round(Math.max(this.zones.length > 1 ? 44 : 56, size * s * (o && o.k ? Math.max(0.6, Math.min(1.8, o.k)) : 1)));
        let rr = R + r * s - (o ? (o.x || 0) * z.w : 0), bb = Bt + bt * s + (o ? (o.y || 0) * z.h : 0);
        if (o) { rr = Math.max(sr + 2, Math.min(z.w - px - 2, rr)); bb = Math.max(sa.b + 2, Math.min(z.h - px - 2, bb)); }
        b.style.right = rr + 'px'; b.style.bottom = bb + 'px'; b.style.top = ''; b.style.width = b.style.height = px + 'px'; b.style.setProperty('--bs', px + 'px'); };
      pos('jump', 0, 0, 96); pos('attack', 104, 50, 108); pos('use', 6, 108, 86); pos('sneak', 124, 172, 70); pos('shop', 206, 160, 72); pos('block', 214, 0, 78);
      el.style.setProperty('--tbo', this.tbo == null ? 1 : this.tbo);
      const blk = !!this.blockBtn; st.btn.block.classList.toggle('show', blk);
      // nút góc máy: bên trái nút tạm dừng + bản đồ nhỏ (132u + 8u + 52u, lề 12u)
      const cs = Math.max(48, Math.round(54 * u)); const cb = st.btn.cam; cb.style.bottom = ''; cb.style.top = (sa.t + 12 * u) + 'px'; cb.style.right = (sr + 12 * u + 132 * u + 8 * u + Math.max(44, 52 * u) + 10) + 'px'; cb.style.width = cb.style.height = cs + 'px'; cb.style.setProperty('--bs', cs + 'px');
      const pb = st.btn.ping, pt = sa.t + 12 * u + cs + 10; pb.style.bottom = ''; pb.style.top = pt + 'px'; pb.style.right = cb.style.right; pb.style.width = pb.style.height = cs + 'px'; pb.style.setProperty('--bs', cs + 'px'); st.pm.style.top = (sa.t + 12 * u) + 'px'; st.pm.style.right = (parseFloat(cb.style.right) + cs + 10) + 'px'; st.pm.style.setProperty('--u', u); pb.style.display = this.zones.length > 1 ? 'none' : ''; // [qa] 2 người chung màn hình: bỏ nút 📢 (đồng đội ngồi cạnh; nút đè chip giường đội trên điện thoại) // [ping] nút 📢 ngay dưới nút góc máy, bảng lệnh mở sang trái
      const bw = Math.round(150 * s); st.base.style.width = st.base.style.height = bw + 'px'; st.stickR = 58 * s;
      // [w27] cần đi nghỉ ở bên trái, ngay trên thanh vật phẩm (mờ) – như game khối vuông trên điện thoại: thấy ngay chỗ đặt ngón cái; chạm đâu ở nửa trái thì cần dời tới đó
      { const sl = z.x <= 0 ? sa.l : 0, bot = sa.b + 12 + Math.round(41 * pixelUnit(u, devicePixelRatio, true)) + 10, top = z.h - bot - bw;
        st.rest = !split && top > z.h * 0.18 ? { l: sl + 18, t: top } : null; if (!st.stick) this.restStick(st); }
      z.cr = split ? 0 : (R + 212 * s + 8) / z.w; const v = views[i]; if (v) { v.style.setProperty('--tcr', split ? '0px' : Math.round(R + (blk ? 298 : 212) * s + 8) + 'px'); v.classList.toggle('tsplit', split); }
    });
  }
  restStick(st) { const b = st.base; if (!b) return; b.classList.toggle('rest', !!st.rest); if (!st.rest) return; b.style.left = st.rest.l + 'px'; b.style.top = st.rest.t + 'px'; if (b.firstChild) b.firstChild.style.transform = ''; }
  zoneAt(x, y) { for (let i = 0; i < this.zones.length; i++) { const z = this.zones[i]; if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return i; } return 0; }
  tStart(e) {
    if (!this.enabled || this.editing) return; this.prune(e); // [tgplay] [tlay] đang chỉnh bố cục: không điều khiển
    for (const t of e.changedTouches) {
      const [x, y] = O().toLocal(t.clientX, t.clientY); const zi = this.zoneAt(x, y), z = this.zones[zi], st = this.tz[zi];
      const pmi = t.target.closest ? t.target.closest('.pmi') : null; // [ping] chọn lệnh trong bảng
      if (pmi) { this.ctl[zi].act.push(pmi.dataset.c != null ? 'chat:' + pmi.dataset.c : 'ping:' + pmi.dataset.k); /* [chat] */ st.pm.classList.remove('on'); st.btn.ping.classList.remove('on'); e.preventDefault(); if (this.opts.haptic) this.opts.haptic(); continue; }
      if (st.pm.classList.contains('on') && !(t.target.closest && t.target.closest('.bping'))) { st.pm.classList.remove('on'); st.btn.ping.classList.remove('on'); }
      const b = t.target.closest ? t.target.closest('.tb') : null;
      if (b) { const k = b.className.split(' ')[1]; const map = { bjump: 'jump', batk: 'attack', buse: 'use', bsneak: 'sneak', bshop: 'shop', bcam: 'cam', bblock: 'block', bping: 'ping' }; const a = map[k];
        if (a === 'sneak') { this.sneakToggle[zi] = !this.sneakToggle[zi]; this.showSneak(zi); }
        else if (a === 'shop' || a === 'cam') this.ctl[zi].act.push(a);
        else if (a === 'ping') { const on = !st.pm.classList.contains('on'); st.pm.classList.toggle('on', on); b.classList.toggle('on', on); }
        else { st.hold[a] = t.identifier; st.tap[a] = true; this.fresh = true; if (a === 'attack') this.click(zi); if (a === 'use') this.use(zi); } // [combat] [tgplay] tap: nhấn-nhả trong 1 khung vẫn tính
        b.classList.add('down'); this.touches.set(t.identifier, { kind: 'btn', a, b, zi }); e.preventDefault(); if (this.opts.haptic) this.opts.haptic(); continue; }
      const lx = x - z.x, ly = y - z.y;
      if (t.target.closest && t.target.closest('.hb')) continue; // thanh vật phẩm tự xử lý
      if (lx < z.w * 0.42 && !st.stick) { st.stick = t.identifier; st.sx = x; st.sy = y; const hb = (st.base.offsetWidth || 150) / 2; st.base.style.left = (lx - hb) + 'px'; st.base.style.top = (ly - hb) + 'px'; st.base.classList.add('on'); st.knob = st.base.firstChild; st.knob.style.transform = ''; this.touches.set(t.identifier, { kind: 'stick', zi }); }
      else { this.touches.set(t.identifier, { kind: 'look', zi, x, y, x0: x, y0: y, t0: performance.now(), moved: 0, hold: false }); }
      e.preventDefault();
    }
  }
  tMove(e) {
    for (const t of e.changedTouches) {
      const T = this.touches.get(t.identifier); if (!T) continue; e.preventDefault();
      const [x, y] = O().toLocal(t.clientX, t.clientY); const st = this.tz[T.zi];
      if (T.kind === 'stick') { let dx = x - st.sx, dy = y - st.sy; const d = Math.hypot(dx, dy), R = st.stickR || 58; if (d > R) { dx *= R / d; dy *= R / d; } st.mx = dx / R; st.mz = -dy / R; st.knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
      else if (T.kind === 'look') {
        const dx = x - T.x, dy = y - T.y; T.x = x; T.y = y; T.moved = Math.max(T.moved, Math.hypot(x - T.x0, y - T.y0));
        // đường cong tăng tốc: kéo chậm = ngắm tinh, vuốt nhanh = quay người nhanh (điện thoại & iPad)
        const now = performance.now(), el = Math.max(4, Math.min(50, now - (T.lt || now - 16))); T.lt = now;
        const v = Math.hypot(dx, dy) / el; T.v = T.v == null ? v : T.v + (v - T.v) * 0.5; // px/ms đã làm mượt
        const acc = 1 + 1.0 * Math.min(1, Math.max(0, (T.v - 0.25) / 1.5)); const scr = Math.min(1.25, Math.max(0.85, 820 / Math.max(320, Math.min(this.zones[T.zi] ? this.zones[T.zi].w : 820, 1400))));
        const k = 0.0052 * this.sens * acc * scr; this.ctl[T.zi].lx += dx * k; this.ctl[T.zi].ly += dy * k * 0.92 * (this.invertY ? -1 : 1);
      }
      else if (T.kind === 'btn' && T.a === 'attack') { // kéo trên nút tấn công cũng xoay nhìn
        if (T.px != null) { const k = 0.005 * this.sens; this.ctl[T.zi].lx += (x - T.px) * k; this.ctl[T.zi].ly += (y - T.py) * k * (this.invertY ? -1 : 1); } T.px = x; T.py = y; }
    }
  }
  tEnd(e) {
    for (const t of e.changedTouches) {
      const T = this.touches.get(t.identifier); if (!T) continue; this.endTouch(t.identifier, T, e.type === 'touchend');
    }
    this.prune(e);
  }
  // [tgplay] chạm "ma": hệ điều hành nuốt mất touchend (thông báo, cử chỉ hệ thống…) → nút bị giữ mãi = đánh / đặt liên tục. Mỗi sự kiện chạm
  // mang danh sách ngón tay còn trên màn hình (e.touches) → nhả mọi chạm không còn trong đó.
  prune(e) { if (!e.touches || !this.touches.size) return; const live = new Set(); for (const t of e.touches) live.add(t.identifier); for (const [id, T] of [...this.touches]) if (!live.has(id)) this.endTouch(id, T, false); }
  endTouch(id, T, tap) {
    this.touches.delete(id); const st = this.tz[T.zi];
      if (T.kind === 'stick') { if (st.stick === id) { st.stick = null; st.mx = st.mz = 0; st.base.classList.remove('on'); this.restStick(st); } }
      else if (T.kind === 'btn') { T.b.classList.remove('down'); if (st.hold[T.a] === id) delete st.hold[T.a]; }
      else if (tap && T.kind === 'look' && !T.hold && T.moved < 14 && performance.now() - T.t0 < 280) { // [tgplay] chạm nhanh vùng nhìn: như bản di động của thể loại – cầm khối = đặt khối vào chỗ chạm, còn lại = một cú đánh
        const z = this.zones[T.zi]; const nx = z ? ((T.x0 - z.x) / z.w) * 2 - 1 : 0, ny = z ? 1 - ((T.y0 - z.y) / z.h) * 2 : 0;
        if (!(this.opts.onTap && this.opts.onTap(T.zi, nx, ny))) this.click(T.zi); }
  }
  // ---------- đọc trạng thái mỗi khung ----------
  poll(dt) {
    const k = this.keys; const c0 = this.ctl[0], c1 = this.ctl[1];
    const two = this.humans === 2;
    if (this.touchOn) {
      const now = performance.now(); let lh = 0; for (const T of this.touches.values()) if (T.kind === 'look') { if (!T.hold && T.moved < 14 && now - T.t0 > 300) { T.hold = true; if (this.opts.haptic) this.opts.haptic(); } if (T.hold) lh |= 1 << T.zi; } // [tgplay] giữ yên ngón tay trên vùng nhìn = đào / đánh liên tục (như bản di động)
      for (let i = 0; i < this.tz.length; i++) { const st = this.tz[i], c = this.ctl[i]; c.mx = st.mx; c.mz = st.mz; c.jump = !!(st.hold.jump || st.tap.jump); c.attack = !!(st.hold.attack || st.tap.attack) || !!(lh & (1 << i)); c.use = !!(st.hold.use || st.tap.use); c.block = !!(st.hold.block || st.tap.block); c.sneak = this.sneakToggle[i]; c.sprint = Math.hypot(st.mx, st.mz) > 0.92; c.autoJump = this.opts.autoJump ? this.opts.autoJump() : true; }
    } else {
      const H = (id) => this.held(id);
      c0.mx = (H('right') ? 1 : 0) - (H('left') ? 1 : 0); c0.mz = (H('fwd') ? 1 : 0) - (H('back') ? 1 : 0);
      c0.jump = H('jump'); c0.sneak = H('sneak'); c0.attack = H('attack'); c0.use = H('use');
      if (!H('fwd')) this.sprintTap = false; c0.sprint = H('sprint') || this.sprintTap || !!(this.opts.autoSprint && this.opts.autoSprint());
      c0.autoJump = false;
      { const t = 2.4 * dt; if (H('lookL')) c0.lx -= t; if (H('lookR')) c0.lx += t; if (H('lookU')) c0.ly -= t * 0.8; if (H('lookD')) c0.ly += t * 0.8; }
      if (two) {
        c1.mx = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0); c1.mz = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0);
        const t = 2.6 * dt; if (k.has('KeyJ') || k.has('Numpad4')) c1.lx -= t; if (k.has('KeyL') || k.has('Numpad6')) c1.lx += t; if (k.has('KeyI') || k.has('Numpad8')) c1.ly -= t * 0.75; if (k.has('KeyK') || k.has('Numpad5')) c1.ly += t * 0.75;
        c1.jump = k.has('Enter') || k.has('NumpadEnter') || k.has('ControlRight'); c1.attack = k.has('KeyU') || k.has('Numpad0'); c1.use = k.has('KeyO') || k.has('NumpadDecimal'); c1.sneak = k.has('ShiftRight') || k.has('KeyM'); c1.sprint = false; c1.autoJump = true;
      }
    }
    // tay cầm
    let pads = []; try { pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean); } catch (e) { /* */ }
    pads.forEach((g, gi) => {
      const hi = two ? (pads.length >= 2 ? gi : 1) : 0; if (hi > 1) return; const c = this.ctl[hi]; const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
      const ax = dz(g.axes[0] || 0), ay = dz(g.axes[1] || 0), lx = dz(g.axes[2] || 0), ly = dz(g.axes[3] || 0);
      const bt = (i) => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.4);
      if (ax || ay) { c.mx = ax; c.mz = -ay; } if (lx || ly) { c.lx += Math.sign(lx) * lx * lx * 3.2 * dt * this.sens; c.ly += Math.sign(ly) * ly * ly * 2.4 * dt * this.sens; }
      if (bt(7) && !(this['gp' + gi] || {})[7]) this.click(hi); // [combat]
      if (bt(6) && !(this['gp' + gi] || {})[6]) this.use(hi); // [tgplay]
      c.jump = c.jump || bt(0); c.attack = c.attack || bt(7); c.use = c.use || bt(6); c.sneak = c.sneak || bt(1); c.sprint = c.sprint || bt(10); c.autoJump = true;
      const prev = this['gp' + gi] || {}; const now = {};
      [[4, 'prev'], [5, 'next'], [2, 'shop'], [3, 'cam'], [8, 'scores']].forEach(([b, a]) => { now[b] = bt(b); if (now[b] && !prev[b]) c.act.push(a); }); now[7] = bt(7); now[6] = bt(6);
      this['gp' + gi] = now; this.padUsed = true;
    });
  }
  // [keys] sau khi mô phỏng đã chạy ít nhất 1 bước: bỏ các cú nhấn-nhả đã được đọc
  stepped() { if (this.tapped.size) this.tapped.clear(); if (this.tz) for (const st of this.tz) for (const k in st.tap) { st.tap = {}; break; } }
}

// [w28] cỡ nút cảm ứng dùng chung toàn cổng game: Core.settings().ctlK (0,8–1,4), biến CSS --ctl-k trên <html>; Hub (Cài đặt nhanh) đổi → phát 'resize'
export function ctlK() { const C = window.Core || window.HubCore; const v = C && C.settings ? +C.settings().ctlK : 1; return v >= 0.6 && v <= 1.6 ? v : 1; }
export function setCtlK(v) { v = Math.max(0.8, Math.min(1.4, Math.round(+v * 100) / 100)); const C = window.Core || window.HubCore; if (C && C.setSettings) C.setSettings({ ctlK: v }); try { document.documentElement.style.setProperty('--ctl-k', String(v)); } catch (e) { /* */ } }
