// Tiền tệ TFC (người dùng 2026-12-30): đổi từ FC, 100 FC = 1 TFC, chỉ một chiều. Số dư do máy chủ giữ (fco_wallets.tfc, 202612300001_fco_tfc.sql).
export const TFC_ICON = '/assets/currency-tfc.webp';
export const FC_PER_TFC = 100;
export const TFC_PER_PACK = 100;   // giá một pack Sổ sưu tầm (202612300002_fco_album_tfc.sql); trang nạp dùng để ghi "đủ mua N pack"
export const MAX_TFC_EXCHANGE = 100_000;
// Số TFC nhiều nhất đổi được với số FC đang có (mỗi lần đổi).
export const maxTfc = (fc: number) => Math.min(MAX_TFC_EXCHANGE, Math.max(0, Math.floor(fc / FC_PER_TFC)));
export const tfcCost = (tfc: number) => tfc * FC_PER_TFC;
