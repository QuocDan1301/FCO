# Nền khung Thông tin cầu thủ MY: bỏ dải viền be bên ngoài đường chỉ vàng (người dùng 2026-12-06 "bỏ viền ngoài đi"),
# giữ nguyên hai cụm ngọc ở góc trên phải / dưới trái thò ra ngoài.
# Cách tách: loang (flood fill) từ mép ảnh qua dải be — so với điểm kề bên (dải be chuyển màu từ từ, có bóng đổ) nên dừng ở viền vàng
# sắc nét của cụm ngọc; mọi thứ bên trong viền cụm ngọc giữ nguyên kể cả chỗ cùng màu be (lần đầu lọc theo màu làm lấm tấm mép cánh).
# Chạy: python scripts/make-pd-my-frame.py scripts/data/pd-my-frame-src.png public/assets/pd-my-frame-v3.webp <ảnh xem thử .png>
import sys, numpy as np, cv2
from PIL import Image
src, out, prev = sys.argv[1:4]
rgb = np.array(Image.open(src).convert('RGB')); H, W = rgb.shape[:2]
X0, Y0, X1, Y1 = 24, 36, 1513, 993             # đường chỉ vàng (giữ cả chỉ) = mép bảng
img = cv2.GaussianBlur(rgb, (0, 0), .8)        # bớt nhiễu nén để vệt loang không lọt qua khe
mask = np.zeros((H + 2, W + 2), np.uint8)
mask[1 + Y0:1 + Y1, 1 + X0:1 + X1] = 1         # vùng trong: rào chắn
flags = 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8)
seeds = [(x, 0) for x in range(0, W, 8)] + [(x, H - 1) for x in range(0, W, 8)] + [(0, y) for y in range(0, H, 8)] + [(W - 1, y) for y in range(0, H, 8)]
for x, y in seeds:
    if mask[y + 1, x + 1] == 0:
        cv2.floodFill(img, mask, (x, y), 0, (3, 3, 3), (3, 3, 3), flags)
bg = mask[1:-1, 1:-1] == 255
a = (~bg).astype(np.float32)
a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))   # bỏ hạt lẻ còn sót trên dải
# chỉ giữ mảng dính vào vùng trong (cụm ngọc), bỏ đốm rời trên dải
n, lab = cv2.connectedComponents((a > .5).astype(np.uint8))
core = lab[H // 2, W // 2]
a = (lab == core).astype(np.float32)
a = cv2.GaussianBlur(a, (0, 0), .7)
a[Y0:Y1, X0:X1] = 1
rgba = np.dstack([rgb, (a * 255).astype(np.uint8)])
Image.fromarray(rgba, 'RGBA').save(out, quality=90, method=6)
pv = Image.new('RGBA', (W, H), (40, 20, 80, 255)); pv.alpha_composite(Image.fromarray(rgba, 'RGBA'))
pv.convert('RGB').save(prev)
print('ok')
