# Widget Studio

Hình nền động và widget cho desktop Linux và Windows, chỉnh trực tiếp trên giao diện.

![Trình chỉnh sửa](docs/screenshot.jpg)

## Cài trên Windows

Dành cho Windows 10/11 64-bit. Tải `widget-studio-setup-<phiên bản>.exe` ở mục Releases rồi chạy. Bộ cài chưa có chữ ký số nên SmartScreen sẽ cảnh báo: chọn **More info → Run anyway**.

- Hình nền nằm sau icon desktop, widget nằm trên icon và dưới mọi cửa sổ khác.
- Cài thêm [ffmpeg](https://ffmpeg.org) vào PATH thì app tự tạo bản video nhẹ vừa màn hình. Không có thì phát thẳng file gốc, tốn VRAM hơn.
- Tự đóng gói trên máy Windows: `npm ci`, rồi `npm run dist:win`. Workflow `Windows` trên GitHub Actions đóng gói và chạy thử trên desktop thật.

## Có gì

- **15 loại hình nền:** gradient, ảnh, trình chiếu thư mục, video, trang web/HTML, ảnh bìa bài đang phát, phổ âm thanh, cực quang, sóng lụa, tinh vân, synthwave, hạt kết nối, bay giữa sao, tuyết/mưa/hoa anh đào/đom đóm, mưa ma trận. Ngoài ra có thể giữ hình nền hiện tại và chỉ dùng widget.
- **Hậu kỳ:** độ sáng, tương phản, bão hòa, xoay màu, làm nhòe, tối viền, trôi theo chuột, phủ mưa/tuyết/hoa anh đào/đom đóm lên bất kỳ hình nền nào.
- **11 widget, 34 mẫu có sẵn:** trình phát nhạc, đồng hồ, ngày tháng, thứ, chữ/trích dẫn, visualizer, thời tiết, việc cần làm, hệ thống, lịch, ảnh. Kéo thả để đặt vị trí; đổi font, màu, cỡ, góc xoay, nền kính.
- **Bố cục và bộ màu:** thay toàn bộ widget hoặc đổi màu tất cả bằng một lần bấm, hình nền giữ nguyên.
- **Preset:** 12 bộ có sẵn, tự lưu thêm, xuất và nhập bằng tệp JSON.
- **Tiết kiệm tài nguyên:** giới hạn FPS, giảm độ phân giải hiệu ứng, tự dừng hình nền khi có cửa sổ toàn màn hình hoặc khi dùng pin. Video nặng được tạo một bản sao nhẹ (vừa màn hình, 900p hoặc 720p; cần `ffmpeg`), tệp gốc giữ nguyên.

## Yêu cầu trên Linux

Phiên X11 (đã thử trên Ubuntu, GNOME 46), Node.js 22 trở lên và:

```bash
sudo apt install playerctl pulseaudio-utils x11-utils python3 ffmpeg
```

## Chạy trên Linux

```bash
npm install
npm start
```

Trên Ubuntu 24.04 trở lên, lần đầu cần chạy thêm `npm run setup:sandbox`. Lệnh này dùng `sudo` để cấp quyền cho sandbox của Electron.

Đóng cửa sổ chỉnh sửa thì hình nền vẫn chạy. Mở lại hoặc thoát từ biểu tượng trên thanh hệ thống. Cấu hình nằm ở `~/.config/widget-studio/config.json`.

`npm test` chạy kiểm thử, `npm run dist` đóng gói `.deb`.

## Bộ wallpaper

40 video và preset đi kèm được sao lưu trong release `wallpapers` của repo (cần quyền xem repo). Khôi phục trên máy mới, khi app đang tắt:

```bash
gh auth login
npm run wallpapers
```

Video thuộc bản quyền của các tác giả, chỉ để dùng cá nhân. Giữ repo ở chế độ private; nếu muốn công khai, hãy xóa release này trước.

## Kết nối mạng

App chỉ ra mạng khi bạn dùng thứ cần mạng: widget thời tiết gửi tên thành phố bạn nhập tới [Open-Meteo](https://open-meteo.com), hình nền web tải trang bạn chọn, và ảnh bìa tải từ địa chỉ trình phát nhạc cung cấp.

## Giới hạn

- Trên Linux chưa hỗ trợ Wayland.
- Trên Linux, icon desktop chỉ được giữ phía trên hình nền với GNOME (extension Desktop Icons NG).
- Nhiều màn hình dùng chung một hình nền; widget chỉ hiện ở màn hình chính.
- Một số trang web chặn nhúng nên không dùng làm hình nền được.
- Không đọc được hình nền tải từ Wallpaper Engine.

## Cấu trúc

- `src/shared/schema.js`: khai báo mọi hình nền, widget và tùy chọn. Giao diện chỉnh sửa tự sinh từ đây.
- `src/stage/`: phần vẽ, dùng chung cho desktop và khung xem trước.
- `src/studio/`: trình chỉnh sửa.
- `src/main/`: cửa sổ, nhạc, âm thanh, thông số hệ thống, lưu cấu hình.
