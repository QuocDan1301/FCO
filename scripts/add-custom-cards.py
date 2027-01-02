"""Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn" (vé tạo thẻ) — ghép từ ảnh người chơi gửi lên khung mùa có sẵn.

2026-12-10: Nani (id 4836, mùa EL, RW) — ảnh nền đen có huy hiệu MU + chữ ký vàng; người dùng chọn "chỉ bỏ nền đen" (giữ huy hiệu,
người, chữ ký; bỏ ngôi sao Gemini góc phải dưới).

Tách nền: vùng sáng liền lớn nhất (huy hiệu + người + chữ ký) đặc, u2net_human_seg (cv2.dnn) cho mép người, quầng sáng / hạt vàng
giữ theo độ sáng (alpha = (max rgb − 6)/150), rồi khử nền đen khỏi màu (rgb / a).
Ghép thẻ EL: nền = thẻ `base` (giữ cờ / FC / huy hiệu mùa), người cũ xoá bằng khung trống portraits/blank/el.webp; chữ vị trí lấy từ thẻ
`pos`, ô lục giác lương từ thẻ `wage`; ảnh đặt rộng `width` px, tâm x `cx`, đáy `bottom`, cắt theo vùng người của khung trống (mép trái mờ).
Ra: public/assets/el-<id>-card.webp, el-<id>-fx.webp, el-over/<id>.webp, portraits/custom/<slug>.webp (miniface 160, giữ huy hiệu).
2026-12-10: Bao Bao (id 4837, mùa MY, CF, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — ảnh người dùng gửi đã tách nền sẵn (PNG trong suốt).
Thẻ MY dựng y như scripts/import-my.py: khung tĩnh scripts/data/my-frame.png + lớp riêng my-over/<id>.webp (vị trí, lục giác lương, cờ,
logo TFC VIP, logo mùa MY, chân dung 266 px mờ mép phải / dưới); OVR / tên / cấp vẽ bằng HTML. Bố cục + hàm vẽ lấy thẳng từ phần đầu
import-my.py (chạy phần trước "if not CSS_ONLY:" với --cards-only), nên đổi bố cục MY ở đó là thẻ riêng đi theo. Chân dung: ô vuông `face`
(x, y, cạnh) trên ảnh gốc (x âm = chừa trống bên trái, kèm lfade), khuôn như chân dung MY (đỉnh tóc sát mép trên, đầu ~½ ô); mép ảnh co 2 px bỏ viền màu sót của bước tách nền.
Ra: public/assets/my-<id>-card.webp, my-over/<id>.webp, portraits/custom/<slug>.webp (miniface 160).

2026-12-10: Faker (id 4840, mùa NARUTO, ST, OVR 132, Hàn Quốc, CSA vàng Ảo thuật gia) — ảnh chụp có nền: cut_person (u2net), dựng thẻ bằng
build_card của import-naruto.py (khung lá Konoha, cột vị trí / lương, cờ) rồi thay logo FC VIP bằng TFC VIP như replace-naruto-logo.py.
Ra: public/assets/naruto-<id>-card.webp, portraits/custom/<slug>.webp. Cần D:/FCOvv-tmp/naruto/src (frame.png, card-4346.png).

2026-12-10: Cristiano Ronaldo IP (id 4841, tier prime, OVR 136, thông tin khác theo thẻ EL 4085) — build_ip: thẻ IP `base` + khung trống từ
khung động ip-frame-anim.webp (khung 0) + cờ thẻ `flagcard`; ảnh poster bỏ nền đen bằng cutout. Ra: prime-<id>-card.webp, ip-over/<id>.webp, miniface.

Chạy:  python -I scripts/add-custom-cards.py [--preview <thư mục>]
Cần mô hình u2net_human_seg.onnx (đường dẫn U2NET bên dưới, ngoài repo) cho thẻ EL; thẻ MY cần cờ PNG ở FLAGS (VN.png vẽ từ flag-assets.json)
và thư mục nguồn MY (logo.png) như import-my.py.
"""
import glob, os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = lambda *p: os.path.join(ROOT, 'public', 'assets', *p)
U2NET = r'D:/FCOvv-tmp/models/u2net_human_seg.onnx'
W, H = 273, 293
CARDS = [
    dict(id=4836, slug='mycard-nani', src='nani.png', season='el', base=4089, pos=4166, wage=4139, width=146, cx=158, bottom=207),
    dict(id=4837, slug='mycard-bao-bao', src='baobao.png', season='my', pos='CF', wage='36', flag='VN', face=(40, 345, 840)),
    # Ảnh selfie 2 người trên ghế nhựa trắng (người dùng chọn giữ cả hai): u2net + bù thân người lớn bằng mặt nạ màu (body = vùng y ≥, x ≥).
    dict(id=4838, slug='mycard-dieu-duong', src='dieuduong.png', season='my', pos='ST', wage='36', flag='VN', face=(50, -15, 710), cut='white', body=(300, 425)),
    # 2026-12-10: Sữa (mèo trắng, ảnh đã tách nền sẵn, chạm mép trái / dưới ảnh) — CB, lương 30.
    dict(id=4839, slug='mycard-sua', src='sua.png', season='my', pos='CB', wage='30', flag='VN', face=(-420, 230, 2340), lfade=260),
    # 2026-12-10: Faker (mùa NARUTO, ST, OVR 132, Hàn Quốc) — ảnh chụp trên sân khấu (nền khán đài + cúp): u2net chỉ lấy người, bỏ cúp.
    dict(id=4840, slug='mycard-faker', src='faker.png', season='naruto', pos='ST', wage='31', flag='KR', club='Tự do', art_bottom=470, rfade=36, face=(235, -80, 360), mini_logo='t1-logo.png', file='mycard-faker-v2'),   # -v2: miniface cũ (chữ T1 tự vẽ) đã lên bản chạy thật
    # 2026-12-10: Cristiano Ronaldo IP (id 4841, OVR 136; vị trí / lương / quốc tịch / CLB / CSA theo thẻ EL 4085) — poster nền đen (huy hiệu Real,
    # Quả bóng vàng, chữ ký): bỏ nền đen như Nani. Bản đầu cắt mất thân (mặt sát dải đỏ đáy thẻ) → người dùng: "bị che hết phần thân" → lấy cả
    # chiều cao ảnh (chữ ký đè ngực giữ nguyên như poster), thu nhỏ + đẩy lên để thấy từ bóng tới ngực.
    dict(id=4841, slug='mycard-ronaldo-ip', src='ronaldo-ip.png', season='prime', base=378, flagcard=361, crop=(265, 0, 1780, 2048), width=170, cx=163, bottom=226),
    # 2026-12-13: P. Evra (id 4842, mùa EL, LB, OVR 133, Pháp, CSA vàng Chuyên gia đeo bám) — poster cùng kiểu Nani (huy hiệu MU + chữ ký vàng):
    # nền = thẻ Pháp L. Blanc 4142 (cờ FR), chữ LB + ô lương 35 lấy từ J. Zanetti 4141 (LB, OVR 133).
    dict(id=4842, slug='mycard-evra', src='evra.png', season='el', base=4142, pos=4141, wage=4141, width=146, cx=158, bottom=207, bfade=14),
    # 2026-12-13: Cristiano Ronaldo IP ST (id 4843, ban đầu LB — người dùng sửa thành ST cùng ngày; chữ ST chép từ thẻ van Basten IP 378 qua `pos`; OVR 136, CSA vàng Bậc thầy chạy chỗ) — ảnh áo Real đã tách nền sẵn (PNG trong suốt, thân cụt ở đáy):
    # alpha=True dùng thẳng kênh trong suốt (không u2net). Nền = thẻ IP P. Maldini 339 (chữ LB, lương 37), cờ Figo 361.
    # 2026-12-14: người dùng đổi sang LW (chữ chép từ Ronaldinho IP 382) + phóng to miniface (mini = ô vuông x, y, cạnh trên ảnh gốc: đầu + vai);
    # rev='-v2': bản ST đã lên bản chạy thật → đổi tên cả ảnh thẻ, lớp ip-over lẫn miniface (cache).
    dict(id=4843, slug='mycard-ronaldo-ip-lb', src='ronaldo-ip-lb.png', season='prime', base=339, pos=382, flagcard=361, alpha=True, width=176, cx=160, bottom=228, mini=(0, 0, 326), mini_src='cr7-real-mini.png', mini_bgdark=(120, 55, 200), mini_out='real-cristiano-ronaldo-3', rev='-v2'),
    # 2026-12-14 (sau): miniface thay bằng ảnh cận mặt áo Real người dùng gửi (cr7-real-mini.png, nền xám → u2net), ghi ra real-cristiano-ronaldo-3.webp:
    # vừa là lựa chọn 'Real Madrid' chung của C. Ronaldo vừa là miniface mặc định thẻ 4843 (minifaces-custom.json file) — ảnh v2 cũ đã lên bản chạy thật nên không ghi đè.
    # 2026-12-13: Tí (id 4844, mùa MY, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám) — ảnh selfie gương có nền (cửa gỗ, tường):
    # cut='person' tách người bằng u2net như Faker; dark bù vai áo đen bị lẹm, erase bỏ móc treo tường dính cạnh má;
    # darks bù thân điện thoại đen giữa ngón trỏ và ngón giữa (u2net cắt mất, người dùng báo 2026-12-13).
    dict(id=4844, slug='mycard-ti', src='ti.png', season='my', pos='RB', wage='36', flag='VN', cut='person', dark=(780, 560, 60), erase=((140, 590, 240, 800), (140, 690, 254, 800)), darks=((265, 640, 470, 1020, 70),), face=(60, 280, 920)),   # ô rộng để thấy cả hai vai (ô 740 cụt vai, người dùng báo)
    # 2026-12-13: Văn Nghĩa (id 4845, mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt) — ảnh ngồi ghế đã tách nền sẵn (PNG trong suốt).
    dict(id=4845, slug='mycard-van-nghia', src='van-nghia.png', season='my', pos='ST', wage='36', flag='VN', face=(60, 70, 760)),
    # 2026-12-13: M. Özil (id 4846, mùa MY, CAM, OVR 136, Đức, CSA vàng Ảo thuật gia) — ảnh nhỏ 400×276 chụp sau lưng (áo Real số 10), nền khán đài: cut='person'.
    dict(id=4846, slug='mycard-ozil', src='ozil.png', season='my', pos='CAM', wage='36', flag='DE', cut='person', face=(95, 4, 262)),
    # 2026-12-13: Mai Chí Nguyên (id 4847, mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color AC Milan) — ảnh chân dung áo Milan đã tách nền sẵn.
    dict(id=4847, slug='mycard-mai-chi-nguyen', src='mai-chi-nguyen.png', season='my', pos='CM', wage='36', flag='VN', face=(-110, 10, 1400), lfade=90, rfade=90),   # vai chạm 2 mép ảnh gốc → mờ 2 mép
    # 2026-12-13: Bao Bao RW (id 4848, mùa MY, RW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc — người dùng 'tự chọn') — thẻ thứ hai cùng tên Bao Bao 4837,
    # ảnh khác (đã tách nền sẵn, tay trái chạm mép ảnh → lfade).
    dict(id=4848, slug='mycard-bao-bao-rw', src='baobao-rw.png', season='my', pos='RW', wage='36', flag='VN', face=(-133, 80, 1050), lfade=40),
    # 2026-12-14: Dâu (id 4849, mùa MY, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ) — mèo xám trắng đeo vòng dâu tây, ảnh đã tách nền sẵn
    # (tai trái chạm mép trái, thân chạm mép phải ảnh gốc → lfade / rfade).
    dict(id=4849, slug='mycard-dau', src='dau.png', season='my', pos='RW', wage='36', flag='VN', face=(-60, 300, 980), lfade=30, rfade=40),
    # 2026-12-14: MinhLve (id 4850, mùa DB, GK, OVR 136, CSA vàng GK Bắt bài Sút xa) — thẻ riêng ĐẦU TIÊN mùa DB: build_db dùng lại build_card / miniface
    # của scripts/import-db.py (khung rồng, ảnh co vừa ART_BOX). Ảnh vẽ tay (khối trắng lè lưỡi) đã tách nền nhưng còn vụn trắng rải quanh → clean.
    # Quốc tịch Việt Nam + lương 36 (bảng lương DB/MY ở OVR 136): mình tự chọn, người dùng không nói.
    dict(id=4850, slug='mycard-minhlve', src='minhlve.png', season='db', pos='GK', wage='36', flag='VN', clean=True),
    # 2026-12-14: Ivan Provedel (id 4851, mùa IP, GK, OVR 136, Ý, CSA vàng GK Bắt bài Sút xa) — ảnh toàn thân áo thủ môn Inter đã tách nền sẵn:
    # cắt nửa trên (crop) cho vừa ô chân dung. Nền = thẻ IP G. Buffon 327 (GK, OVR 136, lương 33, cờ Ý in sẵn) nên không cần pos / cờ thẻ khác.
    dict(id=4851, slug='mycard-provedel', src='provedel.png', season='prime', base=327, flagcard=327, alpha=True, crop=(300, 0, 960, 660), width=178, cx=162, bottom=228, rfade=26, mini=(35, 0, 292), mini_src='provedel-mini.png', mini_bgdark=(150, 48)),   # tay chỉ tràn ra cánh khung → cắt ở cẳng tay + mờ mép phải; miniface: ảnh cận mặt người dùng gửi sau (nền tối → u2net)
    # 2026-12-14: Bao Bao (id 4852, mùa MY, LW, OVR 136) — thẻ thứ ba cùng tên (4837 CF, 4848 RW), ảnh mới đã tách nền sẵn, không chạm mép trái/phải.
    dict(id=4852, slug='mycard-bao-bao-lw', src='baobao-lw.png', season='my', pos='LW', wage='36', flag='VN', face=(95, 5, 720)),
    # 2026-12-14: Cristiano Ronalquang (id 4853, mùa MY, ST, OVR 136, CSA vàng Sát thủ băng cắt) — ảnh quay lưng áo Real 'QUANG 27', nền đen đặc (288×364, nhỏ) → cut='person' (u2net).
    dict(id=4853, slug='mycard-ronalquang', src='ronalquang.png', season='my', pos='ST', wage='36', flag='VN', cut='person', face=(15, 18, 262)),
    # 2026-12-15: Camera (id 4854, mùa EL, ST, OVR 136, CSA vàng Dứt điểm 1 chạm) — ảnh camera an ninh đã tách nền sẵn (alpha): nền + chữ ST + lương 37 của
    # thẻ EL Eusébio 4089 (ST, OVR 136); không có thẻ EL Việt Nam nên dán cờ VN (flagpng) đè cờ Bồ Đào Nha.
    # 2026-12-16: người dùng đổi Camera sang CM (chữ CM chép từ L. Matthäus EL 4090: CM, OVR 136, lương 37), team color Barcelona (player-club-history.json);
    # rev='-v2': ảnh ST đã lên bản chạy thật → đổi tên ảnh thẻ + lớp el-over (cache).
    dict(id=4854, slug='mycard-camera', src='camera.png', season='el', base=4089, pos=4090, wage=4089, alpha=True, flagpng='VN', width=140, cx=160, bottom=206, rev='-v2'),
    # 2026-12-15: Văn Trọng (id 4886, mùa MY, ST, OVR 136, CSA vàng Sát thủ băng cắt) — ảnh áo trắng VUONG FOOTBALL số 7 đã tách nền sẵn (PNG trong suốt).
    dict(id=4886, slug='mycard-van-trong', src='van-trong.png', season='my', pos='ST', wage='36', flag='VN', face=(110, 515, 680)),
    # 2026-12-15: Dwang (id 4887, mùa MY, ST, OVR 136, CSA vàng Ảo thuật gia) — selfie che mặt bằng điện thoại, đã tách nền sẵn (PNG trong suốt); vai chạm 2 mép ảnh → lfade/rfade.
    dict(id=4887, slug='mycard-dwang', src='dwang.png', season='my', pos='ST', wage='36', flag='VN', face=(-170, 120, 1250), lfade=60, rfade=60),
    # 2026-12-15: Wduck (id 4888, mùa MY, CDM, OVR 136, CSA vàng Dứt điểm 1 chạm) — ảnh cúi đầu tóc che mặt, đã tách nền sẵn (PNG trong suốt); tóc chạm mép phải → rfade.
    dict(id=4888, slug='mycard-wduck', src='wduck.png', season='my', pos='CDM', wage='36', flag='VN', face=(40, 270, 1000), lfade=320, rfade=40),
    # 2026-12-15: Nani LW (id 4889, mùa EL, LW, OVR 132, CSA vàng Siêu Bứt Tốc) — thẻ thứ hai cùng tên 4836; poster áo MU đã tách nền sẵn (alpha):
    # nền + cờ Bồ Đào Nha của Eusébio 4089 như 4836, chữ LW + lương 35 của E. Hazard 4139.
    dict(id=4889, slug='mycard-nani-lw', src='nani-lw.png', season='el', base=4089, pos=4139, wage=4139, alpha=True, width=146, cx=158, bottom=207),
    # 2026-12-15: Gullit (id 4890, mùa MY, ST, OVR 136, CSA vàng Dứt điểm 1 chạm) — ảnh chụp bé trai cười, nền quán (đèn, cây, ghế): cut='person' (u2net) gộp cả cây + ô dù bên phải → erase các khung quanh bé, lights bỏ mép ô dù kem chạm đỉnh tóc; tay trái vịn ghế chạm mép → lfade.
    dict(id=4890, slug='mycard-gullit', src='gullit.png', season='my', pos='ST', wage='36', flag='VN', cut='person', face=(150, 290, 720), lfade=120,
         erase=((700, 0, 960, 1280), (612, 0, 700, 615), (0, 0, 960, 318), (595, 1065, 700, 1280), (95, 640, 185, 760), (383, 360, 409, 392), (592, 345, 616, 381)), lights=((370, 318, 625, 402, 130),)),
    # 2026-12-16: Bao Bao ST (id 4891, mùa MY, ST, OVR 136, CSA vàng Chuyên gia vô lê, team color Real qua lịch sử CLB "Madrid" chung tên Bao Bao)
    # — thẻ thứ tư cùng tên; ảnh bé trai áo vàng cầm hoa đã tách nền sẵn (PNG trong suốt).
    dict(id=4891, slug='mycard-bao-bao-st', src='baobao-st.png', season='my', pos='ST', wage='36', flag='VN', face=(125, 10, 780)),
    # 2026-12-16: Bao Bao CAM (id 4892, mùa MY, CAM, OVR 136, CSA vàng Dứt điểm 1 chạm, team color Real qua lịch sử CLB "Madrid" chung tên Bao Bao) — thẻ thứ năm cùng tên;
    # ảnh bé trai áo xanh Spider-Man hai tay giữ vương miện kim tuyến, đã tách nền sẵn (PNG trong suốt).
    dict(id=4892, slug='mycard-bao-bao-cam', src='baobao-cam.png', season='my', pos='CAM', wage='36', flag='VN', face=(60, 40, 980), lfade=240, rfade=60),   # tay trái giơ cao đè chữ CAM / ô lương → mờ hẳn mép trái
    # 2026-12-16: Sicon (id 4893, mùa EL, ST, OVR 136, CSA vàng Ảo thuật gia, Việt Nam tự chọn) — ảnh bé trai áo sọc nằm trên phao bơi đen, đã tách nền sẵn (PNG trong suốt):
    # u2net coi phao là một phần người nên giữ phao làm nền ảnh: crop quanh bé + feather mờ 4 cạnh; nền / chữ ST / lương 37 của Eusébio 4089, cờ VN dán đè như Camera 4854.
    dict(id=4893, slug='mycard-sicon', src='sicon.png', season='el', base=4089, pos=4089, wage=4089, alpha=True, flagpng='VN', crop=(300, 0, 1358, 1058), feather=.17, width=158, cx=160, bottom=210),
    # 2026-12-16: Filippo Inzaghi (id 4894, mùa EL, ST, OVR 130, Ý, CSA vàng Sát thủ băng cắt) — ảnh áo xanh tuyển Ý nền tối có đốm sáng: cut='person'.
    # Nền + cờ Ý của A. Pirlo 4111, chữ ST + lương 33 của Iván Zamorano 4163 (ST, OVR 130).
    dict(id=4894, slug='mycard-inzaghi', src='inzaghi.png', season='el', base=4111, pos=4163, wage=4163, cut='person', width=150, cx=160, bottom=220, bfade=36),   # ảnh ngang: ô vuông dư 14 px trên/dưới → đáy áo thật ở ~206
    # 2026-12-16: Vũ Mạnh Cường (id 4895, mùa MY, ST, OVR 130, Việt Nam tự chọn, CSA vàng Sát thủ băng cắt, lương 32 như Lúcio MY OVR 130) — ảnh cận mặt há miệng hét, đã tách nền sẵn (PNG trong suốt).
    dict(id=4895, slug='mycard-vu-manh-cuong', src='vu-manh-cuong.png', season='my', pos='ST', wage='32', flag='VN', face=(30, -50, 1400), lfade=160, rfade=40, bfade=220),   # vai áo đen chạm mép trái + đáy ảnh gốc → mờ mép trái và đáy
    # 2026-12-16: Nhót (id 4898, mùa MY, CB, OVR 136, Việt Nam tự chọn, CSA vàng Chặn đà tấn công) — ảnh nghiêng áo sơ mi tím, tay phải duỗi sang phải, đã tách nền sẵn;
    # thân chạm mép trái ảnh → lfade, cánh tay cắt ở mép phải ô → rfade.
    dict(id=4898, slug='mycard-nhot', src='nhot.png', season='my', pos='CB', wage='36', flag='VN', face=(60, 30, 940), lfade=120, rfade=40),
    # 2026-12-16: N.Khai (id 4899, mùa MY, CDM, OVR 134, lương 35 như đa số thẻ MY OVR 134, Việt Nam tự chọn, CSA vàng Dứt điểm 1 chạm, team color Bayern qua player-club-history)
    # — ảnh áo Bayern cầm quân vua cờ vua, đã tách nền sẵn (PNG trong suốt); vai chạm mép ô → lfade / rfade.
    dict(id=4899, slug='mycard-n-khai', src='n-khai.png', season='my', pos='CDM', wage='35', flag='VN', face=(85, 20, 950), lfade=60, rfade=40),
    # 2026-12-16: Tabi (id 4896, mùa IP, CM, OVR 130, Việt Nam tự chọn, CSA vàng Nhạc trưởng) — ảnh áo cam đã tách nền sẵn (PNG trong suốt).
    # Nền + lương 33 của Park Ji Sung IP 351 (OVR 130), chữ CM + cờ VN của Đỗ Hùng Dũng IP 323; CSS .face-4896 chép .face-351.
    dict(id=4896, slug='mycard-tabi', src='tabi.png', season='prime', base=351, pos=323, flagcard=323, alpha=True, crop=(60, 0, 1177, 1117), width=176, cx=162, bottom=228),
    # 2026-12-19: Sully (id 4901, mùa IP, ST, OVR 136, Việt Nam tự chọn, CSA vàng Ảo thuật gia) — mèo trắng đốm xám, ảnh đã tách nền sẵn.
    # Nền + chữ ST + lương 38 của M. van Basten IP 378 (ST, OVR 136), cờ VN của Đỗ Hùng Dũng IP 323; CSS .face-4901 chép .face-378.
    dict(id=4901, slug='mycard-sully', src='sully.png', season='prime', base=378, flagcard=323, alpha=True, width=162, cx=185, bottom=228),   # mèo rộng: dời phải cho khỏi lẹm cột OVR (x ≤ 114); miniface = trọn con mèo (ô cắt đầu lộ đường cắt thân ở mép phải / dưới, người dùng 2026-12-19)
    # 2026-12-19: Miu (id 4904, mùa IP, RW, OVR 136, Việt Nam tự chọn, CSA vàng Ảo thuật gia) — mèo trắng cận mặt, ảnh đã tách nền sẵn (mép phải / trên cắt thẳng).
    # Nền + chữ RW + lương 37 của G. Best IP 362 (RW, OVR 136), cờ VN của Đỗ Hùng Dũng IP 323; CSS .face-4904 chép .face-362.
    dict(id=4904, slug='mycard-miu', src='miu.png', season='prime', base=362, flagcard=323, alpha=True, crop=(0, 0, 1086, 1250), width=200, cx=200, bottom=228, lfade=26, tfade=40, rfade=40, mini=(20, 110, 900)),
    # 2026-12-19: Triệu Vân (id 4902, mùa EL, ST, OVR 132 (nâng từ 130; OVR thẻ EL vẽ bằng HTML, ảnh không đổi), Trung Quốc, CSA vàng Bậc thầy chạy chỗ, team color Juventus) — ảnh áo Juventus tóc búi dài đã tách nền sẵn:
    # nền + chữ ST + lương 33 của Iván Zamorano 4163 (ST, OVR 130); không có thẻ EL Trung Quốc → cờ CN (flag-icons 7.5.0, tải 2026-12-19) dán đè.
    dict(id=4902, slug='mycard-trieu-van', src='trieu-van.png', season='el', base=4163, pos=4163, wage=4163, alpha=True, flagpng='CN', crop=(40, 150, 1000, 1110), width=160, cx=160, bottom=212, bfade=24),
    # 2026-12-19: Kem (id 4905, mùa EL, ST, OVR 131, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, team color Chelsea) — chó vàng đeo kính, ảnh đã tách nền sẵn:
    # nền + chữ ST + lương 35 của D. Forlán 4154 (ST, OVR 131), cờ VN dán đè như Sicon 4893.
    dict(id=4905, slug='mycard-kem', src='kem.png', season='el', base=4154, pos=4154, wage=4154, alpha=True, flagpng='VN', crop=(0, 60, 1087, 1147), width=160, cx=160, bottom=212, bfade=24),
    # 2026-12-19: Hndzai (id 4903, mùa MY, CM (đổi từ CB 2026-12-19), OVR 136, Việt Nam tự chọn, CSA vàng Chặn đà tấn công) — ảnh selfie hiệu ứng tai chuột / mũi / răng thỏ, đã tách nền sẵn; như Nhót 4898.
    dict(id=4903, slug='mycard-hndzai', src='hndzai.png', season='my', pos='CM', wage='36', flag='VN', face=(240, 15, 900), rfade=40),
    # 2026-12-19: An (id 4906, mùa MY, CB, OVR 130, Việt Nam tự chọn, CSA vàng Cao thủ tắc bóng) — ảnh áo sơ mi trắng tay chống cằm, đã tách nền sẵn; lương 32 như MY OVR 130.
    dict(id=4906, slug='mycard-an', src='an.png', season='my', pos='CB', wage='32', flag='VN', face=(90, 330, 790), rfade=40),
    # 2026-12-19: Waguri (id 4907, mùa MY, LW, OVR 130, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, team color AC Milan) — tranh anime tóc tím cầm lá phong, nền đen đặc → cut='person'; lương 32 như MY OVR 130.
    dict(id=4907, slug='mycard-waguri', src='waguri.png', season='my', pos='LW', wage='32', flag='VN', cut='person', face=(20, 20, 716)),
    # 2026-12-19: Bao Bao CM (id 4908, mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — thẻ thứ sáu tên Bao Bao, áo vàng lè lưỡi, đã tách nền; team color Real nhờ lịch sử CLB "Bao Bao".
    dict(id=4908, slug='mycard-bao-bao-cm', src='baobao-cm.png', season='my', pos='CM', wage='36', flag='VN', face=(20, 50, 1040), rfade=80, clear=((912, 960, 1059, 1486),)),   # ghế đen mép phải dưới
    # 2026-12-19: Bao Bao CM thứ hai (id 4909, mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — thẻ thứ bảy tên Bao Bao: mũ jean, ôm thỏ bông cầm cà rốt, đã tách nền; team color Real nhờ lịch sử CLB "Bao Bao".
    dict(id=4909, slug='mycard-bao-bao-cm2', src='baobao-cm2.png', season='my', pos='CM', wage='36', flag='VN', face=(200, 110, 860)),
    # 2026-12-19: Bao Bao CB (id 4910, mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chặn đà tấn công) — thẻ thứ tám tên Bao Bao, CÙNG ảnh với 4909 (người dùng gửi lại, ghi "Thêm" vị trí CB); team color Real nhờ lịch sử CLB "Bao Bao".
    # 2026-12-19 (sau khi đã đẩy lên): người dùng đổi miniface sang ảnh kính hồng áo xám → mini_src + mini_out -v2 (cache).
    dict(id=4910, slug='mycard-bao-bao-cb', src='baobao-cm2.png', season='my', pos='CB', wage='36', flag='VN', face=(200, 110, 860), mini=(170, 360, 620), mini_src='baobao-cb-mini.png', mini_out='mycard-bao-bao-cb-v2'),
    # 2026-12-19: Bao Bao CAM thứ hai (id 4911, mùa MY, CAM, OVR 136, Việt Nam; chỉ số ẩn Thánh chuyền bóng + CSA vàng Nhạc trưởng) — thẻ thứ chín tên Bao Bao: áo vàng vẫy tay cầm hộp sữa, đã tách nền; team color Real nhờ lịch sử CLB "Bao Bao".
    dict(id=4911, slug='mycard-bao-bao-cam2', src='baobao-cam2.png', season='my', pos='CAM', wage='36', flag='VN', face=(150, 40, 1010)),
    # 2026-12-19: Bao Bao GK (id 4912, mùa MY, GK, OVR 136, Việt Nam, CSA vàng GK Bắt bài Sút xa) — thẻ thứ mười tên Bao Bao: áo vàng dang hai tay, đã tách nền; team color Real nhờ lịch sử CLB "Bao Bao".
    dict(id=4912, slug='mycard-bao-bao-gk', src='baobao-gk.png', season='my', pos='GK', wage='36', flag='VN', face=(300, 30, 660), sfade=(90, 90)),   # tay dang rộng không vừa khung chân dung → lấy đầu tới bụng, mờ hai mép ô,
    # 2026-12-19: ATHU (id 4913, mùa MY, ST, OVR 132, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, team color Real) — selfie mũ bảo hiểm tai gấu, khẩu trang, tay chữ V, đã tách nền; lương 34 như M. Laudrup MY OVR 132.
    dict(id=4913, slug='mycard-athu', src='athu.png', season='my', pos='ST', wage='34', flag='VN', rev='-v2', face=(10, 0, 1150), rfade=40, rsoft=24, mini=(-365, 0, 1672), mini_src='athu.png'),   # miniface = nguyên ảnh gốc 941×1672 (người dùng: "giữ nguyên mini face"), ô vuông bao trọn, không cắt / mờ,
    # 2026-12-20: Cu Emm (id 4914, mùa MY, ST, OVR 136, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, team color Real qua lịch sử CLB "Cu Emm": ["Madrid"]) — chân dung áo sơ mi trắng đã tách nền, vai chạm hai mép, tóc chạm mép trên.
    dict(id=4914, slug='mycard-cu-emm', src='cu-emm.png', season='my', pos='ST', wage='36', flag='VN', face=(-60, -60, 1400), lfade=240, rfade=240, bfade=320, tfade=50),   # áo trắng cắt thẳng hai bên + đáy → mờ rộng để hoà vào nền đá
    # 2026-12-20: Doraemon (id 4916, mùa MY, RB, OVR 132, Việt Nam, CSA vàng Chặn đà tấn công, team color MU qua lịch sử CLB "Doraemon") — ảnh đồ ngủ Doraemon giơ ngón cái, nền huy hiệu MU, đã tách nền sẵn;
    # chữ ký "Mẫn Tổng" (nét cọ trắng trên tay áo từ y ≈ 1035) nằm ngoài ô face (đáy y 1030); lương 34 như MY OVR 132.
    dict(id=4916, slug='mycard-doraemon', src='doraemon.png', season='my', pos='RB', wage='34', flag='VN', face=(40, 30, 1000), clear=((0, 0, 230, 170), (0, 170, 140, 250), (140, 170, 168, 206), (800, 0, 1086, 140))),   # ô rộng + dời phải để huy hiệu MU không đè chữ RB; clear = logo quỷ đỏ góc trái trên (né cuộn giấy huy hiệu x ≥ 145) + chữ MANCHESTER UNITED góc phải trên
    # 2026-12-20: Phan Đình Tùng (id 4917, mùa MY, LW, OVR 136, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ) — tranh anime tóc đen dài cầm kiếm, đã tách nền sẵn; lương 36 như MY OVR 136.
    dict(id=4917, slug='mycard-phan-dinh-tung', src='phan-dinh-tung.png', season='my', pos='LW', wage='36', flag='VN', face=(250, 140, 780), sfade=(230, 40)),   # tóc bay dài sang trái đè chữ LW + mép ô cắt thẳng → mờ dần mép trái ô; mép phải (kiếm, găng) mờ nhẹ
    # 2026-12-20: Candy (id 4918, mùa MY, ST, OVR 136, Việt Nam tự chọn, CSA vàng Sát thủ băng cắt) — ảnh áo len đỏ cười nhắm mắt, đã tách nền sẵn; lương 36 như MY OVR 136.
    dict(id=4918, slug='mycard-candy', src='candy.png', season='my', pos='ST', wage='36', flag='VN', face=(170, 50, 800)),
    # 2026-12-20: Chip (id 4920, mùa MY, RB, OVR 136, Việt Nam tự chọn, CSA vàng Chuyên gia đeo bám) — selfie nghiêng đầu đeo kính, áo sơ mi trắng, đã tách nền sẵn (tóc + kính chạm mép phải); lương 36 như MY OVR 136.
    dict(id=4920, slug='mycard-chip', src='chip.png', season='my', pos='RB', wage='36', flag='VN', face=(130, 180, 960), rfade=40, sfade=(140, 0, 120)),   # tóc xoã kín ô → mờ mép trái + mép trên ô cho khỏi lộ đường cắt
    # 2026-12-20: N.Tungr (id 4919, mùa DB, ST, OVR 130, Việt Nam tự chọn, CSA vàng Sát thủ băng cắt) — ảnh áo đồng phục khăn quàng đỏ, đã tách nền sẵn; lương 32 như DB/MY OVR 130 (DB 131 = 33).
    dict(id=4919, slug='mycard-n-tungr', src='n-tungr.png', season='db', pos='ST', wage='32', flag='VN', clean=True, crop=(40, 60, 1000, 900), lfade=120),
    # 2026-12-16: duyzozo12 (id 4897, mùa EL, LW, OVR 130, Việt Nam tự chọn, CSA vàng Ảo thuật gia) — ảnh selfie gương đã tách nền sẵn (PNG trong suốt):
    # nền Eusébio 4089 + cờ VN dán đè như Camera 4854, chữ LW + lương 33 của M. Reus 4162 (LW, OVR 130); crop đầu + vai, thân cụt ở đáy → bfade.
    dict(id=4897, slug='mycard-duyzozo12', src='duyzozo12.png', season='el', base=4089, pos=4162, wage=4162, alpha=True, flagpng='VN', crop=(180, 0, 1327, 1147), width=160, cx=160, bottom=212, bfade=24),
    # 2026-12-20: Alessandro Costacurta (id 4915, mùa EL, CB, OVR 136, Ý, CSA vàng Siêu đánh chặn, team color Real qua lịch sử CLB "Alessandro Costacurta": ["Madrid"]) — ảnh áo AC Milan giơ ngón cái, đã tách nền sẵn:
    # nền + cờ Ý + chữ CB của A. Nesta 4114 (CB, Ý), lương 37 của F. Beckenbauer 4091 (CB, OVR 136); crop đầu + tay + ngực, thân cụt ở đáy → bfade.
    dict(id=4915, slug='mycard-costacurta', src='costacurta.png', season='el', base=4114, pos=4114, wage=4091, alpha=True, crop=(480, 80, 1120, 720), width=160, cx=160, bottom=212, bfade=24),
    # 2026-12-20: Thànhh (id 4921, mùa EL, ST, OVR 130, Việt Nam tự chọn, CSA vàng Ảo thuật gia) — selfie gương cầm điện thoại che mặt, áo sơ mi trắng, đã tách nền sẵn:
    # nền + chữ ST + lương 33 của Iván Zamorano 4163 (ST, OVR 130), cờ VN dán đè như Kem 4905; crop đầu + tay cầm máy, thân cụt ở đáy → bfade.
    dict(id=4921, slug='mycard-thanhh', src='thanhh.png', season='el', base=4163, pos=4163, wage=4163, alpha=True, flagpng='VN', crop=(140, 0, 1190, 1050), width=160, cx=160, bottom=212, bfade=24),
    # 2026-12-20: Nha Vy (id 4923, mùa EL, CAM, OVR 130, Việt Nam tự chọn, CSA vàng Ảo thuật gia) — selfie hiệu ứng râu + mèo trên đầu, đã tách nền sẵn:
    # nền + chữ CAM của W. Sneijder 4156, lương 33 của Iván Zamorano 4163 (OVR 130; Guti CAM 129 cũng 33), cờ VN dán đè; crop mèo → cằm, thân cụt ở đáy → bfade.
    dict(id=4923, slug='mycard-nha-vy', src='nha-vy.png', season='el', base=4156, pos=4156, wage=4163, alpha=True, flagpng='VN', crop=(20, 455, 941, 1376), width=164, cx=160, bottom=212, bfade=24),
    # 2026-12-20: Trường con (id 4922, mùa JUVENTUS, CB, OVR 135, Việt Nam tự chọn, CSA vàng Chặn đà tấn công, club Juventus → team color Juventus) — thẻ riêng ĐẦU TIÊN mùa JUVENTUS:
    # ảnh mũ lưỡi trai trắng nền xám đen đặc (bg = màu nền, cut_flat_bg); nền + chữ CB + logo Juventus của J. Kohler 3731; lương 36 (như MY OVR 135) vẽ lại, cờ VN dán đè.
    dict(id=4922, slug='mycard-truong-con', src='truong-con.png', season='juventus', base=3731, pos='CB', wage='36', flagpng='VN', bg=(34, 31, 30), width=138, cx=154, bottom=205, bfade=18),
    # 2026-12-26: Florentino Pérez (id 5655, mùa PXR, ST, OVR 136, Tây Ban Nha, CSA vàng Bậc thầy chạy chỗ, club Madrid → team color Real) — thẻ riêng ĐẦU TIÊN mùa PXR:
    # chân dung vest đen đã tách nền sẵn; bố cục + khung của scripts/import-pxr-cards.py; lương 36 như PXR OVR 136; face = ô vuông (x, y, cạnh) đầu tới ngực.
    dict(id=5655, slug='mycard-florentino-perez', src='florentino-perez.png', season='pxr', pos='ST', wage='36', flag='ES', face=(40, 40, 1100)),
    # 2026-12-26: Bánh bao (id 5656, mùa PXR, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid → team color Real) — ảnh chụp phố đêm cầm kem ốc quế, tách người bằng u2net (cut='person'); lương 36 như PXR OVR 136.
    dict(id=5656, slug='mycard-banh-bao', src='banh-bao.png', season='pxr', pos='RW', wage='36', flag='VN', cut='person', erase=((788, 0, 1179, 640), (826, 600, 1179, 664), (872, 600, 1179, 745)), face=(80, 60, 1000)),   # erase = người đi đường phía sau bên phải
    # 2026-12-26: R. Gullit (id 5657, mùa MY, ST, OVR 136, Hà Lan, CSA vàng Sát thủ băng cắt, club Chelsea) — tranh áo Chelsea, nền xám + xanh có logo Chelsea, viền sáng quanh người: tách người bằng u2net; lương 36 như MY OVR 136.
    dict(id=5657, slug='mycard-r-gullit', src='gullit-chelsea.png', season='my', pos='ST', wage='36', flag='NL', cut='person', strands=((250, 180, 412, 690, 'max', 60, 110), (880, 180, 960, 640, 'max', 70, 120), (905, 640, 1060, 775, 'min', 50, 100)), face=(80, 0, 1130)),
    # 2026-12-26: Hoàng Bảo (id 5658, mùa MY, ST, OVR 136 (làm 132, người dùng nâng 2026-12-30 → lương 36, ảnh -v2), Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid → team color Real) — selfie gương đeo kính, áo xanh tia chớp, nền nhà kho: tách người bằng u2net; lương 36 như MY OVR 136.
    dict(id=5658, slug='mycard-hoang-bao', src='hoang-bao.png', rev='-v2', season='my', pos='ST', wage='36', flag='VN', cut='person', clear=((586, 871, 720, 1010),), strands=((680, 325, 735, 382, 'max', 85, 120), (520, 868, 700, 1010, 'max', 85, 120)), face=(182, 312, 640), mini_face=(262, 312, 640)),   # strands = vệt cam cạnh tóc + nền be dưới tay áo phải
    # 2026-12-26: Patrick (id 5659, mùa PXR, GK, OVR 136, Tây Ban Nha, CSA vàng GK Bắt bài Sút xa, club Barcelona + lịch sử CLB Madrid) — ảnh hoạt hình sao biển hồng, nền tàu gỗ: tách bằng u2net, lấy cả người; lương 36 như PXR OVR 136.
    dict(id=5659, slug='mycard-patrick', src='patrick.png', season='pxr', pos='GK', wage='36', flag='ES', cut='person', clear=((364, 649, 443, 710),), face=(100, 62, 690), mini_face=(66, 62, 680)),   # clear = sàn xanh giữa hai chân; dời phải né ô cấp
    # 2026-12-26: Mohamed ThanhKha (id 5660, mùa PXR, ST, OVR 130, Ả Rập Xê Út, CSA vàng Bậc thầy chạy chỗ, club Al Fayha) — ảnh gốc là icon ghép (nhân vật Liên Quân + người áo đỏ + bảng Garena): nguồn đã cắt phần người áo đỏ (225,125,475,345) phóng ×4,
    # bảng Garena che từ ngực xuống nên chỉ lấy đầu + vai; lương 32 như MY / DB OVR 130.
    dict(id=5660, slug='mycard-mohamed-thanhkha', src='mohamed-thanhkha.png', season='pxr', pos='ST', wage='32', flag='SA', cut='person', strands=((100, 40, 665, 330, 'min', 110, 165), (100, 330, 185, 450, 'min', 60, 110)), face=(-32, -100, 980), mini_face=(60, 0, 880)),
    # 2026-12-26: Gwen (id 5661, mùa EL, CAM, OVR 136, Việt Nam, CSA vàng Nhạc trưởng, club Madrid → team color Real) — tranh Gwen (LMHT) cầm kéo, nền đen (tách viền vẽ tay bằng mycard-src/gwen-mask.py, bỏ kéo): nền + chữ CAM của Z. Zidane 4088, lương 37 của F. Beckenbauer 4091, cờ VN dán đè; đầu + ngực.
    dict(id=5661, slug='mycard-gwen', src='gwen.png', season='el', base=4088, pos=4088, wage=4091, alpha=True, flagpng='VN', width=166, cx=160, bottom=212, bfade=24),
    # 2026-12-26: Ahri (id 5662, mùa EL, RB, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid → team color Real) — tranh Ahri (LMHT) tách viền vẽ tay (mycard-src/ahri-mask.py), đầu + vai: nền + chữ B của A. Nesta 4114, chữ R của D. Beckham 4116
    # (mùa EL không có thẻ RB; ba thẻ 4114 / 4115 / 4116 cùng nền ô chữ nên ghép được), lương 37 của F. Beckenbauer 4091, cờ VN dán đè.
    dict(id=5662, slug='mycard-ahri', src='ahri.png', season='el', base=4114, pos=4114, wage=4091, pos_rb=True, alpha=True, flagpng='VN', width=160, cx=172, bottom=212, bfade=26),
    # 2026-12-26: Lưu Quốc Anh (id 5663, mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt, club Manchester Đỏ → team color MU) — selfie đeo kính râm, áo đen trên nền đen tuyệt đối: tách bằng mycard-src/luu-quoc-anh-mask.py; lương 36 như MY OVR 136.
    dict(id=5663, slug='mycard-luu-quoc-anh', src='luu-quoc-anh.png', season='my', pos='ST', wage='36', flag='VN', sfade=(250, 220), face=(20, 0, 1110), mini_face=(70, 0, 1000)),
    # 2026-12-26: Đức Cris (id 5664, mùa MY, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid → team color Real) — poster nền đỏ hai hình cùng một người: lấy chân dung lớn (mycard-src/duc-cris-mask.py, viền tóc vẽ tay); lương 36 như MY OVR 136.
    dict(id=5664, slug='mycard-duc-cris', src='duc-cris.png', season='my', pos='ST', wage='36', flag='VN', face=(-122, 20, 940), mini_face=(-18, 45, 770)),
    # 2026-12-26: Trần Bình Prime (id 5665, mùa PXR, LW, OVR 132, Việt Nam, CSA vàng Ảo thuật gia, club Barcelona) — ảnh stream tóc vàng đeo kính + khẩu trang, ngồi ghế gaming đen: bỏ ghế bằng viền vẽ tay (mycard-src/tran-binh-prime-mask.py); lương 34 như MY / DB OVR 132.
    dict(id=5665, slug='mycard-tran-binh-prime', src='tran-binh-prime.png', season='pxr', pos='LW', wage='34', flag='VN', sfade=(170, 60), face=(148, 50, 1180), mini_face=(188, 60, 1100)),
    # 2026-12-26: Lelouch -Vi Britannia (id 5667, mùa PXR, CAM, OVR 132, Đức, CSA vàng Ảo thuật gia, club Nhật Bản) — tranh anime nền bản đồ tím: cắt theo viền vẽ tay (mycard-src/lelouch-mask.py); lương 34 như MY / DB OVR 132.
    dict(id=5667, slug='mycard-lelouch', src='lelouch.png', season='pxr', pos='CAM', wage='34', flag='DE', sfade=(120, 120), face=(470, 0, 1000), mini_face=(578, 0, 700)),
    # 2026-12-26: Dyadia (id 5668, mùa MY, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Milano) — tranh anime cô gái tai cáo ngậm bánh mì: cắt theo viền vẽ tay (mycard-src/dyadia-mask.py); lương 36 như MY OVR 136.
    dict(id=5668, slug='mycard-dyadia', src='dyadia.png', season='my', pos='ST', wage='36', flag='VN', sfade=(160, 200), face=(64, 0, 1660), mini_face=(270, 0, 1240)),
    # 2026-12-27: Phùng Khánh Linh (id 5669, mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Barcelona) — ảnh sân khấu tóc trắng cầm micro: u2net + viền vẽ tay (mycard-src/phung-khanh-linh-mask.py); lương 36 như MY OVR 136.
    dict(id=5669, slug='mycard-phung-khanh-linh', src='phung-khanh-linh.png', season='my', pos='CM', wage='36', flag='VN', rfade=70, sfade=(100, 0), face=(-125, 20, 1200), mini_face=(230, 40, 780)),
    # 2026-12-27: Keria (id 5670, mùa PXR, CM, OVR 132, Hàn Quốc, CSA vàng Chặn đà tấn công, club Tottenham) — ảnh ôm cúp trên sân khấu: u2net + viền cúp vẽ tay (mycard-src/keria-mask.py), mini face không dính cúp; lương 34 như MY / DB OVR 132.
    dict(id=5670, slug='mycard-keria', src='keria.png', season='pxr', pos='CM', wage='34', flag='KR', lfade=60, face=(-120, -50, 1140), mini_face=(2, 70, 520), mini_src='keria-mini.png'),
    # 2026-12-27: Văn Trọng LW (id 5671, mùa PXR, LW, OVR 125, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid → team color Real) — thẻ thứ hai cùng tên 4886, ảnh chụp sân bóng (mycard-src/van-trong-lw-mask.py); lương 32.
    dict(id=5671, slug='mycard-van-trong-lw', src='van-trong-lw.png', season='pxr', pos='LW', wage='32', flag='VN', face=(130, 30, 1000), mini_face=(280, 60, 620)),
    # 2026-12-27: sư tử nhà (id 5672, mùa PXR, GK, OVR 136, Việt Nam, CSA vàng Phản ứng nhanh (GK), club Madrid → team color Real) — selfie trong xe, áo ren trắng (mycard-src/su-tu-nha-mask.py); lương 36 như MY OVR 136.
    dict(id=5672, slug='mycard-su-tu-nha', src='su-tu-nha.png', season='pxr', pos='GK', wage='36', flag='VN', lfade=110, tfade=30, sfade=(60, 40), face=(-60, -100, 1180), mini_face=(115, -20, 790)),
    # 2026-12-27: G. Müller (id 5673, mùa PXR, ST, OVR 130, Đức, CSA vàng Sát thủ băng cắt, club Bayern) — ảnh áo tuyển Đức trên nền đen tuyệt đối (mycard-src/g-muller-mask.py); lương 32 như PXR ST OVR 130 (5660).
    dict(id=5673, slug='mycard-g-muller', src='g-muller.png', season='pxr', pos='ST', wage='32', flag='DE', lfade=200, face=(0, 25, 960), mini_face=(150, 70, 620)),
    # 2026-12-27: Michu (id 5674, mùa PXR, LW, OVR 136, Tây Ban Nha, CSA vàng Bậc thầy chạy chỗ, club Barcelona) — ảnh áo Swansea trắng, găng đen (mycard-src/michu-mask.py; ảnh mini bỏ bàn tay); lương 36 như PXR OVR 136 (5656).
    dict(id=5674, slug='mycard-michu', src='michu.png', season='pxr', pos='LW', wage='36', flag='ES', face=(-20, 40, 1150), mini_src='michu-mini.png', mini_face=(320, 45, 600)),
    # 2026-12-27: Trần Hà Linh (id 5675, mùa PXR, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám, club Manchester Đỏ → team color MU) — mũ bảo hiểm + áo thun đen, nền ca rô in sẵn trong ảnh (mycard-src/tran-ha-linh-mask.py, bỏ thùng bia); lương 36 như PXR OVR 136 (5656).
    dict(id=5675, slug='mycard-tran-ha-linh', src='tran-ha-linh.png', season='pxr', pos='RB', wage='36', flag='VN', face=(150, -30, 740), mini_face=(283, -30, 500)),
    # 2026-12-27: P.Cam (id 5676, mùa DB, CB, OVR 130, Việt Nam, CSA vàng Siêu đánh chặn, club Milano → team color AC Milan) — ảnh chụp tối, mờ nhoè, nhìn nghiêng: viền vẽ tay + nâng sáng (mycard-src/p-cam-mask.py); lương 32 như DB OVR 130 (4919).
    dict(id=5676, slug='mycard-p-cam', src='p-cam.png', season='db', pos='CB', wage='32', flag='VN', clean=True, crop=(60, 380, 760, 1280)),
    # 2026-12-27: NOBITA (id 5677, mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Siêu đánh chặn, club Manchester Đỏ → team color MU) — poster áo vàng kính tròn, bỏ huy hiệu + chữ ký (mycard-src/nobita-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5677, slug='mycard-nobita', src='nobita.png', season='pxr', pos='CM', wage='36', flag='VN', face=(80, 160, 960), mini_face=(293, 165, 540)),
    # 2026-12-27: Cha Già (id 5678, mùa PXR, ST, OVR 136, Hàn Quốc, CSA vàng Sát thủ băng cắt, club Tottenham) — ảnh Faker ra dấu im lặng, bỏ cúp, chèn logo T1 kèm sao theo yêu cầu (mycard-src/cha-gia-mask.py + t1-logo.png); lương 36 như PXR OVR 136 (5656).
    dict(id=5678, slug='mycard-cha-gia', src='cha-gia.png', season='pxr', pos='ST', wage='36', flag='KR', face=(440, 40, 700), mini_src='cha-gia-mini.png', mini_face=(455, 5, 460)),
    # 2026-12-27: E. Cambiasso (id 5679, mùa PXR, CDM, OVR 136, Việt Nam theo phiếu, CSA vàng Dứt điểm 1 chạm, club Madrid → team color Real) — ảnh áo Argentina hét ăn mừng (mycard-src/e-cambiasso-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5679, slug='mycard-e-cambiasso', src='e-cambiasso.png', season='pxr', pos='CDM', wage='36', flag='VN', bfade=60, sfade=(150, 0), face=(400, 30, 990), mini_face=(610, 30, 680)),
    # 2026-12-27: Gia Cát Lượng (id 5680, mùa TKL — thẻ riêng TKL đầu tiên, CAM, OVR 130, Trung Quốc, CSA vàng Bậc thầy chạy chỗ, club Chelsea) — tranh cầm quạt lông vũ (mycard-src/gia-cat-luong-mask.py); lương 32 như thẻ riêng OVR 130 khác.
    # Mùa TKL: at = (x, y, bề rộng) đặt cả ảnh nguồn trên thẻ 548×656; phần ngoài ô người (x ≤ 441, y ≤ 461) bị cắt.
    dict(id=5680, slug='mycard-gia-cat-luong', src='gia-cat-luong.png', season='tkl', pos='CAM', wage='32', flag='CN', at=(92, 128, 355), mini=(170, 0, 640)),
    # 2026-12-27: Acheron (id 5681, mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt, club Madrid + team color MU theo ghi chú) — tranh nhìn từ phía sau, tóc dài + kiếm (mycard-src/acheron-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5681, slug='mycard-acheron', src='acheron.png', season='pxr', pos='ST', wage='36', flag='VN', sfade=(330, 0), face=(400, 60, 1230), mini_face=(660, 45, 620)),
    # 2026-12-29: A. Garnacho (id 5682, mùa NARUTO, CAM, OVR 132, Argentina, CSA vàng Bậc thầy chạy chỗ, club Madrid) — ảnh áo Real trắng (mycard-src/garnacho-mask.py); lương 32: thấp hơn tiền vệ NARUTO OVR 133 (33) một bậc.
    dict(id=5682, slug='mycard-garnacho', src='garnacho.png', season='naruto', pos='CAM', wage='32', flag='AR', club='Madrid', frame_club='Real Madrid', art_box=(112, 158, 482, 482), face=(325, -125, 680)),
    # 2026-12-29: Trúc Linh (id 5683, mùa PXR, LW, OVR 134, Việt Nam, CSA vàng Siêu Bứt Tốc, club Milano → AC Milan) — ảnh có sẵn nhãn dán khăn + ria mép (mycard-src/truc-linh-mask.py), chỉ lấy đầu + vai; lương 35 (giữa Keria OVR 132 = 34 và OVR 136 = 36).
    dict(id=5683, slug='mycard-truc-linh', src='truc-linh.png', season='pxr', pos='LW', wage='35', flag='VN', sfade=(0, 90), face=(180, 420, 870), mini_face=(270, 420, 700)),
    # 2026-12-29: Tlinh (id 5684, mùa PXR, RW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid, vé vạn năng) — ảnh mũ đỏ đội ngược (mycard-src/tlinh-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5684, slug='mycard-tlinh', src='tlinh.png', season='pxr', pos='RW', wage='36', flag='VN', face=(35, -20, 1180), mini_face=(240, -65, 670)),
    # 2026-12-29: WXRDIE (id 5685, mùa EL, CDM, OVR 136 (làm 130, người dùng nâng 2026-12-31 → lương 37, ảnh -v2), Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid) — tóc dreadlock, áo cổ lông (mycard-src/wxrdie-mask.py); vị trí CDM lấy từ thẻ M. Essien 4157, lương 37 từ Beckenbauer 4091.
    dict(id=5685, slug='mycard-wxrdie', src='wxrdie.png', rev='-v2', season='el', base=4157, pos=4157, wage=4091, alpha=True, flagpng='VN', width=156, cx=155, bottom=212, bfade=24, mini_face=(225, 60, 1000)),
    # 2026-12-29: Khai (id 5686, mùa PXR, RW, OVR 134, Pháp, CSA vàng Bậc thầy chạy chỗ, club Chelsea) — ảnh nền đen áo Chelsea 2012, đeo kính, tay cầm điếu thuốc có sẵn trong ảnh (mycard-src/khai-mask.py); lương 35 như Trúc Linh 5683.
    dict(id=5686, slug='mycard-khai', src='khai.png', season='pxr', pos='RW', wage='35', flag='FR', sfade=(180, 90), mini_sfade=None, face=(-60, 120, 1100), mini_face=(130, 90, 720)),
    # 2026-12-29: A. Lunin (id 5687, mùa PXR, GK, OVR 136, Ukraine, CSA vàng GK áp đảo không chiến, club Madrid) — ảnh nền trắng áo GK Real đen, găng trắng (mycard-src/lunin-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5687, slug='mycard-lunin', src='lunin.png', season='pxr', pos='GK', wage='36', flag='UA', face=(-40, -25, 1080), mini_face=(75, -40, 700)),
    # 2026-12-29: Quốc Dịu (id 5688, mùa PXR, RW, OVR 130, Việt Nam, CSA vàng Chuyên gia vô lê, club Manchester Đỏ → MU) — ảnh tự chụp, chỉ lấy đầu + vai (mycard-src/quoc-diu-mask.py); lương 32 như G. Müller 5673 (PXR OVR 130).
    dict(id=5688, slug='mycard-quoc-diu', src='quoc-diu.png', season='pxr', pos='RW', wage='32', flag='VN', sfade=(0, 90), mini_sfade=None, face=(270, -30, 1190), mini_face=(400, -60, 1130)),
    # 2026-12-29: X Đạo (id 5689, mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chủ Động Cản Phá, club Madrid → team color Real) — selfie áo xanh có nhãn dán gấu, ảnh cắt sát trán (mycard-src/x-dao-mask.py); lương 36 như MY OVR 136.
    dict(id=5689, slug='mycard-x-dao', src='x-dao.png', season='my', pos='CB', wage='36', flag='VN', lfade=170, rfade=120, behind_top=True, art_at=(270, 138, 66), face=(-15, -36, 1200), mini_face=(-60, 0, 1100)),
    # 2026-12-29: Chàng béo quê miền Tây (id 5690, mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — ảnh ngồi cầm chai nước đã tách nền sẵn, 335×597 phóng ×3; lương 36 như PXR OVR 136 (5656).
    dict(id=5690, slug='mycard-chang-beo-mien-tay', src='chang-beo-mien-tay.png', season='pxr', pos='ST', wage='36', flag='VN', sfade=(120, 60), mini_sfade=None, face=(20, 310, 1000), mini_face=(-120, 310, 820)),
    # 2026-12-29: A Long (id 5691, mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Madrid) — ảnh chụp lại từ màn hình, áo trắng hoa xanh (mycard-src/a-long-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5691, slug='mycard-a-long', src='a-long.png', season='pxr', pos='CM', wage='36', flag='VN', sfade=(130, 110), mini_sfade=None, face=(170, 335, 980), mini_face=(330, 330, 700)),
    # 2026-12-29: Giang Cà Thọt (id 5692, mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid, vé vạn năng) — tự chụp ngậm còi vàng, áo trắng (mycard-src/giang-ca-thot-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5692, slug='mycard-giang-ca-thot', src='giang-ca-thot.png', season='pxr', pos='CM', wage='36', flag='VN', lfade=170, rfade=110, face=(-230, 570, 1440), mini_face=(-60, 590, 1150)),
    # 2026-12-30: R. James (id 5693, mùa PXR, RB, OVR 134, Anh, CSA vàng Chuyên gia đeo bám, club Chelsea) — ảnh nền trắng áo Chelsea xanh, tay đặt lên ngực, băng đội trưởng (mycard-src/r-james-mask.py); lương 35 như PXR OVR 134 (5683, 5686).
    dict(id=5693, slug='mycard-r-james', src='r-james.png', season='pxr', pos='RB', wage='35', flag='EN', sfade=(110, 110), mini_sfade=None, face=(130, -30, 1330), mini_face=(330, -40, 860)),
    # 2026-12-30: Chipp Yeuu (id 5694, mùa MY, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid, vé vạn năng) — ảnh nhỏ 236×314 chụp từ trên xuống, mặt che nhãn dán (mycard-src/chipp-yeuu-mask.py), lấy từ đầu tới gấu áo; lương 36 như MY OVR 136.
    dict(id=5694, slug='mycard-chipp-yeuu', src='chipp-yeuu.png', season='my', pos='LW', wage='36', flag='VN', bfade=40, face=(120, 195, 700), mini_face=(270, 195, 440)),
    # 2026-12-30: Lê Minh Quang (id 5695, mùa MY, ST, OVR 132, Việt Nam, CSA vàng Sát thủ băng cắt, club Madrid) — ảnh áo Real trắng dài tay (mycard-src/le-minh-quang-mask.py); lương 34 như MY OVR 132 (4913).
    dict(id=5695, slug='mycard-le-minh-quang', src='le-minh-quang.png', season='my', pos='ST', wage='34', flag='VN', sfade=(270, 130), mini_sfade=None, face=(210, -5, 890), mini_face=(355, 0, 640)),
    # 2026-12-30: Cristiano Đức (id 5696, mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — cùng poster với Đức Cris 5664 nên dùng lại duc-cris.png; lương 36 như PXR OVR 136 (5656).
    dict(id=5696, slug='mycard-cristiano-duc', src='duc-cris.png', season='pxr', pos='ST', wage='36', flag='VN', face=(-85, 40, 860), mini_face=(-18, 45, 770)),
    # 2026-12-30: P. Evra (id 5697, mùa PXR, LB, OVR 130, Senegal theo phiếu, CSA vàng Chuyên gia đeo bám, club Manchester Đỏ) — ảnh áo MU băng đội trưởng, bỏ sơn đỏ + huy hiệu + chữ (mycard-src/p-evra-mask.py); lương 32 như PXR OVR 130 (5673).
    dict(id=5697, slug='mycard-p-evra', src='p-evra.png', season='pxr', pos='LB', wage='32', flag='SN', bfade=60, face=(250, 40, 885), mini_face=(410, 40, 640)),
    # 2026-12-30: Phan Nam (id 5698, mùa PXR, CDM, OVR 125, Việt Nam, CSA vàng Nhạc trưởng, club Madrid) — ảnh chụp sân bóng nhìn nghiêng, áo tím (mycard-src/phan-nam-mask.py); lương 32 như PXR OVR 125 (5671).
    dict(id=5698, slug='mycard-phan-nam', src='phan-nam.png', season='pxr', pos='CDM', wage='32', flag='VN', face=(235, 545, 790), mini_face=(390, 555, 480)),
    # 2026-12-30: A kiên (id 5699, mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid, vé vạn năng) — tranh chiến binh mũ sừng cầm kiếm (mycard-src/a-kien-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5699, slug='mycard-a-kien', src='a-kien.png', season='pxr', pos='ST', wage='36', flag='VN', sfade=(200, 60), mini_sfade=None, face=(270, 0, 1210), mini_face=(420, 180, 860)),
    # 2026-12-30: Saitakien (id 5700, mùa PXR, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Milano → AC Milan) — tranh anime đầu trọc áo choàng trắng (mycard-src/saitakien-mask.py); lương 36 như PXR OVR 136 (5656).
    dict(id=5700, slug='mycard-saitakien', src='saitakien.png', season='pxr', pos='LW', wage='36', flag='VN', sfade=(330, 90, 110), mini_sfade=None, face=(700, -5, 905), mini_face=(900, 200, 700)),
    # 2027-01-01: Văn Nghĩa — thẻ thứ hai cùng tên sau 4845 MY (id 5701, mùa NARUTO, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — ảnh áo vàng tay tựa cột (mycard-src/van-nghia-naruto-mask.py), đầu cẳng tay chạm mép trong khung; lương 36 như ST NARUTO 136
    dict(id=5701, slug='mycard-van-nghia-naruto', src='van-nghia-naruto.png', season='naruto', pos='ST', wage='36', flag='VN', club='Madrid', frame_club='Real Madrid', art_bottom=1080, art_box=(105, 165, 415, 482), face=(355, 250, 595), mini_lfade=(45, 150)),
    # 2027-01-01: crazy (id 5702, mùa MY, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — selfie gương thang máy, áo khoác bò đen (mycard-src/crazy-mask.py); lương 36
    dict(id=5702, slug='mycard-crazy', src='crazy.png', season='my', pos='RW', wage='36', flag='VN', face=(510, 105, 900), mini_face=(600, 110, 680)),
    # 2027-01-01: Eren Yeager (id 5703, mùa PXR, ST, OVR 132, Đức, CSA vàng Sát thủ băng cắt, club Nhật Bản) — tranh anime nền biển (mycard-src/eren-yeager-mask.py); lương 34 như PXR OVR 132
    dict(id=5703, slug='mycard-eren-yeager', src='eren-yeager.png', season='pxr', pos='ST', wage='34', flag='DE', face=(-50, -20, 1800), mini_face=(30, -40, 1600)),
    # 2027-01-01: Minh Hà (id 5704, mùa PXR, CM, OVR 125, Việt Nam, CSA vàng Ảo thuật gia, club Madrid) — ảnh chụp trận phủi, áo kem số 10 (mycard-src/minh-ha-mask.py); lương 32 như PXR OVR 125
    dict(id=5704, slug='mycard-minh-ha', src='minh-ha.png', season='pxr', pos='CM', wage='32', flag='VN', face=(45, 5, 800), mini_face=(125, 10, 590)),
    # 2027-01-01: Khánh Duy (id 5705, mùa EL, CM, OVR 132, Việt Nam, CSA vàng Siêu đánh chặn, club Madrid) — ảnh tách nền sẵn, lễ phục ôm Quả bóng vàng; nền + CM + lương 34 của Schweinsteiger 4151
    dict(id=5705, slug='mycard-khanh-duy', src='khanh-duy.png', season='el', base=4151, pos=4151, wage=4151, alpha=True, flagpng='VN', crop=(0, 0, 1245, 1245), width=168, cx=160, bottom=214, bfade=24, mini_face=(215, -20, 800)),
    # 2027-01-01: Francisco Gento (id 5706, mùa MY, CAM, OVR 136, Việt Nam theo phiếu, CSA vàng Ảo thuật gia, club Madrid) — ảnh đen trắng áo Real (mycard-src/francisco-gento-mask.py); lương 36
    dict(id=5706, slug='mycard-francisco-gento', src='francisco-gento.png', season='my', pos='CAM', wage='36', flag='VN', sfade=(170, 0), rsoft=28, face=(40, 290, 1350), mini_face=(290, 390, 960)),
    # 2027-01-01: Shin (id 5707, mùa PXR, CB, OVR 136, Việt Nam, CSA vàng Siêu đánh chặn) — em bé đội mũ tai gấu, chim đậu trên mũ; tách nền bằng shin-mask.py:
    dict(id=5707, slug='mycard-shin', src='shin.png', season='pxr', pos='CB', wage='36', flag='VN', face=(-235, 0, 1290), mini_face=(-265, 0, 1180)),
    # 2027-01-01: Nguyên (id 5708, mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Barcelona) — ảnh đã tách nền sẵn, lấy từ vai trở lên (nguyen-mask.py):
    dict(id=5708, slug='mycard-nguyen', src='nguyen.png', season='pxr', pos='ST', wage='36', flag='VN', rsoft=28, face=(85, 5, 900), mini_face=(150, 5, 760)),
    # 2027-01-01: Phúc (id 5709, mùa DB, CB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám, club Madrid) — selfie áo xanh đậm; tách nền bằng phuc-mask.py; lương 36 như DB OVR 136 (4850):
    dict(id=5709, slug='mycard-phuc', src='phuc.png', season='db', pos='CB', wage='36', flag='VN', clean=True, crop=(150, 330, 1200, 1215)),
    # 2027-01-02: bốn phiếu cùng lúc, tách nền bằng mycard-src/bon-the-mask.py. G. Piqué (id 5793, mùa NARUTO, CB, OVR 130, Tây Ban Nha, CSA vàng Chủ Động Cản Phá, club Barcelona) — poster bỏ huy hiệu sáng + chữ ký:
    dict(id=5793, slug='mycard-g-pique', src='g-pique.png', season='naruto', pos='CB', wage='30', flag='ES', club='Barcelona', art_bottom=745, art_box=(105, 165, 415, 482), face=(225, 100, 560)),
    # Ronaldo (id 5794, mùa PXR, ST, OVR 136, Brazil, CSA vàng Bậc thầy chạy chỗ, club Madrid) — áo ghép nửa AC Milan nửa Real, bỏ tia sét + khói:
    dict(id=5794, slug='mycard-ronaldo-milan-real', src='ronaldo-milan-real.png', season='pxr', pos='ST', wage='36', flag='BR', bfade=40, face=(75, 50, 850), mini_face=(195, 50, 680)),
    # Santiago Bernabéu (id 5795, mùa MY, CAM, OVR 136, Tây Ban Nha, CSA vàng Dứt điểm 1 chạm, club Madrid) — ảnh nâu cổ giữ nguyên:
    dict(id=5795, slug='mycard-santiago-bernabeu', src='santiago-bernabeu.png', season='my', pos='CAM', wage='36', flag='ES', rsoft=28, face=(700, -10, 1400), mini_face=(930, -10, 1040)),
    # Thy Bae (id 5796, mùa PXR, CM, OVR 132, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Madrid) — ảnh chống cằm, cắt trên dòng chữ TikTok:
    dict(id=5796, slug='mycard-thy-bae', src='thy-bae.png', season='pxr', pos='CM', wage='34', flag='VN', bfade=40, lfade=40, face=(-50, 205, 740), mini_face=(0, 265, 640)),
]
MY_SRC, MY_FLAGS = r'D:/FCOvv-tmp/my/src', r'D:/FCOvv-tmp/ch/flags'
DB_SRC = r'D:/FCOvv-tmp/db/src'   # frame.png + logo.png như import-db.py
NARUTO_SRC = r'D:/FCOvv-tmp/naruto/src'   # frame.png + card-4346.png (thẻ mẫu Yamal) như import-naruto.py


def cutout(path, keep_glow=True):
    img = np.ascontiguousarray(np.asarray(Image.open(path).convert('RGB'))[..., ::-1]); h, w = img.shape[:2]   # cv2.imread không đọc đường dẫn Unicode
    mx = img.max(2).astype(np.float32)
    net = cv2.dnn.readNetFromONNX(U2NET)
    x = cv2.resize(img, (320, 320))[:, :, ::-1].astype(np.float32) / 255
    x = (x - np.array([0.485, 0.456, 0.406])) / np.array([0.229, 0.224, 0.225])
    net.setInput(x.transpose(2, 0, 1)[None].astype(np.float32)); o = net.forward()[0, 0]
    o = (o - o.min()) / (o.max() - o.min() + 1e-6)
    seg = np.clip((cv2.resize(o, (w, h), interpolation=cv2.INTER_CUBIC) - .3) / .4, 0, 1)
    # Khối đặc: mảng sáng liền lớn nhất (huy hiệu + người + chữ ký), đóng + lấp lỗ, co 5 px cho mép mềm.
    b = (mx > 90).astype(np.uint8)   # ngưỡng cao: quầng sáng nâu quanh huy hiệu để alpha mềm lo, không thành viền đặc
    b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    n, parts, stats, _ = cv2.connectedComponentsWithStats(b, connectivity=8)
    solid = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
    # Lấp lỗ: đệm viền 1 px để nền chạm mép nào cũng thông nhau (vật chạm mép ảnh, vd. Quả bóng vàng ở mép trên, không chia nền thành "lỗ").
    ff = np.pad(solid, 1); mask = np.zeros((h + 4, w + 4), np.uint8); cv2.floodFill(ff, mask, (0, 0), 1)
    solid = solid | (1 - ff[1:-1, 1:-1])
    solid = cv2.erode(solid, np.ones((5, 5), np.uint8)).astype(np.float32)
    solid = cv2.GaussianBlur(solid, (0, 0), 2.0)
    # Ngôi sao Gemini góc phải dưới: bỏ quầng sáng ở 15% góc đó trừ khi thuộc khối đặc / người.
    corner = np.zeros((h, w), bool); corner[int(h * .85):, int(w * .85):] = True
    # keep_glow=False (poster có quầng sáng nâu cả nền, vd. Ronaldo IP): chỉ giữ khối đặc + người, bỏ quầng / hạt sáng
    glow = np.clip((mx - 10) / 150, 0, 1) if keep_glow else np.zeros_like(mx)
    glow[corner] = 0
    a = np.maximum(np.maximum(solid, seg * (solid > .01)), glow)
    a[corner] = np.maximum(solid, seg)[corner] * (solid[corner] > .5)
    rgb = img[..., ::-1].astype(np.float32)
    rgb = np.where(a[..., None] < 1, np.clip(rgb / np.maximum(a[..., None], 1e-3), 0, 255), rgb)
    im = Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8), 'RGBA')
    ys, xs = np.where(a > .05)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    side = max(x1 - x0, y1 - y0); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(im.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side)), (0, 0))
    return sq


def alpha_square(im):
    """Ảnh đã tách nền (PNG trong suốt): cắt ô vuông quanh vùng có hình, như cutout trả về."""
    a = np.asarray(im)[..., 3]; ys, xs = np.where(a > 12)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    side = max(x1 - x0, y1 - y0); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(im.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side)), (0, 0))
    return sq


def card(i):
    return np.asarray(Image.open(A(f'el-{i}-card.webp')).convert('RGBA')).astype(np.float32)


def soft_rect(x0, y0, x1, y1, f=1.2):
    m = np.zeros((H, W), np.float32); m[y0:y1, x0:x1] = 1
    return cv2.GaussianBlur(m, (0, 0), f)


def disc(cx, cy, r, f=1.0):
    m = np.zeros((H, W), np.float32); cv2.circle(m, (cx, cy), r, 1.0, -1, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), f)


_median = []


def median_card():
    if not _median:
        skip = {c['id'] for c in CARDS}
        fs = [f for f in glob.glob(A('el-*-card.webp')) if os.path.basename(f)[3:-10].isdigit() and int(os.path.basename(f)[3:-10]) not in skip]
        _median.append(np.median(np.array([np.asarray(Image.open(f).convert('RGBA')) for f in fs]).astype(np.float32), 0))
    return _median[0]


def build(c, art):
    blank = np.asarray(Image.open(A('portraits', 'blank', 'el.webp')).convert('RGBA')).astype(np.float32)
    out = card(c['base']).copy()
    # Khung trống chỉ phủ cột người (x ≥ 116); vai người cũ lấn sang dải trái → vá dải đó bằng trung vị mọi thẻ EL (né ô lương).
    strip = (soft_rect(84, 98, 122, 176, 2.0) * (1 - disc(80, 124, 19, 1.0)))[..., None]
    out[..., :3] = out[..., :3] * (1 - strip) + median_card()[..., :3] * strip
    z = blank[..., 3:4] / 255
    out[..., :3] = out[..., :3] * (1 - z) + blank[..., :3] * z
    for key, m in (('pos', soft_rect(60, 82, 98, 105)), ('wage', disc(80, 124, 17))):
        if c[key] == c['base']: continue
        src = card(c[key]); m = m[..., None]
        out[..., :3] = out[..., :3] * (1 - m) + src[..., :3] * m
    if c.get('pos_rb'):   # nền Nesta 4114 (chữ CB): C → R của Beckham 4116 (RM) dời phải 1 px; cột 78 lấy của R. Carlos 4115 (LB) cho sạch nét C cũ
        out[86:101, 70:78, :3] = card(4116)[86:101, 69:77, :3]; out[86:101, 78, :3] = card(4115)[86:101, 78, :3]
    t = c['width']
    p = art.resize((t, t), Image.Resampling.LANCZOS)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    layer.alpha_composite(p, (c['cx'] - t // 2, c['bottom'] - t))
    por = np.asarray(layer).astype(np.float32)
    if c.get('bfade'):   # ảnh cụt ngang ở đáy (thân chạm mép poster, vd. Evra): mờ dần bfade px cuối thay vì đường cắt thẳng
        f = c['bfade']; g = np.ones(H, np.float32); g[c['bottom'] - f:c['bottom']] = np.linspace(1, 0, f) ** 1.5
        por[..., 3] *= g[:, None]
    # Vùng ảnh = vùng người của khung trống ∪ dải giữa x 98–205 (ảnh huy hiệu rộng hơn người), trừ ô cấp; bên phải vẫn sau gai vàng khung.
    zz = np.maximum(cv2.GaussianBlur(cv2.erode(blank[..., 3], np.ones((3, 3), np.uint8)), (0, 0), 1.5) / 255, soft_rect(98, 45, 205, 209, 1.5))
    zz *= 1 - soft_rect(50, 170, 106, 208, 1.0)
    a = por[..., 3] / 255 * zz * (out[..., 3] / 255)
    out[..., :3] = out[..., :3] * (1 - a[..., None]) + por[..., :3] * a[..., None]
    if c.get('flagpng'):   # quốc tịch không có thẻ EL nào (vd. Việt Nam): dán cờ PNG (MY_FLAGS/<mã>.png) vào ô cờ x 99–118, y 246–257 (5:3)
        fl = Image.open(os.path.join(MY_FLAGS, c['flagpng'] + '.png')).convert('RGB'); fw, fh = fl.size; ch = round(fw * 3 / 5)
        fl = fl.crop((0, (fh - ch) // 2, fw, (fh - ch) // 2 + ch)).resize((20, 12), Image.Resampling.LANCZOS)
        out[246:258, 99:119, :3] = np.asarray(fl).astype(np.float32)
    return out, a


def over(cardimg, pa):
    """Lớp riêng cho khung động EL (như make-el-card-anim.py): ô OVR/vị trí, lương, cấp, hàng tên, hàng cờ + ảnh."""
    base = soft_rect(48, 46, 112, 104, 2.0)
    base = np.maximum(base, disc(80, 124, 16, 1.5))
    base = np.maximum(base, soft_rect(53, 172, 106, 206, 2.0))
    base = np.maximum(base, soft_rect(56, 210, 222, 240, 3.0))
    base = np.maximum(base, soft_rect(88, 237, 184, 266, 3.0))
    pa = cv2.GaussianBlur(cv2.dilate(pa, np.ones((3, 3), np.uint8)), (0, 0), 1.0)
    m = np.maximum(base, pa) * (cardimg[..., 3] / 255)
    return Image.fromarray(np.dstack([cardimg[..., :3], m * 255]).astype(np.uint8), 'RGBA')


def fx(c, pa):
    """Mặt nạ hạt vàng: lấy của thẻ nền, bỏ phần ảnh mới che."""
    f = np.asarray(Image.open(A(f"el-{c['base']}-fx.webp")).convert('RGBA')).astype(np.float32)
    f[..., 3] *= 1 - np.clip(cv2.dilate(pa, np.ones((5, 5), np.uint8)) * 1.5, 0, 1)
    return Image.fromarray(f.astype(np.uint8), 'RGBA')


_my = {}


def my_layout():
    """Bố cục + hàm vẽ thẻ MY: chạy phần đầu scripts/import-my.py (tới "if not CSS_ONLY:") ở chế độ --cards-only."""
    if not _my:
        path = os.path.join(ROOT, 'scripts', 'import-my.py')
        src = open(path, encoding='utf-8').read().split('\nif not CSS_ONLY:\n')[0]
        argv = sys.argv
        sys.argv = [path, MY_SRC, MY_FLAGS, r'D:/FCOvv-tmp/portraits-all', '--cards-only']
        _my['__file__'] = path
        try: exec(compile(src, path, 'exec'), _my)
        finally: sys.argv = argv
    return _my


_db = {}
def db_layout():
    """Hàm dựng thẻ DB: chạy phần đầu scripts/import-db.py (import + trim) và phần "Thẻ cầu thủ" (tới "# Xem thử"), bỏ phần ghi ảnh gói / hầm / huy hiệu."""
    if not _db:
        path = os.path.join(ROOT, 'scripts', 'import-db.py')
        text = open(path, encoding='utf-8').read()
        head = text.split('\n\n# Ảnh gói')[0]
        cards = text[text.index('# ===== Thẻ cầu thủ'):text.index('\n# Xem thử')]
        argv = sys.argv
        sys.argv = [path, DB_SRC]
        _db['__file__'] = path
        try: exec(compile(head + '\n\n' + cards, path, 'exec'), _db)
        finally: sys.argv = argv
    return _db


_pxr = {}
def pxr_layout():
    """Phần bố cục của scripts/import-pxr-cards.py (khung, chữ, logo, hàm build) — chỉ lấy đoạn trước khi ghi file."""
    if not _pxr:
        path = os.path.join(ROOT, 'scripts', 'import-pxr-cards.py'); src = open(path, encoding='utf-8').read()
        head = src[:src.index('\nif PREVIEW:')]
        argv = sys.argv; sys.argv = [path, MY_FLAGS, MY_FLAGS]   # thư mục chân dung không dùng: thẻ riêng tự đưa ảnh qua own_face
        _pxr['__file__'] = path
        try: exec(compile(head, path, 'exec'), _pxr)
        finally: sys.argv = argv
    return _pxr


def build_pxr(c, face):
    L = pxr_layout()
    L['own_face'] = lambda pid: face.resize((L['FACE'], L['FACE']), Image.Resampling.LANCZOS)
    over_, cardimg = L['build'](c['id'], dict(spid='', pos=c['pos'], wage=c['wage'], flag=c['flag']))
    return cardimg, over_


def db_art(c):
    """Ảnh thẻ riêng DB (PNG đã tách nền): clean = chỉ giữ mảng hình liền lớn nhất (bỏ vụn trắng sót quanh hình), rồi cắt sát."""
    im = Image.open(os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['src'])).convert('RGBA')
    if c.get('clean'):
        a = np.asarray(im).copy()
        n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 40).astype(np.uint8), 8)
        big = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
        keep = cv2.GaussianBlur(cv2.dilate(big, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 1.0)
        a[..., 3] = (a[..., 3] * keep).astype(np.uint8)
        im = Image.fromarray(a, 'RGBA')
    if c.get('crop'): im = im.crop(c['crop'])   # (x0, y0, x1, y1) trên ảnh gốc: ảnh cao / thân dài → lấy đầu + ngực cho ô ART_BOX ngang (580×450) to hơn
    if c.get('lfade'):   # thân chạm mép trái ảnh gốc (vd. N.Tungr 4919): mờ dần lfade px đầu thay vì đường cắt thẳng
        a = np.asarray(im).copy(); n = c['lfade']; a[:, :n, 3] = (a[:, :n, 3] * np.linspace(0, 1, n)[None, :]).astype(np.uint8); im = Image.fromarray(a, 'RGBA')
    return db_layout()['trim'](im)


def build_db(c):
    L = db_layout(); art = db_art(c)
    L['load_art'] = lambda pid: art.copy()   # build_card / miniface đọc ảnh qua load_art → trỏ sang ảnh thẻ riêng
    row = dict(id=str(c['id']), name=c['slug'], pos=c['pos'], wage=c['wage'], flag=c['flag'])
    return L['build_card'](row), L['miniface'](row)


def cut_white(path, body):
    """Ảnh nền trắng + ghế trắng: u2net_human_seg cho người; vùng thân phía dưới-phải (body = (y0, x0)) bù bằng mặt nạ màu
    (ghế / nền trắng nhạt màu: giữ điểm bão hoà > 0,18 hoặc rất tối, mảng liền > 3.000 px, lấp lỗ)."""
    img = np.ascontiguousarray(np.asarray(Image.open(path).convert('RGB'))[..., ::-1]); h, w = img.shape[:2]
    net = cv2.dnn.readNetFromONNX(U2NET)
    x = cv2.resize(img, (320, 320))[:, :, ::-1].astype(np.float32) / 255
    x = (x - np.array([0.485, 0.456, 0.406])) / np.array([0.229, 0.224, 0.225])
    net.setInput(x.transpose(2, 0, 1)[None].astype(np.float32)); o = net.forward()[0, 0]
    o = (o - o.min()) / (o.max() - o.min() + 1e-6)
    seg = np.clip((cv2.resize(o, (w, h), interpolation=cv2.INTER_CUBIC) - .3) / .4, 0, 1)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    color = ((hsv[..., 1] / 255 > .18) | (hsv[..., 2] / 255 < .3)).astype(np.uint8)
    color = cv2.morphologyEx(color, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    color = cv2.morphologyEx(color, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    n, parts, stats, _ = cv2.connectedComponentsWithStats(color, connectivity=8)
    keep = np.zeros_like(color)
    for i in range(1, n):
        if stats[i, 4] > 3000: keep[parts == i] = 1
    ff = keep.copy(); m = np.zeros((h + 2, w + 2), np.uint8); cv2.floodFill(ff, m, (0, 0), 1); keep = keep | (1 - ff)
    region = np.zeros((h, w), np.float32); region[body[0]:, body[1]:] = 1
    a = np.maximum(seg, cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 1.2) * cv2.GaussianBlur(region, (0, 0), 4))
    return Image.fromarray(np.dstack([img[..., ::-1], (a * 255).astype(np.uint8)]), 'RGBA')


def my_face(c):
    """Ô vuông chân dung từ ảnh đã tách nền (cut='white': tách nền trắng ở đây); co mép alpha 2 px (viền màu nền sót).
    Ô vượt ra ngoài ảnh (vd. y âm) thì phần thừa trong suốt."""
    path = os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['src'])
    im = cut_white(path, c['body']) if c.get('cut') == 'white' else cut_person(path, c.get('dark'), c.get('erase', ()), c.get('darks', ()), c.get('lights', ())) if c.get('cut') == 'person' else Image.open(path).convert('RGBA')
    a = np.asarray(im).copy()
    al = cv2.erode(a[..., 3], np.ones((5, 5), np.uint8))
    a[..., 3] = cv2.GaussianBlur(al, (0, 0), 1.0)
    for x0_, y0_, x1_, y1_ in c.get('clear', ()):   # vật thừa dính mép ảnh đã tách nền (vd. ghế cạnh Bao Bao CM 4908): xoá hẳn ô (x0, y0, x1, y1) trên ảnh gốc
        a[y0_:y1_, x0_:x1_, 3] = 0
    for x0_, y0_, x1_, y1_, kind_, lo_, hi_ in c.get('strands', ()):   # nền sáng lọt giữa các lọn tóc đen: trong khung (x0, y0, x1, y1), độ trong giảm dần khi max / min rgb đi từ lo tới hi (vd. R. Gullit 5657)
        q = a[y0_:y1_, x0_:x1_]; v = getattr(q[..., :3], kind_)(axis=2).astype(np.float32)
        q[..., 3] = (q[..., 3] * np.clip((hi_ - v) / (hi_ - lo_), 0, 1)).astype(np.uint8)
    if c.get('lfade'):   # ảnh bị cắt ở mép trái (thân chạm khung ảnh): mờ dần lfade px đầu để dời sang phải không lộ đường cắt thẳng
        n = c['lfade']; a[:, :n, 3] = (a[:, :n, 3] * np.linspace(0, 1, n)[None, :]).astype(np.uint8)
    if c.get('rfade'):   # như lfade, mép phải ảnh gốc
        n = c['rfade']; a[:, -n:, 3] = (a[:, -n:, 3] * np.linspace(1, 0, n)[None, :]).astype(np.uint8)
    if c.get('bfade'):   # như lfade, đáy ảnh gốc (thân bị cắt ngang ở đáy ảnh, vd. Vũ Mạnh Cường)
        n = c['bfade']; a[-n:, :, 3] = (a[-n:, :, 3] * np.linspace(1, 0, n)[:, None]).astype(np.uint8)
    if c.get('tfade'):   # như bfade, đỉnh ảnh gốc (tóc bị cắt ngang ở mép trên, vd. Cu Emm 4914)
        n = c['tfade']; a[:n, :, 3] = (a[:n, :, 3] * np.linspace(0, 1, n)[:, None]).astype(np.uint8)
    x0, y0, side = c['face']
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.alpha_composite(Image.fromarray(a, 'RGBA').crop((x0, y0, x0 + side, y0 + side)))
    if c.get('sfade'):   # (trái, phải) px tính trên ô vuông: tay dang rộng bị ô cắt ngang → mờ dần hai mép ô (vd. Bao Bao GK 4912)
        q = np.asarray(sq).copy(); l_, r_, *t_ = c['sfade']
        if l_: q[:, :l_, 3] = (q[:, :l_, 3] * np.linspace(0, 1, l_)[None, :]).astype(np.uint8)
        if r_: q[:, -r_:, 3] = (q[:, -r_:, 3] * np.linspace(1, 0, r_)[None, :]).astype(np.uint8)
        if t_ and t_[0]: q[:t_[0], :, 3] = (q[:t_[0], :, 3] * np.linspace(0, 1, t_[0])[:, None]).astype(np.uint8)   # (trái, phải, trên): tóc bị ô cắt ngang ở mép trên (vd. Chip 4920)
        sq = Image.fromarray(q, 'RGBA')
    return sq


# Mép trong của khung MY (px trên my-frame.png 427×572): vòm trên + răng vương miện.
MY_INNER_TOP = [(x / 3.513, y / 3.513) for x, y in (
    (263, 2000), (263, 432), (320, 372), (372, 328), (450, 290), (512, 272), (528, 312), (546, 301), (600, 284), (690, 272), (722, 280), (752, 303),
    (782, 280), (814, 272), (904, 284), (958, 301), (978, 312), (992, 272), (1054, 290), (1130, 328), (1184, 372), (1239, 432), (1239, 2000))]


def build_my(c, face):
    L = my_layout()
    W2, H2 = L['W'], L['H']
    over = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
    hx, hpos = L['hexagon'](L['COL_X'], L['HEX_CY'], L['HEX_R']); over.alpha_composite(hx, hpos)
    L['paste_center'](over, L['glyphs'](c['pos'], 'Bold', L['POS_H'], L['INK']), L['COL_X'], L['POS_CY'])
    L['paste_center'](over, L['glyphs'](c['wage'], 'Bold', L['WAGE_H'], L['INK']), L['COL_X'], L['HEX_CY'])
    flag = Image.open(os.path.join(MY_FLAGS, f"{c['flag']}.png")).convert('RGBA').resize((L['FLAG_W'], L['FLAG_H']), Image.Resampling.LANCZOS)
    L['paste_center'](over, flag, L['FLAG_CX'], L['ROW_CY'])
    tfc = Image.open(A('tfc-vip-logo.webp')).convert('RGBA')
    tfc = tfc.crop(tfc.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()); tfc.thumbnail((L['TFC_S'], L['TFC_S']), Image.Resampling.LANCZOS)
    L['paste_center'](over, tfc, L['TFC_CX'], L['ROW_CY'])
    logo = Image.open(os.path.join(MY_SRC, 'logo.png')).convert('RGBA')
    logo = logo.crop(logo.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()); logo.thumbnail((L['MYL_S'], L['MYL_S']), Image.Resampling.LANCZOS)
    L['paste_center'](over, logo, L['MYL_CX'], L['ROW_CY'])
    F = L['FACE']; fx0, fy0 = round(L['FACE_CX'] - F / 2), L['FACE_BOTTOM'] - F
    if c.get('art_at'): F, fx0, fy0 = c['art_at']   # (cạnh, x, y) ô chân dung đặt riêng (vd. X Đạo 5689)
    al = np.array(face.resize((F, F), Image.Resampling.LANCZOS))
    fade_y = np.ones(F); fade_y[-L['FACE_FADE']:] = np.linspace(1, 0, L['FACE_FADE'])
    fade_x = np.clip((L['FACE_RIGHT'] - (fx0 + np.arange(F))) / c.get('rsoft', 12), 0, 1)   # rsoft: mờ mép phải vùng chân dung rộng hơn (tóc / mặt chạm mép, vd. ATHU 4913)
    fade_x *= np.clip(np.arange(F) / 16, 0, 1)   # thẻ riêng: mờ cả mép trái (ảnh người chơi hay chạm mép, cắt thẳng trông cứng)
    al[..., 3] = (al[..., 3] * fade_x[None, :] * fade_y[:, None]).astype(np.uint8)
    if c.get('behind_top'):   # ảnh gốc cắt ngang đỉnh đầu: phần trên khuất sau viền khung + vương miện (MY_INNER_TOP) thay vì lộ đường cắt
        k = 4; hole = np.zeros((H2 * k, W2 * k), np.uint8)
        cv2.fillPoly(hole, [np.int32([(x * k, y * k) for x, y in MY_INNER_TOP])], 255)
        hole = np.asarray(Image.fromarray(hole).resize((W2, H2), Image.Resampling.LANCZOS)).astype(np.float32) / 255
        al[..., 3] = (al[..., 3] * hole[fy0:fy0 + F, fx0:fx0 + F]).astype(np.uint8)
    over.alpha_composite(Image.fromarray(al), (fx0, fy0))
    card = L['FRAME'].copy(); card.alpha_composite(over)
    return card, over


def cut_person(path, dark=None, erase=(), darks=(), lights=()):
    """Ảnh chụp có nền rối (sân khấu): u2net_human_seg, lấy mảng người liền lớn nhất, đóng + lấp lỗ (áo tối bị u2net để mờ), mép mềm."""
    img = np.ascontiguousarray(np.asarray(Image.open(path).convert('RGB'))[..., ::-1]); h, w = img.shape[:2]
    net = cv2.dnn.readNetFromONNX(U2NET)
    x = cv2.resize(img, (320, 320))[:, :, ::-1].astype(np.float32) / 255
    x = (x - np.array([0.485, 0.456, 0.406])) / np.array([0.229, 0.224, 0.225])
    net.setInput(x.transpose(2, 0, 1)[None].astype(np.float32)); o = net.forward()[0, 0]
    o = (o - o.min()) / (o.max() - o.min() + 1e-6)
    seg = cv2.resize(o, (w, h), interpolation=cv2.INTER_CUBIC)
    b = (seg > .45).astype(np.uint8)
    if dark:   # áo tối u2net cắt lẹm: bù điểm rất tối (max rgb < thr) trong vùng y ≥ y0, x ≥ x0 — dark = (y0, x0, thr)
        reg = np.zeros((h, w), np.uint8); reg[dark[0]:, dark[1]:] = 1
        b = b | ((img.max(2) < dark[2]).astype(np.uint8) * reg)
    for x0, y0, x1, y1, thr in darks:   # như dark nhưng theo khung chữ nhật (x0, y0, x1, y1, thr), vd. điện thoại đen giữa các ngón tay
        reg = np.zeros((h, w), np.uint8); reg[y0:y1, x0:x1] = 1
        b = b | ((img.max(2) < thr).astype(np.uint8) * reg)
    for x0, y0, x1, y1 in erase: b[y0:y1, x0:x1] = 0   # vật dính sát người (vd. móc treo tường cạnh má)
    for x0, y0, x1, y1, thr in lights:   # bỏ điểm SÁNG (min rgb > thr) trong khung (x0, y0, x1, y1, thr), vd. ô dù kem chạm đỉnh tóc đen (Gullit 4890)
        reg = np.zeros((h, w), np.uint8); reg[y0:y1, x0:x1] = 1
        b = b * (1 - (img.min(2) > thr).astype(np.uint8) * reg)
    b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    n, parts, stats, _ = cv2.connectedComponentsWithStats(b, connectivity=8)
    b = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
    ff = b.copy(); m = np.zeros((h + 2, w + 2), np.uint8); cv2.floodFill(ff, m, (0, 0), 1); b = b | (1 - ff)
    b = cv2.morphologyEx(b, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    a = cv2.GaussianBlur(cv2.erode(b, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.2)
    return Image.fromarray(np.dstack([img[..., ::-1], (a * 255).astype(np.uint8)]), 'RGBA')


_nar = {}


def naruto_ns():
    """Hàm dựng thẻ NARUTO: chạy phần "Thẻ cầu thủ" của scripts/import-naruto.py (tới "players = []") — KHÔNG chạy phần đầu (ghi ảnh gói / hầm / logo).
    SRC trỏ vào thư mục tạm chỉ có frame.png, card-4346.png và art-<id>.png của thẻ riêng."""
    if not _nar:
        path = os.path.join(ROOT, 'scripts', 'import-naruto.py')
        src = open(path, encoding='utf-8').read()
        head = src.split('\n# Ảnh gói:')[0]
        body = src.split('\n# ===== Thẻ cầu thủ')[1].split('\nplayers = []')[0]
        argv = sys.argv
        sys.argv = [path, r'D:/FCOvv-tmp/naruto-custom']
        _nar['__file__'] = path
        try: exec(compile(head + '\n# ===== Thẻ cầu thủ' + body, path, 'exec'), _nar)
        finally: sys.argv = argv
        os.makedirs(r'D:/FCOvv-tmp/naruto-custom', exist_ok=True)
        import shutil
        for f in ('frame.png', 'frame-sand.png', 'card-4346.png'): shutil.copyfile(os.path.join(NARUTO_SRC, f), os.path.join(r'D:/FCOvv-tmp/naruto-custom', f))
    return _nar


def naruto_tfc_logo(card):
    """Thay logo FC VIP (lấy từ thẻ mẫu Yamal) bằng logo TFC VIP, y như scripts/replace-naruto-logo.py."""
    ns = {}
    src = open(os.path.join(ROOT, 'scripts', 'replace-naruto-logo.py'), encoding='utf-8').read().split('\ndef main')[0]
    ns['__file__'] = os.path.join(ROOT, 'scripts', 'replace-naruto-logo.py'); exec(src, ns)
    logo = Image.open(A('tfc-vip-logo.webp')).convert('RGBA'); side = round(ns['WIDTH'] / 0.98)
    logo = logo.resize((side, side), Image.Resampling.LANCZOS)
    arr = np.asarray(card); x0, y0, x1, y1 = ns['BOX']
    mask = np.zeros(arr.shape[:2], np.uint8); mask[y0:y1, x0:x1] = (arr[y0:y1, x0:x1, :3].min(2) > 140).astype(np.uint8) * 255
    mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
    rgb = cv2.inpaint(np.ascontiguousarray(arr[..., :3][..., ::-1]), mask, 5, cv2.INPAINT_TELEA)[..., ::-1]
    out = Image.fromarray(np.dstack([rgb, arr[..., 3]]), 'RGBA')
    out.alpha_composite(logo, (ns['CENTER'][0] - side // 2, ns['CENTER'][1] - side // 2))
    return out


def build_naruto(c):
    ns = naruto_ns()
    raw = os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['src']); person = Image.open(raw)
    if person.mode != 'RGBA' or person.getchannel('A').getextrema()[0] == 255: person = cut_person(raw)   # ảnh đã tách nền sẵn (…-mask.py) thì giữ nguyên
    art = person.crop((c.get('art_left', 0), 0, c.get('art_right', person.width), c.get('art_bottom', person.height)))
    if c.get('rfade'):   # người chạm mép phải ảnh gốc: mờ dần `rfade` px cuối cho khỏi đường cắt thẳng
        al = np.asarray(art).copy(); n = c['rfade']; al[:, -n:, 3] = (al[:, -n:, 3] * np.linspace(1, 0, n)[None, :]).astype(np.uint8); art = Image.fromarray(al, 'RGBA')
    art.save(os.path.join(r'D:/FCOvv-tmp/naruto-custom', f"art-{c['id']}.png"))
    box = ns['ART_BOX']; ns['ART_BOX'] = c.get('art_box', box)   # chỗ đặt ảnh người (x0, y0, x1, y1) nếu khác mặc định
    card = ns['build_card'](dict(id=str(c['id']), pos=c['pos'], wage=c['wage'], flag=c['flag'], club=c.get('frame_club', c['club'])))   # frame_club='Real Madrid' → khung đồng hồ cát
    ns['ART_BOX'] = box
    x0, y0, side = c['face']
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.alpha_composite(person.crop((x0, y0, x0 + side, y0 + side)))
    if c.get('mini_lfade'):   # tay chạm mép trái ô mini face: mờ dần từ cột n0 tới n1 (px trên ô vuông) cho khỏi đường cắt thẳng, khỏi đè ô chân thuận
        n0, n1 = c['mini_lfade']; qa = np.asarray(sq).copy(); qa[..., 3] = (qa[..., 3] * np.clip((np.arange(side) - n0) / (n1 - n0), 0, 1)[None, :]).astype(np.uint8); sq = Image.fromarray(qa, 'RGBA')
    if c.get('mini_logo'):
        # Người dùng 2026-12-10: "logo T1 ngay trên đầu mini face" (bản đầu chữ T1 đỏ tự vẽ) → người dùng gửi logo T1 vàng 5 sao (PNG nền trong suốt,
        # scripts/data/mycard-src/<mini_logo>): cắt sát, cao 24 % ô, canh giữa theo đỉnh đầu (cột alpha cao nhất của người), đáy logo cách đỉnh đầu 6 px.
        al = np.asarray(sq)[..., 3]; rows = np.where(al.max(1) > 128)[0]; top = rows[0]
        cols = np.where(al[top:top + 25].max(0) > 128)[0]; cx = (cols[0] + cols[-1]) // 2
        logo = Image.open(os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['mini_logo'])).convert('RGBA')
        logo = logo.crop(logo.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()); hgt = round(side * .24)
        logo = logo.resize((round(logo.width * hgt / logo.height), hgt), Image.Resampling.LANCZOS)
        sq.alpha_composite(logo, (int(cx - logo.width // 2), int(max(2, top - 6 - hgt))))
    return naruto_tfc_logo(card), sq


def build_ip(c):
    """Thẻ IP (tier prime, 288×314): nền = thẻ IP `base` (vị trí, lục giác lương, ô cấp, hàng cờ), người cũ xoá bằng khung 0 của
    ip-frame-anim.webp (khung động, không có chân dung); vùng người cũ = alpha ip-over/<base>.webp trừ các ô cố định. Cờ lấy từ thẻ `flagcard`.
    Ảnh mới: cutout (bỏ nền đen) của ảnh gốc cắt theo `crop`, cạnh `width`, tâm x `cx`, đáy `bottom` (đáy mờ 18 px), né cột OVR / lương / ô cấp."""
    W3, H3 = 288, 314
    def rect(x0, y0, x1, y1, f=2.0):
        m = np.zeros((H3, W3), np.float32); m[y0:y1, x0:x1] = 1
        return cv2.GaussianBlur(m, (0, 0), f)
    hexm = np.zeros((H3, W3), np.float32); cv2.circle(hexm, (85, 141), 16, 1.0, -1, cv2.LINE_AA)
    # Như make-ip-card-anim.py: ô OVR + vị trí, lục giác lương, ô cấp, hàng nhãn + tên, hàng cờ · FC · huy hiệu.
    base = np.maximum.reduce([rect(52, 62, 114, 126), cv2.GaussianBlur(hexm, (0, 0), 1.5), rect(58, 192, 110, 224), rect(58, 226, 230, 255, 3.0), rect(96, 253, 190, 278, 3.0)])
    load = lambda f: np.asarray(Image.open(A(f)).convert('RGBA')).astype(np.float32)
    faces = {int(m.group(1)): m.group(2) for m in __import__('re').finditer(r"\{ id: (\d+),[^\n]*?cardFace: asset\('/assets/([^']+)'\)", open(os.path.join(ROOT, 'src', 'primePlayers.ts'), encoding='utf-8').read())}
    out = load(faces[c['base']]).copy()
    fr = Image.open(A('ip-frame-anim.webp')); fr.seek(0); blank = np.asarray(fr.convert('RGBA')).astype(np.float32)
    old = load(f"ip-over/{c['base']}.webp")[..., 3] / 255 * (1 - np.clip(base * 1.5, 0, 1))
    old = cv2.GaussianBlur(cv2.dilate(old, np.ones((7, 7), np.uint8)), (0, 0), 1.5)[..., None]
    out[..., :3] = out[..., :3] * (1 - old) + blank[..., :3] * old
    fm = rect(96, 256, 128, 279, 1.0)[..., None]
    out[..., :3] = out[..., :3] * (1 - fm) + load(faces[c['flagcard']])[..., :3] * fm
    if c.get('pos'):   # chữ vị trí in sẵn trên thẻ nền khác vị trí cần → chép vùng chữ từ thẻ IP `pos` (cùng khung, chữ ở x 71–92, y 107–122)
        pm = rect(64, 102, 100, 127, 1.0)[..., None]
        out[..., :3] = out[..., :3] * (1 - pm) + load(faces[c['pos']])[..., :3] * pm
    src = Image.open(os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['src'])).convert('RGBA')
    if c.get('crop'): src = src.crop(c['crop'])
    if c.get('alpha'): art = alpha_square(src)   # ảnh đã tách nền sẵn
    else:
        tmp = r'D:/FCOvv-tmp/ip-crop.png'; src.save(tmp); art = cutout(tmp, keep_glow=False); os.remove(tmp)
    t = c['width']; pimg = art.resize((t, t), Image.Resampling.LANCZOS)
    if c.get('rfade'):   # ảnh cắt ngang người ở mép phải (crop): mờ dần rfade px cuối để không lộ đường cắt thẳng
        pa_ = np.asarray(pimg).copy(); n = c['rfade']; pa_[:, -n:, 3] = (pa_[:, -n:, 3] * np.linspace(1, 0, n)[None, :]).astype(np.uint8); pimg = Image.fromarray(pa_, 'RGBA')
    if c.get('lfade') or c.get('tfade'):   # ảnh chữ nhật đặc (cận mặt): mờ dần mép trái / trên để không lộ cạnh thẳng, không đè cột OVR
        pa_ = np.asarray(pimg).copy()
        if c.get('lfade'): n = c['lfade']; pa_[:, :n, 3] = (pa_[:, :n, 3] * np.linspace(0, 1, n)[None, :]).astype(np.uint8)
        if c.get('tfade'): n = c['tfade']; pa_[:n, :, 3] = (pa_[:n, :, 3] * np.linspace(0, 1, n)[:, None]).astype(np.uint8)
        pimg = Image.fromarray(pa_, 'RGBA')
    layer = Image.new('RGBA', (W3, H3), (0, 0, 0, 0)); layer.alpha_composite(pimg, (c['cx'] - t // 2, c['bottom'] - t))
    por = np.asarray(layer).astype(np.float32)
    fade = np.clip((c['bottom'] - np.arange(H3)) / 18, 0, 1)[:, None]
    keep = (1 - np.clip(np.maximum.reduce([rect(52, 62, 114, 126), cv2.GaussianBlur(hexm, (0, 0), 1.5), rect(56, 190, 112, 226)]) * 1.3, 0, 1))
    a = por[..., 3] / 255 * fade * keep * (out[..., 3] / 255)
    out[..., :3] = out[..., :3] * (1 - a[..., None]) + por[..., :3] * a[..., None]
    pa = cv2.GaussianBlur(cv2.dilate(a, np.ones((3, 3), np.uint8)), (0, 0), 1.0)
    over = np.dstack([out[..., :3], np.maximum(base, pa) * (out[..., 3] / 255) * 255])
    return Image.fromarray(out.astype(np.uint8), 'RGBA'), Image.fromarray(over.astype(np.uint8), 'RGBA'), art


def juv_wage(im, text, cx=73, top=116, cap=10):
    """Lương trong lục giác thẻ JUVENTUS (259×282): tô kín số cũ bằng màu nền trong lục giác, vẽ số mới Bahnschrift đậm từng chữ 8×10 px cách 1 px
    (đo theo số 25 của J. Kohler 3731: chữ 64–81 × 116–126)."""
    a = np.asarray(im).copy(); reg = a[115:128, 63:83, :3]; dark = reg[reg.min(2) < 90]
    a[115:128, 63:83, :3] = np.median(dark, 0) if len(dark) else 20
    im = Image.fromarray(a, 'RGBA'); S = 8
    def font(sz):
        f = ImageFont.truetype('C:/Windows/Fonts/bahnschrift.ttf', sz)
        try: f.set_variation_by_name('Bold')
        except Exception: pass
        return f
    sz = 20
    while True:
        t = Image.new('L', (60 * S, 30 * S)); ImageDraw.Draw(t).text((10, 10), text, font=font(sz), fill=255); bb = t.getbbox()
        if bb and bb[3] - bb[1] >= cap * S: break
        sz += 1
    f = font(sz); layer = Image.new('RGBA', im.size, (0, 0, 0, 0)); dw, gap = 8, 1
    x = round(cx - (len(text) * dw + (len(text) - 1) * gap) / 2)
    for ch in text:
        big = Image.new('L', (30 * S, 30 * S)); ImageDraw.Draw(big).text((20, 20), ch, font=f, fill=255, stroke_width=2, stroke_fill=255)
        g = big.crop(big.getbbox()).resize((dw, cap), Image.Resampling.LANCZOS)
        wh = Image.new('RGBA', (dw, cap), (245, 245, 245, 255)); wh.putalpha(g); layer.alpha_composite(wh, (x, top)); x += dw + gap
    im.alpha_composite(layer); return im


def cut_flat_bg(path, rgb, tol=22):
    """Ảnh nền màu đặc (vd. Trường con 4922, nền xám đen 34,31,30): loang từ mép trên / trái / phải các điểm gần màu nền (không loang từ đáy:
    dây chuyền tối chạm đáy ảnh), mép mềm."""
    im = np.asarray(Image.open(path).convert('RGB')).astype(int)
    m = (np.abs(im - np.array(rgb)).max(2) < tol).astype(np.uint8)
    _, lab = cv2.connectedComponents(m, connectivity=4)
    edge = set(np.unique(np.concatenate([lab[0], lab[:, 0], lab[:, -1]]))) - {0}
    bg = cv2.morphologyEx(np.isin(lab, list(edge)).astype(np.float32), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    a = 1 - cv2.GaussianBlur(bg, (0, 0), 0.8)
    return Image.fromarray(np.dstack([im.astype(np.uint8), (a * 255).astype(np.uint8)]), 'RGBA')


def tkl_blank():
    """Khung TKL trống dựng từ 5 thẻ mùa (cùng khổ, cùng vị trí): điểm ảnh nào từ 2 thẻ trở lên giống nhau là nền; chỗ người luôn che thì vá loang."""
    S = np.stack([np.asarray(Image.open(A(f'tkl-{i}-card.webp')).convert('RGBA')).astype(np.int16) for i in range(4454, 4459)])
    best = np.zeros(S.shape[1:3], int); val = np.median(S, 0)
    for i in range(5):
        near = np.abs(S - S[i]).max(3) <= 16; n = near.sum(0); m = n > best
        val[m] = ((S * near[..., None]).sum(0) / n[..., None])[m]; best[m] = n[m]
    body = np.zeros(best.shape, bool); body[150:470, 180:446] = True
    out = S[0].astype(np.uint8).copy(); out[body] = val.astype(np.uint8)[body]; out[..., 3] = S[0][..., 3]
    hole = cv2.dilate(((best < 3) & body).astype(np.uint8), np.ones((7, 7), np.uint8))
    for x0, y0, x1, y1 in ((124, 216, 216, 256), (150, 288, 186, 320)):   # chữ vị trí + số lương (vàng kem, giữ viền lục giác)
        q = out[y0:y1, x0:x1].astype(int)
        hole[y0:y1, x0:x1] = cv2.dilate(((q[..., 0] > 185) & (q[..., 1] > 125) & (q[..., 1] - q[..., 2] > 15)).astype(np.uint8), np.ones((5, 5), np.uint8))
    hole[404:463, 119:214] = 0   # ô cấp "1"
    rgb = cv2.inpaint(out[..., 2::-1].copy(), hole, 5, cv2.INPAINT_TELEA)
    return Image.fromarray(np.dstack([rgb[..., ::-1], out[..., 3]]), 'RGBA')


def build_tkl(c):
    """Thẻ riêng mùa TKL (THREE KINGDOMS LEGEND): khung trống + ảnh đã tách nền + vị trí / lương / cờ; ô cấp nằm trên người như thẻ mùa. OVR / tên vẽ bằng HTML."""
    blank = tkl_blank(); src = Image.open(os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['src'])).convert('RGBA')
    x, y, wd = c['at']; art = src.resize((wd, round(src.height * wd / src.width)), Image.Resampling.LANCZOS)
    layer = Image.new('RGBA', blank.size, (0, 0, 0, 0)); layer.alpha_composite(art, (x, y))
    la = np.asarray(layer).copy(); la[:, 442:, 3] = 0; la[462:, :, 3] = 0; la[:, :126, 3] = 0
    out = blank.copy(); out.alpha_composite(Image.fromarray(la, 'RGBA'))
    for box in ((119, 404, 214, 462),): out.paste(blank.crop(box), box[:2])   # ô cấp
    hexa = np.asarray(blank)[272:334, 138:200].copy(); g = hexa[..., :3].astype(int)   # viền lục giác lương nằm trên áo
    hexa[..., 3] = cv2.GaussianBlur(((g[..., 0] > 185) & (g[..., 1] > 125)).astype(np.uint8) * 255, (0, 0), .6)
    out.alpha_composite(Image.fromarray(hexa, 'RGBA'), (138, 272))
    fl = Image.open(os.path.join(MY_FLAGS, c['flag'] + '.png')).convert('RGB'); fw, fh = fl.size; ch = min(fh, round(fw * 24 / 41))
    out.paste(fl.crop((0, (fh - ch) // 2, fw, (fh - ch) // 2 + ch)).resize((41, 24), Image.Resampling.LANCZOS), (206, 545))
    d = ImageDraw.Draw(out)
    def put(text, cx, top, cap, var):
        size = cap * 2
        def f():
            t = ImageFont.truetype(r'C:\Windows\Fonts\bahnschrift.ttf', size); t.set_variation_by_name(var); return t
        for _ in range(3):
            hb = d.textbbox((0, 0), 'H', font=f()); size = max(8, round(size * cap / (hb[3] - hb[1])))
        t = f(); hb = d.textbbox((0, 0), 'H', font=t)
        d.text((cx - d.textlength(text, font=t) / 2, top - hb[1]), text, font=t, fill=(244, 214, 148, 255), stroke_width=1, stroke_fill=(90, 20, 10, 160))
    put(c['pos'], 167, 224, 22, 'Bold SemiCondensed'); put(c['wage'], 168, 293, 21, 'Bold')
    x0, y0, sd = c['mini']; sq = Image.new('RGBA', (sd, sd), (0, 0, 0, 0)); sq.alpha_composite(src.crop((x0, y0, x0 + sd, y0 + sd)))
    return out, sq.resize((160, 160), Image.Resampling.LANCZOS)


def build_juv(c):
    """Thẻ riêng mùa JUVENTUS (259×282, OVR / tên vẽ HTML, CSS .face-<id> trong juventus-cards.css): nền = thẻ `base` (chữ vị trí, ô cấp,
    logo Juventus), người cũ xoá bằng khung trống portraits/blank/juventus.webp; ảnh mới đặt rộng `width`, tâm x `cx`, đáy `bottom` (mờ đáy bfade),
    chỉ trong vùng khung trống bên phải cột chữ (x ≥ 97); lương vẽ lại (juv_wage); cờ PNG dán vào ô cờ x 92–110, y 242–253."""
    out = Image.open(A(f"juventus-{c['base']}-card.webp")).convert('RGBA')
    blank = Image.open(A('portraits', 'blank', 'juventus.webp')).convert('RGBA'); out.alpha_composite(blank)
    # Khung trống chỉ tới x 203: vai người cũ (vd. áo sọc Kohler) còn đè viền vàng phải x 203–212 → vá dải đó bằng trung vị 14 thẻ JUVENTUS gốc (đa số lộ viền).
    med = np.median(np.array([np.asarray(Image.open(f).convert('RGBA')) for f in glob.glob(A('juventus-37*-card.webp'))]).astype(np.float32), 0)
    o = np.asarray(out).copy(); o[140:206, 203:213] = med[140:206, 203:213].astype(np.uint8); out = Image.fromarray(o, 'RGBA')
    srcp = os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['src'])
    src = cut_flat_bg(srcp, c['bg']) if c.get('bg') else Image.open(srcp).convert('RGBA')
    if c.get('crop'): src = src.crop(c['crop'])
    art = alpha_square(src); t = c['width']; Wj, Hj = out.size
    p = art.resize((t, t), Image.Resampling.LANCZOS)
    layer = Image.new('RGBA', (Wj, Hj), (0, 0, 0, 0)); layer.alpha_composite(p, (c['cx'] - t // 2, c['bottom'] - t))
    la = np.asarray(layer).astype(np.float32)
    if c.get('bfade'):
        f = c['bfade']; g = np.ones(Hj, np.float32); g[c['bottom'] - f:c['bottom']] = np.linspace(1, 0, f) ** 1.5; g[c['bottom']:] = 0
        la[..., 3] *= g[:, None]
    zone = cv2.GaussianBlur(cv2.erode(np.asarray(blank)[..., 3], np.ones((3, 3), np.uint8)), (0, 0), 1.0).astype(np.float32) / 255
    zone[:, :97] = 0
    la[..., 3] *= zone
    out.alpha_composite(Image.fromarray(la.astype(np.uint8), 'RGBA'))
    out = juv_wage(out, c['wage'])
    fl = Image.open(os.path.join(MY_FLAGS, c['flagpng'] + '.png')).convert('RGB'); fw, fh = fl.size; ch = round(fw * 12 / 19)
    fl = fl.crop((0, (fh - ch) // 2, fw, (fh - ch) // 2 + ch)).resize((19, 12), Image.Resampling.LANCZOS)
    o = np.asarray(out).copy(); o[242:254, 92:111, :3] = np.asarray(fl); out = Image.fromarray(o, 'RGBA')
    return out, art.resize((160, 160), Image.Resampling.LANCZOS)


ONLY = {int(v) for v in os.environ.get('ONLY_IDS', '').split(',') if v}   # ONLY_IDS=4837: chỉ dựng các thẻ này
for c in CARDS:
    if ONLY and c['id'] not in ONLY: continue
    if c['season'] == 'prime':
        cardimg, ov, art = build_ip(c)
        if c.get('mini'):   # miniface cắt sát đầu + vai từ ảnh gốc (x, y, cạnh); mini_src: ảnh riêng cho miniface (có nền → tách người bằng u2net)
            x0, y0, sd = c['mini']
            if c.get('mini_src'):
                msrc = cut_person(os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['mini_src']))
                if c.get('mini_bgdark'):   # nền tối kẹp giữa tay và thân (u2net lấp lỗ giữ lại): bỏ điểm rất tối (max rgb < thr) từ y0 trở xuống — áo sáng màu
                    y0b, thr, *xr = c['mini_bgdark']; ma = np.asarray(msrc).copy(); dk = (ma[..., :3].max(axis=2) < thr).astype(np.uint8); dk[:y0b] = 0
                    if xr: dk[:, :xr[0]] = 0   # (y0, thr, x0): chỉ xét từ x0 sang phải (giữ tóc tối sau gáy)
                    dk = cv2.morphologyEx(dk, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
                    n_, lab = cv2.connectedComponents(dk, connectivity=8); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
                    dk = np.isin(lab, list(edge)).astype(np.uint8)   # chỉ mảng tối chạm mép ảnh (nền), giữ chữ / logo đen trên áo
                    ma[..., 3] = (ma[..., 3] * (1 - cv2.GaussianBlur(dk.astype(np.float32), (0, 0), 1.0))).astype(np.uint8); msrc = Image.fromarray(ma, 'RGBA')
            else: msrc = Image.open(os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['src'])).convert('RGBA')
            sq = Image.new('RGBA', (sd, sd), (0, 0, 0, 0)); sq.alpha_composite(msrc.crop((x0, y0, x0 + sd, y0 + sd)))
            mini = sq.resize((160, 160), Image.Resampling.LANCZOS)
        else: mini = art.resize((160, 160), Image.Resampling.LANCZOS)
        if len(sys.argv) > 2 and sys.argv[1] == '--preview':
            d = sys.argv[2]; os.makedirs(d, exist_ok=True)
            ref = Image.open(A('prime-van-basten-v2-card.webp')).convert('RGBA')
            sheet = Image.new('RGBA', (288 * 3 + 200, 314), (60, 60, 60, 255))
            sheet.alpha_composite(cardimg, (0, 0)); sheet.alpha_composite(ov, (298, 0)); sheet.alpha_composite(ref, (596, 0)); sheet.alpha_composite(mini, (894, 60))
            sheet.resize((sheet.width * 2, sheet.height * 2), Image.Resampling.LANCZOS).save(os.path.join(d, f"{c['slug']}.png"))
            continue
        rv = c.get('rev', '')   # rev: hậu tố tên file khi sửa ảnh đã lên bản chạy thật (cache)
        cardimg.save(A(f"prime-{c['id']}-card{rv}.webp"), quality=92, method=6)
        ov.save(A('ip-over', f"{c['id']}{rv}.webp"), quality=90, method=6)
        mini.save(A('portraits', 'custom', f"{c.get('mini_out') or c['slug'] + rv}.webp"), quality=90, method=6)   # mini_out: tên file miniface riêng (dùng chung làm lựa chọn của cầu thủ)
        print(c['id'], c['slug'], 'ok')
        continue
    if c['season'] == 'juventus':
        cardimg, mini = build_juv(c)
        if len(sys.argv) > 2 and sys.argv[1] == '--preview':
            d = sys.argv[2]; os.makedirs(d, exist_ok=True)
            ref = Image.open(A(f"juventus-{c['base']}-card.webp")).convert('RGBA')
            sheet = Image.new('RGBA', (cardimg.width * 2 + 180, cardimg.height), (60, 60, 60, 255))
            sheet.alpha_composite(cardimg, (0, 0)); sheet.alpha_composite(ref, (cardimg.width + 10, 0)); sheet.alpha_composite(mini, (cardimg.width * 2 + 15, 60))
            sheet.resize((sheet.width * 2, sheet.height * 2), Image.Resampling.LANCZOS).save(os.path.join(d, f"{c['slug']}.png"))
            continue
        cardimg.save(A(f"juventus-{c['id']}-card.webp"), quality=92, method=6)
        mini.save(A('portraits', 'custom', f"{c['slug']}.webp"), quality=90, method=6)
        print(c['id'], c['slug'], 'ok')
        continue
    if c['season'] == 'db':
        cardimg, mini = build_db(c)
        if len(sys.argv) > 2 and sys.argv[1] == '--preview':
            d = sys.argv[2]; os.makedirs(d, exist_ok=True)
            ref = Image.open(A('db-4826-card.webp')).convert('RGBA')
            sheet = Image.new('RGBA', (cardimg.width * 2 + 260, cardimg.height), (60, 60, 60, 255))
            sheet.alpha_composite(cardimg, (0, 0)); sheet.alpha_composite(ref, (cardimg.width + 10, 0)); sheet.alpha_composite(mini, (cardimg.width * 2 + 15, 60))
            sheet.save(os.path.join(d, f"{c['slug']}.png"))
            continue
        cardimg.save(A(f"db-{c['id']}-card.webp"), quality=90, method=6)
        mini.save(A('portraits', 'custom', f"{c['slug']}.webp"), quality=90, method=6)
        print(c['id'], c['slug'], 'ok')
        continue
    if c['season'] == 'naruto':
        cardimg, face = build_naruto(c)
        mini = face.resize((160, 160), Image.Resampling.LANCZOS)
        if len(sys.argv) > 2 and sys.argv[1] == '--preview':
            d = sys.argv[2]; os.makedirs(d, exist_ok=True)
            ref = Image.open(A('naruto-4377-card-v2.webp' if c.get('frame_club') else 'naruto-4348-card-v2.webp')).convert('RGBA')
            sheet = Image.new('RGBA', (cardimg.width * 2 + 180, cardimg.height), (60, 60, 60, 255))
            sheet.alpha_composite(cardimg, (0, 0)); sheet.alpha_composite(ref, (cardimg.width + 10, 0)); sheet.alpha_composite(mini, (cardimg.width * 2 + 15, 60))
            sheet.save(os.path.join(d, f"{c['slug']}.png"))
            continue
        cardimg.save(A(f"naruto-{c['id']}-card.webp"), quality=92, method=6)
        mini.save(A('portraits', 'custom', f"{c.get('file', c['slug'])}.webp"), quality=90, method=6)   # file: tên ảnh đổi khi sửa ảnh đã lên bản chạy thật (cache)
        print(c['id'], c['slug'], 'ok')
        continue
    if c['season'] == 'tkl':
        cardimg, mini = build_tkl(c)
        if len(sys.argv) > 2 and sys.argv[1] == '--preview':
            d = sys.argv[2]; os.makedirs(d, exist_ok=True)
            ref = Image.open(A('tkl-4454-card.webp')).convert('RGBA')
            sheet = Image.new('RGBA', (cardimg.width * 2 + 180, cardimg.height), (60, 60, 60, 255))
            sheet.alpha_composite(cardimg, (0, 0)); sheet.alpha_composite(ref, (cardimg.width + 10, 0)); sheet.alpha_composite(mini, (cardimg.width * 2 + 15, 60))
            sheet.save(os.path.join(d, f"{c['slug']}.png"))
            continue
        cardimg.save(A(f"tkl-{c['id']}-card.webp"), quality=92, method=6)
        mini.save(A('portraits', 'custom', f"{c['slug']}.webp"), quality=90, method=6)
        print(c['id'], c['slug'], 'ok')
        continue
    if c['season'] == 'pxr':
        face = my_face(c)
        cardimg, ov = build_pxr(c, face)
        mini = (my_face({**c, 'src': c.get('mini_src', c['src']), 'face': c['mini_face'], 'sfade': c.get('mini_sfade', c.get('sfade'))}) if c.get('mini_face') else face).resize((160, 160), Image.Resampling.LANCZOS)
        if len(sys.argv) > 2 and sys.argv[1] == '--preview':
            d = sys.argv[2]; os.makedirs(d, exist_ok=True)
            ref = Image.open(A('pxr-4861-card-v2.webp')).convert('RGBA')
            sheet = Image.new('RGBA', (cardimg.width * 2 + 180, cardimg.height), (60, 60, 60, 255))
            sheet.alpha_composite(cardimg, (0, 0)); sheet.alpha_composite(ref, (cardimg.width + 10, 0)); sheet.alpha_composite(mini, (cardimg.width * 2 + 15, 60))
            sheet.save(os.path.join(d, f"{c['slug']}.png"))
            continue
        rv = c.get('rev', '')   # rev='-v2': sửa ảnh đã lên bản chạy thật → đổi tên cả hai lớp (App.tsx OVER_REV)
        cardimg.save(A(f"pxr-{c['id']}-card{rv}.webp"), quality=92, method=6)
        ov.save(A('pxr-over', f"{c['id']}{rv}.webp"), quality=90, method=6)
        mini.save(A('portraits', 'custom', f"{c['slug']}.webp"), quality=90, method=6)
        print(c['id'], c['slug'], 'ok')
        continue
    if c['season'] == 'my':
        face = my_face(c)
        cardimg, ov = build_my(c, face)
        mini = face.resize((160, 160), Image.Resampling.LANCZOS)
        if c.get('mini_face'): mini = my_face({**c, 'face': c['mini_face']}).resize((160, 160), Image.Resampling.LANCZOS)   # ô vuông riêng cho miniface khi người trên thẻ phải dời sang phải né cột thông số (vd. Hoàng Bảo 5658)
        if c.get('mini_src'):   # miniface riêng từ ảnh khác đã tách nền (vd. Bao Bao CB 4910, người dùng 2026-12-19): ô vuông mini=(x, y, cạnh) trên ảnh đó
            x0, y0, sd = c['mini']; msrc = Image.open(os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['mini_src'])).convert('RGBA')
            if c.get('mini_rfade'):   # mép phải ảnh gốc cắt thẳng (vd. ATHU 4913): mờ hẹp riêng cho miniface (rfade của thẻ quá rộng, ăn mất tóc)
                n = c['mini_rfade']; ma = np.asarray(msrc).copy(); ma[:, -n:, 3] = (ma[:, -n:, 3] * np.linspace(1, 0, n)[None, :]).astype(np.uint8); msrc = Image.fromarray(ma, 'RGBA')
            sq = Image.new('RGBA', (sd, sd), (0, 0, 0, 0)); sq.alpha_composite(msrc.crop((x0, y0, x0 + sd, y0 + sd)))
            if c.get('mini_bfade'):   # thân bị đáy ô cắt ngang: mờ dần mini_bfade px cuối của ô (tính trên ô vuông)
                n = c['mini_bfade']; qa = np.asarray(sq).copy(); qa[-n:, :, 3] = (qa[-n:, :, 3] * np.linspace(1, 0, n)[:, None]).astype(np.uint8); sq = Image.fromarray(qa, 'RGBA')
            mini = sq.resize((160, 160), Image.Resampling.LANCZOS)
        if len(sys.argv) > 2 and sys.argv[1] == '--preview':
            d = sys.argv[2]; os.makedirs(d, exist_ok=True)
            ref = Image.open(A('my-4706-card.webp')).convert('RGBA')
            sheet = Image.new('RGBA', (cardimg.width * 2 + 180, cardimg.height), (60, 60, 60, 255))
            sheet.alpha_composite(cardimg, (0, 0)); sheet.alpha_composite(ref, (cardimg.width + 10, 0)); sheet.alpha_composite(mini, (cardimg.width * 2 + 15, 60))
            sheet.save(os.path.join(d, f"{c['slug']}.png"))
            continue
        os.makedirs(A('my-over'), exist_ok=True)
        rv = c.get('rev', '')   # rev='-v2': ảnh thẻ MY đã lên bản chạy thật → đổi tên ảnh thẻ + lớp my-over (cache; App.tsx OVER_REV)
        cardimg.save(A(f"my-{c['id']}-card{rv}.webp"), quality=92, method=6)
        ov.save(A('my-over', f"{c['id']}{rv}.webp"), quality=90, method=6)
        mini.save(A('portraits', 'custom', f"{c.get('mini_out') or c['slug']}.webp"), quality=90, method=6)   # mini_out: tên file khác mã (sửa miniface đã phát hành → -v2, minifaces-custom.json "file")
        print(c['id'], c['slug'], 'ok')
        continue
    srcp = os.path.join(ROOT, 'scripts', 'data', 'mycard-src', c['src'])
    # cut='person': ảnh chụp nền tối có đốm sáng (vd. Inzaghi) — tách người bằng u2net (cut_person) thay cho cutout (cutout giữ cả đốm sáng nền).
    src_im = cut_person(srcp) if c.get('cut') == 'person' else Image.open(srcp).convert('RGBA')
    if c.get('crop'): src_im = src_im.crop(c['crop'])   # crop: chỉ lấy vùng (x0, y0, x1, y1) của ảnh gốc
    art = alpha_square(src_im) if c.get('alpha') or c.get('cut') else cutout(srcp)   # alpha: ảnh đã tách nền sẵn
    if c.get('feather'):   # ảnh giữ cả vật nền đặc (vd. phao bơi của Sicon): mờ dần 4 cạnh ô ảnh (tỉ lệ cạnh) thay vì bị vùng ảnh của khung cắt thẳng
        n = art.size[0]; r = np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (c['feather'] * n), 0, 1) ** 1.5
        aa = np.asarray(art).copy(); aa[..., 3] = (aa[..., 3] * np.minimum.outer(r, r)).astype(np.uint8); art = Image.fromarray(aa, 'RGBA')
    im, pa = build(c, art)
    cardimg = Image.fromarray(im.astype(np.uint8), 'RGBA')
    mini = art.resize((160, 160), Image.Resampling.LANCZOS)
    if c.get('mini_face'):   # ô vuông (x, y, cạnh) trên ảnh gốc cho miniface khi ảnh thẻ lấy cả thân
        x0, y0, sd = c['mini_face']; mini = Image.new('RGBA', (sd, sd), (0, 0, 0, 0)); mini.alpha_composite(src_im.crop((x0, y0, x0 + sd, y0 + sd))); mini = mini.resize((160, 160), Image.Resampling.LANCZOS)
    if len(sys.argv) > 2 and sys.argv[1] == '--preview':
        d = sys.argv[2]; os.makedirs(d, exist_ok=True)
        ref = Image.open(A(f"el-{c['base']}-card.webp")).convert('RGBA')
        sheet = Image.new('RGBA', (W * 2 + 180, H), (60, 60, 60, 255))
        sheet.alpha_composite(cardimg, (0, 0)); sheet.alpha_composite(ref, (W + 10, 0)); sheet.alpha_composite(mini, (W * 2 + 15, 60))
        sheet.resize((sheet.width * 3, sheet.height * 3), Image.Resampling.LANCZOS).save(os.path.join(d, f"{c['slug']}.png"))
        continue
    os.makedirs(A('el-over'), exist_ok=True)
    rv = c.get('rev', '')   # rev: hậu tố tên file khi sửa ảnh đã lên bản chạy thật (cache; App.tsx OVER_REV cho lớp el-over)
    cardimg.save(A(f"el-{c['id']}-card{rv}.webp"), lossless=True)
    fx(c, pa).save(A(f"el-{c['id']}-fx{rv}.webp"), lossless=True)
    over(im, pa).save(A('el-over', f"{c['id']}{rv}.webp"), quality=90, method=6)
    mini.save(A('portraits', 'custom', f"{c['slug']}.webp"), quality=90, method=6)
    print(c['id'], c['slug'], 'ok')
