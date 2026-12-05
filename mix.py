import numpy as np, subprocess, wave
SR=48000
def load(p): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
def grms(x):
    n=int(.4*SR); r=np.array([np.sqrt(np.mean(x[i:i+n]**2)) for i in range(0,len(x)-n,n//4)])
    r=r[r>1e-4]; r=r[r>r.mean()*.3]; return np.sqrt(np.mean(r**2))
v,m,s=load('voice.mp3'),load('music.wav'),load('sfx.wav'); N=len(m)
v=np.pad(v,(0,max(0,N-len(v))))[:N]
V=grms(v); m*=0.5*V/grms(m); s*=0.5*V/grms(s)
cap=0.7*np.abs(v).max(); s=np.clip(s,-cap,cap)
db=lambda x:20*np.log10(grms(x)/V); print(f'music {db(m):.1f} dB, sfx {db(s):.1f} dB vs voice')
x=v+m+s
w=wave.open('mix_raw.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x/max(1,np.abs(x).max()/.98),-1,1)*32767).astype('<i2').tobytes()); w.close()
