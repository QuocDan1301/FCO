# Đọc danh sách quà Bi Lắc mới (file .md người dùng gửi 2026-12-11) → scripts/data/bilac-v2-packs.json (định nghĩa gói, dùng cho
# scripts/bilac-v2-packs.mts) + scripts/data/bilac-v2-rewards.json (quà từng hàng / mốc / ô shop, dùng cho migration 202612110004).
#   python -I scripts/build-bilac-v2.py <file danh-sach-qua.md>
# Gói mới: hàng bóng bl-n-*, quà mốc blm-n-*, Shop quà tích lũy đặc biệt blm-s-* (cùng luật gói mốc). "Gói ICON The Moment" = gói eternal có sẵn;
# phiếu giảm thuế = gói phieu-thue-<n>. BỎ QUA (game chưa có): "TC ×10.000", "Gói HLV khéo léo (+5~+10)".
# Người dùng 2026-12-11: "Tăng mức thẻ ở các gói lên 2 mức thẻ, trừ gói All" → gói có OVR tối thiểu / Top Price / chỉ định: cấp +2 (tối đa +13).
import json, re, sys, os
sys.stdout.reconfigure(encoding='utf-8')
SEASON = {'DR': 'dr', '26UP': 'up26', 'UC': 'uc', 'SPT': 'spt', 'PTG': 'ptg', 'BDO': 'bdo', 'BLD': 'bld', 'GRU': 'gru', 'CU': 'cu', '24EP': 'ep24',
          'NO.7': 'origin', 'LE': 'le', 'WB': 'wb', 'DCB': 'dcb', 'FA': 'fa', 'RTN': 'rtn', 'UT': 'ut', 'MDL': 'mdl', 'DC': 'dc', 'HG': 'hg', 'SPL': 'spl',
          'LN': 'ln', 'LOL': 'lol', '23HW': 'hw23', 'HW': 'hw23', 'FCA': 'amb', 'CC': 'cc', 'BOE21': 'boe21', 'JNM': 'jnm', 'JVA': 'juventus', '25HR': 'hr25',
          'ICON THE MOMENT': 'eternal'}
ROWS = {'3 × Special Prize': 'special3', '3 × FC': 'fc3', '3 × huy hiệu': 'club3', '3 × BP': 'bp3', '3 × thẻ cam': 'card3',
        '2 × Special Prize + 1 bất kỳ': 'special2', '2 × FC + 1 bất kỳ': 'fc2', '2 × huy hiệu + 1 bất kỳ': 'club2', '2 × BP + 1 bất kỳ': 'bp2',
        '2 × thẻ cam + 1 bất kỳ': 'card2', '3 ô khác nhau': 'mixed'}
skipped = []; capped = []
LEVEL_BUMP, MAX_LEVEL = 2, 13
def num(s): return int(s.replace('.', '').replace(',', ''))
def parse_pack(text):
    t = text.strip()
    t = re.sub(r'^Gói\s+', '', t)
    m = re.match(r'^(.*?)\s*(?:\((\+?\d+)(?:~\+?(\d+))?\))?$', t)
    body, a, b = m.group(1).strip(), m.group(2), m.group(3)
    lv = [1, 1] if a is None else [int(a.lstrip('+')), int((b or a).lstrip('+'))]
    d = {}
    if (mm := re.match(r'^(.*?)\s+chỉ định\s+(\d+)$', body)): names, d['choose'] = mm.group(1), int(mm.group(2))
    elif (mm := re.match(r'^(.*?)\s+Top Price\s+(\d+)$', body)): names, d['top'] = mm.group(1), int(mm.group(2))
    elif (mm := re.match(r'^(.*?)\s+(\d+)\+$', body)): names, d['min'] = mm.group(1), int(mm.group(2))
    elif (mm := re.match(r'^(.*?)\s+All$', body)): names = mm.group(1)
    else: names = body
    orig_lv = lv  # khoá gộp gói theo cấp GỐC: tăng cấp không làm đổi / gộp mã gói (migration 0004 đã đưa)
    if d and LEVEL_BUMP:
        new = [min(MAX_LEVEL, x + LEVEL_BUMP) for x in lv]
        if new != [x + LEVEL_BUMP for x in lv]: capped.append(f'{text} -> +{new[0]}~+{new[1]}')
        lv = new
    seasons = []
    for n in names.split(','):
        key = n.strip().upper()
        if key not in SEASON: raise SystemExit(f'khong biet mua: {n!r} trong {text!r}')
        if SEASON[key] not in seasons: seasons.append(SEASON[key])
    return {'seasons': seasons, 'lv': lv, **d}, json.dumps({'seasons': seasons, 'lv': orig_lv, **d}, sort_keys=True)
def parse_item(text):
    t = text.strip()
    if (m := re.match(r'^([\d.]+) FC$', t)): return {'fc': num(m.group(1))}
    if (m := re.match(r'^([\d.]+) BP$', t)): return {'bp': num(m.group(1))}
    if t.startswith('Giải Đặc Biệt'): return {'jackpot': 'special'}
    if t.startswith('Giải Phụ'): return {'jackpot': 'mini'}
    if (m := re.match(r'^Phiếu giảm thuế (\d+)%$', t)): return {'pack': f'phieu-thue-{m.group(1)}', 'count': 1}
    if t == 'Gói ICON The Moment': return {'pack': 'eternal', 'count': 1}
    if t.startswith('TC ×') or 'HLV' in t: skipped.append(t); return None
    df, key = parse_pack(t)
    return {'def': df, 'key': key, 'excel': t}
def bundle(text): return [x for x in (parse_item(p) for p in text.split(' + ')) if x]
lines = open(sys.argv[1], encoding='utf-8').read().splitlines()
sec = None; rows = {}; ms = []; shop = []; cur_row = None
for ln in lines:
    if ln.startswith('## '): sec = ln; continue
    if not ln.startswith('|') or ln.startswith('|---') or ln.startswith('| Hàng') or ln.startswith('| Mốc') or ln.startswith('| Trùng'): continue
    cells = [c.strip() for c in ln.strip('|').split('|')]
    if 'hàng bóng' in sec:
        if cells[0]: cur_row = ROWS[cells[0]]; rows[cur_row] = []
        rows[cur_row].append(parse_item(cells[2]))
    elif 'Quà mốc' in sec:
        mark, text = cells[0], cells[1]
        if (m := re.match(r'^1250 \(vòng (\d+)\)$', mark)): shop.append({'unlock': int(m.group(1)) * 1250, 'rewards': bundle(text), 'excel': text})
        elif mark: ms.append({'mark': mark, 'options': [bundle(text)], 'excel': [text]})
        else: ms[-1]['options'].append(bundle(text)); ms[-1]['excel'].append(text)
# Đặt mã gói: cùng định nghĩa trong cùng nhóm (hàng / mốc+shop) dùng chung một gói.
packs = {}; order = []
def assign(item, prefix, wanted):
    if 'def' not in item: return item
    key = (prefix, item['key'])
    if key not in packs:
        packs[key] = wanted; order.append({'id': wanted, **item['def'], 'excel': item['excel'], 'kind': 'prize' if prefix == 'bl' else 'milestone'})
    return {'pack': packs[key], 'count': 1}
for rid, items in rows.items():
    k = 0
    for i, it in enumerate(items):
        if 'def' in it: k += 1; items[i] = assign(it, 'bl', f'bl-n-{rid}-{k}')
for m in ms:
    pts = '1' if m['mark'].startswith('1 lượt') else m['mark']
    m['points'] = int(pts)
    for o, opt in enumerate(m['options']):
        for i, it in enumerate(opt): opt[i] = assign(it, 'blm', f'blm-n-{pts}-{o + 1}')
for s, it in enumerate(shop):
    it['rewards'] = [assign(r, 'blm', f'blm-s-{s + 1}') for r in it['rewards']]
os.makedirs('scripts/data', exist_ok=True)
json.dump(order, open('scripts/data/bilac-v2-packs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump({'rows': rows, 'milestones': [{'points': m['points'], 'options': m['options']} for m in ms], 'shop': [{'unlock': s['unlock'], 'rewards': s['rewards']} for s in shop]},
          open('scripts/data/bilac-v2-rewards.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('goi moi', len(order), '| hang', {k: len(v) for k, v in rows.items()}, '| moc', [(m['points'], len(m['options'])) for m in ms], '| shop', [s['unlock'] for s in shop])
print('bo qua:', sorted(set(skipped)), 'x', len(skipped))
print('cham tran +13:', capped)