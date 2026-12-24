# Thăng cấp đỉnh cao: vẽ ảnh gói BP cho các số tiền chưa có trong bộ ảnh gốc (BP quanh bàn gấp đôi, 2026-12-24) → public/assets/tcdc/qua/<500302642 + số triệu>.webp.
#   PYTHONUTF8=1 python scripts/make-tcdc-bp.py <thư mục vat-pham>
# Chữ số cắt từ chính ảnh gốc (40M, 63M, 120M…) nên cùng kiểu chữ; số 3 chữ không bắt đầu bằng 1 thu nhỏ như ảnh 450M gốc.
import re, sys, os
import numpy as np
from PIL import Image
V, Q, BASE = sys.argv[1] + '/', 'public/assets/tcdc/qua/', 500302642
load = lambda m: np.array(Image.open(f'{V}{BASE + m}.png').convert('RGBA')).astype(float)
Y0, Y1 = 270, 304
plate = np.min(np.stack([load(m) for m in (40, 43, 51, 47, 72, 75, 82, 110, 450)]), 0)   # chữ trắng đổi chỗ → lấy phần tối nhất
for x in (x for x in range(130, 204) if plate[262:267, max(0, x - 3):x + 4, :3].max() < 75):   # phần chữ M và nét luôn trùng: nội suy dọc giữa hai mép trên / dưới vùng chữ
    for y in range(266, 303): plate[y, x, :3] = plate[265, x, :3] + (plate[303, x, :3] - plate[265, x, :3]) * (y - 265) / 38
def glyph(m, x0, x1):
    a = load(m)[Y0:Y1, x0:x1, :3].mean(2); bg = plate[Y0:Y1, x0:x1, :3].mean(2); return np.clip((a - bg) / (255 - bg), 0, 1)
G = {'M': glyph(50, 174, 201), '0': glyph(50, 153, 174), '1': glyph(110, 142, 153), '2': glyph(120, 135, 154), '3': glyph(63, 155, 174), '4': None,
     '5': glyph(50, 134, 153), '6': glyph(60, 134, 153), '7': glyph(70, 136, 153), '8': glyph(80, 134, 153), '9': None}
def cut(m, x0, x1):   # chữ số đầu dính chữ sau / nền trắng: giữ phần sáng, cắt ở cột tối nhất
    a = glyph(m, x0, x1); ink = a.sum(0); return a[:, :len(ink) - 6 + int(np.argmin(ink[-6:]))] if m == 40 else a
G['4'], G['9'] = cut(40, 133, 157), cut(90, 134, 153)
def trim(a): c = np.where((a > .06).any(0))[0]; return a[:, c[0]:c[-1] + 1]
G = {k: trim(v) for k, v in G.items()}
def draw(m, room=99):   # room = bề rộng tối đa của chữ
    t = f'{m}M'; gap = 1; w = sum(G[c].shape[1] for c in t) + gap * (len(t) - 1); line = np.zeros((Y1 - Y0, w)); x = 0
    for c in t: line[:, x:x + G[c].shape[1]] = G[c]; x += G[c].shape[1] + gap
    im = Image.fromarray((line * 255).astype('uint8'))
    if len(t) == 4 and t[0] != '1':   # như ảnh 450M: thấp hơn, chân chữ cùng hàng
        k = .9; small = im.resize((round(w * k), round(im.height * k)), Image.LANCZOS); im = Image.new('L', (small.width, im.height)); im.paste(small, (0, round(31 * (1 - k))))
    if im.width > room: k = room / im.width; small = im.resize((room, round(im.height * k)), Image.LANCZOS); im = Image.new('L', (room, im.height)); im.paste(small, (0, round(31 * (1 - k))))
    a = np.array(im).astype(float)[..., None] / 255; out = plate.copy(); x0 = 200 - a.shape[1]
    out[Y0:Y1, x0:200, :3] = out[Y0:Y1, x0:200, :3] * (1 - a) + 255 * a
    return Image.fromarray(out.round().astype('uint8'), 'RGBA')
pack = lambda m: Image.open(f).convert('RGBA') if os.path.exists(f := f'{V}{BASE + m}.png') else draw(m)   # ảnh gốc nếu có
if __name__ == '__main__':
    ring = open('src/tcdc-prizes.ts', encoding='utf-8').read().split('TCDC_STAGE')[0]
    made = []
    for m in sorted({int(n.replace(',', '')) // 10**6 for n in re.findall(r'"([\d,]+) BP"', ring)}):
        pack(m).resize((170, 272), Image.LANCZOS).save(f'{Q}{BASE + m}.webp', quality=92, method=5); made.append(m)
    print('anh BP', made)
