// Chiến Hồn – chế độ Phiêu lưu: 12 vùng đất nối tiếp (4 vùng hồi sau mở sau Hư Không, có hồi kết thật), trại có cửa hàng đặc trưng từng vùng, quái, tinh anh có thuộc tính,
// rương báu, miếu thờ, lão hàng rong, sự kiện ngẫu nhiên, nhân vật kể chuyện + chuỗi nhiệm vụ, Ấn Trấn Hồn mở đấu trường trùm, bảo vật, bình thuốc.
import { Battle, fighter } from './logic.js';
import { REGIONS, MAP, BEASTS, WEAPONS, SKILLS, ARMORS, WEAPON, SKILL, ARMOR, TRAIN, trainCost, skillUpCost, SKILL_MAX,
  ADV_SEALS, ADV_AFFIX, ADV_RELICS, ADV_SHRINES, ADV_NPC, ADV_CHAT, ADV_TAUNT, ADV_EPILOGUE, ADV_BOSSLINE, ADV_QDONE, ADV_BARK, ADV_IDLE, ADV_MAPD, ADV_LAST, ADV_RESCUE, ADV_TRIAL, ADV_WON, ADV_SECRET } from './data.js';
import { achCheck } from './progression.js';
import { S, persist, owns, grant, addGold, skLv, wLv, wUpCost, validLoad, playerSpec } from './state.js';
import { UI, icon, regionName, wStats, sStats, statTxt, esc, inspTxt, gshop } from './ui.js';
import { drawHuman, visOf, LOOKS } from './paint.js';
import { solve, J } from './pose.js';
import { Input, Touch } from './input.js';
import { sfx } from './audio.js';
import { sprite, drawSprite, glow, glowImg, flame, glyph, waystoneGlyph, calm, mx, al } from './advart.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);
const P2 = (a) => (Hub.lang() === 'en' ? a[1] : a[0]);
const rnd = Math.random, pickR = (a) => a[(rnd() * a.length) | 0];
export const xpNeed = (lv) => 40 + lv * lv * 6;
const BANDIT = [['Thảo Khấu', 'Bandit'], ['Lính Đánh Thuê', 'Mercenary'], ['Kẻ Lang Thang', 'Drifter'], ['Sát Thủ', 'Assassin'], ['Đạo Tặc', 'Thief'], ['Võ Sĩ Lạc', 'Rogue Fighter']];
const BCOL = { slime: ['#6a7a3a', '#4a6a4a', '#4a4a5a', '#7a9aa8', '#8a3a1a', '#4a5a6a', '#7a4a5a', '#4a2a5a'], wolf: ['#8a8a86', '#7a6a58', '#4a4a50', '#d8d6d0', '#6a4a38', '#55575e', '#8a7c6c', '#2e2a30'], bat: ['#4a3a40'], golem: ['#7a7064', '#6a6e5a', '#5a5a60', '#a8b0b8', '#4a3830', '#545a68', '#8a7a78', '#3a3448'], spirit: ['#9ab8c8', '#a8c8b0', '#a8a0c0', '#c0d8e8', '#d89a6a', '#c8c08a', '#d0b0b8', '#9a80c8'] }; // màu tự nhiên theo vùng (không kẹo ngọt)
const AFX = Object.fromEntries(ADV_AFFIX.map((a) => [a.id, a]));
const RELIC = Object.fromEntries(ADV_RELICS.map((r) => [r.id, r]));
const SHRINE = Object.fromEntries(ADV_SHRINES.map((s) => [s.id, s]));
const CHEST = [{ vi: 'Rương Gỗ', en: 'Wooden Chest', g: 1, pot: 0.25, relic: 0.05, gear: 0, seal: 0 }, { vi: 'Rương Sắt', en: 'Iron Chest', g: 2.2, pot: 0.4, relic: 0.15, gear: 0.12, seal: 0.25 }, { vi: 'Rương Vàng', en: 'Golden Chest', g: 4, pot: 0.6, relic: 0.45, gear: 0.35, seal: 1 }];
const POT_MAX = 6, CHEST_CD = 4 * 60 * 1000;
// vẽ (đợt 8): chữ có chân của HUD điện ảnh, giãn chữ, ánh sáng mặc định, bảng tên, độ cao nhãn quầy (đơn vị thế giới), kí hiệu chúc phúc
const SERIF = '"Noto Serif", "Source Serif 4", Georgia, "Times New Roman", serif';
const HAS_LS = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;
const lsp = (c, px) => { if (HAS_LS) c.letterSpacing = px + 'px'; };
const LT0 = { x: 0.6, y: -0.8, key: '#f0e4c8', k: 0.6, rim: '#ffd9aa', rimA: 0.4, amb: '#2a3040', ambK: 0.4, fog: '#a0a0a0', ldir: 0 };
const TAGC = [], TAGB = [], BUB = [0, 0, 0, 0];
const TOPY = { traveler: 206, smith: 198, scroll: 216, armor: 192, train: 200, bounty: 190, way: 184, sage: 210, altar: 172, portal: 262, chest: 74, shrine: 128, merchant: 226, secret: 120 };
const SECN = [['Ụ đá lạ', 'Odd cairn'], ['Bia cổ', 'Ancient stele'], ['Khám thờ ẩn', 'Hidden reliquary']];
const SHRG = { war: 'sword', stone: 'shield', spring: 'drop', fortune: 'coin' };
// ---------- đợt 9: đời sống trong trại – mỗi người làm việc của mình (thợ rèn quai búa, môn sinh đánh mộc nhân, thủ thư đọc sách…) ----------
// tư thế riêng (13 góc như pose.js: nghiêng thân, đầu, tay trước trên/dưới, tay sau trên/dưới, đùi/cẳng trước, đùi/cẳng sau, hạ hông, vũ khí, xoay)
const NP = (a) => Float32Array.from(a);
const NPOSE = {
  stand: NP([3, -2, 8, 14, -6, 4, 7, 1, -7, -9, 1, 172, 0]),
  standB: NP([1, -4, 4, 8, -4, 2, 4, 0, -10, -12, 0, 172, 0]),
  armsX: NP([1, -3, 16, 112, 24, 118, 7, 1, -7, -9, 1, 172, 0]),
  armsX2: NP([-1, -8, 16, 112, 24, 118, 4, 0, -10, -12, 0, 172, 0]),
  chin: NP([4, -10, 26, 168, 22, 104, 7, 1, -7, -9, 1, 172, 0]),
  behind: NP([-1, -5, -16, -70, -20, -74, 9, 1, -9, -10, 1, 172, 0]),
  sUp: NP([0, -8, 140, 190, 40, 80, 18, -2, -18, -24, 4, 200, 0]),
  sHit: NP([14, 6, 22, 0, 40, 80, 20, -2, -18, -26, 6, 58, 0]),
  sHold: NP([12, 5, 22, 4, 40, 80, 20, -2, -18, -26, 6, 55, 0]),
  sRest: NP([8, -6, 10, 18, 40, 130, 12, 0, -12, -14, 2, 24, 0]),
  fGd: NP([10, -4, 40, 158, 26, 160, 24, -6, -22, -34, 6, 120, 0]),
  fJab: NP([16, -4, 88, 92, 20, 150, 26, -6, -26, -38, 8, 120, 0]),
  fCross: NP([20, -4, 34, 150, 86, 90, 22, -6, -30, -44, 9, 120, 0]),
  fKick: NP([-8, -2, 40, 150, 24, 150, 84, 70, -4, -6, 0, 120, 0]),
  bow: NP([28, 14, 6, 30, 6, 30, 7, 1, -7, -9, 1, 172, 0]),
  read: NP([5, -16, 30, 96, 26, 92, 7, 1, -7, -9, 1, 172, 0]),
  read2: NP([5, -14, 48, 128, 26, 92, 7, 1, -7, -9, 1, 172, 0]),
  staff: NP([9, -6, 32, 152, -4, 6, 8, 1, -8, -10, 2, 180, 0]),
  staff2: NP([10, -12, 32, 152, -4, 6, 8, 1, -8, -10, 2, 180, 0]),
  seiza: NP([2, -8, 22, 74, 18, 74, 84, -96, 80, -98, 0, 168, 0]),
  seiza2: NP([3, -14, 22, 74, 18, 74, 84, -96, 80, -98, 0, 168, 0]),
  talk: NP([4, -2, 46, 106, -4, 6, 8, 1, -8, -10, 1, 180, 0]),
  clasp: NP([2, -2, 14, 72, 18, 74, 7, 1, -7, -9, 1, 172, 0]),
  wave: NP([0, -4, 140, 160, 10, 20, 7, 1, -7, -9, 1, 172, 0]),
  wave2: NP([0, -4, 140, 128, 10, 20, 7, 1, -7, -9, 1, 172, 0]),
  cower: NP([-8, 10, 104, 156, 92, 160, 22, -30, -12, -26, 12, 172, 0]),
  cower2: NP([-10, 14, 110, 162, 96, 166, 24, -32, -12, -28, 14, 172, 0])
};
// vòng việc của từng vai: [tư thế, giây, độ bám (lò xo), sự kiện]
const NSEQ = {
  smith: [['sUp', 0.5, 8], ['sHit', 0.12, 50, 'clang'], ['sHold', 0.2, 18], ['sUp', 0.45, 8], ['sHit', 0.12, 50, 'clang'], ['sHold', 0.2, 18], ['sUp', 0.45, 8], ['sHit', 0.12, 50, 'clang'], ['sHold', 0.55, 12], ['sRest', 2.4, 4]],
  trainee: [['fGd', 0.5, 12], ['fJab', 0.12, 44, 'thud'], ['fGd', 0.3, 16], ['fCross', 0.14, 40, 'thud'], ['fGd', 0.4, 14], ['fJab', 0.12, 44, 'thud'], ['fJab', 0.3, 12], ['fGd', 0.6, 12], ['fKick', 0.22, 26, 'thud'], ['fGd', 0.7, 10], ['stand', 1.4, 5]],
  master: [['behind', 3.2, 4], ['armsX', 2.6, 4], ['behind', 2.2, 4], ['chin', 1.6, 5]],
  scroll: [['read', 2.6, 5], ['read2', 0.5, 9, 'page'], ['read', 3.2, 5], ['chin', 1.6, 5], ['read', 2.2, 5]],
  armor: [['armsX', 3, 4], ['armsX2', 1.8, 4], ['stand', 1.4, 5], ['chin', 1.8, 5]],
  sage: [['staff', 3.4, 4], ['staff2', 1.6, 4]],
  sageS: [['seiza', 4, 3], ['seiza2', 2.4, 3]],
  pick: [['sRest', 3.2, 4], ['chin', 1.6, 5]],
  merchant: [['clasp', 3, 4], ['standB', 2, 4]],
  traveler: [['cower', 0.9, 7], ['cower2', 0.6, 7], ['cower', 1.1, 7], ['staff', 0.5, 9]],
  greet: [['stand', 1, 6]], greetS: [['talk', 1.4, 6], ['staff', 1.6, 5]], greetM: [['wave', 0.35, 9], ['wave2', 0.35, 9], ['wave', 0.35, 9], ['wave2', 0.35, 9], ['clasp', 2.6, 6]]
};
// thân hình (áo, mũ) của người trong trại theo vai: chọn tên có băm khớp bảng của paint.js (đấu sĩ máy) – không cần sửa paint.js
const BODY_AI = ['gi', 'gi', 'vest', 'coat', 'leather', 'bare', 'gi', 'leather', 'coat', 'bare', 'mail'], HEAD_AI = [null, null, null, null, null, 'cowl', 'mask', 'band', 'helm', 'conical', 'wrap', null, 'cowl', 'wrap'];
const hashS = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const NAMEC = new Map();
function npcName(base, body, head) { const key = base + body + head; let n = NAMEC.get(key); if (n) return n;
  for (let k = 0; k < 6000; k++) { const s = base + '~' + k, h = hashS(s + '#'); if (BODY_AI[(h >>> 17) % BODY_AI.length] === body && HEAD_AI[(h >>> 21) % HEAD_AI.length] === head && (h >>> 4) % 5 && (h >>> 7) % 7) { n = s; break; } }
  n = n || base; NAMEC.set(key, n); return n; }
// đuôi tên vô hình: mỗi tên cướp băm ra một gương mặt/vóc người khác (paint.js chọn ngoại hình theo tên)
const ZW = ['', '\u200b', '\u200c', '\u200d'];
// đợt 11: mỗi lần lưu, HUD hiện một dấu "đã lưu" nhỏ (người chơi biết tiến độ an toàn khi thoát)
let savedAt = -1e9, savShow = -1e9; const save = () => { persist(); savedAt = performance.now(); };
// đợt 11 – bản đồ thế giới: toạ độ 12 vùng trên khung 1000×600 (đường đi uốn từ tây nam lên đông bắc, Hồi II vòng về phía nam) + kiểu riêng (tiêm một lần)
const AMP = [[92, 470], [196, 352], [322, 444], [388, 272], [520, 352], [604, 206], [724, 300], [812, 148], [900, 270], [866, 430], [718, 500], [548, 520]];
const AMCSS = `.advmap{max-width:1180px}.advmap .am{display:flex;gap:14px;align-items:stretch}.advmap .amv{flex:1 1 auto;min-width:0;position:relative}
.advmap svg{display:block;width:100%;height:auto;max-height:calc(100cqh - 120px)}.advmap .bg{fill:#14110e;stroke:rgba(236,230,218,.18)}.advmap .fr{fill:none;stroke:rgba(236,230,218,.08);stroke-dasharray:2 6}
.advmap .mt{fill:none;stroke:rgba(236,230,218,.16);stroke-width:1.2;stroke-linejoin:round}.advmap .wv{fill:none;stroke:rgba(150,180,200,.2);stroke-width:1.2}
.advmap .rd{fill:none;stroke:rgba(236,230,218,.18);stroke-width:2;stroke-dasharray:3 7;stroke-linecap:round}.advmap .rd.on{stroke:rgba(224,138,110,.55);stroke-dasharray:none}.advmap .rd.sea{stroke-dasharray:1 9;stroke-width:2.6}
.advmap .act{fill:rgba(236,230,218,.36);font:700 11px system-ui,sans-serif;letter-spacing:.32em}.advmap .cmp circle{fill:none;stroke:rgba(236,230,218,.2)}.advmap .cmp path{fill:rgba(236,230,218,.25)}.advmap .cmp text{fill:rgba(236,230,218,.4);font:700 10px system-ui;text-anchor:middle}
.advmap .amn{cursor:pointer;outline:none}.advmap .amn .hit{fill:transparent}.advmap .amn .ring{fill:rgba(10,9,8,.6);stroke:rgba(236,230,218,.5);stroke-width:1.2;transition:stroke .2s}
.advmap .amn .dot{stroke:rgba(10,9,8,.7);stroke-width:1}.advmap .amn .num{fill:#f4eee2;font:700 12px system-ui,sans-serif;text-anchor:middle;pointer-events:none;paint-order:stroke;stroke:rgba(10,9,8,.55);stroke-width:2.5px}
.advmap .amn .nm{fill:rgba(236,230,218,.8);font:400 17px var(--serif,Georgia,serif);letter-spacing:.05em;text-anchor:middle;paint-order:stroke;stroke:#14110e;stroke-width:4px;pointer-events:none}
.advmap .amn.lk .ring{stroke:rgba(236,230,218,.2)}.advmap .amn.lk .nm{fill:rgba(236,230,218,.3)}.advmap .lock{fill:none;stroke:rgba(236,230,218,.4);stroke-width:1.2}
.advmap .crown{fill:#c8a464;stroke:rgba(10,9,8,.6);stroke-width:1}.advmap .sd{fill:#16141a;stroke:rgba(236,230,218,.45);stroke-width:1}.advmap .sd.on{fill:#a894d0}
.advmap .amn:hover .ring,.advmap .amn:focus-visible .ring{stroke:#ece6da}.advmap .amn.sel .ring{stroke:#e08a6e;stroke-width:2.2}.advmap .amn.sel .nm{fill:#ece6da}
.advmap .pulse{fill:none;stroke:#e08a6e;stroke-width:1.4;transform-box:fill-box;transform-origin:center;animation:amP 2.2s ease-out infinite}@keyframes amP{0%{opacity:.9;transform:scale(.9)}100%{opacity:0;transform:scale(2.1)}}
.advmap .ami{flex:0 0 300px;display:flex;flex-direction:column;gap:8px;padding:16px 18px;background:rgba(10,9,8,.55);border:1px solid rgba(236,230,218,.14);border-left:2px solid #e08a6e}
.advmap .amk{font:700 10px system-ui,sans-serif;letter-spacing:.28em;text-transform:uppercase;color:rgba(236,230,218,.45)}.advmap .ami h3{margin:0;font:400 1.35rem var(--serif,Georgia,serif);letter-spacing:.1em;text-transform:uppercase;color:#ece6da}
.advmap .amd{margin:0 0 6px;font:italic 400 .9rem/1.45 var(--serif,Georgia,serif);color:rgba(236,230,218,.72)}.advmap .amr{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid rgba(236,230,218,.08);font-size:.8rem;color:rgba(236,230,218,.55)}
.advmap .amr b{color:#ece6da;font-weight:600;text-align:right;display:grid}.advmap .amr b small{font-weight:400;font-style:italic;color:rgba(236,230,218,.5);font-size:.74rem}.advmap .amr b.ok{color:#c8a464}.advmap .amr b.hot{color:#e08a6e}
.advmap .halo{pointer-events:none}.advmap .arc0{fill:none;stroke:rgba(236,230,218,.08);stroke-width:2.4}.advmap .arc{fill:none;stroke:#c8a464;stroke-width:2.4;stroke-linecap:round;opacity:.8}.advmap .arc.ms{stroke:#e8c878;opacity:1}
.advmap .amc{display:grid;grid-template-columns:1fr auto;gap:6px 10px;padding:8px 0 2px;border-top:1px solid rgba(236,230,218,.08);font-size:.78rem;color:rgba(236,230,218,.55);letter-spacing:.06em;text-transform:uppercase}.advmap .amc b{color:#c8a464}.advmap .amc i{grid-column:1/-1;height:3px;background:rgba(236,230,218,.1)}.advmap .amc u{display:block;height:100%;background:linear-gradient(90deg,#8a6a3a,#d8b46a)}
.advmap .amb{margin-top:auto;padding-top:8px}.advmap .amb .btn{width:100%}
@container vp (max-width:760px) or (max-height:460px){.advmap .ami{flex-basis:230px;padding:10px 12px;gap:4px}.advmap .ami h3{font-size:1.05rem}.advmap .amd{font-size:.78rem}.advmap .amr{padding:3px 0;font-size:.72rem}.advmap svg{max-height:calc(100cqh - 86px)}.advmap .ami{max-height:calc(100cqh - 76px);overflow-y:auto;overscroll-behavior:contain}.advmap .amd,.advmap .amr b small{display:none}.advmap .amk{letter-spacing:.18em}.advmap .amb{position:sticky;bottom:-10px;background:rgba(14,12,10,.96);padding:6px 0 2px}.advmap .amc{padding-top:4px;font-size:.68rem}}
@container vp (max-aspect-ratio:1/1){.advmap .am{flex-direction:column}.advmap .ami{flex-basis:auto}}`;
// đợt 14 – hộp thoại nhập vai: chân dung vẽ từ chính nhân vật, tên in hoa có chân, lời chạy chữ, lựa chọn đánh số (phím 1–9 / chạm)
const DLGCSS = `.ui[data-scr="dlg"]{background:linear-gradient(180deg,rgba(8,7,6,.5) 0%,rgba(8,7,6,.12) 26%,rgba(8,7,6,.82) 58%,rgba(8,7,6,.96) 100%);overflow:hidden}
.advdlg{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;padding:max(12px,var(--sa-t)) max(22px,var(--sa-r)) max(16px,var(--sa-b)) max(22px,var(--sa-l))}
.advdlg .hd{position:absolute;top:max(10px,var(--sa-t));left:max(14px,var(--sa-l));padding:0;margin:0}
.advdlg .dlg{display:flex;gap:24px;align-items:flex-start;width:100%;max-width:1120px;margin:0 auto;animation:dlgIn .32s cubic-bezier(.2,.7,.2,1)}@keyframes dlgIn{from{opacity:0;transform:translateY(14px)}}
.advdlg .dpt{flex:0 0 auto;width:156px;height:156px;position:relative;border:1px solid rgba(236,230,218,.24);background:#0c0b0a;box-shadow:0 14px 40px rgba(0,0,0,.55)}.advdlg .dpt canvas{display:block;width:100%;height:100%}
.advdlg .dpt::after{content:'';position:absolute;left:-1px;right:-1px;bottom:-1px;height:2px;background:#e08a6e}
.advdlg .dbx{flex:1;min-width:0;border-top:1px solid rgba(236,230,218,.16);padding-top:12px}
.advdlg .dk{font:700 10px system-ui,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:rgba(236,230,218,.45)}
.advdlg .dn{font:400 1.65rem var(--serif,Georgia,serif);letter-spacing:.14em;text-transform:uppercase;color:#ece6da;margin:3px 0 8px;text-shadow:0 2px 8px rgba(0,0,0,.6)}
.advdlg .dt{font:italic 400 1.14rem/1.55 var(--serif,Georgia,serif);color:#e8e1d4;min-height:3.2em;margin:0 0 14px;max-width:66ch;cursor:pointer;text-shadow:0 1px 4px rgba(0,0,0,.7)}.advdlg .dt .rw{display:block;margin-top:6px;font:700 .78rem system-ui,sans-serif;font-style:normal;letter-spacing:.12em;text-transform:uppercase;color:#c8a464}
.advdlg .dch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 14px}
.advdlg .dc{display:flex;align-items:center;gap:12px;min-height:50px;text-align:left;padding:8px 12px;background:rgba(16,14,12,.74);border:1px solid rgba(236,230,218,.12);border-left:2px solid rgba(236,230,218,.28);color:#ece6da;font:600 .94rem system-ui,sans-serif;cursor:pointer;transition:background .15s,border-color .15s}
.advdlg .dc:hover,.advdlg .dc:focus-visible{outline:none;background:rgba(34,28,24,.9);border-color:rgba(236,230,218,.3);border-left-color:#e08a6e}
.advdlg .dc.hot{border-left-color:#e08a6e;background:linear-gradient(90deg,rgba(224,138,110,.14),rgba(16,14,12,.74) 60%)}.advdlg .dc.hot .dnum{border-color:#e08a6e;color:#e08a6e}.advdlg .dc.off{opacity:.55}
.advdlg .dnum{flex:0 0 24px;height:24px;display:grid;place-items:center;border:1px solid rgba(236,230,218,.36);font:700 11px system-ui,sans-serif;color:rgba(236,230,218,.75)}
.advdlg .dl{flex:1;min-width:0;display:grid;gap:2px}.advdlg .dl small{font:400 .78rem/1.3 system-ui,sans-serif;color:rgba(236,230,218,.55)}
.advdlg .dc em{font:700 .82rem system-ui,sans-serif;font-style:normal;color:#c8a464;white-space:nowrap;display:flex;align-items:center;gap:5px}.advdlg .dc em .coin{width:12px;height:12px;border-radius:50%;display:inline-block}
@container vp (max-height:460px){.advdlg{padding-bottom:max(8px,var(--sa-b))}.advdlg .dlg{gap:14px}.advdlg .dpt{width:92px;height:92px}.advdlg .dn{font-size:1.12rem;margin:1px 0 4px}.advdlg .dt{font-size:.95rem;line-height:1.42;min-height:2.9em;margin-bottom:8px}.advdlg .dch{gap:5px 10px}.advdlg .dc{min-height:44px;padding:5px 10px;font-size:.84rem;gap:9px}.advdlg .dl small{font-size:.7rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.advdlg .dc em{font-size:.74rem}}
@container vp (max-aspect-ratio:1/1){.advdlg .dch{grid-template-columns:1fr}.advdlg .dpt{width:84px;height:84px}}`;
const DLGV = new Map();
// nút cảm ứng riêng của Phiêu lưu (bình thuốc, tương tác): kí hiệu nét vẽ sẵn ra ảnh, main.js vẽ như mọi nút khác (không emoji)
const BTG = new Map();
function btnG(kind, r, sc, n) { const key = kind + '|' + r.toFixed(2) + '|' + sc + '|' + (n == null ? '' : n); let cv = BTG.get(key); if (cv) return cv; if (BTG.size > 48) BTG.clear();
  const h = r + 3, N = Math.max(8, Math.ceil(h * 2 * sc)); cv = document.createElement('canvas'); cv.width = cv.height = N; cv.h = h; const x = cv.getContext('2d'), k = N / (h * 2); x.setTransform(k, 0, 0, k, N / 2, N / 2);
  const col = n === 0 ? 'rgba(236,230,218,0.4)' : '#ece6da'; glyph(x, kind, 0, n != null ? -r * 0.12 : 0, r * (n != null ? 0.82 : 0.9), col, null, 1.35);
  if (n != null) { x.font = '700 ' + Math.round(r * 0.34) + 'px system-ui, sans-serif'; x.textAlign = 'center'; x.fillStyle = col; x.fillText(String(n), 0, r * 0.66); }
  BTG.set(key, cv); return cv; }
const nid = (f) => f.nid || (f.nid = (parseInt(String(f.id).replace(/\D/g, ''), 10) || 0) + 1); // số thứ tự (f.id là chuỗi 'f12')
const SITE_OF = { wolf: 'pack', slime: 'pool', bat: 'roost', golem: 'dormant', spirit: 'haunt' }, TOKQ = [];
const zwTail = () => ZW[(rnd() * 4) | 0] + ZW[(rnd() * 4) | 0] + ZW[(rnd() * 4) | 0];

// Dữ liệu lưu: thêm trường mới với giá trị mặc định để không làm hỏng bản lưu cũ
const ADEF = () => ({ region: 0, unlocked: 0, lv: 1, xp: 0, boss: {}, bounty: {}, kills: 0, seals: {}, relic: {}, pot: 3, potMax: 3, q: {}, ct: {}, stat: { chests: 0, elites: 0, shrines: 0, events: 0, quests: 0, trials: 0, rescues: 0, secrets: 0 }, trial: {}, sec: {}, mast: {} });
export function advState() {
  if (!S.adv || typeof S.adv !== 'object') S.adv = ADEF();
  const A = S.adv, D = ADEF();
  for (const k in D) if (A[k] == null || typeof A[k] !== typeof D[k]) A[k] = D[k];
  for (const k in D.stat) if (typeof A.stat[k] !== 'number') A.stat[k] = 0;
  const n = REGIONS.length - 1, num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d);
  A.unlocked = num(A.unlocked, 0, n, 0); for (let j = 0; j < n; j++) if (A.boss[j]) A.unlocked = Math.max(A.unlocked, j + 1); /* bản lưu cũ ít vùng hơn: đã hạ trùm vùng cuối cũ thì mở vùng kế */ A.region = num(A.region, 0, A.unlocked, 0); A.lv = num(A.lv, 1, 60, 1); A.xp = num(A.xp, 0, 1e9, 0);
  A.potMax = num(A.potMax, 3, POT_MAX, 3); A.pot = num(A.pot, 0, A.potMax, A.potMax);
  for (const id in A.relic) if (!RELIC[id]) delete A.relic[id];
  for (const k in A.sec) A.sec[k] = num(A.sec[k], 0, 7, 0);
  return A;
}
// hàng của cửa hàng vùng: vùng có danh sách riêng (REGIONS[i].shop, id gốc) thì bán theo danh sách, không thì bán đồ có r === i
const gid = (it) => it.base || it.id;
function inShop(kind, it, i) { const sh = REGIONS[i] && REGIONS[i].shop; return sh ? (sh[kind] || []).includes(kind === 'a' ? it.id : gid(it)) : it.r === i; }
function relicSt(A) { const s = {}; for (const id in A.relic) { const r = RELIC[id], lv = A.relic[id] || 0; if (r) for (const k in r.st) s[k] = (s[k] || 0) + r.st[k] * lv; } return s; }

export class Adventure {
  constructor(api, scene) { this.api = api; this.scene = scene; this.A = advState(); this.coins = []; this.spawnT = 1; this.near = null; this.paused = false; this.deadT = 0; this.bossF = null; this.npcs = []; this.pois = []; this.msgT = 0; this.msg = ''; this.sub = ''; this.buff = null; this.ev = null; this.chat = null; this.loreI = 0; this.sparks = []; this.clangT = 0; this.sites = []; this.barks = []; this.feed = []; this.cine = null; this.seen = {}; this.potCd = 0; this.gateT = 0; this.sinceElite = 0;
    this.under = (c, WX, WY, z) => this.drawWorld(c, WX, WY, z); this.over = (c, WX, WY, z) => this.drawOver(c, WX, WY, z); }
  enter(i, at) {
    const A = this.A; i = Math.max(0, Math.min(A.unlocked, i | 0)); A.region = i; this.ri = i; const R = REGIONS[i], m = MAP[R.map], W = R.len / 2 + 1000 + i * 100; /* vùng rộng hơn để khám phá */ this.R = R; this.W = W;
    const plats = []; for (let x = -W + 1400; x < W - 900; x += 820) { plats.push([x, -150, 180]); if ((x / 820 | 0) % 2) plats.push([x + 300, -250, 150]); }
    this.b = new Battle({ map: R.map, W, noEnd: true, plats, hz: m.hz === 'lava' || m.hz === 'storm' ? null : m.hz, rand: Math.random });
    this.scene.reset(); this.scene.setMap(R.map, this.api.sc());
    this.camp = -W + 1120; this.arena = W - 760;
    const N = ADV_NPC[i];
    this.stalls = [{ k: 'way', x: -W + 90, vi: 'Đá Dịch Chuyển', en: 'Waystone' }, { k: 'smith', x: -W + 240, vi: 'Lò Rèn', en: 'Smithy' }, { k: 'scroll', x: -W + 420, vi: 'Tàng Kinh Các', en: 'Scroll Hall' }, { k: 'armor', x: -W + 600, vi: 'Tiệm Giáp', en: 'Armory' }, { k: 'train', x: -W + 770, vi: 'Võ Đường', en: 'Dojo' }, { k: 'bounty', x: -W + 920, vi: 'Bảng Truy Nã', en: 'Bounty Board' }, { k: 'sage', x: -W + 1050, vi: N.vi, en: N.en }, { k: 'altar', x: W - 300, vi: 'Đài Thách Đấu', en: 'Challenge Altar' }, { k: 'portal', x: W - 80, vi: 'Cổng sang vùng sau', en: 'Gate to next land' }];
    const looks = ['#6a3a2e', '#3a4a5e', '#3e5240', '#5a4a6a', '#7a6a46', '#4a4a52'], NH = ['short', 'tied', 'topknot', 'bun', 'shaved', 'ponytail'], NC = ['#1e1a18', '#2e221a', '#3a2a20', '#5a4a3a', '#8a847a', '#161414', '#4a3022', '#6e6a64'];
    // người trong trại (đợt 9): mỗi người một việc, một dáng, một thân hình; quay sang chào khi người chơi lại gần
    const SK = LOOKS.SKINS, sx = (k) => this.stalls.find((s) => s.k === k).x, ROLE = [['smith', 'smith', -8, 1, 'forge', 'leather', 'wrap', 'full', 'short'], ['scroll', 'scroll', 34, 1, 'staff', 'coat', null, 'goatee', 'topknot'], ['armor', 'armor', 34, 1, 'fist', 'mail', null, 'mustache', 'tied'], ['train', 'trainee', 24, -1, 'fist', 'gi', 'band', null, 'shaved'], ['train', 'master', 76, -1, 'fist', 'gi', null, 'chin', 'bun']];
    this.npcs = ROLE.map(([k, role, dx, face, w, body, head, beard, hair], j) => { const col = looks[(j + i) % looks.length], f = fighter({ w, col, name: npcName('npc' + role + i, body, head), look: { skin: SK[(j * 2 + i) % SK.length], hair, hairC: NC[(j + i) % 8], outfit: col, pants: ['#2a2638', '#3a3226', '#2c3128', '#352a28'][(j + i) % 4], beard: (j + i) % 3 === 2 && beard !== 'full' ? null : beard, mark: null } });
      f.x = sx(k) + dx; f.face = f.work = face; f.stall = k; f.role = role; f.tool = role === 'smith'; return f; });
    const SG = ['sit', 'sit', 'clasp', 'sit', 'arms', 'staff', 'read', 'sit', 'read', 'pick', 'sit', 'staff'][i] || 'staff', fem = i === 0 || i === 2 || i === 10;
    const sage = fighter({ w: SG === 'pick' ? 'pick' : 'staff', col: N.look.outfit, name: npcName('sage' + i, ['leather', 'mail'][i === 9 ? 0 : i === 11 ? 1 : 2] || 'coat', i === 9 ? 'wrap' : i === 5 ? 'conical' : null), look: { ...N.look, pants: '#2a2638', beard: fem ? null : [null, 'long', null, null, 'full', 'stubble', null, 'long', 'goatee', 'stubble', null, 'full'][i], mark: null } });
    sage.face = sage.work = 1; sage.x = this.stalls[6].x + (SG === 'sit' ? -6 : 10); sage.stall = 'sage'; sage.role = 'sage'; sage.sg = SG; sage.tool = SG === 'staff' || SG === 'pick'; this.npcs.push(sage); this.sage = sage;
    for (const f of this.npcs) this.npcInit(f);
    this.coins = []; this.bossF = null; this.ev = null; this.trialN = 0; this.chat = null; this.buff = null; this.evT = 40 + rnd() * 25; this.sinceElite = 0; this.loreI = 0;
    this.makePlayer(at != null ? at : -W + 160, 1); this.p.hp = this.p.maxHp; this.p.en = 60; A.pot = A.potMax;
    this.layPois(); this.layEnc();
    if (!this.entered) { this.entered = true; this.feedAdd('scroll', A.kills || A.lv > 1 ? T('Tiếp tục hành trình · Cấp ', 'Journey resumed · Lv ') + A.lv + T(' · tự động lưu', ' · autosaves') : T('Hành trình bắt đầu · tiến độ tự động lưu', 'Your journey begins · progress autosaves'), '#cfc6b4'); }
    const gap = R.lv - A.lv; this.msgT = 0; this.intro = { t: 0, dur: 5.4, sub: gap >= 3 ? T('Kẻ địch ở đây mạnh hơn bạn nhiều · kinh nghiệm +', 'Enemies here far outclass you · XP +') + Math.round((this.catchUp() - 1) * 100) + '%' : !A.boss[i] ? T('Thu thập ', 'Collect ') + ADV_SEALS[i] + T(' Ấn Trấn Hồn để phá kết giới trùm', ' Soul Seals to break the boss barrier') : '' };
    save();
  }
  // ---------- người trong trại: vòng việc + quay sang chào ----------
  npcInit(f) { const sq = f.role === 'sage' ? { sit: 'sageS', read: 'scroll', arms: 'armor', clasp: 'merchant', pick: 'pick' }[f.sg] || 'sage' : f.role, seq = NSEQ[sq], i0 = (rnd() * seq.length) | 0;
    f.na = { seq: sq, i: i0, t: rnd() * seq[i0][1], p: Float32Array.from(NPOSE[seq[i0][0]]), g: false }; }
  npcStep(dt) {
    const p = this.p; if (this.clangT > 0) this.clangT -= dt;
    const one = (f) => { const A = f.na; if (!A) return; const d = Math.abs(p.x - f.x); if (d > 1500) return;
      const talk = (this.chat && this.chat.f === f && f.role !== 'trainee') || (this.paused && this.near && (this.near.f === f || (this.near.k === f.stall && f.role !== 'trainee' && f.role !== 'smith') || (this.near.k === 'smith' && f.role === 'smith')));
      const g = !p.dead && !f.scared && (talk || d < (f.role === 'smith' ? 70 : f.role === 'trainee' ? 0 : 140));
      if (g !== A.g) { A.g = g; A.i = 0; A.t = 0; }
      const seq = g ? NSEQ[f.role === 'merchant' ? 'greetM' : f.sg === 'sit' ? 'sageS' : f.tool && f.role === 'sage' ? 'greetS' : 'greet'] : NSEQ[A.seq];
      f.face = g ? (p.x < f.x ? -1 : 1) : f.work;
      let s = seq[A.i % seq.length]; A.t += dt; if (A.t >= s[1]) { A.t -= s[1]; A.i = (A.i + 1) % seq.length; if (g && A.i === 0 && seq.length > 1) A.i = seq.length - 1; s = seq[A.i]; if (s[3] && d < 1000) this.npcEv(f, s[3], d); }
      const tg = NPOSE[s[0]], kk = 1 - Math.exp(-s[2] * dt), P = A.p; for (let k = 0; k < 13; k++) P[k] += (tg[k] - P[k]) * kk; };
    for (const f of this.npcs) one(f); for (const q of this.pois) if (q.f) one(q.f);
    // tia lửa đe: rơi theo trọng lực, tắt dần
    const S = this.sparks; for (let k = S.length - 1; k >= 0; k--) { const s = S[k]; s.t += dt; s.vy += 1100 * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.y > -2) { s.y = -2; s.vy *= -0.3; s.vx *= 0.5; } if (s.t > s.l) S.splice(k, 1); }
  }
  npcEv(f, k, d) {
    if (k === 'clang') { const x = f.x + f.face * 60; for (let j = 0; j < 9; j++) this.sparks.push({ x, y: -48, vx: f.face * (40 + rnd() * 220) * (rnd() < 0.3 ? -1 : 1), vy: -160 - rnd() * 300, t: 0, l: 0.35 + rnd() * 0.45 }); if (d < 230 && this.clangT <= 0 && !this.paused) { this.clangT = 2.2; sfx('block'); } }
  }
  // rương, miếu, lão hàng rong rải ngoài đồng
  layPois() {
    const A = this.A, i = this.ri, now = Date.now(), refill = !A.ct[i] || now - A.ct[i] > CHEST_CD || now < A.ct[i];
    this.pois = []; const lo = this.camp + 420, hi = this.arena - 260, used = [];
    const spot = () => { for (let k = 0; k < 30; k++) { const x = lo + rnd() * (hi - lo); if (used.every((u) => Math.abs(u - x) > 260)) { used.push(x); return x; } } const x = lo + rnd() * (hi - lo); used.push(x); return x; };
    if (refill) { A.ct[i] = now; const n = 2 + (i >= 3 ? 1 : 0); for (let k = 0; k < n; k++) this.addChest(spot(), this.chestTier()); }
    if (rnd() < 0.7) this.pois.push({ k: 'shrine', x: spot(), s: pickR(ADV_SHRINES), used: false });
    if (rnd() < 0.4) this.addMerchant(spot());
    // đợt 14 – ba bí mật cố định mỗi vùng (vị trí theo hạt giống vùng): ụ đá chôn hũ, bia cổ, khám thờ ẩn – chỉ lộ ra khi lại gần
    const sm = A.sec[i] || 0; let h = 977 + i * 7919; const r2 = () => ((h = (h * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 3; k++) { let x = lo + (hi - lo) * ([0.16, 0.5, 0.82][k] + (r2() - 0.5) * 0.12); for (const u of used) if (Math.abs(u - x) < 200) x = u + (x >= u ? 200 : -200); used.push(x); this.pois.push({ k: 'secret', x, si: k, kind: ADV_SECRET[i][k][0], found: !!((sm >> k) & 1), t: 9 }); }
  }
  secN(j) { const m = this.A.sec[j] || 0; return (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1); }
  // mức chinh phục vùng: trùm 1 + nhiệm vụ 3 + bí mật 3 + thí luyện 1 = 8 phần
  comp(j) { const A = this.A, N = ADV_NPC[j]; return Math.min(1, A.boss[j] || 0) + Math.min(N.q.length, (A.q[j] && A.q[j].i) || 0) + this.secN(j) + ((A.trial && A.trial[j]) ? 1 : 0); }
  mastN() { let n = 0; for (const k in this.A.mast) if (this.A.mast[k]) n++; return n; }
  mastery() { const A = this.A, i = this.ri; if (A.mast[i] || this.comp(i) < 8) return; if (this.msgT > 0.4) { this.mastQ = 1; return; } this.mastQ = 0; A.mast[i] = 1; const g = 400 + i * 150; addGold(g); sfx('levelup'); this.scene.flash = 0.2; this.scene.flashC = '#e8c070';
    this.toast(T('VÙNG ĐẤT ĐÃ CHINH PHỤC', 'LAND CONQUERED'), 4, '+' + g + T(' vàng · vĩnh viễn +2% máu và sức mạnh trong Phiêu lưu', ' gold · permanent +2% health and power in Adventure')); this.feedAdd('crown', L(this.R) + T(' · chinh phục 100%', ' · 100% conquered'), '#d9b46a'); this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); save(); achCheck(); }
  findSecret(q) {
    const A = this.A, i = this.ri, [kind, vi, en] = ADV_SECRET[i][q.si]; q.found = true; q.t = 0; A.sec[i] = (A.sec[i] || 0) | (1 << q.si); A.stat.secrets = (A.stat.secrets || 0) + 1; const n = this.secN(i), g = Math.round((60 + this.R.lv * 18) * (kind === 0 ? 2.2 : 0.8) * this.gMul());
    this.drop(q.x, g, 5); const push = (k2, id) => this.coins.push({ x: q.x, y: -70, vx: (rnd() - 0.5) * 220, vy: -700, v: 0, t: 0, kind: k2, id });
    if (kind === 0) push('pot'); else if (kind === 1) this.gainXp(Math.round(xpNeed(A.lv) * 0.35)); else { const rid = this.randRelic(true); if (rid) push('relic', rid); else this.drop(q.x, g * 2, 4); }
    sfx('chest2'); this.scene.event({ k: 'aura', x: q.x, y: -50, c: '#d8b064', gold: true }, this.b);
    this.toast(T('BÍ MẬT ', 'SECRET ') + n + ' / 3', 4, P2([vi, en]), true); this.feedAdd('scroll', T('Bí mật vùng ', 'Secrets here ') + n + '/3', '#d9b46a'); save(); achCheck(); this.mastery();
  }
  chestTier(min) { const r = rnd(), i = this.ri; let t = r < 0.08 + i * 0.015 ? 2 : r < 0.4 + i * 0.02 ? 1 : 0; return Math.max(min || 0, t); }
  addChest(x, tier) { this.pois.push({ k: 'chest', x, tier, open: false, t: 0, mimic: tier === 0 && this.ri >= 2 && rnd() < 0.1 }); }
  addMerchant(x) {
    if (this.pois.some((q) => q.k === 'merchant')) return;
    const f = fighter({ w: 'staff', col: '#8a6a3a', name: npcName('merchant', 'vest', 'conical'), look: { skin: '#d8b08a', hair: 'topknot', hairC: '#5a4a3a', outfit: '#6a5236', pants: '#3a2a20', beard: 'goatee', mark: null } }); f.x = x; f.face = f.work = -1; f.stall = 'merchant'; f.role = 'merchant'; this.npcInit(f);
    const pool = ADV_RELICS.filter((r) => r.r <= this.ri && (this.A.relic[r.id] || 0) < 3);
    this.pois.push({ k: 'merchant', x, f, relic: pool.length ? pickR(pool).id : null, map: true, seal: true, vi: 'Lão Hàng Rong', en: 'Wandering Peddler' });
  }
  makePlayer(x, hpPct) {
    const Lo = validLoad(S.loadP, true), spec = playerSpec(Lo, { progress: true, level: this.A.lv, name: S.name || T('Bạn', 'You') });
    const old = this.p; const p = fighter({ ...spec, team: 0, x, face: 1, ctrl: 'human' }); if (old) { this.b.f = this.b.f.filter((f) => f !== old); p.y = old.y; p.face = old.face; p.cd = old.cd; p.en = old.en; p.rage = old.rage; p.fx.heal = old.fx.heal; }
    // bảo vật + chúc phúc của miếu (chỉ trong Phiêu lưu)
    const Rs = this.rs = relicSt(this.A), bf = this.buff && this.buff.t > 0 ? this.buff.id : null;
    p.atkMul *= (1 + (Rs.atk || 0) / 100) * (bf === 'war' ? 1.25 : 1); p.defMul *= Math.max(0.5, 1 - (Rs.def || 0) / 100) * (bf === 'stone' ? 0.75 : 1);
    const mk = 1 + this.mastN() * 0.02; p.atkMul *= mk; p.maxHp = Math.round(p.maxHp * (1 + (Rs.hp || 0) / 100) * mk); p.enMul *= 1 + (Rs.en || 0) / 100; p.spdMul *= 1 + (Rs.spd || 0) / 100;
    p.hp = Math.max(1, p.maxHp * (hpPct == null ? 1 : hpPct)); this.b.f.unshift(p); this.p = p; if (this.api) this.api.current() && (this.api.current().p1 = p);
  }
  focus() { const p = this.p; let n = null, d = 650; for (const f of this.b.f) if (f.team === 1 && !f.dead && Math.abs(f.x - p.x) < d) { d = Math.abs(f.x - p.x); n = f; } return n ? [p, n] : [p]; }
  toast(s, t, sub, q) { this.msg = s; this.msgT = t || 2; this.sub = sub || ''; this.subQ = !!q; }
  float(s, x, y, c) { this.scene.nums.push({ x, y, v: s, life: 1.1, l0: 1.1, c: c || '#ffd34e' }); }
  sealNeed() { return this.A.boss[this.ri] ? 0 : Math.max(0, ADV_SEALS[this.ri] - (this.A.seals[this.ri] || 0)); }
  // đuổi kịp (đợt 11): kém cấp vùng thì kinh nghiệm +15% mỗi cấp (tối đa +60%) – không phải cày lại vùng cũ mới theo kịp
  catchUp() { return 1 + Math.min(0.6, Math.max(0, this.R.lv - this.A.lv) * 0.15); }
  threat() { return 1 + 0.1 * Math.max(0, (this.A.boss[this.ri] || 0) - 1); }
  // ---------- quái ----------
  mkMob(m, x, opt) {
    const R = this.R, i = this.ri, o = opt || {}, elite = !!o.elite, thr = this.threat(), lvA = R.lv + (elite ? 2 : 0) + (o.champ ? 2 : 0);
    const hpK = (0.3 + R.lv * 0.045) * (elite ? 2.4 : 1) * thr * (o.champ ? 1.4 : 1), dmK = (0.4 + R.lv * 0.045) * (elite ? 1.3 : 1) * Math.sqrt(thr);
    let f;
    if (m[0] === 'bandit') { const nm = BANDIT[(rnd() * BANDIT.length) | 0]; f = fighter({ team: 1, x, face: -1, w: m[1], s: m[2] || [], lv: Math.min(10, 1 + Math.floor(R.lv / 2.4) + (elite ? 2 : 0) + (o.champ ? 1 : 0)), hp: hpK, dmgMul: dmK, col: ['#9aa0b5', '#8a6a5a', '#5a6a8a', '#7a5a7a'][(rnd() * 4) | 0], name: L({ vi: nm[0], en: nm[1] }), sc: elite ? 1.1 : 1, slv: Object.fromEntries((m[2] || []).map((s) => [s, Math.min(5, 1 + Math.floor(i / 2))])) }); f.en = 40; }
    else { const B = BEASTS[m[0]]; const bn = R.bn && R.bn[m[0]]; f = fighter({ team: 1, x, face: -1, beast: m[0], lv: Math.min(10, 2 + i + (elite ? 1 : 0)), hp: hpK * 1.5, dmgMul: dmK, col: (R.tint && R.tint[m[0]]) || BCOL[m[0]][i % BCOL[m[0]].length], name: bn ? P2(bn) : L(B), sc: elite ? 1.18 : 1 }); }
    f.name += zwTail(); f.aw = false; if (f.beast) { f.col = mx(f.col, rnd() < 0.5 ? '#000000' : '#ffffff', rnd() * 0.12); f.sc *= 0.94 + rnd() * 0.12; } // mỗi con một vẻ: tên vô hình khác nhau → mặt/vóc khác; thú lệch màu, lệch cỡ
    if (R.mod) { const M = R.mod; if (M.atk) f.atkMul *= M.atk; if (M.def) f.defMul *= M.def; if (M.spd) f.spdMul *= M.spd; } // hệ số riêng của vùng
    f.elite = elite; f.mob = 1; f.home = x; f.aggro = 480 + (f.fly ? 120 : 0) + i * 15; f.ctrl = 'idle'; f.aff = [];
    if (elite) {
      const pool = ADV_AFFIX.filter((a) => a.r <= i && !(a.id === 'giant' && f.beast === 'golem')), n = Math.min(pool.length, (o.nAff || 1 + (i >= 3 ? 1 : 0) + (i >= 6 ? 1 : 0)));
      const fav = R.aff ? pool.filter((a) => R.aff.includes(a.id)) : []; if (fav.length && rnd() < 0.65) f.aff.push(pickR(fav).id); // thuộc tính đặc trưng của vùng
      while (f.aff.length < n) { const a = pickR(pool); if (!f.aff.includes(a.id)) f.aff.push(a.id); }
      for (const id of f.aff) { const s = AFX[id].st || {}; if (s.atk) f.atkMul *= s.atk; if (s.def) f.defMul *= s.def; if (s.spd) f.spdMul *= s.spd; if (s.hp) { f.maxHp = Math.round(f.maxHp * s.hp); f.hp = f.maxHp; } if (s.sc) f.sc *= s.sc; }
      f.affC = AFX[f.aff[0]].c; f.wardT = 2; f.aggro += 120;
      f.seal = this.sealNeed() > 0 && !this.b.f.some((q) => q.seal && !q.dead);
    }
    f.champ = !!o.champ; const nm = elite ? L(AFX[f.aff[0]]) + ' ' + f.name : f.name;
    f.tagN = o.champ ? T('Kẻ Thách Đấu ', 'Challenger ') + f.name : nm; f.tagL = T('CẤP ', 'LV ') + lvA; if (f.fly) f.y = -160; // bảng tên vẽ trong adv.js (drawTags), không dùng f.lvTag của scene.js
    return f;
  }
  // ---------- đợt 9: bãi quái đặt có chủ đích dọc cánh đồng (trại cướp, bầy sói, tổ dơi, tượng đá ngủ, bãi mộ hồn ma, vũng nhớt) ----------
  // càng gần đấu trường càng đông, càng nhiều tinh anh; bãi đã dẹp yên một lúc rồi mới có kẻ khác chiếm lại
  layEnc() {
    const lo = this.camp + 560, hi = this.arena - 320; this.sites = []; this.barks = []; if (hi <= lo) return;
    const n = Math.max(3, Math.round((hi - lo) / 760)), order = []; while (order.length < n) order.push(...this.R.mob.slice().sort(() => rnd() - 0.5)); order.length = n;
    for (let k = 0; k < n; k++) { let x = lo + (k + 0.5) * (hi - lo) / n + (rnd() - 0.5) * 160; for (const q of this.pois) if (Math.abs(q.x - x) < 170) x = q.x + (x >= q.x ? 170 : -170);
      const s = this.mkSite(x, order[k], (k + 0.5) / n); this.sites.push(s);
      if (s.kind === 'camp' && s.depth > 0.3 && rnd() < 0.65) this.addChest(x + 150, s.depth > 0.7 && rnd() < 0.6 ? 1 : 0); } // của cướp giấu sau trại
    this.assignSeals();
  }
  mkSite(x, m, depth) {
    const i = this.ri, kind = m[0] === 'bandit' ? 'camp' : SITE_OF[m[0]] || 'pool', mobs = this.R.mob;
    let n = { camp: 2, pack: 3, pool: 3, roost: 3, dormant: 1, haunt: 2 }[kind] + (depth > 0.55 ? 1 : 0) + (i >= 6 && kind !== 'dormant' ? 1 : 0) - (i === 0 && depth < 0.35 ? 1 : 0); n = Math.max(1, Math.min(5, n));
    const mem = []; if (kind === 'camp') { const bs = mobs.filter((q) => q[0] === 'bandit'); for (let j = 0; j < n; j++) mem.push(j === 0 ? m : pickR(bs)); const hound = mobs.find((q) => q[0] === 'wolf'); if (hound && depth > 0.6 && rnd() < 0.5) mem.push(hound); }
    else for (let j = 0; j < n; j++) mem.push(m);
    if (kind === 'dormant' && depth > 0.5) mem.push(m);
    return { x, kind, mem, depth, el: rnd() < 0.1 + depth * 0.22 + i * 0.01, seal: false, st: 0, ids: [], dead: [], t: 0, re: 80 + rnd() * 50, alert: false, barked: false, heard: false };
  }
  assignSeals() { const need = this.sealNeed(); let k = 0; for (const s of this.sites.slice().sort((u, v) => v.depth - u.depth)) { s.seal = s.st !== 2 && k < need; if (s.seal) k++; } }
  fById(id) { for (const f of this.b.f) if (f.id === id) return f; return null; }
  wakeSite(s, arrive) {
    s.st = 1; s.ids = []; s.alert = false; s.barked = false; s.wait = 0; const n = s.mem.length, away = Math.sign(s.x - this.p.x) || 1;
    s.mem.forEach((m, j) => { if (s.dead.includes(j)) return;
      const off = s.kind === 'camp' ? [-62, 70, -16, 112, 152, -104][j] : (j - (n - 1) / 2) * (s.kind === 'dormant' ? 140 : s.kind === 'roost' ? 95 : 72), lead = j === 0;
      const f = this.mkMob(m, s.x + off, { elite: lead && (s.el || s.seal) }); f.site = s; f.slot = j; f.lead = lead;
      if (s.kind === 'pack' && lead && !f.elite) { f.sc *= 1.1; f.maxHp = Math.round(f.maxHp * 1.35); f.hp = f.maxHp; f.atkMul *= 1.1; f.tagN = T('Đầu Đàn · ', 'Alpha · ') + f.tagN; }
      if (f.elite) f.seal = s.seal && this.sealNeed() > 0;
      f.idle = s.kind === 'camp' ? (m[0] !== 'bandit' ? 'rest' : j === 1 || (WEAPON[m[1]] && WEAPON[m[1]].kind === 'gun') ? 'watch' : 'sit') : { pack: 'prowl', roost: 'roost', dormant: 'statue', haunt: 'drift' }[s.kind] || 'idle';
      if (f.idle === 'sit' || f.idle === 'rest') f.face = s.x + 20 > f.x ? 1 : -1;
      if (f.idle === 'roost') { f.y = f.roostY = -290 - rnd() * 70; f.hoverY = f.y; }
      if (f.idle === 'statue') f.face = rnd() < 0.5 ? 1 : -1;
      // dựng bãi khi người chơi đã đứng ngay đó (dịch chuyển tới, hồi sinh, đứng yên chờ): không hiện ra trước mắt – cả nhóm đi từ ngoài màn hình về chỗ của mình
      if (arrive && f.idle === 'statue') this.b.emit({ k: 'poof', x: f.x, y: -30 }); // tượng đá: trồi lên từ đống đá vụn
      if (arrive && f.idle !== 'statue') { f.x = Math.max(this.camp + 60, Math.min(this.arena - 60, s.x + away * (820 + j * 70))); if (Math.abs(f.x - this.p.x) < 700) f.x = this.p.x + away * (760 + j * 70); f.back = true; f.arr = true; f.face = -away; }
      this.b.add(f); s.ids.push(f.id); });
  }
  siteStep(dt) {
    const p = this.p;
    for (const s of this.sites) { const d = Math.abs(s.x - p.x);
      if (s.st === 0) { if (d < 1250 && !this.bossF) { if (d > 420) this.wakeSite(s); else if ((s.wait = (s.wait || 0) + dt) > 1.2) this.wakeSite(s, true); } }
      else if (s.st === 1) { let live = 0, any = false; for (let k = 0; k < s.ids.length; k++) { const f = this.fById(s.ids[k]); if (f && !f.dead) { live++; if (f.aw) any = true; } else if (f && f.dead && !s.dead.includes(f.slot)) s.dead.push(f.slot); }
        if (!live) { s.st = 2; s.t = 0; this.siteClear(s); }
        else if (!any && d > 1800) { for (const id of s.ids) { const f = this.fById(id); if (f && !f.dead) f.gone = true; } s.st = 0; s.ids = []; } // ra xa: cất đi cho nhẹ máy, quay lại thì dựng lại đúng số còn sống
        else if (!any && !s.heard && s.kind === 'camp' && d < 640 && d > 300 && !p.dead) { s.heard = true; const f = s.ids.map((id) => this.fById(id)).find((q) => q && !q.dead && q.idle === 'sit'); if (f) this.bark(f, P2(pickR(ADV_IDLE)), 3.2, true); } } // nghe lỏm chuyện quanh đống lửa
      else { s.t += dt; if (s.t > s.re && d > 1400) { Object.assign(s, this.mkSite(s.x, pickR(this.R.mob), s.depth)); this.assignSeals(); } } }
  }
  siteClear(s) {
    const R = this.R, g = Math.round((8 + R.lv * 3) * s.mem.length * this.threat() * this.gMul()), xp = Math.round((4 + R.lv * 2) * s.mem.length * this.catchUp());
    if (s.kind === 'camp' || s.kind === 'pack' || s.kind === 'dormant') this.drop(s.x + 20, g, 3);
    this.gainXp(xp); this.feedAdd('blades', T(['Đã dẹp trại cướp', 'Đã đuổi bầy sói', 'Đã dọn vũng nhớt', 'Tổ dơi đã tan', 'Tượng đá đã vỡ', 'Hồn ma đã yên'][['camp', 'pack', 'pool', 'roost', 'dormant', 'haunt'].indexOf(s.kind)] || 'Đã dẹp yên', ['Bandit camp cleared', 'Wolf pack scattered', 'Slime pool cleared', 'Bat roost cleared', 'Golems shattered', 'Spirits laid to rest'][['camp', 'pack', 'pool', 'roost', 'dormant', 'haunt'].indexOf(s.kind)] || 'Area cleared') + ' · +' + xp + ' XP', '#cfc6b4');
    sfx('level');
  }
  // tỉnh giấc: khựng lại một nhịp, quay về phía người chơi, cả bãi cùng tỉnh, kẻ cầm đầu quát
  alertMob(f) {
    const s = f.site; f.aw = true; f.back = false; f.arr = false; f.alertT = (f.idle === 'sit' ? 0.6 : f.idle === 'statue' ? 0.95 : f.idle === 'roost' ? 0.2 : 0.32) + rnd() * 0.3; f.markT = 1.2; f.in.crouch = false;
    if (f.idle === 'statue') { this.b.emit({ k: 'poof', x: f.x, y: -30 }); this.scene.shake = Math.max(this.scene.shake || 0, 5); sfx('stomp'); }
    if (s && !s.alert) { s.alert = true; for (const id of s.ids) { const q = this.fById(id); if (q && q !== f && !q.dead && !q.aw) { q.aw = true; q.alertT = 0.3 + rnd() * 0.55 + (q.idle === 'sit' ? 0.3 : 0); q.markT = 1.2; q.in.crouch = false; if (q.idle === 'statue') this.b.emit({ k: 'poof', x: q.x, y: -30 }); } }
      if (s.kind === 'camp' && !s.barked) { s.barked = true; this.bark(f.beast ? this.fById(s.ids.find((id) => { const q = this.fById(id); return q && !q.beast && !q.dead; })) || f : f, P2(pickR(ADV_BARK)), 1.8); } }
  }
  bark(f, s, t, quiet, keep) { if (!f || (this.barks.length > 2 && !keep)) return; this.barks = this.barks.filter((q) => q.f !== f); this.barks.push({ f, s, t, t0: t, quiet, keep }); }
  feedAdd(g, s, c, key, v) { const F = this.feed; if (key) { const e = F.find((q) => q.key === key && q.t > 0.6); if (e) { e.v += v; e.s = s(e.v); e.t = Math.max(e.t, 3.2); e.pop = 0.25; return; } } F.push({ g, s: key ? s(v) : s, c: c || '#ece6da', key, v, t: 3.6, t0: 3.6, pop: 0.25 }); if (F.length > 6) F.shift(); }
  calmIn(f) { const i = f.in; f.ctrl = 'idle'; f.calm = true; f.lockOn = false; i.mx = 0; i.atk = i.atkH = i.kick = i.kickH = i.hvy = i.hvyH = i.jump = i.block = i.dodge = i.down = i.up = i.crouch = false; i.step = 0; for (let k = 0; k < i.s.length; k++) i.s[k] = false; }
  // hành vi khi chưa phát hiện người chơi
  idleMob(f, dt, p) {
    this.calmIn(f); const i = f.in, t = this.b.t + (nid(f) % 7) * 1.3, h = f.home;
    if (f.back) { if (Math.abs(h - f.x) > 30) i.mx = Math.sign(h - f.x) * (f.arr ? 0.4 : 0.55); else { f.back = false; f.arr = false; f.hp = f.maxHp; if (f.idle === 'sit' || f.idle === 'rest') f.face = f.site && f.site.x + 20 > f.x ? 1 : -1; } return; }
    switch (f.idle) {
      case 'sit': i.crouch = true; f.face = f.site && f.site.x + 20 > f.x ? 1 : -1; break;
      case 'rest': f.face = f.site && f.site.x + 20 > f.x ? 1 : -1; break;
      case 'watch': { const tx = h + Math.sin(t * 0.32) * 95; if (Math.abs(tx - f.x) > 14 && Math.sin(t * 0.7) > -0.4) i.mx = Math.sign(tx - f.x) * 0.24; break; }
      case 'prowl': { const tx = h + Math.sin(t * 0.45) * 70; if (Math.abs(tx - f.x) > 12 && Math.sin(t * 0.9) > -0.2) i.mx = Math.sign(tx - f.x) * 0.3; break; }
      case 'drift': { const tx = h + Math.sin(t * 0.25) * 80; i.mx = Math.abs(tx - f.x) > 10 ? Math.sign(tx - f.x) * 0.2 : 0; f.hoverY = -130 + Math.sin(t * 0.8) * 22; break; }
      case 'roost': f.hoverY = f.roostY + Math.sin(t * 1.6) * 7; if (Math.abs(h - f.x) > 30) i.mx = Math.sign(h - f.x) * 0.3; break;
      case 'roam': i.mx = Math.sign(p.x - f.x) * 0.32; break;
      case 'statue': break;
      default: if (Math.abs(h - f.x) > 30) i.mx = Math.sign(h - f.x) * 0.3;
    }
  }
  mobAI(f, dt, p) {
    if (f.boss) { if (!(this.cine && this.cine.f === f)) { f.ctrl = 'ai'; f.calm = false; } return; }
    const d = Math.abs(f.x - p.x) + Math.abs(f.y - p.y) * 0.4;
    if (f.markT > 0) f.markT -= dt;
    if (!f.aw) { const k = (f.idle === 'sit' ? 0.62 : f.idle === 'statue' ? 0.4 : f.idle === 'roost' ? 0.55 : f.idle === 'roam' ? 1.25 : 1) * (f.site ? 0.8 : 1);
      // bãi bên cạnh đang đánh nhau: bãi này mải việc của mình, chỉ tỉnh khi người chơi tới thật gần hoặc đánh trúng (không kéo hai bãi một lúc)
      const busy = f.site && !f.site.alert && f.site.busy;
      if (!p.dead && (!f.back || f.arr) && (d < f.aggro * k * (busy ? 0.6 : 1) || f.hp < f.maxHp || (f.site && f.site.alert))) this.alertMob(f); else { this.idleMob(f, dt, p); return; } }
    if (f.alertT > 0) { f.alertT -= dt; this.calmIn(f); if (Math.abs(p.x - f.x) > 6) f.face = p.x > f.x ? 1 : -1; if (f.idle === 'roost') f.hoverY = -170; return; }
    // dây buộc: bị kéo quá xa chỗ của mình mà lâu không giao chiến thì bỏ về
    if (!f.wild && f.home != null && Math.abs(f.x - f.home) > 1300 && d > 650 && this.b.t - (f.hitT || 0) > 5) { f.aw = false; f.back = true; if (f.site) f.site.alert = false; this.calmIn(f); return; }
    if (p.dead) { this.calmIn(f); return; }
    f.ctrl = 'ai'; f.calm = false;
  }
  // lượt đánh: chỉ vài kẻ cận chiến áp sát cùng lúc; số còn lại giữ khoảng cách, thủ thế, vờn quanh chờ chỗ hở (không còn cảnh cả bầy dồn một chỗ)
  tokens() {
    const p = this.p, b = this.b, K = 2 + (this.ri >= 5 ? 1 : 0) + (this.ev && this.ev.k === 'moon' ? 1 : 0), Q = TOKQ; Q.length = 0;
    for (const f of b.f) if (f.mob && !f.dead && !f.boss && f.ctrl === 'ai' && !f.fly && f.w.kind !== 'gun' && f.beast !== 'spirit') Q.push(f);
    if (Q.length <= K) { for (const f of Q) f.tok = 1; return; }
    for (const f of Q) f.tk = Math.abs(f.x - p.x) - (f.tok ? 90 : 0) - (b.t - (f.hitT || -9) < 1.6 ? 160 : 0) - (f.elite ? 40 : 0) - (f.st === 'atk' || f.st === 'hit' || f.st === 'down' ? 1e4 : 0);
    Q.sort((u, v) => u.tk - v.tk);
    for (let j = 0; j < Q.length; j++) { const f = Q[j]; f.tok = j < K ? 1 : 0; if (f.tok || !(f.st === 'idle' || f.st === 'run' || f.st === 'block')) continue;
      this.calmIn(f); const dx = p.x - f.x, d = Math.abs(dx), s = Math.sign(dx) || 1, want = 235 + (nid(f) % 3) * 45, i = f.in;
      i.mx = d < want - 50 ? -s * 0.42 : d > want + 60 ? s * 0.55 : Math.sin(b.t * 1.3 + nid(f) * 1.7) * 0.26; f.lockOn = true; f.target = p;
      if (!f.beast && d < 320 && Math.sin(b.t * 0.8 + nid(f)) > 0.1) { i.block = true; i.mx *= 0.5; } }
  }
  spawnMob(force) {
    const b = this.b, p = this.p, R = this.R, i = this.ri, lo = this.camp + 150, hi = this.arena - 60; if (hi <= lo) return;
    const dir = p.x < (lo + hi) / 2 ? 1 : p.face; let x = p.x + dir * (880 + rnd() * 220); if (x < lo || x > hi) x = p.x - dir * (880 + rnd() * 220); if (x < lo || x > hi || Math.abs(x - p.x) < 760) return; // xuất hiện ngoài màn hình rồi đi tới
    const pity = this.sinceElite >= (this.sealNeed() ? 6 : 14), elite = force === 'elite' || pity || rnd() < 0.06 + i * 0.008;
    const f = this.mkMob(R.mob[Math.floor(rnd() * R.mob.length)], x, { elite }); f.idle = 'roam'; f.wild = true; if (f.fly) f.y = -200; b.add(f); this.sinceElite = elite ? 0 : this.sinceElite + 1; return f;
  }
  spawnBoss(tier) {
    const R = this.R, i = this.ri, [, w, s, vi, en] = R.boss, b = this.b;
    const f = fighter({ team: 1, x: this.W - 160, face: -1, w, s, lv: Math.min(10, 3 + i + tier), hp: 2.2 + i * 0.32 + tier * 0.55, dmgMul: 0.5 + i * 0.075 + tier * 0.1, sc: 1.2, boss: true, col: mx(calm(MAP[R.map].sky[2], 0.55), '#2a2420', 0.25), name: Hub.lang() === 'en' ? en : vi, slv: Object.fromEntries(s.map((k) => [k, Math.min(5, 1 + Math.floor((i + tier) / 2))])), look: { skin: ['#e8b98f', '#c98d63', '#dcae86', '#b27a52'][i % 4], hair: ['topknot', 'long', 'tied', 'undercut'][i % 4], hairC: ['#2a2420', '#1a1614', '#6e6a64', '#3a2a20'][i % 4], outfit: mx(calm(MAP[R.map].sky[2], 0.55), '#2a2420', 0.3), pants: '#1a1626' }, gear: [['h0', 'b1', 'f1'], ['h1', 'b1', 'f1'], ['h2', 'b2', 'f2'], ['h3', 'b3', 'f3'], ['h4', 'b4', 'f3'], ['h5', 'b5', 'f5'], ['h6', 'b6', 'f5'], ['h7', 'b7', 'f7']][Math.min(i, 7)] });
    f.en = 60; f.mob = 1; f.bossTier = tier; f.aff = []; f.tagN = f.name; f.tagL = T('CẤP ', 'LV ') + (R.lv + 3 + tier * 2) + (tier ? ' · +' + tier : ''); f.aw = true; /* cấp hiển thị cùng thang cấp vùng với quái thường */ if (!tier) f.x = this.W - 40; b.add(f); this.bossF = f;
    // dẫn nhập: trùm bước ra, khung điện ảnh, tên + danh hiệu, một câu nói (lần đầu); bậc thách đấu: ngắn, không khoá điều khiển
    const full = !tier && !this.seen[i]; this.seen[i] = 1; this.cine = { f, t: 0, dur: full ? 3.8 : 1.5, full, line: ADV_BOSSLINE[i] || ADV_BOSSLINE[0] }; if (tier) this.toast(T('THÁCH ĐẤU · BẬC ', 'CHALLENGE · TIER ') + tier, 2, f.name); sfx('round'); this.scene.shake = tier ? 6 : 3;
  }
  // ---------- sự kiện ngẫu nhiên ngoài đồng ----------
  startEvent() {
    const i = this.ri, p = this.p, opts = [['ambush', 3], ['cache', 2], ['merchant', this.pois.some((q) => q.k === 'merchant') ? 0 : 1.5], ['moon', i >= 1 ? 2 : 0], ['champ', i >= 1 ? 2 : 0.5], ['rescue', this.pois.some((q) => q.k === 'traveler') ? 0 : 2]];
    let tot = 0; for (const o of opts) tot += o[1]; let r = rnd() * tot, k = 'ambush'; for (const o of opts) { if ((r -= o[1]) < 0) { k = o[0]; break; } }
    const ahead = (d) => Math.max(this.camp + 300, Math.min(this.arena - 200, p.x + p.face * d)); this.A.stat.events++;
    if (k === 'ambush') { const n = 3 + Math.floor(Math.min(i, 8) / 3), ids = []; for (let j = 0; j < n; j++) { const side = j % 2 ? 1 : -1, x = Math.max(this.camp + 80, Math.min(this.arena - 40, p.x + side * (720 + rnd() * 160 + j * 40))); const f = this.mkMob(pickR(this.R.mob), x, { elite: j === 0 && i >= 2 }); f.ctrl = 'ai'; f.aggro = 2000; f.wild = true; f.idle = 'roam'; this.b.add(f); ids.push(f.id); }
      this.ev = { k, ids, t: 90 }; this.toast(T('PHỤC KÍCH!', 'AMBUSH!'), 2.2, T('Hạ hết bọn chúng để nhận rương thưởng', 'Defeat them all for a reward chest')); sfx('round'); }
    else if (k === 'cache') { const x = ahead(650); this.addChest(x, 2); this.toast(T('Có ánh vàng lấp lánh phía trước…', 'Something golden glints ahead…'), 2.6, T('Một Rương Vàng đã lộ ra', 'A Golden Chest has surfaced')); sfx('coin'); }
    else if (k === 'merchant') { this.addMerchant(ahead(520)); sfx('peddler'); this.toast(T('Lão Hàng Rong ghé qua', 'A peddler wanders by'), 2.4, T('Ông ta bán bình thuốc, bảo vật và bản đồ kho báu', 'He sells potions, relics and treasure maps')); }
    else if (k === 'rescue') { const x = ahead(820); if (Math.abs(x - p.x) < 600) { this.evT = 8; this.A.stat.events--; return; } this.startRescue(x); }
    else if (k === 'moon') { this.ev = { k, t: 45 }; sfx('moon'); this.toast(T('TRĂNG MÁU', 'BLOOD MOON'), 2.6, T('Tinh anh xuất hiện dày đặc · vàng ×1.5 trong 45 giây', 'Elites swarm · gold ×1.5 for 45 seconds')); sfx('aura'); this.scene.flash = 0.2; this.scene.flashC = '#a8302a'; }
    else { const bt = this.R.mob.filter((m) => m[0] === 'bandit'), m = bt.length ? pickR(bt) : ['bandit', 'katana'], f = this.mkMob(m, ahead(560), { elite: true, champ: true, nAff: 2 + (i >= 4 ? 1 : 0) }); f.ctrl = 'ai'; f.aggro = 1400; f.wild = true; this.b.add(f);
      this.toast(T('KẺ THÁCH ĐẤU', 'A CHALLENGER'), 2.6, '“' + P2(pickR(ADV_TAUNT)) + '”'); sfx('round'); }
  }
  // ---------- mỗi bước ----------
  preStep(dt) {
    const b = this.b, p = this.p, A = this.A;
    if (this.epiT > 0 && (this.epiT -= dt) <= 0) { this.epilogue(); return; }
    if (this.intro && (this.intro.t += dt) > this.intro.dur) this.intro = null;
    if (this.msgT > 0) this.msgT -= dt; else if (this.mastQ) this.mastery(); if (this.potCd > 0) this.potCd -= dt; if (this.gateT > 0) this.gateT -= dt;
    if (this.chat && (this.chat.t -= dt) <= 0) this.chat = null;
    // chết: hồi sinh ở trại, mất 10% vàng
    if (p.dead) { this.deadT += dt; if (this.deadT > 2.2) { this.deadT = 0; const lost = Math.floor(S.gold * 0.1); addGold(-lost); for (const f of b.f) if (f.mob && !f.boss) f.gone = true; for (const s of this.sites) if (s.st === 1) { s.st = 0; s.ids = []; s.alert = false; } this.barks = []; this.cine = null; this.pois = this.pois.filter((q) => !(q.k === 'traveler' && !q.saved)); if (this.bossF) { this.bossF.gone = true; this.bossF = null; } this.ev = null; this.buff = null; A.pot = A.potMax; this.makePlayer(-this.W + 160, 1); this.toast(T('Bạn đã gục ngã…', 'You fell…'), 3, T('Mất ', 'Lost ') + lost + T(' vàng · hồi sinh ở trại', ' gold · revived at camp')); } return; }
    if (this.cine) { const C = this.cine, f = C.f; C.t += dt;
      if (f.dead || !b.f.includes(f)) this.cine = null;
      else { this.calmIn(f); if (Math.abs(p.x - f.x) > 6) f.face = p.x < f.x ? -1 : 1; if (C.t < C.dur - 1.3 && Math.abs(f.x - p.x) > 430) f.in.mx = Math.sign(p.x - f.x) * 0.42;
        if (C.full) { const q = p.in; q.mx = 0; q.atk = q.kick = q.hvy = q.jump = q.dodge = q.block = false; for (let k = 0; k < q.s.length; k++) q.s[k] = false; }
        if (!C.said && C.t > (C.full ? 1.3 : 0.3)) { C.said = true; this.bark(f, P2(C.line.intro), C.full ? 2.9 : 2.2, false, true); if (C.full) this.scene.shake = 8; }
        if (C.t >= C.dur || (!C.full && b.t - (f.hitT || -9) < 0.1)) { this.cine = null; f.ctrl = 'ai'; f.calm = false; } } }
    // trùm ba giai đoạn (đợt 11): ≤60% máu – gầm lên, khiên khí ngắn, đánh nhanh và nặng hơn; ≤30% – liều mạng: bùng nộ, gọi hai thuộc hạ (từ vùng 3), câu nói riêng
    { const bf = this.bossF; if (bf && !bf.dead && !this.cine) { const k = bf.hp / bf.maxHp;
      if (!bf.half && k < 0.6) { bf.half = true; bf.phase = 2; this.bark(bf, P2((ADV_BOSSLINE[this.ri] || ADV_BOSSLINE[0]).half), 2.6, false, true); this.scene.flash = 0.14; this.scene.flashC = '#e08a6e'; this.scene.shake = Math.max(this.scene.shake || 0, 7);
        bf.atkMul *= 1.12; bf.spdMul *= 1.08; bf.en = 100; bf.fx.shield = Math.max(bf.fx.shield || 0, 1.6); bf.fx.shieldHp = Math.max(bf.fx.shieldHp || 0, bf.maxHp * 0.05); b.emit({ k: 'aura', x: bf.x, y: bf.y - 70, c: '#c8503a' }); sfx('aura'); this.feedAdd('crown', T('Trùm nổi giận · giai đoạn II', 'The boss rages · phase II'), '#e08a6e'); }
      else if (bf.half && !bf.last && k < 0.3) { bf.last = true; bf.phase = 3; this.bark(bf, P2(ADV_LAST[(this.ri + (bf.bossTier || 0)) % ADV_LAST.length]), 2.4, false, true); this.scene.flash = 0.18; this.scene.flashC = '#c8503a'; this.scene.shake = Math.max(this.scene.shake || 0, 9);
        bf.rage = 100; bf.en = 100; b.emit({ k: 'aura', x: bf.x, y: bf.y - 70, c: '#e8702a' }); sfx('phase');
        if (this.ri >= 2) { const pool = this.R.mob.filter((m) => m[0] === 'bandit'); for (let j = 0; j < (this.ri >= 6 ? 2 : 1); j++) { const m = this.mkMob(pool.length ? pickR(pool) : pickR(this.R.mob), Math.max(this.arena + 60, Math.min(this.W - 60, p.x + (j ? 1 : -1) * 620)), {}); m.ctrl = 'ai'; m.aggro = 2000; m.wild = true; m.minion = true; b.emit({ k: 'poof', x: m.x, y: -30 }); m.tagN = T('Thuộc Hạ · ', 'Minion · ') + m.tagN; this.b.add(m); } }
        this.feedAdd('crown', T('Giai đoạn cuối · trùm liều mạng', 'Final phase · the boss goes all in'), '#e08a6e'); } } }
    // chúc phúc của miếu
    if (this.buff) { this.buff.t -= dt; if (this.buff.id === 'spring') { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.025 * dt); p.en = Math.min(100, p.en + 6 * dt); } if (this.buff.t <= 0) { const id = this.buff.id; this.buff = null; if (id === 'war' || id === 'stone') this.makePlayer(p.x, p.hp / p.maxHp); return; } }
    // quái thức dậy khi thấy người chơi; thuộc tính của tinh anh (bãi kề một bãi đang đánh nhau: 'busy' – tính một lần mỗi khung)
    { const SS = this.sites; for (const s of SS) s.busy = false; for (const o of SS) if (o.alert && o.st === 1) for (const s of SS) if (s !== o && Math.abs(o.x - s.x) < 1000) s.busy = true; }
    let alive = 0; for (const f of b.f) { if (!f.mob || f.dead) continue; if (!f.boss) alive++; this.mobAI(f, dt, p);
      if (!f.boss && f.x < this.camp + 40) { f.x = this.camp + 40; f.vx = Math.max(0, f.vx); }
      if (f.aff && f.aff.length) {
        if (f.aff.includes('regen') && b.t - (f.hitT || 0) > 2.5) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.025 * dt);
        if (f.aff.includes('ward') && (f.wardT -= dt) <= 0) { f.wardT = 12; f.fx.shield = 6; f.fx.shieldHp = f.maxHp * 0.18; b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: AFX.ward.c }); }
        if (f.aff.includes('summon') && !f.summoned && f.hp < f.maxHp * 0.5) { f.summoned = true; for (let j = 0; j < 2; j++) { const m = this.mkMob(pickR(this.R.mob.filter((q) => q[0] !== 'bandit').concat([['slime']])), Math.max(this.camp + 60, f.x + (j ? 90 : -90))); m.ctrl = 'ai'; m.aggro = 1500; m.wild = true; b.add(m); } b.emit({ k: 'aura', x: f.x, y: f.y - 70, c: AFX.summon.c }); b.emit({ k: 'text', s: 'TRIỆU HỒN!', en: 'SUMMON!', x: f.x, y: f.y - 200, c: AFX.summon.c }); } } }
    this.tokens();
    // sự kiện
    const field = p.x > this.camp && p.x < this.arena && !this.bossF;
    if (this.ev) { const e = this.ev; e.t -= dt;
      if (e.k === 'trial') this.trialStep(e, dt);
      else if (e.k === 'rescue') this.rescueStep(e);
      else if (e.k === 'ambush' && !b.f.some((f) => e.ids.includes(f.id) && !f.dead)) { this.ev = null; this.addChest(Math.max(this.camp + 100, Math.min(this.arena - 80, p.x + p.face * 140)), 1); this.toast(T('Đã phá vòng vây!', 'Ambush broken!'), 2.2, T('Một Rương Sắt rơi xuống', 'An Iron Chest drops nearby')); sfx('level'); }
      else if (e.t <= 0) this.ev = null; }
    else if (field) { this.evT -= dt; if (this.evT <= 0) { this.evT = 55 + rnd() * 35 - this.ri * 2; this.startEvent(); } }
    this.siteStep(dt); for (const q of this.barks) q.t -= dt; if (this.barks.length && this.barks[0].t <= 0) this.barks = this.barks.filter((q) => q.t > 0 && (!q.f.dead || q.keep));
    // kẻ lang thang: thỉnh thoảng một tên đi dọc đường về phía người chơi (cánh đồng không bao giờ chết hẳn); trăng máu gọi thêm tinh anh
    this.spawnT -= dt; if (this.spawnT <= 0) { const moon = this.ev && this.ev.k === 'moon'; this.spawnT = moon ? 6 + rnd() * 4 : 18 + rnd() * 14 - Math.min(8, this.ri * 0.6); let aw = 0, wn = 0; for (const f of b.f) if (f.mob && !f.dead && !f.boss) { if (f.aw) aw++; if (f.idle === 'roam') wn++; } if (field && wn < (moon ? 3 : 2) && aw < 3) this.spawnMob(moon ? 'elite' : 0); }
    // suối hồi máu trong trại, bình thuốc đầy lại
    if (p.x < this.camp) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.12 * dt); p.en = Math.min(100, p.en + 10 * dt); if (A.pot < A.potMax) { A.pot = A.potMax; this.float(T('Thuốc ', 'Potions ') + A.pot + '/' + A.potMax, p.x, p.y - 170, '#b8c8a8'); save(); } }
    // bình thuốc: X / 5 / nút 🧪
    if (Input.key('KeyX') || Input.key('Digit5') || Input.key('Numpad5') || Touch.tapped.has('0pot')) this.drink();
    // kết giới đấu trường trùm: cần đủ Ấn Trấn Hồn
    const st = A.boss[this.ri] || 0, locked = this.sealNeed() > 0;
    if (locked && p.x > this.arena - 30) { p.x = this.arena - 30; p.vx = Math.min(0, p.vx); if (this.gateT <= 0) { this.gateT = 4; sfx('err'); this.toast(T('Kết giới chặn đường', 'A barrier blocks the way'), 2.4, T('Cần thêm ', 'Need ') + this.sealNeed() + T(' Ấn Trấn Hồn — hạ tinh anh ★ hoặc mở rương', ' more Soul Seals — defeat ★ elites or open chests')); } }
    if (!st && !locked && !this.bossF && p.x > this.arena + 60) this.spawnBoss(0);
    if (this.bossF && !this.bossF.dead && p.x < this.arena) { p.x = this.arena; p.vx = Math.max(0, p.vx); }
    if (!st && !this.bossF && p.x > this.W - 200) { p.x = this.W - 200; }
    // tương tác
    this.near = null;
    for (const s of this.stalls) if (Math.abs(p.x - s.x) < 70 && p.y > -60) { if ((s.k === 'altar' || s.k === 'portal') && (!st || this.bossF || (this.ev && this.ev.k === 'trial'))) continue; this.near = s; break; }
    if (!this.near) for (const q of this.pois) if (Math.abs(p.x - q.x) < 70 && p.y > -60 && !(q.k === 'chest' && q.open) && !(q.k === 'shrine' && q.used) && !(q.k === 'traveler' && (q.paid || !q.saved)) && !(q.k === 'secret' && q.found)) { this.near = q; break; }
    this.touchBtns();
    Input.nearAct = !!this.near;
    if (this.near && Input.interact()) { p.in.s[3] = false; this.open(this.near); }
    // lời nói vu vơ của người trong trại
    if (!this.chat && rnd() < dt * 0.35) { for (const f of this.npcs.concat(this.pois.filter((q) => q.f).map((q) => q.f))) if (Math.abs(f.x - p.x) < 260 && f !== this.sage) { const L2 = ADV_CHAT[f.stall]; if (L2) { this.chat = { f, s: P2(pickR(L2)), t: 3.2 }; break; } }
      if (!this.chat && Math.abs(this.sage.x - p.x) < 300) this.chat = { f: this.sage, s: P2(A.boss[this.ri] && ADV_WON[this.ri] ? ADV_WON[this.ri] : ADV_NPC[this.ri].hi), t: 3.6 }; }
  }
  touchBtns() {
    const vw = this.api.vw(), vh = this.api.vh(), bs = Touch.btns, A = this.A;
    const set = (id, want, x, y, r, label) => { let b = bs.find((q) => q.id === id); if (want && !b) { b = { id, side: 0, x, y, r, label }; bs.push(b); } if (!want && b) bs.splice(bs.indexOf(b), 1); if (b) { b.x = x; b.y = y; b.r = r; b.label = label; } };
    set('act', !!this.near, vw / 2, vh - 150, 40, '');
    { const at = bs.find((q) => q.id === 'atk' && q.side === 0), Rc = at ? at.r / 52 : 0; // bình thuốc: ô trống phía trên vòng chiêu (theo cụm nút, không chạm đĩa nào)
      if (at && Rc * 52 > 0 && Touch.sides === 1) set('pot', Touch.on && A.potMax > 0, at.x - 184 * Rc, at.y - 216 * Rc, 28 * Rc, '');
      else set('pot', Touch.on && A.potMax > 0, vw - 46, vh - 374, 30, ''); }
    // kí hiệu nút: bình thuốc + số bình còn lại; nút tương tác đổi theo thứ ở gần (rương, miếu, cổng, trò chuyện)
    const sc = this.api.sc ? this.api.sc() : 1, nk = this.near && this.near.k;
    for (const b of bs) { if (b.id !== 'pot' && b.id !== 'act') continue; const held = Touch.held && Touch.held.has(b.key || (b.key = b.side + b.id)), r = b.r * (held ? 0.94 : 1);
      b.spG = b.id === 'pot' ? btnG('flask', r, sc, A.pot) : btnG(nk === 'chest' ? 'chest' : nk === 'secret' ? 'relic' : nk === 'shrine' ? 'shrine' : nk === 'portal' || nk === 'way' ? 'gate' : nk === 'altar' ? 'crown' : nk === 'bounty' ? 'board' : 'talk', r, sc); b.spGr = r; b.spGSC = sc; }
  }
  drink() {
    const p = this.p, A = this.A; if (p.dead || this.potCd > 0) return;
    if (A.pot <= 0) { this.potCd = 0.6; sfx('err'); this.float(T('Hết thuốc', 'No potions'), p.x, p.y - 170, '#e08a6e'); return; }
    if (p.hp >= p.maxHp) { this.potCd = 0.4; this.float(T('Máu đã đầy', 'Health is full'), p.x, p.y - 170, '#cfc6b4'); return; }
    A.pot--; this.potCd = 1.2; const h = Math.round(p.maxHp * 0.25 * (1 + (this.rs.pot || 0) / 100)); p.hp = Math.min(p.maxHp, p.hp + h); p.fx.heal = Math.max(p.fx.heal, 2.5);
    this.scene.event({ k: 'aura', x: p.x, y: p.y - 70, c: '#9ab890' }, this.b); this.float('+' + h, p.x, p.y - 170, '#a8c8a0'); sfx('heal'); save();
  }
  postStep(dt) {
    const p = this.p, b = this.b, A = this.A; this.npcStep(dt);
    for (const f of b.f) if (f.calm) f.ctrl = 'ai';
    for (const e of this.feed) { e.t -= dt; e.pop -= dt; } if (this.feed.length && this.feed[0].t <= 0) this.feed = this.feed.filter((e) => e.t > 0); // mô phỏng xong: vẽ như đấu sĩ máy (paint.js chọn ngoại hình theo ctrl)
    // vật phẩm rơi: vàng, Ấn, bảo vật, bình thuốc
    for (const c of this.coins) { c.vy += 1800 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.y > -8) { c.y = -8; c.vy *= -0.35; c.vx *= 0.7; } c.t += dt;
      const dx = p.x - c.x, dy = (p.y - 60) - c.y, d = Math.hypot(dx, dy) || 1; if (c.t > (c.kind ? 0.7 : 0.35) && d < (c.kind ? 260 : 190) && !p.dead) { c.x += dx / d * 900 * dt; c.y += dy / d * 900 * dt; }
      if (d < 40 && c.t > 0.3 && !p.dead) { c.got = 1; this.pickup(c); } }
    this.coins = this.coins.filter((c) => !c.got && (c.t < 30 || c.kind));
    for (const f of b.f) if (f.mob && f.dead && f.deadT > 2.2) f.gone = true;
    for (const q of this.pois) { if ((q.k === 'chest' && q.open) || (q.k === 'secret' && q.found)) q.t += dt; if (q.leaveT > 0 && (q.leaveT -= dt) <= 0) q.gone = true; }
    if (this.pois.some((q) => q.gone)) this.pois = this.pois.filter((q) => !q.gone);
    this.pois = this.pois.filter((q) => !(q.k === 'chest' && q.open && q.t > 10));
  }
  pickup(c) {
    const p = this.p, A = this.A, i = this.ri;
    if (!c.kind) { addGold(c.v); this.feedAdd('coin', (v) => '+' + v + T(' vàng', ' gold'), '#d9b46a', 'gold', c.v); sfx('coin'); return; }
    if (c.kind === 'seal') { A.seals[i] = (A.seals[i] || 0) + 1; const need = this.sealNeed(); this.toast(T('Ấn Trấn Hồn ', 'Soul Seal ') + Math.min(ADV_SEALS[i], A.seals[i]) + '/' + ADV_SEALS[i], 2.6, need ? T('Còn ', 'Need ') + need + T(' ấn nữa để phá kết giới trùm', ' more to break the boss barrier') : T('Kết giới trùm đã yếu đi — hãy tiến về đấu trường', 'The boss barrier weakens — head for the arena')); sfx('seal'); this.feedAdd('seal', T('Ấn Trấn Hồn ', 'Soul Seal ') + Math.min(ADV_SEALS[i], A.seals[i]) + '/' + ADV_SEALS[i], '#b8a6dc'); this.scene.event({ k: 'aura', x: p.x, y: p.y - 70, c: '#9a86c8' }, this.b); save(); return; }
    if (c.kind === 'relic') { this.grantRelic(c.id); return; }
    if (c.kind === 'pot') { if (A.pot < A.potMax) { A.pot++; this.feedAdd('flask', T('Bình thuốc +1 · ', 'Potion +1 · ') + A.pot + '/' + A.potMax, '#b8c8a8'); } else { addGold(30 + i * 20); this.feedAdd('flask', T('Bầu đầy · đổi lấy ', 'Belt full · sold for ') + (30 + i * 20) + T(' vàng', ' gold'), '#d9b46a'); } sfx('buy'); save(); }
  }
  grantRelic(id) {
    const A = this.A, r = RELIC[id]; if (!r) return; const lv = A.relic[id] || 0;
    if (lv >= 3) { const g = 200 + this.ri * 120; addGold(g); this.toast(L(r) + ' ' + T('đã tối đa', 'is maxed'), 2.2, '+' + g + T(' vàng', ' gold')); return; }
    A.relic[id] = lv + 1; this.toast(L(r) + (lv ? ' · ' + T('Cấp ', 'Lv ') + (lv + 1) : ''), 3, (lv ? T('Bảo vật mạnh lên: ', 'Relic empowered: ') : T('Bảo vật mới: ', 'New relic: ')) + L({ vi: r.d, en: r.de }) + (lv ? ' ×' + (lv + 1) : ''));
    sfx('relic'); this.feedAdd('relic', L(r) + (lv ? ' · ' + T('Cấp ', 'Lv ') + (lv + 1) : ''), calm(r.c, 0.3)); this.scene.event({ k: 'aura', x: this.p.x, y: this.p.y - 70, c: r.c, gold: true }, this.b); const pct = this.p.hp / this.p.maxHp; this.makePlayer(this.p.x, pct); save(); achCheck();
  }
  randRelic(boost) { const A = this.A, pool = ADV_RELICS.filter((r) => r.r <= this.ri && (A.relic[r.id] || 0) < 3); if (!pool.length) return null; const w = pool.map((r) => (A.relic[r.id] ? 1 : 3) + (boost && r.r === this.ri ? 2 : 0)); let t = w.reduce((a, b) => a + b, 0) * rnd(); for (let k = 0; k < pool.length; k++) if ((t -= w[k]) < 0) return pool[k].id; return pool[0].id; }
  // đồ chưa có của cửa hàng vùng này: vũ khí / chiêu / giáp
  randGear() {
    const i = this.ri, L2 = [...WEAPONS.filter((w) => inShop('w', w, i) && w.price && !owns('w', w.id)).map((w) => ['w', w]), ...SKILLS.filter((k) => inShop('s', k, i) && k.price && !owns('s', k.id)).map((k) => ['s', k]), ...ARMORS.filter((a) => inShop('a', a, i) && !owns('a', a.id)).map((a) => ['a', a])];
    if (!L2.length) return null; const armor = L2.filter((x) => x[0] === 'a'); return armor.length && rnd() < 0.35 ? pickR(armor) : pickR(L2);
  }
  gMul() { return (1 + (this.rs.gold || 0) / 100) * (this.buff && this.buff.id === 'fortune' ? 1.6 : 1) * (this.ev && this.ev.k === 'moon' ? 1.5 : 1); }
  qTick(k, f) {
    const A = this.A, i = this.ri, N = ADV_NPC[i], qs = A.q[i]; if (!qs || !qs.on) return; const Q = N.q[qs.i]; if (!Q || Q.k !== k || qs.got >= Q.n) return;
    if (k === 'kill' && f && !(Q.t === 'bandit' ? !f.beast : f.beast === Q.t)) return;
    qs.got++; if (qs.got >= Q.n) { this.toast(T('Nhiệm vụ hoàn thành', 'Quest complete'), 2.6, T('Về trại gặp ', 'Return to ') + L(N)); sfx('level'); } else this.feedAdd('scroll', this.qName(Q) + '  ' + qs.got + '/' + Q.n, '#cfc6b4');
  }
  // trúng đòn: thuộc tính tinh anh, bảo vật hút máu / phản đòn (main.js gọi cho mọi sự kiện 'hit' trong Phiêu lưu)
  onHit(e) {
    const b = this.b, p = this.p; if (!e || !p) return; const d = b.f.find((q) => q.id === e.f), a = e.by != null ? b.f.find((q) => q.id === e.by) : null; if (!d) return; const dmg = e.dmg || 0, Rs = this.rs || {};
    if (d.aff) d.hitT = b.t;
    if (a && a.aff && a.aff.length && d === p) {
      if (a.aff.includes('vamp') && !a.dead) a.hp = Math.min(a.maxHp, a.hp + dmg * 0.35);
      if (a.aff.includes('burn')) { p.fx.burn = Math.max(p.fx.burn, 2); p.fx.burnDps = Math.max(p.fx.burnDps || 0, 10 + this.ri * 2.5); }
      if (a.aff.includes('frost')) p.fx.slow = Math.max(p.fx.slow, 1.4);
    }
    if (a === p && d.team === 1) {
      if (d.aff && d.aff.includes('thorns') && !p.dead && b.t - (this.thT || -9) > 0.25) { this.thT = b.t; p.hp = Math.max(1, p.hp - dmg * 0.15); }
      if (Rs.leech && !p.dead) p.hp = Math.min(p.maxHp, p.hp + dmg * Rs.leech / 100);
      if (Rs.elite && (d.elite || d.boss) && !d.dead) d.hp = Math.max(1, d.hp - dmg * Rs.elite / 100);
    }
    if (d === p && a && a.team === 1 && Rs.thorns && e.w && !a.dead) a.hp = Math.max(1, a.hp - dmg * Rs.thorns / 100);
  }
  onDie(e) {
    const f = this.b.f.find((q) => q.id === e.f); if (!f || !f.mob || f.team !== 1) return; const R = this.R, A = this.A, i = this.ri;
    if (f.boss) { this.bark(f, P2((ADV_BOSSLINE[i] || ADV_BOSSLINE[0]).fall), 4.2, false, true); const tier = f.bossTier || 0, first = !(A.boss[i]), g = Math.round(260 * (i + 1) * (1 + tier * 0.5) * this.gMul()); A.boss[i] = tier + 1; this.bossF = null; this.drop(f.x, g, 14); this.gainXp(Math.round(xpNeed(A.lv) * 0.6)); this.qTick('boss');
      if (first) { A.unlocked = Math.max(A.unlocked, Math.min(REGIONS.length - 1, i + 1)); S.stats.bosses++; Hub.unlock('boss1'); if (R.map === 'void') Hub.unlock('voidking'); if (i === REGIONS.length - 1) this.epiT = 4.5; const rid = this.randRelic(true); if (rid) this.coins.push({ x: f.x, y: -80, vx: 0, vy: -700, v: 0, t: 0, kind: 'relic', id: rid });
        const bw = R.boss[1], tw = WEAPON[bw]; if (tw && !owns('w', bw)) { grant('w', bw); this.feedAdd('sword', T('Chiến lợi phẩm: ', 'Trophy: ') + L(tw), '#d9b46a'); } // vũ khí của trùm thành chiến lợi phẩm (lần đầu)
        this.toast(T('ĐÃ HẠ TRÙM', 'BOSS DEFEATED'), 4, i < REGIONS.length - 1 ? T('Cổng sang ', 'The gate to ') + regionName(i + 1) + T(' đã mở', ' is open') : T('Chiến Hồn đã yên nghỉ. Ấn Trấn Hồn đang đập trong ngực bạn.', 'The War Souls rest at last. The Soul Seal beats within your chest.')); }
      else { this.toast(T('Thắng thách đấu +', 'Challenge won +') + (tier + 1), 3, T('Vùng này trở nên nguy hiểm hơn — phần thưởng cũng lớn hơn', 'This land grows deadlier — and richer')); if (rnd() < 0.5) { const rid = this.randRelic(); if (rid) this.coins.push({ x: f.x, y: -80, vx: 0, vy: -700, v: 0, t: 0, kind: 'relic', id: rid }); } }
      if (tier + 1 >= 5) Hub.unlock('tier5');
      save(); achCheck(); this.mastery(); return; }
    const thr = this.threat(), gold = Math.round((5 + R.lv * 2.5) * (f.elite ? 4 : 1) * (f.champ ? 2 : 1) * (f.beast === 'golem' ? 2 : 1) * thr * this.gMul());
    const gap = Math.max(0, A.lv - (R.lv + 4)), xp = Math.round((6 + R.lv * 3) * (f.elite ? 3 : 1) * (f.champ ? 2 : 1) * thr * (1 + (this.rs.xp || 0) / 100) * Math.max(0.2, 1 - gap * 0.1) * this.catchUp());
    this.drop(f.x, gold, f.elite ? 6 : 2); this.gainXp(xp); A.kills++; const bt = A.bounty[i] || (A.bounty[i] = { tier: 0, got: 0 }); bt.got++;
    if (this.rs.rage && !this.p.dead && !this.p.fx.rage) this.p.rage = Math.min(100, this.p.rage + this.rs.rage);
    this.qTick('kill', f);
    if (f.elite) { A.stat.elites++; this.qTick('elite', f);
      if (f.seal || this.sealNeed() > this.coins.filter((c) => c.kind === 'seal').length) this.coins.push({ x: f.x, y: -80, vx: (rnd() - 0.5) * 200, vy: -650, v: 0, t: 0, kind: 'seal' });
      if (rnd() < (f.champ ? 0.6 : 0.12)) { const rid = this.randRelic(); if (rid) this.coins.push({ x: f.x, y: -80, vx: (rnd() - 0.5) * 200, vy: -700, v: 0, t: 0, kind: 'relic', id: rid }); }
      if (rnd() < 0.3) this.coins.push({ x: f.x, y: -80, vx: (rnd() - 0.5) * 300, vy: -600, v: 0, t: 0, kind: 'pot' }); }
    else if (rnd() < 0.04) this.coins.push({ x: f.x, y: -80, vx: (rnd() - 0.5) * 300, vy: -600, v: 0, t: 0, kind: 'pot' });
    if (A.kills >= 100) Hub.unlock('hunter'); if (f.elite) Hub.unlock('elite');
  }
  drop(x, total, n) { const each = Math.max(1, Math.round(total / n)); for (let k = 0; k < n; k++) this.coins.push({ x, y: -60, vx: (rnd() - 0.5) * 420, vy: -500 - rnd() * 300, v: k === n - 1 ? Math.max(1, total - each * (n - 1)) : each, t: 0 }); }
  gainXp(n) { const A = this.A; A.xp += n; if (n > 0) this.feedAdd('xp', (v) => '+' + v + ' XP', '#b8ad96', 'xp', n); let up = false; while (A.xp >= xpNeed(A.lv) && A.lv < 60) { A.xp -= xpNeed(A.lv); A.lv++; up = true; } if (up) { const pct = this.p.hp / this.p.maxHp; this.makePlayer(this.p.x, Math.min(1, pct + 0.5)); this.toast(T('LÊN CẤP ', 'LEVEL UP ') + A.lv + '!', 2.2); sfx('level'); this.scene.event({ k: 'aura', lvup: 1, f: this.p.id, x: this.p.x, y: this.p.y - 70, c: '#c8a464' }); if (A.lv >= 20) Hub.unlock('lv20'); } save(); if (up) achCheck(); }
  // hồi kết thật: hiện một lần khi hạ trùm vùng cuối lần đầu
  epilogue() {
    this.paused = true; Input.active = false; const done = () => { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); };
    sfx('levelup'); this.scene.flash = 0.35; this.scene.flashC = '#ffe8b0';
    UI.shop({ title: T('Hồi Kết · Ấn Trấn Hồn', 'Epilogue · The Soul Seal'), note: ADV_EPILOGUE.map((l) => '<i>' + esc(P2(l)) + '</i>').join('<br><br>'),
      items: () => [{ icon: '<span class="ic" style="--c:#ffd34e">◈</span>', name: T('Người Giữ Ấn', 'Keeper of the Seal'), desc: T('Bạn đã đi hết câu chuyện. Các trùm vẫn chờ ở bệ thách đấu, mỗi bậc mạnh hơn và thưởng lớn hơn.', 'You have reached the end of the tale. The bosses still await at their altars — each tier deadlier, each reward richer.'), label: T('Tiếp tục', 'Continue'), can: true, open: () => { UI.hide(); done(); } }],
      close: done });
  }
  resumeFromMenu() { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); }
  // ---------- rương ----------
  openChest(q) {
    const A = this.A, i = this.ri, p = this.p, C = CHEST[q.tier], luck = 1 + (this.rs.loot || 0) / 100; q.open = true; q.t = 0;
    if (q.mimic) { q.t = 99; const f = this.mkMob(pickR(this.R.mob), q.x, { elite: true }); f.ctrl = 'ai'; f.aggro = 1500; f.wild = true; f.tagN = T('Rương Ma', 'Mimic'); f.tagL = T('CẤP ', 'LV ') + (this.R.lv + 2); this.b.add(f); this.b.emit({ k: 'poof', x: q.x, y: -60 }); this.toast(T('RƯƠNG MA!', 'MIMIC!'), 2, T('Cái rương có răng…', 'The chest had teeth…')); sfx('mimic'); this.scene.shake = 8; return; }
    A.stat.chests++; this.qTick('chest'); sfx('chest' + (q.tier || 0)); this.scene.event({ k: 'aura', x: q.x, y: -40, c: q.tier === 2 ? '#d8b064' : q.tier ? '#b8c0c8' : '#c8b08a', gold: q.tier === 2 }, this.b);
    const g = Math.round((20 + this.R.lv * 8) * C.g * this.threat() * this.gMul()); this.drop(q.x, g, 4 + q.tier * 3); const got = [];
    const push = (kind, id) => this.coins.push({ x: q.x, y: -60, vx: (rnd() - 0.5) * 260, vy: -720, v: 0, t: 0, kind, id });
    if (this.sealNeed() > 0 && rnd() < C.seal && !this.coins.some((c) => c.kind === 'seal')) { push('seal'); got.push(T('Ấn Trấn Hồn', 'Soul Seal')); }
    if (rnd() < C.relic * luck) { const rid = this.randRelic(q.tier === 2); if (rid) { push('relic', rid); got.push(L(RELIC[rid])); } }
    if (rnd() < C.gear * luck) { const G = this.randGear(); if (G) { const [k, it] = G; grant(k, it.id); got.push(T('Tìm thấy: ', 'Found: ') + L(it)); if (k === 'a' && !S.loadP.gear.some((x) => ARMOR[x] && ARMOR[x].slot === it.slot)) S.loadP.gear.push(it.id); }
      else { const b2 = Math.round(g * 0.8); this.drop(q.x, b2, 3); } }
    if (rnd() < C.pot) push('pot');
    this.toast(L(C), 2.4, got.length ? got.join(' · ') : '+' + g + T(' vàng', ' gold')); save();
  }
  // ---------- cửa hàng / hội thoại ----------
  open(s) {
    const i = this.ri, A = this.A; this.paused = true; Input.active = false; this.intro = null; const resume = () => { this.paused = false; Input.active = true; }; const close = () => { resume(); this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); };
    if (s.k === 'portal') { resume(); this.enter(i + 1 <= A.unlocked ? i + 1 : i); return; }
    if (s.k === 'altar') { this.altarMenu(); return; }
    if (s.k === 'way') { this.worldMap(); return; }
    if (s.k === 'traveler') { resume(); this.thankTraveler(s); return; }
    if (s.k === 'chest') { resume(); this.openChest(s); return; }
    if (s.k === 'secret') { resume(); this.findSecret(s); return; }
    if (s.k === 'shrine') { resume(); s.used = true; this.buff = { id: s.s.id, t: s.s.t, t0: s.s.t }; A.stat.shrines++; this.qTick('shrine'); this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); sfx('shrine'); this.scene.event({ k: 'aura', x: s.x, y: -80, c: s.s.c, gold: true }, this.b); this.toast(L(s.s), 2.6, L({ vi: s.s.d, en: s.s.de })); save(); return; }
    const gold = () => S.gold; let o = null;
    if (s.k === 'sage') { this.talkSage(); return; }
    if (s.k === 'merchant') { this.talkMerchant(s); return; }
    if (s.k === 'smith') o = { title: T('Lò Rèn', 'Smithy') + ' · ' + regionName(i), note: T('Vũ khí đặc trưng của vùng này. Rèn vũ khí đang cầm để tăng 6% sát thương mỗi cấp (vùng càng sâu rèn được càng cao).', 'Weapons unique to this land. Forge your current weapon for +6% damage per level (deeper lands forge higher).'), equip: true,
      items: () => { const build = () => WEAPONS.filter((w) => inShop('w', w, i) && w.price).map((w) => { const own = owns('w', w.id); return { it: w, icon: icon('w', w), name: L(w), desc: wStats(w) + (w.d ? '<br>' + esc(L({ vi: w.d, en: w.de })) : '') + inspTxt(w), label: own ? T('Đã có', 'Owned') : '💰 ' + w.price, done: own, can: gold() >= w.price, buy: () => { addGold(-w.price); grant('w', w.id); S.loadP.w = w.id; Hub.toast(T('Đã trang bị ', 'Equipped ') + L(w)); if (S.owned.w.length >= 15) Hub.unlock('arsenal'); } }; });
        const list = gshop('w', build, () => o);
        const cw = validLoad(S.loadP, true).w, lv = wLv(cw), cap = Math.min(10, 3 + i), w = WEAPON[cw], cost = wUpCost(w, lv);
        list.unshift({ icon: icon('w', w), name: T('Rèn: ', 'Forge: ') + L(w) + ' +' + lv + ' → +' + (lv + 1), desc: T('Sát thương +6%. Giới hạn ở vùng này: +', 'Damage +6%. Limit in this land: +') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.wlv[cw] = lv + 1; if (lv + 1 >= 10) Hub.unlock('forge10'); } });
        return list; } };
    if (s.k === 'scroll') o = { title: T('Tàng Kinh Các', 'Scroll Hall') + ' · ' + regionName(i), note: T('Bí kíp chiêu thức của vùng này, và nâng cấp chiêu đã học (+15% sát thương, −6% hồi chiêu mỗi cấp).', 'Skill scrolls of this land, plus upgrades for learned skills (+15% damage, −6% cooldown per level).'), equip: true,
      items: () => { const cap = Math.min(SKILL_MAX, 2 + Math.floor(i / 2)); const build = () => SKILLS.filter((k) => inShop('s', k, i) && k.price).map((k) => { const own = owns('s', k.id); return { it: k, icon: icon('s', k), name: L(k), desc: esc(L({ vi: k.d, en: k.de })) + '<br><i>' + sStats(k) + '</i>' + inspTxt(k), label: own ? T('Đã học', 'Learned') : '💰 ' + k.price, done: own, can: gold() >= k.price, buy: () => { addGold(-k.price); grant('s', k.id); if (S.loadP.s.length < 4) S.loadP.s.push(k.id); Hub.toast(T('Đã học ', 'Learned ') + L(k)); } }; });
        const list = gshop('s', build, () => o);
        for (const id of S.owned.s) { const k = SKILL[id]; if (!k) continue; const lv = skLv(id), cost = skillUpCost(k, lv); list.push({ icon: icon('s', k), name: T('Luyện: ', 'Train: ') + L(k) + ' Lv' + lv + ' → ' + (lv + 1), desc: T('Giới hạn ở vùng này: Lv', 'Limit in this land: Lv') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.slv[id] = lv + 1; if (lv + 1 >= 5) Hub.unlock('skill5'); } }); }
        return list; } };
    if (s.k === 'armor') o = { title: T('Tiệm Giáp', 'Armory') + ' · ' + regionName(i), note: T('Giáp của vùng này. Mua xong sẽ tự mặc vào ô tương ứng.', 'Armor from this land. Bought pieces are worn automatically.'), equip: true,
      items: () => ARMORS.filter((a) => inShop('a', a, i)).map((a) => { const own = owns('a', a.id), worn = S.loadP.gear.includes(a.id); return { icon: icon('a', a), name: L(a), desc: statTxt(a.st), label: own ? (worn ? T('Đang mặc', 'Worn') : T('Mặc', 'Wear')) : '💰 ' + a.price, done: worn, can: own || gold() >= a.price, buy: () => { if (!own) { addGold(-a.price); grant('a', a.id); } S.loadP.gear = S.loadP.gear.filter((g) => ARMOR[g] && ARMOR[g].slot !== a.slot).concat(a.id); if (S.loadP.gear.length >= 4) Hub.unlock('fullset'); } }; }) };
    if (s.k === 'train') o = { title: T('Võ Đường', 'Dojo') + ' · ' + regionName(i), note: T('Rèn luyện vĩnh viễn, áp dụng cho Phiêu lưu và Chiến dịch. Vùng càng sâu thầy càng dạy được cao.', 'Permanent training for Adventure and Campaign. Deeper lands have better masters.'),
      items: () => TRAIN.map(([id, vi, en, dvi, den, max, base]) => { const lv = S.train[id] || 0, cap = Math.min(max, 2 + i * 1.2 | 0), cost = trainCost(base, lv); return { icon: '<span class="ic" style="--c:#ffd34e">' + { hp: '❤', atk: '💪', en: '🌀', def: '🪨' }[id] + '</span>', name: (Hub.lang() === 'en' ? en : vi) + ' ' + lv + '/' + max, desc: (Hub.lang() === 'en' ? den : dvi) + T(' mỗi cấp · giới hạn ở đây: ', ' per level · limit here: ') + cap, label: lv >= cap ? T('Tối đa', 'Max') : '💰 ' + cost, done: lv >= cap, can: gold() >= cost, buy: () => { addGold(-cost); S.train[id] = lv + 1; } }; }) };
    if (s.k === 'bounty') { const bt = A.bounty[i] || (A.bounty[i] = { tier: 0, got: 0 }); const need = 8 + bt.tier * 4, rew = Math.round((100 + i * 70) * (1 + bt.tier * 0.35));
      o = { title: T('Bảng Truy Nã', 'Bounty Board') + ' · ' + regionName(i), note: T('Hạ quái trong vùng này để nhận thưởng. Mỗi lần hoàn thành, truy nã mới khó hơn và thưởng lớn hơn.', 'Defeat monsters in this land for a reward. Each completed bounty is harder and pays more.'),
        items: () => [{ icon: '<span class="ic" style="--c:#c9a46a">📋</span>', name: T('Truy nã cấp ', 'Bounty tier ') + (bt.tier + 1) + ': ' + T('hạ ', 'defeat ') + need + T(' quái', ' monsters'), desc: T('Tiến độ: ', 'Progress: ') + Math.min(bt.got, need) + '/' + need + ' · ' + T('Thưởng ', 'Reward ') + '💰' + rew + (bt.tier % 3 === 2 ? ' + 🧪' : ''), label: bt.got >= need ? T('Nhận thưởng', 'Claim') : Math.min(bt.got, need) + '/' + need, can: bt.got >= need, why: T('Chưa đủ số quái', 'Not enough kills yet'), buy: () => { addGold(rew); bt.got -= need; if (bt.tier % 3 === 2 && A.potMax < POT_MAX) { A.potMax++; A.pot = A.potMax; Hub.toast(T('Bầu thuốc lớn hơn: ', 'Bigger potion belt: ') + A.potMax); } bt.tier++; sfx('level'); } }] }; }
    if (s.k === 'way') o = { title: T('Đá Dịch Chuyển', 'Waystone'), note: T('Đi nhanh tới trại của vùng đã mở. Mỗi vùng bán đồ khác nhau.', 'Travel to the camp of any unlocked land. Each land sells different gear.'),
      items: () => REGIONS.map((r, j) => ({ icon: '<span class="ic" style="--c:' + MAP[r.map].sky[2] + '">' + (j <= A.unlocked ? '🌀' : '🔒') + '</span>', name: (j + 1) + '. ' + L(r), desc: T('Cấp vùng ', 'Area level ') + r.lv + (A.boss[j] ? ' · ' + T('Đã hạ trùm', 'Boss defeated') + (A.boss[j] > 1 ? ' (+' + (A.boss[j] - 1) + ')' : '') : j <= A.unlocked ? ' · ◈ ' + Math.min(ADV_SEALS[j], A.seals[j] || 0) + '/' + ADV_SEALS[j] : '') + ' · ' + this.qTxt(j, true), label: j === i ? T('Đang ở đây', 'You are here') : j <= A.unlocked ? T('Đi', 'Go') : '🔒', done: j === i, can: j <= A.unlocked, why: T('Hạ trùm vùng trước để mở', 'Defeat the previous boss first'), buy: () => { UI.hide(); this.paused = false; Input.active = true; this.enter(j); } })) };
    if (!o) { resume(); return; }
    if (s.k === 'smith' || s.k === 'train' || s.k === 'scroll' || s.k === 'armor') { o.close = o.close || close; this.talkStall(s, o); return; }
    o.close = o.close || close; sfx('ui'); UI.shop(o);
  }
  // ---------- đợt 14: hộp thoại ----------
  // o: { f, name, kick, line, ch: () => [{ t, sub, tag, hot, can, why, act → câu trả lời mới | undefined }], close }
  dlg(o) {
    const root = document.getElementById('ui'); if (!root) return; this.paused = true; Input.active = false; this.intro = null;
    if (!document.getElementById('advdlg-css')) { const st = document.createElement('style'); st.id = 'advdlg-css'; st.textContent = DLGCSS; document.head.appendChild(st); }
    const end = o.close || (() => { UI.hide(); this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); });
    let line = o.line, tok = 0, full = null; const coinH = '<i class="coin" aria-hidden="true"></i>';
    const type = (el, s) => { const my = ++tok, t0 = performance.now(); full = () => { tok++; el.innerHTML = s; full = null; }; const plain = s.replace(/<[^>]+>/g, ''), rw = s.indexOf('<span'); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { full(); return; }
      const step = () => { if (my !== tok) return; const n = Math.floor((performance.now() - t0) / 1000 * 75); if (n >= plain.length || !el.isConnected) { if (el.isConnected) full && full(); return; } el.textContent = rw > 0 ? s.slice(0, rw).replace(/<[^>]+>/g, '').slice(0, n) : plain.slice(0, n); requestAnimationFrame(step); }; step(); };
    const render = (say) => { const ch = o.ch();
      root.innerHTML = '<div class="scr advdlg"><header class="hd"><button class="back" data-x="1" aria-label="' + T('Rời đi', 'Leave') + '"><i></i></button></header><div class="dlg"><div class="dpt"><canvas></canvas></div><div class="dbx"><div class="dk">' + esc(o.kick) + '</div><div class="dn">' + esc(o.name) + '</div><p class="dt"></p><div class="dch">'
        + ch.map((c, k) => '<button class="dc' + (c.hot ? ' hot' : '') + (c.can === false ? ' off' : '') + '" data-c="' + k + '"><span class="dnum">' + (k + 1) + '</span><span class="dl"><b>' + esc(c.t) + '</b>' + (c.sub ? '<small>' + c.sub + '</small>' : '') + '</span>' + (c.tag != null ? '<em>' + String(c.tag).replace('💰 ', coinH) + '</em>' : '') + '</button>').join('') + '</div></div></div></div>';
      root.dataset.scr = 'dlg'; root.hidden = false; root.scrollTop = 0;
      const scr = root.firstChild, cv = scr.querySelector('canvas'); this.portrait(cv, o.f);
      const dt = scr.querySelector('.dt'); if (say) type(dt, say); else dt.innerHTML = line;
      scr.addEventListener('click', (e) => { const t = e.target; if (t.closest('[data-x]')) { off(); sfx('ui'); end(); return; } if (t.closest('.dt') && full) { full(); return; } const b = t.closest('[data-c]'); if (b) pick(+b.dataset.c); }); };
    const pick = (k) => { const c = o.ch()[k]; if (!c) return; if (full) full(); if (c.can === false) { sfx('err'); render(esc(c.why || T('Chưa được.', 'Not yet.'))); return; }
      sfx('ui'); const r = c.act(); if (r === false) return; if (r === 'X') { off(); end(); return; } if (r != null) line = r; render(r != null ? r : null); };
    const key = (e) => { if (!root.querySelector('.advdlg')) { off(); return; } if (e.key >= '1' && e.key <= '9') { e.preventDefault(); e.stopPropagation(); pick(+e.key - 1); } else if ((e.key === ' ' || e.key === 'Enter') && full) { e.preventDefault(); full(); } };
    const off = () => { window.removeEventListener('keydown', key, true); tok++; }; window.addEventListener('keydown', key, true);
    sfx('ui'); render(line);
  }
  // chân dung bán thân vẽ từ chính nhân vật (cùng cách HUD trận đấu): nền ngả theo màu áo, quầng sáng sau đầu
  portrait(cv, f) { if (!cv || !f) return; const P = 120, dpr = Math.min(3, window.devicePixelRatio || 1), px = Math.round(cv.clientWidth * dpr) || 240; cv.width = cv.height = px; const x = cv.getContext('2d'); x.scale(px / P, px / P);
    const g0 = x.createLinearGradient(0, 0, 0, P); g0.addColorStop(0, mx(calm(f.col || '#6a5a4a', 0.5), '#0a0908', 0.62)); g0.addColorStop(1, '#0a0908'); x.fillStyle = g0; x.fillRect(0, 0, P, P);
    const g1 = x.createRadialGradient(P * 0.58, P * 0.34, 1, P * 0.5, P * 0.42, P * 0.62); g1.addColorStop(0, 'rgba(236,222,200,0.22)'); g1.addColorStop(1, 'rgba(236,222,200,0)'); x.fillStyle = g1; x.fillRect(0, 0, P, P);
    try { const q = Object.assign({}, f, { st: 'idle', t: 0, mv: null, vx: 0, vy: 0, ground: true, dead: false, crouch: false, stun: 0, fx: {}, dash: 0, lockOn: false, face: 1 }); DLGV.clear(); const v = visOf(DLGV, q); v.p.set(NPOSE.stand); v.p[2] = 12; v.p[3] = 24; v.p[4] = -8; v.p[5] = 6; v.dp = null;
      const foot = solve(v.p), hx = J[4], hy = J[5] - foot, nx = J[2], s = P / 50; x.save(); x.translate(P * 0.47, P * 0.46); x.scale(s, s); x.translate(-(hx * 0.7 + nx * 0.3), -hy); drawHuman(x, q, v, 0.6, { noWeapon: true, light: LT0 }); x.restore(); } catch (e) { /* chân dung hỏng không làm hỏng hội thoại */ }
    const g2 = x.createLinearGradient(0, P * 0.6, 0, P); g2.addColorStop(0, 'rgba(10,9,8,0)'); g2.addColorStop(1, 'rgba(10,9,8,0.6)'); x.fillStyle = g2; x.fillRect(0, 0, P, P); }
  rwPlain(rw) { const a = [rw.g + T(' vàng', ' gold'), rw.xp + ' XP']; if (rw.pot) a.push(T('+1 ô bình thuốc', '+1 potion slot')); if (rw.relic) a.push(L(RELIC[rw.relic])); return a.join(' · '); }
  talkSage() {
    const i = this.ri, A = this.A, N = ADV_NPC[i], qs = A.q[i] || (A.q[i] = { i: 0, got: 0, on: false }); let lore = 0;
    const q2 = (s) => '“' + esc(s) + '”', hi = A.boss[i] && ADV_WON[i] ? ADV_WON[i] : N.hi;
    this.dlg({ f: this.sage, name: L(N), kick: T('Người kể chuyện · ', 'Storyteller · ') + L(this.R), line: q2(P2(hi)),
      ch: () => { const out = [], Q = N.q[qs.i];
        if (!Q) out.push({ t: T('Mọi việc đã xong', 'Every task is done'), sub: T('Vùng đất này sẽ nhớ tên ngươi.', 'This land will remember your name.'), tag: '✔', act: () => q2(P2(hi)) });
        else { const fin = qs.on && qs.got >= Q.n, nm = this.qName(Q), rws = this.rwPlain(Q.rw);
          if (!qs.on) out.push({ t: T('Nhận việc: ', 'Accept: ') + nm, sub: T('Thưởng: ', 'Reward: ') + rws, tag: (qs.i + 1) + '/' + N.q.length, hot: true, act: () => { qs.on = true; qs.got = 0; if (Q.k === 'boss' && A.boss[i]) qs.got = Q.n; save(); return q2(P2([Q.vi, Q.en])); } });
          else if (fin) out.push({ t: T('Báo tin: ', 'Report: ') + nm, sub: T('Nhận thưởng: ', 'Claim: ') + rws, tag: '✔', hot: true, act: () => { const dl = ADV_QDONE[i] && ADV_QDONE[i][qs.i]; this.sageMenu().items()[0].buy(); this.chat = null; return q2(dl ? P2(dl) : T('Cảm ơn ngươi.', 'Thank you.')) + '<span class="rw">+ ' + esc(rws) + '</span>'; } });
          else out.push({ t: T('Việc đang làm: ', 'In progress: ') + nm, sub: esc(P2([Q.vi, Q.en])), tag: Math.min(qs.got, Q.n) + '/' + Q.n, act: () => q2(T('Chưa xong đâu. ', 'Not done yet. ') + P2([Q.vi, Q.en])) }); }
        out.push({ t: T('Kể về vùng đất này', 'Tell me about this land'), sub: T('Chuyện cũ, trùm vùng và cách đối phó', 'Old tales, the boss and how to face it'), tag: (lore % N.lore.length + 1) + '/' + N.lore.length, act: () => q2(P2(N.lore[lore++ % N.lore.length])) });
        const need = this.sealNeed(), sn = this.secN(i); out.push({ t: T('Ấn Trấn Hồn và bí mật', 'Seals and secrets'), sub: (A.boss[i] ? T('Kết giới đã phá', 'Barrier broken') : T('Ấn ', 'Seals ') + Math.min(ADV_SEALS[i], A.seals[i] || 0) + '/' + ADV_SEALS[i]) + ' · ' + T('Bí mật ', 'Secrets ') + sn + '/3 · ' + T('Chinh phục ', 'Conquered ') + Math.round(this.comp(i) / 8 * 100) + '%',
          act: () => q2((need ? T('Bọn tinh anh ★ sâu trong đồng giữ mảnh ấn; rương sắt, rương vàng đôi khi cũng có. ', 'The ★ elites deep in the fields carry the shards; iron and golden chests sometimes hold one. ') : '') + (sn < 3 ? T('Còn ', 'There are still ') + (3 - sn) + T(' chỗ bí mật quanh đây — để ý ánh lấp lánh khi đi ngang.', ' secret places around here — watch for a glint as you pass.') : T('Ngươi đã tìm ra mọi bí mật của vùng này.', 'You have found every secret this land holds.'))) });
        out.push(this.bye());
        out.splice(out.length - 1, 0, { t: T('Bảo vật đã có', 'Relics found'), sub: T('Chỉ số vĩnh viễn trong Phiêu lưu', 'Permanent Adventure bonuses'), tag: Object.keys(A.relic).length + '/' + ADV_RELICS.length, act: () => { UI.shop(this.relicMenu(() => this.talkSage())); return false; } });
        return out; } });
  }
  bye() { return { t: T('Tạm biệt', 'Farewell'), sub: T('Rời đi, quay lại hành trình', 'Leave and return to the road'), act: () => 'X' }; }
  // quầy trong trại: người đứng quầy chào bằng hộp thoại; lò rèn / võ đường nâng cấp ngay trong lựa chọn, còn lại mở sạp hàng
  talkStall(s, o) {
    const f = this.npcs.find((n) => n.stall === s.k && n.role !== 'trainee'), say = () => '“' + esc(P2(pickR(ADV_CHAT[s.k] || ADV_CHAT.smith))) + '”', up = s.k === 'smith' || s.k === 'train', txt = (h) => String(h).replace(/<br>/g, ' · ').replace(/<[^>]+>/g, '');
    const NM = { smith: ['Thợ Rèn', 'Blacksmith'], train: ['Võ Sư', 'Dojo Master'], scroll: ['Thủ Thư', 'Scroll Keeper'], armor: ['Thợ Giáp', 'Armorer'] }[s.k];
    this.dlg({ f, name: P2(NM), kick: L(s) + ' · ' + L(this.R), line: say(), close: o.close,
      ch: () => { const out = up ? (s.k === 'smith' ? [o.items()[0]] : o.items()).map((it) => ({ t: it.name, sub: esc(txt(it.desc)), tag: it.done ? '✔' : it.label, hot: !it.done && it.can, can: !it.done && it.can, why: it.done ? T('Ở vùng này chỉ dạy được tới đó. Vùng sâu hơn có thầy giỏi hơn.', 'That is the limit here. Deeper lands have better masters.') : T('Chưa đủ vàng.', 'Not enough gold.'), act: () => { it.buy(); sfx('buy'); save(); return say(); } })) : [];
        if (s.k !== 'train') out.push({ t: s.k === 'smith' ? T('Xem vũ khí của vùng', 'Browse this land’s weapons') : s.k === 'scroll' ? T('Xem bí kíp và luyện chiêu', 'Browse scrolls and train skills') : T('Xem giáp của vùng', 'Browse this land’s armor'), sub: P2({ smith: ['Vũ khí đặc trưng · so sánh chỉ số', 'Signature weapons · compare stats'], scroll: ['Bí kíp của vùng · nâng cấp chiêu đã học', 'Local scrolls · upgrade learned skills'], armor: ['Giáp của vùng · mua xong tự mặc', 'Local armor · worn on purchase'] }[s.k]), hot: !up, act: () => { UI.shop(o); return false; } });
        out.push(this.bye()); return out; } });
  }
  talkMerchant(m) {
    const o = this.merchantMenu(m), self = this; this.dlg({ f: m.f, name: L(m), kick: T('Lão hàng rong · ', 'Peddler · ') + L(this.R), line: '“' + esc(P2(pickR(ADV_CHAT.merchant))) + '”',
      ch: () => o.items().map((it) => ({ t: it.name, sub: esc(it.desc), tag: it.done ? '✔' : it.label, can: !it.done && it.can, why: it.done ? T('Đã đầy rồi.', 'Already full.') : T('Không đủ vàng, khách quý ạ.', 'Not enough gold, friend.'), act: () => { it.buy(); sfx('buy'); save(); return '“' + esc(P2(pickR(ADV_CHAT.merchant))) + '”'; } })).concat([self.bye()]) });
  }
  // ---------- đợt 11: bản đồ thế giới (Đá Dịch Chuyển) – mười hai vùng trên một tấm bản đồ vẽ nét, chọn vùng xem chi tiết rồi dịch chuyển ----------
  worldMap(sel) {
    const A = this.A, cur = this.ri, root = document.getElementById('ui'); if (!root) return;
    this.paused = true; Input.active = false; let j0 = sel != null ? sel : cur;
    if (!document.getElementById('advmap-css')) { const st = document.createElement('style'); st.id = 'advmap-css'; st.textContent = AMCSS; document.head.appendChild(st); }
    const close = () => { UI.hide(); this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); };
    const go = (j) => { UI.hide(); this.paused = false; Input.active = true; sfx('blink'); this.enter(j); };
    const col = (j) => calm(MAP[REGIONS[j].map].sky[2], 0.35), open = (j) => j <= A.unlocked;
    const node = (j) => { const [x, y] = AMP[j], r = REGIONS[j], o = open(j), b = A.boss[j] || 0, here = j === cur, need = ADV_SEALS[j], got = Math.min(need, A.seals[j] || 0);
      let s = '<g class="amn' + (o ? '' : ' lk') + (here ? ' here' : '') + (j === j0 ? ' sel' : '') + '" data-j="' + j + '" tabindex="0" role="button" aria-label="' + esc(L(r)) + '">';
      s += '<circle class="hit" cx="' + x + '" cy="' + y + '" r="44"/>';
      if (here) s += '<circle class="pulse" cx="' + x + '" cy="' + y + '" r="20"/>';
      const cp = o ? this.comp(j) / 8 : 0, ms = !!A.mast[j]; if (o) s += '<circle cx="' + x + '" cy="' + y + '" r="64" fill="url(#amg' + j + ')" class="halo"/>';
      if (o) s += '<circle class="arc0" cx="' + x + '" cy="' + y + '" r="21.5"/>' + (cp > 0 ? '<circle class="arc' + (ms ? ' ms' : '') + '" cx="' + x + '" cy="' + y + '" r="21.5" stroke-dasharray="' + (135.1 * cp).toFixed(1) + ' 200" transform="rotate(-90 ' + x + ' ' + y + ')"/>' : '');
      s += '<circle class="ring" cx="' + x + '" cy="' + y + '" r="17"/><circle class="dot" cx="' + x + '" cy="' + y + '" r="12" style="fill:' + (o ? col(j) : '#24201c') + '"/>';
      s += '<text class="num" x="' + x + '" y="' + (y + 4.5) + '">' + (o ? j + 1 : '') + '</text>';
      if (!o) s += '<path class="lock" d="M' + (x - 4.5) + ' ' + (y - 1) + 'h9v7h-9z M' + (x - 2.8) + ' ' + (y - 1) + 'v-2.6a2.8 2.8 0 0 1 5.6 0v2.6"/>';
      if (b) s += '<path class="crown" d="M' + (x - 8) + ' ' + (y - 22) + 'h16l1-9-5 4-4-6-4 6-5-4z"/>';
      else if (o) for (let k = 0; k < need; k++) { const sx = x - (need - 1) * 5 + k * 10, sy = y - 26; s += '<path class="sd' + (k < got ? ' on' : '') + '" d="M' + sx + ' ' + (sy - 4.5) + 'l3.4 4.5-3.4 4.5-3.4-4.5z"/>'; }
      s += '<text class="nm" x="' + x + '" y="' + (y + 34) + '">' + esc(o ? L(r) : '???') + '</text></g>'; return s; };
    // nền: núi, sóng, sao Hư Không – vẽ nét mảnh theo hạt giống cố định
    let deco = ''; { let h = 7; const R2 = () => ((h = (h * 16807) % 2147483647) / 2147483647);
      for (let k = 0; k < 46; k++) { const x = 30 + R2() * 940, y = 40 + R2() * 520; if (AMP.some(([a, b]) => Math.hypot(a - x, b - y) < 62)) continue; const w = 10 + R2() * 16, hh = w * (0.6 + R2() * 0.5);
        deco += (y > 470 && x > 560 && x < 900) || (x > 640 && x < 780 && y > 250 && y < 350) ? '<path class="wv" d="M' + (x - w) + ' ' + y + 'q' + w / 2 + ' -5 ' + w + ' 0t' + w + ' 0"/>' : '<path class="mt" d="M' + (x - w) + ' ' + y + 'L' + x + ' ' + (y - hh) + 'L' + (x + w) + ' ' + y + 'M' + (x - w * 0.15) + ' ' + (y - hh * 0.85) + 'l' + w * 0.25 + ' ' + hh * 0.3 + '"/>'; } }
    let defs = '<defs>'; for (let j = 0; j < AMP.length; j++) defs += '<radialGradient id="amg' + j + '"><stop offset="0" stop-color="' + col(j) + '" stop-opacity=".34"/><stop offset="1" stop-color="' + col(j) + '" stop-opacity="0"/></radialGradient>'; defs += '<pattern id="amgr" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#16130f"/><circle cx="1.5" cy="1.5" r=".6" fill="rgba(236,230,218,.045)"/><circle cx="4.5" cy="4.2" r=".5" fill="rgba(0,0,0,.25)"/></pattern><radialGradient id="amvg" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>';
    let road = ''; for (let j = 0; j < AMP.length - 1; j++) { const [x1, y1] = AMP[j], [x2, y2] = AMP[j + 1], mxp = (x1 + x2) / 2 + (y2 - y1) * 0.18, myp = (y1 + y2) / 2 - (x2 - x1) * 0.18; road += '<path class="rd' + (open(j + 1) ? ' on' : '') + (j === 7 ? ' sea' : '') + '" d="M' + x1 + ' ' + y1 + 'Q' + mxp + ' ' + myp + ' ' + x2 + ' ' + y2 + '"/>'; }
    const info = (j) => { const r = REGIONS[j], o = open(j), b = A.boss[j] || 0, N = ADV_NPC[j], qs = A.q[j] || { i: 0 }, BL = ADV_BOSSLINE[j] || ADV_BOSSLINE[0], gap = r.lv - A.lv;
      const row = (k, v, c) => '<div class="amr"><span>' + k + '</span><b' + (c ? ' class="' + c + '"' : '') + '>' + v + '</b></div>';
      let s = '<div class="amk">' + (j < 8 ? T('Hồi I', 'Act I') : T('Hồi II', 'Act II')) + ' · ' + T('Vùng ', 'Land ') + (j + 1) + '</div><h3>' + esc(o ? L(r) : T('Vùng chưa biết', 'Unknown land')) + '</h3>';
      s += '<p class="amd">' + esc(o ? P2(ADV_MAPD[j] || ADV_MAPD[0]) : T('Hạ trùm của vùng trước để mở đường tới đây.', 'Defeat the previous land\'s boss to open the road here.')) + '</p>';
      s += row(T('Cấp vùng', 'Area level'), r.lv + (o && gap >= 3 ? ' · ' + T('nguy hiểm', 'dangerous') : o && gap <= -6 ? ' · ' + T('dễ', 'easy') : ''), o && gap >= 3 ? 'hot' : '');
      if (o) { s += row(T('Trùm', 'Boss'), esc(Hub.lang() === 'en' ? r.boss[4] : r.boss[3]) + '<small>' + esc(P2(BL.t)) + '</small>', b ? 'ok' : '');
        s += row(T('Ấn Trấn Hồn', 'Soul Seals'), b ? T('kết giới đã phá', 'barrier broken') : Math.min(ADV_SEALS[j], A.seals[j] || 0) + ' / ' + ADV_SEALS[j]);
        s += row(T('Nhiệm vụ', 'Tasks'), Math.min(qs.i, N.q.length) + ' / ' + N.q.length + '<small>' + esc(L(N)) + '</small>', qs.i >= N.q.length ? 'ok' : '');
        const sn = this.secN(j); s += row(T('Bí mật', 'Secrets'), sn + ' / 3', sn >= 3 ? 'ok' : ''); s += row(T('Thí luyện', 'Trial'), (A.trial && A.trial[j]) ? '✓' : '—', (A.trial && A.trial[j]) ? 'ok' : '');
        if (b) s += row(T('Bậc thách đấu', 'Challenge tier'), '+' + (b - 1));
        const cp = this.comp(j); s += '<div class="amc"><span>' + (A.mast[j] ? T('Đã chinh phục', 'Conquered') : T('Chinh phục', 'Conquest')) + '</span><b>' + Math.round(cp / 8 * 100) + '%</b><i><u style="width:' + (cp / 8 * 100) + '%"></u></i></div>'; }
      s += '<div class="amb">' + (j === cur ? '<button class="btn" disabled>' + T('Đang ở đây', 'You are here') + '</button>' : o ? '<button class="btn primary" data-go="' + j + '">' + T('Dịch chuyển', 'Travel') + '</button>' : '<button class="btn" disabled>' + T('Chưa mở', 'Locked') + '</button>') + '</div>'; return s; };
    const done = Object.keys(A.boss).filter((k) => A.boss[k]).length;
    root.innerHTML = '<div class="scr shop advmap"><header class="hd"><button class="back" data-x="1" aria-label="' + T('Quay lại', 'Back') + '"><i></i></button><h2>' + T('Bản đồ thế giới', 'World map') + '<small>' + T('Đá Dịch Chuyển · đã hạ ', 'Waystone · bosses felled ') + done + ' / ' + REGIONS.length + ' · ' + T('chinh phục ', 'conquered ') + this.mastN() + (this.mastN() ? ' (+' + this.mastN() * 2 + '%)' : '') + '</small></h2><span class="gold"><i class="coin" aria-hidden="true"></i>' + S.gold.toLocaleString() + '</span></header>'
      + '<div class="am"><div class="amv"><svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet" aria-hidden="false">' + defs + '<rect class="bg" x="6" y="6" width="988" height="588" fill="url(#amgr)"/><rect x="6" y="6" width="988" height="588" fill="url(#amvg)"/><rect class="fr" x="16" y="16" width="968" height="568"/>' + deco + road
      + '<g class="cmp" transform="translate(930 540)"><circle r="20"/><path d="M0 -26L4 0 0 26 -4 0z"/><text y="-30">' + T('B', 'N') + '</text></g>'
      + '<text class="act" x="60" y="56">' + T('HỒI I · TÁM VÙNG ĐẤT', 'ACT I · EIGHT LANDS') + '</text><text class="act" x="940" y="56" text-anchor="end">' + T('HỒI II · BỜ BÊN KIA', 'ACT II · THE FAR SHORE') + '</text>'
      + AMP.map((_, j) => node(j)).join('') + '</svg></div><aside class="ami">' + info(j0) + '</aside></div></div>';
    root.dataset.scr = 'shop'; root.hidden = false; root.scrollTop = 0; sfx('ui');
    const scr = root.firstChild, pick = (j) => { j0 = j; scr.querySelectorAll('.amn').forEach((g) => g.classList.toggle('sel', +g.dataset.j === j)); scr.querySelector('.ami').innerHTML = info(j); sfx('ui'); };
    scr.addEventListener('click', (e) => { const t = e.target; if (t.closest('[data-x]')) { sfx('ui'); close(); return; } const g = t.closest('[data-go]'); if (g) { go(+g.dataset.go); return; } const n = t.closest('.amn'); if (n) pick(+n.dataset.j); });
    scr.addEventListener('keydown', (e) => { const n = e.target.closest && e.target.closest('.amn'); if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const j = +n.dataset.j; if (j === j0 && open(j) && j !== cur) go(j); else pick(j); } });
  }
  // ---------- đợt 11: Đài Thách Đấu – trùm bậc cao hoặc Thí Luyện ba đợt ----------
  altarMenu() {
    const i = this.ri, A = this.A, tier = A.boss[i] || 1, R = this.R, g = this.trialGold();
    const run = (f) => { UI.hide(); this.paused = false; Input.active = true; f(); };
    UI.shop({ title: T('Đài Thách Đấu', 'Challenge Altar') + ' · ' + regionName(i), note: T('Lửa trên đài không bao giờ tắt. Ai thắp hương ở đây sẽ phải chiến đấu.', 'The altar fire never dies. Whoever lights incense here must fight.'), leave: T('Rời đài', 'Leave'),
      items: () => [
        { icon: '<span class="ic" style="--c:#e08a6e">👑</span>', name: T('Thách đấu trùm · bậc +', 'Boss challenge · tier +') + tier, desc: T('Trùm vùng trở lại, mạnh hơn mỗi bậc. Thắng: vàng lớn, kinh nghiệm, cơ hội bảo vật; vùng này nguy hiểm hơn và giàu hơn.', 'The land\'s boss returns, stronger each tier. Win: big gold, XP, a relic chance — and this land grows deadlier and richer.'), label: T('Thách đấu', 'Challenge'), can: true, open: () => run(() => this.spawnBoss(tier)) },
        { icon: '<span class="ic" style="--c:#c8a464">🗡</span>', name: T('Thí Luyện · 3 đợt', 'Trial · 3 waves') + ((A.trial && A.trial[i]) ? ' · ' + T('đã qua ', 'cleared ') + A.trial[i] : ''), desc: T('Ba đợt quái liên tiếp trong đấu trường, đợt cuối là một Kẻ Thách Đấu. Không có đường lui. Thưởng: ', 'Three waves in a row inside the arena, the last led by a Challenger. No retreat. Reward: ') + g + (this.trialN ? T(' vàng, kinh nghiệm và một Rương Sắt.', ' gold, XP and an Iron Chest.') : T(' vàng, kinh nghiệm và một Rương Vàng (lần đầu mỗi chuyến đi).', ' gold, XP and a Golden Chest (first clear each visit).')), label: T('Bắt đầu', 'Begin'), can: true, open: () => run(() => this.startTrial()) }],
      close: () => { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); } });
  }
  trialGold() { return Math.round((150 + this.R.lv * 24) * this.threat()); }
  startTrial() { this.ev = { k: 'trial', w: 0, ids: [], gap: 1.4, t: 1e9 }; this.toast(T('THÍ LUYỆN', 'TRIAL'), 2.2, T('Ba đợt · không có đường lui', 'Three waves · no retreat')); sfx('round'); this.scene.shake = 4; }
  trialStep(e, dt) {
    const p = this.p, b = this.b; if (p.x < this.arena) { p.x = this.arena; p.vx = Math.max(0, p.vx); }
    if (e.ids.length) { let live = 0; for (const f of b.f) if (!f.dead && e.ids.includes(f.id)) live++; e.live = live; if (live) return; e.ids = []; e.gap = 2.6; if (e.w < ADV_TRIAL.length) { this.feedAdd('blades', T('Đợt ', 'Wave ') + e.w + T(' đã hạ', ' cleared'), '#cfc6b4'); sfx('level'); } }
    if ((e.gap -= dt) > 0) return;
    if (e.w >= ADV_TRIAL.length) { this.ev = null; const A = this.A, i = this.ri, g = Math.round(this.trialGold() * this.gMul()); A.trial = A.trial || {}; A.trial[i] = (A.trial[i] || 0) + 1; A.stat.trials = (A.stat.trials || 0) + 1;
      this.drop(p.x + p.face * 60, g, 8); this.gainXp(Math.round(xpNeed(A.lv) * 0.3)); const ct = (this.trialN = (this.trialN || 0) + 1) === 1 ? 2 : 1; this.addChest(Math.max(this.arena + 60, Math.min(this.W - 120, p.x + p.face * 170)), ct);
      this.toast(T('THÍ LUYỆN HOÀN TẤT', 'TRIAL COMPLETE'), 3, '+' + g + (ct === 2 ? T(' vàng · một Rương Vàng đã xuất hiện', ' gold · a Golden Chest appears') : T(' vàng · một Rương Sắt đã xuất hiện', ' gold · an Iron Chest appears'))); sfx('levelup'); this.scene.flash = 0.16; this.scene.flashC = '#e8c070'; save(); this.mastery(); return; }
    const W = ADV_TRIAL[e.w++], bt = this.R.mob.filter((m) => m[0] === 'bandit');
    for (let j = 0; j < W.n + (W.champ ? 1 : 0); j++) { const champ = W.champ && j === 0, side = j % 2 ? -1 : 1, x = Math.max(this.arena + 50, Math.min(this.W - 60, p.x + side * (480 + j * 70)));
      const f = this.mkMob(champ ? (bt.length ? pickR(bt) : ['bandit', 'katana']) : pickR(this.R.mob), x, { elite: champ || j < W.el, champ, nAff: champ ? 2 : undefined }); f.ctrl = 'ai'; f.aggro = 2400; f.wild = true; f.trial = true; f.seal = false; b.add(f); b.emit({ k: 'poof', x, y: -30 }); e.ids.push(f.id); }
    this.toast(L(W), 1.8, e.w === ADV_TRIAL.length ? T('Đợt cuối', 'Final wave') : ''); sfx('round');
  }
  // ---------- đợt 11: tiếng kêu cứu – một người lữ hành bị cướp vây giữa đồng ----------
  startRescue(x) {
    const i = this.ri, [vi, en] = pickR(ADV_RESCUE.who), k = (rnd() * 1e4) | 0;
    const f = fighter({ w: 'staff', col: '#6a5a46', name: npcName('trav' + (k % 7), 'coat', k % 2 ? 'conical' : null), look: { skin: ['#e8c4a0', '#d8b08a', '#c49470'][k % 3], hair: ['tied', 'short', 'bun'][k % 3], hairC: '#3a2a20', outfit: ['#5a4e3e', '#4a5444', '#5a4652'][k % 3], pants: '#2e2a26', beard: k % 2 ? 'stubble' : null, mark: null } });
    f.x = x; f.face = f.work = 1; f.stall = 'traveler'; f.role = 'traveler'; f.tool = false; f.scared = true; this.npcInit(f);
    const q = { k: 'traveler', x, f, vi, en, saved: false, paid: false }; this.pois.push(q);
    const pool = this.R.mob.filter((m) => m[0] === 'bandit'), n = 2 + (i >= 3 ? 1 : 0) + (i >= 7 ? 1 : 0), ids = [];
    for (let j = 0; j < n; j++) { const side = j % 2 ? -1 : 1, mx2 = Math.max(this.camp + 80, Math.min(this.arena - 60, x + side * (130 + (j >> 1) * 80)));
      const m = this.mkMob(pool.length ? pickR(pool) : pickR(this.R.mob), mx2, { elite: j === 0 && i >= 3 }); m.home = mx2; m.idle = 'watch'; m.face = x > mx2 ? 1 : -1; m.wild = true; this.b.add(m); ids.push(m.id); }
    this.ev = { k: 'rescue', ids, q, t: 150 }; this.toast(T('TIẾNG KÊU CỨU', 'A CRY FOR HELP'), 2.6, T('Một ', 'A ') + L(q).toLowerCase() + T(' bị cướp vây phía trước', ' is cornered by bandits ahead')); sfx('round');
  }
  rescueStep(e) {
    const q = e.q; if (!this.pois.includes(q)) { this.ev = null; return; }
    if (!this.b.f.some((f) => !f.dead && e.ids.includes(f.id))) { this.ev = null; q.saved = true; q.f.scared = false; q.f.tool = true; this.chat = { f: q.f, s: P2(pickR(ADV_RESCUE.thanks)), t: 4 }; this.toast(T('Đã cứu ', 'Rescued: ') + L(q), 2.4, T('Nói chuyện để nhận quà cảm ơn', 'Talk to them for a reward')); sfx('level'); return; }
    if (e.t <= 0) { this.ev = null; this.pois = this.pois.filter((o) => o !== q); this.feedAdd('scroll', L(q) + T(' đã bị bắt đi…', ' was dragged away…'), '#e08a6e'); return; }
    if (!e.cried && Math.abs(q.x - this.p.x) < 900) { e.cried = true; this.bark(q.f, P2(pickR(ADV_RESCUE.help)), 3, false, true); }
  }
  thankTraveler(q) {
    if (!q.saved) { this.chat = { f: q.f, s: P2(pickR(ADV_RESCUE.help)), t: 3 }; return; }
    if (q.paid) { this.chat = { f: q.f, s: T('Thượng lộ bình an, ân nhân.', 'Safe travels, my savior.'), t: 3 }; return; }
    q.paid = true; q.leaveT = 14; const A = this.A, g = Math.round((60 + this.R.lv * 14) * this.gMul()); this.drop(q.x, g, 4); A.stat.rescues = (A.stat.rescues || 0) + 1;
    const push = (kind, id) => this.coins.push({ x: q.x, y: -80, vx: (rnd() - 0.5) * 220, vy: -650, v: 0, t: 0, kind, id }); push('pot'); if (rnd() < 0.3) { const rid = this.randRelic(); if (rid) push('relic', rid); }
    this.chat = { f: q.f, s: P2(pickR(ADV_RESCUE.thanks)), t: 4 }; sfx('buy'); save();
  }
  // mục tiêu kế tiếp, một dòng dưới tên vùng (kèm hướng đi)
  objective() {
    const A = this.A, i = this.ri, p = this.p, R = ' ▸', Lf = ' ◂'; if (this.bossF && !this.bossF.dead) return '';
    if (this.ev && this.ev.k === 'trial') return T('Sống sót qua ba đợt quái', 'Survive all three waves');
    if (this.ev && this.ev.k === 'rescue') return T('Đuổi bọn cướp, cứu ', 'Drive off the bandits, save the ') + L(this.ev.q).toLowerCase() + (this.ev.q.x > p.x ? R : Lf);
    { const tq = this.pois.find((q) => q.k === 'traveler' && q.saved && !q.paid); if (tq) return T('Nói chuyện với ', 'Talk to the ') + L(tq).toLowerCase() + (tq.x > p.x + 60 ? R : tq.x < p.x - 60 ? Lf : ''); }
    const qs = A.q[i], N = ADV_NPC[i], Q = qs && qs.on ? N.q[qs.i] : null; if (Q && qs.got >= Q.n) return T('Về trại báo tin cho ', 'Report back to ') + L(N) + (p.x > this.camp ? Lf : '');
    if (!A.boss[i]) { const n = this.sealNeed(); if (n) return T('Tìm ', 'Find ') + n + T(' Ấn Trấn Hồn — tinh anh ★ giữ ấn ở sâu trong đồng', n > 1 ? ' Soul Seals — ★ elites deep in the fields carry them' : ' Soul Seal — ★ elites deep in the fields carry them') + (p.x < this.arena - 600 ? R : '');
      return T('Kết giới đã vỡ — tiến vào đấu trường', 'The barrier is down — enter the arena') + (p.x < this.arena ? R : ''); }
    if (p.x < this.camp && (!qs || (!qs.on && qs.i < N.q.length))) return L(N) + T(' đang có việc nhờ', ' has a task for you');
    if (i < REGIONS.length - 1 && A.unlocked > i && !A.boss[i + 1] && !(A.seals[i + 1])) return T('Cổng sang ', 'The gate to ') + regionName(i + 1) + T(' đã mở', ' is open') + R;
    return '';
  }
  qTxt(j, short) { const A = this.A, N = ADV_NPC[j], qs = A.q[j] || { i: 0 }; return '📜 ' + Math.min(qs.i, N.q.length) + '/' + N.q.length + (short ? '' : ''); }
  qName(Q) { if (Q.k === 'kill') { const bn = this.R && this.R.bn && this.R.bn[Q.t]; return T('Hạ ', 'Defeat ') + Q.n + ' ' + (Q.t === 'bandit' ? T('kẻ cướp', 'bandits') : bn ? P2(bn) : L(BEASTS[Q.t])); } if (Q.k === 'elite') return T('Hạ ', 'Defeat ') + Q.n + T(' tinh anh ★', ' ★ elites'); if (Q.k === 'chest') return T('Mở ', 'Open ') + Q.n + T(' rương', ' chests'); if (Q.k === 'shrine') return T('Cầu phúc ở ', 'Pray at ') + Q.n + T(' miếu', ' shrines'); return T('Hạ trùm vùng', 'Defeat the land\'s boss'); }
  rwTxt(rw) { const a = ['💰' + rw.g, '✦' + rw.xp + ' XP']; if (rw.pot) a.push('🧪 +1 ' + T('ô bình', 'potion slot')); if (rw.relic) a.push(RELIC[rw.relic].ic + ' ' + L(RELIC[rw.relic])); return a.join(' · '); }
  sageMenu() {
    const i = this.ri, A = this.A, N = ADV_NPC[i], qs = A.q[i] || (A.q[i] = { i: 0, got: 0, on: false });
    const mk = () => { const line = this.loreI === 0 ? (A.boss[i] && ADV_WON[i] ? ADV_WON[i] : N.hi) : N.lore[(this.loreI - 1) % N.lore.length];
      const o = { title: L(N) + ' · ' + regionName(i), leave: T('Tạm biệt', 'Farewell'), note: '<i>“' + esc(P2(line)) + '”</i>',
        items: () => { const out = [], Q = N.q[qs.i];
          if (!Q) out.push({ icon: '<span class="ic" style="--c:#7cf29a">✔</span>', name: T('Đã giúp xong mọi việc', 'All tasks done'), desc: T('Cảm ơn ngươi. Vùng đất này sẽ nhớ tên ngươi.', 'Thank you. This land will remember your name.'), label: '✔', done: true });
          else { const fin = qs.on && qs.got >= Q.n;
            out.push({ icon: '<span class="ic" style="--c:#f3d58c">' + (fin ? '?' : '!') + '</span>', name: T('Nhiệm vụ ', 'Quest ') + (qs.i + 1) + '/' + N.q.length + ': ' + this.qName(Q), desc: '<i>“' + esc(P2([Q.vi, Q.en])) + '”</i><br>' + T('Thưởng: ', 'Reward: ') + this.rwTxt(Q.rw) + (qs.on ? '<br>' + T('Tiến độ: ', 'Progress: ') + Math.min(qs.got, Q.n) + '/' + Q.n : ''),
              label: !qs.on ? T('Nhận việc', 'Accept') : fin ? T('Nhận thưởng', 'Claim') : Math.min(qs.got, Q.n) + '/' + Q.n, can: !qs.on || fin, why: T('Chưa xong việc', 'Not done yet'),
              buy: () => { if (!qs.on) { qs.on = true; qs.got = 0; if (Q.k === 'boss' && A.boss[i]) qs.got = Q.n; return; } const rw = Q.rw; addGold(rw.g); this.gainXp(rw.xp); if (rw.pot && A.potMax < POT_MAX) { A.potMax++; A.pot = A.potMax; } if (rw.relic) this.grantRelic(rw.relic); const dl = ADV_QDONE[i] && ADV_QDONE[i][qs.i]; if (dl) this.chat = { f: this.sage, s: P2(dl), t: 6 }; qs.i++; qs.on = false; qs.got = 0; A.stat.quests++; sfx('level'); this.mastery(); } }); }
          out.push({ icon: '<span class="ic" style="--c:#9fe3ff">💬</span>', name: T('Hỏi chuyện', 'Ask about this land'), desc: T('Nghe kể về vùng đất, trùm và cách đối phó.', 'Hear about the land, its boss and how to face it.'), label: T('Nghe ▸', 'Listen ▸'), can: true, open: () => { this.loreI++; UI.shop(mk()); } });
          const need = this.sealNeed(); out.push({ icon: '<span class="ic" style="--c:#b48aff">◈</span>', name: T('Ấn Trấn Hồn: ', 'Soul Seals: ') + (A.boss[i] ? T('kết giới đã phá', 'barrier broken') : Math.min(ADV_SEALS[i], A.seals[i] || 0) + '/' + ADV_SEALS[i]), desc: need ? T('Tinh anh ★ thường mang ấn; rương sắt và rương vàng cũng có thể chứa ấn.', 'Elites ★ often carry seals; iron and golden chests may hold one too.') : T('Đấu trường trùm đã mở.', 'The boss arena is open.'), label: need ? '◈ ' + need : '✔', done: !need, can: false, why: T('Hạ tinh anh ★ hoặc mở rương để tìm ấn', 'Defeat ★ elites or open chests to find seals') });
          out.push({ icon: '<span class="ic" style="--c:#ffd34e">🏺</span>', name: T('Bảo vật đã có: ', 'Relics found: ') + Object.keys(A.relic).length + '/' + ADV_RELICS.length, desc: T('Bảo vật cho chỉ số vĩnh viễn trong Phiêu lưu. Nhặt trùng sẽ lên cấp (tối đa 3).', 'Relics grant permanent Adventure bonuses. Duplicates level them up (max 3).'), label: T('Xem ▸', 'View ▸'), can: true, open: () => UI.shop(this.relicMenu(() => UI.shop(mk()))) });
          return out; } };
      o.close = () => { this.paused = false; Input.active = true; this.makePlayer(this.p.x, this.p.hp / this.p.maxHp); }; return o; };
    return mk();
  }
  relicMenu(back) {
    const A = this.A;
    return { title: T('Bảo vật', 'Relics'), note: T('Tìm trong rương, trên tinh anh, trùm, hoặc mua của Lão Hàng Rong. Vùng sâu hơn có bảo vật hiếm hơn.', 'Found in chests, on elites and bosses, or bought from the peddler. Deeper lands hide rarer relics.'), close: back,
      items: () => ADV_RELICS.map((r) => { const lv = A.relic[r.id] || 0; return { icon: '<span class="ic" style="--c:' + r.c + '">' + (lv ? r.ic : '?') + '</span>', name: lv ? L(r) + ' · ' + T('Cấp ', 'Lv ') + lv + '/3' : '???', desc: lv ? L({ vi: r.d, en: r.de }) + T(' mỗi cấp', ' per level') : T('Xuất hiện từ ', 'Appears from ') + regionName(r.r), label: lv ? '★'.repeat(lv) + '☆'.repeat(3 - lv) : '🔒', done: lv > 0, can: false, why: T('Chưa tìm thấy', 'Not found yet') }; }) };
  }
  merchantMenu(m) {
    const i = this.ri, A = this.A, gold = () => S.gold, potC = 40 + i * 25, beltC = 350 * (A.potMax - 2) + i * 60, relC = 700 + i * 300, mapC = 220 + i * 90, sealC = 600 + i * 220;
    return { title: L(m) + ' · ' + regionName(i), note: '<i>“' + esc(P2(pickR(ADV_CHAT.merchant))) + '”</i>',
      items: () => { const out = [];
        out.push({ icon: '<span class="ic" style="--c:#7cf29a">🧪</span>', name: T('Bình hồi phục', 'Healing potion') + ' (' + A.pot + '/' + A.potMax + ')', desc: T('Hồi 25% máu ngay và thêm máu trong vài giây. Phím X hoặc nút bình. Tự đầy lại khi về trại.', 'Restores 25% health at once, more over a few seconds. Key X or the flask button. Refills at camp.'), label: A.pot >= A.potMax ? T('Đầy', 'Full') : '💰 ' + potC, done: A.pot >= A.potMax, can: gold() >= potC, buy: () => { addGold(-potC); A.pot++; } });
        if (A.potMax < POT_MAX) out.push({ icon: '<span class="ic" style="--c:#7cf29a">🎽</span>', name: T('Đai đeo bình', 'Potion belt') + ' ' + A.potMax + ' → ' + (A.potMax + 1), desc: T('Mang thêm một bình thuốc (vĩnh viễn).', 'Carry one more potion (permanent).'), label: '💰 ' + beltC, can: gold() >= beltC, buy: () => { addGold(-beltC); A.potMax++; A.pot = A.potMax; } });
        if (m.relic) { const r = RELIC[m.relic], lv = A.relic[r.id] || 0; out.push({ icon: '<span class="ic" style="--c:' + r.c + '">' + r.ic + '</span>', name: L(r) + (lv ? ' (' + T('Cấp ', 'Lv ') + lv + ' → ' + (lv + 1) + ')' : ''), desc: L({ vi: r.d, en: r.de }) + T(' mỗi cấp · chỉ một món', ' per level · one only'), label: '💰 ' + relC, can: gold() >= relC, buy: () => { addGold(-relC); m.relic = null; this.grantRelic(r.id); } }); }
        if (m.map) out.push({ icon: '<span class="ic" style="--c:#c9a46a">🗺</span>', name: T('Bản đồ kho báu', 'Treasure map'), desc: T('Đánh dấu một Rương Vàng ẩn trong vùng này.', 'Marks a hidden Golden Chest in this land.'), label: '💰 ' + mapC, can: gold() >= mapC, buy: () => { addGold(-mapC); m.map = false; const x = Math.max(this.camp + 400, Math.min(this.arena - 200, this.p.x + (rnd() < 0.5 ? -1 : 1) * (700 + rnd() * 500))); this.addChest(x, 2); Hub.toast(T('Rương Vàng đã hiện trên bản đồ nhỏ', 'Golden Chest marked on the minimap')); } });
        if (m.seal && this.sealNeed() > 0) out.push({ icon: '<span class="ic" style="--c:#b48aff">◈</span>', name: T('Ấn Trấn Hồn (hàng hiếm)', 'Soul Seal (rare)'), desc: T('Lão “nhặt được” ở đâu đó. Đừng hỏi.', 'He “found” it somewhere. Do not ask.'), label: '💰 ' + sealC, can: gold() >= sealC, buy: () => { addGold(-sealC); m.seal = false; A.seals[i] = (A.seals[i] || 0) + 1; } });
        return out; } };
  }
  // ---------- vẽ thế giới (đợt 8: đồ vật tả thực dựng sẵn theo ánh sáng bản đồ – advart.js) ----------
  drawWorld(c, WX, WY, z) {
    const gy = WY(0), T2 = this.scene.time, st = this.A.boss[this.ri] || 0, vw = this.api.vw(), Lt = this.scene.light || LT0, mid = this.scene.mapId || this.R.map, on = (x, m) => x > -m && x < vw + m;
    c.save();
    // cổng trại (cột gỗ + dây thừng + giấy) và đèn đá cạnh chiếu ẩn sĩ
    const cg = WX(this.camp); if (on(cg, 120)) drawSprite(c, sprite('campgate', Lt, mid), cg, gy, z);
    const lx = WX(this.stalls[6].x + 74); if (on(lx, 60)) { drawSprite(c, sprite('lantern', Lt, mid), lx, gy, z); const fl = 0.8 + 0.2 * Math.sin(T2 * 9 + 1.3); glow(c, lx, gy - 53 * z, 30 * z, '#ffb060', 0.55 * fl); flame(c, lx, gy - 50 * z, 6 * z, T2, 1.3); }
    // đấu trường trùm: cột đá có ổ Ấn, màn kết giới mờ, cờ
    const ax = WX(this.arena); if (ax < vw + 140) { const need = this.sealNeed(), tot = ADV_SEALS[this.ri], have = tot - need;
      if (need > 0) { const a = 0.16 + Math.sin(T2 * 1.6) * 0.04; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(glowImg('#8a78c0'), ax - 34 * z, gy - 460 * z, 68 * z, 520 * z); c.globalAlpha = a * 1.4; c.strokeStyle = 'rgba(176,160,220,0.5)'; c.lineWidth = 1; c.beginPath(); for (let k = 0; k < 4; k++) { const xx = ax + Math.sin(T2 * 0.7 + k * 1.9) * 10 * z, y0 = gy - ((T2 * 40 + k * 110) % 420) * z; c.moveTo(xx, y0); c.lineTo(xx + 2 * z, y0 - 60 * z); } c.stroke(); c.restore(); }
      for (const x of [ax, WX(this.W - 20)]) if (on(x, 60)) drawSprite(c, sprite('pillar', Lt, mid), x, gy, z);
      if (!st) for (let k = 0; k < tot; k++) { const yy = gy - (60 + k * 40) * z, lit = k < have, r = 6 * z; c.beginPath(); c.moveTo(ax, yy - r * 1.3); c.lineTo(ax + r, yy); c.lineTo(ax, yy + r * 1.3); c.lineTo(ax - r, yy); c.closePath(); c.fillStyle = lit ? '#9a86c0' : '#16141a'; c.fill(); c.strokeStyle = lit ? 'rgba(236,228,255,0.6)' : 'rgba(120,112,104,0.5)'; c.lineWidth = 1; c.stroke(); if (lit) glow(c, ax, yy, 16 * z, '#a890e0', 0.5 + 0.15 * Math.sin(T2 * 3 + k)); }
      if (this.bossF && !this.bossF.dead) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.18 + Math.sin(T2 * 4) * 0.05; c.drawImage(glowImg('#c8503a'), ax - 20 * z, gy - 460 * z, 40 * z, 520 * z); c.restore(); }
      if (on(ax, 120)) { const w = Math.sin(T2 * 2.2) * 3 * z; c.beginPath(); c.moveTo(ax + 15 * z, gy - 196 * z); c.lineTo(ax + 56 * z, gy - 194 * z + w * 0.3); c.lineTo(ax + 54 * z + w, gy - 132 * z); c.lineTo(ax + 15 * z, gy - 136 * z); c.closePath(); c.fillStyle = '#4a1c18'; c.fill(); c.strokeStyle = 'rgba(12,8,8,0.5)'; c.lineWidth = 1; c.stroke(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(ax + 15 * z, gy - 196 * z, 6 * z, 60 * z);
        c.strokeStyle = 'rgba(176,140,80,0.7)'; c.lineWidth = 1.4 * z; c.beginPath(); c.arc(ax + 35 * z + w * 0.5, gy - 166 * z, 9 * z, 0, 7); c.stroke(); glyph(c, 'crown', ax + 35 * z + w * 0.5, gy - 166 * z, 11 * z, 'rgba(176,140,80,0.75)'); } }
    // bãi quái: đống lửa trại, hang sói, bãi mộ, đá vụn dưới tượng
    for (const s of this.sites) { const x = WX(s.x); if (on(x, 200)) this.drawSite(c, s, x, gy, z, T2, Lt, mid); }
    // quầy hàng
    for (const s of this.stalls) { const x = WX(s.x); if (!on(x, 140)) continue; if ((s.k === 'altar' || s.k === 'portal') && !st) continue; this.drawStall(c, s, x, gy, z, T2, Lt, mid); }
    for (const q of this.pois) { const x = WX(q.x); if (!on(x, 140)) continue; if (q.k === 'chest') this.drawChest(c, q, x, gy, z, T2, Lt, mid); else if (q.k === 'shrine') this.drawShrine(c, q, x, gy, z, T2, Lt, mid); else if (q.k === 'secret') { drawSprite(c, sprite('secret', Lt, mid, q.kind * 2 + (q.found ? 1 : 0)), x, gy, z, q.found ? 0.9 : 1);
      if (!q.found) { const d = Math.abs(q.x - this.p.x), a = Math.max(0, Math.min(1, (560 - d) / 260)); if (a > 0) { const tw = Math.max(0, Math.sin(T2 * 2.3 + q.si * 2.1)), sy = gy - (q.kind === 1 ? 84 : q.kind === 2 ? 60 : 30) * z, sx = x + (q.kind === 1 ? -4 : 6) * z; glow(c, sx, sy, 26 * z, '#e8c070', a * (0.25 + tw * 0.4)); c.save(); c.globalAlpha = a * (0.4 + tw * 0.6); c.strokeStyle = '#fff2d0'; c.lineWidth = 1.1; c.beginPath(); const r = (4 + tw * 5) * z; c.moveTo(sx - r, sy); c.lineTo(sx + r, sy); c.moveTo(sx, sy - r); c.lineTo(sx, sy + r); c.stroke(); c.restore(); } }
      else if (q.t < 2) { glow(c, x, gy - 40 * z, 80 * z, '#e8c070', 0.7 * (1 - q.t / 2)); } } else if (q.k === 'merchant') { const cx = x + 70 * z; drawSprite(c, sprite('cart', Lt, mid), cx, gy, z); glow(c, cx + 56 * z, gy - 99 * z, 22 * z, '#ffb060', 0.5 + 0.08 * Math.sin(T2 * 7)); } }
    // vòng mảnh dưới chân tinh anh (màu thuộc tính đã dịu)
    for (const f of this.b.f) if (f.elite && !f.dead) { const x = WX(f.rx != null ? f.rx : f.x), y = WY(f.ry != null ? f.ry : f.y); if (!on(x, 100)) continue; const r = (f.hw * f.sc + 24) * z;
      c.strokeStyle = f.affM || (f.affM = al(calm(f.affC || '#c9573b', 0.45), 0.55)); c.globalAlpha = 0.55 + Math.sin(T2 * 3 + f.x) * 0.15; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y + 1, r, r * 0.2, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    // vật phẩm rơi: tiền đồng lỗ vuông, mảnh ấn tinh thể, hồ lô thuốc, bảo vật
    for (const k of this.coins) { const x = WX(k.x), y = WY(k.y); if (!on(x, 40)) continue;
      if (!k.kind) { const w = Math.max(0.8, Math.abs(Math.cos(k.t * 6)) * 6.4 * z); c.fillStyle = '#7a5a24'; c.beginPath(); c.ellipse(x, y, w + 0.8, 6.6 * z + 0.4, 0, 0, 7); c.fill(); c.fillStyle = '#b8924a'; c.beginPath(); c.ellipse(x, y, w, 6 * z, 0, 0, 7); c.fill(); if (w > 2.4) { c.fillStyle = '#2a1e10'; c.fillRect(x - w * 0.28, y - 1.6 * z, w * 0.56, 3.2 * z); c.fillStyle = 'rgba(255,240,200,0.5)'; c.fillRect(x - w * 0.6, y - 4.6 * z, w * 0.5, 1); } continue; }
      const bob = Math.sin(k.t * 3) * 3 * z, yy = y - 10 * z + bob;
      if (k.kind === 'seal') { glow(c, x, yy, 26 * z, '#9a86c8', 0.55); c.beginPath(); c.moveTo(x, yy - 13 * z); c.lineTo(x + 8 * z, yy - 1 * z); c.lineTo(x, yy + 13 * z); c.lineTo(x - 8 * z, yy); c.closePath(); c.fillStyle = '#5a4a7a'; c.fill(); c.beginPath(); c.moveTo(x, yy - 13 * z); c.lineTo(x + 8 * z, yy - 1 * z); c.lineTo(x, yy + 2 * z); c.closePath(); c.fillStyle = '#a894d0'; c.fill(); c.strokeStyle = 'rgba(16,12,20,0.6)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, yy - 13 * z); c.lineTo(x + 8 * z, yy - 1 * z); c.lineTo(x, yy + 13 * z); c.lineTo(x - 8 * z, yy); c.closePath(); c.stroke(); }
      else if (k.kind === 'pot') { glow(c, x, yy, 18 * z, '#9ab890', 0.35); c.fillStyle = '#3a2a1c'; c.fillRect(x - 1.6 * z, yy - 15 * z, 3.2 * z, 3 * z); c.fillStyle = '#5a6a4a'; c.beginPath(); c.arc(x, yy - 7 * z, 4 * z, 0, 7); c.arc(x, yy + 2 * z, 7 * z, 0, 7); c.fill(); c.fillStyle = 'rgba(230,240,220,0.45)'; c.beginPath(); c.ellipse(x - 2.6 * z, yy, 1.4 * z, 3 * z, 0.3, 0, 7); c.fill(); c.strokeStyle = '#8a3a2a'; c.lineWidth = 1.2 * z; c.beginPath(); c.moveTo(x - 3.4 * z, yy - 3.4 * z); c.lineTo(x + 3.4 * z, yy - 3.4 * z); c.stroke(); }
      else { const rc = calm(RELIC[k.id] ? RELIC[k.id].c : '#c8b890', 0.45); glow(c, x, yy, 26 * z, rc, 0.5); c.fillStyle = '#5a4630'; c.beginPath(); c.arc(x, yy, 7.4 * z, 0, 7); c.fill(); c.fillStyle = rc; c.beginPath(); c.arc(x, yy, 5.4 * z, 0, 7); c.fill(); c.strokeStyle = 'rgba(20,14,8,0.6)'; c.lineWidth = 0.8; c.stroke(); c.fillStyle = 'rgba(255,248,230,0.5)'; c.beginPath(); c.arc(x - 1.8 * z, yy - 1.8 * z, 1.6 * z, 0, 7); c.fill(); } }
    c.restore();
    // người trong trại + lão hàng rong
    const vis = (f) => { const x = WX(f.x); if (!on(x, 100)) return; const v = visOf(this.scene.vis, f), A = f.na; v.dp = null;
      if (A) { v.p.set(A.p); const br = Math.sin(T2 * 1.7 + v.seed); v.p[0] += br * 0.7; v.p[2] += br * 1.4; v.p[4] += br * 1.1; v.p[1] += Math.sin(T2 * 0.45 + v.seed * 3) * 2; }
      c.save(); c.translate(x, gy); c.scale(z * f.face * 0.95, z * 0.95); drawHuman(c, f, v, T2, { noWeapon: !f.tool, light: Lt, rim: this.scene.map && this.scene.map.fog });
      if (A && (A.seq === 'scroll') && !A.g) { const ft = solve(v.p), hx = (J[8] + J[12]) / 2 + 3, hy = (J[9] + J[13]) / 2 - ft - 2; c.save(); c.translate(hx, hy); c.rotate(-0.5); c.fillStyle = '#d9ceb4'; c.fillRect(-2, -9, 7, 16); c.fillStyle = 'rgba(40,30,20,0.55)'; c.fillRect(0, -6, 3, 0.8); c.fillRect(0, -3, 3, 0.8); c.fillRect(0, 0, 3, 0.8); c.fillStyle = '#5a3a24'; c.fillRect(-3, -10, 9, 2); c.fillRect(-3, 7, 9, 2); c.restore(); }
      c.restore(); };
    for (const f of this.npcs) vis(f); for (const q of this.pois) if (q.f) vis(q.f);
    if (this.sparks.length) { c.save(); c.globalCompositeOperation = 'lighter'; c.lineWidth = 1.3 * z; for (const s of this.sparks) { const x = WX(s.x), y = WY(s.y), a = 1 - s.t / s.l; c.strokeStyle = 'rgba(255,' + (170 + a * 70 | 0) + ',110,' + a.toFixed(2) + ')'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - s.vx * 0.016 * z, y - s.vy * 0.016 * z); c.stroke(); } c.restore(); }
  }
  drawSite(c, s, x, gy, z, T2, Lt, mid) {
    if (s.kind === 'camp') { const fx = x + 20 * z; drawSprite(c, sprite('campfire', Lt, mid), fx, gy, z); const lit = s.st !== 2 || s.t < 25, k = s.st === 2 ? Math.max(0.25, 1 - s.t / 25) : 1;
      if (lit) { const fl = 0.8 + 0.14 * Math.sin(T2 * 9 + s.x) + 0.08 * Math.sin(T2 * 23 + s.x); glow(c, fx, gy - 14 * z, 70 * z * k, '#e8702a', 0.55 * fl * k); flame(c, fx - 4 * z, gy - 6 * z, 15 * z * k, T2, s.x * 0.01); flame(c, fx + 5 * z, gy - 6 * z, 11 * z * k, T2, s.x * 0.02 + 2); }
      c.save(); c.strokeStyle = 'rgba(200,194,186,' + (lit ? 0.1 : 0.16) + ')'; c.lineWidth = 2.4 * z; c.beginPath(); for (let k2 = 0; k2 < 2; k2++) { const sx = fx + (k2 - 0.5) * 4 * z; c.moveTo(sx, gy - 30 * z); c.bezierCurveTo(sx + Math.sin(T2 * 0.9 + k2) * 9 * z, gy - 70 * z, sx - Math.sin(T2 * 0.7 + k2) * 10 * z, gy - 110 * z, sx + 12 * z + Math.sin(T2 * 0.5 + k2) * 8 * z, gy - 150 * z); } c.stroke(); c.restore(); }
    else if (s.kind === 'pack') drawSprite(c, sprite('den', Lt, mid), x + 30 * z, gy, z);
    else if (s.kind === 'haunt') { const gx = x - 20 * z; drawSprite(c, sprite('graves', Lt, mid), gx, gy, z); const fl = 0.8 + 0.2 * Math.sin(T2 * 7 + s.x); glow(c, gx + 16 * z, gy - 10 * z, 22 * z, '#ffb060', 0.45 * fl); flame(c, gx + 12 * z, gy - 7 * z, 4 * z, T2, 1); }
    else if (s.kind === 'dormant') drawSprite(c, sprite('rubble', Lt, mid), x, gy, z);
  }
  drawStall(c, s, x, gy, z, T2, Lt, mid) {
    const k = s.k === 'sage' ? 'sage' : s.k; drawSprite(c, sprite(k, Lt, mid), x, gy, z);
    if (k === 'smith') { const fl = 0.75 + 0.15 * Math.sin(T2 * 11) + 0.1 * Math.sin(T2 * 23.7); glow(c, x - 45 * z, gy - 30 * z, 46 * z, '#e8702a', 0.6 * fl); flame(c, x - 50 * z, gy - 21 * z, 10 * z, T2, 0.3); flame(c, x - 40 * z, gy - 21 * z, 8 * z, T2, 2.1); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,150,70,' + (0.5 * fl).toFixed(2) + ')'; c.fillRect(x - 58 * z, gy - 23 * z, 26 * z, 3 * z); c.restore(); }
    else if (k === 'way') { const a = 0.35 + 0.2 * Math.sin(T2 * 1.7); glow(c, x, gy - 98 * z, 42 * z, '#8ab8d8', a * 0.7); c.save(); c.translate(x, gy); c.scale(z, z); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(150,200,230,' + a.toFixed(2) + ')'; c.lineWidth = 1.1; waystoneGlyph(c); c.restore(); }
    else if (k === 'sage') { const fl = 0.85 + 0.15 * Math.sin(T2 * 3.1); glow(c, x - 59 * z, gy - 116 * z, 40 * z, '#ffae5a', 0.6 * fl); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,190,110,' + (0.35 * fl).toFixed(2) + ')'; c.fillRect(x - 67 * z, gy - 127 * z, 16 * z, 22 * z); c.restore(); }
    else if (k === 'altar') { glow(c, x, gy - 80 * z, 46 * z, '#e8702a', 0.55); flame(c, x, gy - 76 * z, 22 * z, T2, 0.7); flame(c, x - 7 * z, gy - 76 * z, 13 * z, T2, 2.3); flame(c, x + 7 * z, gy - 76 * z, 14 * z, T2, 4.1); }
    else if (k === 'portal') { const nx = this.ri + 1 <= this.A.unlocked && this.ri + 1 < REGIONS.length, a = nx ? 0.45 + 0.1 * Math.sin(T2 * 1.3) : 0.12; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(glowImg(nx ? '#b0a8d0' : '#807870'), x - 58 * z, gy - 210 * z, 116 * z, 210 * z);
      if (nx) { c.strokeStyle = 'rgba(210,200,240,0.25)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 4; i++) { const r = (18 + i * 12) * z; c.ellipse(x, gy - 104 * z, r * 0.8, r * 1.6, 0, T2 * (0.4 + i * 0.15), T2 * (0.4 + i * 0.15) + 2.2); } c.stroke(); } c.restore(); }
    else if (k === 'bounty') { const bt = this.A.bounty[this.ri]; if (bt && bt.got >= 8 + bt.tier * 4) { const a = 0.6 + 0.3 * Math.sin(T2 * 3); glow(c, x, gy - 100 * z, 50 * z, '#e08a6e', a * 0.4); c.globalAlpha = a; glyph(c, 'seal', x, gy - 182 * z, 12 * z, '#e08a6e'); c.globalAlpha = 1; } }
  }
  drawChest(c, q, x, gy, z, T2, Lt, mid) {
    const a = q.open ? Math.max(0, 1 - Math.max(0, q.t - 8) / 2) : 1; if (a <= 0) return;
    const sh = q.mimic && !q.open ? Math.sin(T2 * 30) * (Math.sin(T2 * 1.3) > 0.85 ? 1.6 : 0) * z : 0;
    if (!q.open && q.tier === 2) glow(c, x, gy - 22 * z, 46 * z, '#d8a850', 0.3 + Math.sin(T2 * 2.4) * 0.08);
    c.save(); c.globalAlpha = a; drawSprite(c, sprite('chest', Lt, mid, q.tier), x + sh, gy, z);
    const L = sprite('lid', Lt, mid, q.tier); if (L) { c.translate(x + sh - 30 * z, gy - 34 * z); c.rotate(q.open ? -Math.min(1.9, q.t * 8) : 0); c.drawImage(L.c, -L.ax * z, -L.ay * z, L.w * z, L.h * z); }
    c.restore();
    if (q.open && q.t < 1.6) glow(c, x, gy - 50 * z, 70 * z, q.tier === 2 ? '#e8c070' : '#d8c8a8', 0.7 * (1 - q.t / 1.6));
  }
  drawShrine(c, q, x, gy, z, T2, Lt, mid) {
    drawSprite(c, sprite('shrine', Lt, mid, q.s.c), x, gy, z, q.used ? 0.85 : 1);
    if (!q.used) { const col = calm(q.s.c, 0.4); glow(c, x, gy - 46 * z, 36 * z, mx(col, '#ffb060', 0.5), 0.55 + 0.1 * Math.sin(T2 * 5)); flame(c, x, gy - 34 * z, 9 * z, T2, q.x * 0.01); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(210,204,196,0.16)'; c.lineWidth = 1.2 * z; c.beginPath(); for (let k = 0; k < 3; k++) { const sx = x + (k - 1) * 2 * z; c.moveTo(sx, gy - 38 * z); c.bezierCurveTo(sx + Math.sin(T2 + k) * 6 * z, gy - 70 * z, sx - Math.sin(T2 * 1.3 + k) * 6 * z, gy - 96 * z, sx + Math.sin(T2 * 0.7 + k) * 5 * z, gy - 124 * z); } c.stroke(); c.restore(); }
  }
  // lời thoại: tấm kính tối, viền chỉ ngà, chữ nghiêng có chân, đuôi nhỏ – giữ trong màn hình
  bubble(c, s, x, y, z, vw) {
    const fs = 12.5; c.font = 'italic 400 ' + fs + 'px ' + SERIF; const maxW = 230, words = s.split(' '), lines = []; let ln = '';
    for (const w of words) { const t = ln ? ln + ' ' + w : w; if (c.measureText(t).width > maxW && ln) { lines.push(ln); ln = w; } else ln = t; } if (ln) lines.push(ln);
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 24, h = lines.length * (fs + 5) + 13, bx = Math.max(8, Math.min(vw - w - 8, x - w / 2)), by = Math.max(70, y - h);
    c.fillStyle = 'rgba(12,10,9,0.78)'; c.fillRect(bx, by, w, h); c.strokeStyle = 'rgba(236,230,218,0.26)'; c.lineWidth = 1; c.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
    const tx = Math.max(bx + 10, Math.min(bx + w - 10, x)); c.beginPath(); c.moveTo(tx - 5, by + h); c.lineTo(tx, by + h + 6); c.lineTo(tx + 5, by + h); c.closePath(); c.fillStyle = 'rgba(12,10,9,0.78)'; c.fill();
    c.fillStyle = 'rgba(224,138,110,0.85)'; c.fillRect(bx, by, 2, h);
    c.fillStyle = '#ece6da'; c.textAlign = 'left'; lines.forEach((l, k) => c.fillText(l, bx + 13, by + 6 + fs + k * (fs + 5) - 1));
    BUB[0] = bx; BUB[1] = by; BUB[2] = w; BUB[3] = h + 6; return BUB;
  }
  // bảng tên kẻ địch: chỉ hiện cho mục tiêu / kẻ ở gần (mờ dần theo khoảng cách), không bao giờ chồng nhau hay bị cắt ở mép
  drawTags(c, WX, WY, z, vw) {
    const p = this.p, lt = p.lockOn && p.lt && !p.lt.dead ? p.lt : null, near = this.focus()[1] || null, C = TAGC; C.length = 0; if (this.cine && this.cine.full) return;
    for (const f of this.b.f) { if (!f.mob || f.dead || !f.tagN || (f.idle === 'statue' && !f.aw)) continue; const x = WX(f.rx != null ? f.rx : f.x); if (x < 8 || x > vw - 8) continue;
      const d = Math.abs(f.x - p.x), tgt = f === lt || f === near, pr = f.boss ? 4 : tgt ? 3 : f.champ ? 2 : f.elite ? 1 : 0, maxD = f.boss ? 2000 : f.elite ? 760 : 520; if (d > maxD && !tgt) continue;
      const a = tgt || f.boss ? 1 : Math.max(0, Math.min(1, (maxD - d) / 200)); if (a < 0.05) continue; C.push([pr, d, f, x, a]); }
    C.sort((u, v) => v[0] - u[0] || u[1] - v[1]); const B = TAGB; B.length = 0; let n = 0;
    c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    for (const [pr, , f, x0, a] of C) { if (n >= 5) break;
      const nm = f.tagN.toUpperCase(), lv = f.tagL, fs = 10.5, gl = f.boss ? 'crown' : f.champ ? 'blades' : f.elite ? 'seal' : null;
      c.font = '600 ' + fs + 'px ' + SERIF; lsp(c, 1.4); const nw = c.measureText(nm).width; c.font = '600 9px system-ui, sans-serif'; lsp(c, 1); const lw = c.measureText(lv).width; const pips = (f.aff && f.aff.length) || 0;
      const w = (gl ? 14 : 0) + nw + 7 + lw + (pips ? 6 + pips * 6 : 0) + (f.seal ? 12 : 0), h = 15; let x = x0 - w / 2; if (x < 6) x = 6; if (x + w > vw - 6) x = vw - 6 - w; if (Math.abs(x + w / 2 - x0) > 60) continue;
      let y = WY(f.ry != null ? f.ry : f.y) - ((f.hh || 150) * f.sc + 30) * z;
      for (let it = 0; it < 3; it++) { let hit = false; for (let k = 0; k < B.length; k += 4) if (x < B[k] + B[k + 2] + 4 && x + w + 4 > B[k] && Math.abs(y - B[k + 1]) < h + 2) { y = B[k + 1] - h - 3; hit = true; } if (!hit) break; }
      let ok = true; for (let k = 0; k < B.length; k += 4) if (x < B[k] + B[k + 2] + 4 && x + w + 4 > B[k] && Math.abs(y - B[k + 1]) < h + 2) ok = false; if (!ok || y < (pr >= 3 ? 64 : 96)) continue;
      B.push(x, y, w, h); n++;
      c.globalAlpha = a; const col = f.boss || pr === 3 ? '#ece6da' : 'rgba(236,230,218,0.82)', acc = f.boss || f.champ ? '#e08a6e' : f.elite ? calm(f.affC || '#c9573b', 0.4) : null;
      c.fillStyle = 'rgba(10,9,8,0.5)'; c.fillRect(x - 5, y - 11, w + 10, h); if (acc) { c.fillStyle = acc; c.fillRect(x - 5, y + h - 12, w + 10, 1); }
      let cx = x; if (gl) { glyph(c, gl, cx + 5, y - 4, 10, acc || col); cx += 14; }
      c.font = '600 ' + fs + 'px ' + SERIF; lsp(c, 1.4); c.fillStyle = col; c.fillText(nm, cx, y); cx += nw + 7;
      c.font = '600 9px system-ui, sans-serif'; lsp(c, 1); c.fillStyle = 'rgba(236,230,218,0.5)'; c.fillText(lv, cx, y); cx += lw;
      if (pips) { cx += 6; for (const id of f.aff) { c.fillStyle = calm(AFX[id].c, 0.4); c.fillRect(cx, y - 6, 3.4, 3.4); cx += 6; } }
      if (f.seal) glyph(c, 'seal', cx + 7, y - 4, 9, '#a894d0'); }
    lsp(c, 0); c.restore();
  }
  drawOver(c, WX, WY, z) {
    const T2 = this.scene.time, vw = this.api.vw(), gy = WY(0);
    this.drawTags(c, WX, WY, z, vw);
    // dấu "!" khi quái vừa phát hiện người chơi (than hồng, nảy lên rồi tắt)
    for (const f of this.b.f) if (f.markT > 0 && !f.dead) { const x = WX(f.rx != null ? f.rx : f.x); if (x < 10 || x > vw - 10) continue; const u = 1.2 - f.markT, y = WY(f.ry != null ? f.ry : f.y) - ((f.hh || 150) * f.sc + 50) * z - Math.min(1, u * 6) * 8, a = Math.min(1, f.markT * 2.5, u * 8);
      c.save(); c.globalAlpha = a; c.font = '700 19px ' + SERIF; c.textAlign = 'center'; c.fillStyle = 'rgba(10,9,8,0.65)'; c.fillText('!', x + 1, y + 1); c.fillStyle = '#e08a6e'; c.fillText('!', x, y); c.restore(); }
    // tiếng quát / lời trùm / chuyện vãn nghe lỏm quanh đống lửa
    for (const q of this.barks) { const f = q.f; if (f.dead && !q.keep) continue; const x = WX(f.rx != null ? f.rx : f.x); if (x < -40 || x > vw + 40) continue; const y = WY(f.ry != null ? f.ry : f.y) - ((f.hh || 150) * f.sc * (f.crouch ? 0.7 : f.dead ? 0.3 : 1) + 36) * z;
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, q.t * 3, (q.t0 - q.t) * 6)) * (q.quiet ? 0.82 : 1); this.bubble(c, q.s, x, y, z, vw); c.restore(); }
    // gợi ý tương tác (tính khung trước để nhãn quầy né nó)
    let PR = null; if (this.near) { const k = this.near.k, x0 = WX(this.near.x), y = Math.max(96, gy - (TOPY[k] || 196) * z - 4);
      const lbl = (k === 'portal' ? T('Sang ', 'Go to ') + regionName(Math.min(REGIONS.length - 1, this.ri + 1)) : k === 'altar' ? T('Đài Thách Đấu', 'Challenge Altar') : k === 'traveler' ? T('Trò chuyện · ', 'Talk · ') + L(this.near) : k === 'way' ? T('Bản đồ thế giới', 'World map') : k === 'chest' ? T('Mở ', 'Open ') + L(CHEST[this.near.tier]) : k === 'secret' ? T('Khám phá · ', 'Search · ') + P2(SECN[this.near.kind]) : k === 'shrine' ? T('Cầu phúc · ', 'Pray · ') + L(this.near.s) : k === 'sage' ? T('Trò chuyện · ', 'Talk · ') + L(ADV_NPC[this.ri]) : k === 'merchant' ? T('Trò chuyện · ', 'Talk · ') + L(this.near) : (Hub.lang() === 'en' ? this.near.en : this.near.vi)).toUpperCase();
      c.save(); c.font = '600 11px ' + SERIF; lsp(c, 2); const tw = c.measureText(lbl).width; lsp(c, 0); c.restore(); const kw = 18, w = kw + 10 + tw + 18, x = Math.max(8, Math.min(vw - w - 8, x0 - w / 2)); PR = { x, y, w, kw, lbl }; }
    // tên quầy: chỉ hiện khi lại gần, mờ dần theo khoảng cách, không đè lên nhau hay lên gợi ý
    const LB = TAGB; LB.length = 0; if (PR) LB.push(PR.x, PR.y - 15, PR.w, 24);
    const IN = this.intro && this.intro.t < this.intro.dur - 0.5;
    if (this.chat && !this.paused && !IN) { const f = this.chat.f, x = WX(f.x); let y = WY(f.y) - (f.hh * f.sc * 0.95 + 30) * z; if (PR && Math.abs(x - (PR.x + PR.w / 2)) < PR.w / 2 + 125) y = Math.min(y, PR.y - 24); if (x > -40 && x < vw + 40) { c.save(); c.globalAlpha = Math.min(1, this.chat.t * 3); const r = this.bubble(c, this.chat.s, x, y, z, vw); LB.push(r[0], r[1], r[2], r[3]); c.restore(); } }
    c.save(); c.textAlign = 'center';
    const SL = this.stalls.filter((s) => s !== this.near && Math.abs(s.x - this.p.x) < 330 && !((s.k === 'altar' || s.k === 'portal') && (!(this.A.boss[this.ri]) || this.bossF || (this.ev && this.ev.k === 'trial')))).sort((u, v) => Math.abs(u.x - this.p.x) - Math.abs(v.x - this.p.x));
    if (!IN) for (const s of SL) { const d = Math.abs(s.x - this.p.x), x = WX(s.x), a = Math.min(1, (330 - d) / 140) * 0.85; if (a < 0.05 || x < 30 || x > vw - 30) continue;
      const nm = (Hub.lang() === 'en' ? s.en : s.vi).toUpperCase(), y = gy - (TOPY[s.k] || 196) * z; c.font = '600 10.5px ' + SERIF; lsp(c, 2); const w = c.measureText(nm).width + 16, bx = x - w / 2, by = y - 12;
      let hit = false; for (let k = 0; k < LB.length; k += 4) if (bx < LB[k] + LB[k + 2] + 6 && bx + w + 6 > LB[k] && by < LB[k + 1] + LB[k + 3] && by + 17 > LB[k + 1]) hit = true; if (hit) continue; LB.push(bx, by, w, 17);
      c.globalAlpha = a; c.fillStyle = 'rgba(10,9,8,0.42)'; c.fillRect(bx, by, w, 17); c.fillStyle = 'rgba(236,230,218,0.86)'; c.fillText(nm, x + 1, y); }
    lsp(c, 0); c.globalAlpha = 1; c.restore();
    // dấu nhiệm vụ trên đầu ẩn sĩ: hình thoi chỉ mảnh màu than hồng, nhịp thở chậm
    { const A = this.A, qs = A.q[this.ri] || { i: 0, on: false, got: 0 }, Q = ADV_NPC[this.ri].q[qs.i], sg = this.sage; if (Q && sg && !(this.chat && this.chat.f === sg && !this.paused)) { const fin = qs.on && qs.got >= Q.n, mark = !qs.on ? '!' : fin ? '?' : ''; const x = WX(sg.x);
      if (mark && x > 10 && x < vw - 10) { const y = gy - (sg.hh * 0.95 + 34) * z + Math.sin(T2 * 2) * 2, a = 0.7 + 0.25 * Math.sin(T2 * 2.4), r = 8; c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(10,9,8,0.55)'; c.beginPath(); c.moveTo(x, y - r - 2); c.lineTo(x + r + 2, y); c.lineTo(x, y + r + 2); c.lineTo(x - r - 2, y); c.closePath(); c.fill(); c.strokeStyle = '#e08a6e'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.stroke();
        c.font = '700 11px ' + SERIF; c.textAlign = 'center'; c.fillStyle = '#ece6da'; c.fillText(mark, x, y + 4); c.restore(); } } }
    // gợi ý tương tác: phím trong khung chỉ mảnh + chữ in hoa giãn
    if (PR) { const { x, y, w, kw, lbl } = PR; c.save();
      c.fillStyle = 'rgba(10,9,8,0.66)'; c.fillRect(x, y - 15, w, 24); c.strokeStyle = 'rgba(236,230,218,0.24)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y - 14.5, w - 1, 23);
      c.strokeStyle = 'rgba(236,230,218,0.7)'; c.strokeRect(x + 6.5, y - 10.5, kw - 1, 15); if (Touch.on) glyph(c, 'talk', x + 6 + kw / 2, y - 3, 10, '#ece6da'); else { c.font = '700 10px system-ui, sans-serif'; lsp(c, 0); c.textAlign = 'center'; c.fillStyle = '#ece6da'; c.fillText('F', x + 6 + kw / 2, y + 1); }
      c.font = '600 11px ' + SERIF; lsp(c, 2); c.textAlign = 'left'; c.fillStyle = '#ece6da'; c.fillText(lbl, x + kw + 16, y + 1); lsp(c, 0); c.restore(); }
    if (this.ev && this.ev.k === 'moon') { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(232,170,168,' + (0.42 + Math.sin(T2 * 1.5) * 0.04).toFixed(3) + ')'; c.fillRect(-50, -50, vw + 100, this.api.vh() + 100); c.restore(); }
  }
  cineHud(c, VW, VH, narrow, port) { const INK = '#ece6da', MUT = 'rgba(236,230,218,0.62)', DIM = 'rgba(236,230,218,0.38)', ACC = '#e08a6e';
    { const C = this.cine, e = Math.max(0, Math.min(1, C.t / 0.45, (C.dur - C.t) / 0.5)), bh = Math.round(VH * 0.1 * (1 - (1 - e) * (1 - e))); c.save(); c.fillStyle = '#050404'; c.fillRect(-20, -20, VW + 40, bh + 20); c.fillRect(-20, VH - bh, VW + 40, bh + 20);
      const a = Math.max(0, Math.min(1, (C.t - 0.45) / 0.5, (C.dur - C.t) / 0.6)); if (a > 0) { const f = C.f, x = Math.round(VW * 0.07 - (1 - a) * 24), y = bh + (narrow ? 70 : 96); c.globalAlpha = a; c.textAlign = 'left';
        let fz = narrow ? 26 : 38; c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.12); const nm = f.name.toUpperCase(); let nw = c.measureText(nm).width; if (nw > VW * 0.86) { fz = Math.max(16, fz * VW * 0.86 / nw | 0); c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.12); nw = c.measureText(nm).width; }
        c.font = '600 ' + (narrow ? 9 : 10) + 'px system-ui, sans-serif'; lsp(c, 2.6); c.fillStyle = DIM; c.fillText((T('TRÙM VÙNG · ', 'LAND BOSS · ') + L(this.R) + ' · ' + f.tagL).toUpperCase(), x + 2, y - fz - 8);
        c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.12); c.fillStyle = 'rgba(8,7,6,0.55)'; c.fillText(nm, x + 2, y + 2); c.fillStyle = INK; c.fillText(nm, x, y); c.fillStyle = ACC; c.fillRect(x, y + 11, Math.min(nw, 40 + (C.t - 0.45) * 260), 1);
        c.font = 'italic 400 ' + (narrow ? 12.5 : 16) + 'px ' + SERIF; lsp(c, 0.8); c.fillStyle = MUT; c.fillText(P2(C.line.t), x, y + (narrow ? 30 : 36)); } lsp(c, 0); c.restore(); }
  }
  // đợt 14 – thẻ mở đầu vùng: số hồi/vùng, tên lớn có chân, chỉ than hồng mở rộng, một câu tả vùng, dòng tiến độ chinh phục
  introCard(c, VW, VH, narrow, port, INK, MUT, DIM, ACC) {
    const I = this.intro, t = I.t, a = Math.max(0, Math.min(1, (t - 0.1) / 0.7, (I.dur - t) / 0.9)); if (a <= 0) return; const i = this.ri, A = this.A, e = 1 - Math.pow(1 - a, 3);
    c.save(); c.textAlign = 'center'; const nm = L(this.R).toUpperCase(); let fz = narrow ? 32 : 54, cy = Math.max(Math.round(VH * (port ? 0.3 : 0.37)), (narrow ? 96 : 120) + fz); c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.14); let nw = c.measureText(nm).width; if (nw > VW * 0.84) { fz = Math.max(18, fz * VW * 0.84 / nw | 0); c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.14); nw = c.measureText(nm).width; }
    const top = cy - fz - (narrow ? 34 : 46), bot = cy + (narrow ? 66 : 92) + (I.sub ? 18 : 0), bw = Math.min(VW * 1.1, Math.max(nw + 320, VW * 0.78));
    { c.save(); c.globalAlpha = a; const hh = (bot - top) / 2, my = (top + bot) / 2; c.translate(VW / 2, my); c.scale(bw / 2 / hh, 1); const rg = c.createRadialGradient(0, 0, 0, 0, 0, hh * 1.25); rg.addColorStop(0, 'rgba(8,7,6,0.8)'); rg.addColorStop(0.55, 'rgba(8,7,6,0.66)'); rg.addColorStop(1, 'rgba(8,7,6,0)'); c.fillStyle = rg; c.fillRect(-hh * 1.3, -hh * 1.3, hh * 2.6, hh * 2.6); c.restore(); }
    const RM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'], dy = (1 - e) * 10;
    c.globalAlpha = a; c.font = '600 ' + (narrow ? 9.5 : 11) + 'px system-ui, sans-serif'; lsp(c, narrow ? 3.4 : 4.6); c.fillStyle = DIM; c.fillText((i < 8 ? T('HỒI I', 'ACT I') : T('HỒI II', 'ACT II')) + '   ·   ' + T('VÙNG ', 'LAND ') + RM[i], VW / 2, cy - fz - (narrow ? 14 : 20) + dy);
    c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.14); c.fillStyle = 'rgba(6,5,4,0.6)'; c.fillText(nm, VW / 2 + fz * 0.07 + 2, cy + 3 + dy); c.fillStyle = INK; c.fillText(nm, VW / 2 + fz * 0.07, cy + dy);
    const rw = Math.min(nw * 0.8, 40 + Math.max(0, t - 0.35) * 520), ry = cy + (narrow ? 13 : 19); c.fillStyle = ACC; c.fillRect(VW / 2 - rw / 2, ry, rw, 1); for (const sx of [-1, 1]) { const x = VW / 2 + sx * (rw / 2 + 7); c.beginPath(); c.moveTo(x, ry - 3); c.lineTo(x + 3, ry + 0.5); c.lineTo(x, ry + 4); c.lineTo(x - 3, ry + 0.5); c.closePath(); c.fill(); }
    let dz = narrow ? 13 : 17; c.font = 'italic 400 ' + dz + 'px ' + SERIF; lsp(c, 0.5); const ds = P2(ADV_MAPD[i] || ADV_MAPD[0]), dw = c.measureText(ds).width; if (dw > VW * 0.86) { dz = Math.max(10, dz * VW * 0.86 / dw); c.font = 'italic 400 ' + dz.toFixed(1) + 'px ' + SERIF; } c.fillStyle = MUT; c.fillText(ds, VW / 2, ry + (narrow ? 25 : 34));
    const done = A.boss[i] ? T('ĐÃ HẠ TRÙM', 'BOSS FELLED') : T('ẤN ', 'SEALS ') + Math.min(ADV_SEALS[i], A.seals[i] || 0) + '/' + ADV_SEALS[i];
    c.font = '700 ' + (narrow ? 8.5 : 10) + 'px system-ui, sans-serif'; lsp(c, 2.2); c.fillStyle = DIM; c.fillText([T('CẤP VÙNG ', 'AREA LV ') + this.R.lv, done, T('BÍ MẬT ', 'SECRETS ') + this.secN(i) + '/3', T('CHINH PHỤC ', 'CONQUERED ') + Math.round(this.comp(i) / 8 * 100) + '%'].join('   ·   '), VW / 2, ry + (narrow ? 44 : 60));
    if (I.sub) { c.font = 'italic 400 ' + (narrow ? 11 : 13) + 'px ' + SERIF; lsp(c, 0.4); c.fillStyle = 'rgba(224,138,110,0.9)'; c.fillText(I.sub, VW / 2, ry + (narrow ? 62 : 82)); }
    lsp(c, 0); c.restore();
  }
  // ---------- HUD (đợt 8): cùng ngôn ngữ với HUD trận đấu – kính tối, chỉ mảnh, chữ ngà in hoa giãn, kí hiệu nét thay emoji ----------
  hud(c, VW, VH, H) {
    const p = this.p, A = this.A, narrow = VW < 700, port = VH > VW; if (this.cine && this.cine.full) { this.cineHud(c, VW, VH, narrow, port); return; } const INK = '#ece6da', MUT = 'rgba(236,230,218,0.62)', DIM = 'rgba(236,230,218,0.38)', ACC = '#e08a6e', PW = Math.min(380, VW * 0.4);
    H.panel(p, 14, 12, PW, false);
    // cấp + kinh nghiệm: một dòng chữ nhỏ và một chỉ mảnh dưới bảng
    const P = PW < 300 ? 34 : 42, ly = 12 + P + 16; c.save(); c.textAlign = 'left'; c.font = '700 9.5px system-ui, sans-serif'; lsp(c, 2.2); const lvS = T('CẤP ', 'LV ') + A.lv; c.fillStyle = MUT; c.fillText(lvS, 14, ly); const lw = c.measureText(lvS).width + 10; lsp(c, 0);
    const xw = Math.max(40, PW * 0.6 - lw), xk = Math.min(1, A.xp / xpNeed(A.lv)); c.fillStyle = 'rgba(8,7,6,0.35)'; c.fillRect(13 + lw, ly - 5, xw + 2, 4); c.fillStyle = 'rgba(236,230,218,0.2)'; c.fillRect(14 + lw, ly - 4, xw, 2); c.fillStyle = '#b8ad96'; c.fillRect(14 + lw, ly - 4, xw * xk, 2);
    // nhật ký nhặt đồ: dòng nhỏ dưới thanh kinh nghiệm – vàng/XP cộng dồn, trượt vào rồi mờ đi (thay số bay lấp lánh quanh người)
    if (!this.paused) { let fy = ly + 24; c.textAlign = 'left'; for (const e of this.feed) { const age = e.t0 - e.t, a = Math.max(0, Math.min(1, e.t / 0.6, age * 6 + 0.15)), sl = Math.max(0, 0.18 - age) * 70; if (a <= 0) continue; c.globalAlpha = a;
      c.font = '600 ' + (narrow ? 11 : 12) + 'px system-ui, sans-serif'; lsp(c, 0.4); const w = c.measureText(e.s).width; c.fillStyle = 'rgba(8,7,6,0.4)'; c.fillRect(12 - sl, fy - 13, w + 32, 18); c.fillStyle = e.pop > 0 ? 'rgba(236,230,218,' + (e.pop * 1.2).toFixed(2) + ')' : e.c; c.fillRect(12 - sl, fy - 13, 1.5, 18);
      glyph(c, e.g, 22 - sl, fy - 4, 11, e.c); c.fillStyle = e.c; c.fillText(e.s, 33 - sl, fy); fy += 21; } c.globalAlpha = 1; lsp(c, 0); }
    // cột phải: vàng, bình thuốc, ấn, truy nã, nhiệm vụ (kí hiệu nét + chữ)
    { c.save(); c.translate(VW, 0); c.scale(1.7, 1); const g = c.createRadialGradient(0, 0, 10, 0, 0, 170); g.addColorStop(0, 'rgba(8,7,6,0.46)'); g.addColorStop(0.6, 'rgba(8,7,6,0.26)'); g.addColorStop(1, 'rgba(8,7,6,0)'); c.fillStyle = g; c.fillRect(-180, 0, 180, 170); c.restore(); } // nền tối mềm ở góc để chữ ngà đọc được trên nền sáng (tuyết, cát)
    const rx = VW - 16; let ry = 22; c.textAlign = 'right';
    const row = (g, s, col, big, gcol) => { c.font = (big ? '400 16px ' + SERIF : '600 ' + (narrow ? 11 : 12) + 'px system-ui, sans-serif'); lsp(c, big ? 1 : 0.6); c.fillStyle = col; c.fillText(s, rx, ry); const w = c.measureText(s).width; glyph(c, g, rx - w - 11, ry - (big ? 5 : 4), big ? 13 : 11, gcol || col); lsp(c, 0); ry += big ? 22 : (narrow ? 17 : 19); };
    row('coin', S.gold.toLocaleString(), INK, true, '#c8a464');
    row('flask', A.pot + ' / ' + A.potMax + (Touch.on ? '' : '   X'), A.pot ? INK : DIM, false, A.pot ? '#a8b898' : DIM);
    if (!A.boss[this.ri]) { const n = this.sealNeed(); row(n ? 'sealE' : 'seal', T('ẤN ', 'SEALS ') + Math.min(ADV_SEALS[this.ri], A.seals[this.ri] || 0) + ' / ' + ADV_SEALS[this.ri], n ? MUT : INK, false, n ? '#a894d0' : ACC); }
    const bt = A.bounty[this.ri]; if (bt) { const need = 8 + bt.tier * 4; row('board', Math.min(bt.got, need) + ' / ' + need, bt.got >= need ? ACC : MUT); }
    const qs = A.q[this.ri], Q = qs && qs.on ? ADV_NPC[this.ri].q[qs.i] : null; if (Q) { c.font = '600 12px system-ui, sans-serif'; let s = this.qName(Q); const mw = narrow ? VW * 0.34 : 260; while (s.length > 6 && c.measureText(s + '… 00/00').width > mw) s = s.slice(0, -2); if (s !== this.qName(Q)) s += '…'; row('scroll', s + '  ' + Math.min(qs.got, Q.n) + '/' + Q.n, qs.got >= Q.n ? ACC : MUT); }
    // dấu đã lưu: hiện tối đa một lần mỗi 25 giây (không nhấp nháy theo từng con quái), mờ dần trong 1.8 giây
    { const now = performance.now(); if (savedAt > savShow + 25000 && now - savedAt < 400) savShow = savedAt; const k = (now - savShow) / 1800; if (k >= 0 && k < 1) { c.globalAlpha = Math.min(1, (1 - k) * 2.5, k * 10); c.font = '700 9px system-ui, sans-serif'; lsp(c, 2); c.fillStyle = DIM; const s2 = T('ĐÃ LƯU', 'SAVED'); c.fillText(s2, rx, ry); const w2 = c.measureText(s2).width; lsp(c, 0); c.strokeStyle = DIM; c.lineWidth = 1; c.beginPath(); c.moveTo(rx - w2 - 14, ry - 3); c.lineTo(rx - w2 - 11, ry); c.lineTo(rx - w2 - 6, ry - 7); c.stroke(); c.globalAlpha = 1; ry += 14; } }
    // chúc phúc / sự kiện: tấm kính nhỏ, chỉ tiến độ màu than hồng
    let cy = ry + 4; const chip = (g, s, t, t0) => { c.font = '700 9.5px system-ui, sans-serif'; lsp(c, 1.8); const w = c.measureText(s).width + 34; c.fillStyle = 'rgba(10,9,8,0.55)'; c.fillRect(VW - 12 - w, cy - 13, w, 20); c.strokeStyle = 'rgba(236,230,218,0.2)'; c.lineWidth = 1; c.strokeRect(VW - 12 - w + 0.5, cy - 12.5, w - 1, 19);
      c.fillStyle = ACC; c.fillRect(VW - 12 - w, cy + 6, w * Math.max(0, Math.min(1, t / t0)), 1); glyph(c, g, VW - 12 - w + 12, cy - 3, 10, INK); c.fillStyle = INK; c.textAlign = 'right'; c.fillText(s, VW - 20, cy + 1); lsp(c, 0); cy += 26; };
    if (this.buff) { const s2 = SHRINE[this.buff.id]; chip(SHRG[this.buff.id] || 'shrine', L(s2).toUpperCase() + '  ' + Math.ceil(this.buff.t) + 's', this.buff.t, this.buff.t0); }
    if (this.ev && this.ev.k === 'moon') chip('moon', T('TRĂNG MÁU  ', 'BLOOD MOON  ') + Math.ceil(this.ev.t) + 's', this.ev.t, 45);
    if (this.ev && this.ev.k === 'ambush') { const n = this.b.f.filter((f) => this.ev.ids.includes(f.id) && !f.dead).length; chip('blades', T('PHỤC KÍCH · CÒN ', 'AMBUSH · LEFT ') + n, 1, 1); }
    if (this.ev && this.ev.k === 'trial') { const e = this.ev; chip('blades', T('THÍ LUYỆN · ĐỢT ', 'TRIAL · WAVE ') + Math.max(1, e.w) + '/' + ADV_TRIAL.length + (e.ids.length ? T(' · CÒN ', ' · LEFT ') + (e.live == null ? e.ids.length : e.live) : ''), Math.max(0, e.w - (e.ids.length ? 1 : 0)), ADV_TRIAL.length); }
    if (this.ev && this.ev.k === 'rescue') chip('talk', T('CỨU NGƯỜI · CÒN ', 'RESCUE · TIME ') + Math.ceil(this.ev.t) + 's', this.ev.t, 150);
    // bản đồ nhỏ: một chỉ mảnh giữa đỉnh màn hình (né bảng trái và cột phải), tên vùng in hoa bên dưới
    const W = this.W; let mx0, mw, my; if (port) { mx0 = 18; mw = VW - 36; my = 12 + P + 44; } else { const l = 14 + PW + 30, r = VW - (narrow ? 150 : 200); mw = Math.max(120, Math.min(420, r - l)); mx0 = l + Math.max(0, (r - l - mw) / 2); my = 24; }
    const X = (x) => mx0 + (x + W) / (2 * W) * mw;
    c.fillStyle = 'rgba(10,9,8,0.4)'; c.fillRect(mx0 - 8, my - 9, mw + 16, 18); c.fillStyle = 'rgba(236,230,218,0.24)'; c.fillRect(mx0, my, mw, 1); c.fillRect(mx0, my - 3, 1, 7); c.fillRect(mx0 + mw - 1, my - 3, 1, 7);
    c.fillStyle = 'rgba(236,230,218,0.42)'; c.fillRect(mx0, my - 1, X(this.camp) - mx0, 3); c.fillStyle = this.sealNeed() ? 'rgba(168,148,208,0.5)' : 'rgba(201,87,59,0.6)'; c.fillRect(X(this.arena), my - 1, mx0 + mw - X(this.arena), 3);
    for (const q of this.pois) { if ((q.k === 'chest' && q.open) || (q.k === 'shrine' && q.used)) continue; const qx = X(q.x); if (q.k === 'chest') { c.strokeStyle = q.tier === 2 ? '#c8a464' : MUT; c.lineWidth = 1; c.strokeRect(qx - 2.5, my - 7.5, 5, 5); if (q.tier === 2) { c.fillStyle = '#c8a464'; c.fillRect(qx - 1.5, my - 6.5, 3, 3); } } else if (q.k === 'shrine') { c.fillStyle = MUT; c.beginPath(); c.moveTo(qx, my - 8); c.lineTo(qx + 3, my - 3); c.lineTo(qx - 3, my - 3); c.closePath(); c.fill(); } else { c.strokeStyle = MUT; c.lineWidth = 1; c.beginPath(); c.arc(qx, my - 5, 2.4, 0, 7); c.stroke(); } }
    for (const f of this.b.f) if (f.mob && !f.dead && !(f.idle === 'statue' && !f.aw)) { const fx = X(f.x); if (f.boss) glyph(c, 'crown', fx, my + 6, 8, ACC); else { c.fillStyle = f.elite ? ACC : 'rgba(201,87,59,0.7)'; c.fillRect(fx - 0.75, my + (f.elite ? 2 : 3), 1.5, f.elite ? 6 : 4); } }
    const px = X(p.x); c.fillStyle = INK; c.beginPath(); c.arc(px, my, 2.6, 0, 7); c.fill(); c.strokeStyle = 'rgba(236,230,218,0.45)'; c.lineWidth = 1; c.beginPath(); c.arc(px, my, 5, 0, 7); c.stroke();
    { const gap = this.R.lv - A.lv, s = (L(this.R) + ' · ' + T('Cấp vùng ', 'Area Lv ') + this.R.lv + (this.threat() > 1 ? ' · ' + T('Hiểm ', 'Threat ') + '+' + Math.round((this.threat() - 1) * 100) + '%' : '') + (this.catchUp() > 1 ? ' · XP +' + Math.round((this.catchUp() - 1) * 100) + '%' : '')).toUpperCase(); c.textAlign = 'center'; c.font = '600 ' + (narrow ? 9 : 10) + 'px ' + SERIF; lsp(c, 2.2);  c.fillStyle = gap >= 3 ? ACC : MUT; c.fillText(s, mx0 + mw / 2 + 1, my + 22); lsp(c, 0);
      const ob = this.objective(); if (ob) { let fz = narrow ? 9.5 : 10.5; c.font = 'italic 400 ' + fz + 'px ' + SERIF; lsp(c, 0.6); const ow = c.measureText(ob).width, lim = Math.min(VW - 40, mw + 160); if (ow > lim) { fz = Math.max(8, fz * lim / ow); c.font = 'italic 400 ' + fz.toFixed(1) + 'px ' + SERIF; } c.fillStyle = 'rgba(224,138,110,0.88)'; c.fillText(ob, mx0 + mw / 2, my + 37); lsp(c, 0); } }
    // thanh máu trùm: dưới đáy giữa màn (máy tính) / dưới bản đồ nhỏ (cảm ứng) – tên in hoa có chân, chỉ máu than hồng
    if (this.bossF && !this.bossF.dead) { const f = this.bossF, bw = Math.min(520, VW * (H.touch ? 0.46 : 0.5)), by = H.touch ? my + 46 : VH - 40, nm = (f.tagN + (f.bossTier ? '  +' + f.bossTier : '')).toUpperCase();
      c.textAlign = 'center'; c.font = '400 ' + (narrow ? 13 : 15) + 'px ' + SERIF; lsp(c, 3); c.fillStyle = INK; c.fillText(nm, VW / 2 + 1.5, by - 8); lsp(c, 0); H.bar(VW / 2 - bw / 2, by, bw, 6, f.hp, f.maxHp, '#a8402c', null, f); c.fillStyle = 'rgba(236,230,218,0.5)'; c.fillRect(VW / 2 - bw / 2 - 6, by + 2, 3, 2); c.fillRect(VW / 2 + bw / 2 + 3, by + 2, 3, 2);
        // vạch giai đoạn (60% / 30%): chỉ ngà mảnh, sáng than hồng khi đã qua
        for (const [q, on] of [[0.6, f.half], [0.3, f.last]]) { const tx = Math.round(VW / 2 - bw / 2 + bw * q); c.fillStyle = on ? ACC : 'rgba(236,230,218,0.7)'; c.fillRect(tx - 0.5, by - 3, 1, 12); c.fillStyle = 'rgba(8,7,6,0.8)'; c.fillRect(tx + 0.5, by - 3, 1, 12); }
        if (f.phase > 1) { c.font = '600 9px system-ui, sans-serif'; lsp(c, 2); c.textAlign = 'left'; c.fillStyle = ACC; c.fillText(T('GIAI ĐOẠN ', 'PHASE ') + (f.phase === 3 ? 'III' : 'II'), VW / 2 + bw / 2 + 12, by + 7); lsp(c, 0); } }
    c.restore();
    if (!H.touch && p.skills.length) H.skillBar(p, VW / 2 - (p.skills.length * 58 - 8) / 2, VH - 64, ['Q', 'E', 'R', 'F']);
    // thông báo lớn: chữ có chân giãn rộng trên dải tối mờ hai đầu, dòng phụ in hoa nhỏ
    if (this.msgT > 0 && !this.paused) { c.save(); const a = Math.min(1, this.msgT * 2); c.globalAlpha = a; c.textAlign = 'center'; const cy2 = VH * (port ? 0.26 : 0.3);
      let fz = narrow ? 22 : 28; c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.16); const msg = this.msg.toUpperCase(); let mw2 = c.measureText(msg).width; if (mw2 > VW - 40) { fz = Math.max(14, fz * (VW - 40) / mw2 | 0); c.font = '400 ' + fz + 'px ' + SERIF; lsp(c, fz * 0.16); mw2 = c.measureText(msg).width; }
      const bw2 = Math.min(VW, mw2 + 260), g = c.createLinearGradient(VW / 2 - bw2 / 2, 0, VW / 2 + bw2 / 2, 0); g.addColorStop(0, 'rgba(8,7,6,0)'); g.addColorStop(0.25, 'rgba(8,7,6,0.5)'); g.addColorStop(0.75, 'rgba(8,7,6,0.5)'); g.addColorStop(1, 'rgba(8,7,6,0)'); c.fillStyle = g; c.fillRect(VW / 2 - bw2 / 2, cy2 - fz - 8, bw2, fz + (this.sub ? 40 : 22));
      c.fillStyle = INK; c.fillText(msg, VW / 2 + fz * 0.08, cy2); c.fillStyle = 'rgba(224,138,110,0.7)'; c.fillRect(VW / 2 - 24, cy2 + 8, 48, 1);
      if (this.sub) { const qt = this.subQ || this.sub[0] === '“', ff = (z2) => (qt ? 'italic 400 ' + (z2 + 3) + 'px ' + SERIF : '700 ' + z2 + 'px system-ui, sans-serif'); let sz = narrow ? 10 : 11; c.font = ff(sz); lsp(c, qt ? 0.4 : 1.6); const sub = this.sub; const sw = c.measureText(sub).width; if (sw > VW - 30) { sz = Math.max(8, sz * (VW - 30) / sw | 0); c.font = ff(sz); } c.fillStyle = MUT; c.fillText(sub, VW / 2, cy2 + 14 + sz + 4); }
      lsp(c, 0); c.restore(); }
    if (this.intro && !this.cine) this.introCard(c, VW, VH, narrow, port, INK, MUT, DIM, ACC);
    if (p.dead) { c.save(); c.textAlign = 'center'; c.font = '400 ' + (narrow ? 30 : 40) + 'px ' + SERIF; lsp(c, 8); c.fillStyle = '#c9573b'; c.fillText(T('GỤC NGÃ', 'FALLEN'), VW / 2 + 4, VH * 0.42); lsp(c, 0); c.restore(); }
  }
}
