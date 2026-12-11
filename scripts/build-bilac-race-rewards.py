# Đọc bảng quà Đua top Bi Lắc (người dùng 2026-12-11: Tài liệu/quabxhbilac11.12.xlsx) → scripts/data/bilac-race-rewards.json
# (dùng cho scripts/bilac-race-packs.mts). Mỗi dòng: hạng, 3 gói "Gói <MÙA> <OVR>+|All (<cấp>[~<cấp>])", rồi BP "<N>B" (N tỷ BP).
#   python -I scripts/build-bilac-race-rewards.py <file .xlsx>
import json, re, sys, os
import openpyxl
sys.stdout.reconfigure(encoding='utf-8')
SEASON = {'ITM': ('eternal', 'itm'), 'DR': ('dr', 'dr'), 'UC': ('uc', 'uc')}
def pack(text):
    m = re.match(r'^Gói\s+(\S+)\s+(All|\d+\+)\s*\(\s*\+?(\d+)(?:\s*~\s*\+?(\d+))?\s*\)$', text.strip())
    if not m: raise SystemExit(f'khong doc duoc goi: {text!r}')
    if m.group(1).upper() not in SEASON: raise SystemExit(f'khong biet mua: {text!r}')
    season, code = SEASON[m.group(1).upper()]
    lo = int(m.group(3)); hi = int(m.group(4) or lo)
    mn = None if m.group(2) == 'All' else int(m.group(2)[:-1])
    pid = f"blt-{code}-{'all' if mn is None else mn}-{lo}" + (f'-{hi}' if hi != lo else '')
    return {'id': pid, 'season': season, 'min': mn, 'lv': [lo, hi], 'excel': text.strip()}
def bp(text):
    m = re.match(r'^([\d.,]+)\s*B$', str(text).strip(), re.I)
    if not m: raise SystemExit(f'khong doc duoc BP: {text!r}')
    return int(m.group(1).replace('.', '').replace(',', '')) * 10**9
ws = openpyxl.load_workbook(sys.argv[1], data_only=True).active
ranks = []
for row in ws.iter_rows(min_row=2, values_only=True):
    if row[0] is None: continue
    cells = [c for c in row[1:] if c not in (None, '')]
    ranks.append({'rank': int(row[0]), 'packs': [pack(c) for c in cells[:-1]], 'bp': bp(cells[-1])})
os.makedirs('scripts/data', exist_ok=True)
json.dump({'source': os.path.basename(sys.argv[1]), 'ranks': ranks}, open('scripts/data/bilac-race-rewards.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('hang', [r['rank'] for r in ranks], '| goi', len({p['id'] for r in ranks for p in r['packs']}))
for r in ranks: print(r['rank'], [p['id'] for p in r['packs']], f"{r['bp']:,}")