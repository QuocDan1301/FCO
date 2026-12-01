"""Khung thẻ ICON THE MOMENT PRIME (mùa IP, tier 'prime') ĐỘNG (người dùng 2026-12-01: "Thêm ảnh động cho mùa IP tại khungtheIP.mp4").

Cùng cách với thẻ ITM (scripts/make-itm-card-anim.py). Nguồn public/assets/update/khungtheIP.mp4: bản quay thẻ IP không có chân dung
(Nguyễn Quang Hải 124 CAM) trên nền tối, 1080×1388, 60 hình/giây, 270 khung (thật ra 30 hình/giây, mỗi hình lặp 2 lần); biểu tượng ∞ và
đôi cánh chuyển động, video KHÔNG khép vòng (khung cuối còn khác khung đầu) nên ~1 giây cuối hoà dần vào đầu.
Phép nắn A: ORB rồi ECC (theo cạnh) với ảnh thẻ tĩnh prime-quang-hai-v2-card.webp (288×314), bỏ vùng người / ô OVR / hàng tên.

Ra hai lớp, game xếp chồng (PlayerCard, src/itm-anim.css):
  1. public/assets/ip-frame-anim.webp — khung động DÙNG CHUNG mọi thẻ IP, 288×314, alpha theo độ sáng (nền video tối), lõi thẻ đục.
  2. public/assets/ip-over/<id>.webp — phần RIÊNG từng thẻ cắt từ ảnh thẻ tĩnh: ô OVR đã xoá + vị trí, ô lục giác lương, ô cấp, hàng nhãn +
     tên (đã xoá), hàng cờ · FC · huy hiệu và người (alpha ảnh chân dung playersAction ở ô portrait-frames.json prime [0.47, 0.289, 0.229]).
Chạy: python -I scripts/make-ip-card-anim.py <kho chân dung playersAction (p<spid>.png)>
"""
import json, os, re, sys
import numpy as np, cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORTRAITS = sys.argv[1]
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khungtheIP.mp4')
W, H = 288, 314
A = np.float32([[2.4156973e-01, -2.5992154e-03, 1.1807843e+01], [2.2048359e-03, 2.3167342e-01, -6.9707909e+00]])
STEP, XFADE = 4, 14          # 60 → 15 hình/giây; hoà 14 khung (~0,9 s) cuối vào đầu
REF = 'prime-quang-hai-v2-card.webp'
sys.path.insert(0, ROOT)
src_ts = open(os.path.join(ROOT, 'src', 'primePlayers.ts'), encoding='utf-8').read()
CARDS = [{'id': int(m.group(1)), 'cardFace': m.group(2)} for m in re.finditer(r"\{ id: (\d+),[^\n]*?tier: 'prime'[^\n]*?cardFace: asset\('([^']+)'\)", src_ts)]
SPID = json.load(open(os.path.join(ROOT, 'src', 'portraits.json'), encoding='utf-8'))['cards']
FRAME = json.load(open(os.path.join(ROOT, 'src', 'portrait-frames.json'), encoding='utf-8'))['tiers']['prime']


def card_of(face):
    return np.array(Image.open(os.path.join(ROOT, 'public', face.lstrip('/'))).convert('RGBA'))


cap = cv2.VideoCapture(SRC); raw = []; i = 0
while True:
    ok, f = cap.read()
    if not ok: break
    if i % STEP == 0: raw.append(cv2.cvtColor(cv2.warpAffine(f, A, (W, H), flags=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32))
    i += 1
ref = card_of('/assets/' + REF); refa = ref[..., 3].astype(np.float32) / 255
ok = (refa > .99) & (np.abs(raw[0] - ref[..., :3]).max(2) < 18) & (raw[0].min(2) > 120)
gain = np.array([np.median(ref[..., c][ok] / np.maximum(raw[0][..., c][ok], 1)) for c in range(3)])
core = cv2.erode((refa > .9).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
frames = []
for v in raw:
    key = np.clip((v.max(2) - 30) / 34, 0, 1); key = key * key * (3 - 2 * key)
    frames.append(np.dstack([np.clip(v * gain, 0, 255), np.maximum(core, key) * 255]))
# Video không khép vòng: X khung cuối hoà dần sang X khung đầu, rồi bỏ X khung đầu → khung cuối nối liền khung đầu mới.
n = len(frames)
for j in range(XFADE):
    a = (j + 1) / (XFADE + 1); frames[n - XFADE + j] = frames[n - XFADE + j] * (1 - a) + frames[j] * a
frames = frames[XFADE:]
ims = [Image.fromarray(f.astype(np.uint8), 'RGBA') for f in frames]
out = os.path.join(ROOT, 'public', 'assets', 'ip-frame-anim.webp')
ims[0].save(out, save_all=True, append_images=ims[1:], duration=round(1000 * STEP / 60), loop=0, quality=82, method=6, minimize_size=True)
print(len(ims), 'khung,', round(os.path.getsize(out) / 1e6, 2), 'MB, gain', gain.round(3))


def soft_rect(x0, y0, x1, y1, f=2.0):
    m = np.zeros((H, W), np.float32); m[y0:y1, x0:x1] = 1
    return cv2.GaussianBlur(m, (0, 0), f)


base = soft_rect(52, 62, 114, 126)                                   # ô OVR đã xoá + chữ vị trí
hexm = np.zeros((H, W), np.float32); cv2.circle(hexm, (85, 141), 16, 1.0, -1, cv2.LINE_AA)
base = np.maximum(base, cv2.GaussianBlur(hexm, (0, 0), 1.5))         # ô lục giác lương
base = np.maximum(base, soft_rect(58, 192, 110, 224))                # ô cấp thẻ
base = np.maximum(base, soft_rect(58, 226, 230, 255, 3.0))           # hàng nhãn mùa + tên
base = np.maximum(base, soft_rect(96, 253, 190, 278, 3.0))           # hàng cờ · FC · huy hiệu
os.makedirs(os.path.join(ROOT, 'public', 'assets', 'ip-over'), exist_ok=True)
PS, PX, PY = round(FRAME[0] * H), round(FRAME[1] * W), round(FRAME[2] * H)
total = 0
for c in CARDS:
    card = card_of(c['cardFace']).astype(np.float32)
    cut = np.asarray(Image.open(os.path.join(PORTRAITS, f"p{SPID[str(c['id'])]}.png")).convert('RGBA').resize((PS, PS), Image.Resampling.LANCZOS))[..., 3].astype(np.float32) / 255
    pa = np.zeros((H, W), np.float32); h, w = min(PS, H - PY), min(PS, W - PX); pa[PY:PY + h, PX:PX + w] = cut[:h, :w]
    pa = cv2.GaussianBlur(cv2.dilate(pa, np.ones((3, 3), np.uint8)), (0, 0), 1.0)
    m = np.maximum(base, pa) * (card[..., 3] / 255)
    o = os.path.join(ROOT, 'public', 'assets', 'ip-over', f"{c['id']}.webp")
    Image.fromarray(np.dstack([card[..., :3], m * 255]).astype(np.uint8), 'RGBA').save(o, quality=90, method=6)
    total += os.path.getsize(o)
print(len(CARDS), 'lớp riêng,', round(total / 1e6, 2), 'MB')
