import { useState } from 'react';
import useDatos from '../hooks/useDatos';
import './Dashboard.css';

const PERIODOS = [
  { clave: 'todos', nombre: 'Tres meses' },
  { clave: '8', nombre: 'Agosto' },
  { clave: '9', nombre: 'Septiembre' },
  { clave: '10', nombre: 'Octubre' }
];

const formato = (v, d = 0) => (v === null || v === undefined ? '—' : v.toLocaleString('es-MX', { maximumFractionDigits: d }));

// Mosaicos acordados para el bento; cada uno se volverá un componente con su gráfica
const MOSAICOS = [
  { clave: 'mapa', titulo: 'Mapa con métrica seleccionable' },
  { clave: 'calor', titulo: 'Energía por día de la semana y hora' },
  { clave: 'signo', titulo: 'Congestión con signo por hora' },
  { clave: 'meses', titulo: 'Congestión por mes' },
  { clave: 'centrales', titulo: 'Centrales por tecnología (MW)' },
  { clave: 'serie', titulo: 'Serie horaria del precio' },
  { clave: 'spread', titulo: 'Spread diario por región' },
  { clave: 'extremos', titulo: 'Nodos extremos' }
];

export default function Dashboard() {
  const [periodo, setPeriodo] = useState('todos');
  const [grupo] = useState('SIN');
  const { datos: resumen } = useDatos('resumen.json');
  const fila = resumen?.indicadores.find(i => i.periodo === periodo && i.grupo === grupo);

  const indicadores = [
    { etiqueta: 'PML medio', valor: `${formato(fila?.pml_medio)} $/MWh` },
    { etiqueta: 'PML mediano', valor: `${formato(fila?.pml_mediana)} $/MWh` },
    { etiqueta: 'Precio máximo', valor: `${formato(fila?.pml_max)} $/MWh` },
    { etiqueta: 'Horas-nodo congestionadas', valor: `${formato(fila?.pct_congestion, 1)} %` },
    { etiqueta: 'Spread diario medio', valor: `${formato(fila?.spread_medio)} $/MWh` },
    { etiqueta: 'Capacidad en operación', valor: `${formato((fila?.mw_operacion ?? 0) / 1000, 1)} GW` }
  ];

  return (
    <div className="dashboard">
      <header className="dashboard-encabezado">
        <div>
          <p className="subtitulo">Sistema Interconectado Nacional</p>
          <h1>Dashboard</h1>
        </div>
        <div className="filtros" role="group" aria-label="Periodo">
          {PERIODOS.map(p => (
            <button key={p.clave} className={p.clave === periodo ? 'activo' : undefined} onClick={() => setPeriodo(p.clave)}>
              {p.nombre}
            </button>
          ))}
        </div>
      </header>

      <div className="bento">
        {indicadores.map(k => (
          <div key={k.etiqueta} className="tarjeta kpi">
            <span className="subtitulo">{k.etiqueta}</span>
            <strong>{k.valor}</strong>
          </div>
        ))}
        {MOSAICOS.map(m => (
          <div key={m.clave} className={`tarjeta mosaico mosaico-${m.clave}`}>
            <h3>{m.titulo}</h3>
            <div className="marcador">{m.clave}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
