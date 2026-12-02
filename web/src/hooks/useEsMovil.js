import { useEffect, useState } from 'react';

// Pantalla angosta o pantalla táctil sin cursor fino: se trata como celular
const CONSULTA = '(max-width: 760px), (hover: none) and (pointer: coarse)';

export default function useEsMovil() {
  const [esMovil, setEsMovil] = useState(() => window.matchMedia(CONSULTA).matches);
  useEffect(() => {
    const medio = window.matchMedia(CONSULTA);
    const cambio = evento => setEsMovil(evento.matches);
    medio.addEventListener('change', cambio);
    return () => medio.removeEventListener('change', cambio);
  }, []);
  return esMovil;
}
