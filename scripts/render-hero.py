"""Render the hero's original geometric study from individually bevelled aluminium fins."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1780, 1540
angles = np.linspace(0, 2*np.pi, 55, endpoint=False)
eye = np.array([3.5, -7.5, 3.7])
eye /= np.linalg.norm(eye)
right = np.cross([0,0,1], eye)
right /= np.linalg.norm(right)
up = np.cross(eye, right)
def unit(v):
    return v / np.linalg.norm(v)
def pose(t):
    return np.array([1.12*np.cos(t)+.25*np.sin(2*t+.7), .55*np.sin(2*t-.55), 1.08*np.sin(t)+.12*np.cos(2*t)])
def profile(t):
    center=pose(t)
    normal=unit(pose(t+.001)-pose(t-.001))
    along=unit(np.cross(normal, [0,1,0]))
    side=unit(np.cross(normal,along))
    a=.75*t+.55*np.sin(t+.5)
    p=along*np.cos(a)+side*np.sin(a)
    q=-along*np.sin(a)+side*np.cos(a)
    points=np.array([center+p*(.44+.1*np.sin(t))*np.sign(np.cos(v))*abs(np.cos(v))**.63 + q*.28*np.sign(np.sin(v))*abs(np.sin(v))**.63 for v in angles])
    return points,normal
faces=[]
for t in np.linspace(0,2*np.pi,150,endpoint=False):
    edge,normal=profile(t)
    for sign in [-1,1]:
        points=edge+sign*.015*normal
        faces.append((points,sign*normal,False))
    for k in range(len(edge)):
        a,b=edge[k],edge[(k+1)%len(edge)]
        side=unit(np.cross(b-a,normal))
        if np.dot(side,(a+b)*.5-pose(t))<0:side=-side
        faces.append((np.array([a-.015*normal,b-.015*normal,b+.015*normal,a+.015*normal]),side,True))
allpoints=np.concatenate([f[0] for f in faces])
X=allpoints@right; Y=allpoints@up
scale=min((W*.88)/np.ptp(X),(H*.78)/np.ptp(Y))
ox=W*.51-scale*(X.min()+X.max())*.5
oy=H*.47+scale*(Y.min()+Y.max())*.5
im=Image.new("RGB",(W,H),(246,246,244))
grid=ImageDraw.Draw(im)
for x in range(0,W,85):grid.line((x,0,x,H),fill=(235,235,233),width=1)
for y in range(0,H,85):grid.line((0,y,W,y),fill=(235,235,233),width=1)
shadow=Image.new("L",(W,H));sd=ImageDraw.Draw(shadow)
sd.ellipse((W*.28,H*.84,W*.79,H*.90),fill=78)
im.paste((43,43,41),mask=shadow.filter(ImageFilter.GaussianBlur(34)))
draw=ImageDraw.Draw(im)
for vertices,n,edge in sorted(faces,key=lambda f: f[0].mean(axis=0)@eye):
    reflection=2*(n@eye)*n-eye
    v=reflection
    strip=np.exp(-((v@unit(np.array([-.4,.24,1]))-.55)/.23)**2)
    tone=38+130*max(n@unit(np.array([-3,-4,6])),0)+73*strip+10*n[2]
    if edge:tone+=14
    g=int(np.clip(tone,25,251))
    pts=list(zip(ox+scale*(vertices@right),oy-scale*(vertices@up)))
    draw.polygon(pts,fill=(g,g,max(0,g-1)))
path=Path(__file__).resolve().parents[1]/"public/assets/images/backgrounds"
path.mkdir(parents=True,exist_ok=True)
for width in (680,800,1120,1600):
    im.resize((width,round(H*width/W)),Image.Resampling.LANCZOS).save(path/f"form-{width}.webp",quality=83,method=6)
