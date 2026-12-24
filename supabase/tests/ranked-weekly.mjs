// Chạy từ fco-glxh-balance.pglite.mjs sau các bài kiểm tra GLXH thường.
import assert from 'node:assert/strict';

export async function checkWeekly({ db, one, ME, NEAR, team, asMe, tenBans, fifteenBans, upgradeBans }) {
  const weekly = () => one('select public.fco_weekly_state()');
  const normal = () => one('select public.fco_ranked_state()');
  const play = (board, week, slots = team('m')) => one('select public.fco_ranked_play($1::jsonb)',
    [JSON.stringify({ formation: '4-3-3', slots, board, week })]);
  const fc = async () => Number(await one('select fc from public.fco_wallets where user_id = $1', [ME]));
  await assert.rejects(weekly, /FCO_RANKED_BANS_UNAVAILABLE/);
  await db.exec(`insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance, grp, wage, pos, positions, season)
    select 80000+i, 'Test', ovrs, prices, fixed, insurance, grp, wage, pos, positions, 'S'||(i%25)
    from public.fco_cat_players cross join generate_series(1,25) i where id = 10`);
  const original = (await weekly()).weekly.bans;
  assert.equal(original.length, 5);
  await db.exec(`insert into public.fco_ranked_bans(week_start, seasons)
    select week_start - 7, seasons from public.fco_ranked_bans`);
  // Lên thẳng 20 từ danh sách 5, 10 hoặc 15 mùa (bỏ qua hay đã chạy các bản trước đều được).
  const thisWeek = 'week_start = public.fco_ranked_week()';
  let ten;
  for (const [size, before] of [[5, []], [10, [tenBans]], [15, [fifteenBans]], [15, [tenBans, fifteenBans]]]) {
    await db.exec('alter table public.fco_ranked_bans drop constraint fco_ranked_bans_seasons_check');
    await db.query(`update public.fco_ranked_bans set seasons = $1 where ${thisWeek}`, [original]);
    for (const step of before) await step();
    const old = await one(`select seasons from public.fco_ranked_bans where ${thisWeek}`);
    assert.equal(old.length, size);
    await upgradeBans();
    const now = (await weekly()).weekly.bans;
    assert.equal(new Set(now).size, 20);
    assert.deepEqual(now.slice(0, size), old);
    ten = old;
  }
  // Tuần trước giữ được cả danh sách 15 mùa.
  await db.query('insert into public.fco_ranked_bans(week_start, seasons) values (public.fco_ranked_week() - 14, $1)', [ten]);
  await upgradeBans();
  const { weekly: rules } = await weekly();
  const { week, endsAt, bans } = rules;
  assert.equal(new Set(bans).size, 20);
  assert.equal(bans.length, 20);
  assert.deepEqual(bans.slice(0, 15), ten);
  assert.deepEqual(bans.slice(0, 5), original);
  assert.deepEqual(await one('select seasons from public.fco_ranked_bans where week_start = public.fco_ranked_week() - 7'), original);
  await upgradeBans();
  assert.deepEqual((await weekly()).weekly, rules);
  console.log('PASS Từ 5, 10 hoặc 15 mùa lên 20: giữ mùa đã bốc, thêm mùa khác, giữ lịch sử và chạy lại không đổi kết quả');
  assert.equal(endsAt - Date.parse(week + 'T00:00:00+07:00'), 7 * 86400000);
  assert.equal(new Date(week).getUTCDay(), 1);
  await db.query("select set_config('test.uid', $1, false)", [NEAR]);
  assert.deepEqual((await weekly()).weekly, rules);
  await asMe();
  const safe = Array.from({length:25}, (_, i) => 'S' + i).find(s => !bans.includes(s));
  await db.query('update public.fco_cat_players set season = $1 where id = 10', [bans[19]]);
  await db.query('update public.fco_ranked set last_match_at = null where user_id = $1', [ME]);
  await assert.rejects(play('weekly', '2020-01-01'), /FCO_RANKED_WEEK_CHANGED/);
  await assert.rejects(play('weekly', week, team('m').map(s => ({ ...s, season: safe, pid: 999 }))), /FCO_RANKED_BANNED/);
  await assert.rejects(play('weekly', week, team('m').slice(1)), /FCO_RANKED_TEAM/);
  await assert.rejects(play('other', week), /FCO_BAD_BOARD/);
  await play('ranked');
  assert.equal((await weekly()).live, null);
  await one('select public.fco_ranked_abandon()');
  const old = await normal();
  assert.equal(old.history[0].against, 3);
  assert.equal((await weekly()).history.length, 0);
  console.log('PASS Cấm mùa chỉ áp dụng bảng mới, dùng kho thật và cùng 20 mùa cho mọi người');

  await db.query('update public.fco_cat_players set season = $1 where id = 10', [safe]);
  await db.query('update public.fco_cat_players set season = $1 where id = 20', [bans[5]]);
  await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{cards,0,playerId}', '20') where user_id = $1`, [NEAR]);
  await db.query(`insert into public.fco_ranked(user_id, board, points, team, team_ovr, formation)
    values ($1, 'weekly', 1000, $2::jsonb, 120, '4-3-3')`, [NEAR, JSON.stringify(team('n'))]);
  assert.equal((await play('weekly', week)).opp.bot, true);
  assert.equal((await normal()).activeBoard, 'weekly');
  assert.equal((await normal()).live, null);
  assert.ok((await weekly()).live);
  await assert.rejects(play('ranked'), /FCO_RANKED_IN_PROGRESS/);
  await assert.rejects(one('select public.fco_ranked_abandon()'), /FCO_RANKED_NO_MATCH/);
  await assert.rejects(one('select public.fco_weekly_finish()'), /FCO_RANKED_EARLY/);
  assert.deepEqual((await one('select public.fco_weekly_abandon()')).score, [0,3]);
  assert.deepEqual((await normal()).me, old.me);
  await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{cards,0,playerId}', '10') where user_id = $1`, [NEAR]);
  await db.query(`update public.fco_ranked set last_match_at = null, points = 1099 where user_id = $1 and board = 'weekly'`, [ME]);
  const match = await play('weekly', week);
  assert.equal(match.opp.bot, false);
  assert.ok(match.opp.slots.every(s => s.pid === 10));
  await db.exec("update public.fco_ranked_pending set started_at = now() - interval '201 seconds', goals_for = 2, goals_against = 0");
  const spins = async () => Number(await one('select spins from public.fco_glxh_wheel where user_id = $1', [ME]) ?? 0);
  const startSpins = await spins();
  const before = await fc();
  const r = await one('select public.fco_weekly_finish()');
  assert.deepEqual(r.tierReward, [{tier: 'gold', fc: 500}]);
  assert.deepEqual((await one('select public.fco_weekly_finish()')).tierReward, []);
  assert.equal(await fc(), before + 500);
  assert.equal(await spins(), startSpins + 1);
  // Vòng quay tính chung: còn 1 lượt trong ngày thì thắng GLXH thường xong, thắng GLXH 2.0 không được thêm.
  await db.exec('begin');
  const cap = (await one('select public.fco_glxh_wheel_state()')).cap;
  await db.query('update public.fco_glxh_wheel set earned = $2 where user_id = $1', [ME, cap - 1]);
  for (const board of ['ranked', 'weekly']) {
    await db.query("insert into public.fco_ranked_matches(user_id, board, opponent, goals_for, goals_against, delta, points) values ($1, $2, 'X', 1, 0, 5, 1000)", [ME, board]);
    assert.equal(await spins(), startSpins + 2);
  }
  assert.equal((await one('select public.fco_glxh_wheel_state()')).earnedToday, cap);
  await db.exec('rollback');
  console.log('PASS Vòng quay GLXH tính chung lượt và giới hạn ngày cho cả hai chế độ');
  assert.ok('traitShift' in match);
  const st = await weekly();
  assert.equal(st.tierRewards[0].done, true);
  assert.equal(st.top.length, 1);
  assert.equal(st.top[0].points, st.me.points);
  assert.deepEqual((await normal()).history, old.history);
  const view = await one("select public.fco_view_lineup('weekly', 1)");
  assert.deepEqual(view.lineup.slots[0], {playerId: 10, level: 1});
  assert.equal(view.lineup.slots.length, 11);
  console.log('PASS Ghép đội hợp lệ, xem lại, bỏ trận, lịch sử, quà bậc và đội hình BXH riêng');

  await db.query("update public.fco_ranked set points = 1200, wins = 1, last_match_at = null where user_id = $1", [ME]);
  await play('weekly', week);
  await db.exec("update public.fco_ranked_pending set started_at = now() - interval '3 minutes', goals_for = 3, goals_against = 1");
  await db.exec("update public.fco_rank_round set ends_at = now() - interval '1 second'");
  const wallet = await fc();
  const round = await one('select public.fco_rank_round_state()');
  assert.ok(round.last.weekly[0].score > 1200);
  assert.equal(round.last.ranked[0].score, 1200);
  for (const board of ['ranked','weekly']) {
    assert.equal(round.last[board][0].mine, true);
    assert.equal(round.last[board][0].fc, round.prizes[0]);
  }
  assert.equal(await fc(), wallet + 2 * round.prizes[0]);
  const news = await one("select string_agg(text, ' | ') from public.fco_live_feed");
  assert.match(news, /đạt Top 1 BXH GLXH 2\.0 · nhận/);
  assert.match(news, /đạt Top 1 BXH GLXH · nhận/);
  assert.doesNotMatch(news, /Cấm mùa/);
  assert.deepEqual((await weekly()).weekly, rules);
  assert.equal((await weekly()).me.points, 1000);
  assert.equal((await weekly()).tierRewards[0].done, false);
  assert.equal((await normal()).me.points, 1000);
  assert.equal(await one("select has_function_privilege('authenticated','public.fco_ranked_bans_now()','execute')"), false);
  assert.equal(await one("select has_table_privilege('authenticated','public.fco_ranked_bans','insert')"), false);
  assert.equal(await one("select has_function_privilege('anon','public.fco_weekly_state()','execute')"), false);
  console.log('PASS Chốt cả hai bảng, tính trận treo, trao Top riêng và giữ danh sách cấm qua đợt');

  // Giả lập sang thứ Hai tiếp theo với danh mục mới để không dựa vào xác suất hai lần bốc khác nhau.
  await db.exec('begin');
  try {
    await db.exec(`create or replace function public.fco_ranked_week() returns date language sql stable set search_path = '' as $$
      select date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh')::date + 7 $$;
      update public.fco_cat_players set season = 'New' || (id % 19)`);
    await db.exec('savepoint shortage');
    await assert.rejects(weekly, /FCO_RANKED_BANS_UNAVAILABLE/);
    await db.exec("rollback to savepoint shortage; update public.fco_cat_players set season = 'New' || (id % 20)");
    const next = (await weekly()).weekly;
    assert.equal(next.endsAt, endsAt + 7 * 86400000);
    assert.deepEqual([...next.bans].sort(), Array.from({ length: 20 }, (_, i) => 'New' + i).sort());
    assert.equal(await one('select count(*)::int from public.fco_ranked_bans'), 4);
    await assert.rejects(play('weekly', week), /FCO_RANKED_WEEK_CHANGED/);
  } finally {
    await db.exec('rollback');
  }
  console.log('PASS Đổi tuần tạo danh sách mới và từ chối trận dùng tuần cũ');
}
