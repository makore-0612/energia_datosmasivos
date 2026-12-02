# Notas del notebook 06: resumen del proyecto

Estas notas se concatenarán con las de los demás notebooks en `Notas/notas_proyecto.md`.

## Conceptos nuevos

| Concepto | Qué es |
|:--|:--|
| Trazabilidad | Poder seguir cada cifra hasta el cálculo que la produjo: notebook, sección y archivo. |
| Identificador de cifra | Clave R01 a R83 de una cifra en `resultados/res_trazabilidad.csv`. El texto del notebook 06 cita las cifras por su identificador, y el reporte y la presentación deben hacer lo mismo. |

---

## 06_resumen.ipynb

Notebook: [`notebooks/06_resumen.ipynb`](../notebooks/06_resumen.ipynb). Tabla de trazabilidad en `resultados/res_trazabilidad.csv`. Tarda unos 5 segundos, porque no recalcula nada: solo lee `resultados/` y muestra figuras de `figuras/`.

### Qué se hace

Es la Fase 4 del plan. Tiene una sección por cada notebook del 01 al 05, con su objetivo, sus métodos, dos figuras ya guardadas y una tabla de cifras, seguida de las conclusiones globales, las limitaciones y la tabla de trazabilidad. Cada cifra pasa por la función `registrar`, que la lee de su archivo y la guarda con su notebook, sección y archivo de origen; así ningún número del resumen está escrito a mano.

### Archivo producido

| Archivo | Contenido |
|:--|:--|
| `resultados/res_trazabilidad.csv` | 83 cifras con `id` (R01 a R83), `afirmación`, `valor`, `notebook`, `sección` y `archivo`. Cubre los notebooks 01 a 05 y 35 archivos de resultados. Rangos: R01 a R11 del 01, R12 a R29 del 02, R30 a R46 del 03, R47 a R64 del 04, R65 a R76 del 05 y R77 a R83 de la comparación con el atlas (notebooks 02 y 04, en la Sección 7 del 06). Las del atlas se agregaron al final para no cambiar los identificadores anteriores. |

### Qué se encontró

Al construir la tabla de trazabilidad apareció una inconsistencia en el notebook 05: la Tabla 7.1 y `rec_ranking.csv` desempataban de forma distinta los nodos con la misma utilidad predicha, y por eso no coincidían en cuántas recomendaciones para la batería estaban en el top 10 real. Se corrigió en el 05 con un único orden (utilidad predicha descendente y, en empate, la clave del nodo). Ahora ambos dan 8 de 10 (R76). Con ese cambio, el NDCG@10 de la media del CCR cambió en algunos perfiles, porque esa línea base da el mismo valor a todos los nodos de un centro de control.

También se aclaró una diferencia aparente con el notebook 04: hay 4 reglas con signos mezclados, pero `cong_reglas_signos_mezclados.csv` guarda una por par de regiones y tiene 3 filas (R57). La etiqueta de R55 se precisó: las 59,986 reglas son las de confianza de al menos 0.5 y lift mayor que 1, con soporte de 2 %.

Las conclusiones globales responden cuatro preguntas. Los precios nodales sí tienen estructura de red: comunidades geográficas continuas que siguen más a las regiones de transmisión que a la división comercial. Los algoritmos implementados a mano reproducen a sus referencias, y LSH sería necesario con un número de nodos dos órdenes de magnitud mayor. La recomendación de ubicación funciona, pero apenas iguala a repetir el pasado, porque los buenos lugares son estables. Y octubre fue un régimen distinto, de modo que las conclusiones sobre nodos concretos valen para el periodo analizado.

En las limitaciones, la comparación con el atlas ya no está pendiente: su saturación separa los extremos (2.28 en Golfo Centro, prácticamente 0 en el Valle de México Norte; R82, R83), pero la centralidad de co-congestión por división sigue al tamaño de la división (Spearman de 0.68 con los MVA, R77) y no a su saturación (0.29, p = 0.27; R78, R79); por signo la dirección es la esperada, sin significancia con 7 regiones (−0.71, p = 0.07; R80, R81).

### Qué sigue

Para la persona C: el reporte y la presentación deben tomar sus cifras de `res_trazabilidad.csv` y citar su identificador. Las figuras de las Secciones 1 a 5 del notebook 06 son las candidatas para `presentacion/figuras_clave.md`. Las notas de los notebooks 01 a 06 ya están concatenadas en `Notas/notas_proyecto.md`; falta agregar la sección de la web de C.
