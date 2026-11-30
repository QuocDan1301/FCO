"""Xoá nền tối khung thông tin in sẵn bên phải video chờ đập mức BẠC (người dùng 2026-11-27: "xóa màn đen này").

chodapthe-bac-v1.webm giữ nền tối của khung thông tin in trong video gốc (x ≥ PANEL_EDGE, suốt chiều cao); khung thông tin của game che chỗ
đó, nhưng lúc bấm đập khung trượt đi (hoặc video đập tải chậm) thì mảng tối lộ ra. Thay bằng tường sân khấu ở khung đầu dapthe-bac-v1.webm
(cùng góc máy: ORB + RANSAC ra tỉ lệ 1,0001, lệch < 0,3 px; không có khung thông tin), hoà mép PANEL_FEATHER px.
Gốc chodapthe-bac.mp4 không còn nên sửa trên bản v1 (đã làm sạch, đã hoà vòng lặp; scripts/clean-upgrade-video-bac.py). Ra chodapthe-bac-v2.webm.
Chạy: python -I scripts/fix-chodapthe-bac-panel.py
"""
import os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPD = os.path.join(ROOT, 'public', 'assets', 'update')
# Bản v1 đã chuyển ra ngoài public (không đăng web): D:\\FCOvv-tmp\\video-src\\chodapthe-bac-v1.webm.
SRC = r'D:\FCOvv-tmp\video-src\chodapthe-bac-v1.webm'
PLATE, OUT = (os.path.join(UPD, n) for n in ('dapthe-bac-v1.webm', 'chodapthe-bac-v2.webm'))
PANEL_EDGE, PANEL_FEATHER = 1102, 96   # hoà rộng x 1006–1102 (cả video lẫn ảnh tường đều đúng hình ở dải này) → không lộ mép khi đèn sáng không đều
# Đèn sân khấu bừng sáng theo nhịp (dải sát mép 31 → 56): tường ghép là ảnh tĩnh nên phải sáng theo (người dùng 2026-11-27 "vẫn còn bị chênh
# màu khi màn sáng lên"). Mỗi khung, mỗi hàng: hệ số = trung vị dải REF (ngay trái mép, trong video chờ) / cùng dải trên ảnh tường, làm mượt
# theo chiều dọc GAIN_SIGMA, nhân vào cả phần tường ghép → mép luôn liền.
REF = (1052, 1098)
GAIN_SIGMA, GAIN_MIN, GAIN_MAX = 30, 0.6, 3.0


def main():
    pc = cv2.VideoCapture(PLATE); ok, plate = pc.read(); pc.release()
    c = cv2.VideoCapture(SRC); fps = c.get(cv2.CAP_PROP_FPS) or 30
    W, H = int(c.get(cv2.CAP_PROP_FRAME_WIDTH)), int(c.get(cv2.CAP_PROP_FRAME_HEIGHT))
    a = np.clip((np.arange(W, dtype=np.float32) - (PANEL_EDGE - PANEL_FEATHER)) / PANEL_FEATHER, 0, 1)
    a = (a * a * (3 - 2 * a))[None, :, None]
    x0 = PANEL_EDGE - PANEL_FEATHER
    pl = plate.astype(np.float32)[:, x0:]
    ref_p = np.median(plate[:, REF[0]:REF[1]].astype(np.float32), axis=1)          # H × 3
    out = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'VP90'), fps, (W, H)); n = 0
    while True:
        ok, f = c.read()
        if not ok: break
        g = f.copy()
        ref_f = np.median(f[:, REF[0]:REF[1]].astype(np.float32), axis=1)
        gain = (cv2.GaussianBlur(ref_f.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=GAIN_SIGMA) + 4) / \
               (cv2.GaussianBlur(ref_p.reshape(-1, 1, 3), (1, 0), sigmaX=0.1, sigmaY=GAIN_SIGMA) + 4)
        gain = np.clip(gain, GAIN_MIN, GAIN_MAX)                                         # H × 1 × 3
        g[:, x0:] = np.clip(f[:, x0:].astype(np.float32) * (1 - a[:, x0:]) + pl * gain * a[:, x0:], 0, 255).astype(np.uint8)
        if '--preview' in sys.argv and n in (0, 200, 344):
            cv2.imwrite(rf'D:\FCOvv-tmp\wait-v2-{n}.png', g)
        out.write(g); n += 1
    out.release()
    print(f'{n} frames, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())