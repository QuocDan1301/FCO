"""Ảnh nguồn thẻ riêng 5671 Văn Trọng (LW): ảnh chụp sân bóng, người nhỏ trong khung → cắt vùng nửa người trên, tách bằng u2net trên vùng cắt, phóng ×3.
Dùng: python van-trong-lw-mask.py <ảnh gốc 773×1505> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

U2NET, S, BOX = 'D:/FCOvv-tmp/models/u2net_human_seg.onnx', 3, (180, 420, 620, 980)
im = Image.open(sys.argv[1]).convert('RGB').crop(BOX); img = np.asarray(im); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX(U2NET)


def seg(x0, y0, x1, y1):
    c = img[y0:y1, x0:x1]
    x = (cv2.resize(c, (320, 320)).astype(np.float32) / 255 - np.array([.485, .456, .406])) / np.array([.229, .224, .225])
    net.setInput(x.transpose(2, 0, 1)[None].astype(np.float32)); o = net.forward()[0, 0]
    out = np.zeros((h * S, w * S), np.float32)
    out[y0 * S:y1 * S, x0 * S:x1 * S] = cv2.resize((o - o.min()) / (o.max() - o.min() + 1e-6), ((x1 - x0) * S, (y1 - y0) * S), interpolation=cv2.INTER_CUBIC)
    return out


b = (np.maximum(seg(0, 0, w, h), seg(0, 0, w, 420)) > .5).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(b, connectivity=8)
b = (parts == 1 + np.argmax(stats[1:, 4])).astype(np.float32)
b = cv2.erode((cv2.GaussianBlur(b, (0, 0), 2.5) > .5).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32)   # co 2 px bỏ viền trời sáng quanh tóc
a = cv2.GaussianBlur(b, (0, 0), 1.6)
big = np.asarray(im.resize((w * S, h * S), Image.Resampling.LANCZOS))
Image.fromarray(np.dstack([big, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[2])
