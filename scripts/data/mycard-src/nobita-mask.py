"""Tách người khỏi poster huy hiệu MU cho thẻ riêng 5677 NOBITA (tóc đen, kính tròn, áo vàng): u2net_human_seg → GrabCut, bỏ mẩu huy hiệu,
thêm lại cọng tóc vểnh, khử viền đỏ trên tóc, cắt trên chữ ký. Dùng: python nobita-mask.py <ảnh gốc 1086×1448> <u2net_human_seg.onnx> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB')
img = np.asarray(src)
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
m[215:248, 612:660] = m[215:248, 612:660] * (img[215:248, 612:660].max(2) < 110)   # mẩu huy hiệu vàng cạnh đỉnh đầu
m[395:440, 694:716] = m[395:440, 694:716] * ((img[395:440, 694:716].max(2) < 110) | (img[395:440, 694:716, 2] > 105))          # mẩu vàng cạnh tai
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) > .52).astype(np.uint8)
tip = np.zeros((h, w), np.uint8)   # cọng tóc vểnh trên đỉnh đầu (nét đen trên nền huy hiệu)
tip[183:226, 470:550] = img[183:226, 470:550].max(2) < 105
n, parts, stats, _ = cv2.connectedComponentsWithStats(tip | m, connectivity=8)
m |= tip * (parts == 1 + np.argmax(stats[1:, 4]))
m[1108:] = 0   # từ đây xuống là vương miện + chữ ký
rim = (cv2.distanceTransform(m, cv2.DIST_L2, 5) < 16) & (img.max(2) < 150)   # viền đỏ hắt lên tóc → về xám đen
rim[:180] = rim[445:] = False
out = img.copy(); g = np.minimum(out[:, :, 1], out[:, :, 2]); out[rim] = np.stack([g, g, g], 2)[rim]
a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.3)
Image.fromarray(np.dstack([out, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
print(w, h, round(float(a.mean()), 3))
