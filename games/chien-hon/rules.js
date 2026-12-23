// Chiến Hồn – luật trận & cấu trúc chế độ (không dùng DOM: chạy được trong node để giả lập/kiểm thử).
// Dùng cho: Chiến dịch (luật trận, mục tiêu sao, trùm gọi viện binh), Thử thách ngày/tuần, Tháp Trùm (chuỗi trùm kiểu roguelike),
// Sinh tồn (biến thể đợt + mốc chọn phúc lành), Một chọi đội (đội hình có đội trưởng).
// Nối với main.js: setup(G, env) sau khi tạo trận · pre(G, dt) trước b.step (true = tạm dừng, đang chọn phúc lành) · event(G, e) · judge(G) lúc hết trận · hud(ctx, G, …)
import { fighter } from './logic.js';
import { CAMPAIGN, BEASTS, WEAPON, SKILL, REGIONS, MAP } from './data.js';

const Hub = typeof window !== 'undefined' ? window.Hub : null;
const T = (vi, en) => (Hub && Hub.t ? Hub.t(vi, en) : vi);
const L2 = (a) => (Array.isArray(a) ? T(a[0], a[1]) : a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- luật trận ----------
// ic: ký hiệu nét mảnh (modeui.js vẽ) · t: tên · d(v): mô tả theo giá trị
export const RULES = {
  wound: { ic: 'wound', t: ['Mang thương', 'Wounded'], d: (v) => [`Bạn vào trận với ${Math.round(v * 100)}% máu`, `You start at ${Math.round(v * 100)}% health`] },
  seal: { ic: 'seal', t: ['Phong ấn chiêu', 'Sealed skills'], d: (v) => v === 2 ? ['Cả hai bên không được dùng tuyệt chiêu', 'Neither side may use skills'] : ['Tuyệt chiêu của bạn bị phong ấn – chỉ còn võ công', 'Your skills are sealed – martial arts only'] },
  narrow: { ic: 'narrow', t: ['Sàn hẹp', 'Narrow ground'], d: () => ['Đấu trường thu hẹp, khó giữ khoảng cách', 'A cramped arena – spacing is hard'] },
  hz: { ic: 'hz', t: ['Thời tiết', 'Weather'], d: (v) => ({ wind: ['Gió giật đẩy cả hai võ sĩ', 'Gusts shove both fighters'], storm: ['Sét đánh xuống ngẫu nhiên – thấy vạch thì tránh', 'Lightning strikes at random – leave the marked spot'], lava: ['Dung nham phun ngẫu nhiên', 'Lava erupts at random'], ice: ['Băng trơn: phanh chậm', 'Slick ice: slow to stop'] }[v] || ['', '']) },
  noki: { ic: 'noki', t: ['Hàn khí', 'Cold ki'], d: () => ['Khí không tự hồi – mỗi đòn trúng +5 khí', 'Ki does not regenerate – each hit you land gives +5 ki'] },
  regen: { ic: 'regen', t: ['Tự hồi phục', 'Regeneration'], d: () => ['Đối thủ hồi máu khi không bị đánh 2 giây – đừng cho hắn thở', 'The foe heals after 2 s without being hit – keep the pressure on'] },
  duel: { ic: 'duel', t: ['Nhất kích', 'One cut'], d: (v) => [`Cả hai chỉ còn ${Math.round(v * 100)}% máu – một sai lầm là thua`, `Both start at ${Math.round(v * 100)}% health – one mistake decides it`] },
  aura: { ic: 'aura', t: ['Hào quang', 'Aura'], d: (v) => [`Đối thủ khai hào quang ${v} giây đầu trận (+40% sát thương)`, `The foe opens with a ${v} s aura (+40% damage)`] },
  mirror: { ic: 'mirror', t: ['Gương soi', 'Mirror'], d: () => ['Đối thủ dùng đúng vũ khí và chiêu của bạn', 'The foe uses your exact weapon and skills'] },
  time: { ic: 'time', t: ['Giới hạn giờ', 'Time limit'], d: (v) => [`${v} giây – hết giờ, ai còn nhiều máu (theo %) hơn thắng`, `${v} s – at time-out, the higher health % wins`] },
  pair: { ic: 'pair', t: ['Hai đánh một', 'Two on one'], d: () => ['Hai đối thủ cùng lúc – hạ cả hai', 'Two foes at once – beat both'] },
  tag: { ic: 'tag', t: ['Xa luân chiến', 'Gauntlet'], d: (v) => [`Hạ một người, người tiếp theo vào ngay (${(v || []).length + 1} người). Mỗi lượt hồi 15% máu`, `Beat one and the next steps in (${(v || []).length + 1} foes). +15% health between them`] },
  ally: { ic: 'ally', t: ['Kề vai', 'Side by side'], d: () => ['Một đồng đội chiến đấu cùng bạn', 'An ally fights beside you'] },
  summon: { ic: 'summon', t: ['Gọi viện binh', 'Reinforcements'], d: (v) => [`Khi trùm còn ${Math.round(v.at * 100)}% máu, viện binh xông vào`, `At ${Math.round(v.at * 100)}% health the boss calls for help`] },
  allyAt: { ic: 'ally', t: ['Hồi cuối', 'Last stand'], d: (v) => [`Khi trùm còn ${Math.round(v.at * 100)}% máu, một đồng minh xuất hiện`, `At ${Math.round(v.at * 100)}% boss health an ally appears`] }
};
export function ruleList(R) { const out = []; if (!R) return out; for (const k in R) if (RULES[k] && R[k] != null && R[k] !== 0) out.push({ id: k, v: R[k], ic: RULES[k].ic, t: L2(RULES[k].t), d: L2(RULES[k].d(R[k])) }); return out; }

// ---------- mục tiêu sao ----------
const OBJ = {
  hp: (n) => [`Thắng còn ≥ ${n}% máu`, `Win with ≥ ${n}% health`], time: (n) => [`Thắng trong ${n} giây`, `Win within ${n} seconds`],
  parry: (n) => [`Đỡ hoàn hảo ${n} lần`, `Perfect-parry ${n}×`], pdodge: (n) => [`Né hoàn hảo ${n} lần`, `Perfect-dodge ${n}×`],
  combo: (n) => [`Combo ${n} đòn`, `Land a ${n}-hit combo`], counter: (n) => [`Phản đòn ${n} lần (đánh lúc đối thủ vừa vung)`, `Counter-hit ${n}× (hit them mid-windup)`],
  punish: (n) => [`Trừng phạt đòn hụt ${n} lần`, `Whiff-punish ${n}×`], throw: (n) => [`Vật ngã ${n} lần`, `Land ${n} throw${n > 1 ? 's' : ''}`],
  feint: (n) => [`Nhử đòn ${n} lần (gồng đòn nặng rồi bấm đỡ)`, `Feint ${n}× (start a heavy, cancel with block)`], clash: (n) => [`Va kiếm ${n} lần`, `Clash blades ${n}×`],
  fin: (n) => [`Đòn kết đánh-đánh-đá ${n} lần`, `Land the attack-attack-kick finisher ${n}×`], kick: (n) => [`Đá trúng ${n} lần`, `Land ${n} kicks`],
  skill: (n) => [`Dùng tuyệt chiêu ${n} lần`, `Use skills ${n}×`], noskill: () => ['Không dùng tuyệt chiêu', 'Win without skills'],
  rage: () => ['Kích Nộ Hồn', 'Trigger Soul Rage'], ally: () => ['Đồng đội còn sống', 'Keep your ally alive']
};
export const objText = (o) => L2((OBJ[o[0]] || (() => ['?', '?']))(o[1]));
// tiến độ hiện tại của mục tiêu (cả trong trận – HUD) → { v, n, ok, live } · live: mục tiêu đạt được ngay trong trận (đếm), còn lại chỉ xét lúc thắng
export function objProg(o, G, win) {
  const p = G.p1, st = G.ms || {}, ev = st.ev || {}, k = o[0], n = o[1] || 1; if (!p) return { v: 0, n, ok: false };
  const cnt = { parry: p.parries || 0, pdodge: p.pdodges || 0, combo: p.maxCombo || 0, counter: p.counters || 0, punish: p.punishes || 0, throw: ev.throw || 0, feint: p.feints || 0, clash: p.clashes || 0, fin: ev.fin || 0, kick: ev.kick || 0, skill: p.casts || 0, rage: p.rages || 0 };
  if (k in cnt) { const v = Math.min(n, cnt[k]); return { v, n, ok: v >= n && win !== false, live: 1 }; }
  if (k === 'hp') { const v = Math.round(100 * Math.max(0, p.hp) / p.maxHp); return { v, n, ok: !!win && v >= n, pct: 1 }; }
  if (k === 'time') { const v = Math.round(st.t || 0); return { v, n, ok: !!win && v <= n, sec: 1 }; }
  if (k === 'noskill') { const v = p.casts || 0; return { v, n: 0, ok: !!win && v === 0, neg: 1 }; }
  if (k === 'ally') { const a = st.allyF; return { v: a && !a.dead ? 1 : 0, n: 1, ok: !!win && !!a && !a.dead }; }
  return { v: 0, n, ok: false };
}

// ---------- đối thủ ----------
// e: mục CAMPAIGN (name/en/w/s/lv/hp…) hoặc { beast, lv, hp, dmgMul, name:[vi,en] }
export function foeSpec(e, extra) {
  if (e.beast) return { beast: e.beast, lv: e.lv || 5, hp: e.hp || 1, dmgMul: e.dmgMul || 0.8, name: L2(e.name || [BEASTS[e.beast].vi, BEASTS[e.beast].en]), ...extra };
  return { w: e.w, s: e.s, lv: e.lv, hp: e.hp, sc: e.sc || 1, col: e.col, look: e.look, name: T(e.name, e.en || e.name), boss: !!e.boss, slv: Object.fromEntries(e.s.map((s) => [s, Math.min(5, 1 + Math.floor(e.lv / 3))])), dmgMul: (0.85 + e.lv * 0.035) * (e.dmgK || 1), ...extra };
}
// luật của một trận chiến dịch theo lối đi đã chọn (alt)
export function campFight(ch, fi, alt) { const C = CAMPAIGN[ch], e = C.fights[fi], A = e.alt && e.alt[alt || 0]; return { C, e, map: (A && A.map) || e.map || C.map, rule: { ...(e.rule || {}), ...((A && A.rule) || {}) }, obj: e.obj || [] }; }

// ---------- dựng trận ----------
// env: { mk(spec, team, x, face, ctrl) → fighter đã add vào b } · G: { b, p1, foe, kind, cfg }
function spawn(G, env, spec, team, x, face, ctrl) { const f = env && env.mk ? env.mk(spec, team, x, face, ctrl) : G.b.add(fighter({ ...spec, team, x, face, ctrl: ctrl || 'ai' })); return f; }
const say = (b, s, c, y) => b.emit({ k: 'text', s: s[0], en: s[1], x: 0, y: y || -300, c: c || '#e8dcc0', screen: 1 });
export function setup(G, R, env, o) {
  const b = G.b, p = G.p1, foe = G.foe, opt = o || {};
  const st = G.ms = { rule: R || {}, t: 0, ev: { throw: 0, fin: 0, kick: 0 }, reserve: [], tagN: 0, wait: 0, foes: foe ? [foe] : [], adds: [], obj: opt.obj || [], lastHit: {}, done: {} };
  R = st.rule; b.noEnd = true;
  if (R.narrow) { b.W = Math.min(b.W, R.narrow); for (const f of b.f) f.x = clamp(f.x, -b.W * 0.45, b.W * 0.45); }
  if (R.hz) b.hz = R.hz;
  if (R.wound) p.hp = Math.round(p.maxHp * R.wound);
  if (R.seal) { st.sealed = p.skills.slice(); p.skills = []; if (R.seal === 2 && foe) foe.skills = []; }
  if (R.noki) { p.enMul = 0; }
  if (R.pair) R.pair.forEach((e, i) => { const f = spawn(G, env, foeSpec(e), 1, clamp(foe ? foe.x + 130 * (i + 1) : 260, -b.W + 80, b.W - 80), -1); st.foes.push(f); if (R.seal === 2) f.skills = []; });
  if (R.tag) st.reserve = R.tag.slice();
  if (R.ally) { const a = spawn(G, env, { ...foeSpec(R.ally), boss: false }, 0, clamp(p.x - 120, -b.W + 80, b.W - 80), 1, 'ai'); st.allyF = a; }
  if (R.duel) { p.hp = Math.round(p.maxHp * R.duel); for (const f of st.foes) f.hp = Math.round(f.maxHp * R.duel); }
  if (R.aura) for (const f of st.foes) f.fx.aura = R.aura;
  if (R.regen) st.regen = R.regen;
  if (R.time) st.time = R.time;
  return st;
}
// trước b.step: luật theo thời gian, viện binh, xa luân chiến, hết giờ, điều kiện thắng/thua (trận noEnd)
export function pre(G, dt, env) {
  const st = G.ms; if (!st || !G.b) return false; if (st.pick) return true; // đang chọn phúc lành
  if (st.pickOnly) return false;
  if (G.phase !== 'fight') return false;
  const b = G.b, p = G.p1, R = st.rule; if (b.over) return false;
  st.t += dt;
  if (st.regen) for (const f of st.foes) if (!f.dead && b.t - (st.lastHit[f.id] || -9) > 2 && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * st.regen * dt);
  const boss = G.foe;
  // ngưỡng máu trùm cũng thường là lúc trùm đổi pha (chữ tên pha giữa màn) → viện binh / đồng minh vào trễ 2,4 giây cho khỏi chồng chữ
  if (R.summon && !st.done.summon && boss && !boss.dead && boss.hp <= boss.maxHp * R.summon.at) st.done.summon = b.t + 2.4;
  if (R.allyAt && !st.done.allyAt && boss && !boss.dead && boss.hp <= boss.maxHp * R.allyAt.at) st.done.allyAt = b.t + 2.4;
  if (st.done.summon > 1 && b.t >= st.done.summon) { st.done.summon = 1; say(b, R.summon.t, '#e8b8a0');
    R.summon.foes.forEach((e, i) => { const side = i % 2 ? 1 : -1, x = clamp(p.x + side * 420, -b.W + 70, b.W - 70); const f = spawn(G, env, foeSpec(e), 1, x, -side); f.add = 1; st.adds.push(f); b.emit({ k: 'poof', x: f.x, y: f.y - 70, c: '#e8dcc0' }); }); }
  if (st.done.allyAt > 1 && b.t >= st.done.allyAt && boss && !boss.dead) { st.done.allyAt = 1; say(b, R.allyAt.t, '#e8e2d0');
    const a = spawn(G, env, { ...foeSpec(R.allyAt.spec), boss: false }, 0, clamp(p.x - 90 * Math.sign(boss.x - p.x || 1), -b.W + 70, b.W - 70), Math.sign(boss.x - p.x) || 1, 'ai'); st.allyF = a; a.inv = 1; b.emit({ k: 'aura', x: a.x, y: a.y - 70, c: '#e8e2d0', f: a.id }); }
  // xa luân chiến: đối thủ trước gục → người tiếp theo bước vào sau 1 giây
  const alive = st.foes.some((f) => !f.dead);
  if (!alive && st.reserve.length && !p.dead) { st.wait += dt; if (st.wait > 1.1) { st.wait = 0; const e = st.reserve.shift(); st.tagN++;
      const side = p.x > 0 ? -1 : 1, f = spawn(G, env, foeSpec(e), 1, clamp(p.x + side * 460, -b.W + 70, b.W - 70), -side); st.foes.push(f); G.foe = f; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.15);
      say(b, ['ĐỐI THỦ TIẾP THEO', 'NEXT CHALLENGER'], '#e8dcc0'); } return false; }
  // hết giờ: bên còn nhiều máu (theo %) hơn thắng
  if (st.time && st.t >= st.time) { const fp = Math.max(0, p.hp) / p.maxHp, fe = st.foes.reduce((a, f) => a + Math.max(0, f.hp) / f.maxHp, 0) / Math.max(1, st.foes.length) * (st.reserve.length ? 2 : 1);
    end(b, fp > fe ? 0 : 1); st.timeout = 1; say(b, ['HẾT GIỜ', 'TIME'], '#e8dcc0', -230); return false; }
  if (p.dead) { end(b, 1); return false; }
  if (!alive && !st.reserve.length) { for (const f of st.adds) if (!f.dead) { f.dead = true; f.vanish = true; b.emit({ k: 'poof', x: f.x, y: f.y - 70, c: f.col }); } end(b, 0); }
  return false;
}
function end(b, w) { b.over = true; b.winner = w; b.slow = 0.9; b.emit({ k: 'ko' }); }
export function event(G, e) {
  const st = G.ms; if (!st || st.pickOnly || !st.lastHit) return; const p = G.p1; if (!p) return;
  if (e.k === 'hit') { if (e.f) st.lastHit[e.f] = G.b.t;
    if (e.by === p.id && e.f !== p.id) { if (e.leg) { st.ev.kick++; if (p.mv && p.mv.dir === 'fin') st.ev.fin++; } if (st.rule.noki && !e.sk) p.en = Math.min(100, p.en + 5); } }
  else if (e.k === 'throw' && e.f === p.id) st.ev.throw++;
}
// lúc hết trận: kết quả mục tiêu
export function judge(G, win) { const st = G.ms; if (!st) return []; return st.obj.map((o) => ({ o, txt: objText(o), ...objProg(o, G, win) })); }

// ---------- HUD trong trận: giờ, mục tiêu, máu đối thủ phụ ----------
const INK = '#ece6da', MUT = '#bdb5a8', ACC = '#c8b893', OK = '#b9cf9a'; let PLATE = null;
function caps(ctx, s, x, y, px, col, al) { ctx.font = '800 ' + px + 'px system-ui, sans-serif'; ctx.textAlign = al || 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(s, x, y); }
export function hud(ctx, G, VW, VH, sa) {
  if (!G.p1) return; const st0 = G.ms;
  // sinh tồn: biến thể của đợt hiện tại · một chọi đội: tên đội hình – giữa trên
  if ((G.kind === 'surv' && G.survMod) || (G.kind === 'squad' && G.squadComp)) { const narrow = VW < 700, X = G.kind === 'surv' ? G.survMod : G.squadComp, y = (narrow ? 84 : 20) + sa.t;
    ctx.save(); caps(ctx, L2(X.t).toUpperCase(), VW / 2, y + 4, 10, ACC, 'center'); if (G.kind === 'surv') caps(ctx, L2(X.d), VW / 2, y + 19, 9, MUT, 'center'); ctx.restore(); }
  const st = st0; if (!st || st.pickOnly) return; const narrow = VW < 700, L = 18 + sa.l, R = 18 + sa.r, top = (narrow ? 84 : 20) + sa.t;
  ctx.save();
  if (st.time) { const left = Math.max(0, st.time - st.t), warn = left < 10, s = String(Math.ceil(left)); caps(ctx, s, VW / 2, top + (narrow ? 30 : 34), narrow ? 18 : 22, warn ? '#e07a5a' : INK, 'center'); }
  // mục tiêu: góc trái dưới thanh máu (chỉ khi đang đánh, ẩn bớt trên màn hẹp)
  if (st.obj.length && G.phase !== 'ko') { const y0 = (narrow ? 64 : 76) + sa.t, px = narrow ? 9 : 10, pw = narrow ? 230 : 300;
    ctx.fillStyle = PLATE || (PLATE = (() => { const g = ctx.createLinearGradient(0, 0, 1, 0); g.addColorStop(0, 'rgba(8,7,6,.58)'); g.addColorStop(0.7, 'rgba(8,7,6,.38)'); g.addColorStop(1, 'rgba(8,7,6,0)'); return g; })());
    ctx.save(); ctx.translate(L - 8, 0); ctx.scale(pw, 1); ctx.fillRect(0, y0 - px, 1, st.obj.length * (px + 6) + px * 0.6); ctx.restore();
    st.obj.forEach((o, i) => { const P = objProg(o, G, true), done = P.live ? P.ok : false, txt = objText(o), cnt = P.live ? ' ' + P.v + '/' + P.n : '';
      const y = y0 + i * (px + 6); ctx.globalAlpha = 0.9; ctx.strokeStyle = done ? OK : MUT; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(L + 4, y, 3.5, 0, 7); ctx.stroke(); if (done) { ctx.fillStyle = OK; ctx.fill(); }
      caps(ctx, (narrow && txt.length > 34 ? txt.slice(0, 32) + '…' : txt) + cnt, L + 13, y, px, done ? OK : MUT); });
    ctx.globalAlpha = 1; }
  // đối thủ phụ (hai đánh một / viện binh / xa luân chiến còn lại): thanh máu mảnh bên phải
  const extra = []; for (const f of st.foes) if (f !== G.foe && !f.dead) extra.push(f); for (const f of st.adds) if (!f.dead) extra.push(f);
  if (extra.length || st.reserve.length) { const w = narrow ? 120 : 160, x = VW - R - w; let y = (narrow ? 64 : 76) + sa.t; const n = Math.min(3, extra.length) + (st.reserve.length ? 1 : 0);
    ctx.save(); ctx.translate(VW - R + 8, 0); ctx.scale(-(w + 40), 1); ctx.fillStyle = PLATE || 'rgba(8,7,6,.4)'; ctx.fillRect(0, y - 9, 1, n * 22 + 4); ctx.restore();
    for (const f of extra.slice(0, 3)) { caps(ctx, (f.name || '').toUpperCase(), VW - R, y, narrow ? 8 : 9, MUT, 'right'); ctx.fillStyle = 'rgba(236,230,218,.14)'; ctx.fillRect(x, y + 7, w, 3); ctx.fillStyle = '#b9433a'; ctx.fillRect(x + w * (1 - Math.max(0, f.hp) / f.maxHp), y + 7, w * Math.max(0, f.hp) / f.maxHp, 3); y += 22; }
    if (st.reserve.length) caps(ctx, T('CÒN ', '+') + st.reserve.length + T(' NGƯỜI CHỜ', ' WAITING'), VW - R, y, narrow ? 8 : 9, ACC, 'right'); }
  if (st.ally || st.allyF) { const a = st.allyF; if (a && !a.dead) { const w = narrow ? 110 : 150, y = (narrow ? 64 : 76) + sa.t + st.obj.length * (narrow ? 15 : 16) + 6;
    caps(ctx, (a.name || '').toUpperCase(), L, y, narrow ? 8 : 9, '#9fb8c8'); ctx.fillStyle = 'rgba(236,230,218,.14)'; ctx.fillRect(L, y + 7, w, 3); ctx.fillStyle = '#8eaec2'; ctx.fillRect(L, y + 7, w * Math.max(0, a.hp) / a.maxHp, 3); } }
  // lời đối thủ lúc vào trận: phụ đề kiểu phim ở dưới giữa màn, mờ dần sau ~3,5 giây
  if (st.quote && G.phase === 'fight' && st.t < 4.2) { const a = Math.min(1, st.t / 0.4, (4.2 - st.t) / 0.7), y = VH - (narrow ? 118 : 96) - sa.b, px = narrow ? 12 : 15;
    ctx.globalAlpha = a; ctx.font = 'italic 500 ' + px + 'px "Noto Serif", Georgia, serif'; const s = '“' + st.quote.s + '”', w = Math.min(VW * 0.8, ctx.measureText(s).width + 40);
    const g = ctx.createLinearGradient(VW / 2 - w / 2, 0, VW / 2 + w / 2, 0); g.addColorStop(0, 'rgba(8,7,6,0)'); g.addColorStop(0.2, 'rgba(8,7,6,.62)'); g.addColorStop(0.8, 'rgba(8,7,6,.62)'); g.addColorStop(1, 'rgba(8,7,6,0)'); ctx.fillStyle = g; ctx.fillRect(VW / 2 - w / 2, y - px - 14, w, px * 2 + 26);
    caps(ctx, st.quote.who.toUpperCase(), VW / 2, y - px + 2, 9, ACC, 'center'); ctx.font = 'italic 500 ' + px + 'px "Noto Serif", Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.fillText(s, VW / 2, y + 8, VW * 0.78); ctx.globalAlpha = 1; }
  if (st.sealed && st.sealed.length && G.phase === 'fight' && st.t < 4) caps(ctx, T('TUYỆT CHIÊU BỊ PHONG ẤN', 'SKILLS SEALED'), L, VH - 40 - sa.b, 10, '#c88a6a');
  ctx.restore();
}

// ---------- phúc lành (Sinh tồn, Tháp Trùm): chọn 1 trong 3 ----------
export const BOONS = [
  { id: 'might', ic: 'sword', t: ['Lực Bạt Sơn', 'Mountain Strength'], d: ['+15% sát thương', '+15% damage'], fn: (f) => { f.atkMul *= 1.15; } },
  { id: 'vigor', ic: 'heart', t: ['Thân Đồng', 'Bronze Body'], d: ['+20% máu tối đa và hồi đủ phần thêm', '+20% max health (filled)'], fn: (f) => { const k = Math.round(f.maxHp * 0.2); f.maxHp += k; f.hp += k; } },
  { id: 'iron', ic: 'shield', t: ['Thiết Bố Sam', 'Iron Shirt'], d: ['−12% sát thương nhận', '−12% damage taken'], fn: (f) => { f.defMul *= 0.88; } },
  { id: 'swift', ic: 'wind', t: ['Phong Bộ', 'Wind Step'], d: ['+10% tốc độ di chuyển', '+10% movement speed'], fn: (f) => { f.spdMul *= 1.1; } },
  { id: 'focus', ic: 'ki', t: ['Tụ Khí', 'Gathered Ki'], d: ['+40% hồi khí, khí đầy ngay', '+40% ki regen, ki filled now'], fn: (f) => { f.enMul = (f.enMul || 1) * 1.4; f.en = 100; } },
  { id: 'mend', ic: 'heal', t: ['Linh Dược', 'Spirit Draught'], d: ['Hồi 50% máu ngay', 'Heal 50% health now'], fn: (f) => { f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.5); } },
  { id: 'fury', ic: 'flame', t: ['Huyết Chiến', 'Blood Oath'], d: ['Đầy Nộ Hồn ngay và +8% sát thương', 'Soul Rage filled now, +8% damage'], fn: (f) => { f.rage = 100; f.atkMul *= 1.08; } }
];
export const BOON = Object.fromEntries(BOONS.map((x) => [x.id, x]));
export function boonOffer(rand, taken) { const R = rand || Math.random, pool = BOONS.filter((x) => !(taken || []).includes(x.id) || x.id === 'mend' || x.id === 'might'), out = []; while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0]); return out; }
export function applyBoons(f, ids) { for (const id of ids || []) if (BOON[id]) BOON[id].fn(f); }

// ---------- Sinh tồn: biến thể đợt (từ đợt 3) + mốc mỗi 5 đợt ----------
// mỗi biến thể đổi cách chơi của đợt đó: fn(f) chỉnh từng kẻ địch · b(b) chỉnh trận · only: loại quân xuất hiện
export const SURV_MODS = [
  { id: 'giant', t: ['Cự nhân', 'Giants'], d: ['Kẻ địch to lớn, trâu hơn nhưng chậm', 'Bigger, tougher, slower foes'], fn: (f) => { f.sc *= 1.18; f.maxHp = f.hp = Math.round(f.maxHp * 1.35); f.spdMul *= 0.88; } },
  { id: 'swift', t: ['Thần tốc', 'Swift'], d: ['Kẻ địch nhanh hơn 25%', 'Foes move 25% faster'], fn: (f) => { f.spdMul *= 1.25; } },
  { id: 'beasts', t: ['Bầy thú', 'The pack'], d: ['Chỉ có thú dữ, đông hơn', 'Beasts only, more of them'], only: 'beast', more: 1 },
  { id: 'gunners', t: ['Xạ thủ', 'Gunline'], d: ['Toàn tay súng và cung thủ', 'All gunners and archers'], only: 'ranged' },
  { id: 'storm', t: ['Giông sét', 'Thunderstorm'], d: ['Sét đánh xuống ngẫu nhiên', 'Lightning strikes at random'], b: (b) => { b.hz = 'storm'; } },
  { id: 'gale', t: ['Cuồng phong', 'Gale'], d: ['Gió giật đẩy mọi người', 'Gusts shove everyone'], b: (b) => { b.hz = 'wind'; } },
  { id: 'elite', t: ['Tinh anh', 'Elite'], d: ['Một kẻ khai hào quang (+40% sát thương)', 'One foe carries a long aura (+40% damage)'], one: (f) => { f.fx.aura = 30; f.sc *= 1.08; } },
  { id: 'armored', t: ['Giáp dày', 'Armoured'], d: ['Kẻ địch nhận ít sát thương hơn 20%', 'Foes take 20% less damage'], fn: (f) => { f.defMul *= 0.8; } },
  { id: 'glass', t: ['Liều mạng', 'Glass cannons'], d: ['Kẻ địch đánh đau gấp rưỡi nhưng ít máu', 'Foes hit 50% harder but have little health'], fn: (f) => { f.atkMul *= 1.5; f.maxHp = f.hp = Math.round(f.maxHp * 0.6); } }
];
const RANGED = new Set(['bow', 'crossbow', 'pistol', 'revolver', 'rifle', 'smg', 'shotgun', 'stars', 'kunai', 'longbow', 'repeater', 'magnum']);
export const survMilestone = (w) => w > 1 && (w - 1) % 5 === 0; // trước đợt 6, 11, 16…: chọn phúc lành
export const survGold = (w) => w * 25 + Math.floor(w / 5) * 100; // thưởng: 25/đợt + 100 mỗi mốc 5 đợt
// dựng một đợt: trả về { mod, n } – spawn bằng env.mk
export function survWave(G, env, rand) {
  const R = rand || Math.random, b = G.b, w = G.wave, lv = Math.min(10, 1 + Math.floor(w / 2)); b.hz = MAP[b.map.id] ? MAP[b.map.id].hz : null;
  const mod = w >= 3 && w % 5 !== 0 ? SURV_MODS[Math.floor(R() * SURV_MODS.length)] : null; let n = Math.min(4, 1 + Math.floor((w - 1) / 3)) + (mod && mod.more ? 1 : 0);
  const pick = (a) => a[Math.floor(R() * a.length)], list = [];
  for (let i = 0; i < n; i++) { const side = i % 2 ? -1 : 1, x = clamp(G.p1.x + side * (420 + i * 60), -b.W + 80, b.W - 80); let f;
    if (w % 5 === 0 && i === 0) { const B = pick(REGIONS.slice(0, Math.min(REGIONS.length, 2 + Math.floor(w / 5)))); f = spawn(G, env, { w: B.boss[1], s: B.boss[2].slice(0, 2), lv: Math.min(10, lv + 2), hp: 1.4 + w * 0.05, sc: 1.18, boss: true, name: T('Trùm đợt ', 'Wave boss ') + w, col: '#c8b893', dmgMul: 0.75 + w * 0.02 }, 1, x, -side); }
    else if (mod && mod.only === 'beast' || (!mod || !mod.only) && R() < 0.3) { const sp = pick(Object.keys(BEASTS)); f = spawn(G, env, { beast: sp, lv, hp: 0.8 + w * 0.08, dmgMul: 0.6 + w * 0.04, name: T(BEASTS[sp].vi, BEASTS[sp].en) }, 1, x, -side); }
    else { const wid = mod && mod.only === 'ranged' ? pick([...RANGED].filter((k) => WEAPON[k])) : env.randW(); f = spawn(G, env, { ...env.randFoe(lv), w: wid, hp: 0.4 + w * 0.04, dmgMul: 0.6 + w * 0.03 }, 1, x, -side); }
    if (mod && mod.fn) mod.fn(f); list.push(f); }
  if (mod && mod.one && list.length) mod.one(list[list.length - 1]); if (mod && mod.b) mod.b(b);
  return { mod, n };
}

// ---------- Một chọi đội: đội hình có đội trưởng ----------
// m: danh sách lính [vũ khí|'beast:loài'] · cap: đội trưởng [tên vi, en, vũ khí, chiêu]
export const SQUADS = [
  { id: 'bandits', t: ['Toán cướp núi', 'Mountain bandits'], m: ['fist', 'dagger', 'axe', 'club', 'staff'], cap: ['Đầu Lĩnh Toán Cướp', 'Bandit Captain', 'great', ['orb']] },
  { id: 'wall', t: ['Khiên và cung', 'Shields and bows'], m: ['sshield', 'bow', 'sshield', 'crossbow', 'buckler'], cap: ['Đội Trưởng Hộ Vệ', 'Guard Captain', 'halberd', ['shield']] },
  { id: 'pack', t: ['Người dắt sói', 'The wolf handler'], m: ['beast:wolf', 'beast:wolf', 'beast:wolf', 'spear', 'beast:bat'], cap: ['Thợ Săn Đầu Đàn', 'Pack Master', 'whip', ['blink']] },
  { id: 'shadows', t: ['Ổ sát thủ', 'Assassin cell'], m: ['dagger', 'twin', 'kunai', 'dagger', 'stars'], cap: ['Thủ Lĩnh Ảnh Sát', 'Shadow Chief', 'katana', ['blink', 'clone']] },
  { id: 'gunline', t: ['Băng tay súng', 'Gun gang'], m: ['pistol', 'smg', 'tonfa', 'shotgun', 'pistol'], cap: ['Trùm Băng Súng', 'Gang Boss', 'rifle', ['blink']] },
  { id: 'monks', t: ['Sư đoàn võ tăng', 'Warrior monks'], m: ['staff', 'staff', 'fist', 'monkstaff', 'nunchaku'], cap: ['Thủ Toạ Võ Tăng', 'Abbot of Fists', 'staff', ['heal', 'rush']] }
].filter((q) => q.m.every((w) => w.startsWith('beast:') ? BEASTS[w.slice(6)] : WEAPON[w]) && WEAPON[q.cap[2]]);
export function squadSetup(G, env, n, lv, d, HM, DM, rand) {
  const R = rand || Math.random, Q = SQUADS[Math.floor(R() * SQUADS.length)], b = G.b; G.squadComp = Q;
  for (let i = 0; i < n; i++) { const x = 160 + i * 110; let f;
    if (i === n - 1 && n >= 3) f = spawn(G, env, { w: Q.cap[2], s: Q.cap[3], lv: Math.min(10, lv + 1), hp: 0.75 * HM[d], dmgMul: 0.8 * DM[d], sc: 1.1, name: T(Q.cap[0], Q.cap[1]), col: '#c8b893', captain: 1 }, 1, x, -1);
    else { const m = Q.m[i % Q.m.length]; if (m.startsWith('beast:')) { const sp = m.slice(6); f = spawn(G, env, { beast: sp, lv: Math.max(1, lv - 1), hp: 0.6 * HM[d], dmgMul: 0.65 * DM[d], name: T(BEASTS[sp].vi, BEASTS[sp].en) }, 1, x, -1); }
      else f = spawn(G, env, { ...env.randFoe(Math.max(1, lv - 1)), w: m, s: [], hp: 0.42 * HM[d], dmgMul: 0.7 * DM[d] }, 1, x, -1); }
    if (i === n - 1 && n >= 3) f.captain = 1; }
  say(b, Q.t, '#e8dcc0', -280); return Q;
}

// ---------- Thử thách ngày / tuần (gieo theo ngày – mọi người chơi cùng một đề) ----------
function seedRand(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
export { seedRand };
const CH_RULES = [{ wound: 0.6 }, { seal: 1 }, { noki: 1 }, { regen: 0.02 }, { duel: 0.35 }, { aura: 15 }, { mirror: 1 }, { time: 60 }, { narrow: 620 }, { hz: 'storm' }, { hz: 'wind' }];
const CH_OBJ = [['parry', 2], ['pdodge', 2], ['counter', 2], ['punish', 2], ['throw', 1], ['fin', 2], ['combo', 6], ['clash', 1], ['feint', 1], ['hp', 50], ['time', 60], ['noskill', 1]];
const CH_MAPS = ['temple', 'bamboo', 'roof', 'snow', 'storm', 'sakura', 'desert', 'cavern', 'shrine', 'field', 'void', 'volcano'];
// chương cao nhất đã mở (1..6) → độ mạnh thử thách theo tiến độ người chơi (không tạo tường khó cho người mới)
export function chalSpec(kind, key, prog) {
  const R = seedRand(kind + key), pick = (a) => a[Math.floor(R() * a.length)], ch = clamp(prog || 0, 0, CAMPAIGN.length - 1);
  if (kind === 'd') {
    const pool = CAMPAIGN.slice(0, ch + 1).flatMap((c) => c.fights.filter((e) => !e.boss)), e = pick(pool);
    const r1 = pick(CH_RULES); let r2 = pick(CH_RULES); let g = 0; while ((Object.keys(r2)[0] === Object.keys(r1)[0] || (r1.duel && r2.wound) || (r2.duel && r1.wound) || (r1.time && r2.time)) && g++ < 20) r2 = pick(CH_RULES);
    const rule = { ...r1, ...r2 }; let o1 = pick(CH_OBJ), o2 = pick(CH_OBJ); g = 0; while ((o2[0] === o1[0] || (rule.seal && (o1[0] === 'noskill' || o2[0] === 'noskill')) || (rule.duel && (o1[0] === 'hp' || o2[0] === 'hp'))) && g++ < 30) { o1 = pick(CH_OBJ); o2 = pick(CH_OBJ); }
    if (rule.duel && o1[0] === 'hp') o1 = ['parry', 1];
    return { kind, key, map: pick(CH_MAPS), foe: { ...e, lv: clamp(e.lv + 1, 1, 10), hp: Math.max(0.9, e.hp) }, rule, obj: [o1, o2], gold: 150 + ch * 30, og: 50 + ch * 10, prog: ch };
  }
  // tuần: một trùm chiến dịch đã gặp (hoặc trùm chương 1) + 2 luật + 2 mục tiêu khó hơn
  const bosses = CAMPAIGN.slice(0, ch + 1).map((c) => c.fights.find((e) => e.boss)).filter(Boolean), e = pick(bosses), mp = CAMPAIGN.find((c) => c.fights.includes(e)).map;
  const r1 = pick([{ wound: 0.75 }, { seal: 1 }, { noki: 1 }, { aura: 12 }, { time: 100 }]), rule = { ...r1, ...(e.rule || {}) };
  const o1 = pick([['parry', 3], ['pdodge', 3], ['punish', 3], ['counter', 3]]), o2 = pick([['hp', 40], ['clash', 2], ['fin', 2], ['combo', 8]]);
  return { kind, key, map: mp, foe: { ...e, lv: clamp(e.lv + 1, 1, 10), hp: e.hp * 1.1 }, rule, obj: [o1, o2], gold: 500 + ch * 80, og: 150 + ch * 20, prog: ch };
}

// ---------- Chiến dịch Ác Mộng: mở khi phá xong chương; đối thủ +3 cấp, trâu/đau hơn, thêm một luật cố định mỗi trận ----------
export const NM = { lv: 3, hp: 1.45, dmg: 1.3 };
export function nmSpec(sp) { sp.lv = Math.min(10, (sp.lv || 5) + NM.lv); sp.hp = (sp.hp || 1) * NM.hp; sp.dmgMul = (sp.dmgMul || 1) * NM.dmg; if (sp.slv) for (const k in sp.slv) sp.slv[k] = Math.min(5, sp.slv[k] + 1); return sp; }
const NM_R = [{ aura: 15 }, { regen: 0.015 }, { hz: 'storm' }, { narrow: 640 }, { noki: 1 }, { hz: 'wind' }, { aura: 20 }];
export function nmRule(R, ch, fi) { const x = NM_R[(ch * 5 + fi * 3) % NM_R.length], out = { ...(R || {}) }; for (const k in x) if (out[k] == null) out[k] = x[k]; return out; }
// ---------- Tháp Trùm: 5 tầng trùm, máu mang qua tầng (+35% hồi), giữa các tầng chọn phúc lành ----------
export const TOWER_N = 5;
export function towerList(bossList, rand) { const R = rand || Math.random, L = bossList.slice(), out = [];
  // tầng 1–2 lấy trong nửa dễ, 3–4 nửa giữa, tầng 5 trong nhóm khó nhất – tránh gặp trùm khó ngay tầng đầu
  const thirds = [L.slice(0, Math.ceil(L.length / 3)), L.slice(Math.ceil(L.length / 3), Math.ceil(L.length * 2 / 3)), L.slice(Math.ceil(L.length * 2 / 3))];
  for (const [band, k] of [[0, 2], [1, 2], [2, 1]]) { const pool = thirds[band].slice(); for (let i = 0; i < k && pool.length; i++) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0].id); }
  return out; }
export const towerGold = (floors, d) => Math.round(floors * (90 + d * 30) + (floors >= TOWER_N ? 400 + d * 150 : 0));

// ---------- Trợ lực (Chiến dịch): thua cùng một trận ≥ 2 lần → được bật trợ lực cho lần đấu sau (vẫn nhận sao) ----------
export const ASSIST = { at: 2, hp: 1.25, atk: 1.15 };
export function assist(f) { if (!f) return; const k = Math.round(f.maxHp * (ASSIST.hp - 1)); f.maxHp += k; f.hp += k; f.atkMul = (f.atkMul || 1) * ASSIST.atk; }

// ---------- Tháp Thiên Tầng: tháp vô tận, leo từng tầng, tiến độ giữ mãi ----------
// mỗi tầng cố định (gieo theo số tầng – ai cũng gặp cùng đề), khó dần đều; tầng 5,15,25…: tinh anh (thêm luật + đồng bọn), tầng 10,20…: trùm chương
export const TW_BOSS = 10, TW_ELITE = 5;
const TW_RULES = [{ wound: 0.75 }, { seal: 1 }, { noki: 1 }, { regen: 0.015 }, { aura: 12 }, { mirror: 1 }, { time: 75 }, { narrow: 640 }, { hz: 'storm' }, { hz: 'wind' }];
const twClash = (a, b) => { const ka = Object.keys(a)[0], kb = Object.keys(b)[0]; return ka === kb || (a.wound && b.duel) || (a.duel && b.wound) || (a.mirror && b.seal) || (a.seal && b.mirror); };
export const twKind = (n) => (n % TW_BOSS === 0 ? 'boss' : n % TW_ELITE === 0 ? 'elite' : 'norm');
export function twGold(n) { const k = twKind(n); return Math.round(60 + n * 12 + (k === 'boss' ? 250 + n * 10 : k === 'elite' ? 100 + n * 4 : 0)); }
// trang bị chắc chắn rơi ở tầng tinh anh / trùm: { t: bậc vật phẩm, min: độ hiếm tối thiểu, luck }
export function twLoot(n) { const k = twKind(n); if (k === 'norm') return null; return { t: Math.min(9, 1 + Math.floor(n / 6)), min: k === 'boss' ? (n >= 30 ? 3 : 2) : n >= 20 ? 2 : 1, luck: (k === 'boss' ? 0.5 : 0.2) + Math.min(0.6, n * 0.01) }; }
export function twFloor(n) {
  n = Math.max(1, Math.floor(+n || 1)); const R = seedRand('tw' + n), pick = (a) => a[Math.floor(R() * a.length)], kind = twKind(n);
  // đối thủ: tầng thấp lấy từ chương đầu, càng lên càng tới chương sau · trùm: lần lượt trùm chương 1 → 6 rồi lặp lại (mạnh hơn mỗi vòng)
  const band = clamp(Math.floor((n - 1) / 7), 0, CAMPAIGN.length - 1);
  let e, map;
  if (kind === 'boss') { const bi = (n / TW_BOSS - 1) % CAMPAIGN.length, C = CAMPAIGN[bi]; e = C.fights.find((x) => x.boss); map = C.map; }
  else { const pool = CAMPAIGN.slice(Math.max(0, band - 1), band + 1).flatMap((c) => c.fights.filter((x) => !x.boss)); e = pick(pool); map = pick(CH_MAPS); }
  // độ khó: cấp 1 → 10 trong 36 tầng đầu, sau đó máu/sát thương tăng đều (không trần)
  const lv = clamp(1 + Math.floor((n - 1) / 4), 1, 10), over = Math.max(0, n - 36);
  const hpK = (0.62 + Math.min(n, 36) * 0.014) * (1 + over * 0.04) * (kind === 'elite' ? 1.12 : 1), dmgK = (0.8 + Math.min(n, 36) * 0.006) * (1 + over * 0.025);
  const foe = { ...e, lv, hp: Math.round(e.hp * hpK * 100) / 100, dmgK: Math.round(dmgK * 100) / 100 }; delete foe.rule; delete foe.alt; delete foe.obj;
  // luật: 3 tầng đầu tay đôi · tới tầng 15 nửa số tầng có 1 luật · sau đó luôn có 1 luật, từ tầng 30 có 2 luật
  const nr = n <= 3 ? 0 : n <= 15 ? (R() < 0.5 ? 1 : 0) : n < 30 ? 1 : 2; let rule = {};
  const used = [];
  for (let i = 0; i < nr; i++) { let r = pick(TW_RULES), g = 0; while (used.some((u) => twClash(u, r)) && g++ < 30) r = pick(TW_RULES); if (!used.some((u) => twClash(u, r))) { used.push(r); rule = { ...rule, ...r }; } }
  if (kind === 'boss') rule = { ...(e.rule || {}), ...rule };
  if (kind === 'elite') { // tinh anh: thêm một đồng bọn (cùng lúc hoặc nối lượt)
    const pool = CAMPAIGN.slice(0, band + 1).flatMap((c) => c.fights.filter((x) => !x.boss)), m = pick(pool);
    const mate = { name: m.name, en: m.en, w: m.w, s: [], lv: Math.max(1, lv - 2), hp: Math.round(0.45 * hpK * 100) / 100, col: m.col, dmgK: Math.round(dmgK * 0.85 * 100) / 100 };
    if (R() < 0.5) rule.pair = [mate]; else rule.tag = [mate]; }
  if (rule.mirror && rule.seal) delete rule.seal;
  return { kind: 'tw', key: 'tw' + n, n, fk: kind, map, foe, rule, obj: [], gold: twGold(n), og: 0, prog: band, loot: twLoot(n) };
}
