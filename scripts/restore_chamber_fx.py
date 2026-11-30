"""Hiệu ứng "buồng bảo vệ" cho video khôi phục cấp thẻ (người dùng 2026-11-30) — dùng chung cho mọi mức.

Cùng công thức với chamber() trong scripts/clean-khoiphuc-video-bac.py (bạc / vàng / bạch kim):
  0–2,0 s   khung chắn ngũ giác xanh ngọc mờ, hai cạnh tựa mép bục, viền sáng ở mặt bục;
  2,0–3,8 s sóng quét xanh trắng đi lên từ mặt bục qua vùng thẻ;
  từ 4,0 s  mặt bục sáng xanh trắng + khung chắn dịu, nhịp 2,4 s.
Mọi hình bám tư thế thẻ (X, B, Wd) và mép trên bục pt của từng khung → phóng theo máy quay, không rung.
"""
import cv2
import numpy as np

TEAL = np.float32([200, 205, 60])        # BGR — xanh ngọc của sân khấu
CYW = np.float32([255, 250, 205])        # trắng ngả xanh


def ramp(t, a, b):
    x = np.clip((t - a) / (b - a), 0, 1); return float(x * x * (3 - 2 * x))


def soft(mask01, feather):
    d = cv2.distanceTransform((mask01 > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    u = np.clip(d / max(feather, 1e-3), 0, 1); return (u * u * (3 - 2 * u)).astype(np.float32)


def poly(pts, H, W, grow=0.0):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.round(np.float32(pts) * 4).astype(np.int32)], 1, lineType=cv2.LINE_8, shift=2)
    if grow > 0: m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(grow) + 1, 2 * int(grow) + 1)))
    return m


def hood(X, B, Wd, pt):
    """Ngũ giác buồng: hai cạnh đứng ±0,66·rộng thẻ, nóc nhọn cao 1,86·rộng trên đáy thẻ, đáy tựa mép bục."""
    xL, xR = X - 0.66 * Wd, X + 0.66 * Wd; yT = B - 1.86 * Wd; yS = yT + 0.24 * Wd
    return [[xL, pt + 2], [xL, yS], [X, yT], [xR, yS], [xR, pt + 2]], xL, xR, yT


def draw(img, t, X, B, Wd, s_, pt):
    """Cộng hiệu ứng (kiểu screen, không cháy sáng) lên img (float32 H×W×3) ở thời điểm t giây."""
    H, W = img.shape[:2]
    yy = np.arange(H, dtype=np.float32)[:, None]; xs = np.arange(W, dtype=np.float32)
    pts, xL, xR, yT = hood(X, B, Wd, pt)
    inside = soft(poly(pts, H, W), 2 * s_)
    edge = np.zeros((H, W), np.uint8)
    cv2.polylines(edge, [np.round(np.float32(pts) * 4).astype(np.int32)], False, 255, 1, lineType=cv2.LINE_8, shift=2)
    d = cv2.distanceTransform((edge == 0).astype(np.uint8), cv2.DIST_L2, 5)
    border = (0.85 * np.exp(-(d / (1.5 * s_)) ** 2) + 0.35 * np.exp(-d / (9 * s_))) * (yy <= pt + 1)
    hx = np.clip(np.minimum(xs - xL, xR - xs)[None, :] / (12 * s_), 0, 1)
    base_line = np.exp(-((yy - pt) / (2.5 * s_)) ** 2) * hx
    wA = ramp(t, 0.0, 0.25) * (1 - ramp(t, 2.0, 2.3))
    wB = ramp(t, 1.9, 2.1) * (1 - ramp(t, 3.75, 3.95))
    wC = ramp(t, 3.9, 4.25)
    pulse = 0.88 + 0.12 * np.sin(2 * np.pi * (t - 4.0) / 2.4)
    add = TEAL[None, None, :] * (inside * (0.07 * wA + 0.04 * wB + 0.05 * wC * pulse)
                                 + border * (0.70 * wA + 0.45 * wB + 0.55 * wC * pulse)
                                 + base_line * (0.60 * wA + 0.50 * wB + 0.30 * wC))[..., None]
    if wB > 0:
        pr = ramp(t, 2.0, 3.8); ys = pt - pr * (pt - yT)
        band = np.exp(-((yy - ys) / (12 * s_)) ** 2)
        trail = np.where(yy > ys, np.exp(-(yy - ys) / (80 * s_)), 0) * (yy <= pt)
        add += (CYW[None, None, :] * (band * 0.75)[..., None] + TEAL[None, None, :] * (trail * 0.30)[..., None]) * (inside * wB)[..., None]
    if wC > 0:
        hp_ = np.clip(np.minimum(xs - (X - 0.82 * Wd), (X + 0.82 * Wd) - xs)[None, :] / (20 * s_), 0, 1)
        top = np.exp(-((yy - (pt + 6 * s_)) / (10 * s_)) ** 2) * hp_
        haze = np.exp(-np.clip(pt - yy, 0, None) / (45 * s_)) * (yy <= pt) * inside
        add += (CYW[None, None, :] * (top * 0.45)[..., None] + TEAL[None, None, :] * (haze * 0.22)[..., None]) * wC
    return img + add * (1 - img / 255)


def lamp_strip(X, Wd, y0, ycard, H, W, s_):
    """Mặt nạ mềm cột đèn treo giữa sân khấu: cột ±0,07·rộng thẻ từ mép dưới biển quảng cáo y0 xuống, chao đèn ±0,22·rộng thẻ
    ở đoạn 0,24·rộng thẻ ngay trên mép trên thẻ ycard (thẻ game che phần dưới)."""
    m = np.zeros((H, W), np.uint8)
    m[max(0, int(y0)):max(0, int(ycard)), int(X - 0.07 * Wd):int(X + 0.07 * Wd) + 1] = 1
    m[max(0, int(ycard - 0.24 * Wd)):max(0, int(ycard + 0.05 * Wd)), int(X - 0.22 * Wd):int(X + 0.22 * Wd) + 1] = 1
    return soft(cv2.dilate(m, np.ones((9, 9), np.uint8)), 6 * s_)