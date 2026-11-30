"""Làm sạch video nền màn chờ đập thẻ mức BẠCH KIM (+11 … +13) — người dùng 2026-11-28: chodapthe-bk.mp4.

Gốc 2058×1080, 30 hình/giây, 25 s, máy quay đứng yên; cắt giữa x 93–1965 → 1872×1080. Bản sao clean-upgrade-video-vang.py có sửa:
  • Khung thông tin in sẵn bên phải trượt vào từ khung 9 → vùng x ≥ PANEL_EDGE thay bằng tường ở khung PLATE_K (mũi tên chưa sáng), sáng
    theo nhịp đèn từng hàng (như bản vàng).
  • Không có lồng: sau thẻ là KHUNG TAM GIÁC NGƯỢC (hai lớp viền chéo song song mỗi bên, nghiêng ~30°, + viền ngang trên hơi dốc; viền
    bừng sáng vàng theo nhịp). Lòng thẻ dựng lại bằng KÉO DÀI THEO HƯỚNG VIỀN: mỗi điểm lấy màu ở điểm ra khỏi vùng thẻ khi đi ngược hướng
    viền chéo (nửa trái theo viền trái, nửa phải theo viền phải, hoà ở trục giữa); dải trên cùng kéo theo hướng viền ngang trên (nội suy hai
    bên). Mọi khung lấy từ chính khung đó nên viền sáng / tắt theo nhịp; quầng sát mép loang vào trong (như bản vàng).
Ra chodapthe-bk-v2.webm. Chạy: python -I scripts/clean-upgrade-video-bk.py [--preview]
"""
import os, sys, time
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'chodapthe-bk.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'chodapthe-bk-v2.webm')
W, H, FPS, X0, STEP = 1872, 1080, 30, 93, 1
XF = 15
CARD = np.array([[472, 306], [630, 280], [788, 306], [788, 718], [630, 760], [472, 718]], np.int32)
TITLE = (60, 150, 210, 575)               # y0, y1, x0, x1
LABEL = (0, 72, 0, 90)
DIR_L, DIR_R = (-0.574, -1.0), (0.585, -1.0)   # đi ngược hướng viền chéo (lên trên) — x / y
AXIS_X, AXIS_BLEND = 612, 25
TOP_SLOPE, TOP_Y0, TOP_Y1 = 0.078, 300, 350   # viền ngang trên: dốc; dải trên cùng dùng hướng ngang từ TOP_Y0, hết ở TOP_Y1 (tại x 472)
TOP_EXIT_Y = 318                          # tia chéo ra khỏi vùng ở trên mức này (tại x 472) = thoát qua mép trên
SAMPLE_GAP = 25
IN_L, IN_R = (323.0, 0.575, 281.0), (886.0, -0.58, 322.0)   # viền chéo trong: x = x0 + k·(y − y0) (dò Hough ở khung viền sáng)
EDGE_SIGMA = 22
PLATE_K = 7
PANEL_EDGE, PANEL_FEATHER = 1102, 96
REF = (1052, 1098)
GAIN_SIGMA, GAIN_MIN, GAIN_MAX = 45, 0.6, 3.0
REF_PCT = 25   # mức 25 % của dải đo (bỏ qua nét mũi tên sáng vàng chạy qua dải → vệt vàng kéo ngang cả hàng bên phải)


def main():
    c = cv2.VideoCapture(SRC)
    raw = []
    i = 0
    while True:
        ok, f = c.read()
        if not ok: break
        if i % STEP == 0: raw.append(np.ascontiguousarray(f[:, X0:X0 + W]))
        i += 1
    N = len(raw)
    hole = np.zeros((H, W), np.uint8); cv2.fillPoly(hole, [CARD], 255)
    hole = cv2.dilate(hole, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    m_card = cv2.GaussianBlur(hole.astype(np.float32) / 255, (0, 0), 3)
    m_card = np.maximum(m_card, (cv2.erode(hole, np.ones((7, 7), np.uint8)) > 0).astype(np.float32))[..., None]
    plate = raw[PLATE_K].astype(np.float32)
    ref_p = np.percentile(plate[:, REF[0]:REF[1]], REF_PCT, axis=1)
    ap = np.clip((np.arange(W, dtype=np.float32) - (PANEL_EDGE - PANEL_FEATHER)) / PANEL_FEATHER, 0, 1)
    ap = (ap * ap * (3 - 2 * ap))[None, :, None]
    xp = PANEL_EDGE - PANEL_FEATHER

    # Kéo dài theo hướng: với mỗi điểm trong vùng thẻ, tìm điểm đầu tiên ra khỏi vùng (thêm lề 4 px) khi đi theo hướng cho trước.
    zone_x = cv2.dilate(hole, np.ones((SAMPLE_GAP, SAMPLE_GAP), np.uint8)) > 0   # lấy mẫu xa mép thẻ in (bỏ quầng sáng thẻ hắt ra)
    ys_, xs_ = np.nonzero(hole)

    def march(dx, dy):
        n = np.hypot(dx, dy); dx, dy = dx / n, dy / n
        sx = xs_.astype(np.float32); sy = ys_.astype(np.float32); done = np.zeros(len(xs_), bool)
        for _ in range(900):
            xi = np.clip(np.round(sx).astype(int), 0, W - 1); yi = np.clip(np.round(sy).astype(int), 0, H - 1)
            out_ = ~zone_x[yi, xi]; done |= out_
            if done.all(): break
            sx = np.where(done, sx, sx + dx); sy = np.where(done, sy, sy + dy)
        mx = np.zeros((H, W), np.float32); my = np.zeros((H, W), np.float32)
        mx[ys_, xs_] = sx; my[ys_, xs_] = sy
        return mx, my
    mLx, mLy = march(*DIR_L); mRx, mRy = march(*DIR_R)
    tLx, tLy = march(-1.0, -TOP_SLOPE); tRx, tRy = march(1.0, TOP_SLOPE)
    xg = np.arange(W, dtype=np.float32)[None, :]; yg = np.arange(H, dtype=np.float32)[:, None]
    wR = np.clip((xg - (AXIS_X - AXIS_BLEND)) / (2 * AXIS_BLEND), 0, 1); wR = (wR * wR * (3 - 2 * wR)) * np.ones((H, 1), np.float32)
    dl = np.hypot(xg - tLx, yg - tLy); dr = np.hypot(tRx - xg, tRy - yg); wt = dl / np.maximum(dl + dr, 1e-3)
    ytop = TOP_Y0 + TOP_SLOPE * (xg - 472); ybot = TOP_Y1 + TOP_SLOPE * (xg - 472)
    wTop = 1 - np.clip((yg - ytop) / (ybot - ytop), 0, 1); wTop = wTop * wTop * (3 - 2 * wTop)
    # Tia chéo thoát qua MÉP TRÊN (chạm viền ngang trên → vệt sáng giả): những điểm đó dùng cách lấp theo viền ngang (nền tối lòng tam giác).
    def top_exit(my, mx):
        lim = TOP_EXIT_Y + TOP_SLOPE * (mx - 472)
        u = np.clip((lim + 12 - my) / 24, 0, 1); return u * u * (3 - 2 * u)
    eT = (top_exit(mLy, mLx) * (1 - wR) + top_exit(mRy, mRx) * wR)[..., None]
    # Nền lòng tam giác theo hàng: trung vị các đoạn lòng tam giác không bị thẻ che (giữa viền chéo trong và mép thẻ, cách xa mỗi bên).
    yy = np.arange(H, dtype=np.float32)
    inL = IN_L[0] + IN_L[1] * (yy - IN_L[2]); inR = IN_R[0] + IN_R[1] * (yy - IN_R[2])
    zx_ = np.where(zone_x.any(0))[0]; cL, cR = int(zx_.min()), int(zx_.max())
    zy_ = np.where(hole.any(1))[0]; iy0, iy1 = int(zy_.min()), int(zy_.max()) + 1

    def interior(f):
        rows, vals = [], []
        for y in range(iy0, iy1, 2):
            seg = []
            a0, a1 = int(inL[y]) + 12, cL
            b0, b1 = cR + 1, int(inR[y]) - 12
            if a1 - a0 >= 6: seg.append(f[y, a0:a1])
            if b1 - b0 >= 6: seg.append(f[y, b0:b1])
            if seg: rows.append(y); vals.append(np.median(np.concatenate(seg), axis=0))
        out = np.zeros((H, 3), np.float32)
        if rows:
            rows = np.array(rows); vals = np.array(vals)
            for c in range(3): out[:, c] = np.interp(yy, rows, vals[:, c])
            out = cv2.GaussianBlur(out.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=8).reshape(-1, 3)
        return out
    ring = ((cv2.dilate(hole, np.ones((25, 25), np.uint8)) > 0) & (cv2.dilate(hole, np.ones((7, 7), np.uint8)) == 0)).astype(np.float32)
    by0, by1 = max(0, int(CARD[:, 1].min()) - 80), min(H, int(CARD[:, 1].max()) + 80)
    bx0, bx1 = max(0, int(CARD[:, 0].min()) - 80), min(W, int(CARD[:, 0].max()) + 80)
    ring_c = ring[by0:by1, bx0:bx1]
    den = cv2.GaussianBlur(ring_c, (0, 0), EDGE_SIGMA) + 0.08
    rm = lambda f, mx, my: cv2.remap(f, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    def fill_card(f):
        diag = rm(f, mLx, mLy) * (1 - wR[..., None]) + rm(f, mRx, mRy) * wR[..., None]
        top = rm(f, tLx, tLy) * (1 - wt[..., None]) + rm(f, tRx, tRy) * wt[..., None]
        I = interior(f)[:, None, :]
        fill = top * wTop[..., None] + (diag * (1 - eT) + I * eT) * (1 - wTop[..., None])
        res = (f[by0:by1, bx0:bx1] - fill[by0:by1, bx0:bx1]) * ring_c[..., None]
        fill[by0:by1, bx0:bx1] += cv2.GaussianBlur(res, (0, 0), EDGE_SIGMA) / den[..., None]
        return f * (1 - m_card) + fill * m_card

    def inpaint_text(f, box, thr):
        y0, y1, x0, x1 = box
        crop = np.clip(f[y0:y1, x0:x1], 0, 255).astype(np.uint8)
        g = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        m = (g.astype(np.int16) - cv2.medianBlur(g, 31).astype(np.int16) > thr).astype(np.uint8) * 255
        m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
        f[y0:y1, x0:x1] = cv2.inpaint(crop, m, 5, cv2.INPAINT_TELEA).astype(np.float32)
        return f

    def panel(f):
        ref_f = np.percentile(f[:, REF[0]:REF[1]], REF_PCT, axis=1)
        gain = (cv2.GaussianBlur(ref_f.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=GAIN_SIGMA) + 4) / \
               (cv2.GaussianBlur(ref_p.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=GAIN_SIGMA) + 4)
        gain = np.clip(gain, GAIN_MIN, GAIN_MAX)
        f[:, xp:] = f[:, xp:] * (1 - ap[:, xp:]) + plate[:, xp:] * gain * ap[:, xp:]
        return f

    def clean(k):
        f = raw[k].astype(np.float32)
        f = inpaint_text(f, TITLE, 25)
        y0, y1, x0, x1 = LABEL
        lm = np.zeros((y1 + 40, x1 + 40), np.uint8); lm[y0:y1, x0:x1] = 255
        f[:y1 + 40, :x1 + 40] = cv2.inpaint(np.clip(f[:y1 + 40, :x1 + 40], 0, 255).astype(np.uint8), lm, 5, cv2.INPAINT_TELEA).astype(np.float32)
        f = fill_card(f)
        f = panel(f)
        return np.clip(f, 0, 255).astype(np.uint8)

    if '--preview' in sys.argv:
        for k in (15, 77, 201, 376, 635, 751):
            cv2.imwrite(f'D:/FCOvv-tmp/bk-prev-{k}.png', clean(k))
        return
    t0 = time.time()
    head = [clean(k).astype(np.float32) for k in range(XF)]
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), FPS, (W, H))
    for k in range(XF, N):
        img = clean(k)
        j = k - (N - XF)
        if j >= 0:
            a = (j + 1) / (XF + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + head[j] * a, 0, 255).astype(np.uint8)
        out.write(img)
    out.release()
    print(f'{N - XF} khung, {time.time() - t0:.0f} s, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())