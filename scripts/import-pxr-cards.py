r"""Dựng thẻ mùa PXR (PHOENIX RISING) — người dùng 2026-12-15 gửi danh sách 31 cầu thủ, "Ovr cao nhất 139" (không kèm chỉ số / ảnh mẫu).

Cách chạy: python -I scripts/import-pxr-cards.py <thư mục cờ PNG> <kho chân dung playersAction>   (D:\FCOvv-tmp\ch\flags D:\FCOvv-tmp\portraits-all)
  Xem thử nhanh: thêm --preview <thư mục> [id,id…] → chỉ ghi PNG thẻ ra thư mục đó, không đụng dự án.
  Ảnh thẻ dùng ảnh độc quyền (cầu thủ + cánh phượng hoàng, 2026-12-15): thêm --faces D:\FCOvv-tmp\pxr\faces (file <mã thẻ>.*); thiếu ảnh thì dùng chân dung FC.
Danh sách scripts/data/pxr.csv (giữ thứ tự người dùng gửi; id từ 4855). Chỉ số MÌNH TỰ CHỌN (người dùng chỉ cho OVR tối đa 139):
  - Có thẻ MY / DB: OVR = cao nhất của MY / DB + 1 (Cristiano Ronaldo, L. Messi 138 → 139), lương / CLB như thẻ MY (không có MY thì DB).
  - Không có: OVR = "MY tương đương" + 1 — quy đổi thẻ đang có theo độ lệch trung vị từng mùa so với MY / DB (mùa có ≥ 20 người chung,
    như cách làm mùa MY / DB); lương theo bảng lương MY / DB ở mức đó; CLB theo thẻ mùa mới nhất (SEASON_CODE).
  - Vị trí = vị trí đầu tiên người dùng ghi. Quốc tịch / tên = như thẻ sẵn có (để lấy được ngày sinh, thể hình… qua FILL_FROM_LATEST).
  - Chân dung: ảnh playersAction của thẻ MY (tức ảnh EL) nếu có, không thì thẻ OVR cao nhất có ảnh; A. Robben dùng ảnh riêng my-a-robben.
Bố cục (MÌNH TỰ ĐẶT, người dùng chưa gửi ảnh mẫu) trong ô tối giữa khiên của khung trống (scripts/data/pxr-frame.png 504×752, khung đầu
của Phoenix-V6.webp, không đổi màu): cột trái OVR (HTML) · vị trí · lục giác viền vàng có số lương · ô cấp (HTML); chân dung lớn bên phải; tên (HTML, huy hiệu
mùa động phía trước) canh giữa dưới chân dung; hàng cuối cờ · logo TFC VIP · huy hiệu phượng hoàng. Chữ vàng có quầng tối cho nổi trên nền đỏ đen.
Khung động như MY: pxr-frame-anim.webp dùng chung + pxr-over/<id>.webp (mọi thứ vẽ thêm trên khung, nền trong suốt).
"""
import csv, json, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FLAGS, PORTRAITS = Path(sys.argv[1]), Path(sys.argv[2])
PREVIEW = Path(sys.argv[sys.argv.index('--preview') + 1]) if '--preview' in sys.argv else None
ONLY = {int(x) for x in sys.argv[sys.argv.index('--preview') + 2].split(',')} if PREVIEW and len(sys.argv) > sys.argv.index('--preview') + 2 and not sys.argv[sys.argv.index('--preview') + 2].startswith('--') else None
# --faces <thư mục>: ảnh độc quyền người dùng gửi 2026-12-15 (<mã thẻ>.webp|png, cầu thủ + cánh phượng hoàng, nền trong suốt) in lên thẻ thay chân dung FC.
FACES = Path(sys.argv[sys.argv.index('--faces') + 1]) if '--faces' in sys.argv else None
# --only id,id…: chỉ ghi lại ảnh thẻ / lớp khung của các thẻ này (thẻ khác giữ file cũ); các file dữ liệu vẫn ghi đủ.
ONLY_WRITE = {int(x) for x in sys.argv[sys.argv.index('--only') + 1].split(',')} if '--only' in sys.argv else None
# Ảnh đã lên bản người chơi mà vẽ lại thì đổi tên (cache trình duyệt): hậu tố cho cả ảnh thẻ lẫn pxr-over (cùng một hậu tố).
# 2026-12-16: Ronaldo / Z. Ibrahimović / R. Gullit lên OVR 139, lương 38 (lương in trên ảnh).
# 2026-12-27: sửa chữ vị trí răng cưa → vẽ lại cả 31 thẻ. App.tsx lấy hậu tố lớp pxr-over từ tên ảnh thẻ (cardFace), không cần thêm vào OVER_REV nữa.
REV = {pid: '-v2' for pid in range(4855, 4886)} | {4856: '-v3', 4860: '-v3', 4874: '-v3'}
ASSETS = ROOT / 'public/assets'
ROWS = list(csv.DictReader((ROOT / 'scripts/data/pxr.csv').open(encoding='utf-8'), delimiter='|'))
FIRST_ID = 4855
L = Image.Resampling.LANCZOS
FRAME = Image.open(ROOT / 'scripts/data/pxr-frame.png').convert('RGBA')
W, H = FRAME.size   # 504×752

# ---------- Bố cục (px thẻ) ----------
COL_X = 166                               # tâm cột OVR / vị trí / lương
OVR_CY, OVR_CAP = 243, 34                 # số OVR (HTML): tâm + cao chữ số
POS_CY, POS_H = 287, 21                   # chữ vị trí
HEX_CY, HEX_R, WAGE_H = 333, 23, 16       # lục giác lương (viền vàng, đỉnh nhọn trên / dưới)
LEVEL_BOX = (141, 470, 191, 503)          # ô cấp (HTML)
FACE = 300                                # chân dung
FACE_CX, FACE_BOTTOM, FACE_RIGHT, FACE_LEFT = 292, 512, 392, 132
FACE_FADE = 34
NAME_LIFT = 7                             # nâng dòng tên + huy hiệu (HTML) lên 7 px so với tâm chữ in gốc (người dùng 2026-12-15 "nâng huy hiệu và tên lên 1 tí"); không đổi 'cut'
BADGE_H = 32                              # huy hiệu mùa trước tên (HTML ::before; seasons/pxr.webp 76×60); 25 → 32 (người dùng 2026-12-15: "khung mùa bị nhỏ và hơi dồn xuống dưới")
NAME_X0, NAME_X1, NAME_CY, NAME_CAP = 134, 386, 530, 18
ROW_CY = 562
FLAG_CX, FLAG_W, FLAG_H = 204, 38, 23
TFC_CX, TFC_S = 252, 37
PXL_CX, PXL_S = 300, 40
INK, GLOW = (255, 216, 128), (30, 6, 2)   # vàng kem trên nền đỏ đen, quầng tối
HEX_INK = (234, 182, 86)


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
        halo = np.clip(cv2.GaussianBlur(core, (0, 0), 1.8) * 2.4, 0, 1) * .8
        out[..., :3] = np.float32(glow) / 255; out[..., 3] = halo
    # Chữ đè lên quầng theo độ mờ của nét (2026-12-27): trước đây mọi điểm có core > 0 bị tô đặc màu chữ → mép chữ răng cưa.
    ha = out[..., 3] * (1 - core); al = core + ha
    out[..., :3] = (np.float32(color) / 255 * core[..., None] + out[..., :3] * ha[..., None]) / np.maximum(al, 1e-4)[..., None]
    out[..., 3] = al
    return Image.fromarray((out * 255).clip(0, 255).astype(np.uint8), 'RGBA')


def hexagon(cx, cy, r):
    """Lục giác lương: viền vàng ~2,4 px, ruột tối mờ cho số nổi; vẽ ×4 rồi thu nhỏ."""
    S = 4; size = int((r + 5) * 2 * S)
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pts = [(size / 2 + r * S * np.cos(-np.pi / 2 + k * np.pi / 3), size / 2 + r * S * np.sin(-np.pi / 2 + k * np.pi / 3)) for k in range(6)]
    d.polygon(pts, fill=(20, 4, 2, 150))
    d.line(pts + pts[:1], fill=HEX_INK + (255,), width=round(2.4 * S), joint='curve')
    im = im.resize((size // S, size // S), L)
    return im, (round(cx - im.width / 2), round(cy - im.height / 2))


def paste_center(im, item, cx, cy):
    im.alpha_composite(item, (round(cx - item.width / 2), round(cy - item.height / 2)))


def logo(path, s):
    im = Image.open(path).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    im.thumbnail((s, s), L)
    return im


tfc, pxl = logo(ASSETS / 'tfc-vip-logo.webp', TFC_S), logo(ASSETS / 'pxr-team.webp', PXL_S)
FACE_X, FACE_Y = round(FACE_CX - FACE / 2), FACE_BOTTOM - FACE
xs = FACE_X + np.arange(FACE)
fade_x = np.clip((FACE_RIGHT - xs) / 14, 0, 1) * np.clip((xs - FACE_LEFT) / 14, 0, 1)
fade_y = np.ones(FACE); fade_y[-FACE_FADE:] = np.linspace(1, 0, FACE_FADE)


def own_face(pid):
    """Ảnh độc quyền: cắt theo vùng có hình, đệm vuông canh đáy giữa (như miniface pxr-<tên>), cỡ FACE."""
    f = next(FACES.glob(f'{pid}.*'), None) if FACES else None
    if not f: return None
    im = Image.open(f).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox())
    side = max(im.size); sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.alpha_composite(im, ((side - im.width) // 2, side - im.height))
    return sq.resize((FACE, FACE), L)


def build(pid, row):
    over = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    spid = row['spid']
    face = own_face(pid) or Image.open(PORTRAITS / f'p{spid}.png').convert('RGBA').resize((FACE, FACE), L)
    al = np.array(face); al[..., 3] = (al[..., 3] * fade_x[None, :] * fade_y[:, None]).astype(np.uint8)
    over.alpha_composite(Image.fromarray(al), (FACE_X, FACE_Y))
    # cột trái vẽ SAU chân dung (vai rộng không che chữ)
    hx, hpos = hexagon(COL_X, HEX_CY, HEX_R); over.alpha_composite(hx, hpos)
    paste_center(over, glyphs(row['pos'], 'Bold', POS_H, INK, GLOW), COL_X, POS_CY)
    paste_center(over, glyphs(row['wage'], 'Bold', WAGE_H, INK), COL_X, HEX_CY)
    flag = Image.open(FLAGS / f"{row['flag']}.png").convert('RGBA').resize((FLAG_W, FLAG_H), L)
    paste_center(over, flag, FLAG_CX, ROW_CY)
    paste_center(over, tfc, TFC_CX, ROW_CY)
    paste_center(over, pxl, PXL_CX, ROW_CY)
    card = FRAME.copy(); card.alpha_composite(over)
    return over, card


if PREVIEW:
    PREVIEW.mkdir(parents=True, exist_ok=True)
    for i, row in enumerate(ROWS):
        pid = FIRST_ID + i
        if ONLY and pid not in ONLY: continue
        build(pid, row)[1].save(PREVIEW / f'{pid}.png')
    print('xem thu ->', PREVIEW); sys.exit(0)

(ASSETS / 'pxr-over').mkdir(exist_ok=True)
players, portraits = [], {}
for i, row in enumerate(ROWS):
    pid = FIRST_ID + i
    rev = REV.get(pid, '')
    path = f'/assets/pxr-{pid}-card{rev}.webp'
    if ONLY_WRITE is None or pid in ONLY_WRITE:
        over, card = build(pid, row)
        over.save(ASSETS / 'pxr-over' / f'{pid}{rev}.webp', quality=90, method=6)
        card.save(ASSETS / Path(path).name, quality=92, method=6)
    players.append(dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'], club=row['club'],
                        tier='pxr', wage=int(row['wage']), cardFace=path, teamLogo='/assets/pxr-team.webp'))
    if row['spid'].isdigit(): portraits[pid] = row['spid']

# ---------- Khung trống đổi miniface + vùng an toàn miniface ----------
sys.path.insert(0, str(ROOT / 'scripts'))
import blank_zone
holes = [(0, POS_CY - 16, COL_X + 34, HEX_CY + HEX_R + 5), (0, LEVEL_BOX[1] - 2, LEVEL_BOX[2] + 2, LEVEL_BOX[3] + 2)]
blank_zone.save('pxr', blank_zone.zone_blank(FRAME, (FACE_X, FACE_Y, FACE_RIGHT, FACE_BOTTOM), holes),
                [round(FACE / H, 4), round(FACE_CX / W, 4), round(FACE_BOTTOM / H, 4)])
zp = ROOT / 'src/portrait-zones.json'
zj = json.loads(zp.read_text(encoding='utf-8'))
lv = [round(LEVEL_BOX[0] / W, 3), round(LEVEL_BOX[2] / W, 3), round(LEVEL_BOX[1] / H, 3), round(LEVEL_BOX[3] / H, 3)]
zj['tiers']['pxr'] = {'level': lv, 'info': [0, round((COL_X + 34) / W, 3), round((OVR_CY - OVR_CAP) / H, 3), lv[2]], 'cut': round((NAME_CY - NAME_CAP) / H, 3), 'inset': 0.045}
zp.write_text(json.dumps(zj, ensure_ascii=False), encoding='utf-8', newline='\n')

# ---------- CSS ----------
OVR_PX, NAME_PX = OVR_CAP / .711, NAME_CAP / .711
px = lambda v: f'{v / W * 100:.2f}%'
py = lambda v: f'{v / H * 100:.2f}%'
cqw = lambda v: f'{v / W * 100:.2f}cqw'
css = ['/* PXR (PHOENIX RISING, mùa độc quyền TFC VIP): tạo bởi scripts/import-pxr-cards.py, đừng sửa tay. Thẻ dựng từ khung trống phượng hoàng lửa',
       '   (scripts/data/pxr-frame.png) + chân dung; OVR / tên / cấp vẽ bằng HTML; chữ vàng kem có quầng tối trên nền đỏ đen. */',
       '.rarity-dot.pxr{background:#e8452a}',
       f'.player-card.face-art.season-pxr{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-pxr>.face-art-img{filter:drop-shadow(0 0 6px #ff7a2a40)}',
       f'.season-pxr .face-art-ovr{{left:{px(COL_X - 50)};top:{py(OVR_CY - .4855 * OVR_PX)};width:{px(100)};font-size:{cqw(OVR_PX)};color:#ffd880;background:none;transform:none;text-align:center;letter-spacing:-.01em;line-height:1;text-shadow:0 0 .12em #1e0602,0 0 .3em #ff6a1a66}}',
       f'.season-pxr .face-art-level{{left:{px(LEVEL_BOX[0])};top:{py(LEVEL_BOX[1])};width:{px(LEVEL_BOX[2] - LEVEL_BOX[0])};height:{py(LEVEL_BOX[3] - LEVEL_BOX[1])};transform:none;object-fit:fill}}',
       f'.season-pxr{{--name-size:{cqw(NAME_PX)};--name-color:#ffe2a6;--nx:{px(NAME_X0)};--nw:{px(NAME_X1 - NAME_X0)};--ny:{py(NAME_CY - NAME_LIFT + .34 * NAME_PX)}}}',
       ".season-pxr .face-art-name{height:1.62em;text-align:center;text-shadow:0 0 .2em #1e0602,0 .04em .1em #000c;font-family:Bahnschrift,'Segoe UI',Arial,sans-serif;font-weight:700}",
       '.season-pxr .face-art-name.is-long{text-align:left}',
       # Huy hiệu mùa PXR (ảnh động seasons/pxr.webp, 76×60) trước tên; ô tên nới 1,62em như DB để đáy huy hiệu không bị cắt.
       f'.season-pxr .face-art-name>b::before{{content:"";display:inline-block;width:{BADGE_H * 76 / 60 / NAME_PX:.3f}em;height:{BADGE_H / NAME_PX:.3f}em;margin-right:.24em;vertical-align:{.3555 - BADGE_H / NAME_PX / 2:.3f}em;background:url(/assets/seasons/pxr.webp) center/100% 100% no-repeat}}',
       '[data-tone=pxr]{--shop-tone:#e8452a;--shop-tone2:#3a0c08}',
       '.season-tag-pxr{color:#ffc24a}',
       '.reveal-pxr .reveal-panel{--led:#ffc24a;--led2:#2a0806;border-color:#e8452a66}',
       '.reveal-pxr .reveal-stats dt{color:#ffffff}',
       '.reveal-pxr .reveal-podium{background:linear-gradient(180deg,#5a140c,#1a0503);border-top-color:#ffc24a}',
       '.reveal-pxr .reveal-podium span{color:#ffffff}',
       # Khung 504:752 cao hơn thẻ thường (666:725) ~37% → như DB / MY: thu thẻ ở màn mở thẻ, thu ô ở dải thẻ phụ (1.0886 / 1.4921 = 73%).
       '.reveal-pxr .reveal-card>.player-card.season-pxr{scale:.76;transform-origin:50% 18%}',
       '.secondary-player>.player-card.season-pxr{width:73%}',
       '.secondary-player:has(>.player-card.season-pxr){flex-basis:calc(var(--secondary-card-width) * .73)}',
       '.secondary-player:has(>.player-card.season-pxr)>.player-card{width:100%}',
       # Số thứ tự sở hữu #n (người dùng 2026-12-15 "làm số thứ tự cho mùa PXR giống vậy"): chữ nghiêng in thẳng lên thẻ như EL / MY; giữa mép trên đã có
       # phượng hoàng + đầu cầu thủ nên đặt ở góc trên trái lòng khung, trên chữ vị trí.
       ".season-pxr .card-serial{position:absolute;left:auto;right:27%;top:24.5%;z-index:4;transform:none;padding:0 .2em;background:none;color:#ffd880;font-family:Bahnschrift,'Segoe UI',Arial,sans-serif;font-style:italic;font-weight:800;font-size:5.2cqw;line-height:1.1;letter-spacing:.02em;text-shadow:0 0 .2em #1e0602,0 .04em .1em #000c;white-space:nowrap;pointer-events:auto}",
       '.season-pxr .card-serial::after{content:"";position:absolute;left:-.25em;right:-.25em;bottom:-.06em;height:.08em;border-radius:1px;background:linear-gradient(90deg,transparent,currentColor 18% 82%,transparent);box-shadow:0 1px 0 #ffffff59;opacity:.85}']
(ROOT / 'src/pxr-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')

lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Mùa PXR (PHOENIX RISING, độc quyền TFC VIP): thứ tự theo scripts/data/pxr.csv (thứ tự người dùng gửi); tạo bởi scripts/import-pxr-cards.py, đừng sửa tay.',
         'export const pxrPlayers: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/pxrPlayers.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')

# ---------- Chân dung (portraits.json cards) + CSA vàng ----------
pj_path = ROOT / 'src/portraits.json'
pj = json.loads(pj_path.read_text(encoding='utf-8'))
for pid, spid in portraits.items():
    pj['cards'][str(pid)] = spid
    out = ASSETS / 'portraits' / f'{spid}.webp'
    if not out.exists():
        Image.open(PORTRAITS / f'p{spid}.png').convert('RGBA').resize((112, 112), L).save(out, quality=90, method=6)
pj_path.write_text(json.dumps(pj, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
print(f'Da dung {len(players)} the PXR; chan dung so {len(portraits)}')