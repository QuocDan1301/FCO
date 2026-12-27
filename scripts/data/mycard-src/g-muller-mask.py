"""Tách người khỏi nền đen tuyệt đối cho thẻ riêng 5673 G. Müller (tóc nâu đen bay, áo trắng): loang từ mép ảnh qua các điểm gần đen,
rồi làm mềm mép tóc theo độ sáng. Dùng: python g-muller-mask.py <ảnh gốc> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

img = np.asarray(Image.open(sys.argv[1]).convert('RGB'))
h, w = img.shape[:2]
lum = cv2.GaussianBlur(img.max(2).astype(np.float32), (0, 0), .8)
dark = (lum <= 7).astype(np.uint8)
n, parts = cv2.connectedComponents(dark, connectivity=4)
edge = np.unique(np.r_[parts[0], parts[:, 0], parts[:, -1], parts[-1]])
bg = np.isin(parts, [k for k in edge if k]).astype(np.uint8)
person = 1 - bg
n, parts, stats, _ = cv2.connectedComponentsWithStats(person, connectivity=8)
person = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
person = cv2.morphologyEx(person, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
person = cv2.morphologyEx(person, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
# Viền đen quanh áo trắng: gọt điểm tối trong dải 7 px sát mép (trừ cổ áo xanh đen + tóc).
rim = (person == 1) & (cv2.distanceTransform(cv2.copyMakeBorder(person, 1, 1, 1, 1, cv2.BORDER_REPLICATE), cv2.DIST_L2, 5)[1:-1, 1:-1] < 7)
cut = rim & (lum < 130)
cut[:462] = False
cut[:480, 390:660] = False
cut[900:, :25] = False   # bàn tay + cổ tay áo sát mép trái
person[cut] = 0
person = (cv2.GaussianBlur(person.astype(np.float32), (0, 0), 1.6) > .5).astype(np.uint8)
a = cv2.GaussianBlur(person.astype(np.float32), (0, 0), 1.1)
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[2])
print(w, h, round(float(a.mean()), 3))
