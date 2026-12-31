import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowRight, Eye, EyeOff, SkipForward } from 'lucide-react';
import App from './App';
import { accountClient, accountError, saveRemote } from './account-client';
import { newResetState, resetPassword } from './password-reset';
import { renameProblem } from './RenameCoach';
import { walletMessage } from './wallet-state';
import { CloudSaveStore } from './cloud-save';
import { STORAGE_KEY } from './game';
import { asset } from './asset';
import { clearAccountCache, loginIdentity, normalizeGmail } from './account-identity';
import DeleteAccountDialog from './DeleteAccountDialog';
import { deleteAccount } from './account-deletion';
import { useMaintenance } from './maintenance';
import { OTHER_DEVICE_EVENT, OTHER_DEVICE_MESSAGE, takeOtherDevice } from './session-guard';
import { ACCOUNT_PAUSED_MESSAGE, maintenanceBlocks, maintenanceText } from './maintenance-state';
import type { MaintenanceState } from './maintenance-state';
import ZaloIcon from './ZaloIcon';
import VerifyGate from './VerifyGate';
import { verifyBlocks } from './account-verify';
import { ZALO_GROUP } from './config';
import { TERMS_VERSION, TermsDialog } from './Terms';
import { clearPinOk, introPending, introSeenThisLoad, isPinOk, lockText, markIntroSeen, markPinOk, pinSet, pinStatus, pinVerify, setIntroPending, touchPinOk } from './second-pin';
import { IntroVideo, LogoLoading, PinPad, PressAnyKey } from './SecondPin';
import './account.css';

function AccountFrame({ children }: { children: ReactNode }) {
  return <main className="account-screen" data-ui="account"><img className="account-background" src={asset('/assets/login-background.webp')} alt="" aria-hidden="true"/><div className="account-layout">
    <header className="account-brand"><img src={asset('/assets/tfc-vip-logo.webp')} alt=""/><strong>TFC VIP</strong><span>Tài khoản huấn luyện viên</span>
      {/* Nhóm Zalo cộng đồng (người dùng 2026-11-14): hỏi đáp / hỗ trợ khi chưa vào được game, vd. không nhận được mã Gmail. */}
      <a className="account-zalo" href={ZALO_GROUP} target="_blank" rel="noopener noreferrer" aria-label="Nhóm Zalo cộng đồng" title="Tham gia nhóm Zalo"><ZaloIcon size={30}/><span>Nhóm Zalo</span></a></header>
    <section className="account-intro"><h1>Đội bóng của bạn.<br/> Trên mọi thiết bị.</h1><p>Đăng nhập để tiếp tục hành trình mở thẻ, xây đội hình và nâng cấp cầu thủ.</p><dl><div><dt>Kho cầu thủ riêng</dt><dd>Tài khoản mới bắt đầu với kho cầu thủ trống.</dd></div><div><dt>Tiến trình theo bạn</dt><dd>Kho thẻ, BP, FC và vật phẩm được lưu cùng tài khoản.</dd></div></dl><small>Dự án giả lập của người hâm mộ. Không có thanh toán bằng tiền thật.</small></section>
    <section className="account-panel">{children}</section>
  </div></main>;
}

// Đăng nhập / đăng ký bằng Gmail + mã xác nhận 6 số / quên mật khẩu (2026-11-11, migration 202611110016).
// Tài khoản cũ vẫn đăng nhập bằng tên đăng nhập. Mã do Supabase gửi qua SMTP riêng (mẫu email có {{ .Token }}).
type Mode = 'login' | 'register' | 'verify' | 'forgot' | 'reset';
const RESEND_SECONDS = 60;
// Mail không về (2026-12-05, migration 202612050004_fco_signup_mail.sql): nhật ký Brevo cho thấy mọi Gmail có thật đều nhận được mail;
// lỗi thật là Gmail gõ nhầm (không tồn tại) và game báo "đã gửi" khi Supabase không gửi gì (Gmail đã xác nhận / chưa có tài khoản).
// Hỏi trạng thái Gmail trước khi gửi để báo đúng; máy chủ chưa chạy migration thì trả null và game làm như cũ.
type GmailStatus = 'invalid' | 'none' | 'unconfirmed' | 'confirmed';
const MAIL_HINT = 'Mail từ "FCO VIP" thường tới trong 1 phút. Không thấy thì xem Spam / Quảng cáo, hoặc gõ FCO VIP vào ô tìm kiếm của Gmail.';

function AccountForm({ maintenance, onHold }: { maintenance: MaintenanceState | null; onHold: (hold: boolean) => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [identifier, setIdentifier] = useState('');
  const [gmail, setGmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [agree, setAgree] = useState(false);   // đồng ý Điều khoản dịch vụ (bắt buộc khi đăng ký)
  const [terms, setTerms] = useState(false);
  const submitting = useRef(false);
  const resetState = useRef(newResetState());
  const [codeOk, setCodeOk] = useState(false);   // mã đặt lại mật khẩu đã được nhận, chỉ còn bước đổi mật khẩu
  const configured = !!accountClient;
  // Bảo trì: chỉ còn đăng nhập (admin vẫn phải vào được để tắt), không mở đăng ký.
  const closed = !!maintenance?.enabled;
  useEffect(() => { if (closed && mode !== 'login') { setMode('login'); setError(''); setMessage(''); } }, [closed]);
  useEffect(() => { if (cooldown <= 0) return; const t = window.setTimeout(() => setCooldown(c => c - 1), 1000); return () => clearTimeout(t); }, [cooldown]);
  const changeMode = (next: Mode) => { setMode(next); setError(''); setMessage(''); setPassword(''); setConfirmation(''); setCode(''); };
  const sentTo = (email: string, next: Mode, text: string) => { setGmail(email); setMode(next); setCode(''); setCooldown(RESEND_SECONDS); setMessage(text); setError(''); };

  async function run(task: () => Promise<void>) {
    if (!accountClient || submitting.current) return;
    setError(''); setMessage('');
    submitting.current = true; setBusy(true);
    try { await task(); }
    catch (error) { setError(error instanceof Error && !('code' in error) ? error.message : accountError(error)); }
    finally { submitting.current = false; setBusy(false); }
  }
  const client = () => accountClient!;
  const gmailStatus = async (email: string): Promise<GmailStatus | null> => {
    const { data, error } = await client().rpc('fco_gmail_status', { p_email: email });
    return !error && typeof data === 'string' ? data as GmailStatus : null;
  };
  const noAccount = (email: string) => new Error(`${email} chưa có tài khoản nào — có thể Gmail bị gõ nhầm. Kiểm tra lại từng chữ, hoặc bấm Đăng ký.`);
  const toLogin = (email: string, text: string) => { setMode('login'); setIdentifier(email); setPassword(''); setConfirmation(''); setCode(''); setError(''); setMessage(text); };
  const alreadyConfirmed = (email: string) => toLogin(email, `${email} đã xác nhận xong, không cần mã nữa. Đăng nhập bằng mật khẩu đã đặt; quên mật khẩu thì bấm "Quên mật khẩu?".`);

  const login = () => run(async () => {
    const email = loginIdentity(identifier);
    setIntroPending(true);
    const { error } = await client().auth.signInWithPassword({ email, password });
    if (error) setIntroPending(false);
    // Gmail chưa nhập mã xác nhận: chuyển sang ô nhập mã, KHÔNG tự gửi mã mới (mã mới làm mã trong mail mất hiệu lực).
    if (error && ((error as { code?: string }).code === 'email_not_confirmed' || /email not confirmed/i.test(error.message))) {
      setGmail(email); setMode('verify'); setCode(''); setCooldown(0); setError('');
      setMessage(`Gmail ${email} chưa xác nhận. Nhập mã 6 số trong mail mới nhất (xem cả Spam / Quảng cáo), hoặc bấm "Gửi lại mã".`);
      return;
    }
    if (error) throw error;
  });

  const register = () => run(async () => {
    if (!name.trim()) throw new Error('Hãy nhập tên huấn luyện viên.');
    // Tên HLV: cùng luật với đổi tên (3–24 ký tự, ký tự cho phép, không trùng HLV khác — migration 202611160005); máy chủ chặn lại lần nữa.
    const coach = name.trim().replace(/\s+/g, ' ');
    const bad = renameProblem(coach, '');
    if (bad) throw new Error(bad);
    const email = normalizeGmail(gmail);
    if (password !== confirmation) throw new Error('Mật khẩu nhập lại chưa khớp.');
    if (!agree) throw new Error('Hãy đọc và đồng ý với Điều khoản dịch vụ để tạo tài khoản.');
    // Gmail đã xác nhận: báo luôn (Supabase không gửi mail cho Gmail đã xác nhận, game cũ lại báo "đã gửi lại mã").
    if (await gmailStatus(email) === 'confirmed') throw new Error('Gmail này đã có tài khoản. Hãy đăng nhập, hoặc dùng "Quên mật khẩu".');
    // fco_signup_prepare: kiểm tra tên như fco_name_available; tên đang bị chính người này giữ bằng một Gmail gõ nhầm (chưa xác nhận,
    // cùng mật khẩu) thì máy chủ xoá tài khoản gõ nhầm để đăng ký lại bằng Gmail đúng. Máy chủ chưa có hàm thì dùng hàm cũ.
    let check = await client().rpc('fco_signup_prepare', { p_name: coach, p_email: email, p_password: password });
    if (check.error) check = await client().rpc('fco_name_available', { p_name: coach, p_email: email });
    if (check.data === 'FCO_NAME_PENDING') throw new Error('Tên này đang chờ một Gmail khác xác nhận. Nếu lần trước bạn gõ nhầm Gmail, hãy nhập ĐÚNG mật khẩu đã đặt lần đó để lấy lại tên; không thì chọn tên khác.');
    if (!check.error && typeof check.data === 'string' && check.data !== 'ok') throw new Error(walletMessage(new Error(check.data)));
    // Ghi phiên bản điều khoản người chơi đã đồng ý vào hồ sơ tài khoản (user metadata).
    const { data, error } = await client().auth.signUp({ email, password, options: { data: { display_name: coach, terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() } } });
    // Trigger chặn tên trùng / không hợp lệ: Supabase chỉ trả lỗi chung "Database error saving new user".
    if (error && /database error saving new user/i.test(error.message)) throw new Error('Tên huấn luyện viên này đã có người dùng hoặc không hợp lệ. Hãy chọn tên khác.');
    if (error) throw error;
    if (data.session) return; // Máy chủ chưa bật xác nhận email: vào game luôn.
    // Gmail đã có tài khoản (Supabase không báo lỗi để chống dò email): identities rỗng.
    // Gmail đã đăng ký trước đó (Supabase không nói rõ đã xác nhận hay chưa): gửi lại mã và mở ô nhập mã cho trường hợp chưa xác nhận.
    if (data.user && data.user.identities?.length === 0) {
      const again = await client().auth.resend({ type: 'signup', email });
      if (again.error) throw new Error('Gmail này đã có tài khoản. Hãy đăng nhập, hoặc dùng "Quên mật khẩu".');
      sentTo(email, 'verify', `Gmail này đã đăng ký nhưng chưa xác nhận. Đã gửi lại mã 6 số tới ${email}. ${MAIL_HINT}`);
      return;
    }
    sentTo(email, 'verify', `Đã gửi mã 6 số tới ${email} — kiểm tra kỹ địa chỉ này, gõ nhầm thì mail không bao giờ tới (bấm Đăng ký, nhập lại Gmail đúng với cùng tên và mật khẩu). ${MAIL_HINT}`);
  });

  const verify = () => run(async () => {
    const email = normalizeGmail(gmail);
    setIntroPending(true);
    const { error } = await client().auth.verifyOtp({ email, token: code.trim(), type: 'signup' });
    if (error) {
      setIntroPending(false);
      const status = await gmailStatus(email);
      if (status === 'confirmed') return alreadyConfirmed(email);
      if (status === 'none') throw noAccount(email);
      throw error;
    }
  });

  const forgot = () => run(async () => {
    if (!gmail.includes('@')) throw new Error('Tài khoản tên đăng nhập cũ (không có Gmail) không tự đặt lại mật khẩu được. Hãy nhắn quản trị game qua nhóm Zalo.');
    const email = normalizeGmail(gmail);
    // Gmail chưa có tài khoản: Supabase trả thành công mà không gửi gì — báo rõ thay vì để người chơi chờ mail.
    if (await gmailStatus(email) === 'none') throw noAccount(email);
    const { error } = await client().auth.resetPasswordForEmail(email);
    if (error) throw error;
    sentTo(email, 'reset', `Đã gửi mã đặt lại mật khẩu tới ${email}. ${MAIL_HINT}`);
  });

  // Đặt lại mật khẩu: nhập mã (đăng nhập tạm) rồi đổi mật khẩu; giữ màn này tới khi đổi xong mới vào game.
  // Mã chỉ dùng được một lần: mã đã nhận mà bước đổi mật khẩu lỗi thì giữ phiên tạm, bấm lại chỉ làm tiếp bước đổi mật khẩu (src/password-reset.ts).
  const reset = () => run(async () => {
    if (password !== confirmation) throw new Error('Mật khẩu nhập lại chưa khớp.');
    if (password.length < 8) throw new Error('Mật khẩu mới cần ít nhất 8 ký tự.');
    onHold(true);
    setIntroPending(true);
    try {
      await resetPassword(client().auth, { email: gmail, code: code.trim(), password }, resetState.current);
      resetState.current = newResetState(); setCodeOk(false); onHold(false);
    } catch (error) {
      setIntroPending(false);
      setCodeOk(resetState.current.verified);
      if (!resetState.current.verified) onHold(false);
      throw error;
    }
  });
  // Rời màn Đặt mật khẩu mới khi mã đã nhận mà chưa đổi xong: bỏ phiên tạm, không để vào thẳng game.
  useEffect(() => {
    if (mode === 'reset' || !codeOk) return;
    void run(async () => { resetState.current = newResetState(); setCodeOk(false); await client().auth.signOut({ scope: 'local' }).catch(() => {}); onHold(false); });
  }, [mode, codeOk]);

  const resend = () => run(async () => {
    const email = normalizeGmail(gmail);
    const status = await gmailStatus(email);
    if (status === 'none') throw noAccount(email);
    // Gửi lại mã xác nhận cho Gmail đã xác nhận: Supabase không gửi gì → đưa về đăng nhập.
    if (status === 'confirmed' && mode !== 'reset') return alreadyConfirmed(email);
    const { error } = mode === 'reset' ? await client().auth.resetPasswordForEmail(email) : await client().auth.resend({ type: 'signup', email });
    if (error) throw error;
    setGmail(email); setCooldown(RESEND_SECONDS); setMessage(`Đã gửi lại mã tới ${email}. Chỉ mã trong mail MỚI NHẤT dùng được. ${MAIL_HINT}`);
  });

  const submit = (event: FormEvent) => { event.preventDefault(); void ({ login, register, verify, forgot, reset }[mode])(); };
  const passwordField = (label: string, auto: string, id = 'account-password') => <label htmlFor={id}>{label}<span className="account-password"><input id={id} name="password" type={visible ? 'text' : 'password'} autoComplete={auto} minLength={mode === 'login' ? undefined : 8} maxLength={72} required value={password} onChange={e => setPassword(e.target.value)}/><button type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>;
  const confirmField = <label htmlFor="account-confirmation">Nhập lại mật khẩu<input id="account-confirmation" name="confirmation" type={visible ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} value={confirmation} onChange={e => setConfirmation(e.target.value)}/></label>;
  const codeField = <label htmlFor="account-code">Mã xác nhận (6 số)<input id="account-code" className="account-code" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6,10}" maxLength={10} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))}/></label>;
  const gmailField = <label htmlFor="account-gmail">Gmail<input id="account-gmail" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required maxLength={254} placeholder="tenban@gmail.com" value={gmail} onChange={e => setGmail(e.target.value)}/></label>;
  const termsLink = <button type="button" className="terms-link" onClick={e => { e.preventDefault(); setTerms(true); }}>Điều khoản dịch vụ</button>;
  const titles: Record<Mode, [string, string]> = {
    login: ['Trở lại sân cỏ', 'Đăng nhập bằng Gmail. Tài khoản cũ vẫn dùng tên đăng nhập như trước.'],
    register: ['Tạo tài khoản mới', 'Đăng ký bằng Gmail. Mã xác nhận 6 số sẽ được gửi về Gmail của bạn.'],
    verify: ['Xác nhận Gmail', 'Nhập mã 6 số trong mail gửi tới Gmail để mở tài khoản.'],
    forgot: ['Quên mật khẩu', 'Nhập Gmail đã đăng ký để nhận mã đặt lại mật khẩu.'],
    reset: ['Đặt mật khẩu mới', 'Nhập mã 6 số trong Gmail và mật khẩu mới.'],
  };
  const button: Record<Mode, string> = { login: 'Đăng nhập', register: 'Tạo tài khoản', verify: 'Xác nhận', forgot: 'Gửi mã', reset: 'Đổi mật khẩu' };
  return <AccountFrame><div className="account-tabs" aria-label="Tài khoản"><button type="button" aria-pressed={mode === 'login'} disabled={busy} onClick={() => changeMode('login')}>Đăng nhập</button>{!closed && <button type="button" aria-pressed={mode === 'register' || mode === 'verify'} disabled={busy} onClick={() => changeMode('register')}>Đăng ký</button>}</div>
    <h2>{titles[mode][0]}</h2><p>{titles[mode][1]}</p>
    {closed && <p className="account-maintenance" role="status"><b>Game đang bảo trì</b>{maintenanceText(maintenance)}</p>}
    {!configured && <p className="account-notice" role="status">Máy chủ tài khoản chưa được kết nối. Hãy thử lại sau.</p>}
    <form onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy || !configured}>
        {mode === 'login' && <><label htmlFor="account-username">Gmail hoặc tên đăng nhập<input id="account-username" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={254} value={identifier} onChange={e => setIdentifier(e.target.value)}/></label>{passwordField('Mật khẩu', 'current-password')}</>}
        {mode === 'register' && <><label htmlFor="account-name">Tên huấn luyện viên<input id="account-name" name="name" autoComplete="nickname" required minLength={3} maxLength={24} value={name} onChange={e => setName(e.target.value)}/></label>{gmailField}<small>Chỉ nhận địa chỉ @gmail.com. Mỗi Gmail một tài khoản.</small>{passwordField('Mật khẩu', 'new-password')}<small>Dùng ít nhất 8 ký tự.</small>{confirmField}<label className="account-agree"><input type="checkbox" name="agree" required checked={agree} onChange={e => setAgree(e.target.checked)}/><span>Tôi đã đọc và đồng ý với {termsLink}</span></label></>}
        {mode === 'verify' && <>{gmailField}{codeField}</>}
        {mode === 'forgot' && gmailField}
        {mode === 'reset' && <>{codeOk ? <p className="account-notice" role="status">Mã xác nhận đã đúng, không cần nhập lại. Chỉ còn bước đổi mật khẩu.</p> : codeField}{passwordField('Mật khẩu mới', 'new-password')}{confirmField}</>}
        <button className="account-primary" type="submit">{busy ? 'Đang xử lý…' : button[mode]}<ArrowRight size={18}/></button>
        {(mode === 'verify' || (mode === 'reset' && !codeOk)) && <button type="button" className="account-guest" disabled={busy || cooldown > 0 || !gmail.trim()} onClick={() => void resend()}>{cooldown > 0 ? `Gửi lại mã sau ${cooldown} giây` : 'Gửi lại mã'}</button>}
        {mode === 'login' && <button type="button" className="account-guest" disabled={busy} onClick={() => { changeMode('forgot'); if (identifier.includes('@')) setGmail(identifier); }}>Quên mật khẩu?</button>}
        {/* Đã đăng ký nhưng lỡ đóng màn nhập mã: vào thẳng ô nhập mã (không gửi mã mới). */}
        {(mode === 'login' || mode === 'register') && !closed && <button type="button" className="account-guest" disabled={busy} onClick={() => { const g = mode === 'login' && identifier.includes('@') ? identifier : gmail; changeMode('verify'); setGmail(g); setMessage('Nhập Gmail đã đăng ký và mã 6 số trong mail mới nhất. Chưa có mã thì bấm "Gửi lại mã".'); }}>Đã đăng ký? Nhập mã xác nhận</button>}
        {(mode === 'forgot' || mode === 'reset' || mode === 'verify') && <button type="button" className="account-guest" disabled={busy} onClick={() => changeMode('login')}>Quay lại đăng nhập</button>}
      </fieldset>
      {error && <p className="account-error" role="alert">{error}</p>}{message && <p className="account-notice" role="status">{message}</p>}
    </form>
    {mode === 'login' && <p className="account-terms-note">Bằng việc đăng nhập, bạn đồng ý với {termsLink}.</p>}
    {terms && <TermsDialog onClose={() => setTerms(false)}/>}
    {mode === 'forgot' && <p className="account-footnote">Tài khoản cũ đăng ký bằng tên đăng nhập (chưa liên kết Gmail): liên hệ quản trị game để đặt lại mật khẩu.</p>}
  </AccountFrame>;
}

const coachName = (user: User) => typeof user.user_metadata.display_name === 'string' ? user.user_metadata.display_name : user.email?.split('@')[0] ?? 'HLV';

function SavedGame({ user, maintenance, onSignOut, onDeleted }: { user: User; maintenance: MaintenanceState | null; onSignOut: () => Promise<void>; onDeleted: () => void }) {
  const [store, setStore] = useState<CloudSaveStore | null>(null);
  const [revision, render] = useState(0);
  const [generation, remount] = useState(0);
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const name = coachName(user);
  useEffect(() => {
    const next = new CloudSaveStore(`${STORAGE_KEY}:account:${user.id}`, saveRemote(user.id), localStorage);
    const unsubscribe = next.subscribe(() => render(value => value + 1));
    setStore(next);
    void next.initialize().catch(() => {});
    const refresh = () => { if (document.visibilityState === 'visible') void next.refresh(); };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const beforeUnload = (event: BeforeUnloadEvent) => { if (next.status !== 'saved') { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => { next.dispose(); unsubscribe(); clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('beforeunload', beforeUnload); };
  }, [user.id]);
  void revision;
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true); setError('');
    try { if (store) await store.flush(); await onSignOut(); }
    catch { setError('Chưa đăng xuất được. Hãy đồng bộ tiến trình và kiểm tra kết nối rồi thử lại.'); }
    finally { setSigningOut(false); }
  }
  async function removeAccount(password: string) {
    const client = accountClient;
    if (!client || !user.email) throw new Error('Không đọc được tài khoản. Hãy đăng nhập lại.');
    await deleteAccount({
      async authenticate(value) {
        const { data, error } = await client.auth.signInWithPassword({ email: user.email!, password: value });
        if (error) throw new Error(accountError(error));
        return data.user.id;
      },
      async remove() {
        const { data, error } = await client.rpc('fco_delete_account').abortSignal(AbortSignal.timeout(20000));
        if (error?.message.includes('FCO_REAUTH_REQUIRED')) throw new Error('Hãy nhập lại mật khẩu để xác nhận xóa tài khoản.');
        if (error) throw new Error('Chưa xóa được tài khoản. Kiểm tra kết nối rồi thử lại.');
        return data?.deleted === true;
      },
    }, user.id, password);
    store?.dispose();
    try { clearAccountCache(localStorage, `${STORAGE_KEY}:account:${user.id}`); } catch { /* The server account has already been deleted. */ }
    try { await client.auth.signOut({ scope: 'local' }); } finally { onDeleted(); }
  }
  const deleteDialog = deleteOpen && <DeleteAccountDialog name={name} onClose={() => setDeleteOpen(false)} onDelete={removeAccount}/>;
  function backup() {
    if (!store) return;
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([store.backup()], { type: 'application/json' }));
    link.href = url; link.download = `fco-save-${user.id}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  // Tài khoản bị admin tạm dừng: popup chặn, game không chạy phía sau (hết nhạc, hết gửi lên máy chủ); bỏ tạm dừng thì tự mở lại.
  if (maintenance?.paused) return <main className="account-screen account-paused-screen" data-ui="account"><img className="account-background" src={asset('/assets/login-background.webp')} alt="" aria-hidden="true"/><div className="account-paused" role="alertdialog" aria-modal="true" aria-labelledby="account-paused-title"><h2 id="account-paused-title">{ACCOUNT_PAUSED_MESSAGE}</h2>{error && <p role="alert" className="account-error">{error}</p>}<button className="account-guest" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button></div></main>;
  // Màn bảo trì nằm trong SavedGame để bản lưu vẫn đồng bộ nốt phần vừa chơi; hết bảo trì thì game tự mở lại từ bản lưu.
  // Tài khoản chưa nhập mã xác nhận (202612100020) mà đang ở trong game (vd. admin vừa bật bắt buộc): gỡ game, hiện popup nhập mã; đăng xuất thì đồng bộ tiến trình trước.
  if (!maintenanceBlocks(maintenance) && verifyBlocks(maintenance)) return <VerifyGate name={name} onSignOut={async () => { if (store) await store.flush(); await onSignOut(); }}/>;
  if (maintenanceBlocks(maintenance)) return <AccountFrame><h2>Game đang bảo trì</h2><p>{maintenanceText(maintenance)}</p><p className="account-maintenance-note">Tiến trình của bạn vẫn được giữ. Game sẽ tự mở lại khi bảo trì xong, không cần tải lại trang.</p>{error && <p role="alert" className="account-error">{error}</p>}<button className="account-guest" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button></AccountFrame>;
  // Lỗi kết nối khi đã có dữ liệu: vẫn chơi tiếp (lưu trên máy, tự gửi lại), chỉ chặn khi chưa tải được lần đầu hoặc xung đột hai máy.
  const blocked = !store || store.status === 'loading' || store.status === 'conflict' || (store.status === 'error' && !store.ready);
  if (blocked) return <>{deleteDialog}<AccountFrame><h2>{store?.status === 'conflict' ? 'Có hai bản tiến trình' : store?.status === 'error' ? 'Chưa kết nối được' : 'Đang tải kho thẻ…'}</h2><p>{store?.error || 'Đang lấy dữ liệu mới nhất của tài khoản. Vui lòng chờ.'}</p>{store && store.status !== 'loading' && <div className="account-recovery"><button className="account-primary" onClick={() => void store.initialize().catch(() => {})}>Thử đồng bộ lại</button><button onClick={backup}>Tải bản sao trên máy này</button>{store.status === 'conflict' && <><p>Nạp bản máy chủ sẽ thay tiến trình đang mở. Bản trên máy này được giữ thêm trong bản sao lưu.</p><button onClick={() => void store.useCloudCopy().then(() => remount(value => value + 1)).catch(error => setError((error as Error).message))}>Nạp bản mới từ máy chủ</button></>}</div>}{error && <p role="alert" className="account-error">{error}</p>}<button className="account-guest" onClick={() => void onSignOut().catch(() => setError('Không đăng xuất được. Hãy thử lại.'))}>Đăng xuất, giữ bản lưu trên máy</button><button className="account-guest account-delete-link" onClick={() => setDeleteOpen(true)}>Xóa tài khoản</button></AccountFrame></>;
  return <>{deleteDialog}<App key={`${user.id}:${generation}`} online storage={store} storageKey={store.key} accountName={name} accountEmail={user.email ?? null} joined={Date.parse(user.created_at) || null} syncStatus={store.status === 'saving' ? 'Đang đồng bộ…' : store.status === 'error' ? 'Mất kết nối · đang thử lại' : 'Đã đồng bộ'} onLogout={() => void signOut()} signingOut={signingOut} onDeleteAccount={() => setDeleteOpen(true)}/>{maintenance?.enabled && <div className="maintenance-badge" role="status">Đang bảo trì · chỉ admin vào được</div>}{error && <div className="account-floating-error" role="alert">{error}<button onClick={() => setError('')}>Đóng</button></div>}</>;
}

// Màn chờ vào game (người dùng 2026-12-05): intro (vừa bấm Đăng nhập, hoặc lần đầu trong mỗi lần tải trang) rồi bảng mật khẩu cấp 2 —
// chưa có thì tạo (nhập 2 lần); đã nhập đúng và chưa off quá 5 giờ thì xem intro xong vào thẳng game.
// Chưa qua bước này thì chưa dựng SavedGame (chưa tải kho / chưa gửi gì lên máy chủ). Máy chủ chưa có hàm (chưa chạy migration
// 202612050005_fco_second_pin.sql) thì cho vào thẳng.
function EntryGate({ user }: { user: User }) {
  // Cần xem intro: vừa bấm Đăng nhập, hoặc lần đầu trong lần tải trang này. Thứ tự (người dùng 2026-12-05): video chạy hết →
  // "Nhấn phím bất kì" → bảng mật khẩu cấp 2 hiện trên khung cuối của video; mật khẩu còn hạn (chưa off quá 5 giờ) thì nhấn xong vào game.
  const [withVideo] = useState(() => introPending() || !introSeenThisLoad());
  const [phase, setPhase] = useState<'video' | 'loading' | 'press' | 'pin'>(withVideo ? 'video' : 'pin');
  // Vừa bấm Đăng nhập / vừa đăng ký (xác nhận Gmail) / đặt lại mật khẩu: KHÔNG có nút Bỏ qua, phải xem hết video (người dùng 2026-12-05).
  // Chỉ khi tải lại trang lúc đang đăng nhập mới được bỏ qua. Cờ intro chỉ xoá khi video đã hết nên cổng có dựng lại vẫn giữ đúng.
  const [mustWatch] = useState(() => introPending());
  const [mode, setMode] = useState<'verify' | 'create' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [, rerender] = useState(0);
  const enter = () => { markPinOk(user.id); rerender(n => n + 1); window.dispatchEvent(new Event('fco-pin-ok')); };
  // Chỉ đánh dấu "đã xem intro" khi video đã hết / bị bỏ qua — không đánh dấu lúc dựng: cổng có bị gỡ rồi dựng lại giữa chừng thì vẫn chiếu.
  const seen = () => { markIntroSeen(); setIntroPending(false); };
  useEffect(() => { if (phase !== 'video') seen(); }, [phase]);
  // Nhấn phím sau video (hoặc Bỏ qua): mật khẩu còn hạn thì vào game, chưa thì hiện bảng mật khẩu cấp 2.
  const proceed = () => {
    seen();
    if (isPinOk(user.id)) { window.dispatchEvent(new Event('fco-pin-ok')); return; }
    setPhase('pin');
  };
  const load = () => {
    setError(''); setBusy(true);
    pinStatus().then(status => {
      if (!status) { enter(); return; }
      setMode(status.set ? 'verify' : 'create');
      setLockedUntil(status.lockedUntil && status.lockedUntil > Date.now() ? status.lockedUntil : null);
    }).catch(e => setError(accountError(e))).finally(() => setBusy(false));
  };
  useEffect(() => { if (phase === 'pin') load(); }, [phase]);
  // Hết giờ khoá thì mở lại bàn phím.
  useEffect(() => { if (!lockedUntil) return; const t = setTimeout(() => { setLockedUntil(null); setError(''); }, Math.max(0, lockedUntil - Date.now()) + 500); return () => clearTimeout(t); }, [lockedUntil]);
  const submit = async (pin: string) => {
    setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'create') {
        try { await pinSet(pin); enter(); }
        catch (e) {
          if ((e as Error).message !== 'FCO_PIN_EXISTS') throw e;
          setMode('verify'); setNotice('Tài khoản này đã có mật khẩu cấp 2. Hãy nhập mật khẩu đã tạo.');
        }
        return;
      }
      const r = await pinVerify(pin);
      if (r.ok) { enter(); return; }
      if (r.lockedUntil) { setLockedUntil(r.lockedUntil); setError(lockText(r.lockedUntil)); return; }
      setError(`Sai mật khẩu cấp 2. Còn ${r.left ?? 0} lần thử, sai 5 lần sẽ bị khoá 15 phút.`);
    } catch (e) { setError(e instanceof Error && !('code' in e) ? e.message : accountError(e)); }
    finally { setBusy(false); }
  };
  const signOut = () => { clearPinOk(); void accountClient?.auth.signOut({ scope: 'local' }); };
  const help = <>Quên mật khẩu cấp 2? Nhắn quản trị qua <a href={ZALO_GROUP} target="_blank" rel="noopener noreferrer">nhóm Zalo</a> để được xoá, rồi tạo lại.</>;
  // Bảng mật khẩu kiểu FC Online, không quay về khung màn đăng nhập. Video luôn là con đầu tiên (không bị dựng lại khi đổi bước).
  return <>
    {/* Vừa đăng nhập / đăng ký: hết video → logo đang tải ~3 giây → nhấn phím bất kì (tải lại trang thì không có bước logo). */}
    {withVideo && <IntroVideo onEnded={() => setPhase(p => (p === 'video' ? (mustWatch ? 'loading' : 'press') : p))}/>}
    {phase === 'loading' && <LogoLoading onDone={() => setPhase(p => (p === 'loading' ? 'press' : p))}/>}
    {phase === 'video' && !mustWatch && <button type="button" className="intro-skip" onClick={proceed}>Bỏ qua<SkipForward size={16}/></button>}
    {phase === 'press' && <PressAnyKey onPress={proceed}/>}
    {phase === 'pin' && <PinPad mode={mode} busy={busy} error={error || (lockedUntil ? lockText(lockedUntil) : '')} notice={notice} locked={!!lockedUntil}
      onSubmit={pin => void submit(pin)} onSignOut={signOut} onRetry={load} help={help} overVideo={withVideo}/>}
  </>;
}

export default function AccountApp() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!accountClient);
  // Vừa bị out vì tài khoản đăng nhập trên thiết bị khác (1 tài khoản – 1 thiết bị, src/session-guard.ts): hiện lý do ở màn đăng nhập.
  const [error, setError] = useState(takeOtherDevice);
  const { state: maintenance, checked } = useMaintenance(user?.id ?? null);
  // Đặt lại mật khẩu: nhập mã làm phát sinh phiên đăng nhập trước khi kịp đổi mật khẩu; giữ màn đăng nhập tới khi đổi xong.
  const hold = useRef(false);
  const held = useRef<User | null | undefined>(undefined);
  const holdSession = (value: boolean) => {
    hold.current = value;
    if (!value && held.current !== undefined) { const next = held.current; held.current = undefined; setUser(next); }
  };
  useEffect(() => {
    const client = accountClient;
    if (!client) return;
    let active = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (hold.current) { held.current = session?.user ?? null; return; }
      if (_event === 'SIGNED_IN') setError('');
      if (!session) clearPinOk();   // đăng xuất / bị out: lần sau phải nhập lại mật khẩu cấp 2
      setUser(session?.user ?? null); setLoading(false);
    });
    const kicked = () => { setError(takeOtherDevice() || OTHER_DEVICE_MESSAGE); };
    window.addEventListener(OTHER_DEVICE_EVENT, kicked);
    const pinOk = () => setUser(u => (u ? { ...u } : u));   // EntryGate vừa cho vào: vẽ lại để mở game
    window.addEventListener('fco-pin-ok', pinOk);
    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setError(accountError(error));
      setUser(data.session?.user ?? null); setLoading(false);
    }).catch(() => { if (active) { setError('Không đọc được phiên đăng nhập. Hãy tải lại trang.'); setLoading(false); } });
    return () => { active = false; subscription.unsubscribe(); window.removeEventListener(OTHER_DEVICE_EVENT, kicked); window.removeEventListener('fco-pin-ok', pinOk); };
  }, []);
  // Mật khẩu cấp 2 hết hạn khi off quá 5 giờ (người dùng 2026-12-05): đang mở game và tab đang hiện thì ghi giờ online mỗi phút,
  // ẩn tab / rời trang thì ghi lần cuối. Quay lại (hiện tab, máy thức dậy) mà đã quá 5 giờ → gỡ game, hiện lại bảng mật khẩu cấp 2.
  const uid = user?.id ?? null;
  const pinWasOk = useRef(false);
  useEffect(() => {
    if (!uid) return;
    pinWasOk.current = isPinOk(uid);
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const ok = touchPinOk(uid);
      if (!ok && pinWasOk.current) setUser(u => (u ? { ...u } : u));
      pinWasOk.current = ok;
    };
    const leave = () => { if (document.visibilityState !== 'visible' && pinWasOk.current) pinWasOk.current = touchPinOk(uid); };
    const unload = () => { if (pinWasOk.current) touchPinOk(uid); };
    const timer = window.setInterval(check, 60_000);
    const onVisible = () => { check(); leave(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    window.addEventListener('pagehide', unload);
    window.addEventListener('fco-pin-ok', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', check); window.removeEventListener('pagehide', unload); window.removeEventListener('fco-pin-ok', check); };
  }, [uid]);
  if (loading) return <AccountFrame><h2>Đang kiểm tra đăng nhập…</h2><p>Vui lòng chờ trong giây lát.</p></AccountFrame>;
  // Chờ kiểm tra bảo trì xong mới mở game (tối đa vài giây; lỗi thì vẫn mở), kẻo người chơi thấy game lóe lên rồi bị đưa ra.
  if (user && !checked) return <AccountFrame><h2>Đang kiểm tra đăng nhập…</h2><p>Vui lòng chờ trong giây lát.</p></AccountFrame>;
  // Mỗi lần tải trang / vừa bấm Đăng nhập: intro → mật khẩu cấp 2 (đã nhập đúng, chưa off quá 5 giờ thì sau intro vào thẳng game).
  // Đang bảo trì / tài khoản bị tạm dừng (người dùng 2026-12-10): người chơi vào thẳng màn bảo trì, không chiếu intro, không hỏi mật khẩu cấp 2.
  // Cờ intro chưa bị đánh dấu nên hết bảo trì (màn tự mở lại, không cần tải trang) vẫn đi qua intro → mật khẩu cấp 2 như thường. Admin (bypass) không bị chặn nên vẫn thấy intro.
  const closedForUser = maintenanceBlocks(maintenance) || !!maintenance?.paused;
  // Chưa nhập mã xác nhận tài khoản (người dùng 2026-12-10): popup nhập mã hiện ngay sau đăng nhập, trước intro / mật khẩu cấp 2.
  if (user && !closedForUser && (!isPinOk(user.id) || !introSeenThisLoad())) return verifyBlocks(maintenance)
    ? <VerifyGate key={user.id} name={coachName(user)} onSignOut={async () => { const result = await accountClient!.auth.signOut({ scope: 'local' }); if (result.error) throw result.error; }}/>
    : <EntryGate key={user.id} user={user}/>;
  if (user) return <SavedGame user={user} maintenance={maintenance} onDeleted={() => { setUser(null); setError('Đã xóa tài khoản và tiến trình trên máy chủ.'); }} onSignOut={async () => { const result = await accountClient!.auth.signOut({ scope: 'local' }); if (result.error) throw result.error; }}/ >;
  // Không còn chế độ khách (2026-11-07): phải đăng nhập mới vào game.
  return <>{error && <div className="account-floating-error" role="alert">{error}</div>}<AccountForm maintenance={maintenance} onHold={holdSession}/></>;
}
