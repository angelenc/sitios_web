"""
Mapas de zonas de las 4 camisas Oxford (mismo formato que generar_mascaras.py de los polos).

Uso: python generar_mascaras_camisas.py <carpeta con recorte/> <carpeta_salida>

Lee <carpeta>/recorte/<clave>.png (800x1000 RGBA) y escribe <salida>/mascaras/<clave>.png (L, valor = zona × 32):
  1 cuello · 2 cuerpo · 3 mangas · 4 detalles (se conservan) · 5 logos y botones · 6 interior · 7 maniquí · 0 fuera.
Qué se pinta con el color elegido (cuerpo, que incluye cuello y mangas): toda la tela de Taurus, Elegant y Vermun y los
paneles negros de Imperial (cuerpo, cuello y puños). Se conservan: el interior azul marino del cuello de Elegant y
Vermun, el bordado, los botones blancos de Elegant y Vermun y el canesú blanco y los paneles rojos de Imperial.
Los botones de Taurus (blancos sobre blanco) e Imperial (negros sobre negro) son del color de la tela y se pintan con ella.

Regla de oro (la misma que en el equipo alimenticio): lo claramente tela y lo claramente pieza se fijan, y el resto
(filo antialias, brillos, sombras) toma la clase segura más cercana, para que no queden manchas.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

IN, OUT = sys.argv[1], sys.argv[2]
CUELLO, CUERPO, MANGAS, DETALLES, LOGOS, INTERIOR, MANIQUI = 1, 2, 3, 4, 5, 6, 7
PASO = 32
NAMES = ['taurus', 'elegant', 'imperial', 'vermun']

# Polígonos generosos del maniquí (recorte 800x1000): dentro de ellos, lo que no es tela por color es maniquí
MANIQUI_POLI = {
    'taurus': [(322, 88), (476, 88), (476, 150), (440, 175), (428, 262), (396, 264), (386, 248), (374, 225), (372, 195),
               (360, 160), (335, 150), (322, 148)],
    'elegant': [(322, 88), (486, 88), (486, 140), (462, 175), (440, 205), (420, 250), (402, 284), (380, 250),
                (352, 215), (335, 190), (322, 160)],
    'imperial': [(336, 88), (476, 88), (476, 160), (440, 185), (432, 225), (416, 256), (396, 236), (380, 200),
                 (352, 165), (338, 150)],
    'vermun': [(284, 88), (450, 88), (450, 170), (432, 195), (410, 240), (378, 278), (345, 254), (306, 208),
               (290, 180), (284, 150)],
}
# Cuello (arriba de esta fila no hay logo ni botón de la pechera): lo oscuro de ahí es el interior del cuello
# Imperial: por encima de esta fila solo hay cuello y canesú blanco
FILA_CANESU = 262
FILA_CUELLO = {'elegant': 262, 'vermun': 196}
# Caja (x0, y0, x1, y1) del bordado de la pechera: fuera de ella lo saturado u oscuro es tela, sombra o pliegue
CAJA_BORDADO = {'taurus': (450, 290, 620, 410), 'vermun': (445, 360, 550, 430)}


def cargar(n):
    r = np.array(Image.open(f'{IN}/recorte/{n}.png').convert('RGBA'))
    return r[..., :3].astype(np.float32) / 255, r[..., 3]


def luminancia(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def saturacion(rgb):
    return (rgb.max(axis=2) - rgb.min(axis=2)) / (rgb.max(axis=2) + 1e-3)


def rojez(rgb):
    return rgb[..., 0] - np.maximum(rgb[..., 1], rgb[..., 2])


def mas_cercano(clase, definidos):
    _, (iy, ix) = ndi.distance_transform_edt(~definidos, return_indices=True)
    return clase[iy, ix]


def quitar_islas(m, minimo):
    lab, k = ndi.label(m)
    if not k:
        return m
    tam = ndi.sum(m, lab, np.arange(1, k + 1))
    return np.isin(lab, np.where(tam >= minimo)[0] + 1)


def poligono(n, h, w):
    lienzo = Image.new('L', (w, h), 0)
    ImageDraw.Draw(lienzo).polygon(MANIQUI_POLI[n], fill=255)
    return np.array(lienzo) > 0


def caja_de(n, h, w):
    x0, y0, x1, y1 = CAJA_BORDADO[n]
    m = np.zeros((h, w), bool)
    m[y0:y1, x0:x1] = True
    return m


def maniqui_de(n, rgb, S):
    """Espuma del maniquí: lo del polígono que por color no es tela (la espuma es crema; la tela, blanca, azul o coral)."""
    lum, sat = luminancia(rgb), saturacion(rgb)
    poli = poligono(n, *S.shape)
    if n == 'elegant':  # tela coral (roja y saturada): la espuma, con o sin sombra, no es roja; el cuello marino es oscuro
        espuma = ~((rojez(rgb) > 0.10) & (sat > 0.28)) & ~((lum < 0.25) & (rojez(rgb) < 0.04))
    else:  # espuma crema (rojo > azul) sobre tela blanca (neutra) o azul
        espuma = ((rgb[..., 0] - rgb[..., 2]) > 0.07) & (sat > 0.10)
    m = poli & S & espuma
    m = quitar_islas(ndi.binary_closing(m, iterations=3), 300)
    m = ndi.binary_fill_holes(m)
    # Borde liso (auditoría 2026-12-18): el filo entre la espuma y la tela alternaba píxeles de uno y otro (dientes) y dejaba una
    # franja clara sin pintar. Se engorda 2 px, que cubren el filo mezclado, y se alisa con una mediana.
    m = ndi.binary_dilation(m, iterations=2)
    m = ndi.median_filter(m.astype(np.uint8), size=9).astype(bool) & S
    return m


def botones_blancos(rgb, S, prohibido, bright):
    """Discos claros y sin color de 9 a 32 px de diámetro (botones blancos sobre tela de color)."""
    cand = bright & S & ~prohibido
    cand = ndi.binary_opening(cand, iterations=1)
    lab, k = ndi.label(cand)
    sal = np.zeros(S.shape, bool)
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        if sl is None:
            continue
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        area = int((lab[sl] == i).sum())
        if not (9 <= w <= 32 and 9 <= h <= 32) or max(w, h) > 1.3 * min(w, h) or not 0.55 <= area / (w * h) <= 0.9:
            continue
        sal |= lab == i
    return ndi.binary_dilation(sal, iterations=2) & S & ~prohibido


def construir(n):
    rgb, a = cargar(n)
    h, w = a.shape
    S = ndi.binary_fill_holes(a >= 20)
    lum, sat = luminancia(rgb), saturacion(rgb)
    z = np.zeros((h, w), np.uint8)
    z[S] = CUERPO
    maniqui = maniqui_de(n, rgb, S)
    yy = np.mgrid[:h, :w][0]
    info = {}
    if n == 'taurus':
        # Bordado de la taquería (naranja, rojo y amarillo): lo muy saturado de la pechera
        bord = (sat > 0.30) & (rojez(rgb) > 0.05) & S & ~maniqui & caja_de(n, h, w)
        bord = ndi.binary_closing(bord, iterations=3)
        bord = ndi.binary_dilation(quitar_islas(bord, 30), iterations=3) & S
        z[bord] = LOGOS
        info['bordado_px'] = int(bord.sum())
    elif n == 'elegant':
        # Solo el marino: las sombras del cuello coral también son oscuras pero rojizas, y esas son tela
        marino = (rojez(rgb) < 0.04)
        oscuro = (lum < 0.25) & marino & S & ~maniqui & (yy < FILA_CUELLO[n])
        oscuro = ndi.binary_dilation(quitar_islas(oscuro, 30), iterations=1) & S & (lum < 0.40) & (rojez(rgb) < 0.08)
        z[oscuro] = DETALLES
        bot = botones_blancos(rgb, S, maniqui | oscuro, (sat < 0.30) & (lum > 0.60))
        z[bot] = LOGOS
        info['botones_px'] = int(bot.sum())
    elif n == 'vermun':
        oscuro = (lum < 0.30) & S & ~maniqui
        # Solo el marino del cuello (lum < 0.22): la tela azul en sombra del hombro llega a 0.35 y es tela, se pinta
        arriba = quitar_islas((lum < 0.22) & S & ~maniqui & (yy < FILA_CUELLO[n]), 30)
        marino = ndi.binary_dilation(arriba, iterations=1) & S & (lum < 0.28)
        # Filo liso: sin dientes de hilo dentro de la tela roja/azul nueva
        marino = ndi.median_filter(ndi.binary_closing(marino, iterations=2).astype(np.uint8), size=7).astype(bool) & S & ~maniqui
        z[marino] = DETALLES
        # Bordado de la pechera: azul marino oscuro (lo oscuro debajo del cuello); el filo se une con el hilo
        bord = ndi.binary_dilation(quitar_islas(oscuro & caja_de(n, h, w), 25), iterations=2) & S & (lum < 0.45)
        z[bord] = LOGOS
        bot = botones_blancos(rgb, S, maniqui | (z == DETALLES) | bord, (sat < 0.14) & (lum > 0.70))
        z[bot] = LOGOS
        info['botones_px'], info['bordado_px'] = int(bot.sum()), int(bord.sum())
    else:  # imperial: negro = tela; blanco y rojo = piezas conservadas
        # En el cuello (arriba de FILA_CANESU) la sombra gris que cae sobre el canesú blanco mide 0.30 a 0.60: es sombra
        # de una pieza blanca, no tela negra. Con los umbrales del cuerpo se pintaba y quedaba una mancha de color.
        arriba = yy < FILA_CANESU
        negro_seguro = (lum < np.where(arriba, 0.22, 0.30)) & (rojez(rgb) < 0.10) & S & ~maniqui
        pieza_segura = (((lum > np.where(arriba, 0.30, 0.45)) & (sat < 0.20)) | (rojez(rgb) > 0.12)) & S & ~maniqui
        clase = np.zeros((h, w), np.uint8)  # 1 tela, 2 pieza
        clase[pieza_segura] = 2
        clase[negro_seguro] = 1
        clase = mas_cercano(clase, clase > 0)
        tela = ndi.median_filter(((clase == 1) & S & ~maniqui).astype(np.uint8), size=3).astype(bool)
        z[S] = DETALLES
        z[tela] = CUERPO
    z[maniqui] = MANIQUI
    z[(a > 0) & (z == 0)] = MANIQUI
    return rgb, a, z, info


TINTES = {CUELLO: (255, 200, 0), CUERPO: (255, 0, 200), MANGAS: (0, 200, 255), DETALLES: (40, 160, 40),
          LOGOS: (0, 255, 255), INTERIOR: (255, 120, 0), MANIQUI: (0, 90, 255)}


def main():
    os.makedirs(f'{OUT}/mascaras', exist_ok=True)
    os.makedirs(f'{OUT}/revision', exist_ok=True)
    for n in NAMES:
        rgb, a, z, info = construir(n)
        Image.fromarray(z * PASO, 'L').save(f'{OUT}/mascaras/{n}.png', optimize=True)
        base = Image.new('RGBA', (800, 1000), (236, 232, 222, 255))
        base.alpha_composite(Image.open(f'{IN}/recorte/{n}.png').convert('RGBA'))
        arr = np.array(base).astype(np.float32)
        for zona, col in TINTES.items():
            sel = z == zona
            arr[sel] = arr[sel] * 0.45 + np.array([*col, 255], np.float32) * 0.55
        Image.fromarray(arr.clip(0, 255).astype(np.uint8)).convert('RGB').save(f'{OUT}/revision/{n}.png')
        print(n, {int(v): int((z == v).sum()) for v in np.unique(z) if v}, info)


if __name__ == '__main__':
    main()
