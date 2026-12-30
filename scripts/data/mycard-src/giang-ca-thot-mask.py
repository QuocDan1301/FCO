"""Tách người khỏi nền trời cho thẻ riêng 5692 Giang Cà Thọt (738×1600, tự chụp ngậm còi, nền trời + cây; phóng ×1,5): u2net_human_seg → GrabCut.
Dùng: python giang-ca-thot-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB'); img = np.asarray(src.resize((src.width * 3 // 2, src.height * 3 // 2), Image.LANCZOS)).copy(); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
x = cv2.resize(img, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
gc[p > .5] = cv2.GC_PR_FGD
gc[cv2.erode((p > .85).astype(np.uint8), ker(41), borderValue=1) == 1] = cv2.GC_FGD
gc[cv2.dilate((p > .25).astype(np.uint8), ker(51)) == 0] = cv2.GC_BGD
cv2.grabCut(img[:, :, ::-1].copy(), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)   # lấp lỗ kín
for i in range(1, n):
    if stats[i, 1] + stats[i, 3] < h and stats[i, 0] > 0 and stats[i, 1] > 0 and stats[i, 0] + stats[i, 2] < w: m[parts == i] = 1
cv2.fillPoly(m, [(np.float32([(128, 1184), (90, 1213), (60, 1232), (0, 1259), (0, 1600), (170, 1600), (165, 1250)]) * 1.5).astype(np.int32)], 1)   # vai trái áo trắng mạng bỏ sót
m = cv2.copyMakeBorder(m, 40, 40, 40, 40, cv2.BORDER_REPLICATE)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(15)); q = cv2.medianBlur(m * 255, 25) // 255; m[1050:] = q[1050:]; m = m[40:-40, 40:-40]   # làm mượt viền mặt + vai, tóc giữ nét
a = cv2.GaussianBlur(cv2.erode(m, ker(7), borderValue=1).astype(np.float32), (0, 0), 1.6)
img = (255 * np.clip(img / 255 * np.float32([1.2, 1.15, 1.08]), 0, 1) ** .92).astype(np.uint8)   # ảnh ngược sáng, ám xanh: tăng sáng nhẹ
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
