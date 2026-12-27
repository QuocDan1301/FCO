"""Ảnh nguồn thẻ riêng 5669 Phùng Khánh Linh: ảnh sân khấu, tóc trắng cháy sáng + quầng sáng quanh đầu (u2net mất đỉnh đầu, chừa micro)
→ u2net cho thân người + viền vẽ tay cho mái tóc, micro, chân micro; mép phải tách theo độ sáng (nền đen) để giữ sợi tóc.
Dùng: python phung-khanh-linh-mask.py <ảnh gốc 1059×1600> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

U2NET = 'D:/FCOvv-tmp/models/u2net_human_seg.onnx'
img = np.asarray(Image.open(sys.argv[1]).convert('RGB')); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(U2NET)


def seg(c):
    x = (cv2.resize(c, (320, 320)).astype(np.float32) / 255 - np.array([.485, .456, .406])) / np.array([.229, .224, .225])
    net.setInput(x.transpose(2, 0, 1)[None].astype(np.float32)); o = net.forward()[0, 0]
    return cv2.resize((o - o.min()) / (o.max() - o.min() + 1e-6), (c.shape[1], c.shape[0]), interpolation=cv2.INTER_CUBIC)


s = seg(img); s[:1100] = np.maximum(s[:1100], seg(img[:1100]))
b = (s > .5).astype(np.uint8)
lum = cv2.GaussianBlur(img.min(2), (0, 0), .8).astype(np.float32)
light = lambda x0, y0, x1, y1, thr: b.__setitem__((slice(y0, y1), slice(x0, x1)), b[y0:y1, x0:x1] & (lum[y0:y1, x0:x1] > thr).astype(np.uint8))
light(330, 560, 560, 780, 95)      # khe tối giữa cằm, tay và cổ áo
b[300:1000, 880:] |= (lum[300:1000, 880:] > 185).astype(np.uint8)   # tóc phải trên nền đen
light(880, 300, w, 800, 150); light(1003, 800, w, 1100, 150); light(988, 960, w, 1100, 110)
shapes = [
    [(352, 350), (353, 300), (362, 255), (384, 215), (410, 184), (440, 154), (475, 125), (515, 102), (560, 89), (610, 86), (655, 91), (700, 106), (745, 133), (790, 166), (825, 206), (855, 246), (878, 290), (890, 330), (880, 430), (700, 470), (450, 440), (372, 420)],   # mái tóc
    [(0, 565), (100, 520), (180, 482), (240, 451), (292, 524), (200, 570), (100, 615), (10, 657), (0, 655)],   # thân micro
    [(64, 500), (82, 496), (100, 514), (110, 530), (72, 532)], [(104, 600), (146, 596), (146, 622), (110, 630)],   # đầu ngón tay sau micro
    [(88, 722), (142, 728), (140, 790), (118, 815), (95, 930), (60, 1070), (15, 1250), (0, 1300), (0, 1180), (20, 1080), (68, 850)]]   # chân micro
for q in shapes: cv2.fillPoly(b, [np.array(q, np.int32)], 1)
b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
n, parts, stats, _ = cv2.connectedComponentsWithStats(b, connectivity=8)
b = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
a = cv2.GaussianBlur(np.pad(b, 20, mode='edge').astype(np.float32), (0, 0), 1.5)[20:-20, 20:-20]
# Ảnh gốc cháy sáng + thẻ MY nền đá trắng → hạ sáng phần cháy (chỉ đổi độ sáng, không vẽ thêm) và lót bóng mềm màu nâu hồng phía sau cho người nổi khỏi nền.
v = img.astype(np.float32) / 255
tone = (v ** 2.1) * .97
big = np.pad(b, 80, mode='edge')
halo = cv2.GaussianBlur(cv2.dilate(big, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 16)[80:-80, 80:-80] * .62
halo *= np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / 60, 0, 1)[None, :]   # bóng không cắt thẳng ở hai mép ảnh
out = a + halo * (1 - a)
rgb = (tone * a[..., None] + np.array([.42, .30, .33]) * (halo * (1 - a))[..., None]) / np.maximum(out, 1e-3)[..., None]
Image.fromarray(np.dstack([np.clip(rgb * 255, 0, 255), out * 255]).astype(np.uint8), 'RGBA').save(sys.argv[2])
