import numpy as np, json
from PIL import Image
from scipy import ndimage as nd
B=json.load(open('crops.json')); W,H=737,1280
m=np.array(Image.open('me_full.png'))[...,3].astype(float)/255; M=m>.6
def load(n):
    x0,y0,x1,y1=B[n]; d=np.fromfile(f'd_{n}.f32','float32').reshape(392,518)
    yy,xx=np.mgrid[0:H,0:W]; u=(xx-x0+.5)/(x1-x0)*518-.5; v=(yy-y0+.5)/(y1-y0)*392-.5
    s=nd.map_coordinates(d,[v,u],order=3,mode='nearest')
    ins=np.minimum(np.minimum(xx-x0,x1-1-xx) if n in('head','face') else 1e9,np.minimum(yy-y0+(1e9 if y0<=405 else 0),y1-1-yy+(1e9 if y1>=1280 else 0)))
    return s,np.clip(ins/ (70 if n not in('face',) else 40),0,1)
D,_=load('full')
for n in ['top','bot','mid','head','face']:
    s,w=load(n); sel=(w>.5)&nd.binary_erosion(M,iterations=4)
    A=np.c_[s[sel],np.ones(sel.sum())]; k,b=np.linalg.lstsq(A,D[sel],rcond=None)[0]
    al=k*s+b; print(n,'scale',round(k,3),'rms',round(float(np.sqrt(np.mean((al[sel]-D[sel])**2))),4))
    sig={'head':22,'face':16}.get(n,40)
    # keep broad shape from the global pass, take detail from the close-up
    nrm=lambda a:nd.gaussian_filter(a*M,sig)/np.maximum(nd.gaussian_filter(M*1.,sig),1e-3)
    D=D*(1-w)+w*(nrm(D)*.5+nrm(al)*.5+(al-nrm(al)))
np.save('depth.npy',D.astype('f4'))
v=D[M]; lo,hi=np.percentile(v,[1,99.5]); g=np.where(M,np.clip((D-lo)/(hi-lo),0,1),0); Image.fromarray((g*255).astype('uint8')).crop((0,390,737,1280)).save('depth.png')
gy,gx=np.gradient(nd.gaussian_filter(D,.8)*420/(hi-lo)); n=np.dstack([-gx,-gy,np.ones_like(gx)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
l=np.array([-.55,-.5,.67]); sh=np.clip((n@l),0,1)*M; Image.fromarray((sh*255).astype('uint8')).crop((0,390,737,1280)).save('shade.png')
face=D[600:640,255:275].mean(); print('range',lo,hi,'nose',D[575:590,255:270].mean(),'ears',D[600:620,178:186].mean(),D[600:620,358:366].mean(),'neck',D[720:735,260:280].mean(),'chest',D[900:950,200:300].mean(),'handR',D[1230:1260,600:640].mean())
