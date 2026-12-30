from pathlib import Path
import csv
import sys
import cv2
import numpy as np
from PIL import Image

# Rebuild the supplied character layer before baked card labels were added.
# Usage: python scripts/build-naruto-info-patches.py <original-art-directory>
root = Path(__file__).resolve().parent.parent
source = Path(sys.argv[1])
output = root / 'public/assets/info-frames'
# 2026-12-30: vùng chữ vị trí nới 120–168 → 111–173 (CAM / CDM in sẵn rộng 116–168 cộng mép mờ, hẹp hơn thì sót nét cũ); bản -v3.
boxes = [(111,210,173,248),(110,243,176,309),(109,397,186,449),(0,480,555,684)]
count = 0
for row in csv.DictReader((root/'scripts/data/naruto.csv').open(encoding='utf-8'), delimiter='|'):
    art_path = source / f"art-{row['id']}.png"
    if not art_path.exists():
        continue  # Original Yamal reference uses the existing frame fallback.
    sand = row['club'] == 'Real Madrid'
    matrix = np.array([[1.0506,-.0062,-8.4313],[.0062,1.0506,-39.9321]] if sand else [[1.1057,-.0003,-19.6143],[.0003,1.1057,-58.0802]])
    frame = Image.open(source/('frame-sand.png' if sand else 'frame.png')).convert('RGBA')
    card = Image.fromarray(cv2.warpAffine(np.array(frame), matrix, (555,684), flags=cv2.INTER_LANCZOS4, borderValue=(0,0,0,0)))
    art = Image.open(art_path).convert('RGBA')
    art = art.crop(art.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox())
    scale = min(390/art.width,305/art.height)
    art = art.resize((round(art.width*scale),round(art.height*scale)),Image.Resampling.LANCZOS)
    pixels = np.array(art).astype(float)
    pixels[...,3] *= np.clip(np.arange(art.height)[::-1]/60,0,1)[:,None]
    art = Image.fromarray(pixels.astype(np.uint8))
    layer = Image.new('RGBA',(555,684))
    layer.paste(art,(round(275-art.width/2),480-art.height))
    card = Image.alpha_composite(card,layer)
    shade = np.zeros((684,555),np.uint8)
    cv2.ellipse(shade,(140,240),(58,92),0,0,360,255,-1)
    shade = cv2.GaussianBlur(shade,(0,0),18).astype(float)/255*.72
    dark = Image.new('RGBA',(555,684),(14,10,8,255))
    dark.putalpha(Image.fromarray((shade*255).astype(np.uint8)))
    card = Image.alpha_composite(card,dark)
    patch = Image.new('RGBA',(555,684))
    for box in boxes:
        patch.paste(card.crop(box),box[:2])
    patch.save(output/f"naruto-{row['id']}-v3.webp",lossless=True)
    count += 1
print(f'Generated {count} original-art cleanup patches')
