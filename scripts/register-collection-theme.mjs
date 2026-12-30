import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const code=process.argv[2];
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/collection-3d');
const catalogFile=path.join(root,'../../tools/collection-3d/collection-catalog.json');
const catalog=JSON.parse(fs.readFileSync(catalogFile,'utf8'));
const theme=catalog.themes.find(t=>t.code===code);
const secret=code==='BL';
if(!theme || theme.cards.length!==(secret?5:15))throw new Error('Unexpected theme size');
if(secret && !fs.existsSync(path.join(root,'assets','tfc-secret-back.png')))throw new Error('Missing Secret back');
let ready=0;
for(const card of theme.cards){
  const file=card.id+'-Front.png';
  const source=path.join(root,'assets',file);
  if(card.artworkReview==='rejected' || !fs.existsSync(source)){
    card.artworkStatus='pending-revision';
    continue;
  }
  const b=fs.readFileSync(source), factor=['legendary','secret'].includes(card.rarity)?2:1;
  if(b.readUInt32BE(16)!==548*factor || b.readUInt32BE(20)!==690*factor)throw new Error('Invalid art dimensions: '+card.id);
  card.frontAsset='./assets/'+file;
  card.artworkStatus='complete';
  ready++;
}
if(!ready)throw new Error('No validated artwork; leaving original catalogue unchanged');
theme.artworkStatus=ready===theme.cards.length?'complete':'partial';
theme.productionNote='Original AI illustrations inspired by the catalogued subjects; not documentary photographs. All available artwork has a uniform 548:690 aspect ratio.';
fs.writeFileSync(catalogFile,JSON.stringify(catalog,null,2)+'\n');
console.log(`${theme.name}: ${ready}/${theme.cards.length} artworks registered.`);
