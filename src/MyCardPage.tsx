import { useEffect, useState } from 'react';
import { BadgeCheck, Clock3, Crown, Info, Send, Sparkles, Ticket, UserRound } from 'lucide-react';
import { ZALO_GROUP } from './config';
import { money } from './game';
import ZaloIcon from './ZaloIcon';
import { MYCARD_BASE_OVR, MYCARD_MAX_OVR, MYCARD_MILESTONES, MYCARD_STEP_FC, mycardNext, mycardProgress } from './mycard';
import type { MycardState, MycardUse } from './mycard';
import './mycard.css';

// Trang sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-10). Mở từ banner trên băng chuyền trang chủ / menu Sự kiện.
// Bước 1 có thanh tích luỹ FC nạp trong đợt (máy chủ tính, fco_mycard_me); bước 2 gửi thông tin cho admin qua Zalo; bước 3 admin dựng thẻ lúc 23h.
type Props = { name: string; load: () => Promise<MycardState> };

const day = (ms: number) => new Date(ms).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const dayTime = (ms: number) => new Date(ms).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
const usedText = (u: NonNullable<MycardUse>) => `Đã tạo thẻ${u.ovr ? ` OVR ${u.ovr}` : ''} · ${day(u.at)}`;

export default function MyCardPage({ name, load }: Props) {
  const [state, setState] = useState<MycardState | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    load().then(s => { if (live) setState(s); }).catch(e => { if (live) setError((e as Error).message || 'Không tải được tiến độ.'); });
    return () => { live = false; };
  }, [load]);
  const fc = state?.fc ?? 0;
  const next = mycardNext(fc);
  const progress = mycardProgress(fc);
  // Admin bấm "Đã tạo thẻ" (vé thường) → máy chủ tính nạp lại từ lúc đó (resetAt, 202612160014): thanh về 0, mốc mới cho thẻ tiếp theo.
  const reset = state?.resetAt && state.resetAt > state.startsAt ? state.resetAt : null;
  const period = state ? `Tính nạp từ ${reset ? `lần tạo thẻ gần nhất (${dayTime(reset)})` : day(state.startsAt)}${state.endsAt ? ` đến hết ${day(state.endsAt - 1)}` : ''}` : '';

  return <section className="workspace mycard-page" aria-label="Sự kiện Tạo thẻ cầu thủ của bạn">
    <div className="mc-scroll">
      <header className="mc-hero">
        <div className="mc-hero-text">
          <p className="mc-kicker"><Sparkles size={14} aria-hidden="true"/>Sự kiện đặc biệt</p>
          <h1>Tạo thẻ cầu thủ <span>của bạn</span></h1>
          <p className="mc-lead">Sở hữu thẻ cầu thủ độc quyền mang dấu ấn riêng của HLV <b>{name}</b>: tự chọn mini face, OVR, vị trí, mùa thẻ và chỉ số ẩn vàng.</p>
        </div>
        <div className="mc-hero-card" aria-hidden="true"><span className="mc-card"><b>{state?.maxOvr ?? MYCARD_MAX_OVR}</b><UserRound strokeWidth={1.4}/><i>{name}</i></span></div>
      </header>

      <div className="mc-grid">
        <ol className="mc-steps">
          <li className="mc-step">
            <span className="mc-step-no">Bước 1</span>
            <h2>Nạp tích luỹ nhận vé tạo thẻ</h2>
            <p>Nạp tích luỹ <b>{money(MYCARD_STEP_FC)} FC</b> nhận <b>1 vé tạo thẻ</b> bất kỳ mùa nào, OVR ở mức thẻ <b>+1</b> từ <b>{MYCARD_BASE_OVR}</b> trở xuống. Mỗi {money(MYCARD_STEP_FC)} FC tích luỹ thêm được tăng <b>2 OVR</b>, tối đa <b>{MYCARD_MAX_OVR}</b>.</p>
            <div className="mc-track" role="group" aria-label="Thanh nạp tích luỹ">
              <div className="mc-track-head"><span>{reset ? 'Đã nạp từ lần tạo thẻ trước' : 'Đã nạp trong sự kiện'}</span><b>{state ? `${money(fc)} FC` : error ? '—' : 'Đang tải…'}</b></div>
              <div className="mc-bar" role="progressbar" aria-valuemin={0} aria-valuemax={MYCARD_MILESTONES[MYCARD_MILESTONES.length - 1].fc} aria-valuenow={fc} aria-valuetext={`${money(fc)} FC`}>
                <span className="mc-bar-fill" style={{ width: `${progress * 100}%` }}/>
                {MYCARD_MILESTONES.map((m, i) => <span key={m.fc} className={`mc-mark${fc >= m.fc ? ' is-on' : ''}`} style={{ left: `${((i + 1) / MYCARD_MILESTONES.length) * 100}%` }}>
                  <i aria-hidden="true"/><b>OVR {m.ovr}</b><small>{money(m.fc)} FC</small>
                </span>)}
              </div>
              <p className="mc-track-note" role="status">
                {error ? <span className="mc-error">{error}</span>
                  : !state ? null
                  : next ? <>{state.maxOvr ? <>Bạn đang có vé <b>OVR tối đa {state.maxOvr}</b>. </> : null}Nạp thêm <b>{money(next.fc - fc)} FC</b> để {state.maxOvr ? 'lên' : 'nhận vé'} <b>OVR {next.ovr}</b>.</>
                  : <>Bạn đã đạt mức cao nhất: vé <b>OVR tối đa {MYCARD_MAX_OVR}</b>.</>}
              </p>
              {period && <p className="mc-period"><Clock3 size={13} aria-hidden="true"/>{period}</p>}
            </div>
          </li>
          <li className="mc-step">
            <span className="mc-step-no">Bước 2</span>
            <h2>Gửi thông tin cho admin</h2>
            <p>Gửi admin các thông tin cần thiết của thẻ:</p>
            <ul className="mc-info">
              <li><UserRound size={15} aria-hidden="true"/>Mini face (ảnh khuôn mặt)</li>
              <li><Sparkles size={15} aria-hidden="true"/>OVR</li>
              <li><BadgeCheck size={15} aria-hidden="true"/>Vị trí</li>
              <li><Ticket size={15} aria-hidden="true"/>Mùa thẻ</li>
              <li><Crown size={15} aria-hidden="true"/>1 chỉ số ẩn vàng</li>
            </ul>
            <a className="mc-zalo" href={ZALO_GROUP} target="_blank" rel="noopener noreferrer"><ZaloIcon size={24}/><span>Gửi thông tin qua Zalo</span><Send size={15} aria-hidden="true"/></a>
          </li>
          <li className="mc-step">
            <span className="mc-step-no">Bước 3</span>
            <h2>Nhận thẻ của riêng bạn</h2>
            <p>Admin xác nhận và thẻ cầu thủ của riêng bạn sẽ được cập nhật vào lúc <b>23h cùng ngày</b>.</p>
          </li>
        </ol>

        <aside className="mc-side">
          <h2 className="mc-side-title"><Ticket size={17} aria-hidden="true"/>Vé của bạn</h2>
          {/* Có vé mới (nạp đủ mốc sau lần tạo thẻ trước) thì hiện vé mới; lần tạo trước ghi kèm bên dưới. */}
          <div className={`mc-ticket${state?.maxOvr ? ' is-on' : state?.normalUsed ? ' is-used' : ''}`}>
            <b>Vé tạo thẻ</b>
            <span>{!state ? '…' : state.maxOvr ? `OVR tối đa ${state.maxOvr}` : state.normalUsed ? usedText(state.normalUsed) : `Chưa có · cần ${money(MYCARD_STEP_FC)} FC`}</span>
            {state?.maxOvr && state.normalUsed ? <small>Lần trước: {usedText(state.normalUsed).toLowerCase()}</small> : null}
          </div>
          <div className={`mc-ticket is-gold${state?.universalUsed ? ' is-used' : state?.universal ? ' is-on' : ''}`}>
            <b><Crown size={14} aria-hidden="true"/>Vé vạn năng</b>
            <span>{!state ? '…' : state.universalUsed ? usedText(state.universalUsed) : state.universal ? 'Không giới hạn OVR' : 'Dành cho hạng Luxury trở lên'}</span>
          </div>
          <div className="mc-notes">
            <h2><Info size={16} aria-hidden="true"/>Lưu ý</h2>
            <ul>
              <li>Đặc quyền từ <b>Luxury</b> trở lên sẽ nhận được <b>1 vé vạn năng</b> (không giới hạn OVR khi tạo thẻ).</li>
              <li>Thẻ <b>không thể giao dịch</b> và <b>mở ra từ gói</b>, không hiện lên BXH và có <b>BP = 0</b> ở mọi cấp.</li>
              <li>Thẻ có thể dùng để đá <b>GLXH</b>.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  </section>;
}
