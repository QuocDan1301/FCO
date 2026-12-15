"""Nhập mùa MY (MYTHIC) — người dùng 2026-12-06 gửi ảnh gói, nền hầm, logo mùa, khungMY.mp4 (khung mùa động), khungtheMY.mp4 (khung thẻ động
trống, nền đen) và danh sách 50 cầu thủ (rồi thêm 50 người nữa, số 51–100, cùng ngày → id 4735–4784); "những cầu thủ [có ở mùa EL] sẽ có ovr cao hơn mùa EL +1 ovr, các thông tin khác không đổi".

Cách chạy: python -I scripts/import-my.py <thư mục nguồn> <thư mục cờ PNG> <kho chân dung playersAction>
  Thư mục nguồn: pack.png (457×656, nền trong suốt), tunnel.png (1278×707), logo.png (khiên chữ M 212×206); logo TFC VIP vàng lấy từ public/assets/tfc-vip-logo.webp.
  Video khung thẻ: public/assets/update/khungtheMY.mp4 (1080×1450, 120 hình/giây, 908 khung ≈ 7,6 s, khung cuối gần khớp khung đầu).
Danh sách scripts/data/my.csv (lập bằng D:\\FCOvv-tmp\\my\\work\\mkcsv.py, giữ thứ tự người dùng gửi):
  - 27 người có thẻ EL: OVR = EL + 1, tên / vị trí / quốc tịch / CLB / lương / logo như thẻ EL, chân dung đúng ảnh thẻ EL.
  - 21 người không có thẻ EL: OVR = "EL tương đương" + 1 (quy đổi thẻ đang có theo độ lệch trung vị của từng mùa so với EL, học từ 93 người
    có thẻ EL); lương theo bảng lương EL ở mức đó; vị trí / quốc tịch theo thẻ OVR cao nhất, CLB theo thẻ mùa mới nhất (không tính mùa giả tưởng),
    huyền thoại giải nghệ = "Tự do"; chân dung mới nhất của người đó.
  - A. Robben, Romário chưa có thẻ nào trong game: điền tay (OVR 135), CHƯA có chân dung → thẻ in logo mùa ở chỗ chân dung, chờ ảnh người dùng.
  - 2026-12-06 người dùng gửi ảnh 8 người chưa có chân dung → D:/FCOvv-tmp/my/faces/cut.py (tách nền, khung theo đầu) → portraits/custom/my-<tên>.webp
    + D:/FCOvv-tmp/portraits-all/pmy-<tên>.png (256 px, in lên thẻ); my.csv cột spid = my-<tên>.
  - Đợt 2 (D:\\FCOvv-tmp\\my\\work\\mkcsv2.py, cùng quy tắc): Dida, A. Costacurta, J. Terry, G. Popescu, G. Weah, D. Villa chưa có thẻ nào → tay 135,
    chưa có chân dung; Dani Alves chỉ có 1 thẻ FA → đặt EL≈134 (OVR 135), chân dung của thẻ FA. Cờ thiếu thì bỏ trống ô cờ, ghi vào báo cáo (cờ Liberia LR đã tải 2026-12-06, PNG vẽ từ src/flag-assets.json).
Thẻ dựng THEO ẢNH MẪU người dùng gửi 2026-12-06 ("dựng theo bố cục mẫu", thẻ Cristiano Ronaldo 470×645; khung mẫu = khung này ×1/0,938):
  cột trái OVR (HTML) · vị trí · ô lục giác chỉ có viền (số lương bên trong) · ô cấp (HTML, hiện cả +1); chân dung lớn bên phải;
  huy hiệu mùa MY (ảnh động, HTML ::before) + tên nâu canh trái; hàng dưới cờ · logo TFC VIP vàng · logo mùa MY (mẫu in logo mùa, không in logo CLB).
  Chữ màu nâu #906651 lấy đúng từ ảnh mẫu, không viền / bóng.
Khung động (như EL / ITM): my-frame-anim.webp dùng chung + my-over/<id>.webp (mọi thứ vẽ thêm trên khung, nền trong suốt).
"""
import csv, json, re, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE, FLAGS, PORTRAITS = (Path(a) for a in sys.argv[1:4])
ASSETS = ROOT / 'public/assets'
VIDEO = ASSETS / 'update' / 'khungtheMY.mp4'
ROWS = list(csv.DictReader((ROOT / 'scripts/data/my.csv').open(encoding='utf-8'), delimiter='|'))
assert len(ROWS) == 100
FIRST_ID = 4685


# ---------- Khung: tách nền đen của video, cắt theo hộp chung mọi khung, thu K lần ----------
def cut_black(bgr):
    """Khung video BGR → RGBA: nền đen nối ra mép ảnh thành trong suốt; dải mép quanh nền lấy độ trong theo độ sáng (nền đen = nhân sẵn)."""
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
    H, W = rgb.shape[:2]
    mx = rgb.max(2)
    dark = (mx < 34).astype(np.uint8)
    m = dark.copy(); ff = np.zeros((H + 2, W + 2), np.uint8)
    for x in range(0, W, 40):
        for y in (0, H - 1):
            if dark[y, x] and m[y, x] == 1: cv2.floodFill(m, ff, (x, y), 2)
    for y in range(0, H, 40):
        for x in (0, W - 1):
            if dark[y, x] and m[y, x] == 1: cv2.floodFill(m, ff, (x, y), 2)
    bg = m == 2
    near = cv2.dilate(bg.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
    a = np.ones((H, W), np.float32)
    a[near] = np.clip((mx[near] - 20) / 110, 0, 1)
    a[bg] = 0
    a = cv2.GaussianBlur(a, (0, 0), 0.8)
    col = np.where(a[..., None] > 0.02, np.clip(rgb / np.maximum(a[..., None], 0.35), 0, 255), 0)
    return Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8), 'RGBA')


CSS_ONLY = '--css-only' in sys.argv   # chỉnh CSS (OVR / tên / huy hiệu) không phải tách lại video (~20 phút)
# --cards-only: chỉ dựng lại ảnh thẻ + lớp riêng + myPlayers.ts + portraits.json (đổi dữ liệu / chân dung), khung tĩnh lấy scripts/data/my-frame.png;
# không tách video, không làm lại khung động / ảnh gói / khung trống / portrait-zones (vẫn ~19 phút: phần lâu là dựng + nén 100 thẻ, không phải tách video).
CARDS_ONLY = '--cards-only' in sys.argv
if CSS_ONLY or CARDS_ONLY:
    L = json.loads((ROOT / 'scripts/data/my-layout.json').read_text(encoding='utf-8'))
    W, H, DX, DY, K = L['W'], L['H'], L['DX'], L['DY'], L['K']
    if CARDS_ONLY:
        FRAME = Image.open(ROOT / 'scripts/data/my-frame.png').convert('RGBA'); assert FRAME.size == (W, H), FRAME.size
else:
    cap = cv2.VideoCapture(str(VIDEO)); FPS = cap.get(cv2.CAP_PROP_FPS)
    STEP = 12                                   # 120 → 10 hình/giây
    raw = []; i = 0
    while True:
        ok, f = cap.read()
        if not ok: break
        if i % STEP == 0: raw.append(f)
        i += 1
    cuts = [cut_black(f) for f in raw]
    box = None
    for c in cuts:
        b = c.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    K = 0.4
    W, H = round((box[2] - box[0]) * K), round((box[3] - box[1]) * K)
    FRAME = cuts[0].crop(box).resize((W, H), Image.Resampling.LANCZOS)
    # Số đo bố cục theo khung ĐẦU (hộp riêng của nó); thẻ cắt theo hộp chung mọi khung (cánh đập rộng hơn) → dời toạ độ.
    box0 = cuts[0].getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    DX, DY = (box0[0] - box[0]) * K, (box0[1] - box[1]) * K
    print('hop khung', box, '-> the', (W, H), len(cuts), 'khung dong')
    (ROOT / 'scripts/data/my-layout.json').write_text(json.dumps(dict(W=W, H=H, DX=DX, DY=DY, K=K, box=box, box0=box0)) + '\n', encoding='utf-8')

# ---------- Bố cục (px thẻ) — đo trên ảnh mẫu rồi quy đổi: khung đầu = (mẫu − (4, 21)) × 0,938, cộng DX / DY ----------
COL_X = 108 + DX                              # cột OVR / vị trí / lương
OVR_CY, OVR_CAP = 154 + DY, 23.5              # số OVR (HTML): tâm + cao chữ số
POS_CY, POS_H = 192 + DY, 22                  # chữ vị trí
HEX_CY, HEX_R, WAGE_H = 239 + DY, 22.5, 15    # ô lục giác (đỉnh nhọn trên / dưới, chỉ viền) + số lương
LEVEL_BOX = (75 + DX, 324 + DY, 124 + DX, 356 + DY)          # ô cấp (HTML)
FACE = 266                               # chân dung
FACE_CX, FACE_BOTTOM, FACE_RIGHT = 244 + DX, round(357 + DY), 344 + DX
FACE_FADE = 30
BADGE_H = 24                             # huy hiệu mùa trước tên (HTML ::before), mẫu (76, 366)–(106, 386)
# Tên: người dùng 2026-12-06 "tên hơi nhỏ và không căn vào giữa" → chữ to hơn (cao chữ hoa 16 → 19 px), canh giữa (huy hiệu + tên là một khối),
# hộp rộng hết phần cẩm thạch giữa hai trụ khung (tên dài hơn hộp thì chạy qua lại như mọi mùa).
NAME_X0, NAME_X1, NAME_CY, NAME_CAP = 58 + DX, 366 + DX, 383 + DY, 19
ROW_CY = 414 + DY
FLAG_CX, FLAG_W, FLAG_H = 158 + DX, 42, 24
TFC_CX, TFC_S = 212 + DX, 40
MYL_CX, MYL_S = 263 + DX, 40
INK = (144, 102, 81)                     # nâu của chữ trong ảnh mẫu (#906651)
HEX_INK = (138, 94, 75)


def font(size, var):
    f = ImageFont.truetype(r'C:\Windows\Fonts\bahnschrift.ttf', size)
    f.set_variation_by_name(var)
    return f


def glyphs(text, var, height, color, glow=None):
    """Chữ cao đúng height px (nét chữ hoa / số), vẽ ×6 rồi thu nhỏ; glow = màu quầng nhạt quanh chữ (cho nền sáng)."""
    height = round(height); S = 6; f = font(round(height * S * 1.45), var)
    c = Image.new('L', (len(text) * height * S * 2 + 40, height * S * 3), 0)
    ImageDraw.Draw(c).text((20, 10), text, font=f, fill=255)
    a = np.asarray(c); ys, xs = np.nonzero(a > 100); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    w = max(1, round(a.shape[1] * height / a.shape[0]))
    a = np.asarray(Image.fromarray(a).resize((w, height), Image.Resampling.LANCZOS)).astype(np.float32) / 255
    P = 4
    out = np.zeros((a.shape[0] + 2 * P, a.shape[1] + 2 * P, 4), np.float32)
    core = np.zeros(out.shape[:2], np.float32); core[P:P + a.shape[0], P:P + a.shape[1]] = a
    if glow is not None:
        halo = np.clip(cv2.GaussianBlur(core, (0, 0), 1.6) * 2.2, 0, 1) * .85
        out[..., :3] = np.float32(glow) / 255; out[..., 3] = halo
    top = core
    out[..., :3] = np.where(top[..., None] > 0, np.float32(color) / 255, out[..., :3])
    out[..., 3] = np.maximum(out[..., 3], top)
    return Image.fromarray((out * 255).clip(0, 255).astype(np.uint8), 'RGBA')


def hexagon(cx, cy, r):
    """Ô lục giác lương như mẫu: chỉ có viền nâu ~2 px, đỉnh nhọn trên / dưới, ruột trong suốt; vẽ ×4 rồi thu nhỏ."""
    S = 4; size = int((r + 4) * 2 * S)
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pts = [(size / 2 + r * S * np.cos(-np.pi / 2 + k * np.pi / 3), size / 2 + r * S * np.sin(-np.pi / 2 + k * np.pi / 3)) for k in range(6)]
    d.line(pts + pts[:1], fill=HEX_INK + (255,), width=round(2 * S), joint='curve')
    im = im.resize((size // S, size // S), Image.Resampling.LANCZOS)
    return im, (round(cx - im.width / 2), round(cy - im.height / 2))


def paste_center(im, item, cx, cy):
    im.alpha_composite(item, (round(cx - item.width / 2), round(cy - item.height / 2)))


if not CSS_ONLY:
    LOGOS = json.loads((ROOT / 'src/clubLogos.json').read_text(encoding='utf-8'))
    logo_src = Image.open(SOURCE / 'logo.png').convert('RGBA')
    logo_src = logo_src.crop(logo_src.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    tfc = Image.open(ASSETS / 'tfc-vip-logo.webp').convert('RGBA')
    tfc = tfc.crop(tfc.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()); tfc.thumbnail((TFC_S, TFC_S), Image.Resampling.LANCZOS)
    my_logo = logo_src.copy(); my_logo.thumbnail((MYL_S, MYL_S), Image.Resampling.LANCZOS)

    FACE_X, FACE_Y = round(FACE_CX - FACE / 2), FACE_BOTTOM - FACE
    fade_y = np.ones(FACE); fade_y[-FACE_FADE:] = np.linspace(1, 0, FACE_FADE)
    (ASSETS / 'my-over').mkdir(exist_ok=True)
    players, portraits, report = [], {}, []
    for i, row in enumerate(ROWS):
        pid = FIRST_ID + i
        over = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        hx, hpos = hexagon(COL_X, HEX_CY, HEX_R); over.alpha_composite(hx, hpos)
        paste_center(over, glyphs(row['pos'], 'Bold', POS_H, INK), COL_X, POS_CY)
        paste_center(over, glyphs(row['wage'], 'Bold', WAGE_H, INK), COL_X, HEX_CY)
        if (FLAGS / f"{row['flag']}.png").exists():
            flag = Image.open(FLAGS / f"{row['flag']}.png").convert('RGBA').resize((FLAG_W, FLAG_H), Image.Resampling.LANCZOS)
            paste_center(over, flag, FLAG_CX, ROW_CY)
        else:
            report.append(f"thiếu cờ {row['flag']}: {row['name']}")
        paste_center(over, tfc, TFC_CX, ROW_CY)
        paste_center(over, my_logo, MYL_CX, ROW_CY)
        club_logo = row['teamLogo'] or LOGOS.get(row['club'], '')   # logo CLB vẫn giữ trong dữ liệu (đội hình, team color), chỉ thẻ in logo mùa
        spid = row['spid']
        src = PORTRAITS / f'p{spid}.png' if spid else None
        if src and src.exists():
            face = Image.open(src).convert('RGBA').resize((FACE, FACE), Image.Resampling.LANCZOS)
            al = np.array(face)
            fade_x = np.clip((FACE_RIGHT - (FACE_X + np.arange(FACE))) / 12, 0, 1)
            al[..., 3] = (al[..., 3] * fade_x[None, :] * fade_y[:, None]).astype(np.uint8)
            over.alpha_composite(Image.fromarray(al), (FACE_X, FACE_Y))
            if spid.isdigit(): portraits[pid] = spid   # mã my-<tên> (ảnh người dùng gửi): miniface qua minifaces-custom.json nhãn MY
        else:
            # Chưa có chân dung: logo mùa mờ ở chỗ chân dung (người dùng gửi ảnh sau thì chạy lại).
            ph = logo_src.copy(); ph.thumbnail((150, 150), Image.Resampling.LANCZOS)   # chỗ chân dung
            pa = np.array(ph); pa[..., 3] = (pa[..., 3] * .55).astype(np.uint8)
            paste_center(over, Image.fromarray(pa), FACE_CX, FACE_BOTTOM - 120)
            report.append(f'chưa có chân dung: {row["name"]}')
        over.save(ASSETS / 'my-over' / f'{pid}.webp', quality=90, method=6)
        card = FRAME.copy(); card.alpha_composite(over)
        path = f'/assets/my-{pid}-card.webp'
        card.save(ASSETS / Path(path).name, quality=92, method=6)
        player = dict(id=pid, name=row['name'], ovr=int(row['ovr']), pos=row['pos'], nation=row['nation'], flag=row['flag'],
                      club=row['club'], tier='my', wage=int(row['wage']), cardFace=path)
        if club_logo: player['teamLogo'] = club_logo
        else: player['teamLogo'] = '/assets/my-team.webp'
        players.append(player)

    if not CARDS_ONLY:
        # ---------- Khung động dùng chung: thu nhỏ hơn thẻ (CSS kéo đầy thẻ), 10 hình/giây; 5 khung cuối hoà về khung đầu ----------
        AW, AH = round(W * .72), round(H * .72)
        frames = [c.crop(box).resize((AW, AH), Image.Resampling.LANCZOS) for c in cuts]
        XF = 5
        for j in range(XF):
            k = len(frames) - XF + j
            frames[k] = Image.blend(frames[k], frames[0], (j + 1) / (XF + 1))
        frames[0].save(ASSETS / 'my-frame-anim.webp', save_all=True, append_images=frames[1:], duration=round(1000 * STEP / FPS), loop=0, quality=78, method=6)
        print('khung dong', len(frames), 'khung,', (ASSETS / 'my-frame-anim.webp').stat().st_size, 'byte')

        # ---------- Ảnh gói, hầm, logo mùa, huy hiệu mùa ----------
        pack = Image.open(SOURCE / 'pack.png').convert('RGBA')
        pack = pack.resize((pack.width * 2, pack.height * 2), Image.Resampling.LANCZOS)
        pack.save(ASSETS / 'my-back.png'); pack.save(ASSETS / 'my-back.webp', quality=92, method=6)
        sq = max(logo_src.size); team = Image.new('RGBA', (sq, sq), (0, 0, 0, 0)); team.alpha_composite(logo_src, ((sq - logo_src.width) // 2, (sq - logo_src.height) // 2))
        team.save(ASSETS / 'my-team.webp', quality=94, method=6)
        tunnel = Image.open(SOURCE / 'tunnel.png').convert('RGB')
        tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), Image.Resampling.LANCZOS).save(ASSETS / 'my-tunnel.webp', quality=94)
        anim = Image.open(ROOT / 'scripts/data/my-badge-anim.webp'); anim.seek(0); anim.convert('RGB').save(ROOT / 'scripts/data/my-badge.png')
        FRAME.save(ROOT / 'scripts/data/my-frame.png')

        # ---------- Khung trống đổi miniface: alpha chỉ ô chân dung, trừ cột vị trí / lương ----------
        sys.path.insert(0, str(ROOT / 'scripts'))
        import blank_zone
        (ASSETS / 'portraits' / 'blank').mkdir(parents=True, exist_ok=True)
        holes = [(0, POS_CY - 14, COL_X + 30, HEX_CY + HEX_R + 4), (0, LEVEL_BOX[1] - 2, LEVEL_BOX[2] + 2, LEVEL_BOX[3] + 2)]
        holes = [tuple(round(v) for v in h) for h in holes]
        blank_zone.save('my', blank_zone.zone_blank(FRAME, (FACE_X, FACE_Y, round(FACE_RIGHT), FACE_BOTTOM), holes),
                        [round(FACE / H, 4), round(FACE_CX / W, 4), round(FACE_BOTTOM / H, 4)])

        # ---------- Vùng an toàn miniface (portrait-zones.json) ----------
        zp = ROOT / 'src/portrait-zones.json'
        zj = json.loads(zp.read_text(encoding='utf-8'))
        lv = [round(LEVEL_BOX[0] / W, 3), round(LEVEL_BOX[2] / W, 3), round(LEVEL_BOX[1] / H, 3), round(LEVEL_BOX[3] / H, 3)]
        zj['tiers']['my'] = {'level': lv, 'info': [0, round((COL_X + 30) / W, 3), round((OVR_CY - OVR_CAP) / H, 3), lv[2]], 'cut': round((NAME_CY - NAME_CAP) / H, 3), 'inset': 0.045}
        zp.write_text(json.dumps(zj, ensure_ascii=False), encoding='utf-8', newline='\n')

# ---------- CSS + danh sách cầu thủ ----------
OVR_PX, NAME_PX = OVR_CAP / .711, NAME_CAP / .711    # cỡ chữ HTML từ chiều cao chữ hoa
px = lambda v: f'{v / W * 100:.2f}%'
py = lambda v: f'{v / H * 100:.2f}%'
cqw = lambda v: f'{v / W * 100:.2f}cqw'
css = ['/* MY (MYTHIC): tạo bởi scripts/import-my.py. Thẻ dựng từ khung trống (khungtheMY.mp4) + chân dung; OVR / tên / cấp vẽ bằng HTML; chữ tối trên nền cẩm thạch hồng. */',
       '.rarity-dot.my{background:#2bb7c4}',
       f'.player-card.face-art.season-my{{aspect-ratio:{W}/{H}}}',
       '.player-card.face-art.season-my>.face-art-img{filter:drop-shadow(0 0 6px #5fe3ee40)}',
       f'.season-my .face-art-ovr{{left:{px(COL_X - 45)};top:{py(OVR_CY - .4855 * OVR_PX)};width:{px(90)};font-size:{cqw(OVR_PX)};color:#906651;background:none;transform:none;text-align:center;letter-spacing:-.01em;line-height:1;text-shadow:none}}',
       f'.season-my .face-art-level{{left:{px(LEVEL_BOX[0])};top:{py(LEVEL_BOX[1])};width:{px(LEVEL_BOX[2] - LEVEL_BOX[0])};height:{py(LEVEL_BOX[3] - LEVEL_BOX[1])};transform:none;object-fit:fill}}',
       f'.season-my{{--name-size:{cqw(NAME_PX)};--name-color:#906651;--nx:{px(NAME_X0)};--nw:{px(NAME_X1 - NAME_X0)};--ny:{py(NAME_CY + .34 * NAME_PX)}}}',
       ".season-my .face-art-name{text-align:center;text-shadow:none;font-family:Bahnschrift,'Segoe UI',Arial,sans-serif;font-weight:700}",
       # Huy hiệu mùa MY (ảnh động seasons/my.webp, 69×60) trước tên như mẫu.
       f'.season-my .face-art-name>b::before{{content:"";display:inline-block;width:{BADGE_H * 69 / 60 / NAME_PX:.3f}em;height:{BADGE_H / NAME_PX:.3f}em;margin-right:.28em;vertical-align:-.16em;background:url(/assets/seasons/my.webp) center/100% 100% no-repeat}}',
       # Số thứ tự sở hữu (card.serial, 202612070005_fco_my_serial.sql): "#n" ngay dưới viên ngọc lớn của vương miện, không che mặt cầu thủ.
       ".season-my .card-serial{position:absolute;left:50%;top:15.2%;z-index:4;transform:translateX(-50%);padding:0 .2em;background:none;color:#a04a48;font-family:Bahnschrift,'Segoe UI',Arial,sans-serif;font-style:italic;font-weight:800;font-size:5.6cqw;line-height:1.1;letter-spacing:.02em;text-shadow:0 1px 0 #ffffffa0;opacity:.92;white-space:nowrap;pointer-events:auto}",
       '.season-my .card-serial::after{content:"";position:absolute;left:-.25em;right:-.25em;bottom:-.06em;height:.08em;border-radius:1px;background:linear-gradient(90deg,transparent,currentColor 18% 82%,transparent);box-shadow:0 1px 0 #ffffff59;opacity:.85}',
       '[data-tone=my]{--shop-tone:#2bb7c4;--shop-tone2:#2a1420}',
       '.season-tag-my{color:#7fe6ef}',
       '.reveal-my .reveal-panel{--led:#7fe6ef;--led2:#1a0d14;border-color:#e8b9a866}',
       '.reveal-my .reveal-stats dt{color:#ffffff}',
       '.reveal-my .reveal-podium{background:linear-gradient(180deg,#0f4f58,#1a0d14);border-top-color:#e8b9a8}',
       '.reveal-my .reveal-podium span{color:#ffffff}']
(ROOT / 'src/my-cards.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')
if CSS_ONLY:
    print('chi ghi lai src/my-cards.css'); sys.exit(0)
lines = ["import type { Player } from './game';", "import { asset } from './asset';", '',
         '// Mùa MY (MYTHIC): thứ tự theo scripts/data/my.csv (thứ tự người dùng gửi); tạo bởi scripts/import-my.py, đừng sửa tay.',
         'export const myPlayers: Player[] = [']
for p in players:
    fields = [f'{k}: ' + (f'asset({json.dumps(v, ensure_ascii=False)})' if k in ('cardFace', 'teamLogo') else json.dumps(v, ensure_ascii=False)) for k, v in p.items()]
    lines.append('  { ' + ', '.join(fields) + ' },')
lines.append('];')
(ROOT / 'src/myPlayers.ts').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')

# ---------- Chân dung: ảnh thẻ → spid (portraits.json cards), ảnh 112 px cho miniface ----------
pj_path = ROOT / 'src/portraits.json'
pj = json.loads(pj_path.read_text(encoding='utf-8'))
for p in players:
    spid = portraits.get(p['id'])
    if not spid: continue
    pj['cards'][str(p['id'])] = spid
    out = ASSETS / 'portraits' / f'{spid}.webp'
    if not out.exists():
        Image.open(PORTRAITS / f'p{spid}.png').convert('RGBA').resize((112, 112), Image.Resampling.LANCZOS).save(out, quality=90, method=6)
pj_path.write_text(json.dumps(pj, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
(ROOT / 'scripts/data/my-import-report.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')
print(f'Da nhap {len(players)} the MY; chan dung {len(portraits)}; bao cao: scripts/data/my-import-report.txt')
