"""Nền trang chủ mùa BLUE LOCK (sân trong nhà vòm, người dùng gửi 2026-12-24): ảnh ngày + đêm 1344x756 → webp 1920x1080.
Làm mờ vết ngôi sao 4 cánh (dấu của công cụ tạo ảnh) còn sót trên vệt sáng ở lối đi góc phải, quanh (1224, 638).
Chạy: python -I scripts/make-home-bg-bluelock.py <ảnh ngày> <ảnh đêm> <thư mục dự án>
"""
import os, sys
import cv2, numpy as np

day, night, root = sys.argv[1:4]
for src, name in ((day, 'home-bluelock-bg.webp'), (night, 'home-bluelock-night-bg.webp')):
    im = cv2.imdecode(np.fromfile(src, np.uint8), cv2.IMREAD_COLOR); h, w = im.shape[:2]; k = w / 1344
    yy, xx = np.mgrid[0:h, 0:w]
    m = np.clip((31 * k - np.hypot(xx - 1224 * k, yy - 638 * k)) / (9 * k), 0, 1)[..., None]
    f = im.astype(np.float32)
    grain = f - cv2.GaussianBlur(f, (0, 0), 1.2 * k)          # giữ hạt của mặt sàn
    f = f * (1 - m) + (cv2.GaussianBlur(f, (0, 0), 11 * k) + grain * .5) * m
    out = cv2.resize(f, (1920, 1080), interpolation=cv2.INTER_LANCZOS4 if w < 1920 else cv2.INTER_AREA)
    if w < 1920: out = out + .45 * (out - cv2.GaussianBlur(out, (0, 0), 1.3))   # ảnh nhỏ hơn 1920: làm nét nhẹ sau khi phóng
    ok, buf = cv2.imencode('.webp', np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86]); assert ok
    buf.tofile(os.path.join(root, 'public', 'assets', name)); print(name, len(buf) // 1024, 'KB')
