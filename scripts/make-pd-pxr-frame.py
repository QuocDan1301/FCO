# Nền khung Thông tin cầu thủ PXR (người dùng 2026-12-15: khung giấy kem viền đỏ chỉ vàng, cụm lông phượng ngọc đỏ góc trên phải,
# phượng hoàng lửa góc dưới trái, nền ngoài trong suốt, 1536×1024).
# Giấy kem bên trong viền (198, 161)–(1398, 784) = 1200×623 (tỉ lệ 1,93) dẹt hơn bảng 1264×848 (1,49) → kéo giãn cả ảnh sẽ méo phượng hoàng.
# Cách làm: chỉ giãn dọc dải y 360–525 (hai mép chỉ là viền thẳng, giữa là giấy kem + hình phượng mờ) thêm EXTRA px → giấy kem đúng tỉ lệ bảng.
# Giấy kem = mép bảng (bảng không có padding, nội dung sát mép), viền đỏ-vàng + hai cụm phượng hoàng nằm ngoài bảng như khung tranh.
# Chạy: python -I scripts/make-pd-pxr-frame.py scripts/data/pd-pxr-frame-src.png public/assets/pd-pxr-frame.webp [ảnh xem thử .png]
import sys
from PIL import Image
src, out = sys.argv[1:3]
prev = sys.argv[3] if len(sys.argv) > 3 else None
im = Image.open(src).convert('RGBA'); W, H = im.size
X0, Y0, X1, Y1 = 198, 161, 1398, 784        # giấy kem trong viền = mép bảng
B0, B1 = 360, 525                           # dải giãn
EXTRA = round((X1 - X0) * 848 / 1264) - (Y1 - Y0)   # 154
band = im.crop((0, B0, W, B1)).resize((W, B1 - B0 + EXTRA), Image.Resampling.LANCZOS)
res = Image.new('RGBA', (W, H + EXTRA), (0, 0, 0, 0))
res.alpha_composite(im.crop((0, 0, W, B0)), (0, 0))
res.alpha_composite(band, (0, B0))
res.alpha_composite(im.crop((0, B1, W, H)), (0, B1 + EXTRA))
res.save(out, quality=90, method=6)
print(f'{res.size} giay kem ({X0},{Y0})-({X1},{Y1 + EXTRA}) = {X1 - X0}x{Y1 - Y0 + EXTRA}')
if prev:
    pv = Image.new('RGBA', res.size, (20, 24, 40, 255)); pv.alpha_composite(res); pv.save(prev)
