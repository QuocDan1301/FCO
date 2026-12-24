"""Dựng nội dung bảng "Ý nghĩa các mùa thẻ" (src/SeasonGuide.tsx) từ file Word người dùng soạn (2026-12-06: Documents\\ynghiamuathe.docx).
Chạy: python -I scripts/build-season-guide.py <đường dẫn ynghiamuathe.docx>   → src/season-guide.json
File Word: mục 1, 2 là bảng (STT | Tên mùa thẻ | Thời gian ra mắt | Ý nghĩa mùa thẻ), mục 3 (độc quyền TFC VIP) là các dòng
"Mùa <tên>: <ngày>. <ý nghĩa>". Giữ nguyên câu chữ của người dùng; chỉ thêm dấu chấm cuối câu / số 0 ở ngày cho đều.
Tên mùa trong file → mã mùa trong game ở TIER; thêm mùa mới vào file Word thì thêm một dòng ở đây (script báo tên chưa có mã).
"""
import json, re, sys, zipfile
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
TIER = {
    'LIVE': 'live', 'Vietnam': 'vietnam', 'BOE21 (Best of Europe 21)': 'boe21', 'EBS (European Best Stars)': 'ebs', 'CAP (Captain)': 'cap',
    'BTB (Back to Back)': 'btb', 'FA (Free Agent)': 'fa', 'LOL (Lighting on World)': 'lol', 'LN (Legendary Numbers)': 'ln', 'SPL (Spotlight)': 'spl',
    'Ambassador Chelsea FC': 'chelsea', 'HG (Home Grown)': 'hg', 'Returnees (RTN)': 'rtn', 'ICON TM (ICON The Moment)': 'eternal',
    'FC Ambassador (FCA)': 'amb', '23 Hard Worker (23HW)': 'hw23', 'Century Club (CC)': 'cc', 'JUVENTUS (Juventus FC Ambassadors)': 'juventus',
    'Decade (DC)': 'dc', '24 HEROES (24HR)': 'hr24', 'JNM (Journeyman)': 'jnm', 'Unexpected Transfer (UT)': 'ut', 'Last Dance (LD)': 'ld',
    'Medalist (MDL)': 'mdl', 'Champions of Europe (CU)': 'cu', '24 Energetic Player (24EP)': 'ep24', 'Best Legends (BLD)': 'bld',
    "Ballon d'Or (BDO)": 'bdo', 'Greatest Runner-Ups (GRU)': 'gru', '25 HEROES (25HR)': 'hr25', 'Wonderboys (WB)': 'wb', 'LE (Legend of Europa)': 'le',
    'Prime (PRM)': 'prm', '25TOTS (25 Team of the Season)': 'ts25', 'NO.7 (Number 7)': 'origin', 'Continental Heroes (CH)': 'ch',
    'Dramatic Comebacks (DCB)': 'dcb', 'Winning Streak (WS)': 'ws', '26TOTY (26 Team of the Year)': 'ty26', '26 HEROES (26HR)': 'hr26',
    'Warriors of Glory (WG)': 'wg', 'Path to Glory (PTG)': 'ptg', 'Infinite Prime': 'prime', '26TOTS (26 Team of the Season)': 'stellar',
    'Spartan (SPT)': 'spt', 'Untouchable Champions (UC)': 'uc', '26 Undroppable Player (26UP)': 'up26', 'Derby Rivals (DR)': 'dr',
    'Eternal Legends (EL)': 'el', 'Three Kingdoms Legend': 'tkl', 'Mythical Legend': 'ml', 'Captain Tsubasa': 'tsubasa',
    'Naruto Shippuden': 'naruto', 'MY': 'my', 'Dragon Ball': 'db', 'DB': 'db', 'Dragon Ball (DB)': 'db', 'Phoenix Rising': 'pxr', 'PXR': 'pxr', 'Phoenix Rising (PXR)': 'pxr', 'Blue Lock': 'bluelock', 'BL': 'bluelock', 'Blue Lock (BL)': 'bluelock', '25 UEFA Champions League (25UCL)': 'ucl25', '25UCL': 'ucl25', 'Football Association Champions (FAC)': 'fac', 'FAC': 'fac', '26TOTY-N (26 TOTY Nominee)': 'ty26n', '26TY-N': 'ty26n',
}
# Tên hiện trong game khi file Word chỉ ghi mã.
SHOWN = {'MY': 'Mythic (MY)'}
# Nhãn ngắn của từng mục (nút lọc), theo thứ tự mục trong file.
GROUPS = [('vn', 'FC Online Việt Nam'), ('cn', 'Máy chủ Trung Quốc'), ('tfc', 'Độc quyền TFC VIP')]

text = lambda el: ''.join(t.text or '' for t in el.iter(W + 't')).replace('\u2019', "'").replace('\xa0', ' ').strip()
body = ET.fromstring(zipfile.ZipFile(sys.argv[1]).read('word/document.xml')).find(W + 'body')
groups, missing = [], []
def item(no, name, date, mean):
    if name not in TIER: missing.append(name); return
    date = re.sub(r'\b(\d)/', r'0\1/', date)
    mean = mean if mean.endswith(('.', '!', '?')) else mean + '.'
    groups[-1]['items'].append(dict(no=no, tier=TIER[name], name=SHOWN.get(name, name), date=date, text=mean))
for el in body:
    if el.tag == W + 'p':
        t = text(el)
        m = re.match(r'(\d+)\.\s*(.+?)(?:\s*\(\d+ mùa\))?$', t)
        if m and len(groups) < len(GROUPS) and int(m.group(1)) == len(groups) + 1:
            key, label = GROUPS[len(groups)]
            groups.append(dict(key=key, label=label, title=m.group(2).strip(), note='', items=[]))
        elif groups and (m := re.match(r'Mùa (.+?):\s*([\d/]+)\.\s*(.+)$', t)):
            item(sum(len(g['items']) for g in groups) + 1, m.group(1).strip(), m.group(2), m.group(3).strip())
        elif groups and t and not groups[-1]['items']:
            groups[-1]['note'] = t.rstrip(':').strip() + '.'
    elif el.tag == W + 'tbl' and groups:
        for tr in list(el.iter(W + 'tr'))[1:]:
            c = [text(tc) for tc in tr.iter(W + 'tc')]
            item(int(c[0]), c[1], c[2], c[3])
if missing: sys.exit('Ten mua chua co ma trong TIER: ' + ascii(missing))
tiers = [i['tier'] for g in groups for i in g['items']]
assert len(tiers) == len(set(tiers)), 'trung mua'
assert [i['no'] for g in groups for i in g['items']] == list(range(1, len(tiers) + 1)), 'STT khong lien tuc'
out = dict(note='Tạo bởi scripts/build-season-guide.py từ ynghiamuathe.docx của người dùng, đừng sửa tay.', groups=groups)
(ROOT / 'src/season-guide.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
print(len(tiers), 'mua;', [(g['key'], len(g['items'])) for g in groups])
