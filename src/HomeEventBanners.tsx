import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { asset } from './asset';
import './home-banners.css';

// Banner sự kiện góc phải trên trang chủ (người dùng 2026-12-06: "banner sự kiện đường chuyền siêu sao để dẫn tới sự kiện, banner đặt chung vị trí
// với đặc huấn, liên tục lướt qua sự kiện khác mỗi 3 giây, khi người dùng rê chuột vào thì đứng im").
// Các banner xếp hàng ngang, cứ HOME_BANNER_MS lại trượt sang banner kế; banner cuối trượt tiếp sang bản sao banner đầu rồi nhảy về banner đầu
// (không trượt ngược). Rê chuột / đưa tiêu điểm vào thì dừng, rời ra đếm lại 3 giây. Chấm dưới banner để chọn banner.
// Mũi tên trái / phải hai bên banner (người dùng 2026-12-06: "thêm các hướng mũi tên để nhấn chuyển banner nhanh"), phím ← / → khi tiêu điểm ở băng chuyền.
// Lùi từ banner đầu: nhảy (không hiệu ứng) sang bản sao banner đầu ở cuối hàng rồi trượt lùi về banner cuối, nên vẫn trượt đúng chiều.
export const HOME_BANNER_MS = 3000;
const SLIDE_MS = 500;

export type HomeBanner = { key: string; node: ReactNode };

// below: khối nằm sát dưới băng chuyền, cùng chiều ngang (banner Ý nghĩa các mùa thẻ, 2026-12-06).
export default function HomeEventBanners({ banners, reduced, below }: { banners: HomeBanner[]; reduced?: boolean; below?: ReactNode }) {
  const n = banners.length;
  const [at, setAt] = useState(0);        // 0 … n (n = bản sao banner đầu)
  const [smooth, setSmooth] = useState(true);
  const [hold, setHold] = useState(false);
  useEffect(() => { setSmooth(false); setAt(0); }, [n]);
  useEffect(() => {
    if (n < 2 || hold) return;
    const t = window.setTimeout(() => { setSmooth(true); setAt(v => Math.min(v, n - 1) + 1); }, HOME_BANNER_MS);
    return () => window.clearTimeout(t);
  }, [at, hold, n]);
  // Tới bản sao banner đầu: chờ trượt xong rồi nhảy về banner đầu thật, không hiệu ứng.
  useEffect(() => {
    if (at < n || n < 2) return;
    const t = window.setTimeout(() => { setSmooth(false); setAt(0); }, reduced ? 0 : SLIDE_MS + 50);
    return () => window.clearTimeout(t);
  }, [at, n, reduced]);
  const next = () => { setSmooth(true); setAt(v => Math.min(v, n - 1) + 1); };
  const prev = () => {
    if (at > 0) { setSmooth(true); setAt(at - 1); return; }
    setSmooth(false); setAt(n);
    requestAnimationFrame(() => requestAnimationFrame(() => { setSmooth(true); setAt(n - 1); }));
  };
  if (!n && !below) return null;
  const shown = n ? at % n : 0;
  const slides = n > 1 ? [...banners, banners[0]] : banners;
  return <div className="hb-stack">{n > 0 && <div className={`hb-wrap${hold ? ' is-hold' : ''}`} role="region" aria-roledescription="băng chuyền" aria-label="Sự kiện nổi bật"
    onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
    onFocus={() => setHold(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHold(false); }}
    onKeyDown={e => { if (n < 2) return; if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); } else if (e.key === 'ArrowRight') { e.preventDefault(); next(); } }}>
    <div className="hb-track" style={{ transform: `translateX(${-at * 100}%)`, transition: smooth && !reduced ? `transform ${SLIDE_MS}ms cubic-bezier(.4,0,.2,1)` : 'none' }}>
      {slides.map((b, k) => <div key={k < n ? b.key : `${b.key}-copy`} className="hb-slide" aria-hidden={k % n !== shown || k >= n ? true : undefined}
        inert={k % n !== shown || k >= n ? true : undefined}>{b.node}</div>)}
    </div>
    {n > 1 && <>
      <button type="button" className="hb-arrow is-prev" aria-label="Banner trước" onClick={prev}><ChevronLeft aria-hidden="true"/></button>
      <button type="button" className="hb-arrow is-next" aria-label="Banner sau" onClick={next}><ChevronRight aria-hidden="true"/></button>
    </>}
    {n > 1 && <div className="hb-dots">{banners.map((b, k) => <button key={b.key} type="button" className={k === shown ? 'is-on' : undefined}
      aria-label={`Xem banner ${k + 1}`} aria-current={k === shown ? true : undefined} onClick={() => { setSmooth(true); setAt(k); }}/>)}</div>}
  </div>}{below}</div>;
}

/** Banner "Ý nghĩa các mùa thẻ" sát dưới băng chuyền (người dùng 2026-12-06, nội dung đưa vào sau ở SeasonGuide.tsx): 2 huy hiệu mùa xếp chồng + tiêu đề vàng (cả banner bấm được, mũi tên nằm ở dòng phụ để tiêu đề đủ chỗ). */
export function SeasonGuideBanner({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className="hb-season" onClick={onOpen} aria-haspopup="dialog" aria-label="Ý nghĩa các mùa thẻ · bấm để xem">
    <span className="hb-season-badges" aria-hidden="true">{['ty26', 'naruto'].map(t => <img key={t} src={asset(`/assets/seasons/${t}.webp`)} alt="" draggable={false}/>)}</span>
    <span className="hb-season-text"><b>Ý NGHĨA CÁC MÙA THẺ</b><small>Tìm hiểu từng mùa thẻ <i aria-hidden="true">›</i></small></span>
    <span className="hb-season-shine" aria-hidden="true"/>
  </button>;
}

/** Banner Đường chuyền siêu sao: nền sân sự kiện tối dần sang trái, logo lớn bên trái, cầu thủ áo tím tung chân sút bên phải (quầng sáng + bóng),
 *  nút VÀO NGAY + dòng mô tả; viền dưới tím → xanh như màu sự kiện. Bấm vào thẳng sự kiện. (2026-12-06, làm lại sau khi người dùng chê "chưa đẹp lắm".) */
// Banner sự kiện G.O.A.T (2026-12-09): nền sự kiện (Ronaldo trái, Messi phải), chữ G.O.A.T vàng kim giữa, nút VÀO NGAY. Cùng khổ 268 × 150 với banner Đường chuyền siêu sao.
export function GoatHomeBanner({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className="hb-goat" onClick={onOpen} aria-label="Sự kiện G.O.A.T · bấm để vào sự kiện">
    <img className="hb-goat-bg" src={asset('/assets/goat/bg-1.webp')} alt="" draggable={false}/>
    <span className="hb-goat-title">G.O.A.T</span>
    <span className="hb-goat-sub">Greatest Of All Time</span>
    <span className="hb-goat-foot"><span className="hb-goat-cta">VÀO NGAY</span></span>
    <span className="hb-dcss-shine" aria-hidden="true"/>
  </button>;
}

// Banner "Tạo thẻ cầu thủ của bạn" (2026-12-10): tự vẽ CSS — chữ trái, thẻ khiên vàng có dấu ? + OVR 136 bên phải, nút VÀO NGAY.
export function MyCardHomeBanner({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className="hb-mycard" onClick={onOpen} aria-label="Sự kiện Tạo thẻ cầu thủ của bạn · bấm để xem">
    <span className="hb-mycard-rays" aria-hidden="true"/>
    <span className="hb-mycard-text"><small>Sự kiện đặc biệt</small><b>TẠO THẺ<br/>CẦU THỦ</b><em>CỦA BẠN</em></span>
    <span className="hb-mycard-card" aria-hidden="true"><b>136</b><i>?</i><small>YOUR NAME</small></span>
    <span className="hb-mycard-foot"><span className="hb-goat-cta">VÀO NGAY</span></span>
    <span className="hb-dcss-shine" aria-hidden="true"/>
  </button>;
}

export function DcssHomeBanner({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className="hb-dcss" onClick={onOpen} aria-label="Sự kiện Đường chuyền siêu sao · bấm để vào sự kiện">
    <img className="hb-dcss-bg" src={asset('/assets/dcss/home-banner-bg.webp')} alt="" draggable={false}/>
    <span className="hb-dcss-glow" aria-hidden="true"/>
    <img className="hb-dcss-man" src={asset('/assets/dcss/man-p0.webp')} alt="" draggable={false}/>
    <span className="hb-dcss-ball" aria-hidden="true"/>
    <img className="hb-dcss-logo" src={asset('/assets/dcss/logo.webp')} alt="" draggable={false}/>
    <span className="hb-dcss-foot"><span className="hb-dcss-cta">VÀO NGAY</span><small>Săn quà mốc cực chất</small></span>
    <span className="hb-dcss-shine" aria-hidden="true"/>
  </button>;
}
