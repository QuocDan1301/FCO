# Dùng chung: đọc trang cầu thủ fcoplayers, ghép tên game -> slug.
import re, html, json, unicodedata, collections, subprocess, time, os, sys

TIER_CODES = {
    'origin': ['no7'], 'stellar': ['26ts'], 'eternal': ['icontm'], 'prime': ['iprm'], 'vietnam': ['vn', 'vnl', 'vnb', 'vfg', 'vla'], 'prm': ['prm'],
    'mdl': ['mdl'], 'amb': ['fca'], 'uc': ['uc'], 'wg': ['wg'], 'ut': ['ut'], 'cu': ['cu'], 'gru': ['gru'], 'rtn': ['rtn'], 'dc': ['dc'],
    'cc': ['cc'], 'bld': ['bld'], 'wb': ['wb'], 'spt': ['spt'], 'bdo': ['bdo'], 'hw23': ['23hw'], 'ep24': ['24ep'], 'ptg': ['ptg'], 'le': ['le'],
    'hg': ['hg'], 'spl': ['spl'], 'ln': ['ln'], 'fa': ['fa'], 'lol': ['lol'], 'cap': ['cap'], 'boe21': ['boe21'], 'btb': ['btb'], 'ebs': ['ebs'],
    'juventus': ['jva'], 'jnm': ['jnm'], 'hr25': ['25hr'], 'up26': ['up'], 'live': ['25-live', '24-live'], 'hr24': ['24hr'], 'chelsea': ['cfa'],
    'hr26': ['26hr'], 'ld': ['ld'], 'ws': ['ws'], 'el': ['el'], 'ch': ['ch'], 'dcb': ['dcb'], 'tkl': ['tkl'], 'dr': ['dr'], 'ts25': ['25ts'],
    'ty26': ['26ty'], 'ml': ['ml'], 'ucl25': ['25ucl'], 'fac': ['fac'], 'ty26n': ['26tn'],
}
FACE = ['Tốc độ', 'Sút bóng', 'Chuyền bóng', 'Rê bóng', 'Phòng thủ', 'Thể chất']
STATS = ['Tốc độ', 'Tăng tốc', 'Dứt điểm', 'Lực sút', 'Sút xa', 'Chọn vị trí', 'Vô lê', 'Penalty', 'Chuyền ngắn', 'Tầm nhìn', 'Tạt bóng', 'Chuyền dài',
         'Đá phạt', 'Sút xoáy', 'Rê bóng', 'Giữ bóng', 'Khéo léo', 'Thăng bằng', 'Phản ứng', 'Kèm người', 'Lấy bóng', 'Cắt bóng', 'Đánh đầu', 'Xoạc bóng',
         'Sức mạnh', 'Thể lực', 'Quyết đoán', 'Nhảy', 'Bình tĩnh', 'TM đổ người', 'TM bắt bóng', 'TM phát bóng', 'TM phản xạ', 'TM chọn vị trí']
POS = ['ST', 'L/RW', 'CF', 'CAM', 'L/RM', 'CM', 'CDM', 'L/RWB', 'L/RB', 'CB', 'GK']

def text_of(s):
    s = re.sub(r'(?is)<(script|style)\b.*?</\1>', ' ', s)
    t = html.unescape(re.sub(r'<[^>]+>', '|', s))
    t = re.sub(r'\s+', ' ', t)
    return [x.strip() for x in t.split('|') if x.strip()]

def parse(page):
    """Trả về dict dữ liệu thẻ, hoặc None nếu không phải trang thẻ."""
    m = re.search(r'<h1>\s*(.*?)\s*</h1>', page, re.S)
    j = page.find('WORKRATE')
    if not m or j < 0: return None
    out = {'name': html.unescape(re.sub(r'<[^>]+>', '', m.group(1))).strip()}
    sm = re.search(r'class="fo4-season-label" href="/mua-the/([^"]+)"', page)
    out['season'] = sm.group(1) if sm else None
    out['top'] = [[a, int(b)] for a, b in re.findall(r'<div class="fo4-pos-box">\s*<span>([^<]+)</span>\s*<b>(\d+)</b>', page)]
    meta = re.search(r'<div class="fo4-meta-row">(.*?)<div class="fo4-player-photo">', page, re.S)
    if meta:
        mt = meta.group(1)
        b = re.search(r'(\d{1,2})\.(\d{1,2})\.(\d{4})', mt); out['birth'] = f'{b.group(3)}.{int(b.group(2))}.{int(b.group(1))}' if b else None
        w = re.search(r'class="fo4-level">(\d+)<', mt); out['wage'] = int(w.group(1)) if w else None
        h = re.search(r'(\d+)cm', mt); out['height'] = int(h.group(1)) if h else None
        k = re.search(r'(\d+)kg', mt); out['weight'] = int(k.group(1)) if k else None
        f = re.search(r'class="left">(\d)</i>\s*<i class="right">(\d)<', mt); out['foot'] = [int(f.group(1)), int(f.group(2))] if f else None
        out['skill'] = len(re.findall(r'/star\.svg', mt))
        nat = re.search(r'class="text-up">([^<]*)<', mt); out['nation'] = nat.group(1).strip() if nat else None
    toks = text_of(page[j:])
    def after(label, start=0):
        i = toks.index(label, start); return i
    try:
        out['workrate'] = toks[1]
        i = toks.index('REPUTATION'); out['rep'] = toks[i + 1]
        p = toks.index('OVR', i)
        pairs = toks[i + 2:p]
        assert len(pairs) == 12, pairs
        out['faceNames'] = pairs[0::2]; out['face'] = [int(x) for x in pairs[1::2]]
        assert toks[p + 1:p + 12] == POS, toks[p:p + 14]
        out['pos'] = [int(x) for x in toks[p + 12:p + 23]]
        p += 23
        st = []
        # hàng vị trí lặp lại (bản mobile) rồi tới 34 chỉ số; tìm chuỗi nhãn liên tiếp
        while True:
            p = toks.index(STATS[0], p)
            if toks[p + 2] == STATS[1]: break
            p += 1
        for n, lab in enumerate(STATS):
            assert toks[p + 2 * n] == lab, (lab, toks[p + 2 * n])
            st.append(int(toks[p + 2 * n + 1]))
        out['stats'] = st
        p += 68
        tr = []
        if 'Chỉ số ẩn:' in toks[p:p + 6]:
            q = toks.index('Chỉ số ẩn:', p) + 1
            while q < len(toks) and toks[q].startswith('›'):
                tr.append(toks[q].lstrip('› ').strip()); q += 1
        out['traits'] = tr
    except (ValueError, AssertionError, IndexError) as e:
        out['error'] = repr(e)
    rows = {}
    for r in re.finditer(r'<tr>(.*?)</tr>', page, re.S):
        a = re.search(r'href="/players/([a-z0-9-]+)-mua-([a-z0-9-]+)"', r.group(1))
        if not a: continue
        ps = re.search(r'fo4-position-bar"></span>\s*<span>([^<]+)<', r.group(1))
        sal = re.search(r'fo4-salary-badge">(\d+)<', r.group(1))
        ov = re.search(r'<td>\s*(\d+)\s*</td>', r.group(1))
        rows[a.group(2)] = [ps.group(1) if ps else None, int(sal.group(1)) if sal else None, int(ov.group(1)) if ov else None]
    out['rows'] = rows
    return out

def norm(s):
    for a, b in (('đ', 'd'), ('Đ', 'D'), ('ø', 'o'), ('Ø', 'O'), ('ı', 'i'), ('ł', 'l'), ('Ł', 'L'), ('ß', 'ss'), ('æ', 'ae'), ('œ', 'oe'), ('ð', 'd'), ('þ', 'th')):
        s = s.replace(a, b)
    s = unicodedata.normalize('NFD', s); s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9. ]+', ' ', s.lower().replace('-', ' ').replace("'", '')).split()

def lossy(s):
    """Kiểu slug của fcoplayers: nguyên âm có dấu sắc (á é í ó ú) về chữ gốc, mọi ký tự ngoài ASCII khác bị bỏ
    (Modrić -> modri, Rüdiger -> rdiger, Iñigo Martínez -> iigo martinez, Solskjær -> solskjr)."""
    acute = {'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u', 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U'}
    o = ''.join(acute.get(ch, ch if ord(ch) < 128 else '') for ch in s)
    return re.sub(r'[^a-z0-9. ]+', ' ', o.lower().replace('-', ' ').replace("'", '')).split()

def make_matcher(names):
    bylast = collections.defaultdict(list); bytok = collections.defaultdict(set)
    for n in names:
        p = n.split('-'); bylast[p[-1]].append(n)
        for t in p: bytok[t].add(n)
    def cands(name):
        out = []
        for t in (norm(name), lossy(name)):
            if not t: continue
            full = '-'.join(x.strip('.') for x in t)
            if full in names and full not in out: out.append(full)
            last = t[-1].strip('.')
            pool = set(bylast.get(last, []))
            for x in t:
                if not x.endswith('.') and len(x) > 1: pool |= bytok.get(x, set())
            for n in sorted(pool):
                p = n.split('-'); ok = True
                for tok in t:
                    tk = tok.strip('.')
                    if tok.endswith('.') or len(tk) == 1:
                        # chữ cái đầu: khớp một phần tên, hoặc slug chỉ còn họ
                        if not any(q.startswith(tk) for q in p) and len(p) > 1 and p != [last]: ok = False
                    elif tk not in p: ok = False
                if ok and n not in out: out.append(n)
        return out
    return cands

_last = [0.0]
def fetch(url, gap=1.1):
    wait = gap - (time.time() - _last[0])
    if wait > 0: time.sleep(wait)
    r = subprocess.run(['curl', '-sL', '--max-time', '40', '-A', 'Mozilla/5.0', '-w', '\n%{http_code}', url], capture_output=True)
    _last[0] = time.time()
    body = r.stdout.decode('utf-8', 'replace')
    k = body.rfind('\n')
    try: code = int(body[k + 1:])
    except ValueError: code = 0
    return code, body[:k]

def rows_of(page):
    rows = {}
    for r in re.finditer(r'<tr>(.*?)</tr>', page, re.S):
        a = re.search(r'href="/players/([a-z0-9-]+)-mua-([a-z0-9-]+)"', r.group(1))
        if not a: continue
        ps = re.search(r'fo4-position-bar"></span>\s*<span>([^<]+)<', r.group(1))
        sal = re.search(r'fo4-salary-badge">(\d+)<', r.group(1))
        ov = re.search(r'<td>\s*(\d+)\s*</td>', r.group(1))
        rows[a.group(2)] = [ps.group(1) if ps else None, int(sal.group(1)) if sal else None, int(ov.group(1)) if ov else None]
    return rows
