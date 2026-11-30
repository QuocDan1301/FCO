"""Làm sạch video màn đập thẻ mức BẠCH KIM (+11 … +13) — người dùng 2026-11-28: dapthe-bk.mp4.

Gốc 2058×1080, 30 hình/giây, 5,2 s; cắt giữa x 93–1965 → 1872×1080, ghi đủ từng khung. Thẻ in (P. Lienhart, nền cam đỏ) ít mảng trắng →
measure dò nhầm bục sáng từ khung ~30. Dò thẻ bằng KHỚP MẪU nhiều tỉ lệ (lòng thẻ ở khung TPL_K, bỏ viền 12 %), mỗi khung tìm quanh tỉ lệ khung
trước; khung 0–2 (loé trắng) ngoại suy từ khung 3–5; từ LAST (loé trắng cuối) giữ nguyên. Xoá thẻ in theo hình thẻ + lề, nhãn nhắc giờ chơi
và nút "Bỏ qua" bằng inpaint. Ra dapthe-bk-v1.webm + src/upgrade-track-bk.ts. Chạy: python -I scripts/clean-dapthe-video-bk.py [--preview]
"""
import importlib.util, json, os, sys, time
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('dap', os.path.join(ROOT, 'scripts', 'clean-dapthe-video.py'))
dap = importlib.util.module_from_spec(spec); spec.loader.exec_module(dap)
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'dapthe-bk.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'dapthe-bk-v1.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-track-bk.ts')
FPS = 30
TPL_K, TPL_POSE, TPL_INSET, Q = 10, (675.0, 732.0, 272.0), 0.12, 0.5
X0, W, H = 93, 1872, 1080
LAST = 143                     # khung cuối còn dò được (sau đó thẻ loé trắng)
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
        i += 1
    n = len(frames)
    X, B, Wd = TPL_POSE; Hc = dap.ASPECT * Wd
    x0, y0 = X - Wd / 2 + Wd * TPL_INSET, B - Hc + Hc * TPL_INSET
    tpl = cv2.resize(frames[TPL_K][int(y0):int(y0 + Hc * (1 - 2 * TPL_INSET)), int(x0):int(x0 + Wd * (1 - 2 * TPL_INSET))], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA)
    raw = [None] * (LAST + 1); raw[TPL_K] = TPL_POSE
    def track(ks):
        prev = TPL_POSE
        for k in ks:
            img = cv2.resize(frames[k], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); best = None
            for sc in np.arange(prev[2] / Wd - 0.08, prev[2] / Wd + 0.10, 0.01):
                t = cv2.resize(tpl, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
                _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(img, t, cv2.TM_CCOEFF_NORMED))
                if best is None or mv > best[0]: best = (mv, sc, ml, t.shape)
            mv, sc, (mx, my), (hh, ww, _) = best
            w = Wd * sc; raw[k] = ((mx + ww / 2) / Q, (my + hh / 2) / Q + dap.ASPECT * w / 2, w); prev = raw[k]
    track(range(TPL_K + 1, LAST + 1)); track(range(TPL_K - 1, 2, -1))
    for k in range(3):   # loé trắng: ngoại suy tuyến tính từ khung 3–5
        raw[k] = tuple(raw[3][j] + (raw[3][j] - raw[5][j]) / 2 * (3 - k) for j in range(3))
    arr = np.array(raw)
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
            cv2.imwrite(f'D:/FCOvv-tmp/dkp-{k}.jpg', f)
        out.write(f)
        keys.append((round(float(Wd), 1), round(float(X), 1), round(float(B), 1)))
    out.release()
    ts = ('// Tư thế thẻ in trong dapthe-bk-v1.webm (mức bạch kim, khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-dapthe-video-bk.py).\n'
          'export const CARD_TRACK_BK_FPS = 30;\n'
          'export const CARD_TRACK_BK: readonly (readonly [number, number, number])[] = ' + json.dumps(keys).replace(' ', '') + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    print(f'{len(keys)} khung, {time.time() - t0:.0f} s, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())