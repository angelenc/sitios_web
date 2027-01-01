"""
Mapas de zonas de las 15 chamarras y chalecos (mismo formato que generar_mascaras_camisas.py).

    python scripts/generar_mascaras_chamarras.py [clave ...]     (desde catalogo-camisas/, después de recortar_chamarras.py)

Lee public/chamarras-recorte/<clave>.png y escribe public/chamarras-mascaras/<clave>.png (L, valor = zona × 32):
  2 tela que toma el color elegido · 4 piezas que se conservan (cierres, vivos, cintas, paneles, broches)
  7 maniquí, camisa de debajo y bordados sobre tela oscura.
Toda la prenda empieza en zona 2 y cada entrada de PIEZAS le quita lo que no se pinta.

Las coordenadas (`p`) son píxeles leídos sobre una ampliación 1.3x del recorte con origen en (100, 80).
"""
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

CARPETA = 'chamarras'
CUERPO, DETALLES, MANIQUI, PASO = 2, 4, 7, 32


def p(*puntos):
    return [(x / 1.3 + 100, y / 1.3 + 80) for x, y in puntos]


class Prenda:
    def __init__(self, clave):
        r = np.array(Image.open(f'public/{CARPETA}-recorte/{clave}.png').convert('RGBA')).astype(np.float32) / 255
        self.r, self.g, self.b, self.a = r[..., 0], r[..., 1], r[..., 2], r[..., 3]
        self.max = r[..., :3].max(axis=2)
        self.min = r[..., :3].min(axis=2)
        self.lum = 0.2126 * self.r + 0.7152 * self.g + 0.0722 * self.b
        self.sat = (self.max - self.min) / (self.max + 1e-3)

    def distinto_de_tela(self, ventana):
        """Distancia de color a la tela de alrededor (mediana): el hilo de un bordado sobre tela con sombras."""
        rgb = np.dstack([self.r, self.g, self.b])
        return np.linalg.norm(rgb - ndi.median_filter(rgb, size=(ventana, ventana, 1)), axis=2)

    def _dibujo(self, pintar):
        """Máscara dibujada a 4x y reducida: contornos sin dientes."""
        h, w = self.a.shape
        lienzo = Image.new('L', (w * 4, h * 4), 0)
        pintar(ImageDraw.Draw(lienzo))
        return np.array(lienzo.resize((w, h), Image.LANCZOS)) >= 128

    def poli(self, puntos):
        return self._dibujo(lambda d: d.polygon([(x * 4, y * 4) for x, y in puntos], fill=255))

    def linea(self, puntos, ancho):
        return self._dibujo(lambda d: d.line([(x * 4, y * 4) for x, y in puntos], fill=255, width=ancho * 4, joint='curve'))

    def caja(self, x0y0, x1y1):
        (x0, y0), (x1, y1) = p(x0y0, x1y1)
        return self._dibujo(lambda d: d.rectangle([x0 * 4, y0 * 4, x1 * 4, y1 * 4], fill=255))

    def discos(self, radio, *centros):
        def pintar(d):
            for x, y in p(*centros):
                d.ellipse([(x - radio) * 4, (y - radio) * 4, (x + radio) * 4, (y + radio) * 4], fill=255)
        return self._dibujo(pintar)


def pieza(m):
    """(conservar, sin_pintar) de una pieza trazada: sus 2 px de borde van en zona 7, para que colorear.ts no mezcle fronteras y salpique."""
    # Erosión cuadrada: mezclarFronteras mira un cuadrado de 2 px, en diagonal también
    return m, m & ~ndi.binary_erosion(m, structure=np.ones((3, 3)), iterations=2)


def franja(c, ancho, puntos):
    """Cierre o vivo: franja de ancho constante sobre una curva suave (coordenadas del recorte), con el borde en zona 7."""
    q = np.array(puntos, float)
    largo = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    t = np.arange(0, largo[-1] + 1, 1.0)
    curva = np.stack([ndi.gaussian_filter1d(np.interp(t, largo, q[:, i]), 4, mode='nearest') for i in (0, 1)], 1)
    # Como polígono de dos curvas paralelas: la línea gruesa de PIL deja muescas en cada unión
    dx, dy = np.gradient(curva, axis=0).T
    normal = np.stack([-dy, dx], 1) / np.maximum(np.hypot(dx, dy), 1e-6)[:, None] * ancho / 2
    return pieza(c.poli([tuple(x) for x in np.r_[curva + normal, (curva - normal)[::-1]]]))


def junta(*partes):
    return tuple(np.logical_or.reduce(x) for x in zip(*partes))


def limpia(m, minimo=25, cierre=2):
    """Una selección por color se vuelve una pieza de contorno liso: sin huecos, sin píxeles sueltos, sin dientes."""
    m = ndi.binary_closing(m, iterations=cierre)
    lab, k = ndi.label(m)
    if k:
        m = np.isin(lab, np.where(ndi.sum(m, lab, np.arange(1, k + 1)) >= minimo)[0] + 1)
    return ndi.median_filter(ndi.binary_fill_holes(m).astype(np.uint8), size=3).astype(bool)


def hilo(m):
    """Bordado sobre tela oscura: el hilo y su filo de 1 px."""
    return ndi.binary_dilation(m, iterations=1)


def cinta(c, umbral):
    """Reflejante: claro y poco saturado, con 1 px de su filo."""
    return ndi.binary_dilation(limpia((c.lum > umbral) & (c.sat < 0.25), 40), iterations=1)


def rojo(c, umbral=0.12):
    return (c.r - np.maximum(c.g, c.b) > umbral) & (c.r > 1.45 * c.g)


def maniqui(c, puntos, extra=True):
    """Espuma clara del maniquí dentro del polígono."""
    m = c.poli(p(*puntos)) & (c.min > 0.36) & (c.sat < 0.32) & extra
    m = ndi.binary_fill_holes(limpia(m, 200, 3))
    # Se engorda 2 px solo sobre filo claro y sin color: la tela (negra o de color) junto a la espuma sí se pinta
    anillo = ndi.binary_dilation(m, iterations=2) & (c.lum > 0.25) & (c.sat < 0.30) & extra
    return (m | anillo) & c.poli(p(*puntos))


# clave: función(c) -> (conservar, sin_pintar)
def onefort(c):
    vivo = limpia((c.g - c.b > 0.14) & (c.g > 0.28), 15)
    cierre = franja(c, 11, [(381, 222), (381, 290), (381.5, 400), (382, 500), (382.5, 600), (385, 700), (390, 790), (391, 868)])
    bolsa = franja(c, 8, [(516, 619), (522, 640), (527.5, 660), (534, 680), (537.5, 696), (538, 720), (538, 736)])
    # El filo contra el maniquí se traza: por color salía dentado
    espuma = c.poli([(325, 80), (323, 140), (327, 165), (347, 191), (370, 201), (380, 221), (384, 224), (387, 214), (393, 204), (403, 193), (415, 187), (428, 183), (436, 175), (439, 165), (431, 150), (427, 80)])
    conservar, sin = junta((ndi.binary_dilation(vivo, iterations=1), np.zeros_like(vivo)), cierre, bolsa)
    return conservar, sin | espuma

def dimens(c):
    broches, borde = pieza(c.discos(11, (349, 68), (365, 1033)))
    return broches, borde | hilo(limpia(c.caja((545, 282), (615, 357)) & (c.max > 0.42), 6, 1))

def transpo(c):
    cintas = cinta(c, 0.55) & ~c.poli(p((215, 0), (420, 0), (420, 135), (215, 135)))
    # La rendija gris de la cinta del pecho izquierdo también es cinta
    cintas |= c.poli([(261, 481), (272, 480), (263, 524), (252, 525)])
    logos = c.caja((115, 366), (202, 415)) | c.caja((466, 328), (585, 416))
    # El vivo rojo que baja junto al cierre (en sombra casi no es rojo: se traza). Los trozos rojos del forro del cuello se pintan.
    vivo = franja(c, 8, [(348, 132), (336, 150), (322, 176), (309, 198), (301, 217), (300, 232), (304, 252), (312, 290), (325, 340), (336, 405),
                         (343, 470), (347, 510), (353, 610), (361, 710), (369, 800), (376, 892)])
    herrajes = pieza(c.poli(p((286, 62), (308, 62), (308, 112), (286, 112))) | c.discos(8, (90, 962)))
    conservar, sin = junta(vivo, herrajes)
    return (cintas & ~logos | conservar,
            sin | hilo(limpia(logos & (c.lum > 0.45), 4, 1)) | maniqui(c, [(225, 0), (395, 0), (395, 45), (330, 75), (260, 80), (228, 55)]))

def paris(c):
    panel = c.poli(p((356, 237), (408, 237), (408, 503), (358, 503)))
    tirador = c.poli(p((345, 18), (363, 18), (379, 138), (362, 141)))
    return panel | tirador | c.linea(p((353, 15), (355, 200), (359, 450), (363, 700), (369, 1040)), 10), False


def fresh(c):
    cierres = (c.linea(p((407, 200), (372, 233), (364, 300), (360, 500), (357, 750), (354, 1070)), 9)
               | c.linea(p((306, 340), (308, 515)), 15) | c.poli(p((298, 368), (312, 365), (329, 422), (315, 428)))
               | c.poli(p((358, 262), (374, 262), (392, 326), (378, 330)))
               | c.linea(p((167, 702), (157, 740), (146, 795)), 11) | c.linea(p((580, 712), (592, 750), (578, 795)), 11))
    forro = (c.poli(p((176, 222), (215, 204), (265, 194), (320, 193), (358, 212), (350, 224), (300, 214), (245, 228), (182, 250)))
             | c.linea(p((386, 232), (420, 210), (460, 204), (556, 219)), 7))
    blanco_oro = (c.lum > 0.55) | (c.r - c.b > 0.08)
    parche = ndi.binary_dilation(blanco_oro & c.caja((174, 405), (286, 455)), iterations=2)
    # Hilo y su filo de 1 px, sin cerrar huecos: con cierre las letras se fundían en manchas azules
    alas = hilo((blanco_oro | (c.b - c.r > 0.14)) & c.caja((472, 397), (582, 436)))
    return (cierres | forro | c.discos(7, (16, 1033), (693, 987)),
            parche | alas | maniqui(c, [(255, 0), (480, 0), (475, 110), (420, 170), (385, 225), (368, 232), (345, 205), (290, 175), (265, 120)], c.r >= c.b - 0.01))


def coold(c):
    verde = limpia((c.g - np.maximum(c.r, c.b) > 0.05) & (c.g > 0.12), 60, 3)
    verde = ndi.binary_dilation(verde, iterations=2)
    # La bolsa derecha se traza: por color dejaba un halo de rayitas
    bolsa = c.poli([(508, 562), (529, 554), (536, 582), (541, 612), (545, 668), (551, 687), (529, 696), (521, 645), (512, 580)])
    verde &= ~ndi.binary_dilation(bolsa, iterations=6)
    cierres = (c.linea(p((390, 150), (389, 300), (386, 500), (386, 700), (393, 945)), 11)
               | c.linea(p((265, 150), (330, 136), (378, 150)), 6) | c.linea(p((400, 150), (445, 140), (515, 152)), 6))
    # Entre el cuello verde y el maniquí solo hay sombra: ahí no asoma tela marina
    hueco = c.poli([(336, 118), (454, 118), (454, 160), (438, 174), (418, 194), (404, 208), (390, 203), (368, 180), (340, 146)])
    bolsa, borde = pieza(bolsa)
    return verde | cierres | bolsa, borde | hueco | maniqui(c, [(300, 0), (470, 0), (465, 90), (420, 140), (395, 148), (370, 135), (330, 95), (305, 70)])


def dompay(c):
    cuello = c.poli(p((255, 0), (340, 0), (371, 62), (406, 0), (488, 0), (483, 95), (496, 137), (468, 162), (420, 170), (372, 173), (300, 166), (263, 150), (253, 137), (260, 95)))
    cierre, borde = franja(c, 13, [(390, 150), (389.5, 250), (391, 330), (393, 400), (393, 500), (392, 560), (390, 650), (388, 730), (387, 820), (386, 908)])
    return cuello | cierre | cinta(c, 0.50) & ~ndi.binary_dilation(cierre, iterations=1), borde

def impala(c):
    # Coordenadas del recorte: el filo del maniquí y del ribete se trazan porque por color salían dentados
    ribete = (c.poli([(284, 232), (297, 224), (353, 213), (385, 216), (396, 228), (395, 237), (385, 233), (353, 230), (296, 244), (287, 239)])
              | c.poli([(404, 229), (413, 218), (436, 213), (478, 218), (511, 229), (514, 236), (509, 245), (478, 238), (436, 229), (409, 234)]))
    cierre = c.linea(p((382, 195), (388, 260), (388, 600), (388, 900), (390, 1080)), 12)
    espuma = c.poli([(332, 94), (466, 94), (466, 125), (451, 143), (450, 165), (431, 213), (400, 232), (376, 203), (348, 175), (347, 148), (332, 128)])
    return ribete | cierre, espuma


def summer(c):
    # La manga acaba en el borde de la franja blanca (la tela negra se pinta hasta ahí)
    manga, borde = pieza(c.poli([(258, 196), (255, 202), (251, 232), (249, 264), (246, 280), (242, 296), (241, 320), (240, 344), (242, 376), (245, 392), (250, 408),
                                 (254, 424), (254, 456), (261, 488), (265, 505), (265, 520), (258, 552), (249, 584), (247, 616), (245, 648), (244, 700), (246, 744),
                                 (247, 800), (249, 824), (245, 845), (245, 915)] + p((110, 1090), (-130, 1090), (-130, 200), (70, 180))))
    tirador = c.poli(p((344, 180), (362, 178), (381, 245), (362, 250)))
    vivos = limpia(rojo(c) & c.poli(p((200, 120), (500, 120), (500, 210), (200, 210))), 12, 1)
    cierre = franja(c, 11, [(372, 192), (370, 215), (370, 300), (370, 400), (369, 500), (366.5, 580), (366, 700), (365, 800), (365, 858)])
    conservar, sin = junta((manga, borde), cierre)
    return (conservar | tirador | vivos | c.discos(7, (689, 978), (735, 968), (756, 967)),
            sin | maniqui(c, [(250, 0), (450, 0), (445, 85), (400, 130), (370, 155), (340, 150), (300, 110), (265, 80)]))

def onix(c):
    conservar, sin = junta(
        franja(c, 13, [(399, 188), (398, 260), (399, 400), (399, 480), (398.5, 560), (398, 650), (397, 720), (399, 780), (401, 860)]),
        franja(c, 8, [(316, 191), (321, 183), (335, 177), (352, 173), (369, 170), (384, 170)]),
        franja(c, 8, [(428, 173), (437, 175), (453, 178), (470, 183), (486, 191), (493, 195)]))
    return (conservar | c.discos(8, (30, 955), (743, 968)),
            sin | maniqui(c, [(300, 0), (490, 0), (480, 80), (430, 115), (400, 150), (385, 150), (350, 100), (310, 80)]))

def naski(c):
    cierre = limpia(c.linea(p((399, 108), (397, 200), (393, 400), (389, 600), (385, 800), (378, 1070)), 16) & (rojo(c, 0.22) == False) & (c.lum < 0.62), 30)
    return (cierre | c.discos(6, (33, 932), (753, 926)),
            maniqui(c, [(315, 0), (490, 0), (475, 50), (445, 95), (420, 112), (393, 108), (370, 118), (340, 105), (322, 60)], c.r - c.g < 0.10))


def freener(c):
    # Los tiradores casi no se distinguen de la tela en la foto: se pintan como cuerpo
    return franja(c, 12, [(399, 196), (399.5, 300), (399.5, 500), (399.5, 700), (400, 860)])

def capity(c):
    conservar, sin = junta(
        franja(c, 12, [(402, 250), (403, 320), (404, 450), (404, 650), (404, 800), (403, 910)]),
        franja(c, 9, [(358, 126), (362, 145), (364, 172), (364, 197), (372, 210), (382, 222), (392, 234), (401, 242)]),
        franja(c, 9, [(449, 123), (441, 142), (436, 163), (431, 190), (423, 208), (413, 223), (404, 240)]),
        pieza(c.poli([(396, 233), (409, 233), (409, 258), (396, 258)])))
    cordon = c.linea(p((390, 228), (384, 262), (376, 298)), 10)
    aros = hilo(limpia(c.caja((534, 350), (632, 402)) & (c.lum > 0.45), 6, 1))
    # La camisa de debajo: todo lo que queda dentro de la V del cierre, sin filos que tomen color
    camisa = c.poli([(348, 80), (478, 80), (458, 118), (447, 124), (439, 142), (434, 163), (429, 189), (421, 207), (411, 222), (402, 235),
                     (394, 230), (384, 220), (374, 208), (367, 196), (366, 172), (365, 145), (361, 126), (355, 112)]) & ~conservar
    return conservar | cordon, sin | aros | camisa

def mesum(c):
    logo = c.poli(p((505, 345), (520, 315), (565, 300), (610, 312), (637, 332), (642, 380), (610, 405), (560, 414), (520, 395), (505, 370)))
    hilos = logo & (((c.sat > 0.28) & (c.max > 0.34)) | (c.lum > 0.42))
    cierre = c.linea(p((404, 60), (408, 300), (409, 600), (405, 900), (405, 1070)), 10)
    return cierre | cinta(c, 0.55) & ~logo, hilo(limpia(hilos, 4, 1))


def minet(c):
    gris = ndi.binary_dilation(limpia(c.lum > 0.34, 80, 3), iterations=1)
    cierre, borde = franja(c, 13, [(409.5, 122), (409.5, 200), (409, 300), (408, 380), (406, 460), (405, 550), (404, 620), (402.5, 700), (402, 800), (403, 892)])
    # Arriba del canesú no hay marino: la franja junto al cierre se conserva entera. Abajo, sus brillos no son tela gris.
    arriba = c.linea([(410, 112), (407, 315)], 34)
    gris &= ~(ndi.binary_dilation(cierre, iterations=4) & ~arriba)
    return gris | cierre | arriba, borde & ~arriba


PIEZAS = {f.__name__: f for f in (onefort, dimens, transpo, paris, fresh, coold, dompay, impala, summer, onix, naski, freener, capity, mesum, minet)}


def construir(clave):
    c = Prenda(clave)
    conservar, sin_pintar = PIEZAS[clave](c)
    nucleo = c.a >= 20 / 255
    # Motas sueltas de una selección por color (20 px o menos) no son piezas: vuelven a ser tela
    lab, k = ndi.label(conservar & nucleo)
    if k:
        conservar = conservar & (np.bincount(lab.ravel()) > 20)[lab]
    z = np.where(nucleo, CUERPO, 0).astype(np.uint8)
    z[nucleo & conservar] = DETALLES
    z[nucleo & sin_pintar] = MANIQUI
    # El halo de alfa bajo toma la zona más cercana: todo píxel visible lleva zona
    _, (iy, ix) = ndi.distance_transform_edt(~nucleo, return_indices=True)
    z = np.where(c.a > 0, z[iy, ix], 0)
    return c, z


def main():
    for clave in sys.argv[1:] or PIEZAS:
        c, z = construir(clave)
        Image.fromarray((z * PASO).astype(np.uint8), 'L').save(f'public/{CARPETA}-mascaras/{clave}.png', optimize=True)
        tela = (z == CUERPO) & (c.a > 0.99)
        color = '#%02X%02X%02X' % tuple(int(np.median(x[tela]) * 255) for x in (c.r, c.g, c.b))
        print(clave, {int(v): int((z == v).sum()) for v in np.unique(z) if v}, 'tela', color)


if __name__ == '__main__':
    main()
