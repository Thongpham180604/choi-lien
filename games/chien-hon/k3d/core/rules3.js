// Chiến Hồn – luật đánh của bản 3D gắn vào MỌI trận của game chính (logic.js Battle), bật/tắt từng luật.
// Không DOM, không Three.js. Dùng lại đúng mã của sàn 3D (arena.js) nhưng KHÔNG xoay trục: game chính có bệ, mối nguy, tường,
// nhiều võ sĩ cùng lúc → trục đấu luôn là đường x của bản 2D; lách ngang xong thì võ sĩ trượt nhanh về lại đường đấu (z → 0).
//   st   – thanh thể lực (đánh/né/đỡ tốn lực, cạn thì HỤT HƠI)
//   side – lách ngang (đòn thẳng/đạn thẳng trượt người đã lách, đòn quét vẫn trúng)
//   par  – cửa sổ gạt đòn (đỡ đúng lúc 0,16 s) – tắt thì đỡ thường không bao giờ thành gạt
//   face – luôn nhìn đối thủ: bấm lùi là lùi bước chứ không quay lưng (chỉ người chơi)
import { Arena, ST } from './arena.js';
import { SKILL } from '../../data.js';

export { ST };
const A = Arena.prototype;
const RET = 9; // tốc độ trượt về đường đấu sau khi lách (1/s, hàm mũ: nửa đường ≈ 0,08 s)
export const RULES0 = { st: true, side: true, par: true, face: true };

// Mặc định theo chế độ (khi người chơi để "Tự động"): đám đông / phiêu lưu không tính thể lực (đánh đông mà hụt hơi thì bực),
// online luôn tắt thể lực + lách (hai máy phải chạy cùng luật; máy khách không biết cài đặt của máy chủ)
export function rulesFor(kind, opt = {}, r3d = true) {
  const crowd = kind === 'squad' || kind === 'surv' || kind === 'adv', net = kind === 'net', sandbox = kind === 'lab' || kind === 'tut';
  const pick = (v, auto) => (v === 0 || v === false ? false : v === 1 || v === true ? true : auto);
  return {
    st: !net && pick(opt.st3, r3d && !crowd && !sandbox),
    side: !net && pick(opt.side3, r3d),
    par: pick(opt.par3, true),
    face: pick(opt.face3, r3d)
  };
}

function initF(f) { if (f._r3) return; f._r3 = 1; f.z = f.z || 0; f.side = 0; f.sideCd = 0; f.sideBuf = 0; f.sideD = 1; f.in.side = 0; f.xoff = f.xoff || 0; f.st3 = ST.max; f.stWait = 0; f.tired = false; f._mv3 = null; f._st3 = f.st; f._blk3 = f.blkN || 0; f._par3 = f.parries || 0; f._jmp3 = f.steps || 0; f.tiredN = 0; }

// gắn luật vào một trận đã tạo (gọi ngay sau new Battle, trước hoặc sau khi thêm võ sĩ đều được)
export function install3(b, R) {
  R = { ...RULES0, ...R }; b.r3 = R; if (b._r3) return b; b._r3 = 1;
  const add0 = b.add.bind(b); b.add = (f) => { const r = add0(f); applyF(b, f); return r; }; for (const f of b.f) applyF(b, f);
  if (R.side) { b.zGate = A.zGate; b.zProj = A.zProj; b.zHit = A.zHit; b.evade = A.evade; b.sideStep = A.sideStep; b.aiSide = A.aiSide; b.freeSide = A.freeSide; }
  b.world = (x, z, o) => { o.x = x; o.z = z; return o; }; // trục cố định
  if (R.st || R.side) { b.spend = A.spend; b.refund = A.refund; b.stamina = A.stamina; b.pre = R.st ? A.pre : preSide; }
  const step0 = b.step.bind(b);
  b.step = function (dt) {
    const frozen = this.hitstop > 0, d = this.slow > 0 ? dt * 0.3 : dt;
    if (!frozen && R.side) { for (const f of this.f) { initF(f); if (f.ctrl === 'ai' && !f.dead) this.aiSide(f, d); this.sideStep(f, d); } for (const p of this.p) { if (p.anchor) p.z = (p.owner && p.owner.z) || 0; else if (p.vz) p.z = (p.z || 0) + p.vz * d; } }
    step0(dt);
    if (R.side) { for (const p of this.p) if (p.z === undefined) p.z = (p.owner && p.owner.z) || 0;
      for (const f of this.f) { const S = f.skillId && (f.st === 'chan' || f.st === 'cast') ? SKILL[f.skillId] : null;
        if (S && (S.t === 'omni' || S.t === 'blink' || S.t === 'swap')) { const T = this.nearestEnemy(f); if (T) f.z += ((T.z || 0) - f.z) * Math.min(1, dt * 30); } // chiêu áp sát bám theo chiều sâu mục tiêu
        else if (!f.side && f.z) { f.z *= Math.exp(-(frozen ? 0 : d) * RET); if (Math.abs(f.z) < 0.4) f.z = 0; } } }
    if (!frozen && R.st) for (const f of this.f) { initF(f); this.stamina(f, d); }
    else if (!frozen && R.side) for (const f of this.f) { initF(f); if (f.stWait > 0) f.stWait -= d; } // chỉ lách: hoàn lực khi lách trúng nhịp vẫn chạy (không trừ)
  };
  return b;
}
function applyF(b, f) { const R = b.r3; initF(f); if (!R.par) f.pw = false; else if (f.pw === false && f._pw3) delete f.pw; if (!R.par) f._pw3 = 1; if (R.face && (f.ctrl === 'human' || f.ctrl === 'p1' || f.ctrl === 'p2')) f.keepFace = true; if (!R.st) { f.st3 = ST.max; f.tired = false; } }
// chỉ bật lách (không thể lực): không chặn đòn, chỉ đọc nút lách
function preSide() {}

// đổi luật giữa trận (Cài đặt trong lúc tạm dừng): bật/tắt từng phần, giữ trạng thái hợp lệ
export function update3(b, R) { if (!b._r3) return install3(b, R); const old = b.r3; b.r3 = { ...old, ...R };
  if (!b.r3.st) for (const f of b.f) { if (f.tired) { f.tired = false; f.defMul /= ST.dmgTired; } f.st3 = ST.max; }
  for (const f of b.f) applyF(b, f); return b; }

// AI đấu AI trên một bản đồ thật của game chính với luật 3D – cho kiểm thử cân bằng
export function simulateR3(Battle, fighter, rng, o) {
  const b = install3(new Battle({ map: o.map || 'temple', rand: rng(o.seed || 1) }), o.rules || {});
  b.add(fighter({ id: 'A', team: 0, x: -220, face: 1, w: o.wa, s: o.sa || [], lv: o.la || 5, ctrl: 'ai' })); b.add(fighter({ id: 'B', team: 1, x: 220, face: -1, w: o.wb, s: o.sb || [], lv: o.lb || 5, ctrl: 'ai' }));
  for (const e of o.extra || []) b.add(fighter({ ctrl: 'ai', ...e }));
  const lim = o.limit || 120; let t = 0, h = 0;
  while (!b.over && t < lim) { b.step(1 / 120); t += 1 / 120; if (o.each) o.each(b); b.ev.length = 0;
    for (const f of b.f) { if (!Number.isFinite(f.x + f.y + (f.z || 0) + f.hp + f.vx)) throw new Error('NaN ' + f.st); h = (Math.imul(h, 31) + Math.round(f.x * 64) + Math.round((f.z || 0) * 64) * 7 + Math.round(f.hp)) | 0; } }
  return { winner: b.winner, t, b, hash: h };
}
