"""Ảnh nguồn thẻ riêng 5664 Đức Cris: poster nền đỏ có hai hình của cùng một người → lấy chân dung lớn bên phải (cắt x ≥ 480, y < 1330), tách bằng u2net
(cut_person của add-custom-cards.py), quầng nâu / đỏ quanh tóc cắt theo viền vẽ tay, bỏ người nhỏ ở góc trái dưới.
Dùng (từ thư mục dự án): python scripts/data/mycard-src/duc-cris-mask.py <ảnh gốc> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = open('scripts/add-custom-cards.py', encoding='utf-8').read()
ns = {'np': np, 'cv2': cv2, 'Image': Image, 'U2NET': 'D:/FCOvv-tmp/models/u2net_human_seg.onnx'}
exec(src[src.index('def cut_person'):src.index('_nar = {}')], ns)
im = Image.open(sys.argv[1]).convert('RGB').crop((480, 0, 1168, 1330))
im.save(sys.argv[2])
a = np.asarray(ns['cut_person'](sys.argv[2])).copy()
h, w = a.shape[:2]
al = a[..., 3].astype(np.float32) / 255
# viền tóc vẽ tay (giữ vệt sáng đỏ trên tóc, bỏ quầng nền u2net lấy thừa); chỉ áp từ tai trở lên
line = [(140, 480), (133, 440), (127, 400), (119, 350), (118, 320), (123, 300), (136, 270), (153, 245), (173, 218), (197, 188), (223, 163), (250, 146), (280, 130), (310, 120), (345, 111),
        (372, 106), (392, 104), (408, 106), (422, 112), (436, 122), (450, 131), (475, 133), (497, 146), (515, 141), (530, 134), (552, 136), (572, 146), (586, 160),
        (596, 178), (604, 196), (611, 218), (616, 245), (619, 275), (614, 305), (611, 340), (605, 370), (596, 400), (583, 425), (569, 448), (556, 468), (549, 480)]
hair = np.zeros((h, w), np.uint8)
cv2.fillPoly(hair, [np.array(line, np.int32)], 1)
hair[480:] = 1
al = np.minimum(al, cv2.GaussianBlur(hair.astype(np.float32), (0, 0), 2.2))
# người nhỏ: bỏ phần bên trái đường vai áo của chân dung lớn
small = np.zeros((h, w), np.uint8)
cv2.fillPoly(small, [np.array([(0, 800), (60, 800), (108, 868), (114, 1330), (0, 1330)], np.int32)], 1)
al *= 1 - cv2.GaussianBlur(small.astype(np.float32), (0, 0), 3)
# vai trái bị người nhỏ che: mờ dần sang trái cho khỏi thành đường cắt thẳng
yy = np.clip((np.arange(h) - 850) / 40, 0, 1)[:, None]
al *= 1 - yy * (1 - np.clip((np.arange(w) - 108) / 110, 0, 1)[None, :])
# vai phải chạm mép poster: mờ dần ở vai (không đụng tóc) để người nằm giữa thẻ mà không lộ đường cắt
yy = np.clip((np.arange(h) - 690) / 60, 0, 1)[:, None]
al *= 1 - yy * np.clip((np.arange(w) - 560) / 125, 0, 1)[None, :]
a[..., 3] = (al * 255).astype(np.uint8)
Image.fromarray(a, 'RGBA').save(sys.argv[2])
