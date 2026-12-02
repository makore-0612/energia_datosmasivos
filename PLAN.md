# PLAN.md — Proyecto final de Datos Masivos II: grafos y recomendación sobre los precios nodales del SEN

> Plan de trabajo para Claude Code. Repositorio: `makore-0612/energia_datosmasivos`.
> Equipo: Karen A. Castrillo, Nadia Ramos, Ángel J. Zamora (IIMAS, UNAM).
> Tiempo disponible: **un día**. Las fases van en orden de prioridad: si se acaba el tiempo, se corta por abajo, nunca por arriba.

---

## 0. Antes de escribir código

1. Lee completos `Notas/notas_proyecto.md` y `notebooks/01_exploracion_datos.ipynb`, sobre todo las Secciones 4, 8, 9 y 14. El EDA ya tomó decisiones que este plan da por buenas (Tabla 14.2 del notebook).
2. Usa `ejemplo_notebook.ipynb` como **plantilla de estilo** (encabezados, índice, glosarios por sección, numeración de tablas y figuras). No copies su contenido, que es de otro proyecto.
3. Verifica el entorno: Python, pandas, pyarrow, numpy, scipy, networkx, scikit-learn, matplotlib, seaborn y mlxtend. Al preparar el plan se comprobó que hay `pyspark` 4.1.2 y Java 21, y que `winutils.exe` y `hadoop.dll` están en `C:\hadoop\bin`, pero `HADOOP_HOME` no está definida: el notebook debe fijar `HADOOP_HOME=C:\hadoop` si no existe. **No instales Spark ni Java** en otra máquina donde falten; ver la Sección 5.

## 1. Lo que ya sabemos del EDA (no lo recalcules en cada notebook)

- **Precios:** 6 CSV quincenales del CENACE (MDA, SIN), del 1 de agosto al 31 de octubre de 2026. Tienen **7 líneas de metadatos** antes del encabezado y los nombres de columna traen espacios al inicio. Son 5,426,784 filas, 2,459 nodos y 2,208 horas, sin nulos ni duplicados.
- **PML = E + L + C**, con un error de redondeo máximo de 0.02. **E es idéntica para todos los nodos en cada hora**. Por eso toda la similitud entre nodos se mide con la **componente nodal = L + C**.
- **Nodos incompletos:** `03TLJ-230` y `03MPK-115` (altas recientes). Hay 9 nodos con "No Aplica" en la jerarquía.
- **Catálogo:** usar la versión del **23 de octubre de 2026**, que tiene 2 filas de encabezado. Jerarquía de referencia: CCR (7 en el SIN), región de transmisión (52 en todo el catálogo, 46 entre los nodos con precio) y zona de carga (108 en todo el catálogo, 102 entre los nodos con precio). La región de transmisión explica el 95 % de la variación de la componente nodal.
- **Congestión:** con |C| ≥ 10 $/MWh, el 72 % de las observaciones de octubre están congestionadas, contra el 26 % de agosto. **El periodo no es estacionario** y octubre es otro régimen.
- **Nodos gemelos:** con correlación de la componente nodal ≥ 0.999, los 2,457 nodos completos se reducen a **414 clases** (234 de un solo nodo; la mayor tiene 175 y su correlación mínima interna es 0.923). **No uses umbrales más bajos con componentes conexas:** el encadenamiento (A ~ B y B ~ C sin que A ~ C) junta nodos que no se parecen. Con 0.99 la clase mayor tiene 1,111 nodos y una correlación mínima interna de 0.087; con 0.995, 624 nodos y 0.494.
- **Coordenadas:** cada nodo se ubica en el centroide de su municipio (ver Fase 1, paso 8). No se busca la ubicación exacta de las subestaciones; queda como trabajo futuro con OpenStreetMap.
- **`atlas.json`:** no tiene coordenadas, se une débilmente por nombre (42 %) y bien por zona de distribución, división y región. Úsalo **solo** para atributos agregados: capacidad por región, mezcla tecnológica, MVA por zona o división y saturación. No construyas la red física.

### Medidas que justifican decisiones de diseño (calculadas al preparar este plan)

| Definición de canasta (una hora = una canasta) | Ítems por canasta: mediana | Media | Máximo |
|:--|--:|--:|--:|
| Nodos con \|C\| ≥ 10 | 826 | 1,255 | 2,459 |
| Nodos con \|C\| ≥ p90 propio **y** \|C\| ≥ 10 | 1 | 246 | 2,309 |
| Lo anterior, con signo y colapsado a las 414 clases de gemelos | 1 | 42 | 392 |

La primera definición hace inviable cualquier algoritmo de itemsets frecuentes. **Usa la tercera.** El spread diario (promedio de las 4 horas más caras menos el de las 4 más baratas del PML) va de 1,001 a 7,184 $/MWh por nodo, con una media de 2,016.

---

## 2. Convenciones del repositorio (obligatorias)

- **Idioma:** todo en español (markdown, comentarios, nombres de variables cuando sea natural, títulos de figuras).
- **Docstrings** en todas las funciones, con este formato exacto:
  ```python
  def funcion(x, k = 10):
      '''
      Función que <qué hace>

      inputs:
      --------
          x (numpy.ndarray): descripción
          k (int): descripción

      outputs:
      --------
          pandas.DataFrame: descripción
      '''
  ```
- **Estructura de cada notebook:** igual que el 01. Lleva celda de título con el estilo HTML existente (mismo color `#3D6FB0`, mismos autores y logo) e índice con anclas. La Sección 0 es la configuración (0.1 Bibliotecas, 0.2 Constantes, 0.3 Rutas y funciones de guardado, 0.4 Verificación del entorno). Cada sección empieza con el bloque `> Qué se hace:` / `> Qué se espera ver:` y lleva un glosario cuando introduce conceptos. Al final van las conclusiones y las referencias.
- **Tablas y figuras numeradas** por sección ("Tabla 3.2.", "Figura 4.1."). Las figuras se guardan en `figuras/<etapa>/` y las tablas en `resultados/<prefijo>_*.csv`. Prefijos: `prep_`, `sim_`, `cong_`, `rec_`, `res_`.
- **Paleta fija** `COLORES_CCR` del notebook 01: el color sigue a la entidad. `SEMILLA = 42`.
- **Código compartido** en `src/utils_energia.py`: lectura de precios y catálogo, `guardar`, `guardar_csv`, `normalizar`, paleta y constantes. Los notebooks lo importan con `sys.path.append('../src')`. **Refactoriza las funciones del 01 hacia ese módulo** sin cambiar su comportamiento.
- **Cada notebook se entrega ejecutado** (`python -m jupyter nbconvert --to notebook --execute --inplace`; en esta máquina `jupyter` no está en el PATH), con salidas visibles y sin errores.
- **Notas:** al terminar cada notebook, agrega su sección a `Notas/notas_proyecto.md` con el mismo formato que la del 01 (Qué se hace / Qué se encontró / Qué sigue) y amplía el glosario con los conceptos nuevos. Las cifras deben venir de las salidas ejecutadas, citando la sección donde se calcularon.
- **Cifras:** nunca escribas en markdown un número que no haya salido de una celda ejecutada.
- **Git:** commits pequeños por fase, con mensajes en español. GitHub rechaza archivos de más de 100 MB: revisa el tamaño de los Parquet y, si alguno lo excede, agrégalo a `.gitignore` y documenta cómo regenerarlo.

---

## 3. Fases

### Fase 1 — Procesamiento de datos · `notebooks/02_preparacion_datos.ipynb` · ~1.5 h · **imprescindible**

Objetivo: dejar los datos listos para que ningún notebook posterior vuelva a leer los CSV.

1. Lectura de los 6 CSV (`skiprows = 7`), con columnas renombradas como en el 01. Tipos compactos: `float32` para los precios y `category` para la clave del nodo. Agrega `tiempo` (fecha + hora − 1), `nodal = L + C`, `mes` e `hora_dia`.
2. Guarda `data/procesados/precios.parquet` particionado por `mes`. Reporta en una tabla el tamaño en CSV frente a Parquet y los tiempos de lectura de cada formato.
3. Catálogo de octubre limpio en `data/procesados/catalogo.parquet`. Marca los 9 nodos "No Aplica" y los 2 que rompen la jerarquía (EDA, Sección 3.3).
4. **Matrices nodo × hora** (2,457 nodos completos × 2,208 horas) de `nodal`, `congestion` y `pml`, en `data/procesados/matriz_*.parquet` o `.npz`.
5. **Clases de gemelos:** componentes conexas del grafo con correlación de la componente nodal ≥ 0.999. Elige como representante de cada clase el nodo de mayor tensión y, si hay empate, el primero por clave. Guarda la tabla `nodo → clase → representante`. La tabla de sensibilidad (umbrales 0.99, 0.995 y 0.999) reporta, además del número de clases, los nodos aislados, el tamaño de la clase mayor y la correlación mínima dentro de cada clase, para que se vea el encadenamiento de los umbrales bajos (Sección 1). Compara también con un agrupamiento jerárquico de enlace completo cortado en 1 − 0.999, que garantiza que todos los pares de una clase cumplan el umbral; si el número de clases cambia poco, quédate con las componentes conexas y documéntalo.
6. **Canastas de co-congestión:** un ítem es `(clase, signo)` cuando |C| del representante es ≥ a su p90 **y** ≥ 10 $/MWh. Guárdalas como lista por hora en `data/procesados/canastas.parquet`, con columnas `tiempo`, `mes` e `items`. Incluye una tabla de tamaños de canasta por mes y la sensibilidad a p80, p90 y p95.
7. Tabla de atributos por nodo para fases posteriores: jerarquía del catálogo, tensión, tipo de modelado, frecuencia de congestión, componente nodal media, perfil horario medio (24 valores) y spread diario medio. Agrega atributos del atlas **por zona de distribución o división** (MVA y MW por tecnología) usando la tabla de equivalencias de zonas de la Sección 11.1 del EDA. La saturación = MW ÷ (MVA × 0.9) solo se calcula **por división o por región**, nunca por zona: las subestaciones del atlas son solo de 230 y 400 kV, 174 tienen 0 MVA y el 8.5 % tiene una división incoherente con su zona. Reporta junto a cada valor cuántas subestaciones con MVA > 0 lo sostienen y trátalo como indicador aproximado.

8. **Coordenadas (ya resuelto, solo integrar):** `scripts/coordenadas_municipales.py` asigna a cada NodoP el centroide de su municipio, uniendo por clave INEGI con el Marco Geoestadístico INEGI 2020 (copia GeoJSON de `PhantomInsights/mexico-geojson`). Son coordenadas reales de centroides municipales, no sintéticas: aproximan la ubicación del nodo, no la de su subestación. El script necesita `shapely` y el GeoJSON externo; el README debe explicar cómo regenerarlo. Los archivos `data/procesados/nodos_coordenadas.csv` y `municipios_centroides.csv` ya vienen en el repo. En el notebook:
   - Léelos y une las coordenadas a la tabla de atributos.
   - Documenta que la precisión es `centroide_municipal`: 2,452 de los 2,459 nodos con precio caen en 806 municipios, hasta 57 nodos por municipio (San Luis Potosí).
   - Documenta que los 9 nodos "No Aplica" son **interconexiones internacionales** (Imperial Valley, Otay Mesa, Eagle Pass, Laredo, Belice, Los Brillantes, etc.) y por eso no tienen municipio.
   - Documenta que en 18 nodos el nombre de municipio del catálogo no coincide con el de INEGI, y que se respeta la clave. En 14 es solo una variante del nombre: "Heroica Ciudad de Juchitán de Zaragoza" (4), "Playa del Carmen" frente a Solidaridad (9) y "Apaceo el Grande" (1). Solo 4 son errores reales del catálogo: nodos de Valle de Santiago (prefijo 03, Occidental) que aparecen con el nombre "Coacalco de Berriozábal".
   - Agrega una figura de control: mapa de nodos coloreado por CCR.

   Con esto, las Fases 2a y 2b agregan un mapa de comunidades y una curva de correlación de la componente nodal contra la distancia entre centroides (usa la distancia haversine y excluye los pares del mismo municipio).

**Corte mínimo:** pasos 1, 2, 4, 5, 6 y 8.

### Fase 2a — Grafo de similitud de precios · `notebooks/03_grafo_similitud.ipynb` · ~2.5 h · **imprescindible**

Pregunta: ¿qué nodos tienen precios parecidos y las comunidades resultantes coinciden con la jerarquía del CENACE?

1. **LSH implementado a mano** con hiperplanos aleatorios (firmas de signo), en bandas y filas, sobre las series de la componente nodal estandarizadas (z-score). Explica en markdown por qué la similitud coseno de series estandarizadas es la correlación de Pearson.
2. **Exacto frente a LSH:** calcula los k = 10 vecinos exactos con la matriz de correlaciones completa (cabe en memoria) y compáralos con LSH. Reporta recall@10, número de pares candidatos y tiempo, para varias combinaciones de bandas y filas. Incluye la curva S teórica contra la observada. Este es el argumento de "datos masivos": el método exacto escala como O(n²) y LSH no. Extrapola con una tabla el costo de ambos para un año completo y para todos los nodos del SEN.
3. **Grafo kNN** (k = 10, simetrizado, con la correlación como peso) sobre los representantes de las clases de gemelos. Guarda la lista de aristas en `resultados/sim_aristas.csv`.
4. **PageRank implementado a mano** (iteración de potencia con teletransporte β = 0.85 y manejo de nodos colgantes), validado contra `networkx.pagerank` con su error máximo. En el texto, interprétalo como "nodo representativo de su patrón de precio", no como criticidad física.
5. **Comunidades:** Louvain (`networkx.community.louvain_communities`, semilla fija) y propagación de etiquetas. Compáralas con CCR, región de transmisión y zona de carga mediante ARI y NMI. Incluye una tabla de contingencia comunidad × CCR y la lista de las comunidades que **parten** un CCR o que **unen** varios, con su componente nodal media.
6. **Estabilidad temporal:** repite 3 a 5 por mes (agosto, septiembre y octubre) y mide el ARI entre las particiones de meses distintos.
7. **Figuras:** distribución de grados, el grafo dibujado con un layout de fuerzas y coloreado por comunidad y por CCR (dos paneles), y el perfil horario medio de cada comunidad.

**Corte mínimo:** pasos 1, 2, 3, 4 y 5 con agosto a octubre juntos.

### Fase 2b — Grafo de co-congestión · `notebooks/04_co_congestion.ipynb` · ~2.5 h · **imprescindible**

Pregunta: ¿qué nodos se congestionan juntos y forman corredores o bloques que se saturan a la vez?

1. Carga las canastas de la Fase 1. Haz un resumen: canastas vacías, tamaño por mes y ítems más frecuentes.
2. **PCY implementado a mano** para los pares frecuentes, con tabla hash, bitmap y segundo paso. Reporta los buckets frecuentes y los pares candidatos eliminados frente a A-Priori.
3. **SON implementado a mano**, con las canastas partidas en fragmentos (por ejemplo, por semana) y A-Priori local en cada uno. Verifica que da los mismos itemsets que el cálculo global.
4. **FP-Growth** para itemsets de tamaño ≤ 4. Usa `mlxtend.frequent_patterns.fpgrowth` si está instalado; si no, impleméntalo. Varía el soporte mínimo y reporta tiempos.
5. **Reglas de asociación** con soporte, confianza y **lift**. Muestra las 20 reglas con mayor lift, traducidas a zona de carga y CCR, y señala las que mezclan signos: "cuando X se congestiona caro, Y se congestiona barato" es la huella de una restricción entre las dos zonas.
6. **Grafo de co-congestión:** los vértices son ítems `(clase, signo)` y las aristas, pares frecuentes, con peso igual al lift (filtra lift > 1). Calcula grado ponderado, PageRank (reutiliza la implementación de la Fase 2a) y comunidades. Estos son los candidatos a "nodos críticos".
7. **Comparación con el atlas:** agrega la centralidad por zona de distribución o división y calcula la correlación de Spearman con la saturación y los MVA del atlas. Es una validación externa; si la correlación es débil, se reporta igual.
8. **Comparación entre meses:** compara los itemsets y comunidades de agosto, septiembre y octubre. Explica cuáles corredores aparecen solo en octubre.

**Corte mínimo:** pasos 1, 2, 4, 5 y 6.

### Fase 3 — Sistema de recomendación · `notebooks/05_recomendacion.ipynb` · ~2 h · **si hay tiempo tras la Fase 2**

Planteamiento, que es el segundo de la Sección 14.2 del EDA: recomendación basada en contenido de **dónde ubicar un proyecto**.

- **Usuario:** un perfil horario de 24 pesos. Define al menos estos: `bateria_4h` (carga en las 4 horas más baratas y descarga en las 4 más caras de cada día), `solar` (curva típica de 7 a 19 h), `eolica_nocturna` y `carga_industrial_plana`.
- **Ítem:** el representante de cada clase de gemelos.
- **Utilidad:** el ingreso o costo que el perfil habría capturado en el nodo. Para la batería, es el spread diario.
- **Modelo:** k-NN regresión sobre un embedding de cada nodo, entrenado con agosto y septiembre. El embedding se obtiene por SVD o PCA de los perfiles horarios de la componente nodal, más atributos del grafo (comunidad y PageRank de las Fases 2a y 2b).
- **Evaluación con partición temporal:** entrena con agosto y septiembre y evalúa con octubre usando NDCG@10, Precision@10 y Spearman entre el ranking predicho y el observado.
- **Baselines:** azar, la media histórica del nodo ("popularidad") y la media de su CCR.
- **Diversidad:** variante con un máximo de un nodo por comunidad en el top-10 (estilo MMR). Reporta cuánto NDCG se pierde a cambio de cuánta cobertura de comunidades se gana.
- **Ítem-ítem:** función `nodos_parecidos(clave, k)` que use el grafo de la Fase 2a.

Discute en markdown que octubre es otro régimen: un mal resultado en la prueba también es un hallazgo.

**Corte mínimo:** solo `bateria_4h`, con el baseline de popularidad y k-NN.

### Fase 4 — Notebook de resumen · `notebooks/06_resumen.ipynb` · ~45 min · **imprescindible**

- **No recalcula nada pesado:** solo lee `resultados/*.csv` y muestra las figuras ya guardadas.
- **Contenido:** una sección por notebook (02 a 05) con el objetivo, los métodos, 2 o 3 tablas o figuras clave y los hallazgos en prosa. Después, una sección de conclusiones globales y otra de limitaciones: sin red física, solo 3 meses, octubre no estacionario y atlas sin documentación.
- Al final, una **tabla de trazabilidad** que liste cada afirmación con el notebook, la sección y el archivo de resultados de donde sale. Esta tabla alimenta la presentación y el reporte.

### Fase 5 — Presentación · se detallará después · **no empezar sin instrucciones**

- Mientras tanto, solo crea `presentacion/figuras_clave.md` con una lista de las 8 a 10 figuras y tablas candidatas (ruta, mensaje en una línea y diapositiva sugerida).
- Asegúrate de que esas figuras existan a 150 dpi con fondo blanco y letra legible a tamaño de diapositiva.

### Fase 6 — Reporte · `reporte/` · ~1.5 h

- **Formato:** LaTeX con la plantilla del usuario: `article` 12pt (oneside, geqno), babel en español con `\decimalpoint`, estilo listings `mystyle`, portada UNAM/IIMAS con el escudo `Escudo-UNAM-escalable.svg.png` en `wrapfigure`, alumnos, asignatura (Datos Masivos II) y semestre, `\justifying` y una regla de 15 cm al cierre. **Pide al usuario el archivo de la plantilla y la imagen del escudo** si no están en el repo; no inventes la portada.
- **Secciones:** Introducción y justificación (pobreza energética, Plan de Fortalecimiento SEN 2025-2030 e inversión en baterías 2027-2030, por qué la congestión importa), Objetivo (general y específicos), Datos, Metodología (preparación, LSH, PageRank, comunidades, PCY/SON/FP-Growth y recomendación), Resultados, Conclusiones, Limitaciones y trabajo futuro (red física con OSM, capa social con CONAPO e INEGI, un año completo) y Referencias (reutiliza las del 01).
- **Extensión:** 8 a 12 páginas. Todas las cifras deben salir de la tabla de trazabilidad de la Fase 4.

### Fase 7 — Deployment en React · `web/` · **solo si sobra tiempo**

- Sitio estático hecho con Vite + React, desplegado en GitHub Pages (`base: '/energia_datosmasivos/'`).
- **Datos:** un script `scripts/exportar_web.py` genera JSON livianos en `web/public/data/` (aristas, nodos con atributos, comunidades, reglas top y rankings del recomendador).
- **Vistas:**
  1. Grafo de similitud interactivo con `react-force-graph-2d`, coloreado por comunidad o CCR, con búsqueda por clave de nodo.
  2. Tabla de reglas de co-congestión.
  3. Recomendador: el usuario elige un perfil y ve el top-10 con la opción de diversificar.
- Sin backend.

---

## 4. Estructura final esperada

```
data/procesados/            precios.parquet, catalogo.parquet, matriz_*.parquet|npz, clases_gemelos.csv, canastas.parquet,
                            nodos_coordenadas.csv, municipios_centroides.csv (ya incluidos)
scripts/coordenadas_municipales.py   (ya incluido)
src/utils_energia.py
notebooks/01_exploracion_datos.ipynb   (existe; solo cambiar imports si se refactoriza)
notebooks/02_preparacion_datos.ipynb
notebooks/03_grafo_similitud.ipynb
notebooks/04_co_congestion.ipynb
notebooks/05_recomendacion.ipynb
notebooks/06_resumen.ipynb
figuras/{eda,prep,sim,cong,rec}/
resultados/{eda,prep,sim,cong,rec,res}_*.csv
Notas/notas_proyecto.md     (una sección por notebook)
presentacion/figuras_clave.md
reporte/                     main.tex + figuras
web/                         (opcional)
requirements.txt             (crear con las versiones usadas)
README.md                    (descripción, estructura, cómo reproducir en orden)
```

## 5. Reglas de trabajo para Claude Code

- Sigue el orden de las fases. Al terminar cada una: ejecuta el notebook completo, actualiza las notas, haz commit y escribe un resumen de 3 a 5 líneas con las cifras principales antes de seguir.
- Si un algoritmo tarda más de ~5 minutos en ejecutarse, reduce el problema (soporte mínimo mayor, menos bandas, solo representantes) y documenta la decisión. No dejes celdas que tarden más de eso.
- **Implementaciones propias** (LSH, PageRank, PCY y SON) siempre acompañadas de su validación contra una referencia (cálculo exacto, networkx o mlxtend). Ese es el valor del curso.
- **Spark:** si `pyspark` y Java ya están instalados, agrega al final de los notebooks 03 y 04 una sección opcional que repita LSH (`BucketedRandomProjectionLSH` sobre series estandarizadas con desviación estándar poblacional, cuya distancia euclidiana **al cuadrado** es 2n(1 − ρ); el umbral que recibe Spark es la distancia sin elevar, √(2n(1 − ρ))) y FP-Growth (`pyspark.ml.fpm.FPGrowth`) en modo local, y que compare los resultados. Si no están instalados, omite esa sección y menciónalo en las limitaciones.
- No borres ni modifiques nada en `data/precios/`, `data/nodos/` ni `data/atlas.json`.
- No uses los puntos de `Z` del atlas ni las divisiones de `H` sin corregirlas (EDA, Sección 10.7).
- Ante una decisión de diseño no cubierta aquí, elige la opción más simple que respete la Sección 1, documéntala en el notebook y continúa.

---


## 6. Reparto en paralelo (tres personas, cada una con su sesión de Claude Code)

La única dependencia dura es la Fase 1. Para no esperarla, se fija desde ahora un **contrato de datos**: mientras la Fase 1 corre, cada quien programa contra él o escribe lo que no depende de datos. Al recibir este plan, Claude Code debe preguntar **quién eres (A, B o C)** y trabajar solo en los archivos de esa persona.

### Contrato de datos (nadie lo cambia sin avisar a los otros dos)

| Archivo | Contenido |
|:--|:--|
| `data/procesados/precios.parquet` | `tiempo` (datetime), `nodo` (category), `pml`, `energia`, `perdidas`, `congestion`, `nodal` (float32), `mes` (int) y `hora_dia` (1–24). Particionado por `mes`; al leerlo, pyarrow devuelve `mes` como categoría y hay que convertirlo a `int` (la función de lectura de `src/utils_energia.py` lo hace). |
| `data/procesados/matriz_nodal.parquet` | Índice `tiempo` (2,208 horas) y una columna por nodo completo (2,457). Hay matrices iguales para `congestion` y `pml`. |
| `data/procesados/clases_gemelos.csv` | `nodo`, `clase` (texto `c000`…), `representante` (clave del nodo) y `es_representante` (bool). |
| `data/procesados/canastas.parquet` | `tiempo`, `mes` e `items` (lista de textos `"c012+"` / `"c012-"`: clase y signo de la congestión). |
| `data/procesados/atributos_nodos.csv` | Una fila por nodo, con la jerarquía del catálogo, la tensión, `lat`, `lon`, la frecuencia de congestión (total, `frecuencia_congestion_pos` con C ≥ 10 y `frecuencia_congestion_neg` con C ≤ −10), el spread medio y 24 columnas `perfil_h01`…`perfil_h24`. |
| `data/procesados/nodos_coordenadas.csv` | Ya existe (ver la Fase 1, paso 8). |
| `resultados/sim_nodos.csv` (lo produce A) | `nodo`, `comunidad_sim`, `pagerank_sim` y `grado_sim`. |
| `resultados/sim_aristas.csv` (lo produce A) | `origen`, `destino` y `peso` (correlación). |
| `resultados/cong_items.csv` (lo produce B) | `item`, `clase`, `signo`, `comunidad_cong`, `pagerank_cong` y `grado_pond_cong`. |
| `resultados/cong_reglas.csv` (lo produce B) | `antecedente`, `consecuente`, `soporte`, `confianza` y `lift`. |
| `resultados/rec_ranking.csv` (lo produce A) | `perfil`, `nodo`, `utilidad_predicha`, `utilidad_real` y `rank`. |

Mientras un archivo de `resultados/` no exista, C trabaja con una **versión falsa de la misma forma**, que genera en `web/public/data/_mock/` y nunca se sube como dato real.

### Persona A (Ángel): datos y similitud → recomendación → resumen

1. **Fase 1 mínima (~1 h):** pasos 1, 2, 4, 5, 6 y 8, con salidas exactamente como dice el contrato. **Push inmediato**, porque desbloquea a B. Los pasos 3 y 7 y las tablas de sensibilidad se completan después.
2. `src/utils_energia.py`, del que A es dueño. B y C lo importan pero no lo editan; si necesitan algo, lo piden.
3. `src/algoritmos_similitud.py` (LSH con hiperplanos aleatorios y PageRank por iteración de potencia, con sus pruebas) y luego `notebooks/03_grafo_similitud.ipynb`.
4. `notebooks/05_recomendacion.ipynb`. Puede empezar con los baselines; los atributos de `cong_items.csv` se agregan cuando estén.
5. `notebooks/06_resumen.ipynb`, con la tabla de trazabilidad que C necesita para el reporte.

### Persona B (compañera): itemsets frecuentes y co-congestión

1. **Sin datos, desde ya (~1.5 h):** `src/algoritmos_frecuentes.py` con A-Priori, PCY (hash + bitmap), SON (por fragmentos) y reglas de asociación (soporte, confianza y lift). Pruébalos en `tests/test_frecuentes.py` con un ejemplo de juguete cuya respuesta se conozca (*Mining of Massive Datasets*, cap. 6) y contra `mlxtend` si está instalado.
2. **Cuando A haga push de la Fase 1:** `notebooks/04_co_congestion.ipynb` completo, que entrega `cong_items.csv` y `cong_reglas.csv`. Para PageRank importa el de `src/algoritmos_similitud.py`; si aún no existe, usa `networkx.pagerank` y lo cambia después.
3. **Al terminar:** escribe en `reporte/secciones/resultados_cong.tex` sus resultados (texto, 2–3 figuras y 1–2 tablas). C lo integra al reporte.
4. **Si le sobra tiempo:** las tablas de sensibilidad del 04 (umbral p80/p90/p95 y comparación entre meses).

### Persona C: reporte, presentación y web

1. **Reporte, desde ya, sin depender de datos:** monta `reporte/` con la plantilla LaTeX del usuario (pídela si no está en el repo), con `main.tex` y un archivo por sección en `reporte/secciones/`. Escribe:
   - Introducción y justificación: pobreza energética, Plan de Fortalecimiento SEN 2025–2030 y baterías 2027–2030, qué es un PML y por qué importa la congestión.
   - Objetivo general y específicos.
   - Datos, a partir de `Notas/notas_proyecto.md` y el EDA: inventario, calidad y decisiones de preparación.
   - Metodología teórica de LSH, PageRank, Louvain, A-Priori, PCY, SON, FP-Growth, recomendación basada en contenido y métricas (ARI, NMI, NDCG). Cita *Mining of Massive Datasets* y Aggarwal.
   - Resultados y Conclusiones quedan como esqueleto con `% TODO`.
2. **Figuras del EDA para el reporte y la presentación:** elige de `figuras/eda/` las que cuentan el contexto (gradiente norte-sur, congestión por hora, componente de energía común) y redacta sus pies.
3. **Web (Fase 7), adelantada:** como ya están el contrato y las coordenadas, puede construir la app de Vite + React con datos falsos de la misma forma:
   - un mapa de nodos (`react-leaflet` sobre `nodos_coordenadas.csv`, coloreado por CCR o comunidad);
   - el grafo de similitud (`react-force-graph-2d`);
   - una tabla de reglas de co-congestión;
   - la vista del recomendador.
   
   Agrega `scripts/exportar_web.py`, que convierte los CSV reales de `resultados/` a JSON en `web/public/data/`. Cuando A y B suban resultados, solo se ejecuta el script. Despliegue en GitHub Pages.
4. **Integración final:** junta en el reporte los resultados de A (desde la tabla de trazabilidad del `06_resumen`) y de B (`resultados_cong.tex`), compila el PDF y revisa que cada cifra tenga su fuente.
5. **Presentación:** el esqueleto de diapositivas y la lista de figuras (`presentacion/figuras_clave.md`) se preparan cuando el usuario dé las instrucciones de la Fase 5.

### Orden aproximado

| Bloque | A | B | C |
|:--|:--|:--|:--|
| 1 (~1–1.5 h) | Fase 1 mínima → push | `algoritmos_frecuentes.py` + pruebas | Plantilla y secciones teóricas del reporte |
| 2 (~2.5 h) | Notebook 03 | Notebook 04 | Web con datos falsos + figuras del EDA |
| 3 (~2 h) | Notebook 05 | Resultados de co-congestión para el reporte + sensibilidad | Exportar datos reales a la web y desplegar |
| 4 (~1 h) | Notebook 06 + tabla de trazabilidad | Revisión del 06 | Integración y compilación del reporte |
| 5 | Presentación entre los tres | | |

### Reglas para no pisarse en git

- **Una rama por persona** (`a/...`, `b/...`, `c/...`), con merge a `main` al terminar cada entregable. **Nunca dos personas en el mismo `.ipynb`**: los conflictos en notebooks son casi imposibles de resolver.
- **Propiedad de archivos:**
  - A: `02`, `03`, `05`, `06`, `src/utils_energia.py` y `src/algoritmos_similitud.py`.
  - B: `04`, `src/algoritmos_frecuentes.py`, `tests/test_frecuentes.py` y `reporte/secciones/resultados_cong.tex`.
  - C: el resto de `reporte/`, `presentacion/`, `web/` y `scripts/exportar_web.py`.
- **Notas:** cada quien escribe en su propio archivo (`Notas/notas_02.md`, `notas_03.md`, …; C en `notas_web.md`). Al final se concatenan en `Notas/notas_proyecto.md` en el orden de los notebooks, uniendo los glosarios sin duplicar.
- **`data/procesados/`** solo lo escribe la Fase 1 (A). Si alguien lo necesita antes del push, lo regenera localmente ejecutando el 02, pero no lo sube.
- **`resultados/` y `figuras/`** usan prefijos y carpetas propios (`sim_`, `cong_`, `rec_`), así que no chocan.
