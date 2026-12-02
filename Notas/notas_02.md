# Notas del notebook 02: preparación de los datos

Estas notas se concatenarán con las de los demás notebooks en `Notas/notas_proyecto.md`. Los conceptos del glosario que ya estaban en las notas del 01 (componente nodal, hora congestionada, nodos gemelos, ARI) no se repiten.

## Conceptos nuevos

| Concepto | Qué es |
|:--|:--|
| Contrato de datos | Lista de archivos de `data/procesados/` y `resultados/`, con sus columnas y tipos, que las tres personas del equipo acordaron en el plan del proyecto. Nadie cambia un archivo del contrato sin avisar a las otras dos. |
| Parquet particionado | Formato columnar comprimido guardado como una carpeta por valor de una columna (aquí, `mes=8`, `mes=9`, `mes=10`). Permite leer solo los meses y las columnas que se necesitan. |
| Clase de gemelos | Grupo de nodos unidos por cadenas de pares con correlación de la componente nodal de al menos 0.999 (componentes conexas). Se nombran `c000`, `c001`, … de la más grande a la más pequeña. |
| Representante | Nodo que habla por su clase: el de mayor tensión y, si hay empate, el primero por clave. Los grafos y las canastas usan solo representantes. |
| Encadenamiento | Efecto de las componentes conexas por el cual A y C quedan en la misma clase porque A se parece a B y B a C, aunque A y C no se parezcan. Por eso no se usan umbrales menores a 0.999. |
| Enlace completo | Agrupamiento jerárquico que solo une grupos si todos sus pares superan el umbral. No encadena, pero fragmenta: con 0.999 da 697 clases en vez de 414. |
| Canasta de co-congestión | Conjunto de ítems de una hora. Hay una por hora (2,208). |
| Ítem | Pareja (clase, signo), escrita `c012+` o `c012-`, según el signo de la congestión del representante. |
| Percentil propio | Percentil de $\lvert C \rvert$ calculado con las 2,208 horas de cada representante. Un ítem entra a la canasta si $\lvert C \rvert$ es mayor o igual que su percentil 90 propio y que 10 \$/MWh. |
| Soporte | Fracción de canastas que contienen un ítem o un conjunto de ítems. |
| Spread diario | Promedio del PML en las 4 horas más caras de un día menos el promedio en las 4 más baratas. Es lo que ganaría una batería de 4 horas con un ciclo diario y sin pérdidas. |
| Perfil horario | Media de la componente nodal de un nodo en cada una de las 24 horas del día. |
| Saturación aproximada (atlas) | MW instalados ÷ (MVA de transformación × 0.9) de una división o región del atlas. Mayor que 1: más generación que transformación en 230 y 400 kV (zona que tiende a exportar); cercana a 0: centro de carga. Indicador grueso. |

---

## 02_preparacion_datos.ipynb

Notebook: [`notebooks/02_preparacion_datos.ipynb`](../notebooks/02_preparacion_datos.ipynb). Funciones compartidas en [`src/utils_energia.py`](../src/utils_energia.py). Figuras en `figuras/prep/` y tablas en `resultados/prep_*.csv`. Tarda unos 3 minutos en ejecutarse.

### Qué se hace

Es la Fase 1 del plan. Lee los seis CSV de precios y el catálogo de octubre una sola vez y deja en `data/procesados/` los archivos del contrato de datos: los precios en Parquet, el catálogo con marcas de calidad, tres matrices hora por nodo, las clases de nodos gemelos, las canastas de co-congestión y una tabla de atributos por nodo con coordenadas. Al final verifica que cada archivo cumpla el contrato y pese menos de 100 MB. Los demás notebooks leen estos archivos con las funciones `ue.leer_*` de `src/utils_energia.py`.

### Glosario de atributos de los archivos producidos

#### `precios.parquet` (carpeta particionada por mes)

| Atributo | Qué es |
|:--|:--|
| `tiempo` | Fecha y hora de inicio (la hora 1 del CENACE es 00:00). |
| `nodo` | Clave del NodoP, como categoría. |
| `pml`, `energia`, `perdidas`, `congestion` | Precio y componentes en \$/MWh, en `float32`. |
| `nodal` | Pérdidas más congestión, en `float32`. |
| `mes` | 8, 9 o 10. Al leer con pyarrow llega como categoría; `ue.leer_precios` lo devuelve como entero. |
| `hora_dia` | Hora del CENACE, de 1 a 24. |

#### `catalogo.parquet`

Las 19 columnas del catálogo con los nombres cortos del notebook 01 (`sistema`, `ccr`, `zona_carga`, `clave`, `nombre`, `tension_kv`, …), más cuatro marcas:

| Atributo | Qué es |
|:--|:--|
| `no_aplica` | El nodo no tiene centro de control (9 interconexiones internacionales). |
| `rompe_jerarquia` | El nodo está en una zona de carga o región de transmisión cuyos demás nodos son de otro centro de control (2 nodos). |
| `con_precio` | El nodo aparece en los reportes de precios (2,459). |
| `completo` | El nodo tiene las 2,208 horas (2,457). |

#### `matriz_nodal.parquet`, `matriz_congestion.parquet`, `matriz_pml.parquet`

Índice `tiempo` (2,208 horas) y una columna por nodo completo (2,457), en `float32`, sin faltantes.

#### `clases_gemelos.csv`

| Atributo | Qué es |
|:--|:--|
| `nodo` | Clave del nodo (solo los 2,457 completos). |
| `clase` | `c000` a `c413`, de la más grande a la más pequeña. |
| `representante` | Clave del representante de la clase. |
| `es_representante` | Verdadero en exactamente un nodo por clase. |

#### `canastas.parquet`

| Atributo | Qué es |
|:--|:--|
| `tiempo` | Hora de la canasta. |
| `mes` | 8, 9 o 10. |
| `items` | Lista ordenada de ítems `c012+` / `c012-`; puede estar vacía. |

#### `atributos_nodos.csv`

Una fila por nodo con precio (2,459).

| Atributo | Qué es |
|:--|:--|
| `nodo`, `nombre`, `sistema`, `ccr`, `zona_carga`, `region_transmision`, `zona_distribucion`, `gerencia_distribucion`, `entidad`, `municipio`, `tension_kv` | Del catálogo. |
| `carga_directa`, `carga_indirecta`, `gen_directa`, `gen_indirecta` | Tipo de modelado, como booleanos. |
| `no_aplica`, `rompe_jerarquia`, `completo` | Marcas del catálogo. |
| `cvegeo`, `lat`, `lon`, `precision` | Clave INEGI del municipio y centroide municipal; vacíos en las 7 interconexiones con precio. |
| `clase`, `representante`, `es_representante` | Clase de gemelos; vacíos en los 2 nodos incompletos. |
| `horas` | Horas con precio. |
| `pml_medio`, `nodal_media` | Medias en \$/MWh. |
| `frecuencia_congestion` | Fracción de horas con $\lvert C \rvert \geq 10$. |
| `spread_medio`, `dias_spread` | Spread diario medio y número de días completos con que se calculó. |
| `perfil_h01` … `perfil_h24` | Perfil horario de la componente nodal. |
| `atlas_div_mw_<tecnología>` (13 columnas: `pv`, `wind`, `hydro`, `geo`, `nuc`, `cc`, `th`, `coal`, `tg`, `ci`, `cog`, `cegen`, `bat`) | MW instalados por tecnología en la división del atlas del nodo (por `gerencia_distribucion`). |
| `atlas_div_mw`, `atlas_div_mva`, `atlas_div_subestaciones_mva`, `atlas_div_pct_solar_eolica`, `atlas_div_saturacion` | MW totales, MVA de transformación, subestaciones con MVA > 0 que sostienen el valor, porcentaje solar y eólico, y saturación aproximada de la división. |
| `atlas_reg_mw`, `atlas_reg_mva`, `atlas_reg_subestaciones_mva`, `atlas_reg_pct_solar_eolica`, `atlas_reg_saturacion` | Lo mismo para la región del atlas (por `ccr`). Vacíos en los 7 nodos «No Aplica». |

### Qué se encontró

El Parquet ocupa 88 MB contra 347 MB de los CSV y se lee en 1.4 segundos contra 4.4; leer solo octubre con tres columnas toma 0.4 segundos. En memoria la tabla pasa de 282 a 174 MB, y el `float32` introduce un error máximo de 0.0203 \$/MWh, el mismo del redondeo original (Sección 1).

El catálogo marca 9 nodos sin centro de control, que son interconexiones internacionales, y 2 que rompen la jerarquía: Xicotepec (`02XIP-85`), único nodo de Oriental en la zona Centro Oriente, y Puerto Peñasco a 400 kV (`07CFP-400`), de Baja California pero en la región de transmisión Hermosillo y sin precio (Sección 2).

Con correlación de 0.999 y componentes conexas, los 2,457 nodos completos forman 414 clases, 234 de ellas de un solo nodo. La clase mayor tiene 175 nodos (Juárez y Chihuahua, con las interconexiones de El Paso) y el peor par dentro de una clase tiene una correlación de 0.899 (Monterrey). Con 0.99 la clase mayor tendría 1,111 nodos y un par con correlación de 0.087, por el encadenamiento. El enlace completo con 0.999 da 697 clases, con un ARI de 0.327 frente a las componentes; conservamos las componentes porque no juntan nodos distintos y porque son las del contrato. Las diez clases mayores reúnen el 38.2 % de los nodos y solo 7 clases cruzan centros de control (Sección 4).

Las canastas tienen una mediana de 1 ítem, una media de 41.4 y un máximo de 392, y el 47 % de las horas no tiene ninguno. Sin colapsar gemelos la media sería de 246 y el máximo de 2,308, y con todos los nodos congestionados la mediana sería de 826. La media sube de 5.1 en agosto a 43.6 en septiembre y 75.6 en octubre. Todas las clases tienen un percentil 90 de $\lvert C \rvert$ mayor que 10 \$/MWh, así que cada una aparece exactamente en 221 horas (10 %): el soporte de un ítem suelto no informa nada y la información está en los pares. De las 414 clases, 333 aparecen con ambos signos; las de Peninsular y Oriental aparecen solo con signo positivo (Sección 5).

Tienen coordenadas 2,452 de los 2,459 nodos con precio, en 806 municipios, con hasta 57 nodos en San Luis Potosí. De los 18 nombres de municipio que difieren de INEGI, 14 son variantes del mismo municipio y 4 son errores del catálogo (Valle de Santiago con el nombre de Coacalco) (Sección 6).

El spread diario medio va de 1,001 a 7,184 \$/MWh, con media de 2,016. Peninsular tiene una mediana de 4,026, casi el triple que Noroeste (1,477); los valores más altos son los tres nodos de Cozumel (Sección 7). Del atlas, agregado por división (con la división de cada subestación corregida a la mayoritaria de su zona), la saturación aproximada va de 0.04 o menos en el Valle de México, que importa casi toda su energía, a 2.28 en Golfo Centro y 2.18 en Sureste; por región, Noreste (1.46) es la más saturada del SIN y Occidental (0.77) la menos. Cada división con nodos de precio se sostiene en 11 a 37 subestaciones con MVA > 0 (Sección 7.3). Los ocho archivos cumplen el contrato y el más grande pesa 88 MB (Sección 8).

### Qué sigue

Para la Fase 2a (persona A): LSH y grafo kNN sobre los 414 representantes con `matriz_nodal.parquet`. Para la Fase 2b (persona B): itemsets frecuentes sobre `canastas.parquet`, con un soporte mínimo para pares por debajo del 10 %, porque cada ítem suelto tiene un soporte de alrededor de 10 % por construcción. Para la Fase 3: `spread_medio` y `matriz_pml.parquet` dan la utilidad de la batería, y la partición temporal debe tomar en cuenta que octubre tiene casi quince veces más ítems por canasta que agosto.

Pendiente de la Fase 1, fuera del corte mínimo: cambiar los imports del notebook 01 para que use `src/utils_energia.py`. Los atributos del atlas ya están en `atributos_nodos.csv` como 23 columnas nuevas con prefijo `atlas_` (Sección 7.3); las columnas del contrato no cambiaron. Si algún resultado de la Fase 2 depende de cómo se agrupan los gemelos, se puede regenerar `clases_gemelos.csv` con el enlace completo cambiando una línea de la Sección 4.2.
