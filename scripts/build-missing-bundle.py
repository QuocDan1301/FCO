# Sinh supabase/migrations/202612240026_fco_missing_bundle.sql: gộp các file máy chủ thật còn thiếu (kết quả kiem-tra-thieu-migration.sql ngày 2026-12-24).
# Chạy: python -X utf8 scripts/build-missing-bundle.py
import glob, re
FILES = '''202612030002 202612040012 202612090001 202612170001 202612190007 202612210001 202612210003 202612220003 202612220004_fco_protect_daily_counter
202612220004_fco_season_ucl25 202612220005 202612220006 202612220007 202612220008 202612220009 202612230001 202612230002 202612230003 202612230004 202612230005
202612230006 202612230008 202612230009 202612230010 202612230011 202612240010 202612240021'''.split()
def raw(key):
    f = glob.glob(f'supabase/migrations/{key}*.sql'); assert len(f) == 1, (key, f)
    return f[0].replace('\\', '/').split('/')[-1], open(f[0], encoding='utf-8').read().replace('\r\n', '\n')
def body(key):
    name, s = raw(key)
    b = re.search(r'(?m)^begin;[ \t]*\n', s); c = list(re.finditer(r'(?m)^commit;[ \t]*$', s))
    if not b and not c:                                         # file không mở giao dịch: lấy hết, trừ câu select kiểm tra cuối file
        return name, re.sub(r"(?m)^notify pgrst[^\n]*\n", '', re.sub(r'(?ms)^select .*\Z', '', s)).strip('\n') + '\n'
    assert b and len(c) == 1, (name, bool(b), len(c))          # đúng một giao dịch mỗi file
    s = s[b.end():c[0].start()]                                 # bỏ phần kiểm tra sau commit
    return name, re.sub(r"(?m)^notify pgrst[^\n]*\n", '', s).strip('\n') + '\n'
def cut(s, a, b, new=''):
    i = s.index(a); j = s.index(b, i); assert s.count(a) == 1, a
    return s[:i] + new + s[j:]
def block(key, mark):                                           # khối do $$ … end $$; chứa mark
    _, s = body(key); hit = [m[0] for m in re.finditer(r'(?ms)^do \$\$.*?^end \$\$;\n', s) if mark in m[0]]
    assert len(hit) == 1, (key, len(hit)); return hit[0]
out = [open('scripts/missing-bundle-head.sql', encoding='utf-8').read()]
for key in FILES:
    name, s = body(key)
    if key == '202612230001':   # bảng giá trong file theo thang ÷32; máy chủ đã ÷100 và bảng đã đúng → giữ nguyên bảng, chỉ lấy hàm
        s = cut(s, 'delete from public.fco_mkt_sys_buy', '-- Như 202612090005', '-- (Bỏ phần ghi bảng giá: máy chủ đã có bảng thang ÷100 từ 202612240015 / 0024.)\n\n')
    if key == '202612230002':   # không dựng chỉ mục trên bảng 2,8 triệu dòng; fco_mkt_settle bị viết lại nên gắn lại hai bước 0014 + 0025
        s = re.sub(r'(?m)^create index if not exists fco_mkt_orders_due_system[^\n]*\n', '-- (Bỏ chỉ mục fco_mkt_orders_due_system: treo bán không còn dùng, dựng trên bảng lệnh rất lớn.)\n', s)
        assert 'create index' not in s
        s += '\n-- Gắn lại bước soát giá (202612240014) và hoàn lệnh mua mỗi kỳ giá (202612240025) vì fco_mkt_settle vừa được viết lại.\n' + block('202612240014', 'fco_mkt_settle') + block('202612240025', 'fco_mkt_settle')
    if key == '202612230003':
        old = "values (1, public.fco_now_ms()) on conflict (id) do nothing;"; assert s.count(old) == 1
        s = s.replace(old, """select 1, case when coalesce((select p.ovrs[1] from public.fco_cat_players p where p.id = 4684), 0) >= @NEW@   -- OVR mới đã đồng bộ từ trước
    then least(public.fco_now_ms(), coalesce((select (extract(epoch from i.synced_at) * 1000)::bigint from public.fco_inventory i where i.id = 1), public.fco_now_ms()))
    else public.fco_now_ms() end
  on conflict (id) do nothing;""")
    out.append(f'\n-- ══════════ {name} ══════════\n' + s)
out.append(open('scripts/missing-bundle-tail.sql', encoding='utf-8').read())
t = ''.join(out)
import sys
t = t.replace('@NEW@', sys.argv[1])
open('supabase/migrations/202612240026_fco_missing_bundle.sql', 'w', encoding='utf-8', newline='\n').write(t)
print(len(t), 'ký tự')
