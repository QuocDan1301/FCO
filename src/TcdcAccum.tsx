import type { CSSProperties } from 'react';
import { TCDC_MILESTONES, TCDC_ROUND, TCDC_SHOP } from './tcdc-prizes';
import { tcdcPicks, tcdcShopLack, tcdcShopPicks } from './TcdcDialogs';
import { tcdcMsDone } from './tcdc-ms';
import type { TcdcState } from './wallet-state';

// Mục QUÀ TÍCH LŨY + SHOP QUÀ TÍCH LŨY ĐẶC BIỆT của Thăng cấp đỉnh cao — dựng theo 5 ảnh thiết kế người dùng gửi 2026-12-24.
// Toạ độ: px ảnh thiết kế 1905, gốc y = mép dưới thanh trên (đã trừ 70). Bản thiết kế có khoảng trống giữa mốc 1.200 và Shop, người dùng yêu cầu kéo sát (Shop trở xuống dời lên 760 px); cả hai mục dời lên thêm 930 px cho sát đầu trang. Bấm mốc / quà Shop → mở hộp chọn quà (TcdcDialogs); mốc 1–75 điểm máy chủ tự trao.
const U = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/ui/${file}.webp`;
const Q = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/qua/${file}.webp`;
const s = (n: number) => `calc(var(--s) * ${n})`;
const at = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: s(x), top: s(y), width: s(w), height: s(h) });
const bg = (file: string): CSSProperties => ({ backgroundImage: `url(${U(file)})` });
const fmt = (n: number) => n.toLocaleString('vi-VN');
const CX = 952.5;

type Props = { st: TcdcState; onMilestone: (points: number) => void; onShop: (item: number) => void };

export default function TcdcAccum({ st, onMilestone, onShop }: Props) {
  const rounds = Math.floor(st.points / TCDC_ROUND), left = TCDC_ROUND - st.points % TCDC_ROUND;
  const shopPicks = tcdcShopPicks(st), picks = (points: number) => tcdcPicks(st, points);
  const singles = TCDC_MILESTONES.filter(m => m.options.length === 1), multi = TCDC_MILESTONES.filter(m => m.options.length > 1);
  const last = multi.length - 1;

  return <>
    <img data-rise="pop" src={U('title-accum')} alt="Quà tích lũy" loading="lazy" style={at(648.5, 1157, 608, 104)}/>
    <p className="tcdc-sub" style={at(CX - 700, 1267, 1400, 36)}>Chỉ cần tích lũy số lần chơi đến mốc nhất định bạn sẽ nhận được các phần quà vô cùng hấp dẫn</p>
    <div data-rise="" className="tcdc-points" style={{ ...at(CX - 582, 1325, 1164, 68), ...bg('points-bar') }}>
      <b>TỔNG ĐIỂM HIỆN TẠI: {fmt(st.points)}</b>
      <span>Số vòng đã hoàn thành: <strong>{fmt(rounds)}</strong><br/>Số điểm cần để hoàn thành vòng tiếp theo: <strong>{fmt(left)}</strong></span>
    </div>
    <img src={U('wrap')} alt="" loading="lazy" style={at(28.5, 1418, 1848, 3470)}/>

    {/* Hàng mốc 1 – 75 điểm */}
    <img src={U('top-row-bg')} alt="" loading="lazy" style={at(CX - 679, 1625, 1358, 252)}/>
    {singles.map((m, i) => { const x = CX - 90 + (i - 2) * 245, done = tcdcMsDone(st, m.points), g = m.options[0];
      return <div key={m.points} data-rise="" className={`tcdc-ms${done ? ' is-done' : ''}`} style={{ ...at(x, 1651, 179, 201), '--d': i } as CSSProperties}>
        <button type="button" className="tcdc-ms-gift" title={g.name} onClick={() => onMilestone(m.points)}><img src={Q(g.img)} alt={g.name} loading="lazy"/>{done && <span className="tcdc-got"><img src={U('icon-received')} alt="Đã nhận"/></span>}</button>
        <button type="button" className={`tcdc-ms-pill${picks(m.points) > 0 ? ' is-ready' : ''}`} style={bg('pill-single')} onClick={() => onMilestone(m.points)}><b>{fmt(m.points)} ĐIỂM</b>{m.points === 1 && <small>NHẬN 1 LẦN DUY NHẤT<br/>VỚI LƯỢT QUAY TRẢ PHÍ</small>}</button>
      </div>; })}

    {/* Mốc 100 – 1.200 điểm: chọn 1 trong 3, mỗi hàng 3 mốc, mốc cuối nằm giữa */}
    {multi.map((m, i) => { const col = i === last && last % 3 === 0 ? 1 : i % 3, row = Math.floor(i / 3), cx = CX + (col - 1) * 436, y = 1995 + row * 235;
      return <div key={m.points} data-rise="" className={`tcdc-group${picks(m.points) > 0 ? ' is-ready' : ''}`} style={{ ...at(cx - 197, y, 394, 191), '--d': col } as CSSProperties}>
        {m.options.map((g, k) => <button key={g.img} type="button" className="tcdc-group-gift" style={{ left: s(k * 134.5), '--i': k } as CSSProperties} title={g.name} onClick={() => onMilestone(m.points)}><img src={Q(g.img)} alt={g.name} loading="lazy"/></button>)}
        <button type="button" className={`tcdc-group-pill${picks(m.points) > 0 ? ' is-ready' : ''}`} style={bg('pill-multi')} onClick={() => onMilestone(m.points)}><b>{fmt(m.points)} ĐIỂM (CHỌN 1 TRONG 3)</b><small>SỐ LẦN CÓ THỂ CHỌN QUÀ: {picks(m.points)}</small></button>
      </div>; })}

    {/* Shop quà tích lũy đặc biệt */}
    <img src={U('shop-frame')} alt="" loading="lazy" style={at(CX - 806.5, 3644, 1613, 1112)}/>
    <h2 data-rise="pop" className="tcdc-shop-title" style={{ ...at(CX - 298.5, 3733, 597, 128), ...bg('title-plate') }}><span data-t="SHOP QUÀ TÍCH LŨY ĐẶC BIỆT">SHOP QUÀ TÍCH LŨY ĐẶC BIỆT</span></h2>
    <span className="tcdc-shop-info" style={at(CX - 362, 3879, 347, 71)}>SỐ LẦN CÓ THỂ CHỌN QUÀ: {fmt(shopPicks)}</span>
    <span className="tcdc-shop-info" style={at(CX + 15, 3879, 347, 71)}>TỔNG ĐIỂM HIỆN TẠI: {fmt(st.points)} ĐIỂM</span>
    {TCDC_SHOP.map((g, i) => { const need = g.rounds * TCDC_ROUND, used = st.shop[i] ?? 0, lack = tcdcShopLack(st, i), locked = g.rounds > 1 && st.points < need;
      const ready = lack === 0 && shopPicks > 0;
      return <div key={g.img} data-rise="" className={`tcdc-shop-card${ready ? ' is-ready' : ''}`} style={{ ...at(247.5 + (i % 4) * 366, 3989 + Math.floor(i / 4) * 172, 325, 130), '--d': i % 4, '--i': i } as CSSProperties}>
        <button type="button" className="tcdc-shop-gift" title={g.name} onClick={() => onShop(i)}><img src={Q(g.img)} alt={g.name} loading="lazy"/>{locked && <img className="tcdc-shop-lock" src={U('lock')} alt="Chưa mở"/>}</button>
        <p>{g.rounds > 1 ? <>Quà đặc biệt có thể chọn<br/>sau mỗi {fmt(need)} điểm</> : <>Quà có thể chọn sau mỗi<br/>{fmt(need)} điểm</>}</p>
        <div className="tcdc-shop-foot" style={bg('title-plate')}>
          <span>ĐÃ ĐỔI<b>{used}</b></span>
          <button type="button" className={ready ? 'is-ready' : undefined} onClick={() => onShop(i)}>{ready ? <b>CHỌN QUÀ</b> : lack === 0 ? <><small>ĐÃ HẾT</small><b>LƯỢT CHỌN</b></> : <><small>CẦN THÊM</small><b>{fmt(lack)} ĐIỂM</b></>}</button>
        </div>
      </div>; })}
  </>;
}
