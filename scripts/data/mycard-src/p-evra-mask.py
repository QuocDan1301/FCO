"""Tách người khỏi nền sơn đỏ + huy hiệu cho thẻ riêng 5697 P. Evra (1254×1254, áo Manchester United đỏ, băng đội trưởng): u2net_human_seg → GrabCut, vẽ tay hai mép áo, bỏ dòng chữ EVRA phía dưới (y ≥ 925).
Dùng: python p-evra-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 1
ADD = []   # vùng chắc chắn là người
DEL = [[(0, 600), (290, 700), (264, 745), (248, 795), (242, 840), (230, 875), (216, 925), (0, 925)], [(870, 640), (1254, 400), (1254, 925), (1018, 925), (1012, 870), (1001, 820), (986, 770), (966, 730), (940, 700), (902, 676)], [(0, 925), (1254, 925), (1254, 1254), (0, 1254)]]   # vùng nền còn sót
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
