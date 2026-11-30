"""Làm sạch video nền màn chờ đập thẻ (người dùng 2026-11-26).

public/assets/update/chodapthe.mp4 là bản quay màn nâng cấp: có in sẵn thẻ cầu thủ, khung thông tin bên phải,
tiêu đề và nhãn 00+. Camera đứng yên, chỉ ánh sáng nhấp nháy, nên:
  1. Lấy khung cuối (khung thông tin + tiêu đề đã tắt) làm nền sạch; inpaint nhãn 00+; chỗ thẻ in sẵn dựng lại bằng nội suy ngang
     giữa hai cột hai bên, căn theo mép tường sáng (giữ được đường mép, không nhoè).
  2. Mỗi khung: thay vùng thẻ / khung phải (x ≥ 1100) / tiêu đề bằng nền sạch nhân hệ số sáng đo ở vùng sát bên
     (giữ nhịp sáng của video), viền mờ để không lộ mép.
  3. Bỏ 0,6 s mở đầu từ màn đen (vòng lặp liền), lấy 30 hình/giây, làm nét nhẹ (bản quay hơi mềm), giữ 1872×1080, ghi WebM VP9.
Ra public/assets/update/chodapthe-v7.webm; game dùng chodapthe-v8.webm = bản này sau scripts/clean_corner_screens.py (xoá màn hình khán đài). Chạy: python -I scripts/clean-upgrade-video.py
"""
import os, sys, time
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'update', 'chodapthe.mp4')
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(ROOT, 'public', 'assets', 'update', 'chodapthe-v7.webm')
W, H, FPS, START = 1872, 1080, 30, 36
SHARPEN = 0.6  # unsharp mask, sigma 1.4

# Thẻ in sẵn (đa giác, toạ độ khung 1872×1080) và nhãn 00+.
# Nới rộng hơn viền thẻ để không sót viền xám (người dùng 2026-11-26: "phần vẽ lại còn 1 lớp mờ").
CARD = np.array([[468, 290], [630, 266], [794, 304], [794, 734], [630, 782], [466, 734]], np.int32)
BADGE = (98, 162, 205, 362)  # y0, y1, x0, x1
# Mũi tên bên phải thẻ (đỉnh, đầu cánh trên, đầu cánh dưới) trong khung 1872×1080; STEP = 0,5 s giữa hai mũi tên kề nhau (khung lấy mẫu 30 hình/giây).
CH = {2: ((912, 630), (1020, 466), (1023, 792)), 3: ((1046, 630), (1180, 447), (1182, 822)), 4: ((1198, 630), (1400, 395), (1410, 875))}
STEP = 15


def main():
    c = cv2.VideoCapture(SRC)
    n = int(c.get(cv2.CAP_PROP_FRAME_COUNT))
    c.set(cv2.CAP_PROP_POS_FRAMES, n - 1)
    ok, last = c.read()
    assert ok, 'không đọc được khung cuối'
    hole = np.zeros(last.shape[:2], np.uint8)
    y0, y1, x0, x1 = BADGE
    hole[y0:y1, x0:x1] = 255
    cv2.fillPoly(hole, [CARD], 255)
    hole = cv2.dilate(hole, np.ones((9, 9), np.uint8))
    plate = cv2.inpaint(last, hole, 9, cv2.INPAINT_TELEA).astype(np.float32)
    last = last.astype(np.float32)
    h, w = hole.shape
    # Chỗ thẻ: nội suy ngang giữa cột x0 và x1, dịch dọc theo mép tường (sáng nhất ở y 360–500) để mép liền.
    ys, xs = np.where(hole[200:900, 380:900] > 0)
    x0, x1 = xs.min() + 380 - 2, xs.max() + 380 + 2
    g = last.mean(2)
    e0 = float(np.mean([360 + g[360:500, c].argmax() for c in range(x0 - 6, x0 + 1)]))
    e1 = float(np.mean([360 + g[360:500, c].argmax() for c in range(x1, x1 + 7)]))
    rows = np.arange(h, dtype=np.float32)
    rebuilt = plate.copy()
    for x in range(x0 + 1, x1):
        t = (x - x0) / (x1 - x0)
        e = e0 + (e1 - e0) * t
        left = np.stack([np.interp(np.clip(rows - e + e0, 0, h - 1), rows, last[:, x0, ch]) for ch in range(3)], 1)
        right = np.stack([np.interp(np.clip(rows - e + e1, 0, h - 1), rows, last[:, x1, ch]) for ch in range(3)], 1)
        # Phía trên mép tường cột trái đi qua đèn pha khán đài (x 380–470) → chỉ lấy cột phải để không kéo vệt xám ngang.
        tw = np.where(rows < e - 14, 1.0, np.where(rows < e - 4, t + (1 - t) * (e - 4 - rows) / 10, t))[:, None]
        rebuilt[:, x] = (1 - tw) * left + tw * right
    zone = np.zeros((h, w), np.float32); zone[:, x0:x1] = 1
    mz = (cv2.GaussianBlur((hole > 0).astype(np.float32), (0, 0), 3) * zone)[..., None]
    plate = plate * (1 - mz) + rebuilt * mz
    # Nội suy ngang làm khán đài phía trên mép tường trơn mất vân ghế: phủ lại vân (high-pass) của dải ghế sạch ngay trên (y 195–270).
    e_top = int(min(e0, e1)) - 6
    seat = last[195:270, x0:x1]
    hp = seat - cv2.GaussianBlur(seat, (0, 0), 2.5)
    span = e_top - 240
    detail = np.zeros_like(plate)
    detail[240:e_top, x0:x1] = np.vstack([hp] * (span // hp.shape[0] + 2))[:span]
    above = np.ones((h, w), np.float32); above[e_top - 10:, :] = 0
    above = cv2.GaussianBlur(above, (0, 0), 4)
    plate = plate + detail * (mz[..., 0] * above)[..., None]
    if '--plate' in sys.argv:
        cv2.imwrite(sys.argv[sys.argv.index('--plate') + 1], np.clip(plate, 0, 255).astype(np.uint8))
        return

    def feather(m, k):
        return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), k)[..., None]

    m_card = feather(cv2.dilate(hole, np.ones((15, 15), np.uint8)), 6)
    # Mép trái khung thông tin ở x≈1106: hoà mép tâm 1100 / σ 8 để lọt ~20 % mép tối → vạch dọc 2–3 px (người dùng 2026-11-27).
    m_right = np.zeros((h, w), np.uint8); m_right[:, 1094:] = 255; m_right = feather(m_right, 4)
    m_title = np.zeros((h, w), np.uint8); m_title[50:175, 195:600] = 255; m_title = feather(m_title, 8)
    ring = np.zeros((h, w), bool); ring[230:775, 420:840] = True; ring[hole > 0] = False
    # Hệ số sáng của nền sau khung phải đo ở dải KHÔNG có mũi tên (giữa mũi tên 2 và 3), nếu không mũi tên đang sáng đỏ làm cả vùng ngả đỏ.
    strip = np.zeros((h, w), bool); strip[:, 1025:1043] = True
    seats = np.zeros((h, w), bool); seats[30:200, 0:190] = True; seats[30:200, 620:900] = True
    # Mũi tên 3 (nửa dưới khung phải) và 4 (nằm hẳn dưới khung phải) bị khung thông tin che trong bản quay nên không có ánh sáng đỏ
    # (người dùng 2026-11-26: "vạch thứ 4 ngoài cùng không sáng"). Ánh sáng chạy từ mũi tên ngoài vào trong, cách nhau STEP khung:
    # mũi tên k sáng sớm hơn mũi tên 2 chừng (k − 2) × STEP → lấy ánh sáng đỏ của mũi tên 2 (thấy rõ trong bản quay) ở khung muộn hơn,
    # biến đổi affine (đỉnh + hai đầu cánh) sang vị trí mũi tên k rồi phủ lên.
    gx0, gx1, gy0, gy1 = 860, 1080, 430, 840
    m2 = np.zeros((h, w), np.uint8)
    cv2.polylines(m2, [np.array([CH[2][1], CH[2][0], CH[2][2]], np.int32)], False, 255, 56)
    m2 = m2[gy0:gy1, gx0:gx1] > 0
    affine = {k: cv2.getAffineTransform(np.float32(CH[2]), np.float32(CH[k])) for k in (3, 4)}
    zones = {3: feather(np.where(np.arange(w)[None, :] >= 1100, 255, 0).astype(np.uint8).repeat(h, 0), 8), 4: np.ones((h, w, 1), np.float32)}

    # Quầng sáng cam quanh thẻ in (sáng lên theo nhịp) phải giữ ở chỗ vá: hệ số sáng theo TỪNG HÀNG, đo ở cột ngay ngoài vùng vá hai bên
    # rồi nội suy ngang qua vùng vá (người dùng 2026-11-26: "còn bóng đen" — nhân một hệ số chung làm chỗ vá tối hơn quầng xung quanh).
    gxl, gxr = x0 - 22, x1 + 22
    cols_l = slice(gxl - 48, gxl); cols_r = slice(gxr, gxr + 48)   # dải rộng + trung vị: mũi tên (sáng đỏ / viền tối) cắt chéo chỉ vài cột mỗi hàng
    ramp = np.clip((np.arange(w, dtype=np.float32) - gxl) / (gxr - gxl), 0, 1)[None, :, None]

    def card_light(frame):
        # Tường gốc gần như đen nên nhân hệ số không lên nổi quầng cam: dùng phần CỘNG THÊM (khung − nền) theo từng hàng ở hai bên, nội suy ngang.
        def side(cs):
            d = np.median(frame[:, cs] - last[:, cs], axis=1)
            return cv2.GaussianBlur(d.reshape(h, 1, 3).astype(np.float32), (0, 0), sigmaX=0.1, sigmaY=10).reshape(h, 3)
        dl, dr = side(cols_l), side(cols_r)
        return dl[:, None, :] * (1 - ramp) + dr[:, None, :] * ramp

    # Quầng sáng của thẻ in sẵn (người dùng 2026-11-26: "xóa bóng khung thẻ"): thẻ in tự phát sáng cam lên khán đài và tường quanh nó,
    # vá mỗi lòng thẻ thì quầng còn lại viền đúng hình thẻ, giữa tối hơn. Cách xoá: ánh sáng cộng thêm d = khung − nền sạch; trong vùng
    # quanh thẻ (ZR px) thay phần tần số thấp của d bằng ánh sáng mượt nội suy từ NGOÀI vùng đó (tích chập chuẩn hoá), giữ chi tiết tần số
    # cao (vân ghế, rãnh mũi tên). Tách lớp khán đài / tường theo mép tường để ánh sáng hai bên mép không loang vào nhau; mũi tên 1–3 không
    # làm nguồn (quầng đỏ của chúng giữ nguyên); sàn + bảng LED (y ≥ FLOOR) để như cũ.
    ZR, FLOOR, BX0, BX1, BAND = 120, 784, 200, 1100, 40   # FLOOR: mép trên khung bảng LED (~785)
    pg = plate.mean(2)
    edge = np.array([360 + pg[360:520, x].argmax() for x in range(w)], np.float32)
    edge = np.convolve(np.pad(edge, 4, mode='edge'), np.ones(9) / 9, 'valid')
    yy = np.arange(h, dtype=np.float32)[:, None]
    # Ba lớp: khán đài / viền tường sáng (edge −16…+12, giữ nguyên, không hiệu chỉnh) / tường. Viền lẫn vào lớp nào cũng làm lọc thấp
    # sai cạnh viền → dải sáng / tối chạy dọc viền ở giữa.
    L_seat = (yy < edge[None, :] - 16).astype(np.float32)
    L_wall = ((yy > edge[None, :] + 12) & (yy < FLOOR)).astype(np.float32)
    rim_keep = 1 - cv2.GaussianBlur(1 - L_seat - L_wall - (yy >= FLOOR), (0, 0), 3)
    zone = cv2.dilate(hole, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * ZR + 1, 2 * ZR + 1)))
    keep = np.zeros((h, w), np.uint8)   # chi tiết không làm nguồn ánh sáng: mũi tên 1–3, đèn khán đài trái
    A1 = ((808, 625), (900, 475), (898, 775))
    for tip, a, b in (A1, CH[2], CH[3]):
        cv2.polylines(keep, [np.array([a, tip, b], np.int32)], False, 255, 40)
    keep[235:325, 375:475] = 255
    src_near = ((hole == 0) & (keep == 0)).astype(np.float32)
    floor_ramp = np.clip((FLOOR - 1 - yy) / 8, 0, 1)
    m_halo = (cv2.GaussianBlur(zone.astype(np.float32) / 255, (0, 0), 18) * floor_ramp * np.clip(rim_keep, 0, 1))[..., None]
    m_halo[:, :BX0] = 0; m_halo[:, BX1:] = 0
    m_floor = np.clip((yy - (FLOOR - 4)) / 6, 0, 1)[..., None]

    # Biên trái / phải của vùng quanh thẻ theo từng hàng; hàng không có vùng lấy hàng gần nhất.
    zr = zone > 0
    has = zr.any(1)
    xl = np.where(has, zr.argmax(1), 0).astype(np.int64)
    xr = np.where(has, w - 1 - zr[:, ::-1].argmax(1), 0).astype(np.int64)
    idx = np.where(has)[0]
    near = idx[np.abs(np.arange(h)[:, None] - idx[None, :]).argmin(1)]
    xl, xr = xl[near], xr[near]
    colL = np.clip(xl[:, None] - 6 - np.arange(BAND)[None, :], 0, w - 1)
    colR = np.clip(xr[:, None] + 6 + np.arange(BAND)[None, :], 0, w - 1)
    rws = np.arange(h)[:, None]
    tt = np.clip((np.arange(w)[None, :] - xl[:, None]) / np.maximum(xr - xl, 1)[:, None], 0, 1)[..., None].astype(np.float32)
    okL = {id(L): (src_near * L)[rws, colL] > 0 for L in (L_seat, L_wall)}
    okR = {id(L): (src_near * L)[rws, colR] > 0 for L in (L_seat, L_wall)}

    def side_values(img, cols, ok):
        v = img[rws, cols]                                   # h × BAND × 3
        v = np.where(ok[..., None], v, np.nan)
        with np.errstate(all='ignore'):
            import warnings; warnings.simplefilter('ignore')
            m = np.nanmedian(v, axis=1)                      # h × 3
        good = ~np.isnan(m[:, 0])
        if not good.any():
            return np.zeros((h, 3), np.float32)
        gi = np.where(good)[0]
        m = m[gi[np.abs(np.arange(h)[:, None] - gi[None, :]).argmin(1)]]
        # làm mượt dọc (σ 8 hàng) chỉ trên các hàng có số liệu thật để không kéo giá trị lấp vào
        wv = good.astype(np.float32).reshape(h, 1)
        num = cv2.GaussianBlur((np.nan_to_num(m) * wv).reshape(h, 1, 3).astype(np.float32), (1, 0), sigmaX=0.1, sigmaY=8).reshape(h, 3)
        den = cv2.GaussianBlur(wv.reshape(h, 1), (1, 0), sigmaX=0.1, sigmaY=8).reshape(h, 1)
        sm = num / np.maximum(den, 1e-4)
        return np.where(den > 0.05, sm, m).astype(np.float32)

    # Ánh sáng thay đổi theo khung (d) cũng phải phủ viền tường trong lòng thẻ (nếu không viền + rãnh tối dưới viền không sáng lên cùng
    # tường) → với d, lớp tường gồm cả viền.
    L_rimwall = ((yy >= edge[None, :] - 16) & (yy < FLOOR)).astype(np.float32)
    for L in (L_rimwall,):
        okL[id(L)] = (src_near * L)[rws, colL] > 0
        okR[id(L)] = (src_near * L)[rws, colR] > 0

    def field(img, layers=(L_seat, L_wall)):
        # Ánh sáng "không có thẻ": nội suy ngang tuyến tính từng hàng giữa dải ngay ngoài biên trái và phải, riêng từng lớp.
        out = np.zeros((h, w, 3), np.float32)
        for L in layers:
            vl, vr = side_values(img, colL, okL[id(L)]), side_values(img, colR, okR[id(L)])
            out += (vl[:, None, :] * (1 - tt) + vr[:, None, :] * tt) * L[..., None]
        return out

    def nc(d, wt, sigma, s):
        # Lọc thấp chuẩn hoá (bỏ qua chỗ wt = 0) trên cửa sổ BX0..BX1, thu nhỏ s lần; trả về ảnh cỡ cửa sổ.
        sub, ww = d[:, BX0:BX1], wt[:, BX0:BX1]
        sz = ((BX1 - BX0) // s, h // s)
        a = cv2.resize(sub * ww[..., None], sz, interpolation=cv2.INTER_AREA)
        b = cv2.resize(ww, sz, interpolation=cv2.INTER_AREA)
        a = cv2.GaussianBlur(a, (0, 0), sigma / s); b = cv2.GaussianBlur(b, (0, 0), sigma / s)
        return cv2.resize(a / np.maximum(b, 1e-4)[..., None], (BX1 - BX0, h), interpolation=cv2.INTER_LINEAR)

    def lowpass(img, src):
        out = np.zeros((h, w, 3), np.float32)
        for L in (L_seat, L_wall):
            out[:, BX0:BX1] += nc(img, src * L, 12, 2) * L[:, BX0:BX1, None]
        return out

    # Bóng tối thẻ in đổ lên tường nằm ngay trong nền sạch (tường tối dần về phía thẻ, đáy ~2 sát mép) → hiệu chỉnh tĩnh C.
    C = (field(plate) - lowpass(plate, (keep == 0).astype(np.float32))) * m_halo
    plate_fixed = plate + C

    def light_fields(frame):
        d = frame - last
        return field(d, (L_seat, L_rimwall)), lowpass(d, src_near)
    # Chỗ khung thông tin cũ (x ≥ 1100): trước nhân một hệ số sáng chung → tường sáng cam thì bên phải tối hơn ~20 mức, lộ đường nối
    # (người dùng 2026-11-26 "xóa đường ranh giới chỗ này"). Tường bên phải là mặt cong vút lên: viền y≈427 ở x 1000 → ≈215 ở x 1800,
    # đáy tường y≈803 ở x 1000 → ≈877 ở x 1400. Đo hệ số sáng từng kênh theo HÀNG ở dải x 1050–1095 sát đường nối (bỏ rãnh mũi tên 3),
    # rồi mỗi điểm bên phải lấy hệ số của hàng tương ứng ở dải đo: khán đài theo khoảng cách tới viền, tường co giãn theo vị trí giữa viền
    # và đáy (sàn kéo dài tiếp). Nhân (không cộng) để chỗ tường tối / mép cong vẫn tối. Viền dò trong cửa sổ ±35 px quanh đường ước lượng
    # (dò tự do bắt nhầm màn hình khán đài → sọc dọc).
    # Tâm viền: khớp đa thức bậc 2 trên x 1000–1500 (viền sáng rõ, tâm = giữa đoạn > 60 % đỉnh) rồi ngoại suy — xa hơn viền mờ dần
    # (~25 ở x 1680) và sát màn hình khán đài, dò từng cột hay bắt nhầm.
    xs_r = np.arange(1000, 1500)
    cen = []
    for x in xs_r:
        gy = int(427 - 0.25 * (x - 1000)); win = pg[gy - 35:gy + 36, x]; r = np.where(win > 0.6 * win.max())[0]
        cen.append(gy - 35 + (r.min() + r.max()) / 2)
    P = np.polyfit(xs_r, cen, 2)
    rim_r = np.polyval(P, np.maximum(np.arange(w), 1000)).astype(np.float32)
    # Đáy tường: đo ở khung sáng 8,4 s (x ≤ 1080) + đọc trên nền sạch (x 1200–1400), ngoại suy độ dốc 0,2.
    BX_, BY_ = [1000, 1080, 1200, 1400], [805, 814, 836, 877]
    xa = np.arange(w, dtype=np.float32)
    bot_r = np.where(xa > 1400, 877 + 0.2 * (xa - 1400), np.interp(xa, BX_, BY_)).astype(np.float32)
    bot_r[:1000] = 803
    rb = np.arange(1050, 1096)
    rimB, botB = float(rim_r[1072]), float(bot_r[1072])
    v = yy - rim_r[None, :]
    yeq = np.where(v < 0, rimB + v, rimB + v / (bot_r - rim_r)[None, :] * (botB - rimB))
    RB = 4
    NB = (h - 1) // RB + 1
    ybin = np.clip(yeq // RB, 0, NB - 1).astype(np.int64)
    # Ba phần, mỗi phần một bảng hệ số riêng: viền tường (±12 px quanh tâm viền khớp đa thức — trước dùng viền dò từng cột ±18 px
    # trùm xuống tường, tường sát viền ăn hệ số viền → dải tối), khán đài (trên viền), tường + sàn (dưới viền).
    # Tỷ số chỉ lấy từ điểm đủ sáng (khán đài > 3, tường > 15: rãnh tối sát dưới viền cho tỷ số thất thường).
    rim_m = np.abs(v) <= 12
    part = np.where(rim_m, 1, np.where(v < 0, 0, 2))
    lum = last.mean(2)
    rows_b = np.broadcast_to(np.arange(h)[:, None] // RB, (h, rb.size))
    sel_b, den_b, near_bs = [], [], []
    for k, thr in ((0, 3), (1, 3), (2, 15)):
        ok = (keep[:, rb] == 0) & (part[:, rb] == k) & (lum[:, rb] > thr)
        bins = rows_b[ok]
        den = np.stack([np.bincount(bins, last[:, rb][ok][:, c], NB) for c in range(3)], 1)
        hb = np.where(np.bincount(bins, minlength=NB) > 8)[0]
        sel_b.append((ok, bins)); den_b.append(den)
        near_bs.append(hb[np.abs(np.arange(NB)[:, None] - hb[None, :]).argmin(1)])

    def right_light(frame):
        out = np.empty((h, w, 3), np.float32)
        fb = frame[:, rb]
        for k in range(3):
            ok, bins = sel_b[k]
            num = np.stack([np.bincount(bins, fb[ok][:, c], NB) for c in range(3)], 1)
            if k == 1:
                g = np.broadcast_to(num.sum(0) / np.maximum(den_b[k].sum(0), 1e-3), (NB, 3))
            else:
                g = (num / np.maximum(den_b[k], 1e-3))[near_bs[k]].astype(np.float32)
                g = cv2.GaussianBlur(g.reshape(NB, 1, 3), (1, 0), sigmaX=0.1, sigmaY=1.5).reshape(NB, 3)
            m = part == k
            out[m] = np.clip(g, 0, 4)[ybin[m]]
        return out
    def gain(frame, region):
        return np.clip(frame[region].mean(0) / (last[region].mean(0) + 1e-3), 0, 1.8)

    def glow_template(f):
        # Ánh sáng đỏ của mũi tên 2 = khung hiện tại trừ nền sạch nhân hệ số sáng (đo ở dải không có mũi tên); giữ cả quầng sáng.
        crop = f[gy0:gy1, gx0:gx1].astype(np.float32)
        base = last[gy0:gy1, gx0:gx1] * gain(f, strip)
        d = crop - base
        # Chỉ giữ mép sáng mảnh (tần số cao) và quầng sát nó: ánh kim cam của tường (khung 8,3–8,6 s) trải rộng và mượt nên không lọt vào.
        hp = d[..., 2] - cv2.GaussianBlur(d[..., 2], (0, 0), 8)
        core = np.clip((hp - 18) / 22.0, 0, 1) * m2
        s = np.clip(cv2.GaussianBlur(core, (0, 0), 6) * 2.5, 0, 1) * m2
        return np.clip(d - 12, 0, 255) * s[..., None]

    # Lượt 1: gom ánh sáng mũi tên 2 của mọi khung được lấy mẫu.
    c.set(cv2.CAP_PROP_POS_FRAMES, START)
    tpl = []
    for i in range(START, n):
        ok, f = c.read()
        if not ok:
            break
        if (i - START) % 2 == 0:
            tpl.append(glow_template(f).astype(np.uint8))
    total = len(tpl)

    def clean(f, idx):
        f = f.astype(np.float32)
        f = f * (1 - m_right) + plate * right_light(f) * m_right
        f = f * (1 - m_title) + plate * gain(f, seats) * m_title
        smooth, low = light_fields(f)
        f = f - (low - smooth) * m_halo + C
        f = f * (1 - m_card) + (plate_fixed + smooth * (1 - m_floor) + card_light(f) * m_floor) * m_card
        for k in (3, 4):
            cc = np.zeros((h, w, 3), np.float32); cc[gy0:gy1, gx0:gx1] = tpl[(idx + STEP * (k - 2)) % total]
            f = f + cv2.warpAffine(cc, affine[k], (w, h), flags=cv2.INTER_LINEAR) * zones[k]
        return f

    if '--preview' in sys.argv:
        for t in sys.argv[sys.argv.index('--preview') + 1].split(','):
            i = int(round(float(t) * 60)); c.set(cv2.CAP_PROP_POS_FRAMES, i); ok, f = c.read()
            cv2.imwrite(f'D:/FCOvv-tmp/prev-{t}.png', np.clip(clean(f, (i - START) // 2), 0, 255).astype(np.uint8))
        return

    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), FPS, (W, H))
    c.set(cv2.CAP_PROP_POS_FRAMES, START)
    t0, k = time.time(), 0
    for i in range(START, n):
        ok, f = c.read()
        if not ok:
            break
        if (i - START) % 2:
            continue
        f = clean(f, (i - START) // 2)
        f = f + SHARPEN * (f - cv2.GaussianBlur(f, (0, 0), 1.4))
        out.write(cv2.resize(np.clip(f, 0, 255).astype(np.uint8), (W, H), interpolation=cv2.INTER_AREA))
        k += 1
    out.release()
    print(f'{k} khung, {time.time() - t0:.0f} s, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())