"""Tách người khỏi nền đường cho thẻ riêng 5694 Chipp Yeuu (236×314, chụp từ trên xuống, mặt che nhãn dán; phóng ×4): cắt theo viền vẽ tay, chỉ lấy từ đầu tới gấu áo.
Dùng: python chipp-yeuu-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 4
im = Image.open(sys.argv[1]).convert('RGB'); im = im.resize((im.width * K, im.height * K), Image.LANCZOS)
line = [(505, 220), (560, 228), (600, 248), (625, 275), (638, 310), (645, 350), (648, 400), (651, 455), (646, 485), (655, 530), (668, 590), (680, 650), (688, 700), (697, 770), (700, 830), (695, 855), (660, 855),
        (640, 820), (625, 785), (622, 840), (610, 880), (600, 900), (560, 912), (500, 905), (400, 902), (370, 875), (350, 855), (355, 820), (340, 815), (330, 840), (320, 880), (318, 910), (285, 908), (270, 875),
        (254, 855), (252, 825), (258, 815), (262, 760), (275, 680), (290, 600), (303, 520), (312, 470), (330, 455), (352, 440), (365, 420), (372, 380), (378, 330), (395, 290), (420, 255), (455, 232)]
m = np.zeros((im.height, im.width), np.uint8); cv2.fillPoly(m, [np.int32(line)], 1)
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 5) > .5).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))).astype(np.float32), (0, 0), 1.8)
Image.fromarray(np.dstack([np.asarray(im), (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[2])
