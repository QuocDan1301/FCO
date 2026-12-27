"""Thêm thẻ ICON TM mới từ ảnh chân dung không nền người dùng gửi (2026-12-09: L. Messi, Cristiano Ronaldo — "thêm 2 cầu thủ này vào mùa ITM").

Ảnh thẻ ITM là ảnh chụp từ game (270×294), không có khung trống sạch, nên ghép từ các thẻ ITM có sẵn (cùng khung):
  · nền    = thẻ gốc `base` (giữ cờ / logo / khung), người cũ xoá bằng khung trống mùa (portraits/blank/eternal.webp, alpha = vùng người,
             như blankPixels trong src/card-swap.ts);
  · ô vị trí (53,48)–(105,104) lấy từ thẻ `pos`, ô lục giác lương (tâm 80,121) từ thẻ `wage`, hàng nhãn mùa + tên (62,205)–(210,238) từ thẻ
    `name` (tên in sẵn đã xoá; vị trí tên HTML + huy hiệu động chép theo thẻ đó), hàng cờ · FC · huy hiệu (90,237)–(184,263) từ thẻ `flag`;
  · chân dung mới đặt vào ô vuông 147 px tại (79,54) (portrait-blank.json eternal), co theo `zoom`, dời `dx` / `dy`, mờ dần ở đáy ô.
Ra: public/assets/itm-faces/<id>.webp, public/assets/itm-over-v2/<id>.webp, public/assets/portraits/custom/itm-<tên>.webp (miniface 240,
    nhãn 'ICON TM'). 2026-12-16 (người dùng: "thẻ messi và cr7 itm vẫn chưa đổi"): thẻ dựng thẳng trên khung mới như 134 thẻ kia
    (make-itm-card-anim.py): khung động khung 0 (itm-frame-anim-v2.webp) + NÉT phần riêng của từng thẻ nguồn (scripts/itm_masks.py, thay cho
    dán ô chữ nhật ở trên — ô dán lộ viền trên khung mới) + chân dung (alpha giới hạn bởi khung trống eternal.webp). Bản cũ
    itm-<tên>-card.webp / itm-over/<id>.webp để nguyên, không ghi nữa.
Chạy:  python -I scripts/add-itm-cards.py              → ghi file
       python -I scripts/add-itm-cards.py --preview <thư mục>   → chỉ ghi ảnh xem thử (thẻ phóng 2× cạnh thẻ mẫu)
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from itm_masks import own_mask, compose  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = lambda *p: os.path.join(ROOT, 'public', 'assets', *p)
W, H = 270, 294
BOX_X, BOX_Y, BOX = 79, 54, 147
CARDS = [
    # id, tên tệp, ảnh nguồn, thẻ nền / vị trí / lương / tên / cờ (tệp thẻ ITM có sẵn), zoom, dx, dy
    dict(id=4834, slug='l-messi', base='maradona', pos='figo', wage='pele', name='muller', flag='maradona', zoom=1.12, dx=7, dy=0),
    dict(id=4835, slug='cristiano-ronaldo', base='ronaldo', pos='ronaldo', wage='ronaldo', name='batistuta', flag='eusebio', zoom=1.07, dx=-3, dy=0),
    # 2026-12-19 thẻ riêng sự kiện Tạo thẻ (src/custom-cards.ts): Khoi Nguyen ITM LW OVR 130, CSA vàng Bậc thầy chạy chỗ, team color Barça, Việt Nam.
    # Ảnh người ngồi xe máy đã tách nền: crop = vùng người + đầu xe (x0, y0, x1, y1 ảnh gốc); giữ màu gốc (người dùng 2026-12-19 "không chuyển
    # tông nâu" — sepia=True thì đổi tông nâu như ảnh ITM); flagimg = cờ vẽ đè lên ô cờ (không có thẻ ITM Việt Nam để chép); mini = ô vuông miniface trên ảnh đã crop.
    # Chạy riêng: python -I scripts/add-itm-cards.py --id 4900 (không ghi lại 2 thẻ trên).
    dict(id=4900, slug='khoi-nguyen', base='ribery', pos='ribery', wage='pele', name='muller', flag='ribery', zoom=1.3, dx=14, dy=22,
         crop=(150, 0, 1086, 1130), flagimg='VN', mini=(170, 0, 560), mini_out='mycard-khoi-nguyen'),
    # 2026-12-26 thẻ riêng: MCK (ITM, GK, OVR 132, Việt Nam, CSA vàng Phản ứng nhanh (GK), team color Real) — selfie gương tách bằng mycard-src/mck-mask.py; lương 34 của Pelé.
    dict(id=5666, slug='mck', base='pele', pos='yashin', wage='pele', name='muller', flag='ribery', zoom=1.2, dx=12, dy=12, keep_level=True, wage_y=105, flagbox=(99, 242, 122, 257),
         crop=(0, 0, 736, 640), flagimg='VN', mini=(-10, 0, 600), mini_out='mycard-mck'),
]
ONLY = int(sys.argv[sys.argv.index('--id') + 1]) if '--id' in sys.argv else None
if ONLY: CARDS = [c for c in CARDS if c['id'] == ONLY]
FLAG_BOX = (99, 242, 119, 255)   # ô cờ trên thẻ ITM (đo theo cờ Brazil của Ronaldinho)


def sepia(im):
    """Tông nâu ITM: độ sáng → dải màu từ nâu đậm tới kem (như ảnh nguồn Messi / CR7), giữ kênh trong suốt."""
    a = np.asarray(im).astype(np.float32); l = (a[..., :3] @ np.array([.299, .587, .114], np.float32)) / 255
    dark, light = np.array([38, 30, 22], np.float32), np.array([250, 242, 226], np.float32)
    a[..., :3] = dark + (light - dark) * l[..., None] ** .95
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def source(c):
    im = Image.open(os.path.join(ROOT, 'scripts', 'data', 'itm-src', f"{c['slug']}.png")).convert('RGBA')
    if c.get('crop'): im = im.crop(c['crop'])
    return sepia(im) if c.get('sepia') else im


def card(name):
    return np.asarray(Image.open(A(f'{name}-card.webp')).convert('RGBA')).astype(np.float32)


def portrait_square(im):
    im = im.crop(im.getbbox())
    side = max(im.size)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(im, ((side - im.width) // 2, side - im.height), im)
    return sq


def place(sq, c):
    """Chân dung vào lớp cỡ thẻ: ô vuông BOX×zoom, đáy trùng đáy ô, giữa theo tâm ô, dời dx/dy; mờ 12% đáy ô, phần nhô lên trên ô vẫn hiện."""
    t = round(BOX * c['zoom'])
    p = sq.resize((t, t), Image.Resampling.LANCZOS)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    x = BOX_X + (BOX - t) // 2 + c['dx']; y = BOX_Y + BOX - t + c['dy']
    layer.alpha_composite(p, (max(x, 0), max(y, 0)), (max(-x, 0), max(-y, 0)))
    a = np.asarray(layer).astype(np.float32)
    v = (np.arange(H)[:, None] - BOX_Y) / BOX
    fade = np.clip((1 - v) / .12, 0, 1) * (v <= 1)   # phần nhô trên ô vẫn hiện (khung trống giới hạn), chỉ mờ đáy
    a[..., 3] *= np.broadcast_to(fade, (H, W))
    return a


# Vùng lấy nét của từng phần riêng (thẻ nguồn theo khoá trong CARDS; ô cấp lấy từ thẻ nền).
REGION = {'pos': (50, 76, 110, 108), 'wage': (56, 97, 104, 145), 'base': (50, 166, 110, 208), 'name': (56, 207, 132, 242), 'flag': (90, 235, 184, 266)}


def new_frame(c):
    """Ảnh thẻ + lớp riêng trên khung mới: khung động khung 0, nét phần riêng của từng thẻ nguồn (scripts/itm_masks.py, chỉ trong vùng của
    phần đó), rồi chân dung mới. Trả (ảnh thẻ, lớp riêng) — cùng kiểu make-itm-card-anim.py."""
    fr = Image.open(A('itm-frame-anim-v2.webp')); fr.seek(0)
    f0 = np.asarray(fr.convert('RGBA')).astype(np.float32); fa = f0[..., 3] / 255
    # Ảnh nguồn ghép từng vùng (nét + nền cũ quanh nét), mặt nạ phần riêng cộng dồn; compose đổi nền cũ sang nền khung mới.
    rgb = np.zeros((H, W, 3), np.float32); own = np.zeros((H, W), np.float32)
    for key, (x0, y0, x1, y1) in REGION.items():
        if key == 'wage': y0 = c.get('wage_y', y0)   # wage_y: vùng lương bắt đầu thấp hơn cho khỏi đè chân chữ vị trí (GK)
        src = card(c[key]); k = own_mask(src[..., :3].astype(np.uint8)) * (src[..., 3] / 255)
        rgb[y0:y1, x0:x1] = src[y0:y1, x0:x1, :3]; own[y0:y1, x0:x1] = np.maximum(own[y0:y1, x0:x1], k[y0:y1, x0:x1])
    # Phần nền ngoài các vùng: thẻ nền (để trung vị 41 px quanh nét đúng là nền thẻ cũ).
    base = card(c['base'])[..., :3]; inside = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in REGION.values(): inside[y0:y1, x0:x1] = True
    rgb[~inside] = base[~inside]
    z = np.asarray(Image.open(A('portraits', 'blank', 'eternal.webp')).convert('RGBA'))[..., 3].astype(np.float32) / 255
    por = place(portrait_square(source(c)), c)
    pa = por[..., 3] / 255 * z * fa
    if c.get('keep_level'): pa[164:210, :110] = 0   # người không lấn vào ô cấp
    own[(pa > 0) & (pa < .98) & (np.arange(W)[None, :] >= 96) & (np.arange(H)[:, None] < 164)] *= 0 if c.get('keep_level') else 1   # mép tóc đè lên phần sót của thẻ nguồn cạnh chữ vị trí → đốm đen
    # Người: compose lấy điểm ảnh card_rgb theo độ phủ pa → vùng có người dùng thẳng màu chân dung mới (không trộn nền cũ).
    rgb[pa > 0] = por[..., :3][pa > 0]
    face, ov = compose(f0, rgb, own * (1 - pa), pa)
    # clip trước khi về uint8: màu chia cho độ phủ nhỏ ở mép người vượt 0–255 thì tràn số thành đốm màu (thấy ở MCK 5666)
    face, ov = (Image.fromarray(np.clip(v, 0, 255).astype(np.uint8), 'RGBA') for v in (face, ov))
    if c.get('flagimg'):
        x0, y0, x1, y1 = c.get('flagbox', FLAG_BOX)   # flagbox: thẻ nguồn có cờ lệch / to hơn ô chuẩn → phủ kín cờ cũ
        fl = Image.open(os.path.join(r'D:/FCOvv-tmp/ch/flags', f"{c['flagimg']}.png")).convert('RGBA').resize((x1 - x0, y1 - y0), Image.Resampling.LANCZOS)
        face.alpha_composite(fl, (x0, y0)); ov.alpha_composite(fl, (x0, y0))
    return face, ov


def miniface(c, side=240):
    if c.get('mini'):
        x, y, n = c['mini']; im = source(c); sq = Image.new('RGBA', (n, n), (0, 0, 0, 0)); sq.paste(im.crop((x, y, x + n, y + n)), (0, 0))
        return sq.resize((160, 160), Image.Resampling.LANCZOS)
    sq = portrait_square(source(c))
    return sq.resize((side, side), Image.Resampling.LANCZOS)


if len(sys.argv) > 2 and sys.argv[1] == '--preview':
    os.makedirs(sys.argv[2], exist_ok=True)
    for c in CARDS:
        face, _ = new_frame(c)
        ref = Image.open(A(f"{c['base']}-card.webp")).convert('RGBA')
        sheet = Image.new('RGBA', (W * 2 + 20, H), (60, 60, 60, 255))
        sheet.alpha_composite(face, (0, 0)); sheet.alpha_composite(ref, (W + 20, 0))
        sheet.resize((sheet.width * 3, sheet.height * 3), Image.Resampling.LANCZOS).save(os.path.join(sys.argv[2], f"{c['slug']}.png"))
    sys.exit(0)

for d in ('itm-faces', 'itm-over-v2'): os.makedirs(A(d), exist_ok=True)
for c in CARDS:
    face, ov = new_frame(c)
    face.save(A('itm-faces', f"{c['id']}.webp"), quality=92, method=6)
    ov.save(A('itm-over-v2', f"{c['id']}.webp"), quality=90, method=6)
    miniface(c).save(A('portraits', 'custom', f"{c.get('mini_out', 'itm-' + c['slug'])}.webp"), quality=90, method=6)
    print(c['id'], c['slug'], 'ok')
