import data from './player-career.json';

// 2026-12-27: D. Dumfries nhập tay (Real Madrid từ 2026); script chỉ ghi đè khi nguồn có tên này.
// Sự nghiệp CLB theo tên cầu thủ (src/player-career.json, nguồn fifaaddict, scripts/build-player-career.mjs): [[năm, CLB], ...], mới nhất trước.
const table = data as unknown as Record<string, [string, string][]>;
export const careerOf = (name: string): [string, string][] | null => table[name] ?? null;
