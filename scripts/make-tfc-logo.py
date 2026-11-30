"""Tạo logo TFC VIP (người dùng 2026-11-26: "Đổi tên game thành TFC VIP, thay favicon và toàn bộ logo trong game").

Nguồn: scripts/data/tfc-vip-logo-src.webp (kim cương vàng, nền đen 1024×1024). Nền đen NGOÀI logo được tách thành trong suốt
(vùng đen nối với viền ảnh); chữ VIP và các ô đen nằm kín bên trong giữ nguyên màu đen để logo đúng thiết kế trên mọi nền.
Ra: public/assets/tfc-vip-logo.webp, tfc-vip-opening-logo.webp (cùng ảnh, tên theo chỗ dùng) và public/icons/icon-192-v3.png,
icon-512-v3.png, icon-maskable-512-v3.png (nền #080b10 như theme-color). Chạy: python -I scripts/make-tfc-logo.py
"""
import os
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'scripts', 'data', 'tfc-vip-logo-src.webp')
BG = (8, 11, 16)


def cutout():
    rgb = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
    mx = rgb.max(2)
    dark = (mx < 40).astype(np.uint8)
    n, lab = cv2.connectedComponents(dark, connectivity=4)
    edge = set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1])
    edge.discard(0)
    bg = np.isin(lab, list(edge))
    # Viền khử răng cưa: điểm ảnh sát vùng nền có độ sáng pha giữa vàng và đen → alpha theo độ sáng, gỡ pha màu.
    near = cv2.dilate(bg.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool) & ~bg
    alpha = np.where(bg, 0.0, 1.0).astype(np.float32)
    ref = 205.0
    a_edge = np.clip(mx / ref, 0, 1)
    alpha = np.where(near, a_edge, alpha)
    color = np.where(near[..., None], np.clip(rgb / np.maximum(alpha, 0.25)[..., None], 0, 255), rgb)
    out = np.dstack([color, alpha * 255]).astype(np.uint8)
    im = Image.fromarray(out, 'RGBA')
    return im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


def square(im, side, fill):
    """Đặt logo vào ô vuông side×side, logo chiếm tỉ lệ fill của cạnh dài nhất, căn giữa."""
    s = fill * side / max(im.size)
    r = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.Resampling.LANCZOS)
    c = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    c.alpha_composite(r, ((side - r.width) // 2, (side - r.height) // 2))
    return c


def main():
    logo = cutout()
    print('logo', logo.size)
    assets = os.path.join(ROOT, 'public', 'assets')
    big = square(logo, 768, 0.98)
    for name in ('tfc-vip-logo.webp', 'tfc-vip-opening-logo.webp'):
        big.save(os.path.join(assets, name), 'WEBP', quality=92, method=6)
    icons = os.path.join(ROOT, 'public', 'icons')
    for name, side, fill in (('icon-192-v3.png', 192, 0.74), ('icon-512-v3.png', 512, 0.74), ('icon-maskable-512-v3.png', 512, 0.56)):
        c = Image.new('RGBA', (side, side), BG + (255,))
        c.alpha_composite(square(logo, side, fill))
        c.convert('RGB').save(os.path.join(icons, name), optimize=True)
    for f in ('tfc-vip-logo.webp', 'tfc-vip-opening-logo.webp'):
        print(f, os.path.getsize(os.path.join(assets, f)) // 1024, 'KB')


if __name__ == '__main__':
    main()