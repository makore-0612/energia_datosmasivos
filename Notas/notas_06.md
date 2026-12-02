# Notas del notebook 06: resumen del proyecto

Estas notas se concatenarán con las de los demás notebooks en `Notas/notas_proyecto.md`.

## Conceptos nuevos

| Concepto | Qué es |
|:--|:--|
| Trazabilidad | Poder seguir cada cifra hasta el cálculo que la produjo: notebook, sección y archivo. |
| Identificador de cifra | Clave R01 a R76 de una cifra en `resultados/res_trazabilidad.csv`. El texto del notebook 06 cita las cifras por su identificador, y el reporte y la presentación deben hacer lo mismo. |

---

## 06_resumen.ipynb

Notebook: [`notebooks/06_resumen.ipynb`](../notebooks/06_resumen.ipynb). Tabla de trazabilidad en `resultados/res_trazabilidad.csv`. Tarda unos 5 segundos, porque no recalcula nada: solo lee `resultados/` y muestra figuras de `figuras/`.

### Qué se hace

Es la Fase 4 del plan. Tiene una sección por cada notebook del 01 al 05, con su objetivo, sus métodos, dos figuras ya guardadas y una tabla de cifras, seguida de las conclusiones globales, las limitaciones y la tabla de trazabilidad. Cada cifra pasa por la función `registrar`, que la lee de su archivo y la guarda con su notebook, sección y archivo de origen; así ningún número del resumen está escrito a mano.

### Archivo producido

| Archivo | Contenido |
|:--|:--|
| `resultados/res_trazabilidad.csv` | 76 cifras con `id` (R01 a R76), `afirmación`, `valor`, `notebook`, `sección` y `archivo`. Cubre los notebooks 01 a 05 y 33 archivos de resultados. Rangos: R01 a R11 del 01, R12 a R29 del 02, R30 a R46 del 03, R47 a R64 del 04 y R65 a R76 del 05. |

### Qué se encontró

Al construir la tabla de trazabilidad apareció una inconsistencia en el notebook 05: la Tabla 7.1 y `rec_ranking.csv` desempataban de forma distinta los nodos con la misma utilidad predicha, y por eso no coincidían en cuántas recomendaciones para la batería estaban en el top 10 real. Se corrigió en el 05 con un único orden (utilidad predicha descendente y, en empate, la clave del nodo). Ahora ambos dan 8 de 10 (R76). Con ese cambio, el NDCG@10 de la media del CCR cambió en algunos perfiles, porque esa línea base da el mismo valor a todos los nodos de un centro de control.

También se aclaró una diferencia aparente con el notebook 04: hay 4 reglas con signos mezclados, pero `cong_reglas_signos_mezclados.csv` guarda una por par de regiones y tiene 3 filas (R57).

Las conclusiones globales responden cuatro preguntas. Los precios nodales sí tienen estructura de red: comunidades geográficas continuas que siguen más a las regiones de transmisión que a la división comercial. Los algoritmos implementados a mano reproducen a sus referencias, y LSH sería necesario con un número de nodos dos órdenes de magnitud mayor. La recomendación de ubicación funciona, pero apenas iguala a repetir el pasado, porque los buenos lugares son estables. Y octubre fue un régimen distinto, de modo que las conclusiones sobre nodos concretos valen para el periodo analizado.

### Qué sigue

Para la persona C: el reporte y la presentación deben tomar sus cifras de `res_trazabilidad.csv` y citar su identificador. Las figuras de las Secciones 1 a 5 del notebook 06 son las candidatas para `presentacion/figuras_clave.md`. Queda pendiente concatenar `Notas/notas_02.md` a `notas_06.md` y la sección de la web de C en `Notas/notas_proyecto.md`, uniendo los glosarios sin duplicar.
