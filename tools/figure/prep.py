import numpy as np
from PIL import Image
from scipy import ndimage as nd
im=np.array(Image.open('inst1.png').convert('RGBA'))
a=im[...,3].astype(float)
# sliver of another person at the left edge
a[860:1150,:14]=0
lab,n=nd.label(a>20); sizes=nd.sum(a>20,lab,range(1,n+1)); a[lab!=1+int(np.argmax(sizes))]=0
im[...,3]=a.astype('uint8')
ys,xs=np.where(a>20); print('bbox',xs.min(),ys.min(),xs.max(),ys.max())
x0,y0,x1,y1=xs.min(),ys.min(),xs.max()+1,ys.max()+1
crop=Image.fromarray(im[y0:y1,x0:x1]); Image.fromarray(im).save('me_full.png')
s=980/max(crop.size); big=crop.resize((round(crop.width*s),round(crop.height*s)),Image.LANCZOS)
c=Image.new('RGBA',(1024,1024),(0,0,0,0)); o=((1024-big.width)//2,(1024-big.height)//2); c.paste(big,o); c.save('input.png'); print('scale',s,'offset',o,'origin',x0,y0)
bg=Image.new('RGBA',c.size,(179,230,251,255)); bg.alpha_composite(c); bg.convert('RGB').resize((640,640)).save('input_chk.jpg')
