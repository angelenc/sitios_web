"""
Retoque de la máscara de Olimpia (public/polos-mascaras/olimpia.png), idempotente.

Quedaban motas de 'detalles' (zona 4, se conservan con el color original) sobre el cuello que, al cambiar de color,
se veían como cortes diminutos: dos rayitas del borde superior del cuello y la etiqueta del interior. Todo
'detalle' de menos de AREA_MINIMA px pasa a cuello (zona 1); el forro amarillo y el vivo son piezas grandes y no se tocan.

Uso: python scripts/retocar_mascara_olimpia.py [ruta de la máscara]
(generar_mascaras.py no se vuelve a correr entero: en esta versión falla en zonificar y regeneraría las 17 máscaras.)
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

RUTA = sys.argv[1] if len(sys.argv) > 1 else 'public/polos-mascaras/olimpia.png'
PASO, CUELLO, DETALLES = 32, 1, 4
AREA_MINIMA = 100

z = np.array(Image.open(RUTA)) // PASO
lab, k = ndi.label(z == DETALLES, np.ones((3, 3)))
tam = ndi.sum(z == DETALLES, lab, np.arange(1, k + 1))
chicas = np.isin(lab, np.where(tam < AREA_MINIMA)[0] + 1)
z[chicas] = CUELLO
Image.fromarray((z * PASO).astype(np.uint8), 'L').save(RUTA, optimize=True)
print('motas pasadas a cuello:', int((tam < AREA_MINIMA).sum()), '·', int(chicas.sum()), 'px')
