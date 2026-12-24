# Thăng cấp đỉnh cao: ghép lại ảnh quà có mùa game không có (RMA → JVA, 25DP → 25TS, ICON → PRIME) và ảnh phiếu thuế 20 / 25 % (thay TC ở quà hằng ngày cấp 1–2).
#   PYTHONUTF8=1 python scripts/make-tcdc-swaps.py <thư mục vat-pham>   → public/assets/tcdc/qua/<mã>.webp (cần ảnh gói tdm-*, phieu-thue-* của scripts/tcdc-packs.mts)
import sys
from PIL import Image
Q, C = 'public/assets/tcdc/qua/', 'public/assets/custom/'
def pack(f, size=(210, 336)):
    im = Image.open(f).convert('RGBA'); a = im.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    return im.crop(a.getbbox()).resize(size, Image.LANCZOS)
bp = Image.open(sys.argv[1] + '/500302692.png').convert('RGBA')
for src, out, pid in (('664272', '664272-jva', 'tdm-150-2'), ('664306', '664306-ts25', 'tdm-800-3'), ('664277', '664277-prm', 'tdm-250-1')):
    o = Image.open(f'{sys.argv[1]}/{src}.png').convert('RGBA'); w = 210
    im = Image.new('RGBA', o.size); im.alpha_composite(o)
    # Bỏ gói cũ bên trái, lấp phần gói BP phía sau bị lộ bằng ảnh gói BP trơn cùng chỗ (x = 200), rồi đặt gói mới lên.
    im.paste((0, 0, 0, 0), (0, 0, w + 8, o.height)); im2 = Image.new('RGBA', o.size); im2.alpha_composite(bp.resize((210, 336)).crop((0, 0, 210, 336)), (200, 0))
    keep = im.crop((w + 8, 0, o.width, o.height)); im2.paste(keep, (w + 8, 0)); im2.alpha_composite(pack(f'{C}{pid}-back.webp'), (0, 0))
    im2.resize((300, 246), Image.LANCZOS).save(f'{Q}{out}.webp', quality=90, method=6)
for n in (20, 25): pack(f'{C}phieu-thue-{n}-back.webp').save(f'{Q}thue-{n}.webp', quality=90, method=6)
