# Chiến Hồn 3D: Đền Hoàng Hôn (giai đoạn 1)

Bản 3D chạy song song với bản 2D `games/chien-hon/`. Giai đoạn này có một trận đấu đơn hoàn chỉnh: ba môn phái (kiếm, thương, búa), một đấu trường, hai phong cách hình ảnh, thanh thể lực.

## Chạy thử

Mở bằng máy chủ tĩnh bất kỳ ở thư mục gốc của web, rồi vào `/games/chien-hon-3d/`. Không cần bước dựng. `game.json` đang để `"hidden": true` nên trang chủ chưa liệt kê trò này; xoá dòng đó khi muốn công khai.

## Các lớp

| Thư mục | Việc | Được phép dùng |
|---|---|---|
| `core/` | Trận đấu 2,5D: lõi 2D (`../chien-hon/logic.js`) + chiều sâu, né ngang, trục xoay, thể lực, cân bằng | chỉ JavaScript thuần, chạy được trong Node |
| `render3d/` | Sân khấu và hậu kỳ, hai phong cách, thân người, khung xương, vải, vũ khí, đấu trường, hiệu ứng, máy quay | Three.js, đọc `core` |
| `input/` | Bàn phím, chuột, cảm ứng, tay cầm → `f.in` | DOM |
| `ui/` | Menu, HUD, cài đặt | DOM |
| `main.js` | Vòng lặp: lõi 120 bước/giây, hình nội suy theo màn hình | tất cả |

Bản 2D chỉ thêm các móc `zGate`, `zProj`, `zHit`, `pre`, `keepFace` trong `logic.js`; không có móc thì chạy như cũ.

## Thể lực

Số liệu ở `ST` trong `core/arena.js`. Đánh 13, đá 14, đòn nặng 28, né 25, lách 19, đỡ 7–27 tuỳ lực. Ngừng 0,55 giây thì hồi 34 mỗi giây. Xuống 0 là hụt hơi: không đánh, không né được tới khi hồi 34, và chịu thêm 15% sát thương. Lách trúng nhịp hoàn 24, gạt đòn hoàn 26.

## Độ mượt

- Bốn mức Thấp, Vừa, Cao, Siêu. "Tự động" chọn mức theo máy, tự hạ độ phân giải khi khung hình chậm, rồi hạ mức nếu vẫn chậm.
- Mọi chương trình đổ bóng được dựng sẵn ở màn chờ. Hạt và vệt đao dùng bộ nhớ cấp sẵn.
- Bật "Hiện số khung hình" trong Cài đặt để xem số đo trên máy thật.

## Giới hạn trình duyệt

Cần WebGL2: Chrome/Edge 80+, Firefox 100+, Safari 15.4+. Trên iPhone, âm thanh chỉ phát sau lần chạm đầu tiên. Trình duyệt tắt tăng tốc phần cứng vẫn chạy nhưng chậm.

## Kiểm thử

`node --test tests/chien-hon-3d.test.js`
