"""Xoá dấu sao 4 cánh (dấu của công cụ tạo ảnh) ở góc dưới phải 2 ảnh nền trang chủ rồi xuất lại webp 1920x1080.
Người dùng 2026-12-09: "xóa dấu sao ở góc 2 ảnh nền đi". Dấu là lớp trắng bán trong suốt rộng ~50 px quanh (2600, 1410) trên ảnh gốc 2720x1530.
Chạy: python -I scripts/clean-home-bg-star.py <ảnh ngày gốc .png> <ảnh đêm gốc .png> <thư mục dự án> [thư mục xem thử]
"""
import os, sys
import cv2, numpy as np

CX, CY, R = 2600, 1410, 40          # tâm dấu sao và bán kính vùng dò trên ảnh gốc
def clean(src):
    im = cv2.imdecode(np.fromfile(src, np.uint8), cv2.IMREAD_COLOR)
    assert im.shape[:2] == (1530, 2720), im.shape
    x0, y0, x1, y1 = CX - 90, CY - 90, CX + 90, CY + 90
    roi = im[y0:y1, x0:x1]
    # Dấu sao sáng hơn nền nước quanh nó: so với bản làm mờ trung vị cỡ lớn (nền không có sao).
    base = cv2.medianBlur(roi, 61)
    diff = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY).astype(int) - cv2.cvtColor(base, cv2.COLOR_BGR2GRAY).astype(int)
    yy, xx = np.mgrid[0:y1 - y0, 0:x1 - x0]
    near = (xx - 90) ** 2 + (yy - 90) ** 2 <= R * R
    mask = ((diff > 7) & near).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    mask = cv2.dilate(mask, np.ones((7, 7), np.uint8))
    im[y0:y1, x0:x1] = cv2.inpaint(roi, mask, 6, cv2.INPAINT_TELEA)
    return im, int(mask.sum() // 255)

day, night, root = sys.argv[1:4]
preview = sys.argv[4] if len(sys.argv) > 4 else None
for src, name in ((day, 'home-kame-bg.webp'), (night, 'home-kame-night-bg.webp')):
    im, n = clean(src)
    if preview:
        cv2.imwrite(os.path.join(preview, name + '.png'), cv2.resize(im[CY - 125:CY + 120, CX - 180:CX + 120], None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4))
    else:
        out = cv2.resize(im, (1920, 1080), interpolation=cv2.INTER_LANCZOS4)
        ok, buf = cv2.imencode('.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 84]); assert ok
        buf.tofile(os.path.join(root, 'public', 'assets', name))
    print(name, 'mask', n, 'px')
