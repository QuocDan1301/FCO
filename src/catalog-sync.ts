import type { Catalog } from './inventory-catalog';

// Gửi bộ dữ liệu game lên máy chủ: begin → cầu thủ + gói từng phần → commit (một giao dịch thay bản cũ). Dùng chung cho nút Đồng bộ trong game
// (inventory-server.ts) và scripts/sync-catalog.ts.
// Người dùng 2026-12-24 "Đồng bộ dữ liệu hiện tại quá chậm": trước đây 5.642 cầu thủ / 1.057 gói gửi 123 lượt nối đuôi (400 cầu thủ, 10 gói một lượt),
// phần lớn thời gian là chờ mạng. Giờ chia theo DUNG LƯỢNG (gói nhỏ gộp nhiều, gói to gộp ít nên lượt nào cũng nhẹ như nhau) và gửi song song vài lượt.
export const SYNC_CHUNK_CHARS = 350_000, SYNC_PARALLEL = 4;

/** Chia mảng thành các phần có dung lượng JSON tối đa `limit` (một phần tử to hơn mức đó thì đi riêng), giữ nguyên thứ tự. */
export function chunkBySize<T>(rows: readonly T[], limit = SYNC_CHUNK_CHARS): T[][] {
  const out: T[][] = []; let size = 0;
  for (const row of rows) {
    const n = JSON.stringify(row).length + 1;
    if (!out.length || size + n > limit) { out.push([]); size = 0; }
    out[out.length - 1].push(row); size += n;
  }
  return out;
}

/** Bảng chỉ số chi tiết cho Đấu trí chỉ số (fco_admin_duel_cards, 202701020005). Gửi sau khi chốt danh mục; mỗi phần ghi đè theo mã thẻ nên gửi song song được. */
export async function sendDuelCards(rows: readonly unknown[], run: (label: string, fn: string, args: Record<string, unknown>) => Promise<unknown>) {
  await Promise.all(chunkBySize(rows).map((part, i) => run(`chỉ số Đấu trí, phần ${i + 1}`, 'fco_admin_duel_cards', { p_rows: part })));
}

/** run: gọi hàm máy chủ (tự báo lỗi, tự thử lại nếu muốn). Lỗi một phần thì không gửi thêm phần nào và không chốt: dữ liệu đang dùng giữ nguyên. */
export async function sendCatalog<S>(catalog: Catalog, version: string, run: <T>(label: string, fn: string, args: Record<string, unknown>) => Promise<T>, progress: (done: number, total: number) => void = () => {}): Promise<S> {
  const jobs = [
    ...chunkBySize(catalog.players).map((rows, i) => ({ label: `cầu thủ, phần ${i + 1}`, fn: 'fco_admin_catalog_players', rows: rows as unknown[] })),
    ...chunkBySize(catalog.packs).map((rows, i) => ({ label: `gói, phần ${i + 1}`, fn: 'fco_admin_catalog_packs', rows: rows as unknown[] })),
  ];
  const total = jobs.length + 2; let done = 0, next = 0, failed = false;
  const step = () => progress(++done, total);
  await run('bắt đầu', 'fco_admin_catalog_begin', { p_version: version }); step();
  // Mỗi phần chứa mã cầu thủ / gói khác nhau nên ghi song song không đụng nhau.
  const worker = async () => {
    while (!failed && next < jobs.length) {
      const job = jobs[next++];
      try { await run(job.label, job.fn, { p_version: version, p_rows: job.rows }); step(); }
      catch (e) { failed = true; throw e; }
    }
  };
  // Chờ mọi lượt đang bay kết thúc rồi mới báo lỗi, để lần bấm lại không bị lượt cũ ghi chen vào.
  const results = await Promise.allSettled(Array.from({ length: SYNC_PARALLEL }, worker));
  const bad = results.find(r => r.status === 'rejected');
  if (bad) throw (bad as PromiseRejectedResult).reason;
  const state = await run<S>('chốt dữ liệu', 'fco_admin_catalog_commit', { p_version: version, p_rules: catalog.rules, p_players: catalog.players.length, p_packs: catalog.packs.length }); step();
  return state;
}
