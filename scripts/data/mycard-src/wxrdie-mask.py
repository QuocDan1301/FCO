"""Tách người khỏi phông xám cho thẻ riêng 5685 WXRDIE (736×736, phóng ×2; tóc dreadlock + cổ áo lông): u2net_human_seg → GrabCut.
Dùng: python wxrdie-mask.py <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB'); src = src.resize((src.width * 2, src.height * 2), Image.LANCZOS); img = np.asarray(src).copy(); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
x = cv2.resize(img, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
gc[p > .5] = cv2.GC_PR_FGD
gc[cv2.erode((p > .85).astype(np.uint8), ker(31), borderValue=1) == 1] = cv2.GC_FGD
gc[cv2.dilate((p > .25).astype(np.uint8), ker(41)) == 0] = cv2.GC_BGD
cv2.grabCut(img[:, :, ::-1].copy(), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)   # lấp lỗ kín trong áo; khe giữa tay và thân (chạm đáy ảnh) để trống
for i in range(1, n):
    if stats[i, 1] + stats[i, 3] < h and stats[i, 0] > 0 and stats[i, 1] > 0 and stats[i, 0] + stats[i, 2] < w: m[parts == i] = 1
body = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(9)); m[300:] = body[300:]
m[:300] = cv2.morphologyEx(m[:300], cv2.MORPH_OPEN, ker(3))
a = cv2.GaussianBlur(cv2.erode(m, ker(3), borderValue=1).astype(np.float32), (0, 0), 1.3)
# Phông xám đều: dựng lại màu nền bằng đa thức bậc 4 rồi lấy độ lệch màu → tóc mảnh trên đỉnh, sợi lông áo, khe nền giữa tay và cổ.
f = img.astype(np.float32); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); yy = yy / h * 2 - 1; xx = xx / w * 2 - 1
terms = np.stack([xx ** i * yy ** j for i in range(5) for j in range(5 - i)], -1)
far = cv2.dilate((p > .15).astype(np.uint8), ker(181)) == 0
idx = np.flatnonzero(far)[::37]; T = terms.reshape(-1, terms.shape[-1])
bg = (T @ np.linalg.lstsq(T[idx], f.reshape(-1, 3)[idx], rcond=None)[0]).reshape(h, w, 3)
for _ in range(3):   # khớp lại với mọi điểm gần màu nền (kể cả sát người)
    near = (np.abs(f - bg).max(2) < 9) & (cv2.dilate(m, ker(9)) == 0); idx = np.flatnonzero(near)[::37]
    bg = (T @ np.linalg.lstsq(T[idx], f.reshape(-1, 3)[idx], rcond=None)[0]).reshape(h, w, 3)
print('sai số nền', np.abs(f - bg).max(2)[near].mean())
dif = cv2.GaussianBlur(np.abs(f - bg).max(2), (0, 0), 1)
dark = cv2.GaussianBlur((bg - f).min(2), (0, 0), .8)   # tóc tối hơn nền
Y, X = np.mgrid[0:h, 0:w]
hair = np.where(Y < 300, cv2.morphologyEx(np.clip((dark - 6) / 8, 0, 1), cv2.MORPH_CLOSE, ker(17)), np.clip((dark - 15) / 12, 0, 1)) * (Y < 830) * (X > 460) * (X < 1190)
fur = np.clip((dif - 7) / 16, 0, 1) * (Y > 740) * (Y < 1320)
grow = np.maximum(hair, fur); n, parts, stats, _ = cv2.connectedComponentsWithStats(((grow > .3) | (a > .5)).astype(np.uint8), connectivity=8)
main = parts == parts[1000, 740]; a = np.maximum(a, grow * main)
gap = (dif < 9) & (Y > 540) & (Y < 880) & (X > 440) & (X < 660)   # khe giữa hai ngón tay / tay và cổ
gap = cv2.morphologyEx(gap.astype(np.uint8), cv2.MORPH_OPEN, ker(5)); n, parts, stats, _ = cv2.connectedComponentsWithStats(gap, connectivity=4)
for i in range(1, n):
    if stats[i, 4] > 1500: a = np.minimum(a, 1 - cv2.GaussianBlur(cv2.dilate((parts == i).astype(np.uint8), ker(5)).astype(np.float32), (0, 0), 1.3))
# khử màu nền ở mép bán trong suốt
e = np.clip(a, .05, 1)[..., None]; img = np.where((a > .02) & (a < .98), np.clip((f - bg * (1 - e)) / e, 0, 255).transpose(2, 0, 1), f.transpose(2, 0, 1)).transpose(1, 2, 0).astype(np.uint8)
lock = (hair > .1) & (p < .5) & (Y < 740); img[lock] = np.minimum(f, [26, 25, 27])[lock].astype(np.uint8)   # lọn tóc trên đỉnh: giữ màu tóc tối, không để ám nền
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[3])
