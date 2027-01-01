"""
Recortes de las 14 prendas de «Equipo de trabajo» (catálogo, páginas 40 a 52 y 72).

Uso (desde catalogo-camisas/): python scripts/recortar_trabajo.py [clave ...]

Escribe public/trabajo/<clave>.jpg y public/trabajo-recorte/<clave>.png y .webp. rembg propone la prenda y los polígonos
(en coordenadas de la caja) corrigen lo que pierde o le sobra; en los chalecos el polígono es el recorte completo, para
dejar fuera las mangas y el cuello de la prenda de debajo. Los datos de cada prenda están en PRENDAS.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

from recorte_comun import alfa_rembg, guardar, nucleo_de, pagina, recortar

U2 = 'u2net'

# clave: página, caja (x0, y0, x1, y1) en la página y, según haga falta:
# modelo de rembg · suma (maniquí o mangas que rembg pierde) · resta (fondo que se cuela) · solo (recorte completo a mano)
# claro: polígonos sobre huecos de fondo lila encerrados en prendas oscuras
# beige: cajas donde lo que tira a beige es el maniquí asomando entre manga y torso
PRENDAS = {
    'fersa': dict(pag=40, caja=(595, 180, 950, 1032), modelo=U2,
                  resta=[[(178, 852), (178, 778), (219, 771), (217, 800), (215, 830), (224, 852)], [(218, 843), (248, 843), (248, 852), (218, 852)], [(268, 262), (272, 262), (275, 276), (272, 277)],
                         [(190, 768), (219, 768), (218, 778), (190, 792)]],
                  claro=[[(262, 255), (292, 280), (308, 340), (322, 400), (322, 485), (262, 485)]]),
    'reicer': dict(pag=41, caja=(630, 208, 955, 1030), modelo=U2,
                   resta=[[(160, 822), (160, 735), (188, 730), (188, 770), (189, 800), (196, 822)],
                          [(250, 418), (272, 418), (250, 492), (243, 508)],
                          [(172, 714), (191, 717), (190, 732), (170, 732)]]),
    'hoont': dict(pag=42, caja=(570, 245, 1035, 925), suma=[
        # manga izquierda (mezclilla casi negra, rembg la deja agujereada)
        [(74, 125), (65, 135), (57, 143), (53, 155), (50, 175), (50, 200), (48, 220), (44, 250), (38, 280), (32, 310),
         (28, 340), (23, 390), (18, 430), (16, 480), (14, 520), (12, 540), (10, 545), (10, 600), (15, 610), (22, 612), (35, 600),
         (40, 585), (43, 570), (43, 560), (52, 562), (53, 558), (48, 552), (46, 545), (42, 535), (40, 515), (43, 505),
         (55, 490), (65, 470), (72, 440), (76, 410), (79, 380), (76, 350), (72, 330), (71, 320), (75, 315), (85, 303),
         (98, 300), (105, 250), (105, 200), (100, 150), (85, 125)],
        # cuello del maniquí
        [(198, 16), (203, 12), (210, 11), (245, 12), (270, 14), (280, 17), (285, 26), (283, 55), (280, 78), (262, 90),
         (250, 110), (244, 130), (238, 120), (225, 90), (210, 78), (199, 76), (198, 45)]]),
    'vigi': dict(pag=43, caja=(540, 238, 1025, 975), resta=[
        [(380, 306), (387, 312), (398, 328), (400, 345), (397, 352), (395, 420), (402, 495), (379, 500), (376, 420), (379, 360)]], suma=[
        # manga derecha (rembg la deja suelta)
        [(430, 143), (442, 146), (456, 156), (459, 170), (461, 230), (463, 280), (465, 360), (467, 420), (469, 470),
         (470, 520), (468, 560), (466, 600), (466, 640), (461, 655), (452, 667), (446, 672), (441, 666), (438, 655),
         (436, 630), (432, 610), (427, 590), (420, 565), (415, 545), (408, 520), (403, 490), (400, 460), (397, 420),
         (396, 380), (398, 346), (392, 336), (383, 312), (370, 290), (385, 240), (410, 180)],
        [(207, 12), (212, 8), (230, 6), (280, 6), (300, 8), (309, 14), (309, 40), (306, 62), (300, 85), (285, 105),
         (262, 126), (245, 105), (225, 80), (210, 60), (207, 35)]]),
    'estradir': dict(pag=44, caja=(630, 245, 1020, 980)),
    'fogel': dict(pag=45, caja=(490, 312, 1075, 952), beige=[(120, 285, 158, 355), (424, 285, 462, 355)]),
    'goodin': dict(pag=46, caja=(525, 230, 1065, 995), resta=[[(250, 749), (292, 749), (292, 765), (250, 765)],
                          # franjas de la página entre el costado y la manga derecha
                          [(384, 205), (394, 212), (392, 230), (397, 248), (407, 271), (403, 303), (408, 316), (413, 331), (417, 341), (426, 355), (430, 379), (434, 403), (441, 435), (446, 467), (450, 503), (451, 510), (473, 512), (511, 510), (533, 510), (533, 731), (432, 731), (425, 681), (420, 652), (412, 603), (406, 576), (402, 540), (394, 503), (384, 467), (379, 447), (370, 403), (366, 364), (364, 331), (365, 303), (369, 267), (376, 226)]]),
    'oster': dict(pag=47, caja=(570, 262, 960, 990)),
    'seguridad-lima': dict(pag=48, caja=(555, 228, 1005, 897), solo=[
        (175, 43), (170, 49), (158, 60), (148, 85), (138, 89), (120, 98), (103, 108), (96, 115), (88, 123), (74, 130),
        (74, 145), (75, 170), (76, 200), (77, 240), (79, 258), (81, 272), (83, 285), (81, 290), (82, 305), (86, 322),
        (90, 340), (91, 370), (92, 390), (101, 392), (102, 410), (102, 430), (102, 450), (102, 480), (103, 495),
        (100, 502), (100, 535), (97, 540), (99, 548), (110, 554), (140, 560), (170, 566), (200, 570), (228, 572),
        (260, 569), (290, 566), (320, 562), (337, 558), (343, 553), (347, 540), (350, 525), (351, 500), (351, 480),
        (352, 430), (352, 398), (354, 385), (369, 383), (373, 379), (368, 372), (365, 355), (361, 340), (359, 325),
        (358, 318), (361, 310), (364, 290), (366, 282), (369, 265), (370, 240), (373, 225), (375, 200), (381, 170),
        (384, 150), (385, 132), (382, 127), (372, 122), (366, 120), (362, 116), (352, 111), (341, 106), (332, 100), (322, 93),
        (312, 86), (305, 72), (295, 62), (290, 55), (282, 45), (280, 45), (282, 52), (277, 64), (270, 73), (262, 81), (252, 88), (244, 93), (236, 98),
        (231, 101), (224, 99), (212, 94), (204, 89), (196, 83), (188, 77), (181, 69), (177, 61), (176, 52)]),
    'seguridad-marino': dict(pag=49, caja=(530, 228, 1030, 935), solo=[
        (207, 13), (212, 9), (230, 6), (270, 5), (306, 7), (314, 10), (316, 30), (322, 38), (325, 45), (327, 55),
        (329, 72), (335, 72), (343, 78), (350, 86), (358, 90), (365, 92), (371, 98), (382, 104), (389, 105), (396, 103),
        (405, 112), (415, 116), (430, 119), (445, 125), (455, 131), (456, 136), (456, 165), (452, 190), (445, 215),
        (438, 232), (428, 247), (418, 270), (414, 300), (412, 330), (410, 345), (406, 355), (405, 365), (405, 380),
        (406, 400), (405, 412), (402, 418), (408, 435), (414, 450), (417, 461), (419, 480), (420, 500), (419, 515),
        (416, 535), (417, 556), (417, 575), (417, 590), (416, 612), (408, 622), (395, 628), (380, 632), (365, 636),
        (345, 636), (335, 632), (325, 625), (314, 605), (305, 590), (295, 575), (285, 567), (275, 564), (265, 566),
        (260, 575), (252, 590), (240, 605), (225, 625), (210, 637), (190, 636), (170, 633), (150, 628), (126, 620),
        (125, 600), (125, 580), (124, 568), (124, 560), (127, 550), (128, 530), (130, 515), (126, 505), (125, 480),
        (127, 465), (129, 455), (134, 445), (139, 437), (139, 431), (133, 427), (131, 415), (130, 390), (127, 380),
        (129, 375), (123, 360), (121, 345), (120, 320), (115, 290), (105, 260), (95, 230), (85, 200), (73, 178),
        (67, 165), (67, 153), (71, 148), (80, 143), (90, 135), (100, 130), (115, 122), (128, 117), (138, 113), (143, 114),
        (150, 108), (158, 103), (165, 98), (175, 90), (180, 82), (188, 77), (195, 73), (200, 68), (200, 55), (202, 45),
        (204, 40), (207, 37)]),
    'cargo': dict(pag=50, caja=(535, 220, 975, 958), modelo=U2),
    'mezclilla': dict(pag=51, caja=(620, 240, 915, 955),
                      resta=[[(195, 696), (210, 685), (226, 665), (227, 638), (248, 650), (248, 705)]]),
    'recto-cargo': dict(pag=52, caja=(630, 270, 940, 975)),
    # orla: la manga derecha termina en un filo oscuro de 2 px junto al vivo blanco; se ensancha con el marino de la tela
    'odevalo': dict(pag=72, caja=(490, 325, 1075, 885), orla=dict(tela=(540, 215), ancho=9, linea=[
        (572, 177), (577, 181), (576, 189), (573, 201), (568, 213), (562, 223), (555, 236), (548, 246), (540, 255),
        (531, 262), (522, 267), (516, 266)])),
}


# todo: cae el polígono entero · lila o claro: solo los píxeles de ese tono dentro del polígono
BORRA = {
    'estradir': [('todo', [(339, 80), (410, 80), (410, 89), (339, 89)]), ('lila', [(241, 365), (261, 365), (261, 420), (241, 420)]),
                 ('lila', [(506, 395), (526, 395), (526, 440), (506, 440)])],
    'vigi': [('todo', [(242, 440), (256, 440), (266, 490), (266, 535), (256, 535), (240, 465)]),
             ('claro', [(256, 438), (272, 445), (272, 545), (256, 545)]),
             
             ('lila', [(560, 620), (615, 620), (615, 770), (575, 770)]), ('claro', [(562, 620), (578, 620), (578, 658), (562, 658)])],
    'fogel': [('todo', [(645, 866), (699, 866), (699, 899), (645, 899)]),
              ('claro', [(200, 504), (220, 504), (220, 553), (200, 553)]), ('claro', [(580, 504), (602, 504), (602, 553), (580, 553)])],
    'hoont': [('lila', [(130, 820), (160, 820), (160, 855), (130, 855)]), ('lila', [(155, 778), (175, 778), (175, 795), (155, 795)])],
    'oster': [('todo', [(552, 640), (561, 640), (561, 765), (552, 765)])],
    'reicer': [('claro', [(480, 310), (494, 310), (494, 345), (480, 345)]), ('lila', [(268, 490), (288, 490), (288, 510), (268, 510)]),
               ('lila', [(494, 410), (513, 420), (513, 508), (494, 508)]),
               ('lila', [(481, 312), (495, 312), (495, 350), (481, 350)]),
               ('todo', [(390, 868), (416, 868), (416, 915), (390, 915)])],
}


def relleno(poligonos, tam):
    lienzo = Image.new('L', tam, 0)
    for p in poligonos:
        ImageDraw.Draw(lienzo).polygon(p, fill=255)
    return np.array(lienzo) > 0


def avisar_borde(clave, corte, modelo, quitar, agregar):
    """Si la prenda toca su caja, casi siempre está rebanada: hay que ensanchar la caja (salvo que la tape la página)."""
    n = nucleo_de(alfa_rembg(corte, modelo))
    if agregar is not None:
        n = n | agregar
    if quitar is not None:
        n = n & ~quitar
    lados = [lado for lado, borde in (('izquierda', n[:, 0]), ('arriba', n[0]), ('derecha', n[:, -1]), ('abajo', n[-1])) if borde.any()]
    if lados:
        print(f'AVISO {clave}: la prenda toca el borde de su caja ({", ".join(lados)})', flush=True)


def procesar(clave):
    d = PRENDAS[clave]
    foto = pagina(d['pag'])
    corte = foto.crop(d['caja'])
    modelo = d.get('modelo', 'isnet-general-use')
    agregar = quitar = None
    if 'solo' in d:
        agregar = relleno([d['solo']], corte.size)
        quitar = ~agregar
    if 'suma' in d:
        suma = relleno(d['suma'], corte.size)
        junto = nucleo_de(alfa_rembg(corte, modelo)) | suma
        # sin rendijas transparentes entre lo que se suma a mano y lo que ya traía rembg
        agregar = suma | (ndi.binary_closing(junto, iterations=4) & ndi.binary_dilation(suma, iterations=6))
    if 'resta' in d:
        quitar = relleno(d['resta'], corte.size)
    if 'orla' in d:
        o = d['orla']
        linea = Image.new('L', corte.size, 0)
        ImageDraw.Draw(linea).line(o['linea'], fill=255, width=o['ancho'], joint='curve')
        agregar = np.array(linea) > 0
        corte.paste(corte.getpixel(o['tela']), mask=linea)
        foto = foto.copy()
        foto.paste(corte, d['caja'][:2])
    if 'claro' in d:
        # huecos cerrados entre manga y cuerpo que el relleno de rembg da por prenda: dentro del polígono cae lo claro
        rgb = np.array(corte).astype(int)
        hueco = relleno(d['claro'], corte.size) & (rgb[..., 2] - rgb[..., 0] > 25)  # el fondo lila; la prenda no lo es
        hueco = ndi.binary_dilation(hueco, iterations=1)
        quitar = hueco if quitar is None else quitar | hueco
    if 'beige' in d:
        rgb = np.array(corte).astype(int)
        zonas = np.zeros(rgb.shape[:2], bool)
        for x0, y0, x1, y1 in d['beige']:
            zonas[y0:y1, x0:x1] = True
        quitar = ndi.binary_dilation(ndi.binary_opening(zonas & (rgb[..., 0] > rgb[..., 2] + 8)), iterations=2) & zonas
    avisar_borde(clave, corte, modelo, quitar, agregar)
    corte.save(f'public/trabajo/{clave}.jpg', quality=90)
    guardar(recortar(foto, d['caja'], modelo, quitar=quitar, agregar=agregar), 'trabajo', clave)
    if clave in BORRA:
        limpiar(clave)
    print(clave, flush=True)


def limpiar(clave):
    """Restos sueltos de fondo en el PNG ya terminado (coordenadas del lienzo de 800x1000)."""
    img = Image.open(f'public/trabajo-recorte/{clave}.png').convert('RGBA')
    px = np.array(img)
    rgb = px[..., :3].astype(int)
    for cual, poligono in BORRA[clave]:
        zona = relleno([poligono], img.size)
        if cual == 'lila':
            zona &= (rgb[..., 2] - rgb[..., 0] > 25) & (rgb[..., 1] - rgb[..., 0] < 10) & (rgb.mean(axis=2) > 90)  # lila y morado, no el azul de la tela
        if cual == 'claro':
            zona &= rgb.mean(axis=2) > 150
        if cual == 'gris':
            zona &= rgb.mean(axis=2) > 70
        px[zona] = 0
    guardar(Image.fromarray(px, 'RGBA'), 'trabajo', clave)


if __name__ == '__main__':
    os.makedirs('public/trabajo', exist_ok=True)
    os.makedirs('public/trabajo-recorte', exist_ok=True)
    for c in sys.argv[1:] or PRENDAS:
        procesar(c)
