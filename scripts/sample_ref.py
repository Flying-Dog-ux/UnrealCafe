from PIL import Image
import numpy as np
im=np.array(Image.open(r".artifacts/reference.png").convert("RGB"))
pts={"left_seat":(1274,1057),"mid_seat":(1631,1041),"right_seat":(1989,1010),"cup0":(1522,764),"cup1":(1578,760),"cup2":(1634,756),"cup3":(1691,750),"painting_center":(659,438),"shelf_left_lower":(853,530),"bar_left_front":(850,840),"espresso_face":(1780,700)}
for name,(x,y) in pts.items():
    patch=im[max(0,y-4):y+5, max(0,x-4):x+5].reshape(-1,3)
    print(name, "at", (x,y), "mean", tuple(np.mean(patch,axis=0).astype(int)), "center", tuple(im[y,x]))
# crop stool region
Image.fromarray(im[850:1200, 1000:2300]).save(r".artifacts/ref-stoolzone.png")
