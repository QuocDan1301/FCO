import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, CircleMinus, Coins, Gift, Lock, Pause, Play, RotateCcw, Trash2, Unlock , MailCheck, UserPlus, Users, KeyRound } from 'lucide-react';
import { UPGRADE_LEVELS, money, packs } from './game';
import { RATE_EDIT_MIN_LEVEL, parseUpgradeRates } from './upgrade-rates';
import { ago, hours, vnd } from './Stats';
import { giftRewardText } from './gift-codes';
import { fetchUpgradeRates, adminSubCreate, adminSubSet, adminAccountDelete, adminAccountLock, adminConfirmEmail, adminPinReset, adminPinSet, adminAccountTier, adminCreditStp, adminResetPassword, adminAccountReset, adminAccounts, adminAccountsDelete, adminAccountsPause, adminCredit, adminGiftList, adminLedger, adminSendGift, LEDGER_REASONS, adminGiftBulk, adminRecall, adminBpRecalls, adminTopupBp, adminBpTopups, BP_PER_VND, BP_TOPUP_MIN_VND, BP_TOPUP_MAX_VND, adminUpgradeBoost, adminUpgradeBoosts } from './wallet';
import type { AdminAccount, AdminAccountList, AdminGift, LedgerRow } from './wallet';
import { CreditKindField, LedgerKindButton } from './LedgerKind';
import type { CreditKind } from './LedgerKind';
import PackSearch from './admin/PackSearch';

// Quản lý tài khoản (supabase/migrations/202611080008_fco_admin_accounts.sql): mọi tài khoản đã đăng ký, cộng / trừ FC, sổ cái, khoá, xoá.
// Máy chủ kiểm tra quyền ở mọi thao tác và không cho khoá / xoá tài khoản admin.
const PAGE_SIZE = 50;
// Sắp xếp (migration 202611100011): bấm tiêu đề cột; lần đầu giảm dần (lớn / mới nhất trước), bấm lại thì tăng dần.
type Sort = 'new' | 'active' | 'play' | 'fc' | 'bp' | 'cards' | 'packs' | 'topup';
// Bộ lọc trạng thái (migration 202611090014): đang hoạt động = đang online (2 phút gần nhất), không hoạt động = còn lại.
const STATUSES: { id: string | null; label: string }[] = [{ id: null, label: 'Tất cả' }, { id: 'active', label: 'Đang hoạt động' }, { id: 'inactive', label: 'Không hoạt động' }, { id: 'paused', label: 'Đang tạm dừng' }, { id: 'unconfirmed', label: 'Chưa xác nhận Gmail' }, { id: 'sub', label: 'Acc phụ' }];
const SORTS: { id: Sort; column: string; label: string; asc: string }[] = [
  { id: 'new', column: 'Đăng ký', label: 'Mới đăng ký', asc: 'Đăng ký lâu nhất' },
  { id: 'active', column: 'Hoạt động', label: 'Mới vào game', asc: 'Lâu không vào game' },
  { id: 'play', column: 'Giờ chơi', label: 'Chơi nhiều', asc: 'Chơi ít' },
  { id: 'fc', column: 'FC', label: 'FC nhiều', asc: 'FC ít' },
  { id: 'bp', column: 'BP', label: 'BP nhiều', asc: 'BP ít' },
  { id: 'cards', column: 'Thẻ', label: 'Nhiều thẻ', asc: 'Ít thẻ' },
  { id: 'packs', column: 'Gói', label: 'Nhiều gói', asc: 'Ít gói' },
  { id: 'topup', column: 'Đã nạp', label: 'Nạp nhiều', asc: 'Nạp ít' },
];
const time = (ms: number) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });

// Quà admin tặng (supabase/migrations/202611090002_fco_admin_gifts.sql): FC, gói cầu thủ hoặc BP (202611180017), không tính vào Đã nạp và doanh thu.
type GiftKind = 'fc' | 'pack' | 'bp' | 'album';   // album: pack Sổ sưu tầm (202612310006)
const GIFT_PACKS = packs.filter(p => !p.draft);
const GIFT_BP_MAX = 1_000_000_000_000_000;
const giftUnit = (kind: GiftKind) => kind === 'fc' ? 'FC' : kind === 'bp' ? 'BP' : kind === 'album' ? 'pack' : 'gói';
// Số FC / BP nhập được có dấu chấm ngăn cách (vd. 10.000.000.000); số gói chỉ chữ số.
const giftInput = (kind: GiftKind, text: string) => kind === 'pack' || kind === 'album' ? text.replace(/\D/g, '') : text.replace(/[^\d.\s]/g, '').slice(0, 24);
const giftValue = (text: string) => Number(text.replace(/[.\s]/g, '')) || 0;
const giftCheck = (kind: GiftKind, value: number, pack: string, perAccount = '') =>
  !Number.isSafeInteger(value) || value <= 0 ? `Nhập số ${giftUnit(kind)} muốn tặng.`
  : kind === 'pack' && !pack ? 'Chọn gói muốn tặng.'
  : (kind === 'pack' || kind === 'album') && value > 1000 ? `${perAccount || 'Mỗi lần tặng'} tối đa 1.000 ${giftUnit(kind)}.`
  : kind === 'bp' && value > GIFT_BP_MAX ? `${perAccount || 'Mỗi lần tặng'} tối đa ${money(GIFT_BP_MAX)} BP.` : '';
const giftOf = (kind: GiftKind, value: number, pack: string) => kind === 'fc' ? { fc: value } : kind === 'bp' ? { bp: value } : kind === 'album' ? { album: value } : { pack, count: value };
const GIFT_KINDS = <><option value="pack">Gói cầu thủ</option><option value="album">Pack Sổ sưu tầm</option><option value="bp">BP</option><option value="fc">FC</option></>;
function SendGift({ account, busy, run, onSent }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void; onSent: () => void }) {
  const { id, login } = account;
  const [kind, setKind] = useState<GiftKind>('pack');
  const [amount, setAmount] = useState('1');
  const [pack, setPack] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [gifts, setGifts] = useState<AdminGift[] | null>(null);
  const list = () => adminGiftList(id).then(rows => { setGifts(rows.slice(0, 5)); setError(''); }).catch(e => setError((e as Error).message));
  useEffect(() => { void list(); }, [id]);
  const value = giftValue(amount);
  const send = () => {
    const problem = giftCheck(kind, value, pack);
    if (problem) return setError(problem);
    const gift = giftOf(kind, value, pack);
    const text = giftRewardText(gift);
    if (!confirm(`Tặng ${text} cho ${login}?`)) return;
    setError('');
    run(async () => {
      await adminSendGift(id, gift, note);
      setNote(''); setAmount(kind === 'pack' ? '1' : ''); void list(); onSent();
      return `Đã tặng ${text} cho ${login}.`;
    });
  };
  return <form onSubmit={e => { e.preventDefault(); send(); }}>
    <h3>Tặng quà</h3>
    {error && <p className="pa-message is-error" role="alert">{error}</p>}
    <label className="pa-field"><span>Loại quà</span><select value={kind} onChange={e => { setKind(e.target.value as GiftKind); setAmount(e.target.value === 'pack' || e.target.value === 'album' ? '1' : ''); }}>{GIFT_KINDS}</select></label>
    {kind === 'pack' && <PackSearch packs={GIFT_PACKS} value={pack} onChange={setPack}/>}
    <label className="pa-field"><span>Số {giftUnit(kind)}</span><input value={amount} onChange={e => setAmount(giftInput(kind, e.target.value))} inputMode="numeric" placeholder={kind === 'fc' ? 'vd. 5000' : kind === 'bp' ? 'vd. 10.000.000.000' : '1'} autoComplete="off"/></label>
    {kind === 'bp' && value > 0 && <p className="pa-gift-note">= <b>{money(value)} BP</b></p>}
    <label className="pa-field"><span>Lời nhắn <small>người chơi thấy trong lịch sử</small></span><input value={note} onChange={e => setNote(e.target.value)} maxLength={200}/></label>
    <button type="submit" className="primary-button" disabled={busy}><Gift size={16}/>Tặng quà</button>
    <p className="pa-gift-note">Không tính vào Đã nạp, doanh thu và Top Đặc Huấn. FC vào ví và pack vào Sổ sưu tầm ngay; gói và BP vào kho khi người chơi mở game (đang online thì trong vòng 1 phút).</p>
    {gifts?.map(g => <p key={g.id} className="pa-account-gift"><b>{g.rewards.map(giftRewardText).join(', ')}</b> <small>{g.claimed ? 'Đã nhận' : 'Chờ nhận'}{g.note ? ` · ${g.note}` : ''} · {time(g.time)}</small></p>)}
  </form>;
}

// Loại tài khoản Classic / Premium (migration 202611110003): admin đặt để người chơi nhận ưu đãi riêng; không phải gói thành viên trong Shop.
function AccountTierField({ account, busy, run }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void }) {
  const [tier, setTier] = useState<'classic' | 'premium' | 'luxury' | 'royal' | 'supreme' | 'imperial' | null>(null);
  const [until, setUntil] = useState<number | null>(null);
  useEffect(() => { void adminAccountTier(account.id).then(r => { setTier(r.tier); setUntil(r.until ?? null); }).catch(() => setTier(null)); }, [account.id]);
  const date = (ms: number | null) => ms ? new Date(ms).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '';
  // Premium / Luxury vĩnh viễn (202612100018_fco_tier_permanent.sql): đặt là giữ mãi tới khi admin huỷ. Huỷ = về Classic ngay.
  const name = (t: string | null) => t === 'imperial' ? 'Imperial' : t === 'supreme' ? 'Supreme' : t === 'royal' ? 'Royal' : t === 'luxury' ? 'Luxury' : 'Premium';
  const set = (next: 'classic' | 'premium' | 'luxury') => run(async () => { const before = tier; const r = await adminAccountTier(account.id, next); setTier(r.tier); setUntil(r.until ?? null);
    return r.tier !== 'classic' ? `${account.login} là ${name(r.tier)}${r.until ? ` tới ${date(r.until)}` : ' vĩnh viễn'}.` : `Đã huỷ ${name(before)} của ${account.login}.`; });
  return <form onSubmit={e => e.preventDefault()}>
    <h3>Loại tài khoản</h3>
    <p className="pa-gift-note">Hiện tại: <b>{tier === 'imperial' ? account.admin ? 'Imperial · tài khoản admin luôn đủ đặc quyền' : 'Imperial · vĩnh viễn (đã nạp đủ 500.000 FC)' : tier === 'supreme' ? 'Supreme · vĩnh viễn (đã nạp đủ 200.000 FC)' : tier === 'royal' ? 'Royal · vĩnh viễn (đã nạp đủ 100.000 FC)' : tier === 'premium' || tier === 'luxury' ? `${name(tier)} · ${until ? `hết hạn ${date(until)}` : 'vĩnh viễn'}` : tier ? 'Classic' : '…'}</b>. Premium / Luxury tự lên khi tổng FC nạp đạt 10.000 / 50.000 (202612100028_fco_premium_luxury_topup.sql — người đã tự lên thì nút Huỷ không gỡ được), Royal tự lên khi tổng FC nạp đạt 100.000 (giảm 85% thuế bán, 6 hiệu ứng độc quyền), Supreme khi đạt 200.000 (giảm 90% thuế bán, 4 hiệu ứng khung cánh), Imperial khi đạt 500.000 (giảm 95% thuế bán, 4 hiệu ứng khung rồng; 202612230004_fco_imperial.sql), không đặt tay; Royal đứng trên Premium / Luxury. Tài khoản admin luôn ở hạng cao nhất (Imperial; 202612100025_fco_admin_full_tier.sql). Premium (vĩnh viễn): giảm 65% thuế bán và 5 hiệu ứng tên. Luxury (vĩnh viễn): giảm 75% thuế bán, thêm 5 hiệu ứng Luxury. Giữ tới khi admin bấm Huỷ. Bảo vệ nâng cấp bằng BP không giới hạn lượt. Không cộng dồn giảm giá khác; không liên quan gói thành viên trong Shop.</p>
    <div className="pa-row pa-tier-actions"><button type="button" className="primary-button" disabled={busy || !tier || tier === 'premium'} onClick={() => set('premium')}>{tier === 'premium' ? 'Đang là Premium' : 'Đặt Premium'}</button>
    <button type="button" className="primary-button" disabled={busy || !tier || tier === 'luxury'} onClick={() => set('luxury')}>{tier === 'luxury' ? 'Đang là Luxury' : 'Đặt Luxury'}</button>
    {(tier === 'premium' || tier === 'luxury') && <button type="button" className="secondary-button" disabled={busy} onClick={() => set('classic')}>Huỷ {name(tier)}</button>}</div>
  </form>;
}
// Hệ số tỷ lệ đập thẻ riêng (202611180018): nhân vào tỷ lệ thật của mọi cấp, tối đa 100%. ẨN — màn đập của người chơi vẫn hiện tỷ lệ gốc.
const factorText = (f: number) => `×${f.toLocaleString('vi-VN', { maximumFractionDigits: 3 })}`;
function UpgradeBoostField({ account, busy, run }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void }) {
  const [current, setCurrent] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const [note, setNote] = useState('');
  const [all, setAll] = useState<Awaited<ReturnType<typeof adminUpgradeBoosts>>>([]);
  // Tỷ lệ chung +14 trở lên admin đã chỉnh (202612220005); máy chủ chưa có thì theo tỷ lệ gốc của game.
  const [rates, setRates] = useState<Record<number, number>>({});
  useEffect(() => { void fetchUpgradeRates().then(data => setRates(parseUpgradeRates(data))).catch(() => {}); }, [account.id]);
  const loadAll = () => { void adminUpgradeBoosts().then(setAll).catch(() => setAll([])); };
  useEffect(() => { setInput(''); void adminUpgradeBoost(account.id).then(r => { setCurrent(r.factor); setNote(r.note); }).catch(() => setCurrent(null)); loadAll(); }, [account.id]);
  const value = Number(input.trim().replace(',', '.'));
  const valid = input.trim() !== '' && Number.isFinite(value) && value >= 0 && value <= 100;
  const save = (factor: number) => run(async () => { const r = await adminUpgradeBoost(account.id, factor, note.trim()); setCurrent(r.factor); setInput(''); loadAll();
    return r.factor === 1 ? `Đã tắt hệ số đập thẻ riêng của ${account.login} (về tỷ lệ gốc).` : `Tỷ lệ đập thẻ của ${account.login}: ${factorText(r.factor)} (ẩn với người chơi).`; });
  // Tỷ lệ thật từng cấp sau khi nhân hệ số: +8 và mọi cấp từ +14.
  const percent = (n: number) => `${n.toLocaleString('vi-VN', { maximumFractionDigits: 3 })}%`;
  const shown = UPGRADE_LEVELS.map((row, i) => ({ level: i + 1, base: rates[i + 1] ?? row.chance })).filter(row => row.level === 8 || row.level >= RATE_EDIT_MIN_LEVEL);
  const factor = valid ? value : current ?? 1;
  return <form onSubmit={e => { e.preventDefault(); if (valid) save(value); }}>
    <h3>Tỷ lệ đập thẻ riêng</h3>
    <p className="pa-gift-note">Hiện tại: <b>{current === null ? '…' : current === 1 ? 'Tỷ lệ gốc' : factorText(current)}</b>. Hệ số nhân vào tỷ lệ thật mọi cấp (tối đa 100%), giữ tới khi tắt. <b>Ẩn</b>: màn đập của người chơi vẫn hiện tỷ lệ gốc.</p>
    <p className="pa-gift-note" aria-live="polite">{valid ? `Nếu đặt ${factorText(value)}` : 'Đang áp dụng'}: {shown.map((row, i) => <span key={row.level}>{i > 0 && ' · '}+{row.level - 1}→+{row.level} {percent(row.base)} → <b>{percent(Math.min(100, row.base * factor))}</b></span>)}. Chỉnh tỷ lệ chung từ +14 cho mọi tài khoản ở mục <b>Hệ thống → Tỉ lệ đập thẻ</b>.</p>
    <div className="pa-row"><label className="pa-field"><span>Hệ số (0 – 100) <small>vd. 1,5 tăng · 0,5 giảm · 100 để +16 đạt 100%</small></span><input value={input} inputMode="decimal" placeholder="vd. 1,5" onChange={e => setInput(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))}/></label>
    <label className="pa-field"><span>Ghi chú <small>chỉ admin thấy</small></span><input value={note} maxLength={200} onChange={e => setNote(e.target.value)}/></label></div>
    <div className="pa-row pa-tier-actions"><button type="submit" className="primary-button" disabled={busy || !valid}>Đặt hệ số</button>
    {current !== null && current !== 1 && <button type="button" className="secondary-button" disabled={busy} onClick={() => save(1)}>Tắt (về tỷ lệ gốc)</button>}</div>
    {all.length > 0 && <p className="pa-gift-note">Đang chỉnh: {all.map(b => `${b.login} ${factorText(b.factor)}`).join(' · ')}</p>}
  </form>;
}
// Đặt lại mật khẩu (202611110015): không xem được mật khẩu cũ (chỉ lưu mã băm). Admin nhập hoặc tạo mật khẩu tạm, gửi cho người chơi;
// tài khoản bị đăng xuất ở mọi thiết bị. Mật khẩu tạm chỉ hiện lại ở đây sau khi đặt thành công để admin chép gửi đi.
const randomPassword = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; const v = crypto.getRandomValues(new Uint32Array(10)); return Array.from(v, n => a[n % a.length]).join(''); };
function ResetPasswordField({ account, busy, run }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void }) {
  const [password, setPassword] = useState('');
  const [done, setDone] = useState('');
  const valid = password.length >= 6 && new TextEncoder().encode(password).length <= 72;
  if (account.admin) return null;
  return <form onSubmit={e => { e.preventDefault(); if (valid) run(async () => { await adminResetPassword(account.id, password); setDone(password); setPassword(''); return `Đã đặt mật khẩu mới cho ${account.login} và đăng xuất tài khoản này ở mọi thiết bị.`; }); }}>
    <h3>Đặt lại mật khẩu</h3>
    <p className="pa-gift-note">Không xem được mật khẩu cũ (máy chủ chỉ lưu mã băm). Đặt mật khẩu tạm rồi gửi cho người chơi; tài khoản bị đăng xuất ở mọi thiết bị.</p>
    <div className="pa-row"><label className="pa-field"><span>Mật khẩu mới</span><input value={password} autoComplete="new-password" spellCheck={false} maxLength={72} placeholder="Ít nhất 6 ký tự" onChange={e => { setPassword(e.target.value); setDone(''); }}/></label>
    <button type="button" className="secondary-button" disabled={busy} onClick={() => { setPassword(randomPassword()); setDone(''); }}>Tạo ngẫu nhiên</button></div>
    <button type="submit" className="primary-button" disabled={busy || !valid}>Đặt lại mật khẩu</button>
    {done && <p className="pa-gift-note">Gửi cho người chơi: tài khoản <b>{account.login}</b> · mật khẩu <b className="pa-password">{done}</b></p>}
  </form>;
}
// Đổi mật khẩu cấp 2 (202612090002_fco_admin_pin_set.sql, người dùng 2026-12-09): admin đặt 4 số mới rồi gửi cho người chơi; chưa có thì tạo,
// đang bị khoá 15 phút vì nhập sai thì mở luôn. Máy chủ chỉ lưu mã băm nên không xem được 4 số cũ.
const randomPin = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
function PinSetField({ account, busy, run }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void }) {
  const [pin, setPin] = useState('');
  const [done, setDone] = useState('');
  const valid = /^[0-9]{4}$/.test(pin);
  return <form onSubmit={e => { e.preventDefault(); if (valid && confirm(`Đổi mật khẩu cấp 2 của ${account.login} thành ${pin}?`)) run(async () => { const r = await adminPinSet(account.id, pin); setDone(pin); setPin(''); return r.changed ? `Đã đổi mật khẩu cấp 2 của ${account.login}.` : `${account.login} chưa có mật khẩu cấp 2, đã tạo mới.`; }); }}>
    <div className="pa-row"><label className="pa-field"><span>Mật khẩu cấp 2 mới <small>4 chữ số</small></span><input value={pin} inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={4} placeholder="vd. 0482" onChange={e => { setPin(e.target.value.replace(/\D/g, '').slice(0, 4)); setDone(''); }}/></label>
    <button type="button" className="secondary-button" disabled={busy} onClick={() => { setPin(randomPin()); setDone(''); }}>Tạo ngẫu nhiên</button></div>
    <button type="submit" className="primary-button" disabled={busy || !valid}><KeyRound size={16}/>Đổi mật khẩu cấp 2</button>
    {done && <p className="pa-gift-note">Gửi cho người chơi: tài khoản <b>{account.login}</b> · mật khẩu cấp 2 <b className="pa-password">{done}</b></p>}
  </form>;
}
// Acc phụ (supabase/migrations/202611220017_fco_sub_accounts.sql): đăng nhập bằng tên đăng nhập + mật khẩu admin đặt.
const SUB_RULES = 'Acc phụ vẫn mở gói, mua thẻ hệ thống bán ở TTCN, đập thẻ, chơi Cờ tỷ phú (không góp / trúng jackpot chung), xếp đội hình và nhận quà admin tặng. Không tính vào BXH (đập OVR, giá trị ĐH, Penalty, Đập +8), tin LIVE, bảng tin jackpot, đua top, giờ chơi, thiết bị. Không bán / đặt mua / mua thẻ của người chơi ở TTCN, không dùng GLXH, VQTG / Bi Lắc, gift code, nạp FC.';
function CreateSubAccount({ busy, onCreated }: { busy: boolean; onCreated: (text: string, login: string) => void }) {
  const [open, setOpen] = useState(false);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [made, setMade] = useState<{ login: string; password: string } | null>(null);
  const validLogin = /^[a-z0-9_]{3,24}$/.test(login);
  const validPassword = password.length >= 6 && new TextEncoder().encode(password).length <= 72;
  const submit = async () => {
    if (!validLogin || !validPassword) return;
    setWorking(true); setError('');
    try {
      const r = await adminSubCreate(login, password, name.trim(), note.trim());
      setMade({ login: r.login, password }); setLogin(''); setPassword(''); setName(''); setNote('');
      onCreated(`Đã tạo acc phụ ${r.login} (tên HLV ${r.name}).`, r.login);
    } catch (e) { setError((e as Error).message); }
    finally { setWorking(false); }
  };
  return <div className="pa-sub-create">
    <button type="button" className="secondary-button" aria-expanded={open} onClick={() => setOpen(!open)}><UserPlus size={15}/>Tạo acc phụ</button>
    {open && <form className="pa-account-bulk-confirm pa-account-bulk-gift" onSubmit={e => { e.preventDefault(); void submit(); }}>
      <p className="pa-gift-note">{SUB_RULES}</p>
      <label className="pa-field"><span>Tên đăng nhập <small>3–24 ký tự a–z, số, _</small></span><input value={login} onChange={e => { setLogin(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24)); setMade(null); }} placeholder="vd. sukien01" autoComplete="off" spellCheck={false}/></label>
      <div className="pa-row"><label className="pa-field"><span>Mật khẩu</span><input value={password} onChange={e => { setPassword(e.target.value); setMade(null); }} autoComplete="new-password" spellCheck={false} maxLength={72} placeholder="Ít nhất 6 ký tự"/></label>
      <button type="button" className="secondary-button" disabled={working} onClick={() => { setPassword(randomPassword()); setMade(null); }}>Tạo ngẫu nhiên</button></div>
      <label className="pa-field"><span>Tên HLV <small>bỏ trống = tên đăng nhập</small></span><input value={name} onChange={e => setName(e.target.value)} maxLength={24}/></label>
      <label className="pa-field"><span>Ghi chú <small>chỉ admin thấy</small></span><input value={note} onChange={e => setNote(e.target.value)} maxLength={200} placeholder="vd. livestream đập thẻ 23/11"/></label>
      <button type="submit" className="primary-button" disabled={busy || working || !validLogin || !validPassword}><UserPlus size={16}/>{working ? 'Đang tạo…' : 'Tạo acc phụ'}</button>
      {error && <p className="pa-message is-error" role="alert">{error}</p>}
      {made && <p className="pa-gift-note">Đăng nhập game: tên <b>{made.login}</b> · mật khẩu <b className="pa-password">{made.password}</b> (ô đăng nhập gõ tên, không cần Gmail). Tặng BP / gói ở nút Quản lý của tài khoản này.</p>}
    </form>}
  </div>;
}
function SubAccountField({ account, busy, run }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void }) {
  if (account.admin) return null;
  const toggle = () => {
    const on = !account.sub;
    if (!confirm(on ? `Đánh dấu ${account.login} là acc phụ? Kỷ lục BXH, Đập +8, tin LIVE, GLXH, điểm đua Cờ tỷ phú, thiết bị và giờ chơi của tài khoản này bị xoá và từ nay không được tính. Thẻ, BP, FC giữ nguyên.` : `Bỏ acc phụ cho ${account.login}? Từ nay tài khoản được tính như người chơi thường (dữ liệu đã xoá không quay lại).`)) return;
    run(async () => { await adminSubSet(account.id, on); return on ? `${account.login} giờ là acc phụ.` : `${account.login} không còn là acc phụ.`; });
  };
  return <div className="pa-account-danger">
    <h3>Acc phụ</h3>
    <p className="pa-gift-note">{account.sub ? 'Tài khoản này đang là acc phụ. ' : ''}{SUB_RULES}</p>
    <button type="button" className="secondary-button" disabled={busy} onClick={toggle}><Users size={16}/>{account.sub ? 'Bỏ acc phụ' : 'Đánh dấu là acc phụ'}</button>
  </div>;
}
// Star Point (202611110007): admin cộng / trừ STP cho tài khoản (số âm để trừ). Nguồn nhận STP cho người chơi (nhiệm vụ) sẽ thêm sau.
function StarPointField({ account, busy, run }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const value = Number(amount.replace(/[.\s]/g, ''));
  const valid = /^-?[\d.\s]+$/.test(amount.trim()) && Number.isSafeInteger(value) && value !== 0;
  return <form onSubmit={e => { e.preventDefault(); if (valid) run(async () => { const r = await adminCreditStp(account.login, value, note.trim()); setAmount(''); setNote(''); return `${value > 0 ? 'Đã cộng' : 'Đã trừ'} ${money(Math.abs(value))} STP cho ${account.login}. Số dư: ${money(r.stp)} STP.`; }); }}>
    <h3>Star Point</h3>
    <p className="pa-gift-note">Cộng hoặc trừ (số âm) Star Point để người chơi mua gói STP trong Shop.</p>
    <label className="pa-field"><span>Số STP</span><input inputMode="numeric" value={amount} placeholder="vd. 100 hoặc -15" onChange={e => setAmount(e.target.value.replace(/[^\d.\s-]/g, '').slice(0, 14))}/></label>
    <label className="pa-field"><span>Ghi chú</span><input value={note} maxLength={200} onChange={e => setNote(e.target.value)}/></label>
    <button type="submit" className="primary-button" disabled={busy || !valid}>Cập nhật Star Point</button>
  </form>;
}
// Nạp BP theo tiền VND (202611180013): 1.000đ = 100M BP (ban đầu 10B, từ 2026-12-24 chia 100), cộng thẳng vào kho (chưa có kho thì vào Quà từ Admin); sổ nạp BP riêng, không tính Top Đặc Huấn.
function BpTopupField({ account, busy, run }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [log, setLog] = useState<Awaited<ReturnType<typeof adminBpTopups>> | null>(null);
  // Mã đợt: bấm lại sau lỗi mạng thì máy chủ không cộng lần hai; đổi số / tài khoản thì đợt mới.
  const batch = useRef<string | null>(null);
  useEffect(() => { batch.current = null; }, [amount, account.id]);
  const load = () => { void adminBpTopups(account.id).then(setLog).catch(() => setLog(null)); };
  useEffect(load, [account.id]);
  const value = Number(amount.replace(/[.\s]/g, ''));
  const valid = Number.isSafeInteger(value) && value >= BP_TOPUP_MIN_VND && value <= BP_TOPUP_MAX_VND;
  const bp = valid ? value * BP_PER_VND : 0;
  return <form onSubmit={e => { e.preventDefault(); if (!valid) return;
    if (!confirm(`Nạp ${money(bp)} BP (${vnd(value)}) cho ${account.login}?`)) return;
    run(async () => {
      const id = batch.current ??= crypto.randomUUID();
      const r = await adminTopupBp(id, account.id, value, note.trim());
      batch.current = null; setAmount(''); setNote(''); load();
      return `${r.repeat ? 'Lần nạp này đã ghi trước đó: ' : 'Đã nạp '}${money(r.bp)} BP (${vnd(r.vnd)}) cho ${account.login}${r.delivered ? (r.balance !== null ? ` · BP hiện có ${money(r.balance)}` : '') : ' · tài khoản chưa vào game: BP chờ ở Quà từ Admin'}.`;
    }); }}>
    <h3>Nạp BP</h3>
    <p className="pa-gift-note">Tỉ giá 1.000đ = {money(1000 * BP_PER_VND)} BP. Cộng thẳng vào kho người chơi; ghi sổ nạp BP riêng (không tính Top Đặc Huấn).</p>
    <label className="pa-field"><span>Số tiền (VND)</span><input inputMode="numeric" value={amount} placeholder="vd. 10.000" onChange={e => setAmount(e.target.value.replace(/[^\d.\s]/g, '').slice(0, 14))}/></label>
    {amount.trim() && <p className="pa-gift-note">{valid ? <>= <b>{money(bp)} BP</b></> : `Từ ${vnd(BP_TOPUP_MIN_VND)} đến ${vnd(BP_TOPUP_MAX_VND)} mỗi lần.`}</p>}
    <label className="pa-field"><span>Ghi chú</span><input value={note} maxLength={200} placeholder="vd. mã giao dịch ngân hàng" onChange={e => setNote(e.target.value)}/></label>
    <button type="submit" className="primary-button" disabled={busy || !valid}>Nạp BP</button>
    {log && log.items.length > 0 && <p className="pa-gift-note">Đã nạp BP: <b>{vnd(log.totalVnd)}</b> · {money(log.totalBp)} BP · lần gần nhất {ago(log.items[0].at, Date.now())}</p>}
  </form>;
}
// Thu hồi BP / FC: FC từ migration 202611130003 (lý do 'admin_deduct', không làm giảm Đã nạp và doanh thu như ô Cộng / trừ FC nhập số âm),
// BP từ 202701010001 (trừ số dư trong kho, người chơi thấy lý do trong lịch sử).
type RecallKind = 'bp' | 'fc';
const RECALL_KINDS = <><option value="bp">BP</option><option value="fc">FC</option></>;
const recallHint = (kind: RecallKind) => kind === 'fc' ? 'ghi vào sổ cái' : 'người chơi thấy trong lịch sử';
const recallNote = (kind: RecallKind) => kind === 'fc' ? 'Không tính vào Đã nạp, doanh thu và FC người chơi đã dùng.' : 'Chỉ trừ BP trong số dư; BP đang ở lệnh mua trên chợ, tiền bán chưa nhận và quà chưa nhận giữ nguyên.';
function RecallMoney({ account, busy, run, onDone }: { account: AdminAccount; busy: boolean; run: (task: () => Promise<string>) => void; onDone: () => void }) {
  const [kind, setKind] = useState<RecallKind>('bp');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [clamp, setClamp] = useState(false);
  const [log, setLog] = useState<Awaited<ReturnType<typeof adminBpRecalls>> | null>(null);
  // Mã đợt: bấm lại sau lỗi mạng thì máy chủ không trừ lần hai; đổi loại / số / tài khoản thì đợt mới.
  const batch = useRef<string | null>(null);
  useEffect(() => { batch.current = null; }, [kind, amount, clamp, account.id]);
  const loadLog = () => { void adminBpRecalls(account.id).then(setLog).catch(() => setLog(null)); };
  useEffect(loadLog, [account.id]);
  const unit = giftUnit(kind), have = kind === 'fc' ? account.fc : account.hasSave ? account.bp : 0;
  const value = giftValue(amount);
  const valid = Number.isSafeInteger(value) && value > 0;
  const submit = () => {
    if (!valid) return;
    if (!confirm(`Thu hồi ${money(value)} ${unit} của ${account.login}?${clamp ? ' Không đủ thì trừ hết số đang có.' : ''}`)) return;
    run(async () => {
      const id = batch.current ??= crypto.randomUUID();
      const r = await adminRecall(kind, id, { users: [account.id] }, value, clamp, note.trim());
      batch.current = null;
      if (!r.done) throw new Error(r.skipped ? `${account.login} không đủ ${money(value)} ${unit} (hoặc chưa vào game lần nào). Tích "Không đủ thì trừ hết" để trừ hết số đang có.` : `Không thu hồi được ${unit}.`);
      setAmount(''); setNote(''); setClamp(false); onDone(); loadLog();
      return `Đã thu hồi ${money(r.total)} ${unit} của ${account.login}${r.balance !== null ? ` · còn ${money(r.balance)} ${unit}` : ''}.`;
    });
  };
  return <form onSubmit={e => { e.preventDefault(); submit(); }}>
    <h3>Thu hồi BP / FC</h3>
    <label className="pa-field"><span>Loại</span><select value={kind} onChange={e => { setKind(e.target.value as RecallKind); setAmount(''); }}>{RECALL_KINDS}</select></label>
    <label className="pa-field"><span>Số {unit} thu hồi <small>đang có {money(have)} {unit}</small></span><input value={amount} inputMode="numeric" onChange={e => setAmount(giftInput(kind, e.target.value))} placeholder={kind === 'fc' ? 'vd. 5000' : 'vd. 10.000.000.000'} autoComplete="off"/></label>
    {valid && <p className="pa-gift-note">= <b>{money(value)} {unit}</b></p>}
    <button type="button" className="pa-account-link" disabled={busy || have <= 0} onClick={() => { setAmount(String(have)); setClamp(true); }}>Lấy hết số đang có</button>
    <label className="pa-field"><span>Lý do <small>{recallHint(kind)}</small></span><input value={note} onChange={e => setNote(e.target.value)} maxLength={200}/></label>
    <label className="pa-account-check"><input type="checkbox" checked={clamp} onChange={e => setClamp(e.target.checked)}/>Không đủ thì trừ hết số đang có</label>
    <button type="submit" className="primary-button" disabled={busy || !valid}><CircleMinus size={16}/>Thu hồi {unit}</button>
    <p className="pa-gift-note">{recallNote(kind)}{kind === 'fc' ? ' Sửa một lần nạp theo bill bị nhầm thì dùng ô Cộng / trừ FC với số âm.' : ''}</p>
    {kind === 'bp' && log && log.items.length > 0 && <div className="pa-account-ledger"><p><b>Đã thu hồi {money(log.totalBp)} BP</b></p>{log.items.map((x, i) => <p key={`${x.time}-${i}`}><b className="pa-minus">−{money(x.bp)} BP</b> <small>{x.note ? `${x.note} · ` : ''}còn {money(x.left)} · {time(x.time)}</small></p>)}</div>}
  </form>;
}
function ManageAccount({ account, onChanged, onDeleted }: { account: AdminAccount; onChanged: () => void; onDeleted: (login: string) => void }) {
  const { login } = account;
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<CreditKind>('topup');
  const [ledger, setLedger] = useState<LedgerRow[] | null>(null);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [resetText, setResetText] = useState('');
  const [resetFc, setResetFc] = useState(false);
  // Nhóm thao tác đang mở (tab trong ô quản lý tài khoản).
  const [section, setSection] = useState<'money' | 'tier' | 'security' | 'danger'>('money');
  const value = Number(amount.replace(/[.\s]/g, ''));
  const loadLedger = () => adminLedger(login).then(rows => setLedger(rows.slice(0, 10))).catch(e => setStatus({ kind: 'error', text: (e as Error).message }));
  useEffect(() => { void loadLedger(); }, [login]);
  const run = async (task: () => Promise<string>) => {
    setBusy(true); setStatus(null);
    try { const text = await task(); setStatus({ kind: 'ok', text }); onChanged(); }
    catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); }
    finally { setBusy(false); }
  };
  const credit = () => {
    if (!Number.isSafeInteger(value) || value === 0) return setStatus({ kind: 'error', text: 'Nhập số FC (số âm để trừ).' });
    const gift = kind === 'gift';
    if (gift && value < 0) return setStatus({ kind: 'error', text: 'Tặng FC chỉ nhận số dương.' });
    if (!confirm(gift ? `Tặng ${money(value)} FC cho ${login}? (không tính vào Đã nạp)` : `${value > 0 ? 'Nạp' : 'Trừ'} ${money(Math.abs(value))} FC ${value > 0 ? 'cho' : 'của'} ${login}? (tính vào Đã nạp)`)) return;
    void run(async () => {
      const result = await adminCredit(login, value, note.trim(), gift);
      setAmount(''); setNote(''); void loadLedger();
      return `Đã ${gift ? 'tặng' : value > 0 ? 'nạp' : 'trừ'} ${money(Math.abs(value))} FC · ${login} còn ${money(result.fc)} FC.`;
    });
  };
  const lock = () => {
    if (!account.locked && !confirm(`Khoá ${login}? Người chơi bị đăng xuất và không vào game được cho tới khi mở khoá. Dữ liệu được giữ nguyên.`)) return;
    void run(async () => { await adminAccountLock(account.id, !account.locked); return account.locked ? `Đã mở khoá ${login}.` : `Đã khoá ${login}.`; });
  };
  const pause = () => {
    if (!account.paused && !confirm(`Tạm dừng ${login}? Người chơi thấy thông báo máy chủ bảo trì và không chơi được cho tới khi bỏ tạm dừng.`)) return;
    void run(async () => { await adminAccountsPause(!account.paused, { users: [account.id] }); return account.paused ? `Đã bỏ tạm dừng ${login}.` : `Đã tạm dừng ${login}.`; });
  };
  const reset = () => {
    if (resetText !== login) return;
    void run(async () => {
      const result = await adminAccountReset(account.id, resetFc);
      setResetText(''); setResetFc(false); void loadLedger();
      return `Đã reset ${login}, còn ${money(result.fc)} FC.`;
    });
  };
  const remove = async () => {
    setBusy(true); setStatus(null);
    try { await adminAccountDelete(account.id); onDeleted(login); }
    catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); setBusy(false); }
  };
  const SECTIONS: { id: typeof section; label: string }[] = [{ id: 'money', label: 'Tiền & quà' }, { id: 'tier', label: 'Hạng tài khoản' }, { id: 'security', label: 'Bảo mật' }, { id: 'danger', label: 'Khoá / reset / xoá' }];
  return <div className="pa-account-manage">
    {/* Tóm tắt nhanh tài khoản. */}
    <div className="pa-account-summary">
      {account.name && <span><small>Tên HLV</small><b>{account.name}</b></span>}
      {account.sub && <span><small>Loại</small><b>Acc phụ</b></span>}
      <span><small>FC</small><b>{money(account.fc)}</b></span>
      <span><small>BP</small><b>{account.hasSave ? money(account.bp) : '—'}</b></span>
      <span><small>Thẻ</small><b>{account.hasSave ? money(account.cards) : '—'}</b></span>
      <span><small>Gói</small><b>{account.hasSave ? money(account.packs) : '—'}</b></span>
      <span><small>Đã nạp</small><b>{account.topupFc ? vnd(account.topupVnd) : '—'}</b></span>
      <span><small>Giờ chơi</small><b>{hours(account.playSeconds)}</b></span>
      <span><small>Đăng ký</small><b>{new Date(account.registered).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</b></span>
    </div>
    <div className="pa-account-tabs" role="tablist" aria-label={`Quản lý ${login}`}>
      {SECTIONS.map(s => <button key={s.id} type="button" role="tab" aria-selected={section === s.id} className={`${section === s.id ? 'is-on' : ''}${s.id === 'danger' ? ' is-danger' : ''}`} onClick={() => setSection(s.id)}>{s.label}</button>)}
    </div>
    {status && <p className={`pa-message is-${status.kind}`} role={status.kind === 'error' ? 'alert' : 'status'}>{status.text}</p>}
    <div className="pa-account-columns">
      {section === 'money' && <><form onSubmit={e => { e.preventDefault(); credit(); }}>
        <h3>Cộng / trừ FC</h3>
        <CreditKindField kind={kind} onChange={setKind}/>
        <label className="pa-field"><span>Số FC <small>{Number.isSafeInteger(value) && value ? `${value > 0 ? '+' : '−'}${money(Math.abs(value))} FC` : 'số âm = sửa nạp nhầm'}</small></span><input value={amount} onChange={e => setAmount(e.target.value)} placeholder="vd. 100000" autoComplete="off"/></label>
        <label className="pa-field"><span>Ghi chú <small>vd. mã giao dịch ngân hàng</small></span><input value={note} onChange={e => setNote(e.target.value)} maxLength={200}/></label>
        <button type="submit" className="primary-button" disabled={busy}><Coins size={16}/>Xác nhận</button>
      </form>
      <RecallMoney account={account} busy={busy} run={task => void run(task)} onDone={() => void loadLedger()}/>
      <SendGift account={account} busy={busy} run={task => void run(task)} onSent={() => void loadLedger()}/>
      <StarPointField account={account} busy={busy} run={task => void run(task)}/>
      <BpTopupField account={account} busy={busy} run={task => void run(task)}/>
      <div className="pa-account-ledger">
        <h3>Sổ cái FC gần đây</h3>
        {ledger && !ledger.length && <p className="pa-empty">Chưa có giao dịch.</p>}
        {ledger?.map((row, i) => <p key={`${row.time}-${i}`}><b className={row.delta > 0 ? 'pa-plus' : 'pa-minus'}>{row.delta > 0 ? '+' : '−'}{money(Math.abs(row.delta))} FC</b> <small>{LEDGER_REASONS[row.reason] ?? row.reason}{row.note ? ` · ${row.note}` : ''} · còn {money(row.balance)} · {time(row.time)}</small> <LedgerKindButton row={row} onChanged={() => { void loadLedger(); onChanged(); }} onError={text => setStatus({ kind: 'error', text })}/></p>)}
      </div></>}
      {section === 'tier' && <><AccountTierField account={account} busy={busy} run={task => void run(task)}/><UpgradeBoostField account={account} busy={busy} run={task => void run(task)}/></>}
      {section === 'security' && <><ResetPasswordField account={account} busy={busy} run={task => void run(task)}/>
      <SubAccountField account={account} busy={busy} run={task => void run(task)}/>
      <div className="pa-account-danger">
        <h3>Mật khẩu cấp 2</h3>
        <p className="pa-gift-note">Người chơi quên 4 số mật khẩu cấp 2: đặt 4 số mới rồi gửi cho họ (mở luôn nếu đang bị khoá vì nhập sai), hoặc xoá để lần đăng nhập sau người chơi tự tạo lại. Chỉ làm khi chắc người nhờ là chủ tài khoản. Máy đã nhập đúng trong vòng 5 giờ vẫn vào game được tới khi bị hỏi lại.</p>
        <PinSetField account={account} busy={busy} run={task => void run(task)}/>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => { if (confirm(`Xoá mật khẩu cấp 2 của ${login}? Lần đăng nhập sau người chơi phải tạo mật khẩu cấp 2 mới.`)) void run(async () => { const r = await adminPinReset(account.id); return r.reset ? `Đã xoá mật khẩu cấp 2 của ${login}.` : `${login} chưa tạo mật khẩu cấp 2.`; }); }}><KeyRound size={16}/>Xoá mật khẩu cấp 2</button>
      </div>
      {account.unconfirmed && <div className="pa-account-danger">
        <h3>Gmail chưa xác nhận</h3>
        <p className="pa-gift-note">Người chơi đã đăng ký nhưng chưa nhập mã 6 số (không nhận được mail, mail vào Spam…). Chỉ xác nhận hộ khi chắc Gmail là của người đó.</p>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => { if (confirm(`Xác nhận Gmail cho ${login}? Người chơi đăng nhập được ngay bằng Gmail và mật khẩu đã đặt.`)) void run(async () => { const r = await adminConfirmEmail(account.id); return r.already ? `${login} đã xác nhận Gmail từ trước.` : `Đã xác nhận Gmail cho ${login}. Người chơi đăng nhập được ngay.`; }); }}><MailCheck size={16}/>Xác nhận Gmail thủ công</button>
      </div>}
      <div className="pa-account-danger">
        <h3>Khoá / tạm dừng</h3>
        {account.admin && <p className="pa-gift-note">Tài khoản admin không khoá hoặc tạm dừng được.</p>}
        {!account.admin && <button type="button" className="secondary-button" disabled={busy} onClick={lock}>{account.locked ? <Unlock size={16}/> : <Lock size={16}/>}{account.locked ? 'Mở khoá tài khoản' : 'Khoá tài khoản'}</button>}
        {!account.admin && <button type="button" className="secondary-button" disabled={busy} onClick={pause}>{account.paused ? <Play size={16}/> : <Pause size={16}/>}{account.paused ? 'Bỏ tạm dừng' : 'Tạm dừng tài khoản'}</button>}
      </div></>}
      {section === 'danger' && <div className="pa-account-danger">
        <h3>Reset / xoá tài khoản</h3>
        <form onSubmit={e => { e.preventDefault(); reset(); }}>
          <label className="pa-field"><span>Reset về như mới: gõ <b>{login}</b> để xác nhận <small>Mất thẻ, BP, gói, đội hình, lịch sử, tiến trình sự kiện, chuỗi điểm danh và tên trên mọi BXH (GLXH, Penalty, đập thẻ, thẻ đặc biệt, đua top đang chạy); không khôi phục được. Giữ tên đăng nhập, mật khẩu và sổ cái.</small></span><input value={resetText} onChange={e => setResetText(e.target.value)} autoComplete="off" spellCheck={false} aria-label={`Gõ ${login} để xác nhận reset`}/></label>
          <label className="pa-account-check"><input type="checkbox" checked={resetFc} onChange={e => setResetFc(e.target.checked)}/>Xoá luôn FC (đang có {money(account.fc)} FC)</label>
          <button type="submit" className="pa-account-delete" disabled={busy || resetText !== login}><RotateCcw size={16}/>Reset tài khoản</button>
        </form>
        {account.admin ? <p className="pa-gift-note">Tài khoản admin không khoá hoặc xoá được.</p> : <form onSubmit={e => { e.preventDefault(); if (deleteText === login) void remove(); }}>
          <label className="pa-field"><span>Xoá vĩnh viễn: gõ <b>{login}</b> để xác nhận <small>Mất thẻ, BP, FC và sổ cái của tài khoản; không khôi phục được.</small></span><input value={deleteText} onChange={e => setDeleteText(e.target.value)} autoComplete="off" spellCheck={false} aria-label={`Gõ ${login} để xác nhận xoá`}/></label>
          <button type="submit" className="pa-account-delete" disabled={busy || deleteText !== login}><Trash2 size={16}/>Xoá tài khoản</button>
        </form>}
      </div>}
    </div>
  </div>;
}

// initialSearch: từ khoá gõ ở ô "Tìm người chơi" trên đầu trang quản trị.
export default function Accounts({ initialSearch = '' }: { initialSearch?: string } = {}) {
  const [data, setData] = useState<AdminAccountList | null>(null);
  const [input, setInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [sort, setSort] = useState<Sort>('new');
  const [asc, setAsc] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  // Chọn hàng loạt: danh sách id, giữ khi đổi trang; allMatching = mọi tài khoản khớp tìm kiếm + bộ lọc, kể cả trang khác.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  // Xoá hàng loạt: mở ô xác nhận, phải gõ đúng số tài khoản đã chọn.
  const [bulkDelete, setBulkDelete] = useState(false);
  // Tặng quà hàng loạt: form trên thanh thao tác; tiến độ hiện ở dòng trạng thái.
  const [bulkGift, setBulkGift] = useState(false);
  const [giftKind, setGiftKind] = useState<GiftKind>('pack');
  const [giftAmount, setGiftAmount] = useState('1');
  const [giftPack, setGiftPack] = useState('');
  const [giftNote, setGiftNote] = useState('');
  // Mã đợt tặng: giữ khi bấm lại sau lỗi (máy chủ bỏ qua người đã nhận trong đợt), đổi khi tặng xong / đổi quà / đổi danh sách chọn.
  const giftBatch = useRef<string | null>(null);
  useEffect(() => { giftBatch.current = null; }, [giftKind, giftAmount, giftPack, selected, allMatching, search, status]);
  // Thu hồi BP / FC hàng loạt (202701010001, 202611130003): cùng mã đợt thì gọi lại không trừ hai lần.
  const [bulkDeduct, setBulkDeduct] = useState(false);
  const [deductKind, setDeductKind] = useState<RecallKind>('bp');
  const [deductAmount, setDeductAmount] = useState('');
  const [deductNote, setDeductNote] = useState('');
  const [deductClamp, setDeductClamp] = useState(false);
  const deductBatch = useRef<string | null>(null);
  useEffect(() => { deductBatch.current = null; }, [deductKind, deductAmount, deductClamp, selected, allMatching, search, status]);
  const [bulkDeleteText, setBulkDeleteText] = useState('');
  const request = useRef(0);
  const view = useRef({ search, sort, asc, page, status }); view.current = { search, sort, asc, page, status };
  // Chỉ nhận kết quả của lần tải mới nhất: bấm đổi trang / sắp xếp nhanh thì phản hồi cũ về sau không ghi đè.
  const load = async () => {
    const id = ++request.current, current = view.current;
    setBusy(true);
    try {
      const result = await adminAccounts(current.search, current.asc ? `${current.sort}_asc` : current.sort, PAGE_SIZE, current.page * PAGE_SIZE, current.status);
      if (id !== request.current) return;
      // Trang hiện tại vừa hết tài khoản (vd. xoá dòng cuối): lùi về trang cuối còn dữ liệu.
      if (!result.accounts.length && current.page > 0) { setPage(Math.max(0, Math.ceil(result.matched / PAGE_SIZE) - 1)); return; }
      setData(result); setError('');
    } catch (e) { if (id === request.current) setError((e as Error).message); }
    finally { if (id === request.current) setBusy(false); }
  };
  useEffect(() => { void load(); }, [search, sort, asc, page, status]);
  const sortBy = (id: Sort, ascending = id === sort ? !asc : false) => { setSort(id); setAsc(ascending); setPage(0); setOpen(''); };
  const sortHeader = (id: Sort) => {
    const on = sort === id, column = SORTS.find(o => o.id === id)!.column;
    return <th aria-sort={on ? (asc ? 'ascending' : 'descending') : undefined}><button type="button" className={`pa-sort ${on ? 'is-on' : ''}`} onClick={() => sortBy(id)} title={on && !asc ? 'Bấm để sắp tăng dần' : 'Bấm để sắp giảm dần'}>{column}{on ? (asc ? <ArrowUp size={13}/> : <ArrowDown size={13}/>) : <ArrowUpDown size={13}/>}</button></th>;
  };
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 60_000); return () => clearInterval(timer); }, []);
  const pages = Math.max(1, Math.ceil((data?.matched ?? 0) / PAGE_SIZE));
  const clearSelection = () => { setSelected(new Set()); setAllMatching(false); setBulkDelete(false); setBulkDeleteText(''); setBulkGift(false); setBulkDeduct(false); };
  // Admin không tạm dừng / xoá được nên không chọn được.
  const pageIds = (data?.accounts ?? []).filter(a => !a.admin).map(a => a.id);
  const pageAllSelected = pageIds.length > 0 && pageIds.every(id => selected.has(id));
  const toggleOne = (id: string) => { setAllMatching(false); setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); };
  const togglePage = () => { setAllMatching(false); setSelected(current => { const next = new Set(current); pageIds.forEach(id => { if (pageAllSelected) next.delete(id); else next.add(id); }); return next; }); };
  const selectedCount = allMatching ? data?.matched ?? 0 : selected.size;
  const bulkPause = async (paused: boolean) => {
    if (paused && !confirm(`Tạm dừng ${allMatching ? 'tất cả ' : ''}${money(selectedCount)} tài khoản? Người chơi thấy thông báo máy chủ bảo trì và không chơi được cho tới khi bỏ tạm dừng.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await adminAccountsPause(paused, allMatching ? { all: true, search, status } : { users: [...selected] });
      setNotice(`Đã ${paused ? 'tạm dừng' : 'bỏ tạm dừng'} ${money(result.changed)} tài khoản${result.skippedAdmins ? `, bỏ qua ${money(result.skippedAdmins)} admin` : ''}.`);
      clearSelection();
      await load();
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  // Máy chủ xoá tối đa 200 tài khoản mỗi lần: danh sách id chia lô 200, "tất cả khớp bộ lọc" thì gọi lại tới khi remaining = 0.
  const bulkSendGift = async () => {
    const value = giftValue(giftAmount);
    const problem = giftCheck(giftKind, value, giftPack, 'Mỗi tài khoản');
    if (problem) { setError(problem); return; }
    const gift = giftOf(giftKind, value, giftPack);
    const text = giftRewardText(gift);
    if (!confirm(`Tặng ${text} cho ${allMatching ? 'tất cả ' : ''}${money(selectedCount)} tài khoản?${giftNote.trim() ? `\nLời nhắn: ${giftNote.trim()}` : ''}`)) return;
    const batch = giftBatch.current ??= crypto.randomUUID();
    const target = allMatching ? { all: true as const, search, status } : { users: [...selected] };
    setBusy(true); setError(''); setNotice('');
    try {
      let total = 0;
      for (let round = 0; round < 1000; round++) {
        const result = await adminGiftBulk(batch, target, gift, giftNote.trim());
        total = result.total;
        setNotice(`Đang tặng ${text}… ${money(total)} tài khoản xong${result.remaining ? `, còn ${money(result.remaining)}` : ''}.`);
        if (!result.remaining) break;
      }
      setNotice(`Đã tặng ${text} cho ${money(total)} tài khoản. ${giftKind === 'fc' ? 'FC đã vào ví.' : giftKind === 'album' ? 'Pack đã vào Sổ sưu tầm.' : `${giftKind === 'bp' ? 'BP' : 'Gói'} vào kho khi người chơi mở game.`}`);
      giftBatch.current = null;
      setBulkGift(false); setGiftNote(''); clearSelection(); void load();
    } catch (e) { setError(`${(e as Error).message} Bấm Tặng quà lại để tặng nốt (giữ nguyên quà và danh sách chọn thì người đã nhận không nhận trùng).`); }
    finally { setBusy(false); }
  };
  const bulkRecall = async () => {
    const value = giftValue(deductAmount), unit = giftUnit(deductKind);
    if (!Number.isSafeInteger(value) || value <= 0) { setError(`Nhập số ${unit} muốn thu hồi.`); return; }
    if (!confirm(`Thu hồi ${money(value)} ${unit} của ${allMatching ? 'tất cả ' : ''}${money(selectedCount)} tài khoản?\n${deductClamp ? 'Tài khoản không đủ thì trừ hết số đang có.' : `Tài khoản không đủ ${unit} thì bỏ qua.`}${allMatching ? ' Bỏ qua tài khoản admin.' : ''}`)) return;
    const batch = deductBatch.current ??= crypto.randomUUID();
    const target = allMatching ? { all: true as const, search, status } : { users: [...selected] };
    setBusy(true); setError(''); setNotice('');
    try {
      let result = null;
      for (let round = 0; round < 1000; round++) {
        result = await adminRecall(deductKind, batch, target, value, deductClamp, deductNote.trim());
        setNotice(`Đang thu hồi ${unit}… ${money(result.done)} tài khoản xong${result.remaining ? `, còn ${money(result.remaining)}` : ''}.`);
        if (!result.remaining) break;
      }
      setNotice(`Đã thu hồi tổng ${money(result?.total ?? 0)} ${unit} của ${money(result?.done ?? 0)} tài khoản${result?.skipped ? `, bỏ qua ${money(result.skipped)} tài khoản ${deductClamp ? 'không có' : 'không đủ'} ${unit}` : ''}.`);
      deductBatch.current = null;
      setBulkDeduct(false); setDeductAmount(''); setDeductNote(''); setDeductClamp(false); clearSelection(); void load();
    } catch (e) { setError(`${(e as Error).message} Bấm Thu hồi lại để trừ nốt (giữ nguyên số ${unit} và danh sách chọn thì tài khoản đã bị trừ không bị trừ lần nữa).`); }
    finally { setBusy(false); }
  };
  const bulkRemove = async () => {
    if (bulkDeleteText.trim() !== String(selectedCount)) return;
    setBusy(true); setError(''); setNotice(''); setOpen('');
    let deleted = 0, skippedAdmins = 0;
    try {
      if (allMatching) {
        for (let round = 0; round < 1000; round++) {
          const result = await adminAccountsDelete({ all: true, search, status });
          deleted += result.deleted; skippedAdmins = result.skippedAdmins;
          if (!result.remaining || !result.deleted) break;
        }
      } else {
        const ids = [...selected];
        for (let i = 0; i < ids.length; i += 200) {
          const result = await adminAccountsDelete({ users: ids.slice(i, i + 200) });
          deleted += result.deleted; skippedAdmins += result.skippedAdmins;
        }
      }
      setNotice(`Đã xoá vĩnh viễn ${money(deleted)} tài khoản${skippedAdmins ? `, bỏ qua ${money(skippedAdmins)} admin` : ''}.`);
      clearSelection();
      await load();
    } catch (e) {
      setError(`${(e as Error).message}${deleted ? ` (đã xoá ${money(deleted)} tài khoản trước khi lỗi)` : ''}`);
      if (deleted) { clearSelection(); await load(); } else setBusy(false);
    }
  };
  return <section className="pa-form pa-accounts" aria-label="Quản lý tài khoản">
    <div className="pa-row"><h2 className="pa-gift-title">Tài khoản</h2><button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={() => void load()}><RotateCcw size={15}/>Tải lại</button></div>
    <p className="pa-gift-note">Mọi tài khoản đã đăng ký, kể cả tài khoản chưa từng vào game. BP, thẻ và gói lấy từ lần đồng bộ gần nhất của người chơi.</p>
    <CreateSubAccount busy={busy} onCreated={(text, login) => { setNotice(text); setInput(login); setPage(0); setOpen(''); clearSelection(); setSearch(login); }}/>
    {error && <p className="pa-message is-error" role="alert">{error}</p>}
    {notice && <p className="pa-message is-ok" role="status">{notice}</p>}
    <form className="pa-row" onSubmit={e => { e.preventDefault(); setPage(0); setOpen(''); clearSelection(); setSearch(input.trim()); }}>
      <label className="pa-field"><span>Tìm tài khoản</span><input value={input} onChange={e => setInput(e.target.value)} placeholder="tên đăng nhập" spellCheck={false}/></label>
      <label className="pa-field pa-narrow-sort"><span>Sắp xếp</span><select value={`${sort}${asc ? '_asc' : ''}`} onChange={e => { const [id, dir] = e.target.value.split('_'); sortBy(id as Sort, dir === 'asc'); }}>{SORTS.map(o => <Fragment key={o.id}><option value={o.id}>{o.label}</option><option value={`${o.id}_asc`}>{o.asc}</option></Fragment>)}</select></label>
    </form>
    <div className="pa-status-filter" role="group" aria-label="Lọc theo trạng thái">
      {STATUSES.map(s => <button key={s.id ?? 'all'} type="button" className={`secondary-button ${status === s.id ? 'is-on' : ''}`} aria-pressed={status === s.id}
        onClick={() => { setStatus(s.id); setPage(0); setOpen(''); clearSelection(); }}>
        {s.label}{s.id === 'active' && data?.online !== undefined ? <b>{money(data.online)}</b> : s.id === 'inactive' && data?.online !== undefined ? <b>{money(data.total - data.online)}</b> : null}
      </button>)}
    </div>
    {data && <p className="pa-account-count"><b>{money(data.total)}</b> tài khoản{search ? ` · ${money(data.matched)} khớp "${search}"` : ''}</p>}
    {selectedCount > 0 && <div className="pa-account-bulk" role="region" aria-label="Thao tác hàng loạt">
      <b>Đã chọn {money(selectedCount)} tài khoản</b>
      <button type="button" className="secondary-button" disabled={busy} onClick={() => void bulkPause(true)}><Pause size={15}/>Tạm dừng</button>
      <button type="button" className="secondary-button" disabled={busy} onClick={() => void bulkPause(false)}><Play size={15}/>Bỏ tạm dừng</button>
      <button type="button" className="secondary-button" disabled={busy} aria-expanded={bulkGift} onClick={() => { setBulkGift(!bulkGift); setBulkDelete(false); setBulkDeduct(false); }}><Gift size={15}/>Tặng quà</button>
      <button type="button" className="secondary-button" disabled={busy} aria-expanded={bulkDeduct} onClick={() => { setBulkDeduct(!bulkDeduct); setBulkGift(false); setBulkDelete(false); }}><CircleMinus size={15}/>Thu hồi</button>
      <button type="button" className="secondary-button pa-account-bulk-delete" disabled={busy} aria-expanded={bulkDelete} onClick={() => { setBulkDelete(!bulkDelete); setBulkDeleteText(''); setBulkGift(false); setBulkDeduct(false); }}><Trash2 size={15}/>Xoá</button>
      <button type="button" className="pa-account-link" disabled={busy} onClick={clearSelection}>Bỏ chọn</button>
      {!allMatching && pageAllSelected && data && data.matched > data.accounts.length && <button type="button" className="pa-account-link" disabled={busy} onClick={() => setAllMatching(true)}>Chọn tất cả {money(data.matched)} tài khoản{search || status ? ' đang lọc' : ''}</button>}
      {bulkGift && <form className="pa-account-bulk-confirm pa-account-bulk-gift" onSubmit={e => { e.preventDefault(); void bulkSendGift(); }}>
          <label className="pa-field"><span>Loại quà</span><select value={giftKind} onChange={e => { const k = e.target.value as GiftKind; setGiftKind(k); setGiftAmount(k === 'pack' || k === 'album' ? '1' : ''); }}>{GIFT_KINDS}</select></label>
          {giftKind === 'pack' && <PackSearch packs={GIFT_PACKS} value={giftPack} onChange={setGiftPack}/>}
          <label className="pa-field"><span>Số {giftUnit(giftKind)} mỗi tài khoản</span><input value={giftAmount} onChange={e => setGiftAmount(giftInput(giftKind, e.target.value))} inputMode="numeric" placeholder={giftKind === 'fc' ? 'vd. 5000' : giftKind === 'bp' ? 'vd. 10.000.000.000' : '1'} autoComplete="off"/></label>
          {giftKind === 'bp' && giftValue(giftAmount) > 0 && <p className="pa-gift-note">= <b>{money(giftValue(giftAmount))} BP</b> mỗi tài khoản</p>}
          <label className="pa-field"><span>Lời nhắn <small>người chơi thấy trong lịch sử</small></span><input value={giftNote} onChange={e => setGiftNote(e.target.value)} maxLength={200}/></label>
          <button type="submit" className="primary-button" disabled={busy}><Gift size={16}/>{busy ? 'Đang tặng…' : `Tặng cho ${allMatching ? 'tất cả ' : ''}${money(selectedCount)} tài khoản`}</button>
          <p className="pa-gift-note">Không tính vào Đã nạp, doanh thu và Top Đặc Huấn. FC vào ví và pack vào Sổ sưu tầm ngay; gói và BP vào kho khi người chơi mở game. Mỗi tài khoản nhận đúng một lần trong đợt tặng.</p>
        </form>}
      {bulkDeduct && <form className="pa-account-bulk-confirm pa-account-bulk-gift" onSubmit={e => { e.preventDefault(); void bulkRecall(); }}>
          <label className="pa-field"><span>Loại</span><select value={deductKind} onChange={e => { setDeductKind(e.target.value as RecallKind); setDeductAmount(''); }}>{RECALL_KINDS}</select></label>
          <label className="pa-field"><span>Số {giftUnit(deductKind)} thu hồi mỗi tài khoản{giftValue(deductAmount) > 0 && <small> = {money(giftValue(deductAmount))} {giftUnit(deductKind)}</small>}</span><input value={deductAmount} onChange={e => setDeductAmount(giftInput(deductKind, e.target.value))} inputMode="numeric" placeholder={deductKind === 'fc' ? 'vd. 5000' : 'vd. 10.000.000.000'} autoComplete="off"/></label>
          <label className="pa-field"><span>Lý do <small>{recallHint(deductKind)}</small></span><input value={deductNote} onChange={e => setDeductNote(e.target.value)} maxLength={200}/></label>
          <label className="pa-account-check"><input type="checkbox" checked={deductClamp} onChange={e => setDeductClamp(e.target.checked)}/>Không đủ thì trừ hết số đang có</label>
          <button type="submit" className="primary-button" disabled={busy}><CircleMinus size={16}/>{busy ? 'Đang thu hồi…' : `Thu hồi ${giftUnit(deductKind)} của ${allMatching ? 'tất cả ' : ''}${money(selectedCount)} tài khoản`}</button>
          <p className="pa-gift-note">{recallNote(deductKind)} {deductClamp ? 'Tài khoản không đủ thì trừ về 0.' : `Tài khoản không đủ ${giftUnit(deductKind)} thì bỏ qua, không trừ.`} Mỗi tài khoản bị trừ đúng một lần trong đợt.</p>
        </form>}
      {bulkDelete && <form className="pa-account-bulk-confirm" onSubmit={e => { e.preventDefault(); void bulkRemove(); }}>
        <label className="pa-field"><span>Xoá vĩnh viễn {allMatching ? 'tất cả ' : ''}{money(selectedCount)} tài khoản: gõ <b>{selectedCount}</b> để xác nhận <small>Mất thẻ, BP, FC và sổ cái của các tài khoản này; không khôi phục được. Tài khoản admin được bỏ qua.{allMatching ? ' Tài khoản khớp bộ lọc lúc bấm xoá đều bị xoá, kể cả tài khoản mới đăng ký sau khi chọn.' : ''}</small></span><input value={bulkDeleteText} onChange={e => setBulkDeleteText(e.target.value.replace(/\D/g, ''))} inputMode="numeric" autoComplete="off" aria-label={`Gõ ${selectedCount} để xác nhận xoá`}/></label>
        <button type="submit" className="pa-account-delete" disabled={busy || bulkDeleteText !== String(selectedCount)}><Trash2 size={16}/>{busy ? 'Đang xoá…' : `Xoá ${money(selectedCount)} tài khoản`}</button>
      </form>}
    </div>}
    {data && <div className="pa-stat-players">
      <table><thead><tr><th className="pa-account-pick"><input type="checkbox" aria-label="Chọn mọi tài khoản trong trang" checked={allMatching || pageAllSelected} disabled={!pageIds.length} onChange={togglePage}/></th><th>Tài khoản</th>{SORTS.map(o => <Fragment key={o.id}>{sortHeader(o.id)}</Fragment>)}<th/></tr></thead>
        <tbody>{data.accounts.map(a => <Fragment key={a.id}>
          <tr className={a.locked ? 'is-locked' : undefined}>
            <td className="pa-account-pick"><input type="checkbox" aria-label={`Chọn ${a.login}`} title={a.admin ? 'Không tạm dừng hoặc xoá được tài khoản admin' : undefined} disabled={a.admin} checked={!a.admin && (allMatching || selected.has(a.id))} onChange={() => { if (allMatching) { setSelected(new Set(pageIds)); } toggleOne(a.id); }}/></td>
            <td className="pa-account-who">{a.online && <i className="pa-dot" aria-label="đang online"/>}{a.name ? <><b className="pa-account-name">{a.name}</b><span className="pa-account-mail">{a.login}</span></> : a.login}{a.admin && <span className="pa-badge is-admin">Admin</span>}{a.locked && <span className="pa-badge is-locked">Đã khoá</span>}{a.paused && <span className="pa-badge is-paused">Tạm dừng</span>}{a.sub && <span className="pa-badge is-sub" title="Không tính BXH, tin LIVE, đua top, doanh thu">Acc phụ</span>}{a.unconfirmed && <span className="pa-badge is-paused" title="Đã đăng ký nhưng chưa nhập mã 6 số trong mail">Chưa xác nhận Gmail</span>}</td>
            <td data-label="Đăng ký">{new Date(a.registered).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</td><td data-label="Hoạt động">{ago(a.lastSeen, data.now)}</td><td data-label="Giờ chơi">{hours(a.playSeconds)}</td>
            <td data-label="FC">{money(a.fc)}</td><td data-label="BP">{a.hasSave ? money(a.bp) : '—'}</td><td data-label="Thẻ">{a.hasSave ? money(a.cards) : '—'}</td><td data-label="Gói">{a.hasSave ? money(a.packs) : '—'}</td><td data-label="Đã nạp">{a.topupFc ? vnd(a.topupVnd) : '—'}</td>
            <td className="pa-account-open"><button type="button" className="secondary-button pa-account-toggle" aria-expanded={open === a.id} onClick={() => { setNotice(''); setOpen(open === a.id ? '' : a.id); }}>{open === a.id ? 'Đóng' : 'Quản lý'}</button></td>
          </tr>
          {open === a.id && <tr className="pa-account-detail"><td colSpan={11}><ManageAccount account={a} onChanged={() => void load()} onDeleted={login => { setOpen(''); setNotice(`Đã xoá tài khoản ${login}.`); void load(); }}/></td></tr>}
        </Fragment>)}</tbody></table>
      {!data.accounts.length && <p className="pa-empty">Không có tài khoản nào.</p>}
    </div>}
    {data && pages > 1 && <nav className="pa-account-pages" aria-label="Phân trang tài khoản">
      <button type="button" className="secondary-button" disabled={busy || page === 0} onClick={() => { setOpen(''); setPage(page - 1); }}>Trước</button>
      <span role="status">Trang {page + 1} / {pages}</span>
      <button type="button" className="secondary-button" disabled={busy || page + 1 >= pages} onClick={() => { setOpen(''); setPage(page + 1); }}>Sau</button>
    </nav>}
  </section>;
}