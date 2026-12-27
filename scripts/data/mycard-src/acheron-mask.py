"""Tách nền tranh Acheron (thẻ riêng 5681): viền vẽ tay theo toạ độ ảnh gốc 433×592 (đầu, tóc bay, thanh kiếm, thân tới y 430). Dùng: python acheron-mask.py <ảnh gốc> <ra.png>"""
import sys
import numpy as np, cv2
from PIL import Image
P = [(254,40),(249,54),(256,55),(264,51),(272,51),(277,57),(275,64),(281,73),(285,84),(287,97),(285,108),(279,118),(279,121),(282,125),(278,130),(276,135),(272,141),(268,145),(270,153),(262,147),(256,143),(253,141),
     (256,150),(261,160),(268,170),(275,176),(285,180),(292,188),(295,198),(299,208),(298,217),(294,226),(287,230),(282,231),(281,250),(283,270),(288,288),
     (295,279),(299,264),(311,244),(313,258),(320,267),(326,258),(335,250),(341,241),(356,228),(370,208),(380,190),(389,169),(398,157),(403,144),(410,135),(416,122),(415,142),(418,160),(412,169),(404,168),(402,182),(392,193),(370,223),(350,253),(335,279),(340,289),(346,296),(346,305),(331,301),(327,295),(312,309),(292,330),
     (292,345),(289,354),(290,362),(288,378),(284,395),(279,407),(284,414),(285,424),(280,430),(8,430),(12,400),(18,367),(0,385),(0,274),(20,283),(40,286),(60,278),(80,269),(100,258),(120,243),(140,225),(158,203),(178,178),(190,155),(200,133),(197,122),(194,118),(196,113),(190,101),(195,92),(199,78),(205,64),(207,71),(214,62),(224,57),(236,53),(244,53)]
HOLES = [[(172,271),(165,279),(156,300),(146,318),(134,336),(110,345),(80,357),(55,369),(42,390),(28,425),(12,430),(30,400),(45,370),(60,345),(85,318),(110,297),(140,282)],
         [(208,232),(214,242),(213,251),(202,256),(196,262),(191,272),(195,256),(202,244)],   # nền lọt giữa tóc và lưng
         [(173,328),(174,345),(170,366),(163,382),(155,397),(158,378),(162,358),(168,340)]]   # nền lọt giữa hai lọn tóc dưới
S, X0, Y0, X1, Y1 = 4, 0, 20, 433, 430
im = Image.open(sys.argv[1]).convert('RGB').crop((X0, Y0, X1, Y1)); im = im.resize((im.width * S, im.height * S), Image.Resampling.LANCZOS)
m = np.zeros((im.height, im.width), np.uint8)
q = lambda pts: np.round((np.float32(pts) - [X0, Y0]) * S * 16).astype(np.int32)
cv2.fillPoly(m, [q(P)], 255, cv2.LINE_AA, 4)
for h in HOLES: cv2.fillPoly(m, [q(h)], 0, cv2.LINE_AA, 4)
# GrabCut chỉ chỉnh trong dải ±3 px quanh viền vẽ tay
k = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)); b = (m > 127).astype(np.uint8)
gc = np.where(b > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8); gc[cv2.erode(b, k(9), borderValue=1) > 0] = cv2.GC_FGD; gc[cv2.dilate(b, k(8)) == 0] = cv2.GC_BGD
bgr = np.ascontiguousarray(np.asarray(im)[..., ::-1]); cv2.grabCut(bgr, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 2, cv2.GC_INIT_WITH_MASK)
g = np.isin(gc, (1, 3)).astype(np.uint8); g = cv2.morphologyEx(cv2.morphologyEx(g, cv2.MORPH_CLOSE, k(5)), cv2.MORPH_OPEN, k(3)) * 255
m = cv2.GaussianBlur(cv2.erode(g, k(2)), (0, 0), 2.2)
Image.fromarray(np.dstack([np.asarray(im), m]), 'RGBA').save(sys.argv[2])
