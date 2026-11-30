"""Làm sạch video ĂN MỪNG SAU KHÔI PHỤC — người dùng 2026-11-30: ketkhoiphuc.mp4, nối tiếp khoiphuc.mp4 (như ket-* nối sau kqlen-*).

Gốc 2058×1080, 30 hình/giây, 145 khung: thẻ in (M. Klose +2) đứng yên đúng tư thế cuối khoiphuc (khung 0 trùng khung 142 của khoiphuc,
máy quay lệch < 2 px), pháo xanh hai bên, từ khung ~48 hiện thanh kết quả in ở đáy ("Hoàn thành phục hồi cầu thủ nâng cấp" + nút Tiếp).
Cắt x 93–1965 như clean-khoiphuc-video-v14.py. Xoá: nhãn (BOXES), thẻ in + viền + quầng (cách của bản v14: nền sạch cho viền cong / bục,
wall_fill cho vùng quanh thẻ), thanh kết quả (từ BAR_SRC dải đáy lấy các khung trước khi thanh hiện, phát xuôi rồi ngược — sương sàn
vẫn trôi). Cuối video hoà XFADE khung về khung LOOP_FROM; game phát hết thì tua về LOOP_FROM (RESTORE_KET_LOOP_FROM).
Ra ketkhoiphuc-v1.webm. Chạy: python -I scripts/clean-ketkhoiphuc-video.py [--preview <thư mục>]
"""
import importlib.util, os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('kp14', os.path.join(ROOT, 'scripts', 'clean-khoiphuc-video-v14.py'))
v14 = importlib.util.module_from_spec(spec); spec.loader.exec_module(v14)
fx = v14.fx
old, kq = v14.old, v14.kq
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'ketkhoiphuc.mp4')
# --chamber (người dùng 2026-11-30): hiệu ứng buồng bảo vệ tiếp nhịp sau khoiphuc-v15 (143 khung), xoá cột đèn treo → ketkhoiphuc-v2.webm.
CHAMBER = '--chamber' in sys.argv
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'ketkhoiphuc-v2.webm' if CHAMBER else 'ketkhoiphuc-v1.webm')
RESTORE_FRAMES = 143                   # số khung khoiphuc-v15 — hiệu ứng nối tiếp đúng nhịp
BANNER_Y = 150
H, W, CX0 = v14.H, v14.W, v14.CX0
POSE, BOXES, POD_TOP, HALO = v14.POSE, v14.BOXES, v14.POD_TOP, v14.HALO
BIG_W, BIG_DB = v14.BIG_W, v14.BIG_DB
BAR_Y, BAR_FEATHER, BAR_SRC = 900, 30, 46   # thanh kết quả từ y ~935; khung 46 là khung cuối chưa có thanh
LOOP_FROM, XFADE = 10, 10
SCALE = 2 / 3


def main():
    preview = sys.argv[sys.argv.index('--preview') + 1] if '--preview' in sys.argv else None
    c = cv2.VideoCapture(SRC); P = []
    while True:
        ok, f = c.read()
        if not ok: break
        g = np.ascontiguousarray(f[:, CX0:CX0 + W])
        for (x0, y0, x1, y1) in BOXES:
            m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 255
            g = kq.inpaint(g, m, 5)
        P.append(g)
    N = len(P); print(N, 'frames')

    # Thanh kết quả: dải đáy của khung k ≥ BAR_SRC lấy từ khung trước thanh, chạy xuôi / ngược quanh BAR_SRC (liền mạch ở BAR_SRC).
    yy = np.arange(H, dtype=np.float32)[:, None, None]
    a_bar = np.clip((yy - (BAR_Y - BAR_FEATHER)) / BAR_FEATHER, 0, 1); a_bar = a_bar * a_bar * (3 - 2 * a_bar)

    def src_bottom(k):
        d = k - BAR_SRC; per = 2 * BAR_SRC; d %= per
        return BAR_SRC - d if d <= BAR_SRC else d - BAR_SRC
    Q = [f if k < BAR_SRC else np.clip(f.astype(np.float32) * (1 - a_bar) + P[src_bottom(k)].astype(np.float32) * a_bar, 0, 255).astype(np.uint8)
         for k, f in enumerate(P)]

    # Thẻ in đứng yên ở POSE: nền tĩnh = trung vị (bớt pháo), lấp thẻ trên nền tĩnh cho viền cong / bục như bản v14.
    M = np.median(np.stack(Q[0:N:3]), axis=0).astype(np.uint8)
    pb = (POSE[0], POSE[1] + BIG_DB * POSE[2], POSE[2] * BIG_W)
    base = kq.card_geometry(M, pb, H, W)
    geo = kq.make_geo(base['rim'], base['inner'], base['ytop'], base['ybot'], H, W)
    pod0 = np.repeat(np.clip((np.arange(H)[:, None] - (POD_TOP - 8)) / 12, 0, 1).astype(np.float32), W, 1)
    geo['layers'] = [geo['layers'][0], geo['layers'][1], geo['layers'][2] * (1 - pod0), pod0]
    Mc = kq.clean_card_static(M, geo)
    yb = np.clip((np.arange(H, dtype=np.float32) - (POD_TOP - 4)) / 8, 0, 1)[:, None, None]
    Mc = np.clip(Mc.astype(np.float32) * (1 - yb) + M.astype(np.float32) * yb, 0, 255).astype(np.uint8)
    core = kq.card_core_soft(pb, H, W)
    body = kq.card_core_soft(POSE, H, W)
    m_ = cv2.dilate((core[..., 0] > 0.01).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * HALO + 1, 2 * HALO + 1)))
    u_ = np.clip(cv2.distanceTransform(m_, cv2.DIST_L2, 5) / 18, 0, 1)
    zone = (u_ * u_ * (3 - 2 * u_)).astype(np.float32)[..., None]
    rail = cv2.GaussianBlur(cv2.dilate(geo['layers'][1], np.ones((7, 1), np.uint8)), (0, 0), 3)
    cm = zone * (1 - rail[..., None]) * (1 - pod0[..., None])
    below = old.below_body(pod0, body)

    def clean(k):
        f = Q[k]
        Bd = f.astype(np.float32) - M.astype(np.float32)
        wt = 1 - core[..., 0]; Bl = np.zeros_like(Bd)
        for L in geo['layers']:
            Bl += old.lowpass_ms(Bd, wt * L, 50) * L[..., None]
        img = np.clip(f.astype(np.float32) * (1 - core) + (Mc.astype(np.float32) + Bl) * core, 0, 255)
        img = img * (1 - cm) + v14.wall_fill(img, zone) * cm
        img = old.podium_fix(img, f, M, Mc, core, below)
        if CHAMBER:
            X, B, Wd = POSE; s_ = 1.0
            lm = fx.lamp_strip(X, Wd, BANNER_Y + 3, B - 1.55 * Wd, H, W, s_)[..., None]
            img = np.clip(img, 0, 255); img = img * (1 - lm) + old.mirror_fill(img, lm, np.zeros_like(lm)) * lm
            img = fx.draw(img, (k + RESTORE_FRAMES) / 30, X, B, Wd, s_, float(POD_TOP))
        return np.clip(img, 0, 255).astype(np.uint8)

    size = (round(W * SCALE), round(H * SCALE))
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, size)
    head = {}
    for k in range(N):
        img = clean(k)
        if LOOP_FROM - XFADE <= k < LOOP_FROM: head[k] = img      # khung cuối hoà dần về các khung ngay TRƯỚC LOOP_FROM → tua về LOOP_FROM liền mạch
        j = k - (N - XFADE)
        if j >= 0:
            a = (j + 1) / (XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + head[LOOP_FROM - XFADE + j].astype(np.float32) * a, 0, 255).astype(np.uint8)
        if preview and k in (0, 20, 46, 50, 60, 90, 120, 140, 144):
            cv2.imwrite(os.path.join(preview, f'k{k:03d}.jpg'), img, [cv2.IMWRITE_JPEG_QUALITY, 88])
        out.write(cv2.resize(img, size, interpolation=cv2.INTER_AREA))
        print('.', end='', flush=True)
    out.release()
    print(f'\n{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, loop from {LOOP_FROM} ({LOOP_FROM / 30:.3f} s)')


if __name__ == '__main__':
    sys.exit(main())
