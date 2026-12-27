// Mùa kỷ niệm TFC VIP (202612250008_fco_anniv_names.sql): người chơi gửi tên cầu thủ muốn có trong mùa thẻ, mỗi lần 1 người, không giới hạn số người.
export type AnnivName = { id: number; name: string; at: number };
export type AnnivState = { enabled: boolean; total: number; names: AnnivName[] };
export type AnnivAdminRow = AnnivName & { user: string; coach: string | null; login: string; email: string | null; same: number };
export type AnnivAdminState = { enabled: boolean; total: number; people: number; players: number; matched: number; rows: AnnivAdminRow[] };

export const ANNIV_NAME_MAX = 40;
export const annivClean = (value: string) => value.normalize('NFC').replace(/\s+/g, ' ').trim();
/** Lỗi của tên đang nhập (máy chủ kiểm tra lại y như vậy); '' = gửi được. */
export function annivNameError(value: string, sent: readonly AnnivName[] = []) {
  const name = annivClean(value);
  if (/[,;/|]/.test(name)) return 'Mỗi lần chỉ nhập 1 cầu thủ. Gửi xong rồi nhập người tiếp theo.';
  if ([...name].length < 2 || [...name].length > ANNIV_NAME_MAX) return `Tên cầu thủ từ 2 đến ${ANNIV_NAME_MAX} ký tự.`;
  if (/[<>]/.test(name) || /^[ -@[-`{-~]*$/.test(name)) return 'Tên cầu thủ chưa hợp lệ.';
  if (sent.some(n => n.name.toLowerCase() === name.toLowerCase())) return 'Bạn đã gửi cầu thủ này rồi.';
  return '';
}
