// Bảng Cài đặt (ngăn kéo bên phải, App.Modal className settings-drawer). Người dùng 2026-12-23: "tinh chỉnh lại toàn bộ giao diện, đối với mở thẻ và
// đập thẻ thì sẽ cho lựa chọn bản giảm lag riêng" → chia nhóm Hiệu năng / Âm thanh / Hiển thị / Tài khoản / Thông tin, công tắc gạt thay ô đánh dấu,
// và HAI lựa chọn riêng "Đầy đủ | Giảm lag": Mở thẻ (Save.light) và Đập thẻ (Save.lightUpgrade). Kiểu ở src/settings-panel.css.
// Cùng ngày, kèm ảnh dòng "Mở thẻ": "bỏ dòng mô tả bên dưới tất cả" → mỗi mục chỉ còn tên; lời giải thích chuyển thành chú thích khi rê chuột (title),
// không hiện thành dòng chữ. Đừng thêm lại dòng mô tả dưới tên mục.
import type { ReactNode } from 'react';
import { ArrowBigUp, ChevronRight, CircleHelp, Coins, FileText, Gauge, LogOut, Monitor, PackageOpen, PackagePlus, Shield, Volume2, X } from 'lucide-react';
import ChangePassword from './ChangePassword';
import type { MusicType } from './BackgroundMusic';

export type SettingKey = 'sound' | 'reduced' | 'quick' | 'light' | 'lightUpgrade' | 'pitchCards';
// Mở thẻ có BA bản (người dùng 2026-12-23: "Thêm bản mở thẻ giảm lag trung bình là bản mở thẻ đường hầm 3d cũ"): full = video dựng sẵn,
// medium = đường hầm 3D (three.js) không video — Save.open3d, light = đường hầm 2D — Save.light (light thắng open3d).
export type OpenMode = 'full' | 'medium' | 'light';
export const openModeOf = (flags: { light?: boolean; open3d?: boolean }): OpenMode => flags.light ? 'light' : flags.open3d ? 'medium' : 'full';
export const nextOpenMode = (mode: OpenMode): OpenMode => mode === 'full' ? 'medium' : mode === 'medium' ? 'light' : 'full';
const OPEN_MODES: { value: OpenMode; text: string; note: string }[] = [
  { value: 'full', text: 'Đầy đủ', note: 'Đường hầm và sân khấu dựng bằng video.' },
  { value: 'medium', text: 'Trung bình', note: 'Đường hầm 3D cũ, không tải và không phát video.' },
  { value: 'light', text: 'Giảm lag', note: 'Đường hầm 2D nhẹ, không phát video hầm và sân khấu.' },
];

type Props = {
  flags: Partial<Record<SettingKey | 'open3d', boolean>>;
  audioEnabled: boolean;
  onSetting: (key: SettingKey, value: boolean) => void;
  onOpenMode: (mode: OpenMode) => void;
  musicOn: boolean; setMusicOn: (on: boolean) => void;
  themeMusic: boolean; setThemeMusic: (on: boolean) => void;
  musicType: MusicType; onMusicType: (type: MusicType) => void;
  coachName?: string | null; syncStatus?: string;
  signingOut?: boolean; onLogout?: () => void; onDeleteAccount?: () => void;
  onAdmin?: () => void; onPackAdmin?: () => void; onHelp: () => void; onTerms: () => void;
  onClose: () => void;
};

function Group({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return <section className="st-group"><h3>{icon}<span>{title}</span></h3><div className="st-card">{children}</div></section>;
}

// Chọn một trong hai bản. Dùng nút + aria-pressed (không phải radio) để bấm lại bản đang chọn không làm gì và đọc màn hình nói rõ bản nào đang bật.
function Choice<T extends string>({ label, value, options, disabled, onChange }: { label: string; value: T; options: { value: T; text: string; note?: string }[]; disabled?: boolean; onChange: (value: T) => void }) {
  return <span className="st-choice" role="group" aria-label={label}>{options.map(o => <button key={o.value} type="button" title={o.note} disabled={disabled} aria-pressed={o.value === value} onClick={() => { if (o.value !== value) onChange(o.value); }}>{o.text}</button>)}</span>;
}

const MODES = [{ value: 'full' as const, text: 'Đầy đủ' }, { value: 'light' as const, text: 'Giảm lag' }];

export default function SettingsPanel(props: Props) {
  const { flags, audioEnabled, onSetting, musicOn, setMusicOn, themeMusic, setThemeMusic, musicType, onMusicType, coachName, syncStatus, signingOut, onLogout, onDeleteAccount } = props;
  const toggle = (key: SettingKey, title: string, description: string, disabled = false) => <label className="setting-row" data-key={key} title={description}>
    <span><b>{title}</b></span>
    <input className="st-switch" type="checkbox" role="switch" disabled={disabled} checked={!disabled && !!flags[key]} onChange={e => onSetting(key, e.target.checked)}/>
  </label>;
  const openMode = openModeOf(flags);
  const mode = (key: 'lightUpgrade', icon: ReactNode, title: string, full: string, light: string) => <div className="setting-row st-mode" data-key={key} title={flags[key] ? light : full}>
    <span><b>{icon}{title}</b></span>
    <Choice label={`${title}: chọn bản hiệu ứng`} value={flags[key] ? 'light' : 'full'} options={MODES} onChange={v => onSetting(key, v === 'light')}/>
  </div>;
  return <div className="settings-panel">
    <div className="modal-heading"><h2>Cài đặt trò chơi</h2><button className="icon-button" aria-label="Đóng cài đặt" onClick={props.onClose}><X/></button></div>

    <Group icon={<Gauge size={15}/>} title="Hiệu năng">
      <div className="setting-row st-mode" data-key="light" title={OPEN_MODES.find(m => m.value === openMode)!.note}>
        <span><b><PackageOpen size={15}/>Mở thẻ</b></span>
        <Choice label="Mở thẻ: chọn bản hiệu ứng" value={openMode} options={OPEN_MODES} onChange={props.onOpenMode}/>
      </div>
      {mode('lightUpgrade', <ArrowBigUp size={15}/>, 'Đập thẻ', 'Sân khấu video theo từng mức thẻ.', 'Sân khấu vẽ sẵn, không tải và không phát video nền.')}
      {toggle('quick', 'Mở thẻ nhanh', 'Rút hoạt cảnh từ khoảng 10 giây xuống 3,5 giây.')}
      {toggle('reduced', 'Giảm chuyển động', 'Bỏ hoạt cảnh dài, khói và hạt sáng chuyển động trong cả trò chơi.')}
    </Group>

    <Group icon={<Volume2 size={15}/>} title="Âm thanh">
      {toggle('sound', 'Âm thanh', audioEnabled ? 'Âm thanh điện tử khi mở gói và nâng cấp.' : 'Âm thanh đã tắt trong phiên bản này.', !audioEnabled)}
      <label className="setting-row" title="Bật để phát nhạc trong trò chơi; tự tạm dừng ở Penalty, trận GLXH và khi đập thẻ có nhạc riêng."><span><b>Nhạc nền</b></span><input className="st-switch" type="checkbox" role="switch" aria-label="Bật nhạc nền" checked={musicOn} onChange={e => setMusicOn(e.target.checked)}/></label>
      <label className="setting-row" title="Nhạc nền BLUE LOCK. Tắt để về nhạc gốc theo Loại nhạc nền."><span><b>Nhạc chủ đề</b></span><input className="st-switch" type="checkbox" role="switch" aria-label="Nhạc chủ đề" checked={themeMusic} onChange={e => setThemeMusic(e.target.checked)}/></label>
      <div className="setting-row st-mode" title={themeMusic ? 'Dùng khi tắt Nhạc chủ đề.' : 'Chọn loại nhạc phát trong trò chơi.'}><span><b>Loại nhạc nền</b></span>
        <Choice label="Loại nhạc nền" value={musicType} disabled={themeMusic} options={[{ value: 'instrumental', text: 'Không lời' }, { value: 'vocals', text: 'Có lời' }]} onChange={onMusicType}/></div>
    </Group>

    <Group icon={<Monitor size={15}/>} title="Hiển thị">
      {toggle('pitchCards', 'Khung mùa trên sân', 'Cầu thủ trên sân Đội hình hiện thẻ có khung mùa thay vì chỉ ảnh mặt. Miniface đã đổi vẫn hiện trên thẻ.')}
    </Group>

    {coachName && <Group icon={<Shield size={15}/>} title="Tài khoản">
      <div className="account-settings"><i className="st-avatar" aria-hidden="true">{coachName.trim().slice(0, 2).toUpperCase()}</i><div><strong>{coachName}</strong><small role="status">{syncStatus}</small></div>{onLogout && <button disabled={signingOut} onClick={onLogout}><LogOut/>{signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>}</div>
      <ChangePassword admin={!!props.onAdmin}/>
      <p className="storage-notice">Tiến trình được đồng bộ cùng tài khoản. Hãy chờ trạng thái Đã đồng bộ trước khi đóng trang hoặc chuyển thiết bị.</p>
    </Group>}

    <Group icon={<CircleHelp size={15}/>} title="Thông tin">
      {props.onAdmin && <button className="settings-help" onClick={props.onAdmin}><Coins size={17}/>Quản trị FC · mở trang quản trị riêng<ChevronRight size={16}/></button>}
      <button className="settings-help" onClick={props.onHelp}><CircleHelp size={17}/>Thông tin & nguồn ảnh<ChevronRight size={16}/></button>
      <button className="settings-help" onClick={props.onTerms}><FileText size={17}/>Điều khoản dịch vụ<ChevronRight size={16}/></button>
      {props.onPackAdmin && <button className="settings-help" onClick={props.onPackAdmin}><PackagePlus size={17}/>Quản trị gói · chỉ máy dev<ChevronRight size={16}/></button>}
    </Group>

    {onDeleteAccount && <div className="account-danger-zone"><h3>Xóa tài khoản</h3><p>Xóa vĩnh viễn tài khoản cùng toàn bộ kho thẻ và tiến trình.</p><button disabled={signingOut} onClick={onDeleteAccount}>Xóa tài khoản</button></div>}
  </div>;
}
