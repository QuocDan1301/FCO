// Sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-10; máy chủ: supabase/migrations/202612100021_fco_mycard.sql).
// Nạp tích luỹ trong đợt 10.000 FC → vé tạo thẻ OVR (+1) tối đa 130; mỗi 10.000 FC thêm +2 OVR, tối đa 136. Luxury trở lên có thêm vé vạn năng (cũng tối đa 136 từ 2026-12-26, 202612260017).
// Nạp vượt 40.000 FC thì sang vòng mới (người dùng 2026-12-31, 202612310002): mỗi vòng đủ giữ 1 vé 136, phần dư tính vào vòng sau.
export const MYCARD_STEP_FC = 10_000;
export const MYCARD_BASE_OVR = 130;
export const MYCARD_MAX_OVR = 136;
export const MYCARD_OVR_STEP = 2;
// Các mốc trên thanh tích luỹ: 10k → 130, 20k → 132, 30k → 134, 40k → 136.
export const MYCARD_MILESTONES = Array.from({ length: (MYCARD_MAX_OVR - MYCARD_BASE_OVR) / MYCARD_OVR_STEP + 1 }, (_, i) => ({ fc: (i + 1) * MYCARD_STEP_FC, ovr: MYCARD_BASE_OVR + i * MYCARD_OVR_STEP }));
export const MYCARD_GOAL_FC = MYCARD_MILESTONES[MYCARD_MILESTONES.length - 1].fc;

export type MycardUse = { ovr: number | null; at: number } | null;
// resetAt (202612160014): lúc admin bấm "Đã tạo thẻ" gần nhất — thanh tích luỹ tính nạp lại từ đó (null = chưa tạo thẻ nào).
// fc = FC còn dùng được (đã trừ các vòng đã tạo thẻ). round / cards / usedFc không có = máy chủ chưa chạy 202612310002: chỉ một vé, tạo thẻ xong thanh về 0.
export type MycardState = {
  round?: number; cards?: number; usedFc?: number;
  fc: number; maxOvr: number | null; tier: string; universal: boolean;
  normalUsed: MycardUse; universalUsed: MycardUse; startsAt: number; endsAt: number | null; resetAt?: number | null;
  teamColor?: boolean;   // máy chủ đã nhận team color (202612250004)
  requests?: MycardRequest[];   // không có = máy chủ chưa chạy 202612250003 (chỉ gửi qua Zalo như trước)
};

// Thông tin thẻ người chơi điền ngay trên trang (202612250003): mỗi loại vé một bản, gửi không trừ lượt — admin bấm "Đã tạo thẻ" mới trừ.
export type MycardKind = 'normal' | 'universal';
export type MycardInfo = { name: string; ovr: number; pos: string; season: string; gold: string; note: string; club?: string; nation?: string };   // club / nation = team color (202612250004)
export type MycardRequest = MycardInfo & { id: number; kind: MycardKind; status: 'pending' | 'returned' | 'done'; reason: string; at: number; photo: boolean };
export const MYCARD_KIND_NAME: Record<MycardKind, string> = { normal: 'Vé tạo thẻ', universal: 'Vé vạn năng' };
export const MYCARD_POSITIONS = ['ST', 'CF', 'LW', 'RW', 'CAM', 'LM', 'RM', 'CM', 'CDM', 'LWB', 'RWB', 'LB', 'RB', 'CB', 'GK'];
// Mùa chưa mở tạo thẻ riêng (người dùng 2026-12-25: BLUE LOCK). Mở lại thì bỏ khỏi danh sách.
export const MYCARD_LOCKED_SEASONS: ReadonlySet<string> = new Set(['bluelock']);
export const MYCARD_NAME_MAX = 24, MYCARD_NOTE_MAX = 200, MYCARD_OVR_MIN = 60;
type Tickets = Pick<MycardState, 'maxOvr' | 'universal' | 'universalUsed' | 'requests'>;
// Loại vé còn lượt. Vé thường có thể có nhiều vé (mycardNormalTickets), dùng lần lượt từng vé.
export const mycardKinds = (s: Tickets): MycardKind[] => [...(s.maxOvr !== null ? ['normal' as const] : []), ...(s.universal && !s.universalUsed ? ['universal' as const] : [])];
// Thông tin đang mở (chờ admin / cần sửa) của một loại vé còn lượt.
export const mycardOpenRequest = (s: Tickets, kind: MycardKind) => mycardKinds(s).includes(kind) ? s.requests?.find(r => r.kind === kind && r.status !== 'done') ?? null : null;
export const mycardOvrMax = (s: Tickets, kind: MycardKind) => kind === 'normal' ? s.maxOvr ?? MYCARD_MAX_OVR : MYCARD_MAX_OVR;
// Máy chủ chưa có hai ô team color (chưa chạy 202612250004) thì ghi vào dòng đầu của ghi chú để admin vẫn đọc được; mở lại để sửa thì tách ra.
const TEAM_NOTE = /^Team color: (.+?) · ([^\n]+)(?:\n([\s\S]*))?$/;
export const mycardNoteJoin = (team: string, note: string) => `Team color: ${team}${note ? `\n${note}` : ''}`.slice(0, MYCARD_NOTE_MAX);
export const mycardNoteSplit = (note: string) => { const m = note.match(TEAM_NOTE); return m ? { club: m[1], nation: m[2], note: m[3] ?? '' } : null; };
// Lỗi đầu tiên của mẫu thông tin (giống fco_mycard_submit); null = gửi được.
export function mycardInfoError(info: MycardInfo, maxOvr: number, hasPhoto: boolean, teamColor = false): string | null {
  const name = info.name.trim();
  if (!hasPhoto) return 'Chọn ảnh mini face.';
  if (!name) return 'Nhập tên trên thẻ.';
  if (name.length > MYCARD_NAME_MAX) return `Tên trên thẻ tối đa ${MYCARD_NAME_MAX} ký tự.`;
  if (!MYCARD_POSITIONS.includes(info.pos)) return 'Chọn vị trí.';
  if (!Number.isInteger(info.ovr) || info.ovr < MYCARD_OVR_MIN || info.ovr > maxOvr) return `OVR phải từ ${MYCARD_OVR_MIN} đến ${maxOvr}.`;
  if (!info.season) return 'Chọn mùa thẻ.';
  if (MYCARD_LOCKED_SEASONS.has(info.season)) return 'Mùa này chưa mở tạo thẻ. Hãy chọn mùa khác.';
  if (!info.gold) return 'Chọn chỉ số ẩn vàng.';
  if (teamColor && !info.club) return 'Chọn team color CLB.';
  if (teamColor && !info.nation) return 'Chọn team color quốc gia.';
  if (info.note.trim().length > MYCARD_NOTE_MAX) return `Ghi chú tối đa ${MYCARD_NOTE_MAX} ký tự.`;
  return null;
}

// Giống fco_mycard_max_ovr phía máy chủ.
export const mycardMaxOvr = (fc: number) => fc < MYCARD_STEP_FC ? null : Math.min(MYCARD_MAX_OVR, MYCARD_BASE_OVR + MYCARD_OVR_STEP * (Math.floor(fc / MYCARD_STEP_FC) - 1));
// Mốc kế tiếp chưa đạt (null = đã tối đa).
export const mycardNext = (fc: number) => MYCARD_MILESTONES.find(m => fc < m.fc) ?? null;
// Phần thanh tô màu (0–1): các mốc cách đều nhau.
export const mycardProgress = (fc: number) => Math.max(0, Math.min(1, fc / MYCARD_GOAL_FC));
// Vòng đang nạp: no = số thứ tự, full = số vòng đã đủ 40.000 FC chưa tạo thẻ (mỗi vòng 1 vé 136), fc / maxOvr = của riêng vòng này. Máy chủ cũ: một vòng duy nhất.
export const mycardRound = (s: Pick<MycardState, 'fc' | 'round'>) => {
  const rounds = s.round !== undefined, full = rounds ? Math.floor(s.fc / MYCARD_GOAL_FC) : 0, fc = s.fc - full * MYCARD_GOAL_FC;
  return { no: s.round ?? 1, rounds, full, fc, maxOvr: mycardMaxOvr(fc) };
};
export const mycardNormalTickets = (s: Pick<MycardState, 'fc' | 'round'>) => { const r = mycardRound(s); return r.full + (r.maxOvr !== null ? 1 : 0); };
// Tổng lượt tạo thẻ còn lại, kể cả vé vạn năng.
export const mycardTurns = (s: MycardState) => mycardNormalTickets(s) + (mycardKinds(s).includes('universal') ? 1 : 0);
