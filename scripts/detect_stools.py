from PIL import Image
import numpy as np
from scipy import ndimage
im=np.array(Image.open(r".artifacts/reference.png").convert("RGB")).astype(int)
r,g,b=im[:,:,0],im[:,:,1],im[:,:,2]
# dark seat leather
seat=(r>45)&(r<140)&(g>28)&(g<105)&(b>15)&(b<85)&(r>g+8)&(g>b)
sub=seat[850:1200,1000:2300]
lab,n=ndimage.label(sub)
objs=ndimage.find_objects(lab)
rows=[]
for i,sl in enumerate(objs):
    if sl is None: continue
    ys,xs=sl
    area=(lab[sl]==i+1).sum()
    w=xs.stop-xs.start; h=ys.stop-ys.start
    if area>3000 and w>80 and h<200:
        rows.append((area,(1000+xs.start,850+ys.start,1000+xs.stop-1,850+ys.stop-1),w,h))
rows.sort(reverse=True)
for area,bb,w,h in rows[:10]:
    print("area",area,"bbox",bb,"center",((bb[0]+bb[2])/2,(bb[1]+bb[3])/2),"size",(w,h))
