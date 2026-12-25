# Đọc danh sách quà Thăng cấp đỉnh cao (danh-sach-qua.md người dùng gửi 2026-12-24) → scripts/data/tcdc-packs.json (định nghĩa gói, cho
# scripts/tcdc-packs.mts), scripts/data/tcdc-rewards.json (quà thật từng ô, cho scripts/tcdc-sql-data.mts) và src/tcdc-prizes.ts (tên + ảnh hiển thị).
#   PYTHONUTF8=1 python scripts/build-tcdc-packs.py <file danh-sach-qua.md>
# Luật đã chốt với người dùng 2026-12-24:
#   · Cấp thẻ trong gói GIỮ ĐÚNG danh sách, TRỪ gói mốc 1–1.200, gói ở 8 ô quanh bàn và gói Shop (thêm 2026-12-25): +2 mức so với danh sách, chặn ở +13 (người dùng 2026-12-24 "tăng
#     tất cả gói mốc lên 2 mức cộng", "tăng cho cả các gói ở danh sách quà phía trên"). Quà lên cấp, hộp quà không đổi, trừ hộp quà 1 dùng chung gói td-4-5. BP phát đúng số ghi trên ảnh (không chia 32); BP ở 8 ô quanh bàn và quà mốc gấp đôi danh sách.
#   · Bỏ qua vật phẩm game chưa có: TC, CP, ICON TM Coin, Gói HLV; phần còn lại của bộ quà vẫn phát.
#   · RMA → AMBASSADOR JUVENTUS (game chưa có mùa Real Madrid). Quà hằng ngày cấp 1–2 (chỉ có TC) → phiếu giảm thuế 20 % / 25 %.
# Claude tự chọn (báo người dùng): 25DP → 25TS; ICON 107+ → PRIME (mùa ICON thường, không phải INFINITE PRIME).
# Mã gói: quà bàn + hộp quà td-<cấp>-<ô> / td-gift-<n>; quà mốc tdm-<điểm>-<lựa chọn>; Shop tdm-s<n>; quà lên cấp tdm-lv<cấp>.
import json, re, sys
SEASON = {'DR': 'dr', '26UP': 'up26', 'UC': 'uc', 'SPT': 'spt', 'PTG': 'ptg', 'BDO': 'bdo', 'BLD': 'bld', 'GRU': 'gru', 'CU': 'cu', '24EP': 'ep24',
          'NO.7': 'origin', 'LE': 'le', 'WB': 'wb', 'DCB': 'dcb', 'FA': 'fa', 'RTN': 'rtn', 'UT': 'ut', 'MDL': 'mdl', 'DC': 'dc', 'HG': 'hg', 'SPL': 'spl',
          'LN': 'ln', 'LOL': 'lol', '23HW': 'hw23', 'HW': 'hw23', 'FCA': 'amb', 'CC': 'cc', 'JNM': 'jnm', 'RMA': 'juventus', 'CH': 'ch',
          'ICON THE MOMENT': 'eternal', 'ICON': 'prm', '25HR': 'hr25', '24HR': 'hr24', '25DP': 'ts25'}
RENAME = {'RMA': 'JVA', '25DP': '25TS', 'ICON': 'PRIME'}  # tên hiển thị khi thay mùa
skipped = []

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
    seasons, name = [], text.strip()
    for n in names.split(','):
        key = n.strip().upper()
        if key not in SEASON: raise SystemExit(f'mua la: {n!r} trong {text!r}')
        if key in RENAME: name = re.sub(rf'\b{re.escape(n.strip())}\b', RENAME[key], name)
        if SEASON[key] not in seasons: seasons.append(SEASON[key])
    return {'def': {'seasons': seasons, 'lv': lv, **d}, 'name': name}

def parse_item(text):
    t = re.sub(r'\s*x\s*1$', '', text.strip())
    if (m := re.match(r'^([\d,]+) (FC|BP)$', t)): return {m.group(2).lower(): int(m.group(1).replace(',', '')), 'name': t}
    if (m := re.match(r'^Phiếu giảm giá thuế các mùa (\d+)%$', t)): return {'pack': f'phieu-thue-{m.group(1)}', 'name': t}
    if t == 'Thẻ Cơ Hội': return {'item': 'chance', 'name': t}
    if t == 'Thẻ Khí Vận': return {'item': 'luck', 'name': t}
    if t.startswith('Huy Hiệu'): return {'item': 'badge', 'name': t}
    if re.match(r'^(TC x \d+|[\d]+ CP|ICON TM Coin.*|Gói HLV.*)$', t): skipped.append(t); return None
    return parse_pack(t)

packs, order = {}, []
def assign(it, group, wanted):
    if 'def' not in it: return it
    key = (group, json.dumps(it['def'], sort_keys=True))
    if key not in packs: packs[key] = wanted; order.append({'id': wanted, **it['def'], 'excel': it['name'], 'kind': 'prize' if group == 'td' else 'milestone'})
    return {'pack': packs[key], 'name': it['name']}
def bundle(text, group, wanted):
    items = [assign(x, group, wanted) for x in (parse_item(p) for p in text.split(' & ')) if x]
    if not items: return None
    return {'name': ' & '.join(x['name'] for x in items), 'rewards': [{k: v for k, v in x.items() if k != 'name'} for x in items]}

rows, sec = {}, ''
for ln in open(sys.argv[1], encoding='utf-8').read().splitlines():
    if ln.startswith('#'): sec = ln.lstrip('# ').strip(); continue
    if ln.startswith('|') and not ln.startswith('|---'): rows.setdefault(sec, []).append([c.strip() for c in ln.strip('|').split('|')])
def table(prefix): return next(v[1:] for k, v in rows.items() if k.startswith(prefix))
img = lambda c: c.removesuffix('.png')
levels = [int(r[1].replace('.', '')) for r in table('Điểm cần')]
ring = [[{'points': int(r[1]), **bundle(r[2], 'td', f'td-{lv}-{r[0]}'), 'img': img(r[3])} for r in table(f'Cấp {lv}')] for lv in range(1, 9)]
stage = [{'level': int(r[0]), **bundle(r[1], 'tdm', f'tdm-lv{r[0]}'), 'img': img(r[2])} for r in table('Quà khi lên cấp')]
daily = []
for r in table('Quà hằng ngày'):
    b = bundle(r[1], 'tdm', '') or {'name': f'Phiếu giảm giá thuế các mùa {(v := {"1": 20, "2": 25}[r[0]])}%', 'rewards': [{'pack': f'phieu-thue-{v}'}]}
    daily.append({**b, 'img': img(r[2]) if 'TC' not in r[1] else f"thue-{b['rewards'][0]['pack'][-2:]}"})
ms, shop = [], []
for r in table('Quà tích lũy'):
    pts = int(re.match(r'\d+', r[0]).group())
    if pts == 1300:
        shop.append({'rounds': int(r[1] or 1), **bundle(r[3], 'tdm', f'tdm-s{len(shop) + 1}'), 'img': img(r[4])}); continue
    if not ms or ms[-1]['points'] != pts: ms.append({'points': pts, 'options': []})
    ms[-1]['options'].append({**bundle(r[3], 'tdm', f'tdm-{pts}-{len(ms[-1]["options"]) + 1}' if pts >= 100 else f'tdm-{pts}'), 'img': img(r[4])})
gifts = [{**bundle(r[0], 'td', f'td-gift-{i + 1}'), 'img': img(r[1])} for i, r in enumerate(table('Hộp quà'))]
assert [len(x) for x in ring] == [8] * 8 and len(stage) == 7 and len(daily) == 8 and len(shop) == 16 and len(gifts) == 10 and len(ms) == 24, (len(ms), len(shop))
# Ảnh gói mốc + gói quanh bàn ghép lại: in huy hiệu cấp mới, thay mùa game không có (scripts/make-tcdc-swaps.py) → file -v3.
SWAP = {'664272': '664272-jva', '664306': '664306-ts25', '664277': '664277-prm'}
MS_UP, MS_CAP = 2, 13
up = lambda v: min(MS_CAP, v + MS_UP)
def up_name(t):
    def f(m):
        a, b = up(int(m[1])), up(int(m[2] or m[1])); return f'(+{b})' if a == b else f'({a}~{b})'
    if re.search(r'\(\+?\d', t): return re.sub(r'\(\+?(\d+)(?:~\+?(\d+))?\)', f, t)
    head, amp, rest = t.partition(' & '); return f'{head} (+{1 + MS_UP}){amp}{rest}'   # gói không ghi cấp = +1; gói luôn đứng đầu bộ quà
packs_of = lambda gs: {r['pack'] for g in gs for r in g['rewards'] if r.get('pack', '').startswith('td')}
raised = [*(o for m in ms for o in m['options']), *(g for lv in ring for g in lv if packs_of([g])), *(s for s in shop if packs_of([s]))]
own = packs_of(raised); raised += [g for g in gifts if packs_of([g]) & own]
other = packs_of([*stage, *daily])
assert not own & other, own & other  # gói mốc dùng chung với chỗ khác thì chỗ đó cũng bị nâng
for d in order:
    if d['id'] in own: d['lv'], d['excel'] = [up(v) for v in d['lv']], up_name(d['excel'])
for o in raised: o['img'], o['name'] = SWAP.get(o['img'], o['img']) + '-v3', up_name(o['name'])

# BP ở 8 ô quanh bàn × 2 (người dùng 2026-12-24 "tăng gấp đôi số bp ở danh sách quà"). Ảnh gói BP: mã 500302642 + số triệu, số chưa có thì scripts/make-tcdc-bp.py vẽ.
RING_BP = 2
for lv in ring:
    for g in lv:
        r = g['rewards'][0]
        if 'bp' in r: r['bp'] *= RING_BP; g['name'], g['img'] = f"{r['bp']:,} BP", str(500302642 + r['bp'] // 10**6)
# BP ở quà mốc 10–1.200 cũng × 2 (người dùng 2026-12-24 "tăng gấp đôi cả bp ở quà mốc tích lũy") → ảnh in lại số BP, file -v4.
MS_BP = 2
for m in ms:
    for o in m['options']:
        for r in o['rewards']:
            if 'bp' in r: r['bp'] *= MS_BP; o['name'] = re.sub(r'[\d,]+ BP', f"{r['bp']:,} BP", o['name']); o['img'] = o['img'].replace('-v3', '-v4')

json.dump(order, open('scripts/data/tcdc-packs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
strip = lambda v, *keep: {k: v[k] for k in ('points', 'level', 'rounds', 'rewards') if k in v}
json.dump({'round': 1300, 'levels': levels, 'ring': [[strip(x) for x in lv] for lv in ring], 'stage': [strip(x) for x in stage], 'daily': [x['rewards'] for x in daily],
           'milestones': [{'points': m['points'], 'once': m['points'] == 1, 'options': [o['rewards'] for o in m['options']]} for m in ms],
           'shop': [strip(x) for x in shop], 'gifts': [x['rewards'][0] for x in gifts]}, open('scripts/data/tcdc-rewards.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
J = lambda v: '{ ' + ', '.join(f'{k}: {json.dumps(x, ensure_ascii=False)}' for k, x in v.items() if k != 'rewards') + ' }'
out = ['// SINH TỰ ĐỘNG bởi scripts/build-tcdc-packs.py từ danh-sach-qua.md (người dùng 2026-12-24) — đừng sửa tay, chạy lại script.',
       '// Tên + ảnh quà để hiển thị; quà thật (mã gói, BP, FC) nằm trên máy chủ (fco_tcdc_data, scripts/tcdc-sql-data.mts), cùng thứ tự ô / lựa chọn.',
       'export type TcdcGift = { name: string; img: string };', 'export type TcdcSlot = TcdcGift & { points: number };',
       '// Tổng điểm cần để đạt cấp 1…8.', f'export const TCDC_LEVELS = {json.dumps(levels)} as const;',
       '// 8 ô quanh bàn theo từng cấp, đúng thứ tự ô 1…8 (ô 1 = bệ trái 20 điểm, đi theo chiều kim đồng hồ).', 'export const TCDC_RING: TcdcSlot[][] = [']
out += ['  [' + ', '.join(J(x) for x in lv) + '],' for lv in ring]
out += ['];', '// Quà khi lần đầu lên cấp 2…8 (máy chủ tự trao).', 'export const TCDC_STAGE: (TcdcGift & { level: number })[] = ['] + [f'  {J(x)},' for x in stage]
out += ['];', '// Quà hằng ngày theo cấp cao nhất đạt trong ngày (cấp 1…8).', 'export const TCDC_DAILY: TcdcGift[] = ['] + [f'  {J(x)},' for x in daily]
out += ['];', '// Quà tích lũy theo mốc điểm; mốc ≥ 100 chọn 1 trong 3. Mốc 1 chỉ nhận 1 lần, với lượt chơi trả phí.', 'export const TCDC_MILESTONES: { points: number; options: TcdcGift[] }[] = [']
out += [f"  {{ points: {m['points']}, options: [{', '.join(J(o) for o in m['options'])}] }}," for m in ms]
out += ['];', '// Mỗi vòng 1.300 điểm được chọn 1 quà trong Shop; rounds = số vòng cần hoàn thành cho mỗi lần chọn quà đó.', 'export const TCDC_ROUND = 1300;', 'export const TCDC_SHOP: (TcdcGift & { rounds: number })[] = [']
out += [f'  {J(x)},' for x in shop]
out += ['];', '// 10 quà của Vòng quay đặc biệt.', 'export const TCDC_GIFTS: TcdcGift[] = ['] + [f'  {J(x)},' for x in gifts] + ['];', '']
open('src/tcdc-prizes.ts', 'w', encoding='utf-8', newline='\n').write('\n'.join(out))
print('goi', len(order), '| bo qua', len(skipped), sorted({re.sub(r"\d+", "N", s) for s in skipped}))
