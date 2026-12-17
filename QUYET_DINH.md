# Quyết định dự án Noel

Bản ghi chung cho người chủ dự án, Claude và Antigravity.
Cập nhật: 17/12/2026. Trạng thái: **đã chốt cấu trúc, kiểu chữ và màu trời. Bản thiết kế thử ở `thiet-ke/`, bản thử camera ở `ban-thu/`, trang hoàn chỉnh bản đầu của Claude ở `trang-web/`, chưa đưa lên mạng**.

Quy ước:
- Người chủ dự án là người chốt. Mục đã chốt chỉ mở lại khi phát hiện lỗi lớn.
- Mục ở phần "Còn thiếu" chưa được quyết định.

## 1. Sản phẩm

Trang web Noel tương tác qua camera. Các hạt bụi sáng biến hình theo cử chỉ tay, dẫn người xem đến một cây thông mang tên của chính họ.

Mạch truyện: vương miện theo người xem từ đầu, rồi bay lên đỉnh cây ở cuối. Món quà trong hộp chính là cây thông.

## 2. Kịch bản 9 cảnh (đã chốt)

| # | Cảnh | Kích hoạt |
|---|---|---|
| 0 | Chạm để phát **video mở đầu có tiếng**, video vỡ ra thành tuyết rơi, nhập tên, bấm "Bắt đầu", cấp quyền camera (chi tiết ở mục 2.1) | Chạm |
| 1 | Hạt bụi tụ thành **vương miện** trên đầu, ở lại đến cảnh 7 | Tự động |
| 2 | Bụi tuyết gom thành **ngôi sao** | 1 tay chữ V |
| 3 | Sao tan ra thành **người tuyết**, tuyết rơi xung quanh | Giơ ngón trỏ |
| 4 | Tuyết cuộn lại thành **quả cầu tuyết**, người tuyết nằm bên trong | Xòe 2 tay |
| 5 | Quả cầu tan thành **trái tim**, đập 2 nhịp | Ghép tim 2 tay, hoặc bắn tim 1 tay |
| 6 | **Hộp quà** hiện ra, nắp bật mở | 2 ngón cái |
| 7 | **Cây thông mang tên** (chi tiết ở mục 3) | Tự động |
| 8 | Lời chúc, lưu ảnh cây thông, chia sẻ link trang, chơi lại | Chạm |

Đã bỏ: vòng nguyệt quế, tuần lộc và ông già Noel, mũ và râu Noel, cảnh bụi tuyết riêng trong lòng bàn tay.

### 2.1. Cảnh 0 chi tiết (đã chốt)

| Bước | Nội dung |
|---|---|
| 0A | Nền đêm, vài chấm đèn nhấp nháy, một nút "Chạm để bật đèn Noel". Tải ngầm video và phần nhận diện |
| 0B | Video có tiếng, kín màn hình, có nút "Bỏ qua" nhỏ |
| 0C | Người chạy vỡ thành hạt sáng, hạt thành tuyết rơi. Hiện dòng "Đùa thôi, quà thật ở đây nè. Bạn tên gì?" và ô nhập tên |
| 0D | Bấm "Bắt đầu", nhạc nền bật, xin quyền camera, vào cảnh 1 |

Cần một lần chạm vì trình duyệt thường chặn video tự phát có tiếng.

Video:
- Nguồn: `Merry Christmas .mp4` (720x1280, 19,6 giây). Chủ dự án xác nhận video là của mình và được dùng.
- Nội dung: người quấn dây đèn LED chạy trong đêm, hét "Merry Christmas", kèm chuông Jingle Bells.
- Chuyển từ HEVC sang H.264, tối ưu để phát ngay khi đang tải, mục tiêu dưới 500 KB.
- Giảm âm lượng cho dễ nghe khi đeo tai nghe.
- Trên máy tính đặt giữa nền đen.
- Không phát được video thì vào thẳng bước 0C.

Hình và tiếng cắt khác nhau, tính theo giây của video gốc:

| Giây | Việc xảy ra |
|---|---|
| 0,4 | Bắt đầu hình và tiếng. Phần trước đó đen hẳn |
| 4,4 | Một tiếng chuông, người chạy bắt đầu vỡ thành hạt |
| 4,7 | Hết hình, vì sau đó là hiệu ứng chuyển cảnh |
| 5,6 | Nốt chuông cuối, ô nhập tên hiện ra |
| 6,2 | Tiếng tắt dần xong, trước khi nhạc beat vào ở giây 6,4 |

## 3. Cảnh 7 chi tiết (đã chốt)

Thứ tự:
1. Hạt vàng phun ra từ hộp. Hình camera tối dần thành trời **Hồng tuyết** (màu ở mục 3.1). Vương miện vẫn sáng rõ đúng vị trí trên đầu.
2. Hạt xoắn từ gốc lên ngọn, dựng thành cây thông.
3. Tên hiện từng dòng từ trên xuống: M, MI, MIN, ... (quy tắc ghép tầng ở mục 4).
4. Vương miện bay theo đường cong lên đỉnh cây và lóe sáng.
5. Từ điểm sáng đó, bụi tỏa xuống, tách thành các icon rồi bay vòng quanh cây.
6. Lời chúc hiện dưới gốc.

Icon bay quanh cây:
- Trái tim, hộp quà, ngôi sao, làm từ hạt, tổng khoảng 8–10 icon nhỏ, có vệt bụi sáng.
- Hai vòng quỹ đạo nghiêng, bắt chéo nhau, khoảng 12–15 giây một vòng.
- Ra sau cây thì nhỏ, mờ và bị cây che. Ra trước thì to và sáng hơn.
- Thứ tự lớp: icon phía sau → cây → icon phía trước → **tên**. Không icon nào được che tên.

Phần còn lại:
- Trên tán cây: đèn vàng, quả châu đỏ.
- Dưới gốc: người tuyết đứng yên.
- Hai vệt má hồng ở hai bên cây, như ảnh mẫu.
- Trên điện thoại, cây rộng khoảng 65–70% màn hình để vòng bay không bị cắt.

### 3.1. Màu trời Hồng tuyết (đã chốt)

| Phần | Mã màu |
|---|---|
| Trời, từ trên xuống | `#2a1a40`, `#56305f`, `#9a4f78`, `#e08a92`, `#ffd0b4` |
| Mây | `#64376b`, `#c8718a` |
| Rặng cây xa | `#331f48` |
| Tuyết dưới đất | `#e9c3d4`, `#7c5688` |

## 4. Chữ tên (đã chốt)

- Dùng **font chữ thật**, trắng, tròn mập, có nét bóng như ảnh mẫu. Không tạo chữ bằng hạt.
- Có bóng tối nhẹ phía sau để không chìm vào đèn vàng.
- Font đã chốt: **Cherry Bomb One**, có đủ dấu tiếng Việt.

Nhập tên:
- Người xem tự nhập. Chỉ nhập tên, hoặc tên đệm + tên.
- Từ 1 đến 12 chữ cái, không tính dấu cách. Dài hơn thì nhắc nhập ngắn lại. Hiển thị chữ in hoa, giữ dấu.

Ghép tên thành cây, luôn có 9–12 tầng:
- Đỉnh cây là chữ cái đầu tiên. Mỗi tầng sau thêm một chữ cái. Dấu cách không tính là một tầng.
- Tầng cuối luôn là tên trọn vẹn, không bị cụt.

| Số chữ cái | Ví dụ | Cách ghép | Số tầng |
|---|---|---|---|
| 1 | Y | Lặp 9 lần, viết liền | 9 |
| 2 | AN | Lặp 4 lần + 1 tầng tim | 9 |
| 3 | LAN | Lặp 3 lần | 9 |
| 4 | HIẾU | Lặp 2 lần + 1 tầng tim | 9 |
| 5 | TRANG | Lặp 2 lần | 10 |
| 6 | PHƯƠNG | Lặp 2 lần | 12 |
| 7 | BẢO TRÂN | 7 tầng + 2 tầng tim | 9 |
| 8 | MINH HIẾU | 8 tầng + 1 tầng tim | 9 |
| 9–12 | THANH PHƯƠNG | Mỗi chữ cái một tầng | 9–12 |

- Khi lặp tên, các lần lặp cách nhau bằng dấu cách và tiếp tục dài ra trên cùng dòng: HIẾU, HIẾU H, HIẾU HI, ... Riêng tên 1 chữ cái viết liền.
- Tầng tim: lặp lại dòng cuối, thêm một tim mỗi bên. Nếu có tầng tim thứ hai thì hai tim mỗi bên. Tim vẽ nhỏ hơn chữ.
- Cần thử trên khung điện thoại với dòng dài nhất: "PHƯƠNG PHƯƠNG" (13 ký tự).

Ví dụ MINH HIẾU (9 tầng):

```
M
MI
MIN
MINH
MINH H
MINH HI
MINH HIẾ
MINH HIẾU
♥ MINH HIẾU ♥
```

Chữ vừa khít cây: **dựng tán cây theo bề rộng từng dòng chữ**, không ép chữ vào một cây có hình cố định.

## 5. Hướng dẫn cử chỉ (đã chốt)

1. Người xem ngắm hình hiện tại khoảng 3 giây.
2. Hạt bụi tụ lại thành bàn tay, rồi hiện rõ thành **nét sáng vàng** có vài hạt lấp lánh quanh viền. Bàn tay làm cử chỉ, lặp lại chậm. Đặt ở nửa dưới màn hình, không che mặt.
3. Chữ "Làm theo nhé" hiện bên dưới.
4. Làm đúng thì bàn tay lóe sáng, vỡ ra thành hạt và bay thành hình tiếp theo.

Dùng nét sáng vì bàn tay chỉ bằng hạt khó phân biệt ngón nào duỗi, ngón nào gập.

Mỗi cảnh chỉ chờ một cử chỉ, nên có thể nhận diện rộng tay hơn.

Không làm được cử chỉ: sau 8 giây hiện nút "Chạm để tiếp tục". Không tự chuyển cảnh.

## 6. Camera, nội dung và triển khai (đã chốt)

Camera:
- Xin quyền ngay lúc bắt đầu, nói rõ lý do: để đội vương miện cho người xem.
- Bị từ chối: mời bật lại một lần. Vẫn không bật thì chơi bằng chạm, vương miện nằm giữa màn hình.
- Hình camera được xử lý trên máy người xem, không gửi đi đâu.
- Tải ngầm phần nhận diện ngay từ bước 0A. Nếu chưa xong, hạt bụi bay lượn như vương miện đang tụ lại, không hiện màn hình chờ.
- Mở trong trình duyệt của Zalo, Messenger, TikTok có thể không dùng được camera. Khi đó nhắc "Mở bằng Safari/Chrome để đội vương miện", kèm nút sao chép link. Vẫn chơi được bằng chạm.

Nội dung:
- Lời chúc là một câu chung cho mọi người.
- Nhạc nền bật khi bấm "Bắt đầu", có nút tắt tiếng. Chỉ dùng nhạc được phép sử dụng.
- Có nút lưu ảnh cây thông: gộp cây, tên, má hồng và lời chúc thành một ảnh dọc 9:16. Không chỉ chụp lớp WebGL, vì sẽ mất chữ.
- Ưu tiên bảng chia sẻ của máy. Nếu máy chặn tải, hiện ảnh kèm dòng "Nhấn giữ ảnh để lưu".

Triển khai:
- Code để trên GitHub, trang chạy bằng GitHub Pages. Trang tĩnh, không có server.
- Gói GitHub miễn phí yêu cầu repo công khai để dùng Pages.
- Hạn: trước 24/12/2026.

Không làm trong bản này: link tặng có sẵn tên, lời chúc tự viết, ảnh kỷ niệm trong hộp quà.

Còn thiếu:
- Link repo GitHub (chủ dự án chưa gửi).
- Nội dung câu chúc và bài nhạc nền (chọn ở bước thiết kế).

## 7. Cần kiểm chứng khi làm bản thử

- Độ mượt khi chạy cùng lúc nhận diện tay, mặt và hệ hạt, nhất là trên điện thoại.
- Độ tin cậy của cử chỉ ghép tim. Cử chỉ này không có sẵn trong MediaPipe, phải tự viết.
- Người tuyết trong quả cầu phải nhìn rõ: vỏ cầu thưa và trong ở giữa, sáng ở viền. Người tuyết dùng hạt dày và sáng hơn.
- Camera và lưu ảnh khi mở link trong Zalo, Messenger, TikTok, trên cả iPhone và Android. Phải thử trên máy thật.
- Thời gian tải phần nhận diện trên mạng 4G.

## 8. Kết quả bản thử camera (17/12/2026)

Bản thử gồm cảnh 1 đến 6, chưa có video mở đầu và cây tên. Đã thử bằng ảnh mẫu của Google. Chủ dự án thử và báo **chạy tốt** (chưa ghi lại số đo và kết quả từng cử chỉ). **Chưa thử trên điện thoại thật.**

| Việc | Kết quả |
|---|---|
| Chữ V, ngón trỏ, xòe tay, ngón cái | Nhận đúng từ ảnh thật |
| Ghép tim, bắn tim một tay | Mới thử bằng dữ liệu giả lập, chưa có ảnh thật |
| Vương miện | Bám và nghiêng theo đầu |
| Dữ liệu phải tải | Khoảng 15 MB, tải ngầm |

Kỹ thuật:
- Khóa MediaPipe ở bản **0.10.35**. Từ bản 1.0, thư viện gửi số liệu sử dụng về Google và yêu cầu xin phép người xem.
- Nhận diện chạy ở luồng phụ bằng card đồ họa, nhanh gấp đôi CPU trên máy đã thử.

Hai cách làm sau đã nêu với chủ dự án trước khi chủ dự án chọn "Ghép luôn", trang hoàn chỉnh dùng theo:
- Cảnh cần hai tay (xòe tay, ngón cái) vẫn nhận **một tay** nếu giữ khoảng 1 giây, vì người xem thường cầm điện thoại bằng một tay.
- Hình hạt nằm dưới cằm và thu nhỏ khi có bàn tay hướng dẫn, để không che mặt. Màn hình ngang thì hướng dẫn bên trái, hình bên phải.

## 9. Trang hoàn chỉnh, bản đầu (17/12/2026)

Thư mục `trang-web/`, trang tĩnh, không cần bước build. Chạy đủ cảnh 0 đến 8.

- Sửa lời chúc và nhạc ở `trang-web/noi-dung.js`. Lời chúc đang **tạm** là "Giáng sinh an lành nhé!", nhạc đang để trống nên chưa hiện nút tắt nhạc.
- Mở trang với `?thongso` để xem tốc độ và kết quả cử chỉ. Chạm vào bảng để sao chép.
- Camera tự tắt khi trời Hồng tuyết che kín hình. "Chơi lại" quay về ô nhập tên, không phát lại video.
- Máy không chạy được phần hạt 3D thì đi thẳng tới cây mang tên.

Đã chạy thử trên máy tính, camera giả lập bằng ảnh mẫu: trọn mạch có camera và không camera, bị chặn camera, không có camera, mất card đồ họa giữa chừng, chế độ giảm chuyển động, lưu ảnh 1080x1920, sao chép link, chơi lại. Các cỡ màn hình: 360x640, 390x844, 844x390, 1280x720.

Chưa thử: người thật trên trang này, điện thoại thật, Zalo, Messenger, TikTok, bảng chia sẻ của máy, cử chỉ trái tim với tay thật, độ mượt.

**Đã chốt:** đưa bản `trang-web/` lên GitHub. Bản ở thư mục gốc (`index.html`, `src/`, `public/`, `package.json`) không dùng để đưa lên mạng, vẫn giữ nguyên trong máy.
