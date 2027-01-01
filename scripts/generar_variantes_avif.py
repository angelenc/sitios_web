"""Guarda en AVIF las variantes que pinta generar_variantes.mjs, sin submuestrear el color: con 4:2:0 el tono de una zona se corre a la de al lado."""
import json
import sys
from concurrent.futures import ThreadPoolExecutor

from PIL import Image


def guardar(par):
    png, avif = par
    with Image.open(png) as img:
        icc = img.info.get("icc_profile")
        if "-p3." in avif and not icc:
            raise SystemExit(f"Falta el perfil P3 en {avif}")
        img.convert("RGBA").save(avif, quality=82, subsampling="4:4:4", speed=5, **({"icc_profile": icc} if icc and "-p3." in avif else {}))


with open(sys.argv[1], encoding="utf-8") as f:
    lista = json.load(f)
with ThreadPoolExecutor(6) as grupo:
    list(grupo.map(guardar, lista))
print(len(lista), "imagenes guardadas")
