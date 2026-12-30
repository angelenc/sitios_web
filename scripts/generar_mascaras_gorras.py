"""
Mapas de zonas de las 3 gorras (mismo formato que generar_mascaras_camisas.py).

Uso: python generar_mascaras_gorras.py <carpeta con recorte/> <carpeta_salida>

Lee <carpeta>/recorte/<clave>.png (800x1000 RGBA) y escribe <salida>/mascaras/<clave>.png (L, valor = zona × 32):
  7 halo (filo de alfa bajo, sin color propio) · 2 cuerpo (la tela de toda la gorra: copa y visera; es lo que toma el color
  elegido) · 5 logos (bordados, se conservan con el hilo real de la foto).
  Albein además: 6 interior (contorno de las letras, tono claro liso del color de la gorra) · 4 detalles (tela lisa junto al
  bordado, donde la foto tiene los filos grises y la sombra del relieve; zona aparte para que esos grises no oscurezcan la
  luz del cuerpo). En desuso: ver bordado_albein.py.
Moun no lleva bordado. Albein: bordado «UBS» (U negra, B y S azul marino, con filos grises) sobre tela blanca. Gerou:
bordado rojo y amarillo sobre tela negra. Lo que no es claramente bordado se queda como tela, para que no queden manchas.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

IN, OUT = sys.argv[1], sys.argv[2]
MANGAS, CUERPO, DETALLES, LOGOS, INTERIOR, HALO = 3, 2, 4, 5, 6, 7
PASO = 32
# Albein se hace con bordado_albein.py: el mapa de aquí rompía la B y la S
NAMES = ['moun', 'gerou']
# Caja (x0, y0, x1, y1) del bordado «UBS» de Albein: fuera de ella lo oscuro es sombra de la tela blanca
CAJA_UBS = (255, 300, 580, 500)
# Ancho (px del recorte) del contorno de las letras de Albein: igual para U, B y S
RADIO_CONTORNO = 9
# Ancho (px) de la tela lisa que sigue al contorno: tapa los filos grises de la foto y la sombra del relieve
RADIO_TELA_LISA = 16
# Punto marino dentro del ojo inferior de la B, pegado a la letra: se quita (en la foto es un nudo del hilo, no una forma)
MOTA_B = (473, 390, 482, 400)
# Cintura de la B: en la foto la panza de arriba termina ~10 px antes de unirse (la tapa el filo de la panza de abajo) y la
# letra se vería cortada. Un puente de hilo de ese tramo, del marino medio de la B (#333845, zona MANGAS en CAPAS_ALBEIN),
# une el final de la panza con la cintura. Extremos y grosor en px del recorte.
PUENTE_B = ((463.5, 355.0), (455.5, 365.5), 4.5)


def quitar_islas(m, minimo):
    lab, k = ndi.label(m)
    if not k:
        return m
    tam = ndi.sum(m, lab, np.arange(1, k + 1))
    return np.isin(lab, np.where(tam >= minimo)[0] + 1)


def rellenar_huecos(m, maximo):
    """Agrega a `m` sus huecos de menos de `maximo` px (motas de otro color dentro de un relleno)."""
    huecos = ndi.binary_fill_holes(m) & ~m
    return m | (huecos & ~quitar_islas(huecos, maximo))


def puente(forma, p0, p1, ancho):
    """Trazo recto de `ancho` px entre p0 y p1, con puntas redondas, sobremuestreado 4× para que el borde salga liso."""
    from PIL import ImageDraw
    k = 4
    lienzo = Image.new('L', (forma[1] * k, forma[0] * k), 0)
    d = ImageDraw.Draw(lienzo)
    a = [(p0[0] * k, p0[1] * k), (p1[0] * k, p1[1] * k)]
    d.line(a, fill=255, width=int(ancho * k))
    r = ancho * k / 2
    for x, y in a:
        d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return np.array(lienzo.resize((forma[1], forma[0]), Image.LANCZOS)) > 127


def hilo_albein(rgb, lum, sat, S):
    """Relleno de las letras de Albein, con el hilo real de la foto (no se dibuja nada):
    U: el negro (luz < 0,13). B y S: el azul marino (luz < 0,40 y azul − rojo ≥ 0,035); sus filos y la sombra del relieve
    son gris neutro (azul ≈ rojo) y no entran. Se suavizan apenas los bordes para que salgan continuos."""
    x0, y0, x1, y1 = CAJA_UBS
    caja = np.zeros(lum.shape, bool)
    caja[y0:y1, x0:x1] = True
    xx = np.arange(lum.shape[1])[None, :]
    lejos_del_borde = ndi.distance_transform_edt(S) > 4  # junto al borde de la copa la sombra se parece al hilo

    u = lejos_del_borde & (xx < 405) & (lum < 0.13) & (sat < 0.55) & S & caja
    u = quitar_islas(ndi.binary_closing(u, iterations=2), 60)
    u = ndi.gaussian_filter(u.astype(np.float32), 1.3) > 0.5
    u = quitar_islas(rellenar_huecos(u, 80), 100)

    azul = rgb[..., 2] - rgb[..., 0]
    marino = (lum < 0.40) & (azul >= 0.035) & S & caja & (xx >= 405)
    # La S se ve de canto, con luz rasante: su marino es más claro (hasta 0,6) y más azul; el borde de la copa, gris
    marino |= (lum < 0.60) & (azul >= 0.05) & S & caja & (xx >= 475) & (ndi.distance_transform_edt(S) > 2)
    # Las puntas más oscuras del hilo (casi negras, poco azul) pegadas al marino también son hilo
    marino |= (lum < 0.12) & ndi.binary_dilation(marino, iterations=3) & S & caja & (xx >= 405)
    marino = ndi.binary_closing(quitar_islas(marino, 12), iterations=1)
    marino = rellenar_huecos(marino, 25)
    marino = quitar_islas(ndi.gaussian_filter(marino.astype(np.float32), 0.8) > 0.5, 20)
    # La S se ve de canto: su hilo marino es una línea de 1-2 px que, sola, parecería un rayón; se engrosa 1 px
    marino |= ndi.binary_dilation(marino & (xx >= 475), iterations=1) & S
    # Pedacitos de hilo sueltos (un punto marino dentro del ojo de la B, la punta de la S junto al borde de la copa): con su
    # contorno se verían como manchas
    marino = quitar_islas(marino, 40)
    mx0, my0, mx1, my1 = MOTA_B
    marino[my0:my1, mx0:mx1] = False
    # De la S solo queda su trazo marino largo; la punta que asoma junto al borde de la copa sería un punto suelto
    s_letra = marino & (xx >= 475)
    marino = (marino & ~s_letra) | quitar_islas(s_letra, 80)
    # Todo lo que parecía hilo y se descartó va a la tela lisa (con la luz de la foto quedaría como un punto oscuro)
    descartado = (lum < 0.60) & (azul >= 0.035) & S & caja & (xx >= 405) & ~marino
    return u | marino, ndi.binary_dilation(descartado, iterations=2) & S


def construir(n):
    r = np.array(Image.open(f'{IN}/recorte/{n}.png').convert('RGBA'))
    rgb, a = r[..., :3].astype(np.float32) / 255, r[..., 3]
    S = ndi.binary_fill_holes(a >= 20)
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    sat = (rgb.max(axis=2) - rgb.min(axis=2)) / (rgb.max(axis=2) + 1e-3)
    z = np.zeros(a.shape, np.uint8)
    z[S] = CUERPO
    if n == 'albein':
        hilo, descartado = hilo_albein(rgb, lum, sat, S)
        p0, p1, ancho = PUENTE_B
        union_b = puente(a.shape, p0, p1, ancho) & ~hilo & S
        hilo = hilo | union_b
        x0, y0, x1, y1 = CAJA_UBS
        cerca = np.zeros(a.shape, bool)
        cerca[y0 - 25:y1 + 25, x0 - 25:x1 + 25] = True
        dist = ndi.distance_transform_edt(~hilo)
        # Contorno de ancho fijo alrededor del hilo (mismo para las tres letras), con el borde suavizado
        contorno = (dist <= RADIO_CONTORNO) & ~hilo & S & cerca
        contorno = quitar_islas(ndi.gaussian_filter(contorno.astype(np.float32), 1.0) > 0.5, 60) & ~hilo
        # Rendijas y contrapesos chicos entre hilo y contorno (dentro de la B): contorno, no motas de tela
        contorno = rellenar_huecos(contorno | hilo, 500) & ~hilo
        tela_lisa = ((dist <= RADIO_CONTORNO + RADIO_TELA_LISA) | descartado) & ~hilo & ~contorno & S & cerca
        z[tela_lisa] = DETALLES
        z[contorno] = INTERIOR
        z[hilo] = LOGOS
        z[union_b] = MANGAS
    elif n == 'gerou':
        # Hilo rojo, naranja y amarillo (también el rojo oscuro de «EL» y de los bordes de las letras): saturado y claramente
        # más claro que la tela negra
        bord = (sat > 0.25) & (lum > 0.12) & ((rgb[..., 0] - rgb[..., 2]) > 0.08) & S
        # Letras delgadas: se unen los hilos de cada letra y se rellenan solo sus huecos chicos (O, D, 6, 9), no el negro
        # que hay entre una letra y otra, que debe tomar el color de la gorra como en un bordado real
        bord = ndi.binary_closing(quitar_islas(bord, 12), iterations=2)
        huecos = ndi.binary_fill_holes(bord) & ~bord
        lab, k = ndi.label(huecos)
        if k:
            tam = ndi.sum(huecos, lab, np.arange(1, k + 1))
            bord |= np.isin(lab, np.where(tam <= 80)[0] + 1)
        z[ndi.binary_dilation(bord, iterations=2) & S] = LOGOS
    z[(a > 0) & (z == 0)] = HALO  # el filo de alfa bajo del recorte: ningún píxel visible queda sin zona
    return z


def main():
    os.makedirs(f'{OUT}/mascaras', exist_ok=True)
    os.makedirs(f'{OUT}/revision', exist_ok=True)
    for n in NAMES:
        z = construir(n)
        Image.fromarray(z * PASO, 'L').save(f'{OUT}/mascaras/{n}.png', optimize=True)
        base = Image.new('RGBA', (800, 1000), (236, 232, 222, 255))
        base.alpha_composite(Image.open(f'{IN}/recorte/{n}.png').convert('RGBA'))
        arr = np.array(base).astype(np.float32)
        arr[z == LOGOS] = arr[z == LOGOS] * 0.4 + np.array([0, 255, 255, 255], np.float32) * 0.6
        Image.fromarray(arr.clip(0, 255).astype(np.uint8)).convert('RGB').crop((0, 200, 800, 800)).save(f'{OUT}/revision/{n}.png')
        print(n, {int(v): int((z == v).sum()) for v in np.unique(z) if v})


if __name__ == '__main__':
    main()
