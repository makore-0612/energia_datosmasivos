# energia_datosmasivos

Proyecto final de Datos Masivos II (IIMAS, UNAM). Analiza los precios marginales locales (PML) del Mercado del Día en Adelanto del Sistema Interconectado Nacional, de agosto a octubre de 2026, para responder si los precios nodales tienen estructura de red. Se trabaja con la componente nodal del precio (pérdidas más congestión) y se aplican métodos de datos masivos implementados a mano: LSH y PageRank para un grafo de similitud de precios, A-Priori, PCY y SON para encontrar qué nodos se congestionan juntos, y un sistema de recomendación para decidir dónde ubicar un proyecto según su perfil horario.

Equipo: Karen A. Castrillo, Nadia Ramos y Ángel J. Zamora.

## Estructura

| Carpeta | Contenido |
|:--|:--|
| `data/precios/` | Seis reportes CSV de PML del CENACE (dos por mes). No se modifican. |
| `data/nodos/` | Catálogos de NodosP del CENACE (`.xlsx`). Se usa la versión del 23 de octubre de 2026. |
| `data/atlas.json` | Atlas del sistema eléctrico (centrales, subestaciones, regiones y líneas), sin coordenadas ni documentación de origen; solo se usa agregado por división y región. |
| `data/procesados/` | Archivos del contrato de datos que produce el notebook 02: precios en Parquet, matrices nodo × hora, clases de nodos gemelos, canastas de co-congestión, atributos por nodo y coordenadas municipales. |
| `notebooks/` | Los seis notebooks del análisis, en orden de ejecución. |
| `src/` | Código compartido: `utils_energia.py` (lectura, guardado, paleta y constantes), `algoritmos_similitud.py` (LSH y PageRank) y `algoritmos_frecuentes.py` (A-Priori, PCY, SON y reglas de asociación). |
| `tests/` | Pruebas de las implementaciones propias contra ejemplos de *Mining of Massive Datasets* y contra `mlxtend` y `networkx`. |
| `scripts/` | `coordenadas_municipales.py`, que asigna a cada nodo el centroide de su municipio. |
| `figuras/` | Figuras PNG por etapa: `eda`, `prep`, `sim`, `cong` y `rec`. |
| `resultados/` | Tablas CSV con prefijo por etapa (`eda_`, `prep_`, `sim_`, `cong_`, `rec_`, `res_`). `res_trazabilidad.csv` reúne las cifras citadas en el resumen, cada una con su notebook, sección y archivo de origen. |
| `Notas/` | Notas por notebook y su concatenación en `notas_proyecto.md`, con el glosario del proyecto. |

## Notebooks

| Notebook | Qué hace | Tiempo aproximado |
|:--|:--|:--|
| `01_exploracion_datos.ipynb` | Análisis exploratorio de precios, catálogo y atlas, y reporte de calidad. | — |
| `02_preparacion_datos.ipynb` | Deja listos los datos en `data/procesados/`: Parquet, matrices, clases de gemelos (correlación ≥ 0.999), canastas de co-congestión, atributos por nodo y atributos agregados del atlas. | 3 a 5 min |
| `03_grafo_similitud.ipynb` | LSH con hiperplanos aleatorios, grafo kNN, PageRank propio y comunidades de Louvain; sección opcional con Spark. | 1.5 min |
| `04_co_congestion.ipynb` | Itemsets frecuentes sobre las canastas (A-Priori, PCY, SON y FP-Growth), reglas de asociación, grafo de co-congestión, comparación con el atlas y FP-Growth con Spark. | 5 min |
| `05_recomendacion.ipynb` | Recomendación de ubicación por perfil horario, con líneas base, embeddings y evaluación temporal. | 15 s |
| `06_resumen.ipynb` | Resume los notebooks 01 a 05 y construye la tabla de trazabilidad; no recalcula nada. | 5 s |

Los notebooks 03 a 06 solo leen `data/procesados/` y `resultados/`, de modo que se pueden ejecutar sin volver a correr el 02.

## Instalación

Con Python 3.11 o 3.12:

```bash
python -m venv .venv
source .venv/bin/activate        # en Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Spark es opcional. Las secciones de Spark de los notebooks 03 y 04 necesitan Java 17 y, en Windows, `winutils.exe` con la variable `HADOOP_HOME`. Si Spark no está disponible, esas celdas imprimen un aviso y el resto del notebook se ejecuta igual.

## Reproducir el análisis

Desde la carpeta `notebooks/`, en orden:

```bash
jupyter nbconvert --to notebook --execute --inplace 01_exploracion_datos.ipynb
jupyter nbconvert --to notebook --execute --inplace 02_preparacion_datos.ipynb
jupyter nbconvert --to notebook --execute --inplace 03_grafo_similitud.ipynb
jupyter nbconvert --to notebook --execute --inplace 04_co_congestion.ipynb
jupyter nbconvert --to notebook --execute --inplace 05_recomendacion.ipynb
jupyter nbconvert --to notebook --execute --inplace 06_resumen.ipynb
```

Las pruebas de las implementaciones propias se ejecutan desde la raíz con:

```bash
pytest tests/
```

## Coordenadas de los nodos

`data/procesados/nodos_coordenadas.csv` y `municipios_centroides.csv` ya vienen en el repositorio. Asignan a cada NodoP el centroide de su municipio, unido por clave INEGI con el Marco Geoestadístico 2020; aproximan la ubicación del nodo, no la de su subestación. Para regenerarlos hace falta `shapely` y la copia GeoJSON del marco geoestadístico:

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/PhantomInsights/mexico-geojson.git
(cd mexico-geojson && git sparse-checkout set 2020)
python scripts/coordenadas_municipales.py --geojson mexico-geojson/2020/states \
    --catalogo "data/nodos/Catálogo NodosP Sistema Eléctrico Nacional (v2026-10-23) (1).xlsx" \
    --salida data/procesados
```

## Fuentes

- Centro Nacional de Control de Energía (2026). Precios Marginales Locales del MDA del SIN, agosto a octubre de 2026, y Catálogo de NodosP. https://www.cenace.gob.mx
- INEGI (2020). Marco Geoestadístico; copia GeoJSON en https://github.com/PhantomInsights/mexico-geojson
- Leskovec, J., Rajaraman, A. y Ullman, J. D. (2020). *Mining of Massive Datasets* (3.ª ed.). Cambridge University Press.
