"""Khung mùa dạng ẢNH ĐỘNG dựng từ bản quay phóng to huy hiệu của FC Online.

  eternal (ICON TM) — người dùng 2026-11-30: "Chuyển khungITM.mp4 sang ảnh động và thay cho toàn bộ khung mùa thẻ ITM".
      public/assets/update/khungITM.mp4, 1382×1080, 120 hình/giây, 896 khung ≈ 7,5 s: nền trắng huy hiệu vàng → loé sáng → vệt mực quét chéo
      đổi sang nền tối huy hiệu vàng rực → về nền trắng.
  prime (INFINITE PRIME, IP) — người dùng 2026-11-30: "thay khung mùa IP tại ...khungIP.mp4".
      public/assets/update/khungIP.mp4, 1382×1080, 60 hình/giây, 554 khung ≈ 9,2 s: nền trắng vô cực vàng → nền đỏ, dải lụa bay → về nền trắng.
      Hai bên có dải đen (hình chỉ ở cột 69–1312, bị ép ngang ~10%) nên cắt bỏ rồi kéo về đúng tỉ lệ khung mùa.

  el (ETERNAL LEGENDS) — người dùng 2026-12-01: "thay khung mùa EL bằng khungEL.mp4".
      public/assets/update/khungEL.mp4, 1382×1080, 120 hình/giây, 1044 khung ≈ 8,7 s: nền trắng huy hiệu vàng → nền tối → về nền trắng.
      Dải đen hai bên như khungIP (hình ở cột 69–1312) nên cắt bỏ; thu về 70×60 như ảnh khung mùa EL cũ.

  my (MYTHIC, mùa mới chưa có cầu thủ) — người dùng 2026-12-06 gửi public/assets/update/khungMY.mp4: 1236×1080, 120 hình/giây, 572 khung ≈ 4,8 s:
      huy hiệu ngọc có cánh trên nền cẩm thạch hồng → nền xanh ngọc đậm, ngọc xanh lam → về hồng. Không có dải đen; thu về 69×60 (đúng tỉ lệ video).

Thu về 76×60 (cỡ ảnh khung mùa ×2; EL 70×60), 15 hình/giây, 6 khung cuối hoà về khung đầu để lặp liền mạch.
Ra scripts/data/<tier>-badge-anim.webp (WebP động, lặp vô hạn); scripts/season-badges.py chép thành public/assets/seasons/<tier>-vN.webp.
Chạy: python -I scripts/make-itm-badge.py [eternal|prime|el ...]   (không ghi mùa = dựng tất cả)
"""
import os
import sys
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE, XFADE = (76, 60), 6
# mùa → (video nguồn, hộp cắt x0 y0 x1 y1 hoặc None, lấy 1 trên bao nhiêu khung)
SOURCES = {
    'eternal': ('khungITM.mp4', None, 8),
    'prime': ('khungIP.mp4', (69, 0, 1313, 1080), 4),
    'el': ('khungEL.mp4', (69, 0, 1313, 1080), 8, (70, 60)),
    'my': ('khungMY.mp4', None, 8, (69, 60)),
}

for tier in sys.argv[1:] or SOURCES:
    name, box, step, *rest = SOURCES[tier]
    size = rest[0] if rest else SIZE
    cap = cv2.VideoCapture(os.path.join(ROOT, 'public', 'assets', 'update', name)); fps = cap.get(cv2.CAP_PROP_FPS); frames = []; i = 0
    while True:
        ok, f = cap.read()
        if not ok: break
        if i % step == 0:
            im = Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2RGB))
            frames.append((im.crop(box) if box else im).resize(size, Image.Resampling.LANCZOS))
        i += 1
    for j in range(XFADE):
        k = len(frames) - XFADE + j
        frames[k] = Image.blend(frames[k], frames[0], (j + 1) / (XFADE + 1))
    out = os.path.join(ROOT, 'scripts', 'data', f'{tier}-badge-anim.webp')
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=round(1000 * step / fps), loop=0, quality=80, method=6, minimize_size=True)
    print(tier, len(frames), 'khung,', os.path.getsize(out), 'byte')
