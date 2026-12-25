# Icon của trang Quản trị khi cài về máy (public/icons/admin-*.png): logo TFC VIP trên nền xanh, dải vàng "QUẢN TRỊ" để khác icon game.
#   PYTHONUTF8=1 python scripts/make-admin-icons.py     (đổi hình sau khi đã phát hành thì đổi tên file + public/quan-tri.webmanifest + quan-tri.html)
from PIL import Image, ImageChops, ImageDraw, ImageFont
src = Image.open('public/icons/icon-512-v3.png').convert('RGB')
bg = Image.new('RGB', src.size, src.getpixel((4, 4)))
# Tách logo khỏi nền tối: độ sáng so với nền làm độ trong.
alpha = ImageChops.difference(src, bg).convert('L').point(lambda v: min(255, max(0, v - 10) * 4))
logo = src.convert('RGBA'); logo.putalpha(alpha); logo = logo.crop(alpha.getbbox())
def icon(scale):   # scale < 1: thu nội dung vào vùng an toàn của icon maskable (Android cắt tròn)
    S = 1024; im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    for y in range(S): d.line([(0, y), (S, y)], fill=(18 - 8 * y // S, 52 - 30 * y // S, 92 - 50 * y // S, 255))
    w = int(690 * scale); h = w * logo.height // logo.width; mid = S // 2
    band = int(200 * scale); gap = int(46 * scale); top = mid - (h + gap + band) // 2
    im.alpha_composite(logo.resize((w, h), Image.LANCZOS), (mid - w // 2, top))
    y0 = top + h + gap; half = int(400 * scale)
    d.rounded_rectangle([mid - half, y0, mid + half, y0 + band], radius=int(44 * scale), fill=(243, 205, 122, 255))
    d.text((mid, y0 + band // 2), 'QUẢN TRỊ', font=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', int(150 * scale)), fill=(10, 20, 34, 255), anchor='mm')
    return im.convert('RGB')
full, safe = icon(1.0), icon(.74)
for size in (192, 512): full.resize((size, size), Image.LANCZOS).save(f'public/icons/admin-{size}.png', optimize=True)
safe.resize((512, 512), Image.LANCZOS).save('public/icons/admin-maskable-512.png', optimize=True)
