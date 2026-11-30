from PIL import Image
im = Image.open(r".artifacts/reference.png").convert("RGB")
im.thumbnail((1664, 1000), Image.LANCZOS)
im.save(r"public/debug/reference.jpg", quality=88)
print(im.size)
