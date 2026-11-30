"""Nhập mùa DR (DERBY RIVALS, mã FC Online 881; người dùng 2026-11-30: "thêm mùa DR, dữ liệu cầu thủ lấy trên fifaaddict.com").
Cách chạy: python -I scripts/import-dr.py <thư mục nguồn> <thư mục cờ PNG> <kho chân dung playersAction>
Thư mục nguồn (người dùng gửi): frame.png (khung thẻ trống Garena 210×336), badge.png (huy hiệu DR tròn), tunnel.png (nền 1376×768),
pack.png (ảnh gói — nếu có); fc.png = biểu tượng FC trắng (như CH / DCB).
Danh sách scripts/data/dr.csv: 35 thẻ từ fifaaddict.com (fo4db?class=dr: tên, vị trí, OVR, uid → spid, CSA vàng, kỹ thuật, chân) + trang
chi tiết /fo4db/pid<uid> (lương, chiều cao, cân nặng, ngày sinh); Garena chưa có mùa 881. Quốc tịch theo thẻ mùa khác của chính cầu thủ.
Đội "Derby Rivals" (huyền thoại) = 'Tự do' dùng huy hiệu DR làm logo đội.
Thẻ dựng như FC AMBASSADOR (cùng loại khung Garena, khung 254×276 → ×1,5 = 380×414): khung + chân dung p<spid>.png (mùa 881; thiếu thì
mùa khác của chính cầu thủ) + vị trí, ô lục giác lương, nhãn DR, hàng cờ · FC · huy hiệu. OVR / tên / cấp vẽ bằng HTML (dr-cards.css).
"""
import csv, glob, json, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE, FLAGS, PORTRAITS = (Path(a) for a in sys.argv[1:4])
ASSETS = ROOT / 'public/assets'
ROWS = list(csv.DictReader((ROOT / 'scripts/data/dr.csv').open(encoding='utf-8'), delimiter='|'))
assert len(ROWS) == 35
FIRST_ID = 4465
SEASON = '881'

W, H = 380, 414                       # = thẻ AMB 254×276 × 1,5 (cùng tỉ lệ khung với mọi thẻ)
K = 1.5
FRAME_H = H                           # khung 210×336 phóng cao bằng thẻ
FACE = round(.52 * H)                 # ô chân dung như khung trống AMB (portrait-blank.json amb box [.52, .56, .726])
FACE_CX, FACE_BOTTOM = round(.56 * W), round(.726 * H)
POS_CX, POS_TOP, POS_H = 69.5 * K, 81 * K, 14 * K          # chữ vị trí như "CB" thẻ AMB
HEX_C, HEX_R = (71 * K, 117 * K), 18.5 * K                 # ô lục giác lương
TAG_BOX = (66 * K, 205 * K, 100 * K, 228 * K)              # nhãn DR (chỗ biểu tượng FC của thẻ AMB)
ROW_CX, ROW_CY, ROW_GAP = 127 * K, 244 * K, 10             # hàng cờ · FC · huy hiệu
FLAG_W, FLAG_H, FC_H, LOGO_S = 36, 27, 26, 32
GOLD = (236, 214, 160)


def font(size, var):
    f = ImageFont.truetype(r'C:\Windows\Fonts\bahnschrift.ttf', size)
    f.set_variation_by_name(var)
    return f


def glyphs(text, var, height, color, shadow=True):
    """Chữ cao đúng `height` px (đo theo nét chữ hoa / số), vẽ to ×6 rồi thu nhỏ cho mượt; trả ảnh RGBA cắt sát."""
    height = round(height); S = 6; f = font(round(height * S * 1.45), var)
    c = Image.new('L', (len(text) * height * S * 2 + 40, height * S * 3), 0)
    ImageDraw.Draw(c).text((20, 10), text, font=f, fill=255)
    a = np.asarray(c); ys, xs = np.nonzero(a > 100); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    w = max(1, round(a.shape[1] * height / a.shape[0]))
    a = np.asarray(Image.fromarray(a).resize((w, round(height)), Image.Resampling.LANCZOS)).astype(np.float32) / 255
    out = np.zeros((a.shape[0] + 4, a.shape[1] + 4, 4), np.float32)
    if shadow: out[3:3 + a.shape[0], 3:3 + a.shape[1], 3] = a * .75
    out[1:1 + a.shape[0], 1:1 + a.shape[1], :3] = color
    top = np.zeros_like(out); top[1:1 + a.shape[0], 1:1 + a.shape[1], 3] = a
    out[..., :3] = np.where(top[..., 3:4] > 0, color, 0)
    out[..., 3] = np.maximum(out[..., 3], top[..., 3])
    return Image.fromarray((out * [1, 1, 1, 255]).clip(0, 255).astype(np.uint8), 'RGBA')


def paste_center(im, item, cx, cy):
    im.alpha_composite(item, (round(cx - item.width / 2), round(cy - item.height / 2)))


def hexagon(d, c, r, width, fill):
    pts = [(c[0] + r * np.cos(np.radians(a)), c[1] + r * np.sin(np.radians(a))) for a in range(-90, 270, 60)]
    d.polygon(pts, outline=fill, width=width)


def portrait_path(spid):
    p = PORTRAITS / f'p{spid}.png'
    if p.exists(): return p
    alt = sorted(glob.glob(str(PORTRAITS / f'p???{int(spid) % 1000000:06d}.png')), reverse=True)
    return Path(alt[0]) if alt else None


# Khung: 210×336 phóng cao 414, đặt giữa khung 380×414 (hai bên trong suốt như thẻ AMB).
src_frame = Image.open(SOURCE / 'frame.png').convert('RGBA')
fw = round(src_frame.width * FRAME_H / src_frame.height)
FRAME = Image.new('RGBA', (W, H), (0, 0, 0, 0))
FRAME.alpha_composite(src_frame.resize((fw, FRAME_H), Image.Resampling.LANCZOS), ((W - fw) // 2, 0))
FX0, FX1 = (W - fw) // 2, (W - fw) // 2 + fw

crest = Image.open(SOURCE / 'badge.png').convert('RGBA')
crest = crest.crop(crest.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox())
fc_mark = Image.open(SOURCE / 'fc.png').convert('RGBA')
fc_mark = fc_mark.resize((round(fc_mark.width * FC_H / fc_mark.height), FC_H), Image.Resampling.LANCZOS)


USER_BADGE = ROOT / 'scripts' / 'data' / 'dr-badge-user.png'   # khung mùa DR người dùng gửi 2026-11-30 (33×26, góc bo trong suốt)


def make_tag(h):
    """Nhãn mùa "DR" trên thẻ: phóng ảnh khung mùa người dùng gửi theo chiều cao h."""
    b = Image.open(USER_BADGE).convert('RGBA')
    return b.resize((round(b.width * h / b.height), h), Image.Resampling.LANCZOS)

tag = make_tag(round(TAG_BOX[3] - TAG_BOX[1]))
fade_y = np.ones(FACE); fade_y[-34:] = np.linspace(1, 0, 34)
face_x = FACE_CX - FACE // 2
players, portraits, report = [], {}, []
for i, row in enumerate(ROWS):
    pid = FIRST_ID + i
    im = FRAME.copy()
    src = portrait_path(row['spid'])
    if src:
        face = Image.open(src).convert('RGBA').resize((FACE, FACE), Image.Resampling.LANCZOS)
        al = np.array(face)
        xs_abs = face_x + np.arange(FACE)
        fade_x = np.clip((FX1 - 14 - xs_abs) / 10, 0, 1)
        al[..., 3] = (al[..., 3] * fade_y[:, None] * fade_x[None, :]).astype(np.uint8)
        im.alpha_composite(Image.fromarray(al), (face_x, FACE_BOTTOM - FACE))
        portraits[pid] = src.stem[1:]
        if not src.stem.startswith('p' + SEASON): report.append(f'chân dung mùa khác ({src.stem[1:4]}): {row["name"]}')
    else:
        report.append(f'không có chân dung: {row["name"]}')
    d = ImageDraw.Draw(im)
    paste_center(im, glyphs(row['pos'], 'SemiLight Condensed', POS_H, (255, 255, 255)), POS_CX, POS_TOP + POS_H / 2)
    hexagon(d, HEX_C, HEX_R, 3, (255, 255, 255, 255))
    paste_center(im, glyphs(row['wage'], 'Bold', round(HEX_R * .78), (255, 255, 255)), HEX_C[0], HEX_C[1])
    paste_center(im, tag, (TAG_BOX[0] + TAG_BOX[2]) / 2, (TAG_BOX[1] + TAG_BOX[3]) / 2)
    flag = Image.open(FLAGS / f"{row['flag']}.png").convert('RGBA').resize((FLAG_W, FLAG_H), Image.Resampling.LANCZOS)
    logo = crest.copy(); logo.thumbnail((LOGO_S, LOGO_S), Image.Resampling.LANCZOS)
    items = [(flag, FLAG_W), (fc_mark, fc_mark.width), (logo, LOGO_S)]
    x = ROW_CX - (sum(w for _, w in items) + ROW_GAP * (len(items) - 1)) / 2
    for item, slot in items:
        im.alpha_composite(item, (round(x + (slot - item.width) / 2), round(ROW_CY - item.height / 2)))
        x += slot + ROW_GAP
    path = f'/assets/dr-{pid}-card.webp'
    im.save(ASSETS / Path(path).name, quality=92, method=6)
    players.append(dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'],
                        club=row['club'], tier='dr', wage=int(row['wage']), cardFace=path, teamLogo='/assets/dr-team.webp'))

sq = max(crest.size); team = Image.new('RGBA', (sq, sq), (0, 0, 0, 0)); team.alpha_composite(crest, ((sq - crest.width) // 2, (sq - crest.height) // 2))
team.save(ASSETS / 'dr-team.png')
team.save(ASSETS / 'dr-team.webp', lossless=True)
tag.save(ROOT / 'scripts' / 'data' / 'dr-badge.png')
Image.open(USER_BADGE).save(ROOT / 'scripts' / 'data' / 'dr-badge-large.png')
FRAME.save(ROOT / 'scripts' / 'data' / 'dr-frame.png')
tunnel = Image.open(SOURCE / 'tunnel.png').convert('RGB')
tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), Image.Resampling.LANCZOS).save(ASSETS / 'dr-tunnel.webp', quality=94)
if (SOURCE / 'pack.png').exists():
    pack = Image.open(SOURCE / 'pack.png').convert('RGBA')
    pack = pack.resize((1696, round(pack.height * 1696 / pack.width)), Image.Resampling.LANCZOS)
    pack.save(ASSETS / 'dr-back.png'); pack.save(ASSETS / 'dr-back.webp', quality=92, method=6)
else:
    report.append('chưa có pack.png: ảnh gói dr-back.webp chưa tạo')

# Khung trống đổi miniface (portraits/blank/dr.webp): alpha = vùng thay nền + miniface — trong viền, phải cột thông tin, trên nhãn DR / tên.
fa = np.array(FRAME)
inside = cv2.erode((fa[..., 3] > 200).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * 12 + 1, 2 * 12 + 1))) > 0
yy, xx = np.mgrid[0:H, 0:W]
zone = (xx > 140) & (yy > 20) & (yy < FACE_BOTTOM + 2)
a = cv2.GaussianBlur((zone & inside).astype(np.float32), (5, 5), 0)
blank = np.dstack([fa[..., :3], (a * 255).round().astype(np.uint8)])
(ASSETS / 'portraits' / 'blank').mkdir(parents=True, exist_ok=True)
Image.fromarray(blank, 'RGBA').save(ASSETS / 'portraits' / 'blank' / 'dr.webp', 'WEBP', quality=90, method=6)
bj_path = ROOT / 'src/portrait-blank.json'
bj = json.loads(bj_path.read_text(encoding='utf-8'))
bj['tiers']['dr'] = {'box': [round(FACE / H, 4), round(FACE_CX / W, 4), round(FACE_BOTTOM / H, 4)]}
bj_path.write_text(json.dumps(bj, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')

pct = lambda v, t: f'{v / t * 100:.2f}%'
css = ['/* DR (DERBY RIVALS): tạo bởi scripts/import-dr.py. Thẻ dựng từ khung trống Garena + chân dung, bố cục như FC AMBASSADOR; OVR / tên / cấp vẽ bằng HTML. */',
       '.rarity-dot.dr{background:#d9b878}',
       f'.player-card.face-art.season-dr{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-dr>.face-art-img{filter:drop-shadow(0 0 4px #f5dca080) drop-shadow(0 0 14px #b8904a55)}',
       '.season-dr .face-art-ovr{left:19.29%;top:16.3%;width:16.93%;height:9.4%;font-size:11.3cqw;background:none;text-shadow:0 1px 3px #000c;color:#fff;transform:none;display:flex;align-items:center;justify-content:center;letter-spacing:-.03em;line-height:1}',
       '.season-dr .face-art-level{left:18.5%;top:61.6%;width:18.11%;height:10.1%;transform:none;object-fit:fill}',
       f'.season-dr{{--name-size:6.6cqw;--name-color:#ffffff;--nx:{pct(106 * K, W)};--nw:{pct(92 * K, W)};--ny:{pct(224 * K, H)}}}',
       '.season-dr .face-art-name{text-align:left;text-shadow:0 .05em .16em #000e}',
       '[data-tone=dr]{--shop-tone:#d9b878;--shop-tone2:#2a2016}',
       '.season-tag-dr{color:#ecd6a0}',
       '.reveal-dr .reveal-panel{--led:#ffe2a8;--led2:#1c140c;border-color:#d9b87866}',
       '.reveal-dr .reveal-stats dt{color:#ffffff}',
       '.reveal-dr .reveal-podium{background:linear-gradient(180deg,#3b2c1a,#120d08);border-top-color:#d9b878}',
       '.reveal-dr .reveal-podium span{color:#ffffff}']
lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Thứ tự theo scripts/data/dr.csv (OVR giảm dần, như fifaaddict); tạo bởi scripts/import-dr.py.', 'export const drPlayers: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/drPlayers.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
(ROOT / 'src/dr-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')

pj_path = ROOT / 'src/portraits.json'
pj = json.loads(pj_path.read_text(encoding='utf-8'))
pj.setdefault('seasons', {})[SEASON] = 'dr'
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
(ROOT / 'scripts/data/dr-import-report.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')
print(f'Da nhap {len(players)} the DR; chan dung {len(portraits)}; bao cao: scripts/data/dr-import-report.txt')