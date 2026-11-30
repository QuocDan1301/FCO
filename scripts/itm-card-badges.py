"""Huy hiệu mùa ĐỘNG đè lên huy hiệu in sẵn trong ảnh thẻ ICON TM và INFINITE PRIME.

ICON TM (người dùng 2026-11-30: "Khung mùa ở trong ảnh thẻ chưa đổi"): ảnh thẻ 270×294 chụp từ game nên huy hiệu in sẵn bị "đóng băng" ở các
thời điểm khác nhau của hiệu ứng (trắng, tối, loé, vệt mực) và nằm lệch chỗ tuỳ thẻ. scripts/data/itm-badge-pos.json giữ góc trên trái (px) của
ô huy hiệu 24×18 trên từng thẻ: đo bằng so khớp mẫu ảnh xám (mẫu trắng = thẻ Maradona, mẫu tối = thẻ Ronaldo) quanh vị trí tên (card-names.css),
soát bằng mắt cả 134 thẻ; R. Keane (121) và Sócrates (246) chỉnh tay.

INFINITE PRIME (người dùng 2026-11-30: "thay khung mùa IP tại ...khungIP.mp4"): ảnh thẻ 288×314, ô huy hiệu 25×19,5 (bản in nền đỏ ở 7 thẻ
323, 324, 366, 367, 379, 380, 382 lớn hơn ~1 px). scripts/data/ip-badge-pos.json: góc trên trái ô huy hiệu trắng 25×19 từng thẻ, đo bằng so
khớp mẫu màu (mẫu trắng = thẻ van der Sar 326, mẫu đỏ = thẻ 379) trong dải y 218–266, soát bằng mắt cả 60 thẻ.

Script này chỉ đổi hai bảng đó thành src/itm-badges.css: biến --ibx / --iby cho từng thẻ + lớp .itm-badge (ICON TM) và .itm-badge.ip-badge (IP)
(phần tử <i class="itm-badge"> trong PlayerCard, App.tsx) phủ ảnh động public/assets/seasons/<mùa>-v2.webp, rộng hơn ô in sẵn 0,5 px mỗi phía.
Thêm thẻ mới: đo vị trí rồi thêm vào JSON, chạy lại: python -I scripts/itm-card-badges.py
"""
import json, os, sys

sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAD = 0.5
# (bảng vị trí, lớp CSS, ảnh, rộng thẻ, cao thẻ, rộng ô, cao ô, dời y của ô so với vị trí đo)
SETS = [
    ('itm-badge-pos.json', '.itm-badge', 'eternal-v2', 270, 294, 24, 18, 0),
    ('ip-badge-pos.json', '.itm-badge.ip-badge', 'prime-v2', 288, 314, 25, 19.5, -0.25),
]
lines = ['/* Tạo bởi scripts/itm-card-badges.py, đừng sửa tay. Huy hiệu mùa ICON TM / INFINITE PRIME động đè lên huy hiệu in sẵn trong ảnh thẻ (vị trí từng thẻ). */']
vars_ = []
for i, (table, cls, img, W, H, BW, BH, DY) in enumerate(SETS):
    pos = json.load(open(os.path.join(ROOT, 'scripts', 'data', table), encoding='utf-8'))
    size = f'width:{(BW + 2 * PAD) / W * 100:.2f}%;height:{(BH + 2 * PAD) / H * 100:.2f}%'
    if i == 0:
        lines.append(f'{cls}{{position:absolute;left:var(--ibx);top:var(--iby);{size};'
                     f'background:url(/assets/seasons/{img}.webp) center/100% 100% no-repeat;pointer-events:none}}')
        lines.append('.player-card:not([class*=" face-"]) .itm-badge{display:none}')
    else:
        lines.append(f'{cls}{{{size};background-image:url(/assets/seasons/{img}.webp)}}')
    for pid, (x, y) in sorted(pos.items(), key=lambda kv: int(kv[0])):
        vars_.append(f'.face-{pid}{{--ibx:{(x - PAD) / W * 100:.2f}%;--iby:{(y + DY - PAD) / H * 100:.2f}%}}')
    print(table, len(pos), 'thẻ')
open(os.path.join(ROOT, 'src', 'itm-badges.css'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines + vars_) + '\n')
