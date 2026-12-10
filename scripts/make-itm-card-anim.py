"""Khung thẻ ICON TM ĐỘNG (người dùng 2026-11-30: "Thay khung thẻ ITM tĩnh hiện tại bằng khungtheITM.mp4").

Nguồn public/assets/update/khungtheITM.mp4: bản quay thẻ ITM không có chân dung (P. Čech 122 GK) trên nền tối, 1080×1266, 60 hình/giây,
424 khung; các mảnh vàng xoay nhẹ, chu kỳ ≈ 302 khung (5 s). Khung video trùng khung ảnh thẻ trong game (270×294) sau phép đồng dạng A
(ORB với thẻ Maradona: tỉ lệ 0,2449, dời −3,6 / −13,75).

Ra hai lớp, game xếp chồng lên nhau (PlayerCard, src/itm-anim.css):
  1. public/assets/itm-frame-anim.webp — khung động DÙNG CHUNG mọi thẻ ITM: 76 khung (15 hình/giây), 270×294, có alpha (tách nền tối theo
     độ sáng; lõi thẻ luôn đục), 6 khung cuối hoà về khung đầu. Chữ của thẻ Čech (122, GK, 27, ô cấp 1, huy hiệu + tên, cờ) KHÔNG xoá:
     lớp 2 của từng thẻ che đúng các chỗ đó.
  2. public/assets/itm-over/<id>.webp — phần RIÊNG từng thẻ cắt từ ảnh thẻ tĩnh hiện có, nền trong suốt: ô OVR đã xoá + chữ vị trí, ô lục
     giác lương, ô cấp, hàng nhãn mùa + tên, hàng cờ · FC · huy hiệu (ô chữ nhật mép mềm) và người trên thẻ (alpha của ảnh chân dung
     playersAction đặt đúng ô portrait-frames.json eternal [0.5, 0.293, 0.184]).
Danh sách thẻ: scripts/data/itm-cards.json (id, spid chân dung, cardFace). Chạy: python -I scripts/make-itm-card-anim.py <kho chân dung playersAction>
Thẻ ITM ghép từ ảnh người dùng gửi (4834 L. Messi, 4835 Cristiano Ronaldo, 2026-12-09) KHÔNG có trong itm-cards.json: lớp riêng của chúng
do scripts/add-itm-cards.py dựng (cùng mặt nạ ô), chạy lại script này không đụng tới.
"""
import json, os, re, sys
import numpy as np, cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORTRAITS = sys.argv[1]
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khungtheITM.mp4')
W, H = 270, 294
A = np.float32([[0.24490, -0.00002, -3.60], [0.00002, 0.24490, -13.75]])
LOOP, STEP, XFADE = 302, 4, 6
CARDS = json.load(open(os.path.join(ROOT, 'scripts', 'data', 'itm-cards.json'), encoding='utf-8'))


def card_of(c):
    return np.array(Image.open(os.path.join(ROOT, 'public', re.sub(r'^/FCO', '', c['cardFace']).lstrip('/'))).convert('RGBA'))


cap = cv2.VideoCapture(SRC); raw = []; i = 0
while i < LOOP:
    ok, f = cap.read()
    if not ok: break
    if i % STEP == 0: raw.append(cv2.cvtColor(cv2.warpAffine(f, A, (W, H), flags=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32))
    i += 1
ref = card_of(next(c for c in CARDS if c['id'] == 49)); refa = ref[..., 3].astype(np.float32) / 255
ok = (refa > .99) & (np.abs(raw[0] - ref[..., :3]).max(2) < 18) & (raw[0].min(2) > 120)
gain = np.array([np.median(ref[..., c][ok] / np.maximum(raw[0][..., c][ok], 1)) for c in range(3)])
core = cv2.erode((refa > .9).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
frames = []
for v in raw:
    key = np.clip((v.max(2) - 30) / 34, 0, 1); key = key * key * (3 - 2 * key)
    frames.append(np.dstack([np.clip(v * gain, 0, 255), np.maximum(core, key) * 255]))
for j in range(XFADE):
    k = len(frames) - XFADE + j; a = (j + 1) / (XFADE + 1)
    frames[k] = frames[k] * (1 - a) + frames[0] * a
ims = [Image.fromarray(f.astype(np.uint8), 'RGBA') for f in frames]
out = os.path.join(ROOT, 'public', 'assets', 'itm-frame-anim.webp')
ims[0].save(out, save_all=True, append_images=ims[1:], duration=round(1000 * STEP / 60), loop=0, quality=82, method=6, minimize_size=True)
print(len(ims), 'khung,', round(os.path.getsize(out) / 1e6, 2), 'MB, gain', gain.round(3))


def soft_rect(x0, y0, x1, y1, f=2.0):
    m = np.zeros((H, W), np.float32); m[y0:y1, x0:x1] = 1
    return cv2.GaussianBlur(m, (0, 0), f)


base = soft_rect(53, 48, 105, 104)                                   # ô OVR đã xoá + chữ vị trí
hexm = np.zeros((H, W), np.float32); cv2.circle(hexm, (80, 121), 17, 1.0, -1, cv2.LINE_AA)
base = np.maximum(base, cv2.GaussianBlur(hexm, (0, 0), 1.5))         # ô lục giác lương
base = np.maximum(base, soft_rect(53, 171, 105, 203))                # ô cấp thẻ
base = np.maximum(base, soft_rect(62, 205, 210, 238, 3.0))           # hàng nhãn mùa + tên
base = np.maximum(base, soft_rect(90, 237, 184, 263, 3.0))           # hàng cờ · FC · huy hiệu
os.makedirs(os.path.join(ROOT, 'public', 'assets', 'itm-over'), exist_ok=True)
PX, PY, PS = round(.293 * W), round(.184 * H), 147
total = 0
for c in CARDS:
    card = card_of(c).astype(np.float32)
    cut = np.asarray(Image.open(os.path.join(PORTRAITS, f"p{c['spid']}.png")).convert('RGBA').resize((PS, PS), Image.Resampling.LANCZOS))[..., 3].astype(np.float32) / 255
    pa = np.zeros((H, W), np.float32); pa[PY:PY + PS, PX:PX + PS] = cut[:H - PY, :W - PX]
    pa = cv2.GaussianBlur(cv2.dilate(pa, np.ones((3, 3), np.uint8)), (0, 0), 1.0)
    m = np.maximum(base, pa) * (card[..., 3] / 255)
    o = os.path.join(ROOT, 'public', 'assets', 'itm-over', f"{c['id']}.webp")
    Image.fromarray(np.dstack([card[..., :3], m * 255]).astype(np.uint8), 'RGBA').save(o, quality=90, method=6)
    total += os.path.getsize(o)
print(len(CARDS), 'lớp riêng,', round(total / 1e6, 2), 'MB')
