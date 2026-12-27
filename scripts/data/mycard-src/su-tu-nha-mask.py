"""Ảnh nguồn thẻ riêng 5672 sư tử nhà: selfie trong xe, tóc đen trên trần xe xám → u2net cho đầu (y < 436), viền vẽ tay cho hàm, cổ, vai áo ren (bỏ tựa đầu, ghế, đoạn dây an toàn phía trên vai);
nền xám lọt giữa lọn tóc bên trái bỏ theo độ sáng. Dùng: python su-tu-nha-mask.py <ảnh gốc 1346×1080> <ảnh ra .png>"""
import sys
import cv2
import numpy as np
from PIL import Image

img = np.asarray(Image.open(sys.argv[1]).convert('RGB')); h, w = img.shape[:2]
net = cv2.dnn.readNetFromONNX('D:/FCOvv-tmp/models/u2net_human_seg.onnx')
x = (cv2.resize(img, (320, 320)).astype(np.float32) / 255 - np.array([.485, .456, .406])) / np.array([.229, .224, .225])
net.setInput(x.transpose(2, 0, 1)[None].astype(np.float32)); o = net.forward()[0, 0]; o = (o - o.min()) / (o.max() - o.min() + 1e-6)
b = (cv2.resize(o, (w, h), interpolation=cv2.INTER_CUBIC) > .5).astype(np.uint8)
Y = 436
body = [(376, Y), (383, 460), (389, 490), (397, 510), (402, 530), (401, 560), (396, 590), (389, 620), (380, 645), (370, 655), (356, 672), (336, 688), (316, 703), (290, 706), (240, 703), (215, 701), (190, 706), (150, 723),
        (100, 746), (50, 771), (0, 806), (0, h), (1160, h), (1145, 1055), (1118, 1010), (1096, 975), (1074, 945), (1060, 915), (1043, 885), (1018, 850), (993, 816), (973, 796), (948, 766), (923, 738), (894, 716),
        (865, 703), (835, 696), (780, 698), (722, 704), (690, 696), (660, 682), (635, 670), (623, 657), (622, 646), (640, 628), (659, 600), (679, 565), (699, 530), (719, 490), (733, 450), (737, Y)]
b[Y:] = 0; cv2.fillPoly(b, [np.array(body, np.int32)], 1)
b = np.pad(b, 30, mode='edge')
b = cv2.erode((cv2.GaussianBlur(b.astype(np.float32), (0, 0), 3) > .5).astype(np.uint8), np.ones((3, 3), np.uint8))
a = cv2.GaussianBlur(b.astype(np.float32), (0, 0), 1.5)[30:-30, 30:-30]
v = cv2.GaussianBlur(img.max(2), (0, 0), .7).astype(np.float32); print('trần xe', v[60:340, 150:230].mean(), 'tóc', v[100:200, 380:450].mean())
key = np.clip((64 - v) / 22, 0, 1); gate = np.clip((322 - np.arange(w)) / 14, 0, 1)[None, :] * (np.arange(h) < 352)[:, None]   # chỉ vùng búi tóc x < 322
a = a * (1 - gate * (1 - key))
Image.fromarray(np.dstack([img, (a * 255).astype(np.uint8)]), 'RGBA').save(sys.argv[2])
