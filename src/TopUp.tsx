import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowLeft, Check, Copy, Crown, Gift, RotateCcw } from 'lucide-react';
import { IMPERIAL_TAX_DISCOUNT, IMPERIAL_TOPUP_FC, LUXURY_TAX_DISCOUNT, LUXURY_TOPUP_FC, PREMIUM_TAX_DISCOUNT, PREMIUM_TOPUP_FC, ROYAL_TAX_DISCOUNT, ROYAL_TOPUP_FC, SUPREME_TAX_DISCOUNT, SUPREME_TOPUP_FC } from './market';
import { asset } from './asset';
import { money, packs } from './game';
import { TOPUP_QR, TOPUP_VIETQR, TOPUP_ZALO } from './config';
import { TFC_ICON, TFC_PER_PACK } from './tfc';
import VietQr from './VietQr';
import { dynamicVietQr } from './vietqr-payload';
import { cancelTopupOrder, claimTopupGift, claimTopupTier, createTfcTopupOrder, createTopupOrder, fetchFcStats, fetchMyTopupOrders, fetchTopupConfig, fetchTopupGiftsMe, fetchTopupTiersMe, markTopupPaid } from './wallet';
import type { FcStats } from './wallet';
import { giftRewardText, giftsUnlockedBy, giftTierLabel, isOpenOrder, leftText, milestoneTrack, orderGain, orderStatus, orderUnit, parseVnd, shortVnd, TFC_AMOUNTS, tfcForVnd, tiersUnlockedBy, topupQuote } from './topup-orders';
import type { TopupConfig, TopupGiftState, TopupOrder, TopupTierState } from './topup-orders';

// Trang nạp FC (nap.html; migration 202611200002_fco_topup_orders.sql + 202611200004_fco_topup_cumulative.sql):
// thanh KM tích luỹ (tổng tiền đã nạp, qua mốc nào bấm Nhận FC KM mốc đó, mỗi mốc 1 lần) → nhập / chọn số tiền → tạo đơn (mã riêng ghi vào
// nội dung chuyển khoản) → "Tôi đã chuyển khoản" → admin duyệt thì FC gốc tự vào ví. Máy chủ tự tính số FC, game chỉ xem trước.
const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;
const time = (ms: number) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export type TopUpApi = { config: () => Promise<TopupConfig>; orders: () => Promise<TopupOrder[]>; create: (vnd: number) => Promise<TopupOrder>; createTfc?: (vnd: number) => Promise<TopupOrder>;
  paid: (id: number) => Promise<TopupOrder>; cancel: (id: number) => Promise<TopupOrder>; stats: () => Promise<FcStats>;
  tiers: () => Promise<TopupTierState>; claim: (vnd: number) => Promise<unknown>;
  gifts?: () => Promise<TopupGiftState>; claimGift?: (vnd: number) => Promise<unknown> };
const LIVE: TopUpApi = { config: fetchTopupConfig, orders: fetchMyTopupOrders, create: createTopupOrder, createTfc: createTfcTopupOrder, paid: markTopupPaid, cancel: cancelTopupOrder, stats: fetchFcStats,
  tiers: fetchTopupTiersMe, claim: claimTopupTier, gifts: fetchTopupGiftsMe, claimGift: claimTopupGift };
const packName = (id: string) => packs.find(p => p.id === id)?.name ?? id;
const hasAlbumPack = (t: { rewards: TopupGiftState['tiers'][number]['rewards'] }) => t.rewards.some(r => 'album' in r);
const giftText = (t: { rewards: TopupGiftState['tiers'][number]['rewards'] }) => t.rewards.map(r => giftRewardText(r, packName)).join(' + ');

// Giao diện trang nạp (làm lại 2026-12-01, người dùng: "Nâng cấp giao diện trang nạp … đẹp và rõ ràng hơn"; kiểu ở src/standalone/nap.css):
//   · Việc chính lên đầu: đơn đang dở (nếu có) → chọn số tiền → Tạo đơn. Ưu đãi sự kiện + quyền lợi tài khoản nằm cột bên (điện thoại: phía dưới).
//   · Đơn đang xem là một "phiếu chuyển khoản": thanh 4 bước (Tạo đơn → Chuyển khoản → Admin duyệt → FC vào ví), mã QR, hai ô chép số tiền / nội dung.
type MsItem = { vnd: number; claimed: boolean; body: ReactNode; hint?: string };
// Bảng mốc dùng chung cho mốc FC khuyến mãi và mốc quà: tiêu đề + đồng hồ, tiến độ, danh sách mốc (thu gọn được).
function MilestonePanel({ tone, title, intro, event, totalVnd, items, doneText, busy, onClaim, round }: { tone: 'fc' | 'gift'; title: string; intro: string; event: TopupTierState['event'];
  totalVnd: number; items: MsItem[]; doneText: string; busy: boolean; onClaim: (vnd: number) => void; round?: { n: number; cumulative: number } }) {
  const track = milestoneTrack(totalVnd, items.map(t => t.vnd));
  const ready = items.filter(t => !t.claimed && totalVnd >= t.vnd).length;
  // Điện thoại: danh sách mốc thu gọn sẵn (trừ khi có mốc đang chờ nhận) để phần chọn số tiền không bị đẩy xa.
  const [open, setOpen] = useState(() => ready > 0 || typeof matchMedia !== 'function' || matchMedia('(min-width: 900px)').matches);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (ready > 0) setOpen(true); }, [ready]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const running = !!event && now < event.endsAt;
  return <section className={`np-ms is-${tone}`} aria-label={title}>
    <header className="np-ms-head">
      <div><span className="np-ms-tag">{tone === 'gift' ? <Gift size={12}/> : null}Sự kiện</span><h3>{title}</h3></div>
      {event && <span className={`np-ms-clock${running ? '' : ' is-ended'}`}>{running ? 'Còn' : 'Nhận quà trong'} <b>{leftText((running ? event.endsAt : event.claimUntil) - now)}</b></span>}
    </header>
    <p className="np-ms-intro">{intro}</p>
    <p className="np-ms-total">{round && round.n > 1 ? <>Vòng <b>{round.n}</b> · đã nạp <b>{vnd(totalVnd)}</b> trong vòng (tổng {vnd(round.cumulative)})</> : <>Bạn đã nạp <b>{vnd(totalVnd)}</b></>}{track.next !== null ? <> · thêm <b>{vnd(track.need)}</b> để mở mốc {shortVnd(track.next)}</> : <> · đã qua mọi mốc</>}</p>
    <div className="np-ms-bar" role="progressbar" aria-valuemin={0} aria-valuemax={track.nodes[track.nodes.length - 1].fc} aria-valuenow={totalVnd}>
      <div className="np-ms-rail"><span style={{ width: `${track.fill}%` }}/></div>
      {track.nodes.map(n => { const t = items.find(x => x.vnd === n.fc);
        return <span key={n.fc} className={`np-ms-node${n.reached ? ' is-on' : ''}${t && n.reached && !t.claimed ? ' is-ready' : ''}`} style={{ left: `${n.pos}%` }} title={t?.hint}><i/><small>{shortVnd(n.fc)}</small></span>; })}
    </div>
    <button type="button" className="np-ms-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Thu gọn các mốc' : `Xem ${items.length} mốc`}{ready > 0 && <i>{ready} chờ nhận</i>}</button>
    {open && <ul className="np-ms-list">{items.map(t => { const reached = totalVnd >= t.vnd;
      return <li key={t.vnd} className={t.claimed ? 'is-claimed' : reached ? 'is-ready' : undefined}>
        <span className="np-ms-what"><b>Mốc {vnd(t.vnd)}</b>{t.body}</span>
        {t.claimed ? <em className="np-ms-done"><Check size={14}/>{doneText}</em> : reached ? <button type="button" className="np-claim" disabled={busy} onClick={() => onClaim(t.vnd)}>Nhận</button> : <em className="np-ms-left">Còn {vnd(t.vnd - totalVnd)}</em>}
      </li>; })}</ul>}
  </section>;
}

// Mốc FC khuyến mãi (sự kiện nạp tích luỹ): qua mốc nào máy chủ tự cộng FC mốc đó; theo vòng như quà mốc (202612070006_fco_topup_fc_rounds.sql).
function TierTrack({ data, onClaim, busy }: { data: TopupTierState; onClaim: (vnd: number) => void; busy: boolean }) {
  return <MilestonePanel tone="fc" title={data.event!.title} intro="Nạp đủ mốc trong sự kiện được cộng thêm FC khuyến mãi, tự cộng khi admin duyệt đơn. Qua hết mốc thì sang vòng mới, nạp tiếp được cộng lại từ mốc đầu." event={data.event} totalVnd={data.totalVnd} busy={busy} onClaim={onClaim} doneText="Đã cộng"
    round={data.round ? { n: data.round, cumulative: data.cumulativeVnd ?? data.totalVnd } : undefined}
    items={data.tiers.map(t => ({ vnd: t.vnd, claimed: t.claimed, hint: `${vnd(t.vnd)}: +${money(t.bonus)} FC`, body: <small className="np-ms-fc">+{money(t.bonus)} FC khuyến mãi</small> }))}/>;
}

// Mốc quà (202611250004; sự kiện riêng từ 202612010003): quà là gói cầu thủ / BP / STP, tự trao khi admin duyệt đơn.
function GiftTrack({ data, onClaim, busy }: { data: TopupGiftState; onClaim: (vnd: number) => void; busy: boolean }) {
  const album = data.tiers.some(hasAlbumPack);
  return <MilestonePanel tone="gift" title={data.event?.title ?? 'Quà mốc nạp'} intro={`Nạp đủ mốc nhận gói cầu thủ, BP, STP${album ? ', pack Sổ sưu tầm' : ''}. Qua hết mốc thì sang vòng mới, nạp tiếp được nhận lại từ mốc đầu. Gói và BP vào kho khi bạn vào game, STP${album ? ' và pack Sổ sưu tầm' : ''} cộng ngay.`} event={data.event} totalVnd={data.totalVnd} busy={busy} onClaim={onClaim} doneText="Đã trao"
    round={data.round ? { n: data.round, cumulative: data.cumulativeVnd ?? data.totalVnd } : undefined}
    items={data.tiers.map(t => ({ vnd: t.vnd, claimed: t.claimed, hint: `${vnd(t.vnd)}: ${giftText(t)}`,
      body: <small className="np-gifts">{t.rewards.map((r, i) => <em key={i} className={`np-gift is-${'pack' in r ? 'pack' : 'bp' in r ? 'bp' : 'album' in r ? 'album' : 'stp'}`}>{giftRewardText(r, packName)}</em>)}</small> }))}/>;
}

function CopyField({ label, value, copyValue }: { label: string; value: string; copyValue?: string }) {
  const [done, setDone] = useState(false);
  const copy = () => { void navigator.clipboard?.writeText(copyValue ?? value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {}); };
  return <div className="np-copy"><dt>{label}</dt><dd><b>{value}</b><button type="button" className={`np-copy-btn${done ? ' is-done' : ''}`} onClick={copy} aria-label={`Chép ${label}`}>{done ? <><Check size={14}/>Đã chép</> : <><Copy size={14}/>Chép</>}</button></dd></div>;
}

// Bốn bước của một đơn nạp; done = số bước đã xong (đơn chờ chuyển khoản: 1, đã báo chuyển: 2, đã cộng FC: 4).
const ORDER_STEPS = ['Tạo đơn', 'Chuyển khoản', 'Admin duyệt', 'vào ví'];
const stepsDone = (status: TopupOrder['status']) => status === 'approved' ? 4 : status === 'paid' ? 2 : status === 'pending' ? 1 : 0;
function OrderSteps({ status, unit }: { status: TopupOrder['status']; unit: string }) {
  const done = stepsDone(status);
  return <ol className="np-steps" aria-label="Tiến độ đơn nạp">{ORDER_STEPS.map((label, i) =>
    <li key={label} className={i < done ? 'is-done' : i === done ? 'is-now' : undefined} aria-current={i === done ? 'step' : undefined}><i>{i < done ? <Check size={13}/> : i + 1}</i><span>{i === 3 ? `${unit} ${label}` : label}</span></li>)}</ol>;
}

export default function TopUp({ online, onCredited, api = LIVE }: { online: boolean; onCredited?: () => void; api?: TopUpApi }) {
  const [cfg, setCfg] = useState<TopupConfig | null>(null);
  const [orders, setOrders] = useState<TopupOrder[] | null>(null);
  const [stats, setStats] = useState<FcStats | null>(null);
  const [tiers, setTiers] = useState<TopupTierState | null>(null);
  const [gifts, setGifts] = useState<TopupGiftState | null>(null);
  const giftsRef = useRef<TopupGiftState | null>(null);
  giftsRef.current = gifts;
  const tiersRef = useRef<TopupTierState | null>(null);
  tiersRef.current = tiers;
  const [claimed, setClaimed] = useState('');
  const [giftMsg, setGiftMsg] = useState('');
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<'fc' | 'tfc'>('fc');
  const [active, setActive] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const approved = useRef<Set<number> | null>(null);
  const loadOrders = () => api.orders().then(list => {
    // Đơn vừa được duyệt từ lần tải trước: báo game tải lại ví FC.
    const done = new Set(list.filter(o => o.status === 'approved').map(o => o.id));
    if (approved.current && [...done].some(id => !approved.current!.has(id))) {
      onCredited?.(); void api.stats().then(setStats).catch(() => {});
      void api.tiers().then(next => {
        // Theo vòng: so danh sách lần cộng gần nhất (vòng + mốc); máy chủ cũ không có recent thì so cờ đã nhận như trước.
        const prev = tiersRef.current, key = (c: { round: number; vnd: number }) => `${c.round}:${c.vnd}`;
        const fresh: { vnd: number; bonus: number; round?: number }[] = next.recent && prev?.recent ? next.recent.filter(c => !prev.recent!.some(o => key(o) === key(c))).reverse()
          : next.tiers.filter(t => t.claimed && !prev?.tiers.find(o => o.vnd === t.vnd)?.claimed);
        if (fresh.length) setClaimed(`Đơn đã được duyệt · tự cộng ${money(fresh.reduce((n, t) => n + t.bonus, 0))} FC khuyến mãi (mốc ${fresh.map(giftTierLabel).join(', ')}).`);
        setTiers(next);
      }).catch(() => {});
      void api.gifts?.().then(next => {
        // Theo vòng: so danh sách lần trao gần nhất (vòng + mốc); máy chủ cũ không có recent thì so cờ đã nhận như trước.
        const prev = giftsRef.current, key = (c: { round: number; vnd: number }) => `${c.round}:${c.vnd}`;
        const fresh = next.recent && prev?.recent ? next.recent.filter(c => !prev.recent!.some(o => key(o) === key(c))).reverse()
          : next.tiers.filter(t => t.claimed && !prev?.tiers.find(o => o.vnd === t.vnd)?.claimed);
        if (fresh.length) setGiftMsg(`Đã trao quà mốc ${fresh.map(giftTierLabel).join(', ')}: ${fresh.map(giftText).join(' · ')}.`);
        setGifts(next);
      }).catch(() => {});
    }
    approved.current = done; setOrders(list);
  });
  useEffect(() => {
    if (!online) return;
    void api.config().then(setCfg).catch(e => setError((e as Error).message));
    void api.stats().then(setStats).catch(() => {});
    void api.tiers().then(setTiers).catch(() => {});
    void api.gifts?.().then(setGifts).catch(() => {});
    void loadOrders().catch(e => setError((e as Error).message));
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void loadOrders().catch(() => {}); }, 15_000);
    return () => clearInterval(timer);
  }, [online]);
  const value = parseVnd(amount);
  const quote = useMemo(() => cfg ? topupQuote(value, cfg) : null, [cfg, value]);
  const order = orders?.find(o => o.id === active) ?? null;
  const run = async (task: () => Promise<unknown>) => { setBusy(true); setError(''); try { await task(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  if (!online) return <div className="np"><p className="np-note">FC được lưu trên tài khoản. Hãy đăng nhập (hoặc đăng ký) tài khoản để nạp và dùng FC.</p></div>;

  // Đơn đang xem: phiếu chuyển khoản (QR + số tiền + nội dung) và nút báo đã chuyển.
  if (order) { const open = isOpenOrder(order);
    return <div className="np np-order">
    <button type="button" className="np-back" onClick={() => setActive(null)}><ArrowLeft size={16}/>Quay lại trang nạp</button>
    <article className={`np-slip is-${order.status}`}>
      <header className="np-slip-head">
        <div><span className={`np-chip is-${order.status}`}>{orderStatus(order)}</span><h2>{vnd(order.vnd)}</h2>
          <p>Nhận <b>{orderGain(order)}</b>{order.bonusFc > 0 && <> + <b className="np-gold">{money(order.bonusFc)} FC khuyến mãi</b></>} · mã đơn {order.code}</p></div>
        {open || order.status === 'approved' ? <OrderSteps status={order.status} unit={orderUnit(order)}/> : null}
      </header>
      {order.status === 'rejected' && <p className="np-slip-note is-bad">Đơn bị từ chối{order.adminNote ? `: ${order.adminNote}` : ''}. Nếu bạn đã chuyển tiền, hãy liên hệ admin kèm ảnh bill.</p>}
      {order.status === 'cancelled' && <p className="np-slip-note">Đơn đã huỷ. Tạo đơn mới nếu bạn vẫn muốn nạp.</p>}
      {order.status === 'approved' && <p className="np-slip-note is-good">{orderUnit(order)} đã vào ví lúc {time(order.decidedAt ?? order.createdAt)}. Cảm ơn bạn!</p>}
      {open && <div className="np-slip-body"><div className="np-qr">
        {/* QR động (VietQR): quét bằng app ngân hàng là tự điền đúng số tiền + mã đơn; chưa cấu hình TOPUP_VIETQR thì dùng ảnh QR tĩnh. */}
        <div className="np-qr-box">{TOPUP_VIETQR ? <VietQr payload={dynamicVietQr(TOPUP_VIETQR, order.vnd, order.code)} label={`Mã QR chuyển ${vnd(order.vnd)}, nội dung ${order.code}`}/>
          : TOPUP_QR ? <img src={asset(TOPUP_QR)} alt="Mã QR chuyển khoản"/> : <span>Chưa có mã QR chuyển khoản. Hãy liên hệ admin.</span>}</div>
        {TOPUP_VIETQR && <p className="np-qr-note">Mở app ngân hàng, chọn <b>Quét QR</b>. Số tiền và nội dung đã điền sẵn, bạn chỉ cần xác nhận.</p>}
        </div><div className="np-slip-info">
        <h3>{TOPUP_VIETQR ? 'Không quét được? Chuyển tay theo thông tin này' : 'Thông tin chuyển khoản'}</h3>
        <dl className="np-copies">
          <CopyField label="Số tiền" value={vnd(order.vnd)} copyValue={String(order.vnd)}/>
          <CopyField label="Nội dung chuyển khoản" value={order.code}/>
        </dl>
        <p className="np-warn">Chuyển <b>đúng số tiền</b> và ghi <b>đúng nội dung {order.code}</b> để admin nhận ra đơn của bạn.</p>
        {order.status === 'pending'
          ? <button type="button" className="np-cta" disabled={busy} onClick={() => void run(async () => { await api.paid(order.id); await loadOrders(); })}>Tôi đã chuyển khoản</button>
          : <p className="np-wait">Bạn đã báo chuyển khoản lúc {time(order.paidAt ?? order.createdAt)}. {orderUnit(order)} sẽ tự vào ví khi admin duyệt.{TOPUP_ZALO && <> Cần gấp thì gửi bill qua <a href={TOPUP_ZALO} target="_blank" rel="noopener noreferrer">Zalo admin</a>.</>}</p>}
        <button type="button" className="np-cancel" disabled={busy} onClick={() => { if (confirm(`Huỷ đơn ${order.code}?`)) void run(async () => { await api.cancel(order.id); await loadOrders(); }); }}>Huỷ đơn này</button>
      </div></div>}
    </article>
    {error && <p className="np-error" role="alert">{error}</p>}
  </div>; }

  const eventOn = !!(tiers?.event && tiers.tiers.length > 0 && Date.now() < tiers.event.endsAt);
  const giftsOn = !!(gifts?.event && gifts.tiers.length > 0 && Date.now() < gifts.event.endsAt);
  // Đơn còn dở (mới nhất): nhắc ngay đầu trang để người chơi quay lại chuyển khoản / xem tình trạng.
  const pendingOrder = orders?.find(isOpenOrder) ?? null;
  // Nạp TFC (202612300019): chỉ hiện khi máy chủ trả tỉ giá TFC. Đơn TFC không tính vào sự kiện nạp nên không hiện khuyến mãi.
  const tfcRate = api.createTfc ? cfg?.vndPer10Tfc ?? 0 : 0, tfcMode = kind === 'tfc' && tfcRate > 0;
  const tfcGain = tfcMode ? tfcForVnd(value, tfcRate) : 0, tfcPacks = Math.floor(tfcGain / TFC_PER_PACK);
  return <div className="np np-home">
    <div className="np-main">
    {pendingOrder && <button type="button" className={`np-resume is-${pendingOrder.status}`} onClick={() => setActive(pendingOrder.id)}>
      <span><b>Đơn {vnd(pendingOrder.vnd)} {pendingOrder.status === 'pending' ? 'đang chờ bạn chuyển khoản' : 'đang chờ admin duyệt'}</b><small>Mã {pendingOrder.code} · tạo lúc {time(pendingOrder.createdAt)}</small></span>
      <em>{pendingOrder.status === 'pending' ? 'Chuyển khoản' : 'Xem đơn'}</em></button>}
    {!eventOn && !giftsOn && claimed && <p className="np-claimed" role="status">{claimed}</p>}
    <section className="np-pay" aria-label="Tạo đơn nạp">
    {cfg ? <>
      {tfcRate > 0 && <div className="np-kind" role="group" aria-label="Loại tiền muốn nạp">
        {([['fc', '/assets/currency-fc.png', 'FC', 'Mua gói, chơi sự kiện'], ['tfc', TFC_ICON, 'TFC', 'Mua pack Sổ sưu tầm']] as const).map(([id, icon, name, use]) =>
          <button key={id} type="button" className={`is-${id}${kind === id ? ' is-on' : ''}`} aria-pressed={kind === id} onClick={() => { if (kind !== id) { setKind(id); setAmount(''); } }}><img src={asset(icon)} alt=""/><span><b>{name}</b><small>{use}</small></span></button>)}
      </div>}
      <header className="np-pay-head"><h2>Bạn muốn nạp bao nhiêu?</h2><p className={`np-rate${tfcMode ? ' is-tfc' : ''}`}>{tfcMode ? <>{vnd(tfcRate)} = <b>10 TFC</b></> : <>{vnd(cfg.vndPer1000)} = <b>1.000 FC</b></>}</p></header>
      {tfcMode && <div className="np-amounts is-tfc" role="group" aria-label="Số tiền nạp TFC">
        {TFC_AMOUNTS.map(v => <button key={v} type="button" className={`np-amount${value === v ? ' is-on' : ''}`} aria-pressed={value === v} onClick={() => setAmount(v.toLocaleString('vi-VN'))}>
          <b>{vnd(v)}</b><span>{money(tfcForVnd(v, tfcRate))} TFC</span></button>)}
      </div>}
      {!tfcMode && cfg.tiers.length > 0 && <div className="np-amounts" role="group" aria-label="Mốc nạp">
        {[...cfg.tiers].sort((a, b) => a.vnd - b.vnd).map(t => {
          const q = topupQuote(t.vnd, cfg), on = value === t.vnd;
          return <button key={t.vnd} type="button" className={`np-amount${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => setAmount(t.vnd.toLocaleString('vi-VN'))}>
            <b>{vnd(t.vnd)}</b><span>{money(q.base)} FC</span>
            {eventOn && (() => { const km = tiersUnlockedBy(tiers!, t.vnd).reduce((n, x) => n + x.bonus, 0); return km > 0 ? <em>+{money(km)} FC KM</em> : null; })()}
          </button>;
        })}
      </div>}
      <label className="np-custom"><span>{tfcMode || cfg.tiers.length > 0 ? 'Hoặc nhập số tiền khác' : 'Số tiền muốn nạp'}</span><span className="np-custom-box"><input value={amount} inputMode="numeric" placeholder={`từ ${vnd(cfg.minVnd)}`} onChange={e => setAmount(e.target.value.slice(0, 20))}/><i aria-hidden="true">đ</i></span></label>
      {quote && amount.trim() && (quote.valid
        ? tfcMode ? <div className="np-quote is-tfc"><p>Bạn nhận <b>{money(tfcGain)} TFC</b></p><small>{tfcPacks > 0 ? `Đủ mua ${money(tfcPacks)} pack Sổ sưu tầm.` : `Một pack Sổ sưu tầm giá ${TFC_PER_PACK} TFC.`}</small></div>
        : <div className="np-quote"><p>Bạn nhận <b>{money(quote.base)} FC</b></p>
            {tiers?.event && Date.now() < tiers.event.endsAt && (() => { const opened = tiersUnlockedBy(tiers, value), bonus = opened.reduce((n, t) => n + t.bonus, 0);
              return opened.length ? <small>Qua mốc {opened.map(giftTierLabel).join(', ')}: thêm <b className="np-gold">{money(bonus)} FC khuyến mãi</b>, tự cộng khi admin duyệt.</small> : null; })()}
            {giftsOn && (() => { const opened = giftsUnlockedBy(gifts!, value);
              return opened.length ? <small>Quà mốc {opened.map(giftTierLabel).join(', ')}: <b className="np-gold">{opened.map(giftText).join(' · ')}</b>, tự trao khi admin duyệt.</small> : null; })()}</div>
        : <p className="np-error">Số tiền từ {vnd(cfg.minVnd)} tới {vnd(cfg.maxVnd)}, chẵn nghìn.</p>)}
      <button type="button" className="np-cta" disabled={busy || !quote?.valid} onClick={() => void run(async () => { const o = await (tfcMode ? api.createTfc!(value) : api.create(value)); setAmount(''); await loadOrders(); setActive(o.id); })}>{quote?.valid ? `Tạo đơn nạp ${vnd(value)}` : 'Tạo đơn nạp'}</button>
      <p className="np-hint">Tạo đơn xong bạn nhận mã QR để chuyển khoản. {tfcMode ? 'TFC' : 'FC'} vào ví khi admin duyệt đơn.</p>
      {tfcMode && <p className="np-hint">TFC chỉ dùng để mua pack Sổ sưu tầm và không đổi ngược thành FC. Tiền nạp TFC không tính vào khuyến mãi, quà mốc nạp, Top Đặc Huấn và hạng tài khoản.</p>}
    </> : !error && <p className="np-note">Đang tải bảng giá…</p>}
    {error && <p className="np-error" role="alert">{error}</p>}
    </section>
    </div>
    <div className="np-rail">
    {(eventOn || giftsOn) && <aside className="tp-side">
    {/* Hết sự kiện là ẩn thanh hẳn (máy chủ cũng không cho bấm Nhận sau giờ kết thúc, 202611200007). */}
    {eventOn && <TierTrack data={tiers!} busy={busy} onClaim={v => void run(async () => {
      const t = tiers!.tiers.find(x => x.vnd === v); const res = await api.claim(v) as { round?: number } | undefined; onCredited?.();
      setTiers(await api.tiers());
      setClaimed(`Đã nhận ${money(t?.bonus ?? 0)} FC khuyến mãi mốc ${vnd(v)}${res?.round && res.round > 1 ? ` (vòng ${res.round})` : ''}.`);
    })}/>}
    {claimed && <p className="np-claimed" role="status">{claimed}</p>}
    {giftsOn && <GiftTrack data={gifts!} busy={busy} onClaim={v => void run(async () => {
      const t = gifts!.tiers.find(x => x.vnd === v); const res = await api.claimGift?.(v) as { round?: number } | undefined; onCredited?.();
      setGifts(await api.gifts!());
      setGiftMsg(`Đã nhận quà mốc ${vnd(v)}${res?.round && res.round > 1 ? ` (vòng ${res.round})` : ''}: ${t ? giftText(t) : ''}. Gói / BP vào kho khi bạn vào game${t && hasAlbumPack(t) ? ', pack đã vào Sổ sưu tầm' : ''}.`);
    })}/>}
    {giftMsg && <p className="np-claimed" role="status">{giftMsg}</p>}
    </aside>}
    {stats && <section className="np-account" aria-label="Tài khoản của bạn">
      <h3>Tài khoản của bạn</h3>
      <dl className="np-stats"><div><dt>Đã nạp</dt><dd>{money(stats.topup)} <span>FC</span></dd></div><div><dt>Đã dùng</dt><dd>{money(stats.spent)} <span>FC</span></dd></div></dl>
      {/* Hạng Premium / Luxury tự lên theo tổng FC đã nạp (202612100028_fco_premium_luxury_topup.sql), vĩnh viễn; thẻ giống Royal. */}
      {([['Premium', 'np-premium', PREMIUM_TOPUP_FC, PREMIUM_TAX_DISCOUNT, '5 hiệu ứng avatar + tên'], ['Luxury', 'np-luxury', LUXURY_TOPUP_FC, LUXURY_TAX_DISCOUNT, 'thêm 5 hiệu ứng Luxury']] as const).map(([name, cls, need, tax, perk]) => {
        const done = stats.topup >= need, pct = Math.min(100, stats.topup / need * 100);
        return <div key={name} className={`np-royal ${cls}${done ? ' is-done' : ''}`}>
          <div className="np-royal-head"><Crown size={18}/><b>{name}</b><span>Vĩnh viễn</span></div>
          <p>{done ? <>Bạn đã đạt <b>{name}</b>: giảm {tax}% thuế bán cầu thủ, {perk}.</>
            : <>Nạp đủ <b>{money(need)} FC</b> để lên <b>{name}</b>: giảm {tax}% thuế bán cầu thủ, {perk}.</>}</p>
          {!done && <><div className="np-royal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={stats.topup}><span style={{ width: `${pct}%` }}/></div>
            <small>{money(stats.topup)} / {money(need)} FC · còn {money(need - stats.topup)} FC</small></>}
        </div>; })}
      {/* Hạng Royal (migration 202611240003_fco_royal.sql): tổng FC đã nạp đạt ROYAL_TOPUP_FC thì tự lên Royal vĩnh viễn. */}
      {(() => { const done = stats.topup >= ROYAL_TOPUP_FC, pct = Math.min(100, stats.topup / ROYAL_TOPUP_FC * 100);
        return <div className={`np-royal${done ? ' is-done' : ''}`}>
          <div className="np-royal-head"><Crown size={18}/><b>Royal</b><span>Vĩnh viễn</span></div>
          <p>{done ? <>Bạn đã là <b>Royal</b>: giảm {ROYAL_TAX_DISCOUNT}% thuế bán cầu thủ và 6 hiệu ứng avatar + tên độc quyền.</>
            : <>Nạp đủ <b>{money(ROYAL_TOPUP_FC)} FC</b> để lên <b>Royal</b>: giảm {ROYAL_TAX_DISCOUNT}% thuế bán cầu thủ, 6 hiệu ứng avatar + tên độc quyền.</>}</p>
          {!done && <><div className="np-royal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={ROYAL_TOPUP_FC} aria-valuenow={stats.topup}><span style={{ width: `${pct}%` }}/></div>
            <small>{money(stats.topup)} / {money(ROYAL_TOPUP_FC)} FC · còn {money(ROYAL_TOPUP_FC - stats.topup)} FC</small></>}
        </div>; })()}
      {/* Hạng Supreme (migration 202612100017_fco_supreme.sql): tổng FC đã nạp đạt SUPREME_TOPUP_FC thì tự lên Supreme vĩnh viễn, đứng trên Royal. */}
      {(() => { const done = stats.topup >= SUPREME_TOPUP_FC, pct = Math.min(100, stats.topup / SUPREME_TOPUP_FC * 100);
        return <div className={`np-royal np-supreme${done ? ' is-done' : ''}`}>
          <div className="np-royal-head"><Crown size={18}/><b>Supreme</b><span>Vĩnh viễn</span></div>
          <p>{done ? <>Bạn đã là <b>Supreme</b>: giảm {SUPREME_TAX_DISCOUNT}% thuế bán cầu thủ và 4 hiệu ứng khung cánh độc quyền.</>
            : <>Nạp đủ <b>{money(SUPREME_TOPUP_FC)} FC</b> để lên <b>Supreme</b>: giảm {SUPREME_TAX_DISCOUNT}% thuế bán cầu thủ, 4 hiệu ứng khung cánh độc quyền.</>}</p>
          {!done && <><div className="np-royal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={SUPREME_TOPUP_FC} aria-valuenow={stats.topup}><span style={{ width: `${pct}%` }}/></div>
            <small>{money(stats.topup)} / {money(SUPREME_TOPUP_FC)} FC · còn {money(SUPREME_TOPUP_FC - stats.topup)} FC</small></>}
        </div>; })()}
      {/* Hạng Imperial (migration 202612230004_fco_imperial.sql): tổng FC đã nạp đạt IMPERIAL_TOPUP_FC thì tự lên Imperial vĩnh viễn, hạng cao nhất. */}
      {(() => { const done = stats.topup >= IMPERIAL_TOPUP_FC, pct = Math.min(100, stats.topup / IMPERIAL_TOPUP_FC * 100);
        return <div className={`np-royal np-imperial${done ? ' is-done' : ''}`}>
          <div className="np-royal-head"><Crown size={20}/><b>Imperial</b><span>Vĩnh viễn</span><em>Cao nhất</em></div>
          <p>{done ? <>Bạn đã là <b>Imperial</b>: giảm {IMPERIAL_TAX_DISCOUNT}% thuế bán cầu thủ, 4 hiệu ứng khung rồng và vương miện cạnh tên trên bảng xếp hạng.</>
            : <>Nạp đủ <b>{money(IMPERIAL_TOPUP_FC)} FC</b> để lên <b>Imperial</b>: giảm {IMPERIAL_TAX_DISCOUNT}% thuế bán cầu thủ, 4 hiệu ứng khung rồng độc quyền, vương miện cạnh tên trên bảng xếp hạng.</>}</p>
          {!done && <><div className="np-royal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={IMPERIAL_TOPUP_FC} aria-valuenow={stats.topup}><span style={{ width: `${pct}%` }}/></div>
            <small>{money(stats.topup)} / {money(IMPERIAL_TOPUP_FC)} FC · còn {money(IMPERIAL_TOPUP_FC - stats.topup)} FC</small></>}
        </div>; })()}
    </section>}
    </div>
    {orders && orders.length > 0 && <section className="np-history" aria-label="Đơn nạp của bạn">
      <header><h3>Đơn nạp của bạn</h3><button type="button" className="np-refresh" onClick={() => void loadOrders().catch(() => {})}><RotateCcw size={14}/>Tải lại</button></header>
      <ul>{orders.slice(0, 10).map(o => <li key={o.id}><button type="button" className="np-row" onClick={() => setActive(o.id)}>
        <span><b>{vnd(o.vnd)}</b><small>{orderGain(o)} · {o.code} · {time(o.createdAt)}</small></span>
        <span className={`np-chip is-${o.status}`}>{orderStatus(o)}</span>
      </button></li>)}</ul>
    </section>}
  </div>;
}
