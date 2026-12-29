"""TU: procedural rigged GLB. Y up, faces +Z, character's left = +X. Needs numpy, scikit-image, pillow."""
import io, json, struct, numpy as np
from skimage import measure
from PIL import Image
rng=np.random.default_rng(11); V=lambda *a:np.array(a,float)

def ell(p,c,r):
    r=V(*r); q=(p-V(*c))/r; k0=np.linalg.norm(q,axis=-1); k1=np.linalg.norm(q/r,axis=-1)
    return k0*(k0-1)/np.maximum(k1,1e-9)
def cone(p,a,b,ra,rb):
    a,b=V(*a),V(*b); ab=b-a; t=np.clip(((p-a)@ab)/(ab@ab),0,1)
    return np.linalg.norm(p-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def noise(p,f):
    x,y,z=(p[...,i]*f for i in range(3))
    return (np.sin(x+1.7*np.sin(y*1.3))*np.sin(y*.9+np.sin(z*1.9))*np.sin(z*1.1+np.sin(x*.7)))
def mesh(f,lo,hi,step):
    ax=[np.arange(l,h+step,step) for l,h in zip(lo,hi)]
    Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij'); vol=np.empty([len(a) for a in ax],np.float32)
    for i,x in enumerate(ax[0]): vol[i]=f(np.stack([np.full_like(Y,x),Y,Z],-1))
    v,t,_,_=measure.marching_cubes(vol,0.0,spacing=(step,)*3); v+=V(*lo); t=t.astype(np.int64)
    tri=v[t]
    if np.einsum('ij,ij->i',tri[:,0],np.cross(tri[:,1],tri[:,2])).sum()<0: t=t[:,::-1]
    return v,t

# ---- skeleton
J={'Hips':(None,(0,1.46,0)),'Spine':('Hips',(0,1.72,-.01)),'Chest':('Spine',(0,2.02,-.02)),
   'Neck':('Chest',(0,2.36,-.02)),'Head':('Neck',(0,2.52,.01))}
ARMS={'Right':[(-.25,2.26,-.02),(-.36,1.78,-.03),(-.41,1.32,.01),(-.43,1.14,.03)],
      'Left':[(.25,2.26,-.01),(.35,1.78,0),(.39,1.32,.05),(.405,1.14,.07)],
      'Long':[(.24,2.33,-.09),(.57,1.55,-.11),(.68,.72,-.02),(.71,.46,0)]}
for n,(s,e,w,h) in ARMS.items():
    J[n+'UpperArm']=('Chest',s); J[n+'LowerArm']=(n+'UpperArm',e); J[n+'Hand']=(n+'LowerArm',w)
for n,sx in (('Right',-1),('Left',1)):
    J[n+'UpperLeg']=('Hips',(sx*.12,1.43,0)); J[n+'LowerLeg']=(n+'UpperLeg',(sx*.15,.78,.015)); J[n+'Foot']=(n+'LowerLeg',(sx*.17,.14,-.01))
names=list(J); pos={n:V(*J[n][1]) for n in names}

parts=[]  # (verts,tris,material,colour,[(bone,a,b)])
def seg(n,end): return (n,pos[n],V(*end))
torso_b=[seg('Hips',pos['Spine']),seg('Spine',pos['Chest']),seg('Chest',pos['Neck'])]
def add(f,lo,hi,step,mat,col,bones):
    v,t=mesh(f,lo,hi,step); parts.append((v,t,mat,V(*col),bones))

# ---- head (bald): gaunt skull, sunken sockets, wide grin
def head(p):
    d=ell(p,(0,2.665,-.005),(.105,.135,.12))
    d=smin(d,ell(p,(0,2.565,.035),(.068,.085,.075)),.04)
    d=smin(d,cone(p,(0,2.33,-.035),(0,2.55,-.005),.046,.04),.03)
    for s in (-1,1):
        d=smin(d,ell(p,(s*.066,2.607,.07),(.028,.018,.026)),.018)      # cheekbone
        d=smax(d,-ell(p,(s*.058,2.578,.102),(.023,.034,.028)),.022)    # hollow cheek
        d=smin(d,cone(p,(s*.012,2.668,.106),(s*.078,2.685,.083),.014,.009),.014)  # brow
        d=smax(d,-ell(p,(s*.041,2.645,.112),(.029,.022,.042)),.009)    # socket
        d=smin(d,ell(p,(s*.108,2.64,-.015),(.012,.034,.022)),.008)     # ear
        d=smin(d,cone(p,(s*.02,2.335,.015),(s*.062,2.56,-.005),.009,.008),.02)  # neck tendon
    d=smin(d,cone(p,(0,2.655,.108),(0,2.603,.128),.008,.013),.01)
    x,y,z=p[...,0],p[...,1],p[...,2]
    my=2.556+7.5*x*x                       # upturned smile curve
    slit=np.maximum.reduce([np.abs(y-my)-.017*np.clip(1-(x/.077)**2,0,1),np.abs(x)-.077,.062-z])
    d=smax(d,-slit,.004)
    return d+.0013*noise(p,190)+.0008*noise(p,430)
add(head,(-.14,2.31,-.15),(.14,2.82,.16),.0048,'skin',(.19,.17,.17),[seg('Neck',pos['Head']),seg('Head',(0,2.82,0)),seg('Chest',pos['Neck'])])
hb=[seg('Head',(0,2.82,0))]
def eyes(p): return np.minimum(*[ell(p,(s*.041,2.645,.083),(.026,.02,.014)) for s in (-1,1)])
add(eyes,(-.08,2.61,.06),(.08,2.68,.11),.003,'void',(.002,.001,.001),hb)
def mouth(p): return ell(p,(0,2.575,.055),(.072,.038,.024))
add(mouth,(-.08,2.53,.02),(.08,2.62,.09),.004,'void',(.012,.002,.002),hb)
def teeth(p):
    d=np.full(p.shape[:-1],1.0)
    for x in np.linspace(-.063,.063,15):
        my=2.556+7.5*x*x; k=max(.25,1-(x/.077)**2); z=.103-5.5*x*x
        for s in (1,-1): d=np.minimum(d,cone(p,(x,my+s*.016*k,z-.006),(x,my+s*.002,z),.0038,.0014))
    return d
add(teeth,(-.075,2.52,.06),(.075,2.62,.115),.0022,'teeth',(.13,.10,.065),hb)

# ---- gaunt chest, shirt, legs, boots
def chest(p):
    d=ell(p,(0,2.14,-.02),(.165,.23,.095))
    d=smin(d,cone(p,(0,2.3,-.035),(0,2.4,-.02),.075,.044),.05)
    for s in (-1,1): d=smin(d,cone(p,(s*.015,2.31,.055),(s*.19,2.34,.0),.011,.014),.02)
    for y in (2.245,2.21,2.175): d=smin(d,cone(p,(-.075,y+.008,.062),(.075,y+.008,.062),.005,.005),.018)
    return d+.001*noise(p,160)
add(chest,(-.25,1.9,-.14),(.25,2.43,.12),.009,'skin',(.17,.155,.155),torso_b)
def shirt(p):
    d=smin(ell(p,(0,1.98,-.01),(.155,.30,.108)),cone(p,(0,1.45,0),(0,1.85,-.01),.12,.105),.08)
    vee=np.maximum(np.abs(p[...,0])-(p[...,1]-2.0)*.42,.0-p[...,2])
    return smax(d,-vee,.008)+.003*noise(p,45)
add(shirt,(-.2,1.4,-.14),(.2,2.3,.13),.012,'cloth',(.016,.014,.015),torso_b)
for n,s in (('Right',-1),('Left',1)):
    h,k,a=pos[n+'UpperLeg'],pos[n+'LowerLeg'],pos[n+'Foot']
    bones=[seg('Hips',pos['Spine']),seg(n+'UpperLeg',k),seg(n+'LowerLeg',a),seg(n+'Foot',(a[0],.04,.2))]
    def leg(p,h=h,k=k,a=a): return smin(cone(p,h,k,.092,.052),cone(p,k,a,.056,.043),.025)+.003*noise(p,55)
    add(leg,(s*.15-.14,.1,-.12),(s*.15+.14,1.53,.12),.012,'cloth',(.012,.011,.012),bones)
    def boot(p,a=a,s=s):
        d=smin(cone(p,(a[0],.29,-.01),(a[0],.09,-.01),.056,.064),cone(p,(a[0],.065,-.01),(a[0]+s*.025,.052,.19),.067,.056),.04)
        return np.maximum(d,.004-p[...,1])+.0015*noise(p,90)
    add(boot,(s*.18-.11,0,-.11),(s*.18+.11,.34,.28),.009,'leather',(.018,.011,.009),[bones[3],bones[2]])

# ---- ragged long coat (shell, open front, torn hem)
def coat(p):
    x,y,z=p[...,0],p[...,1],p[...,2]
    yy=[.5,1.0,1.46,1.72,2.05,2.25,2.37,2.42]
    rx=np.interp(y,yy,[.31,.25,.18,.165,.215,.265,.15,.085]); rz=np.interp(y,yy,[.21,.17,.135,.125,.14,.13,.09,.075])
    ang=np.arctan2(x,z)
    fold=.018*np.sin(ang*17+2*np.sin(y*3))*np.clip((1.9-y)/.8,0,1)
    r=np.sqrt((x/rx)**2+((z+.012)/rz)**2)
    d=np.abs((r-1)*np.minimum(rx,rz)-fold)-.0075
    hem=.66+.14*np.sin(ang*7+1)+.11*np.sin(ang*19)+.06*np.sin(ang*43)
    d=np.maximum.reduce([d,hem-y,y-2.41])
    gap=np.interp(y,[.5,1.45,1.75,2.1,2.35],[.15,.05,.022,.075,.06])
    d=np.maximum(d,-np.maximum(np.abs(x)-gap,-z))
    return d
add(coat,(-.38,.3,-.27),(.38,2.43,.25),.0095,'cloth',(.011,.009,.01),torso_b+[seg('Hips',(0,.7,0))])

def yoke(p):
    d=1.0
    for a,b,rr in (((-.25,2.27,-.02),(-.08,2.36,-.03),.07),((.25,2.27,-.01),(.08,2.36,-.03),.07),((.235,2.31,-.085),(.07,2.34,-.075),.072)):
        d=smin(d,cone(p,a,b,rr,rr*.75),.04)
    return d+.004*noise(p,40)
add(yoke,(-.34,2.18,-.18),(.34,2.46,.09),.01,'cloth',(.011,.009,.01),torso_b)

# ---- three arms with skeletal hands
def arm(n,long):
    s,e,w,h=map(lambda a:V(*a),ARMS[n]); out=1 if n!='Right' else -1
    bones=[seg(n+'UpperArm',e),seg(n+'LowerArm',w),seg(n+'Hand',h+(h-w)*1.2)]
    k=1.22 if long else 1.0
    def skin(p):
        d=smin(cone(p,s,e,.038*k,.022*k),cone(p,e,w,.027*k,.015*k),.012)
        d=smin(d,ell(p,e,(.031*k,)*3),.015)
        for off in (-.011,.011): d=smin(d,cone(p,e+V(off,0,.012),w+V(off*.6,0,.008),.008,.006),.012)
        return d+.0014*noise(p,130)
    lo=np.minimum.reduce([s,e,w])-.08; hi=np.maximum.reduce([s,e,w])+.08
    add(skin,lo,hi,.008,'skin',(.17,.152,.152),bones+[seg('Chest',pos['Neck'])])
    dn=(h-w)/np.linalg.norm(h-w); side=np.cross(dn,V(0,0,1)); side/=np.linalg.norm(side)
    L=1.75 if long else 1.0
    chains=[]
    for i,(off,ln) in enumerate(zip((-.033,-.011,.011,.033),(.16,.19,.20,.17))):
        base=h+side*off*L*.9; tip=base+(dn+side*off*1.9)*ln*L
        a=base+(tip-base)*.42+V(0,0,.022*L); b=base+(tip-base)*.74+V(0,0,.018*L)
        chains.append([w+side*off*.4,base,a,b,tip])
    t0=w+dn*.04+side*(-.035*out*L); t1=t0+(dn*.8-side*out*.6+V(0,0,.25))*.075*L
    chains.append([w,t0,t1,t1+(dn+V(0,0,.1))*.06*L,t1+(dn+V(0,0,-.05))*.115*L])
    def hand(p):
        d=cone(p,w,w+dn*.03,.017*L,.02*L)
        for c in chains:
            for j,(r0,r1) in enumerate(((.012,.01),(.0095,.008),(.0075,.0065),(.0062,.0022))):
                d=smin(d,cone(p,c[j],c[j+1],r0*L*.95,r1*L*.95),.006)
            for j in (1,2,3): d=smin(d,ell(p,c[j],(.0115*L*(1-.14*j),)*3),.004)
        return d+.0008*noise(p,230)
    pts=np.array([q for c in chains for q in c])
    add(hand,pts.min(0)-.035,pts.max(0)+.035,.0058 if long else .0046,'skin',(.16,.138,.138),bones[1:])
    cut=e+(w-e)*.55 if not long else s+(e-s)*.55
    def sleeve(p):
        d=cone(p,s,e,.064,.043)
        if not long: d=smin(d,cone(p,e,cut,.046,.034),.02)
        else: d=cone(p,s,cut,.062,.045)
        end=cut-s if long else cut-e
        end/=np.linalg.norm(end)
        d=np.maximum(d,(p-cut)@end+.035*noise(p,70))
        return d+.004*noise(p,40)
    add(sleeve,np.minimum.reduce([s,e,cut])-.1,np.maximum.reduce([s,e,cut])+.1,.01,'cloth',(.011,.009,.01),bones[:2]+[seg('Chest',pos['Neck'])])
arm('Right',False); arm('Left',False); arm('Long',True)

# ---- tiling detail textures
def tile(n,freqs):
    f=np.fft.fftfreq(n)*n; fx,fy=np.meshgrid(f,f); rad=np.hypot(fx,fy); out=0
    for c,a in freqs:
        s=np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(n,n)))*np.exp(-((rad-c)/(c*.35))**2))); out=out+a*s/s.std()
    return out/np.abs(out).max()
def png(a):
    b=io.BytesIO(); Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(b,'PNG',optimize=True); return b.getvalue()
def maps(h,albedo,strength):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*strength; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*strength
    nm=np.dstack([-gx,gy,np.ones_like(h)]); nm/=np.linalg.norm(nm,axis=2,keepdims=True)
    return png(albedo),png(nm*127.5+127.5)
n=512
crack=1-np.clip(np.abs(tile(n,[(14,1),(30,.5)]))*9,0,1); pores=tile(n,[(90,1)]); mott=tile(n,[(5,1),(17,.6)])
skin_al=np.dstack([232+mott*30-crack*60+pores*8]*3)
skin=maps(pores*.35+mott*.2-crack*.6,skin_al,2.2)
yy,xx=np.mgrid[0:n,0:n]; weave=np.sin(xx*np.pi/3)*np.sin(yy*np.pi/3)*.35+tile(n,[(40,1),(120,.7)])*.65
cloth=maps(weave,np.dstack([205+weave*50+tile(n,[(4,1)])*35]*3),1.8)
TEX={'skin':skin,'cloth':cloth,'leather':(cloth[0],skin[1])}
MATS={'skin':(.62,0),'cloth':(.95,0),'leather':(.55,0),'teeth':(.35,0),'void':(1,0)}
UVS={'skin':3.4,'cloth':5.0,'leather':4.0}

# ---- assemble one primitive per material, skin weights, box-projected UVs
def segdist(p,a,b):
    ab=b-a; t=np.clip(((p-a)@ab)/(ab@ab),0,1); return np.linalg.norm(p-a-t[:,None]*ab,axis=1)
prims={}
for v,t,mat,col,bones in parts:
    D=np.stack([segdist(v,a,b) for _,a,b in bones],1); W=1/np.maximum(D,.004)**7
    idx=np.zeros((len(v),4),np.uint16); wt=np.zeros((len(v),4),np.float32)
    order=np.argsort(-W,1)[:,:3]; top=np.take_along_axis(W,order,1); top/=top.sum(1,keepdims=True)
    bi=np.array([names.index(b) for b,_,_ in bones])
    idx[:,:order.shape[1]]=bi[order]; wt[:,:order.shape[1]]=top
    idx[wt==0]=0
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    nrm=np.zeros_like(v)
    for i in range(3): np.add.at(nrm,t[:,i],fn)
    nrm/=np.maximum(np.linalg.norm(nrm,axis=1,keepdims=True),1e-9)
    ax=np.abs(fn).argmax(1); key=(t*3+ax[:,None]).ravel()
    uk,inv=np.unique(key,return_inverse=True); vi=uk//3; a=uk%3
    P=v[vi]; uv=np.where((a==0)[:,None],P[:,[2,1]],np.where((a==1)[:,None],P[:,[0,2]],P[:,[0,1]]))*UVS.get(mat,1)
    c=np.tile(col,(len(vi),1))*(1+.22*noise(P,23)+.15*noise(P,71))[:,None]
    if mat=='skin':  # veins and dark hollows around the eyes
        vein=np.clip(1-np.abs(noise(P,31)+.4*noise(P,83))*14,0,1)
        c*=1-vein[:,None]*V(.35,.3,.18)
        for s in (-1,1): c*=1-.93*np.exp(-(np.linalg.norm((P-V(s*.041,2.645,.1))*V(1,1.25,.6),axis=1)/.04)**4)[:,None]
        lip=np.exp(-((P[:,1]-(2.556+7.5*P[:,0]**2))/.024)**2)*(np.abs(P[:,0])<.082)*(P[:,2]>.06)
        c*=1-.75*lip[:,None]
    g=prims.setdefault(mat,{k:[] for k in 'P N UV C J W I'.split()}|{'n':0})
    for k,val in zip('P N UV C J W I'.split(),(P,nrm[vi],uv,np.clip(c,0,1),idx[vi],wt[vi],inv.reshape(-1,3)+g['n'])): g[k].append(val)
    g['n']+=len(vi)
for g in prims.values():
    for k in 'P N UV C J W I'.split(): g[k]=np.concatenate(g[k])

# ---- morph: MouthOpen (scream) on every head-bound primitive
def mouth_open(P):
    d=np.zeros_like(P); x,y,z=P[:,0],P[:,1],P[:,2]
    below=(y<2.556+7.5*x*x)&(y>2.47)&(z>.02)
    f=np.clip((y-2.47)/.05,0,1)*np.clip(1-(x/.11)**2,0,1)
    d[below,1]=-.055*f[below]; return d

# ---- glTF writer
bin_=bytearray(); views=[]; acc=[]
def view(data,target=None):
    while len(bin_)%4: bin_.append(0)
    v={'buffer':0,'byteOffset':len(bin_),'byteLength':len(data)}
    if target: v['target']=target
    bin_.extend(data); views.append(v); return len(views)-1
def A(a,typ,ct=5126,target=None,mm=False):
    a=np.ascontiguousarray(a,{5126:np.float32,5125:np.uint32,5123:np.uint16}[ct])
    d={'bufferView':view(a.tobytes(),target),'componentType':ct,'count':len(a),'type':typ}
    if mm: d['min']=np.atleast_1d(a.min(0)).tolist(); d['max']=np.atleast_1d(a.max(0)).tolist()
    acc.append(d); return len(acc)-1
images=[];textures=[];materials=[];texid={};primitives=[]
def tex(data):
    if data not in texid:
        images.append({'bufferView':view(data),'mimeType':'image/png'}); textures.append({'source':len(images)-1,'sampler':0}); texid[data]=len(textures)-1
    return texid[data]
for m,g in prims.items():
    rough,metal=MATS[m]
    md={'name':m,'doubleSided':m=='cloth','pbrMetallicRoughness':{'roughnessFactor':rough,'metallicFactor':metal}}
    if m in TEX:
        md['pbrMetallicRoughness']['baseColorTexture']={'index':tex(TEX[m][0])}; md['normalTexture']={'index':tex(TEX[m][1]),'scale':.8}
    materials.append(md)
    primitives.append({'attributes':{'POSITION':A(g['P'],'VEC3',target=34962,mm=True),'NORMAL':A(g['N'],'VEC3',target=34962),
      'TEXCOORD_0':A(g['UV'],'VEC2',target=34962),'COLOR_0':A(g['C'],'VEC3',target=34962),
      'JOINTS_0':A(g['J'],'VEC4',5123,34962),'WEIGHTS_0':A(g['W'],'VEC4',target=34962)},
      'indices':A(g['I'].ravel(),'SCALAR',5125,34963),'material':len(materials)-1,
      'targets':[{'POSITION':A(mouth_open(g['P']),'VEC3',target=34962,mm=True)}]})
nodes=[]
for nm in names:
    par=J[nm][0]; nodes.append({'name':nm,'translation':(pos[nm]-(pos[par] if par else 0)).tolist()})
for i,nm in enumerate(names):
    ch=[j for j,c in enumerate(names) if J[c][0]==nm]
    if ch: nodes[i]['children']=ch
ibm=[]
for nm in names:
    M=np.eye(4); M[:3,3]=-pos[nm]; ibm.append(M.T.ravel())
nodes.append({'name':'TU','mesh':0,'skin':0})
anims=[]
def anim(name,dur,tracks):
    t=np.linspace(0,dur,33); ti=A(t,'SCALAR',mm=True); ch=[];sm=[]
    for bone,axis,fn in tracks:
        ang=fn(t/dur*2*np.pi); q=np.zeros((len(t),4)); q[:,'xyz'.index(axis)]=np.sin(ang/2); q[:,3]=np.cos(ang/2)
        sm.append({'input':ti,'output':A(q,'VEC4')}); ch.append({'sampler':len(sm)-1,'target':{'node':names.index(bone),'path':'rotation'}})
    anims.append({'name':name,'samplers':sm,'channels':ch})
S=np.sin
anim('Idle',5,[('Spine','x',lambda u:.025*S(u)),('Head','z',lambda u:.09*S(u)),('LongUpperArm','x',lambda u:.05*S(u+1)),('LongHand','x',lambda u:.18*S(2*u)),('LeftHand','z',lambda u:.08*S(u))])
anim('Walk',2.4,[('LeftUpperLeg','x',lambda u:.32*S(u)),('RightUpperLeg','x',lambda u:-.32*S(u)),('LeftLowerLeg','x',lambda u:.45*np.maximum(0,np.cos(u+np.pi))),('RightLowerLeg','x',lambda u:.45*np.maximum(0,np.cos(u))),('LeftUpperArm','x',lambda u:-.2*S(u)),('RightUpperArm','x',lambda u:.2*S(u)),('LongUpperArm','x',lambda u:-.12*S(u-.8)),('LongLowerArm','x',lambda u:-.1*S(u-1.4)),('Chest','x',lambda u:.12+.03*S(2*u))])
anim('Curious',4,[('Neck','z',lambda u:.3*(1-np.cos(u))/2),('Head','z',lambda u:.35*(1-np.cos(u))/2),('Chest','x',lambda u:.09*(1-np.cos(u))/2)])
anim('Sad',5,[('Neck','x',lambda u:.35*(1-np.cos(u))/2),('Head','x',lambda u:.45*(1-np.cos(u))/2)])
g={'asset':{'version':'2.0','generator':'build_tu.py'},'scene':0,'scenes':[{'nodes':[0,len(names)]}],'nodes':nodes,
 'meshes':[{'name':'TU','primitives':primitives,'weights':[0],'extras':{'targetNames':['MouthOpen']}}],
 'skins':[{'joints':list(range(len(names))),'inverseBindMatrices':A(np.array(ibm),'MAT4'),'skeleton':0}],
 'animations':anims,'materials':materials,'images':images,'textures':textures,'samplers':[{'wrapS':10497,'wrapT':10497}],
 'accessors':acc,'bufferViews':views,'buffers':[{'byteLength':0}]}
while len(bin_)%4: bin_.append(0)
g['buffers'][0]['byteLength']=len(bin_)
js=json.dumps(g,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
open('tu.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(bin_))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(bin_),b'BIN\0')+bin_)
allP=np.concatenate([p['P'] for p in prims.values()])
print('tris',sum(len(p['I']) for p in prims.values()),'bounds',allP.min(0).round(3),allP.max(0).round(3))

# ---- check renders (simple software rasteriser)
def render(yaw,W=420,H=900,box=(-.85,.95,-.05,2.9),file=None):
    img=np.zeros((H,W,3))+.09; zb=np.full((H,W),-1e9)
    c,s=np.cos(yaw),np.sin(yaw); R=np.array([[c,0,s],[0,1,0],[-s,0,c]])
    sc=min(W/(box[1]-box[0]),H/(box[3]-box[2]))
    for m,g in prims.items():
        P=g['P']@R.T; N=g['N']@R.T
        lit=.35+1.5*np.clip(N@V(.4,.45,.8),0,None)+.5*np.clip(N@V(-.8,.2,-.2),0,None)
        col=g['C']*lit[:,None]
        X=(P[:,0]-(box[0]+box[1])/2)*sc+W/2; Y=H/2-(P[:,1]-(box[2]+box[3])/2)*sc
        for t in g['I']:
            x,y=X[t],Y[t]; x0,x1=max(int(x.min()),0),min(int(x.max())+2,W); y0,y1=max(int(y.min()),0),min(int(y.max())+2,H)
            if x0>=x1 or y0>=y1: continue
            den=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
            if abs(den)<1e-9: continue
            gx=np.arange(x0,x1)[None,:]; gy=np.arange(y0,y1)[:,None]
            a=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/den; b=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/den; cc=1-a-b
            z=a*P[t[0],2]+b*P[t[1],2]+cc*P[t[2],2]
            ok=(a>=-1e-6)&(b>=-1e-6)&(cc>=-1e-6)&(z>zb[y0:y1,x0:x1])
            if not ok.any(): continue
            zb[y0:y1,x0:x1][ok]=z[ok]
            img[y0:y1,x0:x1][ok]=(a[...,None]*col[t[0]]+b[...,None]*col[t[1]]+cc[...,None]*col[t[2]])[ok]
    return (np.clip(img,0,1)**(1/2.2)*255).astype(np.uint8)
Image.fromarray(np.hstack([render(a) for a in (0,-np.pi/2,np.pi,-np.pi/4)])).save('turnaround.png')
Image.fromarray(render(0,700,700,(-.2,.2,2.35,2.85))).save('face.png')
