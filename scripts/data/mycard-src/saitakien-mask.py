"""Tách nhân vật khỏi nền đen có vệt sáng cho thẻ riêng 5700 Saitakien (tranh anime 1600×900: đầu trọc, áo choàng trắng, găng đỏ): viền vẽ tay.
Dùng: python saitakien-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

im = Image.open(sys.argv[1]).convert('RGB')
line = [(355, -5), (400, 120), (560, 155), (610, 190), (650, 238), (680, 320), (700, 400), (712, 460), (718, 508), (700, 530), (672, 535), (665, 525), (640, 522), (620, 525), (600, 517), (585, 517), (585, 480),
        (570, 462), (545, 452), (525, 460), (500, 463), (470, 473), (430, 495), (395, 505), (375, 520), (370, 545), (382, 575), (378, 600), (400, 630), (420, 650), (430, 675), (455, 690), (470, 705), (510, 713), (550, 712),
        (590, 705), (625, 695), (645, 680), (665, 675), (690, 680), (712, 700), (740, 716), (720, 745), (716, 775), (730, 800), (750, 818), (780, 840), (830, 858), (850, 868), (842, 905), (1345, 905), (1400, 870), (1430, 840),
        (1480, 790), (1510, 750), (1540, 710), (1565, 670), (1590, 635), (1605, 605), (1605, 78), (1560, 48), (1500, 30), (1430, 22), (1360, 26), (1330, -5), (1240, -5), (1200, 20), (1150, 50), (1110, 80), (1085, 72), (1060, 55),
        (1035, 30), (1020, -5)]
m = np.zeros((im.height, im.width), np.uint8); cv2.fillPoly(m, [np.int32(line)], 1)
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) > .5).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), borderValue=1).astype(np.float32), (0, 0), 1.3)
Image.fromarray(np.dstack([np.asarray(im), (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[2])
