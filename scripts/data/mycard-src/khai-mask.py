"""Tách người khỏi nền đen cho thẻ riêng 5686 Khai (1013×1552, áo Chelsea 2012, tóc đen trên nền đen): u2net_human_seg + ngưỡng sáng hơn nền, bỏ làn khói;
nâng sáng nhẹ vì ảnh gốc rất tối. Dùng: python khai-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB'); img = np.asarray(src).copy(); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
lift = (255 * (img / 255.) ** .55).astype(np.uint8)   # đường nét rõ hơn cho mạng tách người
x = cv2.resize(lift, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
amp = np.clip(img.astype(np.float32) * 6, 0, 255).astype(np.uint8)   # khuếch đại vùng tối: nền ~9, tóc < 6 hoặc > 14
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8); gc[p > .5] = cv2.GC_PR_FGD
gc[cv2.erode((p > .85).astype(np.uint8), ker(61), borderValue=1) == 1] = cv2.GC_FGD
gc[cv2.dilate((p > .3).astype(np.uint8), ker(61)) == 0] = cv2.GC_BGD
gc[760:900, 780:] = np.where(img[760:900, 780:].max(2) > 30, cv2.GC_FGD, gc[760:900, 780:])   # vai áo phải mạng bỏ sót
smoke = np.zeros((h, w), np.uint8)
cv2.fillPoly(smoke, [np.int32([(0, 300), (165, 330), (205, 480), (212, 585), (268, 600), (300, 690), (322, 712), (285, 742), (218, 775), (90, 865), (0, 935)])], 1)
gc[smoke == 1] = cv2.GC_BGD   # làn khói thuốc bên trái
cv2.grabCut(cv2.bilateralFilter(amp, 7, 30, 5)[:, :, ::-1].copy(), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
L = cv2.GaussianBlur(img.astype(np.float32).max(2), (0, 0), .8)
m[(L > 16) & (cv2.dilate(m, ker(25)) == 1) & (smoke == 0)] = 1   # sợi tóc có viền sáng
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4); m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
for i in range(1, n):
    if stats[i, 4] < 6000 and stats[i, 1] + stats[i, 3] < h and stats[i, 0] > 0 and stats[i, 0] + stats[i, 2] < w: m[parts == i] = 1
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(3))
cv2.fillPoly(m, [np.int32([(217, 489), (300, 447), (310, 480), (285, 548), (262, 564), (240, 552), (226, 520)])], 1)   # gọng kính đen trái lẫn nền
cv2.fillPoly(m, [np.int32([(388, 716), (412, 713), (426, 728), (438, 752), (425, 748), (402, 731)])], 0)   # khe nền giữa cằm và tay
r = m[700:960, :440] * (L[700:960, :440] > 20); r = cv2.morphologyEx(r, cv2.MORPH_OPEN, ker(15)); n, parts, stats, _ = cv2.connectedComponentsWithStats(r, connectivity=4)
r = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8); m[700:960, :330] = cv2.morphologyEx(r, cv2.MORPH_CLOSE, ker(9))[:, :330]   # viền đen và vụn khói sát cổ tay
a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.1); a = np.clip((a - .25) / .7, 0, 1)
M = np.maximum(img.max(2) / 255., .02); out = np.clip(img * np.minimum(M ** .62 / M, 1.9)[..., None], 0, 255)   # nâng sáng theo kênh lớn nhất để da và áo không bị xám
Image.fromarray(np.dstack([out.astype(np.uint8), (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
