import { useEffect, useMemo, useState } from 'react';
import { cargarDatos, filasDeColumnas } from '../hooks/useDatos';
import { formato, secuencial, NOMBRE_CCR, MESES, TECNOLOGIAS, rampa } from '../lib/escalas';
import { BarrasH, BarrasDivergentes } from '../components/Graficas';
import { MapaMetrica, LeyendaGradiente, MapaCalor, SerieHoraria, Cajas, ESCALA_AZUL, ESCALA_ROJA, ESCALA_ENERGIA } from '../components/dash/Componentes';
import TablaReglas from '../components/dash/TablaReglas';
import './Dashboard.css';

const ARCHIVOS = { nodos: 'nodos.json', resumen: 'resumen.json', horaria: 'horaria.json', infra: 'infraestructura.json', meta: 'meta.json', estados: 'estados.geojson', co: 'co_congestion.json' };
const PERIODOS = [
  { clave: 'todos', nombre: 'Tres meses' },
  { clave: '8', nombre: 'Agosto' },
  { clave: '9', nombre: 'Septiembre' },
  { clave: '10', nombre: 'Octubre' }
];
const CCR = ['NOROESTE', 'NORTE', 'NORESTE', 'OCCIDENTAL', 'CENTRAL', 'ORIENTAL', 'PENINSULAR'];
const DIVERGENTE_SIGNO = rampa(['#4C8DF6', '#7FA6E0', '#2F3E56', '#E99A8E', '#E5484D']);

// Métricas del mapa: valor por nodo según el periodo (k = índice del mes o null para los tres meses)
const METRICAS = {
  precio: {
    nombre: 'Precio medio',
    valor: (n, k) => (k === null ? n.pml : n.mes[k]?.[0] ?? null),
    escala: v => secuencial((v - 750) / (2400 - 750)),
    leyenda: { escala: t => secuencial(t), minimo: 750, maximo: 2400, unidad: ' $/MWh' },
    texto: v => `Precio medio: ${formato(v)} $/MWh`
  },
  congestion: {
    nombre: 'Congestión con signo',
    valor: (n, k) => (k === null ? (n.cong_pos ?? 0) - (n.cong_neg ?? 0) : n.mes[k] ? n.mes[k][1] - n.mes[k][2] : null),
    escala: v => DIVERGENTE_SIGNO(0.5 + v / 2),
    leyenda: { escala: t => DIVERGENTE_SIGNO(t), minimo: -100, maximo: 100, unidad: ' %' },
    texto: v => `${v >= 0 ? 'Falta' : 'Sobra'} energía: diferencia de ${formato(Math.abs(100 * v))} puntos entre horas con precio arriba y abajo`
  },
  spread: {
    nombre: 'Spread de batería',
    valor: (n, k) => (k === null ? n.spread : n.mes[k]?.[3] ?? null),
    escala: v => secuencial((v - 1000) / (4500 - 1000)),
    leyenda: { escala: t => secuencial(t), minimo: 1000, maximo: 4500, unidad: ' $/MWh' },
    texto: v => `Spread diario: ${formato(v)} $/MWh`
  }
};

function useDatosDashboard() {
  const [d, setD] = useState(null);
  useEffect(() => {
    let vigente = true;
    Promise.all(Object.entries(ARCHIVOS).map(([clave, archivo]) => cargarDatos(archivo).then(v => [clave, v]))).then(
      pares => vigente && setD(Object.fromEntries(pares))
    );
    return () => {
      vigente = false;
    };
  }, []);
  return d;
}

export default function Dashboard() {
  const d = useDatosDashboard();
  const [periodo, setPeriodo] = useState('todos');
  const [grupo, setGrupo] = useState('SIN');
  const [metrica, setMetrica] = useState('precio');
  const [rango, setRango] = useState(null);

  const nodos = useMemo(() => (d ? filasDeColumnas(d.nodos) : []), [d]);
  const k = periodo === 'todos' ? null : [8, 9, 10].indexOf(Number(periodo));

  // Rango de la serie: el del zoom o, si no hay, el del periodo elegido
  const rangoSerie = useMemo(() => {
    if (!d) return [0, 0];
    if (rango) return rango;
    if (periodo === 'todos') return [0, d.horaria.tiempo.length - 1];
    const mes = `-${String(periodo).padStart(2, '0')}-`;
    const idx = d.horaria.tiempo.map((t, i) => (t.includes(mes) ? i : -1)).filter(i => i >= 0);
    return [idx[0], idx[idx.length - 1]];
  }, [d, rango, periodo]);

  if (!d) return <div className="marcador">cargando datos…</div>;

  const indicador = (p, g) => d.resumen.indicadores.find(r => r.periodo === p && r.grupo === g);
  const fila = indicador(periodo, grupo);
  const nombreGrupo = grupo === 'SIN' ? 'todo el SIN' : NOMBRE_CCR[grupo];
  const enGrupo = n => grupo === 'SIN' || n.ccr === grupo;

  const indicadores = [
    { etiqueta: 'PML medio', valor: formato(fila.pml_medio), unidad: '$/MWh' },
    { etiqueta: 'PML mediano', valor: formato(fila.pml_mediana), unidad: '$/MWh' },
    { etiqueta: 'Precio máximo', valor: formato(fila.pml_max), unidad: '$/MWh' },
    { etiqueta: 'Horas-nodo con congestión', valor: formato(fila.pct_congestion, 1), unidad: '%' },
    { etiqueta: 'Spread diario medio', valor: formato(fila.spread_medio), unidad: '$/MWh' },
    { etiqueta: 'Capacidad en operación', valor: formato(fila.mw_operacion / 1000, 1), unidad: 'GW' }
  ];

  // Mapa de calor de la energía (igual en todo el país)
  const calor = d.resumen.energia_dia_hora;
  const valoresCalor = calor.mediana[periodo];
  const planoCalor = valoresCalor.flat().filter(v => v !== null);

  // Congestión con signo por hora y centro de control
  const signoHora = signo => CCR.map(c => {
    const r = d.resumen.congestion_signo_hora.find(x => x.signo === signo && x.ccr === c);
    return Array.from({ length: 24 }, (_, h) => r?.[String(h + 1)] ?? null);
  });
  const filasCCR = CCR.map(c => ({ clave: c, nombre: NOMBRE_CCR[c] }));

  // Centrales por tecnología en el grupo elegido
  const totales = d.infra.totales.filter(t => (grupo === 'SIN' ? CCR.includes(t.ccr) : t.ccr === grupo));
  const suma = fase => {
    const m = new Map();
    totales.filter(t => t.fase === fase).forEach(t => m.set(t.tecnologia, (m.get(t.tecnologia) ?? 0) + t.cap_mw));
    return [...m].map(([etiqueta, valor]) => ({ etiqueta, valor, color: TECNOLOGIAS[etiqueta] ?? '#C8D3E0' })).sort((a, b) => b.valor - a.valor);
  };
  const operacion = suma('En operación');
  const enCamino = ['En construcción', 'En proyecto con permiso de la CRE'].map(f => ({ fase: f, mw: suma(f).reduce((a, x) => a + x.valor, 0) }));

  // Spread por centro de control en el periodo
  const gruposSpread = CCR.map(c => ({
    clave: c,
    nombre: NOMBRE_CCR[c],
    valores: nodos.filter(n => n.ccr === c).map(n => (k === null ? n.spread : n.mes[k]?.[3])).filter(v => v !== null && v !== undefined)
  }));

  // Nodos extremos por precio medio en el periodo y grupo
  const conPrecio = nodos
    .filter(n => enGrupo(n) && !n.interconexion)
    .map(n => ({ ...n, valor: k === null ? n.pml : n.mes[k]?.[0] }))
    .filter(n => n.valor !== null && n.valor !== undefined)
    .sort((a, b) => b.valor - a.valor);
  const caros = conPrecio.slice(0, 8);
  const baratos = conPrecio.slice(-8).reverse();

  const met = METRICAS[metrica];
  const serie = d.horaria.series[grupo] ?? d.horaria.series.SIN;

  return (
    <div className="dashboard">
      <header className="dashboard-encabezado">
        <div>
          <p className="subtitulo">Precios marginales locales del MDA · {nombreGrupo}</p>
          <h1>Dashboard</h1>
        </div>
        <div className="dashboard-filtros">
          <div className="filtros" role="group" aria-label="Periodo">
            {PERIODOS.map(p => (
              <button
                key={p.clave}
                className={p.clave === periodo ? 'activo' : undefined}
                onClick={() => {
                  setPeriodo(p.clave);
                  setRango(null);
                }}
              >
                {p.nombre}
              </button>
            ))}
          </div>
          <div className="filtros" role="group" aria-label="Centro de control">
            {['SIN', ...CCR].map(c => (
              <button key={c} className={c === grupo ? 'activo' : undefined} onClick={() => setGrupo(c)}>
                {c === 'SIN' ? 'SIN' : NOMBRE_CCR[c]}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="bento">
        {indicadores.map(i => (
          <div key={i.etiqueta} className="tarjeta kpi">
            <span className="subtitulo">{i.etiqueta}</span>
            <strong>
              {i.valor} <small>{i.unidad}</small>
            </strong>
          </div>
        ))}

        <section className="tarjeta mosaico mosaico-mapa">
          <div className="mosaico-encabezado">
            <h3>Mapa de nodos</h3>
            <div className="filtros chico" role="group" aria-label="Métrica del mapa">
              {Object.entries(METRICAS).map(([clave, m]) => (
                <button key={clave} className={clave === metrica ? 'activo' : undefined} onClick={() => setMetrica(clave)}>
                  {m.nombre}
                </button>
              ))}
            </div>
          </div>
          <p className="lectura">Pasa el cursor sobre un nodo para ver sus datos; haz clic para filtrar todo por su centro de control.</p>
          <MapaMetrica
            nodos={nodos}
            estados={d.estados}
            valor={n => met.valor(n, k)}
            escala={met.escala}
            etiquetaValor={v => (v === null ? 'sin dato' : met.texto(v))}
            grupo={grupo}
            alElegirGrupo={setGrupo}
          />
          <LeyendaGradiente {...met.leyenda} />
        </section>

        <section className="tarjeta mosaico mosaico-calor">
          <h3>Energía común por día de la semana y hora</h3>
          <p className="lectura">La base del precio es igual en todo el país; sube en las noches entre semana.</p>
          <MapaCalor
            filas={calor.dias.map((dia, i) => ({ clave: i, nombre: dia }))}
            columnas={calor.horas}
            valores={valoresCalor}
            escala={ESCALA_ENERGIA}
            minimo={Math.min(...planoCalor)}
            maximo={Math.max(...planoCalor)}
            unidad=" $/MWh"
          />
        </section>

        <section className="tarjeta mosaico mosaico-signo">
          <h3>Congestión por hora y centro de control</h3>
          <p className="lectura">Arriba, horas en que falta energía (rojo); abajo, horas en que sobra (azul). Tres meses.</p>
          <MapaCalor filas={filasCCR} columnas={calor.horas} valores={signoHora('positiva')} escala={ESCALA_ROJA} minimo={0} maximo={100} unidad=" %" resaltada={grupo === 'SIN' ? null : grupo} alElegirFila={c => setGrupo(c === grupo ? 'SIN' : c)} />
          <MapaCalor filas={filasCCR} columnas={calor.horas} valores={signoHora('negativa')} escala={ESCALA_AZUL} minimo={0} maximo={100} unidad=" %" resaltada={grupo === 'SIN' ? null : grupo} alElegirFila={c => setGrupo(c === grupo ? 'SIN' : c)} />
        </section>

        <section className="tarjeta mosaico mosaico-serie">
          <div className="mosaico-encabezado">
            <h3>Serie horaria del precio · {nombreGrupo}</h3>
            {rango && (
              <button className="boton-texto" onClick={() => setRango(null)}>
                quitar zoom
              </button>
            )}
          </div>
          <p className="lectura">
            Línea clara: energía común. Banda: PML entre nodos (5 % a 95 %) y su mediana. Abajo: fracción de nodos con precio empujado hacia arriba (rojo) o
            hacia abajo (azul) por la congestión. Arrastra sobre la gráfica para acercar; doble clic para regresar.
          </p>
          <SerieHoraria tiempo={d.horaria.tiempo} energia={d.horaria.energia} serie={serie} rango={rangoSerie} alCambiarRango={setRango} />
        </section>

        <section className="tarjeta mosaico mosaico-centrales">
          <h3>Centrales en operación · {nombreGrupo}</h3>
          <p className="lectura">MW por tecnología (PLANEAS, 2024).</p>
          <BarrasH activa datos={operacion} anchoEtiqueta={138} />
          <p className="lectura pie">
            En camino: {enCamino.map(e => `${formato(e.mw)} MW ${e.fase.replace(/^En /, "en ")}`).join(' y ')}.
          </p>
        </section>

        <section className="tarjeta mosaico mosaico-spread">
          <h3>Spread diario por región</h3>
          <p className="lectura">Lo que ganaría una batería de 4 horas, por nodo. {PERIODOS.find(p => p.clave === periodo).nombre}.</p>
          <Cajas grupos={gruposSpread} colores={d.meta.colores_ccr} resaltado={grupo} alElegir={setGrupo} unidad=" $/MWh" />
        </section>

        <section className="tarjeta mosaico mosaico-meses">
          <h3>Congestión por mes · {nombreGrupo}</h3>
          <p className="lectura">Horas-nodo con alguna línea llena.</p>
          <BarrasH
            activa
            maximo={100}
            decimales={1}
            unidad=" %"
            datos={[8, 9, 10].map(m => ({
              etiqueta: MESES[m],
              valor: indicador(String(m), grupo).pct_congestion,
              color: periodo === String(m) || periodo === 'todos' ? '#C8D3E0' : '#2F3E56'
            }))}
          />
          <BarrasDivergentes
            activa
            maximo={80}
            etiquetaIzq="sobra energía"
            etiquetaDer="falta energía"
            datos={[8, 9, 10].map(m => ({
              etiqueta: MESES[m],
              izq: indicador(String(m), grupo).pct_congestion_neg,
              der: indicador(String(m), grupo).pct_congestion_pos
            }))}
          />
        </section>

        <section className="tarjeta mosaico mosaico-extremos">
          <h3>Nodos extremos · {nombreGrupo}</h3>
          <div className="extremos">
            {[
              ['Más caros', caros],
              ['Más baratos', baratos]
            ].map(([titulo, lista]) => (
              <table key={titulo}>
                <caption className="subtitulo">{titulo}</caption>
                <tbody>
                  {lista.map(n => (
                    <tr key={n.nodo}>
                      <td>
                        {n.nombre} <small>{n.nodo}</small>
                      </td>
                      <td>{NOMBRE_CCR[n.ccr] ?? n.ccr}</td>
                      <td className="numero">{formato(n.valor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
          <p className="lectura pie">
            Precio medio en $/MWh, sin interconexiones internacionales. Precios negativos en el periodo: {formato(fila.precios_negativos)}.
          </p>
        </section>

        <section className="tarjeta mosaico mosaico-reglas">
          <h3>Reglas de co-congestión · {nombreGrupo}</h3>
          <p className="lectura">
            Patrones que se repitieron en las {formato(d.co.horas_reglas)} horas sin congestión generalizada de los tres meses: cuando las zonas de la
            izquierda se saturan, las de la derecha también. ▲ el precio sube (falta energía); ▼ baja (sobra energía). Haz clic en los encabezados
            numéricos para ordenar.
          </p>
          <TablaReglas reglas={d.co.reglas_tabla} horas={d.co.horas_reglas} grupo={grupo} />
        </section>
      </div>
    </div>
  );
}
