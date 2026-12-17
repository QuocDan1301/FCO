"""Ảnh gói thu nhỏ cho ô quà sự kiện (2026-12-17, lỗi "vào sự kiện Bi Lắc bị văng trên iPhone").

Ảnh gói gốc tới 1696 × 2528 px (giải nén ~17 MB mỗi ảnh) mà ô quà chỉ hiện 50–120 px; trang Bi Lắc hiện ~106 gói cùng lúc
(~770 MB RAM) nên Safari / Zalo trên iPhone tự đóng trang. PackImage (src/PackImage.tsx) dùng bản thu nhỏ ở
public/assets/thumb/<đường dẫn ảnh gốc trong assets>.webp, rộng tối đa THUMB_W px; thiếu bản nhỏ thì tự quay về ảnh gốc.

  python scripts/pack_thumb.py              tạo bản nhỏ còn thiếu / cũ hơn ảnh gốc (mọi ảnh gói: assets/custom/*.webp, assets/*-back.*)
  python scripts/pack_thumb.py --force      tạo lại tất cả
  python scripts/pack_thumb.py <ảnh> …      chỉ những ảnh này (compose-pack.py / compose-voucher.py tự gọi make_thumb sau khi ghép)
Tên bản nhỏ là đường dẫn MỚI (thư mục thumb/) nên người chơi không bị cache ảnh cũ. Ảnh gốc giữ nguyên cho màn mở gói.
"""
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'public', 'assets')
THUMB_DIR = os.path.join(ASSETS, 'thumb')
THUMB_W = 320


def thumb_path(src):
    rel = os.path.relpath(os.path.abspath(src), ASSETS)
    if rel.startswith('..') or rel.split(os.sep)[0] == 'thumb':
        return None
    return os.path.join(THUMB_DIR, os.path.splitext(rel)[0] + '.webp')


def make_thumb(src, force=True):
    out = thumb_path(src)
    if out is None or not os.path.exists(src):
        return None
    if not force and os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(src):
        return out
    im = Image.open(src)
    im = im.convert('RGBA') if im.mode in ('P', 'LA', 'RGBA') or 'transparency' in im.info else im.convert('RGB')
    if im.width > THUMB_W:
        im = im.resize((THUMB_W, max(1, round(im.height * THUMB_W / im.width))), Image.Resampling.LANCZOS)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, 'WEBP', quality=85, method=4)
    return out


def pack_art_files():
    custom = os.path.join(ASSETS, 'custom')
    files = [os.path.join(custom, f) for f in sorted(os.listdir(custom)) if f.endswith('.webp')] if os.path.isdir(custom) else []
    for f in sorted(os.listdir(ASSETS)):
        # Cùng tên có cả .png và .webp (ảnh mùa cũ) thì dùng .webp — chung một bản nhỏ.
        if f.endswith('-back.png') and os.path.exists(os.path.join(ASSETS, f[:-4] + '.webp')):
            continue
        if f.endswith(('-back.webp', '-back.png')) or f == 'coupon-tax.webp':
            files.append(os.path.join(ASSETS, f))
    return files


def main(argv):
    force = '--force' in argv
    names = [a for a in argv if not a.startswith('--')]
    files = [os.path.abspath(a) for a in names] if names else pack_art_files()
    made = 0
    for f in files:
        before = os.path.getmtime(thumb_path(f)) if thumb_path(f) and os.path.exists(thumb_path(f)) else None
        out = make_thumb(f, force=force or bool(names))
        if out and (before is None or os.path.getmtime(out) != before):
            made += 1
    # Dọn bản nhỏ của ảnh gói đã xoá.
    removed = 0
    if not names:
        keep = {os.path.normcase(thumb_path(f)) for f in files}
        for d, _, fs in os.walk(THUMB_DIR):
            for f in fs:
                p = os.path.join(d, f)
                if os.path.normcase(p) not in keep:
                    os.remove(p)
                    removed += 1
    print(f'ảnh gói: {len(files)}, tạo bản nhỏ: {made}, xoá bản nhỏ thừa: {removed}')


if __name__ == '__main__':
    main(sys.argv[1:])
