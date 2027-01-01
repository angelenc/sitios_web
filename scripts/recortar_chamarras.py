"""
Fotos y recortes de las 15 chamarras y chalecos (Sección 4, páginas 21 a 35), sobre recorte_comun.py.

    python scripts/recortar_chamarras.py [clave ...]     (desde catalogo-camisas/)

Escribe public/chamarras/<clave>.jpg y public/chamarras-recorte/<clave>.png|.webp. Después van los mapas:
    python scripts/generar_mascaras_chamarras.py

Todas las coordenadas son de la página (1080x1080). Por prenda:
  caja    lo que se manda a rembg.
  limite  polígono fuera del cual se borra: la chamarra de atrás, las mangas de camisa bajo un chaleco.
  huecos  polígonos donde se borra lo que es fondo (lila o blanco) y rembg dejó dentro, entre brazo y cuerpo.
"""
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

from recorte_comun import guardar, pagina, recortar

CARPETA = 'chamarras'
CHALECOS = ('capity', 'mesum', 'minet')
CLARO = {'paris': 165}  # tela gris: en sus huecos solo es fondo lo casi blanco


def pts(ox, oy, escala, puntos):
    """Puntos medidos sobre una ampliación (origen y aumento) -> coordenadas de página."""
    return [(ox + x / escala, oy + y / escala) for x, y in puntos]


# clave: (página, caja, limite, huecos)
PRENDAS = {
    'onefort': (21, (465, 340, 885, 1015), [(465, 340), (700, 340), (706, 420), (738, 440), (754, 449), (816, 474), (822, 488), (828, 528), (833, 562), (840, 604),
                                            (846, 661), (850, 703), (857, 747), (885, 765), (885, 1015), (465, 1015)],
                [[(765, 620), (805, 620), (805, 850), (765, 850)], [(550, 620), (600, 620), (600, 850), (550, 850)]]),
    'dimens': (22, (515, 245, 1075, 915), None, []),
    'transpo': (23, (510, 410, 1035, 1050), pts(600, 430, 4, [(250, 100), (320, 80), (330, 72), (460, 33), (620, 18), (668, 12), (698, 33), (732, 168), (762, 250), (792, 274)])
                + [(836, 505), (877, 525), (906, 550), (928, 582), (932, 595), (940, 640), (955, 671), (976, 740), (990, 785), (1008, 838), (1035, 900),
                   (1035, 1050), (510, 1050), (510, 560), (579, 560), (604, 541), (624, 534), (652, 516), (668, 508), (668, 500)], []),
    'paris': (24, (535, 230, 1045, 920), None, [[(575, 500), (640, 500), (640, 720), (575, 720)], [(880, 500), (940, 500), (940, 720), (880, 720)]]),
    'fresh': (25, (530, 230, 1065, 915), [(530, 230), (1065, 230), (1065, 915), (870, 915), (866, 893), (800, 893), (800, 915), (530, 915)], []),
    'coold': (26, (465, 295, 1080, 925), None, []),
    'dompay': (27, (525, 255, 1050, 915), None, []),
    'impala': (28, (490, 250, 1050, 875), None, []),
    'summer': (29, (530, 240, 1060, 900), None, []),
    'onix': (30, (495, 250, 1080, 850), None, []),
    'naski': (31, (530, 230, 1070, 875), None, [[(620, 420), (710, 420), (710, 660), (620, 660)], [(890, 480), (960, 480), (960, 660), (890, 660)]]),
    'freener': (32, (540, 250, 1072, 915), None, []),
    'capity': (33, (520, 250, 950, 910), pts(530, 320, 2.069, [
        (150, 92), (250, 20), (250, -160), (700, -160), (720, 0), (772, 80), (786, 100), (790, 200), (784, 300), (786, 390), (778, 450), (780, 500),
        (770, 560), (766, 600), (774, 650), (782, 800), (778, 900), (770, 1000), (764, 1048), (665, 1108), (560, 1135), (450, 1138), (350, 1122),
        (255, 1085), (205, 1045), (194, 950), (192, 800), (188, 600), (182, 500), (172, 400), (160, 300), (146, 220), (136, 140), (139, 108)]), []),
    'mesum': (34, (530, 245, 960, 900), pts(540, 240, 1.844, [
        (112, 236), (180, 198), (262, 150), (285, 60), (330, 20), (520, 20), (545, 150), (620, 185), (690, 232), (703, 262), (700, 320), (692, 400),
        (682, 450), (668, 500), (656, 550), (642, 600), (636, 700), (640, 750), (648, 800), (660, 860), (668, 900), (668, 1000), (664, 1145),
        (560, 1185), (480, 1200), (360, 1200), (250, 1190), (165, 1155), (156, 1100), (150, 1000), (152, 900), (160, 862), (172, 800), (182, 720),
        (180, 660), (170, 600), (160, 540), (148, 470), (134, 430), (118, 390), (106, 340), (99, 300), (100, 260)]), []),
    'minet': (35, (590, 265, 980, 915), pts(600, 260, 1.845, [
        (75, 268), (215, 165), (240, 130), (250, 40), (330, 25), (480, 45), (505, 165), (645, 266), (660, 292), (670, 330), (672, 420), (664, 480),
        (650, 560), (640, 620), (622, 700), (610, 780), (617, 880), (612, 1000), (608, 1125), (490, 1185), (350, 1198), (200, 1185), (90, 1145),
        (88, 1100), (90, 1000), (90, 860), (100, 780), (82, 660), (70, 590), (56, 520), (44, 470), (33, 420), (28, 360), (32, 325), (45, 293)]), []),
}


# Retoques sobre el recorte ya hecho (coordenadas del recorte 800x1000)
BORRAR = {
    # Hueco entre cuerpo y manga: fuera la hebilla y el bulto
    'onefort': [(550, 548), (535.5, 548), (536.5, 600), (537, 628), (541, 650), (543.5, 665), (543, 690), (540, 708), (540, 732), (544, 780), (563, 772),
                (553.5, 718), (549.5, 700), (553, 685), (553, 665), (546, 648), (545, 600), (546.5, 570)],
    # Astilla marino por fuera del canesú
    'minet': [(196, 258), (188, 278), (181, 297), (178.5, 312), (177, 326), (174, 334), (160, 334), (160, 258)],
}
MOTAS = {'dimens': [(597, 456, 5), (594, 475, 5)]}  # puntos claros: toman el color de la tela de alrededor


def retocar(img, clave):
    if clave in BORRAR:
        h, w = img.shape[:2]
        img[poligono((0, 0, w, h), BORRAR[clave]), :] = 0
    for x, y, r in MOTAS.get(clave, []):
        yy, xx = np.ogrid[:img.shape[0], :img.shape[1]]
        d = np.hypot(xx - x, yy - y)
        alrededor = (d > r) & (d <= r + 4) & (img[..., 3] > 250)
        img[..., :3][(d <= r) & (img[..., 3] > 0)] = np.median(img[..., :3][alrededor], axis=0)


def poligono(caja, puntos):
    """Máscara del tamaño de la caja, dibujada a 4x para que el borde no haga dientes."""
    w, h = caja[2] - caja[0], caja[3] - caja[1]
    lienzo = Image.new('L', (w * 4, h * 4), 0)
    ImageDraw.Draw(lienzo).polygon([((x - caja[0]) * 4, (y - caja[1]) * 4) for x, y in puntos], fill=255)
    return np.array(lienzo.resize((w, h), Image.LANCZOS)) >= 128


def fondo_en(foto, caja, huecos, clave):
    """Fondo (lila o casi blanco) que quedó encerrado: el lila en cualquier parte, el blanco solo en `huecos`."""
    rgb = np.array(foto.crop(caja)).astype(int)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lila = (b > 180) & (r > 115) & (g > 100) & (b - r > 34) & (b - g > 26)
    zona = np.zeros(r.shape, bool)
    for h in huecos:
        zona |= poligono(caja, h)
    minimo = CLARO.get(clave, 80)
    # En `huecos` todo lo claro y no cálido es fondo (también el filo mezclado): ahí la prenda es negra, amarilla o roja
    fondo = lila | (zona & (((rgb.mean(axis=2) > minimo) & (b - r >= -4)) | ((g > 130) & (b - r > -60))))
    lab, k = ndi.label(fondo)
    tam = ndi.sum(fondo, lab, np.arange(1, k + 1))
    return np.isin(lab, np.where(tam >= 6)[0] + 1)


def main():
    for clave in sys.argv[1:] or PRENDAS:
        n, caja, limite, huecos = PRENDAS[clave]
        foto = pagina(n)
        foto.crop(caja).save(f'public/{CARPETA}/{clave}.jpg', quality=90)
        quitar = fondo_en(foto, caja, huecos, clave)
        if limite:
            dentro = poligono(caja, limite)
            if clave in CHALECOS:  # 3 px hacia adentro: fuera quedan los restos blancos de la camisa en las sisas
                dentro = ndi.binary_erosion(dentro, iterations=3, border_value=1)
            quitar |= ~dentro
        img = np.array(recortar(foto, caja, quitar=quitar))
        lab, k = ndi.label(img[..., 3] > 0)  # al vaciar un hueco pueden quedar motas sueltas
        img[lab != np.argmax(np.bincount(lab.ravel())[1:]) + 1] = 0
        retocar(img, clave)
        guardar(Image.fromarray(img, 'RGBA'), CARPETA, clave)
        print(clave)


if __name__ == '__main__':
    main()
