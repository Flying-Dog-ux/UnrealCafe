from PIL import Image, ImageFilter, ImageOps
import numpy as np
ref=Image.open('.artifacts/reference.png').convert('L').resize((1663,1000), Image.LANCZOS)
for cid in ['K','L','Q','R']:
    ours=Image.open(f'.artifacts/camlab2/{cid}-clean.png').convert('L')
    # suppress our pure black backdrop top band by clipping to room? keep
    def edges(im):
        arr=np.array(im.filter(ImageFilter.GaussianBlur(1.2)),dtype=float)
        gx=np.abs(np.gradient(arr,axis=1)); gy=np.abs(np.gradient(arr,axis=0))
        e=np.clip((gx+gy)*1.8,0,255).astype(np.uint8)
        return Image.fromarray(e)
    er=edges(ref); eo=edges(ours)
    out=np.ones((1000,1663,3),dtype=np.uint8)*248
    r=np.array(er)>28; o=np.array(eo)>28
    out[r]=[220,40,30]      # reference = red
    out[o]=[20,120,200]     # ours = blue (last wins where both)
    out[r&o]=[25,25,25]     # overlap = dark
    Image.fromarray(out).save(f'.artifacts/camlab2/{cid}-edges.png')
    print('saved',cid)
