"""
Polo Storm: devuelve las mangas amarillas con puño negro, que se perdieron al quitar el fondo.

Uso: python mangas_storm.py <catalogo.pdf> <recorte sin mangas> <mapa sin mangas> <carpeta de salida>
Son los píxeles reales de la página 15 del catálogo, puestos debajo del recorte de siempre. En el mapa van como
«detalles» (4): conservan su color en todas las variantes, como las mangas de Payis.
El recorte y el mapa sin mangas están en git: git show 6306aaa:public/polos-recorte/storm.png (y polos-mascaras).
"""
import sys

import numpy as np
import pypdf
from PIL import Image, ImageDraw
from scipy import ndimage as ndi, optimize

PDF, RECORTE, MAPA, SALIDA = sys.argv[1:5]
ANCHO, ALTO, DETALLES, HALO, PASO = 800, 1000, 4, 7, 32
# Contorno holgado de cada manga en la foto de 1080x1080: por fuera lo afina el fondo y por dentro queda bajo el cuerpo
MANGAS = [
    [(575, 405), (560, 440), (535, 505), (508, 575), (508, 600), (560, 625), (605, 634), (630, 615), (638, 572), (650, 565), (630, 500), (605, 440), (590, 410)],
    [(976, 405), (962, 420), (945, 470), (925, 530), (910, 575), (920, 585), (938, 598), (948, 625), (962, 637), (1000, 628), (1052, 606), (1052, 575), (1035, 520), (1012, 460), (992, 410)],
]

pagina = max((i.image.convert('RGB') for i in pypdf.PdfReader(PDF).pages[14].images), key=lambda i: i.width * i.height)
foto = np.asarray(pagina).astype(float)
rec = np.asarray(Image.open(RECORTE).convert('RGBA')).astype(float)
mapa = np.asarray(Image.open(MAPA)).copy() // PASO

# Dónde cae la foto en el recorte: escala y posición que mejor hacen coincidir el cuerpo
yy, xx = np.where(ndi.binary_erosion(rec[..., 3] > 250, iterations=6))
yy, xx = yy[::23], xx[::23]


def llevar(p, canal, y, x):
    return ndi.map_coordinates(canal, [(y - p[2]) / p[0], (x - p[1]) / p[0]], order=1, mode='nearest')


def error(p):
    return np.mean([np.abs(llevar(p, foto[..., c], yy, xx) - rec[yy, xx, c]).mean() for c in range(3)])


p = min((optimize.minimize(error, [1.2315, dx, dy], method='Nelder-Mead', options={'xatol': 1e-4, 'fatol': 1e-4}) for dx in (-565, -555, -545) for dy in (-238, -230)), key=lambda r: r.fun)
print('escala y posición', p.x.round(3), 'error medio', round(p.fun, 2))
p = p.x

# Manga = lo que hay dentro del contorno y no es el fondo de la página (gris claro, blanco o morado)
borde = Image.new('L', pagina.size, 0)
for m in MANGAS:
    ImageDraw.Draw(borde).polygon(m, fill=255)
r, g, b = foto[..., 0], foto[..., 1], foto[..., 2]
amarillo = (r - b > 45) & (r > 90)
negro = foto.max(-1) < 75
negro[:560] = False  # solo los puños: más arriba lo oscuro es la barra decorativa de la página
manga = (np.asarray(borde) > 0) & (amarillo | negro)
manga = ndi.binary_fill_holes(ndi.binary_closing(manga, iterations=2)) & (np.asarray(borde) > 0)
lab, k = ndi.label(manga)
manga = np.isin(lab, 1 + np.where(ndi.sum(manga, lab, range(1, k + 1)) > 800)[0])
# El filo mezcla el fondo de la página: se quita 1 px y el color se extiende hacia afuera
nucleo = ndi.binary_erosion(manga, iterations=1)
# Del lado del cuerpo se alarga por debajo de él: sin eso quedaban puntos claros en la costura
V, U = np.mgrid[0:foto.shape[0], 0:foto.shape[1]].astype(float)
cuerpo = ndi.map_coordinates(rec[..., 3], [V * p[0] + p[2], U * p[0] + p[1]], order=1, cval=0) > 200
cosido = nucleo | (ndi.binary_dilation(nucleo, iterations=8) & ndi.binary_dilation(cuerpo, iterations=4) & ndi.binary_closing(nucleo | cuerpo, iterations=5))
cerca = ndi.distance_transform_edt(~nucleo, return_distances=False, return_indices=True)
limpia = foto[cerca[0], cerca[1]]

Y, X = np.mgrid[0:ALTO, 0:ANCHO].astype(float)
alfa = np.clip((llevar(p, ndi.gaussian_filter(cosido.astype(float), 0.7), Y, X) - 0.25) / 0.5, 0, 1)
color = np.stack([llevar(p, limpia[..., c], Y, X) for c in range(3)], -1)

a = rec[..., 3] / 255
total = a + alfa * (1 - a)
salida = np.zeros_like(rec)
salida[..., :3] = (rec[..., :3] * a[..., None] + color * (alfa * (1 - a))[..., None]) / np.maximum(total, 1e-6)[..., None]
salida[..., 3] = total * 255
mapa[(alfa > 0.5) & (a < 0.5)] = DETALLES
mapa[(total > 0) & (mapa == 0)] = HALO

# Centrar la prenda completa
xs = np.where(total.max(0) > 0.5)[0]
d = round(ANCHO / 2 - (xs[0] + xs[-1]) / 2)
salida, mapa = np.roll(salida, d, 1), np.roll(mapa, d, 1)
print('ancho', xs[-1] - xs[0], 'corrida', d)
im = Image.fromarray(salida.round().clip(0, 255).astype(np.uint8), 'RGBA')
im.save(f'{SALIDA}/storm.png')
im.save(f'{SALIDA}/storm.webp', lossless=True)
Image.fromarray((mapa * PASO).astype(np.uint8), 'L').save(f'{SALIDA}/mapa.png', optimize=True)
