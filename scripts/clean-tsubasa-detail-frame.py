# Khung Thông tin cầu thủ mùa TSUBASA (người dùng 2026-11-25 gửi ảnh chụp bảng 球员信息 của 贝利 mùa 队长小翼): giữ khung + mảnh trang trí,
# xoá chữ / giao diện bên trong (game vẽ lại bằng HTML). Ảnh chụp có nền game phía sau: phần ngoài bảng chỉ giữ các mảnh trang trí (đường cắt vẽ tay).
# Chạy: python scripts/clean-tsubasa-detail-frame.py <ảnh ra .png>  (nguồn scripts/data/pd-tsubasa-frame-src.png → lưu public/assets/pd-tsubasa-frame.webp)
import sys, pathlib
import numpy as np, cv2
from PIL import Image

src = pathlib.Path(__file__).resolve().parent / 'data' / 'pd-tsubasa-frame-src.png'
out = sys.argv[1]
a = np.array(Image.open(src).convert('RGB')).astype(np.float32)
X0, Y0, X1, Y1 = 141, 106, 1406, 965          # vùng cắt (viền bảng + 2 px)
a = a[Y0:Y1, X0:X1].copy()
H, W = a.shape[:2]
R, G, B = a[..., 0], a[..., 1], a[..., 2]
mx, mn = a.max(axis=2), a.min(axis=2)
# Ô trong của bảng (bên trong viền tím / đỏ)
inner = np.zeros((H, W), bool); inner[16:H - 12, 14:W - 12] = True; inner[296:376, 4:14] = True   # dải chỉ số chạm viền trái
# Mảnh trang trí: vùng màu đậm (bão hoà) lớn, chạm mép ảnh cắt (số chỉ số màu nằm giữa bảng, không chạm mép)
sat = ((mx - mn) > 55) | ((mn > 235) & (B - R > 2) & False)
sat = cv2.morphologyEx(sat.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(sat, 8)
deco = np.zeros((H, W), bool)
for k in range(1, n):
    x, y, w, h, area = st[k]
    if area > 2500 and (x <= 20 or y <= 20 or x + w >= W - 20 or y + h >= H - 20):
        deco |= lab == k
# Phần trắng / sáng xen giữa các mảnh (ánh sáng trên mảnh): nở vùng mảnh ra một chút nhưng chỉ ở góc trên phải / dưới trái
zone = np.zeros((H, W), bool); zone[:330, 1060:] = True; zone[620:, :360] = True; zone[:, W - 40:] = True
deco = (cv2.dilate(deco.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0) & zone | deco
# Nền bảng sạch: rất sáng, ít màu
clean = (mn > 222) & ((mx - mn) < 40) & inner & ~deco
# Ô giao diện phải xoá dù sáng (thanh tên, hàng chọn, dải chỉ số, tab, nút so sánh, đường kẻ hàng)
ui = np.zeros((H, W), bool)
for (x0, y0, x1, y1) in [(80, 90, 440, 142), (85, 255, 620, 300), (0, 296, 620, 376), (82, 392, 460, 430), (676, 136, 962, 176),
                        (920, 776, 1160, 832), (80, 440, 600, 760), (670, 190, 1160, 730), (80, 100, 620, 250), (540, 100, 610, 250)]:
    ui[y0:y1, x0:x1] = True
# Chấm bán sắc xanh trang trí (góc trên trái, dưới trái, rải rác): là nền, giữ nguyên (ngoài các ô giao diện)
dots = inner & (B - R > 18) & (B > 190) & (mn > 120) & ~ui
bad = inner & ~deco & ~dots & (~clean | ui)
bad = cv2.dilate(bad.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
bad &= inner & ~deco
# Nền ước lượng từ điểm sạch xung quanh (chập chuẩn hoá nhiều mức)
good = (clean & ~bad).astype(np.float32)
fill = np.zeros_like(a)
for s in (10, 28, 70, 160):
    num = cv2.GaussianBlur(a * good[..., None], (0, 0), s); den = cv2.GaussianBlur(good, (0, 0), s)[..., None]
    est = num / np.maximum(den, 1e-4); use = (den[..., 0] > .04) & (fill.sum(axis=2) == 0)
    fill[use] = est[use]
miss = fill.sum(axis=2) == 0
fill[miss] = a[good > 0].mean(axis=0) if good.any() else 245
soft = cv2.GaussianBlur(bad.astype(np.float32), (0, 0), 1.5)[..., None]
res = np.clip(a * (1 - soft) + fill * soft, 0, 255).astype(np.uint8)
# Dấu X đóng bảng vẽ đè lên mảnh góc trên phải, chữ 'Sản xuất cầu thủ' đè lên mảnh dưới trái: vá bằng inpaint
fix = np.zeros((H, W), np.uint8)
fix[26:66, 1150:1192] = 255
fix[750:778, 84:170] = 255
dark = (mx < 120) & ((mx - mn) < 40)
# chỉ vá đúng nét chữ tối của dấu X / chữ (không vá cả ô, tránh vệt mờ)
fix = cv2.dilate(((fix > 0) & dark).astype(np.uint8), np.ones((5, 5), np.uint8))
res = cv2.inpaint(res, fix * 255, 4, cv2.INPAINT_TELEA)
# chữ xám '产出球员' (ô 'Sản xuất cầu thủ') đè lên mảnh góc dưới trái (ảnh gốc 226..302 × 854..880): tô lại cả ô từ xung quanh theo hướng mảnh
txt = np.zeros((H, W), np.uint8)
box = res[854 - Y0:881 - Y0, 226 - X0:304 - X0].astype(int)
grey = ((box.max(axis=2) - box.min(axis=2)) < 60) & (box.max(axis=2) < 215)
txt[854 - Y0:881 - Y0, 226 - X0:304 - X0] = grey.astype(np.uint8) * 255
res = cv2.inpaint(res, cv2.dilate(txt, np.ones((5, 5), np.uint8)), 6, cv2.INPAINT_TELEA)
res[296:376, 0:16] = res[210:290, 0:16]   # viền trái chỗ dải chỉ số đã xoá: chép đoạn viền phía trên
res[30:72, 86:190] = cv2.inpaint(res, np.pad(np.full((42, 104), 255, np.uint8), ((30, H - 72), (86, W - 190))), 9, cv2.INPAINT_TELEA)[30:72, 86:190]
# ===== Ghép khung đầy đủ (2026-11-25, người dùng: "sao rìa bị cắt mất rồi"): bảng (145..1402 × 110..963) + các mảnh trang trí THÒ RA NGOÀI viền,
# tách khỏi nền game bằng đường cắt vẽ tay theo toạ độ ảnh gốc (vẽ ×4 rồi thu nhỏ cho mượt) + chấm tròn xanh bên phải tách theo màu.
from PIL import ImageDraw
orig = np.array(Image.open(src).convert('RGB'))
fh, fw = orig.shape[:2]
PANEL = (145, 110, 1402, 963)
CANVAS = (15, 0, 1520, 1000)                      # vùng ảnh ra: 1505×1000, bảng nằm ở (130, 110)
POLYS = [
    # góc trên phải
    [(1019,40),(1066,51),(1096,80),(1142,127),(1128,130),(1096,101),(1062,76)],
    [(1065,4),(1092,20),(1112,37),(1217,107),(1262,134),(1182,130),(1170,116),(1128,70),(1090,31)],
    [(1101,21),(1157,33),(1233,89),(1208,98),(1188,86),(1150,58),(1115,32)],
    [(1150,31),(1182,26),(1192,27),(1202,31),(1236,31),(1262,52),(1288,68),(1294,57),(1352,80),(1376,105),(1402,127),(1404,140),(1404,200),(1300,160),(1200,100),(1150,50)],
    [(1380,94),(1418,114),(1430,143),(1412,127)],
    [(1400,128),(1455,178),(1430,171),(1474,247),(1470,251),(1400,202)],
    [(1400,214),(1464,267),(1414,258),(1400,252)],
    [(1400,232),(1414,254),(1505,368),(1456,336),(1400,299)],
    # góc dưới trái
    [(23,768),(60,780),(79,774),(92,777),(146,801),(146,882),(110,853),(73,812),(40,785)],
    [(22,833),(70,846),(146,871),(146,908),(100,893),(60,866)],
    [(112,910),(146,922),(146,938)],
    # góc dưới phải
    [(1401,836),(1428,846),(1545,885),(1470,880),(1401,862)],
    [(1401,860),(1458,897),(1401,893)],
    [(1393,909),(1432,917),(1466,931),(1420,921)],
    [(1338,914),(1412,924),(1492,949),(1425,961),(1400,950)],
    [(1440,944),(1516,966),(1470,966)],
    [(1335,936),(1424,968),(1385,968),(1362,958)],
    [(1180,964),(1355,979),(1266,999),(1222,986)],
    # vạch sáng viền ngoài
    [(135,101),(381,102),(378,106),(141,106),(141,428),(136,424)],
    [(963,101),(1152,101),(1152,106),(968,106)],
    [(780,968),(1409,968),(1409,973),(786,973)],
    [(1405,660),(1411,664),(1411,970),(1406,970)],
]
S = 4
m = Image.new('L', (fw * S, fh * S), 0); d = ImageDraw.Draw(m)
for poly in POLYS: d.polygon([(x * S, y * S) for x, y in poly], fill=255)
mask = np.array(m.resize((fw, fh), Image.Resampling.LANCZOS)).astype(np.float32)
# chấm tròn xanh trên nền tối bên phải
r, g, b = (orig[..., k].astype(int) for k in range(3))
dots = (b > 165) & (b - r > 90)
zone = np.zeros((fh, fw), bool); zone[128:372, 1402:1485] = True
mask = np.maximum(mask, cv2.GaussianBlur((dots & zone).astype(np.float32) * 235, (3, 3), 0))
# bỏ mảng nền game (xanh navy của thanh tiêu đề) lọt giữa các mảnh
navy = (np.abs(orig.astype(int) - np.array([6, 36, 115])).max(axis=2) < 26)
mask[cv2.dilate(navy.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = 0
canvas_rgb = orig.copy()
x0, y0, x1, y1 = PANEL
canvas_rgb[y0:y1, x0:x1] = res[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0]
mask[y0:y1, x0:x1] = 255
cx0, cy0, cx1, cy1 = CANVAS
Image.fromarray(np.dstack([canvas_rgb, mask.clip(0, 255).astype(np.uint8)])[cy0:cy1, cx0:cx1], 'RGBA').save(out)
print('ok', cx1 - cx0, cy1 - cy0, 'panel', (x0 - cx0, y0 - cy0, x1 - x0, y1 - y0))
