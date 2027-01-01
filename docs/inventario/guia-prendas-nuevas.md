# Guía para agregar prendas (chamarras y equipo de trabajo)

Sale de `PROGRESO.md` y de lo aprendido el 2026-12-30. Se corre todo desde `catalogo-camisas/`.

## Archivos de cada prenda
1. `public/<carpeta>/<clave>.jpg`: foto del catálogo, recorte rectangular de la página alrededor de la prenda (calidad 90).
2. `public/<carpeta>-recorte/<clave>.png` y `.webp`: con `scripts/recorte_comun.py` (800×1000, sin pérdida).
3. `public/<carpeta>-mascaras/<clave>.png`: modo L, 800×1000, valor = zona × 32, sin antialias. Todo píxel con alfa > 0 lleva zona.
4. Su entrada en `src/app/data/<seccion>.data.ts` con `seccion(...)`.

## Zonas
- **2 cuerpo**: toda la tela del color principal (también mangas y cuello si son de esa tela). Es lo que cambia de color.
- **4 detalles**: piezas de otro color o material, que se conservan: cierres, cintas reflejantes, vivos, paneles, forro visible.
- **5 logos**: botones, y bordados sobre tela **clara** (solo el hilo, nunca una mancha que incluya tela).
- **7**: no se pinta. Maniquí (cuello de espuma, cabeza, manos, pies) y bordados sobre tela **oscura**: el hilo con su filo oscuro de 1 px. Con zona 5, un bordado sobre tela oscura cambia de color y se rompe (pasó con Baki y Gerou).
- **6 interior**: tela del color principal que en la foto casi es negra y debe aclararse aparte (interior del cuello).

## Reglas
- El maniquí se conserva. La ropa de debajo que no es de la prenda (mangas de camisa bajo un chaleco) se quita del recorte.
- Los contornos entre zonas son curvas limpias: polígonos trazados sobre la foto o umbral + mayoría, sin píxeles sueltos ni dientes.
- Huecos entre brazo y cuerpo: transparentes, sin restos lila o azules del fondo.
- Cero manchas en todos los colores. La auditoría no basta: hay que mirar.
- No inventar tela, precio ni bordados: lo que el catálogo no diga se omite o se pone «Tela por confirmar».
