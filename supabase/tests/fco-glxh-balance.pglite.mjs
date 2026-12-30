// GLXH cân bằng lại (202612200003_fco_glxh_balance.sql): tỉ lệ theo chênh OVR, đội máy theo bậc, ghép trận, chốt vòng thống nhất, quà mốc bậc.
// Chạy: node fco-glxh-balance.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
// Mô phỏng 20.000 trận mỗi nhóm tỉ lệ (biến N).
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const N = Number(process.env.GLXH_N || 20000);
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text unique, created_at timestamptz not null default now(), banned_until timestamptz, encrypted_password text, updated_at timestamptz, email_change text default '', raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz, last_sign_in_at timestamptz);
  create schema extensions; create extension pgcrypto schema extensions;
  create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade);
  create table auth.refresh_tokens (id bigserial primary key, user_id text, token text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{"aal":"aal2"}'::jsonb $$;
  grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
const dir = `${root}/supabase/migrations`;
const errs = [];
const MIG = '202612200003_fco_glxh_balance.sql';
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
const files = readdirSync(dir).filter(f => f.endsWith('.sql') && f !== '202612310001_fco_ranked_weekly_close.sql').sort();   // file đó đóng GLXH 2.0; ở đây vẫn kiểm tra luật 2.0
// Áp dụng bản 10, 15 và 20 mùa sau khi đã tạo danh sách 5 mùa bằng hàm cũ.
const TEN_BANS = '202612240004_fco_ranked_ten_bans.sql', FIFTEEN_BANS = '202612240005_fco_ranked_fifteen_bans.sql', TWENTY_BANS = '202612240006_fco_ranked_twenty_bans.sql';
for (const f of files) if (![TEN_BANS, FIFTEEN_BANS, TWENTY_BANS].includes(f)) await run(f);
let fails = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const pc = x => (x * 100).toFixed(1) + '%';

ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith(MIG)).join(' | ')}`);
ok(files.indexOf(MIG) > files.indexOf('202612200002_fco_tcss_draft_uncapped.sql'), 'chạy sau 202612200002');
await run(MIG);
ok(!errs.some(e => e.startsWith(MIG)), 'Chạy lại lần 2 không lỗi ' + errs.filter(e => e.startsWith(MIG)).join(' | '));
// Mức quà lên bậc mới (202612240002): nằm sau file cân bằng, chạy lại được (run(MIG) ở trên không kéo về mức cũ).
const PRIZE = '202612240002_fco_ranked_tier_prizes.sql';
const prizes = () => one(`select string_agg(fc::text, ',' order by min_points) from public.fco_ranked_tier_prizes`);
ok(await prizes() === '500,1000,1500,2000,3000', `quà lên bậc: ${await prizes()} FC`);
await run(PRIZE);
// Bản cân bằng cũ ghi đè hàm ghép trận. Khôi phục các hàm dùng khoá (user_id, board).
const WEEKLY = '202612240003_fco_ranked_weekly.sql';
await run('202612230007_fco_ranked_gold_traits.sql');
await run(WEEKLY);
const V2_NAME = '202612240007_fco_ranked_v2_name.sql';
await run(V2_NAME); await run(V2_NAME);
const weeklyNames = await one(`select string_agg(pg_get_functiondef(p.oid), '') from pg_proc p where p.proname in ('fco_rank_prize', 'fco_live_ranked_top')`);
ok(!errs.some(e => e.startsWith(V2_NAME)) && !weeklyNames.includes('Cấm mùa'), 'Đổi tên GLXH 2.0, chạy lại không lỗi ' + errs.filter(e => e.startsWith(V2_NAME)).join(' | '));
ok(!errs.some(e => e.startsWith(WEEKLY)), 'Cập nhật lại GLXH Cấm mùa ' + errs.filter(e => e.startsWith(WEEKLY)).join(' | '));
ok(!errs.some(e => e.startsWith(PRIZE)) && await prizes() === '500,1000,1500,2000,3000', 'chạy lại file mức quà không lỗi, số không đổi');
const tick = await one(`select pg_get_functiondef('public.fco_rank_round_tick()'::regprocedure)`);
ok((tick.match(/fco_ranked_settle_due/g) ?? []).length === 1 && tick.includes("'p8-' || i") && tick.includes('fco_rank_next_end'), 'fco_rank_round_tick: vá đúng 1 lần, giữ Đập 8 + lịch 2 vòng / tuần');

// ---------- 1) Bảng tỉ lệ (fco_ranked_odds) ----------
const odds = async (d, edge, bot, tier = 'bronze') => (await db.query(`select * from public.fco_ranked_odds($1, $2, $3, $4)`, [d, edge, bot, tier])).rows[0];
const near = (a, b) => Math.abs(a - b) < 1e-9;
const T = [[1, .45, .25, .30], [2, .50, .235, .265], [3, .55, .22, .23], [4, .60, .20, .20], [5, .65, .18, .17], [7, .71, .148, .142], [10, .80, .10, .10], [12, .84, .08, .08], [15, .90, .05, .05], [25, .90, .05, .05]];
let tableOk = true;
for (const [g, w, dr, l] of T) {
  const a = await odds(g, 0, false), b = await odds(-g, 0, false);
  if (!(near(a.win, w) && near(a.draw, dr) && near(a.loss, l) && near(b.win, l) && near(b.loss, w) && near(b.draw, dr))) { tableOk = false; console.log('  sai ở chênh', g, a, b); }
}
ok(tableOk, 'Người thật: bảng tỉ lệ đúng mốc 1/3/5/10/≥15 và nội suy tuyến tính (2, 4, 7, 12), đội kém OVR nhận đối xứng');
const eq = await odds(0, 5, false);
ok(eq.win === null && eq.draw === null, 'Người thật cùng OVR: không ép tỉ lệ (Poisson)');
const e1 = await odds(3, 8, false), e2 = await odds(3, -8, false), e3 = await odds(-3, 8, false);
ok(near(e1.win, .65) && near(e2.win, .45) && near(e3.loss, .45), 'Chỉ số công / thủ (edge ±8) dời chênh hiệu dụng ±2 OVR, không dưới 1');
const botT = { bronze: [.6, .2, .2], silver: [.6, .2, .2], gold: [.6, .2, .2], platinum: [.55, .2, .25], diamond: [.55, .2, .25], elite: [.5, .2, .3], legend: [.45, .2, .35] };
let botOk = true;
for (const [t, [w, d, l]] of Object.entries(botT)) { const o = await odds(3, 0, true, t); if (!(near(o.win, w) && near(o.draw, d) && near(o.loss, l))) { botOk = false; console.log('  sai bậc', t, o); } }
ok(botOk, 'Đội máy: tỉ lệ theo bậc Đồng–Vàng 60/20/20 · Bạch kim–KC 55/20/25 · Tinh anh 50/20/30 · Huyền thoại 45/20/35');

// ---------- 2) Mô phỏng N trận mỗi nhóm (fco_ranked_score) ----------
const sim = async (d, edge, bot, tier) => (await db.query(`select avg((s.gm > s.go)::int)::float w, avg((s.gm = s.go)::int)::float d, avg((s.gm < s.go)::int)::float l,
    avg(s.gm + s.go)::float goals, max(greatest(s.gm, s.go)) mx, min(least(s.gm, s.go)) mn
  from generate_series(1, ${N}) g, lateral public.fco_ranked_score($1::double precision + g * 0, $2, $3, $4) s`, [d, edge, bot, tier])).rows[0];
const TOL = .012;
const report = [];
for (const [g, w, dr, l] of [[1, .45, .25, .30], [2, .50, .235, .265], [3, .55, .22, .23], [5, .65, .18, .17], [7, .71, .148, .142], [10, .80, .10, .10], [15, .90, .05, .05], [20, .90, .05, .05]]) {
  const r = await sim(g, 0, false, 'silver');
  report.push(`người thật chênh ${g}: ${pc(r.w)} / ${pc(r.d)} / ${pc(r.l)}`);
  ok(Math.abs(r.w - w) < TOL && Math.abs(r.d - dr) < TOL && Math.abs(r.l - l) < TOL && r.mn >= 0 && r.mx <= 10,
    `Mô phỏng ${N} trận, người thật, mình hơn ${g} OVR: thắng ${pc(r.w)} · hoà ${pc(r.d)} · thua ${pc(r.l)} (mục tiêu ${w * 100}/${dr * 100}/${(l * 100).toFixed(1)}) · ${r.goals.toFixed(2)} bàn/trận`);
}
for (const g of [3, 10]) {
  const r = await sim(-g, 0, false, 'gold'), [, w, dr, l] = T.find(x => x[0] === g);
  ok(Math.abs(r.l - w) < TOL && Math.abs(r.d - dr) < TOL && Math.abs(r.w - l) < TOL, `Mô phỏng ${N} trận, mình KÉM ${g} OVR: thắng ${pc(r.w)} · hoà ${pc(r.d)} · thua ${pc(r.l)}`);
}
{
  const r = await sim(0, 0, false, 'gold');
  report.push(`người thật cùng OVR: ${pc(r.w)} / ${pc(r.d)} / ${pc(r.l)}`);
  ok(Math.abs(r.w - r.l) < .02 && r.w > .3 && r.w < .45, `Mô phỏng ${N} trận, người thật cùng OVR (Poisson): thắng ${pc(r.w)} · hoà ${pc(r.d)} · thua ${pc(r.l)}`);
  const r2 = await sim(0, 8, false, 'gold');
  ok(r2.w > r.w + .05, `Cùng OVR, chỉ số tốt hơn (edge +8): thắng ${pc(r2.w)} · hoà ${pc(r2.d)} · thua ${pc(r2.l)} (lợi thế nhẹ qua số bàn kỳ vọng)`);
  const r3 = await sim(3, 8, false, 'gold');
  ok(Math.abs(r3.w - .65) < TOL, `Hơn 3 OVR + edge +8 (≈ chênh 5): thắng ${pc(r3.w)}`);
}
const botD = { bronze: 4, silver: 4, gold: 4, platinum: 3, diamond: 3, elite: 2, legend: 1 };
for (const [t, [w, d, l]] of Object.entries(botT)) {
  const r = await sim(botD[t], 0, true, t);
  report.push(`máy ${t}: ${pc(r.w)} / ${pc(r.d)} / ${pc(r.l)}`);
  ok(Math.abs(r.w - w) < TOL && Math.abs(r.d - d) < TOL && Math.abs(r.l - l) < TOL, `Mô phỏng ${N} trận gặp đội máy, bậc ${t}: thắng ${pc(r.w)} · hoà ${pc(r.d)} · thua ${pc(r.l)} · ${r.goals.toFixed(2)} bàn/trận`);
}
{
  const r = await sim(-6, -8, true, 'legend');
  ok(Math.abs(r.w - .45) < TOL && Math.abs(r.l - .35) < TOL, `Đội máy không phụ thuộc chênh OVR / chỉ số (Huyền thoại, kém 6, edge −8): thắng ${pc(r.w)} · thua ${pc(r.l)}`);
  const old = await one(`select avg((s.gm > s.go)::int)::float from generate_series(1, 4000) g, lateral public.fco_ranked_score(2::double precision + g * 0, 0, true) s`);
  ok(Math.abs(old - .6) < .03, `Bản 3 tham số cũ vẫn chạy (= bậc Đồng): thắng ${pc(old)}`);
}

// ---------- 3) Ghép trận + OVR đối thủ tính lại + lương ----------
const ME = 'bbbbbbbb-0000-0000-0000-000000000001', NEAR = 'bbbbbbbb-0000-0000-0000-000000000002', STRONG = 'bbbbbbbb-0000-0000-0000-000000000003',
  WAGE = 'bbbbbbbb-0000-0000-0000-000000000004', GHOST = 'bbbbbbbb-0000-0000-0000-000000000005', OTHER = 'bbbbbbbb-0000-0000-0000-000000000006';
const roles = ['LW', 'ST', 'RW', 'LCM', 'CM', 'RCM', 'LB', 'LCB', 'RCB', 'RB', 'GK'];
const cards = (pre, pid, lv) => roles.map((_, i) => ({ uid: `${pre}${i}`, playerId: pid, level: lv, received: 0 }));
const team = (pre, ovr = 120) => roles.map((role, i) => ({ uid: `${pre}${i}`, role, ovr, x: 10 + i * 8, y: 50 }));
const save = list => JSON.stringify({ version: '1', inv: '1', balance: 0, cards: list, history: [] });
const pen = Object.fromEntries(roles.map(r => [r, 0]));
const rules = { marketFee: 40, sellBand: 10, maxLevel: 13, maxBulkSell: 99, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0,
  ranked: { penalty: { CM: pen }, labels: {}, identity: {}, upgrade: [], lineupBonus: 0 } };
const ovrs = b => `{${Array.from({ length: 13 }, (_, i) => b + i)}}`, prices = `{${Array.from({ length: 13 }, (_, i) => 1000000 * (i + 1))}}`;
const users = [[ME, 'glxhbalme'], [NEAR, 'glxhbalnear'], [STRONG, 'glxhbalstrong'], [WAGE, 'glxhbalwage'], [GHOST, 'glxhbalghost'], [OTHER, 'glxhbalother']];
for (const [u, e] of users) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, `${e}@gmail.com`]);
  await db.query(`select public.fco_wallet_lock($1)`, [u]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]);
}
await db.query(`update public.fco_inventory set version = 'v1', enforced = true, rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
await db.exec(`insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance, grp, wage, pos, positions) values
  (10, 'Phoi', '${ovrs(120)}', '${prices}', true, 0, 1, 10, 'CM', '{CM}'),
  (20, 'Manh', '${ovrs(140)}', '${prices}', true, 0, 1, 10, 'CM', '{CM}'),
  (30, 'Dat', '${ovrs(120)}', '${prices}', true, 0, 1, 50, 'CM', '{CM}')`);
await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2), ($3, 1, $4), ($5, 1, $6), ($7, 1, $8), ($9, 1, $10), ($11, 1, $12)`,
  [ME, save(cards('m', 10, 1)), NEAR, save(cards('n', 10, 2)), STRONG, save(cards('s', 20, 1)), WAGE, save(cards('w', 30, 1)), GHOST, save(cards('g', 10, 1).slice(0, 2)), OTHER, save(cards('o', 10, 1))]);
// Số OVR lưu trong fco_ranked cố tình sai (NEAR khai 999, STRONG khai 120) — máy chủ phải tính lại từ kho.
await db.query(`insert into public.fco_ranked(user_id, points, team, team_ovr, formation, updated_at) values
  ($1, 1020, $2::jsonb, 999, '4-3-3', now()), ($3, 1000, $4::jsonb, 120, '4-4-2', now()), ($5, 1000, $6::jsonb, 120, '4-3-3', now()), ($7, 1000, $8::jsonb, 120, '4-3-3', now())`,
  [NEAR, JSON.stringify(team('n')), STRONG, JSON.stringify(team('s')), WAGE, JSON.stringify(team('w')), GHOST, JSON.stringify(team('g'))]);
const ev = await one(`select public.fco_ranked_opp_eval($1, $2::jsonb)`, [NEAR, JSON.stringify(team('n', 50))]);
ok(ev && ev.ovr === 121 && ev.wage === 110 && ev.slots.every(s => s.ovr === 121 && s.lv === 2 && s.pid === 10), `fco_ranked_opp_eval: OVR đối thủ tính lại từ kho (+2 → 121), lương 110 (${ev && ev.ovr}/${ev && ev.wage})`);
ok(await one(`select public.fco_ranked_opp_eval($1, $2::jsonb)`, [GHOST, JSON.stringify(team('g'))]) === null, 'fco_ranked_opp_eval: đội thiếu thẻ → null');
const asMe = () => db.query(`select set_config('test.uid', $1, false)`, [ME]);
const play = async () => {
  await db.query(`delete from public.fco_ranked_pending where user_id = $1`, [ME]);
  await db.query(`update public.fco_ranked set last_match_at = null where user_id = $1`, [ME]);
  await asMe();
  try { return (await db.query(`select public.fco_ranked_play($1::jsonb) r`, [JSON.stringify({ formation: '4-3-3', slots: team('m') })])).rows[0].r; } catch (e) { return { e: e.message }; }
};
let seq = [], err = '', nearOvr = new Set(), strongOvr = new Set(), myOvr = new Set();
for (let i = 0; i < 30; i++) {
  const r = await play(); if (r.e) { err = r.e; break; }
  myOvr.add(r.me.ovr);
  const u = r.opp.bot ? 'bot' : await one(`select last_opp from public.fco_ranked where user_id = $1`, [ME]);
  seq.push(u);
  if (u === NEAR) nearOvr.add(r.opp.ovr); if (u === STRONG) strongOvr.add(r.opp.ovr);
}
ok(!err, 'tìm trận chạy được ' + err);
const cnt = u => seq.filter(x => x === u).length;
ok(!seq.includes(WAGE) && !seq.includes(GHOST), `30 trận: không gặp đội vượt lương 400 (${cnt(WAGE)}) / đội thiếu thẻ (${cnt(GHOST)})`);
ok(seq.every((x, i) => i === 0 || x === 'bot' || x !== seq[i - 1]), 'không gặp lại cùng một đối thủ hai trận liền');
ok(cnt(NEAR) >= 14 && cnt(STRONG) >= 14, `xen kẽ đối thủ gần OVR (${cnt(NEAR)}) với đối thủ lượt 2 (${cnt(STRONG)}), máy ${cnt('bot')}`);
ok([...nearOvr].join() === '121' && [...strongOvr].join() === '140' && [...myOvr].join() === '120', `OVR đối thủ hiển thị = OVR tính lại (gần ${[...nearOvr]}, mạnh ${[...strongOvr]}), OVR mình ${[...myOvr]}`);
// Lượt 1 ưu tiên OVR gần: chưa gặp ai thì luôn chọn NEAR (STRONG chênh 20 OVR bị loại ở lượt 1).
await db.query(`update public.fco_ranked set last_opp = null where user_id = $1`, [ME]);
let firstNear = 0; for (let i = 0; i < 8; i++) { await db.query(`update public.fco_ranked set last_opp = null where user_id = $1`, [ME]); const r = await play(); if (!r.e && !r.opp.bot && await one(`select last_opp from public.fco_ranked where user_id = $1`, [ME]) === NEAR) firstNear++; }
ok(firstNear === 8, `lượt 1 ưu tiên đội chênh OVR ≤ 10 (${firstNear}/8 trận gặp đội gần OVR)`);

// ---------- 4) OVR đội máy theo bậc ----------
await db.query(`update public.fco_ranked set updated_at = now() - interval '40 days' where user_id <> $1`, [ME]);
for (const [pts, lo, hi, name] of [[1000, 115, 117, 'Bạc'], [1350, 116, 118, 'Bạch kim'], [1550, 116, 118, 'Kim cương'], [1750, 117, 119, 'Tinh anh'], [1950, 118, 120, 'Huyền thoại']]) {
  await db.query(`update public.fco_ranked set points = $2 where user_id = $1`, [ME, pts]);
  const seen = new Set(); let bad = '';
  for (let i = 0; i < 25; i++) { const r = await play(); if (r.e || !r.opp.bot) { bad = r.e || 'gặp người'; break; } seen.add(r.opp.ovr); if (!r.opp.slots.every(s => s.ovr === r.opp.ovr)) bad = 'ô lệch'; }
  const v = [...seen].sort();
  ok(!bad && Math.min(...v) >= lo && Math.max(...v) <= hi && v.length >= 2, `Bậc ${name} (${pts} điểm): OVR đội máy ${v.join('/')} (mình 120, mong đợi ${lo}–${hi}) ${bad}`);
}

// ---------- 5) Chốt vòng thống nhất ----------
await db.query(`update public.fco_ranked set points = 1000, wins = 0, draws = 0, losses = 0 where user_id = $1`, [ME]);
const R = await one(`select round from public.fco_rank_round where id = 1`);
let r0 = await play();
ok(!r0.e && await one(`select round from public.fco_ranked_pending where user_id = $1`, [ME]) === R, `trận đang đá ghi số vòng hiện tại (${R})`);
await db.query(`update public.fco_ranked_pending set goals_for = 2, goals_against = 0, started_at = now() - interval '300 seconds' where user_id = $1`, [ME]);
await db.exec(`update public.fco_rank_round set ends_at = now() - interval '10 seconds' where id = 1`);
const fc0 = Number(await one(`select fc from public.fco_wallets where user_id = $1`, [ME]));
await asMe();
const fin = (await db.query(`select public.fco_ranked_finish() r`)).rows[0].r;
const win = (await db.query(`select * from public.fco_rank_winners where round = $1 and board = 'ranked' order by rank`, [R])).rows;
const R2 = await one(`select round from public.fco_rank_round where id = 1`);
const meRow = (await db.query(`select * from public.fco_ranked where user_id = $1`, [ME])).rows[0];
ok(R2 === R + 1 && fin.delta > 0 && win.length === 1 && win[0].user_id === ME && win[0].score === 1000 + fin.delta,
  `fco_ranked_finish chốt vòng: trận bắt đầu trước giờ chốt tính vào vòng ${R} (+${fin.delta} → Top 1 với ${win[0]?.score} điểm) rồi mới trao quà`);
ok(meRow.points === 1000 && meRow.wins === 0 && Number(await one(`select fc from public.fco_wallets where user_id = $1`, [ME])) === fc0 + 7000 + (fin.tierReward ?? []).reduce((a, x) => a + x.fc, 0),
  `sau chốt: điểm về 1.000, Top 1 nhận 7.000 FC (ví ${fc0} → ${await one(`select fc from public.fco_wallets where user_id = $1`, [ME])})`);
// Trận của vòng đã chốt (tranh chấp hiếm): chỉ ghi lịch sử, không cộng điểm vòng mới.
await db.query(`insert into public.fco_ranked_pending(user_id, started_at, goals_for, goals_against, opponent, opp_points, team, team_ovr, formation, round, match)
  values ($1, now() - interval '300 seconds', 3, 0, 'Đội cũ', 1000, null, 120, '4-3-3', $2, '{}')`, [ME, R]);
const stale = (await db.query(`select public.fco_ranked_finish() r`)).rows[0].r;
const hist = await one(`select opponent from public.fco_ranked_matches where user_id = $1 order by at desc, id desc limit 1`, [ME]);
ok(stale.delta === 0 && stale.stale === true && stale.points === 1000 && hist.includes('đã chốt'), `trận vòng cũ: +0 điểm, lịch sử "${hist}"`);
// fco_ranked_state / resolve cũng chốt vòng trước khi tính trận.
await db.query(`insert into public.fco_ranked_pending(user_id, started_at, goals_for, goals_against, opponent, opp_points, team, team_ovr, formation, round, match)
  values ($1, now() - interval '300 seconds', 1, 0, 'Đội A', 1000, null, 120, '4-3-3', $2, '{}')`, [ME, R2]);
await db.query(`update public.fco_ranked set points = 1000, wins = 1 where user_id = $1`, [ME]);
await db.exec(`update public.fco_rank_round set ends_at = now() - interval '5 seconds' where id = 1`);
await asMe();
const st = (await db.query(`select public.fco_ranked_state() r`)).rows[0].r;
const w2 = (await db.query(`select * from public.fco_rank_winners where round = $1 and board = 'ranked'`, [R2])).rows;
ok(await one(`select round from public.fco_rank_round where id = 1`) === R2 + 1 && w2.length === 1 && w2[0].score > 1000 && st.me.points === 1000,
  `fco_ranked_state: chốt vòng ${R2} gồm cả trận vừa hết giờ (Top 1 ${w2[0]?.score} điểm), vòng mới bắt đầu 1.000`);
// Bỏ trận cũng đi qua chốt vòng + thứ tự khoá chung.
r0 = await play();
await asMe();
const ab = (await db.query(`select public.fco_ranked_abandon() r`)).rows[0].r;
ok(ab.delta < 0 && ab.score[0] === 0 && ab.score[1] === 3 && (await one(`select opponent from public.fco_ranked_matches where user_id = $1 order by at desc, id desc limit 1`, [ME])).endsWith('(bỏ trận)'), `bỏ trận: thua 0–3, ${ab.delta} điểm`);

// ---------- 6) Quà mốc bậc lần đầu mỗi vòng ----------
const pend = async (gf, ga, opp = 1095) => db.query(`insert into public.fco_ranked_pending(user_id, started_at, goals_for, goals_against, opponent, opp_points, team, team_ovr, formation, round, match)
  values ($1, now() - interval '300 seconds', $2, $3, 'Đội B', $4, null, 120, '4-3-3', (select round from public.fco_rank_round where id = 1), '{}')`, [ME, gf, ga, opp]);
await db.query(`update public.fco_ranked set points = 1095 where user_id = $1`, [ME]);
let fcA = Number(await one(`select fc from public.fco_wallets where user_id = $1`, [ME]));
await pend(3, 0); await asMe();
const g1 = (await db.query(`select public.fco_ranked_finish() r`)).rows[0].r;
let fcB = Number(await one(`select fc from public.fco_wallets where user_id = $1`, [ME]));
const led = (await db.query(`select reason, delta, detail from public.fco_fc_ledger where user_id = $1 order by id desc limit 1`, [ME])).rows[0];
ok(g1.points >= 1100 && g1.tierReward?.length === 1 && g1.tierReward[0].tier === 'gold' && g1.tierReward[0].fc === 500,
  `lên Vàng lần đầu trong vòng: nhận ${JSON.stringify(g1.tierReward)}`);
ok(fcB === fcA + 500 && led.reason === 'ranked_tier' && Number(led.delta) === 500 && led.detail.tier === 'gold', `ví +500 FC, sổ cái lý do ranked_tier`);
await db.query(`update public.fco_ranked set points = 1095 where user_id = $1`, [ME]);
await pend(3, 0); await asMe();
const g2 = (await db.query(`select public.fco_ranked_finish() r`)).rows[0].r;
ok(g2.tierReward.length === 0 && Number(await one(`select fc from public.fco_wallets where user_id = $1`, [ME])) === fcB, 'rớt rồi lên lại Vàng cùng vòng: không nhận lần 2');
const st2 = (await db.query(`select public.fco_ranked_state() r`)).rows[0].r;
ok(st2.tierRewards.length === 5 && st2.tierRewards[0].tier === 'gold' && st2.tierRewards[0].done === true && st2.tierRewards.slice(1).every(t => !t.done)
  && st2.tierRewards.map(t => t.fc).join() === '500,1000,1500,2000,3000', `fco_ranked_state.tierRewards: ${st2.tierRewards.map(t => `${t.tier} ${t.fc}${t.done ? '✓' : ''}`).join(' · ')}`);
// Vòng mới: nhận lại được.
await db.exec(`update public.fco_rank_round set ends_at = now() - interval '5 seconds' where id = 1`);
await db.query(`update public.fco_ranked set points = 1095 where user_id = $1`, [ME]);
await asMe(); await db.query(`select public.fco_ranked_state()`);
await db.query(`update public.fco_ranked set points = 1095 where user_id = $1`, [ME]);
await pend(3, 0); await asMe();
const g3 = (await db.query(`select public.fco_ranked_finish() r`)).rows[0].r;
ok(g3.tierReward.length === 1 && g3.tierReward[0].tier === 'gold', 'sang vòng mới: lên Vàng lại nhận quà');
// Acc phụ không nhận.
const hasSub = await one(`select to_regclass('public.fco_sub_accounts') is not null`);
if (hasSub) {
  await db.query(`insert into public.fco_sub_accounts(user_id, owner_id) values ($1, $2) on conflict do nothing`, [OTHER, ME]).catch(() => null);
  const sub = await one(`select public.fco_is_sub($1)`, [OTHER]);
  if (sub) ok(JSON.stringify(await one(`select public.fco_ranked_tier_award($1, 2000)`, [OTHER])) === '[]', 'acc phụ không nhận quà mốc bậc');
}
// Kiểm tra trên cùng kho, luật và tài khoản đã dùng cho chế độ thường.
await asMe();
const tenBans = () => db.exec(readFileSync(`${dir}/${TEN_BANS}`, 'utf8'));
const fifteenBans = () => db.exec(readFileSync(`${dir}/${FIFTEEN_BANS}`, 'utf8'));
const upgradeBans = () => db.exec(readFileSync(`${dir}/${TWENTY_BANS}`, 'utf8'));
await import('./ranked-weekly.mjs').then(({ checkWeekly }) => checkWeekly({ db, one, ME, NEAR, team, asMe, tenBans, fifteenBans, upgradeBans }));

// Quyền: hàm nội bộ không gọi được từ game.
const priv = (await db.query(`select p.proname, has_function_privilege('authenticated', p.oid, 'execute') x from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('fco_ranked_odds', 'fco_ranked_opp_eval', 'fco_ranked_tier_award', 'fco_ranked_settle_pending', 'fco_ranked_settle_due', 'fco_ranked_settle', 'fco_ranked_resolve')`)).rows;
ok(priv.length >= 7 && priv.every(r => !r.x), 'hàm nội bộ (odds / opp_eval / tier_award / settle*) không cấp cho authenticated');
const pub = (await db.query(`select p.proname, has_function_privilege('authenticated', p.oid, 'execute') x from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('fco_ranked_play', 'fco_ranked_finish', 'fco_ranked_abandon', 'fco_ranked_state')`)).rows;
ok(pub.length === 4 && pub.every(r => r.x), 'RPC của game (play / finish / abandon / state) vẫn gọi được');

console.log('\nTÓM TẮT MÔ PHỎNG (thắng / hoà / thua):\n  ' + report.join('\n  '));
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
