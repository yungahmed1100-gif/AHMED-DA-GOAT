import numpy as np, struct, sys
from PIL import Image
from scipy import ndimage as nd
out=sys.argv[1]
rgba=np.array(Image.open('me_full.png')).astype(float); D=np.load('depth.npy').astype(float)
X0,Y0,X1,Y1=-12,404,740,1280; PAD=12
pad=lambda a,v=0:np.pad(a,((0,0),(PAD,PAD))+((0,0),)*(a.ndim-2),constant_values=v)
rgba=pad(rgba)[Y0:Y1,X0+PAD:X1+PAD]; D=pad(D)[Y0:Y1,X0+PAD:X1+PAD]; H,W=D.shape
al=rgba[...,3]/255; core=nd.binary_erosion(al>.85,iterations=3,border_value=1)
i=nd.distance_transform_edt(~core,return_indices=True)[1]
rgb=rgba[...,:3][i[0],i[1]]; soft=np.clip(nd.gaussian_filter((~core)*1.,1.2),0,1)[...,None]
rgb=rgb*(1-soft)+nd.gaussian_filter(rgb,(1.2,1.2,0))*soft
Z=(D[i[0],i[1]]-.555)*1400
# hair pixels that caught the background's depth would stretch into spikes
head=(np.arange(H)[:,None]+Y0)<700; floor=np.where(head,-78.,-1e9); Z=np.maximum(Z,floor)
hair=((np.arange(H)[:,None]+Y0)<530); Z=np.where(hair,nd.gaussian_filter(Z,2.0)*.75+Z*.25,Z)
# roll the silhouette backwards so the edge reads as a rounded body, not a cut-out
d=nd.distance_transform_edt(np.pad(al>.5,((0,40),(0,0)),mode='edge'))[:H]; R=24.
Z=Z-(R-np.sqrt(np.maximum(R*R-np.maximum(R-d,0)**2,0)))*1.5
Zs=nd.gaussian_filter(Z,.9)
# the photo already shades the smile, so the relief only needs the broad shape of the face
fy=np.arange(H)[:,None]+Y0; fx=np.arange(W)[None]+X0
cheeks=nd.gaussian_filter(((fy>588)&(fy<700)&(fx>190)&(fx<345))*1.,6)*.85; Zs=Zs*(1-cheeks)+nd.gaussian_filter(Z,5)*cheeks
gy,gx=np.gradient(Zs)
n=np.dstack([-gx,-gy,np.ones_like(gx)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
yy,xx=np.mgrid[0:H,0:W]; ox,oy=-X0,-Y0
ell=lambda cx,cy,rx,ry,a=0:(lambda u,v:np.clip((1-((u/rx)**2+(v/ry)**2))*6,0,1))((xx-cx-ox)*np.cos(a)+(yy-cy-oy)*np.sin(a),-(xx-cx-ox)*np.sin(a)+(yy-cy-oy)*np.cos(a))
lens=np.maximum(ell(217,558,35,24,.05),ell(306,551,37,24,-.02))
lum=rgb.mean(2)/255; skin=((rgb[...,0]-rgb[...,2])>35)&(yy+Y0<760)
gloss=np.maximum(lens,np.where(skin,.28,.06)); gloss=nd.gaussian_filter(gloss,1)
nm=np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,gloss]); Image.fromarray((nm*255+.5).astype('uint8')).save(f'{out}/normal.webp',quality=92,method=6)
Image.fromarray(np.dstack([rgb,al*255]).clip(0,255).astype('uint8'),'RGBA').save(f'{out}/figure.webp',quality=90,method=6,exact=True)
S=4; gw,gh=W//S+1,(H-1)//S+2; px=np.minimum(np.arange(gw)*S,W-1); py=np.minimum(np.arange(gh)*S,H-1)
use=nd.binary_dilation(al>.02,iterations=3)[np.ix_(py,px)]; Zg=nd.gaussian_filter(Z,1.2)[np.ix_(py,px)]
q=use[:-1,:-1]|use[1:,:-1]|use[:-1,1:]|use[1:,1:]
keep=np.zeros((gh,gw),bool); keep[:-1,:-1]|=q; keep[1:,:-1]|=q; keep[:-1,1:]|=q; keep[1:,1:]|=q
idx=np.full((gh,gw),-1); idx[keep]=np.arange(keep.sum()); r,c=np.where(keep)
pos=np.c_[px[c],py[r],np.round(Zg[r,c]*8),np.zeros(len(r))].astype('<i2')
r,c=np.where(q); a,b,cc,dd=idx[r,c],idx[r,c+1],idx[r+1,c],idx[r+1,c+1]
tri=np.c_[a,cc,b,b,cc,dd].astype('<u2').ravel()
open(f'{out}/figure.bin','wb').write(struct.pack('<4I',len(pos),len(tri),W,H)+pos.tobytes()+tri.tobytes())
print('verts',len(pos),'tris',len(tri)//3,'size',W,H,'z',Z[al>.5].min(),Z[al>.5].max())
