import sys
from PIL import Image, ImageFilter, ImageDraw
src, dst = sys.argv[1], sys.argv[2]
def borrar(nome, rects, r=9):
    im = Image.open(f"{src}/{nome}").convert("RGB")
    for x0, y0, x1, y1 in rects:
        box = (x0, y0, x1, y1)
        reg = im.crop(box)
        # reduz e amplia (pixel macio) + desfoque: texto ilegível
        w, h = reg.size
        reg = reg.resize((max(1, w // 8), max(1, h // 8)), Image.BILINEAR).resize((w, h), Image.BILINEAR)
        reg = reg.filter(ImageFilter.GaussianBlur(r))
        im.paste(reg, box)
    im.save(f"{dst}/{nome}", quality=95)
borrar("clinica-lista.jpg", [(198, 440, 368, 480), (206, 680, 304, 708), (206, 769, 300, 797)])
borrar("clinica-testes.jpg", [(312, 480, 552, 534), (52, 606, 520, 668), (52, 668, 520, 778), (70, 922, 528, 990)])
borrar("clinica-agenda.jpg", [(912-600, 480, 1152-600, 534)])
for n in ("clinica-ficha.jpg", "clinica-sessoes.jpg"):
    Image.open(f"{src}/{n}").save(f"{dst}/{n}", quality=95)
