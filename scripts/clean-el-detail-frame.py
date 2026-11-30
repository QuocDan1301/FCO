# Khung Thông tin cầu thủ mùa EL (người dùng 2026-11-25, ảnh bảng 球员信息 của 梅西 mùa EL): giữ khung cẩm thạch + cánh vàng kể cả phần THÒ RA NGOÀI viền,
# xoá chữ / giao diện bên trong. Chạy: python scripts/clean-el-detail-frame.py <ảnh ra .png>
# (nguồn scripts/data/pd-el-frame-src.png → lưu public/assets/pd-el-frame.webp; bảng 1257×853 ở (105,36) trong ảnh ra 1450×945)
import sys, pathlib
import numpy as np, cv2
from PIL import Image, ImageDraw

src = pathlib.Path(__file__).resolve().parent / 'data' / 'pd-el-frame-src.png'
orig = np.array(Image.open(src).convert('RGB'))
H0, W0 = orig.shape[:2]
PANEL = (165, 56, 1422, 909)
CANVAS = (60, 20, 1510, 965)
x0, y0, x1, y1 = PANEL
a = orig[y0:y1, x0:x1].astype(np.float32).copy()
H, W = a.shape[:2]
mx, mn = a.max(axis=2), a.min(axis=2)
inner = np.zeros((H, W), bool); inner[14:H - 10, 14:W - 12] = True
def box(m, X0, Y0, X1, Y1, v=True): m[max(0, Y0 - y0):Y1 - y0, max(0, X0 - x0):X1 - x0] = v
# Cánh vàng thò vào trong bảng: mảng màu đậm lớn chạm mép, trong các góc trang trí
sat = cv2.morphologyEx(((mx - mn) > 48).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
zone = np.zeros((H, W), bool)
box(zone, 1160, 56, 1422, 270); box(zone, 165, 620, 400, 860); box(zone, 165, 836, 560, 909); box(zone, 165, 560, 200, 909)
# biểu tượng chỉ số ẩn (lục giác vàng) không phải trang trí
box(zone, 428, 600, 540, 800, False)
n, lab, st, _ = cv2.connectedComponentsWithStats(sat & zone.astype(np.uint8), 8)
deco = np.zeros((H, W), bool)
for k in range(1, n):
    if st[k, cv2.CC_STAT_AREA] > 700: deco |= lab == k
deco = (cv2.dilate(deco.astype(np.uint8), np.ones((11, 11), np.uint8)) > 0) & zone
clean = (mn > 196) & ((mx - mn) < 34) & inner & ~deco
ui = np.zeros((H, W), bool)
for r in [(250, 146, 598, 192), (250, 314, 764, 352), (176, 354, 780, 428), (248, 446, 618, 482), (840, 192, 1208, 228),
          (1084, 838, 1320, 886), (590, 178, 716, 316), (708, 150, 764, 206), (244, 90, 380, 120), (246, 196, 760, 300), (246, 486, 762, 828),
          (842, 250, 1318, 784)]:
    box(ui, *r)
lum = a @ np.array([.3, .59, .11], np.float32)
lines = np.zeros((H, W), bool)
for k in ((1, 31), (31, 1)):
    lines |= cv2.morphologyEx(lum, cv2.MORPH_BLACKHAT, np.ones(k, np.uint8)) > 14
bad = inner & ~deco & (~clean | ui | lines)
bad = cv2.dilate(bad.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
bad &= inner & ~deco
good = (clean & ~bad).astype(np.float32)
fill = np.zeros_like(a)
for s in (10, 28, 70, 180):
    num = cv2.GaussianBlur(a * good[..., None], (0, 0), s); den = cv2.GaussianBlur(good, (0, 0), s)[..., None]
    est = num / np.maximum(den, 1e-4); use = (den[..., 0] > .04) & (fill.sum(axis=2) == 0)
    fill[use] = est[use]
miss = fill.sum(axis=2) == 0
fill[miss] = a[good > 0].mean(axis=0)
# giữ chút vân lấm tấm như ảnh gốc
rng = np.random.default_rng(5)
fill = fill + cv2.GaussianBlur(rng.normal(0, 3.2, (H, W)).astype(np.float32), (0, 0), .9)[..., None]
soft = cv2.GaussianBlur(bad.astype(np.float32), (0, 0), 1.5)[..., None]
res = np.clip(a * (1 - soft) + fill * soft, 0, 255).astype(np.uint8)
# dấu X đóng bảng và chữ '产出球员' / '获得特性' đè lên cánh: vá đúng nét chữ tối
fix = np.zeros((H, W), bool)
box(fix, 1310, 78, 1350, 118); box(fix, 244, 736, 330, 830)
fix &= (res.max(axis=2).astype(int) < 175)
res = cv2.inpaint(res, cv2.dilate(fix.astype(np.uint8), np.ones((5, 5), np.uint8)) * 255, 4, cv2.INPAINT_TELEA)

# ===== Phần ngoài viền: cánh vàng, tách khỏi nền game bằng vùng vẽ tay rồi bỏ điểm nền (đen / xám giao diện / xanh navy tiêu đề) =====
def tr(z): return [(1160 + zx / 3, zy / 3) for zx, zy in z]
def lf(z): return [(40 + zx / 3, 600 + zy / 3) for zx, zy in z]
def bt(z): return [(100 + zx / 3, 820 + zy / 3) for zx, zy in z]
POLYS = [
    tr([(106,142),(206,136),(208,102),(252,104),(302,82),(344,84),(402,98),(408,82),(502,98),(524,100),(642,138),(692,166),(782,168),(862,212),(870,240),
        (868,300),(878,360),(900,500),(912,580),(895,640),(893,700),(866,770),(852,805),(848,840),(780,840),(780,200),(560,190),(480,160),(108,160)]),
    tr([(858,218),(947,126),(946,136),(884,244),(866,252)]),
    tr([(866,262),(998,198),(1000,206),(934,300),(868,305)]),
    tr([(898,312),(1026,278),(1022,288),(940,372),(920,372)]),
    tr([(922,385),(1020,374),(1016,382),(950,425),(925,430)]),
    tr([(862,296),(905,340),(972,448),(958,456),(930,432),(982,522),(966,528),(925,478),(966,614),(950,612),(905,540),(922,708),(906,710),(878,620),(866,560)]),
    lf([(376,54),(352,60),(334,178),(300,128),(282,182),(284,282),(244,292),(208,242),(224,358),(158,354),(188,440),(134,464),(150,520),(134,522),
        (160,590),(94,640),(86,648),(150,640),(94,762),(86,768),(158,722),(114,866),(120,872),(200,782),(178,946),(190,952),(262,862),(302,862),
        (382,902),(480,952),(480,600),(376,600)]),
    bt([(78,0),(78,172),(200,234),(362,294),(452,322),(642,377),(722,368),(782,407),(792,370),(926,400),(946,360),(1072,374),(1087,336),
        (1002,316),(1228,285),(1182,266),(640,266),(500,180),(380,100),(200,0)]),
]
S = 4
m = Image.new('L', (W0 * S, H0 * S), 0); d = ImageDraw.Draw(m)
for p in POLYS: d.polygon([(x * S, y * S) for x, y in p], fill=255)
mask = np.array(m.resize((W0, H0), Image.Resampling.LANCZOS)).astype(np.float32)
o = orig.astype(int); omx, omn = o.max(axis=2), o.min(axis=2)
r_, g_, b_ = o[..., 0], o[..., 1], o[..., 2]
bg = (omx < 48) | (((omx - omn) < 14) & (omx < 105)) | ((b_ - r_ > 35) & (r_ < 70))
text = np.zeros((H0, W0), bool); text[48:74, 1418:1505] = True; text[636:662, 116:152] = True
bg |= text & ((omx - omn) < 40)
mask[cv2.erode((~bg).astype(np.uint8), np.ones((2, 2), np.uint8)) == 0] = 0
mask = cv2.GaussianBlur(mask, (3, 3), 0)
out = orig.copy()
out[y0:y1, x0:x1] = res
mask[y0:y1, x0:x1] = 255
cx0, cy0, cx1, cy1 = CANVAS
Image.fromarray(np.dstack([out, mask.clip(0, 255).astype(np.uint8)])[cy0:cy1, cx0:cx1], 'RGBA').save(sys.argv[1])
print('ok', cx1 - cx0, cy1 - cy0, 'panel', (x0 - cx0, y0 - cy0, W, H))
