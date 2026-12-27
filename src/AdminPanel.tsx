import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { BarChart3, Boxes, Cake, Coins, Copy, Dices, Gift, IdCard, KeyRound, LayoutGrid, MessageSquareText, Percent, Receipt, RotateCcw, Search, ShieldAlert, ShieldCheck, Users, Wrench, X } from 'lucide-react';
import TopupOrdersAdmin from './admin/TopupOrdersAdmin';
import { money, packs } from './game';
import GiftCodeAdmin from './admin/GiftCodeAdmin';
import VerifyCodeAdmin from './admin/VerifyCodeAdmin';
import MycardAdmin from './admin/MycardAdmin';
import AnnivAdmin from './admin/AnnivAdmin';
import FeedbackAdmin from './admin/FeedbackAdmin';
import Accounts from './Accounts';
import Anomalies from './Anomalies';
import GuardPanel from './GuardPanel';
import CloneSuspects from './CloneSuspects';
import MaintenancePanel from './MaintenancePanel';
import InventoryAdmin from './InventoryAdmin';
import UpgradeRateAdmin from './admin/UpgradeRateAdmin';
import PackOddsAdmin from './admin/PackOddsAdmin';
import Stats from './Stats';
import { adminTopupOrders, adminAnomalies, adminCloneGroups, adminCredit, adminLedger, adminFeedbackNew, adminMycardPending, fetchMaintenanceState, LEDGER_REASONS, adminGuardSummary } from './wallet';
import { fetchInventoryState } from './inventory-server';
import { catalogVersion } from './inventory-catalog';
import type { LedgerRow } from './wallet';
import './admin/pack-admin.css';
import './admin/admin-mobile.css';
import { TOPUP_VND_PER_1000_FC } from './config';
import { CreditKindField, LedgerKindButton } from './LedgerKind';
import type { CreditKind } from './LedgerKind';

// Bảng admin trong game (chỉ hiện với tài khoản trong bảng fco_admins): cộng FC sau khi kiểm tra bill chuyển khoản,
// xem sổ cái FC, quản lý gift code và xem cảnh báo bản lưu bất thường. Máy chủ kiểm tra quyền admin ở mọi thao tác.
type Status = { kind: 'ok' | 'error'; text: string } | null;
const time = (ms: number) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });

function CreditFc() {
  const [login, setLogin] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<CreditKind>('topup');
  const [filter, setFilter] = useState('');
  const [rows, setRows] = useState<LedgerRow[] | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const load = (who = filter) => adminLedger(who.trim()).then(setRows).catch(e => setStatus({ kind: 'error', text: (e as Error).message }));
  useEffect(() => { void load(''); }, []);
  const value = Number(amount.replace(/[.\s]/g, ''));
  const submit = async () => {
    if (!login.trim()) return setStatus({ kind: 'error', text: 'Nhập tên đăng nhập của người chơi.' });
    if (!Number.isSafeInteger(value) || value === 0) return setStatus({ kind: 'error', text: 'Nhập số FC (số âm để trừ).' });
    const gift = kind === 'gift';
    if (gift && value < 0) return setStatus({ kind: 'error', text: 'Tặng FC chỉ nhận số dương.' });
    if (!confirm(gift ? `Tặng ${money(value)} FC cho ${login.trim()}? (không tính vào Đã nạp)` : `${value > 0 ? 'Nạp' : 'Trừ'} ${money(Math.abs(value))} FC ${value > 0 ? 'cho' : 'của'} ${login.trim()}? (tính vào Đã nạp)`)) return;
    setBusy(true); setStatus(null);
    try {
      const result = await adminCredit(login, value, note.trim(), gift);
      setStatus({ kind: 'ok', text: `Đã ${gift ? 'tặng' : value > 0 ? 'nạp' : 'trừ'} ${money(Math.abs(value))} FC · ${result.login} còn ${money(result.fc)} FC.` });
      setAmount(''); setNote(''); setFilter(result.login); void load(result.login);
    } catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); }
    finally { setBusy(false); }
  };
  return <section className="pa-gift" aria-label="Nạp FC">
    <form className="pa-form" onSubmit={e => { e.preventDefault(); void submit(); }}>
      <h2 className="pa-gift-title">Cộng FC cho người chơi</h2>
      <p className="pa-gift-note">Nạp: kiểm tra bill chuyển khoản (tỷ lệ {TOPUP_VND_PER_1000_FC.toLocaleString('vi-VN')} VND = 1.000 FC), số này tính vào Đã nạp và doanh thu; số âm để trừ khi cộng nhầm. Tặng FC miễn phí thì chọn loại "Tặng FC", không tính nạp. Ở sổ cái, nút "Là quà tặng" / "Là nạp" đổi lại các lần cộng đã ghi nhầm loại.</p>
      {status && <p className={`pa-message is-${status.kind}`} role={status.kind === 'error' ? 'alert' : 'status'}>{status.text}</p>}
      <CreditKindField kind={kind} onChange={setKind}/>
      <label className="pa-field"><span>Tên đăng nhập</span><input value={login} onChange={e => setLogin(e.target.value)} placeholder="vd. player_123" autoComplete="off" spellCheck={false}/></label>
      <label className="pa-field"><span>Số FC <small>{Number.isSafeInteger(value) && value ? `= ${money(value)} FC · ${Math.round(Math.abs(value) / 1000 * TOPUP_VND_PER_1000_FC).toLocaleString('vi-VN')} VND` : ''}</small></span><input value={amount} onChange={e => setAmount(e.target.value.replace(/[^\d-]/g, ''))} inputMode="numeric" placeholder="vd. 100000"/></label>
      <label className="pa-field"><span>Ghi chú <small>vd. mã giao dịch ngân hàng</small></span><input value={note} onChange={e => setNote(e.target.value)} maxLength={200}/></label>
      <div className="pa-actions"><button type="submit" className="primary-button" disabled={busy}><Coins size={16}/>{busy ? 'Đang xử lý…' : 'Xác nhận'}</button></div>
    </form>
    <div className="pa-gift-list">
      <h2 className="pa-gift-title">Sổ cái FC</h2>
      <form className="pa-row" onSubmit={e => { e.preventDefault(); void load(); }}>
        <label className="pa-field"><span>Lọc theo tài khoản</span><input value={filter} onChange={e => setFilter(e.target.value)} placeholder="để trống = tất cả" spellCheck={false}/></label>
        <button type="submit" className="secondary-button pa-gift-random"><RotateCcw size={15}/>Tải</button>
      </form>
      {rows && !rows.length && <p className="pa-empty">Chưa có giao dịch.</p>}
      {rows?.map((row, i) => <div key={`${row.time}-${i}`} className="pa-gift-item">
        <div><b className={row.delta > 0 ? 'pa-plus' : 'pa-minus'}>{row.delta > 0 ? '+' : '−'}{money(Math.abs(row.delta))} FC · {row.login}</b>
          <small>{LEDGER_REASONS[row.reason] ?? row.reason}{row.note ? ` · ${row.note}` : ''} · còn {money(row.balance)} FC</small><small>{time(row.time)}</small></div>
        <LedgerKindButton row={row} onChanged={() => void load()} onError={text => setStatus({ kind: 'error', text })}/>
      </div>)}
    </div>
  </section>;
}

// Mục quản trị, chia nhóm. Huy hiệu: việc đang cần xử lý (bất thường chưa xem, nhóm nghi clone, bảo trì đang bật, kho thẻ cần đồng bộ).
export type AdminTab = 'stats' | 'accounts' | 'topup' | 'fc' | 'gift' | 'verify' | 'mycard' | 'anniv' | 'feedback' | 'guard' | 'audit' | 'clones' | 'maintenance' | 'inventory' | 'odds' | 'rates';
type Tab = AdminTab;
type Badges = { topup?: number; mycard?: number; feedback?: number; audit?: number; clones?: number; maintenance?: boolean; inventory?: 'sync' | 'off' | null; guard?: number | 'off' };
const GROUPS: { title: string; items: { id: Tab; label: string; hint: string; icon: typeof Users }[] }[] = [
  { title: 'Tổng quan', items: [{ id: 'stats', label: 'Thống kê', hint: 'Người chơi, giờ chơi, doanh thu', icon: BarChart3 }] },
  { title: 'Người chơi', items: [
    { id: 'accounts', label: 'Tài khoản', hint: 'Tìm, nạp FC, tặng quà, hạng, khoá', icon: Users },
    { id: 'topup', label: 'Đơn nạp', hint: 'Duyệt đơn nạp FC, mốc khuyến mãi', icon: Receipt },
    { id: 'fc', label: 'Nạp FC & sổ cái', hint: 'Cộng FC theo bill, xem giao dịch', icon: Coins },
    { id: 'gift', label: 'Gift code', hint: 'Tạo và quản lý mã quà', icon: Gift },
    { id: 'verify', label: 'Mã xác nhận', hint: 'Mã cho người chơi vào game lần đầu', icon: KeyRound },
    { id: 'mycard', label: 'Tạo thẻ riêng', hint: 'Vé sự kiện Tạo thẻ cầu thủ của bạn', icon: IdCard },
    { id: 'anniv', label: 'Mùa kỷ niệm', hint: 'Tên cầu thủ người chơi muốn thêm', icon: Cake },
    { id: 'feedback', label: 'Góp ý', hint: 'Góp ý và báo lỗi của người chơi', icon: MessageSquareText },
  ] },
  { title: 'An ninh', items: [
    { id: 'guard', label: 'Chống gian lận', hint: 'Bảo vệ một chạm, sổ nghi vấn, khoá nhanh', icon: ShieldCheck },
    { id: 'audit', label: 'Bất thường', hint: 'Bản lưu tăng BP / thẻ bất thường', icon: ShieldAlert },
    { id: 'clones', label: 'Nghi clone', hint: 'Nhiều tài khoản cùng thiết bị / IP', icon: Copy },
  ] },
  { title: 'Hệ thống', items: [
    { id: 'inventory', label: 'Kho thẻ', hint: 'Đồng bộ dữ liệu cầu thủ, gói, giá', icon: Boxes },
    { id: 'odds', label: 'Quản lý tỷ lệ mở thẻ', hint: 'Tỷ lệ gói, chống trùng, mô phỏng', icon: Dices },
    { id: 'rates', label: 'Tỉ lệ đập thẻ', hint: 'Chỉnh tỉ lệ lên +14, +15, +16', icon: Percent },
    { id: 'maintenance', label: 'Bảo trì', hint: 'Đóng game, thông báo người chơi', icon: Wrench },
  ] },
];
// Điện thoại (admin-mobile.css): 4 mục dùng nhiều nhất nằm ở thanh dưới cùng, các mục còn lại trong "Tất cả mục".
const QUICK: { id: Tab; label: string }[] = [{ id: 'topup', label: 'Đơn nạp' }, { id: 'accounts', label: 'Tài khoản' }, { id: 'stats', label: 'Thống kê' }, { id: 'guard', label: 'Gian lận' }];
const TAB_KEY = 'fco-admin-tab';
const savedTab = (): Tab => { try { const v = localStorage.getItem(TAB_KEY) as Tab | null; return v && GROUPS.some(g => g.items.some(i => i.id === v)) ? v : 'stats'; } catch { return 'stats'; } };

// Đếm việc cần xử lý cho huy hiệu thanh bên (mỗi phút một lần; lỗi thì bỏ qua huy hiệu đó).
async function loadBadges(): Promise<Badges> {
  const [audit, clones, maintenance, inventory, local, guard, topup, mycard, feedback] = await Promise.allSettled([adminAnomalies(), adminCloneGroups(), fetchMaintenanceState(), fetchInventoryState(), catalogVersion(), adminGuardSummary(), adminTopupOrders('open'), adminMycardPending(), adminFeedbackNew()]);
  const ok = <T,>(r: PromiseSettledResult<T>) => r.status === 'fulfilled' ? r.value : undefined;
  const inv = ok(inventory), ver = ok(local);
  return {
    topup: ok(topup) ? ok(topup)!.counts.paid + ok(topup)!.counts.pending : undefined,
    mycard: ok(mycard),   // thông tin tạo thẻ người chơi gửi đang chờ
    feedback: ok(feedback),   // góp ý chưa xem
    audit: ok(audit)?.length,
    clones: ok(clones)?.filter(g => !g.allowed).length,
    maintenance: ok(maintenance)?.enabled,
    inventory: inv ? (inv.version !== ver ? 'sync' : !inv.enforced ? 'off' : null) : null,
    // Chống gian lận: chưa bắt buộc kho / dữ liệu lệch thì báo đỏ, không thì số HLV nghi vấn mới.
    guard: inv && (!inv.enforced || inv.version !== ver) ? 'off' : ok(guard)?.suspects,
  };
}

// initialTab: nút khiên trên thanh trên cùng mở thẳng mục Chống gian lận (quan-tri.html#guard).
// Trang riêng quan-tri.html (2026-12-05, src/standalone/quan-tri-main.tsx): không có onClose; account = tài khoản đang đăng nhập + nút về game / đăng xuất.
// notice: thẻ mời cài về máy, chỉ hiện ở bố cục điện thoại.
export default function AdminPanel({ onClose, initialTab, account, notice }: { onClose?: () => void; initialTab?: Tab; account?: ReactNode; notice?: ReactNode }) {
  const [tab, setTabState] = useState<Tab>(() => initialTab ?? savedTab());
  const [badges, setBadges] = useState<Badges>({});
  const [query, setQuery] = useState('');
  // Tìm người chơi ở đầu trang: mở Tài khoản với từ khoá (key đổi để danh sách tải lại theo từ khoá mới).
  const [find, setFind] = useState({ text: '', n: 0 });
  // Bố cục điện thoại: trang "Tất cả mục", ô tìm kiếm mở / đóng, nút Tải lại (dựng lại mục đang xem).
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(false);
  const [reload, setReload] = useState(0);
  const main = useRef<HTMLElement>(null);
  const page = !onClose;
  const setTab = (next: Tab) => {
    setTabState(next); setSearching(false);
    // Trang riêng: ghi mục vào địa chỉ để nút Quay lại của điện thoại về mục trước thay vì thoát ứng dụng. Đang mở "Tất cả mục" thì thay chính bước đó.
    if (page && (menu || next !== tab)) { if (menu) history.replaceState(null, '', `#${next}`); else history.pushState(null, '', `#${next}`); }
    setMenu(false);
    main.current?.scrollTo({ top: 0 });
    try { localStorage.setItem(TAB_KEY, next); } catch { /* chỉ nhớ trong phiên */ }
  };
  const openMenu = () => { if (menu) return history.back(); history.pushState({ adminMenu: true }, '', location.href); setMenu(true); };
  useEffect(() => { if (!page) return; const back = () => setMenu(false); addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, [page]);
  useEffect(() => { if (!onClose) return; const key = (event: KeyboardEvent) => event.key === 'Escape' && onClose(); addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [onClose]);
  useEffect(() => {
    let alive = true;
    const refresh = () => { void loadBadges().then(b => { if (alive) setBadges(b); }).catch(() => {}); };
    refresh();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 60_000);
    return () => { alive = false; clearInterval(timer); };
  }, [tab, reload]);
  const badgeOf = (id: Tab) => {
    if (id === 'guard' && badges.guard === 'off') return <b className="pa-nav-badge is-danger">Chưa bảo vệ</b>;
    if (id === 'guard' && typeof badges.guard === 'number' && badges.guard > 0) return <b className="pa-nav-badge is-danger">{badges.guard > 99 ? '99+' : badges.guard}</b>;
    if (id === 'topup' && badges.topup) return <b className="pa-nav-badge is-warn">{badges.topup > 99 ? '99+' : badges.topup}</b>;
    if (id === 'mycard' && badges.mycard) return <b className="pa-nav-badge is-warn">{badges.mycard > 99 ? '99+' : badges.mycard}</b>;
    if (id === 'feedback' && badges.feedback) return <b className="pa-nav-badge is-warn">{badges.feedback > 99 ? '99+' : badges.feedback}</b>;
    if (id === 'audit' && badges.audit) return <b className="pa-nav-badge is-warn">{badges.audit > 99 ? '99+' : badges.audit}</b>;
    if (id === 'clones' && badges.clones) return <b className="pa-nav-badge is-warn">{badges.clones > 99 ? '99+' : badges.clones}</b>;
    if (id === 'maintenance' && badges.maintenance) return <b className="pa-nav-badge is-danger">Đang bật</b>;
    if (id === 'inventory' && badges.inventory === 'sync') return <b className="pa-nav-badge is-danger">Cần đồng bộ</b>;
    if (id === 'inventory' && badges.inventory === 'off') return <b className="pa-nav-badge is-warn">Chưa bắt buộc</b>;
    return null;
  };
  const current = GROUPS.flatMap(g => g.items).find(i => i.id === tab)!;
  const urgent = GROUPS.some(g => g.items.some(i => !QUICK.some(q => q.id === i.id) && badgeOf(i.id)));
  const search = (event: FormEvent) => { event.preventDefault(); const text = query.trim(); setFind(f => ({ text, n: f.n + 1 })); setTab('accounts'); };
  return <div className={`pack-admin pa-admin${onClose ? '' : ' is-page'}${menu ? ' is-menu' : ''}${searching ? ' is-searching' : ''}`} role={onClose ? 'dialog' : undefined} aria-modal={onClose ? true : undefined} aria-label="Quản trị TFC VIP">
    {page && <header className="pam-top">
      <div><small>Quản trị TFC VIP</small><b>{menu ? 'Tất cả mục' : current.label}</b></div>
      <button type="button" className="icon-button" aria-label="Tìm người chơi" aria-expanded={searching} onClick={() => setSearching(s => !s)}><Search size={20}/></button>
      <button type="button" className="icon-button" aria-label="Tải lại mục này" onClick={() => { if (tab !== 'odds' || confirm('Tải lại mục này? Thay đổi chưa lưu sẽ mất.')) setReload(n => n + 1); }}><RotateCcw size={19}/></button>
    </header>}
    <header className="pa-header pa-admin-header">
      <div className="pa-admin-title"><h1>Quản trị TFC VIP</h1><p>Chỉ tài khoản admin thấy trang này · mọi thao tác được máy chủ kiểm tra quyền</p></div>
      <form className="pa-admin-search" role="search" onSubmit={search}>
        <Search size={16} aria-hidden="true"/>
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm người chơi: tên đăng nhập, Gmail…" aria-label="Tìm người chơi" spellCheck={false}/>
        <button type="submit" className="primary-button">Tìm</button>
      </form>
      {account}
      {onClose && <button className="icon-button" onClick={onClose} aria-label="Đóng trang quản trị"><X/></button>}
    </header>
    <div className="pa-body pa-admin-body">
      <nav className="pa-list pa-admin-nav" aria-label="Mục quản trị">
        {GROUPS.map(group => <div key={group.title} className="pa-nav-group">
          <h2>{group.title}</h2>
          {group.items.map(item => <button key={item.id} type="button" className="pa-nav-item" aria-current={tab === item.id ? 'page' : undefined} onClick={() => setTab(item.id)}>
            <item.icon size={18} aria-hidden="true"/>
            <span><b>{item.label}</b><small>{item.hint}</small></span>
            {badgeOf(item.id)}
          </button>)}
        </div>)}
        {page && <div className="pam-account">{account}</div>}
      </nav>
      <main className="pa-admin-main" aria-label={current.label} key={reload} ref={main}>
        {page && notice}
        <div className="pa-admin-crumb"><current.icon size={16} aria-hidden="true"/><span>{GROUPS.find(g => g.items.includes(current))!.title}</span><b>{current.label}</b></div>
        {tab === 'stats' ? <Stats/> : tab === 'accounts' ? <Accounts key={find.n} initialSearch={find.text}/> : tab === 'topup' ? <TopupOrdersAdmin onChanged={() => void loadBadges().then(setBadges).catch(() => {})}/> : tab === 'fc' ? <CreditFc/> : tab === 'guard' ? <GuardPanel onOpenTab={setTab} onFind={text => { setFind(f => ({ text, n: f.n + 1 })); setTab('accounts'); }}/> : tab === 'audit' ? <Anomalies/> : tab === 'clones' ? <CloneSuspects/> : tab === 'maintenance' ? <MaintenancePanel/> : tab === 'inventory' ? <InventoryAdmin/> : tab === 'odds' ? <PackOddsAdmin/> : tab === 'rates' ? <UpgradeRateAdmin/> : tab === 'verify' ? <VerifyCodeAdmin/> : tab === 'mycard' ? <MycardAdmin/> : tab === 'anniv' ? <AnnivAdmin/> : tab === 'feedback' ? <FeedbackAdmin onChanged={() => void loadBadges().then(setBadges).catch(() => {})}/> : <GiftCodeAdmin packs={packs.filter(pack => !pack.draft).map(({ id, name, eventOnly, voucher }) => ({ id, name, eventOnly, voucher }))}/>}
      </main>
    </div>
    {page && <nav className="pam-tabs" aria-label="Mục hay dùng">
      {QUICK.map(q => { const Icon = GROUPS.flatMap(g => g.items).find(i => i.id === q.id)!.icon, badge = q.id === 'topup' ? badges.topup : q.id === 'guard' ? badges.guard : 0;
        return <button key={q.id} type="button" aria-current={!menu && tab === q.id ? 'page' : undefined} onClick={() => setTab(q.id)}><Icon size={22} aria-hidden="true"/><span>{q.label}</span>
          {!!badge && <i className={q.id === 'guard' ? 'is-danger' : ''} aria-label={badge === 'off' ? 'chưa bảo vệ' : `${badge} việc chờ`}>{badge === 'off' ? '!' : badge > 99 ? '99+' : badge}</i>}</button>; })}
      <button type="button" aria-current={menu || !QUICK.some(q => q.id === tab) ? 'page' : undefined} aria-expanded={menu} onClick={openMenu}><LayoutGrid size={22} aria-hidden="true"/><span>Tất cả</span>{urgent && <i className="is-dot" aria-label="có việc cần xem"/>}</button>
    </nav>}
  </div>;
}
