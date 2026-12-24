// Kiểm cú pháp hàng loạt cho build.mjs (chạy: node --experimental-vm-modules scripts/jscheck.mjs < danh-sách.json).
// Vào: [[gốc, đã-thu-gọn], …]. Ra: JSON danh sách chỉ số file mà bản thu gọn KHÔNG cùng dạng hợp lệ với bản gốc
// (gốc là module ES thì bản thu gọn phải là module hợp lệ; gốc là script thường thì phải là script hợp lệ) – giống node --check.
import vm from 'node:vm';

const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const items = JSON.parse(Buffer.concat(chunks).toString('utf8'));
const asModule = (s) => { try { new vm.SourceTextModule(s); return true; } catch { return false; } };
const asScript = (s) => { try { new vm.Script(s); return true; } catch { return false; } };
const bad = [];
items.forEach(([a, b], i) => {
  if (asModule(a)) { if (!asModule(b)) bad.push(i); }
  else if (asScript(a)) { if (!asScript(b)) bad.push(i); }
  else bad.push(i); // bản gốc không dịch được: giữ nguyên, không đụng
});
process.stdout.write(JSON.stringify(bad));
