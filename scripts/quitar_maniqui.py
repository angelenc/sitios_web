"""
Quita el maniquí (la espuma del cuello) de la vista previa: deja solo la prenda.

Uso: python quitar_maniqui.py   (desde catalogo-camisas/)

Para cada prenda cuyo mapa de zonas marca maniquí (zona 7), toma el PNG fuente (recorte con maniquí, el mismo que lee el
generador de mapas) y escribe el WebP que sirve la página con esos píxeles transparentes, más 1 px de su filo (el
borde antialias que aún tiene tinte de espuma) y un filo suave de 1 px. El PNG y el mapa no se tocan, así que el
script se puede repetir y los generadores de mapas siguen funcionando: el orden es recortar → generar mapas → este script.
Las prendas sin zona 7 (12 polos) ya no traen maniquí en el recorte y se omiten.

Residuos: en Jobs, Storm, Ardey y Dualp el mapa no marcó toda la espuma (una tira color arena pegada al cuello y un
trozo bajo el cuello). Solo en esas cajas se quita también lo color arena (rojo > azul y el verde más cerca del rojo
que del azul, poco saturado). Nunca por color en toda la prenda: el blanco cálido de las camisas se confunde con la arena.
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

CARPETAS = {
    'public/polos-recorte': 'public/polos-mascaras',
    'public/alimenticio-recorte': 'public/alimenticio-mascaras',
    'public/camisas-recorte': 'public/camisas-mascaras',
}
MANIQUI = 7
PASO = 32
# Cajas (x0, y0, x1, y1) del recorte de 800x1000 donde quedó espuma sin marcar en el mapa
RESIDUOS = {
    'jobs': [(338, 90, 375, 190)],
    'storm': [(332, 92, 365, 190)],
    'ardey': [(300, 92, 345, 195)],
    'dualp': [(390, 190, 450, 222)],
}


def residuos_de_espuma(px, cajas):
    """Píxeles color arena (espuma) dentro de las cajas dadas."""
    rgb = px[..., :3].astype(np.float32) / 255
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    sat = (rgb.max(axis=2) - rgb.min(axis=2)) / (rgb.max(axis=2) + 1e-3)
    arena = (r - b > 0.06) & (g - b > 0.45 * (r - b)) & (sat > 0.14) & (sat < 0.50) & (px[..., 3] > 0)
    dentro = np.zeros(arena.shape, bool)
    for x0, y0, x1, y1 in cajas:
        dentro[y0:y1, x0:x1] = True
    return ndi.binary_closing(arena & dentro, iterations=1) & dentro


def main():
    for rec, mas in CARPETAS.items():
        for f in sorted(os.listdir(rec)):
            if not f.endswith('.png'):
                continue
            clave = f[:-4]
            zona = np.array(Image.open(f'{mas}/{clave}.png')) // PASO
            quitar = zona == MANIQUI
            if not quitar.any():
                continue
            px = np.array(Image.open(f'{rec}/{f}').convert('RGBA'))
            px[ndi.binary_dilation(quitar, iterations=1), 3] = 0
            quitar = ndi.binary_dilation(quitar | residuos_de_espuma(px, RESIDUOS.get(clave, [])), iterations=1)
            # Filo liso: la mediana quita los dientes del corte y las motas sueltas de tela dentro de lo quitado
            lisa = ndi.median_filter(quitar.astype(np.uint8), size=7).astype(bool)
            quitar = np.where(np.arange(quitar.shape[0])[:, None] < 330, lisa, quitar)
            suave = np.clip(ndi.gaussian_filter(quitar.astype(np.float32), 0.8) * 1.5, 0, 1)
            px[..., 3] = (px[..., 3] * (1 - suave)).astype(np.uint8)
            px[quitar, 3] = 0
            # Motas de prenda sueltas (menos de 300 px) que quedan aparte del cuerpo
            lab, k = ndi.label(px[..., 3] > 0)
            if k > 1:
                tam = ndi.sum(px[..., 3] > 0, lab, np.arange(1, k + 1))
                px[np.isin(lab, np.where(tam < 300)[0] + 1), 3] = 0
            Image.fromarray(px, 'RGBA').save(f'{rec}/{clave}.webp', lossless=True, method=6, exact=True)
            print(clave, 'maniquí quitado:', int(quitar.sum()), 'px')


if __name__ == '__main__':
    main()
