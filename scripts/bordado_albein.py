"""
Gorra Albein: conserva el bordado «UBS» real de la foto. Traza su contorno a mano, le da nitidez y refuerza el marino de la S.

Uso: python bordado_albein.py <recorte original de Albein> <carpeta de salida>
El recorte original (sin retocar) está en git: git show 6306aaa:public/gorras-recorte/albein.webp > albein-original.webp
Escribe mapa.png (a public/gorras-mascaras/albein.png) y albein.png/.webp (a public/gorras-recorte/).
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

ENTRADA, SALIDA = sys.argv[1], sys.argv[2]
K=4
f=lambda pts,o,s:[((o[0]+x/s)*K,(o[1]+y/s)*K) for x,y in pts]
A=lambda p:f(p,(282,298),7); B7=A
U=A([(0,325),(325,232),(355,258),(410,395),(398,420),(340,440),(455,800),(500,890),(560,945),(620,955),(690,925),(722,870),(715,820),(548,385),(460,400),(392,218),(760,112),(830,180),(858,275),(825,292),(760,300),(900,650),(962,820),(955,900),(920,990),(860,1055),(760,1110),(640,1150),(540,1150),(430,1130),(360,1090),(300,1025),(250,940),(105,530),(20,525),(0,500)])
B=A([(778,100),(900,85),(1080,75),(1180,105),(1260,180),(1315,290),(1322,390),(1295,440),(1250,478),(1360,540),(1450,640),(1505,760),(1515,830),(1480,880),(1400,900),(1165,940),(1150,915),(1105,800),(1150,780),(1010,420),(915,250),(850,265),(830,190)])
H=[A([(1108,265),(1165,270),(1215,335),(1228,385),(1190,392),(1145,335)]),A([(1262,575),(1300,580),(1365,665),(1385,735),(1372,765),(1335,772),(1290,680)])]
S=f([(70,100),(130,95),(230,160),(285,120),(330,230),(450,480),(540,720),(630,920),(665,1100),(670,1185),(580,1180),(470,1080),(380,940),(330,820),(305,750),(345,735),(420,800),(440,760),(330,660),(210,500),(100,280),(65,170)],(460,305),10)
m=Image.new('L',(800*K,1000*K),0); d=ImageDraw.Draw(m)
for p in (U,B,S): d.polygon(p,fill=255)
for h in H: d.polygon(h,fill=0)
cob=np.array(m.resize((800,1000),Image.BOX))/255
r=Image.open(ENTRADA).convert('RGBA')
vis=np.array(r)[...,3]>=20
n=np.where(vis,2,0).astype(np.uint8)
n[(np.array(r)[...,3]>0)&~vis]=7
n[(cob>=0.5)&vis]=7  # 7 no se pinta: el bordado queda como en la foto
Image.fromarray(n*32,'L').save(SALIDA+'/mapa.png')
# recorte retocado: nitidez solo en el bordado y los trazos marinos de la S reforzados (mismo recorrido que la foto)
nit=np.array(r.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.6,percent=110,threshold=2))).astype(float)
base=np.array(r).astype(float)
w=np.array(Image.fromarray((cob*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)))[...,None]/255
base[...,:3]=base[...,:3]*(1-w)+nit*w
t=Image.new('L',(800*K,1000*K),0); d=ImageDraw.Draw(t)
def trazo(pts,an):
    p=[(x*K,y*K) for x,y in pts]
    for i,(a,b) in enumerate(zip(p,p[1:])):
        wa=an[i]*K; d.line([a,b],fill=255,width=int(wa))
    for (x,y),wd in zip(p,an): d.ellipse([x-wd*K/2,y-wd*K/2,x+wd*K/2,y+wd*K/2],fill=255)
trazo([(474.5,323),(476.5,333),(481,345),(489,356),(498,366),(507,375),(512,383),(516,393)],[1.6,2.8,3.6,4.2,4.6,4.4,3.8,3])
trazo([(498.5,387),(501,393),(505,401),(509,409),(514,414),(518,414)],[1.6,2.6,3.2,3.2,2.8,2])
a=(np.array(t.resize((800,1000),Image.BOX))/255*((cob>0)&vis))[...,None]
tinta=np.array([42,48,66.])
lum=base[...,:3].mean(2,keepdims=True)
base[...,:3]=base[...,:3]*(1-a)+(tinta+(lum-lum.mean())*0.04)*a
# C2: ademas se aplana la luz de la tela en el anillo pegado al parche (la sombra/brillo del relieve salia como motas)
b=base
nucleo=cob>=0.5
anillo=(ndi.distance_transform_edt(~nucleo)<=5)&~nucleo&vis
fuera=(vis&~nucleo).astype(float)
lum=b[...,:3]@[0.2126,0.7152,0.0722]
media=ndi.gaussian_filter(lum*fuera,6)/np.maximum(ndi.gaussian_filter(fuera,6),1e-3)
fac=np.where(anillo,(0.25*lum+0.75*media)/np.maximum(lum,1),1)[...,None]
b[...,:3]*=fac
final=Image.fromarray(b.clip(0,255).astype(np.uint8),'RGBA')
final.save(SALIDA+'/albein.png')
final.save(SALIDA+'/albein.webp',lossless=True)
