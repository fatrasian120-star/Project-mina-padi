import numpy as np, wave, json
SR=48000; FR=2034; N=int(FR/30*SR); rng=np.random.default_rng(3); T=np.arange(N)/SR
m=np.zeros(N); s=np.zeros(N)
def place(b,x,t,g=1.0):
    i=int(t*SR); j=min(N,i+len(x))
    if j>i: b[i:j]+=x[:j-i]*g
def tt(d): return np.arange(int(d*SR))/SR
def filt(x,lo=0,hi=20000):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); H=1/(1+(f/hi)**4)
    if lo: H*=1-1/(1+(f/lo)**4)
    return np.fft.irfft(X*H,len(x))
mid=lambda n:440*2**((n-69)/12)
def tone(f,d,r): t=tt(d); return (np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t))*np.exp(-t/r)*np.minimum(1,t/.01)
STOP=1987/30  # music cuts before the last reveal
# eerie bed: drone + music box in pelog-like intervals
drone=(np.sin(2*np.pi*mid(38)*T)+.6*np.sin(2*np.pi*mid(45)*T*1.002)+.3*np.sin(2*np.pi*mid(50)*T))*(0.7+0.3*np.sin(2*np.pi*.13*T))
m+=drone*.16
notes=[74,75,79,81,79,75,74,70]; t=0.3; i=0
while t<STOP:
    place(m,tone(mid(notes[i%8]),1.4,.45),t,.22); t+=0.62 if not 35.4<t<41.7 else 0.31; i+=1
t=35.4
while t<41.7:  # chase pulse
    u=tt(.3); place(m,np.sin(2*np.pi*(55+60*np.exp(-u*30))*u)*np.exp(-u*10),t,.8); t+=0.31
m[int(STOP*SR):]=0; m[int((STOP-.05)*SR):int(STOP*SR)]*=np.linspace(1,0,int(STOP*SR)-int((STOP-.05)*SR))
# crickets
for k in np.arange(0,STOP,0.85):
    u=tt(.25); place(s,np.sin(2*np.pi*4300*u)*(np.sin(2*np.pi*28*u)>0)*np.sin(np.pi*u/.25),k+rng.random()*.2,.05)
def noise(d,lo,hi): return filt(rng.standard_normal(int(d*SR)),lo,hi)
def whoosh(t,g=.5): n=noise(.5,200,2500); place(s,n*np.sin(np.linspace(0,np.pi,len(n)))**2,t-.25,g)
def hit(t,g=1.0): u=tt(1.2); place(s,np.sin(2*np.pi*np.cumsum(40+70*np.exp(-u*12))/SR)*np.exp(-u*3.5)+noise(1.2,0,900)*np.exp(-u*8)*.5,t,g)
def ting(t,f=1760,g=.4): place(s,tone(f,.8,.2),t,g)
def engine(a,b,f0,g):
    u=tt(b-a); f=f0*(1+.06*np.sin(2*np.pi*1.7*u)); ph=np.cumsum(f)/SR
    x=filt((ph%1-.5)+((2.01*ph)%1-.5)*.4,40,700); e=np.minimum(1,u/.3)*np.minimum(1,(b-a-u)/.3); place(s,x*e,a,g)
fr=lambda f:f/30
ting(fr(393),1320,.6); ting(fr(399),1760,.6); ting(fr(450),2093,.4)
engine(0,4,75,.22); engine(6.4,13,70,.25); engine(20.7,35.3,80,.18); engine(35.4,41.8,140,.4); engine(41.9,46.4,75,.22)
for f in [123,190,494,691,1062,1130,1190,1400]: whoosh(fr(f))
for f in [596,735,788,924,1952]: hit(fr(f),.6)
u=tt(1.4); place(s,filt((np.cumsum(180+25*np.sin(2*np.pi*6*u))/SR%1-.5),150,1800)*np.sin(np.pi*u/1.4),fr(1428),.2)  # door creak
for k in range(3): place(s,noise(.07,100,900),fr(1400)+.9+k*.22,.8)  # knock
whoosh(fr(1845),.4); hit(fr(2009),1.4)
u=tt(1.0); place(s,sum(np.sin(2*np.pi*f*u) for f in (622,659,932))*np.exp(-u*3),fr(2009),.25)
def save(n,x):
    x=x/max(1e-6,np.abs(x).max())*.8
    w=wave.open(n,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
save('music.wav',m); save('sfx.wav',s)
