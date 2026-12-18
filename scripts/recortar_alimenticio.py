"""
Recorte sin fondo de las 4 prendas de Equipo alimenticio (catálogo UNI+ 2024, páginas 36 a 39).

Uso: python recortar_alimenticio.py <catalogo.pdf> <carpeta_salida>

Saca la foto de cada página del PDF, la recorta con rembg (modelo isnet-general-use, ya en ~/.rembg), limpia el
alfa y deja el recorte en un lienzo de 800x1000 con la misma composición que los polos (prenda de y=90 a y=909).
El borde se descontamina: el color de los píxeles del filo sale de la tela de adentro, nunca del fondo morado de
la página (así no hay halo).
"""
import os
import sys

import numpy as np
import pypdf
from PIL import Image, ImageDraw
from rembg import new_session, remove
from scipy import ndimage as ndi

PDF, OUT = sys.argv[1], sys.argv[2]
# clave: (página del PDF, caja de la prenda en la foto de 1080x1080)
PAGINAS = {
    'baki': (36, (520, 280, 1040, 920)),
    'premon': (37, (570, 255, 1010, 900)),
    'service': (38, (550, 295, 990, 985)),
    'simter': (39, (590, 320, 1010, 960)),
}
# Restos del soporte que rembg deja pegados a la prenda: cajas (x0, y0, x1, y1) del recorte de 800x1000 que se borran
# (Baki: la pieza gris del soporte que asoma bajo el dobladillo)
BORRAR: dict = {
    'baki': [(448, 881, 530, 920), (470, 878, 530, 881)],
}
ALTO, ANCHO_LIENZO, ALTO_LIENZO, Y0 = 820, 800, 1000, 90

# Retoque: cajas (x0, y0, x1, y1) del recorte de 800x1000 donde lo rojo se rellena con la tela de alrededor.
# Baki: el remate rojo de la línea del bolsillo en el borde de la manga derecha se veía como un punto rojo suelto.
RETOQUE_ROJO = {
    'baki': [(628, 372, 652, 390)],
}

# Simter: isnet pierde la manga derecha (blanca de lunares sobre el gris y el azul del fondo) y u2net la detecta pero
# también mete el hueco de fondo entre el mandil y la manga. Se toma la manga de u2net dentro de este contorno
# (coordenadas de la caja de recorte), sin lo colorido (fondo lavanda y azul) ni el gris plano del fondo, y se quita
# de isnet el hueco que junto al mandil marca como prenda.
MANGA_DERECHA = {
    'simter': {
        'contorno': [(297, 66), (335, 74), (353, 98), (360, 160), (362, 240), (372, 300), (386, 360), (394, 420),
                     (402, 470), (404, 505), (364, 518), (338, 504), (333, 490), (325, 470), (315, 440), (309, 400),
                     (303, 360), (301, 335), (301, 190), (297, 150), (296, 100)],
        'hueco': (286, 180, 304, 340),
        # Rendija de fondo entre la manga izquierda y el mandil (caja ajustada para no tocar los blancos de la manga):
        # lo claro y sin color a menos de 9 px del borde oscuro del mandil
        'rendija_izq': (100, 190, 116, 314),
    },
}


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


def retocar_rojo(lienzo, caja):
    """Rellena lo rojo de la caja (más 2 px de su filo) con el color del píxel opaco y oscuro más cercano."""
    arr = np.array(lienzo)
    x0, y0, x1, y1 = caja
    rgb = arr[..., :3].astype(np.float32) / 255
    rojo = np.zeros(arr.shape[:2], bool)
    sub = rgb[y0:y1, x0:x1]
    rojo[y0:y1, x0:x1] = (sub[..., 0] - np.maximum(sub[..., 1], sub[..., 2]) > 0.06) & (arr[y0:y1, x0:x1, 3] > 0)
    rojo = ndi.binary_dilation(rojo, iterations=2)
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    fuente = (arr[..., 3] == 255) & ~rojo & (lum < 0.22)
    _, (iy, ix) = ndi.distance_transform_edt(~fuente, return_indices=True)
    arr[rojo, :3] = arr[iy[rojo], ix[rojo], :3]
    return Image.fromarray(arr, 'RGBA')


def agregar_manga(n, corte, a, sesion_u2):  # devuelve (alfa, píxeles a quitar)
    """Suma la manga derecha de u2net (ver MANGA_DERECHA) al alfa de isnet y quita el hueco de fondo junto al mandil."""
    cfg = MANGA_DERECHA[n]
    h, w = a.shape
    px = np.array(corte).astype(np.float32)
    mx, mn = px.max(axis=2), px.min(axis=2)
    sat = (mx - mn) / (mx + 1e-3)
    lum = px.mean(axis=2)
    u2 = np.array(remove(corte, session=sesion_u2))[..., 3] >= 140
    lienzo = Image.new('L', (w, h), 0)
    ImageDraw.Draw(lienzo).polygon(cfg['contorno'], fill=255)
    dentro = np.array(lienzo) > 0
    m = ndi.uniform_filter(lum, 3)
    desv = np.sqrt(np.maximum(ndi.uniform_filter(lum * lum, 3) - m * m, 0))
    colorido = (sat > 0.10) & (mx > 60)
    gris_plano = (sat < 0.03) & (np.abs(lum - 238) < 4) & (desv < 2.5)
    cand = ndi.binary_opening(dentro & u2 & ~colorido & ~gris_plano, iterations=1)
    lab, k = ndi.label(cand)
    cand = lab == (np.argmax(ndi.sum(cand, lab, np.arange(1, k + 1))) + 1)
    cand = ndi.binary_fill_holes(ndi.binary_closing(cand, iterations=2))
    x0, y0, x1, y1 = cfg['hueco']
    hueco = np.zeros((h, w), bool)
    hueco[y0:y1, x0:x1] = True
    a = a.copy()
    quitar = hueco & (lum > 120) & ~cand
    x0, y0, x1, y1 = cfg['rendija_izq']
    caja = np.zeros((h, w), bool)
    caja[y0:y1, x0:x1] = True
    dist_mandil = ndi.distance_transform_edt(~(lum < 45))
    liso = np.sqrt(np.maximum(ndi.uniform_filter(lum * lum, 3) - ndi.uniform_filter(lum, 3) ** 2, 0)) < 8
    quitar |= caja & (lum > 150) & (sat < 0.12) & ((dist_mandil < 9) | ((dist_mandil < 16) & liso))
    a[quitar] = 0
    a[cand] = 255
    # Se devuelve también lo que hay que quitar: son huecos cerrados por arriba y por abajo y fill_holes los rellenaría
    return a, quitar


def main():
    pdf = pypdf.PdfReader(PDF)
    sesion = new_session('isnet-general-use')
    sesion_u2 = new_session('u2net') if MANGA_DERECHA else None
    os.makedirs(f'{OUT}/recorte', exist_ok=True)
    os.makedirs(f'{OUT}/foto', exist_ok=True)
    for n, (pagina, caja) in PAGINAS.items():
        foto = foto_de(pdf, pagina)
        corte = foto.crop(caja)
        sal = remove(corte, session=sesion, post_process_mask=True)
        a = np.array(sal)[..., 3].astype(np.float32)
        quitar = np.zeros(a.shape, bool)
        if n in MANGA_DERECHA:
            a, quitar = agregar_manga(n, corte, a, sesion_u2)
        nucleo = alfa_limpio(a, n) & ~quitar
        rgb = np.array(corte).astype(np.uint8)
        rgb = descontaminar(rgb, nucleo)
        # Contorno: núcleo suavizado 1 px (antialias), sin pasar al fondo
        suave = ndi.gaussian_filter(nucleo.astype(np.float32), 0.8)
        suave = np.where(ndi.binary_erosion(nucleo, iterations=1), 1.0, suave)
        alfa = (np.clip(suave, 0, 1) * 255).astype(np.uint8)
        ys, xs = np.where(nucleo)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        rgba = Image.fromarray(np.dstack([rgb, alfa]), 'RGBA').crop((x0, y0, x1, y1))
        escala = ALTO / rgba.height
        nuevo = (round(rgba.width * escala), ALTO)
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
        for bx0, by0, bx1, by1 in BORRAR.get(n, []):
            lienzo.paste((0, 0, 0, 0), (bx0, by0, bx1, by1))
        for bx0, by0, bx1, by1 in RETOQUE_ROJO.get(n, []):
            lienzo = retocar_rojo(lienzo, (bx0, by0, bx1, by1))
        lienzo.save(f'{OUT}/recorte/{n}.png', optimize=True)
        # Foto original de la página: la prenda con un poco de margen, como en /polos/*.jpg
        m = 24
        foto.crop((max(0, caja[0] + x0 - m), max(0, caja[1] + y0 - m), min(1080, caja[0] + x1 + m),
                   min(1080, caja[1] + y1 + m))).save(f'{OUT}/foto/{n}.jpg', quality=90)
        print(n, 'recorte', lienzo.size, 'foto', Image.open(f'{OUT}/foto/{n}.jpg').size)


if __name__ == '__main__':
    main()
