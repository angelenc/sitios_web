import bpy,math,os,sys
from mathutils import Vector
D=os.path.dirname(os.path.abspath(__file__)); a=sys.argv[sys.argv.index('--')+1:]; esc=float(a[0]); mu=int(a[1]); cu=a[2:]
sc=bpy.context.scene; r=sc.render; r.engine='CYCLES'; sc.cycles.samples=mu; sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; sc.cycles.max_bounces=5; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.02
r.use_persistent_data=True
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.4
w=bpy.data.worlds.new('w'); sc.world=w; w.node_tree.nodes['Background'].inputs[0].default_value=(.86,.89,.95,1); w.node_tree.nodes['Background'].inputs[1].default_value=.2
raiz=bpy.data.objects.new('estudio',None); sc.collection.objects.link(raiz)
def luz(p,t,sz,e,c=(1,1,1)):
    l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=sz; l.energy=e; l.color=c; o=bpy.data.objects.new('l',l); o.location=p; o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); o.parent=raiz; sc.collection.objects.link(o)
luz((-2.1,-.95,1.15),(0,0,.42),(.45,.9),46,(1,.965,.92)); luz((1.9,-1.9,.7),(0,0,.4),(1.3,1.6),9,(.9,.95,1)); luz((1.2,1.4,1.3),(0,0,.45),(.5,1.2),22,(.95,.97,1)); luz((-1.3,1.5,1.),(0,0,.45),(.5,1.2),12)
# ciclorama
V=[];F=[];pr=[(-4,-.09),(1.2,-.09)]+[(1.2+.9*math.sin(t),.81-.9*math.cos(t)) for t in [k/12*math.pi/2 for k in range(1,13)]]+[(2.1,5)]
for y,z in pr: V+=[(-6,y,z),(6,y,z)]
for i in range(len(pr)-1): F.append((2*i,2*i+1,2*i+3,2*i+2))
m=bpy.data.meshes.new('fondo'); m.from_pydata(V,[],F); m.polygons.foreach_set('use_smooth',[True]*len(F)); o=bpy.data.objects.new('fondo',m); o.parent=raiz; sc.collection.objects.link(o)
k=bpy.data.materials.new('fondo'); b=k.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.62,.60,.57,1); b.inputs['Roughness'].default_value=.95; m.materials.append(k)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
T={'frente':(0,3,2.32,(0,0,.365),85,(1200,1440)),'espalda':(180,5,2.32,(0,0,.365),85,(1200,1440)),'tres_izq':(-38,7,2.32,(0,0,.365),85,(1200,1440)),'tres_der':(38,7,2.32,(0,0,.365),85,(1200,1440)),'lado':(90,4,2.32,(0,0,.365),85,(1200,1440)),'tres_atras':(145,9,2.32,(0,0,.365),85,(1200,1440)),
 'd_cuello':(-14,20,1.0,(0,-.04,.665),85,(1400,1050)),'d_bordado':(12,6,.55,(.075,-.11,.49),85,(1400,1050)),'d_puno':(140,6,.62,(.24,0,.12),85,(1400,1050)),'d_espalda':(172,14,.95,(0,.05,.64),85,(1400,1050))}
for n in cu:
    g,e,d,t,le,(x,y)=T[n]; g,e=math.radians(g),math.radians(e); t=Vector(t); p=t+Vector((math.sin(g)*math.cos(e),-math.cos(g)*math.cos(e),math.sin(e)))*d
    cam.location=p; cam.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler(); cam.data.lens=le; raiz.rotation_euler=(0,0,g)
    r.resolution_x,r.resolution_y,r.resolution_percentage=x,y,int(esc*100); r.filepath=D+'/r_'+n+'.png'; bpy.ops.render.render(write_still=True); print('hecho',n,flush=True)
if len(a)>2 and os.environ.get('GUARDA'): bpy.ops.wm.save_as_mainfile(filepath=D+'/vermun-estudio.blend')
