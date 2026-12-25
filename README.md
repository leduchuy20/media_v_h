# Trình phát video cho trình duyệt Android

Phủ một bộ điều khiển riêng lên video của trang web: tua bằng cử chỉ, tốc độ 0,25x đến 4x, phụ đề `.srt`/`.vtt` (hiện được hai dòng cùng lúc, ví dụ Anh và Việt), lặp đoạn A-B, lặp và nhảy theo câu phụ đề, đổi chất lượng, xem băng thông, hẹn giờ tắt, khoá màn hình. Phát ngay trên trang, không tách link video.

## Cài
- **Edge, Vivaldi:** cài Tampermonkey, rồi mở [trinh-phat.user.js](https://raw.githubusercontent.com/leduchuy20/media_v_h/main/trinh-phat.user.js) và bấm Cài đặt. Bản mới tự cập nhật.
- **Samsung Internet, Chrome:** tạo dấu trang với địa chỉ là nội dung `bookmarklet.txt`.
- **File trong máy:** mở `phat-file.html`. Muốn hai dòng phụ đề thì đặt tên `phim.en.srt` và `phim.vi.srt` rồi chọn cả hai.

## Dữ liệu
Chỗ đang xem, tốc độ và lựa chọn video chỉ lưu trong bộ nhớ trình duyệt của chính trang đó. Script không gửi dữ liệu đi đâu; khi video đứng lâu, nó chỉ hỏi thử `favicon.ico` của chính trang đang xem để biết mạng còn thông không.

## Phát triển
Sửa trong `_src/`, dựng bằng `python _tools/dung.py`, tạo video thử bằng `python tests/tao-video.py <thư mục video>`, test bằng `node tests/test.mjs <thư mục video> <thư mục node_modules>`. Mỗi lần phát hành phải tăng `PHIEN_BAN` trong `_src/loi.js`.
