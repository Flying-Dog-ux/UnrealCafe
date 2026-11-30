from PIL import Image
import numpy as np
from scipy import ndimage
im=np.array(Image.open(r".artifacts/reference.png").convert("RGB")).astype(int)
r,g,b=im[:,:,0],im[:,:,1],im[:,:,2]
wood=(r>45)&(r<175)&(g>25)&(g<135)&(b<95)&(r>g+8)&(g>b+4)
white=(r>188)&(g>182)&(b>172)&(abs(r-g)<25)&(abs(g-b)<32)
black=(r<60)&(g<60)&(b<65)
teal=(g>55)&(g<150)&(b>50)&(b<150)&(g>r+10)&(b>r+2)
def comps(mask, x0,y0,x1,y1,label,minpix=100,top=12):
    sub=mask[y0:y1,x0:x1]
    lab,n=ndimage.label(sub)
    objs=ndimage.find_objects(lab)
    rows=[]
    for i,sl in enumerate(objs):
        if sl is None: continue
        area=(lab[sl]==i+1).sum()
        if area<minpix: continue
        ysl,xsl=sl
        rows.append((area,(x0+xsl.start,y0+ysl.start,x0+xsl.stop-1,y0+ysl.stop-1)))
    rows.sort(reverse=True)
    print("==",label,"n",len(rows))
    for area,bb in rows[:top]: print("  area",area,"bbox",bb,"size",(bb[2]-bb[0]+1,bb[3]-bb[1]+1))
comps(wood, 430,150,1000,800,"painting_wood",300,8)
comps(wood, 0,50,600,1000,"window_wood",300,8)
comps(wood, 780,250,2200,500,"upper_shelf",300,10)
comps(wood, 780,470,2200,700,"lower_shelf",300,10)
comps(white, 700,700,2250,1000,"marble",200,10)
comps(black, 1500,550,2200,1000,"black_machine",300,10)
comps(teal, 1400,680,1800,850,"teal_cups",30,20)
comps(white, 1400,680,1800,850,"white_cups",30,20)
