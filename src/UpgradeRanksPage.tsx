import { useCallback, useEffect, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { Crown, Gem, Hammer, RefreshCw } from 'lucide-react';
import { ovrStyle } from './ovr-color';
import { getPlayer, players } from './game';
import { seasonShort } from './badges';
import type { CustomLeaderboard, Leaderboard, LeaderboardOvr } from './wallet-state';
import './ranks.css';
import { nameEffectClass } from './name-effects';
import { ImperialCrown } from './imperial';
import { RANK_TOP, RANK_VISIBLE } from './rank-round';
import { clubLogoUrl } from './club-logo';
import { faceOf } from './portraits';
import LineupViewer from './LineupViewer';
import type { LineupBoardId, PublicLineupView } from './public-lineup';

// BXH ĐẬP THẺ (người dùng 2026-12-13: "Đưa bxh đập thẻ ra ngoài, thành BXH ĐẬP THẺ, tạo bxh đập thẻ đặc biệt ovr cao nhất và thêm vào BXH ĐẬP THẺ"):
//   · Đập thẻ OVR cao nhất — bảng cũ của trang BXH (fco_leaderboard().ovr, 202611080001_fco_ranks.sql), thẻ đặc biệt không tính.
//   · Thẻ đặc biệt OVR cao nhất — chỉ thẻ riêng sự kiện Tạo thẻ (fco_custom_leaderboard, 202612130011_fco_special_upgrade_board.sql).
// Cả hai do máy chủ ghi khi đập thành công (fco_inv_upgrade); trang này chỉ đọc. Bấm HLV xem đội hình (fco_view_lineup 'ovr' / 'special').
type Props = { load: () => Promise<Leaderboard>; loadSpecial: () => Promise<CustomLeaderboard>; online: boolean; levelBadge: (level: number) => string; viewLineup?: (board: LineupBoardId, rank: number) => Promise<PublicLineupView | null> };

const PLACE = ['gold', 'silver', 'bronze'];
const known = new Set(players.map(p => p.id));

export default function UpgradeRanksPage({ load, loadSpecial, online, levelBadge, viewLineup }: Props) {
  const [data, setData] = useState<Leaderboard | null>(null);
  const [special, setSpecial] = useState<CustomLeaderboard | null>(null);
  const [error, setError] = useState('');
  const [specialError, setSpecialError] = useState('');
  const [loading, setLoading] = useState(false);
  const [viewing, setViewing] = useState<{ board: LineupBoardId; rank: number; name: string } | null>(null);
  const refresh = useCallback(() => {
    if (!online) return;
    setLoading(true); setError(''); setSpecialError('');
    // Bảng thẻ đặc biệt lỗi riêng (máy chủ chưa chạy migration) không làm hỏng bảng đập thẻ thường.
    Promise.all([
      load().then(setData).catch(e => setError((e as Error).message)),
      loadSpecial().then(setSpecial).catch(e => setSpecialError((e as Error).message)),
    ]).finally(() => setLoading(false));
  }, [load, loadSpecial, online]);
  useEffect(() => { refresh(); }, [refresh]);

  // Dòng HLV bấm được (chuột / Enter / Space) để mở đội hình.
  const open = (board: LineupBoardId, rank: number, name: string) => viewLineup ? {
    role: 'button', tabIndex: 0, title: `Xem đội hình của ${name}`,
    onClick: () => setViewing({ board, rank, name }),
    onKeyDown: (e: ReactKeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setViewing({ board, rank, name }); } },
  } : {};
  const link = viewLineup ? ' is-link' : '';
  // Top 30 (202612180002_fco_ranks_top30.sql): luôn ít nhất 10 dòng (đầy khung) để hai bảng cao bằng nhau; hơn 10 người thì cuộn trong khung, ẩn thanh cuộn.
  const ten = (filled: ReactNode[], ready: boolean) => [...filled, ...Array.from({ length: Math.max(0, RANK_VISIBLE - filled.length) }, (_, k) =>
    <li key={`empty-${k}`} className="rk-row is-empty"><span className="rk-rank">{filled.length + k + 1}</span><span className="rk-none">{loading && !ready ? 'Đang tải…' : 'Chưa có'}</span></li>)];
  // Dòng kỷ lục: HLV · miniface + mùa + tên cầu thủ + cấp · OVR (như bảng đập thẻ cũ ở trang BXH).
  const rows = (list: LeaderboardOvr[], board: LineupBoardId) => list.slice(0, RANK_TOP).map((r, i) => {
    const p = r.playerId && known.has(r.playerId) ? getPlayer({ playerId: r.playerId }) : undefined;
    return <li key={i} className={`rk-row ${PLACE[i] ?? ''} ${r.mine ? 'is-mine' : ''}${link}`} {...open(board, i + 1, r.name)}>
      <span className="rk-rank">{i + 1}</span>
      <span className="rk-coach">{clubLogoUrl(r.club) && <img className="rk-club" src={clubLogoUrl(r.club)!} alt=""/>}<span className={nameEffectClass(r.effect).trim() || undefined}>{r.name}</span><ImperialCrown name={r.name}/>{r.mine && <em>Bạn</em>}</span>
      <span className="rk-card">
        {/* Miniface (2026-12-10): chân dung không nền (miniface người xem chọn → chân dung tự gán → cắt mặt ảnh thẻ). */}
        {p?.cardFace && (f => <span className={`squad-face rk-face${f.portrait ? ' is-portrait' : ''}`}><img src={f.src} alt="" loading="lazy"/></span>)(faceOf(p))}
        <span className="rk-player">{p && <b className={`squad-season season-tag-${p.tier}`}>{seasonShort(p.tier)}</b>}{p?.name ?? '—'}</span>
        {r.level ? <img className="rk-level" src={levelBadge(r.level)} alt={`+${r.level}`}/> : null}
      </span>
      <strong className="rk-value" style={ovrStyle(r.ovr)}>{r.ovr}<small>OVR</small></strong>
    </li>;
  });
  const me = data?.me, specialMe = special?.me;

  return <section className="workspace ranks-page upgrade-ranks-page" aria-label="BXH đập thẻ">
    <header className="rk-head">
      <h1><Hammer aria-hidden="true"/>BXH Đập thẻ</h1>
      <button type="button" className="rk-refresh" onClick={refresh} disabled={loading || !online}><RefreshCw aria-hidden="true" className={loading ? 'is-spin' : ''}/>Làm mới</button>
    </header>
    {!online ? <p className="rk-note">Hãy đăng nhập để xem bảng xếp hạng.</p> : error ? <p className="rk-note is-error" role="alert">{error}</p> : null}
    <div className="rk-boards rk-boards-upgrade">
      <article className="rk-board" aria-label="Top 30 đập thẻ OVR cao nhất">
        <h2><Crown aria-hidden="true"/>Đập thẻ OVR cao nhất</h2>
        <p className="rk-sub">Kỷ lục OVR khi đập thẻ thành công · không tính thẻ đặc biệt{viewLineup ? ' · bấm HLV để xem đội hình' : ''}</p>
        <ol className="rk-list">{ten(rows(data?.ovr ?? [], 'ovr'), !!data)}</ol>
        <p className="rk-me">{me?.ovr ? <>Hạng của bạn: <b>#{me.ovrRank}</b> · {me.ovr} OVR</> : 'Bạn chưa có kỷ lục — đập thẻ thành công để lên bảng.'}</p>
      </article>
      <article className="rk-board rk-board-special" aria-label="Top 30 thẻ đặc biệt OVR cao nhất">
        <h2><Gem aria-hidden="true"/>Thẻ đặc biệt OVR cao nhất</h2>
        <p className="rk-sub">Kỷ lục OVR khi đập thành công thẻ đặc biệt (thẻ riêng sự kiện Tạo thẻ){viewLineup ? ' · bấm HLV để xem đội hình' : ''}</p>
        {specialError ? <p className="rk-note is-error" role="alert">Chưa tải được bảng thẻ đặc biệt ({specialError}).</p>
          : <ol className="rk-list">{ten(rows(special?.top ?? [], 'special'), !!special)}</ol>}
        <p className="rk-me">{specialMe ? <>Hạng của bạn: <b>#{specialMe.rank}</b> · {specialMe.ovr} OVR</> : 'Bạn chưa có kỷ lục — đập thành công thẻ đặc biệt để lên bảng.'}</p>
      </article>
    </div>
    {viewing && viewLineup && <LineupViewer {...viewing} load={viewLineup} levelBadge={levelBadge} onClose={() => setViewing(null)}/>}
  </section>;
}