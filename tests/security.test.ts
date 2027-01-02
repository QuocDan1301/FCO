import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Soát bảo mật 2026-12-17: tfcvip.com không có header chống nhúng (GitHub Pages) → mọi trang HTML tự chặn bị nhúng từ tên miền khác.
test('Chặn nhúng trang (clickjacking): mọi trang HTML ẩn khi nằm trong khung khác tên miền, chạy trước mọi script khác', () => {
  for (const f of ['index.html', 'nap.html', 'quan-ly-nap.html', 'quan-tri.html']) {
    const html = readFileSync(f, 'utf8');
    const i = html.indexOf('<script id="anti-frame">');
    assert.ok(i > 0, f);
    assert.equal(html.indexOf('<script'), i, `${f}: chặn nhúng phải là script đầu tiên`);
    const code = html.slice(i, html.indexOf('</script>', i));
    assert.match(code, /if \(window\.self === window\.top\) return;/, f);
    assert.match(code, /window\.top\.location\.origin === window\.location\.origin\) return;/, `${f}: khung cùng tên miền (#fs-frame) vẫn chạy`);
    assert.match(code, /style\.setProperty\("display", "none", "important"\)/, f);
  }
});

// Vá bảo mật 202611140009: sự kiện ẩn không gọi được, BXH giá trị đội hình máy chủ tự tính, lượt xem chống gọi dồn, ví không nhận điểm tự khai.
test('Vá bảo mật (202611140009): khoá API sự kiện ẩn, máy chủ tự tính giá trị đội hình, chống thổi phồng lượt xem', () => {
  const sql = readFileSync('supabase/migrations/202611140009_fco_security_fixes.sql', 'utf8');
  for (const fn of ['fco_bilac_play(integer, text)', 'fco_event_play(integer, text)', 'fco_event_mission(text)', 'fco_player_views_cleanup()'])
    assert.ok(sql.includes(`revoke all on function public.${fn} from public, anon, authenticated;`), fn);
  assert.match(sql, /v := public\.fco_squad_value\(uid\);/);
  assert.doesNotMatch(sql.slice(sql.indexOf('create or replace function public.fco_rank_squad')), /values \(uid, p_value/);
  assert.match(sql, /now\(\) - prev >= interval '20 seconds'/);
  assert.match(sql, /perform public\.fco_wallet_lock\(uid, 0\);/);
  // Game không gọi các API đã khoá khi sự kiện đang ẩn.
  const config = readFileSync('src/config.ts', 'utf8');
  assert.match(config, /EVENT_NCSS_ENABLED = false/);
  // Bi Lắc mở lại 2026-12-11: phải có migration trả quyền fco_bilac_play cho người chơi đăng nhập (khách vẫn bị chặn).
  // 2026-12-18 ẩn lại: game tắt cờ + migration thu quyền fco_bilac_play.
  assert.match(config, /EVENT_BILAC_ENABLED = false/);
  assert.match(readFileSync('supabase/migrations/202612180004_fco_bilac_hide.sql', 'utf8'), /revoke all on function public\.fco_bilac_play\(integer, text\) from public, anon, authenticated;/);
  const reopen = readFileSync('supabase/migrations/202612110002_fco_bilac_reopen.sql', 'utf8');
  assert.match(reopen, /grant execute on function public\.fco_bilac_play\(integer, text\) to authenticated;/);
  assert.match(reopen, /revoke all on function public\.fco_bilac_play\(integer, text\) from public, anon;/);
});
test('Chống gian lận (202611140010): sổ nghi vấn, chống dò gift code, nút khiên admin', () => {
  const sql = readFileSync('supabase/migrations/202611140010_fco_cheat_guard.sql', 'utf8');
  for (const kind of ['squad_value', 'ranked_ovr', 'views_spam', 'save_tamper', 'gift_guess']) assert.ok(sql.includes(`'${kind}'`), kind);
  assert.match(sql, /revoke all on public\.fco_cheat_flags from public, anon, authenticated;/);
  assert.match(sql, /revoke all on function public\.fco_flag\(uuid, text, jsonb\) from public, anon, authenticated;/);
  assert.match(sql, /raise exception 'FCO_GIFT_TOO_MANY'/);
  assert.match(sql, /return jsonb_build_object\('error', 'FCO_GIFT_INVALID'\);/);
  for (const fn of ['fco_admin_cheat_flags', 'fco_admin_cheat_review', 'fco_admin_guard_summary']) {
    const body = sql.slice(sql.indexOf(`function public.${fn}(`), sql.indexOf('$$;', sql.indexOf(`function public.${fn}(`)));
    assert.match(body, /fco_require_admin\(\)/, `${fn} chỉ admin`);
  }
  const wallet = readFileSync('src/wallet.ts', 'utf8');
  assert.match(wallet, /if \('error' in result\) throw new Error\(walletMessage\(result\.error\)\);/);
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /\{isAdmin && \(\(\) => \{ const unsafe/);
  assert.match(app, /onClick=\{\(\) => openAdminPage\('guard'\)\}/, 'nút khiên mở trang Quản trị riêng ở mục Chống gian lận');
  const admin = readFileSync('src/AdminPanel.tsx', 'utf8');
  assert.match(admin, /id: 'guard', label: 'Chống gian lận'/);
});
test('Tự đồng bộ dữ liệu kho thẻ (202611140014): GitHub Actions sau deploy + admin mở bản mới; service_role chỉ dùng 4 hàm đồng bộ', () => {
  const sql = readFileSync('supabase/migrations/202611140014_fco_catalog_service_sync.sql', 'utf8');
  assert.equal((sql.match(/public\.fco_require_catalog_writer\(\)/g) ?? []).length, 6, 'định nghĩa + thu quyền + 4 hàm đồng bộ');
  assert.doesNotMatch(sql, /fco_admin_inventory_enforce/);
  const wf = readFileSync('.github/workflows/deploy.yml', 'utf8');
  assert.match(wf, /sync-catalog:\n\s+needs: deploy/);
  assert.match(wf, /SUPABASE_SERVICE_ROLE_KEY: \$\{\{ secrets\.SUPABASE_SERVICE_ROLE_KEY \}\}/);
  const script = readFileSync('scripts/sync-catalog.ts', 'utf8');
  assert.match(script, /process\.exit\(0\)/, 'chưa có secret thì bỏ qua, deploy vẫn xanh');
  assert.doesNotMatch(script, /eyJ[A-Za-z0-9_-]{20,}|sb_secret_/, 'không chứa khoá');
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /if \(import\.meta\.env\.DEV \|\| !isAdmin/, 'bản chạy thử không tự đồng bộ');
  assert.match(app, /if \(newer\) \{ notify\('Tab này đang chạy bản game cũ/, 'tab bản cũ không tự đồng bộ');
  assert.match(readFileSync('src/GuardPanel.tsx', 'utf8'), /if \(!synced && await api\.stale\(\)\) throw new Error\(STALE\);/);
  assert.match(readFileSync('src/InventoryAdmin.tsx', 'utf8'), /if \(await checkForUpdate\(\)\) throw new Error/);
});
test('Giá trị đội hình (202611140015): cập nhật khi lưu, bỏ ghi sổ khai khống (báo nhầm do lệch thời gian)', () => {
  const sql = readFileSync('supabase/migrations/202611140015_fco_squad_value_refresh.sql', 'utf8');
  const rank = sql.slice(sql.indexOf('create or replace function public.fco_rank_squad('), sql.indexOf('$$;', sql.indexOf('create or replace function public.fco_rank_squad(')));
  assert.doesNotMatch(rank, /fco_flag/);
  assert.match(sql, /perform public\.fco_squad_rank_refresh\(owner_id\);\n\s+return jsonb_build_object\('revision'/);
  assert.match(sql, /perform public\.fco_plus8_from_history\(owner_id, saved\.data\);/, 'giữ tự bù +8 của 202611140013');
  assert.match(sql, /delete from public\.fco_cheat_flags where kind = 'squad_value';/);
});
test('Mã dữ liệu kho thẻ tính lúc build, mọi trình duyệt dùng chung (Safari lệch Math.pow, sự cố 2026-11-14)', async () => {
  const vite = readFileSync('vite.config.ts', 'utf8');
  assert.match(vite, /__CATALOG_VERSION__: JSON\.stringify\(CATALOG_VERSION\)/);
  assert.match(vite, /scripts\/print-catalog-version\.ts/);
  const src = readFileSync('src/inventory-catalog.ts', 'utf8');
  assert.match(src, /BUILT_VERSION \? Promise\.resolve\(BUILT_VERSION\) : computeCatalogVersion\(\)/);
  // Không có hằng build (test / script Node) thì tự tính, ra đúng mã 64 ký tự hex.
  const { catalogVersion, computeCatalogVersion } = await import('../src/inventory-catalog.ts');
  const v = await catalogVersion();
  assert.match(v, /^[0-9a-f]{64}$/);
  assert.equal(v, await computeCatalogVersion());
});
test('Vòng đua BXH GLXH + Penalty (202611140017): Top 1–3 = 4.000 / 3.000 / 2.000 FC, vòng 1 hết 23:59 15/11/2026, mỗi vòng 7 ngày', async () => {
  const sql = readFileSync('supabase/migrations/202611140017_fco_rank_rounds.sql', 'utf8');
  assert.match(sql, /values \(1, 1, timestamptz '2026-11-15 23:59:00\+07'\)/);
  assert.match(sql, /prizes integer\[\] not null default '\{4000,3000,2000\}'/);
  assert.match(sql, /period interval not null default interval '7 days'/);
  assert.match(sql, /coalesce\(u\.banned_until, '-infinity'\) < now\(\)/, 'tài khoản bị khoá không nhận quà');
  assert.match(sql, /update public\.fco_ranked set points = 1000, wins = 0, draws = 0, losses = 0/);
  assert.match(sql, /update public\.fco_ranks set penalty_best = 0, penalty_at = null/);
  const { roundLeft } = await import('../src/rank-round.ts');
  const end = Date.UTC(2026, 10, 15, 16, 59);
  assert.deepEqual(roundLeft(end, end - (86400 + 3 * 3600 + 62) * 1000), { done: false, text: '1 ngày 03:01:02' });
  assert.deepEqual(roundLeft(end, end + 5000), { done: true, text: '00:00:00' });
});
test('GLXH (202611140016): máy chủ tự tính OVR từng ô từ bộ dữ liệu (vị trí, CLB, QG, mùa, luật team color); đội máy theo điểm', async () => {
  const sql = readFileSync('supabase/migrations/202611140016_fco_ranked_server_ovr.sql', 'utf8');
  assert.match(sql, /finals := public\.fco_ranked_final_ovrs\(items\);/);
  assert.match(sql, /claimed := coalesce\(finals\[idx\]/);
  assert.match(sql, /115 \+ \(me\.points - 1000\) \/ 20/);
  assert.doesNotMatch(sql, /my_ovr \+ floor\(random\(\) \* 9\)::integer - 4/, 'đội máy không còn bám OVR đội mình');
  const { catalogRules, catalogPlayers } = await import('../src/inventory-catalog.ts');
  const r = catalogRules().ranked;
  assert.equal(r.lineupBonus, 5);
  assert.equal(r.labels.LCB, 'CB');
  assert.equal(r.penalty.ST.GK, 40);
  assert.deepEqual(r.identity.season.map(t => t.minPlayers), [3, 6, 8, 11]);
  const row = catalogPlayers()[0];
  assert.equal(row.length, 15, 'nhóm giá (phần tử 13, migration 202611170004) + CSA vàng gốc (phần tử 14, migration 202612230007) + 5 nhóm chỉ số thật (phần tử 15, migration 202612230010)');
  assert.ok(Array.isArray(row[8]) && Array.isArray(row[9]));
});

test('Deploy GitHub Pages không đăng bản offline mothe.html (build:web, 2026-11-20)', () => {
  const wf = readFileSync('.github/workflows/deploy.yml', 'utf8');
  assert.match(wf, /- run: npm run build:web/);
  assert.doesNotMatch(wf, /- run: npm run build\s*\n/);
});

test('Chặn bản game mở từ file tải về (202611200009): pre-request từ chối Origin "null", không chặn yêu cầu không có Origin', () => {
  const sql = readFileSync('supabase/migrations/202611200009_fco_block_file_clients.sql', 'utf8');
  assert.match(sql, /lower\(coalesce\(h->>'origin', ''\)\) = 'null'/);
  assert.match(sql, /alter role authenticator set pgrst\.db_pre_request = ''public\.fco_pre_request''/);
  assert.match(sql, /notify pgrst, 'reload config';/);
});


// Mã 2 lớp cho admin (2026-12-02, sau vụ acc Admin bị đăng nhập trên máy lạ): mọi lệnh admin cần phiên aal2.
test('Admin cần mã xác thực 2 lớp (202612020002): fco_require_admin chặn aal1, game mở màn nhập mã trước Quản trị', async () => {
  const sql = readFileSync('supabase/migrations/202612020002_fco_admin_mfa.sql', 'utf8');
  assert.match(sql, /create or replace function public\.fco_require_admin\(\)/);
  assert.match(sql, /coalesce\(auth\.jwt\(\)->>'aal', 'aal1'\) <> 'aal2' then raise exception 'FCO_ADMIN_MFA'/);
  const app = readFileSync('src/App.tsx', 'utf8');
  // Từ 2026-12-05 Quản trị là trang riêng quan-tri.html: game không còn dựng AdminPanel, trang riêng bọc trong AdminMfaGate.
  assert.doesNotMatch(app, /<AdminPanel|from '\.\/AdminPanel'/, 'Game không còn chứa bảng Quản trị');
  const page = readFileSync('src/standalone/quan-tri-main.tsx', 'utf8');
  assert.match(page, /<AdminMfaGate><AdminOnly><AdminApp /, 'Trang Quản trị phải nằm trong AdminMfaGate');
  assert.match(readFileSync('vite.config.ts', 'utf8'), /admin: "quan-tri\.html"/, 'quan-tri.html có trong bản build game');
  assert.match(readFileSync('quan-tri.html', 'utf8'), /src\/standalone\/quan-tri-main\.tsx/);
  assert.match(app, /!isAdmin \|\| !adminMfa \|\| !online/, 'Không tự đồng bộ dữ liệu khi chưa nhập mã');
  const { walletMessage } = await import('../src/wallet-state.ts');
  assert.match(walletMessage(new Error('FCO_ADMIN_MFA')), /mã xác thực 2 lớp/);
});
// Lớp bảo mật 202612020003: nhật ký admin, nhật ký xoá acc, mua bán giữa acc chung máy, đặc quyền xem trước cần aal2.
test('Lớp bảo mật (202612020003): ghi lệnh admin, chụp acc bị xoá, ghi sổ mua bán giữa acc chung máy', () => {
  const sql = readFileSync('supabase/migrations/202612020003_fco_security_layers.sql', 'utf8');
  assert.match(sql, /perform public\.fco_admin_audit_note\(uid\)/);
  assert.match(sql, /'FCO_ADMIN_MFA'/, 'vẫn giữ bắt mã 2 lớp khi định nghĩa lại fco_require_admin');
  assert.match(sql, /create trigger fco_log_account_delete before delete on auth\.users/);
  assert.match(sql, /create trigger fco_mkt_linked_check after update of status on public\.fco_mkt_orders/);
  assert.match(sql, /fco_flag\(new\.user_id, 'linked_trade'/);
  for (const t of ['fco_admin_audit', 'fco_deleted_accounts']) {
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`));
    assert.match(sql, new RegExp(`revoke all on public\\.${t} from public, anon, authenticated`));
  }
  assert.match(sql, /exception when others then null; -- không bao giờ chặn việc xoá/);
  assert.match(sql, /exception when others then null; -- không bao giờ chặn khớp lệnh/);
});
// 1 tài khoản – 1 thiết bị 202612030002: phiên đăng nhập mới nhất được chơi, phiên cũ bị máy chủ từ chối và game tự đăng xuất.
test('1 tài khoản – 1 thiết bị (202612030002): máy chủ chặn phiên cũ bằng FCO_OTHER_DEVICE, game tự đăng xuất máy cũ', async () => {
  const sql = readFileSync('supabase/migrations/202612030002_fco_single_device.sql', 'utf8');
  assert.match(sql, /create or replace function public\.fco_require_account\(\)/);
  assert.match(sql, /'FCO_ACCOUNT_LOCKED'/, 'vẫn giữ chặn tài khoản bị khoá khi định nghĩa lại fco_require_account');
  assert.match(sql, /if public\.fco_session_superseded\(\) then raise exception 'FCO_OTHER_DEVICE'/);
  assert.match(sql, /delete from auth\.sessions where user_id = uid and id <> sid/);
  assert.match(sql, /revoke all on function public\.fco_session_superseded\(\), public\.fco_session_claim\(\) from public, anon/);
  const { createSessionGuard, sessionIdOf, OTHER_DEVICE_MESSAGE } = await import('../src/session-guard.ts');
  const token = `x.${Buffer.from(JSON.stringify({ sub: 'u', name: 'Đội bóng', session_id: 'abc' })).toString('base64url')}.y`;
  assert.equal(sessionIdOf(token), 'abc');
  assert.equal(sessionIdOf('rác'), null);
  assert.equal(sessionIdOf(null), null);
  const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
  let kicks = 0;
  const guard = createSessionGuard(() => { kicks++; });
  const res = await guard.fetch(reply(403, { code: '42501', message: 'FCO_OTHER_DEVICE' }))('https://x.supabase.co/rest/v1/rpc/fco_wallet_state');
  assert.equal((await res.json()).message, 'FCO_OTHER_DEVICE', 'thân lỗi vẫn đọc được ở chỗ gọi');
  await guard.fetch(reply(403, { message: 'FCO_OTHER_DEVICE' }))(new URL('https://x.supabase.co/rest/v1/rpc/fco_inv_open'));
  assert.equal(kicks, 1, 'mỗi phiên chỉ báo out một lần');
  kicks = 0;
  const calm = createSessionGuard(() => { kicks++; });
  await calm.fetch(reply(400, { message: 'FCO_NOT_ENOUGH_FC' }))('https://x.supabase.co/rest/v1/rpc/fco_wallet_spend');
  await calm.fetch(reply(200, 'FCO_OTHER_DEVICE'))('https://x.supabase.co/rest/v1/rpc/fco_live_feed');
  await calm.fetch(reply(403, { message: 'FCO_OTHER_DEVICE' }))('https://x.supabase.co/auth/v1/logout');
  assert.equal(kicks, 0, 'lỗi khác, trả lời thành công và yêu cầu không phải RPC thì không đăng xuất');
  const { walletMessage } = await import('../src/wallet-state.ts');
  assert.equal(walletMessage(new Error('FCO_OTHER_DEVICE')), OTHER_DEVICE_MESSAGE);
  const client = readFileSync('src/account-client.ts', 'utf8');
  assert.match(client, /global: \{ fetch: sessionGuard\.fetch\(/, 'mọi yêu cầu của supabase-js đi qua lớp bọc');
  assert.match(client, /sessionGuard\.watch\(accountClient\)/);
  assert.match(readFileSync('src/AccountApp.tsx', 'utf8'), /addEventListener\(OTHER_DEVICE_EVENT, kicked\)/);
});
// Phiên trang nạp / Quản trị không đẩy game ra (người dùng 2026-12-24, 202612240030_fco_session_pages.sql).
test('Đăng nhập trang nạp / Quản trị không đẩy game ra: khai loại phiên, lý do bị out, không làm out phiên mới', async () => {
  const sql = readFileSync('supabase/migrations/202612240030_fco_session_pages.sql', 'utf8');
  assert.match(sql, /raise exception 'FCO_OTHER_DEVICE' using errcode = '42501', hint = st/);
  assert.match(sql, /raise exception 'FCO_PAGE_SESSION' using errcode = '42501'/);
  const { createSessionGuard, OTHER_DEVICE_MESSAGE, SESSION_CLOSED_MESSAGE, markOtherDevice, takeOtherDevice } = await import('../src/session-guard.ts');
  const jwt = (sid: string) => `x.${Buffer.from(JSON.stringify({ session_id: sid })).toString('base64url')}.y`;
  const setup = (service: boolean) => {
    const kicks: string[] = [], rpcs: string[] = [];
    let auth: (e: string, s: { access_token: string } | null) => void = () => {};
    const guard = createSessionGuard((reason, sid) => kicks.push(`${reason}:${sid}`), 60000, service);
    const g = globalThis as Record<string, unknown>, doc = g.document, timer = globalThis.setInterval;
    g.document = { visibilityState: 'visible', addEventListener() {} };
    globalThis.setInterval = (() => 0) as unknown as typeof setInterval;
    try { guard.watch({ auth: { onAuthStateChange(f: typeof auth) { auth = f; } }, rpc: async (name: string) => { rpcs.push(name); return { data: null, error: null }; } } as never); }
    finally { g.document = doc; globalThis.setInterval = timer; }
    return { guard, kicks, rpcs, signIn: async (sid: string) => { auth('SIGNED_IN', { access_token: jwt(sid) }); await new Promise(r => setTimeout(r, 5)); } };
  };
  const url = 'https://x.supabase.co/rest/v1/rpc/fco_inv_open';
  const deny = (body: unknown) => (async () => new Response(JSON.stringify(body), { status: 403 })) as typeof fetch;
  const game = setup(false), page = setup(true);
  await game.signIn('s1'); await page.signIn('s1');
  assert.deepEqual(game.rpcs, ['fco_session_claim']);
  assert.deepEqual(page.rpcs, ['fco_session_page'], 'trang nạp / Quản trị không gọi hàm giành quyền chơi');
  // Trả lời trễ của phiên trước không làm out phiên vừa đăng nhập lại.
  await game.signIn('s2');
  await game.guard.fetch(deny({ message: 'FCO_OTHER_DEVICE', hint: 'other' }))(url, { headers: { Authorization: `Bearer ${jwt('s1')}` } });
  assert.deepEqual(game.kicks, []);
  await game.guard.fetch(deny({ message: 'FCO_OTHER_DEVICE', hint: 'closed' }))(url, { headers: { Authorization: `Bearer ${jwt('s2')}` } });
  assert.deepEqual(game.kicks, ['closed:s2']);
  // Mở game bằng phiên của trang nạp: khai lại là game rồi gửi lại đúng một lần; trang nạp thì không tự đổi.
  const once = () => { let n = 0; const f = (async () => (n++ ? new Response('[]') : new Response(JSON.stringify({ message: 'FCO_PAGE_SESSION' }), { status: 403 }))) as typeof fetch; return { f, count: () => n }; };
  const a = once(); game.rpcs.length = 0;
  assert.equal((await game.guard.fetch(a.f)(url, { method: 'POST', body: '{}' })).status, 200);
  assert.equal(a.count(), 2); assert.deepEqual(game.rpcs, ['fco_session_claim']);
  const b = once(); assert.equal((await page.guard.fetch(b.f)(url)).status, 403); assert.equal(b.count(), 1);
  // Câu thông báo theo lý do.
  const store = new Map<string, string>(), g = globalThis as Record<string, unknown>, had = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(g, 'sessionStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
  try {
    markOtherDevice('closed'); assert.equal(takeOtherDevice(), SESSION_CLOSED_MESSAGE); assert.equal(takeOtherDevice(), '');
    markOtherDevice('other'); assert.equal(takeOtherDevice(), OTHER_DEVICE_MESSAGE);
  } finally { if (had) Object.defineProperty(globalThis, 'sessionStorage', had); else delete g.sessionStorage; }
  for (const f of ['nap.html', 'quan-ly-nap.html', 'quan-tri.html']) assert.match(readFileSync(f, 'utf8'), /<html lang="vi" data-fco-page="service">/, f);
  assert.doesNotMatch(readFileSync('index.html', 'utf8'), /data-fco-page/);
  assert.match(readFileSync('src/standalone/StandaloneAuth.tsx', 'utf8'), /auth\.signOut\(\{ scope: 'local' \}\)/, 'đăng xuất trang nạp / Quản trị không đăng xuất nơi khác');
});
test('Hàm máy chủ mà trang nạp / quản lý nạp / Quản trị gọi đều nằm trong danh sách cho phép của phiên page', () => {
  const sql = readFileSync('supabase/migrations/202612240030_fco_session_pages.sql', 'utf8');
  const extra = [...sql.slice(sql.indexOf('or f in ('), sql.indexOf(') as f) x')).matchAll(/'(fco_\w+)'/g)].map(m => m[1]);
  const wallet = readFileSync('src/wallet.ts', 'utf8');
  for (const file of ['src/TopUp.tsx', 'src/standalone/nap-main.tsx', 'src/standalone/quan-tri-main.tsx', 'src/standalone/quan-ly-nap-main.tsx', 'src/AdminPanel.tsx', 'src/admin/TopupOrdersAdmin.tsx', 'src/MaintenancePanel.tsx', 'src/GuardPanel.tsx']) {
    const names = [...readFileSync(file, 'utf8').matchAll(/import (?:type )?\{([^}]*)\} from '[./]*wallet'/g)].flatMap(m => m[1].split(',').map(s => s.trim().replace(/^type /, '').split(' as ')[0]));
    for (const n of names) for (const m of wallet.matchAll(new RegExp(`export (?:const|async function|function) ${n}\\b[^\\n]*?'(fco_\\w+)'`, 'g')))
      assert.ok(/^fco_(admin|topup|session)_/.test(m[1]) || extra.includes(m[1]), `${file} gọi ${m[1]}`);
  }
});
// Địa chỉ chính là tfcvip.com: bản github.io / pages.dev chuyển sang, trang quản lý nạp riêng chuyển vào Quản trị.
test('Địa chỉ chính tfcvip.com: github.io, pages.dev và trang quản lý nạp riêng tự chuyển sang, tên miền chính và máy dev thì không', () => {
  const run = (file: string, hostname: string, search = '', hash = '') => {
    const html = readFileSync(file, 'utf8'), i = html.indexOf('<script id="main-domain">');
    assert.ok(i > 0 && i > html.indexOf('<script id="anti-frame">'), file);
    let to = '';
    const code = html.slice(html.indexOf('>', i) + 1, html.indexOf('</script>', i));
    new Function('location', 'document', code)({ hostname, search, hash, replace: (u: string) => { to = u; } }, { documentElement: { style: { setProperty() {} } } });
    return to;
  };
  assert.equal(run('index.html', 'quocdan1301.github.io', '?a=1'), 'https://tfcvip.com/?a=1');
  assert.equal(run('quan-tri.html', 'quocdan1301.github.io', '', '#accounts'), 'https://tfcvip.com/quan-tri#accounts');
  for (const host of ['fco-vip.pages.dev', '1a2b3c.fco-vip.pages.dev']) {
    assert.equal(run('index.html', host, '?a=1', '#packs'), 'https://tfcvip.com/?a=1#packs');
    assert.equal(run('quan-tri.html', host), 'https://tfcvip.com/quan-tri');
    assert.equal(run('public/fcmatch/index.html', host), 'https://tfcvip.com/fcmatch/');
  }
  assert.equal(run('quan-ly-nap.html', 'fco-nap.abc.workers.dev'), 'https://tfcvip.com/quan-tri#topup');
  for (const host of ['tfcvip.com', '127.0.0.1', 'localhost']) for (const f of ['index.html', 'quan-tri.html', 'public/fcmatch/index.html']) assert.equal(run(f, host), '', `${f} ở ${host}`);
  assert.equal(run('quan-ly-nap.html', '127.0.0.1'), '');
});
