import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, Copy, Crown, Play, Plus, Search, Trophy, Users } from 'lucide-react';
import { CUP_POLL_MS, CUP_RULES, PRIZE_NOTE, bracket, champion, myOut, roundName } from './pkcup';
import type { CupSize, PkCup } from './pkcup';
import { clubLogoUrl } from './club-logo';

// Giải đấu Penalty loại trực tiếp (người dùng 2026-12-07, 202612070003_fco_pk_cup.sql). Nằm trong trang Penalty đối kháng (src/PenaltyPvp.tsx):
// trận của mình bắt đầu thì trang đối kháng tự vào trận đó (onPlay), đá xong bấm "Về giải đấu" quay lại nhánh đấu.
export type CupApi = { current: () => Promise<PkCup | null>; create: (size: CupSize) => Promise<PkCup>; join: (code: string) => Promise<PkCup>;
  leave: (id: number) => Promise<PkCup>; start: (id: number) => Promise<PkCup>; state: (id: number) => Promise<PkCup> };

// initial: trạng thái có sẵn (test / xem thử), không có thì tải giải hiện tại từ máy chủ.
export default function PenaltyCup({ api, onPlay, onBack, onPrize, initial }: { api: CupApi; onPlay: (matchId: number) => void; onBack: () => void; onPrize?: () => void; initial?: PkCup | null }) {
  const [cup, setCup] = useState<PkCup | null>(initial ?? null);
  const [loaded, setLoaded] = useState(initial !== undefined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const size: CupSize = CUP_RULES.sizes[0];
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  // Trận đã tự vào (mỗi trận chỉ tự vào một lần; bấm "Về giải đấu" thì không bị kéo lại).
  const entered = useRef(new Set<number>());
  const prized = useRef(new Set<number>());
  const run = async (task: () => Promise<unknown>) => { if (busy) return; setBusy(true); setError(''); try { await task(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };

  useEffect(() => { if (initial !== undefined) return; void api.current().then(c => { setCup(c); setLoaded(true); }).catch(e => { setError((e as Error).message); setLoaded(true); }); }, []);
  const live = cup && (cup.status === 'open' || cup.status === 'playing') ? cup.id : null;
  useEffect(() => {
    if (live === null) return;
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void api.state(live).then(setCup).catch(() => {}); }, CUP_POLL_MS);
    return () => clearInterval(id);
  }, [live]);
  // Trận của mình bắt đầu: vào sân luôn.
  useEffect(() => {
    const m = cup?.myMatch;
    if (m && !entered.current.has(m)) { entered.current.add(m); onPlay(m); }
  }, [cup?.myMatch]);
  // Vô địch có quà: làm mới số FC.
  useEffect(() => {
    if (cup?.status === 'done' && cup.prize > 0 && champion(cup)?.me && !prized.current.has(cup.id)) { prized.current.add(cup.id); onPrize?.(); }
  }, [cup?.status, cup?.prize]);

  const head = <header className="pvp-head">
    <button type="button" className="pvp-back" onClick={onBack}><ArrowLeft size={16}/>Đối kháng</button>
    <h1><Trophy aria-hidden="true"/>Giải đấu Penalty</h1>
  </header>;
  const err = error ? <p className="pvp-error" role="alert">{error}</p> : null;

  if (!loaded) return <div className="cup-page">{head}<p className="pvp-note">Đang tải…</p></div>;

  // ===== Tạo / vào giải =====
  if (!cup || cup.status === 'cancelled') return <div className="cup-page">
    {head}
    {cup?.status === 'cancelled' && <p className="pvp-note">Giải trước đã huỷ.</p>}
    <div className="cup-lobby">
      <section className="cup-card">
        <h2><Plus size={18}/>Tạo giải</h2>
        <p className="cup-size-note"><b>{size} đội</b> · Tứ kết → Bán kết → Chung kết</p>
        <button type="button" className="primary-button" disabled={busy} onClick={() => void run(async () => setCup(await api.create(size)))}><Trophy size={16}/>Tạo giải {size} đội</button>
      </section>
      <form className="pvp-join" onSubmit={e => { e.preventDefault(); if (code.trim()) void run(async () => setCup(await api.join(code.trim()))); }}>
        <label><span>Nhập mã giải</span><input value={code} maxLength={6} placeholder="VD: K7M2QX" autoCapitalize="characters" spellCheck={false} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}/></label>
        <button type="submit" className="primary-button" disabled={busy || code.trim().length < 6}><Search size={16}/>Vào giải</button>
      </form>
      {err}
      <ul className="pvp-rules">
        <li>Mỗi giải <b>{size} đội</b>, mỗi đội là một người chơi. Gửi <b>mã giải</b> cho bạn bè để mời; chủ giải bấm <b>Bắt đầu</b> lúc nào cũng được, <b>chỗ trống do máy đá</b>.</li>
        <li>Đá <b>loại trực tiếp</b> tới chung kết, mỗi trận theo luật Penalty đối kháng (5 quả mỗi bên, hoà thì luân lưu).</li>
        <li>Vắng mặt quá 45 giây thì <b>máy đá thay</b> bạn tới hết trận. Bấm "Rời trận" là thua.</li>
        <li>Vô địch nhận <b>{CUP_RULES.prize} FC</b> khi giải có <b>ít nhất {CUP_RULES.minHumans} người thật</b> (mỗi tài khoản {CUP_RULES.prizePerDay} lần/ngày; máy đá thay ở chung kết thì không nhận).</li>
      </ul>
    </div>
  </div>;

  const me = cup.players.find(p => p.me);
  // ===== Phòng chờ =====
  if (cup.status === 'open') return <div className="cup-page">
    {head}
    <div className="cup-room">
      <p>Gửi mã giải cho người bạn muốn mời:</p>
      {cup.code && <div className="pvp-code"><b>{cup.code}</b><button type="button" className="secondary-button" onClick={() => { void navigator.clipboard?.writeText(cup.code ?? '').then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {}); }}><Copy size={15}/>{copied ? 'Đã chép' : 'Chép mã'}</button></div>}
      <h2><Users size={18}/>{cup.players.length}/{cup.size} đội · chủ giải {cup.host}</h2>
      <ol className="cup-players">
        {cup.players.map(p => <li key={p.slot} className={p.me ? 'is-me' : undefined}>
          {clubLogoUrl(p.club) ? <img src={clubLogoUrl(p.club)!} alt="" width={22} height={22}/> : <i className="pvp-noclub"/>}<b>{p.name}</b>{p.me && <small>Bạn</small>}</li>)}
        {Array.from({ length: cup.size - cup.players.length }, (_, i) => <li key={`e${i}`} className="is-empty"><Bot size={16}/><span>Chỗ trống · máy đá</span></li>)}
      </ol>
      <div className="pvp-actions">
        {cup.isHost && <button type="button" className="primary-button" disabled={busy} onClick={() => {
          const bots = cup.size - cup.players.length;
          const few = cup.players.length < CUP_RULES.minHumans ? `\nGiải có dưới ${CUP_RULES.minHumans} người thật nên vô địch sẽ không nhận ${CUP_RULES.prize} FC.` : '';
          if (bots > 0 && !confirm(`Còn ${bots} chỗ trống sẽ do máy đá.${few}\nBắt đầu giải?`)) return;
          void run(async () => setCup(await api.start(cup.id)));
        }}><Play size={16}/>Bắt đầu</button>}
        <button type="button" className="secondary-button" disabled={busy} onClick={() => {
          if (cup.isHost && !confirm('Huỷ giải? Mọi người trong phòng sẽ ra ngoài.')) return;
          void run(async () => { const c = await api.leave(cup.id); setCup(cup.isHost ? c : null); });
        }}>{cup.isHost ? 'Huỷ giải' : 'Rời giải'}</button>
      </div>
      {!cup.isHost && <p className="pvp-note">Chờ chủ giải bấm Bắt đầu. Giữ trang này mở, trận của bạn bắt đầu thì tự vào sân.</p>}
      {cup.players.length < CUP_RULES.minHumans && <p className="pvp-note">Cần ít nhất {CUP_RULES.minHumans} người thật (đang có {cup.players.length}) thì vô địch mới nhận {CUP_RULES.prize} FC.</p>}
      <p className="pvp-note">Giải chưa bắt đầu sau {CUP_RULES.openMinutes} phút sẽ tự huỷ.</p>
      {err}
    </div>
  </div>;

  // ===== Nhánh đấu =====
  const tree = bracket(cup), out = myOut(cup), champ = champion(cup);
  const status = cup.status === 'done'
    ? null
    : cup.myMatch ? <button type="button" className="primary-button" onClick={() => onPlay(cup.myMatch!)}><Play size={16}/>Vào trận ({roundName(cup.round, cup.rounds)})</button>
    : out ? <p className="pvp-note">Bạn đã dừng bước ở {roundName(out, cup.rounds)}. Bạn có thể ở lại xem nhánh đấu.</p>
    : me ? <p className="pvp-note">Chờ các trận khác của {roundName(cup.round, cup.rounds)} xong, trận tiếp theo của bạn sẽ tự bắt đầu.</p>
    : null;
  return <div className="cup-page">
    {head}
    {cup.status === 'done' && <div className={`cup-champion${champ?.me ? ' is-me' : ''}`}>
      <Crown size={34}/>
      <div><small>Vô địch giải {cup.size} đội</small><b>{champ?.me ? 'BẠN VÔ ĐỊCH!' : champ?.name ?? '—'}</b>
        {cup.prize > 0 ? <p>+{cup.prize} FC</p> : cup.prizeNote ? <p className="pvp-note">{PRIZE_NOTE[cup.prizeNote]}</p> : null}</div>
    </div>}
    <div className="cup-status">{status}</div>
    <div className="cup-tree" style={{ ['--cup-rounds' as string]: tree.length }}>
      {tree.map(r => <section key={r.round} className={`cup-round${r.round === cup.round && cup.status === 'playing' ? ' is-now' : ''}`}>
        <h3>{r.name}</h3>
        <ol>{r.games.map(g => <li key={g.idx} className={`cup-game${g.mine ? ' is-mine' : ''}${g.live ? ' is-live' : ''}`}>
          {[g.a, g.b].map((p, k) => <div key={k} className={`cup-side${p && g.winner && g.winner.slot === p.slot ? ' is-win' : ''}${p && g.winner && g.winner.slot !== p.slot ? ' is-lose' : ''}${p?.me ? ' is-me' : ''}`}>
            {p?.bot ? <Bot size={14}/> : clubLogoUrl(p?.club ?? null) ? <img src={clubLogoUrl(p!.club)!} alt="" width={16} height={16}/> : <i className="pvp-noclub"/>}
            <span>{p ? p.name : '—'}</span><b>{g.score ? g.score[k] : ''}</b>
          </div>)}
          {g.live && <em>Đang đá</em>}
        </li>)}</ol>
      </section>)}
    </div>
    <div className="pvp-actions">
      <button type="button" className="secondary-button" onClick={onBack}>Về sảnh đối kháng</button>
      {cup.status === 'done' && <button type="button" className="primary-button" onClick={() => setCup(null)}><Plus size={16}/>Giải mới</button>}
    </div>
    {err}
  </div>;
}
