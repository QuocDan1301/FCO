"""Tách người áo số 10 khỏi nền sân và các cầu thủ phía sau cho thẻ riêng 5704 Minh Hà (ảnh chụp trận mưa 1472×1600): viền vẽ tay → GrabCut trong dải hẹp quanh viền,
lọn tóc dựng thêm theo độ tối; nâng sáng nhẹ vì ảnh trời mưa hơi tối. Dùng: python minh-ha-mask.py <ảnh gốc> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

H = 1420
img = np.asarray(Image.open(sys.argv[1]).convert('RGB').crop((0, 0, 1472, H))).copy(); h, w = img.shape[:2]
line = [(661, 560), (662, 545), (664, 530), (672, 515), (690, 505), (705, 497), (725, 491), (750, 488), (775, 485), (800, 488), (820, 491), (840, 498), (858, 509), (875, 521), (888, 533), (900, 546), (908, 560), (905, 580), (906, 600),
        (903, 618), (898, 638), (893, 655), (893, 680), (888, 698), (875, 712), (862, 720), (853, 727), (849, 760), (847, 800), (850, 826), (865, 843), (878, 856), (890, 858), (905, 865), (925, 878), (950, 890), (975, 897), (1000, 905),
        (1020, 915), (1035, 928), (1050, 948), (1060, 965), (1075, 985), (1087, 1010), (1095, 1030), (1108, 1060), (1113, 1082), (1125, 1105), (1135, 1125), (1139, 1138), (1142, 1155), (1147, 1180), (1149, 1197), (1153, 1205), (1156, 1230),
        (1155, 1255), (1145, 1270), (1120, 1290), (1080, 1308), (1040, 1325), (1010, 1338), (960, 1343), (962, 1400), (964, 1425), (564, 1425), (561, 1400), (556, 1360), (552, 1330), (548, 1285), (548, 1238), (530, 1270), (510, 1290),
        (480, 1306), (455, 1316), (440, 1312), (420, 1295), (411, 1270), (410, 1240), (412, 1215), (420, 1185), (427, 1160), (431, 1135), (430, 1128), (440, 1090), (450, 1062), (452, 1050), (455, 1030), (465, 995), (475, 965), (490, 930),
        (500, 905), (515, 887), (530, 880), (560, 874), (590, 868), (620, 862), (640, 850), (665, 840), (685, 836), (694, 833), (696, 797), (690, 785), (676, 767), (664, 748), (655, 720), (650, 690), (650, 660), (655, 625), (658, 600)]
hole = [(973, 1144), (1000, 1150), (1020, 1170), (1035, 1190), (1043, 1216), (1030, 1240), (1014, 1262), (995, 1267), (976, 1256), (965, 1240), (962, 1210), (967, 1170)]
base = cv2.fillPoly(np.zeros((h, w), np.uint8), [np.int32(line)], 1); cv2.fillPoly(base, [np.int32(hole)], 0)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
inn, outr = cv2.erode(base, ker(13), borderValue=1), cv2.dilate(base, ker(11))
gc = np.where(base == 1, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8); gc[inn == 1] = cv2.GC_FGD; gc[outr == 0] = cv2.GC_BGD
# chỉ học màu quanh viền từng đoạn: chạy GrabCut theo ô để người phía sau không lẫn vào
m = base.copy()
for y0 in range(440, h, 140):
    for x0 in range(380, 1180, 200):
        s = np.s_[max(0, y0 - 40):min(h, y0 + 180), max(0, x0 - 40):min(w, x0 + 240)]; g = gc[s].copy()
        if not ((g == cv2.GC_FGD).sum() > 200 and (g == cv2.GC_BGD).sum() > 200): continue
        cv2.grabCut(img[s][:, :, ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        q = np.s_[y0:min(h, y0 + 140), x0:min(w, x0 + 200)]; oy, ox = y0 - max(0, y0 - 40), x0 - max(0, x0 - 40)
        m[q] = np.isin(g, (cv2.GC_FGD, cv2.GC_PR_FGD))[oy:oy + m[q].shape[0], ox:ox + m[q].shape[1]]
# dải viền: lấy trung bình viền vẽ tay và GrabCut cho khỏi lởm chởm
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) * .55 + cv2.GaussianBlur(base.astype(np.float32), (0, 0), 3) * .45 > .5).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4); m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, ker(3), borderValue=1).astype(np.float32), (0, 0), 1.1)
v = cv2.GaussianBlur(img.max(2).astype(np.float32), (0, 0), .7); reg = np.zeros((h, w), np.float32)
cv2.fillPoly(reg, [np.int32([(655, 550), (690, 485), (760, 452), (830, 452), (870, 490), (905, 530), (905, 560), (800, 540)])], 1)
hair = np.clip((72 - v) / 24, 0, 1) * reg; k = ((hair > .3) | (m > 0)).astype(np.uint8); n, parts, stats, _ = cv2.connectedComponentsWithStats(k, connectivity=8)
hair *= (parts == 1 + np.argmax(stats[1:, 4])); a = np.maximum(a, hair)
out = 255 * np.clip(img.astype(np.float32) / 255 * 1.16, 0, 1) ** .94
# tóc: bỏ ánh hồng (cờ) + xanh (cây) hắt ở mép, xoá vụn rời
hr = np.zeros((h, w), np.float32); cv2.fillPoly(hr, [np.int32([(640, 560), (690, 440), (930, 440), (930, 648), (893, 648), (862, 610), (832, 545), (800, 528), (690, 528)])], 1); hr = cv2.GaussianBlur(hr, (0, 0), 4)[..., None]
out = out * (1 - .9 * hr) + .9 * hr * (out.min(2) * .7 + out.mean(2) * .3)[..., None] * np.float32([.98, .98, 1.04])
k = (a > .15).astype(np.uint8); n, parts, stats, _ = cv2.connectedComponentsWithStats(k, connectivity=8); a *= cv2.dilate((parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8), ker(3))
Image.fromarray(np.dstack([out, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').crop((360, 430, 1200, H)).save(sys.argv[2])
