<p align="center">
  <img src="figuras/banner.png" alt="Grafos y recomendación sobre los precios nodales del SEN" width="100%">
</p>

<div align="center">

# Grafos y recomendación sobre los precios nodales del Sistema Eléctrico Nacional

### Datos Masivos II · Proyecto final

#### Karen A. Castrillo, Nadia Ramos, Ángel J. Zamora

*Instituto de Investigaciones en Matemáticas Aplicadas y en Sistemas*<br/>
*Universidad Nacional Autónoma de México*

Diciembre, 2026

[**Página del proyecto**](https://makore-0612.github.io/energia_datosmasivos/)

</div>

> **Notas de los autores.** El proyecto fue realizado con base en las notas del curso Datos Masivos II, impartido para la Licenciatura en Ciencia de Datos por el D.C.E.B.P. Edgardo Galán Vásquez.

---

## Resumen

En el Mercado Eléctrico Mayorista de México, la electricidad no tiene un precio único: cada nodo de la red tiene su propio precio marginal local (PML) en cada hora, y la diferencia entre nodos depende de las pérdidas y de la congestión de las líneas de transmisión. Este trabajo analiza 5,426,784 precios del Mercado del Día en Adelanto del Sistema Interconectado Nacional, de 2,459 nodos en 2,208 horas de agosto a octubre de 2026, para responder si los precios nodales tienen estructura de red y qué se puede hacer con ella. Se trabaja con la componente nodal del precio y se aplican métodos de datos masivos implementados a mano. Un LSH con hiperplanos aleatorios recupera el 98.0 % de los diez vecinos más parecidos de cada nodo revisando el 9.6 % de los pares; sobre el grafo resultante, PageRank y Louvain encuentran 13 comunidades geográficas continuas (modularidad de 0.824) que siguen más a las regiones de transmisión que a la división operativa del CENACE. A-Priori, PCY, SON y FP-Growth sobre canastas horarias de congestión muestran que la congestión llega en bloques, con un corredor dominante del Golfo a la península. Un recomendador basado en contenido, evaluado con una partición temporal, ordena los nodos para cuatro perfiles de proyecto con un Spearman de 0.82 a 0.83 en octubre, aunque repetir el último mes es casi igual de bueno porque los buenos lugares son estables. Los resultados se presentan en una página interactiva.

---

## 1. Introducción

El precio marginal local de un nodo es lo que cuesta abastecer un megawatt-hora adicional en ese punto de la red. En México lo publica el Centro Nacional de Control de Energía (CENACE) para miles de nodos y para cada hora, de modo que tres meses de datos ya suman millones de observaciones. Ese volumen hace que preguntas sencillas, como qué nodos se comportan igual o qué zonas se saturan al mismo tiempo, se vuelvan problemas de datos masivos: comparar todos los pares de nodos o todas las combinaciones de zonas crece de forma cuadrática o peor.

Este trabajo aborda tres preguntas: si los precios nodales forman una red con comunidades reconocibles, qué zonas se congestionan juntas y dónde conviene ubicar un proyecto de generación, consumo o almacenamiento según su perfil horario. Se restringe deliberadamente a algoritmos del curso implementados a mano y validados contra bibliotecas de referencia, para medir qué decisiones de diseño importan con datos reales.

**Contribuciones:**

1. Una preparación de datos que reduce 2,457 nodos a 414 clases de nodos gemelos y convierte cada hora en una canasta de congestión con signo, con un contrato de datos compartido por todos los notebooks.
2. Implementaciones propias de LSH con hiperplanos aleatorios, grafo kNN, PageRank, A-Priori, PCY y SON, con pruebas contra `networkx` y `mlxtend`.
3. Un grafo de similitud de precios y un grafo de co-congestión cuyas comunidades se comparan con la jerarquía del CENACE y con un atlas externo.
4. Un recomendador de ubicación por perfil horario, evaluado con una partición temporal y comparado contra cuatro líneas base.
5. Una tabla de trazabilidad con las 83 cifras citadas, cada una con su notebook, sección y archivo de origen, y una página interactiva que presenta los resultados.

---

## 2. Datos

### 2.1 Fuentes

| Fuente | Contenido | Uso |
|:--|:--|:--|
| CENACE | Precios marginales locales del MDA del SIN, agosto a octubre de 2026 (seis reportes CSV), y Catálogo de NodosP | Todo el análisis |
| INEGI, Marco Geoestadístico 2020 | Centroides municipales | Ubicación aproximada de cada nodo |
| Atlas del sistema eléctrico | Centrales, subestaciones y regiones, sin coordenadas ni documentación de origen | Solo agregado por división y región |
| [IvanMGro/sistema-electrico-nacional-mx](https://github.com/IvanMGro/sistema-electrico-nacional-mx), [IvanMGro/CENACE](https://github.com/IvanMGro/CENACE) | Centrales (PLANEAS, 2024), líneas de transmisión, proyectos de la CFE y contorno de los estados | Solo como contexto en la página (fuentes secundarias) |

### 2.2 El precio y sus componentes

Cada precio se descompone en tres partes:

$$\text{PML}_{i,t} = E_t + L_{i,t} + C_{i,t}$$

donde $E_t$ es la componente de energía, $L_{i,t}$ la de pérdidas y $C_{i,t}$ la de congestión. El hallazgo que orientó todo el proyecto es que $E_t$ es idéntica en todos los nodos en cada hora: no distingue un lugar de otro. Por eso la similitud entre nodos se mide sobre la componente nodal $L + C$.

<p align="center"><img src="figuras/eda/6_1_serie_horaria.png" width="95%"/></p>

<p align="center"><em><b>Figura 1.</b> Serie horaria del periodo: componente de energía común, banda del PML entre nodos y fracción de nodos congestionados.</em></p>

El PML medio fue de 1,178 <span>$</span>/MWh, con una mediana de 670 y picos de hasta 20,088. La congestión es la componente más extrema (hasta 18,879 <span>$</span>/MWh). La región de transmisión explica el 95 % de la variación de la componente nodal entre nodos. El periodo no es estacionario: el 26 % de las horas-nodo de agosto tuvo congestión ($\lvert C \rvert \geq 10$ <span>$</span>/MWh), contra el 72 % de octubre.

### 2.3 El signo de la congestión

La congestión tiene dos sentidos. Del lado que no recibe suficiente energía el precio sube ($C > 0$), y del lado que no puede sacarla el precio baja ($C < 0$).

<p align="center"><img src="figuras/prep/7_2_congestion_signo_hora.png" width="95%"/></p>

<p align="center"><em><b>Figura 2.</b> Porcentaje de horas-nodo con congestión en cada sentido, por centro de control y hora del día.</em></p>

El país se parte en dos. En el Noroeste y el Norte la congestión negativa ocurre en el 64.1 % y el 55.2 % de las horas, casi a cualquier hora del día, con un respiro solo entre las 20 y las 22 horas; en Peninsular, Oriental y Occidental casi no existe (1.1 % a 3.1 %).

---

## 3. Metodología

```mermaid
flowchart LR
    A[PML del CENACE<br/>5.4 M precios] --> B[Parquet y matrices<br/>hora × nodo]
    B --> C[Clases de gemelos<br/>ρ ≥ 0.999 · 414 clases]
    C --> D[LSH con hiperplanos<br/>vecinos sin comparar todo]
    D --> E[Grafo kNN<br/>PageRank · Louvain]
    C --> F[Canastas horarias<br/>clase y signo]
    F --> G[A-Priori · PCY · SON<br/>FP-Growth]
    G --> H[Reglas y grafo<br/>de co-congestión]
    E --> I[Embedding por nodo<br/>utilidad · SVD · PageRank]
    I --> J[k-NN por mes<br/>recomendación]
    E & H & J --> K[Página interactiva]
```

<p align="center"><em><b>Figura 3.</b> Flujo del proyecto, de los precios del CENACE a la página.</em></p>

### 3.1 Preparación

Los seis CSV (347 MB) se convirtieron a Parquet particionado por mes (88 MB) y a matrices hora × nodo. Los nodos cuya componente nodal tiene una correlación de al menos 0.999 se agrupan, por componentes conexas, en clases de gemelos con un representante: 2,457 nodos completos quedan en 414 clases. Umbrales más bajos encadenan nodos distintos: con 0.99, la clase mayor tendría 1,111 nodos y un par interno con correlación de 0.087.

Cada hora se convirtió en una canasta de compras cuyos ítems son las clases con congestión inusual, con su signo: el representante debe superar su propio percentil 90 de $\lvert C \rvert$ y 10 <span>$</span>/MWh. Así la mediana es de 1 ítem por canasta; tomar todos los nodos con $\lvert C \rvert \geq 10$ daba una mediana de 826, imposible para los algoritmos de itemsets frecuentes.

### 3.2 Similitud y LSH

Entre series estandarizadas $z_i$ de $T$ horas, el coseno es exactamente la correlación de Pearson:

$$\cos(z_i, z_j) = \frac{z_i \cdot z_j}{T} = \rho_{ij}$$

El LSH asigna a cada serie una firma de bits según de qué lado queda de cada hiperplano aleatorio, y la parte en $b$ bandas de $r$ bits. Un par es candidato si coincide en alguna banda completa, con probabilidad

$$P(\text{candidato}) = 1 - \left(1 - s^{r}\right)^{b}, \qquad s = 1 - \frac{\arccos \rho}{\pi}.$$

### 3.3 Grafo, PageRank y comunidades

Cada representante se une con sus 10 vecinos más correlacionados (2,664 aristas). PageRank se calcula por iteración de potencia con $\beta = 0.85$,

$$r = \beta M r + (1 - \beta)\,\frac{\mathbf{1}}{n},$$

y las comunidades con Louvain y con propagación de etiquetas. Se comparan con los centros de control, las regiones de transmisión y las zonas de carga mediante el ARI y la NMI.

### 3.4 Co-congestión

Antes de contar se separaron las 314 horas sistémicas (más de 100 ítems), en las que medio país se congestiona a la vez: con ellas habría 107,388 pares frecuentes que solo dicen "todo se satura junto". Sobre las 1,894 horas restantes se aplican A-Priori, PCY (tabla hash y bitmap), SON (por fragmentos semanales y mensuales) y FP-Growth, y se generan reglas con

$$\text{conf}(X \Rightarrow Y) = \frac{\text{sop}(X \cup Y)}{\text{sop}(X)}, \qquad \text{lift}(X \Rightarrow Y) = \frac{\text{conf}(X \Rightarrow Y)}{\text{sop}(Y)}.$$

Con los pares frecuentes de lift mayor que 1 se construye un grafo de co-congestión con PageRank y comunidades.

### 3.5 Recomendación de ubicación

El usuario es un perfil horario (batería de 4 horas, parque solar, eólico nocturno o carga industrial plana) y el ítem, uno de los 414 representantes. La utilidad es el precio capturado para un generador, menos el precio pagado para una carga y el spread diario para la batería:

$$u_i = \frac{\sum_t w_{h(t)}\,\text{PML}_{i,t}}{\sum_t w_{h(t)}}$$

Cada nodo se describe con cinco números (su utilidad del mes, tres componentes de una SVD de su perfil horario y su PageRank en el grafo del mes) y una regresión k-NN predice su utilidad. La partición es temporal: se aprende con atributos de agosto y utilidad de septiembre, y se predice octubre con atributos de septiembre.

---

## 4. Configuración experimental

Las implementaciones propias se validan contra referencias: PageRank contra `networkx` (error máximo del orden de $10^{-13}$), PCY y SON contra A-Priori global y contra `mlxtend`, y FP-Growth contra Spark. Octubre solo se usa para evaluar el recomendador, y las comunidades que entran a su embedding se recalculan con agosto y con septiembre para no filtrar información de octubre. El recomendador se compara contra el azar, la media del centro de control, la popularidad (media de agosto y septiembre) y el último mes, con NDCG@10, Precision@10 y el Spearman de la lista completa.

Usamos la semilla fija `42`, Python 3.12, `scikit-learn` 1.9, `networkx` 3.6 y, de forma opcional, Spark 4.1.

---

## 5. Resultados

### 5.1 Vecinos con LSH

<p align="center"><em><b>Tabla 1.</b> Configuraciones de LSH sobre los 2,457 nodos completos.</em></p>

| Filas × bandas | Bits | Pares revisados | recall@10 | Segundos |
|:--:|:--:|:--:|:--:|:--:|
| 8 × 20 | 160 | 48.6 % | 0.999 | 21.2 |
| 12 × 25 | 300 | 28.6 % | 0.995 | 12.0 |
| 16 × 20 | 320 | 18.1 % | 0.993 | 7.5 |
| **24 × 16** | **384** | **9.6 %** | **0.980** | **4.0** |
| 32 × 16 | 512 | 7.1 % | 0.965 | 2.8 |
| 48 × 16 | 768 | 3.6 % | 0.939 | 1.5 |

Con los datos del proyecto la matriz exacta pesa 48 MB y cabe sin problema. La extrapolación muestra cuándo deja de caber: con un año de datos y 100,000 nodos ocuparía 80 GB, mientras que las firmas de LSH ocuparían 4.8 MB y el método exacto haría 19 veces más operaciones.

### 5.2 Comunidades de precio

<p align="center"><em><b>Tabla 2.</b> Comunidades del grafo de similitud comparadas con la jerarquía del CENACE.</em></p>

| Método | Comunidades | Modularidad | ARI centro de control | NMI región de transmisión | NMI zona de carga |
|:--|:--:|:--:|:--:|:--:|:--:|
| **Louvain** | 13 | **0.824** | **0.449** | 0.705 | 0.654 |
| Propagación de etiquetas | 24 | 0.747 | 0.344 | **0.748** | **0.715** |

<p align="center"><img src="figuras/sim/5_1_mapa_comunidades.png" width="70%"/></p>

<p align="center"><em><b>Figura 4.</b> Comunidades de Louvain sobre el mapa. Son regiones geográficas continuas.</em></p>

La comunidad mayor reúne 548 nodos de Oriental y Peninsular, con una componente nodal media de 659 <span>$</span>/MWh; la del norte, de Noroeste y Norte, tiene −238. Las comunidades cambian entre meses (ARI de 0.47 a 0.60 entre pares de meses).

### 5.3 Co-congestión

<p align="center"><em><b>Tabla 3.</b> Itemsets frecuentes sobre las 1,894 horas locales.</em></p>

| Algoritmo | Resultado |
|:--|:--|
| A-Priori y PCY | 1,745 pares frecuentes; el bitmap de PCY elimina el 76 % de los pares candidatos con 50,021 cubetas |
| SON | Idéntico a A-Priori global en las 4 configuraciones; con fragmentos semanales y tamaño 4, 4.8 millones de candidatos |
| FP-Growth | De 1,763 itemsets con soporte de 3 % a 20,698 con 1.5 % |
| Reglas | 59,986 reglas con confianza ≥ 0.5 y lift > 1; lift máximo de 49.8 |
| Grafo de co-congestión | 184 ítems y 10 comunidades, 9 de un solo signo; ARI con los centros de control de 0.512 |

<p align="center"><img src="figuras/cong/6_2_mapa_comunidades.png" width="70%"/></p>

<p align="center"><em><b>Figura 5.</b> Comunidades del grafo de co-congestión sobre el mapa.</em></p>

Las reglas de mayor lift forman un corredor del Golfo a la península. Solo 3 pares de regiones aparecen en reglas con signos mezclados ("cuando aquí sube, allá baja"), la huella de una restricción entre dos zonas. Entre agosto y octubre, los pares frecuentes pasan de 794 a 4,082, y el corredor con más pares nuevos de octubre va de la región Central a Querétaro.

### 5.4 Recomendación

<p align="center"><em><b>Tabla 4.</b> Evaluación en octubre por perfil. NDCG@10 / Spearman.</em></p>

| Modelo | Batería | Solar | Eólica nocturna | Industria |
|:--|:--:|:--:|:--:|:--:|
| Azar | 0.20 / −0.01 | 0.24 / −0.01 | 0.26 / 0.00 | 0.89 / 0.00 |
| Media del centro de control | 0.77 / 0.57 | 0.69 / 0.77 | 0.76 / 0.59 | 0.95 / 0.57 |
| Popularidad | **0.90** / 0.74 | **0.99** / **0.93** | **1.00** / 0.86 | 0.99 / 0.88 |
| Último mes | 0.90 / 0.79 | 0.99 / 0.92 | 1.00 / **0.88** | **1.00** / **0.89** |
| k-NN | 0.88 / 0.46 | 0.93 / 0.81 | 0.93 / 0.70 | 0.97 / 0.70 |
| **k-NN por mes** | 0.88 / **0.82** | 0.95 / 0.82 | 0.96 / 0.83 | 0.96 / 0.83 |

<p align="center"><img src="figuras/rec/7_1_mapa_bateria.png" width="70%"/></p>

<p align="center"><em><b>Figura 6.</b> Las diez recomendaciones para una batería y su utilidad real en octubre.</em></p>

El k-NN por mes es el que mejor ordena la lista completa para la batería (Spearman de 0.82 contra 0.79 del último mes), pero las líneas base que repiten el pasado son casi imposibles de superar en los primeros lugares. De las diez recomendaciones para la batería, 8 estuvieron entre los diez mejores nodos reales de octubre; el mejor fue Chankanaab, en Cozumel, con un spread de 8,871 <span>$</span>/MWh.

---

## 6. Análisis y discusión

**Los buenos lugares son estables.** El Spearman de la utilidad entre septiembre y octubre va de 0.79 (batería) a 0.92 (solar). Por eso repetir el último mes es tan buen recomendador: el valor de un modelo está en ordenar la lista completa, no en encontrar los primeros diez.

**El k-NN original fallaba por el cambio de nivel entre meses.** Al estandarizar septiembre con las medias de agosto, cada nodo caía cerca de vecinos más extremos; con $k = 1$ el Spearman de la batería era de 0.21. Estandarizar cada mes con sus propias medias lo corrige, pero esa corrección se decidió después de ver octubre, así que su resultado es optimista.

**La red de precios sigue a la transmisión.** Las comunidades de similitud se parecen más a las regiones de transmisión, definidas alrededor de los enlaces que se saturan, que a los centros de control, que son una división operativa. Lo mismo sugiere el signo de la congestión: el norte no puede sacar su energía casi a cualquier hora, y la tarde solo lo agrava.

**El atlas valida a medias.** El PageRank de co-congestión agregado por división se correlaciona con la capacidad de transformación del atlas (Spearman de 0.68), pero no con su saturación aproximada (0.29, $p$ = 0.27). Con solo 16 divisiones y un atlas sin documentación, la validación externa es débil.

**Diversificar cuesta.** Una lista con a lo más un nodo por comunidad cubre 10 comunidades en lugar de 3, pero su NDCG@10 para la batería baja de 0.88 a 0.63.

---

## 7. Limitaciones y trabajo futuro

No hay red física de transmisión ligada a los nodos de precio: el grafo es de parecido de precios, no de cables, y las coordenadas son centroides municipales. Las líneas de transmisión públicas permitirían ubicar parte de los nodos en su subestación y construir una red física aproximada.

Solo hay tres meses, y octubre fue un régimen distinto, de modo que las conclusiones sobre nodos concretos valen para este periodo. Un año completo permitiría entrenar el recomendador con más meses y medir la estacionalidad.

El recomendador no modela pérdidas ni restricciones de potencia de la batería, ni que un proyecto grande cambiaría los precios que pretende capturar. Una capa social, con datos de CONAPO e INEGI, permitiría relacionar los precios con la pobreza energética.

---

## 8. Conclusiones

Los precios nodales del SEN sí tienen estructura de red: 2,457 nodos se reducen a 414 comportamientos y forman comunidades geográficas que siguen a la transmisión, y la congestión llega en bloques que parten al país entre un norte con energía de sobra y un sur que no recibe suficiente. Los algoritmos del curso, implementados a mano, reproducen a sus referencias, y la extrapolación muestra que LSH sería necesario con un número de nodos dos órdenes de magnitud mayor. La recomendación de ubicación funciona, pero apenas iguala a repetir el pasado, porque los buenos lugares son estables de un mes a otro.

---

## Página del proyecto

[makore-0612.github.io/energia_datosmasivos](https://makore-0612.github.io/energia_datosmasivos/) presenta el proyecto en tres pestañas:

| Pestaña | Qué tiene |
|:--|:--|
| **Home** | Un recorrido con scroll en 11 escenas: los 2,459 nodos se mueven, cambian de color y de tamaño sobre el mapa mientras las gráficas explican cada hallazgo. Termina con un recomendador interactivo por tipo de proyecto. |
| **Dashboard** | Indicadores, mapa con métrica seleccionable, serie horaria con zoom, congestión por hora y por mes, centrales por tecnología, spread por región, nodos extremos y una tabla de reglas de co-congestión, todo filtrable por mes y por centro de control. |
| **Theory** | Los métodos con sus fórmulas, demostraciones interactivas (curva S de LSH, PageRank paso a paso, NDCG), el código de las implementaciones propias, lo que no funcionó y la tabla de trazabilidad. |

---

## Referencias

- Centro Nacional de Control de Energía (2026). *Precios Marginales Locales del MDA, Sistema Interconectado Nacional*, agosto a octubre de 2026, y *Catálogo de NodosP del Sistema Eléctrico Nacional*. https://www.cenace.gob.mx
- INEGI (2020). *Marco Geoestadístico*. Copia GeoJSON en https://github.com/PhantomInsights/mexico-geojson
- Leskovec, J., Rajaraman, A. y Ullman, J. D. (2020). *Mining of Massive Datasets* (3.ª ed.). Cambridge University Press.
- Aggarwal, C. C. (2016). *Recommender Systems: The Textbook*. Springer.
- Charikar, M. S. (2002). Similarity estimation techniques from rounding algorithms. *Proceedings of the 34th ACM Symposium on Theory of Computing*, 380–388.
- Blondel, V. D., Guillaume, J.-L., Lambiotte, R. y Lefebvre, E. (2008). Fast unfolding of communities in large networks. *Journal of Statistical Mechanics*, P10008.
- Park, J. S., Chen, M.-S. y Yu, P. S. (1995). An effective hash-based algorithm for mining association rules. *Proceedings of ACM SIGMOD*, 175–186.
- Savasere, A., Omiecinski, E. y Navathe, S. (1995). An efficient algorithm for mining association rules in large databases. *Proceedings of the 21st VLDB Conference*, 432–444.
- Han, J., Pei, J. y Yin, Y. (2000). Mining frequent patterns without candidate generation. *Proceedings of ACM SIGMOD*, 1–12.
- Mantegna, R. N. (1999). Hierarchical structure in financial markets. *The European Physical Journal B*, 11(1), 193–197.
- Kirschen, D. S. y Strbac, G. (2018). *Fundamentals of Power System Economics* (2.ª ed.). Wiley.

---

## Apéndice A. Reproducibilidad

### Estructura del repositorio

```
.
├── notebooks/
│   ├── 01_exploracion_datos.ipynb   # S2: análisis exploratorio y calidad de los datos
│   ├── 02_preparacion_datos.ipynb   # S3.1: Parquet, matrices, gemelos, canastas y atributos
│   ├── 03_grafo_similitud.ipynb     # S3.2–3.3, S5.1–5.2: LSH, PageRank y comunidades
│   ├── 04_co_congestion.ipynb       # S3.4, S5.3: itemsets frecuentes y reglas
│   ├── 05_recomendacion.ipynb       # S3.5, S5.4: recomendación de ubicación
│   └── 06_resumen.ipynb             # resumen y tabla de trazabilidad
├── src/                             # utils_energia, algoritmos_similitud, algoritmos_frecuentes
├── tests/                           # pruebas contra networkx, mlxtend y ejemplos del libro
├── scripts/                         # coordenadas municipales, capas externas y datos de la página
├── data/
│   ├── precios/, nodos/, atlas.json # datos originales (no se modifican)
│   ├── procesados/                  # contrato de datos que produce el notebook 02
│   └── externos/                    # capas de contexto para la página
├── figuras/, resultados/            # figuras y tablas por etapa (eda, prep, sim, cong, rec, res)
├── Notas/notas_proyecto.md          # bitácora por notebook con glosario
├── web/                             # página (React y Vite)
├── Presentación/                    # diapositivas en HTML
├── reporte/
│   ├── main.tex                             # documento principal (formato dos columnas, estilo ACL)
│   ├── referencias.bib                      # bibliografía en formato BibTeX
│   ├── escudo.png                           # logo UNAM
│   ├── iimas.png                            # logo IIMAS
│   ├── Reporte_SistemaEléctricoNacional.pdf # PDF compilado (entrega final)
│   └── secciones/
│       ├── introduccion.tex
│       ├── objetivo.tex
│       ├── datos.tex
│       ├── metodologia.tex
│       ├── resultados.tex
│       ├── resultados_cong.tex              # co-congestión (integrado desde notebook 04)
│       ├── conclusiones.tex
│       └── limitaciones.tex
└── requirements.txt
```

### Ejecución

```bash
python -m venv .venv && source .venv/bin/activate   # Python 3.11 o 3.12
pip install -r requirements.txt
```

Los notebooks se ejecutan en orden, desde `notebooks/` (01 → 06):

```bash
jupyter nbconvert --to notebook --execute --inplace 01_exploracion_datos.ipynb
```

Tiempos aproximados: de 3 a 7 min el 02, 1.5 min el 03, 5 min el 04, 15 s el 05 y 5 s el 06. Los notebooks 03 a 06 solo leen `data/procesados/` y `resultados/`, así que no hace falta volver a correr el 02. Las pruebas se ejecutan desde la raíz con `pytest tests/`.

Spark es opcional: las secciones de Spark de los notebooks 03 y 04 necesitan Java 17 y, en Windows, `winutils.exe` con `HADOOP_HOME`. Sin Spark, esas celdas imprimen un aviso y el resto se ejecuta igual.

### Página

```bash
python scripts/preparar_externos.py     # capas externas (necesita geopandas)
python scripts/exportar_web.py          # datos de web/public/data/
cd web && npm install && npm run dev
```

La página se publica en GitHub Pages con cada push a `main` que toque `web/`.

### Coordenadas de los nodos

`data/procesados/nodos_coordenadas.csv` y `municipios_centroides.csv` ya vienen en el repositorio. Para regenerarlos hacen falta `shapely` y la copia GeoJSON del Marco Geoestadístico:

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/PhantomInsights/mexico-geojson.git
(cd mexico-geojson && git sparse-checkout set 2020)
python scripts/coordenadas_municipales.py --geojson mexico-geojson/2020/states \
    --catalogo "data/nodos/Catálogo NodosP Sistema Eléctrico Nacional (v2026-10-23) (1).xlsx" \
    --salida data/procesados
```

---

## Cita

```bibtex
@misc{castrillo_ramos_zamora_2026_sen,
  title  = {Grafos y recomendación sobre los precios nodales del Sistema Eléctrico Nacional},
  author = {Castrillo, Karen A. and Ramos, Nadia and Zamora, Ángel J.},
  year   = {2026},
  note   = {Proyecto final de Datos Masivos II, Licenciatura en Ciencia de Datos, IIMAS, UNAM},
  url    = {https://makore-0612.github.io/energia_datosmasivos/}
}
```

## Licencia

Código bajo licencia [MIT](LICENSE). Los datos del CENACE y del INEGI son públicos y conservan los términos de sus fuentes; las capas externas se citan como fuentes secundarias.
