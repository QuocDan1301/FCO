import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve("public/collection-3d");
const catalogPath = path.join(root, "../../tools/collection-3d/collection-catalog.json");
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const asOf = "2026-12-28";
const sources = {
  fifaTitles: "https://www.fifa.com/en/tournaments/mens/worldcup/articles/teams-most-wins-titles-trophies",
  fifa2026: "https://inside.fifa.com/organisation/news/spain-crowned-world-cup-2026-champions-new-york-new-jersey",
  ballon: "https://www.uefa.com/ballondor/news/0287-195e642735da-0594342b9554-1000--history-of-the-ballon-d-or/",
  ballon2026: "https://ballondor.com/news/posts/who-won-the-ballon-dor-2026-and-all-the-ranking-points-reactions",
  uclHistory: "https://www.uefa.com/uefachampionsleague/news/0275-15407684c988-5b733e851bf5-1000--champions-league-winning-coaches-carlo-ancelotti-leads-th/",
  paris2026: "https://www.uefa.com/news-media/news/02a5-20901454177c-738c0ac757df-1000--champions-league-final-meet-the-teams/",
  fifpro2026: "https://www.fifpro.org/en/articles/2026/11/who-is-in-the-2026-fifpro-mens-world-11",
  caf2026: "https://www.cafonline.com/news/achraf-hakimi-and-temwa-chawinga-crowned-african-players-of-the-year-at-a-star-studded-2026-CAF-awards-ceremony-in-lagos/",
  afcLee: "https://www.the-afc.com/en/about_afc/afc_annual_awards.html/news/afc-asian-international-player-of-the-year-men-2026-lee-kang-in",
  afcBeiranvand: "https://www.the-afc.com/en/about_afc/afc_annual_awards.html/news/afc-player-of-the-year-2026-alireza-beiranvand",
  ballRanking: "https://ballondor.com/news/posts/mens-ballon-dor-discover-the-full-ranking-of-the-ballon-dor-2026",
  campNou: "https://www.fcbarcelona.com/en/club/instalaciones/spotify-camp-nou",
  cruijffArena: "https://www.johancruijffarena.nl/en/discover-the-arena/school-presentation/",
  bernabeu: "https://www.realmadrid.com/en-US/news/club/latest-news/el-bernabeu-cumple-79-anos-14-12-2026",
  uclSpeed: "https://www.uefa.com/uefachampionsleague/history/seasons/2026/statistics/players/?order=desc&sortBy=top_speed",
  uclLeagueRuns: "https://www.uefa.com/uefaeuropaleague/news/0253-0d7db9782def-52df73863f70-1000--longest-unbeaten-runs-in-european-league-football/",
  uclAllRuns: "https://www.uefa.com/uefachampionsleague/news/0253-0d7db978399b-90e7c0011830-1000--europe-s-longest-unbeaten-runs-in-all-competitions/",
  bayernRun: "https://www.bundesliga.com/en/bundesliga/news/bayern-munich-records-numbers-stats-125-years-muller-lewandowski-31093",
  barcaRun: "https://www.fcbarcelona.com/en/news/1666935/stat-of-the-day-43-games-without-defeat",
  leverkusenRun: "https://www.uefa.com/uefaeuropaleague/news/028d-1af3bf5e7e68-7d9202792002-1000--atalanta-3-0-leverkusen-lookman-treble-brings-uefa-europ/",
  perugia: "https://acperugiacalcio.com/en/history/",
  benfica: "https://www.slbenfica.pt/en-us/instalacoes/museu-benfica/ecras-interactivos/area-06/1972-73"
};
// Corrected to the exact CAF URL (case-sensitive on some servers).
sources.caf2026 = "https://www.cafonline.com/news/achraf-hakimi-and-temwa-chawinga-crowned-african-players-of-the-year-at-a-star-studded-2026-caf-awards-ceremony-in-lagos/?hl=en-US";

const byCode = new Map(catalog.themes.map(t => [t.code, t]));
const byId = new Map(catalog.themes.flatMap(t => t.cards.map(c => [c.id,c])));
const changed = [];
function update(id, newFields, note, keys) {
  const c = byId.get(id); assert(c, id);
  keys.forEach(k => assert(sources[k], k));
  if (newFields.title !== undefined || newFields.subtitle !== undefined || newFields.frontAsset !== undefined) {
    c.previousSelection ??= Object.fromEntries(["title","subtitle","frontAsset"].filter(k=>c[k]!==undefined).map(k=>[k,c[k]]));
  }
  Object.assign(c,newFields,{reviewedAsOf:asOf,factNote:note,sourceKeys:keys});
  changed.push(id);
}
const complete = [
  ["WC-06","Spain","2026","Spain", "Vô địch thế giới lần thứ hai năm 2026.",["fifa2026","fifaTitles"]],
  ["WC-07","Brazil","2002","Brazil","Lần vô địch World Cup gần nhất của Brazil.",["fifaTitles"]],
  ["WC-09","Italy","2006","Italy","Lần vô địch World Cup gần nhất của Italy.",["fifaTitles"]],
  ["WC-10","Germany","2014","Germany","Lần vô địch World Cup gần nhất của Đức.",["fifaTitles"]],
  ["GB-02","Harry Kane","2026","Harry-Kane","Quả bóng vàng nam 2026.",["ballon","ballon2026"]],
  ["GB-03","Ousmane Dembélé","2025","Ousmane-Dembele","Quả bóng vàng nam 2025.",["ballon"]],
  ["GB-04","Rodri","2024","Rodri","Quả bóng vàng nam 2024.",["ballon"]],
  ["GB-05","Karim Benzema","2022","Karim-Benzema","Quả bóng vàng nam 2022.",["ballon"]],
  ["GB-09","Luka Modrić","2018","Luka-Modric","Quả bóng vàng nam 2018.",["ballon"]],
  ["GB-11","Lionel Messi","2023","Lionel-Messi","Quả bóng vàng thứ tám, năm 2023.",["ballon"]],
  ["GB-13","Johan Cruyff","1974","Johan-Cruyff","Lần đoạt Quả bóng vàng gần nhất của Johan Cruyff.",["ballon"]],
  ["GB-15","Marco van Basten","1992","Marco-van-Basten","Lần đoạt Quả bóng vàng gần nhất của Marco van Basten.",["ballon"]],
  ["KE-03","Nottingham Forest","1980","Nottingham-Forest","Lần vô địch châu Âu gần nhất.",["uclHistory"]],
  ["KE-04","Manchester City","2023","Manchester-City","Vô địch châu Âu năm 2023.",["uclHistory"]],
  ["KE-06","Paris Saint-Germain","2026","Paris-Saint-Germain","Vô địch châu Âu lần thứ hai liên tiếp, năm 2026.",["uclHistory","paris2026"]],
  ["KE-10","Chelsea","2021","Chelsea","Lần vô địch châu Âu gần nhất.",["uclHistory"]],
  ["KE-11","Liverpool","2019","Liverpool","Lần vô địch châu Âu gần nhất.",["uclHistory"]],
  ["KE-13","Manchester United","2008","Manchester-United","Lần vô địch châu Âu gần nhất.",["uclHistory"]],
  ["KE-14","Barcelona","2015","Barcelona","Lần vô địch châu Âu gần nhất.",["uclHistory"]],
  ["KE-15","Real Madrid","2024","Real-Madrid","Lần vô địch châu Âu gần nhất.",["uclHistory"]]
];
for (const [id,title,subtitle,slug,fact,keys] of complete) {
  const file = `${id}-${slug}-${subtitle}.png`;
  const bytes=fs.readFileSync(path.join(root,"assets",file));
  assert.equal(bytes.toString("hex",0,8),"89504e470d0a1a0a",file);
  assert.equal(bytes.readUInt32BE(16)*690,bytes.readUInt32BE(20)*548,file);
  update(id,{title,subtitle,frontAsset:"./assets/"+file,artworkStatus:"complete"},fact,keys);
}

const planned = [
  ["FT-04","Johan Cruijff ArenA","Tên chính thức của sân tại Amsterdam.",["cruijffArena"]],
  ["FT-14","Spotify Camp Nou","Tên chính thức hiện tại; dùng hình ảnh hiện trạng cuối 2026, không dựng như công trình đã hoàn tất.",["campNou"]],
  ["LW-03","David Raya","Thủ môn FIFPRO Men's World 11 2026.",["fifpro2026"]],
  ["LW-04","Unai Simón","Găng tay vàng World Cup 2026.",["fifa2026"]],
  ["ID-01","Pau Cubarsí","FIFPRO Men's World 11 và Cầu thủ trẻ xuất sắc World Cup 2026.",["fifpro2026","fifa2026"]],
  ["ID-03","Achraf Hakimi","FIFPRO Men's World 11 và Cầu thủ châu Phi xuất sắc 2026.",["fifpro2026","caf2026"]],
  ["ID-04","Nuno Mendes","Hậu vệ FIFPRO Men's World 11 2026.",["fifpro2026"]],
  ["MM-01","Rodri","FIFPRO Men's World 11 và Quả bóng vàng World Cup 2026.",["fifpro2026","fifa2026"]],
  ["MM-02","Vitinha","Tiền vệ FIFPRO Men's World 11 2026.",["fifpro2026"]],
  ["MM-05","Jude Bellingham","Tiền vệ FIFPRO Men's World 11 2026.",["fifpro2026"]],
  ["GM-01","Erling Haaland","Tiền đạo FIFPRO Men's World 11 2026.",["fifpro2026"]],
  ["GM-02","Kylian Mbappé","Tiền đạo FIFPRO Men's World 11 2026.",["fifpro2026"]],
  ["FM-03","Khvicha Kvaratskhelia","Ngôi sao hàng công của PSG vô địch Champions League 2026.",["paris2026"]],
  ["FM-07","Lamine Yamal","Ngôi sao FIFPRO Men's World 11 2026.",["fifpro2026"]],
  ["SD-04","Achraf Hakimi","UEFA ghi nhận tốc độ 37 km/h tại Champions League 2025/26.",["uclSpeed"]],
  ["CL-02","Achraf Hakimi","Thủ lĩnh tuyển Morocco; CAF Player of the Year 2026.",["caf2026"]],
  ["DD-02","Vitinha – João Neves","Cặp tiền vệ tổ chức lối chơi PSG vô địch châu Âu 2025/26.",["paris2026"]],
  ["IT-01","Dembélé – Doué – Kvaratskhelia","Ba gương mặt trên hàng công PSG trong mùa vô địch châu Âu 2025/26.",["paris2026"]],
  ["MD-06","Luis de la Fuente","HLV tuyển Tây Ban Nha vô địch World Cup 2026.",["fifa2026","ballon2026"]],
  ["MD-08","Luis Enrique","HLV PSG bảo vệ chức vô địch Champions League 2026.",["paris2026","uclHistory"]],
  ["YP-04","Pau Cubarsí","Cầu thủ trẻ xuất sắc World Cup 2026.",["fifa2026"]],
  ["YP-06","Yan Diomande","Cầu thủ trẻ châu Phi xuất sắc 2026.",["caf2026"]],
  ["AK-03","Achraf Hakimi","Cầu thủ nam châu Phi xuất sắc 2026.",["caf2026"]],
  ["AK-04","Yassine Bounou","Thủ môn nam châu Phi xuất sắc 2026.",["caf2026"]],
  ["AH-05","Lee Kang-in","Cầu thủ quốc tế châu Á xuất sắc 2026.",["afcLee"]],
  ["AH-06","Alireza Beiranvand","Cầu thủ châu Á xuất sắc 2026.",["afcBeiranvand"]],
  ["SA-04","Vinícius Júnior","Cầu thủ Brazil trong danh sách Quả bóng vàng 2026.",["ballRanking"]],
  ["SA-09","Luis Díaz","Cầu thủ Colombia trong danh sách Quả bóng vàng 2026.",["ballRanking"]]
];
for(const [id,title,note,keys] of planned) update(id,{title},note,keys);
update("HM-03",{title:"Ferran Torres",subtitle:"The 2026 World Cup final winner"},"Bàn quyết định chung kết World Cup 2026 trong hiệp phụ.",["fifa2026"]);
update("UW-06",{subtitle:"1986–89 · 104 league games"},"104 trận bất bại ở giải vô địch quốc gia Romania, không phải mọi đấu trường.",["uclLeagueRuns"]);
update("UW-11",{subtitle:"2012–14 · 53 Bundesliga games"},"53 trận bất bại tại Bundesliga.",["bayernRun"]);
update("UW-12",{subtitle:"2017–18 · 43 La Liga games"},"43 trận bất bại tại La Liga.",["barcaRun"]);
update("UW-13",{subtitle:"2016–17 · 40 games"},"40 trận bất bại trên mọi đấu trường chính thức.",["uclAllRuns"]);
update("UW-14",{subtitle:"2023–24 · 51 games"},"51 trận bất bại trên mọi đấu trường, kết thúc ở chung kết Europa League; Bundesliga mùa đó bất bại.",["leverkusenRun"]);
update("UW-01",{},"Perugia bất bại tại Serie A 1978/79 nhưng đứng thứ hai; không gọi là vô địch.",["perugia"]);
update("UW-02",{},"Benfica vô địch giải quốc nội 1972/73, 28 thắng và 2 hòa.",["benfica"]);
update("FT-15",{},"Dùng hình ảnh sân Bernabéu hiện tại tính đến cuối năm 2026.",["bernabeu"]);

const policies={
 WC:["latest-plus-history","Mỗi đội từng vô địch có ít nhất một thẻ về lần gần nhất; giữ các kỳ World Cup kinh điển còn lại.",["fifaTitles","fifa2026"]],
 GB:["latest-plus-history","Bổ sung các chủ nhân gần nhất 2018–2026 chưa có. Giữ Matthews 1956 và các huyền thoại; mỗi người nhiều giải dùng năm đoạt gần nhất.",["ballon","ballon2026"]],
 KE:["latest-title","Mỗi CLB một lần vô địch mới nhất; bổ sung Man City và PSG. Giữ 15 vị trí và phân bố rarity.",["uclHistory","paris2026"]],
 ER:["historical-fixed","Rivalry là quan hệ lịch sử, không cập nhật theo kết quả một mùa.",[]],
 FT:["current-venue","Tên và hình ảnh sân ở thời điểm dựng ảnh; giữ cấu trúc biểu tượng, không dùng thiết kế tương lai như đã hoàn tất.",["campNou","cruijffArena","bernabeu"]],
 LW:["legacy-and-current","Kết hợp thủ môn huyền thoại với người có thành tích quốc tế mới nhất.",["fifpro2026","fifa2026"]],
 ID:["legacy-and-current","Bổ sung hậu vệ World 11 2026, giữ biểu tượng phòng ngự lịch sử.",["fifpro2026"]],
 MM:["legacy-and-current","Bổ sung các tiền vệ World 11 2026, giữ nhạc trưởng kinh điển.",["fifpro2026"]],
 GM:["legacy-and-current","Bổ sung tiền đạo trong World 11 2026; không gọi danh sách này là bảng xếp hạng bàn thắng.",["fifpro2026"]],
 FM:["legacy-and-current","Bổ sung nghệ sĩ sân cỏ hiện đại; chọn theo phong cách, không phải xếp hạng thống kê.",["fifpro2026","paris2026"]],
 SD:["legacy-and-current","Bổ sung Hakimi với tốc độ đo trong giải cụ thể; không so sánh số đo lịch sử khác phương pháp.",["uclSpeed"]],
 FK:["skill-history","Giữ các chuyên gia sút phạt; xác minh số bàn đá phạt và phạm vi trước khi in thống kê.",[]],
 CL:["legacy-and-current","Thêm thủ lĩnh hiện đại; kiểm tra vai trò đội trưởng theo đúng thời kỳ trên từng ảnh.",["caf2026"]],
 OC:["historical-fixed","Chỉ chọn các huyền thoại gắn bó trọn sự nghiệp cầu thủ cấp CLB; không thay theo phong độ hiện nay.",[]],
 DD:["legacy-and-current","Thêm cặp tiền vệ PSG 2025/26; giữ các cặp ăn ý trong lịch sử.",["paris2026"]],
 IT:["legacy-and-current","Thêm bộ ba tấn công PSG 2025/26; giữ các bộ ba lịch sử.",["paris2026"]],
 HM:["historic-moment","Giữ đúng mốc của từng khoảnh khắc; bổ sung bàn quyết định World Cup 2026.",["fifa2026"]],
 MC:["historic-event","Giữ các màn ngược dòng lịch sử; xác minh lượt trận, tỉ số và mùa giải khi dựng từng ảnh.",[]],
 UW:["defined-scope","Phân biệt bất bại cả mùa giải quốc nội, chuỗi quốc nội nhiều mùa và chuỗi mọi đấu trường. Không gọi mọi đội trong danh sách là nhà vô địch.",["uclLeagueRuns","uclAllRuns","bayernRun","barcaRun","leverkusenRun","perugia","benfica"]],
 DL:["historic-rivalry","Giữ biểu tượng derby; xác minh áo đấu và đối thủ trong từng thời kỳ.",[]],
 MD:["legacy-and-current","Bổ sung HLV vô địch thế giới và châu Âu 2026; giữ các HLV lịch sử.",["fifa2026","uclHistory"]],
 YP:["breakthrough","Ưu tiên tài năng bùng nổ sớm có thành tích mới, giữ các huyền thoại thời trẻ.",["fifa2026","caf2026"]],
 AK:["legacy-and-current","Bổ sung người thắng giải cầu thủ và thủ môn nam châu Phi 2026.",["caf2026"]],
 AH:["legacy-and-current","Bổ sung hai người thắng giải cầu thủ nam châu Á 2026.",["afcLee","afcBeiranvand"]],
 SA:["legacy-and-current","Bổ sung cầu thủ Nam Mỹ trong danh sách Ballon d'Or 2026, giữ di sản nghệ thuật.",["ballRanking"]],
 IC:["historic-moment","Giữ đúng động tác ăn mừng biểu tượng, không đổi theo đội bóng hiện tại.",[]],
 FKT:["historic-kit","Giữ đúng mùa và mẫu áo lịch sử; đây không phải bộ áo mới nhất.",[]],
 LN:["historic-number","Giữ số áo biểu tượng theo thời kỳ huyền thoại; không dùng số áo tại CLB hiện tại thay thế.",[]],
 FH:["historical-fixed","Chủ đề chủ đích vinh danh những thần tượng một thời, không thay bằng ngôi sao đương thời.",[]],
 FI:["historical-fixed","Giữ huyền thoại vượt thời gian, không thay vì thiếu thành tích mới.",[]],
 BL:["exclusive-legacy","Giữ 5 Secret đã chốt. Không thay theo một mùa giải.",[]]
};
for(const theme of catalog.themes){
  const [policy,summary,keys]=policies[theme.code]??[];
  assert(policy,theme.code);
  theme.dataReview={asOf,policy,summary,sourceKeys:keys,updatedCardIds:theme.cards.filter(c=>changed.includes(c.id)).map(c=>c.id)};
  if(["WC","GB","KE"].includes(theme.code))theme.productionNote="2026-12-28: Updated front artwork and data together. Old artworks retained as inactive archive. New art is original AI illustration; two Legendary files are proportionally upscaled from their revised sheets.";
}
byCode.get("UW").concept="Những đội bóng bất bại: ghi rõ giải đấu, giai đoạn và phạm vi chuỗi.";
catalog.dataRevision=asOf;
catalog.dataReview={
  asOf,scope:"Roster-policy review of all 31 themes and source verification of the updated award/record/venue facts. Planned historical cards still require individual event, kit and portrait verification before artwork production.",
  sourceIndex:sources,
  updatedFrontAssets:complete.length,
  updatedMetadataCards:changed.length,
  selectedPolicy:"latest-plus-history",
  historicalExceptions:"Keep historically meaningful moments, original firsts, historic kits and exclusive Secret identities. Rarity is TFC's collectible design level, not an objective merit ranking."
};
catalog.note="Chủ đề hiện được rà soát đến 28/12/2026. 3 bộ đầu đã đồng bộ dữ liệu và ảnh; các bộ còn lại là danh mục thiết kế. Cần xác minh từng hình ảnh, áo đấu và mốc lịch sử trước khi xuất artwork. Rarity là phân tầng sưu tầm của TFC, không dùng để xếp hạng năng lực thực tế.";
assert.equal(catalog.themes.length,31);
assert.equal(catalog.themes.reduce((n,t)=>n+t.cards.length,0),455);
assert.equal(new Set(catalog.themes.flatMap(t=>t.cards.map(c=>c.id))).size,455);
for(const theme of catalog.themes){
  const expected=theme.code==="BL"?{secret:5}:{common:6,uncommon:4,rare:2,epic:2,legendary:1};
  for(const [rarity,count] of Object.entries(expected))assert.equal(theme.cards.filter(c=>c.rarity===rarity).length,count,theme.code+" "+rarity);
}
fs.writeFileSync(catalogPath,JSON.stringify(catalog,null,2)+"\n");
console.log(`Reviewed ${catalog.themes.length} themes / 455 cards; ${complete.length} revised front assets; ${changed.length} updated or clarified card records.`);
