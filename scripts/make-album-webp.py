"""Ảnh lá bài Sổ sưu tầm: PNG gốc → WebP cho game (public/collection-3d/assets).

File .png là ảnh gốc, chỉ để trên máy (đã có trong .gitignore); game, trang xem 3D và máy chủ chỉ dùng .webp.
Chỉ chuyển ảnh đang có trong tools/collection-3d/collection-catalog.json và ảnh tfc-* (mặt sau, logo); ảnh cũ đã thay thì bỏ qua.
Thêm / sửa lá bài: đặt .png vào thư mục, cập nhật danh mục, chạy  python scripts/make-album-webp.py
rồi  node scripts/sync-album-catalog.mjs --migration <số>_fco_album_catalog_<tên>.sql
(chỉ chuyển file mới hơn bản .webp; --all để chuyển lại hết).
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'collection-3d', 'assets')
QUALITY = 90


CATALOG = os.path.join(HERE, '..', '..', '..', 'tools', 'collection-3d', 'collection-catalog.json')
SECRET = os.path.join(HERE, '..', '..', '..', 'private', 'album-secret', 'tai-len')  # lá Secret: không lên GitHub, tải lên Supabase
WEB = {}  # PNG gốc lá Secret → tên WebP ngẫu nhiên (webAsset của danh mục)


def convert(name):
    src = os.path.join(HERE, name)
    out = os.path.join(SECRET, WEB[name]) if name in WEB else os.path.join(HERE, name[:-4] + '.webp')
    if '--all' not in sys.argv and os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(src):
        return 0, 0, 0
    im = Image.open(src)
    # Kênh trong suốt đặc hoàn toàn thì bỏ cho nhẹ.
    im = im.convert('RGBA' if 'A' in im.mode and im.getchannel('A').getextrema()[0] < 255 else 'RGB')
    im.save(out + '.tmp', 'WEBP', quality=QUALITY, method=6, alpha_quality=100)
    back = Image.open(out + '.tmp')
    if back.size != im.size:
        raise SystemExit(f'Sai kích thước: {name}')
    a, b = np.asarray(im, np.int16), np.asarray(back.convert(im.mode), np.int16)
    seen = a[..., 3] > 0 if im.mode == 'RGBA' else np.ones(a.shape[:2], bool)
    diff = float(np.abs(a[..., :3] - b[..., :3])[seen].mean())
    os.replace(out + '.tmp', out)
    return os.path.getsize(src), os.path.getsize(out), diff


if __name__ == '__main__':
    with open(CATALOG, encoding='utf-8') as f:
        cards = [c for t in json.load(f)['themes'] for c in t['cards'] if c.get('frontAsset')]
    used = {os.path.basename(c['frontAsset']) for c in cards}
    WEB.update({os.path.basename(c['frontAsset']): os.path.basename(c['webAsset']) for c in cards if c.get('webAsset')})
    names = sorted(f for f in os.listdir(HERE) if f.endswith('.png') and (f in used or f.startswith('tfc-')))
    with ThreadPoolExecutor(6) as pool:
        rows = list(pool.map(convert, names))
    done = [(r, n) for r, n in zip(rows, names) if r[0]]
    print(f'{len(names)} ảnh, chuyển {len(done)}: {sum(r[0] for r, _ in done) / 1e6:.0f} MB → {sum(r[1] for r, _ in done) / 1e6:.0f} MB')
    for r, n in sorted(done, key=lambda x: -x[0][2])[:3]:
        print(f'  lệch màu nhiều nhất: {n} {r[2]:.2f}/255')
