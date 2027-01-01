"""Tách người khỏi khán đài cho thẻ riêng 5706 Francisco Gento (ảnh đen trắng 363×550, tay khoác vai người bên phải): viền vẽ tay → GrabCut từng ô trong dải hẹp, phóng ×4.
Giữ nguyên ảnh đen trắng. Dùng: python francisco-gento-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 4
im = Image.open(sys.argv[1]).convert('RGB').crop((0, 0, 363, 500)); im = im.resize((im.width * K, im.height * K), Image.Resampling.LANCZOS)
img = np.asarray(im).copy(); h, w = img.shape[:2]
line = [(156, 213), (150, 201), (146, 187), (142, 178), (141, 165), (142, 150), (145, 138), (155, 128), (165, 120), (175, 115), (188, 111), (200, 109), (213, 108), (224, 112), (232, 120), (238, 131), (244, 142), (249, 152), (252, 162),
        (255, 172), (258, 184), (261, 196), (259, 201), (253, 204), (249, 208), (248, 213), (249, 218), (247, 222), (247, 234), (243, 241), (246, 240), (255, 237), (275, 232), (300, 229), (320, 225), (335, 216), (350, 214), (364, 215),
        (364, 245), (340, 255), (325, 272), (312, 288), (300, 305), (285, 332), (275, 350), (268, 372), (262, 385), (257, 405), (250, 430), (245, 450), (242, 475), (240, 502), (75, 502), (80, 470), (82, 455), (85, 440), (88, 420), (86, 400),
        (82, 384), (76, 390), (68, 394), (62, 403), (57, 412), (50, 421), (46, 420), (43, 440), (40, 460), (34, 490), (33, 502), (-2, 502), (-2, 435), (2, 415), (10, 390), (20, 375), (24, 360), (32, 342), (45, 330), (57, 316), (64, 308),
        (60, 300), (75, 289), (95, 275), (115, 265), (130, 253), (145, 242), (152, 235), (157, 226), (159, 216)]
base = cv2.fillPoly(np.zeros((h, w), np.uint8), [np.int32(np.float32(line) * K)], 1)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
inn, outr = cv2.erode(base, ker(21), borderValue=1), cv2.dilate(base, ker(15))
gc = np.where(base == 1, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8); gc[inn == 1] = cv2.GC_FGD; gc[outr == 0] = cv2.GC_BGD
m = base.copy()
for y0 in range(400, h, 160):
    for x0 in range(0, w, 160):
        y1, x1 = min(h, y0 + 160), min(w, x0 + 160); Y, X = max(0, y0 - 40), max(0, x0 - 40); s = np.s_[Y:min(h, y1 + 40), X:min(w, x1 + 40)]; g = gc[s].copy()
        if not ((g == cv2.GC_FGD).sum() > 200 and (g == cv2.GC_BGD).sum() > 200): continue
        cv2.grabCut(img[s][:, :, ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        m[y0:y1, x0:x1] = np.isin(g, (cv2.GC_FGD, cv2.GC_PR_FGD))[y0 - Y:y1 - Y, x0 - X:x1 - X]
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 5) * .45 + cv2.GaussianBlur(base.astype(np.float32), (0, 0), 5) * .55 > .5).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4); m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, ker(5), borderValue=1).astype(np.float32), (0, 0), 2)
Image.fromarray(np.dstack([img, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(sys.argv[2])
