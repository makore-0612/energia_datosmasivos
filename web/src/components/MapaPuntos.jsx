import { useMemo } from 'react';
import useDatos, { filasDeColumnas } from '../hooks/useDatos';

// Proyección equirectangular corregida por la latitud media de México; basta para un mapa del país
const LON = [-117.5, -86.5];
const LAT = [14.3, 33];
const ESCALA_X = Math.cos(((LAT[0] + LAT[1]) / 2) * (Math.PI / 180));
const ANCHO = 1000;
const ALTO = (ANCHO * (LAT[1] - LAT[0])) / ((LON[1] - LON[0]) * ESCALA_X);

export const proyectar = (lon, lat) => [((lon - LON[0]) / (LON[1] - LON[0])) * ANCHO, ((LAT[1] - lat) / (LAT[1] - LAT[0])) * ALTO];

function trazo(anillo) {
  return anillo.map(([lon, lat], i) => `${i ? 'L' : 'M'}${proyectar(lon, lat).map(v => v.toFixed(1)).join(',')}`).join('') + 'Z';
}

// Esqueleto del mapa: contorno de los estados y un punto por nodo, coloreado por centro de control.
// Las escenas cambiarán posición, color, tamaño y brillo de cada punto.
export default function MapaPuntos({ escena }) {
  const { datos: nodos } = useDatos('nodos.json');
  const { datos: estados } = useDatos('estados.geojson');
  const { datos: meta } = useDatos('meta.json');

  const contorno = useMemo(() => {
    if (!estados) return '';
    return estados.features
      .flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
      .map(poligono => trazo(poligono[0]))
      .join('');
  }, [estados]);

  const puntos = useMemo(() => (nodos ? filasDeColumnas(nodos).filter(n => n.lat_mapa !== null) : []), [nodos]);

  return (
    <svg className="mapa" viewBox={`0 0 ${ANCHO} ${ALTO.toFixed(0)}`} role="img" aria-label="Mapa de los nodos de precio">
      <path d={contorno} className="mapa-estados" />
      {puntos.map(n => {
        const [x, y] = proyectar(n.lon_mapa, n.lat_mapa);
        return <circle key={n.nodo} cx={x} cy={y} r={2.2} fill={meta?.colores_ccr?.[n.ccr] ?? '#C8D3E0'} opacity={0.85} />;
      })}
      <text x={16} y={ALTO - 16} className="mapa-escena">
        escena {escena}
      </text>
    </svg>
  );
}
