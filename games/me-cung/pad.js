// Nút cảm ứng giữ được: D-pad (4 hoặc 2 hướng) + nút hành động. Dùng chung cho các game máy thùng.
export function makePad(parent, opts = {}) {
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
