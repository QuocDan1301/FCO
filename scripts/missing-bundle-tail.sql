
notify pgrst, 'reload schema';
commit;

-- Kiểm tra (chỉ đọc). bao_ve_moi_ngay = 10 · nhay_bac / hoan_lenh_mua / soat_gia / chan_ban_bl = true · gia_the_cu_bale = 1995150 (thang ÷100) · moc_the_cu = giờ VN.
select public.fco_protect_limit() as bao_ve_moi_ngay,
  position('202612230009' in pg_get_functiondef('public.fco_inv_upgrade_core(text, text, text[], integer)'::regprocedure)) > 0 as nhay_bac,
  position('fco_mkt_expire_buys' in pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)) > 0 as hoan_lenh_mua,
  position('fco_mkt_price_check' in pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)) > 0 as soat_gia,
  public.fco_mkt_no_system(5553) and public.fco_mkt_no_system(5654) as chan_ban_bl,
  (select prices[1] from public.fco_mkt_sys_buy where player_id = 4684) as gia_the_cu_bale,
  to_char(to_timestamp(public.fco_mkt_old_cut() / 1000.0) at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') as moc_the_cu;
