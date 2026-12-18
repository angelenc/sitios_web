"""
Recorte sin fondo de las 4 camisas Oxford (catálogo UNI+ 2024, sección 1, páginas 17 a 20).

Uso: python recortar_camisas.py <catalogo.pdf> <carpeta_salida>

Mismo método que recortar_alimenticio.py: foto de la página, rembg (isnet-general-use), alfa de una sola pieza sin
huecos, descontaminación del filo (el color sale de la tela de adentro, nunca del fondo) y lienzo de 800x1000 con la
prenda de y=90 a y=909. Si la prenda queda más ancha que el lienzo, se reduce para que quepa con 5 px de margen.
"""
import os
import sys

import numpy as np
import pypdf
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage as ndi

PDF, OUT = sys.argv[1], sys.argv[2]
# clave: (página del PDF, caja de la prenda en la foto de 1080x1080)
PAGINAS = {
    'taurus': (17, (500, 240, 1060, 960)),
    'elegant': (18, (490, 255, 1065, 950)),
    'imperial': (19, (480, 245, 1080, 890)),
    'vermun': (20, (520, 250, 1070, 960)),
}
ALTO, ANCHO_LIENZO, ALTO_LIENZO, Y0 = 820, 800, 1000, 90
# Taurus: entre cada manga y el cuerpo rembg deja trozos del fondo (lila y azul). Cajas (x0, y0, x1, y1) del recorte de
# 800x1000 donde se quita lo azulado (azul menos rojo > 15; la tela blanca nunca pasa de 5) y 2 px de su filo.
QUITAR_AZULADO = {
    'taurus': [(190, 540, 260, 870), (540, 530, 630, 770)],
    'elegant': [(570, 440, 606, 520)],
}


def foto_de(pdf, pagina):
    img = pdf.pages[pagina - 1].images[0]
    os.makedirs(f'{OUT}/_paginas', exist_ok=True)
    ruta = f'{OUT}/_paginas/p{pagina}.png'
    open(ruta, 'wb').write(img.data)
    return Image.open(ruta).convert('RGB')


def alfa_limpio(a):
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
        a = np.array(remove(corte, session=sesion, post_process_mask=True))[..., 3].astype(np.float32)
        nucleo = alfa_limpio(a)
        rgb = descontaminar(np.array(corte).astype(np.uint8), nucleo)
        suave = ndi.gaussian_filter(nucleo.astype(np.float32), 0.8)
        suave = np.where(ndi.binary_erosion(nucleo, iterations=1), 1.0, suave)
        alfa = (np.clip(suave, 0, 1) * 255).astype(np.uint8)
        ys, xs = np.where(nucleo)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        rgba = Image.fromarray(np.dstack([rgb, alfa]), 'RGBA').crop((x0, y0, x1, y1))
        escala = min(ALTO / rgba.height, (ANCHO_LIENZO - 10) / rgba.width)
        nuevo = (round(rgba.width * escala), round(rgba.height * escala))
        # Se escala con alfa premultiplicado para que el filo no arrastre color de fuera
        premult = np.array(rgba).astype(np.float32)
        premult[..., :3] *= premult[..., 3:4] / 255
        canales = [Image.fromarray(premult[..., i]).resize(nuevo, Image.LANCZOS) for i in range(4)]
        arr = np.stack([np.array(c) for c in canales], axis=2)
        a2 = np.clip(arr[..., 3], 0, 255)
        rgb2 = np.where(a2[..., None] > 0, arr[..., :3] / np.maximum(a2[..., None], 1) * 255, 0)
        arr = np.dstack([np.clip(rgb2, 0, 255), a2]).astype(np.uint8)
        lienzo = Image.new('RGBA', (ANCHO_LIENZO, ALTO_LIENZO), (0, 0, 0, 0))
        lienzo.paste(Image.fromarray(arr, 'RGBA'), ((ANCHO_LIENZO - nuevo[0]) // 2, Y0))
        if n in QUITAR_AZULADO:
            px = np.array(lienzo)
            rgbf = px[..., :3].astype(np.float32)
            sat = (rgbf.max(axis=2) - rgbf.min(axis=2)) / (rgbf.max(axis=2) + 1e-3)
            # Elegant (coral, saturación ≥ 0.4): también se quita lo claro y sin color que asoma entre manga y cuerpo
            azulado = ((px[..., 2].astype(int) - px[..., 0] > 15) | ((n == 'elegant') & (sat < 0.3))) & (px[..., 3] > 0)
            caja_q = np.zeros(azulado.shape, bool)
            for bx0, by0, bx1, by1 in QUITAR_AZULADO[n]:
                caja_q[by0:by1, bx0:bx1] = True
            quitar = ndi.binary_dilation(azulado & caja_q, iterations=2) & caja_q
            px[..., 3] = (px[..., 3] * (1 - np.clip(ndi.gaussian_filter(quitar.astype(np.float32), 0.8) * 1.5, 0, 1))
                          ).astype(np.uint8)
            px[quitar, 3] = 0
            lienzo = Image.fromarray(px, 'RGBA')
        lienzo.save(f'{OUT}/recorte/{n}.png', optimize=True)
        # Foto original de la página: la prenda con un poco de margen, como en /polos/*.jpg
        m = 24
        foto.crop((max(0, caja[0] + x0 - m), max(0, caja[1] + y0 - m), min(1080, caja[0] + x1 + m),
                   min(1080, caja[1] + y1 + m))).save(f'{OUT}/foto/{n}.jpg', quality=90)
        print(n, 'recorte', nuevo, 'foto', Image.open(f'{OUT}/foto/{n}.jpg').size)


if __name__ == '__main__':
    main()
