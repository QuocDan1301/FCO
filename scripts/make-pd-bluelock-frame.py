# Nền khung Thông tin cầu thủ BLUE LOCK (người dùng 2026-12-23 "Thêm khung riêng ở bảng Thông tin cầu thủ cho mùa BL": khung thép viền neon xanh,
# ổ khoá ngũ giác + xích góc trên phải, xích đứt góc dưới trái, giấy xanh trắng ô lục giác, nền ngoài trong suốt, 1536×1024).
# Giấy bên trong viền neon (90, 131)–(1446, 907) = 1356×776 (tỉ lệ 1,75) dẹt hơn bảng 1264×848 (1,49) → kéo giãn cả ảnh sẽ méo ổ khoá và xích.
# Cách làm như khung PXR: chỉ giãn dọc dải y 360–620 (hai mép chỉ là viền thẳng, giữa là giấy + nét lục giác mờ) thêm EXTRA px → giấy đúng tỉ lệ bảng.
# Giấy = mép bảng, viền thép + ổ khoá + xích nằm ngoài bảng như khung tranh.
# Chạy: python -I scripts/make-pd-bluelock-frame.py scripts/data/pd-bluelock-frame-src.png public/assets/pd-bluelock-frame.webp [ảnh xem thử .png]
import sys
from PIL import Image
src, out = sys.argv[1:3]
prev = sys.argv[3] if len(sys.argv) > 3 else None
im = Image.open(src).convert('RGBA'); W, H = im.size
X0, Y0, X1, Y1 = 90, 131, 1446, 907         # giấy trong viền neon = mép bảng
B0, B1 = 360, 620                           # dải giãn
EXTRA = round((X1 - X0) * 848 / 1264) - (Y1 - Y0)   # 134
band = im.crop((0, B0, W, B1)).resize((W, B1 - B0 + EXTRA), Image.Resampling.LANCZOS)
res = Image.new('RGBA', (W, H + EXTRA), (0, 0, 0, 0))
res.alpha_composite(im.crop((0, 0, W, B0)), (0, 0))
res.alpha_composite(band, (0, B0))
res.alpha_composite(im.crop((0, B1, W, H)), (0, B1 + EXTRA))
res.save(out, quality=90, method=6)
pw, ph = X1 - X0, Y1 - Y0 + EXTRA
print(f'{res.size} giay ({X0},{Y0})-({X1},{Y1 + EXTRA}) = {pw}x{ph}')
print(f'css: left:{-X0 / pw * 100:.3f}%;top:{-Y0 / ph * 100:.3f}%;width:{W / pw * 100:.3f}%;height:{(H + EXTRA) / ph * 100:.3f}%')
if prev:
    pv = Image.new('RGBA', res.size, (20, 24, 40, 255)); pv.alpha_composite(res); pv.convert('RGB').save(prev, quality=88)
