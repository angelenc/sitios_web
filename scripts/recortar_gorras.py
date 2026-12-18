"""
Recorte sin fondo de las 3 gorras (catálogo UNI+ 2024, página 77: Moun, Albein y Gerou).

Uso: python recortar_gorras.py <catalogo.pdf> <carpeta_salida>

Mismo método que recortar_alimenticio.py (rembg isnet-general-use, alfa de una sola pieza, borde descontaminado), pero
las tres gorras comparten la página 77 y son más anchas que altas: se escalan por el ancho y se centran en el lienzo
de 800x1000 de las demás prendas.
"""
import os
import sys

import numpy as np
import pypdf
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage as ndi

PDF, OUT = sys.argv[1], sys.argv[2]
# clave: (página del PDF, caja de la gorra en la foto de 1080x1080)
PAGINAS = {
    'moun': (77, (600, 225, 1030, 555)),
    'albein': (77, (560, 490, 960, 785)),
    'gerou': (77, (455, 735, 830, 1030)),
}
ANCHO, ANCHO_LIENZO, ALTO_LIENZO = 700, 800, 1000


def foto_de(pdf, pagina):
    img = pdf.pages[pagina - 1].images[0]
    os.makedirs(f'{OUT}/_paginas', exist_ok=True)
    ruta = f'{OUT}/_paginas/p{pagina}.png'
    open(ruta, 'wb').write(img.data)
    return Image.open(ruta).convert('RGB')


def alfa_limpio(a, n):
    """Núcleo de la prenda: una sola pieza, sin huecos."""
    m = a >= 140
    lab, k = ndi.label(m)
    if k > 1:
        tam = ndi.sum(m, lab, np.arange(1, k + 1))
        m = lab == (np.argmax(tam) + 1)
    return ndi.binary_fill_holes(m)


def descontaminar(rgb, nucleo):
    """El color de los 3 px de borde se toma del píxel de tela más cercano de adentro."""
    interior = ndi.binary_erosion(nucleo, iterations=3)
    _, (iy, ix) = ndi.distance_transform_edt(~interior, return_indices=True)
    fuera = ~interior
    rgb2 = rgb.copy()
    rgb2[fuera] = rgb[iy[fuera], ix[fuera]]
    return rgb2


def main():
    pdf = pypdf.PdfReader(PDF)
    sesion = new_session('isnet-general-use')
    os.makedirs(f'{OUT}/recorte', exist_ok=True)
    os.makedirs(f'{OUT}/foto', exist_ok=True)
    for n, (pagina, caja) in PAGINAS.items():
        foto = foto_de(pdf, pagina)
        corte = foto.crop(caja)
        sal = remove(corte, session=sesion, post_process_mask=True)
        a = np.array(sal)[..., 3].astype(np.float32)
        nucleo = alfa_limpio(a, n)
        rgb = np.array(corte).astype(np.uint8)
        rgb = descontaminar(rgb, nucleo)
        # Contorno: núcleo suavizado 1 px (antialias), sin pasar al fondo
        suave = ndi.gaussian_filter(nucleo.astype(np.float32), 0.8)
        suave = np.where(ndi.binary_erosion(nucleo, iterations=1), 1.0, suave)
        alfa = (np.clip(suave, 0, 1) * 255).astype(np.uint8)
        ys, xs = np.where(nucleo)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        rgba = Image.fromarray(np.dstack([rgb, alfa]), 'RGBA').crop((x0, y0, x1, y1))
        escala = ANCHO / rgba.width
        nuevo = (ANCHO, round(rgba.height * escala))
        # Se escala con alfa premultiplicado para que el filo no arrastre color de fuera
        premult = np.array(rgba).astype(np.float32)
        premult[..., :3] *= premult[..., 3:4] / 255
        canales = [Image.fromarray(premult[..., i]).resize(nuevo, Image.LANCZOS) for i in range(4)]
        arr = np.stack([np.array(c) for c in canales], axis=2)
        a2 = np.clip(arr[..., 3], 0, 255)
        rgb2 = np.where(a2[..., None] > 0, arr[..., :3] / np.maximum(a2[..., None], 1) * 255, 0)
        arr = np.dstack([np.clip(rgb2, 0, 255), a2]).astype(np.uint8)
        lienzo = Image.new('RGBA', (ANCHO_LIENZO, ALTO_LIENZO), (0, 0, 0, 0))
        lienzo.paste(Image.fromarray(arr, 'RGBA'), ((ANCHO_LIENZO - nuevo[0]) // 2, (ALTO_LIENZO - nuevo[1]) // 2))
        lienzo.save(f'{OUT}/recorte/{n}.png', optimize=True)
        # Foto original de la página: la prenda con un poco de margen, como en /polos/*.jpg
        m = 24
        foto.crop((max(0, caja[0] + x0 - m), max(0, caja[1] + y0 - m), min(1080, caja[0] + x1 + m),
                   min(1080, caja[1] + y1 + m))).save(f'{OUT}/foto/{n}.jpg', quality=90)
        print(n, 'recorte', lienzo.size, 'foto', Image.open(f'{OUT}/foto/{n}.jpg').size)


if __name__ == '__main__':
    main()
