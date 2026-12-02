import { useEffect, useState } from 'react';
import { cargarDatos } from '../hooks/useDatos';
import { formato } from '../lib/escalas';
import { BarrasH } from '../components/Graficas';
import { Formula, Codigo, NoFunciono, Tabla, Trazabilidad, extraerFuncion, REPO } from '../components/teoria/Piezas';
import { Encadenamiento, CurvaS, FrenteLSH, PageRankDemo, NdcgDemo } from '../components/teoria/Interactivos';
import fuenteSimilitud from '../../../src/algoritmos_similitud.py?raw';
import fuenteFrecuentes from '../../../src/algoritmos_frecuentes.py?raw';
import './Theory.css';

const SECCIONES = [
  { id: 'datos', titulo: 'Datos y preparación' },
  { id: 'similitud', titulo: 'Similitud de precios y LSH' },
  { id: 'grafo', titulo: 'Grafo, PageRank y comunidades' },
  { id: 'co-congestion', titulo: 'Co-congestión e itemsets frecuentes' },
  { id: 'recomendacion', titulo: 'Recomendación de ubicación' },
  { id: 'trazabilidad', titulo: 'Reproducibilidad y trazabilidad' },
  { id: 'referencias', titulo: 'Referencias y créditos' }
];

const REFERENCIAS = [
  'Centro Nacional de Control de Energía (2026). Precios Marginales Locales del MDA, Sistema Interconectado Nacional, agosto a octubre de 2026, y Catálogo de NodosP del Sistema Eléctrico Nacional, versión del 23 de octubre de 2026. https://www.cenace.gob.mx',
  'INEGI (2020). Marco Geoestadístico. Copia GeoJSON en https://github.com/PhantomInsights/mexico-geojson',
  'Leskovec, J., Rajaraman, A. y Ullman, J. D. (2020). Mining of Massive Datasets (3.ª ed.). Cambridge University Press.',
  'Aggarwal, C. C. (2016). Recommender Systems: The Textbook. Springer.',
  'Charikar, M. S. (2002). Similarity estimation techniques from rounding algorithms. En Proceedings of the 34th ACM Symposium on Theory of Computing, 380–388.',
  'Blondel, V. D., Guillaume, J.-L., Lambiotte, R. y Lefebvre, E. (2008). Fast unfolding of communities in large networks. Journal of Statistical Mechanics, P10008.',
  'Park, J. S., Chen, M.-S. y Yu, P. S. (1995). An effective hash-based algorithm for mining association rules. En Proceedings of ACM SIGMOD, 175–186.',
  'Savasere, A., Omiecinski, E. y Navathe, S. (1995). An efficient algorithm for mining association rules in large databases. En Proceedings of the 21st VLDB Conference, 432–444.',
  'Han, J., Pei, J. y Yin, Y. (2000). Mining frequent patterns without candidate generation. En Proceedings of ACM SIGMOD, 1–12.',
  'Mantegna, R. N. (1999). Hierarchical structure in financial markets. The European Physical Journal B, 11(1), 193–197.',
  'Kirschen, D. S. y Strbac, G. (2018). Fundamentals of Power System Economics (2.ª ed.). Wiley.'
];

const MODELOS = ['azar', 'media del CCR', 'popularidad', 'último mes', 'k-NN', 'k-NN por mes'];
const PERFILES = { bateria_4h: 'Batería', solar: 'Solar', eolica_nocturna: 'Eólica nocturna', carga_industrial_plana: 'Industria' };
const COLOR_MODELO = { azar: '#2F3E56', 'media del CCR': '#5B6F8F', popularidad: '#8D9BB0', 'último mes': '#C8D3E0', 'k-NN': '#7FA6E0', 'k-NN por mes': '#F2B33D' };

// Con HashRouter, el # de la URL es la ruta; el índice desplaza con scrollIntoView en vez de usar anclas
const irA = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

function Seccion({ id, numero, titulo, children }) {
  return (
    <section id={id} className="tarjeta seccion">
      <p className="subtitulo">Sección {numero}</p>
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

export default function Theory() {
  const [d, setD] = useState(null);
  const [perfil, setPerfil] = useState('bateria_4h');
  const [activa, setActiva] = useState(SECCIONES[0].id);

  useEffect(() => {
    let vigente = true;
    Promise.all(['metodologia.json', 'meta.json', 'co_congestion.json'].map(cargarDatos)).then(([m, meta, co]) => vigente && setD({ m, meta, co }));
    return () => {
      vigente = false;
    };
  }, []);

  // Resalta en el índice la sección que se está leyendo
  useEffect(() => {
    if (!d) return undefined;
    const alDesplazar = () => {
      let actual = SECCIONES[0].id;
      for (const s of SECCIONES) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.35) actual = s.id;
      }
      setActiva(actual);
    };
    alDesplazar();
    window.addEventListener('scroll', alDesplazar, { passive: true });
    return () => window.removeEventListener('scroll', alDesplazar);
  }, [d]);

  if (!d) return <div className="marcador">cargando…</div>;
  const { m, meta, co } = d;
  const pcy = Object.fromEntries(m.cong_pcy.map(r => [r.concepto, r.valor]));
  const elegida = m.sim_lsh_configuraciones.find(c => c.bandas === 16 && c.filas === 24);
  const extra = m.sim_extrapolacion[m.sim_extrapolacion.length - 1];
  const louvain = m.sim_comunidades_metodos[0];
  const metricas = MODELOS.map(mod => m.rec_metricas.find(r => r.perfil === perfil && r.modelo === mod)).filter(Boolean);
  const sensibilidad = variante => m.rec_sensibilidad_k.filter(r => r.perfil === 'bateria_4h' && r.variante === variante);
  const sistemicas = m.cong_efecto_sistemicas;
  const totalReglas = m.res_trazabilidad.find(r => r.id === 'R55')?.valor;

  return (
    <div className="theory">
      <nav className="indice" aria-label="Índice">
        <p className="subtitulo">Contenido</p>
        <ol>
          {SECCIONES.map(s => (
            <li key={s.id}>
              <button className={s.id === activa ? 'activa' : undefined} onClick={() => irA(s.id)}>
                {s.titulo}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <article className="documento">
        <header className="documento-encabezado">
          <p className="subtitulo">Métodos y cómo llegamos a cada resultado</p>
          <h1>Theory</h1>
          <p>
            Esta pestaña explica los métodos de datos masivos detrás de las otras dos: cómo se prepararon los datos, cómo se encontraron los nodos parecidos
            sin comparar todos los pares, cómo se buscaron comunidades y patrones de congestión, y cómo se construyó y evaluó el recomendador. Cada cifra
            sale de los notebooks del proyecto y aparece en la tabla de trazabilidad de la Sección 6. Los fragmentos de código son las implementaciones
            propias, tal como están en el repositorio.
          </p>
        </header>

        {/* ------------------------------------------------------------ 1 */}
        <Seccion id="datos" numero={1} titulo="Datos y preparación">
          <p>
            Los datos son los precios marginales locales (PML) del Mercado del Día en Adelanto del CENACE: un precio por nodo y por hora, de agosto a
            octubre de 2026, con {formato(meta.observaciones)} observaciones de {formato(meta.nodos_con_precio)} nodos. Cada precio se descompone en tres
            partes:
          </p>
          <Formula bloque tex={String.raw`\text{PML}_{i,t} = E_t + L_{i,t} + C_{i,t}`} />
          <p>
            La componente de energía <Formula tex="E_t" /> es idéntica en todos los nodos en cada hora, así que no distingue un lugar de otro. Por eso
            todo el análisis de similitud trabaja con la componente nodal <Formula tex="L + C" /> (pérdidas más congestión), que es la parte del precio
            que depende de la ubicación. Una hora-nodo cuenta como congestionada cuando <Formula tex={String.raw`|C| \geq 10`} /> $/MWh: el valor
            absoluto, porque la congestión tiene dos sentidos (el precio sube del lado que no recibe suficiente energía y baja del lado que no puede
            sacarla).
          </p>
          <p>
            La preparación pasó los seis CSV ({formato(m.prep_formatos[0]['MB en disco'])} MB) a Parquet particionado por mes (
            {formato(m.prep_formatos[1]['MB en disco'])} MB), construyó matrices hora × nodo y agrupó los nodos gemelos: los que tienen una correlación
            de su componente nodal de al menos 0.999 se unen en una clase, por componentes conexas, y cada clase tiene un representante. Así, los{' '}
            {formato(meta.nodos_completos)} nodos completos se reducen a {formato(meta.clases_gemelos)} clases, y los grafos trabajan con los
            representantes.
          </p>
          <Encadenamiento filas={m.prep_sensibilidad_gemelos} />
          <NoFunciono>
            <p>
              Los umbrales más bajos parecían razonables, pero las componentes conexas encadenan: con 0.99 la clase mayor tendría 1,111 nodos y un par
              dentro de ella con correlación de 0.087. El enlace completo evita el encadenamiento, pero con 0.999 fragmenta en 697 clases. Se
              conservaron las componentes conexas con 0.999.
            </p>
          </NoFunciono>
          <p>
            Para buscar patrones de congestión, cada hora se convirtió en una canasta de compras: sus ítems son las clases cuyo representante tuvo
            una congestión inusual (al menos su propio percentil 90 y 10 $/MWh), con su signo. Tomar todos los nodos con{' '}
            <Formula tex={String.raw`|C| \geq 10`} /> daba una mediana de {formato(m.prep_sensibilidad_canastas[0]['mediana de ítems'])} ítems por
            canasta, imposible para los algoritmos de itemsets frecuentes; con el percentil propio y colapsando gemelos, la mediana es de 1 y la media
            de 41.
          </p>
        </Seccion>

        {/* ------------------------------------------------------------ 2 */}
        <Seccion id="similitud" numero={2} titulo="Similitud de precios y LSH">
          <p>
            Dos nodos se parecen si su componente nodal sube y baja al mismo tiempo. Si <Formula tex="z_i" /> es la serie estandarizada del nodo{' '}
            <Formula tex="i" /> en sus <Formula tex="T" /> horas, el coseno entre dos series es exactamente su correlación de Pearson:
          </p>
          <Formula bloque tex={String.raw`\cos(z_i, z_j) = \frac{z_i \cdot z_j}{\lVert z_i\rVert \lVert z_j\rVert} = \frac{z_i \cdot z_j}{T} = \rho_{ij}`} />
          <p>
            Encontrar los 10 vecinos de cada nodo comparando todos los pares cuesta <Formula tex="n^2 T" /> operaciones. El LSH con hiperplanos
            aleatorios lo evita: cada serie recibe una firma de bits según de qué lado queda de cada hiperplano, dos series correlacionadas comparten
            casi todos sus bits, y la firma se parte en <Formula tex="b" /> bandas de <Formula tex="r" /> bits. Un par se vuelve candidato si coincide
            en una banda completa, con probabilidad
          </p>
          <Formula bloque tex={String.raw`P(\text{candidato}) = 1 - \left(1 - s^{r}\right)^{b}, \qquad s = 1 - \frac{\arccos \rho}{\pi}.`} />
          <CurvaS configuraciones={m.sim_lsh_configuraciones} />
          <p>
            Se probaron seis configuraciones. La elegida, 16 bandas de 24 filas, revisa el {formato(elegida['% de todos los pares'], 1)} % de los pares
            y recupera el {formato(100 * elegida['recall@10'], 1)} % de los vecinos verdaderos (recall@10). Más filas revisan menos pares pero pierden
            vecinos; más bandas, lo contrario.
          </p>
          <FrenteLSH configuraciones={m.sim_lsh_configuraciones} />
          <Codigo titulo="firmas_hiperplanos y lsh_candidatos" archivo="src/algoritmos_similitud.py" codigo={`${extraerFuncion(fuenteSimilitud, 'firmas_hiperplanos')}\n\n\n${extraerFuncion(fuenteSimilitud, 'lsh_candidatos')}`} />
          <p>
            Con los datos de este proyecto el método exacto cabe sin problema en una computadora: la matriz de correlaciones pesa{' '}
            {formato(1000 * m.sim_extrapolacion[0]['exacto: GB de la matriz'])} MB. La extrapolación del notebook 03 muestra cuándo deja de caber: con
            un año de datos y {formato(extra.nodos)} nodos, la matriz exacta ocuparía {formato(extra['exacto: GB de la matriz'])} GB, mientras que las
            firmas de LSH ocuparían {formato(extra['LSH: MB de firmas'], 1)} MB y el método exacto haría unas {formato(extra['exacto / LSH en operaciones'])}{' '}
            veces más operaciones.
          </p>
          <Tabla
            filas={m.sim_extrapolacion}
            columnas={[
              { clave: 'escenario', nombre: 'Escenario' },
              { clave: 'nodos', nombre: 'Nodos', decimales: 0 },
              { clave: 'exacto: GB de la matriz', nombre: 'Exacto: GB', decimales: 2 },
              { clave: 'LSH: MB de firmas', nombre: 'LSH: MB de firmas', decimales: 1 },
              { clave: 'exacto / LSH en operaciones', nombre: 'Exacto / LSH', decimales: 1 }
            ]}
          />
          <NoFunciono titulo="Una nota sobre Spark">
            <p>
              El mismo LSH se probó con BucketedRandomProjectionLSH de Spark. Con los 2,457 nodos fue muy lento en una sola máquina y el proceso se
              detuvo; con los 414 representantes recuperó todos los pares por encima del umbral. Para este tamaño de problema, la implementación en
              NumPy fue más que suficiente.
            </p>
          </NoFunciono>
        </Seccion>

        {/* ------------------------------------------------------------ 3 */}
        <Seccion id="grafo" numero={3} titulo="Grafo, PageRank y comunidades">
          <p>
            Con los vecinos se construye un grafo kNN: cada representante se une con sus 10 vecinos más correlacionados (hay arista si cualquiera de
            los dos está entre los vecinos del otro), con peso igual a la correlación. Sobre ese grafo se calculó PageRank, la probabilidad
            estacionaria de un paseo aleatorio que sigue aristas con probabilidad <Formula tex={String.raw`\beta = 0.85`} /> y salta al azar con
            probabilidad <Formula tex={String.raw`1-\beta`} />:
          </p>
          <Formula bloque tex={String.raw`r = \beta M r + (1-\beta)\,\frac{\mathbf{1}}{n}`} />
          <PageRankDemo />
          <p>
            La implementación propia, por iteración de potencia, coincide con la de networkx con un error máximo del orden de{' '}
            <Formula tex={String.raw`10^{-13}`} />. En un grafo de similitud, un PageRank alto indica un nodo cuyo precio se parece al de muchos otros:
            un comportamiento típico de su región.
          </p>
          <Codigo titulo="pagerank" archivo="src/algoritmos_similitud.py" codigo={extraerFuncion(fuenteSimilitud, 'pagerank')} />
          <p>
            Las comunidades se buscaron con Louvain, que maximiza la modularidad, y con propagación de etiquetas. Louvain encontró{' '}
            {louvain.comunidades} comunidades con modularidad de {formato(louvain.modularidad, 3)}. Para saber si se parecen a la jerarquía del CENACE
            se compararon con el índice de Rand ajustado (ARI) y la información mutua normalizada (NMI):
          </p>
          <Tabla
            filas={m.sim_comunidades_metodos}
            columnas={[
              { clave: 'método', nombre: 'Método' },
              { clave: 'comunidades', nombre: 'Comunidades', decimales: 0 },
              { clave: 'modularidad', nombre: 'Modularidad', decimales: 3 },
              { clave: 'ARI ccr', nombre: 'ARI centro de control', decimales: 3 },
              { clave: 'NMI region_transmision', nombre: 'NMI región de transmisión', decimales: 3 },
              { clave: 'NMI zona_carga', nombre: 'NMI zona de carga', decimales: 3 }
            ]}
          />
          <p>
            Las comunidades son regiones geográficas continuas que se parecen más a las regiones de transmisión (definidas alrededor de los enlaces que
            se saturan) que a los centros de control, que son una división operativa.
          </p>
          <NoFunciono titulo="Una precaución">
            <p>
              Las comunidades cambian entre meses: comparadas con las del periodo completo, las de agosto tienen un ARI de{' '}
              {formato(m.sim_estabilidad_meses[0].agosto, 2)} y las de octubre de {formato(m.sim_estabilidad_meses[0].octubre, 2)}. Por eso el
              recomendador no usa las comunidades del periodo completo, que incluyen octubre, sino las recalcula con agosto y con septiembre.
            </p>
          </NoFunciono>
        </Seccion>

        {/* ------------------------------------------------------------ 4 */}
        <Seccion id="co-congestion" numero={4} titulo="Co-congestión e itemsets frecuentes">
          <p>
            Con las canastas horarias, la pregunta es qué clases se congestionan juntas. Es el problema clásico de los itemsets frecuentes: un conjunto
            de ítems es frecuente si aparece en al menos una fracción mínima de las canastas (su soporte). A partir de los itemsets se forman reglas de
            asociación <Formula tex={String.raw`X \Rightarrow Y`} />:
          </p>
          <Formula
            bloque
            tex={String.raw`\text{conf}(X \Rightarrow Y) = \frac{\text{sop}(X \cup Y)}{\text{sop}(X)}, \qquad \text{lift}(X \Rightarrow Y) = \frac{\text{conf}(X \Rightarrow Y)}{\text{sop}(Y)}.`}
          />
          <p>
            Un lift mayor que 1 indica que X y Y coinciden más de lo que coincidirían por azar. Antes de contar, se separaron las{' '}
            {formato(sistemicas[0]['horas sistémicas incluidas'])} horas sistémicas, con más de 100 ítems: en ellas medio país se congestiona a la vez y
            aportan casi todos los pares, de modo que con todas las horas habría {formato(sistemicas[0]['pares frecuentes'])} pares frecuentes que solo
            dicen "todo se satura junto". Los patrones se buscaron en las {formato(Number(pcy['canastas (horas locales)']))} horas restantes.
          </p>
          <p>
            A-Priori cuenta en una primera pasada los ítems y en la segunda solo los pares cuyos dos ítems son frecuentes. PCY aprovecha la memoria
            libre de la primera pasada para contar los pares por cubeta de una tabla hash y descarta en la segunda los pares de cubetas no frecuentes.
            Con el mismo resultado, PCY llevó la cuenta de {formato(Number(pcy['pares contados en la pasada 2, PCY']))} pares contra{' '}
            {formato(Number(pcy['pares contados en la pasada 2, A-Priori']))} de A-Priori, con un bitmap de{' '}
            {formato(Number(pcy['memoria del bitmap (bytes)']))} bytes.
          </p>
          <Codigo titulo="pcy_pares" archivo="src/algoritmos_frecuentes.py" codigo={extraerFuncion(fuenteFrecuentes, 'pcy_pares')} />
          <p>
            SON parte las canastas en fragmentos, busca los itemsets frecuentes de cada uno con el soporte proporcional y verifica los candidatos en una
            segunda pasada; es el esquema que se usa en MapReduce. Dio exactamente lo mismo que el cálculo global, pero con fragmentos más pequeños los
            candidatos falsos se disparan:
          </p>
          <Tabla
            filas={m.cong_son}
            columnas={[
              { clave: 'k máximo', nombre: 'Tamaño máximo', decimales: 0 },
              { clave: 'fragmentos', nombre: 'Fragmentos' },
              { clave: 'candidatos (fase 1)', nombre: 'Candidatos', decimales: 0 },
              { clave: 'itemsets frecuentes', nombre: 'Frecuentes', decimales: 0 },
              { clave: 'segundos SON', nombre: 'Segundos', decimales: 1 }
            ]}
          />
          <p>
            FP-Growth comprime las canastas en un árbol de prefijos y extrae los itemsets sin generar candidatos. Al bajar el soporte mínimo, el número
            de itemsets de hasta cuatro ítems crece de forma explosiva, porque la congestión regional hace que muchos ítems aparezcan juntos:
          </p>
          <BarrasH
            activa
            anchoEtiqueta={110}
            datos={m.cong_fpgrowth_soportes.map(r => ({ etiqueta: `soporte ${formato(100 * r.soporte, 1)} %`, valor: r.total, color: '#7FA6E0' }))}
          />
          {m.cong_spark?.length > 0 && (
            <p>
              El mismo cálculo con el FP-Growth de Spark dio los mismos itemsets y las mismas {formato(m.cong_spark[0]['reglas propias'])} reglas que la
              implementación propia con soporte de 3 %.
            </p>
          )}
          <p>
            Con confianza de al menos 0.5 resultaron {totalReglas ? formato(Number(totalReglas)) : 'decenas de miles de'} reglas. Las de mayor lift forman
            un corredor del Golfo a la península, y muy pocas mezclan signos ("cuando aquí sube, allá baja"), que sería la huella de una restricción
            entre dos zonas. Ninguna regla entre zonas distintas involucra a Noreste: sus congestiones no coinciden de forma frecuente con las de otras
            regiones. El Dashboard tiene una tabla con {formato(co.reglas_tabla.length)} de estas reglas.
          </p>
          <NoFunciono>
            <p>
              Incluir las horas sistémicas parecía lo natural, pero producía más de cien mil pares frecuentes que solo describían congestión
              generalizada. Separarlas fue la decisión de diseño que hizo útiles las reglas.
            </p>
          </NoFunciono>
        </Seccion>

        {/* ------------------------------------------------------------ 5 */}
        <Seccion id="recomendacion" numero={5} titulo="Recomendación de ubicación">
          <p>
            No hay usuarios ni calificaciones, así que el recomendador es basado en contenido. El usuario es un perfil horario (una batería de 4 horas,
            un parque solar, uno eólico nocturno o una industria que consume parejo), el ítem es uno de los 414 representantes y la utilidad es lo que el
            perfil obtendría en ese nodo: el precio capturado para un generador, menos el precio pagado para una carga y el spread diario para la
            batería.
          </p>
          <Formula bloque tex={String.raw`u_i = \frac{\sum_t w_{h(t)}\,\text{PML}_{i,t}}{\sum_t w_{h(t)}}`} />
          <p>
            La evaluación respeta el tiempo: el modelo aprende con atributos de agosto y la utilidad de septiembre, y predice octubre con atributos de
            septiembre; octubre solo se usa para evaluar. Cada nodo se describe con un vector de cinco números (su utilidad del mes, tres componentes de
            una SVD de su perfil horario y su PageRank en el grafo del mes), y una regresión k-NN predice su utilidad con la de sus vecinos. Se compara
            contra cuatro líneas base y con tres métricas: NDCG@10 (calidad de los primeros diez), Precision@10 y el Spearman de la lista completa.
          </p>
          <NdcgDemo />
          <div className="demo-controles">
            <span className="subtitulo">perfil</span>
            {Object.entries(PERFILES).map(([clave, nombre]) => (
              <button key={clave} className={clave === perfil ? 'activo' : undefined} onClick={() => setPerfil(clave)}>
                {nombre}
              </button>
            ))}
          </div>
          <div className="dos-columnas">
            <div>
              <p className="subtitulo">NDCG@10 en octubre</p>
              <BarrasH activa maximo={1} decimales={2} anchoEtiqueta={104} datos={metricas.map(r => ({ etiqueta: r.modelo, valor: r['NDCG@10'], color: COLOR_MODELO[r.modelo] }))} />
            </div>
            <div>
              <p className="subtitulo">Spearman de la lista completa</p>
              <BarrasH activa maximo={1} decimales={2} anchoEtiqueta={104} datos={metricas.map(r => ({ etiqueta: r.modelo, valor: Math.max(0, r.Spearman), color: COLOR_MODELO[r.modelo] }))} />
            </div>
          </div>
          <p>
            Las líneas base que repiten el pasado (popularidad y último mes) son muy difíciles de superar, porque los buenos lugares son estables de un
            mes a otro: el Spearman entre septiembre y octubre va de {formato(m.rec_persistencia[1].bateria_4h, 2)} para la batería a{' '}
            {formato(m.rec_persistencia[1].solar, 2)} para el solar.
          </p>
          <NoFunciono>
            <p>
              El k-NN original estandarizaba los atributos de septiembre con las medias de agosto. Como los precios de septiembre fueron mucho más altos,
              cada nodo caía cerca de vecinos más extremos: con <Formula tex="k = 1" /> el Spearman de la batería era de{' '}
              {formato(sensibilidad('k-NN')[0]?.Spearman, 2)}. Estandarizar cada mes con sus propias medias lo corrige (
              {formato(sensibilidad('k-NN por mes')[0]?.Spearman, 2)} con <Formula tex="k = 1" />), pero esa corrección se decidió después de ver
              octubre, así que su resultado es optimista. Además, en la página la lista de la batería excluye la interconexión con Belice; por eso dice 7
              aciertos de 10 y el notebook 05, con Belice, dice 8.
            </p>
          </NoFunciono>
        </Seccion>

        {/* ------------------------------------------------------------ 6 */}
        <Seccion id="trazabilidad" numero={6} titulo="Reproducibilidad y trazabilidad">
          <p>
            Todo se puede regenerar desde el repositorio. Los notebooks se ejecutan en orden: 01 (exploración), 02 (preparación), 03 (similitud y
            grafo), 04 (co-congestión), 05 (recomendación) y 06 (resumen). Las implementaciones propias están en <code>src/</code> con sus pruebas en{' '}
            <code>tests/</code>, y los datos de esta página salen de <code>scripts/preparar_externos.py</code> y <code>scripts/exportar_web.py</code>. La
            tabla de trazabilidad del notebook 06 registra cada cifra con el notebook, la sección y el archivo de donde sale:
          </p>
          <Trazabilidad filas={m.res_trazabilidad} />
          <p className="nota-pequena">
            Repositorio:{' '}
            <a href={REPO.replace('/blob/main', '')} target="_blank" rel="noreferrer">
              github.com/makore-0612/energia_datosmasivos
            </a>
          </p>
        </Seccion>

        {/* ------------------------------------------------------------ 7 */}
        <section id="referencias" className="tarjeta seccion creditos">
          <p className="subtitulo">Sección 7</p>
          <h2>Referencias y créditos</h2>
          <ol className="referencias">
            {REFERENCIAS.map(r => (
              <li key={r}>{r}</li>
            ))}
          </ol>
          <p className="subtitulo">Conjuntos de datos</p>
          <ul className="fuentes">
            {(meta.fuentes ?? []).map(f => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <p className="nota-curso">
            Creada a partir de las notas del curso Datos Masivos II, impartido en la Licenciatura en Ciencia de Datos por el D.C.E.B.P. Edgardo Galán
            Vásquez.
          </p>
        </section>
      </article>
    </div>
  );
}
