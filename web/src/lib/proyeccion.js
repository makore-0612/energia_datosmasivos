// Proyección equirectangular corregida por la latitud media de México: basta para un mapa del país.
// Todo el mapa vive en un "mundo" de ANCHO × ALTO unidades; el lienzo lo escala a su tamaño.
const LON = [-117.5, -86.5];
const LAT = [14.3, 33];
const ESCALA_X = Math.cos(((LAT[0] + LAT[1]) / 2) * (Math.PI / 180));

export const ANCHO = 1000;
export const ALTO = (ANCHO * (LAT[1] - LAT[0])) / ((LON[1] - LON[0]) * ESCALA_X);

export const proyectar = (lon, lat) => [((lon - LON[0]) / (LON[1] - LON[0])) * ANCHO, ((LAT[1] - lat) / (LAT[1] - LAT[0])) * ALTO];

// Contorno de una capa GeoJSON de polígonos como Path2D en coordenadas del mundo
export function trazoPoligonos(geojson) {
  const trazo = new Path2D();
  for (const f of geojson.features) {
    const poligonos = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poligono of poligonos) {
      poligono[0].forEach(([lon, lat], i) => {
        const [x, y] = proyectar(lon, lat);
        if (i) trazo.lineTo(x, y);
        else trazo.moveTo(x, y);
      });
      trazo.closePath();
    }
  }
  return trazo;
}

// Líneas de transmisión como Path2D, separadas por tensión (las de 400 kV se dibujan más marcadas)
export function trazoLineas(geojson) {
  const troncal = new Path2D();
  const resto = new Path2D();
  for (const f of geojson.features) {
    const destino = f.properties.tension_kv >= 400 ? troncal : resto;
    const partes = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const parte of partes) {
      parte.forEach(([lon, lat], i) => {
        const [x, y] = proyectar(lon, lat);
        if (i) destino.lineTo(x, y);
        else destino.moveTo(x, y);
      });
    }
  }
  return { troncal, resto };
}
