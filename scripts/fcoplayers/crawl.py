# Thu thập trang thẻ fcoplayers cho thẻ trong game. Chạy lại được (bỏ qua thẻ đã có file).
import sys, os, json, re, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fcop
D = sys.argv[1]
extra_names = json.load(open(os.path.join(D, 'guess.json'), encoding='utf-8')) if os.path.exists(os.path.join(D, 'guess.json')) else {}
game = json.load(open(os.path.join(D, 'game.json'), encoding='utf-8'))
names = set()
for f in ('sitemap_god_tier.xml', 'sitemap_rising_stars.xml'):
    for u in re.findall(r'/players/([a-z0-9-]+)', open(os.path.join(D, f), encoding='utf-8').read()):
        if '-mua-' in u: names.add(u.rpartition('-mua-')[0])
cands = fcop.make_matcher(names)
REV = len(sys.argv) > 2 and sys.argv[2] == 'rev'
seen_path = os.path.join(D, 'seen-rev.json' if REV else 'seen.json')
seen = json.load(open(seen_path, encoding='utf-8')) if os.path.exists(seen_path) else {}
other = os.path.join(D, 'seen.json' if REV else 'seen-rev.json')   # gộp phần luồng kia đã biết (slug có những mùa nào)
if os.path.exists(other):
    for k, v in json.load(open(other, encoding='utf-8')).items():
        if v and not seen.get(k): seen[k] = v
log = open(os.path.join(D, 'crawl-rev.log' if REV else 'crawl.log'), 'a', encoding='utf-8')
def say(*a):
    log.write(' '.join(str(x) for x in a) + '\n'); log.flush()
BASE = 'https://fcoplayers.com/players/'
n = 0; fails = 0; done = 0
def get(url):
    global n, fails
    for attempt in range(3):
        code, body = fcop.fetch(url, .4)
        n += 1
        if code in (200, 404): fails = 0; return code, body
        fails += 1; say('ERR', code, url)
        if fails >= 12: say('STOP too many errors'); sys.exit(2)
        time.sleep(20 * (attempt + 1))
    return code, ''
order = sorted(game, key=lambda c: (c['id'] != 946, c['id']))
if REV: order.reverse()
for card in order:
    codes = fcop.TIER_CODES.get(card['tier'])
    out = os.path.join(D, 'pages', f"{card['id']}.json")
    if not codes or os.path.exists(out): continue
    cs = list(dict.fromkeys(extra_names.get(card['name'], []) + cands(card['name'])))
    if not cs: continue
    best = None; tried = []; transient = False
    for cand in cs:
        todo = list(codes)
        if cand in seen:
            have = seen[cand]
            todo = [c for c in codes if c in have]
            if not todo:
                # mã mùa chưa chắc: tìm hàng trùng OVR + lương + vị trí
                todo = [c for c, r in have.items() if r[2] == card['ovr'] and r[1] == card['wage'] and r[0] == card['pos']][:1]
        for code in todo:
            url = f'{BASE}{cand}-mua-{code}'; tried.append(url)
            st, body = get(url)
            if st == 200:
                d = fcop.parse(body)
                if not d: say('NOPARSE', url); continue
                rows = dict(d.pop('rows')); rows[d.get('season') or code] = [d['top'][0][0] if d.get('top') else None, d.get('wage'), d['top'][0][1] if d.get('top') else None]
                seen[cand] = rows
                same = fcop.norm(d.get('name') or '') == fcop.norm(card['name'])
                page_ovr = d['pos'][0] if len(d.get('pos') or []) == 11 else (d['top'][0][1] if d.get('top') else -99)   # pos[0] = OVR chung
                dov = abs(page_ovr - card['ovr'])
                a, b = fcop.norm(d.get('name') or ''), fcop.norm(card['name'])
                near = bool(a and b) and a[-1] == b[-1] and a[0][0] == b[0][0]
                ok = 'error' not in d and (same or near) and dov <= 4
                rec = {'id': card['id'], 'url': url, 'ok': ok, 'via': 'code' if code in codes else 'row', 'data': d}
                if ok: best = rec; break
                if best is None: best = rec
            elif st == 404:
                if cand not in seen:
                    st2, hub = get(BASE + cand)
                    seen[cand] = fcop.rows_of(hub) if st2 == 200 else {}
                    if st2 not in (200, 404): transient = True
                    alt = [c for c, r in seen[cand].items() if r[2] == card['ovr'] and r[1] == card['wage'] and r[0] == card['pos'] and c not in todo][:1]
                    todo.extend(alt)
            else: transient = True
        if best and best['ok']: break
    if transient and not (best and best['ok']): say('SKIP transient', card['id']); continue
    rec = best or {'id': card['id'], 'miss': True}
    rec['tried'] = tried
    json.dump(rec, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
    say('OK' if rec.get('ok') else ('MIS' if best else 'MISS'), card['id'], card['name'], card['tier'], tried[-1] if tried else '-')
    done += 1
    if done % 10 == 0: json.dump(seen, open(seen_path, 'w', encoding='utf-8'))
json.dump(seen, open(seen_path, 'w', encoding='utf-8'))
say('DONE', n)
