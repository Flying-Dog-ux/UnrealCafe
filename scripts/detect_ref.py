from PIL import Image
import numpy as np
im=np.array(Image.open(r".artifacts/reference.png").convert("RGB")).astype(int)
r,g,b=im[:,:,0],im[:,:,1],im[:,:,2]
# dark wood: brownish, r>g>b, low saturation-ish
wood=(r>45)&(r<175)&(g>25)&(g<135)&(b<95)&(r>g+8)&(g>b+4)
# white marble / ceramic: bright and neutral
white=(r>195)&(g>190)&(b>180)&(abs(r-g)<22)&(abs(g-b)<28)
# near-black
black=(r<55)&(g<55)&(b<60)
def bbox(mask, x0,y0,x1,y1, label, minpix=20):
    sub=mask[y0:y1,x0:x1]
    ys,xs=np.where(sub)
    if len(xs)<minpix: print(label,"none"); return
    print(label, "count",len(xs), "bbox", (x0+xs.min(), y0+ys.min(), x0+xs.max(), y0+ys.max()))
# painting region
bbox(wood, 430,180,930,760, "painting_wood_region")
# window right side region
bbox(wood, 60,60,560,1000, "window_wood_region")
# shelf upper/lower regions (exclude pendants via y bands? report)
for label,(y0,y1) in {"upper_shelf":(250,480),"lower_shelf":(470,675)}.items():
    bbox(wood, 780,y0,2100,y1, label)
# bar top marble
bbox(white, 700,700,2250,1000, "bar_marble")
# espresso machine black
bbox(black, 1580,600,2100,950, "machine_black")
# painting interior sky-ish
# cups on bar: detect teal
teal=(g>60)&(g<150)&(b>55)&(b<150)&(g>r+15)&(b>r+5)
bbox(teal, 1450,700,1750,850, "bar_teal_cups")
# white cups zone
bbox(white, 1450,700,1750,850, "bar_white_cups")
# lower shelf bbox split by connected components
from scipy import ndimage
