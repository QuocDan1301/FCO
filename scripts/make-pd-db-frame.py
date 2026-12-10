# Nền khung Thông tin cầu thủ DB (người dùng 2026-12-09 "xóa viền ngoài đi"): cắt bỏ dải tím + chỉ vàng + nền nâu xám quanh ảnh,
# vá 4 góc khuyết bằng inpaint, chỉ giữ giấy kem + rồng thần + 7 viên ngọc rồng.
# Chạy: python scripts/make-pd-db-frame.py scripts/data/pd-db-frame-src.png public/assets/pd-db-frame.webp <ảnh xem thử .png>
import sys, numpy as np, cv2
from PIL import Image
src, out, prev = sys.argv[1:4]
rgb = np.array(Image.open(src).convert('RGB')); H, W = rgb.shape[:2]
X0, Y0, X1, Y1 = 22, 28, 1512, 990
R0 = 80
im = rgb.copy().astype(np.int32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
cream = (r > 225) & (g > 195) & (b > 140)
green = (g > r + 10)
yy, xx = np.mgrid[0:H, 0:W]
near = np.zeros((H, W), bool)
for cx, cy in ((0, 0), (W, 0), (0, H), (W, H)):
    near |= (xx - cx) ** 2 + (yy - cy) ** 2 < R0 ** 2
mask = (near & ~cream & ~green).astype(np.uint8) * 255
mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
fixed = cv2.inpaint(rgb, mask, 7, cv2.INPAINT_TELEA)
crop = fixed[Y0:Y1, X0:X1]
Image.fromarray(crop).save(prev)
im2 = Image.fromarray(crop); w = 1264
im2.resize((w, round(w * im2.height / im2.width)), Image.LANCZOS).save(out, 'WEBP', quality=88, method=6)
h, w2 = crop.shape[:2]
z = [Image.fromarray(crop[y:y + 100, x:x + 100]).resize((300, 300), Image.NEAREST) for x, y in ((0, 0), (w2 - 100, 0), (0, h - 100), (w2 - 100, h - 100))]
s = Image.new('RGB', (1230, 300), 'white')
for i, m in enumerate(z): s.paste(m, (i * 310, 0))
s.save(prev.replace('.png', '-corners.png'))
print(crop.shape)
