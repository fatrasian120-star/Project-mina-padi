#!/usr/bin/env python3
"""Rangkai frame PNG menjadi video Shorts (zoom halus + crossfade). Butuh ffmpeg."""
import argparse, subprocess, os
ap=argparse.ArgumentParser(); ap.add_argument('frames',nargs='+'); ap.add_argument('--dur',type=float,default=7.0)
ap.add_argument('--fade',type=float,default=0.5); ap.add_argument('--audio',default=None); ap.add_argument('--out',default='out/mina_padi.mp4')
a=ap.parse_args(); fps=30; n=len(a.frames); d=a.dur; f=a.fade
frames_per_clip=int(round((d+f)*fps))
cmd=['ffmpeg','-y']
for fr in a.frames: cmd+=['-i',fr]          # satu gambar = satu frame (TANPA -loop)
if a.audio: cmd+=['-i',a.audio]
flt=[]
for i in range(n):
    z='min(zoom+0.0006,1.12)' if i%2==0 else 'if(eq(on,1),1.12,max(zoom-0.0006,1.0))'
    flt.append(f"[{i}:v]scale=1296:2304,zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames_per_clip}:s=1080x1920:fps={fps},setsar=1,format=yuv420p[v{i}]")
last='v0'
for i in range(1,n):
    flt.append(f"[{last}][v{i}]xfade=transition=fade:duration={f}:offset={i*d}[x{i}]"); last=f'x{i}'
cmd+=['-filter_complex',';'.join(flt),'-map',f'[{last}]']
if a.audio: cmd+=['-map',f'{n}:a','-shortest']
cmd+=['-c:v','libx264','-preset','veryfast','-crf','20','-r',str(fps),'-pix_fmt','yuv420p','-t',str(n*d+f),a.out]
os.makedirs(os.path.dirname(a.out) or '.',exist_ok=True); subprocess.run(cmd,check=True)
