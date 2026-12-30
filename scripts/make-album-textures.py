"""Chất liệu cho Sổ sưu tầm: mặt bàn gỗ, giấy, nỉ bàn đổi bài. Tự sinh bằng nhiễu lọc FFT (lặp khít bốn cạnh), không dùng ảnh ngoài.
Chạy: python scripts/make-album-textures.py  → public/assets/album/{desk,paper,felt}-v1.webp"""
import os
import numpy as np
from PIL import Image

OUT = 'public/assets/album'
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def noise(h, w, sy, sx):
    """Nhiễu mượt, lặp khít; sy / sx = độ mờ theo chiều dọc / ngang (px)."""
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None]
    n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((h, w))) * np.exp(-2 * np.pi ** 2 * ((fy * sy) ** 2 + (fx * sx) ** 2))).real
    return (n - n.mean()) / n.std()


def save(name, rgb, q):
    Image.fromarray(rgb.clip(0, 255).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)


# Gỗ óc chó sẫm: 5 tấm ván ngang, mỗi tấm một sắc độ, vân kéo dài theo thớ.
H, W, PLANKS = 1000, 1600, 5
warp, fine, pore, tone = noise(H, W, 34, 420), noise(H, W, .9, 90), noise(H, W, .6, 16), noise(H, W, 60, 500)
y = np.arange(H)[:, None]
wood = np.zeros((H, W, 3))
ph = H // PLANKS
for i in range(PLANKS):
    s = slice(i * ph, (i + 1) * ph)
    shift = int(rng.integers(0, W))
    wv, fi, po, to = (np.roll(a[s], shift, 1) for a in (warp, fine, pore, tone))
    ring = np.sin((y[s] - i * ph) / 7.5 + wv * 3.4 + i * 1.7)
    v = .5 + .13 * ring + .10 * fi + .10 * to + rng.uniform(-.07, .07) - .16 * (po > 1.5)
    edge = np.minimum(y[s] - i * ph, (i + 1) * ph - 1 - y[s])
    v = v * (1 - .75 * np.exp(-edge / 1.3)) + .05 * np.exp(-((edge - 4) / 1.6) ** 2)
    v = v.clip(0, 1)[..., None]
    wood[s] = np.array([27, 16, 11]) * (1 - v) + np.array([104, 66, 42]) * v
save('desk-v1', wood, 74)

# Giấy ngà: hạt mịn, vệt mờ và vài sợi xơ.
N = 420
base = 1.6 * noise(N, N, .7, .7) + 1.5 * noise(N, N, 3, 3) + 1.7 * noise(N, N, 34, 34)
paper = np.array([245, 235, 214]) + base[..., None] * np.array([1, 1.05, 1.3])
for _ in range(34):
    a, x0, y0, bend = rng.uniform(0, np.pi), *rng.uniform(0, N, 2), rng.uniform(-.05, .05)
    for t in np.arange(0, rng.uniform(5, 16), .6):
        a += bend * .6
        x0, y0 = x0 + np.cos(a) * .6, y0 + np.sin(a) * .6
        paper[int(y0) % N, int(x0) % N] -= np.array([7, 8, 11])
save('paper-v1', paper, 88)

# Nỉ xanh: sợi ngắn rối.
N = 360
fibre = 5 * noise(N, N, .55, .55) + 3 * noise(N, N, .6, 2.4) + 3 * noise(N, N, 2.4, .6) + 2.2 * noise(N, N, 26, 26)
save('felt-v1', np.array([24, 78, 60]) + fibre[..., None] * np.array([.55, 1, .85]), 80)
for f in ('desk', 'paper', 'felt'):
    print(f, os.path.getsize(f'{OUT}/{f}-v1.webp') // 1024, 'KB')
