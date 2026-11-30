"""Làm sạch video KHÔI PHỤC CẤP THẺ mức BẠC (đập lên +5 … +7) — người dùng 2026-11-30: public/assets/update/khoiphuc-bac.mp4.

Gốc 2058×1080, 30 hình/giây, 207 khung: thẻ in (Bùi Tấn Trường 24VB +4) trong lồng thép của sân khấu bạc, sân khấu chuyển xanh ngọc,
số quay, thẻ tiến sát máy quay rồi loé trắng cả màn hình (khung 105), lùi về ở +5, pháo xanh hai bên; từ khung ~150 máy quay đứng yên
đúng khung hình đầu (≈ cuối kqrot-bac-v2, lệch < 1 %). Không có thanh kết quả in.
Cắt x 93–1965. Xoá nhãn (BOXES như bản đồng), thẻ in + viền + quầng: vùng quanh thẻ lấy NỀN LỒNG SẠCH = khung cuối kqrot-bac-v2.webm
(thẻ đã xoá, song lồng dựng lại), dời theo máy quay (ORB tường) và nhân hệ số sáng từng hàng đo trên dải ngay ngoài vùng (phân vị 30 —
bỏ số quay / pháo / quầng). Lấp màu tường như bản đồng sẽ xoá mất song lồng (lồng chỉ cách mép thẻ ~45 px).
Ra khoiphuc-bac-v1.webm (1248×720) + src/upgrade-restore-track-bac.ts. Chạy: python -I scripts/clean-khoiphuc-video-bac.py [--preview <thư mục>]
"""
import importlib.util, json, os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('kp14', os.path.join(ROOT, 'scripts', 'clean-khoiphuc-video-v14.py'))
v14 = importlib.util.module_from_spec(spec); spec.loader.exec_module(v14)
kq = v14.kq
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khoiphuc-bac.mp4')
PLATE = os.path.join(ROOT, 'public', 'assets', 'update', 'kqrot-bac-v2.webm')   # khung cuối: nền lồng sạch, tư thế thẻ FAIL_BAC cuối
# --chamber (người dùng 2026-11-30): bỏ hẳn lồng thép ở giữa, dựng buồng bảo vệ / khôi phục bằng hiệu ứng → khoiphuc-bac-v1-fixed.webm.
# --ket: video ăn mừng nối sau (ketkhoiphuc-bac.mp4, khung 0 trùng khung cuối khoiphuc-bac), luôn kiểu buồng bảo vệ → ketkhoiphuc-bac-v1.webm.
KET = '--ket' in sys.argv
CHAMBER = '--chamber' in sys.argv or KET
KET_SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'ketkhoiphuc-bac.mp4')
KET_BAR_Y, KET_BAR_FEATHER = 900, 30            # thanh kết quả in từ y ~935, hiện từ khung 3
KET_LOOP_FROM, KET_XFADE = 12, 10
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'ketkhoiphuc-bac-v1.webm' if KET else 'khoiphuc-bac-v1-fixed.webm' if CHAMBER else 'khoiphuc-bac-v1.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-restore-track-bac.ts')
H, W, CX0 = v14.H, v14.W, v14.CX0
POSE0 = (934.0, 731.0, 286.0)          # tư thế cuối kqrot-bac (upgrade-fail-track-bac.ts) trên khung nền lồng
BOXES = v14.BOXES
BIG_W, BIG_DB = v14.BIG_W, v14.BIG_DB
HALO = 30                              # nới quanh thẻ (gồm quầng); song lồng trong vùng vẽ lại từ nền lồng
POD_TOP = 762                          # mép trên bục bạc trên khung nền lồng: không lấp từ đây xuống (bục giữ nguyên)
REF = 160                              # khung mẫu dò thẻ (đứng yên, rõ hàng tên)
NAME_TPL = (800, 600, 1070, 690)
FLASH_FRAME = 105                      # khung loé trắng cả màn hình → thẻ game đổi sang cấp được khôi phục
LOOP_FROM, XFADE = 170, 12
# --vang (người dùng 2026-11-30): mức VÀNG (đập lên +8…+10) — khoiphuc-vang.mp4 / ketkhoiphuc-vang.mp4, cùng kiểu sân khấu lồng như bạc,
# luôn làm kiểu buồng bảo vệ. Khung 0 trùng khít cuối kqrot-vang-v2; máy quay đứng yên lại từ khung 150; loé trắng khung 102–103.
VANG = '--vang' in sys.argv
# --bk (người dùng 2026-11-30): mức BẠCH KIM (đập lên +11 trở lên) — khoiphuc-bk.mp4 / ketkhoiphuc-bk.mp4. Sân khấu KHÔNG có lồng mà có
# khung TAM GIÁC ngược lớn sau thẻ (phóng theo thẻ): giữ khung, chỉ xoá thẻ in + quầng + dây treo; lòng tam giác lấp màu tối sát thẻ,
# nét tam giác sau thẻ vẽ lại từ khung cuối kqrot-bk-v2; hiệu ứng buồng bảo vệ như bạc / vàng. Khung 0 trùng khít cuối kqrot-bk-v2,
# máy quay đứng yên lại từ ~160, loé trắng khung 120.
BK = '--bk' in sys.argv
if BK:
    SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khoiphuc-bk.mp4')
    PLATE = os.path.join(ROOT, 'public', 'assets', 'update', 'kqrot-bk-v2.webm')
    KET_SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'ketkhoiphuc-bk.mp4')
    OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'ketkhoiphuc-bk-v1.webm' if KET else 'khoiphuc-bk-v1.webm')
    TRACK = os.path.join(ROOT, 'src', 'upgrade-restore-track-bk.ts')
    POSE0 = (936.5, 735.0, 297.0)      # tư thế cuối kqrot-bk (upgrade-fail-track-bk.ts)
    POD_TOP = 772
    REF = 175
    FLASH_FRAME = 120
    LOOP_FROM, XFADE = 170, 10
if VANG or BK:
    CHAMBER = True
if VANG:
    SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khoiphuc-vang.mp4')
    PLATE = os.path.join(ROOT, 'public', 'assets', 'update', 'kqrot-vang-v2.webm')
    KET_SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'ketkhoiphuc-vang.mp4')
    OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'ketkhoiphuc-vang-v1.webm' if KET else 'khoiphuc-vang-v1.webm')
    TRACK = os.path.join(ROOT, 'src', 'upgrade-restore-track-vang.ts')
    POSE0 = (935.5, 733.7, 297.3)      # tư thế cuối kqrot-vang (upgrade-fail-track-vang.ts)
    POD_TOP = 768
    FLASH_FRAME = 102
    LOOP_FROM, XFADE = 150, 10
BAR_GAIN, MESH_GAIN, RAIL_GAIN = 2.4, 1.6, 2.0
TRI_GAIN = 1.4                          # bạch kim: độ đậm nét khung tam giác vẽ lại sau thẻ           # độ đậm nét song lồng / viền cong chồng lên nền tường
SCALE = 2 / 3


def frames_of(path, crop):
    c = cv2.VideoCapture(path); out = []
    while True:
        ok, f = c.read()
        if not ok: break
        out.append(np.ascontiguousarray(f[:, CX0:CX0 + W]) if crop else f)
    return out


def main():
    preview = sys.argv[sys.argv.index('--preview') + 1] if '--preview' in sys.argv else None
    P = []
    for g in frames_of(SRC, True):
        for (x0, y0, x1, y1) in BOXES:
            m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 255
            g = kq.inpaint(g, m, 5)
        P.append(g)
    N = len(P); print(N, 'frames')
    plate = frames_of(PLATE, False)[-1]
    if plate.shape[:2] != (H, W): plate = cv2.resize(plate, (W, H), interpolation=cv2.INTER_CUBIC)

    # Biến đổi nền lồng → khung k (ORB phần tường / khán đài, trừ vùng thẻ + lồng, sàn).
    orb = cv2.ORB_create(5000); bf = cv2.BFMatcher(cv2.NORM_HAMMING)

    def feats(img):
        g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY); m = np.full((H, W), 255, np.uint8)
        m[150:900, 600:1280] = 0; m[860:] = 0; m[:80] = 0
        return orb.detectAndCompute(g, m)
    kr, dr = feats(plate)
    par = np.zeros((N, 4)); bad = np.zeros(N, bool)
    for k in range(N):
        if P[k].mean() > 235: bad[k] = True; continue
        ks, ds = feats(P[k])
        good = [a for a, b in bf.knnMatch(dr, ds, k=2) if a.distance < 0.75 * b.distance] if ds is not None else []
        if len(good) < 30: bad[k] = True; continue
        A, inl = cv2.estimateAffinePartial2D(np.float32([kr[g.queryIdx].pt for g in good]), np.float32([ks[g.trainIdx].pt for g in good]),
                                             method=cv2.RANSAC, ransacReprojThreshold=2.0)
        if A is None or inl.sum() < 25: bad[k] = True; continue
        par[k] = (np.hypot(A[0, 0], A[1, 0]), np.arctan2(A[1, 0], A[0, 0]), A[0, 2], A[1, 2])
    for j in range(4): par[:, j] = v14.smooth(par[:, j], bad, med=5, sig=2.0)
    print('wall bad', np.nonzero(bad)[0].tolist())

    def Aof(k):
        s, a, tx, ty = par[k]
        return np.float32([[s * np.cos(a), -s * np.sin(a), tx], [s * np.sin(a), s * np.cos(a), ty]])

    # Thẻ: khớp mẫu hàng tên so với khung REF; tư thế ở REF = tư thế cuối kqrot-bac dời theo biến đổi nền của REF.
    Q = 0.5
    x0, y0, x1, y1 = NAME_TPL
    tpl = cv2.resize(cv2.cvtColor(P[REF], cv2.COLOR_BGR2GRAY)[y0:y1, x0:x1], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA)
    tr = np.zeros((N, 4)); prev = 1.0
    for k in list(range(REF, N)) + list(range(REF - 1, -1, -1)):
        if k == REF - 1: prev = 1.0
        g = cv2.resize(cv2.cvtColor(P[k], cv2.COLOR_BGR2GRAY), None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); best = None
        for sc in np.arange(max(0.85, prev - 0.08), min(1.7, prev + 0.08), 0.005):
            t = cv2.resize(tpl, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
            _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, t, cv2.TM_CCOEFF_NORMED))
            if best is None or mv > best[0]: best = (mv, sc, ml, t.shape)
        mv, sc, (mx, my), (hh, ww) = best
        tr[k] = (sc, (mx + ww / 2) / Q, (my + hh / 2) / Q, mv)
        if mv > 0.5: prev = sc
    badc = tr[:, 3] < 0.45
    print('card bad', np.nonzero(badc)[0].tolist(), 'scale max', round(float(tr[:, 0].max()), 3))
    for j in range(3): tr[:, j] = v14.smooth(tr[:, j], badc, med=5, sig=1.5)
    AR = Aof(REF); sR = float(np.hypot(AR[0, 0], AR[1, 0]))
    XR, BR = AR @ np.float32([POSE0[0], POSE0[1], 1]); WR = POSE0[2] * sR
    sref, cxr, cyr = tr[REF, :3]

    def pose(k, big=False):
        s, cx, cy = tr[k, :3]; r = s / sref
        X = cx + r * (XR - cxr); B = cy + r * (BR - cyr); Wd = r * WR
        if big: B, Wd = B + BIG_DB * Wd, Wd * BIG_W
        return (float(X), float(B), float(Wd))

    # Bục (người dùng 2026-11-30 "bục bị che"): bục xa máy quay hơn thẻ nên phóng / dời khác thẻ → dò riêng từng khung bằng khớp mẫu
    # biên độ gradient vùng bục của nền lồng (như track_pod bản đồng); mép trên bục khung k = biến đổi bục của POD_TOP.
    POD = (660, POD_TOP - 2, 1210, 860)

    def gmag(g):
        g = cv2.GaussianBlur(g, (0, 0), 1.2).astype(np.float32)
        return cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    cpod = ((POD[0] + POD[2]) / 2, (POD[1] + POD[3]) / 2)
    tpl_p = cv2.resize(gmag(cv2.cvtColor(plate, cv2.COLOR_BGR2GRAY))[POD[1]:POD[3], POD[0]:POD[2]], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA)
    trp = np.zeros((N, 4)); prevp = 1.0
    for k in range(N):
        g = cv2.resize(gmag(cv2.cvtColor(P[k], cv2.COLOR_BGR2GRAY))[600:], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); best = None
        for sc in np.arange(max(0.95, prevp - 0.03), min(1.4, prevp + 0.03) + 1e-6, 0.005):
            tt_ = cv2.resize(tpl_p, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
            if tt_.shape[0] >= g.shape[0] or tt_.shape[1] >= g.shape[1]: continue
            _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, tt_, cv2.TM_CCOEFF_NORMED))
            if best is None or mv > best[0]: best = (mv, sc, ml, tt_.shape)
        mv, sc, (mx, my), (hh, ww) = best
        trp[k] = (sc, (mx + ww / 2) / Q, (my + hh / 2) / Q + 600, mv)
        if mv > 0.4: prevp = sc
    badp = (trp[:, 3] < 0.4) | np.array([f.mean() > 235 for f in P])
    for j in range(3): trp[:, j] = v14.smooth(trp[:, j], badp, med=9, sig=3.0)
    print('pod scale', round(float(trp[:, 0].min()), 3), round(float(trp[:, 0].max()), 3), 'bad', int(badp.sum()))

    def pod_top(k):
        sc, cx, cy = trp[k, :3]
        return float(cy + sc * (POD_TOP - cpod[1]))

    yy = np.arange(H, dtype=np.float32)[:, None]
    try:
        rim = kq.card_geometry(plate, (POSE0[0], POSE0[1] + BIG_DB * POSE0[2], POSE0[2] * BIG_W), H, W)['rim']
    except (TypeError, ValueError, np.linalg.LinAlgError):
        # Viền vàng là dải dày (~40 px), card_geometry chỉ nhận viền mảnh → lấy MÉP TRÊN của dải sáng ở hai bên lồng, khớp parabol.
        pg = cv2.GaussianBlur(cv2.cvtColor(plate, cv2.COLOR_BGR2GRAY), (0, 0), 1.5).astype(np.float32)
        xs_, ys_ = [], []
        for x in list(range(120, int(POSE0[0] - 260), 6)) + list(range(int(POSE0[0] + 260), W - 120, 6)):
            col = pg[250:600, x]; hit = np.nonzero(col > 110)[0]
            if len(hit): xs_.append(x); ys_.append(250 + hit[0])
        xs_, ys_ = np.float32(xs_), np.float32(ys_)
        for _ in range(3):
            cf = np.polyfit((xs_ - POSE0[0]) ** 2, ys_, 1); ok = np.abs(np.polyval(cf, (xs_ - POSE0[0]) ** 2) - ys_) < 8
            xs_, ys_ = xs_[ok], ys_[ok]
        rim = np.polyval(cf, (np.arange(W, dtype=np.float32) - POSE0[0]) ** 2).astype(np.float32)
        print('rim (mép trên dải viền)', cf, 'giữa', round(float(rim[int(POSE0[0])]), 1), 'điểm', len(xs_))
    rail_band = np.clip(1 - np.abs(yy - rim[None, :]) / 10, 0, 1).astype(np.float32)   # ±10 px quanh viền cong
    rim_row = np.repeat(rim[None, :], H, 0).astype(np.float32)                          # y viền cong theo cột (dời cùng lồng)

    T_OFF = 0                                # khung lệch thời gian của hiệu ứng (ăn mừng nối sau khung cuối video khôi phục)
    if KET:
        # Thẻ / bục / máy quay đứng yên đúng khung cuối video khôi phục: dùng lại số đo khung cuối cho mọi khung ăn mừng.
        last = N - 1
        yb_ = np.clip((np.arange(H, dtype=np.float32)[:, None, None] - (KET_BAR_Y - KET_BAR_FEATHER)) / KET_BAR_FEATHER, 0, 1)
        yb_ = yb_ * yb_ * (3 - 2 * yb_)
        tail0 = 160 if BK else 150           # đoạn cuối video khôi phục máy quay đứng yên (cùng khung hình; bạch kim từ ~160)

        def tail_src(k):                     # khung cuối → lùi về tail0 → tiến lại (liền mạch ở khung 0 = khung cuối)
            per = 2 * (last - tail0); d = k % per
            return last - d if d <= last - tail0 else tail0 + (d - (last - tail0))
        K_ = []
        for k, g in enumerate(frames_of(KET_SRC, True)):
            for (x0, y0, x1, y1) in BOXES:
                m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 255
                g = kq.inpaint(g, m, 5)
            g = np.clip(g.astype(np.float32) * (1 - yb_) + P[tail_src(k)].astype(np.float32) * yb_, 0, 255).astype(np.uint8)
            K_.append(g)
        P = K_; T_OFF = N; N = len(P)
        tr = np.repeat(tr[last:last + 1], N, 0); trp = np.repeat(trp[last:last + 1], N, 0); par = np.repeat(par[last:last + 1], N, 0)
        LOOP_FROM_, XFADE_ = KET_LOOP_FROM, KET_XFADE
        print('ket', N, 'frames')
    else:
        LOOP_FROM_, XFADE_ = LOOP_FROM, XFADE
    TEAL = np.float32([200, 205, 60])        # BGR — xanh ngọc của sân khấu
    CYW = np.float32([255, 250, 205])        # trắng ngả xanh
    BANNER_Y = 148                           # mép dưới dải biển quảng cáo trên khán đài (khung nền lồng) — dây treo bắt đầu từ đây

    def ramp(t, a, b):
        x = np.clip((t - a) / (b - a), 0, 1); return float(x * x * (3 - 2 * x))

    def soft(mask01, feather):
        d = cv2.distanceTransform((mask01 > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
        u = np.clip(d / max(feather, 1e-3), 0, 1); return (u * u * (3 - 2 * u)).astype(np.float32)

    def poly(pts, grow=0.0):
        m = np.zeros((H, W), np.uint8)
        cv2.fillPoly(m, [np.round(np.float32(pts) * 4).astype(np.int32)], 1, lineType=cv2.LINE_8, shift=2)
        if grow > 0: m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(grow) + 1, 2 * int(grow) + 1)))
        return m

    def chamber(k, f, zone, pt, core):
        """Buồng bảo vệ: xoá lồng / dây treo / viền cong trong khung giữa rồi vẽ hiệu ứng theo thời gian (bám tư thế thẻ + mép bục)."""
        X, B, Wd = pose(k); s_ = Wd / POSE0[2]; t = (k + T_OFF) / 30
        xL, xR = X - 0.66 * Wd, X + 0.66 * Wd; yT = B - 1.86 * Wd; yS = yT + 0.24 * Wd
        hood = [[xL, pt + 2], [xL, yS], [X, yT], [xR, yS], [xR, pt + 2]]
        # 1) Vùng xoá: buồng (nới 12·s px, gồm trụ lồng + đầu song nhọn) + dây treo từ biển quảng cáo xuống nóc lồng + vùng thẻ; dừng ở mép bục.
        Aw = Aof(k)
        yb = float((Aw @ np.float32([POSE0[0], BANNER_Y, 1]))[1]) + 3
        strip = np.zeros((H, W), np.uint8)
        strip[max(0, int(yb)):int(yT + 0.3 * Wd), int(X - 0.09 * Wd):int(X + 0.09 * Wd) + 1] = 1
        if BK:
            rem = np.maximum(soft(strip, 6 * s_), zone)
        else:
            rem = np.maximum(soft(np.maximum(poly(hood, 12 * s_), strip), 8 * s_), zone)
        rem *= np.clip((pt + 1 - yy) / 4, 0, 1)
        # Nền: dưới viền cong = màu tường tối từng hàng (wall_fill); trên viền (khán đài) = soi gương từ hai bên (giữ vân ghế, không phẳng).
        base = v14.wall_fill(f, rem[..., None])
        mir = v14.old.mirror_fill(f, rem[..., None], np.zeros((H, W, 1), np.float32))
        sw, aw_, txw, tyw = par[k]
        xs = np.arange(W, dtype=np.float32)
        rimk = sw * np.interp((xs - txw) / sw, xs, rim) + tyw
        # Soi gương chỉ ở các hàng trên điểm CAO NHẤT của viền quanh vùng (viền cong lên ra hai bên — soi gương hàng thấp hơn sẽ lôi
        # viền vào thành chữ X); các hàng còn lại lấy màu tường.
        xa_ = int(max(0, xL - 280)); xb_ = int(min(W, xR + 280))
        rim_top = float(rimk[xa_:xb_].min())
        above = np.clip((rim_top - 14 - yy) / 10, 0, 1)[..., None]
        fill = base * (1 - above) + mir * above
        if BK:
            # Lòng tam giác: màu tối hai bên (dải 200 px — 60 px bị số quay phủ kín thành vệt ngang) + nét khung tam giác (nét 2 chiều của nền sạch, dời theo thẻ).
            Ac = np.float32([[s_, 0, X - s_ * POSE0[0]], [0, s_, B - s_ * POSE0[1]]])
            Pc = cv2.warpAffine(plate, Ac, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
            det = np.clip(Pc - cv2.GaussianBlur(Pc, (0, 0), 3), 0, None)
            fill = v14.wall_fill(f, rem[..., None], band=200) + det * TRI_GAIN * zone[..., None]
        r3 = rem[..., None]
        img = f.astype(np.float32) * (1 - r3) + fill * r3
        # 2) Hiệu ứng (cộng kiểu screen, không cháy sáng).
        inside = soft(poly(hood), 2 * s_)
        edge = np.zeros((H, W), np.uint8)
        cv2.polylines(edge, [np.round(np.float32(hood) * 4).astype(np.int32)], False, 255, 1, lineType=cv2.LINE_8, shift=2)
        d = cv2.distanceTransform((edge == 0).astype(np.uint8), cv2.DIST_L2, 5)
        border = (0.85 * np.exp(-(d / (1.5 * s_)) ** 2) + 0.35 * np.exp(-d / (9 * s_))) * (yy <= pt + 1)
        hx = np.clip(np.minimum(xs - xL, xR - xs)[None, :] / (12 * s_), 0, 1)
        base_line = np.exp(-((yy - pt) / (2.5 * s_)) ** 2) * hx
        wA = ramp(t, 0.0, 0.25) * (1 - ramp(t, 2.0, 2.3))
        wB = ramp(t, 1.9, 2.1) * (1 - ramp(t, 3.75, 3.95))
        wC = ramp(t, 3.9, 4.25)
        pulse = 0.88 + 0.12 * np.sin(2 * np.pi * (t - 4.0) / 2.4)
        add = TEAL[None, None, :] * (inside * (0.07 * wA + 0.04 * wB + 0.05 * wC * pulse)
                                     + border * (0.70 * wA + 0.45 * wB + 0.55 * wC * pulse)
                                     + base_line * (0.60 * wA + 0.50 * wB + 0.30 * wC))[..., None]
        if wB > 0:   # sóng quét khôi phục đi lên từ mặt bục qua vùng thẻ
            pr = ramp(t, 2.0, 3.8); ys = pt - pr * (pt - yT)
            band = np.exp(-((yy - ys) / (12 * s_)) ** 2)
            trail = np.where(yy > ys, np.exp(-(yy - ys) / (80 * s_)), 0) * (yy <= pt)
            add += (CYW[None, None, :] * (band * 0.75)[..., None] + TEAL[None, None, :] * (trail * 0.30)[..., None]) * (inside * wB)[..., None]
        if wC > 0:   # mặt bục sáng xanh trắng + quầng hắt lên trong buồng
            hp_ = np.clip(np.minimum(xs - (X - 0.82 * Wd), (X + 0.82 * Wd) - xs)[None, :] / (20 * s_), 0, 1)
            top = np.exp(-((yy - (pt + 6 * s_)) / (10 * s_)) ** 2) * hp_
            haze = np.exp(-np.clip(pt - yy, 0, None) / (45 * s_)) * (yy <= pt) * inside
            add += (CYW[None, None, :] * (top * 0.45)[..., None] + TEAL[None, None, :] * (haze * 0.22)[..., None]) * wC
        img = img + add * (1 - img / 255)
        # 3) Mũi thẻ in đè lên bục (chỉ hàng của bục, không lấy đáy lồng — trước lấy thừa 6 hàng thành vệt chéo trên bục).
        return np.clip(fix_tip(k, f, img, pt, core, 1), 0, 255).astype(np.uint8)

    def fix_tip(k, f, img, pt, core, top_off):
        tip = core[..., 0] * np.clip((yy - (pt + top_off)) / 3, 0, 1)
        if tip.max() <= 0.01: return img
        sc, cx, cy = trp[k, :3]
        Ap = np.float32([[sc, 0, cx - sc * cpod[0]], [0, sc, cy - sc * cpod[1]]])
        Pp = cv2.warpAffine(plate, Ap, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        tm = tip > 0.01
        ringp = (cv2.dilate(tm.astype(np.uint8), np.ones((1, 81), np.uint8)) > 0) & ~tm & (yy >= pt)
        rp = (f.astype(np.float32) + 4) / (Pp + 4)
        gp = np.ones((H, 3), np.float32); hv = np.zeros(H, bool)
        for y in np.nonzero(ringp.sum(1) >= 10)[0]:
            gp[y] = np.median(rp[y][ringp[y]], axis=0); hv[y] = True
        if hv.any():
            ys_ = np.arange(H)
            for ch in range(3): gp[:, ch] = np.interp(ys_, ys_[hv], gp[hv, ch])
        tz = tip[..., None]
        return img * (1 - tz) + np.clip(Pp * np.clip(gp, 0.3, 4.0)[:, None, :], 0, 255) * tz

    def clean(k):
        f = P[k]
        if f.mean() > 235: return f.copy()
        # Lồng + bục đi theo thẻ (gần máy quay hơn tường): nền lồng dời bằng biến đổi đưa tư thế thẻ trên nền lồng (POSE0) về tư thế khung k.
        Xk, Bk, Wk = pose(k); s_ = Wk / POSE0[2]
        A = np.float32([[s_, 0, Xk - s_ * POSE0[0]], [0, s_, Bk - s_ * POSE0[1]]])
        Pw = cv2.warpAffine(plate, A, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        core = kq.card_core_soft(pose(k, True), H, W)
        r_ = int(round(HALO * s_))
        m_ = cv2.dilate((core[..., 0] > 0.01).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r_ + 1, 2 * r_ + 1)))
        u_ = np.clip(cv2.distanceTransform(m_, cv2.DIST_L2, 5) / (18 * s_), 0, 1)
        zone = (u_ * u_ * (3 - 2 * u_)).astype(np.float32)
        pt = pod_top(k)                                                 # mép trên bục ở khung k (dò riêng)
        zone *= np.clip((pt - yy) / 6, 0, 1)
        if CHAMBER: return chamber(k, f, zone, pt, core)
        # Lấp (người dùng 2026-11-30 "quá lộ": nền lồng tối × hệ số sáng thành khối đen viền sắc + sọc khán đài):
        # nền = màu tường tối hai bên từng hàng (wall_fill như mức đồng) + nét DỌC mảnh của nền lồng (song lồng, theo thẻ)
        # + viền cong sau lồng (nét mảnh của nền lồng dời theo TƯỜNG, chỉ quanh đường viền).
        fill = v14.wall_fill(f, zone[..., None])
        # Song lồng (người dùng 2026-11-30 "các thanh trong tấm lưới không sáng phía trên"): nét dọc đậm BAR_GAIN suốt chiều dài; dưới viền cong
        # thêm nét 2 chiều (tấm lưới chéo), trên viền chỉ nét dọc (nét 2 chiều sẽ lôi cả sọc khán đài).
        hp_v = np.clip(Pw - cv2.GaussianBlur(Pw, (0, 0), sigmaX=4, sigmaY=0.1), 0, None)
        hp_2 = np.clip(Pw - cv2.GaussianBlur(Pw, (0, 0), 3), 0, None)
        below_rim = np.clip((yy - (cv2.warpAffine(rim_row, A, (W, H), borderMode=cv2.BORDER_REPLICATE) + 12)) / 8, 0, 1)[..., None]
        hp = hp_v * BAR_GAIN + np.clip(hp_2 * MESH_GAIN - hp_v * BAR_GAIN, 0, None) * below_rim
        Aw = Aof(k)
        Pwall = cv2.warpAffine(plate, Aw, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        hpw = np.clip(Pwall - cv2.GaussianBlur(Pwall, (0, 0), sigmaX=0.1, sigmaY=4), 0, None)
        rimw = cv2.warpAffine(rail_band, Aw, (W, H), borderMode=cv2.BORDER_CONSTANT)[..., None]
        fill = np.clip(fill + hp + hpw * rimw * RAIL_GAIN, 0, 255)
        z = zone[..., None]
        img = f.astype(np.float32) * (1 - z) + fill * z
        # Mũi thẻ in đè lên bục (đoạn thẻ sát máy quay): lấp bằng bục của nền lồng dời theo biến đổi bục, nhân hệ số sáng từng hàng
        # đo trên bục hai bên mũi thẻ (dải 40 px, trung vị).
        tip = core[..., 0] * np.clip((yy - (pt - 6)) / 6, 0, 1)
        if tip.max() > 0.01:
            sc, cx, cy = trp[k, :3]
            Ap = np.float32([[sc, 0, cx - sc * cpod[0]], [0, sc, cy - sc * cpod[1]]])
            Pp = cv2.warpAffine(plate, Ap, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
            tm = tip > 0.01
            ringp = (cv2.dilate(tm.astype(np.uint8), np.ones((1, 81), np.uint8)) > 0) & ~tm & (yy >= pt)
            rp = (f.astype(np.float32) + 4) / (Pp + 4)
            gp = np.ones((H, 3), np.float32); hv = np.zeros(H, bool)
            for y in np.nonzero(ringp.sum(1) >= 10)[0]:
                gp[y] = np.median(rp[y][ringp[y]], axis=0); hv[y] = True
            if hv.any():
                ys = np.arange(H)
                for ch in range(3): gp[:, ch] = np.interp(ys, ys[hv], gp[hv, ch])
            tz = tip[..., None]
            img = img * (1 - tz) + np.clip(Pp * np.clip(gp, 0.3, 4.0)[:, None, :], 0, 255) * tz
        return np.clip(img, 0, 255).astype(np.uint8)

    size = (round(W * SCALE), round(H * SCALE))
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, size)
    head = {}
    for k in range(N):
        img = clean(k)
        if LOOP_FROM_ - XFADE_ <= k < LOOP_FROM_: head[k] = img
        j = k - (N - XFADE_)
        if j >= 0:
            a = (j + 1) / (XFADE_ + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + head[LOOP_FROM_ - XFADE_ + j].astype(np.float32) * a, 0, 255).astype(np.uint8)
        if preview and k in (0, 15, 30, 45, 52, 60, 75, 90, 100, 104, 106, 108, 112, 115, 130, 135, 150, 180, 206):
            cv2.imwrite(os.path.join(preview, f'b{k:03d}.jpg'), img, [cv2.IMWRITE_JPEG_QUALITY, 88])
        out.write(cv2.resize(img, size, interpolation=cv2.INTER_AREA))
        print('.', end='', flush=True)
    out.release()
    ts = (f'// Tư thế thẻ in trong {os.path.basename(OUT)} ({"mức bạch kim" if BK else "mức vàng" if VANG else "mức bạc"}, scripts/clean-khoiphuc-video-bac.py) từng khung 30 hình/giây: [rộng, tâm x, đáy].\n'
          '// RESTORE_FLASH: giây loé trắng → đổi sang cấp được khôi phục; RESTORE_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const RESTORE_TRACK_FPS = 30;\n'
          'export const RESTORE_TRACK: readonly (readonly [number, number, number])[] = '
          + json.dumps([[round(v, 1) for v in (pose(k)[2], pose(k)[0], pose(k)[1])] for k in range(N)]).replace(' ', '') + ';\n'
          f'export const RESTORE_FLASH = {round(FLASH_FRAME / 30, 3)};\n'
          f'export const RESTORE_LOOP_FROM = {round(LOOP_FROM / 30, 3)};\n')
    if not KET: open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    print(f'\n{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, pose 0 {pose(0)}')


if __name__ == '__main__':
    sys.exit(main())
