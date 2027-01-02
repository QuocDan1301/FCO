# Danh sách migration (614 file)

Thứ tự chạy là từ trên xuống dưới. Chỉ chạy các file máy chủ còn thiếu, không chạy lại từ đầu.

## 30/10/2026 (2 file)

- [202610300001_fco_accounts.sql](migrations/202610300001_fco_accounts.sql): Email/password accounts are managed by Supabase Auth, never by the game client
- [202610300002_delete_own_account.sql](migrations/202610300002_delete_own_account.sql): This function never accepts another user's UUID. Deletion requires a fresh

## 07/11/2026 (8 file)

- [202611070001_fco_wallet.sql](migrations/202611070001_fco_wallet.sql): FC do máy chủ giữ (chống gian lận mức 2). Trình duyệt không ghi được số FC: mọi thay đổi đi qua các hàm
- [202611070002_fco_save_audit.sql](migrations/202611070002_fco_save_audit.sql): Theo dõi bất thường (phát hiện, không chặn): mỗi lần đồng bộ bản lưu, máy chủ so bản mới với bản cũ
- [202611070003_fco_stats.sql](migrations/202611070003_fco_stats.sql): Thống kê người chơi cho admin: số tài khoản, đang online, giờ chơi, FC nạp
- [202611070004_fco_checkin.sql](migrations/202611070004_fco_checkin.sql): Điểm danh 7 ngày (cùng nút Nhận của Quà mỗi ngày, vẫn +1.000 FC như cũ)
- [202611070005_fco_bilac.sql](migrations/202611070005_fco_bilac.sql): Sự kiện Bi Lắc: mỗi lượt đá 3 quả bóng vào 5 ô (CLB, FC, Special, BP, Thẻ). 3 quả cùng ô → hàng "x3" của ô đó,
- [202611070006_fco_bilac_prizes.sql](migrations/202611070006_fco_bilac_prizes.sql): Quà Bi Lắc chính thức theo file quaracbilac.xlsx của người dùng (2026-11-07), thay quà tạm của 202611070005
- [202611070007_fco_bilac_milestones.sql](migrations/202611070007_fco_bilac_milestones.sql): Quà mốc Bi Lắc chính thức theo file quamocbilac.xlsx của người dùng (2026-11-07), thay quà mốc tạm của 202611070005
- [202611070008_fco_checkin_fc.sql](migrations/202611070008_fco_checkin_fc.sql): Điểm danh 7 ngày đổi quà (2026-11-07): cả 7 ngày đều là FC, máy chủ cộng hết (sổ cái lý do 'checkin')

## 08/11/2026 (12 file)

- [202611080001_fco_ranks.sql](migrations/202611080001_fco_ranks.sql): Bảng xếp hạng HLV (2026-11-08): mục "BXH" trên thanh menu dưới, hai bảng top 10
- [202611080002_fco_checkin_v3.sql](migrations/202611080002_fco_checkin_v3.sql): Điểm danh 7 ngày đổi quà (2026-11-08)
- [202611080003_fco_bilac_weights.sql](migrations/202611080003_fco_bilac_weights.sql): Bi Lắc: tỉ lệ quà theo giá trị (2026-11-08). Trước đây mỗi món trong một hàng có xác suất bằng nhau
- [202611080004_fco_bilac_harder.sql](migrations/202611080004_fco_bilac_harder.sql): Bi Lắc: quà giá trị cao khó trúng hơn nữa (2026-11-08, sau 202611080003)
- [202611080005_fco_bilac_less_fc.sql](migrations/202611080005_fco_bilac_less_fc.sql): Bi Lắc: giảm tỉ lệ trúng quà FC (2026-11-08, sau 202611080004). Danh sách quà không đổi, chỉ đổi tỉ lệ
- [202611080006_fco_bilac_rare_fc.sql](migrations/202611080006_fco_bilac_rare_fc.sql): Bi Lắc: giảm tiếp FC (2026-11-08, sau 202611080005). Danh sách quà không đổi, chỉ đổi tỉ lệ bóng
- [202611080007_fco_bilac_jackpot_chance.sql](migrations/202611080007_fco_bilac_jackpot_chance.sql): Bi Lắc: người chơi cạnh tranh Giải Đặc Biệt với bot (2026-11-08, sau 202611080006)
- [202611080008_fco_admin_accounts.sql](migrations/202611080008_fco_admin_accounts.sql): Quản lý tài khoản cho admin (2026-11-08): mục "Tài khoản" trong Quản trị FC
- [202611080009_fco_my_fc_stats.sql](migrations/202611080009_fco_my_fc_stats.sql): Thống kê FC cho người chơi (2026-11-08): khung Nạp FC hiện "Đã nạp" và "Đã dùng" của chính tài khoản đang đăng nhập
- [202611080010_fco_admin_account_reset.sql](migrations/202611080010_fco_admin_account_reset.sql): Reset tài khoản cho admin (2026-11-08): nút "Reset tài khoản" ở Quản trị FC → Tài khoản. Đưa người chơi về như mới, không xoá tài khoản
- [202611080011_fco_maintenance.sql](migrations/202611080011_fco_maintenance.sql): Chế độ bảo trì (2026-11-08): nút ở Quản trị FC → Bảo trì
- [202611080012_fco_account_pause.sql](migrations/202611080012_fco_account_pause.sql): Tạm dừng tài khoản hàng loạt (2026-11-08): Quản trị FC → Tài khoản. Cần chạy sau 202611080008 và 202611080011

## 09/11/2026 (15 file)

- [202611090001_fco_topup_rates.sql](migrations/202611090001_fco_topup_rates.sql): Doanh thu nạp FC theo tỉ giá tại thời điểm nạp (2026-11-09): đổi tỉ giá không làm đổi số tiền của các lần nạp cũ
- [202611090002_fco_admin_gifts.sql](migrations/202611090002_fco_admin_gifts.sql): Admin tặng quà cho người chơi (2026-11-09): Quản trị FC → Tài khoản → Quản lý → Tặng quà. Quà là FC hoặc gói cầu thủ
- [202611090003_fco_server_now.sql](migrations/202611090003_fco_server_now.sql): Giờ máy chủ cho kỳ giá cầu thủ (đổi mỗi 5 giờ, src/market.ts), để đổi giờ trên máy không làm đổi giá
- [202611090004_fco_membership.sql](migrations/202611090004_fco_membership.sql): Gói thành viên theo tuần (2026-11-09): SVIP Class 500 FC giảm 30% thuế bán, Premium 700 FC giảm 50%
- [202611090005_fco_membership_prices.sql](migrations/202611090005_fco_membership_prices.sql): Tăng giá gói thành viên (2026-11-09): SVIP Class 1.000 FC, Premium 1.500 FC. Hạn đã mua giữ nguyên. Chạy sau 202611090004
- [202611090006_fco_daily_500.sql](migrations/202611090006_fco_daily_500.sql): Giảm quà mỗi ngày (2026-11-09): +500 FC thay cho +1.000 FC, phải khớp DAILY_FC trong src/game.ts
- [202611090007_fco_bilac_rarer_jackpot.sql](migrations/202611090007_fco_bilac_rarer_jackpot.sql): Bi Lắc: giảm tỉ lệ người chơi trúng Giải Đặc Biệt và Giải Phụ (2026-11-09, sau 202611080007)
- [202611090008_fco_public_full_name.sql](migrations/202611090008_fco_public_full_name.sql): Hiện đầy đủ tên HLV (2026-11-09): bỏ che tên bằng '***' trên BXH HLV và bảng tin trúng Giải Đặc Biệt / Giải Phụ
- [202611090009_fco_jackpot_mini_first.sql](migrations/202611090009_fco_jackpot_mini_first.sql): Quỹ jackpot (Bi Lắc): mỗi vòng quỹ luôn có người trúng Giải Phụ, và Giải Phụ nổ trước Giải Đặc Biệt (2026-11-09, sau 202611090007)
- [202611090010_fco_admin_fc_gift.sql](migrations/202611090010_fco_admin_fc_gift.sql): Tách FC tặng khỏi FC nạp trong trang quản trị (2026-11-09). Trước đây mọi lần cộng FC ở "Cộng / trừ FC" và "Nạp FC" đều ghi lý do 'admin'
- [202611090011_fco_jackpot_more_bots.sql](migrations/202611090011_fco_jackpot_more_bots.sql): Quỹ jackpot: tăng số bot săn quỹ từ 40 lên 140 (2026-11-09, sau 202611090009)
- [202611090012_fco_jackpot_15k.sql](migrations/202611090012_fco_jackpot_15k.sql): Quỹ jackpot: nâng mức quỹ dễ nổ từ 10.000 lên 15.000 FC (2026-11-09, sau 202611090011). Cả cơ chế dời lên 5.000 FC
- [202611090013_fco_jackpot_13k.sql](migrations/202611090013_fco_jackpot_13k.sql): Quỹ jackpot: mức quỹ dễ nổ 13.000 FC (2026-11-09, thay 202611090012 — 15.000 FC; chạy file này thì không cần chạy 0012)
- [202611090014_fco_accounts_activity_filter.sql](migrations/202611090014_fco_accounts_activity_filter.sql): Quản trị → Tài khoản: thêm bộ lọc Đang hoạt động / Không hoạt động (2026-11-09, sau 202611090001)
- [202611090015_fco_topup_reset.sql](migrations/202611090015_fco_topup_reset.sql): Reset toàn bộ số tiền nạp về 0 (2026-11-09, người dùng yêu cầu)

## 10/11/2026 (13 file)

- [202611100001_fco_topup_reset_2.sql](migrations/202611100001_fco_topup_reset_2.sql): Reset lần 2 toàn bộ số tiền nạp về 0 (2026-11-10, người dùng yêu cầu). Cùng cách với 202611090015_fco_topup_reset.sql
- [202611100002_fco_bilac_left_rarer.sql](migrations/202611100002_fco_bilac_left_rarer.sql): Bi Lắc: giảm tỉ lệ trúng gói ngon trong bảng quà (2026-11-10, sau 202611090013). Danh sách quà và tỉ lệ bóng không đổi
- [202611100003_fco_bilac_claimed_fix.sql](migrations/202611100003_fco_bilac_claimed_fix.sql): Bi Lắc: sửa lỗi mốc đã nhận vẫn hiện "Bấm để nhận" (2026-11-10, sau 202611070007)
- [202611100004_fco_bilac_fewer_packs.sql](migrations/202611100004_fco_bilac_fewer_packs.sql): Bi Lắc: giảm tiếp tỉ lệ nhận gói ngon trong bảng quà (2026-11-10, sau 202611100002). Danh sách quà và tỉ lệ bóng không đổi
- [202611100005_fco_bilac_fewer_x3.sql](migrations/202611100005_fco_bilac_fewer_x3.sql): Bi Lắc: giảm tỉ lệ nhận 5 điểm (hàng x3 trừ Special) (2026-11-10, sau 202611100004). Danh sách quà, trọng số và bóng không đổi
- [202611100006_fco_bilac_fewer_x3_2.sql](migrations/202611100006_fco_bilac_fewer_x3_2.sql): Bi Lắc: giảm thêm một chút tỉ lệ nhận 5 điểm (2026-11-10, sau 202611100005). Danh sách quà, trọng số và bóng không đổi
- [202611100007_fco_bilac_high_x3_rarer.sql](migrations/202611100007_fco_bilac_high_x3_rarer.sql): Bi Lắc: giảm tỉ lệ nhận 5 điểm ở hàng cao (2026-11-10, sau 202611100006). Danh sách quà, trọng số và bóng không đổi
- [202611100008_fco_bilac_club3_rarer.sql](migrations/202611100008_fco_bilac_club3_rarer.sql): Bi Lắc: giảm tỉ lệ CLB x3 (2026-11-10, sau 202611100007). Danh sách quà, trọng số và bóng không đổi
- [202611100009_fco_bilac_card3_up.sql](migrations/202611100009_fco_bilac_card3_up.sql): Bi Lắc: tăng nhẹ tỉ lệ Thẻ x3 (2026-11-10, sau 202611100008). Danh sách quà, trọng số và bóng không đổi
- [202611100010_fco_admin_accounts_delete.sql](migrations/202611100010_fco_admin_accounts_delete.sql): Xoá tài khoản hàng loạt (2026-11-10): Quản trị FC → Tài khoản, chọn nhiều tài khoản → Xoá. Chạy sau 202611090014
- [202611100011_fco_accounts_column_sort.sql](migrations/202611100011_fco_accounts_column_sort.sql): Quản trị → Tài khoản: bấm tiêu đề cột để sắp xếp (2026-11-10, sau 202611090014)
- [202611100012_fco_bilac_jackpot_easier.sql](migrations/202611100012_fco_bilac_jackpot_easier.sql): Bi Lắc: tăng nhẹ cơ hội người chơi săn Giải Đặc Biệt (2026-11-10, sau 202611100009). Bóng, quà, giá lượt và bot không đổi
- [202611100013_fco_inventory_server.sql](migrations/202611100013_fco_inventory_server.sql): Kho thẻ do máy chủ giữ (2026-11-10, chống gian lận đập thẻ / mở gói / BP). Chạy sau 202611100012

## 11/11/2026 (16 file)

- [202611110001_fco_inventory_sync_fix.sql](migrations/202611110001_fco_inventory_sync_fix.sql): Sửa đồng bộ kho thẻ (2026-11-11, sau 202611100013): Supabase bật safeupdate cho lệnh gọi qua API, chặn DELETE không có WHERE
- [202611110002_fco_profile_lock.sql](migrations/202611110002_fco_profile_lock.sql): Thông tin HLV chỉ lưu một lần (2026-11-11, sau 202611110001): giới tính / sinh nhật đã có trên máy chủ thì giữ nguyên,
- [202611110003_fco_account_tier.sql](migrations/202611110003_fco_account_tier.sql): Loại tài khoản (2026-11-11): Classic / Premium do admin đặt cho từng người chơi (Quản trị FC → Tài khoản → Quản lý) để nhận ưu đãi riêng
- [202611110004_fco_name_effect.sql](migrations/202611110004_fco_name_effect.sql): Hiệu ứng avatar + tên cho tài khoản Premium (2026-11-11, sau 202611110003). Người chơi Premium tự chọn ở Thông tin HLV
- [202611110005_fco_penalty.sql](migrations/202611110005_fco_penalty.sql): Mini game Sút phạt đền (2026-11-11, sau 202611110004): src/PenaltyPage.tsx, mục "Sút phạt" trên thanh dưới
- [202611110006_fco_penalty_kinds.sql](migrations/202611110006_fco_penalty_kinds.sql): Sút phạt đền: thêm kiểu sút (2026-11-11, sau 202611110005). Kiểu sút khớp src/penalty.ts (SHOT_KINDS, saveChance, missChance)
- [202611110007_fco_star_point.sql](migrations/202611110007_fco_star_point.sql): Star Point (STP) và 4 gói Star Point (2026-11-11, sau 202611110006)
- [202611110008_fco_stp_24hr.sql](migrations/202611110008_fco_stp_24hr.sql): Mùa 24HR (24 HEROES) đã có trong game (2026-11-11, sau 202611110007): thêm gói "JNM, 24HR, DC, JVA 101+ (+9~+10)" (stp-u-jnm)
- [202611110009_fco_stp_ca.sql](migrations/202611110009_fco_stp_ca.sql): Mùa CA (AMBASSADOR CHELSEA FC, tier chelsea) đã có trong game (2026-11-11, sau 202611110008): thêm gói "CA 102+ (+11)" (stp-u-ca)
- [202611110010_fco_stp_26hr.sql](migrations/202611110010_fco_stp_26hr.sql): Mùa 26HR (26 HEROES, tier hr26) đã có trong game (2026-11-11, sau 202611110009): thêm gói "WG, 26HR 119+ (+5)" (stp-u-wg26)
- [202611110011_fco_stp_ld.sql](migrations/202611110011_fco_stp_ld.sql): Mùa LD (LAST DANCE, tier ld) đã có trong game (2026-11-11, sau 202611110010): thêm 2 gói còn chờ mùa LD theo đúng vị trí danh sách người dùng gửi
- [202611110012_fco_stp_missions.sql](migrations/202611110012_fco_stp_missions.sql): Nhiệm vụ Star Point hằng ngày (2026-11-11, sau 202611110011). Mỗi nhiệm vụ nhận thưởng 1 lần mỗi ngày (giờ Việt Nam, fco_today),
- [202611110013_fco_premium_tax.sql](migrations/202611110013_fco_premium_tax.sql): Tài khoản Premium (2026-11-11, sau 202611110012)
- [202611110014_fco_anti_clone.sql](migrations/202611110014_fco_anti_clone.sql): Hạn chế tài khoản clone (2026-11-11, sau 202611110013)
- [202611110015_fco_admin_reset_password.sql](migrations/202611110015_fco_admin_reset_password.sql): Admin đặt lại mật khẩu người chơi (2026-11-11, sau 202611110014). Không xem được mật khẩu cũ: Supabase chỉ lưu mã băm bcrypt
- [202611110016_fco_gmail_accounts.sql](migrations/202611110016_fco_gmail_accounts.sql): Đăng ký bằng Gmail + mã xác nhận, tự đặt lại mật khẩu (2026-11-11, sau 202611110015)

## 12/11/2026 (13 file)

- [202611120001_fco_stp_daily_limit.sql](migrations/202611120001_fco_stp_daily_limit.sql): Gói Star Point: mỗi gói mua được 1 lần mỗi ngày (2026-11-12, sau 202611110016). Ngày theo giờ Việt Nam (fco_today), làm mới lúc 00:00
- [202611120002_fco_ranked.sql](migrations/202611120002_fco_ranked.sql): Xếp hạng giả lập (2026-11-12, sau 202611120001). Người chơi bấm Tìm trận: máy chủ ghép đối thủ (đội hình người chơi thật có điểm gần,
- [202611120003_fco_ranked_balance.sql](migrations/202611120003_fco_ranked_balance.sql): Cân bằng xếp hạng giả lập (2026-11-12, sau 202611120002): chênh lệch OVR đội ảnh hưởng nhẹ hơn (mỗi 25 OVR ≈ ×e số bàn kỳ vọng, trước là 10)
- [202611120004_fco_club_logo.sql](migrations/202611120004_fco_club_logo.sql): Logo CLB do người chơi tự chọn (2026-11-12, sau 202611120003): dùng làm ảnh đại diện HLV (avatar, Thông tin HLV, BXH HLV)
- [202611120005_fco_ranked_finish.sql](migrations/202611120005_fco_ranked_finish.sql): GLXH: trận chạy theo thời gian thật, không tua / không dừng (2026-11-12, sau 202611120004)
- [202611120006_fco_ranked_wage_cap.sql](migrations/202611120006_fco_ranked_wage_cap.sql): GLXH: đội hình vượt mức lương 310 không được đá (2026-11-12, sau 202611120005)
- [202611120007_fco_ranked_effect.sql](migrations/202611120007_fco_ranked_effect.sql): GLXH: trận gửi kèm hiệu ứng Premium (viền avatar) của hai đội để sân vẽ viền quanh cầu thủ (2026-11-12, sau 202611120006)
- [202611120008_fco_live_feed.sql](migrations/202611120008_fco_live_feed.sql): Dòng LIVE trang chủ (2026-11-12, sau 202611120007): tin chúc mừng chung cho mọi người chơi
- [202611120009_fco_live_feed_effect.sql](migrations/202611120009_fco_live_feed_effect.sql): Dòng LIVE (2026-11-12, sau 202611120008): mỗi tin kèm tên + hiệu ứng tên Premium hiện tại của HLV
- [202611120011_fco_luxury.sql](migrations/202611120011_fco_luxury.sql): Hạng Luxury (2026-11-12, sau 202611120010)
- [202611120012_fco_view_lineup.sql](migrations/202611120012_fco_view_lineup.sql): Xem đội hình người chơi khác (2026-11-12, sau 202611120011)
- [202611120013_fco_penalty_keeper.sql](migrations/202611120013_fco_penalty_keeper.sql): Penalty: làm thủ môn (2026-11-12, sau 202611120012). Người chơi chọn vai cầu thủ sút hoặc thủ môn, đổi được sau mỗi lượt sút
- [202611120014_fco_save_noop.sql](migrations/202611120014_fco_save_noop.sql): Giảm ghi đĩa (Supabase báo sắp hết Disk IO Budget, 2026-11-12, sau 202611120013): fco_commit_save chiếm ~90% WAL vì game gửi lại

## 13/11/2026 (19 file)

- [202611130001_fco_ranked_stats.sql](migrations/202611130001_fco_ranked_stats.sql): GLXH: chỉ số cầu thủ ảnh hưởng kết quả + diễn biến
- [202611130002_fco_admin_bulk_gift.sql](migrations/202611130002_fco_admin_bulk_gift.sql): Admin tặng quà hàng loạt (2026-11-13, sau 202611130001): Quản trị → Tài khoản, chọn nhiều tài khoản (hoặc mọi tài khoản khớp
- [202611130003_fco_admin_deduct.sql](migrations/202611130003_fco_admin_deduct.sql): Admin trừ FC (2026-11-13, sau 202611130002): Quản trị → Tài khoản → Quản lý → "Trừ FC", hoặc chọn nhiều tài khoản → "Trừ FC"
- [202611130004_fco_vqtg.sql](migrations/202611130004_fco_vqtg.sql): Sự kiện Vòng Quanh Thế Giới (VQTG), thay chỗ Bi Lắc (EVENT_BILAC_ENABLED = false)
- [202611130005_fco_vqtg_prizes.sql](migrations/202611130005_fco_vqtg_prizes.sql): Quà 13 ô quà của Vòng Quanh Thế Giới theo Tài liệu/quaracvqtg.xlsx (2026-11-13), thay quà TẠM lấy từ Bi Lắc ở 202611130004
- [202611130006_fco_vqtg_milestones.sql](migrations/202611130006_fco_vqtg_milestones.sql): Shop Đổi Vé của Vòng Quanh Thế Giới (quà mốc theo Tài liệu/quamocvqtg.xlsx, 2026-11-13)
- [202611130007_fco_vqtg_top.sql](migrations/202611130007_fco_vqtg_top.sql): "Đua top nhận quà hot" của Vòng Quanh Thế Giới (2026-11-13): bảng xếp hạng số vé (fco_wallets.vqtg_tickets), hiện top 5 kèm quà từng hạng
- [202611130008_fco_vqtg_roll_tickets.sql](migrations/202611130008_fco_vqtg_roll_tickets.sql): Vòng Quanh Thế Giới: số vé mỗi lượt theo số lắc thay cho 1 vé / lượt (2026-11-13, người dùng: giữ nguyên số vé các mốc, 1 vòng
- [202611130009_fco_reset_vqtg.sql](migrations/202611130009_fco_reset_vqtg.sql): Reset tài khoản (admin) xoá luôn tiến trình sự kiện Vòng Quanh Thế Giới (2026-11-13, người dùng: "reset acc thì reset luôn điểm sự kiện")
- [202611130010_fco_vqtg_no_mini.sql](migrations/202611130010_fco_vqtg_no_mini.sql): Vòng Quanh Thế Giới (2026-11-13, người dùng): "mini jackpot là số BP ở ô số 10 chứ không phải 1/10 jackpot"
- [202611130011_fco_vqtg_mini_from_jp.sql](migrations/202611130011_fco_vqtg_mini_from_jp.sql): Vòng Quanh Thế Giới (2026-11-13, người dùng): Mini Jackpot (BP ô 10) tăng theo Jackpot FC — cứ 1.000 FC Jackpot thì Mini Jackpot 5B BP
- [202611130012_fco_vqtg_mini_other.sql](migrations/202611130012_fco_vqtg_mini_other.sql): Vòng Quanh Thế Giới (2026-11-13, người dùng): "người trúng JP và người trúng mini JP là 2 người khác nhau"
- [202611130013_fco_vqtg_mini_sync.sql](migrations/202611130013_fco_vqtg_mini_sync.sql): Vòng Quanh Thế Giới (2026-11-13): luôn có tin người trúng Mini Jackpot dưới người trúng Jackpot. Mỗi lần Jackpot FC nổ — người chơi
- [202611130014_fco_vqtg_skip_jp_tile.sql](migrations/202611130014_fco_vqtg_skip_jp_tile.sql): Vòng Quanh Thế Giới (2026-11-13, người dùng): quỹ Jackpot chưa đạt 10.000 FC thì quân không được đứng ở ô 14 Giải Đặc Biệt
- [202611130015_fco_vqtg_fix_null_bp.sql](migrations/202611130015_fco_vqtg_fix_null_bp.sql): Sửa lỗi "Mini · Bạn · 0 BP" (2026-11-13): máy chủ thiếu hằng số bpPerJackpotFc (fco_vqtg_rules của 202611130011 chưa chạy hoặc bị
- [202611130016_fco_trade_lock.sql](migrations/202611130016_fco_trade_lock.sql): Khóa giao dịch mùa EL và TSUBASA (2026-11-13, người dùng): thẻ các mùa này không mua / bán được ở TTCN (fco_inv_buy / fco_inv_sell báo
- [202611130017_fco_lag_fix.sql](migrations/202611130017_fco_lag_fix.sql): Sửa lag toàn game (2026-11-14): các lệnh người chơi gọi định kỳ để XEM số liệu đang khóa dòng dùng chung, xếp hàng sau các lượt quay
- [202611130018_fco_vqtg_free_pick.sql](migrations/202611130018_fco_vqtg_free_pick.sql): Vòng Quanh Thế Giới (2026-11-14, người dùng): dùng Chỉ định không tốn FC. Lượt có p_pick: không trừ FC (price = 0, không ghi sổ FC,
- [202611130019_fco_vqtg_skip_mini_tile.sql](migrations/202611130019_fco_vqtg_skip_mini_tile.sql): Vòng Quanh Thế Giới (2026-11-14, người dùng): quỹ Jackpot chưa đạt 10.000 FC thì quân cũng không được đứng ở ô 10 Mini Jackpot

## 14/11/2026 (20 file)

- [202611140001_fco_ledger_reason_index.sql](migrations/202611140001_fco_ledger_reason_index.sql): Giảm tải CPU (2026-11-14): fco_vqtg_paid (gọi trong fco_wallet_json — mỗi lần tải ví / chơi / nhận quà) tìm dòng sổ FC theo người + lý do
- [202611140002_fco_bot_names_lower.sql](migrations/202611140002_fco_bot_names_lower.sql): Tên bot luôn chữ thường (2026-11-14, người dùng): bỏ kiểu viết hoa 3 chữ đầu (vd. "KHAphuc598" → "khaphuc598")
- [202611140003_fco_commit_save_nolock.sql](migrations/202611140003_fco_commit_save_nolock.sql): Giảm Disk IO (2026-11-14): fco_commit_save chiếm ~1,2 GB ghi log (72.868 lần, pg_stat_statements). Game nay gom thay đổi 6 giây mới gửi
- [202611140004_fco_player_views.sql](migrations/202611140004_fco_player_views.sql): Tâm điểm TTCN ô 3 "Được xem nhiều nhất" (2026-11-14): đếm lượt mở Thông tin cầu thủ của mọi người chơi theo ngày
- [202611140005_fco_plus8_board.sql](migrations/202611140005_fco_plus8_board.sql): BXH HLV "Đập +8 nhiều nhất" (2026-11-14, người dùng): đếm số cầu thủ KHÁC NHAU mà HLV đập thành công lên +8, mỗi mùa tính tối đa
- [202611140006_fco_pack_fixed_levels.sql](migrations/202611140006_fco_pack_fixed_levels.sql): Quà Top 1–5 sự kiện "Đập 8 liền tay" (2026-11-14, người dùng): gói MULTI EL · CU · UT · CC N+ (+8), riêng thẻ EL luôn +1
- [202611140007_fco_vqtg_stand_only_win.sql](migrations/202611140007_fco_vqtg_stand_only_win.sql): Vòng Quanh Thế Giới (2026-11-14, người dùng: "lỗi người chơi không trúng jp hoặc mini jp mà vẫn đứng trong ô jp hoặc mini jp")
- [202611140008_fco_vqtg_claim_many.sql](migrations/202611140008_fco_vqtg_claim_many.sql): Shop Đổi Vé VQTG (2026-11-14, người dùng: "chọn gói mốc nhanh khi người chơi có từ 3 lượt chọn quà trở lên")
- [202611140009_fco_security_fixes.sql](migrations/202611140009_fco_security_fixes.sql): Vá bảo mật (2026-11-14, người dùng: "kiểm tra toàn bộ game và xem có lỗ hổng bảo mật hay người chơi có thể cheat không"). Chạy lại được
- [202611140010_fco_cheat_guard.sql](migrations/202611140010_fco_cheat_guard.sql): Chống hack / cheat (2026-11-14, người dùng: "Update mạnh cơ chế chống hack cheat, cập nhật trang quản trị và đưa ra 1 nút riêng")
- [202611140011_fco_plus8_backfill.sql](migrations/202611140011_fco_plus8_backfill.sql): Bù BXH "Đập 8 liền tay" (2026-11-14): kho máy chủ chưa bắt buộc + dữ liệu lệch nên game người chơi đập thẻ ngay trên trình duyệt,
- [202611140012_fco_plus8_history.sql](migrations/202611140012_fco_plus8_history.sql): Lịch sử "Đập 8 liền tay" (2026-11-14, người dùng: "Thêm cả lịch sử đập +8 cầu thủ nào của hlv"): bấm HLV trên BXH (hoặc ô Thành tích
- [202611140013_fco_plus8_auto.sql](migrations/202611140013_fco_plus8_auto.sql): BXH "Đập 8 liền tay" tự bù (2026-11-14, người dùng: "bxh thiếu người chơi đập lên 8 từ 9h30 rồi"): khi kho thẻ CHƯA bắt buộc, game người
- [202611140014_fco_catalog_service_sync.sql](migrations/202611140014_fco_catalog_service_sync.sql): Tự đồng bộ dữ liệu kho thẻ khi deploy (2026-11-14, người dùng hỏi "có cách nào máy chủ tự động đồng bộ không" → "oke")
- [202611140015_fco_squad_value_refresh.sql](migrations/202611140015_fco_squad_value_refresh.sql): Sửa báo nhầm "Khai khống giá trị đội hình" (2026-11-14, người dùng: "tại sao vẫn còn lỗi khai khống đội hình")
- [202611140016_fco_ranked_server_ovr.sql](migrations/202611140016_fco_ranked_server_ovr.sql): GLXH (2026-11-14, người dùng "chỉnh 1 và 2")
- [202611140017_fco_rank_rounds.sql](migrations/202611140017_fco_rank_rounds.sql): Vòng đua BXH GLXH + BXH Penalty (2026-11-14, người dùng): hộp quà Top 1 / 2 / 3 = 4.000 / 3.000 / 2.000 FC, đếm ngược tới 23:59 ngày
- [202611140018_fco_plus8_rounds.sql](migrations/202611140018_fco_plus8_rounds.sql): BXH "Đập 8 liền tay" theo vòng (2026-11-14, người dùng: "Làm tương tự cho tôi với bxh đập 8"): cùng lịch vòng với BXH GLXH / Penalty
- [202611140019_fco_vqtg_jackpot_x3.sql](migrations/202611140019_fco_vqtg_jackpot_x3.sql): Vòng Quanh Thế Giới (2026-11-14, người dùng: "tăng tỉ lệ trúng jp của người chơi lên" → chọn "Gấp 3")
- [202611140020_fco_vqtg_restore.sql](migrations/202611140020_fco_vqtg_restore.sql): Khôi phục Vòng Quanh Thế Giới (2026-11-14): máy chủ chạy lại nhầm migration cũ 202611130008_fco_vqtg_roll_tickets.sql nên quay về bản cũ

## 15/11/2026 (7 file)

- [202611150001_fco_vqtg_jackpot_fair.sql](migrations/202611150001_fco_vqtg_jackpot_fair.sql): Vòng Quanh Thế Giới: chặn spam trúng Jackpot (2026-11-15). Chạy SAU 202611140020_fco_vqtg_restore.sql. Chạy lại được
- [202611150002_fco_vqtg_race_settle.sql](migrations/202611150002_fco_vqtg_race_settle.sql): Đua top Vòng Quanh Thế Giới: máy chủ tự chốt bảng và trao quà (2026-11-15). Chạy SAU 202611150001_fco_vqtg_jackpot_fair.sql. Chạy lại được
- [202611150003_fco_vqtg_jackpot_rate.sql](migrations/202611150003_fco_vqtg_jackpot_rate.sql): Vòng Quanh Thế Giới: giảm tỷ lệ Giải Đặc Biệt (2026-11-15). Chạy SAU 202611150002_fco_vqtg_race_settle.sql. Chạy lại được
- [202611150004_fco_vqtg_jackpot_twice.sql](migrations/202611150004_fco_vqtg_jackpot_twice.sql): Vòng Quanh Thế Giới (2026-11-15): Chạy SAU 202611150003_fco_vqtg_jackpot_rate.sql. Chạy lại được
- [202611150005_fco_vqtg_top_rewards.sql](migrations/202611150005_fco_vqtg_top_rewards.sql): Quà Đua top Vòng Quanh Thế Giới
- [202611150006_fco_grind_missions.sql](migrations/202611150006_fco_grind_missions.sql): Nhiệm vụ cày chay (2026-11-15, sau 202611150005_fco_vqtg_top_rewards.sql). Chạy lại được
- [202611150007_fco_ranked_slower.sql](migrations/202611150007_fco_ranked_slower.sql): GLXH chậm lại (2026-11-15): trận diễn 90 phút trong ~3,5 phút thật (trước ~2,5 phút) và nhịp chậm hơn (cầu thủ chạy, bóng lăn chậm ~22 %)

## 16/11/2026 (7 file)

- [202611160001_fco_deliver_pending_gifts.sql](migrations/202611160001_fco_deliver_pending_gifts.sql): Giao quà đang kẹt trong hàng chờ (2026-11-16). Chạy lại được (chỉ lấy quà chưa nhận)
- [202611160002_fco_admin_confirm_email.sql](migrations/202611160002_fco_admin_confirm_email.sql): Xác nhận Gmail thủ công (2026-11-16): một số người chơi đăng ký xong không nhận / không tìm thấy mail mã 6 số (máy chủ vẫn gửi
- [202611160003_fco_public_minifaces.sql](migrations/202611160003_fco_public_minifaces.sql): Miniface người chơi chọn hiện cho người khác (2026-11-16): xem đội hình HLV khác (BXH) và đối thủ GLXH thấy ảnh mặt cầu thủ
- [202611160004_fco_rename.sql](migrations/202611160004_fco_rename.sql): Đổi tên HLV (2026-11-16, người dùng chọn): lần đầu miễn phí, các lần sau 100 FC; mỗi 7 ngày đổi tối đa 1 lần; không trùng tên người khác
- [202611160005_fco_signup_unique_name.sql](migrations/202611160005_fco_signup_unique_name.sql): Chặn trùng tên HLV lúc đăng ký (2026-11-16, người dùng yêu cầu; cùng luật với đổi tên 202611160004)
- [202611160006_fco_gold_extra.sql](migrations/202611160006_fco_gold_extra.sql): CSA vàng thêm (2026-11-16, người dùng chọn): thẻ +11 trở lên chọn thêm 1 CSA vàng (ô "11"); mùa ICON TM / INFINITE PRIME / PRIME / EL thêm
- [202611160007_fco_grind_rewards_plus11.sql](migrations/202611160007_fco_grind_rewards_plus11.sql): Quà nhiệm vụ cày chay mới (2026-11-16, người dùng: "gói bất kì nhưng đều +11, nhiệm vụ tuần +12, đừng để lỗ hổng kinh tế")

## 17/11/2026 (17 file)

- [202611170001_fco_vqtg_race_extend.sql](migrations/202611170001_fco_vqtg_race_extend.sql): Lùi giờ kết thúc Đua top Vòng Quanh Thế Giới sang hết ngày 20/11/2026 (0h 21/11 giờ Việt Nam) — người dùng 2026-11-17
- [202611170002_fco_player_market.sql](migrations/202611170002_fco_player_market.sql): Chợ giữa người chơi (2026-11-17, người dùng): người chơi mua / bán thẻ với nhau qua lệnh đặt bán và đặt mua
- [202611170003_fco_market_system_seller.sql](migrations/202611170003_fco_market_system_seller.sql): Hệ thống là người bán thẻ +1 KHÔNG GIỚI HẠN ngay trên chợ (2026-11-17, người dùng: "không giới hạn, hiển thị ngay trên thị trường")
- [202611170004_fco_market_group3_supply.sql](migrations/202611170004_fco_market_group3_supply.sql): Hệ thống treo bán hàng phôi (2026-11-17, người dùng): cầu thủ NHÓM GIÁ 3 được hệ thống treo bán ở MỌI cấp, mỗi phút một lượng mới
- [202611170005_fco_trade_lock_restore.sql](migrations/202611170005_fco_trade_lock_restore.sql): Bù phần khoá giao dịch của 202611130016_fco_trade_lock.sql (2026-11-17): máy chủ chưa có hàm fco_trade_locked nên chợ người chơi
- [202611170006_fco_market_supply_group1.sql](migrations/202611170006_fco_market_supply_group1.sql): Hàng phôi là NHÓM GIÁ 1 (2026-11-17, người dùng sửa: "hàng phôi là nhóm 1"). 202611170004 lỡ cho hệ thống treo bán nhóm 3 — nhóm đắt nhất
- [202611170007_fco_market_supply_more.sql](migrations/202611170007_fco_market_supply_more.sql): Tăng lượt hệ thống bán hàng phôi (nhóm 1) (2026-11-17, người dùng): +1 mỗi phút 400–500 thẻ (cũ 100–150), cấp càng cao càng ít
- [202611170008_fco_market_bulk_buy.sql](migrations/202611170008_fco_market_bulk_buy.sql): Mua hàng loạt mọi cấp +1 → +13 qua chợ (2026-11-17, người dùng: màn đập thẻ › Mua hàng loạt chạy cả +1 đến +13)
- [202611170009_fco_market_quotes.sql](migrations/202611170009_fco_market_quotes.sql): Giá chợ cho cả danh sách thẻ trong một lần gọi (2026-11-17, người dùng: "Bán hàng loạt cũng hiển thị giá thật từ chợ")
- [202611170010_fco_market_unlock_el_tsubasa.sql](migrations/202611170010_fco_market_unlock_el_tsubasa.sql): Mở giao dịch mùa EL (id 4085–4176) và TSUBASA (4177–4194) (2026-11-17, người dùng: "Mở giao dịch các cầu thủ mùa EL và TSUBASA
- [202611170011_fco_market_claim_manual.sql](migrations/202611170011_fco_market_claim_manual.sql): Nhận hàng chợ bằng tay (2026-11-17, người dùng): mua / bán thành công thì CHƯA vào kho — thẻ mua được và BP bán được nằm chờ ở
- [202611170012_fco_market_sell_choice.sql](migrations/202611170012_fco_market_sell_choice.sql): Hai cách bán (2026-11-17, người dùng: "Thêm lựa chọn bán cho người chơi hoặc bán cho hệ thống, bán cho hệ thống thì nhận liền,
- [202611170013_fco_system_sale_fee.sql](migrations/202611170013_fco_system_sale_fee.sql): Bán cho hệ thống chịu thuế gốc 50% (2026-11-17, người dùng: "Khi bán cho hệ thống sẽ chịu phí 50% khi chưa áp dụng thẻ giảm thuế")
- [202611170014_fco_market_buy_no_expiry.sql](migrations/202611170014_fco_market_buy_no_expiry.sql): Lệnh đặt mua không hết hạn (2026-11-17, người dùng: "đặt mua không hết hạn"): lệnh mua treo tới khi khớp hoặc người chơi tự huỷ
- [202611170015_fco_market_direct_group2.sql](migrations/202611170015_fco_market_direct_group2.sql): (1) Mua ở màn đập thẻ vào thẳng kho (2026-11-17, người dùng: "Mua cầu thủ trong giao diện đập thì vào trực tiếp kho")
- [202611170016_fco_daily_device_current.sql](migrations/202611170016_fco_daily_device_current.sql): Sửa: người chơi đăng nhập trên điện thoại rồi sang máy tính thì không nhận được quà ngày (2026-11-17, người dùng báo)
- [202611170017_fco_market_band_clamp.sql](migrations/202611170017_fco_market_band_clamp.sql): Vá lỗ hổng chợ (2026-11-17, soát bảo mật): lệnh đặt mua không hết hạn (202611170014) nên có thể nằm ở giá cũ. Giá tham chiếu giảm

## 18/11/2026 (20 file)

- [202611180001_fco_vqtg_milestones_plus1.sql](migrations/202611180001_fco_vqtg_milestones_plus1.sql): Mốc 1.250 → 1.900 vé Shop Đổi Vé VQTG: mọi gói +1 cấp thẻ (2026-11-18, người dùng: "tất cả các gói mốc từ 1250 vé đến 1900 vé đều tăng lên 1 mức thẻ…
- [202611180002_fco_market_supply_group3.sql](migrations/202611180002_fco_market_supply_group3.sql): Hệ thống treo bán cả nhóm 3 từ +2 → +13 (2026-11-18, người dùng: "Các cầu thủ nhóm 3 thì cũng sẽ bán như các cầu thủ nhóm 2 nhưng ít hơn 2/3,
- [202611180003_fco_market_supply_double.sql](migrations/202611180003_fco_market_supply_double.sql): Tăng gấp đôi lượng hệ thống treo bán nhóm 1 và nhóm 2 (2026-11-18, người dùng: "tăng số lượng bán ở nhóm 1 và nhóm 2 lên gấp đôi")
- [202611180004_fco_market_takeover_3min.sql](migrations/202611180004_fco_market_takeover_3min.sql): Bỏ "Bán cho hệ thống", treo bán quá 3 phút thì hệ thống tự mua (2026-11-18, người dùng: "bỏ cơ chế nút bán cho hệ thống, khi người chơi
- [202611180005_fco_topup_race.sql](migrations/202611180005_fco_topup_race.sql): Top Đặc Huấn (2026-11-18, người dùng: "làm 1 mục top đặc huấn cho những ai đã nạp trong này hôm nay để nhận quà đặc huấn ở cuối sự kiện vqtg")
- [202611180006_fco_topup_race_points.sql](migrations/202611180006_fco_topup_race_points.sql): Top Đặc Huấn hiển thị ĐIỂM ĐẶC HUẤN thay cho FC nạp (2026-11-18, người dùng: "chuyển đổi điểm đặc huấn fc sang điểm, 1 fc = 1.5 điểm")
- [202611180007_fco_topup_race_rewards.sql](migrations/202611180007_fco_topup_race_rewards.sql): Quà Top Đặc Huấn theo hạng, theo Dachuan.xlsx của người dùng (2026-11-18). Thay bảng quà cũ (bản đầu lấy nhầm bảng 24TOTS cũ trên trang Garena)
- [202611180008_fco_season_ch.sql](migrations/202611180008_fco_season_ch.sql): Mùa CH (CONTINENTAL HEROES, mã FC Online 845): 151 thẻ id 4195–4345 (src/chPlayers.ts, scripts/import-ch.py)
- [202611180009_fco_topup_race_all_time.sql](migrations/202611180009_fco_topup_race_all_time.sql): Top Đặc Huấn tính TOÀN BỘ FC đã nạp từ trước tới giờ
- [202611180010_fco_market_sell_instant.sql](migrations/202611180010_fco_market_sell_instant.sql): Bán cầu thủ là xong ngay, không treo
- [202611180011_fco_market_sell_500.sql](migrations/202611180011_fco_market_sell_500.sql): Bán tối đa 500 cầu thủ một lần
- [202611180012_fco_vqtg_bp_plus20.sql](migrations/202611180012_fco_vqtg_bp_plus20.sql): Vòng Quanh Thế Giới: BP tươi nhận khi chơi +20%
- [202611180013_fco_admin_topup_bp.sql](migrations/202611180013_fco_admin_topup_bp.sql): Admin nạp BP cho người chơi theo tiền VND
- [202611180014_fco_ranked_wage_330.sql](migrations/202611180014_fco_ranked_wage_330.sql): Mức lương đội hình 310 → 330
- [202611180015_fco_topup_race_bp.sql](migrations/202611180015_fco_topup_race_bp.sql): Top Đặc Huấn tính cả BP admin nạp
- [202611180016_fco_ranked_wage_350.sql](migrations/202611180016_fco_ranked_wage_350.sql): Mức lương đội hình 330 → 350
- [202611180017_fco_admin_gift_bp.sql](migrations/202611180017_fco_admin_gift_bp.sql): Admin tặng BP
- [202611180018_fco_upgrade_boost.sql](migrations/202611180018_fco_upgrade_boost.sql): Hệ số tỷ lệ đập thẻ riêng cho từng tài khoản
- [202611180019_fco_topup_race_bp_1500.sql](migrations/202611180019_fco_topup_race_bp_1500.sql): Top Đặc Huấn: BP admin nạp tính 1.000đ = 1.500 điểm
- [202611180020_fco_market_take_batch.sql](migrations/202611180020_fco_market_take_batch.sql): Sửa lỗi "Nhận tất cả" ở Lịch sử chuyển nhượng báo "Không kết nối được máy chủ"

## 19/11/2026 (1 file)

- [202611190001_fco_admin_accounts_name.sql](migrations/202611190001_fco_admin_accounts_name.sql): Quản trị FC → Tài khoản: hiện tên HLV kèm Gmail

## 20/11/2026 (9 file)

- [202611200001_fco_topup_race_min_points.sql](migrations/202611200001_fco_topup_race_min_points.sql): Top Đặc Huấn: phải đạt từ 30.000 điểm trở lên mới vào bảng xếp hạng
- [202611200002_fco_topup_orders.sql](migrations/202611200002_fco_topup_orders.sql): Trang nạp FC riêng: đơn nạp + admin duyệt một chạm + mốc khuyến mãi
- [202611200003_fco_topup_milestones.sql](migrations/202611200003_fco_topup_milestones.sql): KHÔNG CẦN CHẠY: đã thay bằng 202611200004_fco_topup_cumulative.sql (KM theo tổng nạp cộng dồn). Lỡ chạy rồi thì 0004 tự gỡ phần này
- [202611200004_fco_topup_cumulative.sql](migrations/202611200004_fco_topup_cumulative.sql): Khuyến mãi nạp tính theo TỔNG TIỀN NẠP CỘNG DỒN
- [202611200005_fco_topup_event.sql](migrations/202611200005_fco_topup_event.sql): Khuyến mãi nạp tích luỹ là SỰ KIỆN CÓ THỜI GIAN
- [202611200006_fco_topup_auto_award.sql](migrations/202611200006_fco_topup_auto_award.sql): Khuyến mãi nạp tích luỹ TỰ CỘNG
- [202611200007_fco_topup_claim_running.sql](migrations/202611200007_fco_topup_claim_running.sql): Sửa lỗi 2026-11-20: sự kiện nạp tích luỹ đã kết thúc (còn 3 ngày hạn) vẫn cho bấm Nhận KM — sau khi admin thu hồi KM cộng nhầm và xoá
- [202611200008_fco_topup_event_no_grace.sql](migrations/202611200008_fco_topup_event_no_grace.sql): Sự kiện nạp tích luỹ hết giờ là TẮT HẲN
- [202611200009_fco_block_file_clients.sql](migrations/202611200009_fco_block_file_clients.sql): Chặn bản game mở từ file tải về

## 21/11/2026 (1 file)

- [202611210001_fco_vqtg_hide.sql](migrations/202611210001_fco_vqtg_hide.sql): Ẩn sự kiện Vòng Quanh Thế Giới

## 22/11/2026 (19 file)

- [202611220001_fco_ctp.sql](migrations/202611220001_fco_ctp.sql): Sự kiện Cờ tỷ phú (2026-11-22) — CÁCH CHƠI CHÍNH theo luật Tỷ Phú 2.0 người dùng gửi. Chạy SAU 202611210001_fco_vqtg_hide.sql
- [202611220002_fco_ctp_milestones.sql](migrations/202611220002_fco_ctp_milestones.sql): Cờ tỷ phú · QUÀ MỐC TÍCH LŨY theo Tài liệu/quamocctp.xlsx (2026-11-22). Chạy SAU 202611220001_fco_ctp.sql. Chạy lại được
- [202611220003_fco_ctp_cards.sql](migrations/202611220003_fco_ctp_cards.sql): Cờ tỷ phú · THẺ CƠ HỘI / THẺ KHÍ VẬN (2026-11-22, theo mô tả người dùng gửi). Chạy SAU 202611220002_fco_ctp_milestones.sql. Chạy lại được
- [202611220004_fco_ctp_draft.sql](migrations/202611220004_fco_ctp_draft.sql): Cờ tỷ phú · TUYỂN CHỌN CẦU THỦ bằng Huy Hiệu Tuyển Chọn (quà mốc đặc biệt 12.600 điểm). Chạy SAU 202611220003_fco_ctp_cards.sql. Chạy lại được
- [202611220005_fco_ctp_race.sql](migrations/202611220005_fco_ctp_race.sql): Cờ tỷ phú · ĐUA TOP (2026-11-22, người dùng): xếp theo ĐIỂM TÍCH LŨY kiếm được trong từng đợt, chia 2 đợt
- [202611220006_fco_ctp_milestones_plus1.sql](migrations/202611220006_fco_ctp_milestones_plus1.sql): Cờ tỷ phú (2026-11-22, người dùng: "Nâng tất cả các gói mốc trong sk cờ tỷ phú lên 1 mức thẻ"). Chạy SAU 202611220005_fco_ctp_race.sql
- [202611220007_fco_ctp_roll_points.sql](migrations/202611220007_fco_ctp_roll_points.sql): Cờ tỷ phú (2026-11-22, người dùng: "nên lên 1 vòng (1800 điểm) khoảng 12-13k fc"; chọn cách giảm điểm theo số lắc, giữ giá lượt và mốc 1.800)
- [202611220008_fco_ctp_rails_harder.sql](migrations/202611220008_fco_ctp_rails_harder.sql): Cờ tỷ phú (2026-11-22, người dùng: "giảm tỉ lệ trúng quà rất ngon"): cân lại tỷ lệ kệ quà (D:\FCOvv-tmp\tmp\ctp_calib2.py)
- [202611220009_fco_ctp_race_rewards.sql](migrations/202611220009_fco_ctp_race_rewards.sql): Cờ tỷ phú · QUÀ ĐUA TOP (2026-11-22, người dùng gửi), áp cho CẢ 2 đợt. Chạy SAU 202611220008_fco_ctp_rails_harder.sql. Chạy lại được
- [202611220010_fco_el_serial.sql](migrations/202611220010_fco_el_serial.sql): SỐ THỨ TỰ SỞ HỮU thẻ mùa EL (2026-11-22, người dùng): mỗi cầu thủ EL có dãy số riêng — thẻ Messi EL mở ra đầu tiên là #1, thẻ thứ hai #2…
- [202611220011_fco_ctp_jackpot_cells.sql](migrations/202611220011_fco_ctp_jackpot_cells.sql): Cờ tỷ phú (2026-11-22, người dùng: "không trúng thì ko đứng lên ô jp hay mini jp")
- [202611220012_fco_topup_no_double_bonus.sql](migrations/202611220012_fco_topup_no_double_bonus.sql): SỬA LỖI cộng KM nạp HAI LẦN cho cùng một mốc
- [202611220013_fco_topup_revoke_duplicates.sql](migrations/202611220013_fco_topup_revoke_duplicates.sql): THU HỒI KM nạp bị cộng trùng
- [202611220014_fco_topup_revoke_auto_batch.sql](migrations/202611220014_fco_topup_revoke_auto_batch.sql): THU HỒI CẢ LOẠT KM nạp "tự cộng" do chạy migration
- [202611220015_fco_topup_revoke_now.sql](migrations/202611220015_fco_topup_revoke_now.sql): THU HỒI NGAY loạt KM nạp "tự cộng" lúc 15:26 ngày 22/11/2026 (giờ VN) — người dùng 2026-11-22: "Vẫn chưa thu hồi"
- [202611220016_fco_ctp_lucky_rule.sql](migrations/202611220016_fco_ctp_lucky_rule.sql): Cờ tỷ phú · Ô LUCKY đúng luật gốc
- [202611220017_fco_sub_accounts.sql](migrations/202611220017_fco_sub_accounts.sql): Acc phụ cho sự kiện đập thẻ (2026-11-22, người dùng: "admin có thể tạo những acc phụ để làm sự kiện đập thẻ, mọi dữ liệu đều ko tính")
- [202611220018_fco_sub_market_buy.sql](migrations/202611220018_fco_sub_market_buy.sql): Acc phụ mua được cầu thủ (2026-11-22, người dùng: "acc phụ mua được cầu thủ"; sau 202611220017_fco_sub_accounts.sql)
- [202611220019_fco_sub_events.sql](migrations/202611220019_fco_sub_events.sql): Acc phụ chơi được sự kiện Cờ tỷ phú (2026-11-23, người dùng: "Thiết lập acc phụ có thể chơi sự kiện"; sau 202611220018_fco_sub_market_buy.sql)

## 23/11/2026 (2 file)

- [202611230001_fco_my_play_seconds.sql](migrations/202611230001_fco_my_play_seconds.sql): Giờ chơi của chính tài khoản (2026-11-23): ô cấp độ cạnh tên HLV trên thanh trên cùng hiện số giờ chơi
- [202611230002_fco_inventory_cap.sql](migrations/202611230002_fco_inventory_cap.sql): Giới hạn kho thẻ 200 (2026-11-23, người dùng: "Cầu thủ của tôi 15/200", chọn "giới hạn kho thật 200 thẻ")

## 24/11/2026 (14 file)

- [202611240001_fco_jackpot_daily_special.sql](migrations/202611240001_fco_jackpot_daily_special.sql): Quỹ Jackpot: Giải Đặc Biệt chỉ nổ tối đa 1 lần mỗi ngày (2026-11-24, sau 202611090013)
- [202611240002_fco_jackpot_player_daily.sql](migrations/202611240002_fco_jackpot_player_daily.sql): Người chơi trúng Giải Đặc Biệt tối đa 1 lần mỗi ngày (2026-11-24, người dùng: "giảm người chơi xuống 1 lần/ngày")
- [202611240003_fco_royal.sql](migrations/202611240003_fco_royal.sql): Hạng ROYAL độc quyền
- [202611240004_fco_rank_split_rounds.sql](migrations/202611240004_fco_rank_split_rounds.sql): BXH GLXH, Penalty, Đập 8 liền tay chia 2 đợt mỗi tuần
- [202611240005_fco_tier_auto_renew.sql](migrations/202611240005_fco_tier_auto_renew.sql): Đặc quyền Premium / Luxury TỰ GIA HẠN khi người chơi nạp đủ tiền trong kỳ
- [202611240006_fco_penalty_pvp.sql](migrations/202611240006_fco_penalty_pvp.sql): PENALTY ĐỐI KHÁNG giữa người chơi
- [202611240007_fco_sub_market_sell.sql](migrations/202611240007_fco_sub_market_sell.sql): Acc phụ BÁN được cầu thủ
- [202611240008_fco_pvp_test_mode.sql](migrations/202611240008_fco_pvp_test_mode.sql): Penalty đối kháng: CHẾ ĐỘ THỬ NGHIỆM
- [202611240009_fco_pvp_alternate.sql](migrations/202611240009_fco_pvp_alternate.sql): Penalty đối kháng kiểu LUÂN PHIÊN
- [202611240010_fco_pvp_10s.sql](migrations/202611240010_fco_pvp_10s.sql): Penalty đối kháng: mỗi quả 10 giây cho cả hai bên
- [202611240011_fco_voucher_percent_of_tax.sql](migrations/202611240011_fco_voucher_percent_of_tax.sql): Phiếu giảm thuế giảm THEO PHẦN TRĂM CỦA THUẾ
- [202611240012_fco_pvp_reach_save.sql](migrations/202611240012_fco_pvp_reach_save.sql): Penalty đối kháng: thủ môn chỉ bắt được khi điểm bay người VỚI TỚI bóng
- [202611240013_fco_jackpot_unstuck.sql](migrations/202611240013_fco_jackpot_unstuck.sql): Sửa quỹ Jackpot "đứng"
- [202611240014_fco_jackpot_more_bots.sql](migrations/202611240014_fco_jackpot_more_bots.sql): Quỹ Jackpot: bot lại được trúng Giải Đặc Biệt NHIỀU LẦN mỗi ngày + tăng số bot

## 25/11/2026 (13 file)

- [202611250001_fco_season_naruto.sql](migrations/202611250001_fco_season_naruto.sql): Mùa NARUTO (NARUTO SHIPPUDEN, 2026-11-25): thẻ đầu tiên Lamine Yamal id 4346 (src/narutoPlayers.ts, scripts/import-naruto.py)
- [202611250002_fco_season_naruto_more.sql](migrations/202611250002_fco_season_naruto_more.sql): Mùa NARUTO: thêm 27 thẻ id 4347–4373 (Raphinha … R. Koeman, scripts/data/naruto.csv; thẻ dựng từ khung trống theo bố cục thẻ Lamine Yamal)
- [202611250003_fco_naruto_no_system_sale.sql](migrations/202611250003_fco_naruto_no_system_sale.sql): Mùa NARUTO (id 4346–4373): hệ thống KHÔNG BÁN ở bất kỳ cấp nào
- [202611250004_fco_topup_gift_tiers.sql](migrations/202611250004_fco_topup_gift_tiers.sql): Mốc nạp tích luỹ nhận QUÀ (gói cầu thủ, BP hoặc STP), chạy SONG SONG với mốc FC khuyến mãi
- [202611250005_fco_naruto_real_madrid.sql](migrations/202611250005_fco_naruto_real_madrid.sql): Mùa NARUTO: thêm 13 thẻ Real Madrid id 4374–4386 (K. Mbappé … Casillas, scripts/data/naruto.csv; dựng từ khung trống như thẻ Lamine Yamal)
- [202611250006_fco_gold_extra_naruto.sql](migrations/202611250006_fco_gold_extra_naruto.sql): Mùa NARUTO được thêm ô CSA vàng +7 như ICON TM / INFINITE PRIME / PRIME / EL
- [202611250007_fco_gold_el_5.sql](migrations/202611250007_fco_gold_el_5.sql): Mùa EL thêm 1 ô CSA vàng từ +5 (ô "5", người dùng 2026-11-25: "mùa EL lên +5 được thêm 1 chỉ số ẩn vàng nữa") → EL có 3 ô: +5 / +7 / +11
- [202611250008_fco_season_dcb.sql](migrations/202611250008_fco_season_dcb.sql): Mùa DCB (DRAMATIC COMEBACKS, mã FC Online 846, người dùng 2026-11-25): 67 thẻ id 4387–4453 (scripts/data/dcb.csv, scripts/import-dcb.py)
- [202611250009_fco_ranked_bot_ovr.sql](migrations/202611250009_fco_ranked_bot_ovr.sql): GLXH: OVR đội máy (bot) theo CHÍNH đội người chơi, cộng thêm theo điểm và có trần
- [202611250010_fco_ranked_draw_zero.sql](migrations/202611250010_fco_ranked_draw_zero.sql): GLXH: trận HOÀ không cộng, không trừ điểm
- [202611250011_fco_ranked_draw_light.sql](migrations/202611250011_fco_ranked_draw_light.sql): GLXH: trận HOÀ cộng / trừ NHẸ theo chênh điểm
- [202611250012_fco_inventory_cap_500.sql](migrations/202611250012_fco_inventory_cap_500.sql): Giới hạn kho thẻ 200 → 500
- [202611250013_fco_catalog_sync_upsert.sql](migrations/202611250013_fco_catalog_sync_upsert.sql): Đồng bộ dữ liệu kho thẻ chạy trùng nhau (2026-11-25: "duplicate key value violates unique constraint fco_cat_players_next_pkey" ở bước

## 26/11/2026 (2 file)

- [202611260001_fco_season_tkl.sql](migrations/202611260001_fco_season_tkl.sql): Mùa TKL (THREE KINGDOMS LEGEND, người dùng 2026-11-25): 5 thẻ id 4454–4458 (scripts/data/tkl.csv, scripts/import-tkl.py)
- [202611260002_fco_tkl_no_system_sale.sql](migrations/202611260002_fco_tkl_no_system_sale.sql): Mùa TKL (THREE KINGDOMS LEGEND, id 4454–4458): hệ thống KHÔNG BÁN ở bất kỳ cấp nào

## 27/11/2026 (2 file)

- [202611270001_fco_mkt_system_take_cap.sql](migrations/202611270001_fco_mkt_system_take_cap.sql): Bịt lỗ hổng mua của hệ thống rồi bán lại cho hệ thống (2026-11-27, người dùng: "làm cách 1")
- [202611270002_fco_voucher_no_stack_membership.sql](migrations/202611270002_fco_voucher_no_stack_membership.sql): Phiếu giảm thuế KHÔNG cộng dồn với gói thành viên

## 28/11/2026 (2 file)

- [202611280001_fco_restore_from_2.sql](migrations/202611280001_fco_restore_from_2.sql): Khôi phục cấp thẻ từ +2
- [202611280002_fco_mkt_bulk_buy_100.sql](migrations/202611280002_fco_mkt_bulk_buy_100.sql): Mua hàng loạt tối đa 100 thẻ mỗi lượt

## 29/11/2026 (2 file)

- [202611290001_fco_restore_to_fodder_level.sql](migrations/202611290001_fco_restore_to_fodder_level.sql): Khôi phục về đúng cấp của phôi bản sao
- [202611290002_fco_pvp_spectate.sql](migrations/202611290002_fco_pvp_spectate.sql): XEM TRỰC TIẾP trận Penalty đối kháng

## 30/11/2026 (7 file)

- [202611300001_fco_add_missing_cards.sql](migrations/202611300001_fco_add_missing_cards.sql): Bổ sung thẻ còn thiếu so với fifaaddict.com ở các mùa đã có
- [202611300002_fco_season_dr.sql](migrations/202611300002_fco_season_dr.sql): Mùa DR (DERBY RIVALS, mã FC Online 881, người dùng 2026-11-30): 35 thẻ id 4465–4499 (scripts/data/dr.csv, scripts/import-dr.py; dữ liệu…
- [202611300003_fco_price_swing_1_3.sql](migrations/202611300003_fco_price_swing_1_3.sql): Bật lại dao động giá
- [202611300004_fco_season_ts25.sql](migrations/202611300004_fco_season_ts25.sql): Mùa 25TS (25 TEAM OF THE SEASON, mã FC Online 844, người dùng 2026-11-30): 161 thẻ id 4500–4660 (scripts/data/ts25.csv, scripts/import-ts25.py; dữ…
- [202611300005_fco_safe_delete_fix.sql](migrations/202611300005_fco_safe_delete_fix.sql): Sửa lỗi "DELETE requires a WHERE clause"
- [202611300006_fco_ranked_ovr_80.sql](migrations/202611300006_fco_ranked_ovr_80.sql): GLXH
- [202611300007_fco_ranked_opp_full_team.sql](migrations/202611300007_fco_ranked_opp_full_team.sql): GLXH: không ghép với đội hình đã THIẾU NGƯỜI

## 01/12/2026 (5 file)

- [202612010001_fco_voucher_packs.sql](migrations/202612010001_fco_voucher_packs.sql): Vật phẩm PHIẾU GIẢM THUẾ do admin tạo
- [202612010002_fco_admin_pack_list.sql](migrations/202612010002_fco_admin_pack_list.sql): Danh sách gói cho các bảng admin
- [202612010003_fco_topup_gift_events.sql](migrations/202612010003_fco_topup_gift_events.sql): Mốc QUÀ nạp tích luỹ có SỰ KIỆN RIÊNG, tách khỏi mốc FC khuyến mãi
- [202612010004_fco_ranked_loss_extra5.sql](migrations/202612010004_fco_ranked_loss_extra5.sql): GLXH
- [202612010005_fco_topup_gift_rounds.sql](migrations/202612010005_fco_topup_gift_rounds.sql): Quà mốc nạp tích luỹ THEO VÒNG

## 02/12/2026 (4 file)

- [202612020001_fco_topup_race_monthly.sql](migrations/202612020001_fco_topup_race_monthly.sql): TOP ĐẶC HUẤN HÀNG THÁNG, 3 CHẶNG
- [202612020002_fco_admin_mfa.sql](migrations/202612020002_fco_admin_mfa.sql): Bắt mã xác thực 2 lớp cho MỌI lệnh admin
- [202612020003_fco_security_layers.sql](migrations/202612020003_fco_security_layers.sql): Thêm lớp bảo mật
- [202612020004_fco_ctp_jackpot_full.sql](migrations/202612020004_fco_ctp_jackpot_full.sql): Cờ tỷ phú: trúng Ultimate Prize (Jackpot) / Mini Prize nhận KHÔNG ĐỦ

## 03/12/2026 (2 file)

- [202612030001_fco_season_ty26.sql](migrations/202612030001_fco_season_ty26.sql): Mùa 26TY (26 TEAM OF THE YEAR, mã FC Online 854, người dùng 2026-12-03): 23 thẻ id 4661–4683 (scripts/data/ty26.csv, scripts/import-ty26.py; dữ liệu…
- [202612030002_fco_single_device.sql](migrations/202612030002_fco_single_device.sql): 1 tài khoản chỉ chơi trên 1 thiết bị cùng lúc

## 04/12/2026 (22 file)

- [202612040001_fco_season_ml.sql](migrations/202612040001_fco_season_ml.sql): Mùa ML (MYTHICAL LEGEND, người dùng 2026-12-04): 1 thẻ G. Bale id 4684 (scripts/data/ml.csv, scripts/import-ml.py; ảnh thẻ người dùng gửi)
- [202612040002_fco_dcss.sql](migrations/202612040002_fco_dcss.sql): Sự kiện Đường chuyền siêu sao (2026-12-04) — LƯỢT CHƠI theo luật người dùng: bấm chơi → 1 trong 2 thủ môn chuyền bóng lên, các cầu thủ
- [202612040003_fco_dcss_more_counts.sql](migrations/202612040003_fco_dcss_more_counts.sql): Đường chuyền siêu sao: thêm giá 50 lượt (900 FC) và 100 lượt (1.800 FC)
- [202612040004_fco_dcss_tactics.sql](migrations/202612040004_fco_dcss_tactics.sql): Đường chuyền siêu sao · BẢNG CHIẾN THUẬT (2026-12-04, bảng luật "06 loại thẻ chức năng" người dùng gửi). Chạy SAU…
- [202612040005_fco_dcss_quick_pick.sql](migrations/202612040005_fco_dcss_quick_pick.sql): Đường chuyền siêu sao · CHỌN NHANH BẢNG CHIẾN THUẬT (2026-12-04, ảnh "Cài đặt chọn nhanh" người dùng gửi). Chạy SAU…
- [202612040006_fco_dcss_wheel.sql](migrations/202612040006_fco_dcss_wheel.sql): Đường chuyền siêu sao · VÒNG QUAY ĐẶC BIỆT (2026-12-04, theo 2 bảng người dùng gửi: "Quy đổi lượt quay" + "Thông tin quà tại Vòng Quay Đặc Biệt")
- [202612040007_fco_dcss_cards.sql](migrations/202612040007_fco_dcss_cards.sql): Đường chuyền siêu sao · cách dùng THẺ CƠ HỘI và THẺ KHÍ VẬN (2026-12-04, theo 2 ảnh chú thích người dùng gửi). Chạy SAU…
- [202612040008_fco_dcss_bp_x45.sql](migrations/202612040008_fco_dcss_bp_x45.sql): Đường chuyền siêu sao · BP quà ô × 4,5
- [202612040009_fco_dcss_quick_ms_auto.sql](migrations/202612040009_fco_dcss_quick_ms_auto.sql): Đường chuyền siêu sao · MỐC NHANH TỰ NHẬN
- [202612040010_fco_dcss_draft.sql](migrations/202612040010_fco_dcss_draft.sql): Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO (Tuyển chọn cầu thủ bằng Huy Hiệu). Chạy SAU 202612040009_fco_dcss_quick_ms_auto.sql. Chạy lại được
- [202612040011_fco_dcss_draft_naruto_tsubasa.sql](migrations/202612040011_fco_dcss_draft_naruto_tsubasa.sql): Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO thêm mùa NARUTO và TSUBASA
- [202612040012_fco_dcss_draft_cap_10b.sql](migrations/202612040012_fco_dcss_draft_cap_10b.sql): Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO: trần tổng giá trị cầu thủ 7.000M → 10.000M BP
- [202612040013_fco_dcss_account_reset.sql](migrations/202612040013_fco_dcss_account_reset.sql): Reset tài khoản (Quản trị FC → Tài khoản) xoá luôn tiến trình sự kiện Đường chuyền siêu sao
- [202612040014_fco_dcss_draft_bale_ml.sql](migrations/202612040014_fco_dcss_draft_bale_ml.sql): Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO: Ô GIỮA = G. Bale ML (thẻ 4684, mùa ML) LUÔN CÓ, tỷ lệ cố định 10 % mỗi lần dùng Huy Hiệu
- [202612040015_fco_ml_no_system_sale.sql](migrations/202612040015_fco_ml_no_system_sale.sql): Mùa ML (MYTHICAL LEGEND, G. Bale id 4684): hệ thống KHÔNG BÁN ở bất kỳ cấp nào
- [202612040016_fco_dcss_milestones.sql](migrations/202612040016_fco_dcss_milestones.sql): Đường chuyền siêu sao · NHẬN QUÀ MỐC TỪ 100 ĐIỂM
- [202612040017_fco_dcss_jackpot.sql](migrations/202612040017_fco_dcss_jackpot.sql): Đường chuyền siêu sao · Giải đặc biệt (Jackpot) + Giải mini đặc biệt như Cờ tỷ phú
- [202612040018_fco_dcss_draft_safe_delete.sql](migrations/202612040018_fco_dcss_draft_safe_delete.sql): Sửa lỗi "DELETE requires a WHERE clause" khi bấm TUYỂN CHỌN ở Đường chuyền siêu sao
- [202612040019_fco_dcss_rank.sql](migrations/202612040019_fco_dcss_rank.sql): Đường chuyền siêu sao · BXH NGÀY + BXH TỔNG có máy chủ
- [202612040020_fco_dcss_history.sql](migrations/202612040020_fco_dcss_history.sql): Đường chuyền siêu sao · LỊCH SỬ NHẬN QUÀ trên máy chủ
- [202612040021_fco_dcss_rank_tkl_c5.sql](migrations/202612040021_fco_dcss_rank_tkl_c5.sql): Đường chuyền siêu sao · Quà Top 5 BXH NGÀY: Gói TKL Chỉ định 1 (+13) → Gói TKL Chỉ định 5 (+13)
- [202612040022_fco_dcss_rank_ty26.sql](migrations/202612040022_fco_dcss_rank_ty26.sql): Đường chuyền siêu sao · Quà 3 của Top 5 / Top 6 BXH NGÀY

## 05/12/2026 (6 file)

- [202612050001_fco_el_serial_skip_sub.sql](migrations/202612050001_fco_el_serial_skip_sub.sql): Acc test (acc phụ, fco_sub_accounts) mở / nhận thẻ EL thì KHÔNG đánh số
- [202612050002_fco_inventory_cap_lineup.sql](migrations/202612050002_fco_inventory_cap_lineup.sql): Giới hạn 500 thẻ KHÔNG tính cầu thủ trong bộ đội hình đang dùng
- [202612050003_fco_ranked_ovr_90.sql](migrations/202612050003_fco_ranked_ovr_90.sql): GLXH
- [202612050004_fco_signup_mail.sql](migrations/202612050004_fco_signup_mail.sql): Mail mã xác nhận / đặt lại mật khẩu "không về"
- [202612050005_fco_second_pin.sql](migrations/202612050005_fco_second_pin.sql): Mật khẩu cấp 2
- [202612050006_fco_dcss_ms_quick.sql](migrations/202612050006_fco_dcss_ms_quick.sql): Đường chuyền siêu sao · CHỌN NHANH quà mốc "chọn 1 trong 3"

## 06/12/2026 (7 file)

- [202612060001_fco_season_my.sql](migrations/202612060001_fco_season_my.sql): Mùa MY (MYTHIC, người dùng 2026-12-06): 50 thẻ id 4685–4734 (scripts/data/my.csv, scripts/import-my.py; thẻ dựng từ khung trống khungtheMY.mp4 + chân…
- [202612060002_fco_season_my_2.sql](migrations/202612060002_fco_season_my_2.sql): Mùa MY (MYTHIC) đợt 2
- [202612060003_fco_gold_my.sql](migrations/202612060003_fco_gold_my.sql): Mùa MY (MYTHIC) có ô CSA vàng +5 và +7 như EL
- [202612060004_fco_topup_race_t12_rewards.sql](migrations/202612060004_fco_topup_race_t12_rewards.sql): QUÀ TOP ĐẶC HUẤN THÁNG 12/2026 THEO CHẶNG, theo dachuanT12_2026.xlsx của người dùng (2026-12-06): 3 chặng × Top 1–10, mỗi hạng 3 gói chỉ định
- [202612060005_fco_ranked_bot_easy.sql](migrations/202612060005_fco_ranked_bot_easy.sql): GLXH
- [202612060006_fco_topup_race_final_total.sql](migrations/202612060006_fco_topup_race_final_total.sql): TOP ĐẶC HUẤN: CHẶNG TỔNG KẾT TÍNH TỔNG CẢ 3 CHẶNG
- [202612060007_fco_squad_limit_50.sql](migrations/202612060007_fco_squad_limit_50.sql): Đội hình tối đa 50 người

## 07/12/2026 (6 file)

- [202612070001_fco_penalty_fco.sql](migrations/202612070001_fco_penalty_fco.sql): Penalty kiểu FC Online
- [202612070002_fco_penalty_fewer_deflects.sql](migrations/202612070002_fco_penalty_fewer_deflects.sql): Penalty kiểu FC Online — giảm "chạm tay vẫn vào" (deflected) và nới phạt phản xạ
- [202612070003_fco_pk_cup.sql](migrations/202612070003_fco_pk_cup.sql): GIẢI ĐẤU PENALTY loại trực tiếp
- [202612070004_fco_topup_count_today.sql](migrations/202612070004_fco_topup_count_today.sql): Mọi đơn nạp NGÀY 07/12/2026 đều tính vào cả hai sự kiện nạp tích luỹ đang chạy
- [202612070005_fco_my_serial.sql](migrations/202612070005_fco_my_serial.sql): SỐ THỨ TỰ SỞ HỮU cho thẻ mùa MY (MYTHIC, id 4685–4784) giống mùa EL
- [202612070006_fco_topup_fc_rounds.sql](migrations/202612070006_fco_topup_fc_rounds.sql): KHUYẾN MÃI FC nạp tích luỹ THEO VÒNG như quà mốc

## 08/12/2026 (1 file)

- [202612080001_fco_pk_cup_8.sql](migrations/202612080001_fco_pk_cup_8.sql): GIẢI ĐẤU PENALTY CHỈ CÒN 8 ĐỘI

## 09/12/2026 (8 file)

- [202612090001_fco_season_db.sql](migrations/202612090001_fco_season_db.sql): Mùa DB (DRAGON BALL, độc quyền TFC VIP, người dùng gửi ảnh 2026-12-09): 49 thẻ id 4785–4833 (scripts/data/db.csv, scripts/import-db.py;
- [202612090002_fco_admin_pin_set.sql](migrations/202612090002_fco_admin_pin_set.sql): Admin đổi mật khẩu cấp 2 cho một tài khoản
- [202612090003_fco_itm_messi_ronaldo.sql](migrations/202612090003_fco_itm_messi_ronaldo.sql): Thêm 2 thẻ ICON TM
- [202612090004_fco_itm_messi_ronaldo_no_system_sale.sql](migrations/202612090004_fco_itm_messi_ronaldo_no_system_sale.sql): ICON TM L. Messi (4834) / Cristiano Ronaldo (4835): hệ thống KHÔNG BÁN ở bất kỳ cấp nào
- [202612090005_fco_market_tax_at_claim.sql](migrations/202612090005_fco_market_tax_at_claim.sql): Thuế bán thẻ tính LÚC NHẬN BP, không tính lúc bán
- [202612090006_fco_goat_spin.sql](migrations/202612090006_fco_goat_spin.sql): Sự kiện G.O.A.T (2026-12-09) — nút QUAY dưới bảng lục giác 10 ô
- [202612090007_fco_goat_prizes.sql](migrations/202612090007_fco_goat_prizes.sql): Sự kiện G.O.A.T (2026-12-09) — quà BP trong các ô của bảng 10 ô
- [202612090008_fco_goat_pack_prizes.sql](migrations/202612090008_fco_goat_pack_prizes.sql): Sự kiện G.O.A.T (2026-12-09) — quà ô 1 và ô 6

## 10/12/2026 (33 file)

- [202612100001_fco_goat_cell8_itm.sql](migrations/202612100001_fco_goat_cell8_itm.sql): Sự kiện G.O.A.T (2026-12-10) — ô 8 đổi quà
- [202612100002_fco_goat_cell4_cell9_packs.sql](migrations/202612100002_fco_goat_cell4_cell9_packs.sql): Sự kiện G.O.A.T (2026-12-10) — đổi quà ô 4 và ô 9
- [202612100003_fco_goat_weights.sql](migrations/202612100003_fco_goat_weights.sql): Sự kiện G.O.A.T (2026-12-10) — tỉ lệ quay trúng từng ô
- [202612100004_fco_goat_no_elimination.sql](migrations/202612100004_fco_goat_no_elimination.sql): Sự kiện G.O.A.T (2026-12-10) — quay không loại ô
- [202612100005_fco_goat_flat_price.sql](migrations/202612100005_fco_goat_flat_price.sql): Sự kiện G.O.A.T (2026-12-10) — giá cố định
- [202612100006_fco_goat_once_cells.sql](migrations/202612100006_fco_goat_once_cells.sql): Sự kiện G.O.A.T (2026-12-10) — ô thẻ C. Ronaldo / L. Messi chỉ trúng 1 lần
- [202612100007_fco_goat_spin_many.sql](migrations/202612100007_fco_goat_spin_many.sql): Sự kiện G.O.A.T (2026-12-10) — nút quay 10 lần
- [202612100008_fco_goat_cell3_cell5_50b.sql](migrations/202612100008_fco_goat_cell3_cell5_50b.sql): Sự kiện G.O.A.T (2026-12-10) — giảm quà ô 3 và ô 5
- [202612100009_fco_goat_bp_30b.sql](migrations/202612100009_fco_goat_bp_30b.sql): Sự kiện G.O.A.T (2026-12-10) — giảm quà BP
- [202612100010_fco_goat_bp_20b.sql](migrations/202612100010_fco_goat_bp_20b.sql): Sự kiện G.O.A.T (2026-12-10) — giảm tiếp quà BP
- [202612100011_fco_goat_cell10_weight.sql](migrations/202612100011_fco_goat_cell10_weight.sql): Sự kiện G.O.A.T (2026-12-10) — nâng tỉ lệ ô 10
- [202612100012_fco_goat_spin_100.sql](migrations/202612100012_fco_goat_spin_100.sql): Sự kiện G.O.A.T (2026-12-10) — nút quay 100 lần
- [202612100013_fco_goat_bp_15b.sql](migrations/202612100013_fco_goat_bp_15b.sql): Sự kiện G.O.A.T (2026-12-10) — giảm quà BP
- [202612100014_fco_account_reset_events.sql](migrations/202612100014_fco_account_reset_events.sql): Reset tài khoản (Quản trị FC → Tài khoản → Khoá / reset / xoá) xoá luôn MỌI tiến trình sự kiện
- [202612100015_fco_goat_reset_all.sql](migrations/202612100015_fco_goat_reset_all.sql): Sự kiện G.O.A.T (2026-12-10) — reset toàn bộ sự kiện
- [202612100016_fco_goat_history.sql](migrations/202612100016_fco_goat_history.sql): Sự kiện G.O.A.T (2026-12-10) — LỊCH SỬ NHẬN QUÀ
- [202612100017_fco_supreme.sql](migrations/202612100017_fco_supreme.sql): Hạng SUPREME
- [202612100018_fco_tier_permanent.sql](migrations/202612100018_fco_tier_permanent.sql): Premium / Luxury VĨNH VIỄN
- [202612100019_fco_goat_all.sql](migrations/202612100019_fco_goat_all.sql): Sự kiện G.O.A.T — FILE GỘP
- [202612100020_fco_account_verify.sql](migrations/202612100020_fco_account_verify.sql): Mã xác nhận tài khoản
- [202612100021_fco_mycard.sql](migrations/202612100021_fco_mycard.sql): Sự kiện "Tạo thẻ cầu thủ của bạn"
- [202612100022_fco_goat_open.sql](migrations/202612100022_fco_goat_open.sql): Mở sự kiện G.O.A.T trên máy chủ
- [202612100023_fco_custom_card_nani.sql](migrations/202612100023_fco_custom_card_nani.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn"
- [202612100024_fco_supreme_200k.sql](migrations/202612100024_fco_supreme_200k.sql): Hạ mốc nạp lên hạng SUPREME từ 500.000 xuống 200.000 FC
- [202612100025_fco_admin_full_tier.sql](migrations/202612100025_fco_admin_full_tier.sql): Admin luôn có đủ đặc quyền
- [202612100026_fco_dcss_deadline.sql](migrations/202612100026_fco_dcss_deadline.sql): Đường chuyền siêu sao HẾT HẠN 23h59 ngày 10/12/2026 giờ Việt Nam
- [202612100027_fco_db_no_system_sale.sql](migrations/202612100027_fco_db_no_system_sale.sql): Mùa DB (DRAGON BALL) hệ thống KHÔNG BÁN
- [202612100028_fco_premium_luxury_topup.sql](migrations/202612100028_fco_premium_luxury_topup.sql): Premium / Luxury TỰ LÊN theo tổng FC nạp
- [202612100029_fco_custom_cards_my.sql](migrations/202612100029_fco_custom_cards_my.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn" thứ hai
- [202612100030_fco_custom_card_sua.sql](migrations/202612100030_fco_custom_card_sua.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4839 Sữa (mùa MY, CB, OVR 135, Việt Nam) — 2026-12-10
- [202612100031_fco_custom_card_faker.sql](migrations/202612100031_fco_custom_card_faker.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4840 Quỷ Vương Faker (mùa NARUTO, ST, OVR 132, Hàn Quốc) — 2026-12-10
- [202612100032_fco_custom_card_ronaldo_ip.sql](migrations/202612100032_fco_custom_card_ronaldo_ip.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4841 Cristiano Ronaldo (mùa IP = tier prime, ST, OVR 136; thông tin khác theo thẻ EL 4085) — 2026-12-10
- [202612100033_fco_ranked_wage_400.sql](migrations/202612100033_fco_ranked_wage_400.sql): Mức lương đội hình 350 → 400

## 11/12/2026 (8 file)

- [202612110001_fco_topup_late_1012.sql](migrations/202612110001_fco_topup_late_1012.sql): Người nạp tới 23:59 ngày 10/12/2026 vẫn nhận quà mốc + FC mốc khuyến mãi
- [202612110002_fco_bilac_reopen.sql](migrations/202612110002_fco_bilac_reopen.sql): Mở lại sự kiện Bi Lắc
- [202612110003_fco_bilac_shop.sql](migrations/202612110003_fco_bilac_shop.sql): Shop quà tích lũy đặc biệt của Bi Lắc
- [202612110004_fco_bilac_prizes_v2.sql](migrations/202612110004_fco_bilac_prizes_v2.sql): Bộ quà Bi Lắc mới
- [202612110005_fco_bilac_race.sql](migrations/202612110005_fco_bilac_race.sql): Đua top Bi Lắc
- [202612110006_fco_bilac_race_rewards.sql](migrations/202612110006_fco_bilac_race_rewards.sql): Quà Đua top Bi Lắc
- [202612110007_fco_bilac_race_rounds.sql](migrations/202612110007_fco_bilac_race_rounds.sql): Đua top Bi Lắc chia 2 ĐỢT như Đua top Cờ tỷ phú (202611220005_fco_ctp_race.sql) — người dùng 2026-12-11: "Chia bảng xếp hạng ra 2 đợt như sự kiện cũ"
- [202612110008_fco_bilac_jackpot_daily.sql](migrations/202612110008_fco_bilac_jackpot_daily.sql): Bi Lắc: giới hạn trúng Jackpot như Cờ tỷ phú

## 12/12/2026 (4 file)

- [202612120001_fco_ranked_bot_harder.sql](migrations/202612120001_fco_ranked_bot_harder.sql): GLXH
- [202612120002_fco_bilac_ms_quick.sql](migrations/202612120002_fco_bilac_ms_quick.sql): Bi Lắc · CHỌN NHANH quà mốc
- [202612120003_fco_naruto_system_sale.sql](migrations/202612120003_fco_naruto_system_sale.sql): Mùa NARUTO: MỞ LẠI hệ thống bán
- [202612120004_fco_gold_db.sql](migrations/202612120004_fco_gold_db.sql): Mùa DB (DRAGON BALL) có ô CSA vàng tự chọn +5 và +7 như EL / MY

## 13/12/2026 (12 file)

- [202612130001_fco_bilac_jp_player_first.sql](migrations/202612130001_fco_bilac_jp_player_first.sql): Bi Lắc: Giải Phụ / Giải Đặc Biệt của người chơi tính theo ĐÚNG quỹ đang hiện trên màn hình
- [202612130002_fco_topup_gift_count_today.sql](migrations/202612130002_fco_topup_gift_count_today.sql): Mọi lần nạp NGÀY 13/12/2026 đều tính vào sự kiện QUÀ MỐC nạp tích luỹ đang chạy
- [202612130003_fco_custom_card_evra.sql](migrations/202612130003_fco_custom_card_evra.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4842 P. Evra (mùa EL, LB, OVR 133, Pháp, CSA vàng Chuyên gia đeo bám) — 2026-12-13
- [202612130004_fco_custom_card_ronaldo_ip_lb.sql](migrations/202612130004_fco_custom_card_ronaldo_ip_lb.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4843 Cristiano Ronaldo (mùa IP = tier prime, LB, OVR 136, CSA vàng Bậc thầy chạy chỗ) — 2026-12-13
- [202612130005_fco_custom_card_ti.sql](migrations/202612130005_fco_custom_card_ti.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4844 Tí (mùa MY, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám) — 2026-12-13
- [202612130006_fco_topup_gift_count_yesterday.sql](migrations/202612130006_fco_topup_gift_count_yesterday.sql): Mọi lần nạp từ 00:00 NGÀY 12/12/2026 (hôm qua) đều tính vào sự kiện QUÀ MỐC nạp tích luỹ đang chạy
- [202612130007_fco_custom_card_van_nghia.sql](migrations/202612130007_fco_custom_card_van_nghia.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4845 Văn Nghĩa (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt) — 2026-12-13
- [202612130008_fco_custom_card_ozil.sql](migrations/202612130008_fco_custom_card_ozil.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4846 M. Özil (mùa MY, CAM, OVR 136, Đức, CSA vàng Ảo thuật gia) — 2026-12-13
- [202612130009_fco_custom_card_mai_chi_nguyen.sql](migrations/202612130009_fco_custom_card_mai_chi_nguyen.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4847 Mai Chí Nguyên (mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — 2026-12-13
- [202612130010_fco_custom_card_bao_bao_rw.sql](migrations/202612130010_fco_custom_card_bao_bao_rw.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4848 Bao Bao (mùa MY, RW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc) — 2026-12-13
- [202612130011_fco_special_upgrade_board.sql](migrations/202612130011_fco_special_upgrade_board.sql): BXH ĐẬP THẺ
- [202612130012_fco_special_upgrade_board_v2.sql](migrations/202612130012_fco_special_upgrade_board_v2.sql): BXH ĐẬP THẺ — bản thay 202612130011 (0011 lỗi trên máy chủ thật: "fco_inv_upgrade đang chạy khác bản mong đợi", cả file đã tự huỷ nên

## 14/12/2026 (8 file)

- [202612140001_fco_account_tier_topup_fix.sql](migrations/202612140001_fco_account_tier_topup_fix.sql): SỬA LỖI: tài khoản nạp đủ mốc KHÔNG tự lên Premium / Luxury
- [202612140002_fco_custom_card_dau.sql](migrations/202612140002_fco_custom_card_dau.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4849 Dâu (mùa MY, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ) — 2026-12-14
- [202612140003_fco_gold_ty26.sql](migrations/202612140003_fco_gold_ty26.sql): Mùa 26TY (26 TEAM OF THE YEAR) có ô CSA vàng tự chọn +7
- [202612140004_fco_custom_card_minhlve.sql](migrations/202612140004_fco_custom_card_minhlve.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4850 MinhLve (mùa DB, GK, OVR 136, Việt Nam, CSA vàng GK Bắt bài Sút xa) — 2026-12-14
- [202612140005_fco_custom_card_provedel.sql](migrations/202612140005_fco_custom_card_provedel.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4851 I. Provedel (mùa IP, GK, OVR 136, Ý, CSA vàng GK Bắt bài Sút xa) — 2026-12-14
- [202612140006_fco_custom_card_bao_bao_lw.sql](migrations/202612140006_fco_custom_card_bao_bao_lw.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4852 Bao Bao (mùa MY, LW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc) — 2026-12-14
- [202612140007_fco_mkt_depth_index.sql](migrations/202612140007_fco_mkt_depth_index.sql): Server lag 2026-12-14
- [202612140008_fco_mkt_depth_index_rebuild.sql](migrations/202612140008_fco_mkt_depth_index_rebuild.sql): Sửa tiếp 202612140007_fco_mkt_depth_index.sql (2026-12-14): chạy trong SQL Editor báo "upstream timeout" → lần dựng

## 15/12/2026 (11 file)

- [202612150001_fco_custom_card_ronalquang.sql](migrations/202612150001_fco_custom_card_ronalquang.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4853 Cristiano Ronalquang (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt) — 2026-12-15
- [202612150002_fco_device_limit_off.sql](migrations/202612150002_fco_device_limit_off.sql): Bỏ hẳn giới hạn "mỗi thiết bị một tài khoản nhận quà"
- [202612150003_fco_custom_card_camera.sql](migrations/202612150003_fco_custom_card_camera.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4854 Camera (mùa EL, ST, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — 2026-12-15
- [202612150004_fco_season_pxr.sql](migrations/202612150004_fco_season_pxr.sql): Mùa PXR (PHOENIX RISING, độc quyền TFC VIP, người dùng 2026-12-15): 31 thẻ id 4855–4885 (scripts/data/pxr.csv, scripts/import-pxr-cards.py;
- [202612150005_fco_gold_pxr.sql](migrations/202612150005_fco_gold_pxr.sql): Mùa PXR (PHOENIX RISING) có ô CSA vàng tự chọn +5, +7 và ô riêng +10
- [202612150006_fco_custom_card_van_trong.sql](migrations/202612150006_fco_custom_card_van_trong.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4886 Văn Trọng (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt) — 2026-12-15
- [202612150007_fco_custom_card_dwang.sql](migrations/202612150007_fco_custom_card_dwang.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4887 Dwang (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Ảo thuật gia) — 2026-12-15
- [202612150008_fco_custom_card_wduck.sql](migrations/202612150008_fco_custom_card_wduck.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4888 Wduck (mùa MY, CDM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — 2026-12-15
- [202612150009_fco_custom_card_nani_lw.sql](migrations/202612150009_fco_custom_card_nani_lw.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4889 Nani LW (mùa EL, LW, OVR 132, Bồ Đào Nha, CSA vàng Siêu Bứt Tốc; thẻ thứ hai cùng tên 4836) —…
- [202612150010_fco_pxr_serial.sql](migrations/202612150010_fco_pxr_serial.sql): SỐ THỨ TỰ SỞ HỮU cho thẻ mùa PXR (PHOENIX RISING, id 4855–4885) như EL / MY
- [202612150011_fco_custom_card_gullit.sql](migrations/202612150011_fco_custom_card_gullit.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4890 Gullit (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — 2026-12-15

## 16/12/2026 (10 file)

- [202612160005_fco_custom_card_bao_bao_st.sql](migrations/202612160005_fco_custom_card_bao_bao_st.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4891 Bao Bao ST (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Chuyên gia vô lê, team color Real Madrid) —…
- [202612160006_fco_custom_card_bao_bao_cam.sql](migrations/202612160006_fco_custom_card_bao_bao_cam.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4892 Bao Bao CAM (mùa MY, CAM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color Real Madrid) —…
- [202612160007_fco_custom_card_sicon.sql](migrations/202612160007_fco_custom_card_sicon.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4893 Sicon (mùa EL, ST, OVR 136, Việt Nam, CSA vàng Ảo thuật gia) — 2026-12-16
- [202612160008_fco_custom_card_inzaghi.sql](migrations/202612160008_fco_custom_card_inzaghi.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4894 Filippo Inzaghi (mùa EL, ST, OVR 130, Ý, CSA vàng Sát thủ băng cắt) — 2026-12-16
- [202612160009_fco_custom_card_vu_manh_cuong.sql](migrations/202612160009_fco_custom_card_vu_manh_cuong.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4895 Vũ Mạnh Cường (mùa MY, ST, OVR 130, Việt Nam, CSA vàng Sát thủ băng cắt) — 2026-12-16
- [202612160010_fco_custom_card_tabi.sql](migrations/202612160010_fco_custom_card_tabi.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4896 Tabi (mùa IP, CM, OVR 130, Việt Nam, CSA vàng Nhạc trưởng) — 2026-12-16
- [202612160011_fco_custom_card_duyzozo12.sql](migrations/202612160011_fco_custom_card_duyzozo12.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4897 duyzozo12 (mùa EL, LW, OVR 130, Việt Nam, CSA vàng Ảo thuật gia) — 2026-12-16
- [202612160012_fco_custom_card_nhot.sql](migrations/202612160012_fco_custom_card_nhot.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4898 Nhót (mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chặn đà tấn công) — 2026-12-16
- [202612160013_fco_custom_card_n_khai.sql](migrations/202612160013_fco_custom_card_n_khai.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4899 N.Khai (mùa MY, CDM, OVR 134, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color Bayern) — 2026-12-16
- [202612160014_fco_mycard_reset_on_use.sql](migrations/202612160014_fco_mycard_reset_on_use.sql): Sự kiện "Tạo thẻ cầu thủ của bạn" (202612100021): người dùng 2026-12-16 — admin bấm "Đã tạo thẻ" (vé thường) thì thanh tích luỹ của người

## 17/12/2026 (7 file)

- [202612170001_fco_pk_cup_min_humans.sql](migrations/202612170001_fco_pk_cup_min_humans.sql): GIẢI ĐẤU PENALTY: CẦN ÍT NHẤT 4 NGƯỜI THẬT MỚI CÓ QUÀ VÔ ĐỊCH
- [202612170002_fco_glxh_wheel.sql](migrations/202612170002_fco_glxh_wheel.sql): VÒNG QUAY QUÀ GLXH
- [202612170003_fco_glxh_wheel_prizes.sql](migrations/202612170003_fco_glxh_wheel_prizes.sql): VÒNG QUAY QUÀ GLXH: ĐỔI QUÀ + TỈ LỆ, XẾP Ô BP XEN KẼ GÓI THẺ
- [202612170004_fco_glxh_wheel_history.sql](migrations/202612170004_fco_glxh_wheel_history.sql): VÒNG QUAY QUÀ GLXH: LỊCH SỬ ĐÃ NHẬN
- [202612170005_fco_glxh_wheel_odds.sql](migrations/202612170005_fco_glxh_wheel_odds.sql): VÒNG QUAY QUÀ GLXH: ĐỔI TỈ LỆ
- [202612170006_fco_glxh_wheel_cap30.sql](migrations/202612170006_fco_glxh_wheel_cap30.sql): VÒNG QUAY QUÀ GLXH: MỖI NGÀY NHẬN TỐI ĐA 30 LƯỢT
- [202612170007_fco_glxh_wheel_hide_odds.sql](migrations/202612170007_fco_glxh_wheel_hide_odds.sql): VÒNG QUAY QUÀ GLXH: GIẤU TỈ LỆ KHỎI GAME

## 18/12/2026 (15 file)

- [202612180001_fco_glxh_wheel_ip_1pct.sql](migrations/202612180001_fco_glxh_wheel_ip_1pct.sql): VÒNG QUAY QUÀ GLXH: GÓI IP ALL +8 CÒN 1%
- [202612180002_fco_ranks_top30.sql](migrations/202612180002_fco_ranks_top30.sql): BXH TOP 30 + QUÀ VÒNG ĐUA GLXH / PENALTY MỚI
- [202612180003_fco_account_reset_boards.sql](migrations/202612180003_fco_account_reset_boards.sql): RESET TÀI KHOẢN XOÁ LUÔN TÊN TRÊN BXH
- [202612180004_fco_bilac_hide.sql](migrations/202612180004_fco_bilac_hide.sql): Ẩn sự kiện Bi Lắc
- [202612180005_fco_tcss.sql](migrations/202612180005_fco_tcss.sql): SỰ KIỆN TUYỂN CHỌN SIÊU SAO — MÁY CHỦ
- [202612180006_fco_tcss_wheel_claim.sql](migrations/202612180006_fco_tcss_wheel_claim.sql): Tuyển chọn siêu sao: bấm hộp mốc để nhận lượt Vòng quay đặc biệt
- [202612180007_fco_tcss_auto_claim.sql](migrations/202612180007_fco_tcss_auto_claim.sql): Sự kiện Tuyển chọn siêu sao: quà tích lũy các mốc ≤ 80 điểm (1, 10, 20, 40, 60, 80) TỰ NHẬN
- [202612180008_fco_tcss_ms_quick.sql](migrations/202612180008_fco_tcss_ms_quick.sql): Sự kiện Tuyển chọn siêu sao: CHỌN NHANH quà mốc
- [202612180009_fco_tcss_tier_bp_x3.sql](migrations/202612180009_fco_tcss_tier_bp_x3.sql): Sự kiện Tuyển chọn siêu sao: BP ở Danh sách quà (spin_settings — quà 6 bậc quanh bệ) GẤP 3
- [202612180010_fco_account_reset_safe.sql](migrations/202612180010_fco_account_reset_safe.sql): RESET TÀI KHOẢN KHÔNG CÒN LỖI KHI THIẾU BẢNG SỰ KIỆN + XOÁ LUÔN TIẾN TRÌNH TUYỂN CHỌN SIÊU SAO
- [202612180011_fco_tcss_ped_weights.sql](migrations/202612180011_fco_tcss_ped_weights.sql): Sự kiện Tuyển chọn siêu sao: 1 vòng (đạt 1.650 điểm) tốn khoảng 12–13k FC
- [202612180012_fco_tcss_tier_bp_x6.sql](migrations/202612180012_fco_tcss_tier_bp_x6.sql): Sự kiện Tuyển chọn siêu sao: BP ở Danh sách quà (spin_settings — quà 6 bậc quanh bệ) GẤP 6 mức của 202612180009
- [202612180013_fco_tcss_ped_weights_2.sql](migrations/202612180013_fco_tcss_ped_weights_2.sql): Sự kiện Tuyển chọn siêu sao: 1 vòng (đạt 1.650 điểm) tốn khoảng 14–15k FC
- [202612180014_fco_tcss_hide.sql](migrations/202612180014_fco_tcss_hide.sql): Ẩn sự kiện Tuyển chọn siêu sao
- [202612180015_fco_tcss_ms450_jva.sql](migrations/202612180015_fco_tcss_ms450_jva.sql): Sự kiện Tuyển chọn siêu sao: mốc 450 điểm, phần quà thứ 3 thiếu "Gói RMA All (+11)" (game chưa có mùa Real Madrid) → thay bằng gói

## 19/12/2026 (21 file)

- [202612190001_fco_tcss_tier_bp_x2.sql](migrations/202612190001_fco_tcss_tier_bp_x2.sql): Sự kiện Tuyển chọn siêu sao: BP ở Danh sách quà (spin_settings — quà 6 bậc quanh bệ) GẤP 2 mức của 202612180012_fco_tcss_tier_bp_x6.sql
- [202612190002_fco_tcss_free_quick.sql](migrations/202612190002_fco_tcss_free_quick.sql): Sự kiện Tuyển chọn siêu sao: DÙNG NHANH LƯỢT MIỄN PHÍ
- [202612190003_fco_tcss_mission_10.sql](migrations/202612190003_fco_tcss_mission_10.sql): Sự kiện Tuyển chọn siêu sao: hoàn thành nhiệm vụ hằng ngày (thắng 1 trận GLXH sau khi bấm Nhận nhiệm vụ) được 10 lượt chơi miễn phí (trước 1 lượt)
- [202612190004_fco_tcss_reopen.sql](migrations/202612190004_fco_tcss_reopen.sql): MỞ LẠI sự kiện Tuyển chọn siêu sao
- [202612190005_fco_tcss_race.sql](migrations/202612190005_fco_tcss_race.sql): Đua top Tuyển chọn siêu sao
- [202612190006_fco_tcss_race_rewards.sql](migrations/202612190006_fco_tcss_race_rewards.sql): Quà Đua top Tuyển chọn siêu sao
- [202612190007_fco_tcss_shop_points.sql](migrations/202612190007_fco_tcss_shop_points.sql): Shop quà tích lũy đặc biệt TCSS chỉ cần ĐỦ ĐIỂM
- [202612190008_fco_custom_card_khoi_nguyen.sql](migrations/202612190008_fco_custom_card_khoi_nguyen.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4900 Khoi Nguyen (mùa ITM, LW, OVR 130, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color Barça) —…
- [202612190009_fco_custom_card_sully.sql](migrations/202612190009_fco_custom_card_sully.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4901 Sully (mùa IP, ST, OVR 136, Việt Nam, CSA vàng Ảo thuật gia; mèo trắng đốm xám) — 2026-12-19
- [202612190010_fco_custom_card_trieu_van.sql](migrations/202612190010_fco_custom_card_trieu_van.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4902 Triệu Vân (mùa EL, ST, OVR 132, Trung Quốc, CSA vàng Bậc thầy chạy chỗ, team color Juventus) —…
- [202612190011_fco_custom_card_hndzai.sql](migrations/202612190011_fco_custom_card_hndzai.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4903 Hndzai (mùa MY, CM, OVR 136, Việt Nam, CSA vàng Chặn đà tấn công) — 2026-12-19
- [202612190012_fco_custom_card_miu.sql](migrations/202612190012_fco_custom_card_miu.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4904 Miu (mùa IP, RW, OVR 136, Việt Nam, CSA vàng Ảo thuật gia) — 2026-12-19
- [202612190013_fco_custom_card_kem.sql](migrations/202612190013_fco_custom_card_kem.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4905 Kem (mùa EL, ST, OVR 131, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color Chelsea) — 2026-12-19
- [202612190014_fco_custom_card_an.sql](migrations/202612190014_fco_custom_card_an.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4906 An (mùa MY, CB, OVR 130, Việt Nam, CSA vàng Cao thủ tắc bóng) — 2026-12-19
- [202612190015_fco_custom_card_waguri.sql](migrations/202612190015_fco_custom_card_waguri.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4907 Waguri (mùa MY, LW, OVR 130, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color AC Milan) — 2026-12-19
- [202612190016_fco_custom_card_bao_bao_cm.sql](migrations/202612190016_fco_custom_card_bao_bao_cm.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4908 Bao Bao CM (mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color Real) — 2026-12-19
- [202612190017_fco_custom_card_bao_bao_cm2.sql](migrations/202612190017_fco_custom_card_bao_bao_cm2.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4909 Bao Bao CM thứ hai (mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color Real) —…
- [202612190018_fco_custom_card_bao_bao_cb.sql](migrations/202612190018_fco_custom_card_bao_bao_cb.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4910 Bao Bao CB (mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chặn đà tấn công, team color Real) — 2026-12-19
- [202612190019_fco_custom_card_bao_bao_cam2.sql](migrations/202612190019_fco_custom_card_bao_bao_cam2.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4911 Bao Bao CAM thứ hai (mùa MY, CAM, OVR 136, Việt Nam, Thánh chuyền bóng + CSA vàng Nhạc trưởng, team…
- [202612190020_fco_custom_card_bao_bao_gk.sql](migrations/202612190020_fco_custom_card_bao_bao_gk.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4912 Bao Bao GK (mùa MY, GK, OVR 136, Việt Nam, CSA vàng GK Bắt bài Sút xa, team color Real) — 2026-12-19
- [202612190021_fco_custom_card_athu.sql](migrations/202612190021_fco_custom_card_athu.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4913 ATHU (mùa MY, ST, OVR 132, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color Real) — 2026-12-19

## 20/12/2026 (13 file)

- [202612200001_fco_topup_fc_user_reset.sql](migrations/202612200001_fco_topup_fc_user_reset.sql): RESET MỐC KHUYẾN MÃI FC NẠP TÍCH LUỸ RIÊNG TỪNG NGƯỜI
- [202612200002_fco_tcss_draft_uncapped.sql](migrations/202612200002_fco_tcss_draft_uncapped.sql): TUYỂN CHỌN SIÊU SAO: thẻ chọn được NGOÀI TRẦN tổng giá trị
- [202612200003_fco_glxh_balance.sql](migrations/202612200003_fco_glxh_balance.sql): GLXH cân bằng lại (2026-12-20, người dùng). Chạy SAU 202612200002_fco_tcss_draft_uncapped.sql. Chạy lại được
- [202612200004_fco_custom_card_cu_emm.sql](migrations/202612200004_fco_custom_card_cu_emm.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4914 Cu Emm (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color Real) — 2026-12-20
- [202612200005_fco_custom_card_costacurta.sql](migrations/202612200005_fco_custom_card_costacurta.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4915 Alessandro Costacurta (mùa EL, CB, OVR 136, Ý, CSA vàng Siêu đánh chặn, team color Real) —…
- [202612200006_fco_custom_card_doraemon.sql](migrations/202612200006_fco_custom_card_doraemon.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4916 Doraemon (mùa MY, RB, OVR 132, Việt Nam, CSA vàng Chặn đà tấn công, team color MU) — 2026-12-20
- [202612200007_fco_custom_card_phan_dinh_tung.sql](migrations/202612200007_fco_custom_card_phan_dinh_tung.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4917 Phan Đình Tùng (mùa MY, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ) — 2026-12-20
- [202612200008_fco_custom_card_candy.sql](migrations/202612200008_fco_custom_card_candy.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4918 Candy (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt) — 2026-12-20
- [202612200009_fco_custom_card_n_tungr.sql](migrations/202612200009_fco_custom_card_n_tungr.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4919 N.Tungr (mùa DB, ST, OVR 130, Việt Nam, CSA vàng Sát thủ băng cắt) — 2026-12-20
- [202612200010_fco_custom_card_chip.sql](migrations/202612200010_fco_custom_card_chip.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4920 Chip (mùa MY, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám) — 2026-12-20
- [202612200011_fco_custom_card_thanhh.sql](migrations/202612200011_fco_custom_card_thanhh.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4921 Thànhh (mùa EL, ST, OVR 130, Việt Nam, CSA vàng Ảo thuật gia) — 2026-12-20
- [202612200012_fco_custom_card_truong_con.sql](migrations/202612200012_fco_custom_card_truong_con.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4922 Trường con (mùa JUVENTUS, CB, OVR 135, Việt Nam, CSA vàng Chặn đà tấn công) — 2026-12-20
- [202612200013_fco_custom_card_nha_vy.sql](migrations/202612200013_fco_custom_card_nha_vy.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4923 Nha Vy (mùa EL, CAM, OVR 130, Việt Nam, CSA vàng Ảo thuật gia) — 2026-12-20

## 21/12/2026 (3 file)

- [202612210001_fco_trait_picks.sql](migrations/202612210001_fco_trait_picks.sql): Chỉ số ẩn tự chọn
- [202612210002_fco_tcss_draft_itm.sql](migrations/202612210002_fco_tcss_draft_itm.sql): TUYỂN CHỌN SIÊU SAO: lỗi "không tuyển chọn được"
- [202612210003_fco_protect_daily_limit.sql](migrations/202612210003_fco_protect_daily_limit.sql): BẢO VỆ NÂNG CẤP BẰNG BP: tối đa 20 lần / ngày / tài khoản

## 22/12/2026 (10 file)

- [202612220001_fco_protect_daily_limit_off.sql](migrations/202612220001_fco_protect_daily_limit_off.sql): GỠ giới hạn Bảo vệ nâng cấp bằng BP 20 lần / ngày (202612210003_fco_protect_daily_limit.sql) — người dùng 2026-12-22: "đưa trở lại bth đã"
- [202612220002_fco_bp_div32.sql](migrations/202612220002_fco_bp_div32.sql): Chia mọi số BP cho 32
- [202612220003_fco_mkt_no_system_high_group.sql](migrations/202612220003_fco_mkt_no_system_high_group.sql): KẾT QUẢ CUỐI: hệ thống không bán NHÓM 3 từ +5 và mọi cầu thủ từ +14 (nhóm 2 đã mở bán lại, xem dưới);
- [202612220004_fco_protect_daily_counter.sql](migrations/202612220004_fco_protect_daily_counter.sql): Khôi phục bộ đếm hiển thị sau 202612220001; KHÔNG bật lại giới hạn 20 lần
- [202612220004_fco_season_ucl25.sql](migrations/202612220004_fco_season_ucl25.sql): Mùa 25UCL (25 UEFA CHAMPIONS LEAGUE, mã FC Online 856, người dùng 2026-12-22): 361 thẻ id 4924–5284 (scripts/data/ucl25.csv, scripts/import-ucl25.py;
- [202612220005_fco_upgrade_rates.sql](migrations/202612220005_fco_upgrade_rates.sql): TỈ LỆ ĐẬP THẺ +14 TRỞ LÊN CHỈNH TỪ TRANG QUẢN TRỊ
- [202612220006_fco_upgrade_boost_100.sql](migrations/202612220006_fco_upgrade_boost_100.sql): HỆ SỐ ĐẬP THẺ RIÊNG TỪNG TÀI KHOẢN: tối đa 10 → 100
- [202612220007_fco_season_fac.sql](migrations/202612220007_fco_season_fac.sql): Mùa FAC (FOOTBALL ASSOCIATION CHAMPIONS, mã FC Online 852, người dùng 2026-12-22): 191 thẻ id 5285–5475 (scripts/data/fac.csv, scripts/import-fac.py;
- [202612220008_fco_gold_14.sql](migrations/202612220008_fco_gold_14.sql): Thẻ +14 trở lên có thêm 1 ô CSA vàng tự chọn, mọi mùa
- [202612220009_fco_season_ty26n.sql](migrations/202612220009_fco_season_ty26n.sql): Mùa 26TY-N (26 TOTY NOMINEE, mã FC Online 855, người dùng 2026-12-22): 77 thẻ id 5476–5552 (scripts/data/ty26n.csv, scripts/import-ty26n.py;

## 23/12/2026 (11 file)

- [202612230001_fco_mkt_sys_buy_old_price.sql](migrations/202612230001_fco_mkt_sys_buy_old_price.sql): HỆ THỐNG MUA THẺ CỦA 34 MÙA VỪA NÂNG OVR THEO GIÁ TRƯỚC KHI NÂNG
- [202612230002_fco_mkt_hold_sell.sql](migrations/202612230002_fco_mkt_hold_sell.sql): TREO BÁN CHO 34 MÙA VỪA NÂNG OVR
- [202612230003_fco_mkt_old_cards_system_only.sql](migrations/202612230003_fco_mkt_old_cards_system_only.sql): THẺ CÓ TỪ TRƯỚC KHI NÂNG OVR: KHÔNG GIAO DỊCH VỚI NGƯỜI CHƠI
- [202612230004_fco_imperial.sql](migrations/202612230004_fco_imperial.sql): Hạng IMPERIAL
- [202612230005_fco_protect_limit_10.sql](migrations/202612230005_fco_protect_limit_10.sql): Bảo vệ nâng cấp bằng BP: mức gốc 10 lượt / ngày
- [202612230006_fco_protect_tier_bonus.sql](migrations/202612230006_fco_protect_tier_bonus.sql): Lượt bảo vệ nâng cấp bằng BP mỗi ngày theo hạng tài khoản
- [202612230007_fco_ranked_gold_traits.sql](migrations/202612230007_fco_ranked_gold_traits.sql): GLXH: chỉ số ẩn (CSA) vàng có tác dụng thật vào kết quả
- [202612230008_fco_upgrade_leap.sql](migrations/202612230008_fco_upgrade_leap.sql): Nhảy bậc khi đập thẻ
- [202612230009_fco_upgrade_leap_clone.sql](migrations/202612230009_fco_upgrade_leap_clone.sql): Nhảy bậc cần phôi là chính cầu thủ đó
- [202612230010_fco_ranked_real_stats.sql](migrations/202612230010_fco_ranked_real_stats.sql): GLXH dùng CHỈ SỐ THẬT của từng thẻ
- [202612230011_fco_season_bluelock.sql](migrations/202612230011_fco_season_bluelock.sql): Mùa BLUE LOCK (mùa độc quyền TFC VIP, người dùng 2026-12-23: ảnh gói + danh sách 102 cầu thủ, "chỉ tối đa mức +1 là 139")

## 24/12/2026 (23 file)

- [202612240001_fco_upgrade_log.sql](migrations/202612240001_fco_upgrade_log.sql): Nhật ký đập thẻ
- [202612240002_fco_ranked_tier_prizes.sql](migrations/202612240002_fco_ranked_tier_prizes.sql): MỨC QUÀ LÊN BẬC GLXH MỚI
- [202612240003_fco_ranked_weekly.sql](migrations/202612240003_fco_ranked_weekly.sql): GLXH Cấm mùa. Chạy sau 202612240002_fco_ranked_tier_prizes.sql
- [202612240004_fco_ranked_ten_bans.sql](migrations/202612240004_fco_ranked_ten_bans.sql): GLXH Cấm mùa: 10 mùa mỗi tuần. Chạy sau 202612240003_fco_ranked_weekly.sql
- [202612240005_fco_ranked_fifteen_bans.sql](migrations/202612240005_fco_ranked_fifteen_bans.sql): GLXH Cấm mùa: 15 mùa mỗi tuần. Chạy sau 202612240003_fco_ranked_weekly.sql (đã hay chưa chạy 202612240004_fco_ranked_ten_bans.sql đều được)
- [202612240006_fco_ranked_twenty_bans.sql](migrations/202612240006_fco_ranked_twenty_bans.sql): GLXH Cấm mùa: 20 mùa mỗi tuần. Chạy sau 202612240003_fco_ranked_weekly.sql (đã hay chưa chạy 202612240004_fco_ranked_ten_bans.sql,
- [202612240007_fco_ranked_v2_name.sql](migrations/202612240007_fco_ranked_v2_name.sql): Đổi tên chế độ "GLXH Cấm mùa" thành "GLXH 2.0"
- [202612240008_fco_rank_top5_prizes.sql](migrations/202612240008_fco_rank_top5_prizes.sql): Quà đua BXH GLXH / GLXH 2.0 / Penalty mỗi đợt: Top 1–5 = 7.000 / 6.000 / 5.000 / 4.000 / 3.000 FC
- [202612240009_fco_pack_odds.sql](migrations/202612240009_fco_pack_odds.sql): QUẢN LÝ TỶ LỆ MỞ THẺ
- [202612240010_fco_custom_protect_fee.sql](migrations/202612240010_fco_custom_protect_fee.sql): Thu phí Bảo vệ nâng cấp cho thẻ riêng sự kiện Tạo thẻ
- [202612240011_fco_tcss_end.sql](migrations/202612240011_fco_tcss_end.sql): Ẩn sự kiện Tuyển chọn siêu sao để chuẩn bị sự kiện "Thăng cấp đỉnh cao"
- [202612240012_fco_tcdc.sql](migrations/202612240012_fco_tcdc.sql): SỰ KIỆN THĂNG CẤP ĐỈNH CAO — MÁY CHỦ
- [202612240013_fco_squad_board_refresh.sql](migrations/202612240013_fco_squad_board_refresh.sql): BXH GIÁ TRỊ ĐỘI HÌNH TỰ CẬP NHẬT
- [202612240014_fco_mkt_stale_buys.sql](migrations/202612240014_fco_mkt_stale_buys.sql): LỆNH ĐẶT MUA THEO GIÁ MỚI
- [202612240015_fco_bp_div100.sql](migrations/202612240015_fco_bp_div100.sql): BP: ĐỔI MỨC GIẢM TỪ 32 LẦN LÊN 100 LẦN
- [202612240016_fco_tcdc_ring_bp_x2.sql](migrations/202612240016_fco_tcdc_ring_bp_x2.sql): Thăng cấp đỉnh cao: BP ở 8 ô quanh bàn (8 cấp, 25 ô) GẤP ĐÔI, theo yêu cầu 2026-12-24. Ô gói thẻ, ô FC, tỷ lệ trúng, quà mốc, Shop,
- [202612240017_fco_tcdc_ms_bp_x2.sql](migrations/202612240017_fco_tcdc_ms_bp_x2.sql): Thăng cấp đỉnh cao: BP trong quà mốc tích lũy (mốc 10 – 1.200 điểm, 61 phần quà) GẤP ĐÔI, theo yêu cầu 2026-12-24. Gồm luôn BP 8 ô quanh bàn gấp đôi…
- [202612240018_fco_tcdc_points.sql](migrations/202612240018_fco_tcdc_points.sql): Thăng cấp đỉnh cao: hạ xác suất các ô nhiều điểm để 1 vòng 1.300 điểm tốn khoảng 14.000 – 15.000 FC
- [202612240019_fco_tcdc_one_jackpot.sql](migrations/202612240019_fco_tcdc_one_jackpot.sql): Thăng cấp đỉnh cao: một lần bấm quay (1 / 10 / 50 / 100 lượt) chỉ trúng tối đa MỘT giải Jackpot — đã trúng Mini thì không trúng Giải đặc biệt và…
- [202612240020_fco_jackpot_faster.sql](migrations/202612240020_fco_jackpot_faster.sql): Quỹ Jackpot FC chung tự tăng nhanh gần gấp đôi
- [202612240021_fco_custom_min_bar.sql](migrations/202612240021_fco_custom_min_bar.sql): Thẻ riêng (sự kiện Tạo thẻ) cần ít nhất 1 vạch năng lượng (20%) mới đập được
- [202612240022_fco_ranked_price_shift.sql](migrations/202612240022_fco_ranked_price_shift.sql): GLXH: đội có cầu thủ giá cao hơn thì tỉ lệ thắng nhỉnh hơn một chút
- [202612240023_fco_bp_div32_fast.sql](migrations/202612240023_fco_bp_div32_fast.sql): Chia BP cho 32, bản nhanh — chạy THAY CHO 202612220002, đúng ở vị trí của file đó
- [202612240024_fco_bp_div100_fast.sql](migrations/202612240024_fco_bp_div100_fast.sql): Giảm BP lên 100 lần, bản nhanh — chạy THAY CHO 202612240015, đúng ở vị trí của file đó
- [202612240025_fco_mkt_buys_expire.sql](migrations/202612240025_fco_mkt_buys_expire.sql): Chợ: lệnh đặt mua chưa khớp tự hoàn BP mỗi kỳ đổi giá (2 giờ)
- [202612240026_fco_missing_bundle.sql](migrations/202612240026_fco_missing_bundle.sql): Gộp 25 file máy chủ thật còn thiếu ngày 24/12 — chạy THAY cho cả danh sách, không chạy lẻ từng file
- [202612240027_fco_tcdc_race.sql](migrations/202612240027_fco_tcdc_race.sql): Đua top Thăng cấp đỉnh cao 2 đợt, Top 10 theo điểm kiếm trong đợt
- [202612240028_fco_tcdc_race_rewards.sql](migrations/202612240028_fco_tcdc_race_rewards.sql): Quà Top 1–10 Đua top Thăng cấp đỉnh cao (chạy sau khi Đồng bộ dữ liệu có gói tdt-*)
- [202612240029_fco_change_password.sql](migrations/202612240029_fco_change_password.sql): Nút Đổi mật khẩu ở Cài đặt (admin cần mã Google Authenticator)
- [202612240030_fco_session_pages.sql](migrations/202612240030_fco_session_pages.sql): Đăng nhập trang nạp / Quản trị không còn đẩy game ra (chạy sau 0026 và 0029)

## 25/12/2026 (8 file)

- [202612250001_fco_tcdc_chance_jackpot.sql](migrations/202612250001_fco_tcdc_chance_jackpot.sql): Thăng cấp đỉnh cao: Thẻ cơ hội trúng Giải đặc biệt / Giải mini hiện và trả đúng số FC (hết lỗi 0 FC)
- [202612250002_fco_session_pages_fix.sql](migrations/202612250002_fco_session_pages_fix.sql): Đặt lại luật phiên: vào trang nạp không bị out khỏi game (gồm 0030, chạy sau 0026)
- [202612250003_fco_mycard_requests.sql](migrations/202612250003_fco_mycard_requests.sql): Sự kiện Tạo thẻ: người chơi điền thông tin + gửi ảnh ngay trên trang, admin nhận ở Quản trị → Tạo thẻ riêng
- [202612250004_fco_mycard_team_color.sql](migrations/202612250004_fco_mycard_team_color.sql): Sự kiện Tạo thẻ: mẫu thông tin có thêm team color CLB + quốc gia
- [202612250005_fco_protect_limit_20.sql](migrations/202612250005_fco_protect_limit_20.sql): Bảo vệ nâng cấp bằng BP: mức gốc 10 → 20 lượt / ngày
- [202612250006_fco_ranked_ovr_favor.sql](migrations/202612250006_fco_ranked_ovr_favor.sql): GLXH + GLXH 2.0: đội OVR cao hơn thắng nhiều hơn, bớt thua đội máy (chạy sau 202612240022)
- [202612250007_fco_ranked_ovr_favor_2.sql](migrations/202612250007_fco_ranked_ovr_favor_2.sql): GLXH + GLXH 2.0: tăng thêm tỉ lệ thắng cho đội OVR cao hơn (đã gồm 0006)
- [202612250008_fco_anniv_names.sql](migrations/202612250008_fco_anniv_names.sql): Mùa kỷ niệm TFC VIP: người chơi nhập tên cầu thủ muốn thêm, admin xem tên HLV + Gmail và bật / tắt nhập

## 26/12/2026 (22 file)

- [202612260001_fco_save_settings_guard.sql](migrations/202612260001_fco_save_settings_guard.sql): Chặn bản lưu có mục cài đặt sai kiểu (lỗi "Bản lưu trên máy chủ không hợp lệ"), ghi người gửi vào sổ Chống gian lận
- [202612260002_fco_feedback.sql](migrations/202612260002_fco_feedback.sql): Nút Góp ý cạnh hộp quà: người chơi gửi góp ý / báo lỗi, admin xem ở Quản trị → Góp ý
- [202612260003_fco_feedback_anniv.sql](migrations/202612260003_fco_feedback_anniv.sql): GỘP nhập tên cầu thủ mùa mới (202612250008) + góp ý (202612260002); chạy file này thì khỏi chạy hai file kia
- [202612260004_fco_mkt_old_cards_to_players.sql](migrations/202612260004_fco_mkt_old_cards_to_players.sql): Thẻ có từ trước khi nâng OVR bán được cho người chơi khác, theo giá cũ (cần 202612230003 trước)
- [202612260005_fco_inv_open_room.sql](migrations/202612260005_fco_inv_open_room.sql): Mở nhiều gói: số thẻ tối đa theo chỗ trống của kho (cần 202612060007 + 202612240009 trước)
- [202612260006_fco_naruto_no_system_sale.sql](migrations/202612260006_fco_naruto_no_system_sale.sql): (đã bị 202612260007 thay, bỏ qua) Mùa NARUTO: hệ thống không bán ở cấp nào
- [202612260007_fco_naruto_system_sale_133.sql](migrations/202612260007_fco_naruto_system_sale_133.sql): Mùa NARUTO: hệ thống bán +1…+13 cầu thủ OVR +1 từ 133 trở xuống (cần 202612220003 trước)
- [202612260008_fco_custom_card_florentino_perez.sql](migrations/202612260008_fco_custom_card_florentino_perez.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5655 Florentino Pérez (mùa PXR, ST, OVR 136, Tây Ban Nha, CSA vàng Bậc thầy chạy chỗ)
- [202612260009_fco_custom_card_banh_bao.sql](migrations/202612260009_fco_custom_card_banh_bao.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5656 Bánh bao (mùa PXR, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
- [202612260010_fco_custom_card_r_gullit.sql](migrations/202612260010_fco_custom_card_r_gullit.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5657 R. Gullit (mùa MY, ST, OVR 136, Hà Lan, CSA vàng Sát thủ băng cắt)
- [202612260011_fco_custom_card_hoang_bao.sql](migrations/202612260011_fco_custom_card_hoang_bao.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5658 Hoàng Bảo (mùa MY, ST, OVR 132, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
- [202612260012_fco_custom_card_patrick.sql](migrations/202612260012_fco_custom_card_patrick.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5659 Patrick (mùa PXR, GK, OVR 136, Tây Ban Nha, CSA vàng GK Bắt bài Sút xa)
- [202612260013_fco_custom_card_mohamed_thanhkha.sql](migrations/202612260013_fco_custom_card_mohamed_thanhkha.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5660 Mohamed ThanhKha (mùa PXR, ST, OVR 130, Ả Rập Xê Út, CSA vàng Bậc thầy chạy chỗ)
- [202612260014_fco_custom_card_gwen.sql](migrations/202612260014_fco_custom_card_gwen.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5661 Gwen (mùa EL, CAM, OVR 136, Việt Nam, CSA vàng Nhạc trưởng)
- [202612260015_fco_custom_card_ahri.sql](migrations/202612260015_fco_custom_card_ahri.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5662 Ahri (mùa EL, RB, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc)
- [202612260016_fco_custom_card_luu_quoc_anh.sql](migrations/202612260016_fco_custom_card_luu_quoc_anh.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5663 Lưu Quốc Anh (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt)
- [202612260017_fco_mycard_universal_136.sql](migrations/202612260017_fco_mycard_universal_136.sql): Sự kiện "Tạo thẻ cầu thủ của bạn": vé vạn năng giới hạn OVR (+1) tối đa 136 (trước đây không giới hạn)
- [202612260018_fco_custom_card_duc_cris.sql](migrations/202612260018_fco_custom_card_duc_cris.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5664 Đức Cris (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
- [202612260019_fco_custom_card_tran_binh_prime.sql](migrations/202612260019_fco_custom_card_tran_binh_prime.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5665 Trần Bình Prime (mùa PXR, LW, OVR 132, Việt Nam, CSA vàng Ảo thuật gia)
- [202612260020_fco_custom_card_mck.sql](migrations/202612260020_fco_custom_card_mck.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5666 MCK (mùa ITM, GK, OVR 132, Việt Nam, CSA vàng Phản ứng nhanh (GK))
- [202612260021_fco_custom_card_lelouch.sql](migrations/202612260021_fco_custom_card_lelouch.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5667 Lelouch -Vi Britannia (mùa PXR, CAM, OVR 132, Đức, CSA vàng Ảo thuật gia)
- [202612260022_fco_custom_card_dyadia.sql](migrations/202612260022_fco_custom_card_dyadia.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5668 Dyadia (mùa MY, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)

## 27/12/2026 (22 file)

- [202612270001_fco_custom_card_phung_khanh_linh.sql](migrations/202612270001_fco_custom_card_phung_khanh_linh.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5669 Phùng Khánh Linh (mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm)
- [202612270002_fco_custom_card_keria.sql](migrations/202612270002_fco_custom_card_keria.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5670 Keria (mùa PXR, CM, OVR 132, Hàn Quốc, CSA vàng Chặn đà tấn công)
- [202612270003_fco_custom_card_van_trong_lw.sql](migrations/202612270003_fco_custom_card_van_trong_lw.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5671 Văn Trọng (mùa PXR, LW, OVR 125, Việt Nam, CSA vàng Siêu Bứt Tốc)
- [202612270004_fco_custom_card_su_tu_nha.sql](migrations/202612270004_fco_custom_card_su_tu_nha.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5672 sử tử nhà (mùa PXR, GK, OVR 136, Việt Nam, CSA vàng Phản ứng nhanh (GK))
- [202612270005_fco_custom_card_su_tu_nha_name.sql](migrations/202612270005_fco_custom_card_su_tu_nha_name.sql): Đổi tên thẻ riêng 5672 thành "sư tử nhà" (thay cho 202612270004, chạy một mình cũng đủ)
- [202612270006_fco_goat_hide.sql](migrations/202612270006_fco_goat_hide.sql): Ẩn sự kiện G.O.A.T: tắt công tắc quay trên máy chủ
- [202612270007_fco_protect_no_limit.sql](migrations/202612270007_fco_protect_no_limit.sql): Bỏ hẳn giới hạn lượt Bảo vệ nâng cấp bằng BP mỗi ngày (thay 202612230005, 202612230006, 202612250005)
- [202612270008_fco_custom_protect_free.sql](migrations/202612270008_fco_custom_protect_free.sql): Miễn phí Bảo vệ nâng cấp cho thẻ đặc biệt (thẻ riêng) + hoàn BP bảo vệ đã trả ngày 27/12 vào hộp quà (cần 202612240001 + 202612240010 trước)
- [202612270009_fco_custom_protect_2bars.sql](migrations/202612270009_fco_custom_protect_2bars.sql): Thẻ đặc biệt (thẻ riêng) dưới 2 vạch năng lượng thì không được Bảo vệ nâng cấp
- [202612270010_fco_custom_card_g_muller.sql](migrations/202612270010_fco_custom_card_g_muller.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5673 G. Müller (mùa PXR, ST, OVR 130, Đức, CSA vàng Sát thủ băng cắt)
- [202612270011_fco_album.sql](migrations/202612270011_fco_album.sql): Sổ sưu tầm: mở pack 10 lá bài 5 độ hiếm, đủ trang nhận quà, đổi bài giữa người chơi (đang TẮT, chưa có lá bài và quà)
- [202612270012_fco_album_trade_confirm.sql](migrations/202612270012_fco_album_trade_confirm.sql): Sổ sưu tầm, đổi bài bản mới: đăng tin tìm lá thiếu, đổi nhiều lá dư, hai bên xác nhận, lưu lịch sử (chạy sau 202612270011)
- [202612270013_fco_album_secret.sql](migrations/202612270013_fco_album_secret.sql): Sổ sưu tầm, độ hiếm thứ 6 Secret (0,05% mỗi lá), che danh tính lá chưa sở hữu (chạy sau 202612270012)
- [202612270014_fco_custom_card_michu.sql](migrations/202612270014_fco_custom_card_michu.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5674 Michu (mùa PXR, LW, OVR 136, Tây Ban Nha, CSA vàng Bậc thầy chạy chỗ)
- [202612270015_fco_custom_card_tran_ha_linh.sql](migrations/202612270015_fco_custom_card_tran_ha_linh.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5675 Trần Hà Linh (mùa PXR, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám)
- [202612270016_fco_custom_card_p_cam.sql](migrations/202612270016_fco_custom_card_p_cam.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5676 P.Cam (mùa DB, CB, OVR 130, Việt Nam, CSA vàng Siêu đánh chặn)
- [202612270017_fco_custom_card_nobita.sql](migrations/202612270017_fco_custom_card_nobita.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5677 NOBITA (mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Siêu đánh chặn)
- [202612270018_fco_custom_card_cha_gia.sql](migrations/202612270018_fco_custom_card_cha_gia.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5678 Cha Già (mùa PXR, ST, OVR 136, Hàn Quốc, CSA vàng Sát thủ băng cắt)
- [202612270019_fco_custom_card_e_cambiasso.sql](migrations/202612270019_fco_custom_card_e_cambiasso.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5679 E. Cambiasso (mùa PXR, CDM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm)
- [202612270020_fco_custom_card_gia_cat_luong.sql](migrations/202612270020_fco_custom_card_gia_cat_luong.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5680 Gia Cát Lượng (mùa TKL, CAM, OVR 130, Trung Quốc, CSA vàng Bậc thầy chạy chỗ)
- [202612270021_fco_custom_card_acheron.sql](migrations/202612270021_fco_custom_card_acheron.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5681 Acheron (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt)
- [202612270022_fco_ranked_v2_ovr_cap.sql](migrations/202612270022_fco_ranked_v2_ovr_cap.sql): GLXH 2.0 chỉ ghép đối thủ hơn tối đa 3 OVR, không có ai thì gặp đội máy (GLXH thường không đổi)

## 28/12/2026 (5 file)

- [202612280001_fco_topup_race_final_bl.sql](migrations/202612280001_fco_topup_race_final_bl.sql): Top Đặc Huấn, chặng Tổng kết đổi quà sang gói BL chỉ định (+8) cho Top 1–10 (chạy sau khi đưa bản game mới lên + Đồng bộ dữ liệu, trước 0h 01/01/2027) — đã thay bằng 202612300013, không cần chạy
- [202612280002_fco_ranked_squad_value_bonus.sql](migrations/202612280002_fco_ranked_squad_value_bonus.sql): GLXH + GLXH 2.0, đội hình chính có tổng BP lớn hơn được cộng thêm tối đa 10% tỉ lệ thắng (chạy sau 202612240022 và 202612250007) — đã thay bằng 202612290003, không cần chạy
- [202612280003_fco_ranked_squad_value_bonus_20.sql](migrations/202612280003_fco_ranked_squad_value_bonus_20.sql): GLXH + GLXH 2.0, nâng phần cộng cho đội hình chính nhiều BP hơn lên tối đa 20% tỉ lệ thắng (đã gồm 202612280002, chạy một mình là đủ) — đã thay bằng 202612290003, không cần chạy
- [202612280004_fco_ranked_squad_value_bonus_50.sql](migrations/202612280004_fco_ranked_squad_value_bonus_50.sql): GLXH + GLXH 2.0, đội hình chính nhiều BP hơn được cộng tối đa 50% tỉ lệ thắng, càng chênh càng cộng nhiều (đã gồm 202612280002 + 0003, chạy một mình là đủ) — đã thay bằng 202612290003, không cần chạy
- [202612280005_fco_ranked_ovr_half.sql](migrations/202612280005_fco_ranked_ovr_half.sql): GLXH + GLXH 2.0, giảm một nửa phần tỉ lệ thắng do chênh OVR (đã gồm 202612250007; chạy trước hay sau 202612280004 đều được) — đã thay bằng 202612290002, không cần chạy

## 29/12/2026 (14 file)

- [202612290001_fco_ranked_ovr_third.sql](migrations/202612290001_fco_ranked_ovr_third.sql): GLXH + GLXH 2.0, ảnh hưởng của chênh OVR còn 1/3 so với bảng gốc (đã gồm 202612250007 + 202612280005; chạy trước hay sau 202612280004 đều được) — đã thay bằng 202612290002, không cần chạy
- [202612290002_fco_ranked_ovr_sixth.sql](migrations/202612290002_fco_ranked_ovr_sixth.sql): GLXH + GLXH 2.0, ảnh hưởng của chênh OVR còn 1/6 so với bảng gốc (đã gồm 202612250007, 202612280005, 202612290001; chạy trước hay sau 202612280004 đều được) — đã thay bằng 202701010002
- [202612290003_fco_ranked_squad_value_bonus_70.sql](migrations/202612290003_fco_ranked_squad_value_bonus_70.sql): GLXH + GLXH 2.0, đội hình chính nhiều BP hơn được cộng tối đa 70% tỉ lệ thắng, càng chênh càng cộng nhiều (đã gồm 202612280002 + 0003 + 0004, chạy một mình là đủ; chạy trước hay sau 202612290002 đều được)
- [202612290004_fco_custom_card_garnacho.sql](migrations/202612290004_fco_custom_card_garnacho.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5682 A. Garnacho (mùa NARUTO, CAM, OVR 132, Argentina, CSA vàng Bậc thầy chạy chỗ)
- [202612290005_fco_custom_card_truc_linh.sql](migrations/202612290005_fco_custom_card_truc_linh.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5683 Trúc Linh (mùa PXR, LW, OVR 134, Việt Nam, CSA vàng Siêu Bứt Tốc)
- [202612290006_fco_custom_card_tlinh.sql](migrations/202612290006_fco_custom_card_tlinh.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5684 Tlinh (mùa PXR, RW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc)
- [202612290007_fco_custom_card_wxrdie.sql](migrations/202612290007_fco_custom_card_wxrdie.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5685 WXRDIE (mùa EL, CDM, OVR 130, Việt Nam, CSA vàng Siêu Bứt Tốc)
- [202612290008_fco_custom_card_khai.sql](migrations/202612290008_fco_custom_card_khai.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5686 Khai (mùa PXR, RW, OVR 134, Pháp, CSA vàng Bậc thầy chạy chỗ)
- [202612290009_fco_custom_card_lunin.sql](migrations/202612290009_fco_custom_card_lunin.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5687 A. Lunin (mùa PXR, GK, OVR 136, Ukraine, CSA vàng GK áp đảo không chiến)
- [202612290010_fco_custom_card_quoc_diu.sql](migrations/202612290010_fco_custom_card_quoc_diu.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5688 Quốc Dịu (mùa PXR, RW, OVR 130, Việt Nam, CSA vàng Chuyên gia vô lê)
- [202612290011_fco_custom_card_x_dao.sql](migrations/202612290011_fco_custom_card_x_dao.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5689 X Đạo (mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chủ Động Cản Phá)
- [202612290012_fco_custom_card_chang_beo_mien_tay.sql](migrations/202612290012_fco_custom_card_chang_beo_mien_tay.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5690 Chàng béo quê miền Tây (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
- [202612290013_fco_custom_card_a_long.sql](migrations/202612290013_fco_custom_card_a_long.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5691 A Long (mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm)
- [202612290014_fco_custom_card_giang_ca_thot.sql](migrations/202612290014_fco_custom_card_giang_ca_thot.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5692 Giang Cà Thọt (mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc)

## 30/12/2026 (18 file)

- [202612300001_fco_tfc.sql](migrations/202612300001_fco_tfc.sql): Tiền tệ TFC: số dư + sổ ghi trên máy chủ, đổi 100 FC = 1 TFC (một chiều)
- [202612300002_fco_album_tfc.sql](migrations/202612300002_fco_album_tfc.sql): Sổ sưu tầm: pack chỉ mua bằng TFC, 100 TFC một pack (chạy sau 202612300001 và các file Sổ sưu tầm)
- [202612300005_fco_album_catalog.sql](migrations/202612300005_fco_album_catalog.sql): Sổ sưu tầm: danh mục 32 chủ đề, 470 lá (ảnh WebP), quà đủ bộ 5.000 / 50.000 FC, kho ảnh lá Secret (chạy sau 202612270013). Sau đó tải ảnh + phim Secret lên bucket album-secret rồi chạy file riêng private/album-secret/so-suu-tam-secret.sql
- [202612300006_fco_album_gear.sql](migrations/202612300006_fco_album_gear.sql): Sổ sưu tầm: gắn lá bài cho cầu thủ / đội hình để tăng OVR, tối đa +5, tính vào GLXH + GLXH 2.0 (chạy sau 202612300005 và các file GLXH)
- [202612300007_fco_album_odds.sql](migrations/202612300007_fco_album_odds.sql): Sổ sưu tầm: giảm nhẹ tỉ lệ Epic / Legendary / Secret trong pack (ĐÃ THAY bằng 202612300012, bỏ qua)
- [202612300008_fco_album_rewards_up.sql](migrations/202612300008_fco_album_rewards_up.sql): Sổ sưu tầm: quà đủ bộ 10.000 FC mỗi chủ đề, chủ đề bí mật 70.000 FC (ĐÃ THAY bằng 202612300010, bỏ qua)
- [202612300009_fco_album_mission_ranked.sql](migrations/202612300009_fco_album_mission_ranked.sql): Sổ sưu tầm: nhiệm vụ treo GLXH, 10 trận = 1 pack, tối đa 10 pack mỗi ngày (chạy sau 202612270011)
- [202612300010_fco_album_rewards_secret_50k.sql](migrations/202612300010_fco_album_rewards_secret_50k.sql): Sổ sưu tầm: quà đủ bộ 10.000 FC mỗi chủ đề, chủ đề bí mật 50.000 FC (thay 202612300008, chạy sau 202612300005)
- [202612300011_fco_album_mission_ranked_5.sql](migrations/202612300011_fco_album_mission_ranked_5.sql): Sổ sưu tầm: nhiệm vụ treo GLXH còn tối đa 5 pack mỗi ngày (chạy sau 202612300009)
- [202612300012_fco_album_odds_secret.sql](migrations/202612300012_fco_album_odds_secret.sql): Sổ sưu tầm: tỉ lệ pack, Secret còn 0,02% mỗi lá (thay 202612300007, chạy sau 202612270013)
- [202612300013_fco_topup_race_final_bl_keep.sql](migrations/202612300013_fco_topup_race_final_bl_keep.sql): Top Đặc Huấn, chặng Tổng kết: chỉ đổi gói MY sang gói BL chỉ định (+8), giữ gói IP + TSUBASA (thay 202612280001; chạy sau khi Đồng bộ dữ liệu, trước 0h 01/01/2027)
- [202612300014_fco_album_open.sql](migrations/202612300014_fco_album_open.sql): Sổ sưu tầm: MỞ cho người chơi (chạy cuối cùng; tự kiểm tra, thiếu file nào thì báo tên và không mở)
- [202612300015_fco_album_gear_repair.sql](migrations/202612300015_fco_album_gear_repair.sql): Sổ sưu tầm: sửa lỗi không gắn được thẻ khi đã chạy lại 202612270011–0013 (chạy sau cùng, chạy lại ba file đó thì chạy lại file này)
- [202612300016_fco_album_trade_5.sql](migrations/202612300016_fco_album_trade_5.sql): Sổ sưu tầm: giới hạn 5 lần đổi bài mỗi ngày (trước 10; chạy lại 202612270011 hoặc 0012 thì chạy lại file này)
- [202612300017_fco_tcdc_race_top15.sql](migrations/202612300017_fco_tcdc_race_top15.sql): Thăng cấp đỉnh cao: Đua top thêm Top 11–15 cho Đợt 2 (chạy sau khi Đồng bộ dữ liệu, trước 23h 02/01/2027)
- [202612300018_fco_custom_card_r_james.sql](migrations/202612300018_fco_custom_card_r_james.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5693 R. James (mùa PXR, RB, OVR 134, Anh, CSA vàng Chuyên gia đeo bám)
- [202612300019_fco_topup_tfc.sql](migrations/202612300019_fco_topup_tfc.sql): Trang nạp: nạp TFC bằng tiền, 1.000đ = 10 TFC, admin duyệt như đơn FC (chạy sau 202612300001)
- [202612300020_fco_custom_cards_bay_the.sql](migrations/202612300020_fco_custom_cards_bay_the.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 7 thẻ 5694–5700 (Chipp Yeuu, Lê Minh Quang, Cristiano Đức, P. Evra, Phan Nam, A kiên, Saitakien)

## 31/12/2026 (6 file)

- [202612310001_fco_ranked_weekly_close.sql](migrations/202612310001_fco_ranked_weekly_close.sql): Bỏ GLXH 2.0: máy chủ không nhận trận mới, trận dở và quà đợt đang chạy vẫn chốt (chạy sau 202612240003)
- [202612310002_fco_mycard_rounds.sql](migrations/202612310002_fco_mycard_rounds.sql): Tạo thẻ cầu thủ của bạn: nạp vượt 40.000 FC thì sang vòng mới, tạo thẻ chỉ trừ một vòng và giữ phần dư (chạy sau 202612260017)
- [202612310003_fco_topup_gift_album.sql](migrations/202612310003_fco_topup_gift_album.sql): Quà mốc nạp tích luỹ: thêm loại quà pack Sổ sưu tầm, qua mốc là cộng thẳng vào sổ (chạy sau 202612270011)
- [202612310004_fco_mycard_restore_lost.sql](migrations/202612310004_fco_mycard_restore_lost.sql): Tạo thẻ cầu thủ của bạn: trả lại FC tích luỹ vượt 40.000 đã mất ở lần tạo thẻ gần nhất, mỗi người một lần (chạy sau 202612310002)
- [202612310005_fco_ranked_squad_value_bonus_90.sql](migrations/202612310005_fco_ranked_squad_value_bonus_90.sql): GLXH: đội hình chính nhiều BP hơn được cộng tới 90% tỉ lệ thắng, mỗi lần gấp đôi +25% (thay 202612290003, chạy một mình đủ)
- [202612310006_fco_admin_gift_album.sql](migrations/202612310006_fco_admin_gift_album.sql): Admin tặng quà: thêm loại quà pack Sổ sưu tầm, cho một hoặc nhiều tài khoản, cộng thẳng vào sổ (chạy sau 202612270011)

## 01/01/2027 (14 file)

- [202701010001_fco_admin_recall_bp.sql](migrations/202701010001_fco_admin_recall_bp.sql): Admin thu hồi BP của một hoặc nhiều tài khoản, có lý do và lịch sử; không ghi oan nghi vấn cho người đang online (chạy sau 202611140010)
- [202701010002_fco_ranked_ovr_twelfth.sql](migrations/202701010002_fco_ranked_ovr_twelfth.sql): GLXH: ảnh hưởng của chênh OVR còn 1/12 so với bảng gốc (thay 202612290002; chạy trước hay sau 202612310005 đều được)
- [202701010003_fco_topup_gift_makeup.sql](migrations/202701010003_fco_topup_gift_makeup.sql): Lệnh bù quà mốc nạp cho người đã nạp trước khi đổi quà: xem trước, rồi chạy fco_topup_gift_makeup(true) để phát (chạy sau 202612310003)
- [202701010004_fco_ranked_naruto_half.sql](migrations/202701010004_fco_ranked_naruto_half.sql): GLXH: thẻ mùa NARUTO chỉ tính 50% giá BP khi so giá trị đội hình (chạy sau 202612310005)
- [202701010005_fco_custom_card_van_nghia_naruto.sql](migrations/202701010005_fco_custom_card_van_nghia_naruto.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5701 Văn Nghĩa (mùa NARUTO, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
- [202701010006_fco_custom_card_crazy.sql](migrations/202701010006_fco_custom_card_crazy.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5702 crazy (mùa MY, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
- [202701010007_fco_custom_card_eren_yeager.sql](migrations/202701010007_fco_custom_card_eren_yeager.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5703 Eren Yeager (mùa PXR, ST, OVR 132, Đức, CSA vàng Sát thủ băng cắt)
- [202701010008_fco_custom_card_minh_ha.sql](migrations/202701010008_fco_custom_card_minh_ha.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5704 Minh Hà (mùa PXR, CM, OVR 125, Việt Nam, CSA vàng Ảo thuật gia)
- [202701010009_fco_custom_card_khanh_duy.sql](migrations/202701010009_fco_custom_card_khanh_duy.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5705 Khánh Duy (mùa EL, CM, OVR 132, Việt Nam, CSA vàng Siêu đánh chặn)
- [202701010010_fco_custom_card_francisco_gento.sql](migrations/202701010010_fco_custom_card_francisco_gento.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5706 Francisco Gento (mùa MY, CAM, OVR 136, Việt Nam, CSA vàng Ảo thuật gia)
- [202701010011_fco_custom_card_shin.sql](migrations/202701010011_fco_custom_card_shin.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5707 Shin (mùa PXR, CB, OVR 136, Việt Nam, CSA vàng Siêu đánh chặn)
- [202701010012_fco_custom_card_nguyen.sql](migrations/202701010012_fco_custom_card_nguyen.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5708 Nguyên (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
- [202701010013_fco_custom_card_phuc.sql](migrations/202701010013_fco_custom_card_phuc.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5709 Phúc (mùa DB, CB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám)
- [202701010014_fco_ranked_naruto_quarter.sql](migrations/202701010014_fco_ranked_naruto_quarter.sql): GLXH: thẻ mùa NARUTO chỉ còn tính 25% giá BP khi so giá trị đội hình (thay 202701010004, chạy sau 202612310005)

## 02/01/2027 (5 file)

- [202701020001_fco_rename_3_days.sql](migrations/202701020001_fco_rename_3_days.sql): Đổi tên HLV: mỗi 3 ngày 1 lần, trước là 7 ngày (chạy sau 202611160004)
- [202701020002_fco_custom_cards_bon_the.sql](migrations/202701020002_fco_custom_cards_bon_the.sql): Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4 thẻ 5793–5796 (G. Piqué, Ronaldo, Santiago Bernabéu, Thy Bae)
- [202701020004_fco_penalty_weak_shots.sql](migrations/202701020004_fco_penalty_weak_shots.sql): Penalty: sút lực nhẹ (< 55%) vào giữa khung không còn gần như luôn vào, thủ môn kịp với lại (chạy sau 202612070002)
- [202701020005_fco_stat_duel_board.sql](migrations/202701020005_fco_stat_duel_board.sql): Đấu trí chỉ số: máy chủ ra đề và chấm, BXH Top 30 chốt 23:59 Thứ 4 và Chủ nhật, quà Top 1–5 như GLXH (chạy sau 202612240008 và 202612180003, rồi Đồng bộ dữ liệu)
- [202701020006_fco_stat_duel_speed.sql](migrations/202701020006_fco_stat_duel_speed.sql): Đấu trí chỉ số: chọn đúng được thêm 10 điểm mỗi giây còn lại, trần một ván 3.000 điểm (chạy sau 202701020005)
