"""Nhập mùa TKL (THREE KINGDOMS LEGEND, người dùng 2026-11-25). Ảnh nguồn không bị sửa.
Cách chạy: python scripts/import-tkl.py <thư mục nguồn>   (nguồn hiện ở D:/FCOvv-tmp/tkl/src)
  card-<id>.png — ảnh thẻ hoàn chỉnh chụp trên nền kem (thông tin ở scripts/data/tkl.csv): tách nền, canh thẳng hàng theo mảng đỏ góc trên
                  (5 ảnh cùng tỉ lệ, chỉ lệch vị trí), phóng x2 → tkl-<id>-card.webp; xoá OVR, vị trí chữ Trung, tên chữ Trung; vẽ lại vị trí chữ Latinh.
                  Giữ: ô lương lục giác, ô cấp "1", nhãn 三國 trước tên, hàng cờ · FC · logo mùa. OVR / tên / cấp vẽ bằng HTML (tkl-cards.css).
  pack.png   — ảnh gói (áo đấu, nền trắng) → tkl-back.png / .webp 1696 rộng; nhãn 三國 cắt từ ảnh gói → scripts/data/tkl-badge.png (huy hiệu mùa)
  tunnel.png — nền hầm mở thẻ → tkl-tunnel.webp 1672 rộng
  logo.png   — khiên THREE KINGDOMS LEGEND → tkl-team.png / .webp (logo đội, đặt giữa ô vuông)
"""
import csv, json, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'public' / 'assets'
SRC = Path(sys.argv[1])
ROWS = list(csv.DictReader((ROOT / 'scripts/data/tkl.csv').open(encoding='utf-8'), delimiter='|'))


def remove_bg(im, tol=16, ref=None):
    """Xoá nền phẳng (kem / trắng) nối từ mép ảnh; giữ alpha sẵn có."""
    a = np.array(im.convert('RGBA'))
    rgb = a[..., :3].astype(int); h, w = rgb.shape[:2]
    ref = np.array(ref if ref is not None else rgb[1, 1], int)
    near = (np.abs(rgb - ref).max(axis=2) <= tol) | (a[..., 3] < 10)
    n, lab = cv2.connectedComponents(near.astype(np.uint8), connectivity=4)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])).tolist()) - {0}
    bg = np.isin(lab, list(edge)) & near
    alpha = np.minimum(a[..., 3], np.where(bg, 0, 255)).astype(np.uint8)
    alpha = cv2.GaussianBlur(cv2.erode(alpha, np.ones((2, 2), np.uint8)), (3, 3), 0)
    a[..., 3] = alpha
    return Image.fromarray(a)


def anchor(im):
    """Góc trên trái mảng đỏ lớn nhất (vùng OVR) — cùng cỡ 111x123 ở mọi ảnh, dùng để canh thẳng hàng."""
    a = np.array(im.convert('RGB')).astype(int)
    red = ((a[..., 0] > 140) & (a[..., 0] - a[..., 1] > 60) & (a[..., 0] - a[..., 2] > 60)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(red, 8)
    k = 1 + int(np.argmax(st[1:, 4]))
    return int(st[k, 0]), int(st[k, 1])


def font(size, var):
    f = ImageFont.truetype(r'C:\Windows\Fonts\bahnschrift.ttf', size)
    f.set_variation_by_name(var)
    return f


def inpaint(im, mask, r=4):
    rgb = cv2.cvtColor(np.array(im.convert('RGB')), cv2.COLOR_RGB2BGR)
    out = cv2.inpaint(rgb, mask, r, cv2.INPAINT_TELEA)
    res = Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGR2RGB)).convert('RGBA')
    res.putalpha(im.getchannel('A'))
    return res


# Khổ chung (toạ độ x1, mảng đỏ góc trên đặt tại (63, 47)); ảnh ra phóng x2.
AX, AY, CW, CH, S = 63, 47, 274, 328, 2
OVR_BOX = (62, 78, 105, 106)          # số OVR in sẵn (vàng sáng)
POS_BOX = (62, 108, 108, 128)         # vị trí chữ Trung (vàng sáng) → vẽ lại chữ Latinh
WAGE_BOX = (70, 137, 97, 165)         # ô lục giác lương (giữ)
LEVEL_BOX = (60, 202, 107, 231)       # ô cấp xám "1" (giữ; ảnh cấp HTML phủ lên từ +2)
LABEL_BOX = (88, 242, 113, 260)       # nhãn 三國 (giữ)
NAME_BOX = (115, 238, 212, 264)       # tên chữ Trung (xoá)
POS_CX, POS_TOP, POS_CAP = 83.5, 112, 11   # vị trí: tâm x, đỉnh chữ hoa, cao chữ hoa (x1)

players = []
for row in ROWS:
    pid = int(row['id'])
    src = remove_bg(Image.open(SRC / f'card-{pid}.png').convert('RGBA'), ref=(243, 243, 238))
    ax, ay = anchor(src)
    canvas = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    layer = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    layer.paste(src, (AX - ax, AY - ay))
    canvas = Image.alpha_composite(canvas, layer)
    card = canvas.resize((CW * S, CH * S), Image.Resampling.LANCZOS)
    a = np.array(card).astype(int)
    mask = np.zeros(a.shape[:2], np.uint8)
    for (x0, y0, x1, y1) in (OVR_BOX, POS_BOX, NAME_BOX):
        X0, Y0, X1, Y1 = x0 * S, y0 * S, x1 * S, y1 * S
        r, g, b = a[Y0:Y1, X0:X1, 0], a[Y0:Y1, X0:X1, 1], a[Y0:Y1, X0:X1, 2]
        mask[Y0:Y1, X0:X1] = ((r > 190) & (g > 140) & (g - b > 20)).astype(np.uint8) * 255   # chữ vàng kem sáng hơn nền đỏ
    mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
    card = inpaint(card, mask, 5)
    d = ImageDraw.Draw(card)
    size = POS_CAP * S * 2
    for _ in range(3):
        f = font(size, 'Bold SemiCondensed'); hb = d.textbbox((0, 0), 'H', font=f); size = max(8, round(size * POS_CAP * S / (hb[3] - hb[1])))
    f = font(size, 'Bold SemiCondensed'); hb = d.textbbox((0, 0), 'H', font=f); w = d.textlength(row['pos'], font=f)
    d.text((POS_CX * S - w / 2, POS_TOP * S - hb[1]), row['pos'], font=f, fill=(244, 214, 148, 255), stroke_width=1, stroke_fill=(90, 20, 10, 160))
    path = f'/assets/tkl-{pid}-card.webp'
    card.save(ASSETS / Path(path).name, quality=92, method=6)
    players.append(dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'], club=row['club'],
                        tier='tkl', wage=int(row['wage']), cardFace=path, teamLogo='/assets/tkl-team.webp'))

# Ảnh gói: tách nền trắng, cắt sát, phóng 1696 rộng (khổ chung, compose-pack đo theo khổ này).
pack = remove_bg(Image.open(SRC / 'pack.png'), tol=10, ref=(255, 255, 255))
Image.open(SRC / 'pack.png').convert('RGB').crop((93, 551, 150, 598)).save(ROOT / 'scripts' / 'data' / 'tkl-badge.png')
pack = pack.crop(pack.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
pack = pack.resize((1696, round(pack.height * 1696 / pack.width)), Image.Resampling.LANCZOS)
pack.save(ASSETS / 'tkl-back.png'); pack.save(ASSETS / 'tkl-back.webp', quality=92, method=6)
tunnel = Image.open(SRC / 'tunnel.png').convert('RGB')
tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), Image.Resampling.LANCZOS).save(ASSETS / 'tkl-tunnel.webp', quality=94)
logo = Image.open(SRC / 'logo.png').convert('RGBA')
logo = logo.crop(logo.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox())
sq = max(logo.size); team = Image.new('RGBA', (sq, sq), (0, 0, 0, 0)); team.alpha_composite(logo, ((sq - logo.width) // 2, (sq - logo.height) // 2))
team.save(ASSETS / 'tkl-team.png'); team.save(ASSETS / 'tkl-team.webp', quality=92, method=6)

W, H = CW * S, CH * S
pct = lambda v, n: f'{v * S / n * 100:.2f}%'
css = ['/* TKL (THREE KINGDOMS LEGEND): tạo bởi scripts/import-tkl.py. Ảnh thẻ người dùng gửi (đã xoá OVR, vị trí, tên chữ Trung); OVR / tên / cấp vẽ bằng HTML. */',
       '.rarity-dot.tkl{background:#d8452a}',
       f'.player-card.face-art.season-tkl{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-tkl>.face-art-img{filter:drop-shadow(0 0 5px #d8452a33)}',
       '.season-tkl[data-level="1"] .face-art-level{visibility:hidden}',
       f'.season-tkl .face-art-ovr{{left:{pct((OVR_BOX[0] + OVR_BOX[2]) / 2, W)};top:{pct(OVR_BOX[1] - 4, H)};font-size:10.4cqw;color:#f4d694;letter-spacing:-.01em;text-shadow:0 .03em .1em #3a0a0499}}',
       f'.season-tkl .face-art-level{{left:{pct(LEVEL_BOX[0], W)};top:{pct(LEVEL_BOX[1], H)};width:{pct(LEVEL_BOX[2] - LEVEL_BOX[0], W)};height:{pct(LEVEL_BOX[3] - LEVEL_BOX[1], H)};transform:none;object-fit:fill}}',
       f'.season-tkl{{--name-size:6.4cqw;--name-color:#f4d694;--nx:{pct(NAME_BOX[0] + 1, W)};--nw:{pct(NAME_BOX[2] - NAME_BOX[0] - 2, W)};--ny:{pct(NAME_BOX[3] - 3, H)}}}',
       '.season-tkl .face-art-name{text-align:left;text-shadow:0 .05em .14em #000c}',
       '[data-tone=tkl]{--shop-tone:#d8452a;--shop-tone2:#3a0a06}',
       '.season-tag-tkl{color:#f4b060}',
       '.reveal-tkl .reveal-panel{--led:#f4c060;--led2:#2a0806;border-color:#d8452a66}',
       '.reveal-tkl .reveal-stats dt{color:#ffffff}',
       '.reveal-tkl .reveal-podium{background:linear-gradient(180deg,#6a1a10,#24070a);border-top-color:#f4c060}',
       '.reveal-tkl .reveal-podium span{color:#ffffff}']
(ROOT / 'src/tkl-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')
lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Mùa TKL (THREE KINGDOMS LEGEND): thứ tự theo scripts/data/tkl.csv; tạo bởi scripts/import-tkl.py, đừng sửa tay.',
         'export const tklPlayers: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/tklPlayers.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
print(f'{len(players)} the TKL', 'pack', pack.size)
