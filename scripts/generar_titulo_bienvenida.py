"""Genera los contornos del título de la bienvenida: src/app/components/bienvenida/titulo-luz/titulo.datos.ts

La fuente (Fraunces, licencia OFL) no está en el repositorio. Bajar los dos archivos variables de
https://github.com/google/fonts/tree/main/ofl/fraunces
  Fraunces[SOFT,WONK,opsz,wght].ttf         -> guardarlo como roman.ttf
  Fraunces-Italic[SOFT,WONK,opsz,wght].ttf  -> guardarlo como italic.ttf

Requisitos: pip install fonttools skia-pathops uharfbuzz
Uso: python scripts/generar_titulo_bienvenida.py <carpeta con roman.ttf e italic.ttf>
"""

import io
import json
import sys
from pathlib import Path

import pathops
import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

EJES = {"opsz": 144, "wght": 380, "SOFT": 100, "WONK": 1}
# Cada línea es una lista de tramos (texto, cursiva); la cursiva va además en celeste
LINEAS = [
    [("Qué gusto", False)],
    [("verte ", False), ("por aquí", True), (".", False)],
]
SALIDA = Path(__file__).resolve().parent.parent / "src/app/components/bienvenida/titulo-luz/titulo.datos.ts"


def cargar(ruta):
    fuente = instantiateVariableFont(TTFont(ruta), EJES)
    datos = io.BytesIO()
    fuente.save(datos)
    fuente = TTFont(io.BytesIO(datos.getvalue()))
    return fuente, hb.Font(hb.Face(datos.getvalue()))


def contornos(fuente, nombre, x):
    """Contornos sin superposiciones de un glifo, en unidades de 1000 por em, con la línea base en y = 0."""
    escala = 1000 / fuente["head"].unitsPerEm
    glifos = fuente.getGlyphSet()
    trazo = pathops.Path()
    glifos[nombre].draw(trazo.getPen(glyphSet=glifos))
    trazo = pathops.simplify(trazo, clockwise=trazo.clockwise)

    partes, actual = [], []
    for verbo, puntos in trazo.segments:
        actual.append((verbo, puntos))
        if verbo in ("closePath", "endPath"):
            partes.append(actual)
            actual = []

    salida, limites = [], BoundsPen(None)
    for parte in partes:
        pen = SVGPathPen(None, ntos=lambda v: f"{v:.1f}".removesuffix(".0"))
        for destino in (pen, limites):
            t = TransformPen(destino, (escala, 0, 0, -escala, x * escala, 0))
            for verbo, puntos in parte:
                getattr(t, verbo)(*puntos)
        salida.append(pen.getCommands())
    return salida, limites.bounds


def main(carpeta):
    fuentes = {False: cargar(carpeta / "roman.ttf"), True: cargar(carpeta / "italic.ttf")}
    lineas = []
    for tramos in LINEAS:
        x, letras, cajas = 0, [], []  # x en unidades de la fuente (las dos tienen el mismo em)
        for texto, cursiva in tramos:
            fuente, forma = fuentes[cursiva]
            buffer = hb.Buffer()
            buffer.add_str(texto)
            buffer.guess_segment_properties()
            hb.shape(forma, buffer, {"kern": True, "liga": False})
            for info, pos in zip(buffer.glyph_infos, buffer.glyph_positions):
                partes, caja = contornos(fuente, fuente.getGlyphName(info.codepoint), x + pos.x_offset)
                if partes:
                    letras.append({"cielo": cursiva, "d": "".join(partes)})
                    cajas.append(caja)
                x += pos.x_advance
        escala = 1000 / fuentes[False][0]["head"].unitsPerEm
        izq = min(0, min(c[0] for c in cajas))
        der = max(x * escala, max(c[2] for c in cajas))
        lineas.append({"x": round(izq), "ancho": round(der - izq), "cajas": cajas, "letras": letras})

    # Misma altura para las dos líneas, con margen para el halo de la luz
    margen = 30
    arriba = round(min(c[1] for l in lineas for c in l["cajas"])) - margen
    alto = round(max(c[3] for l in lineas for c in l["cajas"])) + margen - arriba
    for linea in lineas:
        del linea["cajas"]
        linea["x"] -= margen
        linea["ancho"] += 2 * margen

    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(
        "// Generado por scripts/generar_titulo_bienvenida.py: no editar a mano.\n"
        "// Contornos de Fraunces (SIL Open Font License), 1000 unidades por em, línea base en y = 0.\n\n"
        "export interface LetraTitulo {\n  cielo: boolean;\n  d: string;\n}\n"
        "export interface LineaTitulo {\n  x: number;\n  ancho: number;\n  letras: readonly LetraTitulo[];\n}\n\n"
        f"export const ARRIBA = {arriba};\nexport const ALTO = {alto};\n"
        f"export const LINEAS: readonly LineaTitulo[] = {json.dumps(lineas, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    for linea in lineas:
        print(linea["ancho"], len(linea["letras"]), "letras")
    print(SALIDA, SALIDA.stat().st_size, "bytes; alto", alto)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
