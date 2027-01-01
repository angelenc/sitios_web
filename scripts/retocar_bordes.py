"""
Retoque de bordes de activ, just, jobs, camisa imperial y storm. Repetible: correrlo dos veces da lo mismo.

Uso (desde catalogo-camisas/): python scripts/retocar_bordes.py
Cada función toca solo la zona de su defecto; las coordenadas son del recorte de 800x1000.
Zonas (valor del píxel / 32): 1 cuello, 2 cuerpo, 3 mangas, 4 detalles (se conserva), 5 logos, 6 interior, 7 maniquí.
"""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

PASO = 32


def leer(carpeta, clave):
    rgba = np.asarray(Image.open(f'public/{carpeta}-recorte/{clave}.png').convert('RGBA')).astype(float)
    z = np.asarray(Image.open(f'public/{carpeta}-mascaras/{clave}.png')) // PASO
    return rgba, z.copy()


def guardar(carpeta, clave, antes, z):
    ruta = f'public/{carpeta}-mascaras/{clave}.png'
    cambiados = int((antes != z).sum())
    if cambiados:
        Image.fromarray((z * PASO).astype(np.uint8), 'L').save(ruta, optimize=True)
    print(f'{clave}: {cambiados} px de máscara')


def luz(rgba):
    return rgba[..., :3] @ [0.299, 0.587, 0.114]


def cerca_de(puntos, forma):
    """Distancia de cada píxel a la polilínea."""
    im = Image.new('L', (forma[1], forma[0]), 0)
    ImageDraw.Draw(im).line(puntos, fill=255)
    return ndi.distance_transform_edt(np.asarray(im) == 0)


def activ():
    """Vivo blanco de las mangas: todo lo claro a lo largo de la costura se conserva, sin cortes."""
    rgba, z = leer('polos', 'activ')
    antes = z.copy()
    vivos = [
        [(632, 207), (631, 223), (627, 248), (622, 273), (615, 298), (608, 322), (602, 345), (597, 370), (592, 396)],
        [(174, 214), (173, 232), (176, 265), (182, 307), (188, 340), (197, 373), (203, 399)],
    ]
    for p in vivos:
        pasillo, claro = cerca_de(p, z.shape) <= 5, luz(rgba) > 100
        z[pasillo & claro & (rgba[..., 3] > 0) & np.isin(z, (2, 3))] = 4
        z[pasillo & ~claro & (z == 4)] = 3  # la puntada oscura se pinta: conservada dejaba dientes junto al vivo
    guardar('polos', 'activ', antes, z)


def just():
    """Costura diagonal: el límite va por fuera de la puntada y su vivo claro (se pintan con la tela) y la punta café llega al borde."""
    rgba, z = leer('polos', 'just')
    antes = z.copy()
    guia = np.array([(202, 183), (205, 191), (214, 216), (229, 244), (250, 284), (276, 329), (360, 466), (420, 560),
                     (442, 592), (462, 620), (490, 647), (520, 672), (542, 689), (559, 706), (568, 721), (572, 734),
                     (574, 750), (575, 766), (577, 790)], float)
    largo = np.r_[0, np.cumsum(np.hypot(*np.diff(guia, axis=0).T))]
    s = np.arange(0, largo[-1], 0.5)
    p = np.stack([np.interp(s, largo, guia[:, i]) for i in (0, 1)], 1)
    p = ndi.gaussian_filter1d(p, 6, axis=0, mode='nearest')
    t = np.gradient(p, axis=0)
    n = np.stack([t[:, 1], -t[:, 0]], 1) / np.hypot(*t.T)[:, None]  # hacia la tela café (arriba a la derecha)

    # La puntada: el punto más oscuro a cada lado de la guía, suavizado
    o = np.arange(-5, 5.1, 0.5)
    m = p[:, None, :] + n[:, None, :] * o[None, :, None]
    raya = ndi.grey_closing(luz(rgba), size=5) - luz(rgba)  # solo líneas finas oscuras, sin importar la sombra
    perfil = 2 * np.abs(o) - ndi.map_coordinates(raya, [m[..., 1], m[..., 0]], order=1)
    desvio = ndi.gaussian_filter1d(ndi.median_filter(o[perfil.argmin(1)], 21, mode='nearest'), 6)
    curva = p + n * (desvio + 3.5)[:, None]

    yy, xx = np.nonzero((rgba[..., 3] > 0) & np.isin(z, (2, 3, 4)))
    pix = np.stack([xx, yy], 1)
    d, i = cKDTree(curva).query(pix)
    banda = (d <= 16) & (i > 0) & (i < len(curva) - 1)
    cafe = ((pix - curva[i]) * n[i]).sum(1) > 0
    _, (cy, cx) = ndi.distance_transform_edt(~np.isin(z, (2, 3)), return_indices=True)
    vecina = z[cy, cx]
    z[yy[banda & cafe], xx[banda & cafe]] = 4
    pintar = banda & ~cafe & (z[yy, xx] == 4)
    z[yy[pintar], xx[pintar]] = vecina[yy[pintar], xx[pintar]]
    # colorear.ts mezcla la tela pintada con la zona 4 a 2 px, y con café y dorado casi iguales salpicaba color:
    # una franja de 2 px en zona 7 (ni se pinta ni se mezcla) deja la foto tal cual junto a la curva
    junto = ndi.binary_dilation(np.isin(z, (2, 3)), np.ones((5, 5)))
    franja = banda & cafe & junto[yy, xx]
    z[yy[franja], xx[franja]] = 7
    guardar('polos', 'just', antes, z)


def jobs():
    """Espuma del cuello que se pintaba como tela, y las letras «TAX» del logo que no estaban marcadas."""
    rgba, z = leer('polos', 'jobs')
    antes = z.copy()
    espuma = Image.new('L', (800, 1000), 0)
    ImageDraw.Draw(espuma).polygon(
        [(339, 84), (400, 84), (400, 198), (372, 198), (364, 190), (355, 175), (349, 160), (345, 147), (343, 133),
         (343, 126), (339, 122)], fill=255)
    z[(np.asarray(espuma) > 0) & (rgba[..., 3] > 0) & (z > 0)] = 7

    caja = (slice(381, 401), slice(563, 589))
    rgb = rgba[caja][..., :3]
    fondo = np.median(rgb, axis=(0, 1))
    lejos = np.abs(rgb - fondo).max(-1)
    tinta = lejos > 32
    tinta |= ndi.binary_dilation(tinta) & (lejos > 20) & (rgb.sum(-1) < fondo.sum())  # un halo claro saldría blanco sobre rojo
    z[caja][tinta & np.isin(z[caja], (2, 3))] = 5
    guardar('polos', 'jobs', antes, z)


def poligono(puntos):
    """Polígono con coordenadas decimales: píxel dentro si lo cubre a la mitad o más."""
    im = Image.new('L', (3200, 4000), 0)
    ImageDraw.Draw(im).polygon([(4 * x, 4 * y) for x, y in puntos], fill=255)
    return np.asarray(im.resize((800, 1000), Image.BOX)) >= 128


def imperial():
    """Puntas del cuello: contorno de la tela negra trazado a mano sobre la foto; lo demás no se pinta."""
    rgba, z = leer('camisas', 'imperial')
    antes = z.copy()
    puntas = [
        # (zona que se rehace, tela negra)
        ((slice(116, 188), slice(325, 385)), [
            (336.7, 120), (341.2, 124.2), (342.2, 130), (342.5, 136.7), (342.2, 141.7), (342.3, 148.3), (344, 152.5),
            (346.7, 157.1), (349.2, 159.8), (347.1, 162.1), (343.8, 163.8), (340.8, 167.1), (337.5, 170.8),
            (333.3, 176.7), (329.2, 181.7), (325, 185.9), (318, 192), (318, 112), (332, 112)]),
        ((slice(116, 197), slice(455, 512)), [
            (477.5, 120), (473.8, 126.7), (473.2, 131.7), (473.2, 139.2), (472, 142.5), (468.8, 146.7), (465, 150.8),
            (460.4, 155), (460.4, 156.7), (466.7, 155.4), (471.7, 157.1), (475, 160), (479.2, 164.2), (483.3, 169.2),
            (488.3, 175.8), (493.3, 181.7), (500, 188.3), (505, 193.8), (510, 198.3), (520, 198), (520, 112),
            (480, 112)]),
    ]
    for caja, tela in puntas:
        dentro, zc = poligono(tela)[caja] & (rgba[caja][..., 3] > 0), z[caja]
        zc[(zc == 2) & ~dentro] = 4
        zc[dentro] = 2
    guardar('camisas', 'imperial', antes, z)


def storm():
    """Filo amarillento de la foto en hombros y costuras de manga: se le deja la luz y toma el tinte de la tela."""
    rgba, z = leer('polos', 'storm')
    tela = np.isin(z, (2, 3)) & (rgba[..., 3] > 0)
    manga = z == 4
    borde = (ndi.distance_transform_edt(rgba[..., 3] > 0) <= 7) | (ndi.distance_transform_edt(~manga) <= 6)
    interior = tela & (ndi.distance_transform_edt(tela) > 12)
    color = rgba[..., :3]
    croma = color - luz(rgba)[..., None]
    peso = ndi.gaussian_filter(interior.astype(float), 14)
    ref = np.stack([ndi.gaussian_filter(croma[..., c] * interior, 14) for c in range(3)], -1) / np.maximum(peso, 1e-6)[..., None]

    def amarillo(c):
        return (c[..., 0] + c[..., 1]) / 2 - c[..., 2]

    # Solo el tercio de arriba: hombros y sisas (abajo no hay filo)
    filo = tela & borde & (peso > 1e-3) & (amarillo(croma) > amarillo(ref) + 5)
    filo[520:] = False
    n = int(filo.sum())
    if n:
        color[filo] = np.clip(np.round(luz(rgba)[..., None] + ref)[filo], 0, 255)
        im = Image.fromarray(rgba.astype(np.uint8), 'RGBA')
        im.save('public/polos-recorte/storm.png', optimize=True)
        im.save('public/polos-recorte/storm.webp', lossless=True, method=6, exact=True)
    print(f'storm: {n} px de recorte')


if __name__ == '__main__':
    for arreglo in (activ, just, jobs, imperial, storm):
        arreglo()
