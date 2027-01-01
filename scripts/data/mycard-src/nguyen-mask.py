"""Thẻ riêng 5708 Nguyên: ảnh gửi đã tách nền sẵn (1080×1440, nhãn dán khăn + râu có sẵn trong ảnh) — chỉ lấy từ vai trở lên và co mép 3 px để bỏ viền màu nền sót.
Dùng: python nguyen-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

a = np.asarray(Image.open(sys.argv[1]).convert('RGBA').crop((0, 130, 1080, 1010))).copy()
m = (a[..., 3] > 128).astype(np.uint8); n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=8); m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
a[..., 3] = 255 * cv2.GaussianBlur(cv2.erode(cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(7)), ker(7), borderValue=1).astype(np.float32), (0, 0), 1.3)
Image.fromarray(a, 'RGBA').save(sys.argv[2])
