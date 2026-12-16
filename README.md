# GameGame – web tổng hợp game nhỏ

Mở link là chơi ngay: không cài đặt, không đăng ký, không quảng cáo, không theo dõi. Chơi được trên điện thoại, máy tính và cả khi mất mạng (PWA).

Web **tĩnh hoàn toàn**: không máy chủ, không Netlify Functions. Mọi game, hình và âm thanh đều tự làm (SVG/Canvas, Web Audio API). Phông chữ Be Vietnam Pro (OFL 1.1) được nhúng sẵn.

## Game hiện có (35 game)

| Game | Thư mục | Thể loại | Ghi chú |
|---|---|---|---|
| Ghép Số | `games/ghep-so` | Giải đố | Dễ 5×5, Thường 4×4, Khó; hoàn tác 1 bước; tự lưu ván |
| Rắn Săn Mồi | `games/ran-san-moi` | Hành động | Có tường / Xuyên tường / Vật cản × 3 độ khó; vuốt, nút ảo, tay cầm |
| Dò Mìn | `games/do-min` | Giải đố | Dễ/Vừa/Khó + hằng ngày; lượt đầu không trúng mìn; nhấn giữ cắm cờ |
| Xếp Gạch Rơi | `games/xep-gach` | Hành động | Túi 7 khối, ô Giữ, xem trước 3 khối, bóng rơi, lên cấp tăng tốc |
| Sudoku | `games/sudoku` | Giải đố | 4 mức + hằng ngày; đề luôn có đúng một lời giải; bút chì, kiểm tra lỗi, gợi ý |
| Cờ Caro | `games/co-caro` | Bài và cờ | 15×15, 5 quân thắng; máy 3 mức chạy trong Web Worker; 2 người cùng máy |
| Lật Thẻ Trí Nhớ | `games/lat-the` | Trí nhớ | 4×3, 4×4, 6×4; tính giờ và số lượt |
| Phi Thuyền Né Thiên Thạch | `games/phi-thuyen` | Hành động | Kéo/giữ phím để né; sao, khiên, làm chậm thời gian |
| Đố Vui Kiến Thức | `games/do-vui` | Đố vui | 75 câu, 5 chủ đề, có giải thích và nguồn; 3 mức thời gian |
| Đoán Chữ Hằng Ngày | `games/doan-chu` | Giải đố | 5 chữ cái, 6 lượt; tiếng Việt không dấu và tiếng Anh; chia sẻ ô emoji |
| Cờ Tướng | `games/co-tuong` | Bài và cờ | Luật đầy đủ (cản chân mã, mắt tượng, ngòi pháo, lộ mặt tướng); máy 3 mức trong Web Worker; cầm Đỏ/Đen; 2 người |
| Cờ Vua | `games/co-vua` | Bài và cờ | Nhập thành, bắt tốt qua đường, phong cấp, mọi luật hòa; perft khớp số chuẩn; kéo thả; biên bản SAN |
| Tiến Lên | `games/tien-len` | Bài và cờ | Tiến Lên Miền Nam đấu 3 máy; đôi thông, tứ quý chặt heo; gợi ý; tính điểm Nhất/Nhì/Ba/Bét |
| Nối Điểm | `games/noi-diem` | Giải đố | 150 màn 5×5 → 9×9 luôn có lời giải + đề hằng ngày; 3 sao; gợi ý |
| Bóng Phá Gạch | `games/pha-gach` | Hành động | 12 màn, gạch nhiều lớp và gạch thép; 6 loại quà (vợt dài, nhân bóng, laser, bóng lửa…) |
| Nhảy Vượt Ải | `games/nhay-vuot-ai` | Hành động | Game đi cảnh 8 thế giới × 4 màn (32 màn) với nhân vật Bông: hộp bí ẩn, lá chắn, hạt gió, ngôi sao, 8 lâu đài có trùm, trận cuối với Vua Bão và cảnh kết; 3 sao mỗi màn |
| Bắn Bong Bóng | `games/ban-bong` | Giải đố | Lưới lục giác, ghép 3, bóng rơi; đường ngắm nảy tường; 3 mức |
| Ô Số Trượt | `games/o-so-truot` | Giải đố | 3×3, 4×4, 5×5; chế độ ghép tranh; đề luôn giải được |
| Phản Xạ Nhanh | `games/phan-xa` | Trí nhớ | 5 bài thử: phản xạ, ngắm bắn, nhớ dãy số, nhớ thứ tự, tinh tinh; xếp hạng S–D |
| Quán Cà Phê Nhỏ | `games/quan-ca-phe` | Thư giãn | Kinh doanh 30 ngày: nhập hàng, đặt giá, thời tiết, nâng cấp, thuê nhân viên |
| Ô Ăn Quan | `games/o-an-quan` | Cờ & bài, 2 người | Trò dân gian: rải quân, ăn dây, ăn quan; máy 3 mức hoặc 2 người chung máy |
| Xếp Khối 10×10 | `games/xep-khoi` | Giải đố | Kéo thả 3 khối, xóa hàng/cột, chuỗi xóa nhân điểm, sạch bàn +300 |
| Bông Chạy Đường Dài | `games/bong-chay` | Hành động | Chạy vô tận với Bông: nhảy đôi, ong bay cao/thấp, lá chắn, ngày/đêm, đường chạy Hôm nay |
| Gõ Phím Nhanh | `games/go-phim` | Hành động, Đố vui | Gõ từ đang rơi; tiếng Việt gõ không dấu cũng được, tiếng Anh, trộn; đo từ/phút |
| Tô Màu Lan Tỏa | `games/to-mau` | Giải đố | Loang màu từ góc phủ kín bàn 12/14/18 trong giới hạn lượt, có hoàn tác, gợi ý, thử thách Hôm nay |
| Luyện Gõ Phím | `games/luyen-go` | Đố vui, Thư giãn | Kiểm tra tốc độ gõ tiếng Việt/Anh: theo thời gian (15–120 giây), số từ, câu, đoạn văn, phím hay sai, văn bản tự nhập; dấu câu, số, gõ không dấu; đo WPM, tốc độ thô, độ chính xác, độ đều tay, biểu đồ, lịch sử, kỷ lục |
| Xe Tăng Giữ Thành | `games/xe-tang` | Hành động | Bắn xe tăng kiểu máy thùng: bảo vệ viên ngọc căn cứ, 8 màn chiến dịch + vô tận, 4 loại xe địch, 6 vật phẩm, chơi 1 hoặc 2 người cùng máy |
| Phi Đội Bầu Trời | `games/phi-doi` | Hành động | Bắn máy bay: đàn bọ bay vào đội hình rồi bổ nhào, súng nâng cấp 5 tia, bom gió, 4 trùm, 20 đợt phá đảo |
| Mê Cung Đậu Sao | `games/me-cung` | Hành động | Ăn đậu trong mê cung, né 4 đám mây giông mỗi đám một tính nết, mặt trời để phản công, trái cây thưởng, 3 mê cung, 8 màn |
| Vịt Con Qua Đường | `games/qua-duong` | Hành động | Qua đường kiểu máy thùng: né xe, nhảy khúc gỗ và lá sen (có lá chìm), 5 tổ, bướm thưởng, 8 màn |
| Bóng Bàn | `games/bong-ban` | 2 người | Đỡ bóng cắt góc theo điểm chạm, bóng nhanh dần; đấu máy 3 mức hoặc 2 người cùng điện thoại/máy tính, 11 điểm cách 2 |
| Đặt Bom | `games/dat-bom` | Hành động | Đấu trường đặt bom với 3 đối thủ máy: phá thùng, vật phẩm bom/lửa/tốc độ, nổ dây chuyền, đấu trường thu hẹp, thắng 3 hiệp giành cúp |
| Vực Sâu Huyền Thoại | `games/vuc-sau` | Hành động | RPG cày đồ chiều sâu: 60 màn chiến dịch + Vực Sâu vô tận, 6 độ hiếm, 8 ô trang bị, 16 dòng chỉ số, 10 sức mạnh huyền thoại, 3 bộ set, cường hóa +15 (không mất đồ, có may mắn tích lũy và bùa bảo hộ), tẩy luyện, khảm và ghép ngọc, 4 kỹ năng, chuyển sinh với 8 thiên phú, hầm ngục mỗi ngày, cày khi vắng mặt tối đa 8 giờ. Cân bằng được kiểm thử bằng mô phỏng (`games/vuc-sau/sim.js`) |
| Hồ Câu Bình Yên | `games/cau-ca` | Thư giãn | Câu cá treo máy: 6 vùng nước, 48 loài, ngày đêm và mưa, kéo cá giữ trong vùng xanh, nâng cần/mồi/cuộn dây/thuyền, thuê mèo câu hộ cả khi tắt game (tối đa 8 giờ), sổ tay sưu tập có thưởng |
| Bảo Tàng Nhỏ | `games/bao-tang` | Thư giãn | Xây bảo tàng treo máy: cử đoàn thám hiểm tìm 48 hiện vật, 6 phòng trưng bày, đồ trùng lên cấp, trang trí 10 cấp, khách tham quan mua vé và boa, hiện vật nổi bật mỗi ngày |

Cổng game còn có: **Thử thách hôm nay** (4 game có đề hằng ngày), **Game của ngày**, **cấp người chơi** (XP từ thành tích, lượt chơi, chuỗi ngày), nhãn **Đang chơi dở**, nút **Chia sẻ** game, phím tắt `/` để tìm game.

## Cấu trúc thư mục

```
src/                 Cổng game (trang chủ, trang game, cài đặt, PWA)
  index.html         Trang chính (điều hướng bằng #/...)
  404.html           Trang 404 có mini game "Bắt đom đóm"
  js/core.js         Lưu trữ, cài đặt, điểm, thành tích, thống kê (dùng chung)
  js/app.js          Giao diện cổng game
  js/i18n.js         Chuỗi tiếng Việt / English, danh sách thể loại
  sdk/hub.js         SDK cho từng game (Hub.*)
  sdk/hub.css        Giao diện chung trong khung game (màn kết thúc, tạm dừng, nút ảo…)
  sw.js              Service worker (build tự điền phiên bản)
games/<ten-game>/    Mỗi game một thư mục độc lập
scripts/build.mjs    Dựng dist/ (gắn mã băm, sinh games.json, service worker, kiểm tra dung lượng)
scripts/serve.mjs    Máy chủ thử trên máy
scripts/package.sh   Tạo source.zip và dist.zip
tests/               Kiểm thử tự động (node --test)
netlify.toml         Cấu hình Netlify: header bảo mật, cache, bỏ qua lần dựng không cần thiết
```

## Chạy thử trên máy

Cần Node.js 18 trở lên, **không cần cài thư viện nào**.

```bash
npm run dev      # dựng dist/ rồi mở http://localhost:8080
npm test         # chạy kiểm thử tự động
npm run zip      # tạo source.zip và dist.zip
```

## Thêm game mới

Thêm game = thêm một thư mục, **không phải sửa mã cổng game**.

1. Tạo `games/<ten-game>/` (chỉ dùng chữ thường không dấu, số và dấu `-`), gồm:
   - `game.json` – thông tin game (xem mẫu bên dưới)
   - `index.html` – trang game, nạp SDK
   - `cover.svg` – ảnh bìa 320×240
   - mã game (`main.js`, `logic.js`, `style.css`…)
2. `index.html` tối thiểu:

```html
<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>Tên game</title>
<link rel="stylesheet" href="../../sdk/hub.css">
<script src="../../js/core.js"></script>
<script src="../../sdk/hub.js"></script>
</head>
<body>
  <canvas id="cv"></canvas>
  <script type="module" src="main.js"></script>
</body>
</html>
```

3. `game.json` mẫu:

```json
{
  "name": "Tên tiếng Việt", "name_en": "English name",
  "desc": "Mô tả ngắn", "desc_en": "Short description",
  "cat": "puzzle",
  "duration": "1–3",
  "touch": true, "keyboard": true, "gamepad": false, "players": [1],
  "featured": false, "order": 10, "added": "2026-12-20",
  "help": "Hướng dẫn chơi", "help_en": "How to play",
  "controls": { "keyboard": "…", "touch": "…" },
  "modes": [{ "id": "default", "name": "Thường" }],
  "achievements": [{ "id": "first", "icon": "🏅", "name": "Lần đầu", "desc": "Thắng ván đầu tiên" }]
}
```

   - `cat`: `puzzle` (Giải đố), `action` (Hành động), `board` (Bài và cờ), `memory` (Trí nhớ và phản xạ), `quiz` (Đố vui), `relax` (Thư giãn), `duo` (Hai người cùng máy).
   - `scoreFormat`: `"time"` (giây, ít hơn là tốt hơn), `"moves"` (số nước), `"ms"`, `"money"` hoặc bỏ trống (điểm). Mỗi chế độ trong `modes` có thể có `format` riêng. `daily: true` để game hiện trong mục Thử thách hôm nay. `orientation: "landscape"` nếu cần xoay ngang.
   - Đặt `"hidden": true` để tạm ẩn game.
4. Chạy `npm run build`. Build sẽ báo lỗi nếu thiếu trường, sai thể loại, thiếu `cover.svg` hoặc game nặng quá 1 MB.

### SDK `Hub` dùng trong game

| Hàm | Công dụng |
|---|---|
| `Hub.started()` | Gọi khi bắt đầu một ván (tính lượt chơi, chuỗi ngày) |
| `Hub.gameOver({ score, mode, won, lower, title, lines, share })` | Hiện màn kết thúc, lưu điểm top 10, ăn mừng kỷ lục |
| `Hub.saveScore(score, { mode, lower })`, `Hub.best(mode)` | Lưu / đọc điểm cao |
| `Hub.unlock(id)` | Mở khóa thành tích (id khai báo trong `game.json`) |
| `Hub.save(state)`, `Hub.load()`, `Hub.clearSave()` | Lưu và tiếp tục ván đang chơi |
| `Hub.on('pause' / 'resume' / 'restart' / 'settings', fn)` | Nhận lệnh từ thanh điều khiển chung |
| `Hub.loop(update, render)` | Vòng lặp bước thời gian cố định 60 Hz (đúng tốc độ trên màn 120 Hz) |
| `Hub.fitCanvas(canvas, w, h)` | Canvas sắc nét theo `devicePixelRatio`, giữ tỷ lệ khi đổi kích thước |
| `Hub.input.onDir(fn)`, `onAction(fn)`, `swipe(el)`, `pad({ dpad, buttons })` | Bàn phím, vuốt, nút ảo, tay cầm (Gamepad API) |
| `Hub.sound.play('eat' / 'win' / …)`, `Hub.music.start()` | Âm thanh tự tạo, chỉ phát sau thao tác đầu tiên |
| `Hub.vibrate(ms)`, `Hub.toast(text)`, `Hub.share(text)` | Rung, thông báo nhỏ, chia sẻ kết quả |
| `Hub.daily.rng()`, `Hub.daily.complete(result)` | Thử thách hằng ngày (hạt giống theo ngày) |
| `Hub.settings`, `Hub.t(vi, en)` | Cài đặt chung, chọn chuỗi theo ngôn ngữ |

Game lỗi chỉ hiện thông báo trong khung của nó; cổng game và các game khác không bị ảnh hưởng. Mọi đọc/ghi lưu trữ đều có try/catch, nên khi trình duyệt chặn lưu trữ game vẫn chơi được.

Nên tách luật chơi vào `logic.js` (không đụng tới DOM) và viết kiểm thử trong `tests/<ten-game>.test.js`.

## Đăng lên Netlify

### Cách 1 – Qua GitHub (tự cập nhật mỗi khi đẩy code) – khuyên dùng

1. Đăng nhập [app.netlify.com](https://app.netlify.com) (nên dùng **tài khoản Netlify riêng cho web game** để không ảnh hưởng credit của các web công việc).
2. **Add new project → Import an existing project → GitHub**, cấp quyền cho Netlify đọc repo này.
3. Chọn repo, nhánh **main**. Netlify tự đọc `netlify.toml`: lệnh dựng `node scripts/build.mjs`, thư mục đăng `dist`. Bấm **Deploy**.
4. Trong **Project configuration → Build & deploy → Branches and deploy contexts**:
   - Production branch: `main`
   - Branch deploys: **Let me add individual branches** → thêm `dev` (để xem trước)
   - Deploy Previews: **Don't deploy pull requests** (tiết kiệm credit)
5. Đổi tên miền trong **Domain management** (ví dụ `gamegame.netlify.app`).

Từ giờ mỗi lần đẩy code lên `main`, Netlify tự dựng và cập nhật web. Đẩy lên `dev` để xem trước ở `dev--<ten-web>.netlify.app`.

Tiết kiệm credit (mỗi lần đăng ~15 credit):
- Gộp nhiều thay đổi vào một lần đẩy lên `main`; làm việc hằng ngày trên `dev` hoặc nhánh khác.
- `scripts/netlify-ignore.sh` tự **bỏ qua** lần dựng khi: là Deploy Preview, là nhánh khác `main`/`dev`, hoặc chỉ sửa README/kiểm thử.
- Muốn tạm dừng tự đăng: **Deploys → Stop auto publishing**.

### Cách 2 – Kéo thả

Chạy `npm run build` (hoặc dùng `dist.zip` đã giải nén), rồi kéo thư mục `dist/` vào trang **Deploys** của Netlify. Khi kéo thả, Netlify không đọc `netlify.toml`, nên build tự sinh file `dist/_headers` chứa cùng các header bảo mật và cache.

## Kiểm thử

- `npm test` (45 bài): Ghép Số, Dò Mìn (3.000 bàn không trúng mìn lượt đầu), Rắn, Xếp Gạch (va chạm, xoay, xóa hàng), Sudoku (1.000 đề đều đúng một lời giải), Cờ Caro (luật thắng, máy luôn thắng/chặn, máy dễ thắng được, máy khó < 2 giây), Lật Thẻ, Đố Vui, Đoán Chữ (chấm chữ lặp, danh sách từ).
- Build tự kiểm tra: trang chủ < 300 KB, mỗi game < 1 MB.

## Quyền riêng tư

Không thu thập dữ liệu. Điểm, thành tích, cài đặt chỉ nằm trong `localStorage` của trình duyệt. Người chơi có thể xuất/nhập file sao lưu JSON trong mục Cài đặt.

## Giấy phép

- Mã nguồn, đồ họa, âm thanh: tự làm cho dự án này.
- Phông Be Vietnam Pro: SIL Open Font License 1.1 (`src/fonts/OFL.txt`).
- Danh sách từ tiếng Anh (an-array-of-english-words): MIT (`games/doan-chu/LICENSE-words.txt`).
- Logo GameGame: do chủ web cung cấp.
