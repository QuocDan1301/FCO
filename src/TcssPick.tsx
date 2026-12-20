import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { Card, Player } from './game';
import { ctpDraftChances } from './ctp';
import { DCSS_DRAFT } from './dcss-play';
import { DraftPicker, DraftWon, Scaled, draftCandidates, draftCard, draftCounted, draftPct, draftPrice, mBp, type DraftConfig } from './CtpDraft';
import { isCustomCard } from './custom-cards';
import type { TcssDraftResult } from './wallet-state';

// Mục TUYỂN CHỌN SIÊU SAO trên tầng nền 4 (sảnh, bg-4.webp 1920 × 1312) — dựng theo 2 ảnh mẫu người dùng gửi 2026-12-18 ("Giao diện chọn cầu thủ").
// Mẫu khớp nền: x nền = 1,008 · x mẫu + 95,5; nền trong mẫu bị kéo dọc nên y nền = 1,138 · y mẫu − 3 (vị trí), còn cỡ các chi tiết lấy theo 1,008.
// Ảnh chi tiết người dùng gửi / bộ ảnh gốc sự kiện: huy hiệu lớn (crest), ô thẻ "+" (card-plus), nhãn % ngũ giác (pct), khung tổng giá trị (total-bp),
// viên thuốc (pill), nút TUYỂN CHỌN (btn-draft), huy hiệu nhỏ (medal) — public/assets/tcss/ui/*.webp.
// Chọn cầu thủ dùng hộp Chọn cầu thủ chung (DraftPicker); Tuyển chọn gọi fco_tcss_draft (202612180005_fco_tcss.sql) — máy chủ kiểm mùa / cấp / trần giá,
// trừ 1 huy hiệu, bốc 1 cầu thủ (tỷ lệ nghịch giá) vào kho. Thẻ riêng (custom-cards.ts) không nằm trong danh sách chọn.
// Danh sách mùa & cấp thẻ: của Đường chuyền siêu sao (DCSS_DRAFT.levels) + ETERNAL LEGENDS +1 (người dùng 2026-12-18 "Thêm mùa EL vào tuyển chọn";
// EL rất đắt: +1 rẻ nhất 498M, 34/100 thẻ ≤ 7.000M, từ +2 còn ít hơn), trần 7.000M BP và số người 10 / 8 / 7 / 5 theo mẫu.
// F. Rijkaard EL (4106) ngoài trần (người dùng 2026-12-20 "Thêm Frank Rijkaard vào tuyển chọn cầu thủ — mùa EL"; giá +1 ≈ 18.400M > trần 7.000M):
// chọn được, không cộng vào tổng, tỷ lệ ra theo giá thật. Máy chủ: 202612200002_fco_tcss_draft_uncapped.sql (cột uncapped của fco_tcss_draft_pool).
export const TCSS_DRAFT: DraftConfig & { sizes: readonly number[] } = { cap: 7_000_000_000, sizes: [10, 8, 7, 5], levels: { ...DCSS_DRAFT.levels, el: 1 }, uncapped: [4106] };
export const tcssDraftSize = (opened: number) => TCSS_DRAFT.sizes[Math.min(Math.max(0, opened), TCSS_DRAFT.sizes.length - 1)];

const U = (file: string) => `${import.meta.env.BASE_URL}assets/tcss/ui/${file}.webp`;
const u = (v: number) => `calc(var(--u) * ${v})`;
// Hộp theo tâm (cx, cy) px nền, rộng w, cao h.
const at = (cx: number, cy: number, w: number, h?: number): CSSProperties => ({ left: u(cx - w / 2), top: h == null ? u(cy) : u(cy - h / 2), width: u(w), ...(h != null && { height: u(h) }) });
const PITCH = 143, PCT_Y = 858, CARD_Y = 1011;

type Props = { badges: number; opened: number; busy?: boolean; onDraft?: (ids: number[]) => Promise<TcssDraftResult | null>; renderCard?: (card: Card) => ReactNode; onDetail: () => void };

export default function TcssPick({ badges, opened, busy, onDraft, renderCard, onDetail }: Props) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [warn, setWarn] = useState('');
  const [won, setWon] = useState<TcssDraftResult | null>(null);
  const candidates = useMemo(() => open || picked.length ? draftCandidates(TCSS_DRAFT).filter(p => !isCustomCard(p.id)) : [], [open, picked.length > 0]);
  const byId = useMemo(() => new Map(candidates.map(p => [p.id, p])), [candidates]);
  const size = tcssDraftSize(opened);
  const chosen = picked.slice(0, size).map(id => byId.get(id)).filter((p): p is Player => !!p);
  const prices = chosen.map(p => draftPrice(TCSS_DRAFT, p)), total = chosen.reduce((a, p) => a + draftCounted(TCSS_DRAFT, p), 0), chances = ctpDraftChances(prices);
  const over = total > TCSS_DRAFT.cap;
  const go = async () => {
    setWarn('');
    if (chosen.length < size) { setOpen(true); return; }
    if (over) { setWarn(`Tổng giá trị vượt ${mBp(TCSS_DRAFT.cap)} BP — hãy đổi bớt cầu thủ đắt.`); return; }
    if (badges < 1) { setWarn('Bạn chưa có Huy Hiệu Tuyển Chọn Siêu Sao (quà Shop mốc 12.600 điểm).'); return; }
    if (!onDraft) { setWarn('Bản xem thử chưa nối máy chủ.'); return; }
    if (busy) return;
    const r = await onDraft(chosen.map(p => p.id));
    // Lần sau cần ít cầu thủ hơn: giữ các cầu thủ đầu danh sách.
    if (r) { setWon(r); setPicked(l => l.slice(0, tcssDraftSize(opened + 1))); }
  };
  return <div className="tcss-pick">
    <h2 className="tcss-pick-title" style={at(960, 72, 1400, 80)}>Tuyển chọn siêu sao</h2>
    <p className="tcss-pick-desc" style={at(960, 139, 1390)}>Đạt huy hiệu để chọn cầu thủ yêu thích theo giá trị, chơi càng nhiều lượt thì càng ít cầu thủ cần chọn nhưng tỷ lệ trúng cầu thủ ngon lại càng cao!
      <button type="button" className="tcss-pick-detail" style={{ backgroundImage: `url(${U('pill')})` }} aria-haspopup="dialog" onClick={onDetail}>CHI TIẾT</button></p>
    <span className={`tcss-pick-pill${badges > 0 ? ' has-badge' : ''}`} style={{ ...at(961, 260, 352, 36), backgroundImage: `url(${U('pill')})` }}>HUY HIỆU ĐANG CÓ: {badges}<img src={U('medal')} alt="" draggable={false}/></span>
    <span className="tcss-pick-pill" style={{ ...at(961, 301, 352, 36), backgroundImage: `url(${U('pill')})` }}>SỐ LẦN ĐÃ CHƠI: {opened}</span>
    <span className={`tcss-pick-total${over ? ' is-over' : ''}`} style={{ ...at(533, 349, 552, 48), backgroundImage: `url(${U('total-bp')})` }}>Tổng giá trị cầu thủ đã chọn: {mBp(total)} BP</span>
    <span className="tcss-pick-total" style={{ ...at(1390, 349, 552, 48), backgroundImage: `url(${U('total-bp')})` }}>Tổng giá trị cầu thủ cho phép: {mBp(TCSS_DRAFT.cap)} BP</span>
    {/* Hiệu ứng 2026-12-19: vầng sáng xoay sau huy hiệu lớn. */}
    <span className="tcss-pick-aura" style={at(960, 563, 560, 560)} aria-hidden="true"/>
    <img className="tcss-pick-crest" src={U('crest')} alt="Huy Hiệu Tuyển Chọn Siêu Sao" draggable={false} loading="lazy" decoding="async" style={at(960, 563, 645, 424)}/>
    {Array.from({ length: size }, (_, i) => { const p = chosen[i], cx = 960 + (i - (size - 1) / 2) * PITCH;
      return <div key={i} className="tcss-pick-slot" style={{ '--i': i } as CSSProperties}>
        <span className="tcss-pick-pct" style={{ ...at(cx, PCT_Y, 80, 41), backgroundImage: `url(${U('pct')})` }}>{p ? draftPct(chances[i]) : '0%'}</span>
        <button type="button" className={`tcss-pick-card${p ? ' is-full' : ''}`} style={at(cx, CARD_Y, 121, 194)} onClick={() => setOpen(true)}
          aria-label={p ? `${p.name} — đổi cầu thủ` : `Chọn cầu thủ ô ${i + 1}`}>
          {p && renderCard ? <Scaled fit="height">{renderCard(draftCard(TCSS_DRAFT, p))}</Scaled>
            : p ? <span className="tcss-pick-name">{p.name}</span> : <img src={U('card-plus')} alt="" draggable={false} loading="lazy" decoding="async"/>}
        </button>
      </div>; })}
    <button type="button" className="tcss-pick-go" style={at(960, 1175, 290, 70)} disabled={busy} onClick={() => void go()}><img src={U('btn-draft')} alt="Tuyển chọn" draggable={false}/></button>
    {warn && <p className="tcss-pick-warn" style={at(960, 1226, 1000)} role="alert">{warn}</p>}
    {won && <DraftWon won={won} cfg={TCSS_DRAFT} renderCard={renderCard} onClose={() => setWon(null)}/>}
    {open && <DraftPicker cfg={TCSS_DRAFT} candidates={candidates} size={size} picked={picked} setPicked={setPicked} renderCard={renderCard} onClose={() => setOpen(false)}/>}
  </div>;
}
