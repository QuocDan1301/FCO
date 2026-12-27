"""Tách người khỏi nền ca rô in sẵn trong ảnh cho thẻ riêng 5675 Trần Hà Linh (mũ bảo hiểm đen, áo thun đen): u2net_human_seg khoanh vùng,
loang từ ngoài vào qua các điểm xám trung tính sáng (ô ca rô), rồi co + làm mềm mép. Xoá thùng hàng bên phải và phần dưới ngực.
Dùng: python tran-ha-linh-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB')
img = np.asarray(src)
h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
x = cv2.resize(img, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
rgb = img.astype(np.int16)
gray = ((rgb.max(2) - rgb.min(2) < 20) & (rgb.max(2) > 118)).astype(np.uint8)   # hai màu ô ca rô ≈ 150 và 225
core = cv2.erode((p > .6).astype(np.uint8), ker(33))                             # lõi người: không loang vào
out = ((gray == 1) | (p < .08)) & (core == 0)
n, parts = cv2.connectedComponents(out.astype(np.uint8), connectivity=8)
edge = np.unique(np.r_[parts[0], parts[:, 0], parts[:, -1]])
m = 1 - np.isin(parts, [k for k in edge if k]).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(9))
# Mũ: vệt sáng xám trùng màu ô ca rô nên lấy theo viền vẽ tay.
HELMET = [(530, 3), (550, 4), (570, 10), (590, 20), (608, 32), (622, 47), (632, 62), (641, 80), (646, 95), (651, 112), (656, 130), (657, 155), (654, 180), (645, 205),
          (430, 205), (418, 185), (410, 162), (407, 145), (409, 120), (413, 100), (420, 80), (430, 58), (442, 42), (460, 27), (480, 16), (500, 9)]
hel = cv2.fillPoly(np.zeros((h, w), np.uint8), [cv2.approxPolyDP(np.int32(HELMET), 0, True)], 1)
m[:180] = hel[:180]; m |= hel
# Ô ca rô kẹt trong hai khe nách (không nối ra ngoài).
for x0, y0, x1, y1 in ((295, 620, 349, 820), (712, 585, 806, 668)):
    g = cv2.dilate(cv2.morphologyEx(gray[y0:y1, x0:x1], cv2.MORPH_OPEN, ker(5)), ker(5))
    m[y0:y1, x0:x1][g == 1] = 0
m[cv2.fillPoly(np.zeros((h, w), np.uint8), [np.int32([(712, 668), (800, 636), (910, 660), (w, 690), (w, h), (712, h)])], 1) == 1] = 0   # thùng hàng
m[820:] = 0
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, ker(7))
m[:3] = 0
m = cv2.erode((cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) > .5).astype(np.uint8), ker(3))
a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.1)
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
print(w, h, round(float(a.mean()), 3))
