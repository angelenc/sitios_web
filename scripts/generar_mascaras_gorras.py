"""
Mapas de zonas de las 3 gorras (mismo formato que generar_mascaras_camisas.py).

Uso: python generar_mascaras_gorras.py <carpeta con recorte/> <carpeta_salida>

Lee <carpeta>/recorte/<clave>.png (800x1000 RGBA) y escribe <salida>/mascaras/<clave>.png (L, valor = zona × 32):
  7 halo (filo de alfa bajo, sin color propio) · 2 cuerpo (la tela de toda la gorra: copa y visera; es lo que toma el color elegido) · 5 logos (bordados, se conservan).
Moun no lleva bordado. Albein: bordado «UBS» negro y gris sobre tela blanca. Gerou: bordado rojo y amarillo sobre tela negra.
Lo que no es claramente bordado se queda como tela, para que no queden manchas.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

IN, OUT = sys.argv[1], sys.argv[2]
CUERPO, LOGOS, HALO = 2, 5, 7
PASO = 32
NAMES = ['moun', 'albein', 'gerou']
# Caja (x0, y0, x1, y1) del bordado «UBS» de Albein: fuera de ella lo oscuro es sombra de la tela blanca
CAJA_UBS = (255, 300, 580, 500)
# Luminancia desde la que un píxel de las letras de Albein se considera blanco (la tela blanca, no el hilo gris)
BLANCO = 0.70


def quitar_islas(m, minimo):
    lab, k = ndi.label(m)
    if not k:
        return m
    tam = ndi.sum(m, lab, np.arange(1, k + 1))
    return np.isin(lab, np.where(tam >= minimo)[0] + 1)


def construir(n):
    r = np.array(Image.open(f'{IN}/recorte/{n}.png').convert('RGBA'))
    rgb, a = r[..., :3].astype(np.float32) / 255, r[..., 3]
    S = ndi.binary_fill_holes(a >= 20)
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    sat = (rgb.max(axis=2) - rgb.min(axis=2)) / (rgb.max(axis=2) + 1e-3)
    z = np.zeros(a.shape, np.uint8)
    z[S] = CUERPO
    if n == 'albein':
        # Letras negras y gris oscuro, solo dentro de la caja: el costado de la copa blanca tiene sombras igual de oscuras
        x0, y0, x1, y1 = CAJA_UBS
        caja = np.zeros(a.shape, bool)
        caja[y0:y1, x0:x1] = True
        # La «S» se ve de canto y su hilo es más claro (hasta 0.68), y todas las letras tienen un filo gris claro: se
        # suman los grises claros pegados a las letras para que U, B y S se conserven completas, con sus huecos
        xx = np.arange(a.shape[1])[None, :]
        nucleo = (lum < np.where(xx >= 470, 0.68, 0.50)) & (sat < 0.35) & S & caja
        cerca = ndi.binary_dilation(quitar_islas(nucleo, 150), iterations=4)
        bord = nucleo | (cerca & (lum < 0.72) & (sat < 0.35) & S & caja)
    elif n == 'gerou':
        # Hilo rojo, naranja y amarillo (también el rojo oscuro de «EL» y de los bordes de las letras): saturado y claramente
        # más claro que la tela negra
        bord = (sat > 0.25) & (lum > 0.12) & ((rgb[..., 0] - rgb[..., 2]) > 0.08) & S
    else:
        bord = np.zeros(a.shape, bool)
    if bord.any():
        if n == 'gerou':
            # Letras delgadas: se unen los hilos de cada letra y se rellenan solo sus huecos chicos (O, D, 6, 9), no el negro
            # que hay entre una letra y otra, que debe tomar el color de la gorra como en un bordado real
            bord = ndi.binary_closing(quitar_islas(bord, 12), iterations=2)
            huecos = ndi.binary_fill_holes(bord) & ~bord
            lab, k = ndi.label(huecos)
            if k:
                tam = ndi.sum(huecos, lab, np.arange(1, k + 1))
                bord |= np.isin(lab, np.where(tam <= 80)[0] + 1)
            bord = ndi.binary_dilation(bord, iterations=2) & S
        else:
            bord = ndi.binary_fill_holes(ndi.binary_closing(quitar_islas(bord, 150), iterations=6))
            bord = ndi.binary_dilation(bord, iterations=2) & S
            # Lo blanco dentro de las letras (filo claro de la B y la S, huecos de la B) es tela: toma el color elegido, no queda
            # ninguna capa blanca salvo en «Predeterminado». Los grises (relleno y filo de la U) se conservan.
            bord &= ~((lum > BLANCO) & (sat < 0.30))
            bord = quitar_islas(ndi.median_filter(bord.astype(np.uint8), size=3).astype(bool), 40)
        z[bord] = LOGOS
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
