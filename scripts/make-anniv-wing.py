"""Tách cánh khỏi khung kỷ niệm TFC: khung không cánh (phần bị che dựng lại bằng cách soi gương nửa trái) + lớp cánh rời.
Chạy sau make-anniv-frame.py. Ra: outputs/TFC-Anniversary-khung-khong-canh.png, -canh.png"""
from pathlib import Path
import numpy as np, cv2
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'outputs'
CX, CY = 513, 706
# Đường bao cánh, đo tay trên ảnh 1024×1536
POLY = [(398,402),(458,298),(467,310),(498,298),(502,325),(512,285),(530,258),(560,236),(577,230),(571,275),(643,237),(641,262),(660,217),(668,245),(688,192),(700,165),
 (686,127),(705,137),(717,170),(715,195),(722,165),(738,130),(725,84),(745,93),(763,130),(766,163),(774,140),(886,51),(844,158),(842,172),(905,109),
 (950,73),(988,5),(991,50),(967,130),(937,193),(951,203),(943,238),(997,169),(982,240),(922,310),(960,291),(1020,281),(997,332),(957,362),(942,364),
 (999,411),(940,397),(895,399),(907,411),(892,431),(940,423),(987,449),(1014,490),(1021,526),(976,492),(984,526),(960,512),(987,555),(994,618),
 (960,567),(907,512),(900,527),(922,570),(923,620),(915,676),(892,640),(890,690),(872,738),(880,737),(867,760),(834,802),(850,740),(856,715),
 (848,660),(833,610),(813,567),(808,545),(788,510),(776,480),(758,463),(742,449),(700,433),(640,457),(612,453),(606,435),(535,429),(513,427),(511,395)]

def arr(p): return np.array(Image.open(p).convert('RGBA')).astype(np.float32)
src, frame = arr(ROOT / 'tfc.webp'), arr(OUT / 'TFC-Anniversary-khung-trong.png')
H, W = src.shape[:2]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
prem = np.dstack([src[..., :3] * src[..., 3:] / 255, src[..., 3]])

big = np.zeros((H * 4, W * 4), np.uint8)
cv2.fillPoly(big, [np.array(POLY, np.int32) * 4], 255)
poly = cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA)

# Soi gương: viền ngoài theo trục của viền (hai mép 73/935, đỉnh 346/673), vành sân theo tâm sân
mx = np.where(xx < 673, 1019 - xx, 346 - (xx - 673) * (346 - 73) / (935 - 673))
rim = cv2.remap(prem, mx.astype(np.float32), yy, cv2.INTER_LINEAR, borderValue=0)
ring = cv2.remap(prem, (2 * CX - xx).astype(np.float32), yy, cv2.INTER_LINEAR, borderValue=0)
r = np.hypot(xx - CX, yy - CY)
k = np.clip((352 - r) / 8, 0, 1)[..., None]
mir = rim * (1 - k) + ring * k
def remap(x, y): return cv2.remap(prem, x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderValue=0)
th = np.arctan2(yy - CY, xx - CX)
# Gần trục giữa soi gương sẽ trúng chính cánh: vành sân lấy từ nửa dưới, nền tối + tia vàng vẽ lại
rng = np.random.default_rng(5)
ray = np.zeros((H, W), np.float32)
for a in np.deg2rad(np.arange(-116, -58, 4.5)):
    a += rng.uniform(-.025, .025); r0, r1 = rng.uniform(345, 365), rng.uniform(400, 490)
    ray += np.exp(-((np.angle(np.exp(1j * (th - a))) * r) / 1.1) ** 2) * np.clip((r - r0) / 15, 0, 1) * np.clip((r1 - r) / 50, 0, 1) * rng.uniform(.4, 1)
dark = np.array([31, 23, 16], np.float32) + ray[..., None] * np.array([150, 104, 38]) + rng.normal(0, 2, (H, W, 1))
for _ in range(170):
    px, py = rng.integers(420, 650), rng.integers(215, 380); s = rng.uniform(.5, 1.3)
    d2 = (xx[py - 4:py + 5, px - 4:px + 5] - px) ** 2 + (yy[py - 4:py + 5, px - 4:px + 5] - py) ** 2
    dark[py - 4:py + 5, px - 4:px + 5] += (np.exp(-d2 / s ** 2) * rng.uniform(.2, .9))[..., None] * np.array([160, 112, 48])
dark = np.dstack([dark, np.full((H, W), 255)])
k = np.clip((336 - r) / 8, 0, 1)[..., None]
mid = dark * (1 - k) + remap(xx, 2 * CY - yy) * k
k = np.clip((660 - xx) / 20, 0, 1)[..., None] * (yy > 200)[..., None]
mir = mir * (1 - k) + mid * k
# Đuôi cánh phía dưới: xoay nền từ chỗ trống bên dưới lên
d = np.deg2rad(16); k = np.clip((yy - 690) / 20, 0, 1)[..., None]
mir = mir * (1 - k) + remap(CX + r * np.cos(th + d), CY + r * np.sin(th + d)) * k

hole = cv2.dilate(poly, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
hole[((mir[..., 3] < 20) & (xx > 690) & (yy < 470)) | ((xx > 956) & (yy < 700))] = 255  # vệt sót ngoài viền
hole = cv2.GaussianBlur(hole.astype(np.float32) / 255, (0, 0), 2)[..., None]
fp = np.dstack([frame[..., :3] * frame[..., 3:] / 255, frame[..., 3]])
plate = fp * (1 - hole) + mir * hole
pa = plate[..., 3:]
Image.fromarray(np.dstack([plate[..., :3] * 255 / np.maximum(pa, 1), pa]).clip(0, 255).astype(np.uint8), 'RGBA').save(OUT / 'TFC-Anniversary-khung-khong-canh.png', compress_level=3)

# Lớp cánh: đường bao ∩ phần sáng (bỏ nền tối ở khe lông ngoài rìa)
lum = cv2.GaussianBlur(frame[..., :3].max(2), (0, 0), 1)
bright = ((lum > 70) & (poly > 127)).astype(np.uint8) * 255
solid = cv2.morphologyEx(bright, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
solid[:, :600] = cv2.morphologyEx(bright, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))[:, :600]
solid = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1)
wa = np.minimum(np.minimum(poly, solid), frame[..., 3])
Image.fromarray(np.dstack([frame[..., :3], wa]).clip(0, 255).astype(np.uint8), 'RGBA').save(OUT / 'TFC-Anniversary-canh.png', compress_level=3)

# ---- Tách từng lớp lông: gieo hạt dọc sống lông rồi watershed theo mép tối giữa các lông ----
# tên: (thứ tự trên/dưới, [các nét gieo hạt])
PX, PY = 612, 448
SEED = {
 'A': (7, [[(458,312),(425,390)], [(495,310),(465,385)], [(521,340),(490,382)]]),
 'B': (6, [[(570,242),(545,325),(518,378)]]),
 'Bx': (5, [[(638,242),(600,268),(578,308),(556,338)]]),
 'C': (13, [[(703,267),(640,330),(560,380),(526,408)], [(634,362),(575,388)]]),
 'Cx': (13.5, [[(628,394),(600,424),(545,424)]]),
 'D1': (4, [[(691,138),(708,180),(695,240),(655,285)], [(660,224),(647,272)]]),
 'D2': (4.5, [[(732,92),(755,130),(740,200),(690,262),(645,293)]]),
 'E': (3, [[(880,60),(825,140),(780,200)]]),
 'F': (8, [[(986,16),(930,110),(850,200),(760,290),(690,360),(640,402)], [(838,162),(790,220),(740,290)], [(764,216),(720,270),(700,330)], [(905,225),(860,258),(800,282)]]),
 'G': (7, [[(994,178),(950,245),(900,300),(862,322)], [(947,210),(918,248)]]),
 'H': (9, [[(915,268),(830,300),(778,332)], [(800,300),(800,325)]]),
 'I': (7.5, [[(1014,288),(950,330),(905,347)], [(940,301),(892,330)]]),
 'J': (16, [[(994,406),(930,372),(850,365),(750,382),(660,420),(620,448)], [(758,324),(690,365),(640,410)], [(858,416),(780,408)], [(880,345),(800,345)]]),
 'K1': (11, [[(903,414),(860,429),(835,430)]]),
 'K2': (12, [[(1017,518),(990,470),(930,440),(866,446)]]),
 'L': (15, [[(896,520),(870,470),(820,440),(760,424),(690,430),(640,450)], [(904,477),(878,465)], [(850,482),(795,458)]]),
 'M1': (6, [[(979,518),(955,490),(912,470)]]),
 'M2': (6.5, [[(990,610),(965,550),(920,500),(888,486)]]),
 'N': (14.5, [[(846,566),(815,530),(795,506)], [(805,540),(830,530)]]),
 'O': (14, [[(912,666),(890,590),(850,530),(812,492),(775,472)], [(915,600),(900,560)], [(870,580),(890,630)]]),
 'P': (10, [[(838,796),(862,700),(845,630),(820,562)], [(884,650),(876,700),(852,770)]]),
}
names = sorted(SEED, key=lambda n: SEED[n][0])                       # dưới -> trên
mk = np.zeros((H, W), np.int32)
inside = wa > 60
mk[cv2.dilate((wa > 8).astype(np.uint8), np.ones((5, 5), np.uint8)) == 0] = 99
for n in names:
    m = np.zeros((H, W), np.uint8)
    for line in SEED[n][1]: cv2.polylines(m, [np.array(line, np.int32)], False, 1, 9)
    mk[(m > 0) & inside] = names.index(n) + 1
img = np.clip(frame[..., :3] * (wa[..., None] / 255), 0, 255).astype(np.uint8)
ws = cv2.watershed(cv2.bilateralFilter(img, 9, 40, 5), mk.copy())
# Điểm biên và điểm rơi ngoài: gán theo lông gần nhất
keep = np.zeros((H, W), bool)                                          # bỏ dải mảnh dính nhầm sang lông bên cạnh
for i in range(1, len(names) + 1):
    m = cv2.morphologyEx((ws == i).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    nc, cc, st, _ = cv2.connectedComponentsWithStats(m)
    for q in range(1, nc):
        if st[q, 4] > 150: keep |= cc == q
bad = (~keep).astype(np.uint8)
_, lb = cv2.distanceTransformWithLabels(bad, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
lut = np.zeros(lb.max() + 1, np.int32); lut[lb[bad == 0]] = ws[bad == 0]
lab = lut[lb]
zmap = np.where(wa > 8, lab, 0)
layers = {}
for i, n in enumerate(names, 1):
    own = (lab == i) & (wa > 8)
    # Phần bị lông trên che: nới thêm + kéo cuống về tâm quạt, chỉ nằm dưới các lớp cao hơn nên lúc mở hết không lộ
    ext = cv2.dilate(own.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    ys, xs = np.nonzero(own); d = np.hypot(xs - PX, ys - PY); near = np.argsort(d)[:max(30, len(d) // 30)]
    c = np.array([xs[near].mean(), ys[near].mean()]); v = np.array([PX, PY]) - c; nv = np.array([-v[1], v[0]]) / (np.linalg.norm(v) + 1e-6)
    cv2.fillPoly(ext, [np.array([c + nv * 11, c - nv * 11, np.array([PX, PY]) - nv * 4, np.array([PX, PY]) + nv * 4], np.int32)], 1)
    ext = (ext > 0) & (zmap > i) & (wa > 200)
    _, lb2 = cv2.distanceTransformWithLabels((~own).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    idx = np.zeros(lb2.max() + 1, np.int64); idx[lb2[own]] = np.flatnonzero(own)
    fillc = cv2.GaussianBlur(frame[..., :3].reshape(-1, 3)[idx[lb2]], (0, 0), 1.5) * .62
    rgb = np.where(own[..., None], frame[..., :3], fillc)
    layers[n] = np.dstack([rgb, np.where(own, wa, np.where(ext, 255, 0))]).clip(0, 255).astype(np.uint8)
np.savez_compressed(OUT / 'TFC-Anniversary-lop-canh.npz', names=np.array(names), **layers)
