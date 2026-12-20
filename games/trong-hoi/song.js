// Bộ sinh bài hát + chấm điểm cho Trống Hội (thuần logic, không phụ thuộc DOM – có test).
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const WIN = [0.045, 0.09, 0.135, 0.16]; // tuyệt / tốt / được / còn tính là trượt
export function judge(d) { d = Math.abs(d); return d <= WIN[0] ? 0 : d <= WIN[1] ? 1 : d <= WIN[2] ? 2 : 3; }
export function grade(a) { return a >= 0.95 ? 'S' : a >= 0.9 ? 'A' : a >= 0.8 ? 'B' : a >= 0.7 ? 'C' : 'D'; }
export function starsFor(a) { return a >= 0.95 ? 3 : a >= 0.85 ? 2 : 1; }
export const FESTS = [
  { vi: 'Đèn Lồng', en: 'Lanterns', c: '#e2463a', need: 0, sky: ['#1b1140', '#4a1d4f', '#7a2c3a'], moon: '#ffe9b0', hill: '#1a0f2b', roof: '#120a1e', dvi: 'Đêm rằm phố cổ, đèn lồng đỏ rực – nhịp chậm rãi để làm quen.', den: 'Full-moon night in the old town – gentle tempos to warm up.',
    songs: [['Đèn Hoa Đăng', 'Floating Lights'], ['Phố Cổ Đêm Rằm', 'Old Town Moon'], ['Múa Lân', 'Lion Dance'], ['Trăng Tròn', 'Round Moon'], ['Chợ Đêm', 'Night Market'], ['Pháo Hoa Đầu Tiên', 'First Fireworks']] },
  { vi: 'Mùa Gặt', en: 'Harvest', c: '#d4870f', need: 10, sky: ['#2a1630', '#7a3d22', '#c9772b'], moon: '#ffd27a', hill: '#2b1608', roof: '#1e0f06', dvi: 'Đồng lúa chín vàng, trống làng gọi nhau – nhịp vui nhộn hơn.', den: 'Golden rice fields and village drums – bouncier rhythms.',
    songs: [['Lúa Vàng', 'Golden Rice'], ['Gánh Lúa Về', 'Carrying Home'], ['Trống Làng', 'Village Drums'], ['Cối Xay Gió', 'Windmill'], ['Bếp Lửa Hồng', 'Hearth Fire'], ['Hội Mùa', 'Harvest Feast']] },
  { vi: 'Rồng Nước', en: 'Water Dragon', c: '#16a085', need: 24, sky: ['#07203a', '#0f4a5c', '#1b7a78'], moon: '#d8fff4', hill: '#04141f', roof: '#020c14', dvi: 'Đua thuyền rồng trên sông – nhịp nhanh, nhiều nốt đôi.', den: 'Dragon-boat races on the river – faster beats, more doubles.',
    songs: [['Mái Chèo', 'Oar Strokes'], ['Sóng Bạc', 'Silver Waves'], ['Rồng Thức Giấc', 'Dragon Wakes'], ['Đua Thuyền', 'Boat Race'], ['Thác Đổ', 'Waterfall'], ['Vũ Điệu Rồng', 'Dragon Dance']] },
  { vi: 'Sao Đêm', en: 'Starfall', c: '#7a5cff', need: 40, sky: ['#05041a', '#1d1550', '#3a2a7a'], moon: '#f3eaff', hill: '#05031a', roof: '#020110', dvi: 'Lễ hội cuối cùng dưới mưa sao băng – thử thách thật sự.', den: 'The final festival under a meteor shower – the real test.',
    songs: [['Mưa Sao Băng', 'Meteor Rain'], ['Ngân Hà', 'Milky Way'], ['Chòm Sao Trống', 'Drum Constellation'], ['Cực Quang', 'Aurora'], ['Siêu Tân Tinh', 'Supernova'], ['Đại Hội Sao', 'Star Festival']] }
];
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], PMAJ = [0, 2, 4, 7, 9], PMIN = [0, 3, 5, 7, 10];
const PROG = [[0, 4, 5, 3], [0, 5, 3, 4], [5, 3, 0, 4], [0, 3, 4, 3], [0, 4, 3, 4], [5, 4, 3, 4]];
const W1 = [['Nhịp', 'Beat of the'], ['Khúc', 'Song of the'], ['Điệu', 'Dance of the'], ['Tiếng', 'Call of the']], W2 = [['Gió', 'Wind'], ['Mây', 'Clouds'], ['Lửa', 'Fire'], ['Sông', 'River'], ['Núi', 'Mountain'], ['Trăng', 'Moon'], ['Hoa', 'Flowers'], ['Sao', 'Stars']];

// makeSong(seed, tier 0..3, diff 0..2) → { name, bpm, length, notes:[{t,lane,m,hold,dbl}], events:[{t,k,n,d}] }
export function makeSong(seed, tier = 1, diff = 1, lang = 'vi') {
  const r = rng(seed), rc = rng(seed * 31 + diff * 7919 + 3);
  tier = Math.max(0, Math.min(3, tier));
  const bpm = [96, 110, 124, 140][tier] + Math.floor(r() * 9) - 4, spb = 60 / bpm, step = spb / 4, bar = spb * 4;
  const minor = r() < 0.45, sc = minor ? MIN : MAJ, pen = minor ? PMIN : PMAJ, root = 50 + Math.floor(r() * 8);
  const prog = PROG[Math.floor(r() * PROG.length)];
  const secs = [['I', 2], ['A', 8], ['B', 8], ['A', 8]]; if (tier >= 2) secs.push(['C', 4]); secs.push(['B', 8], ['O', 2]);
  const motifs = {};
  function motif(key) {
    if (motifs[key]) return motifs[key];
    const steps = [], dens = key === 'B' ? 1.15 : key === 'C' ? 0.7 : 1; let pi = 2 + Math.floor(r() * 3);
    for (let s = 0; s < 32; s++) {
      const p = s % 4 === 0 ? 0.88 : s % 2 === 0 ? 0.5 : 0.16 + tier * 0.05;
      if (r() < p * dens || s === 0) { pi += [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)]; pi = Math.max(0, Math.min(9, pi)); steps.push({ s, pi }); }
    }
    return (motifs[key] = steps);
  }
  const notes = [], events = []; let b0 = 0;
  const midi = (pi) => root + 12 + pen[pi % 5] + 12 * Math.floor(pi / 5);
  for (const [key, len] of secs) {
    for (let b = 0; b < len; b++) {
      const bi = b0 + b, t0 = bi * bar, deg = prog[bi % 4], ch = [0, 2, 4].map((k) => root + sc[(deg + k) % 7] + 12 * Math.floor((deg + k) / 7));
      // nền
      events.push({ t: t0, k: 'pad', n: ch[0] + 12, d: bar }, { t: t0, k: 'pad', n: ch[1] + 12, d: bar }, { t: t0, k: 'pad', n: ch[2] + 12, d: bar });
      for (let q = 0; q < 4; q++) {
        const tq = t0 + q * spb;
        if (key !== 'I' && key !== 'O') events.push({ t: tq, k: 'bass', n: ch[0] - 12 + (q === 2 && key === 'B' ? 7 : 0), d: spb * 0.9 });
        if (key === 'B' || key === 'C' || q % 2 === 0) events.push({ t: tq, k: 'kick' });
        if ((key === 'A' || key === 'B') && q % 2 === 1) events.push({ t: tq, k: 'clap' });
        events.push({ t: tq, k: 'hat', v: 0.07 }); if (key !== 'I') events.push({ t: tq + spb / 2, k: 'hat', v: 0.04 });
      }
      if (key === 'C' && b % 2 === 0) events.push({ t: t0, k: 'bell', n: ch[0] + 24 });
      if (key === 'I' || key === 'O') {
        if (b === 0 || key === 'I') for (let q = 0; q < 4; q += key === 'I' ? 2 : 4) notes.push({ t: t0 + q * spb, lane: (b * 2 + q / 2) % 4, m: midi(4 + q / 2), hold: 0, dbl: false, s: q * 4 });
        continue;
      }
      // giai điệu → nốt
      const mo = motif(key), half = b % 2, varied = b % 8 >= 6;
      const list = mo.filter((n) => Math.floor(n.s / 16) === half);
      list.forEach((n, i) => {
        const s = n.s % 16, prio = s % 4 === 0 ? 0 : s % 2 === 0 ? 1 : 2;
        const keep = prio === 0 || (prio === 1 && (diff >= 1 || rc() < 0.3)) || (prio === 2 && (diff === 2 || (diff === 1 && rc() < 0.3)));
        if (!keep) return;
        let pi = n.pi + (varied && i === list.length - 1 ? 2 : 0);
        const nextS = i + 1 < list.length ? list[i + 1].s % 16 : 16 + (mo[0] ? mo[0].s % 16 : 0);
        const gap = nextS - s; let hold = 0;
        if (s % 4 === 0 && gap >= 6 && rc() < 0.55) hold = (gap - 2) * step;
        const lane = pi % 4, t = t0 + s * step;
        if (diff === 0 && notes.length && t - notes[notes.length - 1].t < spb * 0.49) return; // dễ: không dày quá
        const nn = { t, lane, m: midi(pi), hold, dbl: false, s };
        notes.push(nn);
        if (diff >= 1 && key === 'B' && s === 0 && b % 2 === 0 && rc() < (diff === 2 ? 0.8 : 0.45) && !hold) { nn.dbl = true; notes.push({ t, lane: (lane + 2) % 4, m: midi(pi) - 12, hold: 0, dbl: true, s }); }
      });
    }
    b0 += len;
  }
  notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
  // bỏ nốt chồng cùng làn trong khi đang giữ
  const clean = []; const busy = [-1, -1, -1, -1];
  for (const n of notes) { if (n.t < busy[n.lane] + 0.06) continue; for (let l = 0; l < 4; l++) if (n.hold && l !== n.lane) { /* không chặn làn khác */ } clean.push(n); busy[n.lane] = n.t + n.hold; }
  // nốt giữ không đè nốt kế trên làn khác cùng lúc giữ quá dài: rút ngắn
  events.sort((a, b) => a.t - b.t);
  const nm = W1[Math.floor(r() * W1.length)], nm2 = W2[Math.floor(r() * W2.length)];
  return { name: lang === 'en' ? nm[1] + ' ' + nm2[1] : nm[0] + ' ' + nm2[0], bpm, length: b0 * bar, notes: clean, events, minor };
}
