## 04_co_congestion.ipynb

Notebook: [`notebooks/04_co_congestion.ipynb`](../notebooks/04_co_congestion.ipynb). Implementaciones propias en [`src/algoritmos_frecuentes.py`](../src/algoritmos_frecuentes.py) y pruebas en [`tests/test_frecuentes.py`](../tests/test_frecuentes.py). Figuras en `figuras/cong/` y tablas en `resultados/cong_*.csv`.

> **Estado:** ejecutado con los datos definitivos de la Fase 1 (`data/procesados/`, commit «Fase 1»). Usa `src/utils_energia.py` para leer y guardar, y el PageRank propio de `src/algoritmos_similitud.py`, validado contra networkx. La Sección 7 usa las columnas `atlas_*` que agrega el notebook 02 (Sección 7.3).

### Qué se hace

Responde la pregunta de la Fase 2b: qué nodos se congestionan juntos. Cada hora es una canasta, y sus ítems son pares (clase de gemelos, signo) cuyo representante tuvo una congestión de al menos su percentil 90 y 10 \$/MWh. Sobre esas canastas se aplican A-Priori, PCY y SON, implementados a mano y validados contra `mlxtend`, además de FP-Growth. Con los itemsets se generan reglas de asociación, y con los pares frecuentes se construye un grafo de co-congestión con PageRank y comunidades de Louvain, que se comparan con la jerarquía del CENACE y entre meses.

### Glosario de conceptos nuevos

| Concepto | Qué es |
|:--|:--|
| Canasta | Conjunto de ítems observados juntos; aquí, una hora. |
| Ítem `cNNN±` | Clase de gemelos con su signo de congestión: `+` si la congestión encarece al representante, `-` si lo abarata. |
| Hora sistémica | Hora con más de 100 ítems (una cuarta parte de las 414 clases): una fracción grande del sistema está congestionada a la vez. Las demás son horas locales. |
| Soporte | Número o fracción de canastas que contienen un itemset; es frecuente si alcanza el mínimo. |
| A-Priori | Algoritmo por pasadas que solo cuenta itemsets de tamaño k cuyos subconjuntos de tamaño k − 1 son frecuentes. |
| PCY | Variante de A-Priori que en la primera pasada cuenta pares por bucket en una tabla hash; un par solo es candidato si sus ítems son frecuentes y su bucket también. El bitmap guarda un bit por bucket. |
| SON | Algoritmo por fragmentos: A-Priori local con umbral escalado y una segunda pasada global. No tiene falsos negativos; es el esquema de MapReduce. |
| FP-Growth | Algoritmo que comprime las canastas en un árbol de prefijos y extrae los itemsets sin generar candidatos. |
| Confianza, lift | Confianza de X → Y: fracción de las horas con X que también tienen Y. Lift: confianza dividida entre el soporte de Y; mayor que 1 indica asociación. |
| Signos mezclados | Regla con ítems de signo contrario: la huella de una restricción entre dos zonas. |
| Grafo de co-congestión | Vértices: ítems. Aristas: pares frecuentes con lift > 1, con peso igual al lift. |
| Modularidad, NMI | Calidad de una partición en comunidades; información mutua normalizada entre dos particiones. |
| Saturación aproximada (atlas) | MW ÷ (MVA × 0.9) de una división o región del atlas: mayor que 1, zona que tiende a exportar; cercana a 0, centro de carga. |
| Correlación de Spearman | Correlación entre los rangos de dos variables; mide si el orden coincide, sin suponer una relación lineal. |
| FP-Growth paralelo (PFP) | Versión de FP-Growth que usa Spark: reparte las canastas en particiones según sus ítems y construye un FP-tree en cada una. |

### Qué se encontró

Las canastas son muy desiguales. De las 2,208 horas, 1,047 no tienen ítems, y la media de ítems por canasta sube de 5.1 en agosto a 43.6 en septiembre y 75.6 en octubre (Sección 1.2). Hay 314 horas sistémicas (9, 98 y 207 por mes), entre la tarde y la medianoche; aportan el 98 % de los pares y vuelven frecuentes 107,388 pares, contra 1,745 en las 1,894 horas locales. **Decisión de diseño:** los itemsets, las reglas y el grafo se calculan con las horas locales (Sección 1.4).

Las implementaciones propias reproducen exactamente a A-Priori global y a `mlxtend` (24 pruebas, más las verificaciones dentro del notebook). PCY con 50,021 buckets lleva la cuenta de 2,963 pares en la segunda pasada, contra 12,488 de A-Priori, un 76 % menos (Sección 2.1). SON da el resultado global con fragmentos mensuales o semanales, pero con k ≤ 4 y 14 semanas genera 4.8 millones de candidatos, contra 209 mil con tres meses (Sección 3.2). Con FP-Growth, al bajar el soporte de 3 % a 1.5 % los itemsets de tamaño 4 pasan de 1,101 a 16,168 (Sección 4.1).

Con soporte de 2 % y confianza de al menos 0.5 hay 59,986 reglas con lift > 1. Las de mayor lift forman un corredor de congestión positiva entre el Golfo (Temascal, Veracruz y Grijalva) y la península (Lerma, Cancún y Chetumal), con confianza 1. Solo 546 reglas quedan dentro de una sola región de transmisión y 9,973 dentro de un solo CCR. Solo 4 reglas mezclan signos, y todas involucran interconexiones internacionales (Sección 5).

El grafo tiene 184 ítems y 1,745 aristas. Louvain encuentra 10 comunidades con modularidad 0.833; nueve de ellas son de un solo signo. Se parecen más al CCR (ARI 0.512, NMI 0.719) que a la región de transmisión (0.372) o a la zona de carga (0.313). El PageRank propio converge en 97 iteraciones y difiere de networkx en a lo más 8.6 × 10⁻¹². Los ítems de mayor PageRank son negativos en el noreste (Reynosa, Monterrey) y positivos en el oriente (Puebla, Veracruz) (Sección 6).

Frente al atlas, la centralidad sumada por división crece con el tamaño de la división (Spearman de 0.68 con los MVA y 0.69 con los MW, p < 0.01), no con su saturación (0.29, p = 0.27). Por signo la dirección es la esperada: el PageRank negativo sube con la saturación (0.28) y el positivo baja (−0.11); por región, 0.45 y −0.71, pero con 7 regiones ninguna es significativa (p = 0.31 y 0.07). Uno por uno, Golfo Norte y Norte (saturación 1.25 y 1.35) solo tienen ítems negativos, Oriente y Centro Sur (0.81 y 0.50) solo positivos, y la excepción es Sureste (2.18), con ítems positivos por ser el paso del corredor hacia la península. Noroeste tiene saturación de 0.87: su restricción está en las líneas, que el atlas no mide (Sección 7).

Entre meses los pares frecuentes se parecen poco (Jaccard de 0.04 a 0.13). De los 4,082 pares frecuentes de octubre, 3,087 son nuevos, sobre todo entre la región Central y Querétaro (Sección 8).

FP-Growth de Spark (`pyspark` 4.1.2 en modo local) da los mismos itemsets de tamaño ≤ 4 que `mlxtend` y las mismas reglas que la implementación propia (6,089 con soporte de 3 % y 22,808 con 2 %, con antecedente de hasta 3 ítems y lift > 1), con diferencia nula en confianza y lift. Como no tiene tamaño máximo, con soporte de 2 % encuentra 290,527 itemsets de hasta 18 ítems, y los calcula en menos de 4 segundos, contra unos 26 de `mlxtend` solo para los de tamaño ≤ 4 (Sección 9).

### Qué sigue

Los resultados están escritos para el reporte en `reporte/secciones/resultados_cong.tex` (texto, tres figuras y dos tablas, con el identificador de trazabilidad de cada cifra como comentario). Queda, de forma opcional:

- Sensibilidad de las canastas a p80 y p95, y al umbral de horas sistémicas.
