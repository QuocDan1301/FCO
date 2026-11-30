"""Làm sạch video kết quả LÊN CẤP mức BẠC (+5 … +7) — người dùng 2026-11-27: kqlen-bac.mp4.

Gốc 2058×1080, 120 hình/giây, 5 s; cắt giữa x 93–1965 → 1872×1080, lấy 30 hình/giây. Cùng góc máy + tư thế thẻ cuối với bản đồng (kqlen.mp4) nên
dùng lại khung xử lý của scripts/clean-kqlen-video.py (bản này là bản sao có sửa):
  • cầu thủ 3D đi TRÁI → PHẢI (bản đồng ngược lại): đầu lật 42 % bên phải sang trái, đổi bên đúng một lần khi cầu thủ qua giữa;
  • nền trung vị để dò cầu thủ ghép từ nửa không có cầu thủ (nửa trái lúc cầu thủ đã sang phải, nửa phải lúc cầu thủ còn bên trái);
  • có lồng thép sau thẻ: không lấp vùng rộng quanh thẻ như bản đồng (sẽ xoá mất lồng) — lòng thẻ lấp bằng nội suy ngang từ dải trong lồng
    hai bên thẻ + phủ lại song chắn dọc lấy ở dải trên thẻ, trên nền tĩnh; phần chuyển động (tia đèn, pháo hoa) cộng lại ngoài thân thẻ.
Ra kqlen-bac-v2.webm + src/upgrade-result-track-bac.ts. Chạy: python -I scripts/clean-kqlen-video-bac.py
"""
import json, os, re, sys, time
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-bac.mp4')
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-bac-v2.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-result-track-bac.ts')
TMP = r'D:\FCOvv-tmp\kqb-work'
ASPECT, MARGIN, MIRROR = 1.55, 14, 0.42
HEAD = 14                  # khung 0–10: máy quay lùi ra, chưa có cầu thủ (bàn tay ló mép phải từ khung 11)
FORCE_RIGHT = 30           # khung 11–49: cầu thủ bước vào ở nửa phải (đèn tường còn đang bật, không dò mặt nạ được)
BODY = 15                  # nền trung vị + dò cầu thủ từ khung này
HEADER, HEADER_GONE = (560, 80, 1320, 250), 108
BAR_Y, BAR_SRC = 900, 96
LOOP_FROM, LOOP_XFADE = 112, 8
# Khung 49 (ngay trước khung đổi bên): cầu thủ đứng sau thẻ, lật gương để lộ hai bàn tay ở hai mép lồng (người dùng 2026-11-27 "vẫn còn dính tay").
# Vùng lồng của khung đó lấy trung bình hai khung kề (máy quay đứng yên): {khung: (trước, sau)}, vùng x0, y0, x1, y1.
PATCH_FRAMES = {49: (48, 50)}
PATCH_BOX = (640, 420, 1230, 800)
MIRROR_FROM = 10                 # bạc: bàn tay cầu thủ ló mép trái từ khung 11 (máy quay còn lùi, vẫn đối xứng quanh giữa)
X0, STEP = 93, 4                 # cắt giữa khung gốc 2058 px; 120 → 30 hình/giây
LABEL_SRC = (0, 0, 215, 80)      # nhãn 00+ trên khung gốc
CAGE_L, CAGE_R = (752, 778), (1090, 1116)   # dải trong lồng hai bên thẻ (khung 1872)
LABEL = (200, 92, 370, 170)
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
    n60 = int(c.get(cv2.CAP_PROP_FRAME_COUNT)); N = (n60 + STEP - 1) // STEP
    H, W = 1080, 1872; Hh, Wh = H // 2, W // 2; w = int(W * MIRROR)
    frames = np.memmap(os.path.join(TMP, 'frames.dat'), np.uint8, 'w+', shape=(N, H, W, 3))
    half = np.zeros((N, Hh, Wh, 3), np.uint8)
    k = 0
    for i in range(n60):
        ok, f = c.read()
        if not ok: break
        if i % STEP: continue
        # Nhãn 00+ xoá ngay trên khung gốc (trước khi lật gương, không thì nó bị lật sang góc phải), rồi cắt giữa.
        lm0 = np.zeros(f.shape[:2], np.uint8); lm0[LABEL_SRC[1]:LABEL_SRC[3], LABEL_SRC[0]:LABEL_SRC[2]] = 255
        f = np.ascontiguousarray(inpaint(f, lm0)[:, X0:X0 + W])
        frames[k] = f; half[k] = cv2.resize(f, (Wh, Hh), interpolation=cv2.INTER_AREA); k += 1
    N = k
    # Cầu thủ đứng hẳn bên phải gần hết video → trung vị cả khung còn dính cầu thủ. Ghép: nửa trái từ lúc cầu thủ đã sang phải,
    # nửa phải từ lúc cầu thủ còn bên trái.
    plate = np.median(half[70:N:2], axis=0).astype(np.uint8)
    plate[:, Wh // 2:] = np.median(half[BODY + 2:46:2, :, Wh // 2:], axis=0).astype(np.uint8)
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
        # Bạc: chân cầu thủ (quần tất xanh đậm) trùng màu sàn tối → mặt nạ thường dừng ở thân → kéo mặt nạ từ giữa người xuống tận sàn.
        ys2, xs2 = np.nonzero(hm)
        if len(ys2):
            ylim = Hh if k <= BAR_SRC else BAR_Y // 2 - 8
            ym = int(ys2.min() + 0.45 * (ys2.max() - ys2.min()))
            xa, xb = int(xs2.min()), int(xs2.max()); padx = int(0.15 * (xb - xa))
            hm[ym:ylim, max(0, xa - padx):min(Wh, xb + padx + 1)] = 1
        pm[k] = cv2.dilate(hm, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
        cx[k] = x + bw / 2
    # --- bên lật mỗi khung: 1 = lật trái→phải (cầu thủ bên phải), -1 = lật phải→trái; hoà ±3 khung khi đổi bên ---
    # Cầu thủ đi một chiều phải → trái: đổi bên lật ĐÚNG MỘT LẦN ở khung tâm cầu thủ qua giữa (3 khung liền nằm bên trái),
    # hoà ±3 khung quanh đó (lúc ấy cầu thủ ở dải giữa nên cả hai cách lật đều sạch). Từ khung 11 lật ngay, không hoà (bàn tay ló ở khung 11).
    switch = N
    for k in range(FORCE_RIGHT + 1, N - 2):
        if all(not np.isnan(cx[j]) and cx[j] > Wh / 2 for j in (k, k + 1, k + 2)):
            switch = k; break
    print('switch side at frame', switch)
    wr_s = np.zeros(N); wl_s = np.zeros(N)
    for k in range(MIRROR_FROM, N):
        u = np.clip((k - (switch - 3)) / 6.0, 0, 1)
        # Bạc: đổi bên cứng đúng khung switch (khung hoà 50/50 còn hiện nửa người cầu thủ ở giữa).
        u = 1.0 if k >= switch else 0.0
        wl_s[k] = 1 - u; wr_s[k] = u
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
        if k >= MIRROR_FROM:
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
    lastp = json.loads(re.search(r'CARD_TRACK[^=]*=\s*(\[.*\]);', open(os.path.join(ROOT, 'src', 'upgrade-track-bac.ts'), encoding='utf-8').read()).group(1))[-1]
    p0 = (lastp[1], lastp[2], lastp[0]); p1 = measure(frames[N - 1])
    def pose(k):
        if k > HEAD: return p1
        u = k / (HEAD + 1); e = 1 - (1 - u) ** 3
        return tuple(a + (b - a) * e for a, b in zip(p0, p1))
    def card_mask(p):
        X, B, Wd = p; Hc = ASPECT * Wd
        pts = np.stack([X - Wd / 2 + CARD_PTS[:, 0] * Wd, (B - Hc) + CARD_PTS[:, 1] * Hc], 1).astype(np.int32)
        m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [pts], 255)
        return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * MARGIN + 1, 2 * MARGIN + 1)))
    lab_m = np.zeros((H, W), np.uint8); lab_m[LABEL[1]:LABEL[3], LABEL[0]:LABEL[2]] = 255
    hb = np.zeros((H, W), np.uint8); hb[HEADER[1]:HEADER[3], HEADER[0]:HEADER[2]] = 1
    ring = (cv2.dilate(hb, np.ones((97, 97), np.uint8)) > 0) & (hb == 0)
    ah = cv2.GaussianBlur(cv2.dilate(hb, np.ones((25, 25), np.uint8)).astype(np.float32), (0, 0), 14)
    ah = np.maximum(ah, hb.astype(np.float32))[..., None]
    ab = np.zeros((H, W), np.float32); ab[BAR_Y:, :] = 1; ab = cv2.GaussianBlur(ab, (0, 0), 6)[..., None]
    bottom = S[BAR_SRC].astype(np.float32)
    # Tiêu đề in (người dùng 2026-11-26: "vị trí này ghép chưa khớp" — dán cả ô từ khung khác lệch ánh đèn quét): chỉ xoá NÉT CHỮ.
    # Nét chữ = chỗ khác hẳn giữa trung vị lúc có tiêu đề (khung 40–100) và lúc đã tắt (115–150), trên ảnh đã lật gương; mỗi khung inpaint
    # đúng các nét đó nên phần nền xung quanh giữ nguyên ánh sáng của chính khung ấy.
    zx0, zy0, zx1, zy1 = 300, 40, 1572, 280
    med_on = np.median(np.stack([S[k][zy0:zy1, zx0:zx1] for k in range(40, 101, 3)]), axis=0)
    med_off = np.median(np.stack([S[k][zy0:zy1, zx0:zx1] for k in range(115, N, 3)]), axis=0)
    td = (np.abs(med_on.astype(np.int16) - med_off.astype(np.int16)).max(2) > 28).astype(np.uint8)
    td = cv2.morphologyEx(td, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    text_mask = np.zeros((H, W), np.uint8)
    text_mask[zy0:zy1, zx0:zx1] = cv2.dilate(td, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) * 255
    print('header text px', int((text_mask > 0).sum()))
    hx0, hy0, hx1, hy1 = HEADER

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

    # Bạc: đoạn cầu thủ chạy ngang qua thẻ (CROSS) — cẳng chân / giày trùng màu sàn tối nên mặt nạ hụt, sót chân (hoặc bị lật gương
    # thành hai chân). Thay hẳn dải sàn dưới thẻ bằng chính chỗ đó ở khung không có cầu thủ, chọn khung có vành quanh giống nhất.
    CROSS0, CROSS1 = 40, 60
    FX0, FY0, FX1, FY1 = 540, 735, 1335, H
    fl = np.zeros((H, W), np.uint8); fl[FY0:FY1, FX0:FX1] = 1
    a_fl = np.maximum(cv2.GaussianBlur(fl.astype(np.float32), (0, 0), 12), cv2.erode(fl, np.ones((25, 25), np.uint8)).astype(np.float32))[..., None]
    ring_fl = (cv2.dilate(fl, np.ones((61, 61), np.uint8)) > 0) & (fl == 0); ring_fl[:FY0 - 40] = False
    fl_cands = list(range(18, 27)) + list(range(72, min(96, BAR_SRC)))
    # Tiêu đề lúc máy quay còn lùi (khung 2–5) to hơn ô HEADER → ô rộng hơn.
    hb0 = np.zeros((H, W), np.uint8); hb0[30:265, 380:1500] = 1
    ah0 = np.maximum(cv2.GaussianBlur(cv2.dilate(hb0, np.ones((25, 25), np.uint8)).astype(np.float32), (0, 0), 14), hb0.astype(np.float32))[..., None]

    def pre(k):
        f = S[k].copy()
        if CROSS0 <= k <= CROSS1:
            cur = f[ring_fl].astype(np.float32)
            s_best = min(fl_cands, key=lambda s: float(np.abs(S[s][ring_fl].astype(np.float32) - cur).mean()))
            f = np.clip(f.astype(np.float32) * (1 - a_fl) + S[s_best].astype(np.float32) * a_fl, 0, 255).astype(np.uint8)
        if k < 6:
            # Bạc: tiêu đề hiện dần từ khung 2 khi máy quay còn lùi — inpaint nét chữ để lại vết loang tối; thay ô tiêu đề bằng khung 1
            # (chưa có tiêu đề, nền khán đài mờ nên lệch nhẹ do máy quay không lộ).
            if k >= 2:
                f = np.clip(f.astype(np.float32) * (1 - ah0) + S[1].astype(np.float32) * ah0, 0, 255).astype(np.uint8)
        else:
            g = f.astype(np.float32)
            if k > BAR_SRC:
                g = g * (1 - ab) + bottom * ab
            f = np.clip(g, 0, 255).astype(np.uint8)
            if k < HEADER_GONE:
                # Thay ô tiêu đề bằng ô cùng chỗ ở khung ĐÃ TẮT tiêu đề có ánh đèn giống nhất (so viền 48 px quanh ô), hoà mép rộng →
                # không lộ mép như dán một khung cố định (đèn quét lệch nhau), không loang lổ như inpaint nét chữ.
                ring_now = f[ring].astype(np.int16)
                s = min(range(HEADER_GONE, N), key=lambda s: int(np.abs(S[s][ring].astype(np.int16) - ring_now).mean()))
                src = S[s].astype(np.float32)
                gsrc = src[ring].mean(0); gnow = ring_now.mean(0)
                src = src * np.clip((gnow + 1) / (gsrc + 1), 0.7, 1.4)
                f = np.clip(f.astype(np.float32) * (1 - ah) + src * ah, 0, 255).astype(np.uint8)
        return f

    # Lòng thẻ (bạc, có lồng thép): nền tĩnh M (trung vị sau khi đã xoá cầu thủ) → lấp lòng thẻ: nội suy ngang từng hàng giữa dải trong lồng hai bên,
    # phủ lại song chắn dọc (tần số cao theo cột ở dải ngay trên thẻ). Mỗi khung: M đã lấp + phần chuyển động ngoài thân thẻ (clean_with_background).
    M = np.median(np.stack([pre(s) for s in range(HEAD + 1, N, 3)]), axis=0).astype(np.float32)
    X1, B1, W1 = p1; Hc1 = ASPECT * W1
    zone = np.zeros((H, W), np.uint8)
    cv2.fillPoly(zone, [np.stack([X1 - W1 / 2 + CARD_PTS[:, 0] * W1, (B1 - Hc1) + CARD_PTS[:, 1] * Hc1], 1).astype(np.int32)], 255)
    zone = cv2.dilate(zone, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    zr = np.where(zone.any(1))[0]
    vl = np.median(M[zr, CAGE_L[0]:CAGE_L[1]], axis=1); vr = np.median(M[zr, CAGE_R[0]:CAGE_R[1]], axis=1)
    tt = np.clip((np.arange(W, dtype=np.float32)[None, :] - CAGE_L[1]) / (CAGE_R[0] - CAGE_L[1]), 0, 1)[..., None]
    fillM = M.copy(); fillM[zr] = vl[:, None, :] * (1 - tt) + vr[:, None, :] * tt
    ytop = int(zr.min())
    band = M[max(0, ytop - 40):ytop - 6].mean(0)
    hp = np.clip(band - cv2.GaussianBlur(band.reshape(1, W, 3), (0, 0), sigmaX=6, sigmaY=0.1).reshape(W, 3), 0, None)
    fillM[zr] += hp[None] * 0.55
    mz = np.maximum(cv2.GaussianBlur(zone.astype(np.float32) / 255, (0, 0), 3), (cv2.erode(zone, np.ones((7, 7), np.uint8)) > 0).astype(np.float32))[..., None]
    Mc = np.clip(M * (1 - mz) + fillM * mz, 0, 255).astype(np.uint8); M = M.astype(np.uint8)
    cv2.imwrite(os.path.join(TMP, 'Mc.png'), Mc)
    core1 = card_core_soft(p1, H, W)

    def final(k):
        f = pre(k)
        if k <= HEAD:
            # Đoạn loé trắng + máy quay lùi: lòng thẻ bị thẻ thật (đang loé trắng) che, inpaint theo đúng tư thế.
            X, B, Wd = pose(k); Hc = ASPECT * Wd
            m = np.zeros((H, W), np.uint8)
            cv2.fillPoly(m, [np.stack([X - Wd / 2 + CARD_PTS[:, 0] * Wd, (B - Hc) + CARD_PTS[:, 1] * Hc], 1).astype(np.int32)], 255)
            return inpaint(f, cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (37, 37))), 6)
        return clean_with_background(f, M, Mc, core1)
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, (W, H))
    keys = []
    for k in range(N):
        img = final(k)
        if k in PATCH_FRAMES:
            a_, b_ = PATCH_FRAMES[k]
            pm_ = np.zeros((H, W), np.float32); px0, py0, px1, py1 = PATCH_BOX; pm_[py0:py1, px0:px1] = 1
            pm_ = cv2.GaussianBlur(pm_, (0, 0), 12)[..., None]
            mid = (final(a_).astype(np.float32) + final(b_).astype(np.float32)) / 2
            img = np.clip(img.astype(np.float32) * (1 - pm_) + mid * pm_, 0, 255).astype(np.uint8)
        j = k - (N - LOOP_XFADE)
        if j >= 0:   # cuối video hoà về khung LOOP_FROM.. để lặp liền
            a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + final(LOOP_FROM + j).astype(np.float32) * a, 0, 255).astype(np.uint8)
        if '--preview' in sys.argv and k in (2, 10, 20, 40, 50, 56, 64, 80, 100, 120, 140):
            cv2.imwrite(os.path.join(TMP, f'p3-{k}.png'), img)
        out.write(img)
        p = pose(k); keys.append([round(p[2], 1), round(p[0], 1), round(p[1], 1)])
    out.release()
    ts = ('// Tư thế thẻ in trong kqlen-bac-v2.webm (mức bạc, khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-kqlen-video-bac.py).\n'
          '// Đoạn đầu máy quay lùi ra từ thẻ loé trắng, sau đó thẻ đứng yên. RESULT_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const RESULT_TRACK_FPS = 30;\n'
          f'export const RESULT_LOOP_FROM = {round(LOOP_FROM / 30, 3)};\n'
          'export const RESULT_TRACK: readonly (readonly [number, number, number])[] = ' + json.dumps(keys).replace(' ', '') + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    del frames, S
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, sides R:{int(wr.sum())} L:{int(wl.sum())}')


if __name__ == '__main__':
    sys.exit(main())