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
