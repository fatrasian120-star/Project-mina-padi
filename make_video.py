#!/usr/bin/env python3
"""Rangkai frame PNG menjadi video Shorts (zoom halus + crossfade). Butuh ffmpeg.
python make_video.py out/f01.png out/f02.png ... --dur 7 --fade 0.5 --audio voice.mp3 --out out/mina_padi.mp4"""
import argparse, subprocess, os
ap=argparse.ArgumentParser(); ap.add_argument('frames',nargs='+'); ap.add_argument('--dur',type=float,default=7.0)
ap.add_argument('--fade',type=float,default=0.5); ap.add_argument('--audio',default=None); ap.add_argument('--out',default='out/mina_padi.mp4')
a=ap.parse_args(); fps=30; n=len(a.frames); d=a.dur
cmd=['ffmpeg','-y']
for f in a.frames: cmd+=['-loop','1','-t',str(d+a.fade),'-i',f]
if a.audio: cmd+=['-i',a.audio]
flt=[]
for i in range(n):
    # zoom-in pelan (Ken Burns), arah berselang-seling
    z='min(zoom+0.0006,1.12)' if i%2==0 else 'if(eq(on,1),1.12,max(zoom-0.0006,1.0))'
    flt.append(f"[{i}:v]scale=1296:2304,zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={int((d+a.fade)*fps)}:s=1080x1920:fps={fps},format=yuv420p[v{i}]")
last='v0'
for i in range(1,n):
    flt.append(f"[{last}][v{i}]xfade=transition=fade:duration={a.fade}:offset={i*d-a.fade+a.fade*0}[x{i}]"); last=f'x{i}'
cmd+=['-filter_complex',';'.join(flt),'-map',f'[{last}]']
if a.audio: cmd+=['-map',f'{n}:a','-shortest']
cmd+=['-c:v','libx264','-crf','18','-r',str(fps),'-pix_fmt','yuv420p',a.out]
os.makedirs(os.path.dirname(a.out) or '.',exist_ok=True); subprocess.run(cmd,check=True)
