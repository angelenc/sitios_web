"""
Mapas de zonas de las 4 prendas de Equipo alimenticio (mismo formato que scripts/generar_mascaras.py de los polos).

Uso: python generar_mascaras_alimenticio.py <carpeta con recorte/> <carpeta_salida>

Lee <carpeta>/recorte/<clave>.png (800x1000 RGBA) y escribe <salida>/mascaras/<clave>.png (L, valor = zona × 32):
  1 cuello · 2 cuerpo · 3 mangas · 4 detalles (se conservan) · 5 logos y botones · 6 interior · 7 maniquí/halo · 0 fuera.
Qué se pinta con el color elegido (cuerpo): filipina Baki (toda la tela negra), delantal Premon (el delantal rojo),
mandil Service (la falda negra) y mandil Simter (el mandil negro). La camisa blanca de lunares, el chaleco gris del
Service, los vivos y botones rojos, el bordado y las franjas se conservan.

Regla de oro para que no queden manchas: ningún píxel de la tela que se pinta puede quedar en una pieza conservada y
ninguna pieza conservada puede quedar como isla suelta dentro de la tela. Por eso cada zona se decide por clases
seguras (claramente tela / claramente pieza) y los píxeles dudosos del filo toman la clase segura más cercana.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

IN, OUT = sys.argv[1], sys.argv[2]
CUELLO, CUERPO, MANGAS, DETALLES, LOGOS, INTERIOR, MANIQUI = 1, 2, 3, 4, 5, 6, 7
PASO = 32
NAMES = ['baki', 'premon', 'service', 'simter']

# Polígonos del maniquí (recorte 800x1000): solo separan el maniquí de la camisa; ninguno de los dos se pinta
MANIQUI_POLI = {
    'baki': [(322, 92), (446, 92), (446, 120), (428, 134), (408, 152), (392, 172), (384, 180), (366, 180), (358, 170),
             (352, 150), (336, 134), (322, 118)],
    'premon': [(336, 90), (442, 90), (448, 130), (440, 160), (425, 178), (398, 198), (392, 194), (375, 172),
               (350, 160), (338, 140), (336, 120)],
    'service': [(326, 90), (446, 90), (448, 125), (440, 150), (428, 170), (410, 185), (385, 196), (378, 192),
                (360, 175), (345, 160), (335, 145), (326, 125)],
    'simter': [(343, 90), (446, 90), (446, 140), (416, 168), (386, 185), (371, 190), (351, 170), (343, 140)],  # recorte con las dos mangas: todo se corrió 54 px a la izquierda
}
# Baki: caja del bordado (taquería) en el pecho derecho
CAJA_BORDADO = {'baki': (460, 310, 580, 410)}


def cargar(n):
    r = np.array(Image.open(f'{IN}/recorte/{n}.png').convert('RGBA'))
    a = r[..., 3]
    rgb = r[..., :3].astype(np.float32) / 255
    return rgb, a


def luminancia(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def mas_cercano(clase, definidos):
    """Cada píxel sin clase toma la del píxel definido más cercano."""
    _, (iy, ix) = ndi.distance_transform_edt(~definidos, return_indices=True)
    return clase[iy, ix]


def poligono(n, h, w):
    lienzo = Image.new('L', (w, h), 0)
    ImageDraw.Draw(lienzo).polygon(MANIQUI_POLI[n], fill=255)
    return np.array(lienzo) > 0


def quitar_islas(mascara, minimo):
    lab, k = ndi.label(mascara)
    if not k:
        return mascara
    tam = ndi.sum(mascara, lab, np.arange(1, k + 1))
    return np.isin(lab, np.where(tam >= minimo)[0] + 1)


def rojez(rgb):
    return rgb[..., 0] - np.maximum(rgb[..., 1], rgb[..., 2])


def repartir(S, tela_segura, pieza_segura):
    """
    Reparte S entre tela (se pinta) y pieza (se conserva): lo claramente tela y lo claramente pieza se fija y el resto
    (filo antialias, brillos, sombras) toma la clase segura más cercana. Así ningún píxel dudoso queda a medias.
    """
    clase = np.zeros(S.shape, np.uint8)  # 1 tela, 2 pieza
    clase[pieza_segura & S] = 2
    clase[tela_segura & S] = 1
    clase = mas_cercano(clase, clase > 0)
    # Mayoría 3x3: quita los dientes de 1 px que deja el filo antialias entre la tela y la pieza
    return ndi.median_filter(((clase == 1) & S).astype(np.uint8), size=3).astype(bool) & S


def tapar_huecos(tela, S, maximo=150):
    """Huecos de pieza de menos de `maximo` px dentro de la tela (brillos, hilos sueltos) pasan a tela."""
    hueco = ndi.binary_fill_holes(tela) & ~tela
    lab, k = ndi.label(hueco)
    if k:
        tam = ndi.sum(hueco, lab, np.arange(1, k + 1))
        tela = tela | np.isin(lab, np.where(tam <= maximo)[0] + 1)
    return tela & S


def nucleos_grandes(oscuro, minimo_nucleo, erosion=2):
    """
    Piezas oscuras que son la tela (la falda, el mandil) y no botones, hilos o motas del maniquí: se erosiona lo
    oscuro, cada núcleo se queda con sus píxeles más cercanos (así un botón pegado a la falda se separa) y solo
    cuentan los núcleos de al menos `minimo_nucleo` px.
    """
    nuc = ndi.binary_erosion(oscuro, iterations=erosion)
    lab, k = ndi.label(nuc)
    tam = ndi.sum(nuc, lab, np.arange(1, k + 1))
    grandes = np.where(tam >= minimo_nucleo)[0] + 1
    cerca = mas_cercano(lab, nuc)
    return oscuro & np.isin(cerca, grandes)


def zonas_baki(rgb, a):
    h, w = a.shape
    S = ndi.binary_fill_holes(a >= 20)
    lum = luminancia(rgb)
    rojo = (rojez(rgb) > 0.10) & S
    poli = poligono('baki', h, w)
    # Maniquí: solo lo claro del polígono. La tela negra del cuello que asoma tras el maniquí (cuña oscura junto al
    # vivo) es tela y se pinta; las motas oscuras rodeadas por el maniquí sí son maniquí (fill_holes).
    maniqui = ndi.binary_fill_holes(poli & S & ~rojo & (lum > 0.22)) & ~rojo
    z = np.zeros((h, w), np.uint8)
    z[S] = CUERPO
    # Botones: discos (la distancia al borde de lo rojo tiene un máximo ≥ 7 px en el centro de cada botón)
    dt = ndi.distance_transform_edt(rojo)
    picos = (dt >= 7) & (dt == ndi.maximum_filter(dt, size=15))
    bx0, by0, bx1, by1 = CAJA_BORDADO['baki']
    picos[by0:by1, bx0:bx1] = False  # una letra gruesa del bordado no es un botón
    lab, k = ndi.label(ndi.binary_dilation(picos, iterations=4))
    yy, xx = np.mgrid[:h, :w]
    botones = []
    disco = np.zeros((h, w), bool)
    for i in range(1, k + 1):
        ys, xs = np.where((lab == i) & picos)
        cy, cx, r = ys.mean(), xs.mean(), dt[ys, xs].max()
        botones.append((cx, cy, r))
        disco |= np.hypot(xx - cx, yy - cy) <= r + 2.5
    # Bordado: lo rojo, naranja y amarillo de la caja (y los hilos oscuros entre letras que lo tocan)
    x0, y0, x1, y1 = CAJA_BORDADO['baki']
    caja = np.zeros((h, w), bool)
    caja[y0:y1, x0:x1] = True
    hilo = ((rojez(rgb) > 0.08) | ((rgb.max(axis=2) - rgb.min(axis=2) > 0.25) & (lum > 0.25))) & caja & S
    bordado = ndi.binary_closing(hilo, iterations=2) & caja & S
    # Vivos: el resto de lo rojo (alargado). Los puntos sueltos menores a 40 px son filo de tela, no vivo.
    # El botón es solo su parte roja (con los agujeros del hilo): el contorno oscuro y la sombra son tela y se pintan,
    # si no, quedaba un aro del color nuevo y otro negro alrededor del botón.
    disco = ndi.binary_fill_holes(ndi.binary_closing(disco & rojo, iterations=3)) & disco
    vivo = rojo & ~disco & ~bordado
    vivo = quitar_islas(ndi.binary_closing(vivo, iterations=1) & S, 40) & ~disco
    z[vivo] = DETALLES
    z[bordado] = LOGOS
    z[disco] = LOGOS
    # Lo claro pegado al maniquí (filo entre el maniquí y el vivo) es maniquí, no tela
    cerca_m = ndi.binary_dilation(maniqui, iterations=4)
    z[maniqui] = MANIQUI
    z[cerca_m & S & (z == CUERPO) & (lum > 0.22)] = MANIQUI
    return z, S, botones


def zonas_premon(rgb, a):
    """Delantal rojo = tela. La camisa de lunares y las franjas negras de los bolsillos se conservan."""
    h, w = a.shape
    S = ndi.binary_fill_holes(a >= 20)
    lum = luminancia(rgb)
    sat = (rgb.max(axis=2) - rgb.min(axis=2)) / (rgb.max(axis=2) + 1e-3)
    roja = (rojez(rgb) > 0.12) & (sat > 0.35) & S
    lab, k = ndi.label(roja)
    tam = ndi.sum(roja, lab, np.arange(1, k + 1))
    nucleo = lab == (np.argmax(tam) + 1)  # el delantal: la pieza roja más grande (la camisa no tiene rojo)
    casco = ndi.binary_fill_holes(ndi.binary_closing(nucleo, iterations=4)) & S
    cerca = ndi.binary_dilation(casco, iterations=5)
    # Franjas negras de los bolsillos: oscuras y sin color, dentro del delantal
    oscura = (lum < 0.22) & (sat < 0.45) & S & ndi.binary_dilation(casco, iterations=2)
    lab, k = ndi.label(oscura)
    franjas = np.zeros((h, w), bool)
    if k:
        t = ndi.sum(oscura, lab, np.arange(1, k + 1))
        franjas = np.isin(lab, np.where(t >= 80)[0] + 1)
    # Por color, no por distancia: los lunares oscuros de la camisa pegados al borde de la cintura son camisa
    # (neutros, sin rojo), y el delantal es lo rojo y el interior del casco. Solo el filo rosado de 1 px queda dudoso.
    neutro = (sat < 0.30) & (rojez(rgb) < 0.05) & S
    tela_segura = (roja | ndi.binary_erosion(casco, iterations=2)) & ~ndi.binary_dilation(franjas, iterations=1)
    pieza_segura = franjas | (neutro & ~ndi.binary_erosion(casco, iterations=3)) | (S & ~cerca)
    tela = tapar_huecos(repartir(S, tela_segura, pieza_segura), S)
    # La tela solo puede ser la pieza roja grande: lo suelto no se pinta
    lab, k = ndi.label(tela)
    tam = ndi.sum(tela, lab, np.arange(1, k + 1))
    tela = lab == (np.argmax(tam) + 1)
    return tela, S


def zonas_oscura(rgb, a, n):
    """Service (falda negra) y Simter (mandil negro): la tela es lo oscuro conectado; todo lo demás se conserva."""
    h, w = a.shape
    S = ndi.binary_fill_holes(a >= 20)
    lum = luminancia(rgb)
    sat = (rgb.max(axis=2) - rgb.min(axis=2)) / (rgb.max(axis=2) + 1e-3)
    lumb = ndi.gaussian_filter(lum, 1.2)
    roja = (rojez(rgb) > 0.09) & (sat > 0.3) & S
    # La tela negra llega a ~0.22 de luz en sus pliegues claros; el chaleco gris y la camisa blanca parten de ~0.40
    oscuro = (lumb < 0.26) & S & ~roja
    tela_segura = nucleos_grandes(oscuro, 1500, erosion=4)  # 4 px: separa el botón negro pegado al pico de la falda
    pieza_segura = (lumb > 0.30) | roja | (oscuro & ~tela_segura)
    pieza_segura &= S
    tela = tapar_huecos(repartir(S, tela_segura, pieza_segura), S)
    # Pliegues oscuros finos del chaleco o la camisa (la sombra entre el chaleco y la manga) que cuelgan de la tela
    # como colas: se quitan con una apertura; el borde de la tela real se conserva (se recupera hasta 3 px).
    cuerpo = ndi.binary_opening(tela, structure=ndi.iterate_structure(ndi.generate_binary_structure(2, 1), 5))
    tela = tela & ndi.binary_dilation(cuerpo, iterations=3)
    return tela, S


def construir(n):
    rgb, a = cargar(n)
    h, w = a.shape
    S = ndi.binary_fill_holes(a >= 20)
    lum = luminancia(rgb)
    z = np.zeros((h, w), np.uint8)
    info = {}
    if n == 'baki':
        z, S, botones = zonas_baki(rgb, a)
        info['botones'] = [(int(x), int(y), round(float(r), 1)) for x, y, r in botones]
    else:
        tela, _ = zonas_premon(rgb, a) if n == 'premon' else zonas_oscura(rgb, a, n)
        z[S] = DETALLES
        z[tela] = CUERPO
        # Maniquí: todo lo que cae en su polígono y no es tela (motas oscuras del maniquí incluidas)
        z[poligono(n, h, w) & S & ~tela] = MANIQUI
    # Filo de la tela junto a una pieza conservada o el maniquí: lo claro de ahí es filo de la pieza, no tela
    pintada = z == CUERPO
    junto = ndi.binary_dilation(~pintada & S, iterations=2)
    claro = pintada & junto & (lum > 0.40) & (rojez(rgb) < 0.06)  # el rosado del filo del delantal sí se pinta
    z[claro] = np.where(poligono(n, h, w)[claro], MANIQUI, DETALLES)
    info['claros_junto_a_pieza'] = int(claro.sum())
    # Halo de alfa bajo: zona 7 para que ningún píxel visible quede fuera de zona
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
