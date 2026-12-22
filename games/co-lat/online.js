// [w22] Chơi online mỗi người một máy cho các game cờ tự viết (dùng Hub.net). Bản giống hệt nhau ở mọi game dùng nó.
// Chủ phòng = ghế 0; ván đầu chủ phòng cầm bên 1 (đi trước), mỗi lần đấu lại đổi bên. Mỗi nước gửi {t:'mv', g, n, m, h};
// máy kia tự áp dụng nước đi rồi so mã băm trạng thái; lệch → chủ phòng gửi lại toàn bộ {t:'sync'}.
const Hub = window.Hub, T = (vi, en) => Hub.t(vi, en);
export function netOk() { try { return !!(Hub.net && Hub.net.supported); } catch (e) { return false; } }
export function hashStr(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
/* A = {
     start(side, g, seed)  – bắt đầu ván online mới (bàn sạch, bên 1 đi trước), side = bên của máy này (1/2)
     play(m) -> bool       – áp dụng nước đi của đối thủ (false nếu không hợp lệ)
     turn() -> 1|2         – bên đang tới lượt
     state() / load(st)    – trạng thái đầy đủ dạng JSON (để đồng bộ lại)
     names?(side) -> html  – tên/màu của một bên (để hiện "Bạn: ...")
     status(html)          – hiện dòng trạng thái
     quit()                – rời online, quay về chế độ trước (game tự reset)
     over() -> bool        – ván đã kết thúc chưa
     forfeit?()            – đối thủ bỏ cuộc: đánh dấu ván đã kết thúc (khóa bàn)
   } */
export function netGame(A) {
  let on = null;
  const opp = () => { const r = on && on.room, n = r && r.names && r.names[1 - r.me]; return String(n || T('Đối thủ', 'Opponent')).replace(/[&<>"']/g, ''); };
  const hash = () => hashStr(JSON.stringify(A.state()));
  function say() {
    if (!on) return; const t = on.tally, mine = A.turn() === on.side;
    if (on.wait) return A.status('🌐 ⏳ ' + T('Đang chờ ', 'Waiting for ') + opp() + T(' đồng ý đấu lại…', ' to accept the rematch…'));
    if (A.over()) return;
    A.status('🌐 ' + (mine ? '<b>' + T('Lượt của bạn', 'Your turn') + '</b>' : '⏳ ' + opp() + T(' đang đi…', ' is moving…')) + (A.names ? ' · ' + T('bạn cầm ', 'you play ') + A.names(on.side) : '') + (t[0] + t[1] + t[2] ? ' · ' + t[0] + '–' + t[1] : ''));
  }
  function need() { if (!on) return; if (on.room.isHost) sync(); else on.room.send({ t: 'need' }); }
  function sync() { if (on) on.room.send({ t: 'sync', g: on.g, n: on.n, st: A.state(), tally: on.tally }); }
  function newGame(g) { on.g = g; on.n = 0; on.want = on.peerWant = 0; on.wait = false; on.ended = false; on.side = ((on.room.me + g) % 2) + 1; A.start(on.side, g, ((on.room.seed | 0) ^ Math.imul(g + 1, 0x9E3779B1)) >>> 0); say(); }
  function msg(o) {
    if (!on || !o || typeof o !== 'object') return;
    if (o.t === 'mv') {
      if (o.g !== on.g || o.n !== on.n || A.over() || A.turn() === on.side) return need();
      on.remote = true; let ok = false; try { ok = A.play(o.m); } catch (e) { ok = false; } finally { on.remote = false; }
      if (!ok) return need(); on.n++;
      if (o.h && o.h !== hash()) need(); else say();
    } else if (o.t === 'need') { if (on.room.isHost) sync(); }
    else if (o.t === 'sync') {
      if (on.room.isHost) return; on.syncs++;
      if (o.g !== on.g) { on.g = o.g; on.side = ((on.room.me + o.g) % 2) + 1; on.want = on.peerWant = 0; on.wait = false; on.ended = false; }
      if (Array.isArray(o.tally)) on.tally = o.tally.slice(0, 3);
      on.n = o.n; A.load(o.st); say();
    } else if (o.t === 'again') { on.peerWant = o.g; if (on.want === o.g) newGame(o.g); else if (A.over()) Hub.toast(opp() + T(' muốn đấu lại – bấm Đấu lại!', ' wants a rematch – tap Rematch!'), 2200); }
    else if (o.t === 'bye') left();
  }
  function left() {
    if (!on || on.left) return; on.left = true;
    if (!A.over() && on.n >= 2) { A.forfeit && A.forfeit(); api.end(on.side, [], T('Đối thủ đã rời phòng – bạn thắng!', 'Opponent left – you win!')); }
    else if (!A.over()) { Hub.toast(T('Đối thủ đã rời phòng', 'Your opponent left the room'), 2400); api.quit(); }
    else { Hub.toast(T('Đối thủ đã rời phòng', 'Your opponent left the room'), 2400); A.status('🌐 ' + T('Đối thủ đã rời phòng', 'Opponent left the room')); }
  }
  const api = {
    get on() { return !!on; }, get side() { return on ? on.side : 0; }, get room() { return on ? on.room : null; }, get info() { return on; },
    opp, say,
    mine() { return !!on && !on.ended && !A.over() && A.turn() === on.side; },
    // gọi sau khi máy này vừa đi một nước m (đã áp dụng xong)
    moved(m) { if (!on || on.remote) return; const n = on.n++; on.room.send({ t: 'mv', g: on.g, n, m, h: hash() }); say(); },
    pick(onCancel) {
      if (on) return; if (!netOk()) { onCancel && onCancel(); return; }
      let p; try { p = Hub.net.lobby({ min: 2, max: 2, mode: 'online', title: (Hub.meta && Hub.meta.name) || '' }); } catch (e) { p = null; }
      Promise.resolve(p).then((room) => { if (room) api.start(room); else if (!on) onCancel && onCancel(); }, () => { if (!on) onCancel && onCancel(); });
    },
    start(room) {
      if (!room || (on && on.room === room)) return; if (on) api.quit(true);
      on = { room, g: 0, n: 0, side: 1, want: 0, peerWant: 0, wait: false, tally: [0, 0, 0], left: false, remote: false, ended: false, syncs: 0, h: {} };
      on.h.msg = (o) => msg(o); on.h.leave = () => left(); on.h.close = () => left();
      on.h.drop = () => { if (on && !A.over()) Hub.toast(T('Mất kết nối – đang nối lại…', 'Connection lost – reconnecting…'), 2400); };
      on.h.back = () => { if (!on) return; Hub.toast(T('Đã kết nối lại', 'Reconnected'), 1400); if (on.room.isHost) sync(); };
      for (const k in on.h) try { room.on(k, on.h[k]); } catch (e) { /* */ }
      Hub.toast(T('Đã vào phòng ', 'Joined room ') + (room.code || '') + ' · ' + T('đấu với ', 'vs ') + opp(), 2000);
      newGame(0);
    },
    quit(silent) {
      if (!on) return; const r = on.room;
      for (const k in on.h) try { r.off(k, on.h[k]); } catch (e) { /* */ }
      try { r.send({ t: 'bye' }); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ }
      on = null; if (!silent) A.quit();
    },
    // kết thúc ván: w = bên thắng (1/2) hoặc 3 = hòa
    end(w, lines = [], why) {
      if (!on || on.ended) return; on.ended = true;
      const won = w === on.side, draw = w === 3, t = on.tally; t[draw ? 2 : won ? 0 : 1]++;
      const title = why || (draw ? T('Hòa!', 'Draw!') : won ? T('Bạn thắng!', 'You win!') : opp() + T(' thắng!', ' wins!'));
      A.status('🌐 ' + title);
      let n = Hub.get('netWins', 0); if (won) { n++; Hub.set('netWins', n); }
      Hub.gameOver({ score: won ? n : null, mode: 'online', won, title, lines: lines.concat([T('Tỉ số với ', 'Score vs ') + opp() + ': ' + t[0] + ' – ' + t[1] + (t[2] ? T(' (hòa ', ' (draws ') + t[2] + ')' : '')]), delay: 900, againLabel: on.left ? T('Chơi với máy', 'Play offline') : T('Đấu lại (đổi bên)', 'Rematch (swap sides)'), format: (v) => v + T(' trận thắng online', ' online wins') });
    },
    // nút "Chơi lại"/"Đấu lại" (Hub 'restart') khi đang online
    again() {
      if (!on) return false;
      if (on.left) { api.quit(); return true; }
      if (!A.over()) { Hub.toast(T('Đang đấu online – hết ván mới đấu lại được', 'Online match in progress – finish this game first'), 1800); return true; }
      const g = on.g + 1; on.want = g; try { on.room.send({ t: 'again', g }); } catch (e) { /* */ }
      if (on.peerWant === g) newGame(g); else { on.wait = true; say(); }
      return true;
    }
  };
  Hub.on('netjoin', (room) => api.start(room));
  return api;
}
