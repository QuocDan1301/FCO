# Khung avatar + biểu tượng tên của hạng IMPERIAL (migration 202612230004_fco_imperial.sql).
# Bản 3 (2026-12-23): người dùng gửi ảnh mẫu ("Theo như mẫu này") sau khi chê hai bản SVG tự vẽ → khung lấy THẲNG từ ảnh mẫu đó
# (scripts/data/imperial-frame-source.png, 1024×1024: vòng vàng chạm khắc, một con rồng vàng bờm đỏ quấn quanh, vương miện nhung đỏ đính ngọc trai,
# hoa văn + hồng ngọc phía dưới, lửa và tàn lửa), không vẽ lại:
#   1. Tách nền xanh đen: alpha theo độ "ấm" (R − B) và độ sáng; quầng sáng chỉ giữ gần khung; khử màu nền ở mép bán trong suốt.
#   2. Khoét đĩa đỏ thẫm giữa vòng (chỗ avatar, kèm chữ FCO) — nhưng GIỮ phần rồng / móng / lửa lấn vào trong vòng để chúng đè lên avatar.
#   3. Cắt đối xứng quanh tâm vòng → CSS: avatar bán kính RA tại tâm; in ra đúng 4 số left / top / width / height cho src/name-effects.css.
#   4. 4 màu: kimlong = ảnh gốc; xichlong / thanhlong / tulong đổi sắc độ (HSV), riêng vương miện luôn giữ vàng – nhung đỏ.
#   5. Biểu tượng cạnh tên (vương miện trước tên có hiệu ứng Imperial + huy hiệu sau tên HLV Imperial) = chính vương miện của ảnh mẫu, cắt riêng
#      bằng đa giác bám mép vương miện (bỏ sừng rồng bên trái, bờm rồng bên phải, hoa văn vòng phía dưới), bỏ quầng sáng → crown.webp. Một ảnh cho cả 4 màu
#      vì vương miện trên khung cũng luôn giữ vàng – nhung đỏ.
# Chạy: python scripts/make-imperial-frames.py → public/assets/imperial/frame-<id>.webp, crown.webp.
# Sửa ảnh đã lên host thì đổi tên file (-v2).
import os, sys
import cv2, numpy as np

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
OUT = os.path.join(ROOT, 'public', 'assets', 'imperial')
SRC = os.path.join(ROOT, 'scripts', 'data', 'imperial-frame-source.png')
CX, CY, R_DISC = 512.2, 510.0, 174.8          # đĩa đỏ giữa vòng (đo bằng khớp đường tròn trên biên đĩa)
RA = 178.0                                     # bán kính avatar: lớn hơn đĩa một chút để mép avatar chui dưới gờ trong của vòng
X0, X1, Y0, Y1 = 190, 834, 120, 900            # khung cắt, đối xứng quanh tâm (322 × 390 mỗi phía)
BG = np.array([36., 28., 22.])                 # màu nền (BGR)
DISC = np.array([4., 8., 45.])                 # màu đĩa đỏ (BGR)
NAMES = ('kimlong', 'xichlong', 'thanhlong', 'tulong')

def sstep(a, b, x):
  t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def cutout():
  im = cv2.imdecode(np.fromfile(SRC, np.uint8), cv2.IMREAD_COLOR).astype(np.float32)   # imread không đọc được đường dẫn có dấu trên Windows
  b, g, r = im[..., 0], im[..., 1], im[..., 2]
  yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32)
  dist = np.hypot(xx - CX, yy - CY)
  # Ngoài đĩa: ấm (vàng, đỏ, lửa) hoặc sáng (viền bạc, ngọc trai) là khung.
  out = np.maximum(sstep(16, 58, r - b), sstep(62, 128, im.max(2)))
  solid = cv2.dilate((out > .6).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (37, 37)))
  near = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 9)          # quầng sáng chỉ giữ quanh khung, tắt dần
  out = np.where(out > .6, out, out * near)
  # Trong đĩa: nền đỏ thẫm trong suốt; vàng (G cao) hoặc đỏ tươi (R cao) là phần rồng / lửa lấn vào → giữ.
  inside = np.maximum(sstep(26, 70, g), sstep(100, 160, r))
  inside[dist < R_DISC * .64] = 0                                         # chữ FCO giữa đĩa
  w = sstep(R_DISC - 2.5, R_DISC + 1.5, dist)                             # 0 trong đĩa → 1 ngoài đĩa
  alpha = inside * (1 - w) + out * w
  alpha = np.where(alpha < .03, 0, alpha)
  bgc = DISC[None, None] * (1 - w[..., None]) + BG[None, None] * w[..., None]
  a3 = np.clip(alpha, .08, 1)[..., None]
  col = np.clip((im - (1 - a3) * bgc) / a3, 0, 255)                       # khử màu nền ở điểm bán trong suốt
  # Quầng sáng (điểm mờ ngoài khung): đẩy màu lên sáng nhất cùng sắc độ rồi giảm alpha tương ứng (C·α không đổi) → trên nền tối vẫn là quầng sáng như ảnh mẫu,
  # trên nền sáng (giao diện sáng) không thành vệt nâu bẩn.
  haze = (alpha < .6) & (alpha > 0)
  k = np.clip(255 / np.maximum(col.max(2), 1), 1, 5)
  col = np.where(haze[..., None], np.clip(col * k[..., None], 0, 255), col)
  alpha = np.where(haze, alpha / k, alpha)
  rgba = np.dstack([col, alpha * 255]).astype(np.uint8)
  return rgba[Y0:Y1, X0:X1]

def crown_mask(shape):
  yy, xx = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
  e = np.hypot((xx + X0 - 512) / 125, (yy + Y0 - 228) / 98)
  return sstep(1.0, .9, e)[..., None]                                     # 1 trong vùng vương miện

# Đổi sắc độ (độ, 0–360). Phản chiếu giữ lửa cam ở lại vùng ấm; xoay đưa cả lửa sang màu lạnh.
HUES = {
  'kimlong': None,
  'xichlong': lambda h: (48 - h) % 360,     # vàng 45° → đỏ 3°, bờm đỏ 0° → vàng 48°
  'thanhlong': lambda h: (h + 165) % 360,   # vàng → lam 210°, bờm đỏ → xanh ngọc 165°, lửa → lục lam
  'tulong': lambda h: (320 - h) % 360,      # vàng → tím 275°, bờm đỏ → hồng 320°, lửa → tím hồng
}
def recolor(rgba, fn):
  if fn is None: return rgba
  hsv = cv2.cvtColor(rgba[..., :3], cv2.COLOR_BGR2HSV_FULL).astype(np.float32)
  hsv[..., 0] = fn(hsv[..., 0] * 360 / 256) * 256 / 360 % 256
  new = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR_FULL).astype(np.float32)
  m = crown_mask(rgba.shape)
  col = new * (1 - m) + rgba[..., :3].astype(np.float32) * m
  return np.dstack([col, rgba[..., 3:4].astype(np.float32)]).astype(np.uint8)

# Vương miện cạnh tên. Đa giác theo toạ độ ảnh mẫu: hai bên thả rộng (nền tối tự trong suốt), chỉ siết ở góc dưới trái (sừng rồng), góc dưới phải (bờm rồng)
# và mép dưới đai (cong lên ở giữa vì nhìn từ dưới). Ảnh ra rộng CROWN_W px, đủ nét cho tên cỡ lớn và màn hình 3x.
CROWN_POLY = [(386, 126), (636, 126), (636, 240), (625, 252), (613, 264), (611, 272), (606, 279), (601, 285), (598.5, 290), (598.5, 312)] \
  + [(x, 306.5 + 5.5 * ((x - 512) / 86) ** 2) for x in range(596, 424, -8)] + [(425.5, 312), (425.5, 290), (421, 285), (416, 279), (411, 272), (409, 264), (397, 252), (386, 240)]
CROWN_BOX = (384, 638, 128, 316)               # x0, x1, y0, y1
CROWN_W = 192
def crown_icon():
  im = cv2.imdecode(np.fromfile(SRC, np.uint8), cv2.IMREAD_COLOR).astype(np.float32)
  b, g, r = im[..., 0], im[..., 1], im[..., 2]
  # Chặt hơn khung để KHÔNG lấy quầng sáng nâu quanh vương miện: vàng (R − B lớn), nhung đỏ kể cả chỗ tối (R − G lớn), ngọc trai (sáng).
  a = np.maximum(np.maximum(sstep(46, 70, r - b), sstep(28, 50, r - g)), sstep(95, 135, im.max(2)))
  poly = np.zeros(im.shape[:2], np.uint8)
  cv2.fillPoly(poly, [np.round(np.array(CROWN_POLY) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
  a = a * poly / 255
  # Chỉ giữ khối vương miện (bỏ tàn lửa lẻ) và lấp đặc phần bên trong đường bao: lòng vương miện giữa các vòm là nâu sẫm như ảnh mẫu, không thủng lỗ.
  cs, _ = cv2.findContours((a > .5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
  body = np.zeros(im.shape[:2], np.uint8)
  cv2.drawContours(body, [max(cs, key=cv2.contourArea)], -1, 1, cv2.FILLED)
  k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
  a = np.maximum(a, cv2.erode(body, k3)) * cv2.dilate(body, k3)
  a3 = np.clip(a, .08, 1)[..., None]
  col = np.clip((im - (1 - a3) * BG[None, None]) / a3, 0, 255)
  x0, x1, y0, y1 = CROWN_BOX
  pm = np.dstack([col * a[..., None], a * 255])[y0:y1, x0:x1]            # nhân sẵn alpha rồi mới thu nhỏ, mép không viền tối
  h = round(CROWN_W * (y1 - y0) / (x1 - x0))
  pm = cv2.resize(pm, (CROWN_W, h), interpolation=cv2.INTER_AREA)
  al = pm[..., 3:4]
  return np.dstack([np.clip(pm[..., :3] / np.maximum(al, 1) * 255, 0, 255), al]).astype(np.uint8)

os.makedirs(OUT, exist_ok=True)
base = cutout()
for name in NAMES:
  cv2.imencode('.webp', recolor(base, HUES[name]), [cv2.IMWRITE_WEBP_QUALITY, 92])[1].tofile(os.path.join(OUT, f'frame-{name}.webp'))
crown = crown_icon()
cv2.imencode('.webp', crown, [cv2.IMWRITE_WEBP_QUALITY, 96])[1].tofile(os.path.join(OUT, 'crown.webp'))
print('crown', crown.shape[1], 'x', crown.shape[0], f'-> CSS height = width x {crown.shape[0] / crown.shape[1]:.3f}')
D = 2 * RA
print('CSS ::after', f'left:{-(CX - X0 - RA) / D * 100:.2f}%;top:{-(CY - Y0 - RA) / D * 100:.2f}%;width:{(X1 - X0) / D * 100:.2f}%;height:{(Y1 - Y0) / D * 100:.2f}%')
print('ok', {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))})
