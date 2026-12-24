import { useCallback, useEffect, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { ReactNode } from 'react';
import { Gift, Medal, RefreshCw, Shirt, Swords, Target, Trophy, X } from 'lucide-react';
import { money } from './game';
import type { Leaderboard, RankRound } from './wallet-state';
import { marketNow } from './market';
import { RANK_TOP, RANK_VISIBLE, roundLeft } from './rank-round';
import './ranks.css';
import { nameEffectClass } from './name-effects';
import { ImperialCrown } from './imperial';
import { clubLogoUrl } from './club-logo';
import { tierById } from './ranked';
import RankedModes from './RankedModes';
import type { RankedBoard, RankedState } from './ranked';
import LineupViewer from './LineupViewer';
import type { LineupBoardId, PublicLineupView } from './public-lineup';

// Bảng xếp hạng HLV (supabase/migrations/202611080001_fco_ranks.sql): top 30 giá trị đội hình đang dùng (202612180002, trước top 10),
// Penalty và GLXH (điểm xếp hạng giả lập, fco_ranked_state). Game gửi số lên ở App.tsx (đập thành công / Giá trị ĐH đổi); trang này chỉ đọc.
// loadRanked: BXH GLXH (fco_ranked_state) — top 30 theo điểm xếp hạng.
// Mỗi bảng tối đa 30 HLV, khung chỉ cao 10 dòng, cuộn trong khung, ẩn thanh cuộn (người dùng 2026-12-18; ranks.css .rk-list).
// Bảng "Đập thẻ OVR cao nhất" đã chuyển sang trang BXH ĐẬP THẺ (src/UpgradeRanksPage.tsx, người dùng 2026-12-13).
// viewLineup: bấm một HLV để xem đội hình đang dùng của họ (fco_view_lineup).
// loadRound: vòng đua BXH GLXH + Penalty (hộp quà Top 1–5 theo round.prizes — 202612240008, đếm ngược, mỗi tuần 2 đợt T2–T4 / T5–CN — migration 202611140017, 202611240004).
type Props = { load: () => Promise<Leaderboard>; loadRanked?: (board: RankedBoard) => Promise<RankedState>; loadRound?: () => Promise<RankRound>; online: boolean; levelBadge: (level: number) => string; viewLineup?: (board: LineupBoardId, rank: number) => Promise<PublicLineupView | null> };

const PLACE = ['gold', 'silver', 'bronze'];

type RoundBoard = RankedBoard | 'penalty';
const BOARD_NAME: Record<RoundBoard, string> = { ranked: 'GLXH', weekly: 'GLXH 2.0', penalty: 'Penalty' };
const endText = (ms: number) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });

export default function RanksPage({ load, loadRanked, loadRound, online, levelBadge, viewLineup }: Props) {
  const [round, setRound] = useState<RankRound | null>(null);
  const [prizeOf, setPrizeOf] = useState<RoundBoard | null>(null);
  const [now, setNow] = useState(() => marketNow());
  useEffect(() => { if (!loadRound) return; const id = setInterval(() => setNow(marketNow()), 1000); return () => clearInterval(id); }, [loadRound]);
  const left = round ? roundLeft(round.endsAt, now) : null;
  const [viewing, setViewing] = useState<{ board: LineupBoardId; rank: number; name: string } | null>(null);
  // Dòng HLV bấm được (chuột / Enter / Space) để mở đội hình.
  const open = (board: LineupBoardId, rank: number, name: string) => viewLineup ? {
    role: 'button', tabIndex: 0, title: `Xem đội hình của ${name}`,
    onClick: () => setViewing({ board, rank, name }),
    onKeyDown: (e: ReactKeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setViewing({ board, rank, name }); } },
  } : {};
  const link = viewLineup ? ' is-link' : '';
  const [data, setData] = useState<Leaderboard | null>(null);
  const [board, setBoard] = useState<RankedBoard>('ranked');
  const [ranked, setRanked] = useState<RankedState | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(() => {
    if (!online) return;
    setLoading(true); setError('');
    // Hỏi vòng đua TRƯỚC (hết giờ thì máy chủ chốt quà + reset), rồi mới tải BXH để thấy bảng đã reset.
    const roundFirst = loadRound ? loadRound().then(setRound).catch(() => { /* chưa có migration: ẩn hộp quà */ }) : Promise.resolve();
    roundFirst.then(() => Promise.all([load().then(setData), loadRanked ? loadRanked(board).then(setRanked) : null])).catch(e => setError((e as Error).message)).finally(() => setLoading(false));
  }, [load, loadRanked, loadRound, online, board]);
  // Hết giờ khi đang mở trang: tải lại (máy chủ chốt vòng, bắt đầu vòng mới).
  const ended = !!left?.done;
  useEffect(() => { if (ended) { const id = setTimeout(refresh, 2500); return () => clearTimeout(id); } }, [ended, refresh]);
  // Hộp quà nằm cùng hàng tiêu đề bảng (người dùng 2026-11-14); đếm ngược chỉ hiện trong popup.
  const giftButton = (board: RoundBoard) => round ? <button type="button" className="rk-gift" onClick={() => setPrizeOf(board)} aria-label={`Quà Top 1–${round.prizes.length} BXH ${BOARD_NAME[board]}`} title={`Xem quà Top 1–${round.prizes.length}`}><Gift aria-hidden="true"/></button> : null;
  useEffect(() => { refresh(); }, [refresh]);

  // Luôn ít nhất 10 dòng (đầy khung) để các bảng cao bằng nhau; dòng chưa có người ghi "Chưa có". Hơn 10 người thì cuộn trong khung.
  const ten = (filled: ReactNode[]) => [...filled, ...Array.from({ length: Math.max(0, RANK_VISIBLE - filled.length) }, (_, k) =>
    <li key={`empty-${k}`} className="rk-row is-empty"><span className="rk-rank">{filled.length + k + 1}</span><span className="rk-none">{loading && !data ? 'Đang tải…' : 'Chưa có'}</span></li>)];

  const squadRows = (data?.squad ?? []).slice(0, RANK_TOP).map((r, i) => <li key={i} className={`rk-row rk-row-squad ${PLACE[i] ?? ''} ${r.mine ? 'is-mine' : ''}${link}`} {...open('squad', i + 1, r.name)}>
    <span className="rk-rank">{i + 1}</span>
    <span className="rk-coach">{clubLogoUrl(r.club) && <img className="rk-club" src={clubLogoUrl(r.club)!} alt=""/>}<span className={nameEffectClass(r.effect).trim() || undefined}>{r.name}</span><ImperialCrown name={r.name}/>{r.mine && <em>Bạn</em>}</span>
    <strong className="rk-value">{money(r.value)}<small>BP</small></strong>
  </li>);
  const penaltyRows = (data?.penalty ?? []).slice(0, RANK_TOP).map((r, i) => <li key={i} className={`rk-row rk-row-squad ${PLACE[i] ?? ''} ${r.mine ? 'is-mine' : ''}${link}`} {...open('penalty', i + 1, r.name)}>
    <span className="rk-rank">{i + 1}</span>
    <span className="rk-coach">{clubLogoUrl(r.club) && <img className="rk-club" src={clubLogoUrl(r.club)!} alt=""/>}<span className={nameEffectClass(r.effect).trim() || undefined}>{r.name}</span><ImperialCrown name={r.name}/>{r.mine && <em>Bạn</em>}</span>
    <strong className="rk-value">{r.goals}<small>chuỗi</small></strong>
  </li>);
  const rankedRows = (ranked?.top ?? []).slice(0, RANK_TOP).map((r, i) => { const tier = tierById(r.tier); return <li key={i} className={`rk-row rk-row-squad rk-row-ranked ${PLACE[i] ?? ''} ${r.mine ? 'is-mine' : ''}${link}`} {...open(board, i + 1, r.name)}>
    <span className="rk-rank">{i + 1}</span>
    <span className="rk-coach">{clubLogoUrl(r.club) && <img className="rk-club" src={clubLogoUrl(r.club)!} alt=""/>}<span className={nameEffectClass(r.effect as never).trim() || undefined}>{r.name}</span><ImperialCrown name={r.name}/>{r.mine && <em>Bạn</em>}</span>
    <strong className="rk-value"><span>{r.points.toLocaleString('vi-VN')}<small>điểm</small></span><span className="rk-tier" style={{ color: tier.color }}><Medal aria-hidden="true"/>{tier.name}</span></strong>
  </li>; });
  const me = data?.me, rankedMe = ranked?.me;

  return <section className="workspace ranks-page" aria-label="Bảng xếp hạng HLV">
    <header className="rk-head">
      <h1><Trophy aria-hidden="true"/>Bảng xếp hạng HLV</h1>
      <button type="button" className="rk-refresh" onClick={refresh} disabled={loading || !online}><RefreshCw aria-hidden="true" className={loading ? 'is-spin' : ''}/>Làm mới</button>
    </header>
    {!online ? <p className="rk-note">Hãy đăng nhập để xem bảng xếp hạng.</p> : error ? <p className="rk-note is-error" role="alert">{error}</p> : null}
    <div className="rk-boards rk-boards-even">
      <article className="rk-board" aria-label="Top 30 giá trị đội hình">
        <h2><Shirt aria-hidden="true"/>Giá trị đội hình cao nhất</h2>
        <p className="rk-sub">Tổng giá 11 cầu thủ đá chính</p>
        <ol className="rk-list">{ten(squadRows)}</ol>
        <p className="rk-me">{me?.squad ? <>Hạng của bạn: <b>#{me.squadRank}</b> · {money(me.squad)} BP</> : 'Đội hình đang dùng chưa có giá trị — xếp cầu thủ ở màn Đội hình.'}</p>
      </article>
      <article className="rk-board" aria-label="Top 30 Penalty">
        <h2><Target aria-hidden="true"/>Penalty{giftButton('penalty')}</h2>
        <p className="rk-sub">Chuỗi dài nhất (sút vào hoặc bắt được)</p>
        <ol className="rk-list">{ten(penaltyRows)}</ol>
        <p className="rk-me">{me?.penalty ? <>Hạng của bạn: <b>#{me.penaltyRank}</b> · chuỗi {me.penalty}</> : 'Bạn chưa có kỷ lục — vào Penalty ở trang chủ để chơi.'}</p>
      </article>
      {loadRanked && <article className="rk-board" aria-label={`Top 30 ${BOARD_NAME[board]}`}>
        <h2><Swords aria-hidden="true"/>GLXH<RankedModes board={board} disabled={loading} onBoard={next => { if (next !== board) { setRanked(null); setBoard(next); } }}/>{giftButton(board)}</h2>
        <p className="rk-sub">{board === 'weekly' ? `Cấm ${ranked?.weekly?.bans.length ?? 20} mùa thẻ mỗi tuần` : 'Điểm xếp hạng giả lập'}</p>
        <ol className="rk-list">{ten(rankedRows)}</ol>
        <p className="rk-me">{rankedMe?.rank ? <>Hạng của bạn: <b>#{rankedMe.rank}</b> · {rankedMe.points.toLocaleString('vi-VN')} điểm · {tierById(rankedMe.tier).name}</> : 'Bạn chưa đá trận GLXH nào — vào GLXH ở trang chủ để thi đấu.'}</p>
      </article>}
    </div>
    {prizeOf && round && <div className="rk-prize-backdrop" role="dialog" aria-modal="true" aria-label={`Quà BXH ${BOARD_NAME[prizeOf]}`} onClick={() => setPrizeOf(null)}>
      <div className="rk-prize" onClick={e => e.stopPropagation()}>
        <header><Gift aria-hidden="true"/><h2>Quà BXH {BOARD_NAME[prizeOf]}</h2>
          <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setPrizeOf(null)}><X/></button></header>
        <ol className="rk-prize-list">{round.prizes.map((fc, i) => <li key={i} className={PLACE[i]}>
          <span className="rk-rank">{i + 1}</span><b>Top {i + 1}</b><strong>{money(fc)} <small>FC</small></strong></li>)}</ol>
        <div className="rk-prize-clock"><small>{left?.done ? 'Đang chốt vòng…' : 'Kết thúc sau'}</small>{left && !left.done && <b>{left.text}</b>}<em>Hạn chót {endText(round.endsAt)}</em></div>
        <p className="rk-prize-note">Hết giờ, Top 1–{round.prizes.length} tự nhận FC vào ví, BXH {BOARD_NAME[prizeOf]} reset và bắt đầu đợt mới. Mỗi tuần 2 đợt: Thứ 2 – Thứ 4 (3 ngày) và Thứ 5 – Chủ nhật (4 ngày), hết lúc 23:59.</p>
        {round.last[prizeOf]?.length ? <div className="rk-prize-last"><h3>Đợt trước</h3>
          <ol>{round.last[prizeOf]!.map(w => <li key={w.rank} className={w.mine ? 'is-mine' : ''}><span>Top {w.rank}</span><b>{w.mine ? 'Bạn' : w.name}</b><small>{prizeOf !== 'penalty' ? `${w.score.toLocaleString('vi-VN')} điểm` : `chuỗi ${w.score}`} · +{money(w.fc)} FC</small></li>)}</ol></div> : null}
      </div>
    </div>}
    {viewing && viewLineup && <LineupViewer {...viewing} load={viewLineup} levelBadge={levelBadge} onClose={() => setViewing(null)}/>}
  </section>;
}
