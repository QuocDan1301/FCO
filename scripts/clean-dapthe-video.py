"""Làm sạch video nền màn đập thẻ (người dùng 2026-11-26: "màn đập thẻ lấy và nhúng video dapthe.mp4").

public/assets/update/dapthe.mp4 là bản quay FC Online 5,2 s: máy quay dời thẻ vào giữa rồi phóng dần, mũi tên sáng, vạch tốc độ, cuối cùng loé trắng.
Trong video có thẻ in sẵn (E. Buendía), nhãn 00+ ở góc trên trái và nút "Bỏ qua" ở góc dưới phải → xoá hết, thẻ thật của game được dẫn bám đúng vị trí thẻ in.
  1. Dò thẻ in mỗi khung: phần dưới thẻ là vùng trắng ít bão hoà, bề rộng vùng đó = bề rộng thẻ, đáy vùng = đỉnh nhọn dưới thẻ; chiều cao = ASPECT × rộng.
     Làm trơn (trung vị + Gauss), sau 4,7 s (thẻ loé trắng, không dò được nữa) giữ nguyên tư thế.
  2. Xoá thẻ in bằng inpaint theo đúng hình thẻ (lục giác, đáy nhọn) + lề, xoá 00+ và "Bỏ qua" bằng inpaint.
  3. Ghi WebM VP9 30 hình/giây 1872×1080 → public/assets/update/dapthe-v2.webm, và tư thế thẻ từng khung → src/upgrade-track.ts.
Chạy: python -I scripts/clean-dapthe-video.py   (~5 phút)
"""
import json, os, sys, time
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'dapthe.mp4')
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(ROOT, 'public', 'assets', 'update', 'dapthe-v2.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-track.ts')
ASPECT = 1.55          # cao / rộng của thẻ in
LAST = 282             # khung 60 fps cuối còn dò được (4,7 s)
MARGIN = 14
LABELS = [(200, 92, 370, 170), (1535, 1005, 1675, 1068)]   # x0, y0, x1, y1: nhãn 00+, nút "Bỏ qua"


def measure(f, t):
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    S, V = hsv[..., 1].astype(int), hsv[..., 2].astype(int)
    m = ((S < 40) & (V > (245 if t > 4.75 else 150))).astype(np.uint8)
    m[:, :300] = 0; m[:, 1600:] = 0; m[:330, :] = 0; m[940:, :] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    k, _, st, _ = cv2.connectedComponentsWithStats(m)
    best = max(((st[j][4], j) for j in range(1, k) if st[j][4] >= 6000), default=None)
    if not best:
        return None
    x, y, w, h, _ = st[best[1]]
    return float(x + w / 2), float(y + h), float(w)       # tâm x, đáy, rộng


def smooth(a):
    a = np.array(a, float); idx = np.arange(len(a)); ok = ~np.isnan(a)
    a = np.interp(idx, idx[ok], a[ok])
    pad = np.pad(a, 4, mode='edge')
    med = np.array([np.median(pad[i:i + 9]) for i in range(len(a))])
    k = np.exp(-0.5 * (np.arange(-8, 9) / 2.5) ** 2); k /= k.sum()
    return np.convolve(np.pad(med, 8, mode='edge'), k, mode='valid')


def main():
    c = cv2.VideoCapture(SRC)
    n = int(c.get(cv2.CAP_PROP_FRAME_COUNT))
    frames, raw = [], []
    for i in range(n):
        ok, f = c.read()
        if not ok:
            break
        frames.append(f)
        r = measure(f, i / 60) if i <= LAST else None
        raw.append(r if r else (np.nan, np.nan, np.nan))
    n = len(frames)
    arr = np.array(raw)[:LAST + 1]
    cx, bot, w = (smooth(arr[:, j]) for j in range(3))
    pose = [(cx[min(i, LAST)], bot[min(i, LAST)], w[min(i, LAST)]) for i in range(n)]
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, (1872, 1080))
    keys = []
    t0 = time.time()
    for i in range(0, n, 2):
        f = frames[i].copy(); X, B, Wd = pose[i]
        H = ASPECT * Wd
        # Hình thẻ in (lục giác: hai góc trên vát lên đỉnh giữa, đáy nhọn) theo toạ độ chuẩn hoá u (theo rộng), v (theo cao), nở ra MARGIN điểm ảnh.
        pts = np.array([[(-0.02 + 0.0), 0.05], [0.5, -0.01], [1.02, 0.05], [1.02, 0.915], [0.5, 1.005], [-0.02, 0.915]])
        pts = np.stack([X - Wd / 2 + pts[:, 0] * Wd, (B - H) + pts[:, 1] * H], 1).astype(np.int32)
        card = np.zeros(f.shape[:2], np.uint8); cv2.fillPoly(card, [pts], 255)
        card = cv2.dilate(card, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * MARGIN + 1, 2 * MARGIN + 1)))
        masks = [card]
        for (a2, b2, c2, d2) in LABELS:
            m = np.zeros(f.shape[:2], np.uint8); m[b2:d2, a2:c2] = 255; masks.append(m)
        for m in masks:
            xs, ys, ws, hs = cv2.boundingRect(m)
            pad = 40
            ra, rb, rc, rd = max(0, xs - pad), max(0, ys - pad), min(1872, xs + ws + pad), min(1080, ys + hs + pad)
            roi = np.ascontiguousarray(f[rb:rd, ra:rc])
            f[rb:rd, ra:rc] = cv2.inpaint(roi, np.ascontiguousarray(m[rb:rd, ra:rc]), 6, cv2.INPAINT_TELEA)
        out.write(f)
        keys.append((round(float(Wd), 1), round(float(X), 1), round(float(B), 1)))
    out.release()
    ts = ('// Tư thế thẻ in trong dapthe-v2.webm (khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-dapthe-video.py).\n'
          '// UpgradeConfirm dẫn thẻ thật bám theo đúng vị trí / cỡ này. Cao thẻ = CARD_ASPECT × rộng.\n'
          f'export const CARD_ASPECT = {ASPECT};\nexport const CARD_TRACK_FPS = 30;\n'
          'export const CARD_TRACK: readonly (readonly [number, number, number])[] = ' + json.dumps(keys) + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    print(f'{len(keys)} khung, {time.time() - t0:.0f} s, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())