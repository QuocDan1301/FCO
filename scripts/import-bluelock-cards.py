r"""Dựng thẻ mùa BLUE LOCK (mùa độc quyền TFC VIP) — người dùng 2026-12-23 gửi ảnh gói + danh sách 102 cầu thủ, "chỉ tối đa mức +1 là 139".

Cách chạy: python -I scripts/import-bluelock-cards.py <thư mục cờ PNG> <kho chân dung playersAction> --faces <thư mục ảnh BLUE LOCK>
  (D:\FCOvv-tmp\ch\flags D:\FCOvv-tmp\portraits-all "…\OneDrive\Hình ảnh\BLUE LOCK")
  --faces: ảnh nhân vật + cầu thủ người dùng gửi 2026-12-23 ("đưa luôn các ảnh này lên mặt thẻ BL"), bảng khớp mã thẻ → tên file ở scripts/data/bluelock-faces.json;
  BẮT BUỘC khi ghi ảnh thẻ (thiếu thì thẻ quay về chân dung FC cũ) — chỉ --data-only mới bỏ được.
  Xem thử nhanh: thêm --preview <thư mục> [id,id…] → chỉ ghi PNG thẻ ra thư mục đó, không đụng dự án.
  --only id,id…: chỉ ghi lại ảnh của các thẻ này. --data-only: không ghi ảnh thẻ nào (chỉ dữ liệu + CSS).
Danh sách scripts/data/bluelock.csv (giữ thứ tự người dùng gửi; id từ 5553), cột how ghi cách tính. Chỉ số MÌNH TỰ CHỌN (người dùng chỉ cho OVR tối đa 139),
cùng thang với PXR (mùa độc quyền đang cao nhất, cũng tối đa 139):
  - Có thẻ PXR: OVR / lương / CLB như thẻ PXR.            - Có thẻ MY / DB: OVR = cao nhất của MY / DB + 1, lương theo bảng lương MY / DB / PXR.
  - Có thẻ EL / INFINITE PRIME / NARUTO: quy về MY (EL + 1, IP + 1, NARUTO + 2) rồi + 1.
  - Còn lại: "MY tương đương" = trung vị (OVR thẻ + độ lệch trung vị của mùa đó so với MY / DB, mùa có ≥ 20 người chung), tối đa 137 nếu có thẻ ICON TM,
    136 nếu không, rồi + 1. Diego Costa, Diogo Jota, T. Walcott (chỉ có 1 thẻ ở mùa không quy đổi được) và Hulk (chưa có thẻ nào) đặt tay 133–134.
  - Vị trí / quốc tịch / tên = như thẻ sẵn có (để lấy ngày sinh, thể hình… qua FILL_FROM_LATEST). CSA vàng: như thẻ gốc hoặc hay gặp nhất; 8 người chưa có thì tự chọn.
  - Chân dung: ảnh playersAction của thẻ EL nếu có, không thì thẻ OVR cao nhất có ảnh; A. Robben / D. Villa dùng ảnh riêng my-…, Adriano cắt từ ảnh db-adriano
    (bỏ nhân vật phía sau); Hulk CHƯA CÓ ẢNH → in logo mùa mờ, chờ người dùng gửi ảnh.
Bố cục (MÌNH TỰ ĐẶT) trong lòng khiên của khung thẻ 3D "Break Limit" (scripts/data/bluelock-frame.png 504×756, khung đầu video): cột trái OVR (HTML) ·
vị trí · lục giác viền xanh có số lương · ô cấp (HTML); chân dung lớn bên phải; tên (HTML, huy hiệu mùa động phía trước) canh giữa; hàng cuối cờ · logo
TFC VIP · huy hiệu mùa. Số thứ tự #n nằm ở tấm ngũ giác đáy khung. Khung động như MY / PXR: bluelock-frame-anim.webp dùng chung + bluelock-over/<id>.webp.
"""
import csv, json, sys, unicodedata
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FLAGS, PORTRAITS = Path(sys.argv[1]), Path(sys.argv[2])
PREVIEW = Path(sys.argv[sys.argv.index('--preview') + 1]) if '--preview' in sys.argv else None
ONLY = {int(x) for x in sys.argv[sys.argv.index('--preview') + 2].split(',')} if PREVIEW and len(sys.argv) > sys.argv.index('--preview') + 2 and not sys.argv[sys.argv.index('--preview') + 2].startswith('--') else None
# --faces <thư mục>: 102 ảnh nhân vật + cầu thủ (PNG nền trong suốt) in lên thẻ thay chân dung FC; cùng nguồn với miniface bl-<tên> (import-bluelock-faces.py).
FACES = Path(sys.argv[sys.argv.index('--faces') + 1]) if '--faces' in sys.argv else None
FACE_MAP = json.loads((Path(__file__).resolve().parent / 'data/bluelock-faces.json').read_text(encoding='utf-8'))
ONLY_WRITE = {int(x) for x in sys.argv[sys.argv.index('--only') + 1].split(',')} if '--only' in sys.argv else (set() if '--data-only' in sys.argv else None)
# Ảnh đã lên bản người chơi mà vẽ lại thì đổi tên (cache trình duyệt): hậu tố cho cả ảnh thẻ lẫn bluelock-over (App.tsx tự lấy hậu tố từ tên ảnh thẻ cardFace).
# 2026-12-27: sửa chữ vị trí răng cưa → vẽ lại cả 102 thẻ.
REV = {pid: '-v2' for pid in range(5553, 5655)}
ASSETS = ROOT / 'public/assets'
ROWS = list(csv.DictReader((ROOT / 'scripts/data/bluelock.csv').open(encoding='utf-8'), delimiter='|'))
FIRST_ID = 5553
L = Image.Resampling.LANCZOS
FRAME = Image.open(ROOT / 'scripts/data/bluelock-frame.png').convert('RGBA')
W, H = FRAME.size   # 504×756

# ---------- Bố cục (px thẻ) ----------
COL_X = 150                               # tâm chung của cột trái
OVR_CY, OVR_CAP = 250, 42
POS_CY, POS_H = 296, 26
HEX_CY, HEX_R, WAGE_H = 346, 28, 21
LEVEL_BOX = (COL_X - 42, 390, COL_X + 42, 442)
FACE = 272                                # chân dung
FACE_CX, FACE_BOTTOM, FACE_RIGHT, FACE_LEFT = 268, 459, 389, 119
FACE_FADE = 30
NAME_X0, NAME_X1, NAME_CY, NAME_CAP = 120, 384, 478, 27
ROW_CY = 528
FLAG_CX, FLAG_W, FLAG_H = 200, 43, 27
TFC_CX, TFC_S = 252, 40
EMB_CX, EMB_S = 304, 40
SERIAL_CY = 598                           # tấm ngũ giác đáy khung
INK, GLOW = (234, 246, 255), (2, 8, 30)   # trắng băng trên nền xanh đen, quầng tối
HEX_INK = (92, 178, 255)


def font(size, var):
    f = ImageFont.truetype(r'C:\Windows\Fonts\bahnschrift.ttf', size)
    f.set_variation_by_name(var)
    return f


def glyphs(text, var, height, color, glow=None):
    """Chữ cao đúng height px (nét chữ hoa / số), vẽ ×6 rồi thu nhỏ; glow = màu quầng quanh chữ."""
    height = round(height); S = 6; f = font(round(height * S * 1.45), var)
    c = Image.new('L', (len(text) * height * S * 2 + 40, height * S * 3), 0)
    ImageDraw.Draw(c).text((20, 10), text, font=f, fill=255)
    a = np.asarray(c); ys, xs = np.nonzero(a > 100); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    w = max(1, round(a.shape[1] * height / a.shape[0]))
    a = np.asarray(Image.fromarray(a).resize((w, height), L)).astype(np.float32) / 255
    P = 5
    out = np.zeros((a.shape[0] + 2 * P, a.shape[1] + 2 * P, 4), np.float32)
    core = np.zeros(out.shape[:2], np.float32); core[P:P + a.shape[0], P:P + a.shape[1]] = a
    if glow is not None:
        halo = np.clip(cv2.GaussianBlur(core, (0, 0), 1.8) * 2.4, 0, 1) * .85
        out[..., :3] = np.float32(glow) / 255; out[..., 3] = halo
    # Chữ đè lên quầng theo độ mờ của nét (2026-12-27): trước đây mọi điểm có core > 0 bị tô đặc màu chữ → mép chữ răng cưa.
    ha = out[..., 3] * (1 - core); al = core + ha
    out[..., :3] = (np.float32(color) / 255 * core[..., None] + out[..., :3] * ha[..., None]) / np.maximum(al, 1e-4)[..., None]
    out[..., 3] = al
    return Image.fromarray((out * 255).clip(0, 255).astype(np.uint8), 'RGBA')


def hexagon(cx, cy, r):
    """Lục giác lương: viền xanh ~2,2 px, ruột tối mờ cho số nổi; vẽ ×4 rồi thu nhỏ."""
    S = 4; size = int((r + 5) * 2 * S)
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pts = [(size / 2 + r * S * np.cos(-np.pi / 2 + k * np.pi / 3), size / 2 + r * S * np.sin(-np.pi / 2 + k * np.pi / 3)) for k in range(6)]
    d.polygon(pts, fill=(2, 8, 30, 170))
    d.line(pts + pts[:1], fill=HEX_INK + (255,), width=round(2.2 * S), joint='curve')
    im = im.resize((size // S, size // S), L)
    return im, (round(cx - im.width / 2), round(cy - im.height / 2))


def paste_center(im, item, cx, cy):
    im.alpha_composite(item, (round(cx - item.width / 2), round(cy - item.height / 2)))


def logo(path, s):
    im = Image.open(path).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    im.thumbnail((s, s), L)
    return im


tfc, emb = logo(ASSETS / 'tfc-vip-logo.webp', TFC_S), logo(ASSETS / 'bluelock-team.webp', EMB_S)
FACE_X, FACE_Y = round(FACE_CX - FACE / 2), FACE_BOTTOM - FACE
xs = FACE_X + np.arange(FACE)
fade_x = np.clip((FACE_RIGHT - xs) / 14, 0, 1) * np.clip((xs - FACE_LEFT) / 14, 0, 1)
fade_y = np.ones(FACE); fade_y[-FACE_FADE:] = np.linspace(1, 0, FACE_FADE)


def adriano():
    """Adriano chưa có chân dung FC: cắt từ ảnh db-adriano (bỏ nhân vật Dragon Ball đứng sau), đệm vuông canh đáy."""
    im = Image.open(ASSETS / 'portraits/custom/db-adriano.webp').convert('RGBA').resize((720, 720), L)
    poly = [(414, 300), (442, 252), (520, 230), (602, 258), (632, 330), (632, 445), (612, 505), (720, 596), (720, 720), (176, 720), (203, 648), (250, 598), (305, 566), (372, 538), (408, 512), (424, 486), (408, 400)]
    m = Image.new('L', (720 * 4, 720 * 4), 0); ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in poly], fill=255)
    m = np.asarray(m.resize((720, 720), L)).astype(np.float32) / 255
    a = np.array(im); a[..., 3] = (a[..., 3] * cv2.GaussianBlur(m, (0, 0), 1.2)).astype(np.uint8)
    r, g, b = (a[..., k].astype(np.int32) for k in range(3))
    a[..., 3][(g > r * 1.12) & (g > b * 1.3) & (g > 90)] = 0   # tóc xanh chanh của nhân vật phía sau còn sót ở mép đầu
    im = Image.fromarray(a); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    side = max(im.size); sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.alpha_composite(im, ((side - im.width) // 2, side - im.height))
    return sq


# Ảnh người dùng gửi (hai nhân vật đứng cạnh nhau): thu còn 250 px và lệch phải (mép trái 146) để cột OVR / vị trí / lương chỉ chạm
# mép tóc nhân vật bên trái, không đè lên mặt — đã so với cách đặt 270 px sát mép trái lòng khiên (OVR nằm ngay trên mắt nhân vật).
OWN, OWN_X0 = 250, 146
OWN_FILES = {unicodedata.normalize('NFC', f.name): f for f in FACES.iterdir()} if FACES else {}


def own_face(pid):
    """Ảnh nhân vật + cầu thủ: cắt theo vùng có hình, đệm vuông canh đáy giữa (như miniface bl-<tên>), đặt vào ô FACE×FACE canh đáy."""
    f = OWN_FILES.get(unicodedata.normalize('NFC', FACE_MAP.get(str(pid), '')))
    if not f: return None
    im = Image.open(f).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    side = max(im.size); sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.alpha_composite(im, ((side - im.width) // 2, side - im.height))
    out = Image.new('RGBA', (FACE, FACE), (0, 0, 0, 0))
    out.alpha_composite(sq.resize((OWN, OWN), L), (OWN_X0 - FACE_X, FACE - OWN))
    return out


def face_of(pid, row):
    own = own_face(pid)
    if own: return own
    spid = row['spid']
    if spid.isdigit(): return Image.open(PORTRAITS / f'p{spid}.png').convert('RGBA').resize((FACE, FACE), L)
    if spid == 'db-adriano': return adriano().resize((FACE, FACE), L)
    if spid: return Image.open(PORTRAITS / f'p{spid}.png').convert('RGBA').resize((FACE, FACE), L)
    # chưa có ảnh: logo mùa mờ
    ph = Image.new('RGBA', (FACE, FACE), (0, 0, 0, 0)); e = logo(ASSETS / 'bluelock-team.webp', 170)
    e.putalpha(e.getchannel('A').point(lambda v: v * 2 // 5)); paste_center(ph, e, FACE / 2, FACE * .52)
    return ph


def build(pid, row):
    over = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    al = np.array(face_of(pid, row)); al[..., 3] = (al[..., 3] * fade_x[None, :] * fade_y[:, None]).astype(np.uint8)
    over.alpha_composite(Image.fromarray(al), (FACE_X, FACE_Y))
    # cột trái vẽ SAU chân dung (vai rộng không che chữ)
    hx, hpos = hexagon(COL_X, HEX_CY, HEX_R); over.alpha_composite(hx, hpos)
    paste_center(over, glyphs(row['pos'], 'Bold', POS_H, INK, GLOW), COL_X, POS_CY)
    paste_center(over, glyphs(row['wage'], 'Bold', WAGE_H, INK), COL_X, HEX_CY)
    flag = Image.open(FLAGS / f"{row['flag']}.png").convert('RGBA').resize((FLAG_W, FLAG_H), L)
    paste_center(over, flag, FLAG_CX, ROW_CY)
    paste_center(over, tfc, TFC_CX, ROW_CY)
    paste_center(over, emb, EMB_CX, ROW_CY)
    card = FRAME.copy(); card.alpha_composite(over)
    return over, card


if PREVIEW:
    PREVIEW.mkdir(parents=True, exist_ok=True)
    for i, row in enumerate(ROWS):
        pid = FIRST_ID + i
        if ONLY and pid not in ONLY: continue
        card = build(pid, row)[1]
        paste_center(card, glyphs(row['ovr'], 'Bold', OVR_CAP, (255, 255, 255), GLOW), COL_X, OVR_CY)   # OVR giả (trong game vẽ bằng HTML) để xem chữ đè lên ảnh thế nào
        card.save(PREVIEW / f'{pid}.png')
    print('xem thu ->', PREVIEW); sys.exit(0)

if FACES is None and ONLY_WRITE != set(): sys.exit('Thiếu --faces <thư mục ảnh BLUE LOCK> (ảnh trên thẻ); chỉ ghi dữ liệu thì thêm --data-only')
if FACES is not None:
    miss = [FIRST_ID + i for i in range(len(ROWS)) if not unicodedata.normalize('NFC', FACE_MAP.get(str(FIRST_ID + i), '')) in OWN_FILES]
    if miss: sys.exit(f'Thiếu ảnh cho thẻ: {miss}')
(ASSETS / 'bluelock-over').mkdir(exist_ok=True)
players, portraits = [], {}
for i, row in enumerate(ROWS):
    pid = FIRST_ID + i
    rev = REV.get(pid, '')
    path = f'/assets/bluelock-{pid}-card{rev}.webp'
    if ONLY_WRITE is None or pid in ONLY_WRITE:
        over, card = build(pid, row)
        over.save(ASSETS / 'bluelock-over' / f'{pid}{rev}.webp', quality=90, method=6)
        card.save(ASSETS / Path(path).name, quality=92, method=6)
    players.append(dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'], club=row['club'],
                        tier='bluelock', wage=int(row['wage']), cardFace=path, teamLogo='/assets/bluelock-team.webp'))
    if row['spid'].isdigit(): portraits[pid] = row['spid']

# Miniface: từ 2026-12-23 mọi thẻ BLUE LOCK dùng ảnh nhân vật + cầu thủ người dùng gửi (scripts/import-bluelock-faces.py ghi portraits/custom/bl-<tên>.webp
# và minifaces-custom.json nhãn 'BL'); trước đó chỉ 3 thẻ không có chân dung FC (Robben, Adriano, D. Villa) có mục riêng gắn theo mã thẻ ở đây.

# ---------- Khung trống đổi miniface + vùng an toàn miniface ----------
sys.path.insert(0, str(ROOT / 'scripts'))
import blank_zone
holes = [(0, POS_CY - POS_H // 2 - 5, COL_X + 48, HEX_CY + HEX_R + 5), (0, LEVEL_BOX[1] - 2, LEVEL_BOX[2] + 2, LEVEL_BOX[3] + 2)]
blank_zone.save('bluelock', blank_zone.zone_blank(FRAME, (FACE_X, FACE_Y, FACE_RIGHT, FACE_BOTTOM), holes),
                [round(FACE / H, 4), round(FACE_CX / W, 4), round(FACE_BOTTOM / H, 4)])
zp = ROOT / 'src/portrait-zones.json'
zj = json.loads(zp.read_text(encoding='utf-8'))
lv = [round(LEVEL_BOX[0] / W, 3), round(LEVEL_BOX[2] / W, 3), round(LEVEL_BOX[1] / H, 3), round(LEVEL_BOX[3] / H, 3)]
zj['tiers']['bluelock'] = {'level': lv, 'info': [0, round((COL_X + 48) / W, 3), round((OVR_CY - OVR_CAP) / H, 3), lv[2]], 'cut': round((NAME_CY - NAME_CAP) / H, 3), 'inset': 0.045}
zp.write_text(json.dumps(zj, ensure_ascii=False), encoding='utf-8', newline='\n')

# ---------- CSS ----------
OVR_PX, NAME_PX = OVR_CAP / .711, NAME_CAP / .711
px = lambda v: f'{v / W * 100:.2f}%'
py = lambda v: f'{v / H * 100:.2f}%'
cqw = lambda v: f'{v / W * 100:.2f}cqw'
css = ['/* BLUE LOCK (mùa độc quyền TFC VIP): tạo bởi scripts/import-bluelock-cards.py, đừng sửa tay. Thẻ dựng từ khung thẻ 3D Break Limit',
       '   (scripts/data/bluelock-frame.png) + chân dung; OVR / tên / cấp vẽ bằng HTML; chữ trắng băng có quầng tối trên nền xanh đen. */',
       '.rarity-dot.bluelock{background:#2f8cff}',
       f'.player-card.face-art.season-bluelock{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-bluelock>.face-art-img{filter:drop-shadow(0 0 6px #2f8cff40)}',
       f'.season-bluelock .face-art-ovr{{left:{px(COL_X - 50)};top:{py(OVR_CY - .4855 * OVR_PX)};width:{px(100)};font-size:{cqw(OVR_PX)};color:#ffffff;background:none;transform:none;text-align:center;letter-spacing:-.01em;line-height:1;text-shadow:0 0 .12em #02081e,0 0 .3em #2f8cffaa}}',
       f'.season-bluelock .face-art-level{{left:{px(LEVEL_BOX[0])};top:{py(LEVEL_BOX[1])};width:{px(LEVEL_BOX[2] - LEVEL_BOX[0])};height:{py(LEVEL_BOX[3] - LEVEL_BOX[1])};transform:none;object-fit:contain}}',
       f'.season-bluelock{{--name-size:{cqw(NAME_PX)};--name-color:#eaf6ff;--nx:{px(NAME_X0)};--nw:{px(NAME_X1 - NAME_X0)};--ny:{py(NAME_CY)}}}',
       '.season-bluelock .face-art-name{top:var(--ny);transform:translateY(-50%);height:1.28em;display:flex;align-items:center;justify-content:center;text-shadow:0 0 .2em #02081e,0 .04em .1em #000c;z-index:2}',
       '.season-bluelock .face-art-name>b{display:inline-flex;align-items:center;gap:.2em;padding:0;flex:none;width:max-content;font-size:calc(1em * var(--identity-scale,1));line-height:1.15}',
       '.season-bluelock .face-art-name>b::before{content:"";flex:none;width:1.267em;height:1em;background:url(/assets/seasons/bluelock.webp) center/contain no-repeat}',
       '[data-tone=bluelock]{--shop-tone:#2f8cff;--shop-tone2:#06143a}',
       '.season-tag-bluelock{color:#8fc8ff}',
       '.reveal-bluelock .reveal-panel{--led:#6fb8ff;--led2:#040c26;border-color:#2f8cff66}',
       '.reveal-bluelock .reveal-stats dt{color:#ffffff}',
       '.reveal-bluelock .reveal-podium{background:linear-gradient(180deg,#0c2a6a,#030816);border-top-color:#6fb8ff}',
       '.reveal-bluelock .reveal-podium span{color:#ffffff}',
       # CardGeometry already normalizes the main reveal card. Only shrink secondary slots.
       '.secondary-player>.player-card.season-bluelock{width:73%}',
       '.secondary-player:has(>.player-card.season-bluelock){flex-basis:calc(var(--secondary-card-width) * .73)}',
       '.secondary-player:has(>.player-card.season-bluelock)>.player-card{width:100%}',
       # Số thứ tự sở hữu #n như EL / MY / PXR: nằm ở tấm ngũ giác đáy khung.
       f".season-bluelock .card-serial{{position:absolute;left:50%;top:{py(SERIAL_CY - 11)};z-index:4;transform:translateX(-50%);padding:0 .2em;background:none;color:#eaf6ff;font-family:Bahnschrift,'Segoe UI',Arial,sans-serif;font-style:italic;font-weight:800;font-size:4.2cqw;line-height:1.1;letter-spacing:.02em;text-shadow:0 0 .2em #02081e,0 0 .5em #02081e,0 .04em .1em #000c;white-space:nowrap;pointer-events:auto}}"]
(ROOT / 'src/bluelock-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')

lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Mùa BLUE LOCK (độc quyền TFC VIP): thứ tự theo scripts/data/bluelock.csv (thứ tự người dùng gửi); tạo bởi scripts/import-bluelock-cards.py, đừng sửa tay.',
         'export const bluelockPlayers: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/bluelockPlayers.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')

# ---------- Chân dung (portraits.json cards) ----------
pj_path = ROOT / 'src/portraits.json'
pj = json.loads(pj_path.read_text(encoding='utf-8'))
for pid, spid in portraits.items():
    pj['cards'][str(pid)] = spid
    out = ASSETS / 'portraits' / f'{spid}.webp'
    if not out.exists():
        Image.open(PORTRAITS / f'p{spid}.png').convert('RGBA').resize((112, 112), L).save(out, quality=90, method=6)
pj_path.write_text(json.dumps(pj, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
print(f'Da dung {len(players)} the BLUE LOCK; chan dung so {len(portraits)}')
