import numpy as np
from scipy.optimize import least_squares

W=[]; UV=[]; WT=[]
def add(w,u,v,weight=1.0):
    W.append(w); UV.append((u,v)); WT.append(weight)
# painting frame corners / center - strong width & height evidence
add((-0.93,1.92,-2.777), 512, 438, 1.0)
add((-0.31,1.92,-2.777), 806, 438, 1.0)
add((-0.62,2.31,-2.777), 659, 271, 1.0)
add((-0.62,1.53,-2.777), 659, 605, 1.0)
# bar cups (teal bodies detected)
add((1.505,1.118,-2.06), 1578, 760, 1.0)
add((1.835,1.118,-2.06), 1691.5, 749.5, 1.0)
add((1.34,1.118,-2.06), 1521.3, 764.3, 0.7)
add((1.67,1.118,-2.06), 1634.8, 754.8, 0.7)
# stool seat top centers
add((0.5,0.745,-1.46), 1285, 995, 1.0)
add((1.4,0.745,-1.46), 1655, 955, 1.0)
add((2.3,0.745,-1.46), 1980, 925, 1.0)
# shelf lower board front-left / right ends (world z=-2.5, y top=1.638)
add((-0.2,1.638,-2.5), 853, 500, 0.5)
add((2.7,1.638,-2.5), 1835, 530, 0.5)
# bar top front corners
add((-0.28,1.07,-1.785), 855, 850, 0.6)
add((2.88,1.07,-1.785), 2110, 815, 0.6)

W=np.array(W,float); UV=np.array(UV,float); WT=np.array(WT,float)
UP=np.array([0.,1.,0.])
def project(params):
    cx,cy=params[7],params[8]
    C=np.array(params[0:3]); T=np.array(params[3:6]); f=params[6]
    fwd=T-C; fwd/=np.linalg.norm(fwd)
    right=np.cross(fwd,UP); right/=np.linalg.norm(right)
    up=np.cross(right,fwd)
    rel=W-C
    z=rel@fwd; x=rel@right; y=rel@up
    u=cx+f*x/z; v=cy-f*y/z
    return np.stack([u,v],axis=1)
def residuals(params):
    return ((project(params)-UV)*WT[:,None]).ravel()
x0=np.array([0.8,2.3,2.6, 0.5,1.3,-2.0, 2100.0, 1294.0, 806.0])
# fix principal point first
def residuals_fixed(params):
    return ((project(np.r_[params,1294.0,806.0])-UV)*WT[:,None]).ravel()
res=least_squares(residuals_fixed,x0[:7],method='lm',max_nfev=50000)
p=np.r_[res.x,1294.0,806.0]
print("FIXED PRINCIPAL cost",res.cost)
print("camera three",p[0:3],"target",p[3:6],"f",p[6],"vfov",2*np.degrees(np.arctan(778/p[6])))
print("blender cam", (p[0],-p[2],p[1]), "target", (p[3],-p[5],p[4]))
for i,(pr,uv) in enumerate(zip(project(p),UV)):
    print(i, "pred", np.round(pr,1), "actual", uv, "err", np.round(pr-uv,1))
# free principal point
res2=least_squares(residuals,x0,method='lm',max_nfev=50000)
print("\nFREE PRINCIPAL cost",res2.cost)
print("params",res2.x)
for i,(pr,uv) in enumerate(zip(project(res2.x),UV)):
    print(i, "pred", np.round(pr,1), "actual", uv, "err", np.round(pr-uv,1))
