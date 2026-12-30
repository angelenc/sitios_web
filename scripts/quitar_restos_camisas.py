"""
Quita los restos de fondo que rembg dejó entre la manga y el cuerpo de Taurus (papel blanco) y Vermun (espuma crema).
Sobre fondo claro no se notaban; con el telón oscuro del catálogo, sí. Edita public/camisas-recorte y -mascaras.

Uso, desde la raíz del proyecto: python scripts/quitar_restos_camisas.py   (repetirlo no cambia nada)
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

# clave: caja (x0, y0, x1, y1) del recorte de 800x1000 y qué píxeles son resto dentro de ella
RESTOS = {
    'taurus': ((540, 480, 625, 800), lambda r, g, b: np.minimum(np.minimum(r, g), b) > 236),
    'vermun': ((550, 420, 640, 520), lambda r, g, b: (r - b > 8) & (r > 105)),
}

for clave, ((x0, y0, x1, y1), es_resto) in RESTOS.items():
    ruta = f'public/camisas-recorte/{clave}'
    im = np.array(Image.open(ruta + '.png').convert('RGBA')).astype(int)
    caja = np.zeros(im.shape[:2], bool)
    caja[y0:y1, x0:x1] = True
    resto = caja & (im[..., 3] > 0) & es_resto(im[..., 0], im[..., 1], im[..., 2])
    lab, n = ndi.label(resto)
    resto = np.isin(lab, 1 + np.where(ndi.sum(resto, lab, range(1, n + 1)) >= 25)[0])
    # 2 px más: el filo mezcla el resto con la tela
    resto = ndi.binary_dilation(resto, iterations=2) & caja
    im[resto, 3] = 0
    sal = Image.fromarray(im.astype(np.uint8), 'RGBA')
    sal.save(ruta + '.png')
    sal.save(ruta + '.webp', lossless=True)
    mapa = np.array(Image.open(f'public/camisas-mascaras/{clave}.png'))
    mapa[resto] = 0
    Image.fromarray(mapa, 'L').save(f'public/camisas-mascaras/{clave}.png', optimize=True)
    print(clave, int(resto.sum()), 'px quitados')
