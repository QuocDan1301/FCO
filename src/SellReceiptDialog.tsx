import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getPlayer, ovr, type Card } from './game';
import { ovrStyle } from './ovr-color';
import { SeasonBadge } from './badges';
import { faceOf } from './portraits';
import type { MarketTakeQuote } from './inventory-server';
import { pctText, receiptFromQuote, receiptTotals, shortBp, type ReceiptRow, type SellReceipt, type VoucherOption } from './sell-receipt';
import './sell.css';   // lớp phủ .sd-backdrop dùng chung với cửa sổ Bán / Mua
import './sell-receipt.css';

// Bảng nhận BP bán thẻ kiểu FC Online (người dùng 2026-12-09 gửi 2 ảnh mẫu), hiện sau khi bấm nhận BP ở Lịch sử chuyển nhượng:
//   · 1 lần bán → "Bán cầu thủ": trái là thẻ vừa bán, phải là Giá · Phí · Giảm giá coupon (Ưu đãi VIP, Coupon giảm giá) · BP thực nhận.
//   · nhiều lần bán → "Cầu thủ bán": mỗi lần bán một dòng có ô tick; bỏ tick thì dòng đó ở lại chờ nhận.
// Thuế tính lúc này (202612090005): số lấy từ máy chủ (loadQuote), phiếu giảm thuế chọn ngay trong bảng. Xác nhận mới gọi máy chủ nhận BP; Hủy thì BP vẫn chờ.
// fallback: máy chủ chưa chạy migration (loadQuote trả null) → phiếu dựng từ danh sách lệnh, thuế đã trừ lúc bán, không chọn dòng / phiếu.
type Props = {
  loadQuote?: (voucher: number | null) => Promise<MarketTakeQuote | null>;
  fallback: SellReceipt | null;
  options: VoucherOption[];
  vouchers: number;
  renderCard: (card: Card) => ReactNode;
  levelBadge: (level: number) => string;
  onConfirm: (voucher: number | null, ids: number[] | null) => Promise<unknown>;
  onClose: () => void;
};
const fullFormat = new Intl.NumberFormat('en-US');

export default function SellReceiptDialog({ loadQuote, fallback, options, vouchers, renderCard, levelBadge, onConfirm, onClose }: Props) {
  const [receipt, setReceipt] = useState<SellReceipt | null>(null);
  const [voucher, setVoucher] = useState<number | null>(null);
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());   // dòng đã bỏ tick
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');      // không tải được bảng
  const [note, setNote] = useState('');        // phiếu vừa chọn không dùng được
  const [retry, setRetry] = useState(0);
  const live = useRef({ onClose, onConfirm, fallback }); live.current = { onClose, onConfirm, fallback };
  useEffect(() => {
    let alive = true;
    setLoading(true);
    (loadQuote ? loadQuote(voucher) : Promise.resolve(null)).then(q => {
      if (!alive) return;
      const next = q ? receiptFromQuote(q) : live.current.fallback;
      // Không có gì để hiện: máy chủ mới thì đã hết phần chờ; máy chủ cũ mà chưa dựng được phiếu thì nhận thẳng như trước.
      if (!next) { if (!q) void live.current.onConfirm(null, null); live.current.onClose(); return; }
      setReceipt(next); setError(''); setLoading(false);
    }).catch((e: Error) => {
      if (!alive) return;
      setLoading(false);
      if (voucher !== null) { setNote(e.message); setVoucher(null); } else setError(e.message);
    });
    return () => { alive = false; };
  }, [voucher, retry]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy]);

  const close = () => { if (!busy) onClose(); };
  const backdrop = (body: ReactNode) => <div className="sd-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>{body}</div>;
  if (!receipt) return backdrop(<div className="sr-wait" role="dialog" aria-modal="true" aria-label="Bán cầu thủ">
    <p className={error ? 'is-error' : ''}>{error || 'Đang tính BP nhận được…'}</p>
    <div className="sr-actions">{error && <button className="sr-ok" onClick={() => { setError(''); setRetry(n => n + 1); }}>Thử lại</button>}<button className="sr-cancel" onClick={onClose}>Hủy</button></div>
  </div>);

  const r = receipt;
  const totals = receiptTotals(r, off);
  // Phiếu chỉ gửi khi còn dòng chưa trừ thuế được tick (không có gì để giảm thì máy chủ từ chối, giữ phiếu).
  const sendVoucher = voucher !== null && totals.due > 0 ? voucher : null;
  const confirm = async () => { if (busy || loading || !totals.count) return; setBusy(true); try { await onConfirm(sendVoucher, totals.ids); } finally { setBusy(false); onClose(); } };
  const usable = options.filter(o => r.base === null || o.tax < r.base);
  const canPick = !r.legacy && r.due > 0 && usable.length > 0;
  const pick = (value: string) => { setNote(''); setVoucher(value ? Number(value) : null); };
  // Không có phiếu dùng được (hết phiếu, phiếu không giảm thêm thuế, bản cũ) thì ẩn hẳn mục Coupon (người dùng 2026-12-09: "khi không dùng thì ẩn đi").
  const picker = canPick
    ? <select className="sr-pick" value={voucher ?? ''} disabled={busy || loading} onChange={e => pick(e.target.value)} aria-label="Dùng phiếu giảm thuế cho lượt nhận này">
      <option value="">Không dùng · đang có {fullFormat.format(vouchers)} phiếu</option>
      {usable.map(o => <option key={o.pct} value={o.pct}>Giảm {o.pct}% thuế · còn {pctText(o.tax)}% (có {fullFormat.format(o.count)} phiếu)</option>)}
    </select>
    : null;
  // Ưu đãi VIP: thuế theo hạng HLV / gói thành viên thấp hơn thuế gốc. Dòng đã trừ thuế lúc bán (cách cũ) thì xét theo phí đã trừ.
  const vip = (row: Pick<ReceiptRow, 'due' | 'gross' | 'full' | 'fee'>) => row.due ? (r.base !== null && r.base < r.marketFee ? `Thuế ${pctText(r.base)}%` : null)
    : row.fee < row.full && row.gross > 0 ? `Thuế ${pctText(row.fee / row.gross * 100)}%` : null;
  const capNote = voucher !== null && r.due > r.cap ? `Một phiếu áp cho ${fullFormat.format(r.cap)} lần bán giá cao nhất; các lần còn lại thuế ${pctText(r.base ?? r.marketFee)}%.` : '';
  const actions = <>
    <button className="sr-ok" disabled={busy || loading || !totals.count} onClick={() => void confirm()}>{busy ? 'Đang nhận…' : 'Xác nhận'}</button>
    <button className="sr-cancel" disabled={busy} onClick={onClose}>Hủy</button>
  </>;

  // ===== 1 lần bán: bảng "Bán cầu thủ" =====
  if (r.sells === 1 && r.rows.length === 1) {
    const row = r.rows[0], player = getPlayer(row), vipText = vip(row);
    const card: Card = { uid: `sold-${row.playerId}-${row.level}`, playerId: row.playerId, level: row.level, received: 0 };
    return backdrop(<div className={`sr${loading ? ' is-loading' : ''}`} role="dialog" aria-modal="true" aria-labelledby="sr-title">
      <aside className="sr-left">
        <h2 id="sr-title">Bán cầu thủ</h2>
        <div className="sr-card">{renderCard(card)}</div>
      </aside>
      <section className="sr-main">
        <h3><SeasonBadge tier={player.tier}/><span>{player.name}</span></h3>
        <dl className="sr-rows">
          <div className="is-band"><dt>Giá</dt><dd title={`${fullFormat.format(row.gross)} BP`}>{shortBp(row.gross)}</dd></div>
          <div><dt>Phí</dt><dd className="is-minus" title={`Thuế ${pctText(r.marketFee)}%: ${fullFormat.format(row.full)} BP`}>-{shortBp(row.full)}</dd></div>
          <div className="is-band"><dt>Giảm giá coupon</dt><dd className="is-plus" title={`Giảm so với thuế gốc ${pctText(r.marketFee)}%: ${fullFormat.format(totals.saving)} BP`}>+{shortBp(totals.saving)}</dd></div>
          <div className="is-sub"><dt>Ưu đãi VIP</dt><dd className={vipText ? 'is-plus' : 'is-minus'}>{vipText ?? 'Chưa áp dụng'}</dd></div>
          {picker && <div className="is-sub"><dt>Coupon giảm giá</dt><dd>{picker}</dd></div>}
        </dl>
        {note && <p className="sr-warn">{note}</p>}
        <div className="sr-total"><span>Giá</span><div><strong>{fullFormat.format(totals.net)}</strong><small>{shortBp(totals.net)}</small></div></div>
        <p className="sr-note">Bạn đã bán được cầu thủ {player.name}</p>
        <div className="sr-actions">{actions}</div>
      </section>
    </div>);
  }

  // ===== Nhiều lần bán: bảng "Cầu thủ bán" =====
  const allOn = r.rows.length > 0 && r.rows.every(row => !off.has(row.id));
  const toggle = (id: number) => setOff(set => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next; });
  const toggleAll = () => setOff(allOn ? new Set(r.rows.map(row => row.id)) : new Set());
  const hidden = r.sells - r.rows.length;
  return backdrop(<div className={`srl${loading ? ' is-loading' : ''}`} role="dialog" aria-modal="true" aria-labelledby="sr-title">
    <h2 id="sr-title">Cầu thủ bán</h2>
    <div className="srl-table" role="table" aria-label="Các lần bán chờ nhận BP">
      <div className="srl-row srl-head" role="row">
        <input type="checkbox" checked={allOn} disabled={r.legacy || busy || !r.rows.length} onChange={toggleAll} aria-label="Chọn tất cả lần bán"/>
        <span/><span className="is-name">Tên cầu thủ</span><span>Lương</span><span>OVR</span><span>Thẻ</span>
        <span className="is-end">Giá bán</span><span className="is-end">Phí</span><span className="is-end">Giảm thuế</span><span className="is-end">Ưu đãi VIP</span><span className="is-end">Coupon giảm giá</span><span className="is-end">Giá</span>
      </div>
      <div className="srl-body">
        {r.rows.map(row => {
          const p = getPlayer(row), f = faceOf(p), on = !off.has(row.id), score = ovr(row), vipText = vip(row), saved = Math.max(0, row.full - row.fee);
          return <div className={`srl-row${on ? '' : ' is-off'}`} role="row" key={row.id}>
            <input type="checkbox" checked={on} disabled={r.legacy || busy} onChange={() => toggle(row.id)} aria-label={`Nhận BP bán ${p.name} +${row.level}`}/>
            <span className="srl-face"><img src={f.src} alt="" loading="lazy"/></span>
            <span className="srl-name is-name"><SeasonBadge tier={p.tier}/><b>{p.name}</b></span>
            <span className="srl-wage" aria-label={`Lương ${p.wage ?? 0}`}><i>{p.wage ?? 0}</i></span>
            <strong className="srl-ovr" style={ovrStyle(score)}>{score}</strong>
            <span className="srl-level"><img src={levelBadge(row.level)} alt={`+${row.level}`}/></span>
            <strong className="is-end" title={`${fullFormat.format(row.gross)} BP`}>{shortBp(row.gross)}</strong>
            <strong className="is-end is-minus" title={`Thuế ${pctText(r.marketFee)}%: ${fullFormat.format(row.full)} BP`}>-{shortBp(row.full)}</strong>
            <strong className="is-end is-plus" title={`${fullFormat.format(saved)} BP`}>+{shortBp(saved)}</strong>
            <strong className={`is-end ${vipText ? 'is-plus' : 'is-minus'}`}>{vipText ?? 'Chưa áp dụng'}</strong>
            <span className="is-end">{row.vouchered && voucher !== null && <b className="sr-chip" title={`Phiếu giảm ${voucher}% thuế`}>-{voucher}%</b>}</span>
            <strong className="is-end is-net" title={`${fullFormat.format(row.gross - row.fee)} BP`}>{shortBp(row.gross - row.fee)}</strong>
          </div>;
        })}
      </div>
    </div>
    <div className="srl-sum">
      <div className="srl-notes">
        {hidden > 0 && <p>Đang hiện {fullFormat.format(r.rows.length)} lần bán giá cao nhất trong {fullFormat.format(r.sells)} lần. Tick hết thì nhận cả {fullFormat.format(r.sells)} lần; bỏ tick bớt thì chỉ nhận các dòng còn tick.</p>}
        {capNote && <p>{capNote}</p>}
        {!r.exact && <p>Danh sách chưa tải hết nên giá bán và phí là số ước tính; BP thực nhận là số của máy chủ.</p>}
        {note && <p className="sr-warn">{note}</p>}
      </div>
      <div className="srl-total"><span>Giá{totals.count !== r.rows.length || hidden > 0 ? ` · ${fullFormat.format(totals.count)} lần bán` : ''}</span><strong>{fullFormat.format(totals.net)}</strong><small>{shortBp(totals.net)}</small></div>
    </div>
    <footer className="srl-foot">
      {canPick && <label className="srl-coupon"><span>Coupon giảm giá</span>{picker}</label>}
      <span className="srl-gap"/>
      {actions}
    </footer>
  </div>);
}
