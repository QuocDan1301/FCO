import { useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Card, Player } from './game';
import { ctpDraftChances } from './ctp';
import { DraftPicker, DraftWon, Scaled, draftCandidates, draftCard, draftCounted, draftPct, draftPrice, mBp } from './CtpDraft';
import { isCustomCard } from './custom-cards';
import { TCSS_DRAFT } from './TcssPick';
import type { TcdcDraftResult } from './wallet-state';

// Mục TUYỂN CHỌN của Thăng cấp đỉnh cao — dựng theo 2 ảnh thiết kế người dùng gửi 2026-12-24. Toạ độ px ảnh thiết kế như TcdcAccum.
// Luật người dùng chốt 2026-12-24: như Tuyển chọn siêu sao (mùa, cấp thẻ), riêng trần tổng giá trị 300M BP (từ 2026-12-24 là 96M: giá cầu thủ hạ 32 → 100 lần nên trần hạ theo để danh sách chọn được không đổi) và số người 10 / 9 / 7 / 5 theo ảnh hướng dẫn của sự kiện này.
export const TCDC_DRAFT: typeof TCSS_DRAFT = { ...TCSS_DRAFT, cap: 96_000_000, sizes: [10, 9, 7, 5] };
const DRAFT = TCDC_DRAFT;
const U = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/ui/${file}.webp`;
const s = (n: number) => `calc(var(--s) * ${n})`;
const bg = (file: string): CSSProperties => ({ backgroundImage: `url(${U(file)})` });
const PITCH = 134;

// down: mục Đua top nằm phía trên thì cả mục Tuyển chọn dời xuống bấy nhiêu px thiết kế.
type Props = { down?: number; badges: number; opened: number; say: (text: string) => void; onDetail: () => void; busy: boolean; onDraft: (ids: number[]) => Promise<TcdcDraftResult | null>; renderCard?: (card: Card) => ReactNode };

export default function TcdcPick({ down = 0, badges, opened, say, onDetail, busy, onDraft, renderCard }: Props) {
  const at = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: s(x), top: s(y + down), width: s(w), height: s(h) });
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [won, setWon] = useState<TcdcDraftResult | null>(null);
  const used = open || picked.length > 0;
  const candidates = useMemo(() => used ? draftCandidates(DRAFT).filter(p => !isCustomCard(p.id)) : [], [used]);
  const byId = useMemo(() => new Map(candidates.map(p => [p.id, p])), [candidates]);
  const size = DRAFT.sizes[Math.min(Math.max(0, opened), DRAFT.sizes.length - 1)];
  const chosen = picked.slice(0, size).map(id => byId.get(id)).filter((p): p is Player => !!p);
  const total = chosen.reduce((a, p) => a + draftCounted(DRAFT, p), 0), chances = ctpDraftChances(chosen.map(p => draftPrice(DRAFT, p)));
  const over = total > DRAFT.cap;
  const go = async () => {
    if (chosen.length < size) { setOpen(true); return; }
    if (over) { say(`Tổng giá trị vượt ${mBp(DRAFT.cap)} BP — hãy đổi bớt cầu thủ đắt.`); return; }
    if (badges < 1) { say('Bạn chưa có Huy Hiệu Thăng Cấp Đỉnh Cao.'); return; }
    const out = await onDraft(chosen.map(p => p.id));
    if (out) { setWon(out); setPicked([]); }
  };
  return <>
    <img data-rise="pop" src={U('title-pick')} alt="Tuyển chọn" loading="lazy" style={at(649.5, 4961, 605, 120)}/>
    <p className="tcdc-sub tcdc-pick-desc" style={at(202.5, 5084, 1500, 72)}>Đạt huy hiệu Thăng Cấp Đỉnh Cao để chọn cầu thủ yêu thích theo giá trị, chơi càng nhiều lượt thì càng ít cầu thủ cần chọn<br/>nhưng tỷ lệ trúng cầu thủ ngon lại càng cao! <button type="button" onClick={onDetail}>Chi tiết</button></p>
    <i className="tcdc-rays" aria-hidden="true" style={at(435, 4960, 1040, 1040)}/>
    <img data-rise="pop" className="tcdc-crest" src={U('crest')} alt="Huy Hiệu Thăng Cấp Đỉnh Cao" loading="lazy" style={at(545, 5224, 820, 545)}/>
    <span className="tcdc-pick-pill" style={{ ...at(814, 5175, 284, 56), ...bg('pick-pill') }}>HUY HIỆU ĐANG CÓ: {badges}</span>
    <span className="tcdc-pick-pill" style={{ ...at(814, 5254, 284, 56), ...bg('pick-pill') }}>SỐ LƯỢT ĐÃ QUAY: {opened}</span>
    <span className={`tcdc-pick-plate${over ? ' is-over' : ''}`} style={{ ...at(226, 5203, 570, 77), ...bg('pick-plate') }}>TỔNG GIÁ TRỊ CẦU THỦ ĐÃ CHỌN: {mBp(total)} BP</span>
    <span className="tcdc-pick-plate" style={{ ...at(1114, 5203, 570, 77), ...bg('pick-plate') }}>TỔNG GIÁ TRỊ CẦU THỦ CHO PHÉP: {mBp(DRAFT.cap)} BP</span>
    {Array.from({ length: size }, (_, i) => { const p = chosen[i], cx = 952 + (i - (size - 1) / 2) * PITCH;
      return <div key={i} data-rise="" className="tcdc-pick-slot" style={{ ...at(cx - 58, 5752, 116, 246), '--d': i * .6, '--i': i } as CSSProperties}>
        <span className="tcdc-pick-pct" style={bg('percent-badge')}>{p ? draftPct(chances[i]) : '0%'}</span>
        <button type="button" className={p ? 'is-full' : undefined} onClick={() => setOpen(true)} aria-label={p ? `${p.name} — đổi cầu thủ` : `Chọn cầu thủ ô ${i + 1}`}>
          {p && renderCard ? <Scaled fit="height">{renderCard(draftCard(DRAFT, p))}</Scaled> : p ? <span>{p.name}</span> : <img src={U('slot-plus')} alt="" loading="lazy"/>}
        </button>
      </div>; })}
    <button type="button" className={`tcdc-pick-go${chosen.length === size && !over && badges > 0 ? ' is-ready' : ''}`} style={{ ...at(715, 6132, 474, 110), ...bg('btn-main') }} disabled={busy} onClick={() => void go()}>TUYỂN CHỌN</button>
    {open && <DraftPicker cfg={DRAFT} candidates={candidates} size={size} picked={picked} setPicked={setPicked} renderCard={renderCard} onClose={() => setOpen(false)}/>}
    {won && <DraftWon won={won} cfg={DRAFT} renderCard={renderCard} onClose={() => setWon(null)}/>}
  </>;
}
