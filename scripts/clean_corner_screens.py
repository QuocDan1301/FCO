"""Xoá màn hình jumbotron trên khán đài ở góc trên của các video nâng cấp (người dùng 2026-11-29, quy trình "batch corner fix").

Cấu hình từng video ở CONFIG (đa giác chuẩn hoá 0–1: màn hình + viền màu + dải LED nhấp nháy trên nó). Không dùng delogo / làm mờ hộp /
cv2.inpaint:
  1. Nền tĩnh M = trung vị theo thời gian trên vùng vá (máy quay đứng yên; video có máy quay chuyển động thì bật 'track': dò dịch chuyển
     bằng cv2.findTransformECC trên vùng nền sạch 'track_box', làm mượt theo thời gian, rồi dời mặt nạ + mảng vá theo).
  2. Dựng mảng nền tối: dải mái tối ngay TRÊN màn hình và dải khán đài ngay DƯỚI (làm mượt ngang), nội suy dọc theo đường cong
     (phần lớn là mái tối, đoạn cuối mới sang dải dưới), tối dần nhẹ về phía mép trên khung.
  3. Mỗi khung: lệch sáng / ám màu CIELAB đo trên dải tham chiếu sát mảng vá (khung so với M) → cộng vào mảng vá.
  4. Hạt nhiễu theo thời gian: độ lệch chuẩn (khung − M) trên dải tham chiếu.
  5. Trộn Laplacian pyramid 5 tầng với mặt nạ mềm (nới vài px để nuốt quầng sáng viền).
  6. Mã hoá giữ đúng định dạng (.mp4 libx264 crf 18 / .webm libvpx-vp9 crf 24), không tiếng (KEEP_AUDIO = False).
Chạy: python -I scripts/clean_corner_screens.py <thư mục video> <thư mục ra> <tên-file> [--verify <thư mục kiểm tra>]
"""
import os, subprocess, sys
import cv2
import numpy as np

KEEP_AUDIO = False
LEVELS = 5


def P(x, y, w, h):
    return (x / w, y / h)


CONFIG = {
    'bg-upgrade-clean.mp4': dict(corners=[
        dict(poly=[P(1186, 12, 2058, 1080), P(1474, 12, 2058, 1080), P(1474, 124, 2058, 1080), P(1186, 128, 2058, 1080)],
             dilate=6, feather=5, top_rows=(-10, -3), bot_rows=(6, 12), bottom_share=.3),
    ]),
    # Máy quay chéo, đứng yên: màn hình trên khán đài phía trên bên phải (x 1095–1470) kèm dải LED đỏ / xanh chạy đè cả giàn thép
    # bên phải; góc trên trái không có màn hình.
    'chodapthe-v7.webm': dict(corners=[
        dict(poly=[P(1095, 18, 1872, 1080), P(1472, 6, 1872, 1080), P(1472, 112, 1872, 1080), P(1300, 128, 1872, 1080), P(1095, 138, 1872, 1080)],
             dilate=6, feather=5, top_rows=(-8, -2), bot_rows=(5, 11), bottom_share=.3),
    ]),
    # Mức bạc / vàng: cùng góc máy, màn hình cùng chỗ (viền tím x 1100–1380), không có dải LED đè giàn thép bên phải → giữ giàn thép.
    'chodapthe-bac-v2.webm': dict(corners=[
        dict(poly=[P(1092, 14, 1872, 1080), P(1386, 8, 1872, 1080), P(1386, 116, 1872, 1080), P(1150, 126, 1872, 1080), P(1092, 104, 1872, 1080)],
             dilate=6, feather=5, top_rows=(-8, -2), bot_rows=(5, 11), bottom_share=.3),
    ]),
    'chodapthe-vang-v2.webm': dict(corners=[
        dict(poly=[P(1092, 14, 1872, 1080), P(1386, 8, 1872, 1080), P(1386, 116, 1872, 1080), P(1150, 126, 1872, 1080), P(1092, 104, 1872, 1080)],
             dilate=6, feather=5, top_rows=(-8, -2), bot_rows=(5, 11), bottom_share=.3),
    ]),
    'chodapthe-bk-v2.webm': dict(corners=[
        dict(poly=[P(1092, 14, 1872, 1080), P(1386, 8, 1872, 1080), P(1386, 116, 1872, 1080), P(1150, 126, 1872, 1080), P(1092, 104, 1872, 1080)],
             dilate=6, feather=5, top_rows=(-8, -2), bot_rows=(5, 11), bottom_share=.3),
    ]),
}
# Máy quay chuyển động (lia từ góc chéo sang thẳng rồi nghiêng dần): dò phép biến đổi phối cảnh ORB + RANSAC giữa các khung (phần khán
# đài phía trên), nối về khung tham chiếu (cuối video − 5); đa giác hai màn hình ở khung tham chiếu (px, được vượt mép khung vì lúc
# góc chéo cả màn hình nằm trong hình). Mỗi khung tự dựng nền vá từ chính khung đó (nền trung vị không dùng được khi máy quay chạy).
DAPTHE = dict(homography=True, ref_from_end=5, dilate=6, feather=5, polys=[
    [(-120, 120), (256, 122), (256, 214), (150, 236), (-120, 236)],          # màn hình trái (khung tham chiếu; mép phải gồm cả quầng sáng viền)
    [(1616, 126), (1992, 124), (1992, 238), (1720, 238), (1616, 214)],       # màn hình phải
])
for _n in ('dapthe-v2.webm', 'dapthe-bac-v1.webm', 'dapthe-vang-v1.webm', 'dapthe-bk-v1.webm'):
    CONFIG[_n] = DAPTHE
# Video kết quả lên cấp (kqlen-*): nối tiếp cuối dapthe, máy quay lùi nhanh vài khung đầu (ECC) rồi nhích / phóng nhẹ (ORB, phần khán đài
# phía trên — track_top); hình đã lật gương (nửa phải = gương nửa trái) nên chỉ dò màn hình trái, màn hình phải lấy đối xứng (mirror).
# Đa giác ở khung tham chiếu (cuối − 5): màn hình trái x −60…248 kèm thanh viền tím, màn hình phải đối xứng qua giữa khung (1871 − x).
_KQL = [(-60, 66), (248, 74), (248, 158), (196, 168), (110, 170), (0, 154), (-60, 150)]
KQLEN = dict(homography=True, mirror=True, steady=True, transient_from=6, track_top=330, ecc=12, reach=4, min_inl=20, ref_from_end=5, dilate=6, feather=5,
             polys=[_KQL, [(1871 - x, y) for x, y in _KQL]])
for _n in ('kqlen-v12.webm', 'kqlen-bac-v2.webm', 'kqlen-vang-v1.webm', 'kqlen-bk-v1.webm', 'kqlen-v14.webm'):   # v14: bản quay mới 2026-11-30 (clean-kqlen-video-v14.py)
    CONFIG[_n] = KQLEN
# Video thẻ rớt (kqrot-*): khung đầu nối cuối dapthe, máy quay lùi về đúng tư thế cuối kqlen rồi đứng yên hẳn → dùng chung KQLEN.
for _n in ('kqrot-v1.webm', 'kqrot-bac-v1.webm', 'kqrot-vang-v1.webm', 'kqrot-bk-v1.webm'):
    CONFIG[_n] = KQLEN
# Video ăn mừng (ket-*, 1248×720 = kqlen thu nhỏ 2/3, nối sau kqlen, tự lặp): cùng sân khấu, máy quay chỉ đung đưa nhẹ → so thẳng mọi
# khung với khung tham chiếu (direct); đa giác = KQLEN × 2/3.
_KET = [(-40, 44), (165, 49), (165, 105), (131, 112), (73, 113), (0, 103), (-40, 100)]
KET = dict(homography=True, mirror=True, steady=True, transient_from=0, track_top=220, ecc=0, reach=4, min_inl=20, direct=10 ** 6,
           ref_from_end=5, dilate=4, feather=4, polys=[_KET, [(1247 - x, y) for x, y in _KET]])
KET['wall_robust'] = 12
for _n in ('ket-v2.webm', 'ket-bac-v1.webm', 'ket-vang-v1.webm', 'ket-bk-v1.webm'):
    CONFIG[_n] = KET
# Video khôi phục (khoiphuc-v14.webm, 1248×720 từ scripts/clean-khoiphuc-video-v14.py, người dùng 2026-11-30): cùng sân khấu / cỡ như ket,
# máy quay chỉ nghiêng nhẹ, đoạn lặp cuối đứng yên → dùng chung KET. Không cộng lại vật sáng thoáng qua: logo tròn trên màn hình nhấp nháy
# bị coi là hạt sáng nên hiện lại thành vòng hồng; pháo của video này không bay qua góc màn hình.
CONFIG['khoiphuc-v14.webm'] = dict(KET, transient_from=10 ** 6)
CONFIG['ketkhoiphuc-v1.webm'] = dict(KET, transient_from=10 ** 6)
CONFIG['khoiphuc-bac-v1.webm'] = dict(KET, transient_from=10 ** 6)
CONFIG['khoiphuc-bac-v1-fixed.webm'] = dict(KET, transient_from=10 ** 6)
CONFIG['ketkhoiphuc-bac-v1.webm'] = dict(KET, transient_from=10 ** 6)
CONFIG['khoiphuc-vang-v1.webm'] = dict(KET, transient_from=10 ** 6)   # khôi phục mức vàng (clean-khoiphuc-video-bac.py --vang)
CONFIG['ketkhoiphuc-vang-v1.webm'] = dict(KET, transient_from=10 ** 6)
CONFIG['khoiphuc-bk-v1.webm'] = dict(KET, transient_from=10 ** 6)   # khôi phục mức bạch kim (clean-khoiphuc-video-bac.py --bk)
CONFIG['ketkhoiphuc-bk-v1.webm'] = dict(KET, transient_from=10 ** 6)
CONFIG['khoiphuc-v15.webm'] = dict(KET, transient_from=10 ** 6)   # mức đồng kiểu buồng bảo vệ (clean-khoiphuc-video-v14.py --chamber)
CONFIG['ketkhoiphuc-v2.webm'] = dict(KET, transient_from=10 ** 6)   # (clean-ketkhoiphuc-video.py --chamber)   # ăn mừng sau khôi phục mức bạc (clean-khoiphuc-video-bac.py --ket)   # bản buồng bảo vệ (--chamber)   # khôi phục mức bạc (scripts/clean-khoiphuc-video-bac.py)   # ăn mừng sau khôi phục (scripts/clean-ketkhoiphuc-video.py), cùng sân khấu
# Bạc: khói trắng + nhiều tia đèn (màn hình p99,9 ≈ 131); vàng: quả cầu lửa trùm góc màn hình (màn hình p99,9 ≈ 118).
CONFIG['ket-bac-v1.webm'] = dict(KET, keep_fg=(150, 17, 138), erode=3, bright_hole=False)
CONFIG['ket-vang-v1.webm'] = dict(KET, keep_fg=(150, 17, 126), wall_fixed=(54., .6))   # mép trên tường be: (0,53) (100,113) (200,177)
# Mức bạc: khói trắng lớn trùm lên góc màn hình nhiều khung liền → giữ khói (keep_fg: ngưỡng xám, cỡ mở hình loại tia đèn mảnh).
CONFIG['kqlen-bac-v2.webm'] = dict(KQLEN, keep_fg=(132, 25, 122), erode=5, bright_hole=False)   # khói xám 140–210 (khói mờ cuối video ~142); màn hình p99,9 ≈ 124


def ffmpeg_exe():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return 'ffmpeg'


def read_frames(path):
    c = cv2.VideoCapture(path); fps = c.get(cv2.CAP_PROP_FPS); frames = []
    while True:
        ok, f = c.read()
        if not ok: break
        frames.append(f)
    return frames, fps


def lap_blend(a, b, m, levels=LEVELS):
    """Trộn Laplacian pyramid: a ở chỗ m = 1, b ở chỗ m = 0 (a, b float32 HxWx3; m HxW)."""
    ga, gb, gm = [a], [b], [m]
    for _ in range(levels):
        ga.append(cv2.pyrDown(ga[-1])); gb.append(cv2.pyrDown(gb[-1])); gm.append(cv2.pyrDown(gm[-1]))
    out = ga[-1] * gm[-1][..., None] + gb[-1] * (1 - gm[-1][..., None])
    for i in range(levels - 1, -1, -1):
        size = (ga[i].shape[1], ga[i].shape[0])
        la = ga[i] - cv2.pyrUp(ga[i + 1], dstsize=size); lb = gb[i] - cv2.pyrUp(gb[i + 1], dstsize=size)
        mm = gm[i][..., None]
        out = cv2.pyrUp(out, dstsize=size) + la * mm + lb * (1 - mm)
    return out


def to_lab(bgr):
    """BGR 0–255 (float) → CIELAB số thực (L 0–100), tránh vân do làm tròn 8 bit."""
    return cv2.cvtColor((np.asarray(bgr, np.float32) / 255).clip(0, 1), cv2.COLOR_BGR2LAB)


def from_lab(lab):
    return cv2.cvtColor(np.asarray(lab, np.float32), cv2.COLOR_LAB2BGR) * 255


def harmonic_fill(img, hole, iters=(400, 300, 200)):
    """Lấp vùng hole (bool HxW) của img (HxWxC float) bằng nghiệm phương trình Laplace, biên = giá trị ngoài vùng; giải thô → mịn."""
    img = img.astype(np.float32)
    shapes = [hole.shape]
    while min(shapes[-1]) > 24 and len(shapes) < 4: shapes.append(((shapes[-1][0] + 1) // 2, (shapes[-1][1] + 1) // 2))
    sol = None
    k = np.float32([[0, .25, 0], [.25, 0, .25], [0, .25, 0]])
    for lvl in range(len(shapes) - 1, -1, -1):
        h, w = shapes[lvl]
        im = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA); ho = cv2.resize(hole.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST) > 0
        if lvl < len(shapes) - 1: ho = cv2.dilate(ho.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        cur = im.copy()
        if sol is None:
            mean = im[~ho].mean(0) if (~ho).any() else im.mean((0, 1)); cur[ho] = mean
        else:
            cur[ho] = cv2.resize(sol, (w, h), interpolation=cv2.INTER_LINEAR)[ho]
        for _ in range(iters[min(lvl, len(iters) - 1)]):
            nb = cv2.filter2D(cur, -1, k, borderType=cv2.BORDER_REPLICATE)
            cur[ho] = nb[ho]
        sol = cur
    return sol


def track_offsets(frames, box):
    """Dịch chuyển (dx, dy) từng khung so với khung 0 trên vùng nền sạch box = (x0, y0, x1, y1): ECC tịnh tiến + làm mượt."""
    x0, y0, x1, y1 = box
    ref = cv2.cvtColor(frames[0][y0:y1, x0:x1], cv2.COLOR_BGR2GRAY).astype(np.float32)
    d = []; warp = np.eye(2, 3, dtype=np.float32)
    for f in frames:
        g = cv2.cvtColor(f[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY).astype(np.float32)
        try:
            _, warp = cv2.findTransformECC(ref, g, warp, cv2.MOTION_TRANSLATION, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 50, 1e-4), None, 5)
        except cv2.error:
            pass
        d.append((float(warp[0, 2]), float(warp[1, 2])))
    d = np.array(d); k = np.ones(5) / 5
    return np.stack([np.convolve(np.pad(d[:, i], 2, mode='edge'), k, 'valid') for i in range(2)], 1)


def build(frames, cfg):
    h, w = frames[0].shape[:2]
    step = max(1, len(frames) // 150)
    jobs = []
    for c in cfg['corners']:
        poly = np.array([(x * w, y * h) for x, y in c['poly']], np.float32)
        px0, py0 = poly.min(0); px1, py1 = poly.max(0)
        pad = 48
        X0 = max(0, int(px0) - pad); Y0 = max(0, int(py0) - pad); X1 = min(w, int(px1) + pad); Y1 = min(h, int(py1) + pad)
        X1 = X0 + (X1 - X0) // 32 * 32; Y1 = Y0 + max(32, (Y1 - Y0) // 32 * 32)
        M = np.median(np.stack([f[Y0:Y1, X0:X1] for f in frames[::step]]), 0).astype(np.float32)   # nền tĩnh trên vùng vá
        mask = np.zeros((Y1 - Y0, X1 - X0), np.uint8)
        cv2.fillPoly(mask, [np.round(poly - [X0, Y0]).astype(np.int32)], 255)
        if c['dilate']: mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * c['dilate'] + 1,) * 2))
        hard = mask > 0
        soft = np.maximum(cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), c['feather']), hard * 1.0)
        cols = np.arange(X1 - X0); on = hard.any(0)
        top = np.array([np.argmax(hard[:, x]) if on[x] else 0 for x in cols])
        bot = np.array([len(hard) - 1 - np.argmax(hard[::-1, x]) if on[x] else 0 for x in cols])
        lab = to_lab(M)
        # biên cho nội suy điều hoà: nền lọc min 9×9 → bỏ thanh giàn thép sáng / đèn xanh mảnh, không kéo màu vào trong
        lab_er = to_lab(cv2.erode(M, np.ones((9, 9), np.uint8)))
        tr0, tr1 = c['top_rows']; br0, br1 = c['bot_rows']
        L = len(lab)
        T = np.zeros((len(cols), 3), np.float32); B = np.zeros_like(T)
        okT = np.zeros(len(cols), bool); okB = np.zeros(len(cols), bool)
        for x in cols[on]:
            a, b = max(0, top[x] + tr0), top[x] + tr1                 # dải mái ngay trên (cần ≥ 2 hàng thật)
            if b - a >= 2: T[x] = lab[a:b, x].mean(0); okT[x] = True
            a, b = bot[x] + br0, min(L, bot[x] + br1)                 # dải ngay dưới
            if b - a >= 2: B[x] = lab[a:b, x].mean(0); okB[x] = True
        for A, ok in ((T, okT), (B, okB)):                             # cột thiếu (màn hình chạm mép khung) lấy theo cột gần nhất
            if not ok.any(): raise SystemExit('Không có dải tham chiếu ' + ('trên' if A is T else 'dưới'))
            idx = np.nonzero(ok)[0]
            for ch in range(3): A[~ok, ch] = np.interp(cols[~ok], idx, A[idx, ch])
        T = cv2.GaussianBlur(T[None], (0, 0), sigmaX=18, sigmaY=.1)[0]; B = cv2.GaussianBlur(B[None], (0, 0), sigmaX=18, sigmaY=.1)[0]
        yy = np.arange(Y1 - Y0)[:, None]
        t = np.clip((yy - top[None]) / np.maximum(1, bot - top)[None], 0, 1)
        s0 = 1 - c['bottom_share']
        t = np.clip((t - s0) / c['bottom_share'], 0, 1); t = t * t * (3 - 2 * t)
        patch_lab = T[None] * (1 - t[..., None]) + B[None] * t[..., None]
        # Nội suy điều hoà (phương trình Laplace, biên = nền tĩnh ngay ngoài mặt nạ ở cả 4 phía) → khớp mép trái / phải / trên / dưới,
        # không lộ khung chữ nhật; trộn với nội suy dọc theo 'vertical_mix' để giữ dải mái tối và dải khán đài.
        harm = harmonic_fill(lab_er, hard)
        vm = c.get('vertical_mix', .35)
        patch_lab = harm * (1 - vm) + patch_lab * vm
        patch_lab[..., 0] *= (c.get('top_dark', .85) + (1 - c.get('top_dark', .85)) * np.clip((yy + Y0) / max(1., float(py1)), 0, 1))
        patch = from_lab(patch_lab)
        ring = (cv2.dilate(mask, np.ones((25, 25), np.uint8)) > 0) & (soft < .02)
        sample = range(0, len(frames), max(1, len(frames) // 30))
        grain = float(np.std(np.concatenate([frames[i][Y0:Y1, X0:X1].astype(np.float32)[ring] - M[ring] for i in sample])))
        ref_lab = lab[ring].mean(0)
        jobs.append(dict(box=(X0, Y0, X1, Y1), soft=soft, hard=hard, patch=patch, ring=ring, ref_lab=ref_lab, grain=grain))
    return jobs


def clean_frame(f, jobs, rng, off=(0., 0.)):
    f = f.copy()
    for j in jobs:
        X0, Y0, X1, Y1 = j['box']
        soft, patch = j['soft'], j['patch']
        if off != (0., 0.):
            A = np.float32([[1, 0, off[0]], [0, 1, off[1]]]); size = soft.shape[::-1]
            soft = cv2.warpAffine(soft, A, size, borderMode=cv2.BORDER_REPLICATE); patch = cv2.warpAffine(patch, A, size, borderMode=cv2.BORDER_REPLICATE)
        roi = f[Y0:Y1, X0:X1].astype(np.float32)
        lab = to_lab(roi)
        delta = lab[j['ring']].mean(0) - j['ref_lab']
        p = from_lab(to_lab(patch) + delta)
        if j['grain'] > 0:
            n = cv2.GaussianBlur(rng.standard_normal(p.shape[:2]).astype(np.float32), (0, 0), .7)
            p += (n * (j['grain'] / max(1e-3, float(n.std()))))[..., None]
        hard = j['hard'] if off == (0., 0.) else soft > .5
        base = np.where(hard[..., None], p, roi)                       # tô trước: tầng thô của pyramid không còn ánh màn hình
        f[Y0:Y1, X0:X1] = np.clip(lap_blend(p, base, soft), 0, 255).astype(np.uint8)
    return f


def ecc_grays(frames, top, cols, scale=.5):
    """Ảnh xám thu nhỏ (phần trên, dải cột) cho ECC + ma trận đổi toạ độ khung → ảnh nhỏ."""
    x0, x1 = cols if cols is not None else (0, frames[0].shape[1])
    g = [cv2.GaussianBlur(cv2.cvtColor(cv2.resize(f[:top, x0:x1], None, fx=scale, fy=scale), cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.5)
         for f in frames]
    M = np.array([[scale, 0, -x0 * scale], [0, scale, 0], [0, 0, 1.]])
    return g, M


def ecc_pair(ga, gb, M):
    """Biến đổi toạ độ khung a → khung b bằng ECC (khớp cường độ cả vùng, chịu được nhoè khi máy quay chạy nhanh). Trả (H, cc)."""
    w = np.eye(3, dtype=np.float32)
    try:
        cc, w = cv2.findTransformECC(ga, gb, w, cv2.MOTION_HOMOGRAPHY, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
    except cv2.error:
        return None, -1.
    return np.linalg.inv(M) @ w.astype(np.float64) @ M, float(cc)


def homographies(frames, ref, top=420, cols=None, reach=1, min_inl=0, ecc=0, direct=60):
    """H[k]: toạ độ khung ref → khung k. ORB trên phần khán đài phía trên (CLAHE), RANSAC, nối chuỗi; khung gần ref so thẳng.
    cols = (x0, x1): chỉ lấy điểm trong dải cột đó (video lật gương: mỗi nửa chuyển động riêng).
    reach > 1: mỗi khung so với 1…reach khung đã biết phía ref, lấy cặp nhiều điểm khớp nhất (máy quay giật / mờ nhoè ở vài khung).
    min_inl: ít điểm khớp hơn thì coi như đứng yên (giữ biến đổi khung bên cạnh) — khung chớp trắng.
    direct: khung cách ref ít hơn chừng này thì so thẳng với ref (đủ điểm khớp) — video dài máy quay gần đứng yên nên so thẳng hết
    cho khỏi trôi tích luỹ.
    ecc = N: N khung đầu nối bằng ECC (cc ≥ .8) thay ORB — kqlen: máy quay lùi nhanh, hình nhoè ở các khung đầu làm ORB khớp sai;
    ECC nối dài cả video thì trôi khi khói / tia đèn bay ngang nên chỉ dùng cho đoạn đầu."""
    orb = cv2.ORB_create(5000, fastThreshold=8); mask = np.zeros(frames[0].shape[:2], np.uint8); mask[:top] = 255
    if cols is not None: mask[:, :cols[0]] = 0; mask[:, cols[1]:] = 0
    clahe = cv2.createCLAHE(3, (8, 8))
    feats = [orb.detectAndCompute(clahe.apply(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)), mask) for f in frames]
    bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)

    def H(a, b):
        (ka, da), (kb, db) = feats[a], feats[b]
        if da is None or db is None: return None, 0
        m = bf.match(da, db)
        if len(m) < 12: return None, len(m)
        pa = np.float32([ka[x.queryIdx].pt for x in m]); pb = np.float32([kb[x.trainIdx].pt for x in m])
        h, inl = cv2.findHomography(pa, pb, cv2.RANSAC, 3.0)
        return h, int(inl.sum()) if inl is not None else 0
    n = len(frames); Hs = [None] * n; Hs[ref] = np.eye(3); weak = []
    if ecc: eg, eM = ecc_grays(frames, top, cols)
    for k in list(range(ref + 1, n)) + list(range(ref - 1, -1, -1)):
        step = -1 if k > ref else 1
        best = None
        for j in range(1, reach + 1):
            prev = k + step * j
            if not (0 <= prev < n) or Hs[prev] is None or (prev - ref) * (k - ref) < 0: break
            h, ni = H(prev, k)
            if best is None or ni > best[2]: best = (prev, h, ni)
        prev, h, ni = best
        if ecc and k < ecc and k < ref:
            he, cc = ecc_pair(eg[k + step], eg[k], eM)
            if he is not None and cc >= .8: prev, h, ni = k + step, he, max(ni, 40)
        if h is None or ni < min_inl: h = np.eye(3); prev = k + step
        if ni < 40: weak.append((k, ni))
        Hs[k] = h @ Hs[prev]
        if abs(k - ref) < direct:
            hd, nd = H(ref, k)
            if hd is not None and nd > 80: Hs[k] = hd
    return Hs, weak


WALL_B = np.arange(.15, .9, .025)


def wall_line(gray):
    """Mép trên tường sân khấu ở góc trái (ảnh xám, toạ độ khung): y = a + b·x, tối phía trên / sáng phía dưới. Trả (điểm, a, b)."""
    g = gray[:380, :420].astype(np.float32)
    c = np.cumsum(np.vstack([np.zeros((1, g.shape[1]), np.float32), g]), 0); ys = np.arange(g.shape[0])

    def mean(y0, y1):
        a = np.clip(ys + y0, 0, g.shape[0]); b = np.clip(ys + y1, 0, g.shape[0])
        return (c[b] - c[a]) / np.maximum(1, (b - a))[:, None]
    E = mean(1, 6) - mean(-9, -3)
    xs = np.arange(0, 400, 2); As = np.arange(20, 330); best = (-1e9, 0., 0.)
    for b in WALL_B:
        yy = (As[:, None] + b * xs[None]).round().astype(int); ok = yy < E.shape[0] - 6
        v = np.where(ok, E[np.clip(yy, 0, E.shape[0] - 1), xs[None]], 0).sum(1) / np.maximum(ok.sum(1), 1) * np.minimum(1, ok.sum(1) / 80)
        i = int(v.argmax())
        if v[i] > best[0]: best = (float(v[i]), float(As[i]), float(b))
    return best


def wall_lines(frames, min_score=30, robust=0):
    """Mép tường hai góc từng khung: [(a, b) hoặc None] cho bên trái và bên phải (bên phải tính trên ảnh lật), làm mượt trung vị 5."""
    out = []
    for flip in (False, True):
        raw = []
        for f in frames:
            g = cv2.cvtColor(cv2.flip(f, 1) if flip else f, cv2.COLOR_BGR2GRAY)
            raw.append(wall_line(g))
        sc = np.array([r[0] for r in raw]); A = np.array([r[1] for r in raw]); B = np.array([r[2] for r in raw]); n = len(raw)
        if robust:
            # Máy quay gần đứng yên (ket): mép tường gần như cố định — bỏ đường lệch xa trung vị cả video (> robust px ở x = 0 / 300,
            # vd. mép tia đèn), khung không dò được lấy khung hợp lệ gần nhất → tường không chớp mất / hiện lại.
            ok = sc >= min_score
            if ok.any():
                y0, y3 = A, A + 300 * B; m0, m3 = np.median(y0[ok]), np.median(y3[ok])
                acc = ok & (np.abs(y0 - m0) <= robust) & (np.abs(y3 - m3) <= robust)
                idx = np.flatnonzero(acc)
                res = []
                for k in range(n):
                    if not len(idx): res.append(None); continue
                    near = idx[np.abs(idx - k) <= 2] if acc[k] else idx[[int(np.abs(idx - k).argmin())]]
                    res.append((float(np.median(A[near])), float(np.median(B[near]))))
                out.append(res); continue
        res = []
        for k in range(n):
            lo, hi = max(0, k - 2), min(n, k + 3); ok = sc[lo:hi] >= min_score
            res.append((float(np.median(A[lo:hi][ok])), float(np.median(B[lo:hi][ok]))) if sc[k] >= min_score and ok.sum() >= 2 else None)
        out.append(res)
    return out


def mapped_polys(Hs, polys):
    """Đa giác ở từng khung, làm mượt theo thời gian (trung vị 5 rồi trung bình 3) cho khỏi rung."""
    out = []
    for p in polys:
        q = np.stack([cv2.perspectiveTransform(np.float32(p)[None], h)[0] for h in Hs])          # (n, đỉnh, 2)
        k = np.pad(q, ((2, 2), (0, 0), (0, 0)), mode='edge'); q = np.stack([np.median(k[i:i + 5], 0) for i in range(len(q))])
        k = np.pad(q, ((1, 1), (0, 0), (0, 0)), mode='edge'); q = (k[:-2] + k[1:-1] + k[2:]) / 3
        out.append(q)
    return out


def steady_tops(frames, Hs, top=420, radius=2):
    """Phần trên mỗi khung = trung vị các khung lân cận (±radius) đã căn về khung đó bằng H (hình lật gương: nửa phải căn bằng
    phép đối xứng của H trái). Dùng làm biên cho nội suy: hạt pháo giấy / tia lửa bay ngang chỉ ở 1–2 khung nên bị trung vị loại."""
    n = len(frames); h, w = frames[0].shape[:2]; F = np.array([[-1, 0, w - 1], [0, 1, 0], [0, 0, 1.]])
    tops = [f[:top] for f in frames]; flips = [np.ascontiguousarray(t[:, ::-1]) for t in tops]; out = []
    for k in range(n):
        L, R = [], []
        for j in range(max(0, k - radius), min(n, k + radius + 1)):
            M = Hs[k] @ np.linalg.inv(Hs[j])
            L.append(cv2.warpPerspective(tops[j], M, (w, top), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE))
            R.append(cv2.warpPerspective(flips[j], M, (w, top), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[:, ::-1])
        m = np.median(np.stack(L), 0); mr = np.median(np.stack(R), 0)
        m[:, w // 2:] = mr[:, w // 2:]
        out.append(np.clip(np.round(m), 0, 255).astype(np.uint8))                                # 8 bit: đỡ RAM (video dài)
    return out


def clean_tracked_frame(f, polys_k, cfg, rng, walls_k=(None, None), steady=None, k=0):
    """Vá một khung: với mỗi đa giác (toạ độ khung) — nền điều hoà từ chính khung (biên lọc min, bỏ điểm sáng như mép tường),
    tối dần nhẹ về mép trên, hạt nhiễu theo dải quanh, tô trước rồi trộn Laplacian pyramid."""
    h, w = f.shape[:2]; f = f.copy()
    for q in polys_k:
        x0, y0 = q.min(0); x1, y1 = q.max(0)
        if x1 < 0 or y1 < 0 or x0 >= w or y0 >= h: continue
        pad = 48
        X0 = int(max(0, x0 - pad)); Y0 = int(max(0, y0 - pad)); X1 = int(min(w, x1 + pad)); Y1 = int(min(h, y1 + pad))
        if X1 - X0 < 16 or Y1 - Y0 < 16: continue
        roi = f[Y0:Y1, X0:X1].astype(np.float32)
        if roi.mean() > 200: continue                                                         # khung chớp trắng: không có màn hình để xoá
        src = steady[Y0:Y1, X0:X1].astype(np.float32) if steady is not None and Y1 <= steady.shape[0] else roi     # nguồn biên nội suy
        mask = np.zeros(roi.shape[:2], np.uint8)
        cv2.fillPoly(mask, [np.round(q - [X0, Y0]).astype(np.int32)], 255)
        if not mask.any(): continue
        if cfg['dilate']: mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * cfg['dilate'] + 1,) * 2))
        # Tường sân khấu đứng trước màn hình (mức vàng tường cao, che nửa dưới bên trái): chỉ khi đa giác chạm mép khung phía đó
        # (góc quay thẳng) — giữ nguyên mọi điểm từ mép trên tường trở xuống.
        side = 0 if (x0 + x1) / 2 < w / 2 else 1
        wl = walls_k[side]
        keep_wall = np.zeros(mask.shape, np.float32)
        if wl is not None and ((side == 0 and x0 < 4) or (side == 1 and x1 > w - 5)):
            a, b = wl
            xx = np.arange(X0, X1)[None, :].astype(np.float32); xs = xx if side == 0 else (w - 1 - xx)
            yy0 = np.arange(Y0, Y1)[:, None].astype(np.float32)
            keep_wall = np.clip((yy0 - (a + b * xs - 3)) / 3., 0, 1)                                # 1 = tường
            mask = (mask * (keep_wall < .5)).astype(np.uint8)
        Kfg = None
        if cfg.get('keep_fg'):
            # Khói / mây lửa trắng TRÙM lên màn hình (đứng trước màn hình): vùng rất sáng (> thr), đủ dày (mở hình cỡ op — tia đèn mảnh
            # bị loại) và nối ra ngoài vùng vá ≥ 25 px → giữ nguyên như tường; màn hình sáng không bao giờ chạm ra ngoài vùng vá.
            thr, op, lo = cfg['keep_fg']
            g = cv2.cvtColor(np.clip(roi, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)
            B = cv2.morphologyEx((g > thr).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (op, op)))
            outer = cv2.dilate(mask, np.ones((25, 25), np.uint8)) == 0
            n_c, lab_c = cv2.connectedComponents(B)
            fg = np.zeros(mask.shape, np.uint8)
            for c in range(1, n_c):
                comp = lab_c == c
                if (comp & outer).sum() > 150: fg[comp] = 1
            if fg.any():
                # Viền khói mềm (xám tăng dần lo → thr): giữ theo tỉ lệ độ sáng — màn hình không bao giờ sáng hơn lo nên không lộ lại.
                near = cv2.dilate(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))) > 0
                Kfg = cv2.GaussianBlur(np.clip((g.astype(np.float32) - lo) / (thr - lo), 0, 1) * near, (0, 0), 1.2)
                Kfg = np.maximum(Kfg, fg.astype(np.float32))
        hard = mask > 0
        soft = np.maximum(cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), cfg['feather']), hard * 1.0) * (1 - keep_wall)
        ek = cfg.get('erode', 9)
        er = cv2.erode(src, np.ones((ek, ek), np.uint8)) if ek > 1 else src
        lab_er = to_lab(er)
        ring = (cv2.dilate(mask, np.ones((31, 31), np.uint8)) > 0) & ~hard
        Lr = lab_er[..., 0][ring] if ring.any() else lab_er[..., 0][~hard]
        bright = lab_er[..., 0] > max(18., np.percentile(Lr, 60) * 1.6 + 4)                     # mép tường / đèn sáng: không làm biên
        if not cfg.get('bright_hole', True): bright = np.zeros_like(bright)                     # kqlen bạc: quầng tia đèn quanh màn hình là nền thật
        hole = hard | (bright & (cv2.dilate(mask, np.ones((61, 61), np.uint8)) > 0)) | (keep_wall > .5)
        if hole.all(): continue
        lab = harmonic_fill(lab_er, hole)
        yy = (np.arange(Y1 - Y0) + Y0)[:, None]
        lab[..., 0] *= (.9 + .1 * np.clip(yy / 150., 0, 1))
        p = from_lab(lab)
        hp = roi - cv2.GaussianBlur(roi, (0, 0), 1.5)
        rq = ring & ~bright & (keep_wall < .5)
        g = min(2.5, float(np.median(np.abs(hp[rq])) * 1.4826)) if rq.any() else 0.                 # hạt nhiễu: ước lượng bền, có trần
        if g > 0:
            n = cv2.GaussianBlur(rng.standard_normal(p.shape[:2]).astype(np.float32), (0, 0), .7)
            p += (n * (g / max(1e-3, float(n.std()))))[..., None]
        if steady is not None and src is not roi and k >= cfg.get('transient_from', 0):
            # Vật sáng thoáng qua (hạt pháo giấy, tia lửa bay ngang màn hình): khung − trung vị 5 khung, chỉ phần sáng hơn rõ rệt.
            # Cả vùng màn hình đổi cùng lúc (màn hình chuyển hình, máy quay giật) thì không cộng để khỏi hiện lại màn hình; các khung đầu
            # máy quay lùi nhanh (trung vị lệch → mép lan can màn hình bị tưởng là hạt sáng) thì bỏ (transient_from).
            d = roi - src; dl = d.max(2)
            wt = np.clip((dl - 18.) / 22., 0, 1)
            wt = cv2.GaussianBlur(wt, (0, 0), 1.2)
            if hard.any() and float((wt[hard] > .5).mean()) < .12:
                p = p + np.clip(d, 0, None) * wt[..., None]
        if Kfg is not None:
            p = p * (1 - Kfg[..., None]) + roi * Kfg[..., None]
        base = np.where(hard[..., None], p, roi)
        f[Y0:Y1, X0:X1] = np.clip(lap_blend(p, base, soft), 0, 255).astype(np.uint8)
    return f


def encode(frames, fps, out_path, src_path):
    ext = os.path.splitext(out_path)[1].lower(); h, w = frames[0].shape[:2]
    cmd = [ffmpeg_exe(), '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', f'{fps:g}', '-i', '-']
    if KEEP_AUDIO: cmd += ['-i', src_path, '-map', '0:v:0', '-map', '1:a:0?']
    if ext == '.mp4':
        cmd += ['-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'] + (['-c:a', 'aac'] if KEEP_AUDIO else ['-an'])
    else:
        cmd += ['-c:v', 'libvpx-vp9', '-crf', '24', '-b:v', '0', '-pix_fmt', 'yuv420p', '-row-mt', '1'] + (['-c:a', 'libopus'] if KEEP_AUDIO else ['-an'])
    p = subprocess.Popen(cmd + [out_path], stdin=subprocess.PIPE)
    for f in frames: p.stdin.write(f.tobytes())
    p.stdin.close()
    if p.wait() != 0: raise SystemExit('ffmpeg lỗi khi ghi ' + out_path)


def verify_sheet(orig, new, cfg, path):
    """Bảng kiểm tra: gốc | đã sửa cho khung bình thường, khung sáng nhất cả hình và khung màn hình sáng nhất; kèm cắt góc phóng 200%."""
    h, w = orig[0].shape[:2]
    lum = np.array([float(f[::8, ::8].mean()) for f in orig])
    poly = np.array([(x * w, y * h) for x, y in cfg['corners'][0]['poly']]); x0, y0 = poly.min(0).astype(int); x1, y1 = poly.max(0).astype(int)
    scr = np.array([float(f[y0:y1, x0:x1].mean()) for f in orig])
    picks = [('binh thuong', int(np.argsort(lum)[len(lum) // 2])), ('sang nhat', int(lum.argmax())), ('man hinh sang nhat', int(scr.argmax()))]
    rows = []
    for label, k in picks:
        a = cv2.resize(orig[k], (w // 3, h // 3)); b = cv2.resize(new[k], (w // 3, h // 3))
        cv2.putText(a, f'GOC {label} #{k}', (8, 22), 0, .6, (0, 255, 255), 1); cv2.putText(b, 'DA SUA', (8, 22), 0, .6, (0, 255, 255), 1)
        rows.append(np.hstack([a, b]))
        cw = min(w // 3, 360); ch = min(h, 160)
        crops = []
        for X in (0, w - cw):                                   # góc trên trái / trên phải, phóng 200%
            for img in (orig[k], new[k]):
                crops.append(cv2.resize(img[0:ch, X:X + cw], None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST))
        X = max(0, min(w - cw * 1, (x0 + x1) // 2 - cw // 2)) # vùng màn hình
        for img in (orig[k], new[k]):
            crops.append(cv2.resize(img[0:ch, X:X + cw], None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST))
        strip = np.hstack(crops)
        strip = cv2.resize(strip, (rows[-1].shape[1], int(strip.shape[0] * rows[-1].shape[1] / strip.shape[1])))
        rows.append(strip)
    cv2.imwrite(path, np.vstack(rows))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    src_dir, out_dir, name = sys.argv[1], sys.argv[2], sys.argv[3]
    vdir = sys.argv[sys.argv.index('--verify') + 1] if '--verify' in sys.argv else None
    cfg = CONFIG[name]
    frames, fps = read_frames(os.path.join(src_dir, name))
    if not frames: raise SystemExit('Không đọc được ' + name)
    rng = np.random.default_rng(7)
    if cfg.get('homography'):
        ref, top, W = len(frames) - 1 - cfg['ref_from_end'], cfg.get('track_top', 420), frames[0].shape[1]
        if cfg.get('mirror'):
            # Hình lật gương: dò màn hình trái (nửa trái), màn hình phải = đối xứng qua giữa khung (W − 1 − x) — nửa phải đầy hiệu ứng
            # đối xứng nên dò riêng dễ lệch ở các khung đầu.
            Hs, weak = homographies(frames, ref, top, (0, W // 2), cfg.get('reach', 1), cfg.get('min_inl', 0), cfg.get('ecc', 0), cfg.get('direct', 60))
            if weak: print('  khung ít điểm khớp:', weak[:10])
            PL = mapped_polys(Hs, [cfg['polys'][0]])[0]
            PR = PL.copy(); PR[..., 0] = W - 1 - PL[..., 0]
            P = [PL, PR]
            ST = steady_tops(frames, Hs, top) if cfg.get('steady') else None
        elif cfg.get('split'):
            # Mỗi đa giác dò theo nửa khung chứa nó.
            P = []
            for poly in cfg['polys']:
                left = np.mean([x for x, _ in poly]) < W / 2
                Hs, weak = homographies(frames, ref, top, (0, W // 2) if left else (W // 2, W), cfg.get('reach', 1), cfg.get('min_inl', 0), cfg.get('ecc', 0))
                if weak: print('  khung ít điểm khớp', 'trái' if left else 'phải', weak[:10])
                P += mapped_polys(Hs, [poly])
        else:
            Hs, weak = homographies(frames, ref, top)
            if weak: print('  khung ít điểm khớp:', weak[:10])
            P = mapped_polys(Hs, cfg['polys'])
        WL = wall_lines(frames, robust=cfg.get('wall_robust', 0))
        if cfg.get('wall_fixed'):
            # Mép tường đo tay (máy quay đứng yên; phía trên tường là màn hình SÁNG hơn tường nên bộ dò "tối trên / sáng dưới" bắt nhầm).
            WL = [[tuple(cfg['wall_fixed'])] * len(frames)] * 2
        ST = locals().get('ST')
        out = [clean_tracked_frame(f, [q[k] for q in P], cfg, rng, (WL[0][k], WL[1][k]), ST[k] if ST else None, k) for k, f in enumerate(frames)]
        cfg = dict(cfg, corners=[dict(poly=[(x / frames[0].shape[1], y / frames[0].shape[0]) for x, y in np.clip(P[1][-1], 0, [frames[0].shape[1] - 1, frames[0].shape[0] - 1])])])
    else:
        jobs = build(frames, cfg)
        offs = track_offsets(frames, cfg['track_box']) if cfg.get('track') else None
        out = [clean_frame(f, jobs, rng, tuple(offs[k]) if offs is not None else (0., 0.)) for k, f in enumerate(frames)]
    os.makedirs(out_dir, exist_ok=True)
    encode(out, fps, os.path.join(out_dir, name), os.path.join(src_dir, name))
    print(f'{name}: {len(frames)} khung, {fps:g} fps', flush=True)
    if vdir:
        os.makedirs(vdir, exist_ok=True)
        verify_sheet(frames, read_frames(os.path.join(out_dir, name))[0], cfg, os.path.join(vdir, os.path.splitext(name)[0] + '.jpg'))
