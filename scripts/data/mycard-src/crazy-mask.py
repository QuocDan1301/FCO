"""Tách người khỏi nền thang máy cho thẻ riêng 5702 crazy (selfie gương 990×990, áo khoác bò đen, cầm điện thoại): u2net_human_seg → GrabCut trong dải quanh viền.
Dùng: python crazy-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB').resize((1980, 1980), Image.Resampling.LANCZOS); img = np.asarray(src).copy(); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
x = cv2.resize(img, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
gc[p > .5] = cv2.GC_PR_FGD
gc[cv2.erode((p > .8).astype(np.uint8), ker(25), borderValue=1) == 1] = cv2.GC_FGD
gc[cv2.dilate((p > .3).astype(np.uint8), ker(25)) == 0] = cv2.GC_BGD
cv2.grabCut(img[:, :, ::-1].copy(), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(7))
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
for i in range(1, n):
    if stats[i, 4] < 20000: m[parts == i] = 1
for pts in ([(715, 625), (682, 658), (656, 710), (640, 770), (628, 840), (619, 910), (609, 1000), (700, 1000), (760, 700)],      # mép tay áo trái + phải trùng màu nền tối: vẽ tay
            [(1215, 630), (1245, 650), (1270, 690), (1285, 760), (1295, 830), (1302, 910), (1299, 985), (1284, 1045), (1200, 1045), (1180, 700)]):
    cv2.fillPoly(m, [np.int32(pts)], 1)
m[880:] = cv2.morphologyEx(m, cv2.MORPH_CLOSE, ker(25))[880:]
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) > .5).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, ker(3), borderValue=1).astype(np.float32), (0, 0), 1.3)
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
