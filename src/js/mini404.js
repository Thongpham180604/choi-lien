/* Mini game trang 404: Bắt đom đóm */
(function () {
  'use strict';
  var c = document.getElementById('c'), x = c.getContext('2d'), msg = document.getElementById('msg');
  var dot = null, score = 0, end = 0, running = false;
  var best = window.HubCore ? window.HubCore.get('g:404:best', 0) : 0;
  function place() { dot = { x: 30 + Math.random() * 260, y: 30 + Math.random() * 260, r: 22, t: performance.now() }; }
  function draw(now) {
    x.fillStyle = '#2b2140'; x.fillRect(0, 0, 320, 320);
    for (var i = 0; i < 30; i++) { x.fillStyle = 'rgba(255,255,255,' + (0.15 + (i % 3) * 0.1) + ')'; x.fillRect((i * 97) % 320, (i * 53) % 320, 2, 2); }
    if (running && dot) {
      var pulse = 1 + Math.sin(now / 120) * 0.12;
      var g = x.createRadialGradient(dot.x, dot.y, 2, dot.x, dot.y, dot.r * 1.8 * pulse);
      g.addColorStop(0, '#fff7b0'); g.addColorStop(0.35, '#ffc93c'); g.addColorStop(1, 'rgba(255,201,60,0)');
      x.fillStyle = g; x.beginPath(); x.arc(dot.x, dot.y, dot.r * 1.8 * pulse, 0, 7); x.fill();
      var left = Math.max(0, (end - now) / 1000);
      msg.textContent = 'Điểm: ' + score + ' · Còn ' + left.toFixed(1) + ' giây';
      if (left <= 0) {
        running = false;
        if (score > best) { best = score; try { window.HubCore.set('g:404:best', best); } catch (e) { /* */ } }
        msg.textContent = 'Bắt được ' + score + ' đom đóm! Kỷ lục: ' + best + ' · Chạm để chơi lại';
      }
    }
    requestAnimationFrame(draw);
  }
  c.addEventListener('pointerdown', function (e) {
    var r = c.getBoundingClientRect(), px = (e.clientX - r.left) * 320 / r.width, py = (e.clientY - r.top) * 320 / r.height;
    if (!running) { running = true; score = 0; end = performance.now() + 15000; place(); return; }
    if (dot && Math.hypot(px - dot.x, py - dot.y) < dot.r * 1.6) { score++; dot.r = Math.max(12, 22 - score * 0.4); place(); }
  });
  requestAnimationFrame(draw);
})();
