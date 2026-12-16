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
2026-12-15 người dùng: "Thay đổi khung trống mùa ITM sang khung này" → nguồn đổi sang khungtheITM-clean.mp4 (cùng bản quay, đã xoá OVR 122,
lương 27 và tên P. Čech), ra itm-frame-anim-v2.webp. Chỉ dựng lại khung: thêm --frame-only (không cần kho chân dung).
Danh sách thẻ: scripts/data/itm-cards.json (id, spid chân dung, cardFace). Chạy: python -I scripts/make-itm-card-anim.py <kho chân dung playersAction>
Thẻ ITM ghép từ ảnh người dùng gửi (4834 L. Messi, 4835 Cristiano Ronaldo, 2026-12-09) KHÔNG có trong itm-cards.json: lớp riêng của chúng
do scripts/add-itm-cards.py dựng (cùng mặt nạ ô), chạy lại script này không đụng tới.
"""
import json, os, re, sys
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from itm_masks import POS_BOX, FLAG_BOX, LABEL_BOX, glyphs, own_mask, compose  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORTRAITS = next((a for a in sys.argv[1:] if not a.startswith('--')), None)
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khungtheITM-clean.mp4')
FRAME_ONLY = '--frame-only' in sys.argv  # chỉ dựng lại khung động, giữ nguyên itm-over/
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

# Bản sạch vẫn còn chữ GK và hàng cờ Séc · FC · huy hiệu của thẻ Čech (cố định mọi khung): tìm trên ảnh trung vị theo thời gian (mảnh vàng
# chuyển động nên trung vị là nền + chữ) rồi xoá ở TỪNG khung bằng inpaint — khung động không còn chữ nào của Čech, lớp riêng chỉ cần nét chữ.


med = np.median(np.stack([f[..., :3] for f in frames]), 0).clip(0, 255).astype(np.uint8)
cech = cv2.dilate(glyphs(med, POS_BOX) | glyphs(med, FLAG_BOX), np.ones((5, 5), np.uint8))
# Ô nhãn mùa của Čech: xoá trọn hình chữ nhật bao (thẻ khác có ô nhãn lệch chỗ, vd. Pelé lệch phải, sẽ lộ ô cũ).
n, _, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(glyphs(med, LABEL_BOX, 20), np.ones((5, 5), np.uint8)))
for x, y, w, h, area in st[1:]:
    if area > 30: cech[max(LABEL_BOX[1], y - 2):y + h + 2, max(0, x - 2):x + w + 2] = 1
for f in frames:
    f[..., :3] = cv2.inpaint(f[..., :3].clip(0, 255).astype(np.uint8), cech, 4, cv2.INPAINT_TELEA)
for j in range(XFADE):
    k = len(frames) - XFADE + j; a = (j + 1) / (XFADE + 1)
    frames[k] = frames[k] * (1 - a) + frames[0] * a
ims = [Image.fromarray(f.astype(np.uint8), 'RGBA') for f in frames]
out = os.path.join(ROOT, 'public', 'assets', 'itm-frame-anim-v2.webp')
if '--faces-only' not in sys.argv: ims[0].save(out, save_all=True, append_images=ims[1:], duration=round(1000 * STEP / 60), loop=0, quality=82, method=6, minimize_size=True)
if '--faces-only' not in sys.argv: print(len(ims), 'khung,', round(os.path.getsize(out) / 1e6, 2), 'MB, gain', gain.round(3))
if FRAME_ONLY: sys.exit(0)


# Lớp riêng + ảnh thẻ tĩnh (2026-12-15, người dùng: "Còn thẻ vẫn dùng khung cũ"): chỉ lấy từ ảnh thẻ cũ đúng NÉT của phần riêng — chữ vị trí,
# lục giác lương (viền + số, tô kín trong viền), ô cấp tối, ô nhãn mùa, cờ · FC · huy hiệu — cùng người; còn lại là khung mới. Ảnh thẻ tĩnh
# mới = khung động khung 0 + lớp riêng (public/assets/itm-faces/<id>.webp, game.ts trỏ sang); khung trống mùa (portraits/blank/eternal-v2.webp,
# đổi miniface) = khung 0 trong đúng vùng alpha của khung trống cũ.
if not PORTRAITS: sys.exit('cần kho chân dung playersAction (hoặc --frame-only)')
f0 = frames[0].copy()


for d in ('itm-over-v2', 'itm-faces'): os.makedirs(os.path.join(ROOT, 'public', 'assets', d), exist_ok=True)
PX, PY, PS = round(.293 * W), round(.184 * H), 147
total = 0
for c in CARDS:
    card = card_of(c).astype(np.float32)
    cut = np.asarray(Image.open(os.path.join(PORTRAITS, f"p{c['spid']}.png")).convert('RGBA').resize((PS, PS), Image.Resampling.LANCZOS))[..., 3].astype(np.float32) / 255
    pa = np.zeros((H, W), np.float32); pa[PY:PY + PS, PX:PX + PS] = cut[:H - PY, :W - PX]
    pa = cv2.GaussianBlur(cv2.dilate(pa, np.ones((3, 3), np.uint8)), (0, 0), 1.0)
    ca = card[..., 3] / 255
    face, ov = compose(f0, card[..., :3], own_mask(card[..., :3].astype(np.uint8)) * ca, pa * ca)
    o = os.path.join(ROOT, 'public', 'assets', 'itm-over-v2', f"{c['id']}.webp")
    Image.fromarray(ov.astype(np.uint8), 'RGBA').save(o, quality=90, method=6)
    Image.fromarray(face.astype(np.uint8), 'RGBA').save(os.path.join(ROOT, 'public', 'assets', 'itm-faces', f"{c['id']}.webp"), quality=90, method=6)
    total += os.path.getsize(o)
print(len(CARDS), 'lớp riêng,', round(total / 1e6, 2), 'MB')
bl = np.array(Image.open(os.path.join(ROOT, 'public', 'assets', 'portraits', 'blank', 'eternal.webp')).convert('RGBA'))
Image.fromarray(np.dstack([f0[..., :3].clip(0, 255).astype(np.uint8), bl[..., 3]]), 'RGBA').save(os.path.join(ROOT, 'public', 'assets', 'portraits', 'blank', 'eternal-v2.webp'), quality=90, method=6)
