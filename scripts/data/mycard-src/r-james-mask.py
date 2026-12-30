"""Tách người khỏi nền trắng cho thẻ riêng 5693 R. James (863×770, phóng ×2, áo Chelsea xanh, băng đội trưởng): như lunin-mask.py (loang nền trắng từ mép ảnh,
khử viền trắng ở mép). Dùng: python r-james-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 2
src = Image.open(sys.argv[1]).convert('RGB'); src = src.resize((src.width * K, src.height * K), Image.LANCZOS)
f = np.asarray(src).astype(np.float32); h, w = f.shape[:2]
white = (f.min(2) > 238).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(white, connectivity=4)
bg = np.zeros((h, w), np.uint8)
for i in range(1, n):
    x, y, ww, hh, area = stats[i]
    if x == 0 or y == 0 or x + ww == w or (y + hh == h and x > w * .65): bg[parts == i] = 1   # cả khe trắng giữa thân và tay phải, chạm đáy
ker = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
fg = cv2.morphologyEx(1 - bg, cv2.MORPH_OPEN, ker(5)); n, parts, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=4)
fg = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(fg, ker(5), borderValue=1).astype(np.float32), (0, 0), 1.4)
edge = (cv2.dilate(1 - fg, ker(15)) > 0) & (a > .02)   # mép: trừ phần trắng của nền hắt vào
inner = cv2.erode(fg, ker(11), borderValue=1).astype(np.float32); W = cv2.GaussianBlur(inner, (0, 0), 5)[..., None] + 1e-4
fill = cv2.GaussianBlur(f * inner[..., None], (0, 0), 5) / W
out = np.where((edge & (f.min(2) > fill.min(2) + 25))[..., None], fill, f)
Image.fromarray(np.dstack([np.clip(out, 0, 255).astype(np.uint8), (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[2])
