from PIL import Image
im=Image.open('photo.jpg').convert('RGB'); W,H=im.size
A=518/392
def crop(n,x0,y0,x1,y1):
    c=Image.new('RGB',(x1-x0,y1-y0),(150,165,160)); c.paste(im,(-x0,-y0)); c.resize((1036,784),Image.LANCZOS).save(f'c_{n}.png')
B={}
h=900;w=round(h*A);B['full']=(W//2-w//2,380,W//2-w//2+w,1280)
B['top']=(0,400,737,400+round(737/A)); B['bot']=(0,1280-round(737/A),737,1280); B['mid']=(0,600,737,600+round(737/A))
B['head']=(265-230,395,265+230,395+round(460/A)); B['face']=(268-155,480,268+155,480+round(310/A))
import json
for k,v in B.items(): crop(k,*v)
json.dump(B,open('crops.json','w'))
