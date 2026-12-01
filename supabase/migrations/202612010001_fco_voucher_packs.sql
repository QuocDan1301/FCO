begin;

-- Vật phẩm PHIẾU GIẢM THUẾ do admin tạo (người dùng 2026-12-01: "Cho phép tạo phiếu giảm giá thuế", "tạo như tạo gói", admin tự nhập %).
--   · Trang quản trị gói có loại "Phiếu giảm thuế": mức giảm nguyên 1–100 %, tên, giá FC. Phiếu là một "gói" trong src/packs.json có trường voucher,
--     nên mua ở Shop, admin tặng, gift code, quà sự kiện… dùng y như gói. Bộ dữ liệu kho thẻ gửi kèm voucher → cột fco_cat_packs.voucher.
--   · Người chơi bấm Dùng ở Vật phẩm → fco_inv_open: gói có voucher KHÔNG rút thẻ mà cộng n phiếu voucher % vào taxVouchers của bản lưu.
--   · Bán cầu thủ (fco_mkt_sell) nhận mọi mức phiếu nguyên 1–100 % (trước chỉ 10 / 20 / 30 / 35 / 40). Thuế = thuế × (100 − phiếu) / 100,
--     không cộng dồn với hạng / gói thành viên (202611270002) — giữ nguyên.
-- Vá thẳng các hàm đang chạy (pg_get_functiondef), giữ mọi thay đổi khác. Sau khi chạy: deploy game rồi Đồng bộ dữ liệu (tự chạy sau deploy nếu
-- đã có secret SUPABASE_SERVICE_ROLE_KEY). Chạy lại được.

alter table public.fco_cat_packs add column if not exists voucher smallint check (voucher between 1 and 100);
alter table public.fco_cat_packs_next add column if not exists voucher smallint check (voucher between 1 and 100);

do $$
declare def text;
  -- 1. Đồng bộ dữ liệu: nhận voucher của từng gói.
  ins_old constant text := 'draft, draft_size, draft_level, fixed_levels)';
  ins_new constant text := 'draft, draft_size, draft_level, fixed_levels, voucher)';
  sel_old constant text := 'array(select v::integer from jsonb_array_elements_text(coalesce(r->''fixedLevels'', ''[]'')) with ordinality x(v, o) order by o)';
  sel_new constant text := 'array(select v::integer from jsonb_array_elements_text(coalesce(r->''fixedLevels'', ''[]'')) with ordinality x(v, o) order by o), (r->>''voucher'')::smallint';
  upd_old constant text := 'fixed_levels = excluded.fixed_levels;';
  upd_new constant text := 'fixed_levels = excluded.fixed_levels, voucher = excluded.voucher;';
  -- 2. Mở gói: gói phiếu cộng phiếu thay vì rút thẻ.
  -- Neo một dòng (bản đang chạy có thể xuống dòng CRLF hoặc LF tuỳ cách dán SQL): chèn ngay trước "fresh := '[]';" (ngay sau "continue when n < 1;").
  open_old constant text := 'fresh := ''[]'';';
  open_new constant text := '-- 202612010001: gói PHIẾU GIẢM THUẾ — cộng n phiếu pk.voucher % vào taxVouchers, không có thẻ.
    if pk.voucher is not null then
      d := public.fco_inv_set_stock(d, pack_id, stock - n);
      d := public.fco_inv_set_voucher(d, pk.voucher, public.fco_inv_voucher(d, pk.voucher) + n);
      d := public.fco_inv_history(d, ''pack'', ''Dùng '' || n || '' '' || pk.label, ''+'' || n || '' phiếu giảm giá thuế '' || pk.voucher || ''%'');
      total := total + n;
      first_pack := coalesce(first_pack, pack_id);
      continue;
    end if;
    fresh := ''[]'';';
  -- 3. Bán cầu thủ: mọi mức phiếu nguyên 1–100 %.
  sell_old constant text := 'if p_voucher not in (10, 20, 30, 35, 40) then';
  sell_new constant text := 'if p_voucher not between 1 and 100 then  /* 202612010001: phiếu admin tạo, mức bất kỳ 1–100 % */';
begin
  def := pg_get_functiondef('public.fco_admin_catalog_packs(text, jsonb)'::regprocedure);
  if position('(r->>''voucher'')::smallint' in def) = 0 then
    -- Câu "on conflict … do update" chỉ có khi đã chạy 202611250013_fco_catalog_sync_upsert.sql: có thì vá thêm, không có thì thôi.
    if position(ins_old in def) = 0 or position(sel_old in def) = 0 then
      raise exception 'fco_admin_catalog_packs đang chạy khác bản mong đợi (thiếu cột fixed_levels — chạy 202611140006_fco_pack_fixed_levels.sql trước), không vá được';
    end if;
    execute replace(replace(replace(def, ins_old, ins_new), sel_old, sel_new), upd_old, upd_new);
  end if;

  def := pg_get_functiondef('public.fco_inv_open(text, text[], integer)'::regprocedure);
  if position('202612010001' in def) = 0 then
    if position(open_old in def) = 0 then raise exception 'fco_inv_open đang chạy khác bản mong đợi, không vá được'; end if;
    execute replace(def, open_old, open_new);
  end if;

  def := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure);
  if position(sell_new in def) = 0 then
    if position(sell_old in def) = 0 then raise exception 'fco_mkt_sell đang chạy khác bản mong đợi (không thấy danh sách mức phiếu), không vá được'; end if;
    execute replace(def, sell_old, sell_new);
  end if;
end;
$$;

commit;
