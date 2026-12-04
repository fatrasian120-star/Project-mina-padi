#!/usr/bin/env python3
"""Render satu adegan 3D (raymarching GLSL) lewat Chromium headless (SwiftShader, tanpa GPU).
Contoh:  python render.py scenes/f01.json out/f01_part0.png --w 1080 --h 1920 --rows 8 --only 0-2
"""
import argparse, json, math, base64, time, os
from playwright.sync_api import sync_playwright

def ss(a,b,x):
    t=min(max((x-a)/(b-a),0.0),1.0); return t*t*(3-2*t)
def s_of(x,z):
    tz=max(z-0.9,0.0); s=6*math.log(1+0.55*tz/6)
    wob=0.5*math.sin(x*0.23+0.9)+0.28*math.sin(x*0.61+2.1)+0.9*math.sin(x*0.035+0.4)*(tz/(tz+25))
    return s+wob*ss(0,5,tz)
def g_h(x,z):
    s=s_of(x,z); lv=math.floor(s); fr=s-lv
    return 0.4*(lv+ss(0.86,1.0,fr))

def build_uniforms(sc):
    main=sc.get('main',{'org':[0,0],'yaw':-0.32,'pose':0})
    nb=sc.get('nb',[])
    while len(nb)<3: nb.append({'org':[0,-500],'yaw':0,'pose':1})
    def org3(o):
        return [o[0], g_h(o[0],o[1]) if len(o)==2 else o[1], o[1] if len(o)==2 else o[2]]
    fish=sc.get('fish',[])
    fp=[];fv=[]
    for f in fish[:6]:
        v=f['v']; n=math.sqrt(sum(a*a for a in v)) or 1
        fp+=f['p']; fv+=[a/n for a in v]
    while len(fp)<18: fp+=[0,-100,0]; fv+=[1,0,0]
    sun=sc.get('sun',[0.2535,0.1948,0.9477])
    return dict(
        cam=sc['cam'], tgt=sc['tgt'], fov=sc.get('fov',0.55), sun=sun,
        gold=sc.get('gold',0.2), fog=sc.get('fog',1.0),
        mainOrg=org3(main['org']), mainYaw=main['yaw'], mainPose=main['pose'],
        nbOrg=sum([org3(n['org']) for n in nb[:3]],[]), nbYaw=[n['yaw'] for n in nb[:3]], nbPose=[n['pose'] for n in nb[:3]],
        fp=fp, fv=fv)

JS=r"""
async (a)=>{
 const [W,H,SS,frag,U,tx,ty,only]=a;
 const cv=document.getElementById('c');
 const gl=cv.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});
 const vs=`#version 300 es
 in vec2 a; void main(){gl_Position=vec4(a,0.,1.);}`;
 function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;}
 const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,frag));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 gl.useProgram(p);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const al=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(al);gl.vertexAttribPointer(al,2,gl.FLOAT,false,0,0);
 const L=n=>gl.getUniformLocation(p,n);
 gl.uniform2f(L('uRes'),W,H);
 gl.uniform3fv(L('uCamPos'),new Float32Array(U.cam));
 gl.uniform3fv(L('uCamTarget'),new Float32Array(U.tgt));
 gl.uniform1f(L('uFov'),U.fov);
 gl.uniform1i(L('uSS'),SS);
 gl.uniform3fv(L('uSun'),new Float32Array(U.sun));
 gl.uniform1f(L('uGold'),U.gold); gl.uniform1f(L('uWideFog'),U.fog);
 gl.uniform3fv(L('uMainOrg'),new Float32Array(U.mainOrg)); gl.uniform1f(L('uMainYaw'),U.mainYaw); gl.uniform1i(L('uMainPose'),U.mainPose);
 gl.uniform3fv(L('uNbOrg'),new Float32Array(U.nbOrg)); gl.uniform1fv(L('uNbYaw'),new Float32Array(U.nbYaw)); gl.uniform1iv(L('uNbPose'),new Int32Array(U.nbPose));
 gl.uniform3fv(L('uFishP'),new Float32Array(U.fp)); gl.uniform3fv(L('uFishV'),new Float32Array(U.fv));
 gl.viewport(0,0,W,H);gl.enable(gl.SCISSOR_TEST);
 const th=Math.ceil(H/ty); let idx=0;
 for(let j=0;j<ty;j++){
  if(only){ if(idx<only[0]||idx>only[1]){idx++;continue;} }
  gl.scissor(0,j*th,W,th);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.finish();
  await new Promise(r=>setTimeout(r,0));idx++;
 }
 return cv.toDataURL('image/png');
}
"""
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('scene'); ap.add_argument('out')
    ap.add_argument('--w',type=int,default=1080); ap.add_argument('--h',type=int,default=1920)
    ap.add_argument('--ss',type=int,default=1,help='supersampling NxN (1=cepat, 2=halus tapi 4x lebih lama)')
    ap.add_argument('--rows',type=int,default=1,help='bagi gambar jadi N baris (untuk dibagi ke banyak job)')
    ap.add_argument('--only',default=None,help='baris yang dirender, mis. 0-2')
    a=ap.parse_args()
    sc=json.load(open(a.scene)); U=build_uniforms(sc)
    frag=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'shader.frag')).read()
    only=[int(v) for v in a.only.split('-')] if a.only else None
    if only and len(only)==1: only=[only[0],only[0]]
    t0=time.time()
    with sync_playwright() as p:
        br=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--no-sandbox","--disable-gpu-watchdog"])
        pg=br.new_page(viewport={'width':a.w,'height':a.h}); pg.set_default_timeout(3600000)
        pg.set_content(f"<html><body style='margin:0'><canvas id=c width={a.w} height={a.h}></canvas></body></html>")
        data=pg.evaluate(JS,[a.w,a.h,a.ss,frag,U,1,a.rows,only])
        os.makedirs(os.path.dirname(os.path.abspath(a.out)),exist_ok=True)
        open(a.out,'wb').write(base64.b64decode(data.split(',')[1])); br.close()
    print('selesai',a.out,round(time.time()-t0,1),'detik')
