"""Làm sạch video ĂN MỪNG mức BẠCH KIM (+11 … +13) — người dùng 2026-11-28: ket-bk.mp4, nối tiếp cuối kqlen-bk-v1.webm.

Bản sao clean-ket-video-vang.py có sửa: cầu thủ 3D đi khắp sân khấu (phải → trái → đứng trước thẻ suốt nửa sau) nên lật gương chỉ sạch
ở đoạn cầu thủ ở hẳn bên TRÁI (khung SEG0–SEG1, dò theo màu áo xanh: mép phải áo < 610) → chỉ dùng đoạn đó, lật 42 % bên PHẢI sang trái,
hoà cuối về đầu để lặp. Tư thế thẻ = cuối kqlen-bk (935 / 735 / 297); sau thẻ là khung tam giác → lòng thẻ lấp kiểu clean-kqrot-video-bk.py.
Ra ket-bk-v1.webm. Chạy: python -I scripts/clean-ket-video-bk.py [--first|--preview]
"""
import importlib.util, os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'ket-bk.mp4')
PREV = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-bk-v1.webm')
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(ROOT, 'public', 'assets', 'update', 'ket-bk-v1.webm')
SEG0, SEG1 = 100, 229
X0, STEP = 93, 1
MIRROR = 0.42
ZONE_DIL = 25
DIR_L, DIR_R = (-0.586, -1.0), (0.58, -1.0)
IN_L, IN_R = (665.0, 0.588, 300.0), (1206.0, -0.586, 299.0)
AXIS_X = 934
TOP_Y0, TOP_Y1, TOP_EXIT_Y = 250, 300, 296
SAMPLE_GAP = 25
BAR_Y, LOOP_XFADE, SEAM = 900, 12, 60
SCALE = 2 / 3
LABEL = (0, 0, 140, 80)             # nhãn nhắc giờ chơi (khung 1872)
POSE = (935.0, 735.0, 297.0)        # tâm x, đáy, rộng thẻ in (= cuối kqlen-bk)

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
    u = np.clip((int(W * MIRROR) - xs) / SEAM, 0, 1); am = (u * u * (3 - 2 * u))[None, :, None]    # 1 = 42 % bên TRÁI lấy ảnh lật (cầu thủ ở trái)
    lx0, ly0, lx1, ly1 = LABEL

    def mirror(f):
        f = f.copy(); f[ly0:ly1, lx0:lx1] = cv2.flip(f, 1)[ly0:ly1, lx0:lx1]
        g = f.astype(np.float32) * (1 - am) + cv2.flip(f, 1).astype(np.float32) * am
        return (g * (1 - ab) + bottom * ab).clip(0, 255).astype(np.uint8)

    frames = []
    for i in range(n):
        ok, f = c.read()
        if not ok: break
        if i % STEP == 0 and SEG0 <= i // STEP < SEG1: frames.append(mirror(np.ascontiguousarray(f[:, X0:X0 + W])))
    N = len(frames)
    # Nền tĩnh + lấp lòng thẻ trong lồng (giống clean-kqlen-video-bac.py).
    M = np.median(np.stack(frames[::3]), axis=0).astype(np.float32)
    # Sau thẻ là KHUNG TAM GIÁC ngược (không lồng, như màn chờ bạch kim): lấp lòng thẻ trên nền tĩnh M bằng KÉO DÀI THEO HƯỚNG VIỀN — mỗi điểm
    # lấy màu ở điểm ra khỏi vùng thẻ khi đi ngược hướng viền chéo (nửa trái theo viền trái, nửa phải theo viền phải, hoà ở trục giữa); tia
    # thoát qua viền ngang trên dùng màu lòng tam giác theo hàng; dải trên cùng kéo ngang (nội suy hai bên). Viền dò Hough trên M.
    Mf = M.astype(np.float32)
    X1, B1, W1 = POSE; Hc1 = kb.ASPECT * W1
    hole = np.zeros((H, W), np.uint8)
    cv2.fillPoly(hole, [np.stack([X1 - W1 / 2 + kb.CARD_PTS[:, 0] * W1, (B1 - Hc1) + kb.CARD_PTS[:, 1] * Hc1], 1).astype(np.int32)], 255)
    hole = (cv2.dilate(hole, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (ZONE_DIL, ZONE_DIL))) > 0).astype(np.uint8)
    zone_x = cv2.dilate(hole, np.ones((SAMPLE_GAP, SAMPLE_GAP), np.uint8)) > 0
    ys_, xs_ = np.nonzero(hole)

    def march(dx, dy):
        n_ = np.hypot(dx, dy); dx, dy = dx / n_, dy / n_
        sx = xs_.astype(np.float32); sy = ys_.astype(np.float32); done = np.zeros(len(xs_), bool)
        for _ in range(900):
            xi = np.clip(np.round(sx).astype(int), 0, W - 1); yi = np.clip(np.round(sy).astype(int), 0, H - 1)
            done |= ~zone_x[yi, xi]
            if done.all(): break
            sx = np.where(done, sx, sx + dx); sy = np.where(done, sy, sy + dy)
        mx = np.zeros((H, W), np.float32); my = np.zeros((H, W), np.float32)
        mx[ys_, xs_] = sx; my[ys_, xs_] = sy
        return mx, my
    mLx, mLy = march(*DIR_L); mRx, mRy = march(*DIR_R)
    tLx, tLy = march(-1.0, 0.0); tRx, tRy = march(1.0, 0.0)
    xg = np.arange(W, dtype=np.float32)[None, :]; yg = np.arange(H, dtype=np.float32)[:, None]
    wR = np.clip((xg - (AXIS_X - 25)) / 50, 0, 1); wR = (wR * wR * (3 - 2 * wR)) * np.ones((H, 1), np.float32)
    dl = np.abs(xg - tLx); dr = np.abs(tRx - xg); wt = dl / np.maximum(dl + dr, 1e-3)
    wTop = 1 - np.clip((yg - TOP_Y0) / (TOP_Y1 - TOP_Y0), 0, 1); wTop = (wTop * wTop * (3 - 2 * wTop)) * np.ones((1, W), np.float32)
    ex = lambda my: (lambda u: u * u * (3 - 2 * u))(np.clip((TOP_EXIT_Y + 12 - my) / 24, 0, 1))
    eT = (ex(mLy) * (1 - wR) + ex(mRy) * wR)[..., None]
    rm = lambda f, mx, my: cv2.remap(f, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    yy = np.arange(H, dtype=np.float32)
    inL = IN_L[0] + IN_L[1] * (yy - IN_L[2]); inR = IN_R[0] + IN_R[1] * (yy - IN_R[2])
    zx_ = np.where(zone_x.any(0))[0]; cL, cR = int(zx_.min()), int(zx_.max())
    zy_ = np.where(hole.any(1))[0]
    rows, vals = [], []
    for y in range(int(zy_.min()), int(zy_.max()) + 1, 2):
        seg = []
        if cL - (int(inL[y]) + 12) >= 6: seg.append(Mf[y, int(inL[y]) + 12:cL])
        if (int(inR[y]) - 12) - (cR + 1) >= 6: seg.append(Mf[y, cR + 1:int(inR[y]) - 12])
        if seg: rows.append(y); vals.append(np.median(np.concatenate(seg), axis=0))
    I = np.zeros((H, 3), np.float32)
    if rows:
        rows = np.array(rows); vals = np.array(vals)
        for c in range(3): I[:, c] = np.interp(yy, rows, vals[:, c])
        I = cv2.GaussianBlur(I.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=8).reshape(-1, 3)
    diag = rm(Mf, mLx, mLy) * (1 - wR[..., None]) + rm(Mf, mRx, mRy) * wR[..., None]
    top = rm(Mf, tLx, tLy) * (1 - wt[..., None]) + rm(Mf, tRx, tRy) * wt[..., None]
    fillM = top * wTop[..., None] + (diag * (1 - eT) + I[:, None, :] * eT) * (1 - wTop[..., None])
    mz = np.maximum(cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 3), (cv2.erode(hole, np.ones((7, 7), np.uint8)) > 0).astype(np.float32))[..., None]
    Mc = np.clip(Mf * (1 - mz) + fillM * mz, 0, 255).astype(np.uint8)
    M = M.astype(np.uint8)
    core = kb.card_core_soft(POSE, H, W)
    clean = lambda f: kb.clean_with_background(f, M, Mc, core)
    if '--first' in sys.argv:
        cv2.imwrite(r'D:\FCOvv-tmp\ket-bk-first.png', np.hstack([last, clean(frames[0])])); return
    size = (round(W * SCALE), round(H * SCALE))
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, size)
    head = [clean(frames[j]).astype(np.float32) for j in range(LOOP_XFADE)]
    for k in range(N):
        g = clean(frames[k])
        if k >= N - LOOP_XFADE:
            j = k - (N - LOOP_XFADE); a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            g = (g.astype(np.float32) * (1 - a) + head[j] * a).clip(0, 255).astype(np.uint8)
        if '--preview' in sys.argv and k % 60 == 0: cv2.imwrite(rf'D:\FCOvv-tmp\ket-bk-p{k}.png', g)
        out.write(cv2.resize(g, size, interpolation=cv2.INTER_AREA) if SCALE != 1 else g)
    out.release()
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())