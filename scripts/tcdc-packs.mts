// Tạo gói quà Thăng cấp đỉnh cao (2026-12-24): quà quanh bàn + hộp quà td-*, quà mốc / Shop / lên cấp tdm-* trong src/packs.json từ
// scripts/data/tcdc-packs.json (do scripts/build-tcdc-packs.py sinh), kèm phiếu giảm thuế còn thiếu (20 / 25 / 45 / 60 %) và ảnh gói (scripts/compose-pack.py).
//   npx tsx scripts/tcdc-packs.mts            xem thử: tên, số cầu thủ, khoảng OVR, giá
//   npx tsx scripts/tcdc-packs.mts --write    ghi src/packs.json (thay toàn bộ gói td-* / tdm-* cũ) + ghép ảnh còn thiếu (4 tiến trình song song)
//   thêm --art để ghép lại mọi ảnh.
// Giá gói = giá trị trung bình thẻ mở ra × 0,078 (cùng cách các gói quà sự kiện trước), làm tròn 3 chữ số.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = (f: string) => import(pathToFileURL(join(process.cwd(), 'src', f)).href);
const { customPack, packOdds, fixedLevel, ovr, isBilacPrizePack, isMilestonePack } = await mod('game.ts');
const { marketQuote } = await mod('market.ts');
const { packError } = await mod('admin/pack-rules.ts');
const WRITE = process.argv.includes('--write'), ART = process.argv.includes('--art');
// Tên mùa ghi trong tên gói / mô tả, và chữ in gốc trên ảnh gói từng mùa (khớp KEEP_TITLES của scripts/compose-pack.py: giữ nguyên chữ gốc).
const S: Record<string, string> = { dr: 'DR', up26: '26UP', uc: 'UC', spt: 'SPT', bdo: 'BDO', bld: 'BLD', gru: 'GRU', cu: 'CU', ut: 'UT', mdl: 'MDL', dc: 'DC', ep24: '24EP', lol: 'LOL', jnm: 'JNM', amb: 'FCA', hw23: '23HW', cc: 'CC', le: 'LE', wb: 'WB', rtn: 'RTN', fa: 'FA', hg: 'HG', origin: 'No.7', spl: 'SPL', ln: 'LN', hr24: '24HR', dcb: 'DCB', btb: 'BTB', cap: 'CAP', ebs: 'EBS', boe21: 'BOE21', juventus: 'JVA', eternal: 'ICON TM', ptg: 'PTG', hr25: '25HR', ch: 'CH', prm: 'PRIME', ts25: '25TS' };
const TITLE: Record<string, string> = { origin: 'NUMBER 7', amb: 'FC AMBASSADOR', eternal: 'THE MOMENT', mdl: 'MEDALIST', uc: 'UC', ut: 'UT', cu: 'CU', gru: 'GRU', rtn: 'RTN', dc: 'DC', cc: 'CC', bld: 'BEST LEGENDS', wb: 'WONDERBOYS', spt: 'SPARTAN', bdo: 'BALLON D’OR', hw23: '23 HARD WORKER', ep24: '24 ENERGETIC PLAYER', le: 'LEGEND OF EUROPA', hg: 'HOME GROWN', spl: 'SPOTLIGHT', ln: 'LEGENDARY NUMBERS', fa: 'FREE AGENT', lol: 'LEGEND OF THE LOAN', hr24: '24 HEROES', dcb: 'DRAMATIC COMEBACKS', dr: 'DERBY RIVALS', cap: 'CAPTAIN CLASS', boe21: 'BEST OF EUROPE 21', btb: 'BACK TO BACK', ebs: 'EUROPEAN BEST STARS', juventus: 'AMBASSADOR JUVENTUS', jnm: 'JOURNEYMAN', up26: '26 UP', ptg: 'PATH TO GLORY', hr25: '25 HEROES', ch: 'CONTINENTAL HEROES', prm: 'PRIME', ts25: 'TEAM OF THE SEASON' };
type D = { id: string; seasons: string[]; min?: number; top?: number; choose?: number; lv: [number, number]; excel: string; kind: 'prize' | 'milestone' };
const defs: D[] = JSON.parse(readFileSync('scripts/data/tcdc-packs.json', 'utf8'));
const MINE = (id: string) => /^(td|tdm)-/.test(id);
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const lvName = ([a, b]: [number, number]) => b === 1 ? '' : a === b ? ` (+${b})` : ` (+${a}~+${b})`;
const lvText = ([a, b]: [number, number]) => b === 1 ? 'thẻ +1' : a === b ? `thẻ +${b}` : `thẻ +${a} đến +${b}`;

const out: any[] = [], art: string[][] = [];
for (const d of defs) {
  for (const s of d.seasons) if (!S[s] || !TITLE[s]) throw new Error(`thieu ten mua ${s}`);
  const END = d.kind === 'prize' ? ' Quà sự kiện Thăng cấp đỉnh cao.' : ' Quà mốc sự kiện Thăng cấp đỉnh cao.';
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
  // Phiếu giảm thuế còn thiếu: như phieu-thue-30, đặt ngay sau các phiếu có sẵn trong file (cuối danh sách cũng được — trang quản trị tự gom nhóm).
  const v30 = data.packs.find((p: any) => p.id === 'phieu-thue-30');
  const vouchers = [20, 25, 45, 60].filter(n => !data.packs.some((p: any) => p.id === `phieu-thue-${n}`))
    .map(n => ({ ...v30, id: `phieu-thue-${n}`, name: `Phiếu giảm thuế ${n}%`, short: `Phiếu ${n}%`, title: `${n}%`, description: v30.description.replace(/30%/g, `${n}%`), back: `/assets/custom/phieu-thue-${n}-back.webp`, voucher: n }));
  data.packs = [...data.packs.filter((p: any) => !MINE(p.id)), ...out, ...vouchers];
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('da ghi', out.length, 'goi td-* / tdm-* +', vouchers.length, 'phieu vao src/packs.json');
  const jobs = [...[20, 25, 45, 60].map(n => ['scripts/compose-voucher.py', '--pct', String(n), '--out', `public/assets/custom/phieu-thue-${n}-back.webp`]), ...art.map(a => ['scripts/compose-pack.py', ...a])]
    .filter(a => ART || !existsSync(a[0].includes('voucher') ? a[4] : `public/assets/custom/${a[2]}-back.webp`));
  let made = 0;
  const next = async (): Promise<void> => { const a = jobs.shift(); if (!a) return;
    await new Promise<void>((ok, no) => execFile('python', a, { env: { ...process.env, PYTHONUTF8: '1' } }, (e, _o, err) => e ? no(new Error(`${a[2]}: ${err}`)) : ok())); made++; return next(); };
  await Promise.all([1, 2, 3, 4].map(next));
  console.log('da ghep', made, 'anh');
}
