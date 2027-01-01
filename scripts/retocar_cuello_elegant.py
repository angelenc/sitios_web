"""Camisa Elegant: el forro marino del cuello toma el color elegido (pedido del usuario, 2026-12-30).

Pasa a «interior» (zona 6) el marino que se conservaba y las tiras oscuras que la máscara daba al maniquí. Correr desde
catalogo-camisas/, después de generar_mascaras_camisas.py si se regenera. Repetible: la segunda vez no cambia nada.
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

MASCARA = 'public/camisas-mascaras/elegant.png'
CUERPO, DETALLES, INTERIOR, MANIQUI = 2 * 32, 4 * 32, 6 * 32, 7 * 32

z = np.array(Image.open(MASCARA))
rgba = np.array(Image.open('public/camisas-recorte/elegant.png').convert('RGBA')).astype(float)
lum = rgba[..., :3] @ (0.299, 0.587, 0.114) / 255
yy, xx = np.indices(z.shape)
cuello = (yy > 95) & (yy < 215) & (xx > 300) & (xx < 500)
if not ((z == DETALLES) & cuello).any():
    raise SystemExit('ya aplicado: no se cambia nada')

forro = (z == DETALLES) & cuello
# Oscuro pegado al forro que quedó como maniquí; la sombra de la espuma es más clara (> 0,3)
oscuro = (z == MANIQUI) & (lum < 0.27) & (rgba[..., 3] > 200) & cuello
etiquetas, _ = ndi.label(forro | oscuro, np.ones((3, 3)))
forro |= np.isin(etiquetas, np.unique(etiquetas[forro])) & oscuro
# Orilla: el marino mezclado con la tela, a unos px del forro, dejaba puntos negros
for _ in range(3):
    forro |= ndi.binary_dilation(forro, iterations=2) & (z == CUERPO) & (lum < 0.27) & cuello
forro = ndi.binary_fill_holes(forro)  # el hilo rosa del ojal
z[forro & ((z == DETALLES) | (z == MANIQUI) | (z == CUERPO))] = INTERIOR

Image.fromarray(z).save(MASCARA, optimize=True)
print('píxeles de forro:', int(forro.sum()))
