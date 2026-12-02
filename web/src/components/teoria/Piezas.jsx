import { useMemo, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { formato } from '../../lib/escalas';

export const REPO = 'https://github.com/makore-0612/energia_datosmasivos/blob/main';

// Fórmula con KaTeX; `bloque` la centra en su propio renglón
export function Formula({ tex, bloque = false }) {
  const html = useMemo(() => katex.renderToString(tex, { displayMode: bloque, throwOnError: false }), [tex, bloque]);
  return bloque ? <div className="formula" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}

// Extrae una función de un archivo .py (sin su docstring) para mostrarla
export function extraerFuncion(fuente, nombre) {
  const inicio = fuente.indexOf(`def ${nombre}(`);
  if (inicio < 0) return `# no se encontró ${nombre}`;
  const resto = fuente.slice(inicio);
  const fin = resto.slice(1).search(/\n(def |class )/);
  const cuerpo = fin < 0 ? resto : resto.slice(0, fin + 1);
  return cuerpo.replace(/\n\s+'''[\s\S]*?'''\n/, '\n').trimEnd();
}

// Código plegable con enlace al archivo completo
export function Codigo({ titulo, codigo, archivo }) {
  return (
    <details className="codigo">
      <summary>
        <span>{titulo}</span>
        <a href={`${REPO}/${archivo}`} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>
          {archivo} ↗
        </a>
      </summary>
      <pre>
        <code>{codigo}</code>
      </pre>
    </details>
  );
}

// Recuadro de lo que no funcionó o de una advertencia
export function NoFunciono({ children, titulo = 'Lo que no funcionó' }) {
  return (
    <aside className="no-funciono">
      <p className="subtitulo">{titulo}</p>
      {children}
    </aside>
  );
}

// Tabla simple a partir de registros y una lista de columnas [{clave, nombre, decimales}]
export function Tabla({ filas, columnas, resaltar }) {
  return (
    <div className="tabla-teoria">
      <table>
        <thead>
          <tr>
            {columnas.map(c => (
              <th key={c.clave} className={c.decimales !== undefined ? 'numero' : undefined}>
                {c.nombre}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={i} className={resaltar?.(f) ? 'resaltada' : undefined}>
              {columnas.map(c => (
                <td key={c.clave} className={c.decimales !== undefined ? 'numero' : undefined}>
                  {c.decimales !== undefined ? formato(f[c.clave], c.decimales) : String(f[c.clave])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Tabla de trazabilidad con búsqueda
export function Trazabilidad({ filas }) {
  const [q, setQ] = useState('');
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const visibles = filas.filter(f => !q || norm(`${f.id} ${f['afirmación']} ${f.notebook} ${f.archivo}`).includes(norm(q)));
  return (
    <div className="trazabilidad">
      <input type="search" placeholder="Buscar cifra, notebook o archivo (por ejemplo, R32 o LSH)" value={q} onChange={e => setQ(e.target.value)} />
      <div className="tabla-teoria alta">
        <table>
          <thead>
            <tr>
              <th>id</th>
              <th>Afirmación</th>
              <th className="numero">Valor</th>
              <th>Notebook, sección</th>
              <th>Archivo</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map(f => (
              <tr key={f.id}>
                <td className="mono">{f.id}</td>
                <td>{f['afirmación']}</td>
                <td className="numero">{Number.isFinite(Number(f.valor)) ? formato(Number(f.valor), Number(f.valor) % 1 ? 3 : 0) : f.valor}</td>
                <td className="mono">
                  {f.notebook.slice(0, 2)}, {f['sección']}
                </td>
                <td className="mono">{f.archivo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
