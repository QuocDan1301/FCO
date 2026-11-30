"""Làm sạch video ĂN MỪNG mức VÀNG (+8 … +10) — người dùng 2026-11-28: ket-vang.mp4, nối tiếp cuối kqlen-vang-v1.webm.

Bản sao clean-ket-video-bac.py có sửa: gốc 30 hình/giây (không bỏ khung), lật 42 % bên phải (như kqlen-vang, chỗ nối liền), tư thế thẻ
= cuối kqlen-vang (đo lại: 935,5 / 733,7 / 297,3 suốt video), dải trong lồng theo khung vàng.

Mô tả bản bạc:

Gốc 2058×1080, 120 hình/giây, 10,4 s; cắt giữa x 93–1965 → 1872×1080, lấy 30 hình/giây. Máy quay đứng yên, cùng góc + tư thế thẻ in
(rộng 286, tâm 934, đáy 730) với cuối kqlen-bac. Cầu thủ 3D đứng nửa PHẢI suốt video → lật CẢ nửa trái sang phải (như cuối kqlen-bac).
  • Nhãn nhắc giờ chơi góc trên trái: thay bằng góc trên phải (lật) trước khi lật gương.
  • Dải đáy y ≥ BAR_Y (thanh kết quả in): lấy từ khung cuối kqlen-bac-v2.webm (đã sạch) → nối liền.
  • Thẻ in trong lồng thép: lấp lòng thẻ trên nền tĩnh như clean-kqlen-video-bac.py (nội suy ngang từ dải trong lồng + song chắn dọc),
    cộng lại phần chuyển động (pháo hoa, tia đèn) ngoài thân thẻ. Cuối video hoà về đầu để lặp liền.
Ra ket-vang-v1.webm (VP9 30 hình/giây, thu về SCALE như ket-v2). Chạy: python -I scripts/clean-ket-video-vang.py
"""
import importlib.util, os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'ket-vang.mp4')
PREV = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-vang-v1.webm')
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(ROOT, 'public', 'assets', 'update', 'ket-vang-v1.webm')
X0, STEP = 93, 1
MIRROR = 0.42
CAGE_L, CAGE_R = (760, 784), (1088, 1112)
BAR_Y, LOOP_XFADE, SEAM = 900, 12, 60
SCALE = 2 / 3
LABEL = (0, 0, 140, 80)             # nhãn nhắc giờ chơi (khung 1872)
POSE = (935.5, 733.7, 297.3)        # tâm x, đáy, rộng thẻ in (= cuối kqlen-vang)

spec = importlib.util.spec_from_file_location('kb', os.path.join(ROOT, 'scripts', 'clean-kqlen-video-bac.py'))
kb = importlib.util.module_from_spec(spec); spec.loader.exec_module(kb)


def main():
    H, W = 1080, 1872
    c = cv2.VideoCapture(SRC); n = int(c.get(cv2.CAP_PROP_FRAME_COUNT))
    p = cv2.VideoCapture(PREV); last = None
    while True:
        ok, f = p.read()
        if not ok: break
        last = f
    bottom = last.astype(np.float32)
    ab = np.zeros((H, W), np.float32); ab[BAR_Y:, :] = 1; ab = cv2.GaussianBlur(ab, (0, 0), 6)[..., None]
    xs = np.arange(W, dtype=np.float32)
    u = np.clip((xs - (W - int(W * MIRROR))) / SEAM, 0, 1); am = (u * u * (3 - 2 * u))[None, :, None]    # 1 = 42 % bên phải lấy ảnh lật
    lx0, ly0, lx1, ly1 = LABEL

    def mirror(f):
        f = f.copy(); f[ly0:ly1, lx0:lx1] = cv2.flip(f, 1)[ly0:ly1, lx0:lx1]
        g = f.astype(np.float32) * (1 - am) + cv2.flip(f, 1).astype(np.float32) * am
        return (g * (1 - ab) + bottom * ab).clip(0, 255).astype(np.uint8)

    frames = []
    for i in range(n):
        ok, f = c.read()
        if not ok: break
        if i % STEP == 0: frames.append(mirror(np.ascontiguousarray(f[:, X0:X0 + W])))
    N = len(frames)
    # Nền tĩnh + lấp lòng thẻ trong lồng (giống clean-kqlen-video-bac.py).
    M = np.median(np.stack(frames[::3]), axis=0).astype(np.float32)
    X1, B1, W1 = POSE; Hc1 = kb.ASPECT * W1
    zone = np.zeros((H, W), np.uint8)
    cv2.fillPoly(zone, [np.stack([X1 - W1 / 2 + kb.CARD_PTS[:, 0] * W1, (B1 - Hc1) + kb.CARD_PTS[:, 1] * Hc1], 1).astype(np.int32)], 255)
    zone = cv2.dilate(zone, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    zr = np.where(zone.any(1))[0]
    (l0, l1), (r0, r1) = CAGE_L, CAGE_R
    vl = np.median(M[zr, l0:l1], axis=1); vr = np.median(M[zr, r0:r1], axis=1)
    tt = np.clip((xs[None, :] - l1) / (r0 - l1), 0, 1)[..., None]
    fillM = M.copy(); fillM[zr] = vl[:, None, :] * (1 - tt) + vr[:, None, :] * tt
    ytop = int(zr.min())
    band = M[max(0, ytop - 40):ytop - 6].mean(0)
    hp = np.clip(band - cv2.GaussianBlur(band.reshape(1, W, 3), (0, 0), sigmaX=6, sigmaY=0.1).reshape(W, 3), 0, None)
    fillM[zr] += hp[None] * 0.55
    mz = np.maximum(cv2.GaussianBlur(zone.astype(np.float32) / 255, (0, 0), 3), (cv2.erode(zone, np.ones((7, 7), np.uint8)) > 0).astype(np.float32))[..., None]
    Mc = np.clip(M * (1 - mz) + fillM * mz, 0, 255).astype(np.uint8); M = M.astype(np.uint8)
    core = kb.card_core_soft(POSE, H, W)
    clean = lambda f: kb.clean_with_background(f, M, Mc, core)
    if '--first' in sys.argv:
        cv2.imwrite(r'D:\FCOvv-tmp\ket-vang-first.png', np.hstack([last, clean(frames[0])])); return
    size = (round(W * SCALE), round(H * SCALE))
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, size)
    head = [clean(frames[j]).astype(np.float32) for j in range(LOOP_XFADE)]
    for k in range(N):
        g = clean(frames[k])
        if k >= N - LOOP_XFADE:
            j = k - (N - LOOP_XFADE); a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            g = (g.astype(np.float32) * (1 - a) + head[j] * a).clip(0, 255).astype(np.uint8)
        if '--preview' in sys.argv and k % 60 == 0: cv2.imwrite(rf'D:\FCOvv-tmp\ket-vang-p{k}.png', g)
        out.write(cv2.resize(g, size, interpolation=cv2.INTER_AREA) if SCALE != 1 else g)
    out.release()
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())