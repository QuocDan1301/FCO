// Tên CLB đầy đủ để HIỂN THỊ (người dùng 2026-12-23: "Các tên clb ghi đầy đủ, Madrid là Real Madrid… Manchester Đỏ???").
// Trong dữ liệu, CLB được ghi bằng tên rút gọn / tên kiểu FC Online ("Madrid", "Milano", "Manchester Đỏ", "Torino" = Juventus…) và các tên
// đó là KHOÁ của team color, logo CLB, bộ dữ liệu gửi máy chủ — KHÔNG đổi khoá. Chỗ nào in tên CLB ra màn hình thì gọi clubFullName.
// Nhiều khoá cùng chỉ một CLB (Gladbach / Mönchengladbach, Juventus / Torino…) → clubFullNames gộp lại khi liệt kê.
const FULL: Record<string, string> = {
  // Tây Ban Nha
  'Madrid': 'Real Madrid', 'Atlético': 'Atlético Madrid', 'Athletic Bilbao': 'Athletic Club', 'Celta': 'Celta Vigo', 'Deportivo': 'Deportivo La Coruña', 'Alavés': 'Deportivo Alavés',
  // Anh
  'Manchester Đỏ': 'Manchester United', 'Manchester Xanh': 'Manchester City', 'Tottenham': 'Tottenham Hotspur', 'Newcastle': 'Newcastle United', 'West Ham': 'West Ham United',
  'Wolves': 'Wolverhampton Wanderers', 'Leicester': 'Leicester City', 'Leeds': 'Leeds United', 'Brighton': 'Brighton & Hove Albion', 'Birmingham': 'Birmingham City',
  'Norwich': 'Norwich City', 'Ipswich': 'Ipswich Town', 'Bournemouth': 'AFC Bournemouth',
  // Ý
  'Milano': 'AC Milan', 'Inter': 'Inter Milan', 'Torino': 'Juventus', 'Torino FC': 'Torino', 'Roma': 'AS Roma', 'Lazio': 'SS Lazio', 'Napoli': 'SSC Napoli', 'Verona': 'Hellas Verona', 'Monza': 'AC Monza',
  // Đức / Áo / Thụy Sĩ
  'Bayern': 'Bayern Munich', 'Dortmund': 'Borussia Dortmund', 'Leverkusen': 'Bayer Leverkusen', 'Leipzig': 'RB Leipzig', 'Bremen': 'Werder Bremen',
  'Gladbach': 'Borussia Mönchengladbach', 'Mönchengladbach': 'Borussia Mönchengladbach', 'Frankfurt': 'Eintracht Frankfurt', 'Köln': '1. FC Köln', 'Hamburg': 'Hamburger SV',
  'Schalke': 'Schalke 04', 'Mainz': 'Mainz 05', 'Hoffenheim': 'TSG Hoffenheim', 'Stuttgart': 'VfB Stuttgart', 'Wolfsburg': 'VfL Wolfsburg', 'Freiburg': 'SC Freiburg',
  'Augsburg': 'FC Augsburg', 'Bochum': 'VfL Bochum', 'Darmstadt': 'Darmstadt 98', 'Heidenheim': '1. FC Heidenheim', 'Nürnberg': '1. FC Nürnberg',
  'Salzburg': 'Red Bull Salzburg', 'Basel': 'FC Basel', 'Zürich': 'FC Zürich',
  // Pháp
  'Paris': 'Paris Saint-Germain', 'Lyon': 'Olympique Lyonnais', 'Marseille': 'Olympique de Marseille', 'Monaco': 'AS Monaco', 'Lille': 'LOSC Lille', 'Nice': 'OGC Nice',
  'Rennes': 'Stade Rennais', 'Lens': 'RC Lens', 'Nantes': 'FC Nantes', 'Brest': 'Stade Brestois', 'Strasbourg': 'RC Strasbourg', 'Montpellier': 'Montpellier HSC', 'Angers': 'Angers SCO',
  // Bồ Đào Nha / Hà Lan / Bỉ
  'Sporting': 'Sporting CP', 'Porto': 'FC Porto', 'Braga': 'SC Braga', 'Estoril': 'Estoril Praia', 'PSV': 'PSV Eindhoven', 'Twente': 'FC Twente', 'Utrecht': 'FC Utrecht',
  'Volendam': 'FC Volendam', 'Heracles': 'Heracles Almelo', 'Genk': 'KRC Genk', 'Anderlecht': 'RSC Anderlecht',
  // Khác
  'Dynamo': 'Dynamo Moscow', 'Crvena Zvezda': 'Crvena zvezda', 'Sparta Praha': 'Sparta Prague', 'Midtjylland': 'FC Midtjylland', 'Brøndby': 'Brøndby IF', 'HJK': 'HJK Helsinki',
  'Başakşehir': 'İstanbul Başakşehir', 'Rizespor': 'Çaykur Rizespor', 'Çorum': 'Çorum FK', 'Tigres': 'Tigres UANL',
  'LAFC': 'Los Angeles FC', 'Charlotte': 'Charlotte FC', 'Newell’s Old Boys': "Newell's Old Boys",
};

export const clubFullName = (club: string | null | undefined): string => club ? FULL[club] ?? club : '';
// Danh sách CLB để liệt kê: đổi sang tên đầy đủ, khoá cùng CLB chỉ hiện một lần, giữ thứ tự.
export const clubFullNames = (clubs: readonly string[]): string[] => [...new Set(clubs.map(clubFullName))];
export const CLUB_FULL_NAMES: Readonly<Record<string, string>> = FULL;
