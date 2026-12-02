import { useMemo, useState } from 'react';
import { formato, NOMBRE_CCR } from '../../lib/escalas';

// Tabla de reglas de co-congestión: búsqueda por zona o región, orden por columna y filtro por centro de control
const sinAcentos = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nombrePropio = s => s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
const POR_PAGINA = 12;

function Lugares({ items }) {
  return (
    <span className="lugares">
      {items.map(i => (
        <span
          key={i.item}
          className={`lugar ${i.sentido === 'sube' ? 'sube' : 'baja'}`}
          title={`${nombrePropio(i.zona)}, región ${nombrePropio(i.region)}, ${NOMBRE_CCR[i.ccr] ?? i.ccr}`}
        >
          {i.sentido === 'sube' ? '▲' : '▼'} {nombrePropio(i.zona)} <small>{NOMBRE_CCR[i.ccr] ?? 'Interconexión'}</small>
        </span>
      ))}
    </span>
  );
}

export default function TablaReglas({ reglas, horas, grupo }) {
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState({ clave: 'lift', descendente: true });
  const [pagina, setPagina] = useState(0);

  const filtradas = useMemo(() => {
    const q = sinAcentos(busqueda.trim());
    const lista = reglas.filter(r => {
      const items = [...r.si, ...r.entonces];
      if (grupo !== 'SIN' && !items.some(i => i.ccr === grupo)) return false;
      return !q || items.some(i => sinAcentos(`${i.zona} ${i.region} ${NOMBRE_CCR[i.ccr] ?? ''}`).includes(q));
    });
    const signo = orden.descendente ? -1 : 1;
    return lista.sort((a, b) => signo * (a[orden.clave] - b[orden.clave]));
  }, [reglas, busqueda, orden, grupo]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const actual = Math.min(pagina, paginas - 1);
  const visibles = filtradas.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA);
  const ordenarPor = clave => {
    setOrden(o => ({ clave, descendente: o.clave === clave ? !o.descendente : true }));
    setPagina(0);
  };
  const flecha = clave => (orden.clave === clave ? (orden.descendente ? ' ↓' : ' ↑') : '');

  return (
    <div className="tabla-reglas">
      <div className="tabla-controles">
        <input
          type="search"
          placeholder="Buscar zona o región (por ejemplo, Veracruz)"
          value={busqueda}
          onChange={e => {
            setBusqueda(e.target.value);
            setPagina(0);
          }}
        />
        <span className="lectura">{formato(filtradas.length)} reglas</span>
      </div>
      {filtradas.length === 0 ? (
        <p className="lectura">
          {grupo !== 'SIN' && !busqueda
            ? `Ningún patrón de congestión conjunta entre zonas distintas involucra a ${NOMBRE_CCR[grupo]} con la frecuencia y la confianza mínimas.`
            : 'Ninguna regla coincide con la búsqueda.'}
        </p>
      ) : (
        <div className="tabla-envoltura">
          <table>
            <thead>
              <tr>
                <th>Cuando se satura…</th>
                <th>…también se satura</th>
                <th className="numero ordenable" onClick={() => ordenarPor('confianza')}>
                  De cada 10 veces{flecha('confianza')}
                </th>
                <th className="numero ordenable" onClick={() => ordenarPor('soporte')}>
                  Horas{flecha('soporte')}
                </th>
                <th className="numero ordenable" onClick={() => ordenarPor('lift')}>
                  Veces más que al azar{flecha('lift')}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((r, i) => (
                <tr key={`${actual}-${i}`}>
                  <td>
                    <Lugares items={r.si} />
                  </td>
                  <td>
                    <Lugares items={r.entonces} />
                  </td>
                  <td className="numero">{formato(10 * r.confianza, 1)}</td>
                  <td className="numero">{formato(Math.round(r.soporte * horas))}</td>
                  <td className="numero">×{formato(r.lift, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {paginas > 1 && (
        <div className="paginacion">
          <button disabled={actual === 0} onClick={() => setPagina(actual - 1)}>
            ← anterior
          </button>
          <span className="lectura">
            {actual + 1} de {paginas}
          </span>
          <button disabled={actual === paginas - 1} onClick={() => setPagina(actual + 1)}>
            siguiente →
          </button>
        </div>
      )}
    </div>
  );
}
