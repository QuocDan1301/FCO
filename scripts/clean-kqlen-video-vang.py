"""Làm sạch video kết quả LÊN CẤP mức VÀNG (+8 … +10) — người dùng 2026-11-28: kqlen-vang.mp4.

Gốc 2058×1080, 30 hình/giây, 5,2 s; cắt giữa x 93–1965 → 1872×1080. Khung 0 thẻ loé trắng, máy quay lùi tới khung STAT rồi đứng yên.
  • Cầu thủ 3D đi vào từ khung ~75 và chỉ ở nửa PHẢI → lật MIRROR (42 %) bên trái sang phải ở mọi khung (cảnh đối xứng quanh thẻ).
  • Tiêu đề "Nâng cấp thành công · BP" (chữ giao diện, đứng yên trên màn hình): máy quay đứng yên → thay ô HEADER bằng ô cùng chỗ ở khung
    đã tắt tiêu đề có viền giống nhất (như kqlen bạc); máy quay còn lùi (khung < STAT) → nền tĩnh đã tắt tiêu đề co giãn theo máy quay.
  • Nhãn nhắc giờ chơi góc trên trái: inpaint trên khung gốc. Thanh kết quả in ở đáy: y ≥ BAR_Y lấy từ khung BAR_SRC (ngay trước khi hiện).
  • Thẻ in (Yeray) trong lồng: lòng thẻ lấp trên nền tĩnh như clean-kqlen-video-bac.py (nội suy ngang từ dải trong lồng + song chắn dọc),
    đoạn máy quay lùi thì co giãn nền tĩnh theo độ phóng (như clean-kqrot-video.py).
Tư thế thẻ: dò mảng trắng (measure) + bù viền tím như clean-dapthe-video-vang.py; khung đầu nối khung cuối dapthe-vang (upgrade-track-vang.ts).
Ra kqlen-vang-v1.webm + src/upgrade-result-track-vang.ts. Chạy: python -I scripts/clean-kqlen-video-vang.py [--preview]
"""
import importlib.util, json, os, re, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('kb', os.path.join(ROOT, 'scripts', 'clean-kqlen-video-bac.py'))
kb = importlib.util.module_from_spec(spec); spec.loader.exec_module(kb)
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-vang.mp4')
OUT = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-vang-v1.webm')
TRACK = os.path.join(ROOT, 'src', 'upgrade-result-track-vang.ts')
H, W, X0 = 1080, 1872, 93
LABEL_SRC = (0, 0, 215, 80)
MIRROR, SEAM = 0.42, 60
HEADER = (560, 90, 1315, 235)            # x0, y0, x1, y1 (gồm cả mũi tên vàng hai đầu lúc tiêu đề hiện)
BIG, PRE_K = (400, 55, 1470, 285), 2     # ô tiêu đề lúc mới hiện (to + mờ); khung cuối chưa có tiêu đề
BAR_Y = 900
CAGE_L, CAGE_R = (760, 784), (1088, 1112)
W_FIX, B_FIX = 305 / 278, 10 / 278
LOOP_XFADE = 8
CY = 600.0


def main():
    c = cv2.VideoCapture(SRC)
    lm = np.zeros((H, int(c.get(3))), np.uint8); lm[LABEL_SRC[1]:LABEL_SRC[3], LABEL_SRC[0]:LABEL_SRC[2]] = 255
    raw = []
    while True:
        ok, f = c.read()
        if not ok: break
        raw.append(kb.inpaint(f, lm, 4)[:, X0:X0 + W].copy())
    N = len(raw)
    w = int(W * MIRROR); xs = np.arange(W, dtype=np.float32)
    u = np.clip((xs - (W - w)) / SEAM, 0, 1); am = (u * u * (3 - 2 * u))[None, :, None]
    S = [np.clip(f.astype(np.float32) * (1 - am) + cv2.flip(f, 1).astype(np.float32) * am, 0, 255).astype(np.uint8) for f in raw]
    # Mốc thời gian
    # Nét chữ tiêu đề: năng lượng cạnh (ảnh − mờ) ở dòng chữ; tiêu đề tắt dần 3 khung → mốc tắt = lúc cạnh về mức nền (< 2,2).
    def edge(f):
        g = cv2.cvtColor(np.ascontiguousarray(f[120:240, 700:1200]), cv2.COLOR_BGR2GRAY).astype(np.float32)
        return float(np.abs(g - cv2.GaussianBlur(g, (0, 0), 3)).mean())
    tedge = [edge(f) for f in raw]
    HEADER_ON = next(k for k in range(1, N) if tedge[k] > 10)
    HEADER_GONE = next(k for k in range(HEADER_ON + 20, N) if tedge[k] < 2.2)
    green = [float(((lambda h: (h[..., 0] > 45) & (h[..., 0] < 85) & (h[..., 1] > 120) & (h[..., 2] > 150))(
        cv2.cvtColor(np.ascontiguousarray(f[1000:1065, 1440:1680]), cv2.COLOR_BGR2HSV))).mean()) for f in raw]
    bar_on = next(k for k in range(N) if green[k] > 0.05)
    ref_b = S[bar_on - 30][BAR_Y:].astype(np.int16)
    BAR_SRC = max(k for k in range(bar_on - 30, bar_on) if np.abs(S[k][BAR_Y:].astype(np.int16) - ref_b).mean() < 1.0)
    # Tư thế thẻ
    meas = []
    for f in raw:
        try:
            x, b, wd = kb.measure(f); meas.append((x, b + B_FIX * wd, wd * W_FIX))
        except Exception:
            meas.append((np.nan, np.nan, np.nan))
    meas = np.array(meas)
    STAT = next(k for k in range(5, N - 3) if np.allclose(meas[k], meas[k + 3], atol=1.0))
    p1 = tuple(np.median(meas[STAT:STAT + 40], axis=0))
    last = re.findall(r'\[([\d.]+),([\d.]+),([\d.]+)\]', open(os.path.join(ROOT, 'src', 'upgrade-track-vang.ts'), encoding='utf-8').read())[-1]
    p0 = (float(last[1]), float(last[2]), float(last[0]))
    K5 = 5
    poses = []
    for k in range(N):
        if k >= STAT: poses.append(p1)
        elif k >= K5: poses.append(tuple(meas[k]))
        else:
            t = k / K5; t = t * t * (3 - 2 * t)
            poses.append(tuple(a + (b - a) * t for a, b in zip(p0, meas[K5])))
    print('header', HEADER_ON, HEADER_GONE, 'bar', bar_on, BAR_SRC, 'static from', STAT, 'p0', [round(v, 1) for v in p0], 'p1', [round(v, 1) for v in p1])

    # Tiêu đề
    hx0, hy0, hx1, hy1 = HEADER
    hb = np.zeros((H, W), np.uint8); hb[hy0:hy1, hx0:hx1] = 1
    ring = (cv2.dilate(hb, np.ones((97, 97), np.uint8)) > 0) & (hb == 0)
    ah = np.maximum(cv2.GaussianBlur(cv2.dilate(hb, np.ones((25, 25), np.uint8)).astype(np.float32), (0, 0), 14), hb.astype(np.float32))[..., None]
    on_idx = list(range(max(STAT, HEADER_ON + 3), HEADER_GONE - 6, 3)); off_idx = list(range(HEADER_GONE, N, 2))
    med_on = np.median(np.stack([S[k][hy0:hy1, hx0:hx1] for k in on_idx]), axis=0)
    med_off = np.median(np.stack([S[k][hy0:hy1, hx0:hx1] for k in off_idx]), axis=0)
    td = (np.abs(med_on.astype(np.int16) - med_off.astype(np.int16)).max(2) > 28).astype(np.uint8)
    text_mask = np.zeros((H, W), np.uint8)
    text_mask[hy0:hy1, hx0:hx1] = cv2.dilate(cv2.morphologyEx(td, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) * 255
    ab = np.zeros((H, W), np.float32); ab[BAR_Y:, :] = 1; ab = cv2.GaussianBlur(ab, (0, 0), 6)[..., None]
    bottom = S[BAR_SRC].astype(np.float32)

    def cam(k):
        X, B, Wd = poses[k]; s = Wd / p1[2]; dx = X - p1[0]; dy = B - (s * (p1[1] - CY) + CY)
        return np.float32([[s, 0, p1[0] - s * p1[0] + dx], [0, s, CY - s * CY + dy]])
    # Nền tĩnh đã tắt tiêu đề (trung vị các khung sau HEADER_GONE): máy quay còn lùi thì co giãn theo độ phóng của khung đó rồi dán ô tiêu đề
    # (inpaint nét chữ để sót mẩu huy hiệu / chấm trắng — người dùng 2026-11-28 bản xem thử).
    Moff = np.median(np.stack([S[k] for k in off_idx]), axis=0).astype(np.uint8)

    # Tiêu đề hiện dần (khung PRE_K+1 … HEADER_ON−1: mờ, to hơn, tràn ô HEADER): dán ô lớn BIG từ khung PRE_K (chưa có tiêu đề) co giãn theo máy quay.
    bx0, by0, bx1, by1 = BIG
    mb = np.zeros((H, W), np.float32); mb[by0:by1, bx0:bx1] = 1
    mb = np.maximum(cv2.GaussianBlur(mb, (0, 0), 10), cv2.erode(mb, np.ones((21, 21), np.uint8)))[..., None]

    def pre(k):
        f = S[k].copy()
        if PRE_K < k < HEADER_ON:
            A3 = np.vstack([cam(k), [0, 0, 1]]) @ np.linalg.inv(np.vstack([cam(PRE_K), [0, 0, 1]]))
            src = cv2.warpAffine(S[PRE_K], A3[:2].astype(np.float32), (W, H), borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
            f = np.clip(f.astype(np.float32) * (1 - mb) + src * mb, 0, 255).astype(np.uint8)
        if HEADER_ON <= k < HEADER_GONE:
            if k < STAT:
                # Máy quay còn lùi, đèn sân khấu chưa bật (nền tĩnh không khớp; các khung trước đó tiêu đề đã hiện mờ): dò nét chữ NGAY TRÊN
                # KHUNG ĐÓ — chữ trắng sáng hơn trung vị cục bộ + huy hiệu / mũi tên vàng — rồi inpaint đúng các nét (chỉ 0,35 s lúc thẻ loé).
                crop = f[hy0:hy1, hx0:hx1]
                g = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
                hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
                m = (g.astype(np.int16) - cv2.medianBlur(g, 31).astype(np.int16) > 20) | ((hsv[..., 0] > 12) & (hsv[..., 0] < 40) & (hsv[..., 1] > 90) & (hsv[..., 2] > 110))
                m = cv2.dilate(m.astype(np.uint8) * 255, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
                f[hy0:hy1, hx0:hx1] = cv2.inpaint(np.ascontiguousarray(crop), m, 6, cv2.INPAINT_TELEA)
            else:
                ring_now = f[ring].astype(np.int16)
                s = min(off_idx, key=lambda s: int(np.abs(S[s][ring].astype(np.int16) - ring_now).mean()))
                src = S[s].astype(np.float32)
                src = src * np.clip((ring_now.mean(0) + 1) / (src[ring].mean(0) + 1), 0.7, 1.4)
                f = np.clip(f.astype(np.float32) * (1 - ah) + src * ah, 0, 255).astype(np.uint8)
        if k > BAR_SRC:
            f = np.clip(f.astype(np.float32) * (1 - ab) + bottom * ab, 0, 255).astype(np.uint8)
        return f
    P = [pre(k) for k in range(N)]

    # Lòng thẻ trên nền tĩnh
    M = np.median(np.stack(P[STAT::3]), axis=0).astype(np.float32)
    X1, B1, W1 = p1; Hc1 = kb.ASPECT * W1
    zone = np.zeros((H, W), np.uint8)
    cv2.fillPoly(zone, [np.stack([X1 - W1 / 2 + kb.CARD_PTS[:, 0] * W1, (B1 - Hc1) + kb.CARD_PTS[:, 1] * Hc1], 1).astype(np.int32)], 255)
    zone = cv2.dilate(zone, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    zr = np.where(zone.any(1))[0]
    vl = np.median(M[zr, CAGE_L[0]:CAGE_L[1]], axis=1); vr = np.median(M[zr, CAGE_R[0]:CAGE_R[1]], axis=1)
    tt = np.clip((xs[None, :] - CAGE_L[1]) / (CAGE_R[0] - CAGE_L[1]), 0, 1)[..., None]
    fillM = M.copy(); fillM[zr] = vl[:, None, :] * (1 - tt) + vr[:, None, :] * tt
    ytop = int(zr.min())
    band = M[max(0, ytop - 40):ytop - 6].mean(0)
    hp = np.clip(band - cv2.GaussianBlur(band.reshape(1, W, 3), (0, 0), sigmaX=6, sigmaY=0.1).reshape(W, 3), 0, None)
    fillM[zr] += hp[None] * 0.55
    mz = np.maximum(cv2.GaussianBlur(zone.astype(np.float32) / 255, (0, 0), 3), (cv2.erode(zone, np.ones((7, 7), np.uint8)) > 0).astype(np.float32))[..., None]
    Mc = np.clip(M * (1 - mz) + fillM * mz, 0, 255).astype(np.uint8); M = M.astype(np.uint8)
    core1 = kb.card_core_soft(p1, H, W)

    def final(k):
        f = P[k]
        if k >= STAT:
            return kb.clean_with_background(f, M, Mc, core1)
        A = cam(k)
        Mw = cv2.warpAffine(M, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        Mcw = cv2.warpAffine(Mc, A, (W, H), borderMode=cv2.BORDER_REPLICATE)
        core = kb.card_core_soft(poses[k], H, W)
        Bd = f.astype(np.float32) - Mw.astype(np.float32)
        Bl = kb._lowpass(Bd, 1 - core[..., 0], 50)
        return np.clip(f.astype(np.float32) * (1 - core) + (Mcw.astype(np.float32) + Bl) * core, 0, 255).astype(np.uint8)

    LOOP_FROM = max(HEADER_GONE + 4, BAR_SRC + 6)
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, (W, H))
    keys = []
    for k in range(N):
        img = final(k)
        j = k - (N - LOOP_XFADE)
        if j >= 0:
            a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            img = np.clip(img.astype(np.float32) * (1 - a) + final(LOOP_FROM + j).astype(np.float32) * a, 0, 255).astype(np.uint8)
        if '--preview' in sys.argv and (k % 15 == 0 or 4 <= k <= 16 or 100 <= k <= 110):
            cv2.imwrite(rf'D:\FCOvv-tmp\kqv-p{k:03d}.jpg', img)
        out.write(img)
        p = poses[k]; keys.append([round(float(p[2]), 1), round(float(p[0]), 1), round(float(p[1]), 1)])
    out.release()
    ts = ('// Tư thế thẻ in trong kqlen-vang-v1.webm (mức vàng, khung 1872×1080) từng khung 30 hình/giây: [rộng, tâm x, đáy] (scripts/clean-kqlen-video-vang.py).\n'
          '// Đoạn đầu máy quay lùi ra từ thẻ loé trắng, sau đó thẻ đứng yên. RESULT_LOOP_FROM: phát hết thì quay lại mốc này (giây).\n'
          'export const RESULT_TRACK_FPS = 30;\n'
          f'export const RESULT_LOOP_FROM = {round(LOOP_FROM / 30, 3)};\n'
          'export const RESULT_TRACK: readonly (readonly [number, number, number])[] = ' + json.dumps(keys).replace(' ', '') + ';\n')
    open(TRACK, 'w', encoding='utf-8', newline='\n').write(ts)
    print(f'{N} frames, {os.path.getsize(OUT) / 1e6:.1f} MB, loop from {LOOP_FROM}')


if __name__ == '__main__':
    sys.exit(main())