"""
Ajusta las máscaras de taurus, gerou y baki al contorno real del bordado de la foto (idempotente).

La zona de logo era una mancha ancha: la tela entre letras se quedaba con el color viejo o salía a bloques. Ahora solo
el hilo es logo; el resto vuelve a la tela. No se dibuja nada: todo sale de los píxeles de la foto.
- Taurus: hilo = zona 5 (logos.ts lo recompone sobre el color nuevo).
- Gerou y Baki (bordado sobre tela negra): hilo y su filo oscuro = zona 7, se ve tal cual la foto. Recompuesto, el
  oro y el rojo cambiaban de color según la tela y las letras se rompían.
- Botones de Baki: zona 4 (se conservan) = solo el disco rojo. Como zona 5 quedaba un cerco claro a su alrededor.
Ardey se probó y se dejó como estaba: «Center» y «Toluca» quedaban de distinto tono; necesita una foto mejor.

Uso, desde catalogo-camisas/: python scripts/retocar_logos.py
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

PASO, TELA, DETALLES, LOGO, FOTO = 32, (1, 2, 3), 4, 5, 7
OCHO = np.ones((3, 3))


def abrir(carpeta, clave):
    ruta = f'public/{carpeta}-mascaras/{clave}.png'
    rgba = np.array(Image.open(f'public/{carpeta}-recorte/{clave}.png').convert('RGBA')).astype(float)
    z = np.array(Image.open(ruta)) // PASO
    return ruta, rgba[..., :3], rgba[..., 3], z


def guardar(ruta, z):
    Image.fromarray((z * PASO).astype(np.uint8), 'L').save(ruta, optimize=True)


def caja(forma, x0, y0, x1, y1):
    m = np.zeros(forma, bool)
    m[y0:y1, x0:x1] = True
    return m


def hilo(rgb, z, rect, area, distancia, saturacion=0):
    """Píxeles de la caja que se apartan del color de la tela que la rodea."""
    fuera = (np.isin(z, TELA) & ~caja(z.shape, *rect)).astype(float)
    peso = np.maximum(ndi.gaussian_filter(fuera, 12), 1e-9)
    fondo = np.stack([ndi.gaussian_filter(rgb[..., c] * fuera, 12) / peso for c in range(3)], -1)
    m = area & (np.sqrt(((rgb - fondo) ** 2).sum(-1)) > distancia) & (np.ptp(rgb, axis=-1) >= saturacion)
    lab, k = ndi.label(m, OCHO)
    return np.isin(lab, np.flatnonzero(ndi.sum(m, lab, np.arange(1, k + 1)) >= 5) + 1)


def a_tela(z, area, fuera):
    """Los píxeles de la caja que no son hilo ni tela pasan a la zona de tela más cercana de fuera de la caja."""
    sobran = area & fuera & ~np.isin(z, TELA)
    _, (fy, fx) = ndi.distance_transform_edt(~(np.isin(z, TELA) & ~area), return_indices=True)
    z[sobran] = z[fy, fx][sobran]


# Bordado sobre tela clara o roja: solo el hilo es logo
for carpeta, clave, rect, distancia in [('camisas', 'taurus', (465, 315, 595, 410), 42)]:
    ruta, rgb, _, z = abrir(carpeta, clave)
    area = caja(z.shape, *rect) & np.isin(z, TELA + (DETALLES, LOGO))
    tinta = hilo(rgb, z, rect, area, distancia)
    a_tela(z, area, ~tinta)
    z[tinta] = LOGO
    guardar(ruta, z)
    print(clave, 'hilo', int(tinta.sum()), 'px')

# Bordado sobre tela negra: hilo (saturado) y su filo, tal cual la foto
for carpeta, clave, rect, filo in [('gorras', 'gerou', (283, 325, 538, 458), 2),
                                   ('alimenticio', 'baki', (482, 312, 565, 398), 1)]:
    ruta, rgb, alfa, z = abrir(carpeta, clave)
    # lejos del borde de la prenda: ahí la zona 7 es el halo del recorte y no se toca
    dentro = ndi.binary_erosion(alfa == 255, iterations=4)
    if clave == 'gerou':  # el emblema llega al borde de la gorra: oro en sombra, apagado y medio transparente
        emblema = caja(z.shape, 500, 368, 540, 448) & (alfa > 0)
        dentro |= emblema
    area = caja(z.shape, *rect) & dentro & np.isin(z, TELA + (LOGO, FOTO))
    tinta = hilo(rgb, z, rect, area, 45, saturacion=55)
    if clave == 'gerou':
        tinta |= ndi.binary_fill_holes(hilo(rgb, z, rect, area & emblema, 28, saturacion=30))
    tinta = ndi.binary_dilation(tinta, iterations=filo) & area
    z[tinta] = FOTO
    a_tela(z, caja(z.shape, *rect), z == LOGO)  # lo que quedaba de la mancha vuelve a la tela
    guardar(ruta, z)
    print(clave, 'bordado conservado', int(tinta.sum()), 'px')

# Botones de Baki (la primera caja toca el vivo del cuello, que es zona 4 y se respeta)
ruta, rgb, _, z = abrir('alimenticio', 'baki')
rojo = (rgb[..., 0] > 80) & (rgb[..., 0] - rgb[..., 1] > 60)
BOTONES = [(308, 178, 345, 219), (415, 181, 455, 216), (303, 343, 342, 381), (413, 342, 453, 384),
           (306, 507, 346, 547), (414, 511, 454, 551), (306, 669, 346, 707), (416, 671, 457, 711)]
for n, rect in enumerate(BOTONES):
    area = caja(z.shape, *rect) & np.isin(z, (2, DETALLES, LOGO))
    # abrir con 7x7 quita el vivo del cuello, pegado al primer botón
    m = ndi.binary_fill_holes(ndi.binary_opening(area & rojo, np.ones((7, 7)) if n == 0 else OCHO))
    lab, k = ndi.label(m)
    disco = lab == 1 + np.argmax(ndi.sum(m, lab, np.arange(1, k + 1)))
    z[disco] = DETALLES
    a_tela(z, area, (z == LOGO if n == 0 else np.isin(z, (DETALLES, LOGO))) & ~disco)
guardar(ruta, z)
