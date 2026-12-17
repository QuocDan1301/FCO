"""Ảnh vật phẩm PHIẾU GIẢM THUẾ cho trang quản trị gói (người dùng 2026-12-01: "Cho phép tạo phiếu giảm giá thuế", admin tự nhập %).

Lấy thẻ coupon public/assets/coupon-tax.webp (198 × 336, đã xoá số in sẵn), phóng ×3 rồi in số % ở góc tối dưới phải đúng như VoucherCard.tsx
(voucher-card.css: phải 5 %, trên 73,5 %, cỡ chữ 20 % bề rộng, ký hiệu % nhỏ 0,55). Font Bahnschrift như compose-pack.py (đổi bằng PACK_FONT).
Chạy (trang quản trị gọi): python scripts/compose-voucher.py --pct 50 --out public/assets/custom/<mã>-back.webp
"""
import argparse
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.environ.get('PACK_FONT', 'C:/Windows/Fonts/bahnschrift.ttf')
SCALE = 3


def font(size, weight):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_axes([weight, 100])  # Bahnschrift có trục độ đậm / độ rộng
    except Exception: pass
    return f


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pct', type=int, required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    if not 1 <= a.pct <= 100: raise SystemExit('Mức giảm phải từ 1 đến 100')
    base = Image.open(os.path.join(ROOT, 'public', 'assets', 'coupon-tax.webp')).convert('RGBA')
    im = base.resize((base.width * SCALE, base.height * SCALE), Image.Resampling.LANCZOS)
    w, h = im.size
    d = ImageDraw.Draw(im)
    num, pc = str(a.pct), '%'
    # 100 % (3 chữ số) thu nhỏ để không lấn sang nền trắng bên trái góc tối.
    k = .20 if len(num) < 3 else .16
    big, small = font(round(w * k), 700), font(round(w * k * .55), 600)
    nw = d.textlength(num, font=big); pw = d.textlength(pc, font=small)
    right, top = w * .95, h * .735
    # Căn đáy chữ % theo đáy số (đường cơ sở chung), cả cụm canh phải như CSS.
    asc_big = big.getmetrics()[0]; asc_small = small.getmetrics()[0]
    x = right - nw - pw
    d.text((x, top), num, font=big, fill=(255, 255, 255, 255))
    d.text((x + nw, top + asc_big - asc_small), pc, font=small, fill=(255, 255, 255, 255))
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    im.save(a.out, quality=92, method=6)
    # Bản thu nhỏ cho ô quà sự kiện (scripts/pack_thumb.py).
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from pack_thumb import make_thumb
    make_thumb(a.out)
    print('ok', a.out, im.size)


if __name__ == '__main__':
    main()
