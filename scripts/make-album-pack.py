"""Vỏ pack Sổ sưu tầm (mặt trước, mặt sau, bản đồ nếp nhăn) cho cảnh mở pack 3D src/AlbumPackScene.tsx.
Chạy ở thư mục dự án: python scripts/make-album-pack.py"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

A = 'public/collection-3d/assets/'
W, H = 1024, 1528            # cùng tỉ lệ PACK_W : PACK_H trong AlbumPackScene.tsx
GOLD, CREAM = (244, 206, 112), (255, 244, 214)
# Màu vỏ: (trên, dưới, quầng sau logo). Tên phải khớp PACK_WRAPS trong src/album-pack-geometry.ts.
WRAPS = {
    'emerald': ((14, 118, 82), (4, 62, 74), (70, 190, 110)),
    'sapphire': ((22, 92, 196), (34, 30, 128), (60, 160, 235)),
    'ruby': ((190, 24, 48), (104, 8, 58), (245, 96, 60)),
    'violet': ((126, 42, 190), (52, 20, 124), (215, 90, 220)),
    'sunset': ((226, 104, 22), (166, 26, 62), (255, 190, 60)),
    'onyx': ((44, 48, 58), (14, 16, 24), (150, 122, 70)),
}
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def font(size, weight=700):
    f = ImageFont.truetype('C:/Windows/Fonts/bahnschrift.ttf', size)
    f.set_variation_by_axes([weight, 100])
    return f

def base(cy, wrap):
    """Giấy bạc hai màu chuyển từ trên xuống: tia sáng toả từ sau logo + ô kim cương."""
    top, low, halo = (np.array(c, np.float32) for c in wrap)
    dx, dy = xx - W / 2, yy - cy
    r, a = np.hypot(dx, dy), np.arctan2(dy, dx)
    rays = np.clip((.5 * np.sin(a * 28)) * 6 + .5, 0, 1) * np.clip(1 - r / 1150, 0, 1)
    glow = np.exp(-(r / 420) ** 2)
    facet = np.abs(((xx * .9 + yy) / 74) % 2 - 1) + np.abs(((xx * .9 - yy) / 74) % 2 - 1)
    line = np.clip(1 - np.abs(facet - 1) * 14, 0, 1) * .1
    t = np.clip((yy / H - .25) / .6, 0, 1)[..., None]
    c = (top * (1 - t) + low * t) * (.82 + .3 * rays[..., None])
    c += (glow * .5)[..., None] * halo + (line * 90)[..., None] * [1, .95, .7]
    return Image.fromarray(np.clip(c, 0, 255).astype('uint8')).convert('RGBA')

def text(im, xy, s, f, fill, spacing=0, shadow=True):
    d = ImageDraw.Draw(im)
    w = sum(d.textlength(ch, f) for ch in s) + spacing * (len(s) - 1) if spacing else d.textlength(s, f)
    x, y = xy[0] - w / 2, xy[1]
    for off, col in ([(4, (0, 0, 0, 150))] if shadow else []) + [(0, fill)]:
        if spacing:
            px = x
            for ch in s: d.text((px, y + off), ch, font=f, fill=col, anchor='lm'); px += d.textlength(ch, f) + spacing
        else: d.text((x, y + off), s, font=f, fill=col, anchor='lm')

def paste_card(im, name, size, angle, at):
    card = Image.open(A + name).convert('RGBA').resize((size, round(size * 690 / 548)), Image.LANCZOS)
    card = card.rotate(angle, Image.BICUBIC, expand=True)
    sh = Image.new('RGBA', im.size)
    box = (round(at[0] - card.width / 2), round(at[1] - card.height / 2))
    sh.paste((0, 0, 0, 190), (box[0] + 6, box[1] + 20), card.getchannel('A'))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(20)))
    layer = Image.new('RGBA', im.size); layer.paste(card, box, card); im.alpha_composite(layer)

def logo(im, size, at):
    l = Image.open('public/assets/tfc-vip-logo.webp').convert('RGBA'); l = l.crop(l.getbbox()); l.thumbnail((size, size), Image.LANCZOS)
    box = (round(at[0] - l.width / 2), round(at[1] - l.height / 2))
    sh = Image.new('RGBA', im.size); sh.paste((0, 0, 0, 200), (box[0], box[1] + 12), l.getchannel('A'))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(12))); im.alpha_composite(l, box)

def seals(im):
    """Hai mép ép nhiệt màu vàng + vạch xé."""
    d = ImageDraw.Draw(im)
    for y0, y1 in ((0, 96), (H - 96, H)): d.rectangle((0, y0, W, y1), fill=(204, 160, 72, 255))
    for y in (100, H - 100): d.line((0, y, W, y), fill=(255, 232, 160, 255), width=4)

def draw(name, wrap):
    f = base(420, wrap); seals(f)
    logo(f, 470, (W / 2, 420))
    paste_card(f, 'FM-15-Front.png', 372, 13, (236, 1010)); paste_card(f, 'MM-15-Front.png', 372, -13, (788, 1010)); paste_card(f, 'DL-15-Front.png', 430, 0, (W / 2, 975))
    g = Image.new('L', (1, H)); g.putdata([int(255 * min(1, max(0, (y - 1130) / 130))) for y in range(H)])
    f.paste(Image.new('RGBA', f.size, (*[round(v * .42) for v in wrap[1]], 255)), (0, 0), g.resize((W, H))); seals(f)
    text(f, (W / 2, 1298), 'SỔ SƯU TẦM', font(112), GOLD, 2)
    text(f, (W / 2, 1384), '10 LÁ BÀI', font(46, 600), CREAM, 6, False)
    f.convert('RGB').save(A + f'tfc-pack-front-{name}.webp', quality=90, method=4)

    b = base(520, wrap); seals(b); logo(b, 330, (W / 2, 330))
    text(b, (W / 2, 590), 'SỔ SƯU TẦM', font(84), GOLD, 2)
    for i, r in enumerate(('common', 'uncommon', 'rare', 'epic', 'legendary', 'secret')):
        paste_card(b, f'tfc-{r}-back.png', 212, 0, (232 + i % 3 * 280, 830 + i // 3 * 300))
    text(b, (W / 2, 1312), 'Mỗi pack có 10 lá bài', font(46, 600), CREAM, 0, False)
    text(b, (W / 2, 1372), 'Lá cuối chắc chắn từ Rare trở lên', font(40, 500), CREAM, 0, False)
    b.convert('RGB').save(A + f'tfc-pack-back-{name}.webp', quality=88, method=4)

for item in WRAPS.items(): draw(*item)

# Nếp nhăn: gân ép nhiệt ở hai mép, nếp gấp toả ra từ mép, sóng nhẹ ở thân.
rng = np.random.default_rng(7); w, h = 512, 764
Y, X = np.mgrid[0:h, 0:w].astype(np.float32); X /= w; Y /= h
def noise(nx, ny):
    n = Image.fromarray((rng.random((ny, nx)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC)
    return np.asarray(n, np.float32) / 255 - .5
edge = np.minimum(Y, 1 - Y); hgt = np.zeros((h, w), np.float32)
folds = noise(46, 3) * 1.0 + noise(22, 3) * 1.5
hgt += folds * np.exp(-((edge - .07) / .085) ** 2) * 5.5
hgt += (1 - np.abs(noise(7, 9)) * 2) ** 6 * .7 + (1 - np.abs(noise(11, 6)) * 2) ** 8 * .5 + noise(5, 7) * 5
for ax in (0, 1):
    hgt = np.apply_along_axis(lambda m: np.convolve(m, [.1, .2, .4, .2, .1], "same"), ax, hgt)
seal = edge < 96 / H
hgt = np.where(seal, np.sin(X * np.pi * 2 * 64) * .5, hgt)
gy, gx = np.gradient(hgt); n = np.dstack([-gx * 1.15, gy * 1.15, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(((n * .5 + .5) * 255).astype('uint8')).save(A + 'tfc-pack-normal.webp', quality=92, method=4)
