import pathlib
SITE = pathlib.Path(__file__).resolve().parent.parent / 'site'
import numpy as np
from PIL import Image, ImageFilter
rng=np.random.default_rng(1928)
W,H=1920,1080
y,x=np.mgrid[0:H,0:W].astype(np.float32)
def blob(cx,cy,sx,sy,ang=0):
    c,s=np.cos(ang),np.sin(ang)
    dx,dy=x-cx,y-cy
    u=(dx*c+dy*s)/sx; v=(-dx*s+dy*c)/sy
    return np.exp(-(u*u+v*v))
# fractal noise
def noise(scale,oct=5):
    acc=np.zeros((H,W),np.float32); amp=1
    for o in range(oct):
        n=rng.random((max(2,H//scale),max(2,W//scale))).astype(np.float32)
        im=Image.fromarray((n*255).astype(np.uint8)).resize((W,H),Image.BICUBIC)
        acc+=amp*np.asarray(im,np.float32)/255; amp*=0.5; scale=max(2,scale//2)
    return acc/acc.max()
n1=noise(240); n2=noise(160)
img=np.zeros((H,W,3),np.float32)
img+=np.array([0.02,0.025,0.06])
neb=blob(1250,520,520,260,-0.35)*(n1**2.2)*1.6
neb2=blob(1350,470,260,140,-0.2)*(n2**1.8)*1.4
img+=neb[...,None]*np.array([0.55,0.18,0.42])
img+=neb2[...,None]*np.array([0.95,0.42,0.38])
img+=(blob(1180,600,380,200,-0.4)*n2**3)[...,None]*np.array([0.15,0.35,0.6])
# dark lanes
lane=blob(1300,520,420,40,-0.3)*np.clip((n1-0.45)*3,0,1)
img*= (1-0.6*np.clip(lane,0,1))[...,None]
# stars
st=np.zeros((H,W,3),np.float32)
N=5200
xs=rng.integers(0,W,N); ys=rng.integers(0,H,N)
b=rng.power(0.08,N)
cols=np.array([[1,0.85,0.7],[0.8,0.88,1],[1,1,1],[1,0.95,0.85]])
ci=rng.integers(0,4,N)
for xi,yi,bi,c in zip(xs,ys,b,ci): st[yi,xi]=cols[c]*bi
stimg=Image.fromarray((np.clip(st,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
st=np.asarray(stimg,np.float32)/255*2.2
# few bright stars with glow
for _ in range(22):
    cx,cy=rng.integers(0,W),rng.integers(0,H); r=rng.uniform(2,5)
    g=blob(cx,cy,r,r); img+=g[...,None]*np.array(cols[rng.integers(0,4)])*1.2
    img+=blob(cx,cy,r*5,r*5)[...,None]*0.08
img+=st
img=1-np.exp(-img*1.4)
# vignette left side darker for text
v=np.clip((x/W)*1.2+0.15,0,1)**0.8
img*= (0.45+0.55*v)[...,None]
out=Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8))
out.save(str(SITE/'assets/img/photo-of-the-month.jpg'),quality=86,optimize=True,progressive=True)
out.resize((960,540),Image.LANCZOS).save(str(SITE/'assets/img/photo-of-the-month-small.jpg'),quality=84,optimize=True)
