// Nút cảm ứng giữ được: D-pad (4 hoặc 2 hướng) + nút hành động. Dùng chung cho các game máy thùng.
// [w27] Cỡ & chỗ đặt nút theo chuẩn game di động: D-pad ~170–260 px (vùng chạm rộng thêm ~20%), nút hành động 92–132 px,
// nút phụ ~74% nút chính, nằm chéo phía trên-trái nút chính; mờ khi nằm đè khung chơi, đậm ngay khi bấm.
// Biến --ctl-k (mặc định 1) phóng to/thu nhỏ toàn bộ – để sau này gắn với tuỳ chọn "Cỡ nút" chung.
const CSS = `
.apad{--ak:var(--ctl-k,1);--ds:calc(clamp(168px,30vmin + 56px,240px)*var(--ak));--bs:calc(clamp(92px,16vmin + 30px,132px)*var(--ak));
 display:flex;width:100%;justify-content:space-between;align-items:flex-end;flex:none;box-sizing:border-box;
 padding:6px max(18px,calc(env(safe-area-inset-right) + 8px)) calc(12px + env(safe-area-inset-bottom)) max(18px,calc(env(safe-area-inset-left) + 8px));
 touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.apad-d{position:relative;flex:none;width:var(--ds);height:var(--ds);border-radius:50%;touch-action:none;
 background:rgba(255,255,255,.5);background:color-mix(in srgb,var(--surface,#fff) 52%,transparent);
 border:2px solid rgba(120,110,170,.28);box-shadow:0 6px 18px rgba(20,16,40,.18);box-sizing:border-box}
.apad-d::before{content:'';position:absolute;inset:calc(var(--ds)*-.1);border-radius:50%}
.apad-d.two{width:calc(var(--ds)*1.15);height:calc(var(--ds)*.56);border-radius:999px}
.apad-d.two::before{border-radius:999px}
.apad-k{position:absolute;display:grid;place-items:center;width:34%;height:34%;border-radius:28%;color:var(--primary,#6d4aff);
 font-size:calc(var(--ds)*.15);line-height:1;pointer-events:none;transition:transform .06s}
.apad-k.on{background:var(--primary,#6d4aff);color:var(--primary-ink,#fff);transform:scale(1.06)}
.apad-d .k-up{left:33%;top:3%}.apad-d .k-down{left:33%;bottom:3%}.apad-d .k-left{left:3%;top:33%}.apad-d .k-right{right:3%;top:33%}
.apad-d.two .k-left,.apad-d.two .k-right{top:10%;width:40%;height:80%;border-radius:999px}.apad-d.two .k-left{left:5%}.apad-d.two .k-right{right:5%}
.apad-ab{position:relative;display:flex;flex-direction:row-reverse;align-items:flex-end;gap:12px}
.apad-b{position:relative;flex:none;width:var(--bs);height:var(--bs);border-radius:50%;border:0;padding:0;background:var(--sun,#ffd166);color:#4a3500;
 font-size:calc(var(--bs)*.36);font-weight:800;line-height:1;box-shadow:0 6px 18px rgba(20,16,40,.22);touch-action:none;-webkit-tap-highlight-color:transparent;transition:transform .06s}
.apad-b::after{content:'';position:absolute;inset:-12px;border-radius:50%}
.apad-b.alt{width:calc(var(--bs)*.74);height:calc(var(--bs)*.74);margin-bottom:calc(var(--bs)*.62);background:#a6e0c6;color:#1d5a40;font-size:calc(var(--bs)*.28)}
.apad-b.on{transform:scale(.9);filter:brightness(.9)}
/* nằm đè khung chơi (điện thoại ngang, iPad ngang): mờ bớt để thấy cảnh phía sau, bấm vào thì đậm lại */
@media (orientation:landscape){
 .apad{position:absolute;left:0;right:0;bottom:0;z-index:3;pointer-events:none}
 .apad>*{pointer-events:auto}
 .apad-b{opacity:.82}.apad-b.on{opacity:1}
}`;
function injectCss() { if (document.getElementById('apad-css')) return; const st = document.createElement('style'); st.id = 'apad-css'; st.textContent = CSS; document.head.insertBefore(st, document.head.firstChild); }
export function makePad(parent, opts = {}) {
  injectCss();
  const st = { dir: null, btn: {} };
  const wrap = document.createElement('div'); wrap.className = 'apad';
  const dirs = opts.dirs === 2 ? ['left', 'right'] : opts.dirs === 0 ? [] : ['up', 'left', 'right', 'down'];
  if (dirs.length) {
    const dp = document.createElement('div'); dp.className = 'apad-d' + (dirs.length === 2 ? ' two' : '');
    const sym = { up: '▲', down: '▼', left: '◀', right: '▶' };
    // một vùng chạm chung: tính hướng theo vị trí ngón tay so với tâm, trượt ngón vẫn đổi hướng được
    for (const d of dirs) { const b = document.createElement('span'); b.className = 'apad-k k-' + d; b.textContent = sym[d]; dp.appendChild(b); }
    const pick = (e) => {
      const r = dp.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      if (dirs.length === 2) return x < 0 ? 'left' : 'right';
      if (Math.hypot(x, y) < r.width * 0.12) return st.dir;
      return Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
    };
    let pid = null;
    const set = (d) => { if (d !== st.dir) { st.dir = d; dp.querySelectorAll('.apad-k').forEach((k) => k.classList.toggle('on', k.classList.contains('k-' + d))); if (d && opts.onDir) opts.onDir(d); if (d && window.Hub) window.Hub.vibrate(5); } };
    dp.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { dp.setPointerCapture(pid); } catch (er) { /* */ } set(pick(e)); });
    dp.addEventListener('pointermove', (e) => { if (e.pointerId === pid) set(pick(e)); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) dp.addEventListener(ev, (e) => { if (e.pointerId === pid) { pid = null; set(null); } });
    wrap.appendChild(dp);
  } else wrap.appendChild(document.createElement('span'));
  const ab = document.createElement('div'); ab.className = 'apad-ab';
  for (const b of opts.buttons || []) {
    const el = document.createElement('button'); el.className = 'apad-b ' + (b.cls || ''); el.textContent = b.label; el.setAttribute('aria-label', b.aria || b.label);
    st.btn[b.id] = false;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); st.btn[b.id] = true; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (er) { /* */ } if (opts.onButton) opts.onButton(b.id); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { st.btn[b.id] = false; el.classList.remove('on'); });
    ab.appendChild(el);
  }
  wrap.appendChild(ab);
  parent.appendChild(wrap);
  st.el = wrap;
  st.reset = () => { st.dir = null; for (const k in st.btn) st.btn[k] = false; wrap.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); };
  return st;
}
