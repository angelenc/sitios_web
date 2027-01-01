"""Patrón de la Camisa Vermun en mm, medido sobre public/camisas/vermun.jpg (1 px = 1,17 mm).
x: derecha de quien mira, y: hacia abajo desde arriba, z: hacia quien mira."""
import math
def clamp(v,a=0.,b=1.): return max(a,min(b,v))
def mix(a,b,t): return a+(b-a)*t
def smooth(a,b,v):
    t=clamp((v-a)/(b-a)); return t*t*(3-2*t)
def curva(c,x):
    n=len(c)-1
    if x<=c[0][0]: return c[0][1]
    if x>=c[n][0]: return c[n][1]
    i=0
    while x>c[i+1][0]: i+=1
    def p(k):
        a,b=max(0,k-1),min(n,k+1); return (c[b][1]-c[a][1])/(c[b][0]-c[a][0])
    h=c[i+1][0]-c[i][0]; t=(x-c[i][0])/h; t2,t3=t*t,t*t*t
    return (2*t3-3*t2+1)*c[i][1]+(t3-2*t2+t)*h*p(i)+(3*t2-2*t3)*c[i+1][1]+(t3-t2)*h*p(i+1)
CUELLO,HOMBRO,ALTO,CAIDA=85.,200.,150.,.56
PUNTA=ALTO+(HOMBRO-CUELLO)*CAIDA
AXILA=402.
BASE_V=246.
CADERA=[(AXILA,179),(480,170),(575,163),(680,166),(790,173),(870,178)]
def ancho(y):
    if y<=PUNTA: return HOMBRO
    if y>AXILA: return curva(CADERA,y)
    q=(y-PUNTA)/(AXILA-PUNTA); return mix(HOMBRO,179,q)-11*math.sin(math.pi*q)
def linea(dx): return ALTO+max(0,abs(dx)-CUELLO)*CAIDA
def arco(dx): return math.sqrt(max(0,1-(dx/CUELLO)**2))
def borde(dx,del_):
    a=abs(dx)
    if a>=CUELLO: return linea(dx)
    if not del_: return ALTO+7*arco(dx)
    return ALTO+(BASE_V-ALTO)*(1-(a/CUELLO)**1.25)   # la V abierta hasta el primer botón
def ruedo(u,del_): return 783+(62 if del_ else 78)*(1-abs(u)**2.9)
FRENTE=[(150,80),(215,95),(300,113),(380,122),(470,112),(575,100),(690,108),(870,116)]
ATRAS=[(150,72),(215,94),(300,108),(400,104),(500,90),(590,84),(700,98),(870,106)]
def torso(u,y,del_,dentro=0.):
    dx=u*ancho(y); q=clamp((y-PUNTA)/(AXILA-PUNTA))
    sisa=(57 if del_ else 55)*2*math.sqrt(q*(1-q))
    perfil=math.sqrt(max(0,1-abs(u)**2.35))
    c=math.sqrt(clamp((y-linea(dx)+(22 if del_ else 34)*arco(dx)**2)/(82 if del_ else 62)))
    z=(sisa*abs(u)**9+curva(FRENTE if del_ else ATRAS,y)*perfil)*c
    return (dx,y,z if del_ else -z)
FX=[(0,200),(.12,238),(.26,262),(.45,274),(.7,280),(1,282)]
FY=[(0,PUNTA),(.12,262),(.26,328),(.45,430),(.7,566),(1,722)]
DX=[(0,179),(.12,184),(.26,186),(.45,189),(.7,192),(1,199)]
DY=[(0,AXILA),(.12,416),(.26,448),(.45,512),(.7,604),(1,716)]
FONDO=[(0,57),(.2,63),(.45,59),(.7,53),(1,42)]
def manga(lado,vuelta,s):
    a=vuelta*2*math.pi; c,z=math.cos(a),math.sin(a)
    fx,fy,dx,dy=curva(FX,s),curva(FY,s),curva(DX,s),curva(DY,s)
    p=(lado*((fx+dx)/2+(fx-dx)/2*c),(fy+dy)/2+(fy-dy)/2*c,8*s*s+z*curva(FONDO,s))
    k=smooth(0,.14,s)
    if k>=1: return p
    n=torso(lado,mix(PUNTA,AXILA,(1-c)/2),a<=math.pi)
    return tuple(mix(n[i],p[i],k) for i in range(3))
def puno(lado,vuelta,v):
    """Continúa el final de la manga: 66 mm de alto."""
    a=vuelta*2*math.pi; p=manga(lado,vuelta,1.); q=manga(lado,vuelta,.94)
    cx=lado*(282+199)/2; k=.985-.02*v
    return (cx+(p[0]-cx)*k+lado*2*v,p[1]+67*v,8+(p[2]-8)*k+3*v)
def B(p): return (p[0]/1000,-p[2]/1000,(850-p[1])/1000)   # a metros de Blender
