import numpy as np
from scipy.optimize import least_squares

# world points in three.js coords (x, y, z)  y-up, camera on +z
P = {
 "cup1": (1.505, 1.118, -2.06),
 "cup3": (1.835, 1.118, -2.06),
 "painting": (-0.62, 1.92, -2.777),
 "stool0": (0.5, 0.745, -1.46),
 "stool1": (1.4, 0.745, -1.46),
 "stool2": (2.3, 0.745, -1.46),
 "bar_left": (-0.28, 1.07, -1.785),
 "bar_right": (2.88, 1.07, -1.785),
}
# measured reference pixels in the original 2588x1556 screenshot
UV = {
 "cup1": (1578.0, 760.0),
 "cup3": (1691.5, 749.5),
 "painting": (659.0, 438.0),
 "stool0": (1285.0, 995.0),
 "stool1": (1655.0, 955.0),
 "stool2": (1980.0, 925.0),
 "bar_left": (855.0, 850.0),
 "bar_right": (2110.0, 815.0),
}
names=list(P)
W=np.array([P[n] for n in names],float)
UVa=np.array([UV[n] for n in names],float)
W_MEAN=np.eye(4)
W_MEAN[:3,:3]=np.eye(3)
# homography-style plane camera with pitch/yaw/roll is more stable; first try full lookat model
UP=np.array([0.,1.,0.])
def project(params):
    cx,cy=1294.0,778.0
    C=np.array(params[0:3]); T=np.array(params[3:6]); f=params[6]
    fwd=T-C; fwd/=np.linalg.norm(fwd)
    right=np.cross(fwd,UP); right/=np.linalg.norm(right)
    up=np.cross(right,fwd)
    rel=W-C
    z=rel@fwd; x=rel@right; y=rel@up
    z=np.where(np.abs(z)<1e-6,1e-6,z)
    u=cx+f*x/z; v=cy-f*y/z
    return np.stack([u,v],axis=1)
def residuals(params):
    proj=project(params)
    # allow image translation too? keep cx,cy fixed for now
    return (proj-UVa).ravel()
x0=np.array([1.9,2.6,2.8, 0.8,1.4,-2.0, 1800.0])
res=least_squares(residuals,x0,method='lm',max_nfev=20000)
print("cost",res.cost,"fun norm",np.linalg.norm(res.fun))
print("params",res.x)
print("camera pos",res.x[0:3],"target",res.x[3:6],"f px",res.x[6])
print("vfov deg", 2*np.degrees(np.arctan((1556/2)/res.x[6])))
print("projections vs measured:")
for n,p,uv in zip(names,project(res.x),UVa):
    print(f"{n:10s} pred ({p[0]:7.1f},{p[1]:7.1f})  actual ({uv[0]:7.1f},{uv[1]:7.1f})  err ({p[0]-uv[0]:+6.1f},{p[1]-uv[1]:+6.1f})")
# print implied camera three->blender: bx=x, by=-z, bz=y
C3=res.x[0:3]; T3=res.x[3:6]
print("blender cam", (C3[0], -C3[2], C3[1]), "blender target", (T3[0], -T3[2], T3[1]))
