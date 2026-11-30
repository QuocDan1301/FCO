"""Làm sạch video KHÔI PHỤC CẤP THẺ bản 14 — người dùng 2026-11-30 gửi khoiphuc.mp4 mới (thay khoiphuc-v13.webm đã bỏ).

Gốc 2058×1080, 30 hình/giây, 143 khung (4,77 s): thẻ in (M. Klose CAP +1) đứng đúng tư thế cuối của video thẻ rớt (khung 0 trùng khít
kqrot-v2.webm khi cắt x 93–1965, không phóng), sân khấu chuyển xanh ngọc, vòng số quay trên tường, thẻ tiến lại gần máy quay (×1,41),
loé xanh (khung ~97–103) rồi lùi về chỗ cũ ở cấp +2, pháo xanh hai bên. Thẻ tiến / lùi riêng, tường gần như đứng yên (máy quay chỉ
nghiêng nhẹ) → nền dời theo biến đổi tường (ORB), vùng thẻ in theo tư thế thẻ (khớp mẫu hàng tên).
Xoá: nhãn nhắc giờ chơi, "Bảo vệ cầu thủ", "SPACE Bỏ qua", thẻ in (dùng lại các bước của clean-khoiphuc-video.py / clean-kqlen-video.py).
Cuối video máy quay vẫn trôi → từ FIX_A ghim dần khung hình về khung cuối, đoạn từ FIX_B là đoạn lặp (hoà LOOP_XFADE khung ở cuối).
Ra khoiphuc-v14.webm + src/upgrade-restore-track.ts. Chạy: python -I scripts/clean-khoiphuc-video-v14.py [--preview <thư mục>]
"""
import importlib.util, json, os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, 'scripts', file))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod


fx = load('chamberfx', 'restore_chamber_fx.py')
old = load('kp13', 'clean-khoiphuc-video.py')   # lowpass_ms, podium_fix, mirror_fill, below_body (và đặt kq._lowpass = lowpass_ms)
kq = old.kq
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khoiphuc.mp4')
# --chamber (người dùng 2026-11-30 "làm lại cho mức đồng"): thêm hiệu ứng buồng bảo vệ như bạc / vàng / bạch kim (scripts/restore_chamber_fx.py),
# xoá cột đèn treo giữa sân khấu → khoiphuc-v15.webm. Mức đồng không có lồng nên tường quanh thẻ giữ nguyên.
CHAMBER = '--chamber' in sys.argv
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'khoiphuc-v15.webm' if CHAMBER else 'khoiphuc-v14.webm')
BANNER_Y = 150                         # mép dưới dải biển quảng cáo (khung cuối) — cột đèn treo bắt đầu từ đây
TRACK = os.path.join(ROOT, 'src', 'upgrade-restore-track.ts')
H, W, CX0 = 1080, 1872, 93
POSE = (934.0, 730.0, 286.0)          # tâm x, đáy, rộng ở khung 0 = cuối kqrot-v2 (upgrade-fail-track.ts)
BOXES = old.BOXES                      # nhãn nhắc giờ chơi, "Bảo vệ cầu thủ", "SPACE Bỏ qua" (cùng chỗ bản 13)
NAME_TPL = (800, 600, 1070, 690)       # hàng tên "CAP M. Klose" ở khung 0 — mẫu dò tư thế thẻ
BIG_W, BIG_DB = 1.04, 0.02
HALO = 46                              # nới vùng lấp quanh thân thẻ (px ở cỡ thẻ khung 0) để gồm viền + quầng sáng của thẻ in             # vùng thẻ in so với thân thẻ (gồm quầng sát viền)
POD_TOP, POD = old.POD_TOP, (670, 765, 1210, 860)
FIX_A, FIX_B = 110, 124                # ghim dần khung hình về khung cuối; từ FIX_B đứng yên = đoạn lặp
LOOP_XFADE = 8
SCALE = 2 / 3                          # 1248×720 như các video nâng cấp khác


def read():
    c = cv2.VideoCapture(SRC); P = []
    while True:
        ok, f = c.read()
        if not ok: break
        g = np.ascontiguousarray(f[:, CX0:CX0 + W])
        for (x0, y0, x1, y1) in BOXES:
            m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 255
            g = kq.inpaint(g, m, 5)
        P.append(g)
    return P


def smooth(v, bad, med=5, sig=1.5):
    idx = np.arange(len(v)); ok = ~bad
    v = np.interp(idx, idx[ok], v[ok])
    h = med // 2; pad = np.pad(v, h, mode='edge'); v = np.array([np.median(pad[i:i + med]) for i in range(len(v))])
    r = int(3 * sig) + 1; kk = np.exp(-0.5 * (np.arange(-r, r + 1) / sig) ** 2); kk /= kk.sum()
    return np.convolve(np.pad(v, r, mode='edge'), kk, mode='valid')


def track_card(P):
    """Tư thế thẻ in: khớp mẫu hàng tên (xám, nhiều tỉ lệ) so với khung 0. Khung loé (thẻ thành mảng xanh) nội suy."""
    Q = 0.5; N = len(P)
    g0 = cv2.cvtColor(P[0], cv2.COLOR_BGR2GRAY)
    x0, y0, x1, y1 = NAME_TPL
    tpl = cv2.resize(g0[y0:y1, x0:x1], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA)
    tr = np.zeros((N, 4)); prev = 1.0
    for k in range(N):
        g = cv2.resize(cv2.cvtColor(P[k], cv2.COLOR_BGR2GRAY), None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); best = None
        for sc in np.arange(max(0.9, prev - 0.1), min(1.7, prev + 0.1), 0.005):
            t = cv2.resize(tpl, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
            _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, t, cv2.TM_CCOEFF_NORMED))
            if best is None or mv > best[0]: best = (mv, sc, ml, t.shape)
        mv, sc, (mx, my), (hh, ww) = best
        tr[k] = (sc, (mx + ww / 2) / Q, (my + hh / 2) / Q, mv)
        if mv > 0.6: prev = sc
    bad = tr[:, 3] < 0.55
    bad[0] = False
    for j in range(3): tr[:, j] = smooth(tr[:, j], bad)
    tr[0, :3] = (1.0, (x0 + x1) / 2, (y0 + y1) / 2)
    print('card scale max', round(float(tr[:, 0].max()), 3), 'bad', np.nonzero(bad)[0].tolist())
    return tr


def track_wall(P, poses, ref):
    """Biến đổi tường (khung ref → khung k), ORB trên phần nền trừ thẻ / bục / sàn / nhãn; khung ít điểm khớp thì nội suy."""
    orb = cv2.ORB_create(5000); N = len(P)

    def feats(k):
        g = cv2.cvtColor(P[k], cv2.COLOR_BGR2GRAY); m = np.full((H, W), 255, np.uint8)
        m[POD_TOP - 40:] = 0
        X, B, Wd = poses[k]; Hc = kq.ASPECT * Wd * (1 + BIG_DB)
        m[max(0, int(B - Hc - 120)):, max(0, int(X - Wd * 0.75 - 120)):int(X + Wd * 0.75 + 120)] = 0
        return orb.detectAndCompute(g, m)
    kr, dr = feats(ref)
    bf = cv2.BFMatcher(cv2.NORM_HAMMING)
    par = np.zeros((N, 4)); bad = np.zeros(N, bool)
    for k in range(N):
        if k == ref: par[k] = (1, 0, 0, 0); continue
        ks, ds = feats(k)
        good = [a for a, b in bf.knnMatch(dr, ds, k=2) if a.distance < 0.75 * b.distance] if ds is not None else []
        if len(good) < 30: bad[k] = True; continue
        A, inl = cv2.estimateAffinePartial2D(np.float32([kr[g.queryIdx].pt for g in good]), np.float32([ks[g.trainIdx].pt for g in good]),
                                             method=cv2.RANSAC, ransacReprojThreshold=2.0)
        if A is None or inl.sum() < 40: bad[k] = True; continue
        par[k] = (np.hypot(A[0, 0], A[1, 0]), np.arctan2(A[1, 0], A[0, 0]), A[0, 2], A[1, 2])
    for j in range(4): par[:, j] = smooth(par[:, j], bad, med=5, sig=2.0)
    par[ref] = (1, 0, 0, 0)
    print('wall bad', np.nonzero(bad)[0].tolist(), 'scale', round(float(par[:, 0].min()), 4), round(float(par[:, 0].max()), 4),
          'ty', round(float(par[:, 3].min()), 1), round(float(par[:, 3].max()), 1))

    def mat(k):
        s, a, tx, ty = par[k]
        return np.float32([[s * np.cos(a), -s * np.sin(a), tx], [s * np.sin(a), s * np.cos(a), ty]])
    return [mat(k) for k in range(N)]


def inv(A):
    return cv2.invertAffineTransform(A)


def compose(A, B):
    """A ∘ B (áp B trước)."""
    A3 = np.vstack([A, [0, 0, 1]]); B3 = np.vstack([B, [0, 0, 1]])
    return (A3 @ B3)[:2].astype(np.float32)


def wall_fill(f, core, band=260, gap=3, edge=12.0):
    """Lấp chỗ thẻ in (người dùng 2026-11-30 "xóa cả nền mờ"): mỗi hàng nội suy giữa màu TƯỜNG hai bên — dải rộng and px, chỉ lấy
    phần tối (≤ phân vị 40 độ sáng) nên số quay / vệt sáng / pháo sát thẻ không bị kéo vào thành sọc; màu ngay mép chỉ lan edge px
    cho khớp mép. Mức tường làm mượt theo chiều dọc (trung vị 31 hàng)."""
    m = core[..., 0] > 0.01
    any_ = m.any(1)
    xa = np.where(any_, m.argmax(1), 0); xb = np.where(any_, W - 1 - m[:, ::-1].argmax(1), 0)
    ff = f.astype(np.float32); lum = ff.sum(2)
    L = np.zeros((H, 3), np.float32); R = np.zeros((H, 3), np.float32); EL = np.zeros((H, 3), np.float32); ER = np.zeros((H, 3), np.float32)

    def dark_mean(y, a, b):
        a, b = max(0, a), min(W, b)
        if b - a < 4: return ff[y, max(0, min(W - 1, a))]
        l = lum[y, a:b]; keep = l <= np.percentile(l, 30)
        return ff[y, a:b][keep].mean(0)
    ys = np.nonzero(any_)[0]
    for y in ys:
        L[y] = dark_mean(y, xa[y] - gap - band, xa[y] - gap); R[y] = dark_mean(y, xb[y] + gap + 1, xb[y] + gap + 1 + band)
        EL[y] = ff[y, max(0, xa[y] - 3):max(1, xa[y] - 1)].mean(0); ER[y] = ff[y, min(W - 1, xb[y] + 2):min(W, xb[y] + 4)].mean(0)
    if len(ys):
        for A in (L, R):
            v = A[ys]; pad = np.pad(v, ((15, 15), (0, 0)), mode='edge')
            med = np.stack([np.median(pad[i:i + 31], 0) for i in range(len(v))])
            A[ys] = cv2.GaussianBlur(med[:, None, :], (0, 0), sigmaX=0.1, sigmaY=2.0)[:, 0, :]
        for A in (EL, ER):
            A[ys] = cv2.GaussianBlur(A[ys][:, None, :], (0, 0), sigmaX=0.1, sigmaY=1.5)[:, 0, :]
    xs = np.arange(W)[None, :]
    t = np.clip((xs - xa[:, None]) / np.maximum(xb - xa, 1)[:, None], 0, 1)[..., None]
    dl = np.clip(xs - xa[:, None], 0, None)[..., None].astype(np.float32); dr = np.clip(xb[:, None] - xs, 0, None)[..., None].astype(np.float32)
    base = L[:, None, :] * (1 - t) + R[:, None, :] * t
    return base + (EL - L)[:, None, :] * np.exp(-dl / edge) + (ER - R)[:, None, :] * np.exp(-dr / edge)


def main():
    preview = sys.argv[sys.argv.index('--preview') + 1] if '--preview' in sys.argv else None
    P = read(); N = len(P); REF = N - 1
    print(N, 'frames')
    tr = track_card(P)

    def pose(k, big=False):
        s, cx, cy = tr[k, :3]
        X = cx + s * (POSE[0] - tr[0, 1]); B = cy + s * (POSE[1] - tr[0, 2]); Wd = s * POSE[2]
        if big: B, Wd = B + BIG_DB * Wd, Wd * BIG_W
        return (X, B, Wd)
    poses = [pose(k) for k in range(N)]
    A = track_wall(P, poses, REF)                    # khung REF → khung k

    # Nền tĩnh theo khung REF: trung vị các khung cuối (đã đưa về khung REF) — bớt pháo; thẻ in lấp bằng clean_card_static.
    stack = [cv2.warpAffine(P[k], inv(A[k]), (W, H), borderMode=cv2.BORDER_REPLICATE) for k in range(REF - 16, REF + 1, 2)]
    M = np.median(np.stack(stack), axis=0).astype(np.uint8)
    pb = pose(REF, True)
    base = kq.card_geometry(M, pb, H, W)
    geo = kq.make_geo(base['rim'], base['inner'], base['ytop'], base['ybot'], H, W)
    yy = np.arange(H)[:, None]
    pod0 = np.repeat(np.clip((yy - (POD_TOP - 8)) / 12, 0, 1).astype(np.float32), W, 1)
    geo['layers'] = [geo['layers'][0], geo['layers'][1], geo['layers'][2] * (1 - pod0), pod0]
    Mc = kq.clean_card_static(M, geo)
    yb = np.clip((np.arange(H, dtype=np.float32) - (POD_TOP - 4)) / 8, 0, 1)[:, None, None]
    Mc = np.clip(Mc.astype(np.float32) * (1 - yb) + M.astype(np.float32) * yb, 0, 255).astype(np.uint8)
    if preview: cv2.imwrite(os.path.join(preview, 'M.jpg'), M); cv2.imwrite(os.path.join(preview, 'Mc.jpg'), Mc)

    # Bục LED gần máy quay hơn tường → biến đổi riêng: khớp mẫu biên độ gradient vùng bục của nền sạch (như bản 13, một đoạn liền).
    Q = 0.5

    def gmag(g):
        g = cv2.GaussianBlur(g, (0, 0), 1.2).astype(np.float32)
        return cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    cref_pod = ((POD[0] + POD[2]) / 2, (POD[1] + POD[3]) / 2)
    tpl_p = cv2.resize(gmag(cv2.cvtColor(Mc, cv2.COLOR_BGR2GRAY))[POD[1]:POD[3], POD[0]:POD[2]], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA)
    trp = np.zeros((N, 4)); prev = 1.0
    for k in range(N):
        g = cv2.resize(gmag(cv2.cvtColor(P[k], cv2.COLOR_BGR2GRAY))[600:], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); best = None
        for sc in np.arange(max(0.95, prev - 0.03), min(1.3, prev + 0.03) + 1e-6, 0.005):
            t = cv2.resize(tpl_p, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
            _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, t, cv2.TM_CCOEFF_NORMED))
            if best is None or mv > best[0]: best = (mv, sc, ml, t.shape)
        mv, sc, (mx, my), (hh, ww) = best
        trp[k] = (sc, (mx + ww / 2) / Q, (my + hh / 2) / Q + 600, mv)
        if mv > 0.4: prev = sc
    badp = trp[:, 3] < 0.4
    for j in range(3): trp[:, j] = smooth(trp[:, j], badp, med=9, sig=3.0)
    print('pod scale', round(float(trp[:, 0].min()), 3), round(float(trp[:, 0].max()), 3), 'bad', int(badp.sum()))

    def xf_pod(k):
        sc, cx, cy = trp[k, :3]
        return np.float32([[sc, 0, cx - sc * cref_pod[0]], [0, sc, cy - sc * cref_pod[1]]])
    rail0 = cv2.GaussianBlur(cv2.dilate(geo['layers'][1], np.ones((7, 1), np.uint8)), (0, 0), 3)

    def chamber_fx(k, img):
        X, B, Wd = pose(k); s_ = Wd / POSE[2]
        sc, cx, cy = trp[k, :3]; pt = float(cy + sc * (POD_TOP - cref_pod[1]))     # mép trên bục khung k
        yb = float((A[k] @ np.float32([POSE[0], BANNER_Y, 1]))[1]) + 3
        lm = fx.lamp_strip(X, Wd, yb, B - 1.55 * Wd, H, W, s_)[..., None]
        img = img * (1 - lm) + old.mirror_fill(img, lm, np.zeros_like(lm)) * lm
        return fx.draw(img, k / 30, X, B, Wd, s_, pt)

    def clean(k):
        f = P[k]; Ak = A[k]
        if f.mean() > 235: return f.copy()            # khung loé trắng cả màn hình: giữ nguyên
        Mw = cv2.warpAffine(M, Ak, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mcw = cv2.warpAffine(Mc, Ak, (W, H), borderMode=cv2.BORDER_REPLICATE)
        core = kq.card_core_soft(pose(k, True), H, W)
        Bd = f.astype(np.float32) - Mw.astype(np.float32)
        wt = 1 - core[..., 0]; Bl = np.zeros_like(Bd)
        for L in geo['layers']:
            Lw = cv2.warpAffine(L.astype(np.float32), Ak, (W, H), borderMode=cv2.BORDER_REPLICATE)
            Bl += old.lowpass_ms(Bd, wt * Lw, 50) * Lw[..., None]
        img = np.clip(f.astype(np.float32) * (1 - core) + (Mcw.astype(np.float32) + Bl) * core, 0, 255)
        rail = cv2.warpAffine(rail0, Ak, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Ap = xf_pod(k)
        pod = cv2.warpAffine(pod0, Ap, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mw_p = cv2.warpAffine(M, Ap, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mcw_p = cv2.warpAffine(Mc, Ap, (W, H), borderMode=cv2.BORDER_REPLICATE)
        body = kq.card_core_soft(pose(k), H, W)
        # Lấp thẻ in + viền + quầng sáng quanh nó (người dùng 2026-11-30: thẻ game nhỏ hơn thẻ in thì lộ khung / quầng lệch phía sau):
        # vùng = thân thẻ nới HALO·s px, mép mềm 18·s px; màu tường hai bên từng hàng (wall_fill); viền cong + bục giữ cách cũ.
        s_ = float(tr[k, 0]); r_ = int(round(HALO * s_))
        m_ = cv2.dilate((core[..., 0] > 0.01).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r_ + 1, 2 * r_ + 1)))
        u_ = np.clip(cv2.distanceTransform(m_, cv2.DIST_L2, 5) / (18 * s_), 0, 1)
        zone = (u_ * u_ * (3 - 2 * u_)).astype(np.float32)[..., None]
        cm = zone * (1 - rail[..., None]) * (1 - pod[..., None])
        img = img * (1 - cm) + wall_fill(img, zone) * cm
        img = old.podium_fix(img, f, Mw_p, Mcw_p, core, old.below_body(pod, body))
        if CHAMBER: img = chamber_fx(k, np.clip(img, 0, 255))
        return np.clip(img, 0, 255).astype(np.uint8)

    # Ghim máy quay: khung ra o dùng khung hình G_o = trộn(A_o → đơn vị) theo smoothstep trên [FIX_A, FIX_B]; nội dung khung o dời bằng
    # G_o ∘ A_o⁻¹. Tư thế thẻ cho game cũng dời theo rồi trộn về tư thế khung cuối (thẻ in đã xoá, thẻ game đứng yên trong đoạn lặp).
    def fix_w(o):
        t = np.clip((o - FIX_A) / (FIX_B - FIX_A), 0, 1)
        return float(t * t * (3 - 2 * t))
    I = np.float32([[1, 0, 0], [0, 1, 0]])

    def G(o):
        w = fix_w(o)
        return (A[o] * (1 - w) + I * w).astype(np.float32)

    def out_frame(o):
        img = clean(o)
        if fix_w(o) > 0:
            T = compose(G(o), inv(A[o]))
            img = cv2.warpAffine(img, T, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        return img

    def out_pose(o):
        X, B, Wd = poses[o]
        w = fix_w(o)
        if w > 0:
            T = compose(G(o), inv(A[o]))
            s = float(np.hypot(T[0, 0], T[1, 0]))
            X2, B2 = T @ np.float32([X, B, 1]); Wd2 = Wd * s
            Xe, Be, We = poses[REF]
            X, B, Wd = X2 * (1 - w) + Xe * w, B2 * (1 - w) + Be * w, Wd2 * (1 - w) + We * w
        return (float(X), float(B), float(Wd))

    size = (round(W * SCALE), round(H * SCALE))
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, size)
    cache = {}
    for o in range(N):
        img = out_frame(o)
        if o >= FIX_B: cache[o] = img
        j = o - (N - LOOP_XFADE)
        if j >= 0:
            a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + cache[FIX_B + j].astype(np.float32) * a, 0, 255).astype(np.uint8)
        if preview and o in (0, 10, 20, 30, 45, 60, 75, 90, 97, 100, 103, 106, 110, 115, 120, 125, 130, 138, 142):
            cv2.imwrite(os.path.join(preview, f'o{o:03d}.jpg'), img, [cv2.IMWRITE_JPEG_QUALITY, 88])
            raw = P[o].copy(); X, B, Wd = out_pose(o)
            cv2.imwrite(os.path.join(preview, f'r{o:03d}.jpg'), raw, [cv2.IMWRITE_JPEG_QUALITY, 80])
        out.write(cv2.resize(img, size, interpolation=cv2.INTER_AREA))
        print('.', end='', flush=True)
    out.release()
    ts = ('// Tư thế thẻ in trong khoiphuc-v14.webm (scripts/clean-khoiphuc-video-v14.py) từng khung 30 hình/giây: [rộng, tâm x, đáy]; thẻ tiến sát máy quay rồi lùi về.\n'
          '// RESTORE_FLASH: giây thẻ loé xanh → đổi sang cấp được khôi phục; RESTORE_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const RESTORE_TRACK_FPS = 30;\n'
          'export const RESTORE_TRACK: readonly (readonly [number, number, number])[] = '
          + json.dumps([[round(v, 1) for v in (out_pose(k)[2], out_pose(k)[0], out_pose(k)[1])] for k in range(N)]).replace(' ', '') + ';\n'
          f'export const RESTORE_FLASH = {round(FLASH_FRAME / 30, 3)};\n'
          f'export const RESTORE_LOOP_FROM = {round(FIX_B / 30, 3)};\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts.replace('khoiphuc-v14.webm', os.path.basename(OUT)))
    print(f'\n{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, flash {FLASH_FRAME}, loop from {FIX_B}')


FLASH_FRAME = 102   # khung loé trắng cả màn hình (thẻ in đổi +1 → +2 ngay sau đó, khung 105): thẻ game đổi cấp dưới ánh loé


if __name__ == '__main__':
    sys.exit(main())
