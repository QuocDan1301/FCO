"""Tách người khỏi nền sân khấu (bỏ chiếc cúp) + chèn logo T1 cho thẻ riêng 5678 Cha Già: u2net_human_seg → GrabCut, vai trái vẽ tay.
Dùng: python cha-gia-mask.py <ảnh gốc 1200×674> <u2net_human_seg.onnx> <ảnh ra .png> <t1-logo.png> <ảnh mini .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB')
img = np.asarray(src)
h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(sys.argv[2])
x = cv2.resize(np.asarray(src), (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
x = (x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None])
p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]
p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
gc[p > .5] = cv2.GC_PR_FGD
gc[cv2.erode((p > .85).astype(np.uint8), ker(25)) == 1] = cv2.GC_FGD
gc[cv2.dilate((p > .25).astype(np.uint8), ker(45)) == 0] = cv2.GC_BGD
bgr = img[:, :, ::-1].copy()
cv2.grabCut(bgr, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
m = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(7))
m = cv2.fillPoly(m, [np.int32([(632, 314), (620, 320), (600, 328), (575, 340), (553, 350), (546, 364), (538, 386), (524, 415), (508, 440), (492, 461), (476, 486), (464, 504),
                                (444, 524), (431, 544), (428, 580), (434, 600), (560, 640), (640, 420)])], 1)   # vai + tay áo bên trái (GrabCut bỏ mất mảng chữ Red Bull)
m[45:70, 585:610] = 0   # mẩu pháo giấy cạnh vành mũ
m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.2) > .52).astype(np.uint8)
a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.1)
# Tia lấp lánh của chiếc cúp vắt lên tay áo: vá bằng màu áo xung quanh.
ray = np.zeros((h, w), np.uint8); ray[372:440, 515:562] = img[372:440, 515:562].max(2) > 62
out = cv2.inpaint(img[:, :, ::-1].copy(), cv2.dilate(ray, ker(5)), 5, cv2.INPAINT_TELEA)[:, :, ::-1]
person = Image.fromarray(np.dstack([out, (a * 255).astype(np.uint8)]), 'RGBA')
# Logo T1: file có sẵn chỉ 5 sao (trước 2025) → lấy một ngôi sao xếp lại thành 6, đặt bên phải trên đầu, bóng tối phía sau cho nổi trên vệt sáng của khung.
PAD, LW, LX, LY, STARS = 100, 214, 796, 44, 6   # PAD: nới thêm phía trên ảnh; toạ độ logo tính trên ảnh đã nới
logo = Image.open(sys.argv[4]).convert('RGBA'); logo = logo.crop(logo.getbbox())
la = np.asarray(logo)[:, :, 3] > 60
gap = next(y for y in range(5, la.shape[0]) if not la[y].any() and la[:y].any())     # hàng trống giữa sao và chữ
top = next(y for y in range(gap, la.shape[0]) if la[y].any())
cols = np.flatnonzero(la[:gap].any(0)); end = cols[0] + int(np.argmax(np.diff(cols) > 1)) + 1
star = logo.crop((cols[0], 0, end, gap)); word = logo.crop((0, top, logo.width, logo.height))
word = word.resize((LW, round(word.height * LW / word.width)), Image.LANCZOS)
sw = 30; star = star.resize((sw, round(star.height * sw / star.width)), Image.LANCZOS)
badge = Image.new('RGBA', (w, h + PAD), (0, 0, 0, 0))
for k in range(STARS): badge.alpha_composite(star, (LX + 4 + round(k * (LW - 8 - sw) / (STARS - 1)), LY))
badge.alpha_composite(word, (LX, LY + star.height + 9))
sh = cv2.GaussianBlur(cv2.dilate(np.asarray(badge)[:, :, 3], ker(9)).astype(np.float32), (0, 0), 7)
shadow = Image.fromarray(np.dstack([np.full((h + PAD, w, 3), (18, 2, 0), np.uint8), np.clip(sh * .85, 0, 255).astype(np.uint8)]), 'RGBA')
res = Image.new('RGBA', (w, h + PAD), (0, 0, 0, 0)); res.alpha_composite(shadow); res.alpha_composite(badge); res.alpha_composite(person, (0, PAD))
res.save(sys.argv[3])
person.save(sys.argv[5])   # mini face: không kèm logo (góc phải là chỗ của logo mùa trong bảng Thông tin)
print(res.size, 'sao:', STARS)
