import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/collection-3d');
const catalogFile = path.join(root, '../../tools/collection-3d/collection-catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const files = fs.readdirSync(path.join(root, 'assets'));
const cities = ['Glasgow','Marseille','Paris','Amsterdam','Munich','Buenos Aires','Buenos Aires','Dortmund','Milan','Manchester','London','Liverpool','Rio de Janeiro','Barcelona','Madrid'];
for (const code of ['ER','FT']) {
  const theme = catalog.themes.find(t => t.code === code);
  if (!theme || theme.cards.length !== 15) throw new Error(`Missing planned theme ${code}`);
  for (const [index, card] of theme.cards.entries()) {
    const matches = files.filter(f => f.startsWith(card.id+'-') && f.endsWith('.png'));
    if (matches.length !== 1) throw new Error(`Expected one artwork for ${card.id}, got ${matches.length}`);
    const bytes = fs.readFileSync(path.join(root,'assets',matches[0]));
    const factor = card.rarity === 'legendary' ? 2 : 1;
    if (bytes.readUInt32BE(16) !== 548*factor || bytes.readUInt32BE(20) !== 690*factor) throw new Error(`Invalid art aspect ratio ${card.id}`);
    card.frontAsset = './assets/' + matches[0];
    card.artworkStatus = 'complete';
    if (code === 'FT') card.subtitle = cities[index];
  }
  theme.artworkStatus = 'complete';
  theme.productionNote = code === 'ER'
    ? '2026-12-28: Original AI illustrations of historic rivalries; players and scenes are stylized, not records of specific matches.'
    : '2026-12-28: Original AI architectural illustrations based on current stadium identities, not archival photographs or exact surveyed designs. Camp Nou retains renovation context; Old Trafford is the existing venue.';
}
fs.writeFileSync(catalogFile, JSON.stringify(catalog,null,2)+'\n');
console.log('Registered 30 normalized cards in ER and FT.');
