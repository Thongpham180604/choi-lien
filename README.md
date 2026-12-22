# GameGame – web tổng hợp game nhỏ

Mở link là chơi ngay: không cài đặt, không đăng ký, không quảng cáo, không theo dõi. Chơi được trên điện thoại, máy tính và cả khi mất mạng (PWA).

Web **tĩnh**, chơi được cả khi mất mạng. Riêng **chơi online mỗi người một máy** dùng một Netlify Function nhỏ để hai máy tìm nhau (xem [Chơi online](#chơi-online-mỗi-người-một-máy)). Mọi game, hình và âm thanh đều tự làm (SVG/Canvas, Web Audio API). Phông chữ Be Vietnam Pro (OFL 1.1) được nhúng sẵn.

## Game hiện có (227 game)

### 💎 Siêu phẩm

Trang chủ mở đầu bằng băng rôn trượt **Siêu phẩm** (tự chuyển sau 7 giây, vuốt được trên điện thoại, dừng khi rê chuột) cho các game chiều sâu, chơi lâu dài; bấm vào mở màn chờ điện ảnh (ảnh bìa lớn, giới thiệu, số thành tích) với nút **Chơi toàn màn hình** hoặc **Chơi trong trang**. Khi chơi, game chiếm trọn màn hình, thanh trên cùng của cổng game ẩn đi; menu nhỏ ⋮ ở mép trái có nút thoát, âm thanh, hướng dẫn, phóng to/thu nhỏ.

| Game | Thư mục | Ghi chú |
|---|---|---|
| Chiến Hồn: Võ Đài Huyền Thoại | `games/chien-hon` | Đối kháng võ thuật: 133 loại vũ khí (1463 bản theo 10 hệ nguyên tố) (tay không, kiếm, thương, vũ khí nặng, khiên, súng, bom), 392 tuyệt chiêu, 29 món giáp, 8 đấu trường. Chiến dịch 6 chương × 5 trận (3 sao), đấu đơn 5 độ khó, 1 chọi đội (2–5 kẻ), sinh tồn theo đợt, 2 người cùng máy. Phiêu lưu 8 vùng đất: đi bộ qua trại với lò rèn, tàng kinh các, tiệm giáp, võ đường, bảng truy nã, đá dịch chuyển; quái thường, quái tinh anh, trùm từng vùng và thách đấu trùm nhiều bậc. Phụ lục tra cứu toàn bộ. Phím, cảm ứng, tay cầm; tự hạ độ phân giải khi máy yếu |
| Vực Sâu Huyền Thoại | `games/vuc-sau` | Nhập vai cày đồ |
| Nhảy Vượt Ải | `games/nhay-vuot-ai` | Phiêu lưu đi cảnh 8 thế giới |
| Hồ Câu Bình Yên | `games/cau-ca` | Câu cá thư giãn, treo máy |
| Bảo Tàng Nhỏ | `games/bao-tang` | Xây bảo tàng, treo máy |

Muốn đưa một game vào khu này: thêm vào `game.json` các trường `"premium": <thứ tự>`, `"tagline"`, `"tagline_en"` (một dòng giới thiệu ngắn) và `"accent"` (màu nhấn: viền, thanh tiến độ, ví dụ `"#ff4a6a"`).

Ảnh bìa lớn (keyart) cho băng rôn, thẻ và màn chờ: thêm file `keyart.webp` (1280×720) và `keyart-sm.webp` (640×360) vào thư mục game rồi khai báo `"keyart": "keyart.webp", "keyart_sm": "keyart-sm.webp"` trong `game.json`. Không có keyart thì cổng game tự dùng `cover.svg` (băng rôn cắt giữa ảnh, màn chờ dùng nền mờ + bìa đóng khung). Build báo lỗi nếu khai báo mà thiếu file.

### Giao diện cổng game

Bảng màu "Đêm Trăng" theo logo (tay cầm + trăng): nền đêm sâu, tím điện, vàng trăng; có chủ đề sáng và tối (theo hệ thống, đổi bằng nút trăng/mặt trời). Biểu tượng giao diện là sprite SVG tự vẽ trong `src/index.html` (`<svg class="i"><use href="#i-tên"/></svg>`), không dùng emoji. Trang chủ: băng rôn Siêu phẩm → cấp người chơi / game của ngày / chơi nhanh → kệ Chơi tiếp, Thử thách hôm nay, Nổi bật, Mới cập nhật, Yêu thích và một kệ cho mỗi thể loại → lưới tất cả game (24 game, bấm "Xem thêm"). Trang **Khám phá** (`#/kham-pha`) là lưới lọc theo thể loại/thời lượng/điều khiển/số người; gõ vào ô tìm kiếm sẽ chuyển tới đây. Điện thoại có thanh điều hướng dưới (Trang chủ, Khám phá, Thành tích, Cài đặt).

### Tất cả game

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

### Đợt mở rộng tháng 12/2026 (141 game mới: 67 game chơi được 2 người cùng máy, 74 game 1 người)

Mọi game mới đều có tiến trình lâu dài: thang 10 bậc khi đấu máy, cửa hàng nâng cấp vĩnh viễn, hàng chục tới hàng trăm màn, hoặc bộ sưu tập.

| Game | Thư mục | Thể loại | Người chơi | Mô tả ngắn |
|---|---|---|---|---|
| Bông Bay Lượn | `games/chim-bay` | Hành động | 1 người | Chạm để Bông vỗ cánh bay qua khe giữa các cột mây |
| Ghép Kẹo Ngọt | `games/ghep-keo` | Giải đố | 1 người | Đổi chỗ hai viên kẹo cạnh nhau để xếp 3 viên cùng màu |
| Xếp Bài Kiên Nhẫn | `games/xep-bai` | Bài và cờ | 1 người | Trò xếp bài một người kinh điển: dời bài theo thứ tự giảm dần, xen kẽ đỏ đen, đưa hết lên 4 ô đích từ A tới K |
| Nối Thú Cưng | `games/noi-thu` | Giải đố | 1 người | Nối hai ô thú giống nhau bằng đường gấp không quá 2 khúc |
| Rót Nước Màu | `games/rot-nuoc` | Giải đố | 1 người | Rót nước giữa các ống để mỗi ống chỉ còn một màu |
| Xếp Tháp Cao | `games/xep-thap` | Hành động | 1 người | Chạm đúng lúc để thả tầng đang trượt lên đỉnh tháp |
| Bông Nhảy Mây | `games/nhay-may` | Hành động | 1 người | Bông tự bật nhảy, bạn nghiêng trái phải để đáp lên những đám mây ngày càng cao |
| Hợp Nhất Trái Cây | `games/hop-nhat` | Giải đố | 1 người | Thả trái cây vào hộp, hai quả giống nhau chạm nhau sẽ hợp thành quả lớn hơn |
| Thủ Thành Bông | `games/thu-thanh` | Hành động | 1 người | Đặt và nâng cấp tháp dọc con đường để chặn quái tiến về làng của Bông |
| Phím Đàn Nhanh | `games/phim-dan` | Hành động | 1 người | Chạm các phím đen theo thứ tự, tránh ô trắng |
| Cờ Lật | `games/co-lat` | Bài và cờ | 1–2 người | Cờ lật trên bàn 8×8: kẹp quân đối thủ giữa hai quân của mình để lật màu |
| Thả Cờ 4 | `games/tha-co` | Bài và cờ | 1–2 người | Thả quân vào cột, ai xếp được 4 quân liền nhau trước (ngang, dọc, chéo) sẽ thắng |
| Cờ Cá Ngựa | `games/ca-ngua` | Bài và cờ | 1–2 người | Cờ cá ngựa 4 màu: tung xúc xắc, đưa 4 chú ngựa đi hết vòng về chuồng |
| Golf Mini | `games/golf-mini` | Giải đố | 1 người | Sân golf mini 18 lỗ với tường, cát, nước và cánh quạt quay |
| Phi Dao Gỗ | `games/phi-dao` | Hành động | 1 người | Phóng dao vào khúc gỗ đang quay, cắm hết dao để qua màn và tránh chạm dao đã cắm |
| Bắn Tàu | `games/ban-tau` | Bài và cờ | 1–2 người | Hải chiến trên lưới 10×10: đoán vị trí và bắn chìm 5 chiến thuyền của đối thủ |
| Đua Xe Phố | `games/dua-xe` | Hành động | 1–2 người | Lách qua dòng xe trên đường cao tốc ngày càng nhanh, nhặt xu và bình nitro để húc bay mọi thứ |
| Mưa Thiên Thạch | `games/thien-thach` | Hành động | 1–2 người | Lái phi thuyền xoay 360°, bắn vỡ thiên thạch thành mảnh nhỏ hơn và hạ đĩa bay |
| Ném Bóng Rổ | `games/bong-ro` | Hành động | 1–2 người | Vuốt lên để ném bóng vào rổ |
| Bóng Lớn Dần | `games/bong-lon` | Hành động | 1 người | Điều khiển quả bóng ăn hạt màu và bóng nhỏ hơn để lớn lên, né những quả to hơn |
| Thử Thách Trí Tuệ | `games/tri-tue` | Giải đố | 1 người | 720 câu đố trong 8 thể loại: mật mã chữ, mã két sắt, dãy số, phép tính hình, quy luật hình, tắt đèn, tranh… |
| Siêu Caro | `games/sieu-caro` | Bài và cờ | 1–2 người | Caro 3×3 nhân lên 9 lần: thắng bàn nhỏ để chiếm ô trên bàn lớn |
| Cờ Đam | `games/co-dam` | Bài và cờ | 1–2 người | Cờ đam 8×8 cổ điển: đi chéo, nhảy qua để ăn quân, bắt buộc ăn và ăn liên tiếp |
| Cờ Gánh | `games/co-ganh` | Bài và cờ | 1–2 người | Trò cờ dân gian Việt Nam trên bàn 5×5: không ăn quân mà "gánh" và "chẹt" để biến quân đối thủ thành quân mình |
| Cờ Vây 9×9 | `games/co-vay` | Bài và cờ | 1–2 người | Cờ vây trên bàn 9×9: đặt quân để vây đất, bao kín nhóm quân đối thủ để bắt |
| Cờ Tổ Ong | `games/co-hex` | Bài và cờ | 1–2 người | Bàn lục giác 9×9: Tím nối cạnh trên với cạnh dưới, Hồng nối cạnh trái với cạnh phải |
| Nối Ô Vuông | `games/noi-o` | Bài và cờ | 1–2 người | Trò chơi giấy bút quen thuộc: kẻ lần lượt từng cạnh, ai khép kín ô vuông thì chiếm ô và được kẻ tiếp |
| Mancala | `games/mancala` | Bài và cờ | 1–2 người | Trò rải hạt cổ xưa nhất thế giới: bốc hạt trong một hố, rải từng hạt quanh bàn, gom hạt vào kho |
| Cờ Chín Quân | `games/co-chin` | Bài và cờ | 1–2 người | Trò cờ cổ hàng nghìn năm: đặt 9 quân, di chuyển theo đường kẻ, xếp 3 quân thẳng hàng tạo "cối xay" để bắt… |
| Đấu Thú | `games/dau-thu` | Bài và cờ | 1–2 người | Cờ thú dân gian: 8 con vật từ chuột tới voi, con lớn ăn con nhỏ nhưng chuột ăn được voi |
| Bốc Que | `games/boc-que` | Bài và cờ | 1–2 người | Trò bốc que kinh điển: mỗi lượt bốc bao nhiêu que tùy ý trong một hàng, ai phải bốc que cuối cùng thì thua |
| Khúc Côn Cầu Đĩa | `games/khuc-con-cau` | Hành động | 1–2 người | Đẩy đĩa trượt vun vút vào khung thành đối thủ |
| Rắn Ánh Sáng | `games/ran-anh-sang` | Hành động | 1–2 người | Hai mô tô ánh sáng lao vun vút, để lại vệt sáng phía sau |
| Sumo Bông | `games/sumo-bong` | Hành động | 1–2 người | Hai cục bông tròn vo đẩy nhau trên sàn đấu |
| Kéo Co | `games/keo-co` | Hành động | 1–2 người | Trò kéo co dân gian phiên bản ngón tay: chạm liên tục để kéo dây về phía mình |
| Bóng Chuyền Bông | `games/bong-chuyen` | Hành động | 1–2 người | Hai cục bông nhảy lên đỡ bóng qua lưới |
| Bóng Đá Đầu To | `games/bong-da-dau` | Hành động | 1–2 người | Hai cầu thủ đầu to chạy, nhảy, đánh đầu và sút bóng vào khung thành đối thủ |
| Quần Vợt Mini | `games/quan-vot` | Hành động | 1–2 người | Chạy đón bóng, vợt tự vung khi bóng tới gần |
| Ai Nhanh Hơn | `games/ai-nhanh` | Hành động | 1–2 người | Chờ màn hình chuyển xanh rồi chạm thật nhanh! Chạm sớm là phạm quy, và các hiệp sau còn có tín hiệu giả để… |
| Rắn Đôi | `games/ran-doi` | Hành động | 1–2 người | Hai chú rắn cùng săn táo trên một sân |
| Phi Thuyền Đối Đầu | `games/phi-thuyen-doi` | Hành động | 1–2 người | Hai phi thuyền đấu súng giữa bãi thiên thạch |
| Đột Phá | `games/dot-pha` | Bài và cờ | 1–2 người | Mỗi bên 14 quân trên bàn 7×7, chỉ tiến không lùi |
| Cô Lập | `games/co-lap` | Bài và cờ | 1–2 người | Mỗi bên chỉ có một quân hậu |
| Cáo và Ngỗng | `games/cao-ngong` | Bài và cờ | 1–2 người | Trò cờ dân gian châu Âu: 13 chú ngỗng hợp sức vây con cáo, còn cáo nhảy qua để bắt ngỗng |
| Tường Chắn | `games/tuong-chan` | Bài và cờ | 1–2 người | Chạy đua sang bờ bên kia bàn 7×7 |
| Lây Lan | `games/lay-lan` | Bài và cờ | 1–2 người | Nhân bản sang ô bên cạnh hoặc nhảy xa hai ô – quân đáp xuống biến mọi quân đối thủ xung quanh thành màu… |
| Xoay Góc | `games/xoay-goc` | Bài và cờ | 1–2 người | Caro 5 hàng có biến: sau khi đặt bi, bạn phải xoay một trong bốn góc bàn 90° |
| Bốn Quân | `games/bon-quan` | Bài và cờ | 1–2 người | Mỗi bên chỉ có 4 quân trên bàn 5×5: đặt hết rồi di chuyển |
| Thỏ và Chó Săn | `games/tho-cho` | Bài và cờ | 1–2 người | Ba chú chó săn chỉ được tiến, không được lùi, phải dồn chú thỏ nhanh nhẹn vào thế hết đường |
| Gom Quân | `games/gom-quan` | Bài và cờ | 1–2 người | Một trò cờ chiến thuật độc đáo: quân đi đúng bằng số quân nằm trên đường đó |
| Caro Biến Mất | `games/caro-bien-mat` | Bài và cờ | 1–2 người | Caro 3×3 nhưng mỗi bên chỉ giữ được 3 dấu: đánh dấu thứ tư thì dấu cũ nhất biến mất |
| Đập Chuột Chũi | `games/dap-chuot` | Hành động | 1 người | 60 giây đập thật nhiều chuột chũi trồi lên từ 9 cái hang |
| Chém Trái Cây | `games/chem-trai-cay` | Hành động | 1 người | Trái cây bay vèo vèo – vuốt thật nhanh để chém đôi chúng |
| Tháp Xoắn Ốc | `games/thap-xoan` | Hành động | 1 người | Quả bóng nảy tưng tưng trên đỉnh tháp xoắn |
| Phòng Thủ Thành Phố | `games/phong-thu` | Hành động | 1 người | Mưa thiên thạch đang trút xuống sáu ngôi nhà nhỏ |
| Hạ Cánh Mặt Trăng | `games/ha-canh` | Hành động | 1 người | Đưa tàu đổ bộ xuống bãi đáp thật nhẹ nhàng trên địa hình mặt trăng gồ ghề |
| Trực Thăng Hang Động | `games/truc-thang` | Hành động | 1 người | Giữ để bay lên, thả để hạ xuống |
| Nhớ Màu | `games/nho-mau` | Trí nhớ | 1 người | Bốn ô màu lần lượt sáng lên kèm nốt nhạc |
| Phá Gạch Số | `games/gach-so` | Hành động | 1 người | Ngắm một góc thật hiểm rồi bắn cả loạt bóng nảy khắp nơi |
| Vòng Màu | `games/vong-mau` | Hành động | 1 người | Chạm để quả bóng nảy lên qua những vòng quay bốn màu |
| Hố Đen Tham Ăn | `games/ho-den` | Hành động | 1 người | Bạn là một hố đen nhỏ giữa thị trấn |
| Heo Tham Lam | `games/heo-tham-lam` | Bài và cờ | 1–2 người | Tung xúc xắc cộng điểm liên tục – nhưng ra mặt 1 là mất trắng cả lượt! Dừng đúng lúc để cán đích 100 điểm… |
| Năm Xúc Xắc | `games/nam-xuc-xac` | Bài và cờ | 1–2 người | Tung 5 xúc xắc, giữ lại những viên đẹp, tung tiếp tối đa 3 lần rồi ghi vào một trong 13 ô điểm |
| Rắn và Thang | `games/ran-thang` | Bài và cờ | 1–2 người | Trò cờ gia đình kinh điển: tung xúc xắc, leo thang vọt lên, gặp rắn thì tụt xuống |
| Tám Điên | `games/tam-dien` | Bài và cờ | 1–2 người | Đánh lá cùng chất hoặc cùng số với lá trên cùng |
| Domino | `games/domino` | Bài và cờ | 1–2 người | Nối những quân domino có số chấm khớp nhau vào hai đầu dãy |
| Lật Hình Tay Đôi | `games/lat-hinh-doi` | Trí nhớ | 1–2 người | Thử thách trí nhớ đối đầu: lần lượt lật hai thẻ, trùng hình thì được giữ và đi tiếp |
| Oẳn Tù Tì | `games/oan-tu-ti` | duo | 1–2 người | Kéo, búa, bao – chọn cùng lúc, lật cùng lúc! Đọc vị đối thủ để thắng 5 ván trước |
| Toán Nhanh Tay | `games/toan-nhanh` | Đố vui | 1–2 người | Phép tính hiện ra, ai chạm đáp án đúng trước ghi điểm |
| Bom Nóng | `games/bom-nong` | duo | 1–2 người | Quả bom đang cháy ngòi! Chạm liên tục để chuyền nó sang đối thủ – không ai biết khi nào bom nổ |
| Đá Luân Lưu | `games/da-luan-luu` | Hành động | 1–2 người | Loạt sút luân lưu nghẹt thở: người sút chọn góc, thủ môn đoán hướng bay |
| Tháp Hà Nội | `games/thap-ha-noi` | Giải đố | 1 người | Câu đố kinh điển: chuyển cả chồng đĩa sang cọc bên phải, mỗi lần một đĩa, không bao giờ đặt đĩa lớn lên… |
| Tắt Đèn | `games/tat-den` | Giải đố | 1 người | Chạm một chiếc đèn, nó và 4 đèn kề bên đều đảo trạng thái |
| Nhảy Bi | `games/nhay-bi` | Giải đố | 1 người | Bi nhảy qua viên bên cạnh vào lỗ trống, viên bị nhảy qua bị loại |
| Xoay Ống Nước | `games/xoay-ong` | Giải đố | 1 người | Xoay từng khúc ống để nước từ bồn chảy tới mọi chậu cây, không rò rỉ giọt nào |
| Ô Nhị Phân | `games/nhi-phan` | Giải đố | 1 người | Tô mỗi ô Mặt Trời hoặc Mặt Trăng theo 3 luật đơn giản |
| Tranh Bí Ẩn | `games/tranh-an` | Giải đố | 1 người | Đọc các con số ở đầu hàng và cột để biết ô nào cần tô – giải xong, một bức tranh dễ thương hiện ra! Mọi… |
| Giải Cứu Xe | `games/giai-cuu-xe` | Giải đố | 1 người | Bãi đỗ xe kẹt cứng! Trượt các xe tới lui để mở đường cho xe đỏ ra cổng |
| Đẩy Thùng | `games/day-thung` | Giải đố | 1 người | Bông làm thủ kho: đẩy từng thùng gỗ vào ô đích |
| Một Nét Vẽ | `games/mot-net` | Giải đố | 1 người | Kéo một đường liền từ ngôi sao đi qua mọi ô trống, mỗi ô đúng một lần |
| Trượt Băng | `games/truot-bang` | Giải đố | 1 người | Mặt hồ đóng băng trơn tuột: Bông chỉ dừng lại khi đụng tảng đá hoặc mép hồ |
| Bông Sinh Tồn | `games/sinh-ton` | Hành động | 1 người | Bầy quái kéo tới từ mọi phía! Bông tự bắn, bạn chỉ cần né và nhặt ngọc để lên cấp, chọn sức mạnh: đạn… |
| Chiếm Đất | `games/chiem-dat` | Hành động | 1 người | Rời vùng đất của mình để vẽ một vòng, quay về là chiếm trọn phần bên trong |
| Móc Kho Báu | `games/moc-kho-bau` | Hành động | 1 người | Chiếc móc đung đưa dưới tời của Bông |
| Cung Thủ | `games/cung-thu` | Hành động | 1 người | Kéo dây cung, tính gió và khoảng cách, thả tay – phập! 10 mũi tên, mỗi lần bia đổi chỗ |
| Né Mưa Sao | `games/ne-sao` | Hành động | 1 người | Những vòng xoáy, bông hoa và cơn mưa đạn sao lấp lánh tràn ngập màn hình |
| Thuyền Giấy | `games/thuyen-giay` | Hành động | 1 người | Thả chiếc thuyền giấy xuôi dòng suối uốn lượn |
| Tung Bóng | `games/tung-bong` | Hành động | 1 người | Chạm để hất quả bóng lên, đừng để nó chạm đất! Càng tung lâu càng có thêm bóng – bạn giữ được mấy quả cùng… |
| Bắc Cầu Que | `games/bac-cau` | Hành động | 1 người | Giữ để cây que dài ra, thả tay để nó đổ xuống làm cầu |
| Bi Lắc | `games/bi-lac` | Hành động | 1 người | Bàn bắn bi neon với hai cần gạt, ba nấm nảy và cạnh bật |
| Sâu Ánh Trăng | `games/sau-anh-trang` | Hành động | 1 người | Lái chú sâu phát sáng ăn hạt ánh trăng để dài ra |
| Tiệm Bánh Bông | `games/tiem-banh` | Thư giãn | 1 người | Nướng bánh mì, bánh quy, cupcake… tới bánh trung thu! Mua thêm lò, thuê thợ để tiệm tự chạy cả khi bạn… |
| Nông Trại Bông | `games/nong-trai` | Thư giãn | 1 người | Gieo hạt, chờ cây lớn theo thời gian thực, thu hoạch rồi giao đơn cho khách |
| Mỏ Sâu Bông | `games/mo-da` | Hành động | 1 người | Gõ vỡ từng khối đá để đào sâu xuống lòng đất, nhặt 8 loại quặng từ đồng tới pha lê sao |
| Vườn Ghép Bông | `games/vuon-ghep` | Giải đố | 1 người | Chạm máy tạo đồ để ra vật phẩm, kéo hai món giống nhau chồng lên nhau để ghép thành món xịn hơn – 4 chuỗi… |
| Hầm Ngục Bông | `games/ham-nguc` | Hành động | 1 người | Nhập vai theo lượt kiểu rogue: mỗi tầng là một bản đồ ngẫu nhiên phủ sương mù, quái vật săn bạn, rương… |
| Lò Giả Kim Bông | `games/luyen-kim` | Giải đố | 1 người | Bắt đầu chỉ với Nước, Lửa, Đất, Gió |
| Đấu Bài Phiêu Lưu | `games/the-bai` | Bài và cờ | 1 người | Xây bộ bài kiểu rogue: mỗi lượt 3 năng lượng để đánh lá tấn công, phòng thủ, kỹ năng; đọc ý định của quái… |
| Thị Trấn Bông | `games/thi-tran` | Thư giãn | 1 người | Xây thị trấn trên lưới 8×8: nhà ở sinh dân, cửa hàng thu tiền theo dân quanh nó, công viên làm dân vui,… |
| Mây Cưng | `games/nuoi-thu` | Thư giãn | 1 người | Nuôi một bé mây từ quả trứng: cho ăn, tắm, ru ngủ và chơi trò bắt sao để kiếm xu |
| Nhà Máy Bông | `games/nha-may` | Thư giãn | 1 người | Dựng dây chuyền sản xuất 7 bước: quặng → thép → bánh răng, cát → chip, rồi rô-bốt và tàu vũ trụ |
| Đẩy Đổ | `games/day-do` | Bài và cờ | 1–2 người | Bàn cờ kín quân hai màu xen kẽ |
| Cờ Nhảy Đảo | `games/co-nhay-dao` | Bài và cờ | 1–2 người | Trò cờ nhảy của những hòn đảo: nhảy qua quân đối thủ để ăn, nhảy liên tiếp theo một hướng |
| Xếp Gạch Đối Đầu | `games/domino-doi` | Bài và cờ | 1–2 người | Một bên xếp gạch đứng, một bên xếp gạch nằm trên cùng bàn 8×8 |
| Nữ Hoàng Băng | `games/nu-hoang-bang` | Bài và cờ | 1–2 người | Mỗi lượt đi một nữ hoàng rồi bắn một khối băng chặn đường vĩnh viễn |
| Hổ và Dê | `games/ho-va-de` | Bài và cờ | 1–2 người | Trò cờ dân gian vùng núi: 20 chú dê hợp sức vây 4 con hổ, còn hổ nhảy qua để bắt dê |
| Vòng Cung | `games/vong-cung` | Bài và cờ | 1–2 người | Ăn quân bằng cách lao dọc những đường vòng cung ở bốn góc bàn |
| Cờ Kẹp | `games/co-kep` | Bài và cờ | 1–2 người | Quân đi như xe, và cách duy nhất để ăn là kẹp quân đối thủ giữa hai quân mình |
| Caro Sáu | `games/caro-sau` | Bài và cờ | 1–2 người | Biến thể caro công bằng hơn: mỗi lượt đặt hai quân, cần sáu quân liền hàng để thắng |
| Caro Lập Phương | `games/caro-lap-phuong` | Bài và cờ | 1–2 người | Caro trong không gian ba chiều: khối 4×4×4 chia làm 4 tầng với 76 đường thắng |
| Đẩy Hàng | `games/day-hang` | Bài và cờ | 1–2 người | Rút một khối gỗ ở viền, khắc ký hiệu của bạn rồi đẩy nó vào lại từ đầu khác – cả hàng trượt theo |
| Lớn Bé | `games/lon-be` | Giải đố | 1 người | Điền số sao cho mỗi hàng, mỗi cột không lặp và đúng mọi dấu lớn bé giữa các ô |
| Ô Phép Tính | `games/o-phep-tinh` | Giải đố | 1 người | Sudoku gặp phép tính: mỗi vùng viền đậm phải cho đúng kết quả cộng, trừ, nhân hoặc chia ghi ở góc |
| Thắp Đèn | `games/thap-den` | Giải đố | 1 người | Đặt bóng đèn để chiếu sáng mọi ô trắng |
| Gương Laser | `games/guong-laser` | Giải đố | 1 người | Xoay những tấm gương để bẻ cong tia laser, thắp sáng mọi viên pha lê trên bảng |
| Nối Số | `games/noi-so` | Giải đố | 1 người | Vẽ một con đường đi qua mọi ô theo thứ tự 1, 2, 3… tới số cuối cùng, khớp với những số cho sẵn |
| Ngôi Sao | `games/ngoi-sao` | Giải đố | 1 người | Mỗi hàng, mỗi cột và mỗi vùng màu cần đúng một ngôi sao – và các ngôi sao không bao giờ được chạm nhau |
| Chia Hình | `games/chia-hinh` | Giải đố | 1 người | Cắt bảng thành những hình chữ nhật, mỗi hình chứa đúng một con số bằng diện tích của nó |
| Lều Trại | `games/leu-trai` | Giải đố | 1 người | Dựng lều cho khu cắm trại: mỗi cây một lều ngay cạnh, lều không chạm nhau, và số lều mỗi hàng/cột phải khớp |
| Cầu Nối Đảo | `games/cau-dao` | Giải đố | 1 người | Bắc cầu nối mọi hòn đảo thành một quần đảo liền mạch |
| Tính Ra Số | `games/tinh-24` | Giải đố | 1 người | Trò chơi tính nhẩm kinh điển: dùng cả bốn lá số với cộng, trừ, nhân, chia để ra đúng 24 – rồi tới những số… |
| Chiến Xa Tí Hon | `games/chien-xa` | Hành động | 1–2 người | Hai xe tăng đồ chơi đấu súng giữa mê cung khối gỗ |
| Ném Tuyết | `games/nem-tuyet` | Hành động | 1–2 người | Trận ném tuyết sân nhà: nấp sau ụ tuyết, canh thời điểm ném trúng đối thủ |
| Đấu Kiếm | `games/dau-kiem` | Hành động | 1–2 người | Hai kiếm sĩ trên đường đấu: đâm tới thật nhanh, lùi đúng lúc để gạt kiếm và khiến đối thủ choáng |
| Bóng Né | `games/ne-bong` | Hành động | 1–2 người | Một quả bóng, hai người, mỗi người nửa sân |
| Cướp Cờ | `games/cuop-co` | Hành động | 1–2 người | Lẻn sang sân đối thủ, giật lá cờ và chạy về nhà |
| Đua Xe Mini | `games/dua-xe-mini` | Hành động | 1–2 người | Hai xe đồ chơi đua 3 vòng trên đường đua nhìn từ trên xuống |
| Đập Chuột Tranh Tài | `games/dap-chuot-doi` | Hành động | 1–2 người | Mỗi người một vườn 9 hang, chuột thò lên ở cả hai bên |
| Tìm Hình Nhanh | `games/tim-hinh` | Hành động | 1–2 người | Hình mẫu hiện giữa bàn – ai chạm đúng nút cùng HÌNH và cùng MÀU trước thì ghi điểm |
| Săn Sao | `games/san-sao` | Hành động | 1–2 người | Sao rơi khắp sân, hai người tranh nhau nhặt |
| Bắn Bóng Khổng Lồ | `games/ban-bong-to` | Hành động | 1–2 người | Quả bóng to nằm giữa sân, hai bên bắn đạn bông để đẩy nó qua vạch đối thủ |
| Hứng Trứng | `games/hung-trung` | Hành động | 1 người | Năm cô gà mái đẻ trứng liên tục – kéo giỏ hứng thật khéo! Trứng vàng nhiều điểm, trứng xanh có thưởng, né… |
| Bông Leo Tường | `games/leo-tuong` | Hành động | 1 người | Bông bám tường mà leo lên trời! Chạm để bật sang tường đối diện, chạm giữa không trung để quay đầu |
| Máy Bay Giấy | `games/may-bay-giay` | Hành động | 1 người | Phóng chiếc máy bay giấy bay thật xa! Giữ để ngóc lên, thả để chúc xuống lấy đà, chui qua vòng gió để tăng tốc |
| Cá Lớn Nuốt Cá Bé | `games/ca-lon` | Hành động | 1 người | Bơi giữa đại dương, ăn cá nhỏ hơn để lớn dần, né cá to và sứa |
| Đu Dây | `games/du-day` | Hành động | 1 người | Bông đu dây qua sông! Giữ để móc dây vào cái móc gần nhất, thả tay đúng lúc để bay vút lên cao |
| Né Tia Sáng | `games/ne-tia` | Hành động | 1 người | Sàn đấu tròn ngập tia laser: tia quét, tia chéo, cánh quạt xoay, vòng sóng có khe hở |
| Lướt Sóng | `games/luot-song` | Hành động | 1 người | Bông lướt ván trên những con sóng trước khi mặt trời lặn |
| Bánh Kẹp Nhanh Tay | `games/banh-kep` | Hành động | 1 người | Khách xếp hàng gọi bánh kẹp, bạn xếp nguyên liệu đúng thứ tự thật nhanh để nhận tiền boa |
| Máy Gắp Thú | `games/gap-thu` | Hành động | 1 người | Máy gắp thú đầy thú bông dễ thương! Kéo để chỉnh móc, thả tay để gắp |
| Leo Bậc Thang | `games/leo-bac` | Hành động | 1 người | Cầu thang vô tận rẽ trái rẽ phải lên tận vũ trụ |
| Đấu Con Quay | `games/dau-quay` | Hành động | 1–2 người | Hai con quay xoay tít trong lòng chảo. Lao vào húc nhau, giữ vòng quay lâu hơn và đẩy đối thủ văng khỏi chảo! |
| Thả Diều Chọi | `games/tha-dieu` | Hành động | 1–2 người | Trò chọi diều ngày Tết: lượn diều thật nhanh cắt ngang dây diều đối thủ. Gió đổi chiều liên tục, diều chạm đất là thua! |
| Ếch Đớp Ruồi | `games/ech-dop-ruoi` | Hành động | 1–2 người | Hai chú ếch trên lá sen thi phóng lưỡi đớp ruồi. Ruồi vàng 3 điểm, đớp nhầm ong thì bị choáng. 25 giây mỗi hiệp! |
| Vật Tay | `games/vat-tay` | Hành động | 1–2 người | Vật tay căng não: chạm đúng lúc kim lực vào vùng xanh để ép tay đối thủ, gồng chống đỡ khi bị dồn. Vùng xanh hẹp dần theo thời gian! |
| Cầu Lông Đôi | `games/cau-long` | Hành động | 1–2 người | Cầu lông nhìn ngang: chạy, nhảy, vụt cầu qua lưới. Nhảy lên kéo xuống để đập cầu cực mạnh, kéo lên để bỏ cầu cao. 7 điểm là thắng! |
| Xe Điện Đụng | `games/xe-dung` | Hành động | 1–2 người | Xe điện đụng hội chợ! Húc vào hông hoặc đuôi xe đối thủ để làm vỡ 3 quả bóng bay của họ. Húc đầu thì cả hai bật ngược ra. |
| Đua Thuyền Rồng | `games/thuyen-rong` | Hành động | 1–2 người | Đua thuyền rồng theo nhịp trống! Chạm đúng nhịp để cả đội chèo mạnh, nối chuỗi nhịp hoàn hảo, né khúc gỗ trôi sông. Nhịp trống nhanh dần! |
| Súng Nước | `games/sung-nuoc` | Hành động | 1–2 người | Trận súng nước mùa hè: nấp sau thùng gỗ, xịt nước khi đối thủ hở sườn, ném bóng nước bay qua đầu. Ướt sũng là thua! |
| Đua Trượt Tuyết | `games/truot-tuyet` | Hành động | 1–2 người | Hai làn trượt tuyết giống hệt nhau: lách qua các cặp cờ, né cây thông, cúi người lao vút xuống dốc. Ai về đích trước? |
| Đánh Gối Cầu Khỉ | `games/goi-cau-khi` | Hành động | 1–2 người | Đánh gối trên khúc gỗ bắc qua suối! Giữ thăng bằng, vụt gối cao thấp, cúi né và nhảy tránh. Ai rơi xuống nước trước? |
| Hạt Nhân | `games/hat-nhan` | Bài và cờ | 1–2 người | Một hạt nhân xanh nằm giữa bàn, ai cũng đẩy được. Mỗi lượt trượt hạt nhân rồi trượt một quân của mình – đưa hạt nhân về hàng nhà bạn trước! |
| Nhảy Trại | `games/nhay-trai` | Bài và cờ | 1–2 người | Đưa cả 10 quân từ trại góc của mình sang trại đối diện. Nhảy liên tiếp qua mọi quân để vượt bàn trong một nước – và đừng để mở đường cho đối thủ! |
| Vây Vua | `games/vay-vua` | Bài và cờ | 1–2 người | Trận chiến không cân sức: nhà vua và 8 vệ binh mở đường thoát ra mép bàn, trong khi 16 thợ săn siết vòng vây. Bạn cầm phe Vua – chạy thoát! |
| Tướng Kỳ Mini | `games/tuong-ky-mini` | Bài và cờ | 1–2 người | Cờ tướng kiểu Nhật thu gọn trên bàn 5×5: quân ăn được sẽ đổi phe và thả lại xuống bàn bất cứ lúc nào. Thế cờ đảo chiều liên tục – chiếu bí vua để thắng! |
| Kim Tự Tháp | `games/kim-tu-thap` | Bài và cờ | 1–2 người | Cùng xếp một kim tự tháp 30 viên bi, mỗi bên chỉ có 15 viên. Tiết kiệm bằng cách nâng bi và khép ô vuông để lấy lại bi – ai đặt viên đỉnh là thắng! |
| Bốn Đặc Điểm | `games/bon-dac-diem` | Bài và cờ | 1–2 người | 16 quân, mỗi quân có 4 đặc điểm. Bạn không tự chọn quân để đặt – đối thủ chọn cho bạn! Xếp 4 quân chung một đặc điểm thẳng hàng để thắng. |
| Caro Lồng Nhau | `games/caro-long` | Bài và cờ | 1–2 người | Caro 3×3 nhưng quân có ba cỡ: quân lớn úp chụp lên quân nhỏ, và quân trên bàn được nhấc đi chỗ khác. Nhấc nhầm là lộ quân bên dưới! |
| Cờ Trượt | `games/co-truot` | Bài và cờ | 1–2 người | Bàn 4×4, mỗi bên 4 quân trượt đi tới khi gặp vật cản. Xếp 4 quân thẳng hàng, thành ô vuông hoặc chiếm cả 4 góc – nhưng bị dồn vào góc là thua! |
| Đèn Giao Thông | `games/den-giao-thong` | Bài và cờ | 1–2 người | Caro mà không ai có màu riêng: mỗi lượt thêm đèn xanh hoặc đổi xanh → vàng → đỏ. Ai làm hiện 3 đèn cùng màu thẳng hàng là thắng! |
| Trật Tự & Hỗn Loạn | `games/trat-tu` | Bài và cờ | 1–2 người | Cả hai cùng đặt X và O lên bàn 6×6. Phe Trật Tự cần 5 ký hiệu giống nhau thẳng hàng, phe Hỗn Loạn phá mọi hàng cho tới khi bàn đầy. |
| Bi-a Lỗ | `games/bi-a` | Hai người cùng máy | 1–2 người | Bàn bi-a 6 lỗ: Tím 7 bi, Hồng 7 bi và bi đen số 8. Kéo cơ, canh góc nảy, đưa hết bi của mình vào lỗ rồi hạ bi 8 để thắng! |
| Phi Tiêu 301 | `games/phi-tieu` | Hai người cùng máy | 1–2 người | Bảng phi tiêu chuẩn: mỗi lượt 3 phi tiêu, trừ dần từ 301. Ô nhân ba, nhân đôi, hồng tâm 50 – về đúng 0 trước là thắng, trừ lố là mất lượt! |
| Lăn Ki | `games/lan-ki` | Hai người cùng máy | 1–2 người | Bowling 5 khung trên làn gỗ bóng loáng: chọn chỗ đứng, độ xoáy, rồi lăn bóng. Strike, spare và điểm thưởng tính như thật! |
| Bi Đá Băng | `games/bi-da-bang` | Hai người cùng máy | 1–2 người | Đẩy những viên đá nặng trượt trên băng vào hồng tâm, đánh bật đá đối thủ, và giữ màn hình để chà băng cho đá đi xa, đi thẳng hơn! |
| Bắn Bi Vòng | `games/ban-bi` | Hai người cùng máy | 1–2 người | Trò bắn bi tuổi thơ: 13 viên bi xếp chữ thập giữa vòng đất. Búng bi cái đẩy bi văng ra ngoài – còn nằm trong vòng thì được bắn tiếp! |
| Bi Sắt | `games/bi-sat` | Hai người cùng máy | 1–2 người | Ném những quả bi sắt lăn sát bi mục tiêu màu vàng – hoặc ném bổng để hất bi đối thủ ra xa. Bên đang thua thế phải ném tiếp! |
| Ném Túi Đậu | `games/nem-tui` | Hai người cùng máy | 1–2 người | Tung túi đậu lên tấm ván nghiêng: lọt lỗ 3 điểm, nằm trên ván 1 điểm, và điểm hai bên trừ nhau mỗi lượt. Gió đổi chiều liên tục – canh cho khéo! |
| Ném Vòng | `games/nem-vong` | Hai người cùng máy | 1–2 người | Trò ném vòng hội chợ: 9 cọc gỗ, cọc xa nhiều điểm, cọc vàng 5 điểm. Hiệp cuối các cọc xa chạy qua lại – canh thời điểm mà tung! |
| Ném Thia Lia | `games/thia-lia` | Hai người cùng máy | 1–2 người | Ném hòn đá dẹt lướt trên mặt hồ hoàng hôn: góc thấp, lực mạnh, và chạm màn hình đúng lúc đá chạm nước để có cú nảy hoàn hảo. Né vịt, nảy qua lá sen! |
| Pháo Binh Đồi | `games/phao-binh` | Hai người cùng máy | 1–2 người | Hai xe pháo đối đầu trên những ngọn đồi: chỉnh góc, lực, tính gió và chọn loại đạn. Nổ làm sập đất – xe trượt xuống theo. Ai cạn máu trước thua! |
| Lăn Cầu Tuyết | `games/lan-tuyet` | Hành động | 1 người | Quả cầu tuyết lăn xuống dốc, càng lăn càng to. To hơn vật cản thì nghiền nát nó, nhỏ hơn thì vỡ mất một mảng – lăn được bao xa? |
| Vòng Đom Đóm | `games/vong-dom-dom` | Hành động | 1 người | Vẽ một vòng khép kín quanh đàn đom đóm để bắt chúng. Bắt càng nhiều trong một vòng càng nhiều điểm – nhưng đừng để dơi cắt ngang nét vẽ! |
| Tiệm Bắn Bóng Bay | `games/ban-bong-bay` | Hành động | 1 người | Bóng bay lơ lửng bay lên – chạm để bắn nổ! Giữ chuỗi để nhân điểm, bóng vàng nhiều điểm, bóng băng làm chậm, tránh bóng bom. |
| Xe Đồi Dốc | `games/xe-doi-doc` | Hành động | 1 người | Lái chiếc xe nhỏ băng qua đồi núi trập trùng. Giữ ga để leo, phanh để giữ thăng bằng khi bay, nhặt can xăng kẻo hết xăng – và đừng để lật ngửa! |
| Nhảy Hành Tinh | `games/nhay-hanh-tinh` | Hành động | 1 người | Bông bay vòng quanh hành tinh – chạm để phóng đi theo hướng đang bay. Đáp xuống hành tinh kế tiếp, nhặt sao, né lỗ đen. Bay được bao xa giữa vũ trụ? |
| Lô Cốt Xoay | `games/lo-cot-xoay` | Hành động | 1 người | Tháp pháo xoay 360° giữa màn hình, quái kéo tới từ mọi phía. Hết mỗi đợt chọn 1 trong 3 nâng cấp, cứ 5 đợt lại có trùm – trụ được bao nhiêu đợt? |
| Bẻ Ghi Tàu | `games/be-ghi-tau` | Hành động | 1 người | Chạm vào các ghi để đổi hướng đường ray, đưa mỗi đoàn tàu về đúng ga cùng màu. Tàu càng lúc càng nhanh, càng đông và có thêm ga mới! |
| Bồi Bàn Thăng Bằng | `games/boi-ban` | Hành động | 1 người | Bông bưng chồng tách trên khay – di chuyển khéo để chồng tách không đổ, phục vụ khách kịp lúc. Mỗi lần phục vụ chồng tách lại cao thêm! |
| Nhảy Dù | `games/nhay-du` | Hành động | 1 người | Rơi tự do xuyên qua các vòng, tránh chim và mây giông, bung dù càng muộn càng nhiều điểm rồi đáp trúng hồng tâm! |
| Lặn Ngọc | `games/lan-ngoc` | Hành động | 1 người | Lặn xuống đáy biển nhặt vỏ sò, ngọc trai, rương báu. Càng sâu càng quý nhưng tốn dưỡng khí – phải ngoi lên thuyền mới tính điểm! |
| Tòa Nhà | `games/toa-nha` | Giải đố | 1 người | Xây một khu phố: mỗi hàng, mỗi cột có đủ các tòa cao 1…n. Số bên lề cho biết đứng đó nhìn vào thấy bao nhiêu tòa – tòa cao che khuất tòa thấp. 90 màn. |
| Xoá Số Trùng | `games/xoa-trung` | Giải đố | 1 người | Tô đen vài ô để không hàng, cột nào còn số lặp lại. Ô đen không được kề nhau và các ô trắng phải liền một khối. 90 màn. |
| Tổng Vị Trí | `games/tong-vi-tri` | Giải đố | 1 người | Tô ô sao cho cộng số thứ tự cột của các ô tô trong mỗi hàng ra đúng số bên phải, và cộng số thứ tự hàng trong mỗi cột ra đúng số bên dưới. 90 màn. |
| Nhiệt Kế | `games/nhiet-ke` | Giải đố | 1 người | Đổ thuỷ ngân vào các nhiệt kế sao cho mỗi hàng, mỗi cột có đúng số ô đầy như gợi ý. Thuỷ ngân luôn dâng liền từ bầu lên. 90 màn. |
| Hải Quân | `games/hai-quan` | Giải đố | 1 người | Giải đố tìm hạm đội bằng suy luận: số bên lề là số ô tàu trong hàng/cột, các tàu không bao giờ chạm nhau, kể cả chéo góc. Không phải đoán mò! 90 màn. |
| Tô Theo Số | `games/to-diem` | Giải đố | 1 người | Mỗi con số cho biết có bao nhiêu ô được tô trong khối 3×3 quanh nó. Suy luận đúng hết, một bức tranh pixel sẽ hiện ra! 90 màn. |
| Lăn Khối | `games/lan-khoi` | Giải đố | 1 người | Lật lăn khối hộp dài 1×1×2 trên những hòn đảo gạch lơ lửng để nó đứng thẳng lọt vào lỗ đích. Cẩn thận mép vực và ô gạch mỏng! 90 màn. |
| Ô Vùng | `games/o-vung` | Giải đố | 1 người | Bảng chia thành nhiều vùng: vùng có k ô phải chứa đủ các số 1…k. Hai ô chạm nhau, kể cả chéo góc, không được trùng số. 90 màn. |
| Tổng Ô | `games/tong-o` | Giải đố | 1 người | Ô chữ bằng số: điền 1…9 để mỗi dải ngang, dọc cộng lại đúng số ghi ở ô đen đầu dải, trong một dải không có số lặp. 90 màn. |
| Nam Châm | `games/nam-cham` | Giải đố | 1 người | Mỗi thanh 2 ô là một nam châm (+ và −) hoặc thanh trơ. Khớp số cực + và − ở mỗi hàng, cột và đừng để hai cực cùng dấu chạm nhau. 90 màn. |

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
scripts/netdev.mjs   Máy chủ thử chơi online (dist/ + API mai mối trong bộ nhớ)
netlify/functions/   Netlify Function net.mjs: máy chủ mai mối cho chơi online (lưu bằng Netlify Blobs)
netlify/lib/         Logic mai mối dùng chung (signal.mjs)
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
npm run netdev   # dựng dist/ rồi mở máy chủ thử CÓ chơi online: http://localhost:8080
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
| `Hub.net.supported`, `Hub.net.lobby({ min, max, title, mode })`, `Hub.net.room`, `Hub.on('netjoin', fn)` | Chơi online mỗi người một máy (xem dưới) |
| `Hub.race.adapt({ modes, mode, setMode, levels, load, start, score, fmt, lower, rankBy, dur, leave })`, `Hub.race.on`, `Hub.race.rng(salt)`, `Hub.score(v)`, `Hub.seed` | Đua online cho game một người (xem dưới) |

Game lỗi chỉ hiện thông báo trong khung của nó; cổng game và các game khác không bị ảnh hưởng. Mọi đọc/ghi lưu trữ đều có try/catch, nên khi trình duyệt chặn lưu trữ game vẫn chơi được.

Nên tách luật chơi vào `logic.js` (không đụng tới DOM) và viết kiểm thử trong `tests/<ten-game>.test.js`.

## Chơi online (mỗi người một máy)

Người chơi bấm **Online** trong game → **Tạo phòng** nhận mã 6 ký tự (chữ A–Z và số 2–9, bỏ I, L, O dễ nhầm) → **Mời bạn** gửi lời mời qua Zalo, Messenger, Facebook… (`navigator.share`, máy không hỗ trợ thì chép vào bộ nhớ tạm): *"Vào chơi Cờ Caro với mình nhé! Mã phòng: ABC234 https://…/#/g/co-caro?room=ABC234"*. Bạn bấm link là vào thẳng phòng; hoặc mở game, chọn **Vào phòng** rồi nhập mã. Phòng 2 người bắt đầu ngay khi bạn vào; phòng nhiều người chủ phòng bấm **Bắt đầu**.

Cách hoạt động – không tài khoản, không dịch vụ ngoài:
- **Mai mối**: `POST /.netlify/functions/net` (Netlify Function `netlify/functions/net.mjs`, logic ở `netlify/lib/signal.mjs`) chỉ giữ phòng (mã, tên, ghế) và chuyển lời mời/lời đáp WebRTC; lưu trong **Netlify Blobs** (kho `hubnet`, nhất quán mạnh), Netlify tự cấp – không cần cấu hình. Phòng tự hết hạn sau **2 giờ** (tính từ lần vào phòng gần nhất) và được dọn dần. Có giới hạn tần suất theo IP, kiểm tra mã/tên/cỡ tin (≤ 16 KB), tối đa 40 thư chờ mỗi ghế.
- **Chơi**: hai máy nối **thẳng** với nhau bằng WebRTC DataChannel (tin cậy, đúng thứ tự), dùng STUN công cộng (`stun.l.google.com`, `stun.cloudflare.com`), không có TURN. Phòng nhiều người: hình sao (chủ phòng ↔ từng khách, chủ phòng chuyển tiếp tin). Có nhịp tim mỗi 2 giây; mất kết nối thì tự nối lại trong **20 giây** (sự kiện `drop` → `back`), quá hạn thì `leave`.
- Một số mạng (Wi-Fi công ty/trường học, vài mạng 4G) chặn kết nối trực tiếp: sau ~15 giây game báo rõ *"Không nối được trực tiếp… thử đổi Wi-Fi ↔ 4G/5G hoặc dùng chung một Wi-Fi"*.
- **Chi phí**: máy chủ chỉ được gọi lúc tạo/vào phòng và khi nối lại (hỏi 0,7–2,5 giây/lần lúc chờ), **không gọi khi đang chơi**. Một ván 2 người thường chỉ vài chục lượt gọi hàm (mỗi 10.000 lượt ≈ 2 credit trên gói credit của Netlify; gói Free có 300 credit/tháng và **hết credit thì cả web tạm dừng** – nên dùng tài khoản Netlify riêng cho web game như hướng dẫn dưới).
- **Cần đăng bằng GitHub (Cách 1) hoặc Netlify CLI** để có Functions. Đăng kiểu kéo thả `dist/` thì web vẫn chạy đủ, chỉ phần online báo *"Bản web này chưa bật máy chủ chơi online"*. Khi build trên Netlify, `npm install` tự cài `@netlify/blobs` (gói duy nhất trong `dependencies`); dựng/kiểm thử trên máy vẫn không cần cài gì.
- Mất mạng (offline/PWA): `Hub.net.supported` = `false`, game ẩn chế độ Online; mọi thứ khác chạy bình thường. `sdk/net.js` chỉ tải khi mở sảnh chờ (trang chủ không nặng thêm).

**Thử trên máy**: `npm run netdev` (= `node scripts/build.mjs && node scripts/netdev.mjs [cổng] [--lag=ms]`) phục vụ `dist/` cùng API mai mối y hệt (lưu trong bộ nhớ) → mở hai trình duyệt khác nhau ở `http://localhost:8080` để thử đường WebRTC thật. Không cần máy chủ: thêm `?netmock=1` (vd. `http://localhost:8080/?netmock=1#/g/co-caro`) – các thẻ trong cùng một trình duyệt chơi với nhau qua BroadcastChannel, cùng luồng ghế/hạt giống/rời/nối lại như bản thật.

**Dùng trong game** (game có `"online": true` trong `game.json`, chỉ hiện chế độ Online khi `Hub.net.supported`):

```js
Hub.net.lobby({ min: 2, max: 2, title: 'Cờ Caro online' }).then(function (room) {
  if (!room) return;                       // người chơi đóng sảnh chờ
  // room: { code, me (ghế, chủ phòng = 0), n, isHost, names[], seed, mode, send(obj), on(type, fn), off, close() }
  room.on('msg', function (m, from) { /* {t:'mv', …} của ghế from */ });
  room.on('drop', function (seat) { /* đang nối lại… */ });
  room.on('back', function (seat) { if (room.isHost) room.send({ t: 'sync', s: state }); });
  room.on('leave', function (seat) { /* thắng do đối thủ bỏ cuộc */ });
  room.on('close', function () { /* phòng đã đóng */ });
});
Hub.on('netjoin', function (room) { /* vào phòng từ link mời (?room=MÃ) – chuyển sang chế độ online */ });
```
Tin gửi trước khi game kịp gắn `room.on('msg')` được giữ lại rồi giao khi gắn. Dùng `room.seed` để xáo bài/chia quân giống nhau trên mọi máy; chủ phòng quyết định phần ngẫu nhiên.

### Đua online (mọi game một người)

Mọi game một người (trừ game có `"norace": true` hoặc `"online": true` trong `game.json`) có nút **🌐 Đua** trên thanh điều khiển và trong bảng tạm dừng: tạo phòng 2–8 người (mời bạn bằng link như trên) → chủ phòng chọn chế độ / màn / thời gian tối đa → **Bắt đầu đua** → đếm 3-2-1 → mọi người chơi **cùng một thử thách** trên máy mình (cùng bàn mìn, cùng đề sudoku, cùng đoạn văn gõ phím…) → bảng xếp hạng nhỏ ở góc cập nhật ~3 lần/giây (bấm để thu gọn, tự né nút bấm) → ai xong thì xem người khác → bảng kết quả → **Đua lại** (đề mới) / **Chỉnh** / **Rời phòng**. Người rời/mất mạng hiện "đã rời" / "đang nối lại…".

Cách hoạt động (code ở `src/sdk/race.js`, chỉ tải khi mở đua):
- `hub.js` bọc `Math.random` bằng bộ sinh có hạt giống; khi đua, mọi máy dùng cùng hạt giống của ván và `Hub.loop` đặt lại hạt giống theo từng bước, nên hiệu ứng ngẫu nhiên không làm lệch đề. `Hub.race.rng(salt)` cho bộ sinh riêng (cùng trên mọi máy) để tạo đề.
- Chủ phòng quyết định cấu hình và kết quả cuối; mỗi máy gửi trạng thái (điểm, xong/thua, thời gian) ~3 lần/giây. Ván kết thúc khi `Hub.gameOver(...)` được gọi.
- Game khai báo `Hub.race.adapt({...})`: `modes` (danh sách chế độ), `levels: { count, cur, label }`, `load(cfg)` dựng ván theo cấu hình, `score()` điểm trực tiếp, `rankBy: 'time'` (xếp theo ai xong trước) hoặc `'score'`, `lower: true` nếu điểm thấp là tốt, `dur` giây tối đa. Game chưa khai báo vẫn đua được: chế độ lấy từ nút `#seg [data-m]`, ván dựng lại bằng sự kiện `restart`.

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

Không thu thập dữ liệu. Điểm, thành tích, cài đặt chỉ nằm trong `localStorage` của trình duyệt. Khi chơi online, máy chủ mai mối chỉ giữ mã phòng, tên hiển thị và lời mời kết nối (gồm địa chỉ mạng để hai máy nối nhau) tối đa 2 giờ; nước đi không qua máy chủ. Người chơi có thể xuất/nhập file sao lưu JSON trong mục Cài đặt.

## Giấy phép

- Mã nguồn, đồ họa, âm thanh: tự làm cho dự án này.
- Phông Be Vietnam Pro: SIL Open Font License 1.1 (`src/fonts/OFL.txt`).
- Danh sách từ tiếng Anh (an-array-of-english-words): MIT (`games/doan-chu/LICENSE-words.txt`).
- Logo GameGame: do chủ web cung cấp.
