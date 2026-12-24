// Chia mọi số BP cho 32 (người dùng 2026-12-22): giá cầu thủ theo Giacauthu.xlsx mới hạ ~32 lần nên số dư và quà BP chia theo
// (máy chủ: 202612220002_fco_bp_div32.sql). Dùng trong test để so bảng quà cũ trong migration với số đang dùng.
export const BP_DIVISOR = 32;
export const divBp = (n: number) => n > 0 ? Math.max(1, Math.round(n / BP_DIVISOR)) : Math.round(n / BP_DIVISOR);
// Chia mọi khoá "bp" (số) ở mọi độ sâu — đúng fco_bp_div(jsonb, 32) trên máy chủ.
export const divBpDeep = <T>(v: T): T => (Array.isArray(v) ? v.map(divBpDeep)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'bp' && typeof x === 'number' ? divBp(x) : divBpDeep(x)])) : v) as T;
