"""Thẻ ETERNAL LEGENDS (mùa EL, tier 'el') ĐỘNG (người dùng 2026-12-01: "thay ảnh thẻ cầu thủ mùa EL bằng khungtheEL.mp4").

Cùng cách với thẻ ITM / IP (scripts/make-itm-card-anim.py, make-ip-card-anim.py). Nguồn public/assets/update/khungtheEL.mp4: bản quay thẻ EL
không có chân dung (Van Basten 136, chữ Trung) trên nền XÁM SÁNG (241,242,234), 256×276, 30 hình/giây, 300 khung; khung 150 ≈ khung 0 nên
lấy đúng một vòng 150 khung (5 s). Nền sáng nên tách theo khoảng cách màu tới màu nền (không theo độ sáng như IP / ITM).
Phép nắn A: ORB rồi ECC (theo cạnh) với ảnh thẻ tĩnh el-4087-card.webp (273×293), bỏ vùng người / ô OVR / hàng tên.

Ra hai lớp, game xếp chồng (PlayerCard, src/itm-anim.css):
  1. public/assets/el-frame-anim.webp — khung động DÙNG CHUNG mọi thẻ EL, 273×293, alpha theo khoảng cách màu tới nền, lõi thẻ đục.
  2. public/assets/el-over/<id>.webp — phần RIÊNG từng thẻ cắt từ ảnh thẻ tĩnh: ô OVR đã xoá + vị trí, ô lục giác lương, ô cấp, hàng nhãn +
     tên (đã xoá, game vẽ lại), hàng cờ · CLB · huy hiệu và người (alpha chân dung playersAction ở ô portrait-frames.json el [0.51, 0.286, 0.199]).
Chạy: python -I scripts/make-el-card-anim.py <kho chân dung playersAction (p<spid>.png)>
"""
import json, os, re, sys
import numpy as np, cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORTRAITS = sys.argv[1]
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khungtheEL.mp4')
W, H = 273, 293
A = np.float32([[1.094080, -0.003700, -4.755280], [0.031390, 1.104120, -11.29136]])
STEP, LOOP, XFADE = 2, 150, 2   # lấy 1/2 khung (75 khung một vòng); hoà 2 khung cuối cho liền
# Video 30 hình/giây → đúng tốc độ gốc là 67 ms/khung. Bản đầu ghi nhầm 33 ms (chia 60 như video IP) nên chạy nhanh gấp đôi;
# người dùng 2026-12-01 "tốc độ ảnh động chậm lại 1 tí" → 50 ms/khung (chậm 1,5 lần so với bản đầu, vòng 3,75 s).
FRAME_MS = 50
REF = 'el-4087-card.webp'
BG = np.float32([241, 242, 234])   # màu nền video (RGB)
sys.path.insert(0, ROOT)
src_ts = open(os.path.join(ROOT, 'src', 'elPlayers.ts'), encoding='utf-8').read()
CARDS = [{'id': int(m.group(1)), 'cardFace': m.group(2)} for m in re.finditer(r'\{ id: (\d+),[^\n]*?tier: "el"[^\n]*?cardFace: asset\("([^"]+)"\)', src_ts)]
SPID = json.load(open(os.path.join(ROOT, 'src', 'portraits.json'), encoding='utf-8'))['cards']
FRAME = json.load(open(os.path.join(ROOT, 'src', 'portrait-frames.json'), encoding='utf-8'))['tiers']['el']


def card_of(face):
    return np.array(Image.open(os.path.join(ROOT, 'public', face.lstrip('/'))).convert('RGBA'))


cap = cv2.VideoCapture(SRC); raw = []; i = 0
while i < LOOP:
    ok, f = cap.read()
    if not ok: break
    if i % STEP == 0: raw.append(cv2.cvtColor(cv2.warpAffine(f, A, (W, H), flags=cv2.INTER_LINEAR, borderValue=(234, 242, 241)), cv2.COLOR_BGR2RGB).astype(np.float32))
    i += 1
ref = card_of('/assets/' + REF); refa = ref[..., 3].astype(np.float32) / 255
ok = (refa > .99) & (np.abs(raw[0] - ref[..., :3]).max(2) < 18) & (raw[0].min(2) > 120)
gain = np.array([np.median(ref[..., c][ok] / np.maximum(raw[0][..., c][ok], 1)) for c in range(3)])
core = cv2.erode((refa > .9).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
frames = []
for v in raw:
    key = np.clip((np.linalg.norm(v - BG, axis=2) - 7) / 16, 0, 1); key = key * key * (3 - 2 * key)
    frames.append(np.dstack([np.clip(v * gain, 0, 255), np.maximum(core, key) * 255]))
# Vòng 150 khung gần khép (khung 150 ≈ khung 0): hoà nhẹ XFADE khung cuối về khung đầu.
n = len(frames)
for j in range(XFADE):
    a = (j + 1) / (XFADE + 1); frames[n - XFADE + j] = frames[n - XFADE + j] * (1 - a) + frames[0] * a
ims = [Image.fromarray(f.astype(np.uint8), 'RGBA') for f in frames]
out = os.path.join(ROOT, 'public', 'assets', 'el-frame-anim.webp')
ims[0].save(out, save_all=True, append_images=ims[1:], duration=FRAME_MS, loop=0, quality=82, method=6, minimize_size=True)
print(len(ims), 'khung,', round(os.path.getsize(out) / 1e6, 2), 'MB, gain', gain.round(3))


def soft_rect(x0, y0, x1, y1, f=2.0):
    m = np.zeros((H, W), np.float32); m[y0:y1, x0:x1] = 1
    return cv2.GaussianBlur(m, (0, 0), f)


base = soft_rect(48, 46, 112, 104)                                   # ô OVR đã xoá + chữ vị trí
hexm = np.zeros((H, W), np.float32); cv2.circle(hexm, (80, 124), 16, 1.0, -1, cv2.LINE_AA)
base = np.maximum(base, cv2.GaussianBlur(hexm, (0, 0), 1.5))         # ô lục giác lương
base = np.maximum(base, soft_rect(53, 172, 106, 206))                # ô cấp thẻ
base = np.maximum(base, soft_rect(56, 210, 222, 240, 3.0))           # hàng nhãn mùa + tên (đã xoá, game vẽ lại)
base = np.maximum(base, soft_rect(88, 237, 184, 266, 3.0))           # hàng cờ · CLB · huy hiệu
os.makedirs(os.path.join(ROOT, 'public', 'assets', 'el-over'), exist_ok=True)
PS, PX, PY = round(FRAME[0] * H), round(FRAME[1] * W), round(FRAME[2] * H)
vids = [np.clip(v * gain, 0, 255) for v in raw]
ZONE = json.load(open(os.path.join(ROOT, 'src', 'portrait-zones.json'), encoding='utf-8'))['tiers']['el']
person_zone = np.zeros((H, W), np.float32); person_zone[int(.12 * H):int(ZONE['cut'] * H), int(.2 * W):int(.92 * W)] = 1
person_zone = cv2.GaussianBlur(person_zone, (0, 0), 2.0)
total = 0
for c in CARDS:
    card = card_of(c['cardFace']).astype(np.float32)
    src = os.path.join(PORTRAITS, f"p{SPID[str(c['id'])]}.png")
    if not os.path.exists(src): src = os.path.join(ROOT, 'public', 'assets', 'portraits', f"{SPID[str(c['id'])]}.webp")   # kho thiếu (Mascherano 4461): ảnh 112 px trong game
    cut = np.asarray(Image.open(src).convert('RGBA').resize((PS, PS), Image.Resampling.LANCZOS))[..., 3].astype(np.float32) / 255
    pa = np.zeros((H, W), np.float32); h, w = min(PS, H - PY), min(PS, W - PX); pa[PY:PY + h, PX:PX + w] = cut[:h, :w]
    pa = cv2.GaussianBlur(cv2.dilate(pa, np.ones((3, 3), np.uint8)), (0, 0), 1.0)
    # Ảnh người trên nhiều thẻ EL không đúng hình chân dung playersAction (ảnh chữ nhật, ảnh chụp riêng: Ronaldo, Messi…) → thêm vùng ảnh thẻ
    # KHÁC MỌI khung video (video không có người; phần khung chuyển động thì khớp ít nhất một khung) trong vùng người của mùa.
    d = np.full((H, W), 1e9, np.float32)
    for v in vids: d = np.minimum(d, np.linalg.norm(card[..., :3] - v, axis=2))
    pm = np.clip((d - 22) / 20, 0, 1) * person_zone
    pm = cv2.morphologyEx((pm > .5).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(np.float32) * pm
    pm = cv2.GaussianBlur(cv2.dilate(pm, np.ones((3, 3), np.uint8)), (0, 0), 1.0)
    pa = np.maximum(pa, pm)
    m = np.maximum(base, pa) * (card[..., 3] / 255)
    o = os.path.join(ROOT, 'public', 'assets', 'el-over', f"{c['id']}.webp")
    Image.fromarray(np.dstack([card[..., :3], m * 255]).astype(np.uint8), 'RGBA').save(o, quality=90, method=6)
    total += os.path.getsize(o)
print(len(CARDS), 'lớp riêng,', round(total / 1e6, 2), 'MB')
