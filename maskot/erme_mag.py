"""A KUK érme domborművei: magasságtérképek (−1…1 → N×N, .npy) az erme_blender.py-hoz.
Futtatás: python erme_mag.py MAPPA [pB kB …]   (alap: a választott oldalak; numpy, Pillow kell)
pA/pB/pC: Lexi mellképe oldalról, félprofilból, szemből (erme_mell.json.gz: az app 3D modelljéből kimentve); kA/kB/kC: leveles, ceruzás, koszorús K."""
import gzip,json,math,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
N=900;S=sys.argv[1]
rng=np.random.default_rng(4)
def blur(a,r):
    k=int(3*r)+1;x=np.arange(-k,k+1);g=np.exp(-x*x/2/r/r);g/=g.sum()
    f=np.fft.rfft(np.r_[g[k:],np.zeros(N-len(g)),g[:k]])
    a=np.fft.irfft(np.fft.rfft(a,axis=0)*f[:,None],N,axis=0);return np.fft.irfft(np.fft.rfft(a,axis=1)*f[None],N,axis=1)
def poisson(gx,gy):
    d=np.diff(gx,axis=1,prepend=0)+np.diff(gy,axis=0,prepend=0);F=np.fft.fft2(d);w=2*np.pi*np.fft.fftfreq(N);L=(2*np.cos(w)-2)[None]+(2*np.cos(w)-2)[:,None];L[0,0]=1;F[0,0]=0;return np.real(np.fft.ifft2(F/L))
Y,X=np.mgrid[0:N,0:N];X=(X+.5)/N*2-1;Y=1-(Y+.5)/N*2
def lic(vx,vy,l=16):
    z=rng.standard_normal((N,N));z=blur(z,1.3);o=np.zeros((N,N));
    for s in(1,-1):
        px,py=np.mgrid[0:N,0:N][1].astype(float),np.mgrid[0:N,0:N][0].astype(float)
        for _ in range(l):
            i,j=np.clip(py,0,N-1).astype(int),np.clip(px,0,N-1).astype(int);o+=z[i,j];px+=s*vx[i,j];py-=s*vy[i,j]
    return o/o.std()
KAT={}
def katg(i):
    if i in(1,3,4,6,7):return"szem"
    if i in(10,15):return"pup"
    if i in(11,12,16,17):return"feny"
    if i in(9,14,8,13):return"szg"
    if i in(18,19,20,21):return"cer"
    if i==23:return"szaj"
    if i in(25,27):return"lyuk"
    if i in(35,36):return"szo"
    if i==24:return"fog"
    if i==22:return"fej"
    if i==58:return"test"
    return None
def raszter(tri,z0=-9):
    D=np.full((N,N),z0,float)
    P=tri.copy();P[...,0]=(P[...,0]+1)/2*N-.5;P[...,1]=(1-P[...,1])/2*N-.5
    for a,b,c in P:
        x0,x1=max(0,int(min(a[0],b[0],c[0]))),min(N-1,int(max(a[0],b[0],c[0]))+1);y0,y1=max(0,int(min(a[1],b[1],c[1]))),min(N-1,int(max(a[1],b[1],c[1]))+1)
        d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if x1<x0 or y1<y0 or abs(d)<1e-9:continue
        yy,xx=np.mgrid[y0:y1+1,x0:x1+1];u=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/d;v=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/d;w=1-u-v;m=(u>=-.001)&(v>=-.001)&(w>=-.001);z=u*a[2]+v*b[2]+w*c[2];r=D[y0:y1+1,x0:x1+1];r[m]=np.maximum(r[m],z[m])
    return D
def portre(yaw,M,kx,ky,nev):
    ox0=0;l=json.load(gzip.open(str(__import__("pathlib").Path(__file__).parent/"erme_mell.json.gz")));c,s=math.cos(math.radians(yaw)),math.sin(math.radians(yaw));cs={}
    for i,x in enumerate(l):
        k=katg(i)
        if not k:continue
        p=np.array(x["pos"]).reshape(-1,3)
        if k=="szo":p=p-np.array([0,.13,0])
        if k=="szo":p=p+np.array([0,0,.12])
        q=np.stack([(p[:,0]*c+p[:,2]*s-kx)*M,(p[:,1]-ky)*M,(p[:,2]*c-p[:,0]*s)*M],1);t=q[np.array(x["idx"]).reshape(-1,3)]
        n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);cs.setdefault(k,[]).append(t[n[:,2]>0] if k in("fej","test","szg") else t)
    D={k:raszter(np.concatenate(v)) for k,v in cs.items()}
    vag=Y>-.47-.15*np.cos((X-ox0)*3.4);D["test"]=np.where(vag,D["test"],-9);D["fej"]=np.where(vag,D["fej"],-9);alap=np.maximum(np.maximum(D["fej"],D["test"]),D["szg"]);benn=alap>-8
    lat=lambda k,t=.02:(D[k]>alap-t)&(D[k]>-8)            # ami elölről látszik
    kor=X**2+Y**2<.735**2
    lap=np.where(benn,alap,0);gx,gy=np.diff(lap,axis=1,append=0)*N/2,np.diff(lap,axis=0,append=0)*N/2
    be=benn&np.roll(benn,-1,1)&np.roll(benn,-1,0);gx*=be;gy*=be
    g=np.hypot(gx,gy)+1e-9;f=.34*np.minimum(1,(1/(1+g/.9)));h=poisson(gx*f,gy*f)*2/N
    kul=~benn;h-=np.median(h[kul]) if kul.any() else h.min();hb=h[benn];lo=np.percentile(hb,2);h=np.where(benn,.03+np.maximum(0,h-lo)*.75,0)
    # vésett szőr: a fejen az arcból kifelé, a testen lefelé
    ox=(-kx+1.05*s)*M;oy=(-.25-ky)*M;fx,fy=X-ox,Y-oy;r=np.hypot(fx,fy)+.05;vx,vy=fx/r,fy/r-.35-.8*(D["test"]>D["fej"]);q=np.hypot(vx,vy)+1e-6;sz=lic(vx/q,vy/q,9)
    sm=np.maximum(blur(((alap==D["fej"])|(alap==D["test"])).astype(float),4)*2-1,0);tar=blur(lat("szaj",.05).astype(float)+lat("lyuk",.05),16);sm*=np.clip(1-tar*5,0,1)
    h+=sz*.0007*sm*np.clip(r/.35,.25,1)
    keskeny=blur(benn.astype(float),2.2);h*=np.clip(keskeny*2-.6,0,1)
    d=lambda k,r,t=.05:blur(lat(k,t).astype(float),r)
    h-=d("szaj",2.2)*.034;h-=d("lyuk",2.5)*.03;h+=np.sqrt(np.clip(d("szo",3),0,1))*.026
    p=lat("pup",.06);fe=lat("feny",.08);h-=blur((p&~fe).astype(float),2)*.045;h+=blur(fe.astype(float),2)*.008;h+=d("fog",1.6)*.012
    # a szemüveg és a ceruza a felszín fölé emelkedik, a peremükön túl is
    sg=(D["szem"]>-8)&(D["szem"]>np.where(benn,alap,-9)-.03);h+=np.sqrt(np.clip(blur(sg.astype(float),1.7),0,1))*.03
    ce=(D["cer"]>-8)&(D["cer"]>np.where(benn,alap,-9));cb=np.sqrt(np.clip(blur(ce.astype(float),3)*2-.75,0,1.2));h=np.maximum(h,cb*.055)
    ny=np.clip((.735-np.hypot(X,Y))/.05,0,1);h*=ny
    np.save(f"{S}/{nev}.npy",h);print(nev,round(h.max(),3),round(h.mean(),3))
def emb(mask,r,mag):
    a=np.clip(blur(mask,r)*2-1,0,1);return mag*np.clip(1-(1-a)**2,0,1)**.7
def kep(f,ss=2):
    im=Image.new("L",(N*ss,N*ss));d=ImageDraw.Draw(im);q=lambda x,y:((x+1)/2*N*ss,(1-y)/2*N*ss);f(d,q,N*ss/2);return np.asarray(im.resize((N,N),Image.LANCZOS),float)/255
def rud(x0,y0,x1,y1,v):
    def f(d,q,m):
        a,b=q(x0,y0),q(x1,y1);d.line([a,b],fill=255,width=int(2*v*m))
        for p in(a,b):d.ellipse([p[0]-v*m,p[1]-v*m,p[0]+v*m,p[1]+v*m],fill=255)
    return kep(f)
bez=lambda p,n=60:[tuple(sum(c*(q[i]) for c,q in zip(((1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3),p)) for i in(0,1)) for t in np.linspace(0,1,n)]
poly=lambda pts:kep(lambda d,q,m:d.polygon([q(*p) for p in pts],fill=255))
def level(x0,y0,x1,y1,sz=.42):
    dx,dy=x1-x0,y1-y0;nx,ny=-dy*sz,dx*sz
    return poly(bez([(x0,y0),(x0+dx*.2+nx,y0+dy*.2+ny),(x0+dx*.7+nx,y0+dy*.7+ny),(x1,y1)])+bez([(x1,y1),(x0+dx*.7-nx,y0+dy*.7-ny),(x0+dx*.2-nx,y0+dy*.2-ny),(x0,y0)])),rud(x0+dx*.05,y0+dy*.05,x0+dx*.93,y0+dy*.93,.007)
def k_level():
    T,H=(-.16,-.03),(.56,.64);ff=bez([T,(T[0]-.07,T[1]+.38),(H[0]-.39,H[1]+.03),H]);al=bez([H,(H[0]+.07,H[1]-.42),(T[0]+.23,T[1]-.03),T])
    er=bez([T,(.02,.2),(.25,.42),(.5,.6)]);h=emb(rud(-.42,-.54,-.42,.54,.1),6,.06);h=np.maximum(h,emb(rud(-.1,-.15,.43,-.56,.095),6,.06))
    lv=emb(poly(ff+al),7,.062)
    v=kep(lambda d,q,m:[d.line([q(*p) for p in er],fill=255,width=int(.022*m))]+[d.line([q(*er[i]),q(er[i][0]+a,er[i][1]+b)],fill=255,width=int(.009*m)) for i in(14,24,34,44) for a,b in((-.01,.17-.002*i),(.17-.002*i,-.0))])
    return np.maximum(h,lv-blur(v,1.4)*.03*(lv>.02))
def k_ceruza():
    w=.115;h=emb(poly([(-.42-w,.38),(-.42+w,.38),(-.42+w,-.36),(-.42-w,-.36)]),6,.06)
    test=poly([(-.42-w,.36),(-.42+w,.36),(-.42+w,-.34),(-.42-w,-.34)]);h=.048*blur(test,2.5)+.016*blur(poly([(-.42-w*.42,.36),(-.42+w*.42,.36),(-.42+w*.42,-.34),(-.42-w*.42,-.34)]),2)   # hatszögletű test: középső lap magasabb
    h=np.maximum(h,emb(poly([(-.42-w,-.355),(-.42+w,-.355),(-.42,-.66)]),5,.05));h=np.maximum(h,.066*blur(poly([(-.42-.042,-.548),(-.42+.042,-.548),(-.42,-.665)]),1.6))
    for k in range(3):h=np.maximum(h,emb(rud(-.42-w*.9,.395+k*.032,-.42+w*.9,.395+k*.032,.014),2,.062))
    h=np.maximum(h,emb(poly([(-.42-w,.485),(-.42+w,.485),(-.42+w,.57),(-.42+w*.5,.62),(-.42-w*.5,.62),(-.42-w,.57)]),6,.062))
    h=np.maximum(h,emb(rud(-.21,-.05,.42,.54,.1),6,.06));return np.maximum(h,emb(rud(-.04,.1,.44,-.55,.1),6,.058))
def k_koszoru():
    h=np.zeros((N,N));m=.62;P=lambda a,b,c,d,v:rud(a*m+.0,b*m+.04,c*m+.0,d*m+.04,v*m)
    h=emb(P(-.36,-.5,-.36,.5,.115),6,.062);h=np.maximum(h,emb(P(-.18,.02,.4,.5,.11),6,.06));h=np.maximum(h,emb(P(-.0,.1,.42,-.5,.11),6,.058))
    for s in(1,-1):
        for i in range(9):
            a=math.radians(-90+s*(14+i*15.5));r=.62;x,y=r*math.cos(a),r*math.sin(a);t=a+s*math.pi/2
            for o,e in((.55,.0),(-.5,.0)):
                b=t+s*o*-1;L=.15-.006*i;lv,er=level(x,y,x+L*math.cos(b),y+L*math.sin(b),.36);z=emb(lv,3,.036);h=np.maximum(h,z-blur(er,1)*.014*(z>.01))
        iv=[(.62*math.cos(math.radians(-90+s*g)),.62*math.sin(math.radians(-90+s*g))) for g in range(4,146,3)];h=np.maximum(h,.022*blur(kep(lambda d,q,m:d.line([q(*p) for p in iv],fill=255,width=int(.02*m))),1.5))
    return h
F={"pA":lambda:portre(-52,.49,.0,-.1,"pA"),"pB":lambda:portre(-27,.5,.02,-.1,"pB"),"pC":lambda:portre(0,.51,0,-.1,"pC")}
for n in sys.argv[2:] or ['kB','pB']:
    if n in F:F[n]()
    else:
        h={"kA":k_level,"kB":k_ceruza,"kC":k_koszoru}[n]();z={"kA":.86,"kB":.86,"kC":1}[n];m=int(N*z)//2*2;o=np.zeros((N,N));q=(N-m)//2;o[q:q+m,q:q+m]=np.asarray(Image.fromarray(h.astype("f4")).resize((m,m),Image.LANCZOS));np.save(f"{S}/{n}.npy",np.maximum(o,0));print(n)
