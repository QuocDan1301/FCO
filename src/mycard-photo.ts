// Thu nhỏ ảnh mini face trên máy người chơi trước khi gửi (máy chủ nhận tối đa 1,5 MB, 202612250003). Giữ nền trong suốt nếu ảnh có.
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';
const SIDES = [1600, 1280, 1024, 800, 640];
const MAX_CHARS = Math.floor(1_200_000 * 4 / 3);   // độ dài data URL ứng với 1,2 MB

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được ảnh này. Hãy chọn ảnh JPG, PNG hoặc WebP.')); };
    image.src = url;
  });
}
function hasAlpha(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const { data } = ctx.getImageData(0, 0, w, h);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}
export async function readMycardPhoto(file: File): Promise<string> {
  const image = await loadImage(file);
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  if (Math.min(image.naturalWidth, image.naturalHeight) < 100) throw new Error('Ảnh quá nhỏ, cần ít nhất 100 × 100 px.');
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  let alpha: boolean | null = null;
  for (const side of SIDES) {
    const scale = Math.min(1, side / longest);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let url = canvas.toDataURL('image/webp', .9);
    // Safari cũ không ghi được WebP (trả về PNG): ảnh đặc dùng JPEG cho nhẹ, ảnh có nền trong suốt giữ PNG.
    if (!url.startsWith('data:image/webp')) { alpha ??= hasAlpha(ctx, canvas.width, canvas.height); url = alpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', .9); }
    if (url.length <= MAX_CHARS) return url;
  }
  throw new Error('Ảnh quá nặng. Hãy chọn ảnh khác nhẹ hơn.');
}
