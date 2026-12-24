"""Build an information-free DB frame without changing source card artwork."""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parent.parent
frame=Image.open(root/'scripts/data/db-frame.png').convert('RGBA')
pixels=np.array(frame)
mask=np.zeros(pixels.shape[:2],np.uint8)
# Only the baked wage badge and branding are removed; clouds, lightning,
# the dragon and all seven balls remain part of the original frame.
mask[604:718,202:302]=255
mask[1038:1138,468:804]=255
mask=cv2.dilate(mask,np.ones((5,5),np.uint8))
pixels[:,:,:3]=cv2.inpaint(pixels[:,:,:3].copy(),mask,7,cv2.INPAINT_TELEA)
Image.fromarray(pixels).save(root/'public/assets/info-frames/db-clean-v2.webp',lossless=True)
