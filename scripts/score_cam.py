import json, numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import distance_transform_edt
W,H=832,500
ref=Image.open('.artifacts/reference.png').convert('L').resize((W,H), Image.LANCZOS)
def edge(im):
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(0.8)),float)
    gx=np.abs(np.gradient(a,axis=1)); gy=np.abs(np.gradient(a,axis=0))
    g=np.hypot(gx,gy)
    return g
refg=edge(ref)
# reference UI mask: top 30, left 32, right 32, bottom 0
mask=np.ones((H,W),bool); mask[:30,:]=False; mask[:,:32]=False; mask[:,-32:]=False
# restrict to interior scene (avoid Blender UI overlays)
ref_thr=np.percentile(refg[mask], 55)
ref_edges=(refg>max(8,ref_thr)) & mask
dist=distance_transform_edt(~ref_edges)
cands=json.load(open('.artifacts/camsearch/candidates.json'))
scores=[]
for c in cands:
    im=Image.open(f".artifacts/camsearch/{c['id']}.png").convert('L')
    g=edge(im)
    thr=np.percentile(g[mask], 55)
    ours=(g>max(8,thr)) & mask
    # ignore our black backdrop top-right? still score
    d=dist[ours]
    score=float(np.mean(np.clip(d,0,60)))
    cover=float(np.mean(d<6))
    scores.append((score,cover,c['id'],c))
scores.sort(key=lambda x:x[0])
for score,cover,cid,c in scores[:12]:
    print(f"{cid:7s} score={score:6.2f} near={cover:.2f} pos={[round(x,2) for x in c['pos']]} target={[round(x,2) for x in c['target']]} fov={c['fov']:.1f}")
# save top 4 IDs
open('.artifacts/camsearch/top.txt','w').write('\n'.join(s[2] for s in scores[:6]))
