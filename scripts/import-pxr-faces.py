"""Miniface độc quyền mùa PXR (người dùng gửi 2026-12-15: 31 ảnh cầu thủ áo đỏ + cánh phượng hoàng lửa, nền trong suốt 2048×2048).

python -I scripts/import-pxr-faces.py <thư mục ảnh: <mã thẻ>.webp|png> [repo]
→ public/assets/portraits/custom/pxr-<tên>.webp 240×240 (cả ảnh như miniface DB: cắt theo vùng có hình, đệm vuông canh đáy giữa)
  + src/minifaces-custom.json items pxr-<tên> (person = tên|quốc tịch của thẻ PXR, nhãn 'PXR' → miniface mặc định của thẻ PXR,
  portraits.ts CUSTOM_DEFAULT_TIERS / LABEL_ONLY_TIERS có 'pxr').
Thiago Silva (4877) và Pepe (4878): ảnh gửi sau cùng ngày → đủ 31 thẻ.
"""
import json, os, re, sys, unicodedata
from PIL import Image

SRC = sys.argv[1]
ROOT = sys.argv[2] if len(sys.argv) > 2 else os.getcwd()
SIZE = 240
OUT = os.path.join(ROOT, 'public', 'assets', 'portraits', 'custom')

def players():
    text = open(os.path.join(ROOT, 'src', 'pxrPlayers.ts'), encoding='utf-8').read()
    return {int(m[1]): (m[2], m[3]) for m in re.finditer(r'id: (\d+), name: "([^"]+)".*?nation: "([^"]+)"', text)}

def slug(name):
    s = name.replace('Ø', 'O').replace('ø', 'o').replace('đ', 'd').replace('Đ', 'D')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return 'pxr-' + re.sub(r'[^a-z0-9]+', '-', s).strip('-')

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
    path = os.path.join(ROOT, 'src', 'minifaces-custom.json')
    data = json.load(open(path, encoding='utf-8'))
    items = data['items']
    done = []
    for f in sorted(os.listdir(SRC)):
        pid = int(os.path.splitext(f)[0])
        name, nation = info[pid]
        key = slug(name)
        face(os.path.join(SRC, f)).save(os.path.join(OUT, key + '.webp'), 'WEBP', quality=88, method=6)
        items[key] = {'person': f'{name}|{nation}', 'label': 'PXR'}
        done.append(pid)
    note = ' Mùa PXR (2026-12-15): pxr-<tên> = ảnh cầu thủ + cánh phượng hoàng người dùng gửi (240×240, cả ảnh canh đáy), miniface mặc định của thẻ PXR (chỉ theo nhãn mùa); scripts/import-pxr-faces.py.'
    if 'Mùa PXR' not in data['note']:
        data['note'] += note
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    missing = sorted(set(info) - set(done))
    open(os.path.join(SRC, '..', 'faces.log'), 'w', encoding='utf-8').write(f'{len(done)} miniface; thiếu ảnh: {missing}\n')

main()