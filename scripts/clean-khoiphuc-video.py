"""Làm sạch video KHÔI PHỤC CẤP THẺ — người dùng 2026-11-28: khoiphuc.mp4 (dùng chung mọi mức).

Gốc 1920×1008 ~30 hình/giây, 31,8 s: bản quay cả chuỗi (chờ → đập → thẻ cháy → khôi phục → thanh kết quả). Chỉ lấy đoạn từ lúc thẻ đã cháy
xong, đứng yên (S0) tới S1: sân khấu chuyển xanh ngọc, vòng số quay trên tường, thẻ loé xanh rồi hiện cấp mới, pháo xanh hai bên.
Cắt x 86–1833 rồi phóng về 1872×1080 (như chodapthe-bac) → góc máy trùng khít kqrot-v1.webm (ORB: tỉ lệ 0,9999, lệch < 0,4 px) nên thẻ đứng
đúng tư thế cuối của video thẻ rớt mức đồng (POSE). Xoá: nhãn nhắc giờ chơi, chữ "Bảo vệ cầu thủ", thanh kết quả in ở đáy (thay bằng
khung ngay trước khi hiện), thẻ in (S. Vines viền sét — lấp rộng hơn thẻ thường) theo cách của clean-kqlen-video.py trên nền tĩnh.
Cuối video hoà về LOOP_FROM để lặp. Ra khoiphuc-v13.webm + src/upgrade-restore-track.ts (mốc thẻ loé đổi cấp, mốc lặp).
Chạy: python -I scripts/clean-khoiphuc-video.py [--preview]
"""
import importlib.util, json, os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('kq', os.path.join(ROOT, 'scripts', 'clean-kqlen-video.py'))
kq = importlib.util.module_from_spec(spec); spec.loader.exec_module(kq)
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'khoiphuc.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'khoiphuc-v13.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-restore-track.ts')
H, W, CX0, CW = 1080, 1872, 86, 1747
S0, S1 = 250, 640
FLASH = 357                      # khung gốc thẻ loé xanh (đổi sang cấp mới)
POSE = (934.0, 730.0, 286.0)     # tâm x, đáy, rộng — = cuối kqrot-v1 (upgrade-fail-track.ts)
BOXES = [(0, 0, 80, 72), (1470, 55, 1650, 115), (1535, 1000, 1675, 1052)]   # nhãn nhắc giờ chơi, "Bảo vệ cầu thủ", nút "SPACE Bỏ qua" (x0, y0, x1, y1, khung 1872)
BAR_Y = 880
LOOP_XFADE = 15
SCALE = 2 / 3                    # 1248×720 như ket-v2 (1872×1080 nặng 42 MB, game tải sẵn mỗi lượt đập)
REF_K, TPL, CUT = 420, (840, 380, 1040, 690), 363   # khung mẫu (đứng yên), vùng mặt + tên; khung máy quay cắt về sau lúc loé
POD_TOP = 760                    # nền tĩnh: hàng trên cùng của bục LED (khung trên ~770, mũi thẻ in ~748)
BIG_W, BIG_DB = 1.24, 0.14       # vùng thẻ in CH (viền sét) so với thân thẻ: rộng ×1,24, đáy +0,14·rộng


_lowpass_one = kq._lowpass


def lowpass_ms(img, wt, sigma):
    """Như kq._lowpass nhưng lấp kín vùng rộng (người dùng 2026-11-28 "xóa khung nền mờ này"): lúc máy quay phóng sát, vùng thẻ in rộng
    ~500 px, giữa vùng cách mép > 5σ nên trọng số ~0 → không được bù sáng, hiện thành mảng tối hình thẻ. Ghép thêm các mức σ ×2, ×4, ×8:
    chỗ mức nhỏ thiếu trọng số lấy mức lớn hơn."""
    out = None
    for s_ in (sigma * 8, sigma * 4, sigma * 2, sigma):
        a = cv2.GaussianBlur(cv2.resize(img * wt[..., None], None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA), (0, 0), s_ / 4)
        b = cv2.GaussianBlur(cv2.resize(wt, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA), (0, 0), s_ / 4)
        v = a / np.maximum(b, 1e-6)[..., None]
        if out is None: out = v
        else:
            al = np.clip(b / 0.05, 0, 1)[..., None]
            out = v * al + out * (1 - al)
    return cv2.resize(out, (img.shape[1], img.shape[0]), interpolation=cv2.INTER_LINEAR)


kq._lowpass = lowpass_ms


def below_body(pod, body):
    """Bục + mọi hàng dưới thân thẻ thật (dải mũi thẻ in lấn xuống mép bục): dùng nền tĩnh sạch, không lấp trơn (quầng xanh)."""
    bm = body[..., 0] > 0.5
    rows = np.nonzero(bm.any(1))[0]
    out = pod.copy()
    if len(rows): out[rows.max() + 1:] = 1
    return out


def podium_fix(img, f, Mw, Mcw, core, pod):
    """Bục LED trong vùng thẻ in: lấy nguyên bục của nền tĩnh sạch (Mcw), chỉ nhân hệ số sáng chung từng kênh đo trên dải bục sát vùng
    (bù sáng theo vùng làm lưới bục loang thành mảng xanh hình mũi thẻ)."""
    ring = (cv2.dilate((core[..., 0] > 0.01).astype(np.uint8), np.ones((1, 121), np.uint8)) > 0) & (core[..., 0] <= 0.01) & (pod > 0.5)
    # Hệ số sáng theo từng hàng (dải tường tối dưới mũi thẻ ≠ bục): trung vị trên dải hai bên của hàng, làm mượt theo chiều dọc.
    ratio = (f.astype(np.float32) + 4) / (Mw.astype(np.float32) + 4)
    g = np.ones((f.shape[0], 3), np.float32); have = np.zeros(f.shape[0], bool)
    for y in np.nonzero(ring.sum(1) >= 8)[0]:
        g[y] = np.median(ratio[y][ring[y]], 0); have[y] = True
    if have.any():
        ys = np.arange(f.shape[0])
        for ch in range(3): g[:, ch] = np.interp(ys, ys[have], g[have, ch])
        g = cv2.GaussianBlur(g[:, None, :], (0, 0), sigmaX=0.1, sigmaY=6)[:, 0, :]
    g = np.clip(g, 0.4, 1.8)[:, None, :]
    w = core * pod[..., None]
    return img * (1 - w) + np.clip(Mcw.astype(np.float32) * g, 0, 255) * w


def trimmed(px):
    """Trung bình các điểm có độ sáng giữa phân vị 25–75 (bỏ vạch mũi tên sáng / tối lọt vào dải lấy mẫu)."""
    lum = px.sum(1)
    ref = np.percentile(lum, 35)                       # nền tường; vạch mũi tên / quầng sáng hơn hẳn → bỏ
    keep = (lum <= ref * 1.12) & (lum >= np.percentile(lum, 5) * 0.9)
    return px[keep].mean(0) if keep.any() else px.mean(0)


def interp_fill(f, core, band=32, gap=2):
    """Đoạn đứng yên (người dùng 2026-11-28 "màu không khớp"): tường sau thẻ là tấm xanh trơn → mỗi hàng nội suy thẳng giữa màu ngay
    ngoài mép trái / phải của vùng (trung bình dải `band` px), làm mượt theo chiều dọc. Hai mép vùng khớp màu tuyệt đối, không còn khối."""
    m = core[..., 0] > 0.01
    H_, W_ = m.shape
    any_ = m.any(1)
    xa = np.where(any_, m.argmax(1), 0)
    xb = np.where(any_, W_ - 1 - m[:, ::-1].argmax(1), 0)
    ff = f.astype(np.float32)
    L = np.zeros((H_, 3), np.float32); R = np.zeros((H_, 3), np.float32)
    EL = np.zeros((H_, 3), np.float32); ER = np.zeros((H_, 3), np.float32)   # màu ngay sát mép (gồm cả quầng sáng) — để mép khớp tuyệt đối
    for y in np.nonzero(any_)[0]:
        EL[y] = ff[y, max(0, xa[y] - 4):max(1, xa[y] - 1)].mean(0); ER[y] = ff[y, min(W_ - 1, xb[y] + 2):min(W_, xb[y] + 5)].mean(0)
        a0 = max(0, xa[y] - gap - band); b1 = min(W_, xb[y] + gap + 1 + band)
        L[y] = trimmed(ff[y, a0:max(a0 + 1, xa[y] - gap)]); R[y] = trimmed(ff[y, min(b1 - 1, xb[y] + gap + 1):b1])
    ys = np.nonzero(any_)[0]
    Lb, Rb = L.copy(), R.copy()
    if len(ys):
        # Quầng sáng ở đầu mũi tên lọt vào dải lấy mẫu vài chục hàng → kéo thẳng qua cả vùng thành vệt sáng ngang. Tách: nền (đa thức bậc 3
        # theo hàng, khớp bền — bỏ hàng lệch > 2σ cả hai phía) kéo ngang qua vùng; phần lệch so với nền (quầng) chỉ lan vào ~40 px từ mép rồi
        # tắt dần → mép vùng khớp đúng màu ảnh, giữa vùng không có vệt.
        # Nền: trung vị theo chiều dọc (31 hàng) rồi làm mượt — giữ được dải tối dần sát chân tường (đa thức bậc 3 làm mất, thành đường
        # cắt ngang sát bục: người dùng 2026-11-29 "vẫn còn đường viền cắt ngang này").
        for A, Bse in ((L, Lb), (R, Rb)):
            v = A[ys]; pad = np.pad(v, ((15, 15), (0, 0)), mode='edge')
            med = np.stack([np.median(pad[i:i + 31], 0) for i in range(len(v))])
            Bse[ys] = cv2.GaussianBlur(med[:, None, :].astype(np.float32), (0, 0), sigmaX=0.1, sigmaY=2.0)[:, 0, :]
        for A in (EL, ER):
            A[ys] = cv2.GaussianBlur(A[ys][:, None, :], (0, 0), sigmaX=0.1, sigmaY=1.5)[:, 0, :]
    xs = np.arange(W_)[None, :]
    t = np.clip((xs - xa[:, None]) / np.maximum(xb - xa, 1)[:, None], 0, 1)[..., None]
    dl = np.clip(xs - xa[:, None], 0, None)[..., None].astype(np.float32); dr = np.clip(xb[:, None] - xs, 0, None)[..., None].astype(np.float32)
    base = Lb[:, None, :] * (1 - t) + Rb[:, None, :] * t
    # Phần lệch giữa màu sát mép và nền tắt dần ~40 px vào trong (người dùng 2026-11-29 "màu không đều": trước lấy độ lệch từ màu đã bỏ quầng
    # nên mép vùng vẫn có bậc màu).
    return base + (EL - Lb)[:, None, :] * np.exp(-dl / 40) + (ER - Rb)[:, None, :] * np.exp(-dr / 40)


def mirror_fill(f, core, body):
    """Vân nền trong vùng thẻ in (người dùng 2026-11-28: vùng lấp trơn thành khung mờ): mỗi hàng lấy ảnh soi gương qua hai mép vùng
    (vệt sáng ngang trên tường, ghế khán đài, lưới bục) rồi pha trái → phải theo vị trí. Viền cong (rail) không soi được → để lớp trơn."""
    m = core[..., 0] > 0.01
    any_ = m.any(1)
    xa = np.where(any_, m.argmax(1), 0)
    xb = np.where(any_, f.shape[1] - 1 - m[:, ::-1].argmax(1), 0)
    xs = np.arange(f.shape[1])[None, :]
    li = np.clip(2 * xa[:, None] - xs - 1, 0, f.shape[1] - 1)
    ri = np.clip(2 * xb[:, None] - xs + 1, 0, f.shape[1] - 1)
    a = np.clip((xs - xa[:, None]) / np.maximum(xb - xa, 1)[:, None], 0, 1).astype(np.float32)
    a = (a * a * (3 - 2 * a))[..., None]
    ff = f.astype(np.float32)
    L = np.take_along_axis(ff, li[..., None].repeat(3, 2), 1)
    R = np.take_along_axis(ff, ri[..., None].repeat(3, 2), 1)
    full = L * (1 - a) + R * a
    # Hàng có thân thẻ thật (body): chỉ soi gương ở hai dải mép (mép vùng → mép thẻ + 24 px), giữa giữ lớp trơn — pha hai ảnh soi qua cả
    # vùng thì giữa hiện mũi tên chéo / số in ngược (dù thẻ thật che phần lớn). Hàng trên / dưới thẻ (dải khán đài, lưới bục) pha cả hàng.
    bm = body[..., 0] > 0.5
    hb = bm.any(1)
    ca = np.where(hb, bm.argmax(1), 0)[:, None]
    cb = np.where(hb, f.shape[1] - 1 - bm[:, ::-1].argmax(1), 0)[:, None]
    wl = np.clip((ca + 24 - xs) / 24, 0, 1); wr = np.clip((xs - (cb - 24)) / 24, 0, 1)
    wl = (wl * wl * (3 - 2 * wl))[..., None]; wr = (wr * wr * (3 - 2 * wr))[..., None]
    side = L * wl + R * wr + ff * np.clip(1 - wl - wr, 0, 1)
    # Hàng dưới thân thẻ (dải sát bục LED): không soi gương — soi thì mũi tên tường thành chữ X, lưới bục bị pha lệch.
    below = np.zeros_like(hb)
    if hb.any(): below[np.nonzero(hb)[0].max() + 1:] = True
    out = np.where(hb[:, None, None], side, full)
    return np.where(below[:, None, None], ff, out)


def main():
    c = cv2.VideoCapture(SRC)
    raw = []; i = 0
    while True:
        ok, f = c.read()
        if not ok or i >= S1: break
        if i >= S0:
            g = cv2.resize(f[:, CX0:CX0 + CW], (W, H), interpolation=cv2.INTER_CUBIC)
            for (x0, y0, x1, y1) in BOXES:
                m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 255
                g = kq.inpaint(g, m, 5)
            raw.append(g)
        i += 1
    N = len(raw)
    green = [float(((lambda h: (h[..., 0] > 45) & (h[..., 0] < 85) & (h[..., 1] > 120) & (h[..., 2] > 150))(
        cv2.cvtColor(np.ascontiguousarray(f[1000:1065, 1440:1680]), cv2.COLOR_BGR2HSV))).mean()) for f in raw]
    bar_on = next(k for k in range(N) if green[k] > 0.05)
    ref_b = raw[bar_on - 40][BAR_Y:].astype(np.int16)
    BAR_SRC = max(k for k in range(bar_on - 40, bar_on) if np.abs(raw[k][BAR_Y:].astype(np.int16) - ref_b).mean() < 1.0)
    print('bar', bar_on + S0, 'src', BAR_SRC + S0)
    bottom = raw[BAR_SRC].astype(np.float32)
    ab = np.zeros((H, W), np.float32); ab[BAR_Y:, :] = 1; ab = cv2.GaussianBlur(ab, (0, 0), 8)[..., None]
    P = [f if k <= BAR_SRC else np.clip(f.astype(np.float32) * (1 - ab) + bottom * ab, 0, 255).astype(np.uint8) for k, f in enumerate(raw)]
    # Máy quay: lúc khôi phục phóng sát vào thẻ (tới ~1,43 lần), cắt về ngay sau khung loé rồi thẻ trôi lên chỗ cũ, đứng yên từ ~khung 402.
    # Dò bằng khớp mẫu vùng mặt + tên ở khung REF_K (xám, nhiều tỉ lệ): tỉ lệ s và tâm c của vùng mẫu từng khung; làm mượt từng đoạn (tách ở
    # chỗ cắt CUT). Biến đổi khung REF_K → khung k: p ↦ c_k + s·(p − c_REF). Tư thế thẻ thật và nền tĩnh co giãn theo biến đổi này.
    Q = 0.5
    g0 = cv2.cvtColor(P[REF_K - S0], cv2.COLOR_BGR2GRAY)
    tx0, ty0, tx1, ty1 = TPL
    tpl = cv2.resize(g0[ty0:ty1, tx0:tx1], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA)
    cref = ((tx0 + tx1) / 2, (ty0 + ty1) / 2)
    tr = np.zeros((N, 4)); prev = 1.0
    for k in range(N):
        g = cv2.resize(cv2.cvtColor(P[k], cv2.COLOR_BGR2GRAY), None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); best = None
        for sc in np.arange(max(0.9, prev - 0.12), min(1.9, prev + 0.12), 0.01):
            t = cv2.resize(tpl, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
            _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, t, cv2.TM_CCOEFF_NORMED))
            if best is None or mv > best[0]: best = (mv, sc, ml, t.shape)
        mv, sc, (mx, my), (hh, ww) = best
        tr[k] = (sc, (mx + ww / 2) / Q, (my + hh / 2) / Q, mv)
        if mv > 0.5: prev = sc
    bad = tr[:, 3] < 0.85            # khung loé: thẻ thành mảng xanh → nội suy
    cut = CUT - S0
    for lo, hi in ((0, cut), (cut, N)):
        idx = np.arange(lo, hi); ok = ~bad[lo:hi]
        for j in range(3):
            v = np.interp(idx, idx[ok], tr[lo:hi, j][ok])
            pad = np.pad(v, 3, mode='edge'); v = np.array([np.median(pad[i:i + 7]) for i in range(len(v))])
            kk = np.exp(-0.5 * (np.arange(-6, 7) / 2.0) ** 2); kk /= kk.sum()
            tr[lo:hi, j] = np.convolve(np.pad(v, 6, mode='edge'), kk, mode='valid')
    STAT = next(k for k in range(cut, N) if all(abs(tr[j, 0] - 1) < 0.004 and abs(tr[j, 1] - cref[0]) < 1.5 and abs(tr[j, 2] - cref[1]) < 1.5 for j in range(k, min(N, k + 10))))
    tr[STAT:, :3] = (1.0, cref[0], cref[1])
    print('static from', STAT + S0)

    # Bục LED ở gần máy quay hơn tường → phóng ít hơn thẻ (thẻ ×1,43, bục ×1,16) và tụt xuống khác thẻ: biến đổi riêng cho bục, dò bằng
    # khớp mẫu biên độ gradient (đỡ đổi sáng) vùng bục trên nền tĩnh sạch — tâm bục cref_pod, tỉ lệ / tâm từng khung, làm mượt từng đoạn.
    POD = (670, 765, 1210, 860)

    def gmag(g):
        g = cv2.GaussianBlur(g, (0, 0), 1.2).astype(np.float32)
        return cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    Mc_tmp = None
    tp = None
    trp = np.zeros((N, 4)); prev = 1.0
    cref_pod = ((POD[0] + POD[2]) / 2, (POD[1] + POD[3]) / 2)

    def track_pod(Mc_):
        nonlocal prev
        tpl_p = cv2.resize(gmag(cv2.cvtColor(Mc_, cv2.COLOR_BGR2GRAY))[POD[1]:POD[3], POD[0]:POD[2]], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA)
        for k in range(N):
            g = cv2.resize(gmag(cv2.cvtColor(P[k], cv2.COLOR_BGR2GRAY))[600:], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); best = None
            for sc in np.arange(max(0.95, prev - 0.03), min(1.3, prev + 0.03) + 1e-6, 0.005):
                t = cv2.resize(tpl_p, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
                _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, t, cv2.TM_CCOEFF_NORMED))
                if best is None or mv > best[0]: best = (mv, sc, ml, t.shape)
            mv, sc, (mx, my), (hh, ww) = best
            trp[k] = (sc, (mx + ww / 2) / Q, (my + hh / 2) / Q + 600, mv)
            if mv > 0.4: prev = sc
        bad = trp[:, 3] < 0.4
        for lo, hi in ((0, cut), (cut, N)):
            idx = np.arange(lo, hi); ok = ~bad[lo:hi]
            for j in range(3):
                v = np.interp(idx, idx[ok], trp[lo:hi, j][ok])
                pad = np.pad(v, 4, mode='edge'); v = np.array([np.median(pad[i:i + 9]) for i in range(len(v))])
                kk = np.exp(-0.5 * (np.arange(-8, 9) / 3.0) ** 2); kk /= kk.sum()
                trp[lo:hi, j] = np.convolve(np.pad(v, 8, mode='edge'), kk, mode='valid')
        trp[STAT:, :3] = (1.0, cref_pod[0], cref_pod[1])

    def xf_pod(k):
        sc, cx, cy = trp[k, :3]
        return np.float32([[sc, 0, cx - sc * cref_pod[0]], [0, sc, cy - sc * cref_pod[1]]])

    def xf(k):
        sc, cx, cy = tr[k, :3]
        return np.float32([[sc, 0, cx - sc * cref[0]], [0, sc, cy - sc * cref[1]]])

    def pose(k, big=False):
        sc, cx, cy = tr[k, :3]
        X, B, Wd = POSE
        if big: X, B, Wd = X, B + BIG_DB * Wd, Wd * BIG_W     # gồm viền sét của thẻ in CH
        return (cx + sc * (X - cref[0]), cy + sc * (B - cref[1]), sc * Wd)
    M = np.median(np.stack(P[STAT::3]), axis=0).astype(np.uint8)
    pb = pose(STAT, True)
    base = kq.card_geometry(M, pb, H, W)
    geo = kq.make_geo(base['rim'], base['inner'], base['ytop'], base['ybot'], H, W)
    # Bục LED (từ ybot xuống) thành lớp riêng (người dùng 2026-11-28 "sao lại che mất bục led"): bù sáng bục chỉ lấy từ bục hai bên,
    # không lấy quầng xanh của tường / thẻ in loé → lưới bục và mép LED giữ nguyên như nền tĩnh.
    yy = np.arange(H)[:, None]
    pod0 = np.repeat(np.clip((yy - (POD_TOP - 8)) / 12, 0, 1).astype(np.float32), W, 1)   # chuyển mềm 12 hàng (không thành đường ngang)
    geo['layers'] = [geo['layers'][0], geo['layers'][1], geo['layers'][2] * (1 - pod0), pod0]
    Mc = kq.clean_card_static(M, geo)
    # Khung trên của bục LED (dải tối viền sáng phía trên lưới, từ ~y 770) nằm trong vùng thẻ in nới xuống (BIG_DB) nên bị lấp thành tường
    # (người dùng 2026-11-28 "còn bị che kìa"); ở nền tĩnh mũi thẻ in chỉ tới ~y 748 → từ POD_TOP xuống lấy nguyên nền tĩnh M.
    yb = np.clip((np.arange(H, dtype=np.float32) - (POD_TOP - 4)) / 8, 0, 1)[:, None, None]
    Mc = np.clip(Mc.astype(np.float32) * (1 - yb) + M.astype(np.float32) * yb, 0, 255).astype(np.uint8)
    core_static = kq.card_core_soft(pb, H, W)
    cv2.imwrite(r'D:\FCOvv-tmp\khoiphuc-Mc.png', Mc)
    track_pod(Mc)
    print('pod scale max', round(float(trp[:, 0].max()), 3), 'y', round(float(trp[:, 2].min()), 1), round(float(trp[:, 2].max()), 1))

    body_static = kq.card_core_soft(pose(STAT), H, W)
    # Quanh thẻ in có quầng tối ~20 px: nội suy lấy màu sát mép vùng thì cả vùng tối theo → nới vùng thêm 24 px (gồm quầng), lấy màu tường sạch.
    _m = cv2.dilate((core_static[..., 0] > 0.01).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (65, 65)))
    _u = np.clip(cv2.distanceTransform(_m, cv2.DIST_L2, 5) / 14, 0, 1)   # người dùng 2026-11-28 "xóa đường viền này": quầng tối còn đuôi ~30 px
    core_ext = (_u * _u * (3 - 2 * _u)).astype(np.float32)[..., None]
    rail0 = cv2.GaussianBlur(cv2.dilate(geo['layers'][1], np.ones((7, 1), np.uint8)), (0, 0), 3)

    def clean(k):
        f = P[k]
        if k >= STAT:
            img = kq.clean_with_background(f, M, Mc, core_static, geo)
            cm = core_ext * (1 - rail0[..., None]) * (1 - pod0[..., None])
            img = img.astype(np.float32)
            img = img * (1 - cm) + interp_fill(img, core_ext) * cm      # lấy màu từ ảnh đã làm sạch (nền tĩnh đã bỏ quầng thẻ), không phải khung gốc
            # Đoạn đứng yên: dải tường dưới mũi thẻ đã nội suy theo tường hai bên → chỉ bục (pod0) lấy nền tĩnh; lấy cả dải dưới mũi thẻ thì
            # thành mảng tối hình thấu kính sát bục (người dùng 2026-11-29 "vẫn còn đây mà").
            return np.clip(podium_fix(img, f, M, Mc, core_static, pod0), 0, 255).astype(np.uint8)
        return clean_zoom(k)

    def clean_zoom(k):
        f = P[k]
        A = xf(k)
        Mw = cv2.warpAffine(M, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mcw = cv2.warpAffine(Mc, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        core = kq.card_core_soft(pose(k, True), H, W)
        Bd = f.astype(np.float32) - Mw.astype(np.float32)
        wt = 1 - core[..., 0]; Bl = np.zeros_like(Bd)
        for L in geo['layers']:                       # bù sáng riêng từng lớp (khán đài / viền / tường / sàn) như đoạn đứng yên
            Lw = cv2.warpAffine(L.astype(np.float32), A, (W, H), borderMode=cv2.BORDER_REPLICATE)
            Bl += lowpass_ms(Bd, wt * Lw, 50) * Lw[..., None]
        img = np.clip(f.astype(np.float32) * (1 - core) + (Mcw.astype(np.float32) + Bl) * core, 0, 255)
        rail = cv2.warpAffine(rail0, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Ap = xf_pod(k)
        pod = cv2.warpAffine(pod0, Ap, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mw_p = cv2.warpAffine(M, Ap, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mcw_p = cv2.warpAffine(Mc, Ap, (W, H), borderMode=cv2.BORDER_REPLICATE)
        cm = core * (1 - rail[..., None]) * (1 - pod[..., None])
        body = kq.card_core_soft(pose(k), H, W)
        img = img * (1 - cm) + mirror_fill(img, core, body) * cm
        return np.clip(podium_fix(img, f, Mw_p, Mcw_p, core, below_body(pod, body)), 0, 255).astype(np.uint8)
    LOOP_FROM = STAT
    size = (round(W * SCALE), round(H * SCALE))
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, size)
    for k in range(N):
        img = clean(k)
        j = k - (N - LOOP_XFADE)
        if j >= 0:
            a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + clean(LOOP_FROM + j).astype(np.float32) * a, 0, 255).astype(np.uint8)
        if '--preview' in sys.argv and (k + S0) in (252, 280, 300, 320, 340, 350, 356, 364, 380, 410, 500, 600):
            cv2.imwrite(rf'D:\FCOvv-tmp\kp-p{k:03d}.jpg', img)
        out.write(cv2.resize(img, size, interpolation=cv2.INTER_AREA) if SCALE != 1 else img)
    out.release()
    ts = ('// Tư thế thẻ in trong khoiphuc-v13.webm (scripts/clean-khoiphuc-video.py) từng khung 30 hình/giây: [rộng, tâm x, đáy]; máy quay phóng sát lúc khôi phục.\n'
          '// RESTORE_FLASH: giây thẻ loé xanh → đổi sang cấp được khôi phục; RESTORE_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const RESTORE_TRACK_FPS = 30;\n'
          'export const RESTORE_TRACK: readonly (readonly [number, number, number])[] = ' + json.dumps([[round(float(v), 1) for v in (pose(k)[2], pose(k)[0], pose(k)[1])] for k in range(N)]).replace(' ', '') + ';\n'
          f'export const RESTORE_FLASH = {round((FLASH - S0) / 30, 3)};\n'
          f'export const RESTORE_LOOP_FROM = {round(LOOP_FROM / 30, 3)};\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, loop from {LOOP_FROM}')


if __name__ == '__main__':
    sys.exit(main())