import { NavLink, Link } from 'react-router-dom';

const PAGINAS = [
  { ruta: '/', nombre: 'Home' },
  { ruta: '/dashboard', nombre: 'Dashboard' },
  { ruta: '/theory', nombre: 'Theory' }
];

export default function Header() {
  return (
    <header className="barra header">
      <div className="header-interior">
        <Link to="/" className="marca" aria-label="Inicio">
          <img src={`${import.meta.env.BASE_URL}logoinst.png`} alt="Escudos de la UNAM y del IIMAS" />
          <div className="marca-texto marca-larga">
            <span className="marca-instituto">Instituto de Investigaciones en Matemáticas Aplicadas y en Sistemas</span>
            <span className="marca-universidad">
              <b>U</b>niversidad <b>N</b>acional <b>A</b>utónoma de <b>M</b>éxico
            </span>
          </div>
          <div className="marca-texto marca-corta">
            <span className="marca-instituto">IIMAS</span>
            <span className="marca-universidad">
              <b>UNAM</b>
            </span>
          </div>
        </Link>
        <nav className="navegacion" aria-label="Páginas">
          {PAGINAS.map(p => (
            <NavLink key={p.ruta} to={p.ruta} end className={({ isActive }) => (isActive ? 'activo' : undefined)}>
              {p.nombre}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
