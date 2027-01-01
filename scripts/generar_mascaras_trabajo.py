"""
Mapas de zonas de las 14 prendas de «Equipo de trabajo».

Uso (desde catalogo-camisas/): python scripts/generar_mascaras_trabajo.py [clave ...] [--revisar CARPETA]

Lee public/trabajo-recorte/<clave>.png y escribe public/trabajo-mascaras/<clave>.png (gris, zona x 32, sin suavizado):
2 cuerpo (se pinta) · 4 otra tela o material · 5 botones y logo sobre tela clara · 7 maniquí y bordado sobre tela oscura.
Todo empieza en 2; ZONAS dice, en coordenadas del lienzo de 800x1000, qué se saca. Cada regla es (zona, figura, tono):
figura = polígono o círculo (x, y, radio); tono = None (toda la figura) o una condición sobre los píxeles. Con --revisar
deja además el recorte teñido por zonas.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

TINTES = {2: (255, 60, 200), 4: (40, 220, 60), 5: (255, 220, 0), 7: (0, 220, 255)}


class P:
    """Canales del recorte para escribir las condiciones."""

    def __init__(self, rgb):
        self.r, self.g, self.b = (rgb[..., i].astype(int) for i in range(3))
        self.L = rgb.mean(axis=2)
        self.sat = rgb.max(axis=2).astype(int) - rgb.min(axis=2)
        self.resalte = self.L - ndi.median_filter(self.L, 11)  # líneas claras finas: vivos y pespuntes


def mas_claro(n):
    return lambda p: p.L > n


def mas_oscuro(n):
    return lambda p: p.L < n


def hilo(tono):
    """Bordado sobre tela lisa: cae el hilo y su filo, sin rellenar entre letras (saldría un parche)."""
    tono.hilo = True
    return tono


def caja(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


TODO = caja(0, 0, 800, 1000)

# pieza oscura de contorno limpio: el polígono tal cual, con 3 px de zona 7 por fuera del núcleo para que
# mezclarFronteras (2 px a cada lado) no salpique la tela
LIMPIO = 'limpio'

ZONAS = {
    'fersa': [
        (7, [(378, 86), (435, 86), (437, 100), (434, 110), (429, 122), (420, 130), (410, 136), (402, 131), (392, 127),
             (384, 120), (379, 110), (377, 100)], None),
        (7, [(246, 420), (258, 421), (288, 428), (294, 432), (294, 500), (246, 500)], None),
        (7, [(500, 444), (512, 443), (543, 430), (546, 512), (500, 512)], None),
        (7, [(348, 835), (394, 835), (396, 915), (331, 915)], None),            # pies del maniquí
        (7, [(434, 835), (479, 835), (494, 915), (426, 915)], None),
    ],
    'reicer': [
        # cintas reflejantes: mangas y piernas, dos franjas cada una
        (4, [(278, 209), (311, 215), (317, 223), (275, 219)], mas_claro(105)),
        (4, [(274, 231), (323, 242), (323, 254), (271, 243)], mas_claro(105)),
        (4, [(504, 228), (538, 218), (539, 228), (500, 242)], mas_claro(105)),
        (4, [(501, 252), (539, 242), (541, 254), (494, 268)], mas_claro(105)),
        (4, [(323, 627), (345, 632), (369, 631), (396, 621), (396, 631), (375, 642), (347, 643), (323, 637)], mas_claro(105)),
        (4, [(323, 650), (343, 656), (363, 656), (397, 643), (397, 653), (369, 666), (341, 665), (323, 658)], mas_claro(105)),
        (4, [(420, 620), (451, 638), (478, 638), (497, 633), (497, 643), (475, 649), (449, 648), (420, 631)], mas_claro(105)),
        (4, [(420, 641), (455, 659), (479, 659), (497, 650), (497, 659), (475, 670), (451, 668), (420, 653)], mas_claro(105)),
        (4, caja(283, 108, 513, 180), lambda p: (p.resalte > 22) & (p.L > 132)),  # vivos de hombros y cuello
        (7, [(447, 174), (495, 184), (496, 205), (443, 202), (443, 183)], None),   # tira con el nombre y tapa negra
        (7, [(341, 168), (345, 163), (353, 163), (358, 167), (353, 172), (345, 172)], None),                                               # ojo del logo (las letras van como tela)
        (7, (472, 170, 6), None), (7, (418, 112, 6), None),                      # emblemas dorados
        (7, [(454, 132), (476, 136), (474, 141), (453, 136)], None),             # etiqueta del hombro
        (7, caja(368, 88, 446, 98), None),
        (7, [(250, 420), (258, 421), (288, 409), (295, 410), (300, 500), (250, 500)], None),
        (7, [(500, 433), (546, 431), (546, 510), (500, 510)], None),
        (7, caja(333, 819, 400, 915), None),
        (7, caja(426, 817, 500, 915), None),
    ],
    'hoont': [
        (5, (413, 342, 10), None), (5, (413, 493, 10), None), (5, (412, 638, 10), None), (5, (409, 785, 10), None),
        (5, (390, 204, 6), None), (5, (431, 206, 6), None),
        (5, caja(148, 778, 168, 802), mas_claro(70)), (5, caja(636, 788, 656, 810), mas_claro(70)),
        (7, [(357, 92), (461, 94), (467, 114), (466, 144), (460, 172), (437, 174), (431, 182), (419, 208), (415, 236), (412, 236),
             (405, 212), (387, 172), (363, 174), (358, 148), (356, 118)], mas_claro(120)),  # cuello del maniquí
    ],
    'vigi': [
        (4, [(242, 352), (260, 340), (285, 330), (310, 322), (340, 316), (351, 314), (355, 345), (357, 364), (341, 397),
             (338, 401), (310, 406), (258, 415), (238, 398), (240, 370)], LIMPIO),                # tapas de bolsillo
        (4, [(461, 326), (490, 332), (520, 337), (546, 346), (569, 360), (571, 372), (570, 416), (553, 429), (540, 427),
             (500, 418), (478, 413), (459, 382), (458, 365)], LIMPIO),
        (4, [(190, 245), (197, 237), (215, 228), (240, 218), (262, 207), (280, 197), (283, 203), (268, 212), (248, 222), (225, 234), (205, 245), (193, 250)], LIMPIO),
        (4, [(516, 197), (537, 198), (563, 212), (590, 226), (616, 240), (621, 247), (614, 248), (597, 241), (580, 233), (560, 223), (530, 208), (516, 203)], LIMPIO),
        (4, [(347, 131), (352, 147), (362, 154), (372, 161), (380, 172), (388, 183), (395, 192), (388, 194), (376, 185), (366, 176), (361, 182), (352, 196), (340, 208), (330, 216), (322, 224), (320, 214), (322, 200), (330, 188), (340, 171), (350, 157), (347, 142)], LIMPIO),
        (4, [(462, 144), (472, 153), (478, 170), (482, 184), (494, 191), (504, 203), (513, 215), (523, 228), (516, 232), (505, 220), (493, 210), (480, 205), (466, 203), (452, 204), (440, 208), (430, 215), (420, 224), (420, 205), (430, 196), (446, 191), (452, 181), (458, 166)], LIMPIO),
        (5, (405, 254, 8), None), (5, (404, 349, 8), None), (5, (403, 444, 8), None), (5, (400, 541, 8), None),
        (5, (398, 636, 8), None), (5, (396, 731, 8), None), (5, (291, 391, 8), None), (5, (523, 403, 8), None),
        (5, (366, 168, 6), None),
        (7, [(349, 94), (463, 94), (464, 148), (457, 166), (446, 190), (433, 193), (410, 226), (407, 222), (394, 193),
             (384, 182), (376, 166), (358, 152), (350, 138)], None),  # cuello del maniquí
    ],
    'estradir': [
        (7, [(457, 260), (470, 261), (486, 267), (492, 270), (492, 277), (485, 276), (470, 271), (457, 268)],
         hilo(lambda p: (p.L < 46) | (p.L > 100) | (p.g - p.b > -20))),               # bordado, solo el hilo
        (7, [(458, 270), (470, 273), (489, 281), (488, 285), (470, 279), (457, 274)],
         hilo(lambda p: (p.L < 46) | (p.L > 100))),
        (7, [(337, 89), (421, 89), (423, 120), (418, 142), (412, 163), (398, 178), (388, 198), (378, 209), (368, 196),
             (355, 183), (339, 165), (334, 142), (337, 112)], mas_claro(120)),  # cuello del maniquí
    ],
    'fogel': [
        (5, (400, 238, 9), None), (5, (398, 330, 9), None), (5, (400, 439, 9), None), (5, (400, 541, 9), None),
        (5, (398, 645, 9), None), (5, (400, 753, 9), None),
        (7, caja(480, 304, 586, 350), lambda p: (p.L > 105) | (p.g - p.b > -10)),                # bordado
        (7, [(339, 92), (460, 92), (462, 127), (465, 139), (463, 163), (454, 180), (442, 194), (424, 213), (409, 218),
             (393, 218), (373, 212), (356, 192), (342, 172), (335, 155), (335, 139), (339, 123)], lambda p: p.r - p.b > -25),  # cuello del maniquí
    ],
    'goodin': [
        (5, (379, 334, 10), None), (5, (377, 429, 11), None), (5, (374, 527, 11), None), (5, (374, 627, 11), None),
        (5, caja(448, 214, 506, 268), lambda p: (p.b - p.r > 20) | (p.g - p.r > 20) | (p.L < 140)),  # bordado
        (5, caja(440, 540, 452, 566), lambda p: p.g - p.r > 12),                                 # etiqueta verde
        (7, [(330, 88), (434, 88), (434, 130), (424, 150), (414, 195), (390, 260), (385, 295), (372, 262), (356, 200),
             (342, 150), (332, 130)], lambda p: (p.r - p.b > 14) | (p.L < 140)),
    ],
    'oster': [
        (7, [(368, 86), (442, 86), (450, 97), (452, 112), (450, 128), (445, 141), (437, 151), (428, 158), (418, 166),
             (408, 171), (400, 163), (390, 155), (380, 147), (371, 137), (366, 122), (366, 105)], None),  # cuello del maniquí
        (7, [(165, 640), (177, 641), (211, 628), (239, 632), (239, 735), (165, 735)], lambda p: p.r > p.b - 12),
        (7, [(561, 668), (599, 665), (633, 670), (633, 762), (561, 762)], lambda p: p.r > p.b - 12),
    ],
    'seguridad-lima': [
        (4, TODO, lambda p: p.g - p.b < 45),                                     # cintas grises, cierre y ribetes
        (5, caja(420, 224, 556, 262), lambda p: (p.L < 95) | (p.r - p.g > 25)),  # logo
        (2, (433, 261, 8), None), (2, (486, 261, 8), None),                      # sombras bajo el logo: son tela
    ],
    'seguridad-marino': [
        (4, TODO, lambda p: (p.L > 62) & (p.b - p.r < 12)),                      # cintas reflejantes y mica
        (4, [(230, 398), (304, 383), (316, 533), (250, 541)], LIMPIO),  # mica                                  # mica
        (4, caja(398, 378, 424, 815), lambda p: p.L > 26),                       # cierre
        (7, [(322, 88), (482, 88), (482, 140), (466, 160), (452, 225), (447, 320), (436, 345), (424, 376), (398, 376),
             (375, 345), (357, 318), (340, 250), (332, 200), (320, 160)], None),  # maniquí y prenda de debajo
    ],
    'cargo': [
        # mitad en sombra: a la derecha de la tapeta, con su luz aparte
        (6, [(400, 80), (404, 195), (393, 240), (390, 300), (388, 360), (389, 450), (390, 540), (392, 640), (388, 750), (390, 800), (389, 920), (800, 920), (800, 80)], None),
        (4, TODO, lambda p: (p.r - p.b > 45) & (p.L > 70)),                      # vivos amarillos
        (4, caja(248, 543, 354, 564), lambda p: (p.L > 120) & (p.r > p.b - 25)),                           # vivo blanco del bolsillo
        (4, caja(164, 332, 248, 373), mas_claro(120)),                           # vivo blanco de la manga
        (7, caja(481, 203, 556, 239), lambda p: (p.r - p.b > 15) | (p.L > 90)),  # bordado
        (7, [(359, 86), (453, 86), (453, 112), (452, 130), (449, 143), (441, 149), (433, 153), (425, 162), (418, 172),
             (412, 182), (406, 190), (400, 177), (392, 164), (383, 151), (375, 145), (365, 138), (363, 126), (359, 114),
             (358, 100)], None),  # cuello del maniquí
    ],
    'mezclilla': [
        # mitad en sombra: a la derecha del cierre, con su luz aparte
        (6, [(398, 80), (399, 130), (402, 270), (400, 300), (402, 345), (402, 930), (800, 930), (800, 80)], None),
        (5, (408, 114, 10), None),
    ],
    'recto-cargo': [],
    'odevalo': [
        (4, caja(5, 150, 795, 650), lambda p: (p.L > 105) & (p.sat < 60)),       # vivos blancos
        (7, [(531 + 31 * np.cos(t), 355 + 39 * np.sin(t)) for t in np.linspace(0, 6.3, 60)], None),  # logo circular
        (7, [(281, 633), (299, 633), (300, 660), (290, 669), (281, 660)], None),  # escudito
        (7, [(361, 90), (461, 90), (463, 160), (470, 166), (470, 214), (462, 240), (452, 267), (440, 292), (427, 312),
             (416, 327), (411, 327), (396, 310), (381, 285), (369, 261), (359, 233), (351, 207), (345, 185), (342, 162),
             (352, 155)], mas_claro(110)),  # cuello y escote del maniquí
    ],
}


# Por encima del cuello de la prenda solo hay maniquí: se toma el ancho completo para no dejarle un filo pintable
SOBRE_EL_CUELLO = {
    'hoont': (345, 88, 480, 124),
    'vigi': (335, 88, 478, 127),
    'estradir': (319, 80, 440, 109),
    'fogel': (326, 88, 476, 135),
    'goodin': (326, 88, 438, 128),
    'odevalo': (345, 88, 478, 150),
    'cargo': (354, 85, 461, 93),
    'seguridad-marino': (312, 88, 492, 122),
    'oster': (361, 88, 457, 96),
}
for _clave, _c in SOBRE_EL_CUELLO.items():
    ZONAS[_clave].append((7, caja(*_c), None))


def figura(f):
    lienzo = Image.new('L', (800, 1000), 0)
    d = ImageDraw.Draw(lienzo)
    if isinstance(f, tuple):
        x, y, r = f
        d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    else:
        d.polygon(f, fill=255)
    return np.array(lienzo) > 0


def procesar(clave, revisar=None):
    img = np.array(Image.open(f'public/trabajo-recorte/{clave}.png').convert('RGBA'))
    alfa = img[..., 3] > 0
    p = P(img[..., :3])
    zona = np.where(alfa, 2, 0).astype(np.uint8)
    for z, f, tono in ZONAS[clave]:
        m = figura(f)
        if tono == LIMPIO:
            # sin la tela azul clara que el polígono alcance a tocar: saldría como filo azul sobre el color nuevo
            m = ndi.binary_fill_holes(ndi.binary_opening(m & ~((p.L > 75) & (p.b - p.r > 30))))
            zona[m & alfa] = 7
            zona[ndi.binary_erosion(m, iterations=3) & alfa] = z
            continue
        if tono:
            m &= tono(p)
            # sin puntos sueltos ni agujeros: cierra rendijas y rellena
            m &= alfa
            if z == 5:  # logo sobre tela clara: el hilo y su filo; colorear.ts separa la tinta de la tela
                m = ndi.binary_dilation(m, iterations=2) & alfa
            elif getattr(tono, 'hilo', False):
                m = ndi.binary_dilation(m) & alfa
            elif m.any():
                m = ndi.binary_fill_holes(ndi.binary_closing(m, iterations=1) | m)
            lab, k = ndi.label(m, structure=np.ones((3, 3)))
            if k:
                m = np.isin(lab, np.flatnonzero(np.bincount(lab.ravel()) >= 8)[1:])
        zona[m & alfa] = z
    # pedazos conservados de 20 px o menos (vivos rotos, restos de contorno) se ven como motas del color viejo
    lab, k = ndi.label((zona != 2) & alfa)
    zona[np.isin(lab, np.flatnonzero(np.bincount(lab.ravel()) <= 20)) & (zona != 2) & alfa] = 2
    assert ((zona > 0) == alfa).all()
    Image.fromarray(zona * 32, 'L').save(f'public/trabajo-mascaras/{clave}.png', optimize=True)
    if revisar:
        vista = img[..., :3].astype(float)
        for z, c in TINTES.items():
            vista[zona == z] = vista[zona == z] * 0.5 + np.array(c) * 0.5
        vista[~alfa] = 255
        Image.fromarray(vista.astype(np.uint8)).save(f'{revisar}/m-{clave}.png')
    print(clave, {int(z): int((zona == z).sum()) for z in np.unique(zona) if z}, flush=True)


if __name__ == '__main__':
    args = sys.argv[1:]
    revisar = None
    if '--revisar' in args:
        i = args.index('--revisar')
        revisar = args[i + 1]
        del args[i:i + 2]
    os.makedirs('public/trabajo-mascaras', exist_ok=True)
    for c in args or ZONAS:
        procesar(c, revisar)
