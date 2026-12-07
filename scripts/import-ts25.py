"""Nhập mùa 25TS (25 TEAM OF THE SEASON, mã FC Online 844; người dùng 2026-11-30: "Thêm mùa 25TS, dữ liệu cầu thủ lấy trên fifaaddict.com").
Cách chạy: python -I scripts/import-ts25.py <thư mục nguồn> <thư mục cờ PNG> <kho chân dung playersAction>
Thư mục nguồn (người dùng gửi): frame.png (khung trống 927×1152 nền trắng), pack.png (ảnh gói 848×1264, nhãn "25TS" góc dưới trái),
tunnel.png (nền 1376×768); fc.png = biểu tượng FC trắng (như CH / DR).
Danh sách scripts/data/ts25.csv: 161 thẻ fifaaddict.com (fo4db?class=25ts lọc theo từng vị trí vì mỗi trang tối đa 100; trang chi tiết
/fo4db/pid<uid> cho lương / chiều cao / cân nặng / ngày sinh; lương khớp Garena). CLB đổi sang tên CLB trong game (club_src = tên gốc).
Thẻ dựng như CH: khung (bỏ nền trắng) + chân dung p<spid>.png mùa 844 + vị trí, ô lục giác lương, hàng cờ · FC · logo CLB.
Nhãn 25TS (cắt từ ảnh gói, ts25-label.webp) vẽ bằng HTML trước tên. OVR / tên / cấp vẽ bằng HTML (ts25-cards.css).
"""
import csv, glob, json, re, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE, FLAGS, PORTRAITS = (Path(a) for a in sys.argv[1:4])
ASSETS = ROOT / 'public/assets'
ROWS = list(csv.DictReader((ROOT / 'scripts/data/ts25.csv').open(encoding='utf-8'), delimiter='|'))
assert len(ROWS) == 161
FIRST_ID = 4500
SEASON = '844'
LOGOS = json.loads((ROOT / 'src/clubLogos.json').read_text(encoding='utf-8'))
OTHER_LOGOS = {}
for f in sorted((ROOT / 'src').glob('*Players.ts')):
    for m in re.finditer(r'club: ["\']([^"\']+)["\'][^}]*?teamLogo: asset\(["\'](/assets/[^"\']+)["\']\)', f.read_text(encoding='utf-8')):
        if m.group(1) == 'Tự do' or re.fullmatch(r'/assets/[a-z0-9]+-team\.webp', m.group(2)): continue
        OTHER_LOGOS.setdefault(m.group(1), m.group(2))


def cut_white(im):
    """Bỏ nền trắng nối ra mép ảnh (flood fill), mép mềm ~1 px; cắt sát."""
    a = np.array(im.convert('RGB')).astype(np.int16); h, w = a.shape[:2]
    white = ((a.min(2) > 228) & ((a.max(2) - a.min(2)) < 18)).astype(np.uint8)
    m = white.copy(); ff = np.zeros((h + 2, w + 2), np.uint8)
    for sx, sy in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)):
        if white[sy, sx]: cv2.floodFill(m, ff, (sx, sy), 2)
    al = cv2.GaussianBlur((m != 2).astype(np.float32), (0, 0), 1.0); al = np.clip((al - 0.2) / 0.6, 0, 1)
    out = Image.fromarray(np.dstack([a.astype(np.uint8), (al * 255).astype(np.uint8)]), 'RGBA')
    return out.crop(out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


frame = cut_white(Image.open(SOURCE / 'frame.png'))   # 792×1094
H = 414; W = round(frame.width * H / frame.height)    # 300×414
K = H / frame.height                                   # khung đã cắt → thẻ
FRAME = frame.resize((W, H), Image.Resampling.LANCZOS)
# Toạ độ trên thẻ 300×414 (vùng trong khung ≈ x 33–280, y 25–383; như bố cục CH quy đổi theo vùng trong).
COL_X = 71                            # cột vị trí / lương
POS_Y, POS_H = 112, 21                # đỉnh + cao chữ vị trí
HEX_C, HEX_R = (71, 176), 21          # ô lục giác lương
FACE = 206                            # chân dung
FACE_X, FACE_BOTTOM, FACE_RIGHT = 86, 287, 272
NAME_X, NAME_RIGHT, NAME_BASELINE = 30, 281, 331
ROW_CX, ROW_CY, ROW_GAP = 156, 358, 10
FLAG_W, FLAG_H, FC_H, LOGO_S = 35, 26, 28, 32   # người dùng 2026-11-30 "thông tin cầu thủ trên thẻ hơi nhỏ": ×1,25
TAG_H = 16
GOLD = (236, 214, 160)


def font(size, var):
    f = ImageFont.truetype(r'C:\Windows\Fonts\bahnschrift.ttf', size)
    f.set_variation_by_name(var)
    return f


def glyphs(text, var, height, color):
    """Chữ cao đúng height px (nét chữ hoa / số), vẽ ×6 rồi thu nhỏ; bóng đổ nhẹ; ảnh RGBA cắt sát."""
    height = round(height); S = 6; f = font(round(height * S * 1.45), var)
    c = Image.new('L', (len(text) * height * S * 2 + 40, height * S * 3), 0)
    ImageDraw.Draw(c).text((20, 10), text, font=f, fill=255)
    a = np.asarray(c); ys, xs = np.nonzero(a > 100); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    w = max(1, round(a.shape[1] * height / a.shape[0]))
    a = np.asarray(Image.fromarray(a).resize((w, height), Image.Resampling.LANCZOS)).astype(np.float32) / 255
    out = np.zeros((a.shape[0] + 4, a.shape[1] + 4, 4), np.float32)
    out[3:3 + a.shape[0], 3:3 + a.shape[1], 3] = a * .7
    out[1:1 + a.shape[0], 1:1 + a.shape[1], 3] = np.maximum(out[1:1 + a.shape[0], 1:1 + a.shape[1], 3], a)
    top = np.zeros(out.shape[:2], np.float32); top[1:1 + a.shape[0], 1:1 + a.shape[1]] = a
    out[..., :3] = np.where(top[..., None] > 0, np.float32(color) / 255, 0)
    return Image.fromarray((out * 255).clip(0, 255).astype(np.uint8), 'RGBA')


def paste_center(im, item, cx, cy):
    im.alpha_composite(item, (round(cx - item.width / 2), round(cy - item.height / 2)))


def hex_badge(c, r):
    """Ô lục giác lương: nền xanh đậm mờ, viền vàng (vẽ ×4 rồi thu)."""
    S = 4; size = round(2 * r + 6) * S
    t = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    pts = [(size / 2 + r * S * np.cos(np.radians(a)), size / 2 + r * S * np.sin(np.radians(a))) for a in range(-90, 270, 60)]
    d.polygon(pts, fill=(8, 24, 60, 200), outline=GOLD + (255,), width=2 * S)
    return t.resize((size // S, size // S), Image.Resampling.LANCZOS)


def portrait_path(spid):
    p = PORTRAITS / f'p{spid}.png'
    if p.exists(): return p
    alt = sorted(glob.glob(str(PORTRAITS / f'p???{int(spid) % 1000000:06d}.png')), reverse=True)
    return Path(alt[0]) if alt else None


# Nhãn 25TS: ô viền vàng góc dưới trái ảnh gói (đã bỏ nền trắng, 780×1218) — hộp (52, 1005)–(163, 1093) như compose-pack 'ts25'.
pack = cut_white(Image.open(SOURCE / 'pack.png'))
tag_full = pack.crop((52, 1005, 163, 1093))
tag = tag_full.resize((round(tag_full.width * TAG_H / tag_full.height), TAG_H), Image.Resampling.LANCZOS)
fc_mark = Image.open(SOURCE / 'fc.png').convert('RGBA')
fc_mark = fc_mark.resize((round(fc_mark.width * FC_H / fc_mark.height), FC_H), Image.Resampling.LANCZOS)
hexb = hex_badge(HEX_C, HEX_R)


def logo_image(club):
    path = LOGOS.get(club) or OTHER_LOGOS.get(club)
    return Image.open(ASSETS / path.removeprefix('/assets/')).convert('RGBA') if path else tag_full.copy()


fade_y = np.ones(FACE); fade_y[-34:] = np.linspace(1, 0, 34)
players, portraits, report = [], {}, []
for i, row in enumerate(ROWS):
    pid = FIRST_ID + i
    im = FRAME.copy()
    src = portrait_path(row['spid'])
    if src:
        face = Image.open(src).convert('RGBA').resize((FACE, FACE), Image.Resampling.LANCZOS)
        al = np.array(face)
        xs_abs = FACE_X + np.arange(FACE)
        fade_x = np.clip((FACE_RIGHT - xs_abs) / 12, 0, 1)
        al[..., 3] = (al[..., 3] * fade_y[:, None] * fade_x[None, :]).astype(np.uint8)
        im.alpha_composite(Image.fromarray(al), (FACE_X, FACE_BOTTOM - FACE))
        portraits[pid] = src.stem[1:]
        if not src.stem.startswith('p' + SEASON): report.append(f'chân dung mùa khác ({src.stem[1:4]}): {row["name"]}')
    else:
        report.append(f'không có chân dung: {row["name"]}')
    paste_center(im, glyphs(row['pos'], 'SemiBold SemiCondensed', POS_H, (255, 255, 255)), COL_X, POS_Y + POS_H / 2)
    paste_center(im, hexb, *HEX_C)
    paste_center(im, glyphs(row['wage'], 'Bold', round(HEX_R * .8), (255, 255, 255)), *HEX_C)
    flag = Image.open(FLAGS / f"{row['flag']}.png").convert('RGBA').resize((FLAG_W, FLAG_H), Image.Resampling.LANCZOS)
    logo = logo_image(row['club']); logo.thumbnail((LOGO_S, LOGO_S), Image.Resampling.LANCZOS)
    items = [(flag, FLAG_W), (fc_mark, fc_mark.width), (logo, LOGO_S)]
    x = ROW_CX - (sum(w for _, w in items) + ROW_GAP * (len(items) - 1)) / 2
    for item, slot in items:
        im.alpha_composite(item, (round(x + (slot - item.width) / 2), round(ROW_CY - item.height / 2)))
        x += slot + ROW_GAP
    path = f'/assets/ts25-{pid}-card-v2.webp'   # v2: tên / hàng cờ to hơn — đổi tên để không dính cache ảnh cũ
    im.save(ASSETS / Path(path).name, quality=92, method=6)
    player = dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'],
                  club=row['club'], tier='ts25', wage=int(row['wage']), cardFace=path)
    club = row['club']
    if club in LOGOS: player['teamLogo'] = LOGOS[club]
    elif club in OTHER_LOGOS: player['teamLogo'] = OTHER_LOGOS[club]
    else:
        report.append(f'CLB chưa có logo, dùng nhãn 25TS: {club}')
        player['teamLogo'] = '/assets/ts25-team.webp'
    players.append(player)

pack.save(ASSETS / 'ts25-back.png')
pack.save(ASSETS / 'ts25-back.webp', quality=92, method=6)
sq = max(tag_full.size); team = Image.new('RGBA', (sq, sq), (0, 0, 0, 0)); team.alpha_composite(tag_full, ((sq - tag_full.width) // 2, (sq - tag_full.height) // 2))
team.save(ASSETS / 'ts25-team.webp', lossless=True)
tag.save(ASSETS / 'ts25-label.webp', lossless=True)
tag_full.convert('RGB').save(ROOT / 'scripts' / 'data' / 'ts25-badge.png')
FRAME.save(ROOT / 'scripts' / 'data' / 'ts25-frame.png')
tunnel = Image.open(SOURCE / 'tunnel.png').convert('RGB')
tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), Image.Resampling.LANCZOS).save(ASSETS / 'ts25-tunnel.webp', quality=94)

# Khung trống cho đổi miniface: portraits/blank/ts25-v2.webp (alpha chỉ phủ ô chân dung, trừ chữ vị trí / ô lục giác lương —
# scripts/blank_zone.py; bản đầu lưu nguyên khung nên đổi miniface mất chữ + ô lương + hàng cờ, 2026-12-05) + hộp trong portrait-blank.json.
sys.path.insert(0, str(ROOT / 'scripts'))
import blank_zone
(ASSETS / 'portraits' / 'blank').mkdir(parents=True, exist_ok=True)
blank_zone.save('ts25', blank_zone.zone_blank(FRAME, *blank_zone.ts25_spec()),
                [round(FACE / H, 4), round((FACE_X + FACE / 2) / W, 4), round(FACE_BOTTOM / H, 4)])

# Ảnh thẻ 25TS phủ kín khung ảnh (các mùa khác chừa viền, CH chỉ 86 % bề ngang) nên cùng ô hiển thị thì trông to hơn (người dùng 2026-12-07:
# 'thẻ mùa 25TS hơi to'). Thu cả ảnh lẫn OVR / cấp / tên về CARD_SCALE quanh tâm thẻ; ô thẻ (aspect-ratio) giữ nguyên.
CARD_SCALE = .9
def sx(v, total):   # vị trí (px trên ảnh gốc) → % sau khi thu quanh tâm
    return ((1 - CARD_SCALE) / 2 + CARD_SCALE * v / total) * 100
def sw(v, total):   # bề rộng / cao → %
    return CARD_SCALE * v / total * 100
def cq(v):          # cỡ chữ theo bề ngang thẻ (cqw)
    return f'{v * CARD_SCALE:.2f}cqw'

css = ['/* 25TS (25 TEAM OF THE SEASON): tạo bởi scripts/import-ts25.py. Thẻ dựng từ khung trống + chân dung; OVR / tên / cấp vẽ bằng HTML. */',
       '.rarity-dot.ts25{background:#3aa6ff}',
       f'.player-card.face-art.season-ts25{{aspect-ratio:{W}/{H}}}',
       f'.player-card.face-art.season-ts25>.face-art-img{{filter:drop-shadow(0 0 5px #4fc3ff40);scale:{CARD_SCALE}}}',
       f'.season-ts25 .face-art-ovr{{left:{sx(COL_X - 26, W):.2f}%;top:{sx(56, H):.2f}%;width:{sw(52, W):.2f}%;height:{sw(40, H):.2f}%;font-size:{cq(11.5)};color:#ffffff;background:none;transform:none;display:flex;align-items:center;justify-content:center;letter-spacing:-.02em;line-height:1;text-shadow:0 .03em .14em #021434}}',
       f'.season-ts25 .face-art-level{{left:{sx(COL_X - 27, W):.2f}%;top:{sx(226, H):.2f}%;width:{sw(54, W):.2f}%;height:{sw(33, H):.2f}%;transform:none;object-fit:fill}}',
       f'.season-ts25{{--name-size:{cq(8)};--name-color:#ffffff;--nx:{sx(NAME_X, W):.2f}%;--nw:{sw(NAME_RIGHT - NAME_X, W):.2f}%;--ny:{sx(NAME_BASELINE, H):.2f}%}}',
       '.season-ts25 .face-art-name{text-align:center;text-shadow:0 .05em .14em #000c}',
       '.season-ts25 .face-art-name.is-long{text-align:left}',
       f'.season-ts25 .face-art-name>b::before{{content:"";display:inline-block;width:{tag.width / tag.height * .84:.3f}em;height:.84em;margin-right:.28em;vertical-align:-.08em;background:url(/assets/ts25-label.webp) center/100% 100% no-repeat}}',
       '[data-tone=ts25]{--shop-tone:#3aa6ff;--shop-tone2:#0b2a66}',
       '.season-tag-ts25{color:#7cc8ff}',
       '.reveal-ts25 .reveal-panel{--led:#7fe0ff;--led2:#071a40;border-color:#e6c77a66}',
       '.reveal-ts25 .reveal-stats dt{color:#ffffff}',
       '.reveal-ts25 .reveal-podium{background:linear-gradient(180deg,#14347a,#081a40);border-top-color:#e6c77a}',
       '.reveal-ts25 .reveal-podium span{color:#ffffff}']
lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Thứ tự theo scripts/data/ts25.csv (OVR giảm dần); tạo bởi scripts/import-ts25.py.', 'export const ts25Players: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/ts25Players.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
(ROOT / 'src/ts25-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')

pj_path = ROOT / 'src/portraits.json'
pj = json.loads(pj_path.read_text(encoding='utf-8'))
pj.setdefault('seasons', {})[SEASON] = 'ts25'
for p in players:
    spid = portraits.get(p['id'])
    if not spid: continue
    pj['cards'][str(p['id'])] = spid
    out = ASSETS / 'portraits' / f'{spid}.webp'
    if not out.exists():
        Image.open(PORTRAITS / f'p{spid}.png').convert('RGBA').resize((112, 112), Image.Resampling.LANCZOS).save(out, quality=90, method=6)
    key = f"{p['name']}|{p['nation']}"
    lst = pj.setdefault('persons', {}).setdefault(key, [])
    if spid not in lst: lst.insert(0, spid)
pj_path.write_text(json.dumps(pj, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
(ROOT / 'scripts/data/ts25-import-report.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')
print(f'Da nhap {len(players)} the 25TS; chan dung {len(portraits)}; bao cao: scripts/data/ts25-import-report.txt')
