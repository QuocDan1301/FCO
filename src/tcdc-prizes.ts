// SINH TỰ ĐỘNG bởi scripts/build-tcdc-packs.py từ danh-sach-qua.md (người dùng 2026-12-24) — đừng sửa tay, chạy lại script.
// Tên + ảnh quà để hiển thị; quà thật (mã gói, BP, FC) nằm trên máy chủ (fco_tcdc_data, scripts/tcdc-sql-data.mts), cùng thứ tự ô / lựa chọn.
export type TcdcGift = { name: string; img: string };
export type TcdcSlot = TcdcGift & { points: number };
// Tổng điểm cần để đạt cấp 1…8.
export const TCDC_LEVELS = [0, 20, 50, 100, 300, 1000, 1800, 2500] as const;
// 8 ô quanh bàn theo từng cấp, đúng thứ tự ô 1…8 (ô 1 = bệ trái 20 điểm, đi theo chiều kim đồng hồ).
export const TCDC_RING: TcdcSlot[][] = [
  [{ points: 20, name: "Gói ICON The Moment", img: "500260513" }, { points: 15, name: "100 FC", img: "100FC" }, { points: 10, name: "Gói DCB All (7~8)", img: "500289017" }, { points: 5, name: "50,000,000 BP", img: "500302692" }, { points: 3, name: "Gói BDO, BLD, GRU, CU 112+ (+9)", img: "500285676" }, { points: 2, name: "45,000,000 BP", img: "500302687" }, { points: 1, name: "Gói DR, 26UP, UC, SPT, PTG 111+ (5~6)", img: "500288396" }, { points: 1, name: "40,000,000 BP", img: "500302682" }],
  [{ points: 20, name: "Gói WB chỉ định 20 (+8)", img: "500246995" }, { points: 15, name: "300 FC", img: "300FC" }, { points: 10, name: "Gói DCB, LE, No.7, WB, BLD, BDO, 25HR 111+ (+8)", img: "500264911" }, { points: 5, name: "60,000,000 BP", img: "500302702" }, { points: 3, name: "BDO, BLD, GRU, CU, 24EP Top Price 175 (+9)", img: "500283620" }, { points: 2, name: "48,000,000 BP", img: "500302690" }, { points: 1, name: "Gói DR, 26UP, UC, SPT, PTG 115+ (5~6)", img: "500288400" }, { points: 1, name: "43,000,000 BP", img: "500302685" }],
  [{ points: 20, name: "450,000,000 BP", img: "500303092" }, { points: 15, name: "500 FC", img: "500FC" }, { points: 10, name: "DCB, NO.7, LE, WB Top Price 350 (+8)", img: "500288627" }, { points: 5, name: "70,000,000 BP", img: "500302712" }, { points: 3, name: "LE, WB, BDO, BLD Top Price 175 (+8)", img: "500283494" }, { points: 2, name: "55,000,000 BP", img: "500302697" }, { points: 1, name: "Gói DR, 26UP, UC 117+ (5~6)", img: "500288899" }, { points: 1, name: "47,000,000 BP", img: "500302689" }],
  [{ points: 20, name: "Gói LE chỉ định 25 (+8)", img: "500250595" }, { points: 15, name: "700 FC", img: "700FC" }, { points: 10, name: "DCB, NO.7, LE, WB Top Price 300 (+8)", img: "500288629" }, { points: 5, name: "80,000,000 BP", img: "500302722" }, { points: 3, name: "LE, WB, BDO, BLD, GRU, CU Top Price 150 (+8)", img: "500283513" }, { points: 2, name: "58,000,000 BP", img: "500302700" }, { points: 1, name: "BDO, BLD, GRU, CU Top Price 150 (+9)", img: "500283603" }, { points: 1, name: "51,000,000 BP", img: "500302693" }],
  [{ points: 20, name: "Gói No.7 chỉ định 20 (+8)", img: "500255166" }, { points: 15, name: "900 FC", img: "900FC" }, { points: 10, name: "Gói DCB, NO.7 All (+8)", img: "500289155" }, { points: 5, name: "90,000,000 BP", img: "500302732" }, { points: 3, name: "LE, WB, BDO Top Price 125 (+8)", img: "500283478" }, { points: 2, name: "65,000,000 BP", img: "500302707" }, { points: 1, name: "NO.7, LE, WB Top Price 200 (+8)", img: "500288685" }, { points: 1, name: "56,000,000 BP", img: "500302698" }],
  [{ points: 20, name: "Gói CU, UT 114+ (+10)", img: "500279275" }, { points: 15, name: "1100 FC", img: "1100FC" }, { points: 10, name: "Gói DCB, NO.7, LE, WB 114+ (+8)", img: "500289257" }, { points: 5, name: "100,000,000 BP", img: "500302742" }, { points: 3, name: "Gói LE, WB, BDO, BLD, GRU, CU 115+ (+8)", img: "500285319" }, { points: 2, name: "72,000,000 BP", img: "500302714" }, { points: 1, name: "NO.7, LE, WB Top Price 175 (+8)", img: "500288686" }, { points: 1, name: "63,000,000 BP", img: "500302705" }],
  [{ points: 20, name: "Gói BDO chỉ định 15 (+9)", img: "500275632" }, { points: 15, name: "1300 FC", img: "1300FC" }, { points: 10, name: "DCB, NO.7, LE, WB Top Price 250 (+8)", img: "500288631" }, { points: 5, name: "110,000,000 BP", img: "500302752" }, { points: 3, name: "Gói GRU, CU, 24EP 109+ (9~10)", img: "500270496" }, { points: 2, name: "78,000,000 BP", img: "500302720" }, { points: 1, name: "DCB, NO.7, LE, WB Top Price 275 (+8)", img: "500288630" }, { points: 1, name: "66,000,000 BP", img: "500302708" }],
  [{ points: 20, name: "Gói DCB chỉ định 50 (+8)", img: "500255576" }, { points: 15, name: "1500 FC", img: "1500FC" }, { points: 10, name: "Gói DCB, NO.7, LE, WB 115+ (+8)", img: "500289258" }, { points: 5, name: "120,000,000 BP", img: "500302762" }, { points: 3, name: "DCB, NO.7, LE, WB Top Price 225 (+8)", img: "500288632" }, { points: 2, name: "82,000,000 BP", img: "500302724" }, { points: 1, name: "NO.7, LE, WB Top Price 150 (+8)", img: "500288687" }, { points: 1, name: "75,000,000 BP", img: "500302717" }],
];
// Quà khi lần đầu lên cấp 2…8 (máy chủ tự trao).
export const TCDC_STAGE: (TcdcGift & { level: number })[] = [
  { level: 2, name: "Gói DR, 26UP, UC 120+ (+6) & 50,000,000 BP", img: "664239" },
  { level: 3, name: "BLD, GRU, CU Top Price 100 (+9)", img: "664240" },
  { level: 4, name: "Gói CC 106+ (+11) & Phiếu giảm giá thuế các mùa 30%", img: "664241" },
  { level: 5, name: "Gói CU, UT, MDL 109+ (+10)", img: "664242" },
  { level: 6, name: "Gói DCB, NO.7 114+ (6~8)", img: "664243" },
  { level: 7, name: "BDO, BLD, GRU, CU, 24EP Top Price 100 (+9) & Phiếu giảm giá thuế các mùa 35%", img: "664244" },
  { level: 8, name: "DCB, NO.7, LE, WB Top Price 200 (+8) & Phiếu giảm giá thuế các mùa 40%", img: "664245" },
];
// Quà hằng ngày theo cấp cao nhất đạt trong ngày (cấp 1…8).
export const TCDC_DAILY: TcdcGift[] = [
  { name: "Phiếu giảm giá thuế các mùa 20%", img: "thue-20" },
  { name: "Phiếu giảm giá thuế các mùa 25%", img: "thue-25" },
  { name: "Phiếu giảm giá thuế các mùa 30%", img: "502000007" },
  { name: "Phiếu giảm giá thuế các mùa 35%", img: "502000239" },
  { name: "Phiếu giảm giá thuế các mùa 40%", img: "502000192" },
  { name: "Phiếu giảm giá thuế các mùa 45%", img: "502000240" },
  { name: "Phiếu giảm giá thuế các mùa 50%", img: "502000193" },
  { name: "Phiếu giảm giá thuế các mùa 60%", img: "502000257" },
];
// Quà tích lũy theo mốc điểm; mốc ≥ 100 chọn 1 trong 3. Mốc 1 chỉ nhận 1 lần, với lượt chơi trả phí.
export const TCDC_MILESTONES: { points: number; options: TcdcGift[] }[] = [
  { points: 1, options: [{ name: "Gói DCB, LE, No.7, WB, BLD, BDO, 25HR, GRU, CU 107+ (6~8) & Phiếu giảm giá thuế các mùa 30%", img: "664263" }] },
  { points: 10, options: [{ name: "Gói DR, 26UP, UC All (5~6) & 5,000,000 BP", img: "664264" }] },
  { points: 25, options: [{ name: "Gói BLD, GRU, CU 111+ (+9) & 10,000,000 BP", img: "664265" }] },
  { points: 50, options: [{ name: "Gói DR, 26UP, UC 121+ (5~6) & 12,000,000 BP", img: "664266" }] },
  { points: 75, options: [{ name: "23HW, FCA, CC Top Price 175 (+11) & 15,000,000 BP", img: "664267" }] },
  { points: 100, options: [{ name: "BDO, BLD, GRU, CU Top Price 90 (+9) & 20,000,000 BP", img: "664268" }, { name: "Gói CU 110+ (9~10) & 20,000,000 BP", img: "664269" }, { name: "Gói JNM All (+11) & 20,000,000 BP", img: "664270" }] },
  { points: 150, options: [{ name: "Gói CU 105+ (+10) & 25,000,000 BP", img: "664271" }, { name: "Gói JVA 106+ (+11) & 25,000,000 BP", img: "664272-jva" }, { name: "Gói DR 121+ (+6) & 25,000,000 BP", img: "664273" }] },
  { points: 200, options: [{ name: "Gói LN All (11~12) & Thẻ Cơ Hội & Phiếu giảm giá thuế các mùa 30% & 30,000,000 BP", img: "664274" }, { name: "Gói GRU, CU 110+ (+10) & Thẻ Cơ Hội & Phiếu giảm giá thuế các mùa 30% & 30,000,000 BP", img: "664275" }, { name: "Gói 26UP, UC 123+ (+6) & Thẻ Cơ Hội & Phiếu giảm giá thuế các mùa 30% & 30,000,000 BP", img: "664276" }] },
  { points: 250, options: [{ name: "Gói PRIME 107+ (6~7) & 40,000,000 BP", img: "664277-prm" }, { name: "Gói CU 110+ (+10) & 40,000,000 BP", img: "664278" }, { name: "Gói 23HW, CC, HG 108+ (+11) & 40,000,000 BP", img: "664279" }] },
  { points: 300, options: [{ name: "Gói GRU, CU, 24EP 111+ (+10) & 50,000,000 BP", img: "664280" }, { name: "Gói CC chỉ định 80 (+11) & 50,000,000 BP", img: "664281" }, { name: "Gói 24HR 110+ (10~11) & 50,000,000 BP", img: "664282" }] },
  { points: 350, options: [{ name: "Gói HW chỉ định 40 (+11) & 60,000,000 BP", img: "664283" }, { name: "NO.7, LE, WB Top Price 100 (+8) & 60,000,000 BP", img: "664284" }, { name: "BDO, BLD, GRU, CU, UT Top Price 100 (+9) & 60,000,000 BP", img: "664285" }] },
  { points: 400, options: [{ name: "Gói DCB, NO.7 111+ (+8) & 70,000,000 BP", img: "664286" }, { name: "Gói JNM chỉ định 30 (+11) & 70,000,000 BP", img: "664287" }, { name: "Gói UC chỉ định 50 (+6) & 70,000,000 BP", img: "664288" }] },
  { points: 450, options: [{ name: "Gói DC 106+ (+11) & 80,000,000 BP", img: "664289" }, { name: "Gói CU, UT 111+ (+10) & 80,000,000 BP", img: "664290" }, { name: "Gói DR chỉ định 30 (+6) & 80,000,000 BP", img: "664291" }] },
  { points: 500, options: [{ name: "Gói FCA All (+11) & Thẻ Khí Vận & Phiếu giảm giá thuế các mùa 30% & 90,000,000 BP", img: "664292" }, { name: "DCB, NO.7, LE, WB Top Price 175 (+8) & Thẻ Khí Vận & Phiếu giảm giá thuế các mùa 30% & 90,000,000 BP", img: "664293" }, { name: "Gói CU, 24EP, UT 113+ (9~10) & Thẻ Khí Vận & Phiếu giảm giá thuế các mùa 30% & 90,000,000 BP", img: "664294" }] },
  { points: 650, options: [{ name: "Gói LN, SPL, FA, LOL 104+ (+12) & 100,000,000 BP", img: "664295" }, { name: "CU, 24EP, UT, MDL, DC Top Price 325 (+10) & 100,000,000 BP", img: "664296" }, { name: "Gói DCB 114+ (6~8) & 100,000,000 BP", img: "664297" }] },
  { points: 700, options: [{ name: "Gói GRU chỉ định 100 (+10) & 110,000,000 BP", img: "664298" }, { name: "23HW, FCA, CC Top Price 100 (+11) & 110,000,000 BP", img: "664299" }, { name: "DCB, NO.7, LE, WB Top Price 150 (+8) & 110,000,000 BP", img: "664300" }] },
  { points: 750, options: [{ name: "Gói UC chỉ định 30 (+6) & 120,000,000 BP", img: "664301" }, { name: "Gói GRU, CU 112+ (+10) & 120,000,000 BP", img: "664302" }, { name: "Gói RTN chỉ định 20 (+11) & 120,000,000 BP", img: "664303" }] },
  { points: 800, options: [{ name: "NO.7, LE, WB Top Price 70 (+8) & 130,000,000 BP", img: "664304" }, { name: "Gói 24EP 114+ (+10) & 130,000,000 BP", img: "664305" }, { name: "Gói 25TS chỉ định 40 (+7) & 130,000,000 BP", img: "664306-ts25" }] },
  { points: 850, options: [{ name: "DC, 23HW, CC Top Price 200 (+11) & 140,000,000 BP", img: "664307" }, { name: "Gói CU 111+ (+10) & 140,000,000 BP", img: "664308" }, { name: "DCB, NO.7, LE, WB Top Price 125 (+8) & 140,000,000 BP", img: "664309" }] },
  { points: 900, options: [{ name: "Gói LN, SPL, FA, LOL 106+ (11~12) & 150,000,000 BP", img: "664310" }, { name: "Gói CU, UT 112+ (+10) & 150,000,000 BP", img: "664311" }, { name: "NO.7, LE, WB Top Price 50 (+8) & 150,000,000 BP", img: "664312" }] },
  { points: 950, options: [{ name: "CU, 24EP, UT, MDL, DC Top Price 225 (+10) & 160,000,000 BP", img: "664313" }, { name: "DC, 23HW, CC Top Price 175 (+11) & 160,000,000 BP", img: "664314" }, { name: "Gói DCB, NO.7 114+ (+8) & 160,000,000 BP", img: "664315" }] },
  { points: 1000, options: [{ name: "Gói GRU, CU, UT, MDL 113+ (+10) & 170,000,000 BP", img: "664316" }, { name: "Gói HG chỉ định 30 (+11) & 170,000,000 BP", img: "664317" }, { name: "Gói UT chỉ định 100 (+11) & 170,000,000 BP", img: "664318" }] },
  { points: 1100, options: [{ name: "DCB, NO.7, LE, WB Top Price 80 (+8) & 180,000,000 BP", img: "664319" }, { name: "Gói CC chỉ định 40 (+11) & 180,000,000 BP", img: "664320" }, { name: "Gói CH chỉ định 30 (+7) & 180,000,000 BP", img: "664321" }] },
  { points: 1200, options: [{ name: "Gói GRU, CU, 24EP 114+ (+10) & 190,000,000 BP", img: "664322" }, { name: "Gói DCB 112+ (+8) & 190,000,000 BP", img: "664323" }, { name: "Gói UT chỉ định 80 (+11) & 190,000,000 BP", img: "664324" }] },
];
// Mỗi vòng 1.300 điểm được chọn 1 quà trong Shop; rounds = số vòng cần hoàn thành cho mỗi lần chọn quà đó.
export const TCDC_ROUND = 1300;
export const TCDC_SHOP: (TcdcGift & { rounds: number })[] = [
  { rounds: 1, name: "Gói UT chỉ định 60 (+11) & Phiếu giảm giá thuế các mùa 30% & 200,000,000 BP", img: "664325" },
  { rounds: 1, name: "Gói DCB 114+ (+8) & Phiếu giảm giá thuế các mùa 30% & 200,000,000 BP", img: "664326" },
  { rounds: 1, name: "Gói CU chỉ định 100 (+10) & Phiếu giảm giá thuế các mùa 30% & 200,000,000 BP", img: "664327" },
  { rounds: 1, name: "Gói JNM chỉ định 20 (+11) & Phiếu giảm giá thuế các mùa 30% & 200,000,000 BP", img: "664328" },
  { rounds: 5, name: "Gói ICON The Moment 122+ & Phiếu giảm giá thuế các mùa 35% & 230,000,000 BP", img: "664329" },
  { rounds: 7, name: "Gói GRU chỉ định 40 (+10) & Phiếu giảm giá thuế các mùa 35% & 250,000,000 BP", img: "664330" },
  { rounds: 7, name: "Huy Hiệu Thăng Cấp Đỉnh Cao & Phiếu giảm giá thuế các mùa 35% & 250,000,000 BP", img: "664331" },
  { rounds: 10, name: "Gói CU 114+ (+10) & Phiếu giảm giá thuế các mùa 40% & 280,000,000 BP", img: "664332" },
  { rounds: 10, name: "Gói UT chỉ định 40 (+11) & Phiếu giảm giá thuế các mùa 40% & 280,000,000 BP", img: "664333" },
  { rounds: 15, name: "Gói CC chỉ định 30 (+11) & Phiếu giảm giá thuế các mùa 40% & 300,000,000 BP", img: "664334" },
  { rounds: 20, name: "Gói DC chỉ định 50 (+11) & Phiếu giảm giá thuế các mùa 40% & 330,000,000 BP", img: "664335" },
  { rounds: 25, name: "Gói CU chỉ định 50 (+10) & Phiếu giảm giá thuế các mùa 40% & 350,000,000 BP", img: "664336" },
  { rounds: 30, name: "Gói WB chỉ định 30 (+9) & Phiếu giảm giá thuế các mùa 40% & 380,000,000 BP", img: "664337" },
  { rounds: 30, name: "Gói LE chỉ định 30 (+9) & Phiếu giảm giá thuế các mùa 40% & 380,000,000 BP", img: "664338" },
  { rounds: 35, name: "Gói NO.7 116+ (+9) & Phiếu giảm giá thuế các mùa 40% & 400,000,000 BP", img: "664339" },
  { rounds: 35, name: "Gói DCB chỉ định 30 (+8) & Phiếu giảm giá thuế các mùa 40% & 400,000,000 BP", img: "664340" },
];
// 10 quà của Vòng quay đặc biệt.
export const TCDC_GIFTS: TcdcGift[] = [
  { name: "LE, WB, BDO, BLD, GRU, CU Top Price 150 (+8)", img: "500283513" },
  { name: "BLD, GRU, CU Top Price 275 (+9)", img: "500283526" },
  { name: "Gói CU All (+10)", img: "500275329" },
  { name: "Gói 26UP, UC 119+ (+5)", img: "500284536" },
  { name: "NO.7, LE, WB Top Price 50 (+8)", img: "500288694" },
  { name: "20 FC", img: "20FC" },
  { name: "GRU, CU, 24EP, UT Top Price 350 (+9)", img: "500274369" },
  { name: "Gói BDO, BLD, GRU, CU 113+ (8~9)", img: "500285689" },
  { name: "Gói DCB 111+ (+8)", img: "500289025" },
  { name: "Gói DR, 26UP, UC 117+ (+5)", img: "500288883" },
];
