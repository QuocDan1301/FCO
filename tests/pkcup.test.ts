import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CUP_RULES, PRIZE_NOTE, bracket, champion, myOut, roundName, roundsOf } from '../src/pkcup.ts';
import type { CupPlayer, PkCup } from '../src/pkcup.ts';
import PenaltyCup from '../src/PenaltyCup.tsx';
import type { CupApi } from '../src/PenaltyCup.tsx';
import { walletMessage } from '../src/wallet-state.ts';

// Giải đấu Penalty loại trực tiếp (202612070003_fco_pk_cup.sql); máy chủ chạy thật ở supabase/tests/fco-pk-cup.pglite.mjs.
const sql = readFileSync('supabase/migrations/202612070003_fco_pk_cup.sql', 'utf8');
const fn = (name: string) => { const i = sql.indexOf(`function public.${name}(`); assert.ok(i > 0, name); return sql.slice(i, sql.indexOf('$$;', sql.indexOf('$$', i) + 2)); };

test('Giải đấu: luật game khớp fco_pk_cup_rules() bản mới nhất (chỉ 8 đội, 202612080001), tên vòng 4–32 đội', () => {
  const m = /fco_pk_cup_rules\(\)[\s\S]*?select '(\{[^']+\})'::jsonb/.exec(readFileSync('supabase/migrations/202612080001_fco_pk_cup_8.sql', 'utf8'));
  assert.ok(m);
  const rules = JSON.parse(m![1]);
  assert.deepEqual(rules.sizes, [...CUP_RULES.sizes]);
  assert.deepEqual(rules.sizes, [8], 'giải chỉ còn 8 đội (người dùng 2026-12-08)');
  assert.equal(rules.prize, 500, 'vô địch 500 FC (người dùng 2026-12-07)');
  assert.equal(rules.prize, CUP_RULES.prize); assert.equal(rules.prizePerDay, CUP_RULES.prizePerDay); assert.equal(rules.openMinutes, CUP_RULES.openMinutes);
  assert.deepEqual([4, 8, 16, 32].map(roundsOf), [2, 3, 4, 5]);
  assert.deepEqual([1, 2, 3, 4, 5].map(r => roundName(r, 5)), ['Vòng 1/16', 'Vòng 1/8', 'Tứ kết', 'Bán kết', 'Chung kết']);
  assert.deepEqual([1, 2].map(r => roundName(r, 2)), ['Bán kết', 'Chung kết']);
});

const P = (slot: number, name: string, extra: Partial<CupPlayer> = {}): CupPlayer => ({ slot, name, club: null, bot: false, me: false, out: null, ...extra });
const players = [P(0, 'An', { me: true }), P(1, 'Máy 1', { bot: true }), P(2, 'Bình'), P(3, 'Máy 2', { bot: true })];
const base: PkCup = { id: 7, code: null, size: 4, status: 'playing', round: 1, rounds: 2, isHost: true, host: 'An', now: 0, createdAt: 0, active: true,
  players, games: [], myMatch: null, champion: null, prize: 0, prizeNote: null };

test('Giải đấu: nhánh đấu điền người thắng sang vòng sau, chưa có trận thì để trống', () => {
  const cup: PkCup = { ...base, games: [
    { round: 1, idx: 0, a: 0, b: 1, score: [4, 2], winner: 0, match: 11, live: false },
    { round: 1, idx: 1, a: 2, b: 3, score: [1, 0], winner: null, match: 12, live: true },
  ] };
  const tree = bracket(cup);
  assert.deepEqual(tree.map(r => [r.name, r.games.length]), [['Bán kết', 2], ['Chung kết', 1]]);
  assert.equal(tree[0].games[0].winner?.name, 'An'); assert.equal(tree[0].games[0].mine, true);
  assert.equal(tree[0].games[1].live, true);
  assert.equal(tree[1].games[0].a?.name, 'An', 'người thắng bán kết 1 vào chung kết');
  assert.equal(tree[1].games[0].b, null, 'bán kết 2 chưa xong');
  const big = bracket({ size: 32, players: [], games: [] });
  assert.deepEqual(big.map(r => r.games.length), [16, 8, 4, 2, 1]);
  assert.equal(myOut({ players: [P(0, 'An', { me: true, out: 2 })] }), 2);
  assert.equal(champion({ players, champion: 2 })?.name, 'Bình');
});

test('Giải đấu: mọi mã lỗi / lý do không nhận quà của máy chủ đều có câu báo tiếng Việt', () => {
  for (const code of new Set(sql.match(/FCO_CUP_[A-Z_]+/g))) assert.doesNotMatch(walletMessage(new Error(code)), /Máy chủ FC đang lỗi/, code);
  for (const note of ['bot', 'sub', 'away', 'daily', 'device', 'error']) {
    assert.ok(fn('fco_pk_cup_pay').includes(`'${note}'`), note);
    assert.ok(PRIZE_NOTE[note as keyof typeof PRIZE_NOTE], note);
  }
});

test('Giải đấu (máy chủ): quà qua sổ cái + chặn clone, trận giải không tính BXH, đang ở giải thì không ghép đối kháng, hàm nội bộ bị khoá', () => {
  const pay = fn('fco_pk_cup_pay');
  assert.match(pay, /fco_apply_fc\(c\.champion, amount, 'pk_cup'/);
  assert.match(pay, /fco_device_claim\(c\.champion, 'pkcup:' \|\| public\.fco_today\(\)\)/);
  assert.match(pay, /fco_is_sub\(c\.champion\)/);
  assert.match(fn('fco_pvp_finish'), /if m\.mode = 'random' and not public\.fco_is_sub/, 'chỉ trận ghép ngẫu nhiên tính điểm');
  assert.match(fn('fco_pvp_finish'), /if m\.cup_id is not null then perform public\.fco_pk_cup_advance\(m\.cup_id\)/);
  for (const f of ['fco_pvp_find', 'fco_pvp_room_create', 'fco_pvp_room_join']) assert.match(fn(f), /FCO_CUP_BUSY/, f);
  // Vắng mặt: máy đá thay, không xử thua.
  const tick = fn('fco_pvp_tick');
  assert.match(tick, /if m\.mode = 'cup' then[\s\S]*?bot1 = true[\s\S]*?bot2 = true[\s\S]*?return public\.fco_pk_cup_play\(p_id\);/);
  assert.match(sql, /revoke all on function public\.fco_pk_cup_rules\(\)[\s\S]*?public\.fco_pk_cup_pay\(bigint\), public\.fco_pk_cup_advance\(bigint\)[\s\S]*?from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.fco_pk_cup_current\(\), public\.fco_pk_cup_create\(integer\), public\.fco_pk_cup_join\(text\)/);
  // Trạng thái giải chỉ ghi khi có trận cần chốt (bài học Disk IO 2026-11-14).
  assert.match(fn('fco_pk_cup_drive'), /now\(\) > m\.deadline \+ grace\) or \(not m\.bot1 and m\.p1_seen < now\(\) - away\)/);
  assert.match(sql, /Chạy SAU 202612070002_fco_penalty_fewer_deflects\.sql/);
});

// Người dùng 2026-12-17 (sau soát bảo mật: 1 người + 7 máy vẫn nhận 500 FC/ngày): cần ít nhất 4 người thật mới có quà.
test('Giải đấu: dưới 4 người thật thì vô địch không nhận quà (202612170001), game báo trước', () => {
  const mig = readFileSync('supabase/migrations/202612170001_fco_pk_cup_min_humans.sql', 'utf8');
  const rules = JSON.parse(/fco_pk_cup_rules\(\)[\s\S]*?select '(\{[^']+\})'::jsonb/.exec(mig)![1]);
  assert.equal(rules.minHumans, 4); assert.equal(rules.minHumans, CUP_RULES.minHumans);
  assert.deepEqual(rules.sizes, [...CUP_RULES.sizes]); assert.equal(rules.prize, CUP_RULES.prize);
  assert.equal(rules.prizePerDay, CUP_RULES.prizePerDay); assert.equal(rules.openMinutes, CUP_RULES.openMinutes);
  assert.equal(rules.botGuess, 0.5); assert.equal(rules.firstKickSeconds, 30);
  const pay = mig.slice(mig.indexOf('function public.fco_pk_cup_pay('));
  assert.match(pay, /p\.user_id is not null and not public\.fco_is_sub\(p\.user_id\)\)\s*< coalesce\(\(rules->>'minHumans'\)::integer, 0\) then\s*note := 'few';/);
  for (const note of ['bot', 'sub', 'few', 'away', 'daily', 'device', 'error']) {
    assert.ok(pay.includes(`'${note}'`), note); assert.ok(PRIZE_NOTE[note as keyof typeof PRIZE_NOTE], note);
  }
  assert.match(pay, /fco_apply_fc\(c\.champion, amount, 'pk_cup'/);
  assert.match(mig, /revoke all on function public\.fco_pk_cup_pay\(bigint\) from public, anon, authenticated;/);
  // Phòng chờ báo trước khi chưa đủ người thật.
  const room = render({ ...base, status: 'open', round: 0, code: 'K7M2QX', players: [P(0, 'An', { me: true })], active: true });
  assert.match(room, /Cần ít nhất 4 người thật \(đang có 1\) thì vô địch mới nhận 500 FC/);
  const full = render({ ...base, status: 'open', round: 0, code: 'K7M2QX', players: [0, 1, 2, 3].map(i => P(i, `N${i}`, { me: i === 0 })), active: true });
  assert.doesNotMatch(full, /Cần ít nhất/);
  assert.match(render(null), /ít nhất 4 người thật/);
  const few = render({ ...base, status: 'done', round: 2, champion: 0, prizeNote: 'few', active: false });
  assert.match(few, /Giải có dưới 4 người thật nên không có quà 500 FC/);
});

const api: CupApi = { current: async () => null, create: async () => base, join: async () => base, leave: async () => base, start: async () => base, state: async () => base };
const render = (initial: PkCup | null) => renderToStaticMarkup(createElement(PenaltyCup, { api, initial, onPlay: () => {}, onBack: () => {} }));

test('Giải đấu (game): tạo giải 8 đội (không còn chọn cỡ), phòng chờ có mã + chỗ trống máy, nhánh đấu, vô địch +500 FC', () => {
  const lobby = render(null);
  assert.doesNotMatch(lobby, /role="radio"/, 'không còn ô chọn số đội');
  assert.match(lobby, /<b>8 đội<\/b> · Tứ kết → Bán kết → Chung kết/); assert.match(lobby, /Mỗi giải <b>8 đội<\/b>/);
  assert.match(lobby, /Tạo giải 8 đội/); assert.match(lobby, /Nhập mã giải/); assert.match(lobby, /500 FC/);
  const room = render({ ...base, status: 'open', round: 0, code: 'K7M2QX', players: [P(0, 'An', { me: true })], active: true });
  assert.match(room, /K7M2QX/); assert.match(room, /1\/4 đội/);
  assert.equal((room.match(/Chỗ trống · máy đá</g) ?? []).length, 3);
  assert.match(room, />Bắt đầu</); assert.match(room, /Huỷ giải/);
  const guest = render({ ...base, status: 'open', round: 0, code: 'K7M2QX', isHost: false, active: true });
  assert.doesNotMatch(guest, />Bắt đầu</); assert.match(guest, /Rời giải/);
  const playing = render({ ...base, myMatch: 11, games: [{ round: 1, idx: 0, a: 0, b: 1, score: [0, 0], winner: null, match: 11, live: true }] });
  assert.match(playing, /Vào trận \(Bán kết\)/); assert.match(playing, /Đang đá/); assert.match(playing, /Chung kết/);
  const won = render({ ...base, status: 'done', round: 2, champion: 0, prize: 500, active: false });
  assert.match(won, /BẠN VÔ ĐỊCH!/); assert.match(won, /\+500 FC/); assert.match(won, /Giải mới/);
  const lost = render({ ...base, status: 'done', round: 2, champion: 1, prizeNote: 'bot', active: false, players: players.map(p => p.me ? { ...p, out: 1 } : p) });
  assert.match(lost, /Máy 1/); assert.match(lost, /Máy vô địch nên không có quà/);
});

test('Giải đấu (game): lối vào ở sảnh đối kháng, trận giải xong về nhánh đấu, máy đá thay có báo', () => {
  const pvp = readFileSync('src/PenaltyPvp.tsx', 'utf8');
  assert.match(pvp, /className="pvp-mode is-cup"[^>]*onClick=\{\(\) => setCupView\(true\)\}>\s*<Trophy size=\{26\}\/><b>Giải đấu<\/b>/);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /import '\.\/pkcup\.css';/);
  assert.match(pvp, /match\.mode === 'cup'\s*\? <button[^>]*onClick=\{\(\) => \{ setShownKick\(0\); adopt\(null\); setCupView\(true\); \}\}>[\s\S]*?Về giải đấu/);
  assert.match(pvp, /if \(cupView && \(!match \|\| match\.status === 'cancelled'\)\)/);
  assert.match(pvp, /match\.meBot && !done && <p className="pvp-botnote">/);
  assert.match(pvp, /onPrize=\{onRefresh\}/, 'vô địch có quà thì làm mới FC');
});
