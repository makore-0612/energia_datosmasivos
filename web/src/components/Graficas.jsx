import { useEffect, useRef, useState } from 'react';
import { formato } from '../lib/escalas';
import './Graficas.css';

// Gráficas ligeras en SVG. Todas reciben `activa`: al pasar a true se "llenan" (barras que crecen,
// líneas que se dibujan, contadores que suben). Con movimiento reducido aparecen ya llenas.

const reducido = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Valor que sube de 0 a `valor` la primera vez que la gráfica se activa
function useConteo(valor, activa, duracion = 1400) {
  const [actual, setActual] = useState(0);
  const hecho = useRef(false);
  useEffect(() => {
    if (!activa || hecho.current) return undefined;
    hecho.current = true;
    if (reducido()) {
      setActual(valor);
      return undefined;
    }
    const inicio = performance.now();
    let raf = 0;
    const paso = ahora => {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / duracion));
      setActual(valor * (1 - Math.pow(1 - t, 3)));
      if (t < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [activa, valor, duracion]);
  return actual;
}

function Contador({ valor, etiqueta, decimales, activa }) {
  const v = useConteo(valor, activa);
  return (
    <div className="contador">
      <strong>{formato(v, decimales)}</strong>
      <span>{etiqueta}</span>
    </div>
  );
}

export function Contadores({ valores, activa }) {
  return (
    <div className="contadores">
      {valores.map(v => (
        <Contador key={v.etiqueta} {...v} activa={activa} />
      ))}
    </div>
  );
}

// Barras horizontales; `nota` se escribe al final de cada barra
export function BarrasH({ datos, activa, decimales = 0, unidad = '', maximo, anchoEtiqueta }) {
  const max = maximo ?? Math.max(...datos.map(d => d.valor));
  return (
    <div className={`barras-h${activa ? ' llena' : ''}`} style={anchoEtiqueta ? { '--ancho-etiqueta': `${anchoEtiqueta}px` } : undefined}>
      {datos.map((d, i) => (
        <div key={d.etiqueta} className="barra-fila">
          <span className="barra-etiqueta">{d.etiqueta}</span>
          <div className="barra-pista">
            <div className="barra-relleno" style={{ width: `${(100 * Math.max(0, d.valor)) / max}%`, background: d.color, transitionDelay: `${i * 70}ms` }} />
          </div>
          <span className="barra-valor">
            {formato(d.valor, decimales)}
            {unidad}
          </span>
        </div>
      ))}
    </div>
  );
}

// Barras divergentes: a la izquierda el valor negativo (azul), a la derecha el positivo (rojo)
export function BarrasDivergentes({ datos, activa, etiquetaIzq, etiquetaDer, maximo = 100 }) {
  return (
    <div className={`divergentes${activa ? ' llena' : ''}`}>
      <div className="divergentes-encabezado">
        <span>{etiquetaIzq}</span>
        <span>{etiquetaDer}</span>
      </div>
      {datos.map((d, i) => (
        <div key={d.etiqueta} className="divergente-fila">
          <div className="divergente-lado izq">
            <span className="divergente-num">{formato(d.izq, 0)} %</span>
            <div className="divergente-relleno azul" style={{ width: `${(100 * d.izq) / maximo}%`, transitionDelay: `${i * 70}ms` }} />
          </div>
          <span className="divergente-etiqueta">{d.etiqueta}</span>
          <div className="divergente-lado der">
            <div className="divergente-relleno rojo" style={{ width: `${(100 * d.der) / maximo}%`, transitionDelay: `${i * 70}ms` }} />
            <span className="divergente-num">{formato(d.der, 0)} %</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// Líneas sobre un eje x común; `banda` opcional [abajo, arriba]; `marca` dibuja una línea vertical en ese índice
export function Lineas({ series, banda, activa, marca, etiquetasX, minimo, maximo, alto = 180, unidad = '' }) {
  const ancho = 520;
  const margen = { izq: 46, der: 10, arr: 10, aba: 24 };
  const n = series[0].valores.length;
  const todos = series.flatMap(s => s.valores).concat(banda ? banda.flat() : []).filter(v => v !== null);
  const lo = minimo ?? Math.min(...todos);
  const hi = maximo ?? Math.max(...todos);
  const x = i => margen.izq + (i / (n - 1)) * (ancho - margen.izq - margen.der);
  const y = v => margen.arr + (1 - (v - lo) / (hi - lo || 1)) * (alto - margen.arr - margen.aba);
  const camino = vals => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const marcasY = [lo, (lo + hi) / 2, hi];
  return (
    <svg className={`lineas${activa ? ' llena' : ''}`} viewBox={`0 0 ${ancho} ${alto}`} preserveAspectRatio="none" role="img">
      {marcasY.map(v => (
        <g key={v}>
          <line x1={margen.izq} x2={ancho - margen.der} y1={y(v)} y2={y(v)} className="eje-guia" />
          <text x={margen.izq - 6} y={y(v) + 4} className="eje-texto" textAnchor="end">
            {formato(v, 0)}
            {unidad}
          </text>
        </g>
      ))}
      {etiquetasX?.map(([i, texto]) => (
        <text key={i} x={x(i)} y={alto - 6} className="eje-texto" textAnchor="middle">
          {texto}
        </text>
      ))}
      {banda && (
        <path
          className="banda"
          d={`${camino(banda[1])}${banda[0]
            .map((v, i) => [i, v])
            .reverse()
            .map(([i, v]) => `L${x(i).toFixed(1)},${y(v).toFixed(1)}`)
            .join('')}Z`}
        />
      )}
      {series.map((s, k) => (
        <path key={s.nombre} d={camino(s.valores)} className="trazo" stroke={s.color} pathLength="1" style={{ transitionDelay: `${k * 200}ms` }} />
      ))}
      {marca !== undefined && marca !== null && <line x1={x(marca)} x2={x(marca)} y1={margen.arr} y2={alto - margen.aba} className="marca" />}
    </svg>
  );
}

export function Leyenda({ elementos }) {
  return (
    <div className="leyenda">
      {elementos.map(e => (
        <span key={e.nombre}>
          <i style={{ background: e.color }} />
          {e.nombre}
        </span>
      ))}
    </div>
  );
}

// Reglas de co-congestión en lenguaje llano, con una barra de "de cada 10 veces"
export function Reglas({ reglas, activa }) {
  return (
    <ol className={`reglas${activa ? ' llena' : ''}`}>
      {reglas.map((r, i) => (
        <li key={i}>
          <p>
            Cuando se satura <span className="regla-lugar">{r.si}</span>, también se satura <span className="regla-lugar">{r.entonces}</span>
          </p>
          <div className="regla-barra">
            <div style={{ width: `${r.de_cada_10 * 10}%`, transitionDelay: `${i * 90}ms` }} />
            <span>{r.de_cada_10} de cada 10 veces</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

// Lista de recomendaciones: utilidad predicha y real de octubre de cada nodo
export function ListaRecomendaciones({ lista, activa, unidad }) {
  const max = Math.max(...lista.flatMap(n => [n.predicha, n.real_octubre]));
  return (
    <ol className={`recomendaciones${activa ? ' llena' : ''}`}>
      {lista.map((n, i) => (
        <li key={n.nodo}>
          <div className="rec-nombre">
            <span className="rec-lugar">{i + 1}</span>
            <span>
              {n.nombre} <small>{n.municipio.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase())}</small>
            </span>
            {n.en_top10_real && <span className="rec-acierto" title="Estuvo en el top 10 real de octubre">✓</span>}
          </div>
          <div className="rec-barras">
            <div className="rec-predicha" style={{ width: `${(100 * n.predicha) / max}%`, transitionDelay: `${i * 60}ms` }} />
            <div className="rec-real" style={{ width: `${(100 * n.real_octubre) / max}%`, transitionDelay: `${i * 60 + 150}ms` }} />
          </div>
          <span className="rec-valor">
            {formato(n.real_octubre, 0)} {unidad}
          </span>
        </li>
      ))}
    </ol>
  );
}
