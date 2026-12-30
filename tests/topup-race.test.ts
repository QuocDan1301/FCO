import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { formatPoints, isAllTime, normalizeTopupRace, raceSpan, topupCountdown } from '../src/topup-race.ts';

const sql = readFileSync('supabase/migrations/202611180005_fco_topup_race.sql', 'utf8');

test('Top Đặc Huấn (202611180005): FC nạp từ 0h 18/11 tới hết VQTG, top 50, bỏ admin / tài khoản khoá, quà trao 1 lần', () => {
  assert.match(sql, /values \(1, '2026-11-18 00:00\+07', 50\)/, 'bắt đầu 0h 18/11 giờ VN, top 50');
  assert.match(sql, /select ends_at from public\.fco_vqtg_race where id = 1/, 'kết thúc cùng sự kiện VQTG');
  assert.match(sql, /where l\.reason = 'admin'/, 'chỉ tính FC nạp (admin cộng sau khi kiểm bill), không tính admin_gift');
  assert.match(sql, /not exists \(select 1 from public\.fco_admins a where a\.user_id = l\.user_id\)/);
  assert.match(sql, /u\.banned_until > now\(\)/);
  assert.match(sql, /order by s\.amount desc, s\.last_at, s\.user_id/, 'bằng FC thì ai đạt trước xếp trên');
  assert.match(sql, /on conflict \(user_id\) do nothing/, 'mỗi người nhận quà 1 lần');
  assert.match(sql, /if now\(\) < public\.fco_topup_race_ends\(\) or not exists \(select 1 from public\.fco_topup_race_rewards\) then return 0/);
  assert.match(sql, /revoke all on function public\.fco_topup_race_ends\(\), public\.fco_topup_race_rows\(\), public\.fco_topup_race_award\(\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.fco_topup_top\(\) to authenticated/);
});

test('Đếm ngược Top Đặc Huấn', () => {
  const end = Date.UTC(2026, 10, 20, 17), cd = topupCountdown(end, end - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000);
  assert.deepEqual([cd.days, cd.clock], [2, '03:04:05']);
  assert.equal(topupCountdown(end, end + 1000).left, 0);
});

test('Điểm đặc huấn = FC nạp × 1,5, bảng công khai chỉ trả điểm (202611180006)', () => {
  const pts = readFileSync('supabase/migrations/202611180006_fco_topup_race_points.sql', 'utf8');
  assert.match(pts, /points_per_fc numeric not null default 1\.5/);
  assert.match(pts, /'points', r\.amount \* rate/);
  assert.doesNotMatch(pts, /'amount',/, 'không lộ số FC nạp');
  assert.equal(formatPoints(3001 * 1.5), '4.501,5');
  assert.equal(formatPoints(1500 * 1.5), '2.250');
});

test('Quà Top Đặc Huấn (202611180007) theo Dachuan.xlsx: gói tdh-* có trong bộ gói, phủ đủ hạng 1–50', () => {
  const rw = readFileSync('supabase/migrations/202611180007_fco_topup_race_rewards.sql', 'utf8');
  const packs = (JSON.parse(readFileSync('src/packs.json', 'utf8')) as { packs: { id: string; seasons: string[]; topPrice: number | null; levels: number[]; eventOnly?: boolean; choose?: boolean; back: string | null }[] }).packs;
  const byId = new Map(packs.map(p => [p.id, p]));
  const rows = [...rw.matchAll(/\((\d+), (\d+),\s+'(\[.*?\])'/g)].map(m => ({ from: +m[1], to: +m[2], rewards: JSON.parse(m[3]) as { pack: string; count: number }[] }));
  assert.deepEqual(rows.map(r => [r.from, r.to]), [[1, 1], [2, 2], [3, 3], [4, 5], [6, 10], [11, 20], [21, 29], [30, 40], [41, 50]]);
  const want: Record<number, [string, number, number][]> = {
    // 2026-11-19 người dùng "tăng các gói đặc huấn lên 2 mức thẻ cộng": mọi gói +2 cấp so với Dachuan.xlsx (mã gói giữ nguyên).
    1: [['stellar', 1, 12], ['ch', 1, 11], ['ws', 1, 11]], 2: [['stellar', 1, 11], ['ch', 3, 11], ['ws', 3, 11]], 3: [['stellar', 3, 11], ['ch', 5, 11], ['ws', 5, 11]],
    4: [['stellar', 5, 11], ['ch', 7, 11], ['ws', 7, 11]], 6: [['stellar', 7, 11], ['ch', 10, 11], ['ws', 10, 11]], 11: [['stellar', 10, 10], ['ch', 15, 11], ['ws', 15, 10]],
    21: [['stellar', 20, 10], ['ch', 20, 11], ['ws', 20, 10]], 30: [['stellar', 30, 10], ['ch', 30, 11], ['ws', 30, 10]], 41: [['stellar', 40, 10], ['ch', 40, 11], ['ws', 40, 10]],
  };
  for (const r of rows) {
    const got = r.rewards.map(w => { const p = byId.get(w.pack); assert.ok(p?.eventOnly && p.choose && p.back, `gói ${w.pack} là gói chỉ định quà, có ảnh`); assert.match(rw, new RegExp(`'${w.pack}'`)); return [p!.seasons[0], p!.topPrice, p!.levels[0]]; });
    assert.deepEqual(got, want[r.from], `hạng ${r.from}`);
  }
  assert.ok(!packs.some(p => ['tdh-ts3', 'tdh-itm121', 'tdh-cc50'].includes(p.id)), 'đã bỏ các gói làm theo bảng quà sai');
  assert.match(rw, /raise exception 'Top Đặc Huấn đã trao quà/);
});

test('Máy chủ chưa chạy 202611180006 (chỉ trả amount) thì game tự quy ra điểm, không hiện NaN', () => {
  const base = { startsAt: 0, endsAt: 1, ended: false, topN: 50, rewards: [], awarded: false };
  const old = normalizeTopupRace({ ...base, top: [{ rank: 1, name: 'a', amount: 3000, mine: false }], me: { rank: null, amount: 0 } } as never);
  assert.equal(old.top[0].points, 4500);
  assert.equal(old.pointsPerFc, 1.5);
  assert.ok(!('amount' in old.top[0]));
  assert.equal(old.me.points, 0);
  const now = normalizeTopupRace({ ...base, pointsPerFc: 2, top: [{ rank: 1, name: 'a', points: 10, mine: true }], me: { rank: 1, points: 10 } } as never);
  assert.deepEqual([now.top[0].points, now.me.points, now.pointsPerFc], [10, 10, 2]);
});

test('Top Đặc Huấn tính toàn bộ FC đã nạp (202611180009): mốc bắt đầu lùi về 2000, game hiện "đến ngày kết thúc"', () => {
  const sql = readFileSync('supabase/migrations/202611180009_fco_topup_race_all_time.sql', 'utf8');
  assert.match(sql, /update public\.fco_topup_race set starts_at = '2000-01-01 00:00\+07' where id = 1;/);
  const start = Date.parse('2000-01-01T00:00:00+07:00'), end = Date.parse('2026-11-21T00:00:00+07:00');
  assert.ok(isAllTime(start));
  assert.equal(raceSpan(start, end), 'đến 20.11');
  assert.ok(!isAllTime(Date.parse('2026-11-18T00:00:00+07:00')));
  assert.equal(raceSpan(Date.parse('2026-11-18T00:00:00+07:00'), end), '18.11 – 20.11');
});

test('BP admin nạp cũng tính điểm Top Đặc Huấn (202611180015): 10B BP = 1 FC tương đương = 1,5 điểm; thể lệ trong game không nhắc BP', () => {
  const sql = readFileSync('supabase/migrations/202611180015_fco_topup_race_bp.sql', 'utf8');
  assert.match(sql, /add column if not exists bp_per_fc numeric not null default 10000000000;/);
  assert.match(sql, /b\.bp::numeric \/ \(select bp_per_fc from public\.fco_topup_race where id = 1\)/);
  assert.match(sql, /from public\.fco_bp_topups b/);
  assert.match(sql, /revoke all on function public\.fco_topup_race_rows\(\) from public, anon, authenticated;/);
  assert.match(sql, /alter column amount type numeric/);
  const ui = readFileSync('src/TopupRaceBoard.tsx', 'utf8');
  assert.doesNotMatch(ui.replace(/^\s*\/\/.*$/gm, ''), /\bBP nạp|nạp BP|Nạp BP/i, 'thể lệ không nhắc nạp BP');
});
test('BP admin nạp: 1.000đ = 1.500 điểm Top Đặc Huấn, tính lại cả lần nạp cũ (202611180019)', () => {
  const sql = readFileSync('supabase/migrations/202611180019_fco_topup_race_bp_1500.sql', 'utf8');
  // 1.000đ = 10B BP (fco_bp_per_vnd 10.000.000 BP / đ); bp_per_fc 10.000.000 → 1.000 FC tương đương × 1,5 = 1.500 điểm.
  const bpPerFc = Number(/update public\.fco_topup_race set bp_per_fc = (\d+) where id = 1;/.exec(sql)![1]);
  assert.equal(1000 * 10_000_000 / bpPerFc * 1.5, 1500);
  assert.match(sql, /alter column bp_per_fc set default 10000000;/);
  assert.match(sql, /Chưa chạy 202611180015_fco_topup_race_bp\.sql/);
});

test('Top Đặc Huấn hàng tháng 3 chặng (202612020001): Khởi động 1–10, Tăng tốc 11–21, Tổng kết 22–cuối tháng, giờ VN, mỗi chặng bảng riêng', () => {
  const m = readFileSync('supabase/migrations/202612020001_fco_topup_race_monthly.sql', 'utf8');
  assert.match(m, /when m\.d <= 10 then 1 when m\.d <= 21 then 2 else 3/, 'ngày 1–10 / 11–21 / 22–cuối tháng');
  assert.match(m, /p_at at time zone 'Asia\/Ho_Chi_Minh'/, 'tính ngày theo giờ VN');
  assert.match(m, /select case p_idx when 1 then 'Khởi động' when 2 then 'Tăng tốc' else 'Tổng kết' end/);
  assert.match(m, /timestamp '2026-12-01 00:00'/, 'bắt đầu từ tháng 12/2026');
  assert.match(m, /fco_topup_race_rows_in\(st\.starts_at, st\.ends_at\)/, 'bảng của chặng chỉ tính điểm trong khung giờ chặng');
  assert.match(m, /not exists \(select 1 from public\.fco_sub_accounts s where s\.user_id = x\.user_id\)/, 'bỏ acc phụ');
  assert.match(m, /primary key \(stage_key, user_id\)/, 'mỗi người mỗi chặng nhận quà 1 lần');
  assert.match(m, /grant execute on function public\.fco_topup_top\(integer\) to authenticated/);
});

test('Game cũ / máy chủ cũ: thiếu trường chặng thì để trống, không vỡ bảng', () => {
  const base = { startsAt: 0, endsAt: 1, ended: false, topN: 50, rewards: [], awarded: false, top: [], me: { rank: null, points: 0 } };
  const old = normalizeTopupRace(base as never);
  assert.deepEqual([old.stage, old.stages, old.current, old.month, old.upcoming], [null, [], null, '', false]);
  const now = normalizeTopupRace({ ...base, upcoming: true, stage: { index: 2, name: 'Tăng tốc', key: '202612-2' }, current: 1, month: '12/2026',
    stages: [{ index: 1, name: 'Khởi động', startsAt: 0, endsAt: 1 }] } as never);
  assert.equal(now.stage?.name, 'Tăng tốc'); assert.equal(now.current, 1); assert.equal(now.upcoming, true); assert.equal(now.stages.length, 1);
});
test('Banner trang chủ ghi "ĐẶC HUẤN · THÁNG N" (2026-12-06): tháng từ máy chủ, thiếu thì theo giờ VN', async () => {
  const { bannerMonth } = await import('../src/topup-race.ts');
  assert.equal(bannerMonth('12/2026'), 12);
  assert.equal(bannerMonth('01/2027'), 1);
  assert.equal(bannerMonth('', Date.UTC(2026, 11, 31, 18)), 1, '18h UTC 31/12 = 1h 1/1 giờ VN');
  assert.equal(bannerMonth('', Date.UTC(2026, 11, 5)), 12);
  const src = readFileSync('src/TopupRaceBoard.tsx', 'utf8');
  assert.match(src, /<strong>ĐẶC HUẤN<\/strong>\s*<em className="tr-bn-month">THÁNG \{month\}<\/em>/);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /topupRace\?\.stage \? \[\{ key: 'topup', node: <TopupRaceBanner race=\{topupRace\}/, 'chỉ hiện khi máy chủ đã chạy 202612020001 (có chặng)');
});

test('Băng chuyền banner sự kiện trang chủ (2026-12-06): Đường chuyền siêu sao + Đặc huấn, 3 giây đổi, rê chuột thì dừng', () => {
  const src = readFileSync('src/HomeEventBanners.tsx', 'utf8');
  assert.match(src, /export const HOME_BANNER_MS = 3000;/);
  assert.match(src, /if \(n < 2 \|\| hold\) return;/, 'đang rê chuột / tiêu điểm thì không đổi');
  assert.match(src, /onMouseEnter=\{\(\) => setHold\(true\)\} onMouseLeave=\{\(\) => setHold\(false\)\}/);
  assert.match(src, /\[\.\.\.banners, banners\[0\]\]/, 'bản sao banner đầu để vòng lại không trượt ngược');
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /EVENT_BILAC_ENABLED \? \[\{ key: 'bilac', node: <BilacHomeBanner onOpen=\{\(\) => switchView\('bilac'\)\}\/> \}\]/, 'bấm banner vào thẳng sự kiện');
  assert.match(app, /topupRace\?\.stage \? \[\{ key: 'topup', node: <TopupRaceBanner race=\{topupRace\}/);
  // Cột .hb-stack giữ vị trí (băng chuyền + banner Ý nghĩa các mùa thẻ bên dưới), thu nhỏ 15% quanh góc phải trên.
  assert.match(readFileSync('src/home-banners.css', 'utf8'), /\.hb-stack\{position:absolute;top:calc\(var\(--ticker-h,30px\) \+ 10px\);right:calc\(4% \+ 80px\);z-index:6;width:268px;[^}]*scale:\.85;transform-origin:100% 0\}/, 'mép phải thẳng mép phải thanh tím trên cùng');
});

test('Banner Ý nghĩa các mùa thẻ (2026-12-06): sát dưới băng chuyền, bấm mở bảng', () => {
  const src = readFileSync('src/HomeEventBanners.tsx', 'utf8');
  assert.match(src, /<div className="hb-stack">\{n > 0 && <div className=\{`hb-wrap/, 'cùng cột với băng chuyền');
  assert.match(src, /\}\{below\}<\/div>;/, 'nằm ngay dưới băng chuyền');
  assert.match(src, /<b>Ý NGHĨA CÁC MÙA THẺ<\/b>/);
  const app = readFileSync('src/App.tsx', 'utf8');
  // 2026-12-06 người dùng: "Banner cập nhật nằm tại vị trí ý nghĩa các mùa thẻ" → Thông tin cập nhật ngay dưới băng chuyền, Ý nghĩa các mùa thẻ xuống dưới.
  assert.match(app, /below=\{<><UpdateNotesBanner latest=\{latestUpdate\(\)\} fresh=\{updateFresh\} onOpen=\{openUpdateNotes\}\/><SeasonGuideBanner onOpen=\{\(\) => setSeasonGuideOpen\(true\)\}\/><\/>\}/);
  assert.match(app, /\{seasonGuideOpen && <Modal label="Ý nghĩa các mùa thẻ"[^]*?<SeasonGuide\/><\/Modal>\}/);
});

test('Bảng Ý nghĩa các mùa thẻ: nội dung từ ynghiamuathe.docx (src/season-guide.json) phủ đủ mọi mùa trong game, 3 nhóm, lọc + tìm không dấu', async () => {
  const { SEASON_GUIDE, filterSeasonGuide } = await import('../src/SeasonGuide.tsx');
  const { TIERS } = await import('../src/game.ts');
  const { EXCLUSIVE_SEASONS } = await import('../src/season-names.ts');
  assert.deepEqual(SEASON_GUIDE.map(g => [g.key, g.items.length]), [['vn', 51], ['cn', 4], ['tfc', 5]]);  // 2026-12-23 thêm Blue Lock (BL);  // 2026-12-22 thêm 26TY-N (số 51); 2026-12-22 thêm 25UCL (nhóm vn, số 49); 2026-12-09 thêm Dragon Ball (DB), 2026-12-15 Phoenix Rising (PXR)
  const items = SEASON_GUIDE.flatMap(g => g.items);
  assert.deepEqual(items.map(i => i.no), items.map((_, i) => i + 1), 'số thứ tự liên tục');
  assert.deepEqual([...items.map(i => i.tier)].sort(), [...TIERS].sort(), 'mỗi mùa trong game đúng một dòng');
  for (const i of items) assert.ok(i.name && i.date && /[.!?]$/.test(i.text), i.tier);
  assert.deepEqual(SEASON_GUIDE[2].items.map(i => i.tier).sort(), [...EXCLUSIVE_SEASONS].sort(), 'nhóm TFC VIP = mùa độc quyền');
  assert.match(SEASON_GUIDE[1].note, /Trung Quốc/);
  assert.deepEqual(filterSeasonGuide(SEASON_GUIDE, 'cn', '').flatMap(g => g.items.map(i => i.tier)), ['el', 'tkl', 'ml', 'tsubasa']);
  assert.deepEqual(filterSeasonGuide(SEASON_GUIDE, 'all', 'than thoai song').flatMap(g => g.items.map(i => i.tier)), ['my']);
  assert.deepEqual(filterSeasonGuide(SEASON_GUIDE, 'all', 'QUA BONG VANG').flatMap(g => g.items.map(i => i.tier)), ['bdo']);
  assert.deepEqual(filterSeasonGuide(SEASON_GUIDE, 'vn', 'naruto'), []);
  assert.match(readFileSync('src/home-banners.css', 'utf8'), /\.sg-modal \.modal-panel\{width:min\(1060px,100%\)/);
});

test('Quà Top Đặc Huấn tháng 12/2026 theo chặng (202612060004) khớp dachuanT12_2026.xlsx: 3 chặng × Top 1–10, gói tdhm-* chỉ định có ảnh', () => {
  const rw = readFileSync('supabase/migrations/202612060004_fco_topup_race_t12_rewards.sql', 'utf8');
  const table = JSON.parse(readFileSync('scripts/data/topup-race-rewards.json', 'utf8')) as { stages: { season: string; code: string; choose: number; level: number }[][][] };
  const packs = (JSON.parse(readFileSync('src/packs.json', 'utf8')) as { packs: { id: string; seasons: string[]; topPrice: number | null; levels: number[]; eventOnly?: boolean; choose?: boolean; back: string | null; price: number }[] }).packs;
  const byId = new Map(packs.map(p => [p.id, p]));
  const rows = [...rw.matchAll(/^ {2}\((\d), (\d+), (\d+), '(\[.*?\])', ''\)/gm)].map(m => ({ stage: +m[1], from: +m[2], to: +m[3], rewards: JSON.parse(m[4]) as { pack: string; count: number }[] }));
  assert.equal(rows.length, 30);
  assert.deepEqual(table.stages.map(s => s.length), [10, 10, 10]);
  for (const r of rows) {
    assert.equal(r.from, r.to, 'mỗi hạng một dòng');
    const want = table.stages[r.stage - 1][r.from - 1];
    assert.deepEqual(r.rewards.map(w => { const p = byId.get(w.pack); assert.ok(p?.eventOnly && p.choose && p.back && existsSync(`public${p.back}`), `gói ${w.pack} là gói chỉ định quà, có ảnh`); assert.equal(w.count, 1); return [p!.seasons[0], p!.topPrice, p!.levels[0]]; }),
      want.map(x => [x.season, x.choose, x.level]), `chặng ${r.stage} hạng ${r.from}`);
  }
  // Vài ô đối chiếu thẳng với Excel (B2, C5, D11).
  assert.deepEqual(rows[0].rewards.map(w => w.pack), ['tdhm-dr-c5-13', 'tdhm-ws-c5-13', 'tdhm-ip-c5-8']);
  assert.deepEqual(rows[13].rewards.map(w => w.pack), ['tdhm-el-c15-6', 'tdhm-tsu-c5-11', 'tdhm-prm-c5-12']);
  assert.deepEqual(rows[29].rewards.map(w => w.pack), ['tdhm-my-c15-3', 'tdhm-ip-c15-7', 'tdhm-tsu-c15-10']);
  const ids = new Set(rows.flatMap(r => r.rewards.map(w => w.pack)));
  assert.equal(packs.filter(p => p.id.startsWith('tdhm-') && !p.id.startsWith('tdhm-bl-')).length, ids.size, 'không thừa gói tdhm-* (gói BL của chặng Tổng kết: 202612280001)');
  assert.ok(rw.includes(`) < ${ids.size} then`), 'bước chặn đếm đủ gói trên máy chủ');
  for (const id of ids) assert.match(rw, new RegExp(`'${id}'`));
  assert.ok(packs.filter(p => p.id.startsWith('tdhm-')).every(p => p.price > 0 && p.price <= 1e12), 'giá gói trong trần 1.000 tỷ');
});

test('Băng chuyền banner có mũi tên trái / phải chuyển nhanh (2026-12-06), phím ← / →', () => {
  const src = readFileSync('src/HomeEventBanners.tsx', 'utf8');
  assert.match(src, /className="hb-arrow is-prev" aria-label="Banner trước" onClick=\{prev\}/);
  assert.match(src, /className="hb-arrow is-next" aria-label="Banner sau" onClick=\{next\}/);
  assert.match(src, /e\.key === 'ArrowLeft'[^]*?prev\(\)[^]*?e\.key === 'ArrowRight'[^]*?next\(\)/);
  assert.match(src, /setSmooth\(false\); setAt\(n\);/, 'lùi từ banner đầu: nhảy sang bản sao rồi trượt lùi về banner cuối');
  assert.match(readFileSync('src/home-banners.css', 'utf8'), /\.hb-arrow\{position:absolute;top:50%;z-index:8;/);
});

test('Banner Thông tin cập nhật (2026-12-06): dưới Ý nghĩa các mùa thẻ, nhãn MỚI tới khi mở, bảng liệt kê đợt mới nhất trước', async () => {
  const { UPDATE_NOTES, updateUnseen, UPDATE_SEEN_KEY } = await import('../src/update-notes.ts');
  // Đợt 15/12/2026 (người dùng 2026-12-15, đúng câu chữ người dùng) thứ 2, 10/12 thứ 3, 06/12 thứ 4; đứng đầu là đợt 24/12/2026 (người dùng 2026-12-24).
  assert.equal(UPDATE_NOTES[0].date, '24/12/2026'); assert.equal(UPDATE_NOTES[0].title, 'BIG UPDATE'); assert.equal(UPDATE_NOTES[0].items.length, 15);
  assert.equal(UPDATE_NOTES[1].date, '15/12/2026');
  assert.deepEqual(UPDATE_NOTES[1].items, ['Ra mắt mùa độc quyền mới: PHOENIX RISING', 'Thêm trạng thái khôi phục khi đập thẻ', 'Cập nhật quà sự kiện đập 8',
    'Thêm vầng sáng cho miniface các mùa cao cấp', 'Fix 1 vài lỗi']);
  // Đợt 10/12/2026 (ban đầu ghi 09/12, người dùng đổi) (người dùng 2026-12-10, đúng câu chữ người dùng, chỉ sửa lỗi gõ "Ra mẳt sự" → "Ra mắt sự kiện") đứng đầu, đợt 06/12 lùi xuống thứ 2.
  assert.equal(UPDATE_NOTES[2].date, '10/12/2026');
  assert.deepEqual(UPDATE_NOTES[2].items, ['Ra mắt mùa thẻ mới - Dragon Ball', 'Thay đổi intro, nền mang chủ đề Dragon Ball', 'Thêm 2 huyền thoại L.Messi và C.Ronaldo mùa ITM',
    'Ra mắt sự kiện G.O.A.T tri ân 2 huyền thoại', 'Tăng giá mức thẻ +8 tất cả các mùa thẻ', 'Thay đổi cơ chế áp dụng thuế bán cầu thủ', 'Thêm đặc quyền Supreme',
    'Yêu cầu mã xác nhận tối đa 3 tài khoản mỗi người chơi', 'Ra mắt sự kiện tạo thẻ của riêng bạn', 'Ảnh nền có thể thay đổi ngày/đêm theo thời gian thực', 'Fix 1 số lỗi']);  // 3 dòng bổ sung (người dùng 2026-12-10)
  assert.equal(UPDATE_NOTES[3].date, '06/12/2026');
  assert.deepEqual(UPDATE_NOTES[3].items, ['Thêm mùa Mythic (MY) độc quyền TFC VIP', 'Thêm intro và mật khẩu cấp 2', 'Thay đổi giao diện trang chủ với chủ đề Naruto',
    'Khởi động chặng đua Đặc huấn tháng 12', 'Thêm trang Ý nghĩa các mùa thẻ', 'Sửa một vài lỗi']);
  for (const n of UPDATE_NOTES) assert.match(n.date, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.equal(updateUnseen(() => null), true, 'chưa mở: hiện MỚI');
  assert.equal(updateUnseen(k => k === UPDATE_SEEN_KEY ? '24/12/2026#15' : null), false, 'đã mở bản mới nhất: ẩn MỚI');
  assert.equal(updateUnseen(k => k === UPDATE_SEEN_KEY ? '15/12/2026#5' : null), true, 'mới xem đợt 15/12: đợt 24/12 hiện MỚI');
  assert.equal(updateUnseen(k => k === UPDATE_SEEN_KEY ? '10/12/2026' : null), true, 'đã xem đợt 10/12 trước khi bổ sung 2 dòng: hiện MỚI lại');
  assert.equal(updateUnseen(k => k === UPDATE_SEEN_KEY ? '10/12/2026#8' : null), true, 'đợt cùng ngày có thêm dòng: hiện MỚI lại');
  assert.equal(updateUnseen(k => k === UPDATE_SEEN_KEY ? '10/12/2026#10' : null), true, 'đã xem bản 10 dòng: thêm dòng ngày/đêm thì hiện MỚI lại');
  assert.equal(updateUnseen(k => k === UPDATE_SEEN_KEY ? '06/12/2026' : null), true, 'mới xem đợt 06/12: đợt 10/12 hiện MỚI');
  assert.equal(updateUnseen(() => '01/12/2026'), true, 'có bản mới hơn bản đã xem: hiện MỚI lại');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  const { UpdateNotes, UpdateNotesBanner } = await import('../src/UpdateNotes.tsx');
  const html = renderToStaticMarkup(createElement(UpdateNotes, { notes: UPDATE_NOTES }));
  assert.match(html, /BIG UPDATE 24\/12\/2026<em>Mới nhất<\/em>[^]*Cập nhật ngày 15\/12\/2026<\/h3>/);
  assert.equal((html.match(/<li>/g) ?? []).length, 15 + 5 + 11 + 6);
  assert.match(renderToStaticMarkup(createElement(UpdateNotesBanner, { latest: UPDATE_NOTES[0], fresh: true, onOpen() {} })), /THÔNG TIN CẬP NHẬT[^]*hb-news-new/);
  assert.doesNotMatch(renderToStaticMarkup(createElement(UpdateNotesBanner, { latest: UPDATE_NOTES[0], fresh: false, onOpen() {} })), /hb-news-new/);
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /\{updateNotesOpen && <Modal label="Thông tin cập nhật" className="un-modal"[^]*?<UpdateNotes notes=\{UPDATE_NOTES\}\/><\/Modal>\}/);
});

test('Chặng Tổng kết tính tổng cả 3 chặng (202612060006): máy chủ trả stage.countFrom, bảng ghi "tính tổng điểm cả 3 chặng"', async () => {
  const { stageCumulative } = await import('../src/topup-race.ts');
  const start = Date.parse('2026-12-22T00:00:00+07:00'), month = Date.parse('2026-12-01T00:00:00+07:00');
  assert.equal(stageCumulative({ startsAt: start, stage: { index: 3, name: 'Tổng kết', key: '202612-3', countFrom: month } }), true);
  assert.equal(stageCumulative({ startsAt: month, stage: { index: 1, name: 'Khởi động', key: '202612-1', countFrom: month } }), false);
  assert.equal(stageCumulative({ startsAt: start, stage: { index: 3, name: 'Tổng kết', key: '202612-3' } }), false, 'máy chủ chưa chạy 0006: không ghi');
  assert.match(readFileSync('src/TopupRaceBoard.tsx', 'utf8'), /stageCumulative\(race\) \? ' · tính tổng điểm cả 3 chặng' : ''/);
  assert.doesNotMatch(readFileSync('src/TopupRaceBoard.tsx', 'utf8'), /Mỗi tháng 3 chặng: Khởi động/, 'đã bỏ đoạn thể lệ dưới bảng quà (người dùng 2026-12-06)');
  const sql = readFileSync('supabase/migrations/202612060006_fco_topup_race_final_total.sql', 'utf8');
  assert.match(sql, /when p_idx = 3 then date_trunc\('month', p_starts at time zone 'Asia\/Ho_Chi_Minh'\) at time zone 'Asia\/Ho_Chi_Minh' else p_starts end/);
});

test('Chặng Tổng kết đổi quà sang gói BLUE LOCK +8 (202612280001): mỗi hạng 1 gói, chỉ định 5 / 7 / 10 / 12 / 15 / 17 / 20 / 22 / 25 / 27, chỉ thay chặng 3', async () => {
  const { allPacks, packOdds, players } = await import('../src/game.ts');
  const sql = readFileSync('supabase/migrations/202612280001_fco_topup_race_final_bl.sql', 'utf8');
  const rows = [...sql.matchAll(/^ {2}\((\d), (\d+), (\d+), '(\[.*?\])', ''\)/gm)].map(m => ({ stage: +m[1], from: +m[2], to: +m[3], rewards: JSON.parse(m[4]) as { pack: string; count: number }[] }));
  const choose = [5, 7, 10, 12, 15, 17, 20, 22, 25, 27];
  assert.deepEqual(rows, choose.map((n, i) => ({ stage: 3, from: i + 1, to: i + 1, rewards: [{ pack: `tdhm-bl-c${n}-8`, count: 1 }] })));
  assert.match(sql, /^delete from public\.fco_topup_stage_rewards where stage = 3;$/m, 'không đụng quà chặng 1, 2');
  for (const n of choose) {
    const id = `tdhm-bl-c${n}-8`, p = allPacks.find(x => x.id === id);
    assert.ok(p, id); assert.equal(p.name, `BL chỉ định ${n} (+8)`);
    assert.ok(existsSync(`public/assets/custom/${id}-back.webp`) && existsSync(`public/assets/thumb/custom/${id}-back.webp`), `ảnh ${id}`);
    assert.ok(sql.includes(`'${id}'`));
    const { pool, levels } = packOdds(p);
    assert.equal(pool.length, n); assert.deepEqual(levels.map(l => l.level), [8]);
    assert.ok(pool.every(r => players.find(x => x.id === r.player.id)!.tier === 'bluelock'));
  }
  const raw = (JSON.parse(readFileSync('src/packs.json', 'utf8')) as { packs: { id: string; choose?: boolean; eventOnly?: boolean; levels: number[] }[] }).packs.filter(p => p.id.startsWith('tdhm-bl-'));
  assert.equal(raw.length, 10); assert.ok(raw.every(p => p.choose && p.eventOnly));
});

test('Chặng Tổng kết giữ gói IP + TSUBASA, chỉ thay gói MY bằng BL +8 (202612300013, thay 202612280001)', () => {
  const read = (f: string) => [...readFileSync(`supabase/migrations/${f}`, 'utf8').matchAll(/^ {2}\(3, (\d+), (\d+), '(\[.*?\])', ''\)/gm)].map(m => ({ from: +m[1], to: +m[2], packs: (JSON.parse(m[3]) as { pack: string; count: number }[]).map(w => `${w.pack} x${w.count}`) }));
  const old = read('202612060004_fco_topup_race_t12_rewards.sql'), now = read('202612300013_fco_topup_race_final_bl_keep.sql'), choose = [5, 7, 10, 12, 15, 17, 20, 22, 25, 27];
  assert.equal(old.length, 10); assert.ok(old.every(r => r.packs[0].startsWith('tdhm-my-')));
  assert.deepEqual(now, old.map((r, i) => ({ ...r, packs: [`tdhm-bl-c${choose[i]}-8 x1`, ...r.packs.slice(1)] })));
  const sql = readFileSync('supabase/migrations/202612300013_fco_topup_race_final_bl_keep.sql', 'utf8'), have = new Set((JSON.parse(readFileSync('src/packs.json', 'utf8')) as { packs: { id: string }[] }).packs.map(p => p.id));
  assert.match(sql, /^delete from public\.fco_topup_stage_rewards where stage = 3;$/m, 'không đụng quà chặng 1, 2');
  for (const id of new Set(now.flatMap(r => r.packs.map(p => p.slice(0, -3))))) { assert.ok(have.has(id), id); assert.ok(sql.includes(`'${id}'`), `kiểm tra trước ${id}`); }
});
