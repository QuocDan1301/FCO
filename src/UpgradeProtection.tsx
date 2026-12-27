import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getPlayer } from './game';
import type { Card } from './game';
import { marketQuote } from './market';
import { isCustomCard } from './custom-cards';
import { CUSTOM_PROTECT_FREE } from './protect-price';
import { PROTECT_STEP, protectionCost } from './insurance';
import './upgrade-protection.css';

type Props = { card: Card; pct: number; fixed: boolean; balance: number; free: boolean; renderCard: (card: Card) => ReactNode; onChange: (pct: number, fixed: boolean) => void; onClose: () => void };
const formatBP = (value: number) => value.toLocaleString('en-US');

export default function UpgradeProtection({ card, pct, fixed, balance, free, renderCard, onChange, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [draftPct, setDraftPct] = useState(pct);
  const [draftFixed, setDraftFixed] = useState(fixed);
  useEffect(() => { setDraftPct(pct); setDraftFixed(fixed); }, [card.uid, pct, fixed]);
  useEffect(() => {
    const host = root.current?.closest<HTMLElement>('.bp-protect-modal');
    if (!host) return;
    const fit = () => host.style.setProperty('--bp-protect-scale', String(Math.min(1, (window.innerWidth - 24) / 1088, (window.innerHeight - 24) / 778)));
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  const quote = marketQuote(card);
  // Thẻ đặc biệt (thẻ riêng) bảo vệ miễn phí; nếu thu phí lại thì hiện giá thẻ thường cùng mùa, cùng OVR mà phí được tính theo.
  const gratis = isCustomCard(card.playerId) && CUSTOM_PROTECT_FREE, custom = isCustomCard(card.playerId) && !gratis, value = quote.insuranceBase;
  const full = protectionCost(card, 100), cost = protectionCost(card, draftPct);
  const insufficient = !free && cost !== null && cost > balance;
  const changed = draftPct !== pct || draftFixed !== fixed;
  const invalid = draftPct > 0 && (full === null || insufficient);
  const adjust = (value: number) => setDraftPct(Math.max(0, Math.min(100, Math.round(value / PROTECT_STEP) * PROTECT_STEP)));
  const confirm = () => { if (changed && !invalid) { onChange(draftPct, draftFixed); onClose(); } };
  return <div className="bp-protect" ref={root}>
    <section className="bp-protect-player" aria-label="Cầu thủ được bảo vệ">
      <h2>Bảo vệ nâng cấp</h2>
      <div className="bp-protect-card" aria-label={`${getPlayer(card).name} +${card.level}`}>{renderCard(card)}</div>
    </section>
    <section className="bp-protect-settings" aria-label="Thiết lập bảo vệ bằng BP">
      <div className="bp-protect-tabs" role="tablist" aria-label="Phương thức bảo vệ">
        <button type="button" role="tab" aria-selected="true">Bảo vệ bằng BP</button>
        <button type="button" role="tab" aria-selected="false" disabled title="Bảo vệ bằng vật phẩm chưa được hỗ trợ">Bảo vệ bằng vật phẩm</button>
      </div>
      <p className="bp-protect-description">Bạn có thể thiết lập bảo vệ cầu thủ mục tiêu bằng cách sử dụng BP. Khi nâng cấp thất bại, tỷ lệ bảo vệ quyết định cơ hội giữ nguyên mức cộng hiện tại của cầu thủ.</p>
      <dl className="bp-protect-prices">
        <div><dt>{custom ? 'Giá tham chiếu' : 'Giá trị cầu thủ'}</dt><dd><strong>{value === null ? 'Chưa có giá' : formatBP(value)}</strong>{custom && <small>(thẻ thường cùng mùa, cùng OVR)</small>}</dd></div>
        <div><dt>BP cần thiết để bảo vệ 100%</dt><dd><strong>{full === null ? '—' : formatBP(full)}</strong>{gratis ? <small>(miễn phí cho thẻ đặc biệt)</small> : full !== null && <small>({Math.round(quote.insuranceRate * 100)}% {custom ? 'giá tham chiếu' : 'giá trị cầu thủ'})</small>}</dd></div>
      </dl>
      <div className="bp-protect-controls">
        <label htmlFor="bp-protect-range">Tỷ lệ bảo vệ</label>
        <div className="bp-protect-rate">
          <input id="bp-protect-range" type="range" min={0} max={100} step={PROTECT_STEP} value={draftPct} disabled={full === null} aria-label="Tỷ lệ bảo vệ" aria-valuetext={`${draftPct}%`} onChange={e => adjust(Number(e.target.value))}/>
          <button type="button" className="bp-protect-step" aria-label="Giảm tỷ lệ bảo vệ" disabled={draftPct === 0 || full === null} onClick={() => adjust(draftPct - PROTECT_STEP)}><ChevronLeft/></button>
          <output htmlFor="bp-protect-range" aria-live="polite">{draftPct}<span>%</span></output>
          <button type="button" className="bp-protect-step" aria-label="Tăng tỷ lệ bảo vệ" disabled={draftPct === 100 || full === null} onClick={() => adjust(draftPct + PROTECT_STEP)}><ChevronRight/></button>
        </div>
        <label className="bp-protect-fixed">Duy trì tỷ lệ bảo vệ cho các lần nâng cấp sau<input type="checkbox" checked={draftFixed} onChange={e => setDraftFixed(e.target.checked)}/></label>
      </div>
      <dl className="bp-protect-total"><div><dt>BP cần thiết</dt><dd aria-live="polite">{cost === null ? '—' : formatBP(cost)}</dd></div></dl>
      <div className="bp-protect-notices" aria-live="polite">
        {full === null && <p role="alert">Thẻ chưa có giá nên chưa dùng được bảo vệ nâng cấp.</p>}
        {insufficient && <p className="is-warning" role="alert">Số dư không đủ trả phí bảo vệ.</p>}
        <p>{gratis ? 'Thẻ đặc biệt được bảo vệ miễn phí, không trừ BP. Cần ít nhất 2 vạch năng lượng thì lượt đập mới được bảo vệ.' : `Phí BP được trừ khi nâng cấp, dù thành công hay thất bại.${free ? ' Chế độ thử không trừ BP.' : ''}`}</p>
      </div>
      <div className="bp-protect-actions"><button type="button" className="bp-protect-confirm" disabled={!changed || invalid} onClick={confirm}>Xác nhận</button><button type="button" onClick={onClose}>Hủy</button></div>
    </section>
  </div>;
}
