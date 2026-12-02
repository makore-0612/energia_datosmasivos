import { useEffect, useMemo, useState } from 'react';
import { formato } from '../../lib/escalas';
import { Formula } from './Piezas';

// ---------------------------------------------------------------- encadenamiento de gemelos
export function Encadenamiento({ filas }) {
  const umbrales = [...new Set(filas.map(f => f.umbral))];
  const [u, setU] = useState(umbrales[umbrales.length - 1]);
  const de = metodo => filas.find(f => f.umbral === u && f['método'] === metodo);
  const cc = de('componentes conexas');
  const el = de('enlace completo');
  return (
    <div className="demo">
      <div className="demo-controles">
        <span className="subtitulo">umbral de correlación</span>
        {umbrales.map(v => (
          <button key={v} className={v === u ? 'activo' : undefined} onClick={() => setU(v)}>
            {v}
          </button>
        ))}
      </div>
      <div className="demo-comparacion">
        {[
          ['Componentes conexas (se usó)', cc],
          ['Enlace completo', el]
        ].map(([titulo, f]) => (
          <div key={titulo} className="demo-caja">
            <p className="subtitulo">{titulo}</p>
            <dl>
              <dt>clases</dt>
              <dd>{formato(f.clases)}</dd>
              <dt>nodos en la clase mayor</dt>
              <dd className={f['clase mayor'] > 500 ? 'alarma' : undefined}>{formato(f['clase mayor'])}</dd>
              <dt>peor correlación dentro de una clase</dt>
              <dd className={f['peor correlación mínima interna'] < 0.5 ? 'alarma' : undefined}>{formato(f['peor correlación mínima interna'], 3)}</dd>
            </dl>
          </div>
        ))}
      </div>
      <p className="demo-nota">
        {u < 0.999
          ? `Con ${u}, las componentes conexas encadenan: A se parece a B y B a C, y terminan en la misma clase nodos cuya correlación es de apenas ${formato(cc['peor correlación mínima interna'], 2)}.`
          : 'Con 0.999 el encadenamiento ya no junta nodos distintos (el peor par tiene 0.90), y el enlace completo fragmentaría en muchas más clases.'}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- curva S de LSH
const probabilidad = (rho, b, r) => {
  const s = 1 - Math.acos(Math.max(-1, Math.min(1, rho))) / Math.PI;
  return 1 - Math.pow(1 - Math.pow(s, r), b);
};

export function CurvaS({ configuraciones }) {
  const [b, setB] = useState(16);
  const [r, setR] = useState(24);
  const ancho = 520;
  const alto = 240;
  const m = { izq: 40, der: 12, arr: 12, aba: 30 };
  const x = rho => m.izq + ((rho - 0) / 1) * (ancho - m.izq - m.der);
  const y = p => m.arr + (1 - p) * (alto - m.arr - m.aba);
  const puntos = Array.from({ length: 201 }, (_, i) => i / 200);
  const camino = puntos.map((rho, i) => `${i ? 'L' : 'M'}${x(rho).toFixed(1)},${y(probabilidad(rho, b, r)).toFixed(1)}`).join('');
  // Umbral aproximado: correlación con probabilidad 1/2
  const umbral = puntos.find(rho => probabilidad(rho, b, r) >= 0.5) ?? 1;
  const config = configuraciones.find(c => c.bandas === b && c.filas === r);
  return (
    <div className="demo">
      <div className="demo-deslizadores">
        <label>
          bandas b = {b}
          <input type="range" min="1" max="40" value={b} onChange={e => setB(Number(e.target.value))} />
        </label>
        <label>
          filas por banda r = {r}
          <input type="range" min="1" max="60" value={r} onChange={e => setR(Number(e.target.value))} />
        </label>
      </div>
      <svg viewBox={`0 0 ${ancho} ${alto}`} className="demo-grafica" role="img" aria-label="Curva S de LSH">
        {[0, 0.5, 1].map(p => (
          <g key={p}>
            <line x1={m.izq} x2={ancho - m.der} y1={y(p)} y2={y(p)} className="eje-guia" />
            <text x={m.izq - 6} y={y(p) + 4} textAnchor="end" className="eje-texto">
              {p}
            </text>
          </g>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map(v => (
          <text key={v} x={x(v)} y={alto - 10} textAnchor="middle" className="eje-texto">
            {v}
          </text>
        ))}
        <line x1={x(umbral)} x2={x(umbral)} y1={m.arr} y2={alto - m.aba} className="marca" />
        <path d={camino} fill="none" stroke="#F2B33D" strokeWidth="2.2" />
        <text x={(ancho + m.izq) / 2} y={alto} textAnchor="middle" className="eje-texto">
          correlación entre dos nodos
        </text>
      </svg>
      <p className="demo-nota">
        Firmas de {formato(b * r)} bits. Los pares con correlación mayor que {formato(umbral, 2)} tienen más de la mitad de probabilidad de volverse candidatos.
        {config
          ? ` Esta configuración se probó en el notebook 03: revisa el ${formato(config['% de todos los pares'], 1)} % de los pares y encuentra el ${formato(100 * config['recall@10'], 1)} % de los vecinos verdaderos.`
          : ' Prueba 16 bandas y 24 filas, la configuración elegida.'}
      </p>
    </div>
  );
}

export function FrenteLSH({ configuraciones }) {
  const ancho = 520;
  const alto = 220;
  const m = { izq: 48, der: 16, arr: 14, aba: 34 };
  const x = v => m.izq + (v / 50) * (ancho - m.izq - m.der);
  const y = v => m.arr + (1 - (v - 0.93) / (1 - 0.93)) * (alto - m.arr - m.aba);
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="demo-grafica" role="img" aria-label="Recall contra pares revisados">
      {[0.94, 0.97, 1].map(v => (
        <g key={v}>
          <line x1={m.izq} x2={ancho - m.der} y1={y(v)} y2={y(v)} className="eje-guia" />
          <text x={m.izq - 6} y={y(v) + 4} textAnchor="end" className="eje-texto">
            {v}
          </text>
        </g>
      ))}
      {[0, 10, 20, 30, 40, 50].map(v => (
        <text key={v} x={x(v)} y={alto - 16} textAnchor="middle" className="eje-texto">
          {v} %
        </text>
      ))}
      <text x={(ancho + m.izq) / 2} y={alto - 2} textAnchor="middle" className="eje-texto">
        porcentaje de pares revisados
      </text>
      {configuraciones.map(c => {
        const elegida = c.bandas === 16 && c.filas === 24;
        return (
          <g key={`${c.bandas}-${c.filas}`}>
            <circle cx={x(c['% de todos los pares'])} cy={y(c['recall@10'])} r={elegida ? 7 : 5} fill={elegida ? '#F2B33D' : '#8D9BB0'} />
            <text
              x={x(c['% de todos los pares']) + (c['% de todos los pares'] > 40 ? -9 : 9)}
              y={y(c['recall@10']) + 4}
              textAnchor={c['% de todos los pares'] > 40 ? 'end' : 'start'}
              className="eje-texto"
            >
              {c.bandas}×{c.filas}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- PageRank paso a paso
const NODOS = [
  { id: 'A', x: 70, y: 60 },
  { id: 'B', x: 210, y: 40 },
  { id: 'C', x: 330, y: 110 },
  { id: 'D', x: 200, y: 170 },
  { id: 'E', x: 60, y: 180 },
  { id: 'F', x: 330, y: 200 }
];
const ARISTAS = [
  ['A', 'B'], ['B', 'C'], ['C', 'A'], ['A', 'D'], ['D', 'C'], ['E', 'A'], ['E', 'D'], ['F', 'C'], ['C', 'F'], ['D', 'B']
];
const BETA = 0.85;

function pasoPageRank(r) {
  const n = NODOS.length;
  const salida = Object.fromEntries(NODOS.map(v => [v.id, ARISTAS.filter(([o]) => o === v.id).map(([, d]) => d)]));
  const nuevo = Object.fromEntries(NODOS.map(v => [v.id, (1 - BETA) / n]));
  for (const v of NODOS) {
    const destinos = salida[v.id];
    if (!destinos.length) NODOS.forEach(w => (nuevo[w.id] += (BETA * r[v.id]) / n));
    else destinos.forEach(d => (nuevo[d] += (BETA * r[v.id]) / destinos.length));
  }
  return nuevo;
}

export function PageRankDemo() {
  const inicial = useMemo(() => Object.fromEntries(NODOS.map(v => [v.id, 1 / NODOS.length])), []);
  const [historia, setHistoria] = useState([inicial]);
  const [corriendo, setCorriendo] = useState(false);
  const r = historia[historia.length - 1];
  const cambio = historia.length > 1 ? NODOS.reduce((a, v) => a + Math.abs(r[v.id] - historia[historia.length - 2][v.id]), 0) : null;

  useEffect(() => {
    if (!corriendo) return undefined;
    if (cambio !== null && cambio < 1e-6) {
      setCorriendo(false);
      return undefined;
    }
    const t = setTimeout(() => setHistoria(h => [...h, pasoPageRank(h[h.length - 1])]), 450);
    return () => clearTimeout(t);
  }, [corriendo, historia, cambio]);

  const pos = Object.fromEntries(NODOS.map(v => [v.id, v]));
  return (
    <div className="demo">
      <div className="demo-controles">
        <button onClick={() => setHistoria(h => [...h, pasoPageRank(h[h.length - 1])])}>un paso</button>
        <button className={corriendo ? 'activo' : undefined} onClick={() => setCorriendo(c => !c)}>
          {corriendo ? 'pausa' : 'reproducir'}
        </button>
        <button onClick={() => { setCorriendo(false); setHistoria([inicial]); }}>reiniciar</button>
        <span className="subtitulo">
          iteración {historia.length - 1}
          {cambio !== null ? ` · cambio ${cambio.toExponential(1)}` : ''}
        </span>
      </div>
      <svg viewBox="0 0 400 240" className="demo-grafica" role="img" aria-label="Grafo de ejemplo para PageRank">
        <defs>
          <marker id="punta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#5B6F8F" />
          </marker>
        </defs>
        {ARISTAS.map(([o, d]) => {
          const a = pos[o];
          const b = pos[d];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const l = Math.hypot(dx, dy);
          const ra = 14 + 60 * r[o];
          const rb = 14 + 60 * r[d];
          return (
            <line key={o + d} x1={a.x + (dx / l) * ra} y1={a.y + (dy / l) * ra} x2={b.x - (dx / l) * (rb + 3)} y2={b.y - (dy / l) * (rb + 3)} stroke="#5B6F8F" strokeWidth="1.4" markerEnd="url(#punta)" />
          );
        })}
        {NODOS.map(v => (
          <g key={v.id}>
            <circle cx={v.x} cy={v.y} r={14 + 60 * r[v.id]} fill="#4C8DF6" opacity="0.85" style={{ transition: 'r 0.4s ease' }} />
            <text x={v.x} y={v.y + 4} textAnchor="middle" className="demo-etiqueta-nodo">
              {v.id}
            </text>
            <text x={v.x} y={v.y + 26 + 60 * r[v.id]} textAnchor="middle" className="eje-texto">
              {formato(r[v.id], 3)}
            </text>
          </g>
        ))}
      </svg>
      <p className="demo-nota">
        Todos empiezan con 1/6. En cada paso, cada nodo reparte el 85 % de su valor entre los nodos a los que apunta y el 15 % se reparte parejo (el salto
        aleatorio). C acaba con más valor porque recibe flechas de nodos que a su vez son importantes. Converge en menos de 20 iteraciones.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- NDCG con una lista reordenable
const LUGARES = [
  { nombre: 'Nodo con utilidad 100', g: 100 },
  { nombre: 'Nodo con utilidad 80', g: 80 },
  { nombre: 'Nodo con utilidad 50', g: 50 },
  { nombre: 'Nodo con utilidad 20', g: 20 },
  { nombre: 'Nodo con utilidad 0', g: 0 }
];

export function NdcgDemo() {
  const [orden, setOrden] = useState([3, 0, 4, 1, 2]);
  const descuento = i => 1 / Math.log2(i + 2);
  const dcg = orden.reduce((a, j, i) => a + LUGARES[j].g * descuento(i), 0);
  const ideal = [...LUGARES].sort((a, b) => b.g - a.g).reduce((a, l, i) => a + l.g * descuento(i), 0);
  const mover = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= orden.length) return;
    const nuevo = [...orden];
    [nuevo[i], nuevo[j]] = [nuevo[j], nuevo[i]];
    setOrden(nuevo);
  };
  return (
    <div className="demo">
      <ol className="ndcg-lista">
        {orden.map((j, i) => (
          <li key={j}>
            <span className="mono">{i + 1}</span>
            <span>{LUGARES[j].nombre}</span>
            <span className="mono">peso {formato(descuento(i), 2)}</span>
            <span className="ndcg-botones">
              <button onClick={() => mover(i, -1)} aria-label="subir">
                ↑
              </button>
              <button onClick={() => mover(i, 1)} aria-label="bajar">
                ↓
              </button>
            </span>
          </li>
        ))}
      </ol>
      <p className="demo-nota">
        NDCG@5 = {formato(dcg, 1)} / {formato(ideal, 1)} = <span className="ndcg-valor">{formato(dcg / ideal, 3)}</span>. Ordena la lista de mayor a
        menor utilidad para llegar a 1. Un error en los primeros lugares cuesta más que uno al final.
      </p>
      <Formula bloque tex={String.raw`\text{NDCG@}k = \frac{\sum_{i=1}^{k} g_i / \log_2(i+1)}{\sum_{i=1}^{k} g_i^{*} / \log_2(i+1)}`} />
    </div>
  );
}
