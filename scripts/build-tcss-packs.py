# Đọc danh sách quà Tuyển chọn siêu sao (danh-sach-qua.md người dùng gửi 2026-12-18) → scripts/data/tcss-packs.json (định nghĩa gói, cho
# scripts/tcss-packs.mts) + src/tcss-prizes.ts (quà 6 bậc trên sân khấu, quà tích lũy, mốc vòng 1.800, Shop, hộp quà — dùng cho giao diện / máy chủ sau này).
#   python -I scripts/build-tcss-packs.py <file danh-sach-qua.md>
# Người dùng 2026-12-18: "mỗi gói cầu thủ nâng lên thêm 2 mức thẻ" → MỌI gói cầu thủ (kể cả gói All và gói không ghi cấp = +1) cấp +2, tối đa +13.
# Mã gói: quà bậc tc-b<bậc>-<n>, hộp quà tc-gift-<n>, quà mốc tcm-<điểm>-<lựa chọn>, Shop tcm-s<n>. Phiếu giảm thuế = gói phieu-thue-<n> có sẵn.
# BỎ QUA (game chưa có): Gói HLV khéo léo, Thẻ Cơ Hội, Thẻ Khí Vận, TC ×10.000, Huy Hiệu Tuyển Chọn Siêu Sao; mùa RMA (game chưa có mùa Real Madrid).
import json, re, sys, os
sys.stdout.reconfigure(encoding='utf-8')
SEASON = {'DR': 'dr', '26UP': 'up26', 'UC': 'uc', 'SPT': 'spt', 'PTG': 'ptg', 'BDO': 'bdo', 'BLD': 'bld', 'GRU': 'gru', 'CU': 'cu', '24EP': 'ep24',
          'NO.7': 'origin', 'LE': 'le', 'WB': 'wb', 'DCB': 'dcb', 'FA': 'fa', 'RTN': 'rtn', 'UT': 'ut', 'MDL': 'mdl', 'DC': 'dc', 'HG': 'hg', 'SPL': 'spl',
          'LN': 'ln', 'LOL': 'lol', '23HW': 'hw23', 'HW': 'hw23', 'FCA': 'amb', 'CC': 'cc', 'BOE21': 'boe21', 'JNM': 'jnm', 'JVA': 'juventus',
          'BTB': 'btb', 'CAP': 'cap', 'EBS': 'ebs', 'CH': 'ch', 'ICON THE MOMENT': 'eternal'}
# Bậc trúng trên sân khấu → bệ màu (src/TcssPage.tsx TCSS_PEDESTALS): Bậc 3 = 20 điểm vàng … Bậc 8 = 1 điểm hồng.
TIER_PED = {3: 'yellow', 4: 'green', 5: 'blue', 6: 'orange', 7: 'cyan', 8: 'pink'}
LEVEL_BUMP, MAX_LEVEL = 2, 13
skipped, capped, missing = [], [], []

def amount(s):
    s = s.strip()
    if (m := re.match(r'^([\d.,]+)\s*([KM]?)$', s)):
        n = float(m.group(1).replace('.', '').replace(',', '.')) if m.group(2) else int(m.group(1).replace('.', '').replace(',', ''))
        return int(n * {'K': 1_000, 'M': 1_000_000}.get(m.group(2), 1))
    raise SystemExit(f'so khong doc duoc: {s!r}')

def parse_pack(text):
    t = re.sub(r'^Gói\s+', '', text.strip())
    m = re.match(r'^(.*?)\s*(?:\((\+?\d+)(?:~\+?(\d+))?\))?$', t)
    body, a, b = m.group(1).strip(), m.group(2), m.group(3)
    lv = [1, 1] if a is None else [int(a.lstrip('+')), int((b or a).lstrip('+'))]
    d = {}
    if (mm := re.match(r'^(.*?)\s+chỉ định\s+(\d+)$', body)): names, d['choose'] = mm.group(1), int(mm.group(2))
    elif (mm := re.match(r'^(.*?)\s+Top Price\s+(\d+)$', body)): names, d['top'] = mm.group(1), int(mm.group(2))
    elif (mm := re.match(r'^(.*?)\s+(\d+)\+$', body)): names, d['min'] = mm.group(1), int(mm.group(2))
    elif (mm := re.match(r'^(.*?)\s+All$', body)): names = mm.group(1)
    else: names = body
    new = [min(MAX_LEVEL, x + LEVEL_BUMP) for x in lv]
    if new != [x + LEVEL_BUMP for x in lv]: capped.append(f'{text} -> +{new[0]}~+{new[1]}')
    seasons = []
    for n in names.split(','):
        key = n.strip().upper()
        if key not in SEASON: missing.append(text); return None
        if SEASON[key] not in seasons: seasons.append(SEASON[key])
    df = {'seasons': seasons, 'lv': new, **d}
    return {'def': df, 'key': json.dumps(df, sort_keys=True), 'excel': text}

def parse_item(text):
    t = re.sub(r'\s*\((?:\d+|\d+FC)\)$', '', text.strip())  # bỏ mã quà Garena ở cuối
    if (m := re.match(r'^([\d.,]+[KM]?) FC$', t)): return {'fc': amount(m.group(1))}
    if (m := re.match(r'^([\d.,]+[KM]?) BP$', t)): return {'bp': amount(m.group(1))}
    if (m := re.match(r'^Phiếu giảm thuế (\d+)%$', t)): return {'pack': f'phieu-thue-{m.group(1)}'}
    if t.startswith('Giải đặc biệt'): return None
    # Vật phẩm của sự kiện (người dùng 2026-12-18 gửi hướng dẫn → "điều chỉnh cơ chế"): Thẻ cơ hội, Thẻ khí vận, Huy Hiệu Tuyển Chọn Siêu Sao.
    if t.startswith('Thẻ Cơ Hội'): return {'item': 'chance'}
    if t.startswith('Thẻ Khí Vận'): return {'item': 'luck'}
    if t.startswith('Huy Hiệu Tuyển Chọn'): return {'item': 'badge'}
    if t.startswith('TC ×') or 'HLV' in t: skipped.append(t); return None
    return parse_pack(t)

def bundle(parts): return [x for x in (parse_item(p) for p in parts) if x]

# Người dùng 2026-12-22: mọi BP chia 32 (giá cầu thủ hạ ~32 lần; máy chủ 202612220002_fco_bp_div32.sql) — chia ở bước ghi file (BP_DIV).
BP_DIV = 32
TIER_BP_MULT = 36  # BP ở quà 6 bậc (spin_settings) gấp 36 bảng gốc — người dùng 2026-12-18 (×3, rồi "nâng lên 6 lần" mức đó), 2026-12-19 "gấp 2 lần" nữa
lines = open(sys.argv[1], encoding='utf-8').read().splitlines()
sec = ''; tiers = []; ms = []; shop = []; gifts = []
for ln in lines:
    if ln.startswith('#'): sec = ln; continue
    if 'Hộp quà' in sec and ln.strip() and not ln.startswith('|'):
        gifts = bundle([p for p in ln.split(' · ')]); continue
    if not ln.startswith('|') or ln.startswith('|---') or ln.startswith('| Bậc |') or ln.startswith('| Mốc |') or ln.startswith('| Mở khóa'): continue
    cells = [c.strip() for c in ln.strip().strip('|').split('|')]
    if 'spin_settings' in sec:
        if not (m := re.match(r'^Bậc (\d+)$', cells[0])): continue  # giải đặc biệt / giải phụ: quỹ FC, không phải gói
        # Người dùng 2026-12-18: "Nâng các gói bp ở Danh sách quà (spin_settings) lên gấp 3 lần" → BP của 6 bậc ×3 (TIER_BP_MULT).
        items = [{'bp': x['bp'] * TIER_BP_MULT} if 'bp' in x else x for x in bundle(cells[2].split(' · '))]
        tiers.append({'tier': int(m.group(1)), 'points': int(cells[1].lstrip('+')), 'items': items})
    elif 'Quà mở khóa' in sec:
        unlock = amount(re.match(r'^([\d.]+)', cells[0]).group(1))
        text = re.sub(r'\s*\(\d+\)$', '', cells[1])
        shop.append({'unlock': unlock, 'items': bundle(text.split(' + '))})
    elif 'spin_accumulations' in sec:
        mark, text = cells[0], cells[1]
        pts = int(re.match(r'^(\d+)', mark).group(1))
        once = '1 lần' in mark or 'giới hạn 1 lần' in text
        text = re.sub(r'\s*—\s*giới hạn 1 lần$', '', text)
        if '—' in text:
            head, tail = [x.strip() for x in text.split('—', 1)]
            extra = re.sub(r'^(mỗi quà )?kèm\s+', '', tail).split(' + ')
            options = [bundle([re.sub(r'\s*\(\d+\)$', '', o)] + extra) for o in head.split(' · ')]
        else:
            options = [bundle(re.sub(r'\s*\(\d+\)$', '', text).split(' + '))]
        ms.append({'points': pts, 'once': once, 'options': options})

# Đặt mã gói: cùng định nghĩa trong cùng nhóm (quà bậc + hộp quà / quà mốc + Shop) dùng chung một gói.
packs = {}; order = []
def assign(item, group, wanted):
    if 'def' not in item: return item
    key = (group, item['key'])
    if key not in packs:
        packs[key] = wanted; order.append({'id': wanted, **item['def'], 'excel': item['excel'], 'kind': 'prize' if group == 'tc' else 'milestone'})
    return {'pack': packs[key]}
for t in tiers:
    k = 0
    for i, it in enumerate(t['items']):
        if 'def' in it: k += 1; t['items'][i] = assign(it, 'tc', f'tc-b{t["tier"]}-{k}')
k = 0
for i, it in enumerate(gifts):
    if 'def' in it: k += 1; gifts[i] = assign(it, 'tc', f'tc-gift-{k}')
# Người dùng 2026-12-19: "Nâng tất cả các gói ở mốc 1350 lên +13" rồi "Tất cả các gói mốc từ 80 điểm luôn" → gói cầu thủ ở mốc ≥ MS_MAX_FROM = +13 (Shop giữ cấp cũ).
MS_MAX_FROM = 80
for m in ms:
    for o, opt in enumerate(m['options']):
        for i, it in enumerate(opt): opt[i] = assign(it, 'tcm', f'tcm-{m["points"]}-{o + 1}' if len(m['options']) > 1 else f'tcm-{m["points"]}')
for s, it in enumerate(shop):
    it['items'] = [assign(r, 'tcm', f'tcm-s{s + 1}') for r in it['items']]

use = {}
for m in ms:
    for opt in m['options']:
        for it in opt:
            if 'pack' in it: use.setdefault(it['pack'], set()).add('hi' if m['points'] >= MS_MAX_FROM else 'lo')
for it in shop:
    for r in it['items']:
        if 'pack' in r: use.setdefault(r['pack'], set()).add('shop')
mine = {d['id'] for d in order}; shared = sorted(i for i, u in use.items() if i in mine and 'hi' in u and len(u) > 1)
if shared: raise SystemExit(f'goi dung chung moc >= {MS_MAX_FROM} va moc thap / Shop: {[(i, sorted(use[i])) for i in shared]}')
for d in order:
    if use.get(d['id']) == {'hi'}: d['lv'] = [MAX_LEVEL, MAX_LEVEL]
# Người dùng 2026-12-19: "Các gói UC +13 ở mốc 200 điểm và 950 giảm xuống +12"; "Thay gói DR +13 ở mốc 850 thành gói DR +11".
MS_LEVEL = {'tcm-200-2': ('uc', 12), 'tcm-950-3': ('uc', 12), 'tcm-850-3': ('dr', 11)}
for d in order:
    if d['id'] in MS_LEVEL:
        assert d['seasons'] == [MS_LEVEL[d['id']][0]], d
        d['lv'] = [MS_LEVEL[d['id']][1]] * 2
os.makedirs('scripts/data', exist_ok=True)
json.dump(order, open('scripts/data/tcss-packs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
ROUND = 1800
def div_bp(v):
    if isinstance(v, list): return [div_bp(x) for x in v]
    if isinstance(v, dict): return {k: (max(1, round(x / BP_DIV)) if k == 'bp' else div_bp(x)) for k, x in v.items()}
    return v
tiers = [{**t, 'items': div_bp(t['items'])} for t in tiers]; ms = div_bp(ms); shop = div_bp(shop); gifts = div_bp(gifts)
J = lambda v: json.dumps(v, ensure_ascii=False).replace('"pack"', 'pack').replace('"bp"', 'bp').replace('"fc"', 'fc').replace('"item"', 'item')
round_ms = next(m for m in ms if m['points'] == ROUND)
out = ['// SINH TỰ ĐỘNG bởi scripts/build-tcss-packs.py từ danh-sach-qua.md (người dùng 2026-12-18) — đừng sửa tay, chạy lại script.',
       '// Gói cầu thủ đã +2 cấp ("mỗi gói cầu thủ nâng lên thêm 2 mức thẻ"); pack = mã gói trong src/packs.json (scripts/tcss-packs.mts).',
       '// Bỏ qua vì game chưa có: ' + ', '.join(sorted(set(skipped))) + (('; mùa chưa có: ' + ', '.join(sorted(set(missing)))) if missing else '') + '.',
       '// item: vật phẩm sự kiện — chance = Thẻ cơ hội, luck = Thẻ khí vận, badge = Huy Hiệu Tuyển Chọn Siêu Sao.',
       "export type TcssItem = 'chance' | 'luck' | 'badge';",
       'export type TcssReward = { pack: string } | { bp: number } | { fc: number } | { item: TcssItem };',
       'export type TcssTier = { tier: number; points: number; ped: string; rewards: TcssReward[] };',
       'export type TcssMilestone = { points: number; once?: boolean; options: TcssReward[][] };',
       'export type TcssShopItem = { unlock: number; rewards: TcssReward[] };',
       f'export const TCSS_ROUND = {ROUND};',
       '// Quà 6 bậc trên sân khấu (6 ô quanh mỗi bệ); giải đặc biệt (+100, bệ đỏ) / giải phụ (+50) là quỹ FC.',
       '// BP của 6 bậc đã ×36 so với danh-sach-qua.md (người dùng 2026-12-18, TIER_BP_MULT trong script); mọi BP chia 32 (2026-12-22, BP_DIV).',
       'export const TCSS_TIERS: TcssTier[] = [']
out += [f"  {{ tier: {t['tier']}, points: {t['points']}, ped: '{TIER_PED[t['tier']]}', rewards: {J(t['items'])} }}," for t in tiers]
out += ['];', '// Quà tích lũy: mốc 1–60 (hàng trên) rồi 80–1.650; mốc vòng 1.800 riêng (TCSS_ROUND_PRIZES).', 'export const TCSS_MILESTONES: TcssMilestone[] = [']
out += [f"  {{ points: {m['points']},{' once: true,' if m['once'] else ''} options: {J(m['options'])} }}," for m in ms if m['points'] != ROUND]
out += ['];', f"export const TCSS_ROUND_PRIZES: TcssReward[][] = {J(round_ms['options'])};", '// Shop quà tích lũy đặc biệt: mở khoá theo tổng điểm, đổi = trừ 1 lượt chọn quà của mốc 1.800.', 'export const TCSS_SHOP: TcssShopItem[] = [']
out += [f"  {{ unlock: {s['unlock']}, rewards: {J(s['items'])} }}," for s in shop]
out += ['];', '// Hộp quà (mở ở lượt 1 / 5 / 11).', f'export const TCSS_GIFTS: TcssReward[] = {J(gifts)};', '']
open('src/tcss-prizes.ts', 'w', encoding='utf-8', newline='\n').write('\n'.join(out))
print('goi moi', len(order), '| bac', [(t['tier'], len(t['items'])) for t in tiers], '| moc', [(m['points'], len(m['options'])) for m in ms], '| shop', [s['unlock'] for s in shop], '| hop qua', len(gifts))
print('bo qua:', sorted(set(skipped)), 'x', len(skipped))
print('mua chua co:', missing)
print('cham tran +13:', capped)
