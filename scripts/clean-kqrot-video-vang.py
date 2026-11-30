"""Làm sạch video thẻ rớt mức VÀNG (đập +8 … +10 thất bại) — public/assets/update/kqrot-vang.mp4 (người dùng 2026-11-28).

Bản sao clean-kqrot-video-bac.py có sửa: gốc 30 hình/giây (không bỏ khung); tư thế đứng yên cố định P1 (= cuối kqlen-vang), đoạn máy quay
lùi dò độ phóng bằng bề rộng phần sáng của thẻ (measure dò nhầm thẻ BLD trắng xám, estimate_zoom sai ở khung loé); dải trong lồng theo khung vàng; vùng lấp nới rộng
(hoa văn BLD).

Mô tả bản bạc:

Bản sao của scripts/clean-kqrot-video.py (bản đồng) có sửa: gốc 120 hình/giây (lấy 1/4), khung đầu nối cuối dapthe-bac (tư thế cuối
src/upgrade-track-bac.ts), tư thế đứng yên = cuối kqlen-bac; thẻ in trong LỒNG THÉP → lấp lòng thẻ kiểu clean-kqlen-video-bac.py
(nội suy ngang từ dải trong lồng + song chắn dọc) thay cho card_geometry / clean_card_static của bản đồng.

Mô tả bản đồng:

Gốc 2058×1080 60 hình/giây, 12 s: thẻ loé trắng (khung đầu trùng kqlen.mp4) → thẻ cháy, lửa + khói bốc → máy quay lùi nhẹ rồi đứng
yên đúng tư thế cuối của kqlen (cùng bục, cùng chỗ thẻ) → khói trôi hai bên, thanh "Nâng cấp thất bại" in sẵn trồi lên ở đáy.
Cắt giữa còn 1872×1080 (khớp các video khác), giảm 30 hình/giây; xoá nhãn 00+, thẻ in (thẻ thật trong game che), thanh kết quả.
Dùng lại các hàm làm sạch của scripts/clean-kqlen-video.py. Ra kqrot-bac-v1.webm (VP9) + src/upgrade-fail-track-bac.ts.
Chạy: python -I scripts/clean-kqrot-video-bac.py [--probe|--preview]
"""
import importlib.util, os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('kq', os.path.join(ROOT, 'scripts', 'clean-kqlen-video-bac.py'))
kq = importlib.util.module_from_spec(spec); spec.loader.exec_module(kq)

SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'kqrot-vang.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'kqrot-vang-v1.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-fail-track-vang.ts')
TMP = r'D:\FCOvv-tmp\kqrotvang-work'
STEP = 1
P1 = (935.5, 733.7, 297.3)
CAGE_L, CAGE_R = (760, 784), (1088, 1112)
ZONE_DIL = 25                         # 120 → 30 hình/giây
H, W, X0 = 1080, 1872, 93
LABEL = (0, 0, 175, 72)          # toạ độ khung gốc 2058 px
BAR_Y = 880


def main():
    os.makedirs(TMP, exist_ok=True)
    c = cv2.VideoCapture(SRC)
    n60 = int(c.get(cv2.CAP_PROP_FRAME_COUNT)); N = (n60 + STEP - 1) // STEP
    frames = np.memmap(os.path.join(TMP, 'frames.dat'), np.uint8, 'w+', shape=(N, H, W, 3))
    lm = np.zeros((1080, int(c.get(3))), np.uint8); lm[LABEL[1]:LABEL[3], LABEL[0]:LABEL[2]] = 255
    k = 0
    for i in range(n60):
        ok, f = c.read()
        if not ok: break
        if i % STEP: continue
        f = kq.inpaint(f, lm, 4)
        frames[k] = f[:, X0:X0 + W]; k += 1
    N = k
    # Thanh kết quả in: nút "Tiếp" xanh lá ở (1460–1650, 1015–1050).
    green = [float(((lambda h: (h[..., 0] > 45) & (h[..., 0] < 85) & (h[..., 1] > 120) & (h[..., 2] > 150))(
        cv2.cvtColor(np.ascontiguousarray(frames[k][1000:1065, 1440:1680]), cv2.COLOR_BGR2HSV))).mean()) for k in range(N)]
    bar_on = next(k for k in range(N) if green[k] > 0.05)
    # Thanh tối + chữ hiện dần ~10 khung trước nút: khung cuối mà dải đáy còn y như khung bar_on − 40 (chênh < 0,5).
    ref_b = frames[bar_on - 40][BAR_Y:].astype(np.int16)
    BAR_SRC = max(k for k in range(bar_on - 40, bar_on) if np.abs(frames[k][BAR_Y:].astype(np.int16) - ref_b).mean() < 0.5)
    print('bar button at', bar_on, 'bar src', BAR_SRC)
    # Thẻ in BLD trắng xám (cả thẻ ít màu) → measure dò mảng trắng nhầm chỗ sau khung ~12. Tư thế đứng yên = cuối kqlen-vang (đo tay ở khung
    # tĩnh: thân thẻ x 787–1083, đáy ~734); đoạn máy quay lùi: độ phóng + dời của máy quay so với khung tĩnh K_REF, dò bằng tương quan pha
    # trên ảnh cạnh của NỀN (bỏ dải thẻ / tiêu đề — estimate_zoom), khung 0 nối khung cuối dapthe-vang.
    CY = 600.0
    import re
    p1 = P1
    last = re.findall(r'\[([\d.]+),([\d.]+),([\d.]+)\]', open(os.path.join(ROOT, 'src', 'upgrade-track-vang.ts'), encoding='utf-8').read())[-1]
    p0 = (float(last[1]), float(last[2]), float(last[0]))   # tâm x, đáy, rộng — khung cuối video đập vàng
    # Độ phóng đoạn máy quay lùi: bề rộng phần SÁNG của thẻ ở giữa thân (hàng 430–560) so với khung tĩnh (dò nền bằng estimate_zoom sai ở
    # khung loé; measure bị quầng làm phình). Khung 1–2 quầng loé còn phình → nội suy từ khung 0 (nối cuối dapthe-vang) tới khung 3;
    # không cho phóng tăng lại (lửa bốc làm phình phần sáng sau khi đã đứng yên).
    def bright_w(f):
        g = cv2.cvtColor(np.array(f), cv2.COLOR_BGR2GRAY)[430:560, 600:1270].astype(np.float32).mean(0)
        xs_ = np.where(g > 120)[0]
        return float(xs_.max() - xs_.min()) if len(xs_) else np.nan
    ref_w = float(np.median([bright_w(frames[k]) for k in (9, 10, 11)]))   # vừa đứng yên (nhìn tận mắt), cùng độ loé với các khung đầu
    s0 = p0[2] / p1[2]
    sv = [s0] + [bright_w(frames[k]) / ref_w for k in range(1, 30)]
    sv[1] = s0 + (sv[3] - s0) / 3; sv[2] = s0 + 2 * (sv[3] - s0) / 3
    for k in range(1, 30): sv[k] = min(sv[k], sv[k - 1])
    STAT = next(k for k in range(3, 30) if sv[k] < 1.005)
    sc = {k: (sv[k], 0.0, 0.0) for k in range(STAT)}
    if '--probe' in sys.argv:
        print('ref_w', ref_w, [round(v, 3) for v in sv[:STAT + 1]], 'STAT', STAT); return
    print('static from', STAT)

    def cam(k):
        return (1.0, 0.0, 0.0) if k >= STAT else sc[k]

    def pose(k):
        s, dx, dy = cam(k)
        return (p1[0] + dx, s * (p1[1] - CY) + CY + dy, s * p1[2])
    bottom = frames[BAR_SRC].astype(np.float32)
    ab = np.zeros((H, W), np.float32); ab[BAR_Y:, :] = 1; ab = cv2.GaussianBlur(ab, (0, 0), 8)[..., None]

    def pre(k):
        f = np.array(frames[k])
        if k > BAR_SRC:
            f = np.clip(f.astype(np.float32) * (1 - ab) + bottom * ab, 0, 255).astype(np.uint8)
        return f
    M = np.median(np.stack([pre(s) for s in range(max(STAT, 0), N, 3)]), axis=0).astype(np.uint8)
    # Lòng thẻ trong lồng (như clean-kqlen-video-bac.py): nội suy ngang từ dải trong lồng hai bên + song chắn dọc ở dải trên thẻ.
    Mf = M.astype(np.float32)
    X1, B1, W1 = p1; Hc1 = kq.ASPECT * W1
    zone = np.zeros((H, W), np.uint8)
    cv2.fillPoly(zone, [np.stack([X1 - W1 / 2 + kq.CARD_PTS[:, 0] * W1, (B1 - Hc1) + kq.CARD_PTS[:, 1] * Hc1], 1).astype(np.int32)], 255)
    zone = cv2.dilate(zone, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (ZONE_DIL, ZONE_DIL)))
    zr = np.where(zone.any(1))[0]
    (l0, l1), (r0, r1) = CAGE_L, CAGE_R
    vl = np.median(Mf[zr, l0:l1], axis=1); vr = np.median(Mf[zr, r0:r1], axis=1)
    tt = np.clip((np.arange(W, dtype=np.float32)[None, :] - l1) / (r0 - l1), 0, 1)[..., None]
    fillM = Mf.copy(); fillM[zr] = vl[:, None, :] * (1 - tt) + vr[:, None, :] * tt
    ytop = int(zr.min())
    band = Mf[max(0, ytop - 40):ytop - 6].mean(0)
    hp = np.clip(band - cv2.GaussianBlur(band.reshape(1, W, 3), (0, 0), sigmaX=6, sigmaY=0.1).reshape(W, 3), 0, None)
    fillM[zr] += hp[None] * 0.55
    mz = np.maximum(cv2.GaussianBlur(zone.astype(np.float32) / 255, (0, 0), 3), (cv2.erode(zone, np.ones((7, 7), np.uint8)) > 0).astype(np.float32))[..., None]
    Mc = np.clip(Mf * (1 - mz) + fillM * mz, 0, 255).astype(np.uint8)
    geo = None
    cv2.imwrite(os.path.join(TMP, 'Mc.png'), Mc)
    core1 = kq.card_core_soft(p1, H, W)

    def final(k):
        f = pre(k)
        if k >= STAT:
            return kq.clean_with_background(f, M, Mc, core1)
        # Máy quay còn lùi: nền tĩnh co giãn theo độ phóng; chỉ thay THÂN THẺ (lửa, khói, quầng quanh thẻ giữ nguyên).
        s, dx, dy = cam(k); X = p1[0]
        A = np.float32([[s, 0, X - s * X + dx], [0, s, CY - s * CY + dy]])
        Mw = cv2.warpAffine(M, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mcw = cv2.warpAffine(Mc, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        core = kq.card_core_soft(pose(k), H, W)
        B = f.astype(np.float32) - Mw.astype(np.float32)
        Bl = kq._lowpass(B, 1 - core[..., 0], 50)
        out = f.astype(np.float32) * (1 - core) + (Mcw.astype(np.float32) + Bl) * core
        return np.clip(out, 0, 255).astype(np.uint8)

    LOOP_FROM, LOOP_XFADE = max(STAT, BAR_SRC + 20), 12
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, (W, H))
    keys = []
    for k in range(N):
        img = final(k)
        j = k - (N - LOOP_XFADE)
        if j >= 0:
            a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + final(LOOP_FROM + j).astype(np.float32) * a, 0, 255).astype(np.uint8)
        if '--preview' in sys.argv and k % 15 == 0:
            cv2.imwrite(os.path.join(TMP, f'p-{k:03d}.jpg'), img)
        out.write(img)
        p = pose(k); keys.append([round(float(p[2]), 1), round(float(p[0]), 1), round(float(p[1]), 1)])
    out.release()
    import json
    ts = ('// Tư thế thẻ in trong kqrot-vang-v1.webm (mức vàng, khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-kqrot-video-vang.py).\n'
          '// Thẻ cháy, máy quay lùi nhẹ rồi đứng yên. FAIL_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const FAIL_TRACK_FPS = 30;\n'
          f'export const FAIL_LOOP_FROM = {round(LOOP_FROM / 30, 3)};\n'
          'export const FAIL_TRACK: readonly (readonly [number, number, number])[] = ' + json.dumps(keys).replace(' ', '') + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    del frames
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, loop from {LOOP_FROM}')


if __name__ == '__main__':
    sys.exit(main())