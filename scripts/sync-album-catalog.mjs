// Source of truth: the reviewed 3D collection. Generate the demo data and an
// explicitly requested SQL seed migration (never touch a deployed database).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = JSON.parse(fs.readFileSync(path.join(root, 'tools/collection-3d/collection-catalog.json'), 'utf8'));
const vietnamese = {
  WC:'Nhà vô địch thế giới', GB:'Quả bóng vàng', KE:'Ông vua châu Âu', ER:'Kỳ phùng địch thủ', FT:'Thánh địa bóng đá', LW:'Bức tường cuối cùng',
  ID:'Hàng phòng ngự thép', MM:'Nhạc trưởng tuyến giữa', GM:'Cỗ máy săn bàn', FM:'Những ảo thuật gia', SD:'Những vị thần tốc độ', FK:'Bậc thầy sút phạt',
  CL:'Di sản thủ lĩnh', OC:'Huyền thoại một câu lạc bộ', DD:'Những cặp đôi hoàn hảo', IT:'Những bộ ba huyền thoại', HM:'Khoảnh khắc lịch sử',
  MC:'Những cuộc lội ngược dòng kỳ diệu', UW:'Chiến binh bất bại', DL:'Những trận derby kinh điển', MD:'Bậc thầy chiến thuật', YP:'Những thần đồng bóng đá',
  AK:'Những vị vua châu Phi', AH:'Những người hùng châu Á', SA:'Vũ điệu Nam Mỹ', IC:'Những màn ăn mừng biểu tượng', FKT:'Những bộ áo đấu kinh điển',
  LN:'Những số áo huyền thoại', FH:'Những người hùng bị lãng quên', FI:'Những tượng đài bất tử', VP:'Tự hào Việt Nam', BL:'Vượt ngoài huyền thoại',
};
// Kho GitHub công khai: danh tính, ảnh, phim 5 lá Secret chỉ nằm ở private/ (không commit) và Supabase Storage (bucket album-secret).
const secretDir = path.join(root, 'private/album-secret'), secretUrl = '/storage/album-secret/';
const ranks = { common:1, uncommon:2, rare:3, epic:4, legendary:5, secret:6 };
const tiers = [1,1,1,1,1,1,2,2,2,2,3,3,4,4,5];
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');
const fail = message => { throw new Error(message); };
// PNG gốc chỉ nằm trên máy; game dùng bản .webp cùng tên (scripts/make-album-webp.py).
const webpSize = b => {
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return [0, 0];
  const kind = b.toString('latin1', 12, 16);
  return kind === 'VP8X' ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : kind === 'VP8 ' ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff] : [0, 0];
};
const ids = new Set(), paths = new Set();
const themes = source.themes.map(t => {
  if (!vietnamese[t.code]) fail(`Missing Vietnamese theme: ${t.code}`);
  // Keep all original IDs (including the five pre-existing Secret IDs 3101–3105).
  // Vietnam Pride is the new page: reserve 3201–3215 even though it displays before Secret.
  const number = t.code === 'BL' ? 31 : t.code === 'VP' ? 32 : t.order;
  const cards = t.cards.map((c, i) => {
    const id = number * 100 + i + 1, rarity = ranks[c.rarity];
    if (ids.has(id) || !rarity || rarity !== (t.code === 'BL' ? 6 : tiers[i])) fail(`Invalid ID/rarity: ${c.id}`);
    ids.add(id);
    if (c.artworkStatus !== 'complete' || !c.frontAsset?.startsWith(`./assets/${c.id}-`) || !/^\.\/assets\/[A-Za-z0-9_-]+\.png$/.test(c.frontAsset)) fail(`Artwork missing or unexpected: ${c.id}`);
    // Lá Secret: tên ảnh trên web phải ngẫu nhiên, không suy ra được từ mã lá.
    if (t.code === 'BL' ? !/^\.\/assets\/card-[0-9a-f]{10}\.webp$/.test(c.webAsset ?? '') : c.webAsset) fail(`Unexpected web artwork name: ${c.id}`);
    const image = c.webAsset ? secretUrl + path.basename(c.webAsset) : '/collection-3d/' + c.frontAsset.replace(/\.png$/, '.webp').slice(2);
    if (paths.has(image)) fail(`Repeated artwork path: ${image}`);
    paths.add(image);
    const file = c.webAsset ? path.join(secretDir, 'tai-len', path.basename(image)) : path.join(root, 'public', image.slice(1));
    if (c.webAsset && !fs.existsSync(file.replace('card-', 'film-').replace('.webp', '.mp4'))) fail(`Missing film for ${c.id}`);
    if (!fs.existsSync(file)) fail(`Missing WebP for ${c.id}; run python scripts/make-album-webp.py`);
    const art = fs.readFileSync(file);
    const factor = rarity >= 5 ? 2 : 1;
    const [width, height] = webpSize(art);
    // The first two historic sheets use the preview's legacy source sizes; the UI
    // displays every card in the same 548:690 frame without changing source assets.
    const legacy = t.code === 'WC' || t.code === 'GB';
    if (width < 1 || height < 1 || (!legacy && (width !== 548 * factor || height !== 690 * factor))) fail(`Invalid WebP ratio/resolution: ${c.id}`);
    const note = t.code === 'BL' ? `${c.secretNote} – ${c.subtitle}` : [c.subtitle, c.factNote].filter(Boolean).join(' · ') || null;
    const duplicate = t.cards.filter(x => x.title === c.title).length > 1;
    const name = duplicate && c.subtitle ? `${c.title} · ${c.subtitle}` : c.title;
    return { id, name, rarity, image, ...(note ? { note } : {}) };
  });
  if (cards.length !== (t.code === 'BL' ? 5 : 15)) fail(`Wrong card count: ${t.code}`);
  return { id:slug(t.name), en:t.name, vi:vietnamese[t.code], code:t.code, sort:t.order, secret:t.code === 'BL', cards };
});
if (themes.length !== 32 || ids.size !== 470 || new Set(themes.map(t=>t.id)).size !== 32) fail('Expected 32 themes, 470 unique cards');
const secrets = themes.find(t => t.secret).cards;
// Bản đưa vào game + kho: lá Secret chỉ có mã và độ hiếm.
const open = themes.map(t => t.secret ? { ...t, cards: t.cards.map((c, i) => ({ id: c.id, name: `Lá bí mật ${i + 1}`, rarity: c.rarity, image: null })) } : t);
const json = JSON.stringify(open, null, 2) + '\n';
const target = path.join(root, 'src/album-catalog.generated.json');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== json) fail('Album data out of sync; run node scripts/sync-album-catalog.mjs');
} else fs.writeFileSync(target, json);

const quote = x => x == null ? 'null' : `'${String(x).replaceAll("'", "''")}'`;
const sql = `-- SỔ SƯU TẦM · danh mục 32 chủ đề, 470 lá bài (ảnh WebP), quà đủ bộ và kho ảnh Secret.
-- Tạo bằng scripts/sync-album-catalog.mjs. Chạy sau 202612270011, 202612270012, 202612270013. Chạy lại được.
-- Không mở sổ, không đổi tỉ lệ, không đụng lá người chơi đang có.
-- 5 lá Secret (3101–3105) ở đây chỉ có mã: tên, ảnh, phim KHÔNG nằm trong kho GitHub mà do file riêng private/album-secret/so-suu-tam-secret.sql
-- điền sau khi đã tải ảnh + phim lên bucket album-secret. Chạy lại file này không xoá phần đã điền.
begin;
insert into public.fco_album_pages (id, name, sort, secret, active, reward) values
${open.map(t=>`  (${quote(t.id)}, ${quote(t.vi)}, ${t.sort}, ${t.secret}, true, '[{"fc":${t.secret ? 50000 : 5000}}]')`).join(',\n')}
on conflict (id) do update set name = excluded.name, sort = excluded.sort, secret = excluded.secret, reward = excluded.reward;

insert into public.fco_album_cards (id, page_id, name, rarity, sort, image, note) values
${open.flatMap(t=>t.cards.map((c,i)=>`  (${c.id}, ${quote(t.id)}, ${quote(c.name)}, ${c.rarity}, ${i+1}, ${quote(c.image)}, ${quote(c.note)})`)).join(',\n')}
on conflict (id) do update set name = excluded.name, rarity = excluded.rarity, sort = excluded.sort, image = excluded.image, note = excluded.note
where public.fco_album_cards.page_id = excluded.page_id and excluded.rarity < 6;

-- Mã lá đã thuộc trang khác thì dừng: không bao giờ đổi lá người chơi đang giữ sang lá khác.
do $$
begin
  if (select count(*) from public.fco_album_cards where (id, page_id) in (
${open.flatMap(t=>t.cards.map(c=>`    (${c.id}, ${quote(t.id)})`)).join(',\n')}
  )) <> 470 then raise exception 'FCO_ALBUM_CATALOG_ID_CONFLICT'; end if;
end $$;

-- Kho ảnh + phim Secret: ai có đúng đường dẫn thì xem được (tên file ngẫu nhiên, máy chủ chỉ gửi cho người đã sở hữu lá);
-- không có policy nào trên storage.objects cho bucket này nên người chơi không liệt kê, tải lên hay xoá được.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('album-secret', 'album-secret', true, 10485760, array['image/webp', 'video/mp4'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
commit;
notify pgrst, 'reload schema';
`;
// File riêng: không commit, không gửi cho ai.
const files = secrets.flatMap(c => [path.basename(c.image), path.basename(c.image).replace('card-', 'film-').replace('.webp', '.mp4')]);
const privateSql = `-- SỔ SƯU TẦM · tên + ảnh 5 lá Secret. FILE RIÊNG: không đưa lên GitHub, không gửi cho người chơi.
-- Chạy sau 202612300005_fco_album_catalog.sql VÀ sau khi đã tải 10 file trong private/album-secret/tai-len lên Storage → bucket album-secret. Chạy lại được.
begin;
do $$
declare thieu text;
begin
  select string_agg(f, ', ') into thieu from unnest(array[${files.map(quote).join(', ')}]) f
    where not exists (select 1 from storage.objects o where o.bucket_id = 'album-secret' and o.name = f);
  if thieu is not null then raise exception 'Chưa tải đủ file lên bucket album-secret, còn thiếu: %', thieu; end if;
end $$;
update public.fco_album_cards c set name = v.name, image = v.image, note = v.note
from (values
${secrets.map(c=>`  (${c.id}, ${quote(c.name)}, ${quote(c.image)}, ${quote(c.note)})`).join(',\n')}
) v(id, name, image, note) where c.id = v.id and c.rarity = 6;
do $$
begin
  if (select count(*) from public.fco_album_cards where rarity = 6 and image like '/storage/album-secret/%') <> 5 then
    raise exception 'Chưa có đủ 5 lá Secret: chạy 202612300005_fco_album_catalog.sql trước.';
  end if;
end $$;
commit;
`;
const privateFiles = { 'cards.json': JSON.stringify(secrets, null, 2) + '\n', 'so-suu-tam-secret.sql': privateSql };
for (const [name, text] of Object.entries(privateFiles)) {
  const file = path.join(secretDir, name);
  if (!process.argv.includes('--check')) fs.writeFileSync(file, text);
  else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) fail(`private/album-secret/${name} is out of sync`);
}
const i = process.argv.indexOf('--migration');
if (i !== -1) {
  const name = process.argv[i+1];
  if (!/^\d{12}_fco_album_catalog(?:_[a-z0-9_]+)?\.sql$/.test(name ?? '')) fail('Provide a new dated album catalog migration filename.');
  const out = path.join(root,'supabase/migrations',name);
  if (fs.existsSync(out) && fs.readFileSync(out,'utf8') !== sql) fail('Refusing to rewrite a previous migration; choose a new timestamp.');
  fs.writeFileSync(out,sql);
} else if (process.argv.includes('--check')) {
  const migrations = fs.readdirSync(path.join(root,'supabase/migrations')).filter(n=>/^\d{12}_fco_album_catalog(?:_[a-z0-9_]+)?\.sql$/.test(n)).sort();
  if (!migrations.length || fs.readFileSync(path.join(root,'supabase/migrations',migrations.at(-1)),'utf8') !== sql) fail('Catalog seed is out of sync; generate a new migration.');
}
console.log(`Album: ${themes.length} themes, ${ids.size} cards, artwork and sizes verified.`);
