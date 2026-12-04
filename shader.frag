#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec3 uCamPos;
uniform vec3 uCamTarget;
uniform float uFov;
uniform vec3 uFishP[6];
uniform vec3 uFishV[6];
uniform int uSS;
uniform vec3 uMainOrg; uniform float uMainYaw; uniform int uMainPose;
uniform vec3 uNbOrg[3]; uniform float uNbYaw[3]; uniform int uNbPose[3];
uniform vec3 uSun; uniform float uGold; uniform float uWideFog;
out vec4 fragColor;

const float PI=3.14159265;
vec3 SUN=vec3(0.2535,0.1948,0.9477);
const vec3 SUNCOL=vec3(1.0,0.62,0.30);
vec3 MAINORG=vec3(0.0);
float MAINYAW=-0.32;
int MAINPOSE=0;
const vec3 LAND=vec3(1.2,-0.1,-0.4);
vec3 gNB0; vec3 gNB1; vec3 gNB2;
vec3 gCam;

float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p*=2.03;a*=.5;}return s;}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vnoise(p);p*=2.03;a*=.5;}return s;}

// ---------------- sdf prims
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float sdSphere(vec3 p,float r){return length(p)-r;}
float sdEll(vec3 p,vec3 r){float k0=length(p/r);float k1=length(p/(r*r));return k0*(k0-1.0)/k1;}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float sdRC(vec3 p,vec3 a,vec3 b,float r1,float r2){
 vec3 ba=b-a;float l2=dot(ba,ba);float rr=r1-r2;float a2=l2-rr*rr;float il2=1.0/l2;
 vec3 pa=p-a;float y=dot(pa,ba);float z=y-l2;vec3 xv=pa*l2-ba*y;float x2=dot(xv,xv);
 float y2=y*y*l2;float z2=z*z*l2;float k=sign(rr)*rr*rr*x2;
 if(sign(z)*a2*z2>k) return sqrt(x2+z2)*il2-r2;
 if(sign(y)*a2*y2<k) return sqrt(x2+y2)*il2-r1;
 return (sqrt(x2*a2*il2)+y*rr)*il2-r1;}
float sdTorus(vec3 p,vec2 t){vec2 q=vec2(length(p.xz)-t.x,p.y);return length(q)-t.y;}
vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
float sdCappedCone(vec3 p,float h,float r1,float r2){
 vec2 q=vec2(length(p.xz),p.y);vec2 k1=vec2(r2,h);vec2 k2=vec2(r2-r1,2.0*h);
 vec2 ca=vec2(q.x-min(q.x,(q.y<0.0)?r1:r2),abs(q.y)-h);
 vec2 cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.0,1.0);
 float s=(cb.x<0.0&&ca.y<0.0)?-1.0:1.0;return s*sqrt(min(dot(ca,ca),dot(cb,cb)));}
float coneShell(vec3 p,float h,float rad){ // open cone: apex at origin, opens downward
 vec2 w=vec2(length(p.xz),p.y); vec2 q=vec2(rad,-h);
 vec2 a=w-q*clamp(dot(w,q)/dot(q,q),0.,1.); return length(a);}

// ---------------- terrain
float sOf(vec2 xz){
 float tz=max(xz.y-0.9,0.0);
 float s=6.0*log(1.0+0.55*tz/6.0);
 float wob=0.50*sin(xz.x*0.23+0.9)+0.28*sin(xz.x*0.61+2.1)+0.9*sin(xz.x*0.035+0.4)*(tz/(tz+25.0));
 s+=wob*smoothstep(0.0,5.0,tz);
 return s;
}
float poolE(vec2 xz){vec2 c=vec2(1.2,-0.45);vec2 d=(xz-c)/vec2(0.85,0.8);float a=atan(d.y,d.x);
 return length(d)-1.0+0.09*sin(a*3.0+1.0)+0.05*sin(a*7.0);}
float gH(vec2 xz){
 float s=sOf(xz);float lv=floor(s);float fr=s-lv;
 float y=0.4*(lv+smoothstep(0.86,1.0,fr));
 float m=smoothstep(0.35,-0.45,poolE(xz));
 y-=0.45*m;
 return y;
}
float riceH(vec2 xz){
 vec2 g=xz/0.2;vec2 id=floor(g);vec2 f=fract(g)-0.5;float h=hash21(id);
 vec2 jo=vec2(hash21(id+7.1),hash21(id+3.3))-0.5;f-=jo*0.35;float r=length(f);
 float an=atan(f.y,f.x);float st=0.04+0.96*pow(abs(cos(5.5*an+h*6.0)),2.4);
 return 0.36*(0.7+0.5*h)*pow(max(1.0-r/0.5,0.0),1.3)*st;
}
float grassH(vec2 xz){
 vec2 g=xz/0.09;vec2 id=floor(g);vec2 f=fract(g)-0.5;float h=hash21(id+13.0);
 vec2 jo=vec2(hash21(id+1.7),hash21(id+9.3))-0.5;f-=jo*0.5;float r=length(f);
 float an=atan(f.y,f.x);float st=0.4+0.6*abs(cos(3.0*an+h*6.0));
 return 0.012*(0.5+0.8*h)*pow(max(1.0-r/0.45,0.0),1.8)*st;
}
float tuftMask(vec2 xz,float dist){ // where geometric plants live
 float tz=xz.y-0.9;
 float f=1.0-smoothstep(10.0,17.0,dist);
 return f;
}
float dTerrain(vec3 p,bool detail){
 float g=gH(p.xz);float h=p.y-g;
 if(detail){
  float dist=length(p-gCam);
  float f=tuftMask(p.xz,dist);
  if(f>0.0 && h<0.5){
   float tz=p.z-0.9; float m=smoothstep(0.35,-0.15,poolE(p.xz));
   if(tz>0.15){
     float s=sOf(p.xz);float fr=s-floor(s);
     float top=1.0-smoothstep(0.80,0.88,fr);
     h-=riceH(p.xz)*f*top;
   } else if(m<0.4){
     h-=grassH(p.xz)*f*(1.0-m*2.0);
   }
  }
 }
 return h*0.42;
}
float poolWater(vec3 p){return max(p.y+0.1,gH(p.xz)+0.1);}

// ---------------- characters
vec2 opU(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec3 toLocal(vec3 p,vec3 org,float yaw){vec3 q=p-org;float c=cos(yaw),s=sin(yaw);return vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);}
vec2 person(vec3 pw,vec3 org,float yaw,int pose,float shirtId,bool isMain){
 vec3 q=toLocal(pw,org,yaw);
 float bd=length(q-vec3(0.22,0.95,0.0))-1.15;
 if(bd>0.12) return vec2(bd-0.08,2.0);
 vec2 r=vec2(1e5,0.0);
 // legs
 float thR=sdRC(q,vec3(0.0,0.93,-0.105),vec3(0.045,0.53,-0.115),0.118,0.098);
 float thL=sdRC(q,vec3(0.0,0.93,0.105),vec3(-0.03,0.53,0.125),0.118,0.098);
 float pelv=sdEll(q-vec3(0.0,1.0,0.0),vec3(0.16,0.17,0.19));
 float pants=smin(smin(thR,thL,0.05),pelv,0.06);
 r=vec2(pants,4.0);
 float clR=smin(sdRC(q,vec3(0.045,0.53,-0.115),vec3(0.0,0.09,-0.125),0.07,0.04),sdSphere(q-vec3(0.04,0.38,-0.14),0.058),0.07);
 float clL=smin(sdRC(q,vec3(-0.03,0.53,0.125),vec3(-0.1,0.09,0.135),0.07,0.04),sdSphere(q-vec3(-0.06,0.38,0.15),0.058),0.07);
 float ftR=smin(sdEll(q-vec3(0.075,0.045,-0.125),vec3(0.125,0.042,0.058)),sdEll(q-vec3(0.17,0.03,-0.125),vec3(0.05,0.03,0.05)),0.04);
 float ftL=smin(sdEll(q-vec3(-0.035,0.045,0.14),vec3(0.125,0.042,0.058)),sdEll(q-vec3(0.06,0.03,0.14),vec3(0.05,0.03,0.05)),0.04);
 float skinLeg=min(min(smin(clR,ftR,0.03),smin(clL,ftL,0.03)),1e5);
 r=opU(r,vec2(skinLeg,2.0));
 // sash
 // torso
 float tor=sdEll(q-vec3(0.01,1.2,0.0),vec3(0.155,0.26,0.205));
 float shL=sdSphere(q-vec3(0.0,1.40,0.2),0.085);
 float shR=sdSphere(q-vec3(0.0,1.40,-0.2),0.085);
 float shirt=smin(smin(tor,shL,0.08),shR,0.08);
 r=opU(r,vec2(shirt,shirtId));
 // neck + head
 float neck=sdRC(q,vec3(0.0,1.42,0.0),vec3(0.045,1.53,0.0),0.055,0.047);
 float chest=sdSphere(q-vec3(0.07,1.43,0.0),0.062);
 float head=sdEll(q-vec3(0.065,1.67,0.0),vec3(0.118,0.14,0.108));
 head=smin(head,sdEll(q-vec3(0.1,1.585,0.0),vec3(0.075,0.065,0.08)),0.05);
 head=smin(head,sdSphere(q-vec3(0.182,1.645,0.0),0.024),0.035);
 head=smin(head,sdSphere(q-vec3(0.125,1.635,0.07),0.042),0.04);
 head=smin(head,sdSphere(q-vec3(0.125,1.635,-0.07),0.042),0.04);
 head=smin(head,sdCap(q,vec3(0.15,1.715,-0.075),vec3(0.15,1.715,0.075),0.02),0.03);
 head=smin(head,sdEll(q-vec3(0.03,1.655,0.108),vec3(0.016,0.036,0.013)),0.02);
 head=smin(head,sdEll(q-vec3(0.03,1.655,-0.108),vec3(0.016,0.036,0.013)),0.02);
 float skinH=smin(smin(head,neck,0.05),chest,0.04);
 // eye sockets
 skinH=max(skinH,-sdSphere(q-vec3(0.148,1.672,0.05),0.0305));
 skinH=max(skinH,-sdSphere(q-vec3(0.148,1.672,-0.05),0.0305));
 r=opU(r,vec2(skinH,2.0));
 r=opU(r,vec2(sdSphere(q-vec3(0.148,1.672,0.05),0.0285),8.0));
 r=opU(r,vec2(sdSphere(q-vec3(0.148,1.672,-0.05),0.0285),8.0));
 // hat
 vec3 hq=q-vec3(0.05,1.865,0.0);
 hq.xy=rot(hq.xy,-0.07);
 float hat=coneShell(hq,0.185,0.46)-0.0045;
 hat=max(hat,-(hq.y+0.2)); 
 r=opU(r,vec2(hat,5.0));
 // arms
 vec3 sR=vec3(0.0,1.39,-0.2),sL=vec3(0.0,1.39,0.2);
 vec3 eR,wR,eL,wL;
 if(pose==0){eR=vec3(0.16,1.2,-0.28);wR=vec3(0.40,1.33,-0.19);eL=vec3(0.12,1.18,0.235);wL=vec3(0.31,1.22,0.04);}
 else if(pose==1){eR=vec3(0.16,1.52,-0.33);wR=vec3(0.1,1.8,-0.3);eL=vec3(0.02,1.12,0.26);wL=vec3(0.08,0.9,0.2);}
 else {eR=vec3(0.15,1.17,-0.26);wR=vec3(0.30,1.32,-0.17);eL=vec3(0.12,1.15,0.23);wL=vec3(0.28,1.0,0.12);}
 float upR=sdRC(q,sR,eR,0.066,0.056);float upL=sdRC(q,sL,eL,0.066,0.056);
 r=opU(r,vec2(smin(upR,upL,0.0),shirtId));
 float fR=sdRC(q,eR,wR,0.05,0.034);float fL=sdRC(q,eL,wL,0.05,0.034);
 float hR=smin(sdEll(q-wR-vec3(0.025,0.0,0.0),vec3(0.05,0.04,0.035)),sdCap(q,wR+vec3(0.02,0.0,0.02),wR+vec3(0.07,-0.03,0.03),0.016),0.02);
 float hL=sdEll(q-wL-vec3(0.02,0.0,0.0),vec3(0.05,0.04,0.035));
 r=opU(r,vec2(smin(smin(fR,hR,0.03),smin(fL,hL,0.03),0.0),2.0));
 // rolled sleeve cuffs
 r=opU(r,vec2(sdCap(q,eR-vec3(0.0,0.0,0.0)+vec3(-0.03,0.0,0.0),eR+vec3(0.03,0.0,0.0),0.062),shirtId));
 r=opU(r,vec2(sdCap(q,eL+vec3(-0.03,0.0,0.0),eL+vec3(0.03,0.0,0.0),0.062),shirtId));
 if(pose==0){
  vec3 cb=vec3(0.50,1.335,-0.075);
  vec3 b=q-cb; b.xy=rot(b.xy,0.98);
  float body=sdCappedCone(b,0.15,0.1,0.145)-0.006;
  float inner=sdCappedCone(b-vec3(0.0,0.02,0.0),0.15,0.088,0.133);
  float bucket=max(body,-inner);
  float rim=sdTorus(b-vec3(0.0,0.15,0.0),vec2(0.145,0.009));
  bucket=min(bucket,rim);
  float hh=abs(length(vec2(b.x,b.y-0.14))-0.145);
  float hnd2=max(length(vec2(hh,b.z))-0.0055,-b.x*0.0-0.0);
  hnd2=max(hnd2,-b.y+0.12);
  r=opU(r,vec2(bucket,6.0));
  r=opU(r,vec2(hnd2,11.0));
 }
 if(pose==2){
  float pole=sdCap(q,vec3(0.38,0.02,-0.17),vec3(0.27,1.48,-0.17),0.022);
  r=opU(r,vec2(pole,12.0));
  r=opU(r,vec2(sdCap(q,vec3(0.34,0.02,-0.15),vec3(0.55,0.0,-0.15),0.03),11.0));
 }
 return r;
}
float fishD(vec3 p,vec3 pos,vec3 vel){
 vec3 d=p-pos; if(dot(d,d)>0.09) return length(d)-0.28;
 vec3 f=normalize(vel);vec3 sd=normalize(cross(vec3(0,1,0),f));vec3 up=cross(f,sd);
 vec3 q=vec3(dot(d,f),dot(d,up),dot(d,sd))*1.3;
 float body=sdEll(q,vec3(0.125,0.042,0.034));
 body=smin(body,sdEll(q-vec3(-0.115,0.0,0.0),vec3(0.05,0.026,0.02)),0.04);
 float tail=sdEll(q-vec3(-0.19,0.0,0.0),vec3(0.034,0.058,0.0045));
 tail=max(tail,-sdSphere(q-vec3(-0.232,0.0,0.0),0.026));
 float dors=sdEll(q-vec3(-0.01,0.05,0.0),vec3(0.05,0.02,0.004));
 float pec=sdEll(q-vec3(0.04,-0.025,0.034),vec3(0.03,0.012,0.006));
 float pec2=sdEll(q-vec3(0.04,-0.025,-0.034),vec3(0.03,0.012,0.006));
 return min(min(smin(body,tail,0.012),dors),min(pec,pec2))/1.3;
}
void fishLocal(vec3 p,vec3 pos,vec3 vel,out vec3 q){
 vec3 d=p-pos;vec3 f=normalize(vel);vec3 sd=normalize(cross(vec3(0,1,0),f));vec3 up=cross(f,sd);
 q=vec3(dot(d,f),dot(d,up),dot(d,sd))*1.3;}

vec2 mapAll(vec3 p,bool detail){
 vec2 r=vec2(dTerrain(p,detail),1.0);
 float dw=poolWater(p); if(dw<r.x) r=vec2(dw,13.0);
 r=opU(r,person(p,MAINORG,MAINYAW,MAINPOSE,3.0,true));
 r=opU(r,person(p,uNbOrg[0],uNbYaw[0],uNbPose[0],14.0,false));
 r=opU(r,person(p,uNbOrg[1],uNbYaw[1],uNbPose[1],15.0,false));
 r=opU(r,person(p,uNbOrg[2],uNbYaw[2],uNbPose[2],16.0,false));
 for(int i=0;i<6;i++){float d=fishD(p,uFishP[i],uFishV[i]); if(d<r.x) r=vec2(d,7.0);}
 // splash
 vec3 sc=p-LAND;
 if(dot(sc,sc)<0.8){
  float ds=1e5;
  for(int i=0;i<9;i++){
   float fi=float(i);float a=fi*0.7+0.3;float rr=0.06+0.04*mod(fi,3.0);
   vec3 b=vec3(cos(a)*rr,0.0,sin(a)*rr);float hgt=0.12+0.07*mod(fi*1.7,3.0);
   ds=min(ds,sdRC(sc,b,b*1.9+vec3(0.0,hgt,0.0),0.012,0.003));
  }
  for(int i=0;i<14;i++){
   float fi=float(i);float a=fi*1.37;float rr=0.12+0.05*mod(fi,5.0);float hy=0.08+0.17*fract(sin(fi*7.1)*43.0);
   ds=min(ds,length(sc-vec3(cos(a)*rr,hy,sin(a)*rr))-(0.007+0.005*fract(fi*0.37)));
  }
  if(ds<r.x) r=vec2(ds,13.5);
 }
 return r;
}
vec2 mapS(vec3 p){ // shadow map (no tuft detail)
 vec2 r=vec2(dTerrain(p,false),1.0);
 r=opU(r,person(p,MAINORG,MAINYAW,MAINPOSE,3.0,true));
 r=opU(r,person(p,uNbOrg[0],uNbYaw[0],uNbPose[0],14.0,false));
 r=opU(r,person(p,uNbOrg[1],uNbYaw[1],uNbPose[1],15.0,false));
 for(int i=0;i<6;i++){float d=fishD(p,uFishP[i],uFishV[i]); if(d<r.x) r=vec2(d,7.0);}
 return r;
}
float softShadow(vec3 ro,vec3 rd){
 float res=1.0;float t=0.03;
 for(int i=0;i<36;i++){
  vec2 h=mapS(ro+rd*t);
  res=min(res,10.0*h.x/t);
  t+=clamp(h.x,0.03,0.6);
  if(res<0.001||t>14.0)break;
 }
 return clamp(res,0.0,1.0);
}
vec3 calcN(vec3 p,float t){
 float e=0.0007*max(t,1.0);
 vec2 k=vec2(1,-1);
 return normalize(k.xyy*mapAll(p+k.xyy*e,true).x+k.yyx*mapAll(p+k.yyx*e,true).x+k.yxy*mapAll(p+k.yxy*e,true).x+k.xxx*mapAll(p+k.xxx*e,true).x);
}
float calcAO(vec3 p,vec3 n){
 float occ=0.0,sca=1.0;
 for(int i=0;i<4;i++){float h=0.02+0.11*float(i);float d=mapS(p+n*h).x;occ+=(h-d)*sca;sca*=0.8;}
 return clamp(1.0-2.2*occ,0.0,1.0);
}

// ---------------- sky
vec3 sky(vec3 rd){
 float e=rd.y; 
 vec3 hor=vec3(1.0,0.62,0.34); vec3 mid=vec3(0.34,0.48,0.82); vec3 top=vec3(0.05,0.17,0.55);
 vec3 c=mix(hor,mid,smoothstep(0.0,0.22,e)); c=mix(c,top,smoothstep(0.18,0.8,e));
 float sd=max(dot(rd,SUN),0.0);
 c+=SUNCOL*pow(sd,40.0)*0.55+vec3(1.0,0.75,0.45)*pow(sd,220.0)*1.0;
 c+=vec3(1.0,0.9,0.7)*smoothstep(0.99935,0.99975,sd)*6.0;
 // clouds
 if(e>0.015){
  vec2 uv=rd.xz/(e+0.14)*1.4+vec2(3.0,1.0);
  float cl=fbm(uv*1.2);cl=smoothstep(0.44,0.74,cl)*smoothstep(0.015,0.2,e);
  float lit=pow(sd,14.0);
  vec3 cc=mix(vec3(0.55,0.5,0.62),vec3(1.0,0.78,0.55),0.35+lit*0.9);
  cc+=SUNCOL*pow(sd,60.0)*0.8;
  c=mix(c,cc,cl*0.85);
 }
 // distant mountains
 float az=atan(rd.x,rd.z);
 float mt=0.012+0.035*(0.5+0.5*sin(az*5.0+1.0))+0.02*sin(az*13.0)*0.5+0.012*sin(az*29.0);
 float m=smoothstep(mt+0.004,mt-0.002,e);
 vec3 mc=mix(vec3(0.62,0.52,0.60),hor,0.45);
 c=mix(c,mc,m*0.9*smoothstep(-0.05,0.0,e+0.05));
 return c;
}
vec3 fogCol(vec3 rd){
 float sd=max(dot(rd,SUN),0.0);
 return mix(vec3(0.62,0.50,0.50),vec3(1.0,0.70,0.42),pow(sd,14.0))+SUNCOL*pow(sd,24.0)*0.25;
}

// ---------------- local-frame helpers for main character details
vec3 mainLocal(vec3 p){return toLocal(p,MAINORG,MAINYAW);}

vec3 waterShade(vec3 p,vec3 n,vec3 rd,float depthTint){
 vec3 rr=reflect(rd,n); rr.y=abs(rr.y);
 float F=0.03+0.97*pow(1.0-max(dot(n,-rd),0.0),5.0);
 F=clamp(F*1.0+0.12,0.0,1.0);
 vec3 base=mix(vec3(0.06,0.13,0.12),vec3(0.2,0.2,0.1),depthTint);
 return mix(base,sky(rr),F);
}
vec3 riceCol(vec2 xz){
 float s=sOf(xz);float lv=floor(s);float h=hash21(vec2(lv,3.0));
 vec3 g=vec3(0.26,0.46,0.09); vec3 gold=vec3(0.70,0.52,0.14);
 float gm=smoothstep(1.0-uGold-0.05,1.0-uGold+0.05,h);
 return mix(g,gold,gm)*(0.8+0.4*vnoise(xz*3.0));
}


vec3 fishAlbedo(vec3 p){
  float best=1e5;vec3 q=vec3(0.0);
  for(int i=0;i<6;i++){float dd=fishD(p,uFishP[i],uFishV[i]);if(dd<best){best=dd;fishLocal(p,uFishP[i],uFishV[i],q);}}
  float yy=q.y/0.045;
  vec3 back=vec3(0.18,0.22,0.17), side=vec3(0.62,0.66,0.62), belly=vec3(0.92,0.80,0.72);
  vec3 a=mix(belly,side,smoothstep(-0.9,-0.2,yy)); a=mix(a,back,smoothstep(0.1,0.85,yy));
  if(q.x<-0.165||q.y>0.046) a=mix(a,vec3(0.66,0.42,0.34),0.85);
  return a;
}
// fish seen through water surface (refraction)
vec4 underFish(vec3 p,vec3 rd,vec3 n){
  bool near=false;
  for(int i=0;i<6;i++){ if(length(p-uFishP[i])<1.6) near=true; }
  if(!near) return vec4(0.0);
  vec3 r=refract(rd,n,1.0/1.33);
  float t=0.02;
  for(int i=0;i<40;i++){
    vec3 pp=p+r*t; float d=1e5;
    for(int k=0;k<6;k++) d=min(d,fishD(pp,uFishP[k],uFishV[k]));
    if(d<0.003){
      vec3 a=fishAlbedo(pp);
      vec3 c=a*(0.55+0.5*max(dot(vec3(0,1,0),SUN),0.0))*vec3(0.45,0.75,0.62)*exp(-t*1.2)*1.6;
      c+=vec3(0.9,0.75,0.5)*0.12;
      return vec4(c,1.0);
    }
    t+=max(d*0.8,0.006); if(t>1.6)break;
  }
  return vec4(0.0);
}

vec3 shade(vec3 p,vec3 n,vec3 rd,float id,float t,vec2 uv){
 vec3 albedo=vec3(0.5);float spec=0.0,shin=32.0;float sssAmt=0.0;float rimAmt=0.35;bool tl=false;
 vec3 emis=vec3(0.0);float waterK=0.0;bool plant=false;
 vec3 ql=mainLocal(p);
 if(id<1.5){ // terrain
  float s=sOf(p.xz);float lv=floor(s);float fr=s-lv;float g=gH(p.xz);float above=p.y-g;
  float m=smoothstep(0.35,-0.45,poolE(p.xz));
  float tz=p.z-0.9;
  bool plantHit=(above>0.02)&&(tz>0.15)&&(fr<0.84);
  bool riser=!plantHit&&((n.y<0.8)||(fr>0.86&&tz>0.0));
  if(tz<=0.15){
   // bund / foreground
   vec3 gr=mix(vec3(0.16,0.32,0.06),vec3(0.42,0.56,0.14),vnoise(p.xz*vec2(70.0,110.0)))*mix(0.85,1.15,vnoise(p.xz*9.0));
   float dirt=smoothstep(0.52,0.6,fbm(p.xz*1.6+4.0)+0.25*exp(-pow((p.z+0.4)/1.2,2.0)));
   vec3 dc=vec3(0.45,0.3,0.17)*(0.8+0.4*vnoise(p.xz*20.0));
   albedo=mix(gr,dc,dirt*(1.0-clamp(above*6.0,0.0,1.0)));
   float mud=smoothstep(0.1,0.5,m); albedo=mix(albedo,vec3(0.2,0.13,0.08),mud);
   albedo*=0.6+0.8*clamp(above/0.18,0.0,1.0)*0.7+0.2;
   tl=above>0.03;
   albedo=mix(albedo,vec3(0.5,0.68,0.2),0.25*clamp(above/0.1,0.0,1.0));
  } else if(riser){
   vec3 soil=mix(vec3(0.30,0.17,0.09),vec3(0.46,0.28,0.14),fbm3(p.xz*vec2(2.0,6.0)+p.y*8.0));
   albedo=soil;
   float grass=smoothstep(0.76,0.95,fr)*(0.5+0.8*vnoise(vec2(p.x*14.0,p.y*30.0)));
   albedo=mix(albedo,vec3(0.2,0.4,0.08),clamp(grass,0.0,1.0));
   albedo*=0.9+0.2*hash21(floor(p.xz*30.0));
  } else {
   if(above>0.025){
     // plant geometry
     vec3 rc=riceCol(p.xz); float k=clamp(above/0.26,0.0,1.0);
     albedo=rc*(0.75+0.9*k); tl=true; rimAmt=0.6; plant=true;
   } else {
     float cov=clamp(riceH(p.xz)/0.18,0.0,1.0);
     float distF=smoothstep(8.0,22.0,t);
     vec3 nn=n; float foam=0.0;
     for(int i=0;i<6;i++){vec2 rp=p.xz-uFishP[i].xz; float rr=length(rp)+1e-4; float ring=sin(rr*75.0)*exp(-rr*4.5)*smoothstep(0.03,0.09,rr); nn.xz+=rp/rr*ring*0.22; foam+=smoothstep(0.012,0.0,abs(rr-0.11))*exp(-rr*3.0);}
     nn=normalize(nn);
     vec3 w=waterShade(p,nn,rd,0.3)+vec3(1.0,0.92,0.8)*foam*0.5;
     {vec4 uf=underFish(p,rd,nn); float F=0.03+0.97*pow(1.0-max(dot(nn,-rd),0.0),5.0); w=mix(w,uf.rgb,uf.a*(1.0-clamp(F*1.2,0.0,0.8)));}
     vec3 rc=riceCol(p.xz)*(0.45+0.8*cov);
     float mixk=mix(cov*0.9,0.55+0.3*cov,distF);
     vec3 col=mix(w,rc,mixk);
     // backlit translucency of rice
     float bl=pow(max(dot(rd,SUN),0.0),2.0);
     col+=riceCol(p.xz)*SUNCOL*bl*1.4*mixk*0.9;
     return col;
   }
  }
 } else if(id<2.5){ // skin
  albedo=vec3(0.50,0.29,0.17);
  float yy2=ql.y-1.586-12.0*ql.z*ql.z; float lipB=smoothstep(0.013,0.006,abs(yy2))*step(0.11,ql.x)*step(abs(ql.z),0.05);
  albedo=mix(albedo,vec3(0.50,0.22,0.17),lipB*0.9);
  float lipL=smoothstep(0.0035,0.0008,abs(yy2-0.001))*step(0.11,ql.x)*step(abs(ql.z),0.05);
  albedo=mix(albedo,vec3(0.16,0.05,0.04),lipL);
  float brow=smoothstep(0.014,0.005,abs(ql.y-1.712-0.22*max(abs(ql.z)-0.025,0.0)))*step(0.1,ql.x)*step(abs(ql.z),0.085)*step(0.02,abs(ql.z));
  albedo=mix(albedo,vec3(0.04,0.025,0.02),brow);
  float stub=smoothstep(1.62,1.52,ql.y)*step(0.0,ql.x)*step(1.5,ql.y);
  albedo=mix(albedo,albedo*0.62,stub*vnoise(p.xy*200.0+p.z*150.0)*0.7);
  float must=smoothstep(0.012,0.004,abs(ql.y-1.607))*step(0.13,ql.x)*step(abs(ql.z),0.05);
  albedo=mix(albedo,vec3(0.05,0.03,0.025),must*0.85);
  // mud on legs/feet
  float mud=smoothstep(0.34,0.1,ql.y)*smoothstep(0.35,0.8,fbm(p.xz*30.0+p.y*25.0));
  albedo=mix(albedo,vec3(0.2,0.13,0.08),mud*0.8);
  // cheek warmth
  albedo+=vec3(0.07,0.0,0.0)*smoothstep(0.07,0.0,length(ql-vec3(0.13,1.635,-0.07)));
  // hair near ears
  float hair=smoothstep(1.7,1.76,ql.y)+smoothstep(-0.02,-0.08,ql.x)*step(1.6,ql.y);
  albedo=mix(albedo,vec3(0.03,0.025,0.025),clamp(hair,0.0,1.0)*step(1.62,ql.y));
  spec=0.18;shin=24.0;sssAmt=0.7;
 } else if(id<3.5){ albedo=vec3(0.18,0.32,0.50);
  float w=vnoise(vec2(p.y*70.0,(p.x+p.z)*70.0));albedo*=0.88+0.2*w;
  float fold=smoothstep(0.45,0.55,vnoise(vec2(p.y*18.0+p.x*5.0,p.z*14.0)))*0.35; albedo*=1.0-fold;
  float wear=fbm3(p.xz*14.0+p.y*10.0);albedo=mix(albedo,vec3(0.34,0.40,0.44),smoothstep(0.55,0.8,wear)*0.5);
  float mud=smoothstep(1.12,0.95,ql.y)*smoothstep(0.4,0.8,fbm(p.xz*18.0)); albedo=mix(albedo,vec3(0.22,0.17,0.12),mud*0.6);
  sssAmt=0.15; rimAmt=0.5;
 } else if(id<4.5){ albedo=vec3(0.16,0.11,0.09);
  float band=smoothstep(0.012,0.0,abs(ql.y-1.075)-0.04); albedo=mix(albedo,vec3(0.50,0.20,0.08)*(0.85+0.3*vnoise(p.xy*70.0)),band);
  albedo*=0.85+0.3*vnoise(vec2(p.y*60.0,p.x*60.0+p.z*60.0));
  float mud=smoothstep(0.8,0.5,ql.y)*smoothstep(0.35,0.75,fbm(p.xy*14.0+p.z*14.0));albedo=mix(albedo,vec3(0.28,0.2,0.12),mud*0.7);
  rimAmt=0.4;
 } else if(id<5.5){ // hat
  vec3 hq=ql-vec3(0.05,1.865,0.0); hq.xy=rot(hq.xy,-0.07);
  float rad=length(hq.xz); float ang=atan(hq.z,hq.x);
  float ring=0.5+0.5*sin(rad*190.0);float spoke=0.5+0.5*sin(ang*70.0+rad*8.0);
  vec3 s1=vec3(0.86,0.66,0.30),s2=vec3(0.62,0.42,0.16);
  albedo=mix(s2,s1,ring*0.6+spoke*0.5);
  albedo*=0.9+0.2*vnoise(vec2(ang*30.0,rad*80.0));
  tl=true; sssAmt=0.5; rimAmt=0.8;
 } else if(id<6.5){ albedo=vec3(0.72,0.07,0.06);spec=0.5;shin=60.0;rimAmt=0.7;
  vec3 b=ql-vec3(0.50,1.335,-0.075);b.xy=rot(b.xy,0.98);
  float inside=step(0.0,dot(n,-rd)*0.0+ -1.0);
  if(length(b.xz)<0.14 && b.y>0.12) albedo=vec3(0.2,0.02,0.02);
 } else if(id<7.5){ // fish
  float best=1e5;vec3 q=vec3(0.0);
  for(int i=0;i<6;i++){float dd=fishD(p,uFishP[i],uFishV[i]);if(dd<best){best=dd;fishLocal(p,uFishP[i],uFishV[i],q);}}
  float yy=q.y/0.045;
  vec3 back=vec3(0.18,0.22,0.17), side=vec3(0.62,0.66,0.62), belly=vec3(0.92,0.80,0.72);
  albedo=mix(belly,side,smoothstep(-0.9,-0.2,yy)); albedo=mix(albedo,back,smoothstep(0.1,0.85,yy));
  float band=smoothstep(0.55,0.75,sin(q.x*70.0)*0.5+0.5)*smoothstep(-0.3,0.4,yy);
  albedo=mix(albedo,albedo*0.7,band*0.5);
  float scale=0.92+0.1*vnoise(vec2(q.x*160.0,q.y*160.0+q.z*40.0)); albedo*=scale;
  if(q.x<-0.165||q.y>0.046) albedo=mix(albedo,vec3(0.66,0.42,0.34),0.85);
  float eyeD=length(vec3(q.x-0.092,q.y-0.01,abs(q.z)-0.027));
  if(eyeD<0.011) albedo=mix(vec3(0.95,0.93,0.88),vec3(0.02),smoothstep(0.007,0.005,eyeD));
  spec=0.9;shin=90.0;rimAmt=0.8;
 } else if(id<8.5){ // eye
  float zs=ql.z<0.0?-1.0:1.0; vec3 cen=vec3(0.148,1.672,0.05*zs);
  vec3 dn=normalize(ql-cen);
  float ang=acos(clamp(dn.x,-1.0,1.0));
  albedo=vec3(0.95,0.93,0.89);
  albedo=mix(albedo,vec3(0.30,0.16,0.07),smoothstep(0.66,0.60,ang));
  albedo=mix(albedo,vec3(0.02,0.012,0.01),smoothstep(0.34,0.29,ang));
  albedo=mix(albedo,vec3(0.45,0.26,0.15),smoothstep(0.40,0.55,dn.y)*0.9);
  albedo=mix(albedo,vec3(0.42,0.24,0.14),smoothstep(-0.55,-0.75,dn.y)*0.6);
  float hl=smoothstep(0.93,0.97,dot(dn,normalize(vec3(0.55,0.5,-0.65*zs-0.0))));
  albedo=mix(albedo,vec3(1.0),hl);
  spec=0.8;shin=120.0;rimAmt=0.05;
 } else if(id<10.5){ albedo=vec3(0.55,0.2,0.08)*(0.85+0.3*vnoise(p.xy*80.0));rimAmt=0.4;
 } else if(id<11.5){ albedo=vec3(0.55,0.56,0.6);spec=0.8;shin=60.0;
 } else if(id<12.5){ albedo=vec3(0.45,0.3,0.16)*(0.85+0.3*vnoise(vec2(p.y*40.0,p.x*200.0)));
 } else if(id<13.2){ // pool water
  vec3 nn=n; vec2 rp=p.xz-LAND.xz; float rr=length(rp);
  float ring=sin(rr*55.0-0.0)*exp(-rr*2.2)*smoothstep(0.0,0.1,rr);
  nn.xz+=normalize(rp+1e-5)*ring*0.12;
  nn.xz+=vec2(vnoise(p.xz*18.0)-0.5,vnoise(p.xz*18.0+9.0)-0.5)*0.06;
  nn=normalize(nn);
  vec3 col=waterShade(p,nn,rd,0.0);
  float edge=smoothstep(0.0,0.12,-(gH(p.xz)+0.1)); // shallow near bank
  col=mix(vec3(0.3,0.25,0.12),col,clamp(edge*2.5+0.35,0.0,1.0));
  {vec4 uf=underFish(p,rd,nn); float F=0.03+0.97*pow(1.0-max(dot(nn,-rd),0.0),5.0); col=mix(col,uf.rgb,uf.a*(1.0-clamp(F*1.2,0.0,0.8)));}
  float foam=smoothstep(0.55,0.0,rr)*0.0+smoothstep(0.012,0.0,abs(rr-0.12-0.0))*0.5+smoothstep(0.012,0.0,abs(rr-0.27))*0.35+smoothstep(0.012,0.0,abs(rr-0.45))*0.2;
  col+=vec3(1.0,0.95,0.88)*foam*0.6;
  return col;
 } else { // splash / droplets
  vec3 rr=reflect(rd,n);
  float F=0.15+0.85*pow(1.0-max(dot(n,-rd),0.0),3.0);
  vec3 c=mix(vec3(0.75,0.85,0.9),sky(rr),F);
  c+=SUNCOL*pow(max(dot(rr,SUN),0.0),30.0)*2.0;
  return c*1.05;
 }
 // ---------- lighting
 float sh=softShadow(p+n*0.015,SUN);
 float ao=calcAO(p,n);
 float ndl=dot(n,SUN);
 float dif=max(ndl,0.0);
 if(tl){ dif=max((ndl+0.35)/1.35,0.0)+0.35*max(-ndl,0.0)*0.6; }
 vec3 sss=vec3(0.0);
 if(sssAmt>0.0){ float w=max((ndl+0.55)/1.55,0.0); dif=mix(dif,w,sssAmt); sss=vec3(0.9,0.28,0.12)*sssAmt*pow(clamp(1.0-abs(ndl),0.0,1.0),2.0)*0.25*sh; }
 vec3 amb=mix(vec3(0.45,0.30,0.18)*0.55,vec3(0.38,0.5,0.82)*0.85,n.y*0.5+0.5);
 vec3 fill=vec3(0.65,0.62,0.7)*0.40*max(dot(n,-rd),0.0);
 vec3 key=SUNCOL*3.3*dif*sh;
 vec3 col=albedo*(key+(amb+fill)*ao)+albedo*sss;
 vec3 hv=normalize(SUN-rd);
 float sp=pow(max(dot(n,hv),0.0),shin)*spec*sh*dif;
 col+=SUNCOL*sp*4.0;
 // rim light from sun behind
 float rim=pow(1.0-max(dot(n,-rd),0.0),3.0)*rimAmt;
 col+=SUNCOL*rim*(0.6*sh+0.2)*max(dot(n,SUN)*0.5+0.5,0.0)*1.2*ao;
 if(plant){ float tr=pow(max(dot(rd,SUN),0.0),3.0); col+=albedo*vec3(0.9,1.0,0.45)*SUNCOL*tr*2.0*(0.5+0.5*sh)+albedo*vec3(0.25,0.3,0.2)*0.8; }
 if(id<2.5&&ql.y>1.5){ col+=albedo*vec3(1.0,0.8,0.68)*0.55*max(dot(n,-rd),0.0)*ao; }
 // generic env spec for glossy
 if(spec>0.0){vec3 rr=reflect(rd,n);col+=sky(rr)*spec*0.25*pow(1.0-max(dot(n,-rd),0.0),3.0);}
 return col;
}

vec3 render(vec2 fc){
 vec2 uv=(2.0*fc-uRes)/uRes.y;
 vec3 ro=uCamPos;vec3 fw=normalize(uCamTarget-ro);vec3 rt=normalize(cross(vec3(0,1,0),fw));vec3 up=cross(fw,rt);
 vec3 rd=normalize(fw+uv.x*rt*uFov+uv.y*up*uFov);
 float t=0.0;float id=0.0;bool hit=false;
 for(int i=0;i<260;i++){
  vec3 pp=ro+rd*t;
  vec2 h=mapAll(pp,true);
  if(h.x<0.0006*t+0.0003){hit=true;id=h.y;break;}
  t+=h.x*0.9;
  if(t>420.0)break;
 }
 vec3 col;
 if(hit){
  vec3 p=ro+rd*t;vec3 n=calcN(p,t);
  if(id>=2.5&&id<5.5||id==5.0){ if(dot(n,rd)>0.0) n=-n; }
  col=shade(p,n,rd,id,t,uv);
  float fogA=1.0-exp(-t*0.0042*uWideFog);
  col=mix(col,fogCol(rd),fogA*0.92);
  col+=SUNCOL*pow(max(dot(rd,SUN),0.0),24.0)*fogA*0.35;
 } else {
  col=sky(rd);
 }
 return col;
}
void main(){
 gCam=uCamPos;
 SUN=normalize(uSun);MAINORG=uMainOrg;MAINYAW=uMainYaw;MAINPOSE=uMainPose;
 vec3 acc=vec3(0.0);
 float fs=float(uSS);
 for(int j=0;j<4;j++){for(int i=0;i<4;i++){
  if(i>=uSS||j>=uSS) continue;
  vec2 o=(vec2(float(i),float(j))+0.5)/fs-0.5;
  acc+=render(gl_FragCoord.xy+o);
 }}
 vec3 col=acc/(fs*fs);
 col=(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
 col=pow(clamp(col,0.0,1.0),vec3(1.0/2.2));
 fragColor=vec4(col,1.0);
}
