"""Tách nhân vật khỏi nền trời đỏ cho thẻ riêng 5699 A kiên (tranh 373×536: mũ sừng, vai giáp, tay cầm kiếm; phóng ×4): viền vẽ tay, nâng sáng, bỏ phần chữ phía dưới (y ≥ 415).
Dùng: python a-kien-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

K = 4
im = Image.open(sys.argv[1]).convert('RGB').crop((0, 0, 373, 415)); im = im.resize((im.width * K, im.height * K), Image.LANCZOS)
line = [(252, -5), (260, -5), (264, 20), (265, 45), (262, 68), (256, 90), (241, 100), (247, 115), (258, 122), (266, 132), (271, 134), (268, 117), (280, 95), (298, 70), (312, 48), (327, 32), (318, 65), (308, 100),
        (303, 130), (308, 153), (298, 158), (290, 175), (283, 188), (278, 200), (262, 202), (252, 215), (240, 232), (232, 250), (227, 262), (243, 262), (262, 277), (277, 289), (279, 279), (267, 278), (261, 258), (264, 240), (266, 228),
        (280, 218), (292, 211), (298, 209), (302, 185), (298, 180), (306, 163), (315, 157), (342, 158), (354, 174), (347, 182), (340, 195), (335, 212), (345, 213), (352, 225), (358, 245), (365, 255), (366, 280),
        (370, 295), (380, 300), (380, 425), (-5, 425), (-5, 155), (20, 165), (45, 182), (42, 168), (55, 150), (78, 138), (100, 135), (125, 131), (110, 119), (95, 116), (69, 122), (82, 115), (98, 112), (98, 109), (115, 106),
        (137, 111), (125, 93), (111, 76), (140, 70), (170, 68), (200, 68), (220, 62), (235, 50), (245, 32), (250, 12)]
m = np.zeros((im.height, im.width), np.uint8); cv2.fillPoly(m, [np.int32(np.float32(line) * K)], 1)
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.5) > .5).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)), borderValue=1).astype(np.float32), (0, 0), 1.6)
rgb = (np.power(np.asarray(im).astype(np.float32) / 255, .72) * 255).clip(0, 255).astype(np.uint8)   # nâng sáng: giáp đen chìm vào nền thẻ PXR
Image.fromarray(np.dstack([rgb, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[2])
