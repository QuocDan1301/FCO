"""Ảnh nguồn thẻ riêng 5676 P.Cam: ảnh chụp tối, mờ nhoè, người nhìn nghiêng. Viền vẽ tay theo bản làm sáng, mép mềm hợp độ mờ của ảnh; khử nhiễu + nâng sáng.
Dùng: python p-cam-mask.py <ảnh gốc 960×1280> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

img = np.asarray(Image.open(sys.argv[1]).convert('RGB'))
h, w = img.shape[:2]
# Toạ độ trên bản xem 720×960 (×4/3 ra ảnh gốc): đỉnh tóc → trán → mũi → cằm → cổ → ngực → lưng → gáy.
P = [(320, 306), (365, 309), (405, 322), (440, 348), (462, 385), (464, 425), (474, 480), (488, 530), (497, 575), (494, 615), (487, 660), (471, 703), (445, 728), (408, 738),
     (425, 762), (452, 800), (478, 850), (505, 900), (530, 962), (60, 962), (72, 900), (98, 840), (135, 785), (180, 735), (190, 695), (166, 640), (152, 570), (152, 500), (166, 440), (195, 385), (235, 337), (278, 313)]
c = np.float32(P) * 4 / 3
pts = np.concatenate([(lambda t: ((2 * b) + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t ** 2 + (3 * b - a - 3 * d + e) * t ** 3) / 2)(np.linspace(0, 1, 12)[:-1, None])
                      for a, b, d, e in ((c[i - 1], c[i], c[(i + 1) % len(c)], c[(i + 2) % len(c)]) for i in range(len(c)))])   # đường cong Catmull-Rom
m = cv2.copyMakeBorder(cv2.fillPoly(np.zeros((h, w), np.uint8), [np.int32(np.round(pts))], 255), 0, 60, 0, 0, cv2.BORDER_REPLICATE)
a = cv2.GaussianBlur(m, (0, 0), 7)[:h]
x = cv2.GaussianBlur(img, (0, 0), 3).astype(np.float32) / 255   # ảnh gốc đã nhoè nặng: chỉ mất hạt nhiễu, không mất nét
x = np.clip(x ** .62 * 1.12, 0, 1)
Image.fromarray(np.dstack([(x * 255).astype(np.uint8), a]), 'RGBA').save(sys.argv[2])
