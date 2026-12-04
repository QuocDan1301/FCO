"""Nhập mùa ML (MYTHICAL LEGEND, người dùng 2026-12-04: "chỉ có 1 cầu thủ là G.Bale"). Ảnh nguồn không bị sửa.
Cách chạy: python scripts/import-ml.py <thư mục nguồn>   (nguồn hiện ở D:/FCOvv-tmp/ml/src)
  card-bale.png — ảnh thẻ hoàn chỉnh 208×290 (nền đã trong suốt; thông tin ở scripts/data/ml.csv): đặt giữa khổ 252×274 (thân thẻ cao ≈ bề rộng
                  khung như các mùa khác), phóng x3 → ml-<id>-card.webp; xoá OVR, vị trí chữ Trung (chữ đen), tên chữ Trung (chữ kem); vẽ lại
                  vị trí chữ Latinh. Giữ: ô lương lục giác, ô cấp "1", nhãn 神话 trước tên, hàng cờ · FC · logo mùa. OVR / tên / cấp vẽ bằng HTML (ml-cards.css).
  pack.png   — ảnh gói 422×660 (nền trong suốt) → ml-back.png / .webp phóng x2; nhãn 神话 góc dưới trái ảnh gói → scripts/data/ml-badge.png (huy hiệu mùa,
               nét hơn ảnh nhãn 48×45 gửi riêng); huy hiệu tròn 神 trên áo → ml-team.png / .webp (logo đội, nét hơn ảnh logo 64×64 gửi riêng)
  tunnel.png — nền hầm mở thẻ → ml-tunnel.webp 1672 rộng
"""
import csv, json, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'public' / 'assets'
SRC = Path(sys.argv[1])
ROWS = list(csv.DictReader((ROOT / 'scripts/data/ml.csv').open(encoding='utf-8'), delimiter='|'))
CARD_FILES = {4684: 'card-bale.png'}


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


# Khổ chung (toạ độ x1 của khổ 252×274): ảnh nguồn dán lệch (DX, DY) để thân thẻ 156×250 nằm giữa; ảnh ra phóng x3.
DX, DY, CW, CH, S = 24, -12, 252, 274, 3
box = lambda x0, y0, x1, y1: (x0 + DX, y0 + DY, x1 + DX, y1 + DY)   # hộp đo trên ảnh nguồn → khổ chung
OVR_BOX = box(31, 62, 76, 93)          # số OVR in sẵn (đen)
POS_BOX = box(32, 93, 71, 111)         # vị trí chữ Trung (đen) → vẽ lại chữ Latinh
LEVEL_BOX = box(29, 177, 72, 203)      # ô cấp xám "1" (giữ; ảnh cấp HTML phủ lên từ +2)
LABEL_BOX = box(71, 212, 93, 230)      # nhãn 神话 (giữ)
NAME_BOX = box(96, 210, 136, 233)      # tên chữ Trung (kem, xoá)
NAME_RIGHT = 174 + DX                  # mép trong viền phải
OVR_CX, OVR_CY, OVR_PX = 53.5 + DX, 77.75 + DY, 29     # số OVR HTML: tâm x, tâm y chữ số, cỡ chữ (x1)
POS_CX, POS_TOP, POS_CAP = 51.5 + DX, 97 + DY, 9.5     # vị trí: tâm x, đỉnh chữ hoa, cao chữ hoa (x1)
NAME_CY, NAME_PX = 221.5 + DY, 14.5
INK = (26, 13, 8)

players = []
for row in ROWS:
    pid = int(row['id'])
    src = Image.open(SRC / CARD_FILES[pid]).convert('RGBA')
    canvas = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    canvas.paste(src, (DX, DY))
    card = canvas.resize((CW * S, CH * S), Image.Resampling.LANCZOS)
    a = np.array(card).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mask = np.zeros(a.shape[:2], np.uint8)
    dark = r < 150                                   # chữ đen trên nền cam sáng
    cream = (r > 150) & (g > 105) & (b > 60)         # chữ kem trên nền đỏ sẫm
    for (x0, y0, x1, y1), hit in ((OVR_BOX, dark), (POS_BOX, dark), (NAME_BOX, cream)):
        X0, Y0, X1, Y1 = x0 * S, y0 * S, x1 * S, y1 * S
        mask[Y0:Y1, X0:X1] = hit[Y0:Y1, X0:X1].astype(np.uint8) * 255
    mask = cv2.dilate(mask, np.ones((9, 9), np.uint8))
    card = inpaint(card, mask, 7)
    d = ImageDraw.Draw(card)
    size = POS_CAP * S * 2
    for _ in range(3):
        f = font(size, 'Bold SemiCondensed'); hb = d.textbbox((0, 0), 'H', font=f); size = max(8, round(size * POS_CAP * S / (hb[3] - hb[1])))
    f = font(size, 'Bold SemiCondensed'); hb = d.textbbox((0, 0), 'H', font=f); w = d.textlength(row['pos'], font=f)
    d.text((POS_CX * S - w / 2, POS_TOP * S - hb[1]), row['pos'], font=f, fill=INK + (255,))
    path = f'/assets/ml-{pid}-card.webp'
    card.save(ASSETS / Path(path).name, quality=94, method=6)
    players.append(dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'], club=row['club'],
                        tier='ml', wage=int(row['wage']), cardFace=path, teamLogo='/assets/ml-team.webp'))

# Ảnh gói: cắt sát vùng đục, phóng x2 (compose-pack 'ml' đo theo khổ này).
PS = 2
raw = Image.open(SRC / 'pack.png').convert('RGBA')
bb = raw.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
BADGE = (51, 510, 120, 577)             # nhãn 神话 góc dưới trái (toạ độ ảnh gói gốc)
raw.convert('RGB').crop(BADGE).resize(((BADGE[2] - BADGE[0]) * 2, (BADGE[3] - BADGE[1]) * 2), Image.Resampling.LANCZOS).save(ROOT / 'scripts' / 'data' / 'ml-badge.png')
pack = raw.crop(bb)
pack = pack.resize((pack.width * PS, pack.height * PS), Image.Resampling.LANCZOS)
pack.save(ASSETS / 'ml-back.png'); pack.save(ASSETS / 'ml-back.webp', quality=92, method=6)
# Logo đội: huy hiệu tròn 神 trên áo (vòng vàng) — vùng không phải đỏ áo quanh tâm áo; cắt tròn, phóng x3.
pa = np.array(raw).astype(int); X0, Y0, X1, Y1 = 140, 290, 268, 414
sub = pa[Y0:Y1, X0:X1]
jersey = (sub[..., 0] > 110) & (sub[..., 1] < 60) & (sub[..., 2] < 80)
n, lab, st, _ = cv2.connectedComponentsWithStats((~jersey).astype(np.uint8), 8)
k = lab[(Y1 - Y0) // 2, (X1 - X0) // 2]
cx, cy, rad = X0 + st[k, 0] + st[k, 2] / 2, Y0 + st[k, 1] + st[k, 3] / 2 - 1, (st[k, 2] + st[k, 3]) / 4 - 2.6   # bỏ quầng bóng đổ quanh vòng vàng
T = 3; side = int(np.ceil(rad * 2 * T)) + 4
big = raw.resize((raw.width * T, raw.height * T), Image.Resampling.LANCZOS)
ox, oy = round(cx * T - side / 2), round(cy * T - side / 2)
team = big.crop((ox, oy, ox + side, oy + side))
m = Image.new('L', (side * 4, side * 4), 0)
ImageDraw.Draw(m).ellipse([(side / 2 - rad * T + .5) * 4, (side / 2 - rad * T + .5) * 4, (side / 2 + rad * T - .5) * 4, (side / 2 + rad * T - .5) * 4], fill=255)
team.putalpha(m.resize((side, side), Image.Resampling.LANCZOS))
team.save(ASSETS / 'ml-team.png'); team.save(ASSETS / 'ml-team.webp', quality=94, method=6)
tunnel = Image.open(SRC / 'tunnel.png').convert('RGB')
tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), Image.Resampling.LANCZOS).save(ASSETS / 'ml-tunnel.webp', quality=94)

W, H = CW * S, CH * S
px = lambda v: f'{v / CW * 100:.2f}%'
py = lambda v: f'{v / CH * 100:.2f}%'
cqw = lambda v: f'{v / CW * 100:.2f}cqw'
# Roboto Condensed: đỉnh chữ hoa cách mép trên dòng (line-height 1) 0,13em, chữ hoa cao 0,711em → tâm chữ số ở 0,4855em.
css = ['/* ML (MYTHICAL LEGEND): tạo bởi scripts/import-ml.py. Ảnh thẻ người dùng gửi (đã xoá OVR, vị trí, tên chữ Trung); OVR / tên / cấp vẽ bằng HTML. */',
       '.rarity-dot.ml{background:#e2531c}',
       f'.player-card.face-art.season-ml{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-ml>.face-art-img{filter:drop-shadow(0 0 5px #e2531c33)}',
       '.season-ml[data-level="1"] .face-art-level{visibility:hidden}',
       f'.season-ml .face-art-ovr{{left:{px(OVR_CX)};top:{py(OVR_CY - .4855 * OVR_PX)};font-size:{cqw(OVR_PX)};color:#1a0d08;letter-spacing:-.02em;text-shadow:none}}',
       f'.season-ml .face-art-level{{left:{px(LEVEL_BOX[0])};top:{py(LEVEL_BOX[1])};width:{px(LEVEL_BOX[2] - LEVEL_BOX[0])};height:{py(LEVEL_BOX[3] - LEVEL_BOX[1])};transform:none;object-fit:fill}}',
       f'.season-ml{{--name-size:{cqw(NAME_PX)};--name-color:#f3dcae;--nx:{px(NAME_BOX[0] + 3)};--nw:{px(NAME_RIGHT - NAME_BOX[0] - 3)};--ny:{py(NAME_CY + .34 * NAME_PX)}}}',
       '.season-ml .face-art-name{text-align:left;text-shadow:0 .05em .14em #000c}',
       '[data-tone=ml]{--shop-tone:#e2531c;--shop-tone2:#3a0c06}',
       '.season-tag-ml{color:#f4b060}',
       '.reveal-ml .reveal-panel{--led:#f6c25a;--led2:#2a0906;border-color:#e2531c66}',
       '.reveal-ml .reveal-stats dt{color:#ffffff}',
       '.reveal-ml .reveal-podium{background:linear-gradient(180deg,#7a1d0e,#24070a);border-top-color:#f6c25a}',
       '.reveal-ml .reveal-podium span{color:#ffffff}']
(ROOT / 'src/ml-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')
lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Mùa ML (MYTHICAL LEGEND): thứ tự theo scripts/data/ml.csv; tạo bởi scripts/import-ml.py, đừng sửa tay.',
         'export const mlPlayers: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/mlPlayers.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
# Vùng an toàn của miniface (portrait-zones.json, như TKL): ô cấp, cột OVR / vị trí / lương, mép dưới vùng ảnh = đỉnh nhãn mùa. Thẻ ML không đổi miniface (NO_CARD_SWAP) nhưng mùa nào có ảnh thẻ cũng phải có vùng.
zp = ROOT / 'src/portrait-zones.json'
zj = json.loads(zp.read_text(encoding='utf-8'))
lx1 = round(LEVEL_BOX[2] / CW, 3)
zj['tiers']['ml'] = {'level': [round(LEVEL_BOX[0] / CW, 3), lx1, round(LEVEL_BOX[1] / CH, 3), round(LEVEL_BOX[3] / CH, 3)], 'info': [0, lx1, round(OVR_BOX[1] / CH, 3), round(LEVEL_BOX[1] / CH, 3)], 'cut': round((LABEL_BOX[1] - 2) / CH, 3), 'inset': 0.045}
zp.write_text(json.dumps(zj, ensure_ascii=False), encoding='utf-8', newline='\n')
print(f'{len(players)} the ML', 'pack', pack.size, 'bbox', bb, 'logo', (round(cx, 1), round(cy, 1), round(rad, 1)), team.size)