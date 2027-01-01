"""Khung động mùa kỷ niệm TFC, lặp 8 giây: sáng leo cầu thang -> chạy quanh sân -> cánh bung ra -> lông vũ rơi -> vệt lướt -> cánh rút lại.
Cần chạy trước make-anniv-frame.py (có chân dung + cờ) và make-anniv-wing.py.
Ra: TFC-Anniversary-khung-dong.webp (bản nhẹ cho game) và TFC-Anniversary-dong.mp4 (xem thử cả thẻ)."""
import os, re, sys
for v in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'): os.environ[v] = '1'   # mỗi tiến trình một luồng
from multiprocessing import Pool
from pathlib import Path
import numpy as np, cv2
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'outputs'
W, H, K = 640, 960, 640 / 1024
DUR, FPS, GAME_W, GAME_STEP = 8.0, 60, 308, 6   # bản game: 308 px, 10 fps (như khung MY)
GOLD = np.array([255, 190, 84], np.float32) / 255
WARM = np.array([255, 232, 178], np.float32) / 255
CX, CY = 513, 706
WX, WY = 620, 450     # gốc cánh
PX, PY = 612, 448     # tâm quạt
T_OPEN, OPEN_LEN = 1.9, 2.6             # bắt đầu mở / mở trong bao lâu
T_CLOSE, CLOSE_LEN = 5.4, 2.45           # bắt đầu rút cánh / rút trong bao lâu
T_GONE = T_CLOSE + CLOSE_LEN
WB = np.s_[:int(1070 * K), int(350 * K):]   # vùng ảnh có cánh, chỉ tính trong đây cho nhanh
EACH = 1.25                              # mỗi lớp lông mở trong bao lâu
G = {}

def setup():
    im = Image.open(OUT / 'TFC-Anniversary-khung-khong-canh.png').resize((W, H), Image.LANCZOS)
    a = np.array(im).astype(np.float32)
    G['plate'] = np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3]])
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    G['x'], G['y'] = x, y = (xx + .5) / K, (yy + .5) / K
    G['lum'] = np.clip((a[..., :3].max(2) - 50) / 190, 0, 1) ** 1.3
    G['r'], G['th'] = np.hypot(x - CX, y - CY), np.arctan2(y - CY, x - CX)
    ss = lambda v, lo, hi: (lambda q: q * q * (3 - 2 * q))(np.clip((v - lo) / (hi - lo), 0, 1))
    z = np.load(OUT / 'TFC-Anniversary-lop-canh.npz'); G['layers'] = []
    for n in z['names']:
        w = np.array(Image.fromarray(z[str(n)], 'RGBA').resize((W, H), Image.LANCZOS)).astype(np.float32)
        m = (w[..., 3] > 128) & (w[..., :3].max(2) > 95)
        an = np.rad2deg(np.arctan2(y - PY, x - PX))[m]; an = np.where(an > 120, an - 360, an); rd = np.hypot(x - PX, y - PY)[m]
        far = rd > np.percentile(rd, 97)
        G['layers'].append(dict(img=np.dstack([w[..., :3] * w[..., 3:] / 255, w[..., 3]]), slot=float(np.average(an, weights=rd)), tip=float(an[far].mean()), len=float(rd.max()),
                                lum=(np.clip((w[..., :3].max(2) - 90) / 165, 0, 1) ** 1.6 * w[..., 3] / 255).astype(np.float32)))
    # Thứ tự mở: từ lông dưới phải lên cụm trái; lông lớn mở trước, lông nằm dưới nó trượt ra sau nên không lơ lửng
    for n, l in zip(z['names'], G['layers']): l['order'] = 'O P N L M2 M1 K2 J K1 F I H G E D2 D1 C Cx Bx B A'.split().index(str(n))
    G['dx'], G['dy'] = x - PX, y - PY
    G['pr'] = np.hypot(x - PX, y - PY)
    G['sprites'] = [plume(s) for s in range(4)]
    st = np.array(eval(re.search(r'stairs=(\[\[.*?\]\])', (ROOT / 'TFC-Anniversary.html').read_text('utf8')).group(1)), float)
    st = st[np.argsort(st[:, 1])]
    cx, hw = (np.interp(y[:, 0], st[:, 1], st[:, c]).astype(np.float32)[:, None] for c in (0, 2))
    G['stair'] = np.clip((hw * .98 - np.abs(x - cx)) / 10, 0, 1) * ss(y, 765, 800) * (1 - ss(y, 1255, 1275))
    G['stop'] = st[0, 1]
    rng = np.random.default_rng(11)
    G['dust'] = [(rng.uniform(135, 890), rng.uniform(0, 1), int(rng.integers(1, 3)), rng.uniform(1.6, 4.2), rng.uniform(0, 6.28)) for _ in range(70)]
    G['shard'] = [(rng.uniform(0, 6.28), rng.uniform(330, 760), rng.uniform(3, 7.5), rng.uniform(0, .16)) for _ in range(22)]
    G['fall'] = [(rng.uniform(600, 960), rng.uniform(150, 420), T_OPEN + 1.3 + rng.uniform(0, .6), rng.uniform(3, 4.2), rng.uniform(74, 112),
                  rng.uniform(-330, 60), rng.uniform(-90, 40), rng.uniform(24, 52), rng.uniform(1.5, 2.3), rng.uniform(0, 6.28), int(rng.integers(4))) for _ in range(13)]
    G['fall'] += [(rng.uniform(560, 970), rng.uniform(150, 560), rng.uniform(T_OPEN + 2.1, T_CLOSE + .7), rng.uniform(2.4, 3.4), rng.uniform(64, 98),
                   rng.uniform(-60, 20), 0, rng.uniform(22, 46), rng.uniform(1.5, 2.3), rng.uniform(0, 6.28), int(rng.integers(4))) for _ in range(15)]
    # Hào quang ngoài viền thẻ: mờ dần theo khoảng cách, tắt hẳn trước mép ảnh
    edge = np.minimum(np.minimum(x, 1024 - x), np.minimum(y, 1536 - y))
    G['edge'] = np.clip(edge / 45, 0, 1)
    G['over'] = np.array(Image.open(OUT / 'TFC-Anniversary-lop-cau-thu.png').resize((W, H), Image.LANCZOS)).astype(np.float32)

def unfold(t, k, n):
    """Độ mở 0..1 của lớp thứ k (theo thứ tự góc): các lớp vào nhịp cách đều nhau, mỗi lớp mở chậm và gối lên lớp sau."""
    sm = lambda q: q * q * q * (q * (q * 6 - 15) + 10)
    a = np.clip((t - T_OPEN - k / (n - 1) * (OPEN_LEN - EACH)) / EACH, 0, 1)
    c = np.clip((t - T_CLOSE - (1 - k / (n - 1)) * (CLOSE_LEN - EACH)) / EACH, 0, 1)
    return (1 - (1 - sm(a)) ** 1.5) * (1 - sm(c)), sm(np.clip(a / .7, 0, 1)) * sm(np.clip((1 - c) / .7, 0, 1))

def draw_wing(t, rest):
    """Xếp các lớp lông như quạt tay: mỗi lông đi theo chồng, tới chỗ của mình thì dừng lại; không phóng to / thu nhỏ."""
    full, flum = np.zeros((H, W, 4), np.float32), np.zeros((H, W), np.float32)
    out, lum = full[WB], flum[WB]; DX, DY, PRW = G['dx'][WB], G['dy'][WB], G['pr'][WB]
    rr = np.linspace(0, 680, 35)
    for k, l in enumerate(G['layers']):
        late = .10 * (rr / 680) ** 1.5                      # đầu lông trễ hơn gốc nên cong theo đà
        op, _ = unfold(t - late, l['order'], len(G['layers']))
        _, show = unfold(t, l['order'], len(G['layers']))
        if show < .002: continue                            # còn gập thì ẩn hẳn
        rot = (22 if l['len'] > 400 else 34) * (1 - op) + rest * .55 * (1 - np.cos(t * 2.1 - k * .35 - rr * .003))
        if rot.max() < .02:
            lay, lu = l['img'][WB], l['lum'][WB]
        else:
            # Lông dài quét ngang sẽ vượt mép ảnh: nghiêng nhẹ theo phối cảnh cho vừa khung
            ang = np.deg2rad(l['tip'] + rot)
            lim = np.where(np.cos(ang) > .05, 412 / np.maximum(np.cos(ang), .05) / l['len'], 9)
            sc = -np.logaddexp(-1 * 14, -lim * 14) / 14
            sc = np.where(rot < .5, 1, 1 + (sc - 1) * np.clip((rot - .5) / 12, 0, 1))
            tb = np.stack([np.deg2rad(rot), 1 / sc], 1).astype(np.float32)
            pr = PRW / 680 * 34
            i0 = np.clip(pr.astype(np.int32), 0, 33); f = np.clip(pr - i0, 0, 1)
            r_ = tb[i0, 0] * (1 - f) + tb[i0 + 1, 0] * f; s_ = tb[i0, 1] * (1 - f) + tb[i0 + 1, 1] * f
            co, si = np.cos(r_) * s_, np.sin(r_) * s_
            mx = ((PX + DX * co + DY * si) * K - .5).astype(np.float32)
            my = ((PY - DX * si + DY * co) * K - .5).astype(np.float32)
            lay = cv2.remap(l['img'], mx, my, cv2.INTER_LINEAR, borderValue=0)
            lu = cv2.remap(l['lum'], mx, my, cv2.INTER_LINEAR, borderValue=0)
        if show < 1:                                        # lông lộ dần thật mềm từ cuống ra đầu
            v = np.clip((show * (l['len'] + 300) - PRW) / 300, 0, 1); v = v * v * (3 - 2 * v)
            lay = lay * v[..., None]; lu = lu * v
        a = lay[..., 3:] / 255
        # Bóng mỏng của lớp trên đổ xuống lớp dưới, để thấy rõ từng lớp khi đang chuyển động
        if rot.max() > 1: out[..., :3] *= 1 - .45 * min(1, rot.max() / 12) * cv2.GaussianBlur(a, (0, 0), 3)[..., None]
        out *= 1 - a; out += lay; lum *= 1 - a[..., 0]; lum += lu
    return full, flum

def plume(seed):
    """Vẽ một lông vũ nhỏ màu ngà, sống lông vàng nhạt (RGBA nhân sẵn alpha, 96×96)."""
    rng = np.random.default_rng(seed + 40); S = 4; n = 96 * S
    im = np.zeros((n, n, 4), np.uint8); bend = rng.uniform(.06, .11) * (1 if seed % 2 else -1)
    s = np.linspace(0, 1, 420); px = n * (.5 + bend * (np.sin(s * np.pi * .9) - .5)); py = n * (.96 - .92 * s)
    for i in range(50, 420):
        q = (s[i] - .12) / .88
        for side in (-1, 1):
            down = q < .2                                     # gốc lông: sợi tơ thưa, xù
            if down and rng.random() < .45: continue
            ln = n * .125 * (np.sin(np.pi * min(1, q * .93 + .07) ** .8) ** .7) * rng.uniform(.6 if down else .86, 1.2 if down else 1.05)
            sh = rng.uniform(.9, 1) * (1 if side > 0 else .9); up = .2 if down else 1.15
            pts = [(px[i] + side * ln * k, py[i] - ln * up * k ** 1.5) for k in (0, .35, .7, 1)]
            for k, al in ((0, 255), (1, 235), (2, 150)):      # đầu sợi mờ dần cho mềm
                col = [int(v * sh) for v in (255, 249, 236)] + [al]
                cv2.line(im, tuple(int(v) for v in pts[k]), tuple(int(v) for v in pts[k + 1]), col, 2, cv2.LINE_AA)
    cv2.polylines(im, [np.stack([px, py], 1).astype(np.int32)], False, (226, 186, 116, 255), 4, cv2.LINE_AA)
    f = cv2.resize(im, (96, 96), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    f[..., :3] *= f[..., 3:]
    return f

def falling(c, al, t):
    """Lông vũ nhỏ rơi: văng ra lúc cánh bung rồi đung đưa xuống; lứa cuối rơi khi cánh rút, nối sang đầu vòng sau."""
    for k, (x0, y0, t0, life, size, vx, vy, amp, per, rot, sp) in enumerate(G['fall']):
        q = (t - t0) % DUR
        if q >= life: continue
        kick = 1 - np.exp(-q / .35)
        ph = 2 * np.pi * q / per + rot
        x = x0 + vx * kick + amp * (np.sin(ph) - np.sin(rot)) - 14 * q
        y = y0 + vy * kick + 150 * q + 14 * np.cos(2 * ph)
        ang = rot + .9 * np.cos(ph) + .5 * q; flip = .62 + .38 * abs(np.cos(ph * .5 + k))
        a = min(1, q / .15) * np.clip((life - q) / .6, 0, 1) * np.clip(min(x - 10, 1014 - x, y - 5, 1530 - y) / 40, 0, 1)
        if a <= 0: continue
        z = size / 96 * K; co, si = np.cos(ang), np.sin(ang)
        M = np.array([[co * flip, -si, 0], [si * flip, co, 0]]) * z
        R = int(size * K * .75) + 2; X, Y = int(x * K), int(y * K)
        M[:, 2] = [R + x * K - X - M[0, 0] * 48 - M[0, 1] * 48, R + y * K - Y - M[1, 0] * 48 - M[1, 1] * 48]
        sp = cv2.warpAffine(G['sprites'][sp], M, (2 * R, 2 * R), flags=cv2.INTER_AREA) * a
        y0_, y1_, x0_, x1_ = max(0, Y - R), min(H, Y + R), max(0, X - R), min(W, X + R)
        if y0_ >= y1_ or x0_ >= x1_: continue
        sp = sp[y0_ - Y + R:y1_ - Y + R, x0_ - X + R:x1_ - X + R]; sa = sp[..., 3:]
        c[y0_:y1_, x0_:x1_] = c[y0_:y1_, x0_:x1_] * (1 - sa) + sp[..., :3]
        al[y0_:y1_, x0_:x1_] = al[y0_:y1_, x0_:x1_] * (1 - sa) + sa
    return c, al

def game_frames():
    win = lambda s, e: range(round(s * 10) * GAME_STEP, round(e * 10) * GAME_STEP, 2)
    n = int(DUR * FPS)
    ids = sorted(set(range(0, n, GAME_STEP)) | set(win(T_OPEN + .3, T_OPEN + OPEN_LEN - .2)) | set(win(T_CLOSE + .3, T_CLOSE + CLOSE_LEN - .3)))
    return ids, [(y - x) * 1000 / FPS for x, y in zip(ids, ids[1:] + [n])]

def pulse(t, m, s):
    d = (t - m + DUR / 2) % DUR - DUR / 2
    return float(np.exp(-(d / s) ** 2))

def spot(L, px, py, rad, a, col=GOLD, flare=0):
    """Đốm sáng, có thể kèm tia chữ thập; chỉ tính trong ô nhỏ."""
    if a < .01: return
    R = rad * max(2.6, flare * 2.4)
    x0, x1 = max(0, int((px - R) * K)), min(W, int((px + R) * K) + 1)
    y0, y1 = max(0, int((py - R) * K)), min(H, int((py + R) * K) + 1)
    if x0 >= x1 or y0 >= y1: return
    dx, dy = G['x'][y0:y1, x0:x1] - px, G['y'][y0:y1, x0:x1] - py
    v = np.exp(-(dx * dx + dy * dy) / rad ** 2)
    if flare:
        t, l = rad * .1 + 1, rad * flare
        v = v * .55 + np.exp(-(dx / l) ** 2 - (dy / t) ** 2) + np.exp(-(dy / l) ** 2 - (dx / t) ** 2)
    L[y0:y1, x0:x1] += (v * a)[..., None] * col

GAME_IDS, GAME_MS = game_frames()

def frame(i):
    if not G: cv2.setNumThreads(1); setup()
    t = i / FPS; tau = 2 * np.pi; ph = tau * t / DUR
    x, y, lum, r, th = (G[k] for k in ('x', 'y', 'lum', 'r', 'th'))
    L = np.zeros((H, W, 3), np.float32)
    # 1. Ánh sáng leo cầu thang
    u = (t - .15) / 1.35
    if -.3 < u < 1.3:
        yc = 1250 - u * (1250 - 775)
        d = y - yc
        L += (G['stair'] * (lum * .9 + .12) * np.exp(-(d / np.where(d > 0, 95, 26)) ** 2) * 1.25)[..., None] * WARM
    # 2. Hai sao chổi chạy quanh vành sân, gặp nhau ở gốc cánh
    v = (t - 1.45) / 1.35
    if 0 < v < 1.25:
        e = min(v, 1); e = e * e * (3 - 2 * e); fade = min(1, v * 10) * np.clip((1.25 - v) / .25, 0, 1)
        end = np.arctan2(WY + 10 - CY, WX + 35 - CX)
        start = np.deg2rad(169)
        for sgn, span in ((1, (end - start) % tau), (-1, (start - end) % tau)):
            head = start + sgn * span * e
            back = (sgn * (head - th)) % tau
            tail = np.where(back < min(span * e + .02, 1.5), np.exp(-back / .42), 0) * np.exp(-((r - 262) / 17) ** 2)
            L += (tail * (.5 + lum) * 1.7 * fade)[..., None] * GOLD
            spot(L, CX + 262 * np.cos(head), CY + 262 * np.sin(head), 34, 1.4 * fade, WARM, 2.8)
    # 3. Quầng + tia quay sau lưng cầu thủ, đèn sân
    hit = 3.5
    burst = .42 * (np.exp(-((t - hit) / .3) ** 2) if t < hit else np.exp(-((t - hit) / 1.0) ** 2))  # lên êm, xuống chậm, không chớp
    breath = .5 - .5 * np.cos(2 * ph)
    rays = (np.cos(th * 12 + ph * 2) * .5 + .5) ** 3 * .6 + (np.cos(th * 18 - ph * 3) * .5 + .5) ** 4 * .4
    inner = np.clip((246 - r) / 30, 0, 1)
    L += (inner * (np.exp(-(r / 170) ** 2) * (.12 * breath + .8 * burst) + rays * np.clip(r / 90, 0, 1) * (.24 + .75 * burst)))[..., None] * GOLD
    # Tia sáng vượt khỏi vòng sân, phủ tới viền thẻ; sóng xung kích lan từ tâm
    beam = (np.cos(th * 9 - ph * 2) * .5 + .5) ** 5 + .6 * (np.cos(th * 15 + ph * 3) * .5 + .5) ** 6
    L += (beam * np.clip((r - 225) / 60, 0, 1) * np.exp(-np.maximum(r - 250, 0) / 300) * (.07 + .85 * burst) * (.45 + .55 * lum))[..., None] * GOLD
    if 0 < t - hit < 1.1:
        q = t - hit; rw = 90 + 980 * q ** .8
        L += ((np.exp(-((r - rw) / 20) ** 2) + .35 * np.exp(-((r - rw + 60) / 55) ** 2)) * (1 - q / 1.1) ** 1.5 * .38)[..., None] * GOLD
    ring = np.exp(-((r - 262) / 34) ** 2)
    L += (ring * lum * (.15 * breath + 1.0 * burst))[..., None] * GOLD
    for n, (px, py) in enumerate(((290, 468), (725, 469), (292, 918), (738, 918))):
        spot(L, px, py, 62, .12 + .1 * np.sin(2 * ph + n * 1.6) + .55 * burst, WARM, 0)
    # 5. Nguyệt quế sáng dần từ dưới lên, rồi vệt sáng lướt chéo qua viền vàng
    side = np.clip((138 - x) / 12, 0, 1) + np.clip((x - 828) / 14, 0, 1)
    L += (side * lum * (y > 470) * np.exp(-((y - (1230 - (t - 4.2) * 760)) / 70) ** 2) * .8)[..., None] * GOLD
    sweep = x + y * .55 - (-250 + (t - 5.0) / 1.45 * 2300)
    L += (lum * (np.exp(-(sweep / 70) ** 2) * 1.15 + np.exp(-((sweep + 130) / 24) ** 2) * .35))[..., None] * WARM
    # 6. Đá quý lấp lánh
    for px, py, m in ((511, 149, 5.35), (510, 1408, 6.05), (591, 1103, 5.8), (812, 140, 4.3), (845, 300, 4.7), (600, 275, 4.0),
                      (820, 540, 5.0), (75, 1010, .55), (60, 870, 1.0), (75, 770, 1.35), (195, 1210, .25)):
        spot(L, px, py, 20, pulse(t, m, .17) * 1.1, WARM, 2.8)
    # Cánh: chưa có lúc đầu, bung ra như quạt từ gốc, rung nhẹ khi mở, cuối vòng khép và rút lại sau lưng cầu thủ
    ease = lambda q: (lambda c: c * c * (3 - 2 * c))(np.clip(q, 0, 1))
    f, Lw = G['plate'], L * 1
    if T_OPEN < t < T_GONE:
        after = max(0, t - T_OPEN - OPEN_LEN)
        # Lúc đang xoè / xếp: trộn 3 thời điểm trong một khung hình để có nhoè chuyển động
        moving = t < T_OPEN + OPEN_LEN + .2 or t > T_CLOSE
        subs = np.linspace(-.5, .5, 3) / 80 if moving else (0,)
        rest = ease((t - T_OPEN - OPEN_LEN) / .9) * (1 - ease((t - T_CLOSE + .9) / .9))
        wg = wl = 0
        for dt in subs:
            a_, b_ = draw_wing(t + dt, rest)
            wg = wg + a_ / len(subs); wl = wl + b_[..., None] / len(subs)
        u = (t - T_OPEN) / OPEN_LEN; pr = G['pr']
        wg = wg * (ease((t - T_OPEN) / .3) * (1 - ease((t - T_GONE + .3) / .3)))   # chồng lông nằm khuất sau lưng
        wa = wg[..., 3:] / 255
        # Ánh sáng chạy theo đầu lông khi mở, êm
        lead = np.exp(-((pr - 90 - 520 * ease(u * 1.05)) / 120) ** 2) * np.sin(np.pi * np.clip(u, 0, 1)) * .4
        glow = lead[..., None]
        sh = cv2.GaussianBlur(wa, (0, 0), 7)[..., None]
        f = f * np.array([1, 1, 1, 0]) * (1 - .6 * sh) + f * np.array([0, 0, 0, 1])
        f = f * (1 - wa) + wg
        Lw = L * (1 - wa) + (L * .35 + wl * WARM * (glow + .9 * np.exp(-((pr - (t - 4.3) * 420) / 90) ** 2)[..., None])) * wa
    sil = f[..., 3:] / 255
    f = f.astype(np.float32)
    # 7. Bụi vàng bay lên
    for px, p0, n, s, q in G['dust']:
        j = (p0 + n * t / DUR) % 1
        spot(Lw, px + 24 * np.sin(j * tau + q), 1200 - j * 950, s, np.sin(j * np.pi) ** 2 * (.55 + .35 * np.sin(4 * ph + q)))
    # 8. Mảnh vàng bắn ra từ tâm ở cao trào
    for an, sp, s, dl in G['shard']:
        q = (t - hit - dl) / 1.5
        if 0 < q < 1:
            d = 120 + sp * (1 - (1 - q) ** 2.4)
            spot(Lw, CX + d * np.cos(an), CY + d * 1.15 * np.sin(an) + 90 * q * q, s * (1 - .5 * q), (1 - q) ** 1.2 * .9, WARM, 1.6)
    al = f[..., 3:] / 255
    c = f[..., :3] / 255
    c = c + Lw * (al - c).clip(0) * 1.15 + np.clip(Lw - .8, 0, 1) * al * .25
    c = np.minimum(c, al)
    aura = np.exp(-cv2.distanceTransform((sil[..., 0] < .15).astype(np.uint8), cv2.DIST_L2, 5) / K / 42) * G['edge']
    g = (aura * (.95 * np.clip(burst - .03, 0, 1) * (.45 + .55 * np.clip(beam, 0, 1))))[..., None] * (1 - al)
    c, al = falling(c + g * GOLD, al + g, t)
    # Xem thử: nền tối + lớp cầu thủ
    bg = np.array([14, 17, 26], np.float32) / 255
    o = G['over']; oa = o[..., 3:] / 255
    full = (c + bg * (1 - al)) * (1 - oa) + o[..., :3] / 255 * oa
    game = None
    if i in GAME_IDS:
        g = np.dstack([c, al]); gh = round(GAME_W * 1.5)
        g = cv2.resize(g, (GAME_W, gh), interpolation=cv2.INTER_AREA)
        ga = g[..., 3:]
        game = (np.dstack([g[..., :3] / np.maximum(ga, 1e-3), ga]).clip(0, 1) * 255 + .5).astype(np.uint8)
    return (full.clip(0, 1) * 255 + .5).astype(np.uint8), game

if __name__ == '__main__':
    N = int(DUR * FPS)
    only = sys.argv[1:2] == ['game']                     # "game": chỉ xuất khung động cho game, không xuất video
    pick = [int(float(s) * FPS) for s in sys.argv[2:]] if not only else []   # <ảnh> <giây...>: chỉ xuất vài cảnh để xem
    with Pool(16) as pool:
        res = pool.map(frame, pick or (GAME_IDS if only else range(N)), chunksize=1 if pick else 4)
    if only and len(sys.argv) > 2: np.save(sys.argv[2], np.stack([r[1] for r in res])); sys.exit()
    if pick:
        Image.fromarray(np.vstack([np.hstack([r[0] for r in res[k:k + 4]]) for k in range(0, len(res), 4)])).save(sys.argv[1]); sys.exit()
    import subprocess, shutil
    ff = shutil.which('ffmpeg')
    if not ff:
        import imageio_ffmpeg; ff = imageio_ffmpeg.get_ffmpeg_exe()
    p = subprocess.Popen([ff, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-stream_loop', '0', '-i', '-',
                          '-c:v', 'libx264', '-g', '1000', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT / 'TFC-Anniversary-dong.mp4')], stdin=subprocess.PIPE)
    import threading                                   # ghi video song song với nén WebP
    def feed():
        for _ in range(2):
            for r in res: p.stdin.write(r[0].tobytes())
        p.stdin.close()
    th = threading.Thread(target=feed); th.start()
    fr = [Image.fromarray(r[1], 'RGBA') for r in res if r[1] is not None]
    dst = OUT / 'TFC-Anniversary-khung-dong.webp'
    at = np.cumsum([0] + GAME_MS).round().astype(int); ms = [int(v) for v in np.diff(at)]
    fr[0].save(dst, save_all=True, append_images=fr[1:], duration=ms, loop=0, quality=50, alpha_quality=88, method=3)
    print(len(fr), 'khung', dst.stat().st_size // 1024, 'KB')
    th.join(); assert p.wait() == 0
