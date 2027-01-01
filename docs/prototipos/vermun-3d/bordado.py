import json,math
from PIL import Image,ImageDraw,ImageFont
W,H=1200,520; f=ImageFont.truetype('C:/Windows/Fonts/georgiab.ttf',470); out=[]
def llenar(im,ang,color,paso=8.,largo=70):
    px=im.load(); c,s=math.cos(ang),math.sin(ang); R=int(math.hypot(W,H)/2); v=-R; fila=0
    while v<R:
        ini=None
        for u in range(-R,R+1,2):
            x=W/2+u*c-v*s; y=H/2+u*s+v*c; d=0<=x<W and 0<=y<H and px[int(x),int(y)]>127
            if d and ini is None: ini=u
            if not d and ini is not None:
                if u-ini>8:
                    n=max(1,math.ceil((u-ini)/largo)); co=(fila%3-1)*largo/3.5 if n>1 else 0
                    cs=[ini+(u-ini)*k/n+(co if 0<k<n else 0) for k in range(n+1)]
                    for a,b in zip(cs,cs[1:]): out.append([ (W/2+a*c-v*s)/W-.5,(H/2+a*s+v*c-H/2)/W,(W/2+b*c-v*s)/W-.5,(H/2+b*s+v*c-H/2)/W,color])
                ini=None
        v+=paso; fila+=1
x=40
for k,l in enumerate('Uni'):
    im=Image.new('L',(W,H)); d=ImageDraw.Draw(im); d.text((x,-55),l,font=f,fill=255,stroke_width=5); llenar(im,[-.25,.25,-.25][k],0); x+=d.textlength(l,font=f)+6
cx,cy,r=x+115,290,120
for lado in(-1,1):
    im=Image.new('L',(W,H)); d=ImageDraw.Draw(im); pts=[]
    for a in range(0,91,3):
        t=math.radians(a); k=2/.62; pts.append((cx+lado*r*math.cos(t)**(k),cy-r*math.sin(t)**(k)))
    pts+= [(px,2*cy-py) for px,py in pts[::-1]]
    d.polygon(pts,fill=255); llenar(im,lado*.7,1)
json.dump(out,open('bordado.json','w')); print(len(out),x,cx+r)
