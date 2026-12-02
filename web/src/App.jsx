import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import Fondo from './components/Fondo';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
// Dashboard y Theory se descargan solo al visitarlas (Theory incluye KaTeX, que es pesado)
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Theory = lazy(() => import('./pages/Theory'));

// HashRouter: GitHub Pages no sabe resolver rutas como /dashboard, pero sí #/dashboard.
// El fondo, el header y el footer viven fuera de las rutas, así que no se vuelven a montar al cambiar de página.

const SALIDA_MS = 260;
const reducido = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Cambio de página suave: la página actual se desvanece, se cambia de ruta arriba de todo y la nueva aparece
function Paginas() {
  const ubicacion = useLocation();
  const [mostrada, setMostrada] = useState(ubicacion);
  const [fase, setFase] = useState('visible');

  useEffect(() => {
    if (ubicacion.pathname === mostrada.pathname) return undefined;
    if (reducido()) {
      setMostrada(ubicacion);
      window.scrollTo({ top: 0 });
      return undefined;
    }
    setFase('saliendo');
    const espera = setTimeout(() => {
      setMostrada(ubicacion);
      window.scrollTo({ top: 0 });
      setFase('entrando');
    }, SALIDA_MS);
    return () => clearTimeout(espera);
  }, [ubicacion, mostrada.pathname]);

  // Entrada de la página nueva, en un efecto aparte para que el cambio de ruta no la cancele:
  // dos cuadros para que el navegador pinte el estado inicial antes de animar
  useEffect(() => {
    if (fase !== 'entrando') return undefined;
    let cuadro = requestAnimationFrame(() => {
      cuadro = requestAnimationFrame(() => setFase('visible'));
    });
    return () => cancelAnimationFrame(cuadro);
  }, [fase]);

  return (
    <div className={`transicion ${fase}`}>
      <Suspense fallback={<div className="marcador">cargando…</div>}>
        <Routes location={mostrada}>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/theory" element={<Theory />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Fondo />
      <div className="marco">
        <Header />
        <main className="contenido">
          <Paginas />
        </main>
        <Footer />
      </div>
    </HashRouter>
  );
}
