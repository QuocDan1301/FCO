"""Nền trang chủ Giáng sinh (sân nhà vòm có cây thông, vòng nguyệt quế; người dùng gửi 2026-12-24): ảnh ngày + đêm 1344x756 → webp 1920x1080.
Chạy: python -I scripts/make-home-bg-xmas.py <ảnh ngày> <ảnh đêm> <thư mục dự án>
Hết mùa: nền BLUE LOCK cũ để ở D:/FCOvv-tmp/home-bg-bluelock (scripts/make-home-bg-bluelock.py), đổi lại 2 url trong src/home.css.
"""
import os, sys
import cv2, numpy as np

day, night, root = sys.argv[1:4]
for src, name in ((day, 'home-xmas-bg.webp'), (night, 'home-xmas-night-bg.webp')):
    im = cv2.imdecode(np.fromfile(src, np.uint8), cv2.IMREAD_COLOR); w = im.shape[1]
    out = cv2.resize(im.astype(np.float32), (1920, 1080), interpolation=cv2.INTER_LANCZOS4 if w < 1920 else cv2.INTER_AREA)
    if w < 1920: out = out + .45 * (out - cv2.GaussianBlur(out, (0, 0), 1.3))   # ảnh nhỏ hơn 1920: làm nét nhẹ sau khi phóng
    out = np.clip(out, 0, 255).astype(np.uint8)
    ok, buf = cv2.imencode('.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 86]); assert ok
    buf.tofile(os.path.join(root, 'public', 'assets', name)); b, g, r = out.mean((0, 1)).astype(int); print(name, len(buf) // 1024, 'KB', '#%02x%02x%02x' % (r, g, b))
