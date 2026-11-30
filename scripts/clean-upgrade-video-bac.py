"""Làm sạch video nền màn chờ đập thẻ mức BẠC (+5 … +7) — người dùng 2026-11-27.

public/assets/update/chodapthe-bac.mp4 (1920×1008, ~30 hình/giây, 20,6 s, máy quay đứng yên): cùng góc máy với bản đồng nhưng
khung rộng hơn → cắt giữa x 86–1833 (tỉ lệ 1872:1080) rồi phóng về 1872×1080 thì thẻ / tiêu đề / bục trùng khít bản đồng
(chodapthe-v7.webm), CSS đặt thẻ thật dùng chung. Có lồng lưới thép sau thẻ (giữ nguyên như video).
Khung thông tin bên phải hiện suốt video (không có khung sạch như bản đồng) → giữ nền tối của nó (khung thông tin của game nằm
đúng chỗ đó, nền tối trong mờ) và chỉ xoá nội dung: tên, thẻ Xhaka, thanh %, hai nút — lấp mảng trơn nội suy từ viền vùng.
Xoá tiêu đề + nhãn 00+ (inpaint theo nét chữ), thẻ in (nội suy ngang từ dải lưới hai bên thẻ + phủ lại song chắn dọc lấy ở phía trên thẻ).
Cuối video hoà dần về đầu để lặp liền. Ra chodapthe-bac-v1.webm. Chạy: python -I scripts/clean-upgrade-video-bac.py [--preview]
"""
import os, sys, time
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'chodapthe-bac.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'chodapthe-bac-v1.webm')
# Nền tối khung thông tin còn lại được thay ở bước sau: scripts/fix-chodapthe-bac-panel.py → chodapthe-bac-v2.webm.
W, H, FPS = 1872, 1080, 30
CX0, CW = 86, 1747
SHARPEN = 0.6
XF = 15                                   # số khung hoà cuối → đầu
CARD = np.array([[481, 308], [632, 282], [783, 322], [783, 724], [632, 756], [481, 722]], np.int32)
TITLE = (60, 145, 215, 565)               # y0, y1, x0, x1
LABEL = (0, 70, 0, 80)
PANEL = (255, 880, 1118, 1650)            # nội dung khung thông tin
SL, SR = (440, 468), (789, 805)           # dải lưới hai bên thẻ (lấy mẫu nền sau thẻ)


def prep(f):
    f = cv2.resize(f[:, CX0:CX0 + CW], (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    return f


def main():
    c = cv2.VideoCapture(SRC)
    n = int(c.get(cv2.CAP_PROP_FRAME_COUNT))
    hole = np.zeros((H, W), np.uint8); cv2.fillPoly(hole, [CARD], 255)
    hole = cv2.dilate(hole, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    m_card = cv2.GaussianBlur(hole.astype(np.float32) / 255, (0, 0), 3)
    m_card = np.maximum(m_card, (cv2.erode(hole, np.ones((7, 7), np.uint8)) > 0).astype(np.float32))[..., None]
    rows = np.where(hole.any(1))[0]
    xl = np.full(len(rows), SL[1]); xr = np.full(len(rows), SR[0])
    xs = np.arange(W, dtype=np.float32)[None, :]
    tt = np.clip((xs - xl[:, None]) / np.maximum(xr - xl, 1)[:, None], 0, 1)[..., None]
    py0, py1, px0, px1 = PANEL
    pm = np.zeros((H, W), np.float32); pm[py0:py1, px0:px1] = 1
    m_panel = cv2.GaussianBlur(pm, (0, 0), 10)[..., None]
    ty0, ty1, tx0, tx1 = TITLE

    def fill_card(f):
        # Lưới + khán đài / tường sau thẻ: nội suy ngang từng hàng giữa dải sát hai bên thẻ (trung vị, bỏ song chắn).
        # Dải lấy mẫu CỐ ĐỊNH trong lồng (giữa khung lồng x≈417 / 807 và thẻ): theo biên từng hàng thì ở mũi thẻ dải rơi vào viền
        # thẻ in → mảng sáng hình mũi thẻ.
        vl = np.median(f[rows, SL[0]:SL[1]], axis=1)
        vr = np.median(f[rows, SR[0]:SR[1]], axis=1)
        vl = cv2.GaussianBlur(vl.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=2).reshape(-1, 3)
        vr = cv2.GaussianBlur(vr.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=2).reshape(-1, 3)
        fill = f.copy()
        fill[rows] = vl[:, None, :] * (1 - tt) + vr[:, None, :] * tt
        # Song chắn dọc của lồng: hồ sơ theo cột (tần số cao) ở dải ngay trên thẻ, phủ xuống suốt chiều cao.
        band = f[250:277].mean(0)
        hp = band - cv2.GaussianBlur(band.reshape(1, W, 3), (0, 0), sigmaX=6, sigmaY=0.1).reshape(W, 3)
        hp = np.clip(hp, 0, None)
        fill[rows] += hp[None, :, :] * 0.55
        return f * (1 - m_card) + fill * m_card

    def fill_panel(f):
        # Mảng trơn: nội suy song tuyến (Coons) từ bốn viền vùng nội dung, viền lấy trung vị dải 12 px rồi làm mượt.
        y0, y1, x0, x1 = PANEL
        top = cv2.GaussianBlur(np.median(f[y0 - 14:y0 - 2, x0:x1], axis=0).reshape(1, -1, 3), (0, 0), sigmaX=20, sigmaY=0.1).reshape(-1, 3)
        bot = cv2.GaussianBlur(np.median(f[y1 + 2:y1 + 14, x0:x1], axis=0).reshape(1, -1, 3), (0, 0), sigmaX=20, sigmaY=0.1).reshape(-1, 3)
        lef = cv2.GaussianBlur(np.median(f[y0:y1, x0 - 14:x0 - 2], axis=1).reshape(-1, 1, 3), (0, 0), sigmaX=0.1, sigmaY=20).reshape(-1, 3)
        rig = cv2.GaussianBlur(np.median(f[y0:y1, x1 + 2:x1 + 14], axis=1).reshape(-1, 1, 3), (0, 0), sigmaX=0.1, sigmaY=20).reshape(-1, 3)
        u = np.linspace(0, 1, x1 - x0, dtype=np.float32)[None, :, None]
        v = np.linspace(0, 1, y1 - y0, dtype=np.float32)[:, None, None]
        c00, c01, c10, c11 = f[y0 - 8, x0 - 8], f[y0 - 8, x1 + 7], f[y1 + 7, x0 - 8], f[y1 + 7, x1 + 7]
        patch = (1 - v) * top[None] + v * bot[None] + (1 - u) * lef[:, None] + u * rig[:, None] \
            - ((1 - u) * (1 - v) * c00 + u * (1 - v) * c01 + (1 - u) * v * c10 + u * v * c11)
        g = f.copy(); g[y0:y1, x0:x1] = patch
        return f * (1 - m_panel) + g * m_panel

    def inpaint_text(f, box, thr):
        y0, y1, x0, x1 = box
        crop = np.clip(f[y0:y1, x0:x1], 0, 255).astype(np.uint8)
        g = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        m = (g.astype(np.int16) - cv2.medianBlur(g, 31).astype(np.int16) > thr).astype(np.uint8) * 255
        m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
        f[y0:y1, x0:x1] = cv2.inpaint(crop, m, 5, cv2.INPAINT_TELEA).astype(np.float32)
        return f

    def clean(raw):
        f = prep(raw)
        f = inpaint_text(f, TITLE, 25)
        y0, y1, x0, x1 = LABEL
        lm = np.zeros((H, W), np.uint8); lm[y0:y1, x0:x1] = 255
        f[:y1 + 40, :x1 + 40] = cv2.inpaint(np.clip(f[:y1 + 40, :x1 + 40], 0, 255).astype(np.uint8), lm[:y1 + 40, :x1 + 40], 5, cv2.INPAINT_TELEA).astype(np.float32)
        f = fill_card(f)
        f = fill_panel(f)
        f = f + SHARPEN * (f - cv2.GaussianBlur(f, (0, 0), 1.4))
        return np.clip(f, 0, 255).astype(np.uint8)

    if '--preview' in sys.argv:
        for i in (0, n // 3, n - 1):
            c.set(cv2.CAP_PROP_POS_FRAMES, i); ok, f = c.read()
            cv2.imwrite(f'D:/FCOvv-tmp/bac-prev-{i}.png', clean(f))
        return
    t0 = time.time()
    frames = []
    while True:
        ok, f = c.read()
        if not ok: break
        frames.append(f)
    N = len(frames)
    head = [clean(frames[k]).astype(np.float32) for k in range(XF)]
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), FPS, (W, H))
    # Bắt đầu từ khung XF; XF khung cuối hoà dần sang khung 0 … XF−1 → phát hết quay lại khung XF liền mạch.
    for k in range(XF, N):
        img = clean(frames[k])
        j = k - (N - XF)
        if j >= 0:
            a = (j + 1) / (XF + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + head[j] * a, 0, 255).astype(np.uint8)
        out.write(img)
    out.release()
    print(f'{N - XF} khung, {time.time() - t0:.0f} s, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())