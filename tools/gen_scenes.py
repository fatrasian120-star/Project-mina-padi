#!/usr/bin/env python3
"""Hasilkan scenes/f01..f06.json (6 adegan Short 'Mina Padi'). Ubah angka di sini untuk mengatur kamera/pose/ikan."""
import json, math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from render import g_h, s_of
os.makedirs('scenes', exist_ok=True)
def save(name, d): json.dump(d, open(f'scenes/{name}.json','w'), indent=1); print('scene', name)

# ---- F01: HOOK, Pak Darto menebar ikan ke sawah ----
yaw=-0.32; c,s=math.cos(yaw),math.sin(yaw)
ml=(0.6245,1.4186,-0.075)
M=(c*ml[0]-s*ml[2], ml[1], s*ml[0]+c*ml[2]); L=(1.2,-0.10,-0.40); C=(M[0]+0.45,M[1]+1.05,M[2]-0.12)
B=lambda t:[(1-t)**2*M[k]+2*(1-t)*t*C[k]+t*t*L[k] for k in range(3)]
D=lambda t:[2*(1-t)*(C[k]-M[k])+2*t*(L[k]-C[k]) for k in range(3)]
fish=[{'p':B(t),'v':D(t)} for t in (0.12,0.34,0.56,0.76,0.92,0.98)]
save('f01',dict(name='f01_hook',cam=[0,1.25,-4.3],tgt=[0.42,1.0,0],fov=0.55,gold=0.2,
  main=dict(org=[0,0],yaw=yaw,pose=0),
  nb=[dict(org=[-3,5.2],yaw=0.1,pose=1),dict(org=[3.6,9.5],yaw=-2.9,pose=2),dict(org=[-0.2,17],yaw=0.5,pose=1)],fish=fish))

# ---- F02: ikan berenang di kolam jernih (terlihat tembus air) ----
fish=[{'p':[0.85,-0.30,-0.75],'v':[1,0,0.35]},{'p':[1.35,-0.32,-0.25],'v':[-0.5,0,0.85]},
      {'p':[1.60,-0.29,-0.80],'v':[0.2,0,-1]},{'p':[1.05,-0.31,-0.35],'v':[0.8,0,-0.5]},{'p':[1.45,-0.30,-0.55],'v':[-1,0,0.2]}]
save('f02',dict(name='f02_kolam',cam=[0.15,1.05,-3.1],tgt=[1.15,-0.2,-0.45],fov=0.48,gold=0.2,
  main=dict(org=[-0.7,0.35],yaw=0.5,pose=0),
  nb=[dict(org=[-3,5.2],yaw=0.1,pose=1),dict(org=[3.6,9.5],yaw=-2.9,pose=2),dict(org=[-0.2,17],yaw=0.5,pose=1)],fish=fish))

# ---- F03: ikan di perairan jernih, memakan hama (sudut rendah dari tepi) ----
fish=[{'p':[0.80,-0.22,-0.70],'v':[1,0,0.2]},{'p':[1.10,-0.20,-0.45],'v':[0.6,0,-0.8]},{'p':[1.40,-0.23,-0.60],'v':[-0.8,0,0.5]},
      {'p':[1.00,-0.24,-0.15],'v':[0.9,0,0.4]},{'p':[1.55,-0.21,-0.30],'v':[-0.3,0,-1]},{'p':[1.25,-0.25,-0.85],'v':[1,0,-0.1]}]
save('f03',dict(name='f03_hama',cam=[2.7,0.35,-1.9],tgt=[1.1,-0.2,-0.4],fov=0.5,gold=0.2,sun=[-0.15,0.17,0.97],
  main=dict(org=[-1.6,0.6],yaw=0.2,pose=0),nb=[dict(org=[-3,5.2],yaw=0.1,pose=1)],fish=fish))

# ---- F04: Pak Darto ngobrol dengan tetangga di pematang ----
save('f04',dict(name='f04_tetangga',cam=[0.1,1.2,-5.2],tgt=[0.1,1.05,0],fov=0.52,gold=0.25,
  main=dict(org=[0,0],yaw=-0.2,pose=2),
  nb=[dict(org=[1.15,0.1],yaw=3.0,pose=1),dict(org=[-1.15,0.3],yaw=0.15,pose=2),dict(org=[0.8,2.6],yaw=0.2,pose=1)],fish=[]))

# ---- F05: panen, sawah menguning ----
save('f05',dict(name='f05_panen',cam=[0.5,1.0,-3.4],tgt=[0.7,1.2,2.0],fov=0.5,gold=0.95,sun=[0.30,0.12,0.95],
  main=dict(org=[0.8,0.0],yaw=-0.6,pose=2),
  nb=[dict(org=[-1.8,3.0],yaw=0.2,pose=1),dict(org=[3.0,7.0],yaw=-2.9,pose=2),dict(org=[-3.5,11],yaw=0.3,pose=1)],fish=[]))

# ---- F06: pemandangan lebar terasering senja (penutup) ----
save('f06',dict(name='f06_lebar',cam=[-9,9,-12],tgt=[3,0.6,12],fov=0.62,gold=0.35,fog=0.7,sun=[0.35,0.18,0.92],
  main=dict(org=[0,0],yaw=-0.32,pose=0),
  nb=[dict(org=[-3,5.2],yaw=0.1,pose=1),dict(org=[3.6,9.5],yaw=-2.9,pose=2),dict(org=[-0.2,17],yaw=0.5,pose=1)],fish=[]))
