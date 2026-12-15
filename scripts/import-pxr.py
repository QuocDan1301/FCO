r"""Nhập tài nguyên mùa PXR (PHOENIX RISING, mùa độc quyền TFC VIP) — người dùng gửi 2026-12-15, cầu thủ thêm sau. Ảnh nguồn không bị sửa.
Cách chạy: python -I scripts/import-pxr.py <thư mục nguồn>   (nguồn hiện ở D:\FCOvv-tmp\pxr\src)
Thư mục nguồn:
  pack.png        — ảnh gói (khiên vàng, áo đỏ phượng hoàng, chữ PHOENIX RISING, ô PXR; 474×620, nền trong suốt)
                    → pxr-back.png / .webp: cắt sát rồi phóng ×2 (884×1190; ảnh gốc nhỏ nên hơi mềm)
  tunnel.png      — nền hầm mở thẻ (lông vũ vàng đỏ + dải ngọc + nham thạch, 1343×756) → pxr-tunnel.webp (1672 rộng)
  logo.png        — huy hiệu phượng hoàng ôm ngọc (nền trong suốt) → logo đội pxr-team.webp (giữa ô vuông 600×600)
  badge-anim.webp — KHUNG MÙA ĐỘNG (outputs/Phoenix.webp: phượng hoàng nét vàng trong khung vàng, 900×600, 168 khung / 7 s)
                    → scripts/data/pxr-badge-anim.webp (76×60, 12 hình/giây) + khung đầu scripts/data/pxr-badge.png;
                    scripts/season-badges.py chép thành public/assets/seasons/pxr.webp
  frame-anim.webp — KHUNG THẺ TRỐNG ĐỘNG (C:\workspace\phoenix\Phoenix-V6.webp — người dùng 2026-12-15 'khung nền động không đổi màu' nên KHÔNG dùng bản Phoenix-Color (đổi màu cam → xanh → tím); phượng hoàng lửa đậu trên khiên,
                    504×752 có alpha, 180 khung / 3 s, lặp liền)
                    → public/assets/pxr-frame-anim.webp (300×448, 15 hình/giây, ~2 MB như khung MY — khung động dùng chung mọi thẻ như MY / EL)
                    + scripts/data/pxr-frame.png (khung đầu, đủ cỡ 504×752) giữ để dựng thẻ khi có cầu thủ
  tfc-logo.png    — logo TFC VIP người dùng gửi kèm (chưa dùng: thẻ dùng tfc-vip-logo sẵn có)
"""
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'public' / 'assets'
DATA = ROOT / 'scripts' / 'data'
SRC = Path(sys.argv[1])
L = Image.Resampling.LANCZOS


def trim(im):
    return im.crop(im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())


def frames_of(path):
    im = Image.open(path)
    out = []
    for k in range(im.n_frames):
        im.seek(k)
        out.append(im.convert('RGBA'))
    return out


# Ảnh gói: cắt sát rồi phóng ×2 (compose-pack.py đo hộp tiêu đề / huy hiệu theo khổ này).
pack = trim(Image.open(SRC / 'pack.png').convert('RGBA'))
pack = pack.resize((pack.width * 2, pack.height * 2), L)
pack.save(ASSETS / 'pxr-back.png')
pack.save(ASSETS / 'pxr-back.webp', quality=92, method=6)

tunnel = Image.open(SRC / 'tunnel.png').convert('RGB')
tunnel.resize((1672, round(tunnel.height * 1672 / tunnel.width)), L).save(ASSETS / 'pxr-tunnel.webp', quality=94)

# Logo đội (thẻ PXR in logo mùa thay logo CLB như MY / DB): huy hiệu phượng hoàng đặt giữa ô vuông trong suốt.
logo = trim(Image.open(SRC / 'logo.png').convert('RGBA'))
side = max(logo.size)
crest = Image.new('RGBA', (side, side), (0, 0, 0, 0))
crest.paste(logo, ((side - logo.width) // 2, (side - logo.height) // 2), logo)
crest.resize((600, 600), L).save(ASSETS / 'pxr-team.webp', quality=92, method=6)

# Khung mùa động: lấy 1 trên 2 khung (24 → 12 hình/giây), thu 76×60 như mọi khung mùa; 4 khung cuối hoà về khung đầu cho lặp liền.
badge = [f.convert('RGB').resize((76, 60), L) for f in frames_of(SRC / 'badge-anim.webp')[::2]]
for j in range(4):
    k = len(badge) - 4 + j
    badge[k] = Image.blend(badge[k], badge[0], (j + 1) / 5)
badge[0].save(DATA / 'pxr-badge-anim.webp', save_all=True, append_images=badge[1:], duration=83, loop=0, quality=80, method=6, minimize_size=True)
Image.open(SRC / 'badge-anim.webp').convert('RGB').resize((600, 400), L).save(DATA / 'pxr-badge.png')

# Khung thẻ trống động: video gốc tuần hoàn đúng 180 khung nên lấy 1 trên 4 vẫn lặp liền (45 khung, 15 hình/giây).
# Lửa khó nén: 336×501 / 20 hình/giây ra 3,4 MB nên thu còn 300×448, chất lượng 72 (~2 MB). method=6 + minimize_size chạy > 10 phút, không lợi đáng kể.
frames = frames_of(SRC / 'frame-anim.webp')
frames[0].save(DATA / 'pxr-frame.png')
small = [f.resize((300, 448), L) for f in frames[::4]]
small[0].save(ASSETS / 'pxr-frame-anim.webp', save_all=True, append_images=small[1:], duration=67, loop=0, quality=72, method=4)
print('pack', pack.size, 'badge', len(badge), 'khung,', (DATA / 'pxr-badge-anim.webp').stat().st_size, 'byte;',
      'frame-anim', len(small), 'khung,', (ASSETS / 'pxr-frame-anim.webp').stat().st_size, 'byte')