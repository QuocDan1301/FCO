"""Xoá cầu thủ (miniface) khỏi video thẻ EL động → khung thẻ EL động không người, vòng lặp 150 khung (5 s, 30 fps).

Cách dùng:  python -I scripts/make-el-frame-video.py <video thẻ EL> <ra.mp4> [--check <thư mục>]

Video nguồn (bản quay thẻ M. van Basten 256×276, 30 fps):
  - Nền sau cầu thủ (mảnh vàng, tia sáng, cánh) lặp đúng 150 khung; cầu thủ đổi 3 tư thế theo chu kỳ 300 khung:
    A1 nhìn thẳng (291–64), A2 quay đầu (91–164), B nghiêng (190–264), xen giữa là đoạn chuyển (mảnh quét qua người).
  - Ngoài vùng người, khung t và t+150 trùng nhau (kể cả lúc chuyển) → mỗi pha t ∈ [0,150) có 2 mẫu: t và t+150.
  - Mặt nạ người từng tư thế: vùng gần như KHÔNG đổi theo thời gian trong đoạn đứng yên (nền phía sau thì luôn chuyển động),
    trong khung người của mùa (portraits/blank/el.webp) — lấy thành phần lớn nhất, lấp lỗ, nới 2 px.
  - Pha t: điểm nào một mẫu đứng yên không bị người che thì lấy mẫu đó (nền chuyển động thật); phần cả 2 mẫu đều che
    (thân người — 3 tư thế chồng nhau gần hết) lấp bằng nền tĩnh khung trống EL (portraits/blank/el.webp) ghép Poisson
    vào trung bình nền xung quanh; độ phủ làm mềm theo thời gian (±6 khung) + không gian để không nháy / lộ mép.
"""
import sys, os, subprocess
import numpy as np, cv2
import imageio_ffmpeg
sys.stdout.reconfigure(encoding="utf-8")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLANK = os.path.join(ROOT, 'public', 'assets', 'portraits', 'blank', 'el.webp')
CARD = os.path.join(ROOT, 'public', 'assets', 'el-4085-card.webp')   # thẻ EL bất kỳ để căn toạ độ
LOOP, CYCLE = 150, 300
STEADY = [(291, 64), (91, 164), (190, 264)]                          # A1, A2, B (đoạn đứng yên, theo chu kỳ 300)
CORE = [range(5, 61), range(97, 161), range(196, 259)]               # lõi đứng yên hẳn (đo mặt nạ người)


def state(p):
    p %= CYCLE
    for k, (a, b) in enumerate(STEADY):
        if (a <= p <= b) if a <= b else (p >= a or p <= b):
            return k
    return -1


def imread(path):
    return cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_UNCHANGED)


def load(path):
    c = cv2.VideoCapture(path); out = []
    while True:
        ok, f = c.read()
        if not ok:
            break
        out.append(f)
    return np.array(out)


def align(med):
    """Phép đồng dạng video → toạ độ ảnh thẻ (ORB, phần khung thẻ)."""
    card = imread(CARD); a = card[..., 3:] / 255.
    cc = (card[..., :3] * a + 240 * (1 - a)).astype(np.uint8)
    orb = cv2.ORB_create(3000, 1.2, 8, edgeThreshold=8, patchSize=15)
    k1, d1 = orb.detectAndCompute(cv2.cvtColor(med, cv2.COLOR_BGR2GRAY), None)
    k2, d2 = orb.detectAndCompute(cv2.cvtColor(cc, cv2.COLOR_BGR2GRAY), None)
    m = cv2.BFMatcher(cv2.NORM_HAMMING, True).match(d1, d2)
    p1 = np.float32([k1[x.queryIdx].pt for x in m]); p2 = np.float32([k2[x.trainIdx].pt for x in m])
    M, _ = cv2.estimateAffinePartial2D(p1, p2, ransacReprojThreshold=2.0)
    return M


def fill_holes(m):
    ff = m.copy(); h, w = m.shape; mm = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(ff, mm, (0, 0), 1)
    return m | (1 - ff)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    check = sys.argv[sys.argv.index('--check') + 1] if '--check' in sys.argv else None
    fr = load(src); n, H, W = fr.shape[:3]
    assert n >= CYCLE + LOOP, n
    frf = fr.astype(np.float32)

    M = align(np.median(fr, axis=0).astype(np.uint8))
    blank = cv2.warpAffine(imread(BLANK), cv2.invertAffineTransform(M), (W, H), flags=cv2.INTER_AREA)
    region = cv2.dilate((blank[..., 3] > 20).astype(np.uint8), np.ones((15, 15), np.uint8))

    # Mặt nạ người từng tư thế: đứng yên theo thời gian.
    masks = []
    for idx in CORE:
        sd = frf[list(idx)].std(0).max(2)
        m = ((sd < 4) & (region > 0)).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        _, lab, st, _ = cv2.connectedComponentsWithStats(m)
        m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
        masks.append(cv2.dilate(fill_holes(m), np.ones((5, 5), np.uint8)))
    U = np.max(masks, axis=0) > 0

    # Mẫu nền từng pha + độ lộ nền.
    samp = np.zeros((LOOP, H, W, 3), np.float32); vis = np.zeros((LOOP, H, W), np.float32)
    for t in range(LOOP):
        cand = [p for p in (t, t + LOOP, t + CYCLE, t + CYCLE + LOOP) if p < n]
        base = cand[0]
        samp[t] = frf[base]
        got = np.zeros((H, W), bool)
        for p in cand:
            k = state(p)
            if k < 0:
                continue
            ok = (masks[k] == 0) & ~got
            samp[t][ok] = frf[p][ok]; got |= ok
        vis[t] = got
    vis[:, ~U] = 1

    # Nền tĩnh cho chỗ không bao giờ lộ: khung trống EL ghép Poisson vào trung bình nền.
    never = vis.sum(0) == 0
    cnt = np.maximum(vis.sum(0), 1)[..., None]
    mean = (samp * vis[..., None]).sum(0) / cnt
    hole = cv2.dilate(never.astype(np.uint8), np.ones((5, 5), np.uint8))
    meanb = cv2.inpaint(np.clip(mean, 0, 255).astype(np.uint8), never.astype(np.uint8), 5, cv2.INPAINT_TELEA)
    b = blank[..., :3].copy(); ba = blank[..., 3]
    b = cv2.inpaint(b, (ba < 128).astype(np.uint8), 5, cv2.INPAINT_TELEA)   # chỗ khung trống không phủ: nối liền màu
    ys, xs = np.nonzero(hole); ctr = ((xs.min() + xs.max() + 1) // 2, (ys.min() + ys.max() + 1) // 2)
    pad = cv2.copyMakeBorder(hole * 255, 0, 0, 0, 0, cv2.BORDER_CONSTANT)
    F = cv2.seamlessClone(b, meanb, pad, ctr, cv2.NORMAL_CLONE).astype(np.float32)

    # Trọng số lộ nền: mềm theo thời gian (vòng) + không gian.
    k = 6
    wt = np.zeros_like(vis)
    for t in range(LOOP):
        wt[t] = np.mean([vis[(t + d) % LOOP] for d in range(-k, k + 1)], axis=0)
    wt = np.minimum(wt, vis)                  # chỗ đang bị che ở pha này không dùng mẫu
    wt = np.array([cv2.GaussianBlur(w, (0, 0), 1.6) for w in wt]) * U + (~U)
    wt = np.minimum(wt + (vis.sum(0) == LOOP), 1)

    out = samp * wt[..., None] + F[None] * (1 - wt[..., None])
    out = np.clip(out + 0.5, 0, 255).astype(np.uint8)

    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ff, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
           '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', dst]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for _ in range(2):                         # 2 vòng = 10 s
        for f in out:
            pr.stdin.write(f.tobytes())
    pr.stdin.close(); pr.wait()
    print('ghi', dst, out.shape, 'chỗ lấp nền tĩnh', int(never.sum()), 'px')

    if check:
        os.makedirs(check, exist_ok=True)
        idx = list(range(0, LOOP, 10))
        top = np.hstack([fr[i] for i in idx[:8]]); bot = np.hstack([out[i] for i in idx[:8]])
        top2 = np.hstack([fr[i] for i in idx[7:15]]); bot2 = np.hstack([out[i] for i in idx[7:15]])
        cv2.imwrite(os.path.join(check, 'el-frame-check.png'), np.vstack([top, bot, top2, bot2]))
        cv2.imwrite(os.path.join(check, 'el-frame-zoom.png'),
                    cv2.resize(np.hstack([fr[30], out[30], out[100]]), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC))


if __name__ == '__main__':
    main()
