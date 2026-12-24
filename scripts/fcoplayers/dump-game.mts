// Danh sách thẻ trong game cho scripts/fcoplayers (OVR gốc trước khi nâng theo mùa: sourceOvr).
import { writeFileSync } from 'node:fs';
import { players } from '../../src/game';
import { sourceOvr } from '../../src/season-ovr';
const rows = players.map(p => ({ id: p.id, name: p.name, tier: p.tier, pos: p.pos, ovr: sourceOvr(p), wage: p.wage, nation: p.nation, club: p.club }));
writeFileSync(process.argv[2], JSON.stringify(rows));
console.log(rows.length);
