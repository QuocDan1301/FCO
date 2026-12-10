r"""Nhập tài nguyên mùa DB (DRAGON BALL, mùa độc quyền TFC VIP) — người dùng gửi 2026-12-09, cầu thủ thêm sau. Ảnh nguồn không bị sửa.
Cách chạy: python scripts/import-db.py <thư mục nguồn>   (nguồn hiện ở D:\FCOvv-tmp\db\src)
Thư mục nguồn:
  pack.png    — ảnh gói (áo đấu cam, rồng thần, 1045×1505, nền trong suốt) → db-back.png / .webp, cắt sát rồi phóng lên 1696 rộng
  tunnel.png  — nền hầm mở thẻ (rồng + dải ngọc rồng, 1351×758)            → db-tunnel.webp (1672 rộng)
  logo.png    — chữ DRAGON BALL (logo người dùng đổi 2026-12-09, đã tách nền trắng; logo cũ DRAGON BALL Z ở logo-dbz-old.png)
                → huy hiệu đội db-team.webp (đặt giữa ô vuông) + in đè lên chỗ logo DRAGON BALL Z của khung thẻ
  badge.webp  — huy hiệu mùa (mây vàng trong khung vàng, 2496×1664)         → scripts/data/db-badge.png, scripts/season-badges.py tạo seasons/db.webp
  frame.png   — khung thẻ trống (rồng thần quấn khung, ô lương lục giác,
                logo TFC VIP + DRAGON BALL Z, dải 7 viên ngọc rồng)           → scripts/data/db-frame.png, khung dựng mọi thẻ DB
  art/art-<id>.png — ảnh nhân vật + cầu thủ nền trong suốt (người dùng gửi 2026-12-09), thông tin ở scripts/data/db.csv
                → public/assets/db-<id>-card.webp, miniface portraits/custom/db-<tên>.webp, src/dbPlayers.ts, src/db-cards.css
"""
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'public' / 'assets'
SRC = Path(sys.argv[1])
PACK_W = 1696


def trim(im, pad=0):
    box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    im = im.crop(box)
    if pad:
        canvas = Image.new('RGBA', (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
        canvas.paste(im, (pad, pad))
        im = canvas
    return im


# Ảnh gói: cắt sát phần thẻ rồi phóng lên khổ 1696 rộng (compose-pack đo hộp tiêu đề / huy hiệu theo khổ này).
pack = trim(Image.open(SRC / 'pack.png').convert('RGBA'))
pack = pack.resize((PACK_W, round(pack.height * PACK_W / pack.width)), Image.Resampling.LANCZOS)
pack.save(ASSETS / 'db-back.png')
pack.save(ASSETS / 'db-back.webp', quality=92, method=6)

tunnel = Image.open(SRC / 'tunnel.png').convert('RGB')
tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), Image.Resampling.LANCZOS).save(ASSETS / 'db-tunnel.webp', quality=94)

logo = trim(Image.open(SRC / 'logo.png').convert('RGBA'))
logo = logo.resize((1200, round(logo.height * 1200 / logo.width)), Image.Resampling.LANCZOS)
# Huy hiệu đội (thẻ DB in logo mùa thay logo CLB như NARUTO / MY): chữ DRAGON BALL Z đặt giữa ô vuông trong suốt.
side = max(logo.size)
crest = Image.new('RGBA', (side, side), (0, 0, 0, 0))
crest.paste(logo, ((side - logo.width) // 2, (side - logo.height) // 2), logo)
crest = crest.resize((600, 600), Image.Resampling.LANCZOS)
crest.save(ASSETS / 'db-team.webp', quality=92, method=6)

# Huy hiệu mùa: ảnh chữ nhật kín (không nền trong suốt), thu về 600 rộng — chỉ là nguồn, season-badges.py thu nhỏ vào seasons/db.webp.
badge = Image.open(SRC / 'badge.webp').convert('RGBA')
badge = badge.resize((600, round(badge.height * 600 / badge.width)), Image.Resampling.LANCZOS)
badge.save(ROOT / 'scripts' / 'data' / 'db-badge.png')

shutil.copyfile(SRC / 'frame.png', ROOT / 'scripts' / 'data' / 'db-frame.png')
print('pack', pack.size, 'logo', logo.size, 'badge', badge.size)

# ===== Thẻ cầu thủ (2026-12-09): dựng từ khung trống + ảnh nhân vật / cầu thủ (art/art-<id>.png), thông tin ở scripts/data/db.csv =====
# Toạ độ đo trên khung gốc 1052×1494 (giữ cả rồng thò ra ngoài), thẻ xuất co về CARD_W rộng.
# Ảnh chỉ hiện ở chỗ nền trời xanh của khung (SKY): viền vàng, rồng, tia sét, ô lục giác, logo TFC VIP + DRAGON BALL Z, dải ngọc vẫn nằm trên ảnh.
# Bố cục theo ảnh mẫu người dùng gửi 2026-12-09 (thẻ Cristiano Ronaldo): ảnh nhân vật + cầu thủ gọn trong ô ART_BOX bên phải cột trái,
# đáy cắt ngang ngang ô cấp; cột trái OVR (HTML, vàng sáng) · vị trí (vàng, ánh sáng) · lương trong lục giác · ô cấp xám (HTML, hiện cả +1);
# dưới ảnh là nền trời: tên (HTML, vàng kem, huy hiệu mùa phía trước) căn giữa, rồi hàng cờ · logo TFC VIP · DRAGON BALL Z (logo in sẵn).
import csv
import json
import re
import unicodedata

import cv2
import numpy as np
from PIL import ImageDraw, ImageFont

CARD_W = 560
PANEL = (160, 268, 892, 1166)            # trong khung vàng
ART_BOX, ART_FADE = (302, 440, 882, 890), 3  # ảnh co vừa ô (đáy chạm y 890, giữa theo chiều ngang), đáy cắt gọn
COL_X = 252                              # tâm cột trái (tâm ô lục giác)
OVR_CAP_TOP, OVR_CAP = 436, 63           # mép trên / cao chữ số OVR (HTML)
POS_TOP, POS_CAP, WAGE_TOP, WAGE_CAP = 536, 47, 642, 36
LEVEL_BOX = (170, 810, 302, 890)
FLAG_BOX = (349, 1052, 445, 1116)
NAME_X0, NAME_X1, NAME_BASE = 175, 880, 985
FLAGS_DIR = Path(r'D:\FCOvv-tmp\ch\flags')
CUSTOM = ASSETS / 'portraits' / 'custom'
ROWS = list(csv.DictReader((ROOT / 'scripts/data/db.csv').open(encoding='utf-8'), delimiter='|'))

frame = Image.open(SRC / 'frame.png').convert('RGBA')
W0, H0 = frame.size
# Đổi logo trên khung (người dùng 2026-12-09 "thay logo thành này"): xoá chữ DRAGON BALL Z + dải sao in sẵn (vá nền trời bằng inpaint),
# rồi đặt logo DRAGON BALL mới (logo.png) vào cùng chỗ, cao bằng logo TFC VIP bên cạnh.
OLD_LOGO_BOX = (576, 1056, 792, 1124)
NEW_LOGO_BOX = (585, 1050, 788, 1130)    # vùng đặt logo mới (co vừa, căn giữa)
_f = np.array(frame)
_m = np.zeros(_f.shape[:2], np.uint8)
_x0, _y0, _x1, _y1 = OLD_LOGO_BOX
_r, _g, _b = (_f[_y0:_y1, _x0:_x1, i].astype(int) for i in range(3))
_m[_y0:_y1, _x0:_x1] = ~((_b > _r + 25) & (_b >= _g - 5)) * 255     # mọi điểm không phải trời xanh trong hộp
_m = cv2.dilate(_m.astype(np.uint8), np.ones((7, 7), np.uint8))
_rgb = cv2.inpaint(cv2.cvtColor(_f[..., :3], cv2.COLOR_RGB2BGR), _m, 9, cv2.INPAINT_TELEA)
_f[..., :3] = cv2.cvtColor(_rgb, cv2.COLOR_BGR2RGB)
frame = Image.fromarray(_f)
_logo = trim(Image.open(SRC / 'logo.png').convert('RGBA'))
_s = min((NEW_LOGO_BOX[2] - NEW_LOGO_BOX[0]) / _logo.width, (NEW_LOGO_BOX[3] - NEW_LOGO_BOX[1]) / _logo.height)
_logo = _logo.resize((round(_logo.width * _s), round(_logo.height * _s)), Image.Resampling.LANCZOS)
frame.alpha_composite(_logo, (round((NEW_LOGO_BOX[0] + NEW_LOGO_BOX[2] - _logo.width) / 2), round((NEW_LOGO_BOX[1] + NEW_LOGO_BOX[3] - _logo.height) / 2)))
base = np.array(frame).astype(float)
f = base.astype(int)
sky = ((f[..., 2] > f[..., 0] + 25) & (f[..., 2] >= f[..., 1] - 5) & (f[..., 3] > 200)).astype(np.uint8)
inside = np.zeros_like(sky)
inside[PANEL[1]:PANEL[3], PANEL[0]:PANEL[2]] = 1
sky = cv2.GaussianBlur(cv2.morphologyEx(sky * inside * 255, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), (3, 3), 0).astype(float) / 255


def soft(draw, blur):
    m = np.zeros((H0, W0), np.uint8)
    draw(m)
    return cv2.GaussianBlur(m, (0, 0), blur).astype(float) / 255




def bahn(size, var):
    f = ImageFont.truetype('bahnschrift.ttf', size)
    f.set_variation_by_name(var)
    return f


def text_cap(draw, cx, top, cap, s, var, fill, stroke=0):
    """Vẽ chữ s căn giữa theo cx, mép trên chữ hoa ở top, cao chữ hoa = cap px."""
    size = cap * 2
    for _ in range(3):
        b = draw.textbbox((0, 0), 'H', font=bahn(size, var))
        size = max(8, round(size * cap / (b[3] - b[1])))
    f = bahn(size, var)
    hb = draw.textbbox((0, 0), 'H', font=f)
    draw.text((cx - draw.textlength(s, font=f) / 2, top - hb[1]), s, font=f, fill=fill, stroke_width=stroke, stroke_fill=(10, 14, 30, 230))


def glow_text(card, cx, top, cap, s, var, fill, glow=(255, 196, 60), radius=9, strength=.75):
    """Chữ có quầng sáng (như OVR / vị trí trong ảnh mẫu): vẽ chữ lên lớp riêng, làm mờ thành quầng rồi vẽ chữ rõ lên trên."""
    layer = Image.new('RGBA', card.size, (0, 0, 0, 0))
    text_cap(ImageDraw.Draw(layer), cx, top, cap, s, var, glow + (255,))
    a = np.array(layer.getchannel('A')).astype(float)
    halo = cv2.GaussianBlur(a, (0, 0), radius) * strength
    halo_img = Image.new('RGBA', card.size, glow + (0,))
    halo_img.putalpha(Image.fromarray(np.clip(halo, 0, 255).astype(np.uint8)))
    card.alpha_composite(halo_img)
    text_cap(ImageDraw.Draw(card), cx, top, cap, s, var, fill)


def load_art(pid):
    art = trim(Image.open(SRC / 'art' / f'art-{pid}.png').convert('RGBA'))
    return art


def build_card(row):
    art = load_art(row['id'])
    s = min((ART_BOX[2] - ART_BOX[0]) / art.width, (ART_BOX[3] - ART_BOX[1]) / art.height)
    art = art.resize((round(art.width * s), round(art.height * s)), Image.Resampling.LANCZOS)
    a = np.array(art).astype(float)
    a[..., 3] *= np.clip(np.arange(art.height)[::-1] / ART_FADE, 0, 1)[:, None]
    x, y = round((ART_BOX[0] + ART_BOX[2]) / 2 - art.width / 2), ART_BOX[3] - art.height
    cut = max(0, -x)
    x = max(0, x)
    a = a[:, cut:cut + W0 - x]
    layer = np.zeros((H0, W0, 4))
    layer[y:y + a.shape[0], x:x + a.shape[1]] = a
    al = layer[..., 3:] / 255 * sky[..., None]
    out = base.copy()
    out[..., :3] = base[..., :3] * (1 - al) + layer[..., :3] * al
    card = Image.fromarray(out.clip(0, 255).astype(np.uint8))
    glow_text(card, COL_X, POS_TOP, POS_CAP, row['pos'], 'SemiBold Condensed', (246, 214, 98, 255))
    glow_text(card, COL_X, WAGE_TOP, WAGE_CAP, row['wage'], 'Bold Condensed', (255, 240, 200, 255), radius=6, strength=.5)
    flag = Image.open(FLAGS_DIR / f"{row['flag']}.png").convert('RGBA')
    card.alpha_composite(flag.resize((FLAG_BOX[2] - FLAG_BOX[0], FLAG_BOX[3] - FLAG_BOX[1]), Image.Resampling.LANCZOS), FLAG_BOX[:2])
    return card.resize((CARD_W, round(H0 * CARD_W / W0)), Image.Resampling.LANCZOS)


def slug(name):
    s = unicodedata.normalize('NFD', name.lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def miniface(row, side=240):
    """Miniface = cả ảnh nhân vật + cầu thủ, canh đáy giữa ô vuông (như NARUTO)."""
    art = load_art(row['id'])
    art.thumbnail((side, side), Image.Resampling.LANCZOS)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(art, ((side - art.width) // 2, side - art.height), art)
    return sq


# Xem thử: python scripts/import-db.py <nguồn> --preview <thư mục ra> <id,id,...> → chỉ dựng các thẻ đó ra PNG, không ghi gì vào dự án.
if len(sys.argv) > 4 and sys.argv[2] == '--preview':
    for row in ROWS:
        if row['id'] in sys.argv[4].split(','):
            build_card(row).save(Path(sys.argv[3]) / f"db-{row['id']}.png")
    sys.exit(0)

custom_file = ROOT / 'src' / 'minifaces-custom.json'
custom_text = custom_file.read_text(encoding='utf-8')
custom = json.loads(custom_text)
players = []
for row in ROWS:
    pid = int(row['id'])
    path = f'/assets/db-{pid}-card.webp'
    build_card(row).save(ASSETS / Path(path).name, quality=90, method=6)
    mid = f'db-{slug(row["name"])}'
    miniface(row).save(CUSTOM / f'{mid}.webp', quality=90, method=6)
    custom['items'][mid] = {'person': f"{row['name']}|{row['nation']}", 'label': 'DB'}
    players.append(dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'], club=row['club'],
                        tier='db', wage=int(row['wage']), cardFace=path, teamLogo='/assets/db-team.webp'))
    print(pid, row['name'])
nl = '\r\n' if '\r\n' in custom_text else '\n'
custom_file.write_text(json.dumps(custom, ensure_ascii=False, indent=1).replace('\n', nl) + nl, encoding='utf-8', newline='')

W, H = W0, H0
pct = lambda v, n: f'{v / n * 100:.2f}%'
css = ['/* DB (DRAGON BALL): tạo bởi scripts/import-db.py. Thẻ dựng từ khung trống (rồng thần) + ảnh nhân vật / cầu thủ; OVR / tên / cấp vẽ bằng HTML. */',
       '.rarity-dot.db{background:#ff8a1f}',
       f'.player-card.face-art.season-db{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-db>.face-art-img{filter:drop-shadow(0 0 6px #ffc63a40)}',
       # Roboto Condensed: mép trên chữ số cách đỉnh hộp (line-height 1) ≈ .19em, cao chữ số ≈ .71em.
       f'.season-db .face-art-ovr{{left:{pct(COL_X - 100, W)};top:{pct(OVR_CAP_TOP - OVR_CAP / .71 * .19, H)};width:{pct(200, W)};font-size:{OVR_CAP / .71 / W * 100:.2f}cqw;color:#ffe48f;background:none;transform:none;text-align:center;letter-spacing:-.01em;line-height:1;text-shadow:0 0 .14em #ffc23ccc,0 0 .32em #ffb0207a,0 .03em .06em #0009}}',
       f'.season-db .face-art-level{{left:{pct(LEVEL_BOX[0], W)};top:{pct(LEVEL_BOX[1], H)};width:{pct(LEVEL_BOX[2] - LEVEL_BOX[0], W)};height:{pct(LEVEL_BOX[3] - LEVEL_BOX[1], H)};transform:none;object-fit:fill}}',
       f'.season-db{{--name-size:5.55cqw;--name-color:#f6e3a0;--nx:{pct(NAME_X0, W)};--nw:{pct(NAME_X1 - NAME_X0, W)};--ny:{pct(NAME_BASE, H)}}}',
       '.season-db .face-art-name{height:1.62em;text-align:center;text-shadow:0 0 .2em #ffc23c66,0 .04em .1em #000c}',
       '.season-db .face-art-name.is-long{text-align:left}',
       '.season-db .face-art-name>b::before{content:"";display:inline-block;width:1.98em;height:1.33em;margin-right:.2em;vertical-align:-.36em;background:url(/assets/seasons/db.webp) center/100% 100% no-repeat}',
       '[data-tone=db]{--shop-tone:#ff8a1f;--shop-tone2:#123a7a}',
       '.season-tag-db{color:#ffc63a}',
       '.reveal-db .reveal-panel{--led:#ffc63a;--led2:#0b1d3f;border-color:#ff8a1f66}',
       '.reveal-db .reveal-stats dt{color:#ffffff}',
       '.reveal-db .reveal-podium{background:linear-gradient(180deg,#123a7a,#071226);border-top-color:#ffc63a}',
       '.reveal-db .reveal-podium span{color:#ffffff}']
(ROOT / 'src/db-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')

lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Mùa DB (DRAGON BALL, độc quyền TFC VIP): thứ tự theo scripts/data/db.csv; tạo bởi scripts/import-db.py, đừng sửa tay.',
         'export const dbPlayers: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/dbPlayers.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
print(f'{len(players)} the DB')
