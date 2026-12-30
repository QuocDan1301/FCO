"""Tách người khỏi nền sấm vàng + huy hiệu lớn cho thẻ riêng 5695 Lê Minh Quang (1254×1254, áo Real trắng dài tay): u2net_human_seg → GrabCut, vẽ tay hai vai + khe nách.
Dùng: python le-minh-quang-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 1
ADD = [[(735, 565), (835, 565), (835, 700), (735, 700)]]   # vùng chắc chắn là người
DEL = [[(200, 300), (546, 300), (556, 340), (560, 358), (530, 371), (500, 381), (470, 390), (440, 397), (400, 403), (385, 409), (366, 422), (345, 430), (330, 432), (290, 441), (258, 458), (235, 462), (200, 470)], [(783, 290), (1000, 290), (1000, 500), (982, 487), (965, 471), (940, 456), (910, 441), (880, 422), (850, 404), (810, 385), (784, 374)],
       [(196, 652), (212, 645), (270, 638), (346, 628), (353, 655), (362, 690), (366, 715), (364, 755), (358, 800), (349, 850), (341, 900), (326, 950), (280, 1000), (170, 1000), (180, 760)]]   # vùng nền còn sót
src = Image.open(sys.argv[1]).convert('RGB'); src = src.resize((src.width * K, src.height * K), Image.LANCZOS)
img = np.asarray(src).copy(); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
x = cv2.resize(img, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
gc[p > .5] = cv2.GC_PR_FGD
gc[cv2.erode((p > .85).astype(np.uint8), ker(int(max(h, w) * .025) | 1), borderValue=1) == 1] = cv2.GC_FGD
gc[cv2.dilate((p > .25).astype(np.uint8), ker(int(max(h, w) * .032) | 1)) == 0] = cv2.GC_BGD
cv2.grabCut(img[:, :, ::-1].copy(), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
for q in ADD: cv2.fillPoly(m, [np.int32(q)], 1)
for q in DEL: cv2.fillPoly(m, [np.int32(q)], 0)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(5))
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, ker(5), borderValue=1).astype(np.float32), (0, 0), 1.5)
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
