"""Làm sạch video kết quả LÊN CẤP mức BẠCH KIM (+11 … +13) — người dùng 2026-11-28: kqlen-bk.mp4.

Bản sao clean-kqlen-video-vang.py có sửa: khung đầu nối cuối dapthe-bk (upgrade-track-bk.ts); thẻ in (Đỗ Duy Mạnh, nền đỏ) → bù rộng / đáy
của measure theo số đo tay (thân thẻ x 785–1082, đáy 735; measure 280 / 730); sau thẻ là khung TAM GIÁC ngược (cùng góc máy với
kqrot-bk) → lòng thẻ lấp bằng kéo dài theo hướng viền (khối lấy từ clean-kqrot-video-bk.py) thay cho lấp lồng.
Ra kqlen-bk-v1.webm + src/upgrade-result-track-bk.ts. Chạy: python -I scripts/clean-kqlen-video-bk.py [--preview]
"""
import importlib.util, json, os, re, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('kb', os.path.join(ROOT, 'scripts', 'clean-kqlen-video-bac.py'))
kb = importlib.util.module_from_spec(spec); spec.loader.exec_module(kb)
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-bk.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-bk-v1.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-result-track-bk.ts')
H, W, X0 = 1080, 1872, 93
LABEL_SRC = (0, 0, 215, 80)
MIRROR, SEAM = 0.42, 60
HEADER = (560, 90, 1315, 235)            # x0, y0, x1, y1 (gồm cả mũi tên vàng hai đầu lúc tiêu đề hiện)
BIG, PRE_K = (400, 55, 1470, 285), 2     # ô tiêu đề lúc mới hiện (to + mờ); khung cuối chưa có tiêu đề
BAR_Y = 900
W_FIX, B_FIX = 297 / 280, 5 / 280
ZONE_DIL = 25
DIR_L, DIR_R = (-0.586, -1.0), (0.58, -1.0)
IN_L, IN_R = (665.0, 0.588, 300.0), (1206.0, -0.586, 299.0)
AXIS_X = 934
TOP_Y0, TOP_Y1, TOP_EXIT_Y = 250, 300, 296
SAMPLE_GAP = 25
LOOP_XFADE = 8
CY = 600.0


def main():
    c = cv2.VideoCapture(SRC)
    lm = np.zeros((H, int(c.get(3))), np.uint8); lm[LABEL_SRC[1]:LABEL_SRC[3], LABEL_SRC[0]:LABEL_SRC[2]] = 255
    raw = []
    while True:
        ok, f = c.read()
        if not ok: break
        raw.append(kb.inpaint(f, lm, 4)[:, X0:X0 + W].copy())
    N = len(raw)
    w = int(W * MIRROR); xs = np.arange(W, dtype=np.float32)
    u = np.clip((xs - (W - w)) / SEAM, 0, 1); am = (u * u * (3 - 2 * u))[None, :, None]
    S = [np.clip(f.astype(np.float32) * (1 - am) + cv2.flip(f, 1).astype(np.float32) * am, 0, 255).astype(np.uint8) for f in raw]
    # Mốc thời gian
    # Nét chữ tiêu đề: năng lượng cạnh (ảnh − mờ) ở dòng chữ; tiêu đề tắt dần 3 khung → mốc tắt = lúc cạnh về mức nền (< 2,2).
    def edge(f):
        g = cv2.cvtColor(np.ascontiguousarray(f[120:240, 700:1200]), cv2.COLOR_BGR2GRAY).astype(np.float32)
        return float(np.abs(g - cv2.GaussianBlur(g, (0, 0), 3)).mean())
    tedge = [edge(f) for f in raw]
    HEADER_ON = next(k for k in range(1, N) if tedge[k] > 10)
    HEADER_GONE = next(k for k in range(HEADER_ON + 20, N) if tedge[k] < 2.2)
    green = [float(((lambda h: (h[..., 0] > 45) & (h[..., 0] < 85) & (h[..., 1] > 120) & (h[..., 2] > 150))(
        cv2.cvtColor(np.ascontiguousarray(f[1000:1065, 1440:1680]), cv2.COLOR_BGR2HSV))).mean()) for f in raw]
    bar_on = next(k for k in range(N) if green[k] > 0.05)
    ref_b = S[bar_on - 30][BAR_Y:].astype(np.int16)
    BAR_SRC = max(k for k in range(bar_on - 30, bar_on) if np.abs(S[k][BAR_Y:].astype(np.int16) - ref_b).mean() < 1.0)
    # Tư thế thẻ
    meas = []
    for f in raw:
        try:
            x, b, wd = kb.measure(f); meas.append((x, b + B_FIX * wd, wd * W_FIX))
        except Exception:
            meas.append((np.nan, np.nan, np.nan))
    meas = np.array(meas)
    STAT = next(k for k in range(5, N - 3) if np.allclose(meas[k], meas[k + 3], atol=1.0))
    p1 = tuple(np.median(meas[STAT:STAT + 40], axis=0))
    last = re.findall(r'\[([\d.]+),([\d.]+),([\d.]+)\]', open(os.path.join(ROOT, 'src', 'upgrade-track-bk.ts'), encoding='utf-8').read())[-1]
    p0 = (float(last[1]), float(last[2]), float(last[0]))
    K5 = 5
    poses = []
    for k in range(N):
        if k >= STAT: poses.append(p1)
        elif k >= K5: poses.append(tuple(meas[k]))
        else:
            t = k / K5; t = t * t * (3 - 2 * t)
            poses.append(tuple(a + (b - a) * t for a, b in zip(p0, meas[K5])))
    print('header', HEADER_ON, HEADER_GONE, 'bar', bar_on, BAR_SRC, 'static from', STAT, 'p0', [round(v, 1) for v in p0], 'p1', [round(v, 1) for v in p1])

    # Tiêu đề
    hx0, hy0, hx1, hy1 = HEADER
    hb = np.zeros((H, W), np.uint8); hb[hy0:hy1, hx0:hx1] = 1
    ring = (cv2.dilate(hb, np.ones((97, 97), np.uint8)) > 0) & (hb == 0)
    ah = np.maximum(cv2.GaussianBlur(cv2.dilate(hb, np.ones((25, 25), np.uint8)).astype(np.float32), (0, 0), 14), hb.astype(np.float32))[..., None]
    on_idx = list(range(max(STAT, HEADER_ON + 3), HEADER_GONE - 6, 3)); off_idx = list(range(HEADER_GONE, N, 2))
    med_on = np.median(np.stack([S[k][hy0:hy1, hx0:hx1] for k in on_idx]), axis=0)
    med_off = np.median(np.stack([S[k][hy0:hy1, hx0:hx1] for k in off_idx]), axis=0)
    td = (np.abs(med_on.astype(np.int16) - med_off.astype(np.int16)).max(2) > 28).astype(np.uint8)
    text_mask = np.zeros((H, W), np.uint8)
    text_mask[hy0:hy1, hx0:hx1] = cv2.dilate(cv2.morphologyEx(td, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) * 255
    ab = np.zeros((H, W), np.float32); ab[BAR_Y:, :] = 1; ab = cv2.GaussianBlur(ab, (0, 0), 6)[..., None]
    bottom = S[BAR_SRC].astype(np.float32)

    def cam(k):
        X, B, Wd = poses[k]; s = Wd / p1[2]; dx = X - p1[0]; dy = B - (s * (p1[1] - CY) + CY)
        return np.float32([[s, 0, p1[0] - s * p1[0] + dx], [0, s, CY - s * CY + dy]])
    # Nền tĩnh đã tắt tiêu đề (trung vị các khung sau HEADER_GONE): máy quay còn lùi thì co giãn theo độ phóng của khung đó rồi dán ô tiêu đề
    # (inpaint nét chữ để sót mẩu huy hiệu / chấm trắng — người dùng 2026-11-28 bản xem thử).
    Moff = np.median(np.stack([S[k] for k in off_idx]), axis=0).astype(np.uint8)

    # Tiêu đề hiện dần (khung PRE_K+1 … HEADER_ON−1: mờ, to hơn, tràn ô HEADER): dán ô lớn BIG từ khung PRE_K (chưa có tiêu đề) co giãn theo máy quay.
    bx0, by0, bx1, by1 = BIG
    mb = np.zeros((H, W), np.float32); mb[by0:by1, bx0:bx1] = 1
    mb = np.maximum(cv2.GaussianBlur(mb, (0, 0), 10), cv2.erode(mb, np.ones((21, 21), np.uint8)))[..., None]

    def pre(k):
        f = S[k].copy()
        if PRE_K < k < HEADER_ON:
            A3 = np.vstack([cam(k), [0, 0, 1]]) @ np.linalg.inv(np.vstack([cam(PRE_K), [0, 0, 1]]))
            src = cv2.warpAffine(S[PRE_K], A3[:2].astype(np.float32), (W, H), borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
            f = np.clip(f.astype(np.float32) * (1 - mb) + src * mb, 0, 255).astype(np.uint8)
        if HEADER_ON <= k < HEADER_GONE:
            if k < STAT:
                # Máy quay còn lùi, đèn sân khấu chưa bật (nền tĩnh không khớp; các khung trước đó tiêu đề đã hiện mờ): dò nét chữ NGAY TRÊN
                # KHUNG ĐÓ — chữ trắng sáng hơn trung vị cục bộ + huy hiệu / mũi tên vàng — rồi inpaint đúng các nét (chỉ 0,35 s lúc thẻ loé).
                crop = f[hy0:hy1, hx0:hx1]
                g = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
                hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
                m = (g.astype(np.int16) - cv2.medianBlur(g, 31).astype(np.int16) > 20) | ((hsv[..., 0] > 12) & (hsv[..., 0] < 40) & (hsv[..., 1] > 90) & (hsv[..., 2] > 110))
                m = cv2.dilate(m.astype(np.uint8) * 255, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
                f[hy0:hy1, hx0:hx1] = cv2.inpaint(np.ascontiguousarray(crop), m, 6, cv2.INPAINT_TELEA)
            else:
                ring_now = f[ring].astype(np.int16)
                s = min(off_idx, key=lambda s: int(np.abs(S[s][ring].astype(np.int16) - ring_now).mean()))
                src = S[s].astype(np.float32)
                src = src * np.clip((ring_now.mean(0) + 1) / (src[ring].mean(0) + 1), 0.7, 1.4)
                f = np.clip(f.astype(np.float32) * (1 - ah) + src * ah, 0, 255).astype(np.uint8)
        if k > BAR_SRC:
            f = np.clip(f.astype(np.float32) * (1 - ab) + bottom * ab, 0, 255).astype(np.uint8)
        return f
    P = [pre(k) for k in range(N)]

    # Lòng thẻ trên nền tĩnh
    M = np.median(np.stack(P[STAT::3]), axis=0).astype(np.float32)
    # Sau thẻ là KHUNG TAM GIÁC ngược (không lồng, như màn chờ bạch kim): lấp lòng thẻ trên nền tĩnh M bằng KÉO DÀI THEO HƯỚNG VIỀN — mỗi điểm
    # lấy màu ở điểm ra khỏi vùng thẻ khi đi ngược hướng viền chéo (nửa trái theo viền trái, nửa phải theo viền phải, hoà ở trục giữa); tia
    # thoát qua viền ngang trên dùng màu lòng tam giác theo hàng; dải trên cùng kéo ngang (nội suy hai bên). Viền dò Hough trên M.
    Mf = M.astype(np.float32)
    X1, B1, W1 = p1; Hc1 = kb.ASPECT * W1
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
    core1 = kb.card_core_soft(p1, H, W)

    def final(k):
        f = P[k]
        if k >= STAT:
            return kb.clean_with_background(f, M, Mc, core1)
        A = cam(k)
        Mw = cv2.warpAffine(M, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mcw = cv2.warpAffine(Mc, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        core = kb.card_core_soft(poses[k], H, W)
        Bd = f.astype(np.float32) - Mw.astype(np.float32)
        Bl = kb._lowpass(Bd, 1 - core[..., 0], 50)
        return np.clip(f.astype(np.float32) * (1 - core) + (Mcw.astype(np.float32) + Bl) * core, 0, 255).astype(np.uint8)

    LOOP_FROM = max(HEADER_GONE + 4, BAR_SRC + 6)
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, (W, H))
    keys = []
    for k in range(N):
        img = final(k)
        j = k - (N - LOOP_XFADE)
        if j >= 0:
            a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + final(LOOP_FROM + j).astype(np.float32) * a, 0, 255).astype(np.uint8)
        if '--preview' in sys.argv and (k % 15 == 0 or 4 <= k <= 16 or 100 <= k <= 110):
            cv2.imwrite(rf'D:\FCOvv-tmp\kqbk-p{k:03d}.jpg', img)
        out.write(img)
        p = poses[k]; keys.append([round(float(p[2]), 1), round(float(p[0]), 1), round(float(p[1]), 1)])
    out.release()
    ts = ('// Tư thế thẻ in trong kqlen-bk-v1.webm (mức bạch kim, khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-kqlen-video-bk.py).\n'
          '// Đoạn đầu máy quay lùi ra từ thẻ loé trắng, sau đó thẻ đứng yên. RESULT_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const RESULT_TRACK_FPS = 30;\n'
          f'export const RESULT_LOOP_FROM = {round(LOOP_FROM / 30, 3)};\n'
          'export const RESULT_TRACK: readonly (readonly [number, number, number])[] = ' + json.dumps(keys).replace(' ', '') + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, loop from {LOOP_FROM}')


if __name__ == '__main__':
    sys.exit(main())