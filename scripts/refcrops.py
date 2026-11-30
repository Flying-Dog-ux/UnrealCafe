from PIL import Image, ImageDraw, ImageFont
im = Image.open(r".artifacts/reference.png").convert("RGB")
print("size", im.size)
W,H = im.size
def crop_grid(name, box, scale=1, step=100):
    c = im.crop(box)
    cw,ch = c.size
    c = c.resize((int(cw*scale), int(ch*scale)), Image.LANCZOS)
    d = ImageDraw.Draw(c)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 16)
    except Exception:
        font = ImageFont.load_default()
    for x in range(0, cw+1, step):
        X=int(x*scale)
        d.line([(X,0),(X,c.size[1])], fill=(255,0,0,120), width=1)
        d.text((X+2,2), str(box[0]+x), fill=(255,60,60), font=font)
    for y in range(0, ch+1, step):
        Y=int(y*scale)
        d.line([(0,Y),(c.size[0],Y)], fill=(0,160,255,120), width=1)
        d.text((2,Y+1), str(box[1]+y), fill=(80,200,255), font=font)
    out = f".artifacts/ref-{name}.png"
    c.save(out)
    print(out, c.size)
crop_grid("window", (0, 60, 900, 1100), 1, 100)
crop_grid("shelf", (700, 100, 2100, 900), 1, 100)
crop_grid("cups", (1300, 500, 2100, 950), 2, 50)
crop_grid("stools", (900, 850, 2400, 1556), 1, 100)
crop_grid("fullref", (0, 0, 2588, 1556), 0.643, 100)
