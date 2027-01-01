"""Tách em bé đội mũ tai gấu + con chim đậu trên mũ khỏi nền cho thẻ riêng 5707 Shin (ảnh 965×1600): viền vẽ tay → GrabCut trong dải hẹp quanh viền.
Chỉ xoá nền, không sửa mặt / quần áo. Dùng: python shin-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

img = np.asarray(Image.open(sys.argv[1]).convert('RGB')).copy(); h, w = img.shape[:2]
line = [(412, 303), (432, 293), (441, 270), (452, 246), (475, 232), (510, 222), (560, 221), (600, 232), (650, 252), (690, 268), (725, 280), (702, 292), (690, 308), (686, 330), (672, 349), (700, 350), (735, 352), (775, 370), (830, 400),
        (880, 440), (910, 475), (925, 510), (950, 550), (975, 590), (975, 1610), (102, 1610), (102, 1580), (115, 1530), (150, 1475), (200, 1420), (250, 1365), (285, 1330), (320, 1290), (370, 1245), (408, 1222), (415, 1206), (390, 1185),
        (350, 1140), (310, 1090), (270, 1040), (240, 990), (210, 930), (190, 870), (178, 800), (175, 740), (165, 760), (130, 795), (95, 802), (70, 785), (67, 745), (90, 690), (130, 640), (180, 605), (230, 598), (250, 575), (290, 545),
        (330, 510), (360, 475), (400, 430), (436, 395), (440, 380), (478, 376), (462, 350), (446, 318), (436, 302)]
base = cv2.fillPoly(np.zeros((h, w), np.uint8), [np.int32(line)], 1)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
inn, outr = cv2.erode(base, ker(25), borderValue=1), cv2.dilate(base, ker(23))
bird = np.zeros((h, w), np.uint8); bird[200:400, 395:740] = 1   # chim nhỏ: dải viền hẹp hơn
inn = np.where(bird, cv2.erode(base, ker(13), borderValue=1), inn); outr = np.where(bird, cv2.dilate(base, ker(11)), outr)
gc = np.where(base == 1, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8); gc[inn == 1] = cv2.GC_FGD; gc[outr == 0] = cv2.GC_BGD
beak = cv2.fillPoly(np.zeros((h, w), np.uint8), [np.int32([(410, 302), (436, 291), (452, 289), (452, 299), (432, 301), (414, 306)])], 1)   # mỏ chim: vẽ tay
m = base.copy()
for y0 in range(200, h, 130):
    for x0 in range(0, w, 180):
        ya, xa = max(0, y0 - 40), max(0, x0 - 40); s = np.s_[ya:min(h, y0 + 170), xa:min(w, x0 + 220)]; g = gc[s].copy()
        if not ((g == cv2.GC_FGD).sum() > 200 and (g == cv2.GC_BGD).sum() > 200): continue
        cv2.grabCut(img[s][:, :, ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        q = np.s_[y0:min(h, y0 + 130), x0:min(w, x0 + 180)]
        m[q] = np.isin(g, (cv2.GC_FGD, cv2.GC_PR_FGD))[y0 - ya:y0 - ya + m[q].shape[0], x0 - xa:x0 - xa + m[q].shape[1]]
f = lambda x, s: cv2.GaussianBlur(x.astype(np.float32), (0, 0), s)
m = np.where(bird, f(m, 1.2) > .5, f(m, 3) * .6 + f(base, 3) * .4 > .5).astype(np.uint8)
m[beak == 1] = 1
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4); m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
a = np.maximum(f(cv2.erode(m, ker(3), borderValue=1), 1.1), f(beak, .8))
Image.fromarray(np.dstack([img, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').crop((50, 205, w, h)).save(sys.argv[2])
