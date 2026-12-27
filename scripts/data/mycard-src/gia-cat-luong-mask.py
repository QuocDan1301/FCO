"""Tách nhân vật khỏi nền tím cho thẻ riêng 5680 Gia Cát Lượng (tranh cầm quạt lông vũ, 500×699): u2net_human_seg → GrabCut, vùng quạt vẽ tay.
Dùng: python gia-cat-luong-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 2
src = Image.open(sys.argv[1]).convert('RGB')
img = np.asarray(src.resize((src.width * K, src.height * K), Image.LANCZOS))
h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
x = cv2.resize(np.asarray(src), (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
gc[p > .5] = cv2.GC_PR_FGD
gc[cv2.erode((p > .85).astype(np.uint8), ker(25)) == 1] = cv2.GC_FGD
gc[cv2.dilate((p > .25).astype(np.uint8), ker(45)) == 0] = cv2.GC_BGD
# Quạt lông vũ: u2net coi là nền → vẽ tay vùng quạt (toạ độ ảnh gốc 500×699), GrabCut tự tìm mép lông.
FAN = np.int32([(300, 240), (330, 205), (365, 186), (410, 176), (455, 170), (484, 172), (490, 192), (499, 205), (499, 318), (470, 334), (440, 345), (425, 368), (398, 388), (360, 390), (315, 372), (290, 340)]) * K
fan = cv2.fillPoly(np.zeros((h, w), np.uint8), [FAN], 1)
gc[(cv2.dilate(fan, ker(17)) == 1) & (gc == cv2.GC_BGD)] = cv2.GC_PR_BGD
gc[(fan == 1) & (gc != cv2.GC_FGD)] = cv2.GC_PR_FGD
gc[(cv2.erode(fan, ker(21)) == 1) & (img.min(2) > 135)] = cv2.GC_FGD
bgr = img[:, :, ::-1].copy()
cv2.grabCut(bgr, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(7))
m = cv2.drawContours(np.zeros((h, w), np.uint8), cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], -1, 1, -1)   # lấp lỗ bên trong người
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) > .52).astype(np.uint8)
a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.3)
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
print(w, h, round(float(a.mean()), 3))
