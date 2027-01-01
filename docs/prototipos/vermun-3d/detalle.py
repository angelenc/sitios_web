import bpy,sys,os,math,pickle,json,random
D=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,D)
from patron import *
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
import numpy as np
random.seed(4)
rest,sim=pickle.load(open(D+'/sim.pkl','rb'))
o=bpy.data.objects['tela']; me=o.data; bpy.data.objects.remove(bpy.data.objects['maniqui'])
n=len(rest); R=np.array(rest); S=np.array(sim); E=np.array([e.vertices[:] for e in me.edges])
# alisa solo el movimiento: quita el rizo fino de la malla y deja los pliegues
mov=S-R; gr=np.bincount(E.ravel(),minlength=n)[:,None]
for _ in range(2):
    m=np.zeros_like(mov); np.add.at(m,E[:,0],mov[E[:,1]]); np.add.at(m,E[:,1],mov[E[:,0]]); mov=mov*.45+m/gr*.55
# junto a las costuras fijas (sisa, hombro, puño) la tela llega plana: así no se asoma el borde
from mathutils.kdtree import KDTree
gp=o.vertex_groups['pin'].index; fij=[v.index for v in me.vertices if any(g.group==gp and g.weight>.5 for g in v.groups)]
kd=KDTree(len(fij))
for i in fij: kd.insert(Vector(R[i]),i)
kd.balance(); pe=np.array([smooth(6,32,kd.find(Vector(p))[2]*1000) for p in R])[:,None]
S=R+mov*pe
def fina(P):
    me.vertices.foreach_set('co',P.ravel()); me.update()
    md=o.modifiers.new('s','SUBSURF'); md.levels=1; md.boundary_smooth='PRESERVE_CORNERS'
    bpy.context.view_layer.update()
    ev=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.remove(md); return ev
mr,ms=fina(R),fina(S)
rv=[v.co.copy() for v in mr.vertices]; sv=[v.co.copy() for v in ms.vertices]
nr=[v.normal.copy() for v in mr.vertices]; ns=[v.normal.copy() for v in ms.vertices]
polis=[tuple(p.vertices) for p in ms.polygons]; zf=[a.value for a in ms.attributes['zona'].data]
# normales hacia fuera por zona
def signo(z):
    k=[i for i,q in enumerate(zf) if q==z]; t=0
    for i in k[::37]:
        p=mr.polygons[i]; c=p.center
        if z<2: d=Vector((c.x*.4,c.y,0))
        else: d=c-Vector(((.24 if z==2 else -.24),-.004,c.z))
        t+=p.normal.dot(d)
    return 1 if t>0 else -1
SG={z:signo(z) for z in range(4)}; print('signos',SG)
idx={z:[i for i,q in enumerate(zf) if q==z] for z in range(4)}
AR={z:BVHTree.FromPolygons(rv,[polis[i] for i in idx[z]]) for z in range(4)}
def bari(p,q):
    a,b,c,d=[rv[i] for i in q]; w=[1/max(1e-9,(p-x).length_squared) for x in (a,b,c,d)]
    # coordenadas u,v en el cuadro (casi un paralelogramo)
    e1,e2=b-a,d-a; m=p-a; g11,g12,g22=e1.dot(e1),e1.dot(e2),e2.dot(e2); det=g11*g22-g12*g12
    if det<1e-16: return None,w
    u=(m.dot(e1)*g22-m.dot(e2)*g12)/det; v=(m.dot(e2)*g11-m.dot(e1)*g12)/det
    for _ in range(3):
        f=a*(1-u)*(1-v)+b*u*(1-v)+c*u*v+d*(1-u)*v-p; du=(b-a)*(1-v)+(c-d)*v; dv=(d-a)*(1-u)+(c-b)*u
        A,Bb,C=du.dot(du),du.dot(dv),dv.dot(dv); dt=A*C-Bb*Bb
        if abs(dt)<1e-18: break
        x,y=f.dot(du),f.dot(dv); u-=(x*C-y*Bb)/dt; v-=(y*A-x*Bb)/dt
    u=min(1.02,max(-.02,u)); v=min(1.02,max(-.02,v))
    return ((1-u)*(1-v),u*(1-v),u*v,(1-u)*v),w
def pega(p,z,h=0.):
    """Punto del patrón (mm) llevado a la tela simulada, a h mm por fuera. Devuelve posición y normal."""
    P=Vector(B(p)); loc,_,i,_=AR[z].find_nearest(P); q=polis[idx[z][i]]; b,w=bari(loc,q)
    if b is None: t=sum(w); b=[x/t for x in w]
    pos=sum((sv[k]*c for k,c in zip(q,b)),Vector()); nn=sum((ns[k]*c for k,c in zip(q,b)),Vector()).normalized()*SG[z]
    return pos+nn*(h/1000),nn
# ---------- materiales
def lin(r,g,b): return tuple(((c/255)/12.92 if c<=10 else ((c/255+.055)/1.055)**2.4) for c in (r,g,b))+(1,)
def mat(nm,col,rough=.8,**k):
    m=bpy.data.materials.new(nm); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=col; b.inputs['Roughness'].default_value=rough
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def tejido(nm,urd,tra):
    m=mat(nm,urd,.86); t=m.node_tree; N=t.nodes; L=t.links; b=N['Principled BSDF']
    b.inputs['Sheen Weight'].default_value=.22; b.inputs['Sheen Roughness'].default_value=.45; b.inputs['Specular IOR Level'].default_value=.28
    uv=N.new('ShaderNodeUVMap'); uv.uv_map='mm'; sp=N.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0],sp.inputs[0])
    def M(op,a,c=None,d=None):
        x=N.new('ShaderNodeMath'); x.operation=op
        for i,q in enumerate((a,c,d)):
            if q is None: continue
            if isinstance(q,(int,float)): x.inputs[i].default_value=q
            else: L.new(q,x.inputs[i])
        return x.outputs[0]
    def ruido(sx,sy,det=2):
        c=N.new('ShaderNodeCombineXYZ'); L.new(M('MULTIPLY',sp.outputs[0],sx),c.inputs[0]); L.new(M('MULTIPLY',sp.outputs[1],sy),c.inputs[1])
        r=N.new('ShaderNodeTexNoise'); r.inputs['Scale'].default_value=1; r.inputs['Detail'].default_value=det; L.new(c.outputs[0],r.inputs['Vector']); return r.outputs[0]
    k=math.pi/.00045
    su=M('SINE',M('MULTIPLY',sp.outputs[0],k)); sv_=M('SINE',M('MULTIPLY',sp.outputs[1],k))
    par=M('SMOOTHSTEP' if False else 'GREATER_THAN',M('MULTIPLY',su,sv_),0)
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(par,mx.inputs[0]); mx.inputs[6].default_value=tra; mx.inputs[7].default_value=urd
    # hilos disparejos: unos mas claros a lo largo, otros a lo ancho; es lo que da el jaspeado del oxford
    a=ruido(2300,75); c=ruido(60,2300); g=ruido(11,14,4)
    val=M('ADD',M('ADD',M('MULTIPLY',M('SUBTRACT',a,.5),.75),M('MULTIPLY',M('SUBTRACT',c,.5),1.)),M('ADD',M('MULTIPLY',M('SUBTRACT',g,.5),.22),1))
    vm=N.new('ShaderNodeVectorMath'); vm.operation='SCALE'; L.new(mx.outputs[2],vm.inputs[0]); L.new(val,vm.inputs['Scale']); L.new(vm.outputs[0],b.inputs['Base Color'])
    h=M('ADD',M('MULTIPLY',par,M('ABSOLUTE',su)),M('MULTIPLY',M('SUBTRACT',1,par),M('ABSOLUTE',sv_)))
    bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.00012; L.new(h,bp.inputs['Height'])
    # arruguitas de lavado
    g2=ruido(60,45,5); b2=N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.35; b2.inputs['Distance'].default_value=.0012; L.new(g2,b2.inputs['Height']); L.new(b2.outputs[0],bp.inputs['Normal']); L.new(bp.outputs[0],b.inputs['Normal'])
    return m
AZUL=tejido('Oxford azul',lin(84,102,160),lin(190,199,226)); MARINO=tejido('Vista marino',lin(16,18,38),lin(30,33,58))
HILO=mat('Hilo azul',lin(168,182,222),.55,Sheen_Weight=.3); HMAR=mat('Hilo marino',lin(18,22,52),.42,Sheen_Weight=.3); HCEL=mat('Hilo celeste',lin(70,160,222),.4,Sheen_Weight=.3)
NACAR=mat('Nacar',lin(238,238,234),.22,Coat_Weight=.6,Coat_Roughness=.08,Subsurface_Weight=.12,Subsurface_Scale=.002); HUECO=mat('Ojo del boton',lin(60,62,74),.9); HBL=mat('Hilo blanco',lin(226,228,236),.6)
def objeto(nm,V,F,mats,mi=None,uv=None,suave=True):
    m=bpy.data.meshes.new(nm); m.from_pydata(V,[],F); 
    for x in mats: m.materials.append(x)
    if mi: m.polygons.foreach_set('material_index',mi)
    if uv:
        l=m.uv_layers.new(name='mm')
        for lp in m.loops: l.data[lp.index].uv=uv[lp.vertex_index]
    if suave: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    m.update(); ob=bpy.data.objects.new(nm,m); bpy.context.scene.collection.objects.link(ob); return ob
# ---------- cuerpo
cu=bpy.data.objects.new('Cuerpo y mangas',ms); bpy.context.scene.collection.objects.link(cu); ms.materials.clear(); ms.materials.append(AZUL); ms.polygons.foreach_set('use_smooth',[True]*len(ms.polygons)); ms.polygons.foreach_set('material_index',[0]*len(ms.polygons))
bpy.data.objects.remove(o)
import bmesh
bm=bmesh.new(); bm.from_mesh(ms); zl=bm.faces.layers.int['zona']
bmesh.ops.reverse_faces(bm,faces=[f for f in bm.faces if SG[f[zl]]<0]); bm.to_mesh(ms); bm.free()
x=cu.modifiers.new('grosor','SOLIDIFY'); x.thickness=.0007; x.offset=-1
# ---------- capas cosidas encima
CV,CF,CU=[],[],[]
def capa(f,nu,nv,z,h=.75,uvf=None):
    b=len(CV); G=[]
    for j in range(nv+1):
        for i in range(nu+1):
            p=f(i/nu,j/nv); G.append(p); CV.append(pega(p,z,h)[0]); CU.append((uvf(p) if uvf else (p[0]/1000,p[1]/1000)))
    w=nu+1
    A=G[0],G[nu],G[nv*w]; fl=(Vector(CV[b+nu])-Vector(CV[b])).cross(Vector(CV[b+nv*w])-Vector(CV[b])).dot(pega(G[0],z)[1])<0
    def q(a,b_,c,d): CF.append((a,b_,c,d) if not fl else (d,c,b_,a))
    for j in range(nv):
        for i in range(nu): q(b+j*w+i,b+j*w+i+1,b+(j+1)*w+i+1,b+(j+1)*w+i)
    bo=[i for i in range(nu+1)]+[j*w+nu for j in range(1,nv+1)]+[nv*w+i for i in range(nu-1,-1,-1)]+[j*w for j in range(nv-1,0,-1)]
    s=len(CV)
    for k in bo: CV.append(CV[b+k].copy()); CU.append(CU[b+k])
    for k in bo: CV.append(pega(G[k],z,-.4)[0]); CU.append(CU[b+k])
    m=len(bo)
    for k in range(m): q(s+(k+1)%m,s+k,s+m+k,s+m+(k+1)%m)
# ---------- puntadas
PV,PF,PM=[],[],[]
def hebra(a,b,na,nb,r,mi,alto=.3,hund=.12,seg=5):
    """Puntada entre a y b (metros); r, alto en mm: sube al centro y se hunde en las puntas."""
    d=(b-a); l=d.length
    if l<1e-6: return
    t=d/l; nn=(na+nb).normalized(); sd=t.cross(nn).normalized(); s0=len(PV)
    for i in range(seg):
        k=i/(seg-1); c=a+d*k+nn*((-hund+(alto+hund)*math.sin(math.pi*min(1,max(0,k)))**.6)/1000); rr=r*(.45 if i in(0,seg-1) else 1)/1000
        for j in range(6):
            w=j/6*2*math.pi; PV.append(c+(sd*math.cos(w)+nn*math.sin(w))*rr)
    for i in range(seg-1):
        for j in range(6): PF.append((s0+i*6+j,s0+i*6+(j+1)%6,s0+(i+1)*6+(j+1)%6,s0+(i+1)*6+j)); PM.append(mi)
    PF.append(tuple(s0+j for j in range(5,-1,-1))); PM.append(mi); PF.append(tuple(s0+(seg-1)*6+j for j in range(6))); PM.append(mi)
def cose(pts,mi=0,largo=2.5,salto=1.,r=.24):
    """pts: lista de (posición, normal) ya sobre la tela."""
    L=[0]
    for a,b in zip(pts,pts[1:]): L.append(L[-1]+(b[0]-a[0]).length*1000)
    def en(s):
        i=1
        while i<len(L)-1 and L[i]<s: i+=1
        k=(s-L[i-1])/max(1e-9,L[i]-L[i-1]); a,b=pts[i-1],pts[i]; return a[0].lerp(b[0],k),a[1].lerp(b[1],k).normalized()
    s=.5; i=0
    # avance por tramos para no buscar desde el inicio
    while s+largo<L[-1]:
        a,na=en(s); b,nb=en(s+largo); hebra(a,b,na,nb,r,mi); s+=largo+salto
def linea_en(f,n,z,h,mi=0,**k): cose([pega(f(i/n),z,h) for i in range(n+1)],mi,**k)
fr=lambda dx,y:torso(clamp(dx/ancho(y),-1,1),y,True); tr=lambda dx,y:torso(clamp(dx/ancho(y),-1,1),y,False)
# tapeta: nace del lado izquierdo de la V y baja al ruedo
def arriba(dx): return borde(dx,True) if dx<=0 else BASE_V+dx*.95
yr=lambda dx:ruedo(dx/178,True)
capa(lambda s,t:fr(mix(-23,16,s),mix(arriba(mix(-23,16,s))+.5,yr(0)-1,t)),12,170,0,1.3)
linea_en(lambda t:fr(-19.5,mix(arriba(-19.5)+3,yr(0)-3,t)),170,0,1.3); linea_en(lambda t:fr(12.5,mix(arriba(12.5)+3,yr(0)-3,t)),170,0,1.3)
# vistas de la V
for l in(-1,1):
    capa(lambda s,t:fr(l*mix(2 if l>0 else 23,74,s),borde(mix(2 if l>0 else 23,74,s),True)+mix(.3,15,t)),50,5,0,.6)
    linea_en(lambda t:fr(l*mix(5 if l>0 else 26,74,t),borde(mix(5 if l>0 else 26,74,t),True)+5.5),60,0,.6)
# ruedo doblado
for d,z,f in((True,0,fr),(False,1,tr)):
    rr=lambda u:ruedo(u,d)
    capa(lambda s,t:torso(mix(-.985,.985,s),rr(mix(-.985,.985,s))-mix(9.5,.2,t),d),150,3,z,.6)
    linea_en(lambda t:torso(mix(-.985,.985,t),rr(mix(-.985,.985,t))-8,d),220,z,.6 if d else .6)
# sisa: banda plana con doble pespunte del lado del cuerpo
def dentro(y,t,l,d):
    u=1.; a=Vector(torso(l*u,y,d)); s=0
    while s<t and u>.4:
        u-=.0035; b=Vector(torso(l*u,y,d)); s+=(b-a).length; a=b
    return tuple(a)
for l in(-1,1):
    for d,z in((True,0),(False,1)):
        yy=lambda t:mix(PUNTA+4,AXILA-4,t)
        capa(lambda s,t:dentro(yy(s),mix(1,10,t),l,d),60,3,z,.7)
        for q in(2.5,8.5): linea_en(lambda t:dentro(yy(t),q,l,d),70,z,.7)
# canesú: pasa por delante del hombro y baja por la espalda
for l in(-1,1):
    capa(lambda s,t:fr(l*mix(86,197,s),linea(mix(86,197,s))+mix(.5,15,t)),36,4,0,.7); linea_en(lambda t:fr(l*mix(88,194,t),linea(mix(88,194,t))+12.5),50,0,.7)
YC=248
capa(lambda s,t:tr(mix(-.985,.985,s)*HOMBRO,mix(borde(mix(-197,197,s),False)+1,YC,t)),110,26,1,.7)
for q in(2.5,8): linea_en(lambda t:tr(mix(-.97,.97,t)*ancho(YC),YC-q),150,1,.7)
# pinzas de entalle delante y detrás
def pinza(z,f,x0,y0,y1):
    for l in(-1,1):
        cx=lambda t:l*(x0+7*math.sin(math.pi*t)*(-1)); a=lambda t:math.sin(math.pi*clamp(t))**.5
        capa(lambda s,t:f(cx(t)+(s-.5)*2.6*max(.12,a(t)),mix(y0,y1,t)),2,80,z,.55)
pinza(0,fr,98,372,712); pinza(1,tr,82,418,715)
# aletilla de la manga, detrás
for l,z in((1,2),(-1,3)):
    va=lambda s:.70+.07*s
    capa(lambda s,t:manga(l,va(s),mix(.79+.018*abs(s-.5)*2,.998,t)),7,26,z,.9,lambda p:(p[0]/1000,p[1]/1000))
    for s_ in(.12,.88): linea_en(lambda t:manga(l,va(s_),mix(.815,.99,t)),36,z,.9)
    linea_en(lambda t:manga(l,va(mix(.12,.88,t)),.90),6,z,.9)
objeto('Piezas cosidas',CV,CF,[AZUL],None,CU)
# ---------- cascos con grosor: cuello y puños
def casco(nm,P,g,mats,cierra=False,esc=1.):
    nv,nu=len(P)-1,len(P[0])-1; w=nu+1; V=[];F=[];M=[];U=[]
    def nor(j,i):
        i0,i1=((i-1)%nu,(i+1)%nu) if cierra else (max(0,i-1),min(nu,i+1)); a=P[j][i1]-P[j][i0]; b=P[min(nv,j+1)][i]-P[max(0,j-1)][i]; return a.cross(b).normalized()
    NN=[[nor(j,i) for i in range(w)] for j in range(nv+1)]
    ul=[[0]*w for _ in range(nv+1)]
    for j in range(nv+1):
        for i in range(1,w): ul[j][i]=ul[j][i-1]+(P[nv//2][i]-P[nv//2][i-1]).length
    vl=lambda j,i:sum((P[k][nu//2]-P[k-1][nu//2]).length for k in range(1,j+1)); vv=[vl(j,0) for j in range(nv+1)]
    for sg in(1,-1):
        for j in range(nv+1):
            for i in range(w): V.append(P[j][i]+NN[j][i]*(g/2000*sg)); U.append((ul[j][i],vv[j]))
    k=(nv+1)*w
    for j in range(nv):
        for i in range(nu):
            a,b,c,d=j*w+i,j*w+i+1,(j+1)*w+i+1,(j+1)*w+i
            F.append((a,b,c,d)); M.append(0); F.append((k+d,k+c,k+b,k+a)); M.append(1)
    bo=[(i,i+1) for i in range(nu)]+[(nv*w+i+1,nv*w+i) for i in range(nu)]
    if not cierra: bo+=[((j+1)*w,j*w) for j in range(nv)]+[(j*w+nu,(j+1)*w+nu) for j in range(nv)]
    for a,b in bo:
        s=len(V); V+= [V[b].copy(),V[a].copy(),V[k+a].copy(),V[k+b].copy()]; U+=[U[b],U[a],U[a],U[b]]; F.append((s,s+1,s+2,s+3)); M.append(2)
    return objeto(nm,V,F,mats,M,U),NN
# pie de cuello
A0=62.
ang=lambda s:math.radians(mix(A0,360-A0,s)); NC=96
def base(s):
    a=ang(s); dx=CUELLO*math.sin(a); d=math.cos(a)>=0; return Vector(B((fr if d else tr)(dx,borde(dx,d))))
def grado(s):
    g=math.degrees(ang(s)); return min(g,360-g)
def pie(s,v):
    p=base(s); g=grado(s); al=curva([(62,24),(80,30),(180,35)],g)/1000
    if g<70: al*=mix(.82,1,smooth(62,70,g)) if v>.5 else 1
    m=1-.085*v; return Vector((p.x*m,p.y*m,p.z+al*v-.003*(1-v)))
PIE=[[pie(i/NC,j/6) for i in range(NC+1)] for j in range(7)]
_,NP=casco('Pie de cuello',PIE,2.4,[AZUL,MARINO,MARINO])
# hoja: dobla sobre el pie y se tiende sobre los hombros, puntas largas y abiertas
EX=[(62,176),(74,166),(92,148),(120,112),(150,62),(180,0)]; EO=[(62,20),(74,11),(92,1),(120,24),(150,41),(180,46)]
def orilla(s):
    g=grado(s); l=1 if s<.5 else -1; dx=curva(EX,g); y=linea(dx)+curva(EO,g); d=g<92
    return Vector(B((fr if d else tr)(l*dx,y)))
NH=26
def hoja(s,v):
    a=PIE[6][round(s*NC)]; b=orilla(s); c=Vector((a.x*.06/.09,a.y*1.0,0)).normalized() if a.length else Vector()
    p=a.lerp(b,v); g=math.sin(math.pi*min(1,v*1.02))**.75
    return p+Vector((c.x*.009,c.y*.011,.012))*g*mix(.35,1,smooth(66,110,grado(s)))+Vector((0,0,.0035))*(1-v)
HO=[[hoja(i/NC,j/NH) for i in range(NC+1)] for j in range(NH+1)]
# la orilla, sin quiebres al pasar de delante a atrás
for _ in range(10):
    e=HO[NH]; HO[NH]=[e[0]]+[e[i]*.5+(e[i-1]+e[i+1])*.25 for i in range(1,NC)]+[e[NC]]
AT=BVHTree.FromPolygons(sv,[polis[i] for i in idx[0]+idx[1]+idx[2]+idx[3]]); zz=[zf[i] for i in idx[0]+idx[1]+idx[2]+idx[3]]
def fuera(p,h):
    q,nn,i,_=AT.find_nearest(p); nn=nn*SG[zz[i]]; k=(p-q).dot(nn)
    return p+nn*(h/1000-k) if k<h/1000 and (p-q).length<.05 else p
for vez in range(14):
    Q=[r[:] for r in HO]
    for j in range(2,NH+1):
        for i in range(NC+1):
            v=[HO[jj][i] for jj in(j-1,j+1) if jj<=NH]+[HO[j][ii] for ii in(i-1,i+1) if 0<=ii<=NC]
            if j<NH and 0<i<NC: Q[j][i]=HO[j][i]*.5+sum(v,Vector())/len(v)*.5
            elif j==NH and 0<i<NC: Q[j][i]=HO[j][i]*.5+(HO[j][i-1]+HO[j][i+1])*.25
            elif 0<j<NH: Q[j][i]=HO[j][i]*.6+(HO[j-1][i]+HO[j+1][i])*.2-Vector((0,0,.0006))
            Q[j][i]=fuera(Q[j][i],mix(-3,3.4,smooth(.04,.34,j/NH)))
    HO=Q
a_=(HO[NH//2][NC//2+1]-HO[NH//2][NC//2-1]).cross(HO[NH//2+1][NC//2]-HO[NH//2-1][NC//2])
VOLTEA=a_.y<0   # la cara de fuera es la que mira hacia atrás en la nuca
_,NHJ=casco('Hoja de cuello',HO,2.2,[MARINO,AZUL,MARINO] if VOLTEA else [AZUL,MARINO,MARINO])
if VOLTEA: NHJ=[[-n for n in r] for r in NHJ]
def sobre(P,N,j,i,h,sg=1): return P[j][i]+N[j][i]*(h/1000*sg),N[j][i]*sg
def malla_en(P,N,fj,fi,h):
    j,i=min(len(P)-1.001,max(0,fj)),min(len(P[0])-1.001,max(0,fi)); a,b=int(j),int(i); u,v=j-a,i-b
    m=lambda X:(X[a][b]*(1-u)*(1-v)+X[a+1][b]*u*(1-v)+X[a][b+1]*(1-u)*v+X[a+1][b+1]*u*v)
    nn=m(N).normalized(); return m(P)+nn*(h/1000),nn
# pespunte del cuello a 6 mm de la orilla
largo=lambda i:(sum((HO[k+1][i]-HO[k][i]).length for k in range(NH)))*1000
ri=6/ ((HO[NH][1]-HO[NH][0]).length*1000)
cam=[(t*NH,ri) for t in [k/40 for k in range(6,41)] if t*NH<=NH-6/largo(1)*NH]
cam+=[(NH-6/largo(round(i))*NH,i) for i in np.linspace(ri,NC-ri,260)]+[(j,NC-ri) for j,_ in cam[::-1]]
cose([malla_en(HO,NHJ,j,i,1.15) for j,i in cam])
cose([malla_en(PIE,NP,.7,i,1.25) for i in np.linspace(1,NC-1,200)])
# puños
for l,nm in((1,'Puño izquierdo'),(-1,'Puño derecho')):
    G=[[Vector(B(puno(l,(i%60)/60,j/8))) for i in range(61)] for j in range(9)]
    if l==1: G=[r[::-1] for r in G]
    # abomba apenas y redondea
    ce=[sum((r[i] for i in range(60)),Vector())/60 for r in G]
    G=[[c+(p-c)*(1.035+.02*math.sin(math.pi*j/8)) for p in r] for j,(r,c) in enumerate(zip(G,ce))]
    _,NG=casco(nm,G,2.6,[AZUL,AZUL,AZUL],True)
    sg=1 if NG[4][0].dot(G[4][0]-ce[4])>0 else -1
    for fj in(.55,7.45): cose([(lambda q:(q[0],q[1]*sg))(malla_en(G,NG,fj,i,1.35*sg)) for i in np.linspace(0,59.99,130)])
    # vivo oscuro en la unión con la manga, como en la foto
    for i in range(120):
        a,na=malla_en(G,NG,.03,i/2,.9*sg); b,nb=malla_en(G,NG,.03,(i+1)/2 if i<119 else 0,.9*sg); hebra(a,b,na*sg,nb*sg,.42,1,.0,.0,3)
    k=[(i,(G[4][i]-ce[4])) for i in range(60)]; ib=max(k,key=lambda q:q[1].y-.35*abs(q[1].x))[0]
    p,nn=malla_en(G,NG,4,ib,1.3*sg); 
    if 'BOT' not in globals(): BOT=[]
    BOT.append((p,nn*sg,Vector((0,0,1)),.92))
# ---------- botones y ojales
BV,BF,BM=[],[],[]
def boton(p,nn,up,k=1.):
    z=nn.normalized(); x=up.cross(z).normalized(); y=z.cross(x); g=random.uniform(-.5,.5); x,y=x*math.cos(g)+y*math.sin(g),y*math.cos(g)-x*math.sin(g)
    at=lambda a,b,c:p+(x*a+y*b+z*c)*(k/1000)
    pr=[(0,1.55),(2.6,1.5),(3.5,1.7),(4.1,2.35),(4.8,2.5),(5.4,2.2),(5.7,1.6),(5.6,.9),(5.,.35),(0,.3)]; s=len(BV); m=36
    for r,h in pr:
        for i in range(m): a=i/m*2*math.pi; BV.append(at(r*math.cos(a),r*math.sin(a),h))
    for j in range(len(pr)-1):
        for i in range(m): BF.append((s+j*m+i,s+(j+1)*m+i,s+(j+1)*m+(i+1)%m,s+j*m+(i+1)%m)); BM.append(0)
    for a,b in((1.15,1.15),(-1.15,1.15),(-1.15,-1.15),(1.15,-1.15)):
        q=len(BV); BV.append(at(a,b,1.57))
        for i in range(14): t=i/14*2*math.pi; BV.append(at(a+.72*math.cos(t),b+.72*math.sin(t),1.58))
        for i in range(14): BF.append((q,q+1+i,q+1+(i+1)%14)); BM.append(1)
    for b in(1.15,-1.15):
        for d in(-.22,.22): hebra(at(-1.15,b+d,1.6),at(1.15,b+d,1.6),z,z,.2*k,3,.32,.25,6)
YB=[262,373,500,611,719]
for y in YB:
    p,nn=pega(fr(-2,y),0,1.3); q,_=pega(fr(-2,y-6),0,1.3); boton(p,nn,(q-p).normalized())
    for c in(-1.05,1.05):     # ojal vertical, asoma arriba y abajo del botón
        for k in range(34):
            yy=y-8+16*k/33; a,na=pega(fr(-2+c-.85,yy),0,1.35); b,nb=pega(fr(-2+c+.85,yy),0,1.35); hebra(a,b,na,nb,.24,0,.28,.1,4)
for b in BOT: boton(*b)
p,nn=malla_en(PIE,NP,3.2,2.6,1.2); boton(p,nn,Vector((0,0,1)),.8)
objeto('Botones',BV,BF,[NACAR,HUECO],BM)
# ---------- bordado
for a,b,c,d,co in json.load(open(D+'/bordado.json')):
    T=60; f=lambda x,y:pega(fr(116+x*T,338+y*T),0,.12); (P1,n1),(P2,n2)=f(a,b),f(c,d); hebra(P1,P2,n1,n2,.21,1+co,.32,.05,5)
objeto('Puntadas',PV,PF,[HILO,HMAR,HCEL,HBL],PM)
print('puntadas',len(PV)//30,'caras',sum(len(x.data.polygons) for x in bpy.data.objects if x.type=='MESH'))
for x in list(bpy.data.meshes):
    if not x.users: bpy.data.meshes.remove(x)
bpy.ops.wm.save_as_mainfile(filepath=D+'/vermun.blend')
