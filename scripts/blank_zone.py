"""Khung trống đổi miniface (portraits/blank/<mùa>-v2.webp) cho mùa dựng thẻ từ khung + chân dung đặt theo ô (25TS, 26TY).

Lỗi cũ (người dùng 2026-12-05, Gabriel 26TY đổi miniface): khung trống lưu nguyên khung (alpha phủ cả thẻ) → blankPixels thay
cả thẻ bằng khung trống, mất chữ vị trí / lương, ô lục giác (25TS) và hàng cờ · FC · logo CLB.
Giờ alpha chỉ phủ ô chân dung (nới 3 px), trừ chữ vị trí / lương ở cột trái, trong viền thẻ; mép làm mềm.

  python scripts/blank_zone.py   → ghi lại ts25-v2 / ty26-v2 từ RGB khung trống hiện có + src/portrait-blank.json (trường file).
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BLANK = ROOT / 'public/assets/portraits/blank'


def zone_blank(frame, box, holes, inset=4, grow=3):
    """frame: khung trống RGBA cỡ thẻ; box: (x0, y0, x1, y1) ô chân dung (px thẻ); holes: [(x0, y0, x1, y1)] vùng giữ nguyên thẻ."""
    fa = np.array(frame.convert('RGBA'))
    H, W = fa.shape[:2]
    k = 2 * inset + 1
    inside = cv2.erode((fa[..., 3] > 200).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0
    yy, xx = np.mgrid[0:H, 0:W]
    x0, y0, x1, y1 = box
    zone = (xx >= x0 - grow) & (xx < x1 + grow) & (yy >= y0 - grow) & (yy < y1 + grow) & inside
    for hx0, hy0, hx1, hy1 in holes:
        zone &= ~((xx >= hx0) & (xx < hx1) & (yy >= hy0) & (yy < hy1))
    a = cv2.GaussianBlur(zone.astype(np.float32), (5, 5), 0)
    return Image.fromarray(np.dstack([fa[..., :3], (a * 255).round().astype(np.uint8)]), 'RGBA')


def save(tier, img, box_rel):
    """Ghi <mùa>-v2.webp (tên mới để khỏi dính ảnh cũ trong cache) + portrait-blank.json."""
    name = f'{tier}-v2'
    img.save(BLANK / f'{name}.webp', 'WEBP', quality=92, method=6)
    bp = ROOT / 'src/portrait-blank.json'
    bj = json.loads(bp.read_text(encoding='utf-8'))
    bj.setdefault('tiers', {})[tier] = {'box': box_rel, 'file': name}
    bp.write_text(json.dumps(bj, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')


# Toạ độ như scripts/import-ts25.py / import-ty26.py (px thẻ).
def ts25_spec():
    FACE, FACE_X, FACE_BOTTOM, FACE_RIGHT = 206, 86, 287, 272
    box = (FACE_X, FACE_BOTTOM - FACE, FACE_RIGHT, FACE_BOTTOM)
    holes = [(0, 104, 100, 141),      # chữ vị trí (tâm x 71, đỉnh 112, cao 21)
             (0, 150, 97, 203)]       # ô lục giác lương (tâm 71,176, bán kính 21) — vẽ trên thẻ, không có trong khung
    return box, holes


def ty26_spec():
    CROP, K = (10, 22, 332, 380), 1.5
    fx = lambda x: (x - CROP[0]) * K
    fy = lambda y: (y - CROP[1]) * K
    FACE = 280
    FACE_X, FACE_Y = round(fx(199) - FACE / 2), round(fy(252)) - FACE
    box = (FACE_X, FACE_Y, round(fx(276)), FACE_Y + FACE)
    cx = fx(100.8)
    holes = [(0, round(fy(135) - 20), round(cx + 30), round(fy(135) + 20)),       # chữ vị trí (cao 24)
             (0, round(fy(174.7) - 15), round(cx + 18), round(fy(174.7) + 15))]   # số lương trong ô lục giác (cao 17)
    return box, holes


def ucl25_spec():
    CROP, K = (40, 26, 300, 378), 1.5
    fx = lambda x: (x - CROP[0]) * K
    fy = lambda y: (y - CROP[1]) * K
    FACE = 290
    FACE_X, FACE_Y = round(fx(195) - FACE / 2), round(fy(272)) - FACE
    box = (FACE_X, FACE_Y, round(fx(267)), FACE_Y + FACE)
    cx = fx(100.5)
    holes = [(0, round(fy(141) - 18), round(cx + 32), round(fy(141) + 18)),       # chữ vị trí (cao 25)
             (0, round(fy(174.5) - 16), round(cx + 20), round(fy(174.5) + 16))]   # số lương trong ô lục giác (cao 21)
    return box, holes


def fac_spec():
    K = 1.875
    FACE = 388
    FACE_X, FACE_Y = round(128 * K - FACE / 2), round(243.5 * K) - FACE
    box = (FACE_X, FACE_Y, round(202 * K), FACE_Y + FACE)
    cx = 36.3 * K
    holes = [(0, round(109 * K - 22), round(cx + 40), round(109 * K + 22)),       # chữ vị trí (cao 31)
             (0, round(142.3 * K - 20), round(cx + 25), round(142.3 * K + 20))]   # số lương trong ô lục giác (cao 26)
    return box, holes


ty26n_spec = fac_spec   # 26TY-N: cùng khung 210×336, cùng bố cục FAC

SPECS = {'ts25': ts25_spec, 'ty26': ty26_spec, 'ucl25': ucl25_spec, 'fac': fac_spec, 'ty26n': ty26n_spec}

if __name__ == '__main__':
    for tier in sys.argv[1:] or SPECS:
        src = BLANK / f'{tier}-v2.webp'
        if not src.exists(): src = BLANK / f'{tier}.webp'
        frame = Image.open(src).convert('RGBA')
        rgb = np.array(frame); rgb[..., 3] = 255
        # Alpha khung gốc (viền thẻ) lấy từ ảnh thẻ đầu tiên của mùa nếu khung đã bị cắt alpha (chạy lại lần hai).
        cards = sorted((ROOT / 'public/assets').glob(f'{tier}-*-card*.webp'))
        rgb[..., 3] = np.array(Image.open(cards[0]).convert('RGBA'))[..., 3]
        box, holes = SPECS[tier]()
        out = zone_blank(Image.fromarray(rgb, 'RGBA'), box, holes)
        save(tier, out, json.loads((ROOT / 'src/portrait-blank.json').read_text(encoding='utf-8'))['tiers'][tier]['box'])   # hộp giữ như cũ
        print(tier, frame.size, 'box', box, 'phủ', round(float((np.array(out)[..., 3] > 0).mean()), 3))