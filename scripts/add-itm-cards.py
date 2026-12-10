"""Thêm thẻ ICON TM mới từ ảnh chân dung không nền người dùng gửi (2026-12-09: L. Messi, Cristiano Ronaldo — "thêm 2 cầu thủ này vào mùa ITM").

Ảnh thẻ ITM là ảnh chụp từ game (270×294), không có khung trống sạch, nên ghép từ các thẻ ITM có sẵn (cùng khung):
  · nền    = thẻ gốc `base` (giữ cờ / logo / khung), người cũ xoá bằng khung trống mùa (portraits/blank/eternal.webp, alpha = vùng người,
             như blankPixels trong src/card-swap.ts);
  · ô vị trí (53,48)–(105,104) lấy từ thẻ `pos`, ô lục giác lương (tâm 80,121) từ thẻ `wage`, hàng nhãn mùa + tên (62,205)–(210,238) từ thẻ
    `name` (tên in sẵn đã xoá; vị trí tên HTML + huy hiệu động chép theo thẻ đó), hàng cờ · FC · huy hiệu (90,237)–(184,263) từ thẻ `flag`;
  · chân dung mới đặt vào ô vuông 147 px tại (79,54) (portrait-blank.json eternal), co theo `zoom`, dời `dx` / `dy`, mờ dần ở đáy ô.
Ra: public/assets/itm-<tên>-card.webp, public/assets/itm-over/<id>.webp (lớp riêng cho khung động, như make-itm-card-anim.py),
    public/assets/portraits/custom/itm-<tên>.webp (miniface 240, nhãn 'ICON TM').
Chạy:  python -I scripts/add-itm-cards.py              → ghi file
       python -I scripts/add-itm-cards.py --preview <thư mục>   → chỉ ghi ảnh xem thử (thẻ phóng 2× cạnh thẻ mẫu)
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = lambda *p: os.path.join(ROOT, 'public', 'assets', *p)
W, H = 270, 294
BOX_X, BOX_Y, BOX = 79, 54, 147
CARDS = [
    # id, tên tệp, ảnh nguồn, thẻ nền / vị trí / lương / tên / cờ (tệp thẻ ITM có sẵn), zoom, dx, dy
    dict(id=4834, slug='l-messi', base='maradona', pos='figo', wage='pele', name='muller', flag='maradona', zoom=1.12, dx=7, dy=0),
    dict(id=4835, slug='cristiano-ronaldo', base='ronaldo', pos='ronaldo', wage='ronaldo', name='batistuta', flag='eusebio', zoom=1.07, dx=-3, dy=0),
]


def card(name):
    return np.asarray(Image.open(A(f'{name}-card.webp')).convert('RGBA')).astype(np.float32)


def soft_rect(x0, y0, x1, y1, f=1.2):
    m = np.zeros((H, W), np.float32); m[y0:y1, x0:x1] = 1
    return cv2.GaussianBlur(m, (0, 0), f)


def hex_mask():
    m = np.zeros((H, W), np.float32); cv2.circle(m, (80, 121), 17, 1.0, -1, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), 1.0)


def portrait_square(path):
    im = Image.open(path).convert('RGBA'); im = im.crop(im.getbbox())
    side = max(im.size)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(im, ((side - im.width) // 2, side - im.height), im)
    return sq


def place(sq, c):
    """Chân dung vào lớp cỡ thẻ: ô vuông BOX×zoom, đáy trùng đáy ô, giữa theo tâm ô, dời dx/dy; mờ 12% đáy ô, phần nhô lên trên ô vẫn hiện."""
    t = round(BOX * c['zoom'])
    p = sq.resize((t, t), Image.Resampling.LANCZOS)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    x = BOX_X + (BOX - t) // 2 + c['dx']; y = BOX_Y + BOX - t + c['dy']
    layer.alpha_composite(p, (max(x, 0), max(y, 0)), (max(-x, 0), max(-y, 0)))
    a = np.asarray(layer).astype(np.float32)
    v = (np.arange(H)[:, None] - BOX_Y) / BOX
    fade = np.clip((1 - v) / .12, 0, 1) * (v <= 1)   # phần nhô trên ô vẫn hiện (khung trống giới hạn), chỉ mờ đáy
    a[..., 3] *= np.broadcast_to(fade, (H, W))
    return a


def build(c):
    blank = np.asarray(Image.open(A('portraits', 'blank', 'eternal.webp')).convert('RGBA')).astype(np.float32)
    out = card(c['base']).copy()
    z = blank[..., 3:4] / 255
    out[..., :3] = out[..., :3] * (1 - z) + blank[..., :3] * z
    for key, m in (('pos', soft_rect(53, 48, 105, 104)), ('wage', hex_mask()), ('name', soft_rect(62, 205, 210, 238)), ('flag', soft_rect(90, 237, 184, 263))):
        if c[key] == c['base']: continue
        src = card(c[key]); m = m[..., None]
        out[..., :3] = out[..., :3] * (1 - m) + src[..., :3] * m
    por = place(portrait_square(os.path.join(ROOT, 'scripts', 'data', 'itm-src', f"{c['slug']}.png")), c)
    a = por[..., 3:4] / 255 * z * (out[..., 3:4] / 255)
    out[..., :3] = out[..., :3] * (1 - a) + por[..., :3] * a
    return out, a[..., 0]


def over(cardimg, pa):
    """Lớp riêng cho khung động ITM (như make-itm-card-anim.py): ô vị trí, lương, cấp, hàng tên, hàng cờ + người."""
    base = soft_rect(53, 48, 105, 104, 2.0)
    base = np.maximum(base, cv2.GaussianBlur(hex_mask(), (0, 0), 1.0))
    base = np.maximum(base, soft_rect(53, 171, 105, 203, 2.0))
    base = np.maximum(base, soft_rect(62, 205, 210, 238, 3.0))
    base = np.maximum(base, soft_rect(90, 237, 184, 263, 3.0))
    pa = cv2.GaussianBlur(cv2.dilate(pa, np.ones((3, 3), np.uint8)), (0, 0), 1.0)
    m = np.maximum(base, pa) * (cardimg[..., 3] / 255)
    return Image.fromarray(np.dstack([cardimg[..., :3], m * 255]).astype(np.uint8), 'RGBA')


def miniface(c, side=240):
    sq = portrait_square(os.path.join(ROOT, 'scripts', 'data', 'itm-src', f"{c['slug']}.png"))
    return sq.resize((side, side), Image.Resampling.LANCZOS)


if len(sys.argv) > 2 and sys.argv[1] == '--preview':
    os.makedirs(sys.argv[2], exist_ok=True)
    for c in CARDS:
        im, _ = build(c)
        ref = Image.open(A(f"{c['base']}-card.webp")).convert('RGBA')
        sheet = Image.new('RGBA', (W * 2 + 20, H), (60, 60, 60, 255))
        sheet.alpha_composite(Image.fromarray(im.astype(np.uint8), 'RGBA'), (0, 0)); sheet.alpha_composite(ref, (W + 20, 0))
        sheet.resize((sheet.width * 3, sheet.height * 3), Image.Resampling.LANCZOS).save(os.path.join(sys.argv[2], f"{c['slug']}.png"))
    sys.exit(0)

os.makedirs(A('itm-over'), exist_ok=True)
for c in CARDS:
    im, pa = build(c)
    Image.fromarray(im.astype(np.uint8), 'RGBA').save(A(f"itm-{c['slug']}-card.webp"), quality=92, method=6)
    over(im, pa).save(A('itm-over', f"{c['id']}.webp"), quality=90, method=6)
    miniface(c).save(A('portraits', 'custom', f"itm-{c['slug']}.webp"), quality=90, method=6)
    print(c['id'], c['slug'], 'ok')
