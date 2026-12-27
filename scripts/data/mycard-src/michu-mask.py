"""Tách người khỏi nền khán đài cho thẻ riêng 5674 Michu (ảnh áo Swansea trắng, găng đen, 399×501): u2net_human_seg → GrabCut trên ảnh phóng ×3,
rồi làm mềm mép. Ra 2 ảnh: ảnh thẻ và ảnh mini face (bỏ bàn tay giơ cạnh mặt). Dùng: python michu-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ảnh thẻ .png> <ảnh mini .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 3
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
bgr = img[:, :, ::-1].copy()
cv2.grabCut(bgr, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(7))
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) > .52).astype(np.uint8)
a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.3)
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
a[:470, :415] = 0
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').crop((0, 0, w, 800)).save(sys.argv[4])
print(w, h, round(float(a.mean()), 3))
