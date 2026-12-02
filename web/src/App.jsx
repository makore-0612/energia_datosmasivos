import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Fondo from './components/Fondo';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Theory from './pages/Theory';

// HashRouter: GitHub Pages no sabe resolver rutas como /dashboard, pero sí #/dashboard.
// El fondo, el header y el footer viven fuera de <Routes>, así que no se vuelven a montar al cambiar de página.

function SubirAlCambiar() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <HashRouter>
      <Fondo />
      <SubirAlCambiar />
      <div className="marco">
        <Header />
        <main className="contenido">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/theory" element={<Theory />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </HashRouter>
  );
}
