# Sinh supabase/migrations/202612110004_fco_bilac_prizes_v2.sql từ scripts/data/bilac-v2-rewards.json (scripts/build-bilac-v2.py).
#   python -I scripts/make-bilac-v2-sql.py
import json
d = json.load(open('scripts/data/bilac-v2-rewards.json', encoding='utf-8'))
j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':')).replace("'", "''")
packs = sorted({r['pack'] for rs in [*d['rows'].values(), *[o for m in d['milestones'] for o in m['options']], *[s['rewards'] for s in d['shop']]] for r in rs if 'pack' in r})
L = ['begin;', '',
 '-- Bộ quà Bi Lắc mới (người dùng 2026-12-11: "Thay đổi quà bằng danh sách quà trong này" — file danh-sach-qua.md):',
 '-- · 11 hàng bóng: thay quà, GIỮ NGUYÊN tỉ lệ (weights) từng hàng — số quà mỗi hàng không đổi, quà trái → phải vẫn từ ngon → thường.',
 '-- · 23 mốc điểm (1 … 1.250): thay lựa chọn quà, giữ số điểm / nhận 1 lần / vòng 1.250.',
 '-- · Shop quà tích lũy đặc biệt (202612110003_fco_bilac_shop.sql): 11 ô, mở khoá = số vòng × 1.250 điểm (vòng 5 → 6.250 … vòng 35 → 43.750).',
 '-- · Gói mới bl-n-* (hàng), blm-n-* (mốc), blm-s-* (shop), phieu-thue-35 (src/packs.json, scripts/bilac-v2-packs.mts); "Gói ICON The Moment" = eternal.',
 '-- · BỎ (game chưa có vật phẩm này): "TC ×10.000" ở mốc 1.250 và "Gói HLV khéo léo (+5~+10)" ở mốc 70.',
 '-- · Điểm, số lần đã nhận mốc của người chơi giữ nguyên. Chạy lại được.',
 '-- CẦN: đưa bản game có gói mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi mới chạy file này.', '',
 'do $$', 'declare missing text;', 'begin',
 f"  select string_agg(p, ', ') into missing from unnest(array[{', '.join(repr(p) for p in packs)}]::text[]) p",
 '    where not exists (select 1 from public.fco_cat_packs c where c.id = p);',
 "  if missing is not null then raise exception 'Chưa có gói % trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', missing; end if;",
 'end $$;', '']
L.append('-- Hàng bóng: số quà phải bằng số phần tử weights cũ.')
for rid, rs in d['rows'].items():
    L.append(f"update public.fco_bilac_rows set rewards = '{j(rs)}' where id = '{rid}';")
L += ['do $$', 'begin',
 "  if exists (select 1 from public.fco_bilac_rows where jsonb_array_length(rewards) <> coalesce(array_length(weights, 1), 0)) then",
 "    raise exception 'Số quà một hàng Bi Lắc khác số tỉ lệ (weights)'; end if;", 'end $$;', '']
L.append('-- Mốc điểm (idx theo thứ tự điểm).')
for i, m in enumerate(d['milestones']):
    L.append(f"update public.fco_bilac_milestones set options = '{j(m['options'])}', rewards = '{j(m['options'][0])}' where idx = {i} and points = {m['points']};")
L += ['do $$', 'begin',
 f"  if (select count(*) from public.fco_bilac_milestones where options->0->0->>'pack' like 'blm-n-%') <> {len(d['milestones'])} then",
 "    raise exception 'Mốc điểm Bi Lắc không khớp (idx / điểm khác bộ cũ)'; end if;", 'end $$;', '']
L.append('-- Shop quà tích lũy đặc biệt.')
vals = ',\n  '.join(f"({k + 1}, {s['unlock']}, '{j(s['rewards'])}')" for k, s in enumerate(d['shop']))
L.append(f"insert into public.fco_bilac_shop(id, unlock_points, rewards) values\n  {vals}\non conflict (id) do update set unlock_points = excluded.unlock_points, rewards = excluded.rewards;")
L.append(f"delete from public.fco_bilac_shop where id > {len(d['shop'])};")
L += ['', 'commit;', '']
open('supabase/migrations/202612110004_fco_bilac_prizes_v2.sql', 'w', encoding='utf-8', newline='\n').write('\n'.join(L))
print('goi', len(packs), 'hang', len(d['rows']), 'moc', len(d['milestones']), 'shop', len(d['shop']))