// Tạo gói quà Bi Lắc bộ mới (2026-12-11): hàng bóng bl-n-*, quà mốc blm-n-*, Shop quà tích lũy đặc biệt blm-s-* trong src/packs.json từ
// scripts/data/bilac-v2-packs.json (do scripts/build-bilac-v2.py sinh từ danh sách quà người dùng gửi), kèm ảnh gói (scripts/compose-pack.py)
// và phiếu giảm thuế 35% (phieu-thue-35). Gói bl-* / blm-* cũ giữ nguyên (người chơi có thể còn trong kho).
//   npx tsx scripts/bilac-v2-packs.mts            xem thử: tên, số cầu thủ, khoảng OVR, giá
//   npx tsx scripts/bilac-v2-packs.mts --write    ghi src/packs.json (thay toàn bộ gói bl-n-* / blm-n-* / blm-s-* cũ) + ghép ảnh còn thiếu
//   thêm --art để ghép lại mọi ảnh.
// Giá gói = giá trị trung bình thẻ mở ra × 0,078 (cùng cách các gói quà sự kiện trước), làm tròn 3 chữ số.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = (f: string) => import(pathToFileURL(join(process.cwd(), 'src', f)).href);
const { customPack, packOdds, fixedLevel, ovr, isBilacPrizePack, isMilestonePack } = await mod('game.ts');
const { marketQuote } = await mod('market.ts');
const { packError } = await mod('admin/pack-rules.ts');
const WRITE = process.argv.includes('--write'), ART = process.argv.includes('--art');
// Tên mùa ghi trong tên gói / mô tả, và chữ in gốc trên ảnh gói từng mùa (khớp KEEP_TITLES của scripts/compose-pack.py: giữ nguyên chữ gốc).
const S: Record<string, string> = { dr: 'DR', up26: '26UP', uc: 'UC', spt: 'SPT', bdo: 'BDO', bld: 'BLD', gru: 'GRU', cu: 'CU', ut: 'UT', mdl: 'MDL', dc: 'DC', ep24: '24EP', lol: 'LOL', jnm: 'JNM', amb: 'FCA', hw23: '23HW', cc: 'CC', le: 'LE', wb: 'WB', rtn: 'RTN', fa: 'FA', hg: 'HG', origin: 'No.7', spl: 'SPL', ln: 'LN', hr24: '24HR', dcb: 'DCB', btb: 'BTB', cap: 'CAP', ebs: 'EBS', boe21: 'BOE21', juventus: 'JVA', eternal: 'ICON TM', ptg: 'PTG', hr25: '25HR' };
const TITLE: Record<string, string> = { origin: 'NUMBER 7', amb: 'FC AMBASSADOR', eternal: 'THE MOMENT', mdl: 'MEDALIST', uc: 'UC', ut: 'UT', cu: 'CU', gru: 'GRU', rtn: 'RTN', dc: 'DC', cc: 'CC', bld: 'BEST LEGENDS', wb: 'WONDERBOYS', spt: 'SPARTAN', bdo: 'BALLON D’OR', hw23: '23 HARD WORKER', ep24: '24 ENERGETIC PLAYER', le: 'LEGEND OF EUROPA', hg: 'HOME GROWN', spl: 'SPOTLIGHT', ln: 'LEGENDARY NUMBERS', fa: 'FREE AGENT', lol: 'LEGEND OF THE LOAN', hr24: '24 HEROES', dcb: 'DRAMATIC COMEBACKS', dr: 'DERBY RIVALS', cap: 'CAPTAIN CLASS', boe21: 'BEST OF EUROPE 21', btb: 'BACK TO BACK', ebs: 'EUROPEAN BEST STARS', juventus: 'AMBASSADOR JUVENTUS', jnm: 'JOURNEYMAN', up26: '26 UP', ptg: 'PATH TO GLORY', hr25: '25 HEROES' };
type D = { id: string; seasons: string[]; min?: number; top?: number; choose?: number; lv: [number, number]; excel: string; kind: 'prize' | 'milestone' };
const defs: D[] = JSON.parse(readFileSync('scripts/data/bilac-v2-packs.json', 'utf8'));
const MINE = (id: string) => /^(bl-n|blm-n|blm-s)-/.test(id) || id === 'phieu-thue-35';
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const lvName = ([a, b]: [number, number]) => b === 1 ? '' : a === b ? ` (+${b})` : ` (+${a}~+${b})`;
const lvText = ([a, b]: [number, number]) => b === 1 ? 'thẻ +1' : a === b ? `thẻ +${b}` : `thẻ +${a} đến +${b}`;

const out: any[] = [], art: string[][] = [];
for (const d of defs) {
  for (const s of d.seasons) if (!S[s] || !TITLE[s]) throw new Error(`thieu ten mua ${s}`);
  const END = d.kind === 'prize' ? ' Quà sự kiện Bi Lắc.' : ' Quà mốc sự kiện Bi Lắc.';
  const one = d.seasons.length === 1, names = d.seasons.map(s => S[s]).join(', '), dots = d.seasons.map(s => S[s].toUpperCase()).join(' · ');
  const back = `/assets/custom/${d.id}-back.webp`, base = { id: d.id, seasons: d.seasons, levels: d.lv, price: 0, range: '', published: true, eventOnly: true };
  const title = one ? TITLE[d.seasons[0]] : d.top ? 'TOP PRICE' : 'MULTI CLASS', kind = one ? 'Gói' : 'Gói hỗn hợp';
  const e: any = d.choose
    ? { ...base, name: `${names} chỉ định ${d.choose}${lvName(d.lv)}`, short: 'CHỈ ĐỊNH', title, minOvr: null, topPrice: d.choose, description: `Gói chỉ định ${dots}: tự chọn 1 trong ${d.choose} cầu thủ giá cao nhất, ${lvText(d.lv)}.${END}`, back, choose: true }
    : d.top
    ? { ...base, name: `${names} Top Price ${d.top}${lvName(d.lv)}`, short: 'TOP', title: 'TOP PRICE', minOvr: null, topPrice: d.top, description: `${kind} ${dots}, ${d.top} cầu thủ giá cao nhất, ${lvText(d.lv)}.${END}`, back }
    : d.min
    ? { ...base, name: `${names} ${d.min}+${lvName(d.lv)}`, short: one ? S[d.seasons[0]].toUpperCase() : 'MULTI', title, minOvr: d.min, topPrice: null, description: `${kind} ${dots}, cầu thủ OVR từ ${d.min}, ${lvText(d.lv)}.${END}`, back }
    : { ...base, name: `${names} All${lvName(d.lv)}`, short: one ? S[d.seasons[0]].toUpperCase() : 'MULTI', title, minOvr: null, topPrice: null, description: `${kind} ${dots}, ${lvText(d.lv)}.${END}`, back: one ? null : back };
  // Thứ tự khoá giống các gói có sẵn trong packs.json.
  const entry: any = { id: e.id, name: e.name, short: e.short, title: e.title, seasons: e.seasons, minOvr: e.minOvr, topPrice: e.topPrice, levels: e.levels, price: 0, description: e.description, range: '', back: e.back, published: true, eventOnly: true, ...(e.choose ? { choose: true } : {}) };
  const pack = customPack(entry);
  if (d.kind === 'prize' ? !isBilacPrizePack(pack) : !isMilestonePack(pack)) throw new Error('luat ' + d.id);
  const { pool, levels } = packOdds(pack);
  if (!pool.length) throw new Error('rong ' + d.id);
  if ((d.top ?? d.choose ?? 0) > pool.length) throw new Error(`${d.id}: can ${d.top ?? d.choose} cau thu, chi co ${pool.length}`);
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  const low = levels[0].level, high = levels[levels.length - 1].level;
  entry.range = `${Math.min(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? low })))}–${Math.max(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? high })))}`;
  entry.price = round3(ev * .078);
  const err = packError(entry);
  if (err) throw new Error(`${d.id}: ${err}`);
  out.push(entry);
  if (entry.back) art.push(['--id', d.id, '--title', entry.title, '--seasons', d.seasons.join(','), ...(d.choose ? ['--draft', String(d.choose)] : d.top ? ['--top-price', String(d.top)] : d.min ? ['--min-ovr', String(d.min)] : [])]);
  console.log(`${entry.id.padEnd(16)} ${entry.name.padEnd(46)} n=${String(pool.length).padStart(4)} OVR ${entry.range} EV ${String(Math.round(ev / 1e6)).padStart(6)}tr  gia ${entry.price.toLocaleString('vi-VN').padStart(13)}  ${entry.back ? 'ghep' : 'anh goc'}`);
}
if (WRITE) {
  const file = join(process.cwd(), 'src', 'packs.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const names = new Set(data.packs.filter((p: any) => !MINE(p.id)).map((p: any) => p.id));
  for (const e of out) if (names.has(e.id)) throw new Error('trung ma ' + e.id);
  // Phiếu giảm thuế 35% (Shop quà tích lũy đặc biệt): như phieu-thue-30, ảnh tự ghép từ ảnh phiếu 30% / 50% (scripts/build-bilac-v2.py không làm ảnh).
  const v30 = data.packs.find((p: any) => p.id === 'phieu-thue-30');
  const v35 = { ...v30, id: 'phieu-thue-35', name: 'Phiếu giảm thuế 35%', short: 'Phiếu 35%', title: '35%', description: v30.description.replace(/30%/g, '35%'), back: '/assets/custom/phieu-thue-35-back.webp', voucher: 35 };
  data.packs = [...data.packs.filter((p: any) => !MINE(p.id)), ...out, v35];
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('da ghi', out.length, 'goi bl-n / blm-n / blm-s + phieu-thue-35 vao src/packs.json');
  let made = 0;
  for (const args of art) {
    if (!ART && existsSync(`public/assets/custom/${args[1]}-back.webp`)) continue;
    execFileSync('python', ['scripts/compose-pack.py', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
    made++;
  }
  console.log('da ghep', made, 'anh /', art.length);
}