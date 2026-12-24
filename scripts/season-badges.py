"""Tạo ảnh khung mùa cho nhãn cạnh tên cầu thủ: public/assets/seasons/<tier>.webp và src/season-badges.css.

Chạy từ thư mục dự án: python scripts/season-badges.py

Nguồn: bảng huy hiệu người dùng cung cấp, scripts/season-badges/sheet.png (119 ô 38×30 px).
Thêm mùa mới: mở scripts/season-badges/sheet-labeled.png tìm số "hàng.cột" của huy hiệu (tên từng ô ở labels.json),
thêm một dòng vào TIER_CELLS rồi chạy lại. Bảng chưa có huy hiệu thì thêm vào PACK_CROPS (cắt từ ảnh gói) hoặc xin người dùng bảng mới.
"""
import os
import shutil

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'public', 'assets')
SHEET = os.path.join(ROOT, 'scripts', 'season-badges', 'sheet.png')
CELL_W, CELL_H = 38, 30
COLS = [19, 66, 112, 158, 204, 251, 297, 343, 389, 436, 482, 528, 574, 621, 667, 713, 759, 806, 852, 898, 944]
ROWS = [11, 50, 89, 127, 166, 205]

TIER_CELLS = {
    'dcb': '5.14',
    'origin': '5.8', 'stellar': '6.5', 'eternal': '3.3', 'prime': '6.12', 'vietnam': '4.14', 'prm': '5.20', 'mdl': '3.17', 'amb': '4.16',
    'uc': '6.14', 'wg': '6.1', 'ut': '3.2', 'cu': '2.16', 'gru': '2.15', 'rtn': '2.21', 'dc': '3.4', 'cc': '3.7', 'bld': '3.15', 'wb': '5.10',
    'spt': '6.13', 'bdo': '3.8', 'hw23': '2.9', 'ep24': '2.10', 'ptg': '6.4', 'le': '5.11', 'hg': '2.14', 'spl': '3.5', 'ln': '3.14', 'fa': '3.11',
    'lol': '3.10', 'cap': '3.1', 'boe21': '1.21', 'btb': '2.4', 'ebs': '2.13', 'juventus': '4.7', 'jnm': '3.19', 'hr25': '5.9', 'hr24': '4.6', 'chelsea': '4.3', 'hr26': '5.21', 'ld': '4.4', 'ws': '5.15',
}
# Mùa bảng chưa có: cắt từ ảnh gói (ảnh, hộp x0 y0 x1 y1). NARUTO: huy hiệu người dùng gửi riêng, xem FILE_BADGES. EL: huy hiệu người dùng gửi 2026-11-25 (FILE_BADGES). Ô 2.17 "UP" khác huy hiệu 26UP in trên thẻ nên không dùng.
PACK_CROPS = {'tsubasa': ('tsubasa-back', (206, 2063, 406, 2213)), 'ch': ('ch-back', (205, 2068, 420, 2240)), 'up26': ('up26-back', (136, 2094, 358, 2278)), 'live': ('live-back', (259, 2032, 461, 2202))}
# Huy hiệu người dùng gửi thành file riêng (đã cắt sát, scripts/import-naruto.py).
FILE_BADGES = {'naruto': os.path.join(ROOT, 'scripts', 'data', 'naruto-badge.png'), 'el': os.path.join(ROOT, 'scripts', 'data', 'el-badge.png'), 'tkl': os.path.join(ROOT, 'scripts', 'data', 'tkl-badge.png'), 'dr': os.path.join(ROOT, 'scripts', 'data', 'dr-badge-large.png'), 'ts25': os.path.join(ROOT, 'scripts', 'data', 'ts25-badge.png'), 'ty26': os.path.join(ROOT, 'scripts', 'data', 'ty26-badge.png'), 'ucl25': os.path.join(ROOT, 'scripts', 'data', 'ucl25-badge.png'), 'fac': os.path.join(ROOT, 'scripts', 'data', 'fac-badge.png'), 'ty26n': os.path.join(ROOT, 'scripts', 'data', 'ty26n-badge.png'), 'ml': os.path.join(ROOT, 'scripts', 'data', 'ml-badge.png'), 'my': os.path.join(ROOT, 'scripts', 'data', 'my-badge.png'), 'db': os.path.join(ROOT, 'scripts', 'data', 'db-badge.png'), 'pxr': os.path.join(ROOT, 'scripts', 'data', 'pxr-badge.png'), 'bluelock': os.path.join(ROOT, 'scripts', 'data', 'bluelock-badge.png')}
# Huy hiệu gốc của Garena 54×44 (link người dùng gửi 2026-12-24), nét hơn ô bảng 38×30. Nguồn: cdn-fco.garenanow.com/games/fcovn/externalAssets/common/classIcon/<mã mùa>.png
# (mã mùa: TIER_YEARS trong scripts/build-gold-traits.mjs). VIETNAM giữ ô bảng vì mã 870 là huy hiệu 26VB. Mùa có ở đây thì ô TIER_CELLS chỉ là dự phòng.
OFFICIAL = ('stellar', 'uc', 'wg', 'spt', 'ptg', 'hr26', 'ty26', 'ty26n',
            'amb', 'bdo', 'bld', 'boe21', 'btb', 'cap', 'cc', 'chelsea', 'cu', 'dc', 'dcb', 'ebs',
            'ep24', 'fa', 'gru', 'hg', 'hr24', 'hr25', 'hw23', 'jnm', 'juventus', 'ld', 'le', 'ln',
            'lol', 'mdl', 'origin', 'prm', 'rtn', 'spl', 'ut', 'wb', 'ws')
FILE_BADGES.update({tier: os.path.join(ROOT, 'scripts', 'data', 'season-official', f'{tier}.png') for tier in OFFICIAL})
# Đổi ảnh huy hiệu đã phát hành thì tăng số bản ở đây để tên file đổi (người chơi không dính cache ảnh cũ).
# 2026-12-10 (người dùng: "có khung không đều" ở bảng Ý nghĩa các mùa thẻ): mọi huy hiệu ép về đúng tỉ lệ ô bảng 38×30 (lưu 76×60) — các mùa cắt từ
# ảnh gói / file riêng trước đó mỗi ảnh một tỉ lệ (1,03 … 1,50) nên hiện to nhỏ khác nhau → đổi ảnh nên tăng bản các mùa đó.
VERSIONS = {'el': 4, 'eternal': 2, 'prime': 2, 'tsubasa': 2, 'ch': 2, 'up26': 2, 'live': 2, 'naruto': 2, 'tkl': 2, 'ty26': 3, 'ml': 2, 'my': 2, 'db': 2,
            'stellar': 2, 'uc': 2, 'wg': 2, 'spt': 2, 'ptg': 2, 'hr26': 2,
            'amb': 2, 'bdo': 2, 'bld': 2, 'boe21': 2, 'btb': 2, 'cap': 2, 'cc': 2, 'chelsea': 2, 'cu': 2, 'dc': 2, 'dcb': 2, 'ebs': 2,
            'ep24': 2, 'fa': 2, 'gru': 2, 'hg': 2, 'hr24': 2, 'hr25': 2, 'hw23': 2, 'jnm': 2, 'juventus': 2, 'ld': 2, 'le': 2, 'ln': 2,
            'lol': 2, 'mdl': 2, 'origin': 2, 'prm': 2, 'rtn': 2, 'spl': 2, 'ut': 2, 'wb': 2, 'ws': 2}
STD = (CELL_W * 2, CELL_H * 2)
# Khung mùa ảnh động (WebP động dựng sẵn, chép nguyên file): ICON TM và INFINITE PRIME từ scripts/make-itm-badge.py (người dùng 2026-11-30), EL (2026-12-01).
ANIMATED = {tier: os.path.join(ROOT, 'scripts', 'data', f'{tier}-badge-anim.webp') for tier in ('eternal', 'prime', 'el', 'my', 'pxr', 'bluelock')}
# BLUE LOCK (2026-12-23): khung mùa động 76×60 dựng sẵn (outputs/BlueLock-khung-mua-76x60.webp), chép bởi scripts/import-bluelock.py.
# PXR (PHOENIX RISING, 2026-12-15): khung mùa động từ outputs/Phoenix.webp người dùng gửi, dựng bởi scripts/import-pxr.py (không phải make-itm-badge.py).
# Huy hiệu có góc bo trong suốt: giữ kênh alpha (DR, người dùng gửi 2026-11-30).
KEEP_ALPHA = {'dr'}


def from_sheet(sheet, cell):
    row, col = map(int, cell.split('.'))
    x, y = COLS[col - 1], ROWS[row - 1]
    return sheet.crop((x, y, x + CELL_W, y + CELL_H))


def from_pack(art, box):
    path = next(p for p in (os.path.join(ASSETS, art + ext) for ext in ('.png', '.webp')) if os.path.exists(p))
    crop = Image.open(path).convert('RGB').crop(box)
    return crop.resize((round(crop.width * CELL_H * 2 / crop.height), CELL_H * 2), Image.LANCZOS)


sheet = Image.open(SHEET).convert('RGB')
os.makedirs(os.path.join(ASSETS, 'seasons'), exist_ok=True)
badges = {tier: from_sheet(sheet, cell) for tier, cell in TIER_CELLS.items()}
badges.update({tier: from_pack(*source) for tier, source in PACK_CROPS.items()})
for tier, path in FILE_BADGES.items():
    im = Image.open(path).convert('RGBA' if tier in KEEP_ALPHA else 'RGB')
    badges[tier] = im.resize((round(im.width * CELL_H * 2 / im.height), CELL_H * 2), Image.LANCZOS)
rules = []
for tier, image in badges.items():
    name = f'{tier}-v{VERSIONS[tier]}' if tier in VERSIONS else tier
    out = os.path.join(ASSETS, 'seasons', name + '.webp')
    if tier in ANIMATED:
        anim = Image.open(ANIMATED[tier])
        if anim.size == STD: shutil.copyfile(ANIMATED[tier], out)
        else:
            frames, durations = [], []
            for k in range(anim.n_frames):
                anim.seek(k); frames.append(anim.convert('RGBA').resize(STD, Image.LANCZOS)); durations.append(anim.info.get('duration', 66))
            frames[0].save(out, save_all=True, append_images=frames[1:], duration=durations, loop=0, quality=90, method=6)
    else:
        if image.size != (CELL_W, CELL_H) and image.size != STD: image = image.resize(STD, Image.LANCZOS)
        image.save(out, lossless=True)
    rules.append(f'.season-tag-{tier}{{--season-img:url(/assets/seasons/{name}.webp)}}')

css = """/* Tạo bởi scripts/season-badges.py, đừng sửa tay. Nhãn mùa hiện bằng ảnh khung mùa; chữ trong suốt giữ lại cho trình đọc màn hình.
   Nạp trước squad.css để các luật ẩn nhãn (display:none) ở màn hẹp vẫn thắng; các thuộc tính khác dùng !important vì nhiều màn chỉnh cỡ / viền riêng. */
.squad-season{display:inline-block;vertical-align:middle}
.squad-season,.season-badge{width:2.1em;height:1.65em;padding:0!important;border:0!important;border-radius:2px;background:var(--season-img) center/contain no-repeat!important;color:transparent!important;text-shadow:none!important;overflow:hidden;white-space:nowrap;box-sizing:border-box}
""" + '\n'.join(rules) + '\n'
open(os.path.join(ROOT, 'src', 'season-badges.css'), 'w', encoding='utf8', newline='\n').write(css)
print(len(badges), 'mua')
