# Notas del proyecto

Este archivo registra, notebook por notebook, qué se hizo, qué se encontró y qué sigue. Empieza con un glosario único de los conceptos del proyecto; después viene una sección por notebook, del 01 al 06, en el orden del plan. Las cifras vienen de las salidas ejecutadas de cada notebook y se citan con la sección donde se calcularon.

## Glosario de conceptos

Un solo glosario para todo el proyecto, agrupado por el notebook donde aparece cada concepto por primera vez.

### Mercado, precios y red (notebook 01)

| Concepto | Qué es |
|:--|:--|
| MEM | Mercado Eléctrico Mayorista: el mercado donde se compra y vende energía eléctrica en México. |
| CENACE | Centro Nacional de Control de Energía. Opera el sistema eléctrico y el mercado, y publica los precios y el catálogo de nodos. |
| MDA | Mercado del Día en Adelanto. Un día antes se decide, para cada hora del día siguiente, cuánto genera cada central y a qué precio. Nuestros precios son de este mercado. |
| SIN, BCA, BCS | Sistema Interconectado Nacional y los sistemas aislados de Baja California y Baja California Sur. Son redes separadas con precios propios; nuestros reportes de precios solo cubren el SIN. |
| NodoP | Nodo de precio: un punto de la red, por lo general una subestación a cierto nivel de tensión, en el que el mercado calcula un precio. Se identifica por su clave, por ejemplo `07RIN-161`. |
| PML | Precio marginal local: lo que cuesta abastecer un megawatt-hora adicional en un nodo y una hora, en \$/MWh. Cumple $PML = E + L + C$. |
| Componente de energía ($E$) | El precio del nodo de referencia del sistema en una hora. Es el mismo para todos los nodos del SIN en esa hora, así que no distingue un nodo de otro. |
| Componente de pérdidas ($L$) | Lo que agrega o resta al precio el hecho de que llevar energía hasta el nodo disipa parte de ella en las líneas. Puede ser negativa. |
| Componente de congestión ($C$) | Lo que agrega o resta al precio el que alguna línea de transmisión esté en su límite. Del lado caro de la restricción es positiva y del lado barato, negativa. |
| Componente nodal | La suma $L + C$, es decir, el PML menos la componente de energía. Es la parte del precio que depende de dónde está el nodo dentro de la red, y por eso es la que usamos para comparar nodos entre sí y construir grafos. |
| Hora congestionada | Una observación nodo-hora con $\lvert C \rvert \geq 10$ \$/MWh. El umbral deja fuera valores de centavos que no reflejan una restricción real (01, Sección 8.1). |
| Precio negativo | Un PML menor que cero. Es válido en un mercado nodal: significa que inyectar energía en ese nodo empeora una congestión, así que el sistema paga por que se consuma ahí. |
| CCR | Centro de control regional, la división operativa del sistema: Central, Oriental, Occidental, Noroeste, Norte, Noreste, Peninsular, Baja California y Baja California Sur. |
| Zona de carga | Agrupación de nodos que el mercado usa para liquidar el consumo. Hay 108 en el catálogo. |
| Región de transmisión | Agrupación de nodos que se usa en la planeación de la red (PRODESEN), definida alrededor de los enlaces que se saturan. Hay 52. Es la agrupación que mejor explica las diferencias de precio entre nodos. |
| Zona y gerencia de distribución | Divisiones operativas de la red de distribución. Son las que usa el atlas para sus zonas y divisiones. |
| Tensión (kV) | Nivel de voltaje del nodo o de la línea. 400 y 230 kV son la red troncal; 115 kV y menos, la subtransmisión donde se conecta la mayoría de las cargas. |
| Directa o indirectamente modelada | Si la carga o la generación de un nodo está representada de forma explícita en el modelo de la red (directa) o asignada al nodo de forma agregada (indirecta). |
| Correlación entre nodos | Correlación de Pearson entre las series horarias de dos nodos. Con el PML es alta para casi cualquier par porque comparten la componente de energía; con la componente nodal sí separa grupos. |
| Grafo de umbral | Grafo cuyos vértices son nodos y en el que dos nodos se unen si la correlación de su componente nodal supera un umbral. |
| Componente conexa y componente gigante | Conjunto máximo de vértices unidos por algún camino, y el más grande de ellos. |
| Nodos gemelos | Nodos cuya componente nodal tiene una correlación de al menos 0.999. Para efectos de precio son el mismo nodo y conviene agruparlos en clases de equivalencia. |
| $R^2$ por nivel | Fracción de la variación de la componente nodal entre nodos, dentro de cada hora, que se explica al conocer el grupo del nodo (centro de control, zona de carga o región de transmisión). |
| ARI | Índice de Rand ajustado. Compara dos particiones: vale 0 si coinciden como al azar y 1 si son idénticas. Lo usamos para comparar grupos encontrados con la jerarquía del catálogo. |
| Legado y MEM | Valores del campo de esquema de las centrales del atlas. Los interpretamos como centrales anteriores a la apertura del mercado y centrales que entraron a él después; es una inferencia. |

### Preparación de los datos (notebook 02)

| Concepto | Qué es |
|:--|:--|
| Contrato de datos | Lista de archivos de `data/procesados/` y `resultados/`, con sus columnas y tipos, que fija el plan del proyecto. Ningún notebook cambia un archivo del contrato sin actualizar a los que lo leen. |
| Parquet particionado | Formato columnar comprimido guardado como una carpeta por valor de una columna (aquí, `mes=8`, `mes=9`, `mes=10`). Permite leer solo los meses y las columnas que se necesitan. |
| Clase de gemelos | Grupo de nodos unidos por cadenas de pares con correlación de la componente nodal de al menos 0.999 (componentes conexas). Se nombran `c000`, `c001`, … de la más grande a la más pequeña. |
| Representante | Nodo que habla por su clase: el de mayor tensión y, si hay empate, el primero por clave. Los grafos y las canastas usan solo representantes. |
| Encadenamiento | Efecto de las componentes conexas por el cual A y C quedan en la misma clase porque A se parece a B y B a C, aunque A y C no se parezcan. Por eso no se usan umbrales menores a 0.999. |
| Enlace completo | Agrupamiento jerárquico que solo une grupos si todos sus pares superan el umbral. No encadena, pero fragmenta: con 0.999 da 697 clases en vez de 414. |
| Canasta de co-congestión | Conjunto de ítems observados juntos, como un ticket de compra; aquí, los de una hora del calendario. Hay 2,208, una por hora de los 92 días. |
| Ítem | Pareja (clase de gemelos, signo), escrita `c012+` o `c012-`: `+` si la congestión encarece al representante y `-` si lo abarata. |
| Percentil propio | Percentil de $\lvert C \rvert$ calculado con las 2,208 horas de cada representante. Un ítem entra a la canasta si $\lvert C \rvert$ es mayor o igual que su percentil 90 propio y que 10 \$/MWh. |
| Soporte | Número o fracción de canastas que contienen un ítem o un conjunto de ítems (itemset); un itemset es frecuente si alcanza el soporte mínimo. |
| Spread diario | Promedio del PML en las 4 horas más caras de un día menos el promedio en las 4 más baratas. Es lo que ganaría una batería de 4 horas con un ciclo diario y sin pérdidas. |
| Perfil horario | Media de la componente nodal de un nodo en cada una de las 24 horas del día. |
| Signo de la congestión | Con $C$ positiva el nodo queda del lado que no recibe suficiente energía y su precio sube; con $C$ negativa queda del lado que no puede sacarla y su precio baja. Un generador pierde con $C$ negativa y un consumidor gana. |
| Signo dominante | Positivo si la frecuencia de $C \geq 10$ de un nodo es más del doble que la de $C \leq -10$, negativo en el caso contrario y mixto si ninguna domina. |
| Saturación aproximada (atlas) | MW instalados ÷ (MVA de transformación × 0.9) de una división o región del atlas. Mayor que 1: más generación que transformación en 230 y 400 kV (zona que tiende a exportar); cercana a 0: centro de carga. Indicador grueso. |

### Similitud de precios (notebook 03)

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

### Co-congestión (notebook 04)

| Concepto | Qué es |
|:--|:--|
| Hora sistémica | Hora con más de 100 ítems (una cuarta parte de las 414 clases): una fracción grande del sistema está congestionada a la vez. Las demás son horas locales. |
| A-Priori | Algoritmo por pasadas que solo cuenta itemsets de tamaño k cuyos subconjuntos de tamaño k − 1 son frecuentes. |
| PCY | Variante de A-Priori que en la primera pasada cuenta pares por bucket en una tabla hash; un par solo es candidato si sus ítems son frecuentes y su bucket también. El bitmap guarda un bit por bucket. |
| SON | Algoritmo por fragmentos: A-Priori local con umbral escalado y una segunda pasada global. No tiene falsos negativos; es el esquema de MapReduce. |
| FP-Growth | Algoritmo que comprime las canastas en un árbol de prefijos y extrae los itemsets sin generar candidatos. |
| Confianza, lift | Confianza de X → Y: fracción de las horas con X que también tienen Y. Lift: confianza dividida entre el soporte de Y; mayor que 1 indica asociación. |
| Signos mezclados | Regla con ítems de signo contrario: la huella de una restricción entre dos zonas. |
| Grafo de co-congestión | Vértices: ítems. Aristas: pares frecuentes con lift > 1, con peso igual al lift. |
| Correlación de Spearman | Correlación entre los rangos de dos variables; mide si el orden coincide, sin suponer una relación lineal. |
| FP-Growth paralelo (PFP) | Versión de FP-Growth que usa Spark: reparte las canastas en particiones según sus ítems y construye un FP-tree en cada una. |

### Recomendación (notebook 05)

| Concepto | Qué es |
|:--|:--|
| Perfil horario (usuario) | Vector de 24 pesos que describe cuándo genera o consume un proyecto. Se definieron cuatro: `bateria_4h`, `solar`, `eolica_nocturna` y `carga_industrial_plana`. |
| Utilidad | Lo que un perfil obtendría en un nodo, en \$/MWh: el precio capturado para un generador, menos el precio pagado para una carga y el spread diario para la batería. Como la componente de energía es común, el orden de los nodos lo decide la componente nodal ponderada por el perfil. |
| Precio capturado | Promedio del PML ponderado por los pesos del perfil. |
| Partición temporal | Entrenar con atributos de agosto y utilidad de septiembre, y predecir octubre con atributos de septiembre. Octubre solo se usa para evaluar. |
| Embedding | Vector de cinco números por nodo y mes: utilidad del mes, tres componentes de la SVD de su perfil horario de componente nodal y PageRank en el grafo de similitud del mes. |
| SVD | Descomposición que escribe los perfiles horarios como suma de pocos patrones; tres componentes explican el 99.4 % de la variación. |
| Regresión k-NN | Predice la utilidad de un nodo como el promedio de la de sus k nodos de entrenamiento más parecidos. |
| Estandarización por mes | Estandarizar los atributos de cada mes con sus propias medias y desviaciones. Corrige el cambio de nivel de los precios entre meses. |
| Popularidad y persistencia | Líneas base que recomiendan los nodos con mayor utilidad media de agosto y septiembre, o con mayor utilidad de septiembre. |
| NDCG@10 | Calidad de una lista de 10 recomendaciones que pesa más los primeros lugares; 1 es la lista ideal. |
| Precision@10 | Fracción de la lista que está en el 10 % superior real. El azar espera 0.10. |
| Diversificación | Variante de la lista con a lo más un nodo por comunidad de septiembre, en el espíritu de MMR. |
| Recomendación ítem-ítem | Dado un nodo, recomendar los nodos con precio más parecido, usando el grafo de similitud de la Fase 2a. |

### Resumen (notebook 06)

| Concepto | Qué es |
|:--|:--|
| Trazabilidad | Poder seguir cada cifra hasta el cálculo que la produjo: notebook, sección y archivo. |
| Identificador de cifra | Clave R01 a R83 de una cifra en `resultados/res_trazabilidad.csv`. El texto del notebook 06 cita las cifras por su identificador, y el reporte y la presentación deben hacer lo mismo. |

---

## 01_exploracion_datos.ipynb

Notebook: [`notebooks/01_exploracion_datos.ipynb`](../notebooks/01_exploracion_datos.ipynb). Figuras en `figuras/eda/` y tablas en `resultados/eda_*.csv`.

### Qué se hace

Es el análisis exploratorio de los tres conjuntos de `data/`. Lee los archivos sin modificarlos, verifica su completitud y consistencia, describe los precios en el tiempo y en el espacio, mide la congestión, construye un primer grafo de similitud entre nodos, descifra la estructura de `atlas.json` y busca llaves para unir las tres fuentes. Termina con un reporte de calidad por dimensiones y con las opciones de grafos y de sistemas de recomendación que los datos permiten. Todavía no se decide el enfoque del proyecto; este notebook sirve para elegirlo.

### Glosario de atributos por conjunto

#### Precios (`data/precios/*.csv`)

Seis reportes quincenales del CENACE (por ejemplo, `Ago01` es la primera quincena de agosto), con siete líneas de metadatos antes de los nombres de columna. Una fila es un nodo en una hora. En el notebook las columnas se renombran como indica la segunda columna.

| Atributo original | Nombre en el notebook | Qué es |
|:--|:--|:--|
| Fecha | `fecha` | Día, de 2026-08-01 a 2026-10-31. |
| Hora | `hora` | Hora del día, de 1 a 24; la hora 1 va de las 00:00 a las 01:00. |
| Clave del nodo | `nodo` | Clave del NodoP; une con la columna `clave` del catálogo. |
| Precio marginal local (\$/MWh) | `pml` | PML del nodo en esa hora. |
| Componente de energia (\$/MWh) | `energia` | Componente de energía, común a todos los nodos en la hora. |
| Componente de perdidas (\$/MWh) | `perdidas` | Componente de pérdidas. |
| Componente de congestion (\$/MWh) | `congestion` | Componente de congestión. |
| (calculado) | `nodal` | Componente nodal, `perdidas + congestion`. |
| (calculado) | `tiempo` | Fecha y hora juntas, para series de tiempo. |
| (calculado) | `archivo` | Quincena de origen (`Ago01`, …, `Oct02`). |

#### Catálogo de NodosP (`data/nodos/*.xlsx`)

Tres versiones (19 de agosto, 23 de septiembre y 23 de octubre de 2026) con dos filas de encabezado. Una fila es un nodo. Usamos la versión de octubre. La segunda hoja, "Control de Cambios", es el historial de altas, bajas y correcciones desde 2018.

| Atributo original | Nombre en el notebook | Qué es |
|:--|:--|:--|
| SISTEMA | `sistema` | SIN, BCA o BCS. |
| CENTRO DE CONTROL REGIONAL | `ccr` | Centro de control al que pertenece el nodo. |
| ZONA DE CARGA | `zona_carga` | Zona de carga del nodo. |
| CLAVE | `clave` | Identificador único del nodo: dos dígitos de región, letras de la subestación y la tensión tras el guion. |
| NOMBRE | `nombre` | Nombre de la subestación. No es único: hay 2,366 nombres para 2,611 claves. |
| NIVEL DE TENSIÓN (kV) | `tension_kv` | Tensión del nodo (de 34.5 a 400 kV). |
| TIPO DE CARGA: DIRECTAMENTE MODELADA | `carga_directa` | Si la carga está modelada de forma directa. |
| TIPO DE CARGA: INDIRECTAMENTE MODELADA | `carga_indirecta` | Si la carga está modelada de forma agregada. |
| TIPO DE GENERACIÓN: DIRECTAMENTE MODELADA | `gen_directa` | Si la generación está modelada de forma directa. |
| TIPO DE GENERACIÓN: INDIRECTAMENTE MODELADA | `gen_indirecta` | Si la generación está modelada de forma agregada. |
| ZONA DE OPERACIÓN DE TRANSMISIÓN | `zona_op_transmision` | Zona operativa de la red de transmisión (37). |
| GERENCIA REGIONAL DE TRANSMISIÓN | `gerencia_transmision` | Gerencia de transmisión (11). |
| ZONA DE DISTRIBUCIÓN | `zona_distribucion` | Zona de distribución (151); es la que mejor une con el atlas. |
| GERENCIA DIVISIONAL DE DISTRIBUCIÓN | `gerencia_distribucion` | División de distribución (16); coincide con las divisiones del atlas. |
| CLAVE DE ENTIDAD FEDERATIVA (INEGI) | `clave_entidad` | Clave INEGI del estado. |
| ENTIDAD FEDERATIVA (INEGI) | `entidad` | Estado. |
| CLAVE DE MUNICIPIO (INEGI) | `clave_municipio` | Clave INEGI del municipio. |
| MUNICIPIO (INEGI) | `municipio` | Municipio. |
| REGION DE TRANSMISION | `region_transmision` | Región de transmisión de PRODESEN (52). |

Nueve nodos tienen "No Aplica" en todas las columnas geográficas y operativas; los conteos entre paréntesis no los incluyen.

#### Atlas (`data/atlas.json`)

JSON compacto pensado para dibujar un mapa, sin documentación. Las listas no tienen nombres de campo; los nombres de la segunda columna son los que les dimos y los significados son inferidos, salvo donde se indica que se verificaron.

| Clave | Contenido | Atributos (en orden) |
|:--|:--|:--|
| `P` | 537 centrales | `nombre`; `lat` y `lon` (vacías en todas); `capacidad_mw` (verificado: suma a la capacidad de cada región en `R`); `tecnologia` (código de `T`); `calidad_ubicacion` (h, m, l: precisión de la ubicación, inferido); `campo_6` (entero de 0 a 9, sin identificar); `propietario` (vacío en 197); `esquema` (Legado, MEM o vacío); `anio` (año de operación, 0 si se desconoce); `subestacion` (subestación de conexión); `distancia_km` (distancia a esa subestación); `lat_2` y `lon_2` (vacías en todas); `zona`; `division`. |
| `H` | 471 subestaciones de 230 y 400 kV | `nombre`; `lat` y `lon` (vacías en todas); `tension_kv`; `capacidad_mva` (0 en 174); `campo_5`, `campo_6` y `campo_7` (sin identificar; `campo_6` es nulo justo donde la capacidad vale 0); `zona`; `division`. |
| `R` | 10 regiones (los centros de control y Mulegé) | `region`; `valor_1` (capacidad instalada en MW, verificado); `valor_2` (sin identificar); `lat` y `lon` del centro; `valor_5` (igual a `valor_1 / valor_6`); `valor_6` (sin identificar). |
| `Z` | 130 zonas, casi todas zonas de distribución | `zona`; `region`; `puntos` (lista de coordenadas; el 26 % está a más de 300 km del centro de su zona); `lat` y `lon` del centro; `valor_5` (entero, correlación de 0.76 con el número de nodos por zona de distribución). |
| `OL` | 8,715 trazos de líneas | `tension_kv` y `trazo` (lista de puntos latitud-longitud). Son segmentos cortos, de 2 puntos en la mediana. |
| `T` | 13 tecnologías | Código, nombre y color (por ejemplo, `pv`: Fotovoltaica). |
| `REG` | Lista de las 10 regiones | Nombres. |
| `TZ` | 17 polígonos | Contorno de cada división de distribución. |
| `RP` | 10 polígonos | Contorno de cada región. |

### Qué se encontró

Los precios y el catálogo están limpios. Los seis reportes suman 5,426,784 filas de 2,459 nodos en 2,208 horas, sin nulos ni duplicados, y la diferencia máxima entre el PML y la suma de sus componentes es de 0.02 \$/MWh, que es redondeo. Solo dos nodos no tienen todas las horas, `03TLJ-230` y `03MPK-115`, porque se dieron de alta en septiembre y octubre; son las únicas altas entre versiones del catálogo. Todos los nodos con precio están en el catálogo, y los 152 del catálogo sin precio son los de Baja California y Baja California Sur (Secciones 3 y 4).

El hallazgo central es que la componente de energía es idéntica en todos los nodos en cada hora. Por eso la correlación entre PML es alta para casi cualquier par (mediana de 0.85) y no sirve para construir un grafo, mientras que la componente nodal sí tiene estructura: su correlación es bimodal, con mediana de 0.37 (Secciones 4.4 y 9.2).

Los precios tienen colas largas. El PML medio es de 1,178 \$/MWh y la mediana de 670, con un máximo de 20,088. La congestión es la componente más extrema (hasta 18,879 \$/MWh). Hay 5,204 precios negativos (0.1 %), concentrados en el norte y en episodios breves (Sección 5). En el tiempo, el precio sube entre las 19 y las 23 horas y es mayor entre semana; septiembre fue el mes más caro por energía y octubre el más congestionado, con 72 % de observaciones congestionadas contra 26 % en agosto, así que el periodo no es estacionario (Sección 6).

En el espacio hay un gradiente claro: Noroeste, Norte y Noreste quedan por debajo de la referencia porque exportan energía, y Occidental, Central, Oriental y sobre todo Peninsular por encima. La península paga en promedio 2,176 \$/MWh contra 765 en Noroeste. La región de transmisión explica el 95 % de la variación de la componente nodal entre nodos, más que la zona de carga (89 %) con menos de la mitad de grupos (Sección 7).

La congestión es la regla. El SIN nunca tuvo menos de dos centros de control congestionados a la vez. El norte se congestiona entre las 13 y las 18 horas, cuando no puede sacar su generación solar, y la península de noche, cuando depende de importar energía. Las restricciones cambian de lugar según la hora (Sección 8).

En el grafo de similitud de la componente nodal, al subir el umbral las aristas quedan cada vez más dentro del mismo centro de control (98 % con un umbral de 0.99, contra 19 % para pares al azar), y la componente gigante se rompe entre 0.9 y 0.95. Unos 2,200 nodos tienen al menos un gemelo con correlación de 0.999. Los grupos que forma un agrupamiento jerárquico se parecen a los centros de control solo en parte (ARI máximo de 0.52), lo que deja espacio para encontrar regiones eléctricas que el catálogo no nombra. Cozumel resultó un caso aislado: solo se parece a los otros dos nodos de la isla (Sección 9).

El atlas es la fuente débil. No tiene coordenadas de centrales ni subestaciones, el 26 % de los puntos de sus zonas está lejos de donde debería y el 8.5 % de las subestaciones tiene una división incoherente con su zona. Sí aporta la capacidad instalada por región (93.6 GW en total, 35 GW de ciclo combinado) y unos 84,500 km de líneas que forman una red conexa si se unen sus extremos con una tolerancia de alrededor de 1 km. Se une bien con el catálogo por zona de distribución, división y región, pero solo el 42 % de sus subestaciones coincide por nombre con algún nodo (Secciones 10 y 11).

### Qué sigue

Los grafos más sólidos con estos datos son el de similitud de la componente nodal y el de co-congestión, con la jerarquía del catálogo como referencia para evaluar comunidades. La red física del atlas es posible pero exige unir los trazos con tolerancia y no se puede ligar a los nodos de precio. Para recomendación, como no hay usuarios ni interacciones, lo viable es una recomendación ítem-ítem de nodos parecidos o una basada en contenido donde el usuario es un perfil horario de generación o de consumo y la utilidad es el precio que capturaría en cada nodo, evaluada con una partición temporal (Sección 14).

Decisiones abiertas para el siguiente notebook: guardar los precios en Parquet con la versión de octubre del catálogo; trabajar con la componente nodal; colapsar los nodos gemelos; mantener el umbral de congestión de 10 \$/MWh y medir la sensibilidad a otros valores; revisar los dos nodos que rompen la jerarquía (uno de la zona Centro Oriente y uno de la región Hermosillo) y los nueve sin centro de control; y averiguar el origen de `atlas.json`.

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
| `frecuencia_congestion` | Fracción de horas con $\lvert C \rvert \geq 10$. Es la suma de las dos siguientes. |
| `frecuencia_congestion_pos` | Fracción de horas con $C \geq 10$: el nodo no recibe suficiente energía y su precio sube. |
| `frecuencia_congestion_neg` | Fracción de horas con $C \leq -10$: el nodo no puede sacar su energía y su precio baja. |
| `spread_medio`, `dias_spread` | Spread diario medio y número de días completos con que se calculó. |
| `perfil_h01` … `perfil_h24` | Perfil horario de la componente nodal. |
| `atlas_div_mw_<tecnología>` (13 columnas: `pv`, `wind`, `hydro`, `geo`, `nuc`, `cc`, `th`, `coal`, `tg`, `ci`, `cog`, `cegen`, `bat`) | MW instalados por tecnología en la división del atlas del nodo (por `gerencia_distribucion`). |
| `atlas_div_mw`, `atlas_div_mva`, `atlas_div_subestaciones_mva`, `atlas_div_pct_solar_eolica`, `atlas_div_saturacion` | MW totales, MVA de transformación, subestaciones con MVA > 0 que sostienen el valor, porcentaje solar y eólico, y saturación aproximada de la división. |
| `atlas_reg_mw`, `atlas_reg_mva`, `atlas_reg_subestaciones_mva`, `atlas_reg_pct_solar_eolica`, `atlas_reg_saturacion` | Lo mismo para la región del atlas (por `ccr`). Vacíos en los 7 nodos «No Aplica». |

### Qué se encontró

El Parquet ocupa 88 MB contra 347 MB de los CSV y se lee entre tres y cinco veces más rápido (los segundos exactos cambian con la carga de la máquina); leer solo octubre con tres columnas toma menos de la mitad que leer el Parquet completo. En memoria la tabla pasa de 282 a 174 MB, y el `float32` introduce un error máximo de 0.0203 \$/MWh, el mismo del redondeo original (Sección 1).

El catálogo marca 9 nodos sin centro de control, que son interconexiones internacionales, y 2 que rompen la jerarquía: Xicotepec (`02XIP-85`), único nodo de Oriental en la zona Centro Oriente, y Puerto Peñasco a 400 kV (`07CFP-400`), de Baja California pero en la región de transmisión Hermosillo y sin precio (Sección 2).

Con correlación de 0.999 y componentes conexas, los 2,457 nodos completos forman 414 clases, 234 de ellas de un solo nodo. La clase mayor tiene 175 nodos (Juárez y Chihuahua, con las interconexiones de El Paso) y el peor par dentro de una clase tiene una correlación de 0.899 (Monterrey). Con 0.99 la clase mayor tendría 1,111 nodos y un par con correlación de 0.087, por el encadenamiento. El enlace completo con 0.999 da 697 clases, con un ARI de 0.327 frente a las componentes; conservamos las componentes porque no juntan nodos distintos y porque son las del contrato. Las diez clases mayores reúnen el 38.2 % de los nodos y solo 7 clases cruzan centros de control (Sección 4).

Las canastas tienen una mediana de 1 ítem, una media de 41.4 y un máximo de 392, y el 47 % de las horas no tiene ninguno. Sin colapsar gemelos la media sería de 246 y el máximo de 2,308, y con todos los nodos congestionados la mediana sería de 826. La media sube de 5.1 en agosto a 43.6 en septiembre y 75.6 en octubre. Todas las clases tienen un percentil 90 de $\lvert C \rvert$ mayor que 10 \$/MWh, así que cada una aparece exactamente en 221 horas (10 %): el soporte de un ítem suelto no informa nada y la información está en los pares. De las 414 clases, 333 aparecen con ambos signos; las de Peninsular y Oriental aparecen solo con signo positivo (Sección 5).

Tienen coordenadas 2,452 de los 2,459 nodos con precio, en 806 municipios, con hasta 57 nodos en San Luis Potosí. De los 18 nombres de municipio que difieren de INEGI, 14 son variantes del mismo municipio y 4 son errores del catálogo (Valle de Santiago con el nombre de Coacalco) (Sección 6).

El spread diario medio va de 1,001 a 7,184 \$/MWh, con media de 2,016. Peninsular tiene una mediana de 4,026, casi el triple que Noroeste (1,477); los valores más altos son los tres nodos de Cozumel (Sección 7). Del atlas, agregado por división (con la división de cada subestación corregida a la mayoritaria de su zona), la saturación aproximada va de 0.04 o menos en el Valle de México, que importa casi toda su energía, a 2.28 en Golfo Centro y 2.18 en Sureste; por región, Noreste (1.46) es la más saturada del SIN y Occidental (0.77) la menos. Cada división con nodos de precio se sostiene en 11 a 37 subestaciones con MVA > 0 (Sección 7.3). Los ocho archivos cumplen el contrato y el más grande pesa 88 MB (Sección 8).

El signo de la congestión parte al país en dos. En Noroeste y Norte la congestión negativa ocurre en el 64.1 % y el 55.2 % de las horas, y 168 y 178 de sus nodos tienen signo dominante negativo; Peninsular, Oriental y Occidental casi no la tienen (1.1 % a 3.1 %), y Noreste es mixto. En total hay 1,701 nodos positivos, 385 negativos y 373 mixtos. Por hora del día, la congestión negativa del norte es máxima entre las 13 y las 18 horas (76 % en Noroeste y 73 % en Norte), pero sigue alta de madrugada (67 % y 52 %) y solo baja entre las 20 y las 22 horas (32 % y 28 %). No es un problema exclusivo de la solar: el norte tiene energía que no puede sacar casi a cualquier hora y la tarde lo agrava. Esto queda en `frecuencia_congestion_pos` y `frecuencia_congestion_neg`, en `resultados/prep_congestion_signo.csv` y `prep_congestion_signo_hora.csv`, y en la Figura 7.2 (Sección 7.4).

### Qué sigue

Para la Fase 2a: LSH y grafo kNN sobre los 414 representantes con `matriz_nodal.parquet`. Para la Fase 2b: itemsets frecuentes sobre `canastas.parquet`, con un soporte mínimo para pares por debajo del 10 %, porque cada ítem suelto tiene un soporte de alrededor de 10 % por construcción. Para la Fase 3: `spread_medio` y `matriz_pml.parquet` dan la utilidad de la batería, y la partición temporal debe tomar en cuenta que octubre tiene casi quince veces más ítems por canasta que agosto.

Para la Fase 3 y la web: el signo de la congestión separa a los perfiles, porque un nodo con congestión negativa frecuente castiga a un generador y favorece a una carga o a una batería que carga. Para atribuir el excedente del norte a una tecnología haría falta la generación por central, que no está en los datos del CENACE.

Pendiente de la Fase 1, fuera del corte mínimo: cambiar los imports del notebook 01 para que use `src/utils_energia.py`. Los atributos del atlas ya están en `atributos_nodos.csv` como 23 columnas nuevas con prefijo `atlas_` (Sección 7.3), y la congestión por signo como dos columnas nuevas (Sección 7.4); las columnas del contrato no cambiaron. Si algún resultado de la Fase 2 depende de cómo se agrupan los gemelos, se puede regenerar `clases_gemelos.csv` con el enlace completo cambiando una línea de la Sección 4.2.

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

Para la Fase 3 (recomendación): `sim_nodos.csv` da la comunidad y el PageRank de cada nodo como atributos del embedding, y `sim_aristas.csv` sirve para la función `nodos_parecidos(clave, k)`. Como las comunidades cambian entre meses, conviene calcularlas solo con agosto y septiembre si se usan para predecir octubre. Para el notebook 04: `pagerank()` de `src/algoritmos_similitud.py` acepta grafos dirigidos o no dirigidos con pesos y maneja nodos colgantes. Para la presentación: las Figuras 5.1 (mapa de comunidades), 5.2 (grafo dibujado) y 5.3 (perfiles horarios) son candidatas para la presentación.

---

## 04_co_congestion.ipynb

Notebook: [`notebooks/04_co_congestion.ipynb`](../notebooks/04_co_congestion.ipynb). Implementaciones propias en [`src/algoritmos_frecuentes.py`](../src/algoritmos_frecuentes.py) y pruebas en [`tests/test_frecuentes.py`](../tests/test_frecuentes.py). Figuras en `figuras/cong/` y tablas en `resultados/cong_*.csv`.

Se ejecutó con los datos definitivos de la Fase 1. Usa `src/utils_energia.py` para leer y guardar, y el PageRank propio de `src/algoritmos_similitud.py`, validado contra networkx. La Sección 7 usa las columnas `atlas_*` que agrega el notebook 02 (Sección 7.3).

### Qué se hace

Responde la pregunta de la Fase 2b: qué nodos se congestionan juntos. Cada hora es una canasta, y sus ítems son pares (clase de gemelos, signo) cuyo representante tuvo una congestión de al menos su percentil 90 y 10 \$/MWh. Sobre esas canastas se aplican A-Priori, PCY y SON, implementados a mano y validados contra `mlxtend`, además de FP-Growth. Con los itemsets se generan reglas de asociación, y con los pares frecuentes se construye un grafo de co-congestión con PageRank y comunidades de Louvain, que se comparan con la jerarquía del CENACE y entre meses.

### Qué se encontró

Las canastas son muy desiguales. De las 2,208 horas, 1,047 no tienen ítems, y la media de ítems por canasta sube de 5.1 en agosto a 43.6 en septiembre y 75.6 en octubre (Sección 1.2). Hay 314 horas sistémicas (9, 98 y 207 por mes), entre la tarde y la medianoche; aportan el 98 % de los pares y vuelven frecuentes 107,388 pares, contra 1,745 en las 1,894 horas locales. Por diseño, los itemsets, las reglas y el grafo se calculan con las horas locales (Sección 1.4).

Las implementaciones propias reproducen exactamente a A-Priori global y a `mlxtend` (24 pruebas, más las verificaciones dentro del notebook). PCY con 50,021 buckets lleva la cuenta de 2,963 pares en la segunda pasada, contra 12,488 de A-Priori, un 76 % menos (Sección 2.1). SON da el resultado global con fragmentos mensuales o semanales, pero con k ≤ 4 y 14 semanas genera 4.8 millones de candidatos, contra 209 mil con tres meses (Sección 3.2). Con FP-Growth, al bajar el soporte de 3 % a 1.5 % los itemsets de tamaño 4 pasan de 1,101 a 16,168 (Sección 4.1).

Con soporte de 2 % y confianza de al menos 0.5 hay 59,986 reglas con lift > 1. Las de mayor lift forman un corredor de congestión positiva entre el Golfo (Temascal, Veracruz y Grijalva) y la península (Lerma, Cancún y Chetumal), con confianza 1. Solo 546 reglas quedan dentro de una sola región de transmisión y 9,973 dentro de un solo CCR. Solo 4 reglas mezclan signos, y todas involucran interconexiones internacionales (Sección 5).

El grafo tiene 184 ítems y 1,745 aristas. Louvain encuentra 10 comunidades con modularidad 0.833; nueve de ellas son de un solo signo. Se parecen más al CCR (ARI 0.512, NMI 0.719) que a la región de transmisión (0.372) o a la zona de carga (0.313). El PageRank propio converge en 97 iteraciones y difiere de networkx en a lo más 8.6 × 10⁻¹². Los ítems de mayor PageRank son negativos en el noreste (Reynosa, Monterrey) y positivos en el oriente (Puebla, Veracruz) (Sección 6).

Frente al atlas, la centralidad sumada por división crece con el tamaño de la división (Spearman de 0.68 con los MVA y 0.69 con los MW, p < 0.01), no con su saturación (0.29, p = 0.27). Por signo la dirección es la esperada: el PageRank negativo sube con la saturación (0.28) y el positivo baja (−0.11); por región, 0.45 y −0.71, pero con 7 regiones ninguna es significativa (p = 0.31 y 0.07). Uno por uno, Golfo Norte y Norte (saturación 1.25 y 1.35) solo tienen ítems negativos, Oriente y Centro Sur (0.81 y 0.50) solo positivos, y la excepción es Sureste (2.18), con ítems positivos por ser el paso del corredor hacia la península. Noroeste tiene saturación de 0.87: su restricción está en las líneas, que el atlas no mide (Sección 7).

Entre meses los pares frecuentes se parecen poco (Jaccard de 0.04 a 0.13). De los 4,082 pares frecuentes de octubre, 3,087 son nuevos, sobre todo entre la región Central y Querétaro (Sección 8).

FP-Growth de Spark (`pyspark` 4.1.2 en modo local) da los mismos itemsets de tamaño ≤ 4 que `mlxtend` y las mismas reglas que la implementación propia (6,089 con soporte de 3 % y 22,808 con 2 %, con antecedente de hasta 3 ítems y lift > 1), con diferencia nula en confianza y lift. Como no tiene tamaño máximo, con soporte de 2 % encuentra 290,527 itemsets de hasta 18 ítems, y los calcula en menos de 4 segundos, contra unos 26 de `mlxtend` solo para los de tamaño ≤ 4 (Sección 9).

### Qué sigue

Los resultados están escritos para el reporte en `reporte/secciones/resultados_cong.tex` (texto, tres figuras y dos tablas, con el identificador de trazabilidad de cada cifra como comentario). Queda, de forma opcional, la sensibilidad de las canastas a los percentiles 80 y 95 y al umbral de horas sistémicas.

---

## 05_recomendacion.ipynb

Notebook: [`notebooks/05_recomendacion.ipynb`](../notebooks/05_recomendacion.ipynb). Figuras en `figuras/rec/` y tablas en `resultados/rec_*.csv`. Tarda unos 15 segundos.

### Qué se hace

Es la Fase 3 del plan: una recomendación basada en contenido de dónde ubicar un proyecto. El usuario es un perfil horario, el ítem es uno de los 414 representantes de las clases de gemelos y la utilidad se calcula con los precios. Se entrena una regresión k-NN sobre un embedding de cada nodo con información de agosto y septiembre, se compara con cuatro líneas base y se evalúa en octubre con NDCG@10, Precision@10 y Spearman. Además, se prueba una lista diversificada por comunidades y se escribe la función `nodos_parecidos(clave, k)` para la recomendación ítem-ítem.

No usa las comunidades de `sim_nodos.csv` ni los atributos de co-congestión de `cong_items.csv`, porque se calcularon con los tres meses y filtrarían octubre al modelo. En su lugar recalcula el grafo, el PageRank y las comunidades con agosto y con septiembre.

### Archivos producidos

| Archivo | Contenido |
|:--|:--|
| `resultados/rec_ranking.csv` | Contrato de datos: `perfil`, `nodo`, `utilidad_predicha` (k-NN por mes), `utilidad_real` (octubre) y `rank`, para los 4 perfiles y los 414 representantes (1,656 filas). |
| `resultados/rec_metricas.csv` | NDCG@10, Precision@10 y Spearman por perfil y modelo. |
| `resultados/rec_persistencia.csv`, `rec_sensibilidad_k.csv`, `rec_diversidad.csv` | Tablas de las Secciones 2, 5.2 y 6. |

### Qué se encontró

La utilidad cambia mucho de nivel entre meses (la batería vale 1,512 \$/MWh en agosto, 2,607 en septiembre y 1,554 en octubre), pero el orden de los nodos se conserva: el Spearman entre septiembre y octubre va de 0.79 (batería) a 0.92 (solar) (Sección 2).

La SVD de los perfiles horarios es muy concentrada: un componente casi plano explica el 90.3 % y uno nocturno el 8.6 %. Los grafos de agosto y septiembre dan 12 y 11 comunidades (Sección 3).

En octubre, la popularidad y la persistencia son las más difíciles de superar (los empates en la utilidad predicha se desempatan por clave, para que las listas coincidan con `rec_ranking.csv`): NDCG@10 de 0.90 a 1.00 y Precision@10 de 0.9 o 1. El k-NN original queda cerca en NDCG (0.88 a 0.97) pero ordena mal la lista completa (Spearman de 0.46 a 0.81). El azar logra un NDCG@10 de 0.20 a 0.26, salvo en la carga industrial, donde da 0.89 porque unos pocos nodos muy caros estiran la escala; para ese perfil la métrica útil es Precision@10 (Sección 5).

El diagnóstico de la Sección 5.2 muestra por qué el k-NN original falla: al estandarizar con las medias de agosto, los atributos de septiembre de un nodo caen cerca de nodos de agosto más extremos, y con k = 1 el Spearman de la batería es de solo 0.21. Estandarizar cada mes con sus propias medias lo corrige: el Spearman queda entre 0.79 y 0.85 para cualquier k, y la variante supera a la persistencia en la batería (0.82 contra 0.79) aunque no en el solar (0.82 contra 0.93 de la popularidad). Esta corrección se decidió después de ver octubre, así que su resultado es optimista; es la que se usa en las secciones siguientes y en `rec_ranking.csv`.

Diversificar cuesta calidad: para la batería el NDCG@10 baja de 0.88 a 0.63 y la utilidad real media de la lista de 4,098 a 2,751 \$/MWh, a cambio de pasar de 3 a 10 comunidades. Para la carga industrial la pérdida es pequeña (0.96 a 0.93) (Sección 6).

La lista para la batería tiene seis nodos de la península, dos de Oaxaca, uno de Guerrero y la interconexión con Belice, y 8 de sus 10 nodos están en el top 10 real de octubre. Chankanaab, en Cozumel, fue el mejor nodo real con un spread de 8,871 \$/MWh. Belice ocupa el primer lugar de la lista, pero es una interconexión internacional y un sistema en uso debería excluirla (Sección 7).

La recomendación ítem-ítem es la parte más estable: los vecinos elegidos con agosto y septiembre tienen una correlación media de 0.948 en octubre, contra 0.429 al azar y 0.969 como máximo posible, y se recupera el 66 % de los vecinos exactos de octubre (Sección 8).

### Qué sigue

Para el notebook 06: la Tabla 10.1 del notebook resume las cifras con su sección y archivo. Para la página web: `rec_ranking.csv` alimenta la vista del recomendador; conviene filtrar las interconexiones internacionales (`no_aplica` en `atributos_nodos.csv`) antes de mostrar la lista. Como mejoras posibles quedan excluir interconexiones del modelo, entrenar con más meses cuando haya datos, modelar la batería con pérdidas y restricciones de potencia, y considerar que un proyecto grande cambiaría los precios que pretende capturar.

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

El reporte y la presentación deben tomar sus cifras de `res_trazabilidad.csv` y citar su identificador. Las figuras de las Secciones 1 a 5 del notebook 06 son las candidatas para `presentacion/figuras_clave.md`.
