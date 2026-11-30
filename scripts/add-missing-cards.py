"""Dựng thẻ cho cầu thủ còn thiếu ở các mùa đã có (người dùng 2026-11-30: "bổ sung các mùa thiếu 1-2 thẻ" theo fifaaddict).

Khung thẻ trống người dùng gửi (D:\\FCOvv-tmp\\add7\\frames: amb, stellar (26TS), ep24, el — chính là khung Garena) được căn về toạ độ ảnh thẻ
của mùa (khớp portraits/blank/<mùa>.webp, scripts trong D:\\FCOvv-tmp\\add7\\align.py → aligned/<mùa>.png). Ghép:
  • vùng nền + chân dung (alpha của portraits/blank/<mùa>.webp, như lúc đổi miniface trong game): khung + chân dung p<spid>.png đặt theo ô
    box của src/portrait-blank.json;
  • phần chung cả mùa (ô cấp, nhãn mùa, viền): giữ của thẻ mẫu cùng mùa;
  • cột vị trí / ô lương, cờ, logo giải, logo CLB: chép đúng ô đó từ thẻ cùng mùa có cùng vị trí / lương / quốc tịch / giải / CLB (nền dưới các ô
    này là khung chung nên chép nguyên ô không lộ mép); thiếu thì lấy chữ / cờ cùng cỡ ở mùa khác (cùng tỉ lệ khung).
OVR, tên, cấp vẽ bằng HTML như các thẻ khác. Chạy: python -I scripts/add-missing-cards.py
"""
import json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, 'public', 'assets')
AL = r'D:\FCOvv-tmp\add7\aligned'; POR = r'D:\FCOvv-tmp\add7\portraits'
BLANK = json.load(open(os.path.join(ROOT, 'src', 'portrait-blank.json'), encoding='utf-8'))['tiers']

def img(name): return np.asarray(Image.open(os.path.join(A, name)).convert('RGBA')).astype(np.float32)

# (x0, y0, x1, y1) trên ảnh thẻ của mùa
R_COL = {'stellar': (64, 90, 106, 152), 'ep24': (46, 79, 99, 133), 'amb': (55, 78, 87, 135), 'el': (62, 86, 96, 132)}
R_POS = {'amb': (55, 78, 87, 99)}
R_HEX = {'amb': (55, 99, 87, 135)}
R_FLAG = {'stellar': (99, 249, 126, 268), 'ep24': (85, 237, 112, 256), 'amb': (87, 234, 114, 254), 'el': (95, 243, 122, 262)}
# Thân áo của cầu thủ thẻ mẫu lấn ra ngoài vùng nền (dưới ô lương): lấp bằng khung.
R_CLEAN = {'ep24': (66, 126, 100, 178)}
R_LEAGUE = {'stellar': (126, 245, 153, 274), 'ep24': (110, 231, 141, 262)}
R_CLUB = {'stellar': (155, 247, 179, 272), 'ep24': (141, 235, 165, 261)}

CARDS = [
    # id, mùa, tên file, spid, thẻ mẫu, nguồn cột (vị trí + lương), nguồn cờ, nguồn giải + CLB
    dict(id=4459, tier='stellar', file='ts-m-araujo-card.webp', spid=866254817, tpl='ts-oreilly-card.webp', col=None, flag='ts-valverde-card.webp', club='ts-suarez-card.webp'),
    dict(id=4461, tier='el', file='el-4461-card.webp', spid=112142754, tpl='el-4153-card.webp', col=None, flag='el-4086-card.webp', club=None),
    dict(id=4462, tier='amb', file='amb-diogo-jota-card.webp', spid=290224458, tpl='amb-v-van-dijk-v2-card.webp', col='pos:CF', hex='amb-f-chiesa-v2-card.webp',
         flag=('ep24', 'ep24-bruno-fernandes-card.webp'), club=None),
    dict(id=4463, tier='ep24', file='ep24-n-vlasic-card.webp', spid=826241095, tpl='ep24-l-samardzic-card.webp', col=None, flag='ep24-a-kramaric-card.webp', club='ep24-d-zapata-card.webp'),
    dict(id=4464, tier='ep24', file='ep24-m-retegui-card.webp', spid=826241850, tpl='ep24-l-holer-card.webp', col=None, flag='ep24-f-chiesa-card.webp', club='ep24-j-weigl-card.webp'),
]

def paste(out, src, r):
    x0, y0, x1, y1 = r; out[y0:y1, x0:x1] = src[y0:y1, x0:x1]

def build(c):
    t = c['tier']; T = img(c['tpl']); H, W = T.shape[:2]; out = T.copy()
    F = np.asarray(Image.open(os.path.join(AL, t + '.png')).convert('RGBA')).astype(np.float32)
    bl = np.asarray(Image.open(os.path.join(A, 'portraits', 'blank', t + '.webp')).convert('RGBA')).astype(np.float32)
    z = (bl[..., 3:4] / 255) * (F[..., 3:4] / 255)
    out[..., :3] = out[..., :3] * (1 - z) + F[..., :3] * z
    s, cx, by = BLANK[t]['box']; tt = round(s * H); bx, byy = round(cx * W - tt / 2), round(by * H - tt)
    face = np.asarray(Image.open(os.path.join(POR, f"p{c['spid']}.png")).convert('RGBA').resize((tt, tt), Image.Resampling.LANCZOS)).astype(np.float32)
    v = np.linspace(0, 1, tt)[:, None]; fade = np.clip((1 - v) / .12, 0, 1)
    y0, y1, x0, x1 = max(0, byy), min(H, byy + tt), max(0, bx), min(W, bx + tt)
    fa = face[y0 - byy:y1 - byy, x0 - bx:x1 - bx]; a = fa[..., 3:4] / 255 * fade[y0 - byy:y1 - byy, :, None] * z[y0:y1, x0:x1]
    out[y0:y1, x0:x1, :3] = out[y0:y1, x0:x1, :3] * (1 - a) + fa[..., :3] * a
    if t in R_CLEAN:
        x0_, y0_, x1_, y1_ = R_CLEAN[t]; fz = F[y0_:y1_, x0_:x1_, 3:4] / 255
        out[y0_:y1_, x0_:x1_, :3] = out[y0_:y1_, x0_:x1_, :3] * (1 - fz) + F[y0_:y1_, x0_:x1_, :3] * fz
    if c.get('col') and not c['col'].startswith('pos:'): paste(out, img(c['col']), R_COL[t])
    if c.get('col', '') and c['col'].startswith('pos:'):
        # Chữ vị trí không có ở mùa này (AMB không có thẻ CF): vẽ bằng Bahnschrift SemiLight Condensed, chữ hoa cao 14 px, màu và tâm như
        # chữ "CB" của thẻ mẫu (x 60–79, y 81–94); vẽ to ×6 rồi thu nhỏ cho mượt.
        x0_, y0_, x1_, y1_ = R_POS[t]; out[y0_:y1_, x0_:x1_, :3] = F[y0_:y1_, x0_:x1_, :3]
        from PIL import ImageDraw, ImageFont
        txt = c['col'][4:]; K = 6
        fnt = ImageFont.truetype(r'C:\Windows\Fonts\bahnschrift.ttf', 20 * K); fnt.set_variation_by_name('SemiLight Condensed')
        canvas = Image.new('L', (60 * K, 30 * K), 0); ImageDraw.Draw(canvas).text((4 * K, 2 * K), txt, font=fnt, fill=255)
        g = np.asarray(canvas).astype(np.float32); ys, xs = np.nonzero(g > 128); g = g[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        sc = 14 / g.shape[0]; gw = max(1, round(g.shape[1] * sc))
        glyph = np.asarray(Image.fromarray(g.astype(np.uint8)).resize((gw, 14), Image.Resampling.LANCZOS)).astype(np.float32) / 255
        oy, ox = 81, round(69.5 - gw / 2)
        reg = out[oy:oy + 14, ox:ox + gw, :3]; out[oy:oy + 14, ox:ox + gw, :3] = reg * (1 - glyph[..., None]) + np.array([231, 239, 232]) * glyph[..., None]
    if c.get('hex'): paste(out, img(c['hex']), R_HEX[t])
    if c.get('flag'):
        if isinstance(c['flag'], tuple):
            st, fn = c['flag']; src = img(fn); r_src = R_FLAG[st]; r_dst = R_FLAG[t]
            fx0, fy0, fx1, fy1 = r_dst; out[fy0:fy1, fx0:fx1, :3] = F[fy0:fy1, fx0:fx1, :3] * (F[fy0:fy1, fx0:fx1, 3:4] / 255) + out[fy0:fy1, fx0:fx1, :3] * (1 - F[fy0:fy1, fx0:fx1, 3:4] / 255)
            # cờ = phần bão hoà / khác nền trong ô nguồn; đặt cùng tâm ô đích
            sx0, sy0, sx1, sy1 = r_src; patch = src[sy0:sy1, sx0:sx1]
            hsv_s = patch[..., :3].max(2) - patch[..., :3].min(2); m = (hsv_s > 40) | (patch[..., :3].min(2) > 200)
            ys, xs = np.nonzero(m); p2 = patch[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            ph, pw = p2.shape[:2]; oy, ox = round((fy0 + fy1) / 2 - ph / 2), round((fx0 + fx1) / 2 - pw / 2)
            out[oy:oy + ph, ox:ox + pw, :3] = p2[..., :3]
        else: paste(out, img(c['flag']), R_FLAG[t])
    if c.get('club'):
        src = img(c['club']); paste(out, src, R_LEAGUE[t]); paste(out, src, R_CLUB[t])
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(os.path.join(A, c['file']), quality=92, method=6)
    return out

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    for c in CARDS:
        build(c); print('đã dựng', c['file'])