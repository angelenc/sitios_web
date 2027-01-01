# Inventario del catálogo UNI+ (PDF) contra la página

Fuente: las 77 páginas de `docs/inventario/paginas/` (p01 es la portada, dice «2024») y `src/app/data/productos.data.ts`.

## Resumen

| Sección | En el PDF | En la web | Faltan |
|---|---|---|---|
| 1 Camisas y playeras | 19 | 19 | 0 |
| 2 Equipo de trabajo | 14 | 14 | 0 |
| 3 Equipo alimenticio | 4 | 4 | 0 |
| 4 Chamarras y chalecos | 18 | 18 | 0 |
| 5 Sudaderas y escolares | 23 | 2 | 21 |
| **Total** | **78** | **57** | **21** |

No sobra ninguna prenda en la web: las 57 publicadas están en el PDF (actualizado el 2026-12-30, al agregar 29).

**76 o 78:** hay 76 páginas de prendas (77 menos la portada). La página 77 trae tres gorras; `PROGRESO.md` la contó como una (sección 4: 12 chamarras + 3 chalecos + 1 = 16). Contadas por separado son 18 y el total es 78. Las demás secciones coinciden (19, 14, 4 y 23).

## Diferencias en las 28 primeras publicadas

Decidido por el usuario (2026-12-30): Ardey (2 bordados, manga larga) y Olimpia (manga larga) quedan como en el catálogo; Moun y las prendas que no lo imprimen también incluyen 1 bordado.

| Página | Prenda | El PDF dice | La web dice |
|---|---|---|---|
| p16 | Ardey | «2 bordados manga larga» | «1 bordado incluido»; no menciona la manga larga (la foto sí la muestra) |
| p19 | Imperial | «1 bordados manga larga», pero la foto es de manga corta | Manga corta (sigue a la foto). Confirmar con el cliente |
| p69 | Payis | No indica tela | «Tela Pique» |
| p70 | Stuk | No indica tela; título «Playera tipo polo» | «Tela Pique»; «Playera Polo Stuk» |
| p10 | Olimpia | No dice la manga; la foto es de manga larga | No menciona la manga |
| p77 | Gorras | Sin tela ni bordados indicados; repite las tablas de tallas | «Tela por confirmar», 18 tallas |
| p01 | Portada | «Catálogo 2024» | El panel principal dice «Catálogo Uni + 2027» |

En el resto, nombre, tela, composición, manga y bordados coinciden (Baki: manga larga y 3/4; Taurus, Elegant y Vermun: manga larga). La web no ofrece como color el de fábrica de cada prenda (es «Predeterminado»).

## Casos revisados a ojo

- p44 Estradir y p47 Oster: mismos datos y muy parecidas, pero con nombre, foto y tono distintos. Se cuentan como dos.
- p59 y p60, uniforme de gala: mismo suéter; p59 con falda y p60 con pantalón (añade «gabardina»). Dos páginas, dos entradas; el cliente puede preferir una prenda con dos variantes.
- p68, uniforme para docente: conjunto de playera polo y mandil cruzado, «1 bordado», sin modelo.

## Para las 21 que faltan (sección 5)

- p53 trae 2 bordados laterales. Varias no tienen nombre de modelo: habrá que darles uno descriptivo.
- p59 y p60 muestran el mismo suéter, con falda y con pantalón: decidir si son una prenda o dos.
- Falta agregar su sección en `SECCIONES` (`producto.model.ts`). Seguir `guia-prendas-nuevas.md`.

## Las 78 prendas

| Pág. | Prenda | Sección | ¿En la web? | Slug |
|---|---|---|---|---|
| p02 | Playera polo Trimen | 1 | Sí | `polo-trimen` |
| p03 | Playera polo Versa | 1 | Sí | `polo-versa` |
| p04 | Playera polo Clintec | 1 | Sí | `polo-clintec` |
| p05 | Playera polo Subem | 1 | Sí | `polo-subem` |
| p06 | Playera polo Activ | 1 | Sí | `polo-activ` |
| p07 | Playera polo Just | 1 | Sí | `polo-just` |
| p08 | Playera polo Mariner | 1 | Sí | `polo-mariner` |
| p09 | Playera polo Uros | 1 | Sí | `polo-uros` |
| p10 | Playera polo Olimpia | 1 | Sí | `polo-olimpia` |
| p11 | Playera polo Comand | 1 | Sí | `polo-comand` |
| p12 | Playera polo Dualp | 1 | Sí | `polo-dualp` |
| p13 | Playera polo Rectum | 1 | Sí | `polo-rectum` |
| p14 | Playera polo Jobs | 1 | Sí | `polo-jobs` |
| p15 | Playera polo Storm | 1 | Sí | `polo-storm` |
| p16 | Playera polo Ardey | 1 | Sí | `polo-ardey` |
| p17 | Camisa Taurus | 1 | Sí | `camisa-taurus` |
| p18 | Camisa Elegant | 1 | Sí | `camisa-elegant` |
| p19 | Camisa Imperial | 1 | Sí | `camisa-imperial` |
| p20 | Camisa Vermun | 1 | Sí | `camisa-vermun` |
| p21 | Chamarra Onefort | 4 | Sí | `chamarra-onefort` |
| p22 | Chamarra Dimens | 4 | Sí | `chamarra-dimens` |
| p23 | Chamarra Transpo | 4 | Sí | `chamarra-transpo` |
| p24 | Chamarra Paris | 4 | Sí | `chamarra-paris` |
| p25 | Chamarra Fresh | 4 | Sí | `chamarra-fresh` |
| p26 | Chamarra Coold | 4 | Sí | `chamarra-coold` |
| p27 | Chamarra Dompay | 4 | Sí | `chamarra-dompay` |
| p28 | Chamarra Impala | 4 | Sí | `chamarra-impala` |
| p29 | Chamarra Summer | 4 | Sí | `chamarra-summer` |
| p30 | Chamarra Onix | 4 | Sí | `chamarra-onix` |
| p31 | Chamarra Naski | 4 | Sí | `chamarra-naski` |
| p32 | Chamarra Freener | 4 | Sí | `chamarra-freener` |
| p33 | Chaleco Capity | 4 | Sí | `chaleco-capity` |
| p34 | Chaleco capitonado Mesum | 4 | Sí | `chaleco-mesum` |
| p35 | Chaleco Minet | 4 | Sí | `chaleco-minet` |
| p36 | Filipina chef Baki | 3 | Sí | `filipina-baki` |
| p37 | Delantal Premon | 3 | Sí | `delantal-premon` |
| p38 | Mandil completo Service | 3 | Sí | `mandil-service` |
| p39 | Mandil completo Simter | 3 | Sí | `mandil-simter` |
| p40 | Overol completo Fersa | 2 | Sí | `overol-fersa` |
| p41 | Overol completo Reicer | 2 | Sí | `overol-reicer` |
| p42 | Camisola industrial Hoont | 2 | Sí | `camisola-hoont` |
| p43 | Camisola para seguridad Vigi | 2 | Sí | `camisola-vigi` |
| p44 | Bata industrial Estradir | 2 | Sí | `bata-estradir` |
| p45 | Camisola industrial Fogel | 2 | Sí | `camisola-fogel` |
| p46 | Bata de laboratorio Goodin | 2 | Sí | `bata-goodin` |
| p47 | Bata industrial Oster | 2 | Sí | `bata-oster` |
| p48 | Chaleco de seguridad con cinta reflejante (verde lima en la foto; sin modelo) | 2 | Sí | `chaleco-seguridad-lima` |
| p49 | Chaleco de seguridad con cinta reflejante (marino en la foto; sin modelo) | 2 | Sí | `chaleco-seguridad-marino` |
| p50 | Bata con bolsa de cargo (sin modelo) | 2 | Sí | `bata-cargo` |
| p51 | Pantalón recto en mezclilla (sin modelo) | 2 | Sí | `pantalon-mezclilla` |
| p52 | Pantalón recto con bolsa de cargo (sin modelo) | 2 | Sí | `pantalon-recto-cargo` |
| p53 | Sudadera Barcod | 5 | No |  |
| p54 | Sudadera Astorm | 5 | No |  |
| p55 | Sudadera escolar tipo hoodie (sin modelo) | 5 | No |  |
| p56 | Sudadera tipo hoodie Poply | 5 | No |  |
| p57 | Sudadera tipo hoodie America | 5 | No |  |
| p58 | Conjunto deportivo | 5 | No |  |
| p59 | Uniforme de gala (falda) | 5 | No |  |
| p60 | Uniforme de gala (pantalón) | 5 | No |  |
| p61 | Equipo para actividad física | 5 | No |  |
| p62 | Uniforme deportivo | 5 | No |  |
| p63 | Playera deportiva | 5 | No |  |
| p64 | Chaleco escolar | 5 | No |  |
| p65 | Chaleco con forro polar Boli | 5 | No |  |
| p66 | Chaleco capitonado Juni | 5 | No |  |
| p67 | Bata escolar para artes | 5 | No |  |
| p68 | Uniforme para docente | 5 | No |  |
| p69 | Playera polo Payis | 5 | Sí | `polo-payis` |
| p70 | Playera tipo polo Stuk | 5 | Sí | `polo-stuk` |
| p71 | Suéter de gala Gotme | 5 | No |  |
| p72 | Filipina Odevalo | 2 | Sí | `filipina-odevalo` |
| p73 | Chamarra rompevientos Cheeck | 5 | No |  |
| p74 | Chamarra rompevientos Fire | 5 | No |  |
| p75 | Chamarra térmica Antuan | 5 | No |  |
| p76 | Chamarra Cardo | 5 | No |  |
| p77 | Gorra Moun | 4 | Sí | `gorra-moun` |
| p77 | Gorra Albein | 4 | Sí | `gorra-albein` |
| p77 | Gorra Gerou | 4 | Sí | `gorra-gerou` |
