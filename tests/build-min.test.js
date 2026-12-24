// [w33-build] Thu gọn JS/CSS/JSON khi dựng dist/ (scripts/buildlib.mjs) + đổi tên băm không làm hỏng font riêng của game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { minJs, minCss, minJson, refTarget, preMinified } from '../scripts/buildlib.mjs';

const run = (src) => { const ctx = { out: null }; vm.runInNewContext(src, ctx); return ctx.out; };
const same = (src) => assert.equal(JSON.stringify(run(minJs(src))), JSON.stringify(run(src)), minJs(src));

test('minJs: chuỗi mẫu lồng nhau giữ nguyên từng ký tự, mã trong ${} được thu gọn', () => {
  const src = 'var a = 1,  b = "x  y";\nout = `  hai  ${ a  +  `[${ b }  ${ { k: 1 }.k }]` }  ba\n  dòng ` + /* c */ `${a}`;';
  same(src);
  assert.ok(minJs(src).length < src.length);
  assert.match(minJs(src), /`  hai  \$\{a\+`\[\$\{b\}  \$\{\{k:1\}\.k\}\]`\}  ba\n  dòng `/);
});

test('minJs: biểu thức chính quy và phép chia, ++/--, từ khóa', () => {
  same('var a = 8, b = 2, g = 1;\nout = [a / b / g, "a b".replace(/ +/g, "_"), (a) / 2, a - -b, a + +b, a++ + ++b, typeof /x/, [1].map(x => /a b/.test("a b"))]');
  same('function f(x) { return /\\/ [a-z] \\//.test(x) }\nout = f("/ b /")');
});

test('minJs: xuống dòng giữ nguyên chỗ cần (ASI), chú thích nhiều dòng tính là xuống dòng', () => {
  same('function f() { return /*\n*/ 5 }\nout = f()'); // ASI: return; → undefined
  same('var a = 1\nvar b = a\n++a\nout = [a, b]');
  same('var x = 1\n;[1, 2].forEach(function (v) { x += v })\nout = x');
  same('var s = "a\\\nb"; // nối dòng trong chuỗi\nout = s');
  assert.equal(minJs('a()\r\nb()'), 'a()\nb()');
  assert.equal(minJs('a()\rb()'), 'a()\nb()');
});

test('minJs: lạ thì trả bản gốc', () => {
  for (const s of ['var a = "x', 'var a = `x', 'a = 1 /* x', 'a = { b: 1', 'a = }', '#!/usr/bin/env node\nx()']) assert.equal(minJs(s), s);
  assert.ok(preMinified('games/chien-hon/k3d/vendor/three.min.js'));
  assert.ok(!preMinified('games/chien-hon/main.js'));
});

test('jscheck: phát hiện bản thu gọn lỗi cú pháp (module và script)', () => {
  const items = [['export const a = 1', 'export const a=1'], ['export const a = 1', 'export const a ='], ['with (o) { x() }', 'with(o){x()}'], ['with (o) { x() }', 'with(o){x()'], ['a = (', 'a=(']];
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', new URL('../scripts/jscheck.mjs', import.meta.url).pathname], { input: JSON.stringify(items) });
  assert.equal(r.status, 0, String(r.stderr));
  assert.deepEqual(JSON.parse(String(r.stdout)), [1, 3, 4]);
});

test('minCss: giữ chuỗi, url(), dấu cách có nghĩa; --x: ; không thành --x:;', () => {
  // dấu cách TRƯỚC dấu : luôn giữ (trong bộ chọn ".c :hover" khác ".c:hover")
  const css = '/* c */\n.a  >  .b ,  .c :hover {  content: "  a , b > c " ; background:  url( "x y.png" ) no-repeat , url( z.png ) ; }\n:root { --e: ; --f:  1px  2px }\n@media ( min-width: 600px ) and (hover) { .d { margin:\tcalc( 1px + 2px ) !important } }';
  const m = minCss(css);
  assert.equal(m, '.a>.b,.c :hover{content:"  a , b > c ";background:url("x y.png") no-repeat,url(z.png)}:root{--e: ;--f:1px 2px}@media (min-width:600px) and (hover){.d{margin:calc(1px + 2px)!important}}');
  assert.equal(minCss('a{content:"x'), 'a{content:"x');
  assert.equal(minJson('{ "a": [1, 2 ] }'), '{"a":[1,2]}');
  assert.equal(minJson('{ bad'), '{ bad');
});

test('refTarget: chỉ đổi tên băm khi đường dẫn trỏ đúng file của cổng game', () => {
  const css = 'src:url(fonts/bvp-latin-400.woff2)';
  assert.equal(refTarget('games/chien-hon/k3d/style.css', css, css.indexOf('bvp'), 'bvp-latin-400.woff2'), 'games/chien-hon/k3d/fonts/bvp-latin-400.woff2');
  const ui = 'src:url(../../../fonts/bvp-latin-400.woff2)'; // k3d dùng font của cổng qua đường dẫn tương đối → vẫn được đổi tên băm
  assert.equal(refTarget('games/chien-hon/k3d/style.css', ui, ui.indexOf('bvp'), 'bvp-latin-400.woff2'), 'fonts/bvp-latin-400.woff2');
  const h = '<script src="../../sdk/hub.js"></script>';
  assert.equal(refTarget('games/gap-thu/index.html', h, h.indexOf('hub.js'), 'hub.js'), 'sdk/hub.js');
  const a = "import x from '/sdk/net.js'";
  assert.equal(refTarget('games/x/main.js', a, a.indexOf('net.js'), 'net.js'), 'sdk/net.js');
  const u = "fetch('https://cdn.example/x/core.js')";
  assert.equal(refTarget('games/x/main.js', u, u.indexOf('core.js'), 'core.js'), null);
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
  assert.match(build, /tf\.startsWith\('games\/'\) \? s\.replace\(needle, \(m, off\) => \(refTarget\(tf, s, off, m\) === rel/);
});

// Kiểm mạnh nhất: dãy token của bản thu gọn y hệt bản gốc (cần acorn – có sẵn trên máy dev ở /opt/node-tools; không có thì bỏ qua)
let acorn = null;
for (const p of [new URL('../node_modules/', import.meta.url).pathname, '/opt/node-tools/node_modules/']) { try { acorn = createRequire(p)('acorn'); break; } catch { /* */ } }
test('minJs: dãy token không đổi (Chiến Hồn, Bed War, cổng game)', { skip: !acorn && 'không có acorn' }, () => {
  const files = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name) && !/\.(test|min)\.js$/.test(e.name)) files.push(p); } };
  for (const d of ['games/chien-hon', 'games/thu-giuong', 'games/thu-thanh', 'src/js', 'src/sdk']) { const p = new URL('../' + d, import.meta.url).pathname; if (existsSync(p)) walk(p); }
  const toks = (s, st) => [...acorn.tokenizer(s, { ecmaVersion: 'latest', sourceType: st })].map((k) => k.type.label + ':' + (k.value instanceof RegExp ? String(k.value) : String(k.value ?? '')));
  const kind = (s) => { for (const st of ['module', 'script']) { try { acorn.parse(s, { ecmaVersion: 'latest', sourceType: st }); return st; } catch { /* */ } } return null; };
  assert.ok(files.length > 40);
  for (const f of files) {
    const s = readFileSync(f, 'utf8'), m = minJs(s), st = kind(s);
    if (!st) continue;
    assert.equal(kind(m) === st || kind(m) === 'module', true, f);
    assert.deepEqual(toks(m, st), toks(s, st), f);
  }
});
