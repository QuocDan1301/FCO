"""Video kết quả nâng cấp mức thường từ bản quay mới (người dùng 2026-11-30: "xử lí video Videos\\1129(1).mp4 và thay cho kqlen-v13").

Cùng sân khấu / góc máy / diễn biến với kqlen.mp4 (scripts/clean-kqlen-video.py, bản kqlen-v12): thẻ loé trắng → máy quay lùi ra →
thẻ đứng yên (rộng 287, tâm x 934,5, đáy 732 sau khi cắt giữa 2058 → 1872), cầu thủ 3D đi từ mép phải qua trước thẻ sang trái.
Khác bản cũ: 30 hình/giây sẵn (108 khung), khung 2058×1080 (cắt x 95…1967), ô cảnh báo sức khoẻ góc trên trái (thay bằng phần đối
xứng bên phải TRƯỚC khi lật gương), tiêu đề in hiện gần như suốt video (không có đoạn tắt để lấy nền) → xoá từng nét chữ + huy hiệu
"3" bằng nội suy điều hoà từ nền khán đài mờ quanh nét (khung chữ mờ lúc hiện / tắt dùng khuôn chữ của khung rõ gần nhất), không có
thanh kết quả in. Ra kqlen-v14.webm (VP9 crf 24) + src/upgrade-result-track.ts.
Chạy: python -I scripts/clean-kqlen-video-v14.py "<đường dẫn 1129(1).mp4>" [--preview]
"""
import json, os, re, sys, time
import cv2
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clean_corner_screens as CC

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1]
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-v14.webm')
CROP_X = 95
TRACK = os.path.join(ROOT, 'src', 'upgrade-result-track.ts')
TMP = r'D:\FCOvv-tmp\kq14-work'
ASPECT, MARGIN, MIRROR = 1.55, 14, 0.42
HEAD = 11                  # khung 0–11: máy quay lùi ra (thẻ còn co lại), chưa có cầu thủ
FORCE_RIGHT = 50           # khung 12–50: cầu thủ ở nửa phải
BODY = 40                  # nền trung vị + dò cầu thủ từ khung này
BAR_Y, BAR_SRC = 1080, 107 # không có thanh kết quả in
LOOP_FROM, LOOP_XFADE = 60, 8
LABEL = (0, 0, 76, 70)     # ô cảnh báo sức khoẻ (toạ độ sau khi cắt)
TITLE = (380, 40, 1490, 300)   # rộng đủ cho tiêu đề lúc mới hiện (còn to, x 395–1470)
P_STILL = (934.5, 732.0, 287.0)   # tư thế thẻ lúc đứng yên — trùng kqlen-v12 nên ket-v3 nối tiếp khớp
CARD_PTS = np.array([[-0.02, 0.05], [0.5, -0.01], [1.02, 0.05], [1.02, 0.915], [0.5, 1.005], [-0.02, 0.915]])


def measure(f):
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    m = ((hsv[..., 1] < 40) & (hsv[..., 2] > 150)).astype(np.uint8)
    m[:, :500] = 0; m[:, 1370:] = 0; m[:120, :] = 0; m[960:, :] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    k, _, st, _ = cv2.connectedComponentsWithStats(m)
    j = max(range(1, k), key=lambda j: st[j][4])
    x, y, w, h, _ = st[j]
    return float(x + w / 2), float(y + h), float(w)


def inpaint(f, m, r=6):
    xs, ys, ws, hs = cv2.boundingRect(m)
    if ws == 0: return f
    a, b, c, d = max(0, xs - 40), max(0, ys - 40), min(f.shape[1], xs + ws + 40), min(f.shape[0], ys + hs + 40)
    f[b:d, a:c] = cv2.inpaint(np.ascontiguousarray(f[b:d, a:c]), np.ascontiguousarray(m[b:d, a:c]), r, cv2.INPAINT_TELEA)
    return f


def card_geometry(plate, p, H, W):
    """Hình học cố định của đoạn máy quay đứng yên (sau HEAD) để lấp chỗ thẻ in (người dùng 2026-11-26: "vẫn còn hiện nền này").

    Tường sau thẻ: viền là cung võng xuống giữa (y≈355 ở x 350 → ≈470 sát thẻ), tường tối dần về phía thẻ + quầng cam của thẻ in lan
    ngang tới x≈650 / 1220 (rộng hơn vùng thẻ) → lấp phẳng theo hàng ngang lộ thành tấm nền chữ nhật (viền gãy góc, mép dọc rõ).
    Cách mới: toạ độ theo viền v = y − viền(x) (viền khớp parabol đối xứng quanh tâm thẻ), nên mọi thứ chạy theo cung viền.
    """
    X, B, Wd = p
    pg = cv2.cvtColor(plate, cv2.COLOR_BGR2GRAY).astype(np.float32)
    xs, ys = [], []
    for x in list(range(380, int(X - Wd / 2 - 90), 4)) + list(range(int(X + Wd / 2 + 90), int(2 * X - 380), 4)):
        dx = abs(x - X); gy = 473 - 3.45e-4 * dx * dx
        a0 = int(gy - 40); win = pg[a0:a0 + 81, x]
        if win.max() < 110: continue
        r = np.where(win > 0.75 * win.max())[0]
        if r.max() - r.min() > 24: continue
        xs.append(x); ys.append(a0 + (r.min() + r.max()) / 2)
    xs, ys = np.array(xs, np.float32), np.array(ys, np.float32)
    for _ in range(3):
        P = np.polyfit((xs - X) ** 2, ys, 1)
        res = np.abs(np.polyval(P, (xs - X) ** 2) - ys); ok = res < 6
        xs, ys = xs[ok], ys[ok]
    rim = np.polyval(P, (np.arange(W, dtype=np.float32) - X) ** 2).astype(np.float32)
    inner = card_zone(p, H, W, 129, int(B) + MARGIN + 14)   # mép trên bục LED ≈ 770; dừng sớm hơn thì còn tam giác tối dưới mũi thẻ
    ix = np.where(inner.any(0))[0]
    print('rim fit', P, 'rim at centre', round(float(rim[int(X)]), 1), 'inner x', ix.min(), ix.max(), 'points', len(xs))
    return dict(rim=rim, inner=inner, ytop=230, ybot=int(B) + MARGIN + 14, xi0=int(ix.min()), xi1=int(ix.max()), X=X)


def card_zone(p, H, W, dil, ybot):
    X, B, Wd = p; Hc = ASPECT * Wd
    pts = np.stack([X - Wd / 2 + CARD_PTS[:, 0] * Wd, (B - Hc) + CARD_PTS[:, 1] * Hc], 1).astype(np.int32)
    card = np.zeros((H, W), np.uint8); cv2.fillPoly(card, [pts], 255)
    inner = cv2.dilate(card, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dil, dil)))
    inner[max(0, ybot):] = 0
    core = cv2.dilate(card, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (29, 29))); core[max(0, ybot + 16):] = 0
    return np.maximum(inner, core)


def make_geo(rim, inner, ytop, ybot, H, W, wide_pad=220):
    ix = np.where(inner.any(0))[0]; xi0, xi1 = int(ix.min()), int(ix.max())
    xw0, xw1 = max(60, xi0 - wide_pad), min(W - 60, xi1 + wide_pad)
    wide = np.zeros((H, W), np.float32); wide[max(0, ytop):ybot, xw0:xw1] = 1
    m_wide = cv2.GaussianBlur(wide, (0, 0), sigmaX=40, sigmaY=12)
    m_wide[ybot:] = 0
    # Mép dưới (sát bục LED) giữ cứng: kéo dài vùng xuống 60 px trước khi co + làm mềm rồi cắt ở ybot — co cả mép dưới thì còn mũi thẻ cũ.
    inner_x = inner.copy(); inner_x[ybot:min(H, ybot + 60)] = inner[ybot - 1]
    m_inner = np.maximum(cv2.GaussianBlur(cv2.erode(inner_x, np.ones((9, 9), np.uint8)).astype(np.float32) / 255, (0, 0), 6),
                         (cv2.erode(inner_x, np.ones((25, 25), np.uint8)) > 0).astype(np.float32))
    m_inner[ybot:] = 0
    # Đoạn vệt sáng: vệt sáng ngoài vùng phải MỜ DẦN qua cả dải quầng (≈ 50 px, mép vùng → sát thân thẻ, chỗ thẻ thật che), không dừng
    # gọn thành viền (người dùng 2026-11-27 "vẫn còn viền mờ 2 bên"): trọng số theo khoảng cách tới mép vùng, smoothstep trên 56 px.
    # Khán đài (trên viền): quầng lan rộng hơn → nới vùng thêm 60 px mỗi bên ở các hàng trên viền (không có mũi tên, nới an toàn).
    yy0 = np.arange(H, dtype=np.float32)[:, None]
    seat_ext = (cv2.dilate(inner_x, np.ones((1, 121), np.uint8)) > 0) & (yy0 < rim[None, :] - 12)
    dist = cv2.distanceTransform(((inner_x > 0) | seat_ext).astype(np.uint8), cv2.DIST_L2, 5)
    u_ = np.clip(dist / 56.0, 0, 1)
    m_inner_soft = (u_ * u_ * (3 - 2 * u_)).astype(np.float32)
    m_inner_soft[ybot:] = 0
    ring = (cv2.dilate(inner, np.ones((81, 81), np.uint8)) > 0) & ~(inner > 0)
    ring[ybot:] = False
    yy = np.arange(H, dtype=np.float32)[:, None]
    v = yy - rim[None, :]
    layers = [(v < -9), (np.abs(v) <= 9), (v > 9)]
    return dict(rim=rim, v=v, xi0=xi0, xi1=xi1, xw0=xw0, xw1=xw1, m_wide=m_wide[..., None], m_inner=m_inner[..., None],
                m_inner_soft=m_inner_soft[..., None], ring=ring, layers=[l.astype(np.float32) for l in layers])


def zoom_geo(base, s, dx, dy, extra, H, W, CY=600.0):
    """Hình học khung tĩnh co giãn theo máy quay lùi ra (khung ≤ HEAD): x' = s(x − X) + X + dx, y' = s(y − CY) + CY + dy.
    `extra`: vùng thẻ theo tư thế thẻ thật trong game (RESULT_TRACK) — gộp vào để lòng thẻ luôn được lấp dù hai cách đo lệch nhau."""
    X = base['X']
    M = np.float32([[s, 0, X - s * X + dx], [0, s, CY - s * CY + dy]])
    xs = np.arange(W, dtype=np.float32)
    rim = (s * (np.interp((xs - X - dx) / s + X, xs, base['rim']) - CY) + CY + dy).astype(np.float32)
    ybot = int(round(s * (base['ybot'] - CY) + CY + dy))
    inner = cv2.warpAffine(base['inner'], M, (W, H), flags=cv2.INTER_NEAREST)
    extra = extra.copy(); extra[ybot + 16:] = 0
    inner = np.maximum(inner, extra)
    # Đầu đoạn quầng thẻ in sắc + rộng hơn lúc đứng yên: nới thêm 40 px, không thì mép quầng nằm ngay ngoài vùng lấp → viền bo góc mờ.
    inner = cv2.dilate(inner, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (81, 81))); inner[ybot + 16:] = 0
    return make_geo(rim, inner, int(s * (base['ytop'] - CY) + CY + dy), ybot, H, W, int(220 * s))


def estimate_zoom(frames, k_ref, ks, X, H, W, CY=600.0):
    """Độ phóng + dời của máy quay ở khung ks so với khung tĩnh k_ref: dò s (bước 0,005) × tương quan pha trên ảnh cạnh thu ¼,
    bỏ dải thẻ + tiêu đề. Khung loé trắng (đáp ứng < 0,3) nội suy từ khung bên cạnh."""
    q = 0.25; hh, ww = int(H * q), int(W * q)
    win = cv2.createHanningWindow((ww, hh), cv2.CV_32F)

    def prep(img):
        g = cv2.resize(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32), (ww, hh), interpolation=cv2.INTER_AREA)
        e = cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
        return e

    def masked(e):
        e = e.copy(); e[:, int(560 * q):int(1310 * q)] = 0; e[:int(300 * q)] = 0; return e
    er0 = prep(np.array(frames[k_ref])); cx, cy = X * q, CY * q
    res = {}
    for k in ks:
        ek = masked(prep(np.array(frames[k]))); best = None
        for s in np.arange(1.0, 1.5, 0.005):
            M = np.float32([[s, 0, cx - s * cx], [0, s, cy - s * cy]])
            (dx, dy), r = cv2.phaseCorrelate(masked(cv2.warpAffine(er0, M, (ww, hh))), ek, win)
            if best is None or r > best[0]: best = (r, s, dx / q, dy / q)
        res[k] = best
    good = [k for k in ks if res[k][0] >= 0.3]
    out = {}
    for k in ks:
        if k in good: out[k] = res[k][1:]
        else:
            lo = max([g for g in good if g < k], default=None); hi = min([g for g in good if g > k], default=None)
            if lo is None: out[k] = res[hi][1:]
            elif hi is None: out[k] = res[lo][1:]
            else:
                u = (k - lo) / (hi - lo); out[k] = tuple(a + (b - a) * u for a, b in zip(res[lo][1:], res[hi][1:]))
        print('zoom', k, 'resp %.2f' % res[k][0], 's %.3f dx %.1f dy %.1f' % out[k])
    return out


def _aligned_profile(img, rim, cols, V0, NV):
    """Trung vị theo các cột `cols` của img, căn theo viền: hàng v (từ V0) của cột c là img[rim(c) + v, c]."""
    H = img.shape[0]
    vv = np.arange(V0, V0 + NV)
    rows = np.clip(np.round(rim[cols][None, :] + vv[:, None]).astype(np.int64), 0, H - 1)
    vals = img[rows, cols[None, :]]                         # NV × len(cols) × 3
    return np.median(vals, axis=1).astype(np.float32)


def _flat_seat_profile(img, rim, cols, V0, NV, rimF):
    """Như _aligned_profile với viền phẳng rimF, nhưng CHỈ lấy điểm khán đài (trên viền thật của cột đó 12 px): viền hai bên cao hơn
    giữa tới ~70 px nên hàng khán đài sát viền ở giữa sẽ lấy nhầm màu viền / tường. Hàng không còn khán đài → kéo dài hàng gần nhất phía trên."""
    H = img.shape[0]
    vv = np.arange(V0, V0 + NV)
    rows = np.clip(np.round(rimF[cols][None, :] + vv[:, None]).astype(np.int64), 0, H - 1)
    ok = rows < (rim[cols][None, :] - 12)
    vals = img[rows, cols[None, :]].astype(np.float32)
    vals[~ok] = np.nan
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore')
        P = np.nanmedian(vals, axis=1)
    good = ~np.isnan(P[:, 0])
    if good.any():
        idx = np.where(good, np.arange(NV), 0); idx = np.maximum.accumulate(idx)
        first = int(np.argmax(good)); idx[:first] = first
        P = P[idx]
    return np.nan_to_num(P).astype(np.float32)


def _lowpass(img, wt, sigma):
    a = cv2.GaussianBlur(cv2.resize(img * wt[..., None], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA), (0, 0), sigma / 2)
    b = cv2.GaussianBlur(cv2.resize(wt, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA), (0, 0), sigma / 2)
    return cv2.resize(a / np.maximum(b, 1e-4)[..., None], (img.shape[1], img.shape[0]), interpolation=cv2.INTER_LINEAR)


def clean_card_static(f, geo, ref=None):
    """Lấp chỗ thẻ in + xoá quầng / bóng của nó (đoạn máy quay đứng yên).

    ref: nền đã lấp sạch của một khung yên tĩnh — dùng cho đoạn có vệt sáng chạy (khung ~11–34): dải lấy mẫu hai bên toàn vệt sáng nên
    nội suy ngang thành sọc ngang, mép vùng lộ thành khung mờ (người dùng 2026-11-27). Khi đó lòng vùng = ref + chênh sáng mượt (đo trên
    vành quanh vùng, nội suy vào trong), hoà mép rộng hơn.
    """
    H, W = f.shape[:2]
    rim, v = geo['rim'], geo['v']
    V0, NV = -480, 900
    # Lấy mẫu theo v LẺ (nội suy tuyến tính giữa hai hàng): làm tròn v từng cột → viền răng cưa.
    vf = np.clip(v - V0, 0, NV - 2); vi = vf.astype(np.int64); vr = (vf - vi)[..., None]
    samp = lambda P: P[vi] * (1 - vr) + P[vi + 1] * vr
    # Khán đài (trên viền) là đường NGANG thẳng (dải đèn tím, đèn trần), không võng theo viền: căn theo viền thì chúng bị uốn cong + nhoè
    # thành mảng mờ tối trên đầu thẻ (người dùng 2026-11-27 "khung mờ che cảnh"). → phía trên viền nội suy theo hàng thẳng (viền phẳng
    # rimF), chuyển dần trong 40 px sát viền.
    rimF = np.full(W, float(rim.max()), np.float32)
    vF = np.clip(v + rim[None, :] - rimF[None, :] - V0, 0, NV - 2); viF = vF.astype(np.int64); vrF = (vF - viF)[..., None]
    sampF = lambda P: P[viF] * (1 - vrF) + P[viF + 1] * vrF
    wf = np.clip((-v - 9) / 20.0, 0, 1)[..., None]

    def lerp2(img, cl, cr, t):
        A = samp(_aligned_profile(img, rim, cl, V0, NV)) * (1 - t) + samp(_aligned_profile(img, rim, cr, V0, NV)) * t
        F = sampF(_flat_seat_profile(img, rim, cl, V0, NV, rimF)) * (1 - t) + sampF(_flat_seat_profile(img, rim, cr, V0, NV, rimF)) * t
        return A * (1 - wf) + F * wf
    xsw = np.arange(W, dtype=np.float32)[None, :, None]
    g = f.astype(np.float32)
    if ref is None:
        # 1) Lòng thẻ + quầng sát: nội suy ngang giữa hai dải ngay ngoài vùng, CĂN THEO VIỀN (viền + tường chạy theo cung).
        BAND, GAP = 60, 8
        xi0, xi1 = geo['xi0'], geo['xi1']
        t = np.clip((xsw - xi0) / (xi1 - xi0), 0, 1)
        fill = lerp2(g, np.arange(xi0 - GAP - BAND, xi0 - GAP), np.arange(xi1 + GAP, xi1 + GAP + BAND), t)
        g = g * (1 - geo['m_inner']) + fill * geo['m_inner']
    else:
        rf = ref.astype(np.float32)
        gray0 = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
        # Chênh sáng (khung − nền) làm mượt σ 30 ngoài vùng (bỏ nét mảnh), rồi nội suy NGANG căn theo viền từ hai dải sát vùng — nội suy
        # bằng làm mờ chuẩn hoá thì giữa vùng (xa vành > 200 px) trọng số ≈ 0 → chênh tụt về 0, thành ống mờ hình thẻ.
        # Tính CẢ vệt sáng vào mức sáng (bỏ nét mảnh thì vùng trong tối hơn bên ngoài ~15 % — mắt thấy bên ngoài sáng nhờ vệt sáng).
        okr = (geo['m_inner'][..., 0] < 0.01).astype(np.float32)
        Dl = np.zeros_like(g)
        for L in geo['layers']:
            Dl += _lowpass(g - rf, okr * L, 30) * L[..., None]
        xi0, xi1 = geo['xi0'], geo['xi1']
        t = np.clip((xsw - xi0) / (xi1 - xi0), 0, 1)
        corr = lerp2(Dl, np.arange(xi0 - 50, xi0 - 10), np.arange(xi1 + 10, xi1 + 50), t)
        g = g * (1 - geo['m_inner_soft']) + (rf + corr) * geo['m_inner_soft']
    # 2) Bóng tối / quầng cam trên vùng rộng: thay phần tần số thấp bằng nội suy (căn theo viền) từ dải ngoài vùng rộng, giữ chi tiết
    #    (nét mũi tên, hoạ tiết tam giác). Lọc thấp riêng từng lớp khán đài / viền / tường, bỏ qua nét mảnh (khác trung vị 21 px > 12).
    gray = cv2.cvtColor(np.clip(g, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)
    line = np.abs(gray.astype(np.int16) - cv2.medianBlur(gray, 21).astype(np.int16)) > 12
    # Đoạn vệt sáng (ref): không bỏ nét mảnh khi đo mức sáng, cùng lý do như trên (người dùng 2026-11-27 "vẫn còn viền mờ").
    src = np.ones_like(gray, np.float32) if ref is not None else (~line).astype(np.float32)
    low = np.zeros_like(g)
    for L in geo['layers']:
        low += _lowpass(g, src * L, 14) * L[..., None]
    xw0, xw1 = geo['xw0'], geo['xw1']
    tw = np.clip((xsw - xw0) / (xw1 - xw0), 0, 1)
    far = lerp2(low, np.arange(xw0 - 50, xw0), np.arange(xw1, xw1 + 50), tw)
    g = g + (far - low) * geo['m_wide']
    return np.clip(g, 0, 255).astype(np.uint8)


def card_core_soft(p, H, W, margin=14, feather=10):
    """Thân thẻ in + margin px (chỗ thẻ thật trong game che), mép mềm `feather` px."""
    X, B, Wd = p; Hc = ASPECT * Wd
    pts = np.stack([X - Wd / 2 + CARD_PTS[:, 0] * Wd, (B - Hc) + CARD_PTS[:, 1] * Hc], 1).astype(np.int32)
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [pts], 255)
    m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * margin + 1, 2 * margin + 1)))
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    u = np.clip(d / feather, 0, 1)
    return (u * u * (3 - 2 * u)).astype(np.float32)[..., None]


def clean_with_background(f, M, M_clean, core, geo=None):
    """Đoạn máy quay đứng yên có tia chiếu / chớp sáng chạy qua (người dùng 2026-11-27: "các tia chiếu bị nền mờ che mất"):
    bước san sáng vùng rộng coi tia chiếu (dải sáng rộng) là quầng nên xoá trơn. Tách khung = nền tĩnh M (trung vị theo thời gian: tường,
    quầng thẻ đứng yên) + phần chuyển động (tia chiếu, chớp sáng). Xoá thẻ / quầng trên M một lần (M_clean), rồi cộng lại phần chuyển động
    ở mọi chỗ trừ thân thẻ (core — thẻ thật che)."""
    B = f.astype(np.float32) - M.astype(np.float32)
    if geo is not None:
        # Trong thân thẻ: phần chuyển động làm mượt từ xung quanh (riêng từng lớp khán đài / viền / tường), để lúc tường chớp sáng chỗ
        # thân thẻ không tối hơn thành hình thẻ ở mép thẻ thật.
        wt = (1 - core[..., 0])
        Bl = np.zeros_like(B)
        for L in geo['layers']:
            Bl += _lowpass(B, wt * L, 50) * L[..., None]
        B = B * (1 - core) + Bl * core
    else:
        B = B * (1 - core)
    return np.clip(M_clean.astype(np.float32) + B, 0, 255).astype(np.uint8)


def main():
    os.makedirs(TMP, exist_ok=True)
    c = cv2.VideoCapture(SRC)
    n60 = int(c.get(cv2.CAP_PROP_FRAME_COUNT)); N = n60
    H, W = 1080, 1872; Hh, Wh = H // 2, W // 2; w = int(W * MIRROR)
    frames = np.memmap(os.path.join(TMP, 'frames.dat'), np.uint8, 'w+', shape=(N, H, W, 3))
    half = np.zeros((N, Hh, Wh, 3), np.uint8)
    k = 0
    for i in range(n60):
        ok, f = c.read()
        if not ok: break
        f = np.ascontiguousarray(f[:, CROP_X:CROP_X + W])
        # Ô cảnh báo góc trên trái: thay bằng đúng chỗ đó ở ảnh lật (cảnh đối xứng quanh thẻ), hoà mép — làm TRƯỚC khi lật gương.
        x0, y0, x1, y1 = LABEL
        fl = cv2.flip(f, 1).astype(np.float32); lm = np.zeros((H, W), np.float32); lm[y0:y1, x0:x1] = 1
        lm = np.maximum(cv2.GaussianBlur(lm, (0, 0), 4), lm)[..., None]
        f = np.clip(f.astype(np.float32) * (1 - lm) + fl * lm, 0, 255).astype(np.uint8)
        frames[k] = f; half[k] = cv2.resize(f, (Wh, Hh), interpolation=cv2.INTER_AREA); k += 1
    N = k
    plate = np.median(half[BODY:N:2], axis=0).astype(np.uint8)
    pl = cv2.cvtColor(plate, cv2.COLOR_BGR2GRAY).astype(np.int16)
    # --- mặt nạ cầu thủ (nửa độ phân giải) + tâm x, từ khung BODY ---
    pm = np.zeros((N, Hh, Wh), np.uint8); cx = np.full(N, np.nan)
    for k in range(BODY, N):
        g = cv2.cvtColor(half[k], cv2.COLOR_BGR2GRAY).astype(np.int16)
        coldiff = np.abs(half[k].astype(np.int16) - plate.astype(np.int16)).max(2)
        dark = (((pl - g) > 16) & (coldiff > 30)).astype(np.uint8)
        if k > BAR_SRC: dark[BAR_Y // 2 - 8:, :] = 0
        dark = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
        cnt, lab, st, _ = cv2.connectedComponentsWithStats(dark)
        if cnt < 2: continue
        big = 1 + int(np.argmax(st[1:, 4]))
        if st[big, 4] <= 1500: continue
        x, y, bw, bh, _ = st[big]
        col = (coldiff > 32).astype(np.uint8)
        col = cv2.morphologyEx(col, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        win = np.zeros_like(col)
        x0, x1 = max(0, int(x - 0.35 * bw)), min(Wh, int(x + bw + 0.35 * bw))
        y0, y1 = max(0, int(y - 0.25 * bh)), min(Hh, int(y + 1.9 * bh))
        if k > BAR_SRC: y1 = min(y1, BAR_Y // 2 - 8)
        win[y0:y1, x0:x1] = 1
        keep = ((lab == big) | (col & win).astype(bool)).astype(np.uint8)
        keep = cv2.morphologyEx(keep, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        hull = cv2.convexHull(cv2.findNonZero(keep))
        hm = np.zeros_like(dark); cv2.fillConvexPoly(hm, hull, 1)
        # Bóng đổ trên sàn dưới chân (người dùng 2026-11-26: "bóng cầu thủ vẫn còn hiện"): thêm dải dưới đáy mặt nạ.
        ys_, xs_ = np.nonzero(hm)
        if len(ys_):
            fb, fx0, fx1 = int(ys_.max()), int(xs_.min()), int(xs_.max()); fw = fx1 - fx0
            sy1 = min(Hh, fb + int(0.25 * bh) + 6)
            if k > BAR_SRC: sy1 = min(sy1, BAR_Y // 2 - 8)
            hm[max(0, fb - int(0.08 * bh)):sy1, max(0, int(fx0 - 0.3 * fw)):min(Wh, int(fx1 + 0.3 * fw))] = 1
        pm[k] = cv2.dilate(hm, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
        cx[k] = x + bw / 2
    # --- bên lật mỗi khung: 1 = lật trái→phải (cầu thủ bên phải), -1 = lật phải→trái; hoà ±3 khung khi đổi bên ---
    # Cầu thủ đi một chiều phải → trái: đổi bên lật ĐÚNG MỘT LẦN ở khung tâm cầu thủ qua giữa (3 khung liền nằm bên trái),
    # hoà ±3 khung quanh đó (lúc ấy cầu thủ ở dải giữa nên cả hai cách lật đều sạch). Từ khung 11 lật ngay, không hoà (bàn tay ló ở khung 11).
    switch = N
    for k in range(FORCE_RIGHT + 1, N - 2):
        if all(not np.isnan(cx[j]) and cx[j] < Wh / 2 for j in (k, k + 1, k + 2)):
            switch = k; break
    print('switch side at frame', switch)
    wr_s = np.zeros(N); wl_s = np.zeros(N)
    for k in range(HEAD + 1, N):
        u = np.clip((k - (switch - 3)) / 6.0, 0, 1)
        wr_s[k] = 1 - u; wl_s[k] = u
    wr = (wr_s > 0.5).astype(float); wl = (wl_s > 0.5).astype(float)
    # --- giai đoạn 1: lật gương + lấp phần còn lại ở giữa ---
    S = np.memmap(os.path.join(TMP, 'stage.dat'), np.uint8, 'w+', shape=(N, H, W, 3))
    SEAM = 60
    xs_ = np.arange(W, dtype=np.float32)
    ss = lambda u: (lambda c: c * c * (3 - 2 * c))(np.clip(u, 0, 1))
    # Bề rộng lật gương động (người dùng 2026-11-27: vạch đèn sàn đổi màu đúng chỗ nối — đèn hai bên sáng lệch nhịp): khi cầu thủ ra
    # hẳn một bên thì lật CẢ NỬA ảnh (không còn chỗ nối), chỉ thu về 42 % lúc cầu thủ đi qua giữa. Bề rộng cho phép mỗi khung: vùng
    # nguồn lật (kể cả dải hoà SEAM) không được chạm cầu thủ; làm mượt kiểu min-plus (đổi ≤ 15 px/khung, luôn ≤ mức cho phép).
    tgt = np.full(N, float(w))
    for k in range(BODY, N):
        ys_, xs_h = np.nonzero(pm[k])
        if not len(xs_h): tgt[k] = W / 2; continue
        x0h, x1h = xs_h.min() * 2, xs_h.max() * 2 + 1
        allow = (W - 11 - SEAM - x1h) if wl_s[k] > 0.5 else (x0h - SEAM - 10)
        tgt[k] = np.clip(allow, w, W / 2)
    wk = np.array([min(tgt[j] + 15 * abs(k - j) for j in range(N)) for k in range(N)])
    print('mirror width', [int(v) for v in wk[::6]])
    full_pm = lambda s: cv2.resize(pm[s], (W, H), interpolation=cv2.INTER_NEAREST).astype(bool)
    for k in range(N):
        f = frames[k].astype(np.float32)
        if k > HEAD:
            o = f.copy()
            # Chỗ nối lật gương (x = w và W − w) hoà dần SEAM px vào dải giữa (người dùng 2026-11-27 "đoạn kết phần này không đều": cắt
            # cứng thì viền bục hai bên — ánh sáng hai bên khác nhau — gãy bậc ở chỗ nối).
            mir = cv2.flip(o, 1)
            aL = 1 - ss((xs_ - wk[k]) / SEAM); aR = 1 - ss(((W - wk[k]) - 1 - xs_) / SEAM)
            a = (wl_s[k] * aL + wr_s[k] * aR)[None, :, None]
            f = o * (1 - a) + mir * a
            if pm[k].any():
                need = full_pm(k)
                if wl_s[k] > 0.5: need[:, :int(wk[k])] = False
                if wr_s[k] > 0.5: need[:, W - int(wk[k]):] = False
                if need.any():
                    grow = cv2.dilate(need.astype(np.uint8), np.ones((13, 13), np.uint8)).astype(bool)
                    # Người dùng 2026-11-27: lấp từ khung khác thời điểm làm mảng chữ nhật lệch sáng ở viền bục + vỡ hoạ tiết LED đang chạy
                    # (khung ~52–76). Bục, LED, tường đối xứng quanh tâm (cả hoạ tiết chạy) → chỗ bị che mà điểm đối xứng còn trống lấy ẢNH
                    # LẬT CỦA CHÍNH KHUNG NÀY (cùng pha đèn), chỉnh sáng từng kênh theo vành quanh; chỉ phần cả hai phía đều bị che (cầu thủ
                    # đứng giữa) mới lấy từ khung khác — ưu tiên khung có ánh đèn giống nhất ở vành quanh.
                    gm = grow & ~cv2.flip(grow.astype(np.uint8), 1).astype(bool)
                    gt = grow & ~gm
                    fill = f.copy()
                    fm = cv2.flip(f, 1)
                    ring_m = cv2.dilate(gm.astype(np.uint8), np.ones((49, 49), np.uint8)).astype(bool) & ~grow & ~cv2.flip(grow.astype(np.uint8), 1).astype(bool)
                    def match(src_img, region, ring_r):
                        # Trường hiệu chỉnh mượt: chênh (khung này − nguồn) đo trên vành quanh vùng, nội suy vào trong (tích chập chuẩn
                        # hoá σ 24 px, ½ độ phân giải) — khói sàn / đèn khác nhau từng chỗ nên một hệ số chung vẫn lộ mảng.
                        if ring_r.sum() < 200: return src_img[region]
                        d = (f - src_img) * ring_r[..., None]
                        a_ = cv2.GaussianBlur(cv2.resize(d, (Wh, Hh), interpolation=cv2.INTER_AREA), (0, 0), 12)
                        b_ = cv2.GaussianBlur(cv2.resize(ring_r.astype(np.float32), (Wh, Hh), interpolation=cv2.INTER_AREA), (0, 0), 12)
                        corr = cv2.resize(a_ / np.maximum(b_, 1e-3)[..., None], (W, H), interpolation=cv2.INTER_LINEAR)
                        return src_img[region] + corr[region]
                    if gm.any():
                        fill[gm] = match(fm, gm, ring_m)
                    if gt.any():
                        ring_ = cv2.dilate(gt.astype(np.uint8), np.ones((49, 49), np.uint8)).astype(bool) & ~grow
                        left = gt.copy()
                        # Nguồn chỉ lấy khung ≤ BAR_SRC: từ khung 104 thanh kết quả in sẵn trồi lên che đáy bục (mảng tối ở khung 56–60).
                        cands = [s for s in range(BODY, BAR_SRC + 1) if s != k and not (full_pm(s) & (gt | ring_)).any()]
                        if cands and ring_.sum() > 200:
                            cur = f[ring_]
                            s_best = min(cands, key=lambda s: float(np.abs(frames[s][ring_].astype(np.float32) - cur).mean()))
                            fill[gt] = match(frames[s_best].astype(np.float32), gt, ring_); left[:] = False
                        for s in sorted(range(BODY, N), key=lambda s: (s > BAR_SRC, abs(s - k))):
                            if not left.any(): break
                            if s == k: continue
                            okp = left & ~full_pm(s)
                            if okp.any():
                                fill[okp] = frames[s][okp]; left &= ~okp
                    a = cv2.GaussianBlur(grow.astype(np.float32), (0, 0), 4)[..., None]
                    a = np.maximum(a, need[..., None].astype(np.float32))
                    f = f * (1 - a) + fill * a
        S[k] = np.clip(f, 0, 255).astype(np.uint8)
    S.flush()
    # --- giai đoạn 2: tiêu đề, thanh kết quả, thẻ in, nhãn ---
    lastp = json.loads(re.search(r'CARD_TRACK[^=]*=\s*(\[.*\]);', open(os.path.join(ROOT, 'src', 'upgrade-track.ts'), encoding='utf-8').read()).group(1))[-1]
    p0 = (lastp[1], lastp[2], lastp[0]); p1 = P_STILL
    def pose(k):
        if k > HEAD: return p1
        u = k / (HEAD + 1); e = 1 - (1 - u) ** 3
        return tuple(a + (b - a) * e for a, b in zip(p0, p1))
    def card_mask(p):
        X, B, Wd = p; Hc = ASPECT * Wd
        pts = np.stack([X - Wd / 2 + CARD_PTS[:, 0] * Wd, (B - Hc) + CARD_PTS[:, 1] * Hc], 1).astype(np.int32)
        m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [pts], 255)
        return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * MARGIN + 1, 2 * MARGIN + 1)))
    ab = np.zeros((H, W), np.float32)[..., None]
    bottom = S[BAR_SRC].astype(np.float32)
    ZX0, ZY0, ZX1, ZY1 = TITLE

    def title_mask(f, T=40):
        z = np.ascontiguousarray(f[ZY0:ZY1, ZX0:ZX1])
        g = cv2.cvtColor(z, cv2.COLOR_BGR2GRAY)
        t = (g.astype(np.int16) - cv2.medianBlur(g, 45).astype(np.int16)) > T
        hsv = cv2.cvtColor(z, cv2.COLOR_BGR2HSV)
        badge = (hsv[..., 1] > 80) & (hsv[..., 2] > 110) & (hsv[..., 0] >= 3) & (hsv[..., 0] <= 22)
        m = (t | badge).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
        return cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))

    # Khung chữ mờ (tiêu đề đang hiện 1–5 / đang tắt 105–N): dò nét không chắc → thay cả ô tiêu đề bằng ô đã xoá chữ của khung rõ gần
    # nhất (6 / 104). Đầu video máy quay còn lùi ra: co giãn ô theo độ phóng đo được (estimate_zoom). Chỉnh sáng / màu theo vành ngoài ô
    # (khung loé trắng sáng hơn), hoà mép rộng.
    zT = estimate_zoom(frames, HEAD + 4, range(0, 7), P_STILL[0], H, W)
    box = np.zeros((H, W), np.float32); box[ZY0 + 10:ZY1 - 10, ZX0 + 10:ZX1 - 10] = 1
    soft_box = cv2.GaussianBlur(box, (0, 0), 10)[..., None]
    ring_box = (cv2.dilate(box, np.ones((41, 41), np.uint8)) > 0) & (box == 0)

    def warp_from(img, k_src, k):
        if k_src != 6: return img.astype(np.float32)
        (sa, dxa, dya), (sb, dxb, dyb) = zT[k_src], zT[k]; r = sb / sa; X, CY = P_STILL[0], 600.0
        Mx = np.float32([[r, 0, X + dxb - r * (X + dxa)], [0, r, CY + dyb - r * (CY + dya)]])
        return cv2.warpAffine(img, Mx, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)

    def strip_title(f, k):
        if k < 1: return f
        m = title_mask(f)
        if not m.any(): return f
        z = f[ZY0:ZY1, ZX0:ZX1].astype(np.float32)
        hole = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) > 0
        p = CC.from_lab(CC.harmonic_fill(CC.to_lab(z), hole))
        soft = np.maximum(cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 2.5), hole)[..., None]
        o = f.copy(); o[ZY0:ZY1, ZX0:ZX1] = np.clip(z * (1 - soft) + p * soft, 0, 255).astype(np.uint8)
        return o

    # Nền thẻ in (người dùng 2026-11-26 "xóa nền thẻ còn xót"): thẻ in tự phát quầng cam rộng hơn thân thẻ; inpaint đúng thân thẻ để lại
    # quầng hình chữ nhật + lòng thẻ loang hình chữ X. Nay lấp cả vùng thẻ nới rộng (trái/phải/trên HALO px, dưới chỉ MARGIN để không
    # đụng bục LED) bằng nội suy NGANG tuyến tính từng hàng giữa dải BAND px ngay ngoài hai biên (cảnh đối xứng quanh thẻ nên hai bên
    # gần như bằng nhau → tường, viền liền qua sau thẻ), hoà mép mờ.
    HALO, BAND, GAP = 64, 60, 8   # dải rộng + trung vị: nét mũi tên (đang sáng) cắt chéo chỉ vài px mỗi hàng, không kéo thành vệt ngang

    def zone_mask(p):
        X, B, Wd = p; Hc = ASPECT * Wd
        pts = np.stack([X - Wd / 2 + CARD_PTS[:, 0] * Wd, (B - Hc) + CARD_PTS[:, 1] * Hc], 1).astype(np.int32)
        m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [pts], 255)
        big = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * HALO + 1, 2 * HALO + 1)))
        big[int(B) + MARGIN:, :] = 0
        return np.maximum(big, cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * MARGIN + 1, 2 * MARGIN + 1))))

    def fill_rows(f, m):
        zr = m > 0
        rows = np.where(zr.any(1))[0]
        if not len(rows): return f
        xl = zr[rows].argmax(1); xr = W - 1 - zr[rows, ::-1].argmax(1)
        ff = f.astype(np.float32)
        vl = np.stack([np.median(ff[y, max(0, a - GAP - BAND):max(1, a - GAP)], axis=0) for y, a in zip(rows, xl)])
        vr = np.stack([np.median(ff[y, min(W - 1, b + GAP):min(W, b + GAP + BAND)], axis=0) for y, b in zip(rows, xr)])
        vl = cv2.GaussianBlur(vl.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=3).reshape(-1, 3)
        vr = cv2.GaussianBlur(vr.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=3).reshape(-1, 3)
        fill = ff.copy()
        xs = np.arange(W, dtype=np.float32)[None, :]
        t = np.clip((xs - xl[:, None]) / np.maximum(xr - xl, 1)[:, None], 0, 1)[..., None]
        fill[rows] = vl[:, None, :] * (1 - t) + vr[:, None, :] * t
        a = np.maximum(cv2.GaussianBlur(cv2.erode(m, np.ones((7, 7), np.uint8)).astype(np.float32) / 255, (0, 0), 4), (cv2.erode(m, np.ones((15, 15), np.uint8)) > 0).astype(np.float32))[..., None]
        return np.clip(ff * (1 - a) + fill * a, 0, 255).astype(np.uint8)

    base = card_geometry(np.median(np.stack([S[s] for s in range(LOOP_FROM, N, 3)]), axis=0).astype(np.uint8), p1, H, W)
    geo = make_geo(base['rim'], base['inner'], base['ytop'], base['ybot'], H, W)
    # Khung đầu (máy quay lùi ra): cùng cách lấp, hình học co giãn theo độ phóng đo được (người dùng 2026-11-26: "vẫn còn" tấm nền
    # bo góc ở 0–0,35 s — trước đó các khung này chỉ lấp phẳng theo hàng ngang).
    zoom = estimate_zoom(frames, HEAD + 4, range(0, HEAD + 1), base['X'], H, W)
    geo_k = {k: zoom_geo(base, *zoom[k], card_zone(pose(k), H, W, 129, H), H, W) for k in range(0, HEAD + 1)}

    CLEAN = {6: strip_title(S[6].copy(), 6), 104: strip_title(S[104].copy(), 104)}

    # Cầu thủ đi ngang giữa (khung ~50–75): đầu / vai lên tới dải khán đài trên viền tường, lật gương không xoá hết (còn mảng tối, vệt
    # cong). Trong dải khán đài (trên viền − 8 px, giữa x 520–1350) chỗ thuộc mặt nạ cầu thủ → nội suy điều hoà từ nền khán đài mờ quanh.
    rimS = base['rim']; PX0, PX1 = 520, 1350
    yy_ = np.arange(H)[:, None]; stand = (yy_ < rimS[None, :] - 8); stand[:30] = False; stand[:, :PX0] = False; stand[:, PX1:] = False

    # Nền khán đài sạch: trung vị theo thời gian (khung BODY…N) của dải khán đài giữa — vệt đầu / tóc sót và cầu thủ chỉ ở mỗi chỗ vài khung.
    ys_b = np.nonzero(stand.any(1))[0]; BY0, BY1 = int(ys_b.min()), int(ys_b.max()) + 1
    _plate = {}   # tính lần đầu dùng (pre0 định nghĩa phía dưới); dựng từ khung đã xoá tiêu đề
    stand_b = stand[BY0:BY1, PX0:PX1]

    def strip_player(f, k):
        # Mỗi khung: tấm nền + chênh sáng mượt của khung (đo trên điểm không lệch), thay các điểm lệch hẳn (> 24) trong dải khán đài.
        if k < BODY - 4: return f
        if 'p' not in _plate: _plate['p'] = np.median(np.stack([pre0(j)[BY0:BY1, PX0:PX1] for j in range(BODY, N)]), axis=0).astype(np.float32)
        PLATE = _plate['p']
        cur = f[BY0:BY1, PX0:PX1].astype(np.float32)
        d = cur - PLATE; bad = (np.abs(d).max(2) > 24) & stand_b
        ok = (~bad & stand_b).astype(np.float32)
        corr = _lowpass(d * ok[..., None], ok, 40) if ok.sum() > 1000 else np.zeros_like(d)
        ref = PLATE + corr
        bad = (np.abs(cur - ref).max(2) > 24) & stand_b
        m = cv2.morphologyEx(bad.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
        if m.sum() < 12: return f
        m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) & stand_b.astype(np.uint8)
        a_ = np.maximum(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.5), m)[..., None] * stand_b[..., None]
        o = f.copy(); o[BY0:BY1, PX0:PX1] = np.clip(cur * (1 - a_) + ref * a_, 0, 255).astype(np.uint8)
        return o

    def pre(k):
        return strip_player(pre0(k), k)

    def pre0(k):
        if 1 <= k <= 5 or k >= 105:
            src = 6 if k <= 5 else 104
            f = S[k].astype(np.float32); c = warp_from(CLEAN[src], src, k); o = warp_from(S[src], src, k)
            # chênh màu từng kênh: khung k − khung nguồn (chưa xoá chữ) trên vành ngoài ô tiêu đề
            gain = (f[ring_box].mean(0) + 1) / (o[ring_box].mean(0) + 1)
            patch = c * np.clip(gain, 0.5, 3.0)
            return np.clip(f * (1 - soft_box) + patch * soft_box, 0, 255).astype(np.uint8)
        return strip_title(S[k].copy(), k)

    # Đoạn vệt sáng chạy (khung HEAD+1 … STREAK_END): nền = khung yên tĩnh K_REF đã lấp; hoà dần về cách thường ở STREAK_FADE … STREAK_END.
    K_REF, STREAK_FADE, STREAK_END = 34, 30, 36
    REF = clean_card_static(pre(K_REF), geo)

    # Từ khung BG_FROM (tường đã sáng ổn định, có tia chiếu quét qua): nền tĩnh + phần chuyển động (clean_with_background) để giữ tia
    # chiếu quanh thẻ (người dùng 2026-11-27); hoà từ cách thường ở BG_FROM − 4 … BG_FROM + 4.
    BG_FROM = 48
    M_kq = np.median(np.stack([pre(s) for s in range(BG_FROM, N, 3)]), axis=0).astype(np.uint8)
    Mc_kq = clean_card_static(M_kq, geo)
    core_kq = card_core_soft(p1, H, W)

    def final(k):
        f = pre(k)
        if k <= HEAD:
            return clean_card_static(f, geo_k[k])
        if k >= BG_FROM - 4:
            bgm = clean_with_background(f, M_kq, Mc_kq, core_kq, geo).astype(np.float32)
            u = np.clip((k - (BG_FROM - 4)) / 8.0, 0, 1)
            if u < 1:
                bgm = bgm * u + clean_card_static(f, geo).astype(np.float32) * (1 - u)
            return np.clip(bgm, 0, 255).astype(np.uint8)
        if k >= STREAK_END:
            return clean_card_static(f, geo)
        a_ = clean_card_static(f, geo, ref=REF).astype(np.float32)
        u = np.clip((k - STREAK_FADE) / (STREAK_END - STREAK_FADE), 0, 1)
        if u > 0:
            a_ = a_ * (1 - u) + clean_card_static(f, geo).astype(np.float32) * u
        return np.clip(a_, 0, 255).astype(np.uint8)

    outs = []
    keys = []
    for k in range(N):
        img = final(k)
        j = k - (N - LOOP_XFADE)
        if j >= 0:   # cuối video hoà về khung LOOP_FROM.. để lặp liền
            a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + final(LOOP_FROM + j).astype(np.float32) * a, 0, 255).astype(np.uint8)
        if '--preview' in sys.argv and k in (3, 8, 14, 24, 40, 50, 56, 62, 66, 70, 76, 86, 100, 106):
            cv2.imwrite(os.path.join(TMP, f'p-{k}.png'), img)
        outs.append(img)
        p = pose(k); keys.append([round(p[2], 1), round(p[0], 1), round(p[1], 1)])
    CC.encode(outs, 30, OUT, OUT)
    ts = ('// Tư thế thẻ in trong kqlen-v14.webm (khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-kqlen-video-v14.py).\n'
          '// Đoạn đầu máy quay lùi ra từ thẻ loé trắng, sau đó thẻ đứng yên. RESULT_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const RESULT_TRACK_FPS = 30;\n'
          f'export const RESULT_LOOP_FROM = {round(LOOP_FROM / 30, 3)};\n'
          'export const RESULT_TRACK: readonly (readonly [number, number, number])[] = ' + json.dumps(keys).replace(' ', '') + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    del frames, S
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, sides R:{int(wr.sum())} L:{int(wl.sum())}')


if __name__ == '__main__':
    sys.exit(main())