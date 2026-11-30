"""Hậu kỳ video NHẢY BẬC — người dùng 2026-11-30: public/assets/update/nhaybac.mp4 (1928×1080, 30 hình/giây, 238 khung, 7,93 s).

Giữ hậu cảnh sân khấu + hiệu ứng (đèn, cột lửa xanh → tím hồng, khói, chuyển cảnh vệt sáng ~3,4 s). Xoá:
  1. Webcam góc trên phải (x 1462–1928, y 200–546): soi gương ngang qua trục sân khấu (tâm thẻ từng khung) + hệ số màu từng hàng
     đo trên dải ngay ngoài mép trái webcam so với ảnh soi gương của chính dải đó.
  2. Thẻ K. Mbappé (kể cả cánh trang trí, viền sáng): dò thẻ bằng khớp mẫu hàng tên (nhiều tỉ lệ) từng khung; vùng thẻ lấp màu tường /
     khán đài tối hai bên từng hàng (phần tối ≤ phân vị 30, như video khôi phục) + ánh hắt từ mặt bục; dừng trên mép bục.
  3. Cầu thủ 3D chạy ngang (~4,4 s → hết): mặt nạ người bằng u2net_human_seg.onnx (OpenCV DNN) nới rộng + kéo xuống chân / bóng;
     lấp bằng khung khác thời điểm (gần nhất) mà chỗ đó không bị che, dời theo máy quay (ORB) + chỉnh sáng mượt.
  4. Chữ / giao diện: ô cảnh báo góc trên trái, "Bảo vệ cầu thủ", "6 Nâng cấp thành công" + dòng BP (chép vân khán đài lặp theo chiều
     ngang từ hai bên vào), thanh thống kê đáy (~6,8 s →: dải đáy lấy các khung đã sạch ngay trước, chạy xuôi / ngược).
Ra public/assets/update/hau-ki-nhay-bac.webm (VP9, 1928×1080, 30 fps, giữ âm thanh gốc). Chạy: python -I scripts/clean-nhaybac-video.py
[--check <thư mục>]  (lưu khung kiểm tra 0,5 / 2,0 / 3,0 / 4,5 / 6,0 / 7,5 s + ảnh mặt nạ).
"""
import os, subprocess, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'nhaybac.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'hau-ki-nhay-bac.webm')
SEG = r'D:\FCOvv-tmp\models\u2net_human_seg.onnx'
H, W = 1080, 1928
WEBCAM = (1458, 196, W, 550)                  # x0 y0 x1 y1 (nới 4 px)
TOP_LEFT = (0, 0, 84, 52)                     # ô cảnh báo giờ chơi
PROTECT = (1500, 50, 1690, 98)                # "⊕ Bảo vệ cầu thủ"
TITLE = (530, 88, 1355, 214)                  # "6 Nâng cấp thành công" + "2,010,…,000 BP" (cảnh sau)
TITLE_ANIM = (440, 30, 1470, 290)             # lúc dòng chữ còn trượt vào (khung 104–125)
BAR_Y, BAR_FEATHER = 918, 24                  # thanh thống kê đáy
PRE_END, POST_START = 101, 102                # cảnh trước / sau (chuyển cảnh vệt sáng từ khung 102)
NAME_REF, NAME_BOX = 30, (833, 656, 1052, 710)    # mẫu hàng tên "25 K. Mbappé" ở khung 30
CARD_REF = (758, 228, 1178, 804)              # hộp thẻ (gồm cánh) ở khung 30
POD_GAP = {'pre': 14, 'post': 52}             # mép trên bục cách đáy hộp thẻ (px ở tỉ lệ mẫu)
PLAYER_FROM = 126                             # cầu thủ 3D xuất hiện từ ~4,4 s


def ffmpeg_exe():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def smooth(v, bad, med=5, sig=1.5):
    idx = np.arange(len(v)); ok = ~bad
    v = np.interp(idx, idx[ok], v[ok])
    h = med // 2; pad = np.pad(v, h, mode='edge'); v = np.array([np.median(pad[i:i + med]) for i in range(len(v))])
    r = int(3 * sig) + 1; kk = np.exp(-0.5 * (np.arange(-r, r + 1) / sig) ** 2); kk /= kk.sum()
    return np.convolve(np.pad(v, r, mode='edge'), kk, mode='valid')


def soft(mask01, feather):
    d = cv2.distanceTransform((mask01 > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    u = np.clip(d / max(feather, 1e-3), 0, 1); return (u * u * (3 - 2 * u)).astype(np.float32)


def track_card(P):
    """Tâm + tỉ lệ hàng tên thẻ so với khung NAME_REF, từng khung (khớp mẫu xám nhiều tỉ lệ, đi tiếp từ khung trước)."""
    Q = 0.5; x0, y0, x1, y1 = NAME_BOX
    tpl = cv2.resize(cv2.cvtColor(P[NAME_REF], cv2.COLOR_BGR2GRAY)[y0:y1, x0:x1], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA)
    N = len(P); tr = np.zeros((N, 4))

    def match(k, lo, hi):
        g = cv2.resize(cv2.cvtColor(P[k], cv2.COLOR_BGR2GRAY), None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); best = None
        for sc in np.arange(lo, hi, 0.01):
            t = cv2.resize(tpl, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
            _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, t, cv2.TM_CCOEFF_NORMED))
            if best is None or mv > best[0]: best = (mv, sc, ml, t.shape)
        mv, sc, (mx, my), (hh, ww) = best
        return (sc, (mx + ww / 2) / Q, (my + hh / 2) / Q, mv)
    prev = 1.0
    for k in range(N):
        wide = k in (0, POST_START) or tr[k - 1, 3] < 0.5
        tr[k] = match(k, 0.6, 1.7) if wide else match(k, max(0.6, prev - 0.08), min(1.7, prev + 0.08))
        if tr[k, 3] >= 0.5: prev = tr[k, 0]
    bad = tr[:, 3] < 0.5
    for seg in ((0, PRE_END + 1), (POST_START, N)):
        a, b = seg; ok = ~bad[a:b]
        if ok.sum() < 2: continue
        for j in range(3): tr[a:b, j] = smooth(tr[a:b, j], bad[a:b])
    print('thẻ: khớp kém ở', np.nonzero(bad)[0].tolist())
    return tr


def card_geo(tr, k):
    """Hộp thẻ (x0, y0, x1, y1) + mép trên bục ở khung k: hộp CARD_REF dời / co giãn theo hàng tên."""
    s, cx, cy = tr[k, :3]
    rx, ry = (NAME_BOX[0] + NAME_BOX[2]) / 2, (NAME_BOX[1] + NAME_BOX[3]) / 2
    x0 = cx + s * (CARD_REF[0] - rx); x1 = cx + s * (CARD_REF[2] - rx)
    y0 = cy + s * (CARD_REF[1] - ry); y1 = cy + s * (CARD_REF[3] - ry)
    pt = y1 + s * POD_GAP['pre' if k <= PRE_END else 'post']
    return x0, y0, x1, y1, pt, s


def wall_fill(f, mask, band=260, gap=3, edge=12.0):
    """Mỗi hàng nội suy giữa màu tối (≤ phân vị 30 độ sáng) của dải `band` px hai bên vùng; màu sát mép lan `edge` px."""
    m = mask > 0.01
    any_ = m.any(1)
    xa = np.where(any_, m.argmax(1), 0); xb = np.where(any_, W - 1 - m[:, ::-1].argmax(1), 0)
    ff = f.astype(np.float32); lum = ff.sum(2)
    L = np.zeros((H, 3), np.float32); R = np.zeros((H, 3), np.float32); EL = np.zeros((H, 3), np.float32); ER = np.zeros((H, 3), np.float32)

    def dark(y, a, b):
        a, b = max(0, a), min(W, b)
        if b - a < 4: return ff[y, max(0, min(W - 1, a))]
        l = lum[y, a:b]; keep = l <= np.percentile(l, 30)
        return ff[y, a:b][keep].mean(0)
    ys = np.nonzero(any_)[0]
    for y in ys:
        L[y] = dark(y, xa[y] - gap - band, xa[y] - gap); R[y] = dark(y, xb[y] + gap + 1, xb[y] + gap + 1 + band)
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


def mirror_halves(f, zone, mid_frac=0.3):
    """Mỗi hàng: nửa trái vùng = ảnh soi gương qua mép trái vùng, nửa phải = soi gương qua mép phải, giữa hoà mid_frac bề rộng —
    giữ vân khán đài / tường / dải đèn (lấp màu trơn thành khối phẳng)."""
    m = zone > 0.01
    any_ = m.any(1)
    xa = np.where(any_, m.argmax(1), 0); xb = np.where(any_, W - 1 - m[:, ::-1].argmax(1), 0)
    xs = np.arange(W, dtype=np.float32)[None, :]
    mapl = np.clip(2 * xa[:, None] - xs - 1, 0, W - 1).astype(np.float32)
    mapr = np.clip(2 * xb[:, None] - xs + 1, 0, W - 1).astype(np.float32)
    mapy = np.repeat(np.arange(H, dtype=np.float32)[:, None], W, 1)
    Lm = cv2.remap(f, mapl, mapy, cv2.INTER_LINEAR); Rm = cv2.remap(f, mapr, mapy, cv2.INTER_LINEAR)
    c = (xa + xb)[:, None] / 2; hw = np.maximum(xb - xa, 1)[:, None] * mid_frac / 2
    t = np.clip((xs - (c - hw)) / (2 * hw), 0, 1); t = (t * t * (3 - 2 * t))[..., None]
    return Lm.astype(np.float32) * (1 - t) + Rm.astype(np.float32) * t


def shift_fill(img, box, period, feather=10):
    """Chép vân lặp ngang (khán đài, dải đèn) từ hai bên vào hộp: nửa trái lấy img[x − period], nửa phải img[x + period] (chép dần,
    hộp rộng hơn period vẫn kín), nối giữa hoà 40 px; mép hộp hoà mềm với ảnh gốc."""
    x0, y0, x1, y1 = box; x0 = max(0, x0); x1 = min(W, x1)
    out = img.astype(np.float32).copy()
    A = out.copy(); B = out.copy()
    for x in range(x0, x1):
        sx = x - period
        A[y0:y1, x] = A[y0:y1, sx] if sx >= 0 else A[y0:y1, min(W - 1, x + period)]
    for x in range(x1 - 1, x0 - 1, -1):
        sx = x + period
        B[y0:y1, x] = B[y0:y1, sx] if sx < W else B[y0:y1, max(0, x - period)]
    mid = (x0 + x1) / 2
    xs = np.arange(W, dtype=np.float32)
    t = np.clip((xs - (mid - 20)) / 40, 0, 1)[None, :, None]
    fill = A * (1 - t) + B * t
    m = np.zeros((H, W), np.float32); m[max(0, y0 - feather):y1 + feather, max(0, x0 - feather):x1 + feather] = 1
    m = soft(m, feather)
    return out * (1 - m[..., None]) + fill * m[..., None]


def main():
    check = sys.argv[sys.argv.index('--check') + 1] if '--check' in sys.argv else None
    cap = cv2.VideoCapture(SRC); P = []
    while True:
        ok, f = cap.read()
        if not ok: break
        P.append(f)
    N = len(P); print(N, 'khung')

    tr = track_card(P)

    # Máy quay cảnh sau: biến đổi khung k → khung cuối (ORB trên khán đài / tường hai bên, trừ thẻ, webcam, đáy) — dùng để mượn nền.
    orb = cv2.ORB_create(4000); bf = cv2.BFMatcher(cv2.NORM_HAMMING)

    def feats(img):
        g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY); m = np.full((H, W), 255, np.uint8)
        m[100:880, 600:1330] = 0; m[WEBCAM[1]:WEBCAM[3], WEBCAM[0]:] = 0; m[860:] = 0; m[:60] = 0
        return orb.detectAndCompute(g, m)
    LAST = N - 1; FIRST = POST_START + 4
    # Ghép nối khung liền nhau (lệch nhỏ, khớp chắc cả lúc máy quay lùi + nghiêng 106–125) rồi cộng dồn về khung cuối.
    fcache = {}

    def fts(k):
        if k not in fcache: fcache[k] = feats(P[k])
        return fcache[k]

    def rel(a_, b_):
        ka, da = fts(a_); kb, db = fts(b_)
        if da is None or db is None: return None
        good = [x for x, y in bf.knnMatch(da, db, k=2) if x.distance < 0.75 * y.distance]
        if len(good) < 25: return None
        A, inl = cv2.estimateAffinePartial2D(np.float32([ka[g.queryIdx].pt for g in good]), np.float32([kb[g.trainIdx].pt for g in good]),
                                             method=cv2.RANSAC, ransacReprojThreshold=2.0)
        return A if A is not None and inl.sum() >= 20 else None
    I3 = np.eye(3, dtype=np.float64)
    Ms = {LAST: I3}
    nbad = 0
    for k in range(LAST - 1, FIRST - 1, -1):
        A = rel(k, k + 1)
        if A is None: A = np.float32([[1, 0, 0], [0, 1, 0]]); nbad += 1
        Ms[k] = Ms[k + 1] @ np.vstack([A, [0, 0, 1]])
    par = np.zeros((N, 4)); par[:, 0] = 1
    for k, Mk in Ms.items():
        par[k] = (np.hypot(Mk[0, 0], Mk[1, 0]), np.arctan2(Mk[1, 0], Mk[0, 0]), Mk[0, 2], Mk[1, 2])
    for j in range(4): par[FIRST:, j] = smooth(par[FIRST:, j], np.zeros(N - FIRST, bool), med=3, sig=1.0)
    print('máy quay cảnh sau: cặp khung không khớp', nbad, '; tỉ lệ', round(float(par[FIRST:, 0].min()), 3), '…', round(float(par[FIRST:, 0].max()), 3),
          'góc', round(float(np.degrees(par[FIRST:, 1]).min()), 2), '…', round(float(np.degrees(par[FIRST:, 1]).max()), 2))

    def T(k):       # khung k → khung cuối
        s, a, tx, ty = par[k]
        return np.float32([[s * np.cos(a), -s * np.sin(a), tx], [s * np.sin(a), s * np.cos(a), ty]])

    def inv(A):
        return cv2.invertAffineTransform(A)

    def compose(A, B):
        return (np.vstack([A, [0, 0, 1]]) @ np.vstack([B, [0, 0, 1]]))[:2].astype(np.float32)

    # Vùng thẻ từng khung. Cảnh trước: dò hàng tên (khung thẻ loé hồng ~95–101 giữ vị trí khung tốt cuối, nới dần phủ quầng).
    # Cảnh sau: thẻ đứng yên trên sân khấu → vị trí ở khung cuối (trung vị các khung dò tốt từ 150) dời theo máy quay T (gồm nghiêng);
    # dò hàng tên từng khung bị cầu thủ chạy ngang che làm lệch (thẻ hiện lại). Khung vệt sáng 102–105: không xoá thẻ.
    yy = np.arange(H, dtype=np.float32)[:, None]
    goodp = [k for k in range(150, N) if tr[k, 3] >= 0.6]
    trL = np.median(tr[goodp, :3], axis=0) if goodp else tr[N - 1, :3]
    last_pre = max([k for k in range(0, 95) if tr[k, 3] >= 0.6] or [0])
    for k in range(last_pre + 1, PRE_END + 1): tr[k, :3] = tr[last_pre, :3]

    def zone_of(trk, seg, extra=0.0):
        sk, cx, cy = trk
        rx, ry = (NAME_BOX[0] + NAME_BOX[2]) / 2, (NAME_BOX[1] + NAME_BOX[3]) / 2
        x0 = cx + sk * (CARD_REF[0] - rx); x1 = cx + sk * (CARD_REF[2] - rx)
        y0 = cy + sk * (CARD_REF[1] - ry); y1 = cy + sk * (CARD_REF[3] - ry)
        pt = y1 + sk * POD_GAP[seg]
        y0 = y0 - 0.06 * (y1 - y0)
        pts = np.float32([[x0, y0 + 0.06 * (y1 - y0)], [(x0 + x1) / 2, y0], [x1, y0 + 0.06 * (y1 - y0)], [x1, y1 - 0.08 * (y1 - y0)],
                          [(x0 + x1) / 2, y1], [x0, y1 - 0.08 * (y1 - y0)]])
        m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round(pts).astype(np.int32)], 1)
        r = int(32 * sk + extra)
        m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
        z = soft(m.astype(np.float32), 14 * sk) * np.clip((pt - 2 - yy) / 4, 0, 1)
        return z, (x0 + x1) / 2, pt, sk
    ZONES = {}
    zL, axL, ptL, sL = zone_of(trL, 'post')
    for k in range(N):
        if k <= PRE_END:
            z, ax, pt, sk = zone_of(tr[k, :3], 'pre', max(0, k - 90) * 8.0)
        elif k < POST_START + 4:
            ZONES[k] = None; continue
        elif k < 150:   # thẻ còn bay vào chỗ (không theo máy quay): vị trí dò hàng tên từng khung, nới rộng
            z, ax, pt, sk = zone_of(tr[k, :3], 'post', 40.0 * tr[k, 0] if k <= 125 else 12.0)
        else:
            A = inv(T(k))
            z = cv2.warpAffine(zL, A, (W, H), flags=cv2.INTER_LINEAR)
            if k <= 125:   # thẻ còn bay vào chỗ (xoay / thu nhỏ khác máy quay): nới rộng
                rr = int(55 * sL)
                z = soft(cv2.dilate((z > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * rr + 1, 2 * rr + 1))).astype(np.float32), 14 * sL) * np.clip((float((A @ np.float32([axL, ptL, 1]))[1]) - 2 - yy) / 4, 0, 1)
            ax = float((A @ np.float32([axL, ptL - 200 * sL, 1]))[0]); pt = float((A @ np.float32([axL, ptL, 1]))[1])
            sk = sL * float(np.hypot(A[0, 0], A[1, 0]))
        ys_, xs_ = np.nonzero(z > 0.5)
        bb = (int(xs_.min()), int(ys_.min()), int(xs_.max()), int(ys_.max())) if len(xs_) else (0, 0, 1, 1)
        ZONES[k] = ((z * 255).astype(np.uint8), ax, pt, sk, bb)

    # 3) Cầu thủ 3D: mặt nạ người (u2net), bỏ phần trong thẻ / webcam (mặt cầu thủ in trên thẻ, người trong webcam đã xoá riêng).
    net = cv2.dnn.readNetFromONNX(SEG)

    def person(img):
        x = cv2.resize(img, (320, 320))[:, :, ::-1].astype(np.float32) / 255
        x = (x - np.array([0.485, 0.456, 0.406])) / np.array([0.229, 0.224, 0.225])
        net.setInput(x.transpose(2, 0, 1)[None].astype(np.float32)); o = net.forward()[0, 0]
        o = (o - o.min()) / (o.max() - o.min() + 1e-6)
        return cv2.resize(o, (W, H)) > 0.15
    def kit(img, x0, y0, x1, y1):
        """Áo xanh lá + giày vàng của cầu thủ 3D (nổi trên nền tím) → bao lồi cụm lớn nhất: phủ cả quần / tất tối ở giữa."""
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        g = ((hsv[..., 0] >= 40) & (hsv[..., 0] <= 82) & (hsv[..., 1] > 90) & (hsv[..., 2] > 60)) | \
            ((hsv[..., 0] >= 18) & (hsv[..., 0] <= 34) & (hsv[..., 1] > 130) & (hsv[..., 2] > 120))
        g = g.astype(np.uint8)
        g[WEBCAM[1]:WEBCAM[3], WEBCAM[0]:] = 0
        g[int(y0):int(y0 + 0.75 * (y1 - y0)), int(x0):int(x1)] = 0       # hình in trên thẻ
        g[:150] = 0
        g = cv2.morphologyEx(g, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        if g.sum() < 400: return np.zeros((H, W), np.uint8)
        d = cv2.dilate(g, np.ones((61, 61), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(d)
        j = 1 + int(np.argmax(st[1:, 4]))
        pts = np.column_stack(np.nonzero((lab == j) & (g > 0)))[:, ::-1]
        out = np.zeros((H, W), np.uint8)
        if len(pts) >= 3: cv2.fillPoly(out, [cv2.convexHull(pts.astype(np.int32))], 1)
        return out
    masks = {}
    for k in range(PLAYER_FROM, N):
        m = person(P[k]).astype(np.uint8)
        x0, y0, x1, y1 = ZONES[k][4]
        inner = np.zeros((H, W), np.uint8); cv2.rectangle(inner, (int(x0 + 0.12 * (x1 - x0)), int(y0)), (int(x1 - 0.12 * (x1 - x0)), int(y0 + 0.45 * (y1 - y0))), 1, -1)
        m[inner > 0] = 0; m[WEBCAM[1]:WEBCAM[3], WEBCAM[0]:] = 0
        m = np.maximum(m, kit(P[k], x0, y0, x1, y1))
        if k <= 152: m[WEBCAM[3]:1015, 1650:] = 0   # dải này lấp bằng soi gương cùng webcam
        n, lab, st, _ = cv2.connectedComponentsWithStats(m)
        keep = np.zeros((H, W), np.uint8)
        for i in range(1, n):
            if st[i, 4] > 1500: keep[lab == i] = 1
        if keep.any():
            keep = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
            ys, xs = np.nonzero(keep); yb = ys.max()
            # chân + bóng dưới sàn: kéo xuống 60 px và nới ngang ở phần dưới
            low = keep.copy(); low[: max(0, yb - 120)] = 0
            low = cv2.dilate(low, np.ones((81, 61), np.uint8)); low = np.roll(low, 40, axis=0)
            keep = np.maximum(keep, low)
        masks[k] = keep
    # gộp ±3 khung: khung lẻ mô hình sót (thân trên áo tối, người khuất sau webcam) vẫn được che
    raw = dict(masks)
    for k in masks:
        u = raw[k].copy()
        for j in range(k - 4, k + 5):
            if j in raw: u = np.maximum(u, raw[j])
        masks[k] = u
    print('mặt nạ cầu thủ: khung có người', sum(1 for k in masks if masks[k].any()))

    STATIC_FROM = 152
    sel = list(range(STATIC_FROM, N, 2))
    stk = np.stack([cv2.warpAffine(P[j], T(j), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float16) for j in sel])
    for i, j in enumerate(sel):
        mj = cv2.warpAffine(masks[j], T(j), (W, H), flags=cv2.INTER_NEAREST) > 0 if j in masks else np.zeros((H, W), bool)
        stk[i][mj] = np.nan
    plate = np.nanmedian(stk, axis=0)
    # dải đáy: chỉ các khung trước thanh thống kê (~khung 190), không thì chữ thanh lẫn vào nền
    early = [i for i, j in enumerate(sel) if j < 186]
    plate[BAR_Y - 60:] = np.nanmedian(stk[early][:, BAR_Y - 60:], axis=0)
    plate_hole = np.isnan(plate).any(2)
    plate = np.nan_to_num(plate, nan=0.0).astype(np.float32)
    del stk
    print('nền sạch chung: chỗ luôn có người', int(plate_hole.sum()), 'px')
    clean = {}
    for k in range(N):
        f = P[k].astype(np.float32)
        if k in masks and masks[k].any():
            reg0 = masks[k] > 0
            big = cv2.dilate(masks[k], np.ones((41, 41), np.uint8)) > 0
            # Nền sạch chung (trung vị các khung máy quay đứng yên, bỏ chỗ có người) dời về khung k: mọi điểm vùng lấp cùng một nguồn
            # → đo chênh sáng trên vành rồi bù mượt vào trong mới đúng (chọn khung nguồn từng điểm thì vành / lòng lệch đèn).
            fill = cv2.warpAffine(plate, inv(T(k)), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
            holes = cv2.warpAffine(plate_hole.astype(np.uint8), inv(T(k)), (W, H), flags=cv2.INTER_NEAREST) > 0
            if (holes & big).any():   # chỗ khung nào cũng có người: lấp màu tường hai bên
                hh = (holes & big).astype(np.float32)
                fill = np.where((holes & big)[..., None], wall_fill(P[k], hh), fill)
            reg = reg0
            ring = big & ~reg
            wt = ring.astype(np.float32)
            dif = (f - fill) * wt[..., None]
            corr = None
            for sg in (150, 50):   # tích chập chuẩn hoá nhiều mức: giữa vùng xa vành dùng mức lớn
                q = 0.25
                nu = cv2.GaussianBlur(cv2.resize(dif, None, fx=q, fy=q, interpolation=cv2.INTER_AREA), (0, 0), sg * q)
                de = cv2.GaussianBlur(cv2.resize(wt, None, fx=q, fy=q, interpolation=cv2.INTER_AREA), (0, 0), sg * q)
                c = cv2.resize(nu / np.maximum(de, 1e-4)[..., None], (W, H), interpolation=cv2.INTER_LINEAR)
                al = np.clip(cv2.resize(de, (W, H)) / 0.02, 0, 1)[..., None]
                corr = c if corr is None else c * al + corr * (1 - al)
            fill = fill + corr
            a = soft(reg.astype(np.float32), 10)[..., None]
            f = f * (1 - a) + fill * a
        clean[k] = np.clip(f, 0, 255).astype(np.uint8)

    # 1) Webcam: soi gương qua trục sân khấu (tâm thẻ) + hệ số màu từng hàng.
    axis = W / 2
    for k in range(N):
        f = clean[k].astype(np.float32)
        if ZONES[k] is not None: axis = ZONES[k][1]
        X0, Y0, X1, Y1 = WEBCAM
        xs = np.arange(W, dtype=np.float32)
        mapx = np.repeat((2 * axis - xs)[None, :], H, 0).astype(np.float32)
        mapy = np.repeat(np.arange(H, dtype=np.float32)[:, None], W, 1)
        mir = cv2.remap(f, mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        wm = np.zeros((H, W), np.uint8); wm[Y0:Y1, X0:X1] = 1
        if PLAYER_FROM <= k <= 152: wm[Y1:1015, 1650:] = 1
        rows_ = np.nonzero(wm.any(1))[0]; xl = np.where(wm.any(1), wm.argmax(1), W)
        ring = np.zeros((H, W), bool)
        for y in rows_: ring[y, max(0, xl[y] - 50):max(0, xl[y] - 4)] = True
        ratio = (f + 4) / (mir + 4)
        g = np.ones((H, 3), np.float32); have = np.zeros(H, bool)
        for y in rows_:
            r = ratio[y][ring[y]]
            if len(r) >= 10: g[y] = np.median(r, 0); have[y] = True
        ysr = np.arange(H)
        for ch in range(3): g[:, ch] = np.interp(ysr, ysr[have], g[have, ch])
        g = cv2.GaussianBlur(g[:, None, :], (0, 0), sigmaX=0.1, sigmaY=8)[:, 0, :]
        fillw = np.clip(mir * np.clip(g, 0.3, 3.0)[:, None, :], 0, 255)
        m = cv2.dilate(wm, np.ones((49, 49), np.uint8)).astype(np.float32)
        a = soft(m, 24)
        clean[k] = np.clip(f * (1 - a[..., None]) + fillw * a[..., None], 0, 255).astype(np.uint8)

    # 2) Thẻ: lấp soi gương hai bên + ánh hắt từ mặt bục.
    for k in range(N):
        f = clean[k].astype(np.float32)
        if ZONES[k] is None: continue
        zb, _ax, pt, s, (x0, y0, x1, y1) = ZONES[k]
        zone = zb.astype(np.float32) / 255
        fill = mirror_halves(f, zone)
        # ánh hắt từ bục: màu mặt bục ngay dưới vùng (trung vị theo hàng pt+4…pt+14 trong bề ngang thẻ), tắt dần lên trên
        xa, xb = int(max(0, x0)), int(min(W, x1))
        pa, pb = int(min(H - 1, pt + 4)), int(min(H, pt + 14))
        podc = np.median(f[pa:pb, xa:xb].reshape(-1, 3), 0) if pb > pa and xb > xa else np.zeros(3)
        glow = np.exp(-np.clip(pt - yy, 0, None) / (70 * s)) * 0.14
        fill = fill + podc[None, None, :] * glow[..., None] * (1 - fill / 255)
        z = zone[..., None]
        clean[k] = np.clip(f * (1 - z) + fill * z, 0, 255).astype(np.uint8)

    # 4) Chữ / giao diện.
    for k in range(N):
        f = clean[k].astype(np.float32)
        for bx in (TOP_LEFT, PROTECT):
            bz = np.zeros((H, W), np.float32); bz[bx[1]:bx[3], bx[0]:bx[2]] = 1
            bz = soft(cv2.dilate(bz, np.ones((13, 13), np.uint8)), 6)
            if bx is TOP_LEFT:   # sát mép trái: chỉ soi gương qua mép phải hộp
                xs_ = np.arange(W, dtype=np.float32)[None, :].repeat(H, 0); xr = bx[2] + 6
                mir = cv2.remap(f, np.clip(2 * xr - xs_, 0, W - 1).astype(np.float32), np.arange(H, dtype=np.float32)[:, None].repeat(W, 1), cv2.INTER_LINEAR)
            else:
                mir = mirror_halves(f, bz, 0.3)
            f = f * (1 - bz[..., None]) + mir * bz[..., None]
        if k >= POST_START + 2:
            bx = TITLE_ANIM if k <= 125 else TITLE      # dòng chữ còn trượt vào (to hơn, lệch xuống) ở đầu cảnh sau
            tz = np.zeros((H, W), np.float32); tz[bx[1]:bx[3], bx[0]:bx[2]] = 1
            tz = soft(cv2.dilate(tz, np.ones((17, 17), np.uint8)), 8)
            f = f * (1 - tz[..., None]) + mirror_halves(f, tz, 0.15) * tz[..., None]
        clean[k] = np.clip(f, 0, 255).astype(np.uint8)
    # Thanh thống kê đáy: hiện từ khi dải đáy khác hẳn các khung trước.
    bar_on = next((k for k in range(N - 60, N) if np.abs(P[k][BAR_Y + 40:].astype(np.float32) - P[N - 70][BAR_Y + 40:].astype(np.float32)).mean() > 10), N)
    BS = bar_on - 8
    print('thanh thống kê từ khung', bar_on)
    ab = np.clip((yy - (BAR_Y - BAR_FEATHER)) / BAR_FEATHER, 0, 1); ab = (ab * ab * (3 - 2 * ab))[..., None]
    plate_b = np.median(np.stack([clean[j][BAR_Y - BAR_FEATHER:] for j in range(BS - 40, BS, 2)]), axis=0).astype(np.float32)
    ab_ = ab[BAR_Y - BAR_FEATHER:]
    for k in range(BS, N):
        bot = clean[k][BAR_Y - BAR_FEATHER:].astype(np.float32)
        clean[k][BAR_Y - BAR_FEATHER:] = np.clip(bot * (1 - ab_) + plate_b * ab_, 0, 255).astype(np.uint8)

    # Ghi video (VP9) + âm thanh gốc.
    cmd = [ffmpeg_exe(), '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
           '-i', SRC, '-map', '0:v', '-map', '1:a?', '-c:v', 'libvpx-vp9', '-crf', '30', '-b:v', '0', '-row-mt', '1', '-pix_fmt', 'yuv420p',
           '-c:a', 'libopus', '-b:a', '64k', '-shortest', OUT]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for k in range(N):
        pr.stdin.write(np.clip(clean[k], 0, 255).astype(np.uint8).tobytes())
    pr.stdin.close(); pr.wait()
    print('xong', OUT, round(os.path.getsize(OUT) / 1e6, 1), 'MB')
    if check:
        os.makedirs(check, exist_ok=True)
        for sec in (0.5, 2.0, 3.0, 4.5, 6.0, 7.5):
            k = min(N - 1, int(round(sec * 30)))
            cv2.imwrite(os.path.join(check, f'{sec}s.jpg'), np.clip(clean[k], 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
            cv2.imwrite(os.path.join(check, f'{sec}s-goc.jpg'), P[k], [cv2.IMWRITE_JPEG_QUALITY, 80])


if __name__ == '__main__':
    sys.exit(main())
