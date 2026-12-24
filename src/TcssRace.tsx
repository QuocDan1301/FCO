import { useEffect, useState } from 'react';
import { Bundle } from './TcssAccum';
import { marketNow } from './market';
import { nameEffectClass } from './name-effects';
import { ImperialCrown } from './imperial';
import { clubLogoUrl } from './club-logo';
import type { TcssReward } from './tcss-prizes';
import type { TcssRace as Race, TcssRaceRound, TcssServerReward } from './wallet-state';

// Đua top Tuyển chọn siêu sao (người dùng 2026-12-19: "Thêm bxh đua top giống sự kiện bi lắc cho sự kiện tcss", quà ở bxhtcss.xlsx).
// Như BilacRaceBoard (src/BilacPage.tsx): 2 đợt, mỗi đợt Top 10 theo điểm kiếm trong đợt, nút Đợt 1 / Đợt 2 (mặc định đợt đang diễn ra),
// đồng hồ theo giờ máy chủ. Máy chủ (202612190005_fco_tcss_race.sql) tự chốt từng đợt và gửi quà vào Quà từ Admin.
const RACE_SIZE = 10;
const fmt = (n: number) => n.toLocaleString('vi-VN');
const vnDate = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' }).format(ms);
const vnHour = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: 'numeric', hourCycle: 'h23' }).format(ms);
const currentRound = (rounds: TcssRaceRound[], now: number) =>
  (rounds.find(r => !r.ended && now >= r.startsAt && now < r.endsAt) ?? rounds.find(r => !r.ended && now < r.startsAt) ?? rounds[rounds.length - 1])?.round ?? 1;
// Quà máy chủ ({pack,count}) → quà vẽ của trang (mỗi gói 1 ô).
const toPrizes = (list: TcssServerReward[]): TcssReward[] => list.flatMap((r): TcssReward[] =>
  'pack' in r ? Array.from({ length: Math.max(1, r.count) }, () => ({ pack: r.pack })) : 'bp' in r ? [{ bp: r.bp }] : 'fc' in r ? [{ fc: r.fc }] : [{ item: r.item }]);

export default function TcssRace({ race }: { race: Race }) {
  const [now, setNow] = useState(() => marketNow());
  useEffect(() => { const id = setInterval(() => setNow(marketNow()), 1000); return () => clearInterval(id); }, []);
  const live = currentRound(race.rounds, now);
  const [picked, setPicked] = useState<number | null>(null);
  const cur = race.rounds.find(r => r.round === (picked ?? live)) ?? race.rounds[0];
  if (!cur) return null;
  const before = now < cur.startsAt, running = !before && now < cur.endsAt && !cur.ended;
  const left = Math.max(0, (before ? cur.startsAt : cur.endsAt) - now);
  const days = Math.floor(left / 86400000), pad = (n: number) => String(n).padStart(2, '0');
  const clock = `${pad(Math.floor(left / 3600000) % 24)}:${pad(Math.floor(left / 60000) % 60)}:${pad(Math.floor(left / 1000) % 60)}`;
  const span = (r: TcssRaceRound) => `${vnDate(r.startsAt)} – ${vnDate(r.endsAt)}`;
  const rows = Array.from({ length: RACE_SIZE }, (_, i) => i + 1).map(rank => {
    const gift = cur.rewards.find(r => r.rank === rank);
    return { rank, row: cur.top.find(r => r.rank === rank) ?? null, rewards: toPrizes(gift?.rewards ?? []), note: gift?.note ?? '' };
  });
  return <section className="tcss-race" aria-label="Đua top Tuyển chọn siêu sao">
    <h2 className="tcss-race-title">Đua top</h2>
    {race.rounds.length > 1 && <div className="tcss-race-tabs" role="tablist" aria-label="Đợt đua top">
      {race.rounds.map(r => <button key={r.round} type="button" role="tab" aria-selected={r.round === cur.round} className={r.round === cur.round ? 'on' : ''} onClick={() => setPicked(r.round)}>
        <b>Đợt {r.round}</b><small>{span(r)}</small>{r.round === live && !r.ended && now >= r.startsAt && now < r.endsAt && <em>Đang diễn ra</em>}
      </button>)}
    </div>}
    <div className={`tcss-race-clock${running || before ? '' : ' ended'}`} role="timer" aria-live="off">
      {running || before ? <><small>{before ? 'Bắt đầu sau' : 'Kết thúc sau'}</small><b>{days}</b><em>ngày</em><b>{clock}</b></>
        : <small>{cur.ended ? `Đợt ${cur.round} đã kết thúc · quà đã gửi vào Quà từ Admin` : `Đợt ${cur.round} đã kết thúc · đang chốt bảng`}</small>}
    </div>
    <p className="tcss-race-sub">Đợt {cur.round}: từ 0h {vnDate(cur.startsAt)} đến {vnHour(cur.endsAt)}h {vnDate(cur.endsAt)}. {RACE_SIZE} HLV kiếm nhiều điểm Tuyển chọn siêu sao nhất trong đợt nhận quà theo hạng; mỗi đợt xếp hạng và trao quà riêng, máy chủ tự chốt và gửi quà vào Quà từ Admin. Bằng điểm thì ai đạt số điểm đó trước xếp trên.</p>
    <div className="tcss-race-table" role="table">
      <div className="tcss-race-row head" role="row"><span role="columnheader">Hạng</span><span role="columnheader">HLV</span><span role="columnheader">Điểm</span><span role="columnheader">Phần quà</span></div>
      {rows.map(({ rank, row, rewards, note }) => <div key={rank} role="row" className={`tcss-race-row r${rank}${row?.mine ? ' mine' : ''}`}>
        <span role="cell" className="tcss-race-rank"><b>{rank}</b></span>
        <span role="cell" className="tcss-race-name">{row ? <>{clubLogoUrl(row.club) && <img src={clubLogoUrl(row.club)!} alt=""/>}<span className={nameEffectClass(row.effect).trim() || undefined}>{row.name}</span><ImperialCrown name={row.name}/>{row.mine && <em>Bạn</em>}</> : <i>Chưa có</i>}</span>
        <span role="cell" className="tcss-race-pts">{row ? fmt(row.points) : '—'}</span>
        <span role="cell" className="tcss-race-gifts">{rewards.length ? <Bundle rewards={rewards}/> : <i>{note || 'Đang cập nhật'}</i>}</span>
      </div>)}
    </div>
    <p className="tcss-race-me">Bạn: <b>{fmt(cur.me.points)} điểm</b> trong đợt {cur.round} · {cur.me.rank ? <>hạng <b>{fmt(cur.me.rank)}</b></> : before ? 'đợt chưa bắt đầu' : running ? 'chưa có hạng (chơi 1 lượt để có điểm)' : 'không có hạng'}</p>
  </section>;
}
