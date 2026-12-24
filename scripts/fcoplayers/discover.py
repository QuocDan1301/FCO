# Bước 2: dò slug cho các tên game chưa ghép được.
#   a) Slug trong sitemap chưa dùng: đọc một trang của slug đó để biết tên ngắn in trên thẻ (Raphinha = raphael-dias-belloli…).
#   b) Tên game viết đủ (không có chữ cái viết tắt): thử slug = chính tên đó.
#   c) Bảng đoán tay (manual-guess.json) cho cầu thủ nổi tiếng không có trong sitemap.
# Ghi <D>/guess.json: tên game -> [slug]; crawl.py đọc file này ở lần chạy sau.
import sys, os, json, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fcop
D = sys.argv[1]
game = json.load(open(os.path.join(D, 'game.json'), encoding='utf-8'))
urls = collections.defaultdict(list)
for f in ('sitemap_god_tier.xml', 'sitemap_rising_stars.xml'):
    for u in re.findall(r'/players/([a-z0-9-]+)', open(os.path.join(D, f), encoding='utf-8').read()):
        if '-mua-' in u: urls[u.rpartition('-mua-')[0]].append(u)
seen = {}
for f in ('seen.json', 'seen-rev.json'):
    p = os.path.join(D, f)
    if os.path.exists(p): seen.update({k: v for k, v in json.load(open(p, encoding='utf-8')).items() if v})
used = set()
for f in os.listdir(os.path.join(D, 'pages')):
    r = json.load(open(os.path.join(D, 'pages', f), encoding='utf-8'))
    if r.get('ok'): used.add(r['url'].rsplit('/', 1)[1].rpartition('-mua-')[0])
cands = fcop.make_matcher(set(urls))
need = sorted({c['name'] for c in game if c['tier'] in fcop.TIER_CODES and not any(s in used for s in cands(c['name']))})
key = lambda name: ' '.join(t.strip('.') for t in fcop.norm(name.replace('.', '. ')))
by_key = collections.defaultdict(list)
for n in need: by_key[key(n)].append(n)
codes = {c for v in fcop.TIER_CODES.values() for c in v}
os.makedirs(os.path.join(D, 'discover'), exist_ok=True)
log = open(os.path.join(D, 'discover.log'), 'a', encoding='utf-8')
guess = collections.defaultdict(list)
todo = sorted(set(urls) - used)
for k, slug in enumerate(todo):
    out = os.path.join(D, 'discover', slug + '.json')
    if os.path.exists(out): rec = json.load(open(out, encoding='utf-8'))
    else:
        pick = sorted(urls[slug], key=lambda u: u.rpartition('-mua-')[2] not in codes)[0]
        st, body = fcop.fetch('https://fcoplayers.com/players/' + pick, .4)
        d = fcop.parse(body) if st == 200 else None
        rec = {'slug': slug, 'name': d.get('name') if d else None, 'status': st}
        if st in (200, 404): json.dump(rec, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
        log.write(f"{k + 1}/{len(todo)} {slug} {rec['name']}\n"); log.flush()
    for n in by_key.get(key(rec['name'] or ''), []):
        if slug not in guess[n]: guess[n].append(slug)
manual = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'manual-guess.json'), encoding='utf-8'))
for n in need:
    for slug in manual.get(n, []):
        if slug not in guess[n]: guess[n].append(slug)
    toks = fcop.norm(n)
    if toks and not any(t.endswith('.') or len(t) == 1 for t in toks):
        for variant in ('-'.join(toks), '-'.join(fcop.lossy(n))):
            if variant and variant not in guess[n]: guess[n].append(variant)
json.dump(guess, open(os.path.join(D, 'guess.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
log.write(f'DONE {len(guess)} tên có slug đoán / {len(need)} tên cần\n'); log.flush()
# Thẻ chưa có trang khớp: xoá file để crawl.py thử lại với guess.json + luật ghép mới.
n = 0
for f in os.listdir(os.path.join(D, 'pages')):
    p = os.path.join(D, 'pages', f)
    if not json.load(open(p, encoding='utf-8')).get('ok'): os.remove(p); n += 1
log.write(f'xoá {n} file thẻ chưa khớp để thử lại\n'); log.flush()
