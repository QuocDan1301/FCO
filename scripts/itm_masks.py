"""Tách NÉT phần riêng của thẻ ICON TM (270×294) khỏi nền khung: chữ vị trí, lục giác lương, ô cấp, ô nhãn mùa, cờ · FC · huy hiệu.
Dùng chung cho scripts/make-itm-card-anim.py (134 thẻ, xoá chữ Čech trong khung động) và scripts/add-itm-cards.py (4834 Messi, 4835 C. Ronaldo).
"""
import numpy as np, cv2

W, H = 270, 294
POS_BOX, FLAG_BOX, HEX_BOX = (56, 80, 105, 106), (94, 238, 180, 263), (58, 99, 102, 143)
LEVEL_BOX, LABEL_BOX = (53, 169, 107, 206), (78, 209, 130, 240)  # ô nhãn bắt đầu dưới ô cấp, không lẹm
LABEL_OWN = (56, 209, 130, 240)  # ô nhãn khi lấy nét thẻ — vài thẻ (Batistuta) ô nhãn lệch trái tới x≈60
FLAG_OWN = (94, 236, 180, 261)  # hàng cờ khi lấy nét thẻ (FLAG_BOX: chỗ xoá chữ Čech trong khung động, giữ nguyên)


def glyphs(rgb, box, thr=28, ks=41):
    x0, y0, x1, y1 = box; m = np.zeros((H, W), np.uint8)
    d = np.abs(rgb.astype(np.float32) - cv2.medianBlur(rgb, ks).astype(np.float32)).max(2)
    m[y0:y1, x0:x1] = d[y0:y1, x0:x1] > thr
    return cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))


def own_mask(rgb):
    m = glyphs(rgb, POS_BOX).astype(np.float32)
    # Cờ · FC · huy hiệu và ô nhãn mùa: lấy trọn hình chữ nhật bao từng hình (cờ trắng như Hàn Quốc lẫn vào nền nên không tách theo nét
    # được) — chỉ khi hình cỡ một biểu tượng (≤ 34×24); mảng lớn hơn là nền khung cũ dính vào (viền vàng đáy, dải sáng) → hàng cờ lấy nét thô,
    # ô nhãn bỏ (huy hiệu mùa HTML .itm-badge vẽ đè đúng chỗ). FLAG_OWN dừng trên viền vàng đáy thẻ cũ.
    for box, thr, raw in ((FLAG_OWN, 28, True), (LABEL_OWN, 20, False)):
        for t in ((thr,) if raw else (thr, 14, 10)):   # ô nhãn trắng (vd. Batistuta) chìm vào nền: hạ ngưỡng tới khi bắt được
            g = glyphs(rgb, box, t); hit = False
            # Bỏ đường kẻ dài của khung cũ (viền dọc trong, dải ngang) để không dính vào biểu tượng thành một mảng quá cỡ.
            lines = cv2.morphologyEx(g, cv2.MORPH_OPEN, np.ones((27, 1), np.uint8)) | cv2.morphologyEx(g, cv2.MORPH_OPEN, np.ones((1, 41), np.uint8))
            g = g & (1 - cv2.dilate(lines, np.ones((3, 3), np.uint8)))
            n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(g, np.ones((3, 3), np.uint8)))
            boxes = []
            for j, (x, y, w, h, area) in enumerate(st[1:], 1):
                if area <= 20: continue
                if w <= 34 and h <= 30: boxes.append((x, y, x + w, y + h))
                elif raw: m[(lab == j) & (g > 0)] = 1
            if not raw and boxes:   # ô nhãn vỡ thành nhiều mảnh (viền vàng, lõi tối): gộp thành một ô nếu vẫn cỡ biểu tượng
                u = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
                if u[2] - u[0] <= 34 and u[3] - u[1] <= 30: boxes = [u]
            for x0, y0, x1, y1 in boxes:
                m[y0:y1, x0:x1] = 1; hit = hit or (x1 - x0 >= 16 and y1 - y0 >= 12)
            if hit: break
    hx = glyphs(rgb, HEX_BOX, 20); n, lab, st, _ = cv2.connectedComponentsWithStats(hx)
    hexm = np.zeros((H, W), np.uint8)
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); x, y, w, h = st[big, :4]
        hexm[y:y + h, x:x + w] = 1 if w * h > 500 else 0
        cs, _ = cv2.findContours((lab == big).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        hexm[:] = 0; cv2.drawContours(hexm, cs, -1, 1, -1)
    if hexm.sum() < 400: cv2.circle(hexm, (80, 121), 16, 1, -1)
    m = np.maximum(m, hexm)
    x0, y0, x1, y1 = LEVEL_BOX; lv = np.zeros((H, W), np.uint8); lv[y0:y1, x0:x1] = rgb[y0:y1, x0:x1].mean(2) < 150
    m = np.maximum(m, cv2.morphologyEx(lv, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)))
    m = cv2.dilate(m, np.ones((3, 3), np.uint8))
    return cv2.GaussianBlur(m, (0, 0), .8)


def compose(f0, card_rgb, own, pa):
    """Ghép (ảnh thẻ, lớp riêng) trên khung mới f0 (RGBA, 0–255): phần riêng `own` lấy từ ảnh thẻ cũ nhưng NỀN khung cũ quanh nét được
    đổi sang nền khung mới (trừ trung vị 41 px của thẻ cũ, cộng trung vị của f0) để ô bao quanh cờ / logo không lộ mảng sáng; người `pa`
    giữ nguyên điểm ảnh. Trả hai mảng RGBA float."""
    src = card_rgb.clip(0, 255).astype(np.uint8)
    elem = card_rgb - cv2.medianBlur(src, 41).astype(np.float32) + cv2.medianBlur(f0[..., :3].clip(0, 255).astype(np.uint8), 41).astype(np.float32)
    x0, y0, x1, y1 = LEVEL_BOX; elem[y0:y1, x0:x1] = card_rgb[y0:y1, x0:x1]   # ô cấp là khối tối lớn: trung vị = chính nó, giữ nguyên
    P = elem * own[..., None]; M = own.copy()
    P = P * (1 - pa[..., None]) + card_rgb * pa[..., None]; M = M * (1 - pa) + pa
    over = np.dstack([P / np.maximum(M, 1e-6)[..., None], M * 255])
    fa = f0[..., 3] / 255; Af = M + fa * (1 - M); Pf = P + f0[..., :3] * (fa * (1 - M))[..., None]
    return np.dstack([Pf / np.maximum(Af, 1e-6)[..., None], Af * 255]).clip(0, 255), over.clip(0, 255)
