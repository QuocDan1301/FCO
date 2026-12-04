# -*- coding: utf-8 -*-
"""Quà mốc sự kiện Đường chuyền siêu sao: Tài liệu/quamocdcss.xlsx → src/dcss-milestones.ts + scripts/data/dcss-milestone-packs.json.

Chạy từ thư mục dự án:  python scripts/build-dcss-milestones.py
Sau đó (khi Excel thêm / đổi gói):  npx tsx scripts/dcss-milestone-packs.mts --write   (tạo gói dcssm-* trong src/packs.json + ghép ảnh).

Excel (trang đầu): cột A = điểm, các cột sau = từng lựa chọn; mỗi ô "món A x 1 & món B x 1 & ...".
  hàng 2–6    mốc nhanh 1 / 10 / 25 / 50 / 75 (1 ô)
  hàng 7–17   mốc chọn 1 trong 3 (100 … 700)
  hàng 18–19  mốc 750: B–D "Nhận ngẫu nhiên 1 trong 3", E–G quà mốc chọn 1 trong 3
  hàng 20–26  mốc chọn 1 trong 3 (800 … 1.350)
  hàng 27–28  mốc 1.500 "Tỷ lệ 1%": 4 gói cầu thủ EL
  hàng 29–44  Shop quà tích lũy đặc biệt (16 ô, cột A = số điểm mỗi lần đổi)
"""
import io, json, re, sys
import openpyxl

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
XLSX = '../quamocdcss.xlsx'
OUT_TS = 'src/dcss-milestones.ts'
OUT_PACKS = 'scripts/data/dcss-milestone-packs.json'
# Người dùng (2026-12-04): "tăng tất cả các gói ở quà rác và mốc quà lên 2 mức thẻ, gấp đôi số bp". Excel GIỮ SỐ GỐC — cộng cấp / nhân BP ở đây (áp cho mốc, mốc 750 / 1.500 và Shop;
# gói không ghi cấp = +1 → +3, TRỪ gói 1 cầu thủ EL ở mốc 750 / 1.500 giữ +1 (người dùng: "các gói này ko cần"); trần là +13 nên gói +12 chỉ lên được +13). Nếu sau này sửa thẳng Excel thành số mới thì đặt LEVEL_BONUS = 0, BP_MULT = 1.
LEVEL_BONUS, BP_MULT, MAX_LEVEL = 2, 2, 13
up = lambda lv: min(MAX_LEVEL, lv + LEVEL_BONUS)

# Tên mùa trong Excel → mã mùa của game. "HW" (không ghi năm) = 23 HARD WORKER, mùa HW duy nhất của game.
SEASONS = {'dr': 'dr', '26up': 'up26', 'uc': 'uc', 'spt': 'spt', 'bdo': 'bdo', 'bld': 'bld', 'gru': 'gru', 'cu': 'cu', 'ut': 'ut', 'mdl': 'mdl', 'dc': 'dc',
           '24ep': 'ep24', 'lol': 'lol', 'jnm': 'jnm', 'fca': 'amb', '23hw': 'hw23', 'hw': 'hw23', 'cc': 'cc', 'le': 'le', 'wb': 'wb', 'rtn': 'rtn', 'fa': 'fa',
           'hg': 'hg', 'no.7': 'origin', 'spl': 'spl', 'ln': 'ln', '24hr': 'hr24', 'dcb': 'dcb', 'btb': 'btb', 'cap': 'cap', 'ebs': 'ebs', 'boe21': 'boe21',
           'jva': 'juventus', 'icon the moment': 'eternal'}
# Gói 1 cầu thủ mùa EL: tên trong Excel → (id cầu thủ trong game, tên hiển thị). tests/dcss.test.ts đối chiếu id với dữ liệu cầu thủ.
EL = {'l.suarez': (4107, 'L. Suárez'), 'k.rummenigge': (4095, 'K. Rummenigge'), 'ronaldinho': (4093, 'Ronaldinho'),
      'c.ronaldo': (4085, 'C. Ronaldo'), 'l.messi': (4086, 'L. Messi'), 's.gerrard': (4127, 'S. Gerrard'), 'e.hazard': (4139, 'E. Hazard')}

packs = []  # gói cần có trong src/packs.json


def parse_pack(text, pack_id):
    body = re.sub(r'^Gói\s+', '', text).strip()
    lv = [1, 1]
    m = re.search(r'\s*\(\+?(\d+)(?:\s*[~-]\s*\+?(\d+))?\)$', body)
    if m:
        lv = [int(m.group(1)), int(m.group(2) or m.group(1))]
        body = body[:m.start()].strip()
    d = {'id': pack_id, 'lv': [up(lv[0]), up(lv[1])], 'excel': text}
    m = re.match(r'^(.*?)\s+Top Price\s+(\d+)$', body)
    if m: d['top'] = int(m.group(2))
    else:
        m = re.match(r'^(.*?)\s+chỉ định\s+(\d+)$', body)
        if m: d['choose'] = int(m.group(2))
        else:
            m = re.match(r'^(.*?)\s+(\d+)\+$', body)
            if m: d['min'] = int(m.group(2))
            else:
                m = re.match(r'^(.*?)\s+All$', body)
                if not m: raise SystemExit(f'khong hieu goi: {text!r}')
    d['seasons'] = []
    for name in m.group(1).split(','):
        key = name.strip().lower()
        if key not in SEASONS: raise SystemExit(f'khong biet mua {name!r} trong {text!r}')
        d['seasons'].append(SEASONS[key])
    packs.append(d)
    return {'pack': pack_id}


def parse_cell(value, pack_id):
    """Một ô Excel → danh sách món quà. Gói (tối đa 1 gói cầu thủ thường mỗi ô) nhận mã pack_id."""
    out = []
    for part in str(value).split(' & '):
        part = part.strip()
        m = re.match(r'^(.*?)\s+x\s*([\d.,]+)$', part)
        name, count = (m.group(1).strip(), int(re.sub(r'\D', '', m.group(2)))) if m else (part, 1)
        bp = re.match(r'^([\d.,]+)\s*BP$', name)
        voucher = re.match(r'^Phiếu giảm giá thuế các mùa (\d+)%$', name)
        el = re.match(r'^Gói\s+(.+?)\s+EL$', name)
        if bp: out.append({'bp': int(re.sub(r'\D', '', bp.group(1))) * count * BP_MULT})
        elif voucher: out.append({'voucher': int(voucher.group(1))})
        elif name == 'Thẻ Cơ Hội': out.append({'card': 'chance'})
        elif name == 'Thẻ Khí Vận': out.append({'card': 'luck'})
        elif name == 'Huy Hiệu Đường Chuyền Siêu Sao': out.append({'item': 'badge', 'count': count})
        elif name == 'TC': continue  # người dùng bảo bỏ (2026-12-04): game không có TC, Excel còn ghi thì vẫn bỏ qua
        elif name.startswith('Gói HLV kỹ năng khéo léo'): continue  # người dùng bảo bỏ (2026-12-04): game không có vật phẩm này, Excel còn ghi thì vẫn bỏ qua
        elif el:
            key = el.group(1).replace(' ', '').lower()
            if key not in EL: raise SystemExit(f'khong biet cau thu EL {name!r}')
            out.append({'player': EL[key][0], 'name': EL[key][1], 'level': 1})  # gói 1 cầu thủ EL KHÔNG cộng cấp (người dùng 2026-12-04: "các gói này ko cần")
        else:
            if any('pack' in r for r in out): raise SystemExit(f'o co 2 goi: {value!r}')
            out.append(parse_pack(name, pack_id))
        if count != 1 and not bp: raise SystemExit(f'so luong la: {part!r}')
    return out


ws = openpyxl.load_workbook(XLSX, data_only=True).active
cell = lambda col, row: ws[f'{col}{row}'].value
quick, pick, shop = {}, {}, []
for row in range(2, 7):
    quick[int(cell('A', row))] = parse_cell(cell('B', row), f'dcssm-{int(cell("A", row))}')
for row in [*range(7, 18), *range(20, 27)]:
    pts = int(cell('A', row))
    pick[pts] = [parse_cell(cell(col, row), f'dcssm-{pts}-{n}') for n, col in enumerate('BCD', 1)]
assert int(cell('A', 18)) == 750 and 'ngẫu nhiên 1 trong 3' in cell('B', 18), 'hang 18 phai la moc 750'
mid_random = [parse_cell(cell(col, 19), '')[0] for col in 'BCD']
mid_pick = [parse_cell(cell(col, 19), f'dcssm-750-{n}') for n, col in enumerate('EFG', 1)]
assert int(cell('A', 27)) == 1500 and cell('B', 27).strip() == 'Tỷ lệ 1%', 'hang 27 phai la moc 1.500'
end_random = [parse_cell(cell(col, 28), '')[0] for col in 'BCDE']
seen = {}
for row in range(29, ws.max_row + 1):
    if cell('A', row) is None: continue
    goal = int(cell('A', row))
    seen[goal] = seen.get(goal, 0) + 1
    shop.append({'goal': goal, 'rewards': parse_cell(cell('B', row), f'dcssm-s{goal}-{seen[goal]}')})

assert list(quick) == [1, 10, 25, 50, 75] and len(pick) == 18 and len(shop) == 16, (list(quick), len(pick), len(shop))
assert len({p['id'] for p in packs}) == len(packs)


def ts(r):
    if 'pack' in r: return f"{{ pack: '{r['pack']}' }}"
    if 'bp' in r: return f"{{ bp: {r['bp']:_} }}"
    if 'voucher' in r: return f"{{ voucher: {r['voucher']} }}"
    if 'card' in r: return f"{{ card: '{r['card']}' }}"
    if 'player' in r: return f"{{ player: {r['player']}, name: '{r['name']}', level: {r['level']} }}"
    return f"{{ item: '{r['item']}', count: {r['count']:_} }}"


row_ts = lambda rewards: '[' + ', '.join(ts(r) for r in rewards) + ']'
lines = [
    '// Quà mốc sự kiện Đường chuyền siêu sao — SINH TỰ ĐỘNG bởi scripts/build-dcss-milestones.py từ Tài liệu/quamocdcss.xlsx. Không sửa tay: sửa Excel rồi chạy lại.',
    '// pack = gói dcssm-* trong src/packs.json (scripts/dcss-milestone-packs.mts); player = gói 1 cầu thủ mùa EL (id cầu thủ, level = cấp thẻ);',
    "// card = Thẻ Cơ Hội (chance) / Thẻ Khí Vận (luck); item: badge = Huy Hiệu Đường Chuyền Siêu Sao. \"Gói HLV kỹ năng khéo léo\" (mốc 100) và \"TC x 10000\" (4 ô Shop đầu) trong Excel BỎ theo người dùng (2026-12-04).",
    f'// So với Excel: mọi gói +{LEVEL_BONUS} cấp thẻ (trần +{MAX_LEVEL}; gói 1 cầu thủ EL giữ +1), BP × {BP_MULT} — theo người dùng 2026-12-04 (LEVEL_BONUS / BP_MULT trong script).',
    '// Máy chủ: 5 mốc nhanh (≤ 75 điểm) TỰ NHẬN — 202612040009_fco_dcss_quick_ms_auto.sql; mốc chọn 1 trong 3, mốc 750 / 1.500 và Shop nhận qua 202612040016_fco_dcss_milestones.sql (fco_dcss_ms_rules — tests/dcss.test.ts so khớp).',
    "export type DcssReward = { pack: string } | { bp: number } | { voucher: number } | { card: 'chance' | 'luck' } | { player: number; name: string; level: number } | { item: 'badge'; count: number };",
    '',
    '// 5 mốc nhanh: điểm → các món nhận cùng lúc.',
    'export const DCSS_MS_QUICK_REWARDS: Readonly<Record<number, readonly DcssReward[]>> = {',
    *[f'  {pts}: {row_ts(r)},' for pts, r in quick.items()],
    '};',
    '',
    '// 18 mốc "chọn 1 trong 3": điểm → 3 lựa chọn, mỗi lựa chọn là các món nhận cùng lúc.',
    'export const DCSS_MS_PICK_REWARDS: Readonly<Record<number, readonly (readonly DcssReward[])[]>> = {',
    *[f'  {pts}: [{", ".join(row_ts(o) for o in opts)}],' for pts, opts in pick.items()],
    '};',
    '',
    '// Mốc 750: quay trúng "Nhận ngẫu nhiên 1 trong 3" (3 gói cầu thủ EL), không trúng thì chọn 1 trong 3 quà mốc.',
    f'export const DCSS_MID_RANDOM: readonly DcssReward[] = {row_ts(mid_random)};',
    f'export const DCSS_MID_PICK: readonly (readonly DcssReward[])[] = [{", ".join(row_ts(o) for o in mid_pick)}];',
    '',
    '// Mốc 1.500 ("Tỷ lệ 1%"): nhận 1 trong 4 gói cầu thủ EL.',
    f'export const DCSS_END_RANDOM: readonly DcssReward[] = {row_ts(end_random)};',
    '',
    '// Shop quà tích lũy đặc biệt: 16 ô theo thứ tự Excel, goal = số điểm cho mỗi lần đổi.',
    'export const DCSS_SHOP_REWARDS: readonly { goal: number; rewards: readonly DcssReward[] }[] = [',
    *[f'  {{ goal: {s["goal"]:_}, rewards: {row_ts(s["rewards"])} }},' for s in shop],
    '];',
    '',
]
io.open(OUT_TS, 'w', encoding='utf-8', newline='').write('\n'.join(lines))
io.open(OUT_PACKS, 'w', encoding='utf-8', newline='').write(json.dumps(packs, ensure_ascii=False, indent=1) + '\n')
print(f'da ghi {OUT_TS}: {len(quick)} moc nhanh, {len(pick)} moc chon, {len(shop)} o shop; {OUT_PACKS}: {len(packs)} goi')
for p in packs: print(' ', p['id'].ljust(18), p['seasons'], {k: p[k] for k in ('min', 'top', 'choose') if k in p}, p['lv'], '<-', p['excel'])