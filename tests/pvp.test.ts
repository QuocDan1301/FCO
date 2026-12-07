import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PVP_RULES, kickDeadline, kickLabel, kicksOf, roundLabel, secondsLeft, shooterOf, watchKicks, watchLabel, watchScore } from '../src/pvp.ts';
import { toKickResult } from '../src/penalty.ts';
import type { PvpWatchRound } from '../src/pvp.ts';

// Penalty đối kháng (202611240006_fco_penalty_pvp.sql); máy chủ chạy thật ở supabase/tests/fco-pvp.pglite.mjs.
const sql = readFileSync('supabase/migrations/202611240006_fco_penalty_pvp.sql', 'utf8');

test('Luật đối kháng khớp máy chủ (202611240010): mỗi người 5 quả, tối đa 30 quả, 10 giây chọn + 5 giây diễn mỗi quả, mất kết nối 45 giây, Elo K=24 từ 1.000', () => {
  const alt = readFileSync('supabase/migrations/202611240010_fco_pvp_10s.sql', 'utf8');
  assert.equal(PVP_RULES.pickSeconds, 10);
  assert.equal(PVP_RULES.roundSeconds, PVP_RULES.pickSeconds + PVP_RULES.revealSeconds);
  const m = /fco_pvp_rules\(\)[\s\S]*?select '(\{[^']+\})'::jsonb/.exec(alt);
  assert.ok(m, 'có fco_pvp_rules');
  assert.deepEqual(JSON.parse(m![1]), { ...PVP_RULES });
  // Kết quả mỗi quả dùng chung bảng tỉ lệ của Penalty thường.
  assert.match(sql, /public\.fco_penalty_miss_chance\(sx, sy, kind\)/);
  assert.match(sql, /public\.fco_penalty_keep_chance\(\(p_dive->>'x'\)::double precision, \(p_dive->>'y'\)::double precision, sx, sy, 0\)/);
  // Chỉ trận ghép ngẫu nhiên tính BXH; acc phụ không chơi.
  assert.match(sql, /if m\.mode = 'random' and not public\.fco_is_sub\(m\.p1\) and not public\.fco_is_sub\(m\.p2\) then/);
  assert.match(sql, /raise exception 'FCO_SUB_ACCOUNT' using errcode = 'P0001', hint = 'pvp'/);
});

test('Nhãn lượt, đồng hồ lượt theo giờ máy chủ, trang được gắn vào App', () => {
  assert.equal(roundLabel(1), 'Lượt 1/5'); assert.equal(roundLabel(2), 'Lượt 1/5'); assert.equal(roundLabel(10), 'Lượt 5/5');
  assert.equal(roundLabel(11), 'Luân lưu · lượt 6');
  assert.equal(secondsLeft(10_000, 0, 0), 10);
  assert.equal(secondsLeft(10_000, 2_000, 0), 8, 'máy chủ chạy nhanh hơn 2 giây');
  assert.equal(secondsLeft(null, 0), 0);
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /\{view === 'pvp' && <PenaltyPvp online=\{online\} reduced=\{!!save\.reduced\} onBack=\{\(\) => switchView\('penalty'\)\} onRefresh=\{refreshWallet\}\/>\}/);
  assert.match(app, /onPvp=\{pvpAllowed \? \(\) => switchView\('pvp'\) : undefined\}/, 'chỉ hiện lối vào khi được chơi');
});
test('Chế độ thử nghiệm (202611240008): mặc định đóng, chỉ admin + acc phụ; mở thì mọi người trừ acc phụ; admin bật / tắt', () => {
  const t8 = readFileSync('supabase/migrations/202611240008_fco_pvp_test_mode.sql', 'utf8');
  assert.match(t8, /open boolean not null default false/);
  assert.match(t8, /case when public\.fco_pvp_is_open\(\) then not public\.fco_is_sub\(p_uid\)\s*else exists \(select 1 from public\.fco_admins a where a\.user_id = p_uid\) or public\.fco_is_sub\(p_uid\) end/);
  assert.equal((t8.match(/perform public\.fco_pvp_require_access\(uid\);/g) ?? []).length, 3, 'ghép / tạo phòng / vào phòng đều kiểm tra quyền');
  assert.match(t8, /create or replace function public\.fco_admin_pvp_open\(p_open boolean\)[\s\S]*?perform public\.fco_require_admin\(\);/);
});
test('Luân phiên: người sút đổi mỗi quả, khớp công thức máy chủ; nhãn kết quả theo góc nhìn người chơi', () => {
  const alt = readFileSync('supabase/migrations/202611240009_fco_pvp_alternate.sql', 'utf8');
  assert.match(alt, /select case when \(p_id % 2 = 0\) = \(p_n % 2 = 1\) then 1 else 2 end/);
  for (const id of [4, 7]) for (let n = 1; n <= 12; n++) {
    assert.equal(shooterOf(id, n), (id % 2 === 0) === (n % 2 === 1) ? 1 : 2);
    assert.notEqual(shooterOf(id, n), shooterOf(id, n + 1), 'quả kế tiếp đổi người sút');
  }
  assert.equal(kickLabel({ shooter: 'me', o: 'goal' }), 'VÀO!');
  assert.equal(kickLabel({ shooter: 'opp', o: 'save' }), 'Bạn cản phá!');
  assert.equal(kickLabel({ shooter: 'opp', o: 'goal' }), 'Thủng lưới');
  const rounds = [{ r: 1, shooter: 'me', o: 'goal' }, { r: 2, shooter: 'opp', o: 'save' }, { r: 3, shooter: 'me', o: 'miss' }] as never;
  assert.deepEqual(kicksOf(rounds, 'me'), ['goal', 'miss']); assert.deepEqual(kicksOf(rounds, 'opp'), ['save']);
  // Trận diễn trên sân Penalty (cơ chế FC Online 202612070001): người sút gửi {kind, power, x} lúc khoá, thủ môn gửi {pos, dive, dt};
  // chưa có kết quả thì dừng ngay trước khi chạm bóng (không lộ hướng), diễn xong mới sang quả sau.
  const page = readFileSync('src/PenaltyPvp.tsx', 'utf8'), stage = readFileSync('src/PenaltyPage.tsx', 'utf8');
  assert.match(page, /<PenaltyPage online reduced=\{reduced\}[^>]*pvp=\{\{/);
  assert.match(page, /onShoot: \(shot: KickShot\) => submit\(kick, shot, null, toResult\)/);
  assert.match(page, /onKeep: \(dive: KickDive\) => submit\(kick, null, dive, toResult\)/);
  assert.match(page, /pressure: isPressureKick\(Math\.ceil\(kick \/ 2\)\)/, 'áp lực từ quả thứ 4 của mỗi người');
  assert.match(stage, /\(live \? live\.onShoot\(shot\) : api\.current\.onKick\(shot\)\)/);
  assert.match(stage, /const call = live \? live\.onKeep\(pick\) : api\.current\.onSave\?\.\(pick\);/);
  assert.match(stage, /const hold = r\.needResult && !res && m\.phase === 'LOCK_AND_KICK' && m\.progress >= \.9;/, 'người sút dừng trước khi chạm bóng tới khi đối thủ chốt');
});
test('Mỗi quả 10 giây từ lúc quả hiện trên sân, không quá hạn máy chủ; hết giờ máy tự sút / tự bắt (hướng ngẫu nhiên nếu chưa chọn)', () => {
  assert.equal(kickDeadline(null, 1000), null);
  assert.equal(kickDeadline(100_000, 50_000), 60_000);
  assert.equal(kickDeadline(55_000, 50_000), 55_000);
  const page = readFileSync('src/PenaltyPage.tsx', 'utf8'), pvp = readFileSync('src/PenaltyPvp.tsx', 'utf8');
  // Hết giờ: người sút tự thả lực (chưa giữ thì sút thường lực 70), thủ môn chưa đổ người thì chốt đứng bắt giữa.
  assert.match(page, /Date\.now\(\) > live\.deadline - 1600\) \{\s*if \(!m\.charging \|\| m\.power < \.3\) m\.power = \.7;/);
  assert.match(page, /const timeUp = live\?\.deadline && Date\.now\(\) > live\.deadline - 600;/);
  assert.match(page, /resetScene\(\); setMessage\(null\); setError\(''\); go\('aiming'\);/);
  assert.match(pvp, /deadline: match\.picked \? null : pickBy,/);
});

test('Đối kháng kiểu FC Online (202612070001): máy chủ tính sai số + hitbox; quả cũ vẫn diễn được', () => {
  const sql = readFileSync('supabase/migrations/202612070001_fco_penalty_fco.sql', 'utf8');
  assert.match(sql, /create or replace function public\.fco_pvp_resolve\(p_id bigint\)[\s\S]*?fco_pk_judge/);
  assert.match(sql, /create or replace function public\.fco_pvp_pick[\s\S]*?FCO_PENALTY_UPDATE/, 'bản game cũ gửi kiểu cũ thì báo cập nhật');
  const r = toKickResult({ x: -.75, y: .75, kind: 'trivela' }, { x: -.75, y: .2 }, 'save');
  assert.equal(r.outcome, 'saved'); assert.equal(r.dive.dive, 'down_left'); assert.equal(r.shot.kind, 'finesse');
  const watch = readFileSync('src/PenaltyWatch.tsx', 'utf8');
  assert.match(watch, /auto: anim \? \{ key: `\$\{match\.id\}:\$\{anim\.r\}`, result: toKickResult\(anim\.shot, anim\.dive, anim\.o\) \}/);
});

test('Xem trực tiếp (202611290002): máy chủ chỉ đọc, không lộ lựa chọn đang giấu; game diễn từng quả, tỉ số chỉ tính quả đã diễn', () => {
  const mig = readFileSync('supabase/migrations/202611290002_fco_pvp_spectate.sql', 'utf8');
  const watch = /function public\.fco_pvp_watch[\s\S]*?\n\$\$;/.exec(mig)![0], live = /function public\.fco_pvp_live\(\)[\s\S]*?\n\$\$;/.exec(mig)![0];
  for (const fn of [watch, live]) {
    assert.match(fn, /language plpgsql stable security definer/, 'chỉ đọc (stable)');
    assert.doesNotMatch(fn, /\b(update|insert|delete)\b|for update|fco_pvp_touch|fco_pvp_tick/i, 'không ghi / khoá / chạm trận');
    assert.match(fn, /fco_pvp_require_watch\(uid\)/, 'cùng quyền với chơi đối kháng');
  }
  assert.doesNotMatch(watch, /'pick[12]'|m\.pick[12]->|m\.pick[12]\s*,/, 'không trả nội dung lựa chọn chưa tính');
  assert.match(watch, /'picked', jsonb_build_array\(m\.pick1 is not null, m\.pick2 is not null\)/, 'chỉ báo đã chốt / chưa');
  assert.match(mig, /grant execute on function public\.fco_pvp_live\(\), public\.fco_pvp_watch\(bigint\) to authenticated/);
  const r = (n: number, shooter: 1 | 2, o: 'goal' | 'save' | 'miss'): PvpWatchRound => ({ r: n, shooter, o, shot: { x: .5, y: .4, kind: 'normal' }, dive: { x: -.5, y: .2 } });
  const rounds = [r(1, 1, 'goal'), r(2, 2, 'save'), r(3, 1, 'miss'), r(4, 2, 'goal')];
  assert.deepEqual(watchScore(rounds), [1, 1]);
  assert.deepEqual(watchScore(rounds.slice(0, 2)), [1, 0], 'quả 3, 4 chưa diễn thì chưa tính');
  assert.deepEqual(watchKicks(rounds, 1), ['goal', 'miss']);
  assert.deepEqual(watchKicks(rounds, 2), ['save', 'goal']);
  const names: [string, string] = ['An', 'Bình'];
  assert.equal(watchLabel(rounds[0], names), 'An sút vào!');
  assert.equal(watchLabel(rounds[1], names), 'An cản phá!', 'Bình sút, An bắt được');
  assert.equal(watchLabel(rounds[2], names), 'An sút hỏng');
  // Màn xem: gắn vào sảnh đối kháng; sân Penalty ở chế độ người xem không có nút điều khiển và tự diễn đúng cú sút thật.
  const lobby = readFileSync('src/PenaltyPvp.tsx', 'utf8'), page = readFileSync('src/PenaltyPage.tsx', 'utf8'), view = readFileSync('src/PenaltyWatch.tsx', 'utf8');
  assert.match(lobby, /<LiveMatches live=\{api\.live\} onWatch=\{setWatching\}\/>/);
  assert.match(page, /const controls = !spectator && /, 'người xem không có thanh lực / nút cảm ứng');
  assert.match(page, /\{!spectator && <div className="pk-controls">/);
  assert.match(page, /useEffect\(\(\) => \{ input\.enabled = !spectator; \}, \[input, spectator\]\);/, 'người xem không điều khiển được bằng phím');
  assert.match(page, /const ownShoot = roleRef\.current === 'shooter' && !spec, ownKeep = roleRef\.current === 'keeper' && !spec;/);
  assert.match(page, /takeResult\(a\.result\);/, 'diễn đúng kiểu sút / điểm rơi / đổ người thật');
  assert.match(view, /setShown\(s => s === null \? w\.rounds\.length : s\)/, 'vào giữa trận không diễn lại các quả cũ');
});
