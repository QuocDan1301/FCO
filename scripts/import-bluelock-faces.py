"""Miniface độc quyền mùa BLUE LOCK (người dùng 2026-12-23 "Thêm mini face cho mùa BL", thư mục Hình ảnh\\BLUE LOCK: 102 ảnh PNG 1254×1254
nền trong suốt, mỗi ảnh = nhân vật + cầu thủ, tên file là câu mô tả tiếng Việt).

python -I -X utf8 scripts/import-bluelock-faces.py <thư mục ảnh> [repo]
  scripts/data/bluelock-faces.json: mã thẻ → tên file (ghép theo tên cầu thủ trong tên file; đã soát bằng mắt cả 102 ảnh: hai Ronaldo, hai Müller,
  "Ăn mừng cùng Julian Loki" = M. Owen, "Cặp thủ môn tung người cứu bóng" = Casillas).
→ public/assets/portraits/custom/bl-<tên>.webp 240×240 (cả ảnh như miniface DB / PXR: cắt theo vùng có hình, đệm vuông canh đáy giữa)
  + src/minifaces-custom.json items bl-<tên> (person = tên|quốc tịch của thẻ BLUE LOCK, nhãn 'BL' → miniface mặc định của thẻ BLUE LOCK,
  portraits.ts CUSTOM_DEFAULT_TIERS / LABEL_ONLY_TIERS có 'bluelock'). Ghi đè 3 mục cũ gắn theo mã thẻ (bl-a-robben, bl-d-villa, bl-adriano).
"""
import json, os, re, sys, unicodedata
from PIL import Image

SRC = sys.argv[1]
ROOT = sys.argv[2] if len(sys.argv) > 2 else os.getcwd()
SIZE = 240
OUT = os.path.join(ROOT, 'public', 'assets', 'portraits', 'custom')


def players():
    text = open(os.path.join(ROOT, 'src', 'bluelockPlayers.ts'), encoding='utf-8').read()
    return {int(m[1]): (m[2], m[3]) for m in re.finditer(r'id: (\d+), name: "([^"]+)".*?nation: "([^"]+)"', text)}


def slug(name):
    s = name.replace('Ø', 'O').replace('ø', 'o').replace('đ', 'd').replace('Đ', 'D')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return 'bl-' + re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def face(path):
    im = Image.open(path).convert('RGBA')
    box = im.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()   # bỏ nhiễu alpha rất thấp ở góc
    im = im.crop(box)
    w, h = im.size
    side = max(w, h)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.alpha_composite(im, ((side - w) // 2, side - h))
    return sq.resize((SIZE, SIZE), Image.LANCZOS)


def main():
    info = players()
    files = {int(k): v for k, v in json.load(open(os.path.join(ROOT, 'scripts', 'data', 'bluelock-faces.json'), encoding='utf-8')).items()}
    # thư mục OneDrive có thể ghi tên file dạng dựng sẵn hoặc tổ hợp dấu: so theo dạng chuẩn hoá
    on_disk = {unicodedata.normalize('NFC', f): f for f in os.listdir(SRC)}
    path = os.path.join(ROOT, 'src', 'minifaces-custom.json')
    data = json.load(open(path, encoding='utf-8'))
    items = data['items']
    keys = set()
    for pid, (name, nation) in sorted(info.items()):
        key = slug(name)
        assert key not in keys, key
        keys.add(key)
        face(os.path.join(SRC, on_disk[unicodedata.normalize('NFC', files[pid])])).save(os.path.join(OUT, key + '.webp'), 'WEBP', quality=88, method=6)
        items[key] = {'person': f'{name}|{nation}', 'label': 'BL'}
    note = ' Mùa BLUE LOCK (2026-12-23): bl-<tên> = ảnh nhân vật + cầu thủ người dùng gửi (240×240, cả ảnh canh đáy), miniface mặc định của thẻ BLUE LOCK (chỉ theo nhãn mùa); scripts/import-bluelock-faces.py.'
    if 'Mùa BLUE LOCK' not in data['note']:
        data['note'] += note
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    print(len(keys), 'miniface BLUE LOCK')


main()
