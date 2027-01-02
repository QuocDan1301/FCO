"""Tách người khỏi nền cho bốn thẻ riêng 5793 G. Piqué, 5794 Ronaldo, 5795 Santiago Bernabéu, 5796 Thy Bae (2027-01-02): u2net_human_seg → GrabCut, rồi sửa tay
bằng đa giác (ADD = chắc chắn là người, DEL = nền còn sót, BODY = thay hẳn viền thân từ một hàng trở xuống). Chỉ xoá nền, không sửa mặt / quần áo.
Piqué: bỏ huy hiệu sáng + chữ ký (cắt trên dòng chữ). Ronaldo: bỏ tia sét + khói. Bernabéu: áo trắng trên nền trời trắng nên viền vẽ tay. Thy Bae: cắt trên dòng chữ TikTok.
Dùng: python bon-the-mask.py <pique|ronaldo|bernabeu|thy-bae> <ảnh gốc> <u2net_human_seg.onnx> <ra.png>"""
import sys
import cv2
import numpy as np
from PIL import Image

JOBS = {
    'pique': dict(bottom=745, body=(440, [(345, 425), (326, 455), (318, 480), (314, 510), (315, 525), (313, 550), (303, 580), (293, 608), (290, 615), (285, 632), (274, 643), (266, 662), (247, 690), (233, 720), (222, 748),
                                          (686, 748), (688, 715), (690, 690), (697, 665), (707, 635), (716, 605), (723, 575), (729, 545), (731, 515), (727, 490), (718, 465), (707, 442), (692, 425)])),
    'ronaldo': dict(bottom=885, dele=[[(722, 574), (712, 600), (709, 625), (702, 640), (699, 680), (696, 700), (689, 735), (685, 760), (676, 810), (700, 810), (757, 752), (745, 744), (735, 739), (745, 725), (757, 710), (770, 700),
                                       (779, 685), (778, 662), (768, 655), (764, 640), (762, 628), (755, 615), (748, 600), (738, 590), (728, 579)]]),
    'bernabeu': dict(k=4, outline=[(355, 150), (348, 155), (340, 161), (337, 172), (325, 178), (311, 184), (285, 200), (260, 217), (246, 224), (240, 233), (232, 250), (225, 275), (221, 300), (218, 330), (216, 360), (214, 395), (212, 418),
                                   (499, 418), (503, 395), (508, 370), (512, 345), (516, 315), (518, 290), (518, 262), (515, 242), (505, 230), (490, 218), (465, 203), (440, 191), (433, 185), (427, 178), (426, 165), (430, 148), (435, 135),
                                   (439, 122), (446, 124), (452, 115), (458, 100), (460, 90), (458, 86), (452, 88), (450, 78), (453, 62), (459, 62), (462, 50), (458, 40), (451, 28), (446, 18), (440, 10), (428, 5), (415, 2), (390, 0),
                                   (372, 3), (350, 12), (338, 22), (329, 35), (329, 45), (334, 54), (340, 60), (341, 80), (336, 80), (333, 88), (337, 104), (342, 119), (346, 121), (350, 138)]),
    'thy-bae': dict(bottom=945, dele=[[(60, 300), (196, 316), (172, 340), (158, 365), (146, 388), (128, 412), (117, 440), (60, 440)],
                                      [(424, 275), (452, 318), (471, 350), (488, 385), (501, 415), (513, 440), (520, 470), (520, 520), (519, 560), (522, 600), (526, 640), (532, 680), (537, 720), (541, 757), (556, 768), (575, 780),
                                       (592, 786), (615, 788), (628, 795), (640, 835), (650, 870), (665, 905), (676, 945), (718, 945), (718, 275)]]),
}
J = JOBS[sys.argv[1]]; K = J.get('k', 1)
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
src = Image.open(sys.argv[2]).convert('RGB'); src = src.resize((src.width * K, src.height * K), Image.LANCZOS); img = np.asarray(src).copy(); h, w = img.shape[:2]
fill = lambda m, pts, v: cv2.fillPoly(m, [np.int32(np.float32(pts) * K)], v)
if 'outline' in J:
    base = fill(np.zeros((h, w), np.uint8), J['outline'], 1); m = base.copy()
    gc = np.where(base == 1, 3, 2).astype(np.uint8); gc[cv2.erode(base, ker(21), borderValue=1) == 1] = 1; gc[cv2.dilate(base, ker(17)) == 0] = 0
    Y = 178 * K; g = gc[:Y].copy()   # đầu: GrabCut trong dải hẹp quanh viền; áo trắng giữ đúng viền vẽ tay
    cv2.grabCut(img[:Y, :, ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); m[:Y] = np.isin(g, (1, 3))
    f = lambda x: cv2.GaussianBlur(x.astype(np.float32), (0, 0), 4); m = (f(m) * .5 + f(base) * .5 > .5).astype(np.uint8)
else:
    net = cv2.dnn.readNetFromONNX(sys.argv[3]); x = cv2.resize(img, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    net.setInput(((x - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])).transpose(2, 0, 1)[None])
    p = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]; p = cv2.resize((p - p.min()) / (p.max() - p.min()), (w, h), interpolation=cv2.INTER_CUBIC)
    gc = np.full((h, w), 2, np.uint8); gc[p > .5] = 3; s = max(h, w)
    gc[cv2.erode((p > .85).astype(np.uint8), ker(int(s * .025) | 1), borderValue=1) == 1] = 1; gc[cv2.dilate((p > .25).astype(np.uint8), ker(int(s * .032) | 1)) == 0] = 0
    cv2.grabCut(img[:, :, ::-1].copy(), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK); m = np.isin(gc, (1, 3)).astype(np.uint8)
    for q in J.get('dele', ()): fill(m, q, 0)
    if 'body' in J: y, q = J['body']; b = fill(np.zeros_like(m), q, 1); m[y:] = b[y:]
    m[J['bottom']:] = 0; m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ker(5))
n, parts, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=4); m = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(m, ker(3 * (2 if K > 1 else 1) - (K > 1)), borderValue=1).astype(np.float32), (0, 0), 1.3 if K == 1 else 2.2)
Image.fromarray(np.dstack([img, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').crop((0, 0, w, J.get('bottom', h // K) * K)).save(sys.argv[4])
