"""Làm sạch video nền màn chờ đập thẻ mức VÀNG (+8 … +10) — người dùng 2026-11-27: chodapthe-vang.mp4.

Gốc 2058×1080, 120 hình/giây, 14,3 s, máy quay đứng yên; cắt giữa x 93–1965 → 1872×1080 (khớp các video khác), lấy 30 hình/giây.
  • Khung thông tin in sẵn bên phải trượt vào từ khung 6 (30 hình/giây) và ở lại suốt video → mọi khung, vùng x ≥ PANEL_EDGE thay bằng
    tường sân khấu ở khung PLATE_K (chưa có khung thông tin, mũi tên chưa sáng); mỗi hàng nhân hệ số sáng theo dải ngay trái mép để sáng
    theo nhịp đèn, hoà rộng PANEL_FEATHER px (như scripts/fix-chodapthe-bac-panel.py).
  • Tiêu đề "Nâng cấp cầu thủ" + nhãn 00+: inpaint theo nét chữ. Thẻ in (thẻ BLD viền hoa văn, rộng hơn thẻ thường) trong lồng thép:
    dựng lại theo lớp — nền căn theo vành trắng cong + lưới mắt cáo lặp + song chắn dọc (xem fill_card).
Cuối video hoà dần về đầu để lặp liền. Ra chodapthe-vang-v2.webm. Chạy: python -I scripts/clean-upgrade-video-vang.py [--preview]
"""
import os, sys, time
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'chodapthe-vang.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'chodapthe-vang-v2.webm')
W, H, FPS, X0, STEP = 1872, 1080, 30, 93, 4
XF = 15
CARD = np.array([[466, 292], [630, 266], [797, 292], [797, 742], [630, 768], [466, 742]], np.int32)
TITLE = (60, 150, 210, 575)               # y0, y1, x0, x1
LABEL = (0, 72, 0, 90)
BAND = (258, 280)                         # dải ngay trên thẻ (dưới khung lồng, trên mũi thẻ) để lấy song chắn dọc
LS, RS = range(330, 411, 2), range(814, 901, 2)   # cột ngoài lồng hai bên (không có lưới) lấy nền
REF_X, RIM_THR = 630, 110
EDGE_SIGMA = 22
MESH, MESH_PX = (428, 466), 18          # cột lưới trống bên trái thẻ; chu kỳ mắt lưới ngang (tự tương quan)
PLATE_K = 3
PANEL_EDGE, PANEL_FEATHER = 1102, 96
REF = (1052, 1098)
GAIN_SIGMA, GAIN_MIN, GAIN_MAX = 30, 0.6, 3.0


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
    ref_p = np.median(plate[:, REF[0]:REF[1]], axis=1)
    ap = np.clip((np.arange(W, dtype=np.float32) - (PANEL_EDGE - PANEL_FEATHER)) / PANEL_FEATHER, 0, 1)
    ap = (ap * ap * (3 - 2 * ap))[None, :, None]
    xp = PANEL_EDGE - PANEL_FEATHER

    # Lòng lồng sau thẻ (người dùng 2026-11-28 "vẫn còn khung mờ", không phóng to thẻ): dựng lại theo lớp thay cho nội suy ngang hai dải.
    #  • Nền (khán đài / vành tường trắng / tường): trung vị theo hàng qua nhiều cột NGOÀI lồng hai bên (LS / RS, không có lưới), mỗi cột
    #    căn theo đường cong vành trắng (parabol khớp mép trên / dưới vành) → vành cong liền qua sau thẻ, đèn / nét mũi tên lẻ không bị kéo ngang.
    #  • Lưới mắt cáo: tỉ lệ ảnh thật / nền ở cột lưới trống bên trái thẻ (MESH), bỏ thành phần dọc (song chắn), lặp ngang chu kỳ MESH_PX.
    #  • Song chắn dọc: phần sáng tần số cao theo cột ở dải ngay trên thẻ (BAND).
    Y = np.arange(H, dtype=np.float32)
    med = np.median(np.stack(raw[::max(1, N // 40)]), axis=0).astype(np.float32)
    gmed = cv2.cvtColor(med.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)

    def rim_at(x):
        col = cv2.GaussianBlur(gmed[:, x - 1:x + 2], (1, 0), sigmaX=0.1, sigmaY=1.5).mean(1)[200:560]
        ys = np.where(col > RIM_THR)[0]
        runs = np.split(ys, np.where(np.diff(ys) > 2)[0] + 1); r = max(runs, key=len)
        return 200 + r[0], 200 + r[-1]
    rxs = np.array(list(range(240, 412, 6)) + list(range(814, 1000, 6)))
    rr = np.array([rim_at(x) for x in rxs], np.float32)
    top = np.polyval(np.polyfit(rxs, rr[:, 0], 2), np.arange(W)); bot = np.polyval(np.polyfit(rxs, rr[:, 1], 2), np.arange(W))
    print('rim y at card center', round(float(top[REF_X]), 1), round(float(bot[REF_X]), 1))

    def vmap(x, xref):
        t0, b0, t1, b1 = top[x], bot[x], top[xref], bot[xref]
        return np.clip(np.where(Y < t0, Y - t0 + t1, np.where(Y > b0, Y - b0 + b1, t1 + (Y - t0) * (b1 - t1) / max(b0 - t0, 1))), 0, H - 1)
    mapsL = [vmap(REF_X, c) for c in LS]; mapsR = [vmap(REF_X, c) for c in RS]
    zx0, zx1 = min(int(CARD[:, 0].min()) - 12, MESH[0]), int(CARD[:, 0].max()) + 12   # gồm cả cột lưới mẫu (MESH) để tính tỉ lệ lưới
    tgt = [(x, vmap(x, REF_X)) for x in range(zx0, zx1)]
    xl, xr = (LS[0] + LS[-1]) / 2, (RS[0] + RS[-1]) / 2

    def background(f):
        def prof(cs, maps):
            return np.median(np.stack([np.stack([np.interp(m, Y, f[:, c, k]) for k in range(3)], 1) for c, m in zip(cs, maps)]), axis=0)
        PL, PR = prof(LS, mapsL), prof(RS, mapsR)
        out = f.copy()
        for x, m in tgt:
            t = min(1.0, max(0.0, (x - xl) / (xr - xl)))
            P = PL * (1 - t) + PR * t
            out[:, x] = np.stack([np.interp(m, Y, P[:, k]) for k in range(3)], 1)
        return out
    Bm = background(med)
    m0, m1 = MESH
    T = (gmed[:, m0:m1] + 3) / (cv2.cvtColor(np.clip(Bm[:, m0:m1], 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) + 3)
    T = T / np.median(T[300:740], axis=0, keepdims=True)
    cols = (np.arange(W) - m0) % MESH_PX
    mesh = np.clip(T[:, np.clip(cols, 0, m1 - m0 - 1)], 0.2, 1.5)[..., None]

    # Quầng đèn sát mép vùng lấp (đèn bục hắt lên lúc sáng): phần chênh giữa ảnh thật và bản dựng trên viền ngay ngoài vùng, làm mượt rồi
    # loang vào trong (tắt dần ~EDGE_SIGMA px) → quầng / vệt sáng nối liền qua mép, không lộ hình thẻ.
    ring = ((cv2.dilate(hole, np.ones((25, 25), np.uint8)) > 0) & (cv2.dilate(hole, np.ones((7, 7), np.uint8)) == 0)).astype(np.float32)
    by0, by1 = max(0, int(CARD[:, 1].min()) - 80), min(H, int(CARD[:, 1].max()) + 80)
    bx0, bx1 = max(0, zx0 - 80), min(W, zx1 + 80)
    ring_c = ring[by0:by1, bx0:bx1]
    den = cv2.GaussianBlur(ring_c, (0, 0), EDGE_SIGMA) + 0.08

    def fill_card(f):
        band = cv2.cvtColor(np.clip(f[BAND[0]:BAND[1]], 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32).mean(0)
        bars = np.clip(band - cv2.GaussianBlur(band.reshape(1, -1), (0, 0), sigmaX=6, sigmaY=0.1).ravel(), 0, None)
        fill = background(f) * mesh + (bars * 0.8)[None, :, None]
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
        ref_f = np.median(f[:, REF[0]:REF[1]], axis=1)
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
        for k in (0, 60, 200, int(np.argmax([r[300:800, 0:350].mean() for r in raw]))):
            cv2.imwrite(f'D:/FCOvv-tmp/vang-prev-{k}.png', clean(k))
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