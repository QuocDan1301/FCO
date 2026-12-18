import type { CSSProperties } from 'react';
import { TcssPrize, tcssRewardName } from './TcssAccum';
import { TCSS_GIFTS } from './tcss-prizes';
import type { TcssState } from './wallet-state';

// Vòng quay đặc biệt theo ảnh mẫu người dùng 2026-12-18 ("điều chỉnh vòng quay đặc biệt theo mẫu"): đầu hộp lời dẫn + LƯỢT QUAY HIỆN CÓ + nút QUAY 1 / 5 / 11 LẦN;
// trái: đường mốc 5 → 50 lượt trả phí (hộp quà ui/wheel-gift.webp), vòng tròn ĐÃ CHƠI; phải: bảng 10 ô (ui/wheel-board.webp 824 × 784, ô trên cùng ở 0°,
// thuận chiều kim đồng hồ mỗi ô 36°) với 10 quà TCSS_GIFTS theo đúng số ô máy chủ trả (slots), nút tròn giữa QUAY (ui/wheel-center.webp) + kim quay.
// Hộp mốc: đủ lượt trả phí thì sáng + "CLICK ĐỂ NHẬN", bấm để nhận lượt quay (fco_tcss_wheel_claim, 202612180006_fco_tcss_wheel_claim.sql); đã nhận ghi ĐÃ NHẬN.
export const TCSS_WHEEL = { every: 5, goals: 10, bonus: 1 } as const;
const U = (file: string) => `${import.meta.env.BASE_URL}assets/tcss/ui/${file}.webp`;

// Đường mốc trên lưới 3 cột × 4 hàng (ô 120 px): bắt đầu góc dưới trái, đi ziczac lên (giống mẫu).
const STEP = 144, PAD = 72;  // phóng to 20% (người dùng 2026-12-18), trước 120 / 60
const NODES: [number, number][] = [[0, 3], [1, 3], [2, 3], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1], [2, 1], [2, 0], [1, 0]];
const xy = ([c, r]: [number, number]) => ({ x: PAD + c * STEP, y: PAD + r * STEP });

type Props = { st: TcssState | null; busy: boolean; spinning: boolean; rot: number; hits: number[]; onSpin: (n: number) => void; onClaim: (goal: number) => void };

export default function TcssWheel({ st, busy, spinning, rot, hits, onSpin, onClaim }: Props) {
  const earned = st?.wheel.earned ?? 0, left = Math.max(0, earned - (st?.wheel.used ?? 0));
  const paid = st?.paidPlays ?? 0, max = TCSS_WHEEL.every * TCSS_WHEEL.goals, reached = st?.wheel.reached ?? 0, claimed = st?.wheel.claimed ?? [];
  const lock = busy || spinning;
  return <div className="tcss-wv">
    <p className="tcss-wv-lead">Cứ 5 lượt chơi trả phí mở 1 mốc — bấm hộp quà ở mốc đã mở để nhận lượt quay; mốc 50 nhận 2 lượt (tối đa 11 lượt trong suốt sự kiện).<br/>
      Lưu ý: lượt quay chỉ dùng được trong thời gian sự kiện. Sau khi sự kiện kết thúc, lượt quay chưa dùng sẽ bị xóa.</p>
    <div className="tcss-wv-bar">
      <span className="tcss-wv-left">LƯỢT QUAY HIỆN CÓ: {left}</span>
      {[1, 5, 11].map(n => <button key={n} type="button" disabled={lock || left < n} onClick={() => onSpin(n)}>QUAY {n} LẦN</button>)}
    </div>
    <div className="tcss-wv-main">
      {/* Đường mốc */}
      <div className="tcss-wv-path" style={{ width: PAD * 2 + STEP * 2, height: PAD * 2 + STEP * 3 }}>
        <p className="tcss-wv-note">Với mỗi 5 lần chơi trả phí bạn sẽ mở khóa 1 mốc tích lũy. Tối đa có 10 mốc trong suốt sự kiện.</p>
        {NODES.slice(1).map((n, i) => { const a = xy(NODES[i]), b = xy(n), on = i < reached;
          const h = a.y === b.y, x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
          return <i key={`l${i}`} className={`tcss-wv-line${on ? ' is-on' : ''}`} style={h ? { left: x, top: y - 4, width: STEP, height: 8 } : { left: x - 4, top: y, width: 8, height: STEP }}/>; })}
        <span className="tcss-wv-start" style={{ left: xy(NODES[0]).x, top: xy(NODES[0]).y, backgroundImage: `url(${U('wheel-center')})` }}>
          <b>{Math.min(paid, max)}/{max}</b><small>ĐÃ CHƠI</small></span>
        {NODES.slice(1).map((n, i) => { const p = xy(n), a = xy(NODES[i]), goal = (i + 1) * TCSS_WHEEL.every, on = i < reached, got = claimed.includes(i + 1), ready = on && !got;
          const tip = `Mốc ${goal} lượt trả phí · ${goal === max ? '2 lượt quay' : '1 lượt quay'}${got ? ' · đã nhận' : on ? ' · bấm để nhận' : ` · còn ${goal - paid} lượt`}`;
          return <span key={goal}>
            <button type="button" className={`tcss-wv-box${on ? ' is-on' : ''}${ready ? ' is-ready' : ''}${got ? ' is-got' : ''}`} style={{ left: p.x, top: p.y }} title={tip} aria-label={tip}
              disabled={!ready || lock} onClick={() => onClaim(i + 1)}>
              <small>{got ? 'ĐÃ NHẬN' : on ? 'CLICK ĐỂ NHẬN' : 'CHƯA MỞ'}</small><img src={U('wheel-gift')} alt="" draggable={false}/>{goal === max && <em>x2</em>}
            </button>
            <b className={`tcss-wv-num${on ? ' is-on' : ''}`} style={{ left: (a.x + p.x) / 2, top: (a.y + p.y) / 2 }}>{goal}</b>
          </span>; })}
      </div>
      {/* Bảng quay */}
      <div className="tcss-wv-wheel" style={{ backgroundImage: `url(${U('wheel-board')})` }}>
        {TCSS_GIFTS.map((g, k) => { const n = hits.filter(h => h === k).length;
          return <span key={k} className={`tcss-wv-gift${n && !spinning ? ' is-hit' : ''}`} style={{ '--a': `${k * 36}deg` } as CSSProperties} title={tcssRewardName(g)}>
            <TcssPrize r={g}/>{n > 1 && !spinning && <b>x{n}</b>}</span>; })}
        <span className="tcss-wv-needle" style={{ rotate: `${rot}deg`, transitionDuration: spinning ? '' : '0s' }} aria-hidden="true"/>
        <button type="button" className="tcss-wv-go" style={{ backgroundImage: `url(${U('wheel-center')})` }} disabled={lock || left < 1} onClick={() => onSpin(1)}>QUAY</button>
      </div>
    </div>
  </div>;
}
