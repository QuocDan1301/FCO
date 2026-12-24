// Tường LED cong của sân khấu kết quả (2026-12-23, nguồn D:\FCOvv-tmp\packfx\wall.py): phông dựng bằng Blender để mặt tường đen,
// ảnh nền mùa thẻ được ghép lên đúng 10 tấm LED ở đây. Mỗi tấm là một mặt phẳng đứng nên hình chiếu là hình thang có hai cạnh bên thẳng đứng:
// vẽ từng cột 1 px (drawImage), toạ độ ngang trên ảnh nội suy đúng phối cảnh theo tỉ lệ chiều cao hai cạnh bên — không cần đọc điểm ảnh.
// Vẽ một lần lên canvas rồi để yên (không có hoạt cảnh): thêm quầng sáng quanh tường, ánh màu mùa hắt xuống cỏ, viền sáng màu mùa.
// Toạ độ là phần của khung 16:9 (in ra từ wall.py, dòng FACET): [u0, u1, x trái, x phải, y đáy trái, y đáy phải, y đỉnh phải, y đỉnh trái].
const FACETS = [
  [.00157, .09843, .06171, .16470, .78189, .78272, .22955, .16563],
  [.10157, .19843, .16779, .25779, .78274, .78330, .27432, .23124],
  [.20157, .29843, .26054, .34232, .78332, .78368, .30322, .27545],
  [.30157, .39843, .34487, .42176, .78369, .78389, .31951, .30391],
  [.40157, .49843, .42419, .49880, .78389, .78396, .32487, .31984],
  [.50157, .59843, .50120, .57581, .78396, .78389, .31984, .32487],
  [.60157, .69843, .57824, .65513, .78389, .78369, .30391, .31951],
  [.70157, .79843, .65768, .73946, .78368, .78332, .27545, .30322],
  [.80157, .89843, .74221, .83221, .78330, .78274, .23124, .27432],
  [.90157, .99843, .83530, .93829, .78272, .78189, .16563, .22955],
];
// Tường dài gấp ~3 lần chiều cao: ảnh nền 16:9 trải hết bề ngang, lấy dải giữa theo chiều dọc (WALLUV trong wall.py).
const V0 = .20065, VH = .59869, BASE = .784;

const load = (src: string) => new Promise<HTMLImageElement | null>(resolve => {
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = src;
});
const sheet = (w: number, h: number) => { const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(w)); canvas.height = Math.max(1, Math.round(h)); return canvas; };

// Gói không có ảnh nền mùa: dải chéo theo màu gói trên nền xanh đêm.
function fallbackArt(accent: string) {
  const canvas = sheet(1024, 576), ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const base = ctx.createLinearGradient(0, 0, 1024, 576);
  base.addColorStop(0, '#0b1424'); base.addColorStop(.5, '#060a14'); base.addColorStop(1, '#0d1830');
  ctx.fillStyle = base; ctx.fillRect(0, 0, 1024, 576);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = -6; i < 16; i++) {
    const x = i * 96, wide = i % 3 === 0;
    ctx.globalAlpha = wide ? .5 : .18;
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(x, 576); ctx.lineTo(x + 330, 0); ctx.lineTo(x + 330 + (wide ? 46 : 14), 0); ctx.lineTo(x + (wide ? 46 : 14), 576); ctx.closePath(); ctx.fill();
  }
  return canvas;
}

export type StageWall = { art?: string; accent: string; plate?: string; small?: boolean };
// plate: phông tĩnh vẽ luôn vào canvas (máy không phát video); không có plate thì nền đen, canvas phủ lên video bằng mix-blend-mode: screen.
export async function paintStageWall({ art, accent, plate, small }: StageWall): Promise<HTMLCanvasElement | null> {
  const [artImage, plateImage] = await Promise.all([art ? load(art) : null, plate ? load(plate) : null]);
  if (plate && !plateImage) return null;
  const W = small ? 1280 : 1600, H = W * 9 / 16, out = sheet(W, H), ctx = out.getContext('2d');
  const wall = sheet(W, H), w = wall.getContext('2d');
  if (!ctx || !w) return null;
  const src: HTMLImageElement | HTMLCanvasElement = artImage ?? fallbackArt(accent);
  const sw = artImage ? artImage.naturalWidth : src.width, sh = artImage ? artImage.naturalHeight : src.height;
  for (const [u0, u1, xl, xr, ybl, ybr, ytr, ytl] of FACETS) {
    const x0 = xl * W, span = (xr - xl) * W, n = Math.ceil(span), hl = ybl - ytl, hr = ybr - ytr, step = Math.max(1, sw * (u1 - u0) / n);
    for (let i = 0; i < n; i++) {
      const s = (i + .5) / n, u = u0 + (u1 - u0) * s * hr / ((1 - s) * hl + s * hr);
      const top = (ytl + (ytr - ytl) * s) * H, bottom = (ybl + (ybr - ybl) * s) * H;
      w.drawImage(src, Math.min(sw - step, Math.max(0, u * sw - step / 2)), (1 - V0 - VH) * sh, step, VH * sh, x0 + i * span / n, top, span / n + .6, bottom - top);
    }
  }
  // Chỉ tác động lên phần đã vẽ: tối nhẹ sau thẻ chính và sau hai bảng chữ để thẻ, chỉ số, giá vẫn nổi.
  w.globalCompositeOperation = 'source-atop';
  const behind = w.createRadialGradient(W / 2, H * .5, 0, W / 2, H * .5, W * .2);
  behind.addColorStop(0, '#0009'); behind.addColorStop(.7, '#0005'); behind.addColorStop(1, '#0000');
  w.fillStyle = behind; w.fillRect(0, 0, W, H);
  for (const cx of [.255, .745]) {
    const panel = w.createRadialGradient(cx * W, H * .53, 0, cx * W, H * .53, W * .19);
    panel.addColorStop(0, '#0000006b'); panel.addColorStop(.55, '#00000047'); panel.addColorStop(1, '#0000');
    w.fillStyle = panel; w.fillRect(0, 0, W, H);
  }
  const fade = w.createLinearGradient(0, H * .16, 0, H * BASE);
  fade.addColorStop(0, '#0000'); fade.addColorStop(.75, '#0000'); fade.addColorStop(1, '#0006');
  w.fillStyle = fade; w.fillRect(0, 0, W, H);

  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (plateImage) ctx.drawImage(plateImage, 0, 0, W, H);
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(wall, 0, 0);
  // Quầng sáng: thu nhỏ rồi phóng lại (mờ đều trên mọi trình duyệt, không cần bộ lọc blur của canvas).
  const near = sheet(W / 10, H / 10), far = sheet(W / 40, H / 40), nearCtx = near.getContext('2d'), farCtx = far.getContext('2d');
  if (nearCtx && farCtx) {
    nearCtx.drawImage(wall, 0, 0, near.width, near.height); farCtx.drawImage(near, 0, 0, far.width, far.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = .22; ctx.drawImage(near, 0, 0, W, H);
    ctx.globalAlpha = .26; ctx.drawImage(far, 0, 0, W, H);
    // Ánh màu mùa hắt xuống mặt cỏ trước tường: ảnh tường mờ lật ngược, ép dẹt theo mặt đất, tắt dần về phía trước.
    const spill = sheet(W / 4, H / 4), spillCtx = spill.getContext('2d');
    if (spillCtx) {
      const k = spill.width / W, base = BASE * H * k;
      spillCtx.imageSmoothingQuality = 'high';
      spillCtx.translate(0, base * 1.34); spillCtx.scale(1, -.34);
      spillCtx.drawImage(far, 0, 0, spill.width, spill.height);
      spillCtx.setTransform(1, 0, 0, 1, 0, 0);
      spillCtx.globalCompositeOperation = 'destination-in';
      const mask = spillCtx.createLinearGradient(0, base, 0, base + H * k * .2);
      mask.addColorStop(0, '#000f'); mask.addColorStop(.25, '#0009'); mask.addColorStop(1, '#0000');
      spillCtx.fillStyle = mask; spillCtx.fillRect(0, base, spill.width, spill.height);
      spillCtx.clearRect(0, 0, spill.width, base);
      ctx.globalAlpha = .55; ctx.drawImage(spill, 0, 0, W, H);
    }
  }
  // Viền sáng màu mùa chạy theo mép trên và chân tường.
  ctx.globalAlpha = .9; ctx.strokeStyle = accent; ctx.shadowColor = accent; ctx.lineJoin = 'round';
  for (const [edge, lift, width, blur] of [[7, -.006, 2.2, 16], [5, .012, 1.6, 12]] as const) {
    ctx.lineWidth = width * W / 1600; ctx.shadowBlur = blur * W / 1600;
    ctx.beginPath();
    FACETS.forEach((f, i) => { const left = edge === 7 ? f[7] : f[4], right = edge === 7 ? f[6] : f[5]; if (!i) ctx.moveTo(f[2] * W, (left + lift) * H); else ctx.lineTo(f[2] * W, (left + lift) * H); ctx.lineTo(f[3] * W, (right + lift) * H); });
    ctx.stroke();
  }
  return out;
}
