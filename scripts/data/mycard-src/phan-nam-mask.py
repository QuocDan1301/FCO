"""Tách người khỏi nền tôn xanh cho thẻ riêng 5698 Phan Nam (450×475, nhìn nghiêng, áo tím sân bóng; phóng ×3): u2net_human_seg → GrabCut, vẽ tay nét mặt nghiêng.
Dùng: python phan-nam-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 3
ADD = [[(484, 690), (493, 712), (501, 735), (498, 745), (493, 765), (481, 782), (480, 792), (490, 799), (493, 812), (489, 824), (498, 835), (497, 848), (508, 862), (510, 880), (520, 888), (560, 888), (570, 700)]]   # vùng chắc chắn là người
DEL = [[(440, 600), (478, 610), (482, 640), (478, 662), (440, 662)]]   # vùng nền còn sót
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
