-- KIỂM TRA MÁY CHỦ CÒN THIẾU MIGRATION NÀO (từ 01/12/2026 tới 202612260002_fco_feedback.sql).
-- CHỈ ĐỌC: không đổi gì trên máy chủ, chạy lúc nào cũng được. Dán cả file vào SQL Editor của ĐÚNG dự án rồi bấm Run.
-- Cách dò: mỗi file để lại dấu hiệu riêng (dòng mã trong hàm, cột, dòng dữ liệu). Không thấy dấu hiệu = THIẾU, hoặc đã bị file cũ hơn chạy lại đè mất;
-- cả hai trường hợp đều xử lý bằng cách chạy file đó. Chạy theo đúng thứ tự trong kết quả, xong thì chạy lại file kiểm tra này.
-- Không dò được 71 file dưới đây (đã bị file mới hơn thay hẳn, hoặc của sự kiện đã đóng):
--     202612010004_fco_ranked_loss_extra5.sql
--     202612040002_fco_dcss.sql
--     202612040004_fco_dcss_tactics.sql
--     202612040005_fco_dcss_quick_pick.sql
--     202612040006_fco_dcss_wheel.sql
--     202612040007_fco_dcss_cards.sql
--     202612040008_fco_dcss_bp_x45.sql
--     202612040009_fco_dcss_quick_ms_auto.sql
--     202612040010_fco_dcss_draft.sql
--     202612040011_fco_dcss_draft_naruto_tsubasa.sql
--     202612040013_fco_dcss_account_reset.sql
--     202612040014_fco_dcss_draft_bale_ml.sql
--     202612040015_fco_ml_no_system_sale.sql
--     202612040016_fco_dcss_milestones.sql
--     202612040017_fco_dcss_jackpot.sql
--     202612040018_fco_dcss_draft_safe_delete.sql
--     202612040019_fco_dcss_rank.sql
--     202612040020_fco_dcss_history.sql
--     202612040021_fco_dcss_rank_tkl_c5.sql
--     202612040022_fco_dcss_rank_ty26.sql
--     202612050003_fco_ranked_ovr_90.sql
--     202612050006_fco_dcss_ms_quick.sql
--     202612060003_fco_gold_my.sql
--     202612060004_fco_topup_race_t12_rewards.sql
--     202612060005_fco_ranked_bot_easy.sql
--     202612070004_fco_topup_count_today.sql
--     202612070005_fco_my_serial.sql
--     202612090003_fco_itm_messi_ronaldo.sql
--     202612090004_fco_itm_messi_ronaldo_no_system_sale.sql
--     202612090008_fco_goat_pack_prizes.sql
--     202612100001_fco_goat_cell8_itm.sql
--     202612100002_fco_goat_cell4_cell9_packs.sql
--     202612100008_fco_goat_cell3_cell5_50b.sql
--     202612100009_fco_goat_bp_30b.sql
--     202612100010_fco_goat_bp_20b.sql
--     202612100013_fco_goat_bp_15b.sql
--     202612100014_fco_account_reset_events.sql
--     202612100015_fco_goat_reset_all.sql
--     202612100019_fco_goat_all.sql
--     202612100022_fco_goat_open.sql
--     202612100026_fco_dcss_deadline.sql
--     202612100027_fco_db_no_system_sale.sql
--     202612110001_fco_topup_late_1012.sql
--     202612110002_fco_bilac_reopen.sql
--     202612110004_fco_bilac_prizes_v2.sql
--     202612110006_fco_bilac_race_rewards.sql
--     202612120001_fco_ranked_bot_harder.sql
--     202612120003_fco_naruto_system_sale.sql   (đã bị 202612260007 thay: KHÔNG chạy lại)
--     202612120004_fco_gold_db.sql
--     202612130002_fco_topup_gift_count_today.sql
--     202612130006_fco_topup_gift_count_yesterday.sql
--     202612140001_fco_account_tier_topup_fix.sql
--     202612140003_fco_gold_ty26.sql
--     202612140007_fco_mkt_depth_index.sql
--     202612170003_fco_glxh_wheel_prizes.sql
--     202612170005_fco_glxh_wheel_odds.sql
--     202612180004_fco_bilac_hide.sql
--     202612180009_fco_tcss_tier_bp_x3.sql
--     202612180011_fco_tcss_ped_weights.sql
--     202612180012_fco_tcss_tier_bp_x6.sql
--     202612180014_fco_tcss_hide.sql
--     202612180015_fco_tcss_ms450_jva.sql
--     202612190001_fco_tcss_tier_bp_x2.sql
--     202612190004_fco_tcss_reopen.sql
--     202612220001_fco_protect_daily_limit_off.sql
--     202612230005_fco_protect_limit_10.sql
--     202612230006_fco_protect_tier_bonus.sql
--     202612230008_fco_upgrade_leap.sql
--     202612240005_fco_ranked_fifteen_bans.sql
--     202612240016_fco_tcdc_ring_bp_x2.sql
--     202612250005_fco_protect_limit_20.sql
with probe(file, kind, a, b) as (values
  ($q$202612010001_fco_voucher_packs.sql$q$, 'fn', $q$fco_admin_catalog_packs$q$, $q$draft = excluded.draft, draft_size = excluded.draft_size, draft_level = excluded.draft_level, fixed_levels = excluded.fixed_levels, voucher = excluded.voucher;$q$),
  ($q$202612010001_fco_voucher_packs.sql$q$, 'fn', $q$fco_inv_open$q$, $q$d := public.fco_inv_history(d, 'pack', 'Dùng ' || n || ' ' || pk.label, '+' || n || ' phiếu giảm giá thuế ' || pk.voucher || '%');$q$),
  ($q$202612010002_fco_admin_pack_list.sql$q$, 'fn', $q$fco_admin_pack_list$q$, $q$return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop) order by p.name, p.id) from public.fco_cat_packs p), '[]'::jsonb);$q$),
  ($q$202612010003_fco_topup_gift_events.sql$q$, 'fn', $q$fco_admin_topup_event_end$q$, $q$select * into e from public.fco_topup_events where id = p_id and kind = 'fc' for update;$q$),
  ($q$202612010003_fco_topup_gift_events.sql$q$, 'fn', $q$fco_admin_topup_event_save$q$, $q$if exists (select 1 from public.fco_topup_events e where e.kind = 'fc' and e.id is distinct from p_id and e.starts_at < p_ends and p_starts < e.ends_at) then$q$),
  ($q$202612010005_fco_topup_gift_rounds.sql$q$, 'fn', $q$fco_topup_gift_award$q$, $q$and not exists (select 1 from public.fco_topup_gift_claims c where c.user_id = p_uid and c.event_id = e.id and c.round = g.r and c.min_vnd = t.min_vnd)$q$),
  ($q$202612010005_fco_topup_gift_rounds.sql$q$, 'fn', $q$fco_topup_gift_claim$q$, $q$and not exists (select 1 from public.fco_topup_gift_claims c where c.user_id = uid and c.event_id = e.id and c.round = g.r and c.min_vnd = t.min_vnd)$q$),
  ($q$202612020001_fco_topup_race_monthly.sql$q$, 'fn', $q$fco_topup_race_amounts_in$q$, $q$select b.user_id, b.bp::numeric / (select bp_per_fc from public.fco_topup_race where id = 1), b.created_at$q$),
  ($q$202612020001_fco_topup_race_monthly.sql$q$, 'fn', $q$fco_topup_race_rows_in$q$, $q$select a.user_id, a.amount, a.last_at, row_number() over (order by a.amount desc, a.last_at, a.user_id) as rn$q$),
  ($q$202612020002_fco_admin_mfa.sql$q$, 'fn', $q$fco_require_admin$q$, $q$if coalesce(auth.jwt()->>'aal', 'aal1') <> 'aal2' then raise exception 'FCO_ADMIN_MFA' using errcode = '42501'; end if;$q$),
  ($q$202612020003_fco_security_layers.sql$q$, 'fn', $q$fco_ctp_open$q$, $q$or (exists (select 1 from public.fco_admins a where a.user_id = auth.uid()) and coalesce(auth.jwt()->>'aal', '') = 'aal2')$q$),
  ($q$202612020003_fco_security_layers.sql$q$, 'fn', $q$fco_pvp_allowed$q$, $q$else (exists (select 1 from public.fco_admins a where a.user_id = p_uid) and coalesce(auth.jwt()->>'aal', '') = 'aal2') or public.fco_is_sub(p_uid) end$q$),
  ($q$202612020004_fco_ctp_jackpot_full.sql$q$, 'fn', $q$fco_ctp_apply$q$, $q$if reward->>'jackpot' = 'special' then j.pot := 2000; else j.pot := greatest(2000, j.pot - amount); end if;$q$),
  ($q$202612020004_fco_ctp_jackpot_full.sql$q$, 'fn', $q$fco_ctp_play$q$, $q$pot := (public.fco_jackpot_tick()).pot;$q$),
  ($q$202612030001_fco_season_ty26.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 4661 and tier = 'ty26')) as c$q$),
  ($q$202612030002_fco_single_device.sql$q$, 'fn', $q$fco_require_account$q$, $q$FCO_OTHER_DEVICE$q$),
  ($q$202612030002_fco_single_device.sql$q$, 'fn', $q$fco_session_claim$q$, $q$delete from auth.sessions$q$),
  ($q$202612040001_fco_season_ml.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 4684 and tier = 'ml')) as c$q$),
  ($q$202612040003_fco_dcss_more_counts.sql$q$, 'fn', $q$fco_dcss_rules$q$, $q$'prices', '[{"count":1,"price":20},{"count":10,"price":190},{"count":50,"price":900},{"count":100,"price":1800}]'::jsonb,$q$),
  ($q$202612040012_fco_dcss_draft_cap_10b.sql$q$, 'fn', $q$fco_dcss_draft_rules$q$, $q$select '{"cap": 10000000000, "sizes": [10, 8, 7, 5]}'::jsonb$q$),
  ($q$202612050001_fco_el_serial_skip_sub.sql$q$, 'fn', $q$fco_inv_new_card$q$, $q$if exists (select 1 from public.fco_serial_players where player_id = p_player) and not public.fco_is_sub(auth.uid()) then$q$),
  ($q$202612050002_fco_inventory_cap_lineup.sql$q$, 'fn', $q$fco_inv_cap_guard$q$, $q$if n_new - public.fco_inv_lineup_count(new.data) <= 500 then return new; end if;$q$),
  ($q$202612050002_fco_inventory_cap_lineup.sql$q$, 'fn', $q$fco_inv_lineup_count$q$, $q$select coalesce(array_agg(distinct u), '{}') into m from jsonb_array_elements_text(jsonb_path_query_array(p_data->'squad', '$[*] ? (@.type() == "string")')) u;$q$),
  ($q$202612050004_fco_signup_mail.sql$q$, 'fn', $q$fco_gmail_status$q$, $q$select u.email_confirmed_at into confirmed from auth.users u where lower(u.email) = e limit 1;$q$),
  ($q$202612050004_fco_signup_mail.sql$q$, 'fn', $q$fco_signup_prepare$q$, $q$select u.id, u.email, u.email_confirmed_at, u.last_sign_in_at, u.created_at, u.encrypted_password$q$),
  ($q$202612050005_fco_second_pin.sql$q$, 'fn', $q$fco_admin_pin_reset$q$, $q$delete from public.fco_second_pins where user_id = p_user;$q$),
  ($q$202612050005_fco_second_pin.sql$q$, 'fn', $q$fco_pin_set$q$, $q$insert into public.fco_second_pins(user_id, pin_hash) values (uid, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))$q$),
  ($q$202612060001_fco_season_my.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 4685 and tier = 'my')) as c$q$),
  ($q$202612060002_fco_season_my_2.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 4735 and tier = 'my')) as c$q$),
  ($q$202612060006_fco_topup_race_final_total.sql$q$, 'fn', $q$fco_topup_stage_settle$q$, $q$from public.fco_topup_race_rows_in(public.fco_topup_stage_count_from(st.starts_at, st.idx), st.ends_at) r$q$),
  ($q$202612060006_fco_topup_race_final_total.sql$q$, 'fn', $q$fco_topup_top$q$, $q$select a.amount into my_amount from public.fco_topup_race_amounts_in(public.fco_topup_stage_count_from(st.starts_at, st.idx), st.ends_at) a where a.user_id = uid;$q$),
  ($q$202612060007_fco_squad_limit_50.sql$q$, 'fn', $q$fco_inv_lineup_count$q$, $q$return least(50, (select count(distinct c->>'uid')::integer from jsonb_array_elements(p_data->'cards') c$q$),
  ($q$202612070001_fco_penalty_fco.sql$q$, 'fn', $q$fco_penalty_keep$q$, $q$raise exception 'FCO_PENALTY_UPDATE' using errcode = 'P0001';$q$),
  ($q$202612070001_fco_penalty_fco.sql$q$, 'fn', $q$fco_penalty_shoot$q$, $q$raise exception 'FCO_PENALTY_UPDATE' using errcode = 'P0001';$q$),
  ($q$202612070002_fco_penalty_fewer_deflects.sql$q$, 'fn', $q$fco_pk_box$q$, $q$late := 220 + (greatest(1, least(130, p_ref)) - 100) * 1.5;$q$),
  ($q$202701020004_fco_penalty_weak_shots.sql$q$, 'fn', $q$fco_pk_box$q$, $q$.42 * p_weak$q$),
  ($q$202701020004_fco_penalty_weak_shots.sql$q$, 'fn', $q$fco_pk_judge$q$, $q$public.fco_pk_weak(p_shot->>'kind'$q$),
  ($q$202701020005_fco_stat_duel_board.sql$q$, 'fn', $q$fco_rank_round_tick$q$, $q$perform public.fco_duel_close(r.round, r.prizes);$q$),
  ($q$202701020005_fco_stat_duel_board.sql$q$, 'fn', $q$fco_duel_answer$q$, $q$took <= 12000$q$),
  ($q$202701020006_fco_stat_duel_speed.sql$q$, 'fn', $q$fco_duel_answer$q$, $q$(10000 - took) / 100$q$),
  ($q$202612070003_fco_pk_cup.sql$q$, 'fn', $q$fco_pvp_find$q$, $q$if public.fco_pk_cup_of(uid) is not null then raise exception 'FCO_CUP_BUSY' using errcode = 'P0001'; end if;$q$),
  ($q$202612070003_fco_pk_cup.sql$q$, 'fn', $q$fco_pvp_finish$q$, $q$update public.fco_pvp_matches set status = 'done', winner = case when m.mode = 'cup' then case ws when 1 then m.p1 when 2 then m.p2 end else p_winner end,$q$),
  ($q$202612070006_fco_topup_fc_rounds.sql$q$, 'fn', $q$fco_topup_auto_award$q$, $q$from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r) cross join public.fco_topup_tiers t$q$),
  ($q$202612070006_fco_topup_fc_rounds.sql$q$, 'fn', $q$fco_topup_tier_claim$q$, $q$return jsonb_build_object('vnd', t.min_vnd, 'bonus', t.bonus_fc, 'round', r + 1, 'wallet', public.fco_wallet_json(uid));$q$),
  ($q$202612080001_fco_pk_cup_8.sql$q$, 'fn', $q$fco_pk_cup_create$q$, $q$if p_size is null or not (public.fco_pk_cup_rules()->'sizes' @> to_jsonb(p_size)) then raise exception 'FCO_CUP_BAD_SIZE' using errcode = '22023'; end if;$q$),
  ($q$202612090001_fco_season_db.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 4785 and tier = 'db')) as c$q$),
  ($q$202612090002_fco_admin_pin_set.sql$q$, 'fn', $q$fco_admin_pin_set$q$, $q$if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0002'; end if;$q$),
  ($q$202612090005_fco_market_tax_at_claim.sql$q$, 'fn', $q$fco_mkt_fill$q$, $q$case when due then '' else ' · Phí ' || public.fco_inv_num(p_sell.tax) || '%: '$q$),
  ($q$202612090005_fco_market_tax_at_claim.sql$q$, 'fn', $q$fco_mkt_mine$q$, $q$left join lateral (select count(*) as n, sum(bp) filter (where kind = 'sell') as bp, bool_or(kind = 'sell' and tax_due) as due from public.fco_mkt_deliveries$q$),
  ($q$202612090006_fco_goat_spin.sql$q$, 'fn', $q$fco_goat_config$q$, $q$return jsonb_build_object('open', public.fco_goat_open(), 'rules', public.fco_goat_rules(), 'state', public.fco_goat_view(uid));$q$),
  ($q$202612090006_fco_goat_spin.sql$q$, 'fn', $q$fco_goat_open$q$, $q$or (exists (select 1 from public.fco_admins a where a.user_id = auth.uid()) and coalesce(auth.jwt()->>'aal', '') = 'aal2')$q$),
  ($q$202612090007_fco_goat_prizes.sql$q$, 'fn', $q$fco_goat_spin$q$, $q$return jsonb_build_object('cell', cell, 'paid', price, 'done', done, 'round', st.round, 'reward', reward, 'save', granted,$q$),
  ($q$202612100003_fco_goat_weights.sql$q$, 'fn', $q$fco_goat_spin$q$, $q$order by -ln(1 - random()) / greatest(coalesce((rules->'weights'->>c)::numeric, 0), 1e-12) limit 1;$q$),
  ($q$202612100004_fco_goat_no_elimination.sql$q$, 'fn', $q$fco_goat_spin$q$, $q$price := (rules->'prices'->>least(coalesce(cardinality(st.hits), 0), n - 1))::integer;$q$),
  ($q$202612100005_fco_goat_flat_price.sql$q$, 'fn', $q$fco_goat_rules$q$, $q$select jsonb_build_object('cells', 10, 'prices', '[200,200,200,200,200,200,200,200,200,200]'::jsonb,$q$),
  ($q$202612100006_fco_goat_once_cells.sql$q$, 'fn', $q$fco_goat_rules$q$, $q$'once', '[0, 5]'::jsonb)$q$),
  ($q$202612100006_fco_goat_once_cells.sql$q$, 'fn', $q$fco_goat_spin$q$, $q$n integer := (rules->>'cells')::integer; price integer; cell smallint; done boolean; reward jsonb; granted jsonb; once boolean;$q$),
  ($q$202612100007_fco_goat_spin_many.sql$q$, 'fn', $q$fco_goat_spin_many$q$, $q$v_hits smallint[]; v_claimed smallint[]; rnd integer; cells jsonb := '[]'; rewards jsonb := '[]'; got jsonb := '[]'; reward jsonb; granted jsonb;$q$),
  ($q$202612100011_fco_goat_cell10_weight.sql$q$, 'fn', $q$fco_goat_rules$q$, $q$'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 1]'::jsonb,$q$),
  ($q$202612100012_fco_goat_spin_100.sql$q$, 'fn', $q$fco_goat_spin_many$q$, $q$if p_count is null or p_count < 1 or p_count > 100 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;$q$),
  ($q$202612100016_fco_goat_history.sql$q$, 'fn', $q$fco_admin_account_reset$q$, $q$and not exists (select 1 from public.fco_dcss_rank_days r where r.day = p.day and r.settled_at is not null);$q$),
  ($q$202612100016_fco_goat_history.sql$q$, 'fn', $q$fco_goat_spin$q$, $q$perform public.fco_goat_log_add(uid, 1, price, jsonb_build_array(cell), jsonb_build_array(coalesce(reward, 'null'::jsonb)));$q$),
  ($q$202612100017_fco_supreme.sql$q$, 'fn', $q$fco_account_tier$q$, $q$when w.royal_at is not null then 'royal'$q$),
  ($q$202612100017_fco_supreme.sql$q$, 'fn', $q$fco_inv_tax$q$, $q$when 'supreme' then (p_rules->>'marketFee')::double precision * (100 - 90) / 100$q$),
  ($q$202612100018_fco_tier_permanent.sql$q$, 'fn', $q$fco_account_tier$q$, $q$else 'classic' end$q$),
  ($q$202612100018_fco_tier_permanent.sql$q$, 'fn', $q$fco_admin_account_tier$q$, $q$update public.fco_wallets set account_tier = p_tier, account_tier_until = null, tier_renew_checked = null, updated_at = now() where user_id = p_user;$q$),
  ($q$202612100020_fco_account_verify.sql$q$, 'fn', $q$fco_maintenance_state$q$, $q$'paused', exists (select 1 from public.fco_account_pauses p where p.user_id = auth.uid()),$q$),
  ($q$202612100020_fco_account_verify.sql$q$, 'fn', $q$fco_require_user$q$, $q$if not public.fco_verify_ok(uid) then raise exception 'FCO_NOT_VERIFIED' using errcode = 'P0001'; end if;$q$),
  ($q$202612100021_fco_mycard.sql$q$, 'fn', $q$fco_admin_mycard_event$q$, $q$if p_starts is null or (p_ends is not null and p_ends <= p_starts) then raise exception 'Invalid option' using errcode = '22023'; end if;$q$),
  ($q$202612100021_fco_mycard.sql$q$, 'fn', $q$fco_admin_mycard_list$q$, $q$'players', coalesce((select jsonb_agg(r.row || jsonb_build_object('id', r.id, 'name', r.name) order by (r.row ->> 'fc')::bigint desc, r.name)$q$),
  ($q$202612100023_fco_custom_card_nani.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4836)) as c$q$),
  ($q$202612100024_fco_supreme_200k.sql$q$, 'fn', $q$fco_supreme_topup_fc$q$, $q$select 200000::bigint$q$),
  ($q$202612100025_fco_admin_full_tier.sql$q$, 'fn', $q$fco_account_tier$q$, $q$from public.fco_wallets w where w.user_id = p_uid), 'classic') end$q$),
  ($q$202612100028_fco_premium_luxury_topup.sql$q$, 'fn', $q$fco_account_tier$q$, $q$or (w.account_tier = 'premium' and (w.account_tier_until is null or w.account_tier_until > now())) then 'premium'$q$),
  ($q$202612100028_fco_premium_luxury_topup.sql$q$, 'fn', $q$fco_luxury_topup_fc$q$, $q$select 50000::bigint$q$),
  ($q$202612100029_fco_custom_cards_my.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4837)) as c$q$),
  ($q$202612100030_fco_custom_card_sua.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4839)) as c$q$),
  ($q$202612100031_fco_custom_card_faker.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4840)) as c$q$),
  ($q$202612100032_fco_custom_card_ronaldo_ip.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4841)) as c$q$),
  ($q$202612100033_fco_ranked_wage_400.sql$q$, 'fn', $q$fco_ranked_play$q$, $q$if wage_total > 400 then raise exception 'FCO_RANKED_WAGE' using errcode = 'P0001'; end if;$q$),
  ($q$202612110003_fco_bilac_shop.sql$q$, 'fn', $q$fco_bilac_config$q$, $q$'prices', '[{"count":1,"price":20},{"count":10,"price":190},{"count":50,"price":900}]'::jsonb,$q$),
  ($q$202612110003_fco_bilac_shop.sql$q$, 'fn', $q$fco_bilac_shop_buy$q$, $q$return jsonb_build_object('rewards', s.rewards, 'wallet', public.fco_wallet_json(uid), 'save', granted, 'shop', public.fco_bilac_shop_view(uid));$q$),
  ($q$202612110005_fco_bilac_race.sql$q$, 'fn', $q$fco_bilac_race_tick$q$, $q$for t in select p.user_id, p.points, row_number() over (order by p.points desc, p.at, p.user_id)::integer as rn$q$),
  ($q$202612110005_fco_bilac_race.sql$q$, 'fn', $q$fco_bilac_race_top$q$, $q$'mine', (x->>'uid')::uuid = uid, 'effect', public.fco_name_effect((x->>'uid')::uuid), 'club', public.fco_club_logo((x->>'uid')::uuid))$q$),
  ($q$202612110007_fco_bilac_race_rounds.sql$q$, 'fn', $q$fco_bilac_race_tick$q$, $q$perform public.fco_live_post(t.user_id, 'rank_prize', '🏆 Chúc mừng HLV ' || who || ' đạt Top ' || t.rn || ' Đua top Bi Lắc đợt ' || r.round || '!', null);$q$),
  ($q$202612110007_fco_bilac_race_rounds.sql$q$, 'fn', $q$fco_bilac_race_top$q$, $q$out := out || jsonb_build_object('round', r.round, 'startsAt', (extract(epoch from r.starts_at) * 1000)::bigint, 'endsAt', (extract(epoch from r.ends_at) * 1000)::bigint,$q$),
  ($q$202612110008_fco_bilac_jackpot_daily.sql$q$, 'fn', $q$fco_bilac_play$q$, $q$update public.fco_wallets set bilac_points = bilac_points + gained, bilac_jp_at = jp_at, bilac_mini_at = mini_at, bilac_mini_prev = mini_prev where user_id = uid;$q$),
  ($q$202612120002_fco_bilac_ms_quick.sql$q$, 'fn', $q$fco_bilac_claim_many$q$, $q$select 1 k, x->>'pack' s, jsonb_build_object('pack', x->>'pack', 'count', sum(coalesce((x->>'count')::bigint, 1) * c)) r from items where x ? 'pack' group by x->>'pack'$q$),
  ($q$202612130001_fco_bilac_jp_player_first.sql$q$, 'fn', $q$fco_bilac_play$q$, $q$select * into j from public.fco_jackpot where id = 1 for update; /* 202612130001: quỹ như màn hình, bot chưa chạy */$q$),
  ($q$202612130003_fco_custom_card_evra.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4842)) as c$q$),
  ($q$202612130004_fco_custom_card_ronaldo_ip_lb.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4843)) as c$q$),
  ($q$202612130005_fco_custom_card_ti.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4844)) as c$q$),
  ($q$202612130007_fco_custom_card_van_nghia.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4845)) as c$q$),
  ($q$202612130008_fco_custom_card_ozil.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4846)) as c$q$),
  ($q$202612130009_fco_custom_card_mai_chi_nguyen.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4847)) as c$q$),
  ($q$202612130010_fco_custom_card_bao_bao_rw.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4848)) as c$q$),
  ($q$202612130011_fco_special_upgrade_board.sql$q$, 'fn', $q$fco_view_lineup$q$, $q$select t.user_id into target from public.fco_custom_ranks t order by t.best_ovr desc, t.best_at offset p_rank - 1 limit 1;$q$),
  ($q$202612130011_fco_special_upgrade_board.sql$q$, 'fn', $q$fco_custom_leaderboard$q$, $q$'level', t.best_level, 'mine', t.user_id = uid, 'effect', public.fco_name_effect(t.user_id), 'club', public.fco_club_logo(t.user_id)) order by t.best_ovr desc, t.best_at)$q$),
  ($q$202612130012_fco_special_upgrade_board_v2.sql$q$, 'fn', $q$fco_ranks_skip_custom$q$, $q$perform public.fco_custom_rank_record(new.user_id, new.best_player, new.best_level); /* 202612130012: BXH thẻ đặc biệt */$q$),
  ($q$202612140002_fco_custom_card_dau.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4849)) as c$q$),
  ($q$202612140004_fco_custom_card_minhlve.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4850)) as c$q$),
  ($q$202612140005_fco_custom_card_provedel.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4851)) as c$q$),
  ($q$202612140006_fco_custom_card_bao_bao_lw.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4852)) as c$q$),
  ($q$202612140008_fco_mkt_depth_index_rebuild.sql$q$, 'sql', $q$fco_mkt_orders$q$, $q$select to_regclass('public.fco_mkt_orders_closed_sell') is not null as c$q$),
  ($q$202612150001_fco_custom_card_ronalquang.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4853)) as c$q$),
  ($q$202612150002_fco_device_limit_off.sql$q$, 'fn', $q$fco_device_claim$q$, $q$return; -- 202612150002: bỏ giới hạn thiết bị$q$),
  ($q$202612150003_fco_custom_card_camera.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4854)) as c$q$),
  ($q$202612150004_fco_season_pxr.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 4855 and tier = 'pxr')) as c$q$),
  ($q$202612150005_fco_gold_pxr.sql$q$, 'fn', $q$fco_gold_card$q$, $q$if k = '10' and (lv < 10 or coalesce(season, '') not in ('PXR')) then continue; end if;$q$),
  ($q$202612150006_fco_custom_card_van_trong.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4886)) as c$q$),
  ($q$202612150007_fco_custom_card_dwang.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4887)) as c$q$),
  ($q$202612150008_fco_custom_card_wduck.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4888)) as c$q$),
  ($q$202612150009_fco_custom_card_nani_lw.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4889)) as c$q$),
  ($q$202612150010_fco_pxr_serial.sql$q$, 'sql', $q$fco_serial_players$q$, $q$select (exists (select 1 from public.fco_serial_players where player_id = 4855)) as c$q$),
  ($q$202612150011_fco_custom_card_gullit.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4890)) as c$q$),
  ($q$202612160005_fco_custom_card_bao_bao_st.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4891)) as c$q$),
  ($q$202612160006_fco_custom_card_bao_bao_cam.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4892)) as c$q$),
  ($q$202612160007_fco_custom_card_sicon.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4893)) as c$q$),
  ($q$202612160008_fco_custom_card_inzaghi.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4894)) as c$q$),
  ($q$202612160009_fco_custom_card_vu_manh_cuong.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4895)) as c$q$),
  ($q$202612160010_fco_custom_card_tabi.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4896)) as c$q$),
  ($q$202612160011_fco_custom_card_duyzozo12.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4897)) as c$q$),
  ($q$202612160012_fco_custom_card_nhot.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4898)) as c$q$),
  ($q$202612160013_fco_custom_card_n_khai.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4899)) as c$q$),
  ($q$202612160014_fco_mycard_reset_on_use.sql$q$, 'fn', $q$fco_mycard_fc$q$, $q$and l.created_at >= greatest(e.starts_at, coalesce(r.reset_at, e.starts_at))$q$),
  ($q$202612170001_fco_pk_cup_min_humans.sql$q$, 'fn', $q$fco_pk_cup_pay$q$, $q$elsif (select count(*) from public.fco_pk_cup_players p where p.cup_id = c.id and p.user_id is not null and not public.fco_is_sub(p.user_id))$q$),
  ($q$202612170001_fco_pk_cup_min_humans.sql$q$, 'fn', $q$fco_pk_cup_rules$q$, $q$select '{"sizes": [8], "prize": 500, "prizePerDay": 1, "minHumans": 4, "openMinutes": 60, "botGuess": 0.5, "firstKickSeconds": 30}'::jsonb$q$),
  ($q$202612170002_fco_glxh_wheel.sql$q$, 'fn', $q$fco_glxh_wheel_on_win$q$, $q$insert into public.fco_glxh_wheel as w (user_id, spins, earn_day, earned) values (new.user_id, 1, today, 1)$q$),
  ($q$202612170002_fco_glxh_wheel.sql$q$, 'fn', $q$fco_glxh_wheel_spin$q$, $q$if p_count is null or p_count < 1 or p_count > (rules->>'maxSpin')::integer then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;$q$),
  ($q$202612170004_fco_glxh_wheel_history.sql$q$, 'fn', $q$fco_glxh_wheel_spin$q$, $q$perform public.fco_glxh_wheel_log_add(uid, p_count, cells, got);$q$),
  ($q$202612170004_fco_glxh_wheel_history.sql$q$, 'fn', $q$fco_glxh_wheel_history$q$, $q$select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'count', l.count, 'cells', l.cells, 'rewards', l.rewards) order by l.id desc), '[]'::jsonb)$q$),
  ($q$202612170006_fco_glxh_wheel_cap30.sql$q$, 'fn', $q$fco_glxh_wheel_rules$q$, $q$select '{"dailyCap": 30, "maxSpin": 50,$q$),
  ($q$202612170007_fco_glxh_wheel_hide_odds.sql$q$, 'fn', $q$fco_glxh_wheel_state$q$, $q$return public.fco_glxh_wheel_view(uid) || jsonb_build_object('prizes', r->'prizes', 'maxSpin', r->'maxSpin');$q$),
  ($q$202612180001_fco_glxh_wheel_ip_1pct.sql$q$, 'fn', $q$fco_glxh_wheel_rules$q$, $q$"weights": [450, 45, 135, 45, 90, 9, 18, 8]}'::jsonb$q$),
  ($q$202612180002_fco_ranks_top30.sql$q$, 'fn', $q$fco_custom_leaderboard$q$, $q$from (select * from public.fco_custom_ranks order by best_ovr desc, best_at limit 30) t), '[]'::jsonb),$q$),
  ($q$202612180002_fco_ranks_top30.sql$q$, 'fn', $q$fco_leaderboard$q$, $q$from (select * from public.fco_ranks where penalty_best > 0 order by penalty_best desc, penalty_at limit 30) t), '[]'::jsonb),$q$),
  ($q$202612180003_fco_account_reset_boards.sql$q$, 'fn', $q$fco_admin_account_reset$q$, $q$delete from public.fco_ranks where user_id = p_user; perform public.fco_reset_boards(p_user); /* 202612180003: xoá luôn trên mọi BXH */$q$),
  ($q$202612180003_fco_account_reset_boards.sql$q$, 'fn', $q$fco_reset_boards$q$, $q$['fco_bilac_race_round_points', 'at', ' and not exists (select 1 from public.fco_bilac_races r where r.round = t.round and r.settled_at is not null)']];$q$),
  ($q$202612180005_fco_tcss.sql$q$, 'fn', $q$fco_tcss_choose$q$, $q$out := public.fco_tcss_settle(uid, st.pending->'sets'->p_set, false, coalesce(st.pending->>'title', 'Tuyển chọn siêu sao · Thẻ cơ hội'));$q$),
  ($q$202612180005_fco_tcss.sql$q$, 'fn', $q$fco_tcss_claim$q$, $q$uid uuid := public.fco_require_user(); st public.fco_tcss_players; data jsonb := public.fco_tcss_data(); rnd integer := (data->>'round')::integer;$q$),
  ($q$202612180006_fco_tcss_wheel_claim.sql$q$, 'fn', $q$fco_tcss_view$q$, $q$'reached', public.fco_tcss_wheel_reached(coalesce(s.paid_plays, 0)), 'claimed', to_jsonb(coalesce(s.wheel_claimed, '{}'::integer[]))),$q$),
  ($q$202612180006_fco_tcss_wheel_claim.sql$q$, 'fn', $q$fco_tcss_wheel$q$, $q$if public.fco_tcss_wheel_spins(st.wheel_claimed) - st.wheel_used < p_count then raise exception 'FCO_TCSS_NO_SPIN' using errcode = 'P0001'; end if;$q$),
  ($q$202612180007_fco_tcss_auto_claim.sql$q$, 'fn', $q$fco_tcss_choose$q$, $q$return jsonb_build_object('plays', out->'shots', 'points', out->'points', 'save', out->'save', 'auto', out->'auto',$q$),
  ($q$202612180007_fco_tcss_auto_claim.sql$q$, 'fn', $q$fco_tcss_play$q$, $q$return jsonb_build_object('plays', out->'shots', 'points', out->'points', 'paid', price, 'save', out->'save', 'auto', out->'auto',$q$),
  ($q$202612180008_fco_tcss_ms_quick.sql$q$, 'fn', $q$fco_tcss_claim_many$q$, $q$update public.fco_tcss_players set ms = ms || jsonb_build_object(p_points::text, coalesce((ms->>p_points::text)::integer, 0) + n), updated_at = now() where user_id = uid;$q$),
  ($q$202612180010_fco_account_reset_safe.sql$q$, 'fn', $q$fco_admin_account_reset$q$, $q$if to_regclass('public.fco_ctp_race_points') is not null then delete from public.fco_ctp_race_points where user_id = p_user; end if;$q$),
  ($q$202612180013_fco_tcss_ped_weights_2.sql$q$, 'fn', $q$fco_tcss_rules$q$, $q$"pedWeights": {"yellow": 1, "green": 2, "blue": 4, "orange": 10, "cyan": 23, "pink": 60},$q$),
  ($q$202612190002_fco_tcss_free_quick.sql$q$, 'fn', $q$fco_tcss_play$q$, $q$if st.free < p_count then raise exception 'FCO_TCSS_NO_FREE' using errcode = 'P0001'; end if;$q$),
  ($q$202612190003_fco_tcss_mission_10.sql$q$, 'fn', $q$fco_tcss_sync$q$, $q$update public.fco_tcss_players set free = free + 10, free_day = today, updated_at = now() where user_id = p_uid; -- 10 lượt (202612190003)$q$),
  ($q$202612190005_fco_tcss_race.sql$q$, 'fn', $q$fco_tcss_race_tick$q$, $q$perform public.fco_live_post(t.user_id, 'rank_prize', '🏆 Chúc mừng HLV ' || who || ' đạt Top ' || t.rn || ' Đua top Tuyển chọn siêu sao đợt ' || r.round || '!', null);$q$),
  ($q$202612190005_fco_tcss_race.sql$q$, 'fn', $q$fco_tcss_race_top$q$, $q$out := out || jsonb_build_object('round', r.round, 'startsAt', (extract(epoch from r.starts_at) * 1000)::bigint, 'endsAt', (extract(epoch from r.ends_at) * 1000)::bigint,$q$),
  ($q$202612190006_fco_tcss_race_rewards.sql$q$, 'sql', $q$fco_tcss_race_rewards$q$, $q$select ((select count(*) from public.fco_tcss_race_rewards) >= 10) as c$q$),
  ($q$202612190007_fco_tcss_shop_points.sql$q$, 'fn', $q$fco_tcss_shop$q$, $q$update public.fco_tcss_players set shop = shop || p_item, updated_at = now() where user_id = uid;$q$),
  ($q$202612190008_fco_custom_card_khoi_nguyen.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4900)) as c$q$),
  ($q$202612190009_fco_custom_card_sully.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4901)) as c$q$),
  ($q$202612190010_fco_custom_card_trieu_van.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4902)) as c$q$),
  ($q$202612190011_fco_custom_card_hndzai.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4903)) as c$q$),
  ($q$202612190012_fco_custom_card_miu.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4904)) as c$q$),
  ($q$202612190013_fco_custom_card_kem.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4905)) as c$q$),
  ($q$202612190014_fco_custom_card_an.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4906)) as c$q$),
  ($q$202612190015_fco_custom_card_waguri.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4907)) as c$q$),
  ($q$202612190016_fco_custom_card_bao_bao_cm.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4908)) as c$q$),
  ($q$202612190017_fco_custom_card_bao_bao_cm2.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4909)) as c$q$),
  ($q$202612190018_fco_custom_card_bao_bao_cb.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4910)) as c$q$),
  ($q$202612190019_fco_custom_card_bao_bao_cam2.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4911)) as c$q$),
  ($q$202612190020_fco_custom_card_bao_bao_gk.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4912)) as c$q$),
  ($q$202612190021_fco_custom_card_athu.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4913)) as c$q$),
  ($q$202612200001_fco_topup_fc_user_reset.sql$q$, 'fn', $q$fco_topup_auto_award$q$, $q$and not exists (select 1 from public.fco_topup_tier_claims c where c.user_id = p_uid and c.event_id = e.id and c.round = b + g.r and c.min_vnd = t.min_vnd)$q$),
  ($q$202612200001_fco_topup_fc_user_reset.sql$q$, 'fn', $q$fco_topup_tier_claim$q$, $q$where g.r * cyc + t.min_vnd <= total and not public.fco_topup_tier_taken(uid, e, b + g.r, t.min_vnd)$q$),
  ($q$202612200002_fco_tcss_draft_uncapped.sql$q$, 'fn', $q$fco_tcss_draft$q$, $q$select coalesce(sum(price) filter (where not uncapped), 0), sum(1.0 / price) into total, inv_sum from _tcss_draft;$q$),
  ($q$202612200003_fco_glxh_balance.sql$q$, 'fn', $q$fco_rank_round_tick$q$, $q$perform public.fco_ranked_settle_due(r.round, r.ends_at); -- 202612200003: trận bắt đầu trước giờ chốt tính vào vòng này$q$),
  ($q$202612200003_fco_glxh_balance.sql$q$, 'fn', $q$fco_ranked_play$q$, $q$d_ovr double precision; gm integer; go integer; goals jsonb := '[]'; scorer integer; assist integer; seed integer := floor(random() * 2147483647)::integer;$q$),
  ($q$202612200004_fco_custom_card_cu_emm.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4914)) as c$q$),
  ($q$202612200005_fco_custom_card_costacurta.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4915)) as c$q$),
  ($q$202612200006_fco_custom_card_doraemon.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4916)) as c$q$),
  ($q$202612200007_fco_custom_card_phan_dinh_tung.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4917)) as c$q$),
  ($q$202612200008_fco_custom_card_candy.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4918)) as c$q$),
  ($q$202612200009_fco_custom_card_n_tungr.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4919)) as c$q$),
  ($q$202612200010_fco_custom_card_chip.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4920)) as c$q$),
  ($q$202612200011_fco_custom_card_thanhh.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4921)) as c$q$),
  ($q$202612200012_fco_custom_card_truong_con.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4922)) as c$q$),
  ($q$202612200013_fco_custom_card_nha_vy.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 4923)) as c$q$),
  ($q$202612210001_fco_trait_picks.sql$q$, 'fn', $q$fco_game_saves_pick_clean$q$, $q$if new.data is not null and jsonb_path_exists(new.data, '$.cards[*].pick') then new.data := public.fco_pick_clean(new.data); end if;$q$),
  ($q$202612210001_fco_trait_picks.sql$q$, 'fn', $q$fco_inv_pick$q$, $q$select coalesce(jsonb_agg(case when c->>'uid' = p_uid then fixed else c end order by o), '[]') into cards from jsonb_array_elements(d->'cards') with ordinality x(c, o);$q$),
  ($q$202612210002_fco_tcss_draft_itm.sql$q$, 'sql', $q$fco_tcss_draft_pool$q$, $q$select (exists (select 1 from public.fco_tcss_draft_pool where player_id = 4834)) as c$q$),
  ($q$202612210003_fco_protect_daily_limit.sql$q$, 'fn', $q$fco_inv_upgrade_core$q$, $q$on conflict (user_id) do update set best_ovr = excluded.best_ovr, best_player = excluded.best_player, best_level = excluded.best_level, best_at = excluded.best_at$q$),
  ($q$202612220002_fco_bp_div32.sql$q$, 'sql', $q$fco_bp_rescales$q$, $q$select (exists (select 1 from public.fco_bp_rescales where key = 'div32')) as c$q$),
  ($q$202612220003_fco_mkt_no_system_high_group.sql$q$, 'fn', $q$fco_mkt_sys_offer$q$, $q$if p_level >= 14 or (coalesce(g, 0) = 3 and p_level >= 5$q$),
  ($q$202612220004_fco_protect_daily_counter.sql$q$, 'fn', $q$fco_inv_upgrade_core$q$, $q$on conflict (user_id) do update set best_ovr = excluded.best_ovr, best_player = excluded.best_player, best_level = excluded.best_level, best_at = excluded.best_at$q$),
  ($q$202612220004_fco_season_ucl25.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 4924 and tier = 'ucl25')) as c$q$),
  ($q$202612220005_fco_upgrade_rates.sql$q$, 'fn', $q$fco_inv_check$q$, $q$c.rules := jsonb_set(c.rules, array['chances', (r.level - 1)::text], to_jsonb(r.chance), false);$q$),
  ($q$202612220005_fco_upgrade_rates.sql$q$, 'fn', $q$fco_admin_upgrade_rates$q$, $q$if k !~ '^[0-9]{1,2}$' or k::integer < 14 or k::integer > coalesce(max_level, 0) then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;$q$),
  ($q$202612220006_fco_upgrade_boost_100.sql$q$, 'fn', $q$fco_admin_upgrade_boost$q$, $q$if p_factor < 0 or p_factor > 100 then raise exception 'FCO_BAD_AMOUNT' using errcode = '22023'; end if;$q$),
  ($q$202612220007_fco_season_fac.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 5285 and tier = 'fac')) as c$q$),
  ($q$202612220008_fco_gold_14.sql$q$, 'fn', $q$fco_gold_card$q$, $q$foreach k in array array['14', '11', '10', '7', '5'] loop$q$),
  ($q$202612220008_fco_gold_14.sql$q$, 'fn', $q$fco_inv_gold$q$, $q$if p_slot is null or p_slot not in ('5', '7', '10', '11', '14') then raise exception 'FCO_GOLD_SLOT' using errcode = '22023'; end if;$q$),
  ($q$202612220009_fco_season_ty26n.sql$q$, 'sql', $q$fco_player_tiers$q$, $q$select (exists (select 1 from public.fco_player_tiers where player_id = 5476 and tier = 'ty26n')) as c$q$),
  ($q$202612230001_fco_mkt_sys_buy_old_price.sql$q$, 'fn', $q$fco_mkt_sell$q$, $q$|| case when took > 0 then ' · Hệ thống mua ngay ' || took || ' thẻ' else '' end || ' · BP chờ nhận ở Lịch sử chuyển nhượng');$q$),
  ($q$202612230001_fco_mkt_sys_buy_old_price.sql$q$, 'fn', $q$fco_mkt_system_take$q$, $q$at bigint := least(r.price, case when ref > 0 then ref end, case when old > 0 then old end);$q$),
  ($q$202612230002_fco_mkt_hold_sell.sql$q$, 'fn', $q$fco_mkt_sell$q$, $q$if public.fco_is_sub(uid) then raise exception 'FCO_SUB_MARKET' using errcode = 'P0001'; end if;$q$),
  ($q$202612230002_fco_mkt_hold_sell.sql$q$, 'fn', $q$fco_mkt_settle$q$, $q$for r in select * from public.fco_mkt_orders where status = 'open' and side = 'sell' and not hold$q$),
  ($q$202612230003_fco_mkt_old_cards_system_only.sql$q$, 'fn', $q$fco_mkt_sell$q$, $q$elsif false and exists (select 1 from public.fco_mkt_sys_buy sb where sb.player_id = o.player_id) then$q$),
  ($q$202612230003_fco_mkt_old_cards_system_only.sql$q$, 'fn', $q$fco_mkt_system_take$q$, $q$old bigint := case when public.fco_mkt_old_card(r.card) then (select b.prices[r.level] from public.fco_mkt_sys_buy b where b.player_id = r.player_id) end;$q$),
  ($q$202612230004_fco_imperial.sql$q$, 'fn', $q$fco_account_tier$q$, $q$select case when exists (select 1 from public.fco_admins a where a.user_id = p_uid) then 'imperial'$q$),
  ($q$202612230004_fco_imperial.sql$q$, 'fn', $q$fco_inv_tax$q$, $q$when 'imperial' then (p_rules->>'marketFee')::double precision * (100 - 95) / 100$q$),
  ($q$202612230007_fco_ranked_gold_traits.sql$q$, 'fn', $q$fco_admin_catalog_players$q$, $q$wage = excluded.wage, pos = excluded.pos, positions = excluded.positions, clubs = excluded.clubs, nation = excluded.nation, season = excluded.season, grp = excluded.grp,$q$),
  ($q$202612230007_fco_ranked_gold_traits.sql$q$, 'fn', $q$fco_ranked_odds$q$, $q$select o.win, o.draw, o.loss from public.fco_ranked_odds(p_d, p_edge, p_bot, p_tier, 0::double precision) o$q$),
  ($q$202612230009_fco_upgrade_leap_clone.sql$q$, 'fn', $q$fco_upgrade_leap$q$, $q$select case when coalesce(p_clone, false) and p_level between 1 and 5 and random() < .05 then 2 else 1 end;$q$),
  ($q$202612230010_fco_ranked_real_stats.sql$q$, 'fn', $q$fco_admin_catalog_players$q$, $q$insert into public.fco_cat_players_next(id, name, ovrs, prices, fixed, insurance, wage, pos, positions, clubs, nation, season, grp, gold, st)$q$),
  ($q$202612230010_fco_ranked_real_stats.sql$q$, 'fn', $q$fco_slot_rating$q$, $q$return jsonb_build_object('att', p_ovr + offs[1], 'cre', p_ovr + offs[2], 'def', p_ovr + offs[3], 'pace', p_ovr + offs[4], 'gk', p_ovr + offs[5]);$q$),
  ($q$202612230011_fco_season_bluelock.sql$q$, 'fn', $q$fco_gold_card$q$, $q$'26TY', 'PXR', 'BL'$q$),
  ($q$202612240001_fco_upgrade_log.sql$q$, 'fn', $q$fco_upgrade_log_add$q$, $q$values (p_uid, p_player, p_from, p_to, coalesce(p_success, false), coalesce(p_shielded, false), p_restored is not null and not coalesce(p_success, false),$q$),
  ($q$202612240002_fco_ranked_tier_prizes.sql$q$, 'sql', $q$fco_ranked_tier_prizes$q$, $q$select (exists (select 1 from public.fco_ranked_tier_prizes where tier = 'legend' and fc = 3000)) as c$q$),
  ($q$202612240003_fco_ranked_weekly.sql$q$, 'fn', $q$fco_live_ranked_top$q$, $q$perform public.fco_live_post(new.user_id, 'top:' || new.board, '👑 HLV ' || public.fco_public_name(new.user_id) || ' lên Top 1 BXH GLXH'$q$),
  ($q$202612240003_fco_ranked_weekly.sql$q$, 'fn', $q$fco_rank_round_tick$q$, $q$where x.board = v_board and x.wins + x.draws + x.losses > 0 and coalesce(u.banned_until, '-infinity') < now()$q$),
  ($q$202612240004_fco_ranked_ten_bans.sql$q$, 'fn', $q$fco_ranked_bans_now$q$, $q$if cardinality(bans) <> target then raise exception 'FCO_RANKED_BANS_UNAVAILABLE'; end if;$q$),
  ($q$202612240006_fco_ranked_twenty_bans.sql$q$, 'fn', $q$fco_ranked_bans_now$q$, $q$target constant integer := 20;$q$),
  ($q$202612240007_fco_ranked_v2_name.sql$q$, 'fn', $q$fco_live_ranked_top$q$, $q$|| case when new.board = 'weekly' then ' 2.0' else '' end || ' (' || new.points || ' điểm)!', interval '6 hours');$q$),
  ($q$202612240008_fco_rank_top5_prizes.sql$q$, 'fn', $q$fco_rank_round_tick$q$, $q$order by x.points desc, x.updated_at, x.user_id limit 5 loop$q$),
  ($q$202612240009_fco_pack_odds.sql$q$, 'fn', $q$fco_inv_open$q$, $q$stock bigint; n integer; total integer := 0; fresh jsonb; all_cards jsonb := '[]'; first_pack text; card jsonb; k integer; odds jsonb;$q$),
  ($q$202612240009_fco_pack_odds.sql$q$, 'fn', $q$fco_inv_open_draft$q$, $q$fresh := fresh || jsonb_build_array(public.fco_inv_new_card(p_players[1 + least(size - 1, public.fco_secure_int(size)::integer)], pk.draft_level));$q$),
  ($q$202612240010_fco_custom_protect_fee.sql$q$, 'fn', $q$fco_inv_upgrade_core$q$, $q$price := public.fco_protect_price(rules, t_player, t_level); /* 202612240010: thẻ riêng trả phí theo giá tham chiếu */$q$),
  ($q$202612240011_fco_tcss_end.sql$q$, 'sql', $q$fco_tcss_players$q$, $q$select not coalesce((select bool_or(has_function_privilege('authenticated', p.oid, 'execute')) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'fco_tcss_play'), false) as c$q$),
  ($q$202612240012_fco_tcdc.sql$q$, 'fn', $q$fco_admin_account_reset$q$, $q$/* 202612240012: Thăng cấp đỉnh cao */ delete from public.fco_tcdc_players where user_id = p_user; delete from public.fco_tcdc_log where user_id = p_user;$q$),
  ($q$202612240012_fco_tcdc.sql$q$, 'fn', $q$fco_tcdc_auto_claim$q$, $q$s := public.fco_tcdc_give(p_uid, rewards, 'Thăng cấp đỉnh cao · Quà lên cấp ' || lv, 'accum', jsonb_build_object('stage', lv, 'rewards', rewards));$q$),
  ($q$202612240013_fco_squad_board_refresh.sql$q$, 'fn', $q$fco_leaderboard$q$, $q$perform public.fco_squad_board_refresh(); /* 202612240013 */ select * into me from public.fco_ranks where user_id = uid;$q$),
  ($q$202612240013_fco_squad_board_refresh.sql$q$, 'fn', $q$fco_squad_value$q$, $q$if d is null or jsonb_typeof(d->'lineups') is distinct from 'object' or jsonb_typeof(d->'lineups'->'sets') is distinct from 'array' then return 0; end if;$q$),
  ($q$202612240014_fco_mkt_stale_buys.sql$q$, 'fn', $q$fco_mkt_settle$q$, $q$perform public.fco_mkt_price_check();$q$),
  ($q$202612240014_fco_mkt_stale_buys.sql$q$, 'fn', $q$fco_mkt_drop_stale_buys$q$, $q$c as (update public.fco_mkt_orders o set status = 'cancelled', closed_at = now() from l where o.id = l.id returning o.id, o.user_id, o.player_id, o.level, o.price)$q$),
  ($q$202612240015_fco_bp_div100.sql$q$, 'sql', $q$fco_bp_rescales$q$, $q$select (exists (select 1 from public.fco_bp_rescales where key = 'div100')) as c$q$),
  ($q$202612240017_fco_tcdc_ms_bp_x2.sql$q$, 'fn', $q$fco_tcdc_data$q$, $q$,"once":false,"options":[[{"pack":"tdm-10","count":1},{"bp":10000000}]]},{"points":25,"once":false,"options":[[{"pack":"$q$),
  ($q$202612240018_fco_tcdc_points.sql$q$, 'fn', $q$fco_tcdc_rules$q$, $q$"slotWeights": [60, 0, 110, 240, 700, 1650, 3620, 3620],$q$),
  ($q$202612240019_fco_tcdc_one_jackpot.sql$q$, 'fn', $q$fco_tcdc_roll$q$, $q$gain := (jr->>'miniPoints')::integer; mini := false; sp := false;$q$),
  ($q$202612240020_fco_jackpot_faster.sql$q$, 'fn', $q$fco_jackpot_tick$q$, $q$gain := case when j.speed > 0 then 120 + floor(random() * 161)::int else 60 + floor(random() * 61)::int end;$q$),
  ($q$202612240021_fco_custom_min_bar.sql$q$, 'fn', $q$fco_inv_upgrade_core$q$, $q$if energy < 20 and exists (select 1 from public.fco_custom_cards c where c.player_id = t_player) then raise exception 'FCO_MIN_BARS' using errcode = 'P0001'; end if;$q$),
  ($q$202612240022_fco_ranked_price_shift.sql$q$, 'fn', $q$fco_ranked_odds$q$, $q$tr constant double precision := least(3, greatest(-3, coalesce(p_trait, 0)));$q$),
  ($q$202612240022_fco_ranked_price_shift.sql$q$, 'fn', $q$fco_ranked_score$q$, $q$ee constant double precision := coalesce(p_edge, 0) + 4 * least(3, greatest(-3, coalesce(p_trait, 0)));$q$),
  ($q$202612240025_fco_mkt_buys_expire.sql$q$, 'fn', $q$fco_mkt_settle$q$, $q$perform public.fco_mkt_expire_buys();$q$),
  ($q$202612240027_fco_tcdc_race.sql$q$, 'fn', $q$fco_tcdc_race_tick$q$, $q$if (select count(*) from public.fco_tcdc_race_rewards where jsonb_array_length(rewards) > 0) <$q$),
  ($q$202612240028_fco_tcdc_race_rewards.sql$q$, 'sql', $q$fco_tcdc_race_rewards$q$, $q$select (select count(*) >= 10 from public.fco_tcdc_race_rewards where rewards::text like '%tdt-%') as c$q$),
  ($q$202612240029_fco_change_password.sql$q$, 'fn', $q$fco_change_password$q$, $q$update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), updated_at = now() where id = uid;$q$),
  ($q$202612240030_fco_session_pages.sql$q$, 'fn', $q$fco_require_account$q$, $q$FCO_PAGE_SESSION$q$),
  ($q$202612240030_fco_session_pages.sql$q$, 'fn', $q$fco_session_claim$q$, $q$fco_session_marks$q$),
  ($q$202612240030_fco_session_pages.sql$q$, 'fn', $q$fco_session_superseded$q$, $q$fco_session_status$q$),
  ($q$202612250001_fco_tcdc_chance_jackpot.sql$q$, 'fn', $q$fco_tcdc_roll$q$, $q$amount := pot / 10; pot := greatest((jr->>'reset')::bigint, pot - amount);$q$),
  ($q$202612250001_fco_tcdc_chance_jackpot.sql$q$, 'fn', $q$fco_tcdc_settle$q$, $q$if not p_contrib then$q$),
  ($q$202612250002_fco_session_pages_fix.sql$q$, 'fn', $q$fco_session_claim$q$, $q$if public.fco_page_origin() then return$q$),
  ($q$202612250002_fco_session_pages_fix.sql$q$, 'fn', $q$fco_session_page$q$, $q$if public.fco_page_origin() then update$q$),
  ($q$202612250002_fco_session_pages_fix.sql$q$, 'fn', $q$fco_require_account$q$, $q$FCO_PAGE_SESSION$q$),
  ($q$202612250003_fco_mycard_requests.sql$q$, 'fn', $q$fco_mycard_row$q$, $q$'requests', public.fco_mycard_requests_of(p_uid)$q$),
  ($q$202612250003_fco_mycard_requests.sql$q$, 'fn', $q$fco_mycard_submit$q$, $q$FCO_MYCARD_NO_TURN$q$),
  ($q$202612250003_fco_mycard_requests.sql$q$, 'fn', $q$fco_admin_mycard_return$q$, $q$FCO_MYCARD_CLOSED$q$),
  ($q$202612250003_fco_mycard_requests.sql$q$, 'fn', $q$fco_admin_mycard_use$q$, $q$and status = 'done' and closed_at = used;$q$),
  ($q$202612250004_fco_mycard_team_color.sql$q$, 'fn', $q$fco_mycard_row$q$, $q$'teamColor', true$q$),
  ($q$202612250004_fco_mycard_team_color.sql$q$, 'fn', $q$fco_mycard_submit$q$, $q$club = v_club, nation = v_nation$q$),
  ($q$202612250006_fco_ranked_ovr_favor.sql$q$, 'fn', $q$fco_ranked_odds$q$, $q$abs(p_d) + greatest(-1, (.25 *$q$),
  ($q$202612250007_fco_ranked_ovr_favor_2.sql$q$, 'fn', $q$fco_ranked_odds$q$, $q$array[.65, .78, .87, .95, .98]$q$),
  ($q$202612250008_fco_anniv_names.sql$q$, 'fn', $q$fco_anniv_send$q$, $q$FCO_ANNIV_DUP$q$),
  ($q$202612250008_fco_anniv_names.sql$q$, 'fn', $q$fco_admin_anniv_toggle$q$, $q$fco_anniv_config$q$),
  ($q$202612260001_fco_save_settings_guard.sql$q$, 'fn', $q$fco_game_saves_settings_clean$q$, $q$'save_probe'$q$),
  ($q$202612260002_fco_feedback.sql$q$, 'fn', $q$fco_feedback_send$q$, $q$FCO_FEEDBACK_LIMIT$q$),
  ($q$202612260002_fco_feedback.sql$q$, 'fn', $q$fco_admin_feedback_seen$q$, $q$FCO_FEEDBACK_GONE$q$),
  ($q$202612260004_fco_mkt_old_cards_to_players.sql$q$, 'fn', $q$fco_mkt_sell$q$, $q$fco_mkt_old_price$q$),
  ($q$202612260004_fco_mkt_old_cards_to_players.sql$q$, 'fn', $q$fco_mkt_fill$q$, $q$fco_mkt_old_price$q$),
  ($q$202612260005_fco_inv_open_room.sql$q$, 'fn', $q$fco_inv_open$q$, $q$fco_inv_room$q$),
  ($q$202612260005_fco_inv_open_room.sql$q$, 'fn', $q$fco_inv_no_cap$q$, $q$fco_inv_cap_free$q$),
  ($q$202612260007_fco_naruto_system_sale_133.sql$q$, 'fn', $q$fco_mkt_sys_offer$q$, $q$and not (p_player between 4346 and 4386)) then return null$q$),
  ($q$202612260007_fco_naruto_system_sale_133.sql$q$, 'sql', $q$fco_mkt_no_system$q$, $q$select (count(*) = 5) as c from public.fco_mkt_no_system where label like 'NARUTO_'$q$),
  ($q$202612260008_fco_custom_card_florentino_perez.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5655)) as c$q$),
  ($q$202612260009_fco_custom_card_banh_bao.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5656)) as c$q$),
  ($q$202612260010_fco_custom_card_r_gullit.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5657)) as c$q$),
  ($q$202612260011_fco_custom_card_hoang_bao.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5658)) as c$q$),
  ($q$202612260012_fco_custom_card_patrick.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5659)) as c$q$),
  ($q$202612260013_fco_custom_card_mohamed_thanhkha.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5660)) as c$q$),
  ($q$202612260014_fco_custom_card_gwen.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5661)) as c$q$),
  ($q$202612260015_fco_custom_card_ahri.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5662)) as c$q$),
  ($q$202612260016_fco_custom_card_luu_quoc_anh.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5663)) as c$q$),
  ($q$202612260017_fco_mycard_universal_136.sql$q$, 'fn', $q$fco_mycard_submit$q$, $q$top := 136;$q$),
  ($q$202612260018_fco_custom_card_duc_cris.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5664)) as c$q$),
  ($q$202612260019_fco_custom_card_tran_binh_prime.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5665)) as c$q$),
  ($q$202612260020_fco_custom_card_mck.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5666)) as c$q$),
  ($q$202612260021_fco_custom_card_lelouch.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5667)) as c$q$),
  ($q$202612260022_fco_custom_card_dyadia.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5668)) as c$q$),
  ($q$202612270001_fco_custom_card_phung_khanh_linh.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5669)) as c$q$),
  ($q$202612270002_fco_custom_card_keria.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5670)) as c$q$),
  ($q$202612270003_fco_custom_card_van_trong_lw.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5671)) as c$q$),
  ($q$202612270004_fco_custom_card_su_tu_nha.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5672)) as c$q$),
  ($q$202612270010_fco_custom_card_g_muller.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5673)) as c$q$),
  ($q$202612270014_fco_custom_card_michu.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5674)) as c$q$),
  ($q$202612270015_fco_custom_card_tran_ha_linh.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5675)) as c$q$),
  ($q$202612270016_fco_custom_card_p_cam.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5676)) as c$q$),
  ($q$202612270017_fco_custom_card_nobita.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5677)) as c$q$),
  ($q$202612270018_fco_custom_card_cha_gia.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5678)) as c$q$),
  ($q$202612270019_fco_custom_card_e_cambiasso.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5679)) as c$q$),
  ($q$202612270020_fco_custom_card_gia_cat_luong.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5680)) as c$q$),
  ($q$202612270021_fco_custom_card_acheron.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5681)) as c$q$),
  ($q$202612290004_fco_custom_card_garnacho.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5682)) as c$q$),
  ($q$202612290005_fco_custom_card_truc_linh.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5683)) as c$q$),
  ($q$202612290006_fco_custom_card_tlinh.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5684)) as c$q$),
  ($q$202612290007_fco_custom_card_wxrdie.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5685)) as c$q$),
  ($q$202612290008_fco_custom_card_khai.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5686)) as c$q$),
  ($q$202612290009_fco_custom_card_lunin.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5687)) as c$q$),
  ($q$202612290010_fco_custom_card_quoc_diu.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5688)) as c$q$),
  ($q$202612290011_fco_custom_card_x_dao.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5689)) as c$q$),
  ($q$202612290012_fco_custom_card_chang_beo_mien_tay.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5690)) as c$q$),
  ($q$202612290013_fco_custom_card_a_long.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5691)) as c$q$),
  ($q$202612290014_fco_custom_card_giang_ca_thot.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5692)) as c$q$),
  ($q$202612300018_fco_custom_card_r_james.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5693)) as c$q$),
  ($q$202612300001_fco_tfc.sql$q$, 'fn', $q$fco_tfc_exchange$q$, $q$fco_apply_tfc$q$),
  ($q$202612300001_fco_tfc.sql$q$, 'fn', $q$fco_wallet_json$q$, $q$w.tfc$q$),
  ($q$202612300002_fco_album_tfc.sql$q$, 'fn', $q$fco_album_buy$q$, $q$fco_apply_tfc$q$),
  ($q$202612300002_fco_album_tfc.sql$q$, 'fn', $q$fco_album_view$q$, $q$d.tfc$q$),
  ($q$202612300005_fco_album_catalog.sql$q$, 'sql', $q$fco_album_pages$q$, $q$select (exists (select 1 from public.fco_album_pages where id = 'beyond-legends' and reward in ('[{"fc":50000}]', '[{"fc":70000}]')) and (select count(*) from public.fco_album_cards where image like '/collection-3d/%.webp') = 465 and exists (select 1 from pg_tables where schemaname = 'storage' and tablename = 'buckets')) as c$q$),
  ($q$private/album-secret/so-suu-tam-secret.sql (file riêng trên máy, chạy sau 202612300005)$q$, 'sql', $q$fco_album_cards$q$, $q$select ((select count(*) from public.fco_album_cards where rarity = 6 and image like '/storage/album-secret/%') = 5) as c$q$),
  ($q$202612300012_fco_album_odds_secret.sql (thay 202612300007)$q$, 'sql', $q$fco_album_config$q$, $q$select (exists (select 1 from public.fco_album_config where id = 1 and rules->'odds'->>5 = '0.02')) as c$q$),
  ($q$202612300010_fco_album_rewards_secret_50k.sql (thay 202612300008)$q$, 'sql', $q$fco_album_pages$q$, $q$select (exists (select 1 from public.fco_album_pages where id = 'beyond-legends' and reward = '[{"fc":50000}]') and exists (select 1 from public.fco_album_pages where id = 'world-champions' and reward = '[{"fc":10000}]')) as c$q$),
  ($q$202612300009_fco_album_mission_ranked.sql$q$, 'fn', $q$fco_album_claim_pack$q$, $q$array_fill(p_source$q$),
  ($q$202612300011_fco_album_mission_ranked_5.sql$q$, 'sql', $q$fco_album_config$q$, $q$select (exists (select 1 from public.fco_album_config where id = 1 and rules->'missions' @> '[{"id":"play10","max":5}]')) as c$q$),
  ($q$202612300006_fco_album_gear.sql$q$, 'fn', $q$fco_ranked_play$q$, $q$fco_album_gear_bonus$q$),
  ($q$202612300014_fco_album_open.sql$q$, 'sql', $q$fco_album_config$q$, $q$select (exists (select 1 from public.fco_album_config where id = 1 and open)) as c$q$),
  ($q$202612300015_fco_album_gear_repair.sql$q$, 'fn', $q$fco_album_view$q$, $q$public.fco_album_fit(a.id)$q$),
  ($q$202612300016_fco_album_trade_5.sql$q$, 'sql', $q$fco_album_config$q$, $q$select (exists (select 1 from public.fco_album_config where id = 1 and rules->'trade'->>'daily' = '5')) as c$q$),
  ($q$202612300017_fco_tcdc_race_top15.sql$q$, 'sql', $q$fco_tcdc_race_rewards$q$, $q$select (exists (select 1 from public.fco_tcdc_race_rewards where rank = 15 and rewards::text like '%tdt-%')) as c$q$),
  ($q$202612300017_fco_tcdc_race_top15.sql$q$, 'fn', $q$fco_tcdc_race_top$q$, $q$limit 15$q$),
  ($q$202612300020_fco_custom_cards_bay_the.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select ((select count(*) from public.fco_custom_cards where player_id between 5694 and 5700) = 7) as c$q$),
  ($q$202612300019_fco_topup_tfc.sql$q$, 'fn', $q$fco_admin_topup_decide$q$, $q$fco_apply_tfc$q$),
  ($q$202612300019_fco_topup_tfc.sql$q$, 'fn', $q$fco_topup_tfc_order_create$q$, $q$fco_topup_tfc_rate$q$),
  ($q$202612310001_fco_ranked_weekly_close.sql$q$, 'fn', $q$fco_ranked_play$q$, $q$FCO_RANKED_WEEKLY_CLOSED$q$),
  ($q$202612310002_fco_mycard_rounds.sql$q$, 'fn', $q$fco_mycard_row$q$, $q$public.fco_mycard_round_fc()$q$),
  ($q$202612310002_fco_mycard_rounds.sql$q$, 'fn', $q$fco_admin_mycard_use$q$, $q$full_round := (r ->> 'fc')::bigint >= public.fco_mycard_round_fc();$q$),
  ($q$202612310003_fco_topup_gift_album.sql$q$, 'fn', $q$fco_topup_gift_grant$q$, $q$coalesce(sum((x->>'album')::integer) filter (where x ? 'album'), 0)$q$),
  ($q$202612310003_fco_topup_gift_album.sql$q$, 'fn', $q$fco_topup_gift_reward_ok$q$, $q$when r ? 'album' then$q$),
  ($q$202612310004_fco_mycard_restore_lost.sql$q$, 'col', $q$fco_mycard_restores$q$, $q$press_at$q$),
  ($q$202612310006_fco_admin_gift_album.sql$q$, 'fn', $q$fco_admin_gift_bulk$q$, $q$if p_album is not null then$q$),
  ($q$202612310006_fco_admin_gift_album.sql$q$, 'fn', $q$fco_inv_reward_text$q$, $q$pack Sổ sưu tầm$q$),
  ($q$202701020001_fco_rename_3_days.sql$q$, 'fn', $q$fco_rename$q$, $q$interval '3 days'$q$),
  ($q$202701020001_fco_rename_3_days.sql$q$, 'fn', $q$fco_rename_info$q$, $q$interval '3 days'$q$),
  ($q$202701010014_fco_ranked_naruto_quarter.sql$q$, 'fn', $q$fco_ranked_play$q$, $q$fco_ranked_team_power$q$),
  ($q$202701010014_fco_ranked_naruto_quarter.sql$q$, 'fn', $q$fco_ranked_card_weight$q$, $q$'NARUTO' then .25$q$),
  ($q$202701010005_fco_custom_card_van_nghia_naruto.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5701)) as c$q$),
  ($q$202701010006_fco_custom_card_crazy.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5702)) as c$q$),
  ($q$202701010007_fco_custom_card_eren_yeager.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5703)) as c$q$),
  ($q$202701010008_fco_custom_card_minh_ha.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5704)) as c$q$),
  ($q$202701010009_fco_custom_card_khanh_duy.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5705)) as c$q$),
  ($q$202701010010_fco_custom_card_francisco_gento.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5706)) as c$q$),
  ($q$202701010011_fco_custom_card_shin.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5707)) as c$q$),
  ($q$202701010012_fco_custom_card_nguyen.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5708)) as c$q$),
  ($q$202701010013_fco_custom_card_phuc.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5709)) as c$q$),
  ($q$202701020002_fco_custom_cards_bon_the.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select ((select count(*) from public.fco_custom_cards where player_id between 5793 and 5796) = 4) as c$q$),
  ($q$202701010003_fco_topup_gift_makeup.sql$q$, 'fn', $q$fco_topup_gift_makeup$q$, $q$public.fco_topup_gift_diff(x.rewards, have, true)$q$),
  ($q$202701010001_fco_admin_recall_bp.sql$q$, 'fn', $q$fco_admin_recall_bp$q$, $q$insert into public.fco_bp_recalls$q$),
  ($q$202701010001_fco_admin_recall_bp.sql$q$, 'fn', $q$fco_flag$q$, $q$public.fco_bp_recalls$q$),
  ($q$202612270022_fco_ranked_v2_ovr_cap.sql$q$, 'fn', $q$fco_ranked_play$q$, $q$202612270022: GLXH 2.0 tối đa hơn 3 OVR$q$),
  ($q$202612300013_fco_topup_race_final_bl_keep.sql (thay 202612280001)$q$, 'sql', $q$fco_topup_stage_rewards$q$, $q$select (exists (select 1 from public.fco_topup_stage_rewards where stage = 3 and rewards::text like '%tdhm-bl-%' and rewards::text like '%tdhm-ip-%')) as c$q$),
  ($q$202701010002_fco_ranked_ovr_twelfth.sql (thay 202612290002)$q$, 'fn', $q$fco_ranked_odds$q$, $q$-- 202701010002: chỉ giữ 1/12$q$),
  ($q$202612310005_fco_ranked_squad_value_bonus_90.sql (thay 202612290003)$q$, 'fn', $q$fco_ranked_value_bonus$q$, $q$least(.90, greatest(-.90, .25 * ln($q$),
  ($q$202612270005_fco_custom_card_su_tu_nha_name.sql$q$, 'sql', $q$fco_custom_cards$q$, $q$select (exists (select 1 from public.fco_custom_cards where player_id = 5672 and label = 'sư tử nhà · PXR')) as c$q$),
  ($q$202612270006_fco_goat_hide.sql$q$, 'sql', $q$fco_goat_state$q$, $q$select (not exists (select 1 from public.fco_goat_state where id = 1 and open)) as c$q$),
  ($q$202612270007_fco_protect_no_limit.sql$q$, 'fn', $q$fco_inv_upgrade$q$, $q$-- 202612270007: không giới hạn lượt bảo vệ$q$),
  ($q$202612270008_fco_custom_protect_free.sql$q$, 'fn', $q$fco_protect_price$q$, $q$-- 202612270008: thẻ đặc biệt bảo vệ miễn phí$q$),
  ($q$202612270009_fco_custom_protect_2bars.sql$q$, 'fn', $q$fco_inv_upgrade_core$q$, $q$/* 202612270009: thẻ riêng cần ít nhất 2 vạch mới được bảo vệ */$q$),
  ($q$202612270011_fco_album.sql$q$, 'fn', $q$fco_album_claim_page$q$, $q$FCO_ALBUM_NOT_FULL$q$),
  ($q$202612270012_fco_album_trade_confirm.sql$q$, 'fn', $q$fco_album_offer_answer$q$, $q$FCO_ALBUM_OFFER_STALE$q$),
  ($q$202612270013_fco_album_secret.sql$q$, 'col', $q$fco_album_pages$q$, $q$secret$q$),
  ($q$202612270013_fco_album_secret.sql$q$, 'fn', $q$fco_album_view$q$, $q$Lá bí mật$q$)
), fn as materialized (
  select p.proname::text as name, regexp_replace(p.prosrc, '\s+', ' ', 'g') as src from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.proname like 'fco\_%'
), seen as (
  select p.file, case p.kind
      when 'fn' then exists (select 1 from fn where fn.name = p.a and strpos(fn.src, p.b) > 0)
      when 'col' then exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = p.a and c.column_name = p.b)
      else case when to_regclass('public.' || p.a) is null then false
        else coalesce((xpath('/table/row/c/text()', query_to_xml(p.b, false, false, '')))[1]::text = 'true', false) end end as ok
  from probe p
), miss as (select file from seen group by file having not bool_and(ok))
select row_number() over (order by file) as "chạy thứ",
  case file when '202612220002_fco_bp_div32.sql' then '202612240023_fco_bp_div32_fast.sql (bản nhanh, chạy THAY CHO ' || file || ')'
            when '202612240015_fco_bp_div100.sql' then '202612240024_fco_bp_div100_fast.sql (bản nhanh, chạy THAY CHO ' || file || ')'
            else file end as "file còn thiếu", count(*) over () as "tổng số thiếu" from miss
union all select null, 'KHÔNG THIẾU FILE NÀO (trong các file dò được)', 0 where not exists (select 1 from miss)
order by 1;
