r"""Nhập tài nguyên mùa BLUE LOCK (mùa độc quyền TFC VIP) — người dùng gửi ảnh gói + danh sách 102 cầu thủ 2026-12-23. Ảnh nguồn không bị sửa.
Cách chạy: python -I scripts/import-bluelock.py <thư mục nguồn> <thư mục khung hình khung thẻ>
           (nguồn hiện ở D:\FCOvv-tmp\bl\src, khung hình ở D:\FCOvv-tmp\bluelock\b3d\post5 (2026-12-23 'nền bóng đen bên trong thẻ rộng ra sát mép': tấm nền phủ tới mép viền; trước đó post4) — người dùng 2026-12-23: 'BreakLimit-3D-khong-nen.webm. đổi lại khung thẻ',
            bản không hạt bay, nền ngoài trong suốt; trước đó dùng post2 = BreakLimit-3D.webm)
Thư mục nguồn:
  pack.png        — ảnh gói người dùng gửi (khiên thép xanh quấn xích, chữ BLUE LOCK, áo đấu; 492×616, nền trong suốt)
                    → bluelock-back.png / .webp: cắt sát rồi phóng ×2 (926×1162; ảnh gốc nhỏ nên hơi mềm)
  logo.webp       — ảnh huy hiệu mùa người dùng gửi (1024×1024: viền thép, 5 cánh ngũ giác quanh lõi trắng)
                    → logo đội bluelock-team.webp: chỉ lấy cụm 5 cánh + lõi (đa giác đo tay như D:\FCOvv-tmp\bluelock\badge\badge.py), nền trong suốt
                    → scripts/data/bluelock-badge.png (khung mùa tĩnh, cắt sát viền thép)
  badge-anim.webp — KHUNG MÙA ĐỘNG 76×60, 60 khung / 4 s (outputs/BlueLock-khung-mua-76x60.webp) → scripts/data/bluelock-badge-anim.webp;
                    scripts/season-badges.py chép thành public/assets/seasons/bluelock.webp
Khung hình khung thẻ: 240 ảnh PNG 832×1248 có alpha (f0000.png …, 30 hình/giây, vòng 8 giây) của khung thẻ 3D "Break Limit" kết xuất bằng Blender
  (outputs/BreakLimit-3D-khong-nen.webm) → public/assets/bluelock-frame-anim.webp (300×450, lấy 1 trên 3 khung = 10 hình/giây, 80 khung — khung động dùng
  chung mọi thẻ như MY / PXR) + scripts/data/bluelock-frame.png (khung đầu, 504×756) để dựng thẻ.
  tunnel.png      — NỀN MÙA (nền hầm mở thẻ) người dùng gửi 2026-12-23 "Thêm nền mùa BL" (1344×756: mảng thép xanh + thanh thép quấn xích + đá nứt tia điện)
                    → bluelock-tunnel.webp (1672 rộng). Trước đó là nền tự vẽ (đường hầm ô lục giác). tunnel.png là bản ĐÃ XOÁ dấu ✦ mờ ở góc dưới phải
                    (người dùng: "xoá dấu ✦ ở góc dưới bên phải" — gỡ lớp phủ trắng 30,5% hình sao 4 cánh tâm (1223.5, 635.5), viền tô lại); bản gốc: tunnel-orig.png.
"""
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'public' / 'assets'
DATA = ROOT / 'scripts' / 'data'
SRC, SEQ = Path(sys.argv[1]), Path(sys.argv[2])
L = Image.Resampling.LANCZOS
CARD = (504, 756)


def trim(im):
    return im.crop(im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())


# ---------- Ảnh gói ----------
pack = trim(Image.open(SRC / 'pack.png').convert('RGBA'))
pack = pack.resize((pack.width * 2, pack.height * 2), L)
pack.save(ASSETS / 'bluelock-back.png')
pack.save(ASSETS / 'bluelock-back.webp', quality=92, method=6)

# ---------- Logo đội: 5 cánh ngũ giác + lõi ----------
src = np.asarray(Image.open(SRC / 'logo.webp').convert('RGB')).astype(np.float32) / 255
mir = lambda P: [(1023 - x, y) for x, y in P]
TOP = [(511.5, 252.5), (645, 348.5), (551.5, 473.5), (511.5, 428.5), (471.5, 473.5), (378, 348.5)]
RGT = [(657.5, 357.5), (788.5, 450), (737.5, 604), (595, 556), (617.5, 504), (570, 477.5)]
BRT = [(517.5, 616), (569.5, 616), (585, 571.5), (732.5, 617.5), (682.5, 771), (517.5, 771)]
CORE = [(511.5, 461), (586, 515), (557.5, 602.5), (465, 602.5), (437.5, 515)]


def poly(P, grow):
    p = np.array(P, np.float64); c = p.mean(0); v = p - c; p = c + v * (1 + grow / np.linalg.norm(v, axis=1, keepdims=True))
    m = np.zeros(src.shape[:2], np.uint8); cv2.fillPoly(m, [np.round(p * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


mask = np.clip(sum(poly(P, 7.) for P in (TOP, RGT, BRT, mir(BRT), mir(RGT))) + poly(CORE, 4.), 0, 1)
glow = cv2.GaussianBlur(mask, (0, 0), 14) * .55          # quầng xanh quanh huy hiệu
alpha = np.maximum(mask, glow * (1 - mask))
rgb = src * mask[..., None] + np.float32([.25, .62, 1.]) * (1 - mask[..., None])
emblem = Image.fromarray((np.dstack([rgb, alpha]) * 255).clip(0, 255).astype(np.uint8), 'RGBA')
emblem = trim(emblem)
side = max(emblem.size)
sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.alpha_composite(emblem, ((side - emblem.width) // 2, (side - emblem.height) // 2))
sq.resize((600, 600), L).save(ASSETS / 'bluelock-team.webp', quality=92, method=6)

# ---------- Khung mùa ----------
Image.open(SRC / 'logo.webp').convert('RGB').crop((54, 144, 970, 900)).resize((600, 495), L).save(DATA / 'bluelock-badge.png')
shutil.copyfile(SRC / 'badge-anim.webp', DATA / 'bluelock-badge-anim.webp')

# ---------- Khung thẻ ----------
files = sorted(SEQ.glob('f*.png'))
Image.open(files[0]).convert('RGBA').resize(CARD, L).save(DATA / 'bluelock-frame.png')
small = [Image.open(f).convert('RGBA').resize((300, 450), L) for f in files[::3]]
small[0].save(ASSETS / 'bluelock-frame-anim.webp', save_all=True, append_images=small[1:], duration=100, loop=0, quality=72, method=4)

# ---------- Nền mùa (nền hầm mở thẻ): ảnh người dùng gửi 2026-12-23, như pxr-tunnel / ty26n-tunnel ----------
tunnel = Image.open(SRC / 'tunnel.png').convert('RGB')
tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), L).save(ASSETS / 'bluelock-tunnel.webp', quality=94)

print('pack', pack.size, 'frame-anim', len(small), 'khung,', (ASSETS / 'bluelock-frame-anim.webp').stat().st_size, 'byte')
