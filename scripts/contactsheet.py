from PIL import Image, ImageDraw, ImageFont
import os
ids=['A','B','C','D','E','F','G','H','I','J']
font=ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 22)
def sheet(kind, out, cols=2):
    ims=[]
    for i in ids:
        p=f'.artifacts/camlab/{i}-{kind}.png'
        im=Image.open(p).convert('RGB')
        im.thumbnail((830,500), Image.LANCZOS)
        ims.append((i,im))
    w,h=ims[0][1].size
    rows=(len(ims)+cols-1)//cols
    canvas=Image.new('RGB',(cols*w,rows*(h+34)),(15,12,9))
    d=ImageDraw.Draw(canvas)
    for idx,(name,im) in enumerate(ims):
        x=(idx%cols)*w; y=(idx//cols)*(h+34)
        canvas.paste(im,(x,y+34))
        d.text((x+8,y+4), name, fill=(240,220,180), font=font)
    canvas.save(out)
    print(out, canvas.size)
sheet('overlay','.artifacts/camlab/contact-overlay.jpg',2)
sheet('clean','.artifacts/camlab/contact-clean.jpg',2)
