"""Tách người khỏi nền đen tuyệt đối (0,0,0) cho thẻ riêng 5663 Lưu Quốc Anh: áo + tóc cũng đen nên không dùng ngưỡng sáng hay u2net,
mà loang từ mép trên qua các điểm đen tuyệt đối. Dùng: python luu-quoc-anh-mask.py <ảnh gốc> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

img = np.asarray(Image.open(sys.argv[1]).convert('RGB'))
h, w = img.shape[:2]
black = (img.max(2) <= 2).astype(np.uint8)
black[1000:] = 0   # dưới vai chỉ còn áo
n, parts = cv2.connectedComponents(black, connectivity=4)
bg = np.isin(parts, [k for k in np.unique(np.r_[parts[0], parts[:900, 0], parts[:900, -1]]) if k]).astype(np.uint8)
person = cv2.morphologyEx(1 - bg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
n, parts, stats, _ = cv2.connectedComponentsWithStats(person, connectivity=8)
person = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
# Viền đen nhiễu nén quanh người: chỉ gọt trong dải 14 px sát mép — ngưỡng cao cạnh da (tai, má, cổ), ngưỡng thấp cạnh tóc / áo.
rim = (person == 1) & (cv2.distanceTransform(np.pad(person, ((1, 0), (0, 0)))[:, :], cv2.DIST_L2, 5)[1:] < 14)
thr = np.full((h, w), 9)
thr[430:835, :] = 60
thr[835:, :] = 12
cut = rim & (cv2.GaussianBlur(img.max(2), (0, 0), 1.0) < thr)
cut[1000:] = False
cut[120:262, 300:480] = cut[120:262, 660:830] = False   # viền đen của hai tai sticker
person[cut] = 0
person = (cv2.GaussianBlur(person.astype(np.float32), (0, 0), 3.0) > .5).astype(np.uint8)   # mép trơn
n, parts, stats, _ = cv2.connectedComponentsWithStats(person, connectivity=8)
person = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
inv = np.pad(1 - person, 1)   # lấp lỗ bên trong
n, parts = cv2.connectedComponents(inv[1:-1, 1:-1], connectivity=4)
keep = {k for k in np.unique(np.r_[parts[0], parts[:900, 0], parts[:900, -1]]) if k}
person = (~np.isin(parts, list(keep))).astype(np.uint8)
person = cv2.morphologyEx(person, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
a = cv2.GaussianBlur(person.astype(np.float32), (0, 0), 1.2)
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[2])
print(w, h, round(float(a.mean()), 3))
