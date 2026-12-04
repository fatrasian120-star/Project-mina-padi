#!/usr/bin/env python3
"""Gabungkan potongan baris hasil render + color grading sinematik.
python post.py out/f01 --w 1080 --h 1920 --rows 8   -> out/f01.png  (butuh out/f01_rowsA-B.png)"""
import argparse, glob, re, numpy as np
from PIL import Image, ImageFilter
from skimage import color
ap=argparse.ArgumentParser(); ap.add_argument('prefix'); ap.add_argument('--w',type=int,default=1080); ap.add_argument('--h',type=int,default=1920); ap.add_argument('--rows',type=int,default=8)
ap.add_argument('--upscale',type=float,default=1.0)
a=ap.parse_args()
W,H,ty=a.w,a.h,a.rows; th=-(-H//ty)
out=Image.new('RGB',(W,H))
for fn in sorted(glob.glob(a.prefix+'_rows*.png')):
    m=re.search(r'_rows(\d+)-(\d+)\.png$',fn); r0,r1=int(m.group(1)),int(m.group(2))
    im=Image.open(fn).convert('RGB')
    for j in range(r0,r1+1):
        y1=H-j*th; y0=max(0,y1-th); out.paste(im.crop((0,y0,W,y1)),(0,y0))
if a.upscale!=1.0:
    out=out.resize((int(W*a.upscale),int(H*a.upscale)),Image.LANCZOS); W,H=out.size
x=np.asarray(out).astype(float)/255
hsv=color.rgb2hsv(x); h,s,v=hsv[:,:,0],hsv[:,:,1],hsv[:,:,2]
m=np.exp(-((h-0.19)/0.07)**2)*np.clip((s-0.25)*3,0,1)
h=h+0.04*m; s=s*(1-0.18*m); v=v*(1-0.15*m)
yy,xx=np.mgrid[0:H,0:W]
sk=np.clip((0.42-yy/H)*6,0,1)*np.exp(-((h-0.60)/0.08)**2)
s=np.clip(s*(1+0.5*sk),0,1)
x=color.hsv2rgb(np.clip(np.stack([h,s,v],2),0,1))
lum=x.mean(2,keepdims=True); x=lum+(x-lum)*1.12
x=np.clip((x-0.5)*1.09+0.5,0,1)
x[:,:,0]*=1.02; x[:,:,2]*=0.98
vg=1-0.26*(((xx-W/2)/(W/2))**2+((yy-H/2)/(H/2))**2)/2; x*=vg[:,:,None]
br=Image.fromarray((np.clip(x-0.78,0,1)*255*3).astype('uint8')).filter(ImageFilter.GaussianBlur(max(W,H)/48))
x=np.clip(x+np.asarray(br).astype(float)/255*0.26,0,1)
img=Image.fromarray((x*255).astype('uint8'))
bl=img.filter(ImageFilter.GaussianBlur(0.8))
g=np.asarray(img.convert('L').filter(ImageFilter.FIND_EDGES)).astype(float)/255
mm=np.clip(g*6,0,1)[:,:,None]
res=np.asarray(img).astype(float)*(1-mm*0.75)+np.asarray(bl).astype(float)*(mm*0.75)
res+=np.random.normal(0,2.0,res.shape)
Image.fromarray(np.clip(res,0,255).astype('uint8')).save(a.prefix+'.png'); print('ok',a.prefix+'.png')
