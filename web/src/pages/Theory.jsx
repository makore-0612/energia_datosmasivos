import useDatos from '../hooks/useDatos';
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

// Con HashRouter, el # de la URL es la ruta; el índice desplaza con scrollIntoView en vez de usar anclas
const irA = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export default function Theory() {
  const { datos: meta } = useDatos('meta.json');

  return (
    <div className="theory">
      <nav className="indice" aria-label="Índice">
        <p className="subtitulo">Contenido</p>
        <ol>
          {SECCIONES.map(s => (
            <li key={s.id}>
              <button onClick={() => irA(s.id)}>{s.titulo}</button>
            </li>
          ))}
        </ol>
      </nav>

      <article className="documento">
        <h1>Theory</h1>
        <p className="subtitulo">Métodos y cómo llegamos a cada resultado</p>
        {SECCIONES.slice(0, -1).map(s => (
          <section key={s.id} id={s.id} className="tarjeta seccion">
            <h2>{s.titulo}</h2>
            <div className="marcador">{s.id}</div>
          </section>
        ))}

        <section id="referencias" className="tarjeta seccion creditos">
          <h2>Referencias y créditos</h2>
          <p className="subtitulo">Conjuntos de datos</p>
          <ul className="fuentes">
            {(meta?.fuentes ?? []).map(f => (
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
