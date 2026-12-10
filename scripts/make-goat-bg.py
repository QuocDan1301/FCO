"""Nền sự kiện G.O.A.T (người dùng 2026-12-09, ảnh 2720x1530: C. Ronaldo trái, Messi phải, sân vận động vàng).
Xoá dấu sao 4 cánh (dấu của công cụ tạo ảnh) ở góc dưới phải — cùng chỗ (2600, 1409) như nền trang chủ — rồi xuất
public/assets/goat/bg-1.webp 1920x1080.
Dấu nằm trên nếp áo Messi nên KHÔNG vá kiểu inpaint (làm nhoè nếp áo): dấu là lớp trắng mờ phủ lên ảnh
(điểm = a·255 + (1 − a)·nền), nên ước lượng a theo hình sao lõm 4 cánh rồi tính ngược lại nền; chỉ dải viền 3 px quanh mép sao mới vá inpaint.
Chạy: python -I scripts/make-goat-bg.py <ảnh gốc .png> <thư mục dự án> [ảnh xem thử góc .png]
"""
import os, sys
import cv2, numpy as np
sys.stdout.reconfigure(encoding="utf-8")

src, root = sys.argv[1:3]
preview = sys.argv[3] if len(sys.argv) > 3 else None
im8 = cv2.imdecode(np.fromfile(src, np.uint8), cv2.IMREAD_COLOR)
assert im8.shape[:2] == (1530, 2720), im8.shape
CX, CY, P = 2600, 1409, 70
roi8 = im8[CY - P:CY + P, CX - P:CX + P].copy()
roi = roi8.astype(np.float64)
yy, xx = np.mgrid[-P:P, -P:P].astype(np.float64)
def dist(cx=0.0, cy=0.0):   # "bán kính" sao lõm 4 cánh (astroid): |x|^(2/3) + |y|^(2/3) = r^(2/3)
    return (np.abs(xx - cx) ** (2 / 3) + np.abs(yy - cy) ** (2 / 3)) ** 1.5
def shape(r, cx=0.0, cy=0.0, soft=1.5):
    return np.clip((r - dist(cx, cy)) / soft + .5, 0, 1)

# Nền tạm (mượt, không sao) để ước lượng độ mờ từng điểm; rồi khớp a · hình sao (r, mép mềm, lệch tâm) theo bình phương nhỏ nhất.
area = shape(40) > 0
smooth = cv2.inpaint(roi8, area.astype(np.uint8) * 255, 15, cv2.INPAINT_NS).astype(np.float64).mean(2)
aest = (roi.mean(2) - smooth) / np.maximum(1, 255 - smooth)
best = None
for r in np.arange(20, 34, .5):
    for soft in (1, 2, 3, 4):
        for cx in np.arange(-1.5, 2, .5):
            for cy in np.arange(-1.5, 2, .5):
                m = shape(r, cx, cy, soft)[area]
                a = (aest[area] * m).sum() / max(1e-9, (m * m).sum())
                err = ((aest[area] - a * m) ** 2).sum()
                if best is None or err < best[0]: best = (err, r, soft, cx, cy, a)
_, r, soft, cx, cy, a = best
print(f'sao r={r} mềm={soft} lệch=({cx},{cy}) độ mờ={a:.3f}')
al = (a * shape(r, cx, cy, soft))[..., None]
fix = np.clip((roi - al * 255) / (1 - al), 0, 255).astype(np.uint8)
d = dist(cx, cy)
ring = ((d > r - soft - 2) & (d < r + soft + 1)).astype(np.uint8) * 255
fix = cv2.inpaint(fix, ring, 3, cv2.INPAINT_TELEA)
im = im8.copy(); im[CY - P:CY + P, CX - P:CX + P] = fix
if preview:
    cv2.imwrite(preview, cv2.resize(im[CY - 150:CY + 130, CX - 180:CX + 120], None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST))
else:
    out = cv2.resize(im, (1920, 1080), interpolation=cv2.INTER_AREA)
    os.makedirs(os.path.join(root, 'public', 'assets', 'goat'), exist_ok=True)
    ok, buf = cv2.imencode('.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 86]); assert ok
    buf.tofile(os.path.join(root, 'public', 'assets', 'goat', 'bg-1.webp'))
    print('bg-1.webp', len(buf) // 1024, 'KB')
