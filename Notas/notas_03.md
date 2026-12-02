# Notas del notebook 03: grafo de similitud de precios

Estas notas se concatenarán con las de los demás notebooks en `Notas/notas_proyecto.md`. Los conceptos que ya están en las notas del 01 y del 02 no se repiten.

## Conceptos nuevos

| Concepto | Qué es |
|:--|:--|
| Serie estandarizada | Serie menos su media, entre su desviación estándar. Entre series estandarizadas, la similitud coseno es exactamente la correlación de Pearson, y la distancia euclidiana al cuadrado es $2T(1 - \rho)$. |
| LSH con hiperplanos aleatorios | Método para encontrar pares parecidos sin comparar todos: cada serie recibe una firma de bits según de qué lado queda de hiperplanos aleatorios, y solo se comparan las series que coinciden en alguna banda de la firma. |
| Bandas y filas | La firma de $b \cdot r$ bits se parte en $b$ bandas de $r$ bits. Un par es candidato si coincide en todos los bits de al menos una banda. |
| Curva S | Probabilidad de que un par sea candidato según su correlación: $1 - (1 - s^r)^b$, con $s = 1 - \arccos(\rho)/\pi$. |
| recall@10 | Fracción de los 10 vecinos exactos de un nodo que LSH también encuentra, promediada sobre los nodos. |
| Grafo kNN | Grafo en el que cada vértice se une con sus $k$ vecinos más parecidos. Simetrizado: hay arista si cualquiera de los dos está entre los vecinos del otro. |
| PageRank | Probabilidad estacionaria de un paseo aleatorio que sigue aristas con probabilidad 0.85 y salta al azar con probabilidad 0.15. En un grafo de similitud indica qué tan representativo es un nodo de su patrón de precio, no qué tan crítico es para la red. |
| Modularidad | Qué tanto peso de aristas queda dentro de las comunidades frente a lo esperado al azar. Por encima de 0.3 indica una estructura clara. |
| Louvain | Algoritmo de comunidades que maximiza la modularidad. |
| Propagación de etiquetas | Algoritmo de comunidades en el que cada vértice adopta la etiqueta más común entre sus vecinos. |
| NMI | Información mutua normalizada entre dos particiones, de 0 a 1. Penaliza menos que el ARI que una partición sea más fina que la otra. |

---

## 03_grafo_similitud.ipynb

Notebook: [`notebooks/03_grafo_similitud.ipynb`](../notebooks/03_grafo_similitud.ipynb). Implementaciones propias en [`src/algoritmos_similitud.py`](../src/algoritmos_similitud.py), con sus pruebas en [`tests/test_similitud.py`](../tests/test_similitud.py) (se ejecutan con `python tests/test_similitud.py`). Figuras en `figuras/sim/` y tablas en `resultados/sim_*.csv`. Tarda alrededor de un minuto y medio, incluida la sección de Spark.

### Qué se hace

Es la Fase 2a del plan. Encuentra los vecinos más cercanos de cada nodo por la correlación de su componente nodal, primero de forma exacta y luego con LSH implementado a mano, y estima cómo escala cada método. Después construye el grafo de los 10 vecinos más cercanos entre los 414 representantes de las clases de gemelos, calcula PageRank con una implementación propia validada contra networkx, busca comunidades con Louvain y con propagación de etiquetas, y las compara con la jerarquía del CENACE. Cierra con la estabilidad de las comunidades entre meses, la relación entre correlación y distancia, y una repetición opcional de LSH con Spark.

### Archivos producidos

| Archivo | Contenido |
|:--|:--|
| `resultados/sim_nodos.csv` | Una fila por nodo completo (2,457): `nodo`, `comunidad_sim` (Louvain, 0 es la que tiene más nodos), `pagerank_sim`, `grado_sim` y `representante`. Cada nodo hereda los valores de su representante. |
| `resultados/sim_aristas.csv` | Las 2,664 aristas del grafo de representantes: `origen`, `destino` y `peso` (correlación). |
| `resultados/sim_comunidades.csv` | Una fila por comunidad: nodos, componente nodal media, spread medio, centro de control principal y zona de carga principal. |
| `resultados/sim_lsh_configuraciones.csv`, `sim_extrapolacion.csv`, `sim_comunidades_metodos.csv`, `sim_contingencia_ccr.csv`, `sim_estabilidad_meses.csv`, `sim_correlacion_distancia.csv` | Tablas de las Secciones 2, 5, 6 y 7. |

### Qué se encontró

La correlación calculada como $Z Z^\top / T$ con series estandarizadas coincide con la de `numpy` hasta el redondeo, y la matriz completa de los 2,457 nodos se calcula en 0.19 segundos y ocupa 48 MB (Sección 1).

LSH se comporta como predice la teoría. Con 24 filas y 16 bandas (384 bits) propone el 9.6 % de los pares y recupera el 98 % de los vecinos exactos; con 8 filas y 20 bandas propone el 48.6 % y recupera el 99.9 %; con 48 filas y 16 bandas propone el 3.6 % y recupera el 93.9 %. La curva S observada sigue a la teórica con un error absoluto medio de 0.005. A esta escala el método exacto es más rápido (0.19 s contra 4.0 s), porque es una sola multiplicación de matrices; la ventaja de LSH aparece al crecer: con 100,000 nodos la matriz exacta ocuparía 80 GB y LSH haría unas 19 veces menos operaciones (Sección 2).

El grafo kNN de los 414 representantes es conexo, con 2,664 aristas, grados entre 10 y 24 y un coeficiente de agrupamiento de 0.62. El PageRank propio converge en 114 iteraciones y difiere de networkx en $1.5 \times 10^{-13}$. Está muy concentrado (el máximo es 1.7 veces el uniforme) y es casi proporcional al grado (Spearman de 0.95); los primeros lugares son nodos de transición entre regiones, como Los Húmeros, Cementos Apaxco y Ramos Arizpe (Secciones 3 y 4).

Louvain encuentra 13 comunidades con modularidad de 0.82 y la propagación de etiquetas 24 con 0.75. Louvain se parece más a los centros de control (ARI de 0.45, NMI de 0.69) y la propagación de etiquetas a las regiones de transmisión (ARI de 0.44, NMI de 0.75); ninguna se parece a las zonas de carga. Las comunidades son regiones geográficas continuas, aunque el método solo vio precios: el sureste caro une a Oriental con la península (548 nodos, componente nodal media de 660 \$/MWh), el norte exportador une a Noroeste con Norte (352 nodos, −238), el centro une a Central con Guerrero, Morelos y partes de Puebla y Tlaxcala, y Occidental se parte en cinco bloques del Bajío con precios cercanos a la referencia. Peninsular es el único centro que queda casi entero en una comunidad. El sureste se encarece de noche (unos 1,390 \$/MWh a las 23 horas) y el norte se abarata a media tarde (−640 entre las 17 y las 18 horas) (Sección 5).

Las comunidades cambian parcialmente entre meses: cada mes da entre 11 y 12, con un ARI de 0.47 a 0.60 entre meses. La estructura gruesa se mantiene y los bloques de Occidental y Noreste se reacomodan (Sección 6).

La correlación cae con la distancia entre centroides municipales (Spearman de −0.69 sobre casi tres millones de pares): es de 0.98 en la mediana a menos de 100 km, de 0.29 entre 500 y 1,000 km y negativa a más de 1,500 km. A igual distancia, los nodos del mismo centro de control se parecen más (Sección 7).

Spark (versión 4.1.2, modo local) arranca en 5.7 segundos y su `BucketedRandomProjectionLSH` encuentra los 6,986 pares de representantes con correlación de al menos 0.9, todos los que hay. Con los 2,457 nodos completos la unión por similitud es demasiado lenta por las cubetas enormes de los gemelos, así que se usan los representantes (Sección 9).

### Qué sigue

Para la Fase 3 (recomendación): `sim_nodos.csv` da la comunidad y el PageRank de cada nodo como atributos del embedding, y `sim_aristas.csv` sirve para la función `nodos_parecidos(clave, k)`. Como las comunidades cambian entre meses, conviene calcularlas solo con agosto y septiembre si se usan para predecir octubre. Para la persona B: `pagerank()` de `src/algoritmos_similitud.py` acepta grafos dirigidos o no dirigidos con pesos y maneja nodos colgantes. Para la persona C: las Figuras 5.1 (mapa de comunidades), 5.2 (grafo dibujado) y 5.3 (perfiles horarios) son candidatas para la presentación.
