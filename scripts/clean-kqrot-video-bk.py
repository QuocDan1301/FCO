"""Làm sạch video thẻ rớt mức BẠCH KIM (đập +11 … +13 thất bại) — public/assets/update/kqrot-bk.mp4 (người dùng 2026-11-28).

Bản sao clean-kqrot-video-vang.py có sửa: khung đầu nối cuối dapthe-bk (upgrade-track-bk.ts); tư thế đứng yên P1 đo tay (thân thẻ x 788–1085,
đáy 735); sau thẻ là khung tam giác ngược → lòng thẻ lấp bằng kéo dài theo hướng viền (như clean-upgrade-video-bk.py) thay cho lấp lồng.
Ra kqrot-bk-v1.webm + src/upgrade-fail-track-bk.ts. Chạy: python -I scripts/clean-kqrot-video-bk.py [--probe|--preview]
"""
import importlib.util, os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('kq', os.path.join(ROOT, 'scripts', 'clean-kqlen-video-bac.py'))
kq = importlib.util.module_from_spec(spec); spec.loader.exec_module(kq)

SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'kqrot-bk.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'kqrot-bk-v1.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-fail-track-bk.ts')
TMP = r'D:\FCOvv-tmp\kqrotbk-work'
STEP = 1
P1 = (936.5, 735.0, 297.0)
ZONE_DIL = 25
DIR_L, DIR_R = (-0.586, -1.0), (0.58, -1.0)    # ngược hướng viền chéo trái / phải (x / y)
IN_L, IN_R = (665.0, 0.588, 300.0), (1206.0, -0.586, 299.0)   # viền chéo trong: x = x0 + k·(y − y0)
AXIS_X = 936
TOP_Y0, TOP_Y1, TOP_EXIT_Y = 250, 300, 296   # viền ngang trên ở y 257 / 291
SAMPLE_GAP = 25                         # 120 → 30 hình/giây
H, W, X0 = 1080, 1872, 93
LABEL = (0, 0, 175, 72)          # toạ độ khung gốc 2058 px
BAR_Y = 880


def main():
    os.makedirs(TMP, exist_ok=True)
    c = cv2.VideoCapture(SRC)
    n60 = int(c.get(cv2.CAP_PROP_FRAME_COUNT)); N = (n60 + STEP - 1) // STEP
    frames = np.memmap(os.path.join(TMP, 'frames.dat'), np.uint8, 'w+', shape=(N, H, W, 3))
    lm = np.zeros((1080, int(c.get(3))), np.uint8); lm[LABEL[1]:LABEL[3], LABEL[0]:LABEL[2]] = 255
    k = 0
    for i in range(n60):
        ok, f = c.read()
        if not ok: break
        if i % STEP: continue
        f = kq.inpaint(f, lm, 4)
        frames[k] = f[:, X0:X0 + W]; k += 1
    N = k
    # Thanh kết quả in: nút "Tiếp" xanh lá ở (1460–1650, 1015–1050).
    green = [float(((lambda h: (h[..., 0] > 45) & (h[..., 0] < 85) & (h[..., 1] > 120) & (h[..., 2] > 150))(
        cv2.cvtColor(np.ascontiguousarray(frames[k][1000:1065, 1440:1680]), cv2.COLOR_BGR2HSV))).mean()) for k in range(N)]
    bar_on = next(k for k in range(N) if green[k] > 0.05)
    # Thanh tối + chữ hiện dần ~10 khung trước nút: khung cuối mà dải đáy còn y như khung bar_on − 40 (chênh < 0,5).
    ref_b = frames[bar_on - 40][BAR_Y:].astype(np.int16)
    BAR_SRC = max(k for k in range(bar_on - 40, bar_on) if np.abs(frames[k][BAR_Y:].astype(np.int16) - ref_b).mean() < 0.5)
    print('bar button at', bar_on, 'bar src', BAR_SRC)
    # Thẻ in BLD trắng xám (cả thẻ ít màu) → measure dò mảng trắng nhầm chỗ sau khung ~12. Tư thế đứng yên = cuối kqlen-vang (đo tay ở khung
    # tĩnh: thân thẻ x 787–1083, đáy ~734); đoạn máy quay lùi: độ phóng + dời của máy quay so với khung tĩnh K_REF, dò bằng tương quan pha
    # trên ảnh cạnh của NỀN (bỏ dải thẻ / tiêu đề — estimate_zoom), khung 0 nối khung cuối dapthe-vang.
    CY = 600.0
    import re
    p1 = P1
    last = re.findall(r'\[([\d.]+),([\d.]+),([\d.]+)\]', open(os.path.join(ROOT, 'src', 'upgrade-track-bk.ts'), encoding='utf-8').read())[-1]
    p0 = (float(last[1]), float(last[2]), float(last[0]))   # tâm x, đáy, rộng — khung cuối video đập bạch kim
    # Độ phóng đoạn máy quay lùi: bề rộng phần SÁNG của thẻ ở giữa thân (hàng 430–560) so với khung tĩnh (dò nền bằng estimate_zoom sai ở
    # khung loé; measure bị quầng làm phình). Khung 1–2 quầng loé còn phình → nội suy từ khung 0 (nối cuối dapthe-vang) tới khung 3;
    # không cho phóng tăng lại (lửa bốc làm phình phần sáng sau khi đã đứng yên).
    def bright_w(f):
        g = cv2.cvtColor(np.array(f), cv2.COLOR_BGR2GRAY)[430:560, 600:1270].astype(np.float32).mean(0)
        xs_ = np.where(g > 120)[0]
        return float(xs_.max() - xs_.min()) if len(xs_) else np.nan
    ref_w = float(np.median([bright_w(frames[k]) for k in (9, 10, 11)]))   # vừa đứng yên (nhìn tận mắt), cùng độ loé với các khung đầu
    s0 = p0[2] / p1[2]
    sv = [s0] + [bright_w(frames[k]) / ref_w for k in range(1, 30)]
    sv[1] = s0 + (sv[3] - s0) / 3; sv[2] = s0 + 2 * (sv[3] - s0) / 3
    for k in range(1, 30): sv[k] = min(sv[k], sv[k - 1])
    STAT = next(k for k in range(3, 30) if sv[k] < 1.005)
    sc = {k: (sv[k], 0.0, 0.0) for k in range(STAT)}
    if '--probe' in sys.argv:
        print('ref_w', ref_w, [round(v, 3) for v in sv[:STAT + 1]], 'STAT', STAT); return
    print('static from', STAT)

    def cam(k):
        return (1.0, 0.0, 0.0) if k >= STAT else sc[k]

    def pose(k):
        s, dx, dy = cam(k)
        return (p1[0] + dx, s * (p1[1] - CY) + CY + dy, s * p1[2])
    bottom = frames[BAR_SRC].astype(np.float32)
    ab = np.zeros((H, W), np.float32); ab[BAR_Y:, :] = 1; ab = cv2.GaussianBlur(ab, (0, 0), 8)[..., None]

    def pre(k):
        f = np.array(frames[k])
        if k > BAR_SRC:
            f = np.clip(f.astype(np.float32) * (1 - ab) + bottom * ab, 0, 255).astype(np.uint8)
        return f
    M = np.median(np.stack([pre(s) for s in range(max(STAT, 0), N, 3)]), axis=0).astype(np.uint8)
    # Sau thẻ là KHUNG TAM GIÁC ngược (không lồng, như màn chờ bạch kim): lấp lòng thẻ trên nền tĩnh M bằng KÉO DÀI THEO HƯỚNG VIỀN — mỗi điểm
    # lấy màu ở điểm ra khỏi vùng thẻ khi đi ngược hướng viền chéo (nửa trái theo viền trái, nửa phải theo viền phải, hoà ở trục giữa); tia
    # thoát qua viền ngang trên dùng màu lòng tam giác theo hàng; dải trên cùng kéo ngang (nội suy hai bên). Viền dò Hough trên M.
    Mf = M.astype(np.float32)
    X1, B1, W1 = p1; Hc1 = kq.ASPECT * W1
    hole = np.zeros((H, W), np.uint8)
    cv2.fillPoly(hole, [np.stack([X1 - W1 / 2 + kq.CARD_PTS[:, 0] * W1, (B1 - Hc1) + kq.CARD_PTS[:, 1] * Hc1], 1).astype(np.int32)], 255)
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
    geo = None
    cv2.imwrite(os.path.join(TMP, 'Mc.png'), Mc)
    core1 = kq.card_core_soft(p1, H, W)

    def final(k):
        f = pre(k)
        if k >= STAT:
            return kq.clean_with_background(f, M, Mc, core1)
        # Máy quay còn lùi: nền tĩnh co giãn theo độ phóng; chỉ thay THÂN THẺ (lửa, khói, quầng quanh thẻ giữ nguyên).
        s, dx, dy = cam(k); X = p1[0]
        A = np.float32([[s, 0, X - s * X + dx], [0, s, CY - s * CY + dy]])
        Mw = cv2.warpAffine(M, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mcw = cv2.warpAffine(Mc, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        core = kq.card_core_soft(pose(k), H, W)
        B = f.astype(np.float32) - Mw.astype(np.float32)
        Bl = kq._lowpass(B, 1 - core[..., 0], 50)
        out = f.astype(np.float32) * (1 - core) + (Mcw.astype(np.float32) + Bl) * core
        return np.clip(out, 0, 255).astype(np.uint8)

    LOOP_FROM, LOOP_XFADE = max(STAT, BAR_SRC + 20), 12
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, (W, H))
    keys = []
    for k in range(N):
        img = final(k)
        j = k - (N - LOOP_XFADE)
        if j >= 0:
            a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + final(LOOP_FROM + j).astype(np.float32) * a, 0, 255).astype(np.uint8)
        if '--preview' in sys.argv and k % 15 == 0:
            cv2.imwrite(os.path.join(TMP, f'p-{k:03d}.jpg'), img)
        out.write(img)
        p = pose(k); keys.append([round(float(p[2]), 1), round(float(p[0]), 1), round(float(p[1]), 1)])
    out.release()
    import json
    ts = ('// Tư thế thẻ in trong kqrot-bk-v1.webm (mức bạch kim, khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-kqrot-video-bk.py).\n'
          '// Thẻ cháy, máy quay lùi nhẹ rồi đứng yên. FAIL_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const FAIL_TRACK_FPS = 30;\n'
          f'export const FAIL_LOOP_FROM = {round(LOOP_FROM / 30, 3)};\n'
          'export const FAIL_TRACK: readonly (readonly [number, number, number])[] = ' + json.dumps(keys).replace(' ', '') + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    del frames
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, loop from {LOOP_FROM}')


if __name__ == '__main__':
    sys.exit(main())