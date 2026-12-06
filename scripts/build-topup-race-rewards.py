"""Doc bang qua Top Dac Huan theo chang tu file Excel cua nguoi dung -> scripts/data/topup-race-rewards.json.

    python -I scripts/build-topup-race-rewards.py <duong dan .xlsx>

File Excel (vd. dachuanT12_2026.xlsx, nam ngoai repo): hang 1 = ten 3 chang (cot B, C, D), cot A = "Top n",
moi o = cac goi cach nhau dau phay, dang "Goi <MUA> chi dinh <N> (+<cap>)".
Ket qua: {"source", "stages": [[[{"season", "code", "choose", "level"}, ...] x so hang] x 3]}.
Sau do chay: npx tsx scripts/topup-race-packs.mts --write   (tao goi tdhm-* + migration qua).
"""
import io, json, os, re, sys
import openpyxl

# Ten mua trong Excel -> (ma mua trong game, ma ngan trong id goi)
SEASONS = {'DR': ('dr', 'dr'), 'WS': ('ws', 'ws'), 'IP': ('prime', 'ip'), 'EL': ('el', 'el'), 'TSUBASA': ('tsubasa', 'tsu'),
           'PRIME': ('prm', 'prm'), 'MY': ('my', 'my')}
ITEM = re.compile(r'^Gói (\S+) chỉ định (\d+) \(\+(\d+)\)$')

ws = openpyxl.load_workbook(sys.argv[1]).worksheets[0]
rows = [[c.value for c in r] for r in ws.iter_rows()]
assert len(rows[0]) == 4 and all(isinstance(v, str) for v in rows[0][1:]), 'hang dau phai la ten 3 chang'
stages = [[], [], []]
for n, row in enumerate(rows[1:], 1):
    assert re.fullmatch(r'Top %d' % n, str(row[0]).strip()), 'cot A hang %d phai la Top %d' % (n + 1, n)
    for s in range(3):
        packs = []
        for part in str(row[s + 1]).split(','):
            m = ITEM.match(' '.join(part.split()))
            assert m, 'khong doc duoc o %s%d: %r' % ('BCD'[s], n + 1, part.encode('unicode_escape'))
            assert m.group(1) in SEASONS, 'mua la o %s%d: %s' % ('BCD'[s], n + 1, m.group(1))
            season, code = SEASONS[m.group(1)]
            packs.append({'season': season, 'code': code, 'choose': int(m.group(2)), 'level': int(m.group(3))})
        assert len(packs) == 3, 'o %s%d phai co 3 goi' % ('BCD'[s], n + 1)
        stages[s].append(packs)
out = {'source': os.path.basename(sys.argv[1]), 'stageNames': [str(v).strip() for v in rows[0][1:]], 'stages': stages}
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'topup-race-rewards.json')
io.open(path, 'w', encoding='utf-8', newline='\n').write(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
uniq = {(p['code'], p['choose'], p['level']) for st in stages for r in st for p in r}
print('ok: %d hang x 3 chang, %d goi khac nhau' % (len(stages[0]), len(uniq)))
