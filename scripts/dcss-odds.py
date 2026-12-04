# Cân tỷ lệ trúng của lượt chơi Đường chuyền siêu sao (8 xu × 6 mức điểm) → in các dòng dữ liệu cho bảng public.fco_dcss_discs
# (migration 202612040002_fco_dcss.sql). Chạy ở thư mục dự án:  python scripts/dcss-odds.py
#
# Luật người dùng (2026-12-04): một cầu thủ (= một xu) ngẫu nhiên sút vào, xu nào sút thì nhận quà ở hàng xu đó; trúng mức điểm nào là
# ngẫu nhiên, điểm càng cao càng khó trúng. Người dùng KHÔNG cho con số — các tham số dưới đây do tôi chọn theo tiền lệ Cờ tỷ phú
# (cùng giá 20 FC / lượt; 202611220008: giá trị TB mỗi cú sút ~101M BP, FC rất hiếm):
#   · XU: xu có quà càng đắt càng ít sút (DISC, phần trăm).
#   · ĐIỂM trong mỗi xu: trọng số gốc Q theo mức điểm × hệ số nghịch giá trị (quà đắt hơn V0 thì giảm theo V0 / giá trị), quà FC giảm thêm
#     FC_PEN; rồi ép GIẢM DẦN theo điểm: mức điểm sau không quá K lần mức điểm trước (điểm càng cao càng khó, đúng trong TỪNG xu).
# Giá trị quà: BP = mệnh giá; gói = giá gói / 0,078 (giá trị trung bình thẻ mở ra — scripts/dcss-prize-packs.mts); FC = FC_BP mỗi FC.
# Đổi quà (Tài liệu/quaracdcss.xlsx → build-dcss-prizes.py) hoặc giá gói thì chạy lại và làm migration mới cập nhật bảng.
import io, json, re

POINTS = [1, 2, 3, 5, 10, 20]
DISC = {'cyan': 1, 'red': 2, 'yellow': 4, 'violet': 5, 'orange': 12, 'pink': 32, 'green': 18, 'blue': 26}  # % xu sút, tổng 100
Q = [100, 55, 38, 20, 3, 1.5]
V0, FC_PEN, K, FC_BP, SCALE = 120e6, 0.25, 0.8, 6_000_000, 1_000_000
# 2026-12-04: BP quà ô × 4,5 (build-dcss-prizes.py BP_MULT 2 → 9) nhưng GIỮ trọng số cũ: khi tính trọng số chia BP lại cho BP_BOOST.
BP_BOOST = 4.5

src = io.open('src/dcss-prizes.ts', encoding='utf-8').read()
packs = {p['id']: p for p in json.load(io.open('src/packs.json', encoding='utf-8'))['packs']}
rows = {}
for m in re.finditer(r"^  (\w+): \[(.+)\],$", src, re.M):
    cells = re.findall(r"\{ (bp|fc|pack): '?([\w-]+)'? \}", m.group(2))
    assert len(cells) == 6, m.group(1)
    rows[m.group(1)] = cells
assert list(rows) == list(DISC) and sum(DISC.values()) == 100, list(rows)

def value(cell, for_weight=False):
    kind, v = cell
    return int(v) / (BP_BOOST if for_weight else 1) if kind == 'bp' else int(v) * FC_BP if kind == 'fc' else packs[v]['price'] / 0.078

def weights(cells):
    raw = []
    for i, cell in enumerate(cells):
        r = Q[i] * min(1.0, V0 / value(cell, True)) * (FC_PEN if cell[0] == 'fc' else 1)
        raw.append(r if i == 0 else min(r, raw[-1] * K))
    w = [max(1, round(SCALE * r / sum(raw))) for r in raw]
    w[0] += SCALE - sum(w)  # phần lẻ làm tròn dồn vào mức 1 điểm
    assert all(a > b for a, b in zip(w, w[1:])) and sum(w) == SCALE, w
    return w

W = {d: weights(c) for d, c in rows.items()}
P = {(d, i): DISC[d] / 100 * W[d][i] / SCALE for d in rows for i in range(6)}
ev = sum(p * value(rows[d][i]) for (d, i), p in P.items())
fc = sum(p * int(rows[d][i][1]) for (d, i), p in P.items() if rows[d][i][0] == 'fc')
pts = sum(p * POINTS[i] for (d, i), p in P.items())
print('-- Gia tri TB moi luot %.1fM BP (FC tinh %dM BP) | FC tra ra %.3f FC / luot | diem TB %.3f / luot -> 1.500 diem ~ %.0f luot' % (ev / 1e6, FC_BP / 1e6, fc, pts, 1500 / pts))
print('-- Ty le theo muc diem: ' + ' · '.join('%d diem %.4f%%' % (POINTS[i], 100 * sum(P[d, i] for d in rows)) for i in range(6)))
def reward(cell):
    kind, v = cell
    return '{"pack":"%s","count":1}' % v if kind == 'pack' else '{"%s":%s}' % (kind, v)
for n, (d, cells) in enumerate(rows.items(), 1):
    print("  (%d, '%s', '[%s]', '{%s}', %d)%s" % (n, d, ','.join(reward(c) for c in cells), ','.join(map(str, W[d])), DISC[d], ',' if n < 8 else ''))
print('-- goi: ' + ', '.join("'%s'" % c[1] for cells in rows.values() for c in cells if c[0] == 'pack'))