"""Mùa DCB: số lương in lệch lên ~6 px so với ô lục giác (người dùng 2027-01-02 "lỗi khung lương ở nhiều thẻ").
Xoá số cũ bằng khung trống scripts/data/dcb-frame.png rồi vẽ lại đúng tâm ô, lưu tên mới -card-v2.webp (ảnh đã phát hành phải đổi tên).
Cách chạy: python -X utf8 scripts/fix-dcb-wage.py   (chạy một lần; cần ảnh dcb-<id>-card.webp cũ trong public/assets)"""
import csv
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'public/assets'
FRAME = Image.open(ROOT / 'scripts/data/dcb-frame.png').convert('RGBA')
CX, CY = 97.7, 179.5                    # tâm ô lục giác, đo trên khung trống
BOX = (84, 163, 113, 188)               # vùng chứa số cũ (kể cả bóng chữ)
FONT = ImageFont.truetype(r'C:\Windows\Fonts\bahnschrift.ttf', 18); FONT.set_variation_by_name('Bold')
old = {}
for i, row in enumerate(csv.DictReader((ROOT / 'scripts/data/dcb.csv').open(encoding='utf-8'), delimiter='|')):
    pid = 4387 + i; src = ASSETS / f'dcb-{pid}-card.webp'
    im = Image.open(src).convert('RGBA'); assert im.size == FRAME.size
    # viền quanh vùng số phải đúng là nền khung (không có chân dung chồng vào) thì mới thay được
    a, f = (np.asarray(x.convert('RGB')).astype(int) for x in (im, FRAME)); x0, y0, x1, y1 = BOX
    ring = np.concatenate([np.abs(a - f)[y0:y1, x1:x1 + 2].ravel(), np.abs(a - f)[y1:y1 + 3, x0:x1].ravel()])
    if ring.mean() > 14: old[pid] = round(float(ring.mean()), 1)
    im.paste(FRAME.crop(BOX), BOX[:2])
    d = ImageDraw.Draw(im); b = d.textbbox((0, 0), row['wage'], font=FONT)
    x, y = CX - (b[0] + b[2]) / 2, CY - (b[1] + b[3]) / 2
    d.text((x + 1, y + 1), row['wage'], font=FONT, fill=(0, 0, 0, 170)); d.text((x, y), row['wage'], font=FONT, fill=(255, 255, 255, 255))
    im.save(ASSETS / f'dcb-{pid}-card-v2.webp', quality=95, method=6)
print('thẻ có chân dung chồng vào ô lương (cần xem tay):', old)
