// Hiệu ứng avatar + tên cho tài khoản Premium / Luxury (người chơi tự chọn ở Thông tin HLV). Máy chủ giữ lựa chọn và kiểm tra hạng
// (supabase/migrations/202611120011_fco_luxury.sql); đổi danh sách thì sửa cả ràng buộc check ở đó. Kiểu vẽ ở src/name-effects.css.
// luxury: hiệu ứng riêng của Luxury (vòng đôi, hạt sáng bay quanh avatar, vệt sáng lướt trên tên).
// royal: hiệu ứng độc quyền hạng Royal (nạp đủ 100.000 FC, migration 202611240003_fco_royal.sql): vòng ba lớp, quầng hào quang,
// hạt sáng quay hai chiều, tên ánh kim có vương miện; dùng lớp fx-lux + fx-rx.
// supreme: hiệu ứng độc quyền hạng Supreme (nạp đủ 200.000 FC, migration 202612100017_fco_supreme.sql): khung đôi cánh vàng kim xếp lớp lông
// (public/assets/supreme/frame-<id>.svg, vẽ bằng scripts/make-supreme-frames.py), tên ánh kim có biểu tượng cánh; dùng lớp fx-lux + fx-sp.
// imperial: hiệu ứng độc quyền hạng Imperial (nạp đủ 500.000 FC, migration 202612230004_fco_imperial.sql): khung rồng vàng quấn vòng, đội vương miện
// (public/assets/imperial/frame-<id>.webp, tách từ ảnh mẫu người dùng gửi bằng scripts/make-imperial-frames.py), tên ánh kim có vương miện; dùng lớp fx-lux + fx-im.
export type NameEffect = 'gold' | 'fire' | 'ice' | 'neon' | 'galaxy' | 'diamond' | 'aurora' | 'phoenix' | 'royal' | 'prism' | 'emperor' | 'nebula' | 'thunder' | 'sakura' | 'obsidian' | 'celestial' | 'seraph' | 'astral' | 'inferno' | 'abyss' | 'kimlong' | 'xichlong' | 'thanhlong' | 'tulong';
export const NAME_EFFECTS: { id: NameEffect; name: string; description: string; luxury?: boolean; royal?: boolean; supreme?: boolean; imperial?: boolean }[] = [
  { id: 'gold', name: 'Hoàng kim', description: 'Viền vàng xoay, tên ánh kim' },
  { id: 'fire', name: 'Lửa', description: 'Viền lửa bập bùng, tên đỏ cam' },
  { id: 'ice', name: 'Băng', description: 'Viền băng lấp lánh, tên xanh lạnh' },
  { id: 'neon', name: 'Neon', description: 'Viền và tên đổi màu cầu vồng' },
  { id: 'galaxy', name: 'Thiên hà', description: 'Viền tím xanh, tên ánh sao' },
  { id: 'diamond', name: 'Kim cương', description: 'Vòng bạc lấp lánh, hạt sáng nhấp nháy', luxury: true },
  { id: 'aurora', name: 'Cực quang', description: 'Xanh lá – lam – tím đổi màu như dải cực quang', luxury: true },
  { id: 'phoenix', name: 'Phượng hoàng', description: 'Lửa đỏ vàng bùng cháy, tàn lửa bay quanh', luxury: true },
  { id: 'royal', name: 'Hoàng gia', description: 'Vàng kim viền tím vương giả', luxury: true },
  { id: 'prism', name: 'Lăng kính', description: 'Cầu vồng xoay, tên đổi màu liên tục', luxury: true },
  { id: 'emperor', name: 'Hoàng đế', description: 'Vàng ròng viền đỏ son, vương miện toả sáng', royal: true },
  { id: 'nebula', name: 'Tinh vân', description: 'Hồng – tím – lam vũ trụ, sao lấp lánh xoay quanh', royal: true },
  { id: 'thunder', name: 'Lôi thần', description: 'Sét xanh trắng giật liên hồi, tên loé điện', royal: true },
  { id: 'sakura', name: 'Anh đào', description: 'Hồng phấn dịu dàng, cánh hoa bay quanh', royal: true },
  { id: 'obsidian', name: 'Hắc kim', description: 'Đen huyền viền vàng, ánh kim quét ngang', royal: true },
  { id: 'celestial', name: 'Thiên sứ', description: 'Trắng ngà ánh vàng, hào quang thánh thiện', royal: true },
  { id: 'seraph', name: 'Thiên dực', description: 'Đôi cánh vàng kim, lông tím – lam phát sáng', supreme: true },
  { id: 'astral', name: 'Tinh hà', description: 'Cánh bạc trắng, lông lam băng – ngọc bích', supreme: true },
  { id: 'inferno', name: 'Viêm đế', description: 'Cánh vàng đỏ, lông lửa cam – đỏ thẫm', supreme: true },
  { id: 'abyss', name: 'Hư không', description: 'Cánh hắc kim viền vàng, lông tím than – hồng', supreme: true },
  { id: 'kimlong', name: 'Kim Long', description: 'Rồng vàng bờm đỏ quấn vòng, vương miện hồng ngọc', imperial: true },
  { id: 'xichlong', name: 'Xích Long', description: 'Rồng đỏ son bờm vàng, lửa hồng rực cháy', imperial: true },
  { id: 'thanhlong', name: 'Thanh Long', description: 'Rồng xanh lam bờm ngọc, lửa băng lục lam', imperial: true },
  { id: 'tulong', name: 'Tử Long', description: 'Rồng tím huyền bờm hồng, lửa tím phát sáng', imperial: true },
];
export const isLuxuryEffect = (effect: unknown) => NAME_EFFECTS.some(e => e.id === effect && e.luxury);
export const isRoyalEffect = (effect: unknown) => NAME_EFFECTS.some(e => e.id === effect && e.royal);
export const isSupremeEffect = (effect: unknown) => NAME_EFFECTS.some(e => e.id === effect && e.supreme);
export const isImperialEffect = (effect: unknown) => NAME_EFFECTS.some(e => e.id === effect && e.imperial);
const tierClass = (effect: NameEffect) => isImperialEffect(effect) ? ' fx-lux fx-im' : isSupremeEffect(effect) ? ' fx-lux fx-sp' : isRoyalEffect(effect) ? ' fx-lux fx-rx' : isLuxuryEffect(effect) ? ' fx-lux' : '';
export const isNameEffect = (value: unknown): value is NameEffect => NAME_EFFECTS.some(effect => effect.id === value);
// Lớp CSS cho avatar / tên; không có hiệu ứng thì chuỗi rỗng.
export const avatarEffectClass = (effect: NameEffect | null | undefined) => isNameEffect(effect) ? ` fx-avatar fx-${effect}${tierClass(effect)}` : '';
export const nameEffectClass = (effect: NameEffect | null | undefined) => isNameEffect(effect) ? ` fx-name fx-${effect}${tierClass(effect)}` : '';
