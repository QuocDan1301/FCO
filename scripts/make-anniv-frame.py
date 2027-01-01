"""Khung thẻ trống mùa kỷ niệm TFC (không ghi mốc năm), dựng từ ảnh khiên tfc.webp.
Xoá logo + sân bóng ở giữa, chừa chỗ cho chân dung, OVR, tên; ANNIVERSARY thu nhỏ dưới đường kẻ.
Chạy: python scripts/make-anniv-frame.py [chân_dung.png cờ.png]  (có 2 ảnh thì ghép thêm thẻ mẫu)"""
import sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'outputs'
CX, CY = 513, 706
src = Image.open(ROOT / 'tfc.webp').convert('RGBA')
A = np.array(src).astype(np.float32)
rgb, alpha = A[..., :3].copy(), A[..., 3]
orig = rgb.copy()
H, W = alpha.shape
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
r = np.hypot(xx - CX, yy - CY)
th = np.arctan2(yy - CY, xx - CX)

def soft_box(x0, y0, x1, y1, f=5):
    m = np.zeros((H, W), np.float32); m[y0:y1, x0:x1] = 1
    return cv2.GaussianBlur(m, (0, 0), f)[..., None]

def put(new, m):
    global rgb
    rgb = rgb * (1 - m) + new * m

# Vành sân bị logo đè: chép từ vành phía dưới bên phải (đối xứng), khung thành dưới: xoay vành
flip = lambda mx, my: cv2.remap(orig, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR)
put(flip(2 * CX - xx, 2 * CY - yy), soft_box(262, 574, 350, 648))
put(flip(xx, 2 * CY - yy), soft_box(676, 574, 766, 664))
# Cung trên và cung dưới còn nét sân bóng: xoay phần vành bên phải sang
orig_text, orig = orig, rgb.copy()  # lấy từ vành đã sạch logo
for mid, turn in ((90, -72), (-90, 72)):
    a = np.abs(np.angle(np.exp(1j * (th - np.deg2rad(mid)))))
    m = np.clip((np.deg2rad(36) - a) / .08, 0, 1) * np.clip((263 - r) / 6, 0, 1) * (r > 180)
    t = th + np.deg2rad(turn)
    put(flip(CX + r * np.cos(t), CY + r * np.sin(t)), m[..., None])

# Lòng sân: nền tối, quầng vàng, tia sáng mảnh
rng = np.random.default_rng(7)
ray = np.zeros((H, W), np.float32)
box = np.s_[CY - 245:CY + 246, CX - 245:CX + 246]  # chỉ tính trong lòng sân cho nhanh
rb, tb = r[box], th[box]
for a in np.linspace(-np.pi, np.pi, 72, endpoint=False):
    a += rng.uniform(-.02, .02)
    dist = np.abs(np.angle(np.exp(1j * (tb - a)))) * rb
    ray[box] += np.exp(-(dist / 1.1) ** 2) * rng.uniform(.15, .6) * np.clip((rb - rng.uniform(40, 120)) / 90, 0, 1)
halo = np.exp(-(r / 150) ** 2)
fill = np.array([15, 12, 10], np.float32) + halo[..., None] * np.array([92, 62, 22]) + ray[..., None] * np.array([120, 84, 30])
fill += rng.normal(0, 1.6, (H, W, 1))
put(fill, (1 - np.clip((r - 212) / 24, 0, 1))[..., None])

# ANNIVERSARY: giữ lại chữ, xoá chỗ cũ, đặt bản nhỏ dưới đường kẻ
word = orig_text[1036:1086, 350:812].copy()
mask = np.zeros((H, W), np.uint8)
mask[1036:1086, 350:812] = (word.max(2) > 62).astype(np.uint8) * 255
mask = cv2.dilate(mask, np.ones((7, 7), np.uint8))
cut = np.s_[1020:1100, 335:830]
rgb[cut] = cv2.inpaint(np.clip(rgb[cut], 0, 255).astype(np.uint8), mask[cut], 5, cv2.INPAINT_TELEA)
s = .6
small = cv2.resize(np.clip(word - 45, 0, 255) * 1.25, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
h, w = small.shape[:2]; x0, y0 = 591 - w // 2, 1112
put(np.array([14, 11, 9], np.float32), soft_box(x0 + 6, y0 + 4, x0 + w - 6, y0 + h - 4, 3) * .85)
rgb[y0:y0 + h, x0:x0 + w] = np.maximum(rgb[y0:y0 + h, x0:x0 + w], small)

# Chỗ OVR / vị trí / lương bên trái: làm tối vành sân cho dễ đọc (không chạm khung, nguyệt quế)
dark = np.exp(-(((xx - 222) / 78) ** 4 + ((yy - 590) / 150) ** 4)) * .84 * np.clip((xx - 134) / 22, 0, 1)
put(np.array([12, 10, 9], np.float32), dark[..., None])

frame = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha]).astype(np.uint8), 'RGBA')
frame.save(OUT / 'TFC-Anniversary-khung-trong.png', compress_level=3)

if len(sys.argv) > 2:
    F = 'C:/Windows/Fonts/bahnschrift.ttf'
    def font(n):
        f = ImageFont.truetype(F, n); f.set_variation_by_name('Bold'); return f
    card = Image.new('RGBA', frame.size)  # lớp cầu thủ + chữ, nằm trên khung (tĩnh hoặc động)
    p = Image.open(sys.argv[1]).convert('RGBA'); p = p.crop(p.getbbox())
    PH = 700  # chiều cao chân dung trên khung 1024×1536
    k = PH / p.height; p = p.resize((round(p.width * k), PH), Image.LANCZOS)
    pa = np.array(p); pa[..., 3] = (pa[..., 3] * np.clip((PH - np.arange(PH)) / 80, 0, 1)[:, None]).astype(np.uint8)
    p = Image.fromarray(pa)
    pos = (566 - p.width // 2, 1040 - PH)
    sh = Image.new('RGBA', card.size); sh.paste((0, 0, 0, 200), pos, p.getchannel('A'))
    card.alpha_composite(sh.filter(ImageFilter.GaussianBlur(16))); card.alpha_composite(p, pos)
    txt = Image.new('RGBA', card.size)
    dr = ImageDraw.Draw(txt); gold = '#ffe2a0'
    dr.text((214, 522), '138', font=font(88), fill=gold, anchor='mm')
    dr.text((214, 594), 'ST', font=font(54), fill=gold, anchor='mm')
    hexa = [(214 + 42 * np.sin(np.pi / 3 * i), 672 - 42 * np.cos(np.pi / 3 * i)) for i in range(7)]
    dr.line(hexa, fill=gold, width=4, joint='curve'); dr.text((214, 673), '38', font=font(38), fill=gold, anchor='mm')
    dr.text((591, 1064), 'C. Ronaldo', font=font(80), fill='#fff3d2', anchor='mm')
    # Bóng tối ôm chữ để không bị chói khi khung động bừng sáng
    ta = txt.getchannel('A'); dk = Image.new('RGBA', card.size); dk.paste((20, 11, 2, 255), (0, 0), ta.filter(ImageFilter.MaxFilter(7)))
    for rad, n in ((4, 2), (12, 2)):
        b = dk.filter(ImageFilter.GaussianBlur(rad))
        for _ in range(n): card.alpha_composite(b)
    card.alpha_composite(txt)
    fl = Image.open(sys.argv[2]).convert('RGBA').resize((92, 62), Image.LANCZOS)
    lg = Image.open(ROOT / 'public/assets/tfc-vip-logo.webp').convert('RGBA'); lg.thumbnail((96, 84), Image.LANCZOS)
    sh = Image.new('RGBA', card.size); sh.paste((38, 22, 6, 255), (528, 1290 - lg.height // 2), lg.getchannel('A'))
    sh = sh.filter(ImageFilter.GaussianBlur(5))
    for _ in range(3): card.alpha_composite(sh)
    card.alpha_composite(fl, (404, 1259)); card.alpha_composite(lg, (528, 1290 - lg.height // 2))
    card.save(OUT / 'TFC-Anniversary-lop-cau-thu.png', compress_level=3)
    card = Image.alpha_composite(frame, card)
    card.save(OUT / 'TFC-Anniversary-the-mau.png', compress_level=3)
    sheet = Image.new('RGB', (1560, 1000), '#17202c'); x = 20
    for im, hh in ((frame, 960), (card, 960), (card, 260), (card, 130)):
        t = im.resize((round(hh * W / H), hh), Image.LANCZOS); y = 20
        if hh == 130: x, y = 1340, 320
        sheet.paste(t, (x, y), t); x += t.width + 20
    sheet.save(sys.argv[3])
