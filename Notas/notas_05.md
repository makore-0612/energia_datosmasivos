# Notas del notebook 05: sistema de recomendación

Estas notas se concatenarán con las de los demás notebooks en `Notas/notas_proyecto.md`. Los conceptos que ya están en las notas del 01 al 04 no se repiten.

## Conceptos nuevos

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

Para el notebook 06: la Tabla 10.1 del notebook resume las cifras con su sección y archivo. Para la persona C: `rec_ranking.csv` alimenta la vista del recomendador; conviene filtrar las interconexiones internacionales (`no_aplica` en `atributos_nodos.csv`) antes de mostrar la lista. Como mejoras posibles quedan excluir interconexiones del modelo, entrenar con más meses cuando haya datos, modelar la batería con pérdidas y restricciones de potencia, y considerar que un proyecto grande cambiaría los precios que pretende capturar.
