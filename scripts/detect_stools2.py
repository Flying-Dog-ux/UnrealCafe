from PIL import Image
import numpy as np
im=np.array(Image.open(r".artifacts/reference.png").convert("RGB")).astype(int)
# expected original centers
seats=[(1285,1000),(1655,955),(1980,925)]
for cx,cy in seats:
    print("== seat",cx,cy)
    for dy in (-30,-15,0,15,30):
        row=[]
        for dx in (-60,-30,0,30,60):
            p=im[cy+dy,cx+dx]
            row.append(tuple(int(x) for x in p))
        print(dy,row)
# detect dark brown blobs in stools region
r,g,b=im[:,:,0],im[:,:,1],im[:,:,2]
mask=(r<130)&(g<90)&(b<65)&(r>40)&(g>25)&(r>g+10)&(g>b+2)
from scipy import ndimage
sub=mask[850:1120, 1050:2150]
lab,n=ndimage.label(sub)
objs=ndimage.find_objects(lab)
rows=[]
for i,sl in enumerate(objs):
    if sl is None: continue
    area=(lab[sl]==i+1).sum()
    ys,xs=sl
    w=xs.stop-xs.start; h=ys.stop-ys.start
    if area>2000 and w>100:
        rows.append((area,(1050+xs.start,850+ys.start,1050+xs.stop-1,850+ys.stop-1),w,h))
rows.sort(reverse=True)
for area,bb,w,h in rows[:15]:
    print("area",area,"bbox",bb,"size",(w,h),"center",((bb[0]+bb[2])/2,(bb[1]+bb[3])/2))
