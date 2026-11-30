from PIL import Image, ImageDraw, ImageFont
im = Image.open(r".artifacts/reference.png").convert("RGB")
font=ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 15)
def crop_grid(name, box, scale=2, step=50):
    c=im.crop(box); cw,ch=c.size
    c=c.resize((cw*scale,ch*scale), Image.LANCZOS)
    d=ImageDraw.Draw(c)
    for x in range(0, cw+1, step):
        X=x*scale
        d.line([(X,0),(X,c.size[1])], fill=(255,0,0), width=1)
        d.text((X+2,2), str(box[0]+x), fill=(255,80,80), font=font)
    for y in range(0, ch+1, step):
        Y=y*scale
        d.line([(0,Y),(c.size[0],Y)], fill=(0,150,255), width=1)
        d.text((2,Y+1), str(box[1]+y), fill=(90,200,255), font=font)
    out=f".artifacts/fine-{name}.png"; c.save(out); print(out, c.size)
crop_grid("painting",(450,150,900,650),2,50)
crop_grid("windowedge",(350,50,620,850),2,50)
crop_grid("shelfends",(700,250,2250,750),1,50)
crop_grid("counter",(700,700,2300,1050),1,50)
crop_grid("machine",(1500,550,2200,950),2,50)
