"""Làm sạch nền sân khấu video chờ nâng cấp (Videos/1127(6).mp4) → public/assets/upgrade/bg-upgrade-clean.mp4.

Đo trên khung gốc (2058×1080, 120 hình/giây nhưng mỗi hình lặp 2 lần → 60 hình thật):
  • Máy quay đứng yên (tương quan pha < 0,2 px ngoài lúc loé đèn). Cảnh lặp ĐÚNG chu kỳ 600 khung (5 s): khung t ≈ khung t+600
    (chênh trung bình ~1). Khung 0–19 chưa có khung thông tin; tiêu đề hiện từ ~32; khung thông tin trượt vào 20–64.
    → dựng 1 chu kỳ từ khung 600…1199 (khung thông tin đã đứng yên), ghép lặp thành đủ 14,27 s.
  • Không có cầu thủ 3D. Cần xoá: thẻ BLD trong lồng thép (giữa sân khấu, trục bục x≈716–723, không phải W/2=1029),
    khung thông tin bên phải (x ≥ 1200, gần như đục: chỉ ~9 % ánh sáng xuyên qua), tiêu đề "Nâng cấp cầu thủ", nhãn 00+.
  • Đèn: mũi tên chạy cặp đối xứng (trái Li ↔ phải Ri cùng lúc), loé toàn tường pha 190–410, LED bục tăng dần.

Cách dựng:
  • Khung thông tin: nền sạch P0 (trung bình khung 12–16, pha nền) × hệ số sáng từng kênh lấy ở dải tường sát mép khung (x 1146–1188),
    ánh xạ theo toạ độ cong của tường (mép trên/dưới vành trắng + chân tường đo trên P0) → loé đèn đúng chỗ tường cong vút lên.
    Cộng ánh sáng mũi tên R4 (ảnh đèn đo được ở khung 0–6, cường độ theo mũi tên đối xứng L4) và R3 (ảnh R4 biến đổi affine
    căn bằng ECC lên rãnh R3, cường độ theo phần R3 còn thấy bên trái mép).
  • Thẻ trong lồng: dựng theo lớp (nền căn theo vành trắng cong lấy trung vị nhiều cột ngoài lồng + lưới mắt cáo lặp + song dọc)
    như chodapthe-vang-v2, KHÔNG inpaint/blur; phần chênh sáng ở vành quanh vùng lấp loang vào trong.
  • Tiêu đề: P0 (không có chữ) + chênh sáng CIELAB đo trên vành quanh chữ từng khung. Nhãn 00+: vân khán đài cùng hàng dịch ngang
    + chênh CIELAB.
  • Mọi vùng ghép bằng Laplacian pyramid (6 tầng); vùng dựng được thêm hạt nhiễu cho khớp vành quanh.
Chạy: python -I clean_bg_upgrade.py [--preview]   (ffmpeg lấy từ imageio_ffmpeg)
"""
import os, sys, time, subprocess, shutil
import cv2
import numpy as np

SRC = os.path.expanduser(r'~\Videos\1127(6).mp4')
ROOT = os.environ.get('FCO_ROOT', os.getcwd())
OUT = os.path.join(ROOT, 'public', 'assets', 'upgrade', 'bg-upgrade-clean.mp4')
TMP = r'D:\FCOvv-tmp\.tmp_vfx_check'
FRAMES_DIR = r'D:\FCOvv-tmp\vfx\period'
W, H = 2058, 1080
PERIOD, BASE, STEP = 600, 600, 2          # dựng pha 0,2,…,598 từ khung 600+pha; ra 60 hình/giây
PLATE_K, GLOW4_K = (12, 14, 16), (0, 2, 4, 6)
LEVELS = 6
RNG = np.random.default_rng(7)
sys.stdout.reconfigure(encoding='utf-8')

# ---- hình học (toạ độ khung gốc) ----
X0 = 93                                   # các số đo cũ của chodapthe-vang (cắt x 93) + X0
CARD = np.array([[466, 292], [630, 266], [797, 292], [797, 742], [630, 768], [466, 742]], np.int32) + [X0, 0]
BAND = (258, 280)
LS, RS = range(330 + X0, 411 + X0, 2), range(814 + X0, 901 + X0, 2)
REF_X, RIM_THR = 630 + X0, 110
EDGE_SIGMA = 22
MESH, MESH_PX = (527, 547), 18.0           # cột lưới mẫu nằm GIỮA hai song chắn x 517 / 555 (cột cũ dính song → sọc dọc mỗi 18 px)
MESH_PY2 = 43                            # 2 chu kỳ dọc của mắt lưới (21,5 px) — sửa hàng mẫu bị đèn khán đài che
LAMP_ROWS = (236, 322)
ROOF = ((507, 253), (710, 218), (903, 283))   # mép ngoài mái lồng (trái, đỉnh, phải)
HOLE_X, HOLE_Y1 = (561, 885), 777
BARS = [598, 636, 675, 713, 750, 787, 822, 859]   # tâm phần sáng của song ở y≈BAR_Y0
BAR_L0, BAR_L, BAR_R, BAR_Y0 = 516, 556, 892, 260
K_BAR = (-0.0171, -0.0050)                 # độ nghiêng dx/dy của song trái / phải
TITLE_BOX = (50, 150, 290, 680)          # y0, y1, x0, x1 — mặt nạ chữ đo tự động trong hộp
LABEL_BOX = (4, 68, 4, 160)
LABEL_SHIFT = 168
PANEL_X, STRIP = 1194, (1146, 1189)
R4 = np.float32([[1288, 630], [1490, 395], [1500, 872]])   # đỉnh, đầu trên, đầu dưới
R3 = np.float32([[1142, 632], [1272, 447], [1275, 820]])
L4_BOX = (440, 790, 0, 70)               # y0, y1, x0, x1
R3_VIS = (420, 840, 1100, 1190)


def lap_blend(A, B, M, levels=LEVELS):
    """Ghép đa dải: A gốc, B bản dựng, M (H×W, 0…1) trọng số của B."""
    h, w = A.shape[:2]; s = 2 ** levels
    pad = lambda X: cv2.copyMakeBorder(X, 0, (-h) % s, 0, (-w) % s, cv2.BORDER_REFLECT)
    ga, gb, gm = [pad(A)], [pad(B)], [pad(M)]
    for _ in range(levels):
        ga.append(cv2.pyrDown(ga[-1])); gb.append(cv2.pyrDown(gb[-1])); gm.append(cv2.pyrDown(gm[-1]))
    m = gm[-1][..., None]
    out = ga[-1] * (1 - m) + gb[-1] * m
    for i in range(levels - 1, -1, -1):
        sz = (ga[i].shape[1], ga[i].shape[0])
        la = ga[i] - cv2.pyrUp(ga[i + 1], dstsize=sz)
        lb = gb[i] - cv2.pyrUp(gb[i + 1], dstsize=sz)
        m = gm[i][..., None]
        out = cv2.pyrUp(out, dstsize=sz) + la * (1 - m) + lb * m
    return out[:h, :w]


def blend_roi(f, fill, hard, feather, roi, levels=LEVELS):
    """hard: mặt nạ vùng phải thay (bool H×W). Trong vùng đó A được thay bằng fill trước khi dựng pyramid để thẻ/chữ cũ
    không loang ra theo tần số thấp."""
    y0, y1, x0, x1 = roi
    A = f[y0:y1, x0:x1].copy(); B = fill[y0:y1, x0:x1]
    hd = hard[y0:y1, x0:x1]
    A[hd] = B[hd]
    M = cv2.GaussianBlur(hd.astype(np.float32), (0, 0), feather) if feather > 0 else hd.astype(np.float32)
    M = np.maximum(M, cv2.erode(hd.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32))
    f[y0:y1, x0:x1] = lap_blend(A, B, M, levels)
    return f


def add_grain(f, fill, hole, ring):
    hp = lambda X: X - cv2.GaussianBlur(X, (0, 0), 1.0)
    s_ring = hp(f)[ring].std(0); s_fill = hp(fill)[hole].std(0)
    need = np.sqrt(np.clip(s_ring ** 2 - s_fill ** 2, 0, None))
    if need.max() < 0.15: return fill
    n = RNG.standard_normal(fill.shape).astype(np.float32)
    n = cv2.GaussianBlur(n, (0, 0), 0.6)
    scale = need / (hp(n)[hole].std(0) + 1e-6)
    return fill + n * scale[None, None, :]


def lab_shift(src_patch, ring_now, ring_src):
    """Chuyển chênh sáng/màu CIELAB (trung bình vành quanh vùng lấp) từ khung hiện tại sang mảnh vá."""
    to_lab = lambda X: cv2.cvtColor(np.clip(X, 0, 255).astype(np.float32) / 255, cv2.COLOR_BGR2Lab)
    d = to_lab(ring_now.reshape(-1, 1, 3)).reshape(-1, 3).mean(0) - to_lab(ring_src.reshape(-1, 1, 3)).reshape(-1, 3).mean(0)
    lab = to_lab(src_patch) + d[None, None, :]
    return cv2.cvtColor(lab, cv2.COLOR_Lab2BGR) * 255


def read_frames(idx):
    want = set(idx); out = {}
    c = cv2.VideoCapture(SRC); k = 0; last = max(want)
    while k <= last:
        ok, f = c.read()
        if not ok: break
        if k in want: out[k] = f.astype(np.float32)
        k += 1
    return out


def main():
    preview = '--preview' in sys.argv
    os.makedirs(TMP, exist_ok=True)
    t0 = time.time()
    phases = list(range(0, PERIOD, STEP))
    sample = list(range(BASE, BASE + PERIOD, 15))
    pre = read_frames(list(PLATE_K) + list(GLOW4_K) + sample)
    P0 = np.mean([pre[k] for k in PLATE_K], 0)
    G4 = np.mean([pre[k] for k in GLOW4_K], 0) - P0
    med = np.median(np.stack([pre[k] for k in sample]), axis=0).astype(np.float32)
    gmed = cv2.cvtColor(np.clip(med, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    Y = np.arange(H, dtype=np.float32)

    # ---------- mũi tên R4 / R3 ----------
    arm = lambda P, thick: cv2.polylines(np.zeros((H, W), np.uint8), [P[[1, 0, 2]].astype(np.int32)], False, 255, thick)
    m4 = cv2.GaussianBlur(arm(R4, 36).astype(np.float32) / 255, (0, 0), 4)
    G4m = np.clip(G4, 0, None) * m4[..., None]
    G4m[G4m.max(2) < 2.5] = 0
    gP = cv2.cvtColor(np.clip(P0, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    groove = np.clip(cv2.GaussianBlur(gP, (0, 0), 8) - gP, 0, None)
    Wa = cv2.getAffineTransform(R4, R3)                       # toạ độ R4 → R3
    # Tinh chỉnh 3 điểm R3 (ECC không hội tụ trên ảnh rãnh mảnh): dò toạ độ từng điểm sao cho rãnh R4 biến đổi trùng rãnh R3 nhất.
    T4 = cv2.GaussianBlur(groove * (arm(R4, 30) > 0), (0, 0), 1.5)
    G_ = cv2.GaussianBlur(groove, (0, 0), 1.5)
    def score(pts):
        wv = cv2.warpAffine(T4, cv2.getAffineTransform(R4, pts), (W, H))
        return float((wv * G_).sum() / (np.sqrt((wv ** 2).sum()) + 1e-6))
    pts = R3.copy(); best = score(pts)
    for stp in (6, 3, 1.5, 0.75):
        improved = True
        while improved:
            improved = False
            for i in range(3):
                for ax in range(2):
                    for sg in (-1, 1):
                        q = pts.copy(); q[i, ax] += sg * stp
                        sc = score(q)
                        if sc > best + 1e-4: best, pts, improved = sc, q, True
    print('R3 ước lượng', R3.tolist(), '→ tinh chỉnh', np.round(pts, 1).tolist())
    Wa = cv2.getAffineTransform(R4, pts)
    G3w = cv2.warpAffine(G4m, Wa, (W, H), flags=cv2.INTER_LINEAR)
    m3 = cv2.warpAffine(m4, Wa, (W, H))
    # mặt nạ rãnh + đèn R3 (loại khỏi dải đo hệ số sáng)
    r3_excl = (cv2.dilate((m3 > 0.05).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0)
    # ảnh đèn L4 (bên trái, luôn thấy) để đo cường độ R4 đối xứng
    y0, y1, x0, x1 = L4_BOX
    GL4 = np.clip(G4[y0:y1, x0:x1], 0, None)
    l4_on = GL4.max(2) > 6
    print('L4 px sáng', int(l4_on.sum()))

    # ---------- toạ độ cong của tường bên phải (đo trên P0) ----------
    gPs = cv2.GaussianBlur(gP, (0, 0), 2)
    xs_l, bt, bb, wb = [], [], [], []
    for x in range(1150, 1781, 10):
        col = gPs[:, x - 2:x + 3].mean(1)
        seg = col[100:540]; ys = np.where(seg > 0.6 * seg.max())[0]
        if len(ys) < 5: continue
        runs = np.split(ys, np.where(np.diff(ys) > 2)[0] + 1); r = max(runs, key=len)
        b_ = 100 + r[-1]
        dcol = np.diff(cv2.GaussianBlur(col.reshape(-1, 1), (1, 0), sigmaX=0.1, sigmaY=3).ravel())
        lvl = col[b_ - 3]; t_ = b_ - 3                          # mép trên vành: đi lên tới khi tối hơn 40 % mức vành
        while t_ > 100 and col[t_ - 1] > 0.4 * lvl: t_ -= 1
        lo = b_ + 300; sg = dcol[lo:1000]
        xs_l.append(x); bt.append(t_); bb.append(b_); wb.append(lo + int(np.argmin(sg)))
    xs_l = np.array(xs_l, np.float32)

    def robust_fit(xv, yv, deg=2):
        keep = np.ones(len(xv), bool)
        for _ in range(4):
            p = np.polyfit(xv[keep], yv[keep], deg); e = np.abs(np.polyval(p, xv) - yv)
            keep = e < max(4.0, 2.5 * np.median(e[keep]))
        return p, keep
    pbt, kbt = robust_fit(xs_l, np.array(bt, np.float32))
    pbb, kbb = robust_fit(xs_l, np.array(bb, np.float32))
    sel_w = xs_l <= 1640                                      # chân tường bên phải chìm vào bóng tối → chỉ đo tới 1640
    pwb, kwb = robust_fit(xs_l[sel_w], np.array(wb, np.float32)[sel_w])
    xe = 1640.0; ye, se = np.polyval(pwb, xe), np.polyval(np.polyder(pwb), xe)
    pwb_q = pwb
    def wall_bot(x):
        x = np.asarray(x, np.float64)
        return np.where(x <= xe, np.polyval(pwb_q, x), ye + se * (x - xe))   # quá 1640 kéo dài theo tiếp tuyến
    print('mép vành trên/dưới, chân tường tại x 1170/1500/1750:',
          [tuple(round(float(fn(x)), 1) for x in (1170, 1500, 1750)) for fn in (lambda x: np.polyval(pbt, x), lambda x: np.polyval(pbb, x), wall_bot)],
          'điểm giữ', kbt.sum(), kbb.sum(), kwb.sum(), '/', len(xs_l))
    # Mép vành đo TỪNG CỘT trên P0 (điểm cắt 50 % giữa mức vành và mức khán đài / tường, dưới 1 px) — đường cong khớp lệch 3–4 px
    # làm mép vành nhận hệ số sáng của tường (vệt sáng mảnh lúc loé). Ngoài x 1780 (tối) dùng đường khớp.
    gP1 = cv2.GaussianBlur(gP, (0, 0), 1.0)
    def edge_cross(col, a, b, lvl_hi, lvl_lo):
        mid = (lvl_hi + lvl_lo) / 2; seg = col[a:b]
        for i in range(len(seg) - 1):
            if (seg[i] - mid) * (seg[i + 1] - mid) <= 0 and seg[i] != seg[i + 1]:
                return a + i + (mid - seg[i]) / (seg[i + 1] - seg[i])
        return None
    ex = np.arange(1100, 1781)
    ebt, ebb = [], []
    for x in ex:
        col = gP1[:, x - 1:x + 2].mean(1)
        b0, t0_ = float(np.polyval(pbb, x)), float(np.polyval(pbt, x))
        lv = col[int((b0 + t0_) / 2)]
        bb_ = edge_cross(col, int(b0) - 6, int(b0) + 7, lv, col[int(b0) + 10])
        bt_ = edge_cross(col, int(t0_) - 8, int(t0_) + 7, col[int(t0_) - 12], lv)
        ebb.append(b0 if bb_ is None else bb_); ebt.append(t0_ if bt_ is None else bt_)
    ebb = cv2.GaussianBlur(np.array(ebb, np.float32).reshape(1, -1), (0, 0), sigmaX=1.5, sigmaY=0.1).ravel()
    ebt = cv2.GaussianBlur(np.array(ebt, np.float32).reshape(1, -1), (0, 0), sigmaX=1.5, sigmaY=0.1).ravel()
    def band_tb(x):
        if 1100 <= x <= 1780: return float(ebt[int(x) - 1100]), float(ebb[int(x) - 1100])
        return float(np.polyval(pbt, x)), float(np.polyval(pbb, x))
    def knots(x):
        t_, b_ = band_tb(x)
        return np.maximum.accumulate(np.array([0, t_, b_, float(wall_bot(x)), H - 1], np.float64))
    print('mép dưới vành đo từng cột tại 1170/1230/1500:', [round(band_tb(x)[1], 1) for x in (1170, 1230, 1500)])
    xs_ref = 1168
    kn_ref = knots(xs_ref)
    PX0 = 1100
    xr = np.arange(PX0, W, dtype=np.float32)
    yref = np.zeros((H, len(xr)), np.float32)
    for j, x in enumerate(xr):
        yref[:, j] = np.interp(Y, knots(x), kn_ref)
    # hàng thật của từng cột dải đo ứng với mỗi hàng chuẩn (để lấy trung vị theo toạ độ cong, không theo hàng thẳng)
    strip_rows = np.stack([np.interp(Y, kn_ref, knots(x)) for x in range(STRIP[0], STRIP[1])], 1).astype(np.float32)
    strip_cols_ = np.repeat(np.arange(STRIP[0], STRIP[1], dtype=np.float32)[None, :], H, 0)
    # ảnh kiểm tra mốc
    chk = np.clip(P0 * 2.5, 0, 255).astype(np.uint8)
    for fn, col in ((lambda x: np.polyval(pbt, x), (0, 0, 255)), (lambda x: np.polyval(pbb, x), (0, 255, 0)), (wall_bot, (255, 0, 0))):
        pts = np.array([[x, fn(x)] for x in range(1100, W, 8)], np.int32)
        cv2.polylines(chk, [pts], False, col, 2)
    cv2.polylines(chk, [R4[[1, 0, 2]].astype(np.int32)], False, (255, 255, 0), 1)
    tri = cv2.transform(R4[None], Wa)[0]
    cv2.polylines(chk, [tri[[1, 0, 2]].astype(np.int32)], False, (0, 255, 255), 1)
    cv2.imwrite(os.path.join(TMP, 'landmarks.jpg'), cv2.resize(chk[:, 1000:], None, fx=0.6, fy=0.6))

    strip_ok = cv2.remap((~r3_excl).astype(np.uint8), strip_cols_, strip_rows, cv2.INTER_NEAREST) > 0
    P0_strip = cv2.remap(P0, strip_cols_, strip_rows, cv2.INTER_LINEAR)
    band_px = cv2.dilate((gP[:, PX0:] > 105).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    band_px[:120] = False; band_px[600:] = False
    panel_hard = np.zeros((H, W), bool); panel_hard[:, PANEL_X:] = True

    def panel_fill(f):
        s = cv2.remap(f, strip_cols_, strip_rows, cv2.INTER_LINEAR)
        ratio = (s + 4) / (P0_strip + 4)
        ratio[~strip_ok] = np.nan
        g = np.nanmedian(ratio, axis=1)                       # H×3
        ok = np.isfinite(g[:, 0])
        for k in range(3): g[~ok, k] = np.interp(Y[~ok], Y[ok], g[ok, k])
        g = cv2.GaussianBlur(g.reshape(H, 1, 3).astype(np.float32), (1, 0), sigmaX=0.1, sigmaY=2.5)
        gimg = cv2.remap(g, np.zeros_like(yref), yref, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        out = f.copy()
        out[:, PX0:] = (P0[:, PX0:] + 4) * gimg - 4
        # vành trắng đã gần bão hoà, không sáng thêm khi loé: mép vành lệch 1–2 px với mốc → không để nhận hệ số của tường
        out[:, PX0:] = np.where(band_px[..., None], np.minimum(out[:, PX0:], P0[:, PX0:] * 1.04 + 3), out[:, PX0:])
        return out, g.reshape(H, 3)

    # ---------- lồng thẻ (như chodapthe-vang-v2) ----------
    # Vùng lấp = cả lòng lồng giữa song x≈556 và song x≈892, từ dưới mái lồng (+11 px) tới mép bục (y 777): đường ghép trùng cạnh thật
    # của lồng (song chắn / mái / bục) thay vì viền thẻ → không lộ hình thẻ. Bóng thẻ đổ dưới mũi thẻ cũng nằm trong vùng lấp.
    def roof(x):
        x = np.asarray(x, np.float64)
        return np.where(x < ROOF[1][0], ROOF[0][1] + (x - ROOF[0][0]) * (ROOF[1][1] - ROOF[0][1]) / (ROOF[1][0] - ROOF[0][0]),
                        ROOF[1][1] + (x - ROOF[1][0]) * (ROOF[2][1] - ROOF[1][1]) / (ROOF[2][0] - ROOF[1][0]))
    hx = np.arange(HOLE_X[0], HOLE_X[1] + 1, 4)
    poly = np.array([[x, roof(x) + 11] for x in hx] + [[HOLE_X[1], roof(HOLE_X[1]) + 11], [HOLE_X[1], HOLE_Y1], [HOLE_X[0], HOLE_Y1]], np.int32)
    hole = np.zeros((H, W), np.uint8); cv2.fillPoly(hole, [poly], 255)
    card_hard = hole > 0

    def rim_at(x):
        col = cv2.GaussianBlur(gmed[:, x - 1:x + 2], (1, 0), sigmaX=0.1, sigmaY=1.5).mean(1)[200:560]
        ys = np.where(col > RIM_THR)[0]
        runs = np.split(ys, np.where(np.diff(ys) > 2)[0] + 1); r = max(runs, key=len)
        return 200 + r[0], 200 + r[-1]
    rxs = np.array(list(range(240 + X0, 412 + X0, 6)) + list(range(814 + X0, 1000 + X0, 6)))
    rr = np.array([rim_at(x) for x in rxs], np.float32)
    top = np.polyval(np.polyfit(rxs, rr[:, 0], 2), np.arange(W)); bot = np.polyval(np.polyfit(rxs, rr[:, 1], 2), np.arange(W))
    print('vành trắng tại tâm thẻ', round(float(top[REF_X]), 1), round(float(bot[REF_X]), 1))

    def vmap(x, xref):
        t0_, b0, t1, b1 = top[x], bot[x], top[xref], bot[xref]
        return np.clip(np.where(Y < t0_, Y - t0_ + t1, np.where(Y > b0, Y - b0 + b1, t1 + (Y - t0_) * (b1 - t1) / max(b0 - t0_, 1))), 0, H - 1)
    mapsL = [vmap(REF_X, c) for c in LS]; mapsR = [vmap(REF_X, c) for c in RS]
    zx0, zx1 = min(int(CARD[:, 0].min()) - 12, 500), max(int(CARD[:, 0].max()) + 12, 905)
    tgt = [(x, vmap(x, REF_X)) for x in range(zx0, zx1)]
    xl, xr_ = (LS[0] + LS[-1]) / 2, (RS[0] + RS[-1]) / 2

    def background(f):
        def prof(cs, maps):
            return np.median(np.stack([np.stack([np.interp(m, Y, f[:, c, k]) for k in range(3)], 1) for c, m in zip(cs, maps)]), axis=0)
        PL, PR = prof(LS, mapsL), prof(RS, mapsR)
        out = f.copy()
        for x, m in tgt:
            t = min(1.0, max(0.0, (x - xl) / (xr_ - xl)))
            P = PL * (1 - t) + PR * t
            out[:, x] = np.stack([np.interp(m, Y, P[:, k]) for k in range(3)], 1)
        return out
    Bm = background(med)
    m0, m1 = MESH
    T = (gmed[:, m0:m1] + 3) / (cv2.cvtColor(np.clip(Bm[:, m0:m1], 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) + 3)
    T = T / np.median(T[300:740], axis=0, keepdims=True)
    for y in range(LAMP_ROWS[1], LAMP_ROWS[0] - 1, -1):        # hàng mẫu dính đèn khán đài → lấy hàng cách 2 chu kỳ dọc
        T[y] = T[y + MESH_PY2]
    # chu kỳ ngang chính xác: khớp lưới mẫu bên trái với lưới thật bên phải lồng (x 879–899) ở các hàng vành trắng
    gB = cv2.cvtColor(np.clip(Bm, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    TR = (gmed[396:448, 879:900] + 3) / (gB[396:448, 879:900] + 3)
    best = (-9, MESH_PX)
    for px in np.arange(17.70, 18.30, 0.01):
        u = (np.arange(879, 900) - m0) % px
        pred = np.stack([np.interp(u, np.arange(m1 - m0), T[y]) for y in range(396, 448)])
        cc = np.corrcoef(pred.ravel(), TR.ravel())[0, 1]
        if cc > best[0]: best = (cc, px)
    print('chu kỳ ngang lưới %.2f px (tương quan %.2f)' % (best[1], best[0]))
    u = (np.arange(W) - m0) % best[1]
    mesh = np.clip(np.stack([np.interp(u, np.arange(m1 - m0), T[y]) for y in range(H)]), 0.2, 1.5)[..., None].astype(np.float32)

    by0, by1, bx0, bx1 = 200, 800, 470, 940
    card_roi = (by0, by1 + 32, bx0, bx1)
    grain_ring = np.zeros((H, W), bool); grain_ring[300:760, 524:546] = True

    # Song chắn: thanh đục, phần sáng 2–3 px rồi phần tối bên phải; hơi nghiêng (phối cảnh). Mẫu từng hàng lấy ở song trái (x≈556)
    # và song phải (x≈892) — luôn thấy — nội suy theo vị trí, dán vào đúng tâm nghiêng của từng song trong lòng lồng.
    def bar_center(x_top, y):
        return x_top + (K_BAR[0] + (x_top - BAR_L) * (K_BAR[1] - K_BAR[0]) / (BAR_R - BAR_L)) * (y - BAR_Y0)
    DX = np.arange(-3, 6, dtype=np.float32)
    bar_alpha = np.array([0.25, 0.75, 1, 1, 1, 1, 1, 0.75, 0.25], np.float32)
    rows = np.arange(H, dtype=np.float32)

    def bar_template(f, x_top):
        ys = np.maximum(rows, float(roof(x_top)) + 10)
        cx = bar_center(x_top, ys)
        xs = (cx[:, None] + DX[None, :]).astype(np.float32)
        return cv2.remap(f, xs, np.repeat(ys[:, None], len(DX), 1).astype(np.float32), cv2.INTER_LINEAR)

    def strip_cols(y, side):                                 # dải lưới trống hai bên để đo chênh sáng từng hàng
        if side == 0:
            a, b = bar_center(BAR_L0, y) + 7, bar_center(BAR_L, y) - 5
        else:
            a, b = HOLE_X[1] - 6, bar_center(BAR_R, y) - 4
        return int(np.ceil(a)), int(np.floor(b))
    strips = [[strip_cols(y, s) for y in range(H)] for s in (0, 1)]

    # điểm neo cho trường chênh sáng: dải lưới hai bên (theo hàng) + dải khán đài ngay trên mái lồng (quầng đèn đỉnh lồng lúc loé)
    top_band = np.zeros((H, W), bool)
    for x in range(HOLE_X[0], HOLE_X[1] + 1):
        r0 = int(roof(x)); top_band[r0 - 14:r0 - 4, x] = True

    def pull_push(R, Wt, levels=7):
        RW, Ws = [R * Wt[..., None]], [Wt]
        for _ in range(levels):
            RW.append(cv2.pyrDown(RW[-1])); Ws.append(cv2.pyrDown(Ws[-1]))
        val = RW[-1] / (Ws[-1][..., None] + 1e-6)
        for i in range(levels - 1, -1, -1):
            sz = (RW[i].shape[1], RW[i].shape[0])
            up = cv2.pyrUp(val, dstsize=sz)
            w = np.clip(Ws[i] * 3, 0, 1)[..., None]
            val = w * (RW[i] / (Ws[i][..., None] + 1e-6)) + (1 - w) * up
        return val

    def fill_card(f):
        bg = background(f)
        model = bg * mesh
        fill = f.copy()
        fill[by0:by1, bx0:bx1] = model[by0:by1, bx0:bx1]
        # trường chênh sáng thật − mô hình: neo ở hai dải lưới (trung vị từng hàng, chia độ truyền lưới) và dải trên mái, nội suy 2D
        # bằng pull-push (không dùng làm mờ chuẩn hoá: giữa vùng trọng số ≈ 0 sẽ thành ống mờ).
        R = np.zeros((by1 - by0, bx1 - bx0, 3), np.float32); Wt = np.zeros((by1 - by0, bx1 - bx0), np.float32)
        for side in (0, 1):
            for y in range(by0, HOLE_Y1 + 1):
                a, b = strips[side][y]
                if b - a >= 3:
                    mm = max(float(np.median(mesh[y, a:b])), 0.3)
                    R[y - by0, a - bx0:b - bx0] = np.median(f[y, a:b] - model[y, a:b], axis=0) / mm
                    Wt[y - by0, a - bx0:b - bx0] = 1
        tb = top_band[by0:by1, bx0:bx1]
        dtop = cv2.medianBlur(np.clip(f[by0:by1, bx0:bx1] - bg[by0:by1, bx0:bx1] + 128, 0, 255).astype(np.uint8), 5).astype(np.float32) - 128
        R[tb] = dtop[tb]; Wt[tb] = 1
        Rf = cv2.GaussianBlur(pull_push(R, Wt), (0, 0), 3)
        fill[by0:by1, bx0:bx1] += Rf * mesh[by0:by1, bx0:bx1]
        TL, TRb = bar_template(f, BAR_L), bar_template(f, BAR_R)
        Rfull = np.zeros((H, W, 3), np.float32); Rfull[by0:by1, bx0:bx1] = Rf
        for xb in BARS:
            tb = (xb - BAR_L) / (BAR_R - BAR_L)
            prof = TL * (1 - tb) + TRb * tb
            for y in range(max(by0, int(roof(xb)) + 10), HOLE_Y1 + 1):
                c0 = bar_center(xb, y)
                xi = np.arange(int(np.floor(c0 + DX[0])), int(np.ceil(c0 + DX[-1])) + 1)
                d = xi - c0
                a = np.interp(d, DX, bar_alpha, left=0, right=0)[:, None]
                pv = np.stack([np.interp(d, DX, prof[y, :, k]) for k in range(3)], 1) + 0.6 * Rfull[y, xi]
                fill[y, xi] = fill[y, xi] * (1 - a) + pv * a
        return fill

    # ---------- tiêu đề + nhãn ----------
    fz = read_frames([BASE])[BASE]
    ty0, ty1, tx0, tx1 = TITLE_BOX
    dd = np.abs(fz[ty0:ty1, tx0:tx1] - P0[ty0:ty1, tx0:tx1]).max(2)
    tm = (dd > 14).astype(np.uint8)
    tm = cv2.morphologyEx(tm, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    title_hard = np.zeros((H, W), bool)
    title_hard[ty0:ty1, tx0:tx1] = cv2.dilate(tm, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))) > 0
    ys_, xs_ = np.where(title_hard)
    print('chữ tiêu đề: x %d–%d, y %d–%d' % (xs_.min(), xs_.max(), ys_.min(), ys_.max()))
    title_ring = (cv2.dilate(title_hard.astype(np.uint8), np.ones((21, 21), np.uint8)) > 0) & ~title_hard
    title_roi = (0, 200, 220, 760)

    ly0, ly1, lx0, lx1 = LABEL_BOX
    label_hard = np.zeros((H, W), bool); label_hard[ly0:ly1, lx0:lx1] = True
    label_ring = (cv2.dilate(label_hard.astype(np.uint8), np.ones((17, 17), np.uint8)) > 0) & ~label_hard
    label_roi = (0, 128, 0, 320)

    def clean(f):
        f = f.copy()
        # 1. khung thông tin
        pf, _ = panel_fill(f)
        # mũi tên R4 (cường độ theo L4 đối xứng) + R3 (theo phần R3 còn thấy)
        y0, y1, x0, x1 = L4_BOX
        fl, pl = f[y0:y1, x0:x1], P0[y0:y1, x0:x1]
        gl = np.median(((fl + 4) / (pl + 4))[~l4_on], axis=0)
        resid = fl - ((pl + 4) * gl - 4)
        s4 = float(np.clip((resid[l4_on] * GL4[l4_on]).sum() / ((GL4[l4_on] ** 2).sum() + 1e-6), 0, 1.5))
        y0, y1, x0, x1 = R3_VIS
        g3 = G3w[y0:y1, x0:x1]; sel = g3.max(2) > 4
        resid3 = f[y0:y1, x0:x1] - pf[y0:y1, x0:x1]
        s3 = float(np.clip((resid3[sel] * g3[sel]).sum() / ((g3[sel] ** 2).sum() + 1e-6), 0, 1.5)) if sel.any() else 0.0
        pf = pf + s4 * G4m + s3 * G3w
        f = blend_roi(f, pf, panel_hard, 1.5, (0, H, PX0, W))
        # 2. thẻ trong lồng
        fc = fill_card(f)
        fc = add_grain(f, fc, card_hard, grain_ring)
        f = blend_roi(f, fc, card_hard, 2.0, card_roi)
        # 3. tiêu đề
        ft = f.copy()
        ry0, ry1, rx0, rx1 = title_roi
        ft[ry0:ry1, rx0:rx1] = lab_shift(P0[ry0:ry1, rx0:rx1], f[title_ring], P0[title_ring])
        f = blend_roi(f, ft, title_hard, 1.5, title_roi, levels=5)
        # 4. nhãn 00+: vân cùng hàng dịch ngang
        fl_ = f.copy()
        src = f[:, lx0 + LABEL_SHIFT:lx1 + LABEL_SHIFT].copy()
        src_ring = np.roll(label_ring, LABEL_SHIFT, axis=1)
        fl_[:, lx0:lx1] = lab_shift(src, f[label_ring], f[src_ring])
        fl_ = add_grain(f, fl_, label_hard, label_ring)
        f = blend_roi(f, fl_, label_hard, 2.0, label_roi, levels=5)
        return np.clip(f, 0, 255), (s3, s4)

    print(f'chuẩn bị {time.time() - t0:.0f} s')
    if preview:
        pf = read_frames([BASE + p for p in (0, 48, 100, 288, 400, 590)])
        for p in (0, 48, 100, 288, 400, 590):
            img, s = clean(pf[BASE + p])
            print('pha', p, 's3/s4 %.2f/%.2f' % s)
            cv2.imwrite(os.path.join(TMP, f'prev_{p:03d}.png'), img.astype(np.uint8))
        return

    os.makedirs(FRAMES_DIR, exist_ok=True)
    c = cv2.VideoCapture(SRC); k = 0
    while k < BASE + PERIOD:
        ok, fr = c.read()
        if not ok: raise SystemExit('hết video sớm')
        p = k - BASE
        if p >= 0 and p % STEP == 0:
            img, s = clean(fr.astype(np.float32))
            cv2.imwrite(os.path.join(FRAMES_DIR, f'{p // STEP:04d}.png'), img.astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1])
            if p % 60 == 0: print(f'pha {p} s3/s4 {s[0]:.2f}/{s[1]:.2f}  {time.time() - t0:.0f} s', flush=True)
        k += 1
    c.release()
    encode()
    print(f'xong {time.time() - t0:.0f} s')


def encode():
    import imageio_ffmpeg
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    total = int(cv2.VideoCapture(SRC).get(cv2.CAP_PROP_FRAME_COUNT)) // STEP   # 856 khung 60 hình/giây = 14,27 s
    n = PERIOD // STEP
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    cmd = [ff, '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(120 // STEP), '-i', '-',
           '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', OUT]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    for j in range(total):
        pr.stdin.write(cv2.imread(os.path.join(FRAMES_DIR, f'{j % n:04d}.png')).tobytes())
    pr.stdin.close(); pr.wait()
    print('ghi', OUT, f'{os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    if '--encode' in sys.argv: encode()
    else: main()
