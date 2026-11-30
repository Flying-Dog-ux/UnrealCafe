from PIL import Image, ImageDraw, ImageFont
ids=['K','L','M','N','O','P','Q','R']
font=ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 22)
for kind in ['clean','overlay']:
    ims=[]
    for i in ids:
        im=Image.open(f'.artifacts/camlab2/{i}-{kind}.png').convert('RGB')
        im.thumbnail((830,500), Image.LANCZOS)
        ims.append((i,im))
    w,h=ims[0][1].size
    cols=2; rows=(len(ims)+1)//2
    canvas=Image.new('RGB',(cols*w,rows*(h+34)),(15,12,9)); d=ImageDraw.Draw(canvas)
    for idx,(name,im) in enumerate(ims):
        x=(idx%cols)*w; y=(idx//cols)*(h+34)
        canvas.paste(im,(x,y+34)); d.text((x+8,y+4),name,fill=(240,220,180),font=font)
    canvas.save(f'.artifacts/camlab2/contact-{kind}.jpg')
    print('saved',kind)
