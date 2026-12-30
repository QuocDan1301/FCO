// Lá bài Sổ sưu tầm gắn được cho ai (người dùng 2026-12-30). Tạo src/album-fit.generated.json: { mã lá: [token] }.
//   p:<tên>|<quốc tịch>  thẻ riêng, gắn cho đúng cầu thủ đó (mọi mùa thẻ)
//   c:<CLB>, n:<quốc gia> thẻ chung, cộng cho cầu thủ của CLB / đội tuyển đó trong 11 người đá chính
// Lá có người hoặc CLB chưa có trong game thì bỏ token đó; không còn token nào thì lá không gắn được.
// Chạy: node --import tsx scripts/album-fit.mjs   (thêm cầu thủ mới thì chạy lại + viết migration mới; --list để xem cả bảng)
// KHÔNG in / ghi gì về lá Secret: máy chủ tự lấy theo lá thường cùng tên (fco_album_fit).
import { readFileSync, writeFileSync } from 'node:fs';
import { players } from '../src/game.ts';
import { playerClubs } from '../src/squad.ts';

const catalog = JSON.parse(readFileSync(new URL('../src/album-catalog.generated.json', import.meta.url), 'utf8'));
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/ı/g, 'i').replace(/ł/g, 'l').replace(/-/g, ' ').toLowerCase().trim();
const people = new Map(), clubs = new Set(), nations = new Set();
for (const p of players) { people.set(`${p.name}|${p.nation ?? ''}`, fold(p.name)); for (const c of playerClubs(p)) clubs.add(c); nations.add(p.nation ?? ''); }

// Tên trên lá khác tên trong game, hoặc họ trùng nhiều người. null = người này chưa có trong game (tránh khớp nhầm người cùng họ).
const ALIAS = {
  'Ronaldo Nazário': 'Ronaldo|Brazil', 'Cristiano Ronaldo': 'Cristiano Ronaldo|Bồ Đào Nha', Neymar: 'Neymar Jr|Brazil', 'Vinícius Júnior': 'Vini Jr.|Brazil', Pelé: 'Pelé|Brazil',
  'Cha Bum-kun': 'B. Cha|Hàn Quốc', 'Son Heung-min': ['Son Heung Min|Hàn Quốc', 'H. Son|Hàn Quốc'], 'Juan Román Riquelme': 'Riquelme|Argentina', 'Juan Sebastián Verón': 'Verón|Argentina', 'Ricardo Quaresma': 'Quaresma|Bồ Đào Nha',
  'Andrés Iniesta': 'Iniesta|Tây Ban Nha', 'Iker Casillas': 'Casillas|Tây Ban Nha', 'Luis Suárez': 'L. Suárez|Uruguay', 'Gerd Müller': 'G. Müller|Đức', 'Thierry Henry': 'T. Henry|Pháp', 'Alexis Sánchez': 'A. Sánchez|Chile',
  'Michael Owen': 'M. Owen|Anh', 'Roy Keane': 'R. Keane|Ireland', 'Robbie Keane': null, 'Sebastian Larsson': null, 'El Hadji Diouf': null, 'Adriano': 'Adriano|Brazil',
};
// Cặp / bộ ba ghi họ: người trong từng lá.
const GROUP = {
  'Cole – Yorke': [], 'Vitinha – João Neves': ['Vitinha|Bồ Đào Nha', 'João Neves|Bồ Đào Nha'], 'Shearer – Sutton': ['A. Shearer|Anh'], 'Keane – Scholes': ['R. Keane|Ireland', 'P. Scholes|Anh'],
  'Del Piero – Trezeguet': ['A. Del Piero|Ý', 'D. Trezeguet|Pháp'], 'Rivaldo – Kluivert': ['Rivaldo|Brazil', 'P. Kluivert|Hà Lan'], 'Drogba – Lampard': ['D. Drogba|Bờ Biển Ngà', 'F. Lampard|Anh'],
  'Robben – Ribéry': ['A. Robben|Hà Lan', 'F. Ribéry|Pháp'], 'Kaká – Shevchenko': ['Kaká|Brazil', 'A. Shevchenko|Ukraine'], 'Rooney – Ronaldo': ['W. Rooney|Anh', 'Cristiano Ronaldo|Bồ Đào Nha'],
  'Salah – Mané': ['M. Salah|Ai Cập', 'S. Mané|Senegal'], 'Xavi – Iniesta': ['Xavi|Tây Ban Nha', 'Iniesta|Tây Ban Nha'], 'Bergkamp – Henry': ['D. Bergkamp|Hà Lan', 'T. Henry|Pháp'],
  'Ronaldo – Roberto Carlos': ['Ronaldo|Brazil', 'Roberto Carlos|Brazil'], 'Messi – Suárez': ['L. Messi|Argentina', 'L. Suárez|Uruguay'],
  'Dembélé – Doué – Kvaratskhelia': ['O. Dembélé|Pháp', 'D. Doué|Pháp', 'K. Kvaratskhelia|Georgia'], 'Džeko – Agüero – Silva': ['E. Džeko|Bosnia và Herzegovina', 'S. Agüero|Argentina', 'David Silva|Tây Ban Nha'],
  'Özil – Sánchez – Giroud': ['M. Özil|Đức', 'A. Sánchez|Chile', 'O. Giroud|Pháp'], 'Pedro – Villa – Messi': ['Pedro|Tây Ban Nha', 'D. Villa|Tây Ban Nha', 'L. Messi|Argentina'], 'Kaká – Pirlo – Seedorf': ['Kaká|Brazil', 'A. Pirlo|Ý', 'C. Seedorf|Hà Lan'],
  'Gerrard – Alonso – Mascherano': ['S. Gerrard|Anh', 'Xabi Alonso|Tây Ban Nha', 'J. Mascherano|Argentina'], 'Busquets – Xavi – Iniesta': ['Sergio Busquets|Tây Ban Nha', 'Xavi|Tây Ban Nha', 'Iniesta|Tây Ban Nha'],
  'Rivaldo – Ronaldo – Ronaldinho': ['Rivaldo|Brazil', 'Ronaldo|Brazil', 'Ronaldinho|Brazil'], 'Best – Law – Charlton': ['G. Best|Bắc Ireland', 'B. Charlton|Anh'], 'Ronaldo – Benzema – Bale': ['Cristiano Ronaldo|Bồ Đào Nha', 'K. Benzema|Pháp', 'G. Bale|Wales'],
  'Salah – Firmino – Mané': ['M. Salah|Ai Cập', 'Roberto Firmino|Brazil', 'S. Mané|Senegal'], 'Müller – Ribéry – Robben': ['T. Müller|Đức', 'F. Ribéry|Pháp', 'A. Robben|Hà Lan'], 'Van Basten – Gullit – Rijkaard': ['M. van Basten|Hà Lan', 'R. Gullit|Hà Lan', 'F. Rijkaard|Hà Lan'],
  'Messi – Suárez – Neymar': ['L. Messi|Argentina', 'L. Suárez|Uruguay', 'Neymar Jr|Brazil'], 'Modrić – Casemiro – Kroos': ['L. Modrić|Croatia', 'Casemiro|Brazil', 'T. Kroos|Đức'],
};
// Tên đội trên lá → khoá team color trong game (Real Madrid = Madrid, Juventus lưu cả hai tên…).
const TEAM = {
  'Real Madrid': ['c:Madrid'], Barcelona: ['c:Barcelona'], 'Manchester United': ['c:Manchester Đỏ'], 'Manchester City': ['c:Manchester Xanh'], 'AC Milan': ['c:Milano'], 'Inter Milan': ['c:Inter'], Juventus: ['c:Juventus', 'c:Torino'],
  'Bayern Munich': ['c:Bayern'], 'Borussia Dortmund': ['c:Dortmund'], 'Paris Saint-Germain': ['c:Paris'], 'Olympique Marseille': ['c:Marseille'], 'Atlético Madrid': ['c:Atlético'], 'Bayer Leverkusen': ['c:Leverkusen'], 'PSV Eindhoven': ['c:PSV'], 'Deportivo La Coruña': ['c:Deportivo'],
  Uruguay: ['n:Uruguay'], Italy: ['n:Ý'], Germany: ['n:Đức'], England: ['n:Anh'], France: ['n:Pháp'], Spain: ['n:Tây Ban Nha'], Brazil: ['n:Brazil'], Argentina: ['n:Argentina'], Denmark: ['n:Đan Mạch'], Nigeria: ['n:Nigeria'], Croatia: ['n:Croatia'], Japan: ['n:Nhật Bản'], Netherlands: ['n:Hà Lan'],
};
const club = name => TEAM[name] ?? [`c:${name}`];
const STADIUM = {
  'Celtic Park': ['Celtic'], 'Stade Vélodrome': ['Olympique Marseille'], 'Parc des Princes': ['Paris Saint-Germain'], 'Johan Cruijff ArenA': ['Ajax'], 'Allianz Arena': ['Bayern Munich'], 'Estadio Monumental': ['River Plate'], 'La Bombonera': ['Boca Juniors'],
  'Signal Iduna Park': ['Borussia Dortmund'], 'San Siro': ['AC Milan', 'Inter Milan'], 'Old Trafford': ['Manchester United'], Wembley: ['England'], Anfield: ['Liverpool'], Maracanã: ['Brazil', 'Flamengo', 'Fluminense'], 'Spotify Camp Nou': ['Barcelona'], 'Santiago Bernabéu': ['Real Madrid'],
};
// Huấn luyện viên: những đội gắn liền với tên tuổi.
const COACH = {
  'Ottmar Hitzfeld': ['Borussia Dortmund', 'Bayern Munich'], 'Marcelo Lippi': ['Juventus', 'Italy'], 'Vicente del Bosque': ['Real Madrid', 'Spain'], 'Jupp Heynckes': ['Bayern Munich', 'Real Madrid'], 'Fabio Capello': ['AC Milan', 'Real Madrid', 'Roma'], 'Luis de la Fuente': ['Spain'],
  'Arsène Wenger': ['Arsenal'], 'Luis Enrique': ['Paris Saint-Germain', 'Barcelona'], 'Diego Simeone': ['Atlético Madrid'], 'Jürgen Klopp': ['Liverpool', 'Borussia Dortmund'], 'Carlo Ancelotti': ['Real Madrid', 'AC Milan'], 'José Mourinho': ['Porto', 'Chelsea', 'Inter Milan', 'Real Madrid'],
  'Johan Cruyff': ['Barcelona', 'Ajax'], 'Pep Guardiola': ['Barcelona', 'Manchester City', 'Bayern Munich'], 'Sir Alex Ferguson': ['Manchester United'],
};
const TEAMS = new Set(['WC', 'KE', 'ER', 'MC', 'UW', 'FKT']), title = c => c.name.split(' · ')[0];
const person = name => {
  if (name in ALIAS) return [ALIAS[name] ?? []].flat();
  const full = fold(name), [first, ...rest] = full.split(' '), short = rest.length ? `${first[0]}. ${rest.join(' ')}` : full;
  return [...people].filter(([, n]) => n === full || n === short).map(([k]) => k);
};
const known = t => t.startsWith('p:') ? people.has(t.slice(2)) : t.startsWith('c:') ? clubs.has(t.slice(2)) : nations.has(t.slice(2));
const out = {}, none = [];
for (const theme of catalog) if (!theme.secret) for (const c of theme.cards) {
  const name = title(c), list = STADIUM[name] ?? null;
  const raw = theme.code === 'FT' ? list.flatMap(club) : theme.code === 'MD' ? COACH[name].flatMap(club) : TEAMS.has(theme.code) ? name.split(' – ').flatMap(club)
    : (theme.code === 'DD' || theme.code === 'IT' ? GROUP[name] : person(name)).map(k => 'p:' + k);
  const fit = [...new Set(raw)].filter(known);
  if (fit.length) out[c.id] = fit; else none.push(`${c.id} ${c.name}`);
  if (process.argv.includes('--list')) console.log(theme.code, c.id, c.name, '→', fit.join(' ; ') || '(không)', raw.length > fit.length ? ` [bỏ ${raw.filter(t => !known(t)).join(', ')}]` : '');
}
writeFileSync(new URL('../src/album-fit.generated.json', import.meta.url), JSON.stringify(out) + '\n');
const team = Object.values(out).filter(f => !f[0].startsWith('p:')).length;
console.log(`${Object.keys(out).length} lá gắn được (${Object.keys(out).length - team} thẻ riêng, ${team} thẻ chung); ${none.length} lá chưa có cầu thủ / đội trong game:`); console.log(none.join('; '));
