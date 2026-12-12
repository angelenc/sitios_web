import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

P = sys.argv[1]
OUT = sys.argv[2]
NAMES = ['trimen','versa','clintec','subem','activ','just','mariner','uros','olimpia','comand',
         'dualp','rectum','jobs','storm','ardey','payis','stuk']

# Logos y bordados que nunca se tiñen (cuadros en coordenadas del recorte 800x1000)
CAJAS_LOGO = {
    'clintec': [(480, 275, 600, 330)],
    'rectum': [(480, 268, 592, 346)],
    'ardey': [(190, 355, 300, 395), (490, 350, 580, 400)],
    'payis': [(485, 325, 597, 392)],
    'stuk': [(440, 325, 560, 435)],
    'activ': [(490, 290, 555, 335)],
    'trimen': [(380, 140, 412, 152), (388, 186, 404, 202)],
    'versa': [(388, 138, 420, 160)],
}

# Logos de letras oscuras sobre el mismo color base: se conservan las letras y el fondo se recolorea
LOGO_TEXTO = {
    'jobs': [(485, 355, 610, 400)],
}

# Logos sobre fondo del mismo color base: solo se conservan los pixeles claros (letras y emblema); el fondo oscuro se recolorea
LOGO_FONDO = {
    'mariner': [(480, 300, 600, 410)],
}

# Sombras grises dentro de una tela gris o clara: se rellenan con el color base
RELLENO_GRIS = {
    'storm': [(200, 380, 300, 580)],
    # Dualp: todo el panel blanco de arriba (sombras del cuello junto al maniquí), salvo la tira de botones
    'dualp': [(0, 100, 385, 480), (435, 100, 800, 480)],
}

# Manchas claras (blanco o gris claro) dentro del color base: se rellenan
RELLENO_BLANCO = {
    'payis': [(400, 740, 600, 880)],
}

# Mangas de otro color que toman el color elegido: caja y tipo de tela ('verde' o 'naranja'); los puños se conservan.
# Payis ya no está aquí: el cliente quiere que solo cambien pecho y estómago (mangas, cuello y botones conservan su color)
MANGAS_COLOR: dict = {}

TRAS_LOGO: dict = {}

# Tapetas de otro tono que el cliente quiere del color elegido (la tela junto a los botones). Van a la zona 'interior',
# que se pinta con el color elegido y con su propia luz (una tapeta blanca sobre cuerpo negro no sale quemada).
# Cajas (x0, y0, x1, y1) en coordenadas del recorte 800x1000. Payis conserva la suya (pedido del cliente).
TAPETAS = {
    'trimen': (372, 175, 414, 392),
    'comand': (376, 170, 424, 352),
    'clintec': (370, 150, 412, 325),
    'stuk': (376, 220, 400, 425),
    'storm': (383, 192, 427, 338),
}
# Fuera a propósito: Just (cuello y tapeta mostaza, excepción del cliente; además su café es casi del mismo tono y no
# se separa por color) y Mariner (su tapeta sigue las franjas: negra donde el cuerpo es negro, que ya cambia)

# Brillos crema del cuello blanco (quedan fuera por su leve tono cálido): se rellenan
RELLENO_CREMA = {
    'dualp': [(0, 0, 800, 480)],
}

# Tolerancia de luminancia para telas neutras con sombras grises amplias
NEUTRO_TOL = {'dualp': 0.36, 'jobs': 0.42, 'storm': 0.42, 'payis': 0.4, 'stuk': 0.4}

# Zonas con piezas de otro color (mangas rojas, cuello y puños negros): dentro de la caja solo se conserva
# ese color; la tela base que cae dentro de la caja sí se pinta
PIEZAS_COLOR = {
    'subem': [((50, 440, 230, 530), 'negro'), ((570, 420, 760, 520), 'negro')],
    # Clintec: el cuello cian completo, también su banda interior en sombra (matiz cercano al azul del cuerpo)
    'clintec': [((280, 55, 505, 178), 'cian')],
}

# Piezas de otro color con forma definida (cuello negro de Subem, con su interior y etiqueta): se conservan enteras
POLIGONOS_CONSERVAR = {
    'subem': [[(300, 86), (490, 86), (512, 115), (512, 185), (440, 184), (405, 150), (380, 150),
               (335, 190), (278, 185), (285, 115)]],
    # Just: cuello y tapeta conservan su color; solo cambia el panel de abajo de la diagonal
    'just': [[(220, 70), (580, 70), (580, 192), (446, 192), (446, 272), (358, 272), (358, 192), (220, 192)]],
    # Olimpia: el interior del cuello (fondo oscuro y vivo amarillo) conserva su color
    'olimpia': [[(322, 82), (458, 82), (458, 104), (400, 108), (330, 104)]],
}

# Partes del color base que forman su propia zona (su color por variante se define en productos.data.ts):
# el cuello y la tapeta de Just y el interior del cuello de Olimpia, que el cliente quiere sin cambiar
ZONA_POLIGONO = {
    'just': ('cuello', POLIGONOS_CONSERVAR['just'][0]),
    'olimpia': ('interior', POLIGONOS_CONSERVAR['olimpia'][0]),
}

# Comand: centro de cada botón de la tapeta (recorte 800x1000) y su radio en px
BOTONES_COMAND = [(400, 198), (400, 245), (400, 305)]
BOTON_RADIO = 9

# Subem: contorno exacto del cuello negro (alas, banda e interior), trazado sobre la foto del recorte 800x1000
CUELLO_SUBEM = [(320, 90), (470, 90), (482, 94), (497, 120), (510, 140), (510, 160), (502, 185), (486, 181),
                (467, 168), (450, 155), (435, 147), (422, 147), (410, 160), (396, 184), (385, 180), (380, 162),
                (372, 152), (360, 151), (342, 160), (325, 172), (310, 179), (290, 183), (283, 176), (281, 155),
                (281, 141), (297, 120), (311, 99)]

# Polígonos cuyo contorno deja pintar la tela gris del cuerpo que asoma (cuello negro de Subem)
CONTORNO_GRIS = {'subem'}

# Zonas que se pintan aunque estén dentro de una pieza conservada (interior del cuello de Subem, tela gris)
POLIGONOS_PINTAR: dict = {}

# Umbral mínimo de saturación del maniquí (beige); más alto si el cuello claro se confunde con él
MANIQUI_SMIN = {'dualp': 45}
# Margen (px) del maniquí; menor si la orilla del cuello queda debajo
MANIQUI_MARGEN = {'dualp': 1}
# Columna (x mín, x máx) del cuello del maniquí: lo que quede fuera es tela del cuello de la camisa
MANIQUI_COLUMNA = {'dualp': (348, 488)}
# Parte del maniquí que siempre es maniquí (la cabeza del cuello por encima de la camisa)
MANIQUI_FORZADO = {'dualp': (340, 0, 495, 105)}

# Color base fijo (cromaticidad r,g y tolerancia): para camisas de dos paneles, el otro panel se conserva
CROMA_FIJA = {
    'just': (0.463, 0.37, 0.04),
}

# Zonas donde las manchas de otro tono rojo/oscuro se rellenan con el color base (cuello, bajo del cuerpo)
RELLENO_FORZADO = {
    'trimen': [(302, 85, 485, 230), (200, 430, 570, 560), (200, 560, 650, 920)],  # sin la sombra rosada de la manga derecha
    'ardey': [(60, 80, 760, 980)],
    # Subem: las mangas rojas toman el color elegido (el cliente las quiere combinadas)
    'subem': [(40, 190, 240, 530), (560, 190, 770, 530)],
}

# Contorno del cuello del maniquí cuando la detección por color lo confunde con un cuello crema
MANIQUI_POLIGONO = {'dualp': [(345, 0), (490, 0), (490, 150), (470, 175), (430, 195), (390, 197), (360, 180), (345, 160)]}


def maniqui(n, S, h, w):
    if n in MANIQUI_POLIGONO:
        lienzo = Image.new('L', (w, h), 0)
        ImageDraw.Draw(lienzo).polygon(MANIQUI_POLIGONO[n], fill=255)
        im = np.array(Image.open(f'{P}/polos-recorte/{n}.png').convert('RGB')).astype(np.float32) / 255
        lum_m = 0.2126 * im[..., 0] + 0.7152 * im[..., 1] + 0.0722 * im[..., 2]
        blanco = (lum_m > 0.6) & ((im.max(axis=2) - im.min(axis=2)) < 0.12)  # cuello blanco junto al maniquí
        return (np.array(lienzo) > 0) & S & ~blanco
    smin = MANIQUI_SMIN.get(n, 28)
    im = Image.open(f'{P}/polos-recorte/{n}.png').convert('RGB')
    hsv = np.array(im.convert('HSV')).astype(np.int32)
    H, Sa, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    cand = (H >= 20) & (H <= 36) & (Sa >= smin) & (Sa <= 110) & (V >= 150) & S
    lab, _ = ndi.label(cand)
    M = np.zeros((h, w), bool)
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        area = (lab[sl] == i).sum()
        if area > 2500 and sl[0].start < 0.18 * h:
            M |= lab == i
    M[int(0.2 * h):, :] = False
    if M.any():
        M = ndi.binary_dilation(M, iterations=MANIQUI_MARGEN.get(n, 3))
    M[int(0.2 * h):, :] = False
    if n in MANIQUI_FORZADO:
        x0, y0, x1, y1 = MANIQUI_FORZADO[n]
        M[y0:y1, x0:x1] |= S[y0:y1, x0:x1]
    if n in MANIQUI_COLUMNA:
        x0, x1 = MANIQUI_COLUMNA[n]
        M[:, :x0] = False
        M[:, x1:] = False
    return M

def procesar(n):
    rec = np.array(Image.open(f'{P}/polos-recorte/{n}.png').convert('RGBA')).astype(np.float32)
    h, w = rec.shape[:2]
    rgb = rec[..., :3] / 255.0
    a = rec[..., 3]
    S = ndi.binary_fill_holes(a >= 20)
    M = maniqui(n, S, h, w)
    util = S & ~M
    mx = rgb.max(axis=2); mn = rgb.min(axis=2)
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    suma = rgb.sum(axis=2) + 1e-3
    crom = rgb / suma[..., None]
    neutro = (mx - mn) / (mx + 1e-3) < 0.2   # saturación relativa: los azules oscuros no son neutros

    # Color base: el tono con más densidad de píxeles (modo), robusto al ruido de las sombras oscuras
    valido = util & (suma > 0.15)
    cr_v = crom[..., 0][valido]; cg_v = crom[..., 1][valido]
    rng = np.random.default_rng(0)
    idx = rng.choice(cr_v.size, size=min(3000, cr_v.size), replace=False)
    pts = np.stack([cr_v[idx], cg_v[idx]], axis=1)
    ref = np.stack([cr_v[::max(1, cr_v.size // 6000)], cg_v[::max(1, cr_v.size // 6000)]], axis=1)
    densidad = (np.sqrt(((pts[:, None, :] - ref[None, :, :]) ** 2).sum(axis=2)) < 0.05).sum(axis=1)
    centro = pts[np.argmax(densidad)]
    base_neutro = np.hypot(centro[0] - 1 / 3, centro[1] - 1 / 3) < 0.04
    if n in CROMA_FIJA:
        centro = np.array(CROMA_FIJA[n][:2]); base_neutro = False
    if base_neutro:
        lv = lum[valido & (np.hypot(crom[..., 0] - 1 / 3, crom[..., 1] - 1 / 3) < 0.04)]
        hist, bordes = np.histogram(lv, bins=40, range=(0, 1))
        base_lum = float((bordes[np.argmax(hist)] + bordes[np.argmax(hist) + 1]) / 2)
    else:
        base_lum = float(np.median(lum[valido & (np.hypot(crom[..., 0] - centro[0], crom[..., 1] - centro[1]) < 0.05)]))
    base_rgb = np.array([centro[0], centro[1], 1 - centro[0] - centro[1]])
    base_mask = None

    # Píxeles del mismo color base: sombras y manchas del mismo tono sí; paneles y rayas de otro tono no
    if base_neutro:
        # Tela clara: las sombras son más amplias; un panel gris claro se separa por su luminancia
        tol = NEUTRO_TOL.get(n, 0.2 if base_lum > 0.5 else 0.25)
        coincide = neutro & (np.abs(lum - base_lum) < tol)
    else:
        if n in CROMA_FIJA:
            centro = np.array(CROMA_FIJA[n][:2]); tol = CROMA_FIJA[n][2]; base_neutro = False
        else:
            tol = 0.08
        dist = np.sqrt(((crom[..., :2] - centro) ** 2).sum(axis=2))
        coincide = (~neutro) & (dist < tol) & (suma > 0.15)
        if n in CROMA_FIJA:
            # El amarillo claro tiene casi la misma cromaticidad que el taupe: se separa por luminancia
            coincide = (~neutro) & (suma > 0.15) & ((dist < 0.04) | ((dist < 0.10) & (lum > 0.55)))
    # Las sombras muy oscuras de una tela oscura siguen siendo tela
    if base_lum < 0.3:
        coincide = coincide | (lum < 0.15)
    F = util & coincide
    # Borde de la silueta: se pinta también (evita el halo del color original)
    borde = S & ~ndi.binary_erosion(S, iterations=2) & ~M
    F |= borde
    F = ndi.binary_opening(F, iterations=1)
    lab, k = ndi.label(F)
    if k > 1:
        ar = ndi.sum(F, lab, index=np.arange(1, k + 1))
        F = np.isin(lab, np.where(ar >= 300)[0] + 1)  # zonas separadas (p. ej. interior del cuello) también cuentan
    if n == 'rectum':
        # Sombras casi negras del hombro y la manga: pertenecen al mismo color base
        F |= util & (lum < 0.2)
        F[:, :] &= ~(M)
    if n == 'uros':
        # Franja azul vivo del costado: es otro color y se conserva
        F |= util & (lum < 0.2)
        F &= ~((rgb[..., 2] > 0.15) & (rgb[..., 2] > rgb[..., 0] * 2.2))
    if n == 'just':
        # Panel taupe (diagonal superior derecha y manga derecha) es otro color: se conserva; el resto es el color base
        yy, xx = np.mgrid[0:h, 0:w]
        dt = np.sqrt(((crom[..., :2] - np.array([0.395, 0.326])) ** 2).sum(axis=2))
        taupe = ((yy >= 175) & (yy < 218 + 1.316 * (xx - 200))) | ((dt < 0.045) & (lum > 0.2) & (lum < 0.85))
        amarillo = (np.sqrt(((crom[..., :2] - np.array([0.463, 0.37])) ** 2).sum(axis=2)) < 0.04) & (lum > 0.55) & (yy < 300)
        F = util & ~(taupe & ~amarillo)
    conservar = np.zeros((h, w), bool)
    for (x0, y0, x1, y1), tipo in PIEZAS_COLOR.get(n, []):
        # rojo: también el halo rosado del borde; negro: el cuello/puño, más oscuro que la tela gris
        if tipo == 'rojo':
            pieza = (rgb[..., 0] > rgb[..., 1] * 1.1) & (rgb[..., 0] - rgb[..., 1] > 0.08)
        elif tipo == 'cian':
            hsv_c = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
            pieza = (hsv_c[..., 0] * 360 / 255 > 178) & (hsv_c[..., 0] * 360 / 255 < 210) & (hsv_c[..., 1] / 255 > 0.35)
        else:
            pieza = (lum < 0.1) & (rgb[..., 0] - rgb[..., 1] < 0.06)  # negro, no la sombra roja de la manga
        trozo = pieza[y0:y1, x0:x1]
        # Solo piezas grandes (el cuello, el puño, la manga); las sombras oscuras sueltas de la tela se pintan
        lab_p, k_p = ndi.label(trozo)
        if k_p:
            tam = ndi.sum(trozo, lab_p, index=np.arange(1, k_p + 1))
            trozo = np.isin(lab_p, np.where(tam >= 400)[0] + 1)
        conservar[y0:y1, x0:x1] |= ndi.binary_fill_holes(trozo)
    for poligono in POLIGONOS_CONSERVAR.get(n, []):
        lienzo = Image.new('L', (w, h), 0)
        ImageDraw.Draw(lienzo).polygon(poligono, fill=255)
        pieza = np.array(lienzo) > 0
        # En el contorno del polígono (12 px) la tela gris del cuerpo que asoma junto al cuello no se conserva
        contorno = pieza & ~ndi.binary_erosion(pieza, iterations=12)
        contorno[:110] = False  # el borde superior es el filo del cuello contra el fondo
        gris = (np.abs(lum - float(np.median(lum[F]))) < 0.05) & ((mx - mn) < 0.1)
        if n in CONTORNO_GRIS:
            # Solo la pieza oscura (cuello negro), como una forma limpia: sin picos ni dientes en el borde
            oscura = pieza & (lum < 0.12)
            lab_c, k_c = ndi.label(oscura)
            if k_c:
                tam_c = ndi.sum(oscura, lab_c, np.arange(1, k_c + 1))
                oscura = lab_c == (np.argmax(tam_c) + 1)
            oscura = ndi.binary_fill_holes(ndi.binary_closing(oscura, iterations=4))
            oscura = ndi.binary_opening(oscura, iterations=3)
            # La tela gris del cuerpo que el cierre metió en el cuello (tapeta bajo el ala, filo derecho) se pinta
            gris_c = oscura & (lum > 0.11) & ((mx - mn) < 0.1)
            gris_c[:145] = False  # el interior del cuello y la etiqueta quedan como están
            lab_g, k_g = ndi.label(gris_c)
            if k_g:
                tam_g = ndi.sum(gris_c, lab_g, np.arange(1, k_g + 1))
                oscura &= ~np.isin(lab_g, np.where(tam_g >= 8)[0] + 1)
            conservar |= oscura & pieza
        else:
            conservar |= pieza
    for poligono in POLIGONOS_PINTAR.get(n, []):
        lienzo = Image.new('L', (w, h), 0)
        ImageDraw.Draw(lienzo).polygon(poligono, fill=255)
        interior = (np.array(lienzo) > 0) & util & (lum > 0.07) & (lum < 0.35) & ((mx - mn) < 0.1)
        conservar &= ~interior
        F |= interior
    F &= ~conservar
    for x0, y0, x1, y1 in RELLENO_GRIS.get(n, []):
        cond = util & (lum > 0.3) & ((mx - mn) < 0.12)
        F[y0:y1, x0:x1] |= cond[y0:y1, x0:x1]
    if n in MANGAS_COLOR:
        hsv_m = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
        mat_m, sat_m = hsv_m[..., 0] * 360 / 255, hsv_m[..., 1] / 255
        for (x0, y0, x1, y1), tela in MANGAS_COLOR[n]:
            if tela == 'verde':
                cond = (mat_m > 85) & (mat_m < 165) & (sat_m > 0.25)
            else:
                cond = (mat_m < 45) & (sat_m > 0.45)
            cond &= util
            # sombras oscuras de la misma manga
            F[y0:y1, x0:x1] |= ndi.binary_closing(cond, iterations=2)[y0:y1, x0:x1] & util[y0:y1, x0:x1]
    for x0, y0, x1, y1 in RELLENO_CREMA.get(n, []):
        cond = util & (lum > 0.45) & ((mx - mn) < 0.25)
        F[y0:y1, x0:x1] |= cond[y0:y1, x0:x1]
    for x0, y0, x1, y1 in RELLENO_BLANCO.get(n, []):
        cond = util & (lum > 0.7) & ((mx - mn) < 0.12)
        F[y0:y1, x0:x1] |= cond[y0:y1, x0:x1]
    for x0, y0, x1, y1 in RELLENO_FORZADO.get(n, []):
        cond = util & (rgb[..., 0] > rgb[..., 1] * 1.25) & (lum < 0.6)
        F[y0:y1, x0:x1] |= cond[y0:y1, x0:x1]
    base_c = np.array([np.median(crom[..., 0][F]), np.median(crom[..., 1][F])])
    base_l = float(np.median(lum[F]))
    tol_l = 0.04 if np.hypot(base_c[0] - 1 / 3, base_c[1] - 1 / 3) < 0.02 else 0.1
    # Tela del tono base que quedó sin pintar (interior del cuello, costuras): grupos de >= 8 px se pintan
    parecido = util & ~F & ~conservar & (np.hypot(crom[..., 0] - base_c[0], crom[..., 1] - base_c[1]) < 0.03) & (
        np.abs(lum - base_l) < tol_l)
    if base_l < 0.2:
        hsv_p = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
        s_base = float(np.median(hsv_p[..., 1][F])) / 255
        parecido |= util & ~F & ~conservar & (lum < base_l + 0.08) & (hsv_p[..., 1] / 255 < max(0.25, 1.6 * s_base))
    islas, k = ndi.label(parecido)
    if k:
        idx = np.arange(1, k + 1)
        tam = ndi.sum(parecido, islas, idx)
        en_logo = np.zeros((h, w), bool)
        for x0, y0, x1, y1 in CAJAS_LOGO.get(n, []) + LOGO_TEXTO.get(n, []) + LOGO_FONDO.get(n, []):
            en_logo[y0:y1, x0:x1] = True
        F |= np.isin(islas, idx[tam >= 8]) & ~en_logo
    # Misma tela con otra luz (p. ej. el costado iluminado de Clintec): mismo matiz y saturación parecida.
    # Una franja de otro color del mismo matiz pero mucho más saturada (la azul viva de Uros) no entra.
    hsv = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
    matiz, sat = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255
    if np.hypot(base_c[0] - 1 / 3, base_c[1] - 1 / 3) >= 0.02:
        m_b = float(np.median(matiz[F])); s_b = float(np.median(sat[F]))
        dif = np.abs((matiz - m_b + 180) % 360 - 180)
        luz_tela = util & ~F & ~conservar & (dif < 8) & (sat > 0.5 * s_b) & (sat < 1.6 * s_b) & (lum < 2.5 * base_l + 0.1)
        islas, k = ndi.label(luz_tela)
        if k:
            idx = np.arange(1, k + 1)
            tam = ndi.sum(luz_tela, islas, idx)
            en_logo = np.zeros((h, w), bool)
            for x0, y0, x1, y1 in CAJAS_LOGO.get(n, []) + LOGO_TEXTO.get(n, []) + LOGO_FONDO.get(n, []):
                en_logo[y0:y1, x0:x1] = True
            F |= np.isin(islas, idx[tam >= 8]) & ~en_logo
    # Islas sin pintar rodeadas de tela pintada (sombras grises o restos oscuros que se ven como manchas):
    # se pintan si son de la familia del color base. Los logos, botones, vivos alargados y piezas conservadas
    # a propósito no entran.
    def pintar_islas(F):
        neutra = np.hypot(base_c[0] - 1 / 3, base_c[1] - 1 / 3) < 0.02
        hsv_i = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
        mat_i, sat_i = hsv_i[..., 0] * 360 / 255, hsv_i[..., 1] / 255
        m_b = float(np.median(mat_i[F])); s_b = float(np.median(sat_i[F]))
        protegido = conservar.copy()
        for x0, y0, x1, y1 in CAJAS_LOGO.get(n, []) + LOGO_TEXTO.get(n, []) + LOGO_FONDO.get(n, []):
            protegido[y0:y1, x0:x1] = True
        resto_i = util & ~F & ~protegido
        lab_i, k_i = ndi.label(resto_i)
        cx_i = (np.where(S)[1].min() + np.where(S)[1].max()) / 2
        for i, sl in enumerate(ndi.find_objects(lab_i), start=1):
            m = lab_i[sl] == i
            area = int(m.sum())
            if area > 6000:
                continue
            hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
            if max(hh, ww) > 5 * max(1, min(hh, ww)):
                continue  # vivo o costura alargada
            ccx = (sl[1].start + sl[1].stop) / 2
            if 15 <= area <= 400 and max(hh, ww) <= 2.2 * min(hh, ww) and abs(ccx - cx_i) < 40:
                continue  # botón
            sl_g = (slice(max(0, sl[0].start - 1), sl[0].stop + 1), slice(max(0, sl[1].start - 1), sl[1].stop + 1))
            mm = lab_i[sl_g] == i
            borde = ndi.binary_dilation(mm) & ~mm
            if F[sl_g][borde].mean() < 0.5:
                continue  # no está rodeada de tela pintada
            l_m = float(lum[sl][m].mean()); s_m = float(sat_i[sl][m].mean())
            if neutra:
                familia = s_m < 0.45 and (base_l - 0.45) < l_m < (base_l + 0.3)  # sombra gris, también gris cálido
            else:
                dif = abs((float(np.median(mat_i[sl][m])) - m_b + 180) % 360 - 180)
                familia = (dif < 12 and 0.5 * s_b < s_m < 1.6 * s_b) or (base_l < 0.25 and l_m < 0.3 and s_m < 1.6 * s_b)
            if familia:
                F[sl] |= m
        return F
    F = pintar_islas(F)

    # Puntos sueltos sin pintar dentro del color base (< 40 px, más chicos que cualquier botón) se rellenan
    hoyos, k = ndi.label(ndi.binary_fill_holes(F) & ~F)
    if k:
        tam = ndi.sum(np.ones_like(hoyos), hoyos, index=np.arange(1, k + 1))
        F |= np.isin(hoyos, np.where(tam < 40)[0] + 1)
    banda = S & ~ndi.binary_erosion(S, iterations=6) & ~M
    F |= banda & ndi.binary_dilation(F, iterations=6)
    # +1 px: cubre la línea antialias entre el color base y las franjas/bordes, donde quedaba el tono anterior
    F = ndi.binary_dilation(F, iterations=1) & util & ~conservar
    for x0, y0, x1, y1 in LOGO_TEXTO.get(n, []):
        F[y0:y1, x0:x1] = (util & (lum >= 0.4))[y0:y1, x0:x1]
    for x0, y0, x1, y1 in LOGO_FONDO.get(n, []):
        F[y0:y1, x0:x1] = (util & (lum < 0.35))[y0:y1, x0:x1]
    # Bordes limpios en piezas conservadas grandes (puños, cuellos, franjas): se cierran las mordidas de la
    # pintura para que el borde no quede dentado
    piezas = util & ~F
    for x0, y0, x1, y1 in CAJAS_LOGO.get(n, []) + LOGO_TEXTO.get(n, []) + LOGO_FONDO.get(n, []):
        piezas[y0:y1, x0:x1] = False
    lab_s, k_s = ndi.label(piezas)
    if k_s:
        tam_s = ndi.sum(piezas, lab_s, np.arange(1, k_s + 1))
        grandes = np.isin(lab_s, np.where(tam_s > 1500)[0] + 1)
        F &= ~(ndi.binary_closing(grandes, iterations=2) & util)
    F = pintar_islas(F)  # otra vez: tras rellenos y suavizado, más islas ya quedan rodeadas de tela pintada
    # Logos: solo se conservan las letras y el emblema; el fondo con el tono de la camisa se pinta, así el logo
    # queda limpio sobre el color nuevo (como Kortex) y no aparece un rectángulo del color anterior
    if base_l < 0.25:
        fondo = lum < base_l + 0.12
    elif np.hypot(base_c[0] - 1 / 3, base_c[1] - 1 / 3) < 0.02:
        fondo = ((mx - mn) < 0.12) & (lum > base_l - 0.15)
    else:
        fondo = (np.hypot(crom[..., 0] - base_c[0], crom[..., 1] - base_c[1]) < 0.06) & (np.abs(lum - base_l) < 0.15)
    for x0, y0, x1, y1 in CAJAS_LOGO.get(n, []):
        F[y0:y1, x0:x1] = (util & fondo)[y0:y1, x0:x1]
        letras = util[y0:y1, x0:x1] & ~F[y0:y1, x0:x1]
        lab_l, k_l = ndi.label(letras)
        if k_l:
            tam = ndi.sum(letras, lab_l, np.arange(1, k_l + 1))
            F[y0:y1, x0:x1] |= np.isin(lab_l, np.where(tam < 6)[0] + 1)
    # Tela de manga que cae dentro de la caja de un logo (Payis: el naranja junto a «inn.»)
    for (x0, y0, x1, y1), tela in TRAS_LOGO.get(n, []):
        hsv_t = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
        cond = util & (hsv_t[..., 0] * 360 / 255 < 45) & (hsv_t[..., 1] / 255 > 0.45)
        F[y0:y1, x0:x1] |= cond[y0:y1, x0:x1]
    return F, M, S, a, rgb


# Valores del mapa de zonas (PNG en escala de grises, valor = zona * PASO; sin antialias: cada píxel es una sola
# zona). El orden coincide con ZONAS en src/app/models/producto.model.ts; el maniquí va al final.
PASO = 32
CUELLO, CUERPO, MANGAS, DETALLES, LOGOS, INTERIOR, MANIQUI = 1, 2, 3, 4, 5, 6, 7
NUMERO_ZONA = {'cuello': CUELLO, 'cuerpo': CUERPO, 'mangas': MANGAS, 'detalles': DETALLES, 'logos': LOGOS,
               'interior': INTERIOR}


def corregir(n, z, M, F, prenda, rgb):
    """Correcciones tras la revisión a ojo de las 102 variantes: zonas que la detección por color dejaba mal."""
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    sat = (mx - mn) / (mx + 1e-3)
    tela = (z == CUELLO) | (z == CUERPO) | (z == MANGAS)
    base_l = float(np.median(lum[F])) if F.any() else 1.0

    # Telas oscuras: el filo claro junto a franjas, logos y botones (antialias de la pieza) se mueve a 'detalles',
    # así el filo se vuelve a mezclar con el color nuevo en vez de pintarse como una línea brillante (Comand)
    if base_l < 0.25:
        junto = ndi.binary_dilation((z == DETALLES) | (z == LOGOS), iterations=3)
        z[tela & junto & (lum > base_l + 0.15)] = DETALLES
    # Cualquier tela: el anillo de 2 px pegado a una pieza conservada (puño, cuello, franja) mezcla los dos tonos en
    # la foto; pintado con su sombra quedaba como una línea punteada oscura o clara. Si se aparta del tono base pasa
    # a la pieza, y al pintar se vuelve a mezclar con el color nuevo (antialias limpio)
    suma = rgb.sum(axis=2) + 1e-3
    cr, cg = rgb[..., 0] / suma, rgb[..., 1] / suma
    base_r, base_g = (float(np.median(cr[F])), float(np.median(cg[F]))) if F.any() else (1 / 3, 1 / 3)
    anillo = tela & ndi.binary_dilation((z == DETALLES) | (z == LOGOS), iterations=2)
    aparte = (np.abs(lum - base_l) > (0.05 if base_l < 0.25 else 0.12)) | (np.hypot(cr - base_r, cg - base_g) > 0.08)
    z[anillo & aparte] = DETALLES

    # Al revés: píxeles de pieza o logo que son tela del tono base (aro rojo alrededor del botón de Trimen, puntos
    # del fondo dentro de un logo) quedaban con el color de la foto. Si tocan tela, pasan a la zona de tela vecina
    como_base = (np.hypot(cr - base_r, cg - base_g) < 0.06) & (np.abs(lum - base_l) < (0.05 if base_l < 0.2 else 0.15))
    if base_l >= 0.45 and np.hypot(base_r - 1 / 3, base_g - 1 / 3) < 0.03:
        # Telas claras (blanco, gris): sus sombras son del mismo matiz neutro, solo más oscuras
        como_base |= (np.hypot(cr - base_r, cg - base_g) < 0.045) & (lum > 0.3)
    tela_ahora = (z == CUELLO) | (z == CUERPO) | (z == MANGAS)
    pieza = (z == DETALLES) | (z == LOGOS)
    # Se propaga desde la tela: todo el fondo del tono base conectado a ella (también el atrapado dentro de un logo)
    suelta = ndi.binary_propagation(pieza & como_base & ndi.binary_dilation(tela_ahora, iterations=2),
                                    mask=pieza & como_base)
    if n in CROMA_FIJA:
        suelta[:] = False  # Just: su panel café está a menos de 0.06 del amarillo; su base ya se separa por CROMA_FIJA
    if suelta.any():
        _, (iy, ix) = ndi.distance_transform_edt(~tela_ahora, return_indices=True)
        z[suelta] = z[iy[suelta], ix[suelta]]

    # Telas oscuras: lo blanco o gris claro dentro de la tela (pestaña de la manga y cuña de la axila de Comand,
    # orillas de piedra, piezas blancas) no es tela del color base: se conserva
    if base_l < 0.25:
        tela_ahora = (z == CUELLO) | (z == CUERPO) | (z == MANGAS)
        z[tela_ahora & (lum > base_l + 0.35)] = DETALLES

    yy, xx = np.mgrid[0:z.shape[0], 0:z.shape[1]]
    tela_ahora = (z == CUELLO) | (z == CUERPO) | (z == MANGAS)
    # Jobs: el ribete rojo del bajo de las mangas es pieza de otro color (se conserva rojo)
    if n == 'jobs':
        z[tela_ahora & (cr > 0.45) & (sat > 0.35)] = DETALLES
    # Clintec: la punta del puño turquesa quedaba como manga y se pintaba
    if n == 'clintec':
        turquesa = (rgb[..., 1] - rgb[..., 0]) > 0.3
        z[tela_ahora & ndi.binary_closing(turquesa, iterations=2)] = DETALLES
        # El puño se traza por su tono cian (también la punta en sombra, que el umbral anterior dejaba como manga y
        # se pintaba: el puño quedaba cortado) y con borde liso, sin dientes contra la manga
        hsv_p = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
        matiz_p, sat_p, val_p = hsv_p[..., 0] * 360 / 255, hsv_p[..., 1] / 255, hsv_p[..., 2] / 255
        cian_p = (matiz_p > 178) & (matiz_p < 212) & (sat_p > 0.3) & (val_p > 0.25) & prenda
        for x0, y0, x1, y1 in [(40, 420, 260, 560), (560, 390, 780, 540)]:
            caja = np.zeros(z.shape, bool)
            caja[y0:y1, x0:x1] = True
            puno = ndi.binary_fill_holes(ndi.binary_closing(cian_p & caja, iterations=3))
            lab_u, k_u = ndi.label(puno)
            if k_u:
                tam_u = ndi.sum(puno, lab_u, np.arange(1, k_u + 1))
                puno = lab_u == (np.argmax(tam_u) + 1)
            puno = (ndi.gaussian_filter(puno.astype(np.float32), 1.5) > 0.5) & prenda
            z[puno & (tela_ahora | (z == DETALLES) | (z == MANGAS))] = DETALLES
    # Activ: el fondo azul marino entre las letras del logo es tela del cuerpo (se veían bandas azul marino)
    if n == 'activ':
        caja = (xx >= 488) & (xx < 558) & (yy >= 288) & (yy < 338)
        fondo_logo = caja & (z == DETALLES) | caja & (z == LOGOS)
        z[fondo_logo & (lum < 0.22) & (np.hypot(cr - base_r, cg - base_g) < 0.08)] = CUERPO
    # Tapetas de otro tono: toda su tela pasa a 'interior' (toma el color elegido); los botones se conservan
    if n in TAPETAS:
        x0, y0, x1, y1 = TAPETAS[n]
        caja = (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1) & prenda & ~M
        cand = caja & ((z == DETALLES) | (z == CUELLO) | (z == CUERPO))
        # La tapeta se traza por su color (el de la columna central de la caja), no como rectángulo: así sigue su
        # forma y no se lleva la tela vecina (el panel café de Just, la sombra bajo el cuello)
        cxb = (x0 + x1) // 2
        columna = cand & (np.abs(xx - cxb) <= 3)
        if columna.any():
            mr, mg, ml = np.median(cr[columna]), np.median(cg[columna]), np.median(lum[columna])
            igual = (np.hypot(cr - mr, cg - mg) < 0.05) & (np.abs(lum - ml) < 0.25)
            tapeta = ndi.binary_opening(cand & igual, iterations=1)
            lab_t, _ = ndi.label(tapeta)
            ids = np.unique(lab_t[columna & tapeta])
            tapeta = np.isin(lab_t, ids[ids > 0])
            tapeta = ndi.binary_closing(ndi.binary_fill_holes(tapeta), iterations=2) & cand
            # La costura que la rodea (sombra o antialias) va con la tapeta: si no, quedaba como contorno original
            costura = ndi.binary_dilation(tapeta, iterations=3) & prenda & ~M & (z != LOGOS) & ~tapeta
            costura &= (z == DETALLES) | (z == CUELLO) | (z == CUERPO)
            z[tapeta | costura] = INTERIOR
    # Trimen: la costura roja punteada entre la parte roja de la tapeta y la blanca es tela de la tapeta; como
    # 'detalle' conservado dejaba una línea del color anterior entre las dos mitades pintadas
    if n == 'trimen':
        caja = (xx >= 374) & (xx < 418) & (yy >= 196) & (yy < 224)
        z[caja & (z == DETALLES) & prenda & ~M] = INTERIOR
    # Comand: los botones son blancos sobre la tapeta blanca; sin zona propia se pintaban con ella y desaparecían.
    # Se conservan (zona 'logos') y solo se rellena la tela de la tapeta
    if n == 'comand':
        for bx, by in BOTONES_COMAND:
            z[((xx - bx) ** 2 + (yy - by) ** 2 <= BOTON_RADIO ** 2) & prenda & ~M] = LOGOS
    # Jobs: la tapeta roja dentro de la V (con sus orillas) toma el color; el ribete rojo de los puños se conserva.
    # Va sola a 'interior' (luz propia): mezclada con el gris del cuerpo saldría oscura
    if n == 'jobs':
        caja = (xx >= 372) & (xx < 450) & (yy >= 185) & (yy < 395) & prenda & ~M & (z != LOGOS)
        rojo_tapeta = caja & (cr > 0.42) & (sat > 0.3)
        rojo_tapeta = ndi.binary_dilation(rojo_tapeta, iterations=2) & caja & ((z == DETALLES) | (z == CUELLO) | (
            z == CUERPO)) & ((cr > 0.38) | (sat > 0.2))
        z[rojo_tapeta] = INTERIOR
    # Mariner: la línea negra central de la tapeta, sobre las franjas blancas, se conserva entera (no a tramos)
    if n == 'mariner':
        linea = (xx >= 398) & (xx <= 422) & (yy >= 150) & (yy <= 360) & ~((yy >= 258) & (yy <= 318)) & (lum < 0.25)
        z[linea & prenda & (z != LOGOS)] = DETALLES
    # Olimpia: solo el forro amarillo y el vivo blanco del interior del cuello se conservan; la tela azul marino
    # del canto y de la V es tela del cuello y toma el color
    if n == 'olimpia':
        amarillo = (rgb[..., 0] > 0.5) & (rgb[..., 1] > 0.35) & (rgb[..., 2] < 0.35)
        vivo = lum > 0.55
        z[(z == INTERIOR) & ~amarillo & ~vivo] = CUELLO
    # Dualp: el cuello blanco que el contorno del maniquí se había llevado (puntos blancos en el escote)
    if n == 'dualp' and M.any():
        blanco = M & (sat < 0.08) & (lum > 0.55) & ndi.binary_dilation(tela_ahora, iterations=2)
        M = M & ~blanco
        z[blanco] = CUELLO

    # Subem: el cuello negro se cortaba con el borde recto del polígono y quedaban puntas dentadas de las solapas
    # sobre el color nuevo. Se traza por su borde oscuro real (más negro que la tela gris) y se suaviza; lo que no
    # es cuello pasa al cuerpo (cuello y cuerpo se pintan igual). La etiqueta roja interior sigue conservada.
    if n == 'subem':
        # El cuello (alas, banda y el interior con su etiqueta) se traza con un contorno hecho sobre la foto: el
        # umbral de brillo dejaba el borde de las alas con mordidas y manchones
        lienzo = Image.new('L', z.shape[::-1], 0)
        ImageDraw.Draw(lienzo).polygon(CUELLO_SUBEM, fill=255)
        poligono = np.array(lienzo) > 0
        # +2 px: el filo oscuro del cuello contra el fondo cae un poco fuera del trazo
        contorno = ndi.binary_dilation(poligono, iterations=2) & prenda
        cerca = ndi.binary_dilation(poligono, iterations=6) & prenda & (z != LOGOS)
        # Botones y letras (claros) quedan como estaban; la etiqueta roja del interior se conserva entera
        editable = cerca & (tela | (z == DETALLES)) & (lum < 0.3)
        z[editable & ~contorno] = CUERPO
        z[editable & contorno] = DETALLES
        # Sombras bajo las alas y en la tapeta: oscuras como el cuello pero son tela del cuerpo (el color nuevo las
        # lleva con su sombra); como 'detalle' quedaban en gris con borde dentado
        sombra = (z == DETALLES) & ~contorno & (xx >= 250) & (xx <= 540) & (yy >= 80) & (yy < 260) & prenda & (lum < 0.3)
        z[sombra] = CUERPO
        # Fuera del cuello solo los puños son pieza de otro color. Lo demás marcado como 'detalle' (sombras de las
        # axilas, el parche gris del bajo del costado) es tela mal clasificada: se pinta con la zona vecina
        puños = ndi.binary_dilation(ndi.binary_opening(z == DETALLES, structure=np.ones((5, 5), bool)), iterations=1)
        suelto = (z == DETALLES) & ~puños & (yy >= 380)
        # Islas de 'detalle' aisladas bajo el cuello (parche gris del bajo): los puños son piezas de más de 1500 px
        lab_d, k_d = ndi.label((z == DETALLES) & (yy >= 380))
        if k_d:
            tam_d = ndi.sum(np.ones_like(lab_d), lab_d, np.arange(1, k_d + 1))
            suelto |= np.isin(lab_d, np.where(tam_d < 1500)[0] + 1)
        tela_s = (z == CUERPO) | (z == MANGAS)
        if suelto.any() and tela_s.any():
            _, (iy, ix) = ndi.distance_transform_edt(~tela_s, return_indices=True)
            z[suelto] = z[iy[suelto], ix[suelto]]

    # Rectum y Ardey: la orilla del maniquí (piedra clara y sin color) junto a su cuello quedaba como tela, y la
    # sombra del cuello pegada a él quedaba como 'detalle' sin pintar (parche oscuro sobre el color nuevo)
    if n in ('rectum', 'ardey') and M.any():
        junto = ndi.binary_dilation(M, iterations=14)
        # Solo piedra clara: los brillos del cuello oscuro (más apagados) siguen siendo tela
        # (en Ardey la camisa roja es muy saturada: toda la piedra, también su sombra, es de poco color)
        orilla = ndi.binary_dilation(M, iterations=10) & (tela | (z == DETALLES)) & (sat < 0.35) & (
            lum > (0.12 if n == 'ardey' else 0.28))
        M = M | orilla
        z[junto & ~M & (z == DETALLES) & (lum <= 0.18)] = CUELLO

    # Trimen: la sombra rosada sobre la manga blanca (junto a la axila) quedaba como cuerpo rojo
    if n == 'trimen':
        # (no en la tapeta: el rosa pálido de su costura se parecía a esa sombra y quedaba como línea conservada)
        tapeta_t = (xx >= 374) & (xx < 418) & (yy >= 196) & (yy < 224)
        z[tela & ~tapeta_t & (sat < 0.45) & (lum > 0.35)] = DETALLES
    return z, M


def zonificar(n, F, M, S, a, rgb):
    """Divide la prenda en zonas. F (tela del color base) se reparte en cuello+tapeta, cuerpo y mangas por la
    geometría de la silueta; lo que no es color base es 'detalles' (franjas, cuello o mangas de otro tono)
    o 'logos' (logotipos, etiquetas y botones), que conservan su color en todas las variantes."""
    h, w = S.shape
    yy, xx = np.mgrid[0:h, 0:w]
    prenda = S & ~M
    ys, xs = np.where(prenda)
    ytop, ybot = ys.min(), ys.max()
    cx = (xs.min() + xs.max()) / 2
    alto = ybot - ytop
    # Torso: el tramo continuo de la silueta que contiene el centro, medido en el 75-85 % de la altura
    izq, der = [], []
    for y in range(int(ytop + 0.75 * alto), int(ytop + 0.85 * alto)):
        fila = prenda[y]
        x = int(cx)
        if not fila[x]:
            continue
        l = x
        while l > 0 and fila[l - 1]:
            l -= 1
        r = x
        while r < w - 1 and fila[r + 1]:
            r += 1
        izq.append(l); der.append(r)
    xl, xr = (np.median(izq), np.median(der)) if izq else (xs.min(), xs.max())
    ancho = xr - xl
    cuello = ((yy < ytop + 0.10 * alto) & (np.abs(xx - cx) < 0.26 * ancho)) | (
        (yy < ytop + 0.30 * alto) & (np.abs(xx - cx) < 0.045 * ancho))
    if ZONA_POLIGONO.get(n, ('',))[0] == 'cuello':
        cuello = np.zeros((h, w), bool)  # el cuello de esta camisa lo define su polígono
    mangas = (xx < xl - 3) | (xx > xr + 3)

    logos = np.zeros((h, w), bool)
    for x0, y0, x1, y1 in CAJAS_LOGO.get(n, []) + LOGO_TEXTO.get(n, []) + LOGO_FONDO.get(n, []):
        logos[y0:y1, x0:x1] = True
    resto = prenda & ~F
    # Botones: piezas chicas y redondeadas que no son color base
    lab, k = ndi.label(resto)
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        m = lab[sl] == i
        area = int(m.sum()); hh = sl[0].stop - sl[0].start; ww = sl[1].stop - sl[1].start
        cx_o = (sl[1].start + sl[1].stop) / 2
        if 40 <= area <= 400 and max(hh, ww) <= 2.2 * min(hh, ww) and abs(cx_o - cx) < 0.07 * ancho:
            logos[sl] |= m

    z = np.zeros((h, w), np.uint8)
    z[prenda & ~F] = DETALLES
    z[prenda & ~F & logos] = LOGOS
    z[F & mangas] = MANGAS
    z[F & ~mangas] = CUERPO
    z[F & cuello & ~mangas] = CUELLO
    # Zona propia por polígono: solo los píxeles con el tono base (el vivo de otro color sigue siendo detalle)
    if n in ZONA_POLIGONO:
        nombre, poligono = ZONA_POLIGONO[n]
        lienzo = Image.new('L', (w, h), 0)
        ImageDraw.Draw(lienzo).polygon(poligono, fill=255)
        dentro = (np.array(lienzo) > 0) & prenda
        suma = rgb.sum(axis=2) + 1e-3
        cr, cg = rgb[..., 0] / suma, rgb[..., 1] / suma
        lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
        b_r, b_g, b_l = np.median(cr[F]), np.median(cg[F]), float(np.median(lum[F]))
        if b_l < 0.25:
            base = lum < b_l + 0.15
        else:
            base = np.hypot(cr - b_r, cg - b_g) < 0.045
        z[dentro & base] = NUMERO_ZONA[nombre]
    z, M = corregir(n, z, M, F, prenda, rgb)
    z[M] = MANIQUI
    # Halo del recorte (alfa bajo, fuera de S): toma la zona del píxel de prenda más cercano, así no queda un
    # borde con el color original
    halo = (a > 0) & ~S
    if halo.any():
        _, (iy, ix) = ndi.distance_transform_edt(z == 0, return_indices=True)
        z[halo] = z[iy[halo], ix[halo]]
    # Huecos dentro del vivo (una sombra puntual sobre el rojo) se teñían como tela: son parte del vivo
    hueco = vivo & ndi.binary_fill_holes(vivo & (z == DETALLES)) & np.isin(z, (CUELLO, CUERPO, INTERIOR, LOGOS))
    z[hueco] = DETALLES
    return z

def llenar_manchas(n, z, rgb):
    """Manchas sin pintar dentro de la tela (sombras, restos de la foto, tela mal clasificada como 'detalle'): una isla
    pequeña de 'detalle' rodeada de tela pintada toma la zona de la tela vecina y se pinta con el color elegido.
    No se tocan las piezas grandes (puños, franjas, cuellos), ni las que tocan un logo o botón (su filo ya se mezcla
    aparte), ni las que tocan el borde de la prenda o el maniquí."""
    tela = (z == CUELLO) | (z == CUERPO) | (z == MANGAS) | (z == INTERIOR)
    lab, k = ndi.label(z == DETALLES)
    cambio = np.zeros(z.shape, bool)
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    # Logos y bordados de la camisa (con margen): nunca se tocan
    en_logo = np.zeros(z.shape, bool)
    for x0, y0, x1, y1 in CAJAS_LOGO.get(n, []) + LOGO_TEXTO.get(n, []) + LOGO_FONDO.get(n, []):
        en_logo[max(0, y0 - 8):y1 + 8, max(0, x0 - 8):x1 + 8] = True
    # Junto a un logo o botón, y en la franja de la tapeta central (botones, ojales, costuras): no se toca
    en_logo |= ndi.binary_dilation(z == LOGOS, iterations=6)
    en_logo[:, int(z.shape[1] / 2) - 45:int(z.shape[1] / 2) + 45] |= (np.arange(z.shape[0])[:, None] < 420)
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        sl_g = (slice(max(0, sl[0].start - 2), sl[0].stop + 2), slice(max(0, sl[1].start - 2), sl[1].stop + 2))
        m = lab[sl_g] == i
        area = int(m.sum())
        if area > 700 or en_logo[sl_g][m].any():
            continue
        hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if 15 <= area <= 450 and max(hh, ww) <= 2.2 * min(hh, ww) and area >= 0.45 * hh * ww and (
                abs((sl[1].start + sl[1].stop) / 2 - z.shape[1] / 2) < 0.1 * z.shape[1]):
            continue  # botón (redondo y sobre la tapeta central)
        borde = ndi.binary_dilation(m, iterations=2) & ~m
        vecinas = z[sl_g][borde]
        if (vecinas == LOGOS).any() or (vecinas == MANIQUI).any() or (vecinas == 0).any():
            continue
        if tela[sl_g][borde].mean() < 0.7:
            continue
        # Una mancha es de brillo parecido al de la tela que la rodea; un bordado o una pieza de color, no
        if abs(float(lum[sl_g][m].mean()) - float(lum[sl_g][borde & tela[sl_g]].mean())) > 0.25:
            continue
        cambio[sl_g] |= m
    if cambio.any():
        _, (iy, ix) = ndi.distance_transform_edt(~tela, return_indices=True)
        z[cambio] = z[iy[cambio], ix[cambio]]
    return z, int(cambio.sum())


# Botones de la tapeta (x, y, radio) en el recorte 800x1000, marcados a mano sobre la foto. Muchos quedaban dentro de
# la tela y se teñían como un disco plano (parecían dibujados). Just y Payis conservan su tapeta con los botones.
BOTONES = {
    'trimen': [(394, 195, 6), (392, 277, 6), (391, 353, 6)],
    'versa': [(396, 183, 6), (395, 250, 6), (394, 335, 6)],
    'clintec': [(392, 180, 7), (390, 226, 7), (389, 275, 7)],
    'subem': [(368, 160, 7), (397, 209, 7), (400, 271, 7)],
    'activ': [(391, 251, 7), (392, 313, 7)],
    'mariner': [(396, 176, 7), (397, 271, 7), (400, 350, 7)],
    'uros': [(402, 212, 7), (401, 273, 7), (405, 344, 7)],
    'olimpia': [(394, 164, 6), (392, 208, 6), (394, 263, 6)],
    'comand': [(400, 198, 7), (399, 244, 7), (399, 305, 7)],
    'dualp': [(418, 228, 7), (417, 283, 7), (414, 357, 7)],
    'rectum': [(380, 205, 5), (409, 265, 6), (424, 199, 4)],
    'jobs': [(417, 275, 6), (417, 350, 5)],  # la sombra en el vivo rojo (404, 226) no es botón
    'storm': [(404, 217, 7), (404, 263, 7), (405, 315, 7)],
    'ardey': [(387, 233, 6), (386, 266, 6), (387, 337, 7)],
    'stuk': [(407, 226, 7), (413, 291, 7), (410, 365, 7)],
}


# Vivos de contraste en la tapeta (ribete rojo de Jobs, azul de Uros): se conservan como en la foto, igual que el
# vivo blanco de Activ. Caja y prueba de color del ribete.
VIVOS = {
    # caja, prueba del color puro del ribete, canal dominante (0 rojo, 2 azul) para crecer hacia su sombra
    'jobs': ((370, 195, 440, 385), lambda r, g, b: (r > 110) & (r > g + 45) & (r > b + 45), 0),
}


# Vivos que el cliente quiere del color elegido (no como detalle): el vivo azul junto a los botones de Uros se veía
# como líneas azules sobre el color nuevo. Caja y umbral de «azul» (b − r); el vivo y su antialias pasan a tela.
TRAZOS_TINTA = {
    'uros': ((410, 196, 430, 378), 25),
}


def afinar_jobs(z, rgb):
    """Jobs: el borde del maniquí era una recta a y≈200 (piedra beige pintada como cuello y cuello gris dentro del
    maniquí) y la punta del vivo rojo arrastraba un halo gris rosado como detalle. La piedra es beige (r − b ≥ 25) y
    la tela gris neutra (r − b < 12); del vivo solo queda como detalle lo rojo puro, el halo se pinta y lo antialia
    la mezcla de fronteras."""
    c = np.asarray(rgb, np.int32)[..., :3]
    rb = c[..., 0] - c[..., 2]
    rg = c[..., 0] - c[..., 1]
    z = z.copy()
    banda = np.zeros(z.shape, bool); banda[185:220, 350:480] = True
    piedra = banda & (rb >= 25) & (rg < 25) & (c.mean(2) > 110)
    tela = banda & (rb < 12)
    z[piedra & np.isin(z, (CUELLO, CUERPO, INTERIOR))] = MANIQUI
    z[tela & (z == MANIQUI)] = CUELLO
    # Por píxel el borde quedaba dentado: voto de mayoría 7×7 entre piedra y cuello dentro de la banda
    cambiable = banda & np.isin(z, (MANIQUI, CUELLO, CUERPO, INTERIOR))
    voto = ndi.uniform_filter((z == MANIQUI).astype(np.float32), size=7) > 0.5
    z[cambiable & voto] = MANIQUI
    z[cambiable & ~voto & (z == MANIQUI)] = CUELLO
    vivo = np.zeros(z.shape, bool); vivo[195:390, 365:455] = True
    # Lo rojo puro del vivo (también su punta derecha, marcada como interior) es vivo; el halo rosado, tela
    z[vivo & (rg >= 60) & (c[..., 0] > 120) & np.isin(z, (CUELLO, CUERPO, INTERIOR))] = DETALLES
    halo = vivo & (z == DETALLES) & (rg < 60)
    if halo.any():
        pintada = np.isin(z, (CUELLO, CUERPO, MANGAS, INTERIOR))
        _, (iy, ix) = ndi.distance_transform_edt(~pintada, return_indices=True)
        z[halo] = z[iy[halo], ix[halo]]
    # Huecos dentro del vivo (una sombra puntual sobre el rojo) se teñían como tela: son parte del vivo
    hueco = vivo & ndi.binary_fill_holes(vivo & (z == DETALLES)) & np.isin(z, (CUELLO, CUERPO, INTERIOR, LOGOS))
    z[hueco] = DETALLES
    return z


def limpiar_islas(z, maximo=20):
    """Pedacitos de DETALLES (≤ maximo px) rodeados solo por tela (cuello, cuerpo, mangas, interior): restos de un
    contorno o sombra que, conservados, quedaban como motas del color viejo sobre el color nuevo. Pasan a la tela
    que los rodea (la mayoritaria)."""
    z = z.copy()
    tela = (CUELLO, CUERPO, MANGAS, INTERIOR)
    lab, k = ndi.label(z == DETALLES, np.ones((3, 3)))
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        m = lab[sl] == i
        if m.sum() > maximo:
            continue
        y0, y1 = max(0, sl[0].start - 1), sl[0].stop + 1
        x0, x1 = max(0, sl[1].start - 1), sl[1].stop + 1
        isla = np.zeros((y1 - y0, x1 - x0), bool)
        isla[sl[0].start - y0:sl[0].stop - y0, sl[1].start - x0:sl[1].stop - x0] = m
        borde = ndi.binary_dilation(isla, np.ones((3, 3))) & ~isla
        vecinas = z[y0:y1, x0:x1][borde]
        if vecinas.size and np.isin(vecinas, tela).all():
            z[y0:y1, x0:x1][isla] = np.bincount(vecinas).argmax()
    return z


def afinar_fronteras(z, rgb, ancho=3):
    """Flecos de tela vieja en la frontera con el maniquí y con las piezas conservadas (puntos blancos junto al cuello
    de piedra de Dualp, grises en Jobs y Rectum, rosados en Ardey, escalones al filo de cuellos y tapetas). En la franja
    de `ancho` px a cada lado de la frontera, cada píxel va con el tono que tiene más cerca en su entorno: la tela vieja
    local (media 9×9 de la tela) o la pieza local (media 9×9 de esa pieza). Con el maniquí, además, voto de mayoría
    7×7 para que el borde siga la curva del cuello y no quede dentado. Donde tela y pieza tienen el mismo tono (cuello
    negro sobre cuerpo negro) no se toca: ahí el color no los separa."""
    c = np.asarray(rgb, np.float32)[..., :3]
    z = z.copy()
    tela_zonas = (CUELLO, CUERPO, MANGAS, INTERIOR)

    def media_local(m, lado=9):
        peso = ndi.uniform_filter(m.astype(np.float32), lado)
        return np.stack([ndi.uniform_filter(c[..., k] * m, lado) for k in range(3)], -1) / np.maximum(peso, 1e-3)[..., None], peso

    # Junto al maniquí, piezas pequeñas de detalle o logo (piedra en sombra bajo la barbilla, la franja rosada que
    # bordea el cuello de Ardey) van con el tono local más cercano: piedra → maniquí, tela → se pinta. Como logo, la
    # piedra en sombra se recomponía y se oscurecía como una mancha gris
    maniqui = z == MANIQUI
    if maniqui.any():
        tela = np.isin(z, tela_zonas)
        # Ventana amplia: junto a la barbilla el núcleo de piedra queda a más de 4 px
        M, pm = media_local(maniqui & ~ndi.binary_dilation(~maniqui, iterations=3), 21)
        F, pf = media_local(tela & ~ndi.binary_dilation(~tela, iterations=3), 21)
        junto = ndi.binary_dilation(maniqui, iterations=3)
        for pieza in (DETALLES, LOGOS):
            lab, k = ndi.label(z == pieza, np.ones((3, 3)))
            for i, sl in enumerate(ndi.find_objects(lab), start=1):
                m = lab[sl] == i
                if m.sum() > 400 or not junto[sl][m].any():
                    continue
                ys, xs = np.nonzero(m)
                ys = ys + sl[0].start; xs = xs + sl[1].start
                ok = (pm[ys, xs] > 0.02) & (pf[ys, xs] > 0.02)
                piedra = np.linalg.norm(c[ys, xs] - M[ys, xs], axis=1) < np.linalg.norm(c[ys, xs] - F[ys, xs], axis=1)
                z[ys[ok & piedra], xs[ok & piedra]] = MANIQUI
                resto = ok & ~piedra
                if resto.any():
                    _, (iy, ix) = ndi.distance_transform_edt(~np.isin(z, tela_zonas), return_indices=True)
                    z[ys[resto], xs[resto]] = z[iy[ys[resto], xs[resto]], ix[ys[resto], xs[resto]]]

    # Tiras finas de detalle (sin núcleo de 1 px tras erosionar) con el tono de la tela vieja junto a ellas: son tela
    # que quedó sin marcar (las costuras oscuras a lo largo de la tapeta de Clintec) y se veían como rayas del color viejo
    tela = np.isin(z, tela_zonas)
    if tela.any():
        F, pf = media_local(tela, 21)
        lab, k = ndi.label(z == DETALLES, np.ones((3, 3)))
        for i, sl in enumerate(ndi.find_objects(lab), start=1):
            m = lab[sl] == i
            if ndi.binary_erosion(m, iterations=2).any() or not ndi.binary_dilation(tela[sl] & ~m).any():
                continue
            ys, xs = np.nonzero(m)
            ys = ys + sl[0].start; xs = xs + sl[1].start
            if pf[ys, xs].min() < 0.02:
                continue
            if np.linalg.norm(np.median(c[ys, xs], 0) - np.median(F[ys, xs], 0)) < 40:
                _, (iy, ix) = ndi.distance_transform_edt(~tela, return_indices=True)
                z[ys, xs] = z[iy[ys, xs], ix[ys, xs]]

    for pieza in (MANIQUI, DETALLES):
        tela = np.isin(z, tela_zonas)
        es_pieza = z == pieza
        if not tela.any() or not es_pieza.any():
            continue
        franja = (ndi.binary_dilation(tela, iterations=ancho) & es_pieza) | (ndi.binary_dilation(es_pieza, iterations=ancho) & tela)
        F, pf = media_local(tela & ~franja)
        K, pk = media_local(es_pieza & ~franja)
        valido = franja & (pf > 0.05) & (pk > 0.05) & (np.linalg.norm(F - K, axis=2) > 40)
        d_tela = np.linalg.norm(c - F, axis=2)
        d_pieza = np.linalg.norm(c - K, axis=2)
        _, (iy, ix) = ndi.distance_transform_edt(~tela, return_indices=True)
        a_tela = valido & es_pieza & (d_tela < d_pieza)
        z[a_tela] = z[iy[a_tela], ix[a_tela]]
        if pieza == MANIQUI:
            # Solo el maniquí recupera píxeles: un detalle fino (vivo de 2 px) no debe crecer sobre la tela
            a_pieza = valido & tela & (d_pieza < d_tela)
            z[a_pieza] = MANIQUI
        z = suavizar_borde(z, pieza, franja, tela_zonas)
    return z


def suavizar_borde(z, pieza, franja, tela_zonas, lado=9, pasadas=2):
    """Voto de mayoría en la franja del borde: los salientes de `pieza` sobre la tela pasan a tela (escalones
    (borde de piedra dentado, filo en escalera de un cuello negro sobre cuerpo negro, donde el color no separa). Solo
    piezas grandes (≥ 500 px): un vivo o un detalle fino no debe borrarse."""
    lab, k = ndi.label(z == pieza, np.ones((3, 3)))
    if not k:
        return z
    grandes = np.isin(lab, 1 + np.flatnonzero(ndi.sum(lab > 0, lab, range(1, k + 1)) >= 500))
    banda = ndi.binary_dilation(franja, iterations=2) & (grandes | np.isin(z, tela_zonas))
    for _ in range(pasadas):
        # Solo se recortan salientes de la pieza: hacerla crecer convertía tela (blanca en Dualp) en «piedra» conservada
        voto = ndi.uniform_filter((z == pieza).astype(np.float32), size=lado) > 0.5
        tela = np.isin(z, tela_zonas)
        _, (iy, ix) = ndi.distance_transform_edt(~tela, return_indices=True)
        vuelve = banda & ~voto & (z == pieza)
        z[vuelve] = z[iy[vuelve], ix[vuelve]]
    return z


def marcar_trazos(n, z, rgb):
    if n not in TRAZOS_TINTA:
        return z
    (x0, y0, x1, y1), umbral = TRAZOS_TINTA[n]
    c = np.asarray(rgb, np.int32)[y0:y1, x0:x1, :3]
    z = z.copy()
    sub = z[y0:y1, x0:x1]
    tinta = (c[..., 2] - c[..., 0] > umbral) & (c[..., 2] > c[..., 1]) & np.isin(sub, (CUELLO, CUERPO, DETALLES, INTERIOR))
    sub[sub == DETALLES] = CUERPO  # restos dentados del vivo marcado antes como detalle
    tinta = ndi.binary_dilation(tinta) & np.isin(sub, (CUELLO, CUERPO, INTERIOR, LOGOS))  # con su antialias
    sub[tinta] = CUERPO
    return z


def marcar_vivos(n, z, rgb):
    if n not in VIVOS:
        return z
    (x0, y0, x1, y1), es_vivo, canal = VIVOS[n]
    c = np.asarray(rgb, np.float32)[y0:y1, x0:x1, :3]
    libre = ~np.isin(z[y0:y1, x0:x1], (0, LOGOS, MANIQUI))
    fuerte = es_vivo(c[..., 0], c[..., 1], c[..., 2]) & libre
    # Crece hacia el ribete en sombra (mismo matiz, menos saturado) y tapa huecos: sin motas de tela dentro del ribete
    mx = c.max(2); mn = c.min(2)
    # Con piso de brillo: la tela azul marino de Uros también es «azul», pero mucho más oscura que su ribete
    debil = libre & (mx > 85) & (mx - mn > 0.35 * (mx + 1)) & (c.argmax(2) == canal)
    sel = ndi.binary_propagation(fuerte, mask=fuerte | debil)
    sel = ndi.binary_fill_holes(sel) & libre
    lab, k = ndi.label(sel, np.ones((3, 3)))
    tam = ndi.sum(sel, lab, range(1, k + 1))
    sel = np.isin(lab, 1 + np.flatnonzero(tam >= 15))  # el ribete es fino (2 px): sin apertura, solo fuera motas
    z = z.copy()
    z[y0:y1, x0:x1][sel] = DETALLES
    return z


# Logos que quedaron como DETALLES (o a medias) y deben ser LOGOS para que al pintar se recompongan sobre la tela
# nueva y se ajuste su contraste. 'distinto': lo que se aleja del tono de la tela de la caja; 'rellenar': insignia
# cerrada cuyo blanco interior (letras, fondo) se teñía como tela.
LOGOS_EXTRA = {
    'mariner': ((490, 380, 601, 463), 'distinto'),
    'uros': ((462, 306, 573, 346), 'distinto'),
    'jobs': ((485, 364, 596, 399), 'distinto'),
    'activ': ((494, 296, 549, 357), 'distinto'),  # «stahl»: letras blancas y su mitad azul de abajo
    'stuk': ((438, 330, 554, 442), 'rellenar'),
}


def marcar_logos(n, z, rgb):
    if n not in LOGOS_EXTRA:
        return z
    (x0, y0, x1, y1), modo = LOGOS_EXTRA[n]
    z = z.copy()
    sub = z[y0:y1, x0:x1]
    if modo == 'rellenar':
        sub[ndi.binary_fill_holes(sub == LOGOS) & (sub != 0)] = LOGOS
        return z
    c = np.asarray(rgb, np.float32)[y0:y1, x0:x1, :3]
    tela = np.median(c[np.isin(sub, (CUELLO, CUERPO, MANGAS, DETALLES))], 0)
    logo = (np.abs(c - tela).max(2) > 45) & np.isin(sub, (CUELLO, CUERPO, MANGAS, DETALLES, LOGOS))
    sub[logo] = LOGOS
    return z


def dentro_de_caja_logo(z, sl, margen=8):
    """¿La pieza (slice) cabe en la caja de los logos de alrededor? (la mitad azul de «stahl», marcada como detalle)"""
    y0, y1 = max(0, sl[0].start - margen), sl[0].stop + margen
    x0, x1 = max(0, sl[1].start - margen), sl[1].stop + margen
    ys, xs = np.nonzero(z[y0:y1, x0:x1] == LOGOS)
    if ys.size < 30:
        return False
    return (sl[0].start >= y0 + ys.min() - margen and sl[0].stop <= y0 + ys.max() + margen
            and sl[1].start >= x0 + xs.min() - margen and sl[1].stop <= x0 + xs.max() + margen)


def limpiar_motas_logo(z, rgb):
    """Piezas de DETALLES que viven dentro de un logo (≥ 80 % a 4 px o menos de él): el contorno oscuro del bordado,
    el brillo de la tela vieja entre letras. Conservadas tal cual quedaban como puntos y halos del color viejo. Si
    tienen el tono de la tela son tela; si no, son logo."""
    c = np.asarray(rgb, np.float32)[..., :3]
    z = z.copy()
    junto_logo = ndi.binary_dilation(z == LOGOS, iterations=4)
    lab, k = ndi.label(z == DETALLES, np.ones((3, 3)))
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        m = lab[sl] == i
        if junto_logo[sl][m].mean() < 0.8 and not dentro_de_caja_logo(z, sl):
            continue
        y0, y1 = max(0, sl[0].start - 6), sl[0].stop + 6
        x0, x1 = max(0, sl[1].start - 6), sl[1].stop + 6
        caja = z[y0:y1, x0:x1]
        tela = np.isin(caja, (CUELLO, CUERPO, MANGAS, INTERIOR))
        if tela.sum() < 5:
            continue
        tono = np.median(c[y0:y1, x0:x1][tela], 0)
        zona_tela = np.bincount(caja[tela]).argmax()
        ys, xs = np.nonzero(m)
        ys = ys + sl[0].start; xs = xs + sl[1].start
        cerca = np.abs(c[ys, xs] - tono).max(1) < 50
        z[ys[cerca], xs[cerca]] = zona_tela
        z[ys[~cerca], xs[~cerca]] = LOGOS
    return z


# Costuras de los filos de la tapeta (y, x izquierda, x derecha) arriba y abajo, medidas con el perfil de luz de la foto
FILOS_TAPETA = {
    'trimen': ((210, 379, 412), (387, 370, 409)),
    'comand': ((170, 378, 422), (352, 378, 422)),
}


def alisar_tapeta(n, z, rgb=None):
    """La tapeta pintada (zona INTERIOR en TAPETAS) salía por umbral de color: bordes dentados y rebabas de la tela
    vieja en el filo. Cada fila va de su borde izquierdo al derecho, suavizados a lo largo de la tapeta; lo que
    sobresale vuelve a la zona vecina. El antialias del filo lo hace la mezcla con la foto al pintar."""
    if n not in TAPETAS:
        return z
    x0, y0, x1, y1 = TAPETAS[n]
    z = z.copy()
    filas = []
    for y in range(y0, y1):
        xs = np.flatnonzero(z[y, x0:x1] == INTERIOR)
        if xs.size >= 4:
            filas.append((y, x0 + xs[0], x0 + xs[-1]))
    if len(filas) < 10:
        return z
    ys = np.array([f[0] for f in filas])
    if n in FILOS_TAPETA:
        # Tapeta blanca sobre panel blanco: el color no la separa; sus filos (costuras) se midieron en la foto
        (ya, la, ra), (yb, lb, rb) = FILOS_TAPETA[n]
        izq = np.round(np.interp(ys, (ya, yb), (la, lb))).astype(int)
        der = np.round(np.interp(ys, (ya, yb), (ra, rb))).astype(int)
    else:
        izq = ndi.median_filter(np.array([f[1] for f in filas]), size=15, mode='nearest')
        der = ndi.median_filter(np.array([f[2] for f in filas]), size=15, mode='nearest')
    dentro = np.zeros(z.shape, bool)
    for y, l, r in zip(ys, izq, der):
        dentro[y, l:r + 1] = True
    caja = np.zeros(z.shape, bool); caja[y0:y1, x0 - 8:x1 + 8] = True  # el generador deja tapeta unos px fuera de su caja
    sobra = caja & (z == INTERIOR) & ~dentro
    if sobra.any():
        _, (iy, ix) = ndi.distance_transform_edt((z == INTERIOR) | (z == LOGOS) | (z == 0), return_indices=True)
        z[sobra] = z[iy[sobra], ix[sobra]]
    z[dentro & np.isin(z, (CUELLO, CUERPO, MANGAS, DETALLES))] = INTERIOR
    # Filo: un píxel de detalle junto a la tapeta que no se parece a ese detalle unos px más afuera es la costura o
    # sombra de la tapeta (o tela vieja suelta): se pinta con ella y queda como su sombra, no como un hilo suelto
    if rgb is not None and n not in FILOS_TAPETA:  # con filos medidos el borde ya es exacto
        c = np.asarray(rgb, np.float32)[..., :3]
        for y, l, r in zip(ys, izq, der):
            for borde, afuera in ((range(l - 4, l), range(l - 12, l - 5)), (range(r + 1, r + 5), range(r + 6, r + 13))):
                ref = [x for x in afuera if 0 <= x < z.shape[1] and z[y, x] == DETALLES]
                tono = np.median(c[y, ref], 0) if len(ref) >= 3 else None
                for x in borde:
                    if 0 <= x < z.shape[1] and z[y, x] == DETALLES and (tono is None or np.abs(c[y, x] - tono).max() > 60):
                        z[y, x] = INTERIOR
    return z


def marcar_botones(n, z):
    """Cada botón queda como un disco exacto en LOGOS. La sombra que lo rodea vuelve a la tela de alrededor (así se
    pinta como sombra del color nuevo y no queda un anillo del color viejo)."""
    z = z.copy()
    yy, xx = np.mgrid[:z.shape[0], :z.shape[1]]
    for x, y, r in BOTONES.get(n, []):
        d = np.hypot(xx - x, yy - y)
        anillo = (d > r + 5) & (d <= r + 9)
        vecinas = z[anillo]
        vecinas = vecinas[(vecinas != 0) & (vecinas != LOGOS) & (vecinas != MANIQUI)]
        if vecinas.size:
            pintadas = vecinas[np.isin(vecinas, (CUELLO, CUERPO, MANGAS, INTERIOR))]
            # Si buena parte del anillo es tela pintada, el contorno es de esa tela (botón de Trimen sobre el cuello)
            alrededor = np.bincount(pintadas if pintadas.size >= 0.3 * vecinas.size else vecinas).argmax()
            # Sobre tela que se pinta, el contorno marcado como detalle (Versa) dejaba un aro del color viejo
            borrar = (LOGOS, DETALLES) if alrededor in (CUELLO, CUERPO, MANGAS, INTERIOR) else (LOGOS,)
            z[(d <= r + 5) & np.isin(z, borrar)] = alrededor
        z[(d <= r) & (z != 0)] = LOGOS
    return z


def afinar_mariner(z, rgb):
    """Mariner: la caja del logo tapaba la franja blanca (salía un parche plano) y la tela negra que cae en
    'detalles' (remate de la tapeta) quedaba negra. Lo claro unido a la franja es franja, lo oscuro es cuerpo."""
    lum = np.asarray(rgb, np.float32)[..., :3].mean(2)
    oscuro = lum < 70
    z = z.copy()
    caja = np.zeros(z.shape, bool); caja[300:411, 480:601] = True
    en_logo = caja & (z == LOGOS)
    z[en_logo & oscuro] = CUERPO
    claro_logo = en_logo & ~oscuro
    lab, _ = ndi.label((z == DETALLES) | claro_logo)
    franja = np.unique(lab[z == DETALLES]); franja = franja[franja > 0]
    z[claro_logo & np.isin(lab, franja)] = DETALLES
    # Solo lo oscuro unido a la tela negra (remate de la tapeta, costuras); el metal oscuro de un botón queda
    yy, xx = np.mgrid[:z.shape[0], :z.shape[1]]
    boton = np.zeros(z.shape, bool)
    for bx, by in ((395, 175), (396, 271), (400, 347)):  # botones de metal (su borde oscuro toca la costura negra)
        boton |= (xx - bx) ** 2 + (yy - by) ** 2 <= 10 ** 2
    negro = (z == DETALLES) & oscuro & ~boton
    lab, _ = ndi.label(negro)
    tela = ndi.binary_dilation(np.isin(z, (CUELLO, CUERPO, MANGAS)))
    unidas = np.unique(lab[negro & tela]); unidas = unidas[unidas > 0]
    z[np.isin(lab, unidas)] = CUERPO
    return z


if __name__ == '__main__':
    import os
    os.makedirs(f'{OUT}/mascaras', exist_ok=True)
    tiles = []
    for n in NAMES:
        F, M, S, a, rgb = procesar(n)
        z = zonificar(n, F, M, S, a, rgb)
        z, rellenados = llenar_manchas(n, z, rgb)
        if n == 'mariner':
            z = afinar_mariner(z, rgb)
        z = marcar_logos(n, marcar_botones(n, alisar_tapeta(n, marcar_vivos(n, z, rgb), rgb)), rgb)
        z = limpiar_motas_logo(marcar_trazos(n, z, rgb), rgb)
        z = limpiar_islas(afinar_fronteras(z, rgb))
        if n == 'jobs':
            z = limpiar_islas(afinar_jobs(z, rgb))  # al final: la limpieza general tomaba la punta del vivo por tela
        print(n, 'manchas rellenadas (px):', rellenados)
        Image.fromarray(z * PASO, 'L').save(f'{OUT}/mascaras/{n}.png', optimize=True)
        rec = Image.open(f'{P}/polos-recorte/{n}.png').convert('RGBA')
        bg = Image.new('RGBA', rec.size, (236, 232, 222, 255)); bg.alpha_composite(rec)
        arr = np.array(bg).astype(np.float32)
        tintes = {CUELLO: (255, 200, 0), CUERPO: (255, 0, 200), MANGAS: (0, 200, 255), DETALLES: (40, 40, 40),
                  LOGOS: (0, 255, 0), INTERIOR: (255, 120, 0), MANIQUI: (0, 90, 255)}
        for zona, (r, g, b) in tintes.items():
            sel = z == zona
            arr[sel] = arr[sel] * 0.4 + np.array([r, g, b, 255], np.float32) * 0.6
        ov = Image.fromarray(arr.clip(0, 255).astype(np.uint8)).convert('RGB').resize((200, 250))
        tiles.append((n, ov))
        print(n, 'base%', round(100 * F.sum() / S.sum(), 1))
    cols = 6; W, H = 200, 250
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * W, rows * (H + 18)), (240, 236, 226))
    d = ImageDraw.Draw(sheet)
    for i, (n, t) in enumerate(tiles):
        x = (i % cols) * W; y = (i // cols) * (H + 18)
        sheet.paste(t, (x, y + 18)); d.text((x + 4, y + 4), n, fill=(0, 0, 0))
    sheet.save(f'{OUT}/hoja_mascaras.png')
