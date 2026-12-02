import { useMemo, useRef, useState } from 'react';
import { ANCHO, ALTO, proyectar } from '../../lib/proyeccion';
import { formato, rampa, NOMBRE_CCR } from '../../lib/escalas';

// Piezas del dashboard: mapa con métrica, mapas de calor, serie horaria con zoom, cajas y tabla.
// Son SVG sencillos; el estado de filtros vive en la página.

export const ESCALA_AZUL = rampa(['#162036', '#25406B', '#3B6BB8', '#7FA6E0', '#DCE6F5']);
export const ESCALA_ROJA = rampa(['#1D1A2A', '#5A2433', '#A3343F', '#E5484D', '#F7B4A8']);
export const ESCALA_ENERGIA = rampa(['#1B2A41', '#3F557A', '#C8D3E0', '#F2B33D', '#E5484D']);
const color = c => `rgb(${c.map(v => Math.round(v)).join(',')})`;

// Cuadro flotante que sigue al cursor dentro de un contenedor relativo
export function useInfo() {
  const [info, setInfo] = useState(null);
  const mostrar = (evento, contenido) => {
    const caja = evento.currentTarget.ownerSVGElement?.parentElement?.getBoundingClientRect() ?? evento.currentTarget.parentElement.getBoundingClientRect();
    setInfo({ x: evento.clientX - caja.left, y: evento.clientY - caja.top, contenido });
  };
  const ocultar = () => setInfo(null);
  const Cuadro = () =>
    info && (
      <div className="info-flotante" style={{ left: info.x + 12, top: info.y + 12 }}>
        {info.contenido}
      </div>
    );
  return { mostrar, ocultar, Cuadro };
}

// ---------------------------------------------------------------- mapa
function trazoEstados(geojson) {
  let d = '';
  for (const f of geojson.features) {
    const poligonos = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const p of poligonos) {
      d += p[0].map(([lon, lat], i) => `${i ? 'L' : 'M'}${proyectar(lon, lat).map(v => v.toFixed(1)).join(',')}`).join('') + 'Z';
    }
  }
  return d;
}

export function MapaMetrica({ nodos, estados, valor, escala, etiquetaValor, grupo, alElegirGrupo }) {
  const contorno = useMemo(() => (estados ? trazoEstados(estados) : ''), [estados]);
  const puntos = useMemo(
    () => nodos.filter(n => n.lat_mapa !== null).map(n => ({ n, xy: proyectar(n.lon_mapa, n.lat_mapa) })),
    [nodos]
  );
  const { mostrar, ocultar, Cuadro } = useInfo();
  return (
    <div className="mapa-dash">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO.toFixed(0)}`} role="img" aria-label="Mapa de nodos con la métrica seleccionada">
        <path d={contorno} className="mapa-dash-estados" />
        {puntos.map(({ n, xy }) => {
          const v = valor(n);
          const atenuado = grupo !== 'SIN' && n.ccr !== grupo;
          return (
            <circle
              key={n.nodo}
              cx={xy[0]}
              cy={xy[1]}
              r={atenuado ? 2 : 3.2}
              fill={v === null ? '#2F3E56' : color(escala(v))}
              opacity={atenuado ? 0.15 : 0.9}
              onMouseMove={e =>
                mostrar(
                  e,
                  <>
                    <strong>{n.nombre}</strong>
                    <span>
                      {n.nodo} · {NOMBRE_CCR[n.ccr] ?? n.ccr}
                    </span>
                    <span>{n.municipio}</span>
                    <span>{etiquetaValor(v)}</span>
                  </>
                )
              }
              onMouseLeave={ocultar}
              onClick={() => alElegirGrupo?.(n.ccr === grupo ? 'SIN' : n.ccr)}
            />
          );
        })}
      </svg>
      <Cuadro />
    </div>
  );
}

export function LeyendaGradiente({ escala, minimo, maximo, unidad, decimales = 0 }) {
  const paradas = Array.from({ length: 11 }, (_, i) => `${color(escala(i / 10))} ${i * 10}%`).join(',');
  return (
    <div className="leyenda-gradiente">
      <span>
        {formato(minimo, decimales)}
        {unidad}
      </span>
      <i style={{ background: `linear-gradient(90deg, ${paradas})` }} />
      <span>
        {formato(maximo, decimales)}
        {unidad}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- mapa de calor
export function MapaCalor({ filas, columnas, valores, escala, minimo, maximo, unidad = '', resaltada, alElegirFila, formatoValor }) {
  const { mostrar, ocultar, Cuadro } = useInfo();
  const anchoEtiqueta = 70;
  const celda = 14;
  const filaAlto = 13;
  const ancho = anchoEtiqueta + columnas.length * celda;
  const alto = filas.length * filaAlto + 14;
  return (
    <div className="calor">
      <svg viewBox={`0 0 ${ancho} ${alto}`} role="img">
        {filas.map((f, i) => (
          <g key={f.clave} onClick={() => alElegirFila?.(f.clave)} className={alElegirFila ? 'fila-elegible' : undefined}>
            <text x={anchoEtiqueta - 5} y={i * filaAlto + 9.5} textAnchor="end" className={`calor-etiqueta${resaltada === f.clave ? ' resaltada' : ''}`}>
              {f.nombre}
            </text>
            {columnas.map((c, j) => {
              const v = valores[i][j];
              return (
                <rect
                  key={c}
                  x={anchoEtiqueta + j * celda}
                  y={i * filaAlto}
                  width={celda - 1.2}
                  height={filaAlto - 1.5}
                  rx={2}
                  fill={v === null ? '#111A2E' : color(escala((v - minimo) / (maximo - minimo || 1)))}
                  opacity={resaltada && resaltada !== f.clave ? 0.35 : 1}
                  onMouseMove={e => mostrar(e, <span>{`${f.nombre}, ${c} h: ${formatoValor ? formatoValor(v) : formato(v, 0)}${unidad}`}</span>)}
                  onMouseLeave={ocultar}
                />
              );
            })}
          </g>
        ))}
        {columnas.map((c, j) =>
          j % 3 === 0 ? (
            <text key={c} x={anchoEtiqueta + j * celda + celda / 2} y={alto - 3} textAnchor="middle" className="calor-eje">
              {c}
            </text>
          ) : null
        )}
      </svg>
      <Cuadro />
    </div>
  );
}

// ---------------------------------------------------------------- serie horaria con zoom
export function SerieHoraria({ tiempo, energia, serie, rango, alCambiarRango }) {
  const ancho = 1100;
  const alto = 260;
  const m = { izq: 54, der: 12, arr: 12, aba: 62 };
  const altoCong = 34;
  const [i0, i1] = rango;
  const sel = useRef(null);
  const [arrastre, setArrastre] = useState(null);
  const { mostrar, ocultar, Cuadro } = useInfo();

  const n = i1 - i0 + 1;
  const xs = i => m.izq + ((i - i0) / Math.max(1, n - 1)) * (ancho - m.izq - m.der);
  const tramo = arr => arr.slice(i0, i1 + 1);
  const valores = [...tramo(serie.p5), ...tramo(serie.p95), ...tramo(energia)];
  const lo = Math.min(0, ...valores);
  const ordenados = [...valores].sort((a, b) => a - b);
  const hi = ordenados[Math.floor(0.99 * (ordenados.length - 1))];
  const recortado = ordenados[ordenados.length - 1] > hi;
  const altoPrecio = alto - m.arr - m.aba;
  const ys = v => m.arr + (1 - (Math.min(v, hi) - lo) / (hi - lo || 1)) * altoPrecio;
  const camino = arr => arr.map((v, k) => `${k ? 'L' : 'M'}${xs(i0 + k).toFixed(1)},${ys(v).toFixed(1)}`).join('');
  const banda = `${camino(tramo(serie.p95))}${tramo(serie.p5)
    .map((v, k) => [i0 + k, v])
    .reverse()
    .map(([i, v]) => `L${xs(i).toFixed(1)},${ys(v).toFixed(1)}`)
    .join('')}Z`;
  const baseCong = alto - 22;
  const areaCong = (arr, signo) =>
    `M${xs(i0)},${baseCong}` + arr.map((v, k) => `L${xs(i0 + k).toFixed(1)},${(baseCong - signo * v * altoCong * 0.5 - (signo > 0 ? 0 : 0)).toFixed(1)}`).join('') + `L${xs(i1)},${baseCong}Z`;

  const indiceEn = evento => {
    const caja = sel.current.getBoundingClientRect();
    const x = ((evento.clientX - caja.left) / caja.width) * ancho;
    return Math.round(i0 + ((x - m.izq) / (ancho - m.izq - m.der)) * (n - 1));
  };
  const limitar = i => Math.min(i1, Math.max(i0, i));
  const fechas = [];
  for (let i = i0; i <= i1; i++) if (tiempo[i].endsWith('T00:00') && (n < 400 || tiempo[i].slice(8, 10) === '01' || tiempo[i].slice(8, 10) === '15')) fechas.push(i);
  const marcas = fechas.filter((_, k) => k % Math.ceil(fechas.length / 10 || 1) === 0);

  return (
    <div className="serie">
      <svg
        ref={sel}
        viewBox={`0 0 ${ancho} ${alto}`}
        role="img"
        aria-label="Serie horaria del precio"
        onMouseDown={e => setArrastre({ desde: limitar(indiceEn(e)), hasta: limitar(indiceEn(e)) })}
        onMouseMove={e => {
          const i = limitar(indiceEn(e));
          if (arrastre) setArrastre({ ...arrastre, hasta: i });
          mostrar(
            e,
            <>
              <strong>{tiempo[i].replace('T', ' ')}</strong>
              <span>Energía común: {formato(energia[i])} $/MWh</span>
              <span>
                PML entre nodos: {formato(serie.p5[i])} a {formato(serie.p95[i])}
              </span>
              <span>
                Nodos congestionados: {formato(100 * serie.congestionados[i])} % arriba, {formato(100 * serie.congestionados_neg[i])} % abajo
              </span>
            </>
          );
        }}
        onMouseUp={() => {
          if (arrastre && Math.abs(arrastre.hasta - arrastre.desde) > 6) {
            alCambiarRango([Math.min(arrastre.desde, arrastre.hasta), Math.max(arrastre.desde, arrastre.hasta)]);
          }
          setArrastre(null);
        }}
        onMouseLeave={() => {
          setArrastre(null);
          ocultar();
        }}
        onDoubleClick={() => alCambiarRango(null)}
      >
        {[lo, (lo + hi) / 2, hi].map(v => (
          <g key={v}>
            <line x1={m.izq} x2={ancho - m.der} y1={ys(v)} y2={ys(v)} className="eje-guia" />
            <text x={m.izq - 6} y={ys(v) + 4} textAnchor="end" className="eje-texto">
              {formato(v)}
            </text>
          </g>
        ))}
        {recortado && (
          <text x={ancho - m.der} y={m.arr + 10} textAnchor="end" className="eje-texto">
            eje recortado en {formato(hi)} $/MWh (percentil 99)
          </text>
        )}
        <path d={banda} className="serie-banda" />
        <path d={camino(tramo(serie.p50))} className="serie-mediana" />
        <path d={camino(tramo(energia))} className="serie-energia" />
        <path d={areaCong(tramo(serie.congestionados), 1)} className="serie-cong-pos" />
        <path d={areaCong(tramo(serie.congestionados_neg), -1)} className="serie-cong-neg" />
        <line x1={m.izq} x2={ancho - m.der} y1={baseCong} y2={baseCong} className="eje-guia" />
        <text x={m.izq - 6} y={baseCong + 4} textAnchor="end" className="eje-texto">
          cong.
        </text>
        {marcas.map(i => (
          <text key={i} x={xs(i)} y={alto - 4} textAnchor="middle" className="eje-texto">
            {tiempo[i].slice(5, 10)}
          </text>
        ))}
        {arrastre && (
          <rect
            x={Math.min(xs(arrastre.desde), xs(arrastre.hasta))}
            y={m.arr}
            width={Math.abs(xs(arrastre.hasta) - xs(arrastre.desde))}
            height={alto - m.arr - 18}
            className="serie-seleccion"
          />
        )}
      </svg>
      <Cuadro />
    </div>
  );
}

// ---------------------------------------------------------------- cajas
const cuantil = (orden, q) => {
  const p = (orden.length - 1) * q;
  const b = Math.floor(p);
  return orden[b] + (orden[Math.min(b + 1, orden.length - 1)] - orden[b]) * (p - b);
};

export function Cajas({ grupos, colores, resaltado, alElegir, unidad = '' }) {
  const ancho = 340;
  const fila = 24;
  const m = { izq: 72, der: 14 };
  const TOPE = 5000;
  const stats = grupos
    .filter(g => g.valores.length)
    .map(g => {
      const o = [...g.valores].sort((a, b) => a - b);
      return { ...g, min: o[0], q1: cuantil(o, 0.25), med: cuantil(o, 0.5), q3: cuantil(o, 0.75), max: o[o.length - 1] };
    })
    .sort((a, b) => a.med - b.med);
  const lo = Math.min(...stats.map(s => s.min));
  const hi = Math.min(TOPE, Math.max(...stats.map(s => s.max)));
  const x = v => m.izq + ((Math.min(v, hi) - lo) / (hi - lo || 1)) * (ancho - m.izq - m.der);
  const { mostrar, ocultar, Cuadro } = useInfo();
  return (
    <div className="cajas">
      <svg viewBox={`0 0 ${ancho} ${stats.length * fila + 20}`} role="img">
        {stats.map((s, i) => {
          const y = i * fila + 8;
          const apagado = resaltado !== 'SIN' && resaltado !== s.clave;
          return (
            <g
              key={s.clave}
              opacity={apagado ? 0.35 : 1}
              onClick={() => alElegir?.(resaltado === s.clave ? 'SIN' : s.clave)}
              className="fila-elegible"
              onMouseMove={e =>
                mostrar(e, <span>{`${s.nombre}: mediana ${formato(s.med)}${unidad}, de ${formato(s.min)} a ${formato(s.max)}`}</span>)
              }
              onMouseLeave={ocultar}
            >
              <text x={m.izq - 6} y={y + 12} textAnchor="end" className="calor-etiqueta">
                {s.nombre}
              </text>
              <line x1={x(s.min)} x2={x(s.max)} y1={y + 8} y2={y + 8} stroke="#8D9BB0" />
              <rect x={x(s.q1)} y={y} width={Math.max(1, x(s.q3) - x(s.q1))} height={16} rx={3} fill={colores[s.clave] ?? '#C8D3E0'} opacity={0.85} />
              <line x1={x(s.med)} x2={x(s.med)} y1={y} y2={y + 16} stroke="#0B0F1A" strokeWidth={2} />
              {s.max > hi && (
                <text x={ancho - 2} y={y + 12} textAnchor="end" className="eje-texto">
                  →
                </text>
              )}
            </g>
          );
        })}
        {[lo, (lo + hi) / 2, hi].map(v => (
          <text key={v} x={x(v)} y={stats.length * fila + 16} textAnchor="middle" className="eje-texto">
            {formato(v)}
          </text>
        ))}
      </svg>
      {stats.some(s => s.max > hi) && <p className="lectura pie">→ hay nodos por encima de {formato(hi)}{unidad}, fuera de escala.</p>}
      <Cuadro />
    </div>
  );
}
