"""Làm sạch video ăn mừng sau kết quả nâng cấp (người dùng 2026-11-26: "tiếp nối đoạn kết ăn mừng, nhúng ket.mp4, vẫn ẩn cầu thủ 3D").

public/assets/update/ket.mp4 (26,8 s, 1872×1080): nối tiếp cuối kqlen — máy quay đứng yên, cầu thủ 3D đứng bên trái suốt video, pháo hoa,
đèn quét, kim tuyến; thẻ in giữa; nhãn 00+ góc trên trái; thanh kết quả in ở đáy suốt video.
  • Cầu thủ luôn ở nửa trái → lật 42 % bên PHẢI đè sang trái (cách người dùng đề xuất); nhãn 00+ nằm trong phần bị đè nên mất luôn.
  • Dải đáy y ≥ BAR_Y lấy từ khung cuối của kqlen-v5.webm (cùng góc máy, đã sạch) → nối liền với video kết quả.
  • Thẻ in: inpaint theo hình thẻ (cùng tư thế với cuối kqlen). Cuối video hoà về đầu để lặp liền.
Ra ket-v1.webm (VP9 30 hình/giây, thu về SCALE để file nhẹ). Chạy: python -I scripts/clean-ket-video.py
"""
import os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'ket.mp4')
PREV = os.path.join(ROOT, 'public', 'assets', 'update', 'kqlen-v12.webm')
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(ROOT, 'public', 'assets', 'update', 'ket-v2.webm')
MIRROR, BAR_Y, LOOP_XFADE, MARGIN, ASPECT = 0.42, 900, 12, 14, 1.55
SCALE = 2 / 3           # 1248×720: 27 s ở 1872×1080 nặng 82 MB; nền vốn mờ (bokeh), thẻ thật đè giữa nên thu nhỏ khó thấy
POSE = (934.5, 732.0, 287.0)        # tâm x, đáy, rộng thẻ in (= cuối kqlen, đo lại bằng --measure)
CARD_PTS = np.array([[-0.02, 0.05], [0.5, -0.01], [1.02, 0.05], [1.02, 0.915], [0.5, 1.005], [-0.02, 0.915]])


def main():
    c = cv2.VideoCapture(SRC); n60 = int(c.get(cv2.CAP_PROP_FRAME_COUNT))
    H, W = 1080, 1872; w = int(W * MIRROR)
    p = cv2.VideoCapture(PREV); last = None
    while True:
        ok, f = p.read()
        if not ok: break
        last = f
    ab = np.zeros((H, W), np.float32); ab[BAR_Y:, :] = 1; ab = cv2.GaussianBlur(ab, (0, 0), 6)[..., None]
    bottom = last.astype(np.float32)
    X, B, Wd = POSE; Hc = ASPECT * Wd
    pts = np.stack([X - Wd / 2 + CARD_PTS[:, 0] * Wd, (B - Hc) + CARD_PTS[:, 1] * Hc], 1).astype(np.int32)
    cm = np.zeros((H, W), np.uint8); cv2.fillPoly(cm, [pts], 255)
    cm = cv2.dilate(cm, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * MARGIN + 1, 2 * MARGIN + 1)))
    # v2 (người dùng 2026-11-27 "chuyển cảnh giữa kqlen và ket chưa mượt"): ket-v1 còn xoá thẻ kiểu inpaint cũ (quầng cam, chữ X, vệt
    # sáng ngang) trong khi cuối kqlen-v10 đã sạch → vùng giữa nhảy lúc chuyển. Nay dùng ĐÚNG cách lấp của kqlen (card_geometry /
    # clean_card_static trong clean-kqlen-video.py), lật gương CẢ NỬA ảnh như cuối kqlen (cầu thủ luôn bên trái), dải đáy từ cuối kqlen-v12.
    import importlib.util
    spec = importlib.util.spec_from_file_location('kq', os.path.join(ROOT, 'scripts', 'clean-kqlen-video.py'))
    kq = importlib.util.module_from_spec(spec); spec.loader.exec_module(kq)
    SEAM = 60
    xs_ = np.arange(W, dtype=np.float32)
    u_ = np.clip((xs_ - W / 2) / SEAM, 0, 1); am = (1 - u_ * u_ * (3 - 2 * u_))[None, :, None]

    def mirror(f):
        g = f.astype(np.float32) * (1 - am) + cv2.flip(f, 1).astype(np.float32) * am
        return (g * (1 - ab) + bottom * ab).clip(0, 255).astype(np.uint8)
    samp_ = []
    for i in range(0, n60, max(1, n60 // 80)):
        c.set(cv2.CAP_PROP_POS_FRAMES, i); ok, f = c.read()
        if ok: samp_.append(mirror(f))
    c.set(cv2.CAP_PROP_POS_FRAMES, 0)
    M = np.median(np.stack(samp_), axis=0).astype(np.uint8)
    base = kq.card_geometry(M, POSE, H, W)
    geo = kq.make_geo(base['rim'], base['inner'], base['ytop'], base['ybot'], H, W)
    # Tia chiếu / chớp sáng chạy qua quanh thẻ (người dùng 2026-11-27 "các tia chiếu ở đoạn kết bị nền mờ che mất"): xoá thẻ + quầng
    # trên nền tĩnh M (trung vị theo thời gian) một lần, cộng lại phần chuyển động của từng khung ở mọi chỗ trừ thân thẻ (clean_with_background).
    Mc = kq.clean_card_static(M, geo)
    core = kq.card_core_soft(POSE, H, W)

    def clean(f):
        return kq.clean_with_background(mirror(f), M, Mc, core, geo)

    if '--first' in sys.argv:   # xem nhanh khung đầu (so với cuối kqlen)
        ok, f = c.read(); cv2.imwrite(r'D:\FCOvv-tmp\ket-first.png', clean(f)); return
    size = (round(W * SCALE), round(H * SCALE))
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), 30, size)
    head, buf, n = [], [], 0
    N = (n60 + 1) // 2
    for i in range(n60):
        ok, f = c.read()
        if not ok: break
        if i % 2: continue
        k = i // 2
        g = clean(f)
        if k < LOOP_XFADE: head.append(g.astype(np.float32))
        if k >= N - LOOP_XFADE:
            j = k - (N - LOOP_XFADE); a = (j + 1) / (LOOP_XFADE + 1); a = a * a * (3 - 2 * a)
            g = (g.astype(np.float32) * (1 - a) + head[j] * a).clip(0, 255).astype(np.uint8)
        if SCALE != 1: g = cv2.resize(g, size, interpolation=cv2.INTER_AREA)
        if '--preview' in sys.argv and k % 60 == 0: cv2.imwrite(rf'D:\FCOvv-tmp\ket-p{k}.png', g)
        out.write(g); n += 1
    out.release()
    print(f'{n} frames, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())