import { useEffect } from 'react';
import Topography from './Topography';
import useEsMovil from '../hooks/useEsMovil';

// Parámetros del fondo animado. Viven aquí para ajustarlos en un solo lugar.
const AJUSTES = {
  color: '#C8D3E0',
  lineCount: 40,
  lineWidth: 0.6,
  elevation: 0.55,
  foreground: 0.2,
  tilt: 32,
  speed: 0.15,
  direction: 'forward',
  glow: 0.45,
  depthOfField: 0.4,
  fog: 0.4,
  hoverEffect: 'lift',
  clickEffect: 'pulse',
  brightness: 0.5,
  mouseStrength: 0.15
};

export default function Fondo() {
  const esMovil = useEsMovil();

  useEffect(() => {
    document.body.classList.toggle('sin-fondo-animado', esMovil);
  }, [esMovil]);

  // En celular no se monta: el body toma un color sólido (ver global.css)
  if (esMovil) return null;
  return (
    <div className="fondo" aria-hidden="true">
      <Topography {...AJUSTES} />
    </div>
  );
}
