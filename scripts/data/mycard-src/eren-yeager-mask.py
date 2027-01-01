"""Tách nhân vật khỏi nền biển sáng cho thẻ riêng 5703 Eren Yeager (tranh anime 534×638): mặt / cổ / áo viền vẽ tay; tóc tách theo độ tối (tóc tối, nền sáng)
để giữ các lọn mảnh, màu điểm mép lấy theo tóc gần nhất cho khỏi viền xanh. Đỉnh đầu ảnh gốc bị cắt ngang → bo cong nhẹ. Dùng: python eren-yeager-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 3
im = Image.open(sys.argv[1]).convert('RGB'); im = im.resize((im.width * K, im.height * K), Image.Resampling.LANCZOS)
img = np.asarray(im).astype(np.float32); h, w = img.shape[:2]
poly = lambda pts: cv2.fillPoly(np.zeros((h, w), np.uint8), [np.int32(np.float32(pts) * K)], 1)
face = [(411, 192), (409, 203), (406, 222), (401, 240), (399, 262), (398, 285), (396, 305), (391, 314), (380, 317), (365, 319), (355, 323), (348, 330), (338, 350), (328, 370), (323, 390), (322, 404)]
body = [(330, 406), (338, 416), (342, 427), (350, 436), (362, 446), (374, 458), (385, 463), (395, 474), (399, 484), (410, 496), (420, 510), (428, 525), (433, 540), (435, 560), (434, 580), (432, 600), (437, 620), (443, 642),
        (63, 642), (63, 628), (66, 618), (75, 605), (77, 590), (75, 565), (75, 540), (78, 515), (82, 495), (86, 475), (90, 462), (100, 452), (112, 446), (125, 433), (138, 422), (150, 412), (162, 407), (162, 396), (167, 388), (178, 384), (190, 384)]
hair = [(200, 362), (206, 335), (190, 325), (172, 295), (152, 250), (133, 200), (125, 130), (142, 72), (168, 46), (180, 22), (200, 10), (270, 2), (345, 6), (380, 28), (400, 62), (412, 110), (416, 150), (411, 180)]
core = poly(face + body + hair)
# tóc: tối hơn nền; ngưỡng theo hàng (trên: nền trắng / xanh nhạt; dải biển xanh đậm y 180–215: chỉ nhận màu gần đen)
v = img.max(2); ys = np.arange(h) / K
t1 = np.interp(ys, [0, 95, 125, 168, 182, 220, 245, 400], [190, 190, 155, 145, 95, 95, 110, 110])[:, None]; t2 = t1 + np.interp(ys, [0, 95, 125, 400], [32, 32, 45, 40])[:, None]
region = poly([(70, 0), (480, 0), (480, 215), (409, 215), (409, 190), (300, 190), (215, 340), (192, 392), (164, 392), (100, 330), (70, 150)])
dark = np.clip((t2 - v) / (t2 - t1), 0, 1) * region
keep = ((dark > .35) | (core > 0)).astype(np.uint8); n, parts, stats, _ = cv2.connectedComponentsWithStats(keep, connectivity=8)
big = cv2.dilate((parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8), np.ones((5, 5), np.uint8)); dark *= big
soft = cv2.GaussianBlur(cv2.erode(core, np.ones((3, 3), np.uint8), borderValue=1).astype(np.float32), (0, 0), 1.2)
a = np.maximum(soft, cv2.GaussianBlur(dark.astype(np.float32), (0, 0), .8))
yy, xx = np.mgrid[0:h, 0:w] / K   # bo cong đỉnh đầu
top = np.interp(xx[0], [160, 175, 200, 235, 275, 315, 350, 380, 400], [26, 16, 8, 3, 1, 3, 7, 12, 14]); a *= np.clip((yy - top[None, :]) / 1.2, 0, 1)
solid = ((core > 0) | (dark > .97)).astype(np.uint8); solid = cv2.erode(solid, np.ones((3, 3), np.uint8), borderValue=1)
_, lab = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
pts = np.zeros((lab.max() + 1, 3), np.float32); pts[lab[solid > 0]] = img[solid > 0]; near = pts[lab]
edge = (region > 0) & (solid == 0); out = img.copy(); out[edge] = near[edge]
Image.fromarray(np.dstack([out, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(sys.argv[2])
