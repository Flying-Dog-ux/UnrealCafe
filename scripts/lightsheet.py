from PIL import Image, ImageDraw, ImageFont
import glob, os
files=sorted(glob.glob('.artifacts/lightlab/*.png'))
font=ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 20)
w,h=600,338
sheet=Image.new('RGB',(w*2, (h+28)*((len(files)+1)//2)),(15,12,9)); d=ImageDraw.Draw(sheet)
for i,f in enumerate(files):
    im=Image.open(f).convert('RGB').resize((w,h), Image.LANCZOS)
    x=(i%2)*w; y=(i//2)*(h+28)
    sheet.paste(im,(x,y+28)); d.text((x+6,y+3), os.path.basename(f), fill=(240,220,180), font=font)
sheet.save('.artifacts/lightlab/sheet.jpg', quality=90)
print(sheet.size)
