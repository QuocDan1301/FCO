# Đọc bảng quà Đua top Tuyển chọn siêu sao (Tài liệu/bxhtcss.xlsx, người dùng 2026-12-19) → scripts/data/tcss-race-rewards.json
# cho scripts/tcss-race-packs.mts. Mỗi hạng Top 1–10: Gói PXR Chỉ định N + Gói MY Chỉ định N (+8) + Gói DB Chỉ định N (+8) + "<N>B" (= N tỷ BP).
#   python -I scripts/build-tcss-race-rewards.py <file .xlsx>
# "Chỉ định N" = tự chọn 1 trong N cầu thủ giá cao nhất của mùa (topPrice N, choose); không ghi cấp = +1.
import json, os, re, sys
import openpyxl
sys.stdout.reconfigure(encoding='utf-8')
SEASON = {'PXR': 'pxr', 'MY': 'my', 'DB': 'db'}
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
ws = wb.worksheets[0]
ranks = []
for row in ws.iter_rows(min_row=2, values_only=True):
    if row[0] is None: continue
    rank = int(row[0]); packs = []; bp = 0
    for cell in row[1:]:
        if cell is None: continue
        t = re.sub(r'\s+', ' ', str(cell)).strip()
        if (m := re.fullmatch(r'(\d+)\s*B', t, re.I)): bp = int(m.group(1)) * 1_000_000_000; continue
        m = re.fullmatch(r'Gói (\w+) Chỉ định (\d+)(?: \(\+(\d+)\))?', t, re.I)
        if not m or m.group(1).upper() not in SEASON: raise SystemExit(f'khong doc duoc o: {t!r}')
        season, top, lv = SEASON[m.group(1).upper()], int(m.group(2)), int(m.group(3) or 1)
        packs.append({'id': f'tct-{season}-c{top}' + (f'-{lv}' if lv > 1 else ''), 'season': season, 'top': top, 'lv': [lv, lv], 'excel': t})
    ranks.append({'rank': rank, 'packs': packs, 'bp': bp})
os.makedirs('scripts/data', exist_ok=True)
json.dump({'source': os.path.basename(sys.argv[1]), 'ranks': ranks}, open('scripts/data/tcss-race-rewards.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(ranks), 'hang', sum(len(r['packs']) for r in ranks), 'goi')
