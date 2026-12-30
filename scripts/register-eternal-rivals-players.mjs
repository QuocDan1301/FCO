import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/collection-3d');
const catalogFile=path.join(root,'../../tools/collection-3d/collection-catalog.json');
const catalog=JSON.parse(fs.readFileSync(catalogFile,'utf8'));
const theme=catalog.themes.find(t=>t.code==='ER');
const asOf='2026-12-28';
// Current players checked against recent match lines/club and federation pages.
// Historical pairs intentionally remain in their shared club eras.
const pairs=[
  ['Oscar Gloukh','Anis Hadj Moussa','2026',{'erAjax':'https://english.ajax.nl/teams/ajax-1/oscar-gloukh/','erFeyenoord':'https://www.vi.nl/nieuws/feyenoord-mist-hadj-moussa-tegen-viking-fk'}],
  ['Vangelis Pavlidis','Diogo Costa','2026',{'erBenfica':'https://www.slbenfica.pt/pt-pt/agora/noticias/2026/12/08/futebol-benfica-pavlidis-avancado-do-mes-da-liga-betclic-em-novembro','erPorto':'https://www.uefa.com/uefachampionsleague/clubs/50064--fc-porto/squad/'}],
  ['Roman Yaremchuk','Andreas Tettei','2026',{'erOlympiacos':'https://www.olympiacos.org/en/2026/12/02/olympiacos-finish-top-with-a-3-0-victory/','erPanathinaikos':'https://www.pao.gr/en/player/98100/'}],
  ['Victor Osimhen','Kerem Aktürkoğlu','2026',{'erGalatasaray':'https://www.dha.com.tr/spor/galatasaray-fenerbahce-derbisinin-ilk-11leri-belli-oldu-2970069','erFenerbahce':'https://www.tff.org/Default.aspx?kisiID=1404693&pageId=526'}],
  ['Giorgian de Arrascaeta','Hulk','2026',{'erFlamengo':'https://www.flamengo.com.br/noticias/futebol/arrascaeta-celebra-bicampeonato-brasileiro-e-destaca-superacao-ao-longo-da-temporada','erFluminense':'https://static.fluminense.com.br/noticia/hulk-no-fluminense'}],
  ['Callum McGregor','Nico Raskin','2026',{'erCeltic':'https://www.celticfc.com/news/2026/december/02/callum-mcgregor-joins-celtic-s-600-club/','erRangers':'https://www.rangers.co.uk/article/team-news-mcinnes-names-side-to-face-celtic-2026-09-20/5eKExxcmA4fMPxceHPrw2N'}],
  ['Martin Ødegaard','James Maddison','2026',{'erLondon':'https://www.tottenhamhotspur.com/news/1270221/confirmed-line-ups-spurs-vs-arsenal-premier-league-december-2026'}],
  ['Harry Kane','Serhou Guirassy','2026',{'erKlassiker':'https://www.bvb.de/de/en/news/news-overview/news.html/2026/10/31/BVB-Earns-Point-in-Munich-Thanks-to-Goals-by-Guirassy-and-Silva.html'}],
  ['Erling Haaland','Bruno Fernandes','2026',{'erManchester':'https://live.mancity.com/news/mens/man-utd-v-city-match-preview-pl-13-sep-63924475'}],
  ['Kenan Yıldız','Lautaro Martínez','2026',{'erJuventus':'https://www.juventus.com/en/news/articles/serie-a-juventus-monza-squad-list','erInter':'https://www.inter.it/en/news/official-line-ups-inter-lazio-supercoppa-italiana-2026'}],
  ['Christian Pulisic','Nicolò Barella','2026',{'erMilan':'https://www.inter.it/en/news/ac-milan-inter-official-line-ups-serie-a-2026-27'}],
  ['Virgil van Dijk','Matheus Cunha','2026',{'erEngland':'https://www.manutd.com/en/news/report-liverpool-v-united-22-nov-2026'}],
  ['Juan Román Riquelme','Ariel Ortega','2008',{'erSuperclasico':'https://www.rsssf.org/tablesb/bocariverpro.html','erBocaRiver':'https://bolavip.com/ar/amp/boca/juan-roman-riquelme-eligio-al-mejor-jugador-de-river-que-enfrento-era-una-sensacion-rara'}],
  ['Sergio Ramos','Diego Godín','2014',{'erMadrid':'https://www.uefa.com/uefachampionsleague/news/0250-0c51093bd4a7-41ccc377a75c-1000%E2%80%93madrid-finally-fulfil-decima-dream/'}],
  ['Lionel Messi','Cristiano Ronaldo','2017',{'erClasico':'https://www.uefa.com/uefachampionsleague/news/0238-0e96c8cffe91-36a1d8ec4d36-1000--real-madrid-v-barcelona-sunday-s-clasico-in-depth/'}]
];
if(theme.cards.length!==pairs.length)throw new Error('Wrong ER count');
let updated=0, metadataUpdated=0, pending=0;
for(const [i,card] of theme.cards.entries()){
  const [left,right,era,sources]=pairs[i];
  const [leftClub,rightClub]=card.title.split(/\s+[–—-]\s+/);
  if(!leftClub||!rightClub)throw new Error('Invalid club pair: '+card.id);
  const base=path.basename(card.previousSelection?.frontAsset ?? card.frontAsset,'.png').replace(/-Players-2026$/,'');
  const newFile=base+'-Players-2026.png';
  if(!card.previousSelection)card.previousSelection={frontAsset:card.frontAsset};
  if(fs.existsSync(path.join(root,'assets',newFile))){
    const bytes=fs.readFileSync(path.join(root,'assets',newFile));
    const scale=card.rarity==='legendary'?2:1;
    if(bytes.readUInt32BE(16)!==548*scale||bytes.readUInt32BE(20)!==690*scale)throw new Error('Unexpected art dimensions: '+card.id);
    if(card.frontAsset!=='./assets/'+newFile)updated++;
    card.frontAsset='./assets/'+newFile;
    card.artworkStatus='complete';
  }else{
    card.frontAsset=null;
    card.artworkStatus='pending-revision';
    pending++;
  }
  if(!card.players)metadataUpdated++;
  card.players=[{name:left,club:leftClub},{name:right,club:rightClub}];
  card.subtitle='';
  card.era=era;
  card.reviewedAsOf=asOf;
  card.sourceKeys=Object.keys(sources);
  card.factNote=card.artworkStatus==='complete'?(era==='2026'?'Cặp đối đầu, cập nhật cuối năm 2026.':`Đối đầu huyền thoại, giai đoạn ${era}.`):'Đang chờ ảnh minh họa chính xác.';
  Object.assign(catalog.dataReview.sourceIndex,sources);
}
theme.dataReview={asOf,policy:'current-plus-iconic-pairs',summary:'Common–Rare: cầu thủ đang thuộc CLB năm 2026. Epic–Legendary: cặp cầu thủ biểu tượng cùng thời kỳ lịch sử.',sourceKeys:[...new Set(theme.cards.flatMap(c=>c.sourceKeys))],updatedCardIds:theme.cards.map(c=>c.id)};
theme.artworkStatus=pending?'partial':'complete';
theme.productionNote='2026-12-28: Artistic AI depictions of researched real players; only club names appear in the artwork and viewer. Unavailable depictions are explicitly pending. Original generic artwork archived as inactive assets.';
catalog.dataReview.updatedFrontAssets+=updated;
catalog.dataReview.updatedMetadataCards+=metadataUpdated;
fs.writeFileSync(catalogFile,JSON.stringify(catalog,null,2)+'\n');
console.log(`Registered ${15-pending} Eternal Rivals cards; ${pending} pending.`);
