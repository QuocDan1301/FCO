import { useState } from 'react';
import LinkGmail from './LinkGmail';
import ClubLogoPicker from './ClubLogoPicker';
import { clubLogoUrl } from './club-logo';
import { AlertTriangle, CalendarCheck, CalendarDays, Crown, IdCard, Lock, Mail, PencilLine, Settings2, Sparkles, UserRound, X } from 'lucide-react';
import RenameCoach from './RenameCoach';
import type { RenameInfo } from './wallet';
import { isLegacyEmail, maskEmail } from './account-identity';
import { NAME_EFFECTS, avatarEffectClass, isImperialEffect, isLuxuryEffect, isRoyalEffect, isSupremeEffect, nameEffectClass } from './name-effects';
import { IMPERIAL_TAX_DISCOUNT, PROTECT_TIER_BONUS, IMPERIAL_TOPUP_FC, LUXURY_TOPUP_FC, PREMIUM_TOPUP_FC, ROYAL_TAX_DISCOUNT, ROYAL_TOPUP_FC, SUPREME_TAX_DISCOUNT, SUPREME_TOPUP_FC } from './market';
import type { NameEffect } from './name-effects';
import type { Profile, Save } from './game';
import { ACCOUNT_TIERS, GENDERS, MONTH_DAYS, TIER_FOREVER, accountTierOf, pad, paidTier, playedDays } from './profile';
import type { AccountTier } from './profile';

// Thông tin HLV (bấm avatar trên thanh trên cùng): ID = tên đăng nhập, giới tính và sinh nhật (ngày/tháng, không năm) do người chơi
// tự chọn và lưu trong bản lưu (Save.profile), ngày bắt đầu chơi = ngày tạo tài khoản, loại tài khoản (Classic / Premium) do admin đặt trên máy chủ, không phải gói thành viên trong Shop.
// Giới tính / sinh nhật chỉ lưu được một lần (người dùng yêu cầu 2026-11-11): mục đã lưu không sửa được, máy chủ cũng giữ giá trị cũ
// (fco_inv_merge, migration 202611110002). Chỉ mục còn trống mới chọn được, phải chọn đủ rồi xác nhận mới lưu.
const dateText = (ms: number) => new Date(ms).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
const genderLabel = (id: string | undefined) => GENDERS.find(g => g.id === id)?.label;

// effect: hiệu ứng avatar + tên đang dùng (chỉ Premium); onEffect gửi lựa chọn lên máy chủ (null = tắt).
type Props = { save: Save; accountId?: string; accountEmail?: string | null; club?: string | null; onClub?: (club: string | null) => Promise<boolean> | boolean; joined?: number | null; tier?: AccountTier | null; effect?: NameEffect | null;
  // Con trỏ chuột theo hiệu ứng: đang bật? và hàm bật / tắt (lưu trên máy này).
  cursorOn?: boolean; onCursor?: (on: boolean) => void; onEffect?: (effect: NameEffect | null) => Promise<boolean> | boolean;
  // Đổi tên HLV (chỉ khi online): loadRename lấy phí / thời gian chờ, onRename gửi tên mới (true = đã đổi).
  loadRename?: () => Promise<RenameInfo>; onRename?: (name: string) => Promise<boolean>; onSave: (profile: Profile) => void; onSettings: () => void; onClose: () => void };

// Lưới chọn hiệu ứng avatar + tên (mở từ nút "Hiệu ứng" trong ô tên / avatar HLV). Classic: khoá hết, gợi ý liên hệ admin.
// luxury: hạng Luxury (dùng được cả nhóm hiệu ứng Luxury); Premium thấy nhóm Luxury bị khoá.
// royal: hạng Royal (nạp đủ 100.000 FC) mở thêm nhóm hiệu ứng độc quyền Royal; hạng khác thấy nhóm này bị khoá.
// supreme: hạng Supreme (nạp đủ 200.000 FC, 202612100017_fco_supreme.sql) mở mọi nhóm, kể cả 4 hiệu ứng khung cánh độc quyền Supreme.
// imperial: hạng Imperial (nạp đủ 500.000 FC, 202612230004_fco_imperial.sql) mở thêm 4 hiệu ứng khung rồng; hạng khác thấy nhóm này bị khoá.
// Người gọi truyền supreme = true cho cả tài khoản Imperial (Imperial dùng được mọi hiệu ứng của hạng dưới).
export function EffectPicker({ premium, luxury = false, royal = false, supreme = false, imperial = false, shown, initials, busy, onPick }: { premium: boolean; luxury?: boolean; royal?: boolean; supreme?: boolean; imperial?: boolean; shown: NameEffect | null; initials: string; busy: boolean; onPick: (fx: NameEffect | null) => void }) {
  const card = (fx: (typeof NAME_EFFECTS)[number]) => {
    const open = fx.imperial ? imperial : fx.supreme ? supreme || imperial : fx.royal ? royal || supreme || imperial : fx.luxury ? luxury || royal || supreme || imperial : premium;
    return <button type="button" key={fx.id} className={`profile-effect${fx.imperial ? ' is-imperial' : fx.supreme ? ' is-supreme' : fx.royal ? ' is-royal' : fx.luxury ? ' is-luxury' : ''}`} aria-pressed={shown === fx.id} disabled={!open || busy} onClick={() => onPick(fx.id)}>
      {fx.luxury && <span className="fx-lux-tag">LUXURY</span>}
      {fx.royal && <span className="fx-lux-tag fx-royal-tag">ROYAL</span>}
      {fx.supreme && <span className="fx-lux-tag fx-supreme-tag">SUPREME</span>}
      {fx.imperial && <span className="fx-lux-tag fx-imperial-tag">IMPERIAL</span>}
      <span className={`fx-preview${avatarEffectClass(fx.id)}`}>{open ? initials : <Lock size={13}/>}</span>
      <b className={nameEffectClass(fx.id).trim()}>{fx.name}</b><small>{fx.description}</small>
    </button>;
  };
  return <>
    <p>{premium ? 'Chọn hiệu ứng hiện ở avatar, bảng thông tin và tên của bạn trên BXH.' : `Dành cho tài khoản Premium: nạp đủ ${PREMIUM_TOPUP_FC.toLocaleString('vi-VN')} FC là tự lên.`}{premium && !luxury && !royal ? ` Nhóm Luxury dành cho tài khoản Luxury (nạp đủ ${LUXURY_TOPUP_FC.toLocaleString('vi-VN')} FC).` : ''}{royal || supreme ? '' : ` Nhóm Royal độc quyền cho HLV đã nạp đủ ${ROYAL_TOPUP_FC.toLocaleString('vi-VN')} FC.`}{supreme ? '' : ` Nhóm Supreme độc quyền cho HLV đã nạp đủ ${SUPREME_TOPUP_FC.toLocaleString('vi-VN')} FC.`}{imperial ? '' : ` Nhóm Imperial độc quyền cho HLV đã nạp đủ ${IMPERIAL_TOPUP_FC.toLocaleString('vi-VN')} FC.`}</p>
    <div className="profile-effect-grid">
      <button type="button" className="profile-effect" aria-pressed={premium && !shown} disabled={!premium || busy} onClick={() => onPick(null)}>
        <span className="fx-preview">{initials}</span><b>Không hiệu ứng</b><small>Avatar và tên thường</small>
      </button>
      {NAME_EFFECTS.filter(fx => !fx.luxury && !fx.royal && !fx.supreme && !fx.imperial).map(card)}
      <p className="profile-effect-group">Hiệu ứng Luxury</p>
      {NAME_EFFECTS.filter(fx => fx.luxury).map(card)}
      <p className="profile-effect-group is-royal">Độc quyền Royal</p>
      {NAME_EFFECTS.filter(fx => fx.royal).map(card)}
      <p className="profile-effect-group is-supreme">Độc quyền Supreme</p>
      {NAME_EFFECTS.filter(fx => fx.supreme).map(card)}
      <p className="profile-effect-group is-imperial">Độc quyền Imperial</p>
      {NAME_EFFECTS.filter(fx => fx.imperial).map(card)}
    </div>
  </>;
}

export default function ProfileCard({ save, accountId, accountEmail = null, club = null, onClub, joined, tier: tierId, effect = null, cursorOn = true, onCursor, onEffect, loadRename, onRename, onSave, onSettings, onClose }: Props) {
  const [renaming, setRenaming] = useState(false);
  const profile = save.profile ?? {};
  const needGender = !profile.gender, needBirthday = !profile.birthday;
  const [gender, setGender] = useState('');
  const [day, setDay] = useState(0);
  const [month, setMonth] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const tier = { id: accountTierOf(tierId), name: ACCOUNT_TIERS[accountTierOf(tierId)] };
  // Imperial đứng trên Supreme nên supreme = true cho cả hai (mọi chỗ "từ Supreme trở lên" dùng chung), imperial riêng cho phần độc quyền.
  const imperial = tier.id === 'imperial';
  const premium = paidTier(tier.id), luxury = tier.id === 'luxury', royal = tier.id === 'royal', supreme = tier.id === 'supreme' || imperial;
  // Hiệu ứng đang hiện (khớp fco_name_effect, 202612230004_fco_imperial.sql): hạng tài khoản phải từ hạng của hiệu ứng trở lên
  // (Imperial 4 › Supreme 3 › Royal 2 › Luxury 1 › Premium 0); không đủ hạng thì coi như không có hiệu ứng.
  const need = isImperialEffect(effect) ? 4 : isSupremeEffect(effect) ? 3 : isRoyalEffect(effect) ? 2 : isLuxuryEffect(effect) ? 1 : 0;
  const have = imperial ? 4 : supreme ? 3 : royal ? 2 : luxury ? 1 : premium ? 0 : -1;
  const shown = have >= need ? effect : null;
  const [effectBusy, setEffectBusy] = useState(false);
  const pickEffect = async (next: NameEffect | null) => {
    if (!onEffect || effectBusy || next === shown) return;
    setEffectBusy(true);
    try { await onEffect(next); } finally { setEffectBusy(false); }
  };
  const initials = (accountId ?? 'HLV').slice(0, 3).toUpperCase();
  const [fxOpen, setFxOpen] = useState(false);
  const fxName = NAME_EFFECTS.find(fx => fx.id === shown)?.name ?? 'Không hiệu ứng';
  const maxDay = month ? MONTH_DAYS[month - 1] : 31;
  const birthday = day && month && day <= maxDay ? `${pad(day)}-${pad(month)}` : null;
  const ready = (!needGender || !!gender) && (!needBirthday || !!birthday);
  const pending: Profile = { ...(needGender && gender ? { gender: gender as NonNullable<Profile['gender']> } : {}), ...(needBirthday && birthday ? { birthday } : {}) };
  const locked = <small className="profile-locked"><Lock size={11}/>Đã lưu</small>;
  return <div className="profile-card">
    <div className="modal-heading"><h2>Thông tin HLV</h2><button className="icon-button" aria-label="Đóng thông tin" onClick={onClose}><X/></button></div>
    <div className="profile-hero">
      <span className={`profile-avatar is-${tier.id}${avatarEffectClass(shown)}`} aria-hidden="true">{clubLogoUrl(club) ? <img className="profile-avatar-club" src={clubLogoUrl(club)!} alt=""/> : initials}</span>
      <div><b className={nameEffectClass(shown).trim() || undefined}>{accountId ?? 'Huấn luyện viên'}</b><span className={`profile-tier is-${tier.id}`}><Crown size={13}/>{tier.name}</span></div>
      {/* Nút hiệu ứng avatar + tên ngay trong ô HLV: bấm để mở / đóng lưới chọn. */}
      <button type="button" className="profile-fx-button" aria-expanded={fxOpen} aria-controls="profile-effects" onClick={() => setFxOpen(o => !o)}
        title={premium ? 'Chọn hiệu ứng avatar và tên' : 'Hiệu ứng avatar và tên dành cho tài khoản Premium'}>
        {premium ? <Sparkles size={16}/> : <Lock size={15}/>}<span>Hiệu ứng<small>{premium ? fxName : 'Premium'}</small></span>
      </button>
    </div>
    {fxOpen && <section id="profile-effects" className="profile-effects is-pop" aria-label="Hiệu ứng avatar và tên">
      <EffectPicker premium={premium} luxury={luxury} royal={royal} supreme={supreme} imperial={imperial} shown={shown} initials={initials} busy={effectBusy} onPick={fx => void pickEffect(fx)}/>
      {premium && onCursor && <label className="profile-fx-cursor">
        <input type="checkbox" checked={cursorOn} onChange={e => onCursor(e.target.checked)}/>
        <span><b>Con trỏ chuột theo hiệu ứng</b><small>{shown ? 'Mũi chuột đổi màu theo hiệu ứng đang dùng' : 'Chọn một hiệu ứng để đổi màu mũi chuột'}</small></span>
      </label>}
    </section>}
    <dl className="profile-rows">
      <div><dt><IdCard size={15}/>Tên HLV</dt><dd>{accountId ?? '—'}{loadRename && onRename && !renaming && <button type="button" className="profile-rename-open" onClick={() => setRenaming(true)}><PencilLine size={13}/>Đổi tên</button>}</dd></div>
      {renaming && loadRename && onRename && <div className="profile-rename-wrap"><RenameCoach current={accountId ?? ''} load={loadRename} onRename={onRename} onClose={() => setRenaming(false)}/></div>}
      <div><dt><UserRound size={15}/>Giới tính</dt><dd>{needGender
        ? <select aria-label="Giới tính" value={gender} disabled={confirming} onChange={e => setGender(e.target.value)}><option value="">Chọn</option>{GENDERS.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
        : <>{genderLabel(profile.gender)}{locked}</>}</dd></div>
      <div><dt><CalendarDays size={15}/>Sinh nhật</dt><dd>{needBirthday
        ? <span className="profile-birthday">
            <select aria-label="Ngày sinh" value={day} disabled={confirming} onChange={e => setDay(Number(e.target.value))}><option value={0}>Ngày</option>{Array.from({ length: maxDay }, (_, i) => <option key={i + 1} value={i + 1}>{pad(i + 1)}</option>)}</select>
            <select aria-label="Tháng sinh" value={month} disabled={confirming} onChange={e => { const m = Number(e.target.value); setMonth(m); if (m && day > MONTH_DAYS[m - 1]) setDay(0); }}><option value={0}>Tháng</option>{MONTH_DAYS.map((_, i) => <option key={i + 1} value={i + 1}>Tháng {i + 1}</option>)}</select>
          </span>
        : <>{profile.birthday!.replace('-', '/')}{locked}</>}</dd></div>
      <div><dt><CalendarDays size={15}/>Bắt đầu chơi</dt><dd>{joined ? dateText(joined) : '—'}</dd></div>
      <div><dt><CalendarCheck size={15}/>Đã chơi</dt><dd>{joined ? `${playedDays(joined).toLocaleString('vi-VN')} ngày` : '—'}</dd></div>
      {/* Gmail đã gắn với tài khoản (che bớt). Tài khoản cũ đăng nhập bằng tên thì không có dòng này mà có ô Liên kết Gmail bên dưới. */}
      {accountEmail && !isLegacyEmail(accountEmail) && <div><dt><Mail size={15}/>Gmail</dt><dd>{maskEmail(accountEmail)}<small className="profile-locked">Đã liên kết</small></dd></div>}
      <div><dt><Crown size={15}/>Loại tài khoản</dt><dd>{tier.name}{imperial ? <small className="profile-tier-until"> · vĩnh viễn · giảm {IMPERIAL_TAX_DISCOUNT}% thuế bán · +{PROTECT_TIER_BONUS.imperial} lượt bảo vệ nâng cấp mỗi ngày · khung rồng độc quyền</small> : supreme ? <small className="profile-tier-until"> · vĩnh viễn · giảm {SUPREME_TAX_DISCOUNT}% thuế bán · +{PROTECT_TIER_BONUS.supreme} lượt bảo vệ nâng cấp mỗi ngày · hiệu ứng khung cánh độc quyền</small> : null}{royal ? <small className="profile-tier-until"> · vĩnh viễn · giảm {ROYAL_TAX_DISCOUNT}% thuế bán · +{PROTECT_TIER_BONUS.royal} lượt bảo vệ nâng cấp mỗi ngày · hiệu ứng độc quyền</small> : null}{!royal && !supreme && premium ? (() => {
        // Premium / Luxury vĩnh viễn từ 202612100018_fco_tier_permanent.sql (máy chủ gửi hạn null → TIER_FOREVER); hạn cũ còn sót thì vẫn ghi ngày.
        const until = luxury ? save.luxuryUntil : save.premiumUntil;
        return <small className="profile-tier-until"> · {!until || until >= TIER_FOREVER ? 'vĩnh viễn' : `hết hạn ${new Date(until).toLocaleDateString('vi-VN')}`} · giảm {luxury ? 75 : 65}% thuế bán · +{luxury ? PROTECT_TIER_BONUS.luxury : PROTECT_TIER_BONUS.premium} lượt bảo vệ nâng cấp mỗi ngày</small>;
      })() : null}</dd></div>
    </dl>
    {onClub && <ClubLogoPicker value={club} onChoose={onClub}/>}
    <LinkGmail email={accountEmail}/>
    {(needGender || needBirthday)
      ? <p className="profile-hint">Giới tính và sinh nhật chỉ lưu được một lần, hãy chọn đúng trước khi lưu.</p>
      : <p className="profile-note">Thông tin đã lưu và không thể thay đổi.</p>}
    <div className="profile-actions">
      <button className="secondary-button" onClick={onSettings}><Settings2 size={15}/>Cài đặt trò chơi</button>
      {(needGender || needBirthday) && <button className="primary-button" onClick={() => setConfirming(true)} disabled={!ready}>Lưu thông tin</button>}
    </div>
    {/* Cảnh báo trước khi lưu: thông tin chỉ lưu được một lần. */}
    {confirming && <div className="profile-warning-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="profile-warning-title" aria-describedby="profile-warning-text"
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setConfirming(false); } }}>
      <div className="profile-warning">
        <span className="profile-warning-icon" aria-hidden="true"><AlertTriangle size={26}/></span>
        <h3 id="profile-warning-title">Không thể thay đổi sau khi lưu</h3>
        <p id="profile-warning-text">Giới tính và sinh nhật chỉ lưu được <b>một lần</b>. Sau khi bấm lưu, bạn sẽ <b>không sửa được nữa</b>. Hãy kiểm tra kỹ:</p>
        <ul>
          {pending.gender && <li><span>Giới tính</span><b>{genderLabel(pending.gender)}</b></li>}
          {pending.birthday && <li><span>Sinh nhật</span><b>{pending.birthday.replace('-', '/')}</b></li>}
        </ul>
        <div className="profile-warning-actions">
          <button type="button" className="secondary-button" autoFocus onClick={() => setConfirming(false)}>Quay lại kiểm tra</button>
          <button type="button" className="primary-button profile-warning-save" onClick={() => { onSave(pending); setConfirming(false); }}>Tôi hiểu, lưu</button>
        </div>
      </div>
    </div>}  </div>;
}
