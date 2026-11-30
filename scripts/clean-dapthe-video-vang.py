"""Làm sạch video màn đập thẻ mức VÀNG (+8 … +10) — người dùng 2026-11-28: dapthe-vang.mp4.

Bản sao clean-dapthe-video-bac.py có sửa: gốc 2058×1080 nhưng chỉ 30 hình/giây, 5,3 s → dò thẻ + ghi đủ từng khung (không bỏ khung).
Cắt giữa x 93–1965 → 1872×1080, thẻ ở khung đầu trùng chỗ thẻ màn chờ vàng. Thẻ in (Yeray) viền tím: measure dò mảng TRẮNG hẹp hơn
thân thẻ → bù rộng ×W_FIX, đáy +B_FIX·rộng (đo tay ở khung 0: viền thẻ x 478–783, mũi đáy 755; mảng trắng rộng 278, đáy 745).
Xoá thẻ in theo hình thẻ + lề, nhãn nhắc giờ chơi và nút "Bỏ qua" bằng inpaint; lồng thép quanh thẻ giữ nguyên.
Ra dapthe-vang-v1.webm + src/upgrade-track-vang.ts. Chạy: python -I scripts/clean-dapthe-video-vang.py
"""
import importlib.util, json, os, sys, time
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('dap', os.path.join(ROOT, 'scripts', 'clean-dapthe-video.py'))
dap = importlib.util.module_from_spec(spec); spec.loader.exec_module(dap)
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'dapthe-vang.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'dapthe-vang-v1.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-track-vang.ts')
FPS = 30
W_FIX, B_FIX = 305 / 278, 10 / 278
X0, W, H = 93, 1872, 1080
LAST = 140                     # khung cuối còn dò được (4,67 s; sau đó thẻ loé trắng)
MARGIN = 14
LABEL_SRC = (0, 0, 215, 80)    # nhãn 00+ trên khung gốc 2058 px (x0, y0, x1, y1)
LABELS = [(1535, 1005, 1675, 1068)]   # nút "Bỏ qua" (khung đã cắt)
PTS = np.array([[-0.02, 0.05], [0.5, -0.01], [1.02, 0.05], [1.02, 0.915], [0.5, 1.005], [-0.02, 0.915]])


def inpaint_box(f, box, r=6):
    a, b, c, d = box
    m = np.zeros(f.shape[:2], np.uint8); m[b:d, a:c] = 255
    pa, pb, pc, pd = max(0, a - 40), max(0, b - 40), min(f.shape[1], c + 40), min(f.shape[0], d + 40)
    f[pb:pd, pa:pc] = cv2.inpaint(np.ascontiguousarray(f[pb:pd, pa:pc]), np.ascontiguousarray(m[pb:pd, pa:pc]), r, cv2.INPAINT_TELEA)
    return f


def main():
    c = cv2.VideoCapture(SRC)
    step = 1
    frames, raw = [], []
    i = 0
    while True:
        ok, f = c.read()
        if not ok: break
        if i % step == 0:
            f = inpaint_box(f, LABEL_SRC)[:, X0:X0 + W].copy()
            k = len(frames)
            frames.append(f)
            r = dap.measure(f, k / FPS) if k <= LAST else None
            if r: r = (r[0], r[1] + B_FIX * r[2], r[2] * W_FIX)
            raw.append(r if r else (np.nan, np.nan, np.nan))
        i += 1
    n = len(frames)
    arr = np.array(raw)[:LAST + 1]
    cx, bot, w = (dap.smooth(arr[:, j]) for j in range(3))
    print('pose 0', round(cx[0], 1), round(bot[0], 1), round(w[0], 1), '| last', round(cx[-1], 1), round(bot[-1], 1), round(w[-1], 1))
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, (W, H))
    keys = []
    t0 = time.time()
    for k in range(n):
        f = frames[k].copy(); j = min(k, LAST); X, B, Wd = cx[j], bot[j], w[j]
        Hc = dap.ASPECT * Wd
        pts = np.stack([X - Wd / 2 + PTS[:, 0] * Wd, (B - Hc) + PTS[:, 1] * Hc], 1).astype(np.int32)
        card = np.zeros((H, W), np.uint8); cv2.fillPoly(card, [pts], 255)
        card = cv2.dilate(card, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * MARGIN + 1, 2 * MARGIN + 1)))
        xs, ys, ws, hs = cv2.boundingRect(card)
        ra, rb, rc, rd = max(0, xs - 40), max(0, ys - 40), min(W, xs + ws + 40), min(H, ys + hs + 40)
        f[rb:rd, ra:rc] = cv2.inpaint(np.ascontiguousarray(f[rb:rd, ra:rc]), np.ascontiguousarray(card[rb:rd, ra:rc]), 6, cv2.INPAINT_TELEA)
        for box in LABELS: f = inpaint_box(f, box)
        if '--preview' in sys.argv and k in (0, 30, 60, 100, 140):
            cv2.imwrite(f'D:/FCOvv-tmp/dvp-{k}.jpg', f)
        out.write(f)
        keys.append((round(float(Wd), 1), round(float(X), 1), round(float(B), 1)))
    out.release()
    ts = ('// Tư thế thẻ in trong dapthe-vang-v1.webm (mức vàng, khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-dapthe-video-vang.py).\n'
          'export const CARD_TRACK_VANG_FPS = 30;\n'
          'export const CARD_TRACK_VANG: readonly (readonly [number, number, number])[] = ' + json.dumps(keys).replace(' ', '') + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    print(f'{len(keys)} khung, {time.time() - t0:.0f} s, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())