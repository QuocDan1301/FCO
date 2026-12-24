"""Tách logo Thăng cấp đỉnh cao (title.webp, 719 × 275) thành 2 lớp để hộp quà nảy riêng (người dùng 2026-12-24: "Thêm hiệu ứng chuyển động cho logo lớn").
title-base.webp = logo bỏ phần trên của hộp quà (giữ dải sát tuyết để hộp nhích lên không hở); title-gift.webp = hộp quà, cùng khung toạ độ, cắt sát.
Chạy từ thư mục dự án: python scripts/make-tcdc-logo-layers.py"""
from PIL import Image, ImageChops, ImageDraw, ImageFilter
UI = 'public/assets/tcdc/ui/'
K = 4
GIFT = [(518,30),(545,18),(575,18),(640,24),(640,80),(622,94),(607,101),(591,105),(577,110),(566,113),(552,108),(542,101),(537,91),(529,85),(519,92),(517,78),(519,57),(519,46)]
KEEP = [(518,72),(530,74),(545,88),(566,99),(590,92),(622,80),(645,74),(645,120),(510,120),(510,72)]   # phần hộp quà vẫn để lại ở lớp nền
def mask(poly, size):
    m = Image.new('L', (size[0]*K, size[1]*K)); ImageDraw.Draw(m).polygon([(x*K, y*K) for x, y in poly], fill=255)
    return m.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(.5))
im = Image.open(UI + 'title.webp').convert('RGBA'); a = im.getchannel('A')
g, k = mask(GIFT, im.size), mask(KEEP, im.size)
gift = im.copy(); gift.putalpha(ImageChops.multiply(a, g))
box = (510, 16, 640, 120)
gift.crop(box).save(UI + 'title-gift.webp', quality=92, method=6)
base = im.copy(); base.putalpha(ImageChops.multiply(a, ImageChops.invert(ImageChops.multiply(g, ImageChops.invert(k)))))
base.save(UI + 'title-base.webp', quality=90, method=6)
print('gift', box)
