"""
Recorte sin fondo de una prenda del catálogo, para las secciones nuevas (chamarras y equipo de trabajo). Es el método de
recortar_camisas.py como función: rembg, alfa de una pieza sin huecos, filo descontaminado y lienzo de 800x1000.

    from recorte_comun import pagina, recortar, guardar
    img = recortar(pagina(28), (560, 300, 1000, 940))
"""
import io

import numpy as np
import pypdf
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage as ndi

ALTO, ANCHO_LIENZO, ALTO_LIENZO, Y0 = 820, 800, 1000, 90
_pdf = None
_sesiones = {}


def pagina(n, pdf='docs/catalogo-2024.pdf'):
    """La página como foto RGB de 1080x1080, sin pérdida."""
    global _pdf
    _pdf = _pdf or pypdf.PdfReader(pdf)
    fotos = [Image.open(io.BytesIO(i.data)) for i in _pdf.pages[n - 1].images]
    return max(fotos, key=lambda i: i.width * i.height).convert('RGB')


def alfa_rembg(corte, modelo='isnet-general-use'):
    """Alfa 0..255 que propone rembg; el otro modelo instalado es 'u2net'."""
    s = _sesiones.setdefault(modelo, None) or new_session(modelo)
    _sesiones[modelo] = s
    return np.array(remove(corte, session=s, post_process_mask=True))[..., 3]


def nucleo_de(alfa, umbral=140):
    """Una sola pieza, sin huecos. Si la prenda tiene huecos reales (brazo y cuerpo), quitarlos después con `quitar`."""
    m = alfa >= umbral
    lab, k = ndi.label(m)
    if k > 1:
        m = lab == (np.argmax(ndi.sum(m, lab, np.arange(1, k + 1))) + 1)
    return ndi.binary_fill_holes(m)


def recortar(foto, caja, modelo='isnet-general-use', quitar=None, agregar=None):
    """RGBA de 800x1000 con la prenda de y=90 a y=909. `quitar` y `agregar`: máscaras booleanas del tamaño de la caja que
    corrigen a rembg (manos del maniquí, huecos entre brazo y cuerpo, una manga que se perdió)."""
    corte = foto.crop(caja)
    nucleo = nucleo_de(alfa_rembg(corte, modelo))
    if agregar is not None:
        nucleo = nucleo | agregar
    if quitar is not None:
        nucleo = nucleo & ~quitar
    rgb = np.array(corte)
    # El color de los 3 px del filo sale de la tela de adentro, nunca del fondo
    interior = ndi.binary_erosion(nucleo, iterations=3)
    _, (iy, ix) = ndi.distance_transform_edt(~interior, return_indices=True)
    rgb = np.where(interior[..., None], rgb, rgb[iy, ix])
    suave = np.where(ndi.binary_erosion(nucleo), 1.0, ndi.gaussian_filter(nucleo.astype(np.float32), 0.8)).clip(0, 1)
    ys, xs = np.where(nucleo)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    premult = np.dstack([rgb * suave[..., None], suave * 255]).astype(np.float32)[y0:y1, x0:x1]
    escala = min(ALTO / (y1 - y0), (ANCHO_LIENZO - 10) / (x1 - x0))
    nuevo = (round((x1 - x0) * escala), round((y1 - y0) * escala))
    # Se escala con alfa premultiplicado para que el filo no arrastre color de fuera
    arr = np.dstack([np.array(Image.fromarray(premult[..., i]).resize(nuevo, Image.LANCZOS)) for i in range(4)])
    a = arr[..., 3].clip(0, 255)
    color = np.where(a[..., None] > 0, arr[..., :3] / np.maximum(a[..., None], 1) * 255, 0)
    prenda = Image.fromarray(np.dstack([color, a]).clip(0, 255).astype(np.uint8), 'RGBA')
    lienzo = Image.new('RGBA', (ANCHO_LIENZO, ALTO_LIENZO), (0, 0, 0, 0))
    lienzo.paste(prenda, ((ANCHO_LIENZO - nuevo[0]) // 2, Y0))
    return lienzo


def guardar(img, carpeta, clave):
    """PNG (fuente del mapa) y WebP sin pérdida en public/<carpeta>-recorte/."""
    ruta = f'public/{carpeta}-recorte/{clave}'
    img.save(f'{ruta}.png', optimize=True)
    img.save(f'{ruta}.webp', lossless=True, method=6, exact=True)
