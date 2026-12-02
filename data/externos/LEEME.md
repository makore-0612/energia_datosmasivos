# Capas externas

Capas geográficas que no vienen del CENACE y que usa la página web como contexto del mapa: centrales eléctricas, líneas de transmisión, proyectos de generación de la CFE y el contorno de los estados. Las genera `scripts/preparar_externos.py`, que descarga los originales en `data/externos/originales/` (fuera de git) y los reduce a archivos ligeros. Para regenerarlas basta con ejecutar `python scripts/preparar_externos.py` desde la raíz del repositorio; el script necesita `geopandas`.

| Archivo | Contenido | Origen |
|:--|:--|:--|
| `centrales.csv` | 1,567 centrales con coordenadas, tecnología, fase, capacidad en MW, generación en GWh, año de operación, empresa y municipio. Hay 906 en operación, con 95,457 MW. | PLANEAS, febrero de 2024 |
| `lineas.geojson` | 3,451 líneas de transmisión en operación con nombre, tensión y longitud; trazos simplificados a unos 300 m. | Abril de 2024 |
| `proyectos_cfe.csv` | 47 proyectos de generación de la CFE con coordenadas: 16 del plan de expansión y 31 del esquema mixto, con 16,800 MW en total. | CFE, compilado en 2026 |
| `estados.geojson` | Contorno simplificado de los 32 estados. | INEGI, escala 1:250,000 |

## Fuentes y cómo citarlas

Las cuatro capas vienen de dos repositorios públicos sin licencia declarada, así que se citan como fuentes secundarias. Las centrales, las líneas y los proyectos de la CFE vienen de github.com/IvanMGro/sistema-electrico-nacional-mx (commit 63e0b34), que no indica su origen; por los campos de las centrales (permiso de la CRE y manifestación de impacto ambiental de SEMARNAT) y el nombre del archivo, parecen compiladas de la plataforma PLANEAS y de datos públicos de la SENER, la CRE y la SEMARNAT. El contorno de los estados viene de github.com/IvanMGro/CENACE (commit d387142), material de un curso de análisis de datos del CENACE, y corresponde al marco geoestadístico del INEGI. El script descarga siempre esos commits, de modo que el resultado no cambia si los repositorios se actualizan.

## Precauciones

Las capas son de 2024, dos años antes que los precios, así que pueden faltar centrales y líneas recientes. Las líneas unen subestaciones, no NodosP, y no deben presentarse como las aristas del grafo de similitud, que une nodos con precios parecidos. Hay un grupo de centrales en el mar frente a Campeche, que parecen ser plataformas petroleras con generación propia. Las tecnologías se unificaron en ocho categorías ("Turbina Hidraulica" y "Carboelectrica" se escribían de dos formas); la clasificación original queda en `tecnologia_detalle`.
