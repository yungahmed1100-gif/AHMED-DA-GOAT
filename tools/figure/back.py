# Usage: python back.py <public/figure folder>
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
f=np.array(Image.open(sys.argv[1]+'/figure.webp').convert('RGBA')).astype(float); H,W=f.shape[:2]
al=f[...,3]/255; m=al>.5; inner=nd.binary_erosion(m,iterations=9,border_value=1); ring=inner&~nd.binary_erosion(inner,iterations=5,border_value=1); ring[-6:]&=False
i=nd.distance_transform_edt(~ring,return_indices=True)[1]; col=nd.gaussian_filter(f[...,:3][i[0],i[1]],(6,6,0))
yy,xx=np.mgrid[0:H,0:W]; hair=np.clip((262-yy)/24,0,1)*np.clip((225-abs(xx-282))/10,0,1); rng=np.random.default_rng(1)
n=nd.gaussian_filter(rng.standard_normal((H,W)),2.2); n/=n.std()
col=col*(1-hair[...,None])+np.array([30,28,29])*hair[...,None]; col*=1+n[...,None]*(.05+.2*hair[...,None])
Image.fromarray(col.clip(0,255).astype('uint8')).save('back.png'); Image.fromarray(f[...,:3].astype('uint8')).save('front.png')
d=nd.distance_transform_edt(np.pad(m,((0,60),(0,0)),mode='edge'))[:H]
head=np.clip((300-yy)/40,0,1); cap=90*(1-head)+130*head
t=np.sqrt(np.maximum(1-(1-np.minimum(d/cap,1))**2,0))*(120*(1-head)+150*head)+n*3*hair
np.save('thick.npy',nd.gaussian_filter(t,1.5).astype('f4')); np.save('mask.npy',m)
