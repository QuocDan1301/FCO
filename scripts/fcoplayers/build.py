# Dựng src/player-real-stats.json + cập nhật chỉ số ẩn từng thẻ trong src/player-extra.json từ dữ liệu fcoplayers.com đã thu thập.
# Người dùng 2026-12-23: "bellingham là siêu sao mà, các thông tin chưa đúng với https://fcoplayers.com/squad-builder" → chọn "Lấy hết, áp dụng cả GLXH".
#   1) npx tsx scripts/fcoplayers/dump-game.mts <thư mục dữ liệu>/game.json      (danh sách thẻ trong game)
#   2) python -I -X utf8 scripts/fcoplayers/crawl.py <thư mục dữ liệu>           (mỗi thẻ một trang /players/…, chạy lại được)
#   3) python -I -X utf8 scripts/fcoplayers/build.py <thư mục dữ liệu> <gốc dự án>
# Chỉ đọc các trang fcoplayers cho phép robot (/players/…, sitemap); không gọi /api/ajax/ (robots.txt cấm).
import sys, os, json, glob, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fcop
D, ROOT = sys.argv[1], sys.argv[2]
game = json.load(open(os.path.join(D, 'game.json'), encoding='utf-8'))
by_id = {c['id']: c for c in game}
# Thứ tự 34 chỉ số của fcoplayers, tên theo game.
NAMES = ['Tốc độ', 'Tăng tốc', 'Dứt điểm', 'Lực sút', 'Sút xa', 'Chọn vị trí', 'Vô-lê', 'Penalty', 'Chuyền ngắn', 'Tầm nhìn', 'Tạt bóng', 'Chuyền dài',
         'Đá phạt', 'Sút xoáy', 'Rê bóng', 'Giữ bóng', 'Khéo léo', 'Thăng bằng', 'Phản ứng', 'Kèm người', 'Lấy bóng', 'Cắt bóng', 'Đánh đầu', 'Xoạc bóng',
         'Sức mạnh', 'Thể lực', 'Quyết đoán', 'Nhảy', 'Bình tĩnh', 'Đổ người', 'Bắt bóng', 'Phát bóng', 'Phản xạ', 'Chọn vị trí TM']
assert len(NAMES) == len(fcop.STATS) == 34
GK_FACE = ['TM Đổ người', 'TM Bắt bóng', 'TM Phát bóng', 'TM Phản xạ', 'Tốc độ', 'TM Chọn vị trí']   # thứ tự ô tóm tắt thủ môn của game
def profile(pos):
    if pos == 'GK': return 'gk'
    if pos in ('ST', 'CF', 'LS', 'RS'): return 'st'
    if pos in ('LW', 'RW', 'LF', 'RF', 'LM', 'RM'): return 'wing'
    if pos in ('CDM', 'LDM', 'RDM'): return 'dm'
    if pos in ('LB', 'RB', 'LWB', 'RWB'): return 'fb'
    if pos in ('CB', 'LCB', 'RCB', 'SW'): return 'cb'
    return 'mid'

real = {}; traits = {}; report = collections.Counter(); bad = []
for f in glob.glob(os.path.join(D, 'pages', '*.json')):
    r = json.load(open(f, encoding='utf-8')); c = by_id.get(r['id']); d = r.get('data')
    if not c: continue
    if not d: report['không có trang'] += 1; continue
    if d.get('error') or len(d.get('stats', [])) != 34 or len(d.get('face', [])) != 6 or not d.get('top'):
        report['trang lỗi'] += 1; bad.append((c['id'], c['name'], c['tier'], 'lỗi đọc')); continue
    d.setdefault('faceNames', fcop.FACE)
    gk = c['pos'] == 'GK'
    # d['pos'] = 11 số đầu của hàng "OVR ST L/RW … GK": [OVR chung, ST, L/RW, CF, CAM, L/RM, CM, CDM, L/RWB, L/RB, CB]. OVR tham chiếu = OVR chung
    # (vài trang thủ môn mùa mới ghi nhầm vị trí chính / nhãn 6 chỉ số chính kiểu cầu thủ thường, nên không dựa vào ô vị trí chính).
    ovr = d['pos'][0] if len(d.get('pos', [])) == 11 else d['top'][0][1]
    st = d['stats']
    tokens = lambda name: {t for t in fcop.norm(name.replace('.', '. ')) if len(t.strip('.')) > 1}
    same = fcop.norm(d['name']) == fcop.norm(c['name']) or fcop.lossy(d['name']) == fcop.lossy(c['name'])
    exact = ovr == c['ovr'] and (gk or d['top'][0][0] == c['pos']) and d.get('wage') == c['wage']
    gk_ok = gk == (sum(st[29:34]) / 5 > ovr - 20)
    # Tên viết khác (L. Thuram ↔ Lilian Thuram, Son Heung Min ↔ H. Son): chung ít nhất một phần tên và trùng OVR + vị trí + lương;
    # hoặc cùng họ + chữ cái đầu, cùng vị trí + lương, OVR lệch ít (game chỉnh OVR vài mùa, vd ICON TM +2).
    a, b = fcop.norm(d['name']), fcop.norm(c['name'])
    near = bool(a and b) and a[-1] == b[-1] and a[0][0] == b[0][0] and (gk or d['top'][0][0] == c['pos']) and d.get('wage') == c['wage']
    if not gk_ok or not ((exact and (same or tokens(d['name']) & tokens(c['name']))) or ((same or near) and abs(ovr - c['ovr']) <= 4)):
        report['không khớp'] += 1; bad.append((c['id'], c['name'], c['tier'], f"{c['pos']} {c['ovr']} {c['wage']} ≠ {d['name']} {d['top'][0]} {ovr} {d.get('wage')}")); continue
    if gk:
        speed = d['face'][d['faceNames'].index('Tốc độ')] if d['faceNames'][1].startswith('TM') else round((st[0] + st[1]) / 2)
        face = [st[29], st[30], st[31], st[32], speed, st[33]]
    else: face = d['face']
    real[c['id']] = [v - ovr for v in face + d['stats']]
    traits[c['id']] = d.get('traits', [])
    report['khớp'] += 1

# Thẻ chưa có trang riêng: mượn dáng chỉ số của thẻ cùng cầu thủ (cùng tên + quốc tịch) có OVR gốc gần nhất.
person = collections.defaultdict(list)
for i in real: person[(by_id[i]['name'], by_id[i]['nation'])].append(i)
cards = {}
for c in game:
    if c['id'] in real: cards[str(c['id'])] = real[c['id']]; continue
    pool = [i for i in person.get((c['name'], c['nation']), []) if (by_id[i]['pos'] == 'GK') == (c['pos'] == 'GK')]
    if pool:
        cards[str(c['id'])] = min(pool, key=lambda i: (abs(by_id[i]['ovr'] - c['ovr']), i)); report['mượn thẻ cùng cầu thủ'] += 1
    else: report['theo vị trí'] += 1

# Dáng trung bình theo vị trí (thẻ không có dữ liệu, đội máy): trung bình độ lệch so với OVR của các thẻ thật cùng nhóm vị trí.
profiles = {}
for name in ('st', 'wing', 'mid', 'dm', 'fb', 'cb', 'gk'):
    rows = [v for i, v in real.items() if profile(by_id[i]['pos']) == name]
    profiles[name] = [round(sum(r[k] for r in rows) / len(rows), 1) for k in range(40)] if rows else [0] * 40
    report[f'mẫu {name}'] = len(rows)

out = {'note': 'Chỉ số thật từng thẻ (fcoplayers.com, scripts/fcoplayers/build.py). Mỗi thẻ: 6 chỉ số chính + 34 chỉ số chi tiết, ghi ĐỘ LỆCH so với OVR gốc của thẻ; '
               'số nguyên thay cho mảng = mượn của thẻ có mã đó (cùng cầu thủ). profiles: dáng trung bình theo nhóm vị trí cho thẻ không có dữ liệu.',
       'names': NAMES, 'profiles': profiles, 'cards': cards}
with open(os.path.join(ROOT, 'src', 'player-real-stats.json'), 'w', encoding='utf-8', newline='\n') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))

# Chỉ số ẩn thường theo TỪNG THẺ (trước đây một cầu thủ dùng chung mọi mùa). Giữ nguyên CSA vàng (mã 50+), ngày sinh, sao, danh tiếng.
extra_path = os.path.join(ROOT, 'src', 'player-extra.json')
extra = json.load(open(extra_path, encoding='utf-8'))
by_name = {v[0].lower(): int(k) for k, v in extra['traits'].items() if int(k) < 50}
ALIAS = {'sút má ngoài': 'sút và tạt má ngoài', 'sút/tạt bóng má ngoài': 'sút và tạt má ngoài', 'lãnh đạo (hidden)': 'lãnh đạo', 'tránh dùng chân không thuận': 'tránh sai chân thuận', 'tm lên tham gia tấn công': 'tm lên khi phạt góc'}
GOLD = {v[0].lower() for k, v in extra['traits'].items() if int(k) >= 50}   # CSA vàng: game đã có dữ liệu riêng (gold-traits.json), không lấy ở đây
unknown = collections.Counter(); changed = 0; skipped = 0
for i, names in traits.items():
    ids = []; clean = True
    for n in names:
        key = n.replace('( AI )', '').replace('(AI)', '').strip().lower()
        key = ALIAS.get(key, key)
        if key in by_name:
            if by_name[key] not in ids: ids.append(by_name[key])
        elif key not in GOLD: unknown[key] += 1; clean = False
    row = extra['cards'].get(str(i))
    # Trang thiếu tên chỉ số ẩn (vd mùa IP để trống) hoặc có tên lạ: giữ dữ liệu cũ của thẻ.
    if not row or not clean: skipped += bool(row); continue
    new = ids + [t for t in row[3] if t >= 50]
    if new != row[3]: row[3] = new; changed += 1
if '--traits' in sys.argv:
    with open(extra_path, 'w', encoding='utf-8', newline='\n') as f: json.dump(extra, f, ensure_ascii=False, separators=(',', ':'))
print(dict(report)); print('chỉ số ẩn đổi:', changed, '| giữ cũ:', skipped, '| tên chưa biết:', dict(unknown))
json.dump(bad, open(os.path.join(D, 'bad.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
