"""Thay logo FC VIP in sẵn trên thẻ mùa NARUTO bằng logo TFC VIP (người dùng 2026-11-26: "logo ở mùa NARUTO nữa").

Thẻ NARUTO dựng từ thẻ mẫu có logo FC VIP trắng + logo NARUTO ở hàng dưới (scripts/import-naruto.py, LOGOS_PATCH). Mọi thẻ cùng bố cục nên
xoá logo cũ (điểm trắng trong ô x 242–300, y 546–598 → inpaint theo nền xanh đậm) rồi dán logo mới (public/assets/tfc-vip-logo.webp) cùng chỗ.
Ghi ra naruto-<id>-card-v2.webp (đổi tên vì ảnh được cache), sửa đường dẫn trong src/narutoPlayers.ts, xoá file cũ.
Chạy: python -I scripts/replace-naruto-logo.py   (chạy lại được: thẻ đã -v2 thì bỏ qua)
"""
import glob
import os
import re
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'public', 'assets')
BOX = (242, 546, 300, 598)       # x0, y0, x1, y1: chỗ logo FC VIP cũ (cách cờ ≥ 10 px, cách logo NARUTO ≥ 13 px)
CENTER = (271, 571)
WIDTH = 52                        # bề rộng logo mới trên thẻ 555×684


def main():
    logo = Image.open(os.path.join(ASSETS, 'tfc-vip-logo.webp')).convert('RGBA')
    side = round(WIDTH / 0.98)
    logo = logo.resize((side, side), Image.Resampling.LANCZOS)
    done = 0
    for path in sorted(glob.glob(os.path.join(ASSETS, 'naruto-*-card.webp'))):
        im = Image.open(path).convert('RGBA')
        arr = np.asarray(im)
        x0, y0, x1, y1 = BOX
        reg = arr[y0:y1, x0:x1, :3]
        mask = np.zeros(arr.shape[:2], np.uint8)
        mask[y0:y1, x0:x1] = (reg.min(2) > 140).astype(np.uint8) * 255
        mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
        rgb = cv2.inpaint(np.ascontiguousarray(arr[..., :3][..., ::-1]), mask, 5, cv2.INPAINT_TELEA)[..., ::-1]
        out = Image.fromarray(np.dstack([rgb, arr[..., 3]]), 'RGBA')
        out.alpha_composite(logo, (CENTER[0] - side // 2, CENTER[1] - side // 2))
        new = path.replace('-card.webp', '-card-v2.webp')
        out.save(new, 'WEBP', quality=92, method=6)
        os.remove(path)
        done += 1
    ts = os.path.join(ROOT, 'src', 'narutoPlayers.ts')
    raw = open(ts, encoding='utf-8', newline='').read()
    fixed = re.sub(r'(naruto-\d+-card)\.webp', r'\1-v2.webp', raw)
    open(ts, 'w', encoding='utf-8', newline='').write(fixed)
    print(f'{done} the da thay logo; narutoPlayers.ts: {len(re.findall(r"-card-v2.webp", fixed))} duong dan -v2')


if __name__ == '__main__':
    main()