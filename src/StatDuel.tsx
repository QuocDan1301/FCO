import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowLeft, CircleHelp, Volume2, VolumeX } from 'lucide-react';
import DuelBoard, { DuelCountdown, endText, fmt, fmtSeconds } from './DuelBoard';
import Led from './Led';
import { points, TOTAL, type Choice, type DuelPlayer, type DuelPool } from './stat-duel';
import { localRun, serverRun, TURN_MS, type DuelBoardState, type DuelGrade, type DuelPair, type DuelRun, type DuelServer } from './stat-duel-run';
import './stat-duel.css';

// Màn chơi dựng quanh bảng thay người của trọng tài thứ tư (người dùng 2027-01-02: "nâng cấp giao diện… hạn chế nhìn giống AI tạo"):
// trước khi chọn bảng đếm giờ, chọn xong hiện hai chỉ số, xanh = cao hơn, đỏ = thấp hơn. renderCard: vẽ nguyên thẻ của game (PlayerCard).
// Ba màn: sảnh (BXH + quà + đếm ngược) → ván 10 lượt → kết quả. server có = đã đăng nhập, ván tính BXH do máy chủ ra đề và chấm;
// "Chơi thử" luôn có, đề tạo trên máy, không tính hạng (stat-duel-run.ts).
type Props = { pool: DuelPool; logo: string; stadium: string; server?: DuelServer; onExit?: () => void; renderCard: (card: DuelPlayer) => ReactNode };
type Turn = { pair: DuelPair; stat?: string; boost?: boolean; choice?: Choice | null; grade?: DuelGrade };
const TURN_SECONDS = TURN_MS / 1000;
const picture = (p: DuelPlayer) => p.face ?? p.portrait;
const lower = (stat: string) => stat.toLowerCase().replace(/ tm$/, ' TM');
const higher = (grade: DuelGrade): Choice => grade.values[0] > grade.values[1] ? 0 : 1;

// Bục tròn dưới mỗi thẻ: cùng chất liệu với bảng điện tử, đèn viền chân bục đổi màu theo kết quả.
function Podium() {
  return <svg className="duel-podium" viewBox="0 0 200 66" aria-hidden="true">
    <defs>
      <linearGradient id="podium-side"><stop stopColor="#0e1012"/><stop offset=".22" stopColor="#33393d"/><stop offset=".46" stopColor="#262b2e"/><stop offset=".8" stopColor="#191c1f"/><stop offset="1" stopColor="#090a0b"/></linearGradient>
      <linearGradient id="podium-top" x2="0" y2="1"><stop stopColor="#1d2124"/><stop offset="1" stopColor="#474e53"/></linearGradient>
      <radialGradient id="podium-shade"><stop stopColor="#000" stopOpacity=".75"/><stop offset="1" stopColor="#000" stopOpacity="0"/></radialGradient>
    </defs>
    <path d="M2 17V47A98 16 0 0 0 198 47V17Z" fill="url(#podium-side)"/>
    <path className="podium-lamp" d="M2.5 44.5A97.5 16 0 0 0 197.5 44.5" fill="none"/>
    <ellipse cx="100" cy="17" rx="98" ry="16" fill="#6a7278"/>
    <ellipse cx="100" cy="17.8" rx="97.4" ry="15.6" fill="url(#podium-top)"/>
    <ellipse cx="100" cy="18" rx="82" ry="12.4" fill="none" stroke="#15181a" strokeWidth=".8"/>
    <ellipse cx="100" cy="18" rx="74" ry="11" fill="url(#podium-shade)"/>
  </svg>;
}

export default function StatDuel({pool, logo, stadium, server, onExit, renderCard}: Props) {
  const [screen,setScreen] = useState<'lobby'|'play'|'end'>('lobby');
  const [board,setBoard] = useState<DuelBoardState | null>(null);
  const [boardError,setBoardError] = useState('');
  const [turns,setTurns] = useState<Turn[]>([]);
  const [index,setIndex] = useState(0);
  const [boost,setBoost] = useState(false);
  const [best,setBest] = useState(0);
  const [help,setHelp] = useState(false);
  const [sound,setSound] = useState(false);
  const [seconds,setSeconds] = useState(TURN_SECONDS);
  const [busy,setBusy] = useState(false);            // đang chờ vào ván / chờ chấm
  const [failed,setFailed] = useState<{text:string; retry:()=>void} | null>(null);
  const run = useRef<DuelRun | null>(null);
  const clock = useRef({ deadline: 0, locked: false });
  const audio = useRef<AudioContext | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  const turn = turns[index];
  const grade = turn?.grade;
  const score = turns.reduce((n,t)=>n+(t.grade?.gain??0),0);
  const correct = turns.filter(t=>t.grade?.gain).length;
  const streak = turns.reduce((n,t)=>t.grade ? t.grade.gain?n+1:0 : n,0);
  const used = turns.some(t=>t.boost);
  const playing = screen==='play' && !!turn;
  const waiting = playing && !turn.stat;
  const ticking = playing && !!turn.stat && !grade && !busy && !failed;

  const loadBoard = useCallback(()=>{
    if(!server) return;
    server.board().then(b=>{setBoard(b);setBoardError('');}).catch((e:Error)=>setBoardError(e.message));
  },[server]);
  useEffect(()=>{ if(screen==='lobby') loadBoard(); },[screen,loadBoard]);

  function start(ranked:boolean) {
    if(busy) return;
    const mine = ranked && server ? serverRun(pool,server) : localRun(pool);
    run.current = mine; setBusy(true); setFailed(null);
    mine.start().then(r=>{
      if(run.current!==mine) return;
      setTurns([{pair:r.pair}]);setBest(r.best);setIndex(0);setBoost(false);setSeconds(TURN_SECONDS);setScreen('play');
    }).catch((e:Error)=>{ if(run.current===mine) setFailed({text:e.message,retry:()=>start(ranked)}); })
      .finally(()=>{ if(run.current===mine) setBusy(false); });
  }
  function leave() {
    if(screen==='lobby') { onExit?.(); return; }
    run.current=null; setBusy(false); setFailed(null); setScreen('lobby');
  }

  // Mạng chậm: chờ hai ảnh của lượt này (tối đa 8 giây) rồi mới hỏi chỉ số. Lúc hỏi là lúc bắt đầu tính giờ, nên không ai mất giây vì ảnh chưa hiện.
  const ask = useCallback((n:number)=>{
    const mine=run.current;
    if(!mine) return;
    setFailed(null);
    mine.ask(n).then(r=>{
      if(run.current!==mine) return;
      clock.current={deadline:performance.now()+r.left,locked:false};
      setSeconds(Math.ceil(r.left/1000));
      setTurns(list=>list.map((t,i)=>i===n && !t.stat ? {...t,stat:r.stat} : t));
    }).catch((e:Error)=>{ if(run.current===mine) setFailed({text:e.message,retry:()=>ask(n)}); });
  },[]);
  const pair = turn?.pair;
  useEffect(()=>{
    if(screen!=='play' || !pair) return;
    let live=true;
    const ready=()=>{ if(live) { live=false; ask(index); } };
    const limit=window.setTimeout(ready,8000);
    void Promise.allSettled(pair.map(p=>{const image=new Image();image.src=picture(p);return image.decode();})).then(ready);
    return ()=>{live=false;window.clearTimeout(limit);};
  },[screen,pair,index,ask]);

  function play(notes:number[]) {
    try {
      const ctx = audio.current ??= new AudioContext();
      void ctx.resume();
      notes.forEach((freq,i)=>{
        const osc=ctx.createOscillator(), vol=ctx.createGain(), t=ctx.currentTime+i*.09;
        osc.frequency.value=freq; osc.type='sine'; osc.connect(vol); vol.connect(ctx.destination);
        vol.gain.setValueAtTime(.001,t);vol.gain.exponentialRampToValueAtTime(.09,t+.012);
        vol.gain.exponentialRampToValueAtTime(.001,t+.26);osc.start(t);osc.stop(t+.28);
      });
    } catch { setSound(false); }
  }
  useEffect(()=>()=>{void audio.current?.close();},[]);

  function send(choice:Choice | null, doubled:boolean) {
    const mine=run.current, n=index;
    if(!mine) return;
    setBusy(true); setFailed(null);
    mine.answer(n,choice,doubled).then(g=>{
      if(run.current!==mine) return;
      if(sound) play(g.gain ? doubled ? [523,659,784,1046] : [523,784] : [233,175]);
      g.next?.forEach(p=>{const image=new Image();image.src=picture(p);});   // tải sẵn ảnh lượt kế trong lúc người chơi đọc kết quả
      setTurns(list=>[...list.map((t,i)=>i===n?{...t,choice,boost:doubled,grade:g}:t), ...(g.next?[{pair:g.next}]:[])]);
      setBoost(false);setBusy(false);
      if(g.end) setBest(g.end.best);
    }).catch((e:Error)=>{ if(run.current===mine) {setBusy(false);setFailed({text:e.message,retry:()=>send(choice,doubled)});} });
  }
  function choose(choice:Choice | null) {
    if(!ticking || clock.current.locked) return;
    clock.current.locked = true;
    const left = Math.max(0, clock.current.deadline - performance.now());
    if (left === 0) choice = null;
    setSeconds(choice === null ? 0 : Math.ceil(left / 1000));
    send(choice,boost && !used);
  }
  function advance() {
    if(!grade) return;
    if(index===TOTAL-1) { setScreen('end'); return; }
    setSeconds(TURN_SECONDS);setIndex(index+1);
  }
  // Dùng mốc hết giờ cố định để bật ×2, mở Cách chơi hoặc đổi âm thanh không làm chậm đồng hồ.
  useLayoutEffect(()=>{
    if (!ticking) return;
    let timer: number;
    function tick() {
      const left = clock.current.deadline - performance.now();
      if (left <= 0) { choose(null); return; }
      const count = Math.ceil(left / 1000);
      setSeconds(count);
      timer = window.setTimeout(tick, Math.ceil(left - (count-1)*1000));
    }
    tick();
    return () => window.clearTimeout(timer);
  });
  useEffect(()=>{
    if(help) { dialog.current?.showModal(); return; }
    dialog.current?.close();
    const key=(e:KeyboardEvent)=>{
      if(e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
      if(e.key==='Escape') {e.stopPropagation();leave();return;}
      if(!ticking) return;
      if(e.key==='ArrowLeft' || e.key==='1') {e.preventDefault();choose(0);}
      if(e.key==='ArrowRight' || e.key==='2') {e.preventDefault();choose(1);}
    };
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  });
  useEffect(()=>{ if(grade || screen==='end') next.current?.focus({preventScroll:true}); },[grade,screen]);

  const panel = (shown: ReactNode, lamps = true) => <div className="duel-board">
    <img src={logo} alt=""/>
    <div className="duel-screen">{shown}</div>
    {lamps && <ol className="duel-lamps" aria-label={`Lượt ${Math.min(index+1,TOTAL)} trên ${TOTAL}`}>
      {Array.from({length:TOTAL},(_,i)=><li key={i} className={turns[i]?.grade ? turns[i].grade!.gain ? 'hit' : 'miss' : i===index ? 'now' : ''}/>)}
    </ol>}
  </div>;
  const trouble = failed && <div className="duel-trouble" role="alert"><p>{failed.text}</p><div className="duel-go"><button className="tfcduel-primary" onClick={failed.retry}>Thử lại</button><button className="tfcduel-second" onClick={leave}>Thoát ván</button></div></div>;
  const end = turns[TOTAL-1]?.grade?.end;
  const ranked = !!run.current?.ranked;

  return <section className="tfcduel-game" style={{'--duel-bg':'url("'+stadium+'")'} as CSSProperties} aria-label="Đấu trí chỉ số">
    <header className="duel-bar">
      {(onExit || screen!=='lobby') && <button aria-label={screen==='lobby'?'Về trang chủ':'Về bảng xếp hạng'} onClick={leave}><ArrowLeft/></button>}
      <h1>Đấu trí chỉ số</h1>
      {screen!=='lobby' && <dl>
        <div><dt>Điểm</dt><dd>{fmt(score)}</dd></div>
        <div><dt>Chuỗi</dt><dd>{streak}</dd></div>
        <div><dt>Kỷ lục</dt><dd>{fmt(best)}</dd></div>
      </dl>}
      <button aria-label={sound?'Tắt âm thanh':'Bật âm thanh'} aria-pressed={sound} onClick={()=>{setSound(!sound);if(!sound)play([440,660]);}}>{sound?<Volume2/>:<VolumeX/>}</button>
      <button aria-label="Cách chơi" onClick={()=>setHelp(true)}><CircleHelp/></button>
    </header>
    {screen==='lobby' ? <div className={'duel-lobby'+(server?'':' is-alone')}>
      <div className="duel-total">
        {panel(<Led parts={[board?.me ? {text:String(board.me.score),color:'amber'} : {text:'--',color:'dim'}]}/>,false)}
        <h2>{board ? `Chốt lúc ${endText(board.round.endsAt)}` : 'Đoán thẻ nào chỉ số cao hơn'}</h2>
        <p>{board ? <DuelCountdown endsAt={board.round.endsAt} onEnd={loadBoard}/> : server ? boardError ? 'Chưa mở được bảng xếp hạng.' : 'Đang tải bảng xếp hạng…' : 'Đăng nhập để vào bảng xếp hạng.'}</p>
        {failed && <p className="duel-error" role="alert">{failed.text}</p>}
        <div className="duel-go">
          {server && <button className="tfcduel-primary" disabled={busy} onClick={()=>start(true)}>{busy?'Đang vào…':'Vào ván'}</button>}
          <button className={server?'tfcduel-second':'tfcduel-primary'} disabled={busy} onClick={()=>start(false)}>Chơi thử</button>
        </div>
      </div>
      {board ? <DuelBoard state={board}/> : server && boardError ? <div className="duel-rank duel-trouble"><p>{boardError}</p><button className="tfcduel-second" onClick={loadBoard}>Tải lại</button></div> : null}
    </div> : screen==='play' && turn ? <div className="duel-play">
      <h2 className="duel-question" aria-live="polite">{turn.stat ? `Ai có chỉ số ${turn.stat} cao hơn?` : 'Chuẩn bị'}</h2>
      <div className={'duel-pitch'+(waiting?' is-loading':'')} key={index}>
        {turn.pair.map((p,i)=>{
          const win = grade && higher(grade), mine = grade ? turn.choice===i : false;
          return <button type="button" className={'tfcduel-pick'+(grade ? win===i ? ' is-higher' : ' is-lower' : '')} key={p.id} onClick={()=>choose(i as Choice)} disabled={!!grade || waiting || busy}
            aria-label={p.name+' · '+p.season+' +'+p.level+' · '+p.position+' · OVR '+p.overall+(grade?' · '+turn.stat+' '+grade.values[i]:'')}>
            <Podium/>
            <span className="tfcduel-card" aria-hidden="true">{renderCard(p)}</span>
            <span className="duel-under">{mine ? 'Bạn chọn' : !grade && index===0 && !waiting ? 'Bấm để chọn' : ''}</span>
          </button>;
        })}
        <div className="duel-middle">
          <div role="timer" aria-label={grade ? turn.pair.map((p,i)=>p.name+' '+grade.values[i]).join(', ') : seconds+' giây còn lại'}>
            {panel(grade ? <Led key="kq" className="is-on" parts={grade.values.map((v,i)=>({text:String(v),color:higher(grade)===i?'green':'red'}))}/>
              : <Led parts={[waiting ? {text:'--',color:'dim'} : {text:String(seconds),color:seconds<=3?'red':'amber'}]}/>)}
          </div>
          {trouble || (grade ? <div className="tfcduel-feedback">
            <p role="status"><strong>{turn.choice===null?'Hết giờ':grade.gain?`Đúng rồi, +${grade.gain} điểm`:'Sai rồi'}</strong>
              {turn.pair[higher(grade)].name} hơn {Math.abs(grade.values[0]-grade.values[1])} điểm {lower(turn.stat!)}.</p>
            <button ref={next} className="tfcduel-primary" onClick={advance}>{index===TOTAL-1?'Xem kết quả':'Lượt tiếp theo'}</button>
          </div> : <div className="tfcduel-power">
            <button type="button" disabled={used || busy} aria-pressed={boost} onClick={()=>setBoost(!boost)}><i aria-hidden="true">C</i>{used?'Đã dùng nhân đôi':boost?'Đang nhân đôi':'Nhân đôi điểm'}</button>
            <p>{waiting?'Đang tải thẻ…':boost||used?`Đúng được ${points(streak,boost)} điểm + tốc độ`:'Mỗi ván dùng được một lần'}</p>
          </div>)}
        </div>
      </div>
    </div> : <div className="duel-end">
      <div className="duel-total">
        {panel(<Led className="is-on" parts={[{text:String(score),color:'amber'}]}/>)}
        <h2>Bạn đúng {correct}/{TOTAL} lượt</h2>
        <p>{end?.record && score>0 ? 'Kỷ lục mới của bạn' : `Kỷ lục của bạn: ${fmt(best)} điểm`}{end ? `, ván này ${fmtSeconds(end.ms)}.` : '.'}
          {ranked ? end?.rank ? <><br/>Bạn đang hạng {end.rank} của đợt này.</> : null : <><br/>Ván chơi thử, không tính hạng.</>}</p>
        {failed && <p className="duel-error" role="alert">{failed.text}</p>}
        <div className="duel-go">
          <button ref={next} className="tfcduel-primary" disabled={busy} onClick={()=>start(ranked)}>Chơi ván nữa</button>
          <button className="tfcduel-second" onClick={leave}>Bảng xếp hạng</button>
        </div>
      </div>
      <table className="duel-report">
        <thead><tr><th>Chỉ số</th><th>Cao hơn</th><th>Thấp hơn</th></tr></thead>
        <tbody>{turns.map((t,i)=>{ const w=higher(t.grade!), l=w===0?1:0; return <tr key={i} className={t.grade!.gain?'hit':'miss'}>
          <td>{t.stat}{t.boost && <i title="Lượt nhân đôi">C</i>}</td>
          <td><b>{t.grade!.values[w]}</b>{t.pair[w].name}</td>
          <td><b>{t.grade!.values[l]}</b>{t.pair[l].name}</td>
        </tr>; })}</tbody>
      </table>
    </div>}
    <dialog className="tfcduel-rules" ref={dialog} onCancel={e=>{e.preventDefault();setHelp(false);}} onClick={e=>{if(e.target===e.currentTarget)setHelp(false);}}>
      <article><h2>Cách chơi</h2>
      <p>Mỗi lượt có hai thẻ khác mùa, khác cấp (+1 đến +{pool.maxLevel}). Bấm vào thẻ có chỉ số được hỏi cao hơn, hoặc dùng phím ← →. Chỉ số đã tính cả cấp thẻ.</p>
      <p>Bạn có {TURN_SECONDS} giây mỗi lượt. Mở bảng này đồng hồ vẫn chạy.</p>
      <p>Chọn đúng được 100 điểm, mỗi lượt đúng liền trước đó cộng thêm 20, tối đa 200. Mỗi giây còn lại cộng thêm 10 điểm. Chọn sai hoặc hết giờ thì chuỗi về 0. Băng đội trưởng nhân đôi cả lượt, phải bật trước khi chọn.</p>
      <p>Bảng xếp hạng lấy ván cao điểm nhất của bạn trong đợt. Bằng điểm thì ai trả lời nhanh hơn xếp trên.</p>
      <p>Mỗi tuần có 2 đợt, chốt lúc 23:59 Thứ 4 và 23:59 Chủ nhật. Top 1 đến Top {board?.round.prizes.length ?? 5} tự nhận FC vào ví, sau đó bảng tính lại từ đầu.</p>
      <p>Chơi miễn phí, không giới hạn số ván. Chơi thử không tính hạng.</p>
      <button className="tfcduel-primary" onClick={()=>setHelp(false)}>Đóng</button></article>
    </dialog>
  </section>;
}
