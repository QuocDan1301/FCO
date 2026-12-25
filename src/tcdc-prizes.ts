// SINH TỰ ĐỘNG bởi scripts/build-tcdc-packs.py từ danh-sach-qua.md (người dùng 2026-12-24) — đừng sửa tay, chạy lại script.
// Tên + ảnh quà để hiển thị; quà thật (mã gói, BP, FC) nằm trên máy chủ (fco_tcdc_data, scripts/tcdc-sql-data.mts), cùng thứ tự ô / lựa chọn.
export type TcdcGift = { name: string; img: string };
export type TcdcSlot = TcdcGift & { points: number };
// Tổng điểm cần để đạt cấp 1…8.
export const TCDC_LEVELS = [0, 20, 50, 100, 300, 1000, 1800, 2500] as const;
// 8 ô quanh bàn theo từng cấp, đúng thứ tự ô 1…8 (ô 1 = bệ trái 20 điểm, đi theo chiều kim đồng hồ).
export const TCDC_RING: TcdcSlot[][] = [
  [{ points: 20, name: "Gói ICON The Moment (+3)", img: "500260513-v3" }, { points: 15, name: "100 FC", img: "100FC" }, { points: 10, name: "Gói DCB All (9~10)", img: "500289017-v3" }, { points: 5, name: "100,000,000 BP", img: "500302742" }, { points: 3, name: "Gói BDO, BLD, GRU, CU 112+ (+11)", img: "500285676-v3" }, { points: 2, name: "90,000,000 BP", img: "500302732" }, { points: 1, name: "Gói DR, 26UP, UC, SPT, PTG 111+ (7~8)", img: "500288396-v3" }, { points: 1, name: "80,000,000 BP", img: "500302722" }],
  [{ points: 20, name: "Gói WB chỉ định 20 (+10)", img: "500246995-v3" }, { points: 15, name: "300 FC", img: "300FC" }, { points: 10, name: "Gói DCB, LE, No.7, WB, BLD, BDO, 25HR 111+ (+10)", img: "500264911-v3" }, { points: 5, name: "120,000,000 BP", img: "500302762" }, { points: 3, name: "BDO, BLD, GRU, CU, 24EP Top Price 175 (+11)", img: "500283620-v3" }, { points: 2, name: "96,000,000 BP", img: "500302738" }, { points: 1, name: "Gói DR, 26UP, UC, SPT, PTG 115+ (7~8)", img: "500288400-v3" }, { points: 1, name: "86,000,000 BP", img: "500302728" }],
  [{ points: 20, name: "900,000,000 BP", img: "500303542" }, { points: 15, name: "500 FC", img: "500FC" }, { points: 10, name: "DCB, NO.7, LE, WB Top Price 350 (+10)", img: "500288627-v3" }, { points: 5, name: "140,000,000 BP", img: "500302782" }, { points: 3, name: "LE, WB, BDO, BLD Top Price 175 (+10)", img: "500283494-v3" }, { points: 2, name: "110,000,000 BP", img: "500302752" }, { points: 1, name: "Gói DR, 26UP, UC 117+ (7~8)", img: "500288899-v3" }, { points: 1, name: "94,000,000 BP", img: "500302736" }],
  [{ points: 20, name: "Gói LE chỉ định 25 (+10)", img: "500250595-v3" }, { points: 15, name: "700 FC", img: "700FC" }, { points: 10, name: "DCB, NO.7, LE, WB Top Price 300 (+10)", img: "500288629-v3" }, { points: 5, name: "160,000,000 BP", img: "500302802" }, { points: 3, name: "LE, WB, BDO, BLD, GRU, CU Top Price 150 (+10)", img: "500283513-v3" }, { points: 2, name: "116,000,000 BP", img: "500302758" }, { points: 1, name: "BDO, BLD, GRU, CU Top Price 150 (+11)", img: "500283603-v3" }, { points: 1, name: "102,000,000 BP", img: "500302744" }],
  [{ points: 20, name: "Gói No.7 chỉ định 20 (+10)", img: "500255166-v3" }, { points: 15, name: "900 FC", img: "900FC" }, { points: 10, name: "Gói DCB, NO.7 All (+10)", img: "500289155-v3" }, { points: 5, name: "180,000,000 BP", img: "500302822" }, { points: 3, name: "LE, WB, BDO Top Price 125 (+10)", img: "500283478-v3" }, { points: 2, name: "130,000,000 BP", img: "500302772" }, { points: 1, name: "NO.7, LE, WB Top Price 200 (+10)", img: "500288685-v3" }, { points: 1, name: "112,000,000 BP", img: "500302754" }],
  [{ points: 20, name: "Gói CU, UT 114+ (+12)", img: "500279275-v3" }, { points: 15, name: "1100 FC", img: "1100FC" }, { points: 10, name: "Gói DCB, NO.7, LE, WB 114+ (+10)", img: "500289257-v3" }, { points: 5, name: "200,000,000 BP", img: "500302842" }, { points: 3, name: "Gói LE, WB, BDO, BLD, GRU, CU 115+ (+10)", img: "500285319-v3" }, { points: 2, name: "144,000,000 BP", img: "500302786" }, { points: 1, name: "NO.7, LE, WB Top Price 175 (+10)", img: "500288686-v3" }, { points: 1, name: "126,000,000 BP", img: "500302768" }],
  [{ points: 20, name: "Gói BDO chỉ định 15 (+11)", img: "500275632-v3" }, { points: 15, name: "1300 FC", img: "1300FC" }, { points: 10, name: "DCB, NO.7, LE, WB Top Price 250 (+10)", img: "500288631-v3" }, { points: 5, name: "220,000,000 BP", img: "500302862" }, { points: 3, name: "Gói GRU, CU, 24EP 109+ (11~12)", img: "500270496-v3" }, { points: 2, name: "156,000,000 BP", img: "500302798" }, { points: 1, name: "DCB, NO.7, LE, WB Top Price 275 (+10)", img: "500288630-v3" }, { points: 1, name: "132,000,000 BP", img: "500302774" }],
  [{ points: 20, name: "Gói DCB chỉ định 50 (+10)", img: "500255576-v3" }, { points: 15, name: "1500 FC", img: "1500FC" }, { points: 10, name: "Gói DCB, NO.7, LE, WB 115+ (+10)", img: "500289258-v3" }, { points: 5, name: "240,000,000 BP", img: "500302882" }, { points: 3, name: "DCB, NO.7, LE, WB Top Price 225 (+10)", img: "500288632-v3" }, { points: 2, name: "164,000,000 BP", img: "500302806" }, { points: 1, name: "NO.7, LE, WB Top Price 150 (+10)", img: "500288687-v3" }, { points: 1, name: "150,000,000 BP", img: "500302792" }],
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
  { points: 1, options: [{ name: "Gói DCB, LE, No.7, WB, BLD, BDO, 25HR, GRU, CU 107+ (8~10) & Phiếu giảm giá thuế các mùa 30%", img: "664263-v3" }] },
  { points: 10, options: [{ name: "Gói DR, 26UP, UC All (7~8) & 10,000,000 BP", img: "664264-v4" }] },
  { points: 25, options: [{ name: "Gói BLD, GRU, CU 111+ (+11) & 20,000,000 BP", img: "664265-v4" }] },
  { points: 50, options: [{ name: "Gói DR, 26UP, UC 121+ (7~8) & 24,000,000 BP", img: "664266-v4" }] },
  { points: 75, options: [{ name: "23HW, FCA, CC Top Price 175 (+13) & 30,000,000 BP", img: "664267-v4" }] },
  { points: 100, options: [{ name: "BDO, BLD, GRU, CU Top Price 90 (+11) & 40,000,000 BP", img: "664268-v4" }, { name: "Gói CU 110+ (11~12) & 40,000,000 BP", img: "664269-v4" }, { name: "Gói JNM All (+13) & 40,000,000 BP", img: "664270-v4" }] },
  { points: 150, options: [{ name: "Gói CU 105+ (+12) & 50,000,000 BP", img: "664271-v4" }, { name: "Gói JVA 106+ (+13) & 50,000,000 BP", img: "664272-jva-v4" }, { name: "Gói DR 121+ (+8) & 50,000,000 BP", img: "664273-v4" }] },
  { points: 200, options: [{ name: "Gói LN All (+13) & Thẻ Cơ Hội & Phiếu giảm giá thuế các mùa 30% & 60,000,000 BP", img: "664274-v4" }, { name: "Gói GRU, CU 110+ (+12) & Thẻ Cơ Hội & Phiếu giảm giá thuế các mùa 30% & 60,000,000 BP", img: "664275-v4" }, { name: "Gói 26UP, UC 123+ (+8) & Thẻ Cơ Hội & Phiếu giảm giá thuế các mùa 30% & 60,000,000 BP", img: "664276-v4" }] },
  { points: 250, options: [{ name: "Gói PRIME 107+ (8~9) & 80,000,000 BP", img: "664277-prm-v4" }, { name: "Gói CU 110+ (+12) & 80,000,000 BP", img: "664278-v4" }, { name: "Gói 23HW, CC, HG 108+ (+13) & 80,000,000 BP", img: "664279-v4" }] },
  { points: 300, options: [{ name: "Gói GRU, CU, 24EP 111+ (+12) & 100,000,000 BP", img: "664280-v4" }, { name: "Gói CC chỉ định 80 (+13) & 100,000,000 BP", img: "664281-v4" }, { name: "Gói 24HR 110+ (12~13) & 100,000,000 BP", img: "664282-v4" }] },
  { points: 350, options: [{ name: "Gói HW chỉ định 40 (+13) & 120,000,000 BP", img: "664283-v4" }, { name: "NO.7, LE, WB Top Price 100 (+10) & 120,000,000 BP", img: "664284-v4" }, { name: "BDO, BLD, GRU, CU, UT Top Price 100 (+11) & 120,000,000 BP", img: "664285-v4" }] },
  { points: 400, options: [{ name: "Gói DCB, NO.7 111+ (+10) & 140,000,000 BP", img: "664286-v4" }, { name: "Gói JNM chỉ định 30 (+13) & 140,000,000 BP", img: "664287-v4" }, { name: "Gói UC chỉ định 50 (+8) & 140,000,000 BP", img: "664288-v4" }] },
  { points: 450, options: [{ name: "Gói DC 106+ (+13) & 160,000,000 BP", img: "664289-v4" }, { name: "Gói CU, UT 111+ (+12) & 160,000,000 BP", img: "664290-v4" }, { name: "Gói DR chỉ định 30 (+8) & 160,000,000 BP", img: "664291-v4" }] },
  { points: 500, options: [{ name: "Gói FCA All (+13) & Thẻ Khí Vận & Phiếu giảm giá thuế các mùa 30% & 180,000,000 BP", img: "664292-v4" }, { name: "DCB, NO.7, LE, WB Top Price 175 (+10) & Thẻ Khí Vận & Phiếu giảm giá thuế các mùa 30% & 180,000,000 BP", img: "664293-v4" }, { name: "Gói CU, 24EP, UT 113+ (11~12) & Thẻ Khí Vận & Phiếu giảm giá thuế các mùa 30% & 180,000,000 BP", img: "664294-v4" }] },
  { points: 650, options: [{ name: "Gói LN, SPL, FA, LOL 104+ (+13) & 200,000,000 BP", img: "664295-v4" }, { name: "CU, 24EP, UT, MDL, DC Top Price 325 (+12) & 200,000,000 BP", img: "664296-v4" }, { name: "Gói DCB 114+ (8~10) & 200,000,000 BP", img: "664297-v4" }] },
  { points: 700, options: [{ name: "Gói GRU chỉ định 100 (+12) & 220,000,000 BP", img: "664298-v4" }, { name: "23HW, FCA, CC Top Price 100 (+13) & 220,000,000 BP", img: "664299-v4" }, { name: "DCB, NO.7, LE, WB Top Price 150 (+10) & 220,000,000 BP", img: "664300-v4" }] },
  { points: 750, options: [{ name: "Gói UC chỉ định 30 (+8) & 240,000,000 BP", img: "664301-v4" }, { name: "Gói GRU, CU 112+ (+12) & 240,000,000 BP", img: "664302-v4" }, { name: "Gói RTN chỉ định 20 (+13) & 240,000,000 BP", img: "664303-v4" }] },
  { points: 800, options: [{ name: "NO.7, LE, WB Top Price 70 (+10) & 260,000,000 BP", img: "664304-v4" }, { name: "Gói 24EP 114+ (+12) & 260,000,000 BP", img: "664305-v4" }, { name: "Gói 25TS chỉ định 40 (+9) & 260,000,000 BP", img: "664306-ts25-v4" }] },
  { points: 850, options: [{ name: "DC, 23HW, CC Top Price 200 (+13) & 280,000,000 BP", img: "664307-v4" }, { name: "Gói CU 111+ (+12) & 280,000,000 BP", img: "664308-v4" }, { name: "DCB, NO.7, LE, WB Top Price 125 (+10) & 280,000,000 BP", img: "664309-v4" }] },
  { points: 900, options: [{ name: "Gói LN, SPL, FA, LOL 106+ (+13) & 300,000,000 BP", img: "664310-v4" }, { name: "Gói CU, UT 112+ (+12) & 300,000,000 BP", img: "664311-v4" }, { name: "NO.7, LE, WB Top Price 50 (+10) & 300,000,000 BP", img: "664312-v4" }] },
  { points: 950, options: [{ name: "CU, 24EP, UT, MDL, DC Top Price 225 (+12) & 320,000,000 BP", img: "664313-v4" }, { name: "DC, 23HW, CC Top Price 175 (+13) & 320,000,000 BP", img: "664314-v4" }, { name: "Gói DCB, NO.7 114+ (+10) & 320,000,000 BP", img: "664315-v4" }] },
  { points: 1000, options: [{ name: "Gói GRU, CU, UT, MDL 113+ (+12) & 340,000,000 BP", img: "664316-v4" }, { name: "Gói HG chỉ định 30 (+13) & 340,000,000 BP", img: "664317-v4" }, { name: "Gói UT chỉ định 100 (+13) & 340,000,000 BP", img: "664318-v4" }] },
  { points: 1100, options: [{ name: "DCB, NO.7, LE, WB Top Price 80 (+10) & 360,000,000 BP", img: "664319-v4" }, { name: "Gói CC chỉ định 40 (+13) & 360,000,000 BP", img: "664320-v4" }, { name: "Gói CH chỉ định 30 (+9) & 360,000,000 BP", img: "664321-v4" }] },
  { points: 1200, options: [{ name: "Gói GRU, CU, 24EP 114+ (+12) & 380,000,000 BP", img: "664322-v4" }, { name: "Gói DCB 112+ (+10) & 380,000,000 BP", img: "664323-v4" }, { name: "Gói UT chỉ định 80 (+13) & 380,000,000 BP", img: "664324-v4" }] },
];
// Mỗi vòng 1.300 điểm được chọn 1 quà trong Shop; rounds = số vòng cần hoàn thành cho mỗi lần chọn quà đó.
export const TCDC_ROUND = 1300;
export const TCDC_SHOP: (TcdcGift & { rounds: number })[] = [
  { rounds: 1, name: "Gói UT chỉ định 60 (+13) & Phiếu giảm giá thuế các mùa 30% & 200,000,000 BP", img: "664325-v3" },
  { rounds: 1, name: "Gói DCB 114+ (+10) & Phiếu giảm giá thuế các mùa 30% & 200,000,000 BP", img: "664326-v3" },
  { rounds: 1, name: "Gói CU chỉ định 100 (+12) & Phiếu giảm giá thuế các mùa 30% & 200,000,000 BP", img: "664327-v3" },
  { rounds: 1, name: "Gói JNM chỉ định 20 (+13) & Phiếu giảm giá thuế các mùa 30% & 200,000,000 BP", img: "664328-v3" },
  { rounds: 5, name: "Gói ICON The Moment 122+ (+3) & Phiếu giảm giá thuế các mùa 35% & 230,000,000 BP", img: "664329-v3" },
  { rounds: 7, name: "Gói GRU chỉ định 40 (+12) & Phiếu giảm giá thuế các mùa 35% & 250,000,000 BP", img: "664330-v3" },
  { rounds: 7, name: "Huy Hiệu Thăng Cấp Đỉnh Cao & Phiếu giảm giá thuế các mùa 35% & 250,000,000 BP", img: "664331" },
  { rounds: 10, name: "Gói CU 114+ (+12) & Phiếu giảm giá thuế các mùa 40% & 280,000,000 BP", img: "664332-v3" },
  { rounds: 10, name: "Gói UT chỉ định 40 (+13) & Phiếu giảm giá thuế các mùa 40% & 280,000,000 BP", img: "664333-v3" },
  { rounds: 15, name: "Gói CC chỉ định 30 (+13) & Phiếu giảm giá thuế các mùa 40% & 300,000,000 BP", img: "664334-v3" },
  { rounds: 20, name: "Gói DC chỉ định 50 (+13) & Phiếu giảm giá thuế các mùa 40% & 330,000,000 BP", img: "664335-v3" },
  { rounds: 25, name: "Gói CU chỉ định 50 (+12) & Phiếu giảm giá thuế các mùa 40% & 350,000,000 BP", img: "664336-v3" },
  { rounds: 30, name: "Gói WB chỉ định 30 (+11) & Phiếu giảm giá thuế các mùa 40% & 380,000,000 BP", img: "664337-v3" },
  { rounds: 30, name: "Gói LE chỉ định 30 (+11) & Phiếu giảm giá thuế các mùa 40% & 380,000,000 BP", img: "664338-v3" },
  { rounds: 35, name: "Gói NO.7 116+ (+11) & Phiếu giảm giá thuế các mùa 40% & 400,000,000 BP", img: "664339-v3" },
  { rounds: 35, name: "Gói DCB chỉ định 30 (+10) & Phiếu giảm giá thuế các mùa 40% & 400,000,000 BP", img: "664340-v3" },
];
// 10 quà của Vòng quay đặc biệt.
export const TCDC_GIFTS: TcdcGift[] = [
  { name: "LE, WB, BDO, BLD, GRU, CU Top Price 150 (+10)", img: "500283513-v3" },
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
