# Luma cho iPhone

Luma là tập lệnh tiếng Việt cho [Scriptable](https://apps.apple.com/vn/app/scriptable/id1405459188). Anh có thể tìm video công khai trên YouTube, mở trình phát trong ứng dụng, lưu video và xem gợi ý dựa trên hoạt động trong Luma.

## Cài một lần

1. Cài Scriptable và mở ứng dụng một lần.
2. Dùng Safari tải [Luma.scriptable](https://github.com/DatPham06/Luma/releases/latest/download/Luma.scriptable) từ [GitHub Releases](https://github.com/DatPham06/Luma/releases/latest).
3. Mở **Tệp → Tải về → Luma.scriptable** và thêm vào Scriptable. Nếu đang dùng bản 1.1 hoặc cũ hơn, chọn thay thế Luma khi được hỏi. Nếu Scriptable tạo thêm bản thứ hai, hãy chạy bản mới rồi giữ tên Luma cho phím tắt.
4. Chạm **Luma → Bộ lọc bật** để xem phiên bản và trạng thái cập nhật. Thư viện cục bộ trên cùng thiết bị vẫn dùng tệp `Luma-library-v1.json`.

Nếu đã có `Luma.js` trong iCloud Drive → Scriptable, có thể thay đúng tệp đó bằng [Luma.js](https://github.com/DatPham06/Luma/releases/latest/download/Luma.js). Hãy sao lưu trước nếu đã tự sửa mã.

## Tự cập nhật từ bản 1.2.0

- Mỗi lần mở, Luma chạy bản đang có và kiểm tra gói mới từ GitHub Releases. Bản tải về chỉ được lưu sau khi xác minh chữ ký Ed25519 và số phiên bản. Mở lại Luma để áp dụng. Có thể chọn **Bộ lọc bật → Kiểm tra cập nhật** bất cứ lúc nào khi đang ở trang chính.
- Khi mất mạng, bản cài sẵn hoặc bản đã xác minh vẫn khởi động. Xem và tìm video cần Internet. Nếu bản tải về bị hỏng hoặc lỗi khi khởi tạo, Luma thử bản dự phòng. Sau khi cập nhật, chọn **Dùng bản dự phòng** rồi mở lại để bỏ qua bản đang sử dụng.
- Các thay đổi của chính trình khởi động hoặc khóa xác minh cần nhập lại gói cài đặt. Chỉ cài bản đầu tiên từ nguồn anh tin cậy. Mã cập nhật đã ký chạy với các quyền Scriptable cấp cho Luma.

## Đề xuất và Tiếp tục xem từ 1.4.0

- Tại **Trang chủ → Tất cả**, mục **Tiếp tục xem** hiển thị tối đa 12 video đang xem dở. Chạm ảnh để mở lại ở mốc đã lưu hoặc chọn **⋮ → Xem từ đầu**. Video dài cần phát ít nhất 5 giây. Với video ngắn, xem ít nhất 15% và đến mốc 3 giây là đủ. Video đã hết hoặc chỉ còn vài giây sẽ rời mục này.
- Dùng **Xong** để đóng trình phát và lưu tiến độ. Thoát cưỡng bức Scriptable có thể làm mất tiến độ của lần xem vừa rồi. Những lượt mở từ phiên bản cũ vẫn có trong lịch sử, nhưng không có số liệu xem để khôi phục.
- Luma ước tính số giây phát và tỷ lệ nội dung đã xem, loại khoảng tua, tạm dừng và những đoạn bộ lọc nhận diện là quảng cáo. Xem lại một đoạn tăng thời gian xem, phần nội dung trùng chỉ tính một lần vào tỷ lệ. Video bị đóng trước 5 giây và dưới 15% nội dung làm giảm điểm của kênh và chủ đề.
- Trên trang Tất cả, Luma ưu tiên kênh thường xem và chủ đề yêu thích. Khi có đủ kết quả, mỗi nhóm 10 video gồm 7 từ nguồn yêu thích, 2 từ chủ đề liên quan và 1 từ nguồn khám phá. Khi dữ liệu ít, nguồn bị lỗi hoặc hết kết quả, Luma dùng những video khác còn có sẵn. Tỷ lệ này không áp dụng cho tìm kiếm, mục Tiếp tục xem và các tab chủ đề.
- Chạm **⋮ → Không quan tâm** để ẩn một video, hoặc **Không đề xuất kênh này** để ẩn kênh. Khi thiếu mã kênh, Luma so khớp theo tên nên có thể ẩn cả kênh trùng tên. Vào **Bộ lọc bật → Quản lý đề xuất** để bỏ ẩn. Vẫn có thể tìm kiếm và xem các mục đã ẩn trong lịch sử hoặc thư viện.
- **Tắt lưu lịch sử** sẽ ngừng ghi tiến độ, ẩn mục Tiếp tục xem và tắt cá nhân hóa theo lịch sử. **Xóa lịch sử** cũng xóa tiến độ. Hai tùy chọn này giữ nguyên các mục anh chủ động ẩn và video đã lưu.

## Nghe nền thử nghiệm từ 1.3.0

1. Trong Luma 1.2.0, mở **Bộ lọc bật → Kiểm tra cập nhật**. Khi thấy thông báo đã tải, đóng Luma rồi chạy lại tập lệnh.
2. Kiểm tra số phiên bản và bật **Bộ lọc bật → Nghe nền**. Công tắc mặc định tắt và được lưu trên máy.
3. Mở video, chạm Phát và bật tiếng. Chuyển sang ứng dụng khác hoặc khóa màn hình khi video đang phát. Giữ cửa sổ phát mở. Chạm **Xong** sẽ dừng video.
4. Nếu video dừng, thử nút **Phát** trên màn hình khóa hoặc trong Trung tâm điều khiển nếu iOS hiển thị. Luma tôn trọng thao tác tạm dừng và không tự bật lại tiếng.

Chế độ này yêu cầu WebView dùng Audio Session loại playback và đăng ký lệnh Phát, Tạm dừng qua Media Session khi có hỗ trợ. Scriptable, iOS hoặc YouTube có thể dừng video hoặc không hiện điều khiển. Video vẫn dùng dữ liệu mạng như khi xem. Khi đóng trình phát, vào **Bộ lọc bật** để xem trạng thái vừa ghi nhận. Thời gian phát tăng trong nền chưa xác nhận loa phát ra tiếng. Trạng thái này chỉ tồn tại trong phiên.

## Quyền riêng tư và giới hạn

Lịch sử và video đã lưu nằm trên thiết bị. Luma gửi từ khóa tìm kiếm, tên kênh hoặc chủ đề để lấy đề xuất và yêu cầu tải ảnh, video đến YouTube. GitHub nhận yêu cầu kiểm tra cập nhật. Luma không yêu cầu đăng nhập Google hay GitHub. Có thể tắt hoặc xóa lịch sử qua **Bộ lọc bật**.

Luma là dự án độc lập. Bộ lọc có thể bỏ sót quảng cáo hoặc che nhầm nội dung. Đề xuất của Luma không đồng bộ với tài khoản YouTube. Khi YouTube thay đổi giao diện hoặc yêu cầu xác minh, một số chức năng có thể ngừng hoạt động. Bản thử nghiệm cần được kiểm chứng thêm trên iPhone thật.

## Build và phát hành

Dùng Node.js 22 trở lên ở thư mục gốc.

```sh
node build.cjs
node test.cjs
```

Mã giao diện, tìm kiếm, trình phát và cầu nối nằm trong `src`. Tệp `src/loader.js` chứa trình khởi động. Build tạo `dist/Luma.scriptable`, `dist/Luma.js` và `dist/Luma-update.json`. Bộ kiểm thử dùng môi trường Scriptable mô phỏng. Thư viện xác minh [TweetNaCl.js 1.0.3](https://github.com/dchest/tweetnacl-js) và giấy phép nằm trong `vendor`.

Khi phát hành, tăng `version.txt` theo dạng X.Y.Z và ký cục bộ bằng `node build.cjs --sign` với khóa riêng Ed25519 PKCS#8 DER dạng Base64 qua stdin. Chạy kiểm thử, commit mã và chữ ký `release.sig`, sau đó đẩy tag `vX.Y.Z`. GitHub Actions kiểm tra tag, chữ ký và các bài thử trước khi tạo Release. Khóa riêng không được đưa vào repo, log hay workflow.
