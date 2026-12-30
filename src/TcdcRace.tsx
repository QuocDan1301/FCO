import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { asset } from './asset';
import { clubLogoUrl } from './club-logo';
import { findPack } from './event';
import { ImperialCrown } from './imperial';
import { marketNow } from './market';
import { nameEffectClass } from './name-effects';
import PackImage from './PackImage';
import type { TcdcRace as Race, TcssRaceRound, TcssServerReward } from './wallet-state';

// Đua top Thăng cấp đỉnh cao (người dùng 2026-12-24: "Thêm bxh đua top sự kiện giống với sự kiện trước, … khung và giao diện lấy từ khung sự kiện thăng cấp"; quà ở duatop.xlsx).
// Luật như Đua top Tuyển chọn siêu sao: 2 đợt, xếp theo điểm kiếm trong đợt; máy chủ (202612240027_fco_tcdc_race.sql) tự chốt và gửi quà vào Quà từ Admin.
// Top 15 từ Đợt 2 (202612300017_fco_tcdc_race_top15.sql, 2026-12-30); Đợt 1 đã chốt với Top 10 nên vẫn hiện 10 hạng. Số hạng lấy theo bảng quà của máy chủ.
// Giao diện: khung kẹo + bảng tên của Shop quà tích lũy (race-frame.webp = khung Shop kéo cao, scripts/make-tcdc-race-art.py). Toạ độ px ảnh thiết kế như TcdcAccum.
export const TCDC_RACE_TOP = 4950;   // mép trên khung
export const TCDC_RACE_GAP = 1385;   // phần phía dưới dời xuống (px thiết kế) = 1.396 px nền ở TcdcPage
const SIZE = 10;   // ít nhất; nhiều hơn thì hàng thấp lại (.is-long) để cả bảng vẫn vừa khung
const U = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/ui/${file}.webp`;
const s = (n: number) => `calc(var(--s) * ${n})`;
const at = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: s(x), top: s(y), width: s(w), height: s(h) });
const fmt = (n: number) => n.toLocaleString('vi-VN'), pad = (n: number) => String(n).padStart(2, '0');
const vnDate = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' }).format(ms);
const vnHour = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: 'numeric', hourCycle: 'h23' }).format(ms);
export const raceLive = (rounds: TcssRaceRound[], now: number) =>
  (rounds.find(r => !r.ended && now >= r.startsAt && now < r.endsAt) ?? rounds.find(r => !r.ended && now < r.startsAt) ?? rounds[rounds.length - 1])?.round ?? 1;

function Prize({ r }: { r: TcssServerReward }) {
  if ('bp' in r) return <span className="tcdc-race-pz" title={`${fmt(r.bp)} BP`}><img src={asset('/assets/event/bp-card.webp')} alt="" loading="lazy" draggable={false}/><b>{fmt(r.bp / 1e9)} tỷ BP</b></span>;
  if ('fc' in r) return <span className="tcdc-race-pz"><img src={asset('/assets/bilac/fc-card.webp')} alt="" loading="lazy" draggable={false}/><b>{fmt(r.fc)} FC</b></span>;
  if (!('pack' in r)) return null;
  const pack = findPack(r.pack), name = pack?.name ?? r.pack;
  return <span className="tcdc-race-pz" title={pack?.description ?? name}>{pack ? <PackImage pack={pack}/> : <i/>}<b>{name}{r.count > 1 && ` x${r.count}`}</b></span>;
}

export default function TcdcRace({ race, top }: { race: Race; top: number }) {
  const [now, setNow] = useState(() => marketNow());
  useEffect(() => { const id = setInterval(() => setNow(marketNow()), 1000); return () => clearInterval(id); }, []);
  const live = raceLive(race.rounds, now), [picked, setPicked] = useState<number | null>(null);
  const cur = race.rounds.find(r => r.round === (picked ?? live)) ?? race.rounds[0];
  if (!cur) return null;
  const before = now < cur.startsAt, running = !before && now < cur.endsAt && !cur.ended;
  const size = Math.max(SIZE, cur.ended ? cur.top.length : cur.rewards.length);
  const left = Math.max(0, (before ? cur.startsAt : cur.endsAt) - now), days = Math.floor(left / 86400000);
  const clock = `${pad(Math.floor(left / 3600000) % 24)}:${pad(Math.floor(left / 60000) % 60)}:${pad(Math.floor(left / 1000) % 60)}`;
  return <section className="tcdc-race" style={{ ...at(146, top, 1613, 1312), backgroundImage: `url(${U('race-frame')})` }} aria-label="Đua top Thăng cấp đỉnh cao">
    <h2 className="tcdc-shop-title" style={{ ...at(558, 72, 497, 107), backgroundImage: `url(${U('title-plate')})` }}><span data-t="ĐUA TOP SỰ KIỆN">ĐUA TOP SỰ KIỆN</span></h2>
    <div className="tcdc-race-tabs" style={at(92, 194, 700, 62)} role="tablist" aria-label="Đợt đua top">
      {race.rounds.map(r => <button key={r.round} type="button" role="tab" aria-selected={r === cur} className={r === cur ? 'on' : ''} onClick={() => setPicked(r.round)}>
        <b>ĐỢT {r.round}</b><small>{vnDate(r.startsAt)} - {vnDate(r.endsAt)}</small>
      </button>)}
    </div>
    <p className={`tcdc-race-clock${running || before ? '' : ' is-ended'}`} style={at(821, 194, 700, 62)} role="timer" aria-live="off">
      {running || before ? <><span>{before ? 'BẮT ĐẦU SAU' : `KẾT THÚC ${vnHour(cur.endsAt)}H ${vnDate(cur.endsAt)} · CÒN`}</span><b>{days > 0 && `${days} ngày `}{clock}</b></>
        : <span>{cur.ended ? `ĐỢT ${cur.round} ĐÃ KẾT THÚC · QUÀ Ở MỤC QUÀ TỪ ADMIN` : `ĐỢT ${cur.round} ĐÃ KẾT THÚC · ĐANG CHỐT BẢNG`}</span>}
    </p>
    <div className={`tcdc-race-table${size > SIZE ? ' is-long' : ''}`} role="table" style={at(92, 270, 1429, 890)}>
      <div className="tcdc-race-row is-head" role="row">{['HẠNG', 'HLV', 'ĐIỂM', 'PHẦN QUÀ'].map(t => <span key={t} role="columnheader">{t}</span>)}</div>
      {Array.from({ length: size }, (_, i) => { const rank = i + 1, row = cur.top.find(r => r.rank === rank), gift = cur.rewards.find(r => r.rank === rank), logo = row && clubLogoUrl(row.club);
        return <div key={rank} role="row" className={`tcdc-race-row${rank < 4 ? ` is-${rank}` : ''}${row?.mine ? ' is-mine' : ''}`}>
          <span role="cell" className="tcdc-race-rank"><b>{rank}</b></span>
          <span role="cell" className="tcdc-race-name">{row ? <>{logo && <img src={logo} alt=""/>}<span className={nameEffectClass(row.effect).trim() || undefined}>{row.name}</span><ImperialCrown name={row.name}/>{row.mine && <em>BẠN</em>}</> : <i>Chưa có</i>}</span>
          <span role="cell" className="tcdc-race-pts">{row ? fmt(row.points) : '—'}</span>
          <span role="cell" className="tcdc-race-gifts">{gift?.rewards.length ? gift.rewards.map((r, k) => <Prize key={k} r={r}/>) : <i>{gift?.note || 'Đang cập nhật'}</i>}</span>
        </div>; })}
    </div>
    <p className="tcdc-race-me" style={at(306, 1176, 1000, 54)}><span>ĐIỂM CỦA BẠN TRONG ĐỢT {cur.round}: <b>{fmt(cur.me.points)}</b></span><span>HẠNG: <b>{cur.me.rank ? fmt(cur.me.rank) : 'CHƯA CÓ'}</b></span></p>
  </section>;
}
