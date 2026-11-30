from PIL import Image, ImageDraw, ImageFont
import numpy as np
ids=['s09','s32','s03','s35','s11','s24','s26']
ref=Image.open('.artifacts/reference.png').convert('RGB').resize((1663,1000), Image.LANCZOS)
font=ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 26)
# side-by-side ref and ours
canvas=Image.new('RGB', (1663*2, 1000+34), (15,12,9))
canvas.paste(ref,(0,34))
for name in ids:
    pass
# contact pairs: ref on left, candidate right, downscaled 2 cols per row? use one row per candidate
row_w=830; row_h=500
sheet=Image.new('RGB',(row_w*2, (row_h+30)*len(ids)),(15,12,9)); d=ImageDraw.Draw(sheet)
for i,name in enumerate(ids):
    ours=Image.open(f'.artifacts/camtop/{name}.png').convert('RGB').resize((row_w,row_h),Image.LANCZOS)
    r=ref.resize((row_w,row_h),Image.LANCZOS)
    y=i*(row_h+30)
    sheet.paste(r,(0,y+30)); sheet.paste(ours,(row_w,y+30))
    d.text((6,y+2), f"{name}  |  reference (left)  vs render (right)", fill=(240,220,180), font=font)
sheet.save('.artifacts/camtop/pairs.jpg', quality=90)
print(sheet.size)
