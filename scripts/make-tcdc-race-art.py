# Hình cho mục Đua top của Thăng cấp đỉnh cao (người dùng 2026-12-24: "khung và giao diện lấy từ khung sự kiện thăng cấp").
#   python scripts/make-tcdc-race-art.py
# · ui/race-frame.webp: khung kẹo của Shop (ui/shop-frame.webp) kéo cao thêm EXTRA px bằng cách nối lặp đúng nhịp sọc ở hai thành, hai góc và nơ giữ nguyên.
# · bg-4.webp: mảng nền đỏ chèn giữa bg-3 và bg-5 (hàng cuối bg-3 chuyển dần sang hàng đầu bg-5) để trang dài thêm đúng bề cao mục Đua top.
import numpy as np
from PIL import Image
D = 'public/assets/tcdc/'
EXTRA = 200
a = np.asarray(Image.open(D + 'ui/shop-frame.webp').convert('RGBA')).astype(np.float32)
H, W = a.shape[:2]
def grow(side):
    """Nối thêm EXTRA hàng vào một nửa khung: tìm (y, d) sao cho dải sọc quanh y khớp dải quanh y − d nhất rồi lặp đoạn [y − d, y)."""
    best = None
    edge = side[:, :62] if side is L else side[:, -62:]
    for d in range(60, 401, 1):
        for y in range(340 + d, 830, 6):
            e = np.abs(edge[y - 14:y + 14] - edge[y - d - 14:y - d + 14]).mean()
            if best is None or e < best[0]: best = (e, y, d)
    e, y, d = best
    print('khop', round(float(e), 2), 'y', y, 'nhip', d)
    k = max(1, round(EXTRA / d))
    out = np.concatenate([side[:y]] + [side[y - d:y]] * k + [side[y:]])
    return out, k * d
L, R = a[:, :W // 2], a[:, W // 2:]
gl, nl = grow(L); gr, nr = grow(R)
# Hai bên thêm số hàng khác nhau → co giãn nhẹ phần giữa cho bằng EXTRA (góc trên 300 px và góc dưới 250 px giữ nguyên).
def fit(x):
    h = H + EXTRA; top, bot = x[:300], x[-250:]
    mid = Image.fromarray(x[300:-250].clip(0, 255).astype(np.uint8)).resize((x.shape[1], h - 550), Image.LANCZOS)
    return np.concatenate([top, np.asarray(mid).astype(np.float32), bot])
f = np.concatenate([fit(gl), fit(gr)], 1).clip(0, 255).astype(np.uint8)
Image.fromarray(f).save(D + 'ui/race-frame.webp', quality=88, method=6)
print('race-frame', f.shape, 'them', nl, nr)

BG = 1396
top = np.asarray(Image.open(D + 'bg-3.webp').convert('RGB')).astype(np.float32)[-6:].mean(0)
bot = np.asarray(Image.open(D + 'bg-5.webp').convert('RGB')).astype(np.float32)[:6].mean(0)
t = np.linspace(0, 1, BG)[:, None, None]; t = t * t * (3 - 2 * t)
g = top[None] * (1 - t) + bot[None] * t
rng = np.random.default_rng(1); g = g + rng.normal(0, .6, g.shape[:2] + (1,))
Image.fromarray(g.clip(0, 255).astype(np.uint8)).save(D + 'bg-4.webp', quality=82, method=6)
print('bg-4', g.shape, 'lech mep', round(float(np.abs(top - bot).mean()), 2))
