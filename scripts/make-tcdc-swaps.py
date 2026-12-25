# Thăng cấp đỉnh cao: ghép lại ảnh quà mốc 1–1.200, gói ở 8 ô quanh bàn và gói Shop (public/assets/tcdc/qua/<mã>-v3.webp) và ảnh phiếu thuế 20 / 25 % (thay TC ở quà hằng ngày cấp 1–2).
#   PYTHONUTF8=1 python scripts/make-tcdc-swaps.py <thư mục vat-pham>   (chạy SAU build-tcdc-packs.py; cần ảnh gói tdm-*, phieu-thue-* của scripts/tcdc-packs.mts)
# · Huy hiệu cấp in trên ảnh gốc được thay bằng huy hiệu của game theo cấp mới (+2 mức, người dùng 2026-12-24): cùng cỡ 44×28, cùng chỗ,
#   gói nhiều cấp thì xếp chồng như ảnh gốc (cấp cao nhất ở trước, mỗi cấp sau lệch phải 5 / lên 5).
# · Mùa game không có: RMA → JVA, 25DP → 25TS, ICON → PRIME.
import importlib.util, re, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
V, Q, C = sys.argv[1] + '/', 'public/assets/tcdc/qua/', 'public/assets/custom/'
def pack(f, size=(210, 336)):
    im = Image.open(f).convert('RGBA'); a = im.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    return im.crop(a.getbbox()).resize(size, Image.LANCZOS)
src = lambda c: Image.open(f'{V}{c}.png').convert('RGBA')
bp = src('500302692')
def swap(o, pid):
    im = Image.new('RGBA', o.size); im.alpha_composite(o); w = 210
    # Bỏ gói cũ bên trái, lấp phần gói BP phía sau bị lộ bằng ảnh gói BP trơn cùng chỗ (x = 200), rồi đặt gói mới lên.
    im.paste((0, 0, 0, 0), (0, 0, w + 8, o.height)); im2 = Image.new('RGBA', o.size); im2.alpha_composite(bp.resize((210, 336)).crop((0, 0, 210, 336)), (200, 0))
    im2.paste(im.crop((w + 8, 0, o.width, o.height)), (w + 8, 0)); im2.alpha_composite(pack(f'{C}{pid}-back.webp'), (0, 0)); return im2
badge = lambda lv: Image.open(f'public/assets/levels-v2/lv-{lv}.webp').convert('RGBA').resize((44, 28), Image.LANCZOS)
def stamp(im, a, b):
    for j in range(b - a, -1, -1): im.alpha_composite(badge(b - j), (152 - 5 * (b - a) + 5 * j, 112 - 5 * j))

# Gói BP nằm sau, lệch phải 200 px: in lại số BP mới (gấp đôi, người dùng 2026-12-24) vào phần còn thấy; gói phía trước che bớt thì thu chữ cho vừa để không đọc nhầm số.
_s = importlib.util.spec_from_file_location('bpart', __file__.replace('make-tcdc-swaps', 'make-tcdc-bp')); bpart = importlib.util.module_from_spec(_s); _s.loader.exec_module(bpart)
import numpy as np
def rebp(im, m):
    a, P = np.array(im.convert('RGBA')).astype(float), bpart.plate
    same = lambda dx, x: np.abs(a[256:266, dx + x, :3] - P[256:266, x, :3]).max() < 6
    dx = next(d for d in (200, 198) if all(same(d, x) for x in range(168, 206)))   # bộ 4 món lệch 198
    x0 = 200
    while x0 > 100 and same(dx, x0 - 1): x0 -= 1
    new = np.array(bpart.draw(m, 200 - x0 - 3)).astype(float); a[266:304, dx + x0:dx + 204] = new[266:304, x0:204]
    return Image.fromarray(a.round().astype('uint8'), 'RGBA')

text = open('src/tcdc-prizes.ts', encoding='utf-8').read()
opts = sorted({(i, n) for n, i in re.findall(r'name: "([^"]+)", img: "([^"]+-v[34])"', text)}); assert len(opts) == len({i for i, _ in opts}) == 108, len(opts)
# --moi: chỉ làm ảnh chưa có (không ghi đè ảnh đã phát hành).
if '--moi' in sys.argv: import os; opts = [o for o in opts if not os.path.exists(f'{Q}{o[0]}.webp')]
PID = {'664272': 'tdm-150-2', '664306': 'tdm-800-3', '664277': 'tdm-250-1'}
# LN (11~12) → chỉ còn +13: bớt một lớp huy hiệu, lấp chỗ lớp cũ bằng nền cùng khung LN của ảnh 664295 (một huy hiệu).
PATCH = {'664274': '664295', '664310': '664295'}
def make(opt):
    img, name = opt
    code = re.match(r'\d+', img)[0]; o = src(code); single = o.size == (210, 336); assert single or o.size == (410, 336), code
    if code in PID: o = swap(o, PID[code])
    if code in PATCH: o.paste(src(PATCH[code]).crop((140, 100, 199, 142)), (140, 100))
    m = re.search(r'\(\+?(\d+)(?:~(\d+))?\)', name); stamp(o, int(m[1]), int(m[2] or m[1]))
    if img.endswith('-v4') and (b := re.search(r'([\d,]+) BP', name)): o = rebp(o, int(b[1].replace(',', '')) // 10**6)
    o.resize((170, 272) if single else (300, 246), Image.LANCZOS).save(f'{Q}{img}.webp', quality=90, method=5)
with ThreadPoolExecutor(4) as ex: list(ex.map(make, opts))   # nén webp ~2 giây mỗi ảnh nên chạy 4 luồng
for n in () if '--moi' in sys.argv else (20, 25): pack(f'{C}phieu-thue-{n}-back.webp').save(f'{Q}thue-{n}.webp', quality=90, method=6)
print('da ghep', len(opts), 'anh')
