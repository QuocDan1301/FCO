"""Ảnh nguồn thẻ riêng 5666 MCK (ICON TM): selfie gương → cắt vùng gương, tách người bằng u2net (cut_person của add-custom-cards.py), khử nền xám
giữa các lọn tóc theo độ sáng, bỏ viền gương góc trái dưới. Dùng (từ thư mục dự án): python scripts/data/mycard-src/mck-mask.py <ảnh gốc> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = open('scripts/add-custom-cards.py', encoding='utf-8').read()
ns = {'np': np, 'cv2': cv2, 'Image': Image, 'U2NET': 'D:/FCOvv-tmp/models/u2net_human_seg.onnx'}
exec(src[src.index('def cut_person'):src.index('_nar = {}')], ns)
Image.open(sys.argv[1]).convert('RGB').crop((0, 300, 736, 1010)).save(sys.argv[2])
a = np.asarray(ns['cut_person'](sys.argv[2])).copy()
h, w = a.shape[:2]
al = cv2.erode(a[..., 3], np.ones((3, 3), np.uint8)).astype(np.float32) / 255
mx = a[..., :3].max(2).astype(np.float32)
hair = np.zeros((h, w), np.float32)   # vùng tóc, không chạm trán / kính / tai
cv2.fillPoly(hair, [np.array([(80, 10), (480, 10), (480, 232), (408, 236), (404, 205), (384, 180), (372, 150), (340, 128), (250, 126), (205, 140), (172, 165), (158, 185), (152, 238), (80, 245)], np.int32)], 1)
hair = cv2.GaussianBlur(hair, (0, 0), 2)
al *= 1 - hair * np.clip((mx - 72) / 50, 0, 1)
frame = np.zeros((h, w), np.uint8)   # viền gương + áo treo ở góc trái dưới
cv2.fillPoly(frame, [np.array([(0, 625), (60, 668), (130, 710), (0, 710)], np.int32)], 1)
al *= 1 - cv2.GaussianBlur(frame.astype(np.float32), (0, 0), 2)
a[..., 3] = (al * 255).astype(np.uint8)
Image.fromarray(a, 'RGBA').save(sys.argv[2])
