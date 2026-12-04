import json, re, sys, io, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
import openpyxl
packs = json.load(open('src/packs.json', encoding='utf-8'))['packs']
ws = openpyxl.load_workbook(os.path.join(os.path.dirname(os.getcwd()), 'quaracdcss.xlsx'), data_only=True).active
rows = [list(r) for r in ws.iter_rows(values_only=True)]
assert [int(v) for v in rows[0][1:]] == [1, 2, 3, 5, 10, 20], rows[0]
DISC = {'xu xanh': 'cyan', 'xu đỏ': 'red', 'xu vàng': 'yellow', 'xu tím': 'violet', 'xu cam': 'orange', 'xu hồng': 'pink', 'xu xanh lá': 'green', 'xu xanh tím': 'blue'}
# Người dùng (2026-12-04): "tăng tất cả các gói ở quà rác và mốc quà lên 2 mức thẻ, gấp đôi số bp". Excel GIỮ SỐ GỐC — cộng cấp / nhân BP ở đây (FC giữ nguyên);
# gói dcss-* đã cộng cấp do scripts/dcss-prize-packs.mts tạo (cùng LEVEL_BONUS). Nếu sau này sửa thẳng Excel thành số mới thì đặt LEVEL_BONUS = 0, BP_MULT = 1 ở cả hai script.
# Người dùng (2026-12-04, sau đó): "tăng lên khoảng 300 tỷ BP 1 vòng" → BP quà ô thêm × 4,5 (tổng × 9 so với Excel; 1 vòng ~1.000 lượt ≈ 293 tỷ BP quà ô + ~2 tỷ quà mốc).
# Trọng số trúng KHÔNG đổi (scripts/dcss-odds.py chia lại BP_BOOST khi tính) — máy chủ: 202612040008_fco_dcss_bp_x45.sql.
LEVEL_BONUS, BP_MULT, MAX_LEVEL = 2, 9, 13
up = lambda lv: min(MAX_LEVEL, lv + LEVEL_BONUS)
def boosted(v):
    """Tên gói trong Excel → tên sau khi cộng cấp: '(+8)' → '(+10)', '(5~6)' → '(+7~+8)', không ghi cấp (+1) → '(+3)'."""
    m = re.search(r'\s*\(\+?(\d+)(?:\s*~\s*\+?(\d+))?\)\s*$', v)
    a, b = (int(m.group(1)), int(m.group(2) or m.group(1))) if m else (1, 1)
    a, b = up(a), up(b)
    return (v[:m.start()] if m else v) + ('' if b == 1 else f' (+{a})' if a == b else f' (+{a}~+{b})')
def norm(s): return re.sub(r'[^a-z0-9~]', '', str(s).lower().replace('gói', ''))
# 'Gói ICON The Moment' (không ghi cấp) = gói riêng dcss-icontm-all (ICON TM All, +1 gốc).
SPECIAL = {norm('Gói ICON The Moment'): 'dcss-icontm-all'}
def pack_id(v):
    if norm(v) in SPECIAL: return SPECIAL[norm(v)]
    n = norm(boosted(v))
    for pool in ([p for p in packs if p['id'].startswith('dcss-')], [p for p in packs if p.get('eventOnly')]):
        m = [p['id'] for p in pool if norm(p['name']) == n]
        if len(m) == 1: return m[0]
        assert not m, (v, m)
    raise SystemExit('khong co goi: ' + v)
out = {}
for r in rows[1:]:
    disc = DISC[str(r[0]).strip()]
    cells = []
    for v in r[1:7]:
        v = str(v).strip()
        m = re.fullmatch(r'([\d,\.]+) ?(BP|FC)', v)
        cells.append({m.group(2).lower(): int(re.sub(r'\D', '', m.group(1))) * (BP_MULT if m.group(2) == 'BP' else 1)} if m else {'pack': pack_id(v)})
    out[disc] = cells
assert list(out) == ['cyan', 'red', 'yellow', 'violet', 'orange', 'pink', 'green', 'blue']
used = sorted({c['pack'] for cs in out.values() for c in cs if 'pack' in c})
print(len(used), 'goi:', used)
ts = '''// Sinh bởi scripts/build-dcss-prizes.py từ Tài liệu/quaracdcss.xlsx — quà trên bảng MATCH LIVE của Đường chuyền siêu sao: 8 xu × 6 mức điểm.
// Mỗi dòng theo cột B..G của Excel = DCSS_PRIZE_POINTS (1, 2, 3, 5, 10, 20 điểm); bảng trong game vẽ ngược lại (20 → 1 từ trái sang).
// So với Excel: mọi gói +2 cấp thẻ (trần +13), BP × 9 (× 2 rồi × 4,5 — người dùng 2026-12-04 muốn ~300 tỷ BP / vòng), FC giữ nguyên (LEVEL_BONUS / BP_MULT trong script).
// Quà thật khi trúng do máy chủ quyết định (bảng fco_dcss_discs: 202612040002_fco_dcss.sql, BP mới ở 202612040008_fco_dcss_bp_x45.sql) — đổi quà thì chạy lại script và làm migration mới.
export type DcssPrize = { bp: number } | { fc: number } | { pack: string };
export type DcssDiscId = %s;
export const DCSS_PRIZE_POINTS = [1, 2, 3, 5, 10, 20] as const;
export const DCSS_PRIZES: Record<DcssDiscId, DcssPrize[]> = {
%s
};
''' % (' | '.join("'%s'" % d for d in out), '\n'.join('  %s: [%s],' % (d, ', '.join('{ %s: %s }' % (k, json.dumps(v)) for c in cs for k, v in c.items())) for d, cs in out.items()))
ts = ts.replace('"', "'")
open('src/dcss-prizes.ts', 'w', encoding='utf-8', newline='\n').write(ts)
print(ts)