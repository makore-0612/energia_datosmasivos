# Notas del proyecto

Este archivo registra, notebook por notebook, qué se está haciendo y qué se encontró. Empieza con un glosario de los conceptos que se repiten en todo el proyecto; cada notebook tiene después su propia sección, en el orden en que se generan. Las cifras vienen de las salidas ejecutadas de cada notebook y se citan con la sección donde se calcularon.

## Glosario de conceptos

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
