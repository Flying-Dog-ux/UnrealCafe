from PIL import Image, ImageDraw, ImageFont
import glob, os
files=sorted(glob.glob('.artifacts/mobilecam/*.png'))
font=ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 18)
w,h=260,563
cols=4; rows=(len(files)+cols-1)//cols
sheet=Image.new('RGB',(w*cols,(h+26)*rows),(15,12,9)); d=ImageDraw.Draw(sheet)
for i,f in enumerate(files):
    im=Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS)
    x=(i%cols)*w; y=(i//cols)*(h+26)
    sheet.paste(im,(x,y+26)); d.text((x+4,y+2),os.path.basename(f),fill=(240,220,180),font=font)
sheet.save('.artifacts/mobilecam/sheet.jpg',quality=90)
print(sheet.size)
