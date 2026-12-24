// Chia mọi số BP cho 32 (người dùng 2026-12-22): giá cầu thủ theo Giacauthu.xlsx mới hạ ~32 lần nên số dư và quà BP chia theo
// (máy chủ: 202612220002_fco_bp_div32.sql). Dùng trong test để so bảng quà cũ trong migration với số đang dùng.
export const BP_DIVISOR = 32;
// 2026-12-24 người dùng: "thay đổi giảm 32 lần lên giảm 100 lần", "giảm mọi thứ trừ bp trong sự kiện" (202612240015_fco_bp_div100.sql): giá cầu thủ, số dư,
// chợ, Star Point, vòng quay GLXH, nạp BP ÷ 100 so với ban đầu; quà BP của các sự kiện giữ mức ÷ 32 (Thăng cấp đỉnh cao: đúng số trên ảnh).
export const BP_DIVISOR_NOW = 100;
export const divBp = (n: number, d = BP_DIVISOR) => n > 0 ? Math.max(1, Math.round(n / d)) : Math.round(n / d);
// Chia mọi khoá "bp" (số) ở mọi độ sâu — đúng fco_bp_div(jsonb, d) trên máy chủ.
export const divBpDeep = <T>(v: T, d = BP_DIVISOR): T => (Array.isArray(v) ? v.map(x => divBpDeep(x, d))
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'bp' && typeof x === 'number' ? divBp(x, d) : divBpDeep(x, d)])) : v) as T;
