# Đọc bảng quà Đua top Thăng cấp đỉnh cao (Desktop/duatop.xlsx, người dùng 2026-12-24) → scripts/data/tcdc-race-rewards.json
# cho scripts/tcdc-race-packs.mts. Mỗi hạng Top 1–10: Gói BLUE LOCK N+ / All + Gói MY Chỉ định N + Gói PXR Chỉ định N + "<N>B" (= N tỷ BP).
#   python -I scripts/build-tcdc-race-rewards.py <file .xlsx>
# "N+" = cầu thủ OVR từ N; "All" = cả mùa; "Chỉ định N" = tự chọn 1 trong N cầu thủ giá cao nhất của mùa; không ghi cấp = +1.
import json, os, re, sys
import openpyxl
sys.stdout.reconfigure(encoding='utf-8')
SEASON = {'BLUE LOCK': ('bluelock', 'bl'), 'BL': ('bluelock', 'bl'), 'PXR': ('pxr', 'pxr'), 'MY': ('my', 'my')}
ws = openpyxl.load_workbook(sys.argv[1], data_only=True).worksheets[0]
ranks = []
for row in ws.iter_rows(min_row=2, values_only=True):
    if row[0] is None: continue
    rank = int(re.sub(r'\D', '', str(row[0]))); packs = []; bp = 0
    for cell in row[1:]:
        if cell is None: continue
        t = re.sub(r'\s+', ' ', str(cell)).strip()
        if (m := re.fullmatch(r'(\d+)\s*N?B', t, re.I)): bp = int(m.group(1)) * 1_000_000_000; continue
        m = re.fullmatch(r'(?:Gói )?(BLUE LOCK|BL|MY|PXR) (?:Chỉ định (\d+)|(\d+)\+|(All))(?: \(\+(\d+)\))?', t, re.I)
        if not m: raise SystemExit(f'khong doc duoc o: {t!r}')
        season, code = SEASON[m.group(1).upper()]; lv = int(m.group(5) or 1)
        kind = f'c{m.group(2)}' if m.group(2) else m.group(3) or 'all'
        packs.append({'id': f'tdt-{code}-{kind}' + (f'-{lv}' if lv > 1 else ''), 'season': season, 'choose': int(m.group(2) or 0), 'min': int(m.group(3) or 0), 'lv': [lv, lv], 'excel': t})
    if len(packs) != 3 or not bp: raise SystemExit(f'thieu qua hang {rank}')
    ranks.append({'rank': rank, 'packs': packs, 'bp': bp})
if [r['rank'] for r in ranks] != list(range(1, 11)): raise SystemExit('khong du Top 1-10')
json.dump({'source': os.path.basename(sys.argv[1]), 'ranks': ranks}, open('scripts/data/tcdc-race-rewards.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for r in ranks: print(r['rank'], [p['id'] for p in r['packs']], r['bp'])
