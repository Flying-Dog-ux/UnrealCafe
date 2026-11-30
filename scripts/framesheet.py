from PIL import Image, ImageDraw, ImageFont
import glob, os
files=sorted(glob.glob('.artifacts/framelab/*.png'))
font=ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 20)
w,h=800,450
sheet=Image.new('RGB',(w, (h+28)*len(files)),(15,12,9)); d=ImageDraw.Draw(sheet)
for i,f in enumerate(files):
    im=Image.open(f).convert('RGB').resize((w,h), Image.LANCZOS)
    y=i*(h+28); sheet.paste(im,(0,y+28)); d.text((6,y+3), os.path.basename(f), fill=(240,220,180), font=font)
sheet.save('.artifacts/framelab/sheet.jpg', quality=90)
print(sheet.size)
