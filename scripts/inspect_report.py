from PIL import Image
im=Image.open(r'C:\Users\tamjl\.dsh\attachments\v1\objects\5c\5cac1972003a0f410c831eea1e837b5eee7d2c99ba100feba3dd51bc11b8300a').convert('RGB')
print('size',im.size)
# crops: shelf area, machine area
im.crop((700,0,1900,650)).save('.artifacts/report-crop-shelf.png')
im.crop((1400,300,2100,850)).save('.artifacts/report-crop-machine.png')
