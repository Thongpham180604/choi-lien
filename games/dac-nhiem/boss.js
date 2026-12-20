// Đặc Nhiệm Mưa Đạn – 8 trùm cuối nhiệm vụ. Mỗi trùm: khởi tạo, cập nhật theo pha, vẽ.
// A (api) do main.js cung cấp: tgt(), shot(), lob(), hazard(), spawn(), F, snd, gy (mặt đất), ax0/ax1 (biên đấu trường), t (thời gian)
import { clamp, lerp, rand, pick, rr, glow, shade, txt } from './kit.js';
const TAU = Math.PI * 2;
const aim = (b, A, ox = 0, oy = 0) => { const p = A.tgt(); return Math.atan2(p.cy - (b.y + oy), p.cx - (b.x + ox)); };
const fan = (A, x, y, a, n, spread, sp, o) => { for (let i = 0; i < n; i++) A.shot(x, y, a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), sp, o); };
const ring = (A, x, y, n, sp, off = 0, o) => { for (let i = 0; i < n; i++) A.shot(x, y, off + (i / n) * TAU, sp, o); };

export const BOSSES = [
  { // 0 – xe tăng rừng
    n: 'Xe Tăng Thép Rừng', e: 'Jungle Iron Tank', hp: 150, w: 104, h: 56,
    init(b, A) { b.x = A.ax1 - 120; b.y = A.gy - b.h; b.dir = -1; b.cd = 1.5; b.mg = 2.6; b.tread = 0; b.turA = Math.PI; },
    update(b, dt, A) {
      const rage = b.hp < b.max * 0.5;
      if (b.ram) { b.x += b.ram * dt; b.tread += b.ram * dt; if (b.x < A.ax0 + 10) { b.x = A.ax0 + 10; b.ram = 260; A.F.shake(8, 0.3); A.snd.boom(0.6); } if (b.ram > 0 && b.x > A.ax1 - 130) { b.ram = 0; b.x = A.ax1 - 130; } return; }
      b.x += b.dir * 34 * dt; b.tread += b.dir * 34 * dt; if (b.x < A.ax0 + 160 || b.x > A.ax1 - 120) b.dir *= -1;
      b.turA = lerp(b.turA, aim(b, A, 30, 10), dt * 2.5);
      if ((b.cd -= dt) <= 0) { b.cd = rage ? 1.6 : 2.3; const p = A.tgt(); const n = rage ? 3 : 1; for (let i = 0; i < n; i++) A.lob(b.x + 24, b.y + 6, p.cx + (i - (n - 1) / 2) * 70, A.gy, 1.05, { r: 7, c: '#ffb13d', k: 'shell', boom: 46 }); A.snd.boom(0.3); A.F.smoke(b.x + 18, b.y + 4, 'rgba(220,220,220,.6)', 6, 40, 8); b.kick = 1; }
      if ((b.mg -= dt) <= 0) { b.mg = rage ? 2 : 3; b.burst = rage ? 7 : 5; b.bt = 0; }
      if (b.burst > 0 && (b.bt -= dt) <= 0) { b.bt = 0.11; b.burst--; A.shot(b.x + 30 + Math.cos(b.turA) * 40, b.y + 10 + Math.sin(b.turA) * 40, b.turA + rand(-0.05, 0.05), 230, { c: '#ffe08a' }); A.snd.shot(0.6); }
      if (rage && !b.ramT) b.ramT = 6; if (rage && (b.ramT -= dt) <= 0) { b.ramT = 7; b.ram = -330; A.snd.dash(); }
      b.kick = Math.max(0, (b.kick || 0) - dt * 4);
    },
    draw(g, b, t) {
      const x = b.x, y = b.y;
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + b.w / 2, y + b.h, b.w / 2 + 6, 6, 0, 0, TAU); g.fill();
      // xích
      g.fillStyle = '#2a2a2a'; rr(g, x, y + 34, b.w, 22, 11); g.fill();
      for (let i = 0; i < 6; i++) { g.fillStyle = '#555'; g.beginPath(); g.arc(x + 12 + i * 16, y + 45, 7, 0, TAU); g.fill(); g.fillStyle = '#333'; g.save(); g.translate(x + 12 + i * 16, y + 45); g.rotate(b.tread / 7); g.fillRect(-1.5, -6, 3, 12); g.restore(); }
      // thân
      g.fillStyle = '#4c6b34'; g.beginPath(); g.moveTo(x + 4, y + 36); g.lineTo(x + 14, y + 18); g.lineTo(x + b.w - 6, y + 18); g.lineTo(x + b.w, y + 36); g.fill();
      g.fillStyle = '#6a8f45'; g.fillRect(x + 16, y + 20, b.w - 26, 5);
      g.fillStyle = '#3a5228'; for (let i = 0; i < 4; i++) g.fillRect(x + 20 + i * 20, y + 28, 10, 3);
      // tháp pháo + nòng
      g.save(); g.translate(x + 30, y + 14); g.rotate(b.turA); g.fillStyle = '#3a5228'; g.fillRect(8 - (b.kick || 0) * 6, -4, 44, 8); g.fillStyle = '#222'; g.fillRect(48 - (b.kick || 0) * 6, -5, 6, 10); g.restore();
      g.fillStyle = '#557a3a'; g.beginPath(); g.ellipse(x + 34, y + 16, 24, 12, 0, Math.PI, 0); g.fill(); g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(x + 50, y + 10, 3, 0, TAU); g.fill();
      g.fillStyle = '#ffde59'; g.font = '900 9px system-ui'; g.fillText('★', x + 60, y + 31);
    }
  },
  { // 1 – trực thăng
    n: 'Trực Thăng Bọ Cạp', e: 'Scorpion Gunship', hp: 190, w: 124, h: 48, fly: true,
    init(b, A) { b.x = A.ax1 - 150; b.y = 50; b.tx = b.x; b.cd = 1.2; b.mode = 0; b.mt = 4; b.rot = 0; },
    update(b, dt, A) {
      const p = A.tgt(), rage = b.hp < b.max * 0.45; b.rot += dt * 30;
      b.mt -= dt; if (b.mt <= 0) { b.mode = (b.mode + 1) % 3; b.mt = b.mode === 1 ? 3.2 : 4; b.cd = 0.4; if (b.mode === 1) { b.tx = b.x < (A.ax0 + A.ax1) / 2 ? A.ax1 - b.w - 10 : A.ax0 + 10; } }
      if (b.mode === 0) { b.tx = clamp(p.cx - b.w / 2 + Math.sin(A.t * 0.8) * 120, A.ax0, A.ax1 - b.w); b.ty = 46 + Math.sin(A.t * 2) * 12; if ((b.cd -= dt) <= 0) { b.cd = rage ? 0.55 : 0.8; fan(A, b.x + b.w / 2, b.y + b.h, aim(b, A, b.w / 2, b.h), rage ? 5 : 3, 0.6, 200, { c: '#ffe08a' }); A.snd.shot(0.5); } }
      else if (b.mode === 1) { b.ty = 30; if ((b.cd -= dt) <= 0) { b.cd = rage ? 0.22 : 0.32; A.shot(b.x + b.w / 2, b.y + b.h, Math.PI / 2, 60, { r: 7, c: '#888', k: 'bomb', g: 500, boom: 40 }); } }
      else { b.ty = 70; if ((b.cd -= dt) <= 0) { b.cd = rage ? 0.9 : 1.3; for (const s of [-1, 1]) A.shot(b.x + b.w / 2 + s * 30, b.y + b.h - 6, s < 0 ? Math.PI : 0, 90, { r: 6, c: '#ff6a3d', k: 'rocket', home: 1.6, life: 4, boom: 34 }); A.snd.dash(); } }
      b.x = lerp(b.x, b.tx, 1 - Math.exp(-dt * (b.mode === 1 ? 0.9 : 1.6))); b.y = lerp(b.y, b.ty, 1 - Math.exp(-dt * 2));
      if (Math.random() < dt * 8) A.F.add({ x: b.x + b.w * 0.2, y: b.y + b.h * 0.6, vx: rand(-20, 20), vy: 20, kind: 'smoke', c: 'rgba(80,80,90,.35)', r: 5, life: 0.6 });
    },
    draw(g, b) {
      const x = b.x, y = b.y, tilt = clamp((b.tx - b.x) * 0.002, -0.2, 0.2);
      g.save(); g.translate(x + b.w / 2, y + b.h / 2); g.rotate(tilt);
      g.fillStyle = '#3d4a2e'; g.fillRect(-b.w / 2 + 2, -4, 40, 8); g.fillStyle = '#2b3420'; g.fillRect(-b.w / 2, -14, 8, 22);
      g.fillStyle = '#56663d'; g.beginPath(); g.ellipse(14, 2, 46, 20, 0, 0, TAU); g.fill();
      g.fillStyle = '#7fd6ff'; g.beginPath(); g.ellipse(38, -2, 18, 11, 0.2, -1.4, 1.4); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(40, -8, 6, 3);
      g.fillStyle = '#2b3420'; g.fillRect(-6, 18, 46, 4); g.fillRect(0, 12, 3, 8); g.fillRect(30, 12, 3, 8);
      g.fillStyle = '#444'; g.fillRect(-24, 10, 24, 8); g.fillRect(28, 10, 24, 8); g.fillStyle = '#ff6a3d'; g.fillRect(-24, 12, 4, 4); g.fillRect(48, 12, 4, 4);
      g.fillStyle = '#222'; g.fillRect(10, -22, 6, 6);
      g.strokeStyle = 'rgba(30,30,30,.7)'; g.lineWidth = 4; const r = Math.cos(b.rot) * 70; g.beginPath(); g.moveTo(13 - r, -22); g.lineTo(13 + r, -22); g.stroke();
      g.strokeStyle = 'rgba(30,30,30,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-b.w / 2 + 4, -4 - Math.sin(b.rot * 1.3) * 12); g.lineTo(-b.w / 2 + 4, -4 + Math.sin(b.rot * 1.3) * 12); g.stroke();
      g.restore();
    }
  },
  { // 2 – nhện thép
    n: 'Nhện Thép Băng Giá', e: 'Frost Spider Mech', hp: 230, w: 84, h: 54,
    init(b, A) { b.x = A.ax1 - 140; b.y = A.gy - b.h - 20; b.vy = 0; b.cd = 1.5; b.jt = 2.5; b.on = true; b.step = 0; },
    update(b, dt, A) {
      const rage = b.hp < b.max * 0.5, floor = A.gy - b.h - 20;
      if (!b.on) { b.vy += 900 * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.x = clamp(b.x, A.ax0, A.ax1 - b.w); if (b.y >= floor) { b.y = floor; b.on = true; A.F.shake(9, 0.3); A.snd.boom(0.8); for (const s of [-1, 1]) A.shot(b.x + b.w / 2 + s * 40, A.gy - 8, s < 0 ? Math.PI : 0, 210, { r: 8, c: '#9fe6ff', k: 'wave', g: 0, ground: 1 }); A.F.burst(b.x + b.w / 2, A.gy, ['#fff', '#cdeeff'], 20, 200, { g: 300 }); } return; }
      b.step += dt;
      if ((b.jt -= dt) <= 0) { b.jt = rage ? 2.2 : 3.2; const p = A.tgt(); const tx = clamp(p.cx - b.w / 2 + rand(-60, 60), A.ax0, A.ax1 - b.w); b.vx = (tx - b.x) / 1.0; b.vy = -460; b.on = false; A.snd.jump(); return; }
      if ((b.cd -= dt) <= 0) { b.cd = rage ? 1.1 : 1.6; if (Math.random() < 0.5) ring(A, b.x + b.w / 2, b.y + 20, rage ? 14 : 10, 150, A.t, { c: '#9fe6ff' }); else fan(A, b.x + b.w / 2, b.y + 24, aim(b, A, b.w / 2, 24), 5, 0.5, 220, { c: '#cdeeff' }); A.snd.shot(0.4); }
    },
    draw(g, b, t) {
      const x = b.x + b.w / 2, y = b.y + 24, lift = b.on ? Math.sin(b.step * 6) * 2 : -6;
      g.strokeStyle = '#3c4a5c'; g.lineWidth = 6; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const s = i < 2 ? -1 : 1, k = i % 2 ? 1 : 0.55, kx = x + s * 34 * k + s * 14, fy = b.on ? b.y + b.h + 20 : b.y + b.h + 6; g.beginPath(); g.moveTo(x + s * 14, y); g.lineTo(kx, y - 22 + lift * (i % 2 ? 1 : -1)); g.lineTo(kx + s * 12, fy); g.stroke(); }
      g.lineCap = 'butt';
      g.fillStyle = '#5b6f88'; g.beginPath(); g.ellipse(x, y, 42, 24, 0, 0, TAU); g.fill();
      g.fillStyle = '#7f93ad'; g.beginPath(); g.ellipse(x, y - 8, 32, 12, 0, 0, TAU); g.fill();
      g.fillStyle = '#e8f6ff'; for (let i = -2; i <= 2; i++) { g.fillRect(x + i * 9 - 3, y - 26 - Math.abs(i) * -2, 6, 5); }
      glow(g, x, y + 4, 26, 'rgba(159,230,255,.6)'); g.fillStyle = '#9fe6ff'; g.beginPath(); g.arc(x, y + 4, 8, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 2, y + 2, 3, 0, TAU); g.fill();
    }
  },
  { // 3 – pháo đài
    n: 'Pháo Đài Thép', e: 'Steel Bastion', hp: 260, w: 40, h: 50, wall: true,
    init(b, A) { b.wx = A.ax1 - 110; b.x = b.wx + 10; b.y = A.gy - 150; b.open = 0; b.ot = 3; b.armor = true; b.tur = [{ y: A.gy - 250, cd: 1 }, { y: A.gy - 80, cd: 1.6 }]; b.cd = 2; },
    update(b, dt, A) {
      const rage = b.hp < b.max * 0.5;
      b.ot -= dt; if (b.ot <= 0) { b.armor = !b.armor; b.ot = b.armor ? (rage ? 2.5 : 3.2) : 2.6; if (!b.armor) A.snd.power(); else A.snd.click(); }
      b.open = lerp(b.open, b.armor ? 0 : 1, 1 - Math.exp(-dt * 8));
      for (const T of b.tur) { T.a = Math.atan2(A.tgt().cy - T.y, A.tgt().cx - b.wx); if ((T.cd -= dt) <= 0) { T.cd = rage ? 1.1 : 1.6; fan(A, b.wx - 6, T.y, T.a, 3, 0.3, 200, { c: '#ffd36a' }); A.snd.shot(0.5); } }
      if ((b.cd -= dt) <= 0) { b.cd = rage ? 3 : 4.2; const low = Math.random() < 0.5; A.hazard({ x: A.ax0, y: low ? A.gy - 18 : A.gy - 60, w: b.wx - A.ax0, h: low ? 16 : 18, warn: 1, t: 0.6, k: 'beam' }); }
      if (!b.armor && Math.random() < dt * 2) A.shot(b.x + 10, b.y + 25, Math.PI + rand(-0.6, 0.6), 160, { c: '#ff5a7a' });
    },
    draw(g, b, t) {
      const x = b.wx, gy = b.y + 150;
      g.fillStyle = '#3b3f4c'; g.fillRect(x, gy - 320, 130, 320); g.fillStyle = '#4d5363'; for (let i = 0; i < 12; i++) g.fillRect(x + 6, gy - 316 + i * 27, 118, 2);
      g.fillStyle = '#2b2e38'; g.fillRect(x - 6, gy - 320, 12, 320);
      for (const T of b.tur) { g.fillStyle = '#5b6170'; g.beginPath(); g.arc(x, T.y, 14, 0, TAU); g.fill(); g.save(); g.translate(x, T.y); g.rotate(T.a || Math.PI); g.fillStyle = '#222'; g.fillRect(4, -4, 20, 8); g.restore(); g.fillStyle = '#ffd36a'; g.beginPath(); g.arc(x, T.y, 4, 0, TAU); g.fill(); }
      // lõi
      const o = b.open;
      glow(g, b.x + 20, b.y + 25, 30 + o * 30, `rgba(255,90,122,${0.2 + o * 0.6})`);
      g.fillStyle = '#ff5a7a'; g.beginPath(); g.arc(b.x + 20, b.y + 25, 16, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x + 15, b.y + 20, 5, 0, TAU); g.fill();
      g.fillStyle = '#6b7182'; g.fillRect(b.x - 6, b.y - 4 - o * 26, 52, 30); g.fillRect(b.x - 6, b.y + 28 + o * 26, 52, 30);
      g.fillStyle = '#ffde59'; for (let i = 0; i < 5; i++) { g.fillRect(b.x - 4 + i * 10, b.y + 22 - o * 26, 6, 3); g.fillRect(b.x - 4 + i * 10, b.y + 30 + o * 26, 6, 3); }
    }
  },
  { // 4 – sâu khoan
    n: 'Sâu Khoan Lòng Đất', e: 'Burrow Drill Worm', hp: 260, w: 54, h: 54,
    init(b, A) { b.x = A.ax1 - 120; b.y = A.gy + 80; b.st = 'under'; b.t0 = 1.5; b.armor = true; b.trail = []; },
    update(b, dt, A) {
      const rage = b.hp < b.max * 0.5;
      if (b.st === 'under') { b.armor = true; b.t0 -= dt; if (b.t0 <= 0) { const p = A.tgt(); b.ex = clamp(p.cx, A.ax0 + 40, A.ax1 - 40); b.st = 'warn'; b.t0 = rage ? 0.7 : 1; } }
      else if (b.st === 'warn') { b.t0 -= dt; if (Math.random() < 0.6) A.F.add({ x: b.ex + rand(-26, 26), y: A.gy, vx: rand(-40, 40), vy: rand(-160, -60), g: 500, c: '#8a6a4a', kind: 'sq', r: 2.5, life: 0.5 }); if (b.t0 <= 0) { b.st = 'arc'; b.armor = false; b.x = b.ex - b.w / 2; b.y = A.gy; const dir = b.ex < (A.ax0 + A.ax1) / 2 ? 1 : -1; b.vx = dir * rand(150, 230); b.vy = -560; A.F.shake(8, 0.3); A.snd.boom(0.7); ring(A, b.ex, A.gy - 6, rage ? 9 : 6, 150, Math.PI, { c: '#d8b27a', r: 6, k: 'rock', g: 380 }); } }
      else if (b.st === 'arc') { b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.vy > 0 && Math.random() < dt * (rage ? 5 : 3)) A.shot(b.x + b.w / 2, b.y + b.h / 2, aim(b, A, b.w / 2, b.h / 2), 200, { c: '#ffb13d' }); if (b.y > A.gy + 10 && b.vy > 0) { b.st = 'under'; b.t0 = rage ? 0.6 : 1.1; A.F.burst(b.x + b.w / 2, A.gy, ['#8a6a4a', '#5a4630'], 18, 220, { g: 500, kind: 'sq' }); A.snd.boom(0.5); } }
      b.trail.unshift([b.x + b.w / 2, b.y + b.h / 2]); if (b.trail.length > 40) b.trail.pop();
    },
    draw(g, b, t) {
      if (b.st === 'warn') { g.fillStyle = 'rgba(255,80,60,.3)'; g.fillRect(b.ex - 30, b.y - 2, 60, 6); return; }
      if (b.st === 'under') return;
      for (let i = 39; i >= 4; i -= 4) { const p = b.trail[i]; if (!p) continue; g.fillStyle = i % 8 ? '#7b5a3a' : '#9a7650'; g.beginPath(); g.arc(p[0], p[1], 22 - i * 0.25, 0, TAU); g.fill(); }
      const a = Math.atan2(b.vy, b.vx), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      g.save(); g.translate(cx, cy); g.rotate(a);
      g.fillStyle = '#b08a5a'; g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill();
      g.fillStyle = '#c9ccd6'; g.beginPath(); g.moveTo(20, -20); g.lineTo(54, 0); g.lineTo(20, 20); g.fill();
      g.strokeStyle = '#8b8f9c'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const k = ((t * 6 + i / 4) % 1); g.beginPath(); g.moveTo(20 + k * 30, -20 + k * 20); g.lineTo(20 + k * 30, 20 - k * 20); g.stroke(); }
      g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(8, -10, 4, 0, TAU); g.arc(8, 10, 4, 0, TAU); g.fill();
      g.restore();
    }
  },
  { // 5 – chiến hạm bay
    n: 'Chiến Hạm Mây Đen', e: 'Storm Airship', hp: 300, w: 190, h: 66, fly: true,
    init(b, A) { b.x = (A.ax0 + A.ax1) / 2 - b.w / 2; b.y = 20; b.cd = 1; b.bd = 2; b.sp = 4; b.dir = 1; },
    update(b, dt, A) {
      const rage = b.hp < b.max * 0.5;
      b.x += b.dir * 40 * dt; if (b.x < A.ax0 - 20 || b.x + b.w > A.ax1 + 20) b.dir *= -1; b.y = 20 + Math.sin(A.t) * 8;
      if ((b.cd -= dt) <= 0) { b.cd = rage ? 0.5 : 0.75; for (const s of [-1, 1]) A.shot(b.x + b.w / 2 + s * 70, b.y + b.h, aim(b, A, b.w / 2 + s * 70, b.h) + rand(-0.1, 0.1), 190, { c: '#ffe08a' }); A.snd.shot(0.5); }
      if ((b.bd -= dt) <= 0) { b.bd = rage ? 2.6 : 3.4; const p = A.tgt(); A.hazard({ x: p.cx - 22, y: b.y + b.h, w: 44, h: A.gy - b.y - b.h, warn: 0.9, t: 0.5, k: 'beam' }); A.snd.power(); }
      if ((b.sp -= dt) <= 0) { b.sp = rage ? 4 : 6; A.spawn('drone', b.x + b.w / 2, b.y + b.h); }
    },
    draw(g, b, t) {
      const x = b.x, y = b.y;
      g.fillStyle = '#4b3f5c'; g.beginPath(); g.ellipse(x + b.w / 2, y + 22, b.w / 2, 24, 0, 0, TAU); g.fill();
      g.fillStyle = '#5d4f72'; g.beginPath(); g.ellipse(x + b.w / 2, y + 16, b.w / 2 - 10, 12, 0, 0, TAU); g.fill();
      g.fillStyle = '#2d2538'; rr(g, x + 40, y + 40, b.w - 80, 24, 6); g.fill();
      for (let i = 0; i < 5; i++) { g.fillStyle = Math.floor(t * 3 + i) % 2 ? '#ffde59' : '#a88b2a'; g.fillRect(x + 52 + i * 20, y + 48, 10, 6); }
      for (const s of [-1, 1]) { g.fillStyle = '#222'; g.fillRect(x + b.w / 2 + s * 70 - 5, y + 54, 10, 14); }
      g.fillStyle = '#333'; for (const s of [0, 1]) { const px = s ? x + b.w - 6 : x - 6; g.fillRect(px, y + 10, 12, 24); g.strokeStyle = 'rgba(200,200,220,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(px + 6, y + 22 - Math.sin(t * 40) * 14); g.lineTo(px + 6, y + 22 + Math.sin(t * 40) * 14); g.stroke(); }
      g.fillStyle = '#ff5a7a'; g.beginPath(); g.arc(x + b.w / 2, y + 30, 6, 0, TAU); g.fill();
    }
  },
  { // 6 – người máy titan
    n: 'Người Máy Titan', e: 'Titan Robot', hp: 340, w: 76, h: 130,
    init(b, A) { b.x = A.ax1 - 120; b.y = A.gy - b.h; b.cd = 2; b.act = 0; b.fist = null; b.eye = 0; },
    update(b, dt, A) {
      const rage = b.hp < b.max * 0.5, p = A.tgt();
      if (b.fist) { const f = b.fist; f.t += dt; if (f.t < 0.9) { f.x = lerp(f.x, p.cx, dt * 3); f.y = A.gy - 160; } else if (!f.down) { f.y += 900 * dt; if (f.y >= A.gy - 30) { f.y = A.gy - 30; f.down = true; A.F.shake(10, 0.35); A.snd.boom(0.9); A.hazard({ x: f.x - 34, y: A.gy - 30, w: 68, h: 30, warn: 0, t: 0.15, k: 'shock' }); for (const s of [-1, 1]) A.shot(f.x + s * 34, A.gy - 8, s < 0 ? Math.PI : 0, 230, { r: 8, c: '#ffb13d', k: 'wave', ground: 1 }); } } else if (f.t > 2) b.fist = null; return; }
      if ((b.cd -= dt) <= 0) {
        b.act = (b.act + 1) % 3; b.cd = rage ? 2.2 : 3;
        if (b.act === 0) b.fist = { x: p.cx, y: A.gy - 160, t: 0 };
        else if (b.act === 1) { const low = Math.random() < 0.5; A.hazard({ x: A.ax0, y: low ? A.gy - 18 : A.gy - 58, w: b.x - A.ax0, h: 16, warn: 0.9, t: 0.7, k: 'beam' }); b.eye = 1.6; }
        else { for (let i = 0; i < (rage ? 6 : 4); i++) A.shot(b.x + 10 + i * 10, b.y + 10, -Math.PI / 2 - 0.4 + i * 0.12, 160, { r: 6, c: '#ff6a3d', k: 'rocket', home: 1.4, life: 4.5, boom: 32 }); A.snd.dash(); }
      }
      b.eye = Math.max(0, b.eye - dt);
    },
    draw(g, b, t) {
      const x = b.x, y = b.y, br = Math.sin(t * 2) * 2;
      g.fillStyle = '#3c4250'; g.fillRect(x + 12, y + 90, 18, 40); g.fillRect(x + 46, y + 90, 18, 40); g.fillStyle = '#2b2f3a'; g.fillRect(x + 6, y + 122, 30, 8); g.fillRect(x + 40, y + 122, 30, 8);
      g.fillStyle = '#6b7385'; rr(g, x, y + 30 + br, b.w, 64, 10); g.fill(); g.fillStyle = '#8a93a8'; g.fillRect(x + 8, y + 38 + br, b.w - 16, 8);
      glow(g, x + b.w / 2, y + 66 + br, 18, 'rgba(127,214,255,.7)'); g.fillStyle = '#7fd6ff'; g.beginPath(); g.arc(x + b.w / 2, y + 66 + br, 8, 0, TAU); g.fill();
      g.fillStyle = '#545b6b'; for (const s of [-1, 1]) { g.fillRect(s < 0 ? x - 14 : x + b.w + 2, y + 34 + br, 12, 40); }
      g.fillStyle = '#4a505e'; g.fillRect(x + 4, y + 18 + br, 28, 14); g.fillStyle = '#ff6a3d'; for (let i = 0; i < 3; i++) g.fillRect(x + 7 + i * 9, y + 20 + br, 5, 5);
      g.fillStyle = '#7b8396'; rr(g, x + 18, y + br, 40, 32, 8); g.fill();
      g.fillStyle = b.eye > 0 ? '#ff2a4a' : '#ffde59'; g.fillRect(x + 22, y + 12 + br, 32, 7); if (b.eye > 0) glow(g, x + 22, y + 15, 30, 'rgba(255,42,74,.7)');
      if (b.fist) { const f = b.fist; if (!f.down) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(f.x, b.y + b.h, 34 * (0.4 + Math.min(1, f.t) * 0.6), 7, 0, 0, TAU); g.fill(); } g.fillStyle = '#6b7385'; rr(g, f.x - 30, f.y - 26, 60, 56, 10); g.fill(); g.fillStyle = '#8a93a8'; for (let i = 0; i < 4; i++) g.fillRect(f.x - 26 + i * 14, f.y + 18, 10, 10); }
    }
  },
  { // 7 – lõi ý thức
    n: 'Lõi Ý Thức', e: 'Overmind Core', hp: 420, w: 96, h: 96, fly: true,
    init(b, A) { b.x = (A.ax0 + A.ax1) / 2 - 48; b.y = 40; b.cd = 1; b.sp = 0; b.tc = 3; b.pt = 0; },
    update(b, dt, A) {
      const ph = b.hp > b.max * 0.66 ? 0 : b.hp > b.max * 0.33 ? 1 : 2, cx = b.x + 48, cy = b.y + 48;
      b.x = (A.ax0 + A.ax1) / 2 - 48 + Math.sin(A.t * 0.7) * (60 + ph * 40); b.y = 40 + Math.sin(A.t * 1.3) * 18;
      b.sp += dt * (1 + ph * 0.6);
      if ((b.cd -= dt) <= 0) { b.cd = [0.28, 0.2, 0.16][ph]; const n = ph + 2; for (let i = 0; i < n; i++) A.shot(cx, cy, b.sp * 2 + (i / n) * TAU, 120 + ph * 20, { c: ['#c77dff', '#ff5ad8', '#7fd6ff'][ph] }); }
      if ((b.tc -= dt) <= 0) { b.tc = [3.4, 2.6, 2][ph]; const p = A.tgt(); for (let k = 0; k < ph + 1; k++) A.hazard({ x: p.cx - 18 + (k ? rand(-180, 180) : 0), y: A.gy - 150, w: 36, h: 150, warn: 0.9, t: 0.6, k: 'pillar' }); }
      if (ph >= 1 && (b.pt -= dt) <= 0) { b.pt = ph === 2 ? 3 : 5; fan(A, cx, cy, aim(b, A, 48, 48), 7, 1.2, 230, { c: '#fff', r: 5 }); A.snd.power(); }
    },
    draw(g, b, t) {
      const cx = b.x + 48, cy = b.y + 48, k = b.hp / b.max;
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.4; g.strokeStyle = '#5a2a6a'; g.lineWidth = 7 - i % 2 * 2; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a) * 70, cy + Math.sin(a) * 70 + Math.sin(t * 3 + i) * 14, cx + Math.cos(a + 0.4) * 96, cy + Math.sin(a + 0.4) * 96); g.stroke(); }
      glow(g, cx, cy, 90, 'rgba(199,125,255,.45)');
      g.fillStyle = '#7a3a8c'; g.beginPath(); g.arc(cx, cy, 44, 0, TAU); g.fill();
      g.fillStyle = '#b25fc9'; g.beginPath(); g.arc(cx - 6, cy - 6, 34, 0, TAU); g.fill();
      g.strokeStyle = '#d98ae8'; g.lineWidth = 2.5; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(cx + Math.cos(i * 1.3) * 12, cy + Math.sin(i * 1.7) * 12, 12, i, i + 2.4); g.stroke(); }
      const ex = cx + Math.cos(t) * 6, ey = cy + 6;
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, 16, 12, 0, 0, TAU); g.fill();
      g.fillStyle = k > 0.33 ? '#ff2a4a' : '#ffde59'; g.beginPath(); g.arc(ex + 2, ey, 7, 0, TAU); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(ex + 2, ey, 3, 0, TAU); g.fill();
    }
  }
];
