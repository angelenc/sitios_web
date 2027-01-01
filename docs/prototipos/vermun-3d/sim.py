import bpy,sys,os,math,time,pickle
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from patron import *
D=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
NU,NV=64,100
def col(i):
    # columnas parejas, con una exacta donde el hombro toca el cuello
    n=NU//2; k=i-n; c=13; r=CUELLO/HOMBRO
    a=abs(k); u=a/c*r if a<=c else r+(a-c)/(n-c)*(1-r)
    return math.copysign(u,k)
V=[];UV=[];F=[];zona=[];pin=[]
def grid(f,nu,nv,inv,z,pf):
    b=len(V); P=[[f(i,j) for i in range(nu+1)] for j in range(nv+1)]
    for j in range(nv+1):
        for i in range(nu+1): V.append(P[j][i]); zona.append(z); pin.append(pf(i,j))
    for j in range(nv):
        for i in range(nu):
            q=[b+j*(nu+1)+i,b+j*(nu+1)+i+1,b+(j+1)*(nu+1)+i+1,b+(j+1)*(nu+1)+i]
            F.append(q[::-1] if not inv else q)
    # medidas sobre la tela, en mm
    d=lambda a,c: math.dist(a,c)
    U=[[0]*(nu+1) for _ in range(nv+1)]; W=[[0]*(nu+1) for _ in range(nv+1)]
    for j in range(nv+1):
        for i in range(1,nu+1): U[j][i]=U[j][i-1]+d(P[j][i],P[j][i-1])
        m=U[j][nu]/2
        for i in range(nu+1): U[j][i]-=m
    for j in range(1,nv+1):
        for i in range(nu+1): W[j][i]=W[j-1][i]+d(P[j][i],P[j-1][i])
    for j in range(nv+1):
        for i in range(nu+1): UV.append((U[j][i],W[j][i] if z>1 else P[j][i][1]))
def pano(del_):
    def f(i,j):
        u=col(i); v=j/NV; dx=u*HOMBRO
        y=mix(linea(dx),ruedo(u,del_),v)+(borde(dx,del_)-linea(dx))*(1-v)**7
        return torso(u,y,del_)
    return f
def pinp(del_):
    def g(i,j):
        u=col(i); y=pano(del_)(i,j)[1]
        if j==0: return 1.
        if abs(u)>.999 and y<=AXILA+4: return 1.
        return 0.
    return g
grid(pano(True),NU,NV,False,0,pinp(True))
grid(pano(False),NU,NV,True,1,pinp(False))
MU,MV=44,88
for lado in (1,-1):
    grid(lambda i,j:manga(lado,(i%MU)/MU,j/MV),MU,MV,lado==1,2 if lado==1 else 3,lambda i,j:1. if j in(0,MV) else 0.)
def malla(n,V,F):
    m=bpy.data.meshes.new(n); m.from_pydata([B(p) for p in V],[],F); m.update()
    o=bpy.data.objects.new(n,m); bpy.context.scene.collection.objects.link(o); return o
o=malla('tela',V,F); me=o.data
uvl=me.uv_layers.new(name='mm')
for l in me.loops: uvl.data[l.index].uv=(UV[l.vertex_index][0]/1000,UV[l.vertex_index][1]/1000)
at=me.attributes.new('zona','INT','FACE')
for p in me.polygons: at.data[p.index].value=zona[p.vertices[0]]
g=o.vertex_groups.new(name='pin')
for i,w in enumerate(pin):
    if w: g.add([i],w,'REPLACE')
import bmesh
bm=bmesh.new(); bm.from_mesh(me)
# une hombros y costados (frente con espalda) y cierra cada manga; la sisa queda fija, no soldada
z=bm.faces.layers.int['zona']
for g_ in ({0,1},{2},{3}):
    vs={v for f in bm.faces if f[z] in g_ for v in f.verts if v.is_boundary}
    bmesh.ops.remove_doubles(bm,verts=list(vs),dist=.0004)
bm.to_mesh(me); bm.free(); me.update()
print('verts',len(me.vertices),'caras',len(me.polygons))
# --- maniquí: cuerpo y brazos por dentro
BV=[];BF=[]
def tubo(f,nu,nv):
    b=len(BV)
    for j in range(nv+1):
        for i in range(nu): BV.append(f(i/nu,j/nv))
    for j in range(nv):
        for i in range(nu): BF.append([b+j*nu+i,b+j*nu+(i+1)%nu,b+(j+1)*nu+(i+1)%nu,b+(j+1)*nu+i])
    BF.append([b+i for i in range(nu)]); BF.append([b+nv*nu+i for i in range(nu)][::-1])
def cuerpo(a,t):
    y=mix(166,840,t); u=math.cos(a*2*math.pi); s=math.sin(a*2*math.pi); u=math.copysign(abs(u)**.9,u)
    # sobre la axila, el hombro limita el ancho: el maniqui llena la prenda hasta la costura
    tope=min(1,(CUELLO+(y-10-ALTO)/CAIDA)/HOMBRO); w=u*max(.3,tope)
    p=torso(w,max(y,linea(w*HOMBRO)+7),s>=0)
    k=mix(.955,.93,smooth(300,480,y))-.12*smooth(600,760,y)
    return (p[0]*k,p[1],p[2]*k)
tubo(cuerpo,88,72)
for lado in(1,-1):
    def brazo(a,t):
        s=.05+.93*t; p=manga(lado,a,s); c=[sum(manga(lado,k/8,s)[i] for k in range(8))/8 for i in range(3)]
        return tuple(c[i]+(p[i]-c[i])*mix(.9,.6,smooth(.08,.42,s)) for i in range(3))
    tubo(brazo,28,40)
m=malla('maniqui',BV,BF)
bm=bmesh.new(); bm.from_mesh(m.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(m.data); bm.free()
m.modifiers.new('c','COLLISION'); m.collision.thickness_outer=.0025; m.collision.cloth_friction=8
rest=[tuple(v.co) for v in me.vertices]
c=o.modifiers.new('tela','CLOTH'); s=c.settings
s.quality=10; s.mass=.16; s.air_damping=2.
s.tension_stiffness=s.compression_stiffness=28; s.shear_stiffness=9; s.bending_stiffness=.45
s.tension_damping=s.compression_damping=12; s.shear_damping=8; s.bending_damping=1.
s.vertex_group_mass='pin'; s.shrink_min=-.012
cc=c.collision_settings; cc.collision_quality=4; cc.distance_min=.0025; cc.use_self_collision=True; cc.self_distance_min=.0022; cc.self_friction=6
fin=int(os.environ.get('FIN','70'))
c.point_cache.frame_start=1; c.point_cache.frame_end=fin
bpy.context.scene.frame_end=fin
t0=time.time()
for f in range(1,fin+1):
    bpy.context.scene.frame_set(f)
    if f%10==0:
        ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        mv=max((ev.vertices[i].co-me.vertices[i].co).length for i in range(0,len(rest),7))
        print('f',f,round(time.time()-t0),'s max mov mm',round(mv*1000,1),flush=True)
ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
sim=[tuple(v.co) for v in ev.vertices]
pickle.dump((rest,sim),open(D+'/sim.pkl','wb'))
o.modifiers.remove(c)
bpy.ops.wm.save_as_mainfile(filepath=D+'/base.blend')
