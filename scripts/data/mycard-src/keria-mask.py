"""Ảnh nguồn thẻ riêng 5670 Keria: ảnh ôm cúp trên sân khấu → u2net cho người + viền vẽ tay cho chiếc cúp (u2net bỏ nửa trên), phóng ×2.
Ảnh thứ hai (mini face) chỉ có người, không dính mép cúp.
Dùng: python keria-mask.py <ảnh gốc 518×592> <ảnh thẻ .png> <ảnh mini face .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

U2NET, S = 'D:/FCOvv-tmp/models/u2net_human_seg.onnx', 2
im = Image.open(sys.argv[1]).convert('RGB'); img = np.asarray(im); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(U2NET)
x = (cv2.resize(img, (320, 320)).astype(np.float32) / 255 - np.array([.485, .456, .406])) / np.array([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None].astype(np.float32)); o = net.forward()[0, 0]; o = (o - o.min()) / (o.max() - o.min() + 1e-6)
seg = cv2.resize(o, (w * S, h * S), interpolation=cv2.INTER_CUBIC)
big = im.resize((w * S, h * S), Image.Resampling.LANCZOS)
person = (seg > .55).astype(np.uint8)
person[500 * S:, :82 * S] = 0                       # đốm đèn sau lưng
cv2.fillPoly(person, [np.array([(95, 50), (108, 50), (108, 62), (95, 66)], np.int32) * S], 0)   # bóng đèn vàng dính đỉnh tóc
cv2.fillPoly(person, [np.array([(86, 66), (98, 61), (108, 56), (118, 52), (118, 80), (86, 80)], np.int32) * S], 1)
cup = [(238, 55), (246, 45), (256, 41), (264, 43), (268, 51), (276, 44), (282, 50), (306, 44), (307, 30), (313, 20), (320, 11), (328, 20), (336, 33), (339, 38), (364, 38), (366, 47), (370, 40), (376, 50), (385, 38),
       (390, 26), (400, 18), (414, 14), (428, 18), (438, 28), (443, 43), (446, 50), (453, 45), (458, 58), (468, 62), (474, 66), (484, 55), (494, 47), (497, 60), (497, 82), (494, 93), (505, 92), (514, 100), (518, 112),
       (518, 150), (512, 165), (500, 175), (501, 190), (498, 210), (490, 222), (478, 232), (468, 240), (459, 248), (450, 243), (440, 255), (428, 265), (414, 264), (400, 270), (400, 288), (395, 300), (390, 312), (389, 330),
       (386, 346), (380, 360), (380, 378), (392, 395), (400, 412), (393, 420), (396, 436), (388, 442), (390, 465), (393, 480), (396, 490), (430, 500), (432, 515), (440, 545), (446, 575), (452, 592), (300, 592), (290, 480),
       (300, 380), (305, 330), (312, 300), (300, 285), (293, 270), (297, 258), (285, 245), (270, 235), (256, 222), (245, 212), (242, 200), (236, 190), (232, 165), (228, 140), (227, 120), (232, 105), (235, 90), (236, 75)]


def save(b, path):
    n, parts, stats, _ = cv2.connectedComponentsWithStats(b, connectivity=8)
    b = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
    ff = np.pad(b, 1); cv2.floodFill(ff, np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8), (0, 0), 1); b = b | (1 - ff[1:-1, 1:-1])   # lấp lỗ giữa ngón tay và cán cúp
    b = np.pad(b, 30, mode='edge')
    b = (cv2.GaussianBlur(b.astype(np.float32), (0, 0), 2.5) > .5).astype(np.float32)   # bo góc gãy
    a = cv2.GaussianBlur(b, (0, 0), 1.4)[30:-30, 30:-30]
    Image.fromarray(np.dstack([np.asarray(big), (a * 255).astype(np.uint8)]), 'RGBA').save(path)


both = person.copy(); cv2.fillPoly(both, [np.array(cup, np.int32) * S], 1)
save(both, sys.argv[2]); save(person, sys.argv[3])
