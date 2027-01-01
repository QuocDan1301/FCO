"""Tách người khỏi nền sân nhà cho thẻ riêng 5701 Văn Nghĩa (ảnh 689×689, áo vàng, tay tựa cột): u2net_human_seg → GrabCut trong dải quanh viền, bỏ cột bên trái.
Chỉ lưu ảnh đã tách vào repo (ảnh gốc có số điện thoại trên tường). Dùng: python van-nghia-naruto-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB').resize((1378, 1378), Image.Resampling.LANCZOS); img = np.asarray(src).copy(); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
x = cv2.resize(img, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
gc[p > .5] = cv2.GC_PR_FGD
gc[cv2.erode((p > .85).astype(np.uint8), ker(23), borderValue=1) == 1] = cv2.GC_FGD
gc[cv2.dilate((p > .25).astype(np.uint8), ker(31)) == 0] = cv2.GC_BGD
gc[:, :230] = cv2.GC_BGD   # cột
cv2.grabCut(img[:, :, ::-1].copy(), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
cv2.fillPoly(m, [np.int32([(768, 560), (764, 590), (754, 602), (748, 614), (734, 632), (725, 643), (726, 646), (755, 649), (770, 655), (790, 660), (790, 560)])], 0)   # mảng nền tối sót giữa má và cổ áo bên phải
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(5))
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
for i in range(1, n):
    if stats[i, 4] < 4000: m[parts == i] = 1
gap = np.zeros((h, w), np.uint8); cv2.fillPoly(gap, [np.int32([(900, 1225), (925, 1245), (922, 1330), (912, 1377), (900, 1377)])], 1)   # khe sáng giữa tay và thân
m[(gap == 1) & (img.min(2) > 120)] = 0
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.5) > .5).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, ker(3), borderValue=1).astype(np.float32), (0, 0), 1.3)
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
