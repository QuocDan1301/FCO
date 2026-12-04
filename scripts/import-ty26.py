"""Nhập mùa 26TY (26 TEAM OF THE YEAR, mã FC Online 854; người dùng 2026-12-03: "Thêm mùa 26TY, dữ liệu cầu thủ trên fifaaddict").
Cách chạy: python -I scripts/import-ty26.py <thư mục nguồn> <thư mục cờ PNG> <kho chân dung playersAction>
Thư mục nguồn (người dùng gửi): frame.png (khung trống 340×400 nền trong suốt, vành vàng TOTY chìa ra ngoài thân thẻ, có sẵn ô lục giác lương
và nhãn "26TY"), pack.png (ảnh gói 848×1264 nền trắng, nhãn "26TY" góc dưới trái), tunnel.png (nền 1376×768); fc.png = biểu tượng FC trắng (như CH / 25TS).
Danh sách scripts/data/ty26.csv: 23 thẻ fifaaddict.com (fo4db?class=26ty; trang chi tiết /fo4db/pid<uid> cho lương / chiều cao / cân nặng /
ngày sinh; lương khớp Garena; OVR fifaaddict = Garena + 3 = OVR game). CLB đổi sang tên CLB trong game (club_src = tên gốc).
Thẻ dựng: khung phóng 1,5 lần + chân dung p<spid>.png mùa 854 là LỚP TRÊN CÙNG (người dùng 2026-12-03: "miniface là lớp trên cùng" — đè lên cả
vành vàng, không bị vành che; đáy chân dung mờ dần) + vị trí, lương trong ô lục giác có sẵn, hàng cờ · FC · logo CLB.
Nhãn 26TY đã in sẵn trên khung (bên trái tên). OVR / tên / cấp vẽ bằng HTML (ty26-cards.css).
"""
import csv, glob, json, re, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE, FLAGS, PORTRAITS = (Path(a) for a in sys.argv[1:4])
ASSETS = ROOT / 'public/assets'
ROWS = list(csv.DictReader((ROOT / 'scripts/data/ty26.csv').open(encoding='utf-8'), delimiter='|'))
assert len(ROWS) == 23
FIRST_ID = 4661
SEASON = '854'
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


# Khung nguồn 340×400 (toạ độ "nguồn" bên dưới đều theo ảnh này) → cắt sát (CROP) rồi phóng K lần thành thẻ W×H.
SRC = Image.open(SOURCE / 'frame.png').convert('RGBA')
assert SRC.size == (340, 400), SRC.size
CROP = (10, 22, 332, 380)
K = 1.5
W, H = round((CROP[2] - CROP[0]) * K), round((CROP[3] - CROP[1]) * K)   # 483×537; thân thẻ ≈ nguồn x 62–280, y 30–365
FRAME = SRC.crop(CROP).resize((W, H), Image.Resampling.LANCZOS)
fx = lambda x: (x - CROP[0]) * K
fy = lambda y: (y - CROP[1]) * K
# Toạ độ nguồn.
COL_X = 100.8                          # cột OVR / vị trí / lương / cấp (tâm ô lục giác in sẵn)
OVR_CY = 108                           # tâm số OVR (HTML)
POS_CY, POS_H = 135, 24                # tâm chữ vị trí; cao chữ theo px thẻ
HEX_CY, WAGE_H = 174.7, 17             # tâm ô lục giác lương in sẵn; cao số lương theo px thẻ
LEVEL_CY = 209                         # tâm ô cấp thẻ (HTML)
FACE = 280                             # chân dung (px thẻ)
FACE_CX, FACE_BOTTOM, FACE_RIGHT = 199, 252, 276
NAME_X, NAME_RIGHT, NAME_CY = 130, 270, 293.5   # tên nằm bên phải nhãn 26TY in sẵn (nguồn 96–125 × 283–304)
ROW_CX, ROW_CY, ROW_GAP = 171, 321, 10
FLAG_W, FLAG_H, FC_H, LOGO_S = 35, 26, 28, 32   # px thẻ, như 25TS
FACE_FADE = 40                         # đáy chân dung mờ dần (px thẻ)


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


def portrait_path(spid):
    p = PORTRAITS / f'p{spid}.png'
    if p.exists(): return p
    alt = sorted(glob.glob(str(PORTRAITS / f'p???{int(spid) % 1000000:06d}.png')), reverse=True)
    return Path(alt[0]) if alt else None


# Nhãn 26TY bản nét: ô viền vàng góc dưới trái ảnh gói (đã bỏ nền trắng, 805×1253) — hộp (58, 1042)–(172, 1134) như compose-pack 'ty26'.
pack = cut_white(Image.open(SOURCE / 'pack.png'))
tag_full = pack.crop((58, 1042, 172, 1134))
fc_mark = Image.open(SOURCE / 'fc.png').convert('RGBA')
fc_mark = fc_mark.resize((round(fc_mark.width * FC_H / fc_mark.height), FC_H), Image.Resampling.LANCZOS)


def logo_image(club):
    path = LOGOS.get(club) or OTHER_LOGOS.get(club)
    return Image.open(ASSETS / path.removeprefix('/assets/')).convert('RGBA') if path else tag_full.copy()


FACE_X, FACE_Y = round(fx(FACE_CX) - FACE / 2), round(fy(FACE_BOTTOM)) - FACE
fade_y = np.ones(FACE); fade_y[-FACE_FADE:] = np.linspace(1, 0, FACE_FADE)
players, portraits, report = [], {}, []
for i, row in enumerate(ROWS):
    pid = FIRST_ID + i
    im = FRAME.copy()
    src = portrait_path(row['spid'])
    if src:
        face = Image.open(src).convert('RGBA').resize((FACE, FACE), Image.Resampling.LANCZOS)
        al = np.array(face)
        fade_x = np.clip((fx(FACE_RIGHT) - (FACE_X + np.arange(FACE))) / 12, 0, 1)
        al[..., 3] = (al[..., 3] * fade_x[None, :] * fade_y[:, None]).astype(np.uint8)
        face_layer = Image.fromarray(al)
        portraits[pid] = src.stem[1:]
        if not src.stem.startswith('p' + SEASON): report.append(f'chân dung mùa khác ({src.stem[1:4]}): {row["name"]}')
    else:
        report.append(f'không có chân dung: {row["name"]}')
    paste_center(im, glyphs(row['pos'], 'SemiBold SemiCondensed', POS_H, (255, 255, 255)), fx(COL_X), fy(POS_CY))
    paste_center(im, glyphs(row['wage'], 'Bold', WAGE_H, (255, 255, 255)), fx(COL_X), fy(HEX_CY))
    flag = Image.open(FLAGS / f"{row['flag']}.png").convert('RGBA').resize((FLAG_W, FLAG_H), Image.Resampling.LANCZOS)
    logo = logo_image(row['club']); logo.thumbnail((LOGO_S, LOGO_S), Image.Resampling.LANCZOS)
    items = [(flag, FLAG_W), (fc_mark, fc_mark.width), (logo, LOGO_S)]
    x = fx(ROW_CX) - (sum(w for _, w in items) + ROW_GAP * (len(items) - 1)) / 2
    for item, slot in items:
        im.alpha_composite(item, (round(x + (slot - item.width) / 2), round(fy(ROW_CY) - item.height / 2)))
        x += slot + ROW_GAP
    if src: im.alpha_composite(face_layer, (FACE_X, FACE_Y))   # chân dung trên cùng
    path = f'/assets/ty26-{pid}-card-v2.webp'   # v2: chân dung lên lớp trên cùng — đổi tên để không dính cache ảnh cũ
    im.save(ASSETS / Path(path).name, quality=92, method=6)
    player = dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'],
                  club=row['club'], tier='ty26', wage=int(row['wage']), cardFace=path)
    club = row['club']
    if club in LOGOS: player['teamLogo'] = LOGOS[club]
    elif club in OTHER_LOGOS: player['teamLogo'] = OTHER_LOGOS[club]
    else:
        report.append(f'CLB chưa có logo, dùng nhãn 26TY: {club}')
        player['teamLogo'] = '/assets/ty26-team.webp'
    players.append(player)

pack.save(ASSETS / 'ty26-back.png')
pack.save(ASSETS / 'ty26-back.webp', quality=92, method=6)
sq = max(tag_full.size); team = Image.new('RGBA', (sq, sq), (0, 0, 0, 0)); team.alpha_composite(tag_full, ((sq - tag_full.width) // 2, (sq - tag_full.height) // 2))
team.save(ASSETS / 'ty26-team.webp', lossless=True)
tag_full.convert('RGB').save(ROOT / 'scripts' / 'data' / 'ty26-badge.png')
FRAME.save(ROOT / 'scripts' / 'data' / 'ty26-frame.png')
tunnel = Image.open(SOURCE / 'tunnel.png').convert('RGB')
tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), Image.Resampling.LANCZOS).save(ASSETS / 'ty26-tunnel.webp', quality=94)

# Khung trống cho đổi miniface (như 25TS): portraits/blank/ty26.webp + hộp chân dung trong portrait-blank.json.
(ASSETS / 'portraits' / 'blank').mkdir(parents=True, exist_ok=True)
FRAME.save(ASSETS / 'portraits' / 'blank' / 'ty26.webp', quality=92, method=6)
bp = ROOT / 'src/portrait-blank.json'
bj = json.loads(bp.read_text(encoding='utf-8'))
bj.setdefault('tiers', {})['ty26'] = {'box': [round(FACE / H, 4), round(fx(FACE_CX) / W, 4), round(fy(FACE_BOTTOM) / H, 4)]}
bp.write_text(json.dumps(bj, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')

OVR_W, OVR_H, LEVEL_W, LEVEL_H, NAME_PX = 72, 44, 54, 33, 29
css = ['/* 26TY (26 TEAM OF THE YEAR): tạo bởi scripts/import-ty26.py. Thẻ dựng từ khung trống + chân dung; OVR / tên / cấp vẽ bằng HTML. */',
       '.rarity-dot.ty26{background:#2f6bff}',
       f'.player-card.face-art.season-ty26{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-ty26>.face-art-img{filter:drop-shadow(0 0 5px #4f8dff40)}',
       f'.season-ty26 .face-art-ovr{{left:{(fx(COL_X) - OVR_W / 2) / W * 100:.2f}%;top:{(fy(OVR_CY) - OVR_H / 2) / H * 100:.2f}%;width:{OVR_W / W * 100:.2f}%;height:{OVR_H / H * 100:.2f}%;font-size:9.4cqw;color:#fff6d8;background:none;transform:none;display:flex;align-items:center;justify-content:center;letter-spacing:-.02em;line-height:1;text-shadow:0 .03em .14em #020a2c}}',
       f'.season-ty26 .face-art-level{{left:{(fx(COL_X) - LEVEL_W / 2) / W * 100:.2f}%;top:{(fy(LEVEL_CY) - LEVEL_H / 2) / H * 100:.2f}%;width:{LEVEL_W / W * 100:.2f}%;height:{LEVEL_H / H * 100:.2f}%;transform:none;object-fit:fill}}',
       f'.season-ty26{{--name-size:{NAME_PX / W * 100:.2f}cqw;--name-color:#ffffff;--nx:{fx(NAME_X) / W * 100:.2f}%;--nw:{(fx(NAME_RIGHT) - fx(NAME_X)) / W * 100:.2f}%;--ny:{(fy(NAME_CY) + NAME_PX * .35) / H * 100:.2f}%}}',
       '.season-ty26 .face-art-name{text-align:left;text-shadow:0 .05em .14em #000c}',
       '[data-tone=ty26]{--shop-tone:#2f6bff;--shop-tone2:#0a1a52}',
       '.season-tag-ty26{color:#8fb4ff}',
       '.reveal-ty26 .reveal-panel{--led:#8fb4ff;--led2:#060f33;border-color:#e6cf8a66}',
       '.reveal-ty26 .reveal-stats dt{color:#ffffff}',
       '.reveal-ty26 .reveal-podium{background:linear-gradient(180deg,#152c7a,#070f33);border-top-color:#e6cf8a}',
       '.reveal-ty26 .reveal-podium span{color:#ffffff}']
lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Thứ tự theo scripts/data/ty26.csv (OVR giảm dần); tạo bởi scripts/import-ty26.py.', 'export const ty26Players: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/ty26Players.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
(ROOT / 'src/ty26-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')

pj_path = ROOT / 'src/portraits.json'
pj = json.loads(pj_path.read_text(encoding='utf-8'))
pj.setdefault('seasons', {})[SEASON] = 'ty26'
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
(ROOT / 'scripts/data/ty26-import-report.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')
print(f'Da nhap {len(players)} the 26TY; chan dung {len(portraits)}; bao cao: scripts/data/ty26-import-report.txt')
