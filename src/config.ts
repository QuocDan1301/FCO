// Chế độ thử BP / FC vô hạn (true = mua, mở gói, nâng cấp, chơi sự kiện không trừ tiền). Người dùng tắt ngày 2026-10-29.
// Không thay đổi số dư đã lưu, tỷ lệ ngẫu nhiên hoặc việc tiêu hao thẻ nguyên liệu.
export const UNLIMITED_COINS = false;

// Phiên bản mở thẻ không phát âm thanh, kể cả với thiết lập đã lưu trước đó.
export const AUDIO_ENABLED = false;
// Nhãn độ tuổi + khuyến cáo sức khoẻ ở góc trang chủ (người dùng gửi ảnh mẫu 2026-11-23, đang để "00+").
// Đổi AGE_RATING thành độ tuổi thật theo giấy phép của game (vd. '18'); để '' thì ẩn nhãn.
export const AGE_RATING = '00';

// Nạp FC bằng chuyển khoản (nút "+" cạnh ô FC trên thanh trên cùng): 4.000 VND = 1.000 FC (đổi từ 2.000 ngày 2026-11-07).
// TOPUP_QR: ảnh mã QR ngân hàng đặt trong public/ (vd. '/assets/topup-qr.png'); để trống thì khung nạp báo chưa có mã QR.
// TOPUP_ZALO: link Zalo của admin (vd. 'https://zalo.me/0912345678') để người chơi gửi bill; để trống thì chữ "đây" không bấm được.
// Game không tự cộng FC: admin kiểm tra bill rồi cộng FC cho tài khoản ở Cài đặt → Quản trị FC (máy chủ, src/AdminPanel.tsx).
// Đổi tỉ giá: sửa số dưới đây và thêm một dòng vào bảng fco_topup_rates trên máy chủ, để doanh thu cũ vẫn tính theo giá cũ.
export const TOPUP_VND_PER_1000_FC = 5000;
export const TOPUP_QR = '/assets/topup-qr.webp';
// Mã VietQR tĩnh đọc từ ảnh TOPUP_QR (MB Bank, tài khoản nhận tiền). Trang nạp dựng QR động từ mã này: tự điền số tiền + mã đơn (src/vietqr-payload.ts).
// Đổi tài khoản nhận tiền: thay ảnh TOPUP_QR (đổi tên file) và chuỗi dưới bằng nội dung QR mới; để trống thì trang nạp dùng ảnh tĩnh.
export const TOPUP_VIETQR = '00020101021138570010A000000727012700069704220113VQRQACYWB41880208QRIBFTTA53037045802VN62150107NPS686908006304B8BF';
export const TOPUP_ZALO = 'https://zalo.me/0336856477';
export const TOPUP_MIN_FC = 1_000; // nạp tối thiểu (FC)

// Nhóm Zalo cộng đồng: nút Zalo trên thanh dưới (thay nút Hướng dẫn từ 2026-11-11; Hướng dẫn vẫn mở từ Cài đặt).
export const ZALO_GROUP = 'https://zalo.me/g/euqnnlh3fqnkvsrzernm';

// Sự kiện Nâng Cấp Siêu Sao (EventPage, src/event.ts, fco_event_play trên máy chủ): tạm ẩn từ 2026-11-07 để chạy sự kiện Bi Lắc.
// Bật lại = đặt true rồi build; code, dữ liệu người chơi và hàm máy chủ vẫn giữ nguyên.
export const EVENT_NCSS_ENABLED = false;
// Sự kiện Bi Lắc (src/BilacPage.tsx, supabase/migrations/202611070005_fco_bilac.sql): nút "Sự kiện" trên thanh dưới.
// Tạm ẩn từ 2026-11-13 để chuẩn bị sự kiện Vòng Quanh Thế Giới. Bật lại = đặt true rồi build; điểm, quà mốc, dữ liệu người chơi
// và hàm máy chủ vẫn giữ nguyên.
// 2026-12-11 MỞ LẠI thay Đường chuyền siêu sao (người dùng: "Ẩn sự kiện đường chuyền siêu sao, thay bằng sự kiện bi lắc đã có sẵn"):
// cần chạy 202612110002_fco_bilac_reopen.sql (trả quyền fco_bilac_play). Nằm trong bảng chọn của nút "Sự kiện" + băng chuyền trang chủ.
// 2026-12-18 ẨN lại (người dùng: "ẩn sự kiện bi lắc rồi khởi tạo sự kiện tuyển chọn siêu sao"); máy chủ thu quyền fco_bilac_play:
// 202612180004_fco_bilac_hide.sql. Mở lại = đặt true + chạy lại 202612110002_fco_bilac_reopen.sql.
export const EVENT_BILAC_ENABLED = false;
// Sự kiện Vòng Quanh Thế Giới (src/VqtgPage.tsx, supabase/migrations/202611130004_fco_vqtg.sql): nút "Sự kiện" trên thanh dưới,
// thay chỗ Bi Lắc từ 2026-11-13. Cần chạy migration trước khi build bật cờ này.
// 2026-11-21 ẨN để chuẩn bị sự kiện tuần mới; máy chủ cũng khoá chơi / nhận quà (202611210001_fco_vqtg_hide.sql).
// Mở lại: đặt true + chạy câu "Mở lại" ghi trong migration đó.
export const EVENT_VQTG_ENABLED = false;

// Sự kiện Cờ tỷ phú (src/CtpPage.tsx, 2026-11-22 đang dựng): false = người chơi chưa thấy; admin vẫn có nút xem trước ở thanh dưới.
// Cờ tỷ phú: mở cho người chơi từ 2026-11-22 (máy chủ mở riêng: update public.fco_ctp_state set open = true where id = 1).
// 2026-12-03: CHỈ ẨN ở bản chạy thử (npm run dev) để dựng sự kiện Đường chuyền siêu sao; bản build cho người chơi vẫn bật.
// Khi thay sự kiện thật: đặt false + đóng máy chủ (update public.fco_ctp_state set open = false where id = 1).
// 2026-12-04: TẮT cho người chơi để thay bằng Đường chuyền siêu sao (người dùng: "cập nhật rồi người chơi vẫn thấy sự kiện cũ"); máy chủ đóng riêng (câu trên).
export const EVENT_CTP_ENABLED = false;
// Sự kiện Đường chuyền siêu sao (src/DcssPage.tsx): MỞ cho người chơi từ 2026-12-04 (thay Cờ tỷ phú trên nút "Sự kiện" ở thanh dưới).
// Máy chủ mở riêng: update public.fco_dcss_state set open = true where id = 1; (đóng thì chỉ admin có mã 2 lớp chơi được, điểm không lên BXH).
// EVENT_DCSS_PREVIEW: nút xem trước ở bản chạy thử (npm run dev) — không còn tác dụng khi EVENT_DCSS_ENABLED = true.
// 2026-12-11 ẨN (thay bằng Bi Lắc), kể cả nút xem trước ở bản chạy thử. Máy chủ đã khoá chơi sau 23h59 10/12 (202612100026).
export const EVENT_DCSS_ENABLED = false;
export const EVENT_DCSS_PREVIEW = false;
// Sự kiện G.O.A.T (src/GoatPage.tsx, 2026-12-09 ĐANG DỰNG): chạy SONG SONG với Đường chuyền siêu sao (nút "G.O.A.T" riêng ở thanh dưới, không thay nút "Sự kiện").
// false = người chơi chưa thấy; bản chạy thử (npm run dev) vẫn có nút xem trước (EVENT_GOAT_PREVIEW).
// Người dùng 2026-12-10 "sao vẫn chưa hiện sự kiện" → mở cho người chơi (máy chủ: update public.fco_goat_state set open = true where id = 1).
// 2026-12-27 ẨN (người dùng), kể cả nút xem trước ở bản chạy thử; máy chủ: 202612270006_fco_goat_hide.sql. Mở lại: đặt true + câu trên.
export const EVENT_GOAT_ENABLED = false;
export const EVENT_GOAT_PREVIEW = false;
// Sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-10; src/MyCardPage.tsx, migration 202612100021_fco_mycard.sql): banner trên băng chuyền trang chủ + menu Sự kiện.
export const EVENT_MYCARD_ENABLED = true;
// Sự kiện Tuyển chọn siêu sao (src/TcssPage.tsx, 2026-12-18 ĐANG DỰNG — mới có 4 ảnh nền public/assets/tcss/bg-1..4.webp): thay Bi Lắc trên nút "Sự kiện".
// false = người chơi chưa thấy; bản chạy thử (npm run dev) có nút xem trước (EVENT_TCSS_PREVIEW).
// MỞ LẠI 2026-12-19 (202612190004_fco_tcss_reopen.sql), hết hạn 0h 24/12. 2026-12-24 ẨN, kể cả nút xem trước ở bản chạy thử, để chuẩn bị sự kiện
// "Thăng cấp đỉnh cao"; máy chủ: 202612240011_fco_tcss_end.sql (thu quyền chơi + chốt đua top).
export const EVENT_TCSS_ENABLED = false;
export const EVENT_TCSS_PREVIEW = false;
// Sự kiện Thăng cấp đỉnh cao (src/TcdcPage.tsx, máy chủ 202612240012_fco_tcdc.sql): MỞ 2026-12-24; máy chủ tự khoá lượt chơi 0h 03/01/2027. false = người chơi không thấy.
export const EVENT_TCDC_ENABLED = true;
export const EVENT_TCDC_PREVIEW = !!import.meta.env?.DEV;
// Đấu trí chỉ số (BXH 2 đợt mỗi tuần, quà như GLXH). false: chỉ bản chạy thử (npm run dev) thấy trò chơi. Đổi true khi mở cho người chơi, sau khi máy chủ đã chạy 202701020005 và admin đã Đồng bộ dữ liệu.
export const STAT_DUEL_ENABLED = false;

// Sổ sưu tầm (src/AlbumPage.tsx, supabase/migrations/202612270011_fco_album.sql, người dùng 2026-12-27): mở pack 10 lá bài, đủ trang nhận quà, đổi bài.
// MỞ 2026-12-30: máy chủ mở bằng 202612300014_fco_album_open.sql (chạy trước khi đưa bản này lên). false = người chơi không thấy, npm run dev dùng dữ liệu mẫu.
export const ALBUM_ENABLED: boolean = true;
export const ALBUM_PREVIEW = !!import.meta.env?.DEV;
