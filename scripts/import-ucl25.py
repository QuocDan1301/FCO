"""Nhập mùa 25UCL (25 UEFA CHAMPIONS LEAGUE, mã FC Online 856; người dùng 2026-12-22: "Thêm mùa 25UCL, tất cả dữ liệu cầu thủ lấy tại fifaaddict").
Cách chạy: python -I -X utf8 scripts/import-ucl25.py <thư mục nguồn> <thư mục cờ PNG> <kho chân dung playersAction> [--only id,id] [--preview <thư mục>]
Thư mục nguồn (người dùng gửi): frame.png (khung trống 340×400 nền trong suốt, ô lục giác lương + nhãn "25" in sẵn, cánh xanh chìa ra),
pack.png (ảnh gói 642×1000 nền trong suốt), tunnel.png (nền hầm 1344×756, tuỳ chọn), badge.png (nhãn "25" 54×44), leagues/<mã>.png (logo giải 256×256: pl, efl, ligue1, bundesliga,
seriea, mls, laliga, superlig, rsl, aleague); fc.png = biểu tượng FC trắng (như CH / 25TS / 26TY) cho CLB thuộc giải chưa có logo.
Danh sách scripts/data/ucl25.csv: 361 thẻ fifaaddict.com (fo4db?class=25ucl theo từng vị trí; trang chi tiết /fo4db/pid<uid> cho lương /
chiều cao / cân nặng / ngày sinh / giải; lương khớp Garena). CLB = CLB hiện tại (team_name) đổi sang tên trong game; league = giải của CLB đó.
Bố cục theo ảnh mẫu người dùng gửi (Bradley Barcola): cột trái OVR / vị trí / ô lục giác lương / ô cấp, nhãn "25" + tên, hàng cờ · logo giải · logo CLB.
Nhãn "25" in sẵn trên khung lệch phải so với mẫu → xoá (inpaint) rồi dán badge.png ngay dưới ô cấp như mẫu. OVR / tên / cấp vẽ bằng HTML (ucl25-cards.css).
"""
import csv, glob, json, re, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
args = sys.argv[1:]
ONLY = PREVIEW = None
if '--only' in args:
    i = args.index('--only'); ONLY = {int(x) for x in args[i + 1].split(',')}; del args[i:i + 2]
if '--preview' in args:
    i = args.index('--preview'); PREVIEW = Path(args[i + 1]); del args[i:i + 2]
SOURCE, FLAGS, PORTRAITS = (Path(a) for a in args[:3])
ASSETS = ROOT / 'public/assets'
OUT = PREVIEW or ASSETS
OUT.mkdir(parents=True, exist_ok=True)
ROWS = list(csv.DictReader((ROOT / 'scripts/data/ucl25.csv').open(encoding='utf-8'), delimiter='|'))
assert len(ROWS) == 361
FIRST_ID = 4924
SEASON = '856'
REV = ''   # vẽ lại thẻ đã deploy thì đổi hậu tố (-v2…) để không dính cache
LOGOS = json.loads((ROOT / 'src/clubLogos.json').read_text(encoding='utf-8'))
OTHER_LOGOS = {}
for f in sorted((ROOT / 'src').glob('*Players.ts')):
    for m in re.finditer(r'club: ["\']([^"\']+)["\'][^}]*?teamLogo: asset\(["\'](/assets/[^"\']+)["\']\)', f.read_text(encoding='utf-8')):
        if m.group(1) == 'Tự do' or re.fullmatch(r'/assets/[a-z0-9]+-team\.webp', m.group(2)) or re.search(r'/[a-z0-9]+-\d+-team\.', m.group(2)): continue
        OTHER_LOGOS.setdefault(m.group(1), m.group(2))

# Khung nguồn 340×400 (toạ độ "nguồn" bên dưới đều theo ảnh này) → cắt sát (CROP, gồm cả cánh) rồi phóng K lần thành thẻ W×H.
SRC = Image.open(SOURCE / 'frame.png').convert('RGBA')
assert SRC.size == (340, 400), SRC.size
# Xoá nhãn "25" in sẵn (nguồn 107–134 × 283–304) bằng inpaint, giữ alpha.
_a = np.array(SRC); _m = np.zeros(_a.shape[:2], np.uint8); _m[281:307, 104:138] = 255
_a[..., :3] = cv2.inpaint(np.ascontiguousarray(_a[..., :3]), _m, 4, cv2.INPAINT_TELEA)
SRC = Image.fromarray(_a, 'RGBA')
CROP = (40, 26, 300, 378)
K = 1.5
W, H = round((CROP[2] - CROP[0]) * K), round((CROP[3] - CROP[1]) * K)   # 390×528; thân thẻ ≈ nguồn x 72–267, y 35–362
fx = lambda x: (x - CROP[0]) * K
fy = lambda y: (y - CROP[1]) * K
# Toạ độ nguồn (đo từ ảnh mẫu: nguồn = 169,5 + (x_mẫu − 134) × 0,985; y: 174,5 + (y_mẫu − 170) × 0,985).
COL_X = 100.5                          # cột OVR / vị trí / lương / cấp / nhãn 25 (tâm ô lục giác in sẵn)
OVR_CY, OVR_CAP = 104.6, 29          # tâm + cao chữ số OVR (HTML)
POS_CY, POS_H = 141, 25                # tâm chữ vị trí; cao chữ theo px thẻ
HEX_CY, WAGE_H = 174.5, 21             # tâm ô lục giác lương in sẵn; cao số lương theo px thẻ
LEVEL_CY, LEVEL_SW, LEVEL_SH = 252.3, 57, 35.5   # ô cấp (HTML), cỡ nguồn
BADGE_CY, BADGE_SH = 289.7, 21.5       # nhãn "25" (badge.png) dưới ô cấp
FACE = 290                             # chân dung (px thẻ)
FACE_CX, FACE_BOTTOM, FACE_RIGHT = 195, 272, 267
NAME_X, NAME_RIGHT, NAME_CY = 119.5, 262, 290.7   # tên bên phải nhãn 25
ROW_CY = 324.2
ROW_X = (138, 170.5, 203)              # tâm cờ / logo giải / logo CLB
FLAG_W, FLAG_H, LEAGUE_W, LEAGUE_H, LOGO_S, FC_H = 34, 24, 40, 46, 36, 28   # px thẻ
FACE_FADE = 50                         # đáy chân dung mờ dần (px thẻ)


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


def trim(im):
    return im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


def fit(im, w, h):
    im = trim(im.convert('RGBA')); k = min(w / im.width, h / im.height)
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.Resampling.LANCZOS)


def portrait_path(spid):
    p = PORTRAITS / f'p{spid}.png'
    if p.exists(): return p
    alt = sorted(glob.glob(str(PORTRAITS / f'p???{int(spid) % 1000000:06d}.png')), reverse=True)
    return Path(alt[0]) if alt else None


badge = Image.open(SOURCE / 'badge.png').convert('RGBA')
badge_card = badge.resize((round(badge.width * BADGE_SH * K / badge.height), round(BADGE_SH * K)), Image.Resampling.LANCZOS)
FRAME = SRC.crop(CROP).resize((W, H), Image.Resampling.LANCZOS)
paste_center(FRAME, badge_card, fx(COL_X), fy(BADGE_CY))
fc_mark = fit(Image.open(SOURCE / 'fc.png'), LEAGUE_W, FC_H)
LEAGUES = {p.stem: fit(Image.open(p), LEAGUE_W, LEAGUE_H) for p in sorted((SOURCE / 'leagues').glob('*.png'))}
team_tag = Image.new('RGBA', (badge.width, badge.width), (0, 0, 0, 0)); team_tag.alpha_composite(badge, (0, (badge.width - badge.height) // 2))


def logo_image(club):
    path = LOGOS.get(club) or OTHER_LOGOS.get(club)
    return fit(Image.open(ASSETS / path.removeprefix('/assets/')), LOGO_S, LOGO_S) if path else fit(team_tag, LOGO_S, LOGO_S)


FACE_X, FACE_Y = round(fx(FACE_CX) - FACE / 2), round(fy(FACE_BOTTOM)) - FACE
fade_y = np.ones(FACE); fade_y[-FACE_FADE:] = np.linspace(1, 0, FACE_FADE)
players, portraits, report = [], {}, []
for i, row in enumerate(ROWS):
    pid = FIRST_ID + i
    src = portrait_path(row['spid'])
    path = f'/assets/ucl25-{pid}-card{REV}.webp'
    player = dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'],
                  club=row['club'], tier='ucl25', wage=int(row['wage']), cardFace=path)
    club = row['club']
    if club in LOGOS: player['teamLogo'] = LOGOS[club]
    elif club in OTHER_LOGOS: player['teamLogo'] = OTHER_LOGOS[club]
    else:
        report.append(f'CLB chưa có logo, dùng nhãn 25: {club} ({row["name"]})')
        player['teamLogo'] = '/assets/ucl25-team.webp'
    players.append(player)
    if src:
        portraits[pid] = src.stem[1:]
        if not src.stem.startswith('p' + SEASON): report.append(f'chân dung mùa khác ({src.stem[1:4]}): {row["name"]}')
    else:
        report.append(f'không có chân dung: {row["name"]}')
    if not (FLAGS / f"{row['flag']}.png").exists(): report.append(f'chưa có cờ {row["flag"]}: {row["name"]}')
    if ONLY and pid not in ONLY: continue
    im = FRAME.copy()
    if src:   # chân dung dưới chữ (như mẫu: ô cấp / tên đè lên áo), cắt ở mép phải thân thẻ, đáy mờ dần trước hàng tên
        face = Image.open(src).convert('RGBA').resize((FACE, FACE), Image.Resampling.LANCZOS)
        al = np.array(face)
        fade_x = np.clip((fx(FACE_RIGHT) - (FACE_X + np.arange(FACE))) / 10, 0, 1)
        al[..., 3] = (al[..., 3] * fade_x[None, :] * fade_y[:, None]).astype(np.uint8)
        layer = Image.new('RGBA', im.size, (0, 0, 0, 0)); layer.alpha_composite(Image.fromarray(al), (FACE_X, FACE_Y))
        la = np.array(layer); la[..., 3] = (la[..., 3].astype(np.float32) * (np.array(im)[..., 3] > 250)).astype(np.uint8)
        im.alpha_composite(Image.fromarray(la))
    paste_center(im, glyphs(row['pos'], 'SemiBold SemiCondensed', POS_H, (255, 255, 255)), fx(COL_X), fy(POS_CY))
    paste_center(im, glyphs(row['wage'], 'Bold', WAGE_H, (255, 255, 255)), fx(COL_X), fy(HEX_CY))
    flag_png = FLAGS / f"{row['flag']}.png"
    flag = Image.open(flag_png).convert('RGBA').resize((FLAG_W, FLAG_H), Image.Resampling.LANCZOS) if flag_png.exists() else Image.new('RGBA', (1, 1))
    league = LEAGUES.get(row['league']) if row['league'] else None
    for item, x in ((flag, ROW_X[0]), (league or fc_mark, ROW_X[1]), (logo_image(club), ROW_X[2])):
        paste_center(im, item, fx(x), fy(ROW_CY))
    im.save(OUT / Path(path).name, quality=92, method=6)

OVR_W, OVR_H, NAME_PX = 100, 58, 34
OVR_FONT = OVR_CAP * K / .74            # chữ số Roboto Condensed cao ≈ 0,74 em
LEVEL_W, LEVEL_H = LEVEL_SW * K, LEVEL_SH * K
css = ['/* 25UCL (25 UEFA CHAMPIONS LEAGUE): tạo bởi scripts/import-ucl25.py. Thẻ dựng từ khung trống + chân dung theo ảnh mẫu; OVR / tên / cấp vẽ bằng HTML. */',
       '.rarity-dot.ucl25{background:#1f4dff}',
       f'.player-card.face-art.season-ucl25{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-ucl25>.face-art-img{filter:drop-shadow(0 0 5px #3f7dff40)}',
       f'.season-ucl25 .face-art-ovr{{left:{(fx(COL_X) - OVR_W / 2) / W * 100:.2f}%;top:{(fy(OVR_CY) - OVR_H / 2) / H * 100:.2f}%;width:{OVR_W / W * 100:.2f}%;height:{OVR_H / H * 100:.2f}%;font-size:{OVR_FONT / W * 100:.2f}cqw;color:#ffffff;background:none;transform:none;display:flex;align-items:center;justify-content:center;letter-spacing:-.02em;line-height:1;text-shadow:0 .03em .14em #020a2c}}',
       f'.season-ucl25 .face-art-level{{left:{(fx(COL_X) - LEVEL_W / 2) / W * 100:.2f}%;top:{(fy(LEVEL_CY) - LEVEL_H / 2) / H * 100:.2f}%;width:{LEVEL_W / W * 100:.2f}%;height:{LEVEL_H / H * 100:.2f}%;transform:none;object-fit:fill}}',
       f'.season-ucl25{{--name-size:{NAME_PX / W * 100:.2f}cqw;--name-color:#ffffff;--nx:{fx(NAME_X) / W * 100:.2f}%;--nw:{(fx(NAME_RIGHT) - fx(NAME_X)) / W * 100:.2f}%;--ny:{(fy(NAME_CY) + NAME_PX * .35) / H * 100:.2f}%}}',
       '.season-ucl25 .face-art-name{text-align:left;text-shadow:0 .05em .14em #000c}',
       '[data-tone=ucl25]{--shop-tone:#1f4dff;--shop-tone2:#071660}',
       '.season-tag-ucl25{color:#8fb4ff}',
       '.reveal-ucl25 .reveal-panel{--led:#7fa8ff;--led2:#050f3a;border-color:#7fe0ff66}',
       '.reveal-ucl25 .reveal-stats dt{color:#ffffff}',
       '.reveal-ucl25 .reveal-podium{background:linear-gradient(180deg,#1a35a0,#06103a);border-top-color:#7fe0ff}',
       '.reveal-ucl25 .reveal-podium span{color:#ffffff}']
if PREVIEW:
    (PREVIEW.parent / 'ucl25-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')
    print('Ảnh thử ở', PREVIEW); sys.exit(0)

pack = trim(Image.open(SOURCE / 'pack.png').convert('RGBA'))
pack = pack.resize((pack.width * 2, pack.height * 2), Image.Resampling.LANCZOS) if pack.width < 700 else pack
pack.save(ASSETS / 'ucl25-back.png')
pack.save(ASSETS / 'ucl25-back.webp', quality=92, method=6)
team_tag.save(ASSETS / 'ucl25-team.webp', lossless=True)
if (SOURCE / 'tunnel.png').exists():   # nền hầm 1344×756 người dùng gửi 2026-12-22 → rộng 1672 như các mùa khác
    tunnel = Image.open(SOURCE / 'tunnel.png').convert('RGB')
    tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), Image.Resampling.LANCZOS).save(ASSETS / 'ucl25-tunnel.webp', quality=94)
badge.convert('RGB').save(ROOT / 'scripts' / 'data' / 'ucl25-badge.png')
FRAME.save(ROOT / 'scripts' / 'data' / 'ucl25-frame.png')

# Khung trống cho đổi miniface: alpha chỉ phủ ô chân dung, trừ chữ vị trí / lương (scripts/blank_zone.py).
sys.path.insert(0, str(ROOT / 'scripts'))
import blank_zone
(ASSETS / 'portraits' / 'blank').mkdir(parents=True, exist_ok=True)
blank_zone.save('ucl25', blank_zone.zone_blank(FRAME, *blank_zone.ucl25_spec()),
                [round(FACE / H, 4), round(fx(FACE_CX) / W, 4), round(fy(FACE_BOTTOM) / H, 4)])

lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Thứ tự theo scripts/data/ucl25.csv (OVR giảm dần); tạo bởi scripts/import-ucl25.py.', 'export const ucl25Players: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/ucl25Players.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
(ROOT / 'src/ucl25-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')

pj_path = ROOT / 'src/portraits.json'
pj = json.loads(pj_path.read_text(encoding='utf-8'))
pj.setdefault('seasons', {})[SEASON] = 'ucl25'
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
(ROOT / 'scripts/data/ucl25-import-report.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')
print(f'Da nhap {len(players)} the 25UCL; chan dung {len(portraits)}; bao cao: scripts/data/ucl25-import-report.txt')
